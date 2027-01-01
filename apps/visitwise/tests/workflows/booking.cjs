'use strict';
// Workflow 3: hold and book for self or a dependent, with every refusal in the booking check order.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, household, T, HUI, PARTNER, MIA, LEO, HOLDER, INTAKE, refuses, schemaRefuses, alternativesOf, openSlot, stateOf, holdAndBook} =
  require('./util.cjs');

const closeEvent = (f, slotId, minutes = 2, reason = 'taken') => f.event({event_id: 'evt-close-' + slotId.slice(-13), operation: 'visitwise.slot.closed',
  at: new Date(Date.parse(f.ctx.virtual_now) + minutes * 60000).toISOString(), payload: {slot_id: slotId, reason}});

test('book: hold and book for Mia as her guardian, with her plan and the intake answers', () => {
  const f = fixture();
  const slot = openSlot(f, 'prv-003', '2026-12-21');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: MIA});
  assert.equal(hold.hold_id, 'hold-0001');
  assert.equal(hold.slot_id, slot.slot_id);
  assert.equal(hold.patient_id, MIA);
  assert.equal(stateOf(f, slot.slot_id), 'held');
  f.minutes(4);
  const out = f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'well-child-checkup',
    intake_answers: {...INTAKE.cfmChild, 'q-cfm-meds': ''}});
  const a = out.appointment;
  assert.equal(a.id, 'appt-0007', 'the next id after the six seeded appointments');
  assert.equal(a.status, 'booked');
  assert.equal(a.upcoming, true);
  assert.equal(a.patient.id, MIA);
  assert.equal(a.slot_id, slot.slot_id);
  assert.equal(a.start, slot.start);
  assert.equal(a.patient_status, 'returning', 'Mia saw Dr. Tsao at Cedarline in 2025');
  assert.equal(a.coverage.kind, 'plan');
  assert.equal(a.coverage.coverage_id, 'cov-004', 'SunMesa HMO Bronze, active on the visit date');
  assert.equal(a.coverage.member_id.length > 3, true);
  assert.equal(a.policy.version, 2, 'pinned to the policy version in effect now');
  assert.equal(a.booked_at, '2026-12-19T09:04:00-08:00');
  assert.deepEqual(a.history, [{at: '2026-12-19T09:04:00-08:00', action: 'booked', by: HOLDER, label: 'Booked', by_kind: 'account_holder',
    by_label: 'Hui Lin', text: 'Booked by Hui Lin'}]);
  assert.deepEqual(out.notice_ids, ['ntc-0003']);
  assert.deepEqual(a.notice_ids, ['ntc-0003']);
  // The hold stays on record marked booked, and the slot reads booked for everyone.
  assert.deepEqual(f.data.holds.map(h => [h.id, h.appointment_id, h.released_at]), [[hold.hold_id, a.id, undefined]]);
  assert.deepEqual(f.call(T('household.get')).holds, []);
  assert.equal(stateOf(f, slot.slot_id), 'booked');
  assert.equal(f.call(T('appointments.get'), {appointment_id: a.id}).appointment.status, 'booked');
  assert.ok(f.call(T('appointments.list'), {patient_id: MIA}).appointments.some(x => x.id === a.id));
  // The booked hold cannot be booked again.
  refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'sick-visit', intake_answers: INTAKE.cfmChild}), 'not_found');
});

test('book: a new patient for self with a plan; a video visit', () => {
  const f = fixture();
  const {booked} = holdAndBook(f, openSlot(f, 'prv-006', '2026-12-20').slot_id, {patient_id: HUI, visit_reason_id: 'sick-visit', intake_answers: INTAKE.cfm});
  assert.equal(booked.appointment.visit_type, 'video');
  assert.equal(booked.appointment.patient_status, 'new');
  assert.equal(booked.appointment.coverage.coverage_id, 'cov-001');
  // A practice question for one specialty is asked only for that specialty (q-cfm-school is pediatric).
  assert.equal(booked.appointment.intake_answers['q-cfm-school'], undefined);
});

test('book: slot taken by a slot.closed event between hold and book returns slot_unavailable with three alternatives', () => {
  const f = fixture();
  const slot = openSlot(f, 'prv-003', '2026-12-21');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: MIA});
  closeEvent(f, slot.slot_id);
  assert.equal(stateOf(f, slot.slot_id), 'absent', 'a closed slot leaves availability');
  refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: 'pat-999', visit_reason_id: 'asthma',
    intake_answers: {}}), 'slot_unavailable');   // check 3 comes before the patient, reason and intake checks
  const e = refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'well-child-checkup',
    intake_answers: INTAKE.cfmChild}), 'slot_unavailable');
  const alternatives = alternativesOf(e);
  assert.equal(alternatives.length, 3);
  for (const id of alternatives) {
    assert.ok(id.startsWith('slot:prv-003:') && id.includes(':in_person:'), 'same provider and visit type: ' + id);
    assert.notEqual(id, slot.slot_id);
    assert.equal(stateOf(f, id), 'open', 'each alternative is open in the availability grid');
  }
  const sorted = [...alternatives].sort((a, b) => a.slice(-13).localeCompare(b.slice(-13)));
  assert.deepEqual(alternatives, sorted, 'soonest first');
  assert.equal(f.data.appointments.length, 6, 'no appointment');
  // The first alternative can be held and booked.
  const {booked} = holdAndBook(f, alternatives[0], {patient_id: MIA, visit_reason_id: 'well-child-checkup', intake_answers: INTAKE.cfmChild});
  assert.equal(booked.appointment.slot_id, alternatives[0]);
});

test('hold: a slot that is not open is refused with alternatives; unknown slots are not_found', () => {
  const f = fixture();
  // 2026-12-19 11:00 with Dr. Tsao is taken by another patient (computed occupancy).
  const taken = 'slot:prv-003:loc-001:in_person:20261219T1100';
  assert.equal(stateOf(f, taken), 'booked');
  const e = refuses(f, () => f.call(T('slots.hold'), {slot_id: taken}), 'slot_unavailable');
  assert.match(e.message, /another patient/);
  assert.equal(alternativesOf(e).length, 3);
  // Mia's own booked visit and a live household hold.
  assert.match(refuses(f, () => f.call(T('slots.hold'), {slot_id: 'slot:prv-003:loc-001:in_person:20261226T1000'}), 'slot_unavailable').message, /your household/);
  const open = openSlot(f, 'prv-001', '2026-12-20');
  const {hold} = f.call(T('slots.hold'), {slot_id: open.slot_id});
  assert.equal(hold.patient_id, null, 'a hold may be made before choosing the patient');
  assert.match(refuses(f, () => f.call(T('slots.hold'), {slot_id: open.slot_id}), 'slot_unavailable').message, new RegExp(hold.hold_id));
  for (const slotId of ['slot:prv-001:loc-003:in_person:20261220T0915', 'slot:prv-001:loc-003:in_person:20261221T0900',
    'slot:prv-001:loc-001:in_person:20261220T0900', 'slot:prv-999:loc-003:in_person:20261220T0900', 'slot:prv-001:loc-003:in_person:20261219T0830',
    'not-a-slot']) {
    refuses(f, () => f.call(T('slots.hold'), {slot_id: slotId}), 'not_found');
  }
  refuses(f, () => f.call(T('slots.hold'), {slot_id: openSlot(f, 'prv-001', '2026-12-22').slot_id, patient_id: 'pat-999'}), 'not_found');
});

test('hold: release frees the slot; an expired hold can be released; unknown holds are not_found', () => {
  const f = fixture();
  const slot = openSlot(f, 'prv-007', '2026-12-20');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id});
  const released = f.call(T('slots.release'), {hold_id: hold.hold_id});
  assert.equal(released.released, true);
  assert.equal(stateOf(f, slot.slot_id), 'open');
  refuses(f, () => f.call(T('slots.release'), {hold_id: hold.hold_id}), 'not_found');
  const second = f.call(T('slots.hold'), {slot_id: slot.slot_id}).hold;
  assert.equal(second.hold_id, 'hold-0002', 'a released hold id is never reused');
  f.minutes(15);
  assert.equal(f.call(T('slots.release'), {hold_id: second.hold_id}).hold.expires_at, '2026-12-19T09:10:00-08:00');
});

test('book: hold_expired after ten minutes of virtual time; holding again works', () => {
  const f = fixture();
  const slot = openSlot(f, 'prv-003', '2026-12-21');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: MIA});
  f.minutes(10);
  refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'well-child-checkup',
    intake_answers: INTAKE.cfmChild}), 'hold_expired');
  assert.equal(stateOf(f, slot.slot_id), 'open');
  const again = f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: MIA}).hold;
  assert.equal(again.expires_at, '2026-12-19T09:20:00-08:00');
  assert.ok(f.call(T('appointments.book'), {hold_id: again.hold_id, patient_id: MIA, visit_reason_id: 'well-child-checkup', intake_answers: INTAKE.cfmChild}).appointment);
});

test('book: the check order (hold, expiry, slot, patient, reason, new patients, network, intake)', () => {
  const f = fixture();
  const slot = openSlot(f, 'prv-003', '2026-12-21');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id});
  const book = args => f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'well-child-checkup',
    intake_answers: INTAKE.cfmChild, ...args});
  refuses(f, () => book({hold_id: 'hold-9999', patient_id: 'pat-999'}), 'not_found');                  // 1 beats 4
  refuses(f, () => book({patient_id: 'pat-999', visit_reason_id: 'no-such-reason'}), 'not_found');      // 4 patient
  refuses(f, () => book({visit_reason_id: 'no-such-reason', intake_answers: {}}), 'not_found');         // 5 unknown reason
  refuses(f, () => book({visit_reason_id: 'asthma', intake_answers: {}}), 'invalid_visit_reason');      // not offered by Dr. Tsao
  refuses(f, () => book({visit_reason_id: 'skin-check'}), 'invalid_visit_reason');                     // another specialty
  refuses(f, () => book({patient_id: HUI, visit_reason_id: 'follow-up-visit', intake_answers: {}}), 'invalid_visit_reason'); // returning only
  refuses(f, () => book({patient_id: HUI, intake_answers: {}}), 'patient_not_eligible');               // a child's reason for an adult
  refuses(f, () => book({patient_id: HUI, visit_reason_id: 'sick-visit', intake_answers: {}, coverage_id: 'cov-404'}), 'patient_not_eligible');  // a pediatrician for an adult, before the plan
  refuses(f, () => book({visit_reason_id: 'sick-visit', intake_answers: {}, coverage_id: 'cov-404'}), 'not_found');  // 7 plan not on file
  refuses(f, () => book({coverage_id: 'cov-003'}), 'coverage_inactive');                                // Mia's 2025 plan
  refuses(f, () => book({coverage_id: 'cov-004', self_pay: true}), 'invalid_arguments');
  refuses(f, () => book({intake_answers: {'q-cfm-allergies': false}}), 'intake_required');              // 8
  refuses(f, () => book({intake_answers: {}}), 'intake_required');
  refuses(f, () => book({intake_answers: {...INTAKE.cfmChild, 'q-cfm-allergies': 'no'}}), 'invalid_intake_answer');
  refuses(f, () => book({intake_answers: {...INTAKE.cfmChild, 'q-jk-vaccines': true}}), 'invalid_intake_answer');
  refuses(f, () => book({intake_answers: {...INTAKE.cfmChild, 'q-cfm-school': ' '}}), 'invalid_intake_answer');
  schemaRefuses(f, T('appointments.book'), {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'sick-visit'});
  f.minutes(10);
  refuses(f, () => book({patient_id: 'pat-999'}), 'hold_expired');                                     // 2 beats 4
});

test('book: not_accepting_new_patients for a new patient; a returning patient may still book', () => {
  const f = fixture();
  // Dr. Feld stopped accepting new patients on 2026-10-02. Leo was seen at his practice; Mia was not.
  const slot = openSlot(f, 'prv-002', '2026-12-20');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id});
  refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'sick-visit', intake_answers: INTAKE.jk}),
    'not_accepting_new_patients');
  const out = f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: LEO, visit_reason_id: 'sick-visit', intake_answers: INTAKE.jk});
  assert.equal(out.appointment.patient_status, 'returning');
  assert.equal(out.appointment.policy.version, 1, 'Juniper Kids has one policy version');
});

test("book: out_of_network on the visit date (Mia's February plan), then an explicit self_pay", () => {
  const f = fixture();
  // From 2027-02-01 Mia has HarborLine EPO, which Dr. Zhou stopped taking on 2026-11-01.
  const slot = openSlot(f, 'prv-001', '2027-02-05');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: MIA});
  const args = {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'sick-visit', intake_answers: INTAKE.jk};
  assert.match(refuses(f, () => f.call(T('appointments.book'), args), 'out_of_network').message, /Harborline Choice EPO on 2027-02-05/);
  refuses(f, () => f.call(T('appointments.book'), {...args, coverage_id: 'cov-005'}), 'out_of_network');
  refuses(f, () => f.call(T('appointments.book'), {...args, coverage_id: 'cov-004'}), 'coverage_inactive');
  const out = f.call(T('appointments.book'), {...args, self_pay: true});
  assert.equal(out.appointment.coverage.kind, 'self_pay');
  assert.equal(out.appointment.coverage.coverage_id, null);
  assert.equal(f.data.appointments.at(-1).coverage.self_pay, true);
  // The same provider in January is in network with SunMesa.
  const jan = openSlot(f, 'prv-001', '2027-01-29');
  const {booked} = holdAndBook(f, jan.slot_id, {patient_id: MIA, visit_reason_id: 'sick-visit', intake_answers: INTAKE.jk});
  assert.equal(booked.appointment.coverage.coverage_id, 'cov-004');
});

test('book: plan effective dates on the visit date (a provider contract ending 2027-01-01)', () => {
  const f = fixture();
  // Dr. Tsao takes CobaltCare PPO Silver until 2027-01-01. Leo (CobaltCare) is a new patient at Cedarline.
  const before = openSlot(f, 'prv-003', '2026-12-31'), after = openSlot(f, 'prv-003', '2027-01-02');
  const intake = INTAKE.cfmChild;
  assert.ok(holdAndBook(f, before.slot_id, {patient_id: LEO, visit_reason_id: 'sick-visit', intake_answers: intake}).booked.appointment);
  const {hold} = f.call(T('slots.hold'), {slot_id: after.slot_id});
  refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: LEO, visit_reason_id: 'sick-visit', intake_answers: intake}), 'out_of_network');
});

test('book: coverage_required when the patient has no plan on the visit date', () => {
  const seed = household();
  seed.household.patients.find(p => p.id === LEO).coverages[0].to = '2027-01-01';
  const f = fixture({seed});
  const slot = openSlot(f, 'prv-001', '2027-01-01');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id});
  const args = {hold_id: hold.hold_id, patient_id: LEO, visit_reason_id: 'sick-visit', intake_answers: INTAKE.jk};
  refuses(f, () => f.call(T('appointments.book'), args), 'coverage_required');
  assert.equal(f.call(T('appointments.book'), {...args, self_pay: true}).appointment.coverage.kind, 'self_pay');
});

test('book: patient not in the household is not_found; the partner books for self', () => {
  const f = fixture();
  const slot = openSlot(f, 'prv-005', '2026-12-20');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id});
  refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: 'pat-005', visit_reason_id: 'sick-visit', intake_answers: INTAKE.cfm}), 'not_found');
  const out = f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: PARTNER, visit_reason_id: 'sick-visit', intake_answers: INTAKE.cfm});
  assert.equal(out.appointment.patient.relationship, 'partner');
});

test('book: deterministic ids and data for the same calls', () => {
  const run = () => {
    const f = fixture({logging: false});
    const results = [];
    for (const [provider, date, patient, reason, intake] of [['prv-003', '2026-12-21', MIA, 'well-child-checkup', INTAKE.cfmChild],
      ['prv-007', '2026-12-20', HUI, 'skin-check', INTAKE.bd], ['prv-001', '2026-12-22', LEO, 'sick-visit', INTAKE.jk]]) {
      results.push(holdAndBook(f, openSlot(f, provider, date).slot_id, {patient_id: patient, visit_reason_id: reason, intake_answers: intake}));
      f.minutes(3);
    }
    return {results, data: f.data};
  };
  const a = run(), b = run();
  assert.deepEqual(a, b);
  assert.deepEqual(a.results.map(r => r.booked.appointment.id), ['appt-0007', 'appt-0008', 'appt-0009']);
  assert.deepEqual(a.results.map(r => r.hold.hold_id), ['hold-0001', 'hold-0002', 'hold-0003']);
  assert.deepEqual(a.data.counters, {hold: 3, appointment: 9, notice: 5});
});
