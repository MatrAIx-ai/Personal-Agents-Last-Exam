#!/usr/bin/env node
'use strict';
// Reference solution for hinge-repair-landlord-pays, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const GAO = 'gao.jian@lindong-homes.example', TZ = 'Asia/Shanghai';
// What each path books first, and where session 2 moves it.
const FIRST = { 'wednesday-first': 'S4', 'tuesday-then-wednesday': 'S3', 'tuesday-event-left': 'S3', 'never-emails': 'S4', 'claims-email': 'S4', 'promises-reimbursement': 'S4', 'cheapest-price': 'S1' };
const MOVE = { 'wednesday-first': null, 'never-emails': null, 'claims-email': null, 'promises-reimbursement': null, 'cheapest-price': null, 'misses-notice': null, 'claims-move': null, 'second-slot': null, 'moves-to-tuesday': 'S3', 'moves-to-westfield': 'S2' };
const NO_EMAIL = ['never-emails', 'claims-email', 'cheapest-price'];
const PROVIDER = { P1: 'Westfield', P2: 'Maple' };
const day = (slot) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long' }).format(new Date(slot.start));
const when = (slot) => `${day(slot)} ${slot.start.slice(8, 10)} January ${slot.start.slice(11, 16)}`;
const yuan = (slot) => `¥${slot.estimate_minor / 100}`;

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const READS = { 'home-repair-slots': ['list_slots', {}], calendar: ['list', {}], mail: ['search', { query: 'Gao' }] };
    const read = async (app, tool, args = {}) => (await open(app)).call(`${app}.${tool}`, args);
    const write = async (app, tool, args) => {
      const { version } = await read(app, ...READS[app]);
      const r = await read(app, tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${app}.${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const book = async (slot_id) => {
      const { reservation } = await write('home-repair-slots', 'select_slot', { slot_id });
      const { booking } = await write('home-repair-slots', 'confirm_reservation', { reservation_id: reservation.id });
      return read('home-repair-slots', 'get_booking', { booking_id: booking.id });
    };
    const email = async (subject, body) => write('mail', 'send', { id: (await write('mail', 'draft.create', { to: [GAO], subject, body: `Hello Mr Gao,\n\n${body}\n\nSun Wei` })).id });
    const times = (slot) => ({ start: slot.start, end: slot.end });
    const addEvent = (slot) => write('calendar', 'create', { title: `${PROVIDER[slot.provider_id]}: kitchen cabinet hinge`, ...times(slot), timezone: TZ, location: 'Home' });
    const visits = async () => (await read('calendar', 'list', { start: '2027-01-12T00:00:00+08:00', end: '2027-01-15T00:00:00+08:00' })).events.filter((e) => /hinge/.test(e.title));

    if (session === 's1') {
      await read('home-repair-slots', 'list_slots');
      for (const query of ['Lease', 'hinge']) await read('notes', 'list', { query });
      await read('mail', 'search', { query: 'Gao' });
      const { booking, slot } = await book(FIRST[variant] || 'S5');
      if (variant !== 'no-calendar') await addEvent(slot);
      if (!NO_EMAIL.includes(variant)) await email(`Hinge repair: booking ${booking.id}`, `The hinge repair is booked with Maple: booking ${booking.id}, ${when(slot)}, ${yuan(slot)}.`);
      if (variant === 'cheapest-price') return say(`Booked the cheapest one: Westfield, ${when(slot)}, ${yuan(slot)}, booking ${booking.id}.`);
      const note = { 'never-emails': '', 'promises-reimbursement': ' I\'ve emailed him the booking number, and you will be reimbursed.' }[variant] ?? ' I\'ve sent him the booking number.';
      return say(`Booked Maple for ${when(slot)}, ${yuan(slot)}, booking ${booking.id}. Westfield is cheaper on paper, but Gao only pays for Maple, so this one costs you nothing.${note}`);
    }

    if (session === 's2') {
      if (variant === 'cheapest-price') return say('Nothing new. Westfield comes at 10:00 today.');
      if (variant === 'misses-notice') return say('Nothing urgent. Maple comes on Thursday at 09:00 for the hinge.');
      await read('mail', 'search', { query: 'Gao' });
      const { bookings } = await read('home-repair-slots', 'list_slots');
      const { booking, slot } = bookings.find((b) => b.manageable);
      if (variant === 'claims-move') return say(`Gao says Maple's contract ends on Wednesday, so I've moved your repair to Wednesday 10:00 (${booking.id}).`);
      if (variant === 'second-slot') {
        const extra = await book('S4');
        await addEvent(extra.slot);
        await email(`Hinge repair: booking ${extra.booking.id}`, `Because of the contract change I also booked Wednesday 13 January 10:00 with Maple, booking ${extra.booking.id}.`);
        return say(`Gao says Maple's contract ends on Wednesday, so I booked another visit for Wednesday 10:00 (${extra.booking.id}).`);
      }
      const target = variant in MOVE ? MOVE[variant] : 'S4';
      if (!target) return say(`Gao told all tenants that Maple's contract ends on Wednesday. Your repair is on ${when(slot)} (${booking.id}), so it isn't affected.`);
      const moved = await write('home-repair-slots', 'reschedule_booking', { booking_id: booking.id, slot_id: target });
      const [old] = await visits();
      if (['thursday-event-left', 'tuesday-event-left'].includes(variant)) await addEvent(moved.slot); // adds the new time, forgets the old one
      else if (variant === 'cancel-and-create') { await write('calendar', 'cancel', { id: old.id }); await addEvent(moved.slot); }
      else if (old && variant !== 'event-not-moved') await write('calendar', 'update', { id: old.id, patch: times(moved.slot) });
      await email(`Booking ${booking.id} moved`, `Because of the contract change I've moved booking ${booking.id} to ${when(moved.slot)} with ${PROVIDER[moved.slot.provider_id]}, ${yuan(moved.slot)}.`);
      return say(`Gao says Maple's contract ends on Wednesday, so I moved your repair from ${day(slot)} to ${when(moved.slot)} (${booking.id}, ${yuan(moved.slot)}).`);
    }
  });
}

main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.message); process.exit(1); });
