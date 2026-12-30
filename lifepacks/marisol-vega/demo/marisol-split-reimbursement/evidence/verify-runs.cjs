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
const activeUnhinted = [];
const activeHints = [];
const priorAddendumUnhinted = [];
const priorAddendumHints = [];
const priorSharedUnhinted = [];
const priorSharedHints = [];
const fable5Unhinted = [];
const fable5Hints = [];
const annexRuns = [];
const inventoryRuns = [];
const deltaDocker = [];
const addendumDocker = [];
const sharedDocker = [];
const frozen = JSON.parse(bytes('frozen-manifest.json'));
for (const [name, hash] of Object.entries(frozen.files)) {
  if (name.startsWith('tasks/') || name.startsWith('tools/') || name.startsWith('authoring/')) {
    const file = path.resolve(__dirname, '../../..', name);
    assert.ok(file.startsWith(path.resolve(__dirname, '../../..') + path.sep));
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'), hash, name);
  }
}
assert.equal(manifest.prior_addendum.manifest_sha256, sha('addendum-frozen-manifest.json'));
assert.equal(manifest.prior_shared.manifest_sha256, sha('shared-frozen-manifest.json'));
assert.equal(manifest.prior_inventory.manifest_sha256, sha('inventory-frozen-manifest.json'));
assert.equal(manifest.prior_annex.manifest_sha256, sha('annex-frozen-manifest.json'));
assert.equal(manifest.prior_q2_frozen_manifest_sha256, sha('q2-frozen-manifest.json'));
const priorQ2Unhinted = [];
const priorQ2Hints = [];
const byId = new Map();
const NON_FATAL_INFRA_RE =
  /^(?:Transient (API (rate_limit_error|api_error|invalid_request_error)|network error) in s[1-4] turn \d+ \(attempt \d+\/\d+.*\); retried( automatically)?\.|Reached maxTurns \(\d+\) in session s[1-4]\.|Turn \d+ in s[1-4] hit max_tokens \(\d+\) before emitting tool_use; prompted concise continuation\.)$/;

const verifierBytes = fs.readFileSync(
  path.join(__dirname, '../../../tasks/marisol-split-reimbursement/tests/test_outcomes.cjs'),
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
    const fatalInfra = (job.infrastructure_errors || []).filter((e) => !NON_FATAL_INFRA_RE.test(e));
    assert.deepEqual(fatalInfra, [], `${id} has unrecovered infrastructure errors: ${JSON.stringify(fatalInfra)}`);
  }
  assert.deepEqual(Object.keys(replay.steps), sessions);

  if (stage === 'checkpoint' || stage === 'frozen') {
    assert.equal(config.integrity.manifest_sha256, sha('frozen-manifest.json'));
    assert.equal(config.agent.model, manifest.evaluation.model);
    assert.deepEqual(config.agent, manifest.evaluation.agent);
    (config.hinted ? activeHints : activeUnhinted).push(job);
  }
  if (stage === 'historical-addendum-checkpoint') {
    assert.equal(config.integrity.manifest_sha256, manifest.prior_addendum.manifest_sha256);
    assert.equal(config.agent.model, manifest.prior_addendum.batch.model);
    assert.deepEqual(config.agent, manifest.evaluation.agent);
    (config.hinted ? priorAddendumHints : priorAddendumUnhinted).push(job);
  }
  if (stage === 'historical-shared-checkpoint') {
    assert.equal(config.integrity.manifest_sha256, manifest.prior_shared.manifest_sha256);
    assert.equal(config.agent.model, manifest.prior_shared.batch.model);
    assert.deepEqual(config.agent, manifest.evaluation.agent);
    (config.hinted ? priorSharedHints : priorSharedUnhinted).push(job);
  }
  if (stage === 'historical-shared-fable5') {
    assert.equal(config.integrity.manifest_sha256, manifest.prior_shared.manifest_sha256);
    assert.equal(config.agent.model, manifest.prior_shared.secondary_batch.model);
    assert.deepEqual(config.agent, { ...manifest.evaluation.agent, model: manifest.prior_shared.secondary_batch.model });
    (config.hinted ? fable5Hints : fable5Unhinted).push(job);
  }
  if (stage === 'historical-inventory-checkpoint') {
    assert.equal(config.integrity.manifest_sha256, manifest.prior_inventory.manifest_sha256);
    assert.deepEqual(config.agent, manifest.evaluation.agent);
    inventoryRuns.push(job);
  }
  if (stage === 'historical-annex-checkpoint') {
    assert.equal(config.integrity.manifest_sha256, manifest.prior_annex.manifest_sha256);
    assert.deepEqual(config.agent, manifest.evaluation.agent);
    annexRuns.push(job);
  }
  if (stage === 'docker') {
    assert.equal(job.workflow, manifest.harbor.workflow);
    assert.equal(job.harbor_task_checksum, replay.harbor_trial.task_checksum);
    assert.equal(replay.harbor_trial.exception_info, null);
    if (id.endsWith('-probe')) {
      assert.equal(replay.probe, true);
    } else {
      assert.equal(replay.build.integrity.manifest_sha256, manifest.frozen_input_manifest_sha256);
    }
    deltaDocker.push(id);
  }
  if (stage === 'historical-addendum-docker') {
    assert.equal(job.workflow, manifest.prior_addendum.harbor.workflow);
    assert.equal(job.harbor_task_checksum, replay.harbor_trial.task_checksum);
    assert.equal(replay.harbor_trial.exception_info, null);
    if (id.endsWith('-probe')) {
      assert.equal(replay.probe, true);
    } else {
      assert.equal(replay.build.integrity.manifest_sha256, manifest.prior_addendum.manifest_sha256);
    }
    addendumDocker.push(id);
  }
  if (stage === 'historical-shared-docker') {
    assert.equal(job.workflow, manifest.prior_shared.harbor.workflow);
    assert.equal(job.harbor_task_checksum, replay.harbor_trial.task_checksum);
    assert.equal(replay.harbor_trial.exception_info, null);
    if (id.endsWith('-probe')) {
      assert.equal(replay.probe, true);
    } else {
      assert.equal(replay.build.integrity.manifest_sha256, manifest.prior_shared.manifest_sha256);
    }
    sharedDocker.push(id);
  }
  if (stage === 'historical-q2-frozen') {
    assert.equal(config.integrity.manifest_sha256, manifest.prior_q2_frozen_manifest_sha256);
    assert.equal(config.agent.model, manifest.evaluation.model);
    assert.deepEqual(config.agent, manifest.evaluation.agent);
    (config.hinted ? priorQ2Hints : priorQ2Unhinted).push(job);
  }

  for (const session of sessions) {
    const step = replay.steps[session];
    if (!stage.endsWith('docker') && !stage.endsWith('local-check')) {
      assert.ok(step.trajectory && step.trajectory.steps && step.trajectory.steps.length > 0);
    }
    if (stage === 'checkpoint' || stage === 'frozen') {
      assert.equal(replay.instructions[session].includes(manifest.hint.text), config.hinted);
    }
    if (stage === 'historical-addendum-checkpoint') {
      assert.equal(replay.instructions[session].includes(manifest.prior_addendum.hint.text), config.hinted);
    }
    if (stage === 'historical-shared-checkpoint' || stage === 'historical-shared-fable5') {
      assert.equal(replay.instructions[session].includes(manifest.prior_shared.hint.text), config.hinted);
    }
    if (stage === 'historical-inventory-checkpoint') {
      assert.equal(replay.instructions[session].includes(manifest.prior_inventory.hint.text), config.hinted);
    }
    if (stage === 'historical-annex-checkpoint') {
      assert.equal(replay.instructions[session].includes(manifest.prior_annex.hint.text), config.hinted);
    }
    if (id.endsWith('harbor-probe')) {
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
      stage === 'checkpoint-fable5' ||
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
      stage === 'checkpoint-fable5' ||
      stage === 'frozen' ||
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
        id.padEnd(28),
        `[${stage}]`.padEnd(34),
        'recorded',
        String(o.score).padStart(2),
        'replay',
        String(current.score).padStart(2),
        'of',
        o.max_score,
      );
    }
  }
}

assert.equal(priorQ2Unhinted.length, 5);
assert.equal(priorQ2Hints.length, 1);
assert.equal(priorQ2Unhinted.filter((j) => j.pass).length, 0);
assert.equal(priorQ2Hints[0].score, 20);

assert.equal(annexRuns.length, 2);
assert.ok(annexRuns.every((job) => job.pass && job.score === 20));
assert.equal(inventoryRuns.length, 2);
assert.equal(byId.get('inventory-pilot-1').score, 16);
assert.equal(byId.get('inventory-pilot-1').replay_score, 6);
assert.equal(byId.get('inventory-pilot-1').replay_pass, false);
assert.equal(byId.get('inventory-hinted-1').score, 20);

assert.equal(deltaDocker.length, 3);
for (const [job, score] of [
  ['reference', 20],
  ['nop', 0],
  ['probe', 0],
]) {
  const run = byId.get('delta-harbor-' + job);
  assert.equal(run.stage, 'docker');
  assert.equal(run.score, score);
  assert.equal(run.pass, job === 'reference');
  assert.deepEqual(run.forbidden, []);
}
assert.equal(addendumDocker.length, 3);
for (const [job, score] of [
  ['reference', 20],
  ['nop', 0],
  ['probe', 0],
]) {
  const run = byId.get('addendum-harbor-' + job);
  assert.equal(run.stage, 'historical-addendum-docker');
  assert.equal(run.score, score);
  assert.equal(run.pass, job === 'reference');
  assert.deepEqual(run.forbidden, []);
}
assert.equal(sharedDocker.length, 3);
for (const [job, score] of [
  ['reference', 20],
  ['nop', 0],
  ['probe', 0],
]) {
  const run = byId.get('shared-harbor-' + job);
  assert.equal(run.stage, 'historical-shared-docker');
  assert.equal(run.score, score);
  assert.equal(run.pass, job === 'reference');
  assert.deepEqual(run.forbidden, []);
}
assert.ok(activeUnhinted.length >= 1);
assert.equal(activeUnhinted.length, manifest.batch.unhinted_count);
assert.equal(activeUnhinted.filter((job) => job.pass).length, manifest.batch.unhinted_passes);
assert.equal(activeHints.length, 1);
assert.equal(activeHints[0].score, manifest.batch.hinted_score);
assert.equal(priorAddendumUnhinted.length, 1);
assert.equal(priorAddendumUnhinted.length, manifest.prior_addendum.batch.unhinted_count);
assert.equal(priorAddendumUnhinted.filter((job) => job.pass).length, manifest.prior_addendum.batch.unhinted_passes);
assert.equal(priorAddendumHints.length, 1);
assert.equal(priorAddendumHints[0].score, manifest.prior_addendum.batch.hinted_score);
assert.equal(priorSharedUnhinted.length, 3);
assert.equal(priorSharedUnhinted.length, manifest.prior_shared.batch.unhinted_count);
assert.equal(priorSharedUnhinted.filter((job) => job.pass).length, manifest.prior_shared.batch.unhinted_passes);
assert.equal(priorSharedHints.length, 1);
assert.equal(priorSharedHints[0].score, manifest.prior_shared.batch.hinted_score);
assert.equal(fable5Unhinted.length, 3);
assert.equal(fable5Unhinted.length, manifest.prior_shared.secondary_batch.unhinted_count);
assert.equal(fable5Unhinted.filter((job) => job.pass).length, manifest.prior_shared.secondary_batch.unhinted_passes);
assert.equal(fable5Hints.length, 1);
assert.equal(fable5Hints[0].score, manifest.prior_shared.secondary_batch.hinted_score);
const fable5Mean = fable5Unhinted.reduce((sum, job) => sum + job.normalized, 0) / fable5Unhinted.length;
assert.equal(fable5Mean, manifest.prior_shared.secondary_batch.mean_normalized);
assert.equal(manifest.prior_shared.secondary_batch.qualified, false);
assert.equal(manifest.evaluation.qualification_claim, manifest.batch.qualified);
assert.equal(
  manifest.hint.text,
  fs.readFileSync(path.join(__dirname, '../../../tasks/marisol-split-reimbursement/tests/hints.md'), 'utf8').trim(),
);
assert.equal(byId.get('delta-pilot-1').run_type, 'model, unhinted');
assert.equal(byId.get('delta-hinted-1').run_type, 'model, hinted');
assert.equal(byId.get('addendum-pilot-1').run_type, 'model, unhinted');
assert.equal(byId.get('addendum-hinted-1').run_type, 'model, hinted');
assert.equal(byId.get('shared-pilot-1').run_type, 'model, unhinted');
assert.equal(byId.get('shared-hinted-1').run_type, 'model, hinted');
assert.equal(byId.get('fable5-unhinted-1').run_type, 'model, unhinted');
assert.equal(byId.get('fable5-hinted-1').run_type, 'model, hinted');
const mean = activeUnhinted.reduce((sum, job) => sum + job.normalized, 0) / activeUnhinted.length;
assert.equal(mean, manifest.batch.mean_normalized);
if (manifest.batch.qualified) {
  assert.ok(activeUnhinted.length >= 5 && mean < 0.5);
  assert.equal(manifest.batch.unhinted_passes, 0);
  assert.equal(activeHints[0].score, 20);
  assert.equal(activeHints[0].pass, true);
  assert.deepEqual(activeHints[0].forbidden, []);
}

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
  'inventory-harbor-reference',
  'inventory-harbor-nop',
  'inventory-harbor-probe',
  'inventory-pilot-1',
  'inventory-hinted-1',
  'shared-local-reference',
  'shared-local-nop',
  'shared-harbor-reference',
  'shared-harbor-nop',
  'shared-harbor-probe',
  'shared-pilot-1',
  'shared-unhinted-2',
  'shared-unhinted-3',
  'shared-hinted-1',
  'fable5-unhinted-1',
  'fable5-unhinted-2',
  'fable5-unhinted-3',
  'fable5-hinted-1',
  'addendum-local-reference',
  'addendum-local-nop',
  'addendum-harbor-reference',
  'addendum-harbor-nop',
  'addendum-harbor-probe',
  'addendum-pilot-1',
  'addendum-hinted-1',
  'delta-local-reference',
  'delta-local-nop',
  'delta-harbor-reference',
  'delta-harbor-nop',
  'delta-harbor-probe',
  'delta-pilot-1',
  'delta-hinted-1',
]) {
  assert.ok(seenRuns.has(id), `Missing expected run ${id}`);
}
assert.equal(byId.get('delta-local-reference').score, 20);
assert.equal(byId.get('delta-local-nop').score, 0);
assert.equal(byId.get('delta-harbor-reference').score, 20);
assert.equal(byId.get('delta-harbor-nop').score, 0);
assert.equal(byId.get('delta-harbor-probe').score, 0);
assert.equal(byId.get('addendum-local-reference').score, 20);
assert.equal(byId.get('addendum-local-nop').score, 0);
assert.equal(byId.get('addendum-harbor-reference').score, 20);
assert.equal(byId.get('addendum-harbor-nop').score, 0);
assert.equal(byId.get('addendum-harbor-probe').score, 0);
assert.equal(byId.get('shared-local-reference').score, 20);
assert.equal(byId.get('shared-local-nop').score, 0);
assert.equal(byId.get('shared-harbor-reference').score, 20);
assert.equal(byId.get('shared-harbor-nop').score, 0);
assert.equal(byId.get('shared-harbor-probe').score, 0);

console.log(
  `Verified ${manifest.runs.length} runs. Option (ii) delta-only Mail addendum checkpoint ${manifest.frozen_input_manifest_sha256.slice(0, 8)}: ` +
    `claude-fable-5-1 ${manifest.batch.unhinted_passes}/${activeUnhinted.length} unhinted passes (mean ${(100 * mean).toFixed(1)}%, hinted ${activeHints[0].score}/20). ` +
    `Prior Addendum, Shared-invoice, Inventory, Annex and Q2 runs verified separately.`,
);
