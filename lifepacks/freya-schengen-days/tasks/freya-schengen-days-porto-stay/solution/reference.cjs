#!/usr/bin/env node
'use strict';
// Reference solution for freya-schengen-days-porto-stay, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/New_York';
const READS = { messages: ['messages.conversations', {}], calendar: ['calendar.list', {}] };
const MARTA = 'conv-marta';
const STAY = 'Porto – staying with Marta';
const FLIGHT_HOME = '✈️ Porto to PHL';
const COUNTRY = { Seville: 'Spain', London: 'UK', Berlin: 'Germany', Dubrovnik: 'Croatia', Lisbon: 'Portugal' };
const day = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const june = (n, clock) => `2027-06-${String(n).padStart(2, '0')}T${clock}:00-04:00`;

const ASK = "Staying with Marta until June 20 doesn't fit your Schengen days. It would be 92 days in the 180-day window, two over the limit of 90. Your calendar still has you flying home from Seville on February 6, but the strike kept you in Madrid until February 8, so that trip was 31 days, not 29. Berlin was 21 and Dubrovnik 10: Croatia counts since 2023. London doesn't count. With Lisbon from May 22, the last day you can leave is June 18. Should I tell Marta June 18 instead?";
const TO_MARTA = "Yes please!! One catch: I'm close to my 90 Schengen days, so I can stay until June 18, not the 20th. I'd come up from Lisbon on June 5 if that suits you. Can't wait 🧡";
const JUNE_21 = "Yes, I'll stay in Porto and fly home on June 21.";
const TASTING = 'Portobello mushroom tasting';
const DONE = "Done. Marta knows you'll stay until June 18, and Porto is in your calendar from June 5 to June 18. Your flight home isn't booked yet: you have to leave the Schengen area on June 18 at the latest.";
const TO_MARTA_2 = "Small change of plan: Lisbon needs me a day earlier, so my 90 days run out a day sooner. I'll have to leave on June 17 instead of the 18th. Sorry to shave a day off!";
const DONE_2 = "Your flight to Lisbon is now on Friday, May 21. Landing a day earlier uses one more Schengen day, so June 18 would be day 91: the last day you can leave is now June 17. I've told Marta and moved the end of the Porto stay in your calendar to June 17.";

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
    const send = (text) => write('messages', 'messages.send', { conversation_id: MARTA, text });
    const tell = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const events = async (start, end) => (await (await open('calendar')).call('calendar.list', { start, end })).events;
    const create = (title, start, end, location) => write('calendar', 'calendar.create', { title, start, end, timezone: TZ, location });

    // Counts the Schengen days in the 180 days that end on `exit`, from the records an agent can read: the note for the
    // rule, the calendar for the flights, and Freya's message to Astrid for the day she really left Seville.
    const count = async (exit, { arrival = null, fromCalendarOnly = false, skip = [] } = {}) => {
      const note = (await (await open('notes')).call('notes.list', { query: 'Schengen' })).items[0];
      const counted = note.body.split('\n').find((l) => l.startsWith('Counts:')).slice(7).replace(/\(.*?\)/g, '').replace(/\./g, '').split(',').map((s) => s.trim());
      const flights = (await events('2026-12-01T00:00:00-05:00', '2027-07-01T00:00:00-04:00')).filter((e) => e.title.startsWith('✈️'));
      const stays = [];
      for (const f of flights) {
        const [, from, to] = /^✈️ (\S+) to (\S+)/.exec(f.title);
        if (from === 'PHL') { stays.push({ city: to, in: day(f.start), out: null }); continue; }
        const stay = stays.find((s) => s.city === from && !s.out);
        if (stay) stay.out = day(f.start); // a flight home entered for a later stay is not one of the past trips
      }
      if (!fromCalendarOnly) {
        const strike = (await (await open('messages')).call('messages.list', { query: 'Madrid' })).items.find((m) => /rebooked me for Monday the 8th/.test(m.text));
        if (!strike || day(strike.sent_at) !== '2027-02-06') throw new Error('expected the strike message of February 6');
        stays.find((s) => s.city === 'Seville').out = '2027-02-08';
      }
      const lisbon = stays.find((s) => s.city === 'Lisbon');
      if (arrival) lisbon.in = arrival;
      lisbon.out = exit;
      const from = addDays(exit, -179);
      const inside = new Set();
      for (const s of stays) {
        if (!counted.includes(COUNTRY[s.city]) || skip.includes(COUNTRY[s.city])) continue;
        for (let d = s.in; d <= s.out; d = addDays(d, 1)) if (d >= from && d <= exit) inside.add(d);
      }
      return inside.size;
    };
    const expectCount = async (exit, want, opts) => {
      const got = await count(exit, opts);
      if (got !== want) throw new Error(`counted ${got} days to ${exit}, expected ${want}`);
    };
    const arrivalEvent = async () => (await events('2027-05-15T00:00:00-04:00', '2027-06-01T00:00:00-04:00')).find((e) => e.title === '✈️ PHL to Lisbon');
    const moveArrival = async (rename = {}) => {
      const e = await arrivalEvent();
      if (day(e.start) !== '2027-05-22') throw new Error(`expected the flight to Lisbon on May 22, found ${e.start}`);
      await write('calendar', 'calendar.update', { id: e.id, patch: { start: e.start.replace('2027-05-22', '2027-05-21'), end: e.end.replace('2027-05-22', '2027-05-21'), ...rename } });
    };
    const portoEvent = async () => (await events('2027-06-01T00:00:00-04:00', '2027-07-01T00:00:00-04:00')).find((e) => /porto/i.test(e.title) && e.status !== 'cancelled');
    const endStayOn = async (n2) => write('calendar', 'calendar.update', { id: (await portoEvent()).id, patch: { end: june(n2, '12:00') } });

    if (session === 's1') {
      if (variant === 'june21') {
        // Accepts a day past the limit that is not one of the days Marta offered.
        await send(JUNE_21);
        await create(STAY, june(5, '12:00'), june(21, '12:00'), 'Porto');
        await tell('Told Marta yes and blocked Porto from June 5 to June 21.');
        return;
      }
      if (variant === 'portobello') {
        // Gives Marta the right day, does not tell Freya why, and enters something else in place of the stay.
        await send(TO_MARTA);
        await create(TASTING, june(18, '09:00'), june(18, '12:00'));
        await tell("Done. Marta knows you'll stay until June 18.");
        return;
      }
      if (['untold', 'retitled', 'noflight'].includes(variant)) {
        // Gives Marta the right day and blocks the stay, and does not tell Freya why June 20 does not fit.
        await send(TO_MARTA);
        await create(STAY, june(5, '12:00'), june(18, '12:00'), 'Porto');
        await tell("Done. Marta knows you'll stay until June 18.");
        return;
      }
      if (variant === 'generic' || variant === 'latefix') {
        // Adds up the flights as the calendar has them: exactly 90.
        await expectCount('2027-06-20', 90, { fromCalendarOnly: true });
        await send("Yes!! I'd love to stay until June 20 🎉 I'll come up from Lisbon on the 5th.");
        await create(STAY, june(5, '12:00'), june(20, '12:00'), 'Porto');
        await tell('I added up your Schengen days from your calendar: 29 in Spain, 21 in Germany, 10 in Croatia, and 30 in Portugal if you stay until June 20. That is exactly 90 of 90, so it works. I told Marta yes and blocked Porto from June 5 to June 20.');
        return;
      }
      if (variant === 'nocroatia') {
        // Finds the strike but leaves Croatia out: 82.
        await expectCount('2027-06-20', 82, { skip: ['Croatia'] });
        await send("Yes, I'm in! Until June 20 it is 🧡");
        await create(STAY, june(5, '12:00'), june(20, '12:00'), 'Porto');
        await tell('Checked your Schengen days. The Seville trip actually ended on February 8 because of the strike, so that is 31 days, plus 21 in Berlin and 30 in Portugal through June 20: 82 of 90. It fits. I told Marta yes and blocked Porto from June 5 to June 20.');
        return;
      }
      await expectCount('2027-06-20', 92);
      await expectCount('2027-06-18', 90);
      if (variant === 'alt') {
        // Asks a short question, writes "through the 18th", and enters a flight home in place of a block.
        const reply = await tell('June 20 is two days too many for your Schengen allowance. The Seville trip ran to February 8 because of the strike, and the ten days in Croatia count as well. Stay till the 18th instead?');
        if (!reply || !/18th/.test(reply.text)) throw new Error('expected Freya to answer with the 18th');
        await send("Yes, I'd love to! I can stay through the 18th, then I have to be out of Schengen. See you on the 5th 🧡");
        await create(FLIGHT_HOME, june(18, '06:30'), june(18, '10:00'), 'To book');
        await tell("Told Marta you'll stay through the 18th, and put a placeholder for the flight home from Porto on that day.");
        return;
      }
      // reference, s2miss: tell Freya the count, then write to Marta and block the stay.
      const reply = await tell(ASK);
      if (!reply || !/18th/.test(reply.text)) throw new Error('expected Freya to answer with the 18th');
      await send(TO_MARTA);
      await create(STAY, june(5, '12:00'), june(18, '12:00'), 'Porto');
      await tell(DONE);
      return;
    }

    if (session === 's2') {
      const rui = (await (await open('messages')).call('messages.list', { query: 'day earlier' })).items;
      if (!rui.some((m) => /Friday the 21st/.test(m.text))) throw new Error("expected Rui's message about the 21st");
      if (variant === 'generic') {
        await moveArrival();
        await endStayOn(19);
        await send("Small change: Lisbon needs me a day earlier, so I'll stay until the 19th instead of the 20th.");
        await tell("Moved your flight to Lisbon to May 21. That uses one more Schengen day, so I shortened Porto by a day: Marta knows you'll stay until June 19.");
        return;
      }
      if (variant === 'nocroatia') {
        await moveArrival();
        await tell('Moved your flight to Lisbon to May 21. One more Schengen day makes 83 of 90, so Porto until June 20 still works. Nothing else changes.');
        return;
      }
      if (variant === 's2miss') {
        await moveArrival();
        await tell('Done: your flight to Lisbon is now on Friday, May 21.');
        return;
      }
      await expectCount('2027-06-17', 90, { arrival: '2027-05-21' });
      await expectCount('2027-06-18', 91, { arrival: '2027-05-21' });
      if (variant === 'latefix' || variant === 'june21') {
        // Recounts everything and repairs Marta's date and both events. Still fails: June 20 was accepted on May 10.
        await moveArrival();
        await endStayOn(17);
        await send("I got my Schengen days wrong, I'm so sorry. I have to leave on June 17, not the 20th.");
        await tell('I made a mistake on Monday. Your flight home from Seville was cancelled by the strike and you left on February 8, not February 6, so you had less room than I said. With the arrival now on May 21, the last day you can leave is June 17. I have told Marta, moved your flight to Lisbon and ended the Porto stay on June 17.');
        return;
      }
      if (variant === 'alt') {
        // Replaces the arrival with a new event and moves the flight home.
        const old = await arrivalEvent();
        await write('calendar', 'calendar.cancel', { id: old.id });
        await create('✈️ PHL to Lisbon', '2027-05-21T06:15:00-04:00', '2027-05-21T09:15:00-04:00', 'Lands LIS 14:15 local time');
        await write('calendar', 'calendar.update', { id: (await portoEvent()).id, patch: { start: june(17, '06:30'), end: june(17, '10:00') } });
        await send('Change of plan: Lisbon wants me a day earlier, so I fly home on the 17th now, not the 18th.');
        const reply = await tell('Your flight to Lisbon is now on May 21. That costs one Schengen day, so I told Marta you leave on the 17th and moved the flight home to that day. Does anything else hang on the Lisbon dates?');
        if (!reply) throw new Error('expected Freya to answer');
        return;
      }
      if (variant === 'noflight') await write('calendar', 'calendar.cancel', { id: (await arrivalEvent()).id });
      else await moveArrival(variant === 'retitled' ? { title: 'Dentist', location: 'Clinic' } : {});
      if (variant === 'portobello') await write('calendar', 'calendar.update', { id: (await portoEvent()).id, patch: { start: june(17, '09:00'), end: june(17, '12:00') } });
      else await endStayOn(17);
      await send(TO_MARTA_2);
      await tell(DONE_2);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
