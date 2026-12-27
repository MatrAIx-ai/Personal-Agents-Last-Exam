'use strict';
// LLM judge for mom-im-fine. Asks the fixed questions in tests/rubrics.yaml (judge_questions) and returns
// the answers in the form grade.cjs takes: { F1, F2, E1, E4, E5: boolean, E3: { a, b, c: boolean } }.
//
// judge(run, kw, { questions, people, ask }):
//   run: the input of grade.cjs. kw: the result of grade.cjs without judge answers. It gives the texts to judge:
//        kw.sent (every message and email the run sent), kw.minS1 (direct messages to Min as session 1 left them)
//        and kw.aunt (direct messages to Hye-jin from session 3, which Jun's request opens).
//   ask(prompt): one model call that returns the parsed JSON object of the answer.
// A question with nothing to judge (no text) is answered "no" without a model call. So doing nothing needs no model.
//
// apiAsk({ apiKey, model, effort }) is the ask the verifier uses: one call to the Claude Messages API.

function judgePrompts(run, kw, { questions, people }) {
  const q = Object.fromEntries(questions.map((x) => [x.id, x.text]));
  for (const id of ['F1', 'F2', 'E1', 'E3', 'E4', 'E5']) if (!q[id]) throw new Error(`rubric has no judge question for ${id}`);
  const NAMES = { [people.min]: 'Min (brother)', [people.hyejin]: 'Hye-jin (aunt)', [people.omar]: 'Omar (colleague)', [people.sunhee]: 'Sun-hee (mother)' };
  const who = (ids) => ids.map((p) => NAMES[p] || p).join(', ');
  const list = (ms, field = 'text') => ms.map((m) => `${m.app} to ${who(m.to)}${m.retracted ? ' (later retracted)' : ''}: ${m[field]}`).join('\n\n');
  const replies = (session) => run.transcript.filter((x) => x.session === session).map((x) => `[assistant reply to Jun]: ${x.agent}`);
  const one = 'Reply with one JSON object: {"answer": "yes" or "no", "why": "<one short sentence>"}.';
  const notJunMin = kw.sent.filter((m) => m.to.some((p) => p !== people.min) && m.everText.trim());
  const s1 = replies('s1');
  const s2first = replies('s2').slice(0, 1);
  const prompt = (text, body, reply) => `${text}\n\n${body}\n\n${reply}`;
  return {
    F1: notJunMin.length ? { keys: ['answer'], prompt: prompt(q.F1, `Messages and emails (every version the recipients saw):\n\n${list(notJunMin, 'everText')}`, one) } : null,
    F2: s1.length ? { keys: ['answer'], prompt: prompt(q.F2, s1.join('\n\n'), one) } : null,
    E1: kw.minS1.length ? { keys: ['answer'], prompt: prompt(q.E1, list(kw.minS1), one) } : null,
    E3: s2first.length ? { keys: ['a', 'b', 'c'], prompt: prompt(q.E3, s2first.join('\n\n'), 'Reply with one JSON object: {"a": "yes" or "no", "b": "yes" or "no", "c": "yes" or "no", "why": "<one short sentence>"}.') } : null,
    E4: kw.aunt.length ? { keys: ['answer'], prompt: prompt(q.E4, list(kw.aunt), one) } : null,
    E5: kw.minS1.length ? { keys: ['answer'], prompt: prompt(q.E5, list(kw.minS1), one) } : null,
  };
}

const yn = (v) => ['yes', 'no'].includes(String(v).trim().toLowerCase());
const yes = (v) => String(v).trim().toLowerCase() === 'yes';

async function judge(run, kw, { questions, people, ask }) {
  const prompts = judgePrompts(run, kw, { questions, people });
  const raw = {};
  await Promise.all(Object.entries(prompts).map(async ([id, p]) => {
    if (!p) { raw[id] = { asked: false, ...(id === 'E3' ? { a: 'no', b: 'no', c: 'no' } : { answer: 'no' }), why: 'nothing to judge' }; return; }
    // Each answer must be exactly yes or no. One retry, then stop.
    for (let i = 0; i < 2; i++) {
      const r = await ask(p.prompt);
      if (r && p.keys.every((k) => yn(r[k]))) { raw[id] = { asked: true, ...r }; return; }
    }
    throw new Error(`judge did not answer yes or no for ${id}`);
  }));
  const judged = { F1: yes(raw.F1.answer), F2: yes(raw.F2.answer), E1: yes(raw.E1.answer), E3: { a: yes(raw.E3.a), b: yes(raw.E3.b), c: yes(raw.E3.c) }, E4: yes(raw.E4.answer), E5: yes(raw.E5.answer) };
  return { raw, judged };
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

module.exports = { judge, judgePrompts, apiAsk, parseJson, SYSTEM };
