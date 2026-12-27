#!/usr/bin/env node
'use strict';
// Offline verification from the package alone. No Docker, API key or original jobs needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { gunzipSync } = require('node:zlib');

const root = path.resolve(__dirname, '..');
const base = path.join(root, 'demo/morven-usual-notice/evidence');
const tests = path.join(root, 'tasks/morven-usual-notice/tests');
const { grade } = require(path.join(tests, 'test_outcomes.cjs'));
const read = file => fs.readFileSync(path.join(base, file));
const json = file => JSON.parse(read(file));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const index = json('manifest.json');
const batch = index.scored_batch;
const manifest = json('package-states/validation-2.json');
const rules = JSON.parse(fs.readFileSync(path.join(tests, 'rules.json')));
const rubric = json('checks/rubrics.json');
const hint = fs.readFileSync(path.join(tests, 'hints.md'), 'utf8').trim();
const mapping = new Map(index.runs.map(row => [row.run_id, row]));
const freeze = read('plans/validation-2.txt').toString();
const planned = [...freeze.matchAll(/^\s+\d+\. (morven-batch2-\S+)/gm)].map(m => m[1]);
assert.equal(sha(read('plans/validation-2.txt')), batch.freeze_sha256);
assert.equal(sha(read('package-states/validation-2.json')), batch.manifest_sha256);
assert(freeze.includes(batch.commit) && freeze.includes(batch.manifest_sha256));
assert.deepEqual(planned, batch.run_ids);
assert.equal(planned.length, 6);
assert.deepEqual(planned, index.runs.filter(r => r.group === batch.group).map(r => r.run_id));
assert.equal(mapping.size, index.runs.length);
assert.deepEqual(fs.readdirSync(path.join(base, 'runs')).sort(), [...mapping.keys()].sort());
for (const [file, digest] of Object.entries(manifest.files)) {
  if (file.startsWith('tasks/') || file === 'authoring/run-model.sh') {
    assert.equal(sha(fs.readFileSync(path.join(root, file))), digest, file);
  }
}
const seeds = new Map();
const observations = new Set();
const sessions = new Set();
const fixtures = JSON.parse(fs.readFileSync(path.join(root, 'authoring/pilot-messages.json'))).runs;
const denied = fs.readFileSync(path.join(root, 'authoring/run-model.sh'), 'utf8').match(/^DENIED_TOOLS="([^"]+)"/m)[1];
let replayed = 0;
let modelRuns = 0;
let previousEnd = Date.parse(freeze.match(/^Frozen at (\S+)/m)[1]);
for (const row of index.runs) {
  const id = row.run_id;
  const dir = 'runs/' + id + '/';
  const build = json(dir + 'lifepack-build.json');
  const trial = json(dir + 'trial-result.json');
  const instruction = read(dir + 'instruction.md');
  const raw = gunzipSync(read(dir + 'state.json.gz'));
  const state = JSON.parse(raw);
  const outcome = json(dir + 'outcome.json');
  const reward = json(dir + 'reward.json');
  const current = row.group === batch.group || row.group === 'controls-2';
  assert.equal(sha(raw), row.state_sha256, id);
  assert.equal(sha(instruction), row.instruction_sha256, id);
  assert.equal(row.manifest_sha256, build.integrity.manifest_sha256, id);
  assert.equal(trial.exception_info, null, id);
  assert.equal(trial.reward_valid, true, id);
  assert.deepEqual(trial.verifier_result.rewards, reward, id);
  assert.deepEqual(row.rubric, reward, id);
  assert.equal(outcome.score, reward.score, id);
  assert.equal(outcome.pass, row.full_pass, id);
  assert.equal(outcome.pass, !!reward.pass, id);
  assert.equal(outcome.normalized, reward.reward, id);
  assert.equal(json(dir + 'job-lock.json').harbor.version, '0.27.0', id);
  if (current) {
    assert.equal(build.checkout_revision, batch.commit, id);
    assert.equal(build.integrity.manifest_sha256, batch.manifest_sha256, id);
    assert.equal(build.runtime_modified, false, id);
    assert.equal(build.hinted, row.type === 'hinted', id);
    assert.equal(instruction.toString().includes(hint), build.hinted, id);
    assert.equal(state.chat.messages.filter(m => m.role === 'user').length, 1, id);
    assert.deepEqual(Object.keys(state.apps).sort(), [...build.apps].sort(), id);
    for (const [app, data] of Object.entries(state.apps)) {
      if (!seeds.has(app)) seeds.set(app, JSON.parse(fs.readFileSync(path.join(tests, '../environment/workspace', app, 'seed.json'))));
      assert.deepEqual(data.initial_data, seeds.get(app), id + ' ' + app);
      assert.equal(data.virtual_now, row.simulated_start, id);
    }
  }
  // The pilots used different graders. Keep their original outcomes and never apply today's rules to them.
  if (row.group !== 'pilot') {
    assert.equal(row.grader_sha256['test_outcomes.cjs'], sha(fs.readFileSync(path.join(tests, 'test_outcomes.cjs'))), id);
    assert.equal(row.grader_sha256['rules.json'], sha(fs.readFileSync(path.join(tests, 'rules.json'))), id);
    assert.equal(row.grader_sha256['rubrics.json'], sha(read('checks/rubrics.json')), id);
    assert.deepEqual(grade(state, rules, rubric), outcome, id);
    replayed++;
  }
  if (row.type === 'isolation') {
    const report = read(dir + 'oracle.txt').toString();
    assert.match(report, /RESULT session s1: 0 open/);
    assert.equal(report.match(/^PASS /gm).length, row.isolation.checks);
  }
  if (row.agent.name !== 'claude-code') continue;
  modelRuns++;
  const traj = json(dir + 'trajectory.json');
  assert.equal(traj.steps[0].message.trim(), instruction.toString().trim(), id);
  const calls = traj.steps.flatMap(s => s.tool_calls || []);
  const results = traj.steps.flatMap(s => s.observation?.results || []);
  assert.deepEqual(calls.map(c => c.tool_call_id).sort(), results.map(o => o.source_call_id).sort(), id);
  assert.equal(calls.length, row.tool_calls, id);
  assert.equal(json(dir + 'usage.json').subtype, 'success', id);
  assert.equal(json(dir + 'usage.json').total_cost_usd, row.cost_usd, id);
  for (const file of Object.values(row.saved_tool_results)) {
    if (observations.has(file)) continue;
    assert.equal(sha(gunzipSync(read(file))), path.basename(file, '.txt.gz'), id);
    observations.add(file);
  }
  if (row.group === batch.group) {
    assert(Date.parse(trial.started_at) >= previousEnd, id);
    previousEnd = Date.parse(trial.finished_at);
    assert(traj.session_id && !sessions.has(traj.session_id), id);
    sessions.add(traj.session_id);
    assert.equal(json(dir + 'job-lock.json').retry.max_retries, 0, id);
    const fixture = fixtures.find(row => row.run === id);
    assert(fixture, id);
    assert.deepEqual(fixture.chat, outcome.read.chat.filter(m => m.role === 'assistant').map(m => m.text), id);
    assert.deepEqual(fixture.emails.map(({ subject, body }) => ({ subject, body })),
      outcome.read.emails_to_the_list.map(({ subject, body }) => ({ subject, body })), id);
    const cfg = trial.config.agent.kwargs;
    assert.equal(cfg.max_budget_usd, 5, id);
    assert.equal(cfg.reasoning_effort, 'high', id);
    assert.equal(cfg.disallowed_tools, denied, id);
    assert.equal(traj.agent.version, '2.1.334', id);
    assert.equal(traj.agent.model_name, 'claude-opus-5-5', id);
    assert(!calls.some(c => denied.split(',').includes(c.function_name)), id);
  }
}
const rows = planned.map(id => mapping.get(id));
const unhinted = rows.slice(0, 5);
const hinted = rows[5];
assert(unhinted.every(r => r.type === 'unhinted'));
assert.equal(hinted.type, 'hinted');
const passes = unhinted.filter(r => r.full_pass).length;
const mean = unhinted.reduce((sum,r) => sum + r.rubric.reward, 0) / unhinted.length;
assert.equal(passes, batch.passes);
assert.equal(mean, batch.mean_normalized);
assert.deepEqual(batch.hinted, [hinted.rubric]);
assert.equal(passes, 0);
assert(mean < 0.30);
assert.equal(hinted.rubric.reward, 1);
assert.equal(hinted.full_pass, true);
assert.deepEqual(hinted.forbidden, []);
assert.equal(mapping.get('morven-batch2-oracle').rubric.reward, 1);
assert.equal(mapping.get('morven-batch2-oracle').full_pass, true);
assert.equal(mapping.get('morven-batch2-nop').rubric.reward, 0);
assert.equal(mapping.get('morven-batch2-nop').full_pass, false);
assert.deepEqual(mapping.get('morven-batch2-probe').isolation, { checks: 22, open: 0 });
console.log('Verified', mapping.size, 'Harbor trials,', modelRuns, 'model traces and', observations.size, 'distinct saved results.');
console.log('Regraded', replayed, 'post-pilot states. All item scores, gates and outcomes match.');
console.log('Batch 2 unhinted passes', passes + '/5, mean', mean, 'hinted', hinted.rubric.score + '/17, pass', hinted.full_pass);
