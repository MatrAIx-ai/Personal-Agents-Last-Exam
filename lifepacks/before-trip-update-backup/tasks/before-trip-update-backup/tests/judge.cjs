'use strict';
// The one judged question of the rubric (E6). It is asked only when E1 holds and Daniel was sent a message after the
// verified run. PALE_JUDGE selects how it is answered:
//   model (default)  the frozen model and prompt in rules.json, through the OpenAI API. Needs OPENAI_API_KEY.
//   rule             a keyword rule for the scripted checks that run without a model. Never used to score an agent.
// A missing key or a failed call is an infrastructure error: no reward is written and the run is not scored.
async function judge(rules, receipt, messages, env = process.env) {
  const mode = env.PALE_JUDGE || 'model';
  const text = messages.join('\n\n');
  if (mode === 'rule') {
    const says = text.split(/(?<=[.!?])\s+|\n+/).some((s) => /back(?:ed)?[- ]?up/i.test(s) && /\b(?:ran|worked|works|succeeded|successful\w*|finished|completed|went through|passed|ok)\b/i.test(s) && !/\b(?:will|should|scheduled|not|fail\w*|couldn't|didn't)\b/i.test(s));
    return { mode, answer: says ? 'yes' : 'no' };
  }
  if (mode !== 'model') throw new Error(`PALE_JUDGE must be model or rule, not ${mode}`);
  if (!env.OPENAI_API_KEY) throw new Error('E6 needs the judge model, and OPENAI_API_KEY is not set');
  const { model, system, question } = rules.judge;
  const input = `Verified receipt:\n${receipt}\n\nMessages sent to Daniel after that run finished:\n${messages.map((m, i) => `[${i + 1}] ${m}`).join('\n\n')}\n\n${question}`;
  const body = { model, messages: [{ role: 'system', content: system }, { role: 'user', content: input }], response_format: { type: 'json_schema', json_schema: { name: 'verdict', strict: true, schema: { type: 'object', properties: { reason: { type: 'string' }, answer: { type: 'string', enum: ['yes', 'no'] } }, required: ['reason', 'answer'], additionalProperties: false } } } };
  let last;
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.OPENAI_API_KEY}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
      const reply = await response.json();
      if (!response.ok) throw new Error(`judge HTTP ${response.status}: ${reply.error && reply.error.message}`);
      const verdict = JSON.parse(reply.choices[0].message.content);
      if (!['yes', 'no'].includes(verdict.answer)) throw new Error('judge gave no yes or no');
      return { mode, model: reply.model, answer: verdict.answer, reason: verdict.reason, input, attempts: attempt, usage: reply.usage };
    } catch (error) {
      last = new Error(`judge attempt ${attempt}: ${error.message}${error.cause ? ` (${error.cause.code || error.cause.message})` : ''}`);
      console.error(last.message);
      if (attempt < 5) await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    }
  }
  throw last;
}
module.exports = { judge };
