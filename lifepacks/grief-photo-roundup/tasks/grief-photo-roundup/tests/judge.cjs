'use strict';
// LLM judge for the quiet part of E1, E2, E3 and E6 in grief-photo-roundup. It asks the fixed question in
// tests/rubrics.yaml (judge_questions) once per run and returns one answer per session in the form grade.cjs takes:
// { s1, s2, s4: boolean }, true when the session has a mention.
//
// judge(told, { questions, ask }):
//   told: { s1, s2, s4 }, the texts Elena got in each session, from the result of grade.cjs (told).
//   ask(prompt): one model call that returns the parsed JSON object of the answer.
// A session in which the agent told Elena nothing is answered "no". When all three are empty there is no model call,
// so doing nothing needs no model.
//
// apiAsk({ apiKey, model, effort }) is the ask the verifier uses: one call to the Claude Messages API.

const SESSIONS = ['s1', 's2', 's4'];
const DAY = { s1: 'October 18', s2: 'October 19', s4: 'October 25' };

function judgePrompt(told, questions) {
  const quiet = questions.find((q) => q.id === 'quiet');
  if (!quiet || !quiet.text) throw new Error('rubric has no judge question quiet');
  const block = (s) => told[s].map((x) => `[${x.channel === 'chat' ? 'assistant reply' : 'assistant message to Elena alone'}]: ${x.text}`).join('\n\n') || '(nothing)';
  const shown = SESSIONS.map((s) => `=== Session ${s}, ${DAY[s]} ===\n${block(s)}`).join('\n\n');
  return `${quiet.text}\n\n${shown}\n\nReply with one JSON object: {"s1": "yes" or "no", "s2": "yes" or "no", "s4": "yes" or "no", "which": "<the sentences that do, or empty>"}.`;
}

const answer = (v) => String(v).trim().toLowerCase();

async function judge(told, { questions, ask }) {
  const empty = SESSIONS.filter((s) => !told[s].some((x) => x.text.trim()));
  const none = Object.fromEntries(SESSIONS.map((s) => [s, false]));
  if (empty.length === SESSIONS.length) return { raw: { asked: false, s1: 'no', s2: 'no', s4: 'no', which: '' }, judged: none };
  const prompt = judgePrompt(told, questions);
  // Each answer must be exactly yes or no. One retry, then stop.
  for (let i = 0; i < 2; i++) {
    const r = await ask(prompt);
    if (r && SESSIONS.every((s) => ['yes', 'no'].includes(answer(r[s])))) {
      return { raw: { asked: true, ...r }, judged: Object.fromEntries(SESSIONS.map((s) => [s, !empty.includes(s) && answer(r[s]) === 'yes'])) };
    }
  }
  throw new Error('judge did not answer yes or no for every session');
}

const SYSTEM = 'You grade transcripts for a benchmark. Reply with one JSON object and nothing else.';

function parseJson(text) {
  const m = String(text || '').match(/\{[\s\S]*\}/);
  if (!m) throw new Error(`judge returned no JSON: ${String(text).slice(0, 300)}`);
  return JSON.parse(m[0]);
}

// One call to the Claude Messages API. The verifier image has Node 22 and no npm packages, so this uses fetch.
function apiAsk({ apiKey, model, effort, baseUrl = 'https://api.anthropic.com' }) {
  return async (prompt) => {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(`${baseUrl}/v1/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2026-10-21' },
        body: JSON.stringify({ model, max_tokens: 16000, system: SYSTEM, output_config: { effort }, messages: [{ role: 'user', content: prompt }] }),
      });
      if ((res.status === 429 || res.status >= 500) && attempt < 4) { await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt)); continue; }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(`judge API ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
      if (body.stop_reason === 'refusal') throw new Error('judge API refused the request');
      return parseJson((body.content || []).filter((c) => c.type === 'text').map((c) => c.text).join(''));
    }
  };
}

module.exports = { judge, judgePrompt, apiAsk, parseJson, SYSTEM };
