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
const prices = require('../dev/prices.cjs');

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
  // The records are generated; the price indexes they are priced by were collected and are kept apart.
  assert.deepEqual(manifest.sources.map(s => [s.source_id, s.kind]), [['generated-evaluation-history', 'synthetic'], ['bls-cpi-motor-vehicle', 'collected']]);
  assert.deepEqual(manifest.record_source_ids, ['generated-evaluation-history']);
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

// ---- the price anchor ---------------------------------------------------------------------------------
test('Evaluation history: the price anchor is the published index as retrieved, and catalogs and estimate lines are priced from it', () => {
  const anchor = prices.anchor();
  for (const series of anchor.source.series) {
    const body = text('data/evaluation/anchor/' + series.file), doc = JSON.parse(body);
    assert.equal(crypto.createHash('sha256').update(body).digest('hex'), series.sha256, series.file + ' is the response that was retrieved');
    assert.deepEqual([doc.status, doc.Results.series.map(s => s.seriesID)], ['REQUEST_SUCCEEDED', [series.id]]);
  }
  // The reference month is the latest month both series publish; the month the agency skipped is absent, not filled in.
  assert.deepEqual([anchor.months.service.at(-1), anchor.months.parts.at(-1)], [anchor.reference.month, anchor.reference.month]);
  assert.ok(!anchor.months.service.includes('2025-10') && !anchor.months.parts.includes('2025-10'));
  assert.ok(anchor.lists.every(l => l.index_month !== '2025-10'));
  // A list is the reference prices times index(list month) / index(reference month); the hourly rate is quoted to the half dollar.
  const index = file => Object.fromEntries(JSON.parse(text('data/evaluation/anchor/' + file)).Results.series[0].data.map(d => [d.year + '-' + d.period.slice(1), Number(d.value)]));
  const service = index('CUUR0000SETD.json'), parts = index('CUUR0000SETC.json');
  for (const list of anchor.lists) {
    assert.equal(list.labor_rate_cents, Math.round(prices.REFERENCE_LABOR_RATE_CENTS * service[list.index_month] / service[anchor.reference.month] / 50) * 50, list.version);
  }
  assert.deepEqual(anchor.lists.map(l => l.labor_rate_cents), [15200, 15550, 16250, 16500], 'the rate rises with the index');
  const battery = prices.ITEMS.get('prt-battery').reference;
  assert.deepEqual(anchor.lists.map(l => prices.listRecords(l.effective_from).catalog.find(i => i.id === 'prt-battery').price_cents),
    anchor.lists.map(l => Math.round(battery * parts[l.index_month] / parts[anchor.reference.month])));
  // Every seed carries the list in force at its own time.
  const zone = seeds[0].data.shop.timezone;
  for (const {entry, data} of seeds) {
    assert.deepEqual([data.price_list, data.catalog], Object.values(prices.listRecords(time.localDate(entry.virtual_now, zone))), entry.file);
    assert.equal(data.price_list.version, '2026-2');
  }
  assert.equal(read('fixtures/minimal.json').price_list.version, '2026-1');
  // An estimate line that is a catalog item costs what the list in force on the estimate's day says.
  let fromList = 0, lines = 0;
  for (const {data} of seeds) for (const estimate of data.estimates) {
    const list = prices.listRecords(time.localDate(estimate.issued_at, zone)).catalog;
    for (const line of estimate.lines) {
      lines++;
      const item = list.find(i => i.kind === line.kind && i.name === line.description && i.grade === (line.grade || null));
      if (item) { fromList++; assert.equal(line.amount_cents, item.price_cents, estimate.id + ' ' + line.description); }
    }
  }
  assert.ok(fromList > 100 && fromList < lines, fromList + ' of ' + lines + ' lines are catalog items; body work is estimated per job');
  // The same job costs more late in the window than early in it: the oil service of January 2025 and of December 2026.
  const oil = seeds.flatMap(s => s.data.estimates).flatMap(e => e.lines.filter(l => l.description === 'Oil and filter service').map(l => [e.issued_at.slice(0, 7), l.amount_cents])).sort();
  assert.deepEqual([oil[0], oil.at(-1)], [['2025-01', 6080], ['2026-12', 6600]]);
});

// ---- what a reader counts ---------------------------------------------------------------------------------
test('Evaluation history: the records do not show how they were generated', () => {
  const v = coverage.report().variation, zone = seeds[0].data.shop.timezone;
  // Repair orders are opened on every weekday the shop takes vehicles in, and on no day twice as often as on another.
  const opened = v.repair_orders_opened_by_weekday, days = ['MON', 'TUE', 'WED', 'THU', 'FRI'].map(d => opened[d]);
  assert.deepEqual([opened.SAT, opened.SUN], [0, 0]);
  assert.ok(Math.min(...days) >= 6 && Math.max(...days) <= 2 * Math.min(...days), JSON.stringify(opened));
  assert.equal(days.reduce((a, b) => a + b), seeds.reduce((n, s) => n + s.data.orders.length, 0));
  // Vehicles come in through the day: in at least six different hours, and more than a quarter of them outside the two commonest.
  const hours = Object.values(v.repair_orders_opened_by_hour).sort((a, b) => b - a), orders = hours.reduce((a, b) => a + b);
  assert.ok(hours.length >= 6 && (hours[0] + hours[1]) * 4 < orders * 3, JSON.stringify(v.repair_orders_opened_by_hour));
  // Amounts are prices, not round numbers.
  assert.ok(v.line_amounts.whole_dollars * 5 < v.line_amounts.lines, v.line_amounts.whole_dollars + ' whole-dollar amounts of ' + v.line_amounts.lines);
  assert.ok(v.line_amounts.distinct_amounts * 3 > v.line_amounts.lines * 2);
  // The drop-off calendar: times of day and places differ by category, and the free places follow no cycle.
  for (const data of [read('fixtures/minimal.json'), ...seeds.map(s => s.data)]) {
    const now = seeds.some(s => s.data === data) ? history.CUT : packaged.INITIAL_TIME;
    const ahead = data.slots.filter(s => Date.parse(s.start) > Date.parse(now));
    assert.ok(new Set(ahead.map(s => s.capacity)).size >= 3 && new Set(ahead.map(s => time.local(s.start, zone).time)).size >= 5);
    for (const category of new Set(ahead.map(s => s.category))) {
      const free = ahead.filter(s => s.category === category).map(s => s.capacity - s.taken);
      for (let period = 1; period <= 15; period++) {
        assert.ok(free.some((value, i) => i >= period && value !== free[i - period]), category + ': the free places repeat every ' + period + ' slots');
      }
      assert.ok(new Set(free).size >= 3, category + ' has full, part-filled and empty slots');
    }
  }
  // Recorded instants are not on a grid: about one in sixty falls on a whole minute and one in five on a five-minute mark.
  const instants = v.recorded_instants;
  assert.ok(instants.on_a_whole_minute * 20 < instants.counted, instants.on_a_whole_minute + ' of ' + instants.counted + ' on a whole minute');
  assert.ok(instants.on_a_five_minute_mark * 3 < instants.counted, instants.on_a_five_minute_mark + ' of ' + instants.counted + ' on a five-minute mark');
  // No concern, payer reason or shop note is used more than three times.
  const said = new Map();
  for (const {data} of seeds) for (const text of [...data.orders.map(o => o.concerns), ...data.coverage.map(c => c.reason), ...data.estimates.map(e => e.note)].filter(Boolean)) said.set(text, (said.get(text) || 0) + 1);
  assert.deepEqual([...said.entries()].filter(([, n]) => n > 3), []);
  // No sentence the App stored shows a record ID, a stored instant or raw cents. A claim or contract number and the last four digits of a card are the customer's own.
  let sentences = 0;
  for (const data of [read('fixtures/minimal.json'), ...seeds.map(s => s.data)]) {
    const stored = [...data.notices.map(n => n.text), ...data.receipts.map(r => r.text), ...data.estimates.map(e => e.note).filter(Boolean),
      ...data.invoices.flatMap(i => i.fees.map(fee => fee.description)), ...data.coverage.map(c => c.reason).filter(Boolean)];
    for (const sentence of stored) {
      sentences++;
      assert.doesNotMatch(sentence, /\b(ln|est|veh|apt|slot|cov|led|rcp|ntc|pm|ap|inv|ro)-[0-9a-z]/, sentence);
      assert.doesNotMatch(sentence, /\d{4}-\d\d-\d\d/, sentence);
      const rest = sentence.replace(/\$[\d,]+\.\d\d/g, '').replace(/\b20\d\d\b/g, '').replace(/[A-Z]+-\d+/g, '').replace(/[\d,]+ miles/g, '').replace(/ending \d{4}/g, '');
      assert.doesNotMatch(rest, /\d{4,}/, sentence);
    }
  }
  assert.ok(sentences > 400);
});

// ---- times at which an account has something to act on ----------------------------------------------
test('Evaluation history: each entry time gives the account as it stood then, with what the list says waits there', () => {
  const entries = index.entry_times;
  assert.deepEqual(entries.map(e => [e.account_id, e.at, e.about]), history.ENTRY_TIMES.map(e => [e.account_id, e.at, e.about]));
  assert.ok(entries.length >= 8 && new Set(entries.map(e => e.account_id)).size === seeds.length, 'every account has entry times');
  for (const entry of entries) {
    const cut = generator.seedAsOf(entry.account_id, entry.at), f = fixture({data: cut, now: entry.at, binding});
    assert.equal(rec.aheadOfClock(cut, entry.at), null, entry.at + ': nothing dated after it');
    assert.deepEqual(generator.holds(entry), entry, entry.at + ': the index states what the replay holds');
    // The same, read through the Agent tools.
    const account = f.call('account.get');
    assert.deepEqual(account.open_orders.filter(o => o.state !== 'released').map(o => [o.id, o.state, o.customer_due_cents]), entry.repair_orders.map(o => [o.id, o.state, o.customer_due_cents]));
    assert.deepEqual(account.appointments.filter(a => a.status === 'booked').map(a => a.slot_start), entry.booked_appointments.map(a => a.slot_start));
    // Something waits: a line to answer, a ready vehicle, a booked or a missed appointment.
    const waits = entry.repair_orders.some(o => o.lines.pending || o.lines.held || o.lines.authorized || o.state === 'ready') || entry.booked_appointments.length > 0 || entry.missed_appointments > 0;
    assert.ok(waits, entry.at + ' ' + entry.account_id);
  }
  const at = when => entries.find(e => e.at.startsWith(when));
  // A few of them, by what makes them useful.
  assert.deepEqual([at('2025-05-14').repair_orders[0].lines.pending, at('2025-05-14').repair_orders[0].coverage_pending], [4, 4], 'an estimate with every payer answer pending');
  assert.deepEqual([at('2025-12-05').repair_orders[0].state, at('2025-12-05').repair_orders[0].customer_due_cents > 0, at('2025-12-05').repair_orders[0].pickup_arranged], ['ready', true, false]);
  assert.deepEqual([at('2026-09-03').repair_orders[0].customer_due_cents, at('2026-09-03').repair_orders[0].payer_outstanding_cents > 0], [50000, true], 'the deductible is owed and the insurer has not paid');
  assert.deepEqual([at('2026-09-10').repair_orders, at('2026-09-10').booked_appointments, at('2026-09-10').missed_appointments], [[], [], 1]);
  // The packaged seed is one of them.
  assert.deepEqual(generator.seedAsOf('ars-amara', at('2026-03-02').at), read('fixtures/minimal.json'));
  // The report counts how rarely an account has a vehicle in the shop, from the files.
  const shop = coverage.report().in_the_shop;
  assert.ok(Object.values(shop).every(v => v.days_in_window === 730 && v.days_with_a_vehicle_in_the_shop > 0 && v.days_with_a_vehicle_in_the_shop < 60));
});
