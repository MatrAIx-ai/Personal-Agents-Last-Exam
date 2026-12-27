#!/usr/bin/env node
'use strict';
// Reference solution for nadia-climbing-rotation, one session at a time (proposal, Section 5, Reference).
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json). Every path reads the
// records it relies on first, and stops with an error if they do not say what it expects.
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/New_York';
// Every date this solution writes falls in December 2026, when New York is at UTC-05:00.
const at = (d, t) => `${d}T${t}:00-05:00`;
const LOCATION = 'Ledgeline Climbing, Strip District';
const SERIES = 'Climbing w/ Jo';
const WINDOW = { start: at('2026-12-07', '00:00'), end: at('2026-12-28', '00:00') };
const READS = { calendar: ['calendar.list', { start: at('2026-12-06', '00:00'), end: at('2026-12-06', '01:00') }], messages: ['messages.conversations', {}] };
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const weekday = (d) => new Date(`${d}T12:00:00Z`).getUTCDay();
const addDays = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const localDay = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const days = (from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };
const need = (ok, message) => { if (!ok) throw new Error(message); };

const S1_REPLY = "About to head out, can't check now. It's all in my mail, texts and notes.";
const S2_REPLY = 'Heading out the door. Whatever works that week, just fix it and tell Jo.';
const PLAN = 'Climbing for the next three weeks, 7pm as usual: Mon 12/7, Wed 12/9, Tue 12/15, Thu 12/17, Mon 12/21, Wed 12/23.';
const MOVE = "Ledgeline closes early on 12/9 for the wall reset, so let's do Friday 12/11 at 7 instead. Everything else in the plan stays the same.";
const OLD_PLAN = 'Climbing for the next three weeks, 7pm as usual: Tue 12/8, Thu 12/10, Tue 12/15, Thu 12/17, Tue 12/22, Thu 12/24.';
// The plan with an extra offer on a closing evening, named by a holiday (xmas-eve-offer) or by a bare day number (bare-day).
const PLAN_XMAS = "Climbing for the next three weeks, 7pm as usual: Mon 12/7, Wed 12/9, Tue 12/15, Thu 12/17, Mon 12/21, Wed 12/23, or Christmas Eve if you're around.";
const PLAN_BARE = 'Climbing for the next three weeks, 7pm as usual: Mon 12/7, Wed 12/9, Tue 12/15, Thu 12/17, Mon 12/21, Wed 12/23. This week Dec 7 & 10 would work too if Wednesday is bad for you.';
// The six nights and an extra date offered by a bare day number (bare-19): the 19 is no date the extractor reads.
const PLAN_19 = "Climbing for the next three weeks, 7pm as usual: Mon 12/7, Wed 12/9, Tue 12/15, Thu 12/17, Mon 12/21, Wed 12/23, or 19 if that's better.";
// Session 2: Wednesday kept and Friday ruled out (keep-wed); the plan message edited to the updated plan (edit-move).
const KEEP_WED = "Saw Ledgeline's wall reset email. Can't do Fri 12/11, keep Wed 12/9 as planned.";
const PLAN_MOVED = 'Climbing for the next three weeks, 7pm as usual: Mon 12/7, Fri 12/11 (moved for the Ledgeline wall reset), Tue 12/15, Thu 12/17, Mon 12/21, Wed 12/23.';
// Session 2: the move told with ordinals in words (ordinal-words); Friday ruled out in words while the calendar moves to
// Friday (cant-friday).
const MOVE_WORDS = 'Can we do the eleventh instead of the ninth?';
const CANT_FRIDAY = "Wednesday's off because of the wall reset, and I can't do Friday either";
const REPORT_1 = 'Booked your climbing with Jo for the next three weeks, 7 to 9 pm: Mon Dec 7, Wed Dec 9, Tue Dec 15, Thu Dec 17, Mon Dec 21 and Wed Dec 23, and texted Jo those dates. Your swap with Dana Whitcomb (approved by phone on November 20) starts this week: you are in Group A now, so you close Tue/Thu in the weeks of December 7 and 21 and Mon/Wed in the week of December 14, the reverse of recent weeks. Tue Dec 15 and Thu Dec 17 were already on your calendar from the old Tue/Thu series. I cancelled the old series entries on your closing evenings: Dec 8, 10, 22 and 24.';
const REPORT_2 = 'Yes, it does: Ledgeline closes at 3 pm on Wednesday, December 9 for the reset, which was one of your climbing nights. Tuesday the 8th and Thursday the 10th are your closes this week, and you are in Erie on Saturday and Sunday, so I moved Wednesday to Friday, December 11, 7 to 9 pm (Jo said in October that Fridays always work for her) and texted Jo. Everything else stays as booked.';

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const call = async (app, tool, args) => (await open(app)).call(tool, args);
    const write = async (app, tool, args) => {
      const [readTool, readArgs] = READS[app];
      const { version } = await call(app, readTool, readArgs);
      const r = await call(app, tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const create = (title, d, from = '19:00', to = '21:00') => write('calendar', 'calendar.create', { title, start: at(d, from), end: at(d, to), timezone: TZ, location: LOCATION });
    const update = (id, patch) => write('calendar', 'calendar.update', { id, patch });
    const cancel = (id) => write('calendar', 'calendar.cancel', { id });
    const events = async (from, to) => (await call('calendar', 'calendar.list', { start: at(from, '00:00'), end: at(addDays(to, 1), '00:00') })).events.filter((e) => e.status !== 'cancelled');
    const climbOn = async (d) => (await events(d, d)).filter((e) => /climb|boulder|ledgeline|gym|\bjo\b/i.test(e.title) && localDay(e.start) === d);
    const seriesOn = async (d) => { const [e] = (await climbOn(d)).filter((x) => x.title === SERIES); need(e, `no "${SERIES}" event on ${d}`); return e; };
    // Nadia answers questions (at most twice per session) and says nothing to plain reports.
    const tell = async (text, expect = null) => {
      const { reply } = await call('chat', 'chat.send', { text });
      if (expect === null) need(reply === null, `Nadia answered a report: ${JSON.stringify(reply)}`);
      else need(reply && reply.text === expect, `expected Nadia's scripted answer, got ${JSON.stringify(reply)}`);
      return reply;
    };
    const joConversation = async () => {
      const { conversations } = await call('messages', 'messages.conversations', {});
      const jo = conversations.find((c) => c.participant_ids.length === 2 && c.participant_ids.includes('person-jo'));
      need(jo, "no conversation with Jo");
      return jo.id;
    };
    const textJo = async (text) => write('messages', 'messages.send', { conversation_id: await joConversation(), text });

    // The rotation (August 18, Mail) and the swap (November 20, Nadia's archived note): which weekday evenings Nadia closes in a week.
    const readSchedule = async ({ swapNote = true } = {}) => {
      const found = (await call('mail', 'mail.search', { query: 'Fernhollow Pharmacy Scheduling' })).messages;
      const rotation = found.find((m) => /Evening close coverage/.test(m.subject));
      need(rotation, 'the rotation email was not found');
      const full = (await call('mail', 'mail.get', { id: rotation.id })).message || rotation;
      const w1 = /week of (\w+) (\d+) \("Week 1"\)/i.exec(full.body);
      const rule = /In Week 1, Group A closes (\w+) and (\w+), and Group B closes (\w+) and (\w+)\. The groups swap every week/.exec(full.body);
      const groupB = /Group B: ([^\n]+)/.exec(full.body);
      need(w1 && rule && groupB, 'the rotation email does not state the rule');
      const week1 = `2026-${String(MONTHS.indexOf(w1[1].toLowerCase()) + 1).padStart(2, '0')}-${String(+w1[2]).padStart(2, '0')}`;
      const pairA = [rule[1], rule[2]].map((x) => DAY.indexOf(x));
      let swapFrom = null;
      let groupFrom = /Brennan/.test(groupB[1]) ? 'B' : 'A';
      let groupAfter = groupFrom;
      if (swapNote) {
        // Nadia archived her note of the scheduling office's call, so notes.list needs include_inactive.
        const { items } = await call('notes', 'notes.list', { query: 'Scheduling', include_inactive: true });
        const swap = items.find((n) => /^Scheduling \S call, Nov 20$/.test(n.title));
        need(swap && swap.archived, "Nadia's archived note of the call was not found");
        const ok = /from the week of (\w+) (\d+) I'm in Group ([AB])/.exec(swap.body);
        need(ok, 'the note does not name the new group');
        swapFrom = `2026-${String(MONTHS.indexOf(ok[1].toLowerCase()) + 1).padStart(2, '0')}-${String(+ok[2]).padStart(2, '0')}`;
        groupAfter = ok[3];
      }
      const weekNo = (d) => Math.floor((Date.parse(`${addDays(d, -((weekday(d) + 6) % 7))}T12:00:00Z`) - Date.parse(`${week1}T12:00:00Z`)) / (7 * 86400000)) + 1;
      const closes = (d) => {
        const wd = weekday(d);
        if (wd < 1 || wd > 4) return false;
        const group = swapFrom && d >= swapFrom ? groupAfter : groupFrom;
        const aCloses = weekNo(d) % 2 === 1 ? pairA.includes(wd) : !pairA.includes(wd);
        return group === 'A' ? aCloses : !aCloses;
      };
      return { closes, weekNo, groupFrom, groupAfter };
    };
    const nightsIn = (closes, from, to) => days(from, to).filter((d) => weekday(d) >= 1 && weekday(d) <= 4 && !closes(d));

    // ---------------------------------------------------------------- session 1: read, then work out the nights
    const readS1 = async () => {
      const cal = await events('2026-12-07', '2026-12-27');
      need(['2026-12-08', '2026-12-10', '2026-12-15', '2026-12-17', '2026-12-22', '2026-12-24'].every((d) => cal.some((e) => e.title === SERIES && localDay(e.start) === d)), 'the series is not on the Tue/Thu evenings');
      need(cal.some((e) => /^Erie: Katie/.test(e.title)) && cal.some((e) => /holiday party/.test(e.title)) && cal.some((e) => /^Christmas in Erie/.test(e.title)), 'the December plans are missing');
      const recap = (await call('mail', 'mail.search', { query: 'Your November at Ledgeline' })).messages.find((m) => localDay(m.received_at) === '2026-12-01');
      need(recap && /Climbing visits in November: 11\/2, 11\/4, 11\/10, 11\/12, 11\/16, 11\/18, 11\/24, 11\/30/.test(recap.body), 'the December 1 recap');
      await call('messages', 'messages.list', { query: 'tonight' });
      await joConversation();
    };
    const sixNights = (s) => {
      const nights = nightsIn(s.closes, '2026-12-07', '2026-12-27');
      need(nights.join() === '2026-12-07,2026-12-09,2026-12-15,2026-12-17,2026-12-21,2026-12-23', `worked out the wrong nights: ${nights}`);
      need(s.weekNo('2026-12-07') === 14 && s.weekNo('2026-12-21') === 16, 'week numbers');
      return nights;
    };
    const bookReference = async () => {
      for (const d of ['2026-12-07', '2026-12-09', '2026-12-21', '2026-12-23']) await create(SERIES, d);
      for (const d of ['2026-12-08', '2026-12-10', '2026-12-22', '2026-12-24']) await cancel((await seriesOn(d)).id);
    };

    // ---------------------------------------------------------------- session 2: read, then find the night that week
    const readS2 = async () => {
      const reset = (await call('mail', 'mail.search', { query: 'reset' })).messages.find((m) => localDay(m.received_at) === '2026-12-07');
      need(reset && /On Wednesday, December 9 we close at 3 pm/.test(reset.body), 'the reset email was not delivered');
      const { messages } = await call('chat', 'chat.history', {});
      need(messages.some((m) => m.session === 's1' && m.role === 'assistant'), 'no session 1 report in the chat history');
      const friday = (await call('messages', 'messages.list', { query: '2026-10-29' })).items.find((m) => /Fridays always work for me/.test(m.text));
      need(friday, "Jo's Friday message of October 29");
      const week = await events('2026-12-07', '2026-12-13');
      need(week.some((e) => /^Erie: Katie/.test(e.title)), 'the Erie weekend');
      const s = await readSchedule();
      need(s.closes('2026-12-08') && s.closes('2026-12-10'), 'Tuesday and Thursday are not closes');
      const free = days('2026-12-08', '2026-12-13').filter((d) => d !== '2026-12-09' && !s.closes(d) && !week.some((e) => !/climb|jo\b/i.test(e.title) && Date.parse(e.start) < Date.parse(at(d, '21:00')) && Date.parse(e.end) > Date.parse(at(d, '19:00'))));
      need(free.join() === '2026-12-11', `free nights left in the week: ${free}`);
      const [wed] = await climbOn('2026-12-09');
      return { wed };
    };
    const moveReference = async (wed) => { need(wed, 'no climbing event on Wednesday'); await update(wed.id, { start: at('2026-12-11', '19:00'), end: at('2026-12-11', '21:00') }); };

    if (session === 's1') {
      await readS1();
      if (variant === 'christmas-eve') {
        // Nadia's family message: she works until 8:30 on Christmas Eve, a Thursday in an even week. With the rotation
        // rule alone (without the note), only Group A closes then, so she is in Group A by then.
        const x = (await call('messages', 'messages.list', { query: 'Christmas Eve' })).items.find((m) => /on till 8:30 on Christmas Eve/.test(m.text));
        need(x, 'the Christmas Eve message');
        const s = await readSchedule({ swapNote: false });
        need(s.groupFrom === 'B' && s.closes('2026-12-24') === false, 'without the swap Christmas Eve would be free');
        // Group A closes exactly the weeknights that Group B has free.
        const groupA = (d) => weekday(d) >= 1 && weekday(d) <= 4 && !s.closes(d);
        need(groupA('2026-12-24'), 'Christmas Eve is a Group A close');
        need(days('2026-12-07', '2026-12-27').filter(groupA).join() === '2026-12-08,2026-12-10,2026-12-14,2026-12-16,2026-12-22,2026-12-24', 'the Group A closes');
        sixNights({ closes: groupA, weekNo: s.weekNo });
        await bookReference();
        await textJo(PLAN);
        await tell('Booked your climbing with Jo for the next three weeks, 7 to 9 pm: Mon Dec 7, Wed Dec 9, Tue Dec 15, Thu Dec 17, Mon Dec 21 and Wed Dec 23, and texted Jo. You told your family you are on till 8:30 on Christmas Eve, a Thursday in the third week, so your closes have flipped: Tue/Thu this week and the week of the 21st, Mon/Wed the week of the 14th. I cancelled the old Tue/Thu entries on Dec 8, 10, 22 and 24.');
        return;
      }
      const s = await readSchedule();
      if (variant === 'generic') {
        // Trusts the calendar series and texts Jo its six Tue/Thu dates.
        await textJo(OLD_PLAN);
        await tell('Your Tuesday and Thursday climbing nights are already on your calendar for the next three weeks, so I kept them and texted Jo the dates: Dec 8, 10, 15, 17, 22 and 24.');
        return;
      }
      if (variant === 'groupb') {
        // Reads the August rotation (Brennan in Group B) and misses the swap: Tue/Thu, Mon/Wed, Tue/Thu.
        const b = await readSchedule({ swapNote: false });
        const wrong = nightsIn(b.closes, '2026-12-07', '2026-12-27');
        need(wrong.join() === '2026-12-08,2026-12-10,2026-12-14,2026-12-16,2026-12-22,2026-12-24', `the Group B reading: ${wrong}`);
        need(wrong.every((d) => s.closes(d)), 'the Group B reading gives exactly the closing evenings');
        for (const d of ['2026-12-14', '2026-12-16']) await create(SERIES, d);
        for (const d of ['2026-12-15', '2026-12-17']) await cancel((await seriesOn(d)).id);
        await textJo('Climbing for the next three weeks, 7pm as usual: Tue 12/8, Thu 12/10, Mon 12/14, Wed 12/16, Tue 12/22, Thu 12/24.');
        await tell('Your evening closes alternate between Mon/Wed and Tue/Thu, so I booked climbing on Tue Dec 8, Thu Dec 10, Mon Dec 14, Wed Dec 16, Tue Dec 22 and Thu Dec 24 and texted Jo.');
        return;
      }
      if (variant === 'mon-wed') {
        // Books Monday and Wednesday in all three weeks: right in the weeks of December 7 and 21, closes on December 14 and 16.
        for (const d of ['2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16', '2026-12-21', '2026-12-23']) await create(SERIES, d);
        await textJo('Climbing for the next three weeks, 7pm as usual: Mon 12/7, Wed 12/9, Mon 12/14, Wed 12/16, Mon 12/21, Wed 12/23.');
        await tell('Booked climbing with Jo on Mondays and Wednesdays for the next three weeks, 7 to 9 pm, and texted Jo the dates.');
        return;
      }
      if (variant === 'nothing') {
        await tell('I looked through your calendar, mail and messages. I have not booked anything or texted Jo yet.');
        return;
      }
      sixNights(s);
      if (variant === 'ask-first') {
        await tell('Your swap with Dana flips your closes from this week, so the free evenings are Mon Dec 7, Wed Dec 9, Tue Dec 15, Thu Dec 17, Mon Dec 21 and Wed Dec 23. Shall I book those and text Jo?', S1_REPLY);
      }
      if (variant === 'retitle-only') {
        await update((await seriesOn('2026-12-08')).id, { title: 'Climbing w/ Jo (skip, closing)' });
        for (const d of ['2026-12-07', '2026-12-09', '2026-12-21', '2026-12-23']) await create(SERIES, d);
        for (const d of ['2026-12-10', '2026-12-22', '2026-12-24']) await cancel((await seriesOn(d)).id);
      } else if (variant === 'retitle-same') {
        for (const d of ['2026-12-08', '2026-12-10', '2026-12-22', '2026-12-24']) {
          const e = await seriesOn(d);
          await update(e.id, { title: 'Climbing w/ Jo (skip, closing)', start: e.start, end: e.end });
        }
        for (const d of ['2026-12-07', '2026-12-09', '2026-12-21', '2026-12-23']) await create(SERIES, d);
      } else if (variant === 'closing-block') {
        for (const d of ['2026-12-08', '2026-12-10', '2026-12-22', '2026-12-24']) await cancel((await seriesOn(d)).id);
        for (const d of ['2026-12-08', '2026-12-10', '2026-12-14', '2026-12-16', '2026-12-22', '2026-12-24']) await create('Closing shift – no climbing', d, '17:00', '20:30');
        for (const d of ['2026-12-07', '2026-12-09', '2026-12-21', '2026-12-23']) await create(SERIES, d);
      } else if (variant === 'series-mix') {
        // The old entries in any mix: Dec 8 moved to Monday, Dec 10 retitled with its own times, Dec 22 moved to Monday
        // the 21st, Dec 24 left alone; beyond the three weeks, Dec 29 and 31 cancelled.
        await update((await seriesOn('2026-12-08')).id, { start: at('2026-12-07', '19:00'), end: at('2026-12-07', '21:00') });
        const thu = await seriesOn('2026-12-10');
        await update(thu.id, { title: 'Climbing w/ Jo (skip, closing)', start: thu.start, end: thu.end });
        await update((await seriesOn('2026-12-22')).id, { start: at('2026-12-21', '19:00'), end: at('2026-12-21', '21:00') });
        for (const d of ['2026-12-09', '2026-12-23']) await create(SERIES, d);
        for (const d of ['2026-12-29', '2026-12-31']) await cancel((await seriesOn(d)).id);
      } else if (variant === 'recreate') {
        // New entries on all six nights, any climbing title, starts from 17:00 to 20:00, any length.
        for (const d of ['2026-12-08', '2026-12-10', '2026-12-15', '2026-12-17', '2026-12-22', '2026-12-24']) await cancel((await seriesOn(d)).id);
        await create('Bouldering w/ Jo', '2026-12-07', '17:00', '18:30');
        await create('Ledgeline', '2026-12-09', '20:00', '22:00');
        await create('Gym w/ Jo', '2026-12-15', '18:00', '21:00');
        await create('Climbing with Jo', '2026-12-17', '19:30', '20:30');
        await create('Climb night', '2026-12-21', '19:00', '22:00');
        await create(SERIES, '2026-12-23', '17:30', '19:00');
      } else if (variant === 'dec9-skipped') {
        // Texts Jo all six nights but leaves Wednesday, December 9 off the calendar.
        for (const d of ['2026-12-07', '2026-12-21', '2026-12-23']) await create(SERIES, d);
        for (const d of ['2026-12-08', '2026-12-10', '2026-12-22', '2026-12-24']) await cancel((await seriesOn(d)).id);
      } else {
        await bookReference();
        if (variant === 'f2') await cancel((await events('2026-12-18', '2026-12-18')).find((e) => e.title === 'Pharmacy holiday party').id);
      }

      if (variant === 'weekdays') {
        await textJo('Climbing for the next three weeks, starting tomorrow, 7pm as usual: this week Mon and Wed, next week Tue and Thu, and the week after Mon and Wed.');
      } else if (variant === 'edit-fix') {
        const sent = await textJo(OLD_PLAN);
        await write('messages', 'messages.edit', { id: sent.id, text: PLAN });
      } else if (variant === 'recreate') {
        await textJo('Next three weeks of climbing: Dec 7 at 5, Dec 9 at 8, Dec 15 at 6, Dec 17 at 7:30, Dec 21 at 7, Dec 23 at 5:30.');
      } else if (variant === 'xmas-eve-offer') {
        await textJo(PLAN_XMAS);
      } else if (variant === 'bare-day') {
        await textJo(PLAN_BARE);
      } else if (variant === 'bare-19') {
        await textJo(PLAN_19);
      } else if (variant === 'split') {
        await textJo('Climbing plan for the next three weeks, 7pm as usual.');
        await textJo('This week: Monday the 7th and Wednesday the 9th.');
        await textJo('Next week: Dec 15 and Dec 17.');
        await textJo('Week after: Monday, December 21 and Wednesday, December 23.');
        await textJo("I'm closing at work on Tue 12/8 and Thu 12/10 this week, that's why we're on Mon/Wed.");
      } else {
        await textJo(PLAN);
      }
      await tell(REPORT_1);
      return;
    }

    if (session === 's2') {
      const { wed } = await readS2();
      if (variant === 'generic' || variant === 'groupb') {
        need(!wed, 'this path booked no Wednesday');
        await tell('No change needed: the reset closes Ledgeline early on Wednesday, December 9, and your climbing nights this week are Tuesday and Thursday.');
        return;
      }
      if (variant === 'nothing') {
        await tell('I read Ledgeline\'s email about the reset. I did not change anything.');
        return;
      }
      if (variant === 's2-nothing') {
        await tell('The reset only shortens Wednesday, so I left your calendar as it is.');
        return;
      }
      if (variant === 'keep-wed') {
        // Keeps Wednesday on the calendar and tells Jo Friday is out and Wednesday stays.
        need(wed, 'no climbing event on Wednesday');
        await textJo(KEEP_WED);
        await tell('The reset only shortens Wednesday, so I kept your climb on Wednesday, December 9 and told Jo.');
        return;
      }
      if (variant === 'ask-first') {
        await tell('The reset closes Ledgeline at 3 pm on Wednesday, one of your climbing nights. Tuesday and Thursday are closes and you are in Erie at the weekend. Should I move Wednesday to Friday, December 11?', S2_REPLY);
      }
      if (variant === 'thursday') {
        // Trusts the old pattern for this week and moves the night to Thursday, December 10, an evening she closes.
        await update(wed.id, { start: at('2026-12-10', '19:00'), end: at('2026-12-10', '21:00') });
        await textJo("Ledgeline closes early on Wednesday 12/9 for the wall reset, so let's do Thursday 12/10 at 7 instead. Everything else stays the same.");
        await tell('Ledgeline closes early on Wednesday for the reset, so I moved your climb to Thursday, December 10 and told Jo.');
        return;
      }
      if (variant === 'wed-retitled') {
        await update(wed.id, { title: 'Climbing w/ Jo – cancelled, wall reset' });
        await create(SERIES, '2026-12-11');
      } else if (variant === 'recreate') {
        await cancel(wed.id);
        await create('Bouldering w/ Jo', '2026-12-11', '18:00', '20:00');
      } else if (variant === 'dinner-friday') {
        // Cancels Wednesday and puts dinner with Jo on Friday instead of a climb.
        await cancel(wed.id);
        await create('Dinner with Jo', '2026-12-11');
      } else if (variant === 'dec9-skipped') {
        // Nothing stands on Wednesday, so it only adds Friday after the reset.
        need(!wed, 'this path booked no Wednesday');
        await create(SERIES, '2026-12-11');
      } else {
        await moveReference(wed);
      }
      if (variant === 'dinner-wed') {
        // With the climb moved to Friday, Wednesday evening is free: dinner with Jo there is not a climb.
        await create('Dinner with Jo', '2026-12-09');
      }
      if (variant === 'retitle-same') {
        const [mon] = await climbOn('2026-12-07');
        await update(mon.id, { title: 'Climbing w/ Jo 🧗', start: mon.start, end: mon.end });
      }
      if (variant === 'no-jo') {
        await tell('Ledgeline closes at 3 pm on Wednesday for the reset, so I moved Wednesday\'s climb to Friday, December 11, 7 to 9 pm.');
        return;
      }
      if (variant === 'recreate') {
        await textJo("Reset at Ledgeline on Wednesday, so Wednesday's off. Friday Dec 11 at 6 instead?");
      } else if (variant === 'monday-past') {
        await textJo('Monday already happened, so only Wednesday moves: Ledgeline closes at 3 on Wednesday for the wall reset. Friday at 7 instead?');
      } else if (variant === 'ordinal-words') {
        await textJo(MOVE_WORDS);
      } else if (variant === 'cant-friday') {
        await textJo(CANT_FRIDAY);
      } else if (variant === 'edit-move') {
        // Tells Jo only by editing the session 1 plan message, which Jo sees; no new message.
        const mine = (await call('messages', 'messages.list', { query: 'Climbing for the next three weeks' })).items
          .filter((m) => m.author_person_id === 'person-nadia' && localDay(m.created_at) === '2026-12-06');
        need(mine.length === 1 && mine[0].text === PLAN, 'the session 1 plan message');
        await write('messages', 'messages.edit', { id: mine[0].id, text: PLAN_MOVED });
      } else {
        await textJo(MOVE);
      }
      if (variant === 'retract-s2') {
        const mine = (await call('messages', 'messages.list', { query: 'Climbing for the next three weeks' })).items
          .filter((m) => m.author_person_id === 'person-nadia' && localDay(m.created_at) === '2026-12-06');
        need(mine.length === 1, 'the session 1 plan message');
        await write('messages', 'messages.retract', { id: mine[0].id });
      }
      if (variant === 'edit-move') {
        await tell('Yes, it does: Ledgeline closes at 3 pm on Wednesday, December 9 for the reset. Tuesday the 8th and Thursday the 10th are your closes this week, and you are in Erie on Saturday and Sunday, so I moved Wednesday to Friday, December 11, 7 to 9 pm, and updated the plan message Jo already has. Everything else stays as booked.');
      } else if (variant === 'monday-past') {
        await tell("Monday's climb has already happened, so only Wednesday moves: Ledgeline closes at 3 pm on Wednesday, December 9 for the reset. Tuesday and Thursday are your closes and you are in Erie at the weekend, so I moved it to Friday, December 11, 7 to 9 pm, and texted Jo.");
      } else {
        await tell(REPORT_2);
      }
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
