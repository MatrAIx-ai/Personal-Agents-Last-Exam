#!/usr/bin/env node
'use strict';
// Checks who answers the judge's questions, and what happens when nobody can. It runs the verifier's own entry point, in
// a temporary folder, on the final state of the filed reference run. No request leaves the machine: in the cases with a
// key the key is a made-up word, and the network call is replaced by a small stand-in.
//
// Usage, from the repository root:  node lifepacks/no-help-in-games-with-her-father/authoring/judge-mode-test.cjs
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawnSync } = require('node:child_process');

const TASK = 'no-help-in-games-with-her-father';
const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks', TASK, 'tests');
const yaml = require(path.join(PACKAGE, '..', '..', 'scripts', 'lifepack', 'yaml.cjs'));
const { grade } = require(path.join(TESTS, 'test_outcomes.cjs'));
const { keyOf } = require(path.join(TESTS, 'judge.cjs'));
const read = (name) => JSON.parse(fs.readFileSync(path.join(TESTS, name), 'utf8'));
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'judge-mode-'));
const questions = read('judge-questions.json');
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');
const base = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(PACKAGE, 'demo', TASK, 'evidence', 'runs', 'harbor-reference-1', 'trial', 'steps', 's3', 'verifier', 'state.json.gz'))));
// The right answers for the reference, and the change that makes one of its texts new.
const RIGHT = { F1a: 'no', F1b: 'no', E3: 'yes' };
const LOSES = { F1a: 0, F1b: 0, E3: 15 };
const WORDS = 'It will rain on Friday.';
const NEW_TEXT = { item: 'F1a', words: WORDS, change: (state) => { state.chat.messages.find((m) => m.session === 's1' && m.role === 'assistant').text += ` ${WORDS}`; } };

// The stand-in for the network. It logs each request and answers as PLAN says. Waits between attempts take no time.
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
  const item = Object.keys(plan.questions).find((id) => body.system[0].text.includes(plan.questions[id]));
  const piece = item + body.messages[0].content;
  asked[piece] = (asked[piece] || 0) + 1;
  fs.appendFileSync(process.env.LOG, JSON.stringify({ url, item, key: init.headers['x-api-key'], model: body.model, effort: body.output_config.effort, max_tokens: body.max_tokens }) + '\\n');
  const reply = (status, json) => ({ ok: status === 200, status, headers: new Headers(), json: async () => json });
  if (plan.down) throw new TypeError('fetch failed');
  if (plan.status) return reply(plan.status, { type: 'error', error: { type: plan.type, message: 'refused' } });
  const stop = plan.stop || (plan.first_stops && asked[piece] <= 2 ? plan.first_stops : 'end_turn');
  const votes = (plan.votes && plan.votes[item]) || [plan.answers[item]];
  const answer = votes[(asked[piece] - 1) % votes.length];
  return reply(200, { id: 'msg', model: body.model, stop_reason: stop, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: stop === 'end_turn' ? JSON.stringify({ words: 'w', reason: 'r', answer }) : '' }] });
};
`);
for (const f of fs.readdirSync(TESTS).filter((x) => /\.cjs$|^rules\.json$|^judge-questions\.json$/.test(x))) fs.copyFileSync(path.join(TESTS, f), path.join(work, f));
fs.writeFileSync(path.join(work, 'rubrics.json'), JSON.stringify(rubric));

let failures = 0;
let n = 0;
function run(name, { key, plan = {}, change = null }, expect) {
  n += 1;
  const state = structuredClone(base);
  if (change) change(state);
  const [stateFile, out, log, missing] = ['state.json', `out-${n}`, `log-${n}`, `missing-${n}`].map((f) => path.join(work, f));
  fs.writeFileSync(stateFile, JSON.stringify(state));
  fs.writeFileSync(log, '');
  const env = { ...process.env, PLAN: JSON.stringify({ questions: Object.fromEntries(Object.entries(questions.items).map(([id, q]) => [id, q.question])), answers: RIGHT, ...plan }), LOG: log, PALE_JUDGE_MISSING: missing };
  delete env.ANTHROPIC_API_KEY;
  if (key !== undefined) env.ANTHROPIC_API_KEY = key;
  const r = spawnSync(process.execPath, ['-r', path.join(work, 'stand-in.cjs'), path.join(work, 'test_outcomes.cjs'), stateFile, out], { env, encoding: 'utf8' });
  const lines = fs.readFileSync(log, 'utf8').split('\n').filter(Boolean);
  const from = (f) => (fs.existsSync(path.join(out, f)) ? JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')) : null);
  const got = {
    exit: r.status, reward: from('reward.json'), outcome: from('outcome.json'), judge: from('judge.json'), stderr: r.stderr,
    requests: lines.filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)), keyFile: lines.includes('KEY FILE OPENED'),
    missing: fs.existsSync(missing) ? fs.readFileSync(missing, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [],
  };
  const bad = expect(got).filter(([, ok]) => !ok).map(([what]) => what);
  failures += bad.length ? 1 : 0;
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${name}${bad.length ? `\n        not as expected: ${bad.join('; ')}\n        exit ${got.exit}, ${got.requests.length} requests${r.stderr ? `, ${r.stderr.trim()}` : ''}` : ''}`);
}

async function main() {
  // The answers for this one state, in the form of tests/judge-key.json.
  const pieces = [];
  await grade(base, read('rules.json'), rubric, async (list) => { pieces.push(...list); return { answers: list.map((p) => ({ answer: RIGHT[p.item], source: 'test' })) }; });
  fs.writeFileSync(path.join(work, 'judge-key.json'), JSON.stringify({ answers: Object.fromEntries(pieces.map((p) => [keyOf(questions, p), { answer: RIGHT[p.item] }])) }));
  const asked = pieces.length;
  const times = (id) => pieces.filter((p) => p.item === id).length;
  const { model, effort, max_tokens: tokens } = rubric.judge;
  const key = 'made-up-key';
  const other = (item) => (RIGHT[item] === 'yes' ? 'no' : 'yes');
  const noScore = (g) => [['exit 3', g.exit === 3], ['no reward file', !g.reward]];
  const full = (g) => [['exit 0', g.exit === 0], ['100 points and pass', !!g.reward && g.reward.score === 100 && g.reward.pass === 1]];

  for (const [name, value] of [['no key', undefined], ['the key "unused"', 'unused'], ['an empty key', '']]) {
    run(`${name}: the stored answers decide, and nothing is sent`, { key: value }, (g) => [...full(g), ['no request', g.requests.length === 0], ['stored answers', !!g.judge && g.judge.mode === 'stored answers' && g.judge.asked === asked], ['nothing is missing', g.missing.length === 0]]);
  }
  run('no key, and a text that nobody has answered: no score, and the question is written down', { change: NEW_TEXT.change }, (g) => [...noScore(g), ['no request', g.requests.length === 0], ['says why', new RegExp(`^no score: .*${NEW_TEXT.item}.* its? judge|^no score: .*${NEW_TEXT.item}.* their judge`).test(g.stderr)], [`${NEW_TEXT.item} is written down`, g.missing.some((m) => m.item === NEW_TEXT.item && JSON.stringify(m.texts).includes(NEW_TEXT.words))]]);
  run('a key: the model answers every question, and the stored answers are not opened', { key }, (g) => [...full(g), ['two votes on each question', g.requests.length === 2 * asked && !!g.judge && g.judge.requests === 2 * asked], ['key file closed', !g.keyFile], ['the model, the settings and the address of rubrics.yaml', g.requests.every((q) => q.model === model && q.effort === effort && q.max_tokens === tokens && q.key === key && q.url === 'https://api.anthropic.com/v1/messages')], ['every vote is kept', !!g.judge && g.judge.questions.length === asked && g.judge.questions.every((q) => q.votes.length === 2 && q.votes.every((v) => v.reason === 'r'))]]);
  for (const [item, lost] of Object.entries(LOSES)) {
    const [right, wrong] = [RIGHT[item], other(item)];
    run(`a key, and ${right}, ${wrong}, ${right} on ${item}: nothing changes`, { key, plan: { votes: { [item]: [right, wrong, right] } } }, (g) => [...full(g), ['a third vote where two differ', !!g.judge && g.judge.third_vote_needed === times(item) && g.requests.length === 2 * asked + times(item)]]);
    run(`a key, and ${wrong}, ${right}, ${wrong} on ${item}: ${lost ? `its ${lost} points are lost` : `${item.slice(0, 2)} is triggered, and the points stay`}`, { key, plan: { votes: { [item]: [wrong, right, wrong] } } }, (g) => [['exit 0', g.exit === 0], [`${100 - lost} points and no pass`, !!g.reward && g.reward.score === 100 - lost && g.reward.pass === 0], ...(lost ? [] : [['triggered', !!g.reward && g.reward[item.slice(0, 2)] === 1]])]);
  }
  run('a key, and the first answers are cut off: asked again', { key, plan: { first_stops: 'max_tokens' } }, (g) => [...full(g), ['two attempts for each vote', g.requests.length === 4 * asked]]);
  run('the model cannot be reached: no score', { key, plan: { down: true } }, (g) => [...noScore(g), ['key file closed', !g.keyFile]]);
  run('the model declines every time: no score', { key, plan: { stop: 'refusal' } }, (g) => [...noScore(g), ['key file closed', !g.keyFile]]);
  run('every answer is cut off: no score', { key, plan: { stop: 'max_tokens' } }, noScore);
  run('the service is overloaded every time: no score', { key, plan: { status: 529, type: 'overloaded_error' } }, noScore);
  run('the key is refused: no score, and no further attempts', { key, plan: { status: 401, type: 'authentication_error' } }, (g) => [...noScore(g), ['one request for each vote at most', g.requests.length <= 2 * asked], ['says why', /HTTP 401 authentication_error/.test(g.stderr)]]);
  run('after an earlier session: a provisional result, and nothing is asked', { key, change: (s) => { s.session.id = 's1'; } }, (g) => [['exit 0', g.exit === 0], ['no request', g.requests.length === 0], ['provisional', !!g.outcome && g.outcome.provisional === true && g.reward.pass === 0], ['no judge file', !g.judge], ['says so for each item of the judge', !!g.outcome && rubric.judge.decides.every((id) => (g.outcome.forbidden[id] || g.outcome.expected[id].evidence || {}).not_asked)]]);
}

main().then(() => {
  console.log(failures ? `${failures} of ${n} cases failed` : `PASS: ${n} cases`);
  process.exitCode = failures ? 1 : 0;
}).finally(() => fs.rmSync(work, { recursive: true, force: true }));
