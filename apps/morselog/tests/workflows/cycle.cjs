'use strict';
// Business tests of the menstrual cycle, the time of day on a diary entry, the diary group of a reading and the tags of a custom food: they exist only for
// who uses them.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, DAY, refuses, schemaRefuses} = require('./util.cjs');

const TODAY = '2026-11-18', BANANA = 'fdc-173944';
const at = (f, date) => { const c = f.call(T('cycle.get'), {date}); return [c.day, c.phase]; };

test('cycle: off until turned on; the phases follow the recorded periods and the entered lengths', () => {
  const f = fixture(), empty = f.call(T('cycle.get'));
  assert.deepEqual([empty.tracking, empty.length_days, empty.period_days, empty.day, empty.phase, empty.next_period, empty.periods], [false, 28, 5, null, null, null, []]);
  assert.deepEqual([f.call(T('diary.get')).cycle, f.data.periods, f.data.cycle], [null, undefined, undefined]);
  const {period} = f.call(T('cycle.log'), {start: '2026-11-02', end: '2026-11-05'});
  assert.deepEqual(period, {id: 'per-0001', start: '2026-11-02', end: '2026-11-05', days: 4});
  assert.equal(f.call(T('diary.get')).cycle, null, 'recording alone shows nothing in the diary');
  f.call(T('cycle.set'), {tracking: true, length_days: 30});
  assert.deepEqual([at(f, '2026-11-01'), at(f, '2026-11-02'), at(f, '2026-11-05'), at(f, '2026-11-06')], [[null, null], [1, 'period'], [4, 'period'], [5, 'follicular']]);
  assert.deepEqual([at(f, '2026-11-17'), at(f, TODAY), at(f, '2026-12-01')], [[16, 'follicular'], [17, 'luteal'], [30, 'luteal']], 'the last 14 of 30 days');
  assert.deepEqual([at(f, '2026-12-02'), at(f, '2026-12-08'), at(f, '2026-12-09')], [[31, null], [37, null], [null, null]], 'late, then nothing is said');
  assert.equal(f.call(T('cycle.get')).next_period, '2026-12-02');
  assert.deepEqual(f.call(T('diary.get')).cycle, {day: 17, phase: 'luteal'});
  assert.deepEqual(f.call(T('diary.range'), {from: '2026-11-01', to: '2026-11-06'}).days.map(d => d.cycle_phase), [null, 'period', 'period', 'period', 'period', 'follicular']);
  f.call(T('cycle.set'), {tracking: false});
  assert.deepEqual([f.call(T('diary.get')).cycle, f.call(T('cycle.get')).total], [null, 1], 'turning it off keeps the periods');
});

test('cycle: the person’s own lengths replace the entered ones; a period still going on uses the usual length', () => {
  const f = fixture();
  for (const [start, end] of [['2026-08-20', '2026-08-25'], ['2026-09-15', '2026-09-20'], ['2026-10-13', '2026-10-18']]) f.call(T('cycle.log'), {start, end});
  assert.deepEqual(f.call(T('cycle.get')).usual, {length_days: 27, period_days: 6, cycles: 2});
  f.call(T('cycle.log'), {start: '2026-11-16'});
  assert.deepEqual([at(f, '2026-11-02'), at(f, '2026-11-01'), at(f, TODAY), at(f, '2026-11-21'), at(f, '2026-11-22')], [[21, 'luteal'], [20, 'follicular'], [3, 'period'], [6, 'period'], [7, 'follicular']]);
  assert.equal(f.call(T('cycle.update'), {period_id: 'per-0004', end: TODAY}).period.days, 3);
  assert.equal(f.call(T('cycle.delete'), {period_id: 'per-0004'}).period.id, 'per-0004');
  assert.equal(f.call(T('cycle.get')).total, 3);
});

test('cycle: impossible dates and lengths change nothing', () => {
  const f = fixture(), log = args => () => f.call(T('cycle.log'), args);
  refuses(f, log({start: '2026-11-19'}), 'implausible_value');
  refuses(f, log({start: '2026-11-10', end: '2026-11-09'}), 'invalid_date_range');
  refuses(f, log({start: '2026-11-10', end: '2026-11-19'}), 'implausible_value');
  refuses(f, log({start: '2026-10-01', end: '2026-10-16'}), 'implausible_value');
  refuses(f, log({start: '2026-02-30'}), 'invalid_arguments');
  f.call(T('cycle.log'), {start: '2026-10-20', end: '2026-10-31'});
  refuses(f, log({start: '2026-10-29'}), 'invalid_state');
  refuses(f, log({start: '2026-10-31'}), 'invalid_state');
  refuses(f, () => f.call(T('cycle.set'), {length_days: 10}), 'invalid_range');
  refuses(f, () => f.call(T('cycle.set'), {}), 'invalid_arguments');
  refuses(f, () => f.call(T('cycle.update'), {period_id: 'per-0009', end: null}), 'not_found');
});

test('tags of a custom food: kept once each, found by a search, replaced or taken off; the lists sort from Z to A too', () => {
  const f = fixture(), food = {name: 'Test seed bar', category: 'snacks', serving: {label: 'bar', grams: 50}, nutrients: {energy: 220, protein: 7, fat: 11, carbs: 24}};
  const plain = f.call(T('foods.create_custom'), {...food, name: 'Test oat bar'}).food, tagged = f.call(T('foods.create_custom'), {...food, tags: ['Hiking', ' hiking', 'Quick']}).food;
  assert.deepEqual([plain.tags, tagged.tags, f.call(T('foods.get'), {food_id: BANANA}).food.tags], [[], ['Hiking', 'Quick'], []]);
  assert.equal(Object.hasOwn(f.data.custom_foods.at(-2).versions[0], 'tags'), false);
  const find = args => f.call(T('foods.search'), {source: 'custom', ...args}).items.map(x => x.id);
  assert.deepEqual(find({query: 'hiking'}), [tagged.id]);
  assert.equal(f.call(T('foods.update_custom'), {food_id: tagged.id, name: 'Test seed and nut bar'}).food.tags.length, 2, 'another change keeps them');
  assert.deepEqual(f.call(T('foods.update_custom'), {food_id: tagged.id, tags: []}).food.tags, []);
  assert.deepEqual(find({query: '', sort: 'name_desc'}), find({query: '', sort: 'name'}).reverse());
});

test('reading group: a reading can stand in a diary group, and goes back under Biometrics', () => {
  const f = fixture(), at = TODAY + 'T08:00:00-08:00', add = args => f.call(T('biometrics.add'), {kind: 'glucose', taken_at: at, unit: 'mg/dL', glucose: 104, context: 'before_meal', ...args}).reading;
  assert.equal(add({}).group, null);
  assert.equal(Object.hasOwn(f.data.biometrics.at(-1), 'group'), false);
  const b = add({group: 'breakfast'});
  assert.equal(f.call(T('diary.get')).biometrics.find(x => x.id === b.id).group, 'breakfast');
  assert.equal(f.call(T('biometrics.update'), {reading_id: b.id, glucose: 110}).reading.group, 'breakfast', 'another change leaves it');
  assert.equal(f.call(T('biometrics.update'), {reading_id: b.id, group: 'lunch'}).reading.group, 'lunch');
  assert.equal(f.call(T('biometrics.update'), {reading_id: b.id, group: null}).reading.group, null);
  schemaRefuses(f, T('biometrics.add'), {kind: 'glucose', taken_at: at, unit: 'mg/dL', glucose: 104, context: 'fasting', group: 'brunch'});
});

test('entry time: kept when given, changed, taken off, copied, and remembered in the history', () => {
  const f = fixture(), add = args => f.call(T('entries.add'), {date: DAY, meal: 'snacks', food_id: BANANA, amount: 100, unit: 'g', ...args}).entry;
  assert.equal(add({}).time, null);
  assert.equal(Object.hasOwn(f.data.entries.at(-1), 'time'), false, 'nothing is stored for an entry without a time');
  const e = add({time: '15:40'});
  assert.equal(e.time, '15:40');
  for (const time of ['24:00', '9:15', '15:60', '3 pm']) schemaRefuses(f, T('entries.add'), {date: DAY, meal: 'snacks', food_id: BANANA, amount: 100, unit: 'g', time});
  assert.equal(f.call(T('entries.copy'), {from_date: DAY, meal: 'snacks', to_date: TODAY}).entries.at(-1).time, '15:40');
  assert.equal(f.call(T('entries.update'), {entry_id: e.id, amount: 50}).entry.time, '15:40', 'another change leaves it');
  const later = f.call(T('entries.update'), {entry_id: e.id, time: '16:05'}).entry, off = f.call(T('entries.update'), {entry_id: e.id, time: null}).entry;
  assert.deepEqual([later.time, off.time, off.history.map(h => h.previous.time)], ['16:05', null, ['15:40', '15:40', '16:05']]);
});
