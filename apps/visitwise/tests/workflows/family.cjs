'use strict';
// Workflow 6: people in the household, their plans on file and cards, own reviews, the care team and read notices.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, HUI, PARTNER, MIA, LEO, HOLDER, INTAKE, refuses, schemaRefuses, openSlot, holdAndBook} = require('./util.cjs');

const people = f => f.call(T('household.get')).patients;
const RATINGS = {overall: 5, bedside: 4, wait: 3};

test('patients: add a dependent with a guardian, an adult without one; the refusals change nothing', () => {
  const f = fixture(), baby = {first_name: 'Nora', last_name: 'Lin', birth_date: '2026-11-20', sex: 'female', relationship: 'child'};
  refuses(f, () => f.call(T('patients.add'), baby), 'guardian_required');
  refuses(f, () => f.call(T('patients.add'), {...baby, guardian_person_id: 'person-nobody'}), 'invalid_guardian');
  refuses(f, () => f.call(T('patients.add'), {...baby, guardian_person_id: 'person-patient-003'}), 'invalid_guardian');   // Mia is nine
  refuses(f, () => f.call(T('patients.add'), {...baby, birth_date: '2027-01-01', guardian_person_id: HOLDER}), 'invalid_arguments');
  refuses(f, () => f.call(T('patients.add'), {...baby, relationship: 'other', birth_date: '2012-01-01'}), 'guardian_required');   // any minor
  schemaRefuses(f, T('patients.add'), {...baby, relationship: 'self', guardian_person_id: HOLDER});
  const nora = f.call(T('patients.add'), {...baby, guardian_person_id: HOLDER}).patient;
  assert.deepEqual([nora.id, nora.person_id, nora.age, nora.is_dependent, nora.coverages], ['pat-005', 'person-local-pat-005', 0, true, []]);
  refuses(f, () => f.call(T('patients.add'), {...baby, first_name: 'NORA', guardian_person_id: 'person-patient-002'}), 'patient_exists');
  const wei = f.call(T('patients.add'), {first_name: 'Wei', last_name: 'Lin', birth_date: '1958-03-02', sex: 'male', relationship: 'parent'}).patient;
  assert.deepEqual([wei.id, wei.guardian_person_id], ['pat-006', null]);
  // A plan, a visit for her, and the notice to her guardian.
  f.call(T('insurance.set'), {patient_id: nora.id, action: 'add', plan_id: 'cobaltcare-ppo-silver', member_id: 'CCS-4417-0925'});
  const {booked} = holdAndBook(f, openSlot(f, 'prv-001', '2026-12-22').slot_id, {patient_id: nora.id, visit_reason_id: 'sick-visit', intake_answers: INTAKE.jk});
  assert.equal(f.call(T('notices.list'), {appointment_id: booked.appointment.id}).notices[0].recipient_person_id, HOLDER);
  // She cannot be removed while a visit is booked.
  refuses(f, () => f.call(T('patients.remove'), {patient_id: nora.id}), 'has_upcoming_visits');
  f.call(T('appointments.cancel'), {appointment_id: booked.appointment.id});
  assert.deepEqual(f.call(T('patients.remove'), {patient_id: nora.id}), {patient_id: nora.id, removed: true});
  assert.ok(!people(f).some(p => p.id === nora.id));
  assert.equal(f.call(T('appointments.get'), {appointment_id: booked.appointment.id}).appointment.patient.first_name, 'Nora', 'her visits stay on record');
  refuses(f, () => f.call(T('search'), {patient_id: nora.id}), 'not_found');
  assert.equal(f.call(T('patients.add'), {...baby, guardian_person_id: HOLDER}).patient.id, 'pat-007', 'an id is never used twice');
});

test('patients: update keeps what is not given; the account holder keeps being the holder; a guardian stays', () => {
  const f = fixture(), partner = f.call(T('patients.update'), {patient_id: PARTNER, relationship: 'spouse', first_name: ' Haoran '}).patient;
  assert.deepEqual([partner.first_name, partner.relationship, partner.birth_date], ['Haoran', 'spouse', '1986-11-27']);
  assert.equal(f.call(T('patients.update'), {patient_id: MIA, guardian_person_id: 'person-patient-002'}).patient.guardian_person_id, 'person-patient-002');
  refuses(f, () => f.call(T('patients.remove'), {patient_id: PARTNER}), 'is_guardian');
  refuses(f, () => f.call(T('patients.update'), {patient_id: MIA, guardian_person_id: null}), 'guardian_required');
  refuses(f, () => f.call(T('patients.update'), {patient_id: MIA, first_name: 'Leo', birth_date: '2020-10-04'}), 'patient_exists');
  refuses(f, () => f.call(T('patients.update'), {patient_id: HUI, relationship: 'other'}), 'account_holder');
  refuses(f, () => f.call(T('patients.remove'), {patient_id: HUI}), 'account_holder');
  refuses(f, () => f.call(T('patients.update'), {patient_id: LEO}), 'invalid_arguments');
  refuses(f, () => f.call(T('patients.update'), {patient_id: LEO, first_name: '  '}), 'invalid_arguments');
  assert.equal(f.call(T('patients.update'), {patient_id: HUI, last_name: 'Lin-Park'}).patient.last_name, 'Lin-Park');
  assert.equal(f.call(T('household.get')).account.last_name, 'Lin-Park');
});

test('insurance: the plan\'s example: end a plan on a date and add the next, and a search for a later visit uses the new one', () => {
  const f = fixture(), leo = () => people(f).find(p => p.id === LEO);
  // The proposal's sentence for Mia, here for Leo: ends 2026-12-31, new plan from 2027-01-01.
  const out = f.call(T('insurance.set'), {patient_id: LEO, action: 'replace', coverage_id: 'cov-006', plan_id: 'sunmesa-hmo-bronze', member_id: 'SMB-88120-04', group_number: 'G-77', start_date: '2027-01-01'});
  assert.deepEqual([out.coverage.id, out.coverage.from, out.coverage.to, out.coverage.group_number], ['cov-007', '2027-01-01', null, 'G-77']);
  const [old, next] = leo().coverages;
  assert.deepEqual([old.to, old.last_day, old.active_today, next.active_today, leo().current_coverage_id], ['2027-01-01', '2026-12-31', true, false, 'cov-006']);
  // Dr. Tsao takes Sunmesa; Dr. Feld takes CobaltCare only.
  const found = date => f.call(T('search'), {specialty_id: 'pediatricians', patient_id: LEO, date_from: date, date_to: '2027-01-08'}).results;
  assert.ok(found('2027-01-02').every(r => f.call(T('providers.get'), {provider_id: r.provider.id}).accepted_plans.some(p => p.plan_id === 'sunmesa-hmo-bronze')));
  assert.ok(found('2027-01-02').some(r => r.provider.id === 'prv-003'));
  // The other way: end first, then add.
  const g = fixture();
  assert.equal(g.call(T('insurance.set'), {patient_id: LEO, action: 'end', coverage_id: 'cov-006', end_date: '2026-12-31'}).coverage.last_day, '2026-12-31');
  assert.equal(g.call(T('insurance.set'), {patient_id: LEO, action: 'add', plan_id: 'sunmesa-hmo-bronze', member_id: 'SMB-88120-04', start_date: '2027-01-01'}).patient.coverages.length, 2);
});

test('insurance: refusals, plans of another kind side by side, corrections and removal', () => {
  const f = fixture(), set = args => f.call(T('insurance.set'), {patient_id: HUI, ...args}), add = {action: 'add', plan_id: 'sunmesa-hmo-bronze', member_id: 'SMB-10000-01'};
  refuses(f, () => set(add), 'plan_overlap');
  refuses(f, () => set({...add, start_date: '2027-06-01'}), 'plan_overlap');
  refuses(f, () => set({...add, start_date: '2024-06-01', end_date: '2024-05-01'}), 'invalid_date_range');
  assert.equal(set({...add, start_date: '2024-06-01', end_date: '2025-01-31'}).coverage.last_day, '2025-01-31', 'dates before the current plan are free');
  refuses(f, () => set({action: 'replace', coverage_id: 'cov-001', plan_id: 'harborline-epo', member_id: 'HLE-1000', start_date: '2025-02-01'}), 'invalid_date_range');
  refuses(f, () => set({action: 'replace', coverage_id: 'cov-001', plan_id: 'harborline-epo', member_id: 'HLE-1000'}), 'invalid_arguments');
  refuses(f, () => set({action: 'end', coverage_id: 'cov-001', end_date: '2027-01-01', plan_id: 'harborline-epo'}), 'invalid_arguments');
  refuses(f, () => set({action: 'end', coverage_id: 'cov-001', end_date: '2027-02-30'}), 'invalid_arguments');
  refuses(f, () => set({action: 'end', coverage_id: 'cov-003', end_date: '2027-01-01'}), 'not_found');
  refuses(f, () => set({...add, plan_id: 'none'}), 'not_found');
  refuses(f, () => set({action: 'edit', coverage_id: 'cov-001'}), 'invalid_arguments');
  schemaRefuses(f, T('insurance.set'), {patient_id: HUI, ...add, member_id: 'lower case'});
  // A dental plan beside the medical one.
  const dental = set({action: 'add', plan_id: 'brightsmile-dppo', member_id: 'BSD-5501'});
  assert.deepEqual([dental.coverage.kind, dental.patient.coverages.filter(c => c.active_today).length, dental.patient.current_coverage_id], ['dental', 2, 'cov-001']);
  assert.deepEqual(set({action: 'edit', coverage_id: 'cov-001', group_number: 'GRP-9'}).coverage.group_number, 'GRP-9');
  refuses(f, () => set({action: 'remove', coverage_id: 'cov-001'}), 'coverage_in_use');
  assert.equal(set({action: 'remove', coverage_id: dental.coverage.id}).coverage, null);
  assert.equal(set({action: 'add', plan_id: 'brightsmile-dppo', member_id: 'BSD-5501'}).coverage.id, 'cov-009', 'a removed id is not given out again');
  // Ending the plan a booked visit uses names the visit and changes nothing about it.
  const out = f.call(T('insurance.set'), {patient_id: MIA, action: 'end', coverage_id: 'cov-004', end_date: '2026-12-20'});
  assert.deepEqual(out.affected_appointments, [{appointment_id: 'appt-0004', reason: 'coverage_not_active'}]);
  const visit = f.call(T('appointments.get'), {appointment_id: 'appt-0004'}).appointment;
  assert.deepEqual([visit.status, visit.coverage.coverage_id, visit.coverage_check], ['booked', 'cov-004', 'coverage_not_active']);
});

test('insurance: a dental plan is used where the dentist takes it, the medical plan elsewhere', () => {
  const {catalogWith} = require('./util.cjs');
  const f = fixture({catalog: catalogWith(({la}) => { la.providers.find(p => p.id === 'prv-007').accepted_plans = [{plan_id: 'brightsmile-dppo', from: null, to: null, source: 'synthetic'}]; })});
  const times = {specialty_id: 'dermatologists', patient_id: HUI, date_from: '2026-12-20', date_to: '2026-12-31'};
  assert.equal(f.call(T('search'), times).results.some(r => r.provider.id === 'prv-007'), false);
  const dental = f.call(T('insurance.set'), {patient_id: HUI, action: 'add', plan_id: 'brightsmile-dppo', member_id: 'BSD-5501'}).coverage;
  assert.equal(f.call(T('search'), times).results.find(r => r.provider.id === 'prv-007').in_network, true);
  const {booked} = holdAndBook(f, openSlot(f, 'prv-007', '2026-12-20').slot_id, {patient_id: HUI, visit_reason_id: 'skin-check', intake_answers: INTAKE.bd});
  assert.equal(booked.appointment.coverage.coverage_id, dental.id);
  const other = holdAndBook(f, openSlot(f, 'prv-004', '2026-12-24').slot_id, {patient_id: HUI, visit_reason_id: 'sick-visit', intake_answers: INTAKE.cfm}).booked;
  assert.equal(other.appointment.coverage.coverage_id, 'cov-001');
});

test('insurance cards: current ones first, with the last covered day', () => {
  const f = fixture(), cards = f.call(T('insurance.cards'), {patient_id: MIA}).cards;
  assert.deepEqual(cards.map(c => [c.coverage_id, c.state, c.last_day]), [['cov-004', 'active', '2027-01-31'], ['cov-005', 'upcoming', null], ['cov-003', 'ended', '2026-01-31']]);
  assert.deepEqual([cards[0].carrier.name, cards[0].plan_name, cards[0].kind, cards[0].member_id], ['Sunmesa Health', 'Sunmesa HMO Bronze', 'medical', 'SMB-88120-03']);
  assert.equal(f.call(T('insurance.cards')).cards.length, 6);
});

test('own reviews: one per completed visit, shown apart from the published ones, edited with the earlier text kept', () => {
  const f = fixture(), before = f.call(T('reviews.list'), {provider_id: 'prv-003'});
  assert.deepEqual(f.call(T('reviews.mine')).to_review.map(v => [v.appointment_id, v.provider.id]), [['appt-0001', 'prv-001'], ['appt-0002', 'prv-003']]);
  refuses(f, () => f.call(T('reviews.submit'), {appointment_id: 'appt-0004', ratings: RATINGS}), 'visit_not_completed');
  refuses(f, () => f.call(T('reviews.submit'), {appointment_id: 'appt-0005', ratings: RATINGS}), 'visit_not_completed');
  refuses(f, () => f.call(T('reviews.submit'), {appointment_id: 'appt-0999', ratings: RATINGS}), 'not_found');
  schemaRefuses(f, T('reviews.submit'), {appointment_id: 'appt-0002', ratings: {overall: 6, bedside: 5, wait: 5}});
  schemaRefuses(f, T('reviews.submit'), {appointment_id: 'appt-0002', ratings: {overall: 5}});
  const r = f.call(T('reviews.submit'), {appointment_id: 'appt-0002', ratings: RATINGS, text: ' On time. '}).review;
  assert.deepEqual([r.id, r.text, r.provider_id, r.patient_id, r.revision_count], ['rvw-0001', 'On time.', 'prv-003', MIA, 0]);
  refuses(f, () => f.call(T('reviews.submit'), {appointment_id: 'appt-0002', ratings: RATINGS}), 'already_reviewed');
  const after = f.call(T('reviews.list'), {provider_id: 'prv-003'});
  assert.deepEqual(after.mine.map(x => x.id), ['rvw-0001']);
  assert.deepEqual([after.total, after.summary, after.reviews], [before.total, before.summary, before.reviews], 'the published reviews, count and average are untouched');
  assert.equal(f.call(T('providers.get'), {provider_id: 'prv-003'}).provider.review_count, before.summary.count);
  f.minutes(60);
  const edited = f.call(T('reviews.update'), {review_id: r.id, ratings: {overall: 4, bedside: 4, wait: 3}}).review;
  assert.deepEqual([edited.ratings.overall, edited.text, edited.revision_count, edited.updated_at], [4, 'On time.', 1, '2026-12-19T10:00:00-08:00']);
  assert.deepEqual(f.data.reviews[0].revisions, [{ratings: RATINGS, text: 'On time.', at: r.submitted_at}]);
  refuses(f, () => f.call(T('reviews.update'), {review_id: r.id}), 'invalid_arguments');
  refuses(f, () => f.call(T('reviews.update'), {review_id: 'rev-0001', text: 'not ours'}), 'not_found');
  assert.deepEqual(f.call(T('appointments.get'), {appointment_id: 'appt-0002'}).appointment.review, {can_review: false, review_id: 'rvw-0001'});
  assert.deepEqual([f.call(T('reviews.mine')).reviews.length, f.call(T('reviews.mine')).to_review.length], [1, 1]);
});

test('care team: saved clinicians first, then those seen or booked, with last and next visits per patient', () => {
  const f = fixture(), team = f.call(T('care_team.get')).clinicians, row = id => team.find(c => c.provider.id === id);
  assert.deepEqual(team.slice(0, 2).map(c => [c.provider.id, c.saved]), [['prv-001', true], ['prv-007', true]], 'saved first, the one seen last on top');
  assert.deepEqual([row('prv-003').past, row('prv-003').upcoming, row('prv-003').visit_count, row('prv-003').last_visit.appointment_id, row('prv-003').next_visit.appointment_id], [true, true, 1, 'appt-0002', 'appt-0004']);
  assert.deepEqual([row('prv-007').past, row('prv-007').last_visit, row('prv-007').saved_at], [false, null, '2026-08-02T20:15:00-07:00']);
  assert.ok(!team.some(c => c.provider.id === 'prv-002' && !c.upcoming && !c.past), 'canceled visits alone do not make a care team');
  assert.deepEqual(f.call(T('care_team.get'), {patient_id: MIA}).clinicians.map(c => c.provider.id), ['prv-003']);
  const profile = f.call(T('providers.get'), {provider_id: 'prv-003'}).care_team;
  assert.deepEqual(profile, {saved: false, saved_at: null, visit_count: 1, last_visit_at: '2025-09-20T09:30:00-07:00', next_visit_at: '2026-12-26T10:00:00-08:00'});
});

test('notices: unread count, filters and marking as read', () => {
  const f = fixture(), list = args => f.call(T('notices.list'), args);
  assert.deepEqual([list({}).unread_count, f.call(T('household.get')).unread_notices, list({}).notices.map(x => x.category)], [2, 2, ['visits', 'visits']]);
  assert.deepEqual(f.call(T('notices.mark_read'), {notice_ids: ['ntc-0001']}), {marked: 1, unread_count: 1});
  assert.deepEqual(list({unread_only: true}).notices.map(x => x.id), ['ntc-0002']);
  assert.equal(f.data.notices[0].read_at, '2026-12-19T09:00:00-08:00');
  assert.deepEqual(f.call(T('notices.mark_read'), {all: true}), {marked: 1, unread_count: 0});
  assert.equal(f.call(T('notices.mark_read'), {all: true}).marked, 0);
  assert.deepEqual(list({kind: 'reminder'}).notices, []);
  refuses(f, () => f.call(T('notices.mark_read'), {}), 'invalid_arguments');
  refuses(f, () => f.call(T('notices.mark_read'), {notice_ids: ['ntc-0001'], all: true}), 'invalid_arguments');
  refuses(f, () => f.call(T('notices.mark_read'), {notice_ids: ['ntc-0099']}), 'not_found');
});
