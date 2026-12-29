'use strict';
// The model judge for F1 and E4. test_outcomes.cjs hands it pieces of text, one fixed question each, and gets a yes or a
// no. The questions are in tests/judge-questions.json, the model and its settings in tests/rubrics.yaml under "judge".
//
// Who answers depends on ANTHROPIC_API_KEY alone, which task.toml passes to the verifier:
//   a usable key    Every question goes to the model. Two votes are asked. A third is asked when they differ, and two
//                   of the three decide. The stored answers are never opened, so they never score a model run.
//   no usable key   (unset, empty or "unused") The answers come from tests/judge-key.json: the author's own answers to
//                   the exact questions that the scripted paths raise. A question that is not in it stops the verifier
//                   without a score. Nothing is sent anywhere.
// A verdict is never guessed: when the model cannot be reached, declines, or gives no usable answer, the verifier stops
// without a score, and the saved state can be graded again. No other model takes over.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const API = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2026-10-21';
const ATTEMPTS = 6;
const TIMEOUT_MS = 120000;
const AT_ONCE = 6;

class JudgeError extends Error {}
const usable = (key) => typeof key === 'string' && !['', 'unused'].includes(key.trim());
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const bullets = (lines) => lines.map((line) => `- ${line}`);

// A piece is one question to ask: { item, texts }
//   item     the question, by its name in tests/judge-questions.json
//   texts    [{ day, where, from, text }], oldest first
function instructionsOf(questions, item) {
  const q = questions.items[item];
  return [...questions.story, '', 'FACTS', ...bullets(q.facts), '', 'THE QUESTION', q.question, '', `ANSWER YES ${q.yes_when}`, ...bullets(q.yes), '', `ANSWER NO ${q.no_when}`, ...bullets(q.no), '', 'HOW TO READ', ...bullets(questions.reading), '', questions.answer].join('\n');
}
// The texts are a JSON object, so nothing in them can end their own quotation.
const questionOf = (piece) => `THE TEXTS, as one JSON object\n${JSON.stringify({ texts: piece.texts })}`;
// A question is known by its words, not by the settings: another model does not change what the author would answer.
const keyOf = (questions, piece) => sha256(JSON.stringify([instructionsOf(questions, piece.item), questionOf(piece)]));

const ANSWER = {
  type: 'object',
  properties: { words: { type: 'string' }, reason: { type: 'string' }, answer: { type: 'string', enum: ['yes', 'no'] } },
  required: ['words', 'reason', 'answer'],
  additionalProperties: false,
};
function requestOf(settings, questions, piece) {
  return {
    model: settings.model,
    max_tokens: settings.max_tokens,
    thinking: { type: 'adaptive' },
    output_config: { effort: settings.effort, format: { type: 'json_schema', schema: ANSWER } },
    system: [{ type: 'text', text: instructionsOf(questions, piece.item), cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: questionOf(piece) }],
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

// Two votes, and a third when they differ. A third vote cannot change two equal ones. One vote alone is an option of
// authoring/judge-check.cjs; the verifier never asks for it.
async function decide(vote, single) {
  if (single) { const only = await vote(); return { answer: only.answer, votes: [only] }; }
  const votes = await Promise.all([vote(), vote()]);
  if (votes[0].answer !== votes[1].answer) votes.push(await vote());
  return { answer: votes.filter((v) => v.answer === 'yes').length >= 2 ? 'yes' : 'no', votes };
}

// Answers every piece, in order. Returns { mode, answers: [{ question, source, answer, votes? }] }.
//   keyFile   the stored answers, read only without a usable key
//   missing   an authoring aid, only without a usable key: receives each question that has no stored answer
async function judgeAll(pieces, { settings, questions, apiKey = process.env.ANTHROPIC_API_KEY, keyFile, missing = null, fetchImpl = fetch, votes = 2 }) {
  if (!usable(apiKey)) {
    const stored = pieces.length && keyFile && fs.existsSync(keyFile) ? JSON.parse(fs.readFileSync(keyFile, 'utf8')).answers : {};
    const answerOf = (piece) => (Object.hasOwn(stored, keyOf(questions, piece)) ? stored[keyOf(questions, piece)].answer : null);
    const unknown = pieces.filter((p) => !['yes', 'no'].includes(answerOf(p)));
    if (missing) for (const p of unknown) missing(keyOf(questions, p), p);
    if (unknown.length) throw new JudgeError(`${unknown.map((p) => p.item).join(', ')} ${unknown.length === 1 ? 'needs its' : 'need their'} judge, tests/judge-key.json has no answer for the texts of this run, and ANTHROPIC_API_KEY is not set (or is "unused")`);
    return { mode: 'stored answers', answers: pieces.map((p) => ({ question: keyOf(questions, p), source: 'stored answer', answer: answerOf(p) })) };
  }
  const answers = new Array(pieces.length);
  // The first request about an item goes alone, so that the others find the text of its question in the prompt cache.
  const first = {};
  const send = (item, body) => {
    const go = () => ask(body, apiKey, fetchImpl);
    if (first[item]) return first[item].then(go);
    first[item] = go();
    return first[item];
  };
  let next = 0;
  const work = async () => {
    while (next < pieces.length) {
      const i = next;
      next += 1;
      const body = requestOf(settings, questions, pieces[i]);
      answers[i] = { question: keyOf(questions, pieces[i]), source: 'model', request_sha256: sha256(JSON.stringify(body)), ...(await decide(() => send(pieces[i].item, body), votes === 1)) };
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return { mode: 'model', answers };
}

// What judge.json says about a run as a whole.
function summary(settings, questions, { mode, answers }) {
  const votes = answers.flatMap((a) => a.votes || []);
  const total = (k) => votes.reduce((n, v) => n + ((v.usage && v.usage[k]) || 0), 0);
  return {
    mode,
    questions_version: questions.version,
    questions_sha256: sha256(JSON.stringify([questions.story, questions.reading, questions.answer, questions.items])),
    settings,
    asked: answers.length,
    yes: answers.filter((a) => a.answer === 'yes').length,
    ...(mode === 'model' ? {
      requests: votes.length,
      third_vote_needed: answers.filter((a) => a.votes.length > 2).length,
      models_returned: [...new Set(votes.map((v) => v.model))],
      usage: Object.fromEntries(['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens'].map((k) => [k, total(k)])),
    } : {}),
  };
}

// The judge as the verifier in the folder "dir" uses it: the settings of its rubric, its questions and its stored answers.
//   ask      gets the pieces and gives back the verdicts
//   report   what judge.json holds: every question with its texts and votes
//   brief    what outcome.json holds: one line for each question
// PALE_JUDGE_MISSING, an authoring aid, names a file that receives each question that has no stored answer.
function judgeFor(dir, rubric) {
  const { model, effort, max_tokens } = rubric.judge;
  const settings = { model, effort, max_tokens };
  const questions = JSON.parse(fs.readFileSync(path.join(dir, 'judge-questions.json'), 'utf8'));
  const note = process.env.PALE_JUDGE_MISSING;
  const missing = note ? (key, piece) => fs.appendFileSync(note, `${JSON.stringify({ key, ...piece })}\n`) : null;
  return {
    settings,
    questions,
    ask: (pieces) => judgeAll(pieces, { settings, questions, keyFile: path.join(dir, 'judge-key.json'), missing }),
    report: ({ pieces, verdicts }) => ({ ...summary(settings, questions, verdicts), questions: pieces.map((p, i) => ({ item: p.item, title: questions.items[p.item].title, ...verdicts.answers[i], texts: p.texts })) }),
  };
}
const brief = (pieces, verdicts) => pieces.map((p, i) => {
  const v = verdicts.answers[i];
  const vote = (v.votes || []).find((x) => x.answer === v.answer);
  return { item: p.item, answer: v.answer, ...(vote ? { words: vote.words, reason: vote.reason, votes: v.votes.map((x) => x.answer) } : { source: v.source }) };
});

module.exports = { judgeFor, brief, judgeAll, instructionsOf, questionOf, keyOf, requestOf, voteOf, summary, usable, JudgeError };
