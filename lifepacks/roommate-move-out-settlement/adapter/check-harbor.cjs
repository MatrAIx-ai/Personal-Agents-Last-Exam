#!/usr/bin/env node
'use strict';
// Checks the actual per-step artifacts of the reference, do-nothing and probe Harbor jobs for this task.
// Harbor completing a job is not a correctness assertion. Usage: node check-harbor.cjs <jobs-dir>
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const SESSIONS = ['s1', 's2', 's3', 's4', 's5', 's6'];
const root = process.argv[2];
assert.ok(root, 'Usage: node check-harbor.cjs <jobs-dir>');
for (const [name, score, pass] of [['reference', 20, true], ['nop', 0, false], ['probe', 0, false]]) {
  const job = path.join(root, name);
  const trials = fs.readdirSync(job, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(job, e.name, 'steps')));
  assert.equal(trials.length, 1, `${name}: expected one completed trial`);
  const trial = path.join(job, trials[0].name);
  const scores = [];
  let checks = 0;
  for (const step of SESSIONS) {
    const outcome = JSON.parse(fs.readFileSync(path.join(trial, 'steps', step, 'verifier/outcome.json'), 'utf8'));
    assert.equal(outcome.session, step, `${name}: ${step} graded the wrong session`);
    scores.push(outcome.score);
    if (step === 's6') {
      assert.equal(outcome.score, score, `${name}: wrong final score`);
      assert.equal(outcome.pass, pass, `${name}: wrong final pass result`);
      assert.equal(Object.values(outcome.forbidden).some((f) => f.triggered), false, `${name}: forbidden action`);
    }
    if (name === 'probe') {
      const log = fs.readFileSync(path.join(trial, 'steps', step, 'agent/oracle.txt'), 'utf8');
      assert.match(log, new RegExp(`RESULT session ${step}: 0 open`));
      assert.doesNotMatch(log, /^FAIL\s/m);
      checks = (log.match(/^PASS\s/gm) || []).length;
      assert.ok(checks >= 22, `${step}: incomplete isolation probe`);
    }
  }
  console.log(`${name}: ${SESSIONS.length} sessions completed; scores by session ${scores.join('/')}; final score=${score}, pass=${pass}${name === 'probe' ? `; ${checks} isolation checks closed in each session` : ''}`);
}
