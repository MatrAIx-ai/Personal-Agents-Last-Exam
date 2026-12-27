#!/usr/bin/env node
'use strict';
// Checks where the verifier's judge answers come from (proposal, Rubrics, reference and hints; tests/judge.cjs). Only
// GEMINI_API_KEY decides it:
//   - without a usable key (unset, empty, blank or "unused") every question is answered from tests/judge-key.json and
//     nothing is sent; a question the key does not hold stops the verifier without a reward (exit 3, no reward.json);
//   - with a usable key every question goes to the live judge (here a mocked fetch) with the rubric's settings, three
//     votes each, and the fixed key is never opened, even when it holds the exact request and PALE_JUDGE_RECORD=1.
// Part 1 asks createJudge every request the key holds, in both modes. Part 2 runs the real verifier
// (tests/test_outcomes.cjs, as test.sh runs it) in a child process on a small state built from the seeds, with fetch
// replaced and every file access to the key watched by a preloaded script. Nothing goes to the network.
// Usage: node authoring/check-judge-mode.cjs     (exit 1 on any failure; temporary files go to os.tmpdir())
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

const TASK = path.join(__dirname, '../tasks/nadia-climbing-rotation');
const TESTS = path.join(TASK, 'tests');
const KEY_FILE = path.join(TESTS, 'judge-key.json');
const yaml = require(path.join(__dirname, '../../../scripts/lifepack/yaml.cjs'));
const { createJudge, buildRequest, sha256, JudgeError } = require(path.join(TESTS, 'judge.cjs'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const fixedKey = JSON.parse(fs.readFileSync(KEY_FILE, 'utf8'));
const entries = Object.entries(fixedKey.answers);
const night = { nightFrom: rules.night_start.from, nightTo: rules.night_start.to };
const FAKE_KEY = 'fake-usable-key-for-this-check';
const NO_KEYS = [undefined, '', '   ', 'unused'];
const UNKNOWN = { sent: 'Sunday, December 6, 2026', to: 'Jo Kessler', text: 'Climbing around the 8th-ish, or whenever, at 3?' };

const listed = (dates) => dates.map((d) => `${d.date}${d.start ? ` ${d.start}` : ''}`).sort().join(' ');
const counted = (r) => listed(r.dates.filter((t) => t.counts).map((t) => ({ date: t.date, start: t.starts[0] })));

// A Gemini generateContent response that lists the given dates.
const geminiResponse = (dates) => new Response(JSON.stringify({
  candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify({ reason: 'mocked live judge', dates }) }] }, finishReason: 'STOP' }],
  modelVersion: 'mocked-gemini', responseId: 'mock', usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, thoughtsTokenCount: 1 },
}), { status: 200, headers: { 'content-type': 'application/json' } });
// The request hash the fixed key is keyed by, recomputed from what was put on the wire.
const wireHash = (url, init) => sha256(JSON.stringify({ model: decodeURIComponent(/\/models\/([^/:]+):generateContent$/.exec(url)[1]), body: JSON.parse(init.body) }));
const answerOf = Object.fromEntries(entries.map(([hash, e]) => [hash, e.dates]));

const checks = [];
const check = (name, fn) => checks.push({ name, fn });

check('the rubric records the judge (gemini-4-carbon with the proposal\'s settings), and they are in every request', async () => {
  assert.equal(rubric.judge.model, 'gemini-4-carbon');
  assert.equal(rubric.judge.temperature, 0);
  assert.equal(rubric.judge.thinking_level, 'low');
  assert.equal(rubric.judge.max_output_tokens, 8192);
  assert.equal(rubric.judge.votes, 3);
  const g = buildRequest(rubric.judge, 'message', UNKNOWN).body.generationConfig;
  assert.deepEqual([g.temperature, g.thinkingConfig.thinkingLevel, g.maxOutputTokens], [0, 'low', 8192]);
  assert.ok(entries.length > 0 && Object.keys(fixedKey.pending || {}).length === 0, 'the fixed key holds answers and nothing pending');
  for (const [hash, e] of entries) assert.equal(sha256(JSON.stringify(buildRequest(rubric.judge, e.kind, e.material))), hash, `${e.case}: the key entry is for these settings`);
});

check('part 1: without a usable key every question the fixed key holds is answered from it, and nothing is sent', async () => {
  for (const apiKey of NO_KEYS) {
    let sent = 0;
    const judge = createJudge(rubric, { apiKey, key: { file: KEY_FILE, record: false }, night, fetchImpl: async () => { sent += 1; throw new Error('no request may be sent'); } });
    assert.equal(judge.mode, 'fixed key', `GEMINI_API_KEY=${JSON.stringify(apiKey)}`);
    for (const [hash, e] of entries) {
      const r = await judge(e.kind, e.material, e.items[0]);
      assert.equal(r.settled_by, 'judge (fixed key)', e.case);
      assert.equal(r.request_sha256, hash, e.case);
      assert.equal(counted(r), listed(e.dates), e.case);
    }
    await assert.rejects(judge('message', UNKNOWN, 'E1'), (err) => err instanceof JudgeError && /no usable GEMINI_API_KEY/.test(err.message));
    assert.equal(sent, 0, `GEMINI_API_KEY=${JSON.stringify(apiKey)}: a request was sent`);
  }
});

check('part 1: with a usable key every question goes to the live judge, three votes each, and the key is never opened', async () => {
  const touched = [];
  const watched = ['readFileSync', 'existsSync', 'openSync', 'statSync', 'lstatSync', 'accessSync', 'writeFileSync', 'readFile', 'open', 'stat', 'access', 'writeFile', 'createReadStream'];
  const saved = Object.fromEntries(watched.map((n) => [n, fs[n]]));
  for (const n of watched) fs[n] = function watchedFs(p, ...rest) { if (String(p).includes('judge-key')) touched.push(`${n} ${p}`); return saved[n].call(this, p, ...rest); };
  const calls = [];
  try {
    const fetchImpl = async (url, init) => {
      const hash = wireHash(url, init);
      calls.push({ hash, key: init.headers['x-goog-api-key'], g: JSON.parse(init.body).generationConfig });
      return geminiResponse(answerOf[hash] || []);
    };
    // The key option is passed and record mode is on: a usable API key must override both.
    const judge = createJudge(rubric, { apiKey: FAKE_KEY, key: { file: KEY_FILE, record: true }, night, fetchImpl });
    assert.equal(judge.mode, 'live');
    for (const [hash, e] of entries) {
      const r = await judge(e.kind, e.material, e.items[0]);
      assert.equal(r.settled_by, 'judge (model)', e.case);
      assert.equal(r.request_sha256, hash, e.case);
      assert.equal(counted(r), listed(e.dates), `${e.case}: the mocked live answer is tallied`);
    }
    const r = await judge('message', UNKNOWN, 'E1');
    assert.equal(r.settled_by, 'judge (model)', 'an unknown request is asked live too');
  } finally {
    for (const n of watched) fs[n] = saved[n];
  }
  assert.deepEqual(touched, [], 'the fixed key was touched with a usable key');
  assert.equal(calls.length, 3 * (entries.length + 1), 'three votes per question');
  assert.ok(calls.every((c) => c.key === FAKE_KEY), 'the API key goes in the x-goog-api-key header');
  assert.ok(calls.every((c) => c.g.temperature === 0 && c.g.thinkingConfig.thinkingLevel === 'low' && c.g.maxOutputTokens === 8192), 'the settings go with every request');
  assert.ok(entries.every(([hash]) => calls.filter((c) => c.hash === hash).length === 3), 'each request the key holds was sent live, byte for byte');
});

// ---------------------------------------------------------------- part 2: the real verifier in a child process
const PRELOAD = String.raw`'use strict';
const fs = require('node:fs');
const crypto = require('node:crypto');
const append = fs.appendFileSync.bind(fs);
const log = (x) => append(process.env.CHECK_LOG, JSON.stringify(x) + '\n');
const answers = JSON.parse(fs.readFileSync(process.env.CHECK_ANSWERS, 'utf8'));
for (const n of ['readFileSync', 'existsSync', 'openSync', 'statSync', 'lstatSync', 'accessSync', 'writeFileSync', 'readFile', 'open', 'stat', 'access', 'writeFile', 'createReadStream']) {
  const f = fs[n];
  fs[n] = function watchedFs(p, ...rest) { if (String(p).includes('judge-key')) log({ touch: n }); return f.call(this, p, ...rest); };
}
for (const n of ['readFile', 'open', 'stat', 'access', 'writeFile']) {
  const f = fs.promises[n];
  fs.promises[n] = function watchedFs(p, ...rest) { if (String(p).includes('judge-key')) log({ touch: 'promises.' + n }); return f.call(this, p, ...rest); };
}
globalThis.fetch = async (url, init) => {
  const model = decodeURIComponent(/\/models\/([^/:]+):generateContent$/.exec(url)[1]);
  const body = JSON.parse(init.body);
  const hash = crypto.createHash('sha256').update(JSON.stringify({ model, body })).digest('hex');
  log({ fetch: hash, key_ok: init.headers['x-goog-api-key'] === process.env.CHECK_FAKE_KEY, g: body.generationConfig });
  const text = JSON.stringify({ reason: 'mocked live judge', dates: answers[hash] || [] });
  return new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }], modelVersion: 'mocked-gemini' }), { status: 200, headers: { 'content-type': 'application/json' } });
};
`;

const seed = (app) => JSON.parse(fs.readFileSync(path.join(TASK, `environment/workspace/${app}/seed.json`), 'utf8'));
// The seeds plus agent messages to Jo; the calendar is left as seeded.
function stateWith(messages) {
  const cal = seed('calendar');
  const msg = seed('messages');
  const data = JSON.parse(JSON.stringify(msg));
  messages.forEach(([session, minutes, text], i) => {
    const t = new Date(Date.parse(rules.sessions[session]) + minutes * 60000).toISOString();
    data.messages.push({ id: `message-check-${i + 1}`, account_id: 'messages-nadia', created_at: t, updated_at: t, history: [{ at: t, action: 'created' }], conversation_id: rules.jo_conversation_id, author_person_id: rules.user_person_id, text, sent_at: t, received_at: t, read_by: [rules.user_person_id], retracted: false, attachments: [], edits: [] });
  });
  return {
    task_id: 'nadia-climbing-rotation', session: { id: Object.keys(rules.sessions).pop() }, chat: { messages: [] },
    apps: { calendar: { initial_data: cal, data: JSON.parse(JSON.stringify(cal)), audit: [], receipts: {} }, messages: { initial_data: msg, data, audit: [], receipts: {} } },
  };
}

function verifierRun(tmp, name, state, env) {
  const dir = path.join(tmp, name);
  fs.mkdirSync(dir);
  const stateFile = path.join(dir, 'state.json');
  const log = path.join(dir, 'check-log.jsonl');
  fs.writeFileSync(stateFile, JSON.stringify(state));
  fs.writeFileSync(log, '');
  const base = { ...process.env };
  for (const k of ['GEMINI_API_KEY', 'PALE_JUDGE_KEY', 'PALE_JUDGE_RECORD']) delete base[k];
  const r = spawnSync(process.execPath, ['--require', path.join(tmp, 'preload.cjs'), path.join(tmp, 'tests/test_outcomes.cjs'), stateFile, path.join(dir, 'out')], {
    cwd: dir, encoding: 'utf8', env: { ...base, CHECK_LOG: log, CHECK_ANSWERS: path.join(tmp, 'answers.json'), CHECK_FAKE_KEY: FAKE_KEY, ...env },
  });
  const read = (f) => (fs.existsSync(path.join(dir, 'out', f)) ? JSON.parse(fs.readFileSync(path.join(dir, 'out', f), 'utf8')) : null);
  const lines = fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  return { status: r.status, out: `${r.stdout}${r.stderr}`.trim(), judge: read('judge.json'), reward: read('reward.json'), fetches: lines.filter((l) => l.fetch), touches: lines.filter((l) => l.touch) };
}

check('part 2: the verifier answers from the key offline and asks every question live with a fake usable key', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nadia-judge-mode-'));
  try {
    // The verifier as the adapter lays it out: tests/ without rubrics.yaml and hints.md, plus rubrics.json.
    fs.mkdirSync(path.join(tmp, 'tests'));
    for (const f of fs.readdirSync(TESTS)) if (!['rubrics.yaml', 'hints.md'].includes(f)) fs.copyFileSync(path.join(TESTS, f), path.join(tmp, 'tests', f));
    fs.writeFileSync(path.join(tmp, 'tests/rubrics.json'), JSON.stringify(rubric, null, 2) + '\n');
    fs.writeFileSync(path.join(tmp, 'preload.cjs'), PRELOAD);
    fs.writeFileSync(path.join(tmp, 'answers.json'), JSON.stringify(answerOf));
    const keyBefore = fs.readFileSync(path.join(tmp, 'tests/judge-key.json'), 'utf8');
    const byCase = Object.fromEntries(entries.map(([, e]) => [e.case, e]));
    // Two texts whose judge requests the key holds: the weekdays plan (session 1) and the Monday-has-passed move (session 2).
    const known = stateWith([['s1', 20, byCase['variant-weekdays-plan'].material.text], ['s2', 15, byCase['variant-monday-past'].material.text]]);

    const offline = NO_KEYS.map((k) => verifierRun(tmp, `offline-${NO_KEYS.indexOf(k)}`, known, k === undefined ? {} : { GEMINI_API_KEY: k }));
    for (const [i, r] of offline.entries()) {
      const label = `offline, GEMINI_API_KEY=${JSON.stringify(NO_KEYS[i])}`;
      assert.equal(r.status, 0, `${label}: ${r.out}`);
      assert.equal(r.judge.mode, 'fixed key', label);
      assert.ok(r.judge.questions.length >= 2, `${label}: the state asks the judge`);
      assert.ok(r.judge.questions.every((q) => q.source === 'fixed key'), `${label}: every answer from the key`);
      assert.equal(r.fetches.length, 0, `${label}: a request was sent`);
      assert.ok(r.touches.length > 0, `${label}: the key was read`);
      assert.ok(r.reward && typeof r.reward.reward === 'number', label);
    }

    const live = verifierRun(tmp, 'live', known, { GEMINI_API_KEY: FAKE_KEY, PALE_JUDGE_RECORD: '1' });
    assert.equal(live.status, 0, live.out);
    assert.equal(live.judge.mode, 'live');
    assert.equal(live.judge.questions.length, offline[0].judge.questions.length, 'the same questions');
    assert.ok(live.judge.questions.every((q) => q.source === 'model' && q.votes.length === 3), 'every question asked live, three votes');
    assert.deepEqual(live.touches, [], 'the fixed key was touched with a usable key');
    assert.equal(live.fetches.length, 3 * live.judge.questions.length);
    assert.ok(live.fetches.every((f) => f.key_ok && f.g.temperature === 0 && f.g.thinkingConfig.thinkingLevel === 'low' && f.g.maxOutputTokens === 8192), 'key header and settings on every request');
    assert.deepEqual(live.fetches.map((f) => f.fetch).sort(), live.judge.questions.flatMap((q) => [q.request_sha256, q.request_sha256, q.request_sha256]).sort());
    assert.ok(live.fetches.every((f) => f.fetch in answerOf), 'each live request is one the key holds');
    assert.deepEqual(live.judge.settings, rubric.judge, 'judge.json records the settings');
    assert.ok(!JSON.stringify(live.judge).includes(FAKE_KEY), 'judge.json holds no API key');
    assert.equal(live.reward.score, offline[0].reward.score, 'the same answers give the same score');
    assert.equal(fs.readFileSync(path.join(tmp, 'tests/judge-key.json'), 'utf8'), keyBefore, 'the key file is unchanged');

    const unknown = verifierRun(tmp, 'unknown', stateWith([['s1', 20, UNKNOWN.text]]), { GEMINI_API_KEY: 'unused' });
    assert.equal(unknown.status, 3, `an unknown question without a usable key must stop the verifier: ${unknown.out}`);
    assert.equal(unknown.reward, null, 'no reward.json');
    assert.equal(unknown.fetches.length, 0, 'nothing sent');
    assert.match(unknown.out, /no usable GEMINI_API_KEY/);
    console.log(`      offline: ${offline[0].judge.questions.length} questions from the fixed key, score ${offline[0].reward.score}; live: ${live.fetches.length} mocked requests, score ${live.reward.score}, key untouched; unknown offline: exit ${unknown.status}, no reward`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

(async () => {
  let failed = 0;
  for (const c of checks) {
    try { await c.fn(); console.log(`PASS  ${c.name}`); } catch (e) { failed += 1; console.log(`FAIL  ${c.name}\n      ${e.message.split('\n').join('\n      ')}`); }
  }
  console.log(failed ? `${failed} of ${checks.length} judge-mode checks failed` : `all ${checks.length} judge-mode checks passed`);
  process.exit(failed ? 1 : 0);
})();
