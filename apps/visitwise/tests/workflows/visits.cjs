'use strict';
// Workflow 4: what a household does with a booked visit. Reschedule, cancel inside and outside the window, fees, plan and
// note changes, intake answers until the cutoff, the calendar export and booking again.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, household, catalogWith, T, HUI, PARTNER, MIA, LEO, HOLDER, INTAKE, refuses, openSlot, slots, stateOf, holdAndBook} = require('./util.cjs');

const get = (f, id) => f.call(T('appointments.get'), {appointment_id: id}).appointment;
const noticesOf = (f, id) => f.call(T('notices.list'), {appointment_id: id}).notices;
// Mia's appt-0004: Sat, Dec 26 at 10:00 with Dr. Tsao (prv-003, practice prac-001: 24-hour window, $50.00, 12-hour intake cutoff).
const VISIT = 'appt-0004', OLD_SLOT = 'slot:prv-003:loc-001:in_person:20261226T1000';
const holdFor = (f, slotId, patient = MIA) => f.call(T('slots.hold'), {slot_id: slotId, ...(patient ? {patient_id: patient} : {})}).hold.hold_id;
const event = (name, payload, at, id = 'evt-' + name) => ({event_id: id, at, operation: T(name), payload});

test('reschedule: one step moves the visit to a held slot, reopens the old one, links both and writes one notice', () => {
  const f = fixture(), before = get(f, VISIT), target = openSlot(f, 'prv-003', '2026-12-28').slot_id;
  assert.equal(stateOf(f, OLD_SLOT), 'booked');
  const hold = holdFor(f, target), count = f.data.notices.length;
  f.minutes(2);
  const out = f.call(T('appointments.reschedule'), {appointment_id: VISIT, hold_id: hold}), a = out.appointment;
  assert.deepEqual([a.id, a.status, a.slot_id, a.replaces, a.patient.id], ['appt-0007', 'booked', target, VISIT, MIA]);
  assert.deepEqual([a.visit_reason, a.intake_answers, a.coverage.coverage_id], [before.visit_reason, before.intake_answers, before.coverage.coverage_id], 'the visit itself is the same');
  assert.deepEqual([out.previous.id, out.previous.status, out.previous.replaced_by, out.previous.upcoming], [VISIT, 'rescheduled', a.id, false]);
  assert.equal(out.previous.history.at(-1).text, 'Rescheduled by Hui Lin');
  assert.deepEqual([stateOf(f, OLD_SLOT), stateOf(f, target)], ['open', 'booked'], 'the old slot reads open again, exactly once');
  assert.equal(f.data.slot_overrides.length, 1);
  assert.equal(f.data.notices.length, count + 1);
  const [n] = noticesOf(f, a.id);
  assert.deepEqual([n.kind, n.recipient_person_id, out.notice_ids], ['rescheduled', HOLDER, [n.id]]);
  assert.equal(n.body, 'Mia\'s visit on Sat, Dec 26, 2026 at 10:00 AM PT was moved. The new time is ' + 'Mon, Dec 28, 2026 at ' + n.body.match(/at (\d+:\d\d [AP]M PT) with/)[1] +
    ' with Dr. Wenqi Tsao at Cedarline Family Medicine, at 3265 Bluegate Blvd, Suite 210, Los Angeles, CA 90034.');
  assert.deepEqual(f.data.fees.length, 1, 'moving a visit records no fee');
  assert.deepEqual([a.policy.version, f.call(T('holds.get'), {hold_id: hold}).hold.status], [2, 'booked']);
  // The reopened slot can be booked by the household again; the old visit cannot be changed.
  assert.ok(holdFor(f, OLD_SLOT, LEO));
  refuses(f, () => f.call(T('appointments.reschedule'), {appointment_id: VISIT, hold_id: 'hold-0002'}), 'not_booked');
  refuses(f, () => f.call(T('appointments.cancel'), {appointment_id: VISIT}), 'not_booked');
});

test('reschedule: the refusals move nothing', () => {
  const f = fixture(), again = (hold, extra = {}) => () => f.call(T('appointments.reschedule'), {appointment_id: VISIT, hold_id: hold, ...extra});
  refuses(f, again('hold-0099'), 'not_found');
  refuses(f, () => f.call(T('appointments.reschedule'), {appointment_id: 'appt-0999', hold_id: 'hold-0001'}), 'not_found');
  refuses(f, () => f.call(T('appointments.reschedule'), {appointment_id: 'appt-0002', hold_id: 'hold-0001'}), 'not_booked');
  refuses(f, again(holdFor(f, openSlot(f, 'prv-001', '2026-12-20').slot_id)), 'different_practice');
  refuses(f, again(holdFor(f, openSlot(f, 'prv-003', '2026-12-28').slot_id, LEO)), 'hold_patient_mismatch');
  // Same practice, but Dr. Raman does not see children for this reason / Dr. Tsao leaves the plan before the new date.
  const adult = holdFor(f, openSlot(f, 'prv-004', '2026-12-24').slot_id);
  refuses(f, again(adult), 'out_of_network');
  f.event(event('provider.plan_dropped', {provider_id: 'prv-003', plan_id: 'sunmesa-hmo-bronze', effective_from: '2026-12-27'}, '2026-12-19T09:01:00-08:00'));
  const late = holdFor(f, openSlot(f, 'prv-003', '2026-12-31').slot_id);
  refuses(f, again(late), 'out_of_network');
  const paid = f.call(T('appointments.reschedule'), {appointment_id: VISIT, hold_id: late, self_pay: true}).appointment;
  assert.equal(paid.coverage.kind, 'self_pay');
  // Moving it again keeps self-pay unless a plan is named.
  const next = holdFor(f, openSlot(f, 'prv-003', '2026-12-24').slot_id);
  assert.equal(f.call(T('appointments.reschedule'), {appointment_id: paid.id, hold_id: next}).appointment.coverage.kind, 'self_pay');
  const back = f.call(T('appointments.list'), {patient_id: MIA}).appointments[0];
  assert.equal(f.call(T('appointments.reschedule'), {appointment_id: back.id, hold_id: holdFor(f, openSlot(f, 'prv-003', '2026-12-26').slot_id), coverage_id: 'cov-004'}).appointment.coverage.coverage_id, 'cov-004');
  // An expired hold and a visit that has started.
  const g = fixture(), h = g.call(T('slots.hold'), {slot_id: openSlot(g, 'prv-003', '2026-12-28').slot_id}).hold.hold_id;
  g.minutes(10);
  refuses(g, () => g.call(T('appointments.reschedule'), {appointment_id: VISIT, hold_id: h}), 'hold_expired');
  g.advance('2026-12-26T10:00:00-08:00');
  refuses(g, () => g.call(T('appointments.reschedule'), {appointment_id: VISIT, hold_id: h}), 'visit_started');
});

test('cancel: free up to the window, a recorded fee after it, once; the slot opens again', () => {
  const f = fixture(), terms = get(f, VISIT).cancellation;
  assert.deepEqual(terms, {can_cancel: true, can_reschedule: true, free_until: '2026-12-25T10:00:00-08:00', inside_window: false, fee_if_cancelled_now_cents: 0, fee_waived: false});
  const out = f.call(T('appointments.cancel'), {appointment_id: VISIT, reason_code: 'schedule_conflict'});
  assert.deepEqual([out.appointment.status, out.appointment.cancelled_at, out.fee, out.appointment.cancel_reason], ['cancelled_by_patient', '2026-12-19T09:00:00-08:00', null, {code: 'schedule_conflict', label: 'Schedule conflict'}]);
  assert.equal(out.appointment.history.at(-1).text, 'Canceled by Hui Lin');
  assert.equal(stateOf(f, OLD_SLOT), 'open');
  assert.equal(noticesOf(f, VISIT)[0].body, 'Mia\'s visit with Dr. Wenqi Tsao on Sat, Dec 26, 2026 at 10:00 AM PT is canceled. No fee was recorded.');
  assert.ok(!f.call(T('appointments.list')).appointments.some(a => a.id === VISIT));
  refuses(f, () => f.call(T('appointments.cancel'), {appointment_id: VISIT}), 'not_booked');

  // Hui's visit today at 11:00 (appt-0003) is inside the 24-hour window: version 2 of the policy, $50.00.
  assert.deepEqual([get(f, 'appt-0003').cancellation.inside_window, get(f, 'appt-0003').cancellation.fee_if_cancelled_now_cents], [true, 5000]);
  const late = f.call(T('appointments.cancel'), {appointment_id: 'appt-0003'});
  assert.deepEqual([late.fee.kind, late.fee.amount_cents, late.fee.status, late.fee.id], ['late_cancel', 5000, 'recorded', 'fee-0002']);
  assert.deepEqual(get(f, 'appt-0003').fee, late.fee);
  assert.match(noticesOf(f, 'appt-0003')[0].body, /is canceled\. In this simulation, a late-cancellation fee of \$50\.00 was recorded\. Visitwise does not collect it\.$/);
  refuses(f, () => f.call(T('appointments.cancel'), {appointment_id: 'appt-0003'}), 'not_booked');
  assert.equal(f.data.fees.length, 2, 'a second try does not charge twice');
  const fees = f.call(T('fees.list'));
  assert.deepEqual([fees.fees.map(x => x.id), fees.totals], [['fee-0002', 'fee-0001'], {recorded_cents: 9000, waived_cents: 0}]);
  assert.deepEqual(f.call(T('fees.list'), {patient_id: HUI}).fees.map(x => x.appointment.id), ['appt-0003']);
  assert.deepEqual(f.call(T('fees.list'), {status: 'waived'}).fees, []);
});

test('cancel: the booked policy version counts, not the one in effect now; a policy without a fee records none; a started visit cannot be canceled', () => {
  // A visit booked under version 1 ($25.00) before version 2 ($50.00) started.
  const seed = household(), a = seed.appointments.find(x => x.id === 'appt-0003');
  a.policy_version = 1;
  a.booked_at = a.history[0].at = '2026-06-20T19:40:00-07:00';
  const f = fixture({seed});
  assert.equal(f.call(T('appointments.cancel'), {appointment_id: 'appt-0003'}).fee.amount_cents, 2500);
  const free = fixture({catalog: catalogWith(({la}) => { for (const v of la.practices[0].policy_versions) v.late_cancel_fee_cents = 0; })});
  assert.deepEqual([free.call(T('appointments.cancel'), {appointment_id: 'appt-0003'}).fee, free.data.fees.length], [null, 1]);
  const g = fixture();
  g.advance('2026-12-19T11:00:00-08:00');
  refuses(g, () => g.call(T('appointments.cancel'), {appointment_id: 'appt-0003'}), 'visit_started');
  assert.deepEqual([get(g, 'appt-0003').cancellation.can_cancel, get(g, 'appt-0003').coverage_check], [false, null]);
});

test('update: another plan or self-pay for a booked visit, and the note to the office', () => {
  const f = fixture();
  assert.equal(get(f, VISIT).coverage_check, 'ok');
  f.event(event('provider.plan_dropped', {provider_id: 'prv-003', plan_id: 'sunmesa-hmo-bronze', effective_from: '2026-12-25'}, '2026-12-19T09:30:00-08:00'));
  assert.deepEqual([get(f, VISIT).coverage_check, get(f, VISIT).out_of_network_after_change], ['out_of_network', true]);
  refuses(f, () => f.call(T('appointments.update'), {appointment_id: VISIT, coverage_id: 'cov-004'}), 'out_of_network');
  refuses(f, () => f.call(T('appointments.update'), {appointment_id: VISIT, coverage_id: 'cov-003'}), 'coverage_inactive');
  refuses(f, () => f.call(T('appointments.update'), {appointment_id: VISIT, coverage_id: 'cov-001'}), 'not_found');
  refuses(f, () => f.call(T('appointments.update'), {appointment_id: VISIT}), 'invalid_arguments');
  const paid = f.call(T('appointments.update'), {appointment_id: VISIT, self_pay: true, note: 'We will bring the school form.'}).appointment;
  assert.deepEqual([paid.coverage.kind, paid.coverage_check, paid.out_of_network_after_change, paid.note, paid.history.at(-1).text],
    ['self_pay', 'self_pay', false, 'We will bring the school form.', 'Insurance updated by Hui Lin']);
  assert.equal(f.call(T('appointments.update'), {appointment_id: VISIT, note: ''}).appointment.note, null);
  assert.ok(f.data.notices.every(n => !n.body.includes('school form')), 'a note never leaves in a notice');
  // A note can be given while booking, too.
  const {booked} = holdAndBook(f, openSlot(f, 'prv-001', '2026-12-22').slot_id, {patient_id: LEO, visit_reason_id: 'sick-visit', intake_answers: INTAKE.jk, note: 'Stroller access, please.'});
  assert.equal(booked.appointment.note, 'Stroller access, please.');
  assert.ok(!JSON.stringify(f.call(T('notices.outbound'), {notice_id: booked.notice_ids[0]})).includes('Stroller'));
});

test('intake: answers change until the policy\'s cutoff before the visit; the form stays complete', () => {
  const f = fixture(), form = get(f, VISIT).intake;
  assert.deepEqual(form, {can_update: true, cutoff_at: '2026-12-25T22:00:00-08:00', missing: []});
  const out = f.call(T('intake.update'), {appointment_id: VISIT, intake_answers: {'q-cfm-meds': 'Inhaler, two puffs'}}).appointment;
  assert.deepEqual(out.intake_answers, {...get(fixture(), VISIT).intake_answers, 'q-cfm-meds': 'Inhaler, two puffs'}, 'answers not given stay');
  assert.equal(out.history.at(-1).text, 'Intake answers updated by Hui Lin');
  assert.equal(f.data.notices.length, 2, 'no notice');
  refuses(f, () => f.call(T('intake.update'), {appointment_id: VISIT, intake_answers: {'q-jk-forms': 'No'}}), 'invalid_intake_answer');
  refuses(f, () => f.call(T('intake.update'), {appointment_id: VISIT, intake_answers: {'q-cfm-allergies': 'yes'}}), 'invalid_intake_answer');
  refuses(f, () => f.call(T('intake.update'), {appointment_id: 'appt-0002', intake_answers: {'q-cfm-meds': 'x'}}), 'not_booked');
  f.advance('2026-12-25T21:59:00-08:00');
  assert.ok(f.call(T('intake.update'), {appointment_id: VISIT, intake_answers: {'q-cfm-school': true}}).appointment);
  f.minutes(1);
  assert.match(refuses(f, () => f.call(T('intake.update'), {appointment_id: VISIT, intake_answers: {'q-cfm-school': false}}), 'intake_closed').message, /2026-12-25T22:00:00-08:00/);
  assert.equal(get(f, VISIT).intake.can_update, false);
});

test('calendar export: one importable file per visit and one for all, without the visit reason; changes raise the sequence', () => {
  const f = fixture(), out = f.call(T('appointments.export_ics'));
  assert.deepEqual(out.files.map(x => x.appointment_id), ['appt-0003', VISIT], 'every upcoming visit, soonest first');
  const [own, mia] = out.files.map(x => x.text.split('\r\n'));
  assert.ok(own.includes('SUMMARY:Visit with Dr. Priya Raman') && mia.includes('SUMMARY:Mia\'s visit with Dr. Wenqi Tsao'));
  assert.ok(mia.includes('DTSTART:20261226T180000Z') && mia.includes('DTEND:20261226T183000Z') && mia.includes('STATUS:CONFIRMED') && mia.includes('SEQUENCE:0'));
  assert.ok(out.files[1].text.replace(/\r\n /g, '').includes('LOCATION:Cedarline Family Medicine\\, 3265 Bluegate Blvd\\, Suite 210\\, Los Angeles\\, CA 90034'));
  assert.equal(out.calendar.text.match(/BEGIN:VEVENT/g).length, 2);
  for (const {text} of [...out.files, out.calendar]) {
    assert.ok(text.endsWith('END:VCALENDAR\r\n') && text.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
    assert.doesNotMatch(text, /follow|sick|physical|allerg/i, 'no visit reason or answer');
  }
  assert.deepEqual(f.call(T('appointments.export_ics'), {patient_id: LEO}).files, []);
  refuses(f, () => f.call(T('appointments.export_ics'), {appointment_ids: ['appt-0999']}), 'not_found');
  refuses(f, () => f.call(T('appointments.export_ics'), {appointment_ids: [VISIT], patient_id: MIA}), 'invalid_arguments');
  // Moved by the office, then canceled: the same UID with a higher sequence each time.
  const uid = mia.find(l => l.startsWith('UID:'));
  f.event(event('appointment.practice_rescheduled', {appointment_id: VISIT, new_slot_id: openSlot(f, 'prv-003', '2026-12-28').slot_id, reason_code: 'other'}, '2026-12-19T09:20:00-08:00'));
  const moved = f.call(T('appointments.export_ics'), {appointment_ids: [VISIT]}).files[0].text;
  assert.ok(moved.includes(uid) && moved.includes('SEQUENCE:1') && moved.includes('DTSTART:20261228T'));
  f.call(T('appointments.cancel'), {appointment_id: VISIT});
  const gone = f.call(T('appointments.export_ics'), {appointment_ids: [VISIT]}).files[0].text;
  assert.ok(gone.includes(uid) && gone.includes('SEQUENCE:2') && gone.includes('STATUS:CANCELLED'));
});

test('book again: a visit that is over offers the same visit at the clinician\'s next open time', () => {
  const f = fixture(), past = get(f, 'appt-0002');
  assert.equal(get(f, VISIT).book_again, null, 'not for an upcoming visit');
  const again = past.book_again;
  assert.deepEqual([again.provider_id, again.patient_id, again.visit_reason_id, again.visit_type], ['prv-003', MIA, 'school-sports-physical', 'in_person']);
  const slot = slots(f, 'prv-003', again.next_available.start.slice(0, 10)).find(s => s.slot_id === again.next_available.slot_id);
  assert.equal(slot.state, 'open');
  const {booked} = holdAndBook(f, again.next_available.slot_id, {patient_id: again.patient_id, visit_reason_id: again.visit_reason_id, intake_answers: INTAKE.cfmChild});
  assert.equal(booked.appointment.patient_status, 'returning');
  assert.equal(f.call(T('appointments.list'), {when: 'past'}).appointments[0].book_again, null, 'lists leave it out');
});

test('appointments.list: filter by status, with the upcoming and past counts', () => {
  const f = fixture(), out = f.call(T('appointments.list'), {when: 'all', status: 'no_show'});
  assert.deepEqual([out.appointments.map(a => a.id), out.counts, out.status_filter], [['appt-0006'], {upcoming: 0, past: 1}, 'no_show']);
  assert.deepEqual(f.call(T('appointments.list')).counts, {upcoming: 2, past: 4});
  assert.deepEqual(f.call(T('appointments.list'), {patient_id: PARTNER}).counts, {upcoming: 0, past: f.data.appointments.filter(a => a.patient_id === PARTNER).length});
});
