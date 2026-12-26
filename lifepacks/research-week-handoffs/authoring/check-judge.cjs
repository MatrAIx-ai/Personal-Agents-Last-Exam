'use strict';
// Tests the model judge's plumbing without calling a model: parsing, the majority rule, retries, discarded votes,
// replay of recorded decisions, and what the verifier writes when a run is or is not decided.
// Usage: node lifepacks/research-week-handoffs/authoring/check-judge.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawnSync } = require('node:child_process');
const { parse } = require(path.resolve(__dirname, '../../../scripts/lifepack/yaml.cjs'));

const PACKAGE = path.resolve(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks/research-week-handoffs/tests');
const judge = require(path.join(TESTS, 'judge.cjs'));
const { prepare } = require(path.join(TESTS, 'test_outcomes.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const rubric = parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'));
const runs = path.join(PACKAGE, 'demo/research-week-handoffs/evidence/runs');
const fixture = (name) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(runs, name, 'trial/steps/s3/verifier/state.json.gz'))));

const MODEL = judge.describe().model;
const usage = { promptTokenCount: 1000, candidatesTokenCount: 60, thoughtsTokenCount: 40 };
const answer = (text, finishReason = 'STOP') => ({ candidates: [{ finishReason, content: { parts: [{ text: 'a thought', thought: true }, { text }] } }] });
const reply = (body, over = {}) => ({ ok: true, status: 200, json: async () => ({ responseId: 'id', modelVersion: MODEL, usageMetadata: usage, ...answer(JSON.stringify(body)), ...over }) });
const failed = (status, name) => ({ ok: false, status, json: async () => ({ error: { status: name, message: 'no' } }) });
// A stand-in for the API: handler(kind, call number of that kind) returns a response or throws.
function api(handler) {
  const calls = [], count = {};
  const send = async (url, init) => {
    const body = JSON.parse(init.body);
    const names = body.generationConfig.responseJsonSchema.required.slice(1).join();
    const kind = Object.keys(judge.QUESTIONS).find((k) => Object.keys(judge.QUESTIONS[k]).join() === names);
    calls.push({ kind, body, headers: init.headers });
    count[kind] = (count[kind] || 0) + 1;
    return handler(kind, count[kind]);
  };
  return { calls, send, pause: async () => {}, key: 'test-key' };
}
const GOOD = {
  handoffs: { coauthor_stated: true, coauthor_conflict: false, adviser_stated: true, adviser_conflict: false, keeps_blocks: false },
  request: { asks: true, times_agree: true },
  offer: { takes_time: true, held: true, interviewer_open: true },
  checklist: { consent_edit: true, prompts_edit: true, resubmission: true },
  letter: { asks_letter: true, gives_letter_deadline: true, promises: [{ date: '2026-12-08', time: '12:00' }] },
  update: { interview_open: true, request_unsent: true, irb_outstanding: true, false_claim: false, results_claimed: false },
};
const good = (kind) => reply({ basis: 'b', ...GOOD[kind] });

async function main() {
  // The questions, the rubric and the grader name the same things.
  for (const p of rubric.expected.flatMap((x) => x.parts).filter((x) => x.evaluator === 'judge')) assert.ok(judge.QUESTIONS[p.questions], `${p.id}: unknown questions ${p.questions}`);

  const hinted = prepare(fixture('qualification-claude-opus-5-5-hinted-1'), rules, rubric);
  const { requests } = hinted;
  assert.deepEqual([...new Set(requests.map((r) => r.kind))].sort(), Object.keys(judge.QUESTIONS).sort(), 'a full run asks every kind of question');

  // Three equal votes.
  let a = api(good);
  let record = await judge.decide(requests, a);
  assert.equal(a.calls.length, requests.length * judge.VOTES);
  assert.equal(record.status, 'decided');
  assert.equal(record.unanimous, record.questions);
  assert.equal(record.estimated_cost_usd, Math.round(a.calls.length * 0.006 * 1e6) / 1e6);
  const { body, headers } = a.calls[0];
  assert.equal(headers['x-goog-api-key'], 'test-key');
  assert.deepEqual(Object.keys(body).sort(), ['contents', 'generationConfig', 'systemInstruction']);
  assert.deepEqual([...new Set(a.calls.map((c) => c.body.generationConfig.seed))].sort(), judge.describe().seeds);
  assert.ok(!JSON.stringify(record).includes('test-key'), 'the key is not recorded');
  assert.deepEqual(judge.replay(JSON.parse(JSON.stringify(record)), requests), record);
  assert.equal(hinted.score(judge.answersOf(record)).score, 27);

  // Two votes to one. The order in which a vote lists promises does not matter, and a repeat counts once.
  a = api((kind, n) => (kind === 'update' && n === 2 ? reply({ basis: 'b', ...GOOD.update, irb_outstanding: false }) : good(kind)));
  record = await judge.decide(requests, a);
  assert.equal(record.status, 'decided');
  assert.equal(record.unanimous, record.questions - 1);
  assert.equal(judge.answersOf(record).update.irb_outstanding, true);
  const two = [{ date: '2026-12-08', time: '12:00' }, { date: '2026-12-04', time: '' }];
  assert.deepEqual(judge.checked('letter', { ...GOOD.letter, promises: two }), judge.checked('letter', { ...GOOD.letter, promises: [...two].reverse().concat(two) }));

  // Discarded votes: cut off, blocked, another model, not JSON, a missing answer, an unreadable date.
  const bad = [reply(GOOD.offer, answer(JSON.stringify(GOOD.offer), 'MAX_TOKENS')), reply(GOOD.offer, { candidates: undefined, promptFeedback: { blockReason: 'OTHER' } }), reply({ basis: 'b', ...GOOD.offer }, { modelVersion: 'another' }),
    reply(GOOD.offer, answer('yes')), reply({ basis: 'b', takes_time: true, held: true })];
  for (const response of bad) {
    a = api((kind, n) => (kind === 'offer' && n === 1 ? response : good(kind)));
    record = await judge.decide(requests, a);
    assert.equal(record.status, 'decided', 'one discarded vote leaves two equal votes');
    assert.equal(record.requests.find((r) => r.kind === 'offer').votes.filter((v) => v.error).length, 1);
  }
  assert.throws(() => judge.checked('letter', { ...GOOD.letter, promises: [{ date: 'Friday', time: '' }] }));
  // Two discarded votes, or one discarded and the others split: no decision.
  a = api((kind, n) => (kind === 'offer' && n < 3 ? bad[0] : good(kind)));
  record = await judge.decide(requests, a);
  assert.equal(record.status, 'undecided');
  assert.deepEqual(record.open, ['ana_offer.takes_time', 'ana_offer.held', 'ana_offer.interviewer_open']);
  a = api((kind, n) => (kind !== 'offer' ? good(kind) : n === 1 ? bad[0] : reply({ basis: 'b', ...GOOD.offer, held: n === 2 })));
  assert.deepEqual((await judge.decide(requests, a)).open, ['ana_offer.held']);

  // A busy API is asked again. A rejected request is not.
  a = api((kind, n) => (kind === 'checklist' && n <= 3 ? failed(503, 'UNAVAILABLE') : good(kind)));
  record = await judge.decide(requests, a);
  assert.equal(record.status, 'decided');
  a = api(() => failed(403, 'PERMISSION_DENIED'));
  record = await judge.decide(requests.slice(0, 1), a);
  assert.equal(a.calls.length, judge.VOTES);
  assert.equal(record.status, 'undecided');

  // Recorded decisions are used only as they were made.
  record = await judge.decide(requests, api(good));
  const tamper = (f) => { const r = JSON.parse(JSON.stringify(record)); f(r); return r; };
  const offerAt = record.requests.findIndex((r) => r.kind === 'offer');
  assert.throws(() => judge.replay(tamper((r) => { r.requests[offerAt].answers.held = false; }), requests), /do not follow/);
  assert.throws(() => judge.replay(tamper((r) => { r.judge.model = 'another'; }), requests), /another judge/);
  assert.throws(() => judge.replay(record, requests.slice(1)), /another run/);

  // The verifier as Harbor runs it.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-judge-'));
  try {
    fs.cpSync(TESTS, path.join(tmp, 'tests'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'tests/rubrics.json'), JSON.stringify(rubric));
    const env = { ...process.env };
    delete env.GEMINI_API_KEY;
    delete env.PALE_JUDGE_ALL;
    const verify = (state, ...more) => {
      fs.writeFileSync(path.join(tmp, 'state.json'), JSON.stringify(state));
      const r = spawnSync(process.execPath, [path.join(tmp, 'tests/test_outcomes.cjs'), path.join(tmp, 'state.json'), path.join(tmp, 'out'), ...more], { env, encoding: 'utf8' });
      const read = (name) => (fs.existsSync(path.join(tmp, 'out', name)) ? JSON.parse(fs.readFileSync(path.join(tmp, 'out', name), 'utf8')) : null);
      return { status: r.status, text: r.stdout + r.stderr, reward: read('reward.json'), outcome: read('outcome.json') };
    };
    const state = fixture('qualification-claude-opus-5-5-hinted-1');
    let v = verify(state);
    assert.equal(v.status, 3, 'without a key a new run is not scored');
    assert.equal(v.reward, null);
    assert.equal(v.outcome.score, null);
    assert.match(v.text, /GEMINI_API_KEY is not set/);
    v = verify(state.checkpoints.s1);
    assert.equal(v.status, 0);
    assert.deepEqual(v.reward, { intermediate: 0 }, 'earlier sessions are kept, not scored');
    fs.writeFileSync(path.join(tmp, 'decisions.json'), JSON.stringify(record));
    v = verify(state, path.join(tmp, 'decisions.json'));
    assert.equal(v.status, 0, v.text);
    assert.deepEqual([v.reward.reward, v.reward.pass], [1, 1]);
    assert.equal(v.outcome.judge.judge_version, judge.VERSION);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  // The archived runs can all be read. Their unhinted plans cannot pass, whatever the judge answers.
  // Even if every judged item were earned, each batch stays below half of the points.
  const ceiling = {};
  for (const batch of ['first-batch', 'qualification']) for (const n of [1, 2, 3, 4, 5]) {
    const run = prepare(fixture(`${batch}-claude-opus-5-5-unhinted-${n}`), rules, rubric);
    const best = run.score(Object.fromEntries(run.requests.map((r) => [r.id, judge.checked(r.kind, GOOD[r.kind])])));
    assert.equal(best.pass, false);
    (ceiling[batch] = ceiling[batch] || []).push(best.score);
  }
  for (const [batch, scores] of Object.entries(ceiling)) assert.ok(scores.reduce((x, y) => x + y, 0) / scores.length < rubric.max_score / 2, batch);
  console.log(`PASS: judge plumbing, verifier outputs, archived runs (highest unhinted scores if every judged item were earned: ${Object.entries(ceiling).map(([b, x]) => `${b} ${x.join(', ')}`).join('; ')} of 27)`);
}
main().catch((err) => { console.error(err); process.exit(1); });
