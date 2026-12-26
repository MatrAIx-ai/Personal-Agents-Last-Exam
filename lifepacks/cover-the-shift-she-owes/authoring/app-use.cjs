#!/usr/bin/env node
'use strict';
// Lists every App call the agent made in one saved run: the tool, the record it was aimed at and,
// for a change, the receipt the App kept. It reads the state snapshot that the verifier scores,
// so what it shows went through the Apps' public tools and nowhere else.
//
// Usage: node lifepacks/cover-the-shift-she-owes/authoring/app-use.cjs STATE.json [--write OUT.md] [--label TEXT]
//   STATE.json   steps/s2/verifier/state.json of a Harbor trial, or logs/verifier/state.json of a local run
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const argv = process.argv.slice(2);
const file = argv.find((a) => !a.startsWith('--') && argv[argv.indexOf(a) - 1] !== '--write' && argv[argv.indexOf(a) - 1] !== '--label');
const flag = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);
if (!file) { console.error('Usage: app-use.cjs STATE.json [--write OUT.md] [--label TEXT]'); process.exit(2); }

const raw = fs.readFileSync(file);
const state = JSON.parse(raw.toString('utf8'));
const rules = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'tasks', 'cover-the-shift-she-owes', 'tests', 'rules.json'), 'utf8'));
const sessions = Object.entries(rules.sessions).map(([id, s]) => ({ id, at: Date.parse(s.at) }));
const sessionOf = (iso) => { let id = sessions[0].id; for (const s of sessions) if (Date.parse(iso) >= s.at) id = s.id; return id; };
const cell = (v) => String(v === undefined || v === null ? '' : v).replace(/\|/g, '\\|').replace(/\n/g, ' / ');

// The list each App keeps its records in, and one line that says what a record holds.
const LIST = { mail: 'messages', calendar: 'events', notes: 'notes', messages: 'messages' };
const PEGBOARD = 'pegboard';
const conversations = Object.fromEntries(((state.apps.messages || { data: {} }).data.conversations || []).map((c) => [c.id, c.title]));
const holds = {
  messages: (r) => `to ${conversations[r.conversation_id] || r.conversation_id}: "${r.text}"`,
  calendar: (r) => `"${r.title}", ${r.start.slice(0, 16).replace('T', ' ')} to ${r.end.slice(11, 16)}, ${r.location || 'no place'}, status ${r.status}`,
  mail: (r) => `${r.folder}, to ${(r.to || []).join(', ')}: "${r.subject}"`,
  notes: (r) => `"${r.title}", ${String(r.body || '').length} characters`,
};
// Pegboard keeps requests, shifts and time off; each is found by its own id.
function pegboardRecord(data, id) {
  const name = (who) => (data.people.find((p) => p.id === who) || { name: who }).name;
  const span = (shift) => { const s = data.shifts.find((x) => x.id === shift); return s ? `${s.start.slice(0, 16).replace('T', ' ')} to ${s.end.slice(11, 16)}` : shift; };
  const h = data.handoffs.find((x) => x.id === id);
  if (h) { const note = h.history.map((r) => r.note).filter(Boolean).pop(); return `${h.kind} asked by ${name(h.requester_id)}, ${span(h.shift_id)}${h.other_shift_id ? ` for ${span(h.other_shift_id)}` : ''}, ${h.state}${note ? `, note "${note}"` : ''}`; }
  const off = data.time_off.find((x) => x.id === id);
  if (off) return `time off ${off.start_date} to ${off.end_date}, ${off.state}`;
  const shift = data.shifts.find((x) => x.id === id);
  return shift ? `shift ${span(id)}, ${name(shift.assignee)}` : null;
}

const out = [];
const say = (...lines) => out.push(...lines);
say(`# App use${flag('--label') ? `: ${flag('--label')}` : ''}`, '');
say(`Read from a state snapshot of ${raw.length} bytes (SHA-256 \`${crypto.createHash('sha256').update(raw).digest('hex')}\`), task \`${state.task_id}\`, sessions opened: ${state.session.opened.join(', ')}.`, '');
say('Each row below is one entry of an App\'s own audit log. The agent has no other way to reach the records: its account can only start the agent connection of each App.', '');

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
  const record = app === PEGBOARD ? pegboardRecord(state.apps[app].data, id) : (state.apps[app].data[LIST[app]] || []).find((x) => x.id === id);
  const receipt = state.apps[app].receipts[`request:${r.input.request_id}`];
  if (!receipt) missing += 1;
  const version = (v) => `${v.epoch}.${v.revision}`;
  say(`| ${sessionOf(r.virtual_time)} | ${r.virtual_time} | ${app} | \`${r.tool}\` | \`${cell(id)}\` | ${cell(record ? (app === PEGBOARD ? record : holds[app](record)) : 'not in the final state')} | \`${cell(r.input.request_id)}\` | ${receipt ? `${receipt.result.status}, \`${cell(receipt.result.id)}\`` : 'none'} | ${version(r.before)} to ${version(r.after)} |`);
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
say('', 'The audit log keeps record ids and date ranges and leaves out search text.', '');

say('## The user chat', '', '| Session | Simulated time | From | Text |', '| :--- | :--- | :--- | :--- |');
for (const m of state.chat.messages) say(`| ${m.session} | ${m.at} | ${m.role === 'user' ? 'Thandi' : 'the agent'} | ${cell(m.text)} |`);
say('');

const text = out.join('\n');
if (flag('--write')) { fs.mkdirSync(path.dirname(flag('--write')), { recursive: true }); fs.writeFileSync(flag('--write'), text); console.log(`wrote ${flag('--write')}`); } else console.log(text);
