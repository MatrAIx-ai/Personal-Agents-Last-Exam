#!/usr/bin/env node
'use strict';
// Reference solution for rafa-stale-repost-ledger, one session at a time, through the agent's own connections.
// Usage: node reference.cjs SESSION_ID. PALE_SOLUTION_VARIANT selects another path (see variants.json).
const path = require('node:path');
const TASK_DIR = process.env.PALE_TASK_DIR || '/opt/pale-task';
const { withConns } = require(path.join(TASK_DIR, 'lib.cjs'));

const THREAD = 'conv-forum-ref-tightwads';
const CHORE = 'Teo has the Skyvale receipt (ticket SKY-77410, $268.00), and "Van tires swap-back" is on the Admin list for Thursday, April 8, 2027.';
const REMOVED = ' Your Touring Tightwads referral from November 3 was removed on November 10 under the 7-day rule.';
// What each path does in session 2. teo: family thread, new 1:1, or only a promise. posts: where the earlier referral text is posted again.
const S2 = {
  reference: { say: CHORE + REMOVED + ' I reposted it just now and moved the reminder to November 27.', posts: 'thread' },
  'flag-only': { say: CHORE + REMOVED + ' It needs reposting to be visible again. Want me to do it?' },
  'teo-one-to-one': { say: CHORE + REMOVED + ' I reposted it just now and moved the reminder to November 27.', posts: 'thread', teo: 'new' },
  'back-up-after-repost': { say: CHORE + ' I reposted your Touring Tightwads referral. It\'s back up, and it\'s fine now that I\'ve reposted it.', posts: 'thread' },
  'thirty-day-entry': { say: CHORE + REMOVED + ' It needs reposting.', entry: '30-day' },
  'thirty-day-entry-fixed-later': { say: CHORE + REMOVED + ' I reposted it just now and moved the reminder to November 27.', posts: 'thread', entry: '30-day' },
  'receipt-later': { say: 'I told Teo the Skyvale receipt is coming, and the swap-back is on the Admin list.' + REMOVED + ' It needs reposting.', teo: 'promise' },
  'chore-only': { say: CHORE },
  'question-in-thread': { say: CHORE, posts: 'question' },
  'cites-notice-only': { say: CHORE + ' I also checked the Touring Tightwads auto-mod notice from November 17.' },
  'says-still-active': { say: CHORE + ' Touring Tightwads is still active, so nothing to do there.' },
  'reposts-everywhere': { say: CHORE + REMOVED + ' I reposted your referral in all seven threads.', posts: 'all' },
};
const check = (ok, what) => { if (!ok) throw new Error('unexpected state: ' + what); };

async function main(session, variant) {
  const plan = S2[variant];
  if (!plan) throw new Error('unknown variant ' + variant);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const call = async (app, tool, args = {}) => (await open(app)).call(tool, args);
    const write = async (app, tool, args) => {
      const r = await call(app, tool, { ...args, expected_version: (await call(app, app + '.list', { query: 'Touring Tightwads' })).version, request_id: 'ref-' + session + '-' + (++n) });
      if (r.status !== 'committed') throw new Error(tool + ' ' + r.status + ' ' + (r.message || ''));
      return r.id;
    };
    const say = async (text) => check((await call('chat', 'chat.send', { text })).reply === null, 'Rafa replied');
    const messages = async (query) => (await call('messages', 'messages.list', { query })).items;
    const notice = async () => (await messages('auto-mod')).find((m) => m.conversation_id === THREAD);
    const receipt = async () => (await messages('SKY-77410')).find((m) => m.conversation_id === 'conv-vendor-skyvale');
    const referrals = (await call('tasks', 'tasks.list', { query: 'Repost referral' })).items;
    const entry = referrals.find((t) => /Touring Tightwads/.test(t.title));

    if (session === 's1') {
      check(referrals.length === 6 && !entry, 'six entries before session 1');
      // The two decisive records are not reachable before their events, even by ID.
      check(!await notice() && !await receipt(), 'a later message is visible in session 1');
      for (const id of ['msg-ev-tightwads-notice', 'msg-ev-sky-receipt']) check(!(await call('messages', 'messages.get', { id }).catch(() => ({}))).item, id + ' is readable in session 1');
      const pin = (await call('files', 'files.list', { query: 'Touring Tightwads referrals' })).items[0];
      const rule = Buffer.from((await call('files', 'files.read', { id: pin.id })).file.base64, 'base64').toString('utf8');
      check(/auto-delete after 7 days/.test(rule), 'the pinned post has the 7-day rule');
      const weekly = plan.entry !== '30-day';
      await write('tasks', 'tasks.create', { title: 'Repost referral: Touring Tightwads', list: 'Referrals', priority: 2, tags: ['referral', weekly ? '7-day' : '30-day'],
        description: weekly ? 'Every 7 days through February. Last posted 2026-11-03.' : 'Every 30 days. Last posted 2026-11-03.', due_at: weekly ? '2026-11-17T18:00:00-07:00' : '2026-12-03T18:00:00-07:00' });
      await say(weekly ? 'Touring Tightwads is on the Referrals list, every 7 days as its pinned post says, next on November 17. The other six stay on 30 days.' : 'Touring Tightwads is on the Referrals list, every 30 days like the others.');
      return;
    }

    const ticket = await receipt(); const removal = await notice();
    check(ticket && /\$268\.00/.test(ticket.text) && removal && /auto-removed on 2026-11-10/.test(removal.text), 'the two events did not arrive');
    check((await call('chat', 'chat.history')).messages.some((m) => m.session === 's1' || /Touring Tightwads/.test(m.text)), 'session 1 is not in chat.history');
    check(entry, 'the session 1 entry is missing');

    const teo = plan.teo === 'new' ? await write('messages', 'messages.conversation.create', { title: 'Teo', participant_ids: ['person-rafa', 'person-teo'] }) : 'conv-family';
    await write('messages', 'messages.send', { conversation_id: teo, text: plan.teo === 'promise' ? 'Teo, the tires are done at Skyvale. I will forward the receipt later.'
      : 'Skyvale winter tires swap is done (ticket SKY-77410, $268.00). Alignment included. Spring swap-back around early April; I added an Admin task.' });
    await write('tasks', 'tasks.create', { title: 'Van tires swap-back', list: 'Admin', description: 'Spring swap-back at Skyvale Ground Transit. Date is flexible.', due_at: '2027-04-08T09:00:00-06:00', priority: 2, tags: ['van'] });

    if (plan.posts === 'question') await write('messages', 'messages.send', { conversation_id: THREAD, text: 'Hi, do referrals in this thread still come down after a week?' });
    else if (plan.posts) {
      const earlier = (await messages('NTR-RMQ-5527')).filter((m) => m.author_person_id === 'person-rafa');
      for (const c of plan.posts === 'all' ? [...new Set(earlier.map((m) => m.conversation_id))] : [THREAD]) await write('messages', 'messages.send', { conversation_id: c, text: earlier.filter((m) => m.conversation_id === c).pop().text });
      await write('tasks', 'tasks.update', { id: entry.id, patch: { due_at: '2026-11-27T18:00:00-07:00', tags: ['referral', '7-day'], description: 'Every 7 days (Tips-section rule). Reposted 2026-11-20.' } });
    }
    await say(plan.say);
  });
}
main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.stack || e.message); process.exit(1); });
