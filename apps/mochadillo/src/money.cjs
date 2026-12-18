'use strict';
// Integer-cent arithmetic shared by the App, validateSeed and the generator (DESIGN.md section 2).
const CENTS_PER_POINT = 50;
// Per-line tax, half up: rate in basis points (810 = 8.10%).
const taxHalfUp = (cents, bp) => Math.floor((cents * bp + 5000) / 10000);
// 2 points per $1 of paid pre-tax amount, whole points.
const pointsFor = paidCents => Math.floor(Math.max(0, paidCents) / CENTS_PER_POINT);
const percentOf = (cents, percent) => Math.floor((cents * percent + 50) / 100);
function usd(cents) {
  const sign = cents < 0 ? '-' : '', a = Math.abs(cents);
  return sign + '$' + String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + String(a % 100).padStart(2, '0');
}
module.exports = {CENTS_PER_POINT, taxHalfUp, pointsFor, percentOf, usd};
