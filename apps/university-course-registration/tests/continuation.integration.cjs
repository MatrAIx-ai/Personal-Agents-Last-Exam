'use strict';
// Continuation checks, on the public runtime, with the continuation script in
// tests/continuation.cjs. One input sequence is run three ways and must end in
// the same business state:
//
//   original  runs the whole sequence in one go (pausing at the checkpoint only to capture it)
//   same      stops at the checkpoint, loads it back into its own instance, and continues
//   fresh     never ran the first half: a new instance loads the checkpoint and continues
//
// The checkpoint is taken while a seat offer is live, two swaps are pending and
// three entries wait in one queue. The sequence before it includes an enroll
// request whose answer is lost, followed by a withdrawal; the sequence after it
// includes the expiry deadline of the offer that was live at the checkpoint.
//
//   node --test tests/continuation.integration.cjs
//
// Needs the public checkout (or PALE_RUNTIME_ROOT). State goes to a temporary
// directory, or to a new subdirectory of UCR_STATE_DIR. With UCR_WRITE_EVIDENCE
// set, the call trace is written to evidence/continuation/trace.json; otherwise
// the committed trace is compared with this run.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const ledger = require('../src/ledger.cjs');
const {Session} = require('./continuation.cjs');

const pkg = path.resolve(__dirname, '..');
const APP = require('../app.json').app_id;
function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = pkg; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) return path.join(dir, 'runtime');
    if (path.dirname(dir) === dir) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
  }
}
const runtime = runtimeRoot();
const {Client} = require(path.join(runtime, 'client.cjs'));
const registry = path.join(pkg, 'registry.local.json');
const keepState = Boolean(process.env.UCR_STATE_DIR);
const stateParent = keepState ? path.resolve(process.env.UCR_STATE_DIR) : os.tmpdir();
fs.mkdirSync(stateParent, {recursive: true});
const stateDir = fs.mkdtempSync(path.join(stateParent, keepState ? 'continuation-' : 'ucr-continuation-'));
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));

// ---- the starting point and the input sequence ------------------------------------------
const scenario = read('fixtures/scenarios/index.json').scenarios.find(s => s.id === 'swaps');
const ORIGINAL = {cursor: 0, clock: scenario.virtual_now, profile: 'sandbox', data: read('fixtures/scenarios/' + scenario.file), binding: read('fixtures/binding.json'), policies: read('fixtures/policies.json')};
const own = (data, course) => data.enrollments.find(e => e.occupant_ref === data.student.id && e.status === 'enrolled' && e.course_id === course);
const entryOf = (data, occupant, course) => data.waitlist_entries.find(e => e.occupant_ref === occupant && e.course_id === course && ['queued', 'offered'].includes(e.status));
const liveOffer = (data, occupant, course) => data.offers.find(o => o.status === 'live' && o.entry_id === entryOf(data, occupant, course).id);
const HIST = ['sec-hist105-lec1'], CHECKPOINT_AT = 4;
const INPUTS = [
  // Before the checkpoint: an enrollment whose answer is lost, its withdrawal, a competitor joining a queue, and a second pending swap.
  {key: 'p1', kind: 'agent', tool: 'enrollment.enroll', lose_answer: true, args: () => ({section_ids: HIST})},
  {key: 'p2', kind: 'agent', tool: 'enrollment.withdraw', args: data => ({id: own(data, 'crs-hist105').id})},
  {key: 'p3', kind: 'event', event_id: 'evt-cont-01', at: '2026-01-14T13:00:00-05:00', operation: 'occupancy.change',
    payload: {change: 'waitlist_join', occupant_ref: 'synthetic-403', section_ids: ['sec-engl210-lec2'], entry_id: 'wl-synthetic-403-engl210'}},
  {key: 'p4', kind: 'agent', tool: 'waitlist.join', args: data => ({section_ids: ['sec-engl210-lec2'], swap_from_enrollment_id: own(data, 'crs-engl210').id})},
  // After it: the offered lab is moved onto one of his lectures, so accepting is refused and the original is kept;
  // the offer reaches its deadline and expires; the next entry is offered the seat and takes it; then three changes of his own.
  {key: 'r1', kind: 'event', event_id: 'evt-cont-02', at: '2026-01-14T15:00:00-05:00', operation: 'section.reschedule',
    payload: {section_id: 'sec-phys150-lab1', meetings: [{days: ['MON', 'WED'], start: '10:00', end: '11:20'}]}},
  {key: 'r2', kind: 'agent', tool: 'offer.accept', args: data => ({id: liveOffer(data, data.student.id, 'crs-phys150').id})},
  {key: 'r3', kind: 'event', event_id: 'evt-cont-03', at: '2026-01-15T10:00:00-05:00', operation: 'offers.expire', payload: {}},
  {key: 'r4', kind: 'event', event_id: 'evt-cont-04', at: '2026-01-15T11:00:00-05:00', operation: 'occupancy.change',
    payload: data => ({change: 'offer_accept', occupant_ref: 'synthetic-401', offer_id: liveOffer(data, 'synthetic-401', 'crs-phys150').id})},
  {key: 'r5', kind: 'agent', tool: 'enrollment.swap', args: data => ({id: own(data, 'crs-math221').id, section_ids: ['sec-math221-lec2']})},
  {key: 'r6', kind: 'agent', tool: 'waitlist.leave', args: data => ({id: entryOf(data, data.student.id, 'crs-engl210').id})},
  {key: 'r7', kind: 'agent', tool: 'enrollment.enroll', args: () => ({section_ids: HIST})}
];
const EXPECTED = {p1: 'committed', p2: 'committed', p3: 'committed', p4: 'committed', r1: 'committed', r2: 'time_conflict', r3: 'committed', r4: 'committed', r5: 'committed', r6: 'committed', r7: 'committed'};
const before = INPUTS.slice(0, CHECKPOINT_AT).map(i => i.key), after = INPUTS.slice(CHECKPOINT_AT).map(i => i.key);

// ---- helpers ----------------------------------------------------------------------------
const trace = [], sessions = [];
function session(label, run, profile = 'sandbox') {
  const s = new Session({Client, app: APP, registry, stateDir, run, profile, label, inputs: INPUTS, trace});
  sessions.push(s);
  return s;
}
// Business records only: a receipt's request ID is the caller's and differs from one epoch to the next.
const business = data => ({...data, receipts: data.receipts.map(({request_id, ...receipt}) => receipt)});
const seats = data => Object.fromEntries([...ledger.seats(data)].map(([id, seat]) => [id, [seat.enrolled, seat.held, seat.available]]));
const queueOrder = data => data.waitlist_entries.slice().sort((a, b) => a.seq - b.seq).map(e => [e.id, e.status, e.end_reason]);
const sent = (label, from = 0) => trace.filter(t => t.session === label).slice(from);
function noDuplicates(data, what) {
  const ids = plugin.objects(data);
  assert.equal(new Set(ids).size, ids.length, what + ': record IDs are unique');
  const active = data.enrollments.filter(e => e.status === 'enrolled').map(e => e.occupant_ref + '|' + e.course_id);
  assert.equal(new Set(active).size, active.length, what + ': one enrollment per occupant and course');
  const liveOffers = data.offers.filter(o => o.status === 'live').map(o => o.entry_id);
  assert.equal(new Set(liveOffers).size, liveOffers.length, what + ': one live offer per entry');
  const issued = data.offers.map(o => o.entry_id + '|' + o.issued_at);
  assert.equal(new Set(issued).size, issued.length, what + ': no offer issued twice');
  const notices = data.notices.map(n => n.kind + '|' + n.at + '|' + JSON.stringify(n.refs));
  assert.equal(new Set(notices).size, notices.length, what + ': no notice written twice');
}
const finals = {};
let checkpoint;

test.after(async () => {
  await Promise.allSettled(sessions.map(s => s.disconnect()));
  if (!keepState) fs.rmSync(stateDir, {recursive: true, force: true});
});

test('the original run: a lost answer is resolved before the checkpoint, which holds a live offer, pending swaps and a three-entry queue', async () => {
  const s = session('original', 'continuation-original');
  await s.restart(ORIGINAL);
  await s.runTo(CHECKPOINT_AT);
  assert.equal(s.results.get('p1'), 'unknown', 'the script does not know whether its enrollment was stored');
  checkpoint = await s.checkpoint();
  assert.deepEqual(before.map(key => s.results.get(key)), before.map(key => EXPECTED[key]), 'at the checkpoint every write has a known outcome');
  // The lost answer was asked for again with the same request ID and version, and answered as a duplicate; then the snapshot was taken.
  const mine = sent('original'), p1 = mine.filter(t => t.input === 'p1');
  assert.deepEqual(p1.map(t => [t.request_id, t.expected_version, Boolean(t.retry), Boolean(t.duplicate)]), [[p1[0].request_id, p1[0].expected_version, false, false], [p1[0].request_id, p1[0].expected_version, true, true]]);
  assert.ok(mine.indexOf(p1[1]) < mine.findIndex(t => t.kind === 'checkpoint'), 'resolved before capture');
  await assert.rejects(() => s.step(), /paused at a checkpoint/, 'no input is taken while the session is paused');

  // What the checkpoint holds.
  const data = checkpoint.data, self = data.student.id;
  assert.deepEqual([checkpoint.cursor, checkpoint.profile, checkpoint.clock], [CHECKPOINT_AT, 'sandbox', '2026-01-14T13:00:00-05:00']);
  assert.deepEqual(data.offers.filter(o => o.status === 'live').map(o => [o.id, o.entry_id, o.held_section_ids]), [['off-9', 'wl-5', ['sec-phys150-lab1']]], 'a live offer with its hold');
  assert.deepEqual(data.waitlist_entries.filter(e => e.occupant_ref === self && ['queued', 'offered'].includes(e.status)).map(e => [e.course_id, e.status, e.swap_from_enrollment_id]),
    [['crs-phys150', 'offered', 'enr-tomas-phys150'], ['crs-engl210', 'queued', 'enr-tomas-engl210']], 'two pending swaps');
  assert.deepEqual(data.waitlist_entries.filter(e => e.course_id === 'crs-phys150' && ['queued', 'offered'].includes(e.status)).map(e => e.occupant_ref), [self, 'synthetic-401', 'synthetic-402'], 'a three-entry queue in join order');
  // The enrollment whose answer was lost exists once, and was withdrawn.
  assert.deepEqual(data.enrollments.filter(e => e.course_id === 'crs-hist105').map(e => e.status), ['withdrawn']);
  assert.equal(data.receipts.filter(r => r.action === 'enrollment.enroll').length, 1);
  noDuplicates(data, 'checkpoint');

  // The original simply goes on.
  s.paused = false;
  await s.runTo();
  assert.deepEqual(after.map(key => s.results.get(key)), after.map(key => EXPECTED[key]));
  finals.original = (await s.snapshot()).data;
  noDuplicates(finals.original, 'original');
  // The refused acceptance kept the original enrollment; the expiry released the hold and the next entry took the seat.
  const d = finals.original;
  assert.deepEqual(d.offers.map(o => [o.entry_id, o.status]), [['wl-5', 'expired'], ['wl-synthetic-401-phys150', 'accepted']]);
  assert.deepEqual(d.enrollments.filter(e => e.occupant_ref === self && e.status === 'enrolled').map(e => e.section_ids),
    [['sec-engl210-lec1'], ['sec-phys150-lec1', 'sec-phys150-lab2'], ['sec-math221-lec2'], ['sec-hist105-lec1']]);
});

test('a fresh instance loads the checkpoint and runs only what was left; the outcome is the same', async () => {
  const s = session('fresh', 'continuation-fresh');
  await s.connect();
  const untouched = await s.infra.call('env.snapshot');
  const start = sent('fresh').length;
  await s.resume(checkpoint, {retryLoad: true});
  const loaded = await s.infra.call('env.snapshot');
  // Data, binding, policies, profile and clock are the checkpoint's; Core started a new epoch with no earlier results.
  assert.deepEqual([loaded.snapshot.data, loaded.snapshot.binding, loaded.snapshot.policies, loaded.snapshot.profile, loaded.snapshot.virtual_now],
    [checkpoint.data, checkpoint.binding, checkpoint.policies, checkpoint.profile, checkpoint.clock]);
  assert.deepEqual(loaded.version, {epoch: untouched.version.epoch + 1, revision: 0});
  // Core keeps nothing of what went before: the only receipt and the only audit rows are the load's own.
  assert.deepEqual(Object.keys(loaded.snapshot.receipts).map(key => key.split(':')[0]), ['seed'], 'results of earlier requests are not carried over');
  assert.ok(loaded.snapshot.audit.length > 0 && loaded.snapshot.audit.every(row => row.tool === 'env.load_seed'), 'the audit starts again with the load');
  assert.equal(s.cursor, checkpoint.cursor, 'the cursor is the checkpoint\'s');

  await s.runTo();
  assert.deepEqual(after.map(key => s.results.get(key)), after.map(key => EXPECTED[key]));
  finals.fresh = (await s.snapshot()).data;
  noDuplicates(finals.fresh, 'fresh');
  assert.deepEqual(business(finals.fresh), business(finals.original), 'business records');
  assert.deepEqual([queueOrder(finals.fresh), seats(finals.fresh)], [queueOrder(finals.original), seats(finals.original)], 'queue order and seats');
  // IDs made after the load do not collide with any ID the checkpoint carried.
  const carried = new Set(plugin.objects(checkpoint.data)), made = plugin.objects(finals.fresh).filter(id => !carried.has(id));
  assert.ok(made.length >= 6 && new Set(made).size === made.length, 'new records got new IDs');

  // The trace: the load used the target's version and a new request ID, and was not applied twice.
  const mine = sent('fresh', start), loads = mine.filter(t => t.kind === 'load');
  assert.deepEqual(loads.map(t => [t.status, t.expected_version, Boolean(t.retry), Boolean(t.duplicate)]), [['ready', untouched.version, false, false], ['ready', untouched.version, true, true]]);
  // The clients were closed and opened again before anything else was sent.
  const afterLoad = mine.slice(mine.indexOf(loads[1]) + 1), firstInput = afterLoad.findIndex(t => t.input);
  assert.deepEqual(afterLoad.slice(0, firstInput).map(t => t.kind + ' ' + (t.role || '')), ['client.close agent', 'client.close infra', 'client.initialize infra', 'client.initialize agent', 'resume infra']);
  assert.ok(afterLoad.slice(firstInput).every(t => t.generation === loads[0].generation + 1), 'everything after the load went through the new clients');
  // Only the inputs after the cursor were sent, each once, in order: nothing from before the checkpoint, no event already applied.
  const inputs = afterLoad.filter(t => t.input);
  assert.deepEqual(inputs.map(t => t.input), after);
  assert.ok(!inputs.some(t => before.includes(t.input)), 'the enrollment and its withdrawal were not sent again');
  const applied = sent('original').filter(t => t.kind === 'event' && before.includes(t.input)).map(t => t.event_id);
  assert.deepEqual([applied, inputs.filter(t => t.kind === 'event').map(t => t.event_id)], [['evt-cont-01'], ['evt-cont-02', 'evt-cont-03', 'evt-cont-04']]);
  // Each event was dated at or after the instance clock; the expiry is the deadline of the offer that was live at the checkpoint.
  assert.equal(checkpoint.data.offers.find(o => o.id === 'off-9').expires_at, INPUTS.find(i => i.key === 'r3').at);
  // New actions were checked against versions of the new epoch and carry request IDs of the new clients.
  for (const t of inputs.filter(t => t.kind === 'tool')) {
    assert.equal(t.expected_version.epoch, loaded.version.epoch, t.input + ' read the target version');
    assert.match(t.request_id, new RegExp('^cont-fresh-g' + (loads[0].generation + 1) + '-'), t.input + ' has a fresh request ID');
  }
  const earlier = new Set(sent('original').filter(t => t.request_id).map(t => t.request_id));
  assert.ok(!inputs.some(t => earlier.has(t.request_id)), 'no request ID of the original session was reused');

  // What continuation does not do: the result of a request made before the checkpoint is not restored. Sent again as it was, it is stale.
  const old = sent('original').find(t => t.input === 'p2');
  const replayed = await s.agent.call(APP + '.enrollment.withdraw', {id: own(checkpoint.data, 'crs-engl210').id, expected_version: old.expected_version, request_id: old.request_id});
  assert.ok(['stale_version', 'idempotency_conflict'].includes(replayed.status) && replayed.duplicate !== true, 'an old request is not answered from history: ' + replayed.status);
  assert.deepEqual((await s.snapshot()).data, finals.fresh);
});

test('reset returns to the checkpoint and its cursor; loading the original seed again replays the whole sequence', async () => {
  const s = sessions.find(x => x.label === 'fresh');
  await s.reset();
  const back = await s.snapshot();
  assert.deepEqual([back.data, back.virtual_now, s.cursor], [checkpoint.data, checkpoint.clock, checkpoint.cursor], 'reset restores the checkpoint, not the default seed');
  await s.runTo();
  assert.deepEqual(business((await s.snapshot()).data), business(finals.original), 'the remaining inputs give the same outcome again');

  await s.restart(ORIGINAL);
  assert.deepEqual([(await s.snapshot()).data, s.cursor], [ORIGINAL.data, 0]);
  await s.runTo();
  await s.settle();
  const replayed = (await s.snapshot()).data;
  noDuplicates(replayed, 'replayed');
  assert.deepEqual(business(replayed), business(finals.original), 'the whole sequence from the original seed ends where the original run ended');
});

test('the same instance can load its own checkpoint and continue', async () => {
  const s = session('same', 'continuation-same');
  await s.restart(ORIGINAL);
  await s.runTo(CHECKPOINT_AT);
  const own = await s.checkpoint();
  assert.deepEqual([business(own.data), own.cursor, own.clock], [business(checkpoint.data), checkpoint.cursor, checkpoint.clock], 'the same inputs reach the same checkpoint');
  const start = sent('same').length, epoch = own.taken_at_version.epoch;
  await s.resume(own);
  assert.deepEqual((await s.infra.call('env.snapshot')).version, {epoch: epoch + 1, revision: 0}, 'a new epoch on the same instance');
  await s.runTo();
  finals.same = (await s.snapshot()).data;
  noDuplicates(finals.same, 'same');
  assert.deepEqual(business(finals.same), business(finals.original));
  assert.deepEqual([queueOrder(finals.same), seats(finals.same)], [queueOrder(finals.original), seats(finals.original)]);
  const inputs = sent('same', start).filter(t => t.input);
  assert.deepEqual(inputs.map(t => t.input), after, 'only the unprocessed inputs were sent after the load');
  assert.ok(inputs.filter(t => t.kind === 'tool').every(t => t.expected_version.epoch === epoch + 1), 'against versions of the new epoch');
});

test('a checkpoint is not resumed on an instance that runs another profile', async () => {
  const s = session('readonly', 'continuation-readonly', 'scenario');
  await s.connect();
  await assert.rejects(() => s.resume(checkpoint), /must already run the checkpoint's profile/);
  // Loading the data by hand shows why: the seed arrives, the profile stays, and the student's writes are refused.
  const target = await s.snapshot();
  const loaded = await s.infra.call('env.load_seed', {data: checkpoint.data, binding: checkpoint.binding, policies: checkpoint.policies, virtual_now: checkpoint.clock, expected_version: target.version, request_id: 'cont-readonly-by-hand'});
  assert.equal(loaded.status, 'ready');
  assert.equal((await s.snapshot()).profile, 'scenario', 'loading a seed does not select a profile');
  const version = (await s.agent.call(APP + '.catalog.search', {})).version;
  assert.equal((await s.agent.call(APP + '.enrollment.enroll', {section_ids: HIST, expected_version: version, request_id: 'cont-readonly-enroll'})).status, 'permission_denied');
});

test('the call trace is recorded', () => {
  // Versions and request IDs in the trace are deterministic, so the committed trace can be compared with this run.
  const record = {schema: 'ucr.continuation-trace.v1', app: APP, seed: 'fixtures/scenarios/' + scenario.file, checkpoint_after_input: before.at(-1), inputs_before: before, inputs_after: after,
    expected_outcomes: EXPECTED, trace};
  const file = path.join(pkg, 'evidence/continuation/trace.json'), text = JSON.stringify(record, null, 2) + '\n';
  if (process.env.UCR_WRITE_EVIDENCE) { fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, text); }
  assert.equal(fs.readFileSync(file, 'utf8'), text, 'evidence/continuation/trace.json no longer matches; rerun with UCR_WRITE_EVIDENCE=1');
});
