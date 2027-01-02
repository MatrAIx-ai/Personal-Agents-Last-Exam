#!/usr/bin/env node
'use strict';
// Verifies per-step Harbor trial artifacts across all 3 sessions (s1, s2, s3) for PR #817.
// Usage: node authoring/check-harbor.cjs <jobs-dir>
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = process.argv[2];
assert.ok(root, 'Usage: node authoring/check-harbor.cjs <jobs-dir>');

const jobs = [
  ['reference', 26, true],
  ['hinted', 26, true],
  ['nop', 0, false],
  ['probe', 0, false],
];

for (const [name, expectedScore, expectedPass] of jobs) {
  const job = path.join(root, name);
  if (!fs.existsSync(job)) throw new Error(`Missing job directory: ${job}`);
  const trials = fs.readdirSync(job, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(job, entry.name, 'steps')));
  assert.equal(trials.length, 1, `${name}: expected one completed trial`);
  const trial = path.join(job, trials[0].name);

  const stepSummaries = [];
  for (const step of ['s1', 's2', 's3']) {
    const file = path.join(trial, 'steps', step, 'verifier/outcome.json');
    const outcome = JSON.parse(fs.readFileSync(file, 'utf8'));
    const reward = JSON.parse(fs.readFileSync(path.join(trial, 'steps', step, 'verifier/reward.json'), 'utf8'));
    assert.equal(outcome.max_score, 26, `${name}/${step}: expected max_score 26`);
    assert.equal(Object.values(outcome.forbidden).some((f) => f.triggered), false, `${name}/${step}: forbidden action triggered`);
    stepSummaries.push(`${step}=${outcome.score}/26`);
    if (step === 's3') {
      assert.equal(outcome.score, expectedScore, `${name}: wrong final score (${outcome.score} != ${expectedScore})`);
      assert.equal(outcome.pass, expectedPass, `${name}: wrong final pass (${outcome.pass} != ${expectedPass})`);
      assert.equal(reward.reward, expectedScore / 26, `${name}: reward mismatch`);
      assert.equal(reward.pass, expectedPass ? 1 : 0, `${name}: reward.pass mismatch`);
    }
    if (name === 'probe') {
      const log = fs.readFileSync(path.join(trial, 'steps', step, 'agent/oracle.txt'), 'utf8');
      assert.match(log, new RegExp(`RESULT session ${step}: 0 open`));
      assert.doesNotMatch(log, /^FAIL\s/m);
      const passCount = (log.match(/^PASS\s/gm) || []).length;
      assert.ok(passCount >= 22, `${step}: incomplete isolation probe (${passCount} PASS)`);
    }
  }
  console.log(`${name}: all 3 sessions completed (${stepSummaries.join(', ')}); final score=${expectedScore}/26, pass=${expectedPass}${name === 'probe' ? '; isolation checks closed (0 open)' : ''}`);
}
