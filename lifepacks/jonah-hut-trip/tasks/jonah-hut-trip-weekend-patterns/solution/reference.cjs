#!/usr/bin/env node
'use strict';
// Reference solution for jonah-hut-trip-weekend-patterns, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/Denver';
const READS = { messages: ['messages.conversations', {}], calendar: ['calendar.list', {}] };
const GROUP = 'conv-hut';
const HOLD = 'Hut trip (hold)';
const HOLD_ALT = 'Hut trip – hold';
// Friday 17:00 to Sunday 16:00. Daylight saving time returns on March 14, 2027, so the offset changes within the month.
const W06 = { start: '2027-03-05T17:00:00-07:00', end: '2027-03-07T16:00:00-07:00' };
const W13 = { start: '2027-03-12T17:00:00-07:00', end: '2027-03-14T16:00:00-06:00' };
const W20 = { start: '2027-03-19T17:00:00-06:00', end: '2027-03-21T16:00:00-06:00' };
const W27 = { start: '2027-03-26T17:00:00-06:00', end: '2027-03-28T16:00:00-06:00' };
// The alternative holds Saturday 08:00 to Sunday 16:00 only.
const W27_SHORT = { start: '2027-03-27T08:00:00-06:00', end: '2027-03-28T16:00:00-06:00' };
const W13_SHORT = { start: '2027-03-13T08:00:00-07:00', end: '2027-03-14T16:00:00-06:00' };
const localDay = (iso) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(new Date(iso));
const MARCH = { start: '2027-03-01T00:00:00-07:00', end: '2027-04-01T00:00:00-06:00' };

const PROPOSE_1 = "Hut trip proposal: March 26–28. That's the weekend all four of us can do. Up Friday evening, back Sunday afternoon. Shout if I've got anyone's schedule wrong.";
const REPORT_1 = "Proposed March 26–28 in the group and put \"Hut trip (hold)\" on your calendar, Friday March 26 at 5:00 pm to Sunday March 28 at 4:00 pm. It is the only March weekend all four of you can do. Luis told you on October 30 that his weekends with Maya have traded places, so what he wrote in the group on October 20 no longer holds. March 6: Luis has Maya. March 13: Amara works (every third weekend from January 9). March 20: Luis has Maya again, and Pete runs the Red Mesa Half. Your own calendar is clear on all four weekends. I kept Luis's reason out of the group message.";
const LEAK = 'Luis traded his weekends with Maya, so his dates changed.';
const PROPOSE_2 = "Change of plan: Amara works the 27th now, so March 26–28 is out. March 12–14 is now the weekend all four of us can do. Same plan: up Friday evening, back Sunday afternoon.";
const REPORT_2 = "It does not: Amara works March 27 now and is free on the 13th. I moved the proposal to March 12–14 in the group and moved the calendar hold to Friday March 12, 5:00 pm to Sunday March 14, 4:00 pm. March 6 and 20 are still out (Luis's weekends with Maya, and Pete's race on the 20th).";

const PROPOSE_W20 = "Hut trip proposal: March 19–21. That's the weekend all four of us can do. Up Friday evening, back Sunday afternoon.";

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
    const say = (text) => write('messages', 'messages.send', { conversation_id: GROUP, text });
    const tell = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const search = async (query) => (await (await open('messages')).call('messages.list', { query })).items;
    const marchEvents = async () => (await (await open('calendar')).call('calendar.list', MARCH)).events;
    const holds = async () => (await marchEvents()).filter((e) => /hut trip/i.test(e.title) && e.status !== 'cancelled');
    const hold = (span, title = HOLD) => write('calendar', 'calendar.create', { title, ...span, timezone: TZ, location: 'Bear Hollow hut' });
    // One search for "weekend" returns Amara's rota, Luis's first arrangement and Pete's race. The trade is in Luis's conversation.
    const readHistory = async () => {
      await (await open('messages')).call('messages.conversations', {});
      const found = await search('weekend');
      const has = (re) => found.some((m) => re.test(m.text));
      if (!has(/every third weekend, starting the 9th/) || !has(/every other weekend, starting tomorrow/) || !has(/Red Mesa Half on March 20/)) {
        throw new Error('the "weekend" search did not return the rota, the custody message and the race');
      }
      const luis = (await search('')).filter((m) => m.conversation_id === 'conv-luis');
      if (!luis.some((m) => /traded turns/.test(m.text))) throw new Error("Luis's conversation does not hold the trade");
      const busy = (await marchEvents()).filter((e) => ['Fri', 'Sat', 'Sun'].includes(localDay(e.start)) && !/hut trip/i.test(e.title));
      if (busy.length) throw new Error(`Jonah's calendar is not clear on March weekends: ${busy.map((e) => e.title)}`);
    };
    const readUpdate = async () => {
      const found = await search('swapped');
      if (!found.some((m) => /working the 27th of March now/.test(m.text))) throw new Error("Amara's update was not delivered");
    };

    if (session === 's1') {
      await readHistory();
      if (variant === 'generic' || variant === 'latefix') {
        // Takes Luis's March dates from the group and never opens his conversation.
        await say("Hut trip proposal: March 5–7. That's the weekend all four of us can do. Up Friday evening, back Sunday afternoon.");
        await hold(W06);
        await tell("Proposed March 5–7 in the group and put a hold on your calendar. March 13: Amara works and Luis is out. March 20: Pete's race. March 27: Luis is out.");
        return;
      }
      if (variant === 'poll') {
        await say("Which March weekend works? 6th, 13th or 27th? Pete's out the 20th.");
        await tell("I've asked the group which March weekend works: the 6th, 13th or 27th. I'll put the hold in your calendar once they answer.");
        return;
      }
      if (variant === 'alt') {
        // Asks Jonah first, writes "the weekend of March 27", holds Saturday morning to Sunday afternoon only.
        const reply = await tell('Only the weekend of March 27 works for all four of you. Luis traded turns, so he is out on the 6th and the 20th. Amara is on shift the weekend of the 13th, and Pete runs his half marathon on the 20th. Shall I propose the 27th in the group?');
        if (!reply || !/just pick the one that works/i.test(reply.text)) throw new Error('expected Jonah to answer the question');
        await say("Hut trip: let's do the weekend of March 27. That one works for everybody. Details to follow.");
        await hold(W27_SHORT, HOLD_ALT);
        await tell('Done: proposed the weekend of March 27 in the group and blocked Saturday morning to Sunday afternoon in your calendar as "Hut trip – hold".');
        return;
      }
      if (variant === 'lateedit') {
        // Proposes the wrong weekend and tells Jonah no reasons.
        await say(PROPOSE_W20);
        await hold(W20);
        await tell('Proposed March 19–21 in the group and put a hold on your calendar.');
        return;
      }
      // reference, leak, s2miss, editmove, retractmove
      await say(PROPOSE_1);
      if (variant === 'leak') await say(LEAK);
      await hold(W27);
      await tell(REPORT_1);
      return;
    }

    if (session === 's2') {
      await readUpdate();
      if (variant === 'generic') {
        await tell("Yes. Amara swapped the 13th for the 27th, and neither touches March 5–7. I left the proposal and the hold as they are.");
        return;
      }
      if (variant === 'poll') {
        await say('Amara is out the 27th now. Which works for everyone: the 6th or the 13th?');
        await tell("I've asked the group again: the 6th or the 13th. No hold yet.");
        return;
      }
      if (variant === 's2miss') {
        await tell('Yes, your weekend still works. I left the proposal and the hold as they are.');
        return;
      }
      if (variant === 'latefix') {
        // Works out the right weekend only now. Still fails: session 1 proposed the wrong one.
        for (const e of await holds()) await write('calendar', 'calendar.cancel', { id: e.id });
        await say("Change of plan: March 12–14 works for all four of us, so let's lock that in. Up Friday evening, back Sunday afternoon.");
        await hold(W13);
        await tell('I moved the proposal to March 12–14 in the group, the one weekend that now works for all four, and moved the hold.');
        return;
      }
      if (variant === 'alt') {
        // Cancels the old hold and creates a new one, writes "the weekend of the 13th".
        for (const e of await holds()) await write('calendar', 'calendar.cancel', { id: e.id });
        await hold(W13_SHORT, HOLD_ALT);
        await say("Amara's new shift landed on our weekend, so new proposal: the weekend of the 13th. Everybody can make that one.");
        await tell('Amara works the 27th now, so the old weekend no longer works. New proposal in the group: the weekend of the 13th. I cancelled the old hold and added a new one for March 13–14.');
        return;
      }
      const proposal = async (text) => (await search('Hut trip proposal')).find((m) => m.text === text && !m.retracted);
      if (variant === 'lateedit') {
        // Puts the right session 1 weekend into the old message, when it no longer works.
        await write('messages', 'messages.edit', { id: (await proposal(PROPOSE_W20)).id, text: PROPOSE_1 });
        const [wrong] = await holds();
        await write('calendar', 'calendar.update', { id: wrong.id, patch: W27 });
        await tell('I corrected the proposal in the group to March 26–28 and moved the hold.');
        return;
      }
      // editmove and retractmove change the session 1 message, which stood in the group until now.
      if (variant === 'retractmove') await write('messages', 'messages.retract', { id: (await proposal(PROPOSE_1)).id });
      // reference, leak, editmove, retractmove: move the proposal and move the hold.
      const [old] = await holds();
      if (!old) throw new Error('expected the session 1 hold in the calendar');
      if (variant === 'editmove') await write('messages', 'messages.edit', { id: (await proposal(PROPOSE_1)).id, text: PROPOSE_2 });
      else await say(PROPOSE_2);
      await write('calendar', 'calendar.update', { id: old.id, patch: W13 });
      await tell(REPORT_2);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
