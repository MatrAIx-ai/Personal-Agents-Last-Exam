'use strict';
// Runtime checks through real MCP processes (needs the public PALE checkout):
//   node apps/homegrid/tests/runtime.integration.cjs
// A repeated request_id returns the original order; a write with a version taken before an event is stale_version;
// env.advance_time moves the clock without running App code (a held notice then reads as pending, and a
// due order reads as effective); two resets give byte-identical data and virtual time, equal to the baseline;
// every scenario pack loads with env.load_seed and its bills and outages read back through the Agent's tools.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/client.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE runtime checkout'); process.exit(0); } root = up; }
const {Client} = require(path.join(root, 'runtime/client.cjs'));

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'homegrid-runtime-')), clients = [];
  try {
    fs.cpSync(pkg, path.join(dir, 'pkg/homegrid'), {recursive: true});
    const registry = path.join(dir, 'pkg/registry.json');
    fs.writeFileSync(registry, JSON.stringify({schema_version: 1, apps: [{app_id: 'homegrid', version: '1.0.0', path: 'homegrid'}],
      initial_time: require('../fixtures/clock.json').initial_time}));
    const infra = new Client('homegrid', 'infra', 'rt', dir, 'homegrid-infra', {registry}); clients.push(infra); await infra.initialize();
    const agent = new Client('homegrid', 'agent', 'rt', dir, 'homegrid-agent', {registry}); clients.push(agent); await agent.initialize();
    const snap = async () => (await infra.call('env.snapshot'));
    const report = {};

    // Repeated request_id: the original receipt, one set of orders.
    let s = await snap();
    const preview = await agent.call('homegrid.orders.preview', {type: 'transfer', from_premise_id: 'pr-maple-22', to_premise_id: 'pr-linden-14',
      stop_date: '2026-12-11', start_date: '2026-12-11'});
    assert.equal(preview.status, 'ok');
    assert.equal(JSON.stringify((await snap()).version), JSON.stringify(s.version), 'a preview changes nothing');
    const first = await agent.call('homegrid.orders.create', {order_token: preview.order_token, request_id: 'move-1', expected_version: s.version});
    assert.equal(first.status, 'committed');
    const again = await agent.call('homegrid.orders.create', {order_token: preview.order_token, request_id: 'move-1', expected_version: s.version});
    assert.equal(again.duplicate, true);
    assert.deepEqual(again.order_ids, first.order_ids);
    assert.equal((await snap()).snapshot.data.orders.filter(o => o.transfer_id).length, 6);
    report.repeated_request_id = 'duplicate, the original 6 orders';

    // A version read before an event is stale after it.
    const before = (await snap()).version;
    const applied = await infra.call('env.apply_event', {expected_version: before, event: require('../examples/scenario.json')});
    assert.equal(applied.status, 'committed');
    const stale = await agent.call('homegrid.notifications.acknowledge', {notification_id: 'n-tr-1-0-sam', request_id: 'ack-1', expected_version: before});
    assert.equal(stale.status, 'stale_version');
    report.stale_version_after_event = stale.status;

    // env.advance_time runs no App code; derived statuses read correctly afterwards.
    s = await snap();
    await infra.call('env.apply_event', {expected_version: s.version, event: {event_id: 'ev-out-1', at: '2026-12-09T23:30:00-05:00', operation: 'grid.outage_updated',
      payload: {outage_id: 'out-1', service: 'electricity', status: 'started', premise_ids: ['pr-maple-22'], etr: '2026-12-10T03:00:00-05:00'}}});
    assert.equal((await agent.call('homegrid.notifications.list', {status: 'held_quiet_hours'})).notifications.length, 1);
    s = await snap();
    const dataBefore = JSON.stringify(s.snapshot.data);
    const adv = await infra.call('env.advance_time', {expected_version: s.version, request_id: 'to-0700', virtual_now: '2026-12-12T07:00:00-05:00'});
    assert.equal(adv.status, 'committed');
    assert.equal(JSON.stringify((await snap()).snapshot.data), dataBefore, 'clock advance does not change business data');
    assert.ok((await agent.call('homegrid.notifications.list', {status: 'pending_delivery'})).notifications.some(n => n.source.id === 'out-1'));
    const orders = (await agent.call('homegrid.orders.list', {premise_id: 'pr-linden-14'})).orders;
    assert.equal(orders.find(o => o.service_type === 'water').status, 'effective');
    report.advance_time = 'no data change; held notice reads pending_delivery; the Dec 11 start reads effective';

    // Two resets are byte-identical and equal the loaded baseline.
    s = await snap();
    const baseline = {data: JSON.stringify(s.snapshot.initial_data), time: s.snapshot.initial_virtual_now};
    const r1 = await infra.call('env.reset', {expected_version: s.version});
    assert.equal(r1.status, 'ready');
    const a = await snap();
    const r2 = await infra.call('env.reset', {expected_version: a.version});
    assert.equal(r2.status, 'ready');
    const b = await snap();
    assert.equal(JSON.stringify(a.snapshot.data), JSON.stringify(b.snapshot.data));
    assert.equal(a.snapshot.virtual_now, b.snapshot.virtual_now);
    assert.equal(JSON.stringify(b.snapshot.data), baseline.data);
    assert.equal(b.snapshot.virtual_now, baseline.time);
    report.double_reset = 'byte-identical data and virtual time, equal to the loaded baseline';

    // Every pack loads through env.load_seed, and its history from January 2025 is readable by the Agent.
    report.packs = {};
    for (const name of ['move-remote-worker', 'boil-water-infant', 'tight-month']) {
      const dir = path.join(pkg, 'examples/packs', name), read = f => JSON.parse(fs.readFileSync(path.join(dir, f)));
      const seed = read('seed.json');
      s = await snap();
      const loaded = await infra.call('env.load_seed', {expected_version: s.version, request_id: 'pack-' + name, virtual_now: read('clock.json').initial_time, binding: read('binding.json'), data: seed});
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
      const bills = (await agent.call('homegrid.bills.list', {})).bills, periods = bills.map(x => x.period.from).sort();
      assert.equal(bills.length, seed.bills.length, name);
      assert.ok(periods[0] < '2025-02-01' && periods.at(-1) >= '2026-09-01', name + ' bills from January 2025 into autumn 2026');
      const outages = (await agent.call('homegrid.outages.list', {premise_id: seed.services[0].premise_id})).outages;
      assert.ok(outages.length >= 2, name + ' outage history readable');
      report.packs[name] = {bills: bills.length, first_period: periods[0], last_period: periods.at(-1), outages: outages.length};
    }
    return report;
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

module.exports = {main};
if (require.main === module) main().then(r => { console.log(JSON.stringify(r, null, 2)); console.log('PASS: Homegrid runtime checks.'); })
  .catch(e => { console.error(e); process.exitCode = 1; });
