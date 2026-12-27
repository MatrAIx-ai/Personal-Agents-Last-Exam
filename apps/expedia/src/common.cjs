'use strict';
const { fail, copy, references } = require('./domain-utils.cjs');
const { log } = require('./diagnostics.cjs');
const APP = require('../app.json').app_id;

function findBooking(data, bookingId) {
  const booking = data.bookings.find(b => b.id === bookingId);
  if (!booking) fail('not_found', 'Itinerary not found');
  return booking;
}

function nextRecordId(data, collection, prefix) {
  const ids = new Set(data[collection].map(r => r.id));
  let n = data[collection].length + 1;
  while (ids.has(prefix + '-' + n)) n++;
  return prefix + '-' + n;
}

// Itinerary numbers are 13 digits starting with 7, as on expedia.com.
// They are seeded from the run clock plus the booking count, replacing
// the standalone Space's random seed (clock discipline: handlers only
// ever read ctx.virtual_now).
function makeItineraryNumber(ctx, data) {
  const base = Math.floor(Date.parse(ctx.virtual_now) / 1000);
  const taken = new Set(data.bookings.map(b => b.itinerary_number));
  for (let bump = 0; ; bump += 1) {
    const n = (base * 7919 + data.bookings.length * 104729 + bump * 1299709) % 1000000000000;
    const candidate = '7' + String(n).padStart(12, '0');
    if (!taken.has(candidate)) return candidate;
  }
}

function addLedger(ctx, data, kind, amountCents, note, itineraryNumber) {
  const entry = {
    id: nextRecordId(data, 'ledger', 'ledger'),
    account_id: data.account_id,
    kind, amount_cents: amountCents,
    note, itinerary_number: itineraryNumber ?? null,
    created_at: ctx.virtual_now,
  };
  data.ledger.push(entry);
  return entry;
}

// OneKeyCash balance is derived, never stored: it is the sum of the
// signed ledger rows (earn / clawback / adjust), exactly as the verified
// standalone mirror computes it.
function onekeyBalance(data) {
  return data.ledger.reduce((sum, e) => sum + e.amount_cents, 0);
}

// Simulated card validation, ported from the verified Expedia Space:
// 15-16 digit number passing the Luhn check, 3-4 digit security code,
// MM/YY expiry with a real month that is not in the past. No real charge
// is ever made.
function luhnOk(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = digits.charCodeAt(digits.length - 1 - i) - 48;
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}
function validateCard(args, virtualNow) {
  const digits = (args.card_number || '').replace(/[\s-]/g, '');
  if (!/^\d{15,16}$/.test(digits) || !luhnOk(digits)) fail('invalid_arguments', 'Card number looks invalid. Check the number and try again.');
  if (!/^\d{3,4}$/.test(args.card_cvv || '')) fail('invalid_arguments', 'Security code looks invalid.');
  const m = (args.card_expiry || '').match(/^(\d{2})\/(\d{2})$/);
  if (!m) fail('invalid_arguments', 'Card expiration must be MM/YY.');
  const mm = Number(m[1]);
  if (mm < 1 || mm > 12) fail('invalid_arguments', 'Card expiration month is invalid.');
  const now = new Date(virtualNow);
  const expYear = 2000 + Number(m[2]);
  if (expYear < now.getUTCFullYear() || (expYear === now.getUTCFullYear() && mm < now.getUTCMonth() + 1)) {
    fail('invalid_arguments', 'Card expiration is in the past.');
  }
  return digits.slice(-4);
}
function hasCard(args) {
  return Boolean((args.card_number || '').trim() || (args.card_expiry || '').trim() || (args.card_cvv || '').trim() || (args.card_name || '').trim());
}

module.exports = { APP, fail, copy, references, log, findBooking, nextRecordId, makeItineraryNumber, addLedger, onekeyBalance, validateCard, hasCard };
