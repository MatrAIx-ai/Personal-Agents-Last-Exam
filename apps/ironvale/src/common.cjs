'use strict';
const { fail, copy, references } = require('./domain-utils.cjs');
const { log } = require('./diagnostics.cjs');
const APP = 'ironvale';

// America/New_York wall time to an instant. US rule since 2007: daylight time
// from the second Sunday of March 2:00 to the first Sunday of November 2:00.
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
function newYorkInstant(date, minutes) {
  return Date.parse(date + 'T00:00:00Z') + (minutes - newYorkOffsetHours(date, minutes) * 60) * 60000;
}
function newYorkIso(date, minutes) {
  const off = newYorkOffsetHours(date, minutes);
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0'), mm = String(minutes % 60).padStart(2, '0');
  return `${date}T${hh}:${mm}:00-0${-off}:00`;
}

function findBooking(data, bookingId) {
  const booking = data.bookings.find(b => b.id === bookingId);
  if (!booking) fail('not_found', 'Reservation not found');
  return booking;
}

function nextRecordId(data, collection, prefix) {
  const ids = new Set(data[collection].map(r => r.id));
  let n = data[collection].length + 1;
  while (ids.has(prefix + '-' + n)) n++;
  return prefix + '-' + n;
}

// Reservation codes come from the run clock plus the booking count (handlers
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

function balanceOf(data, kind) { return kind === 'points' ? data.account.points_balance : data.account.evoucher_cents; }
function addLedger(ctx, data, kind, movement, delta, description, bookingCode) {
  if (!delta) return null;
  if (kind === 'points') data.account.points_balance += delta; else data.account.evoucher_cents += delta;
  const entry = {
    id: nextRecordId(data, 'ledger', 'ledger'), account_id: data.account_id, kind, movement, delta,
    balance_after: balanceOf(data, kind), description, booking_code: bookingCode ?? null, created_at: ctx.virtual_now,
  };
  data.ledger.push(entry);
  return entry;
}

function legTotals(leg, adults, children) {
  return {
    leg_total_cents: adults * leg.price_cents + children * Math.round(leg.price_cents / 2),
    leg_points: adults * leg.points + children * Math.round(leg.points / 2),
  };
}
const dollars = cents => '$' + (cents / 100).toFixed(2);
const pts = n => n.toLocaleString('en-US');

module.exports = { APP, fail, copy, references, log, findBooking, nextRecordId, makeUniqueCode, addLedger, legTotals, newYorkInstant, newYorkIso, dollars, pts };
