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

// Confirmation codes are seeded from the run clock plus the booking
// count, replacing the standalone Space's Math.random() seed (clock
// discipline: handlers only ever read ctx.virtual_now).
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

function addLedger(ctx, data, kind, milesDelta, ecreditDeltaCents, description, bookingCode) {
  const entry = {
    id: nextRecordId(data, 'ledger', 'ledger'),
    account_id: data.account_id,
    kind, miles_delta: milesDelta, ecredit_delta_cents: ecreditDeltaCents,
    description, booking_code: bookingCode ?? null,
    created_at: ctx.virtual_now,
  };
  data.ledger.push(entry);
  return entry;
}

// Simulated card validation, ported from the verified Space: 12-19 digit
// number, 3-4 digit security code, MM/YY expiry with a real month. No
// real charge is ever made.
function validateCard(args) {
  const digits = (args.card_number || '').replace(/[\s-]/g, '');
  if (!/^\d{12,19}$/.test(digits)) fail('invalid_arguments', 'Card number looks invalid. Check the number and try again.');
  if (!/^\d{3,4}$/.test(args.card_cvv || '')) fail('invalid_arguments', 'Security code looks invalid.');
  const m = (args.card_expiry || '').match(/^(\d{2})\/(\d{2})$/);
  if (!m) fail('invalid_arguments', 'Card expiration must be MM/YY.');
  const mm = Number(m[1]);
  if (mm < 1 || mm > 12) fail('invalid_arguments', 'Card expiration month is invalid.');
  return digits.slice(-4);
}
function hasCard(args) {
  return Boolean((args.card_number || '').trim() || (args.card_expiry || '').trim() || (args.card_cvv || '').trim() || (args.card_name || '').trim());
}

module.exports = { APP, fail, copy, references, log, findBooking, nextRecordId, makeUniqueCode, addLedger, validateCard, hasCard };
