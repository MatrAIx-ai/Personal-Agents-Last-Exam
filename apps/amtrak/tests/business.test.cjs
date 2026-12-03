'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const { fixture } = require('./harness.cjs');

function unchanged(f, fn, pattern) { const before = f.data; assert.throws(fn, pattern); assert.deepEqual(f.data, before); }
function search(f, date = '2026-12-23') { return f.call('amtrak.trains.search', { from: 'NYP', to: 'WAS', date }).trains; }
function legOf(train, fare) {
  return {
    direction: 'outbound', train_key: train.train_key, train_number: train.train_number, train_name: train.train_name,
    from_code: train.from_code, to_code: train.to_code, date: train.date, depart_time: train.depart_time,
    arrive_time: train.arrive_time, duration_min: train.duration_min, fare_id: fare.id, fare_label: fare.label,
    class_name: fare.class_name, policy: fare.policy, price_cents: fare.price_cents, points: fare.points,
  };
}
function book(f, train, fare, extra = {}) {
  return f.call('amtrak.bookings.create', {
    trip_type: 'oneway', legs: [legOf(train, fare)], adults: 1, children: 0,
    passenger_names: ['Casey Rivera'], contact_email: 'casey@example.com',
    payment_method: 'card', card_number: '424242424242', ...extra,
  }).booking;
}

test('catalog reports the real snapshot and seed account', () => {
  const f = fixture();
  const catalog = f.call('amtrak.catalog.get', {});
  assert.equal(catalog.snapshot_trains, 862);
  assert.equal(catalog.snapshot_dates.length, 20);
  assert.deepEqual(catalog.snapshot_route, { from_code: 'NYP', to_code: 'WAS' });
  assert.ok(catalog.stations.some(s => s.code === 'NYP') && catalog.stations.some(s => s.code === 'WAS'));
  const account = f.call('amtrak.account.get', {});
  assert.equal(account.points_balance, 18450);
  assert.equal(account.evoucher_cents, 0);
  assert.equal(account.ledger.length, 0);
});

test('Dec 23, 2026 search returns the 47 real trains; empty outcomes are first-class', () => {
  const f = fixture();
  const trains = search(f);
  assert.equal(trains.length, 47);
  assert.ok(trains.every(t => t.data_source === 'real' && t.price_kind === 'official'));
  assert.equal(trains[0].train_number, 111);
  assert.equal(f.call('amtrak.trains.search', { from: 'WAS', to: 'NYP', date: '2026-12-23' }).trains.length, 0);
  assert.equal(f.call('amtrak.trains.search', { from: 'NYP', to: 'WAS', date: '2026-12-03' }).trains.length, 0);
  assert.equal(f.call('amtrak.trains.search', { from: 'NYP', to: 'BOS', date: '2026-12-23' }).trains.length, 0);
  unchanged(f, () => f.call('amtrak.trains.search', { from: 'XXX', to: 'WAS', date: '2026-12-23' }), /Unknown station/);
  unchanged(f, () => f.call('amtrak.trains.search', { from: 'NYP', to: 'NYP', date: '2026-12-23' }), /different stations/);
});

test('card booking earns 2 points per $1 and is findable by code + last name', () => {
  const f = fixture();
  const train = search(f)[0];
  const fare = train.fares.find(x => x.id === 'coach');
  assert.equal(fare.price_cents, 11600);
  const booking = book(f, train, fare, { coupon_code: 'save10' });
  assert.match(booking.code, /^[A-Z0-9]{6}$/);
  assert.equal(booking.total_cents, 11600);
  assert.equal(booking.points_earned, 232);
  assert.equal(booking.card_last4, '4242');
  assert.equal(booking.coupon_code, 'SAVE10');
  const account = f.call('amtrak.account.get', {});
  assert.equal(account.points_balance, 18450 + 232);
  assert.equal(account.ledger.length, 1);
  assert.equal(account.ledger[0].kind, 'points');
  assert.equal(account.ledger[0].delta, 232);
  assert.equal(f.call('amtrak.bookings.find', { code: booking.code, last_name: 'Rivera' }).booking.id, booking.id);
  assert.equal(f.call('amtrak.bookings.find', { code: booking.code, last_name: 'Nobody' }).booking, null);
  assert.equal(f.call('amtrak.bookings.find', { code: 'ZZZZZZ', last_name: 'Rivera' }).booking, null);
  assert.equal(f.call('amtrak.bookings.list', {}).bookings.length, 1);
});

test('cancel preview equals the applied refund: Coach fare becomes eVoucher credit, earned points clawed back', () => {
  const f = fixture();
  const train = search(f)[0];
  const booking = book(f, train, train.fares.find(x => x.id === 'coach'));
  const preview = f.call('amtrak.bookings.cancel_preview', { booking_id: booking.id }).refund;
  assert.equal(preview.evoucher_credit_cents, 11600);
  assert.equal(preview.card_refund_cents, 0);
  assert.equal(preview.points_clawed_back, 232);
  const { booking: cancelled, refund } = f.call('amtrak.bookings.cancel', { booking_id: booking.id });
  assert.deepEqual(refund, preview);
  assert.equal(cancelled.status, 'cancelled');
  assert.deepEqual(cancelled.refund, preview);
  const account = f.call('amtrak.account.get', {});
  assert.equal(account.evoucher_cents, 11600);
  assert.equal(account.points_balance, 18450);
  unchanged(f, () => f.call('amtrak.bookings.cancel', { booking_id: booking.id }), /already cancelled/);
  unchanged(f, () => f.call('amtrak.bookings.cancel_preview', { booking_id: booking.id }), /already cancelled/);
  unchanged(f, () => f.call('amtrak.bookings.cancel', { booking_id: 'booking-99' }), /not found/i);
});

test('points booking prices children at half fare and refunds refundable fares in points', () => {
  const f = fixture();
  const train = search(f).find(t => t.fares.some(x => x.policy === 'original' && !x.sold_out));
  const fare = train.fares.find(x => x.policy === 'original' && !x.sold_out);
  const expectedPoints = fare.points + Math.round(fare.points / 2);
  const booking = book(f, train, fare, {
    payment_method: 'points', card_number: '', adults: 1, children: 1,
    passenger_names: ['Casey Rivera', 'Jamie Rivera'],
  });
  assert.equal(booking.points_used, expectedPoints);
  assert.equal(booking.points_earned, 0);
  assert.equal(booking.passengers, 2);
  assert.equal(f.call('amtrak.account.get', {}).points_balance, 18450 - expectedPoints);
  const { refund } = f.call('amtrak.bookings.cancel', { booking_id: booking.id });
  assert.equal(refund.points_refunded, expectedPoints);
  assert.equal(refund.points_clawed_back, 0);
  assert.equal(f.call('amtrak.account.get', {}).points_balance, 18450);
});

test('change settles the points difference under the same reservation code', () => {
  const f = fixture();
  const trains = search(f);
  const first = trains[0];
  const coach = first.fares.find(x => x.id === 'coach');
  const booking = book(f, first, coach, { payment_method: 'points', card_number: '' });
  assert.equal(f.call('amtrak.account.get', {}).points_balance, 18450 - coach.points);
  const target = trains.find(t => t.fares.some(x => x.policy === 'original' && x.points > coach.points && !x.sold_out));
  const upgrade = target.fares.find(x => x.policy === 'original' && x.points > coach.points && !x.sold_out);
  const changed = f.call('amtrak.bookings.change', { booking_id: booking.id, legs: [legOf(target, upgrade)] });
  assert.equal(changed.booking.code, booking.code);
  assert.equal(changed.difference_points, upgrade.points - coach.points);
  assert.ok(changed.difference_points > 0);
  assert.equal(changed.booking.points_used, upgrade.points);
  assert.equal(f.call('amtrak.account.get', {}).points_balance, 18450 - upgrade.points);
  const back = f.call('amtrak.bookings.change', { booking_id: booking.id, legs: [legOf(first, coach)] });
  assert.equal(back.difference_points, coach.points - upgrade.points);
  assert.equal(f.call('amtrak.account.get', {}).points_balance, 18450 - coach.points);
});

test('insufficient points and bad card numbers fail without changing state', () => {
  const f = fixture();
  const trains = f.call('amtrak.trains.search', { from: 'NYP', to: 'WAS', date: '2026-12-02' }).trains;
  const pricey = trains.flatMap(t => t.fares.map(fare => ({ t, fare }))).find(({ fare }) => fare.points > 18450 && !fare.sold_out);
  assert.ok(pricey, 'snapshot contains a fare costing more than the seed balance');
  unchanged(f, () => book(f, pricey.t, pricey.fare, { payment_method: 'points', card_number: '' }), /Not enough Guest Rewards points/);
  const train = search(f)[0];
  unchanged(f, () => book(f, train, train.fares[0], { card_number: '123' }), /simulated card number/);
  unchanged(f, () => book(f, train, train.fares[0], { passenger_names: ['Casey Rivera', 'Extra Person'] }), /name for each/);
});

test('seed validation rejects tampered state; events are rejected', () => {
  const f = fixture();
  const bad = f.data;
  bad.account_id = 'unbound-account';
  assert.throws(() => plugin.validateSeed(f.ctx, bad), /binding/);
  const bad2 = f.data;
  bad2.account.points_balance = -5;
  assert.throws(() => plugin.validateSeed(f.ctx, bad2), /non-negative/);
  assert.throws(() => plugin.applyEvent(f.ctx, f.data, { event_id: 'x', at: f.ctx.virtual_now, operation: 'amtrak.upsert', payload: {} }), /does not accept/);
});

test('optional diagnostics cannot change business results', () => {
  const on = fixture(), off = fixture({ logging: false });
  const train = search(on)[0];
  book(on, train, train.fares[0]);
  const train2 = search(off)[0];
  book(off, train2, train2.fares[0]);
  assert.deepEqual(on.data.bookings.map(b => ({ ...b, id: '', code: '' })), off.data.bookings.map(b => ({ ...b, id: '', code: '' })));
  assert.ok(on.logs.length > 0);
  assert.equal(off.logs.length, 0);
});
