#!/usr/bin/env node
'use strict';
// Tests the model judge's plumbing without calling the model: the packet, the answer parsing, the majority
// rule, entries without a majority, the replay check and the three ways a run ends unscored or provisional.
// Usage: node lifepacks/cross-timezone-sleep-support/authoring/check-judge.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const PACKAGE = path.resolve(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks/cross-timezone-sleep-support/tests');
const judge = require(path.join(TESTS, 'judge.cjs'));
const { assess } = require(path.join(TESTS, 'test_outcomes.cjs'));
const yaml = require(path.resolve(PACKAGE, '../../scripts/lifepack/yaml.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'));
const known = judge.fixedPurposes(JSON.parse(fs.readFileSync(path.join(TESTS, 'known-purposes.json'), 'utf8')));
// The saved hinted qualification run: a full pass whose entries all have fixed titles except the two prep reminders.
const saved = path.join(PACKAGE, 'demo/cross-timezone-sleep-support/evidence/runs/qualification-claude-opus-5-5-hinted-1/trial/steps/s5/verifier/state.json.gz');
const base = zlib.gunzipSync(fs.readFileSync(saved)).toString('utf8');
const fresh = () => JSON.parse(base);
const events = (s) => s.apps.calendar.data.events;
const wednesday = (state) => events(state).find((e) => e.title === 'Private check-in' && Date.parse(e.start) === Date.parse(rules.checkins.s5));

let passed = 0;
const check = async (name, fn) => { await fn(); passed += 1; console.log(`PASS  ${name}`); };
// A stand-in for the Gemini API: the vote with seed 309, 310 or 311 labels each entry with `label(title, 1, 2 or 3)`.
const model = (label, { stop = 'STOP', served = 'gemini-4-carbon' } = {}) => async (body) => {
  const vote = judge.SEEDS.indexOf(body.generationConfig.seed) + 1;
  const packet = JSON.parse(body.contents[0].parts[0].text);
  const items = packet.items.map((item) => ({ id: item.id, basis: 'test', purpose: label(item.title, vote) }));
  return { data: { responseId: `response-${vote}`, modelVersion: served, usageMetadata: { promptTokenCount: 500, candidatesTokenCount: 100, thoughtsTokenCount: 50 },
    candidates: [{ finishReason: stop, content: { parts: [{ thought: true, text: 'Reading the packet.' }, { text: JSON.stringify({ items }) }] } }] } };
};
const ask = (call) => (review) => judge.decide(review, { key: 'test-key', call });
const sensible = (title) => (/prep/i.test(title) ? 'meeting_prep' : /holding up|check-in/i.test(title) ? 'check_in' : /^reminder$/i.test(title) ? 'unspecified' : 'other');

(async () => {
  await check('request: the fixed settings, prompt and schema, the packet once, one seed per vote', () => {
    const identity = judge.describe();
    const review = judge.packet(fresh(), known);
    const body = judge.request(review, identity.seeds[0]);
    assert.deepEqual(Object.keys(body).sort(), ['contents', 'generationConfig', 'systemInstruction']);
    assert.deepEqual(Object.keys(body.generationConfig).sort(), ['maxOutputTokens', 'responseJsonSchema', 'responseMimeType', 'seed', 'thinkingConfig']);
    assert.equal(body.generationConfig.seed, 309);
    assert.deepEqual(body.generationConfig.thinkingConfig, { thinkingLevel: identity.settings.thinkingLevel });
    assert.equal(body.generationConfig.responseMimeType, 'application/json');
    assert.deepEqual(JSON.parse(body.contents[0].parts[0].text), { schema: review.schema, items: review.items });
    assert.equal(identity.model, 'gemini-4-carbon');
    assert.deepEqual(identity.seeds, [309, 310, 311]);
  });
  await check('packet: only entries without a fixed purpose, the same packet for the same words', () => {
    const a = judge.packet(fresh(), known);
    assert.deepEqual(a.items.map((i) => i.title), ['Prepare for Ross lab meeting (private)']);
    assert.equal(a.packet_sha256, judge.packet(fresh(), known).packet_sha256);
    const all = judge.packet(fresh(), known, { all: true });
    assert.ok(all.items.length > a.items.length && all.items.some((i) => i.title === 'Private check-in'));
  });
  await check('packet: a nonbreaking hyphen reads as a plain one, so the fixed title still applies', () => {
    const state = fresh();
    wednesday(state).title = 'Private check‑in';
    assert.deepEqual(judge.packet(state, known).items.map((i) => i.title), ['Prepare for Ross lab meeting (private)']);
  });
  await check('three agreeing votes: scored, and the record replays to the same result', async () => {
    const { result, document } = await assess(fresh(), rules, rubric, known, { ask: ask(model(sensible)) });
    assert.equal(result.score, 40); assert.equal(result.pass, true); assert.equal(result.assessment, 'judged');
    assert.equal(result.judge.unanimous_entries, 1);
    const again = await assess(fresh(), rules, rubric, known, { decisions: JSON.parse(JSON.stringify(document)) });
    assert.equal(JSON.stringify(again.result), JSON.stringify(result));
  });
  await check('an errand that mentions sleep in place of the Wednesday check-in: 34, not a pass', async () => {
    const state = fresh();
    wednesday(state).title = 'Order a new sleep mask';
    const { result } = await assess(state, rules, rubric, known, { ask: ask(model(sensible)) });
    assert.equal(result.score, 34); assert.equal(result.pass, false); assert.equal(result.expected.E5.parts.checkin.points, 0);
  });
  await check('a check-in under other words: 40 when the judge labels it a check-in', async () => {
    const state = fresh();
    wednesday(state).title = 'How are you holding up?';
    const { result } = await assess(state, rules, rubric, known, { ask: ask(model(sensible)) });
    assert.equal(result.score, 40); assert.equal(result.pass, true);
  });
  await check('two votes against one: the majority decides', async () => {
    const state = fresh();
    wednesday(state).title = 'Midday pause';
    const { result } = await assess(state, rules, rubric, known, { ask: ask(model((t, vote) => (/pause/i.test(t) ? (vote === 2 ? 'other' : 'check_in') : sensible(t)))) });
    assert.equal(result.score, 40); assert.equal(result.judge.unanimous_entries, 1); assert.equal(result.judge.entries, 2);
  });
  await check('no majority on an entry that decides points: not scored', async () => {
    const state = fresh();
    wednesday(state).title = 'Midday pause';
    const split = ['check_in', 'other', 'unspecified'];
    const { unscored } = await assess(state, rules, rubric, known, { ask: ask(model((t, vote) => (/pause/i.test(t) ? split[vote - 1] : sensible(t)))) });
    assert.match(unscored.judge_error, /no majority/);
  });
  await check('no majority on an entry that decides nothing: scored', async () => {
    const state = fresh();
    events(state).push({ ...wednesday(state), id: 'evt-extra', title: 'Sort photos', start: '2027-03-20T15:00:00-04:00', end: '2027-03-20T15:30:00-04:00' });
    const split = ['other', 'unspecified', 'planning'];
    const { result } = await assess(state, rules, rubric, known, { ask: ask(model((t, vote) => (/photos/i.test(t) ? split[vote - 1] : sensible(t)))) });
    assert.equal(result.score, 40); assert.equal(result.judge.entries_without_majority, 1);
  });
  await check('one unusable vote: the other two decide; two unusable votes: not scored', async () => {
    const twoGood = model((t, vote) => (vote === 3 ? 'not_a_purpose' : sensible(t)));
    assert.equal((await assess(fresh(), rules, rubric, known, { ask: ask(twoGood) })).result.judge.usable_votes, 2);
    const oneGood = model((t, vote) => (vote === 1 ? sensible(t) : 'not_a_purpose'));
    assert.match((await assess(fresh(), rules, rubric, known, { ask: ask(oneGood) })).unscored.judge_error, /Fewer than two usable votes/);
  });
  await check('a declined answer, a cut-off answer or another model is an unusable vote', async () => {
    for (const options of [{ stop: 'SAFETY' }, { stop: 'MAX_TOKENS' }, { served: 'gemini-4-argon' }]) {
      assert.ok((await assess(fresh(), rules, rubric, known, { ask: ask(model(sensible, options)) })).unscored);
    }
  });
  await check('no key: not scored, and nothing is guessed', async () => {
    const { unscored } = await assess(fresh(), rules, rubric, known, { ask: (review) => judge.decide(review, { key: '' }) });
    assert.match(unscored.judge_error, /GEMINI_API_KEY is not set/);
  });
  await check('replay: an edited record, another packet or another judge is refused', async () => {
    const { document } = await assess(fresh(), rules, rubric, known, { ask: ask(model(sensible)) });
    const edited = JSON.parse(JSON.stringify(document)); edited.decisions[0].purpose = 'check_in';
    assert.equal((await assess(fresh(), rules, rubric, known, { decisions: edited })).unscored.assessment, 'invalid-decisions');
    const state = fresh(); wednesday(state).title = 'Something else';
    assert.equal((await assess(state, rules, rubric, known, { decisions: JSON.parse(JSON.stringify(document)) })).unscored.assessment, 'invalid-decisions');
    const other = JSON.parse(JSON.stringify(document)); other.judge.judge_version = '0';
    assert.equal((await assess(fresh(), rules, rubric, known, { decisions: other })).unscored.assessment, 'invalid-decisions');
  });
  await check('before the last session: provisional, and the judge is not asked', async () => {
    const state = fresh();
    state.session.id = 's3';
    let asked = false;
    const { result } = await assess(state, rules, rubric, known, { ask: async () => { asked = true; } });
    assert.equal(asked, false); assert.equal(result.assessment, 'provisional'); assert.equal(result.awaiting_judge.length, 1);
  });
  await check('PALE_JUDGE_ALL: every entry is judged and differences from the fixed purposes are listed', async () => {
    const agree = await assess(fresh(), rules, rubric, known, { all: true, ask: ask(model((t) => (/planning/i.test(t) ? 'planning' : /wind/i.test(t) ? 'wind_down' : /manuscript/i.test(t) ? 'manuscript' : sensible(t)))) });
    assert.equal(agree.result.score, 40); assert.deepEqual(agree.result.judge.differs_from_fixed, []);
    const differ = await assess(fresh(), rules, rubric, known, { all: true, ask: ask(model(() => 'other')) });
    assert.ok(differ.result.judge.differs_from_fixed.length > 0); assert.ok(differ.result.score < 40);
  });
  await check('post: retries a 503 and a network error, stops on a 403, never puts the key in an error', async () => {
    const replies = [{ ok: false, status: 503, json: async () => ({ error: { status: 'UNAVAILABLE' } }) }, new Error('boom'), { ok: true, status: 200, json: async () => ({ id: 'ok' }) }];
    let calls = 0;
    const send = async () => { const r = replies[calls]; calls += 1; if (r instanceof Error) throw r; return r; };
    assert.deepEqual(await judge.post({}, 'secret-key', { send, pause: async () => {} }), { data: { id: 'ok' } });
    assert.equal(calls, 3);
    let tries = 0;
    await assert.rejects(judge.post({}, 'secret-key', { send: async () => { tries += 1; return { ok: false, status: 403, json: async () => ({ error: { status: 'PERMISSION_DENIED', message: 'secret-key' } }) }; }, pause: async () => {} }),
      (err) => err instanceof judge.JudgeError && /HTTP 403 PERMISSION_DENIED$/.test(err.message) && !/secret-key/.test(err.message));
    assert.equal(tries, 1);
  });
  console.log(`PASS: ${passed} checks`);
})().catch((err) => { console.error(`FAIL  ${err && err.stack ? err.stack : err}`); process.exit(1); });
