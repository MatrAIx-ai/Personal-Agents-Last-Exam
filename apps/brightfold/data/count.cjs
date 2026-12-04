'use strict';

// Reproducible coverage count for the delivered evaluation seed (data/evaluation.json).
// Usage: node data/count.cjs [report.json] [summary.md]     (npm run coverage:data)
// Counts represented business dates in America/Los_Angeles, not file or generation dates.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {localDate, STAMP} = require('../src/time.cjs');
const {GENERATOR_VERSION, RANDOM_SEED, EVALUATION_CLOCK, CLOSURES, VACATIONS} = require('./generate.cjs');

const root = path.resolve(__dirname, '..');
const WINDOW = ['2025-01-01', '2026-12-31'];
const ZONE = 'America/Los_Angeles';
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const months = Array.from({length: 24}, (_, i) => new Date(Date.UTC(2025, i, 1)).toISOString().slice(0, 7));

// Authoritative date field per record type. Each counted row is a business occurrence.
const SOURCES = [
  {id: 'quotes', field: 'created_at', meaning: 'quote requested (including quotes never confirmed)', rows: d => d.quotes},
  {id: 'orders', field: 'created_at', meaning: 'order placed (booking confirmed)', rows: d => d.orders},
  {id: 'order_history', field: 'history[].at', meaning: 'timeline entry: booking, amendment, cancellation, custody step, delay or window closure', rows: d => d.orders.flatMap(o => o.history.map(h => ({...h, order_id: o.id})))},
  {id: 'notices', field: 'at', meaning: 'in-App customer notice created', rows: d => d.notices},
  {id: 'invoices', field: 'issued_at', meaning: 'simulated service invoice or cancellation fee record issued', rows: d => d.invoices},
  {id: 'slot_closures', field: 'closure.at', meaning: 'provider closed an advertised window', rows: d => d.slots.filter(s => s.closure).map(s => ({id: s.id, at: s.closure.at, reason: s.closure.reason}))}
];
const pick = (row, field) => field === 'history[].at' ? row.at : field === 'closure.at' ? row.at : row[field];

function count(file = path.join(__dirname, 'evaluation.json')) {
  const raw = fs.readFileSync(file);
  const data = JSON.parse(raw);
  const intl = new Intl.DateTimeFormat('en-CA', {timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
  const global = new Set();
  const monthly = Object.fromEntries(months.map(m => [m, {}]));
  const sources = {};
  const excluded = [];
  const seen = new Set();
  for (const source of SOURCES) {
    const dates = new Set();
    let counted = 0;
    for (const m of months) monthly[m][source.id] = 0;
    for (const row of source.rows(data)) {
      const key = source.id + ':' + row.id;
      if (seen.has(key)) throw new Error('Duplicate record ID ' + key);
      seen.add(key);
      const value = pick(row, source.field);
      if (typeof value !== 'string' || !STAMP.test(value) || !Number.isFinite(Date.parse(value))) {
        excluded.push({source: source.id, id: row.id, reason: value === undefined || value === null ? 'missing date' : 'invalid timestamp', value: value ?? null});
        continue;
      }
      const date = localDate(value);
      if (date !== intl.format(new Date(value))) throw new Error('Zone conversion mismatch for ' + key);
      if (date < WINDOW[0] || date > WINDOW[1]) { excluded.push({source: source.id, id: row.id, date, reason: 'outside the 2025-01-01..2026-12-31 window'}); continue; }
      counted++;
      dates.add(date);
      global.add(date);
      monthly[date.slice(0, 7)][source.id]++;
    }
    const sorted = [...dates].sort();
    sources[source.id] = {authoritative_date_field: source.field, meaning: source.meaning, records: counted, real: 0, synthetic: counted,
      distinct_dates: dates.size, first: sorted[0] || null, last: sorted.at(-1) || null};
  }
  const days = [...global].sort();
  const gaps = [];
  let longest = {days: 0};
  for (let ms = Date.parse(WINDOW[0] + 'T12:00:00Z'), run = null; ms <= Date.parse(WINDOW[1] + 'T12:00:00Z') + 1; ms += 86400000) {
    const day = new Date(ms).toISOString().slice(0, 10);
    if (!global.has(day)) { gaps.push(day); run = run ? {...run, to: day, days: run.days + 1} : {from: day, to: day, days: 1}; if (run.days > longest.days) longest = run; }
    else run = null;
  }
  const byMonth = months.map(m => ({month: m, ...monthly[m], total: Object.values(monthly[m]).reduce((a, b) => a + b, 0),
    distinct_dates: days.filter(d => d.startsWith(m)).length}));
  const representative = {
    order: data.orders.find(o => o.history.some(h => h.type === 'delayed')) || data.orders[0],
    abandoned_quote: data.quotes.find(q => !q.consumed_by),
    late_cancellation: data.orders.find(o => o.status === 'cancelled' && o.history.at(-1).fee_cents > 0) || null,
    notice: data.notices.find(n => n.type === 'window_closed') || data.notices[0],
    invoice: data.invoices.find(i => i.kind === 'service')
  };
  const files = ['data/evaluation.json', 'data/evaluation.binding.json', 'data/evaluation.events.json', 'fixtures/minimal.json', 'fixtures/delay.json', 'fixtures/boundary.json']
    .map(f => { const b = fs.readFileSync(path.join(root, f)); return {file: f, bytes: b.length, sha256: sha(b.toString('utf8').replace(/\r\n/g, '\n'))}; });
  const total = Object.values(sources).reduce((n, s) => n + s.records, 0);
  return {
    schema: 'brightfold.coverage-report.v1', scope: 'Environment evaluation dataset (full history as delivered in data/evaluation.json)',
    dataset: {id: 'brightfold-evaluation', version: '2.0.0', file: path.relative(root, file).replace(/\\/g, '/'), sha256_lf: sha(raw.toString('utf8').replace(/\r\n/g, '\n')), bytes: raw.length},
    files, combined_seed_bytes: files.filter(f => !f.file.includes('binding') && !f.file.includes('events')).reduce((n, f) => n + f.bytes, 0), seed_budget_bytes: 1048576,
    generator: {script: 'data/generate.cjs (replay through src/ handlers)', version: GENERATOR_VERSION, random_seed: RANDOM_SEED, prng: 'mulberry32',
      parameters: {weekly_wash_fold_probability: 0.66, weekly_dry_cleaning_probability: 0.33, monthly_shirt_routine: true, cancellation_probability: 0.07,
        late_cancellation_share: 0.4, amendment_probability: 0.15, delay_probability: 0.1, abandoned_quote_weekly_probability: 0.08, closures: CLOSURES, vacations: VACATIONS}},
    counting: {time_zone: ZONE, window: WINDOW, history_clock: EVALUATION_CLOCK, timestamps: 'offset-bearing ISO 8601; normalized to instants, then to the provider calendar date in ' + ZONE + ' (DST handled; cross-checked with Intl)',
      missing_or_invalid: 'reported in excluded[], never counted', out_of_window: 'reported in excluded[], never counted', date_only_records: 'none in this dataset'},
    provenance: {real_records: 0, synthetic_records: total, statement: 'All customer, order, quote, notice, invoice, window and pricebook records are original synthetic data for the fictional BrightFold provider, generated by data/generate.cjs and validated by the App. Rinse public pages are real workflow references only (evidence/reference); no Rinse records, prices or customer data are included.'},
    accounts: data.accounts.map(a => ({id: a.id, name: a.name, preferred_detergent: a.preferred_detergent})),
    sources, total_records: total, global_distinct_dates: days.length, first: days[0], last: days.at(-1),
    months_with_bookings: byMonth.filter(m => m.orders > 0).length, monthly: byMonth,
    gaps: {dates_without_activity: gaps.length, longest_run: longest, months_without_bookings: byMonth.filter(m => !m.orders).map(m => m.month), list: gaps},
    excluded,
    not_counted: ['accounts, addresses, services (no business date)', 'pricebooks: configuration with effective_at ' + data.pricebooks.map(b => b.effective_at).join(', '),
      'advertised windows (slots.start/end describe appointments, not history; future windows after the clock)', 'reservations (derived from order timeline entries already counted)',
      'data/evaluation.events.json: provider events after the history clock, staged through env.apply_event'],
    representative, distinct_dates: days
  };
}

function markdown(r) {
  const cols = SOURCES.map(s => s.id);
  const lines = ['# BrightFold evaluation data coverage', '', 'Generated by `node data/count.cjs` from `' + r.dataset.file + '` (sha256 of LF text `' + r.dataset.sha256_lf + '`, ' + r.dataset.bytes + ' bytes). ' +
    'Time zone ' + r.counting.time_zone + '; window ' + r.counting.window.join(' to ') + '; history clock ' + r.counting.history_clock + '. All ' + r.total_records + ' counted records are synthetic; 0 are real.', '',
    '| Source | Authoritative date | Records | Distinct dates | First | Last |', '| --- | --- | ---: | ---: | --- | --- |',
    ...cols.map(c => '| ' + c + ' | `' + r.sources[c].authoritative_date_field + '` | ' + r.sources[c].records + ' | ' + r.sources[c].distinct_dates + ' | ' + r.sources[c].first + ' | ' + r.sources[c].last + ' |'),
    '', 'Global deduplicated dates: **' + r.global_distinct_dates + '** (' + r.first + ' to ' + r.last + '). Months with bookings: ' + r.months_with_bookings + '/24. Dates without activity: ' + r.gaps.dates_without_activity +
    ' (longest quiet run ' + r.gaps.longest_run.days + ' days, ' + r.gaps.longest_run.from + ' to ' + r.gaps.longest_run.to + '). Excluded records: ' + r.excluded.length + '.', '',
    '| Month | ' + cols.join(' | ') + ' | Distinct dates |', '| --- | ' + cols.map(() => '---:').join(' | ') + ' | ---: |',
    ...r.monthly.map(m => '| ' + m.month + ' | ' + cols.map(c => m[c]).join(' | ') + ' | ' + m.distinct_dates + ' |'), ''];
  return lines.join('\n');
}

if (require.main === module) {
  const report = count();
  const [json, md] = process.argv.slice(2);
  if (json) fs.writeFileSync(json, JSON.stringify(report, null, 2) + '\n');
  if (md) fs.writeFileSync(md, markdown(report));
  if (!json) console.log(JSON.stringify({...report, distinct_dates: undefined, gaps: {...report.gaps, list: undefined}, representative: undefined}, null, 2));
  const ok = !report.excluded.length && report.months_with_bookings === 24 && report.combined_seed_bytes < report.seed_budget_bytes && report.first >= '2025-01-01' && report.last <= '2026-12-31';
  if (!ok) { console.error('Coverage check failed'); process.exitCode = 1; }
}

module.exports = {count, markdown, SOURCES};
