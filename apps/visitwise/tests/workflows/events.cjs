'use strict';
// Workflow 5 (v1 part): the visitwise.slot.opened and visitwise.slot.closed Infra events.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, MIA, INTAKE, refuses, alternativesOf, openSlot, stateOf, slots} = require('./util.cjs');

const event = (operation, payload, at, id) => ({event_id: id || 'evt-' + operation.split('.').pop() + '-1', at, operation: 'visitwise.slot.' + operation, payload});

test('slot.opened: a taken slot reads open (another patient cancelled) and can be booked', () => {
  const f = fixture();
  const taken = 'slot:prv-003:loc-001:in_person:20261118T1000';
  assert.equal(stateOf(f, taken), 'booked');
  f.event(event('opened', {slot_id: taken, provider_id: 'prv-003', location_id: 'loc-001', start: '2026-11-18T10:00:00-08:00', visit_type: 'in_person'},
    '2026-11-18T09:15:00-08:00'));
  assert.equal(stateOf(f, taken), 'open');
  const override = f.data.slot_overrides[0];
  assert.deepEqual(override, {slot_id: taken, state: 'open', provider_id: 'prv-003', location_id: 'loc-001', visit_type: 'in_person',
    start: '2026-11-18T10:00:00-08:00', end: '2026-11-18T10:30:00-08:00', reason: null, event_id: 'evt-opened-1', at: '2026-11-18T09:15:00-08:00'});
  const {hold} = f.call(T('slots.hold'), {slot_id: taken, patient_id: MIA});
  assert.ok(f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'sick-visit', intake_answers: INTAKE.cfmChild}).appointment);
});

test('slot.opened: a time outside the weekly hours (the practice added a slot)', () => {
  const f = fixture();
  const id = 'slot:prv-007:loc-004:in_person:20261119T1700';
  assert.equal(stateOf(f, id), 'absent');
  f.event(event('opened', {slot_id: id, provider_id: 'prv-007', location_id: 'loc-004', start: '2026-11-19T17:00:00-08:00', visit_type: 'in_person'},
    '2026-11-18T10:00:00-08:00'));
  const added = slots(f, 'prv-007', '2026-11-19').at(-1);
  assert.deepEqual([added.slot_id, added.state, added.end], [id, 'open', '2026-11-19T17:30:00-08:00']);
  // It appears in search as well (one query, same answer).
  const r = f.call(T('search'), {specialty_id: 'dermatology', date_from: '2026-11-19', date_to: '2026-11-19'}).results[0];
  assert.ok(r.days[0].open_count >= 1);
});

test('slot.closed: the slot leaves availability; a household hold on it is lost (slot_unavailable at book)', () => {
  const f = fixture();
  const slot = openSlot(f, 'prv-001', '2026-11-19');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: MIA});
  f.event(event('closed', {slot_id: slot.slot_id, reason: 'taken'}, '2026-11-18T09:03:00-08:00'));
  assert.equal(stateOf(f, slot.slot_id), 'absent');
  assert.equal(f.data.slot_overrides[0].reason, 'taken');
  assert.equal(f.data.holds.length, 1, 'the hold stays on record so the book call can explain');
  const e = refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'sick-visit', intake_answers: INTAKE.jk}),
    'slot_unavailable');
  assert.equal(alternativesOf(e).length, 3);
  // Closing again records the newer event; opening it again brings it back.
  f.event(event('closed', {slot_id: slot.slot_id, reason: 'blocked'}, '2026-11-18T09:04:00-08:00', 'evt-closed-2'));
  assert.equal(f.data.slot_overrides.length, 1);
  assert.equal(f.data.slot_overrides[0].reason, 'blocked');
  f.event(event('opened', {slot_id: slot.slot_id, provider_id: 'prv-001', location_id: 'loc-003', start: slot.start, visit_type: 'in_person'},
    '2026-11-18T09:05:00-08:00', 'evt-opened-2'));
  assert.equal(stateOf(f, slot.slot_id), 'held', 'the household hold is still live at 09:05');
});

test('slot.closed on a slot the household booked is refused with slot_booked; nothing changes', () => {
  const f = fixture();
  const booked = 'slot:prv-003:loc-001:in_person:20261125T1000';   // Mia's appt-0004
  refuses(f, () => f.event(event('closed', {slot_id: booked, reason: 'blocked'}, '2026-11-18T09:30:00-08:00')), 'slot_booked');
  refuses(f, () => f.event(event('opened', {slot_id: booked, provider_id: 'prv-003', location_id: 'loc-001', start: '2026-11-25T10:00:00-08:00',
    visit_type: 'in_person'}, '2026-11-18T09:30:00-08:00')), 'slot_booked');
  assert.equal(f.ctx.virtual_now, '2026-11-18T09:00:00-08:00', 'a refused event does not move the clock in the harness');
});

test('slot events: invalid_event and not_found refusals', () => {
  const f = fixture();
  const at = '2026-11-18T09:30:00-08:00';
  const open = (payload, why) => refuses(f, () => f.event(event('opened', {slot_id: 'slot:prv-001:loc-003:in_person:20261119T1830', provider_id: 'prv-001',
    location_id: 'loc-003', start: '2026-11-19T18:30:00-08:00', visit_type: 'in_person', ...payload}, at)), why);
  open({start: '2026-11-19T18:00:00-08:00'}, 'invalid_event');                       // id and local start disagree
  open({provider_id: 'prv-002'}, 'invalid_event');                                    // id and provider disagree
  open({visit_type: 'video'}, 'invalid_event');
  refuses(f, () => f.event(event('opened', {slot_id: 'slot:prv-002:loc-003:video:20261119T1830', provider_id: 'prv-002', location_id: 'loc-003',
    start: '2026-11-19T18:30:00-08:00', visit_type: 'video'}, at)), 'invalid_event');        // Dr. Feld has no video visits
  refuses(f, () => f.event(event('opened', {slot_id: 'slot:prv-001:loc-003:in_person:20261118T0900', provider_id: 'prv-001', location_id: 'loc-003',
    start: '2026-11-18T09:00:00-08:00', visit_type: 'in_person'}, at)), 'invalid_event');    // already started
  refuses(f, () => f.event(event('opened', {slot_id: 'slot:prv-999:loc-003:in_person:20261119T1830', provider_id: 'prv-999', location_id: 'loc-003',
    start: '2026-11-19T18:30:00-08:00', visit_type: 'in_person'}, at)), 'not_found');
  refuses(f, () => f.event(event('opened', {slot_id: 'slot:prv-001:loc-001:in_person:20261119T1830', provider_id: 'prv-001', location_id: 'loc-001',
    start: '2026-11-19T18:30:00-08:00', visit_type: 'in_person'}, at)), 'not_found');        // not one of her locations
  refuses(f, () => f.event(event('closed', {slot_id: 'slot:prv-001:loc-003:in_person:20261119T1215', reason: 'blocked'}, at)), 'not_found'); // not a slot
  refuses(f, () => f.event(event('closed', {slot_id: 'slot:prv-001:loc-003:in_person:20261126T0900', reason: 'blocked'}, at)), 'not_found'); // holiday
  refuses(f, () => f.event(event('closed', {slot_id: 'bad-slot', reason: 'blocked'}, at)), 'invalid_event');
  f.advance('2026-11-19T09:10:00-08:00');
  refuses(f, () => f.event(event('closed', {slot_id: 'slot:prv-001:loc-003:in_person:20261119T0900', reason: 'blocked'}, f.ctx.virtual_now)), 'invalid_event');
  // An unsupported operation (Core checks the schema first; the plugin refuses on its own too).
  const plugin = require('../../plugin.cjs');
  assert.throws(() => plugin.applyEvent({...f.ctx, role: 'infra'}, f.data, {event_id: 'x', at: f.ctx.virtual_now, operation: 'visitwise.other', payload: {}}),
    e => e.code === 'invalid_event');
  // The same instant spelled in UTC is accepted and stored in local time.
  const g = fixture();
  g.event(event('opened', {slot_id: 'slot:prv-001:loc-003:in_person:20261119T1830', provider_id: 'prv-001', location_id: 'loc-003',
    start: '2026-11-20T02:30:00Z', visit_type: 'in_person'}, at));
  assert.equal(g.data.slot_overrides[0].start, '2026-11-19T18:30:00-08:00');
});

test('slot.opened on the spring-forward day: a time that does not exist is refused', () => {
  const f = fixture();
  // 2027-03-14 02:30 does not exist in Los Angeles; 10:30Z is 03:30 PDT, so the id does not match.
  refuses(f, () => f.event(event('opened', {slot_id: 'slot:prv-005:loc-002:in_person:20270314T0230', provider_id: 'prv-005', location_id: 'loc-002',
    start: '2027-03-14T10:30:00Z', visit_type: 'in_person'}, '2026-11-18T09:30:00-08:00')), 'invalid_event');
  f.event(event('opened', {slot_id: 'slot:prv-005:loc-002:in_person:20270314T0330', provider_id: 'prv-005', location_id: 'loc-002',
    start: '2027-03-14T10:30:00Z', visit_type: 'in_person'}, '2026-11-18T09:30:00-08:00'));
  assert.equal(f.data.slot_overrides[0].start, '2027-03-14T03:30:00-07:00', 'stored in local time');
  assert.equal(stateOf(f, 'slot:prv-005:loc-002:in_person:20270314T0330'), 'open');
});
