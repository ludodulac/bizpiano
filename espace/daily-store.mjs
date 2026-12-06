/** Versioned, device-only storage for BizPiano. No network or browser globals. */
import {validateOverrides} from "./editorial-model.mjs";
export const STORAGE_KEY = "bizpiano-daily-v2";
export const LEGACY_KEY = "bizpiano-crm-v1";
export const METRICS = Object.freeze({
  conversations: "Conversations",
  qualified: "Prospects qualifiés",
  calls: "Appels découverte",
  sales: "Ventes",
  revenue: "Chiffre d’affaires (€)",
});
export const STAGES = Object.freeze([
  "À répondre", "Message envoyé", "En discussion", "Qualifié", "Appel proposé",
  "Appel réservé", "Appel réalisé", "Client", "Sans suite",
]);

const MAX_JSON = 2_500_000;
const own = (o, k) => Object.hasOwn(o, k);
const isObject = (o) => o !== null && typeof o === "object" &&
  [Object.prototype, null].includes(Object.getPrototypeOf(o));
const check = (cond, msg) => { if (!cond) throw new Error(msg); };
const clone = (x) => JSON.parse(JSON.stringify(x));
const textValid = (s, max = 10_000) => typeof s === "string" && s.length <= max;
const arrayValid = (x, max) => Array.isArray(x) && x.length <= max;
const forbidden = new Set(["__proto__", "prototype", "constructor"]);
const idValid = (x) => typeof x === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/.test(x) &&
  !forbidden.has(x);
const sameFields = (value, names) => isObject(value) &&
  Object.keys(value).length === names.length && names.every(k => own(value, k));
const jsonRead = (raw) => {
  check(typeof raw === "string" && raw.length <= MAX_JSON, "Le fichier est trop volumineux.");
  try { return JSON.parse(raw); }
  catch { throw new Error("Ce fichier n’est pas un JSON lisible."); }
};

const dayStamp = (d) => {
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return NaN;
  const n = Date.parse(d + "T00:00:00Z");
  return Number.isFinite(n) && new Date(n).toISOString().slice(0, 10) === d ? n : NaN;
};
const dateValid = (s) => s === "" || Number.isFinite(dayStamp(s));

export function localDate(now = new Date()) {
  check(now instanceof Date && Number.isFinite(now.getTime()), "Date invalide.");
  return [String(now.getFullYear()).padStart(4, "0"), String(now.getMonth()+1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")].join("-");
}

export function dayNumber(start, now = new Date()) {
  const startDay = dayStamp(start);
  if (!Number.isFinite(startDay)) return 1;
  return Math.min(15, Math.max(1, (dayStamp(localDate(now))-startDay)/86400000+1));
}

function numericStats(value) {
  return sameFields(value, Object.keys(METRICS)) && Object.entries(value).every(([k,n]) =>
    typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1e9 &&
    (k === "revenue" || Number.isSafeInteger(n)));
}

export function newRun() {
  return {
    start: "", done: {}, dispositions: {}, difficult: false,
    stats: Object.fromEntries(Object.keys(METRICS).map(k => [k, 0])), reflection: "",
  };
}

/** Validate a 15-day campaign before it reaches UI or storage. */
export function validateCampaign(campaign) {
  check(isObject(campaign) && idValid(campaign.id) &&
    textValid(campaign.title, 160) && campaign.title.trim() && numericStats(campaign.goals) &&
    Array.isArray(campaign.days) && campaign.days.length === 15, "Campagne invalide : 15 jours et objectifs attendus.");
  for (const [i, day] of campaign.days.entries()) {
    check(isObject(day) && textValid(day.title, 160) && day.title.trim() &&
      Number.isInteger(day.minutes) && day.minutes > 0 && day.minutes <= 1440 &&
      arrayValid(day.tasks, 35) && day.tasks.length > 0, "Journée " + (i+1) + " invalide.");
    const seen = new Set();
    for (const task of day.tasks) {
      check(isObject(task) && idValid(task.id) && !seen.has(task.id) &&
        textValid(task.label, 1500) && task.label.trim() && typeof task.essential === "boolean",
      "Mission invalide ou dupliquée au jour " + (i+1) + ".");
      seen.add(task.id);
    }
    check(day.tasks.some(t => t.essential), "Aucune mission essentielle au jour " + (i+1) + ".");
    check(["reel", "stories", "cta", "dm"].every(k => textValid(day[k]) && day[k].trim()),
      "Scripts incomplets au jour " + (i+1) + ".");
  }
  return campaign;
}

const blank = () => ({
  campaigns: {}, active: "", leads: [],
  legacy: { tasks: [], history: [], metrics: { clics: null, rdv: null, ventes: null }, notes: "" },
  custom: [], editorial: {},
});

const leadFields = ["id", "alias", "stage", "note", "next", "date", "vsl", "freebie"];
const optionalLeadFields = ["campaignId", "contactedAt", "milestones"];
const milestoneNames = ["conversation", "qualified", "booked", "completed", "sale"];
export const newMilestones = () => ({
  conversation: false, qualified: false, booked: false, completed: false, sale: false, revenue: 0,
});
const nonnegativeAmount = (n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1e9;
const validMilestones = (m) => sameFields(m, [...milestoneNames, "revenue"]) &&
  milestoneNames.every(k => typeof m[k] === "boolean") && nonnegativeAmount(m.revenue);
const withFields = (value, required, optional) => isObject(value) &&
  required.every(k => own(value, k)) &&
  Object.keys(value).every(k => required.includes(k) || optional.includes(k));

/** Counts confirmed events once per fiche, never from a stage or message send. */
export function resultCounts(leads, run, campaignId) {
  const empty = () => ({conversations: 0, qualified: 0, booked: 0, completed: 0, sales: 0, revenue: 0});
  const recorded = empty(), unattributed = empty();
  const seen = new Set();
  for (const lead of (leads ?? [])) {
    if (!lead || !idValid(lead.id) || !validMilestones(lead.milestones) || seen.has(lead.id)) continue;
    const target = !lead.campaignId ? unattributed :
      idValid(campaignId) && lead.campaignId === campaignId ? recorded : null;
    if (!target) continue;
    seen.add(lead.id);
    const m = lead.milestones;
    target.conversations += Number(m.conversation);
    target.qualified += Number(m.qualified);
    target.booked += Number(m.booked);
    target.completed += Number(m.completed);
    target.sales += Number(m.sale);
    if (m.sale) target.revenue += m.revenue;
  }
  for (const totals of [recorded, unattributed]) {
    totals.revenue = Math.round(totals.revenue*100)/100;
  }
  // Old 'calls' did not distinguish proposed, booked and completed. Leave
  // legacy data as entered, separate from the attributed prospect counts.
  const legacy = numericStats(run?.stats) ? {...run.stats} : newRun().stats;
  return {recorded, legacy, unattributed};
}
function leadValid(l) {
  return withFields(l, leadFields, optionalLeadFields) && idValid(l.id) &&
    textValid(l.alias, 300) && l.alias.trim() && textValid(l.stage, 100) &&
    textValid(l.note) && textValid(l.next, 1500) && dateValid(l.date) &&
    typeof l.vsl === "boolean" && typeof l.freebie === "boolean" &&
    (!own(l, "campaignId") || l.campaignId === "" || idValid(l.campaignId)) &&
    (!own(l, "contactedAt") || dateValid(l.contactedAt)) &&
    (!own(l, "milestones") || validMilestones(l.milestones));
}

function legacyValid(legacy) {
  return sameFields(legacy, ["tasks", "history", "metrics", "notes"]) &&
    arrayValid(legacy.tasks, 5000) && legacy.tasks.every(t => isObject(t) &&
      textValid(t.id, 150) && textValid(t.title) && typeof t.done === "boolean") &&
    arrayValid(legacy.history, 5000) && legacy.history.every(e => isObject(e) &&
      textValid(e.at, 100) && textValid(e.message)) &&
    sameFields(legacy.metrics, ["clics", "rdv", "ventes"]) &&
    Object.values(legacy.metrics).every(n => n === null || textValid(n, 100)) &&
    textValid(legacy.notes, 150_000);
}

const dispositions = new Set(["empty", "deferred", "skipped", "reopened"]);
const taskMap = (map, valid) => isObject(map) && Object.entries(map).every(([day, tasks]) =>
  /^(?:[1-9]|1[0-5])$/.test(day) && isObject(tasks) && Object.keys(tasks).length <= 35 &&
  Object.entries(tasks).every(([id, value]) => idValid(id) && valid(value)));
function validRun(r) {
  return withFields(r, ["start", "done", "difficult", "stats", "reflection"], ["dispositions"]) &&
    dateValid(r.start) && typeof r.difficult === "boolean" && numericStats(r.stats) &&
    textValid(r.reflection, 150_000) && taskMap(r.done, v => typeof v === "boolean") &&
    (!own(r, "dispositions") || taskMap(r.dispositions, v => dispositions.has(v)));
}

function validateState(s) {
  // Read existing v2 backups without an editorial field; persist it only on a successful save.
  if (sameFields(s, ["campaigns", "active", "leads", "legacy", "custom"])) s = {...s, editorial:{}};
  check(sameFields(s, ["campaigns", "active", "leads", "legacy", "custom", "editorial"]) &&
    (s.active === "" || idValid(s.active)) && isObject(s.campaigns) &&
    Object.entries(s.campaigns).every(([k, r]) => idValid(k) && validRun(r)) &&
    arrayValid(s.leads, 10000) && s.leads.every(leadValid) &&
    new Set(s.leads.map(l => l.id)).size === s.leads.length &&
    legacyValid(s.legacy) && arrayValid(s.custom, 100), "Format de sauvegarde BizPiano invalide.");
  validateOverrides(s.editorial);
  const customIds = new Set();
  for (const c of s.custom) {
    validateCampaign(c);
    check(!customIds.has(c.id), "Identifiant de campagne dupliqué.");
    customIds.add(c.id);
  }
  // Supply defaults only after validation; do not strip invalid incoming data
  // or infer milestones from historical statuses.
  const campaigns = Object.fromEntries(Object.entries(s.campaigns).map(([id, r]) =>
    [id, own(r, "dispositions") ? r : {...r, dispositions: {}}]));
  const leads = s.leads.map(l => ({
    campaignId: "", contactedAt: "", milestones: newMilestones(), ...l,
  }));
  return {...s, campaigns, leads};
}

function readV2(payload) {
  check(sameFields(payload, ["version", "state"]) && payload.version === 2, "Version de sauvegarde inconnue.");
  return validateState(payload.state);
}

function makeSnapshot(s) {
  const snapshot = jsonRead(JSON.stringify({version: 2, state: validateState(s)}));
  readV2(snapshot);
  return snapshot;
}

function oldLead(l) {
  check(isObject(l) && typeof l.id === "string" && textValid(l.alias, 300) &&
    typeof l.stage === "string", "Fiche de l’ancien CRM illisible.");
  // Keep the original display stage, even when it is not in today's dropdown.
  const result = {
    id: l.id, alias: l.alias, stage: l.stage, note: l.note ?? "",
    next: l.next ?? "", date: l.date ?? "", vsl: l.vsl ?? false, freebie: l.freebie ?? false,
    campaignId: "", contactedAt: "", milestones: newMilestones(),
  };
  check(leadValid(result), "Fiche de l’ancien CRM invalide.");
  return result;
}

function mergeLegacy(current, payload) {
  check(isObject(payload) && arrayValid(payload.tasks, 5000) &&
    arrayValid(payload.leads, 10000) && arrayValid(payload.history, 5000),
  "Ancienne sauvegarde CRM invalide.");
  const result = clone(current);
  const packLead = l => JSON.stringify([...leadFields, ...optionalLeadFields].map(k => l[k]));
  const known = new Map(result.leads.map(l => [l.id, packLead(l)]));
  const addLead = (l) => {
    result.leads.push(l);
    known.set(l.id, packLead(l));
  };
  for (const [i, item] of payload.leads.entries()) {
    const lead = oldLead(item);
    const existing = known.get(lead.id);
    if (existing === undefined) addLead(lead);
    else if (existing !== packLead(lead)) {
      // Both versions survive a conflict; identical successive imports don't
      // generate another copy.
      const id = "ancien-" + i + "-" + lead.id.slice(0, 40);
      let candidate = { ...lead, id };
      let counter = 0;
      while (known.has(candidate.id) &&
        known.get(candidate.id) !== packLead(candidate)) candidate = { ...lead, id: id + "-" + ++counter };
      if (!known.has(candidate.id)) addLead(candidate);
    }
  }
  for (const key of ["tasks", "history"]) {
    const seen = new Set(result.legacy[key].map(item => JSON.stringify(item)));
    for (const item of payload[key]) {
      const row = JSON.stringify(item);
      if (!seen.has(row)) {
        seen.add(row);
        result.legacy[key].push(JSON.parse(row));
      }
    }
  }
  return validateState(result);
}

/** Reading does not write or delete keys. Explicit successful save records v2. */
export function openStore(storage) {
  const state = blank();
  let originalRaw = null;
  let error = "";
  try {
    originalRaw = storage.getItem(STORAGE_KEY);
    if (originalRaw !== null) Object.assign(state, readV2(jsonRead(originalRaw)));
    else {
      const legacyRaw = storage.getItem(LEGACY_KEY);
      const initial = legacyRaw === null ? blank() : mergeLegacy(state, jsonRead(legacyRaw));
      for (const k of Object.keys(initial.legacy.metrics)) initial.legacy.metrics[k] = storage.getItem("bizpiano_" + k);
      initial.legacy.notes = storage.getItem("bizpiano_notes") ?? "";
      Object.assign(state, validateState(initial));
    }
  } catch {
    error = "Le stockage local est illisible ou inaccessible. Aucune donnée n’a été écrasée.";
  }
  const commit = (next) => {
    check(!error, error);
    check(storage.getItem(STORAGE_KEY) === originalRaw, "Données modifiées ailleurs. Recharge avant d’enregistrer.");
    const raw = JSON.stringify({ version: 2, state: validateState(next) });
    // Validate the representation that the next page load will actually read.
    readV2(jsonRead(raw));
    storage.setItem(STORAGE_KEY, raw);
    originalRaw = raw;
  };
  return {
    state, error,
    persist() { commit(state); },
    backup() {
      check(!error, error);
      return makeSnapshot(state);
    },
    restore(payload) {
      check(!error, error);
      // Traverse the JSON serializer even for object inputs, to enforce JSON-only data.
      const parsed = jsonRead(typeof payload === "string" ? payload : JSON.stringify(payload));
      const next = own(parsed ?? {}, "version") ? readV2(parsed) : mergeLegacy(state, parsed);
      commit(next); // transactional: don't change the visible state before storage succeeds
      Object.assign(state, next);
      return state;
    },
    summary(campaign) {
      const id = campaign?.id;
      const run = idValid(id) && own(state.campaigns, id) ? state.campaigns[id] : newRun();
      check(validRun(run), "Progression invalide.");
      const days = Object.values(run.done);
      return {
        version: 2,
        day: dayNumber(run.start),
        completedTasks: days.reduce((sum, d) => sum + Object.values(d).filter(Boolean).length, 0),
        daysWorked: days.filter(d => Object.values(d).some(Boolean)).length,
        ...run.stats,
        // Existing keys remain manual (historical), while confirmed attributed
        // results get separate numeric keys that carry no CRM identifiers.
        recorded: resultCounts(state.leads, run, id).recorded,
      };
    },
  };
}
