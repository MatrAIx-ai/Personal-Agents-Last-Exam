'use strict';
// The three events (required by business.test.cjs): vehicle swapped, location
// closed and rate changed. Events reach reservations made during the run.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const plugin = require('../plugin.cjs');
const E = require('../src/events.cjs');
const { fixture, eventValid } = require('./harness.cjs');

const LOC = 'WAS-UNION';
const CARD = { card_number: '4111 1111 1111 1111', card_expiry: '09/29', card_cvv: '123', card_name: 'Jordan Hale' };
const JORDAN = { first_name: 'Jordan', last_name: 'Hale', email: 'jordan.hale@example.com', phone: '202-555-0147', license_number: 'DC-5530192' };
const usual = { pickup_location_code: LOC, dropoff_location_code: LOC, pickup_at: '2026-12-18T10:00', return_at: '2026-12-21T10:00', driver_age: 40, car_class_code: 'ICAR', rate_type: 'paylater', extras: [], driver: JORDAN, additional_drivers: [], ...CARD };
const where = { pickup_location_code: LOC, dropoff_location_code: LOC, pickup_at: '2026-12-18T10:00', return_at: '2026-12-21T10:00', driver_age: 40 };
const book = (f, args = {}) => f.call('roadmere.reservations.create', { ...usual, ...args }).reservation;
let seq = 0;
const ev = (operation, at, payload) => ({ event_id: 'evt-test-' + (++seq), at, operation, payload });
const swap = (at, p) => ev('roadmere.vehicle.swapped', at, { confirmation_code: null, account_id: 'roadmere-frequent', location_id: LOC, pickup_date: '2026-12-18', from_class: 'ICAR', to_class: 'SCAR', reason: 'class_unavailable', ...p });
const closed = (at, from, until) => ev('roadmere.location.closed', at, { location_id: LOC, closed_from: from, closed_until: until, reason: 'facility' });
const rate = (at, p) => ev('roadmere.rate.changed', at, { location_id: LOC, pickup_date: '2026-12-18', class_code: 'ICAR', pay_now_total_cents: 21500, pay_later_total_cents: 22900, ...p });
const business = d => { const { event_records, ...rest } = d; return rest; };
const byId = (f, id) => f.data.reservations.find(r => r.id === id);

test('the scenario example and every event type validate against the events schema; the plan examples are accepted', () => {
  assert.ok(eventValid(JSON.parse(fs.readFileSync(path.join(__dirname, '../examples/scenario.json'), 'utf8'))));
  assert.deepEqual(E.EVENT_TYPES, require('../app.json').event_types);
  for (const e of [swap('2026-12-18T08:00:00-05:00', {}), closed('2026-12-17T18:00:00-05:00', '2026-12-18T00:00:00-05:00', '2026-12-19T12:00:00-05:00'), rate('2026-12-10T09:00:00-05:00', {})]) assert.ok(eventValid(e), e.operation);
  assert.ok(!eventValid(swap('2026-12-18T08:00:00-05:00', { to_class: 'ZZZZ' })));
});

test('acceptance: the agent books the usual ICAR for Dec 18 to 21 in the run, then a swap keyed by account, pickup date and class moves it to SCAR (upgrade, total kept)', () => {
  const f = fixture({ seed: 'frequent' });
  const r = book(f);
  const before = f.call('roadmere.account.get', {}).account.points_balance;
  const rec = f.event(swap('2026-12-18T08:00:00-05:00', {}));
  assert.deepEqual([rec.outcome, rec.refusal_code, rec.affected_reservation_ids], ['applied', null, [r.id]]);
  const after = byId(f, r.id);
  assert.deepEqual([after.car_class_code, after.priced_class_code, after.total_cents, after.due_at_counter_cents, after.points_earned], ['SCAR', 'ICAR', 21346, 21346, r.points_earned]);
  assert.deepEqual(after.changes.map(c => [c.kind, c.from.car_class_code, c.to.car_class_code, c.delta_cents, c.event_id]), [['vehicle_swapped', 'ICAR', 'SCAR', 0, rec.event_id]]);
  assert.equal(f.call('roadmere.account.get', {}).account.points_balance, before);
  assert.equal(f.call('roadmere.reservations.find', { code: r.code, last_name: 'Hale' }).reservation.car_class_code, 'SCAR');
});

test('downgrade lowers the total by the class difference: refunded on Pay Now, less due at the counter on Pay Later; points follow', () => {
  const f = fixture({ seed: 'frequent' });
  const now = book(f, { car_class_code: 'IFDR', rate_type: 'paynow' });
  const later = book(f, { pickup_at: '2026-12-19T10:00', return_at: '2026-12-22T10:00', car_class_code: 'IFDR' });
  const preview = E.swapOutcome(f.data, byId(f, now.id), 'ICAR');
  f.event(swap('2026-12-15T09:00:00-05:00', { confirmation_code: now.code, account_id: null, pickup_date: null, from_class: null, to_class: 'ICAR' }));
  const a = byId(f, now.id);
  // Dec 18 Pay Now: IFDR $205.90 minus ICAR $200.02 (real totals).
  assert.equal(preview.difference_cents, now.total_cents - 20002);
  assert.deepEqual([a.total_cents, a.prepaid_cents, a.car_class_code, a.priced_class_code], [20002, 20002, 'ICAR', 'ICAR']);
  assert.equal(a.total_cents, preview.new_total_cents, 'the outcome equals the computed preview');
  assert.deepEqual([a.changes[0].delta_cents, a.changes[0].settled_by], [-preview.difference_cents, 'card_refund']);
  f.event(swap('2026-12-15T10:00:00-05:00', { confirmation_code: later.code, account_id: null, pickup_date: null, from_class: null, to_class: 'EXAR' }));
  const b = byId(f, later.id);
  assert.deepEqual([b.prepaid_cents, b.due_at_counter_cents, b.total_cents, b.changes[0].settled_by], [0, b.total_cents, 21010, 'at_counter']);
  assert.ok(b.points_earned < later.points_earned);
  const acct = f.call('roadmere.account.get', {});
  assert.equal(acct.ledger[0].points_delta, b.points_earned - later.points_earned);
  // A cancellation after the downgrade refunds what is now prepaid.
  assert.equal(f.call('roadmere.reservations.cancel_preview', { code: now.code }).preview.prepaid_cents, 20002);
});

test('no match and multiple matches change no business state and keep the reason in an App record', () => {
  const f = fixture({ seed: 'frequent' });
  const before = business(f.data);
  const none = f.event(swap('2026-12-18T08:00:00-05:00', {}));
  assert.deepEqual([none.outcome, none.refusal_code], ['refused', 'no_match']);
  assert.match(none.reason, /No reservation/);
  assert.deepEqual(business(f.data), before);
  const a = book(f), b = book(f, { return_at: '2026-12-20T10:00' });
  const mid = business(f.data);
  const many = f.event(swap('2026-12-18T08:05:00-05:00', {}));
  assert.deepEqual([many.outcome, many.refusal_code], ['refused', 'multiple_matches']);
  assert.ok(many.reason.includes(a.code) && many.reason.includes(b.code));
  assert.deepEqual(business(f.data), mid);
  assert.equal(f.data.event_records.length, 2);
  // The confirmation code then names one of them.
  assert.equal(f.event(swap('2026-12-18T08:10:00-05:00', { confirmation_code: b.code })).outcome, 'applied');
});

test('other swap refusals: identifiers that disagree, missing identifiers, same class, a cancelled or started rental', () => {
  const f = fixture({ seed: 'frequent' });
  const r = book(f);
  const cases = [
    [swap('2026-12-10T09:00:00-05:00', { confirmation_code: r.code, from_class: 'SCAR' }), 'identifiers_disagree'],
    [swap('2026-12-10T09:00:00-05:00', { confirmation_code: r.code, account_id: 'roadmere-household' }), 'identifiers_disagree'],
    [swap('2026-12-10T09:00:00-05:00', { pickup_date: null }), 'missing_identifiers'],
    [swap('2026-12-10T09:00:00-05:00', { to_class: 'ICAR' }), 'same_class'],
    [swap('2026-12-10T09:00:00-05:00', { account_id: 'roadmere-household' }), 'no_match'],
    [swap('2026-12-18T10:30:00-05:00', {}), 'rental_started'],
  ];
  for (const [event, code] of cases) {
    const before = business(f.data);
    const rec = f.event(event);
    assert.deepEqual([rec.outcome, rec.refusal_code], ['refused', code], code);
    assert.deepEqual(business(f.data), before, code);
  }
  const g = fixture({ seed: 'frequent' });
  const c = book(g);
  g.call('roadmere.reservations.cancel', { code: c.code });
  assert.equal(g.event(swap('2026-12-10T09:00:00-05:00', {})).refusal_code, 'no_match', 'cancelled reservations are not matched');
  // A completed rental of the history is matched but refused.
  const h = fixture({ seed: 'frequent' });
  assert.equal(h.event(swap('2026-12-02T09:00:00-05:00', { pickup_date: '2026-11-13' })).refusal_code, 'rental_started');
});

test('location.closed: search shows no cars inside the window, affected reservations are flagged, cancel without the Pay Now fee and move out at no extra cost', () => {
  const f = fixture({ seed: 'frequent' });
  f.setNow('2026-12-12T09:00:00-05:00');
  const inside = book(f, { rate_type: 'paynow', pickup_at: '2026-12-18T10:00' });
  const moving = book(f, { rate_type: 'paynow', pickup_at: '2026-12-18T09:00', return_at: '2026-12-20T09:00' });
  const outside = book(f, { pickup_at: '2026-12-20T10:00', return_at: '2026-12-23T10:00' });
  const rec = f.event(closed('2026-12-17T18:00:00-05:00', '2026-12-18T00:00:00-05:00', '2026-12-19T12:00:00-05:00'));
  assert.deepEqual(rec.affected_reservation_ids, [inside.id, moving.id]);
  assert.equal(byId(f, outside.id).closure_event_id, null);
  const res = f.call('roadmere.cars.search', { ...where, pickup_at: '2026-12-18T15:00', return_at: '2026-12-21T10:00' });
  assert.deepEqual([res.results.length, res.closure.reason], [0, 'facility']);
  assert.equal(f.call('roadmere.cars.search', { ...where, pickup_at: '2026-12-19T12:00', return_at: '2026-12-21T10:00' }).results.length, 11);
  assert.throws(() => book(f, { pickup_at: '2026-12-19T09:00' }), /closed/);
  // Without the closure this cancellation would cost $200 (within 24 hours of pickup).
  const p = f.call('roadmere.reservations.cancel_preview', { code: inside.code }).preview;
  assert.deepEqual([p.fee_cents, p.fee_waived_cents, p.refund_cents], [0, 20000, inside.prepaid_cents]);
  assert.deepEqual(f.call('roadmere.reservations.cancel', { code: inside.code }).preview, p);
  // Moving pickup out of the window: Dec 25 quotes more, but the flagged reservation pays no more than its total.
  const args = { code: moving.code, pickup_at: '2026-12-25T09:00', return_at: '2026-12-27T09:00', dropoff_location_code: LOC, car_class_code: 'ICAR' };
  assert.throws(() => f.call('roadmere.reservations.modify', { ...args, pickup_at: '2026-12-19T11:00' }), /closed/);
  const pv = f.call('roadmere.reservations.modify_preview', args).preview;
  const m = f.call('roadmere.reservations.modify', args);
  assert.deepEqual(m.preview, pv);
  assert.ok(m.preview.waived_cents > 0);
  assert.equal(m.preview.breakdown.total_cents - m.preview.waived_cents, moving.total_cents);
  assert.deepEqual([m.reservation.total_cents, m.reservation.prepaid_cents, m.preview.additional_charge_cents, m.reservation.closure_event_id], [moving.total_cents, moving.total_cents, 0, null]);
  // Once moved out, a later change prices normally again.
  const again = f.call('roadmere.reservations.modify_preview', { ...args, return_at: '2026-12-28T09:00' }).preview;
  assert.equal(again.waived_cents, 0);
  // Refusals: unknown location, empty window, a window that already ended.
  for (const [e, code] of [
    [{ ...closed('2026-12-17T19:00:00-05:00', '2026-12-18T00:00:00-05:00', '2026-12-19T00:00:00-05:00'), payload: { location_id: 'DCA-AIRPORT', closed_from: '2026-12-18T00:00:00-05:00', closed_until: '2026-12-19T00:00:00-05:00', reason: 'facility' } }, 'unknown_location'],
    [closed('2026-12-17T19:00:00-05:00', '2026-12-19T00:00:00-05:00', '2026-12-18T00:00:00-05:00'), 'empty_window'],
    [closed('2026-12-17T19:00:00-05:00', '2026-12-15T00:00:00-05:00', '2026-12-16T00:00:00-05:00'), 'window_ended'],
  ]) {
    const before = business(f.data);
    assert.equal(f.event(e).refusal_code, code);
    assert.deepEqual(business(f.data), before);
  }
});

test('rate.changed: new quotes, bookings and modify previews use the new rate; existing reservations keep their quoted totals', () => {
  const f = fixture({ seed: 'frequent' });
  const old = book(f);
  const rec = f.event(rate('2026-12-10T09:00:00-05:00', {}));
  assert.equal(rec.outcome, 'applied');
  assert.equal(byId(f, old.id).total_cents, 21346, 'existing reservation keeps its total');
  const row = f.call('roadmere.cars.search', where).results.find(r => r.class_code === 'ICAR');
  assert.deepEqual([row.pay_now_total_cents, row.pay_later_total_cents], [21500, 22900]);
  const q = f.call('roadmere.cars.quote', { ...where, car_class_code: 'ICAR', rate_type: 'paylater', extras: [] }).breakdown;
  assert.equal(q.total_cents, 22900);
  const fresh = book(f);
  assert.deepEqual([fresh.total_cents, fresh.rate_event_id], [22900, rec.event_id]);
  const pv = f.call('roadmere.reservations.modify_preview', { code: old.code, pickup_at: '2026-12-18T10:00', return_at: '2026-12-21T10:00', dropoff_location_code: LOC, car_class_code: 'SCAR' }).preview;
  assert.equal(pv.old_total_cents, 21346);
  // Pay Now null means Pay Later only from now on.
  f.event(rate('2026-12-10T10:00:00-05:00', { pay_now_total_cents: null }));
  assert.throws(() => f.call('roadmere.cars.quote', { ...where, car_class_code: 'ICAR', rate_type: 'paynow', extras: [] }), /Pay Now is not offered/);
  for (const [e, code] of [[rate('2026-12-10T11:00:00-05:00', { pickup_date: '2026-12-31' }), 'no_rate'], [rate('2026-12-10T11:00:00-05:00', { pay_now_total_cents: 30000 }), 'pay_now_above_pay_later'], [rate('2026-12-10T11:00:00-05:00', { pickup_date: '2026-12-09' }), 'pickup_date_past']]) {
    const before = business(f.data);
    assert.equal(f.event(e).refusal_code, code);
    assert.deepEqual(business(f.data), before);
  }
});

test('duplicate and stale events are rejected with nothing written; events reach several reservations made in the run', () => {
  const f = fixture({ seed: 'frequent' });
  const event = rate('2026-12-10T09:00:00-05:00', {});
  f.event(event);
  const after = f.data;
  assert.throws(() => plugin.applyEvent(f.ctx, f.data, event), /already recorded/);
  const ctx = { ...f.ctx, virtual_now: '2026-12-10T09:00:00-05:00' };
  assert.throws(() => plugin.applyEvent(ctx, f.data, rate('2026-12-10T08:00:00-05:00', { pay_later_total_cents: 23000 })), /older than the last applied event/);
  assert.throws(() => f.event(rate('2026-12-10T08:00:00-05:00', {})), /cannot move backwards/);
  assert.deepEqual(f.data, after);
  assert.throws(() => plugin.applyEvent(f.ctx, f.data, { event_id: 'x', at: f.ctx.virtual_now, operation: 'roadmere.vehicle.delayed', payload: {} }), /does not accept/);
  const a = book(f, { pickup_at: '2026-12-18T09:00' }), b = book(f, { return_at: '2026-12-19T09:00' });
  const rec = f.event(closed('2026-12-11T09:00:00-05:00', '2026-12-18T08:00:00-05:00', '2026-12-18T12:00:00-05:00'));
  assert.deepEqual(rec.affected_reservation_ids, [a.id, b.id]);
});
