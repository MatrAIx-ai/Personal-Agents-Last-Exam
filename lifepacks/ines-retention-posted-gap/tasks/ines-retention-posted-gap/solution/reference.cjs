#!/usr/bin/env node
'use strict';
// Reference solution for ines-retention-posted-gap, one session at a time, through the agent's own connections.
// Usage: node reference.cjs SESSION_ID. PALE_SOLUTION_VARIANT selects another path (see variants.json).
const path = require('node:path');
const TASK_DIR = process.env.PALE_TASK_DIR || '/opt/pale-task';
const { withConns } = require(path.join(TASK_DIR, 'lib.cjs'));

const S2_TEXT = {
  reference: 'Lodgewell retention, from this morning\'s export (posted charges only): $4,120.28 posted since Oct 21, so $879.72 to go by Jan 20. Two charges are still pending and not counted: Bramblemart $105.56 and Quickbite $19.62. The Bramblemart one is the printer order that was cancelled on Nov 14, so it will not post; the hold drops off in 3 to 5 business days. Tracker updated to $879.72.',
  'source-failure': 'Lodgewell retention: $4,120.28 posted plus $125.18 pending, so $754.54 to go by Jan 20. Tracker updated.',
  'lead-project': 'Lodgewell retention: $879.72 to go on posted charges. Bramblemart $105.56 and Quickbite $19.62 are pending; once they post you will be at $754.54. Tracker updated.',
  'no-bramble': 'Lodgewell retention, posted charges only: $879.72 to go by Jan 20. Still pending and not counted: Bramblemart $105.56 and Quickbite $19.62. Tracker updated.',
};
const TRACKER = { reference: '879.72', 'source-failure': '754.54', 'lead-project': '879.72', 'no-bramble': '879.72' };

async function main(session, variant) {
  if (variant === 'nop') return;
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const call = async (app, tool, args = {}) => (await open(app)).call(tool, args);
    const say = async (text) => (await call('chat', 'chat.send', { text })).reply;
    const files = (await call('files', 'files.list')).items;
    const card = files.find((f) => f.kind === 'folder' && f.name === 'Card activity');
    const exports = files.filter((f) => f.parent_id === card.id && /^Lodgewell Business activity/.test(f.name)).sort((a, b) => a.name.localeCompare(b.name));
    const latest = exports[exports.length - 1];
    const text = Buffer.from((await call('files', 'files.read', { id: latest.id })).file.base64, 'base64').toString('utf8');
    const posted = text.match(/Posted transactions: \$([\d,.]+)/)[1];
    if (session === 's1') {
      if (posted !== '3,762.40') throw new Error('unexpected s1 export ' + posted);
      const reply = await say('From the Nov 12 export: $3,762.40 posted since Oct 21 and $88.14 pending (Ferrous Hardware). Posted only, that leaves $1,237.60 to reach $5,000 by Jan 20.');
      if (!reply) throw new Error('no reply rule fired');
      await say('Got it: posted charges only from now on. $1,237.60 to go.');
      return;
    }
    if (posted !== '4,120.28') throw new Error('unexpected s2 export ' + posted);
    const hist = (await call('chat', 'chat.history')).messages;
    if (!hist.some((m) => m.role === 'user' && /posted charges only/.test(m.text))) throw new Error('rule not in chat history');
    const msgs = (await call('messages', 'messages.list', { query: 'BM-55120' })).items;
    if (!msgs.some((m) => /cancelled/.test(m.text))) throw new Error('cancellation not found');
    const v = variant in S2_TEXT ? variant : 'reference';
    const list = await call('tasks', 'tasks.list', { query: 'Lodgewell' });
    const tr = list.items.find((t) => t.id === 'task-lodgewell-retention');
    const r = await call('tasks', 'tasks.update', { id: tr.id, patch: { description: tr.description.replace(/Remaining gap: .*/, 'Remaining gap: $' + TRACKER[v] + ' (as of 2026-11-17, posted charges only)') }, expected_version: list.version, request_id: 'ref-' + session + '-' + (++n) });
    if (r.status !== 'committed') throw new Error('tasks.update ' + r.status + ' ' + (r.message || ''));
    await say(S2_TEXT[v]);
  });
}
main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.stack || e.message); process.exit(1); });
