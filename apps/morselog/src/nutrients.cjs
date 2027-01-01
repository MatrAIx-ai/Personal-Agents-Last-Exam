'use strict';
// The nutrient registry (data/nutrients.json) and day/recipe totals with missing-value counts.
const data = require('./data.cjs');
const {round} = require('./common.cjs');

const registry = () => data.get().registry;
const isNutrient = id => data.get().nutrient.has(id);
const info = id => data.get().nutrient.get(id);

// Totals the catalog adds up from their parts (tools/build-catalog.cjs).
const TOTALS = {omega_3: ['ala', 'epa', 'dha'], omega_6: ['la', 'aa']};

// How much of a food does not report a nutrient, 0 to 1: a recipe reports what its ingredients do, and lacks the share of
// them that do not (`gaps`, src/foods.cjs); any other food reports a nutrient or does not.
const gapOf = (food, id) => (food.nutrients[id] === undefined ? 1 : food.gaps ? food.gaps[id] ?? 0 : 0);

// items: [{factor, food}]: a resolved food version and how many times its stored values are eaten (units.measure).
// A missing value is never treated as zero: it is left out of the sum and counted. `missing` is the number of foods that do
// not report the nutrient, or report it only in part, so a sum with any is a lower bound; `gaps` is how many foods' worth
// that is. A nutrient no item reports is null (unless there are no items at all, which is a true 0).
function sums(items) {
  const nutrients = {}, missing = {}, gaps = {};
  for (const {id} of registry()) {
    let sum = 0, reported = 0, absent = 0, lacking = 0;
    for (const {factor, food} of items) {
      const value = food.nutrients[id], gap = gapOf(food, id);
      if (value !== undefined) { sum += factor * value; reported++; }
      if (gap) { absent++; lacking += gap; }
    }
    nutrients[id] = reported || !items.length ? sum : null;
    missing[id] = absent;
    gaps[id] = lacking;
  }
  // A food gives these totals only when it reports every named part. Another food may report some of the parts, so the
  // sum over the foods that give the total can be less than the parts add up to. The parts are the better lower bound.
  for (const [id, parts] of Object.entries(TOTALS)) {
    if (!missing[id] || nutrients[id] === null) continue;
    nutrients[id] = Math.max(nutrients[id], parts.reduce((sum, part) => sum + (nutrients[part] ?? 0), 0));
  }
  return {nutrients, missing, gaps};
}
function totals(items) {
  const {nutrients, ...rest} = sums(items);
  return {nutrients: Object.fromEntries(Object.entries(nutrients).map(([id, v]) => [id, v === null ? null : round(v)])), ...rest};
}
// Whether too little reports a nutrient to say that a day stays below a limit: more than half of its foods.
const mostlyMissing = (gap, entries) => gap * 2 > entries + 1e-9;

module.exports = {registry, isNutrient, info, gapOf, sums, totals, mostlyMissing};
