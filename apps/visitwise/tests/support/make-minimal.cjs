#!/usr/bin/env node
'use strict';
// Makes fixtures/minimal.json, the small account the bare Host, the public verifier and the examples start from: Hui, her
// partner and their two children in Los Angeles, with clinicians of the package catalog whose ids are fixed (the
// Zocdoc-sourced ones). Run it again when their hours change: node tests/support/make-minimal.cjs
const fs = require('node:fs');
const path = require('node:path');
const {replay} = require('./replay.cjs');

const root = path.resolve(__dirname, '..', '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const NOW = read('fixtures/clock.json').initial_time, HUI = 'pat-001', HAORAN = 'pat-002', MIA = 'pat-003', LEO = 'pat-004', PED = 'prv-z12637', PCP = 'prv-z601676', SECOND = 'prv-1689201543';   // SECOND: the plan link is ours, so an example may end it
const person = (n, first, birth, sex, relationship, coverages) => ({id: 'pat-00' + n, person_id: 'person-patient-00' + n, first_name: first, last_name: 'Lin', birth_date: birth, sex, relationship,
  guardian_person_id: relationship === 'child' ? 'person-patient-001' : null, coverages});
const cover = (id, member, from = '2025-01-01', to = null, plan = 'aetna-ppo') => ({id, plan_id: plan, member_id: member, group_number: 'GRP-20418', from, to});

const r = replay({
  schema: 'visitwise.seed.v3', seed_id: 'minimal', account_id: 'acct-patient-001', virtual_now: '2025-01-06T19:10:00-08:00', home_metro: 'la', home_zip: '90034',
  account: {registered: true, email: 'hui.lin@example.com', phone: '(310) 555-0147', address: {street: '3407 Tabor St', city: 'Los Angeles', state: 'CA', zip: '90034'}, preferred_language: 'English',
    created_at: '2025-01-06T19:10:00-08:00', password_updated_at: '2025-01-06T19:10:00-08:00'},
  household: {account_holder_person_id: 'person-patient-001', patients: [
    person(1, 'Hui', '1988-04-09', 'female', 'self', [cover('cov-001', 'AET-4417-0921')]), person(2, 'Haoran', '1986-10-27', 'male', 'partner', [cover('cov-002', 'AET-3318-2207')]),
    person(3, 'Mia', '2017-05-12', 'female', 'child', [cover('cov-003', 'AET-4417-0923')]), person(4, 'Leo', '2020-09-03', 'male', 'child', [cover('cov-004', 'AET-4417-0924')])]},
  saved: [], appointments: [], fees: [], notices: [], reviews: []
}, {binding: read('fixtures/binding.json')});

const visit = (booked, options) => r.at(booked).book(options);
const past = (booked, options) => { const v = visit(booked, options); r.complete(v.id); return v; };
past('2025-02-17T20:15:00-08:00', {patient_id: LEO, provider_id: PED, visit_reason_id: 'sick-child-visit', from: '2025-02-18'});
r.at('2025-02-18T20:40:00-08:00').write('saved.add', {provider_id: PED});
past('2025-04-01T12:05:00-07:00', {patient_id: HAORAN, provider_id: PCP, visit_reason_id: 'new-patient-visit', from: '2025-04-09'});
past('2025-05-06T21:15:00-07:00', {patient_id: LEO, provider_id: PED, visit_reason_id: 'annual-pediatric-checkup', from: '2025-05-20'});
past('2025-08-04T12:20:00-07:00', {patient_id: HUI, provider_id: PCP, visit_reason_id: 'annual-physical', from: '2025-08-20'});
const sports = past('2025-09-02T21:05:00-07:00', {patient_id: MIA, provider_id: PED, visit_reason_id: 'pediatric-sports-physical', from: '2025-09-12'});
r.at('2025-09-14T19:30:00-07:00').write('reviews.submit', {appointment_id: sports.id, ratings: {overall: 5, bedside: 5, wait: 4}, text: 'The form was ready before we left, and Mia was at ease.'});
past('2025-10-28T20:30:00-07:00', {patient_id: MIA, provider_id: PED, visit_reason_id: 'immunization', from: '2025-11-07'});
const missed = visit('2025-12-08T09:00:00-08:00', {patient_id: HAORAN, provider_id: PCP, visit_reason_id: 'flu-shot', from: '2025-12-15'});
r.miss(missed.id);
past('2026-01-19T19:45:00-08:00', {patient_id: MIA, provider_id: PED, visit_reason_id: 'sick-child-visit', from: '2026-01-20'});
past('2026-03-02T08:45:00-08:00', {patient_id: HAORAN, provider_id: PCP, visit_reason_id: 'annual-physical', from: '2026-03-16'});
r.at('2026-03-20T18:10:00-07:00').write('saved.add', {provider_id: PCP});
const spring = visit('2026-05-04T20:00:00-07:00', {patient_id: LEO, provider_id: PED, visit_reason_id: 'annual-pediatric-checkup', from: '2026-05-19'});
const moved = r.at('2026-05-11T12:30:00-07:00').reschedule(spring, {from: '2026-06-02'});
r.complete(moved.id);
const august = past('2026-08-03T12:10:00-07:00', {patient_id: HUI, provider_id: PCP, visit_reason_id: 'annual-physical', from: '2026-08-19'});
r.at('2026-08-20T19:00:00-07:00').write('reviews.submit', {appointment_id: august.id, ratings: {overall: 5, bedside: 4, wait: 5}, text: 'On time, and every question got an answer.'});
const flu = visit('2026-11-02T18:25:00-08:00', {patient_id: HUI, provider_id: PCP, visit_reason_id: 'flu-shot', from: '2026-11-10'});
const lateBy = new Date(Date.parse(flu.start) - 20 * 3600000).toISOString().replace('.000Z', 'Z');
r.at(lateBy).write('appointments.cancel', {appointment_id: flu.id, reason_code: 'schedule_conflict'});
past('2026-11-12T19:00:00-08:00', {patient_id: MIA, provider_id: PED, visit_reason_id: 'immunization', from: '2026-11-20'});
r.at('2026-11-28T10:20:00-08:00').write('saved.add', {provider_id: 'prv-z740118'});
// Upcoming: Hui on Monday (inside the 48-hour window), Haoran on Wednesday or later, and Leo after the holidays, with another pediatrician.
const soon = visit('2026-12-10T19:40:00-08:00', {patient_id: HUI, provider_id: PCP, visit_reason_id: 'follow-up-visit', from: '2026-12-21'});
visit('2026-12-11T12:15:00-08:00', {patient_id: HAORAN, provider_id: PCP, visit_reason_id: 'flu-shot', from: '2026-12-22'});
visit('2026-12-13T08:05:00-08:00', {patient_id: LEO, provider_id: SECOND, visit_reason_id: 'pediatric-consultation', from: '2026-12-29'});
r.remind(soon.id, 72);
const data = r.finish(NOW, {readUntil: '2026-12-12T00:00:00-08:00'});
fs.writeFileSync(path.join(root, 'fixtures/minimal.json'), JSON.stringify(data, null, 2) + '\n');
const {records} = require('../../plugin.cjs');
console.log('fixtures/minimal.json: ' + records(data).length + ' records, ' + data.appointments.map(a => a.id + ' ' + a.start.slice(0, 16) + ' ' + a.status).join('; '));
