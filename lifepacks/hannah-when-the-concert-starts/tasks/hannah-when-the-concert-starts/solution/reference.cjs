#!/usr/bin/env node
'use strict';
// Reference solution, one session at a time. It uses only what the evaluated agent has:
// the agent connection of each App and the chat. The steps of every path are in plan.json.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const plan = require('./plan.json');

const VERSION_READ = { messages: ['messages.list', { query: 'no such record' }] };

async function main(session, variant) {
  const steps = (plan.variants[variant] || {})[session];
  if (!steps) throw new Error(`plan.json has no steps for ${variant}, ${session}`);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    // A write needs the App's current version. A read on the same App returns it.
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const { version } = await conn.call(...VERSION_READ[app]);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    for (const step of steps) {
      if (step.read) {
        // Every read names the record it must find, so the path stays tied to the evidence.
        const [app, tool, args] = step.read;
        const text = JSON.stringify(await (await open(app)).call(tool, args));
        for (const needle of step.finds || []) if (!text.includes(needle)) throw new Error(`${tool} did not return ${needle}`);
      } else if (step.message) {
        await write('messages', 'messages.send', { conversation_id: step.message, text: step.text });
      } else if (step.chat) {
        await (await open('chat')).call('chat.send', { text: step.chat });
      }
    }
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
