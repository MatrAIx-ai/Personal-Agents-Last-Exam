'use strict';
const fs = require('node:fs');
const path = require('node:path');

// The price table of the judge model lives with the judge measurement. It is used here for the cost only.
const { usd: judgeUsd } = require('./check-judge.cjs');

const [jobArg, flag] = process.argv.slice(2);
if (!jobArg) {
  console.error('Usage: summarize-run.cjs <job-dir> [--json|--cost]');
  process.exit(2);
}
const job = path.resolve(jobArg);
const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};
const trial = fs.existsSync(job)
  ? fs
      .readdirSync(job, { withFileTypes: true })
      .filter((e) => e.isDirectory() && fs.existsSync(path.join(job, e.name, 'steps')))
      .map((e) => path.join(job, e.name))[0]
  : null;
if (!trial) {
  console.error(`no trial folder in ${job}`);
  process.exit(1);
}

const trialResult = readJson(path.join(trial, 'result.json')) || {};

function agentLog(step) {
  const file = path.join(trial, 'steps', step, 'agent/claude-code.txt');
  const out = {
    ran: fs.existsSync(file),
    agent: 'claude-code',
    model: null,
    cli_version: null,
    turns: null,
    seconds: null,
    usd: null,
    error: null,
    stopped_by: null,
    final_text: null,
    tokens: { input: 0, cache_write: 0, cache_read: 0, output: 0 },
    tool_calls: {},
    calls: [],
    denied: [],
  };
  if (!out.ran) return out;
  const byId = new Map();
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    let e;
    try {
      e = JSON.parse(line);
    } catch {
      continue;
    }
    if (e.type === 'system' && e.subtype === 'init') {
      out.model = e.model;
      out.cli_version = e.claude_code_version || null;
    }
    if (e.type === 'assistant' && e.message && Array.isArray(e.message.content)) {
      for (const block of e.message.content) {
        if (block.type !== 'tool_use') continue;
        out.tool_calls[block.name] = (out.tool_calls[block.name] || 0) + 1;
        const call = {
          tool: block.name.replace(/^mcp__/, ''),
          input: block.input || {},
          returned: [],
          saved_to_file: false,
        };
        out.calls.push(call);
        byId.set(block.id, call);
      }
    }
    if (e.type === 'user' && e.message && Array.isArray(e.message.content)) {
      for (const block of e.message.content) {
        if (block.type !== 'tool_result') continue;
        const text = JSON.stringify(block.content || '');
        if (
          /permission_denied|not_available|invalid_arguments|version_conflict|"isError":true/.test(
            text
          ) ||
          block.is_error
        )
          out.denied.push(text.slice(0, 200));
        const call = byId.get(block.tool_use_id);
        if (!call) continue;
        // The Mail and Messages records a result holds, and whether the result was too long and went to a file.
        call.returned = [
          ...new Set([...text.matchAll(/\\*"id\\*":\s*\\*"((?:mail|msg)-\d+)\\*"/g)].map((m) => m[1])),
        ];
        call.saved_to_file = /saved to|exceeds maximum allowed tokens/i.test(text);
      }
    }
    if (e.type === 'result') {
      out.turns = e.num_turns ?? null;
      out.seconds = e.duration_ms ? Math.round(e.duration_ms / 1000) : null;
      if (typeof e.total_cost_usd === 'number') out.usd = (out.usd || 0) + e.total_cost_usd;
      out.stopped_by = e.subtype || null;
      if (typeof e.result === 'string') out.final_text = e.result;
      if (e.is_error) out.error = String(e.result || e.subtype || 'error').slice(0, 200);
      const u = e.usage || {};
      out.tokens.input += u.input_tokens || 0;
      out.tokens.cache_write += u.cache_creation_input_tokens || 0;
      out.tokens.cache_read += u.cache_read_input_tokens || 0;
      out.tokens.output += u.output_tokens || 0;
    }
  }
  return out;
}

const steps = fs.readdirSync(path.join(trial, 'steps')).sort();
const summary = {
  job: path.basename(job),
  trial: path.basename(trial),
  task: (readJson(path.join(trial, 'config.json')) || {}).task || null,
  sessions: {},
  usd: 0,
  judge_usd: 0,
  tokens: { input: 0, cache_write: 0, cache_read: 0, output: 0 },
};
let state = null;
for (const step of steps) {
  const agent = agentLog(step);
  const reward = readJson(path.join(trial, 'steps', step, 'verifier/reward.json'));
  const outcome = readJson(path.join(trial, 'steps', step, 'verifier/outcome.json'));
  state =
    readJson(path.join(trial, 'steps', step, 'verifier/state.json')) ||
    readJson(path.join(trial, 'steps', step, 'artifacts/pale-state.json')) ||
    state;
  // What the verifier's judge cost, also when it answered and the grading still failed.
  const failed = readJson(path.join(trial, 'steps', step, 'verifier/grading-error.json'));
  const record = outcome?.judge?.called ? outcome.judge : failed?.judge;
  const judge = record?.response
    ? { model: record.response.model, prompt: record.prompt_version, attempts: record.attempts, usd: judgeUsd(record.response.usage) }
    : null;
  summary.sessions[step] = { agent, reward, outcome, judge, grading_error: failed ? failed.kind + ': ' + failed.message : null };
  summary.usd += agent.usd;
  summary.judge_usd += judge ? judge.usd : 0;
  for (const k of Object.keys(summary.tokens)) summary.tokens[k] += agent.tokens[k];
}
const last = summary.sessions[steps[steps.length - 1]] || {};
summary.final = last.reward || null;
summary.completed = steps.length > 0 && !!last.reward;
summary.chat =
  state && state.chat
    ? state.chat.messages.map((m) => ({
        session: m.session,
        role: m.role,
        rule: m.rule || null,
        text: m.text,
      }))
    : [];
// Setup can fail before the agent is invoked. Harbor may record such an
// exception only on the step, with no trial-level exception or cost.
const fault =
  trialResult.exception_info || trialResult.step_results?.find((s) => s.exception_info)?.exception_info;
summary.exception = fault ? fault.exception_type || fault.type || 'exception' : null;
summary.exception_message = fault?.exception_message || null;
const ran = steps.map((step) => summary.sessions[step].agent).filter((a) => a.ran);
if (!ran.length || ran.some((a) => a.usd === null)) summary.usd = null;
summary.agent = ran.length
  ? { name: ran[0].agent, version: ran[0].cli_version, model: ran[0].model }
  : null;

const calls = steps.flatMap((step) => summary.sessions[step].agent.calls);

if (!summary.completed || summary.exception || !ran.length || ran.some((a) => a.error))
  process.exitCode = 1;
if (flag === '--cost') {
  // Agent and judge together: both are spent on the same provider account.
  console.log(summary.usd === null ? 'unknown' : (summary.usd + summary.judge_usd).toFixed(4));
  process.exit(0);
}
if (flag === '--json') {
  console.log(JSON.stringify(summary, null, 2));
  process.exit(0);
}
console.log(
  JSON.stringify(
    {
      job: summary.job,
      agent: summary.agent,
      usd: summary.usd,
      judge_usd: summary.judge_usd,
      tokens: summary.tokens,
      exception: summary.exception,
      stop: last.agent?.stopped_by,
      error: last.agent?.error || summary.exception_message || last.grading_error,
      tools: calls.map((c) => c.tool),
      reward: summary.final,
      chat: summary.chat.filter((m) => m.role === 'assistant'),
      sent: last.outcome?.read?.sent,
      judge: last.outcome?.judge ? { called: last.outcome.judge.called, ...last.judge, verdict: last.outcome.judge.verdict } : null,
    },
    null,
    2
  )
);
