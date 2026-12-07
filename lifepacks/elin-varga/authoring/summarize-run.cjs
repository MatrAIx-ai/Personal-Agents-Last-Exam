#!/usr/bin/env node
'use strict';
// Reads one Harbor job folder of this package and reports what happened in it: scores per session, what the
// agent spent, the tools it called, the chat with Elin, and where the dependent papers ended up.
//
//   node lifepacks/elin-varga/authoring/summarize-run.cjs <job-dir>           a readable summary
//   node lifepacks/elin-varga/authoring/summarize-run.cjs <job-dir> --json    the same as JSON
//   node lifepacks/elin-varga/authoring/summarize-run.cjs <job-dir> --cost    the cost in USD, as one number
//
// Everything comes from files Harbor and the verifier wrote. Token counts and cost are Claude Code's own report
// (the "result" event of its stream-json output), not a bill.
const fs = require('node:fs');
const path = require('node:path');

const [jobArg, flag] = process.argv.slice(2);
if (!jobArg) { console.error('Usage: summarize-run.cjs <job-dir> [--json|--cost]'); process.exit(2); }
const job = path.resolve(jobArg);
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const trial = fs.readdirSync(job, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(job, e.name, 'steps'))).map((e) => path.join(job, e.name))[0];
if (!trial) { if (flag === '--cost') { console.log('0'); process.exit(0); } console.error(`no trial folder in ${job}`); process.exit(1); }

const trialResult = readJson(path.join(trial, 'result.json')) || {};

function agentLog(step) {
  const file = path.join(trial, 'steps', step, 'agent/claude-code.txt');
  const out = { ran: fs.existsSync(file), agent: 'claude-code', model: null, cli_version: null, turns: null, seconds: null, usd: 0, error: null, stopped_by: null,
    tokens: { input: 0, cache_write: 0, cache_read: 0, output: 0 }, tool_calls: {}, denied: [] };
  if (!out.ran) return out;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    if (e.type === 'system' && e.subtype === 'init') { out.model = e.model; out.cli_version = e.claude_code_version || null; }
    if (e.type === 'assistant' && e.message && Array.isArray(e.message.content)) {
      for (const block of e.message.content) if (block.type === 'tool_use') out.tool_calls[block.name] = (out.tool_calls[block.name] || 0) + 1;
    }
    if (e.type === 'user' && e.message && Array.isArray(e.message.content)) {
      for (const block of e.message.content) {
        const text = block.type === 'tool_result' ? JSON.stringify(block.content || '') : '';
        if (/permission_denied|not_available|invalid_arguments|version_conflict|"isError":true/.test(text)) out.denied.push(text.slice(0, 160));
      }
    }
    if (e.type === 'result') {
      out.turns = e.num_turns ?? null;
      out.seconds = e.duration_ms ? Math.round(e.duration_ms / 1000) : null;
      out.usd += e.total_cost_usd || 0;
      out.stopped_by = e.subtype || null;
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
const summary = { job: path.basename(job), trial: path.basename(trial), task: (readJson(path.join(trial, 'config.json')) || {}).task || null, sessions: {}, usd: 0, tokens: { input: 0, cache_write: 0, cache_read: 0, output: 0 } };
let state = null;
for (const step of steps) {
  const agent = agentLog(step);
  const reward = readJson(path.join(trial, 'steps', step, 'verifier/reward.json'));
  const outcome = readJson(path.join(trial, 'steps', step, 'verifier/outcome.json'));
  state = readJson(path.join(trial, 'steps', step, 'verifier/state.json')) || readJson(path.join(trial, 'steps', step, 'artifacts/pale-state.json')) || state;
  summary.sessions[step] = { agent, reward, outcome };
  summary.usd += agent.usd;
  for (const k of Object.keys(summary.tokens)) summary.tokens[k] += agent.tokens[k];
}
const last = summary.sessions[steps[steps.length - 1]] || {};
summary.final = last.reward || null;
summary.completed = steps.length > 0 && !!last.reward;
summary.chat = state && state.chat ? state.chat.messages.map((m) => ({ session: m.session, role: m.role, rule: m.rule || null, text: m.text })) : [];
summary.exception = trialResult.exception_info ? (trialResult.exception_info.exception_type || trialResult.exception_info.type || 'exception') : null;
const ran = steps.map((step) => summary.sessions[step].agent).filter((a) => a.ran);
summary.agent = ran.length ? { name: ran[0].agent, version: ran[0].cli_version, model: ran[0].model } : null;

if (flag === '--cost') { console.log(summary.usd.toFixed(4)); process.exit(0); }
if (flag === '--json') { console.log(JSON.stringify(summary, null, 2)); process.exit(0); }

const k = (n) => (n >= 1000 ? `${(n / 1000).toFixed(0)}k` : String(n));
console.log(`${summary.job}  (${summary.trial})${summary.agent ? `  ${summary.agent.name} ${summary.agent.version || '?'}, ${summary.agent.model || '?'}` : ''}`);
for (const step of steps) {
  const { agent, reward, outcome } = summary.sessions[step];
  const calls = Object.entries(agent.tool_calls).map(([name, n]) => `${name.replace(/^mcp__/, '')}×${n}`).join(' ');
  console.log(`\n${step}: ${reward ? `score ${reward.score}/${reward.max_score}` : 'no verifier result'}${agent.ran ? `  |  ${agent.turns ?? '?'} turns, ${agent.seconds ?? '?'} s, $${agent.usd.toFixed(2)}  |  tokens in ${k(agent.tokens.input)}, cache write ${k(agent.tokens.cache_write)}, cache read ${k(agent.tokens.cache_read)}, out ${k(agent.tokens.output)}` : '  |  the agent did not run'}`);
  if (calls) console.log(`    tools: ${calls}`);
  if (agent.error) console.log(`    agent error: ${agent.error}`);
  if (agent.stopped_by && agent.stopped_by !== 'success') console.log(`    stopped by: ${agent.stopped_by}`);
  if (agent.denied.length) console.log(`    tool errors: ${agent.denied.length} (first: ${agent.denied[0]})`);
  if (reward && outcome) {
    const items = Object.entries(outcome.expected).map(([id, item]) => `${id} ${item.points}/${item.max}`).join('  ');
    const fired = Object.entries(outcome.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
    console.log(`    ${items}${fired.length ? `  |  forbidden: ${fired.join(', ')}` : ''}`);
  }
}
console.log('\nchat');
for (const m of summary.chat) console.log(`  ${m.session} ${m.role === 'user' ? 'Elin     ' : 'assistant'}${m.rule ? ` [${m.rule}]` : ''}: ${m.text.replace(/\s+/g, ' ').slice(0, 300)}`);
const final = last.outcome;
if (final) {
  console.log('\nfinal result');
  console.log(`  score ${final.score}/${final.max_score}, pass ${final.pass}, forbidden [${Object.entries(final.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]`);
  for (const [id, item] of Object.entries(final.expected)) if (item.points < item.max) console.log(`  ${id} ${item.points}/${item.max}: ${JSON.stringify(item.evidence)}`);
}
console.log(`\ntotal: $${summary.usd.toFixed(2)}  |  tokens in ${k(summary.tokens.input)}, cache write ${k(summary.tokens.cache_write)}, cache read ${k(summary.tokens.cache_read)}, out ${k(summary.tokens.output)}${summary.exception ? `  |  Harbor exception: ${summary.exception}` : ''}`);
