/** Pure campaign editorial version model. Shared and local lineages stay distinct. */
export const STATUSES = Object.freeze(["brouillon", "à valider", "validé", "tourné", "publié"]);
const common = { objective: "Objectif", title: "Titre" };
const message = Object.freeze({ ...common, text: "Texte", cta: "Appel à l’action" });
export const FIELDS = Object.freeze({
  reel: Object.freeze({
    ...common,
    hook: "Accroche",
    development: "Développement",
    demonstration: "Démonstration",
    durationSeconds: "Durée (en secondes)",
    description: "Description",
    cta: "Appel à l’action",
  }),
  story: message,
  dm: message,
  followup: message,
  call: message,
});

const MAX_ITEMS = 3000;
const MAX_VERSIONS = 1000;
const MAX_FIELD_LENGTH = 20000;
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/;
const unsafeNames = new Set(["__proto__", "constructor", "prototype"]);
const owns = (object, key) => Object.hasOwn(object, key);
const validId = (id) => typeof id === "string" && idPattern.test(id) && !unsafeNames.has(id);
const validKind = (kind) => typeof kind === "string" && owns(FIELDS, kind);
const plain = (o) => o !== null && typeof o === "object" &&
  [Object.prototype, null].includes(Object.getPrototypeOf(o));
const check = (condition, message) => { if (!condition) throw new Error(message); };
const exactFields = (o, keys) => plain(o) &&
  Reflect.ownKeys(o).length === keys.length && keys.every(k => owns(o, k));

function fieldValid(field, value) {
  return field === "durationSeconds" ?
    Number.isInteger(value) && value >= 1 && value <= 3600 :
    typeof value === "string" && value.length <= MAX_FIELD_LENGTH;
}

function validateFields(kind, fields) {
  const keys = Object.keys(FIELDS[kind]);
  check(exactFields(fields, keys) && keys.every(k => fieldValid(k, fields[k])),
    "Champs du contenu éditorial invalides ou incomplets.");
}

function validateItem(item) {
  check(exactFields(item, ["id", "kind", "versions"]) && validId(item.id) && validKind(item.kind),
    "Fiche éditoriale invalide.");
  check(Array.isArray(item.versions) && item.versions.length > 0 && item.versions.length <= MAX_VERSIONS,
    "Historique éditorial invalide.");
  const fields = Object.keys(FIELDS[item.kind]);
  for (const [i, version] of item.versions.entries()) {
    check(exactFields(version, ["version", "status", ...fields]) &&
      version.version === i + 1 && STATUSES.includes(version.status) &&
      fields.every(k => fieldValid(k, version[k])), "Version éditoriale invalide.");
  }
  return item;
}

export function validateCatalog(catalog) {
  check(exactFields(catalog, ["schema", "items"]) && catalog.schema === 1 &&
    Array.isArray(catalog.items) && catalog.items.length <= MAX_ITEMS, "Catalogue éditorial invalide.");
  const seen = new Set();
  for (const item of catalog.items) {
    validateItem(item);
    check(!seen.has(item.id), "Identifiant éditorial dupliqué.");
    seen.add(item.id);
  }
  return catalog;
}

export function validateOverrides(map) {
  check(plain(map), "Révisions éditoriales locales invalides.");
  const ids = Reflect.ownKeys(map);
  check(ids.length <= MAX_ITEMS, "Trop de révisions éditoriales locales.");
  for (const id of ids) {
    check(validId(id) && validateItem(map[id]).id === id, "Clé de révision éditoriale locale invalide.");
  }
  return map;
}

export function currentVersion(item) {
  return item.versions.at(-1);
}

export function editContent(item, fields) {
  validateItem(item);
  validateFields(item.kind, fields);
  check(item.versions.length < MAX_VERSIONS, "Historique éditorial complet.");
  const next = {
    version: currentVersion(item).version + 1,
    status: "brouillon",
    ...Object.fromEntries(Object.keys(FIELDS[item.kind]).map(k => [k, fields[k]])),
  };
  return { ...item, versions: [...item.versions, next] };
}

export function setContentStatus(item, version, status) {
  validateItem(item);
  const latest = currentVersion(item);
  check(version === latest.version, "Seule la version active peut changer de statut.");
  check(STATUSES.includes(status), "Statut éditorial invalide.");
  return {
    ...item, versions: [...item.versions.slice(0, -1), { ...latest, status }],
  };
}

/**
 * Work on the latest current version in one lineage. A local lineage always
 * wins display, even if an updated shared snapshot reuses/advances its version
 * number. Comparison/publication is explicit: never silently merge contents.
 * This lookup does not mutate or replace either input.
 */
export function resolveContent(baseCatalog, overrideById, id) {
  if (!validId(id)) return undefined;
  if (overrideById && owns(overrideById, id)) return overrideById[id];
  return baseCatalog?.items?.find(item => item.id === id);
}
