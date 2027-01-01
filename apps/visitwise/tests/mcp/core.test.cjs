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

const tools = require('../../tools.json');
const minimal = require('../../fixtures/minimal.json'), standard = require('../../seeds/default.json');
const binding = require('../../fixtures/binding.json');
const policies = require('../../fixtures/policies.json');
const [OPENED, CLOSED] = require('../../examples/events.json');
const PED = 'prv-z12637', PRACTICE = 'prac-coral-clinics';   // clinicians of the package catalog with fixed ids
const hash = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const MIA = 'pat-003';
// The required answers of a practice for a pediatric visit, read from the App.
async function intakeFor(agent, practiceId, specialty = 'pediatricians') {
  const {intake_questions: questions} = await agent.call('visitwise.practices.get', {practice_id: practiceId});
  return Object.fromEntries(questions.filter(q => q.required && (!q.specialty_ids || q.specialty_ids.includes(specialty))).map(q => [q.id, q.kind === 'yes_no' ? false : q.kind === 'choice' ? q.options[0] : 'Routine visit.']));
}
const CHECKUP = 'annual-pediatric-checkup';

let prepared, clients = [];
// A run starts from the delivered account, seeds/default.json. These tests work on the small household of fixtures/minimal.json.
async function onFixture(infra) {
  const {version} = await infra.call('env.snapshot');
  const r = await infra.call('env.load_seed', {expected_version: version, request_id: 'fixture', data: minimal, binding, policies});
  assert.equal(r.status, 'ready', JSON.stringify(r).slice(0, 300));
}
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
  assert.deepEqual(snap.snapshot.data, standard, 'a run starts from the delivered account, seeds/default.json');
  assert.deepEqual(snap.snapshot.policies, policies);
});

test('mcp: hold and book with idempotency, stale versions and coded refusals; reset to the loaded seed', async () => {
  const infra = await connect('infra', 'writes');
  const agent = await connect('agent', 'writes');
  const s0 = await infra.call('env.snapshot');
  const loaded = await infra.call('env.load_seed', {expected_version: s0.version, request_id: 'load-1', data: minimal, binding, policies});
  assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
  const base = await infra.call('env.snapshot'), baseline = hash(base.snapshot.data);

  const search = await agent.call('visitwise.search', {specialty_id: 'pediatricians', patient_id: MIA, practice_id: PRACTICE});
  assert.equal(search.status, 'ok');
  const slot = search.results.find(r => r.provider.id === PED).next_open.slot_id, INTAKE = await intakeFor(agent, PRACTICE);
  const args = {slot_id: slot, patient_id: MIA, request_id: 'hold-1', expected_version: base.version};
  const hold = await agent.call('visitwise.slots.hold', args);
  assert.equal(hold.status, 'committed', JSON.stringify(hold));
  assert.deepEqual([hold.hold.hold_ttl_minutes, hold.version.revision], [10, base.version.revision + 1]);
  const dup = await agent.call('visitwise.slots.hold', args);
  assert.deepEqual([dup.duplicate, dup.hold.hold_id, dup.version], [true, hold.hold.hold_id, hold.version], 'stored receipt marked duplicate');
  assert.equal((await infra.call('env.snapshot')).version.revision, hold.version.revision, 'a duplicate commits nothing');
  assert.equal((await agent.call('visitwise.slots.hold', {...args, patient_id: 'pat-004'})).status, 'idempotency_conflict');
  const before = await infra.call('env.snapshot');
  const stale = await agent.call('visitwise.appointments.book', {hold_id: hold.hold.hold_id, patient_id: MIA, visit_reason_id: CHECKUP,
    intake_answers: INTAKE, request_id: 'book-stale', expected_version: base.version});
  assert.equal(stale.status, 'stale_version');
  assert.deepEqual((await infra.call('env.snapshot')).snapshot.data, before.snapshot.data, 'no partial effect');
  // A coded App refusal through Core: status is the code, the message carries the alternatives.
  const taken = await agent.call('visitwise.slots.hold', {slot_id: slot, request_id: 'hold-2', expected_version: hold.version});
  assert.equal(taken.status, 'slot_unavailable');
  assert.match(taken.message, /Alternatives: \["slot:prv-z12637:[^"]+","slot:prv-z12637:[^"]+","slot:prv-z12637:[^"]+"\]$/);
  assert.equal(taken.applied, false);
  const missing = await agent.call('visitwise.appointments.book', {hold_id: hold.hold.hold_id, patient_id: 'pat-999', visit_reason_id: 'sick-visit',
    intake_answers: INTAKE, request_id: 'book-x', expected_version: hold.version});
  assert.equal(missing.status, 'not_found');
  const booked = await agent.call('visitwise.appointments.book', {hold_id: hold.hold.hold_id, patient_id: MIA, visit_reason_id: CHECKUP,
    intake_answers: INTAKE, request_id: 'book-1', expected_version: hold.version});
  assert.equal(booked.status, 'committed', JSON.stringify(booked));
  assert.deepEqual([booked.appointment.status, booked.appointment.patient.id, booked.notice_ids.length], ['booked', MIA, 1]);
  const notices = await agent.call('visitwise.notices.list', {appointment_id: booked.appointment.id});
  assert.equal(notices.notices.length, 1);
  assert.equal((await agent.call('visitwise.appointments.book', {hold_id: hold.hold.hold_id, patient_id: MIA, visit_reason_id: CHECKUP,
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
  assert.deepEqual((await fresh.call('visitwise.appointments.list', {when: 'upcoming'})).appointments.map(a => a.id), ['appt-0015', 'appt-0016', 'appt-0017']);
});

test('mcp: events apply at their own time; holds expire at read time; refused events and backwards time change nothing', async () => {
  const infra = await connect('infra', 'events');
  const agent = await connect('agent', 'events');
  await onFixture(infra);
  const s0 = await infra.call('env.snapshot');
  assert.equal(s0.snapshot.virtual_now, require('../../fixtures/clock.json').initial_time);
  const grid = async () => (await agent.call('visitwise.providers.availability', {provider_id: PED, date_from: '2026-12-26', date_to: '2026-12-26'})).days[0].slots;
  const openAt = (await grid()).find(s => s.state === 'open' && ![OPENED, CLOSED].some(e => e.payload.slot_id === s.slot_id));
  const hold = await agent.call('visitwise.slots.hold', {slot_id: openAt.slot_id, request_id: 'h1', expected_version: s0.version});
  assert.equal(hold.status, 'committed', JSON.stringify(hold));
  const opened = await infra.call('env.apply_event', {expected_version: hold.version, event: OPENED});
  assert.equal(opened.status, 'committed', JSON.stringify(opened));
  const s1 = await infra.call('env.snapshot');
  assert.equal(s1.snapshot.virtual_now, OPENED.at, 'Core moves the clock to the event time');
  const state = (slots, id) => (slots.find(s => s.slot_id === id) || {state: 'absent'}).state;
  assert.equal(state(await grid(), OPENED.payload.slot_id), 'open');
  assert.equal(state(await grid(), hold.hold.slot_id), 'open', 'the hold created at 09:00 has expired by 09:20 (read time, nothing written)');
  assert.equal((await infra.call('env.apply_event', {expected_version: s1.version, event: OPENED})).duplicate, true);
  const closed = await infra.call('env.apply_event', {expected_version: s1.version, event: CLOSED});
  assert.equal(closed.status, 'committed');
  assert.equal(state(await grid(), CLOSED.payload.slot_id), 'absent');
  const s2 = await infra.call('env.snapshot');
  // slot.closed on the household's booked slot is refused: nothing changes, the clock does not move.
  const refused = await infra.call('env.apply_event', {expected_version: s2.version, event: {event_id: 'evt-close-booked', at: '2026-12-19T09:40:00-08:00',
    operation: 'visitwise.slot.closed', payload: {slot_id: minimal.appointments.at(-1).slot_id, reason: 'blocked'}}});
  assert.equal(refused.status, 'slot_booked');
  const s3 = await infra.call('env.snapshot');
  assert.deepEqual([s3.version, s3.snapshot.virtual_now, hash(s3.snapshot.data)], [s2.version, CLOSED.at, hash(s2.snapshot.data)]);
  const late = {...OPENED, event_id: 'evt-backwards', at: '2026-12-19T09:10:00-08:00'};
  assert.equal((await infra.call('env.apply_event', {expected_version: s3.version, event: late})).status, 'invalid_event');
  assert.equal((await infra.call('env.advance_time', {expected_version: s3.version, request_id: 'clock-back', virtual_now: '2026-12-19T09:10:00-08:00'})).status, 'invalid_time');
  const forward = await infra.call('env.advance_time', {expected_version: s3.version, request_id: 'clock-1', virtual_now: '2026-12-26T10:50:00-08:00'});
  assert.equal(forward.status, 'committed');
  const slots = await grid();
  assert.ok(slots.length && slots.every(s => s.start > '2026-12-26T10:50'), 'slots that have started no longer exist');
  assert.equal((await agent.call('visitwise.search', {})).filters_applied.date_from, '2026-12-26', 'today follows the virtual clock');
});

test('mcp: holds.get and household.get are Agent reads (no version change) that follow a hold through expiry, release and booking', async () => {
  const infra = await connect('infra', 'holds');
  const agent = await connect('agent', 'holds');
  await onFixture(infra);
  const s0 = await infra.call('env.snapshot');
  const INTAKE = await intakeFor(agent, PRACTICE);
  const slotOf = async provider => (await agent.call('visitwise.search', {specialty_id: 'pediatricians', patient_id: MIA, practice_id: PRACTICE})).results
    .find(r => r.provider.id === provider).next_open.slot_id;
  const hold = await agent.call('visitwise.slots.hold', {slot_id: await slotOf(PED), patient_id: MIA, request_id: 'h1', expected_version: s0.version});
  assert.equal(hold.status, 'committed', JSON.stringify(hold));
  const read = await agent.call('visitwise.holds.get', {hold_id: hold.hold.hold_id});
  assert.equal(read.status, 'ok', JSON.stringify(read));
  assert.deepEqual(read.version, hold.version, 'a read reports the current version and does not raise it');
  assert.deepEqual(read.hold, {...hold.hold, status: 'active', released_at: null, appointment_id: null, slot_unavailable_reason: null});
  const household = await agent.call('visitwise.household.get', {});
  assert.deepEqual([household.status, household.today, household.virtual_now, household.holds], ['ok', '2026-12-19', '2026-12-19T09:00:00-08:00', [read.hold]]);
  assert.equal((await infra.call('env.snapshot')).version.revision, hold.version.revision, 'reads commit nothing');
  const missing = await agent.call('visitwise.holds.get', {hold_id: 'hold-0999'});
  assert.deepEqual([missing.status, missing.applied], ['not_found', false]);
  assert.equal((await agent.call('visitwise.holds.get', {hold_id: hold.hold.hold_id, expected_version: hold.version})).status, 'invalid_arguments');
  assert.notEqual((await infra.call('visitwise.holds.get', {hold_id: hold.hold.hold_id})).status, 'ok', 'Infra has no business tools');

  const later = await infra.call('env.advance_time', {expected_version: hold.version, request_id: 'clock-1', virtual_now: '2026-12-19T09:10:00-08:00'});
  assert.equal(later.status, 'committed');
  assert.equal((await agent.call('visitwise.holds.get', {hold_id: hold.hold.hold_id})).hold.status, 'expired');
  const expiredHousehold = await agent.call('visitwise.household.get', {});
  assert.deepEqual([expiredHousehold.virtual_now, expiredHousehold.holds], ['2026-12-19T09:10:00-08:00', []]);
  const released = await agent.call('visitwise.slots.release', {hold_id: hold.hold.hold_id, request_id: 'r1', expected_version: later.version});
  assert.equal(released.status, 'committed');
  const afterRelease = (await agent.call('visitwise.holds.get', {hold_id: hold.hold.hold_id})).hold;
  assert.deepEqual([afterRelease.status, afterRelease.released_at], ['released', '2026-12-19T09:10:00-08:00']);

  const second = await agent.call('visitwise.slots.hold', {slot_id: await slotOf(PED), patient_id: MIA, request_id: 'h2', expected_version: released.version});
  const booked = await agent.call('visitwise.appointments.book', {hold_id: second.hold.hold_id, patient_id: MIA, visit_reason_id: CHECKUP,
    intake_answers: INTAKE, request_id: 'b1', expected_version: second.version});
  assert.equal(booked.status, 'committed', JSON.stringify(booked));
  const afterBooking = await agent.call('visitwise.holds.get', {hold_id: second.hold.hold_id});
  assert.deepEqual([afterBooking.hold.status, afterBooking.hold.appointment_id, afterBooking.version], ['booked', booked.appointment.id, booked.version]);
  const visit = (await agent.call('visitwise.appointments.get', {appointment_id: booked.appointment.id})).appointment;
  const profile = (await agent.call('visitwise.providers.get', {provider_id: visit.provider.id})).provider;
  assert.deepEqual([visit.provider.gender, visit.provider.photo], [profile.gender, profile.photo]);
  assert.equal(afterBooking.hold.slot_unavailable_reason, 'booked_by_household');

  // The practice blocks a held slot: holds.get and the slot_unavailable message both say blocked_by_practice.
  const third = await agent.call('visitwise.slots.hold', {slot_id: await slotOf(PED), patient_id: MIA, request_id: 'h3', expected_version: booked.version});
  assert.equal(third.status, 'committed', JSON.stringify(third));
  const blocked = await infra.call('env.apply_event', {expected_version: third.version, event: {event_id: 'evt-block-held', at: '2026-12-19T09:11:00-08:00',
    operation: 'visitwise.slot.closed', payload: {slot_id: third.hold.slot_id, reason: 'blocked'}}});
  assert.equal(blocked.status, 'committed', JSON.stringify(blocked));
  const blockedHold = (await agent.call('visitwise.holds.get', {hold_id: third.hold.hold_id})).hold;
  assert.deepEqual([blockedHold.status, blockedHold.slot_unavailable_reason], ['active', 'blocked_by_practice']);
  const refused = await agent.call('visitwise.appointments.book', {hold_id: third.hold.hold_id, patient_id: MIA, visit_reason_id: CHECKUP,
    intake_answers: INTAKE, request_id: 'b3', expected_version: (await infra.call('env.snapshot')).version});
  assert.equal(refused.status, 'slot_unavailable');
  assert.match(refused.message, / Reason: blocked_by_practice\. .* Alternatives: \[("slot:prv-z12637:[^"]+",?){1,3}\]$/);
});

test('mcp: change a visit through Core: reschedule once per request, cancel with a fee, insurance and family writes', async () => {
  const infra = await connect('infra', 'changes'), agent = await connect('agent', 'changes');
  await onFixture(infra);
  let version = (await infra.call('env.snapshot')).version, n = 0;
  const write = async (name, args) => { const r = await agent.call('visitwise.' + name, {...args, request_id: 'w-' + (++n), expected_version: version}); if (r.status === 'committed') version = r.version; return r; };
  // Leo's visit after the holidays (appt-0017) moves to another open time of the same clinician.
  const days = (await agent.call('visitwise.providers.availability', {provider_id: minimal.appointments.find(a => a.id === 'appt-0017').provider_id, date_from: '2027-01-04', date_to: '2027-01-15'})).days, slot = days.flatMap(d => d.slots).find(s => s.state === 'open');
  const hold = await write('slots.hold', {slot_id: slot.slot_id, patient_id: 'pat-004'}), args = {appointment_id: 'appt-0017', hold_id: hold.hold.hold_id, request_id: 'move', expected_version: version};
  const moved = await agent.call('visitwise.appointments.reschedule', args);
  assert.equal(moved.status, 'committed', JSON.stringify(moved).slice(0, 300));
  assert.deepEqual([moved.previous.status, moved.appointment.replaces, moved.appointment.start], ['rescheduled', 'appt-0017', slot.start]);
  const retry = await agent.call('visitwise.appointments.reschedule', args);
  assert.deepEqual([retry.duplicate, retry.appointment.id], [true, moved.appointment.id], 'a retry returns the receipt and moves nothing');
  assert.equal((await agent.call('visitwise.appointments.cancel', {appointment_id: moved.appointment.id, request_id: 'stale', expected_version: version})).status, 'stale_version');
  version = moved.version;
  const visit = (await agent.call('visitwise.appointments.get', {appointment_id: 'appt-0015'})).appointment;
  assert.equal(visit.cancellation.inside_window, true);
  const cancelled = await write('appointments.cancel', {appointment_id: 'appt-0015', reason_code: 'feeling_better'});
  assert.deepEqual([cancelled.appointment.status, cancelled.fee.amount_cents, cancelled.fee.status], ['cancelled_by_patient', visit.cancellation.fee_if_cancelled_now_cents, 'recorded']);
  assert.equal((await write('appointments.cancel', {appointment_id: 'appt-0015'})).status, 'not_booked');
  assert.equal((await write('insurance.set', {patient_id: 'pat-001', action: 'add', plan_id: 'aetna-ppo', member_id: 'AET-0001'})).status, 'plan_overlap');
  const added = await write('patients.add', {first_name: 'Nora', last_name: 'Lin', birth_date: '2026-11-20', sex: 'female', relationship: 'child', guardian_person_id: 'person-patient-001'});
  assert.deepEqual([added.status, added.patient.id, added.patient.person_id], ['committed', 'pat-005', 'person-local-pat-005'], 'a person of the App\'s own, not in the shared registry');
  // Signing out is page state: the same Agent keeps every permission it had, and gains none.
  assert.equal((await write('session.sign_out', {})).session.signed_in, false);
  assert.equal((await agent.call('visitwise.appointments.list', {})).status, 'ok');
  assert.equal((await agent.call('env.snapshot', {})).status, 'permission_denied');
  assert.equal((await write('session.sign_in', {email: minimal.account.email, password: 'x'})).status, 'invalid_arguments');
});

test('mcp: practice-side events through Core: every example event commits once, in order', async () => {
  const infra = await connect('infra', 'practice'), agent = await connect('agent', 'practice');
  await onFixture(infra);
  for (const event of require('../../examples/events.json')) {
    const {version} = await infra.call('env.snapshot'), args = {expected_version: version, event};
    const applied = await infra.call('env.apply_event', args);
    assert.equal(applied.status, 'committed', event.operation + ' ' + JSON.stringify(applied));
    const count = (await agent.call('visitwise.notices.list', {})).notices.length;
    assert.equal((await infra.call('env.apply_event', args)).duplicate, true);
    assert.equal((await agent.call('visitwise.notices.list', {})).notices.length, count, 'a retried event writes no second notice');
  }
  const all = (await agent.call('visitwise.appointments.list', {when: 'all'})).appointments, status = id => all.find(a => a.id === id).status;
  assert.deepEqual(['appt-0015', 'appt-0016', 'appt-0017'].map(status), ['completed', 'no_show', 'cancelled_by_practice']);
  assert.equal((await infra.call('env.apply_event', {expected_version: (await infra.call('env.snapshot')).version, event: {event_id: 'late', at: '2026-12-26T08:00:00-08:00', operation: 'visitwise.appointment.practice_cancelled',
    payload: {appointment_id: 'appt-0016', reason_code: 'other'}}})).status, 'not_booked');
});

test('mcp: a simulated review of an invented clinician, on a copy of the package with the test catalog, leaves the published totals alone', async () => {
  const fs = require('node:fs'), copy = prepare(appDir, [mailDir]);
  const opened = [];
  const open = async (role, run) => { const c = new Client(copy.app, role, run, path.join(copy.root, 'state'), 'visitwise-mcp-review', {registry: copy.registry}); opened.push(c); await c.initialize(); return c; };
  try {
    // The copy, and only the copy, gets the invented clinicians and a household that knows them.
    const app = path.join(copy.root, 'apps', 'visitwise'), from = path.join(appDir, 'tests', 'fixtures');
    fs.cpSync(path.join(from, 'catalog'), path.join(app, 'data', 'catalog'), {recursive: true});
    fs.copyFileSync(path.join(from, 'catalog', 'zcta.json'), path.join(app, 'data', 'zcta.json'));
    const seed = JSON.parse(fs.readFileSync(path.join(from, 'household.json'), 'utf8')), dataset = JSON.parse(fs.readFileSync(path.join(app, 'contribution', 'dataset.json'), 'utf8'));
    fs.writeFileSync(path.join(app, 'seeds', 'default.json'), JSON.stringify(seed));
    dataset.expected_counts.records = require('../../plugin.cjs').records(seed).length;
    fs.writeFileSync(path.join(app, 'contribution', 'dataset.json'), JSON.stringify(dataset));
    const infra = await open('infra', 'review'), agent = await open('agent', 'review'), read = () => agent.call('visitwise.reviews.list', {provider_id: 'prv-001'});
    const before = await read(), applied = await infra.call('env.apply_event', {expected_version: (await infra.call('env.snapshot')).version, event: {event_id: 'sim-review', at: '2026-12-19T09:30:00-08:00',
      operation: 'visitwise.review.published', payload: {review_id: 'rev-sim-1', provider_id: 'prv-001', ratings: {overall: 2, bedside: null, wait: null}, text: 'Invented.', visit_month: '2026-12'}}});
    assert.equal(applied.status, 'committed', JSON.stringify(applied));
    const after = await read();
    assert.deepEqual([after.summary, after.total, after.reviews.find(r => r.id === 'rev-sim-1').origin], [before.summary, before.total + 1, 'simulated']);
  } finally { await Promise.allSettled(opened.map(c => c.close())); copy.cleanup(); }
});

test('mcp: an account at home in another city loads, and a 14-day search over a whole city stays fast', async () => {
  const infra = await connect('infra', 'cities'), agent = await connect('agent', 'cities'), s0 = await infra.call('env.snapshot');
  const seed = {...minimal, seed_id: 'at-home-in-phoenix', home_metro: 'phoenix', home_zip: '85016'};
  const loaded = await infra.call('env.load_seed', {expected_version: s0.version, request_id: 'phoenix', data: seed, binding, policies, virtual_now: '2026-12-19T23:30:00-08:00'});
  assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 300));
  const home = await agent.call('visitwise.household.get', {});
  assert.deepEqual([home.metro.tz_label, home.today, home.virtual_now], ['MST', '2026-12-20', '2026-12-20T00:30:00-07:00'], 'half an hour into the next day in Phoenix');
  const times = [];
  for (const metro of ['phoenix', 'phoenix', 'phoenix', 'la', 'la', 'la']) {
    const t = Date.now(), r = await agent.call('visitwise.search', {metro, date_from: '2026-12-21', date_to: '2027-01-03'});
    times.push(metro + ' ' + (Date.now() - t) + ' ms');
    assert.equal(r.status, 'ok');
    assert.ok(r.total > 100, metro + ' ' + r.total);
  }
  const glendale = await agent.call('visitwise.search', {city: 'Glendale'});
  assert.deepEqual([glendale.place.label, glendale.place.others.map(o => o.label).sort()], ['Glendale, AZ', ['Glendale, CA', 'Glendale, IL', 'Glendale, NY']], 'the one at home, and the others named');
  // Pasadena is near Los Angeles and near Houston, and not at home: the nearer one, and the other named.
  const pasadena = await agent.call('visitwise.search', {city: 'Pasadena'});
  assert.deepEqual([pasadena.place.label, pasadena.place.others.some(o => o.label === 'Pasadena, TX')], ['Pasadena, CA', true]);
  assert.equal((await agent.call('visitwise.search', {city: 'Queens, NY'})).place.label, 'Queens, NY');
  console.log('timings (real Core over MCP, 14 days, whole city, first call reads the city\'s file): ' + times.join(', '));
  assert.ok(times.every(t => Number(t.split(' ')[1]) < 3000), 'well under the 6 s client timeout');
});
