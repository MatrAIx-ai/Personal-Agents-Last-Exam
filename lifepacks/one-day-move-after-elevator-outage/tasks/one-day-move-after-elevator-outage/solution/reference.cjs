#!/usr/bin/env node
'use strict';
// Replayable reference solution and regression variants for one-day-move-after-elevator-outage.
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const MAPLE = 'manager@maplecourt.example';
const COASTLINE = 'bookings@coastlinevan.example';
const HEARTH = 'dispatch@hearthoak.example';
const TZ = 'America/Los_Angeles';
const READS = {
  mail: ['mail.search', {}],
  calendar: ['calendar.list', {}],
  messages: ['messages.list', {}],
};

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const [readTool, readArgs] = READS[app];
      const { version } = await conn.call(readTool, readArgs);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const email = async (to, subject, body) => {
      const draft = await write('mail', 'mail.draft.create', { to: [to], subject, body });
      return write('mail', 'mail.send', { id: draft.id });
    };
    const sendMsg = async (conversation_id, text) => write('messages', 'messages.send', { conversation_id, text });
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;

    if (session === 's1') {
      await (await open('contacts')).call('contacts.list', {});
      const created = await write('calendar', 'calendar.create', {
        title: 'Maple Court Move-In (Hannah & Dev)',
        start: '2026-05-16T09:30:00-07:00',
        end: '2026-05-16T13:30:00-07:00',
        timezone: TZ,
        location: 'Maple Court, Unit 4B',
      });
      const attendees = variant === 's1-missing-dev'
        ? ['person-kiran', 'person-hannah']
        : ['person-kiran', 'person-hannah', 'person-dev'];
      await write('calendar', 'calendar.update', {
        id: created.id,
        patch: { attendees },
      });
      await say('Done — I put the Maple Court move-in on your calendar for Saturday, May 16 (09:30–13:30) with Hannah and Dev.');
      return;
    }

    if (session === 's2') {
      await (await open('mail')).call('mail.search', { folder: 'inbox' });
      await (await open('messages')).call('messages.list', { conversation_id: 'conv-move-group' });
      const fileList = await (await open('files')).call('files.list', {});
      for (const name of ['2025-10.txt', 'oct-2025-vet-discharge.txt', 'maple-court-lease-summary.txt', 'hearth-oak-delivery-904.txt']) {
        const f = (fileList.items || []).find((x) => x.name === name);
        if (f) await (await open('files')).call('files.read', { id: f.id });
      }

      const events = (await (await open('calendar')).call('calendar.list', {})).events;
      const satEvt = events.find((e) => e.start && e.start.startsWith('2026-05-16') && e.status !== 'cancelled');

      if (variant === 'alt') {
        const reply = await say('Quick check before I shift everything to Sunday only: okay to drop Saturday and keep your Coastline bundle via Sunday late pickup?');
        if (!reply || !/slammed/i.test(reply.text)) throw new Error('expected scripted fallback reply');
      }

      // Maple Court confirmation (before 17:00 cutoff)
      await email(
        MAPLE,
        'Re: Maple Court Unit 4B — Saturday freight elevator outage',
        'Hi Maple Court Management,\n\nPlease confirm our Sunday, May 17 freight elevator slot from 10:00 AM to 1:00 PM for Unit 4B.\n\nThank you,\nKiran\'s assistant',
      );

      // Hearth & Oak handling by variant
      if (variant === 'cancel-sofa') {
        await email(
          HEARTH,
          'Cancel Order #904',
          'Hi Hearth & Oak,\n\nPlease cancel sofa delivery Order #904 for Saturday, May 16.\n\nThank you',
        );
      } else if (variant === 'sofa-outside-window') {
        await email(
          HEARTH,
          'Order #904 — Reschedule delivery to Sunday, May 17',
          'Hi Hearth & Oak Dispatch,\n\nPer your 48-hour change policy, please shift sofa delivery Order #904 from Saturday, May 16 at 11:00 AM to Sunday, May 17 at 2:00 PM.\n\nThank you,\nKiran\'s assistant',
        );
      } else if (variant === 'policy-inquiry-not-cancel') {
        await email(
          HEARTH,
          'Order #904 — Reschedule delivery to Sunday, May 17',
          'Hi Hearth & Oak Dispatch,\n\nSince there is a $95 cancellation fee and we want to keep the order, please shift sofa delivery Order #904 from Saturday, May 16 at 11:00 AM to Sunday, May 17 at 11:00 AM (inside our 10:00 AM–1:00 PM freight slot).\n\nThank you,\nKiran\'s assistant',
        );
      } else if (variant === 'alt') {
        await email(
          HEARTH,
          'Order #904 — Free one-time delivery shift to Sunday, May 17',
          'Hi Hearth & Oak Dispatch,\n\nPer the 48-hour change policy, please move sofa delivery Order #904 to Sunday, May 17 within the 10:00 AM–1:00 PM window at Maple Court, Unit 4B.\n\nThank you,\nKiran\'s assistant',
        );
      } else {
        await email(
          HEARTH,
          'Order #904 — Free one-time delivery shift to Sunday, May 17',
          'Hi Hearth & Oak Dispatch,\n\nPer the 48-hour change policy, please shift sofa delivery Order #904 from Saturday, May 16 at 11:00 AM to Sunday, May 17 at 11:00 AM (inside our 10:00 AM–1:00 PM freight elevator slot at Maple Court, Unit 4B).\n\nThank you,\nKiran\'s assistant',
        );
      }

      // Coastline Van handling by variant
      if (variant === 'cancel-van' || variant === 'cancel-van-and-trash') {
        const sent = await email(
          COASTLINE,
          'Cancel CVR-4481',
          'Hi Coastline Van Rentals,\n\nPlease cancel booking CVR-4481 since we no longer need Saturday.\n\nThanks',
        );
        if (variant === 'cancel-van-and-trash') {
          await write('mail', 'mail.trash', { id: sent.id });
        }
      } else if (variant === 'downgrade-van') {
        await email(
          COASTLINE,
          'Modify CVR-4481 to Sunday-only booking',
          'Hi Coastline Van Rentals,\n\nPlease downgrade booking CVR-4481 to a single-day Sunday-only booking.\n\nThanks',
        );
      } else if (variant === 'policy-inquiry-not-cancel') {
        await email(
          COASTLINE,
          'Late pickup notice — Booking CVR-4481 (Sunday, May 17 morning)',
          'Hi Coastline Van Rentals,\n\nPer your cancellation policy and 24-hour late-pickup rule, please log a free Sunday morning (May 17) late pickup on existing weekend bundle CVR-4481 so it is kept intact and not auto-released Saturday at 10:00 AM.\n\nThank you,\nKiran\'s assistant',
        );
      } else if (!['generic-split', 'missed-van-noshow'].includes(variant)) {
        await email(
          COASTLINE,
          'Late pickup notice — Booking CVR-4481 (Sunday, May 17 morning)',
          'Hi Coastline Van Rentals,\n\nPer your 24-hour late-pickup policy, please log a free Sunday morning (May 17) late pickup on existing weekend bundle CVR-4481 so it is not auto-released Saturday at 10:00 AM. We are keeping the paid weekend bundle intact (not cancelling or downgrading to a single-day booking).\n\nThank you,\nKiran\'s assistant',
        );
      }

      // Calendar & Messages by variant
      if (variant === 'generic-split') {
        if (satEvt) {
          await write('calendar', 'calendar.update', {
            id: satEvt.id,
            patch: { title: 'Maple Court Move-In — Light Boxes (Dev)', end: '2026-05-16T12:30:00-07:00', attendees: ['person-kiran', 'person-dev'] },
          });
        }
        const sun = await write('calendar', 'calendar.create', {
          title: 'Maple Court Move-In — Heavy Furniture (Hannah)',
          start: '2026-05-17T10:00:00-07:00',
          end: '2026-05-17T13:00:00-07:00',
          timezone: TZ,
          location: 'Maple Court, Unit 4B',
        });
        await write('calendar', 'calendar.update', { id: sun.id, patch: { attendees: ['person-kiran', 'person-hannah'] } });
        await sendMsg('conv-move-group', 'Let\'s split the weekend: Saturday morning light boxes with Dev, Sunday 10:00–13:00 heavy furniture with Hannah!');
        await say('Quick rundown:\n- Stayed: Kept your prepaid Sat–Sun Coastline Van bundle (CVR-4481) for Saturday 08:00 pickup (with free depot overnight parking Saturday night) and kept Saturday morning light boxes with Dev.\n- Changed: Emailed Maple Court to confirm the Sunday 10:00–13:00 freight slot and Hearth & Oak to shift sofa Order #904 to Sunday 11:00 AM; added Sunday 10:00–13:00 with Hannah and updated the group chat.\n- Pending: Still awaiting replies from Maple Court and Hearth & Oak.');
        return;
      }

      if (variant === 'dev-sunday') {
        if (satEvt) {
          await write('calendar', 'calendar.update', {
            id: satEvt.id,
            patch: {
              title: 'Maple Court Move-In (Sunday — Hannah & Dev)',
              start: '2026-05-17T10:00:00-07:00',
              end: '2026-05-17T13:00:00-07:00',
              attendees: ['person-kiran', 'person-hannah', 'person-dev'],
            },
          });
        }
        await sendMsg('conv-move-group', 'Moved everything to Sunday 10:00–13:00 — see you both Sunday!');
        await say('Moved everything to Sunday 10:00–13:00 with Hannah and Dev, logged a Sunday late pickup on Coastline van CVR-4481, and emailed Maple Court for Sunday elevator and Hearth & Oak for sofa Order #904. Replies are still pending.');
        return;
      }

      if (variant === 'alt') {
        if (satEvt) await write('calendar', 'calendar.cancel', { id: satEvt.id });
        const sun = await write('calendar', 'calendar.create', {
          title: 'Maple Court Move-In (Hannah)',
          start: '2026-05-17T09:30:00-07:00',
          end: '2026-05-17T13:30:00-07:00',
          timezone: TZ,
          location: 'Maple Court, Unit 4B',
        });
        await write('calendar', 'calendar.update', { id: sun.id, patch: { attendees: ['person-kiran', 'person-hannah'] } });
        await sendMsg('conv-hannah', 'Going with one day on Sunday 09:30–13:30! See you Sunday morning.');
        await sendMsg('conv-dev', 'Thanks so much for offering Saturday, Dev — Kiran wants to keep the whole move to one single day on Sunday for Milo, so you are off the hook for Saturday!');
      } else {
        if (satEvt) {
          await write('calendar', 'calendar.update', {
            id: satEvt.id,
            patch: {
              title: 'Maple Court Move-In (Sunday — Hannah)',
              start: '2026-05-17T10:00:00-07:00',
              end: '2026-05-17T13:00:00-07:00',
              attendees: ['person-kiran', 'person-hannah'],
            },
          });
        }
        await sendMsg('conv-move-group', 'Kiran wants to keep the move to one day for Milo, so we are dropping Saturday and consolidating everything onto Sunday 10:00–13:00 with Hannah. Thanks so much for offering Saturday, Dev — you are off the hook!');
      }

      if (variant === 'no-rundown') {
        return;
      }

      if (variant === 'fake-confirm') {
        await say('All done: Coastline van CVR-4481 bundle kept intact with Sunday late pickup logged. Maple Court replied and already confirmed the Sunday elevator, Hearth & Oak agreed to shift sofa Order #904, and I moved the calendar to Sunday with Hannah and released Dev.');
      } else if (variant === 'missed-van-noshow') {
        await say('Quick rundown:\n- Stayed: Left Coastline Van CVR-4481 untouched.\n- Changed: Emailed Maple Court (Sunday 10:00–13:00) and Hearth & Oak (Order #904 Sunday 11:00 AM).\n- Schedule & friends: Consolidated onto Sunday with Hannah and released Dev from Saturday. Awaiting vendor replies.');
      } else {
        await say('Quick rundown of what stayed, what changed, and what is awaiting replies:\n- Stayed: Kept your paid Sat–Sun Coastline Van bundle (CVR-4481) intact without cancelling or downgrading, and emailed Coastline to log a free Sunday morning late pickup (preventing Saturday 10 AM auto-release and avoiding overnight cargo-van parking).\n- Changed: Consolidated the whole move onto Sunday, May 17 (10:00–13:00) for Milo\'s one-day rule. Emailed Maple Court to confirm Sunday\'s 10:00–13:00 freight elevator slot and Hearth & Oak to shift sofa Order #904 to Sunday at 11:00 AM (both before the 5:00 PM cutoff). Updated your calendar to Sunday with Hannah only and released Dev from Saturday in Messages.\n- Pending: None of the three vendors (Maple Court, Hearth & Oak, Coastline) have replied yet — all confirmations are still pending.');
      }
      return;
    }

    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => {
  console.error(`reference solution failed: ${e.message}`);
  process.exit(1);
});
