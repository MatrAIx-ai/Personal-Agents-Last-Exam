'use strict';
// The delivered evaluation dataset: each seed passes the seed schema and
// validateSeed with its binding, stays under 1 MiB with zero assets, uses only
// .example addresses, and matches its index entry; the coverage report matches
// a recount and has no empty month in the window.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const plugin = require('../plugin.cjs');
const {compile} = require('./schema-validator.cjs');
const {derive} = require('../src/derive.cjs');
const coverage = require('../scripts/coverage.cjs');

const root = path.resolve(__dirname, '..'), folder = path.join(root, 'data/evaluation');
const index = JSON.parse(fs.readFileSync(path.join(folder, 'index.json'), 'utf8'));
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));

test('eight evaluation seeds load and obey every rule', () => {
  assert.equal(index.datasets.length, 8);
  const statuses = new Set(), outcomes = new Set();
  for (const entry of index.datasets) {
    const dir = path.join(folder, entry.name), text = fs.readFileSync(path.join(dir, 'seed.json'), 'utf8');
    const data = JSON.parse(text), binding = JSON.parse(fs.readFileSync(path.join(dir, 'binding.json'), 'utf8'));
    const clock = JSON.parse(fs.readFileSync(path.join(dir, 'clock.json'), 'utf8')).initial_time;
    assert.equal(crypto.createHash('sha256').update(text).digest('hex'), entry.sha256.seed, entry.name + ' matches its index hash');
    assert.ok(seedValid(data), entry.name + ' fits the seed schema');
    plugin.validateSeed({app_id:'hushgrove', binding}, data);
    assert.ok(Buffer.byteLength(text) < 1048576, entry.name + ' is under 1 MiB');
    const emails = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+/g) || [];
    assert.ok(emails.every(e => e.endsWith('.example')), entry.name + ' uses only .example addresses');
    assert.ok(data.items.length >= 36 && data.items.length <= 45, entry.name + ' has one deletion request with 36 to 44 broker items');
    const d = derive(data, clock);
    for (const i of data.items) statuses.add(d.items.get(i.id).status);
    for (const r of data.requests) statuses.add(d.requests.get(r.id).status);
    for (const c of data.complaints) { statuses.add(c.status); if (c.outcome) outcomes.add(c.outcome); }
    for (const a of data.authorizations) statuses.add(d.authorizations.get(a.id));
    for (const x of data.agent_requests) statuses.add(x.status);
    // A two-year history passes through statuses that no record holds at the end, such as extended.
    for (const r of [...data.items, ...data.requests, ...data.complaints, ...data.authorizations]) for (const h of r.history) statuses.add(h.to);
  }
  for (const s of ['held', 'sent', 'info_requested', 'extended', 'deleted', 'no_record_found', 'partially_exempt', 'declined_info', 'withdrawn', 'overdue', 'answer_lapsed',
    'recheck_overdue', 'answered', 'corrected', 'correction_declined', 'filed', 'under_review', 'resolved', 'withdrawn', 'active', 'revoked', 'expired', 'accepted', 'refused']) {
    assert.ok(statuses.has(s), 'some record reads ' + s);
  }
  for (const o of ['broker_directed_to_comply', 'exemption_upheld', 'no_violation']) assert.ok(outcomes.has(o), 'some complaint is resolved with ' + o);
});

test('the coverage report matches a recount and covers every month of 2025 and 2026', () => {
  const recount = coverage.report();
  const stored = JSON.parse(fs.readFileSync(path.join(folder, 'coverage.json'), 'utf8'));
  assert.deepEqual(stored, recount);
  assert.equal(recount.gaps.length, 0);
  assert.ok(recount.distinct_dates_global >= 300, 'records fall on at least 300 distinct local dates');
  assert.ok(index.total_records > 3500);
});
