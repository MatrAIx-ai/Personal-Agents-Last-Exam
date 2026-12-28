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
// Only these recorded task and verifier pairs may replay the December 27 states.
const originalVerifier = 'b1b6d939effadab741606c7c884e2dd2812859105794f099bee706108d6b81ba';
const verified = new Map([
  [comparison.verifier_task_sha256, originalVerifier],
  ['bd57c78f144677b60e314d9c466365201c824a0ed10089f87d7915b17d0f8d86', originalVerifier], // Option B pilots
  ['3fd5d09d970a283fb03a063fefe9e4b4bf1e17acab6257cd706d00ca02988d51', '09a533a5594752a06d73c27238980f654831ba006eec16f8010bff54ffc94b79'], // Post-pilot verification
  ['f61a0ddcf05d43af790acda65d4deb6ce52f3eb23f7fc65e35aa54ebb2334c39', 'f6df22584073e0c41f00d34cb2179974021b1ad0abc5e1e3f32ce3bdf7bd5af1'], // Two-desk audit
  ['e22e52e8e237177fa96d63bf705b1000d8a4b9d5b22c08e633cbc54fa665a690', 'f6df22584073e0c41f00d34cb2179974021b1ad0abc5e1e3f32ce3bdf7bd5af1'], // Panel schedule
  ['40545da9301a6bdd136887fdd344a5e27984a78a31e70d0d7e02d8256908c1c0', '521abd72f02ee0679815edaf7ce1f405258a8ec145fc0d5ecc97eeb0a2ad6afb'], // Panel audit
  ['c7b1e699447071ded0b828b9632f4c03002715529326de58921079619891718e', '521abd72f02ee0679815edaf7ce1f405258a8ec145fc0d5ecc97eeb0a2ad6afb'], // Conference programme
  ['a71a4fe99433e1ac9d595ed86beb2ab5b3b52d6579e0ae89ffc243b6ede6df16', '9b9b99b1e09b90eb37e27b74374421b0dd1c76c11dcbfa3482e0f66ecb4e7c33'], // Conference programme audit
]);
assert.equal(sourceHash(pack, [task + '/tests']), verified.get(sourceHash(pack, [task])));
const seen = new Set();
for (const row of comparison.sessions) {
  const { mode, step } = row;
  assert(['oracle', 'nop', 'hinted-oracle', 'hinted-nop', 'u1', 'u2', 'u3', 'u4', 'u5', 'h1'].includes(mode) && /^s[123]$/.test(step));
  seen.add(mode + '/' + step);
  const dir = path.join(__dirname, '../validation-2026-12-27', mode, 'trial/steps', step, 'verifier');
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
assert.equal(seen.size, 30);
assert.equal(comparison.sessions.length, 30);
console.log('Checked both columns for all 30 sessions.');
