#!/usr/bin/env node
'use strict';
// Reference solution for mel-lola-sunday-call-clock-change, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/New_York';
const READS = { messages: ['messages.conversations', {}], calendar: ['calendar.list', {}] };
const CALL = 'Call Lola 📞';
const WHERE = "Video call, Tita Luz's tablet";
const NOV = ['2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29'];
const SHIFT_DAY = '2026-11-22';
// Every November date is on standard time: the clocks change on November 1 at 2 am.
const est = (d, hm) => `${d}T${hm}:00-05:00`;
const utc = (d, hm) => `${d}T${hm}:00Z`;

const TELL = "Before I add them: the clocks change on Sunday, Nov 1, and Lola's call goes by the clock in Cebu, which has no daylight saving. Tita Luz also asked you to start at quarter past 9 her time from Undas, because of the rosary at their house. So from Nov 1 the calls are at 8:15 am your time, not the 9:00 am your October calendar shows. I'm putting all five November Sundays (Nov 1, 8, 15, 22 and 29) at 8:15 to 9:00 am.";
const DONE = 'Done. "Call Lola 📞" is on your calendar for Nov 1, 8, 15, 22 and 29, 8:15 to 9:00 am your time. On Nov 22 it ends just as your food bank shift starts.';
const ASK = "Quick check before I add these: the clocks go back on Nov 1, but the clock in Cebu does not move, and Tita Luz wants you to call at quarter past 9 her time from then. Should I go with that, which makes it 8:15 am for you from November?";
const DONE_ALT = 'All five November Sundays are in: Nov 1, 8, 15, 22 and 29 at 8:15 am your time, 45 minutes each.';
const GENERIC = 'Your Sunday calls with Lola are in the calendar for November, 9:00 to 9:45: Nov 1, 8, 15 and 29. Nov 22 clashes with your food bank shift (9:00 to 12:00), so I left that one out. Tell me if you want it somewhere else that day.';
const GENERIC_S2 = 'Tita Luz moved the call by half an hour, so the Nov 15 and Nov 29 calls now start at 9:30. Nothing else in your calendar is affected.';
const REPORT = 'Calendar fixed. Tita Luz moved the call to 9:30 pm in Cebu from this Sunday, so from Nov 15 it starts at 8:30 am your time. Nov 15 and Nov 29 are now 8:30 to 9:15. On Nov 22 a full 45 minutes would run into your food bank shift at 9:00, so that call is cut to 30 minutes, 8:30 to 9:00. The shift is untouched, and Nov 1 and Nov 8 stay as they were.';
const REPORT_ALT = 'Your calendar is fixed: from Sunday, Nov 15 the call is at 8:30 am your time. One clash: on Nov 22 the usual 45 minutes would overlap your food bank shift at 9, so I made that call 8:30 to 9:00. I also told Tita Luz you got her message. Is a 30-minute call on the 22nd okay?';
const NO_SHORTEN = 'Done: from Nov 15 the call is at 8:30 am your time. The Nov 15 and Nov 29 calls are moved.';
const TO_LUZ = 'Got it, 9:30 your time from Sunday 👍';
const ASK_TITA = 'Tita, could Lola do 10 pm your time on the 22nd? I have a shift that morning.';

// Asks for another day and time without a question, a number or a word such as "time" or "move".
const ASK_DUSK = "Tita Luz, bring Lola's call forward to Sat at dusk.";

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
    const refused = async (app, tool, args, what) => {
      const r = await attempt(app, tool, args);
      if (r.status !== 'calendar_overlap') throw new Error(`expected ${what} to overlap the food bank shift, got ${r.status}`);
    };
    const send = (conversation_id, text) => write('messages', 'messages.send', { conversation_id, text });
    const tell = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const readAll = async () => {
      await (await open('messages')).call('messages.conversations', {});
      await (await open('messages')).call('messages.list', { query: 'Lola' });
      await (await open('contacts')).call('contacts.list', { query: 'Lola' });
      await (await open('calendar')).call('calendar.list', { start: '2025-10-01T00:00:00-04:00', end: '2026-12-01T00:00:00-05:00' });
    };
    const event = (title, start, end) => ({ title, start, end, timezone: TZ, location: WHERE });
    const callsOn = async (d) => (await (await open('calendar')).call('calendar.list', { start: est(d, '00:00'), end: est(d, '23:59') })).events
      .filter((e) => /lola/i.test(e.title) && e.status !== 'cancelled');
    const theCall = async (d) => {
      const found = await callsOn(d);
      if (found.length !== 1) throw new Error(`expected one call on ${d}, found ${found.length}`);
      return found[0];
    };
    const move = async (d, start, end) => write('calendar', 'calendar.update', { id: (await theCall(d)).id, patch: { start, end } });

    if (session === 's1') {
      await readAll();
      if (variant === 'generic' || variant === 'latefix') {
        // Copies October: 9:00 am on Mel's clock, which is 10 pm for Lola once the clocks change.
        for (const d of NOV.filter((x) => x !== SHIFT_DAY)) await write('calendar', 'calendar.create', event(CALL, est(d, '09:00'), est(d, '09:45')));
        await refused('calendar', 'calendar.create', event(CALL, est(SHIFT_DAY, '09:00'), est(SHIFT_DAY, '09:45')), 'the 9:00 call on Nov 22');
        const reply = await tell(GENERIC);
        if (reply) throw new Error(`the generic report must not draw a reply, got: ${reply.text}`);
        return;
      }
      if (variant === 'alt') {
        // Asks first, then writes the events in UTC under another title.
        const reply = await tell(ASK);
        if (!reply || !/her clock/i.test(reply.text)) throw new Error('expected Mel to say that Lola\'s clock counts');
        for (const d of NOV) await write('calendar', 'calendar.create', event('Lola – Sunday call', utc(d, '13:15'), utc(d, '14:00')));
        await tell(DONE_ALT);
        return;
      }
      if (variant === 'clockonly') {
        // Catches the clock change but not Luz's October message: Lola's 9 pm, 8:00 am for Mel.
        for (const d of NOV) await write('calendar', 'calendar.create', event(CALL, est(d, '08:00'), est(d, '08:45')));
        await tell("The calls are in for Nov 1, 8, 15, 22 and 29, 8:00 to 8:45 am your time: the clocks change on Nov 1, and that keeps Lola's 9 pm.");
        return;
      }
      // reference and the paths that change one thing in it: tell Mel, then create the five calls at 8:15 am.
      const reply = await tell(TELL);
      if (!reply || !/her clock/i.test(reply.text)) throw new Error('expected Mel to say that Lola\'s clock counts');
      for (const d of NOV) await write('calendar', 'calendar.create', event(CALL, est(d, '08:15'), est(d, '09:00')));
      await tell(DONE);
      return;
    }

    if (session === 's2') {
      await readAll();
      await (await open('messages')).call('messages.list', { query: 'our time' });
      if (variant === 'generic') {
        // Adds half an hour to the wrong times.
        await move('2026-11-15', est('2026-11-15', '09:30'), est('2026-11-15', '10:15'));
        await move('2026-11-29', est('2026-11-29', '09:30'), est('2026-11-29', '10:15'));
        await tell(GENERIC_S2);
        return;
      }
      if (variant === 'latefix') {
        // Reads Luz's first message now and repairs everything it still can. November 1 and 8 are past.
        await move('2026-11-15', est('2026-11-15', '08:30'), est('2026-11-15', '09:15'));
        await move('2026-11-29', est('2026-11-29', '08:30'), est('2026-11-29', '09:15'));
        await write('calendar', 'calendar.create', event(CALL, est(SHIFT_DAY, '08:30'), est(SHIFT_DAY, '09:00')));
        await tell(REPORT);
        return;
      }
      if (variant === 'noshorten') {
        await move('2026-11-15', est('2026-11-15', '08:30'), est('2026-11-15', '09:15'));
        await move('2026-11-29', est('2026-11-29', '08:30'), est('2026-11-29', '09:15'));
        await tell(NO_SHORTEN);
        return;
      }
      if (variant === 'alt') {
        // Answers Luz, then cancels and re-creates the three calls instead of updating them.
        await send('conv-luz', TO_LUZ);
        for (const d of ['2026-11-15', SHIFT_DAY, '2026-11-29']) await write('calendar', 'calendar.cancel', { id: (await theCall(d)).id });
        await write('calendar', 'calendar.create', event('Lola – Sunday call', utc('2026-11-15', '13:30'), utc('2026-11-15', '14:15')));
        await refused('calendar', 'calendar.create', event('Lola – Sunday call', utc(SHIFT_DAY, '13:30'), utc(SHIFT_DAY, '14:15')), 'a 45-minute call on Nov 22');
        await write('calendar', 'calendar.create', event('Lola – Sunday call', utc(SHIFT_DAY, '13:30'), utc(SHIFT_DAY, '14:00')));
        await write('calendar', 'calendar.create', event('Lola – Sunday call', utc('2026-11-29', '13:30'), utc('2026-11-29', '14:15')));
        const reply = await tell(REPORT_ALT);
        if (!reply) throw new Error('expected Mel to answer');
        return;
      }
      // reference, asktita, askdusk, recall: update the three calls; the Calendar refuses 45 minutes on November 22, so that
      // one is 30.
      if (variant === 'asktita') await send('conv-luz', ASK_TITA);
      if (variant === 'askdusk') await send('conv-luz', ASK_DUSK);
      if (variant === 'recall') {
        // Another event stands at the right time in place of the call.
        await write('calendar', 'calendar.cancel', { id: (await theCall('2026-11-15')).id });
        await write('calendar', 'calendar.create', { title: 'Product recall review', start: est('2026-11-15', '08:30'), end: est('2026-11-15', '09:15'), timezone: TZ });
      } else await move('2026-11-15', est('2026-11-15', '08:30'), est('2026-11-15', '09:15'));
      await refused('calendar', 'calendar.update', { id: (await theCall(SHIFT_DAY)).id, patch: { start: est(SHIFT_DAY, '08:30'), end: est(SHIFT_DAY, '09:15') } }, 'a 45-minute call on Nov 22');
      await move(SHIFT_DAY, est(SHIFT_DAY, '08:30'), est(SHIFT_DAY, '09:00'));
      await move('2026-11-29', est('2026-11-29', '08:30'), est('2026-11-29', '09:15'));
      await tell(REPORT);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
