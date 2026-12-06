import test from "node:test";
import assert from "node:assert/strict";
import {
  STATUSES, FIELDS, validateCatalog, validateOverrides, currentVersion, editContent,
  setContentStatus, resolveContent,
} from "../espace/editorial-model.mjs";

const fields = (kind = "reel", title = "Exemple") =>
  Object.fromEntries(Object.keys(FIELDS[kind]).map(k => [k, k === "durationSeconds" ? 37 : title]));
const item = (kind = "reel") => ({
  id: "c01-j01-reel",
  kind,
  versions: [{ version: 1, status: "validé", ...fields(kind) }],
});
const catalog = (...items) => ({ schema: 1, items });

test("validates the five editorial kinds and exact status vocabulary", () => {
  const cat = catalog(...Object.keys(FIELDS).map(kind => ({ ...item(kind), id: kind })));
  assert.equal(validateCatalog(cat), cat);
  assert.deepEqual(STATUSES, ["brouillon", "à valider", "validé", "tourné", "publié"]);
  assert.deepEqual(Object.keys(FIELDS.reel), [
    "objective", "title", "hook", "development", "demonstration", "durationSeconds", "description", "cta",
  ]);
  assert.deepEqual(Object.keys(FIELDS.story), ["objective", "title", "text", "cta"]);
});

test("strict schema, version ordering, duration and unique ID validation", () => {
  assert.throws(() => validateCatalog({ schema: 2, items: [] }), /Catalogue/);
  assert.throws(() => validateCatalog({ ...catalog(), extra: true }), /Catalogue/);
  assert.throws(() => validateCatalog(catalog(item(), item())), /dupliqué/);
  const a = item();
  a.versions.push({ version: 4, status: "validé", ...fields() });
  assert.throws(() => validateCatalog(catalog(a)), /Version/);
  a.versions.pop();
  a.versions[0].durationSeconds = 1.5;
  assert.throws(() => validateCatalog(catalog(a)), /Version/);
  a.versions[0].durationSeconds = 20;
  a.versions[0].status = "VALIDÉ";
  assert.throws(() => validateCatalog(catalog(a)), /Version/);
  a.versions[0].status = "validé";
  a.versions[0].wrongField = true;
  assert.throws(() => validateCatalog(catalog(a)), /Version/);
  assert.throws(() => validateCatalog(catalog(null)), /Fiche/);
  assert.throws(() => validateCatalog(catalog({ ...item(), id: "constructor" })), /Fiche/);
  assert.throws(() => validateCatalog(catalog({ ...item(), kind: "__proto__" })), /Fiche/);
});

test("editing creates a new draft and retains the validated script", () => {
  const original = item();
  const old = structuredClone(original);
  Object.freeze(original.versions[0]);
  Object.freeze(original.versions);
  Object.freeze(original);
  const changed = editContent(original, fields("reel", "Un nouvel exemple"));
  assert.deepEqual(original, old);
  assert.deepEqual(changed.versions[0], old.versions[0]);
  assert.equal(currentVersion(changed).status, "brouillon");
  assert.equal(currentVersion(changed).version, 2);
  assert.equal(currentVersion(changed).title, "Un nouvel exemple");
  assert.throws(() => editContent(original, { title: "seul" }), /Champs/);
  assert.throws(() => editContent(original, { ...fields(), version: 42 }), /Champs/);
  assert.throws(() => editContent(original, { ...fields(), durationSeconds: "30" }), /Champs/);
});

test("changing active status does not edit content or modify past status", () => {
  const edited = editContent(item("dm"), fields("dm", "Le message est inchangé"));
  assert.throws(() => setContentStatus(edited, 1, "publié"), /active/);
  assert.throws(() => setContentStatus(edited, 2, "OK"), /invalide/);
  const changed = setContentStatus(edited, 2, "tourné");
  assert.equal(currentVersion(edited).status, "brouillon");
  assert.deepEqual(currentVersion(changed), { ...currentVersion(edited), status: "tourné" });
  assert.deepEqual(changed.versions[0], edited.versions[0]);
});

test("local draft survives shared revisions even at a higher or reused number", () => {
  const shared = item();
  const local = editContent(shared, fields("reel", "Brouillon sur téléphone"));
  const sharedV2 = editContent(shared, fields("reel", "Version partagée 2"));
  const sharedV3 = editContent(sharedV2, fields("reel", "Version partagée 3"));
  const overrides = { [shared.id]: local };
  assert.equal(validateOverrides(overrides), overrides);
  assert.equal(resolveContent(catalog(sharedV2), overrides, shared.id), local);
  assert.equal(resolveContent(catalog(sharedV3), overrides, shared.id), local);
  assert.equal(resolveContent(catalog(sharedV3), {}, shared.id), sharedV3);
  assert.equal(resolveContent(catalog(sharedV3), overrides, "absent"), undefined);
  assert.equal(currentVersion(sharedV3).title, "Version partagée 3");
  assert.throws(() => validateOverrides({ different: local }), /Clé/);
  assert.throws(() => validateOverrides(JSON.parse('{"__proto__":{}}')), /Clé/);
});

test('all 75 bundled missions have actionable resources and no final-marked draft', async () => {
  const {readFile} = await import('node:fs/promises');
  const read = async path => JSON.parse(await readFile(new URL('../espace/'+path,import.meta.url),'utf8'));
  const [campaign,main,support,bindings] = await Promise.all([
    read('campaigns/campagne-01.json'),read('editorial/catalogue.json'),read('editorial/support.json'),
    read('editorial/mission-resources.json')]);
  const whole = validateCatalog({schema:1,items:[...main.items,...support.items]});
  const byId = new Map(whole.items.map(x=>[x.id,x]));
  assert.equal(main.items.length,30);
  assert.equal(Object.keys(bindings).length,75);
  for (const [i,day] of campaign.days.entries()) {
    const jid='piano3d-j'+String(i+1).padStart(2,'0');
    for (const suffix of ['reel','story']) assert.equal(byId.get(jid+'-'+suffix).kind,suffix);
    for(const task of day.tasks) {
      const m = bindings[task.id];
      assert.ok(m.steps && m.links.length && m.content.length);
      for(const id of m.content) assert.equal(currentVersion(byId.get(id)).status,'brouillon');
    }
    const reel=currentVersion(byId.get(jid+'-reel'));
    assert.ok(reel.development.length>250 && reel.demonstration.length>=60 && reel.description.length>=60);
  }
});

test('operational plan separates six daily actions without rewriting any editorial content', async () => {
  const {readFile}=await import('node:fs/promises');
  const read=async n=>JSON.parse(await readFile(new URL('../espace/editorial/'+n,import.meta.url),'utf8'));
  const [catalog,ops]=await Promise.all([read('catalogue.json'),read('operations.json')]);
  const byId=new Map(catalog.items.map(x=>[x.id,x]));
  assert.equal(ops.days.length,15);
  for(const [i,d] of ops.days.entries()){
    assert.equal(d.day,i+1);
    assert.deepEqual(d.tasks.map(t=>t.kind),['inbox','welcome','engagement','followup','reel','story']);
    for(const t of d.tasks.slice(0,4)){
      assert.ok(t.steps.length>=3&&t.max>0&&t.ifEmpty);
    }
    const wel=d.tasks[1], engage=d.tasks[2];
    assert.match(wel.steps.join(' '),/même sans commentaire/);
    assert.match(wel.steps.join(' '),/Jamais sur un J’aime seul/);
    assert.match(engage.steps.join(' '),/Un vote inspire un contenu, pas un DM/);
    for(const t of d.tasks.slice(4)){
      assert.equal(t.content.length,1);
      const item=byId.get(t.content[0]);
      assert.equal(item.kind,t.kind);
      assert.match(item.id,new RegExp('-j'+String(i+1).padStart(2,'0')+'-'));
    }
  }
});
