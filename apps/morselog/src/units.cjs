'use strict';
// Exact unit conversion to grams. Mass units are always valid; any other unit must be a portion label
// of the pinned food version. There is no guessed density: an unknown unit is `no_conversion`. A food stored per serving
// (`per: 'serving'`: a restaurant publishes its nutrition but no weight) has no weight at all and is measured in servings only.
const {fail} = require('./common.cjs');

const MASS = Object.freeze({g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237});
const MAX_AMOUNT = 10000;

function checkAmount(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    fail('invalid_amount', 'The amount must be greater than 0 and at most ' + MAX_AMOUNT + '.');
  }
}
// grams for `amount` of `unit` of a resolved food version ({per, portions:[{label, grams}]}), or null when it has no weight.
function toGrams(version, amount, unit) {
  checkAmount(amount);
  const weighed = hasWeight(version);
  if (!weighed && Object.hasOwn(MASS, unit)) fail('no_conversion', 'The restaurant publishes no weight for this food. Log it in servings.');
  if (Object.hasOwn(MASS, unit)) return amount * MASS[unit];
  const portion = version.portions.find(p => p.label === unit);
  if (!portion && !weighed) fail('no_conversion', 'This food can only be logged in servings, because the restaurant publishes no weight for it.');
  if (!portion) fail('no_conversion', 'This food cannot be measured in that unit. Use g, kg, oz, lb or one of its servings.');
  return weighed ? amount * portion.grams : null;
}
const hasWeight = version => version.per !== 'serving';
// {grams, factor} of an amount. `factor` is how many times it holds the food's stored nutrient values (per 100 g, or per
// serving when the food has no weight). Every sum of nutrients is factor times value, so a missing weight never needs a
// stand-in.
function measure(version, amount, unit) {
  const grams = toGrams(version, amount, unit);
  return {grams, factor: grams === null ? amount : grams / 100};
}
const unitsFor = version => [...(hasWeight(version) ? Object.keys(MASS) : []), ...version.portions.map(p => p.label)];
const isMassUnit = unit => Object.hasOwn(MASS, unit);

module.exports = {MASS, MAX_AMOUNT, checkAmount, hasWeight, toGrams, measure, unitsFor, isMassUnit};
