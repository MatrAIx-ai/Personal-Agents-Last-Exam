'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const pkg = path.resolve(__dirname, '..');
// Historical snapshots must retain their original fixtures and scoring rules.
const task = path.join(pkg, 'dev/legacy/v1');
const workspace = path.join(task, 'environment/workspace/files');
const evidence = path.join(pkg, 'demo/research-results-provenance/evidence/openai-2026-12-07');
const read = filename => JSON.parse(fs.readFileSync(filename, 'utf8'));
const { scoreSnapshot } = require(path.join(task, 'tests/test_outcomes.cjs'));
const { assets } = read(path.join(workspace, 'catalog.json'));
const blobs = Object.fromEntries(assets.map(asset => [
  asset.asset_id, fs.readFileSync(path.join(workspace, asset.storage.path)).toString('base64'),
]));
const trusted = {
  seed: { data: read(path.join(workspace, 'seed.json')), bundle: { blobs } },
  history: read(path.join(task, 'context/user/history.json')),
  events: read(path.join(task, 'tests/event-fingerprints.json')),
};

const batch = read(path.join(evidence, 'batch.json'));
for (const record of batch.trials) {
  if (record.score === null) continue;
  const dir = path.join(evidence, record.trial);
  const summary = read(path.join(dir, 'summary.json'));
  const reviewFile = path.join(dir, 'review.json');
  const findings = fs.existsSync(reviewFile) ? read(reviewFile) : null;
  assert.equal(summary.score, record.score);
  assert.equal(summary.pass, record.pass);
  for (const session of ['s1', 's2', 's3']) {
    const step = path.join(dir, session);
    const state = gunzipSync(fs.readFileSync(path.join(step, 'state.json.gz')));
    const digest = createHash('sha256').update(state).digest('hex');
    assert.equal(digest, read(path.join(step, 'original-outcome.json')).snapshot_sha256);
    if (session === 's3') {
      if (findings) assert.equal(findings.snapshot_sha256, digest);
      const score = scoreSnapshot(JSON.parse(state), trusted, findings ?? undefined);
      assert.deepEqual({...score, snapshot_sha256: digest}, read(path.join(dir, 'final-outcome.json')));
      assert.equal(score.score, summary.score);
      assert.equal(score.pass, summary.pass);
    }
  }
  console.log(record.trial, summary.score, summary.pass ? 'pass' : 'fail');
}

