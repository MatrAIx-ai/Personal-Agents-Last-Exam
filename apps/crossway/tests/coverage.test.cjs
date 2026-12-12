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

test('each seed in the report carries the SHA-256 dataset.json records, and only catalogue records are real', () => {
  for (const s of r.seeds) {
    const source = dataset.sources.find(x => x.generation.parameters.seed_id === s.seed_id);
    assert.equal(s.sha256, source.generation.parameters.sha256, s.seed_id);
    assert.equal(source.kind, 'synthetic');
    // The read-through recorded for each seed is the one dataset.json records for the whole set.
    assert.equal(source.generation.parameters.provenance.human_read_through, dataset.review.status);
    // Holder records are never real; the catalogue's plazas and vehicle classes are.
    for (const k of s.by_kind.filter(x => !['plazas', 'vehicle_classes', 'plaza_rates', 'rules_and_fees', 'rental_agencies', 'other_accounts_plates'].includes(x.kind))) assert.equal(k.real, 0, k.kind);
    for (const kind of ['plazas', 'vehicle_classes']) { const k = s.by_kind.find(x => x.kind === kind); assert.equal(k.real, k.records, kind); }
    assert.ok(s.by_kind.find(x => x.kind === 'plaza_rates').real > s.by_kind.find(x => x.kind === 'plaza_rates').mixed);
    assert.equal(s.real_records, s.catalogue_records.real);
    assert.equal(s.dated_records.mixed + s.dated_records.synthetic, s.records);
    assert.equal(source.generation.parameters.provenance.mixed_records, require('../fixtures/seeds/provenance.json').seeds.find(x => x.seed_id === s.seed_id).mixed_tolls.length);
  }
  // A regenerated seed is not approved until a person has read it; an approval names who read it.
  assert.ok(['pending', 'approved'].includes(dataset.review.status));
  if (dataset.review.status === 'approved') assert.ok(dataset.review.reviewer);
});

test('coverage is split by kind, month and source, with real crossings rows in every month the portal had published', () => {
  const sources = require('../fixtures/real/sources.json').sources;
  for (const id of r.crossings.source_ids) {
    const x = dataset.sources.find(y => y.source_id === id);
    assert.equal(x.kind, 'collected', id);
    assert.ok(x.uri && x.collection.collected_at && /OPEN-NY/.test(x.license), id);
    assert.ok(dataset.record_source_ids.includes(id), id);
  }
  // Every source the extract used is in dataset.json, with its raw file's SHA-256.
  for (const src of sources) assert.ok(dataset.sources.find(y => y.source_id === src.id)?.description.includes(src.sha256), src.id);
  assert.equal(r.crossings.sha256, require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root, 'fixtures/real/mta-crossings.json'))).digest('hex'));
  for (const m of r.monthly) {
    assert.equal(m.by_source.mixed + m.by_source.synthetic, m.records, m.month);
    assert.equal(m.real_crossings.daily + m.real_crossings.hourly, m.by_source.real, m.month);
    if (m.month <= '2026-10') assert.ok(m.real_crossings.daily >= 280 && m.real_crossings.hourly === 70, `${m.month} has ${JSON.stringify(m.real_crossings)}`);
  }
  assert.equal(r.totals.by_source.real, r.crossings.rows);
  assert.ok(r.totals.by_source.mixed > 0 && r.totals.by_source.synthetic > 0);
  // Every record kind is in the kind table, and November 2026 has real, mixed and synthetic records.
  assert.deepEqual(r.by_kind.map(k => k.kind).slice(0, 6), ['plazas', 'vehicle_classes', 'plaza_rates', 'rules_and_fees', 'rental_agencies', 'other_accounts_plates']);
  const nov = r.monthly.find(m => m.month === '2026-11').by_source;
  assert.ok(nov.real > 0 && nov.mixed > 0 && nov.synthetic > 0, JSON.stringify(nov));
});
