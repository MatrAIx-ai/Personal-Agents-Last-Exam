'use strict';
// W5 claims, without pricing: claims.submit, claims.void, claims.list and claims.get (T16 and the
// submission checks). Pricing, T14 and T15 are tested in pricing.cjs. The seed's amounts are the
// pricing engine's, so amounts are compared with what the seed stores.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, pages, PAGES} = require('../harness.cjs');

const readSeed = () => JSON.parse(fs.readFileSync(path.resolve(__dirname, '../..', PAGES.seed), 'utf8'));

const DANIEL = {member_id: 'm-0410', last_name: 'Peña', first_name: 'Daniel', date_of_birth: '1984-03-12'};
const MATEO = {member_id: 'm-0413', last_name: 'Peña', first_name: 'Mateo', date_of_birth: '2019-11-02'};
const GRACE = {member_id: 'm-0520', last_name: 'Whitfield', first_name: 'Grace', date_of_birth: '1969-02-14'};
const OKAFOR = {id: 'prov-okafor', name: 'Dr. Amara Okafor'};
const LINDQVIST = {id: 'prov-lindqvist', name: 'Dr. Tomas Lindqvist'};
const FILLING = {id: 'filling', name: 'Filling'};
const UNPRICED = {outcome: null, allowed_cents: null, deductible_cents: null, corvane_paid_cents: null,
  patient_owes_cents: null, reason: null, note: null};
const NO_TOTALS = {allowed_cents: null, deductible_cents: null, corvane_paid_cents: null, patient_owes_cents: null};
const CLAIM = {member_id: 'm-0410', provider_id: 'prov-okafor', date_of_service: '2026-11-18',
  lines: [{procedure_id: 'filling', tooth: '19', fee_cents: 16500}]};

test('T16 W5 claims.submit stores a received claim under the next ID; amounts stay null until processing', () => {
  const run = pages();
  // The plan has no rule for an implant: the claim takes it, and processing denies it.
  const r = run.call('claims.submit', {...CLAIM, lines: [{procedure_id: 'filling', tooth: 'b', fee_cents: 16500},
    {procedure_id: 'implant', fee_cents: 320000}]});
  assert.equal(r.status, 'committed');
  assert.deepEqual(r.claim, {
    claim_id: 'cl-206', member: DANIEL, provider: OKAFOR, date_of_service: '2026-11-18', status: 'received',
    submitted_at: '2026-11-18T09:00:00-07:00', voided_at: null, processed_at: null, network: null,
    lines: [
      {line_no: 1, procedure: FILLING, tooth: 'B', fee_cents: 16500, ...UNPRICED},
      {line_no: 2, procedure: {id: 'implant', name: 'Implant'}, tooth: null, fee_cents: 320000, ...UNPRICED}
    ],
    totals: {fee_cents: 336500, ...NO_TOTALS}
  });
  assert.deepEqual(run.data.claims.at(-1), {id: 'cl-206', member_id: 'm-0410', provider_id: 'prov-okafor',
    date_of_service: '2026-11-18', status: 'received', submitted_at: '2026-11-18T09:00:00-07:00',
    lines: [{procedure_id: 'filling', tooth: 'B', fee_cents: 16500}, {procedure_id: 'implant', fee_cents: 320000}]});
  assert.deepEqual(run.version, {epoch: 1, revision: 1});
  assert.deepEqual(run.call('claims.get', {claim_id: 'cl-206'}).claim, r.claim);
  assert.deepEqual(run.call('claims.list').claims[0], {claim_id: 'cl-206', member: DANIEL, provider: OKAFOR,
    date_of_service: '2026-11-18', status: 'received', submitted_at: '2026-11-18T09:00:00-07:00',
    fee_cents: 336500, corvane_paid_cents: null, patient_owes_cents: null});
});

test('T13 W5 an invalid claim returns the first problem as invalid_input and stores nothing', () => {
  const run = pages();
  const before = run.data;
  const filling = CLAIM.lines[0];
  const cases = [
    [{date_of_service: '11/18/2026', member_id: 'm-9999'}, /^Date of service is not a valid date/],
    [{member_id: 'm-9999', provider_id: 'prov-gone'}, /^No member has the ID m-9999\.$/],
    [{provider_id: 'prov-gone', lines: []}, /^The provider prov-gone does not belong to this practice\.$/],
    [{lines: []}, /^Give 1 to 10 lines; this request has 0\.$/],
    [{lines: Array(11).fill(filling)}, /^Give 1 to 10 lines; this request has 11\.$/],
    [{lines: [filling, {procedure_id: 'bleaching', fee_cents: 0}]}, /^Line 2: bleaching is not in the procedure list\.$/],
    [{lines: [{...filling, tooth: ' U '}]}, /^Line 1 \(Filling\): U is not a tooth; use 1-32 or A-T\.$/],
    [{lines: [{procedure_id: 'cleaning', fee_cents: 11000}, {procedure_id: 'filling', fee_cents: 0}]},
      /^Line 2 \(Filling\): a tooth is required for this procedure\.$/],
    [{lines: [{...filling, fee_cents: 0}]}, /^Line 1 \(Filling\): the fee must be more than \$0\.00\.$/]
  ];
  for (const [change, message] of cases) {
    const r = run.call('claims.submit', {...CLAIM, ...change});
    assert.equal(r.status, 'invalid_input', JSON.stringify(change));
    assert.match(r.message, message);
    assert.equal(r.applied, false);
  }
  // A fee that is not a whole number of cents fails the input schema, so Core refuses it before the checks above.
  assert.equal(run.call('claims.submit', {...CLAIM, lines: [{...filling, fee_cents: 16500.5}]}).status, 'invalid_arguments');
  assert.deepEqual(run.data, before);
  assert.deepEqual(run.version, {epoch: 1, revision: 0});
});

test('T13 W5 a date of service after today is invalid_input before the member, provider and line checks; today counts in the portal time zone', () => {
  // 23:30 in Phoenix on 2026-11-18 is 2026-11-19 in UTC; today is still 2026-11-18.
  const run = fixture({seed: PAGES.seed, now: '2026-11-18T23:30:00-07:00'});
  const before = run.data;
  for (const change of [{date_of_service: '2026-11-19'}, {date_of_service: '2027-06-01', member_id: 'm-9999', lines: []}]) {
    const r = run.call('claims.submit', {...CLAIM, ...change});
    assert.deepEqual([r.status, r.message, r.applied],
      ['invalid_input', 'Date of service is after today, 11/18/2026; a claim is for a completed visit.', false], JSON.stringify(change));
  }
  assert.deepEqual(run.data, before);
  assert.equal(run.call('claims.submit', CLAIM).claim.date_of_service, '2026-11-18');
  // An estimate is for a planned visit, so its date may be after today.
  const planned = run.call('estimates.request', {member_id: 'm-0410', provider_id: 'prov-okafor', planned_date: '2027-06-01', lines: CLAIM.lines});
  assert.equal(planned.estimate.planned_date, '2027-06-01');
});

test('T15 W5 a denied line adds its fee to the totals and nothing else, whatever amounts it stores', () => {
  // cl-203: exam paid $60.00 (fee $75.00); implant denied (fee $3,200.00), here given amounts it should not have;
  // crown allowed $1,150.00, paid $140.00, patient owes $1,010.00 (fee $1,300.00).
  const seed = readSeed();
  const implant = seed.claims.find(c => c.id === 'cl-203').lines.find(l => l.outcome === 'denied');
  Object.assign(implant, {allowed_cents: 1000, deductible_cents: 800, paid_cents: 200, patient_cents: 800});
  const run = fixture({seed, now: PAGES.now});
  assert.deepEqual(run.call('claims.get', {claim_id: 'cl-203'}).claim.totals,
    {fee_cents: 457500, allowed_cents: 121000, deductible_cents: 0, corvane_paid_cents: 20000, patient_owes_cents: 101000});
  const row = run.call('claims.list').claims.find(c => c.claim_id === 'cl-203');
  assert.deepEqual([row.fee_cents, row.corvane_paid_cents, row.patient_owes_cents], [457500, 20000, 101000]);
});

test('T13 W4 W5 whether a line needs a tooth follows the plan version in force on the date', () => {
  // A second version of plan-tessaline, from 2027-01-01, no longer marks the crown tooth-specific.
  const seed = readSeed();
  const plan = seed.plans.find(p => p.id === 'plan-tessaline');
  const next = JSON.parse(JSON.stringify(plan.versions[0]));
  Object.assign(next, {id: 'plan-tessaline-2027', effective_from: '2027-01-01'});
  next.rules.crown.tooth_required = false;
  plan.versions.push(next);
  // Today is 2027-01-02, so both dates are visits already made.
  const run = fixture({seed, now: '2027-01-02T09:00:00-07:00'});
  const lines = [{procedure_id: 'crown', fee_cents: 120000}];
  const claim = date => run.call('claims.submit', {...CLAIM, date_of_service: date, lines});
  const estimate = date => run.call('estimates.request', {member_id: 'm-0410', provider_id: 'prov-okafor', planned_date: date, lines});
  for (const refused of [claim('2026-12-31'), estimate('2026-12-31')]) {
    assert.equal(refused.status, 'invalid_input');
    assert.equal(refused.message, 'Line 1 (Crown): a tooth is required for this procedure.');
  }
  assert.equal(claim('2027-01-01').claim.claim_id, 'cl-206');
  assert.equal(estimate('2027-01-01').estimate.estimate_id, 'es-35');
});

test('T16 claims.void voids a received claim; then, and on a processed claim, it is invalid_state', () => {
  const run = pages();
  const r = run.call('claims.void', {claim_id: 'cl-204'});
  assert.equal(r.status, 'committed');
  assert.deepEqual(r.claim, {claim_id: 'cl-204', member: DANIEL, provider: OKAFOR, date_of_service: '2026-11-16',
    status: 'voided', submitted_at: '2026-11-16T16:40:00-07:00', voided_at: '2026-11-18T09:00:00-07:00',
    processed_at: null, network: null,
    lines: [{line_no: 1, procedure: FILLING, tooth: '18', fee_cents: 16500, ...UNPRICED}],
    totals: {fee_cents: 16500, ...NO_TOTALS}});
  const stored = run.data.claims.find(c => c.id === 'cl-204');
  assert.equal(stored.status, 'voided');
  assert.equal(stored.voided_at, '2026-11-18T09:00:00-07:00');
  assert.deepEqual(run.call('claims.get', {claim_id: 'cl-204'}).claim, r.claim);
  // A claim just submitted can be voided too.
  const submitted = run.call('claims.submit', CLAIM).claim.claim_id;
  assert.equal(run.call('claims.void', {claim_id: submitted}).claim.status, 'voided');

  const before = run.data, version = run.version;
  for (const [id, status] of [['cl-204', 'voided'], [submitted, 'voided'], ['cl-205', 'voided'], ['cl-201', 'processed']]) {
    const again = run.call('claims.void', {claim_id: id});
    assert.equal(again.status, 'invalid_state', id);
    assert.equal(again.message, 'Claim ' + id + ' is ' + status + '; only a received claim can be voided.');
  }
  const missing = run.call('claims.void', {claim_id: 'cl-999'});
  assert.equal(missing.status, 'not_found');
  assert.equal(missing.message, 'No claim has the ID cl-999.');
  assert.deepEqual(run.data, before);
  assert.deepEqual(run.version, version);
});

test('T16 claim.processed on a voided or already processed claim commits and changes nothing', () => {
  const run = pages();
  run.call('claims.void', {claim_id: 'cl-204'});
  const before = run.data;
  const processed = (n, claimId, network) => run.event({event_id: 'ev-process-' + n, at: '2026-11-19T10:00:00-07:00',
    operation: 'claim.processed', payload: {claim_id: claimId, network}});
  assert.equal(processed(1, 'cl-204', 'corvane-select').status, 'committed');
  for (const [n, id, network] of [[2, 'cl-201', 'corvane-broad'], [3, 'cl-203', 'corvane-select'], [4, 'cl-205', 'out-of-network']]) {
    assert.equal(processed(n, id, network).status, 'committed', id);
  }
  assert.deepEqual(run.data, before);
  assert.equal(run.call('claims.get', {claim_id: 'cl-204'}).claim.status, 'voided');
});

test('T16 a claim voided before processing changes no total and adds no history, nor does a later claim.processed', async t => {
  const run = pages();
  const reads = () => [run.call('totals.get', {member_id: 'm-0410'}), run.call('history.list', {member_id: 'm-0410'})]
    .map(({version, ...rest}) => rest);
  const before = reads();
  assert.deepEqual(before.map(r => r.status), ['ok', 'ok']);
  assert.equal(run.call('claims.void', {claim_id: 'cl-204'}).status, 'committed');
  assert.deepEqual(reads(), before);
  await t.test('claim.processed on the voided claim', () => {
    // The same day, so the reads still answer for the same today.
    const r = run.event({event_id: 'ev-process-voided', at: '2026-11-18T10:00:00-07:00', operation: 'claim.processed',
      payload: {claim_id: 'cl-204', network: 'corvane-select'}});
    assert.equal(r.status, 'committed');
    assert.deepEqual(reads(), before);
  });
});

test('T16 W5 claims.list: newest submission first, with the stored totals once processed', () => {
  const run = pages('scenario');
  const r = run.call('claims.list');
  assert.equal(r.status, 'ok');
  assert.deepEqual(r.claims.map(c => [c.claim_id, c.status]), [
    ['cl-204', 'received'], ['cl-205', 'voided'], ['cl-203', 'processed'], ['cl-201', 'processed'], ['cl-202', 'processed']]);
  const sum = (id, key) => run.data.claims.find(c => c.id === id).lines.reduce((total, line) => total + line[key], 0);
  for (const c of r.claims) {
    const processed = c.status === 'processed';
    assert.equal(c.fee_cents, sum(c.claim_id, 'fee_cents'), c.claim_id);
    assert.equal(c.corvane_paid_cents, processed ? sum(c.claim_id, 'paid_cents') : null, c.claim_id);
    assert.equal(c.patient_owes_cents, processed ? sum(c.claim_id, 'patient_cents') : null, c.claim_id);
  }
  assert.deepEqual(r.claims[1], {claim_id: 'cl-205', member: MATEO, provider: LINDQVIST, date_of_service: '2026-10-05',
    status: 'voided', submitted_at: '2026-10-05T15:00:00-07:00', fee_cents: 4000, corvane_paid_cents: null, patient_owes_cents: null});
});

test('T16 W5 claims.list filters by status and member; an unknown status is invalid_input, an unknown member not_found', () => {
  const run = pages('scenario');
  const ids = args => run.call('claims.list', args).claims.map(c => c.claim_id);
  assert.deepEqual(ids({status: 'received'}), ['cl-204']);
  assert.deepEqual(ids({status: 'processed'}), ['cl-203', 'cl-201', 'cl-202']);
  assert.deepEqual(ids({status: 'voided'}), ['cl-205']);
  assert.deepEqual(ids({member_id: 'm-0410'}), ['cl-204', 'cl-201']);
  assert.deepEqual(ids({member_id: 'm-0410', status: 'processed'}), ['cl-201']);
  assert.deepEqual(ids({member_id: 'm-0411'}), []);
  const bad = run.call('claims.list', {status: 'paid'});
  assert.equal(bad.status, 'invalid_input');
  assert.equal(bad.message, 'Status must be received, processed or voided.');
  const nobody = run.call('claims.list', {member_id: 'm-9999'});
  assert.equal(nobody.status, 'not_found');
  assert.equal(nobody.message, 'No member has the ID m-9999.');
});

test('T16 W5 claims.get shows each state; a processed claim shows its network and, per line, the stored outcome and amounts or the reason for a denial', () => {
  const run = pages('scenario');
  const get = id => run.call('claims.get', {claim_id: id}).claim;
  assert.deepEqual(get('cl-205'), {claim_id: 'cl-205', member: MATEO, provider: LINDQVIST, date_of_service: '2026-10-05',
    status: 'voided', submitted_at: '2026-10-05T15:00:00-07:00', voided_at: '2026-10-06T09:12:00-07:00', processed_at: null,
    network: null, lines: [{line_no: 1, procedure: {id: 'fluoride', name: 'Fluoride treatment'}, tooth: null, fee_cents: 4000, ...UNPRICED}],
    totals: {fee_cents: 4000, ...NO_TOTALS}});
  assert.equal(get('cl-204').status, 'received');

  const c = get('cl-203'), stored = run.data.claims.find(x => x.id === 'cl-203');
  assert.deepEqual([c.member, c.provider, c.status, c.voided_at, c.processed_at, c.network],
    [GRACE, OKAFOR, 'processed', null, '2026-09-16T11:05:00-07:00', {id: 'corvane-broad', name: 'Corvane Broad'}]);
  assert.deepEqual(c.lines.map(l => [l.line_no, l.procedure.name, l.tooth, l.outcome, l.reason, l.note]), [
    [1, 'Periodic exam', null, 'paid', null, null],
    [2, 'Implant', '3', 'denied', 'Not a covered service', null],
    [3, 'Crown', '30', 'paid', null, 'Annual maximum reached']]);
  const amounts = l => [l.fee_cents, l.allowed_cents, l.deductible_cents, l.corvane_paid_cents, l.patient_owes_cents];
  for (const i of [0, 2]) {
    const s = stored.lines[i];
    assert.deepEqual(amounts(c.lines[i]), [s.fee_cents, s.allowed_cents, s.deductible_cents, s.paid_cents, s.patient_cents], 'line ' + (i + 1));
  }
  // The denied implant has no allowed amount, so it shows none of the four amounts; its stored zeros add nothing to the totals.
  const implant = stored.lines[1];
  assert.deepEqual(amounts(c.lines[1]), [implant.fee_cents, null, null, null, null]);
  assert.deepEqual([implant.allowed_cents, implant.deductible_cents, implant.paid_cents, implant.patient_cents], [0, 0, 0, 0]);
  const sum = key => stored.lines.reduce((total, line) => total + line[key], 0);
  assert.deepEqual(c.totals, {fee_cents: sum('fee_cents'), allowed_cents: sum('allowed_cents'), deductible_cents: sum('deductible_cents'),
    corvane_paid_cents: sum('paid_cents'), patient_owes_cents: sum('patient_cents')});
  assert.deepEqual(get('cl-202').lines.map(l => [l.procedure.id, l.tooth, l.outcome]), [['sealant', '3', 'paid'], ['sealant', '30', 'paid']]);

  const missing = run.call('claims.get', {claim_id: 'cl-999'});
  assert.equal(missing.status, 'not_found');
  assert.equal(missing.message, 'No claim has the ID cl-999.');
});
