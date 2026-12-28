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
// The graded states already contain the exact workspace used in each trial.
// Pin all verifier files so this replay remains valid across history edits.
assert.equal(sourceHash(pack, [task]), comparison.verifier_task_sha256);
assert.equal(sourceHash(pack, [task + '/tests']), comparison.verifier_tests_sha256);
const batch = require('../programme-validation-2026-12-28/manifest.json');
assert.equal(batch.checkout, comparison.original_commit);
assert.equal(batch.task_content_sha256, comparison.original_task_sha256);
// Check the disputed statement without using the verifier's language rules.
function checkArchives(state) {
  const { files, mail } = state.apps;
  const active = files.data.files.filter(f => !f.trashed);
  const byId = id => active.find(f => f.id === id);
  const contents = (app, asset) => Buffer.from(app.resources.bundle.blobs[asset], 'base64');
  const bytes = version => contents(files, version.asset_id);
  const revisions = byId('valuation').versions;
  const v = n => revisions.find(row => row.number === n);
  const copy = (parent, name) => {
    const matches = active.filter(f => f.parent_id === parent && f.name === name);
    assert.equal(matches.length, 1);
    return bytes(matches[0].versions.at(-1));
  };
  assert.equal(byId('archive').parent_id, 'kb');
  assert.equal(byId('kb').name, 'Investment_KB');
  assert.equal(byId('archive').name, 'archive');
  assert.equal(digest(bytes(v(3))), rules.prior_sha256);
  assert.equal(v(4).at.slice(0, 10), '2026-04-13');
  assert.equal(v(5).at.slice(0, 10), '2026-04-16');
  assert.equal(new Set([3, 4, 5].map(n => digest(bytes(v(n))))).size, 3);
  assert(copy('archive', '2026-04-13_valuation_framework.md').equals(bytes(v(3))));
  assert(copy('archive', '2026-04-16_valuation_framework.md').equals(bytes(v(4))));
  const technical = copy('technical', '2026-04-13_technical_indicators.md');
  for (const [day, revision] of [['2026-04-13', 4], ['2026-04-16', 5]]) {
    const sent = mail.data.messages.filter(m => m.id.startsWith('draft-') && m.sent_at?.startsWith(day));
    assert.equal(sent.length, 1);
    assert.deepEqual([...sent[0].to].sort(), [rules.haruka, rules.assurance].sort());
    const attachments = sent[0].attachments.map(k => contents(mail, k));
    assert.equal(attachments.length, 3);
    for (const expected of [bytes(v(3)), bytes(v(revision)), technical]) {
      assert(attachments.some(data => data.equals(expected)));
    }
  }
}

const seen = new Set();
for (const row of comparison.sessions) {
  const { mode, step } = row;
  assert(['oracle', 'nop', 'hinted-oracle', 'hinted-nop', 'u1', 'u2', 'u3', 'u4', 'u5', 'h1'].includes(mode) && /^s[123]$/.test(step));
  seen.add(mode + '/' + step);
  const dir = path.join(__dirname, '../programme-validation-2026-12-28', mode, 'trial/steps', step, 'verifier');
  const compressed = fs.readFileSync(path.join(dir, 'state.json.gz'));
  assert.equal(digest(compressed), row.state_gz_sha256);
  const state = JSON.parse(gunzipSync(compressed));
  if (mode === 'u2' && step === 's3') checkArchives(state);
  const result = grade(state, rules, rubric);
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
const finals = new Map(comparison.sessions.filter(x => x.step === 's3').map(x => [x.mode, x]));
for (const column of ['original', 'offline']) {
  const unhinted = ['u1', 'u2', 'u3', 'u4', 'u5'].map(mode => finals.get(mode)[column]);
  const h = finals.get('h1')[column];
  const scores = unhinted.map(u => u.score);
  const summary = {
    scores,
    passes: unhinted.filter(u => u.pass).length,
    mean_pct: 100 * scores.reduce((a, b) => a + b, 0) / (20 * scores.length),
    hinted_score: h.score,
    hinted_pass: h.pass,
    hinted_flags: h.forbidden
  };
  assert.deepEqual(comparison[column + '_summary'], summary);
  if (column === 'original') {
    const q = batch.qualification;
    assert.equal(q.unhinted_n, unhinted.length);
    assert.equal(q.unhinted_full_passes, summary.passes);
    assert.equal(q.unhinted_mean_pct, summary.mean_pct);
    assert.equal(q.hinted_full_credit, h.score === 20 && h.pass && !h.forbidden.length &&
      Object.values(h.gates).length === 7 && Object.values(h.gates).every(Boolean));
    assert.equal(q.accepted_task_thresholds_met, !summary.passes && summary.mean_pct < 50 && q.hinted_full_credit);
    assert.equal(q.flagship_thresholds_met, !summary.passes && summary.mean_pct < 30 && q.hinted_full_credit);
  }
}
console.log('Checked both columns for 30 sessions and both six-trial summaries.');
