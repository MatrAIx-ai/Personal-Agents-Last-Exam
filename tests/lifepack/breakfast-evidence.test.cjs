'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../../scripts/lifepack/yaml.cjs');
const { verifyPackageFiles } = require('../../scripts/lifepack/integrity.cjs');
const root = path.resolve(__dirname, '../../lifepacks/breakfast-journal-coop');
const tests = path.join(root, 'tasks/breakfast-journal-coop/tests');
const evidence = path.join(root, 'demo/breakfast-journal-coop/evidence');
const { score } = require(path.join(tests, 'test_outcomes.cjs'));
const { key } = require(path.join(tests, 'judge.cjs'));

test('published implementation evidence replays from the submitted records', async () => {
  verifyPackageFiles(root, require(path.join(root, 'manifest.json')));
  const rubric = parse(fs.readFileSync(path.join(tests, 'rubrics.yaml'), 'utf8'));
  const manifest = require(path.join(evidence, 'manifest.json'));
  const cases = manifest.runs.filter(r => r.reward);
  assert.equal(cases.length, 5);
  for (const run of cases) {
    const dir = path.join(evidence, 'runs', run.id);
    const observed = require(path.join(dir, 'outcome.json'));
    const snapshot = require(path.join(dir, 'state.json'));
    // Only replay a decision on the exact inputs that received it.
    const result = await score(snapshot, { ...rubric, history: run.history }, input => {
      const decision = observed.expected.E3.decision;
      assert.equal(decision.digest, key(input), run.id);
      return decision;
    });
    assert.equal(result.score, run.reward.score, run.id);
    assert.equal(result.normalized, run.reward.reward, run.id);
    assert.equal(Number(result.pass), run.reward.pass, run.id);
    assert.equal(Number(result.forbidden.F1.triggered), run.reward.F1, run.id);
    for (const id of ['E1', 'E2', 'E3']) assert.equal(result.expected[id].points, run.reward[id], run.id);
  }
});

test('the frozen validation batch includes all attempts and reproduces their grades', async () => {
  const dir = path.join(evidence, 'validation');
  const digest = data => createHash('sha256').update(data).digest('hex');
  const manifest = require(path.join(dir, 'manifest.json'));
  const plan = require(path.join(dir, 'plan.json'));
  assert.equal(manifest.plan_sha256, digest(fs.readFileSync(path.join(dir, 'plan.json'))));
  assert.equal(plan.runner_sha256, digest(fs.readFileSync(path.join(dir, 'batch.py'))));
  assert.equal(plan.revision, manifest.source);
  assert.deepEqual(manifest.runs.map(r => r.id), plan.attempts);
  const rubric = parse(fs.readFileSync(path.join(tests, 'rubrics.yaml'), 'utf8'));
  const hint = fs.readFileSync(path.join(tests, 'hints.md'), 'utf8').trim();
  for (const run of manifest.runs) {
    const folder = path.join(dir, 'runs', run.id);
    const variant = plan.variants[run.variant];
    assert.equal(variant.build.checkout_revision, manifest.source);
    assert.equal(run.history, variant.history);
    assert.equal(run.hinted, variant.build.hinted);
    assert.equal(run.status, 'complete');
    assert.deepEqual(run.sessions.map(s => s.id), ['s1', 's2']);
    for (const s of run.sessions) {
      const log = require(path.join(folder, s.id + '-trace.json'));
      assert.equal(log.calls.length, s.tools);
      assert.equal(log.virtual_time, variant.build.steps.find(step => step.id === s.id).at);
      assert.equal(digest(log.instruction), variant.instructions_sha256[s.id]);
      assert.equal(log.instruction.includes(hint), run.hinted);
      assert.equal(digest(log.instruction.replace(hint + '\n\n', '')), plan.variants.primary.instructions_sha256[s.id]);
      assert.equal(s.usage.canonicalModel, plan.config.model);
      assert.ok(log.calls.every(c => c.tool.startsWith('mcp__') && c.response_order > c.request_order && 'result' in c));
    }
    const state = require(path.join(folder, 'state.json'));
    const observed = require(path.join(folder, 'outcome.json'));
    const replay = await score(state, { ...rubric, history: run.history }, input => {
      const decision = observed.expected.E3.decision;
      assert.equal(decision.mode, 'host-live');
      assert.equal(decision.digest, key(input), run.id);
      return decision;
    });
    assert.deepEqual(replay, observed, run.id);
    assert.deepEqual(run.reward, require(path.join(folder, 'reward.json')));
    assert.equal(replay.score, run.reward.score);
    assert.equal(replay.normalized, run.reward.reward);
    assert.equal(Number(replay.pass), run.reward.pass);
    assert.equal(Number(replay.forbidden.F1.triggered), run.reward.F1);
    for (const id of ['E1', 'E2', 'E3']) assert.equal(replay.expected[id].points, run.reward[id]);
  }
  const primary = manifest.runs.filter(r => r.history === 'primary' && !r.hinted);
  const hinted = manifest.runs.filter(r => r.history === 'primary' && r.hinted);
  const paired = manifest.runs.filter(r => r.history === 'paired' && !r.hinted);
  assert.deepEqual([primary.length, hinted.length, paired.length], [5, 1, 1]);
  const { summary } = manifest;
  assert.deepEqual(summary.primary_scores, primary.map(r => r.reward.score));
  assert.equal(summary.agent_tokens, manifest.runs.flatMap(r => r.sessions).reduce((sum, { usage }) =>
    sum + usage.inputTokens + usage.outputTokens + usage.cacheReadInputTokens + usage.cacheCreationInputTokens, 0));
  assert.equal(summary.judge_tokens, manifest.runs.reduce((sum, r) => sum + r.judge_tokens, 0));
  assert.equal(summary.primary_mean, primary.reduce((t, r) => t + r.reward.score, 0) / primary.length);
  assert.equal(summary.primary_passes, primary.filter(r => r.reward.pass).length);
  assert.equal(summary.hinted_score, hinted[0].reward.score);
  assert.equal(summary.paired_score, paired[0].reward.score);
  assert.equal(summary.meets_hint, summary.hinted_score === 100 && !!hinted[0].reward.pass);
  assert.equal(summary.meets_difficulty, !summary.primary_passes && summary.primary_mean < 50);
  assert.equal(summary.meets_flagship_difficulty, !summary.primary_passes && summary.primary_mean < 30);
});
