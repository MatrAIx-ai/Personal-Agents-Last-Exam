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

// ---------- shape: what the data looks like, and what is dense on purpose ----------
const HOUR = 3600000, CLOSED = ['delivered', 'collected', 'returned'];
const has = (s, kind) => s.timeline.some(e => e.kind === kind);
function shape(data) {
  const parcels = data.shipments, n = parcels.length, of = test => parcels.filter(test).length;
  const requested = kind => new Set(data.changes.filter(c => !kind || c.kind === kind).map(c => c.shipment_id));
  const instants = new Set();
  const walk = v => { if (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v)) instants.add(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk({shipments: parcels.map(s => s.timeline), changes: data.changes.map(c => c.history), notices: data.notices.map(x => x.at)});
  const hours = parcels.map(s => Number(t.localClock(Date.parse(s.created_at), ZONE).time.slice(0, 2)));
  const numbers = parcels.map(s => Number(s.tracking_number.replace(/\D/g, ''))).sort((a, b) => a - b);
  const reasons = data.changes.filter(c => c.status === 'rejected' && c.reason && !/^[a-z_]+: /.test(c.reason)).map(c => c.reason);
  // How many parcels are open at once, over the whole window.
  const moves = parcels.flatMap(s => [[Date.parse(s.created_at), 1], ...(s.completed_at ? [[Date.parse(s.completed_at), -1]] : [])]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let open = 0, most = 0, area = 0, previous = moves[0][0];
  for (const [at, step] of moves) { area += open * (at - previous); previous = at; open += step; most = Math.max(most, open); }
  return {
    parcels: n,
    deliberate_density: {
      with_a_change_request: requested().size, with_a_redirect_request: requested('redirect').size, waited_at_a_pickup_point: of(s => has(s, 'pickup_ready')),
      with_a_failed_attempt: of(s => has(s, 'delivery_failed')), with_a_collector_authorization: of(s => has(s, 'collector_authorized')), returned_to_sender: of(s => s.status === 'returned'),
      note: 'These shares are far above a real carrier\'s, on purpose: the workflows this App exists for are changes, pickups, authorizations and recoveries, and a ledger with a realistic one-in-twenty share of them would leave most months with nothing to work on. ' +
        'Volume per person, the time between steps, the seasons and what people order are meant to be ordinary. A Task that needs real-world base rates must not take them from here.'},
    open_at_once: {most, mean: Math.round(area / (previous - moves[0][0]) * 100) / 100,
      note: 'Three people receive a household\'s number of parcels, so few are in motion at any moment. A Task that needs a parcel in a particular state starts at one of the entry points below, or loads the ledger and injects carrier events.'},
    timestamps: {distinct_instants: instants.size, on_a_full_minute: [...instants].filter(x => Date.parse(x) % 60000 === 0).length, on_a_five_minute_mark: [...instants].filter(x => Date.parse(x) % 300000 === 0).length,
      note: 'Carrier scans, requests and decisions are recorded to the second. Deadlines are whole hours after the event that starts them, so they carry its seconds. The only round times are those a person chose: the end of an authorization is picked from full hours.'},
    label_created_hours: {earliest: Math.min(...hours), latest: Math.max(...hours), between_09_and_17: hours.filter(h => h >= 9 && h <= 17).length},
    tracking_numbers: {distinct: new Set(numbers).size, distinct_gaps_between_neighbours: new Set(numbers.slice(1).map((x, i) => x - numbers[i])).size,
      note: 'Nine digits derived from the parcel and a check digit; not issued in sequence.'},
    carrier_refusals: {count: reasons.length, distinct_reasons: new Set(reasons).size}
  };
}
// A parcel's state at an instant, read from its stored timeline only.
function stateAt(s, at) {
  let status = null, pending = false;
  for (const e of s.timeline) {
    if (Date.parse(e.at) > at) break;
    if (e.kind === 'change_requested') pending = true;
    else if (['change_applied', 'change_rejected', 'change_cancelled', 'delivered', 'collected', 'return_started', 'relocated', 'hold_ended'].includes(e.kind)) pending = false;
    status = {label_created: 'in_transit', in_transit: 'in_transit', change_applied: 'in_transit', relocated: 'in_transit', out_for_delivery: 'out_for_delivery', delivery_failed: 'attempt_failed',
      pickup_ready: 'at_pickup', delivered: 'delivered', collected: 'collected', return_started: 'returning', returned: 'returned'}[e.kind] ?? status;
  }
  return status === null ? null : {status, pending};
}
function snapshot(data, at) {
  const open = data.shipments.map(s => ({s, state: stateAt(s, at)})).filter(x => x.state && !CLOSED.includes(x.state.status));
  const count = status => open.filter(x => x.state.status === status).length;
  return {open: open.length, in_transit: count('in_transit'), out_for_delivery: count('out_for_delivery'), at_pickup: count('at_pickup'), attempt_failed: count('attempt_failed'), returning: count('returning'),
    pending_requests: open.filter(x => x.state.pending).length,
    current_authorizations: data.grants.filter(g => Date.parse(g.created_at) <= at && at < Math.min(Date.parse(g.expires_at), g.ended_at ? Date.parse(g.ended_at) : Infinity)).length,
    recipients: [...new Set(open.map(x => x.s.recipient_person_id.replace('person-', '')))].sort(), parcels: open.map(x => x.s.id).sort()};
}
// One daytime hour per quarter at which the most is going on: many open parcels in many different
// states. The earliest such hour wins a tie.
function entryPoints(data) {
  const best = new Map();
  for (let day = WINDOW.from; day <= WINDOW.to; day = t.addDays(day, 1)) {
    for (let hour = 8; hour <= 21; hour++) {
      const at = t.startOfDay(day, ZONE) + hour * HOUR, snap = snapshot(data, at);
      const kinds = ['in_transit', 'out_for_delivery', 'at_pickup', 'attempt_failed', 'returning'].filter(k => snap[k]).length + (snap.pending_requests ? 1 : 0) + (snap.current_authorizations ? 1 : 0);
      const quarter = day.slice(0, 4) + ' Q' + (Math.floor((Number(day.slice(5, 7)) - 1) / 3) + 1), score = kinds * 10 + snap.open;
      if (!best.has(quarter) || score > best.get(quarter).score) best.set(quarter, {quarter, score, as_of: new Date(at).toISOString().replace('.000Z', 'Z'), local: t.sayTime(at, ZONE), ...snap});
    }
  }
  return [...best.values()].map(({score, ...entry}) => entry);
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
    shape: shape(ledger),
    entry_points: {note: 'Instants at which to start a Task, one per quarter: the full hour of the day, in the counting time zone, with the most parcels open in the most different states. ' +
      'Each is read from the stored timelines; scripts/load-seed.cjs history --as-of <instant> loads the ledger as it stood then, with nothing from later.', instants: entryPoints(ledger)},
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
  const sh = r.shape, d = sh.deliberate_density, share = n => n + ' of ' + sh.parcels + ' (' + Math.round(n / sh.parcels * 100) + '%)';
  lines.push('## Shape of the data', '', 'What is ordinary and what is dense on purpose, counted from the ledger on disk.', '');
  table(['Measure', 'Value', 'Note'], [
    ['Parcels with a change request', share(d.with_a_change_request), 'Deliberately dense'],
    ['Parcels with a request to redirect to a pickup point', share(d.with_a_redirect_request), 'Deliberately dense'],
    ['Parcels that waited at a pickup point', share(d.waited_at_a_pickup_point), 'Deliberately dense; includes parcels sent straight to a locker'],
    ['Parcels with a failed delivery attempt', share(d.with_a_failed_attempt), 'Deliberately dense'],
    ['Parcels with a collector authorization', share(d.with_a_collector_authorization), 'Deliberately dense'],
    ['Parcels returned to the sender', share(d.returned_to_sender), ''],
    ['Parcels open at the same time', 'at most ' + sh.open_at_once.most + ', ' + sh.open_at_once.mean + ' on average', 'Ordinary for three people'],
    ['Distinct instants', sh.timestamps.distinct_instants + '; ' + sh.timestamps.on_a_full_minute + ' on a full minute, ' + sh.timestamps.on_a_five_minute_mark + ' of those on a five-minute mark', 'Recorded to the second'],
    ['Hour at which a label was created', sh.label_created_hours.earliest + ':00 to ' + sh.label_created_hours.latest + ':59; ' + sh.label_created_hours.between_09_and_17 + ' of ' + sh.parcels + ' between 09:00 and 17:59', 'Local time'],
    ['Tracking numbers', sh.tracking_numbers.distinct + ' distinct; ' + sh.tracking_numbers.distinct_gaps_between_neighbours + ' different gaps between neighbours when sorted', sh.tracking_numbers.note],
    ['Requests the carrier refused', sh.carrier_refusals.count + ', with ' + sh.carrier_refusals.distinct_reasons + ' different reasons', '']]);
  lines.push(d.note, '', sh.timestamps.note, '', sh.open_at_once.note, '',
    '## Entry points for Tasks', '', r.entry_points.note, '');
  table(['Quarter', 'Start at (UTC)', 'Local', 'Open parcels', 'In transit', 'Out for delivery', 'Ready for pickup', 'Failed, waiting for a choice', 'Returning', 'Pending requests', 'Current authorizations', 'Recipients'],
    r.entry_points.instants.map(e => [e.quarter, '`' + e.as_of + '`', e.local.replace(' Toronto time', ''), e.open, e.in_transit, e.out_for_delivery, e.at_pickup, e.attempt_failed, e.returning, e.pending_requests, e.current_authorizations, e.recipients.join(', ')]));
  lines.push('For example: `node scripts/load-seed.cjs history --as-of ' + r.entry_points.instants[0].as_of + ' --run task`.', '');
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
module.exports = {build, report, measure, shape, snapshot, entryPoints, SOURCES, ZONE, WINDOW};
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
