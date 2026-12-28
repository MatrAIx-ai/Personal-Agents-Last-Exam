'use strict';
const { fail, copy, references } = require('./domain-utils.cjs');
const { log } = require('./diagnostics.cjs');
const APP = 'heronwing';

// America/New_York wall time to an instant (both airports, ATL and JFK, are on
// Eastern time). US rule since 2007: daylight time from the second Sunday of
// March 2:00 to the first Sunday of November 2:00.
function nthSunday(year, month, n) {
  const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return 1 + ((7 - first) % 7) + 7 * (n - 1);
}
function newYorkOffsetHours(date, minutes) {
  const [y, m, d] = date.split('-').map(Number);
  const start = nthSunday(y, 2, 2), end = nthSunday(y, 10, 1);
  const afterStart = m - 1 > 2 || (m - 1 === 2 && (d > start || (d === start && minutes >= 120)));
  const beforeEnd = m - 1 < 10 || (m - 1 === 10 && (d < end || (d === end && minutes < 120)));
  return afterStart && beforeEnd ? -4 : -5;
}
const hhmm = text => { const [h, m] = text.split(':').map(Number); return h * 60 + m; };
function newYorkInstant(date, local) {
  const minutes = typeof local === 'number' ? local : hhmm(local);
  return Date.parse(date + 'T00:00:00Z') + (minutes - newYorkOffsetHours(date, minutes) * 60) * 60000;
}
function newYorkIso(date, local) {
  const minutes = typeof local === 'number' ? local : hhmm(local);
  const off = newYorkOffsetHours(date, minutes);
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0'), mm = String(minutes % 60).padStart(2, '0');
  return `${date}T${hh}:${mm}:00-0${-off}:00`;
}

function findBooking(data, bookingId) {
  const booking = data.bookings.find(b => b.id === bookingId);
  if (!booking) fail('not_found', 'Reservation not found.');
  return booking;
}

function nextRecordId(data, collection, prefix) {
  const ids = new Set(data[collection].map(r => r.id));
  let n = data[collection].length + 1;
  while (ids.has(prefix + '-' + n)) n++;
  return prefix + '-' + n;
}

// Confirmation codes come from the run clock plus the booking count (handlers
// only ever read ctx.virtual_now).
function makeCode(seed) {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let n = seed * 2654435761 % 2147483647;
  let code = '';
  for (let i = 0; i < 6; i++) { n = (n * 48271) % 2147483647; code += alphabet[n % alphabet.length]; }
  return code;
}
function makeUniqueCode(ctx, data) {
  const base = Date.parse(ctx.virtual_now) / 1000 + data.bookings.length;
  let code = makeCode(base);
  for (let bump = 7; data.bookings.some(b => b.code === code); bump += 7) code = makeCode(base + bump);
  return code;
}

// One wallet ledger: every miles and travel credit movement, card charge and
// card refund. Balances change only here, so the ledger always reconciles.
function addLedger(ctx, data, kind, { miles = 0, credit = 0, card = 0 }, description, bookingCode) {
  if (!miles && !credit && !card) return null;
  data.account.miles_balance += miles;
  data.account.travel_credit_cents += credit;
  const entry = {
    id: nextRecordId(data, 'ledger', 'ledger'), account_id: data.account_id, kind,
    miles_change: miles, travel_credit_change_cents: credit, card_cents: card,
    miles_balance_after: data.account.miles_balance, travel_credit_balance_after: data.account.travel_credit_cents,
    description, booking_code: bookingCode ?? null, created_at: ctx.virtual_now,
  };
  data.ledger.push(entry);
  return entry;
}

// Simulated card check: 12 to 19 digits, 3 or 4 digit security code, MM/YY
// expiry with a real month. No real charge is ever made.
function validateCard(args) {
  const digits = (args.card_number || '').replace(/[\s-]/g, '');
  if (!/^\d{12,19}$/.test(digits)) fail('invalid_card', 'Card number looks invalid. Check the number and try again.');
  if (!/^\d{3,4}$/.test(args.card_cvv || '')) fail('invalid_card', 'Security code looks invalid.');
  const m = (args.card_expiry || '').match(/^(\d{2})\/(\d{2})$/);
  if (!m) fail('invalid_card', 'Card expiration must be MM/YY.');
  const mm = Number(m[1]);
  if (mm < 1 || mm > 12) fail('invalid_card', 'Card expiration month is invalid.');
  return digits.slice(-4);
}
function hasCard(args) {
  return Boolean((args.card_number || '').trim() || (args.card_expiry || '').trim() || (args.card_cvv || '').trim());
}
const dollars = cents => '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const miles = n => n.toLocaleString('en-US');

module.exports = {
  APP, fail, copy, references, log, findBooking, nextRecordId, makeUniqueCode, addLedger, validateCard, hasCard,
  newYorkInstant, newYorkIso, hhmm, dollars, miles,
};
