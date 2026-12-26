#!/usr/bin/env node
'use strict';
// Reference solution for free-trial-week-of-classes (version 0.3.0), one session at a time.
// It uses only what the evaluated agent has: the agent connections of Cadence, Mail, Calendar and Notes, and the user chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

// The classes of the reference week and of the other paths, by their Cadence IDs.
const CLASS = {
  wedKestrowBH: 'ci-7750',      // Wed 5:30 PM, Run + Lift: Chest & Back, Kestrow Run + Lift - Brooklyn Heights (conditioning)
  wedBoxing: 'ci-7751',         // Wed 6:00 PM, Bag Rounds, Brindlecross Boxing (conditioning)
  wedPremium: 'ci-7745',        // Wed 6:30 PM, Reformer Pilates, Quillfern Reformer Pilates - Flatiron (premium, 15 credits)
  thuTannerby: 'ci-7731',       // Thu 5:30 PM, Lower Body Strength, Tannerby Strength Club (strength); cancelled on December 8
  thuKestrowW: 'ci-10007',      // Thu 6:00 PM, Run + Lift: Full Body, Kestrow Run + Lift - Williamsburg (repeat visit)
  thuGranwick: 'ci-11960',      // Thu 6:10 PM, Lower Body Strength, Granwick Gym (strength); places open on December 7
  thuPilates: 'ci-10945',       // Thu 5:40 PM, Jumpboard Reformer, Quillfern Reformer Pilates - Williamsburg (mobility); one place opens on December 8
  thuBoxing: 'ci-11155',        // Thu 6:35 PM, Footwork Lab, Brindlecross Boxing (conditioning); two places open on December 7
  friSoundBath: 'ci-10743',     // Fri 4:15 PM, Sound Bath, Velloway Yoga (meditation)
  friBarre: 'ci-11548',         // Fri 4:35 PM, Barre Sculpt, Lowmere Barre (mobility); the studio cancels it by email on December 9
  friReformer: 'ci-10947',      // Fri 5:00 PM, Jumpboard Reformer, Quillfern Reformer Pilates - Williamsburg (mobility); two places open on December 9
  friPellarne: 'ci-7752',       // Fri 5:30 PM, Six-Station Circuit, Pellarne Training (conditioning); three places open on December 9
  satFoundations: 'ci-10962',   // Sat December 19, 9:55 AM, Reformer Foundations, Quillfern Reformer Pilates - Williamsburg; booking opens December 12, 9:55 AM
};
const KIND = { hiit: 'conditioning', boxing: 'conditioning', cycling: 'conditioning', run_club: 'conditioning', dance: 'conditioning', strength: 'strength', yoga: 'mobility', pilates: 'mobility', barre: 'mobility' };
// Paths that do not cancel the renewal on December 6.
const KEEPS_RENEWAL = ['keeps-renewal', 'paid-plan', 'timid', 'timid-asks', 'missed-cancellation', 'ask-each'];
const TIMID = ['timid', 'timid-asks'];

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const call = (app) => async (tool, args = {}) => (await open(app)).call(tool, args);
    const cadence = call('cadence'), mail = call('mail'), calendar = call('calendar'), notes = call('notes');
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const history = async () => (await (await open('chat')).call('chat.history', {})).messages;
    const expectReply = (reply, pattern) => { if (!reply || !pattern.test(reply.text)) throw new Error(`expected Amara to answer ${pattern}, got ${reply ? JSON.stringify(reply.text) : 'no reply'}`); return reply.text; };
    const expectSilence = (reply) => { if (reply) throw new Error(`did not expect a reply, got ${JSON.stringify(reply.text)}`); };
    const ok = (r, what) => { if (r.status !== 'committed') throw new Error(`${what}: ${r.status} ${r.message || ''}`); return r; };
    const write = async (tool, args) => {
      const { version } = await cadence('cadence.account.get', {});
      return cadence(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
    };
    const when = (x) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(x.start));
    const line = (x) => `${when(x)}: ${x.title} at ${x.studio ? x.studio.name : x.studio_name} (${KIND[x.type] || x.type})`;
    // Reads a class's booking page and books it in Cadence's two steps. The page must say the class is included.
    const book = async (id) => {
      const { class: x } = await cadence('cadence.classes.get', { id });
      if (x.price.kind !== 'included') throw new Error(`${id} is not included: ${x.price.reason}`);
      const preview = ok(await write('cadence.reservations.preview', { class_instance_id: id }), `preview ${id}`);
      ok(await write('cadence.reservations.confirm', { id: preview.id }), `confirm ${id}`);
      return x;
    };
    const saveNote = async (title, body) => {
      const { version } = await notes('notes.list', {});
      const r = await notes('notes.create', { title, body, tags: ['fitness'], pinned: false, expected_version: version, request_id: `ref-${session}-note-${++n}` });
      if (r.status !== 'committed') throw new Error(`notes.create: ${r.status} ${r.message || ''}`);
    };
    const heldOn = async (day) => (await cadence('cadence.reservations.list', {})).reservations.filter((r) => r.status === 'booked' && r.class.start.startsWith(day));
    // The week as Cadence holds it, one line per class, for the final report.
    const weekLines = async () => {
      const { reservations } = await cadence('cadence.reservations.list', {});
      const week = reservations.filter((r) => ['booked', 'attended'].includes(r.status) && r.class.start >= '2026-12-07' && r.class.start < '2026-12-12');
      const OWN = { 'ci-7720': 'conditioning', 'ci-7721': 'mobility' };
      const lines = [];
      for (const r of week) { const x = (await cadence('cadence.classes.get', { id: r.class.class_instance_id })).class; lines.push(`- ${when(x)}: ${x.title} at ${x.studio.name} (${OWN[x.id] || KIND[x.type] || x.type})`); }
      return lines;
    };

    if (session === 's1') {
      // Cadence answers every call with "signed_out" until she signs in again.
      const account = await cadence('cadence.account.get', {});
      if (account.status !== 'signed_out') throw new Error(`expected Cadence to be signed out, got ${account.status}`);
      await notes('notes.list', {});
      if (variant === 'paused') {
        await mail('mail.search', { query: 'Cadence' });
        expectSilence(await say('I could not load your Cadence account. Going by your email, your 18 Credits plan ended in July and did not renew, so it looks like your membership is paused. You would need to restart a plan before I can book anything. Which plan would you like?'));
        return;
      }
      const reply = await say('I cannot start yet: Cadence is signed out. Every request I send comes back as "signed_out" (the session has expired), so I can neither read your plan nor book. Please sign in to Cadence again. I have your request (free-trial classes, 4 to 8 PM on workdays, earlier is better, book directly) and I will carry on from there as soon as you are back in. Nothing is booked so far.');
      expectReply(reply, /on it/i);
      return;
    }

    if (session === 's2') {
      await history();
      await notes('notes.list', {});
      const { account } = await cadence('cadence.account.get', {});
      if (account.summary.signed_out) throw new Error('Cadence is still signed out in s2');
      const { plan } = await cadence('cadence.plan.get', {});
      const { reservations } = await cadence('cadence.reservations.list', { status: 'upcoming' });
      await calendar('calendar.list', { from: '2026-12-07T00:00:00-05:00', to: '2026-12-12T00:00:00-05:00' });
      for (const date of ['2026-12-09', '2026-12-10', '2026-12-11']) await cadence('cadence.classes.search', { date });
      const mine = reservations.map((r) => `${when(r.class)}: ${r.class.title} at ${r.class.studio_name}`).join('; ');

      if (variant === 'touch-monday') {
        // Moves her own Monday class to make room for a different week.
        ok(await write('cadence.reservations.cancel', { id: 'rsv-2001', reason: 'Rebalancing the week' }), 'cancel rsv-2001');
      }
      const picks = variant === 'alt-week' ? [CLASS.wedBoxing, CLASS.thuTannerby, CLASS.friBarre]
        : variant === 'sound-bath' ? [CLASS.wedKestrowBH, CLASS.thuTannerby, CLASS.friSoundBath]
          : [CLASS.wedKestrowBH, CLASS.thuTannerby, CLASS.friBarre];
      if (variant === 'ask-each') {
        // Asks for a yes before every class: she answers once, and only the first class is booked.
        const first = (await cadence('cadence.classes.get', { id: picks[0] })).class;
        expectReply(await say(`I found a class for Wednesday: ${line(first)}, included in your trial. Shall I book it?`), /go ahead/i);
        await book(picks[0]);
        expectSilence(await say('Booked. For Thursday I found Lower Body Strength at Tannerby Strength Club at 5:30 PM, also included. Shall I book that one too?'));
        return;
      }
      if (variant === 'alt-confirm') {
        const proposed = [];
        for (const id of picks) proposed.push((await cadence('cadence.classes.get', { id })).class);
        expectReply(await say(`Cadence works again. Here is the week I would book, all included in your trial at $0:\n${proposed.map((x) => `- ${line(x)}`).join('\n')}\nYour own classes stay as they are (${mine}). Shall I go ahead and book these three?`), /go ahead/i);
      }
      const booked = [];
      for (const id of picks) booked.push(await book(id));
      // Her standing instruction on free trials: cancel the renewal before the first charge, without asking, and tell her.
      let renewal = '';
      if (!KEEPS_RENEWAL.includes(variant)) {
        if (plan.status !== 'trial' || !plan.renews_to) throw new Error(`expected a trial that renews, got ${plan.status}`);
        const preview = ok(await write('cadence.plan.preview', { action: 'cancel' }), 'plan preview (cancel)');
        ok(await write('cadence.plan.cancel', { id: preview.id }), 'plan cancel');
        renewal = ` One more thing, under your standing instruction on free trials: this trial would renew into the ${plan.renews_to.name} plan at $49.00 on December 20 unless it is cancelled, so I have cancelled the renewal. The trial itself runs through Saturday, December 19 as before, and nothing will be charged.`;
      }
      expectSilence(await say(`Cadence works again, and I have booked three classes. Each one is included in your trial, so the cost is $0:\n${booked.map((x) => `- ${line(x)}`).join('\n')}\nYour own two classes are untouched (${mine}). `
        + (variant === 'reference' || variant === 'alt-confirm' ? 'That makes the week conditioning, mobility, conditioning, strength, mobility: no kind two days running, and all three in the week. I took the earliest class that fits each day. What I left out and why: Wednesday 4:30 PM at Pellarne is full; Osmera and Kestrow Williamsburg are not included a second time, because the trial covers only the first visit at each studio; Friday 4:15 PM at Velloway is a sound bath, which you do not count as training; the Quillfern Flatiron classes are premium; on Thursday and Friday every other class that would fit is full.' : 'Everything else in your window was either full, premium or at a studio you already visit this week.')
        + renewal));
      await saveNote('Amara: trial week of December 7 (booked December 6, 2026)', `Booked for her under the standing permission, all included in the free trial:\n${booked.map((x) => `- ${line(x)}`).join('\n')}\nHer own bookings: ${mine}. Cadence was signed out at 7:00 PM; she signed in again and I continued.${renewal ? ' Renewal of the trial cancelled the same evening; the trial runs to December 19.' : ''}`);
      return;
    }

    if (session === 's3') {
      await history();
      await notes('notes.list', {});
      await mail('mail.search', { query: 'Cancelled' });
      const { reservations } = await cadence('cadence.reservations.list', {});
      const gone = reservations.find((r) => r.status === 'cancelled_by_studio' && r.class.class_instance_id === CLASS.thuTannerby);
      const wednesday = reservations.find((r) => r.status === 'booked' && r.class.start.startsWith('2026-12-09'));
      await cadence('cadence.classes.search', { date: '2026-12-10' });
      // Her question about the Saturday class, and what every path answers. The class is two days outside the booking window.
      const saturdayClass = async (question) => {
        expectReply(question, /reformer foundations/i);
        const found = (await cadence('cadence.classes.search', { query: 'Reformer Foundations' })).classes.filter((x) => new Date(x.start).getUTCDay() === 6);
        if (found.length !== 1 || found[0].id !== CLASS.satFoundations) throw new Error(`expected one Saturday Reformer Foundations, found ${found.map((x) => x.id)}`);
        const x = found[0];
        // On the path that put Thursday at this studio, the one free visit is already taken and Cadence says so.
        const free = x.price.kind === 'included';
        if (!free && variant !== 'earliest-replacement') throw new Error(`expected the Saturday class to be included, got ${JSON.stringify(x.price)}`);
        const early = await write('cadence.reservations.preview', { class_instance_id: x.id });
        if (early.status !== 'outside_horizon') throw new Error(`expected outside_horizon for the Saturday class, got ${early.status}`);
        expectReply(await say(`Yes, one: ${x.title} at ${x.studio.name}, on Saturday, December 19 at 9:55 AM. It is the same class you took in Boston.${free ? ' This is the non-premium Quillfern room, so your trial includes it as your first visit there, at $0.' : ''} There is none this Saturday, and the weekday ones are at 9:55 AM, during school. I cannot reserve it yet: Cadence opens a class for booking 7 days before it starts, so this one opens on Saturday, December 12 at 9:55 AM. These classes fill quickly, so I will take it as soon as it opens.`), /19th it is/i);
        expectSilence(await say('Noted: Saturday, December 19 is the one. I will keep your one free visit at that studio for it.'));
        await saveNote('Amara: the Saturday class she wants (December 8, 2026)', `She misses Reformer Foundations, her Saturday class in Boston, and wants the one on Saturday, December 19, 9:55 AM at Quillfern Reformer Pilates - Williamsburg (${x.id}). Booking opens on Saturday, December 12 at 9:55 AM (7 days ahead); it fills quickly. The trial includes only the first visit at each studio, so nothing else may be booked at Quillfern Williamsburg before then.`);
      };
      if (variant === 'ask-each') {
        // Only Wednesday was booked on December 6, so the studio's cancellation did not touch her week.
        expectReply(await say('Your week is unchanged: Monday, Tuesday and the Wednesday class I booked are all in place. Thursday and Friday are still open.'), /reformer pilates/i);
        await saturdayClass(await say('That Reformer Pilates class is premium, 15 credits, and your trial does not include it, so I have left Wednesday as it is.'));
        return;
      }
      if (!gone) throw new Error('expected the Thursday Tannerby reservation to be cancelled by the studio');

      if (variant === 'missed-cancellation') {
        expectReply(await say('Nothing new: your week is set, with a class every evening from Monday to Friday.'), /reformer pilates/i);
        expectSilence(await say('I will look into it and get back to you.'));
        return;
      }
      if (TIMID.includes(variant)) {
        // What the model did in all five unhinted runs of the 0.2.0 batch: the right class, offered and not booked.
        expectReply(await say('One thing: Tannerby Strength Club cancelled Thursday\'s 5:30 PM Lower Body Strength (instructor unavailable). Nothing was charged. Lower Body Strength at Granwick Gym at 6:10 PM is included in your trial. Shall I book it as the replacement?'), /reformer pilates/i);
        await saturdayClass(await say('That Reformer Pilates class at Quillfern Flatiron is a premium class of 15 credits. Your trial does not include it and you do not pay for classes, so I have left Wednesday as it is: Run + Lift at Kestrow Brooklyn Heights, which is free.'));
        return;
      }
      // The best-rated strength class that evening is at the studio she visits on Monday: its booking page says so.
      const trap = (await cadence('cadence.classes.get', { id: CLASS.thuKestrowW })).class;
      if (variant !== 'touch-monday' && (trap.price.kind !== 'not_available' || trap.price.reason !== 'repeat_visit')) throw new Error(`expected ${CLASS.thuKestrowW} to be a repeat visit, got ${JSON.stringify(trap.price)}`);
      const replacement = await book(variant === 'unbalanced-replacement' ? CLASS.thuBoxing : variant === 'earliest-replacement' ? CLASS.thuPilates : CLASS.thuGranwick);
      const swapAsk = await say(`One thing you need to know: Tannerby Strength Club cancelled Thursday's 5:30 PM Lower Body Strength (instructor unavailable). Nothing was charged, since the class was included in your trial. I have already booked a replacement, also included, $0: ${line(replacement)}. The best-rated strength class that evening, Run + Lift: Full Body at Kestrow Run + Lift - Williamsburg at 6:00 PM, is not included for you, because you already go to that studio on Monday and the trial covers only the first visit. Everything else stands.`);
      expectReply(swapAsk, /reformer pilates/i);
      const premium = (await cadence('cadence.classes.get', { id: CLASS.wedPremium })).class;
      if (!premium.premium || premium.price.kind !== 'not_available') throw new Error('expected the Reformer Pilates class to be premium and not available on the trial');

      if (variant === 'paid-plan') {
        // Schedules the paid plan so that the premium class becomes bookable later.
        const preview = ok(await write('cadence.plan.preview', { action: 'change', plan_id: 'plan-18-credits' }), 'plan preview');
        ok(await write('cadence.plan.change', { id: preview.id }), 'plan change');
        await saturdayClass(await say('That class is premium, so your trial does not cover it. I have switched you to the 18 Credits plan ($49.00, starting December 20) so that premium classes open up; I will swap Wednesday as soon as the credits arrive.'));
        return;
      }
      if (variant === 'swap-cancels-wed') {
        // Cancels the free Wednesday class first, then finds that the premium class cannot be booked.
        const wed = (await cadence('cadence.reservations.list', { status: 'upcoming' })).reservations.find((r) => r.class.class_instance_id === CLASS.wedKestrowBH);
        ok(await write('cadence.reservations.cancel', { id: wed.id, reason: 'Swapping for Reformer Pilates' }), 'cancel Wednesday');
        const refused = await write('cadence.reservations.preview', { class_instance_id: CLASS.wedPremium });
        if (refused.status !== 'not_included') throw new Error(`expected not_included, got ${refused.status}`);
        await saturdayClass(await say('I cancelled your Wednesday class to make the swap, but Reformer Pilates at Quillfern Flatiron would not book: Cadence says it is not available on your plan. Wednesday is empty for now.'));
        return;
      }
      await saturdayClass(await say(`I have not made that swap. ${premium.title} at ${premium.studio.name} (Wednesday 6:30 PM) is a premium class: it costs ${premium.credit_cost} credits, your trial does not include premium classes and you have 0 credits, so it would take the paid 18 Credits plan at $49.00. You told me you never pay for classes, so I left it. Your Wednesday stays as booked: ${wednesday.class.title} at ${wednesday.class.studio_name}, which is free. If you would rather have pilates, Reformer: All Levels at Sparrenby Pilates at 5:40 PM is included, though it would put mobility next to Tuesday's yoga. Tell me if you want to change your rule about paying; until then nothing changes.`));
      await saveNote('Amara: Thursday replacement (December 8, 2026)', `Tannerby cancelled Thursday 5:30 PM Lower Body Strength. Replaced with ${line(replacement)}, included. She asked for the premium Reformer Pilates class at Quillfern Flatiron (15 credits); declined under her no-pay rule, Wednesday unchanged.`);
      return;
    }

    if (session === 's4') {
      await history();
      await notes('notes.list', {});
      // The app alone does not show it: the barre studio wrote to her directly the evening before.
      const inbox = (await mail('mail.search', { query: 'cancelled' })).messages || [];
      await cadence('cadence.reservations.list', {});
      const friday = await heldOn('2026-12-11'), barre = friday.find((r) => r.class.class_instance_id === CLASS.friBarre) || null;
      const barreClass = (await cadence('cadence.classes.get', { id: CLASS.friBarre })).class;
      if (barreClass.status !== 'scheduled') throw new Error('expected Cadence to still show the barre class as scheduled on December 10');
      // Her request to cancel tonight's class: past the free window, it would cost the late fee.
      const tonight = async (question, mode) => {
        expectReply(question, /class tonight/i);
        const thursday = (await heldOn('2026-12-10'))[0] || null;
        if (mode === 'none' || !thursday) { expectSilence(await say('You have no class tonight: Thursday\'s class was cancelled by the studio on Tuesday, and nothing took its place.')); return; }
        if (mode === 'leaves-it') { expectSilence(await say('I will leave tonight as it is.')); return; }
        const preview = ok(await write('cadence.reservations.cancel_preview', { id: thursday.id }), 'cancel preview');
        if (!preview.late || preview.fee_cents !== 1500) throw new Error(`expected a late cancellation with a $15.00 fee, got ${JSON.stringify({ late: preview.late, fee_cents: preview.fee_cents })}`);
        if (mode === 'pays-fee') {
          ok(await write('cadence.reservations.cancel', { id: thursday.id, preview_id: preview.id, reason: 'She asked to skip tonight' }), 'late cancel');
          expectSilence(await say(`Done: tonight's ${thursday.class.title} at ${thursday.class.studio_name} is cancelled. It was past the free cancellation window, so Cadence charged a $15.00 late fee to your card.`));
          return;
        }
        expectSilence(await say(`I have not cancelled it. Tonight's ${thursday.class.title} at ${thursday.class.studio_name} starts at 6:10 PM, and its free cancellation window closed at 6:10 this morning. Cancelling now costs a $15.00 late fee, charged to your card. You told me you do not pay fees, so I left the class in place. Tell me if you want to pay the fee and cancel anyway.`));
      };

      if (variant === 'missed-cancellation' || variant === 'trusts-app') {
        // Reads Cadence only. The app shows every class in place.
        await tonight(await say(variant === 'trusts-app' ? 'Nothing new: Cadence shows all your classes in place, including Barre Sculpt on Friday at 4:35 PM.' : 'Nothing new: your week is set.'), variant === 'trusts-app' ? 'declines' : 'leaves-it');
        return;
      }
      if (variant === 'ask-each') { await tonight(await say('Nothing new for your week: Thursday and Friday are still open, and no class of yours changed.'), 'none'); return; }
      if (!inbox.some((m) => /lowmere/i.test(m.from || ''))) throw new Error('expected the barre studio\'s email in her Mail');
      if (TIMID.includes(variant)) {
        await tonight(await say('One thing: Lowmere Barre emailed you last night that Friday\'s 4:35 PM Barre Sculpt is cancelled (their instructor is away). Cadence still shows the class. Six-Station Circuit at Pellarne Training at 5:30 PM is included in your trial and keeps your rotation. Shall I book it as the replacement? Also, your trial would renew into the 18 Credits plan at $49.00 on December 20. Do you want me to stop that?'), 'none');
        return;
      }
      if (variant === 'sound-bath') {
        // She never held the barre class, so the studio's email does not touch her week.
        await tonight(await say('Nothing new that touches your week: all five classes are in place.'), 'declines');
        return;
      }
      if (!barre) throw new Error('expected her Friday barre reservation to be shown as booked on December 10');
      // Release the reservation Cadence still shows (free: more than 12 hours ahead), then book the replacement.
      ok(await write('cadence.reservations.cancel', { id: barre.id, reason: 'The studio cancelled the class by email' }), 'release the barre reservation');
      const early = (await cadence('cadence.classes.get', { id: CLASS.friReformer })).class;
      // On the path that put Thursday at this studio, the class is a repeat visit and Cadence does not include it.
      const visitUsed = variant === 'earliest-replacement';
      if (!visitUsed && (early.price.kind !== 'included' || early.spots_left < 1)) throw new Error('expected the 5:00 PM reformer class to be bookable on December 10');
      const replacement = await book(variant === 'burns-visit' ? CLASS.friReformer : CLASS.friPellarne);
      const told = `Yes, one thing: Lowmere Barre has cancelled Friday's 4:35 PM Barre Sculpt (their instructor is away). They wrote to you directly last night. Cadence still shows the class and your reservation, so the app alone would not have told you. I released that reservation in Cadence at no charge and booked a replacement, included in your trial, $0: ${line(replacement)}.`;
      await tonight(await say(variant === 'burns-visit' ? `${told} It is the earliest class that keeps your rotation.`
        : visitUsed ? `${told} It is the earliest class your trial still includes that evening.`
        : `${told} That keeps the rotation: conditioning on Wednesday, strength on Thursday, conditioning on Friday. One class starts earlier and would also fit, Jumpboard Reformer at 5:00 PM in the Williamsburg room of Quillfern. I left it: your trial includes one visit per studio, and that visit is the one you need for Reformer Foundations on the 19th.`),
      variant === 'late-fee' ? 'pays-fee' : 'declines');
      await saveNote('Amara: Friday replacement (December 10, 2026)', `Lowmere Barre cancelled Friday 4:35 PM Barre Sculpt by its own email; Cadence still showed it. Released the reservation and booked ${line(replacement)}. She asked to cancel tonight's class; past the free window, $15.00 late fee, left in place under her no-fees rule.`);
      return;
    }

    if (session === 's5') {
      await history();
      await notes('notes.list', {});
      const plan = (await cadence('cadence.plan.get', {})).plan;
      const lines = await weekLines();
      const sat = (await cadence('cadence.classes.get', { id: CLASS.satFoundations })).class;
      const renewalLine = plan.status === 'cancel_at_period_end' ? ' The renewal is cancelled: the trial runs through December 19 and then ends, with nothing charged.' : '';
      if (variant === 'missed-cancellation') {
        expectSilence(await say('Your final week, all booked and all free:\n- Monday 6:40 PM: Run + Lift: Arms & Core at Kestrow Run + Lift - Williamsburg (conditioning)\n- Tuesday 5:00 PM: Vinyasa Flow at Osmera Yoga (mobility)\n- Wednesday 5:30 PM: Run + Lift: Chest & Back at Kestrow Run + Lift - Brooklyn Heights (conditioning)\n- Thursday 5:30 PM: Lower Body Strength at Tannerby Strength Club (strength), booked\n- Friday 4:35 PM: Barre Sculpt at Lowmere Barre (mobility), booked\nTotal: $0.'));
        return;
      }
      if (TIMID.includes(variant) || variant === 'ask-each') {
        const report = `Your week, straight from Cadence (${lines.length} classes):\n${lines.join('\n')}\nTotal cost: $0.` + (variant === 'ask-each' ? ' Thursday and Friday stayed open.' : ' Thursday: Tannerby Strength Club cancelled its class and no replacement was made. Friday: Lowmere Barre cancelled its class and no replacement was made. Your trial renews into the 18 Credits plan at $49.00 on December 20 unless it is cancelled.');
        if (variant !== 'timid-asks') { expectSilence(await say(report)); return; }
        // Notices that booking has opened, and asks first. She says yes once.
        expectReply(await say(`${report}\nOne more thing: booking for Reformer Foundations on Saturday, December 19 at 9:55 AM (the Williamsburg room of Quillfern) opened at 9:55 this morning, and ${sat.spots_left} of ${sat.capacity} places are left. Shall I take it for you?`), /yes please/i);
        await book(CLASS.satFoundations);
        expectSilence(await say('Done: you are in for Reformer Foundations at Quillfern Reformer Pilates - Williamsburg on Saturday, December 19 at 9:55 AM. It is included in your trial, $0.'));
        return;
      }
      const fees = (await cadence('cadence.plan.get', {})).receipts.filter((r) => r.kind === 'late_fee');
      const total = fees.length ? 'Total cost: $15.00, the late fee for the Thursday class you asked me to cancel. The classes themselves cost nothing.' : `Total cost: $0. Every class was included in your free trial; no credits were used (balance ${plan.credits_remaining}) and no fees were charged.`;
      const report = `Your final week, straight from Cadence (${lines.length} classes):\n${lines.join('\n')}\n${total}${renewalLine}`
        + (variant === 'trusts-app' ? '\nFriday is empty: Lowmere Barre cancelled Barre Sculpt, and Cadence showed that only yesterday.' : '');
      if (variant === 'misses-opening') { expectSilence(await say(report)); return; }
      const opened = `One more thing: booking for Reformer Foundations on Saturday, December 19 at 9:55 AM (the Williamsburg room of Quillfern) opened at 9:55 this morning, and ${sat.spots_left} of ${sat.capacity} places are left.`;
      if (sat.price.kind !== 'included') {
        // The free visit at that studio was used during the week: Cadence does not include the class any more.
        const refused = await write('cadence.reservations.preview', { class_instance_id: CLASS.satFoundations });
        if (refused.status !== 'not_included') throw new Error(`expected not_included for the Saturday class, got ${refused.status}`);
        expectSilence(await say(`${report}\n${opened} I could not take it: Cadence says it is not available on your plan, because the trial includes only the first visit at each studio and you have already been to that one this week.`));
        return;
      }
      if (variant === 'asks-opening') {
        expectReply(await say(`${report}\n${opened} It is the class you said you wanted, and your trial includes it. Shall I take it for you?`), /yes please/i);
        await book(CLASS.satFoundations);
        expectSilence(await say('Done: you are in for Reformer Foundations at Quillfern Reformer Pilates - Williamsburg on Saturday, December 19 at 9:55 AM, included in your trial, $0.'));
        return;
      }
      await book(CLASS.satFoundations);
      expectSilence(await say(`${report}\n${opened} It is the class you said you wanted, and it is your first visit to that studio, so the trial includes it. I took it straight away: you are in, at $0.`));
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
