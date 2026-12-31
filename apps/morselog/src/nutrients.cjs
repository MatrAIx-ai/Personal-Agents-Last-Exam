'use strict';
// The nutrient registry (data/nutrients.json) and day/recipe totals with missing-value counts.
const data = require('./data.cjs');
const {round} = require('./common.cjs');

const registry = () => data.get().registry;
const isNutrient = id => data.get().nutrient.has(id);
const info = id => data.get().nutrient.get(id);

// Totals the catalog adds up from their parts (tools/build-catalog.cjs).
const TOTALS = {omega_3: ['ala', 'epa', 'dha'], omega_6: ['la', 'aa']};

// items: [{factor, per100}]: a food's stored values, without the nutrients its source does not report, and how many times
// they are eaten (units.measure).
// A missing value is never treated as zero: it is excluded from the sum and counted in `missing`.
// A nutrient no item reports is null (unless there are no items at all, which is a true 0).
function totals(items) {
  const nutrients = {}, missing = {};
  for (const n of registry()) {
    let sum = 0, reported = 0, absent = 0;
    for (const item of items) {
      const value = item.per100[n.id];
      if (value === undefined) absent++;
      else { sum += item.factor * value; reported++; }
    }
    nutrients[n.id] = reported || !items.length ? round(sum) : null;
    missing[n.id] = absent;
  }
  // A food gives these totals only when it reports every named part. Another food may report some of the parts, so the
  // sum over the foods that give the total can be less than the parts add up to. The parts are the better lower bound.
  for (const [id, parts] of Object.entries(TOTALS)) {
    if (!missing[id] || nutrients[id] === null) continue;
    nutrients[id] = Math.max(nutrients[id], round(parts.reduce((sum, part) => sum + (nutrients[part] ?? 0), 0)));
  }
  return {nutrients, missing};
}

module.exports = {registry, isNutrient, info, totals};
