'use strict';
const { fail, references, legTotals } = require('./common.cjs');
const { label } = require('./catalog.cjs');

function validateSeed(ctx, data) {
  references(ctx, data);
  const account = data.account;
  if (!account || !Number.isInteger(account.points_balance) || account.points_balance < 0 ||
      !Number.isInteger(account.evoucher_cents) || account.evoucher_cents < 0) {
    fail('invalid_seed', 'Account balances must be non-negative integers.');
  }
  const bookingIds = new Set(), codes = new Set();
  for (const b of data.bookings) {
    if (bookingIds.has(b.id) || codes.has(b.code)) fail('invalid_seed', 'Duplicate booking id or reservation code.');
    bookingIds.add(b.id); codes.add(b.code);
    if (b.account_id !== data.account_id) fail('invalid_seed', 'Booking belongs to another account.');
    if (b.passengers !== b.adults + b.children) fail('invalid_seed', 'Passenger count does not match adults + children.');
    if (b.passenger_names.length !== b.passengers) fail('invalid_seed', 'A name is required for each passenger.');
    const totalCents = b.legs.reduce((n, l) => n + l.leg_total_cents, 0);
    const totalPoints = b.legs.reduce((n, l) => n + l.leg_points, 0);
    if (b.total_cents !== totalCents) fail('invalid_seed', 'Booking total does not match its legs.');
    if (b.payment_method === 'points' && b.points_used !== totalPoints) fail('invalid_seed', 'Points booking must record the full points total as used.');
    if (b.payment_method !== 'points' && b.points_used !== 0) fail('invalid_seed', 'Only points bookings record points used.');
    if (b.payment_method === 'evoucher' && b.evoucher_used_cents !== b.total_cents) fail('invalid_seed', 'eVoucher booking must record the full total as eVoucher used.');
    if (b.payment_method !== 'evoucher' && b.evoucher_used_cents !== 0) fail('invalid_seed', 'Only eVoucher bookings record eVoucher used.');
    for (const leg of b.legs) {
      const t = legTotals(leg, b.adults, b.children);
      if (t.leg_total_cents !== leg.leg_total_cents || t.leg_points !== leg.leg_points) {
        fail('invalid_seed', 'Stored leg totals do not match the fare and passenger counts.');
      }
    }
    if (b.from_label !== label(b.from_code) || b.to_label !== label(b.legs[b.legs.length - 1].to_code)) {
      fail('invalid_seed', 'Booking station labels do not match the station catalog.');
    }
    if (b.status === 'cancelled' && (!b.cancelled_at || !b.refund)) fail('invalid_seed', 'Cancelled bookings must record when and what was refunded.');
    if (b.status === 'confirmed' && (b.cancelled_at !== null || b.refund !== null)) {
      fail('invalid_seed', 'Confirmed bookings cannot carry a cancellation or refund.');
    }
    if (!Number.isFinite(Date.parse(b.created_at))) fail('invalid_seed', 'Booking creation time is invalid.');
  }
  const ledgerIds = new Set();
  for (const entry of data.ledger) {
    if (ledgerIds.has(entry.id)) fail('invalid_seed', 'Duplicate ledger entry id.');
    ledgerIds.add(entry.id);
    if (entry.account_id !== data.account_id) fail('invalid_seed', 'Ledger entry belongs to another account.');
    if (entry.booking_code !== null && !codes.has(entry.booking_code)) fail('invalid_seed', 'Ledger entry references an unknown reservation.');
    if (!Number.isFinite(Date.parse(entry.created_at))) fail('invalid_seed', 'Ledger entry time is invalid.');
  }
}

// The train snapshot is reference data shipped in src/data, not seed state:
// records() counts only task-owned business records (bookings + ledger),
// which is what contribution/dataset.json expected_counts reports.
function records(data) { return [...data.bookings, ...data.ledger]; }
function objects(data) { return data.bookings.map(b => b.id); }
function referencesHook() { return []; }
// The 8 UI photos are package-surface assets (catalog subjects are empty and
// their access rule is app_surface); no business record owns them.
function assetReferences() { return []; }

module.exports = { validateSeed, records, objects, references: referencesHook, assetReferences };
