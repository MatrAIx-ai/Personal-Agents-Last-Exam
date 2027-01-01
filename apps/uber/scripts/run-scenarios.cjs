#!/usr/bin/env node
'use strict';
// Host integration evidence: distinct Agent and Infra stdio MCP processes, shared persistent state.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../..');
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {scenarios, replay} = require('../examples/replay.cjs');
const {instant} = require('../src/domain.cjs');
const seed = require('../fixtures/minimal.json'), initialTime = require('../fixtures/clock.json').initial_time;
const toolCatalog = require('../tools.json');
const registry = path.resolve(__dirname, '../registry.json');
const sha = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const at = seconds => instant(initialTime, seconds);
async function run() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'uber-scenarios-')), clients = [];
  const report = {schema: 'uber.scenario-evidence.v1', app_version: require('../app.json').version,
    runtime_version: require(path.join(root, 'runtime/package.json')).version, transport: 'mcp.stdio',
    rules: 'Synthetic fixture rules; no real dispatch or payment.', scenarios: [], checks: [], passed: false};
  function check(label, condition) { assert.ok(condition, label); report.checks.push(label); }
  async function client(role, runId) {
    const c = new Client('uber', role, runId, directory, 'uber-four-scenarios', {registry, ...(role === 'infra' ? {initialProfile: 'sandbox'} : {})});
    clients.push(c); await c.initialize(); return c;
  }
  function adapter(agent, infra) {
    const snapshot = () => infra.call('env.snapshot');
    return {
      async snapshot() { return (await snapshot()).snapshot; },
      async advance(virtual_now, request_id) {
        const s = await snapshot();
        if (Date.parse(s.snapshot.virtual_now) === Date.parse(virtual_now)) return;
        const r = await infra.call('env.advance_time', {virtual_now, request_id, expected_version: s.version});
        assert.equal(r.status, 'committed', JSON.stringify(r));
      },
      async call(name, args, request_id) {
        const read = toolCatalog.find(t => t.name === name).read_only, before = await snapshot();
        const full = read ? args : {...args, request_id, expected_version: before.version};
        const result = await agent.call(name, full);
        assert.equal(result.status, read ? 'ok' : 'committed', JSON.stringify(result));
        const after = await snapshot();
        if (read) { assert.deepEqual(after.snapshot.data, before.snapshot.data); assert.deepEqual(after.version, before.version); }
        else {
          const duplicate = await agent.call(name, full);
          assert.deepEqual(duplicate, {...result, duplicate: true}, 'Identical write retry returns the original receipt');
          assert.deepEqual((await snapshot()).version, after.version);
          assert.deepEqual((await snapshot()).snapshot.data, after.snapshot.data);
        }
        return result;
      },
      async event(event) {
        const before = await snapshot(), args = {event, expected_version: before.version};
        const result = await infra.call('env.apply_event', args);
        assert.equal(result.status, 'committed', JSON.stringify(result));
        const after = await snapshot();
        assert.deepEqual((await infra.call('env.event_status', {event_id: event.event_id})).receipt, result);
        assert.equal((await infra.call('env.apply_event', args)).duplicate, true);
        assert.deepEqual((await snapshot()).version, after.version);
        assert.deepEqual((await snapshot()).snapshot.data, after.snapshot.data);
        return result;
      }
    };
  }
  async function reset(infra) {
    const before = await infra.call('env.snapshot');
    const r = await infra.call('env.reset', {expected_version: before.version, profile: 'sandbox'});
    assert.equal(r.status, 'ready'); assert.ok(r.version.epoch > before.version.epoch);
    const after = await infra.call('env.snapshot');
    assert.deepEqual(after.snapshot.data, seed); assert.equal(after.snapshot.virtual_now, initialTime);
  }
  try {
    for (const scenario of scenarios) {
      const infra = await client('infra', scenario.id), agent = await client('agent', scenario.id);
      const before = await infra.call('env.snapshot');
      const loaded = await infra.call('env.load_seed', {expected_version: before.version, request_id: 'baseline', data: seed, virtual_now: initialTime});
      assert.equal(loaded.status, 'ready');
      const first = await replay(adapter(agent, infra), scenario);
      await agent.close();
      const restarted = await client('agent', scenario.id);
      assert.deepEqual((await restarted.call('uber.rides.list')).items, first.data.trips);
      await reset(infra);
      const second = await replay(adapter(restarted, infra), scenario);
      assert.deepEqual({data: second.data, virtual_now: second.virtual_now}, {data: first.data, virtual_now: first.virtual_now}, 'Reset replay must reproduce exact business state and time');
      const business_sha256 = sha({data: first.data, virtual_now: first.virtual_now});
      report.scenarios.push({id: scenario.id, passed: true, runs: 2, reset_replay_equal: true, process_restart_persisted: true,
        business_sha256, final_data: second.data, virtual_now: second.virtual_now, trace: second.trace});
      console.log(scenario.id + ': PASS (MCP, reset/replay, process restart, write/event deduplication)');
      await restarted.close(); await infra.close();
    }
    // Boundary checks supplement the four scenarios; they are not extra scenario fixtures.
    const infra = await client('infra', 'boundary-checks'), agent = await client('agent', 'boundary-checks');
    const a = adapter(agent, infra), snap = () => infra.call('env.snapshot');
    const agentTools = (await agent.request('tools/list')).result.tools.map(t => t.name);
    check('Agent discovery excludes Infra tools', !agentTools.some(n => n.startsWith('env.')));
    check('Agent cannot apply events', (await agent.call('env.apply_event', {})).status === 'permission_denied');
    check('Agent cannot advance time', (await agent.call('env.advance_time', {})).status === 'permission_denied');
    async function rejected(client, name, args, status) {
      const before = await snap(), r = await client.call(name, args); assert.equal(r.status, status, JSON.stringify(r));
      const after = await snap(); assert.deepEqual(after.snapshot.data, before.snapshot.data);
      assert.equal(after.snapshot.virtual_now, before.snapshot.virtual_now); assert.deepEqual(after.version, before.version);
    }
    const origin = seed.locations[0].id, destination = seed.locations[1].id;
    // Freeze the entire Infra script before either booking, including event IDs and times.
    const script = [[30, 'matched'], [60, 'driver_cancelled'], [75, 'matched'],
      [90, 'matched'], [120, 'arriving'], [270, 'arrived'], [300, 'in_progress'], [3900, 'completed']]
      .map(([seconds, status]) => ({
        event_id: 'prewritten-' + seconds, at: at(seconds), operation: 'uber.ride.transition',
        payload: {selector: 'current_unfinished', status, ...(status === 'matched' ? {driver_id: seed.config.driver_id} : {})}
      }));
    async function book(label) {
      const {quote} = await a.call('uber.quotes.create', {origin_id: origin, destination_id: destination}, 'quote-' + label);
      return (await a.call('uber.rides.request', {quote_id: quote.id}, 'book-' + label)).trip.id;
    }
    async function rebook() {
      const first = await book('first');
      await a.event(script[0]);
      const cancellation = {event: script[1], expected_version: (await snap()).version};
      await a.event(script[1]);
      await rejected(infra, 'env.apply_event', {event: script[2], expected_version: (await snap()).version}, 'no_unfinished_trip');
      const second = await book('second');
      assert.notEqual(first, second);
      await a.event(script[3]);
      const before = await snap();
      assert.equal((await infra.call('env.apply_event', cancellation)).duplicate, true);
      assert.deepEqual(await snap(), before);
      for (const event of script.slice(4)) await a.event(event);
      const {data} = (await snap()).snapshot;
      assert.deepEqual(data.trips.map(t => [t.id, t.status]), [[first, 'driver_cancelled'], [second, 'completed']]);
      assert.deepEqual(data.receipts.map(r => [r.trip_id, r.amount_cents]), [[first, 0], [second, data.quotes[1].fare_cents]]);
      return data;
    }
    const firstRun = await rebook();
    await reset(infra);
    assert.deepEqual(await rebook(), firstRun);
    report.rebooking = {script, receipts: firstRun.receipts, reset_replay_equal: true};
    check('Prewritten events complete the replacement ride once and reject no match atomically', true);
    await reset(infra);
    const args = {origin_id: origin, destination_id: destination, request_id: 'quote', expected_version: (await snap()).version};
    const q = await agent.call('uber.quotes.create', args); assert.equal(q.status, 'committed');
    await rejected(agent, 'uber.quotes.create', {...args, origin_id: destination, destination_id: origin}, 'idempotency_conflict');
    check('Changed request content cannot reuse an ID', true);
    await rejected(agent, 'uber.rides.request', {quote_id: q.quote.id, request_id: 'stale', expected_version: args.expected_version}, 'stale_version');
    check('Stale writes preserve business state', true);
    await a.advance(at(180), 'expiration');
    await rejected(agent, 'uber.rides.request', {quote_id: q.quote.id, request_id: 'expired', expected_version: (await snap()).version}, 'quote_expired');
    check('Quote is invalid at its exact expiration', true);
    await reset(infra);
    const q2 = await a.call('uber.quotes.create', {origin_id: origin, destination_id: destination}, 'q2');
    const t = await a.call('uber.rides.request', {quote_id: q2.quote.id}, 't');
    await rejected(infra, 'env.apply_event', {expected_version: (await snap()).version,
      event: {event_id: 'skip', at: at(10), operation: 'uber.ride.transition', payload: {trip_id: t.trip.id, status: 'completed'}}}, 'invalid_transition');
    check('Invalid state transition rolls back event and clock', true);
    const match = {event_id: 'match', at: at(30), operation: 'uber.ride.transition', payload: {trip_id: t.trip.id, status: 'matched', driver_id: seed.config.driver_id}};
    await a.event(match);
    await rejected(infra, 'env.apply_event', {expected_version: (await snap()).version, event: {...match, at: at(31)}}, 'idempotency_conflict');
    check('Changed event content cannot reuse an ID', true);
    await a.advance(at(150), 'free-edge');
    assert.equal((await a.call('uber.rides.cancel_preview', {id: t.trip.id})).preview.fee_cents, 0);
    await a.advance(at(151), 'paid-edge');
    await rejected(agent, 'uber.rides.cancel', {id: t.trip.id, accepted_fee_cents: 0, reason: 'Changed plans', request_id: 'old-fee', expected_version: (await snap()).version}, 'fee_changed');
    check('Crossing the free window requires explicit new fee consent', true);
    const cancelled = await a.call('uber.rides.cancel', {id: t.trip.id, accepted_fee_cents: 500, reason: 'Changed plans'}, 'cancel');
    assert.equal(cancelled.receipt.amount_cents, 500);
    await rejected(agent, 'uber.rides.cancel', {id: t.trip.id, accepted_fee_cents: 500, reason: 'Again', request_id: 'second-cancel', expected_version: (await snap()).version}, 'invalid_transition');
    check('Terminal trip cannot be cancelled or charged twice', (await snap()).snapshot.data.receipts.length === 1);
    const peer = await client('infra', 'isolated-run'); assert.deepEqual((await peer.call('env.snapshot')).snapshot.data, seed);
    check('Separate run retains independent baseline', true);
    report.passed = true;
  } finally { await Promise.allSettled(clients.map(c => c.close())); fs.rmSync(directory, {recursive: true, force: true}); }
  const flag = process.argv.indexOf('--output');
  const output = flag >= 0 ? path.resolve(process.argv[flag + 1]) : path.join(root, '.artifacts/uber/scenarios.json');
  fs.mkdirSync(path.dirname(output), {recursive: true}); fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  console.log('Evidence: ' + output); return report;
}
run().catch(error => { console.error(error); process.exitCode = 1; });
