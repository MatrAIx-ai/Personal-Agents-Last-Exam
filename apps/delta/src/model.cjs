'use strict';
const { fail, references } = require('./common.cjs');
const { fareProduct, segmentParty, segmentValueCents, milesPriceFor } = require('./catalog.cjs');

function validateSeed(ctx, data) {
  references(ctx, data);
  const account = data.account;
  if (!account || !Number.isInteger(account.miles_balance) || account.miles_balance < 0 ||
      !Number.isInteger(account.ecredit_cents) || account.ecredit_cents < 0) {
    fail('invalid_seed', 'Account balances must be non-negative integers.');
  }
  const bookingIds = new Set(), codes = new Set();
  for (const b of data.bookings) {
    if (bookingIds.has(b.id) || codes.has(b.code)) fail('invalid_seed', 'Duplicate booking id or confirmation code.');
    bookingIds.add(b.id); codes.add(b.code);
    if (b.account_id !== data.account_id) fail('invalid_seed', 'Booking belongs to another account.');
    const party = b.adults + b.children;
    if (b.passengers.length !== party) fail('invalid_seed', 'A passenger record is required for each traveler.');
    const adultCount = b.passengers.filter(p => p.pax_type === 'adult').length;
    const childCount = b.passengers.filter(p => p.pax_type === 'child').length;
    if (adultCount !== b.adults || childCount !== b.children) fail('invalid_seed', 'Passenger types do not match the traveler counts.');
    if (b.trip_type === 'oneway' && b.segments.length !== 1) fail('invalid_seed', 'A one-way booking has exactly one segment.');
    if (b.trip_type === 'roundtrip' && b.segments.length !== 2) fail('invalid_seed', 'A round-trip booking has exactly two segments.');
    let fare = 0, taxes = 0, milesUsed = 0;
    const segIds = new Set();
    for (const s of b.segments) {
      if (segIds.has(s.id)) fail('invalid_seed', 'Duplicate segment id in booking.');
      segIds.add(s.id);
      const prod = fareProduct(s.fare_product_id);
      if (!prod || prod.rule !== s.fare_rule) fail('invalid_seed', 'Segment fare rule does not match its fare product.');
      const p = segmentParty(s, b.adults, b.children);
      fare += p.party_fare_cents; taxes += p.party_taxes_cents;
      milesUsed += milesPriceFor(segmentValueCents(s, b.adults, b.children));
    }
    if (b.fare_cents !== fare || b.taxes_cents !== taxes || b.total_cents !== fare + taxes) {
      fail('invalid_seed', 'Booking totals do not match its segments.');
    }
    if (b.payment_method === 'miles' && b.miles_used !== milesUsed) fail('invalid_seed', 'Miles booking must record the full miles total as used.');
    if (b.payment_method !== 'miles' && b.miles_used !== 0) fail('invalid_seed', 'Only miles bookings record miles used.');
    if (b.payment_method === 'ecredit' && b.ecredit_used_cents !== b.total_cents) fail('invalid_seed', 'eCredit booking must record the full total as eCredit used.');
    if (b.payment_method !== 'ecredit' && b.ecredit_used_cents !== 0) fail('invalid_seed', 'Only eCredit bookings record eCredit used.');
    if (b.payment_method === 'miles' && b.miles_earned !== 0) fail('invalid_seed', 'Award bookings do not earn miles.');
    if (b.status === 'cancelled') {
      if (!b.cancelled_at || !b.refund) fail('invalid_seed', 'Cancelled bookings must record when and what was refunded.');
      if (b.segments.some(s => s.status !== 'cancelled')) fail('invalid_seed', 'Cancelled bookings must cancel every segment.');
      if (b.refund.code !== b.code || b.refund.total_paid_cents !== b.total_cents) fail('invalid_seed', 'Stored refund does not match the booking.');
    }
    if (b.status === 'active' && (b.cancelled_at !== null || b.refund !== null)) {
      fail('invalid_seed', 'Active bookings cannot carry a cancellation or refund.');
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

// The flight snapshot is reference data shipped in src/data, not seed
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
