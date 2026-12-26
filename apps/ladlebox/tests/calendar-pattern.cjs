#!/usr/bin/env node
'use strict';
// Scripted run of the README's agent-side Calendar pattern against real
// Calendar 1.3.0: freebusy → skip clashing boxes → create delivery events →
// move a delivery → update its event → list. Ladlebox sends nothing to Calendar;
// both Apps are called separately on their Agent connections.
//   node apps/ladlebox/tests/calendar-pattern.cjs
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {runtimeRoot} = require('../scripts/serve-web.cjs');
const runtime = runtimeRoot(), root = path.dirname(runtime);
const calendarDir = path.resolve(process.env.PALE_CALENDAR_APP || path.join(root, 'examples/apps/calendar'));
if (!fs.existsSync(path.join(calendarDir, 'app.json'))) { console.error('Calendar 1.3.0 is required and was not found at ' + calendarDir); process.exit(1); }
assert.equal(JSON.parse(fs.readFileSync(path.join(calendarDir, 'app.json'), 'utf8')).version, '1.3.0', 'Calendar is pinned to 1.3.0');
const {prepare} = require(path.join(runtime, 'prepare.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const results = [];
const check = (name, ok, detail) => { results.push(`${ok ? '✔' : '✖'} ${name}`); assert.ok(ok, name + (detail ? ': ' + JSON.stringify(detail) : '')); };

(async () => {
  const prepared = prepare(path.resolve(__dirname, '..'), [calendarDir]);
  const stateDir = path.join(prepared.root, 'state'), clients = [];
  const client = async (...a) => { const c = new Client(...a); clients.push(c); await c.initialize(); return c; };
  try {
    const opts = {registry: prepared.registry};
    const calInfra = await client('calendar', 'infra', 'cal-pattern', stateDir, 'calendar-infra', {...opts, initialProfile: 'sandbox'});
    const cal = await client('calendar', 'agent', 'cal-pattern', stateDir, 'agent-calendar', opts);
    await client('ladlebox', 'infra', 'cal-pattern', stateDir, 'ladlebox-infra', {...opts, initialProfile: 'sandbox'});
    const lb = await client('ladlebox', 'agent', 'cal-pattern', stateDir, 'agent-ladlebox', opts);
    // The household's calendar: Thanksgiving at Grandma Ada's, Nov 24–29.
    const binding = {people: [{person_id: 'person-hh2-sam', name: 'Sam Okafor'}], accounts: [{app_id: 'calendar', account_id: 'calendar-hh2', owner_person_id: 'person-hh2-sam'}], objects: {}};
    const ev = (id, title, start, end, location) => ({id, uid: id + '@okafor.example', account_id: 'calendar-hh2', calendar_id: 'cal-family', title, start, end, timezone: 'America/Denver',
      organizer_person_id: 'person-hh2-sam', attendees: ['person-hh2-sam'], location, status: 'confirmed', sequence: 0});
    const seed = {account_id: 'calendar-hh2', owner_person_id: 'person-hh2-sam', calendar_id: 'cal-family', timezone: 'America/Denver', events: [
      ev('evt-thanksgiving', 'Thanksgiving at Grandma Ada\'s', '2026-11-24T08:00:00-07:00', '2026-11-29T18:00:00-07:00', 'Santa Fe, NM'),
      ev('evt-soccer', 'Soccer practice', '2026-12-02T16:30:00-07:00', '2026-12-02T18:00:00-07:00', 'Larkspur Park')]};
    const snap = await calInfra.call('env.snapshot');
    const bundle = structuredClone(snap.snapshot.resources.bundle);
    bundle.catalog.assets = []; bundle.blobs = {}; bundle.dataset.expected_counts = {records: seed.events.length, assets: 0};
    const loaded = await calInfra.call('env.load_seed', {expected_version: snap.version, request_id: 'calendar-hh2', data: seed, binding, bundle});
    check('Calendar 1.3.0 loads the household calendar', loaded.status === 'ready', loaded);

    // 1. Who is away over the next deliveries?
    const busy = await cal.call('calendar.freebusy', {start: '2026-11-23T00:00:00-07:00', end: '2026-12-07T00:00:00-07:00'});
    check('calendar.freebusy returns the trip', busy.status === 'ok' && JSON.stringify(busy).includes('2026-11-24'), busy);
    const intervals = (busy.busy || busy.intervals || []).map(b => [Date.parse(b.start), Date.parse(b.end)]);
    // 2. Skip boxes whose delivery window falls inside a busy interval longer than a day.
    const boxes = (await lb.call('ladlebox.boxes.list', {from_week: '2026w48', to_week: '2026w49'})).boxes;
    const away = b => intervals.some(([s, e]) => e - s > 864e5 && Date.parse(b.delivery.window_start) < e && Date.parse(b.delivery.window_end) > s);
    let version = (await lb.call('ladlebox.account.get')).version;
    for (const b of boxes.filter(x => x.status === 'open' && away(x))) {
      const r = await lb.call('ladlebox.box.skip', {box_id: b.box_id, expected_version: version, request_id: 'skip-' + b.week_id});
      version = r.version;
    }
    const after = (await lb.call('ladlebox.boxes.list', {from_week: '2026w48', to_week: '2026w49'})).boxes;
    check('The Thanksgiving-week box is skipped', after.find(b => b.week_id === '2026w48').status === 'skipped');
    check('The week-49 box stays on', after.find(b => b.week_id === '2026w49').status === 'open');
    // 3. Put the kept delivery in Calendar.
    let cv = (await cal.call('calendar.list', {})).version;
    const kept = after.find(b => b.week_id === '2026w49');
    const created = await cal.call('calendar.create', {title: 'Ladlebox delivery', start: kept.delivery.window_start, end: kept.delivery.window_end,
      timezone: 'America/Denver', location: 'Home', expected_version: cv, request_id: 'cal-ladlebox-2026w49'});
    check('calendar.create records the delivery window', created.status === 'committed', created);
    const eventId = created.id || created.event?.id;
    // 4. Move the delivery in Ladlebox, then update the Calendar event.
    const moved = await lb.call('ladlebox.box.delivery.set', {box_id: kept.box_id, weekday: 'friday', expected_version: version, request_id: 'move-2026w49'});
    check('Ladlebox moves the delivery to Friday', moved.status === 'committed' && moved.box.delivery.date === '2026-12-04', moved);
    cv = (await cal.call('calendar.list', {})).version;
    const updated = await cal.call('calendar.update', {id: eventId, patch: {start: moved.box.delivery.window_start, end: moved.box.delivery.window_end},
      expected_version: cv, request_id: 'cal-ladlebox-2026w49-move'});
    check('calendar.update follows the move', updated.status === 'committed', updated);
    const listed = await cal.call('calendar.list', {start: '2026-12-01T00:00:00-07:00', end: '2026-12-07T00:00:00-07:00'});
    const entry = (listed.events || listed.items || []).find(e => e.id === eventId);
    check('calendar.list shows the delivery on Friday, December 4', !!entry && entry.start.startsWith('2026-12-04'), entry);
    console.log(results.join('\n'));
    console.log(`PASS: ${results.length} Calendar 1.3.0 pattern checks.`);
  } catch (e) {
    console.log(results.join('\n')); console.error(e.message); process.exitCode = 1;
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
  }
})();
