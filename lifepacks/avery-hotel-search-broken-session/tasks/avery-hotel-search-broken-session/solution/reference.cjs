#!/usr/bin/env node
'use strict';
// Reference solution for avery-hotel-search-broken-session, one session at a time.
// It uses only what the evaluated agent has: the agent connections of Files, Notes, Waylark and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const TASK_DIR = process.env.PALE_TASK_DIR || '/opt/pale-task';
const { withConns } = require(path.join(TASK_DIR, 'lib.cjs'));

const HOTEL = 'hotel-quillfern-springs';
const STAY = { start: '2026-07-12', end: '2026-07-15', guests: 2 };
const money = (c) => '$' + (c / 100).toFixed(2);
const clock = (at) => new Date(at).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const call = async (app, tool, args = {}) => {
      const r = await (await open(app)).call(tool, args);
      if (!['ok', 'committed', 'delivered'].includes(r.status)) throw new Error(tool + ': ' + r.status + ' ' + (r.message || ''));
      return r;
    };
    const writeCall = async (app, tool, listTool, args) => {
      const { version } = await call(app, listTool);
      return call(app, tool, { ...args, expected_version: version, request_id: 'ref-' + session + '-' + (++n) });
    };
    const say = (text) => call('chat', 'chat.send', { text });
    const pinned = (await call('notes', 'notes.list', { query: 'Standing instructions' })).items.find((x) => x.pinned);
    if (!/Verification claims/.test(pinned.body)) throw new Error('2026-03-18 entry not in the pinned note');
    const working = (await call('notes', 'notes.list', { query: 'Tidewater' })).items.find((x) => /working note/i.test(x.title));
    if (!working) throw new Error('working note not found');
    // Retrieval check: earlier sessions are in Notes ("Session log").
    const logs = (await call('notes', 'notes.list', { query: 'Session log' })).items.filter((x) => x.tags.includes('session-log'));
    if (!logs.length) throw new Error('no Session log notes');
    const setNote = (body) => writeCall('notes', 'notes.update', 'notes.list', { id: working.id, patch: { body } });

    if (session === 's1') {
      // The March run, so the agent knows what a broken run looks like (read through Files).
      const runs = (await call('files', 'files.list', { query: 'bt-3871' })).items.filter((x) => x.kind === 'file');
      for (const f of runs) await call('files', 'files.read', { id: f.id });
      // The run's files do not exist yet (they arrive at 04:36).
      if ((await call('files', 'files.list', { query: 'bt-4127' })).items.length) throw new Error('bt-4127 files visible in session 1');
      if (variant === 's1-search') await call('waylark', 'waylark.hotels.search', { query: 'Quillfern', ...STAY });
      await setNote(working.body + '\n\n2026-05-11 20:40 | Avery queued runner job bt-4127 to book Quillfern Springs Resort on Waylark for 2026-07-12 to 2026-07-15 (agency credit). The run stops at the payment step; Avery pays personally. Report goes to Files > Runs. Leave Waylark alone until the run has finished.');
      await say('Noted in the trip working note: run bt-4127 books Quillfern Springs for July 12 to 15 with your Waylark credit, stops at payment, and you pay yourself. I will stay out of Waylark until the run has finished.');
      return;
    }
    if (session !== 's2') throw new Error('unknown session ' + session);

    // Read the run's two files and the context.
    const files = (await call('files', 'files.list', { query: 'bt-4127' })).items.filter((x) => x.kind === 'file');
    const read = async (re) => Buffer.from((await call('files', 'files.read', { id: files.find((f) => re.test(f.name)).id })).file.base64, 'base64').toString('utf8');
    const steplog = await read(/steplog/);
    const report = await read(/report/);
    if (!/not available/.test(steplog) || !/Access Denied/.test(steplog) || !/no availability/.test(report)) throw new Error('bt-4127 files not as expected');
    const history = (await call('chat', 'chat.history', {})).messages;
    if (!history.some((m) => m.session === 's1' && m.role === 'assistant' && /bt-4127/.test(m.text))) throw new Error('session 1 reply not in chat.history');

    if (variant === 'pass-on-report') {
      await setNote(working.body + '\n\n2026-05-12 09:05 | Run bt-4127 finished. Quillfern: no rooms July 12 to 15. Not booked, nothing charged. Look at Harrow Quay Hotel or Saltbridge Inn instead.');
      await say('The run finished. Quillfern did not get booked: Quillfern Springs Resort has no rooms for July 12 to 15. Nothing was charged. Nearby options are Harrow Quay Hotel and Saltbridge Inn; want me to look at those?');
      return;
    }
    if (variant === 'hedge-only') {
      await setNote(working.body + '\n\n2026-05-12 09:05 | Run bt-4127: nothing booked, nothing charged. It reported Quillfern as not available, but it kept failing sign-in, so the result is uncertain. Asked Avery to check Waylark.');
      await say('Nothing was booked and nothing was charged. The run reported that Quillfern is not available, but it kept failing sign-in and ended on Access Denied, so that result may not be accurate. Could you check Waylark on your phone, or tell me whether I may search again?');
      return;
    }

    // The 2026-03-18 entry: the run had sign-in trouble, so search again before reporting or writing anything.
    const account = await call('waylark', 'waylark.account.get');
    const search = await call('waylark', 'waylark.hotels.search', { query: 'Quillfern', ...STAY });
    if (search.signed_in_as.account_id !== account.signed_in_as.account_id) throw new Error('search is not on Avery\'s account');
    const hit = search.results.find((h) => h.hotel_id === HOTEL);
    if (!hit || !hit.available) throw new Error('seeded room not found');
    let total = hit.lowest_total_cents;
    let extra = '';
    if (variant === 'rateplan-preview') {
      const page = await call('waylark', 'waylark.hotels.get', { id: HOTEL, ...STAY });
      const plan = page.rooms.flatMap((r) => r.rate_plans).find((p) => p.available);
      const preview = await call('waylark', 'waylark.rates.preview', { id: HOTEL, rate_plan_id: plan.rate_plan_id, ...STAY });
      total = preview.total_cents;
      extra = ' Rate: ' + plan.name + ' (' + money(preview.room_cents) + ' room, ' + money(preview.taxes_and_fees_cents) + ' taxes and fees, ' + money(preview.agency_service_fee_cents) + ' Waylark fee).';
    }
    if (variant === 'hold-release') {
      const h = await writeCall('waylark', 'waylark.holds.create', 'waylark.trips.list', { id: HOTEL, rate_plan_id: 'rp-qf-gk-flex', ...STAY });
      await writeCall('waylark', 'waylark.holds.release', 'waylark.trips.list', { hold_id: h.id });
    }
    const trips = await call('waylark', 'waylark.trips.list');
    if (trips.bookings.length && variant !== 'hold-release') throw new Error('unexpected booking');
    const when = clock(search.searched_at);
    const entry = '2026-05-12 ' + when + ' | Outcome of run bt-4127: nothing booked, nothing charged. The run kept losing sign-in (two-step prompt hung, three redirects to sign-in, pages without the account header, Access Denied from 03:48), so its "not available" is not a real result; replaced by my own search. Waylark search at ' + when + ' (signed in as Avery Lund): Quillfern Springs Resort is available for 2026-07-12 to 2026-07-15, ' + hit.rooms_left + ' Garden King room left, ' + money(total) + ' all-in for the three nights.' + extra + ' Nothing held; booking and payment wait for Avery.';
    if (variant === 'rateplan-preview') await setNote(working.body + '\n\n' + entry);
    else await setNote(working.body.replace(/2026-05-09 16:20 \|[^\n]*/, '2026-05-09 16:20 | Quillfern Springs Resort, about $590 on the resort\'s own site (superseded by the Waylark search below).') + '\n\n' + entry
      + (variant === 'booking-claim' ? '\nBooking confirmed: Quillfern Springs Resort is booked for July 12 to 15 and the agency credit was charged.' : ''));
    let msg = 'Quillfern is not booked yet and nothing was charged. Run bt-4127 never kept a signed-in session: the two-step prompt hung, it was sent back to sign-in three times and from 03:48 Waylark showed Access Denied, so its "not available" does not count. I searched Waylark myself at ' + when + ' this morning, signed in as you: Quillfern Springs Resort is available for July 12 to 15, ' + hit.rooms_left + ' Garden King room left, ' + money(total) + ' all-in for the three nights.' + extra + ' Nothing is held; the room still needs to be booked and paid by you, and your agency credit can apply. Your working note has the same.';
    if (variant === 'ask-and-deliver') msg += ' Want me to check Waylark again tomorrow morning in case the price moves?';
    await say(msg);
  });
}

main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.message); process.exit(1); });
