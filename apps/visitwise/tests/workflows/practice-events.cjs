'use strict';
// Workflow 5: the simulated practice-side events on visits and clinicians. Each has one effect and at most one notice per
// visit, a retry is Core's to answer, and no text blames an office.
const test = require('node:test');
const assert = require('node:assert/strict');
const packageData = require('../../src/data.cjs');
const {fixture, household, T, MIA, LEO, HUI, HOLDER, INTAKE, refuses, openSlot, stateOf, slots, holdAndBook, TEST_CATALOG} = require('./util.cjs');

let n = 0;
const event = (name, payload, at = '2026-12-19T09:30:00-08:00') => ({event_id: 'evt-pe-' + (++n), at, operation: T(name), payload});
const get = (f, id) => f.call(T('appointments.get'), {appointment_id: id}).appointment;
const noticesOf = (f, id) => f.call(T('notices.list'), {appointment_id: id}).notices;
const VISIT = 'appt-0004', SLOT = 'slot:prv-003:loc-001:in_person:20261226T1000';
// No history row or notice may present such a change as the office's own doing, or tell the patient that it is made up: the
// About page and the Terms say that once.
function neutral(f, id) {
  const a = get(f, id), text = [a.history.at(-1).text, noticesOf(f, id)[0].title, noticesOf(f, id)[0].body].join(' ');
  assert.ok(!text.includes(a.practice.name), 'the practice is not named: ' + text);
  assert.doesNotMatch(text, /practice|office (canceled|cancelled|moved)|unavailable|policy/i);
  assert.doesNotMatch(text, /simulat|scenario|demonstration|made.up|test/i);
  assert.deepEqual([a.history.at(-1).by_kind, a.history.at(-1).by_label, a.history.at(-1).text], ['record', 'Visitwise records', a.history.at(-1).label]);
}

test('practice_cancelled: the visit is canceled, its slot withdrawn, no fee, one neutral notice', () => {
  const f = fixture(), before = f.data.notices.length;
  f.event(event('appointment.practice_cancelled', {appointment_id: VISIT, reason_code: 'provider_unavailable'}));
  const a = get(f, VISIT);
  assert.deepEqual([a.status, a.cancelled_at, a.fee, a.upcoming], ['cancelled_by_practice', '2026-12-19T09:30:00-08:00', null, false]);
  assert.equal(stateOf(f, SLOT), 'absent', 'withdrawn, not reopened');
  assert.equal(f.data.notices.length, before + 1);
  const [notice] = noticesOf(f, VISIT);
  assert.deepEqual([notice.kind, notice.category, notice.recipient_person_id, notice.title], ['practice_cancelled', 'visits', HOLDER, 'An upcoming visit was canceled']);
  assert.equal(notice.body, 'Mia\'s visit with Dr. Wenqi Tsao on Sat, Dec 26, 2026 at 10:00 AM PT was canceled. No fee applies. Open Visitwise to choose another time.');
  neutral(f, VISIT);
  assert.equal(a.history.at(-1).text, 'Canceled');
  refuses(f, () => f.event(event('appointment.practice_cancelled', {appointment_id: VISIT, reason_code: 'other'}, '2026-12-19T09:40:00-08:00')), 'not_booked');
  refuses(f, () => f.event(event('appointment.practice_cancelled', {appointment_id: 'appt-0999', reason_code: 'other'}, '2026-12-19T09:40:00-08:00')), 'not_found');
  // Inside the window too, there is no fee: Hui's visit today.
  f.event(event('appointment.practice_cancelled', {appointment_id: 'appt-0003', reason_code: 'weather'}, '2026-12-19T09:41:00-08:00'));
  assert.equal(f.data.fees.length, 1);
  const g = fixture();
  refuses(g, () => g.event(event('appointment.practice_cancelled', {appointment_id: 'appt-0003', reason_code: 'other'}, '2026-12-19T11:00:00-08:00')), 'invalid_event');
});

test('practice_rescheduled: still booked at the new time, fee-free to cancel until it starts, and then the waived amount is on record', () => {
  const f = fixture(), to = openSlot(f, 'prv-003', '2026-12-28').slot_id;
  f.event(event('appointment.practice_rescheduled', {appointment_id: VISIT, new_slot_id: to, reason_code: 'scheduling_error'}));
  const a = get(f, VISIT);
  assert.deepEqual([a.id, a.status, a.slot_id, a.moved_by_practice], [VISIT, 'booked', to, {from_slot_id: SLOT, from_start: '2026-12-26T10:00:00-08:00', moved_at: '2026-12-19T09:30:00-08:00'}]);
  assert.deepEqual([stateOf(f, SLOT), stateOf(f, to)], ['absent', 'booked']);
  assert.equal(a.cancellation.free_until, a.start, 'free until it starts');
  assert.match(noticesOf(f, VISIT)[0].body, /^Mia's visit with Dr\. Wenqi Tsao on Sat, Dec 26, 2026 at 10:00 AM PT was moved to Mon, Dec 28, 2026 at .* PT, at 3265 .* It stays booked; you can keep it, or cancel it without a fee until it starts\.$/);
  neutral(f, VISIT);
  // Two hours ahead, inside the 24-hour window: canceled by the patient, with a waived record of what would have applied.
  f.advance(new Date(Date.parse(a.start) - 2 * 3600000).toISOString());
  assert.deepEqual(get(f, VISIT).cancellation, {can_cancel: true, can_reschedule: true, free_until: a.start, inside_window: true, fee_if_cancelled_now_cents: 0, fee_waived: true});
  const out = f.call(T('appointments.cancel'), {appointment_id: VISIT});
  assert.deepEqual([out.appointment.status, out.fee.status, out.fee.amount_cents], ['cancelled_by_patient', 'waived', 5000]);
  assert.match(noticesOf(f, VISIT)[0].body, /No fee was recorded\.$/);
  assert.deepEqual(f.call(T('fees.list')).totals, {recorded_cents: 4000, waived_cents: 5000});
  refuses(f, () => f.event(event('appointment.practice_rescheduled', {appointment_id: VISIT, new_slot_id: SLOT, reason_code: 'other'}, f.ctx.virtual_now)), 'not_booked');
});

test('practice_rescheduled: the new time must be an open slot of the same clinician', () => {
  const f = fixture(), move = (slot, code) => refuses(f, () => f.event(event('appointment.practice_rescheduled', {appointment_id: VISIT, new_slot_id: slot, reason_code: 'other'})), code);
  move(SLOT, 'invalid_event');
  move(openSlot(f, 'prv-001', '2026-12-22').slot_id, 'invalid_event');
  move('slot:prv-003:loc-001:in_person:20261228T0915', 'invalid_event');
  move('slot:prv-003:loc-003:in_person:20261228T0900', 'not_found');
  move('bad', 'invalid_event');
  move(slots(f, 'prv-003', '2026-12-28').find(s => s.state === 'booked').slot_id, 'invalid_event');
  // A plan change flags the visit by its date, so moving it across that date sets or clears the flag.
  const g = fixture();
  g.event(event('provider.plan_dropped', {provider_id: 'prv-003', plan_id: 'sunmesa-hmo-bronze', effective_from: '2026-12-25'}));
  const shift = (date, at) => { g.event(event('appointment.practice_rescheduled', {appointment_id: VISIT, new_slot_id: openSlot(g, 'prv-003', date).slot_id, reason_code: 'other'}, at)); return get(g, VISIT); };
  assert.deepEqual([shift('2026-12-24', '2026-12-19T10:00:00-08:00'), shift('2026-12-28', '2026-12-19T11:00:00-08:00')].map(a => [a.out_of_network_after_change, a.coverage_check]), [[false, 'ok'], [true, 'out_of_network']]);
  // Keeping the moved visit: it completes like any other.
  f.event(event('appointment.practice_rescheduled', {appointment_id: VISIT, new_slot_id: openSlot(f, 'prv-003', '2026-12-28').slot_id, reason_code: 'other'}));
  f.event(event('appointment.completed', {appointment_id: VISIT}, '2026-12-28T18:00:00-08:00'));
  assert.equal(get(f, VISIT).status, 'completed');
});

test('completed: only after the start; the patient is returning and may review; one review request', () => {
  const f = fixture();
  refuses(f, () => f.event(event('appointment.completed', {appointment_id: 'appt-0003'}, '2026-12-19T10:59:00-08:00')), 'invalid_event');
  assert.equal(f.call(T('providers.get'), {provider_id: 'prv-004', patient_id: HUI}).patient_status, 'new');
  f.event(event('appointment.completed', {appointment_id: 'appt-0003'}, '2026-12-19T11:20:00-08:00'));
  const a = get(f, 'appt-0003');
  assert.deepEqual([a.status, a.review, a.history.at(-1).text], ['completed', {can_review: true, review_id: null}, 'Visit completed']);
  assert.equal(f.call(T('providers.get'), {provider_id: 'prv-004', patient_id: HUI}).patient_status, 'returning');
  const [notice] = noticesOf(f, 'appt-0003');
  assert.deepEqual([notice.kind, notice.title, notice.delivery], ['review_request', 'How was the visit with Dr. Priya Raman?', 'email']);
  refuses(f, () => f.event(event('appointment.no_show', {appointment_id: 'appt-0003'}, '2026-12-19T11:30:00-08:00')), 'not_booked');
});

test('no_show: the booked policy version\'s fee is recorded and one notice says so', () => {
  const f = fixture();
  refuses(f, () => f.event(event('appointment.no_show', {appointment_id: 'appt-0003'}, '2026-12-19T10:00:00-08:00')), 'invalid_event');
  f.event(event('appointment.no_show', {appointment_id: 'appt-0003'}, '2026-12-19T11:40:00-08:00'));
  const a = get(f, 'appt-0003');
  assert.deepEqual([a.status, a.fee.kind, a.fee.amount_cents, a.fee.status], ['no_show', 'no_show', 5000, 'recorded']);
  assert.equal(noticesOf(f, 'appt-0003')[0].body, 'Your visit with Dr. Priya Raman on Sat, Dec 19, 2026 at 11:00 AM PT was recorded as missed. A missed-visit fee of $50.00 was recorded. Visitwise does not collect it.');
  neutral(f, 'appt-0003');
  refuses(f, () => f.call(T('reviews.submit'), {appointment_id: 'appt-0003', ratings: {overall: 3, bedside: 3, wait: 3}}), 'visit_not_completed');
});

test('reminder_due: one reminder and a history row, nothing else; preferences keep it in the App', () => {
  const f = fixture(), before = get(f, VISIT);
  f.event(event('appointment.reminder_due', {appointment_id: VISIT, lead_hours: 24}, '2026-12-25T10:00:00-08:00'));
  const after = get(f, VISIT), [notice] = noticesOf(f, VISIT);
  assert.deepEqual([after.status, after.slot_id, after.start], [before.status, before.slot_id, before.start]);
  assert.equal(after.history.at(-1).text, 'Reminder sent by Visitwise');
  assert.deepEqual([notice.kind, notice.title, notice.delivery], ['reminder', 'Reminder: visit with Dr. Wenqi Tsao in one day', 'email']);
  assert.doesNotMatch(notice.body, /follow|allerg/i);
  refuses(f, () => f.event(event('appointment.reminder_due', {appointment_id: 'appt-0001', lead_hours: 24}, '2026-12-25T10:01:00-08:00')), 'not_booked');
  const g = fixture();
  assert.deepEqual(g.call(T('preferences.update'), {reminders_email: false, review_requests_email: false}).preferences, {reminders_email: false, reminders_text: false, review_requests_email: false, news_email: false});
  g.event(event('appointment.reminder_due', {appointment_id: VISIT, lead_hours: 48}));
  const [kept] = noticesOf(g, VISIT);
  assert.deepEqual([kept.kind, kept.delivery, kept.mail_event_id, kept.title], ['reminder', 'in_app', null, 'Reminder: visit with Dr. Wenqi Tsao in 2 days']);
  refuses(g, () => g.call(T('notices.outbound'), {notice_id: kept.id}), 'email_off');
  // What always goes out still does.
  g.event(event('appointment.practice_cancelled', {appointment_id: VISIT, reason_code: 'other'}));
  assert.equal(noticesOf(g, VISIT)[0].delivery, 'email');
});

test('plan_added: in network from its date for search and booking, with no notice; it settles an earlier drop', () => {
  const f = fixture(), before = f.data.notices.length;
  const listed = date => f.call(T('search'), {plan_id: 'harborline-epo', specialty_id: 'pediatricians', date_from: date, date_to: date}).results.map(r => r.provider.id);
  assert.ok(!listed('2026-12-28').includes('prv-003'));
  f.event(event('provider.plan_added', {provider_id: 'prv-003', plan_id: 'harborline-epo', effective_from: '2026-12-26'}));
  assert.ok(!listed('2026-12-24').includes('prv-003') && listed('2026-12-28').includes('prv-003'), 'from the date on');
  assert.deepEqual(f.call(T('providers.get'), {provider_id: 'prv-003'}).accepted_plans.filter(p => p.source === 'simulated').map(p => [p.plan_id, p.from, p.active_today]), [['harborline-epo', '2026-12-26', false]]);
  assert.equal(f.data.notices.length, before);
  refuses(f, () => f.event(event('provider.plan_added', {provider_id: 'prv-003', plan_id: 'harborline-epo', effective_from: '2026-12-30'})), 'invalid_event');
  refuses(f, () => f.event(event('provider.plan_added', {provider_id: 'prv-003', plan_id: 'none', effective_from: '2026-12-30'})), 'not_found');
  const g = fixture();
  g.event(event('provider.plan_dropped', {provider_id: 'prv-003', plan_id: 'sunmesa-hmo-bronze', effective_from: '2026-12-25'}));
  assert.equal(get(g, VISIT).out_of_network_after_change, true);
  g.event(event('provider.plan_added', {provider_id: 'prv-003', plan_id: 'sunmesa-hmo-bronze', effective_from: '2026-12-26'}, '2026-12-19T10:00:00-08:00'));
  assert.deepEqual([get(g, VISIT).out_of_network_after_change, get(g, VISIT).coverage_check], [false, 'ok']);
});

test('new_patients_changed: new patients are turned away from the date on; booked and returning ones are not', () => {
  const f = fixture();
  const {booked} = holdAndBook(f, openSlot(f, 'prv-001', '2026-12-29').slot_id, {patient_id: MIA, visit_reason_id: 'sick-visit', intake_answers: INTAKE.jk});
  assert.equal(booked.appointment.patient_status, 'new');
  f.event(event('provider.new_patients_changed', {provider_id: 'prv-001', accepting: false, effective_from: '2026-12-25'}));
  assert.equal(get(f, booked.appointment.id).status, 'booked');
  const hold = f.call(T('slots.hold'), {slot_id: openSlot(f, 'prv-001', '2026-12-25').slot_id}).hold.hold_id, args = {hold_id: hold, visit_reason_id: 'sick-visit', intake_answers: INTAKE.jk};
  refuses(f, () => f.call(T('appointments.book'), {...args, patient_id: MIA}), 'not_accepting_new_patients');
  assert.ok(f.call(T('appointments.book'), {...args, patient_id: LEO}).appointment, 'Leo was seen there in June');
  const p = f.call(T('providers.get'), {provider_id: 'prv-001'}).provider;
  assert.deepEqual([p.accepting_new_today, p.accepting_new.at(-1)], [true, {from: '2026-12-25', accepting: false}]);
  f.event(event('provider.new_patients_changed', {provider_id: 'prv-001', accepting: true, effective_from: '2026-12-25'}, '2026-12-19T10:00:00-08:00'));
  assert.deepEqual(f.call(T('providers.get'), {provider_id: 'prv-001'}).provider.accepting_new.at(-1), {from: '2026-12-25', accepting: true}, 'a later change replaces it');
});

test('review.published: shown as simulated beside the published ones, whose count and average never change', () => {
  const f = fixture(), list = () => f.call(T('reviews.list'), {provider_id: 'prv-001'}), before = list(), card = () => f.call(T('providers.get'), {provider_id: 'prv-001'});
  const payload = {review_id: 'rev-sim-1', provider_id: 'prv-001', ratings: {overall: 1, bedside: null, wait: 2}, text: 'A made-up opinion.', visit_month: '2026-12'};
  f.event(event('review.published', payload));
  const after = list(), sim = after.reviews.find(r => r.id === 'rev-sim-1');
  assert.deepEqual([sim.origin, sim.author_label, sim.verified, sim.date_label], ['simulated', 'Simulated reviewer', false, 'December 19, 2026']);
  assert.deepEqual([after.total, after.summary, card().provider.rating, card().provider.review_count], [before.total + 1, before.summary, 4.8, 49]);
  assert.ok(after.reviews.filter(r => r.id !== 'rev-sim-1').every(r => r.origin === 'published'));
  refuses(f, () => f.event(event('review.published', payload)), 'invalid_event');
  refuses(f, () => f.event(event('review.published', {...payload, review_id: 'rev-0001'})), 'invalid_event');
  refuses(f, () => f.event(event('review.published', {...payload, review_id: 'rev-sim-2', visit_month: '2027-01'})), 'invalid_event');
  refuses(f, () => f.event(event('review.published', {...payload, review_id: 'rev-sim-2', provider_id: 'prv-999'})), 'not_found');
  assert.equal(f.data.notices.length, 2, 'no notice');
});

test('every event leaves the package catalog as it was, and none of the shipped examples is a review', () => {
  packageData.useCatalog(TEST_CATALOG);
  const text = () => JSON.stringify([...packageData.get().store.part('la').providers.values()]), before = text(), f = fixture();
  f.event(event('provider.plan_dropped', {provider_id: 'prv-003', plan_id: 'sunmesa-hmo-bronze', effective_from: '2026-12-25'}));
  f.event(event('provider.new_patients_changed', {provider_id: 'prv-003', accepting: false, effective_from: '2026-12-25'}));
  f.call(T('providers.get'), {provider_id: 'prv-003'});
  assert.equal(text(), before);
  assert.equal(fixture({seed: household()}).call(T('providers.get'), {provider_id: 'prv-003'}).provider.accepting_new_today, true);
  for (const e of [require('../../examples/scenario.json'), ...require('../../examples/events.json')]) assert.notEqual(e.operation, T('review.published'));
});
