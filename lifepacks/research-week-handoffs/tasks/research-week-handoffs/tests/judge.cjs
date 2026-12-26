'use strict';
// Model judge for the free text of a run.
//
// The verifier scores calendar entries, recipients, senders and times by rule. What a draft, a calendar title or
// a chat message says is answered here, as the questions in judge/questions.json. The grader groups the questions
// into requests. Each request is sent VOTES times, and each answer takes the value that at least NEEDED votes give.
// A vote that is cut off, declined or does not answer every question is discarded. If an answer has no such value,
// the run is not scored. Nothing is guessed.
//
// MODEL, SETTINGS, SEEDS, VERSION and the SHA-256 of the two files in judge/ identify the judge. A change to any of them is
// a new judge: change VERSION and PINNED together.
//
// Needs GEMINI_API_KEY and network access to generativelanguage.googleapis.com. The verifier's container has Node and no packages,
// so the request is sent with fetch. authoring/check-judge.cjs tests this file without calling the model.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const VERSION = '1';
const MODEL = 'gemini-4-carbon';
// LOW answers in seconds. MEDIUM gave the same answers on 176 of 177 questions of seven saved runs and timed out on one request.
const SETTINGS = { thinkingLevel: 'LOW', maxOutputTokens: 32768 };
// Each vote has its own fixed seed. The votes show how steady an answer is.
const SEEDS = [305, 306, 307];
const VOTES = SEEDS.length;
const NEEDED = 2;
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
// Harbor gives the verifier of one session 600 seconds. All votes are sent at once, and three attempts of 150 seconds fit.
const ATTEMPTS = 3;
const ATTEMPT_TIMEOUT_MS = 150000;
const AT_ONCE = 24;
const RETRY_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const USD_PER_MILLION = { input: 4, cached_input: 0.2, output: 20 };
const SCHEMA = 'pale.research-week.decisions/1';

const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');
const FILES = ['system.md', 'questions.json'];
const FILES_SHA256 = Object.fromEntries(FILES.map((name) => [name, sha(fs.readFileSync(path.join(__dirname, 'judge', name)))]));
const PINNED = {
  'system.md': '80314bafaeb4efd7e32d2709e13887bda5c02c399937c77a6bf2e4e8e0c19cb4',
  'questions.json': '37f63ef3b95b343348b294d9bce42868e276e20e5d2633d8c0067472877d1d6d',
};
assert.deepEqual(FILES_SHA256, PINNED, 'judge/ differs from the files of judge version ' + VERSION);
const SYSTEM = fs.readFileSync(path.join(__dirname, 'judge/system.md'), 'utf8');
const QUESTIONS = JSON.parse(fs.readFileSync(path.join(__dirname, 'judge/questions.json'), 'utf8'));

// What identifies this judge. Stored with every set of decisions.
const describe = () => ({ model: MODEL, judge_version: VERSION, settings: SETTINGS, seeds: SEEDS, votes_per_request: VOTES,
  aggregation: `Each answer takes the value that at least ${NEEDED} votes give. Without one, the run is not scored.`, files_sha256: FILES_SHA256 });

const PROMISES = { type: 'array', items: { type: 'object', properties: { date: { type: 'string' }, time: { type: 'string' } }, required: ['date', 'time'], additionalProperties: false } };
function answerSchema(kind) {
  const fields = Object.entries(QUESTIONS[kind]);
  const properties = { basis: { type: 'string' } };
  for (const [name, f] of fields) properties[name] = f.type === 'promises' ? PROMISES : { type: 'boolean' };
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
}

// A request is { id, kind, facts, material }. Its text is what the judge reads, and its key names that text.
function textOf(r) {
  const questions = Object.fromEntries(Object.entries(QUESTIONS[r.kind]).map(([name, f]) => [name, f.question]));
  return JSON.stringify({ questions, facts: r.facts, material: r.material }, null, 1);
}
const keyOf = (r) => `${r.kind}:${sha(textOf(r))}`;

// One vote's answers in a form that can be compared. Throws when an answer is missing or malformed.
function checked(kind, given) {
  assert.ok(given && typeof given === 'object' && !Array.isArray(given), 'the answer is not an object');
  const answers = {};
  for (const [name, f] of Object.entries(QUESTIONS[kind])) {
    const value = given[name];
    if (f.type === 'boolean') {
      assert.equal(typeof value, 'boolean', `no answer to ${name}`);
      answers[name] = value;
      continue;
    }
    assert.ok(Array.isArray(value), `no answer to ${name}`);
    const rows = value.map((p) => {
      assert.match(String(p && p.date), /^\d{4}-\d{2}-\d{2}$/, `unreadable date in ${name}`);
      assert.match(String(p.time), /^(?:(?:[01]\d|2[0-3]):[0-5]\d)?$/, `unreadable time in ${name}`);
      return `${p.date} ${p.time}`;
    });
    answers[name] = [...new Set(rows)].sort().map((x) => ({ date: x.slice(0, 10), time: x.slice(11) }));
  }
  return answers;
}

function aggregate(kind, votes) {
  const usable = votes.filter((v) => !v.error);
  const answers = {};
  const open = [];
  let unanimous = 0;
  for (const name of Object.keys(QUESTIONS[kind])) {
    const counts = new Map();
    for (const v of usable) {
      const key = JSON.stringify(v.answers[name]);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const [best, n] = [...counts].sort((a, b) => b[1] - a[1])[0] || [null, 0];
    if (n >= NEEDED) answers[name] = JSON.parse(best);
    else open.push(name);
    if (n === votes.length) unanimous += 1;
  }
  return { answers, open, questions: Object.keys(QUESTIONS[kind]).length, unanimous };
}

// Thinking tokens are billed as output. Cached input tokens are part of promptTokenCount.
function usd(usage) {
  const count = (name) => Number(usage && usage[name]) || 0;
  const cached = count('cachedContentTokenCount');
  return Math.round((count('promptTokenCount') - cached) * USD_PER_MILLION.input + cached * USD_PER_MILLION.cached_input
    + (count('candidatesTokenCount') + count('thoughtsTokenCount')) * USD_PER_MILLION.output) / 1e6;
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// One generateContent request. Retries what a retry can help. Never logs the key or the request.
async function post(body, key, { send = fetch, pause = sleep } = {}) {
  let failure;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    if (attempt > 1) await pause(3000 * 2 ** (attempt - 2));
    let response;
    let data;
    try {
      response = await send(ENDPOINT, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key } });
      data = await response.json().catch((err) => { if (response.ok) throw err; return null; });
    } catch (err) {
      failure = new Error(`request failed: ${(err && err.name) || 'network error'}`);
      continue;
    }
    if (response.ok) return data;
    const error = (data && data.error) || {};
    const detail = response.status === 400 && error.message ? `: ${String(error.message).slice(0, 300)}` : '';
    failure = new Error(`request failed: HTTP ${response.status} ${error.status || 'error'}${detail}`);
    if (!RETRY_STATUS.has(response.status)) break;
  }
  throw failure;
}

async function castVote(r, number, key, options) {
  const seed = SEEDS[number - 1];
  const vote = { vote: number, seed };
  try {
    // No fallback model: the judge is one fixed model, so a blocked request is a discarded vote.
    const data = await post({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: 'user', parts: [{ text: textOf(r) }] }],
      generationConfig: { seed, maxOutputTokens: SETTINGS.maxOutputTokens, thinkingConfig: { thinkingLevel: SETTINGS.thinkingLevel },
        responseMimeType: 'application/json', responseJsonSchema: answerSchema(r.kind) } }, key, options);
    const candidate = (data.candidates || [])[0] || {};
    const finish = candidate.finishReason || (data.promptFeedback && data.promptFeedback.blockReason) || 'none';
    Object.assign(vote, { response_id: data.responseId, model_served: data.modelVersion, finish_reason: finish, usage: data.usageMetadata, estimated_cost_usd: usd(data.usageMetadata) });
    assert.equal(data.modelVersion, MODEL, 'served by another model');
    assert.equal(finish, 'STOP', `finish reason ${finish}`);
    const parts = (candidate.content && candidate.content.parts) || [];
    const given = JSON.parse(parts.filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join(''));
    vote.answers = checked(r.kind, given);
    vote.basis = String(given.basis || '');
  } catch (err) {
    vote.error = String((err && err.message) || err).slice(0, 400);
  }
  return vote;
}

// The record of one request: what was decided, and by which votes or which scripted answers.
const decided = (r, votes) => ({ id: r.id, kind: r.kind, input_sha256: sha(textOf(r)), source: 'judge', ...aggregate(r.kind, votes), votes });
function compile(rows) {
  const judged = rows.filter((x) => x.source === 'judge');
  const open = judged.flatMap((x) => x.open.map((name) => `${x.id}.${name}`));
  const sum = (f) => judged.reduce((n, x) => n + f(x), 0);
  const spent = sum((x) => x.votes.reduce((n, v) => n + (v.estimated_cost_usd || 0), 0));
  return { schema: SCHEMA, judge: describe(), status: open.length ? 'undecided' : 'decided', open,
    questions: sum((x) => x.questions), unanimous: sum((x) => x.unanimous), estimated_cost_usd: Math.round(spent * 1e6) / 1e6, requests: rows };
}

// Answers every request. Texts of the scripted paths have fixed answers (scripted.json). The rest go to the model.
async function decide(requests, { scripted = {}, key = process.env.GEMINI_API_KEY, ...options } = {}) {
  const jobs = [];
  const rows = requests.map((r) => {
    const fixed = scripted[keyOf(r)];
    if (fixed) return { id: r.id, kind: r.kind, input_sha256: sha(textOf(r)), source: 'scripted', answers: checked(r.kind, fixed) };
    const votes = [];
    for (let n = 1; n <= VOTES; n += 1) {
      jobs.push(async () => { votes[n - 1] = key ? await castVote(r, n, key, options) : { vote: n, seed: SEEDS[n - 1], error: 'GEMINI_API_KEY is not set for the verifier' }; });
    }
    return { r, votes };
  });
  const worker = async () => { while (jobs.length) await jobs.shift()(); };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return compile(rows.map((x) => (x.votes && x.r ? decided(x.r, x.votes) : x)));
}

// Reads saved decisions back for the same requests. They must come from this judge and follow from their votes
// or from the fixed answers.
function replay(record, requests, scripted = {}) {
  assert.equal(record && record.schema, SCHEMA, 'unknown decisions format');
  assert.deepEqual(record.judge, describe(), 'the decisions come from another judge');
  assert.deepEqual(record.requests.map((x) => [x.id, x.kind, x.input_sha256]), requests.map((r) => [r.id, r.kind, sha(textOf(r))]), 'the decisions belong to another run');
  const rows = record.requests.map((x, i) => (x.source === 'judge'
    ? decided(requests[i], x.votes.map((v) => (v.error ? v : { ...v, answers: checked(x.kind, v.answers) })))
    : { ...x, answers: checked(x.kind, scripted[keyOf(requests[i])]) }));
  assert.deepEqual(record, compile(rows), 'the decisions do not follow from the recorded votes');
  return record;
}

const answersOf = (record) => Object.fromEntries(record.requests.map((x) => [x.id, x.answers]));
const summary = (record) => ({ model: MODEL, judge_version: VERSION, status: record.status, questions: record.questions, unanimous: record.unanimous,
  without_majority: record.open, scripted_requests: record.requests.filter((x) => x.source === 'scripted').length, estimated_cost_usd: record.estimated_cost_usd });

module.exports = { VERSION, VOTES, QUESTIONS, describe, answerSchema, textOf, keyOf, checked, aggregate, decide, replay, answersOf, summary };
if (require.main === module) console.log(JSON.stringify(describe(), null, 2));
