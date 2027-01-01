'use strict';
// Activity: exercise from the 2024 Adult Compendium (data/met.json) or named by the person, water, and fasts.
// A burn is computed when read, MET x body weight in effect that day (kg) x hours, unless the person entered it.
// What a fast is doing (scheduled, running, ended) follows from its times and the virtual clock and is never stored.
const met = require('../data/met.json');
const fasting = require('../data/fasting.json');
const {weightLookup} = require('./biometrics.cjs');
const measures = require('./measures.cjs');
const {fail, nextId, isDate, requireDate, checkRange, localDate, today, round, log} = require('./common.cjs');

const MINUTES = {min: 1, max: 600};
const MAX_KCAL = 10000;
const WATER = {entry_ml: 5000, day_ml: 20000};
const FAST = {goal_min: 1, goal_max: 72, longest_hours: 168, ahead_days: 30};
const HOUR = 3600000;

const activities = new Map(met.activities.map(a => [a.code, a]));
const presets = new Map(fasting.presets.map(p => [p.id, p]));
const byTime = key => (a, b) => Date.parse(a[key]) - Date.parse(b[key]) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const find = (list, id, what) => list.find(x => x.id === id) || fail('not_found', 'There is no such ' + what + '.');
function assertOpenDay(state, date) {
  if (state.days.some(d => d.date === date && d.status === 'completed')) fail('day_completed', 'This day is completed; reopen it before changing it.');
}

// ---- exercise: views ----
// Returns a function that turns a stored exercise into its view, reading the weights once.
function exerciseViewer(state) {
  const weightOn = weightLookup(state);
  return e => {
    const a = e.code === null ? null : activities.get(e.code), kg = a && e.kcal === null ? weightOn(e.date) : null;
    return {id: e.id, date: e.date, code: e.code, name: a ? a.name : e.name, category: a ? a.category : null, met: a ? a.met : null, minutes: e.minutes,
      kcal: e.kcal !== null ? e.kcal : kg === null ? null : round(a.met * kg * e.minutes / 60), entered_kcal: e.kcal !== null, logged_at: e.logged_at, rev: e.rev};
  };
}
const total = views => round(views.reduce((sum, v) => sum + (v.kcal ?? 0), 0));
// date -> kcal burned by the exercise logged that day. For many dates, make it once and call it per date.
function burner(state) {
  const view = exerciseViewer(state), byDate = new Map();
  for (const e of state.exercise) {
    if (!byDate.has(e.date)) byDate.set(e.date, []);
    byDate.get(e.date).push(e);
  }
  return date => total((byDate.get(date) || []).map(view));
}
const burnOn = (state, date) => burner(state)(date);

// ---- exercise: search ----
const fold = s => s.toLocaleLowerCase('en-US').replace(/[’‘]/g, "'");
const headings = new Map(met.categories.map(c => [c.id, c.name]));
let index = null;
const searchIndex = () => index ||= met.activities.map(a => ({a, name: fold(a.name), all: fold(a.name + ' ' + headings.get(a.category) + ' ' + a.code)}));
// "hike", "hikes" and "hiking" find each other; "bike" also finds bicycling.
const stem = word => { const s = word.replace(/(ing|es|e|s)$/, ''); return s.length >= 3 ? s : word; };
const forms = word => (stem(word) === 'bik' ? ['bik', 'bicycl'] : [stem(word)]);
function search(ctx, state, args) {
  const date = args.date === undefined ? today(ctx, state) : requireDate(args.date);
  const query = fold(args.query || '').trim(), words = query.split(/\s+/).filter(Boolean), limit = args.limit ?? 50;
  const rank = x => (x.name.startsWith(query) ? 0 : words.every(w => (' ' + x.name).includes(' ' + w)) ? 1 : 2);
  const found = searchIndex().filter(x => (args.category === undefined || x.a.category === args.category) &&
    words.every(w => forms(w).some(f => x.all.includes(f))));
  if (words.length) found.sort((x, y) => rank(x) - rank(y));   // the list is in code order, which the sort keeps within a rank
  return {activities: found.slice(0, limit).map(({a}) => ({code: a.code, name: a.name, category: a.category, met: a.met})), total: found.length,
    categories: met.categories.map(c => ({id: c.id, name: c.name, activities: c.activities})), date, weight_kg: round(weightLookup(state)(date)),
    weight_unit: measures.preferredUnit(state, measures.find(state, 'weight'))};
}

// ---- exercise: tools ----
function checkMinutes(minutes) {
  if (!(minutes >= MINUTES.min && minutes <= MINUTES.max)) fail('implausible_value', 'An exercise lasts from ' + MINUTES.min + ' to ' + MINUTES.max + ' minutes.');
}
function checkKcal(kcal) {
  if (kcal !== null && !(kcal >= 0 && kcal <= MAX_KCAL)) fail('implausible_value', 'The energy burned must be from 0 to 10,000 kcal.');
}
function requireWeight(state, date) {
  if (weightLookup(state)(date) === null) {
    fail('invalid_state', 'There is no weight reading on or before this day, so the burn cannot be computed. Add a weight, or enter the energy burned.');
  }
}
function exerciseList(ctx, state, args) {
  checkRange(args.from, args.to);
  const list = state.exercise.filter(e => e.date >= args.from && e.date <= args.to)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : byTime('logged_at')(a, b))).map(exerciseViewer(state));
  return {from: args.from, to: args.to, exercise: list, total_kcal: total(list)};
}
function exerciseAdd(ctx, state, args) {
  requireDate(args.date);
  assertOpenDay(state, args.date);
  if ((args.code === undefined) === (args.name === undefined)) fail('invalid_arguments', 'Choose an activity from the list or name an exercise of your own, not both.');
  const kcal = args.kcal ?? null, name = args.name === undefined ? null : args.name.trim();
  if (args.code !== undefined && !activities.has(args.code)) fail('not_found', 'There is no such activity.');
  if (name === '') fail('invalid_arguments', 'A custom exercise needs a name.');
  if (name !== null && kcal === null) fail('invalid_arguments', 'A custom exercise needs the energy burned (kcal).');
  checkMinutes(args.minutes);
  checkKcal(kcal);
  if (kcal === null) requireWeight(state, args.date);
  const e = {id: nextId(state, 'exercise'), date: args.date, code: args.code ?? null, name, minutes: args.minutes, kcal, logged_at: ctx.virtual_now, rev: 1};
  state.exercise.push(e);
  log(ctx, 'morselog.exercise_added', {record_id: e.id, code: e.code});
  return {exercise: exerciseViewer(state)(e)};
}
function exerciseUpdate(ctx, state, args) {
  const e = find(state.exercise, args.exercise_id, 'exercise');
  const changed = ['date', 'name', 'minutes', 'kcal'].filter(k => args[k] !== undefined);
  if (!changed.length) fail('invalid_arguments', 'Give at least one change: the date, minutes, energy or name.');
  const next = {date: args.date === undefined ? e.date : requireDate(args.date), name: args.name === undefined ? e.name : args.name.trim(),
    minutes: args.minutes ?? e.minutes, kcal: args.kcal === undefined ? e.kcal : args.kcal};
  assertOpenDay(state, e.date);
  assertOpenDay(state, next.date);
  if (e.code !== null && args.name !== undefined) fail('invalid_arguments', 'Only a custom exercise can be renamed.');
  if (next.name === '') fail('invalid_arguments', 'A custom exercise needs a name.');
  if (e.code === null && next.kcal === null) fail('invalid_arguments', 'A custom exercise needs the energy burned (kcal).');
  checkMinutes(next.minutes);
  checkKcal(next.kcal);
  if (next.kcal === null) requireWeight(state, next.date);
  Object.assign(e, next, {rev: e.rev + 1});
  log(ctx, 'morselog.exercise_updated', {record_id: e.id, changed_fields: changed});
  return {exercise: exerciseViewer(state)(e)};
}
function exerciseDelete(ctx, state, args) {
  const e = find(state.exercise, args.exercise_id, 'exercise'), exercise = exerciseViewer(state)(e);
  assertOpenDay(state, e.date);
  state.exercise.splice(state.exercise.indexOf(e), 1);
  log(ctx, 'morselog.exercise_deleted', {record_id: e.id});
  return {exercise};
}

// ---- water ----
const waterEntry = w => ({id: w.id, ml: w.ml, at: w.at});
function waterView(state, date) {
  const {goal_ml, unit, sizes_ml} = state.settings.water, entries = state.water.filter(w => w.date === date).sort(byTime('at'));
  return {ml: round(entries.reduce((sum, w) => sum + w.ml, 0)), goal_ml, unit, sizes_ml: [...sizes_ml], entries: entries.map(waterEntry)};
}
function checkMl(ml) {
  if (!(ml > 0 && ml <= WATER.entry_ml)) fail('invalid_amount', 'Water must be more than 0 and at most 5,000 ml (169 fl oz) at a time.');
}
function waterGet(ctx, state, args) {
  const date = args.date === undefined ? today(ctx, state) : requireDate(args.date);
  return {date, water: waterView(state, date)};
}
function waterAdd(ctx, state, args) {
  requireDate(args.date);
  assertOpenDay(state, args.date);
  checkMl(args.ml);
  if (waterView(state, args.date).ml + args.ml > WATER.day_ml) fail('implausible_value', 'A day holds at most 20 liters (676 fl oz) of water.');
  const w = {id: nextId(state, 'water'), date: args.date, ml: args.ml, at: ctx.virtual_now};
  state.water.push(w);
  log(ctx, 'morselog.water_added', {record_id: w.id});
  return {date: args.date, added: waterEntry(w), water: waterView(state, args.date)};
}
function waterRemove(ctx, state, args) {
  requireDate(args.date);
  if ((args.water_id === undefined) === (args.ml === undefined)) fail('invalid_arguments', 'Choose a drink to take away, or an amount in ml.');
  assertOpenDay(state, args.date);
  const day = state.water.filter(w => w.date === args.date).sort(byTime('at')).reverse(), drop = w => state.water.splice(state.water.indexOf(w), 1);
  let removed = args.ml;
  if (args.water_id !== undefined) {
    const w = find(day, args.water_id, 'water entry of this day');
    removed = w.ml;
    drop(w);
  } else {
    checkMl(args.ml);
    if (args.ml > waterView(state, args.date).ml) fail('invalid_amount', 'That is more water than this day has.');
    const same = day.find(w => w.ml === args.ml);
    let left = args.ml;
    for (const w of same ? [same] : day) {
      if (left < w.ml) { w.ml = round(w.ml - left); break; }
      drop(w);
      left = round(left - w.ml);
      if (left <= 0) break;
    }
  }
  log(ctx, 'morselog.water_removed', {date: args.date});
  return {date: args.date, removed_ml: removed, water: waterView(state, args.date)};
}

// ---- fasting ----
const hoursBetween = (from, to) => Math.max(0, (Date.parse(to) - Date.parse(from)) / HOUR);
const fastView = (f, now) => ({id: f.id, preset: f.preset, goal_hours: f.goal_hours, start_at: f.start_at, end_at: f.end_at,
  hours: round(hoursBetween(f.start_at, f.end_at ?? now)), note: f.note, rev: f.rev});
const openFast = state => state.fasts.find(f => f.end_at === null) || null;
const endedFasts = state => state.fasts.filter(f => f.end_at !== null).sort(byTime('end_at')).reverse();
function fastingStats(state) {
  const list = endedFasts(state), hours = list.map(f => hoursBetween(f.start_at, f.end_at)), sum = xs => xs.reduce((a, x) => a + x, 0), last = hours.slice(0, 7);
  return {completed: list.length, goals_met: list.filter((f, i) => hours[i] >= f.goal_hours).length, longest_hours: round(Math.max(0, ...hours)),
    total_hours: round(sum(hours)), average_hours: last.length ? round(sum(last) / last.length) : null};
}
// The rules every stored fast keeps: a sane goal, an end after the start, a possible length, no other fast at the same time.
function checkFast(state, f, now) {
  if (!(f.goal_hours >= FAST.goal_min && f.goal_hours <= FAST.goal_max)) fail('invalid_range', 'A fasting goal is from 1 to 72 hours.');
  if (f.end_at !== null && !(Date.parse(f.end_at) > Date.parse(f.start_at))) fail('invalid_date_range', 'The fast must end after it starts.');
  if (hoursBetween(f.start_at, f.end_at ?? now ?? f.start_at) > FAST.longest_hours) fail('implausible_value', 'A fast lasts at most 168 hours (7 days). Check when it started and ended.');
  for (const o of state.fasts) {
    if (o.id === f.id) continue;
    if (o.end_at === null && f.end_at === null) fail('invalid_state', 'Another fast is already running or scheduled. End or delete it first.');
    if ((o.end_at === null || Date.parse(o.end_at) > Date.parse(f.start_at)) && (f.end_at === null || Date.parse(f.end_at) > Date.parse(o.start_at))) {
      fail('invalid_state', 'This overlaps another fast. Two fasts cannot cover the same time.');
    }
  }
}
function checkTimes(ctx, f) {
  if (f.end_at !== null && Date.parse(f.end_at) > Date.parse(ctx.virtual_now)) fail('implausible_value', 'A fast cannot end later than the current time.');
  if (Date.parse(f.start_at) > Date.parse(ctx.virtual_now) + FAST.ahead_days * 24 * HOUR) fail('invalid_range', 'A fast can be scheduled at most 30 days ahead.');
}
function goalOf(args, required) {
  if (args.preset !== undefined && args.goal_hours !== undefined) fail('invalid_arguments', 'Choose a fasting plan or a number of hours, not both.');
  if (args.preset !== undefined) return {preset: args.preset, goal_hours: presets.get(args.preset).goal_hours};
  if (args.goal_hours !== undefined) return {preset: 'custom', goal_hours: args.goal_hours};
  return required ? fail('invalid_arguments', 'Choose a fasting plan or a number of hours.') : {};
}
function fastingGet(ctx, state) {
  const f = openFast(state);
  return {now: ctx.virtual_now, current: f && fastView(f, ctx.virtual_now), stats: fastingStats(state),
    presets: fasting.presets.map(({id, name, goal_hours, eating_hours, about}) => ({id, name, goal_hours, eating_hours, about}))};
}
function fastingList(ctx, state, args) {
  const list = endedFasts(state);
  return {fasts: list.slice(0, args.limit ?? 20).map(f => fastView(f, ctx.virtual_now)), total: list.length};
}
function fastingStart(ctx, state, args) {
  const f = {id: 'new', ...goalOf(args, true), start_at: args.start_at ?? ctx.virtual_now, end_at: null, note: args.note ?? '', rev: 1};
  checkFast(state, f, ctx.virtual_now);
  checkTimes(ctx, f);
  f.id = nextId(state, 'fast');
  state.fasts.push(f);
  log(ctx, 'morselog.fast_started', {record_id: f.id, preset: f.preset});
  return {fast: fastView(f, ctx.virtual_now)};
}
function fastingEnd(ctx, state, args) {
  const f = openFast(state);
  if (!f) fail('invalid_state', 'No fast is running.');
  if (Date.parse(f.start_at) > Date.parse(ctx.virtual_now)) fail('invalid_state', 'This fast is scheduled and has not begun. Delete it to cancel it.');
  const next = {...f, end_at: args.end_at ?? ctx.virtual_now, note: args.note ?? f.note, rev: f.rev + 1};
  checkFast(state, next);
  checkTimes(ctx, next);
  Object.assign(f, next);
  log(ctx, 'morselog.fast_ended', {record_id: f.id});
  return {fast: fastView(f, ctx.virtual_now)};
}
function fastingUpdate(ctx, state, args) {
  const f = find(state.fasts, args.fast_id, 'fast'), {fast_id: _id, ...given} = args;
  if (!Object.keys(given).length) fail('invalid_arguments', 'Give at least one change: the plan, hours, start, end or note.');
  if (args.end_at !== undefined && f.end_at === null) fail('invalid_state', 'This fast has not ended. End it first.');
  const next = {...f, ...goalOf(args, false), start_at: args.start_at ?? f.start_at, end_at: args.end_at ?? f.end_at, note: args.note ?? f.note, rev: f.rev + 1};
  checkFast(state, next, ctx.virtual_now);
  checkTimes(ctx, next);
  Object.assign(f, next);
  log(ctx, 'morselog.fast_updated', {record_id: f.id, changed_fields: Object.keys(given)});
  return {fast: fastView(f, ctx.virtual_now)};
}
function fastingDelete(ctx, state, args) {
  const f = find(state.fasts, args.fast_id, 'fast');
  state.fasts.splice(state.fasts.indexOf(f), 1);
  log(ctx, 'morselog.fast_deleted', {record_id: f.id});
  return {fast: fastView(f, ctx.virtual_now)};
}

// ---- the activity of one diary day ----
// Fasts "touch" every local date from their start to their end; a running one reaches today.
// The days a fast touches, asked for one date at a time: each fast's first and last local day is worked out once.
function fastingOn(ctx, state) {
  const tz = state.profile.time_zone, spans = state.fasts.map(f => [localDate(f.start_at, tz), localDate(f.end_at ?? ctx.virtual_now, tz)]);
  return date => spans.some(([from, to]) => from === date || (from < date && to >= date));
}
function onDate(ctx, state, date) {
  const tz = state.profile.time_zone, now = ctx.virtual_now;
  const exercise = state.exercise.filter(e => e.date === date).sort(byTime('logged_at')).map(exerciseViewer(state));
  const touches = f => {
    const start = localDate(f.start_at, tz);
    return start === date || (start < date && localDate(f.end_at ?? now, tz) >= date);
  };
  return {exercise, exercise_kcal: total(exercise), water: waterView(state, date),
    fasts: state.fasts.filter(touches).sort(byTime('start_at')).map(f => fastView(f, now))};
}

// ---- stored records ----
function validate(d, {bad, within}) {
  for (const e of d.exercise) {
    if (!isDate(e.date)) bad('Exercise ' + e.id + ' has an invalid date.');
    if (e.code === null ? !e.name || e.kcal === null : !activities.has(e.code) || e.name !== null) {
      bad('Exercise ' + e.id + ' must be a Compendium activity without a name, or a named custom exercise with its kcal.');
    }
    within('Exercise ' + e.id, () => { checkMinutes(e.minutes); checkKcal(e.kcal); });
  }
  for (const w of d.water) {
    if (!isDate(w.date)) bad('Water ' + w.id + ' has an invalid date.');
    within('Water ' + w.id, () => checkMl(w.ml));
  }
  // Checked against the fast before it only, so the check stays linear.
  const fasts = [...d.fasts].sort(byTime('start_at'));
  fasts.forEach((f, i) => {
    if (f.preset !== 'custom' && presets.get(f.preset)?.goal_hours !== f.goal_hours) bad('Fast ' + f.id + ' has an unknown preset or not its hours.');
    within('Fast ' + f.id, () => checkFast({fasts: i ? [fasts[i - 1]] : []}, f));
  });
}

module.exports = {
  reads: {'exercise.search': search, 'exercise.list': exerciseList, 'water.get': waterGet, 'fasting.get': fastingGet, 'fasting.list': fastingList},
  writes: {'exercise.add': exerciseAdd, 'exercise.update': exerciseUpdate, 'exercise.delete': exerciseDelete, 'water.add': waterAdd,
    'water.remove': waterRemove, 'fasting.start': fastingStart, 'fasting.end': fastingEnd, 'fasting.update': fastingUpdate, 'fasting.delete': fastingDelete},
  events: {}, validate, onDate, fastingOn, burnOn, burner, fastingStats
};
