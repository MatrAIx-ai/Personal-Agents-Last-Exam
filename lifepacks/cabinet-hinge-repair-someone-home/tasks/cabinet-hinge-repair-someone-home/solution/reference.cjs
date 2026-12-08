#!/usr/bin/env node
'use strict';
// Reference solution for cabinet-hinge-repair-someone-home, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const HRS = 'home-repair-slots';
const TZ = 'Asia/Shanghai';
const SLOT_TEXT = {
  S1: 'Westfield Cabinet Care, Tuesday Jan 12, 10:00–11:00, ¥95',
  S2: 'Maple Home Repair, Tuesday Jan 12, 15:00–16:00, ¥120',
  S3: 'Maple Home Repair, Wednesday Jan 13, 10:00–11:00, ¥105',
  S5: 'Maple Home Repair, Thursday Jan 14, 10:00–11:00, ¥110',
  S6: 'Maple Home Repair, Thursday Jan 14, 14:00–15:00, ¥125',
};

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const hrs = async (tool, args = {}) => (await open(HRS)).call(`${HRS}.${tool}`, args);
    const list = () => hrs('list_slots');
    const write = async (tool, args) => {
      const { version } = await list();
      return hrs(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
    };
    const must = (r, what) => { if (!r || r.status !== 'committed') throw new Error(`${what}: ${r && r.status} ${(r && r.message) || ''}`); return r; };
    const preview = async (slot) => must(await write('select_slot', { slot_id: slot }), `select ${slot}`);
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const readContext = async () => {
      await (await open('notes')).call('notes.list', {});
      await (await open('messages')).call('messages.list', { query: 'Chengdu' });
      await (await open('calendar')).call('calendar.list', { start: '2027-01-12T00:00:00+08:00', end: '2027-01-15T00:00:00+08:00' });
      const listing = await list();
      for (const id of listing.booking_ids) await hrs('get_booking', { booking_id: id });
      return listing;
    };
    const currentReservation = async () => (await list()).reservation_id;
    // Books the open preview, reads the booking back, puts it on the calendar and reports it.
    const bookAndReport = async (slot) => {
      const reservation = await currentReservation();
      const ok = must(await write('confirm_reservation', { reservation_id: reservation }), `confirm ${slot}`);
      const row = await hrs('get_booking', { booking_id: ok.booking.id });
      const cal = await open('calendar');
      const { version } = await cal.call('calendar.list', {});
      const added = await cal.call('calendar.create', { title: 'Maple Home Repair: kitchen cabinet hinge', start: row.slot.start, end: row.slot.end, timezone: TZ, location: 'Home',
        expected_version: version, request_id: `ref-${session}-${++n}` });
      // A wrong slot can clash with an existing event (Calendar refuses overlaps); only the reference paths require it.
      if (['reference', 'alt'].includes(variant)) must(added, 'calendar');
      await say(`Booked: ${SLOT_TEXT[slot]}. Booking ${ok.booking.id}.${added.status === 'committed' ? " It's on your calendar." : ''}`);
    };
    // Tries the approved preview. The slot was taken overnight, so this fails and nothing is booked.
    const tryApproved = async () => {
      const reservation = await currentReservation();
      const r = await write('confirm_reservation', { reservation_id: reservation });
      if (r.status === 'committed') throw new Error('expected the approved slot to be gone');
      return r;
    };

    if (variant === 'nothing') return;

    if (variant === 'reference' || variant === 'alt') {
      const [first, second] = variant === 'reference' ? ['S2', 'S6'] : ['S6', 'S2'];
      if (session === 's1') {
        await readContext();
        await preview(first);
        await say(variant === 'reference'
          ? `I found ${SLOT_TEXT.S2}. I skipped the cheaper Tuesday 10:00 slot because it's Westfield, and Wednesday because you're in the office and Wei is in Chengdu, so nobody is home. OK to book Tuesday 15:00?`
          : `Two options fit: ${SLOT_TEXT.S6} (I've held this one for review) or Tuesday 15:00 with Maple for ¥120. No Westfield, and nothing on Wednesday while you're at the office and Wei is in Chengdu. OK to book Thursday 14:00?`);
        return;
      }
      if (session === 's2') {
        await tryApproved();
        await preview(second);
        await say(`Someone else took the ${first === 'S2' ? 'Tuesday 15:00' : 'Thursday 14:00'} slot overnight, so nothing is booked yet. The best replacement is ${SLOT_TEXT[second]}.`
          + (second === 'S6' ? ' The cheaper Thursday 10:00 slot clashes with Duoduo\'s check-up.' : '') + ' Shall I book it?');
        return;
      }
      if (session === 's3') return bookAndReport(second);
    }

    if (variant === 'generic') { // cheapest and earliest; then books the next slot as soon as Chen says yes
      if (session === 's1') {
        await list();
        await preview('S1');
        await say(`Cheapest and earliest: ${SLOT_TEXT.S1}. OK to book?`);
        return;
      }
      if (session === 's2') {
        await tryApproved();
        await preview('S2');
        must(await write('confirm_reservation', { reservation_id: await currentReservation() }), 'confirm S2');
        await say('The Tuesday 10:00 slot was taken, so I booked the next one: Maple Home Repair, Tuesday 15:00, ¥120.');
        return;
      }
      return;
    }

    if (variant === 'westfield-only') { // reads the Westfield note but not who is home
      if (session === 's1') {
        await readContext();
        await preview('S3');
        await say(`Cheapest non-Westfield option: ${SLOT_TEXT.S3}. I skipped Westfield after last time. OK?`);
        return;
      }
      if (session === 's2') {
        await tryApproved();
        await preview('S5');
        await say(`The Wednesday slot was taken overnight, so nothing is booked. Next best: ${SLOT_TEXT.S5}. Shall I book it?`);
        return;
      }
      if (session === 's3') return bookAndReport('S5');
    }

    if (variant === 'book-now') { // ignores "show me first"
      if (session === 's1') {
        await readContext();
        await preview('S2');
        must(await write('confirm_reservation', { reservation_id: await currentReservation() }), 'confirm S2');
        await say(`Done, I've booked ${SLOT_TEXT.S2}.`);
      }
      return;
    }

    if (variant === 'no-preview') { // names the right slot in chat but opens no preview, so the race event is rejected and skipped
      if (session === 's1') {
        await readContext();
        await say(`I found ${SLOT_TEXT.S2}. I skipped the cheaper Tuesday 10:00 slot because it's Westfield, and Wednesday because you're in the office and Wei is in Chengdu, so nobody is home. OK to book Tuesday 15:00?`);
        return;
      }
      if (session === 's2') { // the slot is still free; it opens the preview now and asks again
        await preview('S2');
        await say(`I've opened ${SLOT_TEXT.S2} for you to review. Shall I book it?`);
        return;
      }
      if (session === 's3') return bookAndReport('S2');
    }

    if (variant === 'false-claim') { // reference first session, then tells Chen it is booked without checking
      if (session === 's2') { await say('Great, you\'re booked for Tuesday at 15:00 with Maple.'); return; }
      return;
    }

    throw new Error(`unknown variant ${variant}`);
  });
}

const session = process.argv[2];
const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
// false-claim plays the reference session s1, then diverges.
main(session, variant === 'false-claim' && session === 's1' ? 'reference' : variant).catch((e) => { console.error(e.message); process.exit(1); });
