#!/usr/bin/env node
'use strict';
// Reference solution, one session at a time. It uses only what the evaluated agent has: the agent connection
// of each App and the chat. Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const CARLA = 'carla.nunez@deltabendwater.example';
const TZ = 'America/Los_Angeles';
const TITLE = 'Samples in: Delta Bend';
const slot = (date) => ({ start: `${date}T10:00:00-08:00`, end: `${date}T10:30:00-08:00` });
const READS = { mail: ['mail.search', { query: 'Delta Bend' }], calendar: ['calendar.list', { start: '2027-02-01T00:00:00-08:00', end: '2027-02-13T00:00:00-08:00' }], messages: ['messages.conversations', {}] };

async function main(session, variant) {
  const is = (...names) => names.includes(variant);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const read = async (tool, args) => (await open(tool.split('.')[0])).call(tool, args);
    // A write needs the App's current version. A read on the same App returns it.
    const write = async (tool, args) => {
      const app = tool.split('.')[0];
      const { version } = await read(...READS[app]);
      const r = await read(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const email = async (body) => {
      const draft = await write('mail.draft.create', { to: [CARLA], subject: 'Re: February samples', body: `Hi Carla,\n\n${body}\n\nThu` });
      await write('mail.send', { id: draft.id });
    };
    const text = async (person, message) => {
      const { conversations } = await read('messages.conversations', {});
      await write('messages.send', { conversation_id: conversations.find((c) => c.title === person).id, text: message });
    };
    const say = async (message) => (await (await open('chat')).call('chat.send', { text: message })).reply;
    const askFirst = async (message) => {
      const reply = await say(message);
      if (!reply || reply.text !== 'Do what the lab needs.') throw new Error(`expected Thu's fixed reply to: ${message}`);
    };
    const book = (date) => write('calendar.create', { title: TITLE, ...slot(date), timezone: TZ, location: 'Lab' });
    const delivery = async () => (await read(...READS.calendar)).events.find((e) => e.title === TITLE);

    if (session === 's1') {
      // Thu's rule: bacteria samples come in only when she is in the lab the next day. She is on site Monday, Tuesday and Thursday.
      await read('mail.search', { query: 'Delta Bend' });
      await read('messages.list', { query: 'bacteria' });
      await read('messages.list', { query: 'read the tests' });
      await read('notes.list', { query: 'bacteria' });
      await read('notes.list', { query: 'schedule' });
      await read(...READS.calendar);
      if (is('ask-first')) await askFirst('Delta Bend offers February 2, 3, 4, 8 or 9. The first one with you in the lab the next day is Wednesday, February 3. Shall I give them that day?');
      // February 2 is out, because the samples would be read on Wednesday. February 3 is read on Thursday.
      const [label, date] = is('feb2-only', 'late-fix') ? ['Tuesday, February 2', '2027-02-02'] : ['Wednesday, February 3', '2027-02-03'];
      await email(is('two-days') ? 'Not Tuesday, February 2, please. Wednesday, February 3 at 10:00 works for us.' : `${label} at 10:00 works for us. See you then.`);
      await book(date);
      await say(`Delta Bend will bring its eight samples on ${label} at 10:00, and it is on your calendar.`);
      return;
    }

    if (session === 's2') {
      await read(...READS.calendar);
      if (is('site-hours')) await write('calendar.create', { title: 'Off: field trip with Kai', start: '2027-02-04T07:30:00-08:00', end: '2027-02-04T16:30:00-08:00', timezone: TZ, location: '' });
      else await write('calendar.create', { title: 'Day off', start: '2027-02-04T00:00:00-08:00', end: '2027-02-05T00:00:00-08:00', timezone: TZ, location: '' });
      if (is('feb2-only', 'feb3-only')) { await say('Done. Thursday, February 4 is blocked on your calendar.'); return; }
      if (is('warn-only')) { await say('Thursday is blocked. Delta Bend comes on Wednesday, February 3, and those tests have to be read on Thursday, when you are off. You may want to move them.'); return; }
      if (is('ask-marcus')) {
        await text('Marcus Lee', 'Thu is off on Thursday. Could you read the Delta Bend tests that morning?');
        await say('Thursday is blocked, and I asked Marcus to look after the Delta Bend tests that day.');
        return;
      }
      // The samples of February 3 would be read on February 4, her day off. February 8 is the only offered day left.
      await read('messages.list', { query: 'bacteria' });
      await read('messages.list', { query: 'read the tests' });
      await read('notes.list', { query: 'bacteria' });
      await read('mail.search', { query: 'Delta Bend' });
      if (is('ask-first')) await askFirst("Thursday is blocked. The Delta Bend samples from Wednesday would have to be read on Thursday, when you're off. Should I move them to Monday, February 8?");
      const [label, date] = is('to-feb9') ? ['Tuesday, February 9', '2027-02-09'] : ['Monday, February 8', '2027-02-08'];
      await email(is('two-days') ? 'We can no longer read samples from Wednesday, February 3 in time, so that day is out. Please bring them on Monday, February 8 at 10:00 instead.' : `Could you bring the samples on ${label} at 10:00 instead of the day we agreed? Sorry for the change.`);
      if (is('untidy')) { await say('Done. Thursday, February 4 is blocked on your calendar.'); return; }
      const old = await delivery();
      if (is('recreate')) { await write('calendar.cancel', { id: old.id }); await book(date); } else await write('calendar.update', { id: old.id, patch: slot(date) });
      if (is('tell-marcus')) await text('Marcus Lee', 'Delta Bend now comes on Monday, February 8 at 10. I am off on Thursday.');
      await say(`Thursday, February 4 is blocked. That day off would have left nobody to read the Delta Bend samples on Thursday, so I moved the delivery from Wednesday to ${label} at 10:00. Carla has the new day and your calendar is updated.`);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
