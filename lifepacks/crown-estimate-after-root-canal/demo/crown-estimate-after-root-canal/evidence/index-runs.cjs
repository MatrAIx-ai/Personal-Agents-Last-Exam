#!/usr/bin/env node
'use strict';
// Writes manifest.json, the index of the runs, from saved Harbor jobs. A check or an official run also gets its folder runs/<run-id>/
// with the transcript, the final state and the verifier's output. A pilot is indexed with checksums of its logs, which stay outside the package.
// An official run also gets its logs under traces/, with local folders and the portal's one-run access codes redacted.
//   node index-runs.cjs --jobs JOBS_DIR RUN_ID=TYPE:SEED [RUN_ID=TYPE:SEED ...]
//   TYPE: reference | nop | probe | f1-CASE | pilot-unhinted-VERSION | pilot-hinted-VERSION | official-unhinted | official-hinted; SEED: main | control | control2
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const PACKAGE = path.resolve(__dirname, '../../..');
const TASK = 'crown-estimate-after-root-canal';
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const sha = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
const args = process.argv.slice(2);
const at = args.indexOf('--jobs');
if (at < 0 || args.length < 3) { console.error('Usage: index-runs.cjs --jobs JOBS_DIR RUN_ID=TYPE:SEED [...]'); process.exit(2); }
const jobs = args.splice(at, 2)[1];
const redact = (text) => text.replace(/\/Users\/[^/\s"\\]+/g, '<home>').replace(/\/private\/tmp/g, '/tmp').replace(/#access=[\w-]+/g, '#access=<redacted>');
const pkg = read(path.join(PACKAGE, 'manifest.json'));

function indexRun(arg) {
  const [, id, type, seed] = /^([\w-]+)=([\w-]+):(\w+)$/.exec(arg);
  const trial = fs.readdirSync(path.join(jobs, id)).filter((d) => d.startsWith('crown-estimate')).map((d) => path.join(jobs, id, d));
  if (trial.length !== 1) throw new Error(`${id}: expected one trial, found ${trial.length}`);
  const step = path.join(trial[0], 'steps/s1');
  const result = read(path.join(trial[0], 'result.json'));
  const outcome = read(path.join(step, 'verifier/outcome.json'));
  const stateBytes = fs.readFileSync(path.join(step, 'verifier/state.json'));
  const state = JSON.parse(stateBytes);
  const pilot = type.startsWith('pilot');
  const official = type.startsWith('official');
  const common = {
    run_id: id, task_id: TASK, type: pilot ? type.split('-').slice(0, 2).join('-') : type, seed, counted: official,
    task_checksum: result.task_checksum, started_at: result.started_at, finished_at: result.finished_at,
    duration_seconds: Math.round((Date.parse(result.finished_at) - Date.parse(result.started_at)) / 1000),
    sessions: 1, simulated_start: '2026-10-09T08:30:00-07:00',
    score: outcome.score, max_score: outcome.max_score, normalized_score: outcome.score / outcome.max_score, pass: outcome.pass,
    items: Object.fromEntries(Object.entries(outcome.expected).map(([k, v]) => [k, v.points])),
    forbidden: Object.entries(outcome.forbidden).filter(([, v]) => v.triggered).map(([k]) => k),
    infrastructure_error: result.exception_info ? result.exception_info.exception_type : null,
  };
  const agentDir = path.join(step, 'agent');
  let client = null;
  if (pilot || official) {
    const events = fs.readFileSync(path.join(agentDir, 'candidate-events.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    const last = (kind) => events.filter((e) => e.type === kind).at(-1)?.data;
    const usage = last('result')?.usage || {};
    const logs = Object.fromEntries(['agent/stream.jsonl', 'agent/candidate-events.jsonl', 'agent/surface-trajectory.jsonl', 'verifier/state.json']
      .map((f) => [f, sha(fs.readFileSync(path.join(step, f)))]));
    const init = last('runtime_init') || {};
    client = {...common, ...(pilot ? {version: Number(type.split('-')[2])} : {}), hint: type.includes('-hinted'),
      model: init.model, ...(official ? {provider: init.provider, served_by_anthropic: init.served_by_anthropic} : {}), reasoning_effort: 'medium', client: init.cli_version || last('cli')?.version, limits: {tool_calls: 600, active_seconds: 3500},
      tool_calls: last('completion')?.tool_calls, tokens: {input: usage.input_tokens, cache_write: usage.cache_creation_input_tokens, cache_read: usage.cache_read_input_tokens, output: usage.output_tokens},
      cost_usd: last('result')?.total_cost_usd, ...(official ? {cost_note: "the client's estimate at Anthropic list prices, not the Bedrock bill"} : {}), logs_in_package: official, log_sha256: logs};
    if (pilot) return client;
  }
  const folder = path.join(__dirname, 'runs', id);
  fs.rmSync(folder, {recursive: true, force: true});
  fs.mkdirSync(folder, {recursive: true});
  const files = {
    'outcome.json': fs.readFileSync(path.join(step, 'verifier/outcome.json')),
    'reward.json': fs.readFileSync(path.join(step, 'verifier/reward.json')),
    'test-stdout.txt': fs.readFileSync(path.join(step, 'verifier/test-stdout.txt')),
    'transcript.json': Buffer.from(JSON.stringify({session: state.session, chat: state.chat, access_trace: state.access_trace}, null, 1) + '\n'),
    'state.json.gz': zlib.gzipSync(stateBytes, {level: 9}),
  };
  if (type === 'probe') files['probe-output.txt'] = fs.readFileSync(path.join(agentDir, 'oracle.txt'));
  if (official) {
    fs.mkdirSync(path.join(folder, 'traces'));
    for (const name of ['stream.jsonl', 'candidate-events.jsonl', 'surface-trajectory.jsonl']) {
      files[`traces/${name}.gz`] = zlib.gzipSync(Buffer.from(redact(fs.readFileSync(path.join(agentDir, name), 'utf8'))), {level: 9});
    }
  }
  for (const [name, bytes] of Object.entries(files)) fs.writeFileSync(path.join(folder, name), bytes);
  const published = Object.fromEntries(Object.entries(files).map(([name, bytes]) => [`runs/${id}/${name}`, sha(bytes)]));
  if (official) return {...client, files: published};
  return {...common, model: null, agent: type === 'nop' ? 'nop' : 'oracle', hint: false, cost_usd: 0, state_sha256: sha(stateBytes),
    files: published};
}

const runs = args.map(indexRun);
const manifest = {
  schema: 'crown-estimate.evidence/1.0', task_id: TASK, package_version: pkg.package_version,
  official_batch: {freeze: 'official-batch/freeze.json', results: 'official-batch/results.md', runs: runs.filter((r) => r.counted)},
  graders: 'tests/test_outcomes.cjs, rule-based, no model; pilots are listed with the score they got when they ran',
  dependencies: Object.fromEntries(pkg.dependencies.map((d) => [d.id, d.revision ? `${d.version} @ ${d.revision}` : d.version])),
  checks: runs.filter((r) => !r.counted && !r.type.startsWith('pilot')), pilots: runs.filter((r) => r.type.startsWith('pilot')),
};
fs.writeFileSync(path.join(__dirname, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
for (const r of runs) console.log(`${r.run_id} ${r.type} ${r.seed} ${r.score}/${r.max_score} pass=${r.pass}`);
