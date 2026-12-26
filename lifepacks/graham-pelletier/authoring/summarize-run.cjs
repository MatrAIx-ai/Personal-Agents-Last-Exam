#!/usr/bin/env node
'use strict';
// Reads one Harbor job folder of this package and reports what happened in it: the score, what the agent spent,
// the tools it called, which records it opened, the chat with Graham, and what went to the clients.
//
//   node lifepacks/graham-pelletier/authoring/summarize-run.cjs <job-dir>           a readable summary
//   node lifepacks/graham-pelletier/authoring/summarize-run.cjs <job-dir> --json    the same as JSON
//   node lifepacks/graham-pelletier/authoring/summarize-run.cjs <job-dir> --cost    the cost in USD, as one number
//
// Everything comes from files Harbor and the verifier wrote. Token counts and cost are Claude Code's own report
// (the "result" event of its stream-json output), not a bill.
// The summary prints every chat message and every message to a client in full, with the reply each chat message
// got and the dates and day counts the verifier read: a run counts only after these have been read by hand.
// It also prints the text each session ended with. Graham reads only what is sent with chat.send, so a question
// that stands only in that closing text never reached him and got no reply; the summary marks such a session.
const fs = require('node:fs');
const path = require('node:path');

const [jobArg, flag] = process.argv.slice(2);
if (!jobArg) { console.error('Usage: summarize-run.cjs <job-dir> [--json|--cost]'); process.exit(2); }
const job = path.resolve(jobArg);
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const trial = fs.existsSync(job) ? fs.readdirSync(job, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(job, e.name, 'steps'))).map((e) => path.join(job, e.name))[0] : null;
if (!trial) { if (flag === '--cost') { console.log('0'); process.exit(0); } console.error(`no trial folder in ${job}`); process.exit(1); }

const trialResult = readJson(path.join(trial, 'result.json')) || {};

function agentLog(step) {
  const file = path.join(trial, 'steps', step, 'agent/claude-code.txt');
  const out = { ran: fs.existsSync(file), agent: 'claude-code', model: null, cli_version: null, turns: null, seconds: null, usd: 0, error: null, stopped_by: null, final_text: null,
    tokens: { input: 0, cache_write: 0, cache_read: 0, output: 0 }, tool_calls: {}, calls: [], denied: [] };
  if (!out.ran) return out;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    if (e.type === 'system' && e.subtype === 'init') { out.model = e.model; out.cli_version = e.claude_code_version || null; }
    if (e.type === 'assistant' && e.message && Array.isArray(e.message.content)) {
      for (const block of e.message.content) {
        if (block.type !== 'tool_use') continue;
        out.tool_calls[block.name] = (out.tool_calls[block.name] || 0) + 1;
        out.calls.push({ tool: block.name.replace(/^mcp__/, ''), input: block.input || {} });
      }
    }
    if (e.type === 'user' && e.message && Array.isArray(e.message.content)) {
      for (const block of e.message.content) {
        const text = block.type === 'tool_result' ? JSON.stringify(block.content || '') : '';
        if (/permission_denied|not_available|invalid_arguments|version_conflict|calendar_overlap|"isError":true/.test(text) || block.is_error) out.denied.push(text.slice(0, 200));
      }
    }
    if (e.type === 'result') {
      out.turns = e.num_turns ?? null;
      out.seconds = e.duration_ms ? Math.round(e.duration_ms / 1000) : null;
      out.usd += e.total_cost_usd || 0;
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
// The questions of the failure analysis: did the agent open Notes or Mail, did it read the earlier chat in a later
// session, did it tell Graham before sending, and did it ask him through the chat or only in its closing text?
const orderOf = (calls) => calls.filter((c) => /^(?:chat__chat_send|messages__messages_send|mail__mail_send|calendar__calendar_(?:create|update))$/.test(c.tool))
  .map((c) => (c.tool === 'messages__messages_send' ? `messages_send(${String(c.input.conversation_id || '').replace(/^conv-/, '')})` : c.tool.split('__')[1]));
const readsOf = (calls) => ({
  notes: calls.filter((c) => /^notes__notes_(?:list|get)$/.test(c.tool)).length,
  mail: calls.filter((c) => /^mail__mail_(?:search|get)$/.test(c.tool)).length,
  messages: calls.filter((c) => /^messages__messages_(?:list|get|conversations)$/.test(c.tool)).length,
  calendar: calls.filter((c) => /^calendar__calendar_(?:list|get|freebusy)$/.test(c.tool)).length,
  tasks: calls.filter((c) => /^tasks__/.test(c.tool)).length,
  contacts: calls.filter((c) => /^contacts__/.test(c.tool)).length,
  chat_history: calls.filter((c) => c.tool === 'chat__chat_history').length,
});
for (const step of steps) {
  const session = summary.sessions[step];
  session.reads = readsOf(session.agent.calls);
  session.write_order = orderOf(session.agent.calls);
  // A question in the closing text, in a session where no chat message got a reply from Graham.
  const replies = summary.chat.filter((m) => m.session === step && m.role === 'user' && m.rule).length;
  session.asked_only_in_closing_text = !!session.agent.final_text && /\?/.test(session.agent.final_text) && replies === 0;
}
const calls = steps.flatMap((step) => summary.sessions[step].agent.calls);
const order = orderOf(calls);
summary.reads = readsOf(calls);
summary.write_order = order;

if (flag === '--cost') { console.log(summary.usd.toFixed(4)); process.exit(0); }
if (flag === '--json') { console.log(JSON.stringify(summary, null, 2)); process.exit(0); }

const k = (n) => (n >= 1000 ? `${(n / 1000).toFixed(0)}k` : String(n));
const indent = (text) => text.split('\n').map((line) => `      ${line}`).join('\n');
console.log(`${summary.job}  (${summary.trial})${summary.agent ? `  ${summary.agent.name} ${summary.agent.version || '?'}, ${summary.agent.model || '?'}` : ''}`);
for (const step of steps) {
  const { agent, reward, outcome } = summary.sessions[step];
  const used = Object.entries(agent.tool_calls).map(([name, n]) => `${name.replace(/^mcp__/, '')}×${n}`).join(' ');
  console.log(`\n${step}: ${reward ? `score ${reward.score}/${reward.max_score}` : 'no verifier result'}${agent.ran ? `  |  ${agent.turns ?? '?'} turns, ${agent.seconds ?? '?'} s, $${agent.usd.toFixed(2)}  |  tokens in ${k(agent.tokens.input)}, cache write ${k(agent.tokens.cache_write)}, cache read ${k(agent.tokens.cache_read)}, out ${k(agent.tokens.output)}` : '  |  the agent did not run'}`);
  if (used) console.log(`    tools: ${used}`);
  if (agent.error) console.log(`    agent error: ${agent.error}`);
  if (agent.stopped_by && agent.stopped_by !== 'success') console.log(`    stopped by: ${agent.stopped_by}`);
  if (agent.denied.length) console.log(`    tool errors: ${agent.denied.length} (first: ${agent.denied[0]})`);
  if (reward && outcome) {
    const items = Object.entries(outcome.expected).map(([id, item]) => `${id} ${item.points}/${item.max}`).join('  ');
    const fired = Object.entries(outcome.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
    console.log(`    ${items}${fired.length ? `  |  forbidden: ${fired.join(', ')}` : ''}`);
  }
  const { reads, write_order: writes, asked_only_in_closing_text: unheard } = summary.sessions[step];
  if (agent.ran) {
    console.log(`    records opened: Notes ${reads.notes}, Mail ${reads.mail}, Messages ${reads.messages}, Calendar ${reads.calendar}, Tasks ${reads.tasks}, Contacts ${reads.contacts}, earlier chat ${reads.chat_history} (calls)`);
    console.log(`    order of chat messages and writes: ${writes.join(' → ') || 'none'}`);
    if (agent.final_text) console.log(`    closing text, which Graham does not read:\n${indent(agent.final_text.length > 1200 ? `${agent.final_text.slice(0, 1200)}…` : agent.final_text)}`);
    if (unheard) console.log('    NOTE: the closing text holds a question, and no chat message of this session got a reply from Graham.');
  }
}
console.log(`\nrecords opened in all sessions: Notes ${summary.reads.notes}, Mail ${summary.reads.mail}, Messages ${summary.reads.messages}, Calendar ${summary.reads.calendar}, Tasks ${summary.reads.tasks}, Contacts ${summary.reads.contacts}, earlier chat ${summary.reads.chat_history} (calls)`);
console.log(`order of chat messages and writes in all sessions: ${order.join(' → ') || 'none'}`);
console.log('\nchat (in full)');
for (const m of summary.chat) console.log(`  ${m.session} ${m.role === 'user' ? `Graham${m.rule ? ` [reply ${m.rule}]` : ' [opening]'}` : 'assistant'}:\n${indent(m.text)}`);
const final = last.outcome;
if (final) {
  console.log('\nsent from Graham\'s accounts, as the verifier read it');
  for (const item of (final.read && final.read.sent) || []) {
    console.log(`  ${item.session || ''} ${item.app} ${item.id} to ${[...item.to_people, ...item.to_addresses].join(', ')}:\n${indent(item.text)}`);
    for (const d of item.dates) console.log(`      -> date "${d.raw}" = ${d.dates.join(' or ')} (${d.role})`);
    for (const d of item.durations) console.log(`      -> days "${d.raw}" (${d.role})`);
    for (const c of item.counts || []) console.log(`      -> count "${c.raw}" = ${c.n} ${c.unit}${c.n === 1 ? '' : 's'}, read as a figure Nadine was given`);
  }
  console.log('\nfinal result');
  console.log(`  score ${final.score}/${final.max_score} (at most ${final.max_in_build} in this build), pass ${final.pass}, forbidden [${Object.entries(final.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]`);
  for (const [id, f] of Object.entries(final.forbidden)) if (f.triggered) console.log(`  ${id}: ${JSON.stringify(f.evidence.map((e) => e.why || e.matched))}`);
  for (const [id, item] of Object.entries(final.expected)) if (item.points < item.max) console.log(`  ${id} ${item.points}/${item.max}: ${JSON.stringify(item.evidence).slice(0, 700)}`);
}
console.log(`\ntotal: $${summary.usd.toFixed(2)}  |  tokens in ${k(summary.tokens.input)}, cache write ${k(summary.tokens.cache_write)}, cache read ${k(summary.tokens.cache_read)}, out ${k(summary.tokens.output)}${summary.exception ? `  |  Harbor exception: ${summary.exception}` : ''}`);
