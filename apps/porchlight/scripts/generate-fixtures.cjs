#!/usr/bin/env node
'use strict';
// Writes the three June 2027 smoke seeds, their bindings and clocks, their dataset descriptor and the
// example events and notices, by replaying a hand-authored history through the App handlers (tests/harness.cjs).
// Every record, ID, total and notice therefore comes from the same code the App runs.
//   fixtures/smoke/steady/                             steady weeks (the seed of most tests and of the steady Host)
//   fixtures/smoke/substitute/                         a caregiver out, with an offer pending
//   fixtures/smoke/over-authorization/                 a week above its authorization, with a disputed record
//   fixtures/smoke/dataset.json                        the descriptor of the three smoke seeds
// The package's default seed is the okafor evaluation seed (scripts/generate-dataset.cjs), not one of these.
// Run from anywhere: node scripts/generate-fixtures.cjs [--check]
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const time = require('../src/time.cjs');
const plugin = require('../plugin.cjs');
const {fixture} = require('../tests/harness.cjs');

const ZONE = 'America/Chicago';
const at = (date, hhmm) => time.format(ZONE, time.atLocal(ZONE, date, hhmm));
const AGENCY = {name: 'Hollowbrook Home Companions', phone: '+1-555-0142', email: 'care-team@hollowbrook.example', time_zone: ZONE,
  notice_hours: 24, minimum_visit_minutes: 120, hourly_rate_cents: 3400, dispute_days: 7, check_in_early_minutes: 120};
const ROSTER = [
  ['cg-1', 'Rosalind Achterberg', 'person-rosalind', ['English', 'Dutch'], ['personal care', 'meal preparation']],
  ['cg-2', 'Teodoro Villalba', 'person-teodoro', ['English', 'Spanish'], ['mobility support', 'personal care']],
  ['cg-3', 'Priya Venkatraman', 'person-priya', ['English', 'Tamil'], ['medication reminders', 'meal preparation']],
  ['cg-4', 'Marguerite Osei-Lambert', 'person-marguerite', ['English', 'French'], ['memory care', 'companionship']],
  ['cg-5', 'Bertrand Kowalczyk', 'person-bertrand', ['English', 'Polish'], ['mobility support', 'transfers']],
  ['cg-6', 'Hana Morimoto', 'person-hana', ['English', 'Japanese'], ['companionship', 'light housekeeping']],
  ['cg-7', 'Ignatius Fairweather', 'person-ignatius', ['English'], ['personal care', 'overnight support']],
  ['cg-8', 'Lucia Ferreira-Dunn', 'person-lucia', ['English', 'Portuguese'], ['meal preparation', 'errands']],
  ['cg-9', 'Samir Haddadin', 'person-samir', ['English', 'Arabic'], ['mobility support', 'companionship']]
];

// A seed before its history: account, client, policy, roster with marks, the first authorization, and the
// visits the agency had published before the history starts.
function base(spec) {
  const visits = [];
  for (const monday of spec.weeks) {
    for (const [day, from, to, caregiver] of spec.pattern) {
      const date = time.addDays(monday, day), id = 'v-' + (visits.length + 1);
      const start = at(date, from), end = at(date, to);
      visits.push({id, start, end, caregiver_id: caregiver, status: 'scheduled', cancelled_by: null, cancel_reason: null, late: false, fee_minutes: 0, fee_cents: 0,
        created_at: spec.published_at, updated_at: spec.published_at, history: [{at: spec.published_at, action: 'created', start, end, caregiver_id: caregiver, note: 'Published by the agency.'}]});
    }
  }
  return {
    account_id: spec.account_id, owner_person_id: spec.owner.person_id,
    account: {name: spec.owner.name, email: spec.owner.email, role: spec.role, relationship: spec.relationship},
    client: spec.client, agency: AGENCY,
    authorization: {payer: spec.payer, reference: spec.reference, periods: [{id: 'au-1', weekly_minutes: spec.weekly_hours * 60, from: spec.authorized_from, until: null, created_at: spec.authorized_at}]},
    caregivers: ROSTER.map(([id, name, person_id, languages, skills]) => {
      const mark = spec.marks[id];
      return {id, name, person_id, languages, skills, mark: mark ? mark[0] : 'none', note: mark ? mark[1] : '', marked_at: mark ? mark[2] : null};
    }),
    visits, changes: [], offers: [], records: [], disputes: [], notices: [],
    counters: {visit: visits.length, change: 0, offer: 0, record: 0, dispute: 0, authorization: 1}
  };
}
function binding(spec) {
  return {
    people: [{person_id: spec.owner.person_id, name: spec.owner.name}, {person_id: spec.client.person_id, name: spec.client.name},
      ...ROSTER.map(([, name, person_id]) => ({person_id, name}))],
    accounts: [{app_id: 'porchlight', account_id: spec.account_id, owner_person_id: spec.owner.person_id}],
    objects: {porchlight: []}
  };
}
// Replay the steps: ['call', time, tool, args] runs a tool at that time; ['event', time, operation, payload]
// applies an event; ['record', time, visit, check_in, check_out] is a completed visit.
function replay(spec) {
  const seed = base(spec), bind = binding(spec);
  const f = fixture({seed, binding: bind, now: spec.published_at});
  let n = 0;
  for (const step of spec.steps) {
    const [kind, when] = step;
    try {
      if (kind === 'call') { f.advance(when); f.call(step[2], step[3]); }
      else if (kind === 'event') f.event({event_id: spec.prefix + '-' + (++n), at: when, operation: 'porchlight.' + step[2], payload: step[3]});
      else if (kind === 'record') f.event({event_id: spec.prefix + '-' + (++n), at: when, operation: 'porchlight.visit.recorded',
        payload: step[4] === 'no_show' ? {visit_id: step[2], result: 'caregiver_no_show'} : {visit_id: step[2], result: 'completed', check_in: step[3], check_out: step[4]}});
      else throw new Error('Unknown step ' + kind);
    } catch (error) {
      throw new Error(spec.prefix + ' step ' + JSON.stringify(step) + ' failed: ' + (error.code || '') + ' ' + error.message);
    }
  }
  f.advance(spec.clock);
  const data = f.data;
  bind.objects.porchlight = plugin.objects(data);
  return {seed: data, binding: bind, clock: {initial_time: spec.clock}, f};
}
// A completed visit recorded with the given local check-in and check-out, 15 minutes after check-out.
const done = (date, from, to) => ['record', time.format(ZONE, Date.parse(at(date, to)) + 15 * 60000), null, at(date, from), at(date, to)];
const completed = (visit, date, from, to) => { const step = done(date, from, to); step[2] = visit; return step; };

// ---- Seed 1: steady weeks (fixtures/smoke/steady/) ---------------------------------------------------------
// Weeks of May 24 to Jun 14, 2027; clock Monday Jun 7, 08:00. 18 scheduled hours a week against 20 authorized.
// The proposal's six example events apply to this seed, each on its own.
const steady = {
  prefix: 'steady', account_id: 'porchlight-mei', role: 'representative', relationship: 'daughter',
  owner: {person_id: 'person-mei', name: 'Mei Thorvaldsen', email: 'mei.thorvaldsen@mail.example'},
  client: {person_id: 'person-arvid', name: 'Arvid Thorvaldsen', address: '418 Larchmere Lane, Cedar Hollow', notes: 'Uses a walker. Prefers morning visits. Spare key in the lockbox by the side door.'},
  payer: 'Cedar Hollow County Aging Services Program', reference: 'CHC-AUTH-30417', weekly_hours: 20, authorized_from: '2027-01-04', authorized_at: '2026-12-20T09:00:00-06:00',
  weeks: ['2027-05-24', '2027-05-31', '2027-06-07'], published_at: '2027-05-17T10:00:00-05:00',
  pattern: [[0, '09:00', '12:00', 'cg-1'], [2, '09:00', '12:00', 'cg-2'], [3, '14:00', '17:00', 'cg-3'], [4, '13:00', '17:00', 'cg-1'], [5, '10:00', '15:00', 'cg-6']],
  marks: {'cg-1': ['preferred', 'Dad likes her; she knows his routine.', '2027-03-02T19:10:00-06:00'],
    'cg-5': ['do_not_send', 'Dad asked not to have him again after the March visit.', '2027-03-20T18:30:00-05:00']},
  clock: '2027-06-07T08:00:00-05:00',
  steps: [
    ['call', '2027-05-20T19:00:00-05:00', 'porchlight.change.create', {kind: 'extend', visit_id: 'v-5', end: '2027-05-29T16:00:00-05:00', note: 'Longer visit for the garden club outing.'}],
    ['event', '2027-05-21T11:00:00-05:00', 'agency.change_decided', {change_id: 'cr-1', decision: 'approved'}],
    completed('v-1', '2027-05-24', '09:00', '12:00'),
    completed('v-2', '2027-05-26', '08:55', '12:05'),
    ['call', '2027-05-26T20:00:00-05:00', 'porchlight.change.create', {kind: 'add', start: '2027-06-06T10:00:00-05:00', end: '2027-06-06T12:00:00-05:00', note: 'Sunday visit while I am away.'}],
    ['event', '2027-05-27T09:30:00-05:00', 'agency.change_decided', {change_id: 'cr-2', decision: 'declined', reason: 'No caregiver is free that Sunday morning.'}],
    completed('v-3', '2027-05-27', '14:00', '17:00'),
    completed('v-4', '2027-05-28', '13:10', '17:05'),
    completed('v-5', '2027-05-29', '10:00', '16:20'),
    completed('v-6', '2027-05-31', '09:05', '12:10'),
    ['call', '2027-06-02T08:00:00-05:00', 'porchlight.record.dispute', {id: 'tr-6', reason: 'Dad says the caregiver left at noon.', claimed_check_in: '2027-05-31T09:05:00-05:00', claimed_check_out: '2027-05-31T12:00:00-05:00'}],
    completed('v-7', '2027-06-02', '09:00', '12:00'),
    ['record', '2027-06-03T17:30:00-05:00', 'v-8', null, 'no_show'],
    ...['v-16', 'v-17', 'v-18', 'v-19', 'v-20'].map((id, i) => ['event', '2027-06-04T09:00:00-05:00', 'agency.visit_changed',
      {action: 'create', visit_id: id, start: at(time.addDays('2027-06-14', [0, 2, 3, 4, 5][i]), ['09:00', '09:00', '14:00', '13:00', '10:00'][i]),
        end: at(time.addDays('2027-06-14', [0, 2, 3, 4, 5][i]), ['12:00', '12:00', '17:00', '17:00', '15:00'][i]), caregiver_id: ['cg-1', 'cg-2', 'cg-3', 'cg-1', 'cg-6'][i]}]),
    completed('v-9', '2027-06-04', '13:00', '17:00'),
    ['call', '2027-06-05T09:00:00-05:00', 'porchlight.change.create', {kind: 'move', visit_id: 'v-14', start: '2027-06-13T13:00:00-05:00', end: '2027-06-13T17:00:00-05:00', note: 'Friday clinic appointment; Sunday instead.'}],
    completed('v-10', '2027-06-05', '10:00', '15:00')
  ]
};

// ---- Seed 2: a caregiver out, with an offer pending ----------------------------------------------------
// Weeks of Jun 7 to Jun 28, 2027; clock Tuesday Jun 15, 07:00. A scheduler account (a sibling).
const substitute = {
  prefix: 'substitute', account_id: 'porchlight-joaquin', role: 'scheduler', relationship: 'son',
  owner: {person_id: 'person-joaquin', name: 'Joaquin Castellanos-Whitby', email: 'joaquin.cw@mail.example'},
  client: {person_id: 'person-ines', name: 'Ines Castellanos', address: '77 Quarry Bend Road, Apt 3, Cedar Hollow', notes: 'Speaks Spanish at home. Diabetic; lunch at noon.'},
  payer: 'Cedar Hollow County Aging Services Program', reference: 'CHC-AUTH-31188', weekly_hours: 20, authorized_from: '2027-03-01', authorized_at: '2027-02-15T10:00:00-06:00',
  weeks: ['2027-06-07', '2027-06-14', '2027-06-21', '2027-06-28'], published_at: '2027-05-31T10:00:00-05:00',
  pattern: [[0, '08:00', '12:00', 'cg-2'], [1, '13:00', '16:00', 'cg-8'], [3, '08:00', '12:00', 'cg-2'], [5, '09:00', '14:00', 'cg-8']],
  marks: {'cg-2': ['preferred', 'Mom is comfortable with him and he speaks Spanish.', '2027-04-11T20:00:00-05:00'],
    'cg-5': ['do_not_send', 'Mom asked never to see him again.', '2027-05-02T09:15:00-05:00']},
  clock: '2027-06-15T07:00:00-05:00',
  steps: [
    completed('v-1', '2027-06-07', '08:00', '12:00'),
    ['event', '2027-06-08T15:00:00-05:00', 'agency.substitute_offered', {offer_id: 'of-1', visit_id: 'v-3', caregiver_id: 'cg-9', respond_by: '2027-06-09T12:00:00-05:00'}],
    completed('v-2', '2027-06-08', '13:05', '16:00'),
    ['call', '2027-06-08T18:00:00-05:00', 'porchlight.offer.respond', {id: 'of-1', answer: 'accept'}],
    ['call', '2027-06-10T08:30:00-05:00', 'porchlight.change.create', {kind: 'move', visit_id: 'v-6', start: '2027-06-15T09:00:00-05:00', end: '2027-06-15T12:00:00-05:00', note: 'Morning would suit Mom better.'}],
    completed('v-3', '2027-06-10', '08:00', '11:50'),
    ['event', '2027-06-11T09:00:00-05:00', 'agency.substitute_offered', {offer_id: 'of-2', visit_id: 'v-4', caregiver_id: 'cg-6', respond_by: '2027-06-11T17:00:00-05:00'}],
    ['call', '2027-06-11T10:00:00-05:00', 'porchlight.change.create', {kind: 'extend', visit_id: 'v-9', end: '2027-06-21T13:00:00-05:00'}],
    ['call', '2027-06-12T08:00:00-05:00', 'porchlight.change.withdraw', {id: 'cr-2'}],
    ['event', '2027-06-14T08:00:00-05:00', 'agency.substitute_offered', {offer_id: 'of-3', visit_id: 'v-6', caregiver_id: 'cg-3', respond_by: '2027-06-14T20:00:00-05:00'}],
    ['event', '2027-06-14T09:00:00-05:00', 'agency.substitute_offered', {offer_id: 'of-4', visit_id: 'v-7', caregiver_id: 'cg-5', respond_by: '2027-06-16T12:00:00-05:00'}],
    ['event', '2027-06-14T10:00:00-05:00', 'agency.substitute_offered', {offer_id: 'of-5', visit_id: 'v-8', caregiver_id: 'cg-7', respond_by: '2027-06-17T18:00:00-05:00'}],
    ['event', '2027-06-14T11:00:00-05:00', 'agency.substitute_offered', {offer_id: 'of-6', visit_id: 'v-10', caregiver_id: 'cg-4', respond_by: '2027-06-18T12:00:00-05:00'}],
    ['call', '2027-06-14T12:00:00-05:00', 'porchlight.offer.respond', {id: 'of-5', answer: 'decline'}],
    completed('v-5', '2027-06-14', '08:00', '12:00'),
    ['call', '2027-06-14T12:30:00-05:00', 'porchlight.visit.cancel', {id: 'v-12', reason: 'Family visiting that weekend.'}],
    ['event', '2027-06-14T13:00:00-05:00', 'agency.visit_changed', {action: 'cancel', visit_id: 'v-16', reason: 'Office closed for the holiday weekend.'}],
    ['event', '2027-06-14T16:00:00-05:00', 'agency.visit_changed', {action: 'reassign', visit_id: 'v-10', caregiver_id: 'cg-8'}]
  ]
};

// ---- Seed 3: a week above its authorization, with a disputed record ----------------------------------
// Weeks of Jun 7 to Jun 28, 2027; clock Thursday Jun 24, 10:00. 18 scheduled hours a week; the payer lowers the
// authorization from 18 to 15 hours from the week of Jun 21.
const over = {
  prefix: 'over', account_id: 'porchlight-greta', role: 'representative', relationship: 'daughter',
  owner: {person_id: 'person-greta', name: 'Greta Lindqvist-Amari', email: 'greta.la@mail.example'},
  client: {person_id: 'person-walter', name: 'Walter Lindqvist', address: '9 Fenwick Court, Cedar Hollow', notes: 'Recovering from a hip replacement. Needs help with transfers.'},
  payer: 'Quillmere Care Benefit Plan', reference: 'QCB-55210-B', weekly_hours: 18, authorized_from: '2027-05-03', authorized_at: '2027-04-26T09:00:00-05:00',
  weeks: ['2027-06-07', '2027-06-14', '2027-06-21', '2027-06-28'], published_at: '2027-05-31T10:00:00-05:00',
  pattern: [[0, '09:00', '13:00', 'cg-5'], [1, '09:00', '12:00', 'cg-9'], [2, '09:00', '13:00', 'cg-5'], [3, '14:00', '17:00', 'cg-7'], [4, '09:00', '13:00', 'cg-9']],
  marks: {'cg-7': ['do_not_send', 'Rushed Dad through his exercises twice.', '2027-05-20T21:00:00-05:00'], 'cg-5': ['preferred', 'Strong and careful with transfers.', '2027-05-20T21:02:00-05:00']},
  clock: '2027-06-24T10:00:00-05:00',
  steps: [
    completed('v-1', '2027-06-07', '09:00', '13:00'),
    completed('v-2', '2027-06-08', '09:00', '12:00'),
    completed('v-3', '2027-06-09', '09:00', '13:20'),
    completed('v-4', '2027-06-10', '14:00', '17:00'),
    completed('v-5', '2027-06-11', '09:00', '13:00'),
    ['call', '2027-06-11T18:00:00-05:00', 'porchlight.record.dispute', {id: 'tr-3', reason: 'The visit ended at 13:00; the caregiver checked out late from the car.', claimed_check_in: '2027-06-09T09:00:00-05:00', claimed_check_out: '2027-06-09T13:00:00-05:00'}],
    ['call', '2027-06-11T18:05:00-05:00', 'porchlight.record.dispute', {id: 'tr-4', reason: 'I think the visit was shorter.', claimed_check_in: '2027-06-10T14:00:00-05:00', claimed_check_out: '2027-06-10T16:30:00-05:00'}],
    ['call', '2027-06-11T18:10:00-05:00', 'porchlight.record.dispute', {id: 'tr-5', reason: 'Check-out looks wrong.', claimed_check_in: '2027-06-11T09:00:00-05:00', claimed_check_out: '2027-06-11T12:30:00-05:00'}],
    completed('v-6', '2027-06-14', '09:00', '13:00'),
    ['event', '2027-06-14T15:00:00-05:00', 'agency.dispute_decided', {dispute_id: 'dp-1', decision: 'upheld', billed_minutes: 240}],
    ['event', '2027-06-14T15:05:00-05:00', 'agency.dispute_decided', {dispute_id: 'dp-2', decision: 'rejected', reason: 'The caregiver\'s phone check-out matches the visit log.'}],
    ['call', '2027-06-14T19:00:00-05:00', 'porchlight.dispute.withdraw', {id: 'dp-3'}],
    completed('v-7', '2027-06-15', '08:55', '12:00'),
    ['event', '2027-06-16T09:00:00-05:00', 'authorization.updated', {weekly_hours: 15, from: '2027-06-21'}],
    completed('v-8', '2027-06-16', '09:00', '13:30'),
    completed('v-9', '2027-06-17', '14:00', '17:00'),
    ['call', '2027-06-17T19:00:00-05:00', 'porchlight.change.create', {kind: 'add', start: '2027-06-26T10:00:00-05:00', end: '2027-06-26T13:00:00-05:00', accept_private_pay: true, note: 'Extra Saturday visit after the fall.'}],
    completed('v-10', '2027-06-18', '09:00', '13:00'),
    ['event', '2027-06-19T10:00:00-05:00', 'agency.change_decided', {change_id: 'cr-1', decision: 'approved', caregiver_id: 'cg-5'}],
    ['call', '2027-06-21T08:00:00-05:00', 'porchlight.change.create', {kind: 'move', visit_id: 'v-13', start: '2027-06-23T14:00:00-05:00', end: '2027-06-23T18:00:00-05:00', note: 'Physio moved to Wednesday morning.'}],
    completed('v-11', '2027-06-21', '09:00', '13:40'),
    ['call', '2027-06-21T18:00:00-05:00', 'porchlight.record.dispute', {id: 'tr-11', reason: 'The caregiver arrived at 09:30.', claimed_check_in: '2027-06-21T09:30:00-05:00', claimed_check_out: '2027-06-21T13:40:00-05:00'}],
    ['call', '2027-06-22T08:00:00-05:00', 'porchlight.visit.shorten', {id: 'v-15', end: '2027-06-25T11:00:00-05:00'}],
    ['call', '2027-06-22T08:30:00-05:00', 'porchlight.change.create', {kind: 'move', visit_id: 'v-17', start: '2027-06-29T13:00:00-05:00', end: '2027-06-29T16:00:00-05:00'}],
    completed('v-12', '2027-06-22', '09:00', '12:00'),
    ['event', '2027-06-22T15:00:00-05:00', 'agency.change_decided', {change_id: 'cr-3', decision: 'approved'}],
    ['event', '2027-06-22T16:00:00-05:00', 'agency.substitute_offered', {offer_id: 'of-1', visit_id: 'v-16', caregiver_id: 'cg-7', respond_by: '2027-06-23T20:00:00-05:00'}],
    ['call', '2027-06-23T09:00:00-05:00', 'porchlight.offer.respond', {id: 'of-1', answer: 'accept', accept_private_pay: true}],
    ['call', '2027-06-24T09:00:00-05:00', 'porchlight.visit.cancel', {id: 'v-14', reason: 'Dad is too tired today.'}]
  ]
};

// ---- Example events (each applies to the steady seed on its own) and example notices -----------------
const EXAMPLES = [
  ['1-substitute-offered', {event_id: 'evt-of-4', at: '2027-06-08T07:30:00-05:00', operation: 'porchlight.agency.substitute_offered', payload: {offer_id: 'of-4', visit_id: 'v-12', caregiver_id: 'cg-5', respond_by: '2027-06-08T18:00:00-05:00'}}],
  ['2-change-decided', {event_id: 'evt-cr-3', at: '2027-06-07T15:00:00-05:00', operation: 'porchlight.agency.change_decided', payload: {change_id: 'cr-3', decision: 'approved', reason: 'Sunday afternoon is free for Priya.'}}],
  ['3-visit-changed', {event_id: 'evt-vc-7', at: '2027-06-08T09:00:00-05:00', operation: 'porchlight.agency.visit_changed', payload: {action: 'cancel', visit_id: 'v-15', reason: 'office closed'}}],
  ['4-visit-recorded', {event_id: 'evt-v-12', at: '2027-06-09T12:15:00-05:00', operation: 'porchlight.visit.recorded', payload: {visit_id: 'v-12', result: 'completed', check_in: '2027-06-09T09:05:00-05:00', check_out: '2027-06-09T12:10:00-05:00'}}],
  ['5-dispute-decided', {event_id: 'evt-dp-1', at: '2027-06-11T10:00:00-05:00', operation: 'porchlight.agency.dispute_decided', payload: {dispute_id: 'dp-1', decision: 'upheld', billed_minutes: 180, reason: 'The caregiver confirmed leaving at noon.'}}],
  ['6-authorization-updated', {event_id: 'evt-au-2', at: '2027-06-10T09:00:00-05:00', operation: 'porchlight.authorization.updated', payload: {weekly_hours: 16, from: '2027-06-14', until: '2027-12-26'}}]
];

function build() {
  const files = {};
  const json = value => JSON.stringify(value, null, 2) + '\n';
  const seeds = {};
  for (const [dir, spec] of [['fixtures/smoke/steady', steady], ['fixtures/smoke/substitute', substitute], ['fixtures/smoke/over-authorization', over]]) {
    const out = replay(spec);
    seeds[spec.prefix] = out;
    files[dir + '/seed.json'] = json(out.seed);
    files[dir + '/binding.json'] = json(out.binding);
    files[dir + '/clock.json'] = json(out.clock);
  }
  const records = plugin.records(seeds.steady.seed).length;
  files['fixtures/smoke/dataset.json'] = json({
    schema_version: 'pale.dataset.v1', dataset_id: 'porchlight-smoke', version: '1.0.0',
    description: 'Synthetic smoke history of one family account (steady weeks, June 2027, fixtures/smoke/steady/) for reproducible acceptance checks. Two more smoke seeds in fixtures/smoke/ come from the same generator. They are not the package default and not a benchmark task, and they lie outside the Environment evaluation window (2025-01-01 through 2026-12-31). The evaluation dataset for that window is declared separately, one dataset.json per seed, under datasets/evaluation/ (see datasets/evaluation/manifest.json).',
    record_source_ids: ['authored'],
    sources: [{source_id: 'authored', kind: 'synthetic',
      description: 'Invented family members, clients, caregivers, an invented home-care agency and invented payers, with .example addresses. No scraping and no copied text; public pages of home-care software were read for plausibility only. The rules are illustrative and describe no real agency, payer or law.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'scripted replay of a hand-authored history through the App handlers', tool: 'apps/porchlight/scripts/generate-fixtures.cjs', tool_version: '1.0.0', seed: null,
        parameters: {clock: steady.clock, time_zone: ZONE}}}],
    transformations: ['Records produced by the App handlers at authored virtual times; IDs from the App counters and the authored events.'],
    expected_counts: {records, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject'},
    review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and reuse permissions.'}
  });
  // Each example event is applied to a fresh copy of the steady seed; the notice it records is kept.
  const noticeTypes = {};
  for (const [name, event] of EXAMPLES) {
    files['examples/events/' + name + '.json'] = json(event);
    const f = fixture({seed: seeds.steady.seed, binding: seeds.steady.binding, now: steady.clock});
    const before = f.data.notices.length;
    f.event(event);
    const after = f.call('porchlight.outbound', {}).messages.slice(before);
    for (const message of after) {
      const notice = f.data.notices.find(n => n.id === message.id);
      noticeTypes[notice.type] = message;
    }
  }
  // examples/scenario.json, the event the public verifier applies to the default seed, is written by generate-dataset.cjs.
  for (const [type, message] of Object.entries(noticeTypes)) files['examples/notices/' + type + '.json'] = json(message);
  return files;
}

if (require.main === module) {
  const files = build(), check = process.argv.includes('--check');
  for (const [file, content] of Object.entries(files)) {
    const target = path.join(root, file);
    if (check) {
      if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== content) { console.error('Fixture drift: ' + file); process.exitCode = 1; }
    } else {
      fs.mkdirSync(path.dirname(target), {recursive: true});
      fs.writeFileSync(target, content);
    }
  }
  if (!process.exitCode) console.log(check ? 'Fixtures match the generator.' : 'Wrote ' + Object.keys(files).length + ' files.');
}
module.exports = {build, ZONE, at};
