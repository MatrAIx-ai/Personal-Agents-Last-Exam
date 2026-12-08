'use strict';
// T06-T09 [W3]: the Procedure lookup: rates, limits, age bands and the four kinds of answer.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, PAGES} = require('../harness.cjs');
const {ANSWERS} = require('../../src/contract.cjs');

const seed = () => JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', PAGES.seed), 'utf8'));
const start = (data = seed()) => fixture({seed: data, now: PAGES.now, profile: 'scenario'});
function ok(result) {
  assert.equal(result.status, 'ok', JSON.stringify(result));
  const {status, app_id, version, ...rest} = result;
  return rest;
}
const service = (id, memberId, date, procedureId, tooth) => ({id, member_id: memberId, date, procedure_id: procedureId,
  ...(tooth ? {tooth} : {}), allowed_cents: 6000, paid_cents: 6000, deductible_cents: 0});

test('T06 the rate from the category, and a procedure\'s own rate that overrides it, in each network', () => {
  const run = start();
  const shares = (memberId, network, lines) =>
    ok(run.call('procedures.lookup', {member_id: memberId, network, lines})).lines.map(l => l.patient_pays_pct);
  const lines = [{procedure_id: 'filling', tooth: '18'}, {procedure_id: 'sealant', tooth: '2'}, {procedure_id: 'night-guard'},
    {procedure_id: 'crown', tooth: '30'}, {procedure_id: 'periodic-exam'}];
  assert.deepEqual(shares('m-0410', 'corvane-select', lines), [20, 10, 50, 50, 0]);
  assert.deepEqual(shares('m-0410', 'corvane-broad', lines), [30, 20, 50, 50, 0]);
  assert.deepEqual(shares('m-0410', 'out-of-network', lines), [40, 20, 60, 60, 20]);
  assert.deepEqual(['corvane-select', 'corvane-broad', 'out-of-network'].map(n => shares('m-0412', n, [{procedure_id: 'ortho-treatment'}])[0]),
    [50, 50, 60], 'orthodontics: the view\'s orthodontic rate');
  const opened = ok(run.call('procedures.lookup', {member_id: 'm-0520', lines: [{procedure_id: 'crown', tooth: '30'}]}));
  assert.deepEqual([opened.network, opened.defaulted, opened.lines[0].patient_pays_pct],
    [{id: 'corvane-broad', name: 'Corvane Broad'}, ['date', 'network'], 50], 'the plan\'s first network by default');
  assert.equal(shares('m-0520', 'corvane-select', [{procedure_id: 'crown', tooth: '30'}])[0], 40);
  assert.equal(run.call('procedures.lookup', {member_id: 'm-0410', network: 'corvane-gold'}).status, 'invalid_input');
});

test('T07 limits per benefit year, rolling months and lifetime, per member and per tooth, with the next date for each', () => {
  const data = seed();
  data.services.push(service('sv-2101', 'm-0410', '2025-03-04', 'full-mouth-xrays'), service('sv-2102', 'm-0520', '2026-10-01', 'periodic-exam'));
  const run = start(data);
  const look = (memberId, lines, date) => ok(run.call('procedures.lookup', {member_id: memberId, lines, ...(date ? {date} : {})}))
    .lines.map(l => [l.limit.text, l.last_paid_date, l.payable, l.not_payable_reason, l.next_payable_date]);
  assert.deepEqual(look('m-0410', [{procedure_id: 'cleaning'}, {procedure_id: 'full-mouth-xrays'}, {procedure_id: 'filling', tooth: '19'},
    {procedure_id: 'filling', tooth: '18'}, {procedure_id: 'periodic-exam'}]), [
    ['2 per benefit year', '2026-08-12', false, 'Limit reached', '2027-01-01'],
    ['1 per 60 months', '2025-03-04', false, 'Limit reached', '2030-03-04'],
    ['1 per 24 months per tooth', '2026-03-15', false, 'Limit reached', '2028-03-15'],
    ['1 per 24 months per tooth', null, true, null, null],
    ['2 per benefit year', '2026-08-12', true, null, null]]);
  assert.deepEqual(look('m-0412', [{procedure_id: 'sealant', tooth: '3'}, {procedure_id: 'sealant', tooth: '14'}, {procedure_id: 'sealant'}]), [
    ['1 per lifetime per tooth, under age 16', '2025-06-10', false, 'Limit reached', null],
    ['1 per lifetime per tooth, under age 16', null, true, null, null],
    ['1 per lifetime per tooth, under age 16', '2025-06-10', true, null, null]],
  'without a tooth the per-tooth limit is not checked, and the last date is any tooth\'s');
  assert.deepEqual(look('m-0520', [{procedure_id: 'periodic-exam'}]), [['2 per benefit year', '2026-10-01', false, 'Limit reached', '2027-07-01']],
    'a benefit year starting in July');
  assert.deepEqual(look('m-0410', [{procedure_id: 'filling', tooth: '19'}], '2028-03-14')[0].slice(2), [false, 'Limit reached', '2028-03-15']);
  assert.deepEqual(look('m-0410', [{procedure_id: 'filling', tooth: '19'}], '2028-03-15')[0].slice(2), [true, null, null]);
  assert.deepEqual(look('m-0410', [{procedure_id: 'cleaning'}], '2027-01-01')[0].slice(2), [true, null, null]);
  const limit = ok(run.call('procedures.lookup', {member_id: 'm-0410', lines: [{procedure_id: 'filling', tooth: '19'}]})).lines[0].limit;
  assert.deepEqual(limit, {period: 'rolling_months', count: 1, months: 24, per: 'tooth', min_age: null, max_age: null, text: '1 per 24 months per tooth'});
  const none = ok(run.call('procedures.lookup', {member_id: 'm-0412', lines: [{procedure_id: 'ortho-treatment'}]})).lines[0].limit;
  assert.deepEqual(none, {period: 'none', count: null, months: null, per: 'member', min_age: null, max_age: 18, text: 'No limit, under age 19'});
});

test('T08 age bands on the date of service: the day before a birthday and the birthday itself', () => {
  const run = start();
  const on = date => ok(run.call('procedures.lookup', {member_id: 'm-0412', date, lines: [{procedure_id: 'sealant', tooth: '14'},
    {procedure_id: 'night-guard'}, {procedure_id: 'fluoride'}]})).lines.map(l => [l.patient_pays_pct, l.payable, l.not_payable_reason, l.next_payable_date]);
  assert.deepEqual(on('2030-05-08'), [[10, true, null, null], [50, false, 'Outside age limit', '2030-05-09'], [0, true, null, null]],
    'the day before her 16th birthday: still under 16, not yet 16 and over');
  assert.deepEqual(on('2030-05-09'), [[10, false, 'Outside age limit', null], [50, true, null, null], [0, true, null, null]],
    'the birthday itself: past the band, no next date');
  assert.deepEqual(on('2033-05-08')[2], [0, true, null, null]);
  assert.deepEqual(on('2033-05-09')[2], [0, false, 'Outside age limit', null], 'under 19 no more');
});

test('T09 not covered, not shown online and tooth required answers; eleven lines answer none', () => {
  const run = start();
  const result = ok(run.call('procedures.lookup', {member_id: 'm-0410', lines: [{procedure_id: 'implant', tooth: '3'},
    {procedure_id: 'deep-cleaning'}, {procedure_id: 'crown'}, {procedure_id: 'crown', tooth: '30'}, {procedure_id: 'whitening'},
    {procedure_id: 'filling', tooth: ' 03 '}, {procedure_id: 'sealant', tooth: 'a', }, {procedure_id: 'crown', tooth: null}]}));
  assert.deepEqual(result.lines.map(l => [l.procedure.id, l.tooth, l.answer, l.answer_text]), [
    ['implant', '3', 'not_covered', ANSWERS.not_covered],
    ['deep-cleaning', null, 'not_shown_online', ANSWERS.not_shown_online],
    ['crown', null, 'tooth_required', ANSWERS.tooth_required],
    ['crown', '30', 'figures', null],
    ['whitening', null, 'not_covered', ANSWERS.not_covered],
    ['filling', '3', 'figures', null],
    ['sealant', 'A', 'figures', null],
    ['crown', null, 'tooth_required', ANSWERS.tooth_required]]);
  for (const l of result.lines.filter(x => x.answer !== 'figures')) {
    assert.deepEqual([l.patient_pays_pct, l.limit, l.last_paid_date, l.payable, l.not_payable_reason, l.next_payable_date], Array(6).fill(null));
  }
  assert.equal(ANSWERS.tooth_required, 'A tooth is required for this procedure');

  const empty = ok(run.call('procedures.lookup', {member_id: 'm-0410'}));
  assert.deepEqual([empty.lines, empty.procedures.length, empty.procedures[0]], [[], 15, {id: 'periodic-exam', name: 'Periodic exam'}]);
  const ten = Array.from({length: 10}, () => ({procedure_id: 'periodic-exam'}));
  assert.equal(ok(run.call('procedures.lookup', {member_id: 'm-0410', lines: ten})).lines.length, 10);
  const eleven = run.call('procedures.lookup', {member_id: 'm-0410', lines: [...ten, {procedure_id: 'cleaning'}]});
  assert.deepEqual([eleven.status, eleven.message], ['invalid_input', 'Look up at most 10 lines at a time; this request has 11.']);
  assert.match(run.call('procedures.lookup', {member_id: 'm-0410', lines: [{procedure_id: 'teleport'}]}).message, /^Line 1: teleport/);
  assert.match(run.call('procedures.lookup', {member_id: 'm-0410', lines: [{procedure_id: 'cleaning'}, {procedure_id: 'filling', tooth: '33'}]}).message,
    /^Line 2: 33 is not a tooth/);
  assert.equal(run.call('procedures.lookup', {member_id: 'm-0410', date: '2026-02-30'}).status, 'invalid_input');
  assert.equal(run.call('procedures.lookup', {member_id: 'm-9999'}).status, 'not_found');

  const uncovered = (memberId, procedureId) => ok(run.call('procedures.lookup', {member_id: memberId, lines: [{procedure_id: procedureId}]})).lines[0];
  for (const procedureId of ['cleaning', 'implant', 'crown']) {
    assert.deepEqual(uncovered('m-0411', procedureId), {procedure: {id: procedureId, name: result.procedures.find(p => p.id === procedureId).name},
      tooth: null, answer: null, answer_text: null, patient_pays_pct: null, limit: null, last_paid_date: null, payable: false,
      not_payable_reason: 'Coverage not in effect', next_payable_date: null}, 'terminated: no answer kind, no next date');
  }
  assert.deepEqual([uncovered('m-0415', 'periodic-exam').answer, uncovered('m-0415', 'periodic-exam').next_payable_date], [null, '2026-12-01'],
    'not yet effective: the next date');
  const next = (procedureId, tooth) => ok(run.call('procedures.lookup', {member_id: 'm-0415', lines: [{procedure_id: procedureId, tooth}]}))
    .lines[0].next_payable_date;
  assert.deepEqual([next('crown', '30'), next('crown', null), next('deep-cleaning', null), next('implant', '3')],
    ['2027-12-01', null, null, null], 'a next date only for a line that would get figures once covered');
});
