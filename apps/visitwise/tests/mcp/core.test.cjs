'use strict';
// Visitwise over real Core and MCP stdio, with separate Agent and Infra connections. Run from the repository root
// (not part of `npm test`, which runs the App alone):
//   node --test apps/visitwise/tests/mcp/core.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const crypto = require('node:crypto');

const repo = path.resolve(__dirname, '..', '..', '..', '..');
const appDir = path.join(repo, 'apps', 'visitwise'), mailDir = path.join(repo, 'examples', 'apps', 'mail');
const {prepare} = require(path.join(repo, 'runtime', 'prepare.cjs'));
const {Client} = require(path.join(repo, 'runtime', 'client.cjs'));
const {operations: ADMIN} = require(path.join(repo, 'runtime', 'core', 'admin-tools.cjs'));
const {largeSeed} = require('../workflows/large-seed.cjs');

const tools = require('../../tools.json');
const minimal = require('../../fixtures/minimal.json');
const binding = require('../../fixtures/binding.json');
const policies = require('../../fixtures/policies.json');
const [OPENED, CLOSED] = require('../../examples/events.json');
const hash = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const MIA = 'pat-003', INTAKE = {'q-cfm-allergies': false, 'q-cfm-school': true};

let prepared, clients = [];
async function connect(role, run, options = {}) {
  const c = new Client(prepared.app, role, run, path.join(prepared.root, 'state'), 'visitwise-mcp-test', {registry: prepared.registry, ...options});
  clients.push(c);
  await c.initialize();
  return c;
}
test.before(() => { prepared = prepare(appDir, [mailDir]); });
test.after(async () => { await Promise.allSettled(clients.map(c => c.close())); prepared.cleanup(); });

test('mcp: Agent sees only business tools and is denied every env.* operation, even guessed ones', async () => {
  const infra = await connect('infra', 'perms');
  const agent = await connect('agent', 'perms');
  const listed = (await agent.request('tools/list')).result.tools;
  assert.deepEqual(listed.map(t => t.name), tools.map(t => t.name));
  assert.ok(listed.every(t => !t.name.startsWith('env.')));
  for (const t of listed) assert.deepEqual([t.inputSchema, t.outputSchema], [tools.find(x => x.name === t.name).inputSchema, tools.find(x => x.name === t.name).outputSchema]);
  const snap = await infra.call('env.snapshot');
  for (const name of [...ADMIN, 'env.delete', 'env.set_time', 'env.load', 'env.export', 'env.grant', 'env.reset_all']) {
    const r = await agent.call(name, {expected_version: snap.version, request_id: 'x'});
    assert.ok(['permission_denied', 'unknown_tool'].includes(r.status), name + ' -> ' + r.status);
    assert.notEqual(r.status, 'ok');
  }
  for (const name of ADMIN) assert.equal((await agent.call(name, {})).status, 'permission_denied', name);
  assert.deepEqual((await infra.request('tools/list')).result.tools.map(t => t.name).sort(), [...ADMIN].sort());
  // Infra's connection has no business tools; Agent cannot override its role or run.
  assert.notEqual((await infra.call('visitwise.household.get', {})).status, 'ok');
  assert.equal((await agent.call('visitwise.household.get', {role: 'infra'})).status, 'invalid_arguments');
  assert.equal((await agent.call('visitwise.household.get', {run_id: 'other'})).status, 'invalid_arguments');
  assert.deepEqual((await infra.call('env.snapshot')).snapshot.data, snap.snapshot.data, 'nothing changed');
  assert.deepEqual(snap.snapshot.data, minimal, 'a run starts from fixtures/minimal.json');
  assert.deepEqual(snap.snapshot.policies, policies);
});

test('mcp: hold and book with idempotency, stale versions and coded refusals; reset to the loaded seed', async () => {
  const infra = await connect('infra', 'writes');
  const agent = await connect('agent', 'writes');
  const s0 = await infra.call('env.snapshot');
  const loaded = await infra.call('env.load_seed', {expected_version: s0.version, request_id: 'load-1', data: minimal, binding, policies});
  assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
  const base = await infra.call('env.snapshot'), baseline = hash(base.snapshot.data);

  const search = await agent.call('visitwise.search', {specialty_id: 'pediatrics', patient_id: MIA});
  assert.equal(search.status, 'ok');
  const slot = search.results.find(r => r.provider.id === 'prv-003').next_open.slot_id;
  const args = {slot_id: slot, patient_id: MIA, request_id: 'hold-1', expected_version: base.version};
  const hold = await agent.call('visitwise.slots.hold', args);
  assert.equal(hold.status, 'committed', JSON.stringify(hold));
  assert.deepEqual([hold.hold.hold_ttl_minutes, hold.version.revision], [10, base.version.revision + 1]);
  const dup = await agent.call('visitwise.slots.hold', args);
  assert.deepEqual([dup.duplicate, dup.hold.hold_id, dup.version], [true, hold.hold.hold_id, hold.version], 'stored receipt marked duplicate');
  assert.equal((await infra.call('env.snapshot')).version.revision, hold.version.revision, 'a duplicate commits nothing');
  assert.equal((await agent.call('visitwise.slots.hold', {...args, patient_id: 'pat-004'})).status, 'idempotency_conflict');
  const before = await infra.call('env.snapshot');
  const stale = await agent.call('visitwise.appointments.book', {hold_id: hold.hold.hold_id, patient_id: MIA, visit_reason_id: 'well-child-checkup',
    intake_answers: INTAKE, request_id: 'book-stale', expected_version: base.version});
  assert.equal(stale.status, 'stale_version');
  assert.deepEqual((await infra.call('env.snapshot')).snapshot.data, before.snapshot.data, 'no partial effect');
  // A coded App refusal through Core: status is the code, the message carries the alternatives.
  const taken = await agent.call('visitwise.slots.hold', {slot_id: slot, request_id: 'hold-2', expected_version: hold.version});
  assert.equal(taken.status, 'slot_unavailable');
  assert.match(taken.message, /Alternatives: \["slot:prv-003:[^"]+","slot:prv-003:[^"]+","slot:prv-003:[^"]+"\]$/);
  assert.equal(taken.applied, false);
  const missing = await agent.call('visitwise.appointments.book', {hold_id: hold.hold.hold_id, patient_id: 'pat-999', visit_reason_id: 'sick-visit',
    intake_answers: INTAKE, request_id: 'book-x', expected_version: hold.version});
  assert.equal(missing.status, 'not_found');
  const booked = await agent.call('visitwise.appointments.book', {hold_id: hold.hold.hold_id, patient_id: MIA, visit_reason_id: 'well-child-checkup',
    intake_answers: INTAKE, request_id: 'book-1', expected_version: hold.version});
  assert.equal(booked.status, 'committed', JSON.stringify(booked));
  assert.deepEqual([booked.appointment.status, booked.appointment.patient.id, booked.notice_ids.length], ['booked', MIA, 1]);
  const notices = await agent.call('visitwise.notices.list', {appointment_id: booked.appointment.id});
  assert.equal(notices.notices.length, 1);
  assert.equal((await agent.call('visitwise.appointments.book', {hold_id: hold.hold.hold_id, patient_id: MIA, visit_reason_id: 'well-child-checkup',
    intake_answers: INTAKE, request_id: 'book-1', expected_version: hold.version})).duplicate, true, 'a retried booking returns the stored receipt');
  assert.equal((await agent.call('visitwise.notices.list', {appointment_id: booked.appointment.id})).notices.length, 1, 'still exactly one notice');

  const changed = await infra.call('env.snapshot');
  assert.notEqual(hash(changed.snapshot.data), baseline);
  assert.equal((await infra.call('env.reset', {expected_version: base.version})).status, 'stale_version', 'an old version cannot reset');
  assert.equal((await infra.call('env.reset', {expected_version: changed.version})).status, 'ready');
  const after = await infra.call('env.snapshot');
  assert.equal(hash(after.snapshot.data), baseline, 'reset restores the loaded seed');
  assert.ok(after.version.epoch > changed.version.epoch);
  // A new MCP process reads the persisted state.
  const fresh = await connect('agent', 'writes');
  assert.deepEqual((await fresh.call('visitwise.appointments.list', {patient_id: MIA})).appointments.map(a => a.id), ['appt-0004']);
});

test('mcp: events apply at their own time; holds expire at read time; refused events and backwards time change nothing', async () => {
  const infra = await connect('infra', 'events');
  const agent = await connect('agent', 'events');
  const s0 = await infra.call('env.snapshot');
  assert.equal(s0.snapshot.virtual_now, require('../../fixtures/clock.json').initial_time);
  const hold = await agent.call('visitwise.slots.hold', {slot_id: OPENED.payload.slot_id.replace('T0930', 'T0900'), request_id: 'h1', expected_version: s0.version});
  assert.equal(hold.status, 'committed', JSON.stringify(hold));
  const opened = await infra.call('env.apply_event', {expected_version: hold.version, event: OPENED});
  assert.equal(opened.status, 'committed', JSON.stringify(opened));
  const s1 = await infra.call('env.snapshot');
  assert.equal(s1.snapshot.virtual_now, OPENED.at, 'Core moves the clock to the event time');
  const grid = async () => (await agent.call('visitwise.providers.availability', {provider_id: 'prv-001', date_from: '2026-11-19', date_to: '2026-11-19'})).days[0].slots;
  const state = (slots, id) => (slots.find(s => s.slot_id === id) || {state: 'absent'}).state;
  assert.equal(state(await grid(), OPENED.payload.slot_id), 'open');
  assert.equal(state(await grid(), hold.hold.slot_id), 'open', 'the hold created at 09:00 has expired by 09:20 (read time, nothing written)');
  assert.equal((await infra.call('env.apply_event', {expected_version: s1.version, event: OPENED})).duplicate, true);
  const closed = await infra.call('env.apply_event', {expected_version: s1.version, event: CLOSED});
  assert.equal(closed.status, 'committed');
  assert.equal(state(await grid(), CLOSED.payload.slot_id), 'absent');
  const s2 = await infra.call('env.snapshot');
  // slot.closed on the household's booked slot is refused: nothing changes, the clock does not move.
  const refused = await infra.call('env.apply_event', {expected_version: s2.version, event: {event_id: 'evt-close-booked', at: '2026-11-18T09:40:00-08:00',
    operation: 'visitwise.slot.closed', payload: {slot_id: 'slot:prv-003:loc-001:in_person:20261125T1000', reason: 'blocked'}}});
  assert.equal(refused.status, 'slot_booked');
  const s3 = await infra.call('env.snapshot');
  assert.deepEqual([s3.version, s3.snapshot.virtual_now, hash(s3.snapshot.data)], [s2.version, CLOSED.at, hash(s2.snapshot.data)]);
  const late = {...OPENED, event_id: 'evt-backwards', at: '2026-11-18T09:10:00-08:00'};
  assert.equal((await infra.call('env.apply_event', {expected_version: s3.version, event: late})).status, 'invalid_event');
  assert.equal((await infra.call('env.advance_time', {expected_version: s3.version, request_id: 'clock-back', virtual_now: '2026-11-18T09:10:00-08:00'})).status, 'invalid_time');
  const forward = await infra.call('env.advance_time', {expected_version: s3.version, request_id: 'clock-1', virtual_now: '2026-11-19T09:45:00-08:00'});
  assert.equal(forward.status, 'committed');
  const slots = await grid();
  assert.ok(slots.every(s => s.start > '2026-11-19T09:45'), 'slots that have started no longer exist');
  assert.equal((await agent.call('visitwise.search', {})).filters_applied.date_from, '2026-11-19', 'today follows the virtual clock');
});

test('mcp: holds.get and household.get are Agent reads (no version change) that follow a hold through expiry, release and booking', async () => {
  const infra = await connect('infra', 'holds');
  const agent = await connect('agent', 'holds');
  const s0 = await infra.call('env.snapshot');
  const slotOf = async provider => (await agent.call('visitwise.search', {specialty_id: 'pediatrics', patient_id: MIA})).results
    .find(r => r.provider.id === provider).next_open.slot_id;
  const hold = await agent.call('visitwise.slots.hold', {slot_id: await slotOf('prv-003'), patient_id: MIA, request_id: 'h1', expected_version: s0.version});
  assert.equal(hold.status, 'committed', JSON.stringify(hold));
  const read = await agent.call('visitwise.holds.get', {hold_id: hold.hold.hold_id});
  assert.equal(read.status, 'ok', JSON.stringify(read));
  assert.deepEqual(read.version, hold.version, 'a read reports the current version and does not raise it');
  assert.deepEqual(read.hold, {...hold.hold, status: 'active', released_at: null, appointment_id: null, slot_unavailable_reason: null});
  const household = await agent.call('visitwise.household.get', {});
  assert.deepEqual([household.status, household.today, household.virtual_now, household.holds], ['ok', '2026-11-18', '2026-11-18T09:00:00-08:00', [read.hold]]);
  assert.equal((await infra.call('env.snapshot')).version.revision, hold.version.revision, 'reads commit nothing');
  const missing = await agent.call('visitwise.holds.get', {hold_id: 'hold-0999'});
  assert.deepEqual([missing.status, missing.applied], ['not_found', false]);
  assert.equal((await agent.call('visitwise.holds.get', {hold_id: hold.hold.hold_id, expected_version: hold.version})).status, 'invalid_arguments');
  assert.notEqual((await infra.call('visitwise.holds.get', {hold_id: hold.hold.hold_id})).status, 'ok', 'Infra has no business tools');

  const later = await infra.call('env.advance_time', {expected_version: hold.version, request_id: 'clock-1', virtual_now: '2026-11-18T09:10:00-08:00'});
  assert.equal(later.status, 'committed');
  assert.equal((await agent.call('visitwise.holds.get', {hold_id: hold.hold.hold_id})).hold.status, 'expired');
  const expiredHousehold = await agent.call('visitwise.household.get', {});
  assert.deepEqual([expiredHousehold.virtual_now, expiredHousehold.holds], ['2026-11-18T09:10:00-08:00', []]);
  const released = await agent.call('visitwise.slots.release', {hold_id: hold.hold.hold_id, request_id: 'r1', expected_version: later.version});
  assert.equal(released.status, 'committed');
  const afterRelease = (await agent.call('visitwise.holds.get', {hold_id: hold.hold.hold_id})).hold;
  assert.deepEqual([afterRelease.status, afterRelease.released_at], ['released', '2026-11-18T09:10:00-08:00']);

  const second = await agent.call('visitwise.slots.hold', {slot_id: await slotOf('prv-003'), patient_id: MIA, request_id: 'h2', expected_version: released.version});
  const booked = await agent.call('visitwise.appointments.book', {hold_id: second.hold.hold_id, patient_id: MIA, visit_reason_id: 'well-child-checkup',
    intake_answers: INTAKE, request_id: 'b1', expected_version: second.version});
  assert.equal(booked.status, 'committed', JSON.stringify(booked));
  const afterBooking = await agent.call('visitwise.holds.get', {hold_id: second.hold.hold_id});
  assert.deepEqual([afterBooking.hold.status, afterBooking.hold.appointment_id, afterBooking.version], ['booked', booked.appointment.id, booked.version]);
  const visit = (await agent.call('visitwise.appointments.get', {appointment_id: booked.appointment.id})).appointment;
  const profile = (await agent.call('visitwise.providers.get', {provider_id: visit.provider.id})).provider;
  assert.deepEqual([visit.provider.gender, visit.provider.avatar_seed], [profile.gender, profile.avatar_seed]);
  assert.equal(afterBooking.hold.slot_unavailable_reason, 'booked_by_household');

  // The practice blocks a held slot: holds.get and the slot_unavailable message both say blocked_by_practice.
  const third = await agent.call('visitwise.slots.hold', {slot_id: await slotOf('prv-001'), patient_id: MIA, request_id: 'h3', expected_version: booked.version});
  assert.equal(third.status, 'committed', JSON.stringify(third));
  const blocked = await infra.call('env.apply_event', {expected_version: third.version, event: {event_id: 'evt-block-held', at: '2026-11-18T09:11:00-08:00',
    operation: 'visitwise.slot.closed', payload: {slot_id: third.hold.slot_id, reason: 'blocked'}}});
  assert.equal(blocked.status, 'committed', JSON.stringify(blocked));
  const blockedHold = (await agent.call('visitwise.holds.get', {hold_id: third.hold.hold_id})).hold;
  assert.deepEqual([blockedHold.status, blockedHold.slot_unavailable_reason], ['active', 'blocked_by_practice']);
  const refused = await agent.call('visitwise.appointments.book', {hold_id: third.hold.hold_id, patient_id: MIA, visit_reason_id: 'well-child-checkup',
    intake_answers: {'q-jk-vaccines': true, 'q-jk-forms': 'No'}, request_id: 'b3', expected_version: (await infra.call('env.snapshot')).version});
  assert.equal(refused.status, 'slot_unavailable');
  assert.match(refused.message, / Reason: blocked_by_practice\. .* Alternatives: \[("slot:prv-001:[^"]+",?){1,3}\]$/);
});

test('mcp: a full-size seed loads within one JSON-RPC line and a 14-day search stays fast', async () => {
  const infra = await connect('infra', 'large');
  const agent = await connect('agent', 'large');
  const seed = largeSeed();
  const line = Buffer.byteLength(JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name: 'env.load_seed', arguments: {data: seed, binding, policies}}}));
  assert.ok(line < 2 * 1024 * 1024, 'the load request fits one 2 MiB line (' + line + ' bytes)');
  const s0 = await infra.call('env.snapshot');
  let t = Date.now();
  const loaded = await infra.call('env.load_seed', {expected_version: s0.version, request_id: 'large', data: seed, binding, policies});
  const loadMs = Date.now() - t;
  assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 300));
  const times = [];
  for (let i = 0; i < 3; i++) {
    t = Date.now();
    const r = await agent.call('visitwise.search', {date_from: '2026-11-18', date_to: '2026-12-01', radius_miles: 25});
    times.push(Date.now() - t);
    assert.equal(r.status, 'ok');
    assert.ok(r.total > 200);
  }
  t = Date.now();
  const grid = await agent.call('visitwise.providers.availability', {provider_id: 'prv-0001', date_from: '2026-11-18', date_to: '2026-12-01'});
  const gridMs = Date.now() - t;
  assert.equal(grid.days.length, 14);
  const median = [...times].sort((a, b) => a - b)[1];
  console.log(`timings (real Core over MCP, ${seed.providers.length} providers, ${Buffer.byteLength(JSON.stringify(seed))} bytes): load_seed=${loadMs}ms ` +
    `search(14 days, all providers)=${times.join('/')}ms median=${median}ms availability(14 days)=${gridMs}ms`);
  assert.ok(median < 3000, 'well under the 6 s client timeout');
});
