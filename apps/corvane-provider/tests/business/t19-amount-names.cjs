'use strict';
// T19 [W4, W5], the reads: claims return what Corvane paid and what the patient owes as
// corvane_paid_cents and patient_owes_cents, estimates as corvane_would_pay_cents and
// patient_would_owe_cents. The two amounts are set here and differ, so a swap cannot pass. The
// priced side of T19 (80% of the allowed amount) is tested in pricing.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, PAGES} = require('../harness.cjs');

test('T19 claims and estimates return Corvane\'s share and the patient\'s under their own names', () => {
  const seed = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../..', PAGES.seed), 'utf8'));
  const claim = seed.claims.find(c => c.id === 'cl-201');
  claim.lines = [{...claim.lines[0], allowed_cents: 5500, deductible_cents: 500, paid_cents: 4000, patient_cents: 1500}];
  const estimate = seed.estimates.find(e => e.id === 'es-32');
  estimate.lines = [{...estimate.lines[0], allowed_cents: 105000, deductible_cents: 5000, paid_cents: 50000, patient_cents: 55000}];
  const run = fixture({seed, now: PAGES.now, profile: 'scenario'});

  const c = run.call('claims.get', {claim_id: 'cl-201'}).claim;
  assert.deepEqual([c.lines[0].corvane_paid_cents, c.lines[0].patient_owes_cents], [4000, 1500]);
  assert.deepEqual(c.totals, {fee_cents: 7500, allowed_cents: 5500, deductible_cents: 500, corvane_paid_cents: 4000, patient_owes_cents: 1500});
  const claimRow = run.call('claims.list', {member_id: 'm-0410', status: 'processed'}).claims[0];
  assert.deepEqual([claimRow.claim_id, claimRow.corvane_paid_cents, claimRow.patient_owes_cents], ['cl-201', 4000, 1500]);

  const e = run.call('estimates.get', {estimate_id: 'es-32'}).estimate;
  assert.deepEqual([e.lines[0].corvane_would_pay_cents, e.lines[0].patient_would_owe_cents], [50000, 55000]);
  assert.deepEqual(e.totals, {fee_cents: 120000, allowed_cents: 105000, deductible_cents: 5000,
    corvane_would_pay_cents: 50000, patient_would_owe_cents: 55000});
  const estimateRow = run.call('estimates.list', {member_id: 'm-0410'}).estimates[0];
  assert.deepEqual([estimateRow.estimate_id, estimateRow.corvane_would_pay_cents, estimateRow.patient_would_owe_cents], ['es-32', 50000, 55000]);
});
