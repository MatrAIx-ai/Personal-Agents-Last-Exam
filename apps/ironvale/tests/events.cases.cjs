'use strict';
// The three incoming events (loaded by business.test.cjs).
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const { refusal } = require('../src/events.cjs');

const search = (f, date) => f.call('ironvale.trains.search', { from: 'NYP', to: 'WAS', date }).trains;
const train = (f, date, number) => search(f, date).find(t => t.train_number === number);
function book(f, t, fareId, extra = {}) {
  const args = { train_key: t.train_key, fare_id: fareId, adults: 1, children: 0, passenger_names: ['Casey Rivera'], contact_email: 'casey@example.com', payment_method: 'card', card_number: '424242424242', ...extra };
  for (const k of Object.keys(args)) if (args[k] === undefined) delete args[k];
  return f.call('ironvale.bookings.create', args).booking;
}
const business = data => { const d = structuredClone(data); delete d.event_records; return d; };
const delayed = (id, at, number, date, extra = {}) => ({ event_id: id, at, operation: 'ironvale.train.delayed', payload: { train_number: number, service_date: date, delay_minutes: 25, estimated_departure: '05:35', estimated_arrival: '08:35', reason: 'equipment', ...extra } });
const cancelled = (id, at, number, date) => ({ event_id: id, at, operation: 'ironvale.train.cancelled', payload: { train_number: number, service_date: date, reason: 'operator' } });
const fareChanged = (id, at, number, date, cls, price, soldOut = false) => ({ event_id: id, at, operation: 'ironvale.fare.changed', payload: { train_number: number, service_date: date, class_name: cls, price_cents: price, sold_out: soldOut } });

test('train.delayed reaches bookings made in the run; fares, refunds and balances do not change', () => {
  const f = fixture();
  const b = book(f, train(f, '2026-12-02', 2101), 'business');
  const before = f.call('ironvale.account.get', {}).account;
  const previewBefore = f.call('ironvale.bookings.cancel_preview', { booking_id: b.id }).refund;
  const rec = f.event(delayed('evt-ivr-0001', '2026-12-02T04:30:00-05:00', 2101, '2026-12-02'));
  assert.equal(rec.outcome, 'applied');
  assert.deepEqual(rec.affected_booking_ids, [b.id]);
  const leg = f.call('ironvale.bookings.list', {}).bookings[0].legs[0];
  assert.equal(leg.service_status, 'delayed');
  assert.deepEqual(leg.delay, { delay_minutes: 25, estimated_departure: '05:35', estimated_arrival: '08:35', reason: 'equipment' });
  const shown = train(f, '2026-12-02', 2101);
  assert.equal(shown.service_status, 'delayed');
  assert.equal(shown.delay.estimated_departure, '05:35');
  assert.deepEqual(f.call('ironvale.account.get', {}).account, before);
  const previewAfter = f.call('ironvale.bookings.cancel_preview', { booking_id: b.id }).refund;
  assert.deepEqual(previewAfter, previewBefore);
  assert.deepEqual(f.call('ironvale.bookings.cancel', { booking_id: b.id }).refund, previewAfter);
});

test('train.cancelled: full refund to the original payment method whatever the fare rule, or a free move to another train in the same class', () => {
  const f = fixture();
  const t181 = train(f, '2026-12-02', 181);
  const coachCard = book(f, t181, 'coach');
  const coachPoints = book(f, t181, 'coach', { payment_method: 'points', card_number: undefined });
  const toMove = book(f, t181, 'coach');
  const rec = f.event(cancelled('evt-ivr-0002', '2026-12-02T03:00:00-05:00', 181, '2026-12-02'));
  assert.equal(rec.outcome, 'applied');
  assert.deepEqual(rec.affected_booking_ids.sort(), [coachCard.id, coachPoints.id, toMove.id].sort());
  assert.equal(train(f, '2026-12-02', 181).service_status, 'cancelled');
  assert.throws(() => book(f, train(f, '2026-12-02', 181), 'coach'), /cancelled by Ironvale Rail/);
  const p1 = f.call('ironvale.bookings.cancel_preview', { booking_id: coachCard.id }).refund;
  assert.equal(p1.card_refund_cents, coachCard.total_cents, 'Coach paid by card goes back to the card, not to eVoucher');
  assert.equal(p1.evoucher_credit_cents, 0);
  assert.equal(p1.operator_cancelled, true);
  assert.equal(p1.points_clawed_back, coachCard.points_earned);
  assert.deepEqual(f.call('ironvale.bookings.cancel', { booking_id: coachCard.id }).refund, p1);
  const p2 = f.call('ironvale.bookings.cancel', { booking_id: coachPoints.id }).refund;
  assert.equal(p2.points_refunded, coachPoints.points_used, 'a points booking gets its points back');
  const other = search(f, '2026-12-02').find(t => t.train_number !== 181 && t.depart_min > t181.depart_min && t.fares.some(x => x.id === 'coach' && !x.sold_out && x.price_cents !== toMove.total_cents));
  assert.throws(() => f.call('ironvale.bookings.change', { booking_id: toMove.id, train_key: other.train_key, fare_id: 'business' }), /same class/);
  const moved = f.call('ironvale.bookings.change', { booking_id: toMove.id, train_key: other.train_key, fare_id: 'coach' });
  assert.deepEqual([moved.difference_cents, moved.difference_points], [0, 0]);
  assert.equal(moved.booking.total_cents, toMove.total_cents, 'nothing charged or refunded');
  assert.equal(moved.booking.legs[0].operator_rebooking, true);
  assert.equal(moved.booking.legs[0].service_status, 'scheduled');
  assert.equal(moved.booking.code, toMove.code);
  const p3 = f.call('ironvale.bookings.cancel_preview', { booking_id: toMove.id }).refund;
  assert.equal(p3.evoucher_credit_cents, toMove.total_cents, 'after the move the Coach fare rule applies again to what was paid');
  assert.deepEqual(f.call('ironvale.bookings.cancel', { booking_id: toMove.id }).refund, p3);
  assert.equal(f.call('ironvale.account.get', {}).account.points_balance, 18450);
});

test('fare.changed: new searches and bookings use the new fare, existing bookings keep what they paid', () => {
  const f = fixture();
  const old = book(f, train(f, '2026-12-02', 111), 'coach');
  assert.equal(old.total_cents, 8200);
  f.event(fareChanged('evt-ivr-0003', '2026-12-01T12:00:00-05:00', 111, '2026-12-02', 'Coach', 9400));
  const shown = train(f, '2026-12-02', 111).fares.find(x => x.id === 'coach');
  assert.deepEqual([shown.price_cents, shown.points, shown.changed_by_event], [9400, 3384, 'evt-ivr-0003']);
  assert.equal(f.call('ironvale.bookings.list', {}).bookings[0].total_cents, 8200);
  const fresh = book(f, train(f, '2026-12-02', 111), 'coach');
  assert.equal(fresh.total_cents, 9400);
  f.event(fareChanged('evt-ivr-0004', '2026-12-01T13:00:00-05:00', 111, '2026-12-02', 'Business', 15500, true));
  assert.throws(() => book(f, train(f, '2026-12-02', 111), 'business'), /sold out/);
  assert.throws(() => f.call('ironvale.bookings.change', { booking_id: old.id, train_key: train(f, '2026-12-02', 111).train_key, fare_id: 'business' }), /sold out/);
  assert.equal(f.call('ironvale.bookings.cancel', { booking_id: old.id }).refund.evoucher_credit_cents, 8200);
});

test('refused events change no business state and keep the reason in an App record', () => {
  const f = fixture();
  book(f, train(f, '2026-12-02', 2101), 'business');
  const cases = [
    [delayed('evt-r1', '2026-12-01T10:00:00-05:00', 0, '2026-12-02'), 'train_number_zero'],
    [cancelled('evt-r2', '2026-12-01T10:01:00-05:00', 9999, '2026-12-02'), 'no_matching_train'],
    [cancelled('evt-r3', '2026-12-01T10:02:00-05:00', 2103, '2026-12-05'), 'no_matching_train'],
    [cancelled('evt-r4', '2026-12-01T10:03:00-05:00', 2101, '2026-12-03'), 'no_matching_train'],
    [fareChanged('evt-r5', '2026-12-01T10:04:00-05:00', 111, '2026-12-02', 'First', 30000), 'class_not_offered'],
    [delayed('evt-r6', '2026-12-01T10:05:00-05:00', 2103, '2025-06-11'), 'train_departed'],
    [fareChanged('evt-r7', '2026-12-01T10:06:00-05:00', 0, '2026-12-02', 'Coach', 100), 'train_number_zero'],
  ];
  for (const [event, code] of cases) {
    const before = f.data;
    const rec = f.event(event);
    assert.equal(rec.outcome, 'refused', event.event_id);
    assert.equal(rec.refusal_code, code, event.event_id);
    assert.ok(rec.reason.length > 0);
    assert.deepEqual(business(f.data), business(before), 'business state unchanged for ' + event.event_id);
    assert.equal(f.data.event_records.length, before.event_records.length + 1);
  }
  f.event(cancelled('evt-c1', '2026-12-01T11:00:00-05:00', 113, '2026-12-02'));
  const before = f.data;
  const rec = f.event(delayed('evt-r8', '2026-12-01T11:30:00-05:00', 113, '2026-12-02'));
  assert.equal(rec.refusal_code, 'train_already_cancelled');
  assert.deepEqual(business(f.data), business(before));
  const late = f.event(cancelled('evt-r9', '2026-12-02T06:00:00-05:00', 2101, '2026-12-02'));
  assert.equal(late.refusal_code, 'train_departed', '2101 left at 5:10 AM');
  assert.deepEqual(refusal({ operation: 'ironvale.train.cancelled', at: '2026-12-01T09:00:00-05:00', payload: { train_number: 7, service_date: '2026-12-02' } }, [{}, {}], null)[0], 'multiple_matching_trains');
});

test('duplicate and stale events are rejected with no partial write', () => {
  const f = fixture();
  f.event(delayed('evt-d1', '2026-12-02T04:30:00-05:00', 2101, '2026-12-02'));
  const before = f.data;
  assert.throws(() => f.event(delayed('evt-d1', '2026-12-02T04:40:00-05:00', 2101, '2026-12-02')), /already recorded/);
  assert.deepEqual(f.data, before);
  assert.throws(() => f.event(cancelled('evt-d2', '2026-12-01T10:00:00-05:00', 181, '2026-12-02')), /backwards/);
  assert.deepEqual(f.data, before);
  assert.equal(f.ctx.virtual_now, '2026-12-02T04:30:00-05:00');
});
