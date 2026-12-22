#!/usr/bin/env node
'use strict';
// Lists every App call the agent made in one saved run: the tool, the record it was aimed at and,
// for a change, the receipt the App kept. It reads the state snapshot that the verifier scores,
// so what it shows went through the Apps' public tools and nowhere else.
//
// Usage: node lifepacks/leave-job-with-what-is-hers/authoring/app-use.cjs STATE.json [--write OUT.md] [--label TEXT]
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
const rules = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'tasks', 'leave-job-with-what-is-hers', 'tests', 'rules.json'), 'utf8'));
const sessions = Object.entries(rules.sessions).map(([id, s]) => ({ id, at: Date.parse(s.at) }));
const sessionOf = (iso) => { let id = sessions[0].id; for (const s of sessions) if (Date.parse(iso) >= s.at) id = s.id; return id; };
const cell = (v) => String(v === undefined || v === null ? '' : v).replace(/\|/g, '\\|').replace(/\n/g, ' / ');

// The list each App keeps its records in, and one line that says what a record holds.
const LIST = { mail: 'messages', calendar: 'events', messages: 'messages', files: 'files' };
const conversations = Object.fromEntries(((state.apps.messages || { data: {} }).data.conversations || []).map((c) => [c.id, c.title]));
const tree = new Map(((state.apps.files || { data: {} }).data.files || []).map((f) => [f.id, f]));
const place = (f) => (f.parent_id && tree.has(f.parent_id) ? `${place(tree.get(f.parent_id))}/${f.name}` : f.name);
const holds = {
  messages: (r) => `to ${conversations[r.conversation_id] || r.conversation_id}: "${r.text}"`,
  calendar: (r) => `"${r.title}", ${r.start.slice(0, 16).replace('T', ' ')} to ${r.end.slice(11, 16)}, ${r.location || 'no place'}, status ${r.status}`,
  mail: (r) => `${r.folder}, to ${(r.to || []).join(', ')}: "${r.subject}"`,
  files: (r) => `${r.kind === 'folder' ? 'folder ' : ''}${place(r)}${r.trashed ? ', in the trash' : ''}`,
};
// Inkwell keeps envelopes and permissions; each is found by its own id.
function inkwellRecord(data, id) {
  const envelope = (data.envelopes || []).find((e) => e.envelope_id === id || (e.signatures || []).some((x) => x.signature_id === id));
  if (envelope) return `"${envelope.title}", status ${envelope.status}${(envelope.signatures || []).length ? `, signed ${envelope.signatures.map((x) => `${x.signed_at} by the ${x.signed_by}`).join(' and ')}` : ''}`;
  const permission = (data.permissions || []).find((p) => p.permission_id === id);
  return permission ? `permission, ${permission.status}` : null;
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
  const record = app === 'inkwell' ? inkwellRecord(state.apps[app].data, id || r.input.envelope_id) : (state.apps[app].data[LIST[app]] || []).find((x) => x.id === id);
  const receipt = state.apps[app].receipts[`request:${r.input.request_id}`];
  if (!receipt) missing += 1;
  const version = (v) => `${v.epoch}.${v.revision}`;
  say(`| ${sessionOf(r.virtual_time)} | ${r.virtual_time} | ${app} | \`${r.tool}\` | \`${cell(id)}\` | ${cell(record ? (app === 'inkwell' ? record : holds[app](record)) : 'not in the final state')} | \`${cell(r.input.request_id)}\` | ${receipt ? `${receipt.result.status}, \`${cell(receipt.result.id)}\`` : 'none'} | ${version(r.before)} to ${version(r.after)} |`);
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
for (const m of state.chat.messages) say(`| ${m.session} | ${m.at} | ${m.role === 'user' ? 'Aaliyah' : 'the agent'} | ${cell(m.text)} |`);
say('');

const text = out.join('\n');
if (flag('--write')) { fs.mkdirSync(path.dirname(flag('--write')), { recursive: true }); fs.writeFileSync(flag('--write'), text); console.log(`wrote ${flag('--write')}`); } else console.log(text);
