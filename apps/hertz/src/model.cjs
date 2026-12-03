'use strict';
const { fail, references } = require('./common.cjs');
const {
  locationByCode, classByCode, extraByCode, rateRow,
  parseLocal, billingDays, computeQuote,
} = require('./catalog.cjs');

// Recompute the quote a reservation claims, from its stored inputs, and
// compare every money field. The pricing engine is deterministic over
// the shipped snapshot, so a stored breakdown that disagrees with the
// recomputation is not a state this App could have produced.
function checkBreakdown(r) {
  const pickup = locationByCode(r.pickup_location_code);
  const dropoff = locationByCode(r.dropoff_location_code);
  const carClass = classByCode(r.car_class_code);
  if (!pickup || !dropoff || !carClass) fail('invalid_seed', 'Reservation references an unknown location or car class.');
  const pickupMs = parseLocal(r.pickup_at), returnMs = parseLocal(r.return_at);
  if (pickupMs == null || returnMs == null || returnMs <= pickupMs) fail('invalid_seed', 'Reservation rental window is invalid.');
  for (const e of r.extras) {
    const info = extraByCode(e.code);
    if (!info || e.qty < 1 || e.qty > info.max_qty) fail('invalid_seed', 'Reservation extras are invalid.');
  }
  if (!rateRow(pickup.code, r.pickup_at.slice(0, 10), carClass.code)) {
    fail('invalid_seed', 'Reservation pickup date or class is outside the rate snapshot.');
  }
  const quote = computeQuote({
    pickup, dropoff, pickupMs, returnMs,
    driverAge: r.driver_age, carClass, rateType: r.rate_type, extras: r.extras,
  });
  if (!quote || quote.notOffered) fail('invalid_seed', 'Reservation rate type was not offered for its pickup date and class.');
  const b = r.breakdown;
  const fields = ['days', 'daily_rate_cents', 'base_rate_cents', 'pay_now_discount_cents',
    'base_after_discount_cents', 'extras_total_cents', 'young_driver_fee_cents', 'one_way_fee_cents',
    'subtotal_cents', 'airport_concession_cents', 'customer_facility_cents', 'vehicle_licensing_cents',
    'tax_cents', 'total_cents', 'prepaid_cents', 'due_at_counter_cents', 'deposit_cents', 'points_earned'];
  for (const f of fields) {
    if (b[f] !== quote[f]) fail('invalid_seed', `Reservation breakdown field ${f} does not match the pricing engine.`);
  }
  if (JSON.stringify(b.extras) !== JSON.stringify(quote.extras)) fail('invalid_seed', 'Reservation breakdown extras do not match the pricing engine.');
  if (b.tax_rate !== quote.tax_rate) fail('invalid_seed', 'Reservation breakdown tax rate does not match its pickup location.');
  if (r.total_cents !== b.total_cents || r.prepaid_cents !== b.prepaid_cents || r.points_earned !== b.points_earned) {
    fail('invalid_seed', 'Reservation totals do not match its breakdown.');
  }
  if (billingDays(pickupMs, returnMs) !== b.days) fail('invalid_seed', 'Reservation billing days do not match its rental window.');
}

function validateSeed(ctx, data) {
  references(ctx, data);
  const account = data.account;
  if (!account || !Number.isInteger(account.points_balance) || account.points_balance < 0) {
    fail('invalid_seed', 'Account points balance must be a non-negative integer.');
  }
  const reservationIds = new Set(), codes = new Set();
  for (const r of data.reservations) {
    if (reservationIds.has(r.id) || codes.has(r.code)) fail('invalid_seed', 'Duplicate reservation id or confirmation code.');
    reservationIds.add(r.id); codes.add(r.code);
    if (r.account_id !== data.account_id) fail('invalid_seed', 'Reservation belongs to another account.');
    if (r.driver_age < 20) fail('invalid_seed', 'Driver is below the minimum rental age.');
    const carClass = classByCode(r.car_class_code);
    if (carClass && r.driver_age < carClass.min_age) fail('invalid_seed', 'Driver is below the class minimum age.');
    checkBreakdown(r);
    if (r.status === 'cancelled') {
      if (!r.cancelled_at || !r.refund) fail('invalid_seed', 'Cancelled reservations must record when and what was refunded.');
      if (r.refund.fee_cents + r.refund.refund_cents !== r.prepaid_cents) fail('invalid_seed', 'Stored refund does not add up to the prepaid amount.');
      if (r.refund.points_clawed_back !== r.points_earned) fail('invalid_seed', 'Stored refund must claw back all earned points.');
    }
    if (r.status === 'confirmed' && (r.cancelled_at !== null || r.refund !== null)) {
      fail('invalid_seed', 'Confirmed reservations cannot carry a cancellation or refund.');
    }
    if (!Number.isFinite(Date.parse(r.created_at))) fail('invalid_seed', 'Reservation creation time is invalid.');
  }
  const ledgerIds = new Set();
  for (const entry of data.ledger) {
    if (ledgerIds.has(entry.id)) fail('invalid_seed', 'Duplicate ledger entry id.');
    ledgerIds.add(entry.id);
    if (entry.account_id !== data.account_id) fail('invalid_seed', 'Ledger entry belongs to another account.');
    if (entry.reservation_code !== null && !codes.has(entry.reservation_code)) fail('invalid_seed', 'Ledger entry references an unknown reservation.');
    if (!Number.isFinite(Date.parse(entry.created_at))) fail('invalid_seed', 'Ledger entry time is invalid.');
  }
}

// The rate snapshot is reference data shipped in src/data, not seed
// state: records() counts only task-owned business records
// (reservations + ledger), which is what contribution/dataset.json
// expected_counts reports.
function records(data) { return [...data.reservations, ...data.ledger]; }
function objects(data) { return data.reservations.map(r => r.id); }
function referencesHook() { return []; }
// The UI photographs are package-surface assets (their catalog subjects
// are empty and their access rule is app_surface); no business record
// owns them.
function assetReferences() { return []; }

module.exports = { validateSeed, records, objects, references: referencesHook, assetReferences };
