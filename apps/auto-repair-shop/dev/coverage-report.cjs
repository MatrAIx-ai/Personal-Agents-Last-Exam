#!/usr/bin/env node
'use strict';
// Counts the dates of the evaluation history from the seed files themselves
// and writes data/evaluation/coverage.md, coverage.json and coverage-facts.csv.
//
//   node dev/coverage-report.cjs           write
//   node dev/coverage-report.cjs --check   compare only; exit 1 on drift
//
// What is counted: a calendar date, in the shop's time zone, on which
// something happened (a field listed in OCCURRED). A date counts once however
// many records, fields, accounts or files fall on it. Dates that only say when
// something is due, planned or allowed (SCHEDULED) are listed and not counted.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const time = require('../src/time.cjs');
const prices = require('./prices.cjs');

const root = path.resolve(__dirname, '..');
const DIR = path.join(root, 'data/evaluation');
const json = value => JSON.stringify(value, null, 2) + '\n';
const sha256 = text => crypto.createHash('sha256').update(text).digest('hex');
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/;

// The authoritative date fields of each source, with who acted. `rows` yields
// [record ID, timestamp] pairs for one seed.
const each = (list, pick) => list.flatMap(row => pick(row).map(value => [row.id, value]));
const lines = data => data.estimates.flatMap(e => e.lines.map(line => ({...line, id: e.id + '/' + line.id})));
const closedBy = a => a.status === 'cancelled' ? 'customer' : 'shop';
const OCCURRED = [
  {source: 'appointments', field: 'appointments[].booked_at', actor: 'customer', rows: d => each(d.appointments, a => [a.booked_at])},
  {source: 'appointments', field: 'appointments[].history[].replaced_at', actor: 'customer', rows: d => each(d.appointments, a => a.history.map(h => h.replaced_at))},
  {source: 'appointments', field: 'appointments[].arrived_at', actor: 'shop', rows: d => each(d.appointments, a => [a.arrived_at])},
  {source: 'appointments', field: 'appointments[].closed_at (cancelled)', actor: 'customer', rows: d => each(d.appointments.filter(a => closedBy(a) === 'customer'), a => [a.closed_at])},
  {source: 'appointments', field: 'appointments[].closed_at (no show)', actor: 'shop', rows: d => each(d.appointments.filter(a => closedBy(a) === 'shop'), a => [a.closed_at])},
  {source: 'repair orders', field: 'orders[].opened_at', actor: 'shop', rows: d => each(d.orders, o => [o.opened_at])},
  {source: 'repair orders', field: 'orders[].ready_at', actor: 'shop', rows: d => each(d.orders, o => [o.ready_at])},
  {source: 'repair orders', field: 'orders[].released_at', actor: 'shop', rows: d => each(d.orders, o => [o.released_at])},
  {source: 'repair orders', field: 'orders[].pickup.set_at', actor: 'customer', rows: d => each(d.orders, o => [o.pickup && o.pickup.set_at])},
  {source: 'repair orders', field: 'orders[].fees[].at', actor: 'customer', rows: d => each(d.orders, o => o.fees.map(f => f.at))},
  {source: 'estimates', field: 'estimates[].issued_at', actor: 'shop', rows: d => each(d.estimates, e => [e.issued_at])},
  {source: 'estimates', field: 'estimates[].lines[].decisions[].at', actor: 'customer', rows: d => each(lines(d), l => l.decisions.map(x => x.at))},
  {source: 'estimates', field: 'estimates[].lines[].started_at', actor: 'shop', rows: d => each(lines(d), l => [l.started_at])},
  {source: 'estimates', field: 'estimates[].lines[].completed_at', actor: 'shop', rows: d => each(lines(d), l => [l.completed_at])},
  {source: 'coverage', field: 'coverage[].requested_at', actor: 'customer', rows: d => each(d.coverage, c => [c.requested_at])},
  {source: 'coverage', field: 'coverage[].history[].at (payer or shop answer)', actor: 'payer', rows: d => each(d.coverage, c => c.history.filter(h => h.event_id !== null).map(h => h.at))},
  {source: 'invoices', field: 'invoices[].issued_at', actor: 'shop', rows: d => each(d.invoices, i => [i.issued_at])},
  {source: 'ledger', field: 'ledger_entries[].at (customer)', actor: 'customer', rows: d => each(d.ledger_entries.filter(e => e.source === 'customer'), e => [e.at])},
  {source: 'ledger', field: 'ledger_entries[].at (payer)', actor: 'payer', rows: d => each(d.ledger_entries.filter(e => e.source === 'payer'), e => [e.at])},
  {source: 'ledger', field: 'ledger_entries[].at (shop charge)', actor: 'shop', rows: d => each(d.ledger_entries.filter(e => e.source === 'shop'), e => [e.at])},
  {source: 'activity: notices', field: 'notices[].at', actor: 'shop', rows: d => each(d.notices, n => [n.at])},
  {source: 'activity: receipts', field: 'receipts[].at', actor: 'customer', rows: d => each(d.receipts, r => [r.at])}
];
const SCHEDULED = [
  {field: 'slots[].start', rows: d => each(d.slots, s => [s.start])},
  {field: 'estimates[].valid_until', rows: d => each(d.estimates, e => [e.valid_until])},
  {field: 'estimates[].respond_by', rows: d => each(d.estimates, e => [e.respond_by])},
  {field: 'estimates[].lines[].part.eta', rows: d => each(lines(d), l => [l.part && l.part.eta])},
  {field: 'orders[].promise_time', rows: d => each(d.orders, o => [o.promise_time])},
  {field: 'orders[].pickup.time', rows: d => each(d.orders, o => [o.pickup && o.pickup.time])}
];

function report() {
  const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8'));
  const zone = index.shop.time_zone, {from, to} = index.window;
  const facts = [], unreadable = [], files = [];
  let records = 0, scheduled = 0;
  const scheduledDates = new Set();
  // Counted for the section on variation: when repair orders were opened, what lines cost, and the calendar ahead.
  const openedOn = Object.fromEntries(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map(d => [d, 0])), amounts = [], ahead = new Map();
  // What the visits contain, and on how many days of the window an account has a vehicle in the shop.
  const contents = {repair_orders: 0, with_a_third_party_payer: 0, with_a_shop_warranty_request: 0, with_a_declined_line: 0, with_a_supplement: 0, with_storage_charged: 0,
    with_a_restocking_fee: 0, collected_by_another_person: 0, diagnosis_visits: 0, with_none_of_these: 0,
    appointments: {booked_in_all: 0, kept: 0, moved: 0, cancelled: 0, missed: 0}, repair_orders_that_arrived_on_an_appointment: 0};
  const inShop = {}, openedAt = {};
  for (const entry of index.files) {
    const text = fs.readFileSync(path.join(DIR, entry.file), 'utf8'), data = JSON.parse(text);
    const count = plugin.records(data).length;
    records += count;
    for (const order of data.orders) {
      const at = time.local(order.opened_at, zone), hour = at.time.slice(0, 2) + ':00';
      openedOn[at.weekday]++;
      openedAt[hour] = (openedAt[hour] || 0) + 1;
    }
    for (const o of data.orders) {
      const estimates = data.estimates.filter(e => e.order_id === o.id), coverage = data.coverage.filter(c => c.order_id === o.id);
      const marks = {
        with_a_third_party_payer: coverage.some(c => c.payer.kind !== 'shop_warranty'), with_a_shop_warranty_request: coverage.some(c => c.payer.kind === 'shop_warranty'),
        with_a_supplement: estimates.some(e => e.kind !== 'initial'), with_storage_charged: data.ledger_entries.some(e => e.order_id === o.id && e.kind === 'storage'),
        with_a_restocking_fee: o.fees.length > 0, collected_by_another_person: Boolean(o.released_to) && o.released_to !== 'account_holder'};
      contents.repair_orders++;
      for (const [key, yes] of Object.entries(marks)) if (yes) contents[key]++;
      if (!Object.values(marks).some(Boolean)) contents.with_none_of_these++;
      if (estimates.some(e => e.lines.some(l => l.state === 'declined'))) contents.with_a_declined_line++;
      if ((data.service_types.find(s => s.id === o.service_type_id) || {}).diagnostic) contents.diagnosis_visits++;
      if (o.appointment_id) contents.repair_orders_that_arrived_on_an_appointment++;
    }
    for (const a of data.appointments) {
      contents.appointments.booked_in_all++;
      if (a.status === 'checked_in') contents.appointments.kept++;
      if (a.status === 'cancelled') contents.appointments.cancelled++;
      if (a.status === 'no_show') contents.appointments.missed++;
      if (a.history.length) contents.appointments.moved++;
    }
    // Days of the window on which, at noon at the shop, a repair order of this account is not yet released.
    let days = 0, open = 0;
    for (let day = from; day <= to; day = time.addDays(day, 1)) {
      days++;
      const noon = Date.parse(day + 'T17:00:00Z');
      if (data.orders.some(o => Date.parse(o.opened_at) <= noon && (!o.released_at || Date.parse(o.released_at) > noon))) open++;
    }
    inShop[entry.account_id] = {days_with_a_vehicle_in_the_shop: open, days_in_window: days};
    for (const estimate of data.estimates) for (const line of estimate.lines) amounts.push(line.amount_cents);
    for (const slot of data.slots) if (Date.parse(slot.start) > Date.parse(index.taken_at)) ahead.set(slot.id, slot);
    files.push({file: 'data/evaluation/' + entry.file, account_id: entry.account_id, sha256: sha256(text), records: count});
    for (const spec of OCCURRED) {
      for (const [id, value] of spec.rows(data)) {
        if (value === null || value === undefined || value === false) continue;
        if (typeof value !== 'string' || !ISO.test(value) || !Number.isFinite(Date.parse(value))) { unreadable.push({file: entry.file, record_id: id, field: spec.field, value}); continue; }
        const date = time.localDate(value, zone);
        facts.push({file: entry.file, account: entry.account_id, source: spec.source, field: spec.field, actor: spec.actor, record_id: id, timestamp: value, date,
          scope: date < from ? 'before the window' : date > to ? 'after the window' : 'counted'});
      }
    }
    for (const spec of SCHEDULED) {
      for (const [, value] of spec.rows(data)) if (value) { scheduled++; scheduledDates.add(time.localDate(value, zone)); }
    }
  }
  facts.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp) || a.file.localeCompare(b.file) || a.field.localeCompare(b.field) || a.record_id.localeCompare(b.record_id));
  const counted = facts.filter(f => f.scope === 'counted');
  const distinct = list => new Set(list.map(f => f.date));
  const dates = [...distinct(counted)].sort();
  // Per month.
  const months = [];
  for (let month = from.slice(0, 7); month <= to.slice(0, 7);) {
    const inMonth = counted.filter(f => f.date.startsWith(month));
    months.push({month, distinct_dates: distinct(inMonth).size, facts: inMonth.length,
      by_actor: Object.fromEntries(['customer', 'shop', 'payer'].map(a => [a, inMonth.filter(f => f.actor === a).length])),
      accounts: [...new Set(inMonth.map(f => f.account))].sort(),
      repair_orders_opened: inMonth.filter(f => f.field === 'orders[].opened_at').length});
    const [y, m] = month.split('-').map(Number);
    month = m === 12 ? (y + 1) + '-01' : y + '-' + String(m + 1).padStart(2, '0');
  }
  // Stretches of days with nothing recorded, from the first day of the window to the last.
  const gaps = [];
  let previous = time.addDays(from, -1);
  for (const date of [...dates, time.addDays(to, 1)]) {
    const empty = time.daysBetween(previous, date) - 1;
    if (empty >= 14) gaps.push({from: time.addDays(previous, 1), to: time.addDays(date, -1), days: empty});
    previous = date;
  }
  const weekdays = Object.fromEntries(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map(d => [d, 0]));
  for (const date of dates) weekdays[time.local(date + 'T12:00:00Z', 'UTC').weekday]++;
  const group = key => Object.fromEntries([...new Set(counted.map(f => f[key]))].sort().map(value => {
    const list = counted.filter(f => f[key] === value);
    return [value, {facts: list.length, distinct_dates: distinct(list).size, earliest: list[0].date, latest: list[list.length - 1].date}];
  }));
  const readable = counted.filter(f => f.source.startsWith('activity'));
  // ---- variation ----
  const tally = list => { const out = new Map(); for (const v of list) out.set(v, (out.get(v) || 0) + 1); return out; };
  const repeated = [...tally(amounts).entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const calendar = [...ahead.values()].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const categories = [...new Set(calendar.map(s => s.category))].sort();
  // Recorded instants: how many fall on a whole minute and on a five-minute mark.
  const seconds = counted.filter(f => f.timestamp.slice(17, 19) === '00').length, fiveMinute = counted.filter(f => Number(f.timestamp.slice(14, 16)) % 5 === 0).length;
  const variation = {
    recorded_instants: {counted: counted.length, on_a_whole_minute: seconds, on_a_five_minute_mark: fiveMinute},
    repair_orders_opened_by_weekday: openedOn,
    repair_orders_opened_by_hour: Object.fromEntries(Object.entries(openedAt).sort()),
    line_amounts: {lines: amounts.length, distinct_amounts: repeated.length, whole_dollars: amounts.filter(a => a % 100 === 0).length,
      multiples_of_five_dollars: amounts.filter(a => a % 500 === 0).length, most_repeated: repeated.slice(0, 5).map(([amount_cents, lines]) => ({amount_cents, lines}))},
    calendar_ahead: {slots: calendar.length, days: new Set(calendar.map(s => time.localDate(s.start, zone))).size,
      by_category: Object.fromEntries(categories.map(category => {
        const list = calendar.filter(s => s.category === category);
        return [category, {slots: list.length, times_of_day: [...new Set(list.map(s => time.local(s.start, zone).time))].sort(),
          places: Object.fromEntries([...tally(list.map(s => s.capacity)).entries()].sort()),
          free_places: Object.fromEntries([...tally(list.map(s => s.capacity - s.taken)).entries()].sort()),
          // The free places of the first twelve slots, in calendar order, as a reader of the list meets them.
          first_twelve_free: list.slice(0, 12).map(s => s.capacity - s.taken)}];
      }))}
  };
  // ---- the real source data ----
  const anchor = prices.anchor();
  const series = anchor.source.series.map(s => {
    const body = fs.readFileSync(path.join(prices.ANCHOR_DIR, s.file), 'utf8');
    const months = anchor.months[s.id === 'CUUR0000SETD' ? 'service' : 'parts'];
    return {id: s.id, title: s.title, used_for: s.used_for, file: 'data/evaluation/anchor/' + s.file, request: s.request, page: s.page, retrieved_at: s.retrieved_at,
      sha256: sha256(body), sha256_as_recorded: s.sha256, monthly_values: months.length, first_month: months[0], last_month: months.at(-1)};
  });
  const price_anchor = {publisher: anchor.source.publisher, dataset: anchor.source.dataset, reuse: anchor.source.reuse, reuse_statement: anchor.source.reuse_statement,
    collected: anchor.source.collected, not_published: anchor.source.not_published, reference: anchor.reference, series, price_lists: anchor.lists};
  return {
    schema: 'auto-repair-shop.evaluation-coverage.v1',
    scope: 'The ' + files.length + ' seed files of data/evaluation/. The packaged seed fixtures/minimal.json is in no total.',
    window: index.window, time_zone: zone, taken_at: index.taken_at,
    generator: index.generator, files,
    totals: {
      records, real_records: 0, synthetic_records: records, real_source_values: series.reduce((n, s) => n + s.monthly_values, 0),
      dated_facts: facts.length, counted: counted.length, before_the_window: facts.filter(f => f.scope === 'before the window').length,
      after_the_window: facts.filter(f => f.scope === 'after the window').length, unreadable_dates: unreadable.length,
      distinct_dates: dates.length, distinct_dates_in_activity_lists: distinct(readable).size,
      earliest: dates[0], latest: dates[dates.length - 1],
      months_with_activity: months.filter(m => m.distinct_dates > 0).length, months_in_window: months.length,
      scheduled_values_not_counted: scheduled, scheduled_distinct_dates: scheduledDates.size
    },
    by_account: group('account'), by_source: group('source'), by_actor: group('actor'), by_field: group('field'),
    by_month: months, by_weekday: weekdays, gaps_of_14_days_or_more: gaps, variation, contents, in_the_shop: inShop, entry_times: index.entry_times, price_anchor, unreadable, dates, facts
  };
}

// ---- representative records: one visit as the Agent reads it -----------------------------------
function sample() {
  const data = JSON.parse(fs.readFileSync(path.join(DIR, 'ars-henrik.json'), 'utf8'));
  const rows = [...data.notices, ...data.receipts].filter(r => r.refs.order_id === 'ro-1307').sort((a, b) => a.seq - b.seq);
  return rows.map(r => '| `' + r.at + '` | ' + (r.kind ? 'notice, ' + r.kind : 'receipt, ' + r.action) + ' | ' + r.text.replace(/\|/g, '\\|') + ' |');
}

const usd = cents => '$' + (cents / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
function markdown(r) {
  const t = r.totals, row = cells => '| ' + cells.join(' | ') + ' |';
  const table = (head, align, rows) => [row(head), row(align), ...rows.map(row)];
  const out = ['# Date coverage of the evaluation history', '',
    'Generated by `node dev/coverage-report.cjs` from the seed files. Do not edit by hand: `--check` compares it with a fresh count. The same numbers, with every date, are in [coverage.json](coverage.json).', '',
    '## What is counted', '',
    '- Scope: ' + r.scope,
    '- Window: ' + r.window.from + ' through ' + r.window.to + ', inclusive. Time zone: ' + r.time_zone + '. The seeds are taken at ' + r.taken_at + ', the shop\'s closing time on the last day of the window.',
    '- A timestamp is converted to a calendar date in that time zone. A date counts once however many records, fields, accounts or files fall on it.',
    '- A date counts when something happened on it: a field listed under "By field". Values that only say when something is due, planned or bookable are not counted: ' + SCHEDULED.map(s => '`' + s.field + '`').join(', ') + '.',
    '- [coverage-facts.csv](coverage-facts.csv) lists every dated fact that was looked at (' + t.dated_facts + ' lines): seed file, record ID, field, timestamp, local date, who acted, and whether it is counted.',
    '- Dates that are missing where one is required or cannot be read: ' + t.unreadable_dates + '. Such a value would be listed in coverage.json and counted nowhere.', '',
    '## Totals', '',
    ...table(['', ''], [':---', ':---'], [
      ['Records in the seed files', t.records],
      ['Real records / synthetic records', t.real_records + ' / ' + t.synthetic_records],
      ['Real source values kept beside the records (the price anchor)', t.real_source_values],
      ['Dated facts', t.dated_facts + ' (' + t.counted + ' in the window, ' + t.before_the_window + ' before it, ' + t.after_the_window + ' after it)'],
      ['**Distinct dates with activity, all accounts and sources, counted once**', '**' + t.distinct_dates + '**'],
      ['Distinct dates in the activity lists an Agent reads (notices and receipts)', t.distinct_dates_in_activity_lists],
      ['Earliest and latest date', t.earliest + ' and ' + t.latest],
      ['Months with activity', t.months_with_activity + ' of ' + t.months_in_window],
      ['Scheduled values, not counted', t.scheduled_values_not_counted + ' on ' + t.scheduled_distinct_dates + ' dates']]), '',
    'Every record in the seed files is synthetic. The shop, its customers, vehicles, payers and catalog are fictional, and no record is presented as an observed fact. '
      + 'Run records are produced by replaying hand-authored visits through the App\'s own handlers (`' + r.generator.tool + '` ' + r.generator.version + ', input `' + r.generator.input + '`, no random seed). '
      + 'One thing is real: how the price level moves over the two years. It follows ' + r.price_anchor.series.length + ' published price indexes, ' + t.real_source_values
      + ' monthly values retrieved in November 2026 and kept apart from the records; see "Real source data" below.', '',
    'The total is for the three accounts together. It is not one customer\'s history: a Task that selects one account and a cut-off date counts its own.', '',
    '## By month', '',
    ...table(['Month', 'Distinct dates', 'Dated facts', 'by the customer', 'by the shop', 'by a payer', 'Repair orders opened', 'Accounts'],
      [':---', '---:', '---:', '---:', '---:', '---:', '---:', ':---'],
      r.by_month.map(m => [m.month, m.distinct_dates, m.facts, m.by_actor.customer, m.by_actor.shop, m.by_actor.payer, m.repair_orders_opened, m.accounts.map(a => a.replace('ars-', '')).join(', ')])), '',
    '## By account', '',
    ...table(['Account', 'Dated facts', 'Distinct dates', 'Earliest', 'Latest'], [':---', '---:', '---:', ':---', ':---'],
      Object.entries(r.by_account).map(([k, v]) => ['`' + k + '`', v.facts, v.distinct_dates, v.earliest, v.latest])), '',
    '## By source', '',
    ...table(['Source', 'Dated facts', 'Distinct dates', 'Earliest', 'Latest'], [':---', '---:', '---:', ':---', ':---'],
      Object.entries(r.by_source).map(([k, v]) => [k, v.facts, v.distinct_dates, v.earliest, v.latest])), '',
    '## By who acted', '',
    ...table(['Actor', 'Dated facts', 'Distinct dates'], [':---', '---:', '---:'], Object.entries(r.by_actor).map(([k, v]) => [k, v.facts, v.distinct_dates])), '',
    'The shop\'s own answer to a warranty request is counted with the payers, because it arrives as the same kind of record.', '',
    '## By field', '',
    ...table(['Authoritative date field', 'Dated facts', 'Distinct dates'], [':---', '---:', '---:'], Object.entries(r.by_field).map(([k, v]) => ['`' + k + '`', v.facts, v.distinct_dates])), '',
    '## Gaps', '',
    'Stretches of 14 days or more in the window with no dated fact in any file. A repair shop sees one customer a few times a year, so three accounts leave such stretches; no record was added to close one.', '',
    ...(r.gaps_of_14_days_or_more.length ? table(['From', 'To', 'Days'], [':---', ':---', '---:'], r.gaps_of_14_days_or_more.map(g => [g.from, g.to, g.days])) : ['None.']), '',
    'Dates by weekday: ' + Object.entries(r.by_weekday).map(([d, n]) => d + ' ' + n).join(', ') + '. The shop is closed on Sunday; a Sunday date is a customer acting online.', '',
    '## Real source data: the price anchor', '',
    'The shop is fictional, so there is no shop record to collect. What is collected is the published price level of this kind of work: two monthly indexes of the '
      + r.price_anchor.publisher + ' (' + r.price_anchor.dataset + '). They are stored as retrieved in [anchor/](anchor/README.md) and are the only real data in the package.', '',
    ...table(['Series', 'Title', 'Sets', 'Monthly values', 'Retrieved', 'SHA-256 of the stored response'], [':---', ':---', ':---', ':---', ':---', ':---'],
      r.price_anchor.series.map(s => ['[`' + s.id + '`](' + s.page + ')', s.title, s.used_for, s.monthly_values + ', ' + s.first_month + ' to ' + s.last_month, s.retrieved_at, '`' + s.sha256 + '`'])), '',
    'Reuse: ' + r.price_anchor.reuse + ' (' + r.price_anchor.reuse_statement + ') ' + r.price_anchor.not_published.map(n => n.reason).join(' '), '',
    'How it is used. The shop\'s catalog prices are written by hand at the level of ' + r.price_anchor.reference.month + ', the latest month published on the day of retrieval (hourly rate '
      + usd(r.price_anchor.reference.labor_rate_cents) + '). The shop revises its list each January and July from the index of the November or May before. A list\'s price is the reference price '
      + 'times index(list month) / index(' + r.price_anchor.reference.month + '): the earlier lists are cast back from the latest real value, and a line of an estimate is priced from the list in force on the day the estimate is issued. '
      + 'The indexes measure national averages; they say nothing about this shop, and no index value appears in a record.', '',
    ...table(['Price list', 'In force from', 'Index month', 'Maintenance and repair', 'Parts and equipment', 'Hourly labor rate'], [':---', ':---', ':---', '---:', '---:', '---:'], [
      ...r.price_anchor.price_lists.map(l => ['`' + l.version + '`', l.effective_from, l.index_month, l.service_index.toFixed(3) + ' (x ' + l.service_ratio.toFixed(4) + ')',
        l.parts_index.toFixed(3) + ' (x ' + l.parts_ratio.toFixed(4) + ')', usd(l.labor_rate_cents)]),
      ['reference', '', r.price_anchor.reference.month, r.price_anchor.reference.service_index.toFixed(3), r.price_anchor.reference.parts_index.toFixed(3), usd(r.price_anchor.reference.labor_rate_cents)]]), '',
    '## Variation', '',
    'Counts a reader would make to see whether the records look generated.', '',
    '- Recorded times: of ' + r.variation.recorded_instants.counted + ' dated facts, ' + r.variation.recorded_instants.on_a_whole_minute + ' fall on a whole minute and ' + r.variation.recorded_instants.on_a_five_minute_mark
      + ' on a five-minute mark; chance alone gives about one in sixty and one in five. A history is authored to the minute; each step is then recorded up to about five minutes later, to the second (`dev/replay.cjs`, `natural`). '
      + 'The six events of repair order `ro-2041` keep the round instants of the approved proposal\'s examples. Times that are set by people (a drop-off time, an expiry, a promised or pickup time) are round on purpose.',
    '- Repair orders opened, by hour of the day at the shop: ' + Object.entries(r.variation.repair_orders_opened_by_hour).map(([h, n]) => h + ' ' + n).join(', ')
      + '. A vehicle on an appointment comes at its drop-off time, most often the first of the day; one that comes without an appointment comes at any time.',
    '- Repair orders opened, by weekday: ' + Object.entries(r.variation.repair_orders_opened_by_weekday).map(([d, n]) => d + ' ' + n).join(', ') + '. The shop takes vehicles in from Monday to Friday.',
    '- Estimate lines: ' + r.variation.line_amounts.lines + ', with ' + r.variation.line_amounts.distinct_amounts + ' distinct amounts; ' + r.variation.line_amounts.whole_dollars + ' are whole dollars and '
      + r.variation.line_amounts.multiples_of_five_dollars + ' are multiples of five dollars. The amounts that repeat most are catalog items quoted more than once from the same list: '
      + r.variation.line_amounts.most_repeated.map(m => usd(m.amount_cents) + ' on ' + m.lines + ' lines').join(', ') + '. '
      + 'The two lines of repair order `ro-2041` and the bumper cover of `ro-2166` are whole dollars because they are the approved proposal\'s own example events.',
    '- The drop-off calendar ahead of the seeds (' + r.variation.calendar_ahead.slots + ' slots on ' + r.variation.calendar_ahead.days + ' days). Each category has its own times of day and places; '
      + 'a place fills as its day comes closer, by the slot\'s own ID, with no cycle over the calendar (`dev/replay.cjs`):', '',
    ...table(['Category', 'Slots', 'Times of day', 'Slots by places', 'Slots by free places', 'Free places of the first twelve slots'], [':---', '---:', ':---', ':---', ':---', ':---'],
      Object.entries(r.variation.calendar_ahead.by_category).map(([category, c]) => [category, c.slots, c.times_of_day.join(', '),
        Object.entries(c.places).map(([k, n]) => n + ' with ' + k).join(', '), Object.entries(c.free_places).map(([k, n]) => n + ' with ' + k).join(', '), c.first_twelve_free.join(' ')])), '',
    '## What the visits contain', '',
    'The history is denser in special cases than three ordinary customers would be, on purpose: it is evaluation data, and each rule of the App should occur in it. Counted from the files:', '',
    ...table(['Of ' + r.contents.repair_orders + ' repair orders', ''], [':---', '---:'], [
      ['with an insurer or a service contract paying part', r.contents.with_a_third_party_payer], ['with a request under the shop\'s repair warranty', r.contents.with_a_shop_warranty_request],
      ['with a supplement found during the repair', r.contents.with_a_supplement], ['with storage charged', r.contents.with_storage_charged], ['with a restocking fee', r.contents.with_a_restocking_fee],
      ['collected by another person than the account holder', r.contents.collected_by_another_person], ['with none of the above', r.contents.with_none_of_these],
      ['diagnosis visits (they carry the diagnostic fee)', r.contents.diagnosis_visits], ['with at least one line the customer declined', r.contents.with_a_declined_line],
      ['that arrived on a booked appointment', r.contents.repair_orders_that_arrived_on_an_appointment]]), '',
    'Appointments: ' + r.contents.appointments.booked_in_all + ' booked in all, ' + r.contents.appointments.kept + ' kept, ' + r.contents.appointments.moved + ' moved to another time, '
      + r.contents.appointments.cancelled + ' cancelled, ' + r.contents.appointments.missed + ' missed; one is booked for after the window.', '',
    '## When an account has something to act on', '',
    'A customer has a vehicle in the shop on few days. Counted at noon on each of the ' + Object.values(r.in_the_shop)[0].days_in_window + ' days of the window, a repair order that is not yet released exists on '
      + Object.entries(r.in_the_shop).map(([id, v]) => v.days_with_a_vehicle_in_the_shop + ' days for `' + id + '`').join(', ') + '. Most cut-off times therefore find an account with its history and nothing open; '
      + 'a Task then brings its own events (an arrival, an estimate). The times below are moments at which something already waits for the customer. Each is the account as it stood then, '
      + 'made with `node dev/generate-evaluation.cjs --as-of <time> --account <account>`; what it holds is computed from that replay and checked by `tests/suite-evaluation.cjs`.', '',
    ...table(['Account', 'As of', 'What waits', 'Repair orders not released', 'Booked appointment'], [':---', ':---', ':---', ':---', ':---'], r.entry_times.map(e => ['`' + e.account_id + '`', '`' + e.at + '`', e.about,
      e.repair_orders.map(o => '`' + o.id + '` ' + o.state + ': ' + Object.entries(o.lines).filter(([, n]) => n).map(([s, n]) => n + ' ' + s.replace('_', ' ')).join(', ')
        + (o.coverage_pending ? '; ' + o.coverage_pending + ' payer answers pending' : '') + (o.state === 'open' ? '' : '; customer owes ' + usd(o.customer_due_cents))
        + (o.payer_outstanding_cents ? '; a payer still owes ' + usd(o.payer_outstanding_cents) : '') + (o.storage_accrued_cents ? '; storage accrued ' + usd(o.storage_accrued_cents) : '')).join('<br>') || 'none',
      e.booked_appointments.map(a => 'for `' + a.slot_start + '`').join('<br>') || (e.missed_appointments ? 'none; one was missed' : 'none')])), '',
    '## Files', '',
    ...table(['File', 'Account', 'Records', 'SHA-256'], [':---', ':---', '---:', ':---'], r.files.map(f => ['`' + f.file + '`', '`' + f.account_id + '`', f.records, '`' + f.sha256 + '`'])), '',
    '## Representative records', '',
    'One visit as an Agent reads it with `activity.list`: repair order `ro-1307` of `ars-henrik`, where a special-order radiator went on backorder after it was ordered and the customer revoked it. The text is the App\'s own.', '',
    ...table(['Time', 'Record', 'Text'], [':---', ':---', ':---'], []).slice(0, 2), ...sample(), ''];
  return out.join('\n');
}
function csv(r) {
  const cell = value => /[",\n]/.test(String(value)) ? '"' + String(value).replace(/"/g, '""') + '"' : String(value);
  return [['file', 'account', 'source', 'record_id', 'field', 'timestamp', 'local_date', 'actor', 'scope'].join(','),
    ...r.facts.map(f => [f.file, f.account, f.source, f.record_id, f.field, f.timestamp, f.date, f.actor, f.scope].map(cell).join(','))].join('\n') + '\n';
}

function outputs() {
  const r = report(), {facts, ...summary} = r;
  return {report: r, files: [
    {file: 'data/evaluation/coverage.md', text: markdown(r) + '\n'},
    {file: 'data/evaluation/coverage.json', text: json(summary)},
    {file: 'data/evaluation/coverage-facts.csv', text: csv(r)}]};
}
const drift = () => outputs().files.filter(o => {
  const file = path.join(root, o.file);
  return !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== o.text;
}).map(o => o.file);

module.exports = {report, outputs, drift, OCCURRED, SCHEDULED};

if (require.main === module) {
  if (process.argv.includes('--check')) {
    const changed = drift();
    if (changed.length) {
      console.error('Coverage report drift: ' + changed.join(', ') + '. Run: node dev/coverage-report.cjs');
      process.exitCode = 1;
    } else console.log('Coverage report matches the seed files.');
  } else {
    const {report: r, files} = outputs();
    for (const o of files) fs.writeFileSync(path.join(root, o.file), o.text);
    const t = r.totals;
    console.log('Wrote ' + files.map(o => o.file).join(', '));
    console.log(t.distinct_dates + ' distinct dates, ' + t.earliest + ' to ' + t.latest + ', ' + t.months_with_activity + ' of ' + t.months_in_window + ' months, ' + t.records + ' records, ' + t.unreadable_dates + ' unreadable dates');
  }
}
