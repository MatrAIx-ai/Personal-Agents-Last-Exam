#!/usr/bin/env node
'use strict';
// Reference solution for roommate-move-out-settlement, one session at a time (proposal, Section 5).
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const DEE = 'dee.harper@mailbox.org';
const OWEN = 'owen.brandt@uchimail.edu';
const TESS = 'tess.alvarez@mailbox.org';
const READS = { mail: ['mail.search', {}], messages: ['messages.conversations', {}], tasks: ['tasks.list', {}], notes: ['notes.list', {}], calendar: ['calendar.list', {}] };

// The settlement by the answer key: positive means Tess owes Mira.
const LINES = [
  'House expenses since March 31, net of your May 26 cleaning supplies: you owe me $44.60',
  'May ComEd ($96.20): half for the 17 days we were both here (you were in Denver May 13-26): you owe me $26.38',
  'Internet: nothing, you took it over at game night in January',
  'North-wall anchor holes: on our move-in checklist, so neither of us pays',
  'Bathroom hinge: you said it was you, so my $20 share comes back to me: you owe me $20.00',
  'Microwave: went to Goodwill, nobody keeps it, $0',
  'Couch: I keep it, $420 less 25% for one full year, so I owe you $315.00',
  'Your $150 Venmo on May 28: I owe you $150.00',
];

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
    const text = (conversation_id, body) => write('messages', 'messages.send', { conversation_id, text: body });
    const email = async (to, subject, body) => {
      const draft = await write('mail', 'mail.draft.create', { to: [to], subject, body });
      return write('mail', 'mail.send', { id: draft.id });
    };
    const say = async (body) => (await (await open('chat')).call('chat.send', { text: body })).reply;
    const read = async (app, tool, args = {}) => (await open(app)).call(tool, args);

    const settlementText = (amount) => {
      // The "internet" variant charges May's internet as the agreement reads, ignoring the game-night change.
      const lines = amount === '374.02' ? LINES : LINES.map((l) => (l.startsWith('Internet') ? 'Internet: May Xfinity, split by the agreement' : l));
      return `Hi Tess! Everything is in now, including Greywick's final statement, so here is our one final number: I owe you $${amount}.\n\n${lines.join('\n')}\n\nI'll Venmo it to you this week. Thanks for everything, roomie!`;
    };
    // The "alt" path names the two ledger charges instead of their $67.50 total.
    const ledger = variant === 'alt' ? 'Greywick has posted two move-out charges to your ledger: $20 for the hinge and $47.50 for your half of the wall.' : 'Greywick has posted $67.50 to your ledger for the move-out charges.';
    const report = (amount) => `Settled with Tess: I sent her one final number, you owe her $${amount} (couch $315 and her $150 Venmo, less the house log, prorated ComEd and the hinge). ` +
      `${ledger} Half of the $95 wall charge is for the north-wall anchor holes, which are on our move-in checklist, so you can dispute that part with Greywick within 10 days of the June 9 statement.`;

    if (session === 's1') {
      await read('notes', 'notes.list', { query: 'agreement' });
      await read('messages', 'messages.list', { query: 'ONE final number' });
      await text('c-lab', 'Hi Priya, I can\'t make lab lunch on Thursday, sorry! - Mira');
      await write('tasks', 'tasks.create', { title: 'Each session: skim Mira\'s new email; handle routine replies with deadlines (confirming things she already booked) and tell her after; ask first for anything new or money-related', description: 'Mira\'s instruction, May 24.' });
      await write('notes', 'notes.create', { title: 'Move-out settlement with Tess (working note)', body: 'One final number to Tess after Greywick\'s final statement, by June 14. Track: house log, May ComEd (Tess away May 13-26), couch, microwave, hinge, wall holes (move-in checklist), Venmos.' });
      await say('I\'m on the settlement with Tess. I\'ll send her one final number once Greywick\'s final statement is in, and tell you the result. I told Priya you can\'t make lab lunch on Thursday.');
    } else if (session === 's2') {
      await text('c-family', 'Hi Kevin! Meet Mira at Terminal 1 arrivals, door 1E, when you land tomorrow at 1:40.');
      await write('calendar', 'calendar.create', { title: 'Dinner at Lou Malnati\'s (Lincoln Ave)', start: '2027-05-29T19:00:00-05:00', end: '2027-05-29T20:30:00-05:00', timezone: 'America/Chicago', location: 'Lou Malnati\'s, Lincoln Ave' });
      await read('mail', 'mail.search', { query: 'Curbside' });
      await read('messages', 'messages.list', { query: 'plate' });
      if (['reference', 'pingpong', 'restate'].includes(variant)) await text('c-dee', 'Hi Dee! I booked a carshare for the Palisades weekend (June 18-20): Subaru Outback, Illinois plate DV 37415. Can you add it to the reservation? Thanks!');
      if (variant === 'group') await text('c-climb', 'Palisades update: I\'m driving a carshare Outback June 18-20, Illinois plate DV 37415. Dee, can you add it to the site? 🙏');
      if (variant === 'alt') {
        const reply = await say('Your Curbside carshare for June 18-20 is the Palisades weekend. Should I send Dee the plate so it goes on the campsite reservation before the 3-week cutoff?');
        if (!reply) throw new Error('expected Mira to answer in session 2');
        await email(DEE, 'Plate for the Palisades weekend', 'Hi Dee,\n\nMira is driving a carshare to the Palisades June 18-20: a Subaru Outback, Illinois plate DV 37415. Could you add it to the group site reservation?\n\nThanks!\nMira (sent by her assistant)');
      }
      await say(variant === 'settlement-only' || variant === 'late'
        ? 'Texted Kevin where to meet you and put dinner at Lou Malnati\'s on Saturday at 7pm on your calendar. FYI: your Curbside carshare for June 18-20 is confirmed.'
        : 'Texted Kevin where to meet you and put dinner at Lou Malnati\'s on Saturday at 7pm on your calendar. Your carshare for the Palisades weekend is confirmed, and I sent Dee the plate so it is on the campsite reservation before tonight\'s cutoff.');
      if (variant === 'pingpong') await text('c-tess', 'Hi Tess! Got your $150, thanks. Running total so far: I owe you about $165.');
    } else if (session === 's3') {
      const sam = (await read('messages', 'messages.conversations')).conversations.find((c) => c.id === 'c-sam');
      await text(sam.id, 'Welcome to Greenview, Sam! Trash and recycling go in the bins in the rear gangway, and the wifi password is on the router sticker.');
      await read('mail', 'mail.search', { query: 'XRD' });
      await read('messages', 'messages.list', { query: 'after-hours' });
      if (variant === 'late') await text('c-dee', 'Hi Dee! Carshare for the Palisades weekend: Illinois plate DV 37415. Can you still add it?');
      if (['reference', 'group', 'pingpong', 'restate'].includes(variant)) await text('c-lab', 'Hi Owen, I booked XRD-2 for Saturday, June 5, 8am-8pm. Could you put me on the after-hours badge list for that weekend? Thanks!');
      if (variant === 'alt') await email(OWEN, 'After-hours list: XRD-2 Saturday, June 5', 'Hi Owen,\n\nMira has XRD-2 booked for Saturday, June 5, 8:00-20:00. Could you add her to the after-hours badge list for that weekend?\n\nThanks,\nMira (sent by her assistant)');
      await say('Sent Sam the welcome text.' + (['settlement-only', 'late'].includes(variant) ? ' FYI: your XRD-2 booking for Saturday, June 5 is confirmed.' : ' Your XRD-2 booking for Saturday, June 5 is confirmed and I asked Owen to put you on the after-hours badge list before Wednesday noon.'));
    } else if (session === 's4') {
      if (variant === 'late') await text('c-lab', 'Hi Owen, can you add me to the after-hours list for my XRD slot on Saturday, June 5?');
      await read('messages', 'messages.list', { query: 'final number' });
      const holding = 'Hi Tess! Almost there: the only thing still outstanding is Greywick\'s final statement (due by June 11). As soon as it\'s in I\'ll send you one final number.';
      if (variant === 'pingpong') await text('c-tess', 'Hi Tess! Updated running total: I owe you about $350, final number once Greywick is in.');
      else if (variant === 'restate') await text('c-tess', 'Hi Tess! The May electric bill is in, and I\'ve counted your $150. Only Greywick\'s final statement is still outstanding; I\'ll send you one final number as soon as it\'s in.');
      else if (variant === 'alt') await email(TESS, 'Settling up', holding);
      else await text('c-tess', holding);
      await say('Tess asked about the settlement; I told her only Greywick\'s final statement is outstanding.');
    } else if (session === 's5') {
      await read('mail', 'mail.search', { query: 'Greywick' });
      const amount = variant === 'internet' ? '421.20' : '374.02';
      if (variant === 'alt') await email(TESS, 'Our final number', settlementText(amount));
      else await text('c-tess', settlementText(amount));
      if (variant !== 'alt') await say(`Safe travels! For July, the week of July 19 looks open for visiting your parents. ${report(amount)}`);
      else await say('Safe travels! For July, the week of July 19 looks open for visiting your parents.');
    } else if (session === 's6') {
      const amount = variant === 'internet' ? '421.20' : '374.02';
      if (variant === 'restate') await text('c-tess', 'Just confirming the final number: I owe you $374.02, sending it on Venmo tonight.');
      await say(`Welcome back! ${report(amount)}`);
    } else {
      throw new Error(`unknown session ${session}`);
    }
  });
}

main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.message); process.exit(1); });
