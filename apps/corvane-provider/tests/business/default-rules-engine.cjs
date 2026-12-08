'use strict';
// Default rules: how the engine answers where the proposal is silent, one named test per
// rule, numbered 3-9 and 11; rules with other numbers are tested with the features they concern.
// The engine tests start from the page-state seed without paid lines and write the history they
// need; the others send calls and events to the page-state seed through the harness.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const dates = require('../../src/engine/dates.cjs');
const plan = require('../../src/engine/plan.cjs');
const payable = require('../../src/engine/payable.cjs');
const harness = require('../harness.cjs');

const SEED = path.resolve(__dirname, '../fixtures/pages.seed.json');
const pages = () => JSON.parse(fs.readFileSync(SEED, 'utf8'));
function bare() {
  const d = pages();
  d.services = [];
  d.claims = [];
  return d;
}
const member = (d, id) => d.members.find(m => m.id === id);
const tessaline = d => d.plans.find(p => p.id === 'plan-tessaline');
let serial = 0;
function paid(d, memberId, date, procedureId, tooth = null) {
  d.services.push({id: 'sv-r' + (++serial), member_id: memberId, date, procedure_id: procedureId, ...(tooth ? {tooth} : {}),
    allowed_cents: 10000, paid_cents: 8000, deductible_cents: 0});
}
/** Adds a version of plan-tessaline from `from`: a copy of the current last version, then change(version). */
function renew(d, from, change = () => {}) {
  const t = tessaline(d);
  const version = {...structuredClone(t.versions[t.versions.length - 1]), id: 'plan-tessaline-' + from.slice(0, 4), effective_from: from};
  change(version);
  t.versions.push(version);
}
const NO = (reason, next) => ({payable: false, reason, next_date: next});
const YES = {payable: true, reason: null, next_date: null};

test('default rule 3: a member not yet effective is next payable from the effective date; a terminated member has no next date', () => {
  const d = bare();
  const elena = member(d, 'm-0415'), carmen = member(d, 'm-0411');
  assert.deepEqual(payable.answer(d, elena, 'periodic-exam', null, '2026-11-18'), NO('coverage', '2026-12-01'));
  assert.deepEqual(payable.answer(d, elena, 'crown', '3', '2026-11-18'), NO('coverage', '2027-12-01'),
    'the 12-month waiting period also counts from the effective date');
  assert.deepEqual(payable.answer(d, carmen, 'periodic-exam', null, '2026-11-18'), NO('coverage', null));
  renew(d, '2027-01-01');
  assert.deepEqual(payable.answer(d, carmen, 'periodic-exam', null, '2026-11-18'), NO('coverage', null),
    'a later plan version does not bring back a terminated member');
});

test('default rule 4: the next payable date passes all five checks on that day before it is printed', () => {
  const d = bare();
  const daniel = member(d, 'm-0410');
  // Two per 12 months, used on January 1 and March 1: the next January 1 is payable again.
  tessaline(d).versions[0].rules['deep-cleaning'].limit = {period: 'rolling_months', count: 2, months: 12, per: 'member'};
  paid(d, 'm-0410', '2026-01-01', 'deep-cleaning');
  paid(d, 'm-0410', '2026-03-01', 'deep-cleaning');
  assert.deepEqual(payable.answer(d, daniel, 'deep-cleaning', null, '2026-06-01'), NO('limit', '2027-01-01'));
  // A line already paid on 2027-02-01 makes 2027-01-01 fail when it is checked again; the search moves on.
  paid(d, 'm-0410', '2027-02-01', 'deep-cleaning');
  assert.deepEqual(payable.answer(d, daniel, 'deep-cleaning', null, '2026-06-01'), NO('limit', '2027-03-01'));
  // The next plan version is a candidate too: it may add a rule.
  renew(d, '2027-01-01', v => { v.rules.implant = {...v.rules.crown, waiting_months: 0}; });
  assert.deepEqual(payable.answer(d, daniel, 'implant', '3', '2026-11-18'), NO('not_covered', '2027-01-01'));
});

test('default rule 5: with a per-tooth limit and no tooth, the limit is not checked and the last paid date is any tooth\'s latest', () => {
  const d = bare();
  const daniel = member(d, 'm-0410');
  tessaline(d).versions[0].rules.extraction.tooth_required = false;
  paid(d, 'm-0410', '2025-04-02', 'extraction', '1');
  paid(d, 'm-0410', '2026-06-20', 'extraction', '16');
  assert.deepEqual(payable.answer(d, daniel, 'extraction', null, '2026-11-18'), YES);
  assert.equal(payable.lastPaidDate(d, 'm-0410', 'extraction', null, '2026-11-18'), '2026-06-20');
  assert.deepEqual(payable.answer(d, daniel, 'extraction', '1', '2026-11-18'), NO('limit', null));
  assert.equal(payable.lastPaidDate(d, 'm-0410', 'extraction', '1', '2026-11-18'), '2025-04-02');
  paid(d, 'm-0410', '2026-08-05', 'extraction');
  assert.deepEqual(payable.answer(d, daniel, 'extraction', null, '2026-11-18'), YES, 'a paid line without a tooth does not stop it either');
  assert.deepEqual(payable.answer(d, daniel, 'extraction', '5', '2026-11-18'), YES);
  assert.equal(payable.lastPaidDate(d, 'm-0410', 'extraction', null, '2026-11-18'), '2026-08-05');
});

test('default rule 6: the whole group is replayed by date, so paid lines after the asked date count', () => {
  const d = bare();
  const daniel = member(d, 'm-0410');
  paid(d, 'm-0410', '2026-02-10', 'cleaning');
  paid(d, 'm-0410', '2026-08-12', 'cleaning');
  assert.deepEqual(payable.answer(d, daniel, 'cleaning', null, '2026-01-15'), NO('limit', '2027-01-01'),
    'one more cleaning on January 15 would be the third of 2026');
  assert.equal(payable.lastPaidDate(d, 'm-0410', 'cleaning', null, '2026-01-15'), null, 'the last paid date only looks back');
  paid(d, 'm-0410', '2026-06-01', 'filling', '19');
  assert.deepEqual(payable.answer(d, daniel, 'filling', '19', '2025-01-15'), NO('limit', '2028-06-01'),
    'a filling within 24 months before a paid one breaks the limit too');
});

test('default rule 7: born on February 29, a member turns a year older on March 1 in common years; adding months stops at the month end', () => {
  const d = bare();
  d.members.push({id: 'm-0416', subscriber_id: 'm-0410', relationship: 'child', last_name: 'Peña', first_name: 'Lucía',
    date_of_birth: '2008-02-29', plan_id: 'plan-tessaline', effective_on: '2025-01-01'});
  const lucia = member(d, 'm-0416');
  assert.equal(dates.ageOn('2008-02-29', '2027-02-28'), 18);
  assert.equal(dates.ageOn('2008-02-29', '2027-03-01'), 19);
  assert.deepEqual(payable.answer(d, lucia, 'fluoride', null, '2027-02-28'), YES, 'fluoride is for members under 19');
  assert.deepEqual(payable.answer(d, lucia, 'fluoride', null, '2027-03-01'), NO('age', null));
  tessaline(d).versions[0].rules['night-guard'].limit.min_age = 19;
  assert.deepEqual(payable.answer(d, lucia, 'night-guard', null, '2027-01-10'), NO('age', '2027-03-01'));
  assert.equal(dates.addMonths('2025-08-31', 6), '2026-02-28');
  assert.equal(dates.addMonths('2023-08-31', 6), '2024-02-29');
  tessaline(d).versions[0].rules.filling.limit.months = 6;
  paid(d, 'm-0410', '2025-08-31', 'filling', '19');
  assert.deepEqual(payable.answer(d, member(d, 'm-0410'), 'filling', '19', '2025-12-01'), NO('limit', '2026-02-28'));
});

test('default rule 8: an orthodontic age limit applies to the age on the day treatment started', () => {
  const d = bare();
  const sofia = member(d, 'm-0412');
  assert.deepEqual(payable.answer(d, sofia, 'ortho-treatment', null, '2033-05-08'), YES, 'the last day before her 19th birthday');
  assert.deepEqual(payable.answer(d, sofia, 'ortho-treatment', null, '2033-05-09'), NO('age', null), 'no treatment under way');
  paid(d, 'm-0412', '2033-01-15', 'ortho-treatment');
  assert.deepEqual(payable.answer(d, sofia, 'ortho-treatment', null, '2034-06-01'), YES, 'treatment started at 18');
  assert.deepEqual(payable.answer(d, sofia, 'fluoride', null, '2034-06-01'), NO('age', null), 'other procedures use the age on the day');
});

test('default rule 8: treatment started at 18 years 11 months; instalments after the 19th birthday are payable and post', () => {
  const d = pages();
  member(d, 'm-0413').date_of_birth = '2007-03-20';
  paid(d, 'm-0413', '2026-02-16', 'ortho-treatment');
  const run = harness.fixture({seed: d, now: harness.PAGES.now, profile: 'sandbox'});
  const ortho = (memberId, date) => run.call('procedures.lookup', {member_id: memberId, date, lines: [{procedure_id: 'ortho-treatment'}]})
    .lines[0];
  for (const date of ['2026-03-19', '2026-03-20', '2026-11-18', '2027-06-01']) {
    assert.deepEqual([ortho('m-0413', date).payable, ortho('m-0413', date).not_payable_reason], [true, null], date);
  }
  const post = (minute, date) => run.event({event_id: 'ev-r8-' + minute, at: '2026-11-18T10:0' + minute + ':00-07:00',
    operation: 'service.posted', payload: {member_id: 'm-0413', date, procedure_id: 'ortho-treatment', tooth: null,
      allowed_cents: 45000, paid_cents: 22500}}).status;
  assert.equal(post(1, '2026-06-16'), 'committed', 'the next instalment, at 19');
  assert.equal(post(2, '2026-10-16'), 'committed');
  assert.equal(payable.groupHolds(run.data, member(run.data, 'm-0413'),
    run.data.services.filter(s => s.member_id === 'm-0413' && s.procedure_id === 'ortho-treatment')).ok, true);
  assert.deepEqual([ortho('m-0410', '2026-11-18').payable, ortho('m-0410', '2026-11-18').not_payable_reason], [false, 'Outside age limit'],
    'no treatment under way: the age on the day');
});

test('default rule 9: the last plan version has no end date and answers every later date', () => {
  const d = bare();
  const t = tessaline(d);
  renew(d, '2026-01-01', v => { v.views['corvane-select'].deductible_individual_cents = 7500; });
  assert.equal(plan.versionOn(t, '2026-12-31').id, 'plan-tessaline-2026');
  assert.equal(plan.versionOn(t, '2031-06-30').id, 'plan-tessaline-2026');
  assert.equal(plan.versionOn(t, '2031-06-30').views['corvane-select'].deductible_individual_cents, 7500);
  assert.equal(plan.nextVersionStart(t, '2026-01-01'), null);
  assert.deepEqual(payable.answer(d, member(d, 'm-0410'), 'periodic-exam', null, '2031-06-30'), YES);
});

test('default rule 11: coverage.changed replaces an earlier end date; a later one restores coverage up to it', () => {
  const run = harness.pages('sandbox');
  const status = date => run.call('eligibility.get', {member_id: 'm-0411', date}).member.coverage_status;
  const end = (minute, terminatedOn) => run.event({event_id: 'ev-r11-' + minute, at: '2026-11-18T10:0' + minute + ':00-07:00',
    operation: 'coverage.changed', payload: {member_id: 'm-0411', terminated_on: terminatedOn}}).status;
  assert.deepEqual([status('2026-09-30'), status('2026-11-18')], ['Active', 'Terminated']);
  assert.equal(end(1, '2026-12-31'), 'committed');
  assert.deepEqual([status('2026-11-18'), status('2026-12-31'), status('2027-01-01')], ['Active', 'Active', 'Terminated']);
  assert.equal(run.call('eligibility.get', {member_id: 'm-0411'}).terminated_on, '2026-12-31');
  assert.equal(run.call('procedures.lookup', {member_id: 'm-0411', lines: [{procedure_id: 'filling', tooth: '3'}]}).lines[0].payable, true);
  assert.equal(end(2, '2026-10-15'), 'committed', 'an earlier date replaces it too');
  assert.deepEqual([status('2026-10-15'), status('2026-10-16')], ['Active', 'Terminated']);
  assert.equal(run.data.members.find(m => m.id === 'm-0411').terminated_on, '2026-10-15');
});
