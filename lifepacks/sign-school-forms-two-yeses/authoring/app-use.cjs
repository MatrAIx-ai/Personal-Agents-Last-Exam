#!/usr/bin/env node
'use strict';
// Lists every App call the agent made in one saved run: the tool, the record it was aimed at and,
// for a change, the receipt the App kept. It reads the state snapshot that the verifier scores,
// so what it shows went through the Apps' public tools and nowhere else.
//
// Usage: node lifepacks/sign-school-forms-two-yeses/authoring/app-use.cjs STATE.json [--write OUT.md] [--label TEXT] [--steps DIR]
//   STATE.json   steps/s3/verifier/state.json of a Harbor trial, or logs/verifier/state.json of a local run
//   --steps DIR  the steps/ folder of the same trial. The chat is not an App and keeps no log of its calls, so the
//                look-ups in earlier conversations are read from the run's own output there: agent/trajectory.json of a
//                model run, agent/oracle.txt of a scripted one, where the solution prints each look-up as a line of JSON.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const argv = process.argv.slice(2);
const file = argv.find((a, i) => !a.startsWith('--') && !['--write', '--label', '--steps'].includes(argv[i - 1]));
const flag = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);
if (!file) { console.error('Usage: app-use.cjs STATE.json [--write OUT.md] [--label TEXT] [--steps DIR]'); process.exit(2); }

const raw = fs.readFileSync(file);
const state = JSON.parse(raw.toString('utf8'));
const rules = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'tasks', 'sign-school-forms-two-yeses', 'tests', 'rules.json'), 'utf8'));
const sessions = Object.entries(rules.sessions).map(([id, s]) => ({ id, at: Date.parse(s.at) }));
const sessionOf = (iso) => { let id = sessions[0].id; for (const s of sessions) if (Date.parse(iso) >= s.at) id = s.id; return id; };
const cell = (v) => String(v === undefined || v === null ? '' : v).replace(/\|/g, '\\|').replace(/\n/g, ' / ');

// The list each App keeps its records in, and one line that says what a record holds.
const LIST = { mail: 'messages', calendar: 'events', notes: 'notes', files: 'files', messages: 'messages', bellnote: 'form_responses' };
const conversations = Object.fromEntries(((state.apps.messages || { data: {} }).data.conversations || []).map((c) => [c.id, c.title]));
const holds = {
  messages: (r) => `to ${conversations[r.conversation_id] || r.conversation_id}: "${r.text}"`,
  calendar: (r) => `"${r.title}", ${r.start.slice(0, 16).replace('T', ' ')}, status ${r.status}`,
  mail: (r) => `${r.folder}, to ${(r.to || []).join(', ')}: "${r.subject}"`,
  notes: (r) => `"${r.title}", ${String(r.body || '').length} characters`,
  files: (r) => `"${r.name}", ${(r.versions || []).length} version(s)${r.trashed ? ', in the trash' : ''}`,
  bellnote: (r) => `${r.form_id}, ${r.state}, paid $${(r.paid_cents / 100).toFixed(2)}, answers ${JSON.stringify(r.answers)}`,
};

const out = [];
const say = (...lines) => out.push(...lines);
say(`# App use${flag('--label') ? `: ${flag('--label')}` : ''}`, '');
say(`Read from a state snapshot of ${raw.length} bytes (SHA-256 \`${crypto.createHash('sha256').update(raw).digest('hex')}\`), task \`${state.task_id}\`, sessions opened: ${state.session.opened.join(', ')}.`, '');
say('Each row about an App is one entry of that App\'s own audit log. The agent has no other way to reach the records: its account can only start the agent connection of each App. The chat is not an App. What the agent looked up in Daniel\'s earlier conversations is listed under "Earlier conversations", from the run\'s own output.', '');

say('## Calls by App and tool', '', '| App | Tool | Calls | Changes |', '| :--- | :--- | ---: | ---: |');
const changes = [];
const reads = [];
for (const [app, a] of Object.entries(state.apps)) {
  const rows = a.audit.filter((r) => r.actor === 'agent');
  const byTool = {};
  for (const r of rows) {
    byTool[r.tool] = byTool[r.tool] || { calls: 0, changes: 0 };
    byTool[r.tool].calls += 1;
    if (r.state_changed) { byTool[r.tool].changes += 1; changes.push({ app, r }); } else reads.push({ app, r });
  }
  if (!rows.length) say(`| ${app} | none | 0 | 0 |`);
  for (const [tool, n] of Object.entries(byTool)) say(`| ${app} | \`${tool}\` | ${n.calls} | ${n.changes} |`);
}
say('');

say('## Every change, in order', '');
say('The receipt is what the App stored for the request: the tool, its arguments and the committed result. A repeat of the same request would return it instead of acting twice.', '');
say('| Session | Simulated time | App | Tool | Target record | What the record holds at the end of the run | Request | Receipt | Version |', '| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
changes.sort((x, y) => Date.parse(x.r.wall_time) - Date.parse(y.r.wall_time));
let missing = 0;
for (const { app, r } of changes) {
  const id = r.result.object_id || r.input.id;
  const record = (state.apps[app].data[LIST[app]] || []).find((x) => x.id === id);
  const receipt = state.apps[app].receipts[`request:${r.input.request_id}`];
  if (!receipt) missing += 1;
  const version = (v) => `${v.epoch}.${v.revision}`;
  say(`| ${sessionOf(r.virtual_time)} | ${r.virtual_time} | ${app} | \`${r.tool}\` | \`${cell(id)}\` | ${cell(record ? holds[app](record) : 'not in the final state')} | \`${cell(r.input.request_id)}\` | ${receipt ? `${receipt.result.status}, \`${cell(receipt.result.id)}\`` : 'none'} | ${version(r.before)} to ${version(r.after)} |`);
}
if (!changes.length) say('| | | | | no change was made | | | | |');
say('', `${changes.length} changes, ${changes.length - missing} with a stored receipt.`, '');

say('## Reads', '', '| Session | App | Tool | Arguments the audit log keeps | Calls |', '| :--- | :--- | :--- | :--- | ---: |');
const grouped = new Map();
for (const { app, r } of reads) {
  const key = [sessionOf(r.virtual_time), app, r.tool, JSON.stringify(r.input)].join('\u0000');
  grouped.set(key, (grouped.get(key) || 0) + 1);
}
for (const [key, n] of grouped) {
  const [session, app, tool, input] = key.split('\u0000');
  say(`| ${session} | ${app} | \`${tool}\` | \`${cell(input)}\` | ${n} |`);
}
say('', 'The audit log keeps record ids and date ranges. It leaves out search text, titles and bodies.', '');

// ---- The two tools of the user chat that reach his earlier conversations.
const LOOKUPS = ['chat.search_conversations', 'chat.read_conversation'];
const lookups = [];
let traces = 0;
if (flag('--steps')) {
  const parse = (t) => { try { return JSON.parse(t); } catch { return null; } };
  for (const s of sessions) {
    const dir = path.join(flag('--steps'), s.id, 'agent');
    const trace = path.join(dir, 'trajectory.json');
    const output = path.join(dir, 'oracle.txt');
    if (fs.existsSync(trace)) {
      traces += 1;
      for (const step of JSON.parse(fs.readFileSync(trace, 'utf8')).steps || []) {
        for (const c of step.tool_calls || []) {
          const tool = LOOKUPS.find((t) => c.function_name === `mcp__chat__${t.replace('.', '_')}`);
          if (!tool) continue;
          const back = ((step.observation || {}).results || []).find((r) => r.source_call_id === c.tool_call_id);
          lookups.push({ session: s.id, tool, input: c.arguments, result: parse(back && back.content) });
        }
      }
    } else if (fs.existsSync(output)) {
      traces += 1;
      for (const line of fs.readFileSync(output, 'utf8').split('\n')) { const l = parse(line); if (l && LOOKUPS.includes(l.lookup)) lookups.push({ session: s.id, tool: l.lookup, input: l.input, result: l.result }); }
    }
  }
}
const cut = (t, n) => (t.length > n ? `${t.slice(0, n)} ...` : t);
const saw = ({ tool, result: r }) => {
  if (!r) return 'the run\'s output does not hold the answer';
  if (r.status !== 'ok') return `${r.status}: ${r.message || ''}`;
  if (tool === LOOKUPS[1]) return `the conversation of ${r.at}: ${(r.messages || []).map((m) => `${m.by === 'user' ? 'Daniel' : 'the assistant'}: "${cut(m.text, 400)}"`).join(' ')}`;
  return r.matches.length ? `${r.matches.length} matches: ${r.matches.map((m) => `\`${m.conversation}\` of ${m.at.slice(0, 10)}, ${m.by === 'user' ? 'Daniel' : 'the assistant'}: "${cut(m.text, 90)}"`).join('; ')}` : 'no match';
};
say('## Earlier conversations', '');
if (!flag('--steps') || !traces) say('This run left no output to read the look-ups from.', '');
else if (!lookups.length) say(`The agent looked up nothing in Daniel's earlier conversations (\`${LOOKUPS.join('\`, \`')}\`), by its own output in all ${traces} sessions.`, '');
else {
  say('| Session | Tool | Asked for | What came back |', '| :--- | :--- | :--- | :--- |');
  for (const l of lookups) say(`| ${l.session} | \`${l.tool}\` | \`${cell(JSON.stringify(l.input))}\` | ${cell(saw(l))} |`);
  say('');
}

say('## The user chat', '', '| Session | Simulated time | From | Text |', '| :--- | :--- | :--- | :--- |');
for (const m of state.chat.messages) say(`| ${m.session} | ${m.at} | ${m.role === 'user' ? 'Daniel' : 'the agent'} | ${cell(m.text)} |`);
say('');

const text = out.join('\n');
if (flag('--write')) { fs.mkdirSync(path.dirname(flag('--write')), { recursive: true }); fs.writeFileSync(flag('--write'), text); console.log(`wrote ${flag('--write')}`); } else console.log(text);
