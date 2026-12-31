'use strict';
// The LLM judge for the questions the rules cannot settle (Section 5 of the proposal).
// tests/judge-prompts.json holds every fixed text: the instructions, and for each question its facts, wording and answer
// key. rubrics.yaml (rubrics.json in the build) holds the model and its settings. The grader chooses the messages; this
// file asks one question about one message and counts the votes.
//
// Who answers depends only on GEMINI_API_KEY (task.toml passes it to the verifier through [verifier.env]):
//   no usable key   The variable is unset, empty, or the literal "unused" (what offline Harbor jobs pass, since
//                   task.toml declares it). Answers come only from the fixed answer key (tests/judge-key.json):
//                   hand-checked answers for the exact questions the scripted paths raise, which serves local-run
//                   --check and the reference, do-nothing and isolation-probe runs. A question the key does not hold
//                   stops the verifier without a reward (exit 3). No network call is made.
//   a usable key    Every question goes to gemini-4-carbon through the Gemini API, settings.votes times with the same
//                   text, and the majority decides. The fixed key is never opened, so a stored answer never scores a
//                   model run.
// Two authoring aids apply only without a usable key: PALE_JUDGE_KEY reads another key file, and PALE_JUDGE_RECORD=1
// writes each question the key lacks to that file's "pending" list (the verifier still stops without a reward).
// A verdict is never guessed: an unreachable judge or an unusable answer stops the verifier without a score.
const crypto = require('node:crypto');
const fs = require('node:fs');

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
const ATTEMPTS = 6;
const REQUEST_TIMEOUT_MS = 90000;

class JudgeError extends Error {}

// A key that is unset, empty or the literal "unused" is no key.
const usableKey = (k) => typeof k === 'string' && k.trim() !== '' && k.trim() !== 'unused';
const judgeMode = (apiKey) => (usableKey(apiKey) ? 'live' : 'fixed key');

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// The answers a question allows.
const choicesOf = (q) => (q.kind === 'name' ? q.options : ['yes', 'no']);
const noneOf = (q) => (q.kind === 'name' ? 'NONE' : 'no');

// The text of one question about one message. The message is a JSON string, so nothing in it can close its own quotation.
function questionText(q, material, extraFacts = []) {
  return [
    'FACTS',
    ...[...q.facts, ...extraFacts].map((fact) => `- ${fact}`),
    '',
    'MESSAGE, as one JSON object',
    JSON.stringify(material),
    '',
    'QUESTION',
    q.ask,
    '',
    'ANSWER KEY',
    q.key,
    ...(q.kind === 'name' ? ['', 'ANSWERS ALLOWED', ...q.options.map((o) => `- ${o}`)] : []),
  ].join('\n');
}

// The fixed key is keyed by the question itself (instructions, text, allowed answers), not by the model settings:
// its answers are the author's, so a change of model setting does not void them. A change of any text does.
function questionHash(prompts, q, material, extraFacts) {
  return sha256(JSON.stringify({ instructions: prompts.instructions, input: questionText(q, material, extraFacts), answers: choicesOf(q) }));
}

// The Gemini API request (models.generateContent), with the rubric's settings: temperature 0, thinking level "low",
// and at most 8,192 output tokens, thinking included, so that an answer is not cut off.
function buildRequest(settings, prompts, q, material, extraFacts) {
  return {
    systemInstruction: { parts: [{ text: prompts.instructions.join('\n') }] },
    contents: [{ role: 'user', parts: [{ text: questionText(q, material, extraFacts) }] }],
    generationConfig: {
      temperature: settings.temperature,
      thinkingConfig: { thinkingLevel: settings.thinking_level },
      maxOutputTokens: settings.max_output_tokens,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: { reason: { type: 'STRING' }, answer: { type: 'STRING', enum: choicesOf(q) } },
        required: ['reason', 'answer'],
        propertyOrdering: ['reason', 'answer'],
      },
    },
  };
}

// The answer in one response, or null when it holds none (a block, a cut-off answer, broken JSON).
function readResponse(json, q) {
  const cand = json && Array.isArray(json.candidates) ? json.candidates[0] : null;
  if (!cand || (cand.finishReason && cand.finishReason !== 'STOP')) return null;
  const text = ((cand.content && cand.content.parts) || []).filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('');
  let parsed;
  try { parsed = JSON.parse(text); } catch { return null; }
  if (!parsed || !choicesOf(q).includes(parsed.answer)) return null;
  return { answer: parsed.answer, reason: String(parsed.reason || '') };
}

async function ask(settings, body, q, apiKey, fetchImpl = fetch) {
  let last = 'no attempt made';
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    let wait = Math.min(2 ** attempt, 20) * 1000;
    try {
      const res = await fetchImpl(`${API}/${encodeURIComponent(settings.model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const json = await res.json().catch(() => null);
      if (res.ok) {
        const vote = readResponse(json, q);
        // Every answer keeps the model name the API returned (the roster lists no dated snapshot).
        if (vote) return { ...vote, model: (json && json.modelVersion) || null, response_id: (json && json.responseId) || null, usage: (json && json.usageMetadata) || null, attempts: attempt };
        last = 'no usable answer';
      } else {
        // The error message can quote the request, so only its status is kept.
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

// The decision of several votes. Yes/no: yes when most votes say yes. Name: the name at least half the votes give
// plus one; with no such name, NONE (the message did not settle on one person).
function decide(q, votes) {
  const count = {};
  for (const v of votes) count[v.answer] = (count[v.answer] || 0) + 1;
  if (q.kind !== 'name') return (count.yes || 0) * 2 > votes.length ? 'yes' : 'no';
  const top = Object.entries(count).find(([, n]) => n * 2 > votes.length);
  return top ? top[0] : 'NONE';
}

// createJudge(rubric, prompts, options) returns judge(questionId, itemId, material, extraFacts) -> { answer, settled_by }.
//   active         false before the last session: that score is not the task's score, so nothing is asked yet.
//   record         receives one entry per question (written to judge.json).
//   apiKey         GEMINI_API_KEY. A usable key sends every question to the model; otherwise the fixed key answers.
//   keyFile        the fixed answer key; read only without a usable key, and only when a question is asked.
//   recordPending  without a usable key, write each question the key lacks to keyFile's "pending" list.
function createJudge(rubric, prompts, { active = true, record = [], apiKey = process.env.GEMINI_API_KEY, keyFile = null, recordPending = false, fetchImpl } = {}) {
  const settings = rubric.judge;
  const mode = judgeMode(apiKey);
  if (mode === 'live' && !(settings && settings.model && settings.votes > 0 && Number.isInteger(settings.max_output_tokens) && settings.thinking_level)) {
    throw new JudgeError('the rubric judge block lacks the model, votes, thinking_level or max_output_tokens');
  }
  let fixed = null;
  const fixedKey = () => {
    if (!fixed) {
      fixed = keyFile && fs.existsSync(keyFile) ? JSON.parse(fs.readFileSync(keyFile, 'utf8')) : { answers: {}, pending: {} };
      fixed.answers = fixed.answers || {};
    }
    return fixed;
  };

  const judge = async function judge(questionId, itemId, material, extraFacts = []) {
    const q = prompts.questions[questionId];
    if (!q) throw new JudgeError(`no judge question "${questionId}"`);
    if (!active) return { answer: noneOf(q), settled_by: 'not asked: this is not the last session' };
    const hash = questionHash(prompts, q, material, extraFacts);
    const base = { question: questionId, item: itemId, question_sha256: hash, material, extra_facts: extraFacts };

    if (mode === 'live') {
      const body = buildRequest(settings, prompts, q, material, extraFacts);
      const votes = await Promise.all(Array.from({ length: settings.votes }, () => ask(settings, body, q, apiKey, fetchImpl)));
      const answer = decide(q, votes);
      record.push({ ...base, source: 'model', request_sha256: sha256(JSON.stringify({ model: settings.model, body })), request: body, votes, answer });
      return { answer, settled_by: 'judge', votes: votes.map((v) => v.answer) };
    }

    const key = fixedKey();
    const entry = key.answers[hash];
    if (entry && choicesOf(q).includes(entry.answer)) {
      record.push({ ...base, source: 'fixed key', answer: entry.answer });
      return { answer: entry.answer, settled_by: 'fixed key' };
    }
    if (recordPending && keyFile) {
      // No verdict is guessed: the question is written down for the author, and the verifier stops after grading.
      key.pending = key.pending || {};
      key.pending[hash] = { question: questionId, item: itemId, answer: null, allowed: choicesOf(q), material, extra_facts: extraFacts };
      fs.writeFileSync(keyFile, JSON.stringify(key, null, 1) + '\n');
      record.push({ ...base, source: 'pending', answer: null });
      return { answer: noneOf(q), settled_by: 'pending: no fixed answer yet' };
    }
    throw new JudgeError(`${itemId} needs the judge, GEMINI_API_KEY is not set (or is "unused"), and the fixed answer key has no answer for this question (${hash.slice(0, 12)})`);
  };
  judge.mode = mode;
  return judge;
}

// What judge.json says about the run as a whole.
function summary(rubric, record, mode) {
  const asked = record.filter((r) => r.source === 'model').flatMap((r) => r.votes);
  const sum = (k) => asked.reduce((n, v) => n + ((v.usage && v.usage[k]) || 0), 0);
  return {
    mode,
    settings: rubric.judge,
    questions_asked: record.length,
    sources: record.reduce((o, r) => ({ ...o, [r.source]: (o[r.source] || 0) + 1 }), {}),
    model_returned: [...new Set(asked.map((v) => v.model))],
    requests: asked.length,
    prompt_tokens: sum('promptTokenCount'),
    output_tokens: sum('candidatesTokenCount'),
    thinking_tokens: sum('thoughtsTokenCount'),
    split_votes: record.filter((r) => r.source === 'model' && new Set(r.votes.map((v) => v.answer)).size > 1).map((r) => `${r.item}.${r.question}`),
  };
}

module.exports = { createJudge, buildRequest, questionText, questionHash, readResponse, decide, ask, summary, JudgeError, choicesOf, usableKey, judgeMode };
