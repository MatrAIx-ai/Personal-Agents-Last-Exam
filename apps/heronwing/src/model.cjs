'use strict';
const { fail, references, newYorkInstant } = require('./common.cjs');
const K = require('./catalog.cjs');
const { segmentParty } = require('./operations.cjs');
const L = require('./live.cjs');

const at = v => Date.parse(v);
function validateSeed(ctx, data) {
  references(ctx, data);
  const now = at(ctx.virtual_now);
  const late = v => Number.isFinite(now) && at(v) > now;
  const account = data.account;
  if (!Number.isInteger(account.miles_balance) || account.miles_balance < 0 || !Number.isInteger(account.travel_credit_cents) || account.travel_credit_cents < 0) {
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
    if (bookingIds.has(b.id) || codes.has(b.code)) fail('invalid_seed', 'Duplicate booking id or confirmation code.');
    bookingIds.add(b.id); codes.add(b.code);
    if (b.account_id !== data.account_id) fail('invalid_seed', 'Booking belongs to another account.');
    const party = b.adults + b.children;
    if (b.passengers.length !== party) fail('invalid_seed', 'A passenger record is required for each traveler.');
    if (b.passengers.filter(p => p.pax_type === 'adult').length !== b.adults) fail('invalid_seed', 'Passenger types do not match the traveler counts.');
    if (b.segments.length !== (b.trip_type === 'roundtrip' ? 2 : 1)) fail('invalid_seed', 'A one-way booking has one segment and a round trip two.');
    let fare = 0, taxes = 0, milesTotal = 0;
    const segIds = new Set();
    for (const s of b.segments) {
      if (segIds.has(s.id)) fail('invalid_seed', 'Duplicate segment id in booking.');
      segIds.add(s.id);
      const flight = K.getFlight(s.from_code, s.to_code, s.date, s.flight_number);
      if (!flight || K.flightKey(flight) !== s.flight_key) fail('invalid_seed', `Booking ${b.id} references a flight that is not in the schedule for its date.`);
      // Active reservations follow the schedule as the run sees it; cancelled ones keep the times they had.
      const live = b.status === 'active' ? L.overlay(data, K.getFlight(s.from_code, s.to_code, s.date, s.flight_number)) : flight;
      if (b.status === 'active' && (s.depart_local !== live.depart_local || s.arrive_local !== live.arrive_local)) fail('invalid_seed', `Booking ${b.id} flight times do not match the schedule.`);
      const prod = K.fareProduct(s.fare_product_id);
      if (!prod || prod.rule !== s.fare_rule) fail('invalid_seed', 'Segment fare rule does not match its fare product.');
      const cell = flight.fares.find(x => x.product_id === s.fare_product_id);
      const changed = (data.fare_changes || []).some(x => x.flight_key === s.flight_key && x.product_id === s.fare_product_id && x.total_cents === s.adult_total_cents);
      // A free change after a disruption keeps the price that was paid.
      const freeMove = b.changes.some(x => x.free_change && x.to_flight_key === s.flight_key);
      if (!cell || (cell.total_cents !== s.adult_total_cents && !changed && !freeMove)) fail('invalid_seed', `Booking ${b.id} price is not the schedule fare.`);
      if (s.child_total_cents !== K.childTotalFor(s.adult_total_cents)) fail('invalid_seed', 'Child fare must be 85% of the adult total.');
      if (s.data_source !== flight.provenance.kind) fail('invalid_seed', 'Segment data source does not match the flight.');
      const p = segmentParty(s, b.adults, b.children);
      fare += p.party_fare_cents; taxes += p.party_taxes_cents; milesTotal += K.milesPriceFor(p.party_total_cents);
    }
    if (b.fare_cents !== fare || b.taxes_cents !== taxes || b.total_cents !== fare + taxes) fail('invalid_seed', 'Booking totals do not match its segments.');
    if (b.payment_method === 'miles' ? b.miles_earned !== 0 || b.travel_credit_used_cents !== 0 : b.miles_used !== 0) fail('invalid_seed', 'Payment amounts do not match the payment method.');
    if (b.payment_method === 'card' && b.travel_credit_used_cents !== 0) fail('invalid_seed', 'Card bookings do not use travel credit.');
    if (b.changes.length === 0) {
      // Unchanged reservations must show exactly what was paid at booking time.
      const paid = b.payment_method === 'miles' ? b.miles_used === milesTotal && b.card_charged_cents === 0 : b.travel_credit_used_cents + b.card_charged_cents === b.total_cents;
      if (!paid) fail('invalid_seed', 'What was paid does not match the booking total.');
      if (b.payment_method !== 'miles' && b.miles_earned !== Math.round((fare / 100) * K.MILES_PER_DOLLAR_EARN)) fail('invalid_seed', 'Miles earned do not match the fare.');
    }
    if ((b.card_charged_cents > 0) !== (b.card_last4 !== null)) fail('invalid_seed', 'A card charge needs the card, and only a card charge has one.');
    if (b.status === 'cancelled') {
      if (!b.cancelled_at || !b.refund) fail('invalid_seed', 'Cancelled bookings must record when and what was refunded.');
      if (b.segments.some(s => s.status !== 'cancelled' && s.status !== 'cancelled_by_airline')) fail('invalid_seed', 'Cancelled bookings must cancel every segment.');
      if (b.refund.code !== b.code || b.refund.booking_id !== b.id) fail('invalid_seed', 'Stored refund does not match the booking.');
    } else if (b.cancelled_at !== null || b.refund !== null) {
      fail('invalid_seed', 'Only cancelled bookings carry a cancellation and refund.');
    }
    if (b.status === 'completed' && b.segments.some(s => s.status !== 'cancelled_by_airline' && newYorkInstant(s.date, s.depart_local) > now)) fail('invalid_seed', 'A completed trip must have departed before the current time.');
    if (late(b.created_at) || (b.cancelled_at && late(b.cancelled_at)) || b.changes.some(x => late(x.at))) fail('invalid_seed', 'Booking records cannot be after the current time.');
  }
  for (const u of data.flight_updates) if (!K.flightByKey(u.flight_key) || late(u.at)) fail('invalid_seed', 'A flight update references an unknown flight or a later time.');
  for (const x of data.fare_changes) {
    const flight = K.flightByKey(x.flight_key);
    if (!flight || !flight.fares.some(f => f.product_id === x.product_id) || late(x.at)) fail('invalid_seed', 'A fare change references an unknown flight or cabin, or a later time.');
  }
  const eventIds = new Set();
  for (const r of data.event_records) {
    if (eventIds.has(r.event_id)) fail('invalid_seed', 'Duplicate event record.');
    eventIds.add(r.event_id);
    if ((r.outcome === 'refused') !== (r.refusal_code !== null && r.reason !== null)) fail('invalid_seed', 'A refused event record must keep its reason, an applied one none.');
    if (late(r.at)) fail('invalid_seed', 'Event records cannot be after the current time.');
  }
  const ledgerIds = new Set();
  let milesSum = 0, creditSum = 0;
  for (const e of data.ledger) {
    if (ledgerIds.has(e.id)) fail('invalid_seed', 'Duplicate ledger entry id.');
    ledgerIds.add(e.id);
    if (e.account_id !== data.account_id) fail('invalid_seed', 'Ledger entry belongs to another account.');
    if (e.booking_code !== null && !codes.has(e.booking_code)) fail('invalid_seed', 'Ledger entry references an unknown reservation.');
    if (late(e.created_at)) fail('invalid_seed', 'Ledger entries cannot be after the current time.');
    milesSum += e.miles_change; creditSum += e.travel_credit_change_cents;
    if (e.miles_balance_after !== milesSum || e.travel_credit_balance_after !== creditSum || milesSum < 0 || creditSum < 0) fail('invalid_seed', 'Ledger running balance is inconsistent.');
  }
  if (milesSum !== account.miles_balance || creditSum !== account.travel_credit_cents) fail('invalid_seed', 'The ledger does not sum to the account balances.');
}

// The schedule and fares are reference data in dataset/, not seed state:
// records() counts the task-owned business records, the bookings (each ledger
// entry belongs to a booking or to the opening balance).
function records(data) { return [...data.bookings]; }
function objects(data) { return data.bookings.map(b => b.id); }
function referencesHook() { return []; }
function assetReferences() { return []; }

module.exports = { validateSeed, records, objects, references: referencesHook, assetReferences };
