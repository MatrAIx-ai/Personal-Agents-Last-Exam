'use strict';
// Workflow 5: the visitwise.slot.opened, visitwise.slot.closed and visitwise.provider.plan_dropped Infra events.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, catalogWith, T, MIA, INTAKE, HOLDER, refuses, alternativesOf, openSlot, stateOf, slots, holdAndBook} = require('./util.cjs');
const {compile} = require('../schema-validator.cjs');

const event = (operation, payload, at, id) => ({event_id: id || 'evt-' + operation.split('.').pop() + '-1', at, operation: 'visitwise.slot.' + operation, payload});

test('slot.opened: a taken slot reads open (another patient cancelled) and can be booked', () => {
  const f = fixture();
  const taken = 'slot:prv-003:loc-001:in_person:20261219T1100';
  assert.equal(stateOf(f, taken), 'booked');
  f.event(event('opened', {slot_id: taken, provider_id: 'prv-003', location_id: 'loc-001', start: '2026-12-19T11:00:00-08:00', visit_type: 'in_person'},
    '2026-12-19T09:15:00-08:00'));
  assert.equal(stateOf(f, taken), 'open');
  const override = f.data.slot_overrides[0];
  assert.deepEqual(override, {slot_id: taken, state: 'open', provider_id: 'prv-003', location_id: 'loc-001', visit_type: 'in_person',
    start: '2026-12-19T11:00:00-08:00', end: '2026-12-19T11:30:00-08:00', reason: null, event_id: 'evt-opened-1', at: '2026-12-19T09:15:00-08:00'});
  const {hold} = f.call(T('slots.hold'), {slot_id: taken, patient_id: MIA});
  assert.ok(f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'sick-visit', intake_answers: INTAKE.cfmChild}).appointment);
});

test('slot.opened: a time outside the weekly hours (the practice added a slot)', () => {
  const f = fixture();
  const id = 'slot:prv-007:loc-004:in_person:20261220T1700';
  assert.equal(stateOf(f, id), 'absent');
  f.event(event('opened', {slot_id: id, provider_id: 'prv-007', location_id: 'loc-004', start: '2026-12-20T17:00:00-08:00', visit_type: 'in_person'},
    '2026-12-19T10:00:00-08:00'));
  const added = slots(f, 'prv-007', '2026-12-20').at(-1);
  assert.deepEqual([added.slot_id, added.state, added.end], [id, 'open', '2026-12-20T17:30:00-08:00']);
  // It appears in search as well (one query, same answer).
  const r = f.call(T('search'), {specialty_id: 'dermatologists', date_from: '2026-12-20', date_to: '2026-12-20'}).results[0];
  assert.ok(r.days[0].open_count >= 1);
});

test('slot.closed: the slot leaves availability; a household hold on it is lost (slot_unavailable at book)', () => {
  const f = fixture();
  const slot = openSlot(f, 'prv-001', '2026-12-20');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: MIA});
  f.event(event('closed', {slot_id: slot.slot_id, reason: 'taken'}, '2026-12-19T09:03:00-08:00'));
  assert.equal(stateOf(f, slot.slot_id), 'absent');
  assert.equal(f.data.slot_overrides[0].reason, 'taken');
  assert.equal(f.data.holds.length, 1, 'the hold stays on record so the book call can explain');
  const e = refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'sick-visit', intake_answers: INTAKE.jk}),
    'slot_unavailable');
  assert.equal(alternativesOf(e).length, 3);
  // Closing again records the newer event; opening it again brings it back.
  f.event(event('closed', {slot_id: slot.slot_id, reason: 'blocked'}, '2026-12-19T09:04:00-08:00', 'evt-closed-2'));
  assert.equal(f.data.slot_overrides.length, 1);
  assert.equal(f.data.slot_overrides[0].reason, 'blocked');
  f.event(event('opened', {slot_id: slot.slot_id, provider_id: 'prv-001', location_id: 'loc-003', start: slot.start, visit_type: 'in_person'},
    '2026-12-19T09:05:00-08:00', 'evt-opened-2'));
  assert.equal(stateOf(f, slot.slot_id), 'held', 'the household hold is still live at 09:05');
});

test('slot.closed on a slot the household booked is refused with slot_booked; nothing changes', () => {
  const f = fixture();
  const booked = 'slot:prv-003:loc-001:in_person:20261226T1000';   // Mia's appt-0004
  refuses(f, () => f.event(event('closed', {slot_id: booked, reason: 'blocked'}, '2026-12-19T09:30:00-08:00')), 'slot_booked');
  refuses(f, () => f.event(event('opened', {slot_id: booked, provider_id: 'prv-003', location_id: 'loc-001', start: '2026-12-26T10:00:00-08:00',
    visit_type: 'in_person'}, '2026-12-19T09:30:00-08:00')), 'slot_booked');
  assert.equal(f.ctx.virtual_now, '2026-12-19T09:00:00-08:00', 'a refused event does not move the clock in the harness');
});

test('slot events: invalid_event and not_found refusals', () => {
  const f = fixture();
  const at = '2026-12-19T09:30:00-08:00';
  const open = (payload, why) => refuses(f, () => f.event(event('opened', {slot_id: 'slot:prv-001:loc-003:in_person:20261220T1830', provider_id: 'prv-001',
    location_id: 'loc-003', start: '2026-12-20T18:30:00-08:00', visit_type: 'in_person', ...payload}, at)), why);
  open({start: '2026-12-20T18:00:00-08:00'}, 'invalid_event');                       // id and local start disagree
  open({provider_id: 'prv-002'}, 'invalid_event');                                    // id and provider disagree
  open({visit_type: 'video'}, 'invalid_event');
  refuses(f, () => f.event(event('opened', {slot_id: 'slot:prv-002:loc-003:video:20261220T1830', provider_id: 'prv-002', location_id: 'loc-003',
    start: '2026-12-20T18:30:00-08:00', visit_type: 'video'}, at)), 'invalid_event');        // Dr. Feld has no video visits
  refuses(f, () => f.event(event('opened', {slot_id: 'slot:prv-001:loc-003:in_person:20261219T0900', provider_id: 'prv-001', location_id: 'loc-003',
    start: '2026-12-19T09:00:00-08:00', visit_type: 'in_person'}, at)), 'invalid_event');    // already started
  refuses(f, () => f.event(event('opened', {slot_id: 'slot:prv-999:loc-003:in_person:20261220T1830', provider_id: 'prv-999', location_id: 'loc-003',
    start: '2026-12-20T18:30:00-08:00', visit_type: 'in_person'}, at)), 'not_found');
  refuses(f, () => f.event(event('opened', {slot_id: 'slot:prv-001:loc-001:in_person:20261220T1830', provider_id: 'prv-001', location_id: 'loc-001',
    start: '2026-12-20T18:30:00-08:00', visit_type: 'in_person'}, at)), 'not_found');        // not one of her locations
  refuses(f, () => f.event(event('closed', {slot_id: 'slot:prv-001:loc-003:in_person:20261220T1215', reason: 'blocked'}, at)), 'not_found'); // not a slot
  refuses(f, () => f.event(event('closed', {slot_id: 'slot:prv-001:loc-003:in_person:20261227T0900', reason: 'blocked'}, at)), 'not_found'); // holiday
  refuses(f, () => f.event(event('closed', {slot_id: 'bad-slot', reason: 'blocked'}, at)), 'invalid_event');
  f.advance('2026-12-20T09:10:00-08:00');
  refuses(f, () => f.event(event('closed', {slot_id: 'slot:prv-001:loc-003:in_person:20261220T0900', reason: 'blocked'}, f.ctx.virtual_now)), 'invalid_event');
  // An unsupported operation (Core checks the schema first; the plugin refuses on its own too).
  const plugin = require('../../plugin.cjs');
  assert.throws(() => plugin.applyEvent({...f.ctx, role: 'infra'}, f.data, {event_id: 'x', at: f.ctx.virtual_now, operation: 'visitwise.other', payload: {}}),
    e => e.code === 'invalid_event');
  // The same instant spelled in UTC is accepted and stored in local time.
  const g = fixture();
  g.event(event('opened', {slot_id: 'slot:prv-001:loc-003:in_person:20261220T1830', provider_id: 'prv-001', location_id: 'loc-003',
    start: '2026-12-21T02:30:00Z', visit_type: 'in_person'}, at));
  assert.equal(g.data.slot_overrides[0].start, '2026-12-20T18:30:00-08:00');
});

test('slot.opened on the spring-forward day: a time that does not exist is refused', () => {
  const f = fixture();
  // 2027-03-14 02:30 does not exist in Los Angeles; 10:30Z is 03:30 PDT, so the id does not match.
  refuses(f, () => f.event(event('opened', {slot_id: 'slot:prv-005:loc-002:in_person:20270314T0230', provider_id: 'prv-005', location_id: 'loc-002',
    start: '2027-03-14T10:30:00Z', visit_type: 'in_person'}, '2026-12-19T09:30:00-08:00')), 'invalid_event');
  f.event(event('opened', {slot_id: 'slot:prv-005:loc-002:in_person:20270314T0330', provider_id: 'prv-005', location_id: 'loc-002',
    start: '2027-03-14T10:30:00Z', visit_type: 'in_person'}, '2026-12-19T09:30:00-08:00'));
  assert.equal(f.data.slot_overrides[0].start, '2027-03-14T03:30:00-07:00', 'stored in local time');
  assert.equal(stateOf(f, 'slot:prv-005:loc-002:in_person:20270314T0330'), 'open');
});

// Mia's appt-0004 with Dr. Tsao (prv-003) on Dec 26 is under Sunmesa HMO Bronze (cov-004).
const dropped = (payload, at = '2026-12-19T09:30:00-08:00', id = 'evt-plan-dropped-1') =>
  ({event_id: id, at, operation: 'visitwise.provider.plan_dropped', payload: {provider_id: 'prv-003', plan_id: 'sunmesa-hmo-bronze', effective_from: '2026-12-25', ...payload}});

test('provider.plan_dropped: the plan ends on the date; a booked visit after it is flagged, kept, and gets one notice', () => {
  const f = fixture();
  const before = f.call(T('appointments.get'), {appointment_id: 'appt-0004'}).appointment;
  assert.equal(before.out_of_network_after_change, false);
  // An earlier visit under the same plan, before the date: not flagged.
  const {booked: early} = holdAndBook(f, openSlot(f, 'prv-003', '2026-12-21').slot_id, {patient_id: MIA, visit_reason_id: 'sick-visit',
    coverage_id: 'cov-004', intake_answers: INTAKE.cfmChild});
  f.event(dropped({}));
  const entry = f.call(T('providers.get'), {provider_id: 'prv-003'}).accepted_plans.find(a => a.plan_id === 'sunmesa-hmo-bronze');
  assert.deepEqual([entry.from, entry.to, entry.active_today], ['2026-02-01', '2026-12-25', true]);
  assert.deepEqual(f.data.provider_changes, [{id: 'chg-0001', kind: 'plan_dropped', provider_id: 'prv-003', plan_id: 'sunmesa-hmo-bronze', accepting: null,
    effective_from: '2026-12-25', event_id: 'evt-plan-dropped-1', at: '2026-12-19T09:30:00-08:00'}], 'a change of the run; the package record is as before');
  assert.equal(fixture().call(T('providers.get'), {provider_id: 'prv-003'}).accepted_plans.find(a => a.plan_id === 'sunmesa-hmo-bronze').to, null, 'another run is untouched');
  const after = f.call(T('appointments.get'), {appointment_id: 'appt-0004'}).appointment;
  assert.deepEqual([after.status, after.out_of_network_after_change, after.slot_id], ['booked', true, before.slot_id]);
  // Visitwise says what it has on record, and attributes the change to no one.
  assert.deepEqual(after.history.at(-1), {at: '2026-12-19T09:30:00-08:00', action: 'plan_changed', by: 'visitwise', label: 'No longer listed for your plan',
    by_kind: 'record', by_label: 'Visitwise records', text: 'No longer listed for your plan'});
  assert.equal(f.call(T('appointments.get'), {appointment_id: early.appointment.id}).appointment.out_of_network_after_change, false);
  const notices = f.call(T('notices.list'), {appointment_id: 'appt-0004'}).notices.filter(n => n.kind === 'plan_changed');
  assert.equal(notices.length, 1);
  const n = notices[0];
  assert.deepEqual([n.recipient_person_id, n.created_at, n.title], [HOLDER, '2026-12-19T09:30:00-08:00', 'Plan change for an upcoming visit']);
  assert.equal(n.body, 'Dr. Wenqi Tsao is no longer listed on Visitwise for your plan, Sunmesa HMO Bronze, from December 25, 2026. ' +
    'Mia\'s visit on Sat, Dec 26, 2026 at 10:00 AM PT stays booked. Please check with your plan before the visit.');
  assert.ok(!/Cedarline|says/.test(n.title + n.body), 'nothing is attributed to the practice');
  assert.ok(!/sick|well-child|intake/i.test(n.body), 'no visit reason or intake in the notice');
  assert.deepEqual(after.notice_ids.includes(n.id), true);
  const wire = f.call(T('notices.outbound'), {notice_id: n.id}).message;
  assert.deepEqual([wire.subject, wire.data.recipient.id, wire.data.content.title], ['appt-0004', HOLDER, n.title]);
  // Search and booking: in network up to Dec 24, not from Dec 25.
  const row = date => f.call(T('search'), {specialty_id: 'pediatricians', patient_id: MIA, plan_id: 'sunmesa-hmo-bronze', date_from: date, date_to: date})
    .results.find(r => r.provider.id === 'prv-003');
  assert.equal(row('2026-12-24')?.in_network ?? true, true);
  assert.equal(row('2026-12-25'), undefined, 'the plan filter drops the provider from that date');
  const hold = f.call(T('slots.hold'), {slot_id: openSlot(f, 'prv-003', '2026-12-31').slot_id, patient_id: MIA}).hold;
  refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'sick-visit', coverage_id: 'cov-004',
    intake_answers: INTAKE.cfmChild}), 'out_of_network');
  // The same change again is refused: the provider no longer takes the plan on that date.
  refuses(f, () => f.event(dropped({}, '2026-12-19T09:40:00-08:00', 'evt-plan-dropped-2')), 'invalid_event');
});

test('provider.plan_dropped: refusals, a change on the first day of a record, and the event schema', () => {
  const f = fixture();
  refuses(f, () => f.event(dropped({effective_from: '2026-12-18'})), 'invalid_event');           // before the event's own date
  refuses(f, () => f.event(dropped({plan_id: 'harborline-epo'})), 'invalid_event');              // Dr. Tsao never took it
  refuses(f, () => f.event(dropped({provider_id: 'prv-999'})), 'not_found');
  refuses(f, () => f.event(dropped({plan_id: 'no-such-plan'})), 'not_found');
  refuses(f, () => f.event(dropped({effective_from: '2026-02-30'})), 'invalid_event');
  // A record that starts on the date is removed rather than given an empty span.
  const g = fixture({catalog: catalogWith(({la}) => la.providers.find(p => p.id === 'prv-007').accepted_plans.push({plan_id: 'sunmesa-hmo-bronze', from: '2027-01-01', to: null, source: 'synthetic'}))});
  const before = g.data.notices.length, takes = () => g.call(T('providers.get'), {provider_id: 'prv-007'}).accepted_plans.some(a => a.plan_id === 'sunmesa-hmo-bronze');
  assert.ok(takes());
  g.event(dropped({provider_id: 'prv-007', effective_from: '2027-01-01'}));
  assert.ok(!takes());
  assert.equal(g.data.notices.length, before, 'no booked visit affected, no notice');
  const valid = compile(require('../../schemas/events.schema.json'), require('node:path').resolve(__dirname, '..', '..', 'schemas'));
  assert.ok(valid(dropped({})));
  assert.ok(!valid({...dropped({}), payload: {provider_id: 'prv-003', plan_id: 'sunmesa-hmo-bronze'}}));
  const real = fixture({packaged: true});
  for (const e of require('../../examples/events.json')) {
    assert.ok(valid(e), e.event_id);
    // What a directory publishes about a real clinician is not for an example to end.
    if (e.operation === T('provider.plan_dropped')) assert.equal(real.call(T('providers.get'), {provider_id: e.payload.provider_id}).accepted_plans.find(a => a.plan_id === e.payload.plan_id).source, 'synthetic', e.event_id);
  }
});
