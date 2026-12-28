'use strict';
// The three flight events (required by business.test.cjs). Events match one
// flight by number and service date and reach bookings made during the run.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const { fixture, eventValid } = require('./harness.cjs');

const ADULT = { pax_type: 'adult', first_name: 'Casey', last_name: 'Rivera', dob: '1990-04-12', gender: 'Female', loyalty_number: 'HW-2026-0001' };
const SAM = { pax_type: 'adult', first_name: 'Sam', last_name: 'Whitfield', dob: '1979-03-03', gender: 'Male', loyalty_number: 'HW-2023-5581' };
const CARD = { card_number: '4242 4242 4242 4242', card_expiry: '12/28', card_cvv: '123', card_name: 'Casey Rivera' };
const NO_CARD = { card_number: '', card_expiry: '', card_cvv: '', card_name: '' };
const leg = (date, flight, product = 'main', from = 'ATL', to = 'JFK') => ({ from_code: from, to_code: to, date, flight_number: flight, fare_product_id: product });
function book(f, outbound, extra = {}) {
  return f.call('heronwing.bookings.create', {
    trip_type: 'oneway', outbound, return_leg: null, adults: 1, children: 0, passengers: [ADULT],
    contact_email: 'casey@example.com', payment_method: 'card', ...CARD, ...extra,
  }).booking;
}
let seq = 0;
const ev = (operation, at, payload) => ({ event_id: 'evt-test-' + (++seq), at, operation, payload });
const scheduleChange = (at, flight, date, dep, arr) => ev('heronwing.flight.schedule_changed', at, { flight_number: flight, service_date: date, new_depart_local: dep, new_arrive_local: arr });
const cancellation = (at, flight, date) => ev('heronwing.flight.cancelled', at, { flight_number: flight, service_date: date, reason: 'airline' });
const fareChange = (at, flight, date, product, cents) => ev('heronwing.fare.changed', at, { flight_number: flight, service_date: date, product_id: product, total_cents: cents });
const business = data => { const d = structuredClone(data); delete d.event_records; return d; };
const bookingById = (f, id) => f.call('heronwing.bookings.list', {}).bookings.find(b => b.id === id);

test('the scenario example and every event type validate against the events schema', () => {
  assert.ok(eventValid(require('../examples/scenario.json')));
  assert.ok(eventValid(scheduleChange('2026-12-08T10:00:00-05:00', 'HWA 2420', '2026-12-09', '11:45', '14:02')));
  assert.ok(eventValid(cancellation('2026-12-08T10:00:00-05:00', 'HWA 1646 + HWA 2751', '2026-12-09')));
  assert.ok(eventValid(fareChange('2026-12-08T10:00:00-05:00', 'HWA 2420', '2026-12-09', 'main', null)));
  assert.ok(!eventValid(fareChange('2026-12-08T10:00:00-05:00', 'D' + 'L 2420', '2026-12-09', 'main', 100)));
  assert.ok(!eventValid({ ...scheduleChange('2026-12-08T10:00:00-05:00', 'HWA 2420', '2026-12-09', '25:00', '14:02') }));
});

test('significant schedule change: segment times, notice and status follow; free change or refund to the original form of payment', () => {
  const f = fixture();
  const b = book(f, leg('2026-12-09', 'HWA 2420'));
  const record = f.event(require('../examples/scenario.json'));
  assert.equal(record.outcome, 'applied');
  assert.deepEqual(record.affected_booking_ids, [b.id]);
  const found = f.call('heronwing.bookings.find', { code: b.code, last_name: 'Rivera' }).booking;
  const seg = found.segments[0];
  assert.deepEqual([seg.depart_local, seg.arrive_local, seg.original_depart_local, seg.original_arrive_local, seg.disruption], ['11:45', '14:02', '08:15', '10:32', 'schedule_change']);
  assert.equal(found.notices.length, 1);
  assert.equal(found.notices[0].significant, true);
  assert.match(found.notices[0].text, /significant change/);
  const status = f.call('heronwing.flights.status', { flight_number: 'HWA 2420', date: '2026-12-09' });
  assert.deepEqual([status.flight_status, status.depart_local, status.original_depart_local], ['schedule_changed', '11:45', '08:15']);
  const offer = f.call('heronwing.flights.search', { from_code: 'ATL', to_code: 'JFK', date: '2026-12-09', adults: 1, children: 0 }).flights.find(x => x.flight_number === 'HWA 2420');
  assert.deepEqual([offer.depart_local, offer.flight_status], ['11:45', 'schedule_changed']);
  // Main Cabin normally refunds as travel credit; the significant change refunds to the card.
  const preview = f.call('heronwing.bookings.cancel_preview', { booking_id: b.id }).preview;
  assert.deepEqual([preview.refund_basis, preview.card_refund_cents, preview.travel_credit_issued_cents], ['schedule_change', 22900, 0]);
  // Change options carry no fare difference, and the move is free.
  const opts = f.call('heronwing.bookings.change_options', { booking_id: b.id, segment_id: 'seg-1', new_date: '2026-12-10' });
  assert.equal(opts.free_change, true);
  assert.ok(opts.options.every(o => o.diff_cents === 0 && o.new_total_cents === 22900));
  const moved = f.call('heronwing.bookings.change', { booking_id: b.id, segment_id: 'seg-1', new_date: '2026-12-10', new_flight_number: 'HWA 2420', ...NO_CARD });
  assert.deepEqual([moved.diff_cents, moved.settled_by, moved.booking.total_cents, moved.booking.card_charged_cents], [0, 'none', 22900, 22900]);
  assert.equal(moved.booking.changes[0].free_change, true);
  assert.equal(moved.booking.segments[0].disruption, null);
  // After the free move the normal fare rule applies again.
  assert.equal(f.call('heronwing.bookings.cancel_preview', { booking_id: b.id }).preview.refund_basis, 'fare_rule');
});

test('a schedule change under 3 hours is recorded only; the normal fare rules apply', () => {
  const f = fixture();
  const b = book(f, leg('2026-12-09', 'HWA 2420'));
  const record = f.event(scheduleChange('2026-12-05T09:00:00-05:00', 'HWA 2420', '2026-12-09', '09:00', '11:17'));
  assert.equal(record.outcome, 'applied');
  const seg = bookingById(f, b.id).segments[0];
  assert.deepEqual([seg.depart_local, seg.disruption], ['09:00', null]);
  assert.equal(bookingById(f, b.id).notices[0].significant, false);
  const preview = f.call('heronwing.bookings.cancel_preview', { booking_id: b.id }).preview;
  assert.deepEqual([preview.refund_basis, preview.travel_credit_issued_cents], ['fare_rule', 22900]);
  assert.equal(f.data.flight_updates[0].significant, false);
});

test('airline cancellation: travel credit and card come back to where they were paid, or a free move to another flight', () => {
  const f = fixture({ seed: 'credit' });
  const b = book(f, leg('2026-12-16', 'HWA 2420'), { passengers: [SAM], payment_method: 'travel_credit' });
  const r = f.event(cancellation('2026-12-15T18:00:00-05:00', 'HWA 2420', '2026-12-16'));
  assert.equal(r.outcome, 'applied');
  const now = bookingById(f, b.id);
  assert.deepEqual([now.status, now.segments[0].status, now.notices[0].kind], ['active', 'cancelled_by_airline', 'cancelled_by_airline']);
  const preview = f.call('heronwing.bookings.cancel_preview', { booking_id: b.id }).preview;
  assert.deepEqual([preview.refund_basis, preview.travel_credit_restored_cents, preview.card_refund_cents, preview.travel_credit_issued_cents], ['airline_cancellation', 11500, 2900, 0]);
  // New bookings on the cancelled flight are refused; search shows it as cancelled.
  assert.throws(() => book(f, leg('2026-12-16', 'HWA 2420'), { passengers: [SAM] }), /is cancelled/);
  const offer = f.call('heronwing.flights.search', { from_code: 'ATL', to_code: 'JFK', date: '2026-12-16', adults: 1, children: 0 }).flights.find(x => x.flight_number === 'HWA 2420');
  assert.equal(offer.flight_status, 'cancelled');
  // Free move to a later flight that day at what was paid.
  const moved = f.call('heronwing.bookings.change', { booking_id: b.id, segment_id: 'seg-1', new_date: '2026-12-16', new_flight_number: 'HWA 2380', ...NO_CARD });
  assert.deepEqual([moved.settled_by, moved.booking.total_cents, moved.booking.segments[0].status, moved.booking.segments[0].disruption], ['none', 14400, 'changed', null]);

  const g = fixture({ seed: 'credit' });
  const c = book(g, leg('2026-12-16', 'HWA 2420'), { passengers: [SAM], payment_method: 'travel_credit' });
  g.event(cancellation('2026-12-15T18:00:00-05:00', 'HWA 2420', '2026-12-16'));
  const applied = g.call('heronwing.bookings.cancel', { booking_id: c.id });
  assert.equal(applied.preview.refund_basis, 'airline_cancellation');
  assert.deepEqual(applied.booking.segments.map(s => s.status), ['cancelled_by_airline']);
  const acct = g.call('heronwing.account.get', {});
  assert.equal(acct.account.travel_credit_cents, 11500);
  assert.equal(acct.ledger.find(e => e.kind === 'card_refund').card_cents, -2900);
});

test('airline cancellation of an award booking returns the miles', () => {
  const f = fixture();
  const b = book(f, leg('2026-12-09', 'HWA 2420', 'extra_legroom'), { payment_method: 'miles', ...NO_CARD });
  f.event(cancellation('2026-12-08T10:00:00-05:00', 'HWA 2420', '2026-12-09'));
  const applied = f.call('heronwing.bookings.cancel', { booking_id: b.id }).preview;
  assert.deepEqual([applied.refund_basis, applied.miles_returned], ['airline_cancellation', 30400]);
  assert.equal(f.call('heronwing.account.get', {}).account.miles_balance, 60000);
});

test('fare.changed: new searches, bookings and change options use the new fare; existing bookings keep what they paid; null is sold out', () => {
  const f = fixture();
  const before = book(f, leg('2026-12-16', 'HWA 2420'));
  assert.equal(before.total_cents, 14400);
  const r = f.event(fareChange('2026-12-05T09:00:00-05:00', 'HWA 2420', '2026-12-16', 'main', 24900));
  assert.deepEqual([r.outcome, r.affected_booking_ids], ['applied', []]);
  const offer = f.call('heronwing.flights.search', { from_code: 'ATL', to_code: 'JFK', date: '2026-12-16', adults: 1, children: 0 }).flights.find(x => x.flight_number === 'HWA 2420');
  assert.equal(offer.fares.find(x => x.product_id === 'main').party_total_cents, 24900);
  assert.equal(bookingById(f, before.id).total_cents, 14400);
  assert.equal(book(f, leg('2026-12-16', 'HWA 2420')).total_cents, 24900);
  const other = book(f, leg('2026-12-09', 'HWA 2420'));
  const opt = f.call('heronwing.bookings.change_options', { booking_id: other.id, segment_id: 'seg-1', new_date: '2026-12-16' }).options.find(o => o.offer.flight_number === 'HWA 2420');
  assert.equal(opt.new_total_cents, 24900);
  f.event(fareChange('2026-12-05T10:00:00-05:00', 'HWA 2420', '2026-12-16', 'main', null));
  assert.throws(() => book(f, leg('2026-12-16', 'HWA 2420')), /sold out/);
});

test('refused events change no business state and keep the reason in an App record', () => {
  const f = fixture();
  book(f, leg('2026-12-09', 'HWA 2420'));
  const cases = [
    [scheduleChange('2026-12-05T09:00:00-05:00', 'HWA 9999', '2026-12-09', '10:00', '12:00'), 'no_matching_flight'],
    [cancellation('2026-12-05T09:00:00-05:00', 'HWA 2420', '2027-01-04'), 'no_matching_flight'],
    [fareChange('2026-12-05T09:00:00-05:00', 'HWA 5507', '2026-12-09', 'main', 100), 'multiple_matching_flights'],
    [scheduleChange('2026-12-05T09:00:00-05:00', 'HWA 2420', '2026-12-09', '08:15', '10:32'), 'no_schedule_change'],
    [cancellation('2026-12-09T09:00:00-05:00', 'HWA 2420', '2026-12-09'), 'flight_departed'],
  ];
  for (const [event, code] of cases) {
    const before = business(f.data);
    const r = f.event(event);
    assert.deepEqual([r.outcome, r.refusal_code], ['refused', code], code);
    assert.ok(r.reason.length > 10);
    assert.deepEqual(business(f.data), before, code + ' changes no business state');
  }
  const g = fixture();
  g.event(cancellation('2026-12-05T09:00:00-05:00', 'HWA 2420', '2026-12-09'));
  const r = g.event(cancellation('2026-12-05T10:00:00-05:00', 'HWA 2420', '2026-12-09'));
  assert.equal(r.refusal_code, 'flight_already_cancelled');
  assert.equal(g.data.event_records.length, 2);
  // A full connection number names one flight; a shared leg number names several.
  const h = fixture();
  assert.equal(h.event(fareChange('2026-12-05T09:00:00-05:00', 'HWA 1008 + HWA 5507', '2026-12-09', 'first', 200000)).outcome, 'applied');
  assert.equal(h.event(fareChange('2026-12-05T09:00:00-05:00', 'HWA 1008', '2026-12-09', 'first', 210000)).outcome, 'applied', 'a unique leg number matches its connection');
});

test('duplicate and stale events are rejected with nothing written; events reach several bookings made in the run', () => {
  const f = fixture();
  const a = book(f, leg('2026-12-09', 'HWA 2420'));
  const b = book(f, leg('2026-12-09', 'HWA 2420', 'first'));
  const event = scheduleChange('2026-12-06T09:00:00-05:00', 'HWA 2420', '2026-12-09', '12:15', '14:32');
  assert.deepEqual(f.event(event).affected_booking_ids, [a.id, b.id]);
  const after = f.data;
  assert.throws(() => plugin.applyEvent(f.ctx, f.data, event), /already recorded/);
  const ctx = { ...f.ctx, virtual_now: '2026-12-06T09:00:00-05:00' };
  assert.throws(() => plugin.applyEvent(ctx, f.data, scheduleChange('2026-12-06T08:00:00-05:00', 'HWA 2420', '2026-12-09', '13:15', '15:32')), /older than the last applied event/);
  assert.deepEqual(f.data, after);
  assert.throws(() => f.event(cancellation('2026-12-06T08:00:00-05:00', 'HWA 2420', '2026-12-09')), /cannot move backwards/);
  assert.deepEqual(f.data, after);
  assert.throws(() => plugin.applyEvent(f.ctx, f.data, { event_id: 'x', at: f.ctx.virtual_now, operation: 'heronwing.flight.delayed', payload: {} }), /does not accept/);
  // A second change of the same flight keeps the first original times on the segment.
  f.event(scheduleChange('2026-12-07T09:00:00-05:00', 'HWA 2420', '2026-12-09', '13:00', '15:17'));
  const seg = bookingById(f, a.id).segments[0];
  assert.deepEqual([seg.depart_local, seg.original_depart_local, bookingById(f, a.id).notices.length], ['13:00', '08:15', 2]);
});
