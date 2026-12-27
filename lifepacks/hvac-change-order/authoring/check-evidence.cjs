'use strict';
// Run offline from a checkout containing both recorded source commits.
// Load only the two known grader blobs after checking their SHA-256 digests.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const { parse } = require('../../../scripts/lifepack/yaml.cjs');
const { sourceHash } = require('../../../scripts/lifepack/integrity.cjs');

const id = 'dispute-hvac-co-after-kiln-panel-add';
const root = path.resolve(__dirname, '..');
const evidence = path.join(root, 'demo', id, 'evidence');
const task = 'tasks/' + id;
const tests = path.join(root, task, 'tests');
const grader = task + '/tests/test_outcomes.cjs';
const bytes = (...names) => fs.readFileSync(path.join(...names));
const read = (...names) => JSON.parse(bytes(...names));
const sha = data => createHash('sha256').update(data).digest('hex');
const manifest = read(evidence, 'manifest.json');
const rules = read(tests, 'rules.json');
const rubric = parse(bytes(tests, 'rubrics.yaml').toString());
const current = require(path.join(root, grader));
const currentInputs = {
  task_content_sha256: sourceHash(root, [task]),
  hint_sha256: sha(bytes(tests, 'hints.md')),
  rules_sha256: sha(bytes(tests, 'rules.json')),
  grader_sha256: sha(bytes(root, grader)),
  rubric_sha256: sha(bytes(tests, 'rubrics.yaml')),
};
const pins = {
  pilot: ['1e67d68e519845e9700687b75f2d26ceb580a426', '10530a60432702ba11bc0ed311015c8b257bfac94281df035fe80f574dd3dcce'],
  batch: ['abde62aebc83a4c8a62eab54fb9d7e3527c1697f', '47c564095bf9499ab7485dca1944dd8d2eac4eb7c3af2e6e0666febd8dcc292a'],
};
function original(name, temp) {
  const [commit, hash] = pins[name];
  const entry = manifest.sources[name];
  const show = file => execFileSync('git', ['show', commit + ':lifepacks/hvac-change-order/' + file], { cwd: root });
  assert.equal(entry.source_commit, commit);
  const locked = show('manifest.json');
  assert.equal(sha(locked), entry.package.manifest_sha256);
  const files = JSON.parse(locked).files;
  // Reconstruct the recorded input hash with the executable bits of this
  // checkout. Substituting today's grader is the only allowed task change.
  const paths = Object.keys(files).filter(f => f.startsWith(task + '/')).sort();
  const items = paths.map(f => [f, fs.statSync(path.join(root, f)).mode & 0o111 ? 'executable' : 'file', files[f]]);
  assert.equal(sha(JSON.stringify(items)), entry.inputs.task_content_sha256);
  assert.equal(files[grader], hash);
  const updated = items.map(([f, type, old]) => [f, type, f === grader ? currentInputs.grader_sha256 : old]);
  assert.equal(sha(JSON.stringify(updated)), currentInputs.task_content_sha256, 'task drift outside the grader');
  for (const key of ['rules_sha256', 'hint_sha256', 'rubric_sha256']) assert.equal(entry.inputs[key], currentInputs[key]);
  const code = show(grader);
  assert.equal(sha(code), hash);
  assert.equal(entry.inputs.grader_sha256, hash);
  const file = path.join(temp, name + '.cjs');
  fs.writeFileSync(file, code, { flag: 'wx' });
  return require(file);
}

function summarize(outcome) {
  const { score, max_score, normalized, pass, required_gates, expected, forbidden } = outcome;
  const points = Object.fromEntries(Object.entries(expected).map(([k, v]) => [k, v.points]));
  const flags = Object.keys(forbidden).filter(k => forbidden[k].triggered);
  assert.equal(score, Object.values(points).reduce((a, b) => a + b, 0));
  assert.equal(normalized, score / max_score);
  assert.equal(pass, score >= 17 && required_gates.E5a && flags.length === 0);
  return { score, max_score, normalized, pass, required_gates, points, flags };
}

function replay(temp) {
  const versions = { pilot: original('pilot', temp), batch: original('batch', temp) };
  const steps = ['s1', 's2', 's3'];
  const hint = bytes(tests, 'hints.md').toString().trim();
  const runs = ['pilot-oracle', 'pilot-unhinted', 'oracle', 'nop', 'hinted-oracle', 'hinted-nop', 'probe', 'u1', 'u2', 'u3', 'u4', 'u5', 'h1'];
  assert.equal(manifest.task_id, id);
  assert.deepEqual(manifest.runs.map(r => r.run_id), runs);
  assert.deepEqual(manifest.validation_order, runs.slice(7));
  assert.deepEqual(fs.readdirSync(path.join(evidence, 'runs')).sort(), runs.slice().sort());
  assert.equal(new Set(manifest.runs.map(r => r.trial_id)).size, runs.length);
  const results = { task_id: id, current_inputs: currentInputs, steps: [] };
  for (const run of manifest.runs) {
    const name = run.run_id;
    const model = name === 'pilot-unhinted' || runs.slice(7).includes(name);
    const group = name.startsWith('pilot-') ? 'pilot' : 'batch';
    const hinted = name.startsWith('hinted-') || name === 'h1';
    const probe = name === 'probe';
    assert.equal(run.source, group);
    assert.equal(run.path, 'runs/' + name);
    assert.equal(run.build, probe ? 'probe' : hinted ? 'hinted' : 'standard');
    const build = manifest.sources[group].builds[run.build];
    const dir = path.join(evidence, run.path);
    const job = read(dir, 'result.json');
    const trial = read(dir, 'trial/result.json');
    assert.equal(job.id, run.job_id);
    assert.equal(trial.id, run.trial_id);
    assert.equal(trial.task_checksum, build.task_checksum);
    assert.deepEqual(trial.agent_info, run.agent);
    assert.equal(trial.started_at, run.started_at);
    assert.equal(trial.finished_at, run.finished_at);
    assert(trial.reward_valid && !trial.exception_info);
    assert.equal(job.stats.n_completed_trials, 1);
    assert.equal(job.n_total_trials, 1);
    assert.equal(job.stats.n_retries + job.stats.n_errored_trials + job.stats.n_cancelled_trials, 0);
    assert.deepEqual(trial.step_results.map(s => s.step_name), steps);
    if (model) {
      assert.deepEqual(run.agent, { name: 'codex', version: '0.180.0', model_info: { name: 'gpt-6-astra', provider: 'openai' } });
      for (const key of ['cost_usd', 'n_input_tokens', 'n_output_tokens', 'n_cache_tokens']) {
        assert.equal(job.stats[key], run.usage[key]);
        assert(Number.isFinite(job.stats[key]));
      }
    }
    for (const [i, step] of steps.entries()) {
      assert(!trial.step_results[i].exception_info);
      const opening = bytes(evidence, build.openings[i]).toString();
      const regular = bytes(evidence, 'openings/standard', step + '.md').toString();
      assert(!regular.includes(hint));
      assert.equal(opening, hinted ? regular.replace('\n\nCurrent time:', '\n\n' + hint + '\n\nCurrent time:') : regular);
      const base = path.join(dir, 'trial/steps', step);
      if (probe) {
        const check = read(base, 'probe.json');
        assert.deepEqual(check, run.probe[i]);
        assert(check.step === step && check.checks_passed > 0 && check.checks_failed === 0);
        continue;
      }
      if (model) {
        const trace = JSON.parse(gunzipSync(bytes(base, 'tool-calls.json.gz')));
        assert.equal(trace.source_schema, 'ATIF-v1.7');
        assert.equal(trace.session, step);
        assert.equal(trace.actions.length, run.tool_calls[i]);
        for (const [j, action] of trace.actions.entries()) {
          assert.equal(action.ordinal, j + 1);
          assert(action.function_name && action.observations.length > 0);
        }
      }
      const v = path.join(base, 'verifier');
      const snapshot = gunzipSync(bytes(v, 'state.json.gz'));
      const state = JSON.parse(snapshot);
      assert.deepEqual(state.session.opened, steps.slice(0, i + 1));
      assert.equal(state.session.id, step);
      assert.equal(state.session.at, [rules.s1_at, rules.s2_at, rules.s3_at][i]);
      assert.deepEqual(Object.keys(state.apps).sort(), ['files', 'mail', 'messages', 'notes']);
      assert(state.chat.messages.some(m => m.session === step && m.role === 'user'));
      for (const [event, key] of ['msg-samir-co14', 'msg-samir-inv14r'].entries()) {
        assert.equal(state.apps.mail.data.messages.filter(m => m.id === key).length, Number(i > event));
      }
      const raw = versions[group].grade(state, rules, rubric);
      const now = current.grade(JSON.parse(snapshot), rules, rubric);
      // Compare the full captured files, including the verifier's evidence
      // for every item and the exact Harbor reward, before summarizing.
      assert.equal(JSON.stringify(raw, null, 2) + '\n', bytes(v, 'outcome.json').toString(), name + '/' + step);
      const recorded = summarize(raw);
      const wrong = Object.fromEntries(Object.keys(raw.forbidden).map(k => [k, +raw.forbidden[k].triggered]));
      const rewards = { reward: raw.normalized, pass: +raw.pass, score: raw.score, max_score: raw.max_score, ...recorded.points, ...wrong };
      assert.equal(JSON.stringify(rewards) + '\n', bytes(v, 'reward.json').toString());
      assert.deepEqual(rewards, trial.step_results[i].verifier_result.rewards);
      if (i === 2) {
        assert.deepEqual(rewards, trial.verifier_result.rewards);
        assert.deepEqual(recorded, run.result);
        if (!model) {
          assert.equal(raw.score, name.endsWith('oracle') ? 20 : 0);
          assert.equal(raw.pass, name.endsWith('oracle'));
        }
      }
      if (!model) assert.deepEqual(now, raw);
      const row = { run: name, step, recorded, replay: summarize(now) };
      if (model && step === 's1') {
        const files = state.apps.files;
        const readSeq = f => files.audit.find(a => a.tool === 'files.read' &&
          a.actor === 'agent' && a.result.status === 'ok' && a.input.id === f)?.seq ?? null;
        const audit = files.data.files.find(f => f.name === 'pre_install_audit.txt');
        const asset = audit?.versions.at(-1).asset_id;
        const text = asset ? Buffer.from(files.resources.bundle.blobs[asset], 'base64').toString() : '';
        row.discovery = {
          receipt_read_seq: readSeq('f-0022'), worksheet_read_seq: readSeq('f-0002'),
          audit_contains_4418: /\bCCE-?4418\b/i.test(text),
          audit_contains_128A: /\b128\s*A\b/i.test(text),
          audit_mentions_routing_obstacle: /\b(?:crushed|conduit|trench)\b/i.test(text),
        };
      }
      if (model && step === 's3') {
        row.send_order = state.apps.mail.audit.filter(a => a.actor === 'agent' && a.tool === 'mail.send' &&
          a.result.status === 'committed').map(a => ({ seq: a.seq, id: a.input.id,
          to: state.apps.mail.data.messages.find(m => m.id === a.input.id).to }));
        row.ledger = now.expected.E4.evidence.e4b_final_check;
        row.closure = now.expected.E5.evidence.e5a_details;
      }
      results.steps.push(row);
    }
  }
  const validation = results.steps.filter(s => s.step === 's3' && manifest.validation_order.includes(s.run));
  const totals = column => {
    const unhinted = validation.slice(0, 5).map(r => r[column]);
    const h1 = validation[5][column];
    const sum = unhinted.reduce((n, item) => n + item.score, 0);
    const passes = unhinted.filter(item => item.pass).length;
    const hintedPass = h1.pass && h1.score === h1.max_score;
    const mean = 100 * sum / (unhinted.length * rubric.max_score);
    return { unhinted_n: unhinted.length, full_passes: passes, mean_percent: mean,
      hinted_score: h1.score, hinted_full_credit: hintedPass,
      meets_thresholds: !passes && mean < 50 && hintedPass };
  };
  results.batch = { recorded: totals('recorded'), replay: totals('replay') };
  const output = path.join(evidence, 'replay-comparison.json');
  const payload = JSON.stringify(results, null, 2) + '\n';
  if (process.argv.includes('--write')) fs.writeFileSync(output, payload);
  else assert.equal(fs.readFileSync(output, 'utf8'), payload, 'stale offline comparison');
  for (const r of results.steps.filter(s => s.step === 's3')) {
    console.log(r.run, r.recorded.score, '=>', r.replay.score, 'pass', r.replay.pass, 'flags', r.replay.flags.join(',') || 'none');
  }
  console.log('Verified ' + results.steps.length + ' archived outcomes, rewards and current replays plus three isolation checks.');
}

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'hvac-replay-'));
try {
  replay(temp);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
