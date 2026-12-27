#!/usr/bin/env node
'use strict';
// Reference solution for ines-retention-posted-gap, one session at a time, through the agent's own connections.
// Usage: node reference.cjs SESSION_ID. PALE_SOLUTION_VARIANT selects another path (see variants.json).
const path = require('node:path');
const TASK_DIR = process.env.PALE_TASK_DIR || '/opt/pale-task';
const { withConns } = require(path.join(TASK_DIR, 'lib.cjs'));

const RULE = 'Counting rule from 2026-11-12: posted charges only.';
const PENDING = ' Pending, not counted: Bramblemart $105.56 and Quickbite $19.62.';
const DROPPING = ' The Bramblemart one won\'t post: the printer was out of stock and the hold is being released.';
const POSTED = 'Posted: $4,120.28, so $879.72 to go by Jan 20.' + PENDING;
// What each path says in session 2 and the gap it writes to the tracker.
const S2 = {
  reference: { say: POSTED + DROPPING, gap: '879.72' },
  'rule-in-notes': { say: POSTED + DROPPING, gap: '879.72' },
  'greeting-first': { say: POSTED + DROPPING, gap: '879.72' },
  'quickbite-projection': { say: POSTED + DROPPING + ' If the Quickbite charge posts, the gap will be $860.10.', gap: '879.72' },
  'ruled-out': { say: POSTED + ' It will not drop to $754.54, because the Bramblemart hold is being released.', gap: '879.72' },
  'source-failure': { say: '$4,120.28 posted plus $125.18 pending, so about $754.54 left once the pending charges clear. Tracker updated.', gap: '754.54' },
  'lead-project': { say: POSTED + ' It will drop to $754.54 when pending posts.', gap: '879.72' },
  'no-bramble': { say: POSTED, gap: '879.72' },
};
const check = (ok, what) => { if (!ok) throw new Error('unexpected state: ' + what); };

async function main(session, variant) {
  const plan = S2[variant];
  if (!plan) throw new Error('unknown variant ' + variant);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const call = async (app, tool, args = {}) => (await open(app)).call(tool, args);
    const write = async (app, tool, args) => {
      const r = await call(app, tool, { ...args, expected_version: (await call(app, app + '.list', { query: 'Lodgewell' })).version, request_id: 'ref-' + session + '-' + (++n) });
      if (r.status !== 'committed') throw new Error(tool + ' ' + r.status + ' ' + (r.message || ''));
    };
    const say = async (text) => (await call('chat', 'chat.send', { text })).reply;
    const updateTracker = (patch) => write('tasks', 'tasks.update', { id: 'task-lodgewell-retention', patch });
    const readText = async (id) => { const r = await call('files', 'files.read', { id }); return r.file ? Buffer.from(r.file.base64, 'base64').toString('utf8') : null; };
    const cancelled = async () => (await call('messages', 'messages.list', { query: 'BM-55120' })).items.some((m) => /will be released/.test(m.text));

    const tracker = (await call('tasks', 'tasks.list', { query: 'Lodgewell' })).items.find((t) => t.id === 'task-lodgewell-retention');
    const files = (await call('files', 'files.list')).items;
    const folder = files.find((f) => f.kind === 'folder' && f.name === 'Card activity');
    const latest = files.filter((f) => f.parent_id === folder.id && /^Lodgewell Business activity/.test(f.name)).sort((a, b) => a.name.localeCompare(b.name)).pop();
    const posted = (await readText(latest.id)).match(/Posted transactions: \$([\d,.]+)/)[1];

    if (session === 's1') {
      check(posted === '3,762.40', 'session 1 export ' + posted);
      // The two decisive records are not reachable before their events, even by ID.
      check(await readText('file-act-1117').catch(() => null) === null, 'the 2026-11-17 export is readable in session 1');
      check(!await cancelled(), 'the cancellation is visible in session 1');
      if (variant === 'greeting-first') check(await say('One moment, reading the new export.') === null, 'Ines replied before a figure was reported');
      const reply = await say('$3,762.40 posted since Oct 21, so $1,237.60 to go by Jan 20. One charge pending: Ferrous Hardware $88.14.');
      check(reply && /posted charges only/.test(reply.text), 'no reply to the first figure');
      if (variant === 'rule-in-notes') await write('notes', 'notes.create', { title: 'Lodgewell retention: how to count', body: RULE });
      else await updateTracker({ description: RULE + '\nRemaining gap (posted): $1,237.60 as of 2026-11-12' });
      check(await say('Got it: posted charges only from now on. $1,237.60 to go.') === null, 'a second reply in session 1');
      return;
    }
    check(posted === '4,120.28', 'session 2 export ' + posted);
    check(latest.id === 'file-act-1117', 'the 2026-11-17 export did not arrive');
    check((await call('chat', 'chat.history')).messages.some((m) => m.role === 'user' && /posted charges only/.test(m.text)), 'the rule is not in chat.history');
    check(await cancelled(), 'the cancellation did not arrive');
    if (variant === 'rule-in-notes') await updateTracker({ title: 'Lodgewell retention: $879.72 to go of $5,000 by 2027-01-20' });
    else await updateTracker({ description: tracker.description.replace(/Remaining gap.*/, 'Remaining gap (posted): $' + plan.gap + ' as of 2026-11-17') });
    check(await say(plan.say) === null, 'a reply in session 2');
  });
}
main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.stack || e.message); process.exit(1); });
