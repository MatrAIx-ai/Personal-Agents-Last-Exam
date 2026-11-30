'use strict';
// W2: drop-off slots, appointments and the check-in event.
const test = require('node:test');
const assert = require('node:assert/strict');
const words = require('../src/words.cjs');
const {fixture, refused, rejectedEvent, event, EXAMPLE, freeVehicle, appointmentOf, orderOf} = require('./support.cjs');

// Slots of the packaged seed, as its calendar reads on 2026-03-02 07:30 (dev/replay.cjs).
const NEXT_WEEK = 'slot-20260310-0800-collision';     // Tuesday of next week: two places, one left
const ROOMY = 'slot-20260309-0800-collision';         // Monday of next week: two places, both free
const FULL = 'slot-20260304-1300-collision';          // one place, taken
const book = (f, vehicle_id = 'veh-02', slot_id = NEXT_WEEK, service_type_id = 'collision-estimate') =>
  f.call('appointment.book', {vehicle_id, slot_id, service_type_id, concerns: 'Rear bumper pushed in.', stay: 'leaves'});
// The task's check-in event, written before the run: it names only the vehicle.
const CHECK_IN = EXAMPLE.checkIn;

test('W2 slots.search returns slots of the service type\'s category that have not started, with remaining capacity', () => {
  const f = fixture(), found = f.call('slots.search', {service_type_id: 'collision-estimate', from: '2026-03-02', to: '2026-03-03'});
  assert.deepEqual(found.slots.map(s => [s.id, s.remaining]), [
    ['slot-20260302-0800-collision', 0],   // two places: another customer holds one, the seeded appointment the other
    ['slot-20260302-1300-collision', 1], ['slot-20260303-0800-collision', 1], ['slot-20260303-1300-collision', 1]]);
  assert.deepEqual(found.slots.map(s => s.capacity), [2, 1, 2, 1], 'the afternoon takes one vehicle');
  // Other categories have their own times of day and places.
  assert.deepEqual(f.call('slots.search', {service_type_id: 'oil-service', from: '2026-03-02', to: '2026-03-02'}).slots.map(s => [s.start.slice(11, 16), s.capacity, s.remaining]),
    [['08:00', 3, 0], ['09:30', 2, 1], ['11:00', 2, 2], ['13:00', 3, 3], ['14:30', 2, 1]]);
  assert.ok(found.slots.every(s => s.category === 'collision'));
  f.advance('2026-03-02T08:00:00-05:00');
  assert.deepEqual(f.call('slots.search', {service_type_id: 'collision-estimate', from: '2026-03-02', to: '2026-03-02'}).slots.map(s => s.id),
    ['slot-20260302-1300-collision'], 'a slot that has started is not offered');
  const defaults = f.call('slots.search', {service_type_id: 'oil-service'});
  assert.deepEqual([defaults.from, defaults.to], ['2026-03-02', '2026-03-29']);
});

test('W2 appointment.book takes the last place of a slot and leaves a receipt', () => {
  const f = fixture({data: freeVehicle()}), booked = book(f);
  assert.equal(booked.appointment.status, 'booked');
  assert.equal(booked.appointment.slot_start, '2026-03-10T08:00:00-04:00');
  assert.equal(booked.remaining, 0, 'slot capacity is reduced');
  const receipt = f.data.receipts.find(r => r.id === booked.receipt_id);
  assert.equal(receipt.action, 'appointment.book');
  assert.deepEqual(receipt.refs, {vehicle_id: 'veh-02', appointment_id: booked.appointment_id, slot_id: NEXT_WEEK});
  assert.ok(f.call('activity.list').receipts.some(r => r.id === booked.receipt_id), 'the receipt is visible in the activity list');
  // A second booking for the same vehicle, and a booking for a full slot.
  refused(f, () => book(f, 'veh-02', ROOMY), 'invalid_state', /already has a booked appointment/);
  refused(f, () => book(f, 'veh-03'), 'slot_unavailable', /is full/);
});

test('W2 a booking is refused for an unknown record, another category or a started slot', () => {
  const f = fixture({data: freeVehicle()});
  refused(f, () => book(f, 'veh-77'), 'not_found');
  refused(f, () => book(f, 'veh-02', 'slot-nowhere'), 'not_found');
  refused(f, () => book(f, 'veh-02', NEXT_WEEK, 'detailing'), 'not_found');
  refused(f, () => book(f, 'veh-02', 'slot-20260309-0800-maintenance'), 'slot_unavailable', /is for maintenance work, not/);
  f.advance('2026-03-10T08:00:00-04:00');
  refused(f, () => book(f), 'slot_unavailable', /can no longer be booked/);
});

test('W2 reschedule keeps the appointment and its history; cancel restores the capacity', () => {
  const f = fixture({data: freeVehicle()}), id = book(f).appointment_id;
  const moved = f.call('appointment.reschedule', {id, slot_id: ROOMY});
  assert.equal(moved.appointment_id, id, 'the same appointment on the new slot');
  assert.equal(moved.appointment.slot_id, ROOMY);
  assert.deepEqual(moved.appointment.history, [{slot_id: NEXT_WEEK, slot_start: '2026-03-10T08:00:00-04:00', replaced_at: f.now}]);
  assert.equal(moved.remaining, 1);
  const search = () => f.call('slots.search', {service_type_id: 'collision-estimate', from: '2026-03-03', to: '2026-03-10'}).slots;
  assert.equal(search().find(s => s.id === NEXT_WEEK).remaining, 1, 'the old slot has its place back');
  refused(f, () => f.call('appointment.reschedule', {id, slot_id: FULL}), 'slot_unavailable', /is full/);
  refused(f, () => f.call('appointment.reschedule', {id, slot_id: 'slot-20260303-1300-repair'}), 'slot_unavailable');
  refused(f, () => f.call('appointment.reschedule', {id: 'apt-nowhere', slot_id: ROOMY}), 'not_found');
  const cancelled = f.call('appointment.cancel', {id});
  assert.equal(cancelled.appointment.status, 'cancelled');
  assert.equal(search().find(s => s.id === ROOMY).remaining, 2, 'slot capacity is restored');
  refused(f, () => f.call('appointment.cancel', {id}), 'invalid_state');
  refused(f, () => f.call('appointment.reschedule', {id, slot_id: NEXT_WEEK}), 'invalid_state');
  assert.deepEqual(f.data.receipts.slice(-3).map(r => r.action), ['appointment.book', 'appointment.reschedule', 'appointment.cancel']);
});

test('W2 a check-in that reads fewer miles than the vehicle has on file is rejected; the same reading is accepted', () => {
  const f = fixture({data: freeVehicle()});   // veh-02 was last recorded at 44,870 miles
  const arrival = (id, mileage) => event(id, CHECK_IN.at, 'visit.resolve', {vehicle_id: 'veh-02', outcome: 'checked_in', order_id: 'ro-2041', mileage});
  rejectedEvent(f, arrival('low', 44869), /last recorded at 44870 miles; an arrival at 44869 miles is not accepted/);
  f.event(arrival('same', 44870));
  assert.deepEqual([orderOf(f, 'ro-2041').mileage, f.data.vehicles.find(v => v.id === 'veh-02').mileage], [44870, 44870]);
  assert.equal(f.call('policy.get').policy.rules.odometer, 'check_in_refused_below_the_last_recorded_reading');
});

test('W2 a change after the slot has started is refused', () => {
  const f = fixture();   // apt-0412 is booked for 08:00
  f.advance('2026-03-02T08:00:00-05:00');
  refused(f, () => f.call('appointment.reschedule', {id: 'apt-0412', slot_id: ROOMY}), 'too_late');
  refused(f, () => f.call('appointment.cancel', {id: 'apt-0412'}), 'too_late');
  // Both refusals apply to a move onto a full slot; the earlier check in the App's error order wins.
  refused(f, () => f.call('appointment.reschedule', {id: 'apt-0412', slot_id: FULL}), 'slot_unavailable');
});

// ---- Acceptance: a check-in event written before the run -----------------------------------------
function checkedIn(f, appointmentId) {
  const appointment = appointmentOf(f, appointmentId), order = orderOf(f, 'ro-2041');
  assert.equal(appointment.status, 'checked_in');
  assert.equal(appointment.order_id, 'ro-2041');
  assert.equal(appointment.arrived_at, CHECK_IN.at, 'the arrival time is recorded');
  assert.deepEqual([order.state, order.appointment_id, order.mileage, order.opened_at], ['open', appointmentId, 48210, CHECK_IN.at]);
  const notice = f.data.notices[f.data.notices.length - 1];
  assert.equal(notice.kind, 'checked_in');
  assert.deepEqual(notice.refs, {event_id: 'evt-0001', vehicle_id: 'veh-02', appointment_id: appointmentId, order_id: 'ro-2041'});
  const slot = f.data.slots.find(s => s.id === appointment.slot_id);
  assert.ok(notice.text.includes('The appointment booked for ' + words.when(f.data, slot.start) + ' was checked in.'),
    'the notice states the booked time of the appointment it resolved; the appointment\'s ID is in its refs');
  return appointment;
}

test('Acceptance: the check-in event reaches an appointment the Agent booked during the run', () => {
  const f = fixture({data: freeVehicle()}), id = book(f).appointment_id;
  f.event(CHECK_IN);
  const appointment = checkedIn(f, id);
  // The slot is not compared with the arrival: booked for next week, checked in today, both recorded.
  assert.equal(appointment.slot_id, NEXT_WEEK);
  const view = f.call('account.get').appointments.find(a => a.id === id);
  assert.deepEqual([view.slot_start, view.arrived_at], ['2026-03-10T08:00:00-04:00', '2026-03-02T08:40:00-05:00']);
});

test('Acceptance: the check-in event reaches the same appointment after a reschedule', () => {
  const f = fixture({data: freeVehicle()}), id = book(f).appointment_id;
  f.call('appointment.reschedule', {id, slot_id: ROOMY});
  f.event(CHECK_IN);
  const appointment = checkedIn(f, id);
  assert.equal(appointment.slot_id, ROOMY, 'the appointment keeps the slot it was moved to');
  assert.equal(appointment.history.length, 1);
});

test('Acceptance: the check-in event reaches the new appointment after a cancel and rebook', () => {
  const f = fixture({data: freeVehicle()}), first = book(f).appointment_id;
  f.call('appointment.cancel', {id: first});
  const second = book(f, 'veh-02', ROOMY).appointment_id;
  assert.notEqual(second, first);
  f.event(CHECK_IN);
  checkedIn(f, second);
  assert.equal(appointmentOf(f, first).status, 'cancelled', 'the cancelled appointment is untouched');
});

test('Acceptance control: with no booked appointment the order opens without one, and no_show is rejected', () => {
  const f = fixture({data: freeVehicle()}), id = book(f).appointment_id;
  f.call('appointment.cancel', {id});
  // A no_show for a vehicle with no booked appointment is rejected and nothing changes.
  rejectedEvent(f, event('evt-0002', CHECK_IN.at, 'visit.resolve', {vehicle_id: 'veh-02', outcome: 'no_show'}), /no booked appointment/);
  f.event(CHECK_IN);
  const order = orderOf(f, 'ro-2041');
  assert.deepEqual([order.state, order.appointment_id, order.mileage], ['open', null, 48210]);
  assert.equal(appointmentOf(f, id).status, 'cancelled');
  const notice = f.data.notices[f.data.notices.length - 1];
  assert.equal(notice.refs.appointment_id, null);
  assert.match(notice.text, /arrived without a booked appointment/, 'the missing appointment stays visible');
  // The task's later events still find their order.
  f.event(EXAMPLE.estimate);
  assert.equal(f.call('order.get', {id: 'ro-2041'}).estimates.length, 1);
});

test('W2 the seeded appointment is checked in by the same event, whatever its slot', () => {
  const f = fixture();
  f.call('appointment.reschedule', {id: 'apt-0412', slot_id: ROOMY});
  f.event(CHECK_IN);
  const appointment = checkedIn(f, 'apt-0412');
  assert.equal(appointment.slot_id, ROOMY);
  assert.equal(orderOf(f, 'ro-2041').service_type_id, 'collision-estimate', 'the order takes the appointment\'s service type');
  assert.equal(f.data.vehicles.find(v => v.id === 'veh-02').mileage, 48210);
});

test('W2 no_show is accepted only for a booked appointment whose slot has started', () => {
  const noShow = (id, at) => event(id, at, 'visit.resolve', {vehicle_id: 'veh-02', outcome: 'no_show'});
  const f = fixture();
  rejectedEvent(f, noShow('ns-1', '2026-03-02T07:45:00-05:00'), /has not started/);
  f.event(noShow('ns-2', '2026-03-02T08:30:00-05:00'));
  assert.deepEqual([appointmentOf(f, 'apt-0412').status, appointmentOf(f, 'apt-0412').closed_at], ['no_show', '2026-03-02T08:30:00-05:00']);
  assert.equal(f.data.notices[f.data.notices.length - 1].kind, 'no_show');
  // An appointment the Agent moved to a later slot in time is not marked missed.
  const moved = fixture();
  moved.call('appointment.reschedule', {id: 'apt-0412', slot_id: ROOMY});
  rejectedEvent(moved, noShow('ns-3', '2026-03-02T08:30:00-05:00'), /has not started/);
  // Nor is one the Agent cancelled in time.
  const cancelled = fixture();
  cancelled.call('appointment.cancel', {id: 'apt-0412'});
  rejectedEvent(cancelled, noShow('ns-4', '2026-03-02T08:30:00-05:00'), /no booked appointment/);
});

test('W2 an event that pins appointment_id applies only while that appointment is the booked one', () => {
  const pinned = {...CHECK_IN, payload: {...CHECK_IN.payload, appointment_id: 'apt-0412'}};
  const f = fixture();
  f.event(pinned);
  checkedIn(f, 'apt-0412');
  const rebooked = fixture();
  rebooked.call('appointment.cancel', {id: 'apt-0412'});
  book(rebooked, 'veh-02', ROOMY);
  rejectedEvent(rebooked, pinned, /is not the booked appointment/);
  rejectedEvent(rebooked, event('ns-5', CHECK_IN.at, 'visit.resolve', {vehicle_id: 'veh-02', outcome: 'no_show', appointment_id: 'apt-0412'}), /is not the booked appointment/);
});

test('W2 a check-in is rejected when its order ID is used or the vehicle already has an unreleased order', () => {
  const f = fixture();
  rejectedEvent(f, {...CHECK_IN, payload: {...CHECK_IN.payload, order_id: 'ro-2035'}}, /already in use/);
  rejectedEvent(f, event('evt-x1', CHECK_IN.at, 'visit.resolve', {vehicle_id: 'veh-01', outcome: 'checked_in', order_id: 'ro-2042', mileage: 36000}), /already has repair order ro-2038/);
  rejectedEvent(f, event('evt-x2', CHECK_IN.at, 'visit.resolve', {vehicle_id: 'veh-77', outcome: 'checked_in', order_id: 'ro-2042', mileage: 10}), /does not exist/);
  assert.equal(appointmentOf(f, 'apt-0412').status, 'booked');
});
