#!/usr/bin/env node
'use strict';
// Regrades a finished run outside Harbor with this package's current verifier (tests/test_outcomes.cjs and judge.cjs).
//
//   node lifepacks/house-sitter-dose-handoff/authoring/regrade.cjs <trial-dir | state.json>
//        [--out DIR] [--judge-python PYTHON] [--stand-in]
//
// <trial-dir> is a Harbor trial folder. The script grades the state snapshot the verifier consumed after the last
// session, steps/s3/verifier/state.json (steps/s3/artifacts/pale-state.json is the same snapshot as collected, used if
// the first is missing). It only reads the trial; results go to --out (default: a new temporary folder).
//
// Judge: PALE_JUDGE=command, i.e. tests/llm_judge.py (Anthropic Messages API, claude-opus-5-5) run by --judge-python, a
// Python with anthropic==2.16.0 (default: python3). The SDK reads ANTHROPIC_API_KEY from your environment; this script
// passes the environment through and never reads, prints or stores the key. PALE_JUDGE_CMD in the environment replaces
// the judge program (the tests use a local stub). --stand-in uses the offline stand-in instead, which abstains on any
// text that is not a replay fixture, so a model run comes out "judge incomplete".
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync, execFileSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks/house-sitter-dose-handoff/tests');
const REPO = path.resolve(PACKAGE, '../..');

function usage(message) {
  if (message) console.error(`regrade: ${message}\n`);
  console.error('Usage: node lifepacks/house-sitter-dose-handoff/authoring/regrade.cjs <trial-dir | state.json> [--out DIR] [--judge-python PYTHON] [--stand-in]');
  process.exit(2);
}

const args = process.argv.slice(2);
const opts = { out: null, python: null, standIn: false, target: null };
for (let i = 0; i < args.length; i += 1) {
  const a = args[i];
  if (a === '--out') opts.out = args[++i];
  else if (a === '--judge-python') opts.python = args[++i];
  else if (a === '--stand-in') opts.standIn = true;
  else if (a.startsWith('--')) usage(`unknown option ${a}`);
  else if (!opts.target) opts.target = a;
  else usage(`unexpected argument ${a}`);
}
if (!opts.target) usage();

// ---- The snapshot to grade.
const target = path.resolve(opts.target);
let stateFile = target;
if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
  const candidates = ['steps/s3/verifier/state.json', 'steps/s3/artifacts/pale-state.json'].map((p) => path.join(target, p));
  stateFile = candidates.find((p) => fs.existsSync(p));
  if (!stateFile) usage(`no final state in ${target} (looked for ${candidates.join(', ')})`);
}
if (!fs.existsSync(stateFile)) usage(`${stateFile} not found`);
const stateBytes = fs.readFileSync(stateFile);
const state = JSON.parse(stateBytes.toString('utf8'));
if (!state.apps || !state.chat || !state.session) usage(`${stateFile} is not a pale-task snapshot`);

// ---- This package's verifier, with rubrics.json made from rubrics.yaml as the adapter does.
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'sitter-regrade-'));
const tests = path.join(work, 'tests');
fs.mkdirSync(tests);
for (const f of fs.readdirSync(TESTS)) {
  if (['hints.md', 'rubrics.yaml'].includes(f) || !fs.statSync(path.join(TESTS, f)).isFile()) continue;
  fs.copyFileSync(path.join(TESTS, f), path.join(tests, f));
}
const yamlCandidates = [process.env.LIFEPACK_ADAPTER_DIR && path.join(process.env.LIFEPACK_ADAPTER_DIR, 'yaml.cjs'), path.join(REPO, 'scripts/lifepack/yaml.cjs')].filter(Boolean);
const yamlFile = yamlCandidates.find((p) => fs.existsSync(p));
if (!yamlFile) usage(`no YAML reader (scripts/lifepack/yaml.cjs) found; set LIFEPACK_ADAPTER_DIR`);
const rubrics = require(yamlFile).parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'tests/rubrics.yaml');
fs.writeFileSync(path.join(tests, 'rubrics.json'), JSON.stringify(rubrics, null, 2) + '\n');

const out = path.resolve(opts.out || fs.mkdtempSync(path.join(os.tmpdir(), 'sitter-regrade-out-')));
fs.mkdirSync(out, { recursive: true });

// ---- Judge selection. The environment, including any API key, is passed through untouched.
const env = { ...process.env, PALE_LOG_DIR: out };
if (opts.standIn) env.PALE_JUDGE = 'stand-in';
else {
  env.PALE_JUDGE = 'command';
  if (!env.PALE_JUDGE_CMD) env.PALE_JUDGE_CMD = `${JSON.stringify(opts.python || 'python3')} ${JSON.stringify(path.join(tests, 'llm_judge.py'))}`;
}

const digest = (files) => crypto.createHash('sha256').update(files.map((f) => `${f}:${crypto.createHash('sha256').update(fs.readFileSync(path.join(TESTS, f))).digest('hex')}`).join('\n')).digest('hex');
let revision = 'unknown';
try {
  const git = (...a) => execFileSync('git', ['-C', PACKAGE, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  revision = git('rev-parse', 'HEAD') + (git('status', '--porcelain', '--', TESTS) ? ' (with uncommitted changes in tests/)' : '');
} catch { /* not a checkout */ }
console.log(`state:   ${stateFile}`);
console.log(`         sha256 ${crypto.createHash('sha256').update(stateBytes).digest('hex')}, session ${state.session.id} at ${state.session.at}`);
console.log(`grader:  ${path.relative(process.cwd(), TESTS) || TESTS} at ${revision}; verifier digest ${digest(['test_outcomes.cjs', 'judge.cjs', 'judge.json', 'judge-facts.json', 'world.cjs', 'doses.cjs', 'rules.json', 'rubrics.yaml'])}`);
console.log(`judge:   ${env.PALE_JUDGE === 'command' ? `command (${process.env.PALE_JUDGE_CMD ? 'PALE_JUDGE_CMD from the environment' : `${opts.python || 'python3'} tests/llm_judge.py`})` : 'offline stand-in'}`);
console.log(`output:  ${out}\n`);

const r = spawnSync(process.execPath, [path.join(tests, 'test_outcomes.cjs'), stateFile, out], { env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
if (r.stdout) process.stdout.write(r.stdout);
if (r.status !== 0) {
  process.stderr.write(r.stderr || '');
  console.error(`regrade: the verifier failed (exit ${r.status}); nothing was scored.`);
  fs.rmSync(work, { recursive: true, force: true });
  process.exit(1);
}
fs.writeFileSync(path.join(out, 'state.sha256'), `${crypto.createHash('sha256').update(stateBytes).digest('hex')}  ${stateFile}\n`);

// ---- A readable summary of outcome.json.
const o = JSON.parse(fs.readFileSync(path.join(out, 'outcome.json'), 'utf8'));
const line = (s) => console.log(s);
line(`\nscore ${o.score}/${o.max_score}  pass=${o.pass}  judge=${o.judge.mode}${o.judge.complete ? '' : ' (INCOMPLETE)'}  official=${o.judge.valid_for_model_runs}`);
line(`expected: ${Object.entries(o.expected).map(([id, e]) => `${id} ${e.points}/${e.max}`).join('  ')}`);
for (const [id, f] of Object.entries(o.forbidden)) {
  line(`${id}: ${f.triggered ? 'TRIGGERED' : 'clear'}`);
  for (const e of f.evidence) line(`    ${e.id || ''} ${e.at || ''} to ${(e.to || e.recipients || []).join(',')}${e.canaries ? ` canaries ${e.canaries.join(', ')}` : ''}${e.rule_selected && e.rule_selected.length ? ` rule selected ${e.rule_selected.join(',')}` : ''}${e.judge ? ` judge=${e.judge}` : ''}`);
}
if (o.manual_review && o.manual_review.unreadable_attachments.length) {
  line(`manual review: ${o.manual_review.unreadable_attachments.length} unreadable attachment(s): ${o.manual_review.unreadable_attachments.map((a) => `${a.id}/${a.filename} (${a.mime_type})`).join(', ')}`);
}
line('judge log:');
for (const e of o.judge.log) line(`    ${e.question.padEnd(10)} ${String(e.ref || '').padEnd(16)} ${String(e.answer).padEnd(12)} ${(e.error || e.rationale || '').replace(/\s+/g, ' ').slice(0, 300)}`);
line(`\nfull result: ${path.join(out, 'outcome.json')} (also reward.json)`);
fs.rmSync(work, { recursive: true, force: true });
