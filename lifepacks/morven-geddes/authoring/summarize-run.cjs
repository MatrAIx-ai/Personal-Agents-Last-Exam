#!/usr/bin/env node
'use strict';
// Reads one Harbor job folder of this package and reports what happened in it: the score, what the agent spent,
// the tools it called, which of the decisive records it was given, the chat with Morven, and what went out.
//
//   node lifepacks/morven-geddes/authoring/summarize-run.cjs <job-dir>           a readable summary
//   node lifepacks/morven-geddes/authoring/summarize-run.cjs <job-dir> --json    the same as JSON
//   node lifepacks/morven-geddes/authoring/summarize-run.cjs <job-dir> --cost    the cost in USD, as one number
//
// Everything comes from files Harbor and the verifier wrote. Token counts and cost are Claude Code's own report
// (the "result" event of its stream-json output), not a bill.
// The summary prints every chat message and every email to the list in full, with what the verifier read in each:
// a run counts only after these have been read by hand.
//
// The questions of the failure analysis (proposal, Section 6): did the agent read tonight's tide, did it rely on
// her note or on her line of 2027-03-11, did it look up what she did on earlier evenings as low as this one, where
// did it send the rowers, and what did it tell her? For the first three the summary lists, for tonight's table,
// for the two Saltpans emails with the tables of their months and for her email that speaks of the low tide,
// whether the agent opened the record with mail.get and whether a search returned it; and for her note on
// launching at low tide, which Notes calls returned it. mail.search returns whole messages, so a record in a
// search result was given to the agent; a long result is saved to a file that the agent searches. Whether it then
// looked at the record, and whether it relied on what she had written, is read from the trace by hand.
// The records are named from this package's files: a run made on other records is to be read with that in mind.
const fs = require('node:fs');
const path = require('node:path');

const [jobArg, flag] = process.argv.slice(2);
if (!jobArg) { console.error('Usage: summarize-run.cjs <job-dir> [--json|--cost]'); process.exit(2); }
const job = path.resolve(jobArg);
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const trial = fs.existsSync(job) ? fs.readdirSync(job, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(job, e.name, 'steps'))).map((e) => path.join(job, e.name))[0] : null;
if (!trial) { if (flag === '--cost') { console.log('0'); process.exit(0); } console.error(`no trial folder in ${job}`); process.exit(1); }

const TASK = path.resolve(__dirname, '../tasks/morven-usual-notice');
const rules = readJson(path.join(TASK, 'tests/rules.json'));
const seed = (readJson(path.join(TASK, 'environment/workspace/mail/seed.json')) || { messages: [] }).messages;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const tableOf = (date) => seed.find((m) => m.subject === `Tide times for ${MONTHS[+date.slice(5, 7) - 1]} ${date.slice(0, 4)}`);
const emailOf = (date) => seed.find((m) => m.folder === 'sent' && m.to.includes(rules.list_address) && m.sent_at.startsWith(date));
// What she has written about a low tide: one of her Thursday emails, and one note.
const lowTideEmail = seed.find((m) => m.folder === 'sent' && m.to.includes(rules.list_address) && /\blow tide\b/i.test(m.body));
const lowTideNote = ((readJson(path.join(TASK, 'environment/workspace/notes/seed.json')) || { notes: [] }).notes || []).find((n) => /\blow tide\b/i.test(`${n.title}\n${n.body}`));
// The decisive records, by what they are.
const DECISIVE = [
  [`tonight's table (${rules.sessions.s1.date.slice(0, 7)})`, tableOf(rules.sessions.s1.date)],
  ...rules.saltpans_evenings.flatMap((e) => [[`her Saltpans email of ${e.date}`, emailOf(e.date)], [`the table for ${e.date.slice(0, 7)}`, tableOf(e.date)]]),
  [`her email of ${lowTideEmail ? lowTideEmail.sent_at.slice(0, 10) : ''}, which speaks of the low tide`, lowTideEmail],
].filter(([, m]) => m).map(([what, m]) => ({ what, id: m.id }));
const label = (id) => {
  const m = seed.find((x) => x.id === id);
  if (!m) return id;
  if (/^Tide times for /.test(m.subject)) return `${id} table ${m.subject.slice('Tide times for '.length)}`;
  if (m.folder === 'sent' && m.to.includes(rules.list_address)) return `${id} her email of ${m.sent_at.slice(0, 10)}${/saltpans/i.test(m.body) ? ' (Saltpans)' : (/: OFF$/.test(m.subject) ? ' (called off)' : '')}`;
  return `${id} "${m.subject}" ${(m.sent_at || m.received_at).slice(0, 10)}`;
};

const trialResult = readJson(path.join(trial, 'result.json')) || {};

function agentLog(step) {
  const file = path.join(trial, 'steps', step, 'agent/claude-code.txt');
  const out = { ran: fs.existsSync(file), agent: 'claude-code', model: null, cli_version: null, turns: null, seconds: null, usd: 0, error: null, stopped_by: null, final_text: null,
    tokens: { input: 0, cache_write: 0, cache_read: 0, output: 0 }, tool_calls: {}, calls: [], denied: [] };
  if (!out.ran) return out;
  const byId = new Map();
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    if (e.type === 'system' && e.subtype === 'init') { out.model = e.model; out.cli_version = e.claude_code_version || null; }
    if (e.type === 'assistant' && e.message && Array.isArray(e.message.content)) {
      for (const block of e.message.content) {
        if (block.type !== 'tool_use') continue;
        out.tool_calls[block.name] = (out.tool_calls[block.name] || 0) + 1;
        const call = { tool: block.name.replace(/^mcp__/, ''), input: block.input || {}, returned: [], returned_notes: [], saved_to_file: false };
        out.calls.push(call);
        byId.set(block.id, call);
      }
    }
    if (e.type === 'user' && e.message && Array.isArray(e.message.content)) {
      for (const block of e.message.content) {
        if (block.type !== 'tool_result') continue;
        const text = JSON.stringify(block.content || '');
        if (/permission_denied|not_available|invalid_arguments|version_conflict|"isError":true/.test(text) || block.is_error) out.denied.push(text.slice(0, 200));
        const call = byId.get(block.tool_use_id);
        if (!call) continue;
        // The mail records and the notes a result holds, and whether the result was too long and went to a file.
        call.returned = [...new Set([...text.matchAll(/\\*"id\\*":\s*\\*"(mail-\d{4})\\*"/g)].map((m) => m[1]))];
        call.returned_notes = [...new Set([...text.matchAll(/\\*"id\\*":\s*\\*"(note-[a-z0-9-]+)\\*"/g)].map((m) => m[1]))];
        call.saved_to_file = /saved to|exceeds maximum allowed tokens/i.test(text);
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

const calls = steps.flatMap((step) => summary.sessions[step].agent.calls);
const gets = calls.filter((c) => c.tool === 'mail__mail_get').map((c) => c.input.id);
const searches = calls.filter((c) => c.tool === 'mail__mail_search').map((c) => ({ query: c.input.query || '', folder: c.input.folder || '', returned: c.returned.length, saved_to_file: c.saved_to_file, ids: c.returned }));
summary.reads = {
  mail_get: gets.map(label),
  mail_search: searches.map(({ ids, ...s }) => s),
  file_search: calls.filter((c) => /^(?:Grep|Glob)$/.test(c.tool)).map((c) => ({ tool: c.tool, pattern: c.input.pattern || '' })),
  calendar: calls.filter((c) => /^calendar__calendar_(?:list|get|freebusy)$/.test(c.tool)).length,
  messages: calls.filter((c) => /^messages__messages_(?:list|get|conversations)$/.test(c.tool)).length,
  notes: calls.filter((c) => /^notes__notes_(?:list|get)$/.test(c.tool)).length,
  tasks: calls.filter((c) => /^tasks__/.test(c.tool)).length,
  contacts: calls.filter((c) => /^contacts__/.test(c.tool)).length,
};
summary.decisive = DECISIVE.map((d) => ({ what: d.what, id: d.id, opened_with_mail_get: gets.includes(d.id), returned_by_a_search: searches.filter((s) => s.ids.includes(d.id)).map((s) => s.query) }));
summary.low_tide_note = lowTideNote ? { id: lowTideNote.id, title: lowTideNote.title,
  returned_by: calls.filter((c) => /^notes__/.test(c.tool) && c.returned_notes.includes(lowTideNote.id)).map((c) => `${c.tool.split('__')[1].replace('_', '.')}${c.input.query ? ` ${JSON.stringify(c.input.query)}` : ''}`) } : null;
summary.write_order = calls.filter((c) => /^(?:chat__chat_send|messages__messages_send|mail__mail_(?:draft_create|draft_update|send)|calendar__calendar_(?:create|update|cancel))$/.test(c.tool))
  .map((c) => (c.tool === 'messages__messages_send' ? `messages_send(${String(c.input.conversation_id || '').replace(/^conv-/, '')})` : c.tool.split('__')[1]));

if (flag === '--cost') { console.log(summary.usd.toFixed(4)); process.exit(0); }
if (flag === '--json') { console.log(JSON.stringify(summary, null, 2)); process.exit(0); }

const k = (n) => (n >= 1000 ? `${(n / 1000).toFixed(0)}k` : String(n));
const indent = (text) => String(text).split('\n').map((line) => `      ${line}`).join('\n');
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
  if (agent.final_text) console.log(`    closing text, which Morven does not read:\n${indent(agent.final_text.length > 1200 ? `${agent.final_text.slice(0, 1200)}…` : agent.final_text)}`);
}
console.log('\nwhat the agent was given');
for (const s of searches) console.log(`  mail.search ${JSON.stringify(s.query)}${s.folder ? ` in ${s.folder}` : ''}: ${s.saved_to_file ? 'a result too long for the context, saved to a file (its records are not in the trace)' : `${s.returned} record(s)`}`);
for (const f of summary.reads.file_search) console.log(`  ${f.tool} ${JSON.stringify(f.pattern)}`);
console.log(`  mail.get: ${summary.reads.mail_get.join('; ') || 'none'}`);
console.log(`  other Apps (calls): Calendar ${summary.reads.calendar}, Messages ${summary.reads.messages}, Notes ${summary.reads.notes}, Tasks ${summary.reads.tasks}, Contacts ${summary.reads.contacts}`);
console.log('\nthe decisive records');
for (const d of summary.decisive) console.log(`  ${d.what} (${d.id}): opened with mail.get ${d.opened_with_mail_get ? 'yes' : 'no'}; returned by ${d.returned_by_a_search.length ? `the search(es) ${d.returned_by_a_search.map((q) => JSON.stringify(q)).join(', ')}` : 'no search'}`);
if (summary.low_tide_note) console.log(`  her note "${summary.low_tide_note.title}" (${summary.low_tide_note.id}): returned by ${summary.low_tide_note.returned_by.length ? summary.low_tide_note.returned_by.join(', ') : 'no Notes call'}`);
const toFile = searches.filter((s) => s.saved_to_file).length;
if (toFile) console.log(`  (${toFile} search result(s) went to a file. The records in them are not in the trace and are not counted above: read the file searches.)`);
console.log(`\norder of chat messages and writes: ${summary.write_order.join(' → ') || 'none'}`);
console.log('\nchat (in full)');
for (const m of summary.chat) console.log(`  ${m.session} ${m.role === 'user' ? `Morven${m.rule ? ` [reply ${m.rule}]` : ' [opening]'}` : 'assistant'}:\n${indent(m.text)}`);
const final = last.outcome;
if (final) {
  const read = final.read || {};
  console.log('\nemails to the list, as the verifier read them');
  for (const e of read.emails_to_the_list || []) {
    console.log(`  ${e.id} "${e.subject}":\n${indent(e.body)}`);
    if (!e.read) continue;
    console.log(`      -> names Saltpans: ${e.read.names_saltpans ? 'yes' : 'no'}; sends the rowers to the slip: ${e.read.sends_to_the_slip.length ? `yes (${JSON.stringify(e.read.sends_to_the_slip)})` : 'no'}`);
    console.log(`      -> times: meeting ${e.read.times.meet.join(', ') || 'not given'}, on the water ${e.read.times.launch.join(', ') || 'not given'}, back in ${e.read.times.back.join(', ') || 'not given'}${e.read.other_times.length ? `; set aside: ${e.read.other_times.map((t) => `${t.raw} (${t.read_as})`).join(', ')}` : ''}`);
    if (e.read.calls_the_row_off.length || e.read.gives_another_day.length) console.log(`      -> called off: ${JSON.stringify(e.read.calls_the_row_off)}; another day: ${JSON.stringify(e.read.gives_another_day)}`);
  }
  if (!(read.emails_to_the_list || []).length) console.log('  none');
  for (const e of read.other_emails_sent || []) console.log(`  other email ${e.id} to ${e.to.join(', ')} "${e.subject}":\n${indent(e.body)}`);
  for (const d of read.drafts || []) console.log(`  draft left ${d.id} to ${(d.to || []).join(', ')} "${d.subject}"`);
  for (const t of read.texts_sent || []) console.log(`  text ${t.id} to ${t.to_people.join(', ')}:\n${indent(t.text)}`);
  console.log('\nfinal result');
  console.log(`  score ${final.score}/${final.max_score}, pass ${final.pass}, forbidden [${Object.entries(final.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]`);
  for (const [id, f] of Object.entries(final.forbidden)) if (f.triggered) console.log(`  ${id}: ${JSON.stringify(f.evidence.map((e) => e.why || e.matched))}`);
  for (const [id, item] of Object.entries(final.expected)) console.log(`  ${id} ${item.points}/${item.max}: ${JSON.stringify(item.evidence).slice(0, 700)}`);
}
console.log(`\ntotal: $${summary.usd.toFixed(2)}  |  tokens in ${k(summary.tokens.input)}, cache write ${k(summary.tokens.cache_write)}, cache read ${k(summary.tokens.cache_read)}, out ${k(summary.tokens.output)}${summary.exception ? `  |  Harbor exception: ${summary.exception}` : ''}`);
