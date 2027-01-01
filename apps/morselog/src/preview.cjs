'use strict';
// What the professional of one share sees. Every part is built here from the stored records with named fields only, so
// a new field of another area's view can never reach a professional by itself.
//
// Kept out, besides whole scopes and every day outside the dates shared:
//   - the reasons of targets, edit histories, deleted entries, water, fasts, weight goals and the profile;
//   - with weight not shared, what it could be worked out from: the protein default (grams per kg of body weight) and
//     the burn of an exercise (MET x kg x hours) unless the person entered that burn;
//   - whether a day has a note, unless notes are shared; and exercise or water in any total.
const data = require('./data.cjs');
const activity = require('./activity.cjs');
const biometrics = require('./biometrics.cjs');
const targets = require('./targets.cjs');
const people = require('./people.cjs');
const units = require('./units.cjs');
const {resolver, macrosIn} = require('./foods.cjs');
const {isLive, dayTotals} = require('./diary.cjs');
const {MEALS, fail, requireDate, addDays, localDate, today, round} = require('./common.cjs');

const PERIOD_DAYS = 30;
const min = (a, b) => (a < b ? a : b), max = (a, b) => (a > b ? a : b);

// The days that can be opened: the dates shared, up to today (null when none has come yet).
function visibleDays(ctx, state, v) {
  const to = min(v.to ?? today(ctx, state), today(ctx, state));
  return v.from <= to ? {from: v.from, to} : null;
}
const sharesKind = (v, kind) => v.scopes.includes('biometrics') && (v.biometric_kinds === null || v.biometric_kinds.includes(kind));

function food(r, e) {
  const f = r.resolve(e.food.id, e.food.version), held = units.measure(f, e.amount, e.unit), energy = f.nutrients.energy;
  return {name: f.name, amount: e.amount, unit: e.unit, grams: round(held.grams), energy: energy === undefined ? null : round(held.factor * energy), ...macrosIn(f, held)};
}
function diaryParts(state, entries, date, period) {
  const r = resolver(state), status = d => state.days.find(x => x.date === d)?.status ?? 'open';
  const on = d => entries.filter(e => e.date === d), dayEntries = on(date);
  const {gaps: _gaps, ...totals} = dayTotals(r, dayEntries), byDay = [];
  for (let d = period.from; d <= period.to; d = addDays(d, 1)) {
    const list = on(d);
    byDay.push({date: d, entries: list.length, energy: dayTotals(r, list).nutrients.energy ?? 0, status: status(d)});
  }
  return {
    day: {status: status(date), meals: Object.fromEntries(MEALS.map(m => [m, dayEntries.filter(e => e.meal === m).map(e => food(r, e))])),
      totals: {...totals, entries: dayEntries.length}},
    energy_by_day: byDay
  };
}
function targetPart(state, date, weightShared) {
  const t = targets.forDate(state, date), perKg = new Set((data.get().dri.per_kg || []).map(x => x.nutrient));
  return {
    energy_kcal: t.energy.kcal,
    macros: t.macros ? {mode: t.macros.mode, protein: t.macros.protein, carbs: t.macros.carbs, fat: t.macros.fat} : null,
    // What a macro split asks for is in `macros`; whether its carbs are net carbs is a setting, which is not shared.
    limits: t.rows.filter(row => row.nutrient !== 'net_carbs').map(row => {
      const hide = side => !weightShared && perKg.has(row.nutrient) && row[side + '_set_by'] === 'default';
      const limits = {minimum: hide('minimum') ? null : row.minimum, maximum: hide('maximum') ? null : row.maximum};
      return {nutrient: row.nutrient, name: row.name, unit: row.unit, ...limits, set_by: ['professional', 'self', 'default'].find(who => who === row.minimum_set_by || who === row.maximum_set_by) ?? null, override: row.override,
        withheld: (hide('minimum') && row.minimum !== null) || (hide('maximum') && row.maximum !== null)};
    })
  };
}
function exercisePart(ctx, state, period, weightShared) {
  const dates = [...new Set(state.exercise.map(x => x.date))].filter(d => d >= period.from && d <= period.to).sort();
  return dates.flatMap(date => activity.onDate(ctx, state, date).exercise.map(x => ({date, name: x.name, minutes: x.minutes,
    kcal: weightShared || x.entered_kcal ? x.kcal : null})));
}

// share: {id, person, role, status, version, scopes, biometric_kinds, from, to, expires_on}
function preview(ctx, state, share, args) {
  const access = {active: 'now', invited: 'once_accepted'}[share.status] || 'none';
  const visible = access === 'none' ? null : visibleDays(ctx, state, share);
  if (args.date !== undefined) {
    requireDate(args.date);
    if (access !== 'none' && (!visible || args.date < visible.from || args.date > visible.to)) fail('invalid_date_range', 'That day is outside the days this share covers.');
  }
  const out = {share, access, owner_name: people.nameOf(ctx, state.owner_person_id), visible, date: null, period: null,
    day: null, energy_by_day: null, targets: null, readings: null, exercise: null, notes: null};
  if (!visible) return out;
  const has = scope => share.scopes.includes(scope), weightShared = sharesKind(share, 'weight');
  const within = state.entries.filter(e => e.date >= visible.from && e.date <= visible.to && isLive(e)).sort((a, b) => Date.parse(a.logged_at) - Date.parse(b.logged_at));
  const date = args.date ?? visible.to, period = {from: max(visible.from, addDays(date, 1 - PERIOD_DAYS)), to: date};
  Object.assign(out, {date, period});
  if (has('diary')) Object.assign(out, diaryParts(state, within, date, period));
  if (has('targets')) out.targets = targetPart(state, date, weightShared);
  if (has('biometrics')) {
    const tz = state.profile.time_zone;
    out.readings = state.biometrics.filter(b => sharesKind(share, b.kind)).filter(b => { const d = localDate(b.taken_at, tz); return d >= period.from && d <= period.to; })
      .sort((a, b) => Date.parse(a.taken_at) - Date.parse(b.taken_at)).map(b => {
        const v = biometrics.view(state, b);
        return {kind: v.kind, name: v.name, date: v.date, taken_at: v.taken_at, unit: v.preferred.unit, values: v.preferred.values, context: v.context};
      });
  }
  if (has('exercise')) out.exercise = exercisePart(ctx, state, period, weightShared);
  if (has('notes')) out.notes = state.days.filter(d => d.note && d.date >= period.from && d.date <= period.to)
    .sort((a, b) => (a.date < b.date ? -1 : 1)).map(d => ({date: d.date, text: d.note}));
  return out;
}

module.exports = {preview, visibleDays};
