'use strict';
// Exact unit conversion to grams. Mass units are always valid; any other unit must be a portion label
// of the pinned food version. There is no guessed density: an unknown unit is `no_conversion`.
const {fail} = require('./common.cjs');

const MASS = Object.freeze({g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237});
const MAX_AMOUNT = 10000;

function checkAmount(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    fail('invalid_amount', 'The amount must be greater than 0 and at most ' + MAX_AMOUNT + '.');
  }
}
// grams for `amount` of `unit` of a resolved food version ({portions:[{label, grams}]}).
function toGrams(version, amount, unit) {
  checkAmount(amount);
  if (Object.hasOwn(MASS, unit)) return amount * MASS[unit];
  const portion = version.portions.find(p => p.label === unit);
  if (!portion) fail('no_conversion', 'This food version has no such unit; use g, kg, oz, lb or one of its portions.');
  return amount * portion.grams;
}
const unitsFor = version => [...Object.keys(MASS), ...version.portions.map(p => p.label)];
const isMassUnit = unit => Object.hasOwn(MASS, unit);

module.exports = {MASS, MAX_AMOUNT, checkAmount, toGrams, unitsFor, isMassUnit};
