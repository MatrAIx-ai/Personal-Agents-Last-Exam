'use strict';

// Reproducible coverage count for the delivered evaluation seed (data/evaluation.json).
// Usage: node data/count.cjs [report.json] [summary.md]     (npm run coverage:data)
// Counts represented business dates in America/Los_Angeles, not file or generation dates.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {localDate, STAMP} = require('../src/time.cjs');
const {GENERATOR_VERSION, RANDOM_SEED, EVALUATION_CLOCK, CLOSURES, VACATIONS} = require('./generate.cjs');
const catalog = require('./catalog.cjs');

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
  {id: 'invoices', field: 'issued_at', meaning: 'simulated service invoice or $0.00 cancellation record issued', rows: d => d.invoices},
  {id: 'slot_closures', field: 'closure.at', meaning: 'provider closed an advertised window', rows: d => d.slots.filter(s => s.closure).map(s => ({id: s.id, at: s.closure.at, reason: s.closure.reason}))}
];
const pick = (row, field) => field === 'history[].at' ? row.at : field === 'closure.at' ? row.at : row[field];

// Real versus synthetic by record kind and month. Public record kinds (price points, services, service
// areas) are built on real observations (data/public-sources.json); a month's figures describe the records
// in effect at the end of that month and how many public observations fall in it. The customer's own
// account records are synthetic by design.
function realShare(data, accountMonthly) {
  const monthEnd = m => Date.parse(new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 1)).toISOString()) - 1;
  const observedIn = m => catalog.OBSERVATIONS.filter(o => localDate(o.observed_at).startsWith(m));
  const bookAt = ms => data.pricebooks.filter(b => Date.parse(b.effective_at) <= ms).sort((a, b) => Date.parse(a.effective_at) - Date.parse(b.effective_at)).at(-1);
  const servicesReal = data.services.filter(s => s.provenance?.real.length).length;
  const itemsReal = data.items.filter(i => catalog.ITEM_SOURCE[i.id]).length;
  const areasReal = (data.service_areas || []).filter(a => catalog.AREA_PROVENANCE[a.id]?.observations > 0).length;
  const hoursObs = catalog.OBSERVATIONS.filter(o => o.values.service_hours);
  const monthly = months.map(m => {
    const book = bookAt(monthEnd(m) + (8 * 3600000));
    const obs = observedIn(m);
    const accounts = accountMonthly[m];
    return {month: m, observations: obs.length, observation_ids: obs.map(o => o.id), pricebook: book.id,
      price_points: {real: book.provenance.real.length, synthetic: book.provenance.synthetic.length, total: book.provenance.real.length + book.provenance.synthetic.length,
        observed_this_month: obs.some(o => Object.keys(catalog.mapped(o)).length), synthetic_fields: book.provenance.synthetic},
      service_areas: {real: areasReal, synthetic: data.service_areas.length - areasReal, total: data.service_areas.length, observed_this_month: obs.some(o => o.values.cities_served)},
      services: {real: servicesReal, synthetic: data.services.length - servicesReal, total: data.services.length, observed_this_month: obs.some(o => o.values.standard_turnaround_days)},
      items: {real: itemsReal, synthetic: data.items.length - itemsReal, total: data.items.length, observed_this_month: obs.some(o => o.values.dry_cleaning_categories)},
      windows: {real: 0, synthetic: data.slots.filter(s => localDate(s.start).startsWith(m)).length, total: data.slots.filter(s => localDate(s.start).startsWith(m)).length},
      account_records: {real: 0, synthetic: accounts, total: accounts}};
  });
  const versions = data.pricebooks.map(b => ({id: b.id, effective_at: b.effective_at, real: b.provenance.real, synthetic: b.provenance.synthetic, opened_by: b.provenance.opened_by,
    conditions: b.provenance.conditions || []}));
  const hours = [...new Set(hoursObs.map(o => o.values.service_hours.join('-')))];
  const at = h => (h > 12 ? h - 12 : h) + ' PM';
  const windowTimes = [...new Set(data.slots.map(s => s.start.slice(11, 16) + '-' + s.end.slice(11, 16)))].sort();
  const shape = t => t.split('-').map(x => Number(x.slice(0, 2))).map(h => h > 12 ? h - 12 : h).join('–') + ' PM';
  const byType = type => [...new Set(data.slots.filter(s => s.type === type).map(s => shape(s.start.slice(11, 16) + '-' + s.end.slice(11, 16))))].sort();
  const pp = versions.reduce((n, v) => ({real: n.real + v.real.length, synthetic: n.synthetic + v.synthetic.length}), {real: 0, synthetic: 0});
  const accountTotal = Object.values(accountMonthly).reduce((a, b) => a + b, 0);
  return {
    method: 'Public record kinds come from data/public-sources.json (' + catalog.OBSERVATIONS.length + ' observations of the San Francisco Bay Area market of Rinse, the service BrightFold mirrors). A price point is real when a source published that value while its price book was in effect; otherwise it is synthetic (carried back from the first real value). Months without an observation carry the last observed values forward and say so.',
    by_kind: {
      price_points: {records: pp.real + pp.synthetic, real: pp.real, synthetic: pp.synthetic, real_share: +(pp.real / (pp.real + pp.synthetic)).toFixed(3), versions},
      services: {records: data.services.length, real: servicesReal, synthetic: data.services.length - servicesReal, real_share: +(servicesReal / data.services.length).toFixed(3),
        note: 'Service names, the standard turnaround of 3–4 days, next-day rush for Wash & Fold only, bag sizes, the detergents (Scented, the default, and Hypoallergenic) and the price-list headings are as Rinse publishes them; the description sentences are BrightFold wording.'},
      items: {records: data.items.length, real: itemsReal, synthetic: data.items.length - itemsReal, real_share: +(itemsReal / data.items.length).toFixed(3),
        note: 'The two Wash & Fold bags and every item of the Dry Cleaning price list under its published name and heading (' + data.items.filter(i => i.service_id === 'dry_clean').length +
          ' records: the 22 items of the latest list, under ' + data.services.find(s => s.id === 'dry_clean').categories.map(c => c.label).join(', ') + ', and Sheets/Blanket, offered until January 2026).'},
      service_areas: {records: data.service_areas.length, real: areasReal, synthetic: data.service_areas.length - areasReal, real_share: +(areasReal / data.service_areas.length).toFixed(3)},
      windows: {records: data.slots.length, real: 0, synthetic: data.slots.length, real_share: 0, times: windowTimes,
        published_hours: hours.map(h => h.split('-').map(Number).map(at).join('–')), published_hours_observations: hoursObs.map(o => o.id),
        note: 'The windows follow the schedule Rinse publishes (capture-R04 and service_hours in ' + hoursObs.length + ' observations): the standard ' + byType('standard').join(', ') +
          ' window seven nights a week (' + data.slots.filter(s => s.type === 'standard').length + ' records, capacity ' + [...new Set(data.slots.filter(s => s.type === 'standard').map(s => s.capacity))].join('/') +
          ') and the narrower 1-hour Priority Windows ' + byType('priority').join(', ') + ' (' + data.slots.filter(s => s.type === 'priority').length + ' records, capacity ' +
          [...new Set(data.slots.filter(s => s.type === 'priority').map(s => s.capacity))].join('/') + ', with the Priority Window fee). Each record is synthetic: the dated windows, their capacity and closures are generated, because Rinse shows dated windows and their availability only inside an account (' +
          data.slots.filter(s => localDate(s.start) <= WINDOW[1]).length + ' windows start in the counting window and ' + data.slots.filter(s => localDate(s.start) > WINDOW[1]).length + ' are advertised after the clock, 1–7 January 2027).'},
      account_records: {records: accountTotal, real: 0, synthetic: accountTotal, real_share: 0,
        note: 'One customer\'s own quotes, orders, order history, notices and invoices: synthetic by design (no real customer data is collected).'}
    },
    observations_by_month: Object.fromEntries(months.map(m => [m, observedIn(m).length])),
    months_without_observation: months.filter(m => !observedIn(m).length),
    monthly
  };
}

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
    cancellation: data.orders.find(o => o.status === 'cancelled') || null,
    notice: data.notices.find(n => n.type === 'window_closed') || data.notices[0],
    invoice: data.invoices.find(i => i.kind === 'service')
  };
  const files = ['data/evaluation.json', 'data/evaluation.binding.json', 'data/evaluation.events.json', 'fixtures/minimal.json', 'fixtures/delay.json', 'fixtures/boundary.json', 'fixtures/new-customer.json']
    .map(f => { const b = fs.readFileSync(path.join(root, f)); return {file: f, bytes: b.length, sha256: sha(b.toString('utf8').replace(/\r\n/g, '\n'))}; });
  const total = Object.values(sources).reduce((n, s) => n + s.records, 0);
  const accountMonthly = Object.fromEntries(byMonth.map(m => [m.month, m.total]));
  const real = realShare(data, accountMonthly);
  return {
    schema: 'brightfold.coverage-report.v1', scope: 'Environment evaluation dataset (full history as delivered in data/evaluation.json)',
    dataset: {id: 'brightfold-evaluation', version: GENERATOR_VERSION, file: path.relative(root, file).replace(/\\/g, '/'), sha256_lf: sha(raw.toString('utf8').replace(/\r\n/g, '\n')), bytes: raw.length},
    files, combined_seed_bytes: files.filter(f => !f.file.includes('binding') && !f.file.includes('events')).reduce((n, f) => n + f.bytes, 0),
    largest_seed_bytes: Math.max(...files.filter(f => !f.file.includes('binding') && !f.file.includes('events')).map(f => f.bytes)), seed_budget_bytes: 1048576,
    seed_budget: 'Each seed file stays under 1 MiB (one env.load_seed request is capped at 2 MiB). Since the revised scope of review 7907520099 (the full price list and both window types), the five seed files together exceed 1 MiB.',
    generator: {script: 'data/generate.cjs (replay through src/ handlers)', version: GENERATOR_VERSION, random_seed: RANDOM_SEED, prng: 'mulberry32',
      parameters: {weekly_wash_fold_probability: 0.66, weekly_dry_cleaning_probability: 0.33, monthly_shirt_routine: true, winter_suit_and_tie_probability: 0.5,
        spring_autumn_weekly_bedding_probability: 0.22, holiday_table_linens: ['2025-12-04', '2026-11-18'], standard_window_probability: 0.72, early_priority_window_share: 0.7,
        four_day_return_probability: 0.35, wash_fold_rush_probability: 0.3, cancellation_probability: 0.07, cancellation_after_cutoff_share: 0.4, cancellation_fee_cents: 0,
        amendment_probability: 0.15, delay_probability: 0.1, abandoned_quote_weekly_probability: 0.08, closures: CLOSURES, vacations: VACATIONS}},
    counting: {time_zone: ZONE, window: WINDOW, history_clock: EVALUATION_CLOCK, timestamps: 'offset-bearing ISO 8601; normalized to instants, then to the provider calendar date in ' + ZONE + ' (DST handled; cross-checked with Intl)',
      missing_or_invalid: 'reported in excluded[], never counted', out_of_window: 'reported in excluded[], never counted', date_only_records: 'none in this dataset'},
    provenance: {account_records: {real: 0, synthetic: total}, public_records: real.by_kind,
      statement: 'BrightFold\'s services, items (the full Dry Cleaning price list with its headings), turnaround (3–4 days), detergents, price books (bag and item rates, pickup & delivery, service and next-day rush fees, minimum order), window schedule and service areas are built on real public observations of Rinse\'s San Francisco Bay Area market (data/public-sources.json), with Rinse\'s published names; BrightFold is the App\'s own name. There is no cancellation fee (Rinse has no cancellation penalties). The Priority Window fee amount is synthetic (Rinse gives none). The customer\'s account, addresses, quotes, orders, notices, invoices and the dated windows are synthetic, generated by data/generate.cjs and validated by the App. Before April 2026 the real Full bag price is the Rinse Repeat plan rate (pricebooks[].provenance.conditions). No customer data, reviews or personal details are collected.'},
    real_share: real,
    accounts: data.accounts.map(a => ({id: a.id, name: a.name, preferred_detergent: a.preferred_detergent})),
    sources, total_records: total, global_distinct_dates: days.length, first: days[0], last: days.at(-1),
    months_with_bookings: byMonth.filter(m => m.orders > 0).length, monthly: byMonth,
    gaps: {dates_without_activity: gaps.length, longest_run: longest, months_without_bookings: byMonth.filter(m => !m.orders).map(m => m.month), list: gaps},
    excluded,
    not_counted: ['accounts, addresses, services and service areas (no business date; see real_share)', 'pricebooks: configuration with effective_at ' + data.pricebooks.map(b => b.effective_at).join(', ') + ' (see real_share)',
      'advertised windows (slots.start/end describe appointments, not history; future windows after the clock)', 'reservations (derived from order timeline entries already counted)',
      'data/evaluation.events.json: provider events after the history clock, staged through env.apply_event'],
    representative, distinct_dates: days
  };
}

function markdown(r) {
  const cols = SOURCES.map(s => s.id);
  const lines = ['# BrightFold evaluation data coverage', '', 'Generated by `node data/count.cjs` from `' + r.dataset.file + '` (sha256 of LF text `' + r.dataset.sha256_lf + '`, ' + r.dataset.bytes + ' bytes). ' +
    'Time zone ' + r.counting.time_zone + '; window ' + r.counting.window.join(' to ') + '; history clock ' + r.counting.history_clock + '.', '',
    '## Real and synthetic records by kind', '', r.real_share.method, '',
    '| Record kind | Records | Real | Synthetic | Real share | Source |', '| --- | ---: | ---: | ---: | ---: | --- |',
    ...Object.entries(r.real_share.by_kind).map(([k, v]) => '| ' + k.replace('_', ' ') + ' | ' + v.records + ' | ' + v.real + ' | ' + v.synthetic + ' | ' + Math.round(v.real_share * 100) + '% | ' +
      (k === 'account_records' ? 'synthetic by design (one customer\'s own records)' : k === 'windows' ? 'synthetic dated windows of Rinse\'s published schedule (standard ' + v.published_hours.join(', ') + ' seven nights a week, and 1-hour Priority Windows)' :
        'Rinse\'s public pages, `data/public-sources.json`') + ' |'), '',
    r.real_share.by_kind.windows.note, '',
    'Price book versions (each price point is real when a source published it while the version was in effect):', '',
    '| Version | Effective | Opened by | Real | Synthetic | Condition on a real value |', '| --- | --- | --- | --- | --- | --- |',
    ...r.real_share.by_kind.price_points.versions.map(v => '| ' + v.id + ' | ' + v.effective_at + ' | `' + v.opened_by + '` | ' + v.real.join(', ') + ' | ' + v.synthetic.join(', ') + ' | ' + (v.conditions.join(' ') || '—') + ' |'), '',
    ...(r.real_share.by_kind.price_points.versions.some(v => v.conditions.length) ? ['**Read the real Full bag price before ' + r.real_share.by_kind.price_points.versions.find(v => !v.conditions.length).effective_at.slice(0, 10) +
      ' with its condition.** In ' + r.real_share.by_kind.price_points.versions.filter(v => v.conditions.length).map(v => v.id).join(', ') +
      ' the Full bag is real as the Rinse Repeat plan rate, because Rinse priced pay-as-you-go Wash & Fold per pound then; the same condition is in each of those price books\' `provenance.conditions`.', ''] : []),
    '### By month', '',
    'Price points, services and service areas are the records in effect at the end of the month; "obs." is the number of public observations dated in that month (0 means the last observed values are carried forward). "Full bag: plan rate" marks the months whose real Full bag price is the Rinse Repeat plan rate (condition above). Windows are counted by the month they start in. Account records are the counted records below.', '',
    '| Month | Obs. | Price book | Price points real/total | Services real/total | Items real/total | Service areas real/total | Windows real/total | Account records real/total |', '| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...r.real_share.monthly.map(m => '| ' + m.month + ' | ' + m.observations + ' | ' + m.pricebook + ' | ' + m.price_points.real + '/' + m.price_points.total +
      (r.real_share.by_kind.price_points.versions.find(v => v.id === m.pricebook).conditions.length ? ' (Full bag: plan rate)' : '') + ' | ' + m.services.real + '/' + m.services.total +
      ' | ' + m.items.real + '/' + m.items.total + ' | ' + m.service_areas.real + '/' + m.service_areas.total + ' | 0/' + m.windows.total + ' | 0/' + m.account_records.total + ' |'), '',
    'Months without a public observation: ' + (r.real_share.months_without_observation.join(', ') || 'none') + '.', '',
    '## Account records by source', '',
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
  const ok = !report.excluded.length && report.months_with_bookings === 24 && report.largest_seed_bytes < report.seed_budget_bytes && report.first >= '2025-01-01' && report.last <= '2026-12-31' &&
    report.real_share.by_kind.price_points.real > report.real_share.by_kind.price_points.synthetic && report.real_share.by_kind.service_areas.real_share === 1;
  if (!ok) { console.error('Coverage check failed'); process.exitCode = 1; }
}

module.exports = {count, markdown, SOURCES};
