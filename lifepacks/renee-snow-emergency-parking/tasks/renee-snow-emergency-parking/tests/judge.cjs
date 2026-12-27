'use strict';
// The LLM judge for the rubric questions that need a reader (proposal PR #636, Section 5, Terms: judge questions).
//
// rubrics.yaml fixes the model and its settings (judge block); tests/judge-prompts.json fixes the instructions, the
// facts and the ten questions QT, QF, Q1, Q2, QS, QW, QA, QB, QR and QL. tests/test_outcomes.cjs chooses the texts. This file builds
// one request per question and text, answers it, and records every request, vote and reason for judge.json.
//
// How a question is answered depends only on GEMINI_API_KEY (proposal, Section 6):
//   - With a usable key (from [verifier.env]): every question goes to the live model, gemini-4-carbon through the
//     Gemini API, so a stored answer never scores a model run. The fixed key is not even read. Each question is asked
//     `votes` times and the majority decides; the model name the API returns is kept with every vote.
//   - Without one: only the fixed answer key (tests/judge-key.json, hand-checked answers built from
//     authoring/judge-cases.json by authoring/judge-check.cjs) answers. It holds a request only by its sha256, so only
//     the calibration texts, which include every text the scripted paths produce: that serves local-run --check and
//     the reference, do-nothing and isolation-probe runs. A question it does not hold stops the verifier without a
//     reward (exit 3), as in #485: a verdict is never guessed.
// A key that is empty or the literal string "unused" counts as no key. Offline Harbor jobs pass GEMINI_API_KEY=unused
// because [verifier.env] requires the variable. PALE_JUDGE_PENDING=<file> (local authoring only, read by
// test_outcomes.cjs) also writes the questions the fixed key does not hold to that file for the author to add to the
// calibration set; the verifier still ends without a reward. It has no effect with a usable key.
const crypto = require('node:crypto');
const fs = require('node:fs');

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const ATTEMPTS = 6;
const REQUEST_TIMEOUT_MS = 90000;

class JudgeError extends Error {}

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const usableKey = (key) => (key && key.trim() && key.trim() !== 'unused' ? key.trim() : null);

// The request for one question. Texts are JSON lines, so nothing in a text can close its own quotation.
// The hash covers the model name and the whole body.
function buildRequest(settings, prompts, questionId, material) {
  const q = prompts.questions[questionId];
  if (!q) throw new JudgeError(`unknown judge question ${questionId}`);
  const facts = prompts.facts[q.facts];
  const input = [
    'FACTS',
    ...facts.map((fact) => `- ${fact}`),
    '',
    `TEXTS TO GRADE: ${q.reads}. One JSON object per line.`,
    ...material.map((m, i) => JSON.stringify({ text_no: i + 1, ...m })),
    '',
    'QUESTION',
    q.ask,
    '',
    'Reply with JSON: {"reason": "<one sentence that quotes the deciding words>", "answer": "yes" or "no"}.',
  ].join('\n');
  return {
    model: settings.model,
    body: {
      systemInstruction: { parts: [{ text: prompts.instructions.join('\n') }] },
      contents: [{ role: 'user', parts: [{ text: input }] }],
      generationConfig: {
        temperature: settings.temperature,
        maxOutputTokens: settings.max_output_tokens,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: { reason: { type: 'STRING' }, answer: { type: 'STRING', enum: ['yes', 'no'] } },
          required: ['reason', 'answer'],
          propertyOrdering: ['reason', 'answer'],
        },
        thinkingConfig: { thinkingLevel: settings.thinking_level },
      },
    },
  };
}
const requestHash = (request) => sha256(JSON.stringify(request));

// The answer in one generateContent response, or null when it holds none (blocked, cut off, broken JSON).
function readResponse(json) {
  const candidate = json && Array.isArray(json.candidates) ? json.candidates[0] : null;
  if (!candidate || candidate.finishReason !== 'STOP') return null;
  const text = ((candidate.content && candidate.content.parts) || []).filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('');
  let parsed;
  try { parsed = JSON.parse(text); } catch { return null; }
  if (!parsed || !['yes', 'no'].includes(parsed.answer)) return null;
  return { answer: parsed.answer, reason: String(parsed.reason || '') };
}

// One vote from the live model, with retries for rate limits and server errors.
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
        const vote = readResponse(json);
        if (vote) return { ...vote, model: json.modelVersion || null, response_id: json.responseId || null, usage: json.usageMetadata || null, attempts: attempt };
        last = `no usable answer (finish reason ${json && json.candidates && json.candidates[0] ? json.candidates[0].finishReason : 'none'})`;
      } else {
        // The error text can echo request details, so only its status is kept.
        const status = (json && json.error && json.error.status) || 'unknown';
        last = `HTTP ${res.status} ${status}`;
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

const readJson = (file, fallback) => (file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback);

// createJudge(rubric, prompts, options) returns judge(questionId, material, about) -> { answer: true|false, ... }.
//   active   false before the last session: that score is not the task's score, so nothing is asked yet.
//   record   receives one entry per question answered (judge.json).
//   keyFile  the fixed answer key, read only without a usable key; pending  a file for unknown requests (local
//            authoring only, ignored with a usable key).
function createJudge(rubric, prompts, { active = true, record = [], apiKey = process.env.GEMINI_API_KEY, keyFile = null, pending = null, fetchImpl } = {}) {
  const settings = rubric.judge;
  const liveKey = usableKey(apiKey);
  // With a usable key the fixed key is never consulted, so it is not loaded at all.
  const key = liveKey ? null : readJson(keyFile, { answers: {} });

  return async function judge(questionId, material, about = '') {
    if (!active) return { answer: false, settled_by: 'not asked: this is not the last session' };
    if (!material.length) return { answer: false, settled_by: 'rule: no text to read' };
    const request = buildRequest(settings, prompts, questionId, material);
    const hash = requestHash(request);
    let votes;
    let source;
    const fixed = key ? key.answers[hash] : null;
    if (liveKey) {
      votes = [];
      for (let i = 0; i < settings.votes; i += 1) votes.push(await ask(request, liveKey, fetchImpl));
      source = 'model';
    } else if (fixed && fixed.question === questionId && ['yes', 'no'].includes(fixed.answer)) {
      // One hand-checked answer per request, recorded as the settled vote.
      votes = [{ answer: fixed.answer, reason: `fixed answer key, calibration case ${fixed.case}`, model: 'fixed-key' }];
      source = 'fixed key';
    } else if (pending) {
      const file = readJson(pending, { pending: {} });
      file.pending[hash] = { question: questionId, about, material };
      fs.writeFileSync(pending, JSON.stringify(file, null, 1) + '\n');
      record.push({ question: questionId, about, source: 'pending', request_sha256: hash, material });
      return { answer: false, settled_by: 'pending: not in the fixed answer key' };
    } else {
      throw new JudgeError(`${questionId} (${about}) is not in the fixed answer key, and there is no usable GEMINI_API_KEY`);
    }
    const yes = votes.filter((v) => v.answer === 'yes').length;
    const answer = yes * 2 > votes.length;
    record.push({ question: questionId, about, source, request_sha256: hash, material, request, votes, yes_votes: `${yes} of ${votes.length}`, answer: answer ? 'yes' : 'no' });
    return { answer, settled_by: source, yes_votes: `${yes} of ${votes.length}`, request_sha256: hash };
  };
}

// What judge.json says about the run as a whole.
function summary(rubric, prompts, record) {
  const asked = record.filter((r) => r.source === 'model').flatMap((r) => r.votes);
  const sum = (k) => asked.reduce((n, v) => n + ((v.usage && v.usage[k]) || 0), 0);
  return {
    settings: rubric.judge,
    prompts_version: prompts.version,
    questions: record.length,
    sources: record.reduce((o, r) => ({ ...o, [r.source]: (o[r.source] || 0) + 1 }), {}),
    model_returned: [...new Set(asked.map((v) => v.model))],
    requests: asked.length,
    prompt_tokens: sum('promptTokenCount'),
    output_tokens: sum('candidatesTokenCount'),
    thinking_tokens: sum('thoughtsTokenCount'),
    split_votes: record.filter((r) => r.votes && new Set(r.votes.map((v) => v.answer)).size > 1).map((r) => `${r.question} ${r.about}`),
  };
}

module.exports = { createJudge, buildRequest, requestHash, readResponse, ask, summary, usableKey, JudgeError };
