#!/usr/bin/env node
'use strict';
// Stallway on the real runtime, over real MCP connections: what the App-only tests cannot show. Needs the PALE checkout (or PALE_RUNTIME_ROOT).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const runtime = path.resolve(process.env.PALE_RUNTIME_ROOT || path.join(__dirname, '../../../runtime')), {Client} = require(path.join(runtime, 'client.cjs')), registry = path.resolve(__dirname, '../registry.json');
const APP = 'stallway', file = name => structuredClone(require('../fixtures/' + name)), seed = () => file('minimal.json'), hash = v => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex'), passed = [], open = [];
const check = (name, ok) => { assert.ok(ok, name); passed.push(name); };
const SANDAL = 'mens-elliott-flip-flop.black-leather.9';

// One run with its two connections. Every write carries the current version unless the test gives another one.
async function start(dir, run, profile = 'sandbox') {
  const connect = async (role, extra = {}) => { const c = new Client(APP, role, run, dir, 'stallway-integration', {registry, ...extra}); open.push(c); await c.initialize(); return c; };
  const infra = await connect('infra', {initialProfile: profile}), agent = await connect('agent'); let n = 0;
  const x = {infra, agent, snap: () => infra.call('env.snapshot'), data: async () => (await x.snap()).snapshot.data, version: async () => (await x.snap()).version,
    read: (name, args = {}) => agent.call(APP + '.' + name, args), write: async (name, args = {}) => agent.call(APP + '.' + name, {expected_version: await x.version(), request_id: run + '-' + (++n), ...args}),
    event: async (operation, at, payload, event_id = run + '-ev-' + (++n)) => infra.call('env.apply_event', {expected_version: await x.version(), event: {event_id, at, operation: APP + '.' + operation, payload}}), apply: async event => infra.call('env.apply_event', {expected_version: await x.version(), event}),
    wait: async to => infra.call('env.advance_time', {expected_version: await x.version(), virtual_now: to, request_id: run + '-t' + (++n)}), load: async (change = {}) => infra.call('env.load_seed', {expected_version: await x.version(), request_id: run + '-load-' + (++n), data: seed(), binding: file('binding.json'), policies: file('policies.json'), ...change}),
    reset: async () => infra.call('env.reset', {expected_version: await x.version()})};
  return x;
}

const PARTS = {
  async 'loading'(dir) {
    const x = await start(dir, 'loading'), before = hash(await x.data()); check('A run starts from the packaged seed', before === hash(seed()));
    const late = seed(); late.orders[0].placed_at = '2027-01-01T00:00:00-06:00'; check('An order dated after the clock is refused', (await x.load({data: late})).status === 'invalid_seed');
    const early = seed(); early.follows[0].followed_at = '2024-12-31T23:59:59-06:00'; check('A record before 2025-01-01 is refused', (await x.load({data: early})).status === 'invalid_seed');
    const sum = seed(); sum.orders[5].money.total_cents += 1; check('An order whose money does not add up is refused', (await x.load({data: sum})).status === 'invalid_seed');
    const who = file('binding.json'); who.accounts[0].account_id = 'someone-else'; check('A seed of an account that is not in the binding is refused', (await x.load({binding: who})).status === 'invalid_seed'); check('Refused loads change nothing', hash(await x.data()) === before);
    const own = seed(), dataset = structuredClone(require('../contribution/dataset.json')); own.addresses = own.addresses.filter(a => a.address_id !== 'adr-work'); dataset.expected_counts.records -= 1; const mine = await x.load({data: own, virtual_now: '2026-11-25T08:00:00-06:00', bundle: {dataset, catalog: require('../contribution/assets.catalog.json'), blobs: {}}});
    check('A task can load its own seed and clock', mine.status === 'ready' && (await x.read('account.get')).addresses.length === 4 && (await x.read('account.get')).now === '2026-11-25T08:00:00-06:00');
  },
  async 'authority'(dir) {
    const x = await start(dir, 'authority'); for (const tool of ['env.apply_event', 'env.reset', 'env.snapshot', 'env.advance_time', 'env.load_seed']) check('The Agent may not call ' + tool, (await x.agent.call(tool, {})).status === 'permission_denied');
    const names = (await x.agent.request('tools/list')).result.tools.map(t => t.name); check('The Agent sees the 30 shopping tools and nothing else', names.length === 30 && names.every(n => n.startsWith('stallway.')));
    const look = await start(dir, 'look', 'scenario'); check('The read-only policy lists reads only', (await look.agent.request('tools/list')).result.tools.every(t => t.annotations.readOnlyHint)); check('and refuses a write', (await look.write('stores.follow', {id: 'orrery', follow: true})).status === 'permission_denied');
    const policies = file('policies.json'); policies.sandbox.constraints = {'stallway.checkout.place': {ids: ['dovecote']}, 'stallway.addresses.save': {ids: ['adr-mom'], fields: ['note']}, 'stallway.orders.get': {ids: ['ord-0126']}}; const loaded = await x.load({policies}); assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
    const buy = async id => { const p = await x.read('checkout.preview', {id}); return x.write('checkout.place', {id, quote_id: p.quote_id}); };
    check('A task can allow buying at one store only', (await buy('lumenwright')).status === 'permission_denied' && (await buy('dovecote')).status === 'committed');
    check('and one field of one address', (await x.write('addresses.save', {id: 'adr-mom', patch: {city: 'Verona'}})).status === 'permission_denied' && (await x.write('addresses.save', {id: 'adr-mom', patch: {note: 'Ring twice.'}})).status === 'committed'); check('and reading one order', (await x.read('orders.get', {id: 'ord-0001'})).status === 'permission_denied' && (await x.read('orders.get', {id: 'ord-0126'})).status === 'ok');
  },
  async 'writing'(dir) {
    const x = await start(dir, 'writing'), v0 = await x.version(), p = await x.read('checkout.preview', {id: 'field-ferrule'}), args = {id: 'field-ferrule', quote_id: p.quote_id, expected_version: v0, request_id: 'pay-once'}, orders = async () => (await x.data()).orders.length, had = await orders();
    const first = await x.agent.call('stallway.checkout.place', args); check('An order commits with the next version', first.status === 'committed' && first.id === 'ord-r1' && first.version.revision === v0.revision + 1);
    const again = await x.agent.call('stallway.checkout.place', args); check('The same request sent twice orders once', again.duplicate === true && again.id === 'ord-r1' && await orders() === had + 1); check('The same request ID with other input is a conflict', (await x.agent.call('stallway.checkout.place', {...args, use_credit: true})).status === 'idempotency_conflict');
    const before = hash(await x.data()); check('A write on an old version is stale', (await x.agent.call('stallway.bag.remove', {id: SANDAL, expected_version: v0, request_id: 'old'})).status === 'stale_version');
    const no = await x.write('bag.add', {id: 'nothing-like-this', quantity: 1}); check('A refusal carries its code and a sentence and changes nothing', no.status === 'not_found' && /products\.get/.test(no.message) && hash(await x.data()) === before);
    const row = (await x.data()).activity.at(-1); check('The activity row names the request, the tool and the order', row.request_id === 'pay-once' && row.action === 'checkout.place' && row.object_id === 'ord-r1' && row.actor === 'buyer');
    const at = await x.version(); await x.read('orders.list'); await x.read('products.search', {query: 'rug'}); check('Reads leave data and version alone', hash(await x.data()) === before && (await x.version()).revision === at.revision);
  },
  async 'time and events'(dir) {
    const x = await start(dir, 'events'), p = await x.read('checkout.preview', {id: 'dovecote'}); await x.write('checkout.place', {id: 'dovecote', quote_id: p.quote_id});
    const shipped = await x.event('order.shipped', '2026-11-25T15:00:00-06:00', {order: {store_id: 'dovecote'}, carrier: 'Quill Express', tracking_number: 'QX 0000 0000 0001'}, 'ev-ship'); check('An event written beforehand reaches the order made in the run, by store', shipped.status === 'committed' && (await x.read('orders.get', {id: 'ord-r1'})).order.status === 'shipped'); check('Infra can read the receipt', (await x.infra.call('env.event_status', {event_id: 'ev-ship'})).receipt.status === 'committed');
    const held = hash(await x.data()), wrong = await x.event('order.shipped', '2026-11-26T15:00:00-06:00', {order: {store_id: 'dovecote'}, carrier: 'Quill Express', tracking_number: 'QX 0000 0000 0002'}); check('An event that contradicts the state is refused and changes nothing', wrong.status === 'invalid_event' && hash(await x.data()) === held && (await x.snap()).snapshot.virtual_now === '2026-11-25T15:00:00-06:00');
    check('An event from the past is refused', (await x.event('credit.granted', '2026-11-25T14:00:00-06:00', {wallet: 'stallway', amount_cents: 100})).status === 'invalid_event');
    const quote = await x.read('checkout.preview', {id: 'field-ferrule'}), open = await x.version(); await x.wait('2026-12-04T09:00:00-06:00'); check('Time passes without rewriting anything', hash(await x.data()) === held); check('but a parcel is late now, and the return was not sent in time', (await x.read('parcels.list', {show: 'late'})).parcels.some(y => y.parcel_id === 'pcl-r1') && (await x.read('returns.list', {status: 'expired'})).total === 1);
    check('A write prepared before the clock moved is stale', (await x.agent.call('stallway.checkout.place', {id: 'field-ferrule', quote_id: quote.quote_id, expected_version: open, request_id: 'slow'})).status === 'stale_version'); const changed = await x.write('checkout.place', {id: 'field-ferrule', quote_id: quote.quote_id}); check('and the old quote says what moved', changed.status === 'quote_changed' && /arrival by/.test(changed.message));
  },
  async 'schedule'(dir) {
    const x = await start(dir, 'schedule'), rows = file('schedules/late-2026.json'), list = Array.isArray(rows) ? rows : rows.events, codes = async () => (await x.data()).codes.length, had = await codes(); let ok = true; for (const e of list) ok = ok && (await x.apply(e)).status === 'committed';
    check('All ' + list.length + ' scheduled events apply in order on the runtime', ok); check('and what they bring was not there before', await codes() >= had && (await x.snap()).snapshot.virtual_now >= '2026-12-28'); check('A second delivery of an event is a duplicate', (await x.apply(list.at(-1))).duplicate === true);
  },
  async 'reset'(dir) {
    const x = await start(dir, 'reset'), base = hash(await x.data()), other = await start(dir, 'neighbor'); let ok = true;
    for (let i = 0; i < 10; i++) { await x.write('bag.remove', {id: SANDAL}); if (i % 2) await x.write('stores.follow', {id: 'orrery', follow: true}); await x.wait('2026-11-2' + (5 + i % 4) + 'T10:00:00-06:00'); const r = await x.reset(), s = (await x.snap()).snapshot; ok = ok && r.status === 'ready' && hash(s.data) === base && s.virtual_now === '2026-11-24T09:00:00-06:00'; }
    check('Ten times over, reset brings back the data and the clock', ok); await x.write('bag.remove', {id: SANDAL}); check('Runs do not see each other', hash(await other.data()) === base);
  }
};
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stallway-mcp-'));
  try {
    // The parts use separate runs and state folders, so they can go side by side.
    const done = await Promise.allSettled(Object.entries(PARTS).map(([name, run]) => run(path.join(dir, name.replace(/ /g, '-')))));
    const failed = done.map((r, i) => [Object.keys(PARTS)[i], r]).filter(([, r]) => r.status === 'rejected'); for (const [name, r] of failed) console.error(name + ': ' + r.reason.message);
    console.log(JSON.stringify({app: APP, runtime: require(path.join(runtime, 'package.json')).version, node: process.version, passed: !failed.length, checks: passed}, null, 2)); if (failed.length) process.exitCode = 1;
  } finally { await Promise.allSettled(open.map(c => c.close())); fs.rmSync(dir, {recursive: true, force: true}); }
})();
