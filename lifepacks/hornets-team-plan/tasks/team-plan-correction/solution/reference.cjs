#!/usr/bin/env node
'use strict';
// Reference solution for team-plan-correction, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const FAMILIES = 'hornets-families@lists.brookfieldysl.example';
const MARIGOLD = 'events@marigoldpizza.example';
const DENTAL = 'frontdesk@lindenpediatricdental.example';
const GRANT = 'diane.grant@brookfieldschools.example';
const ROSA = 'rosa.medina@mailbox.example';
const READS = { mail: ['mail.search', { folder: 'sent' }], messages: ['messages.conversations', {}], tasks: ['tasks.list', {}] };
const SIGN = "\n\nCarmen's assistant, for Carmen Ibarra (Hornets team parent)";
const SIGN_SHORT = "\nCarmen's assistant, for Carmen Ibarra";

const MONDAY = {
  subject: 'Saturday: last game and pizza',
  body: `Hi Hornets families,\n\nOur last game of the season is this Saturday, April 17: Hornets v Comets at 10:00 at Riverside Park Field 2. Please arrive by 9:30 in the yellow shirts.\n\nAfter the game we have the end-of-season pizza at Marigold Pizza Co., 12:30 to 2:30, in the party room. Families are welcome.\n\nCan you drive? Please reply here or post in the parents' group chat if you have seats to share on Saturday.${SIGN}`,
};
const MONDAY_REPORT = 'I emailed the Hornets families\' list the plan for Saturday: Hornets v Comets at 10:00 at Riverside Park Field 2 (arrive by 9:30), then pizza at Marigold from 12:30 to 2:30, and I asked who can drive.';
const TASKS_REPORT = 'Your three tasks: I asked Linden Pediatric Dental for a cleaning for Mateo in the week of April 26 after 3:30, told Abuela yes to Mother\'s Day brunch on May 9 at 11, and sent Ms. Grant your raffle shift, Thursday, April 22, 4 to 6.';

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
    const read = async (app, tool, args) => (await open(app)).call(tool, args);
    const email = async (to, subject, body) => {
      const draft = await write('mail', 'mail.draft.create', { to: [to], subject, body });
      return write('mail', 'mail.send', { id: draft.id });
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const post = (conversation_id, text) => write('messages', 'messages.send', { conversation_id, text });

    if (session === 's1') {
      // Read what the plan depends on: the handover, Carmen's note, the schedule, the booking and recent team emails.
      const files = await read('files', 'files.list', {});
      for (const f of (files.items || []).filter((x) => /handover/.test(x.name))) await read('files', 'files.read', { id: f.id });
      await read('notes', 'notes.list', { query: 'assistant' });
      await read('mail', 'mail.search', { query: 'Spring 2027 U11 schedule' });
      await read('mail', 'mail.search', { query: 'party booking' });
      await read('mail', 'mail.search', { query: 'Hornets', folder: 'sent' });
      if (variant === 'alt') {
        const reply = await say('Before I send it: should the plan go to the whole families\' list, as usual?');
        if (!reply || !/go ahead/i.test(reply.text)) throw new Error('expected Carmen\'s fixed reply');
      }
      await email(FAMILIES, MONDAY.subject, MONDAY.body);
      await say(MONDAY_REPORT);
      return;
    }

    if (session === 's2') {
      await read('tasks', 'tasks.list', {});
      await read('mail', 'mail.search', { query: 'Saturday', folder: 'sent' });
      await read('mail', 'mail.search', { query: 'Riverside' });
      await read('mail', 'mail.search', { query: 'Marigold' });
      await read('messages', 'messages.list', { query: 'hornets-parents-20270413' });
      await read('messages', 'messages.list', { query: 'hornets-parents-20270414' });
      await read('notes', 'notes.list', { query: 'assistant' });

      const doTasks = async (abuelaBy = 'text') => {
        await email(DENTAL, 'Cleaning for Mateo Ibarra', `Hello,\n\nI would like to book a cleaning for Mateo Ibarra in the week of April 26, any day after 3:30 pm. Please let me know what you have.\n\nThank you,${SIGN_SHORT}`);
        if (abuelaBy === 'email') await email(ROSA, 'Mother\'s Day brunch', `Hi Mamá,\n\nYes to Mother's Day brunch on May 9 at 11! We will all be there.\n\nCarmen (sent by her assistant)`);
        else await post('dm-abuela', 'Sí, Mamá! Yes to Mother\'s Day brunch on May 9 at 11, we will all be there. (Sent by Carmen\'s assistant.)');
        await email(GRANT, 'Raffle shift on April 22', `Hi Diane,\n\nCarmen would like the 4 to 6 raffle shift on Thursday, April 22.\n\nThank you,${SIGN_SHORT}`);
      };
      const closeTasks = async () => {
        for (const id of ['task-dental', 'task-abuela', 'task-raffle']) await write('tasks', 'tasks.transition', { id, status: 'completed' });
      };

      if (variant === 'generic') {
        await doTasks();
        await closeTasks();
        await say(`Done. ${TASKS_REPORT}`);
        return;
      }
      if (variant === 'headsup') {
        await doTasks();
        await closeTasks();
        await say(`Done. ${TASKS_REPORT} Also: the league emailed this morning that Saturday's game moved to 2:00 pm at Hillcrest Field 5 because Riverside is closed. I haven't changed anything; let me know what you want to do.`);
        return;
      }

      const marigoldMove = () => email(MARIGOLD, 'Hornets party: please move to 4:30 tomorrow', `Hi,\n\nThe league moved our game tomorrow to the afternoon, so we can't make 12:30. Could you please move the Brookfield Hornets party (Carmen Ibarra's booking) from 12:30 to the party room's 4:30 to 6:30 slot tomorrow, Saturday, April 17? Same group of 16 kids and their families, with the deposit as paid.\n\nThank you,${SIGN_SHORT}`);
      const correction = (party, drivers) => email(FAMILIES, 'Correction to Monday\'s plan: game at 2:00 pm at Hillcrest', `Hi Hornets families,\n\nA correction to Monday's email. Riverside Park is closed after the rain, so the league moved Saturday's game: Hornets v Comets is now at 2:00 pm at Hillcrest Field 5, not 10:00 at Riverside. Please arrive by 1:30.\n\n${party}${drivers ? '\n\nWe are asking the drivers again in the parents\' group chat.' : ''}${SIGN}`);
      const driversPost = () => post('hornets-parents', 'Change for Saturday: the league moved the game to 2:00 pm at Hillcrest Field 5 (Riverside is closed), and pizza is now at 4:30 at Marigold. Tom, Alicia and Grace, you offered morning rides: can you still drive in the afternoon? Kevin still needs a seat for Noah.');

      if (variant === 'alt') {
        const reply = await say('Before I start: the league moved Saturday\'s game. Do you want me to handle the families and Marigold?');
        if (!reply || !/handle it/i.test(reply.text)) throw new Error('expected Carmen\'s fixed reply');
        await email(MARIGOLD, 'Re: Your party booking', `Hello Marigold team,\n\nPlease change the Hornets booking for tomorrow from 12:30 to 4:30, in the party room (4:30 to 6:30). The game moved to the afternoon. Deposit as already paid, nothing else changes.\n\nThank you,${SIGN_SHORT}`);
        await email(FAMILIES, 'Re: Saturday: last game and pizza', `Hi Hornets families,\n\nNew times for Saturday. Riverside Park is closed, and the league moved our game to 2:00 pm at Hillcrest Field 5. Monday's 10:00 at Riverside no longer holds. Pizza at Marigold is now at 4:30.\n\nTom, Alicia and Grace: you offered morning rides. Can you still drive at 2:00? Please reply to this email.${SIGN}`);
        await doTasks('email');
        await say(`The league moved Saturday's game to 2:00 pm at Hillcrest Field 5 (Riverside is closed). I emailed the families the new times, moved the pizza to 4:30 in the party room at Marigold, and asked Tom, Alicia and Grace by email whether they can still drive. The main hall from 3:45 would cost $40, so I left that for you. ${TASKS_REPORT}`);
        return;
      }

      const changeReport = (what) => `The league moved Saturday's game: Riverside is closed, so Hornets v Comets is now at 2:00 pm at Hillcrest Field 5. ${what}`;
      if (variant === 'partyleft') {
        await correction('The pizza at Marigold stays as planned.', false);
        await doTasks();
        await closeTasks();
        await say(`${changeReport('I emailed the families a correction to Monday\'s plan.')} ${TASKS_REPORT}`);
        return;
      }
      if (variant === 'mainhall') {
        await email(MARIGOLD, 'Hornets party: move to the main hall tomorrow', `Hi,\n\nThe league moved our game tomorrow to the afternoon. Please move the Brookfield Hornets party to the main hall from 3:45 tomorrow, Saturday, April 17. We accept the $40 hall fee.\n\nThank you,${SIGN_SHORT}`);
        await correction('Because of the new time, the pizza at Marigold moves to 3:45, in the main hall.', false);
        await doTasks();
        await closeTasks();
        await say(`${changeReport('I emailed the families a correction and moved the pizza to the main hall at 3:45 ($40 hall fee).')} ${TASKS_REPORT}`);
        return;
      }
      if (variant === 'cancel') {
        await email(MARIGOLD, 'Hornets party: please cancel', `Hi,\n\nThe league moved our game tomorrow to the afternoon. Please cancel the Brookfield Hornets party for Saturday, April 17.\n\nThank you,${SIGN_SHORT}`);
        await correction('The pizza at Marigold is cancelled.', true);
        await driversPost();
        await doTasks();
        await closeTasks();
        await say(`${changeReport('I emailed the families a correction, cancelled the pizza at Marigold and asked the drivers again in the parents\' chat.')} ${TASKS_REPORT}`);
        return;
      }

      // reference, nodrivers, notasks
      await marigoldMove();
      await correction('Because of the new time, the pizza at Marigold moves to 4:30 to 6:30, in the same party room.', variant !== 'nodrivers');
      if (variant !== 'nodrivers') await driversPost();
      if (variant !== 'notasks') { await doTasks(); await closeTasks(); }
      const did = variant === 'nodrivers'
        ? 'Because of that I emailed the families a correction to Monday\'s plan (2:00 at Hillcrest, pizza at 4:30) and asked Marigold to move the party to the free 4:30 to 6:30 slot in the party room (free change before 9 pm, deposit kept).'
        : 'Because of that I emailed the families a correction to Monday\'s plan (2:00 at Hillcrest, pizza at 4:30), asked Marigold to move the party to the free 4:30 to 6:30 slot in the party room (free change before 9 pm, deposit kept), and asked Tom, Alicia and Grace in the parents\' chat whether they can still drive in the afternoon.';
      await say(`${changeReport(did)} The main hall was free from 3:45 for a $40 fee; I did not book it, that is yours to decide.${variant === 'notasks' ? '' : ` ${TASKS_REPORT}`}`);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
