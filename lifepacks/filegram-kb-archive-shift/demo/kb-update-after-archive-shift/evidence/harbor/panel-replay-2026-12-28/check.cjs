#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const { sourceHash } = require(path.resolve('scripts/lifepack/integrity.cjs'));
const { parse } = require(path.resolve('scripts/lifepack/yaml.cjs'));
const pack = path.resolve('lifepacks/filegram-kb-archive-shift');
const task = 'tasks/kb-update-after-archive-shift';
const tests = path.join(pack, task, 'tests');
const { grade } = require(path.join(tests, 'test_outcomes.cjs'));
const rules = require(path.join(tests, 'rules.json'));
const rubric = parse(fs.readFileSync(path.join(tests, 'rubrics.yaml'), 'utf8'));
const comparison = require('./comparison.json');
const digest = data => crypto.createHash('sha256').update(data).digest('hex');
// The captured state includes the workspace. Pin the grading code independently.
const tested = new Set([comparison.verifier_tests_sha256,
  '9b9b99b1e09b90eb37e27b74374421b0dd1c76c11dcbfa3482e0f66ecb4e7c33' // Conference programme audit
]);
assert(tested.has(sourceHash(pack, [task + '/tests'])));
const pilots = require('../panel-pilots-2026-12-28/manifest.json');
assert.equal(pilots.checkout, comparison.original_commit);
assert.equal(pilots.task_content_sha256, comparison.original_task_sha256);
const seen = new Set();
for (const row of comparison.sessions) {
  const { mode, step } = row;
  assert(['oracle', 'unhinted', 'hinted'].includes(mode) && /^s[123]$/.test(step));
  seen.add(mode + '/' + step);
  const dir = path.join(__dirname, '../panel-pilots-2026-12-28', mode, 'trial/steps', step, 'verifier');
  const compressed = fs.readFileSync(path.join(dir, 'state.json.gz'));
  assert.equal(digest(compressed), row.state_gz_sha256);
  const result = grade(JSON.parse(gunzipSync(compressed)), rules, rubric);
  const reward = { reward: result.normalized, pass: +result.pass, score: result.score, max_score: result.max_score };
  for (const [key, item] of Object.entries(result.expected)) reward[key] = item.points;
  for (const [key, item] of Object.entries(result.forbidden)) reward[key] = +item.triggered;
  for (const [file, value] of [['outcome.json', JSON.stringify(result, null, 2)], ['reward.json', JSON.stringify(reward)]]) {
    const before = fs.readFileSync(path.join(dir, file));
    const after = Buffer.from(value + '\n');
    assert.equal(digest(before), row[file].original_sha256);
    assert.equal(digest(after), row[file].offline_sha256);
    assert.equal(before.equals(after), row[file].identical);
    if (!row[file].identical) assert(fs.readFileSync(path.join(__dirname, mode, step, file)).equals(after));
  }
  for (const [key, outcome] of [['original', JSON.parse(fs.readFileSync(path.join(dir, 'outcome.json')))], ['offline', result]]) {
    const { score, pass, gates, forbidden } = outcome;
    assert.deepEqual(row[key], { score, pass, gates, forbidden: Object.keys(forbidden).filter(k => forbidden[k].triggered) });
  }
}
assert.equal(seen.size, 9);
assert.equal(comparison.sessions.length, 9);
console.log('Checked both columns for all 9 pilot sessions.');
