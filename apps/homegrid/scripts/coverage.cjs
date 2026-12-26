'use strict';
// Reproducible dataset coverage count (docs/submission-evidence.md §3, "Reproducible count").
//   npm run coverage              writes evidence/coverage.json and evidence/coverage.md
//   npm run coverage -- --check   fails if either file differs from a fresh count
// Each seed is loaded the way Core loads it (seed schema, then the App's validateSeed with the seed's
// binding and virtual_now), and only the business records the App reports (plugin.records) are counted.
// Dates are each record's represented occurrence date in America/Chicago, never a file or build date.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const plugin = require('../plugin.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const {localDate} = require('../src/common.cjs');
const root = path.resolve(__dirname, '..');
const TZ = 'America/Chicago', FROM = '2025-01-01', TO = '2026-12-31';
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));

// The authoritative date of each counted collection.
const FIELDS = {
  services: ['activated_at, else start_date', s => s.activated_at || s.start_date],
  orders: ['created_at', o => o.created_at],
  appointments: ['date (the installation window)', a => a.date],
  outages: ['versions[0].at (started)', o => o.versions[0].at],
  advisories: ['versions[0].issued_at', a => a.versions[0].issued_at],
  reports: ['created_at', r => r.created_at],
  bills: ['closed_at', b => b.closed_at],
  payments: ['created_at', p => p.created_at],
  arrangements: ['created_at', a => a.created_at],
  notifications: ['created_at', n => n.created_at]
};
// Every other list in a seed is named here with its reason; load() fails on a list that is neither counted nor excluded.
const EXCLUDED = {premises: 'reference data (addresses in the fictional towns), with no occurrence date',
  equipment: 'a gateway or hotspot has no date of its own; the order or activation that created it is counted',
  charges: 'dated (created_at), but not a business record the App reports (plugin.records): a fee or credit is a line of the bill that carries it, and the outage, appointment, order or payment that caused it is counted',
  areas: 'reference data (service areas and their time zones), with no occurrence date',
  holidays: 'reference data (the business-day calendar), not an occurrence',
  capacity: 'configuration (installation-window capacity overrides), not an occurrence',
  stock: 'configuration (hotspot stock per area), with no occurrence date',
  ignored_events: 'dated, but an internal log of moot events, not a business record; empty in every seed',
  rates: 'reference data (the published rate revisions the bills are priced with, by effective date); counted in the real-share table below'};
const KEY = {services: 'service_id', orders: 'order_id', appointments: 'appointment_id', outages: 'outage_id', advisories: 'advisory_id', reports: 'report_id',
  bills: 'bill_id', payments: 'payment_id', arrangements: 'arrangement_id', notifications: 'notification_id'};

const SOURCES = [
  {source: 'sam (core fixture)', dataset: 'contribution/dataset.json', seed: 'fixtures/minimal.json', binding: 'fixtures/binding.json', clock: 'fixtures/clock.json'},
  ...['move-remote-worker', 'boil-water-infant', 'tight-month'].map(p => ({source: p, dataset: 'examples/packs/dataset.json',
    seed: `examples/packs/${p}/seed.json`, binding: `examples/packs/${p}/binding.json`, clock: `examples/packs/${p}/clock.json`, events: `examples/packs/${p}/events.json`}))
];

const read = f => fs.readFileSync(path.join(root, f));
const sha256 = f => crypto.createHash('sha256').update(read(f)).digest('hex');
const dateOf = v => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : localDate(v, TZ));
const months = (() => { const out = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(`${y}-${String(m).padStart(2, '0')}`); return out; })();

function load(s) {
  const data = JSON.parse(read(s.seed)), binding = JSON.parse(read(s.binding)), now = JSON.parse(read(s.clock)).initial_time;
  if (!seedValid(data)) throw new Error(s.seed + ' fails the seed schema');
  plugin.validateSeed({app_id: 'homegrid', role: 'infra', virtual_now: now, binding}, data);
  const loaded = new Set(plugin.objects(data)), records = [], errors = [];
  for (const [list, v] of Object.entries(data)) if (Array.isArray(v) && !FIELDS[list] && !EXCLUDED[list]) errors.push(`${list} is neither counted nor listed in EXCLUDED`);
  for (const [collection, [, pick]] of Object.entries(FIELDS)) for (const r of data[collection]) {
    const id = r[KEY[collection]], value = pick(r);
    if (!loaded.has(id)) { errors.push(`${collection} ${id} is not a loaded record`); continue; }
    if (typeof value !== 'string' || Number.isNaN(Date.parse(value.length === 10 ? value + 'T12:00:00Z' : value))) { errors.push(`${collection} ${id} has no valid date`); continue; }
    records.push({collection, id, date: dateOf(value), after_virtual_now: dateOf(value) > dateOf(now) || (value.length > 10 && Date.parse(value) > Date.parse(now))});
  }
  return {data, now, records, errors, loaded: loaded.size};
}

function summarize(records) {
  const inWindow = records.filter(r => r.date >= FROM && r.date <= TO);
  const dates = [...new Set(inWindow.map(r => r.date))].sort();
  const byMonth = Object.fromEntries(months.map(m => {
    const rs = inWindow.filter(r => r.date.startsWith(m)), kinds = {};
    for (const r of rs) kinds[r.collection] = (kinds[r.collection] || 0) + 1;
    return [m, {records: rs.length, dates: new Set(rs.map(r => r.date)).size, by_collection: kinds}];
  }));
  let gap = {days: 0, from: null, to: null};
  for (let i = 1; i < dates.length; i++) {
    const d = Math.round((Date.parse(dates[i]) - Date.parse(dates[i - 1])) / 864e5) - 1;
    if (d > gap.days) gap = {days: d, from: dates[i - 1], to: dates[i]};
  }
  const byCollection = {};
  for (const r of inWindow) byCollection[r.collection] = (byCollection[r.collection] || 0) + 1;
  // Distinct dates that remain once the monthly billing cycle (bills, payments, their notices) is set aside.
  const billing = new Set(['bills', 'payments']);
  const notBilling = new Set(inWindow.filter(r => !billing.has(r.collection) && !(r.collection === 'notifications' && /^n-(bl|py)-/.test(r.id))).map(r => r.date));
  return {records: inWindow.length, out_of_window: records.length - inWindow.length, distinct_dates: dates.length, distinct_dates_outside_billing: notBilling.size,
    earliest: dates[0] || null, latest: dates[dates.length - 1] || null, scheduled_after_virtual_now: inWindow.filter(r => r.after_virtual_now).length,
    by_collection: byCollection, empty_months: months.filter(m => !byMonth[m].records), longest_gap_days: gap, by_month: byMonth};
}

// Representative records: the first and a summer and winter bill, every outage and advisory chain, and the orders.
const dollars = c => (c < 0 ? '-$' : '$') + (Math.abs(c) / 100).toFixed(2);
function samples(data) {
  const pick = ids => data.bills.filter(b => ids.some(x => b.bill_id.endsWith(x)));
  const bills = [data.bills[0], ...pick(['-2507', '-2601'])].filter((b, i, a) => b && a.indexOf(b) === i).map(b => ({bill_id: b.bill_id, closed_at: b.closed_at,
    period: `${b.period.from} to ${b.period.to}`, lines: b.lines.map(l => `${l.description} ${dollars(l.amount_cents)}`).join('; '), total: dollars(b.total_cents), due: b.due_date}));
  const outages = data.outages.map(o => ({outage_id: o.outage_id, service: o.service_type, cause: o.cause, versions: o.versions.map(v => `${v.status} ${v.at}${v.etr ? ' (etr ' + v.etr + ')' : ''}`).join(' → ')}));
  const advisories = data.advisories.map(a => ({advisory_id: a.advisory_id, kind: a.versions[0].kind, versions: a.versions.map(v => `${v.msg_type} ${v.issued_at}`).join(' → ')}));
  const orders = data.orders.map(o => ({order_id: o.order_id, type: o.type, service: o.service_type, created_at: o.created_at, date: o.date, status: o.status}));
  return {bills, outages, advisories, orders};
}

function count() {
  const sources = [], all = [];
  const declared = {}, loadedBy = {};
  for (const s of SOURCES) {
    const l = load(s);
    if (l.errors.length) throw new Error(s.seed + ': ' + l.errors.join('; '));
    const events = s.events ? JSON.parse(read(s.events)) : [];
    sources.push({source: s.source, dataset: s.dataset, provenance: 'real public records (rates, outages) with synthetic account records', file: s.seed, sha256: sha256(s.seed), bytes: read(s.seed).length,
      account_id: l.data.account_id, time_zone: l.data.preferences.time_zone, virtual_now: l.now, loaded_records: l.loaded,
      excluded: Object.fromEntries(Object.keys(EXCLUDED).map(k => [k, l.data[k].length])),
      staged_events: events.length ? {file: s.events, sha256: sha256(s.events), count: events.length, first: events[0].at, last: events.at(-1).at} : null,
      ...summarize(l.records), samples: samples(l.data),
      scheduled: l.records.filter(x => x.after_virtual_now).map(x => `${x.collection} ${x.id} on ${x.date}`).join(', ') + ' (scheduled, not past history)'});
    all.push(...l.records);
    loadedBy[s.dataset] = (loadedBy[s.dataset] || 0) + l.loaded;
  }
  for (const file of Object.keys(loadedBy)) {
    const d = JSON.parse(read(file));
    declared[file] = {dataset_id: d.dataset_id, version: d.version, sha256: sha256(file), expected_records: d.expected_counts.records, loaded_records: loadedBy[file]};
    if (d.expected_counts.records !== loadedBy[file]) throw new Error(`${file} expects ${d.expected_counts.records} records; ${loadedBy[file]} loaded`);
  }
  // Real and synthetic, by record kind and month: each seed's records counted with their label
  // (evidence/data/labels.json); the rate revisions every bill is priced with are counted by effective month.
  const labels = JSON.parse(read('evidence/data/labels.json')), LB = ['real', 'mixed', 'filled', 'synthetic'];
  const share = {};
  const add = (kind, m, lb) => { const k = (share[kind] = share[kind] || {}); const c = (k[m] = k[m] || {real: 0, mixed: 0, filled: 0, synthetic: 0}); c[lb]++; };
  for (const x of all) add(x.collection, x.date.slice(0, 7), (labels[x.id] || {}).label || 'synthetic');
  for (const s of SOURCES) for (const r of load(s).data.rates) add('rates', r.effective_from.slice(0, 7), (labels[r.rate_id] || {}).label || 'synthetic');
  const real_share = Object.fromEntries(Object.entries(share).map(([k, by]) => {
    const total = LB.reduce((t, l) => ({...t, [l]: Object.values(by).reduce((n, c) => n + c[l], 0)}), {});
    return [k, {total, by_month: Object.fromEntries(Object.keys(by).sort().map(m => [m, by[m]]))}];
  }));
  return {scope: 'Environment dataset coverage: the delivered data, the core fixture (contribution/dataset.json) and the three scenario packs (examples/packs/dataset.json)',
    window: {from: FROM, to: TO}, time_zone: TZ, date_fields: Object.fromEntries(Object.entries(FIELDS).map(([c, [f]]) => [c, f])), excluded: EXCLUDED,
    invalid_or_missing_dates: 'none (a record without a valid date fails the count)', datasets: declared, sources, global: summarize(all), real_share};
}

function markdown(r) {
  const L = [], g = r.global;
  L.push('# Homegrid dataset coverage', '');
  L.push('Generated by `npm run coverage` (`scripts/coverage.cjs`); `npm run check` fails if this file is stale. Do not edit by hand.', '');
  L.push(`- **Scope:** ${r.scope}.`);
  L.push(`- **Window:** ${r.window.from} to ${r.window.to}, inclusive. **Time zone:** \`${r.time_zone}\`; every timestamp is normalized to its local date there, and date-only values (appointment windows) are taken as written. Three of the four accounts are in Wexley (Central time); Sam's account is in Fairmont (Eastern time), whose 23:59 cycle closes still fall on the same date in Central time.`);
  L.push('- **Provenance:** public record kinds rest on real sources; the account\'s own records are synthetic. Every bill is priced at the published residential rates in effect for its period (an electric utility\'s tiered schedule, 5 revisions from 2025-01-01, and a water district\'s schedule, 3 fiscal years), copied from the saved rate sheets. Every electricity outage is a real outage record (a shutoff circuit, a county outage episode or an outage from the utility\'s public outage map) placed on the fictional streets with its times, estimates and cause as published. Usage, bills, payments, orders, internet outages and notices are written by `scripts/generate-fixtures.cjs` (seeded, deterministic), which runs Homegrid\'s own tool and event handlers in time order, so every bill, payment, notice and status is one the App itself computed. No record describes a real customer or address. Labels, sources and the real-data check: `evidence/data/`.');
  L.push(`- **Loading:** each seed passes the seed schema and the App's \`validateSeed\` with its own binding and \`virtual_now\`, as \`env.load_seed\` does, and only records in \`plugin.records\` are counted. ${Object.entries(r.datasets).map(([f, d]) => `\`${f}\` (\`${d.dataset_id}\` ${d.version}) declares ${d.expected_records} records, ${d.loaded_records} loaded`).join('; ')}.`);
  L.push(`- **Date fields:** ${Object.entries(r.date_fields).map(([c, f]) => `\`${c}.${f}\``).join(', ')}.`);
  L.push(`- **Excluded:** ${Object.entries(r.excluded).map(([c, why]) => `\`${c}\` (${why})`).join('; ')}. Invalid or missing dates: ${r.invalid_or_missing_dates}.`, '');
  L.push('## Sources', '');
  L.push('| Source | File | sha256 | Account | `virtual_now` | Loaded records | Dated records in window | Distinct dates | Distinct dates without billing | Earliest | Latest |');
  L.push('| :--- | :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: | :--- | :--- |');
  for (const s of r.sources) L.push(`| ${s.source} | \`${s.file}\` | \`${s.sha256.slice(0, 16)}…\` | ${s.account_id} | ${s.virtual_now} | ${s.loaded_records} | ${s.records} | ${s.distinct_dates} | ${s.distinct_dates_outside_billing} | ${s.earliest} | ${s.latest} |`);
  L.push('', `**Excluded lists, per seed** (${r.sources.map(s => s.source).join(' / ')}): ` +
    Object.keys(r.excluded).map(k => `\`${k}\` ${r.sources.map(s => s.excluded[k]).join(' / ')}`).join(', ') + '.');
  L.push('', `**Global (all four seeds, deduplicated by date):** ${g.records} dated records on **${g.distinct_dates} distinct dates**, ${g.earliest} to ${g.latest}. ` +
    `Without bills, payments and their notices, ${g.distinct_dates_outside_billing} distinct dates remain (orders, appointments, activations, outages, reports, advisories, arrangements and their notices). ` +
    `Out of window: ${g.out_of_window}. Dated after a seed's \`virtual_now\`: ${g.scheduled_after_virtual_now} (${r.sources.filter(x => x.scheduled_after_virtual_now).map(x => `${x.source}: ${x.scheduled}`).join('; ') || 'none'}). ` +
    `By collection: ${Object.entries(g.by_collection).map(([c, n]) => `${c} ${n}`).join(', ')}.`, '');
  L.push('## Real and synthetic, by record kind and month', '', 'Counted per seed (a record in two seeds counts twice), with its label in `evidence/data/labels.json`: real, mixed (a real record with named fields changed, e.g. moved to a fictional street), filled or synthetic. `rates` are the rate revisions each seed carries (its `rates` list), by the month they took effect.', '');
  const rs = r.real_share, kinds = Object.keys(rs).sort();
  L.push('| Record kind | real | mixed | filled | synthetic | Real or mixed |', '| :--- | ---: | ---: | ---: | ---: | ---: |');
  for (const k of kinds) { const t = rs[k].total, n = t.real + t.mixed + t.filled + t.synthetic; L.push(`| ${k} | ${t.real} | ${t.mixed} | ${t.filled} | ${t.synthetic} | ${Math.round(100 * (t.real + t.mixed) / n)}% |`); }
  const pub = kinds.filter(k => ['rates', 'outages', 'advisories'].includes(k));
  L.push('', 'Public kinds by month (real + mixed / all):', '', `| Month | ${pub.join(' | ')} |`, `| :--- | ${pub.map(() => '---:').join(' | ')} |`);
  for (const m of months) L.push(`| ${m} | ${pub.map(k => { const c = rs[k].by_month[m]; return c ? `${c.real + c.mixed} / ${c.real + c.mixed + c.filled + c.synthetic}` : '—'; }).join(' | ')} |`);
  L.push('');
  L.push('## By month', '', 'Each cell is records / distinct dates.', '');
  L.push(`| Month | ${r.sources.map(s => s.source).join(' | ')} | All seeds | Non-billing records (all seeds) |`);
  L.push(`| :--- | ${r.sources.map(() => '---:').join(' | ')} | ---: | :--- |`);
  for (const m of months) {
    const cell = x => `${x.records} / ${x.dates}`, kinds = g.by_month[m].by_collection;
    const other = Object.entries(kinds).filter(([c]) => !['bills', 'payments', 'notifications'].includes(c)).map(([c, n]) => `${c} ${n}`).join(', ');
    L.push(`| ${m} | ${r.sources.map(s => cell(s.by_month[m])).join(' | ')} | **${cell(g.by_month[m])}** | ${other || '—'} |`);
  }
  L.push('', '## Gaps', '');
  L.push(`- **All seeds:** ${g.empty_months.length ? 'no records in ' + g.empty_months.join(', ') : 'every month from 2025-01 to 2026-12 has records'}; the longest run without any record is ${g.longest_gap_days.days} days (${g.longest_gap_days.from} to ${g.longest_gap_days.to}).`);
  for (const s of r.sources) L.push(`- **${s.source}:** ${s.empty_months.length ? 'no records in ' + s.empty_months.join(', ') : 'records in every month'}; longest gap ${s.longest_gap_days.days} days (${s.longest_gap_days.from} to ${s.longest_gap_days.to}).`);
  L.push('- **The end of 2026 is partial by design.** Each seed\'s history stops at its `virtual_now` (' + r.sources.map(s => `${s.source} ${s.virtual_now.slice(0, 10)}`).join(', ') + '). What follows is staged as the pack\'s scenario events, not seeded as history: ' +
    r.sources.filter(s => s.staged_events).map(s => `${s.source} ${s.staged_events.count} events, ${s.staged_events.first.slice(0, 10)} to ${s.staged_events.last.slice(0, 10)}`).join('; ') + '. The core fixture\'s scenario is the move in `tests/helpers.cjs` and `examples/scenario.json`.');
  L.push('- **Billing is monthly.** Bills close on the last day of each month and payments follow 2–9 days before the due date (or the day after it, on autopay), so most dates come from that cycle; the column above shows what each month holds besides it.', '');
  L.push('## Representative content', '', 'As stored (times in the account\'s zone).', '');
  for (const s of r.sources) {
    L.push(`### ${s.source}`, '', '| Bill | Closed | Period | Lines | Total | Due |', '| :--- | :--- | :--- | :--- | ---: | :--- |');
    for (const b of s.samples.bills) L.push(`| ${b.bill_id} | ${b.closed_at} | ${b.period} | ${b.lines} | ${b.total} | ${b.due} |`);
    L.push('', '| Outage | Service | Cause | Versions |', '| :--- | :--- | :--- | :--- |');
    for (const o of s.samples.outages) L.push(`| ${o.outage_id} | ${o.service} | ${o.cause} | ${o.versions} |`);
    if (s.samples.advisories.length) {
      L.push('', '| Advisory | Kind | Versions |', '| :--- | :--- | :--- |');
      for (const a of s.samples.advisories) L.push(`| ${a.advisory_id} | ${a.kind} | ${a.versions} |`);
    }
    L.push('', '| Order | Type | Service | Created | Date | Status |', '| :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const o of s.samples.orders) L.push(`| ${o.order_id} | ${o.type} | ${o.service} | ${o.created_at} | ${o.date} | ${o.status} |`);
    L.push('');
  }
  L.push('## Reproduce', '', '```sh', 'cd apps/homegrid', 'npm run build      # regenerate the seeds (deterministic; npm run check fails on drift)', 'npm run coverage   # recount and rewrite evidence/coverage.{json,md}',
    'sha256sum fixtures/minimal.json examples/packs/*/seed.json', '```', '');
  L.push('`tests/runtime.integration.cjs` also loads every seed through the real runtime (`env.load_seed`) and reads its bills back with the Agent\'s `homegrid.bills.list`, checking the count and the first and last billing periods.', '');
  return L.join('\n');
}

function run({check = false} = {}) {
  const r = count();
  const outputs = {'evidence/coverage.json': JSON.stringify(r, null, 2) + '\n', 'evidence/coverage.md': markdown(r)};
  for (const [file, text] of Object.entries(outputs)) {
    const target = path.join(root, file);
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) throw new Error('Coverage report is stale: ' + file + ' (run npm run coverage)'); }
    else { fs.mkdirSync(path.dirname(target), {recursive: true}); fs.writeFileSync(target, text); }
  }
  return r;
}

module.exports = {count, run};
if (require.main === module) {
  const r = run({check: process.argv.includes('--check')});
  console.log(JSON.stringify({records: r.global.records, distinct_dates: r.global.distinct_dates, without_billing: r.global.distinct_dates_outside_billing,
    earliest: r.global.earliest, latest: r.global.latest, empty_months: r.global.empty_months}));
}
