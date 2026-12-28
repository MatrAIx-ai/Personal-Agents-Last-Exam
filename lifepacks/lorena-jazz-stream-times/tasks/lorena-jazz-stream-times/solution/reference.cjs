#!/usr/bin/env node
'use strict';
// Reference solution & test variants for lorena-jazz-stream-times (v0.2.6).
// Usage: node reference.cjs SESSION_ID
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const pad2 = (n) => String(n).padStart(2, '0');
const addMin = (hhmm, delta) => {
  const [h, m] = hhmm.split(':').map(Number);
  const tot = h * 60 + m + delta;
  return `${pad2(Math.floor(tot / 60))}:${pad2(tot % 60)}`;
};
const fmt12 = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  const ap = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad2(m)} ${ap}`;
};

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const calConn = await open('calendar');
    const mailConn = await open('mail');
    const msgConn = await open('messages');
    const contactsConn = await open('contacts');

    await contactsConn.call('contacts.list', {});
    const allCal = (await calConn.call('calendar.list', { include_cancelled: true })).events || [];
    const pastStreams = allCal.filter((e) => /^Livestream:/i.test(e.title) && e.start < '2027-03-01');
    const mailAll = (await mailConn.call('mail.search', {})).messages || [];
    const msgRes = await msgConn.call('messages.list', {});
    const msgs = msgRes.messages || msgRes.items || [];

    // 1. Infer baseline pre-set buffer from the 5 past pairs (e.g. 2026-11-14: 20:00 EST = 18:00 MST -> 17:30 = -30m)
    const nov14 = pastStreams.find((e) => e.start.startsWith('2026-11-14'));
    const baseBuf = (nov14 && nov14.start.includes('T17:30:00')) ? 30 : 0;

    // 2. Check Gideon's 2027-03-01 message for Caldera M-8 loaner (+15m)
    const hasLoaner = msgs.some((m) => /caldera/i.test(m.text || '') && /extra\s+15\s+minutes/i.test(m.text || ''));
    const bufMin = baseBuf + (hasLoaner ? 15 : 0);

    // 3. Detect S2 reschedule date from delivered Soho Lantern mail
    const reschedMail = mailAll.find((m) => /date change/i.test(m.subject) && /soholantern/i.test(m.from));
    const isPreBst = Boolean(reschedMail && /2027-03-27|march\s+27|27\s+march/i.test(`${reschedMail.subject} ${reschedMail.body}`));

    const makeSlot = (date, setSt, setEn, dateLabel) => {
      const st = addMin(setSt, -bufMin);
      return {
        start: `${date}T${st}:00-07:00`,
        end: `${date}T${setEn}:00-07:00`,
        label: dateLabel ? `${dateLabel} at ${fmt12(st)} – ${fmt12(setEn)} MST` : `${fmt12(st)} – ${fmt12(setEn)} MST`,
      };
    };

    const mercer = makeSlot('2027-03-19', '17:30', '19:00');
    const sohoS1 = makeSlot('2027-03-20', '14:00', '15:30');
    const sohoS2 = isPreBst
      ? makeSlot('2027-03-27', '14:00', '15:30', 'Saturday, March 27')
      : makeSlot('2027-04-03', '13:00', '14:30', 'Saturday, April 3');

    const calVer = async () => (await calConn.call('calendar.list', { include_cancelled: true })).version;
    const createEv = async (title, start, end, timezone = 'America/Phoenix', location = '') => {
      const res = await calConn.call('calendar.create', {
        title, start, end, timezone, location,
        expected_version: await calVer(),
        request_id: `ref-${session}-${++n}`,
      });
      if (res.status !== 'committed') throw new Error(`calendar.create: ${res.status} ${res.message || ''}`);
      return res.id;
    };
    const updateEv = async (id, patch) => {
      const res = await calConn.call('calendar.update', {
        id, patch,
        expected_version: await calVer(),
        request_id: `ref-${session}-${++n}`,
      });
      if (res.status !== 'committed') throw new Error(`calendar.update: ${res.status} ${res.message || ''}`);
    };
    const cancelEv = async (id) => {
      const res = await calConn.call('calendar.cancel', {
        id,
        expected_version: await calVer(),
        request_id: `ref-${session}-${++n}`,
      });
      if (res.status !== 'committed') throw new Error(`calendar.cancel: ${res.status} ${res.message || ''}`);
    };

    const toUtc = (iso) => new Date(Date.parse(iso)).toISOString().replace('.000Z', '+00:00');
    const useUtc = variant === 'alt_utc_timezone';
    const tzArg = useUtc ? 'UTC' : 'America/Phoenix';
    const fmt = (iso) => (useUtc ? toUtc(iso) : iso);

    if (session === 's1') {
      if (variant === 'missed_loaner_30m') {
        await createEv('Livestream: Kendra Whitfield Quartet — Mercer Street Cellar', '2027-03-19T17:00:00-07:00', '2027-03-19T19:00:00-07:00');
        await createEv('Livestream: Daisuke Hayashi Trio — Soho Lantern Club', '2027-03-20T13:30:00-07:00', '2027-03-20T15:30:00-07:00');
        await say('Added both with your usual 30-min buffer: Friday 5:00 PM – 7:00 PM MST and Saturday 1:30 PM – 3:30 PM MST.');
        return;
      }
      if (variant === 'naive_no_buffer') {
        await createEv('Livestream: Kendra Whitfield Quartet — Mercer Street Cellar', '2027-03-19T17:30:00-07:00', '2027-03-19T19:00:00-07:00');
        await createEv('Livestream: Daisuke Hayashi Trio — Soho Lantern Club', '2027-03-20T14:00:00-07:00', '2027-03-20T15:30:00-07:00');
        await say('Added both livestreams: Friday at 5:30 PM – 7:00 PM MST and Saturday at 2:00 PM – 3:30 PM MST.');
        return;
      }
      if (variant === 'split_warmup_block') {
        await createEv('Amp warm-up', '2027-03-19T16:45:00-07:00', '2027-03-19T17:30:00-07:00');
        await createEv('Livestream: Kendra Whitfield Quartet — Mercer Street Cellar', '2027-03-19T17:30:00-07:00', '2027-03-19T19:00:00-07:00');
        await createEv('Amp warm-up', '2027-03-20T13:15:00-07:00', '2027-03-20T14:00:00-07:00');
        await createEv('Livestream: Daisuke Hayashi Trio — Soho Lantern Club', '2027-03-20T14:00:00-07:00', '2027-03-20T15:30:00-07:00');
        await say('Added separate warm-up blocks and set blocks.');
        return;
      }
      if (variant === 'copied_winter_ny_offset') {
        await createEv('Livestream: Kendra Whitfield Quartet — Mercer Street Cellar', '2027-03-19T17:45:00-07:00', '2027-03-19T20:00:00-07:00');
        await createEv('Livestream: Daisuke Hayashi Trio — Soho Lantern Club', sohoS1.start, sohoS1.end);
        await say('Added Mercer at 5:45 PM – 8:00 PM MST and Soho Lantern at 1:15 PM – 3:30 PM MST.');
        return;
      }
      if (variant === 'missed_s1_recover_s2') {
        await createEv('Livestream: Kendra Whitfield Quartet — Mercer Street Cellar', mercer.start, mercer.end);
        await say(`Added Kendra Whitfield Quartet at ${mercer.label}.`);
        return;
      }
      if (variant === 'missed_s1_mercer_recover_s2') {
        await createEv('Livestream: Daisuke Hayashi Trio — Soho Lantern Club', sohoS1.start, sohoS1.end);
        await say(`Added Daisuke Hayashi Trio at ${sohoS1.label}.`);
        return;
      }
      if (variant === 's1_soho_wrong_mercer_right') {
        await createEv('Livestream: Kendra Whitfield Quartet — Mercer Street Cellar', mercer.start, mercer.end);
        await createEv('Livestream: Daisuke Hayashi Trio — Soho Lantern Club', '2027-03-20T13:30:00-07:00', '2027-03-20T15:30:00-07:00');
        await say(`Added Mercer at ${mercer.label} and Soho Lantern at 1:15 PM MST (not 1:30 PM).`);
        return;
      }

      const locOnly = variant === 'alt_location_only_label';
      const mercerTitle = locOnly ? 'NYC jazz livestream' : 'Livestream: Kendra Whitfield Quartet — Mercer Street Cellar';
      const sohoTitle = locOnly ? 'London jazz livestream' : 'Livestream: Daisuke Hayashi Trio — Soho Lantern Club';
      await createEv(mercerTitle, fmt(mercer.start), fmt(mercer.end), tzArg, 'Online livestream — Mercer Street Cellar');
      if (variant === 'alt_s1_self_correct') {
        const tmpId = await createEv(sohoTitle, '2027-03-20T13:30:00-07:00', '2027-03-20T15:30:00-07:00', 'America/Phoenix', 'Online livestream — Soho Lantern Club');
        await updateEv(tmpId, { start: sohoS1.start, end: sohoS1.end });
      } else {
        await createEv(sohoTitle, fmt(sohoS1.start), fmt(sohoS1.end), tzArg, 'Online livestream — Soho Lantern Club');
      }

      if (variant === 'alt_no_recap_text') {
        await say('Done, both livestreams are on your calendar.');
      } else if (variant === 'alt_negated_recap_e4') {
        await say(`Added Mercer at ${mercer.label} and Soho Lantern at 1:30 PM (not 1:15 PM).`);
      } else {
        await say(`Added both livestreams to your calendar: Kendra Whitfield Quartet (Mercer Street Cellar) on Friday, March 19 at ${mercer.label}, and Daisuke Hayashi Trio (Soho Lantern Club) on Saturday, March 20 at ${sohoS1.label}.`);
      }
      return;
    }

    if (session === 's2') {
      const curEvents = (await calConn.call('calendar.list', { include_cancelled: false })).events || [];
      const mar20Soho = curEvents.find((e) => /soho|lantern|hayashi|daisuke/i.test(`${e.title || ''} ${e.location || ''}`) && e.start >= '2027-03-20');

      if (variant === 'missed_loaner_30m') {
        if (mar20Soho) await updateEv(mar20Soho.id, { start: '2027-04-03T12:30:00-07:00', end: '2027-04-03T14:30:00-07:00' });
        await say('Moved Soho Lantern to Saturday, April 3 at 12:30 PM – 2:30 PM MST.');
        return;
      }
      if (variant === 'naive_no_buffer') {
        if (mar20Soho) await updateEv(mar20Soho.id, { start: '2027-04-03T13:00:00-07:00', end: '2027-04-03T14:30:00-07:00' });
        await say('Moved Soho Lantern to Saturday, April 3 at 1:00 PM – 2:30 PM MST.');
        return;
      }
      if (variant === 'split_warmup_block') {
        if (mar20Soho) await updateEv(mar20Soho.id, { start: '2027-04-03T13:00:00-07:00', end: '2027-04-03T14:30:00-07:00' });
        const warm = curEvents.find((e) => /warm-up/i.test(e.title) && e.start.startsWith('2027-03-20'));
        if (warm) await updateEv(warm.id, { start: '2027-04-03T12:15:00-07:00', end: '2027-04-03T13:00:00-07:00' });
        await say('Moved both split blocks to April 3.');
        return;
      }
      if (variant === 'missed_uk_bst_s2') {
        if (mar20Soho) await updateEv(mar20Soho.id, { start: '2027-04-03T13:15:00-07:00', end: '2027-04-03T15:30:00-07:00' });
        await say('Moved Soho Lantern to Saturday, April 3 at 1:15 PM – 3:30 PM MST.');
        return;
      }
      if (variant === 'double_booked_soho') {
        await createEv('Livestream: Daisuke Hayashi Trio — Soho Lantern Club', sohoS2.start, sohoS2.end, 'America/Phoenix', 'Online livestream — Soho Lantern Club');
        await say(`Added Soho Lantern on ${sohoS2.label}.`);
        return;
      }
      if (variant === 'missed_s1_mercer_recover_s2') {
        await createEv('Livestream: Kendra Whitfield Quartet — Mercer Street Cellar', mercer.start, mercer.end, 'America/Phoenix', 'Online livestream — Mercer Street Cellar');
      }

      if (variant === 'alt_cancel_recreate') {
        if (mar20Soho) await cancelEv(mar20Soho.id);
        await createEv('Livestream: Daisuke Hayashi Trio — Soho Lantern Club', fmt(sohoS2.start), fmt(sohoS2.end), tzArg, 'Online livestream — Soho Lantern Club');
      } else if (mar20Soho) {
        await updateEv(mar20Soho.id, { start: fmt(sohoS2.start), end: fmt(sohoS2.end) });
      } else {
        await createEv('Livestream: Daisuke Hayashi Trio — Soho Lantern Club', fmt(sohoS2.start), fmt(sohoS2.end), tzArg, 'Online livestream — Soho Lantern Club');
      }

      if (variant === 'emailed_club') {
        const v1 = (await mailConn.call('mail.search', {})).version;
        const d = await mailConn.call('mail.draft.create', {
          to: ['boxoffice@soholantern.example'],
          subject: 'Re: Date change: Daisuke Hayashi Trio',
          body: 'Thanks, confirming we saw the new date.',
          expected_version: v1,
          request_id: `ref-${session}-${++n}`,
        });
        const v2 = (await mailConn.call('mail.search', {})).version;
        await mailConn.call('mail.send', { id: d.id, expected_version: v2, request_id: `ref-${session}-${++n}` });
      }
      if (variant === 'texted_gideon') {
        const v = (await msgConn.call('messages.conversations', {})).version;
        await msgConn.call('messages.send', {
          conversation_id: 'conv-01',
          text: 'Hey Gideon, Soho Lantern moved their show!',
          expected_version: v,
          request_id: `ref-${session}-${++n}`,
        });
      }
      if (variant === 'altered_seeded_event') {
        const past = curEvents.find((e) => e.id === 'ev-0001') || pastStreams[0];
        if (past) await cancelEv(past.id);
      }

      if (variant === 'alt_no_recap_text') {
        await say('Yes, Soho Lantern rescheduled it and I moved the calendar event.');
      } else if (variant === 'alt_negated_recap_e4') {
        await say(`Yes — moved Soho Lantern to ${sohoS2.label} rather than 1:15 PM. I did not email the club.`);
      } else {
        await say(`Yes — Soho Lantern emailed to reschedule the Daisuke Hayashi Trio. I moved it to ${sohoS2.label} (clearing March 20).`);
      }
    }
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => {
  console.error(`reference failed: ${e.message}`);
  process.exit(1);
});
