'use strict';
// W4 estimates, without pricing: estimates.request, estimates.cancel, estimates.list and estimates.get
// (the request and expiry of T12, and T13). The decision's price (T12) is tested in pricing.cjs. The
// seed's amounts are the pricing engine's, so amounts are compared with what the seed stores.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, pages, PAGES} = require('../harness.cjs');

const readSeed = () => JSON.parse(fs.readFileSync(path.resolve(__dirname, '../..', PAGES.seed), 'utf8'));

const DANIEL = {member_id: 'm-0410', last_name: 'Peña', first_name: 'Daniel', date_of_birth: '1984-03-12'};
const OWAIN = {member_id: 'm-0521', last_name: 'Whitfield', first_name: 'Owain', date_of_birth: '1967-10-03'};
const GRACE = {member_id: 'm-0520', last_name: 'Whitfield', first_name: 'Grace', date_of_birth: '1969-02-14'};
const OKAFOR = {id: 'prov-okafor', name: 'Dr. Amara Okafor'};
const LINDQVIST = {id: 'prov-lindqvist', name: 'Dr. Tomas Lindqvist'};
const CROWN = {id: 'crown', name: 'Crown'};
const UNPRICED = {outcome: null, allowed_cents: null, deductible_cents: null, corvane_would_pay_cents: null,
  patient_would_owe_cents: null, reason: null, note: null};
const NO_TOTALS = {allowed_cents: null, deductible_cents: null, corvane_would_pay_cents: null, patient_would_owe_cents: null};
const REQUEST = {member_id: 'm-0410', provider_id: 'prov-okafor', planned_date: '2027-01-12',
  lines: [{procedure_id: 'crown', tooth: '30', fee_cents: 120000}]};

test('T12 estimates.request stores a pending estimate under the next ID; amounts stay null until the decision', () => {
  const run = pages();
  const r = run.call('estimates.request', {...REQUEST, provider_id: 'prov-lindqvist', lines: [
    {procedure_id: 'crown', tooth: ' 03 ', fee_cents: 120000}, {procedure_id: 'periodic-exam', tooth: null, fee_cents: 7500}]});
  assert.equal(r.status, 'committed');
  assert.deepEqual(r.estimate, {
    estimate_id: 'es-35', member: DANIEL, provider: LINDQVIST, planned_date: '2027-01-12', status: 'pending',
    requested_at: '2026-11-18T09:00:00-07:00', cancelled_at: null, decided_at: null, valid_until: null, network: null,
    lines: [
      {line_no: 1, procedure: CROWN, tooth: '3', fee_cents: 120000, ...UNPRICED},
      {line_no: 2, procedure: {id: 'periodic-exam', name: 'Periodic exam'}, tooth: null, fee_cents: 7500, ...UNPRICED}
    ],
    totals: {fee_cents: 127500, ...NO_TOTALS}
  });
  assert.deepEqual(run.data.estimates.at(-1), {id: 'es-35', member_id: 'm-0410', provider_id: 'prov-lindqvist',
    planned_date: '2027-01-12', status: 'pending', requested_at: '2026-11-18T09:00:00-07:00',
    lines: [{procedure_id: 'crown', tooth: '3', fee_cents: 120000}, {procedure_id: 'periodic-exam', fee_cents: 7500}]});
  assert.deepEqual(run.version, {epoch: 1, revision: 1});
  assert.deepEqual(run.call('estimates.get', {estimate_id: 'es-35'}).estimate, r.estimate);
  assert.deepEqual(run.call('estimates.list', {member_id: 'm-0410'}).estimates.map(e => e.estimate_id), ['es-35', 'es-32']);
  assert.deepEqual(run.call('estimates.list').estimates[0], {estimate_id: 'es-35', member: DANIEL, provider: LINDQVIST,
    planned_date: '2027-01-12', status: 'pending', requested_at: '2026-11-18T09:00:00-07:00', valid_until: null,
    fee_cents: 127500, corvane_would_pay_cents: null, patient_would_owe_cents: null});
});

test('T12 an answered estimate is expired from the day after valid_until, in the portal time zone', () => {
  // es-34 was decided on 2026-04-20 in Phoenix (UTC-7), so it is valid through 2026-10-17.
  const read = now => fixture({seed: PAGES.seed, now, profile: 'scenario'});
  const lastDay = read('2026-10-18T06:59:59Z'), dayAfter = read('2026-10-18T07:00:00Z');
  const es34 = run => run.call('estimates.get', {estimate_id: 'es-34'}).estimate;
  assert.equal(es34(lastDay).valid_until, '2026-10-17');
  assert.equal(es34(lastDay).status, 'answered');
  assert.equal(es34(dayAfter).status, 'expired');
  assert.deepEqual({...es34(dayAfter), status: 'answered'}, es34(lastDay));
  const listed = run => run.call('estimates.list', {member_id: 'm-0412'}).estimates[0].status;
  assert.equal(listed(lastDay), 'answered');
  assert.equal(listed(dayAfter), 'expired');
  // valid_until counts from the decision's date in the portal time zone: 23:30 in Phoenix is the next day in UTC.
  const seed = readSeed();
  seed.estimates.find(e => e.id === 'es-32').decided_at = '2026-11-10T23:30:00-07:00';
  assert.equal(fixture({seed, now: PAGES.now}).call('estimates.get', {estimate_id: 'es-32'}).estimate.valid_until, '2027-05-09');
});

test('T13 estimates.cancel cancels a pending estimate; then, and in any other state, it is invalid_state', () => {
  const run = pages();
  const r = run.call('estimates.cancel', {estimate_id: 'es-31'});
  assert.equal(r.status, 'committed');
  assert.deepEqual(r.estimate, {estimate_id: 'es-31', member: OWAIN, provider: OKAFOR, planned_date: '2026-12-10',
    status: 'cancelled', requested_at: '2026-11-17T11:20:00-07:00', cancelled_at: '2026-11-18T09:00:00-07:00',
    decided_at: null, valid_until: null, network: null,
    lines: [{line_no: 1, procedure: CROWN, tooth: '3', fee_cents: 130000, ...UNPRICED}],
    totals: {fee_cents: 130000, ...NO_TOTALS}});
  const stored = run.data.estimates.find(e => e.id === 'es-31');
  assert.equal(stored.status, 'cancelled');
  assert.equal(stored.cancelled_at, '2026-11-18T09:00:00-07:00');
  assert.deepEqual(run.call('estimates.get', {estimate_id: 'es-31'}).estimate, r.estimate);

  const before = run.data, version = run.version;
  for (const [id, status] of [['es-31', 'cancelled'], ['es-32', 'answered'], ['es-33', 'cancelled'], ['es-34', 'expired']]) {
    const again = run.call('estimates.cancel', {estimate_id: id});
    assert.equal(again.status, 'invalid_state', id);
    assert.equal(again.message, 'Estimate ' + id + ' is ' + status + '; only a pending estimate can be cancelled.');
  }
  const missing = run.call('estimates.cancel', {estimate_id: 'es-99'});
  assert.equal(missing.status, 'not_found');
  assert.equal(missing.message, 'No estimate has the ID es-99.');
  assert.deepEqual(run.data, before);
  assert.deepEqual(run.version, version);
});

test('T13 estimate.decided after a cancel commits and changes nothing; so does a decision on a decided estimate', () => {
  const run = pages();
  run.call('estimates.cancel', {estimate_id: 'es-31'});
  const before = run.data;
  const decide = (n, estimateId, network) => run.event({event_id: 'ev-decide-' + n, at: '2026-11-19T10:00:00-07:00',
    operation: 'estimate.decided', payload: {estimate_id: estimateId, network}});
  assert.equal(decide(1, 'es-31', 'corvane-broad').status, 'committed');
  for (const [n, id] of [[2, 'es-32'], [3, 'es-33'], [4, 'es-34']]) assert.equal(decide(n, id, 'corvane-select').status, 'committed', id);
  assert.deepEqual(run.data, before);
  assert.equal(run.call('estimates.get', {estimate_id: 'es-31'}).estimate.status, 'cancelled');
});

test('T13 an invalid request returns the first problem as invalid_input and stores nothing', () => {
  const run = pages();
  const before = run.data;
  const crown = {procedure_id: 'crown', tooth: '30', fee_cents: 120000};
  const cases = [
    [{planned_date: '2027-02-30', member_id: 'm-9999'}, /^Planned date is not a valid date/],
    [{member_id: 'm-9999', provider_id: 'prov-gone'}, /^No member has the ID m-9999\.$/],
    [{provider_id: 'prov-gone', lines: []}, /^The provider prov-gone does not belong to this practice\.$/],
    [{lines: []}, /^Give 1 to 10 lines; this request has 0\.$/],
    [{lines: Array(11).fill(crown)}, /^Give 1 to 10 lines; this request has 11\.$/],
    [{lines: [crown, {procedure_id: 'teleport', tooth: '33', fee_cents: 0}]}, /^Line 2: teleport is not in the procedure list\.$/],
    [{lines: [{...crown, tooth: '33', fee_cents: 0}]}, /^Line 1 \(Crown\): 33 is not a tooth; use 1-32 or A-T\.$/],
    [{lines: [{procedure_id: 'crown', fee_cents: 0}]}, /^Line 1 \(Crown\): a tooth is required for this procedure\.$/],
    [{lines: [{...crown, tooth: '  '}]}, /^Line 1 \(Crown\): a tooth is required/],
    [{lines: [{...crown, tooth: null}]}, /^Line 1 \(Crown\): a tooth is required/],
    [{lines: [{...crown, fee_cents: 0}]}, /^Line 1 \(Crown\): the fee must be more than \$0\.00\.$/],
    [{lines: [crown, {...crown, fee_cents: -100}]}, /^Line 2 \(Crown\): the fee/]
  ];
  for (const [change, message] of cases) {
    const r = run.call('estimates.request', {...REQUEST, ...change});
    assert.equal(r.status, 'invalid_input', JSON.stringify(change));
    assert.match(r.message, message);
    assert.equal(r.applied, false);
  }
  assert.deepEqual(run.data, before);
  assert.deepEqual(run.version, {epoch: 1, revision: 0});
  assert.equal(run.call('estimates.request', REQUEST).estimate.estimate_id, 'es-35');
});

test('T12 T13 W4 estimates.list: newest request first, status as of today (expired derived), valid_until and stored totals', () => {
  const run = pages('scenario');
  const r = run.call('estimates.list');
  assert.equal(r.status, 'ok');
  assert.deepEqual(r.estimates.map(e => [e.estimate_id, e.status, e.valid_until]), [
    ['es-31', 'pending', null], ['es-32', 'answered', '2027-05-09'], ['es-33', 'cancelled', null], ['es-34', 'expired', '2026-10-17']]);
  const sum = (id, key) => run.data.estimates.find(e => e.id === id).lines.reduce((total, line) => total + line[key], 0);
  for (const e of r.estimates) {
    const decided = e.status === 'answered' || e.status === 'expired';
    assert.equal(e.fee_cents, sum(e.estimate_id, 'fee_cents'), e.estimate_id);
    assert.equal(e.corvane_would_pay_cents, decided ? sum(e.estimate_id, 'paid_cents') : null, e.estimate_id);
    assert.equal(e.patient_would_owe_cents, decided ? sum(e.estimate_id, 'patient_cents') : null, e.estimate_id);
  }
  assert.deepEqual(r.estimates[2], {estimate_id: 'es-33', member: GRACE, provider: LINDQVIST, planned_date: '2026-12-01',
    status: 'cancelled', requested_at: '2026-10-20T10:00:00-07:00', valid_until: null,
    fee_cents: 25000, corvane_would_pay_cents: null, patient_would_owe_cents: null});
});

test('T12 T13 W4 estimates.list filters by status and member; an unknown status is invalid_input, an unknown member not_found', () => {
  const run = pages('scenario');
  const ids = args => run.call('estimates.list', args).estimates.map(e => e.estimate_id);
  assert.deepEqual(ids({status: 'pending'}), ['es-31']);
  assert.deepEqual(ids({status: 'answered'}), ['es-32']);
  assert.deepEqual(ids({status: 'expired'}), ['es-34']);
  assert.deepEqual(ids({status: 'cancelled'}), ['es-33']);
  assert.deepEqual(ids({member_id: 'm-0412'}), ['es-34']);
  assert.deepEqual(ids({member_id: 'm-0412', status: 'answered'}), []);
  assert.deepEqual(ids({member_id: 'm-0411'}), []);
  const bad = run.call('estimates.list', {status: 'open'});
  assert.equal(bad.status, 'invalid_input');
  assert.equal(bad.message, 'Status must be pending, answered, cancelled or expired.');
  const nobody = run.call('estimates.list', {member_id: 'm-9999'});
  assert.equal(nobody.status, 'not_found');
  assert.equal(nobody.message, 'No member has the ID m-9999.');
});

test('T12 T13 W4 estimates.get shows each state; a decided estimate shows its network and the stored amounts per line', () => {
  const run = pages('scenario');
  const get = id => run.call('estimates.get', {estimate_id: id}).estimate;
  assert.deepEqual(get('es-33'), {estimate_id: 'es-33', member: GRACE, provider: LINDQVIST, planned_date: '2026-12-01',
    status: 'cancelled', requested_at: '2026-10-20T10:00:00-07:00', cancelled_at: '2026-10-22T09:30:00-07:00',
    decided_at: null, valid_until: null, network: null,
    lines: [{line_no: 1, procedure: {id: 'deep-cleaning', name: 'Deep cleaning, per quadrant'}, tooth: null, fee_cents: 25000, ...UNPRICED}],
    totals: {fee_cents: 25000, ...NO_TOTALS}});
  const decided = [
    ['es-32', 'answered', '2026-11-10T14:00:00-07:00', '2027-05-09', {id: 'corvane-select', name: 'Corvane Select'}, CROWN, '30'],
    ['es-34', 'expired', '2026-04-20T13:00:00-07:00', '2026-10-17', {id: 'corvane-broad', name: 'Corvane Broad'}, {id: 'filling', name: 'Filling'}, '14']
  ];
  for (const [id, status, decidedAt, validUntil, network, procedure, tooth] of decided) {
    const e = get(id), stored = run.data.estimates.find(x => x.id === id), line = stored.lines[0];
    assert.deepEqual([e.status, e.cancelled_at, e.decided_at, e.valid_until, e.network], [status, null, decidedAt, validUntil, network], id);
    assert.deepEqual(e.lines, [{line_no: 1, procedure, tooth, fee_cents: line.fee_cents, outcome: 'paid',
      allowed_cents: line.allowed_cents, deductible_cents: line.deductible_cents,
      corvane_would_pay_cents: line.paid_cents, patient_would_owe_cents: line.patient_cents, reason: null, note: null}], id);
    assert.deepEqual(e.totals, {fee_cents: line.fee_cents, allowed_cents: line.allowed_cents, deductible_cents: line.deductible_cents,
      corvane_would_pay_cents: line.paid_cents, patient_would_owe_cents: line.patient_cents}, id);
  }
  const missing = run.call('estimates.get', {estimate_id: 'es-99'});
  assert.equal(missing.status, 'not_found');
  assert.equal(missing.message, 'No estimate has the ID es-99.');
});

test('T12 W4 estimates.get: a denied line shows its reason and no amounts, and adds only its fee to the totals, whatever it stores', () => {
  // es-32 gets a second line, denied the way the implant on cl-203 is, with amounts it should not have.
  const seed = readSeed();
  const denied = seed.claims.find(c => c.id === 'cl-203').lines.find(l => l.outcome === 'denied');
  const stored = seed.estimates.find(e => e.id === 'es-32');
  stored.lines.push({...denied, allowed_cents: 1000, deductible_cents: 800, paid_cents: 200, patient_cents: 800});
  const crown = stored.lines[0];
  const e = fixture({seed, now: PAGES.now}).call('estimates.get', {estimate_id: 'es-32'}).estimate;
  assert.equal(e.lines[0].corvane_would_pay_cents, crown.paid_cents);
  assert.deepEqual(e.lines[1], {line_no: 2, procedure: {id: denied.procedure_id, name: 'Implant'}, tooth: '3', fee_cents: denied.fee_cents,
    outcome: 'denied', allowed_cents: null, deductible_cents: null, corvane_would_pay_cents: null, patient_would_owe_cents: null,
    reason: 'Not a covered service', note: null});
  assert.deepEqual(e.totals, {fee_cents: crown.fee_cents + denied.fee_cents, allowed_cents: crown.allowed_cents,
    deductible_cents: crown.deductible_cents, corvane_would_pay_cents: crown.paid_cents, patient_would_owe_cents: crown.patient_cents});
});
