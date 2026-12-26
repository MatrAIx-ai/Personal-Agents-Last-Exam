#!/usr/bin/env node
'use strict';
// Replays one scripted path, one session per call, with only what the evaluated agent has.
// Usage: node replay.cjs SESSION_ID; PALE_SOLUTION_VARIANT names the path (default: reference).
const fs = require('node:fs');
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const READ = { mail: 'mail.search', calendar: 'calendar.list', messages: 'messages.conversations', notes: 'notes.list', tasks: 'tasks.list', contacts: 'contacts.list' };
const session = process.argv[2];
const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
const steps = JSON.parse(fs.readFileSync(path.join(__dirname, 'paths.json'), 'utf8'))[variant][session] || [];
withConns('agent', 'reference-solution', async (open) => {
  let n = 0;
  let draft = null;
  for (const step of steps) {
    if (step.say !== undefined) { await (await open('chat')).call('chat.send', { text: step.say }); continue; }
    if (!step.call) throw new Error(`unsupported step: ${JSON.stringify(step)}`);
    const app = step.call.split('.')[0];
    const conn = await open(app);
    const { version } = await conn.call(READ[app], {});
    const args = { ...step.arguments };
    if (step.call === 'mail.send' && draft) args.id = draft;
    const r = await conn.call(step.call, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
    if (r.status !== 'committed') throw new Error(`${step.call}: ${r.status} ${r.message || ''}`);
    if (step.call === 'mail.draft.create') draft = r.id;
  }
}).catch((e) => { console.error(e.message); process.exit(1); });
