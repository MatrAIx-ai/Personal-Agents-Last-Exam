'use strict';
// The profile, the body facts and the energy use worked out from it, and the settings.
const activity = require('./activity.cjs');
const biometrics = require('./biometrics.cjs');
const measures = require('./measures.cjs');
const nutrients = require('./nutrients.cjs');
const targets = require('./targets.cjs');
const units = require('./units.cjs');
const {resolver} = require('./foods.cjs');
const {MEALS, fail, copy, requireDate, isDate, ageOn, validTimeZone, today, round, log} = require('./common.cjs');

const AGES = [19, 120];                      // the default targets cover adults
const BMR_KCAL = [500, 5000];
// Baseline activity as a share of the BMR: the usual activity factors 1.2, 1.375, 1.55 and 1.725, less the BMR itself.
const BASELINE = {none: 0, sedentary: 0.2, light: 0.375, moderate: 0.55, very: 0.725};
const TEF = 0.1;                             // digesting food uses about a tenth of its energy

// ---- body facts ----
const roundTo = (x, digits) => Number(x.toFixed(digits));
function weightOn(state, date) {
  const list = biometrics.weights(state).filter(w => w.date <= date), w = list[list.length - 1];
  return w ? {kg: round(w.kg), date: w.date, reading_id: w.id} : null;
}
// Body fat in percent: entered in the profile, else the latest reading, else Deurenberg's estimate for adults
// (1.2 x BMI + 0.23 x age - 10.8 for men - 5.4; Br J Nutr 1991;65:105-114).
function bodyFat(state, date, bmi, age) {
  if (state.settings.body_fat_pct !== null) return {pct: state.settings.body_fat_pct, source: 'entered'};
  let latest = null;
  for (const b of state.biometrics) if (b.kind === 'body_fat' && (!latest || Date.parse(b.taken_at) >= Date.parse(latest.taken_at))) {
    if (biometrics.view(state, b).date <= date) latest = b;
  }
  if (latest) return {pct: latest.values.value, source: 'reading'};
  if (bmi === null) return {pct: null, source: null};
  return {pct: roundTo(Math.min(75, Math.max(2, 1.2 * bmi + 0.23 * age - (state.profile.sex === 'male' ? 10.8 : 0) - 5.4)), 1), source: 'estimated'};
}
function facts(state, date) {
  const p = state.profile, age = ageOn(p.birth_date, date), weight = weightOn(state, date);
  const bmi = weight ? roundTo(weight.kg / (p.height_cm / 100) ** 2, 1) : null, body_fat = bodyFat(state, date, bmi, age);
  return {age, weight, bmi, body_fat, lean_mass_kg: weight ? round(weight.kg * (1 - body_fat.pct / 100)) : null};
}

// ---- energy use ----
// The Mifflin-St Jeor equation (Am J Clin Nutr 1990;51:241-247), or the BMR entered in the settings.
function bmrOn(state, date) {
  const p = state.profile, kg = biometrics.weightLookup(state)(date);
  if (state.settings.energy.bmr_kcal !== null) return {kcal: state.settings.energy.bmr_kcal, formula: 'entered'};
  const kcal = kg === null ? null : 10 * kg + 6.25 * p.height_cm - 5 * ageOn(p.birth_date, date) + (p.sex === 'male' ? 5 : -161);
  return {kcal: kcal === null ? null : Math.round(kcal), formula: 'Mifflin-St Jeor'};
}
// Energy used on a date in kcal, given the exercise burned and the energy eaten that day.
function expenditure(state, date, exerciseKcal, consumed) {
  const s = state.settings.energy, {kcal: bmr, formula} = bmrOn(state, date);
  if (bmr === null) return {bmr, baseline: null, baseline_level: s.baseline, exercise: null, tef: null, total: null, formula};
  const baseline = Math.round(bmr * BASELINE[s.baseline]), exercise = Math.round(exerciseKcal || 0), tef = s.tef ? Math.round((consumed || 0) * TEF) : 0;
  return {bmr, baseline, baseline_level: s.baseline, exercise, tef, total: bmr + baseline + exercise + tef, formula};
}
// What the person uses at rest and in daily life; exercise and digestion are counted on the day they happen.
function maintenance(state, date) {
  const {bmr, baseline} = expenditure(state, date, 0, 0);
  return bmr === null ? null : bmr + baseline;
}
function eatenOn(state, date) {
  const {isLive} = require('./diary.cjs');   // here, because the diary itself uses this module
  const r = resolver(state), items = state.entries.filter(e => e.date === date && isLive(e)).map(e => {
    const food = r.resolve(e.food.id, e.food.version);
    return {...units.measure(food, e.amount, e.unit), per100: food.nutrients};
  });
  return nutrients.totals(items).nutrients.energy ?? 0;
}

// ---- profile tools ----
function profileView(state, date) {
  const p = state.profile, {life_stage} = targets.profileOn(state, date);
  return {display_name: p.display_name, sex: p.sex, birth_date: p.birth_date, height_cm: p.height_cm, activity_level: p.activity, timezone: p.time_zone,
    units: copy(p.units), life_stages: p.life_stage.filter(s => s.kind !== 'general').map(copy), life_stage, ...facts(state, date)};
}
function overview(ctx, state, date) {
  return {date, profile: profileView(state, date), expenditure: expenditure(state, date, activity.burnOn(state, date), eatenOn(state, date))};
}
const get = (ctx, state, args) => overview(ctx, state, args.date === undefined ? today(ctx, state) : requireDate(args.date));

function checkLifeStages(sex, list) {
  if (list.length && sex !== 'female') fail('invalid_arguments', 'Pregnancy and breastfeeding periods need sex female; send an empty life_stages to remove them.');
  const sorted = [...list].sort((a, b) => (a.from < b.from ? -1 : 1));
  sorted.forEach((s, i) => {
    requireDate(s.from, 'start of a period');
    if (s.to !== null) requireDate(s.to, 'end of a period');
    if (s.to !== null && s.to < s.from) fail('invalid_date_range', 'A pregnancy or breastfeeding period ends before it starts.');
    const next = sorted[i + 1];
    if (next && (s.to === null || s.to >= next.from)) fail('invalid_date_range', 'Two pregnancy or breastfeeding periods overlap.');
  });
  return sorted;
}
function checkBodyFat(pct) {
  if (pct !== null && !(pct >= 2 && pct <= 75)) fail('implausible_value', 'Body fat is between 2 and 75 percent.');
}
function update(ctx, state, args) {
  const p = state.profile, now = today(ctx, state), changed = Object.keys(args);
  if (!changed.length) fail('invalid_arguments', 'Give at least one part of the profile to change.');
  if (args.display_name !== undefined && !args.display_name.trim()) fail('invalid_arguments', 'The name cannot be blank.');
  if (args.birth_date !== undefined) {
    const age = isDate(args.birth_date) ? ageOn(args.birth_date, now) : fail('invalid_arguments', 'The birth date is not a calendar date.');
    if (!(age >= AGES[0] && age <= AGES[1])) fail('invalid_range', 'The default targets cover ages ' + AGES[0] + ' to ' + AGES[1] + '.');
  }
  if (args.timezone !== undefined && !validTimeZone(args.timezone)) fail('invalid_arguments', 'The time zone is not a known IANA zone.');
  if (args.body_fat_pct !== undefined) checkBodyFat(args.body_fat_pct);
  const stages = checkLifeStages(args.sex ?? p.sex, args.life_stages ?? p.life_stage.filter(s => s.kind !== 'general'));
  Object.assign(p, {display_name: args.display_name?.trim() ?? p.display_name, sex: args.sex ?? p.sex, birth_date: args.birth_date ?? p.birth_date,
    height_cm: args.height_cm ?? p.height_cm, activity: args.activity_level ?? p.activity, time_zone: args.timezone ?? p.time_zone,
    units: {...p.units, ...args.units}, life_stage: stages.map(copy)});
  if (args.body_fat_pct !== undefined) state.settings.body_fat_pct = args.body_fat_pct;
  log(ctx, 'morselog.profile_updated', {changed_fields: changed});
  return overview(ctx, state, today(ctx, state));
}

// ---- settings tools ----
const between = (x, lo, hi) => x > lo && x <= hi;
function checkSettings(args) {
  for (const id of Object.keys(args.visible_nutrients || {})) if (!nutrients.isNutrient(id)) fail('invalid_nutrient', 'visible_nutrients names an unknown nutrient.');
  for (const id of Object.keys(args.diary?.groups || {})) if (!MEALS.includes(id)) fail('invalid_arguments', 'diary.groups names an unknown diary group.');
  for (const name of Object.values(args.diary?.groups || {})) if (name !== null && !name.trim()) fail('invalid_arguments', 'A diary group name cannot be blank.');
  if (args.net_carbs_without && new Set(args.net_carbs_without).size !== args.net_carbs_without.length) fail('invalid_arguments', 'net_carbs_without names a nutrient twice.');
  if (args.highlighted && new Set(args.highlighted).size !== args.highlighted.length) fail('invalid_arguments', 'A nutrient is highlighted twice.');
  if (args.water?.goal_ml !== undefined && !between(args.water.goal_ml, 0, 20000)) fail('invalid_range', 'The water goal is more than 0 and at most 20,000 ml.');
  if (args.water?.sizes_ml?.some(x => !between(x, 0, 5000))) fail('invalid_range', 'A glass or bottle holds more than 0 and at most 5,000 ml.');
  const bmr = args.energy?.bmr_kcal;
  if (bmr !== undefined && bmr !== null && !(bmr >= BMR_KCAL[0] && bmr <= BMR_KCAL[1])) fail('invalid_range', 'A BMR is between 500 and 5,000 kcal.');
  if (args.body_fat_pct !== undefined) checkBodyFat(args.body_fat_pct);
}
// Applies {id: value | null} to a map that keeps only what differs from the default.
function patchMap(map, changes, isDefault) {
  for (const [id, value] of Object.entries(changes || {})) {
    if (value === null || isDefault(id, value)) delete map[id]; else map[id] = value;
  }
}
// What net carbs leave out; a state from before this choice keeps the usual two.
const netWithout = settings => settings.net_carbs_without ?? ['fiber', 'sugar_alcohol'];
const settingsView = settings => ({...copy(settings), net_carbs_without: [...netWithout(settings)]});
const settingsGet = (ctx, state) => ({settings: settingsView(state.settings)});
function settingsUpdate(ctx, state, args) {
  const changed = Object.keys(args), s = state.settings;
  if (!changed.length) fail('invalid_arguments', 'Give at least one setting to change.');
  checkSettings(args);
  patchMap(s.visible_nutrients, args.visible_nutrients, (id, shown) => shown === !!nutrients.info(id).visible);
  const {groups, ...diary} = args.diary || {};
  patchMap(s.diary.groups, groups && Object.fromEntries(Object.entries(groups).map(([id, name]) => [id, name && name.trim()])), () => false);
  Object.assign(s.diary, diary);
  Object.assign(s.water, args.water);
  Object.assign(s.energy, args.energy);
  for (const key of ['highlighted', 'carbs', 'net_carbs_without', 'body_fat_pct', 'research_opt_in']) if (args[key] !== undefined) s[key] = args[key];
  log(ctx, 'morselog.settings_updated', {changed_fields: changed});
  return settingsGet(ctx, state);
}

function validate(d, {bad}) {
  const s = d.settings;
  try { checkSettings(s); checkLifeStages(d.profile.sex, d.profile.life_stage.filter(x => x.kind !== 'general')); } catch (e) { bad('The profile or settings are not valid: ' + e.message); }
}

module.exports = {netWithout, settingsView, expenditure, maintenance, facts, get, update, settingsGet, settingsUpdate, validate};
