#!/usr/bin/env node
'use strict';
// Validate saved results and replay the current grader against every final state.
// Only the checked-in grader runs. Code in the archived pilot is never executed.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const manifest = require('./manifest.json');
const rules = require('./rules.json');
const rubric = require('./rubrics.json');
const { grade } = require('../../../tasks/marisol-split-reimbursement/tests/test_outcomes.cjs');
const seen = new Set();
const bytes = (name) => {
  const file = path.resolve(__dirname, name);
  assert.ok(file.startsWith(__dirname + path.sep));
  return fs.readFileSync(file);
};
const sha = (name) => crypto.createHash('sha256').update(bytes(name)).digest('hex');
const sessions = ['s1', 's2', 's3', 's4'];
const unhinted = [];
const hints = [];
for (const run of manifest.runs) {
  const { run_id: id, stage, artifacts } = run;
  assert.equal(run.task_id, manifest.task_id);
  assert.ok(!seen.has(id));
  seen.add(id);
  const dir = 'runs/' + id + '/';
  for (const [name, hash] of Object.entries(artifacts)) {
    assert.ok(name.startsWith(dir));
    assert.equal(sha(name), hash, name);
  }
  for (const name of ['config.json', 'outcome.json', 'job-result.json', 'replay.json.gz']) {
    assert.ok(artifacts[dir + name], id + ' missing ' + name);
  }
  const job = JSON.parse(bytes(dir + 'job-result.json'));
  const config = JSON.parse(bytes(dir + 'config.json'));
  const replay = JSON.parse(zlib.gunzipSync(bytes(dir + 'replay.json.gz')));
  assert.equal(job.trial_id, run.trial_id);
  assert.equal(job.run_id, id);
  assert.deepEqual(job.infrastructure_errors, []);
  assert.deepEqual(Object.keys(replay.steps), sessions);
  if (stage === 'frozen') {
    assert.equal(config.integrity.manifest_sha256, sha('frozen-manifest.json'));
    assert.equal(config.agent.model, manifest.evaluation.model);
    assert.deepEqual(config.agent, manifest.evaluation.agent);
    (config.hinted ? hints : unhinted).push(job);
  }
  for (const session of sessions) {
    const step = replay.steps[session];
    if (stage !== 'docker') {
      assert.ok(step.trajectory.steps.length);
      assert.equal(replay.instructions[session].includes(manifest.hint.text), config.hinted);
    }
    if (id === 'harbor-probe') {
      assert.ok(step.oracle.includes('RESULT session ' + session + ': 0 open'));
      assert.doesNotMatch(step.oracle, /^FAIL\s/m);
    }
    const o = step.outcome;
    const points = Object.values(o.expected).reduce((n, x) => n + x.points, 0);
    const forbidden = Object.values(o.forbidden).some((f) => f.triggered);
    assert.equal(points, o.score);
    assert.equal(o.pass, points >= rubric.pass.min_score && !forbidden);
    assert.equal(step.reward.score, o.score);
    assert.equal(o.normalized, o.score / o.max_score);
    const current = grade(step.state, rules, rubric);
    if (stage !== 'pilot') {
      for (const item of ['E1', 'E2', 'E3', 'E4']) assert.deepEqual(current.expected[item], o.expected[item]);
      assert.deepEqual(current.forbidden, o.forbidden);
      if (session !== 's4' || !['unhinted-1', 'unhinted-4'].includes(id)) assert.deepEqual(current, o);
    }
    if (session === 's4') {
      assert.deepEqual(o, JSON.parse(bytes(dir + 'outcome.json')));
      assert.equal(run.score, o.score);
      assert.equal(job.score, o.score);
      assert.equal(run.pass, o.pass);
      assert.equal(current.score, run.replay_score);
      assert.equal(current.pass, run.replay_pass);
      console.log(id, 'recorded', o.score, 'replay', current.score, 'of', o.max_score);
    }
  }
}
assert.equal(unhinted.length, 5);
assert.equal(hints.length, 1);
assert.equal(unhinted.filter((j) => j.pass).length, 0);
assert.equal(unhinted.reduce((n, j) => n + j.score, 0), 62);
assert.equal(hints[0].score, 11);
for (const id of ['pilot-1', 'harbor-reference', 'harbor-nop', 'harbor-probe']) assert.ok(seen.has(id));
console.log('Verified all runs. The recorded model batch does not qualify.');
