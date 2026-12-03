'use strict';
const { fail, references } = require('./common.cjs');
const { quoteStay, ratePolicy } = require('./catalog.cjs');

function validateSeed(ctx, data) {
  references(ctx, data);
  const account = data.account;
  if (!account || typeof account.name !== 'string' || !account.name ||
      typeof account.member_number !== 'string' || !account.member_number) {
    fail('invalid_seed', 'Account name and member number are required.');
  }
  const bookingIds = new Set(), itineraries = new Set();
  for (const b of data.bookings) {
    if (bookingIds.has(b.id) || itineraries.has(b.itinerary_number)) fail('invalid_seed', 'Duplicate booking id or itinerary number.');
    bookingIds.add(b.id); itineraries.add(b.itinerary_number);
    if (b.account_id !== data.account_id) fail('invalid_seed', 'Booking belongs to another account.');
    if (!ratePolicy(b.policy)) fail('invalid_seed', 'Booking carries an unknown rate policy.');
    // Totals are recomputed from the snapshot through the same
    // composeStay entry point the tools use; a tampered booking fails.
    const quote = quoteStay(b.property_id, b.room_name, b.policy, b.check_in, b.check_out, b.rooms, b.children);
    if (!quote) fail('invalid_seed', 'Booking stay cannot be re-quoted from the snapshot.');
    if (b.nights.length !== quote.nights.length ||
        b.nights.some((n, i) => n.date !== quote.nights[i].date || n.rate_cents !== quote.nights[i].rate_cents)) {
      fail('invalid_seed', 'Booking nightly rates do not match the snapshot.');
    }
    if (b.subtotal_cents !== quote.subtotal_cents || b.child_fee_cents !== quote.child_fee_cents ||
        b.taxes_cents !== quote.taxes_cents || b.total_cents !== quote.total_cents ||
        b.first_night_total_cents !== quote.first_night_total_cents ||
        b.onekey_earned_cents !== quote.onekey_earned_cents) {
      fail('invalid_seed', 'Booking totals do not match its stay.');
    }
    if (b.free_cancel_before !== quote.free_cancel_before) fail('invalid_seed', 'Booking cancellation deadline does not match the snapshot rate.');
    if (b.status === 'cancelled') {
      if (!b.cancelled_at || !b.refund) fail('invalid_seed', 'Cancelled bookings must record when and what was refunded.');
      if (b.refund.refund_cents + b.refund.fee_cents !== b.total_cents) fail('invalid_seed', 'Stored refund does not add up to the booking total.');
      if (b.refund.onekey_clawback_cents > b.onekey_earned_cents) fail('invalid_seed', 'OneKeyCash clawback exceeds what the booking earned.');
    }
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
    if (entry.itinerary_number !== null && !itineraries.has(entry.itinerary_number)) fail('invalid_seed', 'Ledger entry references an unknown itinerary.');
    if (!Number.isFinite(Date.parse(entry.created_at))) fail('invalid_seed', 'Ledger entry time is invalid.');
  }
}

// The hotel snapshot is reference data shipped in src/data, not seed
// state: records() counts only task-owned business records (bookings +
// ledger), which is what contribution/dataset.json expected_counts
// reports.
function records(data) { return [...data.bookings, ...data.ledger]; }
function objects(data) { return data.bookings.map(b => b.id); }
function referencesHook() { return []; }
// The hero photograph is a package-surface asset (its catalog subjects
// are empty and its access rule is app_surface); no business record owns
// it.
function assetReferences() { return []; }

module.exports = { validateSeed, records, objects, references: referencesHook, assetReferences };
