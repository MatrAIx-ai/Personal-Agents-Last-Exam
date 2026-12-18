'use strict';
// Hold status (visitwise.holds.get), the household's active holds and virtual clock in visitwise.household.get, and
// the provider fields embedded in appointments. These reads were added for the GUI; every older field is unchanged.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, MIA, INTAKE, refuses, alternativesOf, slots, openSlot, stateOf, holdAndBook} = require('./util.cjs');

const MIA_BOOKING = {patient_id: MIA, visit_reason_id: 'well-child-checkup', intake_answers: INTAKE.cfmChild};
const holdOf = (f, id) => f.call(T('holds.get'), {hold_id: id}).hold;
const activeIds = f => f.call(T('household.get')).holds.map(h => h.hold_id);

test('holds.get: an active hold reads as its receipt plus status; it expires at read time; household.get lists active holds', () => {
  const f = fixture();
  const first = f.call(T('slots.hold'), {slot_id: openSlot(f, 'prv-003', '2026-11-20').slot_id, patient_id: MIA}).hold;
  f.minutes(2);
  const second = f.call(T('slots.hold'), {slot_id: openSlot(f, 'prv-007', '2026-11-19').slot_id}).hold;
  assert.deepEqual(holdOf(f, first.hold_id), {...first, status: 'active', released_at: null, appointment_id: null, slot_unavailable_reason: null});
  assert.equal(holdOf(f, second.hold_id).patient_id, null, 'a hold made without a patient');
  const household = f.call(T('household.get'));
  assert.deepEqual(household.holds, [holdOf(f, first.hold_id), holdOf(f, second.hold_id)], 'oldest first, same shape as holds.get');

  f.advance('2026-11-18T09:10:00-08:00');   // the first hold's expires_at
  assert.equal(holdOf(f, first.hold_id).status, 'expired');
  assert.equal(holdOf(f, second.hold_id).status, 'active');
  assert.deepEqual(activeIds(f), [second.hold_id]);
  assert.equal(stateOf(f, first.slot_id), 'open', 'an expired hold no longer holds its slot');
  f.advance('2026-11-18T09:12:00-08:00');
  assert.deepEqual(activeIds(f), []);
  assert.equal(f.data.holds.length, 2, 'expiry writes nothing; both holds stay on record');
  refuses(f, () => f.call(T('appointments.book'), {hold_id: first.hold_id, ...MIA_BOOKING}), 'hold_expired');
  refuses(f, () => f.call(T('holds.get'), {hold_id: 'hold-0999'}), 'not_found');
  assert.throws(() => f.call(T('holds.get'), {}), /Input schema/, 'hold_id is required');
});

test('holds.get: released and booked holds keep that status after their expiry time; ended holds cannot be reused', () => {
  const f = fixture();
  // Released while active.
  const slot = openSlot(f, 'prv-007', '2026-11-19');
  const released = f.call(T('slots.hold'), {slot_id: slot.slot_id}).hold;
  f.minutes(3);
  f.call(T('slots.release'), {hold_id: released.hold_id});
  assert.deepEqual(holdOf(f, released.hold_id), {...released, status: 'released', released_at: '2026-11-18T09:03:00-08:00', appointment_id: null,
    slot_unavailable_reason: null});
  assert.equal(stateOf(f, slot.slot_id), 'open');
  assert.deepEqual(activeIds(f), []);
  // Released after it expired.
  const late = f.call(T('slots.hold'), {slot_id: slot.slot_id}).hold;
  assert.equal(late.hold_id, 'hold-0002');
  f.minutes(15);
  assert.equal(holdOf(f, late.hold_id).status, 'expired');
  f.call(T('slots.release'), {hold_id: late.hold_id});
  assert.deepEqual([holdOf(f, late.hold_id).status, holdOf(f, late.hold_id).released_at], ['released', '2026-11-18T09:18:00-08:00']);
  // Booked.
  const {hold, booked} = holdAndBook(f, openSlot(f, 'prv-003', '2026-11-20').slot_id, MIA_BOOKING);
  const appointmentId = booked.appointment.id;
  assert.deepEqual(holdOf(f, hold.hold_id), {...hold, status: 'booked', released_at: null, appointment_id: appointmentId,
    slot_unavailable_reason: 'booked_by_household'});
  f.minutes(30);
  assert.equal(holdOf(f, hold.hold_id).status, 'booked', 'still booked after its expiry time');
  assert.equal(f.call(T('appointments.get'), {appointment_id: appointmentId}).appointment.slot_id, hold.slot_id);
  assert.deepEqual(activeIds(f), []);
  // Ended holds are not_found to release and book, as before they were kept on record.
  const again = refuses(f, () => f.call(T('slots.release'), {hold_id: hold.hold_id}), 'not_found');
  assert.match(again.message, new RegExp('already booked as ' + appointmentId));
  assert.match(refuses(f, () => f.call(T('slots.release'), {hold_id: released.hold_id}), 'not_found').message, /was released at/);
  refuses(f, () => f.call(T('appointments.book'), {hold_id: released.hold_id, ...MIA_BOOKING}), 'not_found');
  refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, ...MIA_BOOKING}), 'not_found');
  // The released slot can be held again under a new id; only that hold is active.
  const fresh = f.call(T('slots.hold'), {slot_id: openSlot(f, 'prv-007', '2026-11-19').slot_id}).hold;
  assert.equal(fresh.hold_id, 'hold-0004');
  assert.deepEqual(activeIds(f), [fresh.hold_id]);
  assert.deepEqual(f.data.holds.map(h => h.id), ['hold-0001', 'hold-0002', 'hold-0003', 'hold-0004']);
});

test('holds.get: a hold on a slot the practice then closed stays active until it expires; booking it is slot_unavailable', () => {
  const f = fixture();
  const slot = openSlot(f, 'prv-001', '2026-11-19');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id});
  f.event({event_id: 'evt-close-held', at: '2026-11-18T09:01:00-08:00', operation: T('slot.closed'), payload: {slot_id: slot.slot_id, reason: 'taken'}});
  assert.equal(holdOf(f, hold.hold_id).status, 'active');
  assert.deepEqual(activeIds(f), [hold.hold_id]);
  refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, ...MIA_BOOKING, intake_answers: INTAKE.jk}), 'slot_unavailable');
});

test('household.get: today and virtual_now follow the virtual clock, in Los Angeles time', () => {
  const f = fixture();
  const at = () => { const h = f.call(T('household.get')); return [h.today, h.virtual_now]; };
  assert.deepEqual(at(), ['2026-11-18', '2026-11-18T09:00:00-08:00']);
  assert.equal(f.call(T('search')).filters_applied.date_from, f.call(T('household.get')).today, 'the date search defaults to');
  f.advance('2026-11-19T07:59:00.000Z');   // Core may pass UTC; the read spells it in local time
  assert.deepEqual(at(), ['2026-11-18', '2026-11-18T23:59:00-08:00']);
  f.advance('2026-11-19T08:00:00Z');
  assert.deepEqual(at(), ['2026-11-19', '2026-11-19T00:00:00-08:00']);
  const summer = fixture({now: '2027-03-14T10:00:00Z'});   // the spring-forward day, 03:00 daylight time
  const h = summer.call(T('household.get'));
  assert.deepEqual([h.today, h.virtual_now], ['2027-03-14', '2027-03-14T03:00:00-07:00']);
});

test('appointments: the embedded provider carries gender and the same avatar_seed as providers.get', () => {
  const f = fixture();
  const {booked} = holdAndBook(f, openSlot(f, 'prv-003', '2026-11-20').slot_id, MIA_BOOKING);
  const list = f.call(T('appointments.list'), {when: 'all'}).appointments;
  assert.ok(list.length >= 7);
  for (const a of [...list, booked.appointment, f.call(T('appointments.get'), {appointment_id: 'appt-0004'}).appointment]) {
    const profile = f.call(T('providers.get'), {provider_id: a.provider.id}).provider;
    assert.deepEqual(Object.keys(a.provider), ['id', 'display_name', 'credential', 'gender', 'avatar_seed', 'primary_specialty']);
    assert.deepEqual([a.provider.gender, a.provider.avatar_seed], [profile.gender, profile.avatar_seed], a.id);
  }
  assert.ok(new Set(list.map(a => a.provider.gender)).size > 1, 'the fixture has providers of more than one gender');
});

test('slot_unavailable names its cause, and holds.get shows the same code: taken, blocked_by_practice and the rest', () => {
  const f = fixture();
  const reasonOf = error => { const m = / Reason: ([a-z_]+)\. /.exec(error.message); assert.ok(m, error.message); return m[1]; };
  const close = (slotId, reason, at) => f.event({event_id: 'evt-close-' + reason, at, operation: T('slot.closed'), payload: {slot_id: slotId, reason}});
  const [blockedSlot, takenSlot] = slots(f, 'prv-001', '2026-11-19', {state: 'open'});
  const blocked = f.call(T('slots.hold'), {slot_id: blockedSlot.slot_id, patient_id: MIA}).hold;
  const taken = f.call(T('slots.hold'), {slot_id: takenSlot.slot_id, patient_id: MIA}).hold;
  assert.deepEqual([holdOf(f, blocked.hold_id).slot_unavailable_reason, holdOf(f, taken.hold_id).slot_unavailable_reason], [null, null]);
  close(blockedSlot.slot_id, 'blocked', '2026-11-18T09:01:00-08:00');
  close(takenSlot.slot_id, 'taken', '2026-11-18T09:02:00-08:00');
  assert.deepEqual([holdOf(f, blocked.hold_id).status, holdOf(f, blocked.hold_id).slot_unavailable_reason], ['active', 'blocked_by_practice']);
  assert.equal(holdOf(f, taken.hold_id).slot_unavailable_reason, 'taken');
  assert.deepEqual(f.call(T('household.get')).holds.map(h => h.slot_unavailable_reason), ['blocked_by_practice', 'taken']);
  const book = hold => refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, ...MIA_BOOKING, intake_answers: INTAKE.jk}), 'slot_unavailable');
  const e1 = book(blocked), e2 = book(taken);
  assert.equal(reasonOf(e1), 'blocked_by_practice');
  assert.match(e1.message, /^The held slot is no longer available\. The practice blocked this time\. Reason: blocked_by_practice\. /);
  assert.equal(reasonOf(e2), 'taken');
  assert.equal(alternativesOf(e1).length, 3, 'the alternatives still end the message');
  assert.ok(![blockedSlot.slot_id, takenSlot.slot_id].some(id => alternativesOf(e1).includes(id)), 'closed slots are not offered');

  // Holding a slot that is not open: held by the household, booked by the household, or taken by another patient.
  const g = fixture();
  const mine = g.call(T('slots.hold'), {slot_id: openSlot(g, 'prv-003', '2026-11-20').slot_id}).hold;
  assert.equal(reasonOf(refuses(g, () => g.call(T('slots.hold'), {slot_id: mine.slot_id}), 'slot_unavailable')), 'held_by_household');
  assert.equal(reasonOf(refuses(g, () => g.call(T('slots.hold'), {slot_id: 'slot:prv-004:loc-001:in_person:20261118T1100'}), 'slot_unavailable')), 'booked_by_household');
  const household = new Set(g.call(T('appointments.list'), {when: 'all'}).appointments.map(a => a.slot_id));
  const other = slots(g, 'prv-001', '2026-11-19', {state: 'booked'}).find(s => !household.has(s.slot_id));
  assert.ok(other, 'a slot another patient booked (computed occupancy)');
  assert.equal(reasonOf(refuses(g, () => g.call(T('slots.hold'), {slot_id: other.slot_id}), 'slot_unavailable')), 'taken');

  // A booked hold's slot is its own appointment's; an expired hold reads null while the slot is open, started once it begins.
  const h = fixture();
  const {hold: used} = holdAndBook(h, openSlot(h, 'prv-003', '2026-11-20').slot_id, MIA_BOOKING);
  assert.equal(h.call(T('holds.get'), {hold_id: used.hold_id}).hold.slot_unavailable_reason, 'booked_by_household');
  const soon = h.call(T('slots.hold'), {slot_id: openSlot(h, 'prv-004', '2026-11-18').slot_id}).hold;
  assert.ok(soon.start > '2026-11-18T09:15', soon.start);
  h.advance('2026-11-18T09:15:00-08:00');
  const expired = h.call(T('holds.get'), {hold_id: soon.hold_id}).hold;
  assert.deepEqual([expired.status, expired.slot_unavailable_reason], ['expired', null]);
  h.advance(soon.start);
  assert.equal(h.call(T('holds.get'), {hold_id: soon.hold_id}).hold.slot_unavailable_reason, 'started');
});
