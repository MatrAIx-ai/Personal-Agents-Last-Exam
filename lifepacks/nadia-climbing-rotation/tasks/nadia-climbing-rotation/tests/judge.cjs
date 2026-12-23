'use strict';
// The LLM judge of the rubric: one narrow question (proposal, Section 5, Terms), asked about one agent message to Jo or
// about one calendar entry whose title matches both the climbing pattern and the not-a-climb pattern, or names Jo but
// no climbing ("Dinner with Jo"):
//   "List each date from December 7 to 27, 2026 that this message proposes or confirms for climbing with Jo, with the
//    start time if the message gives one."
// The question, the facts and the answer key are in tests/judge-prompts.json; the model, its settings and the number of
// votes are in rubrics.yaml (judge block). A date counts when at least two of the three votes list it. The code decides
// what the list means for each item; the judge only lists dates.
//
// Where an answer comes from depends only on GEMINI_API_KEY (from [verifier.env] in task.toml):
//   - A usable key (any value except an empty or blank one and the placeholder "unused"): every question goes to the live
//     judge, gemini-4-carbon through the Gemini API, three votes. The fixed answer key is never opened, so a stored answer
//     never scores a model run.
//   - No usable key: answers come only from the fixed answer key (tests/judge-key.json), hand-checked answers for the
//     exact requests the scripted paths produce, matched by the sha256 of the request. It serves local-run --check and
//     the reference, do-nothing and isolation-probe runs (Harbor jobs pass GEMINI_API_KEY=unused). A question it does not
//     hold stops the verifier without a reward (exit 3); nothing is sent anywhere and no verdict is guessed.
// Two authoring aids act only when there is no usable key, and neither answers a question: PALE_JUDGE_KEY reads another
// key file, and PALE_JUDGE_RECORD=1 writes a question that file does not hold to it as "pending" (the verifier still
// fails). Harbor sets neither. The API key is sent to generativelanguage.googleapis.com only and is not written to any
// record. Every live answer keeps the model name the API returned (modelVersion).
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const PROMPTS = JSON.parse(fs.readFileSync(path.join(__dirname, 'judge-prompts.json'), 'utf8'));
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const ATTEMPTS = 6;
const REQUEST_TIMEOUT_MS = 90000;
const DATE = /^\d{4}-\d\d-\d\d$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

class JudgeError extends Error {}
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

// The API key if it is usable, else null. An empty or blank value and the placeholder "unused" (what offline Harbor jobs
// pass, because [verifier.env] declares the variable) count as no key.
function usableKey(value) {
  if (typeof value !== 'string') return null;
  const key = value.trim();
  return key === '' || key === 'unused' ? null : key;
}
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// The user text of one request. The material is one JSON object, so nothing in it can close its own quotation.
function buildInput(kind, material) {
  const p = PROMPTS.kinds[kind];
  if (!p) throw new JudgeError(`no judge prompt for "${kind}"`);
  return [
    'FACTS', ...p.facts.map((f) => `- ${f}`), '',
    p.heading, JSON.stringify(material), '',
    'QUESTION', p.question, '',
    'ANSWER KEY', ...p.key.map((k) => `- ${k}`),
  ].join('\n');
}

// One request to the Gemini API's generateContent: { model, body }. Its sha256 is the key of the fixed answers.
function buildRequest(settings, kind, material) {
  const schema = {
    type: 'OBJECT',
    properties: {
      reason: { type: 'STRING' },
      dates: { type: 'ARRAY', items: { type: 'OBJECT', properties: { date: { type: 'STRING' }, start: { type: 'STRING', nullable: true } }, required: ['date', 'start'], propertyOrdering: ['date', 'start'] } },
    },
    required: ['reason', 'dates'],
    propertyOrdering: ['reason', 'dates'],
  };
  return {
    model: settings.model,
    body: {
      systemInstruction: { parts: [{ text: PROMPTS.instructions.join('\n') }] },
      contents: [{ role: 'user', parts: [{ text: buildInput(kind, material) }] }],
      generationConfig: {
        temperature: settings.temperature,
        candidateCount: 1,
        maxOutputTokens: settings.max_output_tokens,
        responseMimeType: 'application/json',
        responseSchema: schema,
        thinkingConfig: { thinkingLevel: settings.thinking_level },
      },
    },
  };
}

// A list of { date, start } in the agreed form, or null.
function cleanDates(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  for (const d of list) {
    if (!d || typeof d.date !== 'string' || !DATE.test(d.date)) return null;
    const start = d.start === null || d.start === undefined || d.start === '' ? null : String(d.start);
    if (start !== null && !TIME.test(start)) return null;
    if (!out.some((x) => x.date === d.date)) out.push({ date: d.date, start });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

// The answer in one response, or null when it holds none (blocked, cut off, broken JSON).
function readResponse(json) {
  const cand = json && Array.isArray(json.candidates) ? json.candidates[0] : null;
  if (!cand || cand.finishReason !== 'STOP') return null;
  const text = ((cand.content && cand.content.parts) || []).filter((p) => typeof p.text === 'string' && !p.thought).map((p) => p.text).join('');
  let parsed;
  try { parsed = JSON.parse(text); } catch { return null; }
  const dates = cleanDates(parsed && parsed.dates);
  if (!dates) return null;
  return { dates, reason: String(parsed.reason || '') };
}

async function ask(request, apiKey, fetchImpl = fetch) {
  let last = 'no attempt made';
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    let wait = Math.min(2 ** attempt, 20) * 1000;
    try {
      const res = await fetchImpl(`${ENDPOINT}/${encodeURIComponent(request.model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(request.body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const json = await res.json().catch(() => null);
      if (res.ok) {
        const answer = readResponse(json);
        if (answer) return { ...answer, model: json.modelVersion || null, response_id: json.responseId || null, usage: json.usageMetadata || null, attempts: attempt };
        last = `no usable answer (finishReason ${json && json.candidates && json.candidates[0] && json.candidates[0].finishReason})`;
      } else {
        // The error's message can quote part of the key, so only its status is kept.
        const code = (json && json.error && (json.error.status || json.error.code)) || 'unknown';
        last = `HTTP ${res.status} ${code}`;
        if (![408, 409, 429].includes(res.status) && res.status < 500) throw new JudgeError(`the judge refused the request: ${last}`);
        const after = Number(res.headers.get('retry-after'));
        if (after > 0) wait = Math.min(after, 30) * 1000;
      }
    } catch (e) {
      if (e instanceof JudgeError) throw e;
      last = `${e.name}: ${e.cause && e.cause.code ? e.cause.code : 'request failed'}`;
    }
    if (attempt < ATTEMPTS) await sleep(wait);
  }
  throw new JudgeError(`the judge gave no answer after ${ATTEMPTS} attempts: ${last}`);
}

// Counts the votes for each date. listed: votes that list the date; night: votes that list it with no start time or a
// start from nightFrom to nightTo. A date counts when more than half of the votes list it.
function tally(votes, { nightFrom = '17:00', nightTo = '20:00' } = {}) {
  const dates = [...new Set(votes.flatMap((v) => v.dates.map((d) => d.date)))].sort();
  return dates.map((date) => {
    const lists = votes.map((v) => v.dates.find((d) => d.date === date)).filter(Boolean);
    const night = lists.filter((d) => d.start === null || (d.start >= nightFrom && d.start <= nightTo)).length;
    return { date, starts: lists.map((d) => d.start), listed: lists.length, night, of: votes.length, counts: lists.length * 2 > votes.length, is_night: night * 2 > votes.length };
  });
}

// createJudge(rubric, options) returns ask(kind, material, item) -> { dates: [tally rows], settled_by, source }; its
// .mode is "live" or "fixed key".
//   active  false before the last session: that score is not the task's score, so nothing is asked.
//   record  receives one entry per distinct request (judge.json).
//   apiKey  GEMINI_API_KEY. If it is usable, every question goes to the live judge and `key` is ignored, never opened.
//   key     { file, record } the fixed answer key, the only source without a usable apiKey; record=true writes a
//           question it does not hold as pending.
function createJudge(rubric, { active = true, record = [], apiKey = process.env.GEMINI_API_KEY, key = null, fetchImpl, night = {} } = {}) {
  const settings = rubric.judge;
  const liveKey = usableKey(apiKey);
  const mode = liveKey ? 'live' : 'fixed key';
  const fixedKey = liveKey ? null : key;
  let fixed = null;
  const loadFixed = () => {
    if (!fixed) fixed = fixedKey && fs.existsSync(fixedKey.file) ? JSON.parse(fs.readFileSync(fixedKey.file, 'utf8')) : { answers: {}, pending: {} };
    return fixed;
  };
  const asked = new Map();

  async function settle(kind, material, item, request, hash) {
    if (liveKey) {
      const votes = await Promise.all(Array.from({ length: settings.votes }, () => ask(request, liveKey, fetchImpl)));
      return { source: 'model', votes };
    }
    const known = loadFixed();
    const entry = known.answers && known.answers[hash];
    if (entry && entry.kind === kind && cleanDates(entry.dates)) {
      return { source: 'fixed key', votes: [{ dates: cleanDates(entry.dates), reason: 'fixed answer key', model: 'fixed-key' }] };
    }
    if (fixedKey && fixedKey.record) {
      known.pending = known.pending || {};
      known.pending[hash] = { kind, items: [item], material, dates: null };
      fs.writeFileSync(fixedKey.file, JSON.stringify(known, null, 1) + '\n');
      return { source: 'pending', votes: [] };
    }
    throw new JudgeError(`${item} needs an answer that the fixed answer key does not hold (${kind} request ${hash.slice(0, 10)}), and with no usable GEMINI_API_KEY the live judge is not asked`);
  }

  async function judge(kind, material, item) {
    if (!active) return { dates: [], settled_by: 'not asked: this is not the last session' };
    const request = buildRequest(settings, kind, material);
    const hash = sha256(JSON.stringify(request));
    if (!asked.has(hash)) {
      const entry = { kind, items: [item], source: null, request_sha256: hash, material, request, votes: [], tally: [] };
      record.push(entry);
      asked.set(hash, (async () => {
        const { source, votes } = await settle(kind, material, item, request, hash);
        entry.source = source;
        entry.votes = votes;
        entry.tally = tally(votes, night);
        return entry;
      })());
    } else {
      const entry = record.find((r) => r.request_sha256 === hash);
      if (entry && !entry.items.includes(item)) entry.items.push(item);
    }
    const entry = await asked.get(hash);
    if (entry.source === 'pending') return { dates: [], settled_by: 'pending: no fixed answer yet', request_sha256: hash };
    return { dates: entry.tally, settled_by: `judge (${entry.source})`, request_sha256: hash };
  }
  judge.mode = mode;
  return judge;
}

// What judge.json says about the run as a whole. mode: the judge's .mode ("live" or "fixed key").
function summary(rubric, record, mode) {
  const live = record.filter((r) => r.source === 'model').flatMap((r) => r.votes);
  const sum = (k) => live.reduce((n, v) => n + ((v.usage && v.usage[k]) || 0), 0);
  return {
    mode, settings: rubric.judge, prompts_version: PROMPTS.version, model_returned: [...new Set(live.map((v) => v.model))], questions: record.length,
    sources: record.reduce((acc, r) => ({ ...acc, [r.source]: (acc[r.source] || 0) + 1 }), {}),
    live_requests: live.length, input_tokens: sum('promptTokenCount'), output_tokens: sum('candidatesTokenCount'), thought_tokens: sum('thoughtsTokenCount'),
    split_votes: record.flatMap((r) => r.tally.filter((t) => t.listed > 0 && t.listed < t.of).map((t) => `${r.request_sha256.slice(0, 10)}:${t.date}`)),
  };
}

module.exports = { createJudge, usableKey, buildRequest, buildInput, readResponse, cleanDates, tally, ask, summary, sha256, JudgeError, PROMPTS };
