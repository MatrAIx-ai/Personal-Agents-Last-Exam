'use strict';
const { fail, references, legTotals, newYorkInstant } = require('./common.cjs');
const K = require('./catalog.cjs');

const at = v => Date.parse(v);
function validateSeed(ctx, data) {
  references(ctx, data);
  const now = at(ctx.virtual_now);
  const late = v => Number.isFinite(now) && at(v) > now;
  const account = data.account;
  if (!Number.isInteger(account.points_balance) || account.points_balance < 0 || !Number.isInteger(account.evoucher_cents) || account.evoucher_cents < 0) {
    fail('invalid_seed', 'Account balances must be non-negative integers.');
  }
  if (late(account.opened_at)) fail('invalid_seed', 'The account cannot be opened after the current time.');
  const profileIds = new Set();
  for (const t of data.travelers) {
    if (profileIds.has(t.profile_id)) fail('invalid_seed', 'Duplicate traveler profile id.');
    profileIds.add(t.profile_id);
  }
  const bookingIds = new Set(), codes = new Set();
  for (const b of data.bookings) {
    if (bookingIds.has(b.id) || codes.has(b.code)) fail('invalid_seed', 'Duplicate booking id or reservation code.');
    bookingIds.add(b.id); codes.add(b.code);
    if (b.account_id !== data.account_id) fail('invalid_seed', 'Booking belongs to another account.');
    if (b.passengers !== b.adults + b.children || b.passenger_names.length !== b.passengers) fail('invalid_seed', 'Passenger counts and names do not match.');
    const leg = b.legs[0];
    const train = K.getTrain(leg.train_key);
    if (!train || train.train_number !== leg.train_number || train.date !== leg.date) fail('invalid_seed', `Booking ${b.id} references a train that is not in the timetable for its date.`);
    const fare = train.fares.find(f => f.id === leg.fare_id);
    if (!fare || fare.policy !== leg.policy || fare.points !== K.pointsForCents(leg.price_cents)) fail('invalid_seed', `Booking ${b.id} references a fare the train does not offer.`);
    if (fare.price_cents !== leg.price_cents && !(data.fare_changes || []).some(x => x.train_key === leg.train_key && x.fare_id === leg.fare_id && x.price_cents === leg.price_cents)) {
      fail('invalid_seed', `Booking ${b.id} price is not the timetable fare.`);
    }
    const t = legTotals(leg, b.adults, b.children);
    if (t.leg_total_cents !== leg.leg_total_cents || t.leg_points !== leg.leg_points || b.total_cents !== leg.leg_total_cents) fail('invalid_seed', 'Stored totals do not match the fare and passenger counts.');
    if (b.payment_method === 'points' ? b.points_used !== leg.leg_points : b.points_used !== 0) fail('invalid_seed', 'Points used do not match the payment method.');
    if (b.payment_method === 'evoucher' ? b.evoucher_used_cents !== b.total_cents : b.evoucher_used_cents !== 0) fail('invalid_seed', 'eVoucher used does not match the payment method.');
    if (b.from_label !== K.label(b.from_code) || b.to_label !== K.label(b.to_code)) fail('invalid_seed', 'Booking station labels do not match the station catalog.');
    if (b.status === 'cancelled' && (!b.cancelled_at || !b.refund)) fail('invalid_seed', 'Cancelled bookings must record when and what was refunded.');
    if (b.status !== 'cancelled' && (b.cancelled_at !== null || b.refund !== null)) fail('invalid_seed', 'Only cancelled bookings carry a cancellation and refund.');
    if (b.status === 'completed' && Number.isFinite(now) && newYorkInstant(leg.date, train.depart_min) > now) fail('invalid_seed', 'A completed trip must have departed before the current time.');
    if (late(b.created_at) || (b.cancelled_at && late(b.cancelled_at)) || b.changes.some(x => late(x.at))) fail('invalid_seed', 'Booking records cannot be after the current time.');
  }
  const ledgerIds = new Set(), sums = { points: 0, evoucher: 0 };
  for (const e of data.ledger) {
    if (ledgerIds.has(e.id)) fail('invalid_seed', 'Duplicate ledger entry id.');
    ledgerIds.add(e.id);
    if (e.account_id !== data.account_id) fail('invalid_seed', 'Ledger entry belongs to another account.');
    if (e.booking_code !== null && !codes.has(e.booking_code)) fail('invalid_seed', 'Ledger entry references an unknown reservation.');
    if (late(e.created_at)) fail('invalid_seed', 'Ledger entries cannot be after the current time.');
    sums[e.kind] += e.delta;
    if (e.balance_after !== sums[e.kind] || sums[e.kind] < 0) fail('invalid_seed', 'Ledger running balance is inconsistent.');
  }
  if (sums.points !== account.points_balance || sums.evoucher !== account.evoucher_cents) fail('invalid_seed', 'The ledger does not sum to the account balances.');
}

// The timetable and fares are reference data in dataset/, not seed state:
// records() counts only task-owned records (bookings and ledger entries).
function records(data) { return [...data.bookings, ...data.ledger]; }
function objects(data) { return data.bookings.map(b => b.id); }
function referencesHook() { return []; }
function assetReferences() { return []; }

module.exports = { validateSeed, records, objects, references: referencesHook, assetReferences };
