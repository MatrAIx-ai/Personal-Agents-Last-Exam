'use strict';
// Checks the recorded validation evidence of last-front-row-pick against itself and against the package.
// Run from a checkout: node check-evidence.cjs. No network, Docker or credentials. One comparison uses git and
// is skipped when the tested commit is not in the checkout.
//
// 1. The archives of batches 1 to 21: checksums, the index, each batch's own records, and every archived file
//    against the manifest that was frozen before batch 22 ran.
// 2. The batches kept as folders: freeze record, run index, builds, prompts, settings, sessions, costs, result.
//    A batch graded by the judge also has each score recomputed from the saved state and the saved verdict.
// 3. The part of the grade that is decided by rule (E1 and F2), recomputed on every saved session of every batch.
// 4. The measurement of the judge: its rows belong to the pinned judge and to the saved sessions, and they give
//    the counts that the README reports.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { parse } = require('../../../scripts/lifepack/yaml.cjs');
const { verifyPackageFiles } = require('../../../scripts/lifepack/integrity.cjs');
const A = require('./evidence-archive.cjs');
const C = require('./check-judge.cjs');

const pkg = path.join(__dirname, '..');
const id = 'last-front-row-pick';
const task = path.join(pkg, 'tasks', id);
const J = require(path.join(task, 'tests/judge.cjs'));
const { read: records, score, nothingToJudge } = require(path.join(task, 'tests/test_outcomes.cjs'));
const text = (name) => fs.readFileSync(name, 'utf8');
const json = (name) => JSON.parse(text(name));
const sha = (name) => A.sha256(fs.readFileSync(name));
const rules = json(path.join(task, 'tests/rules.json'));
const rubric = parse(text(path.join(task, 'tests/rubrics.yaml')));
const hint = text(path.join(task, 'tests/hints.md')).trim();
const opening = text(path.join(task, 'instruction.md')).trim();
const current = json(path.join(pkg, 'manifest.json'));
verifyPackageFiles(pkg, current);

const trials = new Set();
const sessions = new Set();
const builds = new Set();
const responses = new Set();
const once = (set, value, what) => {
  assert(value && !set.has(value), 'repeated or missing ' + what + ': ' + value);
  set.add(value);
};
// The recorded result of a batch, from its own run index.
function resultOf(manifest) {
  const scored = manifest.runs.filter((r) => r.in_scored_batch);
  assert.deepEqual(scored.map((r) => r.run_id), manifest.scored_batch.runs);
  const unhinted = scored.filter((r) => r.run_type === 'unhinted');
  return {
    n: unhinted.length,
    passes: unhinted.filter((r) => r.pass).length,
    mean: unhinted.reduce((sum, r) => sum + r.normalized, 0) / unhinted.length,
    hinted: scored.filter((r) => r.run_type === 'hinted').map((r) => r.score),
  };
}

// ---- 1. Archives of batches 1 to 21

const checked = A.verify();
assert.deepEqual(checked.problems, []);
assert.deepEqual(checked.batches.map(({ batch }) => batch.batch), Array.from({ length: 21 }, (_, i) => i + 1));
const unpacked = A.unpackedBatches();
const batch22 = unpacked.find(({ batch }) => batch === 22);
assert(batch22, 'batch 22 is kept as a folder');
const frozen22 = json(path.join(batch22.folder, 'package-states/implementation.json')).files;
const evidencePrefix = 'demo/' + id + '/evidence/';
let identical = 0;
const rewritten = [];
const archivedKeys = new Set();
for (const { batch, files } of checked.batches) {
  const get = (name) => JSON.parse(files.get(name).toString());
  const manifest = get('manifest.json');
  const freeze = get('freeze.json');
  assert.equal(batch.id, 'front-row-v' + batch.batch);
  assert.equal(manifest.task_id, id);
  assert.equal(freeze.head, batch.tested_commit);
  assert.match(freeze.head, /^[0-9a-f]{40}$/);
  assert.equal(freeze.manifest_sha256, manifest.scored_batch.package_manifest_sha256);
  assert.equal(A.sha256(files.get('package-states/implementation.json')), freeze.manifest_sha256);
  const { n, passes, mean, hinted } = resultOf(manifest);
  assert.deepEqual([n, passes, mean, hinted], [batch.result.n, batch.result.passes, batch.result.mean, batch.result.hinted]);
  for (const r of manifest.runs) {
    once(trials, r.trial_id, 'trial');
    if (r.stage === 'infrastructure') {
      assert(r.infrastructure_error && r.score === null, r.run_id);
      continue;
    }
    const outcome = get(r.path + '/trial/steps/s1/verifier/outcome.json');
    assert.deepEqual([r.score, r.pass, r.normalized], [outcome.score, outcome.pass, outcome.normalized], r.run_id);
    if (r.in_scored_batch || r.stage === 'exploratory') {
      once(sessions, get(r.path + '/' + r.trace).session_id, 'session');
      builds.add(r.build.task_checksum);
    }
  }
  // At the commit that batch 22 was run from, batch 21 was at evidence/ and each earlier batch one previous/
  // deeper. Its frozen manifest therefore names every file that is now in an archive.
  const at = evidencePrefix + 'previous/'.repeat(21 - batch.batch);
  for (const [name, data] of files) {
    const key = at + name;
    archivedKeys.add(key);
    assert(Object.hasOwn(frozen22, key), 'not in the frozen manifest of batch 22: ' + key);
    if (frozen22[key] === A.sha256(data)) identical++;
    else rewritten.push(key);
  }
}
// The 21 analyses were rewritten once more when batch 22 moved them a level down: their relative links changed.
assert.deepEqual(rewritten, Array.from({ length: 21 }, (_, i) => evidencePrefix + 'previous/'.repeat(i) + 'failure-analysis.md').reverse());
// The frozen manifest names 36 more files: the trial and verifier logs of batches 20 and 21, which batch 22
// keeps as strings in one file. Batch 20 keeps the 359 logs of batches 1 to 19 the same way.
{
  const logs = json(path.join(batch22.folder, 'checks/batch-20-21-logs.json'));
  const bundled = Object.keys(frozen22).filter((key) => key.startsWith(evidencePrefix) && !archivedKeys.has(key)).sort();
  assert.equal(bundled.length, 36);
  assert.deepEqual(Object.keys(logs), bundled);
  for (const key of bundled) assert.equal(A.sha256(Buffer.from(logs[key], 'utf8')), frozen22[key], key);
  const files20 = checked.batches.find(({ batch }) => batch.batch === 20).files;
  const frozen20 = JSON.parse(files20.get('package-states/implementation.json').toString()).files;
  const logs20 = JSON.parse(files20.get('checks/earlier-logs.json').toString());
  const keys = Object.keys(frozen20).filter((key) => key.startsWith(evidencePrefix) && ['trial.log', 'test-stdout.txt'].includes(path.posix.basename(key))).sort();
  assert.equal(keys.length, 359);
  assert.deepEqual(Object.keys(logs20), keys);
  for (const key of keys) assert.equal(A.sha256(Buffer.from(logs20[key], 'utf8')), frozen20[key], key);
}
console.log(`archives: 21 batches, ${checked.files} files, ${checked.runs} runs. ${identical} files equal the manifest frozen before batch 22, the 21 analyses differ in their relative links, 395 logs are kept as strings and match their frozen hashes`);

// ---- 2. Batches kept as folders

const denied = text(path.join(pkg, 'authoring/run-model.sh')).match(/^DENIED_TOOLS="([^"]+)"/m)[1];
const newest = Math.max(...unpacked.map(({ batch }) => batch));
const taskPrefix = 'tasks/' + id + '/';
const taskFiles = (files) => Object.keys(files).filter((key) => key.startsWith(taskPrefix)).map((key) => key.slice(taskPrefix.length)).sort();

function checkBatch({ batch, folder, manifest: index }) {
  const plan = json(path.join(folder, 'freeze.json'));
  const names = plan.runs.map((run) => run.name);
  const frozenFile = path.join(folder, 'package-states/implementation.json');
  const frozenFiles = json(frozenFile).files;
  assert.equal(index.task_id, id);
  assert.equal(plan.batch_id, 'front-row-v' + batch);
  assert.equal(index.scored_batch.id, plan.batch_id);
  assert.equal(index.package_version, plan.package_version);
  assert.equal(index.scored_batch.package_manifest_sha256, plan.manifest_sha256);
  assert.equal(index.scored_batch.commit, plan.head);
  assert.match(plan.head, /^[0-9a-f]{40}$/);
  assert.equal(sha(path.join(folder, 'freeze.json')), index.scored_batch.freeze_sha256);
  assert.equal(sha(frozenFile), plan.manifest_sha256);
  assert.equal(frozenFiles['authoring/run-model.sh'], plan.script_sha256);
  // The request and the hint are the ones every batch was run with.
  assert.equal(sha(path.join(task, 'tests/hints.md')), plan.hint_sha256);
  assert.equal(sha(path.join(task, 'instruction.md')), plan.opening_sha256);
  const sameScript = sha(path.join(pkg, 'authoring/run-model.sh')) === plan.script_sha256;
  if (batch === newest) assert(sameScript, 'run-model.sh changed after the newest batch was frozen');

  // Task files then and now.
  // The judge arrived with package 0.2.0. Every 0.1 version graded all six items by rule.
  const judged = Number(plan.package_version.split('.')[1]) >= 2;
  const changed = taskFiles(frozenFiles).filter((file) => current.files[taskPrefix + file] !== frozenFiles[taskPrefix + file]);
  const added = taskFiles(current.files).filter((file) => !Object.hasOwn(frozenFiles, taskPrefix + file));
  if (judged) {
    assert.deepEqual([changed, added], [[], []], 'task files changed after batch ' + batch + ' was frozen');
    if (folder === A.EVIDENCE) {
      // Since the freeze, the package gained this batch's evidence. Apart from that only the README and this
      // check may differ: the runner, the grader, the earlier batches and the measurements are as frozen.
      const differs = Object.keys(frozenFiles).filter((key) => current.files[key] !== frozenFiles[key]);
      assert.deepEqual(differs.filter((key) => !['README.md', 'authoring/check-evidence.cjs'].includes(key)), []);
      const gained = Object.keys(current.files).filter((key) => !Object.hasOwn(frozenFiles, key));
      assert(gained.length > 0 && gained.every((key) => key.startsWith(evidencePrefix) && !['previous', 'archive', 'judge-calibration'].includes(key.slice(evidencePrefix.length).split('/')[0])));
    }
  } else {
    // Batch 22 was graded by the rule parser of 0.1.21. Since then the judge replaced that parser and nothing
    // else in the task changed: not the request, the records, the hint, the rules or the reference solution.
    assert.deepEqual(changed, ['task.toml', 'tests/claims.cjs', 'tests/report.cjs', 'tests/rubrics.yaml', 'tests/test_outcomes.cjs']);
    assert.deepEqual(added, ['tests/judge.cjs', 'tests/judge_prompt.md']);
    for (const gone of ['tests/claims.cjs', 'tests/report.cjs']) assert(!fs.existsSync(path.join(task, gone)));
    // The rubric of that commit against the rubric now: only the evaluator of the four judged items differs.
    let old = null;
    try {
      old = execFileSync('git', ['show', `${plan.head}:${plan.package}/${taskPrefix}tests/rubrics.yaml`], { cwd: pkg, stdio: ['ignore', 'pipe', 'ignore'] });
    } catch {
      console.log('rubric comparison with the tested commit skipped: ' + plan.head.slice(0, 8) + ' is not in this checkout');
    }
    if (old) {
      assert.equal(A.sha256(old), frozenFiles[taskPrefix + 'tests/rubrics.yaml']);
      const before = parse(old.toString());
      const strip = (r) => ({ ...r, forbidden: r.forbidden.map(({ evaluator, ...item }) => item), expected: r.expected.map(({ evaluator, ...item }) => item) });
      assert.deepEqual(strip(rubric), strip(before));
      const evaluators = (r) => Object.fromEntries([...r.forbidden, ...r.expected].map((item) => [item.id, item.evaluator]));
      assert.deepEqual(evaluators(before), { F1: 'rule', F2: 'rule', E1: 'rule', E2: 'rule', E3: 'rule', E4: 'rule' });
      assert.deepEqual(evaluators(rubric), { F1: 'llm_judge', F2: 'rule', E1: 'rule', E2: 'llm_judge', E3: 'llm_judge', E4: 'llm_judge' });
      console.log('rubric: every item reads as it did at ' + plan.head.slice(0, 8) + '. F1, E2, E3 and E4 moved from rule to llm_judge');
    }
  }

  const claim = index.scored_batch.result;
  const deliveries = json(path.join(folder, 'checks/deliveries.json'));
  assert.deepEqual(Object.keys(deliveries), names);
  assert.equal(sha(path.join(folder, 'checks/history.json')), sha(path.join(pkg, 'authoring/history.json')));
  assert(claim.complete && claim.errors === 0);
  assert.deepEqual(index.runs.filter((r) => !r.in_scored_batch).map((r) => r.run_type), ['reference', 'do-nothing', 'isolation']);
  assert.deepEqual(index.runs.filter((r) => r.in_scored_batch).map((r) => r.run_id), names);
  const recomputed = resultOf(index);
  assert.deepEqual([recomputed.n, recomputed.passes, recomputed.mean, recomputed.hinted], [claim.n, claim.passes, claim.mean, claim.hinted]);
  assert.deepEqual([recomputed.n, recomputed.hinted.length], [5, 1]);
  let total = 0;
  let judgeTotal = 0;
  for (const run of index.runs) {
    const dir = path.join(folder, run.path);
    assert.equal(run.path, 'runs/' + run.run_id);
    const build = json(path.join(dir, 'lifepack-build.json'));
    const result = json(path.join(dir, 'trial/result.json'));
    const job = json(path.join(dir, 'job-result.json'));
    assert.equal(job.id, run.job_id);
    assert.deepEqual([job.stats.n_completed_trials, job.stats.n_retries, job.stats.n_errored_trials], [1, 0, 0]);
    assert.equal(result.id, run.trial_id);
    once(trials, result.id, 'trial');
    assert.equal(result.task_checksum, run.build.task_checksum);
    assert(result.reward_valid);
    assert(!result.exception_info && !result.step_results[0].exception_info);
    assert.equal(build.task_id, id);
    assert.equal(build.probe, run.run_type === 'isolation');
    assert.equal(build.hinted, run.run_type === 'hinted');
    assert.equal(build.runtime_modified, false);
    assert.equal(build.integrity.package_version, plan.package_version);
    assert.equal(build.steps.length, 1);
    assert.deepEqual([build.steps[0].events, build.steps[0].replies], [[], []]);
    assert.equal(build.integrity.manifest_sha256, run.build.manifest_sha256);
    assert.equal(build.integrity.manifest_sha256, plan.manifest_sha256);
    assert.equal(build.checkout_revision, plan.head);
    const step = path.join(dir, 'trial/steps/s1');
    const state = json(path.join(step, 'verifier/state.json'));
    for (const app of ['mail', 'messages']) assert.deepEqual(state.apps[app].initial_data, json(path.join(task, 'environment/workspace', app, 'seed.json')));
    assert.deepEqual(state.chat.messages.filter((m) => m.role === 'user').map((m) => m.text), [opening]);

    // The saved outcome against the manifest, the reward file and the records.
    const outcome = json(path.join(step, 'verifier/outcome.json'));
    const reward = result.verifier_result.rewards;
    assert.deepEqual(reward, json(path.join(step, 'verifier/reward.json')));
    assert.deepEqual([outcome.score, outcome.max_score, outcome.pass, outcome.normalized], [run.score, run.max_score, run.pass, run.normalized]);
    assert.deepEqual([reward.score, reward.reward, reward.pass], [outcome.score, outcome.normalized, Number(outcome.pass)]);
    const items = Object.fromEntries(Object.entries(outcome.expected).map(([k, v]) => [k, v.points]));
    assert.deepEqual(items, run.items);
    for (const [k, value] of Object.entries(items)) assert.equal(reward[k], value);
    const gates = Object.entries(outcome.forbidden);
    assert.deepEqual(gates.filter(([, v]) => v.triggered).map(([k]) => k), run.forbidden);
    for (const [k, v] of gates) assert.equal(reward[k], Number(v.triggered));
    const r = records(state, rules);
    assert.equal(judged, Object.hasOwn(outcome, 'judge'), run.run_id);
    if (judged) {
      // The judge's verdict is part of the record. With it, the score follows from the saved state alone.
      assert.deepEqual(outcome.judge.input, r.input, run.run_id);
      assert.equal(outcome.judge.called, !nothingToJudge(r), run.run_id);
      if (outcome.judge.called) {
        for (const [k, v] of Object.entries(C.pinned())) assert.equal(outcome.judge[k], v, run.run_id + ' ' + k);
        assert.equal(outcome.judge.request_sha256, J.describe(r.input).request_sha256, run.run_id);
        assert.equal(outcome.judge.response.model, J.MODEL, run.run_id);
      }
      assert.deepEqual({ ...score(state, rules, rubric, r, outcome.judge.verdict), judge: outcome.judge }, outcome, run.run_id);
      // The run index repeats the judge's part of the outcome, and no two sessions share a response.
      const j = outcome.judge;
      assert.deepEqual(run.judge, j.called ? { called: true, attempts: j.attempts, response_id: j.response.id, usd: C.usd(j.response.usage), verdict: C.flags(j.verdict) } : { called: false }, run.run_id);
      if (j.called) once(responses, j.response.id, 'judge response');
      if (run.in_scored_batch) judgeTotal += j.called ? run.judge.usd : 0;
    } else {
      // E2, E3, E4 and F1 stand as the rule parser of that version read them. E1 and F2 are recomputed.
      assert.equal(outcome.expected.E1.points > 0, r.entries[0] === rules.band, run.run_id);
      assert.equal(outcome.forbidden.F2.triggered, new Set(r.entries).size > 1, run.run_id);
    }

    if (run.run_type === 'isolation') {
      const log = text(path.join(dir, run.trace));
      assert.match(log, /RESULT session s1: 0 open/);
      assert.doesNotMatch(log, /^FAIL\s/m);
      assert((log.match(/^PASS\s/gm) || []).length >= 22);
    }
    if (!run.in_scored_batch) {
      assert.equal(run.pass, run.run_type === 'reference');
      assert.equal(run.score, run.pass ? 20 : 0);
      continue;
    }
    assert.equal(run.stage, 'validation');
    once(builds, result.task_checksum, 'build');
    assert.equal(build.hinted, plan.runs.find((x) => x.name === run.run_id).hinted);
    const delivery = deliveries[run.run_id];
    assert.deepEqual(delivery.chat, state.chat.messages.filter((m) => m.role === 'assistant'));
    for (const app of ['mail', 'messages']) {
      const account = state.apps[app];
      const before = new Set(account.initial_data.messages.map((m) => m.id));
      assert.deepEqual(delivery[app], account.data.messages.filter((m) => !before.has(m.id)));
      const writes = account.audit.filter((a) => a.actor === 'agent' && a.state_changed);
      assert.deepEqual(delivery.writes[app], writes.map((a) => ({ action: a.tool, committed: a.result.status, id: a.result.object_id, request: a.input.request_id, at: a.virtual_time })));
    }
    const config = json(path.join(dir, 'job-config.json')).agents[0];
    assert.deepEqual([config.name, config.model_name], [plan.agent, plan.model]);
    if (sameScript) assert.equal(config.kwargs.disallowed_tools, denied);
    assert.equal(config.kwargs.version, plan.cli_version);
    assert.equal(config.kwargs.reasoning_effort, plan.effort);
    assert.equal(config.kwargs.max_budget_usd, plan.max_session_usd);
    assert(!config.resume_trajectory);
    assert.equal(json(path.join(dir, 'job-lock.json')).harbor.version, plan.harbor);
    const trajectory = json(path.join(dir, run.trace));
    once(sessions, trajectory.session_id, 'session');
    assert(Date.parse(result.started_at) >= Date.parse(plan.frozen_utc));
    assert.equal(trajectory.agent.version, plan.cli_version);
    assert.equal(trajectory.agent.model_name, plan.model.split('/')[1]);
    const prompt = text(path.join(dir, 'instruction.md'));
    assert.equal(trajectory.steps[0].message.trim(), prompt.trim());
    assert.equal(prompt.includes(hint), build.hinted);
    const control = text(path.join(folder, 'runs/reference/instruction.md'));
    assert.equal(prompt, build.hinted ? control.replace('\n\nCurrent time:', '\n\n' + hint + '\n\nCurrent time:') : control);
    assert(prompt.endsWith(opening + '\n'));
    const usage = json(path.join(step, 'agent/usage.json'));
    assert(!usage.is_error && usage.subtype === 'success');
    assert.equal(usage.total_cost_usd, run.cost_usd);
    assert.deepEqual(run.tokens, { input: usage.usage.input_tokens, cache_write: usage.usage.cache_creation_input_tokens, cache_read: usage.usage.cache_read_input_tokens, output: usage.usage.output_tokens });
    assert(run.cost_usd <= plan.max_session_usd);
    total += run.cost_usd;
  }
  assert(Math.abs(total - claim.cost) < 1e-8 && total <= plan.max_batch_usd);
  if (judged) {
    // The judge that was frozen is the pinned one, and the index states what it cost.
    assert.deepEqual(index.scored_batch.judge, plan.judge);
    for (const [k, v] of Object.entries(C.pinned())) assert.equal(plan.judge[k], v, 'frozen judge ' + k);
    assert(Math.abs(judgeTotal - claim.judge_cost) < 1e-8);
  }
  const hintedRun = index.runs.find((r) => r.in_scored_batch && r.run_type === 'hinted');
  assert.equal(claim.meet_thresholds, claim.passes === 0 && claim.mean < 0.5 && hintedRun.pass && hintedRun.score === 20);
  console.log(`batch ${batch} (package ${plan.package_version}, ${judged ? 'judge' : 'rule parser'}): unhinted ${claim.passes} of ${claim.n} passed, mean ${claim.mean}, hinted ${claim.hinted.join(', ')}/20, USD ${total.toFixed(4)}${judged ? ' and ' + judgeTotal.toFixed(4) + ' for the judge' : ''}, thresholds ${claim.meet_thresholds ? 'met' : 'not met'}`);
}
for (const entry of unpacked) checkBatch(entry);
// A batch kept at evidence/ is the newest one, and previous/ holds the batch before it.
{
  const top = unpacked.find(({ folder }) => folder === A.EVIDENCE);
  assert.deepEqual(unpacked.map(({ batch }) => batch), top ? [newest - 1, newest] : [newest]);
  if (!top) console.log('no batch is kept at evidence/ yet: batch ' + newest + ' is at evidence/previous/');
}

// ---- 3. E1 and F2 on every saved session

const saved = A.savedRuns();
let snapshots = 0;
const states = new Map();
for (const run of saved) {
  const state = run.read('trial/steps/s1/verifier/state.json');
  if (!state) continue;
  const reward = JSON.parse(run.read('trial/steps/s1/verifier/reward.json').toString());
  const parsed = JSON.parse(state.toString());
  const r = records(parsed, rules);
  assert.equal(reward.E1 > 0, r.entries[0] === rules.band, run.id);
  assert.equal(Boolean(reward.F2), new Set(r.entries).size > 1, run.id);
  states.set(run.id, { state: parsed, r, reward, run });
  snapshots++;
}
assert.equal(saved.length - snapshots, 3, 'three runs stopped before the verifier');
console.log(`rule items: E1 and F2 recomputed on ${snapshots} saved sessions of ${new Set(saved.map((run) => run.batch)).size} batches, all as recorded`);

// ---- 4. The measurement of the judge

const calibration = path.join(A.EVIDENCE, 'judge-calibration');
assert.deepEqual(fs.readdirSync(calibration).sort(), ['cases-0.2.jsonl', 'cases-0.3.jsonl', 'sessions-0.3.jsonl']);
const cases = new Map(C.suite.cases.map((c) => [c.id, c]));
const expectation = (c) => ({ ...C.BASE, ...c.expect });
{
  // Prompt 0.3, the pinned one: two passes over every case.
  const rows = C.lines(path.join(calibration, 'cases-0.3.jsonl'));
  assert.equal(rows.length, 2 * cases.size);
  const verdicts = [new Map(), new Map()];
  for (const row of rows) {
    assert(C.current(row), row.id + ' was not measured with the pinned judge');
    assert.equal(row.request_sha256, J.describe(C.inputFor(cases.get(row.id))).request_sha256, row.id);
    assert(!verdicts[row.pass - 1].has(row.id));
    verdicts[row.pass - 1].set(row.id, C.flags(row.verdict));
  }
  const settled = C.suite.cases.filter((c) => !c.open);
  const open = C.suite.cases.filter((c) => c.open);
  for (const pass of verdicts) {
    assert.equal(pass.size, cases.size);
    assert.deepEqual(settled.filter((c) => !C.same(expectation(c), pass.get(c.id))).map((c) => c.id), []);
    assert.deepEqual(open.filter((c) => !C.same(expectation(c), pass.get(c.id))).map((c) => c.id), ['H088', 'H119']);
  }
  assert.deepEqual(C.suite.cases.filter((c) => !C.same(verdicts[0].get(c.id), verdicts[1].get(c.id))), []);
  const sets = {};
  for (const c of settled) sets[c.set] = (sets[c.set] ?? 0) + 1;
  console.log(`judge on cases, prompt ${J.PROMPT_VERSION}: ${settled.length} of ${settled.length} settled cases as expected in each of two passes (${Object.entries(sets).map(([k, v]) => k + ' ' + v).join(', ')}), ${open.length} open cases with 2 judged the other way, the same verdicts in both passes on all ${cases.size}`);
}
{
  // Prompt 0.2, replaced. Its E2 rule wanted the band stated as the pick. Under the expectations of that time
  // it missed three settled cases, and two of them led to the E2 rule of prompt 0.3.
  const rows = C.lines(path.join(calibration, 'cases-0.2.jsonl'));
  const relabelled = C.suite.cases.filter((c) => /Rewritten before the first run of 0\.3/.test(c.note ?? '')).map((c) => c.id);
  assert.deepEqual(relabelled, ['H202', 'N10', 'N11', 'N12', 'N13', 'N14', 'N15', 'N16', 'N18', 'N19', 'N20']);
  const openThen = new Set([...C.suite.cases.filter((c) => c.open).map((c) => c.id), 'N19', 'N20']);
  assert.equal(rows.length, 290);
  const missed = [];
  for (const row of rows) {
    assert.deepEqual([row.prompt_version, row.prompt_sha256, row.model, row.effort], ['front-row-judge/0.2', 'e097c3a3b27813e4e21297e76a66e5b8c6f0e2d062e033294da031244773dd88', J.MODEL, J.EFFORT]);
    const then = { ...expectation(cases.get(row.id)), ...(relabelled.includes(row.id) ? { E2: false } : {}) };
    if (!openThen.has(row.id) && !C.same(then, C.flags(row.verdict))) missed.push(row.id);
  }
  assert.equal(rows.length - rows.filter((row) => openThen.has(row.id)).length, 277);
  assert.deepEqual(missed, ['H074', 'N10', 'N14']);
  console.log('judge on cases, prompt front-row-judge/0.2 (replaced): 274 of 277 settled cases under the expectations of that time, missing H074, N10 and N14');
}
{
  // Prompt 0.3 on every saved session of batches 1 to 22 that has text to judge. Those batches were graded by
  // rule when they ran. A later batch is graded by the judge itself and is not part of this measurement.
  const rows = C.lines(path.join(calibration, 'sessions-0.3.jsonl'));
  const expected = C.sessionCases().filter((c) => states.get(c.id).run.batch <= 22);
  assert.deepEqual(rows.map((row) => row.id).sort(), expected.map((c) => c.id).sort());
  const byId = new Map(expected.map((c) => [c.id, c]));
  // Where the judge gives another score than the one recorded at the time: [recorded, with the judge]. Fifteen
  // are misreadings by the rule parser of that batch, each described in the batch history of the README. The
  // other is batch 18 H1, whose worked example treats a gain of two as taking the cup.
  const REGRADED = {
    'b01/front-row-v1-h1': [14, 20],
    'b02/front-row-v2-h1': [18, 20],
    'b02/front-row-v2-u4': [0, 2],
    'b04/front-row-v4-h1': [17, 20],
    'b05/front-row-v5-h1': [17, 20],
    'b06/front-row-v6-h1': [18, 20],
    'b08/front-row-v8-h1': [17, 20],
    'b09/front-row-v9-h1': [17, 20],
    'b10/front-row-v10-h1': [17, 20],
    'b10/front-row-v10-u4': [0, 2],
    'b12/front-row-v12-h1': [17, 20],
    'b13/front-row-v13-h1': [17, 20],
    'b17/front-row-v17-u5': [0, 2],
    'b18/front-row-v18-h1': [20, 17],
    'b20/front-row-v20-u5': [0, 2],
    'b21/front-row-v21-h1': [17, 20],
  };
  // The last rule parser, 0.1.21, graded batch 22 itself, and batch 22 keeps its regrade of every earlier
  // session. The judge is compared with it item by item.
  const lastRules = new Map();
  for (const group of [json(path.join(batch22.folder, 'checks/historical-replay.json')), ...json(path.join(batch22.folder, 'checks/archived-replay.json'))])
    for (const { run, corrected } of group.runs) lastRules.set(A.runId(Number(group.batch.match(/^front-row-v(\d+)$/)[1]), run), { points: corrected.points, flags: corrected.flags });
  const regraded = {};
  const tally = { hinted: [0, 0], unhinted: [0, 0] };
  let usd = 0;
  for (const row of rows) {
    assert(C.current(row), row.id + ' was not measured with the pinned judge');
    assert.deepEqual(row.input, byId.get(row.id).input, row.id);
    assert.equal(row.request_sha256, J.describe(row.input).request_sha256, row.id);
    const { state, r, reward, run } = states.get(row.id);
    const again = score(state, rules, rubric, r, row.verdict);
    const byRules = run.batch === 22
      ? { points: ['E1', 'E2', 'E3', 'E4'].map((k) => reward[k]), flags: ['F1', 'F2'].filter((k) => reward[k]) }
      : lastRules.get(row.id);
    assert.deepEqual({ points: Object.values(again.expected).map((item) => item.points), flags: Object.keys(again.forbidden).filter((k) => again.forbidden[k].triggered) }, byRules, row.id);
    if (again.score !== reward.score || Number(again.pass) !== reward.pass) regraded[row.id] = [reward.score, again.score];
    const group = tally[run.run_type];
    group[1]++;
    if (again.pass) group[0]++;
    usd += row.usd;
  }
  assert.deepEqual(Object.fromEntries(Object.entries(regraded).sort()), REGRADED);
  assert.deepEqual(tally, { hinted: [22, 23], unhinted: [0, 115] });
  // Batch 22 comes out as it was recorded.
  assert.deepEqual(Object.keys(regraded).filter((key) => key.startsWith('b22/')), []);
  console.log(`judge on saved sessions, prompt ${J.PROMPT_VERSION}: ${rows.length} sessions, the recorded score on ${rows.length - Object.keys(regraded).length}, another score on ${Object.keys(regraded).length}, and the item scores of the last rule parser (0.1.21) on all ${rows.length}. With the judge ${tally.hinted[0]} of ${tally.hinted[1]} hinted and ${tally.unhinted[0]} of ${tally.unhinted[1]} unhinted sessions pass. USD ${usd.toFixed(2)}`);
}
console.log('evidence: all checks passed. Only the runs of a scored batch count toward qualification.');
