'use strict';
const { fail, references } = require('./common.cjs');
const K = require('./catalog.cjs');
const L = require('./live.cjs');

const BREAKDOWN_FIELDS = ['days', 'daily_rate_cents', 'base_rate_cents', 'pay_now_discount_cents', 'base_after_discount_cents',
  'extras_total_cents', 'young_driver_fee_cents', 'one_way_fee_cents', 'subtotal_cents', 'airport_concession_cents',
  'customer_facility_cents', 'vehicle_licensing_cents', 'tax_cents', 'tax_rate', 'total_cents', 'prepaid_cents',
  'due_at_counter_cents', 'deposit_cents', 'points_earned', 'data_source'];

// Recompute the quote a reservation claims from its stored inputs and compare
// every money field: the engine is deterministic over the shipped data, so a
// breakdown that disagrees is not a state this App could have produced.
function checkBreakdown(data, r) {
  const pickup = K.locationByCode(r.pickup_location_code), dropoff = K.locationByCode(r.dropoff_location_code);
  const carClass = K.classByCode(r.priced_class_code);
  if (!pickup || !dropoff || !carClass || !K.classByCode(r.car_class_code)) fail('invalid_seed', `Reservation ${r.id} references an unknown location or car class.`);
  const pickupMs = K.parseLocal(r.pickup_at), returnMs = K.parseLocal(r.return_at);
  if (pickupMs == null || returnMs == null || returnMs <= pickupMs) fail('invalid_seed', `Reservation ${r.id} rental window is invalid.`);
  for (const e of r.extras) {
    const info = K.extraByCode(e.code);
    if (!info || e.code === 'ADR' || e.qty < 1 || e.qty > info.max_qty) fail('invalid_seed', `Reservation ${r.id} extras are invalid.`);
  }
  const ages = [r.driver_age, ...r.additional_drivers.map(d => d.age)];
  if (ages.some(a => a < Math.max(K.MIN_DRIVER_AGE, carClass.min_age))) fail('invalid_seed', `Reservation ${r.id} has a driver below the minimum age.`);
  const row = L.pricedRow(data, pickup.code, r.pickup_at.slice(0, 10), carClass.code, r.rate_event_id);
  const quote = row && K.computeQuote({ pickup, dropoff, pickupAt: r.pickup_at, returnAt: r.return_at, driverAges: ages, carClass, rateType: r.rate_type, extras: r.extras, overrideRow: row });
  if (!quote) fail('invalid_seed', `Reservation ${r.id} pickup date or class has no rate data.`);
  if (quote.notOffered) fail('invalid_seed', `Reservation ${r.id} rate type was not offered for its pickup date and class.`);
  const b = r.breakdown;
  for (const f of BREAKDOWN_FIELDS) if (b[f] !== quote[f]) fail('invalid_seed', `Reservation ${r.id} breakdown field ${f} does not match the pricing engine.`);
  if (JSON.stringify(b.extras) !== JSON.stringify(quote.extras)) fail('invalid_seed', `Reservation ${r.id} breakdown extras do not match the pricing engine.`);
  const total = b.total_cents - r.adjustment_cents, prepaid = r.rate_type === 'paynow' ? total : 0;
  if (total < 0 || r.total_cents !== total || r.prepaid_cents !== prepaid || r.due_at_counter_cents !== total - prepaid || r.points_earned !== b.points_earned || r.data_source !== b.data_source) {
    fail('invalid_seed', `Reservation ${r.id} totals do not match its breakdown.`);
  }
  if (r.adjustment_cents !== 0 && !r.changes.some(x => x.kind === 'vehicle_swapped' || x.kind === 'modified')) fail('invalid_seed', `Reservation ${r.id} has an adjustment without a change that explains it.`);
  if (r.car_class_code !== r.priced_class_code && !r.changes.some(x => x.kind === 'vehicle_swapped' && x.to.car_class_code === r.car_class_code)) {
    fail('invalid_seed', `Reservation ${r.id} car class differs from its priced class without a vehicle swap.`);
  }
  if (r.closure_event_id !== null && !data.location_closures.some(x => x.event_id === r.closure_event_id)) fail('invalid_seed', `Reservation ${r.id} is flagged by an unknown closure.`);
}

function validateSeed(ctx, data) {
  references(ctx, data);
  const now = Date.parse(ctx.virtual_now);
  const late = v => Number.isFinite(now) && Date.parse(v) > now;
  const account = data.account;
  if (!Number.isInteger(account.points_balance) || account.points_balance < 0) fail('invalid_seed', 'Account points balance must be a non-negative integer.');
  if (late(account.opened_at)) fail('invalid_seed', 'The account cannot be opened after the current time.');
  const profileIds = new Set();
  for (const d of data.drivers) {
    if (profileIds.has(d.profile_id)) fail('invalid_seed', 'Duplicate driver profile id.');
    profileIds.add(d.profile_id);
  }
  if (data.drivers.filter(d => d.role === 'primary').length !== 1) fail('invalid_seed', 'An account has exactly one primary driver profile.');
  const p = data.preferences;
  if ((p.location_code && !K.locationByCode(p.location_code)) || (p.car_class_code && !K.classByCode(p.car_class_code)) ||
    p.extras.some(e => !K.extraByCode(e.code) || e.code === 'ADR')) fail('invalid_seed', 'Preferences reference an unknown location, class or extra.');
  const ids = new Set(), codes = new Set();
  for (const r of data.reservations) {
    if (ids.has(r.id) || codes.has(r.code)) fail('invalid_seed', 'Duplicate reservation id or confirmation code.');
    ids.add(r.id); codes.add(r.code);
    if (r.account_id !== data.account_id) fail('invalid_seed', 'Reservation belongs to another account.');
    checkBreakdown(data, r);
    if (r.status === 'cancelled') {
      if (!r.cancelled_at || !r.refund) fail('invalid_seed', 'Cancelled reservations must record when and what was refunded.');
      if (r.refund.fee_cents + r.refund.refund_cents !== r.prepaid_cents) fail('invalid_seed', 'Stored refund does not add up to the prepaid amount.');
      if (r.refund.points_clawed_back !== r.points_earned) fail('invalid_seed', 'Stored refund must claw back all earned points.');
    } else if (r.cancelled_at !== null || r.refund !== null) {
      fail('invalid_seed', 'Only cancelled reservations carry a cancellation and refund.');
    }
    if (r.status === 'completed' && K.localInstant(r.return_at) > now) fail('invalid_seed', 'A completed rental must have been returned before the current time.');
    if (late(r.created_at) || (r.cancelled_at && late(r.cancelled_at)) || r.changes.some(x => late(x.at))) fail('invalid_seed', 'Reservation records cannot be after the current time.');
  }
  const ledgerIds = new Set();
  let sum = 0;
  for (const e of data.ledger) {
    if (ledgerIds.has(e.id)) fail('invalid_seed', 'Duplicate ledger entry id.');
    ledgerIds.add(e.id);
    if (e.account_id !== data.account_id) fail('invalid_seed', 'Ledger entry belongs to another account.');
    if (e.reservation_code !== null && !codes.has(e.reservation_code)) fail('invalid_seed', 'Ledger entry references an unknown reservation.');
    if (late(e.created_at)) fail('invalid_seed', 'Ledger entries cannot be after the current time.');
    sum += e.points_delta;
    if (e.balance_after !== sum || sum < 0) fail('invalid_seed', 'Ledger running balance is inconsistent.');
  }
  if (sum !== account.points_balance) fail('invalid_seed', 'The ledger does not sum to the points balance.');
  for (const x of data.rate_changes) {
    if (!K.rateRow(x.location_code, x.pickup_date, x.class_code) || late(x.at) || (x.pay_now_total_cents != null && x.pay_now_total_cents > x.pay_later_total_cents)) fail('invalid_seed', 'A rate change references unknown rate data, a later time or Pay Now above Pay Later.');
  }
  for (const x of data.location_closures) {
    if (!K.locationByCode(x.location_code) || late(x.at) || Date.parse(x.closed_until) <= Date.parse(x.closed_from)) fail('invalid_seed', 'A location closure references an unknown location, a later time or an empty window.');
  }
  const eventIds = new Set();
  for (const r of data.event_records) {
    if (eventIds.has(r.event_id)) fail('invalid_seed', 'Duplicate event record.');
    eventIds.add(r.event_id);
    if ((r.outcome === 'refused') !== (r.refusal_code !== null && r.reason !== null)) fail('invalid_seed', 'A refused event record must keep its reason, an applied one none.');
    if (late(r.at)) fail('invalid_seed', 'Event records cannot be after the current time.');
  }
}

// Rates are reference data in dataset/, not seed state: records() counts the
// task-owned business records, the reservations.
function records(data) { return [...data.reservations]; }
function objects(data) { return data.reservations.map(r => r.id); }
function referencesHook() { return []; }
function assetReferences() { return []; }

module.exports = { validateSeed, records, objects, references: referencesHook, assetReferences };
