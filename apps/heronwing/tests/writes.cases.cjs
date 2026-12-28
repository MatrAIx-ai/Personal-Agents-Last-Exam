'use strict';
// Booking, change and cancel writes with the refund rules (required by business.test.cjs).
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const { fixture } = require('./harness.cjs');

const ADULT = { pax_type: 'adult', first_name: 'Casey', last_name: 'Rivera', dob: '1990-04-12', gender: 'Female', loyalty_number: 'HW-2026-0001' };
const SAM = { pax_type: 'adult', first_name: 'Sam', last_name: 'Whitfield', dob: '1979-03-03', gender: 'Male', loyalty_number: 'HW-2023-5581' };
const CARD = { card_number: '4242 4242 4242 4242', card_expiry: '12/28', card_cvv: '123', card_name: 'Casey Rivera' };
const NO_CARD = { card_number: '', card_expiry: '', card_cvv: '', card_name: '' };
const leg = (date, flight, product = 'main', from = 'ATL', to = 'JFK') => ({ from_code: from, to_code: to, date, flight_number: flight, fare_product_id: product });
function unchanged(f, fn, pattern) { const before = f.data; assert.throws(fn, pattern); assert.deepEqual(f.data, before); }
function book(f, outbound, extra = {}) {
  return f.call('heronwing.bookings.create', {
    trip_type: 'oneway', outbound, return_leg: null, adults: 1, children: 0, passengers: [ADULT],
    contact_email: 'casey@example.com', payment_method: 'card', ...CARD, ...extra,
  }).booking;
}
const account = f => f.call('heronwing.account.get', {}).account;
const change = (f, booking, date, flight, card = NO_CARD, seg = 'seg-1') => f.call('heronwing.bookings.change', { booking_id: booking.id, segment_id: seg, new_date: date, new_flight_number: flight, ...card });

test('travel credit first, then card: First Class refunds to the original form of payment, Main Cabin as new travel credit', () => {
  const f = fixture({ seed: 'credit' });
  const first = book(f, leg('2026-12-16', 'HWA 2420', 'first'), { passengers: [SAM], payment_method: 'travel_credit' });
  assert.equal(first.total_cents, 27400);
  assert.equal(first.travel_credit_used_cents, 11500);
  assert.equal(first.card_charged_cents, 15900);
  assert.equal(account(f).travel_credit_cents, 0);
  const preview = f.call('heronwing.bookings.cancel_preview', { booking_id: first.id }).preview;
  assert.equal(preview.refund_basis, 'fare_rule');
  assert.equal(preview.travel_credit_restored_cents, 11500);
  assert.equal(preview.card_refund_cents, 15900);
  assert.equal(preview.travel_credit_issued_cents, 0);
  assert.equal(preview.miles_clawed_back, first.miles_earned);
  assert.deepEqual(f.call('heronwing.bookings.cancel', { booking_id: first.id }).preview, preview);
  assert.equal(account(f).travel_credit_cents, 11500, 'travel credit restored');

  const main = book(f, leg('2026-12-16', 'HWA 2420'), { passengers: [SAM], payment_method: 'travel_credit' });
  assert.equal(main.card_charged_cents, 2900);
  const mPreview = f.call('heronwing.bookings.cancel', { booking_id: main.id }).preview;
  assert.equal(mPreview.travel_credit_issued_cents, 14400, 'the whole Main Cabin value comes back as travel credit');
  assert.equal(mPreview.card_refund_cents + mPreview.travel_credit_restored_cents, 0);
  assert.equal(account(f).travel_credit_cents, 14400);
});

test('travel credit that covers the whole fare needs no card', () => {
  const f = fixture({ seed: 'credit' });
  const b = book(f, leg('2026-12-23', 'HWA 2386'), { passengers: [SAM], payment_method: 'travel_credit', ...NO_CARD });
  assert.equal(b.total_cents, 11500);
  assert.equal(b.travel_credit_used_cents, 11500);
  assert.equal(b.card_charged_cents, 0);
  assert.equal(b.card_last4, null);
  assert.ok(!f.call('heronwing.account.get', {}).ledger.some(e => e.kind === 'card_charge' && e.booking_code === b.code));
});

test('award change: miles difference spent or returned; a card pays a shortfall at 1 cent per mile and is refunded by the fare rule', () => {
  const f = fixture();
  const b = book(f, leg('2026-12-09', 'HWA 2386'), { payment_method: 'miles', ...NO_CARD });
  assert.equal(account(f).miles_balance, 39800);
  const up = change(f, b, '2026-12-10', 'HWA 2420');
  assert.deepEqual([up.diff_miles, up.settled_by, up.booking.miles_used], [17700, 'miles', 37900]);
  assert.equal(account(f).miles_balance, 22100);
  const down = change(f, b, '2026-12-09', 'HWA 2386');
  assert.deepEqual([down.diff_miles, down.settled_by, down.booking.miles_used], [-17700, 'miles', 20200]);
  assert.equal(account(f).miles_balance, 39800);
  // Shortfall: the one-stop Main Cabin at $1,072.00 needs 87,000 more miles.
  unchanged(f, () => change(f, b, '2026-12-09', 'HWA 1646 + HWA 2751'), /more miles/);
  const short = change(f, b, '2026-12-09', 'HWA 1646 + HWA 2751', CARD);
  assert.equal(short.settled_by, 'card');
  assert.equal(short.booking.card_charged_cents, 87000);
  assert.equal(short.booking.miles_used, 20200, 'miles used stay what was spent');
  assert.equal(account(f).miles_balance, 39800);
  const preview = f.call('heronwing.bookings.cancel_preview', { booking_id: b.id }).preview;
  assert.equal(preview.miles_returned, 20200);
  assert.equal(preview.travel_credit_issued_cents, 87000, 'Main Cabin: the card part comes back as travel credit');
  assert.deepEqual(f.call('heronwing.bookings.cancel', { booking_id: b.id }).preview, preview);
  assert.equal(account(f).miles_balance, 60000);
});

test('cash change: a higher fare is charged to the card, a lower fare returned as travel credit, also for First Class', () => {
  const f = fixture();
  const b = book(f, leg('2026-12-09', 'HWA 2420', 'first'));
  const cheaper = change(f, b, '2026-12-09', 'HWA 2386');
  assert.equal(cheaper.diff_cents, 33200 - 144000);
  assert.equal(cheaper.settled_by, 'travel_credit');
  assert.equal(account(f).travel_credit_cents, 110800);
  assert.equal(cheaper.booking.card_charged_cents, 144000);
  const preview = f.call('heronwing.bookings.cancel', { booking_id: b.id }).preview;
  assert.equal(preview.card_refund_cents, 33200, 'First Class refunds the current fare to the card');
});

test('change refusals change nothing: sold-out cabin, unknown flight, same flight, departed segment, cancelled booking, return before outbound', () => {
  const f = fixture();
  const b = book(f, leg('2026-12-09', 'HWA 2420', 'extra_legroom'));
  unchanged(f, () => change(f, b, '2026-12-09', 'HWA 1034', CARD), /sold out/);
  unchanged(f, () => change(f, b, '2026-12-09', 'HWA 9999', CARD), /isn't available/);
  unchanged(f, () => change(f, b, '2026-12-09', 'HWA 2420', CARD), /already the flight/);
  unchanged(f, () => f.call('heronwing.bookings.change_options', { booking_id: b.id, segment_id: 'seg-2', new_date: '2026-12-10' }), /not on this reservation/);
  const rt = f.call('heronwing.bookings.create', {
    trip_type: 'roundtrip', outbound: leg('2026-12-09', 'HWA 2420'), return_leg: leg('2026-12-16', 'HWA 2286', 'main', 'JFK', 'ATL'),
    adults: 1, children: 0, passengers: [ADULT], contact_email: 'casey@example.com', payment_method: 'card', ...CARD,
  }).booking;
  unchanged(f, () => change(f, rt, '2026-12-16', 'HWA 2420', CARD), /must depart after the outbound/);
  unchanged(f, () => change(f, rt, '2026-12-09', 'HWA 2286', CARD, 'seg-2'), /must depart after the outbound/);
  f.call('heronwing.bookings.cancel', { booking_id: b.id });
  unchanged(f, () => change(f, b, '2026-12-10', 'HWA 2420', CARD), /can't be changed/);
  f.setNow('2026-12-09T12:00:00-05:00');
  unchanged(f, () => change(f, rt, '2026-12-10', 'HWA 2420', CARD), /already departed/);
  unchanged(f, () => f.call('heronwing.bookings.cancel', { booking_id: rt.id }), /already started/);
});

test('change options list only later flights in the same cabin, never the current flight', () => {
  const f = fixture();
  const b = book(f, leg('2026-12-16', 'HWA 2420'));
  f.setNow('2026-12-09T12:00:00-05:00');
  const opts = f.call('heronwing.bookings.change_options', { booking_id: b.id, segment_id: 'seg-1', new_date: '2026-12-09' });
  assert.equal(opts.free_change, false);
  assert.ok(opts.options.length > 0 && opts.options.every(o => o.offer.depart_local > '12:00'));
  const same = f.call('heronwing.bookings.change_options', { booking_id: b.id, segment_id: 'seg-1', new_date: '2026-12-16' });
  assert.ok(!same.options.some(o => o.offer.flight_number === 'HWA 2420'));
  assert.ok(same.options.every(o => o.diff_cents === o.new_total_cents - 14400));
});

test('earned miles are clawed back on cancellation, never below a zero balance', () => {
  const f = fixture();
  const cash = book(f, leg('2026-12-09', 'HWA 2420'));
  assert.equal(cash.miles_earned, 1022);
  for (let i = 0; i < 2; i++) book(f, leg('2026-12-09', 'HWA 2420', 'extra_legroom'), { payment_method: 'miles', ...NO_CARD });
  assert.equal(account(f).miles_balance, 222);
  const preview = f.call('heronwing.bookings.cancel', { booking_id: cash.id }).preview;
  assert.equal(preview.miles_clawed_back, 222);
  assert.equal(account(f).miles_balance, 0);
  assert.equal(account(f).travel_credit_cents, 22900);
});
