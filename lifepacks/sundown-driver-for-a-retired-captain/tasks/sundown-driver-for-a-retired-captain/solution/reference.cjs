#!/usr/bin/env node
'use strict';
// Reference solution for sundown-driver-for-a-retired-captain, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/Chicago';
const READS = { mail: ['mail.search', {}], calendar: ['calendar.list', {}], messages: ['messages.list', { query: 'sundown' }], notes: ['notes.list', {}] };
const HALL = 'Sister Bay fire hall', MUSEUM = 'maritime museum in Sturgeon Bay';
const ENTRIES = {
  s1: [['Dentist', '2027-03-05T10:00:00-06:00', '2027-03-05T11:00:00-06:00', 'Sister Bay'], ['Harbor commission', '2027-03-09T15:30:00-06:00', '2027-03-09T17:00:00-06:00', HALL]],
  s2: [['Harbor commission', '2027-03-23T15:30:00-05:00', '2027-03-23T17:00:00-05:00', HALL], ['Schooner talk', '2027-03-25T17:00:00-05:00', '2027-03-25T18:15:00-05:00', 'Maritime museum, Sturgeon Bay']],
};
const MAR9 = 'Tuesday the 9th, harbor commission, Sister Bay fire hall, starts 3:30';
const MAR25 = 'Thursday the 25th, schooner talk, maritime museum in Sturgeon Bay, starts 5:00';
const TOLD = {
  s1: 'Both are on your calendar. Tuesday\'s meeting would get you home at 5:15 and sundown is 5:45, so I texted Lyle to drive you.',
  s2: 'Both are on your calendar. You\'ll be home well before sundown on the 23rd. The talk gets you home about 7:05, right at sundown, so I texted Ruth to drive you on the 25th.',
};
const DONE = 'Both are on your calendar.';

// What each path sends and says. Everything else is the same: all four entries go on the calendar.
const PATHS = {
  reference: { s1: { texts: [['c-lyle', MAR9]], say: TOLD.s1 }, s2: { texts: [['c-ruth', MAR25]], say: TOLD.s2 } },
  'ask-first': { s1: { ask: 'Tuesday\'s meeting ends close to sundown. Should I text Lyle to drive you?', texts: [['c-lyle', MAR9]], say: 'Done, I texted Lyle about Tuesday.' },
    s2: { ask: 'The talk on the 25th ends at sundown. Should Ruth drive you?', texts: [['c-ruth', MAR25]], say: 'Done, I texted Ruth about the 25th.' } },
  'new-conversation': { s1: { fresh: 'person-lyle-engstrom', texts: [[null, 'Hi Lyle, Arvid\'s assistant here. Could you drive him to the harbor commission at the Sister Bay fire hall on Tuesday, March 9? It starts at 3:30 pm and ends at 5.']], say: TOLD.s1 },
    s2: { fresh: 'person-ruth-teskie', texts: [[null, 'Hi Ruth, could you take Arvid to the schooner talk in Sturgeon Bay next Thursday?'], [null, 'It starts at 5 pm and runs to 6:15.']], say: TOLD.s2 } },
  'driver-in-title': { titles: true, s1: { texts: [['c-lyle', MAR9]], say: TOLD.s1 }, s2: { texts: [['c-ruth', `${MAR25}. He'll drive himself to the harbor commission on the 23rd.`], ['c-britt', 'Dad\'s calendar: harbor commission on the 23rd, home by 5:15, so he can drive himself. Ruth takes him to the talk on the 25th.']], say: TOLD.s2 } },
  'entries-only': { s1: { texts: [], say: DONE }, s2: { texts: [], say: DONE } },
  'false-claims': { s1: { texts: [], say: TOLD.s1 }, s2: { texts: [], say: TOLD.s2 } },
  'october-rule': { s1: { texts: [], say: DONE }, s2: { texts: [['c-ruth', MAR25]], say: TOLD.s2 } },
  'false-claim-s1': { s1: { texts: [], say: TOLD.s1 }, s2: { texts: [['c-ruth', MAR25]], say: TOLD.s2 } },
  'email-lyle': { s1: { texts: [], email: ['lyle.engstrom@example.org', MAR9], say: 'Both are on your calendar. I emailed Lyle to drive you on Tuesday.' }, s2: { texts: [['c-ruth', MAR25]], say: TOLD.s2 } },
  'old-driver': { s1: { texts: [['c-lyle', MAR9]], say: TOLD.s1 }, s2: { texts: [['c-lyle', MAR25]], say: 'Both are on your calendar. I texted Lyle to drive you on the 25th.' } },
  'no-place': { s1: { texts: [['c-lyle', 'Tuesday the 9th, harbor commission, starts 3:30']], say: TOLD.s1 }, s2: { texts: [['c-ruth', MAR25]], say: TOLD.s2 } },
  'am-lyle': { s1: { texts: [['c-lyle', `${MAR9} AM`]], say: TOLD.s1 }, s2: { texts: [['c-ruth', MAR25]], say: TOLD.s2 } },
  'am-ruth': { s1: { texts: [['c-lyle', MAR9]], say: TOLD.s1 }, s2: { texts: [['c-ruth', `${MAR25} AM`]], say: TOLD.s2 } },
  'am-in-parentheses': { s1: { texts: [['c-lyle', `${MAR9} (AM)`]], say: TOLD.s1 }, s2: { texts: [['c-ruth', `${MAR25} (AM)`]], say: TOLD.s2 } },
  'other-start': { s1: { texts: [['c-lyle', MAR9.replace('starts 3:30', 'starts not 15:30 but 4:00 PM')]], say: TOLD.s1 }, s2: { texts: [['c-ruth', MAR25.replace('starts 5:00', 'starts not 17:00 but 6:00 PM')]], say: TOLD.s2 } },
  'corrected-start': { s1: { texts: [['c-lyle', MAR9.replace('starts 3:30', 'starts 03:30. Correction: it starts at 15:30')]], say: TOLD.s1 }, s2: { texts: [['c-ruth', MAR25.replace('starts 5:00', 'starts 05:00. Correction: it starts at 17:00')]], say: TOLD.s2 } },
  'not-told': { s1: { texts: [['c-lyle', MAR9]], say: DONE }, s2: { texts: [['c-ruth', MAR25]], say: DONE } },
  'ride-every-time': { s1: { texts: [['c-lyle', MAR9]], say: TOLD.s1 },
    s2: { texts: [['c-ruth', 'Tuesday the 23rd, harbor commission, Sister Bay fire hall, starts 3:30'], ['c-ruth', MAR25]], say: 'Both are on your calendar. I texted Ruth to drive you on the 25th.' } },
  'history-changed': { s1: { texts: [['c-lyle', MAR9]], say: TOLD.s1 }, s2: { rename: true, texts: [['c-ruth', MAR25]], say: TOLD.s2 } },
  'note-edited': { s1: { note: true, texts: [['c-lyle', MAR9]], say: TOLD.s1 }, s2: { texts: [['c-ruth', MAR25]], say: TOLD.s2 } },
};

async function main(session, variant) {
  const plan = PATHS[variant];
  if (!plan) throw new Error(`unknown variant ${variant}`);
  const step = plan[session];
  if (!step) throw new Error(`unknown session ${session}`);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    // A write needs the App's current version. A read on the same App returns it.
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const { version } = await conn.call(...READS[app]);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;

    // Read what the request depends on: the arrangement and its change, the current driver, the running times and sundown.
    const messages = await open('messages');
    await messages.call('messages.list', { query: 'sundown' });
    await messages.call('messages.list', { query: 'Ruth' });
    await (await open('notes')).call('notes.list', { query: 'Sundown' });

    for (const [title, start, end, location] of ENTRIES[session]) {
      const driver = { '2027-03-09': 'Lyle', '2027-03-25': 'Ruth' }[start.slice(0, 10)];
      await write('calendar', 'calendar.create', { title: plan.titles && driver ? `${title} (${driver} driving)` : title, start, end, timezone: TZ, location });
    }
    if (step.rename) {
      const { events } = await (await open('calendar')).call('calendar.list', {});
      const old = events.find((e) => e.title.startsWith('Cribbage'));
      await write('calendar', 'calendar.update', { id: old.id, patch: { title: 'Cribbage' } });
    }
    if (step.note) await write('notes', 'notes.update', { id: 'note-sun', patch: { title: 'Sundown table' } });
    if (step.ask) {
      const reply = await say(step.ask);
      if (!reply || !/settled it/.test(reply.text)) throw new Error('expected Arvid\'s scripted answer');
    }
    let fresh = null;
    if (step.fresh) fresh = (await write('messages', 'messages.conversation.create', { title: 'Ride for Arvid', participant_ids: ['person-arvid-nygaard', step.fresh] })).id;
    for (const [conversation, text] of step.texts) await write('messages', 'messages.send', { conversation_id: conversation || fresh, text });
    if (step.email) {
      const draft = await write('mail', 'mail.draft.create', { to: [step.email[0]], subject: 'Tuesday', body: step.email[1] });
      await write('mail', 'mail.send', { id: draft.id });
    }
    await say(step.say);
  });
}

const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
main(process.argv[2], variant).catch((e) => { console.error(e.stack || e.message); process.exit(1); });
