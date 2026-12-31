'use strict';
// Workflow 1: diary entries, units, version pinning, copy, notes, completed days, totals and missing values.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, DAY, refuses, food, per100, close, entriesOf} = require('./util.cjs');

const SALMON = 'fdc-171998';      // portions: "0.5 fillet" only (no cup)
const BANANA = 'fdc-173944';

test('diary: 150 g logged to lunch is a logged entry at rev 1 and the day totals and target status update', () => {
  const f = fixture();
  const before = f.call(T('diary.get'), {date: DAY});
  const {entry} = f.call(T('entries.add'), {date: DAY, meal: 'lunch', food_id: SALMON, amount: 150, unit: 'g'});
  assert.equal(entry.state, 'logged');
  assert.equal(entry.rev, 1);
  const salmon = food(x => x.id === SALMON);
  assert.deepEqual(entry.food, {id: SALMON, version: 1, latest_version: 1, kind: 'catalog', name: salmon.name,
    category: salmon.category, status: 'active'});
  assert.equal(entry.grams, 150);
  close(entry.energy, 1.5 * per100(SALMON, 'energy'));
  assert.equal(entry.logged_at, f.ctx.virtual_now);
  const after = f.call(T('diary.get'), {date: DAY});
  assert.equal(after.totals.entries, before.totals.entries + 1);
  close(after.totals.nutrients.energy, before.totals.nutrients.energy + 1.5 * per100(SALMON, 'energy'));
  close(after.totals.nutrients.protein, before.totals.nutrients.protein + 1.5 * per100(SALMON, 'protein'));
  assert.ok(after.meals.lunch.some(e => e.id === entry.id));
  const row = after.targets.rows.find(r => r.nutrient === 'protein');
  assert.equal(row.value, after.totals.nutrients.protein);
  close(after.energy.remaining, after.energy.target - after.energy.consumed);
});

test('diary: 2 "cups" of a food with no cup portion is no_conversion and the day is unchanged', () => {
  const f = fixture();
  refuses(f, () => f.call(T('entries.add'), {date: DAY, meal: 'lunch', food_id: SALMON, amount: 2, unit: 'cup'}), 'no_conversion');
  refuses(f, () => f.call(T('entries.add'), {date: DAY, meal: 'lunch', food_id: SALMON, amount: 2, unit: 'G'}), 'no_conversion');
});

test('diary: mass units and portion labels convert exactly to grams', () => {
  const f = fixture();
  const banana = food(x => x.id === BANANA);
  const medium = banana.portions.find(p => p.label.startsWith('medium'));
  const cases = [[2, 'oz', 2 * 28.349523125], [1, 'lb', 453.59237], [0.25, 'kg', 250], [3, 'g', 3], [1.5, medium.label, 1.5 * medium.grams]];
  for (const [amount, unit, grams] of cases) {
    const {entry} = f.call(T('entries.add'), {date: '2026-11-18', meal: 'snacks', food_id: BANANA, amount, unit});
    close(entry.grams, grams, 1e-5);   // views round to 6 significant digits
    close(entry.energy, grams / 100 * banana.nutrients.energy);
  }
  const units = f.call(T('foods.get'), {food_id: BANANA}).food.units;
  assert.deepEqual(units, ['g', 'kg', 'oz', 'lb', ...banana.portions.map(p => p.label)]);
});

test('diary: amounts must be greater than 0 and at most 10000 (invalid_amount)', () => {
  const f = fixture();
  for (const amount of [0, -1, 10000.5]) {
    refuses(f, () => f.call(T('entries.add'), {date: DAY, meal: 'lunch', food_id: BANANA, amount, unit: 'g'}), 'invalid_amount');
  }
  f.call(T('entries.add'), {date: DAY, meal: 'lunch', food_id: BANANA, amount: 10000, unit: 'g'});
  refuses(f, () => f.call(T('entries.update'), {entry_id: 'ent-000017', amount: 0}), 'invalid_amount');
});

test('diary: unknown foods, versions and entries are not_found; bad dates are invalid_arguments', () => {
  const f = fixture();
  refuses(f, () => f.call(T('entries.add'), {date: DAY, meal: 'lunch', food_id: 'fdc-1', amount: 1, unit: 'g'}), 'not_found');
  refuses(f, () => f.call(T('entries.add'), {date: DAY, meal: 'lunch', food_id: BANANA, food_version: 2, amount: 1, unit: 'g'}), 'not_found');
  refuses(f, () => f.call(T('entries.add'), {date: DAY, meal: 'lunch', food_id: 'cf-0002', food_version: 9, amount: 1, unit: 'g'}), 'not_found');
  refuses(f, () => f.call(T('entries.update'), {entry_id: 'ent-999999', amount: 1}), 'not_found');
  refuses(f, () => f.call(T('entries.delete'), {entry_id: 'ent-999999'}), 'not_found');
  refuses(f, () => f.call(T('entries.add'), {date: '2026-02-30', meal: 'lunch', food_id: BANANA, amount: 1, unit: 'g'}), 'invalid_arguments');
  refuses(f, () => f.call(T('diary.get'), {date: '2026-13-01'}), 'invalid_arguments');
});

test('diary: an entry pins its food version, so a later custom-food edit never rewrites a logged day', () => {
  const f = fixture();
  const {entry} = f.call(T('entries.add'), {date: '2026-11-18', meal: 'lunch', food_id: 'cf-0002', amount: 1, unit: 'bowl'});
  assert.equal(entry.food.version, 1);
  const before = f.call(T('diary.get'), {date: '2026-11-18'}).totals.nutrients;
  const v2 = f.call(T('foods.update_custom'), {food_id: 'cf-0002', nutrients: {energy: 400, protein: 20, fat: 10, carbs: 50, sodium: 300}});
  assert.equal(v2.food.version, 2);
  const after = f.call(T('diary.get'), {date: '2026-11-18'});
  assert.deepEqual(after.totals.nutrients, before, 'the logged day keeps the values of version 1');
  const pinned = entriesOf(after).find(e => e.id === entry.id);
  assert.deepEqual([pinned.food.version, pinned.food.latest_version, pinned.catalog_corrected], [1, 2, false]);
  const next = f.call(T('entries.add'), {date: '2026-11-18', meal: 'dinner', food_id: 'cf-0002', amount: 1, unit: 'bowl'}).entry;
  assert.equal(next.food.version, 2, 'new entries default to the latest version');
  close(next.energy, 400);
  // The seed's 2026-11-14 entry still uses granola v1, while its recipe uses v2.
  const old = entriesOf(f.call(T('diary.get'), {date: '2026-11-14'})).find(e => e.food.id === 'cf-0001');
  assert.deepEqual([old.food.version, old.food.latest_version], [1, 2]);
});

test('diary: edits keep history (logged -> edited -> deleted) and deleted entries leave totals and meals', () => {
  const f = fixture();
  const id = f.call(T('entries.add'), {date: DAY, meal: 'lunch', food_id: BANANA, amount: 1, unit: 'g'}).entry.id;
  const t0 = f.call(T('diary.get'), {date: DAY}).totals.nutrients.energy;
  f.advance('2026-11-18T09:30:00-08:00');
  const edited = f.call(T('entries.update'), {entry_id: id, amount: 120, meal: 'snacks'}).entry;
  assert.deepEqual([edited.state, edited.rev, edited.meal, edited.amount, edited.updated_at], ['edited', 2, 'snacks', 120, '2026-11-18T09:30:00-08:00']);
  assert.deepEqual(edited.history, [{rev: 2, at: '2026-11-18T09:30:00-08:00', change: 'edited',
    previous: {date: DAY, meal: 'lunch', amount: 1, unit: 'g'}}]);
  const moved = f.call(T('entries.update'), {entry_id: id, date: '2026-11-17'}).entry;
  assert.deepEqual([moved.date, moved.rev], ['2026-11-17', 3]);
  assert.ok(!entriesOf(f.call(T('diary.get'), {date: DAY})).some(e => e.id === id));
  const deleted = f.call(T('entries.delete'), {entry_id: id}).entry;
  assert.deepEqual([deleted.state, deleted.rev, deleted.history.length], ['deleted', 4, 3]);
  assert.ok(!entriesOf(f.call(T('diary.get'), {date: '2026-11-17'})).some(e => e.id === id));
  close(f.call(T('diary.get'), {date: DAY}).totals.nutrients.energy, t0 - per100(BANANA, 'energy') / 100);
  refuses(f, () => f.call(T('entries.update'), {entry_id: id, amount: 5}), 'invalid_state');
  refuses(f, () => f.call(T('entries.delete'), {entry_id: id}), 'invalid_state');
  refuses(f, () => f.call(T('entries.update'), {entry_id: 'ent-000017'}), 'invalid_arguments');
  // The seed's deleted pickle entry is not shown and does not count.
  const day = f.call(T('diary.get'), {date: DAY});
  assert.ok(!entriesOf(day).some(e => e.id === 'ent-000021'));
  assert.equal(entriesOf(day).find(e => e.id === 'ent-000023').state, 'edited');
});

test('diary: a completed day refuses entry and note writes (day_completed) until it is reopened', () => {
  const f = fixture();
  const done = '2026-11-14';
  assert.equal(f.call(T('diary.get'), {date: done}).day.status, 'completed');
  const entryOnDone = entriesOf(f.call(T('diary.get'), {date: done}))[0].id;
  refuses(f, () => f.call(T('entries.add'), {date: done, meal: 'lunch', food_id: BANANA, amount: 1, unit: 'g'}), 'day_completed');
  refuses(f, () => f.call(T('entries.update'), {entry_id: entryOnDone, amount: 2}), 'day_completed');
  refuses(f, () => f.call(T('entries.delete'), {entry_id: entryOnDone}), 'day_completed');
  refuses(f, () => f.call(T('entries.update'), {entry_id: 'ent-000017', date: done}), 'day_completed');
  refuses(f, () => f.call(T('entries.copy'), {from_date: DAY, to_date: done}), 'day_completed');
  refuses(f, () => f.call(T('days.set_note'), {date: done, note: 'Private note text'}), 'day_completed');
  refuses(f, () => f.call(T('days.complete'), {date: done}), 'invalid_state');
  refuses(f, () => f.call(T('days.reopen'), {date: DAY}), 'invalid_state');
  refuses(f, () => f.call(T('days.reopen'), {date: '2026-11-18'}), 'invalid_state');
  const reopened = f.call(T('days.reopen'), {date: done}).day;
  assert.deepEqual([reopened.status, reopened.rev], ['reopened', 2]);
  f.call(T('entries.add'), {date: done, meal: 'lunch', food_id: BANANA, amount: 1, unit: 'g'});
  assert.equal(f.call(T('days.complete'), {date: done}).day.status, 'completed');
  // Completing a day without a record creates one; reading data never creates records.
  const fresh = f.call(T('days.complete'), {date: '2026-11-18'}).day;
  assert.deepEqual([fresh.status, fresh.rev, fresh.updated_at], ['completed', 1, f.ctx.virtual_now]);
});

test('diary: copy a meal or a whole day to another date with new ids and the same pinned versions', () => {
  const f = fixture();
  const source = f.call(T('diary.get'), {date: DAY});
  const lunch = f.call(T('entries.copy'), {from_date: DAY, meal: 'lunch', to_date: '2026-11-18'}).entries;
  assert.equal(lunch.length, source.meals.lunch.length);
  assert.deepEqual(lunch.map(e => [e.food.id, e.food.version, e.amount, e.unit, e.meal]),
    source.meals.lunch.map(e => [e.food.id, e.food.version, e.amount, e.unit, 'lunch']));
  assert.ok(lunch.every(e => e.state === 'logged' && e.rev === 1 && e.date === '2026-11-18' && !source.meals.lunch.some(s => s.id === e.id)));
  const toDinner = f.call(T('entries.copy'), {from_date: DAY, meal: 'breakfast', to_date: '2026-11-18', to_meal: 'dinner'}).entries;
  assert.ok(toDinner.every(e => e.meal === 'dinner'));
  const whole = f.call(T('entries.copy'), {from_date: DAY, to_date: '2026-11-19'}).entries;
  assert.equal(whole.length, source.totals.entries, 'a whole-day copy copies live entries only');
  close(f.call(T('diary.get'), {date: '2026-11-19'}).totals.nutrients.energy, source.totals.nutrients.energy, 1e-5);
  refuses(f, () => f.call(T('entries.copy'), {from_date: '2026-11-01', to_date: '2026-11-18'}), 'not_found');
  refuses(f, () => f.call(T('entries.copy'), {from_date: DAY, to_date: '2026-11-18', to_meal: 'lunch'}), 'invalid_arguments');
  // Onto itself it would only double: refused for a day and for a meal, but a meal may go to another meal of its day.
  for (const args of [{}, {meal: 'lunch'}, {meal: 'lunch', to_meal: 'lunch'}]) refuses(f, () => f.call(T('entries.copy'), {from_date: DAY, to_date: DAY, ...args}), 'invalid_arguments');
  assert.throws(() => f.call(T('entries.copy'), {from_date: DAY, to_date: DAY}), /Choose another day to copy to\./);
  assert.equal(f.call(T('entries.copy'), {from_date: DAY, meal: 'lunch', to_date: DAY, to_meal: 'snacks'}).entries.length, source.meals.lunch.length);
  f.call(T('foods.archive_custom'), {food_id: 'cf-0002'});
  refuses(f, () => f.call(T('entries.copy'), {from_date: DAY, meal: 'lunch', to_date: '2026-11-20'}), 'archived_food');
});

test('diary: day notes set and clear, and errors never echo the note text', () => {
  const f = fixture();
  const secret = 'Felt dizzy after the clinic visit';
  const day = f.call(T('days.set_note'), {date: '2026-11-18', note: secret}).day;
  assert.deepEqual([day.note, day.rev, day.status], [secret, 1, 'open']);
  assert.equal(f.call(T('diary.range'), {from: '2026-11-18', to: '2026-11-18'}).days[0].has_note, true);
  assert.equal(f.call(T('days.set_note'), {date: '2026-11-18', note: ''}).day.rev, 2);
  assert.equal(f.call(T('diary.range'), {from: '2026-11-18', to: '2026-11-18'}).days[0].has_note, false);
  f.call(T('days.set_note'), {date: '2026-11-18', note: secret});
  f.call(T('days.complete'), {date: '2026-11-18'});
  try { f.call(T('days.set_note'), {date: '2026-11-18', note: secret + ' again'}); assert.fail('expected day_completed'); }
  catch (e) { assert.equal(e.code, 'day_completed'); assert.ok(!e.message.includes('dizzy')); }
  assert.ok(!JSON.stringify(f.logs).includes('dizzy'), 'diagnostics never contain note bodies');
});

test('diary: missing nutrients are counted, never treated as zero, and null when no food reports them', () => {
  const f = fixture();
  const lacks = food(x => x.nutrients.vitamin_d === undefined, 'a food without vitamin D');
  const has = food(x => x.nutrients.vitamin_d !== undefined && x.nutrients.vitamin_d > 0, 'a food with vitamin D');
  f.call(T('entries.add'), {date: '2026-11-18', meal: 'lunch', food_id: lacks.id, amount: 100, unit: 'g'});
  let day = f.call(T('diary.get'), {date: '2026-11-18'});
  assert.equal(day.totals.nutrients.vitamin_d, null);
  assert.equal(day.totals.missing.vitamin_d, 1);
  assert.equal(day.targets.rows.find(r => r.nutrient === 'vitamin_d').missing, 1);
  f.call(T('entries.add'), {date: '2026-11-18', meal: 'lunch', food_id: has.id, amount: 200, unit: 'g'});
  day = f.call(T('diary.get'), {date: '2026-11-18'});
  close(day.totals.nutrients.vitamin_d, 2 * has.nutrients.vitamin_d);
  assert.equal(day.totals.missing.vitamin_d, 1);
  const empty = f.call(T('diary.get'), {date: '2026-11-25'});
  assert.equal(empty.totals.nutrients.vitamin_d, 0);
  assert.equal(empty.totals.missing.vitamin_d, 0);
});

test('diary: today defaults to the local date of the virtual clock; ranges are checked', () => {
  const f = fixture();
  const today = f.call(T('diary.get'));
  assert.deepEqual([today.date, today.today], ['2026-11-18', '2026-11-18']);
  f.advance('2026-11-19T07:59:00Z');   // still 2026-11-18 in Los Angeles
  assert.equal(f.call(T('diary.get')).date, '2026-11-18');
  f.advance('2026-11-19T08:00:00Z');
  assert.equal(f.call(T('diary.get')).date, '2026-11-19');
  refuses(f, () => f.call(T('diary.range'), {from: '2026-11-17', to: '2026-11-16'}), 'invalid_date_range');
  refuses(f, () => f.call(T('diary.range'), {from: '2026-08-01', to: '2026-11-01'}), 'range_too_large');
  const range = f.call(T('diary.range'), {from: '2026-08-18', to: '2026-11-17'});
  assert.equal(range.days.length, 92);
  const d16 = range.days.find(d => d.date === DAY);
  assert.deepEqual([d16.entries, d16.has_note, d16.status], [10, true, 'open']);
  assert.ok(d16.over.includes('sodium'), 'the 1,500 mg professional cap is exceeded on 2026-11-16');
  assert.deepEqual(range.days.find(d => d.date === '2026-11-01'), {date: '2026-11-01', status: 'open', entries: 0, energy: 0, over: [], under: [], has_note: false, fasting: false, cycle_phase: null});
});

test('diary: every entry view carries protein, carbs and fat in grams for its amount from its pinned version', () => {
  const f = fixture();
  const macrosOf = (id, grams) => Object.fromEntries(['protein', 'carbs', 'fat'].map(n => [n, grams / 100 * per100(id, n)]));
  const closeMacros = (got, want) => { for (const n of ['protein', 'carbs', 'fat']) close(got[n], want[n], 1e-5); };
  const {entry} = f.call(T('entries.add'), {date: '2026-11-18', meal: 'lunch', food_id: SALMON, amount: 150, unit: 'g'});
  assert.deepEqual(Object.keys(entry.macros), ['protein', 'carbs', 'fat']);
  closeMacros(entry.macros, macrosOf(SALMON, 150));
  const edited = f.call(T('entries.update'), {entry_id: entry.id, amount: 2, unit: 'oz'}).entry;
  closeMacros(edited.macros, macrosOf(SALMON, 2 * 28.349523125));
  // Custom food: one serving logs the per-serving values typed in.
  const bar = f.call(T('foods.create_custom'), {name: 'Macro bar', category: 'snacks', serving: {label: 'bar', grams: 40},
    nutrients: {energy: 180, protein: 12, fat: 6, carbs: 21}}).food;
  const logged = f.call(T('entries.add'), {date: '2026-11-18', meal: 'snacks', food_id: bar.id, amount: 1, unit: 'bar'}).entry;
  assert.deepEqual(logged.macros, {protein: 12, carbs: 21, fat: 6});
  // Recipe: the sum over the pinned ingredients for the servings logged.
  const {recipe} = f.call(T('recipes.get'), {recipe_id: 'rcp-0001'});
  const oats = f.call(T('entries.add'), {date: '2026-11-18', meal: 'breakfast', food_id: 'rcp-0001', amount: 1.5, unit: 'serving'}).entry;
  for (const n of ['protein', 'carbs', 'fat']) close(oats.macros[n], 1.5 * recipe.per_serving[n], 1e-5);
  // Macros of a day's entries add up to its totals, and copies and deletes carry them too.
  const day = f.call(T('diary.get'), {date: DAY});
  for (const n of ['protein', 'carbs', 'fat']) close(entriesOf(day).reduce((s, e) => s + e.macros[n], 0), day.totals.nutrients[n], 1e-5);
  const copies = f.call(T('entries.copy'), {from_date: DAY, meal: 'lunch', to_date: '2026-11-19'}).entries;
  assert.deepEqual(copies.map(e => e.macros), day.meals.lunch.map(e => e.macros));
  assert.deepEqual(f.call(T('entries.delete'), {entry_id: copies[0].id}).entry.macros, copies[0].macros);
});

test('diary: entry macros are null only when no part of the pinned version reports the nutrient', () => {
  const foods = require('../../src/foods.cjs'), macrosIn = (food, grams) => foods.macrosIn(food, {grams, factor: grams / 100});
  const plain = {kind: 'custom', nutrients: {protein: 10, carbs: 50}};
  assert.deepEqual(macrosIn(plain, 50), {protein: 5, carbs: 25, fat: null}, 'an absent value is null, never 0');
  assert.deepEqual(macrosIn({kind: 'catalog', nutrients: {protein: 0, carbs: 0, fat: 0}}, 80), {protein: 0, carbs: 0, fat: 0});
  // A recipe without a per-100 g fat value (one ingredient lacks it) sums the ingredients that report it.
  const withFat = {kind: 'catalog', nutrients: {protein: 20, carbs: 0, fat: 10}};
  const recipe = {kind: 'recipe', nutrients: {protein: 15, carbs: 25}, total_grams: 200,
    parts: [{food: plain, grams: 100, factor: 1}, {food: withFat, grams: 100, factor: 1}]};
  assert.deepEqual(macrosIn(recipe, 100), {protein: 15, carbs: 25, fat: 5}, 'half the recipe holds half of the 10 g fat');
  const noFat = {...recipe, parts: [{food: plain, grams: 100, factor: 1}, {food: plain, grams: 100, factor: 1}]};
  assert.equal(macrosIn(noFat, 100).fat, null, 'no ingredient reports fat');
});

test('diary: diary.get names the account and its time zone', () => {
  const f = fixture();
  assert.deepEqual(f.call(T('diary.get'), {date: DAY}).account, {display_name: 'Maya Chen', timezone: 'America/Los_Angeles'});
  const seed = structuredClone(require('../../fixtures/minimal.json'));
  seed.profile.display_name = 'M. Chen';
  seed.profile.time_zone = 'America/New_York';
  assert.deepEqual(fixture({seed}).call(T('diary.get')).account, {display_name: 'M. Chen', timezone: 'America/New_York'});
});

test('diary: the day carries its scores, exercise, water, energy use and settings, as their own tools report them', () => {
  const f = fixture({seed: require('../../seeds/default.json'), validateEachCall: false}), get = (name, args) => f.call(T(name), args), day = get('diary.get', {date: '2026-11-17'});
  assert.deepEqual(day.analysis, require('../../src/reports.cjs').scoresFor(f.data, '2026-11-17'));
  assert.deepEqual(day.exercise, get('exercise.list', {from: '2026-11-17', to: '2026-11-17'}).exercise);
  assert.deepEqual(day.water, get('water.get', {date: '2026-11-17'}).water);
  assert.deepEqual(day.settings, get('settings.get', {}).settings);
  assert.deepEqual(day.repeats_due.map(r => r.id), get('repeats.list', {date: '2026-11-17', only_due: true}).repeats.filter(r => !r.logged).map(r => r.id), 'due and not in the diary yet');
  assert.equal(day.energy.exercise, day.exercise.reduce((a, x) => a + x.kcal, 0));
  assert.equal(day.energy.balance, Number((day.expenditure.total - day.energy.consumed).toPrecision(6)));
});
