'use strict';
// Workflow 2: search the catalog, custom foods (immutable version chain, archive) and read-only recipes.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, refuses, schemaRefuses, catalog, food, per100, close, entriesOf} = require('./util.cjs');

const GRANOLA = 'cf-0001', SOUP = 'cf-0002', OATS = 'rcp-0001';
const bar = (extra = {}) => ({name: 'Trail mix bar', category: 'snacks', serving: {label: 'bar', grams: 30},
  nutrients: {energy: 130, protein: 3, fat: 5, carbs: 19, sodium: 140}, ...extra});

test('foods: search ranks exact, prefix, word-start then substring matches and reports the total', () => {
  const f = fixture();
  const exact = f.call(T('foods.search'), {query: 'homemade MAPLE granola'});
  assert.equal(exact.items[0].id, GRANOLA);
  assert.deepEqual(Object.keys(exact.items[0]), ['id', 'version', 'kind', 'name', 'category', 'serving', 'energy_per_serving', 'energy_per_100g']);
  const banana = food(x => x.id === 'fdc-173944');
  const res = f.call(T('foods.search'), {query: 'banana', scope: 'catalog', limit: 50});
  assert.ok(res.total >= 1 && res.items.length === Math.min(50, res.total));
  assert.ok(res.items.some(i => i.id === banana.id));
  assert.ok(res.items.every(i => i.kind === 'catalog' && i.name.toLowerCase().includes('banana')));
  const words = n => n.toLowerCase().split(/[\s,()/]+/);
  const firstSubstring = res.items.findIndex(i => !words(i.name).some(w => w.startsWith('banana')));
  if (firstSubstring >= 0) assert.ok(res.items.slice(firstSubstring).every(i => !words(i.name).some(w => w.startsWith('banana'))));
  const all = f.call(T('foods.search'), {});
  assert.equal(all.total, catalog().foodList.length + 2 + 1, 'every catalog food, both custom foods and the recipe');
  assert.equal(all.items.length, 20, 'the default limit is 20');
  assert.deepEqual(f.call(T('foods.search'), {query: 'zzqx no such food'}), {items: [], total: 0});
  assert.deepEqual(f.call(T('foods.search'), {scope: 'recipes'}).items.map(i => [i.id, i.kind, i.serving.unit]), [[OATS, 'recipe', 'serving']]);
  assert.deepEqual(f.call(T('foods.search'), {scope: 'custom'}).items.map(i => i.id).sort(), [GRANOLA, SOUP]);
  schemaRefuses(f, T('foods.search'), {limit: 51});
  schemaRefuses(f, T('foods.search'), {scope: 'everything'});
});

test('foods: nutrient filters work per serving or per 100 g and exclude foods that do not report the nutrient', () => {
  const f = fixture();
  const id = f.call(T('foods.create_custom'), bar()).food.id;
  const search = filters => f.call(T('foods.search'), {scope: 'custom', filters}).items.map(i => i.id);
  assert.ok(search([{nutrient: 'sodium', op: 'lte', value: 140, per: 'serving'}]).includes(id));
  assert.ok(!search([{nutrient: 'sodium', op: 'lt', value: 140, per: 'serving'}]).includes(id));
  assert.ok(!search([{nutrient: 'sodium', op: 'lte', value: 140, per: '100g'}]).includes(id), '466.667 mg per 100 g');
  assert.ok(search([{nutrient: 'sodium', op: 'gt', value: 466, per: '100g'}, {nutrient: 'protein', op: 'gte', value: 3, per: 'serving'}]).includes(id));
  assert.ok(!search([{nutrient: 'vitamin_c', op: 'gte', value: 0, per: '100g'}]).includes(id), 'a food without vitamin C is not matched');
  const lowSodium = f.call(T('foods.search'), {scope: 'catalog', limit: 50, filters: [{nutrient: 'sodium', op: 'lte', value: 5, per: '100g'}]});
  assert.ok(lowSodium.items.every(i => per100(i.id, 'sodium') !== undefined && per100(i.id, 'sodium') <= 5.0000005));
  assert.equal(lowSodium.total, catalog().foodList.filter(x => x.nutrients.sodium !== undefined && Number(x.nutrients.sodium.toPrecision(6)) <= 5).length);
});

test('foods: foods.get shows per-100 g values, the missing list, units, versions and the FDC source', () => {
  const f = fixture();
  const banana = food(x => x.id === 'fdc-173944');
  const view = f.call(T('foods.get'), {food_id: banana.id}).food;
  assert.deepEqual([view.kind, view.version, view.latest_version, view.status], ['catalog', 1, 1, 'active']);
  assert.equal(view.nutrients.energy, banana.nutrients.energy);
  assert.deepEqual(view.source, {dataset: catalog().releases.get(banana.release).dataset, release: banana.release, fdc_id: banana.fdc_id});
  assert.deepEqual(view.missing, catalog().registry.map(n => n.id).filter(n => banana.nutrients[n] === undefined));
  assert.deepEqual(view.serving, {label: banana.portions[0].label, grams: banana.portions[0].grams, amount: 1, unit: banana.portions[0].label});
  const plain = food(x => x.portions.length === 0, 'a food without portions');
  assert.deepEqual(f.call(T('foods.get'), {food_id: plain.id}).food.serving, {label: '100 g', grams: 100, amount: 100, unit: 'g'});
  refuses(f, () => f.call(T('foods.get'), {food_id: 'fdc-0'}), 'not_found');
  refuses(f, () => f.call(T('foods.get'), {food_id: banana.id, version: 2}), 'not_found');
  refuses(f, () => f.call(T('foods.get'), {food_id: 'cf-9999'}), 'not_found');
  const granola = f.call(T('foods.get'), {food_id: GRANOLA, version: 1}).food;
  assert.deepEqual([granola.version, granola.latest_version, granola.versions.length, granola.nutrients.energy], [1, 2, 2, 471]);
});

test('foods: a custom food stores per-serving input per 100 g, and one serving logs exactly the values given', () => {
  const f = fixture();
  const created = f.call(T('foods.create_custom'), bar()).food;
  assert.deepEqual([created.id, created.kind, created.version, created.status, created.category], ['cf-0003', 'custom', 1, 'active', 'snacks']);
  close(created.nutrients.sodium, 466.667, 1e-6);
  assert.deepEqual(created.serving, {label: 'bar', grams: 30, amount: 1, unit: 'bar'});
  assert.deepEqual(created.units, ['g', 'kg', 'oz', 'lb', 'bar']);
  assert.ok(created.missing.includes('vitamin_c') && !created.missing.includes('sodium'));
  const entry = f.call(T('entries.add'), {date: '2026-11-18', meal: 'snacks', food_id: created.id, amount: 1, unit: 'bar'}).entry;
  close(entry.energy, 130, 1e-9);
  const day = f.call(T('diary.get'), {date: '2026-11-18'});
  close(day.totals.nutrients.sodium, 140, 1e-9);
  assert.equal(day.totals.missing.vitamin_c, 1);
  assert.equal(f.data.counters.custom_food, 3);
});

test('foods: custom-food names are unique among active foods (case-insensitive); bad fields are refused', () => {
  const f = fixture();
  refuses(f, () => f.call(T('foods.create_custom'), bar({name: '  CAFETERIA lentil soup '})), 'duplicate_name');
  refuses(f, () => f.call(T('foods.create_custom'), bar({name: '   '})), 'invalid_arguments');
  refuses(f, () => f.call(T('foods.create_custom'), bar({category: 'not-a-category'})), 'invalid_arguments');
  refuses(f, () => f.call(T('foods.create_custom'), bar({serving: {label: 'g', grams: 30}})), 'invalid_arguments');
  refuses(f, () => f.call(T('foods.create_custom'), bar({serving: {label: 'bar', grams: 0}})), 'invalid_amount');
  refuses(f, () => f.call(T('foods.create_custom'), bar({serving: {label: 'bar', grams: 20000}})), 'invalid_amount');
  schemaRefuses(f, T('foods.create_custom'), bar({nutrients: {energy: 130, protein: 3, fat: 5}}));
  schemaRefuses(f, T('foods.create_custom'), bar({nutrients: {energy: 130, protein: 3, fat: 5, carbs: 19, flavour: 1}}));
  refuses(f, () => f.call(T('foods.update_custom'), {food_id: GRANOLA, name: 'cafeteria lentil soup'}), 'duplicate_name');
  // An archived food frees its name.
  f.call(T('foods.archive_custom'), {food_id: SOUP});
  assert.equal(f.call(T('foods.create_custom'), bar({name: 'Cafeteria lentil soup'})).food.id, 'cf-0003');
});

test('foods: editing a custom food appends an immutable version; archived foods stay readable but cannot be logged', () => {
  const f = fixture();
  f.advance('2026-11-18T10:00:00-08:00');
  const v3 = f.call(T('foods.update_custom'), {food_id: GRANOLA, name: 'Maple granola (less sugar)'}).food;
  assert.deepEqual([v3.version, v3.latest_version, v3.name, v3.versions.map(v => v.version)], [3, 3, 'Maple granola (less sugar)', [1, 2, 3]]);
  assert.deepEqual(v3.nutrients, f.call(T('foods.get'), {food_id: GRANOLA, version: 2}).food.nutrients, 'per-100 g values carry over');
  const v4 = f.call(T('foods.update_custom'), {food_id: GRANOLA, serving: {label: 'cup', grams: 110}}).food;
  assert.deepEqual(v4.portions, [{label: 'cup', grams: 110}]);
  assert.deepEqual(v4.nutrients, v3.nutrients, 'a new serving alone does not change per-100 g values');
  const v5 = f.call(T('foods.update_custom'), {food_id: GRANOLA, nutrients: {energy: 440, protein: 11, fat: 18, carbs: 66}}).food;
  close(v5.nutrients.energy, 400, 1e-9);
  assert.ok(v5.missing.includes('sodium'), 'new nutrients replace the whole set');
  const v1 = f.call(T('foods.get'), {food_id: GRANOLA, version: 1}).food;
  assert.deepEqual([v1.name, v1.nutrients.energy, v1.serving.label], ['Homemade maple granola', 471, '1/2 cup']);
  refuses(f, () => f.call(T('foods.update_custom'), {food_id: GRANOLA}), 'invalid_arguments');
  refuses(f, () => f.call(T('foods.update_custom'), {food_id: 'cf-0404', name: 'x'}), 'not_found');
  refuses(f, () => f.call(T('foods.update_custom'), {food_id: GRANOLA, category: 'nope'}), 'invalid_arguments');
  refuses(f, () => f.call(T('entries.add'), {date: '2026-11-18', meal: 'breakfast', food_id: GRANOLA, amount: 1, unit: '1/2 cup'}), 'no_conversion');

  const archived = f.call(T('foods.archive_custom'), {food_id: SOUP}).food;
  assert.equal(archived.status, 'archived');
  refuses(f, () => f.call(T('foods.archive_custom'), {food_id: SOUP}), 'archived_food');
  refuses(f, () => f.call(T('foods.update_custom'), {food_id: SOUP, name: 'Soup'}), 'archived_food');
  refuses(f, () => f.call(T('entries.add'), {date: '2026-11-18', meal: 'lunch', food_id: SOUP, amount: 1, unit: 'bowl'}), 'archived_food');
  refuses(f, () => f.call(T('foods.archive_custom'), {food_id: 'cf-0404'}), 'not_found');
  assert.ok(!f.call(T('foods.search'), {query: 'lentil'}).items.some(i => i.id === SOUP));
  const logged = entriesOf(f.call(T('diary.get'), {date: '2026-11-16'})).find(e => e.food.id === SOUP);
  assert.deepEqual([logged.food.status, logged.food.version], ['archived', 1], 'past entries still resolve');
  // An entry on an archived food can still be edited or deleted.
  assert.equal(f.call(T('entries.update'), {entry_id: logged.id, amount: 0.5}).entry.grams, 175);
});

test('foods: recipes are read-only, sum their pinned ingredients, and log by the serving', () => {
  const f = fixture();
  const {recipes} = f.call(T('recipes.list'));
  assert.equal(recipes.length, 1);
  const row = recipes[0];
  assert.deepEqual([row.id, row.servings, row.ingredient_count, row.serving.unit], [OATS, 2, 5, 'serving']);
  const {recipe} = f.call(T('recipes.get'), {recipe_id: OATS});
  const energy = recipe.ingredients.reduce((s, i) => s + i.energy, 0);
  close(recipe.per_serving.energy, energy / 2);
  close(row.energy_per_serving, energy / 2);
  close(recipe.total_grams, recipe.ingredients.reduce((s, i) => s + i.grams, 0));
  assert.deepEqual(recipe.ingredients.map(i => [i.food.id, i.food.version]), [['fdc-173904', 1], ['fdc-746778', 1], ['fdc-2346411', 1],
    ['fdc-169640', 1], [GRANOLA, 2]]);
  assert.equal(recipe.missing.caffeine, recipe.ingredients.filter(i => per100Of(i.food.id, 'caffeine') === undefined).length);
  if (recipe.missing.vitamin_d > 0) assert.equal(recipe.per_serving.vitamin_d, null, 'a partial sum is never shown as complete');
  const entry = f.call(T('entries.add'), {date: '2026-11-18', meal: 'breakfast', food_id: OATS, amount: 1, unit: 'serving'}).entry;
  close(entry.energy, energy / 2);
  close(entry.grams, recipe.total_grams / 2);
  // A granola edit does not change the recipe, which pins granola v2.
  f.call(T('foods.update_custom'), {food_id: GRANOLA, nutrients: {energy: 999, protein: 1, fat: 1, carbs: 1}});
  close(f.call(T('recipes.get'), {recipe_id: OATS}).recipe.per_serving.energy, energy / 2);
  refuses(f, () => f.call(T('recipes.get'), {recipe_id: 'rcp-0404'}), 'not_found');
  refuses(f, () => f.call(T('recipes.get'), {recipe_id: GRANOLA}), 'not_found');
  refuses(f, () => f.call(T('recipes.get'), {recipe_id: OATS, version: 2}), 'not_found');
  for (const tool of ['recipes.create', 'recipes.update', 'recipes.delete']) {
    assert.ok(!require('../../tools.json').some(t => t.name === T(tool)), 'recipe writes are later work');
  }

  function per100Of(id, n) {
    if (id === GRANOLA) return f.data.custom_foods[0].versions[1].nutrients[n];
    return per100(id, n);
  }
});

test('foods: archived recipes are listed only on request (seeded state)', () => {
  const seed = structuredClone(require('../../fixtures/minimal.json'));
  seed.recipes[0].status = 'archived';
  const f = fixture({seed});
  assert.deepEqual(f.call(T('recipes.list')).recipes, []);
  assert.equal(f.call(T('recipes.list'), {include_archived: true}).recipes[0].status, 'archived');
  refuses(f, () => f.call(T('entries.add'), {date: '2026-11-18', meal: 'breakfast', food_id: OATS, amount: 1, unit: 'serving'}), 'archived_food');
});
