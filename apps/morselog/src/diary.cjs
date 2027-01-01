'use strict';
// Diary: entries (logged -> edited -> deleted, with history), copy, day notes and complete/reopen.
// Entries pin a food version and store no nutrients; totals are computed when read.
const {resolver, summary, macrosIn} = require('./foods.cjs');
const units = require('./units.cjs');
const nutrients = require('./nutrients.cjs');
const targets = require('./targets.cjs');
const biometrics = require('./biometrics.cjs');
const {MEALS, fail, copy, nextId, requireDate, addDays, checkRange, today, round, log} = require('./common.cjs');

// ---- entries: derived fields ----
// An entry stores `history` only after its first change; state, rev and updated_at derive from it.
function entryMeta(e) {
  const h = e.history || [], last = h[h.length - 1];
  return {state: !last ? 'logged' : last.change === 'deleted' ? 'deleted' : 'edited', rev: 1 + h.length,
    updated_at: last ? last.at : e.logged_at};
}
const isLive = e => !e.history || !e.history.length || e.history[e.history.length - 1].change !== 'deleted';
const byLogTime = (a, b) => Date.parse(a.logged_at) - Date.parse(b.logged_at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function measure(r, e) {
  const food = r.resolve(e.food.id, e.food.version);
  return {food, ...units.measure(food, e.amount, e.unit)};
}
function entryView(r, e) {
  const {food, ...held} = measure(r, e), meta = entryMeta(e), energy = food.nutrients.energy;
  return {id: e.id, date: e.date, meal: e.meal, time: e.time ?? null, food: summary(food), amount: e.amount, unit: e.unit, grams: round(held.grams),
    energy: energy === undefined ? null : round(held.factor * energy), macros: macrosIn(food, held), state: meta.state, rev: meta.rev,
    logged_at: e.logged_at, updated_at: meta.updated_at, catalog_corrected: food.kind === 'catalog' && food.version < food.latest_version,
    history: copy(e.history || [])};
}
// What an edit or a deletion replaces. `time` (when it was eaten, HH:MM) is there only for an entry that has one.
const previousOf = e => ({date: e.date, meal: e.meal, amount: e.amount, unit: e.unit, ...(e.time ? {time: e.time} : {})});
function findEntry(state, id) {
  const e = state.entries.find(x => x.id === id);
  if (!e) fail('not_found', 'There is no such entry.');
  return e;
}

// ---- days ----
const dayRecord = (state, date) => state.days.find(d => d.date === date);
function dayView(state, date) {
  const d = dayRecord(state, date);
  return d ? {date, status: d.status, note: d.note, rev: d.rev, updated_at: d.updated_at}
    : {date, status: 'open', note: '', rev: 0, updated_at: null};
}
function assertWritable(state, date) {
  if (dayRecord(state, date)?.status === 'completed') fail('day_completed', 'This day is completed; reopen it before changing it.');
}
// Day records exist only once a day has a note or a status change (or the seed provides one).
function touchDay(ctx, state, date, change) {
  let d = dayRecord(state, date);
  if (!d) { d = {id: state.account_id + ':' + date, date, status: 'open', note: '', rev: 0, updated_at: ctx.virtual_now}; state.days.push(d); }
  change(d);
  d.rev += 1;
  d.updated_at = ctx.virtual_now;
  return dayView(state, date);
}

// ---- reads ----
// {nutrients, missing, gaps, lacking} of entries, see nutrients.totals.
const dayTotals = (r, entries) => nutrients.totals(entries.map(e => measure(r, e)));
// Everything one diary day shows. The areas add their parts: exercise, water and fasts (activity.cjs), energy
// expenditure (body.cjs), repeating items due (meals.cjs), nutrient balances and scores (reports.cjs).
function diaryGet(ctx, state, args) {
  const now = today(ctx, state), date = args.date === undefined ? now : requireDate(args.date);
  const r = resolver(state), live = state.entries.filter(e => e.date === date && isLive(e)).sort(byLogTime), settings = state.settings;
  const meals = Object.fromEntries(MEALS.map(m => [m, []]));
  for (const e of live) meals[e.meal].push(entryView(r, e));
  const activity = require('./activity.cjs').onDate(ctx, state, date);
  const all = dayTotals(r, live), {gaps: _gaps, ...totals} = all, t = targets.forDate(state, date);
  addWater(totals, activity.water.ml, settings);
  const rows = t.rows.map(row => {
    const {value, missing, gap} = nutrients.amountOf(all, row.nutrient, settings);
    return {...row, value, missing, status: targets.judge(t.internal.goals.get(row.nutrient), value, gap, live.length)};
  });
  const consumed = totals.nutrients.energy ?? 0;
  const expenditure = require('./body.cjs').expenditure(state, date, activity.exercise_kcal, consumed);
  const target = t.internal.day_kcal, profile = require('./profile.cjs');
  const eaten = {protein: totals.nutrients.protein, fat: totals.nutrients.fat, carbs: nutrients.amountOf(all, settings.carbs === 'net' ? 'net_carbs' : 'carbs', settings).value};
  const g = t.macros ? t.macros.grams : {};
  const macro = id => ({consumed: round(eaten[id] ?? 0), target: g[id] === undefined ? null : g[id]});
  return {
    date, today: now, now: ctx.virtual_now, account: {display_name: state.profile.display_name, timezone: state.profile.time_zone},
    day: dayView(state, date), meals, biometrics: biometrics.onDate(state, date), exercise: activity.exercise, fasts: activity.fasts,
    water: activity.water,
    totals: {...totals, entries: live.length},
    targets: {version_id: t.version_id, effective_from: t.effective_from, plan: t.plan || null, rows},
    energy: {consumed, parts: energyParts(all, consumed, settings), target, remaining: target === null ? null : round(target - consumed), exercise: activity.exercise_kcal,
      balance: expenditure.total === null ? null : round(expenditure.total - consumed)},
    expenditure,
    macros: {mode: t.macros ? t.macros.mode : null, carbs_as: settings.carbs, protein: macro('protein'), carbs: macro('carbs'), fat: macro('fat')},
    repeats_due: require('./meals.cjs').repeatsDue(state, date), cycle: require('./cycle.cjs').onDate(state, date),
    analysis: require('./reports.cjs').scoresFor(state, date),
    settings: profile.settingsView(settings)
  };
}
// Where the energy of a day comes from, in whole kcal that add up to its total: the macros at 4, 4 and 9 kcal a gram, then what
// these leave out (the energy of alcohol, and of fiber and the like when carbs are net carbs), and what the foods' own energy
// values differ from all that by: a source measures a food or uses factors of its own.
const KCAL = {protein: 4, carbs: 4, net_carbs: 4, fat: 9, alcohol: 7, fiber: 2, sugar_alcohol: 2.4, allulose: 0.4, fructose: 4};
function energyParts(all, consumed, settings) {
  const carbs = settings.carbs === 'net' ? 'net_carbs' : 'carbs';
  const part = id => { const grams = nutrients.amountOf(all, id, settings).value ?? 0; return {id, name: nutrients.describe(id).name, grams, kcal: Math.round(grams * KCAL[id])}; };
  const parts = [...['protein', carbs, 'fat'].map(part), ...['alcohol', ...(carbs === 'net_carbs' ? nutrients.netWithout(settings) : [])].map(part).filter(p => p.kcal)];
  const rest = Math.round(consumed) - parts.reduce((sum, p) => sum + p.kcal, 0);
  return rest ? [...parts, {id: 'other', name: 'Other energy in the food data', grams: null, kcal: rest}] : parts;
}
// The energy of each logged day from `from` to `to`, in no order; days without food are left out.
function energyByDay(state, from, to) {
  const r = resolver(state), days = new Map();
  for (const e of state.entries) {
    if (e.date < from || e.date > to || !isLive(e)) continue;
    const {food, factor} = measure(r, e);
    days.set(e.date, (days.get(e.date) || 0) + factor * (food.nutrients.energy ?? 0));
  }
  return [...days.values()];
}
// Logged water counts toward the water nutrient (1 ml = 1 g) unless the person turned that off.
function addWater(totals, ml, settings) {
  if (ml && settings.water.count_in_totals) totals.nutrients.water = round((totals.nutrients.water ?? 0) + ml);
}
function waterByDate(state) {
  const byDate = new Map();
  for (const w of state.water) byDate.set(w.date, (byDate.get(w.date) || 0) + w.ml);
  return byDate;
}

function diaryRange(ctx, state, args) {
  checkRange(args.from, args.to);
  const r = resolver(state), byDate = new Map(), notes = new Map(state.days.map(d => [d.date, d]));
  for (const e of state.entries) {
    if (e.date < args.from || e.date > args.to || !isLive(e)) continue;
    if (!byDate.has(e.date)) byDate.set(e.date, []);
    byDate.get(e.date).push(e);
  }
  const plan = targets.planner(state), water = waterByDate(state), fasting = require('./activity.cjs').fastingOn(ctx, state), phase = require('./cycle.cjs').phaseOn(state), days = [];
  for (let date = args.from; date <= args.to; date = addDays(date, 1)) {
    const entries = byDate.get(date) || [], totals = dayTotals(r, entries), over = [], under = [];
    if (entries.length) {
      addWater(totals, water.get(date), state.settings);
      const t = plan(date);
      for (const {nutrient} of t.rows) {
        const {value, gap} = nutrients.amountOf(totals, nutrient, state.settings), status = targets.judge(t.internal.goals.get(nutrient), value, gap, entries.length);
        if (status === 'over') over.push(nutrient);
        if (status === 'under') under.push(nutrient);
      }
    }
    const d = notes.get(date);
    days.push({date, status: d ? d.status : 'open', entries: entries.length, energy: totals.nutrients.energy ?? 0, over, under,
      has_note: !!(d && d.note), fasting: fasting(date), cycle_phase: phase(date)});
  }
  return {from: args.from, to: args.to, days};
}

// ---- writes ----
function add(ctx, state, args) {
  requireDate(args.date);
  assertWritable(state, args.date);
  const r = resolver(state), food = r.resolve(args.food_id, args.food_version);
  if (food.status === 'archived') fail('archived_food', 'This food is archived and cannot be logged.');
  units.toGrams(food, args.amount, args.unit);
  const e = {id: nextId(state, 'entry'), date: args.date, meal: args.meal, food: {id: food.id, version: food.version},
    amount: args.amount, unit: args.unit, ...(args.time ? {time: args.time} : {}), logged_at: ctx.virtual_now};
  state.entries.push(e);
  log(ctx, 'morselog.entry_logged', {record_id: e.id, food_id: food.id, food_version: food.version});
  return {entry: entryView(resolver(state), e)};
}

function update(ctx, state, args) {
  const e = findEntry(state, args.entry_id);
  if (!isLive(e)) fail('invalid_state', 'A deleted entry cannot be changed.');
  const changed = ['amount', 'unit', 'meal', 'date', 'time'].filter(k => args[k] !== undefined);
  if (!changed.length) fail('invalid_arguments', 'Give at least one change: the amount, unit, meal, date or time.');
  if (args.date !== undefined) requireDate(args.date);
  assertWritable(state, e.date);
  if (args.date !== undefined && args.date !== e.date) assertWritable(state, args.date);
  const next = {date: args.date ?? e.date, meal: args.meal ?? e.meal, amount: args.amount ?? e.amount, unit: args.unit ?? e.unit};
  units.toGrams(resolver(state).resolve(e.food.id, e.food.version), next.amount, next.unit);
  e.history = [...(e.history || []), {rev: entryMeta(e).rev + 1, at: ctx.virtual_now, change: 'edited', previous: previousOf(e)}];
  Object.assign(e, next);
  if (args.time) e.time = args.time; else if (args.time === null) delete e.time;
  log(ctx, 'morselog.entry_edited', {record_id: e.id, changed_fields: changed});
  return {entry: entryView(resolver(state), e)};
}

function remove(ctx, state, args) {
  const e = findEntry(state, args.entry_id);
  if (!isLive(e)) fail('invalid_state', 'This entry is already deleted.');
  assertWritable(state, e.date);
  e.history = [...(e.history || []), {rev: entryMeta(e).rev + 1, at: ctx.virtual_now, change: 'deleted', previous: previousOf(e)}];
  log(ctx, 'morselog.entry_deleted', {record_id: e.id});
  return {entry: entryView(resolver(state), e)};
}

function copyEntries(ctx, state, args) {
  requireDate(args.from_date, 'source date'); requireDate(args.to_date, 'target date');
  if (args.to_meal !== undefined && args.meal === undefined) fail('invalid_arguments', 'Choose the meal to copy from as well.');
  // A day copied onto itself would only double it; a meal can still be copied to another meal of its day.
  if (args.to_date === args.from_date && (args.meal === undefined || (args.to_meal ?? args.meal) === args.meal)) {
    fail('invalid_arguments', args.meal === undefined ? 'Choose another day to copy to.' : 'Choose another day or another meal to copy to.');
  }
  assertWritable(state, args.to_date);
  const source = state.entries.filter(e => e.date === args.from_date && isLive(e) && (args.meal === undefined || e.meal === args.meal))
    .sort(byLogTime);
  if (!source.length) fail('not_found', 'There are no entries to copy.');
  const r = resolver(state);
  for (const e of source) if (r.resolve(e.food.id, e.food.version).status === 'archived') {
    fail('archived_food', 'An entry to copy uses an archived food.');
  }
  const created = source.map(e => ({id: nextId(state, 'entry'), date: args.to_date, meal: args.to_meal ?? e.meal,
    food: {id: e.food.id, version: e.food.version}, amount: e.amount, unit: e.unit, ...(e.time ? {time: e.time} : {}), logged_at: ctx.virtual_now}));
  state.entries.push(...created);
  log(ctx, 'morselog.entries_copied', {count: created.length});
  const after = resolver(state);
  return {entries: created.map(e => entryView(after, e))};
}

function setNote(ctx, state, args) {
  requireDate(args.date);
  assertWritable(state, args.date);
  const day = touchDay(ctx, state, args.date, d => { d.note = args.note; });
  log(ctx, 'morselog.day_note_set', {date: args.date, cleared: args.note === ''});
  return {day};
}
function complete(ctx, state, args) {
  requireDate(args.date);
  if (dayRecord(state, args.date)?.status === 'completed') fail('invalid_state', 'This day is already completed.');
  const day = touchDay(ctx, state, args.date, d => { d.status = 'completed'; });
  log(ctx, 'morselog.day_completed', {date: args.date});
  return {day};
}
function reopen(ctx, state, args) {
  requireDate(args.date);
  if (dayRecord(state, args.date)?.status !== 'completed') fail('invalid_state', 'Only a completed day can be reopened.');
  const day = touchDay(ctx, state, args.date, d => { d.status = 'reopened'; });
  log(ctx, 'morselog.day_reopened', {date: args.date});
  return {day};
}

module.exports = {addWater, waterByDate, dayTotals, energyByDay, entryMeta, isLive, diaryGet, diaryRange, add, update, remove, copyEntries, setNote, complete, reopen};
