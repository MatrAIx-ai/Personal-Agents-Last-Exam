'use strict';
// The seed counts of tools/coverage.cjs: which source each food of an entry or an ingredient comes from.
const test = require('node:test');
const assert = require('node:assert/strict');
const packageData = require('../../src/data.cjs');
const {countSeed} = require('../../tools/coverage.cjs');

const minimal = () => structuredClone(require('../../fixtures/minimal.json'));

test('coverage: a restaurant food (rst-) counts as a catalog food of its own release, never as a recipe', () => {
  const {foods} = packageData.get(), id = 'rst-coverage-test', seed = minimal(), before = countSeed(seed), release = foods.get('fdc-173944').release;
  assert.ok(!foods.has(id));
  foods.set(id, {id, release});             // a stand-in: only its id and release are read
  try {
    seed.entries[0] = {...seed.entries[0], food: {id, version: 1}};
    seed.recipes[0].versions[0].ingredients.push({food: {id, version: 1}, amount: 1, unit: 'g'});
    const after = countSeed(seed), was = minimal().entries[0].food.id, from = foods.has(was) ? foods.get(was).release : was.startsWith('cf-') ? 'custom-food' : 'recipe';
    const refs = {...before.entries.food_refs, [from]: before.entries.food_refs[from] - 1};
    refs[release] = (refs[release] || 0) + 1;
    assert.deepEqual(Object.fromEntries(Object.entries(after.entries.food_refs).sort()), Object.fromEntries(Object.entries(refs).filter(([, n]) => n).sort()));
    assert.equal(after.recipes.ingredient_refs[release] || 0, (before.recipes.ingredient_refs[release] || 0) + 1);
    assert.equal(after.recipes.distinct_catalog_ingredients, before.recipes.distinct_catalog_ingredients + 1);
  } finally { foods.delete(id); }
});

test('coverage: an id that is no food stops the count instead of passing as a recipe', () => {
  const seed = minimal();
  seed.entries[0] = {...seed.entries[0], food: {id: 'rst-not-in-the-catalog', version: 1}};
  assert.throws(() => countSeed(seed), /Not a catalog food/);
});
