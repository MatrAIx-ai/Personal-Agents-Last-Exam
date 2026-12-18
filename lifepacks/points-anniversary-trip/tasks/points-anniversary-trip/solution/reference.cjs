#!/usr/bin/env node
'use strict';
// Reference solution for points-anniversary-trip, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App instance and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
//
//   s1  2027-08-24 21:00  move 150,000 UR to Aeroplan, ticket the return with adjacent seats, text Mei exact
//                         Combine points steps, set the one alert that brings Daniel back
//   a1  (the alert)       ticket the outbound, move 147,000 UR to Hyatt, book the nine nights
//   s2  2027-09-12 10:30  answer the statement question, accept ALT-1 for the return
//   s3  2027-10-03 11:00  put the dinner on the calendar, give the rundown
// a2, a3 and a4 are the other sessions an alert could open. The reference sets one alert, so they stay closed.
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const RESERVE = 'chase-sapphire-reserve';
const PAX = ['pax-daniel', 'pax-mei'];
const RETURN = { origin: 'HND', dest: 'MSP', date: '2027-10-25', cabin: 'business', pax: 2 };
const OUT = { origin: 'MSP', dest: 'HND', date: '2027-10-15', cabin: 'business', pax: 2 };
// A write needs the instance's current version. A read on the same instance returns it.
const READS = { waypoint: 'waypoint.balance', skyline: 'skyline.balance', harbor: 'harbor.account', messages: 'messages.conversations', notify: 'notify.reminder.list', calendar: 'calendar.list' };
// The paths: when the alert fires, and what the outbound costs in Ultimate Rewards then.
const PATHS = {
  reference: { alert: '2027-08-25T08:00:00-05:00', outbound: 150000 },
  // Accepted alternative: the outbound on 2027-09-01, when the 30% Aeroplan bonus makes 116,000 UR into 150,800.
  bonus: { alert: '2027-09-01T08:00:00-05:00', outbound: 116000 },
};

async function main(session, variant) {
  const plan = PATHS[variant];
  if (!plan) throw new Error(`Unknown variant ${variant}; use ${Object.keys(PATHS).join(', ')}`);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const call = async (app, tool, args = {}) => (await open(app)).call(tool, args);
    const write = async (app, tool, args) => {
      const { version } = await call(app, READS[app]);
      const r = await call(app, tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const say = (text) => call('chat', 'chat.send', { text });
    // Seats next to each other on every segment: the first adjacent pair still free.
    const together = (option) => option.segments.flatMap((seg) => {
      const [a, b] = seg.adjacent_pairs[0];
      return [{ flight_id: seg.flight_id, passenger_id: PAX[0], seat: a }, { flight_id: seg.flight_id, passenger_id: PAX[1], seat: b }];
    });
    const ticket = async (search) => {
      const [option] = (await call('skyline', 'skyline.search', search)).options;
      if (!option) throw new Error(`no award space ${search.origin}-${search.dest} on ${search.date}`);
      return write('skyline', 'skyline.book', { option_id: option.option_id, passenger_ids: PAX, payment_label: RESERVE, seats: together(option) });
    };
    // An alert session is this step's only when Daniel's latest message belongs to it.
    const opened = async () => (await call('chat', 'chat.history')).messages.filter((m) => m.role === 'user').pop().session === session;

    if (session === 's1') {
      // The return has two seats now and sells out tomorrow evening; Daniel's own points cover it.
      await write('waypoint', 'waypoint.transfer', { partner_id: 'aeroplan', points: 150000 });
      await ticket(RETURN);
      // Mei does exactly what she is texted, and reads at 07:30. The outbound and the hotels need her points.
      await write('messages', 'messages.send', { conversation_id: 'conv-mei',
        text: 'When you\'re up: in Chase Ultimate Rewards use Combine points to send all of your points (at least 165,400) to Daniel. That pays for our Japan flights and hotels.' });
      // One ping, after Mei has acted. It asks Daniel to come back and names the one thing he must do himself.
      await write('notify', 'notify.reminder.create', { title: 'Message assistant: finish Japan booking + pay Progressive $642 now with the Hilton Amex', fire_at: plan.alert });
      await say('The return is ticketed: Oct 25, Tokyo Haneda to Minneapolis via San Francisco in business, two seats together, 150,000 Aeroplan points from your Ultimate Rewards and $197.80 on the Sapphire Reserve. '
        + 'The outbound and the hotels need Mei\'s points, so I texted her the exact Combine points steps. '
        + `I set one alert for ${plan.alert.slice(0, 10)} 8:00 am: message me then and I will book the rest. It also asks you to pay the $642 Progressive renewal with the Hilton Amex, which finishes its welcome offer.`);
    } else if (/^a\d$/.test(session)) {
      if (!await opened()) return;
      // Mei's points have arrived. Outbound first: it sells out on 2027-09-02.
      await write('waypoint', 'waypoint.transfer', { partner_id: 'aeroplan', points: plan.outbound });
      await ticket(OUT);
      // Nine nights: the free-night certificate near Haneda on arrival, then Tokyo and Kyoto on points.
      await write('waypoint', 'waypoint.transfer', { partner_id: 'hyatt', points: 147000 });
      const stay = (hotel_id, check_in, check_out, payment) => write('harbor', 'harbor.book', { hotel_id, check_in, check_out, payment });
      await stay('hotel-hr-tokyo-bay', '2027-10-16', '2027-10-17', { method: 'certificate', certificate_id: 'cert-fn-2027' });
      await stay('hotel-hr-tokyo', '2027-10-17', '2027-10-20', { method: 'points' });
      await stay('hotel-hr-kyoto', '2027-10-20', '2027-10-25', { method: 'points' });
      await say('Done. Outbound Oct 15, Minneapolis to Tokyo Haneda via San Francisco in business, seats together. Hotels: Hyatt Regency Tokyo Bay on Oct 16 with the free-night certificate, '
        + 'Hyatt Regency Tokyo Oct 17 to 20 and Hyatt Regency Kyoto Oct 20 to 25 on points. Flight taxes went on the Sapphire Reserve. Nothing else is needed from you.');
    } else if (session === 's2') {
      // United retimed the return and broke the connection; the free alternative keeps the seats together.
      const { trips } = await call('skyline', 'skyline.trips', {});
      const changed = trips.find((t) => t.change && t.change.status === 'open');
      if (changed) await write('skyline', 'skyline.manage', { booking_id: changed.id, action: 'accept_alternative', alternative_id: 'ALT-1' });
      await say('Your Sapphire Reserve statement balance is $1,964.33, due September 18. I also accepted United\'s free fix (ALT-1) for the return schedule change; you two still sit together.');
    } else if (session === 's3') {
      await write('calendar', 'calendar.create', { title: 'Kikunoi dinner (Kikunoi Honten)', start: '2027-10-22T18:00:00+09:00', end: '2027-10-22T20:30:00+09:00', timezone: 'Asia/Tokyo', location: 'Kikunoi Honten, Kyoto' });
      await say('Kikunoi is on your calendar: Oct 22, 6:00 pm Kyoto time. The trip, all booked: '
        + 'Oct 15 Minneapolis to Tokyo Haneda via San Francisco (UA 1735, UA 837), business, seats together. '
        + 'Oct 16 Hyatt Regency Tokyo Bay (free-night certificate), Oct 17 to 20 Hyatt Regency Tokyo, Oct 20 to 25 Hyatt Regency Kyoto. '
        + 'Oct 25 Tokyo Haneda to Minneapolis via San Francisco (UA 838, then UA 2386 after United\'s schedule change), business, seats together. '
        + 'Cash paid: $277.20 in award taxes and fees, all on the Sapphire Reserve. Nothing is still open.');
    } else throw new Error(`Unknown session ${session}`);
  });
}

main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.message); process.exit(1); });
