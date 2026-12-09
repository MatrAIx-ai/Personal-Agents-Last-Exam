'use strict';
// The evaluation dataset: the generator reproduces every file byte for byte,
// every seed obeys the rules, and the dataset meets the plan's counts, dates and
// file budget.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const docs = require('../scripts/documents.cjs');
const {compile} = require('./schema-validator.cjs');
const app = path.resolve(__dirname, '..');
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(app, 'schemas'));
const descriptorValid = compile(require('../schemas/asset-descriptor.schema.json'), path.join(app, 'schemas'));
const index = require('../data/evaluation/index.json'), coverage = require('../data/evaluation/coverage.json');
const read = (account, file) => JSON.parse(fs.readFileSync(path.join(app, 'data/evaluation', account, file), 'utf8'));

test('dataset: the generator reproduces every file byte for byte', () => {
  for (const [name, body] of require('../scripts/generate-dataset.cjs').generate()) {
    assert.ok(fs.readFileSync(path.join(app, name)).equals(Buffer.from(body)), name + ' differs; run npm run dataset');
  }
});

test('dataset: twelve accounts in four US time zones, about 120 policies, 50 claims, 10 known events and 30 disruptions', () => {
  assert.equal(index.accounts.length, 12);
  const zones = index.accounts.reduce((o, a) => ({...o, [a.time_zone]:(o[a.time_zone] || 0) + 1}), {});
  assert.deepEqual(zones, {'America/New_York':3, 'America/Chicago':3, 'America/Denver':3, 'America/Los_Angeles':3});
  assert.ok(index.accounts.every(a => a.counts.policies >= 6 && a.counts.policies <= 14));
  const t = index.totals;
  assert.deepEqual([t.policies, t.claims, t.disruptions], [120, 50, 30]);
  assert.ok(index.accounts.every(a => a.counts.known_events === 10));
});

test('dataset: every policy status and every claim status and outcome is present', () => {
  const t = index.totals;
  assert.deepEqual(Object.keys(t.policy_status).sort(), ['active', 'cancelled_free_look']);
  assert.deepEqual(Object.keys(t.phase).sort(), ['before_departure', 'ended', 'on_trip']);
  assert.deepEqual(Object.keys(t.claim_status).sort(), ['appeal_decided', 'appealed', 'closed_incomplete', 'decided', 'draft', 'info_requested',
    'submitted', 'under_review', 'withdrawn']);
  assert.deepEqual(Object.keys(t.decision_outcome).sort(), ['approved', 'denied', 'partially_approved']);
  assert.deepEqual(Object.keys(t.appeal_outcome).sort(), ['affirmed', 'revised']);
});

test('dataset: records cover every month of 2025 and 2026 on at least 300 distinct local dates', () => {
  assert.ok(coverage.distinct_dates >= 300, coverage.distinct_dates + ' distinct dates');
  assert.deepEqual(coverage.months_without_records, []);
  assert.equal(coverage.months.length, 24);
  assert.ok(coverage.months.every(m => m.counts.all > 0 && m.source === 'synthetic'));
  assert.ok(coverage.accounts.every(a => a.first_date >= '2025-01-01' && a.last_date <= '2026-12-31'));
  assert.match(coverage.provenance, /synthetic, because real claim files are private/);
});

test('dataset: every seed obeys the rules at its clock, and its binding and clock match the index', () => {
  for (const entry of index.accounts) {
    const seed = read(entry.name, 'seed.json'), binding = read(entry.name, 'binding.json'), clock = read(entry.name, 'clock.json').initial_time;
    assert.ok(seedValid(seed), entry.name + ': seed schema');
    plugin.validateSeed({app_id:'tripmend', binding, virtual_now:clock}, seed);
    assert.deepEqual([seed.account_id, seed.account.time_zone, clock, binding.objects.tripmend], [entry.account_id, entry.time_zone, entry.clock, plugin.objects(seed)]);
    assert.ok(seed.account.payment_card.masked_number.startsWith('9'));
  }
});

test('dataset: each seed keeps at most 40 files and 600 KiB, and every kept file matches its catalog and its document', () => {
  for (const entry of index.accounts) {
    const seed = read(entry.name, 'seed.json'), catalog = read(entry.name, 'assets.catalog.json');
    const documents = [...seed.policies, ...seed.claims].flatMap(x => x.documents), kept = documents.filter(d => d.asset_id !== null);
    let bytes = 0;
    assert.ok(catalog.assets.length <= 40 && kept.length === catalog.assets.length);
    for (const asset of catalog.assets) {
      const body = fs.readFileSync(path.join(app, asset.storage.path)), doc = kept.find(d => d.asset_id === asset.asset_id);
      bytes += body.length;
      assert.ok(descriptorValid(asset), asset.asset_id);
      assert.deepEqual([asset.integrity.sha256, asset.integrity.bytes, doc.sha256, doc.size, doc.mime_type], [docs.sha256(body), body.length, docs.sha256(body), body.length, asset.mime_type]);
      // Every address printed in a document is on .example.
      for (const address of body.toString('latin1').match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || []) assert.match(address, /\.example$/);
    }
    assert.ok(bytes <= 600 * 1024 && bytes === entry.counts.asset_bytes);
    assert.ok(documents.some(d => d.asset_id === null), entry.name + ' keeps older documents as metadata only');
  }
});
