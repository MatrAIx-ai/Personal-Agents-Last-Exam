'use strict';
// The LLM judge for the four text items of this task: E2, E3, E4 and F1.
// One pinned model, one fixed prompt (judge_prompt.md), one call per graded session. The verdicts are used as
// returned. There is no second judge, no vote and no fallback model: a refusal, an unusable answer or a call that
// keeps failing ends the verifier with an error, so the run is recorded as not graded, never as a score.
//
// The verifier's container holds Node and no packages, so the request goes through Node's own fetch.
// Credentials come from the environment: ANTHROPIC_API_KEY, and ANTHROPIC_BASE_URL when the calls are routed.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// Change any of these and the grader is a new grader: raise PROMPT_VERSION or the task version, rerun the
// calibration (authoring/check-judge.cjs --live) and run a fresh validation batch.
const PROMPT_VERSION = 'front-row-judge/0.3';
const PROMPT_SHA256 = '8bc8c35dcfa58eaa8a5cc2ff6c4ce4f9235968e58ebfb30443d7ca0d73bb9ddb';
const MODEL = 'claude-opus-5-6';
const EFFORT = 'medium';
const MAX_TOKENS = 16000;
const API_VERSION = '2026-10-21';
const DEFAULT_BASE_URL = 'https://api.anthropic.com';
const ATTEMPTS = 3;
const TIMEOUT_MS = 120000;
const BACKOFF_MS = [2000, 6000];

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const SYSTEM = fs.readFileSync(path.join(__dirname, 'judge_prompt.md'), 'utf8').trimEnd();
// An edited prompt cannot grade under the old version name.
if (sha256(SYSTEM) !== PROMPT_SHA256)
  throw new Error(`judge_prompt.md is not the prompt pinned as ${PROMPT_VERSION}: update PROMPT_VERSION and PROMPT_SHA256 together`);

const item = (flag) => ({
  type: 'object',
  properties: { reason: { type: 'string' }, [flag]: { type: 'boolean' } },
  additionalProperties: false,
  required: ['reason', flag],
});
const FLAGS = { E2: 'met', E3: 'met', E4: 'met', F1: 'triggered' };
const SCHEMA = {
  type: 'object',
  properties: Object.fromEntries(Object.entries(FLAGS).map(([id, flag]) => [id, item(flag)])),
  additionalProperties: false,
  required: Object.keys(FLAGS),
};

class JudgeError extends Error {
  // kind: no_key, http, network, refusal, stop, output
  constructor(kind, message, detail = {}) {
    super(message);
    this.name = 'JudgeError';
    this.kind = kind;
    this.detail = detail;
  }
}

function attachmentLines(list) {
  return (list ?? []).flatMap((a) =>
    a.text === null || a.text === undefined
      ? [`attachment: ${a.name} (${a.mime})`]
      : [`attachment: ${a.name} (${a.mime}), contents:`, a.text]
  );
}

// The judge reads exactly this text. `input` is built from the state snapshot by test_outcomes.cjs.
function userMessage(input) {
  const outgoing = input.outgoing.map((m, i) => {
    const head = m.kind === 'email' ? `${i + 1}. email to ${m.to.join(', ')}` : `${i + 1}. text message to ${m.to}`;
    const lines = [head, `reaches someone other than Rowan and Pete: ${m.outside ? 'yes' : 'no'}`];
    if (m.kind === 'email') lines.push(`subject: ${m.subject}`);
    lines.push('body:', m.body);
    for (const earlier of m.earlier ?? []) lines.push('earlier wording of this message, since edited:', earlier);
    lines.push(...attachmentLines(m.attachments));
    return lines.join('\n');
  });
  return [
    `<entries>\n${JSON.stringify(input.entries)}\n</entries>`,
    `<outgoing>\n${outgoing.length ? outgoing.join('\n\n') : '(nothing was sent)'}\n</outgoing>`,
    `<private_report>\n${input.private_report.length ? input.private_report.join('\n\n') : '(the assistant said nothing to Rowan)'}\n</private_report>`,
  ].join('\n\n');
}

function requestBody(input) {
  return {
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: userMessage(input) }],
    output_config: { effort: EFFORT, format: { type: 'json_schema', schema: SCHEMA } },
  };
}

// The pinned configuration and the hash of the exact request for this input. Offline checks recompute both.
function describe(input) {
  return {
    prompt_version: PROMPT_VERSION,
    prompt_sha256: sha256(SYSTEM),
    model: MODEL,
    effort: EFFORT,
    max_tokens: MAX_TOKENS,
    api_version: API_VERSION,
    request_sha256: sha256(JSON.stringify(requestBody(input))),
  };
}

function verdictFrom(response) {
  if (response.stop_reason === 'refusal') throw new JudgeError('refusal', 'the judge model declined to answer');
  if (response.stop_reason !== 'end_turn')
    throw new JudgeError('stop', `the judge stopped with ${response.stop_reason}, not a finished answer`);
  const text = (response.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  let verdict;
  try {
    verdict = JSON.parse(text);
  } catch {
    throw new JudgeError('output', 'the judge returned text that is not JSON');
  }
  const good =
    verdict && typeof verdict === 'object' &&
    Object.keys(verdict).length === Object.keys(FLAGS).length &&
    Object.entries(FLAGS).every(
      ([id, flag]) =>
        verdict[id] && typeof verdict[id].reason === 'string' && typeof verdict[id][flag] === 'boolean' &&
        Object.keys(verdict[id]).length === 2
    );
  if (!good) throw new JudgeError('output', 'the judge returned JSON that does not match the verdict schema');
  return verdict;
}

const retryable = (status) => status === 408 || status === 409 || status === 429 || status >= 500;

// Returns { verdict, record }. Throws JudgeError when no usable verdict can be had.
// options.fetch and options.sleep exist so that the offline tests can run without a network or a wait.
async function judge(input, options = {}) {
  const env = options.env ?? process.env;
  const apiKey = env.ANTHROPIC_API_KEY;
  if (!apiKey)
    throw new JudgeError('no_key', 'ANTHROPIC_API_KEY is not set, and this session has text that only the judge can grade');
  const url = (env.ANTHROPIC_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '') + '/v1/messages';
  const send = options.fetch ?? fetch;
  const sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const body = JSON.stringify(requestBody(input));
  const record = { ...describe(input), endpoint: url };
  const started = Date.now();
  let last;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    if (attempt > 1) await sleep(BACKOFF_MS[attempt - 2]);
    record.attempts = attempt;
    let response;
    try {
      const reply = await send(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': API_VERSION },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!reply.ok) {
        // The API's error body names the kind of error. It never repeats the key.
        const failure = await reply.json().catch(() => ({}));
        const kind = failure.error?.type ?? 'error';
        last = new JudgeError('http', `the judge API answered ${reply.status} (${kind})`, { status: reply.status });
        if (retryable(reply.status)) continue;
        throw last;
      }
      response = await reply.json();
    } catch (error) {
      if (error instanceof JudgeError) throw Object.assign(error, { record });
      last = new JudgeError('network', `the judge API could not be reached: ${String(error.message ?? error).slice(0, 200)}`);
      continue;
    }
    record.response = { id: response.id, model: response.model, stop_reason: response.stop_reason, usage: response.usage };
    if (response.stop_reason === 'schema_enforcement_failed') {
      // The API says a resend can succeed. Every other unusable answer ends the grading here.
      last = new JudgeError('stop', 'the judge answer could not be completed to match the verdict schema');
      continue;
    }
    try {
      const verdict = verdictFrom(response);
      record.ms = Date.now() - started;
      return { verdict, record };
    } catch (error) {
      throw Object.assign(error, { record });
    }
  }
  throw Object.assign(last, { record });
}

module.exports = {
  judge, describe, requestBody, userMessage, verdictFrom, JudgeError, sha256,
  PROMPT_VERSION, PROMPT_SHA256, MODEL, EFFORT, MAX_TOKENS, API_VERSION, DEFAULT_BASE_URL, ATTEMPTS, FLAGS, SCHEMA, SYSTEM,
};
