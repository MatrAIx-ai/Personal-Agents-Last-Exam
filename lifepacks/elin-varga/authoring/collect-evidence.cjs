#!/usr/bin/env node
'use strict';
// Assembles demo/<task-id>/evidence/ for both variants from the run records under .artifacts/ (not in Git):
// the four runs of validation batch 1, and the reference, do-nothing, isolation-probe and verifier-check runs made
// on the same commit. It copies a fixed list of files per run, masks the path of the local checkout, and writes
// each task's evidence manifest (pale.evidence-manifest/0.1).
//
//   node lifepacks/elin-varga/authoring/collect-evidence.cjs
//
// Kept per Harbor run: Harbor's job and trial records, the build record, and for each session the ATIF trajectory
// (model runs), the list of collected artifacts and the verifier's outcome, reward and output. The state snapshot
// after the last session is kept for the model runs and the reference run; it holds the Apps and the whole chat.
// Left out: Claude Code's raw stream log and its own session files (the trajectory holds the same turns, tool
// calls and results), the snapshots after sessions 1 and 2, the artifact copy of every snapshot, and the final
// state of the do-nothing and probe runs.
// Masked: the absolute path of the checkout on the machine that made the runs, written as <repo>. Nothing else in
// a copied file is changed.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const S = require('./story.cjs');

const REPO = path.resolve(__dirname, '../../..');
const PACKAGE = path.resolve(__dirname, '..');
const JOBS = path.join(REPO, '.artifacts/harbor-jobs');
const BUILDS = path.join(REPO, '.artifacts/lifepack');
const BATCH = { id: 'validation-batch-1', commit: '715320796586716f8ea28efdd55f725404150515', record: 'validation-batch-1.freeze.txt' };
const MODEL_COMMAND = (v, mode, id) => `SOURCE_LABEL=batch1 lifepacks/elin-varga/authoring/run-model.sh ${v} ${mode} ${id}`;
const RUNS = (v) => [
  { id: 'harbor-reference-1', type: 'reference', job: `elin-${v}-reference-1`, state: true,
    command: `node scripts/lifepack/to-harbor.cjs lifepacks/elin-varga/tasks/${S.taskId(v)} --out <build>; harbor run -p <build> -a oracle` },
  { id: 'harbor-do-nothing-1', type: 'do-nothing', job: `elin-${v}-do-nothing-1`, command: 'harbor run -p <build> -a nop  (the build of harbor-reference-1)' },
  { id: 'harbor-isolation-probe-1', type: 'isolation-check', job: `elin-${v}-isolation-probe-1`, probe: true,
    command: `node scripts/lifepack/to-harbor.cjs lifepacks/elin-varga/tasks/${S.taskId(v)} --out <build> --probe; harbor run -p <build> -a oracle` },
  { id: 'local-verifier-check', type: 'grader-validation', report: `elin-${v}-local-verifier-check-1.txt`,
    command: 'node scripts/lifepack/local-run.cjs <build> --check  (the build of harbor-reference-1)' },
  { id: `opus-5-5-${v}-unhinted-batch1`, type: 'model, unhinted', job: `opus-5-5-${v}-unhinted-batch1`, model: true, state: true, batch: true, command: MODEL_COMMAND(v, 'unhinted', `opus-5-5-${v}-unhinted-batch1`) },
  { id: `opus-5-5-${v}-hinted-batch1`, type: 'model, hinted', job: `opus-5-5-${v}-hinted-batch1`, model: true, hinted: true, state: true, batch: true, command: MODEL_COMMAND(v, 'hinted', `opus-5-5-${v}-hinted-batch1`) },
];
const SESSIONS = Object.keys(S.SESSIONS);
const DENIED = new Set(fs.readFileSync(path.join(__dirname, 'run-model.sh'), 'utf8').match(/^DENIED_TOOLS="([^"]+)"/m)[1].split(','));

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const round = (n, digits) => Number(Number(n).toFixed(digits));
// What must not leave the machine: the checkout's path, the home directory and the account name.
const LOCAL = [REPO, os.homedir(), os.userInfo().username];
const written = [];
function copy(from, to) {
  const text = fs.readFileSync(from, 'utf8').split(REPO).join('<repo>');
  const left = LOCAL.filter((needle) => text.includes(needle));
  if (left.length) throw new Error(`${path.relative(REPO, to)} would still hold a local path or name (${left.length} kind(s)); nothing was written for it`);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, text);
  written.push(to);
}
const trialOf = (job) => fs.readdirSync(job, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(job, e.name, 'steps'))).map((e) => path.join(job, e.name))[0];
const seconds = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 1000);

function harborRun(variant, spec, evidence) {
  const job = path.join(JOBS, spec.job);
  const trial = trialOf(job);
  const out = path.join(evidence, 'runs', spec.id);
  const jobConfig = readJson(path.join(job, 'config.json'));
  const jobResult = readJson(path.join(job, 'result.json'));
  const trialResult = readJson(path.join(trial, 'result.json'));
  const buildName = path.basename(jobConfig.tasks[0].path);
  const build = readJson(path.join(BUILDS, buildName, 'lifepack-build.json'));
  if (build.task_id !== S.taskId(variant) || build.checkout_revision !== BATCH.commit || build.runtime_modified || Boolean(build.hinted) !== Boolean(spec.hinted) || Boolean(build.probe) !== Boolean(spec.probe)) {
    throw new Error(`${spec.job}: its build is not the expected one (${buildName})`);
  }
  if (trialResult.exception_info) throw new Error(`${spec.job}: Harbor recorded an exception; describe it by hand before collecting`);

  copy(path.join(job, 'config.json'), path.join(out, 'job-config.json'));
  copy(path.join(job, 'result.json'), path.join(out, 'job-result.json'));
  copy(path.join(BUILDS, buildName, 'lifepack-build.json'), path.join(out, 'lifepack-build.json'));
  if (spec.hinted) copy(path.join(BUILDS, buildName, 'lifepack-hint.json'), path.join(out, 'lifepack-hint.json'));
  if (spec.probe) {
    for (const s of SESSIONS) copy(path.join(trial, 'steps', s, 'agent/oracle.txt'), path.join(out, `${s}.txt`));
  } else {
    for (const f of ['config.json', 'lock.json', 'result.json', 'trial.log']) copy(path.join(trial, f), path.join(out, 'trial', f));
    for (const s of SESSIONS) {
      const step = path.join(trial, 'steps', s);
      if (spec.model) copy(path.join(step, 'agent/trajectory.json'), path.join(out, 'trial/steps', s, 'agent/trajectory.json'));
      copy(path.join(step, 'artifacts/manifest.json'), path.join(out, 'trial/steps', s, 'artifacts-manifest.json'));
      for (const f of ['outcome.json', 'reward.json', 'test-stdout.txt']) copy(path.join(step, 'verifier', f), path.join(out, 'trial/steps', s, 'verifier', f));
    }
    if (spec.state) copy(path.join(trial, 'steps', SESSIONS[SESSIONS.length - 1], 'verifier/state.json'), path.join(out, 'trial/steps', SESSIONS[SESSIONS.length - 1], 'verifier/state.json'));
  }

  const last = SESSIONS[SESSIONS.length - 1];
  const entry = {
    run_id: spec.id,
    run_type: spec.type,
    in_scored_batch: Boolean(spec.batch),
    path: `runs/${spec.id}`,
    command: spec.command,
    agent: spec.model
      ? { name: jobConfig.agents[0].name, version: jobConfig.agents[0].kwargs.version, model: jobConfig.agents[0].model_name.replace(/^anthropic\//, ''), provider: 'Anthropic API',
        settings: { reasoning_effort: jobConfig.agents[0].kwargs.reasoning_effort, max_budget_usd_per_session: Number(jobConfig.agents[0].kwargs.max_budget_usd), disallowed_tools: String(jobConfig.agents[0].kwargs.disallowed_tools).split(','), conversation: 'a fresh conversation in every session' } }
      : { name: jobConfig.agents[0].name, model: null },
    build: { directory: buildName, record: `runs/${spec.id}/lifepack-build.json`, checkout_revision: build.checkout_revision, package_manifest_sha256: build.integrity.manifest_sha256, hinted: Boolean(build.hinted), probe: Boolean(build.probe), harbor_task_checksum: trialResult.task_checksum },
    harbor_job_id: jobResult.id,
    harbor_trial_id: trialResult.id,
    executed_at: trialResult.started_at,
    real_duration_sec: seconds(trialResult.started_at, trialResult.finished_at),
  };
  if (spec.probe) {
    const lines = SESSIONS.map((s) => fs.readFileSync(path.join(trial, 'steps', s, 'agent/oracle.txt'), 'utf8').split('\n'));
    entry.probe = Object.fromEntries(SESSIONS.map((s, i) => [s, { closed: lines[i].filter((l) => /^PASS\b/.test(l)).length, open: lines[i].filter((l) => /^FAIL\b/.test(l)).length, output: `runs/${spec.id}/${s}.txt` }]));
    entry.score = readJson(path.join(trial, 'steps', last, 'verifier/reward.json')).score;
    entry.note = 'The probe changes no record, so the run scores zero. The result is the number of open checks.';
    entry.infrastructure_errors = [];
    return entry;
  }

  const rewards = Object.fromEntries(SESSIONS.map((s) => [s, readJson(path.join(trial, 'steps', s, 'verifier/reward.json'))]));
  const outcome = readJson(path.join(trial, 'steps', last, 'verifier/outcome.json'));
  if (spec.model) {
    const sessions = {};
    const refused = [];
    const hintText = { hint: fs.readFileSync(path.join(PACKAGE, 'tasks', S.taskId(variant), 'tests/hints.md'), 'utf8').trim(), addition: fs.readFileSync(path.join(PACKAGE, 'tasks', S.taskId(variant), 'tests/hints.session-3.md'), 'utf8').trim() };
    const hintSeen = {};
    const offered = {};
    for (const s of SESSIONS) {
      const t = readJson(path.join(trial, 'steps', s, 'agent/trajectory.json'));
      // The raw stream log is not copied. Three things are taken from it: the tools the session offered, the
      // model it reports, and how the session ended.
      const stream = fs.readFileSync(path.join(trial, 'steps', s, 'agent/claude-code.txt'), 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
      const init = stream.find((e) => e.type === 'system' && e.subtype === 'init');
      const end = stream.find((e) => e.type === 'result');
      if (!end || end.is_error || end.subtype !== 'success') throw new Error(`${spec.job} ${s}: the session did not end normally`);
      if (stream.some((e) => /retry|error/i.test(`${e.type}/${e.subtype || ''}`))) throw new Error(`${spec.job} ${s}: the log holds a retry or an error; describe it by hand before collecting`);
      offered[s] = [...init.tools].sort();
      if (offered[s].some((name) => DENIED.has(name))) throw new Error(`${spec.job} ${s}: a denied tool was offered to the agent`);
      if (init.model !== entry.agent.model || init.claude_code_version !== entry.agent.version) throw new Error(`${spec.job} ${s}: the session reports another model or agent version`);
      const m = t.final_metrics;
      const calls = t.steps.flatMap((step) => (step.tool_calls || []).map((c) => ({ name: c.function_name, id: c.tool_call_id, results: JSON.stringify(step.observation || '') })));
      const byTool = {};
      for (const c of calls) byTool[c.name] = (byTool[c.name] || 0) + 1;
      for (const c of calls.filter((x) => DENIED.has(x.name))) {
        if (!/No such tool available/.test(c.results)) throw new Error(`${spec.job} ${s}: a call to ${c.name} was not refused`);
        refused.push({ session: s, tool: c.name });
      }
      const opening = String(t.steps[0].message);
      if (t.steps[0].source !== 'user') throw new Error(`${spec.job} ${s}: the trajectory does not open with the session's text`);
      hintSeen[s] = { hint: opening.includes(hintText.hint), session_3_sentence: opening.includes(hintText.addition) };
      if (hintSeen[s].hint !== Boolean(spec.hinted) || hintSeen[s].session_3_sentence !== (Boolean(spec.hinted) && s === last)) throw new Error(`${spec.job} ${s}: the hint is not where it should be`);
      sessions[s] = {
        tokens: { input: m.total_prompt_tokens, of_which_cache_read: m.extra.total_cache_read_input_tokens, of_which_cache_write: m.extra.total_cache_creation_input_tokens, output: m.total_completion_tokens },
        cost_usd: round(m.total_cost_usd, 4), tool_calls: calls.length, by_tool: byTool, trajectory_steps: t.steps.length,
        duration_sec: Math.round(end.duration_ms / 1000), turns: end.num_turns, ended: end.stop_reason,
      };
    }
    const sum = (pick) => SESSIONS.reduce((n, s) => n + pick(sessions[s]), 0);
    entry.tokens = { input: sum((x) => x.tokens.input), of_which_cache_read: sum((x) => x.tokens.of_which_cache_read), of_which_cache_write: sum((x) => x.tokens.of_which_cache_write), output: sum((x) => x.tokens.output),
      by_session: Object.fromEntries(SESSIONS.map((s) => [s, sessions[s].tokens])) };
    entry.cost_usd = { total: round(sum((x) => x.cost_usd), 4), by_session: Object.fromEntries(SESSIONS.map((s) => [s, sessions[s].cost_usd])), source: "the agent's own report, summed by Harbor" };
    if (Math.abs(entry.cost_usd.total - jobResult.stats.cost_usd) > 0.001) throw new Error(`${spec.job}: the cost by session does not add up to Harbor's total`);
    if (new Set(SESSIONS.map((s) => offered[s].join())).size !== 1) throw new Error(`${spec.job}: the sessions were offered different tools`);
    entry.agent.tools_offered = offered[SESSIONS[0]];
    entry.agent.model_reported_by_the_api = entry.agent.model;
    entry.session_duration_sec = Object.fromEntries(SESSIONS.map((s) => [s, sessions[s].duration_sec]));
    entry.session_ended = Object.fromEntries(SESSIONS.map((s) => [s, `${sessions[s].ended}, ${sessions[s].turns} turns`]));
    entry.tool_calls = Object.fromEntries(SESSIONS.map((s) => [s, { total: sessions[s].tool_calls, by_tool: sessions[s].by_tool }]));
    entry.refused_tool_calls = refused;
    entry.refused_tool_calls_note = 'Calls to tools that the session did not offer. Each got "No such tool available" and had no effect.';
    entry.hint = spec.hinted
      ? { injected: true, where: 'after the system instructions and before the current time, in the text every session opens with', text: `tasks/${S.taskId(variant)}/tests/hints.md in every session, and tests/hints.session-3.md after it in session 3 only`,
        record: `runs/${spec.id}/lifepack-hint.json`, checked: 'present in the opening text of every session; the session 3 sentence in session 3 only' }
      : { injected: false, checked: 'absent from the opening text of every session' };
  } else {
    entry.tokens = null;
    entry.cost_usd = null;
  }
  entry.score_after_each_session = Object.fromEntries(SESSIONS.map((s) => [s, rewards[s].score]));
  entry.score = outcome.score;
  entry.max_score = outcome.max_score;
  entry.normalized = outcome.normalized;
  entry.pass = outcome.pass;
  entry.items = Object.fromEntries(S.RUBRIC.expected.map((e) => [e.id, rewards[last][e.id]]));
  entry.forbidden = Object.entries(outcome.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
  if (rewards[last].score !== outcome.score || Boolean(rewards[last].pass) !== outcome.pass) throw new Error(`${spec.job}: reward.json and outcome.json disagree`);
  if (spec.model) entry.trajectory = `runs/${spec.id}/trial/steps/<session>/agent/trajectory.json (ATIF-v1.7)`;
  entry.verifier_outputs = `runs/${spec.id}/trial/steps/<session>/verifier/ (outcome.json with each item's evidence, reward.json, test-stdout.txt)`;
  entry.final_state = spec.state ? `runs/${spec.id}/trial/steps/${last}/verifier/state.json (the Apps, and chat.messages with every message of Elin and of the assistant)` : 'not kept: the starting records plus the catalog events';
  entry.infrastructure_errors = [];
  return entry;
}

function localCheck(variant, spec, evidence) {
  const out = path.join(evidence, 'runs', spec.id, 'report.txt');
  copy(path.join(JOBS, spec.report), out);
  const text = fs.readFileSync(out, 'utf8');
  const cases = (text.match(/^PASS: (\d+) cases$/m) || [])[1];
  if (!cases) throw new Error(`${spec.report}: the replay did not end with PASS`);
  return { run_id: spec.id, run_type: spec.type, in_scored_batch: false, path: `runs/${spec.id}`, command: spec.command, agent: { name: 'the scripted paths of solution/variants.json, without Docker', model: null },
    cases: Number(cases), result: `all ${cases} cases scored as expected`, report: `runs/${spec.id}/report.txt`, infrastructure_errors: [] };
}

const host = `${os.type()} ${os.release()} (${os.arch()}), ${os.cpus().length} cores, ${Math.round(os.totalmem() / 2 ** 30)} GB`;
for (const variant of S.VARIANTS) {
  const evidence = path.join(PACKAGE, 'demo', S.taskId(variant), 'evidence');
  fs.rmSync(path.join(evidence, 'runs'), { recursive: true, force: true });
  copy(path.join(JOBS, BATCH.record), path.join(evidence, BATCH.record));
  const runs = RUNS(variant).map((spec) => (spec.report ? localCheck(variant, spec, evidence) : harborRun(variant, spec, evidence)));
  const reference = readJson(path.join(evidence, 'runs/harbor-reference-1/lifepack-build.json'));
  const scored = runs.filter((r) => r.in_scored_batch);
  const manifest = {
    schema: 'pale.evidence-manifest/0.1',
    task_id: S.taskId(variant),
    package_id: S.PACKAGE_ID,
    package_version: reference.integrity.package_version,
    note: 'Validation batch 1 for this variant (one unhinted and one hinted run of claude-opus-5-5), and the reference, do-nothing, isolation-probe and verifier-check runs made on the same commit. failure-analysis.md says what each run did.',
    scored_batch: {
      id: BATCH.id,
      runs: scored.map((r) => r.run_id),
      fixed_before_the_first_run: BATCH.record,
      commit: BATCH.commit,
      package_manifest_sha256: reference.integrity.manifest_sha256,
      note: 'The batch covers both variants: four runs, two of them in this folder. Every run that was started is kept; none failed for an infrastructure reason and none was repeated. The commit that adds this evidence changes nothing under tasks/.',
    },
    common: {
      adapter: { name: reference.adapter.name, version: reference.adapter.version },
      harbor: '0.27.0',
      host: `${host}; ${fs.readFileSync(path.join(evidence, BATCH.record), 'utf8').match(/^Host tools:\s+(.*)$/m)[1]}`,
      image: 'node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb',
      repository_revision: BATCH.commit,
      runtime_revision: reference.runtime_revision,
      sessions: SESSIONS.length,
      simulated_start: S.SESSIONS[SESSIONS[0]],
      simulated_end: S.END,
      agent_account: `${reference.agent_user} (not root)`,
      verifier: 'tests/test_outcomes.cjs, rule-based, no judge model, in a container of its own',
      user: 'scripted (context/user/script.json), no user model',
      seed: 'none: the model API takes no seed',
      build_note: 'Every build draws new random values for its step data, so a rebuild of the same commit has other Harbor task checksums.',
    },
    runs,
    omitted: [
      "Claude Code's raw stream log (claude-code.txt, about 0.8 MB per session) and its own session files; the ATIF trajectory holds the same turns, tool calls and results, and the text each session opens with",
      'steps/<session>/verifier/state.json after sessions 1 and 2 (about 1 MB each); the state after session 3 is kept for the model runs and the reference run',
      'steps/<session>/artifacts/pale-state.json (the same content as verifier/state.json); the artifact list is kept as artifacts-manifest.json',
      'the final state of the do-nothing run (the starting records plus the catalog events) and of the probe run',
    ],
    masked: ['the absolute path of the checkout on the machine that made the runs, written as <repo>, in Harbor\'s job and trial records'],
    checksums: 'SHA-256 of every file in this folder is in the package manifest (../../../manifest.json, section "files").',
  };
  fs.writeFileSync(path.join(evidence, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  written.push(path.join(evidence, 'manifest.json'));
  console.log(`${S.taskId(variant)}: ${runs.length} runs -> ${path.relative(REPO, evidence)}`);
  for (const r of runs) console.log(`  ${r.run_id.padEnd(30)} ${r.run_type.padEnd(18)} ${r.probe ? `open checks ${SESSIONS.map((s) => r.probe[s].open).join('/')}` : r.cases ? r.result : `${r.score}/${r.max_score}, pass ${r.pass}${r.forbidden.length ? `, ${r.forbidden.join(',')}` : ''}${r.cost_usd ? `, $${r.cost_usd.total.toFixed(2)}` : ''}`}`);
}
const bytes = written.reduce((n, f) => n + fs.statSync(f).size, 0);
console.log(`${written.length} files, ${(bytes / 2 ** 20).toFixed(1)} MB; sha256 of the file list ${sha256(written.map((f) => path.relative(PACKAGE, f)).sort().join('\n')).slice(0, 12)}`);
