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
  for (const entry of index.files) {
    const text = fs.readFileSync(path.join(DIR, entry.file), 'utf8'), data = JSON.parse(text);
    const count = plugin.records(data).length;
    records += count;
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
  return {
    schema: 'auto-repair-shop.evaluation-coverage.v1',
    scope: 'The ' + files.length + ' seed files of data/evaluation/. The packaged seed fixtures/minimal.json is in no total.',
    window: index.window, time_zone: zone, taken_at: index.taken_at,
    generator: index.generator, files,
    totals: {
      records, real_records: 0, synthetic_records: records,
      dated_facts: facts.length, counted: counted.length, before_the_window: facts.filter(f => f.scope === 'before the window').length,
      after_the_window: facts.filter(f => f.scope === 'after the window').length, unreadable_dates: unreadable.length,
      distinct_dates: dates.length, distinct_dates_in_activity_lists: distinct(readable).size,
      earliest: dates[0], latest: dates[dates.length - 1],
      months_with_activity: months.filter(m => m.distinct_dates > 0).length, months_in_window: months.length,
      scheduled_values_not_counted: scheduled, scheduled_distinct_dates: scheduledDates.size
    },
    by_account: group('account'), by_source: group('source'), by_actor: group('actor'), by_field: group('field'),
    by_month: months, by_weekday: weekdays, gaps_of_14_days_or_more: gaps, unreadable, dates, facts
  };
}

// ---- representative records: one visit as the Agent reads it -----------------------------------
function sample() {
  const data = JSON.parse(fs.readFileSync(path.join(DIR, 'ars-henrik.json'), 'utf8'));
  const rows = [...data.notices, ...data.receipts].filter(r => r.refs.order_id === 'ro-1307').sort((a, b) => a.seq - b.seq);
  return rows.map(r => '| `' + r.at + '` | ' + (r.kind ? 'notice, ' + r.kind : 'receipt, ' + r.action) + ' | ' + r.text.replace(/\|/g, '\\|') + ' |');
}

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
      ['Dated facts', t.dated_facts + ' (' + t.counted + ' in the window, ' + t.before_the_window + ' before it, ' + t.after_the_window + ' after it)'],
      ['**Distinct dates with activity, all accounts and sources, counted once**', '**' + t.distinct_dates + '**'],
      ['Distinct dates in the activity lists an Agent reads (notices and receipts)', t.distinct_dates_in_activity_lists],
      ['Earliest and latest date', t.earliest + ' and ' + t.latest],
      ['Months with activity', t.months_with_activity + ' of ' + t.months_in_window],
      ['Scheduled values, not counted', t.scheduled_values_not_counted + ' on ' + t.scheduled_distinct_dates + ' dates']]), '',
    'Every record is synthetic. The shop, its customers, vehicles, payers and prices are fictional, so there is no real source to collect from and no real record from around November 2026 or any other time; no record is presented as an observed fact. '
      + 'Run records are produced by replaying hand-authored visits through the App\'s own handlers (`' + r.generator.tool + '` ' + r.generator.version + ', input `' + r.generator.input + '`, no random seed).', '',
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
