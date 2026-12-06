import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dayNumber, localDate, METRICS, LEGACY_KEY, STORAGE_KEY, newRun, openStore,
  validateCampaign, STAGES, resultCounts, newMilestones,
} from "../espace/daily-store.mjs";

function memory(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    values,
  };
}

const legacyCrm = {
  tasks: [{ id: "original-task", title: "Essai", done: true, detail: "ancienne note" }],
  leads: [{ id: "original-lead", alias: "Alias interne", stage: "Appel réservé", note: "Texte privé" }],
  history: [{ at: "2026-12-05", message: "Suivi de l’alias" }],
};

const validCampaign = () => ({
  id: "exemple", title: "Une campagne",
  goals: { conversations: 30, qualified: 15, calls: 8, sales: 3, revenue: 1491 },
  days: Array.from({ length: 15 }, () => ({
    title: "Journée", minutes: 25,
    tasks: [{ id: "jour-prochain", label: "Répondre", essential: true }],
    reel: "Script", stories: "Story", cta: "CTA", dm: "DM",
  })),
});

test("migration sans modifier ni effacer les anciennes clés", () => {
  const initial = {
    [LEGACY_KEY]: JSON.stringify(legacyCrm),
    bizpiano_clics: "9", bizpiano_rdv: "1", bizpiano_ventes: "0", bizpiano_notes: "Essai local",
  };
  const db = memory(initial);
  const s = openStore(db);
  assert.equal(s.error, "");
  assert.equal(db.getItem(STORAGE_KEY), null);
  assert.deepEqual(s.state.legacy.tasks, legacyCrm.tasks);
  assert.deepEqual(s.state.legacy.history, legacyCrm.history);
  assert.deepEqual(s.state.legacy.metrics, { clics: "9", rdv: "1", ventes: "0" });
  assert.equal(s.state.legacy.notes, "Essai local");
  assert.equal(s.state.leads[0].stage, "Appel réservé");
  assert.equal(s.state.leads[0].note, "Texte privé");
  assert.ok(STAGES.includes(s.state.leads[0].stage));
  s.state.active = "exemple";
  s.state.campaigns.exemple = newRun();
  s.persist();
  for (const [k,v] of Object.entries(initial)) assert.equal(db.getItem(k), v);
  const reopened = openStore(db);
  assert.deepEqual(reopened.state, s.state);
  assert.equal(reopened.state.leads.length, 1);
});

test("restauration v2 transactionnelle et résumé sans texte privé", () => {
  const db = memory();
  const s = openStore(db);
  s.restore(legacyCrm);
  s.state.campaigns.exemple = newRun();
  s.state.campaigns.exemple.done[2] = { public: true, pending: false };
  s.state.campaigns.exemple.done[4] = { public: true };
  s.state.campaigns.exemple.difficult = true;
  s.state.campaigns.exemple.reflection = "Note strictement privée";
  s.state.campaigns.exemple.stats.revenue = 497;
  s.persist();
  const summary = s.summary(validCampaign());
  assert.deepEqual(summary, {
    version: 2, day: 1, completedTasks: 2, daysWorked: 2,
    conversations: 0, qualified: 0, calls: 0, sales: 0, revenue: 497,
    recorded: {conversations: 0, qualified: 0, booked: 0, completed: 0, sales: 0, revenue: 0},
  });
  assert.doesNotMatch(JSON.stringify(summary), /strictement|Alias|original-lead|privée/);
  const exportObject = s.backup();
  const t = openStore(memory());
  const identity = t.state;
  t.restore(JSON.stringify(exportObject));
  assert.equal(t.state, identity);
  assert.deepEqual(t.backup(), exportObject);
  exportObject.state.campaigns.exemple.stats.revenue = "bad";
  const before = db.getItem(STORAGE_KEY);
  assert.throws(() => s.restore(exportObject), /invalide/i);
  assert.equal(db.getItem(STORAGE_KEY), before);
  assert.equal(s.state.campaigns.exemple.stats.revenue, 497);
});

test("import legacy fusionne les conflits sans dupliquer les imports répétés", () => {
  const s = openStore(memory({ [LEGACY_KEY]: JSON.stringify(legacyCrm) }));
  s.state.leads[0].stage = "Client";
  s.restore(legacyCrm);
  assert.deepEqual(s.state.leads.map(l => l.stage), ["Client", "Appel réservé"]);
  s.restore(JSON.stringify(legacyCrm));
  assert.equal(s.state.leads.length, 2);
});

test("stockage illisible, conflits d’onglets et quota n’effacent rien", () => {
  const invalid = "{broken";
  const db = memory({ [STORAGE_KEY]: invalid });
  const a = openStore(db);
  assert.ok(a.error);
  assert.throws(() => a.persist(), /illisible/);
  assert.throws(() => a.restore(legacyCrm), /illisible/);
  assert.equal(db.getItem(STORAGE_KEY), invalid);

  const shared = memory();
  const b = openStore(shared);
  const c = openStore(shared);
  c.persist();
  const last = shared.getItem(STORAGE_KEY);
  assert.throws(() => b.persist(), /ailleurs/);
  assert.equal(shared.getItem(STORAGE_KEY), last);

  const quota = openStore({ getItem: k => shared.getItem(k), setItem() { throw new Error("Quota"); } });
  assert.throws(() => quota.restore(legacyCrm), /Quota/);
  assert.equal(quota.state.leads.length, 0);
  assert.equal(shared.getItem(STORAGE_KEY), last);
});

test("date civile locale et pas de rattrapage forcé", () => {
  const today = new Date(2026, 2, 30, 0, 3);
  assert.equal(localDate(today), "2026-03-30");
  assert.equal(dayNumber("2026-03-28", today), 3);
  assert.equal(dayNumber("2026-03-31", today), 1);
  assert.equal(dayNumber("2026-01-30", today), 15);
  assert.equal(dayNumber("2026-02-31", today), 1);
});

test("validation stricte des 15 jours, métriques, clés et missions essentielles", () => {
  const c = validCampaign();
  assert.equal(validateCampaign(c), c);
  assert.deepEqual(Object.keys(c.goals), Object.keys(METRICS));
  assert.throws(() => validateCampaign({ ...c, days: c.days.slice(0, 14) }), /15 jours/);
  c.days[2].tasks[0].essential = false;
  assert.throws(() => validateCampaign(c), /essentielle/);
  c.days[2].tasks[0].essential = true;
  c.days[2].tasks.push({ ...c.days[2].tasks[0] });
  assert.throws(() => validateCampaign(c), /dupliquée/);
  const p = openStore(memory());
  const raw = JSON.stringify(p.backup()).replace('"campaigns":{}', '"campaigns":{"constructor":{}}');
  assert.throws(() => p.restore(raw), /invalide/i);
});

test('migration et restauration des sauvegardes v2 antérieures à l’éditeur', () => {
  const historical = openStore(memory({[LEGACY_KEY]:JSON.stringify(legacyCrm)}));
  historical.state.campaigns.exemple = newRun();
  historical.state.campaigns.exemple.done[1] = {"jour-prochain":true};
  const oldSnapshot = historical.backup();
  delete oldSnapshot.state.editorial;
  const old = JSON.stringify(oldSnapshot);
  const db = memory({[STORAGE_KEY]:old});
  const read = openStore(db);
  assert.equal(read.error,"");
  assert.equal(db.getItem(STORAGE_KEY),old);
  assert.deepEqual(read.state.editorial,{});
  assert.equal(read.state.leads.length,1);
  assert.equal(read.state.campaigns.exemple.done[1]["jour-prochain"],true);
  read.restore(old);
  assert.deepEqual(JSON.parse(db.getItem(STORAGE_KEY)).state.editorial,{});
});

test("an older v2 backup keeps campaign dates, progress, counters and personal notes unchanged", () => {
  const prior = openStore(memory({[LEGACY_KEY]:JSON.stringify(legacyCrm)}));
  prior.state.campaigns.exemple = {...newRun(), start:"2026-12-01", difficult:true,
    reflection:"Note conservée", done:{2:{one:true, two:false}}, stats:{...newRun().stats, calls:8}};
  const snapshot = prior.backup();
  delete snapshot.state.campaigns.exemple.dispositions;
  for (const l of snapshot.state.leads) {
    delete l.milestones;
    delete l.campaignId;
    delete l.contactedAt;
  }
  const raw = JSON.stringify(snapshot);
  const memoryStore = memory({[STORAGE_KEY]:raw});
  const restored = openStore(memoryStore);
  assert.equal(restored.error,"");
  assert.equal(memoryStore.getItem(STORAGE_KEY),raw);
  const r = restored.state.campaigns.exemple;
  assert.equal(r.start,"2026-12-01");
  assert.equal(r.difficult,true);
  assert.equal(r.reflection,"Note conservée");
  assert.equal(r.stats.calls,8);
  assert.deepEqual(r.done,{2:{one:true,two:false}});
  assert.deepEqual(r.dispositions,{});
  assert.equal(restored.state.leads[0].stage,"Appel réservé");
  assert.deepEqual(restored.state.leads[0].milestones,newMilestones());
  assert.equal(restored.state.leads[0].campaignId,"");
  assert.equal(restored.state.leads[0].contactedAt,"");
  r.dispositions[2] = {two:"deferred", three:"empty", four:"skipped"};
  restored.persist();
  assert.deepEqual(openStore(memoryStore).state.campaigns.exemple.dispositions,r.dispositions);
});

test("result counters separate confirmed milestones, imported totals and unrelated prospects", () => {
  const s = openStore(memory({[LEGACY_KEY]:JSON.stringify(legacyCrm)}));
  const run = {...newRun(), stats:{conversations:6, qualified:2, calls:3, sales:1, revenue:497}};
  s.state.campaigns.exemple = run;
  const priorLead = s.state.leads[0];
  const lead = (id,campaignId,milestones,more={}) => ({
    ...priorLead,id,campaignId,milestones:{...newMilestones(),...milestones},...more,
  });
  const a = lead("lead-a","exemple",{conversation:true,qualified:true,booked:true,sale:true,revenue:497.50});
  const b = lead("lead-b","exemple",{booked:true,completed:true,revenue:100},{contactedAt:"2026-12-05"});
  const c = lead("lead-c","",{conversation:true,booked:true});
  const d = lead("lead-d","unrelated",{conversation:true,completed:true,sale:true,revenue:300});
  s.state.leads.push(a,b,c,d);
  const counts=resultCounts([...s.state.leads, a],run,"exemple");
  assert.deepEqual(counts.recorded,{conversations:1,qualified:1,booked:2,completed:1,sales:1,revenue:497.50});
  assert.deepEqual(counts.legacy,run.stats);
  assert.deepEqual(counts.unattributed,{conversations:1,qualified:0,booked:1,completed:0,sales:0,revenue:0});
  assert.deepEqual(s.summary({id:"exemple"}).recorded,counts.recorded);
  s.persist();
});

test("invalid dispositions or milestone records cannot replace a valid backup", () => {
  const db = memory({[LEGACY_KEY]:JSON.stringify(legacyCrm)});
  const s = openStore(db);
  s.state.campaigns.exemple = newRun();
  s.persist();
  const raw = db.getItem(STORAGE_KEY);
  const bad = s.backup();
  bad.state.campaigns.exemple.dispositions[1] = {one:"not-a-disposition"};
  assert.throws(() => s.restore(bad), /invalide/);
  const invalidLead = s.backup();
  invalidLead.state.leads[0].milestones.revenue = -1;
  assert.throws(() => s.restore(invalidLead), /invalide/);
  assert.equal(db.getItem(STORAGE_KEY),raw);
});
