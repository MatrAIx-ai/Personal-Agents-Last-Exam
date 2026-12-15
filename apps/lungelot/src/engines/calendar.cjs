'use strict';
// Billing calendar. A billing date is the local date whose day is terms.billing_day (clamped to
// the month's last day); a cycle runs from one billing date (inclusive) to the next (exclusive), counted in local dates.
// Every function takes the App data first, because the day and the fee date are agreement terms a task can re-seed.
const zone = require('../zone.cjs');

function terms(data) {
  if (!data || typeof data !== 'object' || !data.agreement || !data.agreement.terms) throw new Error('Engines take the App data first');
  return data.agreement.terms;
}
const holder = data => data.profile.member_id;
const today = nowMs => zone.localDate(zone.parse(nowMs));
const pad = n => String(n).padStart(2, '0');
function billingIn(data, ym) {
  const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7));
  return ym + '-' + pad(Math.min(terms(data).billing_day, zone.lastDayOfMonth(y, m)));
}
const monthShift = (date, n) => zone.addMonths(date.slice(0, 7) + '-01', n).slice(0, 7);
const isBillingDate = (data, value) => { const d = zone.toDate(value); return d === billingIn(data, d.slice(0, 7)); };
function billingDateOnOrAfter(data, value) {
  const d = zone.toDate(value), here = billingIn(data, d.slice(0, 7));
  return here >= d ? here : billingIn(data, monthShift(d, 1));
}
function billingDateOnOrBefore(data, value) {
  const d = zone.toDate(value), here = billingIn(data, d.slice(0, 7));
  return here <= d ? here : billingIn(data, monthShift(d, -1));
}
const nextBillingDate = (data, value) => billingDateOnOrAfter(data, zone.addDays(value, 1));
function cycleOf(data, value) {
  const start = billingDateOnOrBefore(data, value), next = nextBillingDate(data, start);
  return {start, next, days:zone.daysBetween(start, next)};
}
// Billing dates in [from, to).
function billingDates(data, from, to) {
  const out = [], end = zone.toDate(to);
  for (let d = billingDateOnOrAfter(data, from); d < end; d = nextBillingDate(data, d)) out.push(d);
  return out;
}
// The billing date n cycles after a billing date (a freeze's resume_on).
function addCycles(data, start, n) {
  let d = zone.toDate(start);
  for (let i = 0; i < n; i++) d = nextBillingDate(data, d);
  return d;
}
const feeDate = (data, year) => String(year) + '-' + terms(data).annual_fee_date;
// Fee dates in [from, to).
function feeDates(data, from, to) {
  const a = zone.toDate(from), b = zone.toDate(to), out = [];
  for (let y = Number(a.slice(0, 4)); y <= Number(b.slice(0, 4)); y++) { const f = feeDate(data, y); if (f >= a && f < b) out.push(f); }
  return out;
}
const nextFeeDate = (data, value) => { const d = zone.toDate(value), f = feeDate(data, d.slice(0, 4)); return f >= d ? f : feeDate(data, Number(d.slice(0, 4)) + 1); };
const sortUnique = list => [...new Set(list.filter(x => typeof x === 'string'))].sort();
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
module.exports = {terms, holder, today, isBillingDate, billingDateOnOrAfter, billingDateOnOrBefore, nextBillingDate, cycleOf,
  billingDates, addCycles, feeDate, feeDates, nextFeeDate, sortUnique, plural};
