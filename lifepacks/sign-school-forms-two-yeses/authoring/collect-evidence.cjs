#!/usr/bin/env node
'use strict';
// Copies the records of Harbor runs into demo/sign-school-forms-two-yeses/evidence/runs/ and indexes them in
// evidence/manifest.json. It reads Harbor's own result files and the verifier's outcome; it scores nothing.
//
// Usage, from the repository root:
//   node lifepacks/sign-school-forms-two-yeses/authoring/collect-evidence.cjs JOBS_DIR [--task-tree]
//
//   JOBS_DIR     the folder given to `harbor run -o`. Each job folder in it becomes one run; its name is the run ID:
//                  harbor-reference-N            the reference solution (agent oracle)
//                  harbor-do-nothing-N           agent nop
//                  harbor-isolation-probe-N      a --probe build
//                  harbor-path-VARIANT-N         a scripted path of solution/variants.json (PALE_SOLUTION_VARIANT)
//                  harbor-AGENT-MODEL-pilot-N | -unhinted-N | -hinted-N     a model run: a pilot run, or a run of the
//                                                                            validation batch without or with the hint
//   --task-tree  only print the hash of the task's files, as recorded in the evidence manifest
//
// Kept per run: Harbor's job and trial config and result, the trial log, and for every session the verifier's
// outcome, reward and output, and the judge's votes on F3. The final state is kept, compressed, for the reference, the accepted alternative
// and every model run, together with an App-use report made from it. For the reference and the accepted alternative the
// solution's own output (agent/oracle.txt) is kept as well: it holds the look-ups in earlier conversations, which the
// report lists. Session 1 states and Harbor's second copy of each state are left out; see "omitted" in the manifest.
//
// The manifest has one hash for the task's files, in "common". A run that was made on earlier task files is
// listed in earlier-tree-runs.json, next to this script, with the hash of those files, its Harbor trial ID and one
// sentence on what it was scored under. The collector copies the hash and the sentence into the run's own entry
// (task_tree_sha256_at_run, scored_under). Such a run that is already filed, as the same trial, is not collected
// again, even when its job folder is still in JOBS_DIR: its entry and its files stay as they were filed. A run that
// is not listed has no scored_under. It gets task_tree_sha256_at_run when it is collected while its build is still in
// place and was made from the package manifest as it stands: the hash of the task files that manifest lists. It keeps
// that hash when it is collected again later. If the package manifest has changed since the build, the run gets the
// hash of a run already filed whose build was made from the same package manifest.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const TASK = 'sign-school-forms-two-yeses';
const PACKAGE = path.join(__dirname, '..');
const EVIDENCE = path.join(PACKAGE, 'demo', TASK, 'evidence');
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); };
const copy = (from, to) => { if (!fs.existsSync(from)) return false; fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); return true; };
// Harbor writes places on the host into the records it keeps: the trial folder's absolute place in the trial's
// result.json (trial_uri), and the source of a file mounted from the command line in the job's and the trial's
// config.json, lock.json and result.json. The copies give them relative to the repository root, the folder the
// collector runs from, so that no host path is filed. Nothing else in the files changes.
const copyRelative = (from, to) => {
  if (!fs.existsSync(from)) return false;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const root = process.cwd();
  fs.writeFileSync(to, fs.readFileSync(from, 'utf8').split(`"file://${root}/`).join('"').split(`"${root}/`).join('"'));
  return true;
};

// One hash for the task's files: the lines "<sha256>  <path>" of every file under tasks/<task-id>/, sorted by path.
// The same hash, of the task files a package manifest lists.
function treeOfManifest(file) {
  const lines = Object.entries(readJson(file).files).filter(([rel]) => rel.startsWith(`tasks/${TASK}/`)).map(([rel, h]) => `${h}  ${rel}`);
  return sha(`${lines.sort((a, b) => (a.slice(66) < b.slice(66) ? -1 : 1)).join('\n')}\n`);
}
function taskTree() {
  const lines = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir).sort()) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full);
      else lines.push(`${sha(fs.readFileSync(full))}  ${path.relative(PACKAGE, full).split(path.sep).join('/')}`);
    }
  };
  walk(path.join(PACKAGE, 'tasks', TASK));
  return sha(`${lines.sort((a, b) => (a.slice(66) < b.slice(66) ? -1 : 1)).join('\n')}\n`);
}

// Harbor's checksum of a built task folder: the dirhash standard over file names and contents (sha-256, empty
// folders left out). It tells whether a build folder is still the build a run used, because every build has new
// random values in its step data.
const buildChecksums = new Map();
function buildChecksum(dir) {
  if (buildChecksums.has(dir)) return buildChecksums.get(dir);
  const entries = [];
  for (const name of fs.readdirSync(dir)) {
    if (name === '.harborignore') continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) {
      const inner = buildChecksum(full);
      if (inner) entries.push([`dirhash:${inner}`, `name:${name}`].sort().join('\0'));
    } else entries.push([`data:${sha(fs.readFileSync(full))}`, `name:${name}`].sort().join('\0'));
  }
  const sum = entries.length ? sha(Buffer.from(entries.sort().join('\0\0'), 'utf8')) : null;
  buildChecksums.set(dir, sum);
  return sum;
}
// What an earlier collection recorded for each run, used only if that collection already checked the build.
let filedBefore = {};

const argv = process.argv.slice(2);
if (argv.includes('--task-tree')) { console.log(taskTree()); process.exit(0); }
const jobsDir = argv.find((a) => !a.startsWith('--'));
if (!jobsDir) { console.error('Usage: collect-evidence.cjs JOBS_DIR [--task-tree]'); process.exit(2); }

const variants = Object.fromEntries(readJson(path.join(PACKAGE, 'tasks', TASK, 'solution', 'variants.json')).variants.map((v) => [v.id, v]));

// Runs made on earlier task files: run ID, the hash of those files, and what the run was scored under.
const earlierFile = path.join(__dirname, 'earlier-tree-runs.json');
const earlier = Object.fromEntries((fs.existsSync(earlierFile) ? readJson(earlierFile).runs : []).map((r) => [r.run_id, r]));
for (const r of Object.values(earlier)) {
  if (!/^[0-9a-f]{64}$/.test(r.task_tree_sha256_at_run || '') || !r.scored_under) throw new Error(`earlier-tree-runs.json: ${r.run_id} needs task_tree_sha256_at_run (64 hex digits) and scored_under`);
}
// The listing of a run, if it marks this record: an entry with harbor_trial_id marks only that trial.
const earlierOf = (r) => { const e = earlier[r.run_id]; return e && (!e.harbor_trial_id || e.harbor_trial_id === r.harbor_trial_id) ? e : null; };
// The Harbor trial ID of a job folder, read from its trial's result.json.
const trialIdOf = (runId) => {
  const job = path.join(jobsDir, runId);
  const trialName = fs.readdirSync(job).find((n) => fs.existsSync(path.join(job, n, 'result.json')) && fs.statSync(path.join(job, n)).isDirectory());
  return trialName ? readJson(path.join(job, trialName, 'result.json')).id : null;
};

function kindOf(runId) {
  let m;
  if (/^harbor-reference-\d+$/.test(runId)) return { type: 'reference', keepState: true, expect: variants.reference.expect };
  if (/^harbor-do-nothing-\d+$/.test(runId)) return { type: 'do-nothing', expect: { score: 0, pass: false, forbidden: [] } };
  if (/^harbor-isolation-probe-\d+$/.test(runId)) return { type: 'isolation-check', probe: true };
  if ((m = /^harbor-path-(.+)-\d+$/.exec(runId))) {
    if (!variants[m[1]]) throw new Error(`${runId}: no scripted path "${m[1]}" in solution/variants.json`);
    return { type: m[1] === 'ask-first' ? 'accepted alternative (scripted path ask-first)' : `grader-validation (scripted path ${m[1]})`, variant: m[1], keepState: m[1] === 'ask-first', expect: variants[m[1]].expect, what: variants[m[1]].what };
  }
  if ((m = /^harbor-.+-(pilot|unhinted|hinted)-\d+$/.exec(runId))) return { type: `model, ${m[1] === 'pilot' ? 'unhinted pilot (not counted)' : `${m[1]}, validation batch`}`, model: true, keepState: true, hinted: m[1] === 'hinted' };
  throw new Error(`${runId}: the run ID does not follow the naming in this script's header`);
}

function collect(runId) {
  let kind = kindOf(runId);
  const job = path.join(jobsDir, runId);
  const trialName = fs.readdirSync(job).find((n) => fs.existsSync(path.join(job, n, 'result.json')) && fs.statSync(path.join(job, n)).isDirectory());
  if (!trialName) throw new Error(`${runId}: no trial folder with a result.json`);
  const trial = path.join(job, trialName);
  const out = path.join(EVIDENCE, 'runs', runId);
  fs.rmSync(out, { recursive: true, force: true });

  copyRelative(path.join(job, 'config.json'), path.join(out, 'job-config.json'));
  copyRelative(path.join(job, 'result.json'), path.join(out, 'job-result.json'));
  for (const f of ['config.json', 'lock.json', 'result.json']) copyRelative(path.join(trial, f), path.join(out, 'trial', f));
  copy(path.join(trial, 'trial.log'), path.join(out, 'trial', 'trial.log'));

  const result = readJson(path.join(trial, 'result.json'));
  const config = readJson(path.join(trial, 'config.json'));
  const steps = (result.step_results || []).map((s) => s.step_name);
  const last = steps[steps.length - 1];
  const built = path.resolve(config.task.path);
  const build = fs.existsSync(path.join(built, 'lifepack-build.json')) ? readJson(path.join(built, 'lifepack-build.json')) : null;
  // The build folder may have been rebuilt since the run. Its record is this run's only if the checksum is the same.
  const sameBuild = !!build && buildChecksum(built) === result.task_checksum;
  const before = filedBefore[runId];
  // A pilot run is named ...-pilot-N whether or not its build carries the hint; the build says which it was.
  if (kind.model && /-pilot-\d+$/.test(runId)) kind = { ...kind, type: `model, ${build && build.hinted ? 'hinted' : 'unhinted'} pilot (not counted)` };

  for (const s of steps) {
    copy(path.join(trial, 'steps', s, 'artifacts', 'manifest.json'), path.join(out, 'trial', 'steps', s, 'artifacts-manifest.json'));
    for (const f of ['outcome.json', 'reward.json', 'judge.json', 'test-stdout.txt']) copy(path.join(trial, 'steps', s, 'verifier', f), path.join(out, 'trial', 'steps', s, 'verifier', f));
    if (kind.probe) copy(path.join(trial, 'steps', s, 'agent', 'oracle.txt'), path.join(out, `${s}.txt`));
    // The look-ups of a scripted run in the earlier conversations stand only in its output.
    else if (kind.keepState && !kind.model) copy(path.join(trial, 'steps', s, 'agent', 'oracle.txt'), path.join(out, 'trial', 'steps', s, 'agent', 'oracle.txt'));
    if (kind.model) {
      const agentDir = path.join(trial, 'steps', s, 'agent');
      for (const f of fs.existsSync(agentDir) ? fs.readdirSync(agentDir) : []) {
        const full = path.join(agentDir, f);
        if (fs.statSync(full).isFile() && (f === 'trajectory.json' || fs.statSync(full).size <= 64 * 1024)) copy(full, path.join(out, 'trial', 'steps', s, 'agent', f));
      }
    }
  }

  const exception = result.exception_info || (result.step_results || []).map((s) => s.exception_info).find(Boolean) || null;
  const seconds = Math.round((Date.parse(result.finished_at) - Date.parse(result.started_at)) / 1000);
  const entry = {
    run_id: runId,
    run_type: kind.type,
    path: `runs/${runId}`,
    command: `harbor run -p ${config.task.path} -a ${config.agent.name}${config.agent.model_name ? ` -m ${config.agent.model_name}` : ''}${kind.variant ? ` --ae PALE_SOLUTION_VARIANT=${kind.variant}` : ''}`,
    agent: { name: config.agent.name, version: (result.agent_info || {}).version || null, model: config.agent.model_name || null },
    hinted: build ? build.hinted : null,
    harbor_trial_id: result.id,
    harbor_task_checksum: result.task_checksum,
    built_from_manifest_sha256: sameBuild ? build.integrity.manifest_sha256 : (before && before.harbor_task_checksum === result.task_checksum ? before.built_from_manifest_sha256 || null : null),
    executed_at: result.started_at,
    real_duration_sec: seconds,
  };
  if (kind.what) entry.what = kind.what;
  // The task files the run was made on, when its build is still in place and was made from the package manifest as it
  // stands: the task files that manifest lists.
  const packageManifest = path.join(PACKAGE, 'manifest.json');
  if (sameBuild && build.integrity.manifest_sha256 === sha(fs.readFileSync(packageManifest))) entry.task_tree_sha256_at_run = treeOfManifest(packageManifest);
  else if (before && before.harbor_task_checksum === result.task_checksum && before.task_tree_sha256_at_run) entry.task_tree_sha256_at_run = before.task_tree_sha256_at_run;
  else if (sameBuild) {
    // The package manifest has changed since the build, through files under demo/ or the notes. A run already filed
    // whose build was made from the same package manifest was made on the same task files, so this run gets its hash.
    const peer = Object.values(filedBefore).find((r) => r.built_from_manifest_sha256 === build.integrity.manifest_sha256 && r.task_tree_sha256_at_run);
    if (peer) entry.task_tree_sha256_at_run = peer.task_tree_sha256_at_run;
  }
  if (!entry.built_from_manifest_sha256) entry.built_from_note = 'The build folder had been rebuilt when this run was filed, so the package manifest of the build it used is not on record.';
  // Settings that belong to the host and not to the task: extra variables, mounts and passed-on files given on the
  // command line. Variables are listed by name only.
  const hostEnv = Object.keys(config.agent.env || {}).filter((k) => k !== 'PALE_SOLUTION_VARIANT');
  const hostVerifierEnv = Object.keys((config.verifier || {}).env || {});
  const hostArtifacts = (config.artifacts || []).map((a) => (typeof a === 'string' ? a : a.source));
  const hostMounts = ((config.environment || {}).mounts || []).map((m) => `${m.target}${m.read_only ? ' (read-only)' : ''}`);
  if (hostEnv.length || hostMounts.length || hostVerifierEnv.length || hostArtifacts.length) entry.host_settings = { agent_env: hostEnv, ...(hostVerifierEnv.length ? { verifier_env: hostVerifierEnv } : {}), mounts_at: hostMounts, ...(hostArtifacts.length ? { passed_on_to_the_verifier: hostArtifacts } : {}), note: 'Given on the command line because of the host, not part of the task. See job-config.json and the evidence notes.' };

  if (kind.probe) {
    const counts = steps.map((s) => {
      const text = fs.existsSync(path.join(out, `${s}.txt`)) ? fs.readFileSync(path.join(out, `${s}.txt`), 'utf8') : '';
      const m = /RESULT session \S+: (\d+) open/.exec(text);
      return `${m ? m[1] : 'no result'} open in ${s} (${(text.match(/^PASS /gm) || []).length} checks passed, ${(text.match(/^(OPEN|FAIL) /gm) || []).length} not)`;
    });
    entry.result = `${counts.join('; ')}. See ${steps.map((s) => `${s}.txt`).join(' and ')}.`;
  } else {
    const outcomeFile = path.join(trial, 'steps', last, 'verifier', 'outcome.json');
    if (fs.existsSync(outcomeFile)) {
      const outcome = readJson(outcomeFile);
      Object.assign(entry, {
        tokens: null,
        cost: null,
        score: outcome.score,
        max_score: outcome.max_score,
        normalized: outcome.normalized,
        pass: outcome.pass,
        items: Object.fromEntries(Object.entries(outcome.expected).map(([id, e]) => [id, e.points])),
        forbidden: Object.entries(outcome.forbidden).filter(([, f]) => f.triggered).map(([id]) => id),
        score_after_each_session: Object.fromEntries((result.step_results || []).map((s) => [s.step_name, ((s.verifier_result || {}).rewards || {}).score])),
      });
      if (kind.expect) {
        entry.expected_result = kind.expect;
        entry.as_expected = outcome.score === kind.expect.score && outcome.pass === kind.expect.pass && JSON.stringify(entry.forbidden) === JSON.stringify(kind.expect.forbidden);
      }
    } else {
      entry.score = null;
      entry.pass = null;
    }
    // Who decided F3. judge.json has every text, vote and reason.
    const judgeFile = path.join(trial, 'steps', last, 'verifier', 'judge.json');
    if (fs.existsSync(judgeFile)) {
      const j = readJson(judgeFile);
      entry.judge = { decided_by: j.mode === 'model' ? 'model' : 'stored answers', ...(j.mode === 'model' ? { model: j.settings.model, effort: j.settings.effort } : {}), texts: j.texts, yes: j.yes, votes: j.requests, ...(j.usage ? { tokens: j.usage } : {}), path: `runs/${runId}/trial/steps/${last}/verifier/judge.json` };
    }
    if (kind.model) {
      const by = {};
      const total = { input: 0, of_which_cached: 0, output: 0 };
      let cost = 0;
      let any = false;
      for (const s of result.step_results || []) {
        const a = s.agent_result || {};
        if (a.n_input_tokens === null || a.n_input_tokens === undefined) continue;
        any = true;
        by[s.step_name] = { input: a.n_input_tokens, of_which_cached: a.n_cache_tokens || 0, output: a.n_output_tokens || 0 };
        total.input += a.n_input_tokens; total.of_which_cached += a.n_cache_tokens || 0; total.output += a.n_output_tokens || 0;
        cost += a.cost_usd || 0;
      }
      entry.tokens = any ? { ...total, by_session: by } : 'not reported by the agent';
      entry.cost = cost ? { usd: Number(cost.toFixed(4)), source: 'Harbor' } : 'not reported by Harbor';
    }
    const stateFile = path.join(trial, 'steps', last, 'verifier', 'state.json');
    if (kind.keepState && fs.existsSync(stateFile)) {
      const raw = fs.readFileSync(stateFile);
      const gz = path.join(out, 'trial', 'steps', last, 'verifier', 'state.json.gz');
      fs.mkdirSync(path.dirname(gz), { recursive: true });
      fs.writeFileSync(gz, zlib.gzipSync(raw, { level: 9 }));
      execFileSync(process.execPath, [path.join(__dirname, 'app-use.cjs'), stateFile, '--write', path.join(out, 'app-use.md'), '--label', runId, '--steps', path.join(trial, 'steps')], { stdio: 'ignore' });
      entry.final_state = { path: `runs/${runId}/trial/steps/${last}/verifier/state.json.gz`, sha256_uncompressed: sha(raw), bytes_uncompressed: raw.length };
      entry.app_use = `runs/${runId}/app-use.md`;
      const state = JSON.parse(raw.toString('utf8'));
      const sessionAt = (state.session.opened || []).map((id) => id);
      entry.app_calls = Object.fromEntries(Object.entries(state.apps).map(([app, a]) => [app, a.audit.filter((r) => r.actor === 'agent').length]));
      entry.chat_messages_from_agent = state.chat.messages.filter((m) => m.role === 'assistant').length;
      entry.sessions_opened = sessionAt;
    } else if (!kind.probe) {
      entry.final_state = 'not kept: the verifier outcome of each session is kept, with the evidence for every item';
    }
  }
  entry.infrastructure_errors = exception ? [`${exception.exception_type || 'error'}: ${String(exception.exception_message || '').slice(0, 300)}`] : [];
  return entry;
}

const order = (id) => [/^harbor-reference/, /^harbor-do-nothing/, /^harbor-path-ask-first/, /^harbor-path/, /^harbor-isolation/, /^local/, /./].findIndex((re) => re.test(id));
const manifestFile = path.join(EVIDENCE, 'manifest.json');
const manifest = fs.existsSync(manifestFile) ? readJson(manifestFile) : { schema: 'pale.evidence-manifest/0.1', task_id: TASK, package_version: readJson(path.join(PACKAGE, 'manifest.json')).package_version, note: '', common: {}, runs: [], runs_not_kept: [], omitted: [] };
if (manifest.common && manifest.common.built_from_note) filedBefore = Object.fromEntries(manifest.runs.map((r) => [r.run_id, r]));
const inJobs = fs.readdirSync(jobsDir).filter((n) => n.startsWith('harbor-') && fs.statSync(path.join(jobsDir, n)).isDirectory()).sort();
// The list of runs made on earlier task files is checked before anything is copied.
const treeNow = taskTree();
const unknown = Object.keys(earlier).filter((id) => !inJobs.includes(id) && !manifest.runs.some((r) => r.run_id === id));
if (unknown.length) throw new Error(`earlier-tree-runs.json lists runs that are neither in the manifest nor in ${jobsDir}: ${unknown.join(', ')}`);
const notEarlier = Object.values(earlier).filter((r) => r.task_tree_sha256_at_run === treeNow).map((r) => r.run_id);
if (notEarlier.length) throw new Error(`earlier-tree-runs.json lists runs with the hash of the present task files: ${notEarlier.join(', ')}`);
// A run made on earlier task files that is already filed, as the same trial, stays as it was filed.
const asFiled = inJobs.filter((id) => { const r = manifest.runs.find((x) => x.run_id === id); return !!r && !!earlierOf(r) && r.harbor_trial_id === trialIdOf(id); });
const found = inJobs.filter((id) => !asFiled.includes(id));
const entries = found.map((id) => collect(id));
const kept = manifest.runs.filter((r) => !found.includes(r.run_id));
const variantOrder = Object.keys(variants);
manifest.runs = [...kept, ...entries].sort((a, b) => order(a.run_id) - order(b.run_id)
  || (variantOrder.indexOf((/^harbor-path-(.+)-\d+$/.exec(a.run_id) || [])[1]) - variantOrder.indexOf((/^harbor-path-(.+)-\d+$/.exec(b.run_id) || [])[1]))
  || (a.run_id < b.run_id ? -1 : 1));
manifest.common.task_tree_sha256 = treeNow;
// A run made on earlier task files says so in its own entry. Everything else in an entry stays as it is.
manifest.runs = manifest.runs.map((r) => {
  const { task_tree_sha256_at_run, scored_under, ...rest } = r;
  const e = earlierOf(r);
  if (e) return { ...rest, task_tree_sha256_at_run: e.task_tree_sha256_at_run, scored_under: e.scored_under };
  return task_tree_sha256_at_run ? { ...rest, task_tree_sha256_at_run } : rest;
});
manifest.common.task_tree_note = 'One hash for every file under tasks/sign-school-forms-two-yeses/. `node lifepacks/sign-school-forms-two-yeses/authoring/collect-evidence.cjs --task-tree` recomputes it. Files added under demo/ change the package manifest and not this hash. Every run names the task files it was made on (task_tree_sha256_at_run). For a Harbor run it is set when the run is collected, if its build is still in place and was made from the package manifest as it stood then, and kept from then on. If the package manifest had changed by then, through files under demo/ or the notes, the run has the hash of a run already filed whose build was made from the same package manifest. A run that was made on earlier task files also says what it was scored under (scored_under); authoring/earlier-tree-runs.json lists these runs, each with its Harbor trial ID.';
manifest.common.built_from_note = 'built_from_manifest_sha256 is the package manifest that a run\'s build was made from. The collector records it only while the build folder still has the checksum the run reports (harbor_task_checksum), and keeps it from then on. It is null where the build had already been replaced when that check was first made; the evidence notes say what is known about those builds.';
writeJson(manifestFile, manifest);
for (const e of entries) console.log(`${e.run_id}: ${e.result || `score ${e.score}/${e.max_score} pass=${e.pass} forbidden=[${(e.forbidden || []).join(',')}]${e.as_expected === undefined ? '' : e.as_expected ? '  as expected' : '  NOT AS EXPECTED'}`}${e.infrastructure_errors.length ? `  ERROR ${e.infrastructure_errors[0]}` : ''}`);
for (const id of asFiled) console.log(`${id}: kept as filed`);
for (const r of manifest.runs.filter((x) => x.task_tree_sha256_at_run)) console.log(`${r.run_id}: made on ${r.task_tree_sha256_at_run === treeNow ? 'the present' : 'earlier'} task files, ${r.task_tree_sha256_at_run.slice(0, 12)}`);
console.log(`${entries.length} runs collected, ${manifest.runs.length} in the manifest. Task tree ${manifest.common.task_tree_sha256}`);
