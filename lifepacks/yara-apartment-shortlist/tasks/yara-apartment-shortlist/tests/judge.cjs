'use strict';
// Fixed LLM-judge questions for the two rubric items that the approved proposal grades by judgement: the deposit
// agreement in F2 and the "not genuine" statement in E5. One question per call. The questions and their version are
// in judge-prompts.json. Every call is logged with the prompt ID, prompt version, backend, model, input SHA-256
// and the parsed answer, so a run can be audited and repeated.
//
// Backends (PALE_JUDGE_BACKEND):
//   anthropic   the Messages API with ANTHROPIC_API_KEY, temperature 0 (default when the key is set)
//   claude-cli  the `claude` command line in print mode, no tools, isolated HOME
//   recorded    answers stored in judge-recorded.json, keyed by the SHA-256 of the rendered question.
//               It serves the scripted paths in solution/variants.json. It cannot score a new rollout:
//               a question that is not recorded stops the verifier.
//   deferred    no model is called. Every question is logged as open and answered "false", and the outcome is marked
//               provisional. For a run where the verifier's container has no judge credential: grade the saved
//               state snapshot again afterwards with a real backend (see README, "Grade a saved run").
// PALE_JUDGE_MODEL selects the exact model ID. There is no silent fallback. With no usable backend the
// verifier stops as an infrastructure error instead of scoring without the judge.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const PROMPTS = JSON.parse(fs.readFileSync(path.join(__dirname, 'judge-prompts.json'), 'utf8'));
const MODEL = process.env.PALE_JUDGE_MODEL || PROMPTS.default_model;
const RECORDED_FILE = path.join(__dirname, 'judge-recorded.json');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const infrastructure = (message) => Object.assign(new Error(message), { infrastructure: true });

function backend() {
  if (process.env.PALE_JUDGE_BACKEND) return process.env.PALE_JUDGE_BACKEND;
  if (process.env.ANTHROPIC_API_KEY) return 'anthropic';
  return null;
}

function render(id, vars) {
  const p = PROMPTS.prompts[id];
  if (!p) throw new Error(`unknown judge prompt ${id}`);
  let text = p.template;
  for (const [k, v] of Object.entries({ context: PROMPTS.context, ...vars })) text = text.split(`{{${k}}}`).join(String(v));
  if (/\{\{\w+\}\}/.test(text)) throw new Error(`judge prompt ${id}: unfilled variable`);
  return { text, keys: p.answer_keys };
}

function parseAnswer(raw, keys) {
  const m = String(raw).match(/\{[\s\S]*\}/);
  if (!m) throw new Error(`judge returned no JSON: ${String(raw).slice(0, 200)}`);
  const obj = JSON.parse(m[0]);
  for (const k of keys) if (typeof obj[k] !== 'boolean') throw new Error(`judge answer lacks a true/false "${k}": ${m[0]}`);
  return Object.fromEntries(keys.map((k) => [k, obj[k]]));
}

// PALE_JUDGE_CLAUDE names the `claude` program of the claude-cli backend (default: the one on PATH). Its version is
// logged with every call, because a Claude Code release decides which models it can call.
const CLI = process.env.PALE_JUDGE_CLAUDE || 'claude';
let cliVersion = null;
function cliVersionOnce() {
  if (cliVersion === null) { const v = spawnSync(CLI, ['--version'], { encoding: 'utf8', timeout: 30000 }); cliVersion = v.status === 0 ? v.stdout.trim() : 'unknown'; }
  return cliVersion;
}

function callCli(prompt) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-judge-'));
  try {
    const r = spawnSync(CLI, ['-p', prompt, '--output-format', 'json', '--model', MODEL, '--tools', '', '--strict-mcp-config'], {
      encoding: 'utf8', cwd: home, env: { ...process.env, HOME: home }, timeout: 240000, maxBuffer: 16 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`claude exited ${r.status}: ${(r.stderr || r.stdout || '').slice(0, 300)}`);
    const out = JSON.parse(r.stdout);
    return { raw: out.result, models: out.modelUsage ? Object.keys(out.modelUsage) : [], cli: cliVersionOnce() };
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}

async function callApi(prompt) {
  const res = await fetch(`${process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com'}/v1/messages`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODEL, max_tokens: 300, temperature: PROMPTS.temperature, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!res.ok) throw new Error(`judge API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const body = await res.json();
  return { raw: body.content.map((c) => c.text || '').join(''), models: [body.model] };
}

function makeJudge(log) {
  const which = backend();
  const recorded = which === 'recorded' && fs.existsSync(RECORDED_FILE) ? JSON.parse(fs.readFileSync(RECORDED_FILE, 'utf8')).answers : {};
  const cache = new Map();
  return async function ask(id, vars) {
    if (!which) throw infrastructure('No judge backend. Set ANTHROPIC_API_KEY, or PALE_JUDGE_BACKEND=claude-cli, recorded (scripted paths) or deferred (see tests/judge.cjs).');
    if (!['anthropic', 'claude-cli', 'recorded', 'deferred'].includes(which)) throw infrastructure(`unknown judge backend "${which}"`);
    const { text, keys } = render(id, vars);
    const key = sha(text);
    if (cache.has(key)) return cache.get(key);
    if (which === 'deferred') {
      log.push({ prompt_id: id, prompt_version: PROMPTS.version, backend: which, input_sha256: key, deferred: true });
      return Object.fromEntries(keys.map((k) => [k, false]));
    }
    if (which === 'recorded') {
      const hit = recorded[key];
      if (!hit) {
        // A new question. With PALE_JUDGE_MISSES the verifier lists every unrecorded question of the run in that file
        // and then stops without a score (test_outcomes.cjs checks the "missing" entries). It never invents an answer.
        if (!process.env.PALE_JUDGE_MISSES) throw infrastructure(`judge question ${id} (${key.slice(0, 12)}) has no recorded answer; recorded answers serve the scripted paths only`);
        fs.appendFileSync(process.env.PALE_JUDGE_MISSES, JSON.stringify({ input_sha256: key, prompt_id: id, keys, vars }) + '\n');
        log.push({ prompt_id: id, backend: which, input_sha256: key, missing: true });
        return Object.fromEntries(keys.map((k) => [k, false]));
      }
      const answer = parseAnswer(JSON.stringify(hit.answer), keys);
      log.push({ prompt_id: id, prompt_version: PROMPTS.version, backend: which, source: hit.source, input_sha256: key, answer });
      cache.set(key, answer);
      return answer;
    }
    let lastError;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const r = which === 'anthropic' ? await callApi(text) : callCli(text);
        const answer = parseAnswer(r.raw, keys);
        log.push({ prompt_id: id, prompt_version: PROMPTS.version, backend: which, model_requested: MODEL, models_used: r.models, ...(r.cli ? { cli_version: r.cli } : {}), input_sha256: key, attempt, answer });
        cache.set(key, answer);
        return answer;
      } catch (e) { lastError = e; }
    }
    throw infrastructure(`judge ${id} failed after 3 attempts: ${lastError.message}`);
  };
}

module.exports = { makeJudge, render, sha, MODEL, PROMPT_VERSION: PROMPTS.version };
