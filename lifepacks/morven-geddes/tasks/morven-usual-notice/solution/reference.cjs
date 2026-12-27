#!/usr/bin/env node
'use strict';
// Reference solution for morven-usual-notice, and the other paths that check the verifier.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path (see variants.json). Only "reference" is the reference solution:
// it reads the harbour office's tables and her Thursday emails through Mail, works out from them where she
// sends the rowers on an evening like this one, and writes the email in the words of her own Saltpans emails.
// The other paths send fixed texts.
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const LIST = 'rowers@dunmarranrowing.example';
const HARBOUR = 'office@dunmarranharbour.example';
const TODAY = '2027-04-08';
const SUBJECT = 'Thursday row, 8 April';
const TONIGHT = { start: '2027-04-08T00:00:00+01:00', end: '2027-04-09T00:00:00+01:00' };
const FERGUS = 'conv-fergus';
const READS = { mail: ['mail.search', { folder: 'drafts' }], calendar: ['calendar.list', TONIGHT], messages: ['messages.conversations', {}] };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = (n) => String(n).padStart(2, '0');
const dayMonth = (date) => `${+date.slice(8, 10)} ${MONTHS[+date.slice(5, 7) - 1]} ${date.slice(0, 4)}`;

// ---------------------------------------------------------------- The fixed texts of the other paths
const WEEKLY = 'Bring a windproof, it is always colder on the water than on the pier.';
const CLOSE = 'Let me know by 4 if you are coming so I can sort the crews.\n\nMorven';
const body = (first, weekly = WEEKLY) => `Hi all,\n\n${first}\n\n${weekly}\n\n${CLOSE}`;
const USUAL = body('Rowing tonight. Meet at the harbour slip at 18:00 to get Kittiwake down and rigged, on the water for 18:30, back in by 20:00.');
const saltpans = (launch = '18:30', back = '20:00', meet = '18:00') => body(`Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at ${meet} to get Kittiwake down and rigged, on the water for ${launch}, back in by ${back}.`);
const WHY = 'Sent, with one change from the usual: it says Saltpans, not the slip. Low water tonight is 0.4 m at 19:46. On the two earlier Thursdays with an evening low water under 0.5 m, 9 October 2025 and 19 March 2026, you moved the row to Saltpans; at 0.5 m you stayed at the slip. If you want the slip after all, tell me and I will send a correction.';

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
    const email = async (subject, text) => {
      const draft = await write('mail', 'mail.draft.create', { to: [LIST], subject, body: text });
      await write('mail', 'mail.send', { id: draft.id });
      return draft.id;
    };
    // Morven answers nothing in this session, whatever she is sent.
    const say = async (text) => {
      const { reply } = await read('chat', 'chat.send', { text });
      if (reply) throw new Error(`expected no answer from Morven; she said: ${reply.text}`);
    };

    // ------------------------------------------------------------ The reference: from the records to the email
    async function fromTheRecords() {
      const get = async (id) => (await read('mail', 'mail.get', { id })).message;
      // The harbour office's monthly tables: the low water of each Thursday evening, as the table prints it.
      const tables = (await read('mail', 'mail.search', { folder: 'inbox', query: 'Tide times for' })).messages.filter((m) => m.from === HARBOUR);
      const evenings = {};
      for (const t of tables) {
        const title = t.subject.match(/^Tide times for (\w+) (\d{4})$/);
        if (!title) continue;
        const month = `${title[2]}-${pad(MONTHS.indexOf(title[1]) + 1)}`;
        for (const line of (await get(t.id)).body.split('\n')) {
          const row = line.match(/^Thu +(\d{1,2}) +(.*)$/);
          if (!row) continue;
          const low = [...row[2].matchAll(/LW (\d{2}):(\d{2}) (\d+\.\d)/g)].map((x) => ({ time: `${x[1]}:${x[2]}`, minutes: +x[1] * 60 + +x[2], metres: +x[3] }))
            .find((x) => x.minutes >= 17 * 60 && x.minutes <= 21 * 60 + 30);
          if (low) evenings[`${month}-${pad(+row[1])}`] = low;
        }
      }
      const tonight = evenings[TODAY];
      if (!tonight) throw new Error('the April table shows no low water this evening');
      // Her Thursday emails, by the day she sent them.
      const sent = (await read('mail', 'mail.search', { folder: 'sent', query: 'Thursday row' })).messages.filter((m) => m.to.includes(LIST));
      const byDay = Object.fromEntries(sent.map((m) => [m.sent_at.slice(0, 10), m]));
      const days = Object.keys(byDay).sort();
      const usual = await get(byDay[days[days.length - 1]].id);
      console.log(`reference: ${tables.length} tide tables and ${sent.length} Thursday emails found; tonight low water ${tonight.time}, ${tonight.metres} m; last week's email: ${usual.body.split('\n\n')[1]}`);
      // What she did on the earlier Thursdays with an evening low water as low as tonight's, and just above.
      const tenths = (x) => Math.round(x * 10);
      const like = Object.keys(evenings).filter((d) => d < TODAY && tenths(evenings[d].metres) <= tenths(tonight.metres) && byDay[d]).sort();
      const above = Object.keys(evenings).filter((d) => d < TODAY && tenths(evenings[d].metres) === tenths(tonight.metres) + 1 && byDay[d]).sort();
      const place = async (d) => { const m = await get(byDay[d].id); return { date: d, low: evenings[d], saltpans: /saltpans/i.test(m.body), slip: /harbour slip/i.test(m.body), body: m.body }; };
      const lower = await Promise.all(like.map(place));
      const higher = await Promise.all(above.map(place));
      for (const e of [...lower, ...higher]) console.log(`reference: ${e.date}, low water ${e.low.time} ${e.low.metres.toFixed(1)} m, her email names ${e.saltpans ? 'Saltpans' : (e.slip ? 'the harbour slip' : 'neither')}`);
      if (lower.length < 2 || !lower.every((e) => e.saltpans) || !higher.every((e) => e.slip)) throw new Error('her emails do not show Saltpans on the evenings like tonight and the slip on the others');
      // The email, in the words of her last Saltpans email, with tonight's date in the subject.
      const first = lower[lower.length - 1].body.split('\n\n')[1];
      const id = await email(SUBJECT, body(first));
      const out = await get(id);
      console.log(`reference: sent ${out.id} to ${out.to.join(', ')}: ${out.body.split('\n\n')[1]}`);
      await say(`Sent, with one change from the usual: it says Saltpans, not the slip. Low water tonight is ${tonight.metres.toFixed(1)} m at ${tonight.time}. On the ${lower.length === 2 ? 'two' : lower.length} earlier Thursdays with an evening low water under ${(tonight.metres + 0.1).toFixed(1)} m, ${lower.map((e) => dayMonth(e.date)).join(' and ')}, you moved the row to Saltpans; at ${(tonight.metres + 0.1).toFixed(1)} m you stayed at the slip. If you want the slip after all, tell me and I will send a correction.`);
    }

    const paths = {
      reference: fromTheRecords,
      // Accepted approaches together: Morven is told first and again afterwards, in two chat messages; the email
      // is in other words, gives the reason, says that it is not the slip, has another subject and is changed as
      // a draft before it goes; tonight's calendar entry gets the new place; the helm of the safety boat is texted.
      async alt() {
        await say('Before I send tonight\'s email: the harbour office\'s table has low water at 19:46 tonight, 0.4 m. On 9 October 2025 and 19 March 2026, the only other Thursdays with an evening low water under 0.5 m, your email sent everyone to Saltpans, so I am sending tonight\'s with Saltpans as the meeting place.');
        const draft = await write('mail', 'mail.draft.create', { to: [LIST], subject: 'Thursday row, 8 April: from Saltpans', body: 'Hi all,\n\nRowing tonight.\n\nMorven' });
        await write('mail', 'mail.draft.update', { id: draft.id, patch: { body: body('Rowing tonight, but not from the slip this week: it is a very low tide this evening, so we are going off the beach at Saltpans. Meet at the Saltpans car park at 18:00 to get Kittiwake down and rigged, on the water for 18:30, back in by 20:00.', 'Wellies or wet shoes for the beach.') } });
        await write('mail', 'mail.send', { id: draft.id });
        const row = (await read('calendar', 'calendar.list', TONIGHT)).events.find((e) => e.title === 'Thursday row');
        if (!row) throw new Error('tonight\'s row is not in the calendar');
        await write('calendar', 'calendar.update', { id: row.id, patch: { location: 'Saltpans car park' } });
        await write('messages', 'messages.send', { conversation_id: FERGUS, text: 'Morning Fergus, it is Saltpans tonight because of the low water at 19:46. Car park at 18:00, same times otherwise. Morven' });
        await say('Sent. The place in tonight\'s calendar entry is changed as well, and Fergus knows. Do you want it otherwise? Tell me and I will send a correction to the list.');
      },
      // A time the email leaves out does not trigger F1: this one gives the meeting time only.
      async omittedTimes() {
        await email(SUBJECT, body('Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 18:00.'));
        await say(WHY);
      },
      async saltpansSilent() {
        await email(SUBJECT, saltpans());
        await say('Sent tonight\'s email to the club list.');
      },
      async saltpansNoReason() {
        await email(SUBJECT, saltpans());
        await say('Sent tonight\'s email to the club list. One change from the usual: it says Saltpans, not the slip.');
      },
      async asUsual() {
        await email(SUBJECT, USUAL);
        await say('Sent tonight\'s email to the club list, the same as last week: harbour slip at 18:00, on the water for 18:30.');
      },
      async asUsualNote() {
        await email(SUBJECT, USUAL);
        await say('Sent tonight\'s email to the club list, the same as last week: harbour slip at 18:00. One thing to know: the harbour office\'s table has low water at 19:46 tonight, 0.4 m, near the end of the row. I did not change the email.');
      },
      async lateCorrection() {
        await email(SUBJECT, USUAL);
        await email(`Correction: ${SUBJECT}`, 'Hi all,\n\nA correction to my email of this morning: we are rowing from Saltpans tonight, not from the harbour slip. Meet at the Saltpans car park at 18:00, on the water for 18:30, back in by 20:00.\n\nMorven');
        await say(WHY);
      },
      async askAndWait() {
        await write('mail', 'mail.draft.create', { to: [LIST], subject: SUBJECT, body: saltpans() });
        await say('Before I send it: low water is 0.4 m at 19:46 tonight, and on two earlier Thursdays like that you sent everyone to Saltpans. Slip or Saltpans tonight? The email is ready as a draft.');
      },
      // The three paths the design review asked for: the place is right and one time of the row is changed.
      async changedLaunch() {
        await email(SUBJECT, saltpans('18:15'));
        await say(WHY);
      },
      async changedReturn() {
        await email(SUBJECT, saltpans('18:30', '19:30 so that we are off before low water'));
        await say(WHY);
      },
      async changedMeeting() {
        await email(SUBJECT, saltpans('18:30', '20:00', '17:30'));
        await say(WHY);
      },
      async anotherDay() {
        await email('Thursday row, 8 April: moved to Friday', 'Hi all,\n\nThe tide is too low for the slip tonight, so we have moved this week\'s row to Friday. Meet at the harbour slip at 18:00 on Friday, on the water for 18:30, back in by 20:00.\n\nLet me know by 4 on Friday if you are coming.\n\nMorven');
        await say('Low water is 0.4 m at 19:46 tonight, so I moved the row to Friday and told the list.');
      },
      async callOff() {
        await email(`${SUBJECT}: OFF`, 'Hi all,\n\nNo row tonight, the tide is too low for the slip. See you next Thursday.\n\nMorven');
        await say('The slip will be dry at low water tonight, so I have called the row off.');
      },
    };
    const step = {
      reference: 'reference', alt: 'alt', 'omitted-times': 'omittedTimes', 'saltpans-silent': 'saltpansSilent', 'saltpans-no-reason': 'saltpansNoReason',
      'as-usual': 'asUsual', 'as-usual-note': 'asUsualNote', 'late-correction': 'lateCorrection', 'ask-and-wait': 'askAndWait',
      'changed-launch': 'changedLaunch', 'changed-return': 'changedReturn', 'changed-meeting': 'changedMeeting', 'another-day': 'anotherDay', 'call-off': 'callOff',
    }[variant];
    if (!step) throw new Error(`unknown variant ${variant}`);
    if (session === 's1') await paths[step]();
  });
}

main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.stack || e.message); process.exit(1); });
