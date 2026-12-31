'use strict';
// Seed and state validation plus the record hooks Core uses for counts, quality checks and cross-App references.
// Core runs validateSeed on every load and after every call, so it is linear in the account size.
const {references} = require('./domain-utils.cjs');
const data = require('./data.cjs');
const catalog = require('./catalog.cjs');
const nutrients = require('./nutrients.cjs');
const units = require('./units.cjs');
const biometrics = require('./biometrics.cjs');
const areas = require('./areas.cjs');
const {resolver, fold} = require('./foods.cjs');
const {fail, isDate, validTimeZone, idNumber} = require('./common.cjs');

const bad = message => fail('invalid_seed', message);
// Runs a check for one record and names that record (by ID only) when it fails.
function within(label, check) {
  try { return check(); } catch (e) {
    if (e.code === 'invalid_seed') throw e;
    bad(label + ' (' + (e.code || 'error') + '): ' + e.message);
  }
}
const KINDS = [['entry', 'entries'], ['custom_food', 'custom_foods'], ['recipe', 'recipes'], ['target_version', 'target_versions'],
  ['biometric', 'biometrics'], ['catalog_correction', 'catalog_corrections'], ['exercise', 'exercise'], ['water', 'water'], ['fast', 'fasts'],
  ['weight_goal', 'weight_goals'], ['custom_measure', 'custom_measures'], ['macro_template', 'macro_templates'], ['schedule', 'macro_schedules'],
  ['day_target', 'day_targets'], ['saved_meal', 'saved_meals'], ['repeat_item', 'repeat_items'], ['favorite', 'favorites'], ['grant', 'grants'],
  ['proposal', 'proposals'], ['notice', 'notices'], ['period', 'periods']];      // periods: absent until one is recorded
const ARRAYS = ['days', ...KINDS.map(([, key]) => key)];

function records(d) { return ARRAYS.flatMap(key => d[key] || []); }
function objects(d) { return records(d).map(r => r.id); }

function checkProfile(d) {
  const p = d.profile;
  if (p.person_id !== d.owner_person_id) bad('The profile must belong to the account owner.');
  if (!isDate(p.birth_date)) bad('The profile birth date is not a calendar date.');
  if (!validTimeZone(p.time_zone)) bad('The profile time zone is not a known IANA zone.');
  for (const s of p.life_stage) {
    if (!isDate(s.from) || (s.to !== null && (!isDate(s.to) || s.to < s.from))) bad('A life-stage period has invalid dates.');
  }
}

function checkIdsAndCounters(d) {
  const seen = new Set();
  for (const r of records(d)) {
    if (seen.has(r.id)) bad('Record ID ' + r.id + ' is used twice.');
    seen.add(r.id);
  }
  for (const [kind, key] of KINDS) for (const r of d[key] || []) {
    const n = idNumber(kind, r.id);
    if (n !== null && n > (d.counters[kind] ?? 0)) bad('counters.' + kind + ' is below the existing ID ' + r.id + '.');
  }
}

function checkDays(d) {
  const dates = new Set();
  for (const day of d.days) {
    if (!isDate(day.date) || day.id !== d.account_id + ':' + day.date) bad('Day ' + day.id + ' must be <account_id>:<date>.');
    if (dates.has(day.date)) bad('Two day records share the date ' + day.date + '.');
    dates.add(day.date);
  }
}

function checkCorrections(d) {
  const byFood = new Map();
  for (const c of d.catalog_corrections) {
    if (!catalog.isCatalogId(c.food_id)) bad('Correction ' + c.id + ' refers to an unknown catalog food.');
    const info = nutrients.info(c.nutrient);
    if (!info || c.unit !== info.unit) bad('Correction ' + c.id + ' must use the nutrient unit.');
    if (!byFood.has(c.food_id)) byFood.set(c.food_id, []);
    byFood.get(c.food_id).push(c);
  }
  for (const list of byFood.values()) {
    list.sort((a, b) => a.to_version - b.to_version).forEach((c, i) => {
      if (c.from_version !== i + 1 || c.to_version !== i + 2) bad('Corrections of ' + c.food_id + ' must form one version chain from 1.');
    });
  }
}

function checkPortions(owner, portions, serving) {
  const labels = new Set();
  for (const p of portions) {
    if (!(p.grams > 0) || units.isMassUnit(p.label) || labels.has(p.label)) bad(owner + ' has an invalid or repeated portion.');
    labels.add(p.label);
  }
  if (serving && !portions.some(p => p.label === serving.label && p.grams === serving.grams)) bad(owner + ': the serving must be one of its portions.');
}

function checkVersions(owner, versions) {
  versions.forEach((v, i) => {
    if (v.version !== i + 1) bad(owner + ' versions must be numbered 1, 2, 3, ...');
    if (i && Date.parse(v.created_at) < Date.parse(versions[i - 1].created_at)) bad(owner + ' versions must be in creation order.');
  });
}

function checkFoods(d) {
  const categories = data.get().categories, names = new Set();
  for (const f of d.custom_foods) {
    checkVersions('Custom food ' + f.id, f.versions);
    for (const v of f.versions) {
      if (!categories.has(v.category)) bad('Custom food ' + f.id + ' has an unknown category.');
      checkPortions('Custom food ' + f.id, v.portions, v.serving);
    }
    if (f.status === 'active') {
      const key = fold(f.versions[f.versions.length - 1].name);
      if (names.has(key)) bad('Two active custom foods share a name (case-insensitive).');
      names.add(key);
    }
  }
  for (const r of d.recipes) {
    checkVersions('Recipe ' + r.id, r.versions);
    for (const v of r.versions) {
      if (!(v.servings > 0)) bad('Recipe ' + r.id + ' needs a positive serving count.');
      if (v.sizes) checkPortions('Recipe ' + r.id, [{label: v.serving_name || 'serving', grams: 1}, ...v.sizes]);
    }
  }
}

function checkEntries(d, r) {
  for (const e of d.entries) {
    if (!isDate(e.date)) bad('Entry ' + e.id + ' has an invalid date.');
    within('Entry ' + e.id, () => units.toGrams(r.resolve(e.food.id, e.food.version), e.amount, e.unit));
    let at = Date.parse(e.logged_at);
    (e.history || []).forEach((h, i, all) => {
      if (h.rev !== i + 2) bad('Entry ' + e.id + ' history revisions must count up from 2.');
      if (Date.parse(h.at) < at) bad('Entry ' + e.id + ' history must be in time order.');
      if (h.change === 'deleted' && i !== all.length - 1) bad('Entry ' + e.id + ' changed after it was deleted.');
      if (!isDate(h.previous.date)) bad('Entry ' + e.id + ' history has an invalid date.');
      at = Date.parse(h.at);
    });
  }
}

function checkTargets(d) {
  for (const v of d.target_versions) {
    if (!isDate(v.effective_from)) bad('Target version ' + v.id + ' has an invalid effective date.');
    for (const row of Object.values(v.nutrients)) {
      if (!Object.hasOwn(row, 'minimum') && !Object.hasOwn(row, 'maximum')) bad('Target version ' + v.id + ' has an empty nutrient row.');
      if (typeof row.minimum === 'number' && typeof row.maximum === 'number' && row.minimum > row.maximum) {
        bad('Target version ' + v.id + ' has a minimum above its maximum.');
      }
    }
  }
}

function checkBiometrics(d) {
  for (const b of d.biometrics) {
    within('Reading ' + b.id, () => biometrics.checkReading(b.kind, b.unit, b.values, b.context, d));
    if ((b.source === 'manual') !== (b.device_label === null)) bad('Reading ' + b.id + ': only device readings carry a device label.');
  }
}

function validateSeed(ctx, d) {
  references(ctx, d);
  try {
    checkProfile(d);
    checkIdsAndCounters(d);
    checkDays(d);
    checkCorrections(d);
    checkFoods(d);
    const r = resolver(d);
    for (const rcp of d.recipes) for (const v of rcp.versions) within('Recipe ' + rcp.id + ' v' + v.version, () => r.resolve(rcp.id, v.version));
    checkEntries(d, r);
    checkTargets(d);
    checkBiometrics(d);
    areas.validate(d, {bad, within, resolver: r, ctx});
  } catch (e) {
    if (e.code === 'invalid_seed') throw e;
    fail('invalid_seed', 'Seed rejected (' + (e.code || 'error') + '): ' + e.message);
  }
}

module.exports = {validateSeed, records, objects, references: () => []};
