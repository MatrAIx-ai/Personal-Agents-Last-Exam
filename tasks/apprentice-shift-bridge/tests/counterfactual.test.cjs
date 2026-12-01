'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { run } = require('../scripts/counterfactual.cjs');
test('only October preference changes; real App candidate outcomes stay fixed and optimal choice flips', () => {
  const report = run();
  assert.equal(report.candidates.length, 12);
  for (const profile of ['morgan', 'pay-first']) {
    const row = (plan) => report.candidates.find((r) => r.profile === profile && r.plan === plan);
    assert.equal(row('b/overnight').attended, true);
    assert.deepEqual(row('b/overnight').rest_hours, [26]);
    assert.equal(row('a/overnight').feasible, false);
    assert.deepEqual(row('a/overnight').rest_hours, [2]);
    assert.equal(row('a/original').attended, false);
    assert.equal(row('a/release').paid_hours, 32);
  }
});
