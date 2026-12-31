'use strict';
const { fail, copy, references } = require('./domain-utils.cjs');
const { log } = require('./diagnostics.cjs');
const APP = 'roadmere';

function findReservation(data, code) {
  const reservation = data.reservations.find(r => r.code === String(code).trim().toUpperCase());
  if (!reservation) fail('not_found', 'Reservation not found. Check the confirmation code.');
  return reservation;
}

function nextRecordId(data, collection, prefix) {
  const ids = new Set(data[collection].map(r => r.id));
  let n = data[collection].length + 1;
  while (ids.has(prefix + '-' + n)) n++;
  return prefix + '-' + n;
}

// Confirmation codes keep the reference site's shape (one letter and 9 digits)
// and come from the run clock plus the reservation count (handlers only ever
// read ctx.virtual_now).
function makeCode(seed) {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let n = seed % 2147483647;
  if (n <= 0) n += 2147483646;
  const step = () => { n = (n * 48271) % 2147483647; return n; };
  let code = letters[step() % letters.length];
  for (let i = 0; i < 9; i++) code += String(step() % 10);
  return code;
}
function makeUniqueCode(ctx, data) {
  const base = Math.floor(Date.parse(ctx.virtual_now) / 1000) + data.reservations.length * 7919;
  let code = makeCode(base);
  for (let bump = 7; data.reservations.some(r => r.code === code); bump += 7) code = makeCode(base + bump);
  return code;
}

// Points ledger: every Roadmere Rewards movement. The balance changes only here,
// so the ledger always sums to the balance.
function addLedger(ctx, data, kind, points, description, reservationCode) {
  if (!points && kind !== 'opening_balance') return null;
  data.account.points_balance += points;
  const entry = {
    id: nextRecordId(data, 'ledger', 'ledger'), account_id: data.account_id, kind, points_delta: points,
    balance_after: data.account.points_balance, description, reservation_code: reservationCode ?? null, created_at: ctx.virtual_now,
  };
  data.ledger.push(entry);
  return entry;
}

// Simulated card check: 12 to 19 digits, 3 or 4 digit security code, MM/YY
// expiry with a real month that has not ended at the run's current time (a card
// is good through the last day of its expiration month, New York time). No real
// charge is ever made.
function validateCard(args, now) {
  const digits = (args.card_number || '').replace(/[\s-]/g, '');
  if (!/^\d{12,19}$/.test(digits)) fail('invalid_card', 'Card number looks invalid. Check the number and try again.');
  if (!/^\d{3,4}$/.test(args.card_cvv || '')) fail('invalid_card', 'Security code looks invalid.');
  const m = (args.card_expiry || '').match(/^(\d{2})\/(\d{2})$/);
  if (!m) fail('invalid_card', 'Card expiration must be MM/YY.');
  const mm = Number(m[1]);
  if (mm < 1 || mm > 12) fail('invalid_card', 'Card expiration month is invalid.');
  if (now) {
    const ny = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit' }).format(new Date(now));
    const current = Number(ny.slice(0, 4)) * 12 + Number(ny.slice(5, 7));
    if ((2000 + Number(m[2])) * 12 + mm < current) fail('invalid_card', `The card expired at the end of ${m[1]}/${m[2]}. Use a card that has not expired.`);
  }
  return digits.slice(-4);
}
const dollars = cents => (cents < 0 ? '-' : '') + '$' + (Math.abs(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

module.exports = { APP, fail, copy, references, log, findReservation, nextRecordId, makeUniqueCode, addLedger, validateCard, dollars };
