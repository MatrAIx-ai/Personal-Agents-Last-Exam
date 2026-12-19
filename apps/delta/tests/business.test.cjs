'use strict';
// Business tests for the Delta App, in the Amtrak package's fixture
// style. Expectations are anchored to the real crawl snapshot:
// ATL -> JFK on Dec 9, 2026 has 13 flights; DL 2420 (08:15 -> 10:32)
// Main Cabin is $229.00 and DL 1034's Comfort+ cabin is sold out;
// JFK -> ATL on Dec 9, 2026 has 15 flights; DL 2286 on Dec 16, 2026
// Main Cabin is $144.00.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const { fixture } = require('./harness.cjs');

function unchanged(f, fn, pattern) { const before = f.data; assert.throws(fn, pattern); assert.deepEqual(f.data, before); }
function search(f, args = {}) {
  return f.call('delta.flights.search', { from_code: 'ATL', to_code: 'JFK', date: '2026-12-09', adults: 1, children: 0, ...args }).flights;
}
const ADULT = { pax_type: 'adult', first_name: 'Casey', last_name: 'Rivera', dob: '1990-04-12', gender: 'Female', skymiles_number: 'SM-2026-0001' };
const CHILD = { pax_type: 'child', first_name: 'Jamie', last_name: 'Rivera', dob: '2018-06-03', gender: 'Male', skymiles_number: null };
const CARD = { payment_method: 'card', card_number: '4242 4242 4242 4242', card_expiry: '12/28', card_cvv: '123', card_name: 'Casey Rivera' };
function bookOneWay(f, extra = {}) {
  return f.call('delta.bookings.create', {
    trip_type: 'oneway',
    outbound: { from_code: 'ATL', to_code: 'JFK', date: '2026-12-09', flight_number: 'DL 2420', fare_product_id: 'main' },
    return_leg: null, adults: 1, children: 0, passengers: [ADULT],
    contact_email: 'casey@example.com', contact_phone: '', ...CARD, ...extra,
  }).booking;
}

test('catalog reports the real snapshot coverage, fee reference data, and seed account', () => {
  const f = fixture();
  const catalog = f.call('delta.catalog.get', {});
  assert.equal(catalog.snapshot_flights, 431);
  const fwd = catalog.snapshot_routes.find(r => r.from_code === 'ATL');
  assert.equal(fwd.dates.length, 32);
  assert.equal(fwd.dates[0], '2026-12-03');
  assert.equal(fwd.dates[31], '2027-01-03');
  assert.equal(fwd.flights, 389);
  const rev = catalog.snapshot_routes.find(r => r.from_code === 'JFK');
  assert.deepEqual(rev.dates, ['2026-12-09', '2026-12-16', '2026-12-23']);
  assert.equal(rev.flights, 42);
  assert.equal(catalog.baggage_fees.checked_bag_first_cents, 4500);
  assert.equal(catalog.baggage_fees.checked_bag_second_cents, 5500);
  assert.equal(catalog.airports.length, 21);
  assert.equal(catalog.fare_products.length, 3);
  const account = f.call('delta.account.get', {});
  assert.equal(account.miles_balance, 60000);
  assert.equal(account.ecredit_cents, 0);
  assert.equal(account.ledger.length, 0);
});

test('search prices the real Dec 9 flights and honors snapshot boundaries', () => {
  const f = fixture();
  const flights = search(f);
  assert.equal(flights.length, 13);
  assert.equal(flights[0].flight_number, 'DL 1646 + DL 2751'); // earliest departure, 07:25 via DTW
  assert.equal(flights[0].stops, 1);
  assert.equal(flights[0].via_code, 'DTW');
  const dl2420 = flights.find(x => x.flight_number === 'DL 2420');
  assert.equal(dl2420.depart_local, '08:15');
  assert.equal(dl2420.arrive_local, '10:32');
  assert.equal(dl2420.aircraft, 'A321neo');
  const main = dl2420.fares.find(x => x.product_id === 'main');
  assert.equal(main.party_total_cents, 22900);
  assert.equal(main.miles_price, 22900);
  assert.equal(main.sold_out, false);
  const dl1034 = flights.find(x => x.flight_number === 'DL 1034');
  assert.equal(dl1034.fares.find(x => x.product_id === 'comfort').sold_out, true);
  const first = dl2420.fares.find(x => x.product_id === 'first');
  assert.equal(first.party_total_cents, 144000);
  assert.equal(first.rule, 'refundable');
  assert.equal(search(f, { from_code: 'JFK', to_code: 'ATL' }).length, 15);
  assert.equal(search(f, { date: '2026-12-25' }).length, 10);
  // Outside the snapshot the answer is honestly empty, never invented.
  assert.equal(search(f, { date: '2026-12-02' }).length, 0);
  assert.equal(search(f, { from_code: 'LAX' }).length, 0);
  const refundable = search(f, { refundable_only: true });
  assert.ok(refundable.length > 0 && refundable.every(x => x.fares.every(y => y.rule === 'refundable')));
  unchanged(f, () => search(f, { from_code: 'XXX' }), /Unknown airport code/);
  unchanged(f, () => search(f, { to_code: 'ATL' }), /can't be the same/);
});

test('round-trip card booking earns 5 miles per fare dollar and is findable', () => {
  const f = fixture();
  const booking = f.call('delta.bookings.create', {
    trip_type: 'roundtrip',
    outbound: { from_code: 'ATL', to_code: 'JFK', date: '2026-12-09', flight_number: 'DL 2420', fare_product_id: 'main' },
    return_leg: { from_code: 'JFK', to_code: 'ATL', date: '2026-12-16', flight_number: 'DL 2286', fare_product_id: 'main' },
    adults: 1, children: 0, passengers: [ADULT],
    contact_email: 'casey@example.com', contact_phone: '404-555-0100', ...CARD,
  }).booking;
  assert.match(booking.code, /^[A-Z0-9]{6}$/);
  assert.equal(booking.total_cents, 37300); // $229.00 + $144.00, the real crawled prices
  assert.equal(booking.fare_cents, 33303);
  assert.equal(booking.taxes_cents, 3997);
  assert.equal(booking.miles_earned, 1665); // round(333.03 * 5)
  assert.equal(booking.miles_used, 0);
  assert.equal(booking.card_last4, '4242');
  assert.equal(booking.segments.length, 2);
  assert.equal(booking.segments[1].direction, 'return');
  const account = f.call('delta.account.get', {});
  assert.equal(account.miles_balance, 61665);
  assert.equal(account.ledger.length, 1);
  assert.equal(account.ledger[0].kind, 'miles_earned');
  assert.equal(f.call('delta.bookings.find', { code: booking.code, last_name: 'rivera' }).booking.id, booking.id);
  assert.equal(f.call('delta.bookings.find', { code: booking.code, last_name: 'Nobody' }).booking, null);
  assert.equal(f.call('delta.bookings.find', { code: 'ZZZZZZ', last_name: 'Rivera' }).booking, null);
  assert.equal(f.call('delta.bookings.list', {}).bookings.length, 1);
  assert.equal(plugin.records(f.data).length, 2); // booking + miles_earned ledger entry
  assert.deepEqual(plugin.objects(f.data), [booking.id]);
});

test('miles booking spends miles, earns none, and cancel returns them in full', () => {
  const f = fixture();
  const booking = f.call('delta.bookings.create', {
    trip_type: 'oneway',
    outbound: { from_code: 'ATL', to_code: 'JFK', date: '2026-12-09', flight_number: 'DL 2386', fare_product_id: 'main' },
    return_leg: null, adults: 1, children: 0, passengers: [ADULT],
    contact_email: 'casey@example.com', contact_phone: '', payment_method: 'miles',
    card_number: '', card_expiry: '', card_cvv: '', card_name: '',
  }).booking;
  assert.equal(booking.total_cents, 20200);
  assert.equal(booking.miles_used, 20200);
  assert.equal(booking.miles_earned, 0);
  assert.equal(f.call('delta.account.get', {}).miles_balance, 39800);
  const { booking: cancelled, preview } = f.call('delta.bookings.cancel', { booking_id: booking.id });
  assert.equal(preview.miles_returned, 20200);
  assert.equal(preview.miles_clawed_back, 0);
  assert.equal(preview.cash_refund_cents, 0);
  assert.equal(cancelled.status, 'cancelled');
  assert.deepEqual(cancelled.refund, preview);
  assert.equal(f.call('delta.account.get', {}).miles_balance, 60000);
});

test('cancel preview equals the applied refund for First (cash) and Main (eCredit)', () => {
  const f = fixture();
  const first = bookOneWay(f, {
    outbound: { from_code: 'ATL', to_code: 'JFK', date: '2026-12-09', flight_number: 'DL 2420', fare_product_id: 'first' },
  });
  assert.equal(first.total_cents, 144000);
  assert.equal(first.miles_earned, 6429); // round(1285.71 * 5) on the $1,285.71 fare portion
  const preview = f.call('delta.bookings.cancel_preview', { booking_id: first.id }).preview;
  assert.equal(preview.cash_refund_cents, 144000);
  assert.equal(preview.ecredit_issued_cents, 0);
  assert.equal(preview.miles_clawed_back, 6429);
  const { preview: applied } = f.call('delta.bookings.cancel', { booking_id: first.id });
  assert.deepEqual(applied, preview);
  let account = f.call('delta.account.get', {});
  assert.equal(account.miles_balance, 60000); // earned miles fully clawed back
  assert.equal(account.ecredit_cents, 0);
  unchanged(f, () => f.call('delta.bookings.cancel', { booking_id: first.id }), /already been cancelled/);
  unchanged(f, () => f.call('delta.bookings.cancel_preview', { booking_id: first.id }), /already been cancelled/);
  unchanged(f, () => f.call('delta.bookings.cancel', { booking_id: 'booking-99' }), /Reservation not found/);

  const g = fixture();
  const main = bookOneWay(g);
  const mPreview = g.call('delta.bookings.cancel_preview', { booking_id: main.id }).preview;
  assert.equal(mPreview.cash_refund_cents, 0);
  assert.equal(mPreview.ecredit_issued_cents, 22900);
  assert.equal(mPreview.miles_clawed_back, 1022);
  const { preview: mApplied } = g.call('delta.bookings.cancel', { booking_id: main.id });
  assert.deepEqual(mApplied, mPreview);
  account = g.call('delta.account.get', {});
  assert.equal(account.miles_balance, 60000);
  assert.equal(account.ecredit_cents, 22900);
});

test('change moves a segment to a new date, charges the difference, and returns decreases as eCredit', () => {
  const f = fixture();
  const booking = bookOneWay(f);
  const options = f.call('delta.bookings.change_options', { booking_id: booking.id, segment_id: 'seg-1', new_date: '2026-12-10' });
  assert.equal(options.old_total_cents, 22900);
  const target = options.options.find(o => o.offer.flight_number === 'DL 2420');
  assert.equal(target.new_total_cents, 37900);
  assert.equal(target.diff_cents, 15000);
  unchanged(f, () => f.call('delta.bookings.change', {
    booking_id: booking.id, segment_id: 'seg-1', new_flight_number: 'DL 2420', new_date: '2026-12-10',
    card_number: '', card_expiry: '', card_cvv: '', card_name: '',
  }), /A card is required to pay the fare difference/);
  const changed = f.call('delta.bookings.change', {
    booking_id: booking.id, segment_id: 'seg-1', new_flight_number: 'DL 2420', new_date: '2026-12-10',
    card_number: '4242 4242 4242 4242', card_expiry: '12/28', card_cvv: '123', card_name: 'Casey Rivera',
  });
  assert.equal(changed.diff_cents, 15000);
  assert.equal(changed.booking.total_cents, 37900);
  assert.equal(changed.booking.code, booking.code);
  assert.equal(changed.booking.segments[0].date, '2026-12-10');
  assert.equal(changed.booking.segments[0].status, 'changed');
  const back = f.call('delta.bookings.change', {
    booking_id: booking.id, segment_id: 'seg-1', new_flight_number: 'DL 2420', new_date: '2026-12-09',
    card_number: '', card_expiry: '', card_cvv: '', card_name: '',
  });
  assert.equal(back.diff_cents, -15000);
  assert.equal(back.booking.total_cents, 22900);
  assert.equal(f.call('delta.account.get', {}).ecredit_cents, 15000);
});

test('child fares are 85% of the adult total and the party total follows', () => {
  const f = fixture();
  const main = search(f, { children: 1 }).find(x => x.flight_number === 'DL 2420').fares.find(x => x.product_id === 'main');
  assert.equal(main.party_total_cents, 42365); // 22900 + round(22900 * 0.85)
  const booking = f.call('delta.bookings.create', {
    trip_type: 'oneway',
    outbound: { from_code: 'ATL', to_code: 'JFK', date: '2026-12-09', flight_number: 'DL 2420', fare_product_id: 'main' },
    return_leg: null, adults: 1, children: 1, passengers: [ADULT, CHILD],
    contact_email: 'casey@example.com', contact_phone: '', ...CARD,
  }).booking;
  assert.equal(booking.total_cents, 42365);
  assert.equal(booking.segments[0].child_total_cents, 19465);
});

test('booking failures are atomic: miles, card, passengers, sold out, unknown flight', () => {
  const f = fixture();
  // The one-stop First Class itinerary costs $2,424 -> 242,400 miles, over the balance.
  unchanged(f, () => f.call('delta.bookings.create', {
    trip_type: 'oneway',
    outbound: { from_code: 'ATL', to_code: 'JFK', date: '2026-12-09', flight_number: 'DL 1008 + DL 5507', fare_product_id: 'first' },
    return_leg: null, adults: 1, children: 0, passengers: [ADULT],
    contact_email: 'casey@example.com', contact_phone: '', payment_method: 'miles',
    card_number: '', card_expiry: '', card_cvv: '', card_name: '',
  }), /Not enough SkyMiles miles/);
  unchanged(f, () => bookOneWay(f, { card_number: '1234' }), /Card number looks invalid/);
  unchanged(f, () => bookOneWay(f, { passengers: [CHILD] }), /don't match the traveler counts/);
  unchanged(f, () => bookOneWay(f, {
    outbound: { from_code: 'ATL', to_code: 'JFK', date: '2026-12-09', flight_number: 'DL 1034', fare_product_id: 'comfort' },
  }), /is sold out on/);
  unchanged(f, () => bookOneWay(f, {
    outbound: { from_code: 'ATL', to_code: 'JFK', date: '2026-12-09', flight_number: 'DL 9999', fare_product_id: 'main' },
  }), /isn't available on/);
  unchanged(f, () => f.call('delta.bookings.cancel_preview', { booking_id: 'booking-99' }), /Reservation not found/);
});

test('flight status reports schedule facts only and never invents live data', () => {
  const f = fixture();
  const found = f.call('delta.flights.status', { flight_number: 'DL 2420', date: '2026-12-09' });
  assert.equal(found.found, true);
  assert.equal(found.flight_status, 'Scheduled');
  assert.equal(found.terminal, null);
  assert.equal(found.gate, null);
  assert.equal(found.delay_min, 0);
  const leg = f.call('delta.flights.status', { flight_number: 'DL 1008', date: '2026-12-09' });
  assert.equal(leg.found, true);
  assert.equal(leg.flight_number, 'DL 1008 + DL 5507');
  const missing = f.call('delta.flights.status', { flight_number: 'DL 9999', date: '2026-12-09' });
  assert.equal(missing.found, false);
  assert.equal(missing.flight_status, null);
});

test('seed validation rejects tampered state; events are rejected', () => {
  const f = fixture();
  const bad = f.data;
  bad.account_id = 'unbound-account';
  assert.throws(() => plugin.validateSeed(f.ctx, bad), /binding/);
  const bad2 = f.data;
  bad2.account.miles_balance = -5;
  assert.throws(() => plugin.validateSeed(f.ctx, bad2), /non-negative/);
  const booking = bookOneWay(f);
  const bad3 = f.data;
  bad3.bookings[0].total_cents += 1;
  assert.throws(() => plugin.validateSeed(f.ctx, bad3), /do not match its segments/);
  const { booking: cancelled } = f.call('delta.bookings.cancel', { booking_id: booking.id });
  assert.equal(cancelled.status, 'cancelled');
  const bad4 = f.data;
  bad4.bookings[0].refund = null;
  assert.throws(() => plugin.validateSeed(f.ctx, bad4), /what was refunded/);
  assert.throws(() => plugin.applyEvent(f.ctx, f.data, { event_id: 'x', at: f.ctx.virtual_now, operation: 'delta.upsert', payload: {} }), /does not accept/);
});

test('optional diagnostics cannot change business results', () => {
  const on = fixture(), off = fixture({ logging: false });
  bookOneWay(on);
  bookOneWay(off);
  assert.deepEqual(on.data, off.data);
  assert.ok(on.logs.length > 0);
  assert.equal(off.logs.length, 0);
});
