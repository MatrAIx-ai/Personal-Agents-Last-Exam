'use strict';
// Targets: dated versions layered over defaults from data/dri.json.
//
// Resolution for a date D: defaults for the person on D (age, sex, life stage, weight), then every version with
// effective_from <= D in order (effective_from, then created_at, then creation order). Each version stores only what
// it changes: per nutrient side (minimum / maximum) a number sets it, null clears it, an absent key leaves it.
//
// Professional rule: a side last set by a professional stays the "professional limit" until a version overrides
// it. Loosening it (a higher maximum, a lower minimum, or clearing it) requires a reason, and the stored
// row is marked override: true. Tightening it needs nothing, and a later self tightening does not release it.
// A professional's energy or macro target is replaced only with a reason too. A version that did either is marked override: true itself.
//
// Day plan: a macro template chosen for the date (day_targets) goes before the weekly schedule, and that before the
// versions, for energy and macros only. A date can also be given its usual targets, those of the versions, without any template. A template never replaces a professional's energy or macros, and a professional
// limit on protein, carbs or fat holds back its grams.
const data = require('./data.cjs');
const nutrients = require('./nutrients.cjs');
const biometrics = require('./biometrics.cjs');
const {fail, copy, nextId, requireDate, ageOn, daysBetween, round, today, log} = require('./common.cjs');

const SIDES = ['minimum', 'maximum'];
const MACROS = ['protein', 'carbs', 'fat'];
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const KCAL_PER_GRAM = {protein: 4, carbs: 4, sugars: 4, added_sugars: 4, fiber: 2, fat: 9, saturated: 9, monounsaturated: 9, polyunsaturated: 9,
  trans: 9, alcohol: 7};

function ordered(state) {
  return state.target_versions.map((v, i) => ({v, i})).sort((a, b) =>
    (a.v.effective_from < b.v.effective_from ? -1 : a.v.effective_from > b.v.effective_from ? 1 : 0) ||
    Date.parse(a.v.created_at) - Date.parse(b.v.created_at) || a.i - b.i).map(x => x.v);
}

// Versions only (no defaults) as of a date.
function fromVersions(list, date) {
  const sides = {};
  let energy = null, macros = null, last = null;
  for (const v of list) {
    if (v.effective_from > date) break;
    last = v;
    if (v.energy) energy = {kcal: v.energy.kcal, set_by: v.set_by, version_id: v.id};
    if (v.macros) macros = {...v.macros, set_by: v.set_by, version_id: v.id};
    for (const [id, row] of Object.entries(v.nutrients)) {
      const s = sides[id] || (sides[id] = {minimum: null, maximum: null, professional: {minimum: null, maximum: null}});
      for (const side of SIDES) {
        if (!Object.hasOwn(row, side)) continue;
        s[side] = {value: row[side], set_by: row.set_by, override: row.override, version_id: v.id};
        if (row.set_by === 'professional') s.professional[side] = {value: row[side], version_id: v.id};
        else if (row.override) s.professional[side] = null;   // an explicit override releases the professional limit
      }
    }
  }
  return {sides, energy, macros, last};
}

// ---- defaults (data/dri.json) ----
// The life stage on a date. A pregnancy period's `from` is the start of the pregnancy: trimester 1 is days 0-90,
// 2 is days 91-181, 3 from day 182. A lactation period's `from` is the birth: postpartum months are whole calendar
// months since then. A stage the DRI tables do not cover (for example lactation after 12 months) uses the general group.
function lifeStage(profile, date) {
  const s = profile.life_stage.find(x => x.from <= date && (x.to === null || date <= x.to));
  if (!s || s.kind === 'general') return {kind: 'general'};
  if (s.kind === 'pregnancy') return {kind: 'pregnancy', trimester: Math.min(3, 1 + Math.floor(daysBetween(s.from, date) / 91))};
  const [fy, fm, fd] = s.from.split('-').map(Number), [y, m, d] = date.split('-').map(Number);
  return {kind: 'lactation', months: (y - fy) * 12 + (m - fm) - (d < fd ? 1 : 0)};
}
const inBand = (lo, hi, x) => (lo === undefined || lo === null || lo <= x) && (hi === undefined || hi === null || x <= hi);
const stageFits = (row, stage) => row.life_stage === stage.kind &&
  (stage.kind !== 'pregnancy' || row.trimester === stage.trimester) &&
  (stage.kind !== 'lactation' || inBand(row.postpartum_months_min, row.postpartum_months_max, stage.months));
function driGroup(dri, sex, age, stage) {
  const fits = g => g.sex === sex && inBand(g.age_min, g.age_max, age);
  return (dri.groups || []).find(g => fits(g) && stageFits(g, stage)) ||
    (dri.groups || []).find(g => fits(g) && g.life_stage === 'general') || null;
}
// The activity level of the profile as one of the three the Dietary Guidelines tell apart.
const GUIDELINE_ACTIVITY = {none: 'sedentary', sedentary: 'sedentary', light: 'moderately_active', moderate: 'active', very: 'active'};
// Energy: the Appendix 2 row for sex, age and activity, plus the pregnancy or lactation adjustment (Table A2-3).
function defaultEnergy(dri, p, age, stage, sources) {
  const row = (dri.energy || []).find(e => e.sex === p.sex && inBand(e.age_min, e.age_max, age) && e.activity === GUIDELINE_ACTIVITY[p.activity]);
  if (!row) return null;
  if (row.source) sources.add(row.source);
  const adjust = stage.kind === 'general' ? null : (dri.energy_adjustments || []).find(a => stageFits(a, stage));
  if (adjust && adjust.source) sources.add(adjust.source);
  return row.kcal + (adjust ? adjust.kcal_change : 0);
}
// defaults(state, date) -> {group, kcal, sides: {id: {minimum, maximum}}, sources: [ids]}
//
// Default rule. Each source gives candidate sides for a nutrient; the default minimum is the largest candidate
// minimum and the default maximum is the smallest candidate maximum. Sources:
//   - `values` of the DRI group, kinds "minimum" and "maximum" only (DGA Table A1-2 minimums, ODS UL maximums).
//     `form_specific_uls` apply to supplements or one chemical form and are never target maximums.
//   - `percent_ranges` of the group (AMDR and the DGA saturated-fat limit) as grams of the energy in effect
//     (kcal x % / 4 for carbs and protein, / 9 for fats).
//   - `per_kg` rules (DGA 2025-2030 protein) times the latest weight reading on or before the date. A nutrient
//     with a per-kg rule uses only that rule, so without a weight it is "Not set".
// So carbs minimum = max(RDA grams, AMDR low % x energy / 4) and maximum = AMDR high % x energy / 4; fat minimum and
// maximum = AMDR % x energy / 9; protein = 1.2 to 1.6 g/kg x the latest weight (unset with no weight).
function defaultsFor(state, date, weights, energyOverride) {
  const dri = data.get().dri, p = state.profile, age = ageOn(p.birth_date, date), sources = new Set(), stage = lifeStage(p, date);
  const group = driGroup(dri, p.sex, age, stage);
  const defaultKcal = defaultEnergy(dri, p, age, stage, sources);
  const kcal = energyOverride !== null && energyOverride !== undefined ? energyOverride : defaultKcal;
  const perKg = new Set((dri.per_kg || []).map(r => r.nutrient)), candidates = {};
  const offer = (id, side, value, source, viaKg = false) => {
    if (!nutrients.isNutrient(id) || id === 'energy' || value === null || value === undefined) return;
    if (perKg.has(id) && !viaKg) return;
    (candidates[id] ||= {minimum: [], maximum: []})[side].push({value, source});
  };
  const kg = weights(date);
  if (kg !== null) for (const row of dri.per_kg || []) {
    offer(row.nutrient, row.kind === 'maximum' ? 'maximum' : 'minimum', row.value * kg, row.source, true);
    if (row.upper !== undefined && row.upper !== null) offer(row.nutrient, 'maximum', row.upper * kg, row.source, true);
  }
  if (group) for (const row of dri.values || []) {
    if (row.group === group.id && (row.kind === 'minimum' || row.kind === 'maximum')) offer(row.nutrient, row.kind, row.value, row.source);
  }
  if (group && kcal) for (const row of dri.percent_ranges || []) {
    const factor = KCAL_PER_GRAM[row.nutrient];
    if (row.group !== group.id || !factor) continue;
    if (row.min_pct !== undefined && row.min_pct !== null) offer(row.nutrient, 'minimum', kcal * row.min_pct / 100 / factor, row.source);
    if (row.max_pct !== undefined && row.max_pct !== null) offer(row.nutrient, 'maximum', kcal * row.max_pct / 100 / factor, row.source);
  }
  const sides = {};
  for (const [id, c] of Object.entries(candidates)) {
    const pick = (list, better) => list.reduce((best, x) => (best === null || better(x.value, best.value) ? x : best), null);
    const min = pick(c.minimum, (a, b) => a > b), max = pick(c.maximum, (a, b) => a < b);
    for (const x of [min, max]) if (x && x.source) sources.add(x.source);
    sides[id] = {minimum: min ? round(min.value) : null, maximum: max ? round(max.value) : null};
  }
  return {group: group ? group.id : null, kcal: defaultKcal, sides, sources: [...sources]};
}

// ---- day plans ----
const weekdayOf = date => WEEKDAYS[((daysBetween('1970-01-05', date) % 7) + 7) % 7];   // 1970-01-05 was a Monday
// The schedule version in effect on a date (the latest effective_from, then the latest created), or null.
function scheduleOn(state, date) {
  let found = null;
  for (const v of state.macro_schedules) {
    if (v.effective_from <= date && (!found || v.effective_from > found.effective_from ||
      (v.effective_from === found.effective_from && Date.parse(v.created_at) >= Date.parse(found.created_at)))) found = v;
  }
  return found;
}
// What a day without any template goes by, as a plan: `template_id` is null in its day_targets record.
const USUAL = {source: 'day', template_id: null, name: 'Usual targets'};
// date -> [{source, template}], the day's own template first; null when the date was given its usual targets.
function planLookup(state) {
  const templates = new Map(state.macro_templates.map(t => [t.id, t])), days = new Map(state.day_targets.map(d => [d.date, d.template_id]));
  return date => {
    if (days.get(date) === null) return null;
    const schedule = scheduleOn(state, date);
    return [['day', days.get(date)], ['schedule', schedule && schedule.days[weekdayOf(date)]]].filter(([, id]) => id)
      .map(([source, id]) => ({source, template: templates.get(id)}));
  };
}
// Applies the plan of a date to what the versions give: {energy, macros, plan, held}.
function withPlan(v, layers) {
  if (layers === null) return {energy: v.energy && copy(v.energy), macros: v.macros && copy(v.macros), plan: {...USUAL}, held: []};
  const held = [], pick = part => {
    const layer = layers.find(l => l.template[part] !== null);
    if (!layer) return null;
    if (v[part === 'kcal' ? 'energy' : 'macros']?.set_by !== 'professional') return layer;
    held.push(part === 'kcal' ? 'energy' : 'macros');
    return null;
  };
  const kcal = pick('kcal'), macros = pick('macros'), top = layers.find(l => l === kcal || l === macros);
  return {
    energy: kcal ? {kcal: kcal.template.kcal, set_by: 'self', version_id: kcal.template.id} : v.energy && copy(v.energy),
    macros: macros ? {...macros.template.macros, set_by: 'self', version_id: macros.template.id} : v.macros && copy(v.macros),
    plan: top ? {source: top.source, template_id: top.template.id, name: top.template.name} : null, held
  };
}

// The limit a professional set for a side of a nutrient, or null.
const heldLimit = (sides, side) => sides?.professional[side]?.value ?? null;
// A gram target kept inside the limits a professional set for that nutrient.
function withinLimit(grams, sides) {
  const low = heldLimit(sides, 'minimum'), high = heldLimit(sides, 'maximum');
  if (high !== null) grams = Math.min(grams, high);
  return low !== null ? Math.max(grams, low) : grams;
}

// What a day is measured against, for each nutrient: {target, low, high}. Energy and the grams of a macro split are one
// number, met up to a tenth either way, but never beyond a professional's limit; any other target is a range.
const ROOM = 0.1;
const goalAt = (target, sides) => ({target, low: Math.max(target * (1 - ROOM), heldLimit(sides, 'minimum') ?? 0), high: Math.min(target * (1 + ROOM), heldLimit(sides, 'maximum') ?? Infinity)});
const NO_GOAL = {target: null, low: null, high: null};
// What a percent is a percent of: the one number, else the minimum, else the maximum.
const basisOf = goal => goal.target ?? goal.low ?? goal.high;
// Only reported values count toward a target, so a sum can only be too low: `over` always holds, but `under` (or staying
// below a maximum) says nothing when no food, or fewer than half of them, reports the nutrient: that is `not_reported`. `gap`
// is how many foods' worth is missing, the same for a food without the value and for the ingredients of a recipe.
function judge({low, high}, value, gap, entries) {
  if (low === null && high === null) return 'unset';
  if (high !== null && value !== null && value > high) return 'over';
  if (low !== null && value !== null && value >= low) return 'within';
  if (value === null || nutrients.mostlyMissing(gap, entries)) return 'not_reported';
  return low !== null ? 'under' : 'within';
}

const RANK = {professional: 3, self: 2, default: 1};
// Everything about the targets of one date. Every page, report and suggestion takes them from here (planner, forDate), so none
// can measure a day against other numbers than the diary does.
function resolveDate(state, list, weights, plans, exercise, date) {
  const v = fromVersions(list, date), {energy, macros: split, plan, held} = withPlan(v, plans(date));
  const d = defaultsFor(state, date, weights, energy ? energy.kcal : null);
  const kcal = energy ? energy.kcal : d.kcal;
  let macros = null;
  if (split) {
    const grams = {};
    for (const k of MACROS) {
      const wanted = split.mode === 'grams' ? split[k] : kcal ? kcal * split[k] / 100 / KCAL_PER_GRAM[k] : null;
      grams[k] = wanted === null ? null : round(split.set_by === 'professional' ? wanted : withinLimit(wanted, v.sides[k]));
      if (wanted !== null && grams[k] !== round(wanted)) held.push(k);
    }
    macros = {mode: split.mode, protein: split.protein, carbs: split.carbs, fat: split.fat, grams, set_by: split.set_by, version_id: split.version_id};
  }
  // The carbs of a split are net carbs for a person who counts those. The general range gives way to a split either way.
  const net = state.settings.carbs === 'net', splitGrams = id => (macros && MACROS.includes(id) ? macros.grams[id] : null);
  const rows = nutrients.registry().filter(n => n.id !== 'energy').flatMap(n => {
    const s = v.sides[n.id], usual = d.sides[n.id] || {minimum: null, maximum: null}, row = {}, grams = splitGrams(n.id), target = net && n.id === 'carbs' ? null : grams;
    const def = grams === null ? usual : {minimum: null, maximum: null};
    let override = false;
    for (const side of SIDES) {
      if (s && s[side]) { row[side] = s[side].value; row[side + '_set_by'] = s[side].set_by; override = override || s[side].override; }
      else if (def[side] !== null) { row[side] = def[side]; row[side + '_set_by'] = 'default'; }
      else { row[side] = null; row[side + '_set_by'] = null; }
    }
    let best = target === null ? null : macros.set_by;
    for (const by of [row.minimum_set_by, row.maximum_set_by]) if (by && !(RANK[best] >= RANK[by])) best = by;
    const own = {nutrient: n.id, name: n.name, unit: n.unit, group: n.group, order: n.order, target,
      minimum: row.minimum === null ? null : round(row.minimum), maximum: row.maximum === null ? null : round(row.maximum),
      set_by: best, minimum_set_by: row.minimum_set_by, maximum_set_by: row.maximum_set_by, override,
      default_minimum: usual.minimum, default_maximum: usual.maximum};
    return !net || n.id !== 'carbs' ? [own] : [own, {...own, nutrient: nutrients.NET_CARBS.id, name: nutrients.NET_CARBS.name, target: grams, minimum: null, maximum: null,
      set_by: grams === null ? null : macros.set_by, minimum_set_by: null, maximum_set_by: null, override: false, default_minimum: null, default_maximum: null}];
  });
  // With "add exercise", what was burned above the baseline can be eaten back.
  const day_kcal = kcal === null ? null : round(kcal + (exercise ? exercise(date) : 0));
  const goals = new Map([['energy', day_kcal === null ? NO_GOAL : goalAt(day_kcal)], ...rows.map(row => [row.nutrient,
    row.target === null ? {target: null, low: row.minimum, high: row.maximum} : goalAt(row.target, v.sides[row.nutrient])])]);
  const sources = (data.get().dri.sources || []).filter(s => d.sources.includes(s.id)).map(s => ({id: s.id, title: s.title, url: s.url}));
  return {
    date, version_id: v.last ? v.last.id : null, effective_from: v.last ? v.last.effective_from : null, rows,
    energy: energy || (d.kcal !== null ? {kcal: d.kcal, set_by: 'default', version_id: null} : {kcal: null, set_by: null, version_id: null}),
    macros, plan, defaults_source: {group: d.group, sources}, internal: {versions: v, held, default_kcal: d.kcal, day_kcal, goals}
  };
}

// A planner resolves many dates in one call (diary.range) with the versions sorted once.
function planner(state) {
  const list = ordered(state), weights = biometrics.weightLookup(state), plans = planLookup(state), memo = new Map();
  const exercise = state.settings.energy.add_exercise ? require('./activity.cjs').burner(state) : null;      // here, because activity.cjs loads in any order
  return date => {
    if (!memo.has(date)) memo.set(date, resolveDate(state, list, weights, plans, exercise, date));
    return memo.get(date);
  };
}
const forDate = (state, date) => planner(state)(date);

// ---- tools ----
// The profile facts the defaults for a date depend on: age on that date, the latest weight on or before it (kg) and
// the pregnancy (trimester) or lactation (whole months since the birth) period in effect, or null when none is.
function profileOn(state, date) {
  const p = state.profile, stage = lifeStage(p, date), kg = biometrics.weightLookup(state)(date);
  let life = null;
  if (stage.kind !== 'general') {
    const period = p.life_stage.find(x => x.kind === stage.kind && x.from <= date && (x.to === null || date <= x.to));
    life = {kind: stage.kind, from: period.from, to: period.to, trimester: stage.kind === 'pregnancy' ? stage.trimester : null,
      postpartum_months: stage.kind === 'lactation' ? stage.months : null};
  }
  return {display_name: p.display_name, timezone: p.time_zone, sex: p.sex, birth_date: p.birth_date, age: ageOn(p.birth_date, date),
    height_cm: p.height_cm, activity_level: p.activity, weight_kg: kg === null ? null : round(kg), life_stage: life};
}
function get(ctx, state, args) {
  const date = args.date === undefined ? today(ctx, state) : requireDate(args.date);
  const {internal: _internal, plan: _plan, ...view} = forDate(state, date);
  return {...view, profile: profileOn(state, date)};
}

function history(ctx, state, args) {
  let list = ordered(state);
  if (args.nutrient === 'energy') list = list.filter(v => v.energy !== null);
  else if (args.nutrient !== undefined) list = list.filter(v => Object.hasOwn(v.nutrients, args.nutrient));
  return {versions: copy(list)};
}

function checkEnergy(kcal) {
  if (!(kcal > 0)) fail('invalid_range', 'The energy target must be more than 0 kcal.');
}
function checkMacros({mode, protein, carbs, fat}) {
  if ([protein, carbs, fat].some(x => !(x >= 0))) fail('invalid_range', 'Macro targets cannot be negative.');
  if (mode === 'percent' && Math.abs(protein + carbs + fat - 100) > 0.5) fail('invalid_range', 'A percent split must add up to 100.');
}
// `automatic` is the reason a tool gives for the person; it never stands for the one an override asks for.
function set(ctx, state, args, automatic = null) {
  const from = requireDate(args.effective_from, 'effective date');
  const changes = args.nutrients || {};
  if (!Object.keys(changes).length && !args.energy && !args.macros) fail('invalid_arguments', 'Give at least one change: a nutrient, the energy or the macros.');
  for (const [id, change] of Object.entries(changes)) {
    if (id === 'energy' || !nutrients.isNutrient(id)) fail('invalid_nutrient', id === 'energy' ? 'Energy has a target of its own.' : 'There is no such nutrient.');
    if (!SIDES.some(side => Object.hasOwn(change, side))) fail('invalid_arguments', 'Each nutrient needs a minimum or a maximum.');
    for (const side of SIDES) if (typeof change[side] === 'number' && !(change[side] >= 0)) fail('invalid_range', 'A limit cannot be negative.');
  }
  if (args.energy) checkEnergy(args.energy.kcal);
  if (args.macros) checkMacros(args.macros);
  const at = forDate(state, from), {versions} = at.internal, rows = {};
  let loosened = (!!args.energy && versions.energy?.set_by === 'professional' && args.energy.kcal !== versions.energy.kcal) ||
    (!!args.macros && versions.macros?.set_by === 'professional' && ['mode', ...MACROS].some(k => args.macros[k] !== versions.macros[k]));
  for (const [id, change] of Object.entries(changes)) {
    const sides = versions.sides[id], current = at.rows.find(r => r.nutrient === id), row = {};
    let override = false;
    for (const side of SIDES) {
      if (!Object.hasOwn(change, side)) continue;
      const value = change[side], limit = sides && sides.professional[side];
      if (limit && limit.value !== null) {
        const looser = value === null || (side === 'maximum' ? value > limit.value : value < limit.value);
        if (looser) { override = true; loosened = true; }
      }
      row[side] = value;
    }
    const min = Object.hasOwn(change, 'minimum') ? change.minimum : current.minimum;
    const max = Object.hasOwn(change, 'maximum') ? change.maximum : current.maximum;
    if (min !== null && max !== null && min > max) fail('invalid_range', 'The minimum would be above the maximum.');
    rows[id] = {...row, set_by: 'self', override};
  }
  if (loosened && !args.reason?.trim()) {
    fail('override_reason_required', 'This changes a target or loosens a limit that a professional set. Give a reason to do so.');
  }
  const version = {id: nextId(state, 'target_version'), effective_from: from, created_at: ctx.virtual_now, set_by: 'self',
    reason: args.reason?.trim() || automatic, override: loosened,
    energy: args.energy ? {kcal: args.energy.kcal} : null,
    macros: args.macros ? {mode: args.macros.mode, protein: args.macros.protein, carbs: args.macros.carbs, fat: args.macros.fat} : null,
    nutrients: rows};
  state.target_versions.push(version);
  log(ctx, 'morselog.target_version_created', {record_id: version.id, nutrients: Object.keys(rows), override: loosened});
  return {target_version: copy(version)};
}

module.exports = {USUAL, NO_GOAL, basisOf, judge, WEEKDAYS, ordered, planner, forDate, profileOn, scheduleOn, weekdayOf, checkEnergy, checkMacros, get, history, set};
