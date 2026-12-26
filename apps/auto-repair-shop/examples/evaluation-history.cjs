#!/usr/bin/env node
'use strict';
// Loads every seed of the evaluation history (data/evaluation/) on the public
// runtime and reads it back through the Agent's tools.
//
//   node examples/evaluation-history.cjs          load, read back, check, print a summary
//   node examples/evaluation-history.cjs --write  also write evidence/dataset/readback.json
//
// One run per customer account. The seed is loaded through the Infra
// connection (env.load_seed with the dataset's binding and its own time) and
// read through a separate Agent connection: the account, each vehicle's
// service history, the dated activity list, one ledger, the shop policy and
// the drop-off calendar. Everything read is compared with the seed file. One
// business write then shows the loaded records are live, and a reset returns
// to the file. Last, one account is loaded as it stood a year earlier, to show
// how a Task selects a cut-off.
//
// Needs the public checkout (or PALE_RUNTIME_ROOT). Run state goes to a
// temporary directory, or to a new subdirectory of ARS_STATE_DIR.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const pkg = path.resolve(__dirname, '..');
const APP = require('../app.json').app_id;
const DIR = 'data/evaluation';
const T = name => APP + '.' + name;
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = pkg; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) return path.join(dir, 'runtime');
    if (path.dirname(dir) === dir) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
  }
}
const byTime = (a, b) => Date.parse(a) - Date.parse(b);
const bySeq = (a, b) => a.seq - b.seq;
// The one write made on each loaded account, and the order whose ledger is read.
const LIVE = {
  'ars-amara': {ledger: 'ro-2035', write: 'payment.submit', args: {id: 'ro-2796', amount_cents: 50000, payment_method_id: 'pm-01'}, what: 'pays the 500.00 owed on the order that is ready'},
  'ars-marisol': {ledger: 'ro-1142', write: 'appointment.book', args: {vehicle_id: 'veh-04', slot_id: 'slot-20270105-0800-maintenance', service_type_id: 'oil-service', concerns: 'Oil service is due.', stay: 'waits'}, what: 'books a drop-off in January'},
  'ars-henrik': {ledger: 'ro-1307', write: 'appointment.cancel', args: {id: null}, what: 'cancels the appointment booked for January'}
};
const CUT = {account_id: 'ars-marisol', at: '2025-12-31T18:00:00-05:00'};

async function readback({stateDir} = {}) {
  const runtime = runtimeRoot(), {Client} = require(path.join(runtime, 'client.cjs'));
  const registry = path.join(pkg, 'registry.local.json');
  const keep = Boolean(stateDir || process.env.ARS_STATE_DIR), parent = stateDir || process.env.ARS_STATE_DIR || os.tmpdir();
  fs.mkdirSync(parent, {recursive: true});
  const state = fs.mkdtempSync(path.join(parent, keep ? 'evaluation-' : 'ars-evaluation-'));
  const index = read(DIR + '/index.json'), binding = read(DIR + '/binding.json'), policies = read('fixtures/policies.json');
  const clients = [], seeds = [];
  let checks = 0;
  const same = (actual, expected, what) => { assert.deepEqual(actual, expected, what); checks++; };
  const open = async run => {
    const connect = async role => {
      const client = new Client(APP, role, run, state, 'ars-evaluation-readback', {registry, ...(role === 'infra' ? {initialProfile: 'sandbox'} : {})});
      clients.push(client);
      await client.initialize();
      return client;
    };
    return {infra: await connect('infra'), agent: await connect('agent')};
  };
  const load = async (infra, data, at, label) => {
    const base = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', {data, binding, policies, virtual_now: at, expected_version: base.version, request_id: 'evaluation-load-' + label});
    same(loaded.status, 'ready', label + ': loads through env.load_seed');
    const stored = await infra.call('env.snapshot');
    same([stored.snapshot.data, stored.snapshot.virtual_now], [data, at], label + ': the stored records are the file, at its own time');
    return stored;
  };
  // What an Agent can read of a loaded account, compared with the records it was loaded from.
  const compare = async (agent, data, label) => {
    const account = await agent.call(T('account.get'), {});
    same([account.customer.id, account.vehicles.map(v => [v.id, v.mileage]), account.authorized_persons, account.appointments.map(a => [a.id, a.status])],
      [data.customer.id, data.vehicles.map(v => [v.id, v.mileage]), data.authorized_persons, data.appointments.slice().sort(bySeq).map(a => [a.id, a.status])], label + ': account, vehicles, persons, appointments');
    let orders = 0;
    for (const vehicle of data.vehicles) {
      const history = await agent.call(T('vehicle.history'), {id: vehicle.id});
      const past = data.orders.filter(o => o.vehicle_id === vehicle.id && o.state === 'released').sort((a, b) => byTime(a.released_at, b.released_at));
      same(history.orders.map(o => [o.id, o.opened_at, o.released_at, o.released_to, o.mileage, o.invoice.total_cents, o.lines.length]),
        past.map(o => [o.id, o.opened_at, o.released_at, o.released_to, o.mileage, data.invoices.find(i => i.order_id === o.id).total_cents,
          data.estimates.filter(e => e.order_id === o.id).reduce((n, e) => n + e.lines.length, 0)]), label + ': service history of ' + vehicle.id);
      orders += history.orders.length;
    }
    const activity = await agent.call(T('activity.list'), {});
    same([activity.notices, activity.receipts], [data.notices.slice().sort(bySeq), data.receipts.slice().sort(bySeq)], label + ': dated activity list');
    // A window of the activity list: the first calendar month the account has records in.
    const stamps = [...data.notices, ...data.receipts].map(r => r.at).sort(byTime), month = stamps[0].slice(0, 7);
    const since = month + '-01T00:00:00' + stamps[0].slice(-6), [y, m] = month.split('-').map(Number);
    const until = (m === 12 ? (y + 1) + '-01' : y + '-' + String(m + 1).padStart(2, '0')) + '-01T00:00:00' + stamps[0].slice(-6);
    const inside = r => Date.parse(r.at) >= Date.parse(since) && Date.parse(r.at) < Date.parse(until);
    const windowed = await agent.call(T('activity.list'), {since, until});
    same([windowed.notices.map(r => r.id), windowed.receipts.map(r => r.id)],
      [data.notices.filter(inside).sort(bySeq).map(r => r.id), data.receipts.filter(inside).sort(bySeq).map(r => r.id)], label + ': activity of ' + month + ' only');
    const policy = await agent.call(T('policy.get'), {});
    same([policy.policy.id, policy.policy.version], [data.policy.id, data.policy.version], label + ': shop policy');
    return {account, activity, orders, stamps, window: {month, notices: windowed.notices.length, receipts: windowed.receipts.length}};
  };
  let cut = null;
  try {
    for (const entry of index.files) {
      const {infra, agent} = await open('evaluation-' + entry.account_id), data = read(DIR + '/' + entry.file), label = entry.file, live = LIVE[entry.account_id];
      const stored = await load(infra, data, entry.virtual_now, label);
      same(require('../plugin.cjs').records(data).length, entry.records, label + ': record count of the index');
      const seen = await compare(agent, data, label);
      const ledger = await agent.call(T('ledger.get'), {id: live.ledger});
      same(ledger.entries.map(e => [e.id, e.at, e.kind, e.amount_cents]),
        data.ledger_entries.filter(e => e.order_id === live.ledger).sort(bySeq).map(e => [e.id, e.at, e.kind, e.amount_cents]), label + ': ledger of ' + live.ledger);
      const slots = await agent.call(T('slots.search'), {service_type_id: 'oil-service'});
      same([slots.slots.length > 0, slots.slots.every(s => Date.parse(s.start) > Date.parse(entry.virtual_now))], [true, true], label + ': drop-off slots ahead of the seed\'s time');
      same((await infra.call('env.snapshot')).version, stored.version, label + ': reading changed nothing');
      // The loaded records are live: one business write commits, and a reset returns to the file.
      const args = {...live.args};
      if (args.id === null) args.id = data.appointments.find(a => a.status === 'booked').id;
      const written = await agent.call(T(live.write), {...args, expected_version: stored.version, request_id: 'evaluation-write-' + entry.account_id});
      same(written.status, 'committed', label + ': ' + live.write + ' commits on the loaded records');
      const reset = await infra.call('env.reset', {expected_version: written.version});
      same([reset.status, (await infra.call('env.snapshot')).snapshot.data], ['ready', data], label + ': reset returns to the loaded file');
      seeds.push({file: DIR + '/' + entry.file, account_id: entry.account_id, sha256: entry.sha256, virtual_now: entry.virtual_now, records_loaded: entry.records,
        read_back: {vehicles: data.vehicles.length, released_orders_in_service_history: seen.orders, open_orders: seen.account.open_orders.map(o => o.id + ' ' + o.state),
          appointments: seen.account.appointments.length, notices: seen.activity.notices.length, receipts: seen.activity.receipts.length,
          first_activity_time: seen.stamps[0], last_activity_time: seen.stamps.at(-1), activity_window: seen.window,
          ledger_read: live.ledger + ': ' + ledger.entries.length + ' entries, balance ' + ledger.totals.balance_cents, slots_ahead: slots.slots.length},
        live_write: {operation: T(live.write), what: live.what, status: written.status, receipt_id: written.receipt_id}, reset: reset.status});
    }
    // A cut-off: the same account as it stood at an earlier time, generated by the same replay and loaded the same way.
    const {seedAsOf} = require('../dev/generate-evaluation.cjs');
    const earlier = seedAsOf(CUT.account_id, CUT.at), full = read(DIR + '/' + index.files.find(f => f.account_id === CUT.account_id).file);
    const {infra, agent} = await open('evaluation-cut-' + CUT.account_id), label = CUT.account_id + ' as of ' + CUT.at;
    await load(infra, earlier, CUT.at, label);
    const seen = await compare(agent, earlier, label);
    const before = r => Date.parse(r.at) <= Date.parse(CUT.at);
    same([seen.activity.notices.map(r => r.id), seen.activity.receipts.map(r => r.id)],
      [full.notices.filter(before).sort(bySeq).map(r => r.id), full.receipts.filter(before).sort(bySeq).map(r => r.id)], label + ': exactly the full history\'s records up to the cut-off');
    same(seen.stamps.every(at => Date.parse(at) <= Date.parse(CUT.at)), true, label + ': nothing dated after the cut-off');
    cut = {account_id: CUT.account_id, as_of: CUT.at, command: 'node dev/generate-evaluation.cjs --as-of ' + CUT.at + ' --account ' + CUT.account_id,
      records_loaded: require('../plugin.cjs').records(earlier).length, released_orders_in_service_history: seen.orders,
      notices: seen.activity.notices.length, receipts: seen.activity.receipts.length, last_activity_time: seen.stamps.at(-1),
      of_full_history: {notices: full.notices.length, receipts: full.receipts.length}};
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    if (!keep) fs.rmSync(state, {recursive: true, force: true});
  }
  return {
    schema: 'auto-repair-shop.evaluation-readback.v1',
    versions: {app: require('../app.json').version, runtime: require(path.join(runtimeRoot(), 'package.json')).version, core_api: require('../app.json').core_api_version},
    interface: {load: 'env.load_seed (Infra MCP connection)',
      read: ['account.get', 'vehicle.history', 'activity.list', 'ledger.get', 'policy.get', 'slots.search'].map(T).join(', ') + ' (Agent MCP connection)'},
    totals: {seeds: seeds.length, records_loaded: seeds.reduce((n, s) => n + s.records_loaded, 0),
      released_orders_read: seeds.reduce((n, s) => n + s.read_back.released_orders_in_service_history, 0),
      notices_read: seeds.reduce((n, s) => n + s.read_back.notices, 0), receipts_read: seeds.reduce((n, s) => n + s.read_back.receipts, 0), checks_passed: checks},
    seeds, cut_off: cut
  };
}

module.exports = {readback};

if (require.main === module) {
  readback().then(report => {
    const t = report.totals;
    console.log('evaluation history: ' + t.seeds + ' seeds loaded and read back on runtime ' + report.versions.runtime + ' (' + t.records_loaded + ' records, '
      + t.released_orders_read + ' past repair orders, ' + t.notices_read + ' notices and ' + t.receipts_read + ' receipts read through the Agent tools, ' + t.checks_passed + ' checks passed)');
    console.log('cut-off: ' + report.cut_off.account_id + ' as of ' + report.cut_off.as_of + ' holds ' + report.cut_off.notices + ' of ' + report.cut_off.of_full_history.notices + ' notices');
    if (process.argv.includes('--write')) {
      const file = path.join(pkg, 'evidence/dataset/readback.json');
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, JSON.stringify({...report, node: process.version}, null, 2) + '\n');
      console.log('wrote ' + path.relative(pkg, file));
    }
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
