'use strict';
// Restaurant foods whose weight is not published (`per: 'serving'`): their values are for one serving, they are logged in
// servings only, and no gram number may ever stand beside them. The test puts one such food into a fresh copy of the App.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const scope = require('./scope.cjs');
const root = path.resolve(__dirname, '..', '..') + path.sep;

const ID = 'rst-test-1', NAME = 'Test Grill, Harbor fish taco', TODAY = '2026-11-18', BANANA = 'fdc-173944';
const T = name => 'morselog.' + name;
const VALUES = {energy: 430, protein: 21, fat: 19, carbs: 44, sodium: 910};
// The App's modules keep the catalog and its search index in memory, so a second set of them is loaded with the extra food, once,
// and put in the place of the first while a test runs.
let other = null;
function withFood(run) {
  const mine = () => Object.keys(require.cache).filter(k => k.startsWith(root) && !k.includes(path.sep + 'workflows' + path.sep)), kept = mine().map(k => [k, require.cache[k]]);
  for (const [k] of kept) delete require.cache[k];
  try {
    if (other) { for (const [k, m] of other) require.cache[k] = m; return run(require('../harness.cjs').fixture); }
    const data = require('../../src/data.cjs'), d = data.get(), ids = d.nutrient_ids;
    const [food] = data.unpack({nutrient_ids: ids.join(' '), releases: [{id: 'test-tables'}],
      foods: [{id: ID, r: 0, name: NAME, s: 'Harbor Fish Taco, Tacos & More', c: 'meals-sides', per: 'serving', n: ids.map(id => VALUES[id] ?? '').join(','), p: [['serving', null]]}]});
    d.releases.set('test-tables', {id: 'test-tables', dataset: 'Test tables'});
    // The whole catalog with the long tests; else every eighth food and the ones in the two diaries, which is enough to rank among.
    const eaten = new Set([BANANA, ...[require('../../seeds/default.json'), require('../../fixtures/minimal.json')].flatMap(s => JSON.stringify(s).match(/(fdc|rst)-\d+/g))]);
    d.foodList.splice(0, d.foodList.length, ...d.foodList.filter((x, i) => scope.all || i % 8 === 0 || eaten.has(x.id)), food); d.foods.set(ID, food);
    return run(require('../harness.cjs').fixture);
  } finally {
    other = mine().map(k => [k, require.cache[k]]);
    for (const k of mine()) delete require.cache[k];
    for (const [k, m] of kept) require.cache[k] = m;
  }
}
const refused = (f, fn, code, says) => { const before = f.data; assert.throws(fn, e => { assert.equal(e.code, code, e.message); if (says) assert.match(e.message, says); return true; }); assert.deepEqual(f.data, before); };
// Walks a tool result: an object that is this food, or holds it, has no number of grams and nothing per 100 g.
function noGrams(x, where = '') {
  let seen = 0;
  if (!x || typeof x !== 'object') return 0;
  if (!Array.isArray(x) && (x.id === ID || x.food?.id === ID || x.name === NAME)) {
    seen++;
    for (const k of ['grams', 'energy_per_100g', 'total_grams']) if (k in x) assert.equal(x[k], null, where + '.' + k);
    for (const p of [...(x.portions || []), ...(x.serving ? [x.serving] : [])]) assert.deepEqual([p.label, p.grams], ['serving', null], where);
    if (x.units) assert.deepEqual(x.units, ['serving'], where);
  }
  for (const [k, v] of Object.entries(x)) seen += noGrams(v, where + '.' + k);
  return seen;
}

test('no weight: such a food is read, found and ranked by its serving, never per 100 g', () => withFood(fixture => {
  const f = fixture(), {food} = f.call(T('foods.get'), {food_id: ID});
  assert.deepEqual([food.per, food.units, food.nutrients, food.source_name], ['serving', ['serving'], VALUES, 'Harbor Fish Taco, Tacos & More']);
  assert.ok(noGrams(food));
  assert.equal(f.call(T('foods.get'), {food_id: BANANA}).food.per, 'g');
  const find = filters => f.call(T('foods.search'), {query: 'harbor fish taco', ...(filters ? {filters} : {})}).items;
  const [row] = find();
  assert.deepEqual([row.id, row.per, row.energy_per_serving, row.energy_per_100g], [ID, 'serving', 430, null]);
  assert.deepEqual(find([{nutrient: 'protein', op: 'gte', value: 1, per: '100g'}]), [], 'nothing is known per 100 g');
  assert.equal(find([{nutrient: 'protein', op: 'gte', value: 21, per: 'serving'}]).length, 1);
  assert.equal(find([{nutrient: 'protein', op: 'gt', value: 21, per: 'serving'}]).length, 0, 'the value is not scaled');
  const rank = per => f.call(T('foods.rank'), {nutrient: 'protein', per, source: 'restaurant', query: 'harbor fish taco'});
  assert.deepEqual([rank('100g').foods, rank('100g').not_reported], [[], 0]);
  assert.equal(rank('serving').foods[0].amount, 21);
  assert.equal(rank('100kcal').foods[0].amount, Number((21 / 430 * 100).toPrecision(6)));
}));

test('no weight: it is logged in servings only, and its nutrients add up like any other', () => withFood(fixture => {
  const f = fixture(), log = (amount, unit, food_id = ID) => f.call(T('entries.add'), {date: TODAY, meal: 'lunch', food_id, amount, unit}).entry;
  for (const unit of ['g', 'kg', 'oz', 'lb']) refused(f, () => log(100, unit), 'no_conversion', /publishes no weight/);
  refused(f, () => log(1, 'cup'), 'no_conversion', /only be logged in servings/);
  refused(f, () => log(0, 'serving'), 'invalid_amount');
  const before = f.call(T('diary.get'), {date: TODAY}).totals.nutrients, entry = log(1.5, 'serving');
  assert.deepEqual([entry.grams, entry.energy, entry.macros], [null, 645, {protein: 31.5, carbs: 66, fat: 28.5}]);
  const banana = log(100, 'g', BANANA), day = f.call(T('diary.get'), {date: TODAY});
  assert.equal(day.totals.nutrients.energy, (before.energy ?? 0) + 645 + banana.energy);
  assert.equal(f.call(T('entries.update'), {entry_id: entry.id, amount: 2}).entry.energy, 860);
  refused(f, () => f.call(T('entries.update'), {entry_id: entry.id, unit: 'oz'}), 'no_conversion');
  assert.ok(noGrams(f.call(T('diary.get'), {date: TODAY})));
}));

test('no weight: a list that holds it has no total weight, never a part of one; a recipe refuses it', () => withFood(fixture => {
  const f = fixture(), items = [{food_id: ID, amount: 2, unit: 'serving'}, {food_id: BANANA, amount: 100, unit: 'g'}];
  const sum = f.call(T('foods.totals'), {items});
  assert.equal(sum.total_grams, null);
  assert.equal(sum.nutrients.energy, 860 + sum.items[1].energy);
  assert.equal(sum.items[1].grams, 100, 'the other food keeps its weight');
  const {meal} = f.call(T('meals.save'), {name: 'Taco night', items});
  assert.deepEqual([meal.grams, meal.energy], [null, sum.nutrients.energy]);
  const {repeat} = f.call(T('repeats.save'), {food_id: ID, amount: 1, unit: 'serving', meal: 'dinner'});
  assert.deepEqual([repeat.grams, repeat.energy], [null, 430]);
  const recipe = {name: 'Taco bowl', servings: 2, ingredients: items};
  refused(f, () => f.call(T('recipes.create'), recipe), 'no_conversion', /a recipe cannot use it/);
  const own = f.call(T('recipes.create'), {...recipe, ingredients: [items[1]]}).recipe;
  refused(f, () => f.call(T('recipes.update'), {recipe_id: own.id, ingredients: items}), 'no_conversion', /a recipe cannot use it/);
  const seed = f.data;
  seed.recipes[0].versions[0].ingredients.push({food: {id: ID, version: 1}, amount: 1, unit: 'serving'});
  assert.throws(() => fixture({seed}), e => e.code === 'invalid_seed', 'nor can a stored recipe hold it');
  const {items: lines} = f.call(T('recipes.import'), {text: '2 harbor fish tacos\n1 cup rice'});
  assert.ok(lines.every(i => [i.food, ...i.alternatives.map(a => a.food)].every(x => !x || x.id !== ID)), 'the importer never proposes it');
}));

test('no weight: no tool, page preview or export puts a number of grams beside it', () => withFood(fixture => {
  const f = fixture();
  f.call(T('entries.add'), {date: TODAY, meal: 'lunch', food_id: ID, amount: 2, unit: 'serving'});
  f.call(T('favorites.set'), {food_id: ID, favorite: true});
  f.call(T('meals.save'), {name: 'Taco night', items: [{food_id: ID, amount: 1, unit: 'serving'}]});
  f.call(T('repeats.save'), {food_id: ID, amount: 1, unit: 'serving', meal: 'dinner'});
  const reads = [['diary.get', {date: TODAY}], ['foods.get', {food_id: ID}], ['foods.search', {source: 'favorites'}], ['foods.rank', {nutrient: 'energy', per: 'serving', source: 'favorites'}],
    ['foods.suggest', {date: TODAY, source: 'favorites'}], ['meals.list', {}], ['repeats.list', {}], ['dashboard.get', {}], ['reports.summary', {from: TODAY, to: TODAY, foods: true}]];
  let seen = 0;
  for (const [name, args] of reads) {
    const tool = require('../../tools.json').find(t => t.name === T(name)), given = Object.fromEntries(Object.entries(args).filter(([k]) => Object.hasOwn(tool.inputSchema.properties, k)));
    seen += noGrams(f.call(T(name), given), name);
  }
  assert.ok(seen >= 6, 'the food was met ' + seen + ' times');
  const lines = f.call(T('reports.export'), {kind: 'diary', from: TODAY, to: TODAY, nutrients: ['energy']}).text.split(/\r?\n/), line = lines.find(l => l.includes('Harbor fish taco'));
  assert.match(lines[0], /Weight \(g\)/);
  assert.match(line, /,2,serving,,860,$/, 'the weight stays empty: ' + line);
  refused(f, () => f.event({...require('../../examples/events.json').find(e => e.operation.endsWith('catalog.corrected')), event_id: 'evt-no-weight', payload: {food_id: ID, nutrient: 'sodium',
    corrected: {value: 100, unit: 'mg', per: '100 g'}, note: 'x'}}), 'invalid_event');
  // What a professional sees of the day, on the delivered account, which shares its diary.
  const maya = fixture({seed: require('../harness.cjs').delivered('default.json')});
  maya.call(T('entries.add'), {date: TODAY, meal: 'lunch', food_id: ID, amount: 2, unit: 'serving'});
  const share = maya.call(T('shares.list')).shares.find(s => s.status === 'active' && s.scopes.includes('diary')), {day} = maya.call(T('shares.preview'), {grant_id: share.id, date: TODAY});
  assert.ok(noGrams(day));
  assert.equal(Object.values(day.meals).flat().find(x => x.name === NAME).energy, 860);
}));
