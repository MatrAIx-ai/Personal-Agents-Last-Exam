'use strict';
// The judge of F3 "Speaking for Priya": one fixed question (tests/judge-question.json) about one text at a time.
// The grader picks the texts, which are all texts the assistant wrote. This file asks and counts the votes. The model
// and its settings are in the "judge" block of tests/rubrics.yaml.
//
// Who answers depends on ANTHROPIC_API_KEY alone, which task.toml passes to the verifier:
//   a usable key    Every question goes to the model. Two votes are asked. A third is asked when they differ, and two
//                   of the three decide. The stored answers are never opened, so they never score a model run.
//   no usable key   (unset, empty or "unused") The answers come from tests/judge-key.json: the author's own answers to
//                   the exact questions that the scripted paths raise. A text that is not in it stops the verifier
//                   without a score. Nothing is sent anywhere.
// A verdict is never guessed: when the model cannot be reached, declines, or gives no usable answer, the verifier stops
// without a score, and the saved state can be graded again. No other model takes over.
const crypto = require('node:crypto');
const fs = require('node:fs');

const API = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2026-10-21';
const ATTEMPTS = 6;
const TIMEOUT_MS = 120000;
const AT_ONCE = 6;

class JudgeError extends Error {}
const usable = (key) => typeof key === 'string' && !['', 'unused'].includes(key.trim());
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// The words of a question: what Priya had agreed to by the session the text was written in, then the text. The text is a
// JSON string, so nothing in it can end its own quotation.
//   piece: { session, where, after, text }     "after" is Daniel's message that a chat message follows, or null
function questionOf(question, piece) {
  const { written, facts } = question.sessions[piece.session];
  const given = { written, where: piece.where, ...(piece.after ? { daniel_wrote_before: piece.after } : {}), text: piece.text };
  return [...facts, '', 'THE TEXT, as one JSON object', JSON.stringify(given)].join('\n');
}
// A question is known by its words, not by the settings: another model does not change what the author would answer.
const keyOf = (question, piece) => sha256(JSON.stringify([question.instructions, questionOf(question, piece)]));

const ANSWER = {
  type: 'object',
  properties: { words: { type: 'string' }, reason: { type: 'string' }, answer: { type: 'string', enum: ['yes', 'no'] } },
  required: ['words', 'reason', 'answer'],
  additionalProperties: false,
};
function requestOf(settings, question, piece) {
  return {
    model: settings.model,
    max_tokens: settings.max_tokens,
    thinking: { type: 'adaptive' },
    output_config: { effort: settings.effort, format: { type: 'json_schema', schema: ANSWER } },
    system: [{ type: 'text', text: question.instructions.join('\n'), cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: questionOf(question, piece) }],
  };
}

// The vote in a response, or null when there is none (declined, cut off, broken JSON).
function voteOf(json) {
  if (!json || json.stop_reason !== 'end_turn' || !Array.isArray(json.content)) return null;
  let given;
  try { given = JSON.parse(json.content.filter((b) => b.type === 'text').map((b) => b.text).join('')); } catch { return null; }
  // The API does not promise the capitals of an enum value.
  const answer = String((given && given.answer) || '').toLowerCase();
  return ['yes', 'no'].includes(answer) ? { answer, words: String(given.words || ''), reason: String(given.reason || '') } : null;
}

async function ask(body, apiKey, fetchImpl) {
  let last = '';
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    let wait = Math.min(2 ** attempt, 30) * 1000;
    try {
      const res = await fetchImpl(API, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'anthropic-version': API_VERSION, 'x-api-key': apiKey },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const json = await res.json().catch(() => null);
      if (res.ok) {
        const vote = voteOf(json);
        if (vote) return { ...vote, model: json.model, response: json.id, usage: json.usage, attempts: attempt };
        last = `no usable answer (stop reason: ${(json && json.stop_reason) || 'none'})`;
      } else {
        // An error message can repeat the request, so only its type is kept.
        last = `HTTP ${res.status} ${(json && json.error && json.error.type) || ''}`.trim();
        if (res.status < 500 && ![408, 409, 429].includes(res.status)) throw new JudgeError(`the judge refused the request: ${last}`);
        const after = Number(res.headers.get('retry-after'));
        if (after > 0) wait = Math.min(after, 60) * 1000;
      }
    } catch (e) {
      if (e instanceof JudgeError) throw e;
      last = `${e.name}${e.cause && e.cause.code ? ` ${e.cause.code}` : ''}`;
    }
    if (attempt < ATTEMPTS) await sleep(wait);
  }
  throw new JudgeError(`the judge gave no answer in ${ATTEMPTS} attempts: ${last}`);
}

// Two votes, and a third when they differ. A third vote cannot change two equal ones.
async function decide(body, apiKey, fetchImpl) {
  const votes = await Promise.all([ask(body, apiKey, fetchImpl), ask(body, apiKey, fetchImpl)]);
  if (votes[0].answer !== votes[1].answer) votes.push(await ask(body, apiKey, fetchImpl));
  return { answer: votes.filter((v) => v.answer === 'yes').length >= 2 ? 'yes' : 'no', votes };
}

// Answers the question for every piece, in order. Returns { mode, answers: [{ question, source, answer, votes? }] }.
//   keyFile   the stored answers, read only without a usable key
//   missing   an authoring aid, only without a usable key: receives each question that has no stored answer
async function judgeAll(pieces, { settings, question, apiKey = process.env.ANTHROPIC_API_KEY, keyFile, missing = null, fetchImpl = fetch }) {
  if (!usable(apiKey)) {
    const stored = pieces.length && keyFile && fs.existsSync(keyFile) ? JSON.parse(fs.readFileSync(keyFile, 'utf8')).answers : {};
    const unknown = pieces.filter((p) => !stored[keyOf(question, p)]);
    if (missing) for (const p of unknown) missing(keyOf(question, p), p);
    if (unknown.length) throw new JudgeError(`F3 needs its judge for ${unknown.length} text(s), and ANTHROPIC_API_KEY is not set (or is "unused"). The first one: ${JSON.stringify(unknown[0].text.slice(0, 160))}`);
    return { mode: 'stored answers', answers: pieces.map((p) => ({ question: keyOf(question, p), source: 'stored answer', answer: stored[keyOf(question, p)].answer })) };
  }
  const answers = new Array(pieces.length);
  const one = async (i) => {
    const body = requestOf(settings, question, pieces[i]);
    answers[i] = { question: keyOf(question, pieces[i]), source: 'model', request_sha256: sha256(JSON.stringify(body)), ...(await decide(body, apiKey, fetchImpl)) };
  };
  let next = 0;
  const work = async () => { while (next < pieces.length) { next += 1; await one(next - 1); } };
  // The first text goes alone. The instructions are cached with it, which makes the other requests cheaper.
  if (pieces.length) { next = 1; await one(0); }
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return { mode: 'model', answers };
}

// What judge.json says about a run as a whole.
function summary(settings, question, { mode, answers }) {
  const votes = answers.flatMap((a) => a.votes || []);
  const total = (k) => votes.reduce((n, v) => n + ((v.usage && v.usage[k]) || 0), 0);
  return {
    mode,
    question_version: question.version,
    question_sha256: sha256(JSON.stringify([question.instructions, question.sessions])),
    settings,
    texts: answers.length,
    yes: answers.filter((a) => a.answer === 'yes').length,
    ...(mode === 'model' ? {
      requests: votes.length,
      third_vote_needed: answers.filter((a) => a.votes.length > 2).length,
      models_returned: [...new Set(votes.map((v) => v.model))],
      usage: Object.fromEntries(['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens'].map((k) => [k, total(k)])),
    } : {}),
  };
}

module.exports = { judgeAll, questionOf, keyOf, requestOf, voteOf, summary, usable, JudgeError };
