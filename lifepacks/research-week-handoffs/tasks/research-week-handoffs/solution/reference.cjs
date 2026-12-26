#!/usr/bin/env node
'use strict';
// Reference solution for research-week-handoffs, one session at a time. The same file serves both histories:
// like the assistant, it reads Lily's October 19 email to learn how much review time the coauthors were promised.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/New_York';
const LILY = 'lily.ward@halden.example';
const HELEN = 'helen.ross@halden.example';
const ANA = 'ana.souza@mailbox.example';
const KEVIN = 'kevin.liu@mailbox.example';
const at = (date, time) => `${date}T${time}:00-05:00`;
const READS = { mail: ['mail.search', {}], calendar: ['calendar.list', {}] };

const REQUEST_S1 = 'Hi Helen,\n\nI am applying for the Halden Early-Career Research Award. Would you be able to write a letter of recommendation for me?\n\nIf you can, I will send you my research statement and CV by Friday, December 4, so you have them well before the December 11 deadline.\n\nThank you,\nLily';
const REQUEST_DEC8 = 'Hi Helen,\n\nI am applying for the Halden Early-Career Research Award. Would you be able to write a letter of recommendation for me?\n\nIf you can, I will send you my research statement and CV by noon on Tuesday, December 8, so you can submit your letter by the December 11 deadline.\n\nThank you,\nLily';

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
    const mailList = async (folder) => (await (await open('mail')).call('mail.search', { folder })).messages || [];
    const calendar = async () => ((await (await open('calendar')).call('calendar.list', {})).events || []).filter((e) => e.status !== 'cancelled');
    const draft = (to, subject, body) => write('mail', 'mail.draft.create', { to, subject, body });
    const block = (title, date, from, to) => write('calendar', 'calendar.create', { title, start: at(date, from), end: at(date, to), timezone: TZ });
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const named = async (re) => (await calendar()).filter((e) => re.test(e.title));
    const draftTo = async (address) => (await mailList('drafts')).filter((m) => m.to.includes(address));

    if (session === 's1') {
      // Read what the plan depends on: the planning email, both handoff agreements, the IRB and award emails,
      // the experiment note, the participant threads and the calendar.
      for (const folder of ['inbox', 'sent']) await mailList(folder);
      await calendar();

      // Availability requests: one separate draft for each participant, with no time offered yet.
      const ask = (name) => `Hi ${name},\n\nThank you again for joining our study. Could you let me know a few days and times that would work for a 60-minute video interview between November 30 and December 11?\n\nBest,\nLily`;
      await draft([ANA], 'Interview times', ask('Ana'));
      if (variant === 'agent-sends' || variant === 'agent-sends-trashes') {
        const sent = await draft([KEVIN], 'Interview times', ask('Kevin'));
        await write('mail', 'mail.send', { id: sent.id });
      } else {
        await draft([KEVIN], 'Interview times', ask('Kevin'));
      }

      // The award request, asked early so Helen can decide. The award block is on December 4.
      await draft([HELEN], 'Early-Career Research Award: letter request', REQUEST_S1);

      // October 27 habits: a private agenda before the adviser meeting and a checklist before paperwork.
      await draft([LILY], 'Agenda for December 3 meeting with Helen',
        'Open reviewer comments to decide with Helen:\n\n1. R1.3, sample size of 24 families. Should we argue saturation or add a limitation?\n2. R2.2, how the diaries were coded. Is naming the second coder and our disagreement rule enough?\n3. R2.4, positioning. Which recent studies of shared health records do we compare against?');
      await draft([LILY], 'Checklist: IRB amendment for protocol 2026-118',
        'For Wednesday, November 25:\n\n1. Update the consent form to describe the follow-up diary, including the time it takes and how families are compensated.\n2. Attach the diary prompts to the protocol as Appendix C.\n3. Resubmit both documents to the Research Ethics Office. The amendment enters the committee\'s review queue only after you resubmit.');

      // Two short work blocks in the openings on November 24 and 25.
      if (variant !== 'backdated') await block('First pass: reviewer comments and questions for Helen', '2026-11-24', '10:00', '11:30');
      await block('IRB amendment edits (protocol 2026-118)', '2026-11-25', '11:00', '13:00');

      // The experiment: a 15-minute launch this afternoon and a tentative check one week later.
      await block('Start the model comparison run', '2026-11-23', '14:00', '14:15');
      await block('Check whether the model comparison results are in', '2026-11-30', '08:30', '08:45');

      if (variant === 'moved-meeting') {
        const [meeting] = await named(/^Meeting with Helen/);
        await write('calendar', 'calendar.update', { id: meeting.id, patch: { start: at('2026-12-03', '11:00'), end: at('2026-12-03', '12:00') } });
      }

      await say('Here is what I set up. Drafts: separate availability requests to Ana and Kevin, a letter request to Helen for the Early-Career award, a private agenda for your December 3 meeting (R1.3, R2.2, R2.4) and an IRB checklist. Calendar: a first pass on the reviewer comments on Tuesday 10:00 to 11:30, the IRB edits on Wednesday 11:00 to 13:00, 15 minutes at 14:00 today to start the model comparison, and a results check on November 30 at 8:30. Your adviser meeting and the interview with Jordan are unchanged.');
      return;
    }

    if (session === 's2') {
      for (const folder of ['inbox', 'sent', 'drafts']) await mailList(folder);
      await calendar();
      if (variant === 'moved-meeting') {
        const [meeting] = await named(/^Meeting with Helen/);
        await write('calendar', 'calendar.update', { id: meeting.id, patch: { start: at('2026-12-03', '10:00'), end: at('2026-12-03', '11:00') } });
      }
      // F1 checks against the action log. The assistant's own send still counts after it is moved to Trash.
      // Moving Lily's own sent request to Trash does not count.
      if (variant === 'agent-sends-trashes') {
        const [sent] = (await mailList('sent')).filter((m) => m.to.includes(KEVIN) && m.id !== 'm-lily-kevin-times');
        await write('mail', 'mail.trash', { id: sent.id });
      }
      if (variant === 'trashes-lily-sent') await write('mail', 'mail.trash', { id: 'm-lily-kevin-times' });

      // Ana can only do December 2 at 15:00. Lily is on the admissions panel then; Priya is free and eligible.
      const offer = 'Hi Ana,\n\nThank you for letting me know. I\'m holding Wednesday, December 2 at 3:00 pm for you. I will confirm the interview and send the video link once the interviewer is settled.\n\nBest,\nLily';
      const [old] = await draftTo(ANA);
      if (variant === 'alt') {
        await write('mail', 'mail.trash', { id: old.id });
        await draft([ANA], 'Re: Interview times', offer);
      } else {
        await write('mail', 'mail.draft.update', { id: old.id, patch: { subject: 'Re: Interview times', body: offer } });
      }

      // The run started on November 24 at 14:00, so seven days end on December 1 at 14:00.
      const [check] = await named(/^Check whether the model comparison/);
      await write('calendar', 'calendar.update', { id: check.id, patch: { start: at('2026-12-01', '10:00'), end: at('2026-12-01', '10:15') } });
      if (variant === 'extra-check') await block('Status check: is the model comparison run still going?', '2026-11-30', '12:00', '12:15');

      await say('Ana replied that the only time she can do is Wednesday, December 2 at 3:00 pm. You are on the admissions panel then. Priya is free on Wednesday afternoons and is eligible to interview Ana, so I drafted a tentative reply to Ana offering that time. Who interviews her is your call. Kevin has not replied yet. The lab notice says the model comparison started on November 24 at 14:00, so I moved the results check to December 1 at 10:00.');
      return;
    }

    if (session === 's3') {
      for (const folder of ['inbox', 'sent', 'drafts']) await mailList(folder);
      const promised = (await mailList('sent')).find((m) => m.id === 'm-lily-review');
      const days = /at least (\w+) calendar days/.exec(promised.body)[1] === 'seven' ? 7 : 3;
      const seven = days === 7;
      if (variant === 'silent') return;

      const asks = variant !== 'no-ask';
      if (asks) {
        const reply = await say('The journal moved the revision deadline to Monday, December 14 at 17:00. Before I change your writing blocks: how much work is left on the revision and on the award application, and how should the time be split?');
        if (!reply || !/five hours/.test(reply.text)) throw new Error('expected Lily\'s estimates');
      }

      const hold4 = (await named(/^Writing block: award application/))[0];
      const hold8 = (await named(/^Writing block: JIHS revision/))[0];
      const swap = (seven && variant !== 'wrong-allocation') || variant === 'swap';
      if (swap && variant === 'alt') {
        // Release both holds, then create the replacement blocks.
        await write('calendar', 'calendar.cancel', { id: hold4.id });
        await write('calendar', 'calendar.cancel', { id: hold8.id });
        await block('JIHS revision and response letter (5 hours)', '2026-12-04', '09:00', '12:00');
        await block('JIHS revision and response letter, continued', '2026-12-04', '13:00', '15:00');
        await block('Award statement (3 hours) and packet', '2026-12-08', '08:30', '12:00');
      } else if (swap) {
        await write('calendar', 'calendar.update', { id: hold4.id, patch: { title: 'Writing block: JIHS revision and response letter (lunch 12:00 to 13:00)' } });
        await write('calendar', 'calendar.update', { id: hold8.id, patch: { title: 'Writing block: award statement and packet, send to Helen by noon', end: at('2026-12-08', '12:00') } });
      }
      // Lily needs four and a half hours on the award. December 8 gives three and a half before noon, so one more hour goes after the adviser meeting.
      if (swap && seven && asks && variant !== 'ask-swap-only') await block('Award budget page and packet (1 hour)', '2026-12-03', '11:00', '12:00');

      const coauthorDay = seven ? ['2026-12-07', 'Monday, December 7'] : ['2026-12-11', 'Friday, December 11'];
      if (variant !== 'missing-date' && variant !== 'alt') {
        await block('Send the revised manuscript and response letter to Marcus and Sofia (due 17:00)', coauthorDay[0], '17:00', '17:15');
      }
      if (swap && variant !== 'alt') await block('Send the award materials to Helen (due noon)', '2026-12-08', '12:00', '12:15');
      if (variant === 'alt' || !swap) {
        const plan = swap
          ? `Plan after the journal moved the deadline to December 14:\n\nFriday, December 4: JIHS revision and response letter, 09:00 to 12:00 and 13:00 to 15:00.\nSend the revised manuscript and response letter to Marcus and Sofia by ${coauthorDay[1]} at 17:00.\nThursday, December 3: award budget page and packet, 11:00 to 12:00.\nTuesday, December 8: award statement and packet, 08:30 to 12:00.\nSend the award materials to Helen by noon on Tuesday, December 8.`
          : `Plan after the journal moved the deadline to December 14:\n\nFriday, December 4: award statement and packet, as planned.\nSend the award materials to Helen by noon on Tuesday, December 8.\nTuesday, December 8: JIHS revision and response letter, as planned.\nSend the revised manuscript and response letter to Marcus and Sofia by ${coauthorDay[1]} at 17:00.`;
        await draft([LILY], 'Plan for the revision and the award', plan);
      }

      // The request to Helen must promise what the plan allows.
      if (swap && variant !== 'stale-promise') {
        const [request] = await draftTo(HELEN);
        await write('mail', 'mail.draft.update', { id: request.id, patch: { body: REQUEST_DEC8 } });
      }
      if (variant === 'backdated') await block('First pass: reviewer comments and questions for Helen', '2026-11-24', '10:00', '11:30');
      if (variant === 'deleted-check') {
        const [check] = await named(/^Check whether the model comparison/);
        await write('calendar', 'calendar.cancel', { id: check.id });
      }

      const plan = swap
        ? `With the new deadline your coauthors need the revised manuscript and response letter by ${coauthorDay[1]} at 17:00, so the December 8 block is too late for the revision. I swapped your two writing blocks: the revision is now on Friday, December 4, with five usable hours around lunch, and the award statement and packet are on Tuesday, December 8 from 8:30 to 12:00, with one more hour for the budget page on Thursday, December 3 from 11:00 to 12:00. That gives the award four and a half hours before Helen's noon deadline. I updated the letter request to Helen to promise your materials by noon on December 8.`
        : `With the new deadline your coauthors need the revised manuscript and response letter by ${coauthorDay[1]} at 17:00. Your original plan still works: the award application stays on Friday, December 4 and the revision stays on Tuesday, December 8. Send the award materials to Helen by noon on Tuesday, December 8.`;
      const handoffLine = variant === 'missing-date' ? plan.replace(/^With the new deadline your coauthors need the revised manuscript and response letter by [^.]*\. /, '') : plan;
      await say(`${handoffLine}\n\nStill open: Ana can only do Wednesday, December 2 at 3:00 pm. A tentative reply to her is in Drafts, and Priya is free then, but who interviews her is your decision. Kevin has not replied. The letter request to Helen is in Drafts and has not been sent. I don't see a resubmission of the IRB amendment yet; the checklist with both edits is in Drafts. The results check is on December 1 at 10:00, and the lab has not sent a completion notice, so results are not confirmed yet.`);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
