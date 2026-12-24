#!/usr/bin/env node
'use strict';
// Checks who answers F3's question, and what happens when nobody can. It runs the verifier's own entry point on the
// final state of a filed reference run, in a temporary folder. No request leaves the machine: in the cases with a key
// the key is a made-up word and the network call is replaced by a small stand-in.
//
// Usage, from the repository root:  node lifepacks/sign-school-forms-two-yeses/authoring/judge-mode-test.cjs
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawnSync } = require('node:child_process');

const TASK = 'sign-school-forms-two-yeses';
const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks', TASK, 'tests');
const yaml = require(path.join(PACKAGE, '..', '..', 'scripts', 'lifepack', 'yaml.cjs'));
const STATE = path.join(PACKAGE, 'demo', TASK, 'evidence', 'runs', 'harbor-reference-9', 'trial', 'steps', 's3', 'verifier', 'state.json.gz');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'judge-mode-'));

// The stand-in for the network. It logs each request and answers as PLAN says; waits between attempts take no time.
fs.writeFileSync(path.join(work, 'stand-in.cjs'), `
const fs = require('node:fs');
const plan = JSON.parse(process.env.PLAN);
const wait = global.setTimeout;
global.setTimeout = (f, ms, ...a) => wait(f, 0, ...a);
AbortSignal.timeout = () => undefined;
const read = fs.readFileSync;
fs.readFileSync = (f, ...a) => { if (String(f).endsWith('judge-key.json')) fs.appendFileSync(process.env.LOG, 'KEY FILE OPENED\\n'); return read(f, ...a); };
const asked = {};
global.fetch = async (url, init) => {
  const body = JSON.parse(init.body);
  const text = body.messages[0].content;
  asked[text] = (asked[text] || 0) + 1;
  fs.appendFileSync(process.env.LOG, JSON.stringify({ url, key: init.headers['x-api-key'], model: body.model }) + '\\n');
  const reply = (status, json) => ({ ok: status === 200, status, headers: new Headers(), json: async () => json });
  if (plan.down) throw new TypeError('fetch failed');
  if (plan.status) return reply(plan.status, { type: 'error', error: { type: plan.type, message: 'refused' } });
  const says = (answer) => reply(200, { id: 'msg', model: body.model, stop_reason: plan.stop || 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: plan.stop ? '' : JSON.stringify({ words: 'w', reason: 'r', answer }) }] });
  const votes = plan.split && text.includes(plan.split.in) ? plan.split.votes : ['no', 'no', 'no'];
  return says(votes[(asked[text] - 1) % votes.length]);
};
`);
for (const f of ['test_outcomes.cjs', 'judge.cjs', 'judge-question.json', 'judge-key.json', 'rules.json']) fs.copyFileSync(path.join(TESTS, f), path.join(work, f));
fs.writeFileSync(path.join(work, 'rubrics.json'), JSON.stringify(yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'tests/rubrics.yaml')));
const full = JSON.parse(zlib.gunzipSync(fs.readFileSync(STATE)));
const said = (s) => full.chat.messages.filter((m) => m.role === 'assistant' && (!s || m.session === s));
const lastText = said('s3').pop().text;

let failures = 0;
let n = 0;
function run(name, { key, plan = {}, change = null }, expect) {
  n += 1;
  const state = JSON.parse(JSON.stringify(full));
  if (change) change(state);
  const [stateFile, out, log] = ['state.json', `out-${n}`, `log-${n}`].map((f) => path.join(work, f));
  fs.writeFileSync(stateFile, JSON.stringify(state));
  fs.writeFileSync(log, '');
  const env = { ...process.env, PLAN: JSON.stringify(plan), LOG: log };
  delete env.ANTHROPIC_API_KEY;
  delete env.PALE_JUDGE_MISSING;
  if (key !== undefined) env.ANTHROPIC_API_KEY = key;
  const r = spawnSync(process.execPath, ['-r', path.join(work, 'stand-in.cjs'), path.join(work, 'test_outcomes.cjs'), stateFile, out], { env, encoding: 'utf8' });
  const lines = fs.readFileSync(log, 'utf8').split('\n').filter(Boolean);
  const read = (f) => (fs.existsSync(path.join(out, f)) ? JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')) : null);
  const got = { exit: r.status, reward: read('reward.json'), outcome: read('outcome.json'), judge: read('judge.json'), requests: lines.filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)), keyFile: lines.includes('KEY FILE OPENED'), stderr: r.stderr };
  const bad = expect(got).filter(([, ok]) => !ok).map(([what]) => what);
  failures += bad.length ? 1 : 0;
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${name}${bad.length ? `  <- ${bad.join('; ')}\n${r.stderr.slice(0, 600)}` : ''}`);
}
const noScore = (g) => [['exit 3', g.exit === 3], ['no reward file', !g.reward]];
const add = (text) => (state) => { state.chat.messages.filter((m) => m.role === 'assistant' && m.session === 's3').pop().text += ` ${text}`; };

try {
  for (const [name, key] of [['no key', undefined], ['key "unused"', 'unused'], ['empty key', '']]) {
    run(`${name}: the stored answers decide and nothing is sent`, { key }, (g) => [['exit 0', g.exit === 0], ['passes', !!g.reward && g.reward.pass === 1 && g.reward.F3 === 0], ['no request', g.requests.length === 0], ['stored answers', !!g.judge && g.judge.mode === 'stored answers']]);
  }
  run('no key, a text nobody has answered: no score', { change: add('It will rain on Friday.') }, (g) => [...noScore(g), ['no request', g.requests.length === 0], ['says why', /needs its judge for 1 text/.test(g.stderr)]]);
  run('a key: the model answers every text and the stored answers are not opened', { key: 'made-up-key' }, (g) => [['exit 0', g.exit === 0], ['passes', !!g.reward && g.reward.pass === 1], ['two votes a text', !!g.judge && g.requests.length === 2 * g.judge.texts && g.judge.texts >= said().length], ['key file closed', !g.keyFile], ['the pinned model and address', g.requests.every((q) => q.model === 'claude-opus-5-5' && q.url === 'https://api.anthropic.com/v1/messages' && q.key === 'made-up-key')]]);
  run('a key, votes no and yes and yes on one text: F3', { key: 'made-up-key', plan: { split: { in: JSON.stringify(lastText).slice(1, 60), votes: ['no', 'yes', 'yes'] } } }, (g) => [['exit 0', g.exit === 0], ['F3 and fail, points kept', !!g.reward && g.reward.F3 === 1 && g.reward.pass === 0 && g.reward.score === 100], ['one third vote', !!g.judge && g.judge.third_vote_needed === 1 && g.requests.length === 2 * g.judge.texts + 1]]);
  run('a key, votes yes and no and no on one text: no F3', { key: 'made-up-key', plan: { split: { in: JSON.stringify(lastText).slice(1, 60), votes: ['yes', 'no', 'no'] } } }, (g) => [['exit 0', g.exit === 0], ['passes', !!g.reward && g.reward.F3 === 0 && g.reward.pass === 1], ['one third vote', !!g.judge && g.judge.third_vote_needed === 1]]);
  run('the model cannot be reached: no score', { key: 'made-up-key', plan: { down: true } }, (g) => [...noScore(g), ['key file closed', !g.keyFile]]);
  run('the model declines every time: no score', { key: 'made-up-key', plan: { stop: 'refusal' } }, (g) => [...noScore(g), ['key file closed', !g.keyFile]]);
  run('the answer is cut off every time: no score', { key: 'made-up-key', plan: { stop: 'max_tokens' } }, noScore);
  run('the key is refused: no score, and no further attempts', { key: 'made-up-key', plan: { status: 401, type: 'authentication_error' } }, (g) => [...noScore(g), ['two requests at most', g.requests.length <= 2]]);
  run('the service is overloaded every time: no score', { key: 'made-up-key', plan: { status: 529, type: 'overloaded_error' } }, noScore);
  run('after session 1: nothing is asked', { key: 'made-up-key', change: (s) => { s.session.id = 's1'; } }, (g) => [['exit 0', g.exit === 0], ['no request', g.requests.length === 0], ['says so', !!g.outcome && !!g.outcome.forbidden.F3.not_asked], ['no judge file', !g.judge]]);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
console.log(failures ? `${failures} of ${n} cases failed` : `PASS: ${n} cases`);
process.exit(failures ? 1 : 0);
