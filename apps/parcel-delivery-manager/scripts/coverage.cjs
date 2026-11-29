#!/usr/bin/env node
'use strict';
// Reproducible date coverage of the delivered data. It reads the files as they are on disk,
// exactly as env.load_seed receives them, and counts the calendar dates on which something
// happened, in one declared time zone. It does not use the generator.
//
//   node scripts/coverage.cjs            write fixtures/history/coverage.json and docs/data-coverage.md
//   node scripts/coverage.cjs --check    recompute and fail if either file differs
//   node scripts/coverage.cjs --print    print the summary only
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const t = require('../src/time.cjs');

const root = path.resolve(__dirname, '..');
const ZONE = 'America/Toronto';
const WINDOW = {from: '2025-01-01', to: '2026-12-31'};
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const sha256 = text => crypto.createHash('sha256').update(text).digest('hex');
const localDay = value => t.localDate(Date.parse(value), ZONE);

// What counts as an occurrence, per record type. Each entry is one thing that happened at one time.
const SOURCES = [
  {id: 'shipments', field: 'shipments[].timeline[].at', what: 'Parcel events: label, transit, delivery attempts, readiness, handoff, return',
    records: d => d.shipments, occurrences: d => d.shipments.flatMap(s => s.timeline.map((e, i) => ({id: s.id + '#' + i, at: e.at})))},
  {id: 'changes', field: 'changes[].history[].at', what: 'Delivery change requests and their decisions',
    records: d => d.changes, occurrences: d => d.changes.flatMap(c => c.history.map((e, i) => ({id: c.id + '#' + i, at: e.at})))},
  {id: 'grants', field: 'grants[].history[].at', what: 'Collector authorizations: created, replaced, revoked, used',
    records: d => d.grants, occurrences: d => d.grants.flatMap(g => g.history.map((e, i) => ({id: g.id + '#' + i, at: e.at})))},
  {id: 'passes', field: 'passes[].issued_at, passes[].ended_at', what: 'Collection passes: issued and ended',
    records: d => d.passes, occurrences: d => d.passes.flatMap(p => [{id: p.id + '#issued', at: p.issued_at}, ...(p.ended_at ? [{id: p.id + '#ended', at: p.ended_at}] : [])])},
  {id: 'notices', field: 'notices[].at', what: 'In-app notices sent to the recipient or a collector',
    records: d => d.notices, occurrences: d => d.notices.map(n => ({id: n.id, at: n.at}))}
];
// Dates that are stored but are not things that happened; never counted.
const EXCLUDED = [
  {field: 'shipments[].plan.delivery_date, plan.hold_until, estimated_delivery', reason: 'Planned or estimated days, not occurrences; some lie after the window for parcels still open at its end.',
    values: d => d.shipments.flatMap(s => [s.plan.delivery_date, s.plan.hold_until, s.estimated_delivery]).filter(Boolean)},
  {field: 'shipments[].pickup.deadline, attempt.action_deadline; grants[].expires_at; passes[].expires_at', reason: 'Deadlines and expiry times: limits on the future, not occurrences.',
    values: d => [...d.shipments.flatMap(s => [s.pickup?.deadline, s.attempt?.action_deadline]), ...d.grants.map(g => g.expires_at), ...d.passes.map(p => p.expires_at)].filter(Boolean).map(localDay)},
  {field: 'pickup_points[].updated_at', reason: 'Directory metadata. A point\'s closures and reopenings reach people as notices, which are counted.',
    values: d => d.pickup_points.map(p => localDay(p.updated_at))},
  {field: 'created_at, updated_at, completed_at, decided_at, ready_at and similar fields', reason: 'Copies of a timeline or history entry that is already counted.', values: () => []}
];

function measure(data) {
  const months = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(y + '-' + String(m).padStart(2, '0'));
  const all = new Set(), outside = [], invalid = [];
  const sources = SOURCES.map(source => {
    const dates = new Set(), perMonth = Object.fromEntries(months.map(m => [m, {occurrences: 0, dates: new Set()}]));
    let counted = 0;
    for (const o of source.occurrences(data)) {
      if (!Number.isFinite(Date.parse(o.at))) { invalid.push(source.id + ' ' + o.id); continue; }
      const day = localDay(o.at);
      if (day < WINDOW.from || day > WINDOW.to) { outside.push(source.id + ' ' + o.id + ' ' + day); continue; }
      counted++; dates.add(day); all.add(day);
      const bucket = perMonth[day.slice(0, 7)]; bucket.occurrences++; bucket.dates.add(day);
    }
    return {id: source.id, date_field: source.field, what: source.what, records: source.records(data).length, occurrences: counted, distinct_dates: dates.size,
      earliest: [...dates].sort()[0] ?? null, latest: [...dates].sort().at(-1) ?? null, perMonth};
  });
  const sorted = [...all].sort();
  // Gaps: runs of calendar days inside the window on which nothing is recorded.
  const gaps = [];
  let previous = t.addDays(WINDOW.from, -1);
  for (const day of [...sorted, t.addDays(WINDOW.to, 1)]) {
    const length = Math.round((Date.parse(day) - Date.parse(previous)) / 86400000) - 1;
    if (length > 0) gaps.push({from: t.addDays(previous, 1), to: t.addDays(day, -1), days: length});
    previous = day;
  }
  const shippedIn = month => data.shipments.filter(s => localDay(s.created_at).slice(0, 7) === month);
  const byMonth = months.map(month => ({month, parcels_shipped: shippedIn(month).length,
    by_recipient: Object.fromEntries([...new Set(data.shipments.map(s => s.recipient_person_id))].sort().map(p => [p, shippedIn(month).filter(s => s.recipient_person_id === p).length])),
    occurrences: sources.reduce((sum, s) => sum + s.perMonth[month].occurrences, 0), distinct_dates: sorted.filter(d => d.startsWith(month)).length,
    by_source: Object.fromEntries(sources.map(s => [s.id, {occurrences: s.perMonth[month].occurrences, distinct_dates: s.perMonth[month].dates.size}]))}));
  const days = Math.round((Date.parse(WINDOW.to) - Date.parse(WINDOW.from)) / 86400000) + 1;
  return {
    records: sources.reduce((sum, s) => sum + s.records, 0), occurrences: sources.reduce((sum, s) => sum + s.occurrences, 0),
    distinct_dates: sorted.length, window_days: days, earliest: sorted[0] ?? null, latest: sorted.at(-1) ?? null,
    months_with_activity: byMonth.filter(m => m.occurrences > 0).length, months_without_activity: byMonth.filter(m => !m.occurrences).map(m => m.month),
    out_of_window: outside, invalid_dates: invalid,
    sources: sources.map(({perMonth, ...s}) => s), by_month: byMonth,
    gaps: {count: gaps.length, longest_days: Math.max(0, ...gaps.map(g => g.days)), five_days_or_more: gaps.filter(g => g.days >= 5)},
    excluded: EXCLUDED.map(x => { const values = x.values(data); return {field: x.field, reason: x.reason, values: values.length, after_window: values.filter(v => v > WINDOW.to).length}; })
  };
}

function report() {
  const index = JSON.parse(read('fixtures/history/index.json')), ledgerText = read('fixtures/history/ledger.json'), ledger = JSON.parse(ledgerText);
  const hash = sha256(ledgerText);
  if (hash !== index.ledger_sha256) throw Error('fixtures/history/ledger.json does not match the hash in its index. Run node scripts/build-history.cjs');
  const smokeFiles = ['fixtures/minimal.json', ...fs.readdirSync(path.join(root, 'fixtures/seeds')).filter(f => /^\d\d-.*\.json$/.test(f)).sort().map(f => 'fixtures/seeds/' + f)];
  const smoke = smokeFiles.map(file => { const text = read(file), data = JSON.parse(text), dates = new Set(SOURCES.flatMap(s => s.occurrences(data)).map(o => localDay(o.at)));
    return {file, sha256: sha256(text), parcels: data.shipments.length, distinct_dates: dates.size, earliest: [...dates].sort()[0], latest: [...dates].sort().at(-1), dates}; });
  const smokeDates = new Set(smoke.flatMap(s => [...s.dates]));
  const sample = id => { const s = ledger.shipments.find(x => x.id === id); return {id: s.id, recipient_person_id: s.recipient_person_id, sender_label: s.sender_label, contents_label: s.contents_label,
    policy_id: s.policy_id, status: s.status, timeline: s.timeline.map(e => ({at: e.at, local: t.sayTime(e.at, ZONE), kind: e.kind, summary: e.summary}))}; };
  const pick = test => ledger.shipments.find(test)?.id;
  const has = (s, kind) => s.timeline.some(e => e.kind === kind);
  return {
    schema: 'parcel-delivery-manager.data-coverage.v1',
    scope: 'Evaluation dataset fixtures/history/ledger.json, as loaded by env.load_seed. Smoke fixtures are reported separately and are not part of the coverage claim.',
    time_zone: ZONE, window: {...WINDOW, inclusive: true},
    counting_rule: 'Every timestamp is converted to a calendar date in the time zone above. A date counts once however many records fall on it. Only occurrences are counted; planned days, deadlines and directory metadata are excluded and listed.',
    provenance: {real_records: 0, synthetic_records: ledger.shipments.length + ledger.changes.length + ledger.grants.length + ledger.passes.length + ledger.notices.length, mixed_records: 0,
      statement: 'Entirely synthetic. No record was observed, collected or copied from a real carrier, person or parcel. People, senders, addresses, tracking numbers and events are fictional. ' +
        'Records dated after the generation date are synthetic like the rest and are not forecasts or observed facts.',
      generator: index.generator, generated_on: 'Deterministic; the output does not depend on the date it is generated.'},
    files: [{file: 'fixtures/history/ledger.json', sha256: hash, bytes: Buffer.byteLength(ledgerText), role: 'evaluation dataset', virtual_now: index.virtual_now},
      {file: 'fixtures/binding.json', sha256: sha256(read('fixtures/binding.json')), role: 'people and accounts the ledger is loaded with'}],
    loading: 'ledger.json is the `data` argument of env.load_seed without transformation; account_id and owner_person_id select the acting person. scripts/load-seed.cjs history loads it; --as-of loads the ledger as it stood at an earlier instant.',
    coverage: measure(ledger),
    representative_records: [pick(s => s.status === 'delivered' && s.timeline.length === 4), pick(s => has(s, 'collector_authorized') && s.status === 'collected'),
      pick(s => has(s, 'delivery_failed') && s.status === 'delivered'), pick(s => has(s, 'hold_ended')), pick(s => has(s, 'relocated')), pick(s => s.status === 'returned' && has(s, 'pickup_ready'))].filter(Boolean).map(sample),
    smoke_fixtures: {note: 'Small seeds for tests and the verifier. They cover a few weeks each by design and do not replace the evaluation dataset.',
      distinct_dates_all_files: smokeDates.size, earliest: [...smokeDates].sort()[0], latest: [...smokeDates].sort().at(-1),
      files: smoke.map(({dates, ...s}) => s)}
  };
}

function markdown(r) {
  const c = r.coverage, lines = [];
  const table = (head, rows) => { lines.push('| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map(row => '| ' + row.join(' | ') + ' |'), ''); };
  lines.push('# Data coverage report', '', '<!-- Generated by scripts/coverage.cjs from the files on disk. Do not edit; run `npm run coverage`. -->', '',
    'Scope: the evaluation dataset `fixtures/history/ledger.json`, exactly as `env.load_seed` receives it. The small seeds used by tests are listed at the end and are not part of the claim.', '',
    '## Result', '');
  table(['Item', 'Value'], [
    ['Coverage window', r.window.from + ' through ' + r.window.to + ', inclusive (' + c.window_days + ' days)'],
    ['Counting time zone', '`' + r.time_zone + '`'],
    ['Earliest and latest date with a record', c.earliest + ' and ' + c.latest],
    ['Distinct dates with at least one record', '**' + c.distinct_dates + '** of ' + c.window_days],
    ['Months with records', c.months_with_activity + ' of 24' + (c.months_without_activity.length ? '; none in ' + c.months_without_activity.join(', ') : '')],
    ['Records', c.records + ' (parcels, change requests, authorizations, passes, notices)'],
    ['Dated occurrences counted', String(c.occurrences)],
    ['Occurrences outside the window', String(c.out_of_window.length)],
    ['Missing or invalid dates', String(c.invalid_dates.length)],
    ['Longest run of days with no record', c.gaps.longest_days + ' days'],
    ['Real, synthetic, mixed records', r.provenance.real_records + ', ' + r.provenance.synthetic_records + ', ' + r.provenance.mixed_records]]);
  lines.push('This is a coverage window, not activity on every date: three people do not receive parcels every day. The gaps are listed below.', '',
    '## Provenance', '', r.provenance.statement, '',
    'Generation: `' + r.provenance.generator.script + '`, ' + r.provenance.generator.method + ' (seed ' + r.provenance.generator.seed + '). ' + r.provenance.generated_on, '');
  table(['File', 'Role', 'sha256'], r.files.map(f => ['`' + f.file + '`', f.role + (f.bytes ? ', ' + f.bytes + ' bytes' : ''), '`' + f.sha256 + '`']));
  lines.push('Loading: ' + r.loading, '', '## Counting rule', '', r.counting_rule, '');
  table(['Source', 'Authoritative date field', 'Records', 'Occurrences', 'Distinct dates', 'Earliest', 'Latest'],
    c.sources.map(s => ['`' + s.id + '`: ' + s.what, '`' + s.date_field + '`', s.records, s.occurrences, s.distinct_dates, s.earliest, s.latest]));
  lines.push('Global count: ' + c.distinct_dates + ' distinct dates after removing duplicates across all sources.', '', '### Excluded from the count', '');
  table(['Field', 'Reason', 'Values', 'After the window'], c.excluded.map(x => ['`' + x.field + '`', x.reason, x.values, x.after_window]));
  lines.push('## By month', '');
  const people = Object.keys(c.by_month[0].by_recipient);
  table(['Month', 'Parcels shipped', ...people.map(p => p.replace('person-', '')), 'Occurrences', 'Distinct dates', ...c.sources.map(s => s.id + ' dates')],
    c.by_month.map(m => [m.month, m.parcels_shipped, ...people.map(p => m.by_recipient[p]), m.occurrences, m.distinct_dates, ...c.sources.map(s => m.by_source[s.id].distinct_dates)]));
  lines.push('## Gaps', '', c.gaps.count + ' runs of days have no record; the longest is ' + c.gaps.longest_days + ' days. Runs of five days or more:', '');
  table(['From', 'To', 'Days'], c.gaps.five_days_or_more.map(g => [g.from, g.to, g.days]));
  lines.push('## Representative records', '', 'Taken from the ledger as stored. Times in the second column are the same instants in the counting time zone.', '');
  for (const s of r.representative_records) {
    lines.push('**' + s.id + '** · ' + s.contents_label + ' from ' + s.sender_label + ' · ' + s.recipient_person_id + ' · ' + s.policy_id + ' · ' + s.status, '');
    table(['Stored (UTC)', 'Local', 'Kind', 'Summary'], s.timeline.map(e => ['`' + e.at + '`', e.local.replace(' Toronto time', ''), e.kind, e.summary]));
  }
  lines.push('## Smoke fixtures (not part of the coverage claim)', '', r.smoke_fixtures.note + ' Together they hold ' + r.smoke_fixtures.distinct_dates_all_files + ' distinct dates, from ' +
    r.smoke_fixtures.earliest + ' to ' + r.smoke_fixtures.latest + '.', '');
  table(['File', 'Parcels', 'Distinct dates', 'Earliest', 'Latest', 'sha256'], r.smoke_fixtures.files.map(f => ['`' + f.file + '`', f.parcels, f.distinct_dates, f.earliest, f.latest, '`' + f.sha256.slice(0, 16) + '…`']));
  lines.push('## Reproduce', '', '```sh', '# from apps/parcel-delivery-manager', 'npm run check:history     # the ledger is what the generator produces', 'npm run check:coverage    # this report is what the count produces from the ledger',
    'node scripts/coverage.cjs --print', '```', '');
  return lines.join('\n');
}

const outputs = () => { const r = report(); return {'fixtures/history/coverage.json': JSON.stringify(r, null, 2) + '\n', 'docs/data-coverage.md': markdown(r)}; };
function build({check = false} = {}) {
  const drift = [];
  for (const [file, expected] of Object.entries(outputs())) {
    const target = path.join(root, file);
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) drift.push(file); }
    else { fs.mkdirSync(path.dirname(target), {recursive: true}); fs.writeFileSync(target, expected); }
  }
  return drift;
}
module.exports = {build, report, measure, SOURCES, ZONE, WINDOW};
if (require.main === module) {
  if (process.argv.includes('--print')) {
    const c = report().coverage;
    console.log('Window ' + WINDOW.from + ' to ' + WINDOW.to + ' (' + ZONE + '): ' + c.distinct_dates + ' distinct dates of ' + c.window_days + ', ' + c.months_with_activity + ' of 24 months, ' +
      c.records + ' records, ' + c.occurrences + ' occurrences, ' + c.out_of_window.length + ' outside the window, longest gap ' + c.gaps.longest_days + ' days.');
    for (const s of c.sources) console.log('  ' + s.id.padEnd(10) + String(s.records).padStart(4) + ' records ' + String(s.occurrences).padStart(5) + ' occurrences ' + String(s.distinct_dates).padStart(4) + ' dates  ' + s.earliest + ' .. ' + s.latest);
  } else {
    const check = process.argv.includes('--check'), drift = build({check});
    if (drift.length) { console.error('Coverage report drift: ' + drift.join(', ') + '. Run node scripts/coverage.cjs'); process.exitCode = 1; }
    else console.log(check ? 'Coverage report matches the ledger.' : 'Wrote the coverage report.');
  }
}
