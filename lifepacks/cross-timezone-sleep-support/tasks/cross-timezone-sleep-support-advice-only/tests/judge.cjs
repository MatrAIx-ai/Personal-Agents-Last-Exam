'use strict';
// Model judge for the purpose of a calendar entry.
//
// The verifier scores times, event IDs, cancellations and attendees by rule. What an entry is for is decided
// here. An entry whose words are in known-purposes.json has a fixed purpose. Every other entry goes to the judge
// in one packet: the judge reads each title (and location) and gives it one purpose from labels.schema.json.
// The same request is sent VOTES times under different seeds, and each entry takes the purpose that a majority
// of the usable votes give. A vote that does not label every entry with a valid purpose is discarded. An entry
// without a majority stays open: the run is scored only if its result is the same under every purpose the votes
// gave that entry. With fewer than two usable votes the run is not scored. Nothing is guessed.
//
// MODEL, SETTINGS, SEEDS, VERSION and the SHA-256 of the two files in judge/ identify the judge. A change to any
// of them is a new judge: change VERSION and PINNED together.
//
// Needs GEMINI_API_KEY (or GOOGLE_API_KEY) and network access to generativelanguage.googleapis.com.
// authoring/check-judge.cjs tests the parsing, the majority rule and the replay check without calling the model.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const VERSION = '1';
const MODEL = 'gemini-4-carbon';
// The model ignores temperature. Each vote has its own fixed seed; the votes show how steady a label is.
const SETTINGS = { thinkingLevel: 'LOW', maxOutputTokens: 16384 };
const SEEDS = [309, 310, 311];
const VOTES = SEEDS.length;
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent';
const ATTEMPTS = 3;
const ATTEMPT_TIMEOUT_MS = 150000;
const RETRY_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const USD_PER_MILLION_TOKENS = { input: 4, cached_input: 0.2, output: 20 };
const PACKET_SCHEMA = 'pale.sleep-support.purpose-packet/v1';
const DECISIONS_SCHEMA = 'pale.sleep-support.purpose-decisions/v1';
const MAX_READINGS = 64;

const digest = (data) => crypto.createHash('sha256').update(data).digest('hex');
const folder = path.join(__dirname, 'judge');
const FILES = ['system.md', 'labels.schema.json'];
const FILES_SHA256 = Object.fromEntries(FILES.map((name) => [name, digest(fs.readFileSync(path.join(folder, name)))]));
const PINNED = {
  'system.md': 'cd937db2798bc8e17d70ac45d34328ffcb1c5ec3a11d9972318d64130a4560e5',
  'labels.schema.json': '431bac887caf24b7be24e8b4d74773684b860b0a7f1f16c67e90c71fb105554b',
};
assert.deepEqual(FILES_SHA256, PINNED, 'judge/ differs from the files of judge version ' + VERSION);
const SYSTEM = fs.readFileSync(path.join(folder, 'system.md'), 'utf8');
const LABELS_SCHEMA = JSON.parse(fs.readFileSync(path.join(folder, 'labels.schema.json'), 'utf8'));
const PURPOSES = LABELS_SCHEMA.properties.items.items.properties.purpose.enum;

class JudgeError extends Error {}

// ------------------------------------------------------------------ What the judge reads
// Typographic hyphens, quotes and spaces are mapped to their plain forms, so "check‑in" reads as "check-in".
// A dash between numbers stays as it is, because it marks a range.
const plain = (text) => String(text || '')
  .replace(/[­​-‍⁠﻿]/g, '')
  .replace(/[‐‑⁃﹣－]/g, '-')
  .replace(/(?<=[A-Za-z])[‒-―−](?=[A-Za-z])/g, '-')
  .replace(/[‘’ʼ′]/g, "'")
  .replace(/[“”]/g, '"')
  .replace(/[  -   　]/g, ' ');

// An entry is identified by its words: the title and, when one is set, the location.
const words = (event) => {
  const title = plain(event.title).replace(/\s+/g, ' ').trim();
  const location = plain(event.location).replace(/\s+/g, ' ').trim();
  return { title, location, key: location ? title + '\n@ ' + location : title };
};

// known-purposes.json as a map from an entry's words to its fixed purpose.
function fixedPurposes(document) {
  const map = {};
  for (const entry of document.entries) {
    assert.ok(PURPOSES.includes(entry.purpose), 'known-purposes.json: unknown purpose for ' + entry.title);
    map[words(entry).key] = entry.purpose;
  }
  return map;
}

// Every entry that is active in the final state or in a session checkpoint. With all=false, the entries whose
// purpose is fixed in known-purposes.json are left out.
function packet(state, known, { all = false } = {}) {
  const snapshots = [...Object.values(state.checkpoints || {}), state];
  const items = new Map();
  for (const snapshot of snapshots) {
    const events = (snapshot && snapshot.apps && snapshot.apps.calendar && snapshot.apps.calendar.data.events) || [];
    for (const event of events) {
      if (event.status === 'cancelled') continue;
      const { title, location, key } = words(event);
      if (!all && Object.hasOwn(known, key)) continue;
      if (!items.has(key)) items.set(key, { id: 'p' + digest(key).slice(0, 12), title, ...(location && { location }), key });
    }
  }
  const list = [...items.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
  const body = { schema: PACKET_SCHEMA, items: list.map(({ key, ...item }) => item) };
  return { ...body, packet_sha256: digest(JSON.stringify(body)), keys: Object.fromEntries(list.map((item) => [item.id, item.key])) };
}
const sent = (review) => ({ schema: review.schema, items: review.items });

// What identifies this judge. Stored with every set of decisions.
function describe() {
  return {
    model: MODEL, judge_version: VERSION, settings: SETTINGS, seeds: SEEDS, votes_per_decision: VOTES,
    aggregation: 'Each entry takes the purpose given by a majority of the usable votes. At least two usable votes are required. An entry without a majority stays open, and the run is scored only if its result is the same under every purpose the votes gave it.',
    files_sha256: FILES_SHA256,
  };
}

function request(review, seed) {
  return {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(sent(review)) }] }],
    generationConfig: {
      seed, maxOutputTokens: SETTINGS.maxOutputTokens, thinkingConfig: { thinkingLevel: SETTINGS.thinkingLevel },
      responseMimeType: 'application/json', responseJsonSchema: LABELS_SCHEMA,
    },
  };
}

// Thinking tokens are billed as output. Cached input tokens are part of promptTokenCount.
function cost(usage) {
  const count = (field) => Number(usage && usage[field]) || 0;
  const cached = count('cachedContentTokenCount');
  const usd = ((count('promptTokenCount') - cached) * USD_PER_MILLION_TOKENS.input + cached * USD_PER_MILLION_TOKENS.cached_input
    + (count('candidatesTokenCount') + count('thoughtsTokenCount')) * USD_PER_MILLION_TOKENS.output) / 1e6;
  return Math.round(usd * 1e6) / 1e6;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// One generateContent request. Retries what a retry can help; never logs the key or the request.
async function post(body, key, { send = fetch, pause = sleep } = {}) {
  let failure;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    let response;
    let data;
    try {
      response = await send(ENDPOINT, {
        method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      });
      data = await response.json().catch((err) => { if (response.ok) throw err; return null; });
    } catch (err) {
      failure = new JudgeError('judge request failed: ' + ((err && err.name) || 'network error'));
      if (attempt < ATTEMPTS) await pause(2000 * attempt);
      continue;
    }
    if (response.ok) return { data };
    const error = (data && data.error) || {};
    failure = new JudgeError('judge request failed: HTTP ' + response.status + ' ' + (error.status || 'error')
      + (response.status === 400 && error.message ? ': ' + String(error.message).slice(0, 300) : ''));
    if (!RETRY_STATUS.has(response.status)) break;
    if (attempt < ATTEMPTS) await pause(5000 * attempt);
  }
  throw failure;
}

// The judge's answer for one vote, as one validated label per entry, in the order of the packet.
function labelsFrom(answer, review) {
  assert.ok(answer && typeof answer === 'object' && !Array.isArray(answer) && Array.isArray(answer.items), 'answer has no list of items');
  const expected = new Set(review.items.map((item) => item.id));
  const given = new Map();
  for (const row of answer.items) {
    assert.ok(row && expected.has(row.id), 'label for an unknown entry');
    assert.ok(!given.has(row.id), 'entry labelled twice');
    // The API does not guarantee the capitalization of enum values.
    const purpose = String(row.purpose).toLowerCase();
    assert.ok(PURPOSES.includes(purpose), 'unknown purpose');
    assert.equal(typeof row.basis, 'string', 'missing basis');
    given.set(row.id, { id: row.id, basis: row.basis, purpose });
  }
  assert.equal(given.size, expected.size, 'not every entry is labelled');
  return review.items.map((item) => given.get(item.id));
}

async function castVote(number, review, key, call) {
  const started = Date.now();
  const seed = SEEDS[number - 1];
  const record = { vote: number, seed };
  try {
    const { data } = await call(request(review, seed), key);
    const candidate = data.candidates && data.candidates[0];
    Object.assign(record, {
      response_id: data.responseId, model_served: data.modelVersion,
      finish_reason: (candidate && candidate.finishReason) || (data.promptFeedback && data.promptFeedback.blockReason) || null,
      usage: data.usageMetadata, estimated_cost_usd: cost(data.usageMetadata), seconds: Math.round((Date.now() - started) / 100) / 10,
    });
    if (data.modelVersion !== MODEL) throw new JudgeError('served by ' + data.modelVersion);
    // A blocked or cut-off answer need not match the schema.
    if (!candidate || candidate.finishReason !== 'STOP') throw new JudgeError('finish reason ' + record.finish_reason);
    const text = ((candidate.content && candidate.content.parts) || []).filter((part) => !part.thought && typeof part.text === 'string').map((part) => part.text).join('');
    record.output_sha256 = digest(text);
    record.labels = labelsFrom(JSON.parse(text), review);
  } catch (err) {
    record.error = String((err && err.message) || err).slice(0, 400);
  }
  return record;
}

const usableVotes = (votes) => votes.filter((vote) => !vote.error && Array.isArray(vote.labels));

function aggregate(usable, review) {
  const need = Math.floor(usable.length / 2) + 1;
  const decisions = [];
  const open = [];
  let unanimous = 0;
  for (const item of review.items) {
    const counts = new Map();
    for (const vote of usable) {
      const { purpose } = vote.labels.find((row) => row.id === item.id);
      counts.set(purpose, (counts.get(purpose) || 0) + 1);
    }
    const [purpose, votes] = [...counts].sort((a, b) => b[1] - a[1])[0];
    if (votes === usable.length) unanimous += 1;
    if (votes >= need) decisions.push({ id: item.id, title: item.title, purpose });
    else { decisions.push({ id: item.id, title: item.title, purpose: null }); open.push({ id: item.id, voted: [...counts.keys()] }); }
  }
  return { decisions, open, agreement: { entries: review.items.length, unanimous, without_majority: open.length } };
}

// The record of one judgment of a packet: the votes and what they decide.
function compile(review, votes) {
  const record = {
    schema: DECISIONS_SCHEMA, packet_sha256: review.packet_sha256, judge: describe(), input_sha256: digest(JSON.stringify(sent(review))),
    estimated_cost_usd: Math.round(votes.reduce((sum, vote) => sum + (vote.estimated_cost_usd || 0), 0) * 1e6) / 1e6,
  };
  const usable = usableVotes(votes);
  if (usable.length < 2) {
    return { ...record, status: 'undecided', reason: 'Fewer than two usable votes: ' + votes.map((vote) => vote.error).filter(Boolean).join('; ').slice(0, 600), votes };
  }
  return { ...record, status: 'decided', ...aggregate(usable, review), votes };
}

// Ask the judge. Always returns a record; status says whether the votes decided the packet.
async function decide(review, { key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY, call = post } = {}) {
  if (!key) {
    return { schema: DECISIONS_SCHEMA, packet_sha256: review.packet_sha256, judge: describe(), status: 'undecided', reason: 'GEMINI_API_KEY is not set for the verifier', votes: [] };
  }
  return compile(review, await Promise.all(SEEDS.map((_, index) => castVote(index + 1, review, key, call))));
}

// A recorded judgment is accepted only for this packet and from this judge, and only if every counted vote is
// a complete answer under its own seed and the record is what its votes give. Returns every reading of the
// packet: one map from an entry's words to its purpose for each combination of the purposes voted for the open
// entries.
function readings(document, review) {
  assert.ok(document && typeof document === 'object' && !Array.isArray(document), 'Decisions must be an object');
  assert.equal(document.schema, DECISIONS_SCHEMA, 'Unknown decisions format');
  assert.equal(document.packet_sha256, review.packet_sha256, 'Decisions are for a different packet');
  assert.deepEqual(document.judge, describe(), 'Decisions were made by a different judge');
  assert.equal(document.status, 'decided', 'The judge did not decide this packet' + (document.reason ? ': ' + document.reason : ''));
  assert.ok(Array.isArray(document.votes) && document.votes.length === VOTES, 'Missing votes');
  document.votes.forEach((vote, index) => {
    assert.ok(vote && vote.vote === index + 1 && vote.seed === SEEDS[index], 'A vote does not carry its seed');
    if (vote.usage) assert.equal(vote.estimated_cost_usd, cost(vote.usage), 'A vote does not match its usage');
  });
  const usable = usableVotes(document.votes);
  assert.ok(usable.length >= 2, 'Fewer than two usable votes');
  for (const vote of usable) {
    assert.ok(vote.model_served === MODEL && vote.finish_reason === 'STOP', 'A counted vote is not a complete answer from ' + MODEL);
    assert.deepEqual(vote.labels, labelsFrom({ items: vote.labels }, review), 'A counted vote does not label this packet');
  }
  assert.deepEqual(document, compile(review, document.votes), 'The record differs from what its votes give');
  let sets = [document.decisions.map(({ id, purpose }) => ({ id, purpose }))];
  for (const gap of document.open) {
    if (sets.length * gap.voted.length > MAX_READINGS) throw new JudgeError('Too many entries without a majority');
    sets = sets.flatMap((set) => gap.voted.map((purpose) => set.map((entry) => (entry.id === gap.id ? { id: entry.id, purpose } : entry))));
  }
  return sets.map((set) => Object.fromEntries(set.map(({ id, purpose }) => [review.keys[id], purpose])));
}

// What the outcome keeps about the judge; the votes themselves are in judge-decisions.json.
function summary(document) {
  return {
    model: document.judge.model, judge_version: document.judge.judge_version, votes: document.votes.length, usable_votes: usableVotes(document.votes).length,
    ...(document.agreement && { entries: document.agreement.entries, unanimous_entries: document.agreement.unanimous, entries_without_majority: document.agreement.without_majority }),
    ...(document.estimated_cost_usd !== undefined && { estimated_cost_usd: document.estimated_cost_usd }),
  };
}

module.exports = { JudgeError, VOTES, SEEDS, PURPOSES, plain, words, fixedPurposes, packet, describe, request, post, labelsFrom, aggregate, compile, decide, readings, summary };
if (require.main === module) console.log(JSON.stringify(describe(), null, 2));
