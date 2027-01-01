'use strict';
// Workflow 6: exercise from the 2024 Adult Compendium with a computed burn, water, and fasts against the virtual clock.
const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const {fixture, T, refuses, schemaRefuses, close} = require('./util.cjs');
const met = require('../../data/met.json');
const presets = require('../../data/fasting.json').presets;
const activity = require('../../src/activity.cjs');

const NOW = '2026-11-18T09:00:00-08:00', TODAY = '2026-11-18', DONE = '2026-11-14';   // DONE is a completed day of the fixture
const CYCLING = '01014';                                                            // Bicycling, general: 7.0 MET
const seedWith = change => { const seed = structuredClone(require('../../fixtures/minimal.json')); change(seed); return seed; };
const addExercise = (f, args) => f.call(T('exercise.add'), {date: '2026-11-16', code: CYCLING, minutes: 40, ...args}).exercise;
const search = (f, args = {}) => f.call(T('exercise.search'), args);
const start = (f, args = {preset: '16-8'}) => f.call(T('fasting.start'), args).fast;
const lb = 0.45359237;

test('activity: met.json holds all 1,111 activities under 22 headings and passes its own check', () => {
  assert.equal(met.activities.length, 1111);
  assert.equal(met.categories.length, 22);
  assert.equal(new Set(met.activities.map(a => a.code)).size, 1111);
  // Three rows as the published pages print them.
  for (const [code, value, name] of [[CYCLING, 7, 'Bicycling, general'], ['12150', 8, 'Running (Taylor Code 200)'], ['02150', 2.3, 'Yoga, Hatha']]) {
    const a = met.activities.find(x => x.code === code);
    assert.deepEqual([a.met, a.name], [value, name]);
  }
  for (const c of met.categories) assert.match(c.sha256, /^[0-9a-f]{64}$/);
  assert.match(execFileSync(process.execPath, [path.join(__dirname, '../../tools/build-met.cjs'), '--check'], {encoding: 'utf8'}), /1111 activities under 22 headings/);
});

test('exercise: search by words, word endings and heading, with the weight in effect on the date', () => {
  const f = fixture();
  const all = search(f);
  assert.deepEqual([all.total, all.activities.length, all.categories.length, all.date], [1111, 50, 22, TODAY]);
  close(all.weight_kg, 150.2 * lb);
  assert.equal(search(f, {date: '2026-11-16'}).weight_kg, 68.4, 'the reading of 14 November is in effect on the 16th');
  assert.equal(search(f, {date: '2026-11-13'}).weight_kg, null, 'no reading yet');
  assert.equal(all.weight_unit, 'kg');
  f.call(T('profile.update'), {units: {mass: 'oz'}});
  assert.equal(search(f).weight_unit, 'lb', 'the unit the person reads weights in');
  const yoga = search(f, {query: 'Yoga'}).activities;
  assert.match(yoga[0].name, /^Yoga/, 'names that start with the query come first');
  assert.ok(yoga.length > 3);
  const running = search(f, {category: 'running', limit: 200});
  assert.equal(running.total, met.categories.find(c => c.id === 'running').activities);
  assert.ok(running.activities.every(a => a.category === 'running'));
  assert.ok(search(f, {query: 'bike'}).activities.some(a => a.code === CYCLING), 'bike finds bicycling');
  assert.deepEqual(search(f, {query: 'hike'}).activities.map(a => a.code).sort(), search(f, {query: 'HIKING'}).activities.map(a => a.code).sort());
  assert.ok(search(f, {query: 'swimming laps'}).activities.every(a => /lap/i.test(a.name)), 'every word must match');
  assert.equal(search(f, {query: 'zzz'}).total, 0);
  schemaRefuses(f, T('exercise.search'), {category: 'chess'});
  refuses(f, () => search(f, {date: '2026-02-30'}), 'invalid_arguments');
});

test('exercise: 40 minutes of cycling burn MET x the weight in effect that day x hours', () => {
  const f = fixture();
  const e = addExercise(f);
  assert.deepEqual(e, {id: 'ex-000001', date: '2026-11-16', code: CYCLING, name: 'Bicycling, general', category: 'bicycling', met: 7, minutes: 40,
    kcal: Number((7 * 68.4 * 40 / 60).toPrecision(6)), entered_kcal: false, logged_at: NOW, rev: 1});
  close(addExercise(f, {date: '2026-11-17'}).kcal, 7 * 150.2 * lb * 40 / 60);
  // A burn that was not entered follows a later correction of the weight.
  f.call(T('biometrics.update'), {reading_id: 'bio-000001', weight: 70});
  const list = f.call(T('exercise.list'), {from: '2026-11-16', to: '2026-11-17'});
  close(list.exercise[0].kcal, 7 * 70 * 40 / 60);
  close(list.total_kcal, list.exercise[0].kcal + list.exercise[1].kcal);
  assert.deepEqual(activity.burnOn(f.data, '2026-11-16'), list.exercise[0].kcal);
  assert.equal(activity.burnOn(f.data, '2026-11-15'), 0);
});

test('exercise: an entered burn, a custom exercise, and changes to both', () => {
  const f = fixture();
  const entered = addExercise(f, {kcal: 300});
  assert.deepEqual([entered.kcal, entered.entered_kcal], [300, true]);
  const back = f.call(T('exercise.update'), {exercise_id: entered.id, kcal: null, minutes: 60}).exercise;
  close(back.kcal, 7 * 68.4);
  assert.deepEqual([back.entered_kcal, back.minutes, back.rev], [false, 60, 2]);
  const custom = f.call(T('exercise.add'), {date: TODAY, name: ' Chasing the dog ', minutes: 25, kcal: 90}).exercise;
  assert.deepEqual([custom.name, custom.code, custom.met, custom.category, custom.kcal], ['Chasing the dog', null, null, null, 90]);
  const renamed = f.call(T('exercise.update'), {exercise_id: custom.id, name: 'Dog park', date: '2026-11-17'}).exercise;
  assert.deepEqual([renamed.name, renamed.date, renamed.kcal], ['Dog park', '2026-11-17', 90]);
  refuses(f, () => f.call(T('exercise.update'), {exercise_id: custom.id, kcal: null}), 'invalid_arguments');
  refuses(f, () => f.call(T('exercise.update'), {exercise_id: entered.id, name: 'Ride'}), 'invalid_arguments');
  refuses(f, () => f.call(T('exercise.update'), {exercise_id: entered.id}), 'invalid_arguments');
  assert.equal(f.call(T('exercise.delete'), {exercise_id: custom.id}).exercise.name, 'Dog park');
  refuses(f, () => f.call(T('exercise.delete'), {exercise_id: custom.id}), 'not_found');
  assert.equal(f.data.exercise.length, 1);
});

test('exercise: what is refused, with nothing stored', () => {
  const f = fixture();
  const add = args => () => f.call(T('exercise.add'), {date: '2026-11-16', minutes: 30, ...args});
  for (const minutes of [0, 0.5, 601]) refuses(f, add({code: CYCLING, minutes}), 'implausible_value');
  for (const kcal of [-1, 10001]) refuses(f, add({code: CYCLING, kcal}), 'implausible_value');
  refuses(f, add({}), 'invalid_arguments');
  refuses(f, add({code: CYCLING, name: 'Ride', kcal: 100}), 'invalid_arguments');
  refuses(f, add({name: 'Ride'}), 'invalid_arguments');
  refuses(f, add({name: '   ', kcal: 5}), 'invalid_arguments');
  refuses(f, add({code: '99999'}), 'not_found');
  refuses(f, add({code: CYCLING, date: '2026-11-13'}), 'invalid_state');   // before the first weight reading
  assert.equal(addExercise(f, {date: '2026-11-13', kcal: 200}).kcal, 200, 'an entered burn needs no weight');
  refuses(f, add({code: CYCLING, date: DONE}), 'day_completed');
  const e = addExercise(f);
  refuses(f, () => f.call(T('exercise.update'), {exercise_id: e.id, date: DONE}), 'day_completed');
  f.call(T('days.complete'), {date: '2026-11-16'});
  refuses(f, () => f.call(T('exercise.update'), {exercise_id: e.id, minutes: 10}), 'day_completed');
  refuses(f, () => f.call(T('exercise.delete'), {exercise_id: e.id}), 'day_completed');
  // Deleting every weight leaves the entry readable, with an unknown burn.
  f.call(T('biometrics.delete'), {reading_id: 'bio-000001'});
  const list = f.call(T('exercise.list'), {from: '2026-11-16', to: '2026-11-16'});
  assert.deepEqual([list.exercise[0].kcal, list.total_kcal], [null, 0]);
  refuses(f, () => f.call(T('exercise.list'), {from: '2026-01-01', to: '2026-11-16'}), 'range_too_large');
});

test('water: add, remove by size, by amount and by entry, with the settings of the card', () => {
  const f = fixture();
  const add = ml => f.call(T('water.add'), {date: TODAY, ml});
  assert.deepEqual(f.call(T('water.get'), {}), {date: TODAY, water: {ml: 0, goal_ml: 1900, unit: 'fl oz', sizes_ml: [237, 355, 473], entries: []}});
  assert.deepEqual(add(237).added, {id: 'wat-000001', ml: 237, at: NOW});
  add(500); add(237);
  const remove = args => f.call(T('water.remove'), {date: TODAY, ...args});
  assert.deepEqual(remove({ml: 500}).water.entries.map(w => w.id), ['wat-000001', 'wat-000003'], 'an entry of exactly that size goes first');
  const part = remove({ml: 300});
  assert.deepEqual([part.water.ml, part.water.entries.map(w => [w.id, w.ml])], [174, [['wat-000001', 174]]], 'otherwise from the latest backwards');
  refuses(f, () => remove({ml: 175}), 'invalid_amount');
  assert.deepEqual([remove({water_id: 'wat-000001'}).removed_ml, f.call(T('water.get'), {}).water.ml], [174, 0]);
  refuses(f, () => remove({water_id: 'wat-000001'}), 'not_found');
  refuses(f, () => remove({}), 'invalid_arguments');
  refuses(f, () => remove({ml: 1, water_id: 'wat-000001'}), 'invalid_arguments');
  for (const ml of [0, -5, 5001]) refuses(f, () => add(ml), 'invalid_amount');
  for (let i = 0; i < 4; i++) add(5000);
  refuses(f, () => add(1), 'implausible_value');
  refuses(f, () => f.call(T('water.add'), {date: DONE, ml: 237}), 'day_completed');
  refuses(f, () => f.call(T('water.remove'), {date: DONE, ml: 237}), 'day_completed');
});

test('fasting: start, run against the virtual clock, end, statistics', () => {
  const f = fixture();
  assert.deepEqual(f.call(T('fasting.get'), {}), {now: NOW, current: null, presets,
    stats: {completed: 0, goals_met: 0, longest_hours: 0, total_hours: 0, average_hours: null}});
  const fast = start(f, {preset: '16-8', start_at: '2026-11-17T20:00:00-08:00', note: 'After dinner'});
  assert.deepEqual(fast, {id: 'fast-0001', preset: '16-8', goal_hours: 16, start_at: '2026-11-17T20:00:00-08:00', end_at: null, hours: 13, note: 'After dinner', rev: 1});
  f.advance('2026-11-18T12:30:00-08:00');
  assert.equal(f.call(T('fasting.get'), {}).current.hours, 16.5, 'the clock moved, so the fast grew');
  const ended = f.call(T('fasting.end'), {}).fast;
  assert.deepEqual([ended.hours, ended.end_at, ended.rev], [16.5, '2026-11-18T12:30:00-08:00', 2]);
  refuses(f, () => f.call(T('fasting.end'), {}), 'invalid_state');
  assert.deepEqual(f.call(T('fasting.get'), {}).stats, {completed: 1, goals_met: 1, longest_hours: 16.5, total_hours: 16.5, average_hours: 16.5});
});

test('fasting: the average covers the last seven fasts only; the list is newest first', () => {
  const fasts = [30, 10, 12, 12, 12, 12, 12, 12].map((h, i) => {   // the first is the oldest
    const at = Date.parse('2026-11-01T04:00:00Z') + i * 48 * 3600000;
    return {id: 'fast-000' + (i + 1), preset: 'custom', goal_hours: 12, start_at: new Date(at).toISOString(), end_at: new Date(at + h * 3600000).toISOString(), note: '', rev: 1};
  });
  const f = fixture({seed: seedWith(s => { s.fasts = fasts; s.counters.fast = 8; })});
  const {stats} = f.call(T('fasting.get'), {});
  assert.deepEqual([stats.completed, stats.goals_met, stats.longest_hours, stats.total_hours], [8, 7, 30, 112]);
  close(stats.average_hours, 82 / 7);
  const list = f.call(T('fasting.list'), {limit: 3});
  assert.deepEqual([list.total, list.fasts.map(x => x.id)], [8, ['fast-0008', 'fast-0007', 'fast-0006']]);
});

test('fasting: schedule, correct and delete', () => {
  const f = fixture();
  const fast = start(f, {goal_hours: 15, start_at: '2026-11-18T20:00:00-08:00'});
  assert.deepEqual([fast.preset, fast.goal_hours, fast.hours], ['custom', 15, 0]);
  refuses(f, () => f.call(T('fasting.end'), {}), 'invalid_state');         // it has not begun
  refuses(f, () => start(f), 'invalid_state');                             // one open fast at a time
  const now = f.call(T('fasting.update'), {fast_id: fast.id, start_at: NOW, preset: '18-6'}).fast;
  assert.deepEqual([now.start_at, now.preset, now.goal_hours, now.rev], [NOW, '18-6', 18, 2]);
  refuses(f, () => f.call(T('fasting.update'), {fast_id: fast.id, end_at: NOW}), 'invalid_state');
  assert.equal(f.call(T('fasting.delete'), {fast_id: fast.id}).fast.id, fast.id);
  assert.equal(f.data.fasts.length, 0);
  // An ended fast can be corrected, but not to an impossible time or over another fast.
  start(f, {preset: '12-12', start_at: '2026-11-15T20:00:00-08:00'});
  const first = f.call(T('fasting.end'), {end_at: '2026-11-16T08:00:00-08:00'}).fast;
  start(f, {preset: '12-12', start_at: '2026-11-16T20:00:00-08:00'});
  const update = args => () => f.call(T('fasting.update'), {fast_id: first.id, ...args});
  assert.equal(update({end_at: '2026-11-16T10:00:00-08:00'})().fast.hours, 14);
  refuses(f, update({end_at: '2026-11-15T19:00:00-08:00'}), 'invalid_date_range');
  refuses(f, update({end_at: '2026-11-16T21:00:00-08:00'}), 'invalid_state');
  refuses(f, update({start_at: '2026-11-01T19:00:00-07:00'}), 'implausible_value');   // longer than a week
  refuses(f, update({}), 'invalid_arguments');
  refuses(f, () => f.call(T('fasting.end'), {end_at: '2026-11-18T09:01:00-08:00'}), 'implausible_value');
});

test('fasting: goals, start times and presets that are refused', () => {
  const f = fixture();
  for (const goal_hours of [0, 0.5, 73]) refuses(f, () => start(f, {goal_hours}), 'invalid_range');
  refuses(f, () => start(f, {}), 'invalid_arguments');
  refuses(f, () => start(f, {preset: '16-8', goal_hours: 16}), 'invalid_arguments');
  refuses(f, () => start(f, {preset: '16-8', start_at: '2027-01-18T09:00:00-08:00'}), 'invalid_range');
  refuses(f, () => start(f, {preset: '16-8', start_at: '2026-11-01T09:00:00-08:00'}), 'implausible_value');
  schemaRefuses(f, T('fasting.start'), {preset: '5-2'});
});

test('activity: onDate returns the day the diary shows; a fast touches every local date it covers', () => {
  const f = fixture();
  addExercise(f, {date: TODAY});
  f.call(T('exercise.add'), {date: TODAY, name: 'Dog park', minutes: 20, kcal: 60});
  f.call(T('water.add'), {date: TODAY, ml: 355});
  start(f, {preset: '36h', start_at: '2026-11-16T22:00:00-08:00'});
  const day = activity.onDate(f.ctx, f.data, TODAY);
  assert.deepEqual(day.exercise.map(e => e.id), ['ex-000001', 'ex-000002']);
  close(day.exercise_kcal, 7 * 150.2 * lb * 40 / 60 + 60);
  assert.deepEqual([day.water.ml, day.water.entries.length, day.water.goal_ml], [355, 1, 1900]);
  const touched = date => activity.onDate(f.ctx, f.data, date).fasts.map(x => x.id);
  for (const d of ['2026-11-16', '2026-11-17', TODAY]) assert.deepEqual(touched(d), ['fast-0001'], d);
  for (const d of ['2026-11-15', '2026-11-19']) assert.deepEqual(touched(d), [], d);
});

test('activity: a seed with an impossible activity record is refused', () => {
  const exercise = x => seedWith(s => { s.exercise = [{id: 'ex-000001', date: TODAY, code: CYCLING, name: null, minutes: 30, kcal: null, logged_at: NOW, rev: 1, ...x}]; s.counters.exercise = 1; });
  const fasts = (...list) => seedWith(s => {
    s.fasts = list.map((x, i) => ({id: 'fast-000' + (i + 1), preset: '16-8', goal_hours: 16, start_at: '2026-11-10T20:00:00-08:00', end_at: '2026-11-11T12:00:00-08:00', note: '', rev: 1, ...x}));
    s.counters.fast = list.length;
  });
  fixture({seed: exercise({})});
  fixture({seed: fasts({}, {start_at: '2026-11-11T20:00:00-08:00', end_at: null})});
  const bad = seed => assert.throws(() => fixture({seed}), {code: 'invalid_seed'});
  for (const x of [{code: '00000'}, {name: 'Ride'}, {code: null, name: 'Ride'}, {minutes: 700}, {date: '2026-13-01'}]) bad(exercise(x));
  bad(seedWith(s => { s.water = [{id: 'wat-000001', date: TODAY, ml: 9000, at: NOW}]; s.counters.water = 1; }));
  bad(fasts({goal_hours: 15}));
  bad(fasts({preset: '5-2'}));
  bad(fasts({end_at: '2026-11-10T19:00:00-08:00'}));
  bad(fasts({}, {start_at: '2026-11-11T10:00:00-08:00', end_at: null}));
  bad(fasts({end_at: null}, {start_at: '2026-11-12T10:00:00-08:00', end_at: null}));
});

test('fasting: the day summary marks the days a fast touches: across midnight, a running one up to today, and no other day', () => {
  const f = fixture(), marked = () => f.call(T('diary.range'), {from: '2026-11-13', to: '2026-11-19'}).days.filter(d => d.fasting).map(d => d.date);
  assert.deepEqual(marked(), [], 'no fast, no mark');
  f.call(T('fasting.start'), {preset: '16-8', start_at: '2026-11-14T20:00:00-08:00'});
  f.call(T('fasting.end'), {end_at: '2026-11-15T12:00:00-08:00'});
  assert.deepEqual(marked(), ['2026-11-14', '2026-11-15'], 'a fast across midnight marks both days');
  f.call(T('fasting.start'), {preset: '16-8', start_at: '2026-11-17T20:00:00-08:00'});
  assert.deepEqual(marked(), ['2026-11-14', '2026-11-15', '2026-11-17', '2026-11-18'], 'a running fast reaches today, not tomorrow');
});
