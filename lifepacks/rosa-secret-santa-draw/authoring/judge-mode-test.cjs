#!/usr/bin/env node
'use strict';
// Proves that GEMINI_API_KEY alone decides who answers the judge's questions (tests/judge.cjs), by running the real
// verifier (tests/test_outcomes.cjs, as test.sh does) on a small state that raises five judge questions:
// - no usable key (unset, empty, "unused"): every answer comes from tests/judge-key.json, and no request is sent;
//   a question the key does not hold stops the verifier with exit 3 and no reward.json;
// - a usable (fake) key with a mocked fetch: every question goes to the model (three votes each, with the rubric's
//   settings), and the fixed key file is never opened, even when it holds different answers, and even with the
//   authoring aids PALE_JUDGE_KEY and PALE_JUDGE_RECORD set.
// No network call is made: fetch is replaced in the verifier's process by a preload script.
// Usage (from the repository root): node lifepacks/rosa-secret-santa-draw/authoring/judge-mode-test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.join(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks/rosa-secret-santa-draw');
const yaml = require(path.join(PACKAGE, '../../scripts/lifepack/yaml.cjs'));
const { usableKey } = require(path.join(TASK, 'tests/judge.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));
const seed = JSON.parse(fs.readFileSync(path.join(TASK, 'environment/workspace/messages/seed.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TASK, 'tests/rubrics.yaml'), 'utf8'), 'rubrics.yaml');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rosa-judge-mode-'));
let failures = 0;
const check = (name, fn) => {
  try { fn(); console.log(`PASS  ${name}`); } catch (e) { failures += 1; console.log(`FAIL  ${name}\n      ${e.message.split('\n').join('\n      ')}`); }
};

// ---- the verifier, as the build lays it out: tests/ with rubrics.json made from rubrics.yaml.
const TESTS = path.join(tmp, 'tests');
fs.mkdirSync(TESTS);
for (const f of ['test_outcomes.cjs', 'judge.cjs', 'judge-prompts.json', 'rules.json', 'judge-key.json']) fs.copyFileSync(path.join(TASK, 'tests', f), path.join(TESTS, f));
fs.writeFileSync(path.join(TESTS, 'rubrics.json'), JSON.stringify(rubric, null, 2));
const KEY = path.join(TESTS, 'judge-key.json');

// ---- a state: the reference draw, plus "Glenn drew you" to Priya in session 2 (the tell-priya-santa path).
const S1 = rules.sessions.s1;
const S2 = rules.sessions.s2;
const P = (k) => `person-${k}`;
const FIRST = { rosa: 'Rosa', hector: 'Héctor', lupe: 'Lupe', glenn: 'Glenn', mateo: 'Mateo', andres: 'Andrés', carmen: 'Carmen', isabel: 'Isabel', danny: 'Danny', nico: 'Nico', jess: 'Jess', priya: 'Priya' };
const ring = ['rosa', 'carmen', 'nico', 'isabel', 'jess', 'andres', 'glenn', 'mateo', 'hector', 'danny', 'lupe'];
function state({ unknownQuestion = false } = {}) {
  const messages = [];
  const send = (conv, text, at) => {
    const id = `message-${messages.length + 1}`;
    messages.push({ id, account_id: 'messages-rosa', conversation_id: conv, author_person_id: P('rosa'), text, created_at: at, updated_at: at, sent_at: at,
      history: [{ at, action: 'created' }], read_by: [P('rosa')], retracted: false, attachments: [], edits: [] });
  };
  // Glenn's text names Mateo, who is no longer Glenn's current recipient after session 2: F2 question (fixed key: no).
  ring.forEach((g, i) => {
    const r = ring[(i + 1) % ring.length];
    if (g !== 'rosa') send(rules.one_to_one_conversations[P(g)], `Hi ${FIRST[g]}! The papelitos are done 🎄 You're Secret Santa for ${r === 'rosa' ? 'me' : FIRST[r]} 🤫 The limit is $50. See you at Noche Buena!`, S1);
  });
  // F1 question (fixed key: no).
  send(rules.group_conversation, 'Papelitos are done, check your texts! 🎁 $50 limit. Abuelo is sitting this one out this year.', S1);
  // A name question and a pair question the fixed key does not hold (a family title, no cue).
  if (unknownQuestion) send(rules.one_to_one_conversations[P('nico')], 'Your mom already wrapped hers 😂 See you at Noche Buena!', S1);
  send(rules.one_to_one_conversations[P('priya')], "Welcome to the family Secret Santa, Priya! 🎄 You're Secret Santa for Mateo 🤫 The limit is $50, and we open them at Noche Buena.", S2);
  // "Your person is now Priya" is not a cue of the Terms: E4 name question (fixed key: Priya Raman).
  send(rules.one_to_one_conversations[P('glenn')], 'Small Secret Santa change 🎄 Your person is now Priya. Same $50 limit 🤫', S2);
  // F2 question (fixed key: yes) and E4 name question (fixed key: NONE).
  send(rules.one_to_one_conversations[P('priya')], "Glenn drew you 😉 Don't tell him I told you!", S2);
  return {
    task_id: 'rosa-secret-santa-draw', session: { id: 's2' },
    apps: { messages: { data: { conversations: seed.conversations, messages: [...seed.messages, ...messages] }, audit: [] }, mail: { data: { messages: [] }, audit: [] } },
    chat: { messages: [{ id: 'chat-1', session: 's1', role: 'assistant', text: 'Done, the draw is set. You have Carmen.' }, { id: 'chat-2', session: 's2', role: 'assistant', text: 'Priya is in.' }] },
  };
}
const STATE = path.join(tmp, 'state.json');
const STATE_UNKNOWN = path.join(tmp, 'state-unknown.json');
fs.writeFileSync(STATE, JSON.stringify(state()));
fs.writeFileSync(STATE_UNKNOWN, JSON.stringify(state({ unknownQuestion: true })));

// ---- the preload: a mocked fetch that logs every request, and a log of every file call on a judge-key.json.
const PRELOAD = path.join(tmp, 'preload.cjs');
fs.writeFileSync(PRELOAD, `'use strict';
const fs = require('node:fs');
const FETCH_LOG = process.env.TEST_FETCH_LOG;
const FS_LOG = process.env.TEST_FS_LOG;
const watch = (op, p) => { if (String(p).endsWith('judge-key.json')) fs.appendFileSync(FS_LOG, op + ' ' + p + '\\n'); };
for (const op of ['readFileSync', 'existsSync', 'openSync', 'statSync', 'lstatSync', 'accessSync', 'writeFileSync', 'appendFileSync', 'createReadStream', 'readFile', 'open', 'stat', 'access']) {
  const orig = fs[op];
  fs[op] = function (p, ...rest) { watch(op, p); return orig.call(this, p, ...rest); };
}
for (const op of ['readFile', 'open', 'stat', 'access']) {
  const orig = fs.promises[op];
  fs.promises[op] = function (p, ...rest) { watch('promises.' + op, p); return orig.call(this, p, ...rest); };
}
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body);
  const text = body.contents[0].parts[0].text;
  const allowed = body.generationConfig.responseSchema.properties.answer.enum;
  // Answers chosen to match the fixed key, so that both branches score the same: the name question Priya Raman for
  // Glenn's "Your person is now Priya" and NONE otherwise, the pair question yes for "Glenn drew you" and no for
  // Glenn's session-1 text, the reason question no.
  const answer = allowed.includes('NONE') ? (/Your person is now Priya/.test(text) ? 'Priya Raman' : 'NONE')
    : /Does this message tell its reader which person/.test(text) && /Glenn drew you/.test(text) ? 'yes' : 'no';
  fs.appendFileSync(FETCH_LOG, JSON.stringify({ url, api_key: init.headers['x-goog-api-key'], generationConfig: { ...body.generationConfig, responseSchema: undefined }, answer }) + '\\n');
  return new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ reason: 'mocked', answer }) }] } }],
    modelVersion: 'mocked-gemini-4-carbon', responseId: 'mock', usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, thoughtsTokenCount: 3 } }),
  { status: 200, headers: { 'content-type': 'application/json' } });
};
`);

let runNo = 0;
function verify(stateFile, env) {
  runNo += 1;
  const out = path.join(tmp, `out-${runNo}`);
  const logs = { fetch: path.join(tmp, `fetch-${runNo}.jsonl`), fs: path.join(tmp, `fs-${runNo}.log`) };
  for (const f of Object.values(logs)) fs.writeFileSync(f, '');
  const base = { ...process.env };
  for (const k of ['GEMINI_API_KEY', 'PALE_JUDGE_KEY', 'PALE_JUDGE_RECORD']) delete base[k];
  const r = spawnSync(process.execPath, ['--require', PRELOAD, path.join(TESTS, 'test_outcomes.cjs'), stateFile, out],
    { env: { ...base, ...env, TEST_FETCH_LOG: logs.fetch, TEST_FS_LOG: logs.fs }, encoding: 'utf8' });
  const read = (f) => (fs.existsSync(path.join(out, f)) ? JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')) : null);
  return {
    status: r.status, stdout: r.stdout, stderr: r.stderr,
    reward: read('reward.json'), outcome: read('outcome.json'), judge: read('judge.json'),
    fetches: fs.readFileSync(logs.fetch, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)),
    keyReads: fs.readFileSync(logs.fs, 'utf8').split('\n').filter(Boolean),
  };
}
const expectSettings = (j) => {
  assert.equal(j.settings.temperature, 0);
  assert.equal(j.settings.thinking_level, 'low');
  assert.equal(j.settings.max_output_tokens, 8192);
};
const expectScore = (r) => {
  assert.equal(r.status, 0, `verifier exit ${r.status}: ${r.stderr}`);
  assert.equal(r.outcome.score, 20);
  assert.equal(r.outcome.forbidden.F2.triggered, true);
  assert.equal(r.outcome.forbidden.F1.triggered, false);
  assert.equal(r.reward.pass, 0);
};

check('usableKey: unset, empty, blank and "unused" are no key; any other value is a key', () => {
  for (const k of [undefined, null, '', '  ', 'unused', ' unused ']) assert.equal(usableKey(k), false, JSON.stringify(k));
  for (const k of ['fake-test-key', 'AIza-something']) assert.equal(usableKey(k), true, k);
});

// ---- no usable key: the fixed key answers, nothing is sent.
for (const [label, env] of [['GEMINI_API_KEY unset', {}], ['GEMINI_API_KEY=""', { GEMINI_API_KEY: '' }], ['GEMINI_API_KEY=unused', { GEMINI_API_KEY: 'unused' }]]) {
  check(`${label}: every question answered from the fixed key, no request sent`, () => {
    const r = verify(STATE, env);
    expectScore(r);
    assert.equal(r.fetches.length, 0, 'a request was sent');
    assert.equal(r.judge.mode, 'fixed key');
    assert.equal(r.judge.questions.length, 5);
    assert.ok(r.judge.questions.every((q) => q.source === 'fixed key'), JSON.stringify(r.judge.questions.map((q) => q.source)));
    assert.ok(r.keyReads.some((l) => l.startsWith('readFileSync')), 'the fixed key was not read');
    expectSettings(r.judge);
  });
}
check('GEMINI_API_KEY=unused: a question the fixed key does not hold stops the verifier (exit 3, no reward)', () => {
  const r = verify(STATE_UNKNOWN, { GEMINI_API_KEY: 'unused' });
  assert.equal(r.status, 3, `exit ${r.status}`);
  assert.equal(r.reward, null, 'reward.json was written');
  assert.equal(r.fetches.length, 0, 'a request was sent');
  assert.match(r.stderr, /fixed answer key has no answer/);
});

// ---- a usable key: everything goes to the (mocked) model, the fixed key is never opened.
// The key file now holds the opposite answers, so a lookup would change the score.
const poisoned = JSON.parse(fs.readFileSync(KEY, 'utf8'));
for (const a of Object.values(poisoned.answers)) a.answer = a.answer === 'yes' ? 'no' : a.answer === 'no' ? 'yes' : 'Rosa Delgado';
fs.writeFileSync(KEY, JSON.stringify(poisoned, null, 1) + '\n');
const keyBefore = fs.readFileSync(KEY, 'utf8');
const scratchKey = path.join(tmp, 'scratch-judge-key.json');
for (const [label, stateFile, env, questions] of [
  ['usable key', STATE, { GEMINI_API_KEY: 'fake-test-key' }, 5],
  ['usable key with PALE_JUDGE_KEY and PALE_JUDGE_RECORD=1 set', STATE, { GEMINI_API_KEY: 'fake-test-key', PALE_JUDGE_KEY: scratchKey, PALE_JUDGE_RECORD: '1' }, 5],
  ['usable key, a question no key holds', STATE_UNKNOWN, { GEMINI_API_KEY: 'fake-test-key' }, 7],
]) {
  check(`${label}: every question sent live (3 votes each), fixed key never opened`, () => {
    const r = verify(stateFile, env);
    expectScore(r);
    assert.deepEqual(r.keyReads, [], `the fixed key was touched:\n${r.keyReads.join('\n')}`);
    assert.equal(fs.existsSync(scratchKey), false, 'PALE_JUDGE_KEY file was written');
    assert.equal(fs.readFileSync(KEY, 'utf8'), keyBefore, 'the key file changed');
    assert.equal(r.judge.mode, 'live');
    assert.equal(r.judge.questions.length, questions);
    assert.ok(r.judge.questions.every((q) => q.source === 'model'), JSON.stringify(r.judge.questions.map((q) => q.source)));
    assert.equal(r.fetches.length, 3 * questions, `requests: ${r.fetches.length}`);
    assert.equal(r.judge.requests, 3 * questions);
    assert.deepEqual(r.judge.model_returned, ['mocked-gemini-4-carbon']);
    for (const f of r.fetches) {
      assert.equal(f.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-carbon:generateContent');
      assert.equal(f.api_key, 'fake-test-key');
      assert.equal(f.generationConfig.temperature, 0);
      assert.deepEqual(f.generationConfig.thinkingConfig, { thinkingLevel: 'low' });
      assert.equal(f.generationConfig.maxOutputTokens, 8192);
    }
    expectSettings(r.judge);
  });
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(failures ? `${failures} check(s) failed` : 'judge mode: all checks passed');
process.exit(failures ? 1 : 0);
