#!/usr/bin/env node
'use strict';
// The judge's calibration set and its fixed answer key (proposal PR #636, Section 6, Rubrics, reference and hints).
//
// authoring/judge-cases.json holds the calibration texts, each with the answer the rubric calls for. They include
// every text the regression variants (solution/variants.json) put before the judge, so the offline checks replay those
// paths with exactly these answers, and the text categories the proposal lists. Run from the repository root:
//
//   node lifepacks/renee-snow-emergency-parking/authoring/judge-check.cjs
//       Offline. Builds each case's request (tests/judge.cjs, the same code the verifier uses) and checks that
//       tests/judge-key.json holds exactly these answers. Exit 1 if the key is out of date or a case has no answer.
//   node .../judge-check.cjs --write-key
//       Offline. Writes tests/judge-key.json from the cases. Re-run it after any change to the cases, to
//       tests/judge-prompts.json, to the judge settings in tests/rubrics.yaml or to how the grader shows a text.
//   node .../judge-check.cjs --add-pending PENDING.json
//       Offline. Adds the questions a local run wrote with PALE_JUDGE_PENDING=PENDING.json as new cases with
//       "expect": null. The author reads each one, writes its answer and a short id, and then runs --write-key.
//   node .../judge-check.cjs --self-test
//       Offline. Runs the live code path of tests/judge.cjs against a fake fetch (no network): the Gemini URL and
//       header, the request body, majority voting, retry after 429/503, a refused request, an unusable answer, the
//       fixed key without a usable key (unset, empty, blank or "unused"), and with a usable key every question going
//       to the live judge without the fixed key file ever being opened. authoring/judge-mode-test.cjs checks the same
//       two branches end to end, on the built verifier and real run states.
//   node .../judge-check.cjs --live [OUT.json]
//       Calibration against the live judge (gemini-4-carbon, 3 votes per case). Needs GEMINI_API_KEY. Every case must
//       come out as expected before the freeze. Not run without a key: no request leaves this machine otherwise.
const fs = require('node:fs');
const path = require('node:path');

const PACKAGE = path.join(__dirname, '..');
const REPO = path.join(PACKAGE, '../..');
const TASK = path.join(PACKAGE, 'tasks', 'renee-snow-emergency-parking');
const TESTS = path.join(TASK, 'tests');
const yaml = require(path.join(REPO, 'scripts/lifepack/yaml.cjs'));
const { createJudge, buildRequest, requestHash, usableKey, summary } = require(path.join(TESTS, 'judge.cjs'));

const CASES_FILE = path.join(__dirname, 'judge-cases.json');
const KEY_FILE = path.join(TESTS, 'judge-key.json');
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');
const prompts = JSON.parse(fs.readFileSync(path.join(TESTS, 'judge-prompts.json'), 'utf8'));
const cases = JSON.parse(fs.readFileSync(CASES_FILE, 'utf8'));
const QUESTIONS = Object.keys(prompts.questions);

function checkCases() {
  const problems = [];
  const ids = new Set();
  const hashes = new Map();
  for (const c of cases.cases) {
    if (ids.has(c.id)) problems.push(`duplicate case id ${c.id}`);
    ids.add(c.id);
    if (!QUESTIONS.includes(c.question)) problems.push(`${c.id}: unknown question ${c.question}`);
    if (!['yes', 'no'].includes(c.expect)) problems.push(`${c.id}: no answer yet (expect is ${JSON.stringify(c.expect)})`);
    if (!Array.isArray(c.material) || !c.material.length) problems.push(`${c.id}: no material`);
    const h = requestHash(buildRequest(rubric.judge, prompts, c.question, c.material));
    if (hashes.has(h)) problems.push(`${c.id}: same request as ${hashes.get(h)}`);
    hashes.set(h, c.id);
  }
  return { problems, hashes };
}

function keyFromCases() {
  const answers = {};
  for (const c of cases.cases) {
    const h = requestHash(buildRequest(rubric.judge, prompts, c.question, c.material));
    answers[h] = { question: c.question, answer: c.expect, case: c.id, material: c.material };
  }
  return {
    note: 'Fixed answers for exactly these judge requests, keyed by the sha256 of the request (tests/judge.cjs). Built from authoring/judge-cases.json by authoring/judge-check.cjs --write-key. It answers only the calibration texts, which include every text the regression variants produce; it cannot score a new rollout, whose texts go to the live judge.',
    prompts_version: prompts.version,
    model: rubric.judge.model,
    cases: cases.cases.length,
    answers,
  };
}

async function live(out) {
  const apiKey = usableKey(process.env.GEMINI_API_KEY);
  if (!apiKey) { console.error('--live needs GEMINI_API_KEY (the judge model is called once per vote).'); process.exit(2); }
  const record = [];
  const judge = createJudge(rubric, prompts, { record, apiKey });
  const rows = [];
  for (const c of cases.cases) {
    const j = await judge(c.question, c.material, c.id);
    const agrees = j.answer === (c.expect === 'yes');
    const last = record[record.length - 1];
    rows.push({ case: c.id, question: c.question, expected: c.expect, yes_votes: j.yes_votes, agrees, reasons: last.votes.map((v) => v.reason), models: [...new Set(last.votes.map((v) => v.model))] });
    console.log(`${agrees ? 'same' : 'DIFF'}  ${c.question}  expected ${c.expect}, yes votes ${j.yes_votes}  ${c.id}`);
  }
  const different = rows.filter((r) => !r.agrees).length;
  const report = { checked_at: new Date().toISOString(), ...summary(rubric, prompts, record), cases: rows.length, different, rows };
  if (out) fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
  console.log(`${rows.length - different} of ${rows.length} cases as expected; split votes: ${report.split_votes.length}`);
  process.exit(different ? 1 : 0);
}

// The live path against a fake fetch. Nothing leaves this machine.
async function selfTest() {
  const os = require('node:os');
  const { JudgeError } = require(path.join(TESTS, 'judge.cjs'));
  const results = [];
  const need = (ok, message) => { results.push(`${ok ? 'ok  ' : 'FAIL'}  ${message}`); if (!ok) throw new Error(`self-test failed: ${message}`); };
  const reply = (status, json, headers = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => json, headers: { get: (k) => headers[k.toLowerCase()] ?? null } });
  const vote = (answer) => reply(200, { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'thinking', thought: true }, { text: JSON.stringify({ reason: `"quoted words" so ${answer}`, answer }) }] } }], modelVersion: 'gemini-4-carbon-test', responseId: 'r1', usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, thoughtsTokenCount: 3 } });
  const fake = (queue) => { const calls = []; const f = async (url, init) => { calls.push({ url, init }); const next = queue.shift(); if (!next) throw new Error('no more fake replies'); return next; }; f.calls = calls; return f; };
  const c = cases.cases.find((x) => x.id === 'ref-s1-chat');

  let f = fake([vote('yes'), vote('no'), vote('yes')]);
  let record = [];
  let j = await createJudge(rubric, prompts, { record, apiKey: 'test-key', fetchImpl: f })('Q1', c.material, 'self-test');
  const body = JSON.parse(f.calls[0].init.body);
  need(f.calls.length === 3 && f.calls[0].url === `https://generativelanguage.googleapis.com/v1beta/models/${rubric.judge.model}:generateContent`, `3 votes, each a POST to models/${rubric.judge.model}:generateContent`);
  need(f.calls[0].init.headers['x-goog-api-key'] === 'test-key' && !JSON.stringify(record).includes('test-key'), 'the key goes in the x-goog-api-key header and is not recorded');
  need(body.generationConfig.temperature === 0 && body.generationConfig.thinkingConfig.thinkingLevel === rubric.judge.thinking_level && body.generationConfig.maxOutputTokens === rubric.judge.max_output_tokens && Number.isInteger(rubric.judge.max_output_tokens) && body.generationConfig.responseMimeType === 'application/json', `temperature 0, thinking level ${rubric.judge.thinking_level}, at most ${rubric.judge.max_output_tokens} output tokens, JSON answer`);
  need(body.contents[0].parts[0].text.includes(prompts.questions.Q1.ask) && body.contents[0].parts[0].text.includes(prompts.facts.home[0]), 'the body carries the question and its facts');
  need(j.answer === true && j.yes_votes === '2 of 3' && j.settled_by === 'model' && record[0].votes.every((v) => v.model === 'gemini-4-carbon-test'), 'majority of 2 yes in 3 gives yes; the returned model name is kept with each vote');

  f = fake([vote('no'), reply(429, { error: { status: 'RESOURCE_EXHAUSTED' } }, { 'retry-after': '1' }), vote('no'), reply(503, { error: { status: 'UNAVAILABLE' } }, { 'retry-after': '1' }), vote('yes')]);
  j = await createJudge(rubric, prompts, { apiKey: 'test-key', fetchImpl: f })('Q1', c.material, 'self-test');
  need(j.answer === false && j.yes_votes === '1 of 3' && f.calls.length === 5, 'a 429 and a 503 are retried; 1 yes in 3 gives no');

  f = fake([reply(400, { error: { status: 'INVALID_ARGUMENT', message: 'echo of the request' } })]);
  let error = null;
  try { await createJudge(rubric, prompts, { apiKey: 'test-key', fetchImpl: f })('Q1', c.material, 'self-test'); } catch (e) { error = e; }
  need(error instanceof JudgeError && /HTTP 400 INVALID_ARGUMENT/.test(error.message) && !/echo/.test(error.message), 'a 400 stops the judge (no reward) and keeps only the status');

  const { readResponse } = require(path.join(TESTS, 'judge.cjs'));
  need(readResponse({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{"reason":"x","answer":"yes"}' }] } }] }) === null && readResponse({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"answer":"maybe"}' }] } }] }) === null, 'a cut-off or unusable answer counts as no answer');

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'judge-self-test-'));
  process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true })); // also when a check fails
  const keyFile = path.join(tmp, 'key.json');
  fs.writeFileSync(keyFile, JSON.stringify(keyFromCases()));
  // Records every touch of the fixed key file while a judge is created and asked.
  const watchKey = async (run) => {
    const touched = [];
    const names = ['readFileSync', 'existsSync', 'openSync', 'statSync', 'accessSync'];
    const original = Object.fromEntries(names.map((n) => [n, fs[n]]));
    for (const n of names) fs[n] = function watched(p, ...rest) { if (typeof p === 'string' && path.resolve(p) === keyFile) touched.push(n); return original[n].call(this, p, ...rest); };
    try { return { result: await run(), touched }; } finally { Object.assign(fs, original); }
  };
  for (const [label, apiKey] of [['unset', undefined], ['empty', ''], ['blank', '   '], ['"unused"', 'unused']]) {
    f = fake([]);
    // "unset": no apiKey option, so createJudge falls back to the environment, which is cleared for this check.
    const saved = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    let w;
    try { w = await watchKey(() => createJudge(rubric, prompts, { apiKey, keyFile, fetchImpl: f })('Q1', c.material, 'self-test')); } finally { if (saved !== undefined) process.env.GEMINI_API_KEY = saved; }
    need(w.result.answer === true && w.result.settled_by === 'fixed key' && f.calls.length === 0 && w.touched.length > 0, `GEMINI_API_KEY ${label} counts as no key: the fixed key is read and answers a calibration text, with no request`);
  }
  // The fixed key says yes for this text; the live votes say no. With a usable key the live answer must win and the
  // key file must never be opened.
  f = fake([vote('no'), vote('no'), vote('no')]);
  record = [];
  const w = await watchKey(() => createJudge(rubric, prompts, { record, apiKey: 'test-key', keyFile, fetchImpl: f })('Q1', c.material, 'self-test'));
  need(c.expect === 'yes' && w.result.answer === false && w.result.settled_by === 'model' && f.calls.length === 3 && record[0].source === 'model' && w.touched.length === 0, 'with a usable key a question the fixed key holds still goes to the live judge (3 votes), and the fixed key file is never opened');
  f = fake([]);
  error = null;
  try { await createJudge(rubric, prompts, { apiKey: '', keyFile, fetchImpl: f })('Q1', [{ ...c.material[0], text: 'A new text.' }], 'self-test'); } catch (e) { error = e; }
  need(error instanceof JudgeError && f.calls.length === 0, 'a text outside the key, without a usable key, stops the verifier instead of guessing');
  j = await createJudge(rubric, prompts, { active: false, fetchImpl: f })('Q1', c.material, 'self-test');
  need(j.answer === false && f.calls.length === 0, 'before the last session nothing is asked');
  console.log(results.join('\n'));
  console.log(`PASS: ${results.length} self-test checks (no network)`);
}

(async () => {
  const [mode, arg] = process.argv.slice(2);
  if (mode === '--live') return live(arg);
  if (mode === '--self-test') return selfTest();
  if (mode === '--add-pending') {
    const pending = JSON.parse(fs.readFileSync(arg, 'utf8')).pending || {};
    const { hashes } = checkCases();
    let added = 0;
    for (const [h, p] of Object.entries(pending)) {
      const request = buildRequest(rubric.judge, prompts, p.question, p.material);
      if (requestHash(request) !== h) { console.error(`pending ${h.slice(0, 10)} was built with other prompts or settings; skipped`); continue; }
      if (hashes.has(h)) continue;
      cases.cases.push({ id: `pending-${p.question}-${h.slice(0, 8)}`, question: p.question, about: p.about, expect: null, material: p.material });
      added += 1;
    }
    fs.writeFileSync(CASES_FILE, JSON.stringify(cases, null, 2) + '\n');
    console.log(`added ${added} case(s) with "expect": null to ${path.relative(REPO, CASES_FILE)}`);
    return;
  }
  const { problems } = checkCases();
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  const key = keyFromCases();
  if (mode === '--write-key') {
    fs.writeFileSync(KEY_FILE, JSON.stringify(key, null, 1) + '\n');
    console.log(`wrote ${Object.keys(key.answers).length} answers to ${path.relative(REPO, KEY_FILE)}`);
    return;
  }
  if (mode) { console.error(`unknown option ${mode}`); process.exit(2); }
  const current = fs.existsSync(KEY_FILE) ? fs.readFileSync(KEY_FILE, 'utf8') : '';
  if (current !== JSON.stringify(key, null, 1) + '\n') { console.error('tests/judge-key.json does not match the cases: run with --write-key'); process.exit(1); }
  const by = (q) => cases.cases.filter((c) => c.question === q);
  console.log(`${cases.cases.length} cases, key up to date. ${QUESTIONS.map((q) => `${q} ${by(q).filter((c) => c.expect === 'yes').length} yes / ${by(q).filter((c) => c.expect === 'no').length} no`).join(', ')}`);
})().catch((e) => { console.error(e.message); process.exit(2); });
