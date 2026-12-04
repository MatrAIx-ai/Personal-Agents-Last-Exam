'use strict';
const { fail, copy, references } = require('./domain-utils.cjs');
const { log } = require('./diagnostics.cjs');
const APP = require('../app.json').app_id;

function findReservation(data, code) {
  const reservation = data.reservations.find(r => r.code === code);
  if (!reservation) fail('not_found', 'Reservation not found.');
  return reservation;
}

function nextRecordId(data, collection, prefix) {
  const ids = new Set(data[collection].map(r => r.id));
  let n = data[collection].length + 1;
  while (ids.has(prefix + '-' + n)) n++;
  return prefix + '-' + n;
}

// Confirmation codes keep the real Hertz shape (one letter + 9 digits)
// and are seeded from the run clock plus the reservation count,
// replacing the standalone mirror's Math.random() seed (clock
// discipline: handlers only ever read ctx.virtual_now).
function makeCode(seed) {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let n = (seed * 2654435761) % 2147483647;
  const step = () => { n = (n * 48271) % 2147483647; return n; };
  let code = letters[step() % letters.length];
  for (let i = 0; i < 9; i++) code += String(step() % 10);
  return code;
}

function makeUniqueCode(ctx, data) {
  const base = Date.parse(ctx.virtual_now) + data.reservations.length;
  let code = makeCode(base);
  for (let bump = 7; data.reservations.some(r => r.code === code); bump += 7) code = makeCode(base + bump);
  return code;
}

function addLedger(ctx, data, kind, pointsDelta, description, reservationCode) {
  const entry = {
    id: nextRecordId(data, 'ledger', 'ledger'),
    account_id: data.account_id,
    kind, points_delta: pointsDelta,
    description, reservation_code: reservationCode ?? null,
    created_at: ctx.virtual_now,
  };
  data.ledger.push(entry);
  return entry;
}

// Simulated card validation, ported from the verified mirror: 12-19
// digit number after stripping non-digits. No real charge is ever made.
function validateCard(args) {
  const digits = (args.card_number || '').replace(/\D/g, '');
  if (digits.length < 12 || digits.length > 19) {
    fail('invalid_arguments', 'Please enter a valid card number.');
  }
  return digits.slice(-4);
}

module.exports = { APP, fail, copy, references, log, findReservation, nextRecordId, makeUniqueCode, addLedger, validateCard };
