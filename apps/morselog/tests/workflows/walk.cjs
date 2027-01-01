'use strict';
// Results an outside tester found wrong, each checked on the diary where it was seen and then over more of them.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, T, refuses, close, entriesOf, catalog} = require('./util.cjs');
const foods = require('../../src/foods.cjs');
const units = require('../../src/units.cjs');

const SEEDS = path.join(__dirname, '../../seeds'), {users} = require('../../seeds/index.json');
// The account of one of the hundred people ("maya", "ian-prescott").
function account(name) {
  const u = users.find(x => x.id === name || x.id.endsWith('-' + name) || x.file === name);
  assert.ok(u, 'a user called ' + name);
  return fixture({seed: JSON.parse(fs.readFileSync(path.join(SEEDS, u.file))), binding: u.binding, validateEachCall: false});
}
const MAYA = 'default.json';

// The foods behind an amount of a food, a recipe opened down to what it is made of: [{factor, values, share}], `share`
// being the part of the recipe's ingredients each one is.
function leaves(r, food, factor, share = 1) {
  if (food.kind !== 'recipe') return [{factor, values: food.nutrients, share}];
  const scale = factor * 100 / food.total_grams;
  return food.parts.flatMap(p => leaves(r, p.food, p.factor * scale, share / food.parts.length));
}
function byHand(list, id) {
  const known = list.filter(x => x.values[id] !== undefined);
  return known.length ? known.reduce((a, x) => a + x.factor * x.values[id], 0) : null;
}
const near = (a, b, what) => assert.ok(a === b || (a !== null && b !== null && Math.abs(a - b) <= 0.02 + 1e-3 * Math.abs(b)), what + ': ' + a + ' is not ' + b);

// ---- 1. recipes keep what their ingredients report ----
test('walk 1: a logged recipe counts what its ingredients report, as its own page does', () => {
  const f = account(MAYA), day = f.call(T('diary.get'), {date: '2026-11-14'});
  const soup = entriesOf(day).find(e => e.food.name === 'Lentil Soup');
  assert.ok(soup, 'lentil soup is logged on this day');
  // 20.7 g in the other foods, 8.7 g in the soup and 1.9 g in an omelet that had lost its fiber too.
  assert.ok(Math.abs(day.totals.nutrients.fiber - 31.2) < 0.1, 'fiber of the day: ' + day.totals.nutrients.fiber);
  const page = f.call(T('recipes.get'), {recipe_id: soup.food.id, version: soup.food.version}).recipe, food = f.call(T('foods.get'), {food_id: soup.food.id, version: soup.food.version}).food;
  assert.ok(Math.abs(page.per_serving.fiber - 8.7) < 0.1, 'fiber of a serving: ' + page.per_serving.fiber);
  near(food.nutrients.fiber * food.serving.grams / 100, page.per_serving.fiber, 'Add Food and the recipe page');
  assert.ok(food.partial.fiber > 0 && food.partial.fiber === page.missing.fiber && food.ingredient_count === page.ingredients.length);
  assert.ok(!food.missing.includes('fiber') && day.totals.missing.fiber > 0, 'the sum is marked as a lower bound');
});

test('walk 1: recipes, entries and days are the sum of every food in them, for every nutrient', () => {
  const f = account(MAYA), r = foods.resolver(f.data), registry = catalog().registry;
  for (const {id} of f.call(T('recipes.list'), {include_archived: true}).recipes) {
    const page = f.call(T('recipes.get'), {recipe_id: id}).recipe, food = r.resolve(id), list = leaves(r, food, food.total_grams / 100);
    const shown = f.call(T('foods.get'), {food_id: id}).food;
    for (const n of registry) {
      const sum = byHand(list, n.id), lacks = food.parts.filter(p => leaves(r, p.food, p.factor).some(x => x.values[n.id] === undefined)).length;
      assert.equal(page.missing[n.id], lacks, page.name + ', ingredients without ' + n.id);
      if (['omega_3', 'omega_6'].includes(n.id) && lacks) continue;      // at least the sum of its parts, see nutrients.cjs
      near(page.per_serving[n.id], sum === null ? null : sum / page.servings, page.name + ' ' + n.id);
      assert.equal(shown.missing.includes(n.id), sum === null);
      assert.equal(shown.partial[n.id] ?? 0, sum === null ? 0 : lacks);
    }
  }
  for (const date of ['2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17']) {
    const day = f.call(T('diary.get'), {date}), entries = entriesOf(day).map(e => { const food = r.resolve(e.food.id, e.food.version); return {e, list: leaves(r, food, units.measure(food, e.amount, e.unit).factor)}; });
    for (const n of registry) {
      if (n.id === 'water' || ['omega_3', 'omega_6'].includes(n.id)) continue;
      near(day.totals.nutrients[n.id], byHand(entries.flatMap(x => x.list), n.id), date + ' ' + n.id);
      assert.equal(day.totals.missing[n.id], entries.filter(x => x.list.some(l => l.values[n.id] === undefined)).length, date + ', foods without ' + n.id);
    }
  }
});

test('walk 1: a gap inside a recipe marks the day as the same gap in a food does', () => {
  const f = fixture(), make = (name, nutrients) => f.call(T('foods.create_custom'), {name, category: 'soups-sauces', serving: {label: 'bowl', grams: 100}, nutrients: {energy: 50, protein: 2, fat: 1, carbs: 8, ...nutrients}}).food.id;
  const full = make('Full label', {fiber: 4, iron: 2}), short = make('Short label', {}), item = food_id => ({food_id, amount: 1, unit: 'bowl'});
  const recipe = f.call(T('recipes.create'), {name: 'Two bowls', servings: 1, ingredients: [item(full), item(short)]}).recipe;
  assert.deepEqual([recipe.per_serving.fiber, recipe.missing.fiber, recipe.per_serving.zinc, recipe.missing.zinc], [4, 1, null, 2]);
  const nested = f.call(T('recipes.create'), {name: 'With a recipe', servings: 1, ingredients: [{food_id: recipe.id, amount: 1, unit: 'serving'}, item(full)]}).recipe;
  assert.deepEqual([nested.per_serving.fiber, nested.missing.fiber], [8, 1]);
  const log = (date, ids) => { for (const id of ids) f.call(T('entries.add'), {date, meal: 'lunch', food_id: id, amount: 1, unit: id.startsWith('rcp-') ? 'serving' : 'bowl'}); return f.call(T('diary.get'), {date}); };
  const apart = log('2026-11-10', [full, short]), inside = log('2026-11-11', [recipe.id]), row = day => day.targets.rows.find(x => x.nutrient === 'fiber');
  for (const day of [apart, inside]) assert.deepEqual([day.totals.nutrients.fiber, day.totals.missing.fiber, row(day).status], [4, 1, 'under'], 'half of it reports fiber, so the day is judged, as a lower bound');
  assert.equal(row(log('2026-11-12', [short, short, full])).status, 'not_reported');
  assert.equal(row(log('2026-11-13', [recipe.id, short])).status, 'not_reported', 'three quarters do not report it');
  // Report, chart values and export.
  const s = f.call(T('reports.summary'), {from: '2026-11-10', to: '2026-11-13', nutrients: ['fiber', 'energy']}), fiber = s.nutrients[0];
  assert.deepEqual([fiber.average, fiber.days_partial, fiber.days_low_coverage, s.nutrients[1].days_partial], [4, 4, 2, 0]);
  assert.deepEqual(s.days.map(d => [d.values.fiber, d.partial]), [[4, ['fiber']], [4, ['fiber']], [4, ['fiber']], [4, ['fiber']]]);
  const csv = f.call(T('reports.export'), {kind: 'diary', from: '2026-11-11', to: '2026-11-11', nutrients: ['energy', 'fiber', 'zinc']});
  assert.match(csv.text, /Fiber \(g\),Zinc \(mg\),Partly reported\r\n.*,100,4,,Fiber\r\n$/);
  const days = f.call(T('reports.export'), {kind: 'nutrients', from: '2026-11-11', to: '2026-11-11', nutrients: ['energy', 'fiber']});
  assert.match(days.text, /,Partly reported\r\n.*,Fiber\r\n$/);
});
