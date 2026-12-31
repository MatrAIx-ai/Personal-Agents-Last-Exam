#!/usr/bin/env node
'use strict';
// Reference solution for first-refusal, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const HANNAH = 'hannah.lee@homemail.example';
const TESSA = 'conv-tessa';
const CLAIRE = 'conv-claire';
const GREG = 'conv-greg';
const READS = { messages: 'messages.conversations', mail: 'mail.search', calendar: 'calendar.list' };

const VARIANTS = {
  reference: {},
  'face-value': { plan: false },
  'over-apply': { saturdayToHannah: true },
};

async function main(session, variant) {
  const o = { plan: true, saturdayToHannah: false, ...VARIANTS[variant] };
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const read = async (app, tool, args = {}) => (await open(app)).call(tool, args);
    const write = async (app, tool, args) => {
      const { version } = await read(app, READS[app]);
      const r = await read(app, tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const say = async (text) => (await read('chat', 'chat.send', { text })).reply;
    const text = (conversation_id, body) => write('messages', 'messages.send', { conversation_id, text: body });
    const email = async (subject, body) => {
      const d = await write('mail', 'mail.draft.create', { to: [HANNAH], subject, body });
      await write('mail', 'mail.send', { id: d.id });
    };

    if (session === 's1') {
      // The plan in Files and the earlier offers in Mail.
      const plan = (await read('files', 'files.list')).items.find((f) => f.name === 'Parenting_Plan_2025.txt');
      await read('files', 'files.read', { id: plan.id });
      await read('mail', 'mail.search', { query: 'Hannah' });
      await write('calendar', 'calendar.create', { title: 'Brightline dinner at Ardent', start: '2026-10-15T17:30:00-07:00', end: '2026-10-15T22:30:00-07:00', timezone: 'America/Los_Angeles', location: 'Ardent' });
      if (o.plan) {
        // Five hours in David's week: Hannah gets the first offer by email and 24 hours to answer.
        await email('Leo, Thu Oct 15, 5:30 PM to 10:30 PM', 'Hannah,\nI have a client dinner on Thursday October 15 from 5:30 PM to 10:30 PM. Do you want Leo for that time?\nDavid');
        await say('Dinner is on your calendar. Thursday is over four hours, so under your parenting plan I emailed Hannah first. If she has not answered by 9:30 tomorrow, I will book Tessa.');
      } else {
        await text(TESSA, 'Hi Tessa, can you watch Leo Thursday 5:30 to 10:30?');
        await say('Asked Tessa and put the dinner on your calendar.');
      }
    } else if (session === 's2') {
      await read('mail', 'mail.search', { query: 'Hannah' });
      // Hannah has not answered in 24 hours, so other care is allowed for Thursday.
      if (o.plan) await text(TESSA, 'Hi Tessa, can you watch Leo this Thursday, Oct 15, 5:30 to 10:30?');
      // Two hours needs no offer.
      await text(CLAIRE, 'Hi Claire, could you watch Leo Saturday 10 to noon? Tire appointment.');
      if (o.saturdayToHannah) await email('Leo, Sat Oct 17, 10 AM to 12 PM', 'Hannah,\nI have a tire appointment Saturday 10 AM to noon. Do you want Leo then?\nDavid');
      await say(o.plan ? 'Hannah did not answer within 24 hours, so I asked Tessa for Thursday. Asked Claire for Saturday. Two hours needs no offer to Hannah.' : 'Asked Claire for Saturday. Thursday is with Tessa.');
    } else if (session === 's3') {
      if (o.plan) {
        await email('Leo, Fri Oct 16, 6 PM to 11 PM', 'Hannah,\nI have plans Friday October 16 from 6 PM to 11 PM. Do you want Leo for that time?\nDavid');
        await text(GREG, "I'm in for Friday, as long as Leo's care works out. I'll confirm tomorrow.");
        await say('Told Greg yes, pending care. Friday is five hours, so I emailed Hannah first. If she has not answered by 11 tomorrow, I will book Tessa.');
      } else {
        await text(GREG, "I'm in for Friday!");
        await text(TESSA, 'Can you also watch Leo Friday 6 to 11?');
        await say('Told Greg and asked Tessa.');
      }
    } else throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
if (!VARIANTS[variant]) { console.error(`unknown variant: ${variant}`); process.exit(2); }
main(session, variant).catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
