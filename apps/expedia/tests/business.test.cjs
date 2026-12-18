'use strict';
// Business tests for the Expedia App, in the Delta package's fixture
// style. Expectations are anchored to the real crawl snapshot:
// Washington Plaza "Superior 1 Queen" free-cancellation on Dec 9, 2026
// is $159.00 / $184.00 total with a Dec 8 deadline; Days Inn "2 Double"
// is $84.00 / $97.00; citizenM "King North View" non-refundable on
// Dec 21, 2026 is $89.00 / $103.00. The fixture clock is Dec 1, 2026,
// before every snapshot deadline.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const { fixture } = require('./harness.cjs');

function unchanged(f, fn, pattern) { const before = f.data; assert.throws(fn, pattern); assert.deepEqual(f.data, before); }
const GUEST = { first_name: 'Casey', last_name: 'Rivera', email: 'casey@example.com', phone: '' };
const CARD = { card_number: '4242 4242 4242 4242', card_expiry: '12/28', card_cvv: '123', card_name: 'Casey Rivera' };
const NO_CARD = { card_number: '', card_expiry: '', card_cvv: '', card_name: '' };
function bookWP(f, extra = {}) {
  return f.call('expedia.bookings.create', {
    property_id: 'washington-plaza', room_name: 'Superior 1 Queen', policy: 'free',
    check_in: '2026-12-09', check_out: '2026-12-10', rooms: 1, adults: 2, children: 0,
    guest: GUEST, ...CARD, ...extra,
  }).booking;
}
function search(f, args = {}) {
  return f.call('expedia.hotels.search', { check_in: '2026-12-09', check_out: '2026-12-10', rooms: 1, adults: 2, children: 0, ...args });
}

test('catalog reports the real snapshot coverage, policies, and Vrbo reference data', () => {
  const f = fixture();
  const catalog = f.call('expedia.catalog.get', {});
  assert.equal(catalog.city, 'Washington, DC');
  assert.equal(catalog.properties.length, 5);
  assert.equal(catalog.snapshot.check_in_dates, 32);
  assert.equal(catalog.snapshot.check_in_first, '2026-12-03');
  assert.equal(catalog.snapshot.check_in_last, '2027-01-03');
  assert.equal(catalog.snapshot.room_offers, 1238);
  assert.equal(catalog.snapshot.sold_out_offers, 139);
  assert.equal(catalog.snapshot.rate_variants, 1469);
  assert.equal(catalog.snapshot.daily_list_entries, 639);
  assert.equal(catalog.tax_rate, 0.1595);
  assert.equal(catalog.child_fee_per_night_cents, 2500);
  assert.equal(catalog.onekey_earn_rate, 0.02);
  const hr = catalog.properties.find(p => p.id === 'highroad');
  assert.equal(hr.policies.damage_deposit_cents, 10000);
  assert.equal(hr.policies.max_stay_nights, 14);
  assert.equal(hr.rating, 9.2);
  // Vrbo fee structure is reference data: Host fee folds in cleaning,
  // there is no cleaning-fee line.
  assert.equal(catalog.vacation_rentals.listings_shown, 285);
  assert.equal(catalog.vacation_rentals.full_breakdowns[0].host_fee_cents, 3000);
  assert.equal(catalog.vacation_rentals.full_breakdowns[0].cleaning_fee_line, null);
  assert.equal(catalog.vacation_rentals.full_breakdowns[1].total_cents, 19596);
  const account = f.call('expedia.account.get', {});
  assert.equal(account.onekey_balance_cents, 0);
  assert.equal(account.member_number, 'OK-2026-0001');
  assert.equal(account.ledger.length, 0);
});

test('search shows the real Dec 9 rooms, composed quotes, and the displayed top-20 list', () => {
  const f = fixture();
  const { results, daily_list } = search(f);
  assert.equal(results.length, 5);
  assert.equal(daily_list.length, 20);
  assert.equal(daily_list[0].name, 'The Melrose Georgetown Hotel');
  assert.equal(daily_list[2].name, 'Washington Plaza Hotel');
  const wp = results.find(r => r.property_id === 'washington-plaza');
  assert.equal(wp.rooms.length, 13);
  const room = wp.rooms.find(r => r.room_name === 'Superior 1 Queen');
  const rate = room.rates.find(r => r.policy === 'free');
  assert.equal(rate.nightly_cents, 15900);
  assert.equal(rate.total_cents, 18400); // exactly the total expedia.com displayed
  assert.equal(rate.free_cancel_before, '2026-12-08');
  const days = results.find(r => r.property_id === 'days-inn');
  const dbl = days.rooms.find(r => r.room_name === '2 Double').rates[0];
  assert.equal(dbl.total_cents, 9700);
  const hive = results.find(r => r.property_id === 'hotel-hive');
  assert.equal(hive.rooms.find(r => r.room_name === 'Twin Room Buzz').sold_out, true);
  // Outside the snapshot the answer is honestly empty, never invented.
  const outside = search(f, { check_in: '2027-01-04', check_out: '2027-01-05' });
  assert.equal(outside.results.length, 0);
  assert.equal(outside.daily_list.length, 0);
  unchanged(f, () => search(f, { check_in: '2026-11-30', check_out: '2026-12-01' }), /in the past/);
  unchanged(f, () => search(f, { check_out: '2026-12-09' }), /after check-in/);
});

test('booking composes multi-night stays and child fees through composeStay', () => {
  const f = fixture();
  const booking = f.call('expedia.bookings.create', {
    property_id: 'days-inn', room_name: '2 Double', policy: 'free',
    check_in: '2026-12-09', check_out: '2026-12-11', rooms: 1, adults: 2, children: 1,
    guest: GUEST, ...CARD,
  }).booking;
  assert.match(booking.itinerary_number, /^7\d{12}$/);
  assert.equal(booking.subtotal_cents, 16800); // 2 nights x $84.00 crawled nightly
  assert.equal(booking.child_fee_cents, 5000); // $25 x 1 child x 2 nights
  assert.equal(booking.taxes_cents, 2600 + 798); // crawled taxes + 15.95% on the child fee
  assert.equal(booking.total_cents, 25198);
  assert.equal(booking.first_night_total_cents, 12599);
  assert.equal(booking.onekey_earned_cents, 336); // 2% of the room subtotal
  assert.equal(booking.nights.length, 2);
  const account = f.call('expedia.account.get', {});
  assert.equal(account.onekey_balance_cents, 336);
  assert.equal(account.ledger[0].kind, 'earn');
  assert.equal(f.call('expedia.bookings.find', { itinerary_number: booking.itinerary_number, last_name: 'rivera' }).booking.id, booking.id);
  assert.equal(f.call('expedia.bookings.find', { itinerary_number: booking.itinerary_number, last_name: 'Nobody' }).booking, null);
  assert.equal(f.call('expedia.bookings.list', {}).bookings.length, 1);
  assert.equal(plugin.records(f.data).length, 2); // booking + earn ledger entry
  assert.deepEqual(plugin.objects(f.data), [booking.id]);
});

test('cancel preview equals the applied refund, with proportional OneKeyCash clawback', () => {
  const f = fixture();
  const booking = bookWP(f);
  assert.equal(booking.total_cents, 18400);
  assert.equal(booking.onekey_earned_cents, 318);
  const preview = f.call('expedia.bookings.cancel_preview', { booking_id: booking.id }).preview;
  assert.equal(preview.refund_cents, 18400); // Dec 1 is before the Dec 8 deadline
  assert.equal(preview.fee_cents, 0);
  assert.equal(preview.onekey_clawback_cents, 318);
  assert.equal(preview.deadline_date, '2026-12-08');
  const { booking: cancelled, preview: applied } = f.call('expedia.bookings.cancel', { booking_id: booking.id });
  assert.deepEqual(applied, preview);
  assert.equal(cancelled.status, 'cancelled');
  assert.deepEqual(cancelled.refund, preview);
  const account = f.call('expedia.account.get', {});
  assert.equal(account.onekey_balance_cents, 0); // earn fully clawed back
  assert.equal(account.ledger.length, 2);
  unchanged(f, () => f.call('expedia.bookings.cancel', { booking_id: booking.id }), /already been cancelled/);
  unchanged(f, () => f.call('expedia.bookings.cancel_preview', { booking_id: 'booking-99' }), /Itinerary not found/);
});

test('non-refundable rates refund nothing and keep their OneKeyCash earn', () => {
  const f = fixture();
  const booking = f.call('expedia.bookings.create', {
    property_id: 'citizenm-georgetown', room_name: 'King North View', policy: 'nonrefundable',
    check_in: '2026-12-21', check_out: '2026-12-22', rooms: 1, adults: 2, children: 0,
    guest: GUEST, ...CARD,
  }).booking;
  assert.equal(booking.total_cents, 10300);
  assert.equal(booking.onekey_earned_cents, 178);
  const preview = f.call('expedia.bookings.cancel_preview', { booking_id: booking.id }).preview;
  assert.equal(preview.refund_cents, 0);
  assert.equal(preview.fee_cents, 10300);
  assert.equal(preview.onekey_clawback_cents, 0);
  f.call('expedia.bookings.cancel', { booking_id: booking.id });
  assert.equal(f.call('expedia.account.get', {}).onekey_balance_cents, 178);
});

test('change re-quotes through composeStay and settles the difference under the original policy', () => {
  const f = fixture();
  const booking = bookWP(f);
  const preview = f.call('expedia.bookings.change_preview', {
    booking_id: booking.id, check_in: '2026-12-10', check_out: '2026-12-11', room_name: 'Superior Queen',
  }).preview;
  assert.equal(preview.new_total_cents, 15000);
  assert.equal(preview.difference_cents, -3400);
  assert.equal(preview.refund_cents, 3400); // free policy, before its deadline: full difference back
  assert.equal(preview.amount_due_cents, 0);
  const changed = f.call('expedia.bookings.change', {
    booking_id: booking.id, check_in: '2026-12-10', check_out: '2026-12-11', room_name: 'Superior Queen', ...NO_CARD,
  });
  assert.equal(changed.booking.total_cents, 15000);
  assert.equal(changed.booking.itinerary_number, booking.itinerary_number);
  assert.equal(f.call('expedia.account.get', {}).onekey_balance_cents, 258); // 318 - 60 adjust
  // A pricier change needs a card for the difference.
  unchanged(f, () => f.call('expedia.bookings.change', {
    booking_id: booking.id, check_in: '2026-12-09', check_out: '2026-12-10', room_name: 'Superior 1 Queen', ...NO_CARD,
  }), /A card is required/);
  const back = f.call('expedia.bookings.change', {
    booking_id: booking.id, check_in: '2026-12-09', check_out: '2026-12-10', room_name: 'Superior 1 Queen', ...CARD,
  });
  assert.equal(back.preview.amount_due_cents, 3400);
  assert.equal(back.booking.total_cents, 18400);
  assert.equal(f.call('expedia.account.get', {}).onekey_balance_cents, 318);
});

test('property rules from the crawl are enforced: minimum stay and maximum stay', () => {
  const f = fixture();
  // citizenM Georgetown recorded a 5-night minimum for Dec 8 check-in.
  unchanged(f, () => f.call('expedia.bookings.create', {
    property_id: 'citizenm-georgetown', room_name: 'King', policy: 'free',
    check_in: '2026-12-08', check_out: '2026-12-09', rooms: 1, adults: 2, children: 0,
    guest: GUEST, ...CARD,
  }), /minimum stay of 5 nights/);
  // HighRoad's property rules cap a stay at 14 nights.
  unchanged(f, () => f.call('expedia.bookings.create', {
    property_id: 'highroad', room_name: 'Cozy Queen Non-Smoking', policy: 'nonrefundable',
    check_in: '2026-12-09', check_out: '2026-12-24', rooms: 1, adults: 2, children: 0,
    guest: GUEST, ...CARD,
  }), /at most 14 nights/);
});

test('booking failures are atomic: card, sold out, unknown room, unknown property', () => {
  const f = fixture();
  unchanged(f, () => bookWP(f, { card_number: '4242 4242 4242 4241' }), /Card number looks invalid/); // Luhn fails
  unchanged(f, () => bookWP(f, { card_number: '1234' }), /Card number looks invalid/);
  unchanged(f, () => bookWP(f, { card_expiry: '13/28' }), /month is invalid/);
  unchanged(f, () => f.call('expedia.bookings.create', {
    property_id: 'hotel-hive', room_name: 'Twin Room Buzz', policy: 'free',
    check_in: '2026-12-09', check_out: '2026-12-10', rooms: 1, adults: 2, children: 0,
    guest: GUEST, ...CARD,
  }), /aren't available for the whole stay/); // sold out on Dec 9
  unchanged(f, () => bookWP(f, { room_name: 'Presidential Suite' }), /aren't available for the whole stay/);
  // An unknown property id is rejected by the tool input schema itself
  // (property_id is an enum of the five anchor properties).
  unchanged(f, () => bookWP(f, { property_id: 'the-melrose' }), /Input schema: expedia.bookings.create/);
  unchanged(f, () => bookWP(f, { check_in: '2026-11-29', check_out: '2026-11-30' }), /in the past/);
});

test('seed validation rejects tampered state; events are rejected', () => {
  const f = fixture();
  const bad = f.data;
  bad.account_id = 'unbound-account';
  assert.throws(() => plugin.validateSeed(f.ctx, bad), /binding/);
  const booking = bookWP(f);
  const bad2 = f.data;
  bad2.bookings[0].total_cents += 1;
  assert.throws(() => plugin.validateSeed(f.ctx, bad2), /do not match its stay/);
  const { booking: cancelled } = f.call('expedia.bookings.cancel', { booking_id: booking.id });
  assert.equal(cancelled.status, 'cancelled');
  const bad3 = f.data;
  bad3.bookings[0].refund = null;
  assert.throws(() => plugin.validateSeed(f.ctx, bad3), /what was refunded/);
  const bad4 = f.data;
  bad4.ledger[0].itinerary_number = '7999999999999';
  assert.throws(() => plugin.validateSeed(f.ctx, bad4), /unknown itinerary/);
  assert.throws(() => plugin.applyEvent(f.ctx, f.data, { event_id: 'x', at: f.ctx.virtual_now, operation: 'expedia.upsert', payload: {} }), /does not accept/);
});

test('optional diagnostics cannot change business results', () => {
  const on = fixture(), off = fixture({ logging: false });
  bookWP(on);
  bookWP(off);
  assert.deepEqual(on.data, off.data);
  assert.ok(on.logs.length > 0);
  assert.equal(off.logs.length, 0);
});
