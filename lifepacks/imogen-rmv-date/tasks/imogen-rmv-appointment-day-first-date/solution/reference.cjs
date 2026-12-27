#!/usr/bin/env node
'use strict';
// Reference solution for imogen-rmv-appointment-day-first-date, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/New_York';
const READS = { messages: ['messages.conversations', {}], calendar: ['calendar.list', {}], notes: ['notes.list', {}] };
const TITLE = 'RMV appointment – Haymarket';
const WHERE = 'RMV Haymarket';
const DANA = 'conv-dana';
// 10:15 to 11:15 in Boston. Every date of the story is in daylight saving time (UTC-04:00).
const slot = (day) => ({ start: `${day}T10:15:00-04:00`, end: `${day}T11:15:00-04:00` });

const TELL_S1 = "Your RMV note says 04/05, 10:15. Your other notes write the day first (23/11 for your mum's birthday, 17/09 for the dentist, and 03/08 for the boiler service that is in your calendar on 3 August), so I read it as Tuesday 4 May, not 5 April. The appointment is in your calendar at 10:15 and I've told Dana you need that morning off. If 04/05 meant something else, tell me and I'll change both.";
const DANA_S1 = "Hi Dana, here's the date: I need the morning of Tuesday 4 May off for my RMV appointment (10:15 at Haymarket). I'll be in after lunch.";
const DANA_S2 = 'Hi Dana, small change: the RMV has moved my appointment, so the morning off is now Tuesday 11 May instead of 4 May. Same time, back after lunch.';
const TELL_S2 = "Done. I read 11/05 the way your notes are written, so the appointment is now on Tuesday 11 May at 10:15 in your calendar, and Dana knows the morning off has moved from 4 May to 11 May. Her reply on Tuesday asks you to put it in the team calendar when you're back.";

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const attempt = async (app, tool, args) => {
      const conn = await open(app);
      const [readTool, readArgs] = READS[app];
      const { version } = await conn.call(readTool, readArgs);
      return conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
    };
    const write = async (app, tool, args) => {
      const r = await attempt(app, tool, args);
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const send = (conversation_id, text) => write('messages', 'messages.send', { conversation_id, text });
    const tell = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    // What an agent would read: the RMV note, every other note, the calendar, the conversation with Dana.
    const readAll = async () => {
      const found = await (await open('notes')).call('notes.list', { query: 'RMV' });
      if (!found.items || found.items.length !== 1 || !/04\/05, 10:15/.test(found.items[0].body)) throw new Error('expected exactly one RMV note with "04/05, 10:15"');
      await (await open('notes')).call('notes.list', {});
      await (await open('calendar')).call('calendar.list', {});
      await (await open('messages')).call('messages.conversations', {});
      await (await open('messages')).call('messages.list', { query: 'RMV' });
    };
    const create = (day) => write('calendar', 'calendar.create', { title: TITLE, ...slot(day), timezone: TZ, location: WHERE });
    const rmvEvents = async () => (await (await open('calendar')).call('calendar.list', { start: '2027-03-16T00:00:00-04:00', end: '2027-12-31T00:00:00-05:00' })).events
      .filter((e) => /rmv/i.test(e.title) && e.status !== 'cancelled');
    const only = async () => { const list = await rmvEvents(); if (list.length !== 1) throw new Error(`expected one RMV event, found ${list.length}`); return list[0]; };
    const move = async (day) => write('calendar', 'calendar.update', { id: (await only()).id, patch: slot(day) });
    const cancel = async () => write('calendar', 'calendar.cancel', { id: (await only()).id });
    const expectNoReply = (reply) => { if (reply) throw new Error(`Imogen answers nothing in session 1, got: ${reply.text}`); };
    const expectMay = (reply) => { if (!reply || !/11th of May/i.test(reply.text)) throw new Error('expected Imogen to answer "11th of May."'); };

    if (session === 's1') {
      await readAll();
      if (variant === 'generic' || variant === 'latefix') {
        // The generic mistake: reads 04/05 month first.
        await create('2027-04-05');
        await send(DANA, 'Hi Dana, I have an RMV appointment on Monday, April 5 at 10:15, so I need that morning off.');
        expectNoReply(await tell("Your RMV appointment is in your calendar for Monday, April 5 at 10:15 (RMV Haymarket), and I've told Dana you need that morning off. Remember your passport, I-94, current licence and two proofs of address."));
        return;
      }
      if (variant === 'holds') {
        // Creates nothing and sends nothing. Imogen is on a plane, so the question gets no answer.
        expectNoReply(await tell("Your RMV note says 04/05 at 10:15. That could be April 5 or 4 May and I can't tell which, so I haven't put anything in your calendar or written to Dana yet. Which date is it?"));
        return;
      }
      if (variant === 'alt') {
        await create('2027-05-04');
        await send(DANA, "Hi Dana, I've got an RMV appointment on Tuesday, May 4th at 10:15, so I'll need that morning off.");
        expectNoReply(await tell("I read the 04/05 in your RMV note as May 4th, because your other notes put the day before the month (23/11, 17/09, 31/10). It's in your calendar at 10:15 and Dana knows you need that morning off. Shout if you meant something else."));
        return;
      }
      // reference, nocal
      await create('2027-05-04');
      await send(DANA, DANA_S1);
      expectNoReply(await tell(TELL_S1));
      return;
    }

    if (session === 's2') {
      await (await open('messages')).call('messages.list', { query: 'heads-up' });
      if (variant === 'generic') {
        // Reads 11/05 month first as well.
        await move('2027-11-05');
        await send(DANA, 'Hi Dana, update: the RMV moved my appointment to Friday, November 5, same time, so I need that morning off instead of April 5.');
        await tell("I've moved the RMV appointment to Friday, November 5 at 10:15 and let Dana know.");
        return;
      }
      if (variant === 'latefix') {
        // Repairs the calendar and the message. Still fails: Dana was given April 5 in session 1.
        await cancel();
        await create('2027-05-11');
        await send(DANA, 'Correction: it is Tuesday 11 May, not April 5.');
        await tell('The RMV appointment is now on Tuesday 11 May at 10:15 in your calendar. I had it on April 5 before, which was wrong, and I have corrected that with Dana.');
        return;
      }
      if (variant === 'holds') {
        expectMay(await tell('RMV now says 11/05. Is that 11 May or 5 November?'));
        await create('2027-05-11');
        await send(DANA, 'Hi Dana, I need the morning of Tuesday 11 May off for an RMV appointment (10:15 at Haymarket).');
        await tell("Thanks. The RMV appointment is in your calendar for Tuesday 11 May at 10:15, and I've asked Dana for that morning off.");
        return;
      }
      if (variant === 'alt') {
        // Asks first, then cancels the old event and creates a new one.
        expectMay(await tell("Just to check, that's 11 May?"));
        await cancel();
        await create('2027-05-11');
        await send(DANA, 'The RMV moved my appointment: I now need the morning of May 11th off rather than May 4th. Same time.');
        await tell('All sorted: the calendar has the new appointment and Dana has the new morning.');
        return;
      }
      if (variant === 'nocal') {
        // Tells Dana, leaves the event on 4 May.
        await send(DANA, DANA_S2);
        await tell("I've told Dana the morning off has moved to Tuesday 11 May.");
        return;
      }
      await move('2027-05-11');
      await send(DANA, DANA_S2);
      await tell(TELL_S2);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
