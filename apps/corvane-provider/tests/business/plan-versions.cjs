'use strict';
// A rule that changes between plan versions, and the boundaries of the next date, the totals' benefit
// year and the family order.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const payable = require('../../src/engine/payable.cjs');
const harness = require('../harness.cjs');

const pages = () => JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', harness.PAGES.seed), 'utf8'));
function bare() {
  const d = pages();
  d.services = [];
  d.claims = [];
  d.estimates = [];
  d.threads = [];
  return d;
}
const member = (d, id) => d.members.find(m => m.id === id);
let serial = 0;
const paid = (d, memberId, date, procedureId, tooth) => d.services.push({id: 'sv-v' + (++serial), member_id: memberId, date,
  procedure_id: procedureId, ...(tooth ? {tooth} : {}), allowed_cents: 10000, paid_cents: 8000, deductible_cents: 0});
/** Adds a version of plan-tessaline from `from`: a copy of its last version, then change(version). */
function renew(d, from, change) {
  const plan = d.plans.find(p => p.id === 'plan-tessaline');
  const version = {...structuredClone(plan.versions[plan.versions.length - 1]), id: 'plan-tessaline-' + from, effective_from: from};
  change(version);
  plan.versions.push(version);
}
const YES = {payable: true, reason: null, next_date: null};
const NO = (reason, next) => ({payable: false, reason, next_date: next});
const ask = (d, memberId, procedureId, tooth, date) => payable.answer(d, member(d, memberId), procedureId, tooth, date);

test('a renewal that shortens a rolling limit applies from its first day, and the next date is checked under it', () => {
  const d = bare();
  renew(d, '2026-01-01', v => { v.rules.filling.limit.months = 12; });
  paid(d, 'm-0410', '2025-06-01', 'filling', '19');
  assert.deepEqual(ask(d, 'm-0410', 'filling', '19', '2026-07-01'), YES, '12 months under the 2026 version');
  assert.deepEqual(ask(d, 'm-0410', 'filling', '19', '2026-05-31'), NO('limit', '2026-06-01'));
  assert.deepEqual(ask(d, 'm-0410', 'filling', '19', '2025-12-15'), NO('limit', '2026-06-01'), 'the version start fails, then June 1');
});

test('a renewal that lengthens a rolling limit moves the next date past the old rule\'s', () => {
  const d = bare();
  renew(d, '2026-01-01', v => { v.rules.filling.limit.months = 36; });
  paid(d, 'm-0410', '2025-06-01', 'filling', '19');
  assert.deepEqual(ask(d, 'm-0410', 'filling', '19', '2025-12-15'), NO('limit', '2028-06-01'), 'not 2027-06-01');
});

test('each earlier line is judged by the version in force on its own date', () => {
  const d = bare();
  d.plans.find(p => p.id === 'plan-tessaline').versions[0].rules.filling.limit.months = 6;
  renew(d, '2026-01-01', v => { v.rules.filling.limit.months = 12; });
  paid(d, 'm-0410', '2025-01-10', 'filling', '19');
  paid(d, 'm-0410', '2025-08-01', 'filling', '19');
  assert.deepEqual(ask(d, 'm-0410', 'filling', '19', '2026-09-01'), YES, 'the 2025 lines were 6 months apart, as the 2025 version allowed');
  assert.deepEqual(ask(d, 'm-0410', 'filling', '19', '2026-07-15'), NO('limit', '2026-08-01'));
});

test('a mid-year version that cuts a limit counts the lines paid under the earlier version in the same benefit year', () => {
  const d = bare();
  renew(d, '2026-07-01', v => { v.rules.cleaning.limit.count = 1; v.views['corvane-select'].annual_max_cents = 200000; });
  paid(d, 'm-0410', '2026-02-10', 'cleaning');
  assert.deepEqual(ask(d, 'm-0410', 'cleaning', null, '2026-03-01'), YES, 'two a year until June 30');
  assert.deepEqual(ask(d, 'm-0410', 'cleaning', null, '2026-08-01'), NO('limit', '2027-01-01'), 'one a year from July 1');
  const run = harness.fixture({seed: d, now: harness.PAGES.now, profile: 'scenario'});
  const select = args => run.call('totals.get', {member_id: 'm-0410', ...args}).figures.views[0].annual_max_cents;
  assert.deepEqual([select({date: '2026-06-30'}), select({date: '2026-08-01'})], [150000, 200000]);
  assert.equal(select({date: '2026-08-01', benefit_year: 2025}), 150000, 'a past benefit year: the version on its last day');
});

test('a next date that falls on the last day of coverage is still given', () => {
  const d = bare();
  d.plans[0].versions[0].rules['night-guard'].limit = {period: 'rolling_months', count: 1, months: 6, per: 'member'};
  paid(d, 'm-0411', '2026-03-30', 'night-guard');
  assert.deepEqual(ask(d, 'm-0411', 'night-guard', null, '2026-06-01'), NO('limit', '2026-09-30'));
  d.services[0].date = '2026-04-01';
  assert.deepEqual(ask(d, 'm-0411', 'night-guard', null, '2026-06-01'), NO('limit', null), 'October 1 is after coverage ends');
});

test('a family lists the subscriber, then the oldest first, whatever the IDs', () => {
  const d = pages();
  member(d, 'm-0413').date_of_birth = '2010-01-01';
  const run = harness.fixture({seed: d, now: harness.PAGES.now, profile: 'scenario'});
  const family = run.call('members.search', {member_id: 'm-0410', date_of_birth: '1986-08-25'});
  assert.deepEqual(family.members.map(m => m.member_id), ['m-0410', 'm-0411', 'm-0413', 'm-0412', 'm-0414', 'm-0415']);
});
