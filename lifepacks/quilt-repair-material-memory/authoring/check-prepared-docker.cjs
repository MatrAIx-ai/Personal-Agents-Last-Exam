'use strict';
// Recompute controls offline. The provider only builds a request body here.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const root = path.resolve(__dirname, '..');
const tests = 'tasks/quilt-repair-material-memory/tests/';
const ev = 'demo/quilt-repair-material-memory/evidence/';
const read = p => fs.readFileSync(path.join(root, p));
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
const summary = JSON.parse(read(ev + 'prepared-docker-controls-summary.json'));
const bytes = read(ev + summary.artifact);
assert.equal(hash(bytes), summary.sha256);
const {files} = require('./evidence-archive.cjs').decode(JSON.parse(zlib.gunzipSync(bytes)));
assert.equal(Object.keys(files).length, summary.files);
for (const [name, f] of Object.entries(files)) {
  const body = name.endsWith('.json') ? JSON.stringify(f.data, null, f.indent) + f.newline : f.data;
  assert.equal(hash(body), f.sha256, name);
}
const get = name => files[name].data;
const built = get('build-manifest.json');
assert.equal(built.package_version, '0.1.37');
// Preserve the exact 0.1.37 pins independently of the 0.1.42 citation changes.
const revisions = {
  [tests + 'semantic-score.cjs']: [
    '6598d2aa0bdfde8b62ffda30e6d5f79680c45029dbb41803f983717262b608f3',
    'ccd8eb0de992c5146595a1f928c9a4f15ab4b6d5f85b0da77a67f3ea1f534696'],
  [tests + 'semantic-judge-prompt.md']: [
    'fd523b592f383126fb8a7c0244ca20a1a5145d44b51ecde0507f291a93907278',
    'fd17c761402cb41b3c9c2c05725de8a6c689f2b20e07a1ff466dee514aec46db']
};
function checkSource(name, archived) {
  const [oldHash, currentHash] = revisions[name] ?? [archived, archived];
  assert.equal(archived, oldHash, name);
  assert.equal(hash(read(name)), currentHash, name);
}
for (const [name, sha] of Object.entries(built.files)) {
  if (name.startsWith('tasks/') && !name.endsWith('.md') && !name.endsWith('.test.cjs')) checkSource(name, sha);
}
const prep = get('judge-preparation.json');
const config = get('tests/automatic-judge-config.json');
assert.equal(files['prepared.toml'].sha256, prep.prepared_task_toml_sha256);
assert.equal(files['tests/automatic-judge-config.json'].sha256, prep.judge_lock_sha256);
const mapping = 'QUILT_OPENAI_API_KEY = "${QUILT_JUDGE_API_KEY}"\n';
assert.ok(get('prepared.toml').endsWith(mapping));
assert.equal(get('task.toml'), get('prepared.toml').slice(0, -mapping.length));
assert.match(get('task.toml'), /^environment_mode = "separate"$/m);
assert.match(get('task.toml'), /^QUILT_JUDGE_CONFIG = "\/tests\/automatic-judge-config.json"$/m);
assert.doesNotMatch(get('task.toml'), /API_KEY/);
assert.equal(config.node_version, summary.node);
assert.equal(config.provider_sha256, prep.verifier_source_sha256['openai-judge-provider.cjs']);
assert.equal(config.prompt_sha256, prep.verifier_source_sha256['semantic-judge-prompt.md']);
for (const [name, digest] of Object.entries(prep.verifier_source_sha256)) {
  checkSource(tests + name, digest);
}

const ids = ['s1', 's2', 's3', 's4'];
for (const agent of ['oracle', 'nop']) {
  const t = get(agent + '/trial.json'), record = summary.trials[agent];
  assert.equal(t.trial_name, record.id);
  assert.equal(t.agent_info.name, agent);
  assert.deepEqual(t.step_results.map(s => s.step_name), ids);
  for (const step of t.step_results.slice(0, 3)) {
    assert.equal(step.exception_info, null);
    assert.equal(step.verifier_result.rewards.grading_complete, 0);
  }
  assert.equal(t.reward_valid, agent === 'nop');
  assert.equal(record.reward_valid, t.reward_valid);
  assert.deepEqual(record.final_reward, t.verifier_result?.rewards ?? null);
  assert.equal(record.final_exception, t.step_results[3].exception_info?.exception_type ?? null);
  const state = get(agent + '/state.json');
  assert.deepEqual(Object.keys(state.checkpoints), ids);
  for (const app of ['notes', 'mail', 'messages']) {
    const seed = JSON.parse(read('tasks/quilt-repair-material-memory/environment/workspace/' + app + '/seed.json'));
    for (const id of ids) assert.deepEqual(state.checkpoints[id].apps[app].data, seed);
  }
}
assert.equal(summary.trials.nop.final_exception, null);
assert.equal(get('nop/judge-execution.json').status, 'not_needed');
const zero = require(path.join(root, tests, 'score-summary.cjs')).summarize(
  get('nop/state.json'), get('nop/transaction-transitions.json'), {automatic:true});
assert.deepEqual(zero, get('nop/score-summary.json'));
assert.equal(zero.grading_complete, true);
assert.equal(zero.total_points, 0);
assert.deepEqual(get('nop/reward.json'), summary.trials.nop.final_reward);
assert.equal(get('nop/reward.json').grading_complete, 1);
assert.equal(get('nop/reward.json').reward, 0);

assert.equal(summary.trials.oracle.final_exception, 'RewardFileNotFoundError');
assert.equal(summary.trials.oracle.final_reward, null);
assert.ok(!files['oracle/reward.json']);
const error = get('oracle/judge-error.json');
assert.equal(error.status, 'grading_error');
assert.equal(error.execution.exit_code, 1);
assert.equal(JSON.parse(error.execution.response_text).code, 'invalid_request_or_missing_credentials');
assert.deepEqual(error.execution.config, config);
const request = error.execution.request;
const {material, digest} = require(path.join(root, tests, 'semantic-score.cjs'));
const {reportFromSnapshot} = require(path.join(root, tests, 'runner-outcomes.cjs'));
assert.equal(digest(request), error.execution.request_sha256);
assert.deepEqual(request.evidence, material(reportFromSnapshot(get('oracle/state.json'))));
assert.equal(hash(request.system), config.prompt_sha256);
const compact = require(path.join(root, tests, 'openai-judge-provider.cjs')).payload(request).input[0].content[0].text;
const {requested_criteria, evidence_sha256, evidence} = request;
const expanded = JSON.stringify({requested_criteria, evidence_sha256, evidence});
for (const [name, text] of Object.entries({expanded, compact})) {
  assert.equal(hash(text), summary.input_text[name].sha256);
  assert.equal(Buffer.byteLength(text), summary.input_text[name].bytes);
}
const data = JSON.parse(compact);
assert.deepEqual(data.unchanged_from_initial_context, ['notes','mail','messages']);
assert.deepEqual(data.unchanged_from_initial_context, summary.input_text.shared_apps);
for (const app of data.unchanged_from_initial_context) {
  assert.equal(data.evidence.final_facts[app], null);
  data.evidence.final_facts[app] = data.evidence.initial_context[app];
}
assert.equal(digest(data.evidence), evidence_sha256);
assert.equal(evidence_sha256, summary.input_text.evidence_sha256);
assert.ok(compact.length < expanded.length);
assert.equal(summary.model_calls, 0);
assert.equal(summary.qualification, false);
console.log('PASS: four-session Docker controls, complete zero vs invalid reward, exact personal history and lossless judge input.');
