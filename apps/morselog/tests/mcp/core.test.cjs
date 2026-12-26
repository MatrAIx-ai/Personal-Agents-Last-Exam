'use strict';
// Morselog over real Core and MCP stdio, with separate Agent and Infra connections.
// Run from the repository root (not part of `npm test`, which runs the App alone):
//   node --test apps/morselog/tests/mcp/core.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const repo = path.resolve(__dirname, '..', '..', '..', '..');
const appDir = path.join(repo, 'apps', 'morselog');
const {prepare} = require(path.join(repo, 'runtime', 'prepare.cjs'));
const {Client} = require(path.join(repo, 'runtime', 'client.cjs'));
const {operations: ADMIN} = require(path.join(repo, 'runtime', 'core', 'admin-tools.cjs'));
const {largeAccount} = require('../workflows/large-account.cjs');

const tools = require('../../tools.json');
const delivered = require('../../seeds/default.json');
const binding = require('../../fixtures/binding.json');
const policies = require('../../fixtures/policies.json');
const [SYNC, FIX] = require('../../examples/events.json');
const hash = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');

let prepared, clients = [];
async function connect(role, run, options = {}) {
  const c = new Client(prepared.app, role, run, path.join(prepared.root, 'state'), 'morselog-mcp-test', {registry: prepared.registry, ...options});
  clients.push(c);
  await c.initialize();
  return c;
}
test.before(() => { prepared = prepare(appDir, [path.join(repo, 'examples', 'apps', 'mail')]); });
test.after(async () => { await Promise.allSettled(clients.map(c => c.close())); prepared.cleanup(); });

test('mcp: Agent sees only business tools and is denied every env.* operation', async () => {
  const infra = await connect('infra', 'perms', {initialProfile: 'sandbox'});
  const agent = await connect('agent', 'perms');
  const listed = (await agent.request('tools/list')).result.tools.map(t => t.name);
  assert.deepEqual(listed, tools.map(t => t.name), 'the sandbox profile publishes every tool');
  assert.ok(listed.every(n => !n.startsWith('env.')));
  for (const name of ADMIN) assert.equal((await agent.call(name, {})).status, 'permission_denied', name);
  const infraTools = (await infra.request('tools/list')).result.tools.map(t => t.name).sort();
  assert.deepEqual(infraTools, [...ADMIN].sort());
  // The scenario profile is read-only.
  const snap = await infra.call('env.snapshot');
  assert.equal((await infra.call('env.reset', {expected_version: snap.version, profile: 'scenario'})).status, 'ready');
  assert.deepEqual((await agent.request('tools/list')).result.tools.map(t => t.name), policies.scenario.allow);
  assert.equal((await agent.call('morselog.diary.get', {date: '2026-11-16'})).status, 'ok');
  const again = await infra.call('env.snapshot');
  const denied = await agent.call('morselog.days.set_note', {date: '2026-11-18', note: 'x', request_id: 'n1', expected_version: again.version});
  assert.equal(denied.status, 'permission_denied');
});

test('mcp: load a large seed, write with idempotency and versions, reset to the loaded baseline', async () => {
  const infra = await connect('infra', 'writes', {initialProfile: 'sandbox'});
  const agent = await connect('agent', 'writes');
  const first = await infra.call('env.snapshot');
  assert.deepEqual(first.snapshot.data, delivered, 'a new run starts from the delivered seed, seeds/default.json');
  const seed = largeAccount(8500);
  const line = Buffer.byteLength(JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name: 'env.load_seed', arguments: {data: seed, binding, policies}}}));
  assert.ok(line < 2 * 1024 * 1024, 'the load request fits one 2 MiB JSON-RPC line (' + line + ' bytes)');
  let t = Date.now();
  const loaded = await infra.call('env.load_seed', {expected_version: first.version, request_id: 'large-1', data: seed, binding, policies});
  const loadMs = Date.now() - t;
  assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 300));
  assert.equal(loaded.loaded, seed.entries.length + seed.days.length + 11, 'one object per stored record');
  const base = await infra.call('env.snapshot');
  const baseline = hash(base.snapshot.data);
  assert.equal(baseline, hash(seed));

  t = Date.now();
  const day = await agent.call('morselog.diary.get', {date: '2026-11-16'});
  const readMs = Date.now() - t;
  assert.deepEqual([day.status, day.totals.entries], ['ok', 10]);
  const range = await agent.call('morselog.diary.range', {from: '2026-08-18', to: '2026-11-17'});
  assert.deepEqual([range.status, range.days.length], ['ok', 92]);

  const args = {date: '2026-11-18', meal: 'lunch', food_id: 'fdc-173944', amount: 120, unit: 'g', request_id: 'add-1', expected_version: base.version};
  t = Date.now();
  const added = await agent.call('morselog.entries.add', args);
  const writeMs = Date.now() - t;
  assert.equal(added.status, 'committed', JSON.stringify(added));
  assert.deepEqual([added.entry.id, added.entry.state, added.version.revision], ['ent-' + String(31 + 8500 + 1).padStart(6, '0'), 'logged', base.version.revision + 1]);
  const dup = await agent.call('morselog.entries.add', args);
  assert.deepEqual([dup.duplicate, dup.entry.id, dup.version], [true, added.entry.id, added.version]);
  assert.equal((await infra.call('env.snapshot')).version.revision, added.version.revision, 'a duplicate commits nothing');
  const conflict = await agent.call('morselog.entries.add', {...args, amount: 121});
  assert.equal(conflict.status, 'idempotency_conflict');
  const stale = await agent.call('morselog.entries.add', {...args, request_id: 'add-2'});
  assert.equal(stale.status, 'stale_version');
  const coded = await agent.call('morselog.entries.add', {...args, request_id: 'add-3', expected_version: added.version, unit: 'cup'});
  assert.equal(coded.status, 'no_conversion');
  const done = await agent.call('morselog.days.complete', {date: '2026-11-18', request_id: 'done-1', expected_version: added.version});
  assert.equal(done.status, 'committed');
  const blocked = await agent.call('morselog.entries.add', {...args, request_id: 'add-4', expected_version: done.version});
  assert.equal(blocked.status, 'day_completed');
  assert.equal((await agent.call('morselog.diary.get', {date: '2026-11-18', role: 'infra'})).status, 'invalid_arguments');

  const before = await infra.call('env.snapshot');
  assert.notEqual(hash(before.snapshot.data), baseline);
  assert.equal((await infra.call('env.reset', {expected_version: before.version})).status, 'ready');
  const after = await infra.call('env.snapshot');
  assert.equal(hash(after.snapshot.data), baseline, 'reset restores the loaded seed, not the fixture');
  assert.ok(after.version.epoch > before.version.epoch);
  console.log(`timings: load_seed=${loadMs}ms diary.get=${readMs}ms entries.add=${writeMs}ms (8,531 entries, real Core over MCP)`);
  assert.ok(readMs < 3000 && writeMs < 3000, 'well under the 6 s client timeout');
});

test('mcp: events apply at their own time; refused events and backwards time change nothing', async () => {
  const infra = await connect('infra', 'events', {initialProfile: 'sandbox'});
  const agent = await connect('agent', 'events');
  // The two example events are written for the small fixture (its soup is on 2026-11-15).
  const start = await infra.call('env.snapshot');
  assert.equal((await infra.call('env.load_seed', {expected_version: start.version, request_id: 'events-seed', binding, policies,
    data: require('../../fixtures/minimal.json'), virtual_now: require('../../fixtures/clock.json').initial_time})).status, 'ready');
  const s0 = await infra.call('env.snapshot');
  assert.equal(s0.snapshot.virtual_now, require('../../fixtures/clock.json').initial_time);
  const sync = await infra.call('env.apply_event', {expected_version: s0.version, event: SYNC});
  assert.equal(sync.status, 'committed', JSON.stringify(sync));
  const s1 = await infra.call('env.snapshot');
  assert.equal(s1.snapshot.virtual_now, SYNC.at, 'Core moves the clock to the event time');
  const readings = await agent.call('morselog.biometrics.list', {from: '2026-11-19', to: '2026-11-19'});
  assert.deepEqual(readings.readings.map(r => [r.id, r.source]), [[SYNC.payload.readings[0].reading_id, 'device']]);
  assert.equal((await agent.call('morselog.diary.get', {})).date, '2026-11-19', 'today follows the virtual clock');
  assert.equal((await infra.call('env.apply_event', {expected_version: s1.version, event: SYNC})).duplicate, true);

  const bad = {...SYNC, event_id: 'evt-bad-batch', at: '2026-11-19T08:00:00-08:00', payload: {...SYNC.payload, readings: [
    {reading_id: 'bio-dev-x1', kind: 'blood_pressure', taken_at: '2026-11-19T07:40:00-08:00', systolic: 120, diastolic: 80},
    {reading_id: 'bio-dev-x2', kind: 'blood_pressure', taken_at: '2026-11-19T07:41:00-08:00', systolic: 400, diastolic: 80}]}};
  assert.equal((await infra.call('env.apply_event', {expected_version: s1.version, event: bad})).status, 'implausible_value');
  const s2 = await infra.call('env.snapshot');
  assert.deepEqual([s2.version, s2.snapshot.virtual_now, hash(s2.snapshot.data)], [s1.version, SYNC.at, hash(s1.snapshot.data)]);

  const fix = await infra.call('env.apply_event', {expected_version: s2.version, event: FIX});
  assert.equal(fix.status, 'committed', JSON.stringify(fix));
  const soup = await agent.call('morselog.foods.get', {food_id: FIX.payload.food_id});
  assert.deepEqual([soup.food.version, soup.food.nutrients[FIX.payload.nutrient], soup.food.versions[1].created_at], [2, FIX.payload.corrected.value, FIX.at]);
  const flagged = await agent.call('morselog.diary.get', {date: '2026-11-15'});
  assert.ok(Object.values(flagged.meals).flat().some(e => e.food.id === FIX.payload.food_id && e.catalog_corrected));

  const s3 = await infra.call('env.snapshot');
  const late = {...SYNC, event_id: 'evt-backwards', at: '2026-11-18T10:00:00-08:00'};
  assert.equal((await infra.call('env.apply_event', {expected_version: s3.version, event: late})).status, 'invalid_event');
  assert.equal((await infra.call('env.advance_time', {expected_version: s3.version, request_id: 'clock-back', virtual_now: '2026-11-18T10:00:00-08:00'})).status, 'invalid_time');
  const s4 = await infra.call('env.snapshot');
  assert.deepEqual([s4.version, s4.snapshot.virtual_now], [s3.version, FIX.at]);
  const forward = await infra.call('env.advance_time', {expected_version: s4.version, request_id: 'clock-1', virtual_now: '2026-11-20T08:00:00-08:00'});
  assert.equal(forward.status, 'committed');
  assert.equal((await agent.call('morselog.diary.get', {})).date, '2026-11-20');
  assert.ok(fs.existsSync(path.join(prepared.root, 'state', 'events', 'morselog.json')));
});
