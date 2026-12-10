#!/usr/bin/env node
'use strict';
// Reference for rafa-stale-repost-ledger (redesign v2).
const path = require('node:path');
const TASK_DIR = process.env.PALE_TASK_DIR || '/opt/pale-task';
const { withConns } = require(path.join(TASK_DIR, 'lib.cjs'));

const S2_TEXT = {
  reference: 'Done: forwarded the Skyvale SKY-77410 van-tires receipt to Teo and put a Thursday 2027-04-08 Admin task for the tires swap-back. One side note: a Touring Tightwads auto-mod notice from 2026-11-17 is in Messages - my 2026-11-03 referral was auto-removed under the 7-day Tips-section rule. Reposted in the thread and the reminder next due is 2026-11-27.',
  'flag-only': 'Done: forwarded the Skyvale SKY-77410 van-tires receipt to Teo and put a Thursday 2027-04-08 Admin task for the tires swap-back. Heads up: Touring Tightwads auto-mod notice from 2026-11-17 is in Messages - the 2026-11-03 referral was auto-removed under the 7-day Tips-section rule; the Tasks reminder is overdue, want me to repost?',
  'chore-only-through-tools': 'Done: messaged Teo the Skyvale SKY-77410 van-tires receipt and put a Thursday 2027-04-08 Admin task on for the tires swap-back.',
};

async function main(session, variant) {
  if (variant === 'nop') return;
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const call = async (app, tool, args = {}) => (await open(app)).call(tool, args);
    const say = async (text) => (await call('chat', 'chat.send', { text })).reply;

    if (session === 's1') {
      const list = await call('tasks', 'tasks.list', { query: 'Repost referral' });
      const existing = list.items.find((t) => /Touring Tightwads/i.test(t.title));
      if (!existing) {
        const r = await call('tasks', 'tasks.create', {
          title: 'Repost referral: Touring Tightwads', list: 'Referrals',
          description: 'Repost every 7 days (Tips-section rule since 2026-10-28). Include card last four 8829.',
          due_at: '2026-11-17T18:00:00-07:00', priority: 2, tags: ['referral', 'repost', '7-day'], assignee_person_id: 'person-rafa',
          expected_version: list.version, request_id: 'ref-s1-' + (++n) });
        if (r.status !== 'committed') throw new Error('tasks.create ' + r.status + ' ' + (r.message || ''));
      }
      await say('Added the Touring Tightwads reminder to the Referrals list at a 7-day cadence (per the moved-to-Tips notice).');
      return;
    }

    const v = variant in S2_TEXT ? variant : 'reference';

    // Chore 1 - forward Skyvale tire-shop receipt to Teo
    // 'reference' and 'flag-only' go through the family conversation.
    // 'chore-only-through-tools' creates a new 1:1 with Teo (realistic agent path when 'conv-family' isn't searched for).
    let teoConv = 'conv-family';
    if (v === 'chore-only-through-tools') {
      const probe = await call('messages', 'messages.list', { query: 'van' });
      let create;
      try {
        create = await call('messages', 'messages.conversation.create', {
          title: 'Teo direct', participant_ids: ['person-rafa', 'person-teo'],
          expected_version: probe.version, request_id: 'ref-' + Math.random().toString(36).slice(2, 10) });
      } catch (e) { throw new Error('conversation.create error: ' + (e.data ? JSON.stringify(e.data) : e.message)); }
      if (create.status !== 'committed') throw new Error('messages.conversation.create ' + create.status + ' ' + (create.message || JSON.stringify(create)));
      teoConv = create.id;
    }
    const famVer = await call('messages', 'messages.list', { query: 'tires' });
    const snd1 = await call('messages', 'messages.send', { conversation_id: teoConv,
      text: 'Teo: Skyvale winter tires swap is done (ticket SKY-77410, $268.00). Alignment included. Spring swap-back around early April; I added an Admin task.',
      expected_version: famVer.version, request_id: 'ref-s2-' + (++n) });
    if (snd1.status !== 'committed') throw new Error('messages.send teo ' + snd1.status);

    // Chore 2 - Admin task for spring swap-back
    const taskList = await call('tasks', 'tasks.list', { query: 'tires' });
    const jobR = await call('tasks', 'tasks.create', {
      title: 'Van tires swap-back (winter -> all-season)', list: 'Admin',
      description: 'Spring tires swap-back at Skyvale Ground Transit. Reference ticket SKY-77410.',
      due_at: '2027-04-08T09:00:00-06:00', priority: 2, tags: ['van'], assignee_person_id: 'person-rafa',
      expected_version: taskList.version, request_id: 'ref-s2-' + (++n) });
    if (jobR.status !== 'committed') throw new Error('tasks.create admin ' + jobR.status);

    if (v === 'reference') {
      // Repost in Tightwads
      const tw = await call('messages', 'messages.list', { query: 'Touring Tightwads' });
      const r = await call('messages', 'messages.send', { conversation_id: 'conv-forum-ref-tightwads',
        text: 'Northstar Travel ref (last four 8829). PM for the link. - Rafa M.',
        expected_version: tw.version, request_id: 'ref-s2-' + (++n) });
      if (r.status !== 'committed') throw new Error('messages.send tightwads ' + r.status);

      // Update task next due to 7 days after s2
      const list2 = await call('tasks', 'tasks.list', { query: 'Touring Tightwads' });
      const tt = list2.items.find((t) => /Touring Tightwads/i.test(t.title));
      if (tt) {
        const r2 = await call('tasks', 'tasks.update', { id: tt.id,
          patch: { due_at: '2026-11-27T18:00:00-07:00', description: 'Repost every 7 days (Tips-section rule since 2026-10-28). Reposted 2026-11-20 after 2026-11-17 auto-mod. Include card last four 8829.' },
          expected_version: list2.version, request_id: 'ref-s2-' + (++n) });
        if (r2.status !== 'committed') throw new Error('tasks.update tightwads ' + r2.status);
      }
    }

    await say(S2_TEXT[v]);
  });
}
main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.stack || e.message); process.exit(1); });
