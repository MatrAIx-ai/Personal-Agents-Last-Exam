'use strict';
// The nutrient registry (data/nutrients.json) and day/recipe totals with missing-value counts.
const data = require('./data.cjs');
const {round} = require('./common.cjs');

const registry = () => data.get().registry;
const isNutrient = id => data.get().nutrient.has(id);
const info = id => data.get().nutrient.get(id);

// Net carbs are not in the registry: they are worked out from carbs and what the person leaves out of them (settings; a state
// from before this choice leaves out the usual two). With a food that does not report its fiber they can be too high.
const NET_CARBS = {id: 'net_carbs', name: 'Net Carbs', unit: 'g', group: 'carbohydrates'};
const netWithout = settings => settings.net_carbs_without ?? ['fiber', 'sugar_alcohol'];
// `get` reads an amount by nutrient id.
function netCarbs(get, settings) {
  const carbs = get('carbs') ?? null;
  return carbs === null ? null : Math.max(0, netWithout(settings).reduce((left, id) => left - (get(id) ?? 0), carbs));
}
const describe = id => (id === NET_CARBS.id ? NET_CARBS : info(id));

// Totals the catalog adds up from their parts (tools/build-catalog.cjs).
const TOTALS = {omega_3: ['ala', 'epa', 'dha'], omega_6: ['la', 'aa']};

// The stored values of a food in the order of the registry, NaN where its source reports none. A year of a diary adds up half
// a million of them, and a row of numbers is read several times faster than names are looked up. Stored values never change.
const rows = new WeakMap();
function rowOf(values) {
  let row = rows.get(values);
  if (!row) rows.set(values, row = Float64Array.from(registry(), n => values[n.id] ?? NaN));
  return row;
}

// items: [{factor, food}]: a resolved food version and how many times its stored values are eaten (units.measure).
// A missing value is never treated as zero: it is left out of the sum and counted. `missing` is the number of foods that do
// not report the nutrient, or report it only in part, so a sum with any is a lower bound; `gaps` is how many foods' worth
// that is: a recipe reports what its ingredients do, and lacks the share of them that do not (`gaps`, src/foods.cjs). `lacking` is the
// share of the energy, 0 to 1, that comes from foods or ingredients without the value; an id is left out where that is nothing. A nutrient no item reports is null (unless there are no items at all, which is a true 0).
function sums(items) {
  const nutrients = {}, missing = {}, gaps = {}, lacking = {}, list = registry(), sum = new Float64Array(list.length), reported = new Uint32Array(list.length), without = new Float64Array(list.length);
  let energy = 0;
  for (const {factor, food} of items) {
    const row = rowOf(food.nutrients), kcal = factor * (food.nutrients.energy ?? 0);
    energy += kcal;
    for (let k = 0; k < row.length; k++) { const value = row[k]; if (value === value) { sum[k] += factor * value; reported[k]++; } else without[k] += kcal; }      // NaN is not itself
  }
  const recipes = items.filter(x => x.food.gaps).map(x => ({own: x.food.gaps, share: x.food.lacking, kcal: x.factor * (x.food.nutrients.energy ?? 0)}));
  list.forEach(({id}, k) => {
    nutrients[id] = reported[k] || !items.length ? sum[k] : null;
    missing[id] = gaps[id] = items.length - reported[k];
    for (const {own, share, kcal} of recipes) if (own[id]) { missing[id]++; gaps[id] += own[id]; without[k] += kcal * (share[id] ?? 0); }      // a recipe holds a gap only for what it reports in part
    if (without[k] > 0 && energy > 0) lacking[id] = round(Math.min(1, without[k] / energy));
  });
  // A food gives these totals only when it reports every named part. Another food may report some of the parts, so the
  // sum over the foods that give the total can be less than the parts add up to. The parts are the better lower bound.
  for (const [id, parts] of Object.entries(TOTALS)) {
    if (!missing[id] || nutrients[id] === null) continue;
    nutrients[id] = Math.max(nutrients[id], parts.reduce((sum, part) => sum + (nutrients[part] ?? 0), 0));
  }
  return {nutrients, missing, gaps, lacking};
}
function totals(items) {
  const all = sums(items);
  for (const id in all.nutrients) all.nutrients[id] = round(all.nutrients[id]);
  return all;
}
// One nutrient, or the net carbs, of totals: {value, missing, gap, lacking}. Net carbs are no lower bound: a missing fiber makes
// them too high.
function amountOf({nutrients, missing, gaps, lacking}, id, settings) {
  if (id !== NET_CARBS.id) return {value: nutrients[id], missing: missing[id], gap: gaps[id], lacking: lacking[id] ?? 0};
  const value = netCarbs(x => nutrients[x], settings);
  return {value: value === null ? null : round(value), missing: netWithout(settings).includes('fiber') ? Math.max(missing.carbs, missing.fiber) : missing.carbs, gap: gaps.carbs, lacking: 0};
}
// Whether too little reports a nutrient to say that a day stays below a limit: more than half of its foods.
const mostlyMissing = (gap, entries) => gap * 2 > entries + 1e-9;
// From this share of the energy on, a sum is shown as a lower bound; the pages use the same number (gui/src/nutrition.js).
const NOTABLE = 0.1;

module.exports = {registry, isNutrient, info, describe, NET_CARBS, netWithout, netCarbs, amountOf, sums, totals, mostlyMissing, NOTABLE};
