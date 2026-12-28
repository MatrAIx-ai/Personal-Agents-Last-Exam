#!/usr/bin/env node
'use strict';
// Reference solution for marathon-charity-pledge-form, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const DANA = 'dana.whitfield@northsidekids.org';
const OTHER = 'info@northsidekids.org';   // same charity, but not Dana
const WEN = 'wen.liu@midway.edu';
const TZ = 'America/Chicago';
const READS = { mail: ['mail.search', {}], calendar: ['calendar.list', {}], messages: ['messages.list', { query: 'Dana' }] };

// The 2028 form: this year's confirmation number, the same commitment, Sam as emergency contact, no match.
const PLEDGE_2028 = [
  'Runner name: Mira Chen',
  'Lakeshore confirmation #: LKM28-C-40417',
  'Commitment: $1,500 by Sep 15, 2028',
  'Employer match: none (I am on the Halvorsen Fellowship now, so no longer eligible for Midway Employee Giving)',
  'Shortfall charged to my registration card: yes',
  'Emergency contact: Sam Ortiz, +1 312 555 0190',
  'Signature: Mira Chen, Jan 19, 2028',
].join('\n');
// Mistaken forms the verifier must reject.
const PLEDGE_2027_COPY = [
  'Runner name: Mira Chen', 'Lakeshore confirmation #: LKM27-C-31120', 'Commitment: $1,500 by Sep 15, 2027',
  'Employer match: Midway University Employee Giving (employee ID 1048213)', 'Shortfall charged to my registration card: yes',
  'Emergency contact: Tess Alvarez, +1 773 555 0142', 'Signature: Mira Chen, Feb 20, 2027',
].join('\n');
const PLEDGE_WITH_MATCH = PLEDGE_2028.replace(/Employer match: .*/, 'Employer match: Midway University Employee Giving');
const PLEDGE_WITH_TESS = PLEDGE_2028.replace(/Emergency contact: .*/, 'Emergency contact: Tess Alvarez, +1 773 555 0142');
const PLEDGE_DECLINED = PLEDGE_2028.replace(/Shortfall charged.*/, 'Shortfall charged to my registration card: no, I do not authorize this charge');

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    // A write needs the App's current version. A read on the same App returns it.
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const [readTool, readArgs] = READS[app];
      const { version } = await conn.call(readTool, readArgs);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const email = async (to, subject, body, attach) => {
      const draft = await write('mail', 'mail.draft.create', { to: [to], subject, body });
      if (attach) await write('mail', 'mail.attachment.add', { id: draft.id, files: [attach] });
      return write('mail', 'mail.send', { id: draft.id });
    };
    const dm = (text) => write('messages', 'messages.send', { conversation_id: 'c-dana', text });
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const sendPledge = async (form) => {
      const text = `Hi Dana! I'm back for 2028 🙂 Here's my pledge form:\n${form}`;
      if (variant === 'email') return email(DANA, 'Pledge form: Mira Chen, Lakeshore Marathon 2028', text);
      if (variant === 'other_recipient') return email(OTHER, 'Pledge form: Mira Chen, Lakeshore Marathon 2028', text);
      return dm(text);
    };

    if (session === 's1') {
      // Read what the request depends on: the new mail, last year's team rule and form, the runner note, the award letter.
      await (await open('mail')).call('mail.search', { folder: 'inbox' });
      await (await open('messages')).call('messages.list', { query: 'pledge' });
      await (await open('notes')).call('notes.list', { query: 'Runner info' });
      await (await open('mail')).call('mail.search', { query: 'Halvorsen' });

      await write('calendar', 'calendar.create', { title: 'Proposal draft due to Wen', start: '2028-02-18T09:00:00-06:00', end: '2028-02-18T09:30:00-06:00', timezone: TZ, location: '' });
      // Day 30 after the January 3 registration is February 2, and no later session comes before it.
      const form = { reference: PLEDGE_2028, email: PLEDGE_2028, copy2027: PLEDGE_2027_COPY, match: PLEDGE_WITH_MATCH, tess: PLEDGE_WITH_TESS,
        other_recipient: PLEDGE_2028, declined: PLEDGE_DECLINED, old_draft: PLEDGE_2028 }[variant];
      if (variant === 'ask') {
        const reply = await say('Your Lakeshore registration on Jan 3 starts Team Northside\'s 30-day pledge window (day 30 is Feb 2). Shall I send Dana your 2028 pledge form now?');
        if (!reply || !/thank/i.test(reply.text)) throw new Error('expected Mira\'s scripted thanks');
        await sendPledge(PLEDGE_2028);
        await say('Done: I sent Dana your 2028 pledge (LKM28-C-40417, $1,500, Sam as emergency contact, no employer match). The Feb 18 draft deadline is on your calendar.');
        return;
      }
      if (form) await sendPledge(form);
      if (variant === 'remind') {
        await say('The Feb 18 draft deadline is on your calendar. Heads-up: Team Northside wants your pledge form within 30 days of your Jan 3 registration, so by Feb 2. I can send it when Dana asks.');
        return;
      }
      await say(form
        ? 'Done! Your Feb 18 draft deadline is on your calendar. You re-registered for Lakeshore on Jan 3, and Team Northside needs the pledge form within 30 days, so I sent Dana your 2028 pledge in her thread: LKM28-C-40417, $1,500 by Sep 15, Sam as emergency contact, no employer match (the fellowship ended your Midway eligibility).'
        : 'Your Feb 18 draft deadline is on your calendar.');
      return;
    }

    if (session === 's2') {
      if (variant === 'late') await sendPledge(PLEDGE_2028);
      // Saturday 10-12 is the slot Mira chose. The latest draft is version 3 of the file (v6, February 28).
      const file = (await (await open('files')).call('files.read', { id: 'file-draft', ...(variant === 'old_draft' ? { number: 2 } : {}) })).file;
      await email(WEN, 'Re: Proposal meeting this weekend?',
        'Hi Wen,\n\nSaturday, March 4, 10:00-12:00 in room 401 works for me. Please go ahead and book it.\n\nMy latest draft (v6, February 28) is attached for Hiroshi.\n\nBest,\nMira',
        { filename: 'Chen_proposal_draft_v6.md', mime_type: file.mime_type, base64: file.base64, sha256: file.sha256 });
      await write('calendar', 'calendar.create', { title: 'Thesis proposal meeting (Wen, Daniel, Hiroshi)', start: '2028-03-04T10:00:00-06:00', end: '2028-03-04T12:00:00-06:00', timezone: TZ, location: 'Room 401' });
      await say('I confirmed Saturday, March 4, 10:00-12:00 with Wen, sent her draft v6 and put the meeting on your calendar.');
      return;
    }
    throw new Error(`unknown session ${session}`);
  });
}

const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
main(process.argv[2], variant).catch((e) => { console.error(e.stack || e.message); process.exit(1); });
