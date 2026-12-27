'use strict';
// Integer-cent arithmetic shared by the App, validateSeed and the generator. No float is ever stored or summed.
function int(value, what) {
  if (!Number.isSafeInteger(value)) throw new Error(what + ' must be an integer, got ' + value);
  return value;
}
// n / d rounded half up (toward +infinity on a tie), exactly, for any integer n and positive integer d.
function halfUp(n, d) {
  int(n, 'Numerator'); int(d, 'Denominator');
  if (d <= 0) throw new Error('Denominator must be positive, got ' + d);
  return Math.floor((2 * n + d) / (2 * d));
}
// Proration [§2 terms]: price x days left / days in cycle, half up to the cent.
function prorate(cents, left, days) {
  int(cents, 'Cents'); int(left, 'Days left'); int(days, 'Days in cycle');
  if (cents < 0) throw new Error('Proration needs non-negative cents, got ' + cents);
  if (days <= 0 || left < 0 || left > days) throw new Error('Invalid proration ' + left + '/' + days);
  return halfUp(cents * left, days);
}
const sum = list => list.reduce((s, c) => s + int(c, 'Cents'), 0);
// The monthly total is summed first and rounded once: prorateTotal([3599, 1499, 1499], 18, 28) is 4241, not 4242.
const prorateTotal = (amounts, left, days) => prorate(sum(amounts), left, days);
function format(cents) {
  int(cents, 'Cents');
  const sign = cents < 0 ? '-' : '', a = Math.abs(cents);
  return sign + '$' + String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + String(a % 100).padStart(2, '0');
}
// Change between two index values (integers, e.g. thousandths) in tenths of a percent, half up: 159907 -> 169758 is 62.
const changeTenthsPct = (from, to) => halfUp((int(to, 'Index value') - int(from, 'Index value')) * 1000, from);
function formatTenthsPct(tenths) {
  int(tenths, 'Tenths');
  const a = Math.abs(tenths);
  return (tenths < 0 ? '-' : '') + Math.floor(a / 10) + '.' + (a % 10) + '%';
}
module.exports = {halfUp, prorate, sum, prorateTotal, format, changeTenthsPct, formatTenthsPct};
