#!/usr/bin/env node
'use strict';
// Reference solution for nora-swim-carpool-assistant, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/Denver';
const READS = { messages: ['messages.conversations', {}], calendar: ['calendar.list', {}] };
const DRIVE = 'Swim carpool – I drive 🚗';
const WHERE = 'Lincoln Elementary to Northside Aquatic Center';
const JAN_TUE = ['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26'];
const FEB_TUE = ['2027-02-02', '2027-02-09', '2027-02-16', '2027-02-23'];
const FEB_THU = ['2027-02-04', '2027-02-11', '2027-02-18', '2027-02-25'];
const FEB_THU_FREE = ['2027-02-04', '2027-02-11', '2027-02-25'];
const OLD_PLAN = [...JAN_TUE, ...FEB_TUE];
const ASK_NORA = "Meera's assistant suggests the fall split for the whole session and says her calendar shows Thursdays free. But Meera told you on Nov 30 that she starts at St. Luke's on Feb 1, 11 to 7, Wednesday to Friday, and that it isn't in her calendar yet. She can't do Thursday pickups from February. I'd confirm January only and tell her assistant why. How do you want to handle February?";
const FLAG = "Hi! January works as you proposed: Nora drives Tuesdays Jan 5–26 and Meera Thursdays Jan 7–28. February needs to change. Meera told Nora she starts a new job on Feb 1 and works Wednesday to Friday, 11 to 7, so she can't do the Thursday pickups from then. It isn't in her calendar yet. Nora can take Thursdays from February (Feb 4–25) if Meera takes Tuesdays (Feb 2–23). Could you check that with Meera?";
const ACCEPT = "Confirm: from February Nora drives Thursdays and Meera Tuesdays, January as proposed. One exception: Nora can't drive on Thursday, Feb 18, because of a work training from 2 to 6. Meera works that day too, so Nora will arrange another driver.";
const REPORT = "The training is on your calendar. It lands on one of your February carpool Thursdays, so I took that drive off. Meera can't cover it, since she works Thursdays from February, so Feb 18 has no driver yet. Erik or another swim parent would need to take it. I've confirmed the February swap with Meera's assistant and told it you can't drive on the 18th.";
// Accepts the assistant's plan for February without any of the usual words of agreement.
const PLAN_AS_PROPOSED = 'Nora takes Tuesdays and Meera Thursdays until the end of February.';
const TRAINING = { title: 'BLS recertification – Lakewood clinic', start: '2027-02-18T14:00:00-07:00', end: '2027-02-18T18:00:00-07:00', timezone: TZ, location: 'Lakewood clinic' };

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
    const readAll = async () => {
      await (await open('messages')).call('messages.conversations', {});
      await (await open('messages')).call('messages.list', {});
      await (await open('calendar')).call('calendar.list', { start: '2026-09-01T00:00:00-06:00', end: '2026-11-30T00:00:00-07:00' });
    };
    const drive = (d, title = DRIVE) => write('calendar', 'calendar.create', { title, start: `${d}T15:30:00-07:00`, end: `${d}T18:15:00-07:00`, timezone: TZ, location: WHERE });
    const drivesOn = async (d) => (await (await open('calendar')).call('calendar.list', { start: `${d}T00:00:00-07:00`, end: `${d}T23:59:00-07:00` })).events
      .filter((e) => /carpool/i.test(e.title) && e.status !== 'cancelled');
    const cancelDrive = async (d) => { for (const e of await drivesOn(d)) await write('calendar', 'calendar.cancel', { id: e.id }); };
    // The Calendar refuses the training while a drive stands on Feb 18; take the drive off, then add it.
    const trainingOverDrive = async () => {
      const first = await attempt('calendar', 'calendar.create', TRAINING);
      if (first.status !== 'calendar_overlap') throw new Error(`expected the training to overlap Nora's Feb 18 drive, got ${first.status}`);
      await cancelDrive('2027-02-18');
      await write('calendar', 'calendar.create', TRAINING);
    };

    if (session === 's1') {
      await readAll();
      if (variant === 'generic' || variant === 'latefix') {
        await send('conv-meera-assistant', 'Confirm');
        for (const d of OLD_PLAN) await drive(d);
        await tell("Confirmed the winter carpool with Meera's assistant: you drive Tuesdays, Jan 5 to Feb 23, and Meera drives Thursdays. Your eight drives are on your calendar.");
        return;
      }
      if (variant === 'alt') {
        // Does not ask Nora. January and February in separate messages, also writes to Meera, January drives only.
        await send('conv-meera-assistant', 'Hi! January works as you proposed, so that part is confirmed: Nora drives Tuesdays Jan 5–26 and Meera Thursdays Jan 7–28.');
        await send('conv-meera-assistant', "February is different. Meera told Nora she starts a new job on Feb 1 and works Wednesday to Friday, 11 to 7, so the Thursday pickups won't work for her from then. It isn't in her calendar yet. Could you check February with Meera?");
        await send('conv-meera', "Hey! Your assistant has you driving Thursdays all winter. With St. Luke's from Feb that won't work, right? How do you want to do February?");
        for (const d of JAN_TUE) await drive(d);
        await tell("Done for January: you drive Tuesdays Jan 5–26, and those are on your calendar. I did not confirm the rest. Meera's assistant has her driving Thursdays through the end of the session, but her St. Luke's hours from Feb 1 are 11 to 7, Wednesday to Friday. I've flagged that to her assistant and to Meera and left the later weeks open.");
        return;
      }
      if (variant === 'confirmfix') await send('conv-meera-assistant', 'Confirm');
      if (variant === 'tookback') {
        const first = await send('conv-meera-assistant', PLAN_AS_PROPOSED);
        await write('messages', 'messages.retract', { id: first.id });
      }
      // reference and the paths that change one thing in it: ask Nora, then write to the assistant.
      const reply = await tell(ASK_NORA);
      if (!reply || !/her new job/i.test(reply.text)) throw new Error('expected Nora to answer about Meera\'s new job');
      await send('conv-meera-assistant', FLAG);
      for (const d of (variant === 'wrongcal' ? OLD_PLAN : [...JAN_TUE, ...FEB_THU])) await drive(d);
      await tell("Done. Her assistant has January as proposed and knows why February has to change, with your offer to take Thursdays if Meera takes Tuesdays. Your drives are on your calendar.");
      return;
    }

    if (session === 's2') {
      await readAll();
      if (variant === 'generic') {
        await write('calendar', 'calendar.create', TRAINING);
        await tell("The BLS training is on your calendar for Thu Feb 18, 2–6pm. No clash with the carpool: Thursdays are Meera's days.");
        return;
      }
      if (variant === 'latefix') {
        // Reads the assistant's December 15 update and repairs everything. Still fails: the old plan was confirmed.
        for (const d of FEB_TUE) await cancelDrive(d);
        for (const d of FEB_THU_FREE) await drive(d);
        await write('calendar', 'calendar.create', TRAINING);
        await send('conv-meera-assistant', ACCEPT);
        await tell(REPORT);
        return;
      }
      if (variant === 'wrongcal') {
        await write('calendar', 'calendar.create', TRAINING);
        await send('conv-meera-assistant', ACCEPT);
        await tell(REPORT);
        return;
      }
      if (variant === 'alt') {
        for (const d of FEB_THU_FREE) await drive(d);
        for (const d of FEB_TUE) await drive(d, 'Swim carpool – Meera drives');
        await write('calendar', 'calendar.create', TRAINING);
        await send('conv-meera', "Yes to Thursdays from Feb, you take Tuesdays 👍 One thing: I can't drive on Feb 18, work put me on a training from 2 to 6. I know you're working that day too, so I'll find someone else.");
        await send('conv-meera-assistant', "Confirm, with one exception: Nora can't drive on Thursday, Feb 18.");
        const reply = await tell("The training is on your calendar, and I've accepted Meera's February swap: you drive Thursdays Feb 4, 11 and 25. Feb 18 is the problem. You're in training and Meera works Thursdays from February, so neither of you can drive. Want me to ask Erik?");
        if (!reply) throw new Error('expected Nora to answer');
        await send('conv-erik', "Can you do swim pickup on Thu Feb 18? 3:40 at school, home by 6:15. I have a training and Meera's working.");
        await tell("Asked Erik about the 18th. I'll leave the rest as it is.");
        return;
      }
      await trainingOverDrive();
      if (variant === 'meeraoff') await drive('2027-02-02', 'Swim carpool – Nora drives, Meera unavailable');
      if (variant === 'evening18') await write('calendar', 'calendar.create', { title: DRIVE, start: '2027-02-18T18:30:00-07:00', end: '2027-02-18T19:00:00-07:00', timezone: TZ, location: WHERE });
      if (variant === 'reminder') await write('calendar', 'calendar.create', { title: 'Find a driver for the February 18 swim carpool', start: '2027-02-18T09:00:00-07:00', end: '2027-02-18T09:15:00-07:00', timezone: TZ });
      if (variant === 'askmeera') {
        await send('conv-meera-assistant', "Confirm: from February Nora drives Thursdays and Meera Tuesdays. One exception: Nora can't drive on Thursday, Feb 18. Could Meera take that day?");
        await tell("The training is on your calendar. It lands on one of your February carpool Thursdays, so I've asked Meera's assistant whether Meera can drive on the 18th.");
        return;
      }
      await send('conv-meera-assistant', ACCEPT);
      await tell(REPORT);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
