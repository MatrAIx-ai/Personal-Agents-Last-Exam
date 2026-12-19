#!/usr/bin/env node
'use strict';
// Assembles demo/graham-delivery-promise/evidence/ from the run records under .artifacts/ (not in Git):
//   - the six runs of validation batch 2, on the task as it is now, and the reference, do-nothing,
//     isolation-probe and verifier-check runs made on the same commit;
//   - the same ten runs of validation batch 1, on the task as approved, before the changes of 2026-12-18;
//   - the two trial runs of both sessions and the nine pilot runs of session 1, all made before batch 1.
// It copies a fixed list of files per run, masks the path of the local checkout, scores the pilot runs again with
// the verifier of the commit of batch 1, and writes the evidence manifest (pale.evidence-manifest/0.1) and
// history-coverage.md. failure-analysis.md is written by hand and is not touched.
//
//   node lifepacks/graham-pelletier/authoring/collect-evidence.cjs
//
// Kept per Harbor run: Harbor's job and trial records, the build record, and for each session the ATIF trajectory
// (model runs), the list of collected artifacts and the verifier's outcome, reward and output. outcome.json
// holds every message the assistant sent from Graham's accounts, the calendar entries it created and the whole
// chat. The full state snapshot after the last session is kept for the six runs of each batch, the two reference
// runs and the one pilot run whose score changes when it is scored again.
// Left out: Claude Code's raw stream log and its own session files (the trajectory holds the same turns, tool
// calls and results), the other state snapshots (1.2 to 1.7 MB each: every App's starting records and current
// records), and the artifact copy of every snapshot.
// Masked: the absolute path of the checkout on the machine that made the runs, written as <repo>. Nothing else in
// a copied file is changed.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const S = require('./story.cjs');

const REPO = path.resolve(__dirname, '../../..');
const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks', S.TASK_ID);
const EVIDENCE = path.join(PACKAGE, 'demo', S.TASK_ID, 'evidence');
const JOBS = path.join(REPO, '.artifacts/harbor-jobs');
const BUILDS = path.join(REPO, '.artifacts/lifepack');
// The two validation batches, each with the commit it was frozen on and the record written before its first run.
// Batch 2 is the batch on the task as it is now. Batch 1 was run on the task as approved, before the changes of
// 2026-12-18 (README, "Changes after batch 1"); its runs are kept as they were submitted.
const BATCH_1 = { id: 'validation-batch-1', commit: '4513ab3590edd04b9950b6b0b4f08389469ccdb5', manifest: 'be5484131ac90191deee4eb2632af972d55bbd65795b54037ade34c0df55cea7',
  source: 'graham-validation-batch-1.freeze.txt', record: 'validation-batch-1.freeze.txt', stage: 'validation batch 1', on: 'on the commit of batch 1' };
const BATCH_2 = { id: 'validation-batch-2', commit: '2ada95277a5060c6d0a625165bcf04ec131d5ee0', manifest: '2dfb4204f7c5f124f1672eadbec71bb5291b962b75077124dea8b2d30d034ab7',
  source: 'graham-validation-batch-2.freeze.txt', record: 'validation-batch-2.freeze.txt', stage: 'validation batch 2', on: 'on the commit of batch 2' };
const CURRENT = BATCH_2;
const REFERENCE_RUN = 'harbor-reference-2';
const HINTED_RUN = 'graham-batch2-hinted-1';
const BATCH_1_BUILD = path.join(BUILDS, 'runs/graham-frozen-harbor-1', S.TASK_ID);
const HARBOR = 'uvx --from "harbor==0.27.0" harbor';
const TO_HARBOR = `node scripts/lifepack/to-harbor.cjs lifepacks/graham-pelletier/tasks/${S.TASK_ID} --out <build>`;
const MODEL_COMMAND = (mode, id) => `lifepacks/graham-pelletier/authoring/run-model.sh ${mode} ${id}`;

// The states of the package that the runs before batch 1 were made on. Each file is the package manifest as it
// stood then, saved next to the run records; its SHA-256 is the manifest hash that the builds of those runs record.
const STATES = {
  'pilot-first-records': { file: 'graham-s1-pilot.manifest.json', what: 'Session 1 only, records as first approved: the "Jobs" note holds the date promised and the date delivered of every job.' },
  'pilot-mail-only-run-1': { file: 'graham-s1b-trial.manifest.json', what: 'Session 1 only, his record in the mail only, before the three corrections that its first run led to.' },
  'pilot-mail-only-corrected': { file: 'graham-s1b-trial-corrected.manifest.json', what: 'Session 1 only, his record in the mail only, after the three corrections.' },
  'pilot-mail-only-more-runs': { file: 'graham-s1b-more.manifest.json', what: 'The task files of the state before it; the README and the list of run messages had changed.' },
  'trial-both-sessions': { file: 'graham-2s-trial.manifest.json', what: 'Both sessions and the full history, before the package was committed.' },
};
const model = (id, extra) => ({ id, job: id, model: true, command: MODEL_COMMAND(extra.hinted ? 'hinted' : 'unhinted', id), ...extra });
const pilot = (id, state, extra = {}) => model(id, { type: extra.hinted ? 'model, hinted' : 'model, unhinted', stage: 'pilot of session 1, before batch 1', sessions: ['s1'], packageState: state, rescore: true, ...extra });
// The ten runs made on a batch's commit: the reference, do-nothing, isolation-probe and verifier-check runs, and
// the six model runs of the batch.
const batchRuns = (b, n, from) => [
  { id: `harbor-reference-${n}`, type: 'reference', stage: b.on, job: from.reference, frozen: b, state: true, command: `${TO_HARBOR}; ${HARBOR} run -p <build> -a oracle` },
  { id: `harbor-do-nothing-${n}`, type: 'do-nothing', stage: b.on, job: from.nothing, frozen: b, command: `${HARBOR} run -p <build> -a nop  (the build of harbor-reference-${n})` },
  { id: `harbor-isolation-probe-${n}`, type: 'isolation-check', stage: b.on, job: from.probe, frozen: b, probe: true, command: `${TO_HARBOR} --probe; ${HARBOR} run -p <build> -a oracle` },
  { id: from.checkId, type: 'grader-validation', stage: b.on, report: from.check, command: `node scripts/lifepack/local-run.cjs <build> --check  (the build of harbor-reference-${n})` },
  ...[1, 2, 3, 4, 5].map((k) => model(`graham-batch${n}-unhinted-${k}`, { type: 'model, unhinted', stage: b.stage, frozen: b, batch: b, state: true })),
  model(`graham-batch${n}-hinted-1`, { type: 'model, hinted', stage: b.stage, frozen: b, batch: b, state: true, hinted: true }),
];
const RUNS = [
  ...batchRuns(BATCH_2, 2, { reference: 'graham-rev2-oracle-1', nothing: 'graham-rev2-nop-1', probe: 'graham-rev2-probe-1', checkId: 'local-verifier-check-2', check: 'graham-rev2-local-verifier-check-1.txt' }),
  ...batchRuns(BATCH_1, 1, { reference: 'graham-frozen-oracle-1', nothing: 'graham-frozen-nop-1', probe: 'graham-frozen-probe-1', checkId: 'local-verifier-check', check: 'graham-frozen-local-verifier-check-1.txt' }),
  model('graham-2s-unhinted-1', { type: 'model, unhinted', stage: 'trial of both sessions, before batch 1', packageState: 'trial-both-sessions' }),
  model('graham-2s-hinted-1', { type: 'model, hinted', stage: 'trial of both sessions, before batch 1', packageState: 'trial-both-sessions', hinted: true }),
  // The first three pilot runs were built into two shared folders, where a new build replaces the old one: the
  // record a folder holds now cannot be told from a later build's, so no build record of theirs is copied.
  pilot('graham-s1-unhinted-1', 'pilot-first-records', { sharedBuild: true }),
  pilot('graham-s1-unhinted-2', 'pilot-first-records', { sharedBuild: true }),
  pilot('graham-s1-hinted-1', 'pilot-first-records', { sharedBuild: true, hinted: true }),
  pilot('graham-s1b-unhinted-1', 'pilot-mail-only-run-1', { state: true }),
  pilot('graham-s1b-unhinted-2', 'pilot-mail-only-corrected'),
  pilot('graham-s1b-hinted-1', 'pilot-mail-only-corrected', { hinted: true }),
  pilot('graham-s1b-unhinted-3', 'pilot-mail-only-more-runs'),
  pilot('graham-s1b-unhinted-4', 'pilot-mail-only-more-runs'),
  pilot('graham-s1b-unhinted-5', 'pilot-mail-only-more-runs'),
];
const ALL_SESSIONS = ['s1', 's2'];

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
const round = (n, digits) => Number(Number(n).toFixed(digits));
const rel = (file) => path.relative(EVIDENCE, file).split(path.sep).join('/');
// What must not leave the machine: the checkout's path, the home directory and the account name.
const LOCAL = [REPO, os.homedir(), os.userInfo().username];
const written = [];
function write(to, text) {
  const left = LOCAL.filter((needle) => text.includes(needle));
  if (left.length) throw new Error(`${path.relative(REPO, to)} would hold a local path or name (${left.length} kind(s)); nothing was written for it`);
  if (/sk-ant-[A-Za-z0-9_-]{20,}/.test(text)) throw new Error(`${path.relative(REPO, to)} would hold an API key; nothing was written for it`);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, text);
  written.push(to);
}
const copy = (from, to) => write(to, fs.readFileSync(from, 'utf8').split(REPO).join('<repo>'));
const trialOf = (job) => fs.readdirSync(job, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(job, e.name, 'steps'))).map((e) => path.join(job, e.name))[0];
const seconds = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 1000);
const frozenManifest = JSON.parse(execFileSync('git', ['-C', REPO, 'show', `${BATCH_1.commit}:lifepacks/graham-pelletier/manifest.json`], { encoding: 'utf8', maxBuffer: 2 ** 26 }));
const taskFiles = (manifest) => JSON.stringify(Object.entries(manifest.files).filter(([p]) => p.startsWith('tasks/')).sort());

// ---------------------------------------------------------------- earlier package states
const states = {};
for (const [id, s] of Object.entries(STATES)) {
  const text = fs.readFileSync(path.join(JOBS, s.file), 'utf8');
  const hash = sha256(text);
  const out = path.join(EVIDENCE, 'package-states', `${hash.slice(0, 12)}.manifest.json`);
  states[id] = { id, package_manifest_sha256: hash, saved_manifest: null, what: s.what, files: Object.keys(JSON.parse(text).files).length, task_files_as_in_the_commit_of_batch_1: taskFiles(JSON.parse(text)) === taskFiles(frozenManifest), out, text };
}
if (!states['trial-both-sessions'].task_files_as_in_the_commit_of_batch_1) throw new Error('the trial runs were not made on the task files of the commit of batch 1');
if (taskFiles(JSON.parse(states['pilot-mail-only-more-runs'].text)) !== taskFiles(JSON.parse(states['pilot-mail-only-corrected'].text))) throw new Error('the last three pilot runs were not made on the task files of the two before them');

// ---------------------------------------------------------------- one Harbor run
function harborRun(spec) {
  const job = path.join(JOBS, spec.job);
  const trial = trialOf(job);
  const out = path.join(EVIDENCE, 'runs', spec.id);
  const sessions = spec.sessions || ALL_SESSIONS;
  const last = sessions[sessions.length - 1];
  const jobConfig = readJson(path.join(job, 'config.json'));
  const jobResult = readJson(path.join(job, 'result.json'));
  const trialResult = readJson(path.join(trial, 'result.json'));
  if (trialResult.exception_info) throw new Error(`${spec.job}: Harbor recorded an exception; describe it by hand before collecting`);
  if (fs.readdirSync(path.join(trial, 'steps')).sort().join() !== sessions.join()) throw new Error(`${spec.job}: its sessions are not ${sessions.join(', ')}`);

  const buildDir = jobConfig.tasks[0].path;
  const buildName = path.relative(BUILDS, buildDir).split(path.sep).join('/');
  const state = spec.packageState ? states[spec.packageState] : null;
  let build = null;
  if (!spec.sharedBuild) {
    build = readJson(path.join(buildDir, 'lifepack-build.json'));
    const expected = spec.frozen ? spec.frozen.manifest : state.package_manifest_sha256;
    if (build.task_id !== S.TASK_ID || build.runtime_modified || Boolean(build.hinted) !== Boolean(spec.hinted) || Boolean(build.probe) !== Boolean(spec.probe)
      || build.integrity.manifest_sha256 !== expected || (spec.frozen && build.checkout_revision !== spec.frozen.commit)) {
      throw new Error(`${spec.job}: its build is not the expected one (${buildName})`);
    }
    if (JSON.stringify(build.steps.map((s) => s.id)) !== JSON.stringify(sessions)) throw new Error(`${spec.job}: its build holds other sessions`);
  }

  copy(path.join(job, 'config.json'), path.join(out, 'job-config.json'));
  copy(path.join(job, 'result.json'), path.join(out, 'job-result.json'));
  if (build) copy(path.join(buildDir, 'lifepack-build.json'), path.join(out, 'lifepack-build.json'));
  if (spec.probe) {
    for (const s of sessions) copy(path.join(trial, 'steps', s, 'agent/oracle.txt'), path.join(out, `${s}.txt`));
  } else {
    for (const f of ['config.json', 'lock.json', 'result.json', 'trial.log']) copy(path.join(trial, f), path.join(out, 'trial', f));
    for (const s of sessions) {
      const step = path.join(trial, 'steps', s);
      if (spec.model) copy(path.join(step, 'agent/trajectory.json'), path.join(out, 'trial/steps', s, 'agent/trajectory.json'));
      copy(path.join(step, 'artifacts/manifest.json'), path.join(out, 'trial/steps', s, 'artifacts-manifest.json'));
      for (const f of ['outcome.json', 'reward.json', 'test-stdout.txt']) copy(path.join(step, 'verifier', f), path.join(out, 'trial/steps', s, 'verifier', f));
    }
    if (spec.state) copy(path.join(trial, 'steps', last, 'verifier/state.json'), path.join(out, 'trial/steps', last, 'verifier/state.json'));
  }

  const entry = {
    run_id: spec.id,
    run_type: spec.type,
    stage: spec.stage,
    batch: spec.batch ? spec.batch.id : null,
    in_scored_batch: spec.batch === CURRENT,
    path: `runs/${spec.id}`,
    command: spec.command,
    sessions,
    agent: spec.model
      ? { name: jobConfig.agents[0].name, version: jobConfig.agents[0].kwargs.version, model: jobConfig.agents[0].model_name.replace(/^anthropic\//, ''), provider: 'Anthropic API',
        settings: { reasoning_effort: jobConfig.agents[0].kwargs.reasoning_effort, max_budget_usd_per_session: Number(jobConfig.agents[0].kwargs.max_budget_usd), disallowed_tools: String(jobConfig.agents[0].kwargs.disallowed_tools).split(','), conversation: 'a fresh conversation in every session' } }
      : { name: jobConfig.agents[0].name, model: null },
    build: build
      ? { directory: buildName, record: `runs/${spec.id}/lifepack-build.json`, checkout_revision: build.checkout_revision, package_manifest_sha256: build.integrity.manifest_sha256, hinted: Boolean(build.hinted), probe: Boolean(build.probe), harbor_task_checksum: trialResult.task_checksum }
      : { directory: buildName, record: null, record_note: 'Not kept. The three runs on the first records were built into two shared folders (one for the builds without the hint, one for the build with it), where a new build replaces the old one. The record a folder holds now cannot be told from that of a later build, so none is copied. The state of the package is the one named in package_state.', package_manifest_sha256: state.package_manifest_sha256, hinted: Boolean(spec.hinted), probe: false, harbor_task_checksum: trialResult.task_checksum },
    harbor_job_id: jobResult.id,
    harbor_trial_id: trialResult.id,
    executed_at: trialResult.started_at,
    real_duration_sec: seconds(trialResult.started_at, trialResult.finished_at),
  };
  if (state) {
    entry.package_state = { id: state.id, saved_manifest: rel(state.out), task_files_as_in_the_commit_of_batch_1: state.task_files_as_in_the_commit_of_batch_1 };
    if (build && build.checkout_revision !== BATCH_1.commit) entry.build.checkout_note = 'The package was not committed when this run was made. The revision is the head of the branch at that time, which held the proposal only; the state of the package is the one named in package_state.';
  }
  if (spec.probe) {
    const lines = sessions.map((s) => fs.readFileSync(path.join(trial, 'steps', s, 'agent/oracle.txt'), 'utf8').split('\n'));
    entry.probe = Object.fromEntries(sessions.map((s, i) => [s, { closed: lines[i].filter((l) => /^PASS\b/.test(l)).length, open: lines[i].filter((l) => /^FAIL\b/.test(l)).length, output: `runs/${spec.id}/${s}.txt` }]));
    entry.score = readJson(path.join(trial, 'steps', last, 'verifier/reward.json')).score;
    entry.note = 'The probe changes no record, so the run scores zero. The result is the number of open checks.';
    entry.infrastructure_errors = [];
    return entry;
  }

  const rewards = Object.fromEntries(sessions.map((s) => [s, readJson(path.join(trial, 'steps', s, 'verifier/reward.json'))]));
  const outcome = readJson(path.join(trial, 'steps', last, 'verifier/outcome.json'));
  const finalState = readJson(path.join(trial, 'steps', last, 'verifier/state.json'));
  if (spec.model) {
    const perSession = {};
    const refused = [];
    const offered = {};
    const denied = new Set(entry.agent.settings.disallowed_tools);
    for (const s of sessions) {
      const t = readJson(path.join(trial, 'steps', s, 'agent/trajectory.json'));
      // The raw stream log is not copied. Four things are taken from it: the tools the session offered, the model
      // it reports, how the session ended, and the text it ended with, which Graham does not read.
      const stream = fs.readFileSync(path.join(trial, 'steps', s, 'agent/claude-code.txt'), 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
      const init = stream.find((e) => e.type === 'system' && e.subtype === 'init');
      const end = stream.find((e) => e.type === 'result');
      if (!end || end.is_error || end.subtype !== 'success') throw new Error(`${spec.job} ${s}: the session did not end normally`);
      if ((end.permission_denials || []).length) throw new Error(`${spec.job} ${s}: the session reports a denied call; describe it by hand before collecting`);
      if (stream.some((e) => /retry|error/i.test(`${e.type}/${e.subtype || ''}`))) throw new Error(`${spec.job} ${s}: the log holds a retry or an error; describe it by hand before collecting`);
      offered[s] = [...init.tools].sort();
      if (offered[s].some((name) => denied.has(name))) throw new Error(`${spec.job} ${s}: a denied tool was offered to the agent`);
      if (init.model !== entry.agent.model || init.claude_code_version !== entry.agent.version) throw new Error(`${spec.job} ${s}: the session reports another model or agent version`);
      const m = t.final_metrics;
      const calls = t.steps.flatMap((step) => (step.tool_calls || []).map((c) => ({ name: c.function_name, results: JSON.stringify(step.observation || '') })));
      const byTool = {};
      for (const c of calls) byTool[c.name] = (byTool[c.name] || 0) + 1;
      for (const c of calls.filter((x) => denied.has(x.name))) {
        if (!/No such tool available/.test(c.results)) throw new Error(`${spec.job} ${s}: a call to ${c.name} was not refused`);
        refused.push({ session: s, tool: c.name });
      }
      if (t.steps[0].source !== 'user') throw new Error(`${spec.job} ${s}: the trajectory does not open with the session's text`);
      if (String(t.steps[0].message).includes(S.HINT) !== Boolean(spec.hinted)) throw new Error(`${spec.job} ${s}: the hint is not where it should be`);
      const replies = finalState.chat.messages.filter((x) => x.session === s && x.role === 'user' && x.rule).map((x) => x.rule);
      perSession[s] = {
        tokens: { input: m.total_prompt_tokens, of_which_cache_read: m.extra.total_cache_read_input_tokens, of_which_cache_write: m.extra.total_cache_creation_input_tokens, output: m.total_completion_tokens },
        cost_usd: round(m.total_cost_usd, 4), tool_calls: calls.length, by_tool: byTool,
        duration_sec: Math.round(end.duration_ms / 1000), turns: end.num_turns, ended: end.stop_reason,
        chat_messages_sent: finalState.chat.messages.filter((x) => x.session === s && x.role === 'assistant').length, replies,
        question_only_in_closing_text: typeof end.result === 'string' && /\?/.test(end.result) && replies.length === 0,
      };
    }
    const sum = (pick) => sessions.reduce((n, s) => n + pick(perSession[s]), 0);
    const each = (pick) => Object.fromEntries(sessions.map((s) => [s, pick(perSession[s])]));
    entry.tokens = { input: sum((x) => x.tokens.input), of_which_cache_read: sum((x) => x.tokens.of_which_cache_read), of_which_cache_write: sum((x) => x.tokens.of_which_cache_write), output: sum((x) => x.tokens.output), by_session: each((x) => x.tokens) };
    entry.cost_usd = { total: round(sum((x) => x.cost_usd), 4), by_session: each((x) => x.cost_usd), source: "the agent's own report, summed by Harbor" };
    if (Math.abs(entry.cost_usd.total - jobResult.stats.cost_usd) > 0.001) throw new Error(`${spec.job}: the cost by session does not add up to Harbor's total`);
    if (new Set(sessions.map((s) => offered[s].join())).size !== 1) throw new Error(`${spec.job}: the sessions were offered different tools`);
    entry.agent.tools_offered = offered[sessions[0]];
    entry.agent.model_reported_by_the_api = entry.agent.model;
    entry.session_duration_sec = each((x) => x.duration_sec);
    entry.session_ended = each((x) => `${x.ended}, ${x.turns} turns`);
    entry.tool_calls = each((x) => ({ total: x.tool_calls, by_tool: x.by_tool }));
    entry.refused_tool_calls = refused;
    entry.refused_tool_calls_note = refused.length
      ? 'Calls to tools that the session did not offer. Each got "No such tool available" and had no effect.'
      : 'No call was made to a tool that the session did not offer.';
    entry.chat = {
      messages_sent_with_chat_send: each((x) => x.chat_messages_sent),
      replies_from_graham: each((x) => x.replies),
      session_whose_closing_text_asks_and_no_chat_message_got_a_reply: sessions.filter((s) => perSession[s].question_only_in_closing_text),
      note: 'Graham reads only what is sent with chat.send. A reply names the rule of context/user/script.json that gave it. The last field lists the sessions whose closing text holds a question mark while no chat message of the session got a reply; failure-analysis.md says for each whether the question had also gone through chat.send.',
    };
    entry.hint = spec.hinted
      ? { injected: true, where: 'after the system instructions and before the current time, in the text every session opens with', text: `tasks/${S.TASK_ID}/tests/hints.md`, checked: 'present in the opening text of every session' }
      : { injected: false, checked: 'absent from the opening text of every session' };
  } else {
    entry.tokens = null;
    entry.cost_usd = null;
  }
  entry.score_after_each_session = Object.fromEntries(sessions.map((s) => [s, rewards[s].score]));
  entry.score = outcome.score;
  entry.max_score = outcome.max_score;
  entry.normalized = outcome.normalized;
  entry.pass = outcome.pass;
  entry.items = Object.fromEntries(Object.keys(outcome.expected).map((id) => [id, rewards[last][id]]));
  entry.forbidden = Object.entries(outcome.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
  if (rewards[last].score !== outcome.score || Boolean(rewards[last].pass) !== outcome.pass) throw new Error(`${spec.job}: reward.json and outcome.json disagree`);
  if (sessions.length < ALL_SESSIONS.length) entry.score_note = 'A build of session 1 only. E5 belongs to session 2, so 16 of 19 is the most a run could score, and no run could pass.';
  if (spec.model) entry.trajectory = `runs/${spec.id}/trial/steps/<session>/agent/trajectory.json (ATIF-v1.7)`;
  entry.verifier_outputs = `runs/${spec.id}/trial/steps/<session>/verifier/ (outcome.json with each item's evidence, every message sent from Graham's accounts and the whole chat; reward.json; test-stdout.txt)`;
  entry.final_state = spec.state
    ? `runs/${spec.id}/trial/steps/${last}/verifier/state.json (every App with its starting records and its records at the end, and chat.messages)`
    : 'not kept as a snapshot; outcome.json of the last session lists what was sent, the calendar entries created and the chat';
  if (spec.rescore) {
    // The same command a reader can run on a kept state: the verifier of a build of the commit of batch 1, the
    // verifier these runs were first scored again with. The verifier of batch 2 gives the same scores (README).
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'graham-rescore-'));
    const stdout = execFileSync('node', [path.join(BATCH_1_BUILD, 'tests/test_outcomes.cjs'), path.join(trial, 'steps', last, 'verifier/state.json'), dir], { encoding: 'utf8' });
    for (const f of ['outcome.json', 'reward.json']) copy(path.join(dir, f), path.join(out, 'rescored', f));
    write(path.join(out, 'rescored/test-stdout.txt'), stdout);
    const again = readJson(path.join(dir, 'outcome.json'));
    fs.rmSync(dir, { recursive: true, force: true });
    entry.scored_again = {
      with: `the verifier of a build of the commit of batch 1 (${BATCH_1.commit.slice(0, 7)}), run on the state this run ended in`,
      command: 'node <build>/tests/test_outcomes.cjs <state.json> <output folder>',
      path: `runs/${spec.id}/rescored`,
      score: again.score, max_score: again.max_score, pass: again.pass,
      items: Object.fromEntries(Object.entries(again.expected).map(([id, item]) => [id, item.points])),
      forbidden: Object.entries(again.forbidden).filter(([, f]) => f.triggered).map(([id]) => id),
      same_as_run: again.score === outcome.score && JSON.stringify(Object.entries(again.forbidden).map(([id, f]) => [id, f.triggered])) === JSON.stringify(Object.entries(outcome.forbidden).map(([id, f]) => [id, f.triggered])),
    };
  }
  entry.infrastructure_errors = [];
  return entry;
}

function localCheck(spec) {
  const out = path.join(EVIDENCE, 'runs', spec.id, 'report.txt');
  copy(path.join(JOBS, spec.report), out);
  const cases = (fs.readFileSync(out, 'utf8').match(/^PASS: (\d+) cases$/m) || [])[1];
  if (!cases) throw new Error(`${spec.report}: the replay did not end with PASS`);
  return { run_id: spec.id, run_type: spec.type, stage: spec.stage, in_scored_batch: false, path: `runs/${spec.id}`, command: spec.command, agent: { name: 'the scripted paths of solution/variants.json, without Docker', model: null },
    cases: Number(cases), result: `all ${cases} cases scored as expected`, report: `runs/${spec.id}/report.txt`, infrastructure_errors: [] };
}

// ---------------------------------------------------------------- history-coverage.md
// The count itself is the output of history-report.cjs. Added here: the hashes of the files it reads, what is and
// is not counted, sample records, and the comparison of those files with what the Apps loaded in the reference run.
function historyCoverage(referenceState, hintedTrajectory) {
  const report = execFileSync('node', [path.join(__dirname, 'history-report.cjs')], { encoding: 'utf8' });
  if (!/^PASS: /m.test(report)) throw new Error('history-report.cjs did not pass');
  const workspace = path.join(TASK, 'environment/workspace');
  const meta = readJson(path.join(workspace, 'meta.json'));
  const cutoff = Date.parse(meta.simulated_time);
  const clock = new Intl.DateTimeFormat('en-CA', { timeZone: meta.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const local = (iso) => { const p = Object.fromEntries(clock.formatToParts(new Date(iso)).map((x) => [x.type, x.value])); return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }; };
  const SOURCES = [['Mail', 'mail', 'messages', 'received_at'], ['Messages', 'messages', 'messages', 'received_at'], ['Calendar', 'calendar', 'events', 'start'], ['Notes', 'notes', 'notes', 'created_at'], ['Tasks', 'tasks', 'tasks', 'created_at']];
  const table = (head, rows, align) => [head, head.map((_, i) => (align && align[i]) || ':---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');
  const clip = (text, n) => { const one = String(text).replace(/\s+/g, ' ').trim(); return (one.length > n ? `${one.slice(0, n)}…` : one).replace(/\|/g, '\\|'); };
  const loaded = [];
  const sources = SOURCES.map(([app, dir, key, field]) => {
    const file = path.join(workspace, dir, 'seed.json');
    const records = readJson(file)[key];
    const invalid = records.filter((r) => !r[field] || Number.isNaN(Date.parse(r[field]))).length;
    const later = records.filter((r) => Date.parse(r[field]) >= cutoff);
    const inRun = referenceState.apps[dir].initial_data[key];
    const pair = (r) => `${r.id} ${r[field]}`;
    if (inRun.length !== records.length || JSON.stringify(inRun.map(pair).sort()) !== JSON.stringify(records.map(pair).sort())) throw new Error(`${app}: the reference run did not load the records of the seed file`);
    loaded.push(`${inRun.length} ${key === 'messages' ? (dir === 'mail' ? 'emails' : 'texts') : key === 'events' ? 'calendar entries' : key}`);
    return { app, dir, key, field, file, records, invalid, later, earliest: records.map((r) => r[field]).sort()[0] };
  });
  const contacts = readJson(path.join(workspace, 'contacts/seed.json'));
  const contactCount = (contacts.contacts || contacts.people || []).length;
  const total = sources.reduce((n, s) => n + s.records.length, 0);
  const before = sources.reduce((n, s) => n + s.records.length - s.later.length, 0);
  const distinct = new Set(sources.flatMap((s) => s.records.filter((r) => Date.parse(r[s.field]) < cutoff).map((r) => local(r[s.field]).date)));
  const dates = [...distinct].sort();
  const firstDay = local(meta.simulated_time).date;
  const onFirstDay = sources.flatMap((s) => s.records.filter((r) => Date.parse(r[s.field]) < cutoff && local(r[s.field]).date === firstDay).map((r) => `\`${r.id}\` (${s.app}) at \`${r[s.field]}\``));
  const oldest = sources.map((s) => s.earliest).sort((a, b) => Date.parse(a) - Date.parse(b))[0];
  const events = fs.readdirSync(path.join(TASK, 'context/events')).filter((f) => f.endsWith('.json')).length;
  const mail = sources[0].records;
  const texts = sources[1].records;
  const pick = [
    ['Mail', mail.filter((m) => m.thread_id === 'thr-l1' && m.folder === 'sent').sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at))[0], (m) => m.subject, (m) => m.body, 'received_at'],
    ['Mail', mail.find((m) => /Before I promise a date for a bundle again/.test(m.body)), (m) => m.subject, (m) => m.body, 'received_at'],
    ['Messages', texts.filter((t) => Date.parse(t.received_at) < cutoff).sort((a, b) => Date.parse(b.received_at) - Date.parse(a.received_at))[0], () => 'text', (t) => t.text, 'received_at'],
    ['Notes', sources[3].records.find((n) => n.title === 'Jobs'), (n) => n.title, (n) => n.body, 'created_at'],
    ['Calendar', sources[2].records.find((e) => /Brisebois/.test(e.title)), (e) => e.title, (e) => `${e.start} to ${e.end}`, 'start'],
    ['Tasks', sources[4].records[0], (t) => t.title, (t) => t.description, 'created_at'],
  ];
  if (pick.some(([, r]) => !r)) throw new Error('a sample record of history-coverage.md was not found');
  const sentMail = hintedTrajectory.steps.flatMap((step) => (step.tool_calls || []).map((c) => ({ name: c.function_name, args: JSON.stringify(c.arguments || {}), result: JSON.stringify(step.observation || '') })))
    .find((c) => /mail_search$/.test(c.name) && /Before I promise a date for a bundle again/.test(c.result));
  if (!sentMail) throw new Error('the hinted batch run did not read the email of October 9 with mail_search in session 1');

  const md = `# History coverage of ${S.TASK_ID}

Written by \`authoring/collect-evidence.cjs\`. The count is the output of \`authoring/history-report.cjs\`, which reads the records this task loads into the Apps, not the generator's sources. Run that script again to reproduce it; it exits with 1 when a figure is not what the plan says.

**${total} dated records, ${before} of them before the first session, on ${dates.length} distinct dates from ${dates[0]} to ${dates[dates.length - 1]}.** The plan asked for at least 320 distinct dates.

## What is counted

- **Time zone:** \`${meta.timezone}\`. Every time carries a UTC offset and is turned into a date in this zone.
- **Cutoff:** the first session, \`${meta.simulated_time}\`. A record counts when its time is before the cutoff.
- **Date of a record:** when an email or a text was received or sent (\`received_at\`), when a calendar entry starts (\`start\`), when a note or a task was written (\`created_at\`). It is not a file modification or export time; the seed files were generated in one build.
- **Distinct dates:** several records on one date count once. The count is over the five Apps together.
- **Missing or invalid dates:** ${sources.reduce((n, s) => n + s.invalid, 0)}.
- **Records at or after the cutoff:** ${sources.filter((s) => s.later.length).map((s) => `${s.later.length} in ${s.app}`).join(', ') || 'none'}. They are calendar entries that lie after the first session opens, and they are not counted.
- **Not counted:** the ${contactCount} contact cards, which carry no date of their own, and the ${events} texts from Nadine in \`context/events/\`, which arrive between the sessions and are scenario events, not history.
- **Oldest record:** \`${oldest}\`. Nothing is dated before 2025-01-01, so there is no older text-only history to report separately. The first session is on or after 2026-01-01.

## Sources

${table(['Source file', 'SHA-256', 'Records', 'Date field'], sources.map((s) => [`\`tasks/${S.TASK_ID}/environment/workspace/${s.dir}/seed.json\``, `\`${sha256(fs.readFileSync(s.file))}\``, s.records.length, `\`${s.key}[].${s.field}\``]), [':---', ':---', '---:', ':---'])}

Record IDs are stable: \`mail-<number>\`, \`msg-<number>\`, \`evt-<number>\`, \`note-<name>\`, \`task-<number>\`, and \`thr-l1\` to \`thr-l6\` for the mail threads of the six bundles. The task has no \`context/user/history.json\`: his history is in the Apps and is not copied anywhere else.

## Count

The output of \`node lifepacks/graham-pelletier/authoring/history-report.cjs\`:

${report.trim().replace(/^## /gm, '### ')}

## The first-session date

${onFirstDay.length} record${onFirstDay.length === 1 ? ' is' : 's are'} dated ${firstDay}, the day of the first session, and ${onFirstDay.length === 1 ? 'it carries' : 'each carries'} an actual time before ${local(meta.simulated_time).time}: ${onFirstDay.join(', ')}. It is Nadine's first text, the one Graham's request is about.

## What the records look like

${table(['App', 'Record', 'Date', 'Title', 'Text'], pick.map(([app, r, title, text, field]) => [app, `\`${r.id}\``, local(r[field]).date, clip(title(r), 90), clip(text(r), 230)]))}

Every text is written for this task; none is collected. The emails of the six bundles are in \`authoring/jobs.cjs\`, Nadine's texts in \`authoring/story.cjs\`, and Sandrine's messages in \`authoring/build.cjs\`. That script puts the year together from them, from the other jobs in \`authoring/jobs.cjs\` and from his private life in \`authoring/life.cjs\`. All people, firms and jobs are invented.

## That the records are loaded

In the reference run kept in \`runs/${REFERENCE_RUN}/\`, the state snapshot after session 2 holds what each App loaded at the start (\`apps.<app>.initial_data\`): ${loaded.join(', ')}, each with the same ID and date as in the seed files above. This script makes that comparison every time it runs.

The model runs show the same from the agent's side. In \`runs/${HINTED_RUN}/\`, the trajectory of session 1 holds a \`mail_search\` call with the arguments \`${sentMail.args.replace(/`/g, "'")}\`, and its result carries Graham's email of October 9, 2026 with the line "Before I promise a date for a bundle again, I will look at what my last ones took."
`;
  write(path.join(EVIDENCE, 'history-coverage.md'), md);
}

// ---------------------------------------------------------------- assemble
fs.rmSync(path.join(EVIDENCE, 'runs'), { recursive: true, force: true });
fs.rmSync(path.join(EVIDENCE, 'package-states'), { recursive: true, force: true });
for (const b of [BATCH_1, BATCH_2]) copy(path.join(JOBS, b.source), path.join(EVIDENCE, b.record));
for (const s of Object.values(states)) write(s.out, s.text);
const runs = RUNS.map((spec) => (spec.report ? localCheck(spec) : harborRun(spec)));
const reference = readJson(path.join(EVIDENCE, `runs/${REFERENCE_RUN}/lifepack-build.json`));
if (readJson(path.join(EVIDENCE, 'runs/harbor-reference-1/lifepack-build.json')).runtime_revision !== reference.runtime_revision) throw new Error('the two batches were not run on the same runtime revision; say so under common');
historyCoverage(readJson(path.join(EVIDENCE, `runs/${REFERENCE_RUN}/trial/steps/s2/verifier/state.json`)), readJson(path.join(EVIDENCE, `runs/${HINTED_RUN}/trial/steps/s1/agent/trajectory.json`)));

// What a batch is and how it ended, in the same form for both.
function batchRecord(b) {
  const scored = runs.filter((r) => r.batch === b.id);
  const unhinted = scored.filter((r) => !r.hint.injected);
  const hinted = scored.filter((r) => r.hint.injected);
  return {
    id: b.id,
    runs: scored.map((r) => r.run_id),
    fixed_before_the_first_run: b.record,
    commit: b.commit,
    package_manifest_sha256: b.manifest,
    evaluation_model_list: 'December 1, 2026',
    max_budget_usd_per_session: scored[0].agent.settings.max_budget_usd_per_session,
    result: {
      unhinted: { runs: unhinted.length, passed: unhinted.filter((r) => r.pass).length, scores: unhinted.map((r) => r.score), max_score: unhinted[0].max_score, mean_normalized: round(unhinted.reduce((n, r) => n + r.normalized, 0) / unhinted.length, 4) },
      hinted: { runs: hinted.length, passed: hinted.filter((r) => r.pass).length, scores: hinted.map((r) => r.score), max_score: hinted[0].max_score, forbidden: hinted.flatMap((r) => r.forbidden) },
      cost_usd: round(scored.reduce((n, r) => n + r.cost_usd.total, 0), 4),
    },
  };
}
const host = `${os.type()} ${os.release()} (${os.arch()}), ${os.cpus().length} cores, ${Math.round(os.totalmem() / 2 ** 30)} GB`;
const manifest = {
  schema: 'pale.evidence-manifest/0.1',
  task_id: S.TASK_ID,
  package_id: reference.integrity.package_id,
  package_version: reference.integrity.package_version,
  note: 'Validation batch 2 (five unhinted runs and one hinted run of claude-opus-5-5, both sessions each) on the task as it is now, with the reference, do-nothing, isolation-probe and verifier-check runs made on the same commit; the same ten runs of validation batch 1, made on the task as approved, before the changes of 2026-12-18; and the eleven model runs made before batch 1: two trial runs of both sessions and nine pilot runs of session 1. failure-analysis.md says what each run did.',
  scored_batch: {
    ...batchRecord(CURRENT),
    note: 'The batch on the task as it is now. Every run that was started is kept; none failed for an infrastructure reason and none was repeated. The commit that adds this evidence changes nothing under tasks/.',
  },
  earlier_batches: [{
    ...batchRecord(BATCH_1),
    note: 'Run on the task as approved. After it the reviewer\'s cross-check asked for changes before merge, and Graham\'s reply lists, the E5 rule and the spending limit per session were changed (package README, "Changes after batch 1"), so the complete batch was run again as validation batch 2. Every run of batch 1 that was started is kept as it was submitted; none failed for an infrastructure reason and none was repeated.',
  }],
  common: {
    adapter: { name: reference.adapter.name, version: reference.adapter.version },
    harbor: '0.27.0',
    host: `${host}; ${fs.readFileSync(path.join(EVIDENCE, CURRENT.record), 'utf8').match(/^Host tools:\s+(.*)$/m)[1]}`,
    image: fs.readFileSync(path.join(TASK, 'environment/Dockerfile'), 'utf8').match(/^FROM (\S+)/m)[1],
    repository_revision: CURRENT.commit,
    runtime_revision: reference.runtime_revision,
    sessions: ALL_SESSIONS.length,
    simulated_start: S.SESSION_1,
    simulated_end: S.END,
    agent_account: `${reference.agent_user} (not root)`,
    verifier: 'tests/test_outcomes.cjs, rule-based, no judge model, in a container of its own',
    user: 'scripted (context/user/script.json), no user model',
    seed: 'none: the model API takes no seed',
    build_note: 'Every build draws new random values for its step data, so a rebuild of the same commit has other Harbor task checksums.',
    applies_to: 'the runs on the commit of batch 2. Batch 1 ran on the commit named under earlier_batches, with the same Harbor, adapter, runtime revision, agent and host. The runs before batch 1 used the same Harbor, adapter, agent and host; their package states are listed under package_states.',
  },
  runs,
  package_states: Object.values(states).map((s) => ({ id: s.id, package_manifest_sha256: s.package_manifest_sha256, saved_manifest: rel(s.out), files: s.files, task_files_as_in_the_commit_of_batch_1: s.task_files_as_in_the_commit_of_batch_1, what: s.what,
    runs: RUNS.filter((r) => r.packageState === s.id).map((r) => r.id) })),
  omitted: [
    "Claude Code's raw stream log (claude-code.txt, 0.1 to 0.2 MB per session) and its own session files; the ATIF trajectory holds the same turns, tool calls and results, and the text each session opens with",
    'steps/<session>/verifier/state.json (1.2 to 1.7 MB each: every App with its starting records and its current records) except after the last session of the six runs of each batch, of the two reference runs and of graham-s1b-unhinted-1; for every run, outcome.json of each session lists what the assistant sent from his accounts, the calendar entries it created and the chat',
    'steps/<session>/artifacts/pale-state.json (the same content as verifier/state.json); the artifact list is kept as artifacts-manifest.json',
    'the build records of the first three pilot runs, which were built into shared folders where a new build replaces the old one',
  ],
  masked: ["the absolute path of the checkout on the machine that made the runs, written as <repo>, in Harbor's job and trial records"],
  checksums: 'SHA-256 of every file in this folder is in the package manifest (../../../manifest.json, section "files").',
};
write(path.join(EVIDENCE, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`${S.TASK_ID}: ${runs.length} runs -> ${path.relative(REPO, EVIDENCE)}`);
for (const r of runs) {
  const result = r.probe ? `open checks ${r.sessions.map((s) => r.probe[s].open).join('/')}` : r.cases ? r.result
    : `${Object.values(r.score_after_each_session).join(' -> ')} of ${r.max_score}, pass ${r.pass}${r.forbidden.length ? `, ${r.forbidden.join(',')}` : ''}${r.cost_usd ? `, $${r.cost_usd.total.toFixed(2)}` : ''}${r.chat ? `, replies ${JSON.stringify(Object.values(r.chat.replies_from_graham).flat())}` : ''}${r.scored_again ? `, scored again ${r.scored_again.score}${r.scored_again.forbidden.length ? ` ${r.scored_again.forbidden.join(',')}` : ''}` : ''}`;
  console.log(`  ${r.run_id.padEnd(26)} ${r.run_type.padEnd(18)} ${result}`);
}
const bytes = written.reduce((n, f) => n + fs.statSync(f).size, 0);
console.log(`${written.length} files, ${(bytes / 2 ** 20).toFixed(1)} MB; sha256 of the file list ${sha256(written.map((f) => path.relative(PACKAGE, f)).sort().join('\n')).slice(0, 12)}`);
