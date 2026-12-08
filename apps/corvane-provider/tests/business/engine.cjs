'use strict';
// Unit tests of the benefit engine (src/engine/ except pricing): dates, plan, coverage, history,
// payable and totals. Each test starts from the page-state seed; most clear its paid lines and write
// the history they need.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const dates = require('../../src/engine/dates.cjs');
const plan = require('../../src/engine/plan.cjs');
const coverage = require('../../src/engine/coverage.cjs');
const history = require('../../src/engine/history.cjs');
const payable = require('../../src/engine/payable.cjs');
const totals = require('../../src/engine/totals.cjs');
const contract = require('../../src/contract.cjs');

const SEED = path.resolve(__dirname, '../fixtures/pages.seed.json');
const pages = () => JSON.parse(fs.readFileSync(SEED, 'utf8'));
/** The page-state seed without paid lines: services and claims are empty. */
function bare() {
  const d = pages();
  d.services = [];
  d.claims = [];
  return d;
}
const member = (d, id) => d.members.find(m => m.id === id);
const tessaline = d => d.plans.find(p => p.id === 'plan-tessaline');
let serial = 0;
/** A service paid to another office. */
function paid(d, memberId, date, procedureId, tooth = null) {
  d.services.push({id: 'sv-t' + (++serial), member_id: memberId, date, procedure_id: procedureId, ...(tooth ? {tooth} : {}),
    allowed_cents: 10000, paid_cents: 8000, deductible_cents: 0});
}
const line = (date, procedureId = 'cleaning', tooth = null) => ({date, procedure_id: procedureId, tooth});
const NO = (reason, next) => ({payable: false, reason, next_date: next});
const YES = {payable: true, reason: null, next_date: null};

test('dates: adding days and months, month ends and leap years', () => {
  assert.equal(dates.addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(dates.addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(dates.addDays('2026-01-01', -1), '2025-12-31');
  assert.equal(dates.addDays('2026-11-10', 180), '2027-05-09');
  assert.equal(dates.addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(dates.addMonths('2024-01-31', 1), '2024-02-29');
  assert.equal(dates.addMonths('2024-02-29', 12), '2025-02-28');
  assert.equal(dates.addMonths('2026-03-15', 24), '2028-03-15');
  assert.equal(dates.addMonths('2026-11-30', 3), '2027-02-28');
  assert.equal(dates.addMonths('2026-12-31', 0), '2026-12-31');
});

test('dates: age on a date and the birthday that reaches an age', () => {
  assert.equal(dates.ageOn('2014-05-09', '2026-05-08'), 11);
  assert.equal(dates.ageOn('2014-05-09', '2026-05-09'), 12);
  assert.equal(dates.ageOn('1984-03-12', '1984-03-12'), 0);
  assert.equal(dates.ageOn('2008-02-29', '2026-02-28'), 17);
  assert.equal(dates.ageOn('2008-02-29', '2026-03-01'), 18);
  assert.equal(dates.ageOn('2008-02-29', '2028-02-28'), 19);
  assert.equal(dates.ageOn('2008-02-29', '2028-02-29'), 20);
  assert.equal(dates.birthday('2010-03-20', 16), '2026-03-20');
  assert.equal(dates.birthday('2008-02-29', 18), '2026-03-01');
  assert.equal(dates.birthday('2008-02-29', 20), '2028-02-29');
});

test('dates: the benefit year containing a date, and the one starting in a year', () => {
  assert.deepEqual(dates.benefitYear('2026-03-10', 7), {year: 2025, start: '2025-07-01', end: '2026-06-30'});
  assert.deepEqual(dates.benefitYear('2026-07-01', 7), {year: 2026, start: '2026-07-01', end: '2027-06-30'});
  assert.deepEqual(dates.benefitYear('2026-12-31', 1), {year: 2026, start: '2026-01-01', end: '2026-12-31'});
  assert.deepEqual(dates.benefitYearStarting(2026, 1), {year: 2026, start: '2026-01-01', end: '2026-12-31'});
  assert.deepEqual(dates.benefitYearStarting(2027, 3), {year: 2027, start: '2027-03-01', end: '2028-02-29'});
});

test('plan: views, the version in force, rules, rates and allowed amounts', () => {
  const d = pages();
  const t = tessaline(d);
  assert.deepEqual(plan.viewIds(d.plans.find(p => p.id === 'plan-varrow')), ['corvane-broad', 'corvane-select', 'out-of-network']);
  const first = t.versions[0];
  t.versions.unshift({...structuredClone(first), id: 'plan-tessaline-2026', effective_from: '2026-01-01'});
  assert.equal(plan.versionOn(t, '2024-12-31'), null);
  assert.equal(plan.versionOn(t, '2025-01-01').id, 'plan-tessaline-2025');
  assert.equal(plan.versionOn(t, '2025-12-31').id, 'plan-tessaline-2025');
  assert.equal(plan.versionOn(t, '2026-01-01').id, 'plan-tessaline-2026');
  assert.equal(plan.nextVersionStart(t, '2025-06-01'), '2026-01-01');
  assert.equal(plan.nextVersionStart(t, '2026-01-01'), null);
  assert.equal(plan.procedureRule(first, 'implant'), null);
  assert.equal(plan.procedureRule(first, 'constructor'), null);
  assert.equal(plan.procedureRule(first, 'crown').waiting_months, 12);
  const pct = (view, id) => plan.corvanePct(first, view, d.procedures.find(p => p.id === id));
  assert.equal(pct('corvane-select', 'filling'), 80);
  assert.equal(pct('corvane-broad', 'filling'), 70);
  assert.equal(pct('corvane-select', 'sealant'), 90, 'its own rate, not its category\'s 100');
  assert.equal(pct('corvane-broad', 'sealant'), 80);
  assert.equal(pct('out-of-network', 'sealant'), 80, 'no own rate out of network: the category\'s');
  assert.equal(pct('out-of-network', 'night-guard'), 40, 'no category: its own rate');
  assert.equal(pct('corvane-select', 'ortho-treatment'), 50, 'the view\'s orthodontic rate');
  assert.equal(pct('out-of-network', 'ortho-treatment'), 40);
  assert.equal(pct('corvane-select', 'implant'), null, 'no rule');
  delete first.rules['night-guard'].pct_override['corvane-broad'];
  assert.equal(pct('corvane-broad', 'night-guard'), null, 'no category and no own rate');
  assert.equal(plan.allowedCents(first.rules.crown, 'corvane-broad'), 115000);
});

test('coverage: status on a date, both end days included, and Covered since', () => {
  const d = pages();
  const carmen = member(d, 'm-0411');
  assert.equal(coverage.statusOn(carmen, '2024-12-31'), 'not_yet_effective');
  assert.equal(coverage.statusOn(carmen, '2025-01-01'), 'active');
  assert.equal(coverage.statusOn(carmen, '2026-09-30'), 'active');
  assert.equal(coverage.statusOn(carmen, '2026-10-01'), 'terminated');
  assert.equal(coverage.statusOn(member(d, 'm-0410'), '2040-01-01'), 'active');
  assert.equal(coverage.coveredSince(member(d, 'm-0521')), '2026-03-01');
  for (const code of ['active', 'not_yet_effective', 'terminated']) assert.ok(contract.COVERAGE_STATUS[code], code);
});

test('history: paid lines newest first from services and processed claims, and the family', () => {
  const d = pages();
  d.services.push({id: 'sv-2099', member_id: 'm-0410', date: '2026-08-12', procedure_id: 'full-mouth-xrays',
    allowed_cents: 11000, paid_cents: 11000, deductible_cents: 0});
  const lines = history.paidLines(d, 'm-0410');
  const source = l => l.source.id + (l.source.kind === 'claim' ? '/' + l.source.line_no : '');
  assert.deepEqual(lines.map(source), ['sv-2099', 'cl-201/1', 'cl-201/2', 'cl-201/3', 'sv-2004', 'sv-2003', 'sv-2001', 'sv-2002']);
  assert.deepEqual(lines[4], {date: '2026-03-15', procedure_id: 'filling', tooth: '19', allowed_cents: 14000,
    deductible_cents: 5000, paid_cents: 7200, source: {kind: 'service', id: 'sv-2004'}});
  assert.deepEqual(lines[1], {date: '2026-08-12', procedure_id: 'periodic-exam', tooth: null, allowed_cents: 5500,
    deductible_cents: 0, paid_cents: 5500, source: {kind: 'claim', id: 'cl-201', line_no: 1}});
  assert.deepEqual(history.paidLines(d, 'm-0520').map(source), ['cl-203/1', 'cl-203/3', 'sv-2015', 'sv-2013', 'sv-2014'],
    'the denied line of cl-203 is not history');
  assert.deepEqual(history.paidLines(d, 'm-0413').map(source), ['sv-2011'], 'the voided claim cl-205 is not history');
  assert.deepEqual(history.paidLines(d, 'm-0415'), []);
  assert.deepEqual(history.familyIds(d, member(d, 'm-0412')), ['m-0410', 'm-0411', 'm-0412', 'm-0413', 'm-0414', 'm-0415']);
  assert.deepEqual(history.familyIds(d, member(d, 'm-0521')), ['m-0520', 'm-0521']);
});

test('payable.check: the five checks, in order', () => {
  const d = bare();
  const check = (id, procedureId, tooth, date) => payable.check(d, member(d, id), procedureId, tooth, date);
  assert.deepEqual(check('m-0411', 'periodic-exam', null, '2026-10-01'), {payable: false, reason: 'coverage'});
  assert.deepEqual(check('m-0411', 'implant', '3', '2026-10-01'), {payable: false, reason: 'coverage'});
  assert.deepEqual(check('m-0415', 'periodic-exam', null, '2026-11-30'), {payable: false, reason: 'coverage'});
  assert.deepEqual(check('m-0410', 'implant', '3', '2026-11-18'), {payable: false, reason: 'not_covered'});
  assert.deepEqual(check('m-0410', 'sealant', '2', '2026-11-18'), {payable: false, reason: 'age'});
  assert.deepEqual(check('m-0412', 'night-guard', null, '2026-11-18'), {payable: false, reason: 'age'});
  assert.deepEqual(check('m-0521', 'crown', '3', '2027-02-28'), {payable: false, reason: 'waiting'});
  assert.deepEqual(check('m-0521', 'crown', '3', '2027-03-01'), {payable: true});
  paid(d, 'm-0410', '2026-02-10', 'cleaning');
  paid(d, 'm-0410', '2026-08-12', 'cleaning');
  assert.deepEqual(check('m-0410', 'cleaning', null, '2026-11-18'), {payable: false, reason: 'limit'});
  assert.deepEqual(check('m-0410', 'cleaning', null, '2027-01-01'), {payable: true});
  assert.deepEqual(check('m-0410', 'periodic-exam', undefined, '2026-11-18'), {payable: true}, 'tooth may be undefined');
});

test('payable.check: lines priced earlier in the same claim count toward the limit', () => {
  const d = bare();
  paid(d, 'm-0410', '2026-02-10', 'cleaning');
  const daniel = member(d, 'm-0410'), sofia = member(d, 'm-0412');
  assert.deepEqual(payable.check(d, daniel, 'cleaning', null, '2026-11-18'), {payable: true});
  assert.deepEqual(payable.check(d, daniel, 'cleaning', null, '2026-11-18', [{procedure_id: 'cleaning', date: '2026-11-18'}]),
    {payable: false, reason: 'limit'});
  const earlier = [{date: '2026-11-18', procedure_id: 'sealant', tooth: '3'}];
  assert.deepEqual(payable.check(d, sofia, 'sealant', '3', '2026-11-18', earlier), {payable: false, reason: 'limit'});
  assert.deepEqual(payable.check(d, sofia, 'sealant', '14', '2026-11-18', earlier), {payable: true});
});

test('payable.answer: the next date for each kind of failure', () => {
  const d = bare();
  paid(d, 'm-0410', '2026-02-10', 'cleaning');
  paid(d, 'm-0410', '2026-08-12', 'cleaning');
  paid(d, 'm-0410', '2026-03-15', 'filling', '19');
  paid(d, 'm-0411', '2026-02-01', 'cleaning');
  paid(d, 'm-0411', '2026-04-02', 'cleaning');
  paid(d, 'm-0412', '2025-06-10', 'sealant', '3');
  paid(d, 'm-0520', '2026-09-09', 'periodic-exam');
  paid(d, 'm-0520', '2026-10-01', 'periodic-exam');
  const answer = (id, procedureId, tooth, date) => payable.answer(d, member(d, id), procedureId, tooth, date);
  assert.deepEqual(answer('m-0410', 'periodic-exam', null, '2026-11-18'), YES);
  assert.deepEqual(answer('m-0410', 'cleaning', null, '2026-11-18'), NO('limit', '2027-01-01'), 'the next benefit year');
  assert.deepEqual(answer('m-0520', 'periodic-exam', null, '2026-11-18'), NO('limit', '2027-07-01'), 'a benefit year starting in July');
  assert.deepEqual(answer('m-0410', 'filling', '19', '2026-11-18'), NO('limit', '2028-03-15'), 'the line leaves the rolling window');
  assert.deepEqual(answer('m-0410', 'filling', '18', '2026-11-18'), YES, 'another tooth');
  assert.deepEqual(answer('m-0412', 'sealant', '3', '2026-11-18'), NO('limit', null), 'per lifetime: none');
  assert.deepEqual(answer('m-0411', 'cleaning', null, '2026-09-01'), NO('limit', null), 'the candidate falls after coverage ends');
  assert.deepEqual(answer('m-0521', 'crown', '3', '2026-11-18'), NO('waiting', '2027-03-01'), 'Covered since plus the months');
  assert.deepEqual(answer('m-0412', 'night-guard', null, '2026-11-18'), NO('age', '2030-05-09'), 'the birthday reaching the minimum age');
  assert.deepEqual(answer('m-0410', 'sealant', '2', '2026-11-18'), NO('age', null), 'past the maximum age: none');
  assert.deepEqual(answer('m-0410', 'implant', '3', '2026-11-18'), NO('not_covered', null), 'no later version adds a rule');
});

test('payable.answer: the search stops after contract.LIMITS.next_date_rounds candidates', () => {
  const rounds = contract.LIMITS.next_date_rounds;
  const search = ruleFrom => {
    const d = bare();
    const t = tessaline(d);
    for (let i = 1; i <= rounds + 1; i++) {
      const version = {...structuredClone(t.versions[0]), id: 'v' + i, effective_from: dates.addMonths('2025-01-01', i)};
      if (i >= ruleFrom) version.rules.implant = {...version.rules.crown, waiting_months: 0};
      t.versions.push(version);
    }
    return payable.answer(d, member(d, 'm-0410'), 'implant', '3', '2025-01-15');
  };
  assert.deepEqual(search(rounds), NO('not_covered', dates.addMonths('2025-01-01', rounds)));
  assert.deepEqual(search(rounds + 1), NO('not_covered', null));
});

test('payable.lastPaidDate: on or before the date, for the tooth when one is given', () => {
  const d = bare();
  paid(d, 'm-0410', '2025-05-01', 'filling', '19');
  paid(d, 'm-0410', '2026-03-15', 'filling', '3');
  paid(d, 'm-0410', '2026-12-01', 'filling', '19');
  const last = (tooth, date) => payable.lastPaidDate(d, 'm-0410', 'filling', tooth, date);
  assert.equal(last('19', '2026-11-18'), '2025-05-01');
  assert.equal(last(null, '2026-11-18'), '2026-03-15');
  assert.equal(last('19', '2026-12-01'), '2026-12-01');
  assert.equal(last('30', '2026-11-18'), null);
  assert.equal(last(null, '2025-04-30'), null);
});

test('payable.groupHolds: a group replayed by date, each line against the rule of its own date', () => {
  const d = bare();
  const daniel = member(d, 'm-0410'), sofia = member(d, 'm-0412');
  assert.deepEqual(payable.groupHolds(d, daniel, []), {ok: true});
  assert.deepEqual(payable.groupHolds(d, daniel, [line('2026-08-12'), line('2025-12-31'), line('2026-02-10')]), {ok: true});
  const third = line('2026-11-01');
  assert.deepEqual(payable.groupHolds(d, daniel, [third, line('2026-08-12'), line('2026-02-10')]), {ok: false, reason: 'limit', line: third});
  assert.deepEqual(payable.groupHolds(d, daniel, [line('2026-03-15', 'filling', '19'), line('2028-03-15', 'filling', '19')]), {ok: true},
    'exactly 24 months later is outside the window');
  const early = line('2028-03-14', 'filling', '19');
  assert.deepEqual(payable.groupHolds(d, daniel, [line('2026-03-15', 'filling', '19'), early]), {ok: false, reason: 'limit', line: early});
  const again = line('2031-01-01', 'extraction', '1');
  assert.deepEqual(payable.groupHolds(d, daniel, [line('2025-03-01', 'extraction', '1'), again]), {ok: false, reason: 'limit', line: again});
  const sixteen = line('2030-05-09', 'sealant', '3');
  assert.deepEqual(payable.groupHolds(d, sofia, [sixteen]), {ok: false, reason: 'age', line: sixteen});
  assert.deepEqual(payable.groupHolds(d, sofia, [line('2030-05-08', 'sealant', '3')]), {ok: true});
  assert.deepEqual(payable.groupHolds(d, sofia, [line('2026-01-15', 'ortho-treatment'), line('2034-01-15', 'ortho-treatment')]), {ok: true},
    'orthodontic lines take the age on the day treatment started');
});

test('totals.usage and totals.remaining: sums over the benefit year, what is left per view', () => {
  const d = pages();
  const year2026 = dates.benefitYearStarting(2026, 1);
  const daniel = totals.usage(d, member(d, 'm-0410'), year2026);
  assert.deepEqual(daniel, {annual_max_used_cents: 36700, deductible_paid_member_cents: 5000, deductible_paid_family_cents: 5000,
    ortho_lifetime_paid_cents: 0});
  const sofia = totals.usage(d, member(d, 'm-0412'), year2026);
  assert.deepEqual(sofia, {annual_max_used_cents: 9000, deductible_paid_member_cents: 0, deductible_paid_family_cents: 5000,
    ortho_lifetime_paid_cents: 90000});
  assert.deepEqual(totals.usage(d, member(d, 'm-0412'), dates.benefitYearStarting(2025, 1)), {annual_max_used_cents: 7680,
    deductible_paid_member_cents: 0, deductible_paid_family_cents: 0, ortho_lifetime_paid_cents: 90000});
  const views = tessaline(d).versions[0].views;
  assert.deepEqual(totals.remaining(views['corvane-select'], daniel),
    {annual_max_remaining_cents: 113300, deductible_remaining_cents: 0, ortho_remaining_cents: 150000});
  assert.deepEqual(totals.remaining(views['corvane-broad'], daniel),
    {annual_max_remaining_cents: 88300, deductible_remaining_cents: 2500, ortho_remaining_cents: 100000});
  assert.deepEqual(totals.remaining(views['out-of-network'], sofia),
    {annual_max_remaining_cents: 91000, deductible_remaining_cents: 10000, ortho_remaining_cents: 10000});
  const grace = totals.usage(d, member(d, 'm-0520'), dates.benefitYearStarting(2026, 7));
  assert.deepEqual(grace, {annual_max_used_cents: 100000, deductible_paid_member_cents: 5000, deductible_paid_family_cents: 5000,
    ortho_lifetime_paid_cents: 0});
  const varrow = d.plans.find(p => p.id === 'plan-varrow').versions[0].views;
  assert.deepEqual(totals.remaining(varrow['out-of-network'], grace),
    {annual_max_remaining_cents: 0, deductible_remaining_cents: 5000, ortho_remaining_cents: null}, 'never below zero');
});
