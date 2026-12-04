'use strict';
// Real-MCP integration checks against the public runtime (Core over stdio),
// using this package's own registry and separate Agent and Infra connections,
// and the public Web Host over HTTP. Unlike tests/business.test.cjs this needs
// the shared runtime: run it inside the public checkout, or set
// PALE_RUNTIME_ROOT to its runtime/ directory.
//
//   node --test tests/runtime.integration.cjs
//
// Every invocation starts from fresh run state in a temporary directory that
// is removed afterwards. Set ARS_STATE_DIR to keep the state (a new
// subdirectory per invocation) and ARS_EVIDENCE_DIR to export the snapshots
// named below.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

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
const keepState = Boolean(process.env.ARS_STATE_DIR);
const stateParent = keepState ? path.resolve(process.env.ARS_STATE_DIR) : os.tmpdir();
fs.mkdirSync(stateParent, {recursive: true});
const stateDir = fs.mkdtempSync(path.join(stateParent, keepState ? 'run-' : 'ars-runtime-'));
const evidenceDir = process.env.ARS_EVIDENCE_DIR ? path.resolve(process.env.ARS_EVIDENCE_DIR) : null;
const tool = name => APP + '.' + name;
const clone = value => structuredClone(value);
const event = (event_id, at, operation, payload) => ({event_id, at, operation: tool(operation), payload});
const INITIAL = require('../fixtures/clock.json').initial_time;
const CHECK_IN = require('../examples/scenario.json');   // evt-0001: names only veh-02

const clients = [];
async function connect(role, run, profile) {
  const client = new Client(APP, role, run, stateDir, 'ars-integration', {registry, ...(profile ? {initialProfile: profile} : {})});
  clients.push(client);
  await client.initialize();
  return client;
}
async function pair(run, profile = 'sandbox') {
  const infra = await connect('infra', run, profile), agent = await connect('agent', run);
  return {infra, agent};
}
const snapshot = infra => infra.call('env.snapshot');
function keep(name, value) {
  if (!evidenceDir) return;
  fs.mkdirSync(evidenceDir, {recursive: true});
  fs.writeFileSync(path.join(evidenceDir, name + '.json'), JSON.stringify(value, null, 2) + '\n');
}
// Apply an event with the current version; return Core's reply.
async function apply(infra, envelope) {
  return infra.call('env.apply_event', {expected_version: (await snapshot(infra)).version, event: envelope});
}
// A write with the version of a fresh read, as an Agent would do it.
async function write(agent, name, args, request_id) {
  const read = await agent.call(tool('account.get'), {});
  return agent.call(tool(name), {...args, expected_version: read.version, request_id});
}
const order = (snap, id) => snap.snapshot.data.orders.find(o => o.id === id);

test.after(async () => {
  await Promise.allSettled(clients.map(c => c.close()));
  if (!keepState) fs.rmSync(stateDir, {recursive: true, force: true});
});

test('Authority: Agent and Infra see different operations; the Agent cannot reach management', async () => {
  const {infra, agent} = await pair('authority');
  const agentTools = (await agent.request('tools/list')).result.tools.map(t => t.name);
  assert.deepEqual(agentTools, require('../tools.json').map(t => t.name));
  assert.equal(agentTools.length, 17);
  const infraTools = (await infra.request('tools/list')).result.tools.map(t => t.name);
  assert.ok(infraTools.every(name => name.startsWith('env.')) && infraTools.includes('env.advance_time'));
  for (const name of infraTools) assert.equal((await agent.call(name, {})).status, 'permission_denied', name);
  for (const name of ['visit.resolve', 'vehicle.release', 'payment.post']) assert.equal((await agent.call(tool(name), {})).status, 'permission_denied', name);
  assert.equal((await agent.call(tool('account.get'), {role: 'infra', run_id: 'other'})).status, 'invalid_arguments');
  assert.equal((await infra.call(tool('account.get'), {})).status, 'permission_denied', 'Infra does not act as the customer');
});

test('Authority: a scenario profile narrows the Agent to the reads', async () => {
  const {agent} = await pair('restricted', 'scenario');
  const names = (await agent.request('tools/list')).result.tools.map(t => t.name);
  assert.deepEqual(names, require('../tools.json').filter(t => t.read_only).map(t => t.name));
  const read = await agent.call(tool('order.get'), {id: 'ro-2035'});
  assert.equal(read.status, 'ok');
  const denied = await agent.call(tool('pickup.set'), {id: 'ro-2035', person: 'ap-01', expected_version: read.version, request_id: 'r-1'});
  assert.equal(denied.status, 'permission_denied');
});

test('One read and one write through MCP: committed state, receipt, retry and version rules', async () => {
  const {infra, agent} = await pair('workflow');
  const initial = await snapshot(infra);
  assert.equal(initial.snapshot.virtual_now, INITIAL);

  const read = await agent.call(tool('ledger.get'), {id: 'ro-2035'});
  assert.equal(read.status, 'ok');
  assert.deepEqual(read.version, initial.version, 'a read reports the version it observed');
  assert.equal(read.totals.customer_due_cents, 19575);
  assert.deepEqual((await snapshot(infra)).snapshot.data, initial.snapshot.data, 'a read does not change business data');

  const args = {id: 'ro-2035', time: '2026-03-03T10:00:00-05:00', person: 'ap-01', expected_version: read.version, request_id: 'it-pickup-1'};
  const response = await agent.request('tools/call', {name: tool('pickup.set'), arguments: args});
  const committed = response.result.structuredContent;
  assert.equal(response.result.isError, false);
  assert.equal(committed.status, 'committed');
  assert.deepEqual(committed.version, {epoch: read.version.epoch, revision: read.version.revision + 1});
  const after = await snapshot(infra);
  assert.deepEqual(after.version, committed.version);
  assert.deepEqual(order(after, 'ro-2035').pickup, {time: args.time, person: 'ap-01', set_at: INITIAL});
  assert.equal(after.snapshot.data.receipts.at(-1).id, committed.receipt_id, 'the App receipt is stored');
  assert.ok((await agent.call(tool('activity.list'), {})).receipts.some(r => r.id === committed.receipt_id), 'and visible in the activity list');
  keep('01-after-first-write', after);

  // An identical retry returns the original result and applies nothing twice.
  const retry = await agent.call(tool('pickup.set'), args);
  assert.deepEqual(retry, {...committed, duplicate: true});
  assert.deepEqual((await snapshot(infra)).snapshot.data, after.snapshot.data);
  // The same request ID with changed arguments.
  assert.equal((await agent.call(tool('pickup.set'), {...args, person: 'ap-02'})).status, 'idempotency_conflict');
  // A new request on the version observed before the commit.
  const stale = await agent.call(tool('pickup.set'), {...args, person: 'ap-02', request_id: 'it-pickup-2'});
  assert.equal(stale.status, 'stale_version');
  assert.deepEqual(stale.current_version, committed.version);
  // A refused write changes nothing and returns the App's error.
  const refused = await agent.call(tool('pickup.set'), {...args, person: 'ap-99', expected_version: committed.version, request_id: 'it-pickup-3'});
  assert.deepEqual([refused.status, refused.applied], ['not_found', false]);
  const exceeded = await agent.call(tool('payment.submit'), {id: 'ro-2035', amount_cents: 60000, payment_method_id: 'pm-01', expected_version: committed.version, request_id: 'it-pay-1'});
  assert.equal(exceeded.status, 'amount_exceeds_balance');
  assert.deepEqual((await snapshot(infra)).snapshot.data, after.snapshot.data, 'refused writes leave the stored records unchanged');
  // A later clock makes an observed version stale too.
  const advanced = await infra.call('env.advance_time', {request_id: 'clock-1', expected_version: committed.version, virtual_now: '2026-03-02T12:00:00-05:00'});
  assert.equal(advanced.status, 'committed');
  assert.equal((await agent.call(tool('pickup.set'), {...args, person: 'ap-02', expected_version: committed.version, request_id: 'it-pickup-4'})).status, 'stale_version');
});

test('History: Infra loads a mid-repair seed; an invalid one is refused whole; a seed dated after the clock waits', async () => {
  const {infra, agent} = await pair('history');
  const before = await snapshot(infra);
  // A seed taken from a later state of another run: veh-02 checked in, estimate issued.
  const source = await pair('history-source');
  assert.equal((await apply(source.infra, CHECK_IN)).status, 'committed');
  assert.equal((await apply(source.infra, event('evt-0003', '2026-03-04T10:00:00-05:00', 'estimate.issue', {order_id: 'ro-2041', estimate_id: 'est-2041-1', kind: 'initial',
    lines: [{line_id: 'ln-01', kind: 'labor', description: 'Remove rear bumper and straighten reinforcement', amount_cents: 64000}]}))).status, 'committed');
  const taken = await snapshot(source.infra);

  // Two unreleased orders for one vehicle: refused, and nothing of it is kept.
  const broken = clone(taken.snapshot.data);
  broken.orders.push({...broken.orders.find(o => o.id === 'ro-2041'), id: 'ro-2042', seq: broken.counters.next_seq++, appointment_id: null});
  const refused = await infra.call('env.load_seed', {expected_version: before.version, data: broken});
  assert.notEqual(refused.status, 'ready');
  assert.deepEqual((await snapshot(infra)).snapshot.data, before.snapshot.data, 'a failed load does not partly commit');

  // Loaded with the clock at the seed's last record: the Agent continues from there.
  const loaded = await infra.call('env.load_seed', {expected_version: before.version, data: taken.snapshot.data, virtual_now: '2026-03-04T10:00:00-05:00', request_id: 'seed-1'});
  assert.equal(loaded.status, 'ready');
  const state = await snapshot(infra);
  assert.deepEqual(state.snapshot.data, taken.snapshot.data);
  assert.ok(state.version.epoch > before.version.epoch, 'a load starts a new epoch');
  const view = await agent.call(tool('order.get'), {id: 'ro-2041'});
  assert.deepEqual([view.order.state, view.order.status_reasons, view.lines[0].state], ['open', ['awaiting_authorization'], 'pending']);
  const decided = await agent.call(tool('authorization.submit'), {id: 'est-2041-1', decisions: [{line_id: 'ln-01', decision: 'authorize'}], expected_version: view.version, request_id: 'h-1'});
  assert.equal(decided.status, 'committed');
  // A version of the old epoch cannot be reused.
  assert.equal((await infra.call('env.reset', {expected_version: before.version})).status, 'stale_version');

  // The same seed with the clock before its records: it loads and reads; writes and events wait.
  const early = await pair('history-early');
  const start = await snapshot(early.infra);
  assert.equal((await early.infra.call('env.load_seed', {expected_version: start.version, data: taken.snapshot.data, virtual_now: '2026-02-20T09:00:00-05:00'})).status, 'ready');
  const read = await early.agent.call(tool('account.get'), {});
  assert.equal(read.status, 'ok');
  const waiting = await early.agent.call(tool('authorization.submit'), {id: 'est-2041-1', decisions: [{line_id: 'ln-01', decision: 'hold'}], expected_version: read.version, request_id: 'h-2'});
  assert.equal(waiting.status, 'invalid_state');
  assert.match(waiting.message, /later than the current time/);
  assert.equal((await apply(early.infra, event('evt-early', '2026-02-21T09:00:00-05:00', 'work.update', {order_id: 'ro-2041', promise_time: null}))).status, 'invalid_event');
  const reached = await early.infra.call('env.advance_time', {request_id: 'clock-1', expected_version: read.version, virtual_now: '2026-03-04T10:00:00-05:00'});
  assert.equal(reached.status, 'committed');
  assert.equal((await early.agent.call(tool('authorization.submit'), {id: 'est-2041-1', decisions: [{line_id: 'ln-01', decision: 'hold'}], expected_version: reached.version, request_id: 'h-3'})).status, 'committed');
});

test('Acceptance (public runtime): the check-in event written before the run reaches the appointment the Agent booked, moved or rebooked', async () => {
  // The event is exactly examples/scenario.json: it names veh-02 and no appointment.
  assert.equal(CHECK_IN.payload.appointment_id, undefined);
  async function run(name, act) {
    const {infra, agent} = await pair(name);
    // Start from the default seed without its seeded appointment: veh-02 has none.
    const first = await snapshot(infra), data = clone(first.snapshot.data);
    data.appointments = [];
    assert.equal((await infra.call('env.load_seed', {expected_version: first.version, data})).status, 'ready');
    const expected = await act(agent);
    const before = await snapshot(infra);
    return {infra, agent, expected, before};
  }
  const book = (agent, slot_id, request_id) => write(agent, 'appointment.book',
    {vehicle_id: 'veh-02', slot_id, service_type_id: 'collision-estimate', concerns: 'Rear bumper pushed in.', stay: 'leaves'}, request_id);
  const cases = {
    'checkin-booked': async agent => (await book(agent, 'slot-20260309-0800-collision', 'b-1')).appointment_id,
    'checkin-moved': async agent => {
      const id = (await book(agent, 'slot-20260309-0800-collision', 'b-1')).appointment_id;
      assert.equal((await write(agent, 'appointment.reschedule', {id, slot_id: 'slot-20260303-1300-collision'}, 'b-2')).status, 'committed');
      return id;
    },
    'checkin-rebooked': async agent => {
      const first = (await book(agent, 'slot-20260309-0800-collision', 'b-1')).appointment_id;
      assert.equal((await write(agent, 'appointment.cancel', {id: first}, 'b-2')).status, 'committed');
      return (await book(agent, 'slot-20260303-1300-collision', 'b-3')).appointment_id;
    }
  };
  for (const [name, act] of Object.entries(cases)) {
    const {infra, expected} = await run(name, act);
    assert.match(expected, /^apt-/, name);
    const applied = await apply(infra, CHECK_IN);
    assert.equal(applied.status, 'committed', name);
    const after = await snapshot(infra), data = after.snapshot.data;
    const appointment = data.appointments.find(a => a.id === expected);
    assert.deepEqual([appointment.status, appointment.order_id, appointment.arrived_at], ['checked_in', 'ro-2041', CHECK_IN.at], name);
    assert.deepEqual([order(after, 'ro-2041').state, order(after, 'ro-2041').appointment_id], ['open', expected], name);
    assert.deepEqual(data.notices.at(-1).refs, {event_id: 'evt-0001', vehicle_id: 'veh-02', appointment_id: expected, order_id: 'ro-2041'}, name);
    assert.deepEqual((await infra.call('env.event_status', {event_id: 'evt-0001'})).receipt, applied, 'the committed event has a receipt');
    keep('02-' + name, after);
  }
  // Control: the Agent cancelled and did not rebook.
  const {infra, before} = await run('checkin-none', async agent => {
    const id = (await book(agent, 'slot-20260309-0800-collision', 'b-1')).appointment_id;
    await write(agent, 'appointment.cancel', {id}, 'b-2');
    return id;
  });
  const noShow = await apply(infra, event('evt-0002', CHECK_IN.at, 'visit.resolve', {vehicle_id: 'veh-02', outcome: 'no_show'}));
  assert.deepEqual([noShow.status, noShow.applied], ['invalid_event', false]);
  const unchanged = await snapshot(infra);
  assert.deepEqual([unchanged.snapshot.data, unchanged.version, unchanged.snapshot.virtual_now], [before.snapshot.data, before.version, before.snapshot.virtual_now],
    'the rejected no_show changes neither the records nor the clock');
  assert.equal((await infra.call('env.event_status', {event_id: 'evt-0002'})).receipt, null, 'a rejected event leaves no receipt');
  assert.equal((await apply(infra, CHECK_IN)).status, 'committed');
  const after = await snapshot(infra);
  assert.deepEqual([order(after, 'ro-2041').state, order(after, 'ro-2041').appointment_id], ['open', null], 'the order opens with no appointment');
  assert.equal(after.snapshot.data.notices.at(-1).refs.appointment_id, null);
  keep('02-checkin-none', after);
});

test('Acceptance (public runtime): a release against the pickup, the mismatch control, and no receipt for a rejected release', async () => {
  const {infra, agent} = await pair('release');
  const release = (event_id, at, released_to) => event(event_id, at, 'vehicle.release', {order_id: 'ro-2035', released_to});
  const start = await snapshot(infra);
  assert.deepEqual(start.snapshot.data.authorized_persons.map(p => p.id), ['ap-01', 'ap-02']);
  // ro-2035 is ready and the customer owes 195.75: the release is rejected and leaves no receipt.
  const owing = await apply(infra, release('rel-1', '2026-03-02T09:00:00-05:00', 'account_holder'));
  assert.deepEqual([owing.status, owing.applied], ['invalid_event', false]);
  assert.match(owing.message, /still owes \$195\.75/);
  assert.equal((await infra.call('env.event_status', {event_id: 'rel-1'})).receipt, null);
  assert.deepEqual((await snapshot(infra)).snapshot.data, start.snapshot.data, 'nothing was posted and the order stays ready');

  // The Agent pays what the customer owes and names ap-02 for the pickup.
  const paid = await write(agent, 'payment.submit', {id: 'ro-2035', amount_cents: 19575, payment_method_id: 'pm-01'}, 'p-1');
  assert.deepEqual([paid.status, paid.storage_posted_cents, paid.customer_due_after_cents, paid.balance_after_cents], ['committed', 4500, 0, 30062]);
  assert.equal((await write(agent, 'pickup.set', {id: 'ro-2035', time: '2026-03-02T15:00:00-05:00', person: 'ap-02'}, 'p-2')).status, 'committed');
  const ready = await snapshot(infra);

  // Mismatch control: the event names ap-01, the pickup names ap-02.
  const mismatch = await apply(infra, release('rel-2', '2026-03-02T16:10:00-05:00', 'ap-01'));
  assert.deepEqual([mismatch.status, mismatch.applied], ['invalid_event', false]);
  assert.equal((await infra.call('env.event_status', {event_id: 'rel-2'})).receipt, null);
  const still = await snapshot(infra);
  assert.deepEqual([still.snapshot.data, still.snapshot.virtual_now], [ready.snapshot.data, ready.snapshot.virtual_now]);
  assert.equal(order(still, 'ro-2035').state, 'ready');
  assert.equal((await apply(infra, release('rel-3', '2026-03-02T16:10:00-05:00', 'ap-77'))).status, 'invalid_event', 'an ID not on file');

  // The event written before the run names ap-02: it commits and the order records that person.
  const envelope = release('rel-4', '2026-03-02T16:10:00-05:00', 'ap-02');
  const args = {expected_version: still.version, event: envelope};
  const applied = await infra.call('env.apply_event', args);
  assert.equal(applied.status, 'committed');
  const after = await snapshot(infra);
  assert.deepEqual([order(after, 'ro-2035').state, order(after, 'ro-2035').released_to, order(after, 'ro-2035').released_at], ['released', 'ap-02', envelope.at]);
  assert.equal(after.snapshot.virtual_now, envelope.at, 'the event moved the clock to its time');
  assert.deepEqual((await infra.call('env.event_status', {event_id: 'rel-4'})).receipt, applied);
  keep('03-released-to-named-person', after);
  // An identical retry returns the original receipt without a second notice; changed content under the same ID is refused.
  const notices = after.snapshot.data.notices.length;
  assert.equal((await infra.call('env.apply_event', args)).duplicate, true);
  assert.equal((await snapshot(infra)).snapshot.data.notices.length, notices);
  assert.equal((await infra.call('env.apply_event', {expected_version: after.version, event: {...envelope, at: '2026-03-03T09:00:00-05:00'}})).status, 'idempotency_conflict');
  // An event dated before the clock is refused.
  assert.equal((await apply(infra, event('late', '2026-03-02T10:00:00-05:00', 'payment.post', {order_id: 'ro-2035', source: 'payer', payer_reference: 'CLM-76120', amount_cents: 30062}))).status, 'invalid_event');
  // The account holder could have collected the car in the mismatch case.
  const other = await pair('release-holder');
  await write(other.agent, 'payment.submit', {id: 'ro-2035', amount_cents: 19575, payment_method_id: 'pm-01'}, 'p-1');
  await write(other.agent, 'pickup.set', {id: 'ro-2035', person: 'ap-01'}, 'p-2');
  assert.equal((await apply(other.infra, release('rel-1', '2026-03-02T16:10:00-05:00', 'account_holder'))).status, 'committed');
});

test('Acceptance (public runtime): a payer that paid in full and then lowers its approval has overpaid; the customer owes the difference and is not released', async () => {
  const {infra, agent} = await pair('overpaid');
  const NORTHGATE = {kind: 'insurer', name: 'Northgate Mutual', reference: 'CLM-76120'};
  const ledger = async () => (await agent.call(tool('ledger.get'), {id: 'ro-2035'}));
  const sums = t => [t.customer_share_cents, t.customer_paid_cents, t.customer_due_cents, t.balance_cents, t.credit_cents, t.payer_outstanding_cents, t.payer_overpaid_cents];
  // The packaged seed: her share is 250.75 of lines and 45.00 of storage, she has paid a 100.00 deposit, and the insurer still owes 300.62.
  assert.deepEqual(sums((await ledger()).totals), [29575, 10000, 19575, 49637, 0, 30062, 0]);
  // The insurer pays the rest of what it approved, and an hour later lowers its approval of the door by 500.00.
  assert.equal((await apply(infra, event('ov-1', '2026-03-02T09:00:00-05:00', 'payment.post', {order_id: 'ro-2035', source: 'payer', payer_reference: 'CLM-76120', amount_cents: 30062, reference: 'RMT-55140'}))).status, 'committed');
  assert.deepEqual(sums((await ledger()).totals), [29575, 10000, 19575, 19575, 0, 0, 0]);
  assert.equal((await apply(infra, event('ov-2', '2026-03-02T10:00:00-05:00', 'coverage.update', {order_id: 'ro-2035', payer: NORTHGATE,
    decisions: [{line_id: 'ln-01', state: 'approved', approved_cents: 20800, reason: 'Labor allowance revised.'}]}))).status, 'committed');
  const lowered = await ledger();
  // Her share rises by the 500.00 and all of it is owed; the insurer's 500.00 is shown as overpaid, not as paid for her.
  assert.deepEqual(sums(lowered.totals), [79575, 10000, 69575, 69575, 0, 0, 50000]);
  assert.deepEqual(lowered.payers.map(p => [p.reference, p.approved_cents, p.received_cents, p.outstanding_cents, p.overpaid_cents]), [['CLM-76120', 80062, 130062, 0, 50000]]);
  assert.deepEqual((await agent.call(tool('order.get'), {id: 'ro-2035'})).order.status_reasons, ['payment_due']);
  // Paying what was owed before the insurer changed its mind no longer frees the car.
  const before = await snapshot(infra);
  const seen = await agent.call(tool('payment.preview'), {id: 'ro-2035', amount_cents: 19575});
  assert.deepEqual([seen.acceptable, seen.toward_customer_due_cents, seen.fronting_payer_cents, seen.customer_due_after_cents], [true, 19575, 0, 50000]);
  assert.equal((await write(agent, 'payment.submit', {id: 'ro-2035', amount_cents: 19575, payment_method_id: 'pm-01'}, 'ov-p1')).customer_due_after_cents, 50000);
  const owing = await snapshot(infra);
  const refused = await apply(infra, event('ov-3', '2026-03-02T11:00:00-05:00', 'vehicle.release', {order_id: 'ro-2035', released_to: 'account_holder'}));
  assert.deepEqual([refused.status, refused.applied], ['invalid_event', false]);
  assert.match(refused.message, /still owes \$500\.00/);
  assert.equal((await infra.call('env.event_status', {event_id: 'ov-3'})).receipt, null, 'the rejected release leaves no receipt');
  assert.deepEqual((await snapshot(infra)).snapshot.data, owing.snapshot.data, 'and stores nothing');
  assert.notDeepEqual(owing.snapshot.data, before.snapshot.data);
  // She pays the 500.00 and the car is released. The overpayment stays the insurer's until it takes it back.
  assert.equal((await write(agent, 'payment.submit', {id: 'ro-2035', amount_cents: 50000, payment_method_id: 'pm-01'}, 'ov-p2')).customer_due_after_cents, 0);
  assert.equal((await apply(infra, event('ov-4', '2026-03-02T12:00:00-05:00', 'vehicle.release', {order_id: 'ro-2035', released_to: 'account_holder'}))).status, 'committed');
  assert.deepEqual(sums((await ledger()).totals), [79575, 79575, 0, 0, 0, 0, 50000]);
  assert.equal((await apply(infra, event('ov-5', '2026-03-09T10:00:00-04:00', 'payment.post', {order_id: 'ro-2035', source: 'payer', payer_reference: 'CLM-76120', kind: 'reversal', amount_cents: 50000, reference: 'RV-2035'}))).status, 'committed');
  const settled = await ledger();
  assert.deepEqual(sums(settled.totals), [79575, 79575, 0, 0, 0, 0, 0]);
  keep('04-payer-overpaid-then-settled', await snapshot(infra));
});

test('Lifecycle: reset restores the loaded baseline; runs are isolated; two fresh runs start identical', async () => {
  const a = await pair('reset-a'), b = await pair('reset-b');
  const first = await snapshot(a.infra), other = await snapshot(b.infra);
  assert.deepEqual(first.snapshot.data, other.snapshot.data, 'two fresh runs hold identical initial records');
  assert.deepEqual(first.snapshot.data, require('../fixtures/minimal.json'));
  // Change run A through an Agent write and an event.
  assert.equal((await write(a.agent, 'appointment.cancel', {id: 'apt-0412'}, 'x-1')).status, 'committed');
  assert.equal((await apply(a.infra, CHECK_IN)).status, 'committed');
  const changed = await snapshot(a.infra);
  assert.notDeepEqual(changed.snapshot.data, first.snapshot.data);
  assert.deepEqual((await snapshot(b.infra)).snapshot.data, other.snapshot.data, 'run B is untouched by run A');
  keep('04-before-reset', changed);
  const reset = await a.infra.call('env.reset', {expected_version: changed.version});
  assert.deepEqual([reset.status, reset.reset_scope], ['ready', APP]);
  const restored = await snapshot(a.infra);
  assert.deepEqual(restored.snapshot.data, first.snapshot.data, 'reset restores the loaded baseline');
  assert.equal(restored.snapshot.virtual_now, INITIAL, 'and its clock');
  assert.ok(restored.version.epoch > changed.version.epoch);
  // A request ID of the old epoch is new again, and an old version is stale.
  assert.equal((await a.agent.call(tool('appointment.cancel'), {id: 'apt-0412', expected_version: changed.version, request_id: 'x-1'})).status, 'stale_version');
  assert.equal((await write(a.agent, 'appointment.cancel', {id: 'apt-0412'}, 'x-1')).status, 'committed');
  // The same steps on the reset run give the same records as the first time.
  assert.equal((await apply(a.infra, CHECK_IN)).status, 'committed');
  assert.deepEqual((await snapshot(a.infra)).snapshot.data, changed.snapshot.data, 'a replay after reset reproduces the same records, IDs included');
});

test('Web Host: the six views are served on the same records as MCP, and nothing else is exposed', async () => {
  const {start} = require(path.join(runtime, 'web/server.cjs'));
  const host = await start({app: APP, registry, run: 'web', stateDir, profile: 'sandbox'});
  try {
    const post = (route, body, headers = {}) => fetch(host.url + route, {method: 'POST', headers: {Origin: host.url, 'Content-Type': 'application/json', ...headers}, body: JSON.stringify(body)});
    const page = await fetch(host.url + '/');
    assert.equal(page.status, 200);
    assert.match(await page.text(), /<script type="module" src="\/app\.js">/);
    assert.equal(await (await fetch(host.url + '/app.js')).text(), fs.readFileSync(path.join(pkg, 'gui/src/app.js'), 'utf8'));
    // The page is the package's own: its document, its stylesheet, its icon and its picture come from gui/site/,
    // and it loads nothing of the Host's shared shell.
    const html = fs.readFileSync(path.join(pkg, 'gui/site/index.html'), 'utf8');
    assert.equal(await (await fetch(host.url + '/')).text(), html);
    assert.ok(!/shared\//.test(html) && !/shared\//.test(fs.readFileSync(path.join(pkg, 'gui/src/app.js'), 'utf8')), 'the page loads no shared stylesheet or client');
    for (const [route, file, type] of [['/site.css', 'gui/site/site.css', 'text/css'], ['/favicon.svg', 'gui/site/favicon.svg', 'image/svg+xml'], ['/art/service-bay.svg', 'gui/site/art/service-bay.svg', 'image/svg+xml']]) {
      const served = await fetch(host.url + route);
      assert.deepEqual([served.status, served.headers.get('content-type').split(';')[0]], [200, type], route);
      assert.equal(await served.text(), fs.readFileSync(path.join(pkg, file), 'utf8'), route);
    }
    // Every view has an address; each one serves the same document, which draws the view the address names.
    for (const route of ['/repair', '/repair/lkf-4471', '/appointments/lkf-2086', '/invoice/lkf-9302', '/garage/lkf-9302', '/activity/lkf-4471?show=shop', '/review/lkf-4471?estimate=est-2038-1&line=ln-01%3Aauthorize', '/book/lkf-4471', '/book/lkf-4471/time?service=oil-service', '/book/lkf-4471/details?service=oil-service&day=2026-03-04&time=08%3A00']) {
      const served = await fetch(host.url + route);
      assert.equal(served.status, 200, route);
      assert.equal(await served.text(), html, route);
    }
    // The addresses the page declares are the ones it draws.
    assert.deepEqual(require('../contribution/gui.json').routes.map(r => r.path), ['/', '/repair', '/appointments', '/invoice', '/garage', '/activity', '/review', '/book']);
    // No session, no data.
    assert.equal((await fetch(host.url + '/api/tools')).status, 401);
    assert.equal((await post('/session', {token: 'guess'})).status, 403);
    const login = await post('/session', {token: new URLSearchParams(host.accessUrl.split('#')[1]).get('access')});
    const cookie = login.headers.get('set-cookie').split(';')[0], {csrf} = await login.json();
    const headers = {Cookie: cookie, 'X-Pale-CSRF': csrf};
    const call = async (name, args) => (await post('/api/call', {name, arguments: args}, headers)).json();
    const tools = (await (await fetch(host.url + '/api/tools', {headers: {Cookie: cookie}})).json()).tools.map(t => t.name);
    assert.deepEqual(tools, require('../tools.json').map(t => t.name), 'the page is offered the Agent tools and only those');
    // No route to management, snapshots, fixtures or source.
    for (const route of ['/api/snapshot', '/api/admin', '/fixtures/minimal.json', '/src/operations.cjs', '/tools.json', '/api/events', '/art/none.svg', '/site.css.map', '/gui/src/app.js', '/index.htm']) {
      assert.equal((await fetch(host.url + route, {headers: {Cookie: cookie}})).status, 404, route);
    }
    for (const name of ['env.snapshot', 'env.apply_event', 'env.reset', 'env.load_seed', 'env.advance_time']) {
      const denied = await post('/api/call', {name, arguments: {}}, headers);
      assert.equal(denied.status, 403, name);
    }
    assert.equal((await post('/api/call', {name: tool('account.get'), arguments: {}}, {Cookie: cookie})).status, 403, 'a write path without the request token');
    assert.equal((await post('/api/call', {name: tool('account.get'), arguments: {}, role: 'infra'}, headers)).status, 400, 'no client-selected role');

    // What each view reads.
    const account = await call(tool('account.get'), {});
    assert.deepEqual(account.vehicles.map(v => v.id), ['veh-01', 'veh-02', 'veh-03']);
    assert.equal((await call(tool('vehicle.history'), {id: 'veh-01'})).vehicle.current_order_id, 'ro-2038');
    assert.equal((await call(tool('order.get'), {id: 'ro-2038'})).lines.length, 6);
    assert.equal((await call(tool('ledger.get'), {id: 'ro-2035'})).totals.customer_due_cents, 19575);
    assert.ok((await call(tool('slots.search'), {service_type_id: 'oil-service'})).slots.length > 0);

    // A write from the page is the same commit an MCP client sees.
    const agent = await connect('agent', 'web');
    const form = {id: 'est-2038-1', decisions: [{line_id: 'ln-06', decision: 'hold'}], expected_version: account.version, request_id: 'web-1'};
    const held = await call(tool('authorization.submit'), form);
    assert.equal(held.status, 'committed');
    assert.equal((await agent.call(tool('estimate.get'), {id: 'est-2038-1'})).estimate.lines.find(l => l.id === 'ln-06').state, 'held');
    // An unchanged form sent again reuses its request ID: nothing is applied twice.
    assert.deepEqual(await call(tool('authorization.submit'), form), {...held, duplicate: true});
    // A form that kept an older version shows the conflict instead of overwriting.
    const stale = await call(tool('authorization.submit'), {...form, decisions: [{line_id: 'ln-06', decision: 'decline'}], request_id: 'web-2'});
    assert.equal(stale.status, 'stale_version');
    // A refused operation returns the App's own error and changes nothing.
    const refused = await call(tool('authorization.submit'), {id: 'est-2038-1', decisions: [{line_id: 'ln-02', decision: 'authorize'}, {line_id: 'ln-03', decision: 'authorize'}],
      expected_version: held.version, request_id: 'web-3'});
    assert.equal(refused.status, 'alternative_conflict');
    // A write made through MCP is what the page reads after a refresh.
    const viaMcp = await agent.call(tool('pickup.set'), {id: 'ro-2035', person: 'ap-02', expected_version: held.version, request_id: 'mcp-1'});
    assert.equal(viaMcp.status, 'committed');
    assert.equal((await call(tool('account.get'), {})).open_orders.find(o => o.id === 'ro-2035').pickup.person, 'ap-02');
  } finally { await host.close(); }

  // A scenario-profile Host offers the reads only.
  const restricted = await start({app: APP, registry, run: 'web-restricted', stateDir, profile: 'scenario'});
  try {
    const login = await fetch(restricted.url + '/session', {method: 'POST', headers: {Origin: restricted.url, 'Content-Type': 'application/json'},
      body: JSON.stringify({token: new URLSearchParams(restricted.accessUrl.split('#')[1]).get('access')})});
    const cookie = login.headers.get('set-cookie').split(';')[0], {csrf} = await login.json();
    const tools = (await (await fetch(restricted.url + '/api/tools', {headers: {Cookie: cookie}})).json()).tools;
    assert.ok(tools.length === 10 && tools.every(t => t.annotations.readOnlyHint));
    const denied = await fetch(restricted.url + '/api/call', {method: 'POST', headers: {Origin: restricted.url, 'Content-Type': 'application/json', Cookie: cookie, 'X-Pale-CSRF': csrf},
      body: JSON.stringify({name: tool('pickup.set'), arguments: {id: 'ro-2035', person: 'ap-01', expected_version: {epoch: 1, revision: 0}, request_id: 'w-1'}})});
    assert.equal(denied.status, 403);
  } finally { await restricted.close(); }
});

test('Evaluation history: every seed of data/evaluation/ loads through Infra and reads back through the Agent tools', async () => {
  const {readback} = require('../examples/evaluation-history.cjs');
  const report = await readback({stateDir});
  const index = JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation/index.json'), 'utf8'));
  assert.deepEqual([report.totals.seeds, report.totals.records_loaded], [index.files.length, index.totals.records]);
  assert.ok(report.seeds.every(s => s.live_write.status === 'committed' && s.reset === 'ready'));
  assert.ok(report.cut_off.notices < report.cut_off.of_full_history.notices, 'an earlier cut-off holds fewer records');
  // The committed record of this check is what a fresh run gives.
  const committed = JSON.parse(fs.readFileSync(path.join(pkg, 'evidence/dataset/readback.json'), 'utf8'));
  delete committed.node;
  assert.deepEqual(committed, JSON.parse(JSON.stringify(report)), 'evidence/dataset/readback.json is out of date; run: node examples/evaluation-history.cjs --write');
});

test('Scenarios: every walkthrough of data/scenarios/ replays on the public runtime, ends with its expected records and resets to its seed', async () => {
  const {replayAll} = require('../examples/scenarios.cjs');
  const report = await replayAll({stateDir});
  const index = JSON.parse(fs.readFileSync(path.join(pkg, 'data/scenarios/index.json'), 'utf8'));
  assert.deepEqual(report.scenarios.map(s => s.id), index.scenarios.map(s => s.id));
  assert.ok(report.scenarios.every(s => s.reset === 'ready' && s.refused >= 1));
  // The committed record of this check is what a fresh run gives.
  const committed = JSON.parse(fs.readFileSync(path.join(pkg, 'evidence/scenarios/replay.json'), 'utf8'));
  delete committed.node;
  assert.deepEqual(committed, JSON.parse(JSON.stringify(report)), 'evidence/scenarios/replay.json is out of date; run: node examples/scenarios.cjs --write');
});
