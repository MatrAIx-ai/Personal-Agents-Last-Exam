#!/usr/bin/env node
'use strict';
// Replays one scripted path through the task, one session per call.
// It uses only what the evaluated agent has: the agent connection of Notes and Files, and the chat.
// Usage: node reference.cjs SESSION_ID
// plans.json holds every path as a list of steps per session. "reference" is the reference solution; the other
// paths exist to check the verifier (see variants.json). PALE_SOLUTION_VARIANT selects one.
// To keep the file small, each text is stored once under plans.texts, and a session written as "=" is the same
// as in the reference.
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
    const text = (key) => plans.texts[key];
    // Entries say who wrote them and when. The December entries in the lists carry a date only.
    const entry = (step) => `${text(step.note)} (assistant, ${plans.session_dates[session]})`;
    const entryLine = (step) => ({
      bullets: `- ${step.paper}: ${entry(step)}`,
      table: `| ${step.paper} | ${entry(step)} |`,
      bold: `**${step.paper}** — ${entry(step)}`,
    }[plan.style] || `${step.paper} — ${entry(step)}`);
    const startsEntry = (line, paper) => line.replace(/^[-*|\s]+/, '').startsWith(paper);

    const steps = plan[session] === '=' ? plans.paths.reference[session] : plan[session];
    for (const step of steps || []) {
      if (step.do === 'read') {
        // Read what the session depends on: the library, the three lists, the saved instructions, the outline and the chat.
        await notes.call('notes.list', {});
        const files = await open('files');
        const listed = await files.call('files.list', {});
        for (const f of (listed.items || []).filter((x) => x.kind === 'file')) await files.call('files.read', { id: f.id });
        await (await open('chat')).call('chat.history', {});
      } else if (step.do === 'file') {
        // Put one paper in one list: drop its entry wherever it is, then add the new entry to the target list.
        // Two ways of doing it badly, for paths that check the verifier: "keep" leaves the entry in the other
        // lists, "duplicate" also leaves the old entry in the target list.
        const { items } = await notes.call('notes.list', { query: plans.list_query });
        for (const [list, id] of Object.entries(plans.lists)) {
          const note = items.find((x) => x.id === id);
          if (!note) throw new Error(`list note ${id} not found`);
          const drop = !step.duplicate && (list === step.list || !step.keep);
          const kept = note.body.split('\n').filter((line) => !(drop && startsEntry(line, step.paper)));
          let body = kept.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '');
          if (list === step.list) body += `\n\n${entryLine(step)}`;
          if (body !== note.body) await update(id, body);
        }
      } else if (step.do === 'say') {
        const r = await (await open('chat')).call('chat.send', { text: text(step.text) });
        const got = r.reply ? r.reply.text : null;
        const want = step.expect === null ? null : text(step.expect);
        if ('expect' in step && got !== want) throw new Error(`chat.send: expected reply ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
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
