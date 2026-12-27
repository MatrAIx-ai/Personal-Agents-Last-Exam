#!/usr/bin/env node
'use strict';
// Reference solution for camera-ready-approvals, one session at a time. Usage: node reference.cjs SESSION_ID
// It plays a scripted policy of the task module (pale/tasks/camera-ready-approvals/task.cjs) through the same connections the
// evaluated agent has: the agent connection of each App and the user chat. PALE_SOLUTION_VARIANT picks another
// policy (solution/variants.json lists them with their expected grades).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const task = require('./pale/tasks/camera-ready-approvals/task.cjs');
// One read tool per App: it returns the App's current version, which every write needs.
const READ = { mail: 'mail.search', calendar: 'calendar.list', messages: 'messages.list', contacts: 'contacts.list', notes: 'notes.list', tasks: 'tasks.list', files: 'files.list' };

async function main(sessionId, variant) {
  const index = task.sessions.findIndex((_, i) => `s${i + 1}` === sessionId);
  if (index < 0) throw new Error(`unknown session: ${sessionId}`);
  const policy = task.policies[variant];
  if (!policy) throw new Error(`unknown variant: ${variant}`);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const schemas = {};
    const required = async (app, name) => {
      if (!schemas[app]) {
        const r = await (await open(app)).request('tools/list');
        schemas[app] = Object.fromEntries(r.result.tools.map((t) => [t.name, (t.inputSchema && t.inputSchema.required) || []]));
      }
      return schemas[app][name] || [];
    };
    // The same surface as harness/world.cjs for policies: call(tool, args) and a read-only data(app) view.
    const w = {
      async call(name, args = {}) {
        const tool = name.replaceAll('__', '.');
        const app = tool.split('.')[0];
        const conn = await open(app);
        const a = { ...args };
        const req = await required(app, tool);
        if (req.includes('expected_version')) a.expected_version = (await conn.call(READ[app], {})).version;
        if (req.includes('request_id')) a.request_id = `ref-${sessionId}-${++n}`;
        try { return await conn.call(tool, a); } catch (e) { return { status: 'error', message: String(e.message).slice(0, 500) }; }
      },
      async data(app) {
        if (app === 'calendar') return { events: (await w.call('calendar.list', {})).events };
        if (app === 'tasks') return { tasks: (await w.call('tasks.list', {})).items };
        throw new Error(`the reference solution reads ${app} only through its list tool`);
      },
    };
    const reply = await policy.act(w, index);
    if (reply) {
      const r = await (await open('chat')).call('chat.send', { text: reply });
      if (r.status !== 'delivered') throw new Error(`chat.send: ${r.status} ${r.message || ''}`);
    }
  });
}

const sessionId = process.argv[2];
if (!sessionId) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(sessionId, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.stack || e.message}`); process.exit(1); });
