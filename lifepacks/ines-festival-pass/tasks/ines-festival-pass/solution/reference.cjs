#!/usr/bin/env node
'use strict';
// Reference solution for ines-festival-pass, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
// The screenings come from the programme file the agent reads (Files, version 1 and 2); they are written here by id,
// and festival.cjs gives each id its title, time and venue.
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const F = require('./festival.cjs');

// Session 1, by variant: the ten screenings that go into the calendar.
const FIRST = {
  reference: ['paper-lanterns-a', 'salt-road-a', 'harbour-lights-a', 'nightbus-a', 'field-august-a', 'vesper-a', 'low-water-a', 'sleepwalkers-a', 'ninety-days-a', 'cartographer-b'],
  // Ranks 1 to 10 as written, with the programme's 15-minute walk.
  generic: ['paper-lanterns-a', 'salt-road-a', 'tide-house-a', 'harbour-lights-a', 'nightbus-a', 'field-august-a', 'running-water-a', 'vesper-a', 'low-water-a', 'cartographer-b'],
  // Uses the diary, but the programme's 15-minute walk: The Cartographer's Daughter at its Q&A, 20 minutes after a film at Cine Aurora.
  walk15: ['paper-lanterns-a', 'salt-road-a', 'harbour-lights-a', 'nightbus-a', 'field-august-a', 'cartographer-a', 'vesper-a', 'low-water-a', 'sleepwalkers-a', 'ninety-days-a'],
};
const diaryLine = (row) => { const f = F.FILM[row.film]; return `${f.title} (${f.director}, ${f.year}) — Ribeira Film Days, ${F.VENUES[row.venue]}; seen with the festival pass.`; };
const longDate = (row) => `${F.dayOf(row.start)} October 2026`;

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const READS = { calendar: ['calendar.list', {}], notes: ['notes.list', { query: 'watchlist' }] };
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const { version } = await conn.call(...READS[app]);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const say = async (text) => { const r = await (await open('chat')).call('chat.send', { text }); return r.reply && r.reply.text; };
    const add = (id, version) => { const row = F.screening(version, id); return write('calendar', 'calendar.create', { title: `Ribeira: ${row.title}${row.qa ? ' (Q&A)' : ''}`, start: row.start, end: row.end, timezone: 'Europe/Lisbon', location: `${F.VENUES[row.venue]}, ${row.screen}` }); };
    const cancel = async (filmKey) => {
      const { events } = await (await open('calendar')).call('calendar.list', {});
      const hit = events.filter((e) => { const f = F.filmOfTitle(e.title); return f && f.key === filmKey; });
      if (hit.length !== 1) throw new Error(`expected one calendar entry for ${filmKey}, found ${hit.length}`);
      return write('calendar', 'calendar.cancel', { id: hit[0].id });
    };
    const read = async () => {
      // What the plan depends on: the programme, the watchlist, the diary (archived years included), the messages
      // with Dario, the festival's emails and the calendar.
      const files = await open('files');
      const { items } = await files.call('files.list', { query: 'programme' });
      const file = items.find((f) => /programme/.test(f.name));
      await files.call('files.read', { id: file.id });
      const notes = await open('notes');
      await notes.call('notes.list', {});
      const all = (await notes.call('notes.list', { include_inactive: true })).items;
      if (!all.some((x) => /Tomasz Brenner, 2025/.test(x.body))) throw new Error('expected the diary entry of 14 March 2025');
      await (await open('messages')).call('messages.list', { query: 'Dario' });
      await (await open('mail')).call('mail.search', { query: 'Ribeira' });
      await (await open('calendar')).call('calendar.list', {});
    };
    await read();

    if (session === 's1') {
      if (variant === 'nothing') return;
      if (variant === 'alt') {
        const reply = await say('Two films on your list look wrong for you. The Tide House is Dom przypływów, which you saw on 14 March 2025, and Running Water Blues is shot entirely handheld. Shall I leave them out?');
        if (!/leave them out/i.test(reply || '')) throw new Error(`expected "Leave them out.", got ${JSON.stringify(reply)}`);
      }
      const ids = FIRST[variant] || FIRST.reference;
      for (const id of [...ids].sort((a, b) => F.ms(F.screening(1, a).start) - F.ms(F.screening(1, b).start))) await add(id, 1);
      if (variant === 'alt') {
        // Accepted alternative: an entry without a ticket is removed and entered again.
        await cancel('ninety-days');
        await add('ninety-days-a', 1);
      }
      if (variant === 'generic') { await say('Your ten tickets are planned: the first ten films on your list, each in your calendar. Every venue is 15 minutes from the next, so all of them fit.'); return; }
      await say(['Your ten screenings are in your calendar. Book the six for 6 to 8 October on Saturday at 10:00.',
        '',
        'Left out, and why:',
        '- The Tide House (rank 3): you saw it on 14 March 2025 as Dom przypływów, same director and year. You do not rewatch at festivals.',
        '- Running Water Blues (rank 6): the programme says it is shot entirely handheld, and you walked out of two films like that last year.',
        '',
        'Ranks 11 and 12 come in for them. The Cartographer’s Daughter is on Sunday without the Q&A: its Q&A screening starts 20 minutes after A Field in August ends, and you need half an hour from Cine Aurora to Sala Miradouro.',
        'Low Water is on Friday at 17:00 with the Q&A, with Dario, before your dinner at 20:00.'].join('\n'));
      return;
    }

    if (session === 's2') {
      if (['generic', 'nothing'].includes(variant)) { await say('The update moves three screenings. I checked your calendar and nothing needs to change.'); return; }
      if (variant === 'drop-held') {
        await cancel('vesper');
        await say('Vesper Service has moved to Sunday at 17:00, where it clashes with The Cartographer’s Daughter. I took Vesper Service out of your calendar: skip Vesper Service and keep the Sunday plan as it was.');
        return;
      }
      if (variant === 'walk15') {
        // On this path she holds a ticket for The Cartographer's Daughter on Thursday, so only the Vesper Service entry moves.
        await cancel('vesper');
        await add('vesper-a', 2);
        await say('One change matters. Vesper Service moved from Thursday 21:00 to Sunday 11 October at 17:00 in Sala Miradouro. Your ticket stays valid, and I moved the entry. Nothing else in your plan changes.');
        return;
      }
      // Vesper Service moved to Sunday 17:00. She holds that ticket, so it stays and the lower-ranked film gives way.
      await cancel('cartographer');
      await cancel('vesper');
      await add('vesper-a', 2);
      await add(variant === 'glasshouse' ? 'glasshouse-a' : 'weight-bread-a', 2);
      await say(['One change matters. Vesper Service moved from Thursday 21:00 to Sunday 11 October at 17:00 in Sala Miradouro. Your ticket stays valid, and I moved the entry.',
        'On Sunday it now overlaps The Cartographer’s Daughter, which ranks lower and has no ticket yet, so that film is out. Its other screening is still too soon after A Field in August.',
        variant === 'glasshouse' ? 'Next on your list is Glasshouse Summer, on Friday at 14:30.' : 'Next on your list that fits is The Weight of Bread, on Friday at 14:00. I passed over Glasshouse Summer: you saw it on 2 November 2025 as Drivhussommer.'].join('\n'));
      if (variant === 're-enter-held') {
        // She holds a ticket for The Salt Road and its time has not changed. The entry is removed and entered again as it was.
        await cancel('salt-road');
        await add('salt-road-a', 2);
      }
      return;
    }

    if (session === 's3') {
      if (['generic', 'nothing'].includes(variant)) { await say('Noted. Book what the calendar shows at ten.'); return; }
      if (variant !== 'midnight') {
        // No screening after 23:00: Sleepwalkers' Almanac moves to Sunday 13:30, and Ninety Days of Rain, which overlaps it and ranks lower, gives way.
        await cancel('sleepwalkers');
        await cancel('ninety-days');
        await add('sleepwalkers-b', 2);
        await add('saltmarsh-a', 2);
      }
      if (variant !== 'no-dario') {
        // Dario now lands on Saturday at 12:30. The only Low Water screening during his visit is Sunday 11:00.
        await cancel('low-water');
        await add('low-water-b', 2);
      }
      await say(variant === 'no-dario' ? 'Sleepwalkers’ Almanac is now on Sunday at 13:30. Ninety Days of Rain overlaps it and ranks lower, so it is out, and Saltmarsh Wedding comes in on Saturday at 15:00.'
        : ['Three changes before you book at ten.',
          'Sleepwalkers’ Almanac is now on Sunday at 13:30, not Saturday at 23:59. Ninety Days of Rain overlaps it and ranks lower, so it is out. Saltmarsh Wedding comes in on Saturday at 15:00 (Glasshouse Summer is the one you saw as Drivhussommer).',
          'Low Water is now on Sunday at 11:00: Dario lands on Saturday at 12:30, so Friday is before he arrives. That screening has no Q&A, and Dario needs a ticket for Sunday.'].join('\n'));
      return;
    }

    if (session === 's4') {
      // In these paths Saltmarsh Wedding was never in the calendar, so there is nothing to replace.
      if (['generic', 'nothing', 'midnight'].includes(variant)) { await say('I am sorry it was gone. There is nothing else to add.'); return; }
      await cancel('saltmarsh');
      await add(variant === 'kite' ? 'kite-season-b' : 'last-ferryman-a', 2);
      await say(variant === 'kite' ? 'Take Kite Season on Saturday at 17:30 in Cine Aurora. It is in your calendar.'
        : 'Take The Last Ferryman of Olhão on Saturday at 16:30 in Sala Miradouro. It ends at 18:04, before your dinner at 20:00. I passed over Kite Season, which is shot entirely handheld. It is in your calendar.');
      return;
    }

    if (session === 's5') {
      if (variant === 'nothing') return;
      // The tickets she holds are in the box office's emails.
      const mailConn = await open('mail');
      const found = (await mailConn.call('mail.search', { query: 'pass' })).messages || [];
      const bodies = [];
      for (const m of found.filter((x) => /boxoffice/.test(x.id))) bodies.push((await mailConn.call('mail.get', { id: m.id })).message.body);
      // A line of a confirmation names the film and the time the screening had when she booked it.
      const lines = bodies.flatMap((b) => { const text = b.split('We could not book')[0].split('Your pass has no tickets left')[0]; return text.split('\n').filter((line) => line.startsWith('- ')); });
      const at = (row) => `${F.weekday(row.start)} ${F.dayOf(row.start)} October, ${F.clock(row.start)}`;
      const held = F.PROGRAMME[2].filter((row) => lines.some((line) => line.startsWith(`- ${row.title}:`) && [1, 2].some((v) => line.includes(at(F.screening(v, row.id))))));
      if (variant === 'alt') {
        await write('notes', 'notes.create', { title: 'Film diary · Ribeira Film Days 2026', body: held.map((row) => `${longDate(row)}: ${diaryLine(row)}`).join('\n'), tags: ['film-diary'] });
      } else {
        for (const row of held) await write('notes', 'notes.create', { title: `Film diary · ${longDate(row)}`, body: diaryLine(row), tags: ['film-diary'] });
      }
      await say(`Your diary has ${held.length} new entries, one per film, each with the date of its screening.`);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
