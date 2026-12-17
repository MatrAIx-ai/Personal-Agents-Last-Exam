'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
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
