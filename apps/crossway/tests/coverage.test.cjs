'use strict';
// The committed coverage report (evidence/coverage.json and coverage.md)
// matches a fresh run of scripts/coverage-report.cjs over the committed seeds,
// the delivered data covers every month of 2025-01..2026-12, and July to
// December 2026 rests on at least three accounts.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {report, markdown} = require('../scripts/coverage-report.cjs');
const dataset = require('../contribution/dataset.json');

const root = path.resolve(__dirname, '..');
const r = report();

test('the committed coverage report matches a fresh run', () => {
  assert.equal(fs.readFileSync(path.join(root, 'evidence/coverage.json'), 'utf8'), JSON.stringify(r, null, 2) + '\n');
  assert.equal(fs.readFileSync(path.join(root, 'evidence/coverage.md'), 'utf8'), markdown(r));
});

test('every month of the window has records, through December 2026', () => {
  assert.equal(r.time_zone, 'America/New_York');
  assert.deepEqual(r.global_gaps, []);
  assert.equal(r.totals.months_with_records, 24);
  assert.ok(r.totals.earliest >= '2025-01-01' && r.totals.latest >= '2026-12-01' && r.totals.latest <= '2026-12-31');
  assert.equal(r.totals.excluded, 0);
});

test('July to December 2026 has records from at least three accounts in every month', () => {
  for (const m of r.monthly.filter(x => x.month >= '2026-07')) {
    const seeds = Object.entries(m.by_seed).filter(([, n]) => n >= 20).map(([id]) => id);
    assert.ok(seeds.length >= 3, `${m.month}: ${JSON.stringify(m.by_seed)}`);
  }
});

test('each seed in the report carries the SHA-256 dataset.json records, and no seed record is real', () => {
  for (const s of r.seeds) {
    const source = dataset.sources.find(x => x.generation.parameters.seed_id === s.seed_id);
    assert.equal(s.sha256, source.generation.parameters.sha256, s.seed_id);
    assert.equal(source.kind, 'synthetic');
    // The read-through recorded for each seed is the one dataset.json records for the whole set.
    assert.equal(source.generation.parameters.provenance.human_read_through, dataset.review.status);
    assert.equal(s.real_records, 0);
    assert.equal(s.mixed_records + s.synthetic_records, s.records);
    assert.equal(source.generation.parameters.provenance.mixed_records, require('../fixtures/seeds/provenance.json').seeds.find(x => x.seed_id === s.seed_id).mixed_tolls.length);
  }
  // A regenerated seed is not approved until a person has read it; an approval names who read it.
  assert.ok(['pending', 'approved'].includes(dataset.review.status));
  if (dataset.review.status === 'approved') assert.ok(dataset.review.reviewer);
});

test('coverage is split by month and source, with real anchor rows in every month the portal had published', () => {
  const anchor = dataset.sources.find(x => x.source_id === 'mta-car-crossings');
  assert.equal(anchor.kind, 'collected');
  assert.ok(anchor.uri && anchor.collection.collected_at && /OPEN-NY/.test(anchor.license));
  assert.ok(dataset.record_source_ids.includes('mta-car-crossings'));
  assert.equal(r.anchor.sha256, require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root, 'fixtures/anchor/mta-car-crossings.json'))).digest('hex'));
  for (const m of r.monthly) {
    assert.equal(m.by_source.mixed + m.by_source.synthetic, m.records, m.month);
    if (m.month <= '2026-11') assert.ok(m.by_source.real >= 17, `${m.month} has ${m.by_source.real} real rows`);
  }
  assert.equal(r.totals.by_source.real, r.anchor.rows);
  assert.ok(r.totals.by_source.mixed > 0 && r.totals.by_source.synthetic > 0);
  // November 2026, the anchor month, has real, mixed and synthetic records.
  const nov = r.monthly.find(m => m.month === '2026-11').by_source;
  assert.ok(nov.real > 0 && nov.mixed > 0 && nov.synthetic > 0, JSON.stringify(nov));
});
