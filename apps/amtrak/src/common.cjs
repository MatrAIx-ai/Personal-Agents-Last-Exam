'use strict';
const { fail, copy, references } = require('./domain-utils.cjs');
const { log } = require('./diagnostics.cjs');
const APP = require('../app.json').app_id;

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

// Reservation codes are seeded from the run clock plus the booking count,
// replacing the standalone package's Date.now() seed (clock discipline:
// handlers only ever read ctx.virtual_now).
function makeCode(seed) {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let n = seed * 2654435761 % 2147483647;
  let code = '';
  for (let i = 0; i < 6; i++) { n = (n * 48271) % 2147483647; code += alphabet[n % alphabet.length]; }
  return code;
}

function makeUniqueCode(ctx, data) {
  const base = Date.parse(ctx.virtual_now) + data.bookings.length;
  let code = makeCode(base);
  for (let bump = 7; data.bookings.some(b => b.code === code); bump += 7) code = makeCode(base + bump);
  return code;
}

function addLedger(ctx, data, kind, delta, balanceAfter, description, bookingCode) {
  const entry = {
    id: nextRecordId(data, 'ledger', 'ledger'),
    account_id: data.account_id,
    kind, delta, balance_after: balanceAfter,
    description, booking_code: bookingCode ?? null,
    created_at: ctx.virtual_now,
  };
  data.ledger.push(entry);
  return entry;
}

function legTotals(leg, adults, children) {
  const childCents = Math.round(leg.price_cents / 2);
  const childPoints = Math.round(leg.points / 2);
  return {
    leg_total_cents: adults * leg.price_cents + children * childCents,
    leg_points: adults * leg.points + children * childPoints,
  };
}

module.exports = { APP, fail, copy, references, log, findBooking, nextRecordId, makeUniqueCode, addLedger, legTotals };
