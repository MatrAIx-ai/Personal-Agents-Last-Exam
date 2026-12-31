'use strict';
// Workflow 6 (v1 part) and the read-only views: household, saved providers, appointments, reviews and specialties.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, HUI, MIA, LEO, refuses, schemaRefuses} = require('./util.cjs');

test('household: patients with ages, guardians and plans on file; the plan active today', () => {
  const f = fixture();
  const h = f.call(T('household.get'));
  assert.equal(h.account_id, 'acct-patient-001');
  assert.equal(h.account_holder_person_id, 'person-patient-001');
  assert.equal(h.home_zip, '90034');
  assert.deepEqual(h.patients.map(p => [p.id, p.relationship, p.age, p.is_dependent]),
    [['pat-001', 'self', 38, false], ['pat-002', 'partner', 40, false], ['pat-003', 'child', 9, true], ['pat-004', 'child', 6, true]]);
  const mia = h.patients.find(p => p.id === MIA);
  assert.equal(mia.guardian_person_id, 'person-patient-001');
  assert.equal(mia.current_coverage_id, 'cov-004');
  assert.deepEqual(mia.coverages.map(c => [c.id, c.plan_name, c.from, c.to, c.active_today]), [
    ['cov-003', 'CobaltCare PPO Silver', '2025-02-01', '2026-02-01', false],
    ['cov-004', 'Sunmesa HMO Bronze', '2026-02-01', '2027-02-01', true],
    ['cov-005', 'Harborline Choice EPO', '2027-02-01', null, false]]);
  f.advance('2027-02-01T08:00:00-08:00');
  assert.equal(f.call(T('household.get')).patients.find(p => p.id === MIA).current_coverage_id, 'cov-005', 'the February switch');
});

test('saved providers: add, already_saved, remove, not_found', () => {
  const f = fixture();
  assert.deepEqual(f.call(T('household.get')).saved_providers.map(p => p.id), ['prv-001', 'prv-007']);
  const added = f.call(T('saved.add'), {provider_id: 'prv-003'});
  assert.deepEqual(added, {provider_id: 'prv-003', saved: true, saved_provider_ids: ['prv-001', 'prv-007', 'prv-003']});
  assert.equal(f.call(T('providers.get'), {provider_id: 'prv-003'}).saved, true);
  refuses(f, () => f.call(T('saved.add'), {provider_id: 'prv-003'}), 'already_saved');
  refuses(f, () => f.call(T('saved.add'), {provider_id: 'prv-999'}), 'not_found');
  const removed = f.call(T('saved.remove'), {provider_id: 'prv-001'});
  assert.deepEqual(removed.saved_provider_ids, ['prv-007', 'prv-003']);
  refuses(f, () => f.call(T('saved.remove'), {provider_id: 'prv-001'}), 'not_found');
  schemaRefuses(f, T('saved.add'), {provider_id: 'prv-002', extra: true});
});

test('appointments: upcoming soonest first, past newest first, per patient; one appointment with its pinned policy', () => {
  const f = fixture();
  assert.deepEqual(f.call(T('appointments.list')).appointments.map(a => a.id), ['appt-0003', 'appt-0004']);
  assert.deepEqual(f.call(T('appointments.list'), {when: 'past'}).appointments.map(a => a.id), ['appt-0001', 'appt-0005', 'appt-0006', 'appt-0002']);
  assert.equal(f.call(T('appointments.list'), {when: 'all'}).appointments.length, 6);
  assert.deepEqual(f.call(T('appointments.list'), {patient_id: MIA, when: 'all'}).appointments.map(a => a.id), ['appt-0004', 'appt-0002']);
  assert.deepEqual(f.call(T('appointments.list'), {patient_id: LEO}).appointments, []);
  refuses(f, () => f.call(T('appointments.list'), {patient_id: 'pat-999'}), 'not_found');

  const a = f.call(T('appointments.get'), {appointment_id: 'appt-0006'}).appointment;
  assert.equal(a.status, 'no_show');
  assert.equal(a.upcoming, false);
  assert.equal(a.policy.version, 1, 'booked under version 1 and keeps it after version 2 started');
  assert.equal(a.policy.no_show_fee_cents, 4000);
  const mia = f.call(T('appointments.get'), {appointment_id: 'appt-0004'}).appointment;
  assert.deepEqual(mia.notice_ids, ['ntc-0002']);
  assert.equal(mia.visit_reason.label, 'Follow-up visit');
  assert.equal(mia.location.neighborhood, 'Palms');
  assert.equal(mia.moved_by_practice, null);
  refuses(f, () => f.call(T('appointments.get'), {appointment_id: 'appt-9999'}), 'not_found');
  // Hui's 11:00 visit is upcoming until it starts.
  f.advance('2026-12-19T11:00:00-08:00');
  assert.deepEqual(f.call(T('appointments.list'), {patient_id: HUI}).appointments, []);
  assert.deepEqual(f.call(T('appointments.list'), {patient_id: HUI, when: 'past'}).appointments.map(a => a.id), ['appt-0003']);
});

test('reviews: written ones first and newest first by default, sorted by rating, paged, with the combined summary', () => {
  const f = fixture();
  const r = f.call(T('reviews.list'), {provider_id: 'prv-001'});
  assert.deepEqual(r.reviews.map(x => x.id), ['rev-0001', 'rev-0002', 'rev-0003']);
  assert.deepEqual([r.sort, r.query, r.total, r.keywords], ['relevant', null, 3, []], 'under five written reviews there are no keywords');
  assert.deepEqual(r.summary, {count: 49, overall: 4.8, bedside: 4.9, wait: 4.4}, 'the published total, which covers more reviews than are stored');
  assert.deepEqual(f.call(T('reviews.list'), {provider_id: 'prv-001', sort: 'lowest'}).reviews.map(x => x.id), ['rev-0003', 'rev-0001', 'rev-0002']);
  assert.deepEqual(f.call(T('reviews.list'), {provider_id: 'prv-001', sort: 'highest'}).reviews.map(x => x.id), ['rev-0001', 'rev-0002', 'rev-0003']);
  assert.deepEqual(f.call(T('reviews.list'), {provider_id: 'prv-001', page: 2}).reviews, []);
  const none = f.call(T('reviews.list'), {provider_id: 'prv-006'});
  assert.deepEqual([none.total, none.summary.count, none.summary.overall], [0, 0, null]);
  refuses(f, () => f.call(T('reviews.list'), {provider_id: 'prv-999'}), 'not_found');
});

test('specialties: the package list with metro counts, and one specialty by city and neighborhood', () => {
  const f = fixture();
  const list = f.call(T('specialties.list'));
  assert.equal(list.specialties.length, 72, 'the 72 Zocdoc specialties');
  assert.deepEqual(list.specialties.map(s => s.order), [...list.specialties.map(s => s.order)].sort((a, b) => a - b));
  assert.equal(list.specialties.find(s => s.id === 'pediatricians').provider_count, 3);
  assert.equal(list.specialties.find(s => s.id === 'cardiologists').provider_count, 0);
  assert.ok(list.visit_reasons.length > 50);
  const peds = f.call(T('specialties.get'), {specialty_id: 'pediatricians'});
  assert.equal(peds.total, 3);
  assert.deepEqual(peds.by_city, [{city: 'Los Angeles', count: 3, neighborhoods: [{name: 'Rancho Park', count: 2}, {name: 'Palms', count: 1}]}]);
  assert.deepEqual(peds.top_providers.map(p => p.id), ['prv-001', 'prv-003', 'prv-002'], 'by rating');
  assert.ok(peds.visit_reasons.every(r => r.specialty_ids.includes('pediatricians')));
  const derm = f.call(T('specialties.get'), {specialty_id: 'dermatologists'});
  assert.deepEqual(derm.by_city.map(c => c.city), ['Long Beach', 'Los Angeles'], 'ties by city name');
  refuses(f, () => f.call(T('specialties.get'), {specialty_id: 'no-such'}), 'not_found');
});
