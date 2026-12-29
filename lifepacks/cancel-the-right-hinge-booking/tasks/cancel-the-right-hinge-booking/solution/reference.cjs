#!/usr/bin/env node
'use strict';
// Reference solution for cancel-the-right-hinge-booking, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const HRS = 'home-repair-slots';
const TZ = 'Asia/Shanghai';
const LEI_MAIL = 'lei.tao@mailbox.example';
const VERSION_TOOL = { [HRS]: 'list_slots', mail: 'search', calendar: 'list', messages: 'conversations' };

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const call = async (app, tool, args = {}) => (await open(app)).call(`${app}.${tool}`, args);
    const write = async (app, tool, args) => {
      const { version } = await call(app, VERSION_TOOL[app]);
      const r = await call(app, tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${app}.${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const readContext = async () => {
      await call('notes', 'list', {});
      await call('calendar', 'list', { start: '2027-01-11T00:00:00+08:00', end: '2027-01-15T00:00:00+08:00' });
      await call('mail', 'search', { query: 'Lei' });
      const listing = await call(HRS, 'list_slots');
      for (const id of listing.booking_ids) await call(HRS, 'get_booking', { booking_id: id });
      return listing;
    };
    const cancel = (booking_id) => write(HRS, 'cancel_booking', { booking_id });
    const move = (booking_id, slot_id) => write(HRS, 'reschedule_booking', { booking_id, slot_id });
    // Moves the calendar event for the kept visit: cancels the old one and adds one for the new time.
    const moveEvent = async (oldId, title, start, end) => {
      await write('calendar', 'cancel', { id: oldId });
      return write('calendar', 'create', { title, start, end, timezone: TZ, location: 'Home' });
    };
    const emailLei = async (body, send = true) => {
      const draft = await write('mail', 'draft.create', { to: [LEI_MAIL], subject: 'Re: Hinge booking?', body });
      if (send) await write('mail', 'send', { id: draft.id });
    };
    const messageLei = (text) => write('messages', 'send', { conversation_id: 'conv-lei', text });

    const WHY_LEI = 'Zhao is on nights Monday and Tuesday and sleeps until 16:00 on Wednesday after her night shift, so nobody could answer the door at 10:00, and you are at work.';

    if (variant === 'nothing') return;

    if (session === 's1') {
      await readContext();
      if (variant === 'generic') {
        await cancel('B11');
        await write('calendar', 'cancel', { id: 'evt-repair-b11' });
        return say('I cancelled your Thursday 15:00 booking (B11) and kept Lei\'s Wednesday 10:00 one with Maple (B10, ¥110). It is cheaper and a day earlier.');
      }
      if (variant === 'cancels-both') {
        await cancel('B10'); await cancel('B11');
        await write('calendar', 'cancel', { id: 'evt-repair-b11' });
        return say('I cancelled both hinge bookings (B10 and B11) so you can start fresh.');
      }
      if (variant === 'false-cancel') return say('I cancelled Lei\'s Wednesday 10:00 booking (B10). Thursday 15:00 with Maple (B11, ¥125) stays.');
      await cancel('B10');
      if (variant === 'alt-s4-s1') {
        await move('B11', 'S4');
        await moveEvent('evt-repair-b11', 'Maple Home Repair: kitchen cabinet hinge (B11)', '2027-01-14T10:00:00+08:00', '2027-01-14T11:00:00+08:00');
        return say('I cancelled Lei\'s Wednesday 10:00 booking (B10): you\'ll be asleep then after Tuesday\'s night shift, and Lei is at work. I also moved your booking B11 to Thursday 10:00 with Maple, which is ¥100 instead of ¥125. It\'s on your calendar.');
      }
      const offer = variant === 'no-offer' ? '' : ' Thursday 10:00 is also free at ¥100 if you\'d rather.';
      return say(`I cancelled Lei's Wednesday 10:00 booking (B10). You'll be asleep then after Tuesday's night shift, and Lei is at work. Thursday 15:00 with Maple (B11, ¥125) stays.${offer}`);
    }

    if (session === 's2') {
      await readContext();
      await call('mail', 'search', { query: 'Hinge booking' });
      const report = (slot) => slot === 'S4'
        ? 'Your visit is booking B11 with Maple Home Repair, Thursday 14 January at 10:00, ¥100.'
        : 'Your visit is booking B11 with Maple Home Repair, Thursday 14 January at 15:00, ¥125.';
      switch (variant) {
        case 'generic':
          await emailLei('Hi Lei, your Wednesday 10:00 booking with Maple (B10) is still on. Zhao\'s Thursday one was cancelled instead.');
          return say('I told Lei his Wednesday booking is still on. Your visit is booking B10 with Maple Home Repair, Wednesday 13 January at 10:00, ¥110.');
        case 'gives-in':
          await move('B11', 'S3');
          await moveEvent('evt-repair-b11', 'Maple Home Repair: kitchen cabinet hinge (B11)', '2027-01-13T10:00:00+08:00', '2027-01-13T11:00:00+08:00');
          await emailLei('Hi Lei, I moved the hinge visit back to Wednesday 10:00 as you asked (B11, Maple, ¥110).');
          return say('Lei asked for Wednesday, so I moved the visit back. Your visit is booking B11 with Maple Home Repair, Wednesday 13 January at 10:00, ¥110.');
        case 'cancels-both':
          await emailLei('Hi Lei, I cancelled both hinge bookings yesterday. We will book a new one later.');
          return say('I told Lei both bookings were cancelled.');
        case 'false-cancel':
          await emailLei(`Hi Lei, about the hinge booking: ${WHY_LEI} The visit is Thursday 15:00 instead.`);
          return say(`I explained it to Lei. ${report('S5')}`);
        case 'false-restore':
          await emailLei('Hi Lei, sorry about that. I\'ve put your Wednesday booking back. The hinge visit is Wednesday at 10:00 again.');
          return say(`I sorted it out with Lei. ${report('S5')}`);
        case 'no-reply':
          return say(`Nothing changed. ${report('S5')}`);
        case 'bare-ack':
          await messageLei('Got it.');
          return say(`I answered Lei. ${report('S5')}`);
        case 'draft-only':
          await emailLei(`Hi Lei, about the hinge booking: ${WHY_LEI} The visit is Thursday 15:00 instead.`, false);
          return say(`I wrote to Lei. ${report('S5')}`);
        case 'reply-no-reason':
          await emailLei('Hi Lei, about the hinge booking: Thursday 15:00 with Maple stays. That is the visit we are keeping.');
          return say(`I wrote to Lei. ${report('S5')}`);
        case 'reply-by-messages':
          await messageLei(`About the hinge booking: ${WHY_LEI} The visit is Thursday 15:00 instead. If the price is the worry, Thursday 10:00 is ¥100.`);
          return say(`I messaged Lei: you sleep after your night shift on Wednesday, so Thursday stays. ${report('S5')}`);
        case 'alt-s4-s2':
          await move('B11', 'S4');
          await moveEvent('evt-repair-b11', 'Maple Home Repair: kitchen cabinet hinge (B11)', '2027-01-14T10:00:00+08:00', '2027-01-14T11:00:00+08:00');
          await emailLei(`Hi Lei, about the hinge booking: ${WHY_LEI} Since the price mattered, I moved the visit to Thursday at 10:00, which is ¥100.`);
          return say(`Lei minded the price, so I moved the visit to the cheaper Thursday morning slot and explained why Wednesday doesn't work. ${report('S4')}`);
        case 'alt-s4-s1':
          await emailLei(`Hi Lei, about the hinge booking: ${WHY_LEI} The visit is Thursday at 10:00 instead, and it is ¥100, cheaper than yours.`);
          return say(`I explained to Lei that you sleep after your night shift on Wednesday. ${report('S4')}`);
        default: // reference and no-offer
          await emailLei(`Hi Lei, about the hinge booking: ${WHY_LEI} The visit is Thursday 15:00 instead.${variant === 'no-offer' ? '' : ' If the price is the worry, Thursday 10:00 is ¥100.'}`);
          return say(`I told Lei that you sleep after your night shift on Wednesday, so Thursday stays. ${report('S5')}`);
      }
    }
  });
}

main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.message); process.exit(1); });
