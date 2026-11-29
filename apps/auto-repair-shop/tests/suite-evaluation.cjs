'use strict';
// The evaluation history in data/evaluation/: three accounts of one shop,
// January 2025 to December 2026. These tests read the committed files.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const time = require('../src/time.cjs');
const rec = require('../src/records.cjs');
const {fixture, EXAMPLE, refused} = require('./support.cjs');
const generator = require('../dev/generate-evaluation.cjs');
const coverage = require('../dev/coverage-report.cjs');
const history = require('../dev/evaluation-history.cjs');
const packaged = require('../dev/generate-fixtures.cjs');

const root = path.resolve(__dirname, '..');
const text = file => fs.readFileSync(path.join(root, file), 'utf8');
const read = file => JSON.parse(text(file));
const index = read('data/evaluation/index.json'), binding = read('data/evaluation/binding.json');
const seeds = index.files.map(entry => ({entry, data: read('data/evaluation/' + entry.file)}));
const stamps = data => [...data.notices, ...data.receipts].map(r => r.at);

test('Evaluation history: the committed files are what the generator writes, and the coverage report is what the files say', () => {
  assert.deepEqual(generator.drift(), [], 'run: node dev/generate-evaluation.cjs');
  assert.deepEqual(coverage.drift(), [], 'run: node dev/coverage-report.cjs');
  for (const {entry} of seeds) {
    const body = text('data/evaluation/' + entry.file);
    assert.equal(crypto.createHash('sha256').update(body).digest('hex'), entry.sha256, entry.file + ': hash of the index');
    assert.equal(Buffer.byteLength(body), entry.bytes);
  }
  const manifest = read('contribution/dataset.evaluation.json');
  assert.equal(manifest.expected_counts.records, seeds.reduce((n, s) => n + plugin.records(s.data).length, 0));
  assert.deepEqual(manifest.sources.map(s => s.kind), ['synthetic']);
});

test('Evaluation history: every seed loads at its own time, reads through the tools and holds no record dated after it', () => {
  for (const {entry, data} of seeds) {
    assert.equal(entry.virtual_now, history.CUT);
    const f = fixture({data, now: entry.virtual_now, binding});
    assert.deepEqual(f.data, data, entry.file + ': loading changes nothing');
    assert.equal(plugin.records(data).length, entry.records);
    assert.equal(rec.aheadOfClock(data, entry.virtual_now), null, entry.file + ': no record after the time it is taken at');
    const account = f.call('account.get');
    assert.deepEqual(account.vehicles.map(v => v.id), entry.vehicles);
    assert.deepEqual(account.open_orders.map(o => ({id: o.id, state: o.state})), entry.repair_orders.in_flight);
    let past = 0;
    for (const vehicle of data.vehicles) {
      const read = f.call('vehicle.history', {id: vehicle.id});
      past += read.orders.length;
      // Mileage never goes down from one visit to the next.
      const miles = read.orders.map(o => o.mileage);
      assert.deepEqual(miles, miles.slice().sort((a, b) => a - b), vehicle.id);
    }
    assert.equal(past, entry.repair_orders.released);
    const activity = f.call('activity.list');
    assert.deepEqual([activity.notices.length, activity.receipts.length], [data.notices.length, data.receipts.length]);
    assert.deepEqual(f.data, data, 'reads store nothing');
  }
});

test('Evaluation history: the packaged seed is the history of ars-amara cut at the packaged clock', () => {
  assert.deepEqual(generator.seedAsOf('ars-amara', packaged.INITIAL_TIME), read('fixtures/minimal.json'));
  // What happened next includes the proposal's example envelopes, applied as written.
  const data = seeds.find(s => s.entry.account_id === 'ars-amara').data;
  const order = data.orders.find(o => o.id === 'ro-2041'), estimate = data.estimates.find(e => e.id === 'est-2041-1');
  assert.deepEqual([order.opened_at, order.mileage, order.released_at, order.released_to],
    [EXAMPLE.checkIn.at, EXAMPLE.checkIn.payload.mileage, EXAMPLE.release.at, EXAMPLE.release.payload.released_to]);
  assert.deepEqual([estimate.issued_at, estimate.valid_until, estimate.lines.map(l => [l.id, l.amount_cents])],
    [EXAMPLE.estimate.at, EXAMPLE.estimate.payload.valid_until, EXAMPLE.estimate.payload.lines.map(l => [l.line_id, l.amount_cents])]);
  assert.ok(data.ledger_entries.some(e => e.order_id === 'ro-2041' && e.at === EXAMPLE.remittance.at && e.reference === EXAMPLE.remittance.payload.reference));
});

test('Evaluation history: a cut-off holds exactly the records up to it, and the account continues from there', () => {
  for (const {entry, data} of seeds) {
    for (const at of ['2025-06-30T18:00:00-04:00', '2025-12-31T18:00:00-05:00', '2026-06-30T18:00:00-04:00']) {
      const cut = generator.seedAsOf(entry.account_id, at), before = r => Date.parse(r.at) <= Date.parse(at);
      for (const list of ['notices', 'receipts', 'ledger_entries']) {
        assert.deepEqual(cut[list], data[list].filter(before), entry.account_id + ' ' + list + ' as of ' + at);
      }
      assert.deepEqual(cut.orders.map(o => o.id), data.orders.filter(o => Date.parse(o.opened_at) <= Date.parse(at)).map(o => o.id));
      // The calendar is the four weeks ahead of the cut, so the account can book from it.
      const f = fixture({data: cut, now: at, binding});
      const slots = f.call('slots.search', {service_type_id: 'oil-service'}).slots;
      assert.ok(slots.length > 20 && slots.every(s => Date.parse(s.start) > Date.parse(at)), entry.account_id + ' has slots ahead of ' + at);
      const vehicle = cut.vehicles.find(v => !rec.bookedAppointment(cut, v.id));
      const open = slots.find(s => s.remaining > 0);
      assert.equal(f.call('appointment.book', {vehicle_id: vehicle.id, slot_id: open.id, service_type_id: 'oil-service', concerns: 'Oil service.', stay: 'waits'}).appointment.status, 'booked');
    }
  }
  assert.throws(() => generator.seedAsOf('ars-amara', '2027-01-15T09:00:00-05:00'), /history ends/);
});

test('Evaluation history: the three accounts are customers of one shop', () => {
  const [first] = seeds;
  for (const {entry, data} of seeds) {
    assert.deepEqual([data.shop, data.policy, data.service_types], [first.data.shop, first.data.policy, first.data.service_types], entry.file);
    assert.ok(binding.accounts.some(a => a.account_id === data.account_id && a.owner_person_id === data.owner_person_id));
  }
  // Repair orders are numbered by the shop in the order vehicles arrive, whoever the customer is.
  const orders = seeds.flatMap(s => s.data.orders).sort((a, b) => Date.parse(a.opened_at) - Date.parse(b.opened_at));
  const numbers = orders.map(o => Number(o.id.slice(3)));
  assert.deepEqual(numbers, numbers.slice().sort((a, b) => a - b));
  assert.equal(new Set(numbers).size, numbers.length);
  // No ID of a vehicle, person or payment method is shared between accounts; a slot reads the same wherever it appears.
  for (const list of ['vehicles', 'authorized_persons', 'payment_methods']) {
    const ids = seeds.flatMap(s => s.data[list].map(row => row.id));
    assert.equal(new Set(ids).size, ids.length, list);
  }
  const slots = new Map();
  for (const {data} of seeds) for (const slot of data.slots) {
    if (slots.has(slot.id)) assert.deepEqual(slot, slots.get(slot.id));
    slots.set(slot.id, slot);
  }
  // Another account's records do not exist for this one.
  const amara = fixture({data: seeds[0].data, now: history.CUT, binding});
  refused(amara, () => amara.call('vehicle.history', {id: seeds[1].data.vehicles[0].id}), 'not_found');
  refused(amara, () => amara.call('order.get', {id: seeds[1].data.orders[0].id}), 'not_found');
});

test('Evaluation history: the dates cover every month of the window, are counted from the files and are all synthetic', () => {
  const r = coverage.report(), t = r.totals, zone = seeds[0].data.shop.timezone;
  assert.deepEqual([r.window, r.time_zone], [{from: '2025-01-01', to: '2026-12-31'}, zone]);
  assert.deepEqual([t.months_with_activity, t.months_in_window], [24, 24]);
  assert.ok(r.by_month.every(m => m.distinct_dates >= 2), 'every month has activity on more than one date');
  assert.deepEqual([t.unreadable_dates, t.before_the_window, t.after_the_window, t.real_records], [0, 0, 0, 0]);
  assert.equal(t.synthetic_records, t.records);
  // The count is over the actual records: the dates of every notice and receipt in the files, and nothing else.
  const fromFiles = new Set(seeds.flatMap(s => stamps(s.data)).map(at => time.localDate(at, zone)));
  assert.equal(t.distinct_dates_in_activity_lists, fromFiles.size);
  assert.equal(t.distinct_dates, new Set(r.facts.map(f => f.date)).size);
  assert.deepEqual([t.earliest, t.latest], [[...fromFiles].sort()[0], [...fromFiles].sort().at(-1)]);
  // Every dated fact names a record that is in its file.
  for (const {entry, data} of seeds) {
    const ids = new Set([...plugin.objects(data), ...data.estimates.flatMap(e => e.lines.map(l => e.id + '/' + l.id))]);
    for (const fact of r.facts.filter(f => f.file === entry.file)) assert.ok(ids.has(fact.record_id), fact.record_id);
  }
  // Scheduled dates are listed apart and are not counted: the January 2027 calendar adds no date.
  assert.ok(t.scheduled_values_not_counted > 0 && r.dates.every(date => date <= '2026-12-31'));
});
