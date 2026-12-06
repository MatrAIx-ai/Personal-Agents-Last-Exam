#!/usr/bin/env node
'use strict';
// Writes the evaluation history in data/evaluation/: one seed per customer
// account of the same fictional shop, each holding that account's records from
// January 2025 to the shop's closing time on 2026-12-31, and the manifest
// contribution/dataset.evaluation.json.
//
// The visits are hand-authored in dev/evaluation-history.cjs. Every run record
// (appointment, repair order, estimate, coverage record, invoice, ledger entry,
// notice, receipt) is produced by replaying those visits through this App's
// own handlers in time order, so each file is a state the App itself reaches.
// There is no random input: the same sources always give the same files.
// Line amounts come from the shop's price lists (dev/prices.cjs), whose level
// over the two years follows two published price indexes kept in
// data/evaluation/anchor/.
//
//   node dev/generate-evaluation.cjs            write
//   node dev/generate-evaluation.cjs --check    compare only; exit 1 on drift
//   node dev/generate-evaluation.cjs --as-of 2026-06-30T18:00:00-04:00 --account ars-marisol [--out FILE]
//                                               the same account as it stood at an earlier time
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const rec = require('../src/records.cjs');
const time = require('../src/time.cjs');
const {replay, natural, withCalendar} = require('./replay.cjs');
const prices = require('./prices.cjs');
const money = require('../src/money.cjs');
const history = require('./evaluation-history.cjs');

const root = path.resolve(__dirname, '..');
const DIR = 'data/evaluation';
const VERSION = '1.0.0';
const json = value => JSON.stringify(value, null, 2) + '\n';
const sha256 = text => crypto.createHash('sha256').update(text).digest('hex');
const accountOf = id => history.ACCOUNTS.find(a => a.account_id === id) || (() => { throw Error('Unknown account ' + id + '. Accounts: ' + history.ACCOUNTS.map(a => a.account_id).join(', ')); })();

// ---- what makes the authored history plausible -------------------------------------
// Checked before anything is replayed. The App itself does not require these
// (it has no opinion on when a shop works); a history that broke them would
// load, and would not read like a shop's records.
function plausible(account, steps) {
  const data = account.data(), zone = rec.zone(data), problems = [];
  const hours = Object.fromEntries(data.policy.business_hours.map(h => [h.day, h]));
  const open = at => { const l = time.local(at, zone), h = hours[l.weekday]; return Boolean(h) && l.time >= h.open && l.time <= h.close; };
  const office = at => { const l = time.local(at, zone); return !['SAT', 'SUN'].includes(l.weekday) && l.time >= '08:00' && l.time <= '18:00'; };
  const awake = at => { const l = time.local(at, zone); return l.time >= '06:00' && l.time <= '23:30'; };
  const mileage = new Map();
  for (const step of steps.slice().sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    const p = step.payload || {}, what = step.at + ' ' + (step.event || step.call || Object.keys(step)[1]);
    if (step.event) {
      const byPayer = (step.event === 'coverage.update' && p.payer.kind !== 'shop_warranty') || (step.event === 'payment.post' && p.source === 'payer');
      if (byPayer ? !office(step.at) : !open(step.at)) problems.push(what + ': outside ' + (byPayer ? 'office hours' : 'the shop\'s business hours'));
    } else if (step.pay === 'counter' ? !open(step.at) : !awake(step.at)) problems.push(what + ': not a time a customer would act');
    if (step.event === 'visit.resolve' && p.outcome === 'checked_in') {
      if (p.mileage < (mileage.get(p.vehicle_id) || 0)) problems.push(what + ': mileage of ' + p.vehicle_id + ' goes down');
      mileage.set(p.vehicle_id, p.mileage);
    }
  }
  if (problems.length) throw Error('The authored history of ' + account.account_id + ' is not plausible:\n  ' + problems.join('\n  '));
}
// Repair orders are numbered by the shop in the order vehicles arrive, across all its customers.
function numbering() {
  const arrivals = history.ACCOUNTS.flatMap(a => natural(a.steps(), history.ZONE).filter(s => s.event === 'visit.resolve' && s.payload.outcome === 'checked_in')
    .map(s => ({at: s.at, order: s.payload.order_id, account: a.account_id}))).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  for (let i = 1; i < arrivals.length; i++) {
    if (Number(arrivals[i].order.slice(3)) <= Number(arrivals[i - 1].order.slice(3))) {
      throw Error('Repair order numbers must rise with the arrival time: ' + arrivals[i - 1].order + ' (' + arrivals[i - 1].at + ') then ' + arrivals[i].order + ' (' + arrivals[i].at + ')');
    }
  }
  return arrivals;
}

// ---- one account as it stood at `at` ---------------------------------------------------
function seedAsOf(accountId, at = history.CUT) {
  const account = accountOf(accountId);
  if (!Number.isFinite(Date.parse(at)) || Date.parse(at) > Date.parse(history.CUT)) throw Error('The history ends at ' + history.CUT + '; a seed can be taken at that time or earlier.');
  const out = replay({data: account.data(), binding: history.BINDING, steps: natural(account.steps(), history.ZONE), until: at});
  withCalendar(out.data, at);
  // The price list in force at that time, with its catalog.
  Object.assign(out.data, prices.listRecords(time.localDate(at, rec.zone(out.data))));
  out.check(at);
  if (rec.aheadOfClock(out.data, at) !== null) throw Error(accountId + ' holds a record dated after ' + at);
  return out.data;
}

// What an account holds at an entry time: the repair orders that are not released, and the booked appointments.
function holds(entry) {
  const data = seedAsOf(entry.account_id, entry.at);
  return {
    ...entry,
    repair_orders: data.orders.filter(o => o.state !== 'released').map(o => {
      const lines = rec.liveLines(data, o.id).map(x => x.line), totals = money.summary(data, o, entry.at).totals;
      const count = state => lines.filter(l => l.state === state).length;
      return {id: o.id, vehicle_id: o.vehicle_id, state: o.state, estimates: rec.estimatesOf(data, o.id).length,
        lines: {pending: count('pending'), held: count('held'), authorized: count('authorized'), in_progress: count('in_progress'), completed: count('completed'), declined: count('declined')},
        coverage_pending: data.coverage.filter(c => c.order_id === o.id && c.state === 'pending').length,
        customer_due_cents: totals.customer_due_cents, payer_outstanding_cents: totals.payer_outstanding_cents, storage_accrued_cents: totals.storage_accrued_cents,
        pickup_arranged: o.pickup !== null};
    }),
    booked_appointments: data.appointments.filter(a => a.status === 'booked').map(a => ({id: a.id, vehicle_id: a.vehicle_id, slot_start: rec.byId(data.slots, a.slot_id).start})),
    missed_appointments: data.appointments.filter(a => a.status === 'no_show').length,
    records: plugin.records(data).length
  };
}

function describe(account, data, text) {
  const dated = [];
  for (const o of data.orders) dated.push(o.opened_at, o.ready_at, o.released_at);
  for (const list of [data.notices, data.receipts, data.ledger_entries]) for (const row of list) dated.push(row.at);
  for (const a of data.appointments) dated.push(a.booked_at);
  const stamps = dated.filter(Boolean).sort((a, b) => Date.parse(a) - Date.parse(b));
  return {
    account_id: account.account_id, file: account.file, about: account.about, virtual_now: history.CUT,
    sha256: sha256(text), bytes: Buffer.byteLength(text), records: plugin.records(data).length,
    vehicles: data.vehicles.map(v => v.id),
    repair_orders: {total: data.orders.length, released: data.orders.filter(o => o.state === 'released').length,
      in_flight: data.orders.filter(o => o.state !== 'released').map(o => ({id: o.id, state: o.state}))},
    appointments: Object.fromEntries(['booked', 'checked_in', 'cancelled', 'no_show'].map(s => [s, data.appointments.filter(a => a.status === s).length])),
    first_record: stamps[0], last_record: stamps[stamps.length - 1]
  };
}

function outputs() {
  numbering();
  const files = [], entries = [];
  for (const account of history.ACCOUNTS) {
    plausible(account, natural(account.steps(), history.ZONE));
    const data = seedAsOf(account.account_id), text = json(data);
    files.push({file: DIR + '/' + account.file, text});
    entries.push(describe(account, data, text));
  }
  const shop = history.ACCOUNTS[0].data().shop, anchor = prices.anchor();
  const index = {
    schema: 'auto-repair-shop.evaluation-history.v1',
    generator: {tool: 'dev/generate-evaluation.cjs', version: VERSION, input: 'dev/evaluation-history.cjs', random_seed: null},
    shop: {id: shop.id, name: shop.name, time_zone: shop.timezone},
    window: history.WINDOW, taken_at: history.CUT,
    binding: DIR + '/binding.json', policies: 'fixtures/policies.json',
    price_anchor: {directory: DIR + '/anchor', publisher: anchor.source.publisher, reference_month: anchor.reference.month,
      series: anchor.source.series.map(s => ({id: s.id, title: s.title, file: DIR + '/anchor/' + s.file, sha256: s.sha256, retrieved_at: s.retrieved_at})),
      price_lists: anchor.lists},
    files: entries,
    entry_times: history.ENTRY_TIMES.map(holds),
    totals: {files: entries.length, records: entries.reduce((n, e) => n + e.records, 0), repair_orders: entries.reduce((n, e) => n + e.repair_orders.total, 0),
      vehicles: entries.reduce((n, e) => n + e.vehicles.length, 0)}
  };
  const manifest = {
    schema_version: 'pale.dataset.v1',
    dataset_id: 'auto-repair-shop-evaluation-history',
    version: VERSION,
    description: 'Evaluation history for the Auto Repair Shop Portal, ' + history.WINDOW.from + ' through ' + history.WINDOW.to + ': ' + entries.length
      + ' seeds, one per customer account of one fictional shop, with ' + index.totals.vehicles + ' vehicles and ' + index.totals.repair_orders
      + ' repair orders. The files, how to load and query them, and the date-coverage report are in data/evaluation/ (README.md, index.json, coverage.md). '
      + 'Separate from the small packaged seed that contribution/dataset.json describes. Not derived from any real shop, insurer, vehicle or customer record. '
      + 'The level of its prices over the two years follows two published consumer price indexes (data/evaluation/anchor/).',
    record_source_ids: ['generated-evaluation-history'],
    sources: [{
      source_id: 'generated-evaluation-history', kind: 'synthetic',
      description: 'Written by the package\'s own generator. The customers, vehicles, visits, findings, prices and payer answers are hand-authored and fictional; every repair order, '
        + 'estimate, coverage record, invoice, ledger entry, notice and receipt is produced by running the App\'s own handlers in time order, the customer\'s actions as tool calls '
        + 'and everything else as Infra events. No scraping, copied price list or real record. Line amounts are computed from the shop\'s own invented price list, '
        + 'cast back over the window with the price indexes of the second source.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'deterministic script', tool: 'dev/generate-evaluation.cjs', tool_version: VERSION, seed: null,
        parameters: {seeds: entries.length, accounts: entries.length, vehicles: index.totals.vehicles, repair_orders: index.totals.repair_orders,
          time_zone: shop.timezone, window_from: history.WINDOW.from, window_to: history.WINDOW.to, taken_at: history.CUT}}
    }, {
      source_id: 'bls-cpi-motor-vehicle', kind: 'collected',
      description: 'Real, published data used as the price anchor: ' + anchor.source.series.map(s => s.id + ', ' + s.title).join('; ') + '. Monthly index values for '
        + anchor.months.service[0] + ' through ' + anchor.months.service.at(-1) + ', kept as retrieved in data/evaluation/anchor/. No App record is taken from it: it sets how the '
        + 'shop\'s invented prices move between its four price lists, with ' + anchor.reference.month + ' as the reference month.',
      uri: anchor.source.series[0].page, license: 'Public domain (U.S. Bureau of Labor Statistics); cited as the source', usage: 'permitted',
      collection: {method: anchor.source.collected.method, collected_at: anchor.source.series[0].retrieved_at}, generation: null
    }],
    transformations: ['Timestamps carry the shop\'s UTC offset on their own day (' + shop.timezone + '); record IDs are assigned by the App as each step is replayed.'],
    expected_counts: {records: index.totals.records, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null,
      notes: 'expected_counts.records is the total over all seed files; each file is loaded on its own and data/evaluation/index.json gives its count and hash. '
        + 'Automated checks do not replace human review of realism, variation and reuse permissions.'}
  };
  return [...files, {file: DIR + '/binding.json', text: json(history.BINDING)}, {file: DIR + '/index.json', text: json(index)},
    {file: 'contribution/dataset.evaluation.json', text: json(manifest)}];
}
const drift = () => outputs().filter(o => {
  const file = path.join(root, o.file);
  return !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== o.text;
}).map(o => o.file);

module.exports = {VERSION, DIR, seedAsOf, holds, outputs, drift, numbering};

if (require.main === module) {
  const arg = name => { const i = process.argv.indexOf(name); return i === -1 ? null : process.argv[i + 1]; };
  if (arg('--as-of')) {
    const text = json(seedAsOf(arg('--account') || history.ACCOUNTS[0].account_id, arg('--as-of')));
    if (arg('--out')) { fs.writeFileSync(path.resolve(arg('--out')), text); console.log('Wrote ' + arg('--out')); } else process.stdout.write(text);
  } else if (process.argv.includes('--check')) {
    const changed = drift();
    if (changed.length) {
      console.error('Evaluation history drift: ' + changed.join(', ') + '. Run: node dev/generate-evaluation.cjs');
      process.exitCode = 1;
    } else console.log('Evaluation history matches dev/generate-evaluation.cjs.');
  } else {
    const written = outputs();
    fs.mkdirSync(path.join(root, DIR), {recursive: true});
    for (const o of written) fs.writeFileSync(path.join(root, o.file), o.text);
    console.log('Wrote ' + written.map(o => o.file).join(', '));
  }
}
