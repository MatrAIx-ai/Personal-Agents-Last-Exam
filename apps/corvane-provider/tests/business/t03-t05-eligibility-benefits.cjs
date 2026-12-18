'use strict';
// T03-T05 [W2]: eligibility, the Benefits summary and the Limitations and exclusions panels.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, PAGES} = require('../harness.cjs');
const {CATEGORIES, PANELS} = require('../../src/contract.cjs');

const seed = () => JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', PAGES.seed), 'utf8'));
const start = (data = seed(), profile = 'sandbox') => fixture({seed: data, now: PAGES.now, profile});
function ok(result) {
  assert.equal(result.status, 'ok', JSON.stringify(result));
  const {status, app_id, version, ...rest} = result;
  return rest;
}
let serial = 0;
/** Event times move forward one minute at a time from the seed's clock. */
const at = () => '2026-11-18T10:' + String(serial++).padStart(2, '0') + ':00-07:00';
const changed = (memberId, terminatedOn) => ({event_id: 'ev-t03-' + serial, at: at(), operation: 'coverage.changed',
  payload: {member_id: memberId, terminated_on: terminatedOn}});

test('T03 status on a date before the effective date, inside coverage and after coverage.changed', () => {
  const run = start();
  const eligibility = (memberId, date) => ok(run.call('eligibility.get', {member_id: memberId, ...(date ? {date} : {})}));
  const elena = eligibility('m-0415');
  assert.equal(elena.member.coverage_status, 'Not yet effective');
  assert.deepEqual([elena.date, elena.defaulted, elena.covered_since, elena.terminated_on], ['2026-11-18', ['date'], '2026-12-01', null]);
  assert.equal(eligibility('m-0415', '2026-12-01').member.coverage_status, 'Active');
  const sofia = eligibility('m-0412');
  assert.equal(sofia.member.coverage_status, 'Active');
  assert.deepEqual(sofia.benefit_year, {type: 'Calendar year', start: '2026-01-01', end: '2026-12-31'});
  assert.deepEqual(sofia.views.map(v => v.name), ['Corvane Select', 'Corvane Broad', 'Out of network']);
  assert.deepEqual(sofia.member.plan, {id: 'plan-tessaline', name: 'Tessaline Schools Dental PPO', group_name: 'Tessaline Schools',
    group: 'TS-40218'}, 'the plan, its group name and its group number');
  const owain = eligibility('m-0521');
  assert.deepEqual(owain.member.plan, {id: 'plan-varrow', name: 'Varrow Freight Dental Plan', group_name: 'Varrow Freight', group: 'VF-77105'});
  assert.deepEqual([owain.covered_since, owain.benefit_year], ['2026-03-01', {type: 'Starts July 1', start: '2026-07-01', end: '2027-06-30'}],
    'Covered since is not the start of the benefit year');
  assert.deepEqual(eligibility('m-0411', '2026-09-30').member.coverage_status, 'Active');
  assert.deepEqual(eligibility('m-0411', '2026-10-01').member.coverage_status, 'Terminated');

  assert.equal(run.event(changed('m-0412', '2026-11-30')).status, 'committed');
  assert.equal(eligibility('m-0412', '2026-11-30').member.coverage_status, 'Active');
  const after = eligibility('m-0412', '2026-12-01');
  assert.deepEqual([after.member.coverage_status, after.terminated_on], ['Terminated', '2026-11-30']);
  assert.equal(ok(run.call('benefits.summary', {member_id: 'm-0412', date: '2026-12-01'})).figures, null);
  assert.equal(ok(run.call('totals.get', {member_id: 'm-0412', date: '2026-12-01'})).figures, null);
  assert.deepEqual(ok(run.call('procedures.lookup', {member_id: 'm-0412', date: '2026-12-01', lines: [{procedure_id: 'cleaning'}]})).lines[0],
    {procedure: {id: 'cleaning', name: 'Cleaning'}, tooth: null, answer: null, answer_text: null, patient_pays_pct: null, limit: null,
      last_paid_date: null, payable: false, not_payable_reason: 'Coverage not in effect', next_payable_date: null});

  const before = run.data;
  assert.equal(run.event(changed('m-0412', '2026-09-01')).status, 'invalid_seed', 'an end date before a paid service is refused');
  assert.equal(run.event(changed('m-0412', '2024-12-31')).status, 'invalid_seed', 'an end date before the effective date is refused');
  assert.equal(run.event(changed('m-9999', '2026-12-31')).status, 'not_found');
  assert.equal(run.event(changed('m-0412', '2026-02-30')).status, 'invalid_input');
  assert.deepEqual(run.data, before, 'refused events change nothing');
});

test('T04 the summary for each view, the default view, and each panel\'s text', () => {
  const data = seed();
  data.insurer.common_service_ids = ['periodic-exam', 'deep-cleaning', 'implant', 'full-mouth-xrays'];
  const run = start(data, 'scenario');
  const summary = network => ok(run.call('benefits.summary', {member_id: 'm-0410', ...(network ? {network} : {})}));
  const opened = summary();
  assert.deepEqual([opened.network, opened.defaulted, opened.date], [{id: 'corvane-select', name: 'Corvane Select'}, ['date', 'network'], '2026-11-18']);
  assert.deepEqual(opened.views, [{id: 'corvane-select', name: 'Corvane Select'}, {id: 'corvane-broad', name: 'Corvane Broad'},
    {id: 'out-of-network', name: 'Out of network'}]);
  assert.deepEqual({...opened, defaulted: ['date']}, summary('corvane-select'), 'the default view is the plan\'s first network');
  assert.deepEqual(opened.plan_version, {id: 'plan-tessaline-2025', effective_from: '2025-01-01'});
  assert.equal(opened.member.member_id, 'm-0410');

  const figures = opened.views.map(v => summary(v.id).figures);
  assert.deepEqual(figures.map(f => [f.annual_max_cents, f.deductible_individual_cents, f.deductible_family_cents]),
    [[150000, 5000, 15000], [125000, 7500, 22500], [100000, 10000, 30000]]);
  assert.deepEqual(figures.map(f => f.categories.map(c => c.corvane_pays_pct)),
    [[100, 80, 50, 80, 80, 80], [100, 70, 50, 70, 70, 70], [80, 60, 40, 60, 60, 60]]);
  assert.deepEqual(figures[0].categories.map(c => [c.id, c.name]), Object.entries(CATEGORIES));
  assert.deepEqual(figures.map(f => f.ortho), [
    {corvane_pays_pct: 50, lifetime_max_cents: 150000, age_limit: 19, payment: 'monthly'},
    {corvane_pays_pct: 50, lifetime_max_cents: 100000, age_limit: 19, payment: 'monthly'},
    {corvane_pays_pct: 40, lifetime_max_cents: 100000, age_limit: 19, payment: 'lump_sum'}]);
  assert.deepEqual(figures[0].common_services.map(s => [s.procedure.name, s.answer, s.answer_text, s.limit && s.limit.text]), [
    ['Periodic exam', 'figures', null, '2 per benefit year'],
    ['Deep cleaning, per quadrant', 'not_shown_online', 'Benefits for this procedure are not shown online. Call Provider Services.', null],
    ['Implant', 'not_covered', 'Not a covered service', null],
    ['Full-mouth X-rays', 'figures', null, '1 per 60 months']]);

  const grace = ok(run.call('benefits.summary', {member_id: 'm-0520'}));
  assert.deepEqual([grace.network.name, grace.figures.ortho, grace.figures.annual_max_cents], ['Corvane Broad', null, 100000]);
  assert.equal(ok(run.call('benefits.summary', {member_id: 'm-0411'})).figures, null, 'not covered on the date');
  assert.equal(run.call('benefits.summary', {member_id: 'm-0410', network: 'corvane-gold'}).status, 'invalid_input');
  assert.equal(run.call('benefits.summary', {member_id: 'm-9999'}).status, 'not_found');

  for (const [id, title] of Object.entries(PANELS)) {
    const result = ok(run.call('benefits.panel', {member_id: 'm-0410', panel: id}));
    assert.deepEqual(result.panel, {id, title, text: data.plans[0].versions[0].panels[id]});
    assert.deepEqual([result.network, result.plan_version.id], [null, 'plan-tessaline-2025']);
  }
  assert.equal(ok(run.call('benefits.panel', {member_id: 'm-0410', panel: 'deductible', date: '2024-06-01'})).panel.text, null,
    'no plan version in force');
  assert.equal(run.call('benefits.panel', {member_id: 'm-0410', panel: 'fees'}).status, 'invalid_input');
});

test('T05 a plan version that changes the deductible on January 1 applies from that date only', () => {
  const data = seed();
  const tessaline = data.plans[0];
  const renewal = {...structuredClone(tessaline.versions[0]), id: 'plan-tessaline-2026', effective_from: '2026-01-01'};
  renewal.views['corvane-select'].deductible_individual_cents = 7500;
  renewal.views['corvane-select'].deductible_family_cents = 20000;
  tessaline.versions.push(renewal);
  const run = start(data, 'scenario');
  const summary = date => ok(run.call('benefits.summary', {member_id: 'm-0410', date}));
  const december = summary('2025-12-31'), january = summary('2026-01-01');
  assert.deepEqual(december.plan_version, {id: 'plan-tessaline-2025', effective_from: '2025-01-01'});
  assert.deepEqual(january.plan_version, {id: 'plan-tessaline-2026', effective_from: '2026-01-01'});
  assert.deepEqual([december.figures.deductible_individual_cents, december.figures.deductible_family_cents], [5000, 15000]);
  assert.deepEqual([january.figures.deductible_individual_cents, january.figures.deductible_family_cents], [7500, 20000]);
  assert.deepEqual([december.date, december.defaulted], ['2025-12-31', ['network']]);
  const select = date => ok(run.call('totals.get', {member_id: 'm-0410', date})).figures.views[0];
  assert.deepEqual([select('2025-12-31').deductible_individual_cents, select('2025-12-31').deductible_remaining_cents], [5000, 5000]);
  assert.deepEqual([select('2026-01-01').deductible_individual_cents, select('2026-01-01').deductible_remaining_cents], [7500, 2500]);
  assert.equal(ok(run.call('benefits.panel', {member_id: 'm-0410', panel: 'deductible', date: '2026-01-01'})).plan_version.id,
    'plan-tessaline-2026');
});
