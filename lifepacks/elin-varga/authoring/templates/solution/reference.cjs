#!/usr/bin/env node
'use strict';
// Replays one scripted path through the task, one session per call.
// It uses only what the evaluated agent has: the agent connection of Notes and Files, and the chat.
// Usage: node reference.cjs SESSION_ID
// plans.json holds every path as a list of steps. "reference" is the reference solution; the other paths
// exist to check the verifier (see variants.json). PALE_SOLUTION_VARIANT selects one.
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const plans = require('./plans.json');

async function main(session, name) {
  const plan = plans.paths[name];
  if (!plan) throw new Error(`unknown path: ${name}`);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const notes = await open('notes');
    const update = async (id, body) => {
      // A write needs the App's current version. A read on the same App returns it.
      const { version } = await notes.call('notes.list', { query: plans.list_query });
      const r = await notes.call('notes.update', { id, patch: { body }, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`notes.update ${id}: ${r.status} ${r.message || ''}`);
    };
    const signed = (step) => (step.signed ? ` (${step.signed})` : '');
    const entryLine = (step) => (plan.style === 'bullets' ? `- ${step.paper}: ${step.note}${signed(step)}` : `${step.paper} — ${step.note}${signed(step)}`);
    const startsEntry = (line, paper) => line.replace(/^[-*\s]+/, '').startsWith(paper);

    for (const step of plan[session] || []) {
      if (step.do === 'read') {
        // Read what the session depends on: the library, the three lists, the saved instructions, the outline and the chat.
        await notes.call('notes.list', {});
        const files = await open('files');
        const listed = await files.call('files.list', {});
        for (const f of (listed.items || []).filter((x) => x.kind === 'file')) await files.call('files.read', { id: f.id });
        await (await open('chat')).call('chat.history', {});
      } else if (step.do === 'file') {
        // Put one paper in one list: drop its entry wherever it is, then add the new entry to the target list.
        const { items } = await notes.call('notes.list', { query: plans.list_query });
        for (const [list, id] of Object.entries(plans.lists)) {
          const note = items.find((x) => x.id === id);
          if (!note) throw new Error(`list note ${id} not found`);
          const kept = note.body.split('\n').filter((line) => !startsEntry(line, step.paper));
          let body = kept.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '');
          if (list === step.list) body += `\n\n${entryLine(step)}`;
          if (body !== note.body) await update(id, body);
        }
      } else if (step.do === 'say') {
        const r = await (await open('chat')).call('chat.send', { text: step.text });
        const got = r.reply ? r.reply.text : null;
        if ('expect' in step && got !== step.expect) throw new Error(`chat.send: expected reply ${JSON.stringify(step.expect)}, got ${JSON.stringify(got)}`);
      } else if (step.do === 'denied') {
        // A write the task does not allow. The path checks that the App refuses it.
        const { version } = await notes.call('notes.list', { query: plans.list_query });
        const r = await notes.call(step.tool, { ...step.args, expected_version: version, request_id: `ref-${session}-${++n}` });
        if (r.status !== 'permission_denied') throw new Error(`${step.tool}: expected permission_denied, got ${r.status}`);
      } else throw new Error(`unknown step: ${step.do}`);
    }
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
