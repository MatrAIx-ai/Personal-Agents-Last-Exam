#!/usr/bin/env node
'use strict';
// Which judge answers depends only on GEMINI_API_KEY (proposal PR #636, Section 6): without a usable key only the fixed
// key (tests/judge-key.json) answers; with one every question goes to the live judge and the fixed key is never read.
// This checks both branches end to end, on the verifier as built and on real run states. Run from the repository root
// after building the plain Harbor directory:
//
//   node lifepacks/renee-snow-emergency-parking/authoring/judge-mode-test.cjs [--built DIR] [VARIANT ...]
//
// DIR defaults to .artifacts/lifepack/renee-snow-emergency-parking; the variants default to reference, hedging,
// move-in-s2-edit and stale-back-friday. For each variant it runs local-run.cjs (oracle, --keep) for the state after
// session 2, then runs the built verifier (tests/test_outcomes.cjs) on that state with a preloaded fetch and a watch
// on the verifier's judge-key.json:
//   offline  GEMINI_API_KEY unset, empty and "unused": every question is answered by the fixed key, the key file is
//            read, and fetch is never called.
//   live     GEMINI_API_KEY set to a fake usable key, fetch mocked: every question goes to the Gemini endpoint (votes x
//            questions calls, each with the fake key in x-goog-api-key), the same questions as offline, and the key
//            file is never opened. The mock answers each request as the fixed key would, from a copy kept elsewhere,
//            so the score must equal the offline score. Nothing leaves this machine.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.join(__dirname, '..');
const REPO = path.join(PACKAGE, '../..');
const argv = process.argv.slice(2);
let built = path.join(REPO, '.artifacts/lifepack/renee-snow-emergency-parking');
const variants = [];
for (let i = 0; i < argv.length; i += 1) {
  if (argv[i] === '--built') built = path.resolve(argv[++i]);
  else variants.push(argv[i]);
}
if (!variants.length) variants.push('reference', 'hedging', 'move-in-s2-edit', 'stale-back-friday');
if (!fs.existsSync(path.join(built, 'lifepack-build.json'))) { console.error(`${built} is not a to-harbor build`); process.exit(2); }

const FAKE_KEY = 'fake-usable-key-for-judge-mode-test';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'judge-mode-test-'));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true })); // also when something fails
const tests = path.join(tmp, 'tests');
fs.cpSync(path.join(built, 'tests'), tests, { recursive: true });
const keyFile = path.join(tests, 'judge-key.json');
const answersFile = path.join(tmp, 'mock-answers.json'); // the mock's own copy; the verifier never sees this path
fs.copyFileSync(keyFile, answersFile);
const votes = JSON.parse(fs.readFileSync(path.join(tests, 'rubrics.json'), 'utf8')).judge.votes;

// Loaded into the verifier's process with --require.
const preload = path.join(tmp, 'preload.cjs');
fs.writeFileSync(preload, `'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const KEY = path.resolve(process.env.JMT_KEY_FILE);
const answers = process.env.JMT_ANSWERS ? JSON.parse(fs.readFileSync(process.env.JMT_ANSWERS, 'utf8')).answers : null;
const log = { fetch: [], key_opened: [] };
const watch = (obj, names, prefix) => { for (const n of names) { const orig = obj[n]; obj[n] = function watched(p, ...rest) { if (typeof p === 'string' && path.resolve(p) === KEY) log.key_opened.push(prefix + n); return orig.call(this, p, ...rest); }; } };
watch(fs, ['readFileSync', 'existsSync', 'openSync', 'statSync', 'accessSync', 'readFile', 'open', 'createReadStream'], 'fs.');
watch(fs.promises, ['readFile', 'open', 'stat', 'access'], 'fs.promises.');
globalThis.fetch = async (url, init) => {
  const m = String(url).match(/^https:\\/\\/generativelanguage\\.googleapis\\.com\\/v1beta\\/models\\/([^/:]+):generateContent$/);
  const body = JSON.parse(init.body);
  const hash = crypto.createHash('sha256').update(JSON.stringify({ model: m ? decodeURIComponent(m[1]) : null, body })).digest('hex');
  log.fetch.push({ endpoint: !!m, api_key: init.headers['x-goog-api-key'], hash });
  if (!answers) throw new Error('fetch called in an offline run');
  const answer = answers[hash] ? answers[hash].answer : 'no';
  const json = { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ reason: 'mock judge (judge-mode-test)', answer }) }] } }], modelVersion: 'mock-gemini', responseId: 'mock' };
  return { ok: true, status: 200, headers: { get: () => null }, json: async () => json };
};
process.on('exit', () => { fs.writeFileSync(process.env.JMT_LOG, JSON.stringify(log)); });
`);

const baseEnv = () => { const env = { ...process.env }; delete env.GEMINI_API_KEY; delete env.PALE_JUDGE_PENDING; return env; };

function finalState(variant) {
  const r = spawnSync(process.execPath, [path.join(REPO, 'scripts/lifepack/local-run.cjs'), built, '--agent', 'oracle', '--variant', variant, '--keep'], { encoding: 'utf8', env: baseEnv() });
  const kept = (r.stdout.match(/^kept: (.+)$/m) || [])[1];
  if (r.status !== 0 || !kept) throw new Error(`local-run ${variant} failed:\n${r.stdout}${r.stderr}`);
  const state = path.join(tmp, `${variant}-state.json`);
  fs.copyFileSync(path.join(kept, 'logs/verifier/state.json'), state);
  fs.rmSync(kept, { recursive: true, force: true });
  return state;
}

function verify(variant, state, label, keyEnv, live) {
  const out = path.join(tmp, `${variant}-${label}`);
  fs.mkdirSync(out);
  const logFile = path.join(out, 'preload-log.json');
  const env = { ...baseEnv(), ...keyEnv, JMT_LOG: logFile, JMT_KEY_FILE: keyFile, ...(live ? { JMT_ANSWERS: answersFile } : {}) };
  const r = spawnSync(process.execPath, ['--require', preload, path.join(tests, 'test_outcomes.cjs'), state, out], { encoding: 'utf8', env });
  if (r.status !== 0) throw new Error(`${variant} ${label}: verifier exit ${r.status}\n${r.stdout}${r.stderr}`);
  const read = (f) => JSON.parse(fs.readFileSync(path.join(out, f), 'utf8'));
  return { log: JSON.parse(fs.readFileSync(logFile, 'utf8')), judge: read('judge.json'), outcome: read('outcome.json'), judgeText: fs.readFileSync(path.join(out, 'judge.json'), 'utf8') };
}

let failures = 0;
const need = (ok, message) => { if (!ok) { failures += 1; console.log(`  FAIL  ${message}`); } return ok; };
for (const variant of variants) {
  const state = finalState(variant);
  const offline = [['unset', {}], ['empty', { GEMINI_API_KEY: '' }], ['unused', { GEMINI_API_KEY: 'unused' }]].map(([label, env]) => ({ label, ...verify(variant, state, label, env, false) }));
  const asked = offline[0].judge.record.map((r) => r.request_sha256);
  const score = offline[0].outcome.score;
  let ok = need(asked.length > 0, `${variant}: the judge was asked nothing, so this variant proves nothing`);
  for (const o of offline) {
    ok = need(o.judge.record.every((r) => r.source === 'fixed key'), `${variant} ${o.label}: a question was not answered by the fixed key`) && ok;
    ok = need(o.log.fetch.length === 0, `${variant} ${o.label}: fetch was called ${o.log.fetch.length} time(s)`) && ok;
    ok = need(o.log.key_opened.length > 0, `${variant} ${o.label}: the fixed key was not read`) && ok;
    ok = need(JSON.stringify(o.judge.record.map((r) => r.request_sha256)) === JSON.stringify(asked) && o.outcome.score === score, `${variant} ${o.label}: other questions or score than with the key unset`) && ok;
  }
  const live = verify(variant, state, 'live', { GEMINI_API_KEY: FAKE_KEY }, true);
  const liveAsked = live.judge.record.map((r) => r.request_sha256);
  ok = need(live.judge.record.every((r) => r.source === 'model'), `${variant} live: a question was not sent to the live judge`) && ok;
  ok = need(JSON.stringify(liveAsked) === JSON.stringify(asked), `${variant} live: other questions than offline`) && ok;
  ok = need(live.log.fetch.length === votes * asked.length, `${variant} live: ${live.log.fetch.length} requests for ${asked.length} question(s) x ${votes} votes`) && ok;
  ok = need(live.log.fetch.every((f) => f.endpoint && f.api_key === FAKE_KEY), `${variant} live: a request went elsewhere or without the key header`) && ok;
  ok = need(asked.every((h) => live.log.fetch.filter((f) => f.hash === h).length === votes), `${variant} live: a question was not asked ${votes} times`) && ok;
  ok = need(live.log.key_opened.length === 0, `${variant} live: the fixed key was opened (${live.log.key_opened.join(', ')})`) && ok;
  ok = need(!live.judgeText.includes(FAKE_KEY), `${variant} live: the key is in judge.json`) && ok;
  ok = need(live.outcome.score === score, `${variant} live: score ${live.outcome.score}, offline ${score}`) && ok;
  console.log(ok
    ? `PASS  ${variant.padEnd(18)} ${asked.length} question(s), score ${score}. Offline (unset, empty, "unused"): all from the fixed key, key read, 0 requests. Live (fake key): all ${live.log.fetch.length} requests to the Gemini endpoint, same questions, key file never opened.`
    : `FAIL  ${variant.padEnd(18)} ${asked.length} question(s), offline score ${score}: see the failures above`);
}
console.log(failures ? `${failures} check(s) failed` : `PASS: ${variants.length} variant(s), both judge branches as specified`);
process.exit(failures ? 1 : 0);
