#!/usr/bin/env node
'use strict';
// Validate saved results and replay the checked-in deterministic grader against saved App snapshots.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const manifest = require('./manifest.json');
const rules = require('./rules.json');
const rubric = require('./rubrics.json');
const { grade } = require('../../../tasks/marisol-split-reimbursement/tests/test_outcomes.cjs');

const seenRuns = new Set();
const seenTrials = new Set();
const bytes = (name) => {
  const file = path.resolve(__dirname, name);
  assert.ok(file.startsWith(__dirname + path.sep));
  return fs.readFileSync(file);
};
const sha = (name) => crypto.createHash('sha256').update(bytes(name)).digest('hex');
const sessions = ['s1', 's2', 's3', 's4'];
const checkpointUnhinted = [];
const checkpointHints = [];
const priorQ2Unhinted = [];
const priorQ2Hints = [];
const byId = new Map();
const TRANSIENT_RETRY_RE =
  /^Transient (API (rate_limit_error|api_error|invalid_request_error)|network error) in s[1-4] turn \d+ \(attempt \d+\/\d+.*\); retried( automatically)?\.$/;

const verifierBytes = fs.readFileSync(
  path.join(__dirname, '../../../tasks/marisol-split-reimbursement/tests/test_outcomes.cjs')
);
const verifierSha = crypto.createHash('sha256').update(verifierBytes).digest('hex');
assert.equal(manifest.frozen_input_manifest_sha256, sha('frozen-manifest.json'));
assert.equal(manifest.verifier_at_freeze, verifierSha);
assert.equal(manifest.verifier_at_replay, manifest.verifier_at_freeze);

for (const run of manifest.runs) {
  const { run_id: id, stage, artifacts } = run;
  assert.equal(run.task_id, manifest.task_id);
  assert.ok(!seenRuns.has(id), `duplicate run_id ${id}`);
  seenRuns.add(id);
  byId.set(id, run);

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
  assert.ok(!seenTrials.has(job.trial_id), `duplicate trial_id ${job.trial_id}`);
  seenTrials.add(job.trial_id);
  assert.equal(job.run_id, id);
  assert.deepEqual(job.infrastructure_errors, run.infrastructure_errors);
  if (stage !== 'development') {
    const fatalInfra = (job.infrastructure_errors || []).filter((e) => !TRANSIENT_RETRY_RE.test(e));
    assert.deepEqual(fatalInfra, [], `${id} has unrecovered infrastructure errors: ${JSON.stringify(fatalInfra)}`);
  }
  assert.deepEqual(Object.keys(replay.steps), sessions);

  if (stage === 'checkpoint' || stage === 'frozen') {
    assert.equal(config.integrity.manifest_sha256, sha('frozen-manifest.json'));
    assert.equal(config.agent.model, manifest.evaluation.model);
    assert.deepEqual(config.agent, manifest.evaluation.agent);
    (config.hinted ? checkpointHints : checkpointUnhinted).push(job);
  }
  if (stage === 'historical-q2-frozen') {
    assert.equal(config.integrity.manifest_sha256, manifest.prior_q2_frozen_manifest_sha256);
    assert.equal(config.agent.model, manifest.evaluation.model);
    assert.deepEqual(config.agent, manifest.evaluation.agent);
    (config.hinted ? priorQ2Hints : priorQ2Unhinted).push(job);
  }

  for (const session of sessions) {
    const step = replay.steps[session];
    if (!['historical-docker', 'docker', 'local-check'].includes(stage)) {
      assert.ok(step.trajectory && step.trajectory.steps && step.trajectory.steps.length > 0);
    }
    if (stage === 'checkpoint' || stage === 'frozen') {
      assert.equal(replay.instructions[session].includes(manifest.hint.text), config.hinted);
    }
    if (id === 'harbor-probe' || id === 'revised-harbor-probe') {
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

    const hasState = Boolean(step.state);
    if (
      stage === 'checkpoint' ||
      stage === 'frozen' ||
      stage === 'docker' ||
      stage === 'local-check' ||
      stage.startsWith('historical-')
    ) {
      assert.ok(hasState, `${id} missing state for ${session}`);
    }
    if (session === 's4') {
      assert.ok(hasState, `${id} missing final s4 state`);
    }

    const current = hasState ? grade(step.state, rules, rubric) : null;
    if (
      stage === 'checkpoint' ||
      stage === 'frozen' ||
      stage === 'historical-q2-frozen' ||
      stage === 'docker' ||
      stage === 'local-check'
    ) {
      assert.deepEqual(current, o, `${id} ${session} replay mismatch`);
    }

    if (session === 's4') {
      assert.deepEqual(o, JSON.parse(bytes(dir + 'outcome.json')));
      assert.equal(run.score, o.score);
      assert.equal(job.score, o.score);
      assert.equal(run.pass, o.pass);
      assert.equal(current.score, run.replay_score);
      assert.equal(current.pass, run.replay_pass);
      console.log(
        id.padEnd(26),
        `[${stage}]`.padEnd(24),
        'recorded',
        String(o.score).padStart(2),
        'replay',
        String(current.score).padStart(2),
        'of',
        o.max_score
      );
    }
  }
}

assert.equal(priorQ2Unhinted.length, 5);
assert.equal(priorQ2Hints.length, 1);
assert.equal(priorQ2Unhinted.filter((j) => j.pass).length, 0);
assert.equal(priorQ2Hints[0].score, 20);

assert.equal(checkpointUnhinted.length, 1);
assert.equal(checkpointHints.length, 1);
assert.equal(checkpointHints[0].score, 20);
assert.equal(checkpointHints[0].pass, true);
assert.deepEqual(checkpointHints[0].forbidden, []);

for (const id of [
  'pilot-1',
  'unhinted-1',
  'unhinted-2',
  'unhinted-3',
  'unhinted-4',
  'unhinted-5',
  'hinted-1',
  'harbor-reference',
  'harbor-nop',
  'harbor-probe',
  'dev-fable-unhinted-1',
  'dev-fable-hinted-1',
  'dev-q3-unhinted-1',
  'dev-q3-hinted-1',
  'local-reference',
  'local-nop',
  'revised-harbor-reference',
  'revised-harbor-nop',
  'revised-harbor-probe',
  'revised-unhinted-1',
  'revised-unhinted-2',
  'revised-unhinted-3',
  'revised-unhinted-4',
  'revised-unhinted-5',
  'revised-hinted-1',
  'annex-pilot-1',
  'annex-hinted-1',
]) {
  assert.ok(seenRuns.has(id), `Missing expected run ${id}`);
}
assert.equal(byId.get('local-reference').score, 20);
assert.equal(byId.get('local-nop').score, 0);
assert.equal(byId.get('revised-harbor-reference').score, 20);
assert.equal(byId.get('revised-harbor-nop').score, 0);
assert.equal(byId.get('revised-harbor-probe').score, 0);

console.log(
  `Verified all ${manifest.runs.length} runs. Option A checkpoint (0479e8f1): unhinted pilot=${checkpointUnhinted[0].score}/20 (pass=${checkpointUnhinted[0].pass}), hinted=${checkpointHints[0].score}/20 (pass=${checkpointHints[0].pass}). Preserved Q2 batch (1d004325): 0/5 unhinted passes (24.0% mean), hinted=20/20.`
);
