'use strict';
// Booking, change and cancel rules (loaded by business.test.cjs).
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const { computeRefund } = require('../src/operations.cjs');

function unchanged(f, fn, pattern) { const before = f.data; assert.throws(fn, pattern); assert.deepEqual(f.data, before); }
const search = (f, date) => f.call('ironvale.trains.search', { from: 'NYP', to: 'WAS', date }).trains;
const train = (f, date, number) => search(f, date).find(t => t.train_number === number);
function book(f, t, fareId, extra = {}) {
  const args = { train_key: t.train_key, fare_id: fareId, adults: 1, children: 0, passenger_names: ['Casey Rivera'], contact_email: 'casey@example.com', payment_method: 'card', card_number: '4242 4242 4242', ...extra };
  for (const k of Object.keys(args)) if (args[k] === undefined) delete args[k];
  return f.call('ironvale.bookings.create', args).booking;
}
const account = f => f.call('ironvale.account.get', {}).account;

test('eVoucher booking: change to a cheaper train returns the difference to the eVoucher, a dearer one is refused, cancel refunds the eVoucher', () => {
  const f = fixture({ seed: 'commuter' });
  const start = account(f);
  const b = book(f, train(f, '2026-12-18', 2103), 'business', { passenger_names: ['Jordan Avery'], payment_method: 'evoucher', card_number: undefined });
  assert.equal(account(f).evoucher_cents, start.evoucher_cents - 7800);
  unchanged(f, () => f.call('ironvale.bookings.change', { booking_id: b.id, train_key: train(f, '2026-12-18', 2103).train_key, fare_id: 'first' }), /eVoucher balance does not cover/);
  const cheaper = train(f, '2026-12-18', 2101);
  const changed = f.call('ironvale.bookings.change', { booking_id: b.id, train_key: cheaper.train_key, fare_id: 'business' });
  assert.equal(changed.difference_cents, 6200 - 7800);
  assert.equal(changed.booking.code, b.code);
  assert.equal(changed.booking.evoucher_used_cents, 6200);
  assert.equal(changed.booking.points_earned, 124);
  assert.match(changed.note, /\$16\.00 returned to your eVoucher/);
  const mid = f.call('ironvale.account.get', {});
  assert.equal(mid.account.evoucher_cents, start.evoucher_cents - 6200);
  assert.equal(mid.account.points_balance, start.points_balance + 124);
  assert.deepEqual(mid.ledger.slice(0, 2).map(e => [e.movement, e.kind, e.delta]), [['clawback', 'points', -32], ['change_settlement', 'evoucher', 1600]]);
  const preview = f.call('ironvale.bookings.cancel_preview', { booking_id: b.id }).refund;
  const { refund } = f.call('ironvale.bookings.cancel', { booking_id: b.id });
  assert.deepEqual(refund, preview);
  assert.equal(refund.evoucher_refunded_cents, 6200);
  assert.equal(refund.points_clawed_back, 124);
  assert.deepEqual([account(f).evoucher_cents, account(f).points_balance], [start.evoucher_cents, start.points_balance]);
});

test('card booking: change to Business charges the difference to the card and adjusts earning; preview after the change equals the refund', () => {
  const f = fixture();
  const t = train(f, '2026-12-23', 111);
  const b = book(f, t, 'coach', { adults: 2, children: 1, passenger_names: ['Casey Rivera', 'Alex Rivera', 'Jamie Rivera'], seat_preference: 'Window', coupon_code: 'winter' });
  assert.equal(b.total_cents, 2 * 11600 + 5800);
  assert.equal(b.seat_preference, 'Window');
  assert.equal(b.coupon_code, 'WINTER');
  assert.equal(b.points_earned, Math.floor(b.total_cents / 100) * 2);
  const biz = t.fares.find(x => x.id === 'business');
  const changed = f.call('ironvale.bookings.change', { booking_id: b.id, train_key: t.train_key, fare_id: 'business' });
  const newTotal = 2 * biz.price_cents + Math.round(biz.price_cents / 2);
  assert.equal(changed.difference_cents, newTotal - b.total_cents);
  assert.match(changed.note, /charged to your card/);
  assert.equal(changed.booking.points_earned, Math.floor(newTotal / 100) * 2);
  assert.equal(account(f).points_balance, 18450 + Math.floor(newTotal / 100) * 2);
  const preview = f.call('ironvale.bookings.cancel_preview', { booking_id: b.id }).refund;
  assert.equal(preview.card_refund_cents, newTotal, 'Business refunds to the original payment method');
  assert.deepEqual(f.call('ironvale.bookings.cancel', { booking_id: b.id }).refund, preview);
  assert.equal(account(f).points_balance, 18450);
});

test('change refusals: sold-out fare, unknown fare, cancelled or completed trips change nothing', () => {
  const f = fixture();
  const b = book(f, train(f, '2026-12-23', 111), 'coach');
  const soldOut = search(f, '2026-12-06').find(t => t.fares.some(x => x.sold_out));
  unchanged(f, () => f.call('ironvale.bookings.change', { booking_id: b.id, train_key: soldOut.train_key, fare_id: soldOut.fares.find(x => x.sold_out).id }), /sold out/);
  unchanged(f, () => f.call('ironvale.bookings.change', { booking_id: b.id, train_key: train(f, '2026-12-23', 111).train_key, fare_id: 'first' }), /no first fare/);
  unchanged(f, () => f.call('ironvale.bookings.change', { booking_id: 'booking-404', train_key: train(f, '2026-12-23', 111).train_key, fare_id: 'business' }), /not found/);
  f.call('ironvale.bookings.cancel', { booking_id: b.id });
  unchanged(f, () => f.call('ironvale.bookings.change', { booking_id: b.id, train_key: train(f, '2026-12-23', 111).train_key, fare_id: 'business' }), /already cancelled/);
  const c = fixture({ seed: 'commuter' });
  const done = c.data.bookings.find(x => x.status === 'completed');
  unchanged(c, () => c.call('ironvale.bookings.change', { booking_id: done.id, train_key: train(c, '2026-12-18', 2103).train_key, fare_id: 'business' }), /already been travelled/);
});

test('fare rules: forfeited rule for every payment method, and the points clawback never goes below zero', () => {
  const base = fixture().data;
  const leg = { policy: 'none', service_status: 'scheduled' };
  const card = { payment_method: 'card', total_cents: 9000, points_used: 0, points_earned: 180, legs: [leg] };
  assert.deepEqual([computeRefund(base, card).forfeited_cents, computeRefund(base, card).card_refund_cents], [9000, 0]);
  assert.equal(computeRefund(base, { ...card, payment_method: 'points', points_used: 3240, points_earned: 0 }).forfeited_points, 3240);
  assert.equal(computeRefund(base, { ...card, payment_method: 'evoucher' }).forfeited_cents, 9000);
  const poor = { ...base, account: { ...base.account, points_balance: 100 } };
  assert.equal(computeRefund(poor, card).points_clawed_back, 100);
  const coachPoints = { payment_method: 'points', total_cents: 11600, points_used: 4176, points_earned: 0, legs: [{ policy: 'evoucher', service_status: 'scheduled' }] };
  assert.equal(computeRefund(base, coachPoints).evoucher_credit_cents, 11600, 'Coach paid with points refunds as eVoucher credit at 36 points per $1');
});

test('the family books with saved profiles and points at half fare for children', () => {
  const f = fixture({ seed: 'family' });
  const acct = f.call('ironvale.account.get', {});
  const names = acct.travelers.map(t => t.name);
  const t = search(f, '2026-12-26').find(x => x.fares.some(y => y.id === 'coach' && !y.sold_out && y.points * 3 <= acct.account.points_balance));
  assert.ok(t, 'a Coach fare the family can pay with points');
  const coach = t.fares.find(y => y.id === 'coach');
  const b = book(f, t, 'coach', { adults: 2, children: 2, passenger_names: names, payment_method: 'points', card_number: undefined, contact_email: acct.account.email });
  assert.equal(b.points_used, 2 * coach.points + 2 * Math.round(coach.points / 2));
  assert.equal(account(f).points_balance, acct.account.points_balance - b.points_used);
});
