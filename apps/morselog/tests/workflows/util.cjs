'use strict';
// Shared helpers for the business tests.
const assert = require('node:assert/strict');
const {fixture} = require('../harness.cjs');
const packageData = require('../../src/data.cjs');

const T = name => 'morselog.' + name;
const DAY = '2026-11-16';

// Asserts that fn fails with the coded error and leaves the account unchanged.
function refuses(f, fn, code) {
  const before = f.data;
  assert.throws(fn, e => {
    assert.equal(e.code, code, 'expected ' + code + ', got ' + e.code + ': ' + e.message);
    return true;
  });
  assert.deepEqual(f.data, before, 'a refused call leaves data unchanged');
}
// Asserts that the harness input-schema check refuses the call (Core answers invalid_arguments).
function schemaRefuses(f, name, args) {
  const before = f.data;
  assert.throws(() => f.call(name, args), /Input schema/);
  assert.deepEqual(f.data, before);
}

const catalog = () => packageData.get();
// The first catalog food matching a predicate (tests stay valid if the catalog is rebuilt).
function food(predicate, label = 'a catalog food') {
  const found = catalog().foodList.find(predicate);
  assert.ok(found, 'The catalog has ' + label);
  return found;
}
const per100 = (foodId, nutrient) => catalog().foods.get(foodId).nutrients[nutrient];
const close = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), a + ' ≈ ' + b);
const entriesOf = diary => Object.values(diary.meals).flat();

module.exports = {fixture, T, DAY, refuses, schemaRefuses, catalog, food, per100, close, entriesOf};
