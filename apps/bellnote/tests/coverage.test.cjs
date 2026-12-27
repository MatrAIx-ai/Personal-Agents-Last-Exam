'use strict';
// The committed dataset coverage report (evidence/dataset-coverage.{json,md}) is computed from the
// reference fixture by scripts/dataset-coverage.cjs and must match it.
const test = require('node:test');
const assert = require('node:assert/strict');
const coverage = require('../scripts/dataset-coverage.cjs');

test('the committed dataset coverage report matches the reference fixture', () => {
  assert.deepEqual(coverage.check(), []);
  const r = coverage.compute();
  assert.equal(r.totals.records, r.dataset.expected_records, 'every record of contribution/dataset.json is counted');
  assert.equal(r.totals.history_records_in_window + r.totals.scheduled_records_after_clock + r.totals.out_of_window_or_invalid, r.totals.dated_records);
  assert.equal(r.totals.authored + r.totals.generated, r.totals.records);
  assert.equal(r.monthly['2026-12'].records, 0, 'nothing after the dataset clock is reported as history');
});

test('the env-real-data labels match the reference fixture: one synthetic label per record of every kind', () => {
  const real = require('../scripts/real-data-labels.cjs'), manifest = require('../evidence/data/real-data.json'), seed = require('../fixtures/reference.json');
  assert.ok(real.matches(), 'evidence/data/labels.json is what scripts/real-data-labels.cjs writes');
  const labels = real.labels(), n = manifest.kinds.reduce((t, k) => t + seed[k.path].length, 0);
  assert.equal(Object.keys(labels).length, n);
  assert.ok(Object.values(labels).every(l => l.label === 'synthetic' && ['authored', 'generated'].includes(l.source_id)));
  assert.ok(manifest.kinds.every(k => k.public === false && k.reason), 'every kind is private-only with its reason');
  const arrays = Object.keys(seed).filter(k => Array.isArray(seed[k])).sort();
  assert.deepEqual(manifest.kinds.map(k => k.path).sort(), arrays, 'every record array of the seed is a declared kind');
});
