'use strict';
// Coverage of the Waypoint, Skyline and Harbor 2025-2026 evaluation dataset, counted over the
// records Core actually holds after loading each seed.
//
//   node examples/workflows/points-trip/dataset/coverage.cjs [--write]
//
// For every file in apps/<app>/data/corpus/, an Infra client loads the seed with env.load_seed
// (with the App's dataset descriptor in the bundle) on a fresh run, reads it back with env.snapshot,
// and checks it equals the file. Dated rows are taken from that snapshot with one authoritative
// date field per row type (TYPES below), joined to apps/<app>/data/provenance.json for their
// real / mixed / synthetic label and sources, and counted in America/Chicago. Two quality checks
// run on the same rows: repeated values (the same content under different IDs) and fixed
// intervals (rows of one type in one account spaced by the same gap). With --write the report goes
// to docs/validation/points-and-awards-dataset-coverage.md and coverage.json here.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '../../../..');
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const registry = path.join(root, 'registry.points.json');
const ZONE = 'America/Chicago', FROM = '2025-01-01', TO = '2026-12-31';
const APPS = ['waypoint', 'skyline', 'harbor'];

// Row types with their authoritative date (the date the represented thing happened) and the value compared for repeats.
const strip = x => { const {id, at, created_at, updated_at, history, balance_after, locator, confirmation, charge_ids, ...rest} = x; return JSON.stringify(rest); };
const TYPES = {
  waypoint:d => [
    ...d.ledger.map(x => ['ledger_' + x.kind, 'ledger:' + x.id, x.at, 'ledger[].at', x.description + '|' + x.points]),
    ...d.transfers.map(x => [x.kind, 'transfer:' + x.id, x.created_at, 'transfers[].created_at (when it was requested)', strip(x)]),
    ...d.bonuses.map(x => ['bonus', 'bonus:' + x.id, x.created_at, 'bonuses[].created_at (when it was announced)', strip(x)])],
  skyline:d => [
    ...d.bookings.map(x => ['booking', 'booking:' + x.id, x.created_at, 'bookings[].created_at (when it was ticketed)', JSON.stringify([x.segments, x.passenger_ids])]),
    ...d.notices.map(x => ['notice_' + x.kind, 'notice:' + x.id, x.created_at, 'notices[].created_at', x.title + '|' + x.body]),
    ...d.ledger.map(x => ['ledger_' + x.kind, 'ledger:' + x.id, x.at, 'ledger[].at', strip(x)])],
  harbor:d => [
    ...d.reservations.map(x => ['reservation', 'reservation:' + x.id, x.created_at, 'reservations[].created_at (when it was booked)', JSON.stringify([x.hotel_id, x.check_in, x.check_out])]),
    ...d.notices.map(x => ['notice_' + x.kind, 'notice:' + x.id, x.created_at, 'notices[].created_at', x.title + '|' + x.body]),
    ...d.certificates.map(x => ['certificate', 'certificate:' + x.id, x.created_at, 'certificates[].created_at (when it was issued)', strip(x)]),
    ...d.ledger.map(x => ['ledger_' + x.kind, 'ledger:' + x.id, x.at, 'ledger[].at', strip(x)])]
};
const UNDATED = {waypoint:'partners and household (account settings)', skyline:'airports, award chart rows and flights (the airline\'s schedule the member searched; flights are dated by departure, not by when they were published)',
  harbor:'hotels (20 fictional hotels per account; 3 have real holiday blackout dates) and the award chart'};
// Types that are periodic by design: their equal gaps are the program's calendar, not a generator artifact.
const PERIODIC = {'waypoint.bonus':'transfer bonuses announced to every account on the same dates', 'harbor.notice_category_change':'the yearly category change, announced to every account at once',
  'harbor.certificate':'one certificate a year on the card anniversary', 'waypoint.ledger_opening':'one per account'};

const dayIn = value => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone:ZONE, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(new Date(value)).map(x => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day;
};
const months = (() => { const out = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(y + '-' + String(m).padStart(2, '0')); return out; })();

async function loadApp(appId, stateDir) {
  const plugin = require(path.join(root, 'apps', appId, 'plugin.cjs'));
  const descriptor = require(path.join(root, 'apps', appId, 'data/dataset.json'));
  const prov = require(path.join(root, 'apps', appId, 'data/provenance.json'));
  const dir = path.join(root, 'apps', appId, 'data/corpus');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort();
  const loaded = [];
  for (const file of files) {
    const infra = new Client(appId, 'infra', 'coverage-' + path.basename(file, '.json'), path.join(stateDir, file), 'coverage', {registry, initialProfile:'sandbox'});
    await infra.initialize();
    try {
      const bytes = fs.readFileSync(path.join(dir, file)), {seed, binding} = JSON.parse(bytes);
      const listed = prov.seeds.find(s => s.file === 'data/corpus/' + file);
      assert.ok(listed, file + ' is not listed in provenance.json');
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), listed.sha256, file + ' hash differs from provenance.json');
      const snap = await infra.call('env.snapshot'), bundle = structuredClone(snap.snapshot.resources.bundle);
      bundle.dataset = {...structuredClone(descriptor), expected_counts:{records:plugin.records(seed).length, assets:0}};
      bundle.catalog.assets = []; bundle.blobs = {};
      const out = await infra.call('env.load_seed', {expected_version:snap.version, request_id:'coverage-' + file, data:seed, binding, policies:snap.snapshot.policies, bundle,
        virtual_now:'2026-12-31T23:59:59-06:00'});
      assert.equal(out.status, 'ready', file + ': ' + JSON.stringify(out).slice(0, 300));
      const back = (await infra.call('env.snapshot')).snapshot.data;
      assert.deepEqual(back, seed, file + ': the loaded state differs from the file');
      loaded.push({file, seed:path.basename(file, '.json'), data:back, sha256:listed.sha256, records:plugin.records(back).length});
    } finally { await infra.close(); }
  }
  return {appId, loaded, prov};
}

function count(results) {
  const rows = [], errors = [], fields = {};
  for (const {appId, loaded, prov} of results) {
    const labels = new Map(prov.rows.filter(r => !r.reference && r.date).map(r => [r.seed + '|' + r.record, r]));
    const seen = new Set();
    for (const s of loaded) for (const [type, record, date, field, value] of TYPES[appId](s.data)) {
      fields[appId + '.' + type] = field;
      const key = s.seed + '|' + record, label = labels.get(key);
      if (!label) { errors.push(appId + ': no provenance for ' + key); continue; }
      seen.add(key);
      if (!date) { errors.push(appId + ': no date for ' + key); continue; }
      rows.push({app:appId, seed:s.seed, type, record, at:date, day:dayIn(date), kind:label.kind, sources:label.sources, value});
    }
    for (const key of labels.keys()) if (!seen.has(key)) errors.push(appId + ': provenance row without a loaded record ' + key);
  }
  return {rows, errors, fields};
}

// Repeated values: rows of one type in one account whose compared value is identical.
// Fixed intervals: within one account and type (at least 8 rows), the share of consecutive gaps equal to the most common gap.
function quality(rows) {
  const groups = {};
  for (const r of rows) (groups[r.app + '.' + r.type] = groups[r.app + '.' + r.type] || []).push(r);
  const repeated = [], intervals = [];
  for (const [type, list] of Object.entries(groups).sort()) {
    const bySeed = list.reduce((m, r) => ((m[r.seed] = m[r.seed] || []).push(r), m), {});
    let dup = 0;
    for (const seedRows of Object.values(bySeed)) {
      const seen = new Map();
      for (const r of seedRows) seen.set(r.value, (seen.get(r.value) || 0) + 1);
      for (const n of seen.values()) if (n > 1) dup += n - 1;
    }
    repeated.push({type, rows:list.length, repeated_rows:dup, share:+(dup / list.length).toFixed(3)});
    let worst = null;
    for (const [seed, seedRows] of Object.entries(bySeed)) {
      if (seedRows.length < 8) continue;
      const t = seedRows.map(r => Date.parse(r.at)).sort((a, b) => a - b), gaps = t.slice(1).map((x, i) => Math.round((x - t[i]) / 60000));
      const counts = gaps.reduce((m, g) => m.set(g, (m.get(g) || 0) + 1), new Map());
      const [gap, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0], share = n / gaps.length;
      if (!worst || share > worst.share) worst = {seed, gap_minutes:gap, share:+share.toFixed(3), gaps:gaps.length};
    }
    if (worst) intervals.push({type, ...worst, periodic:PERIODIC[type] || null, flagged:worst.share > 0.5 && !PERIODIC[type]});
  }
  return {repeated, intervals};
}

function report(results, {rows, errors, fields}) {
  const inside = rows.filter(r => r.day >= FROM && r.day <= TO), before = rows.filter(r => r.day < FROM), after = rows.filter(r => r.day > TO);
  const distinct = list => new Set(list.map(r => r.day)).size;
  const by = (list, f) => list.reduce((m, r) => { const k = f(r); (m[k] = m[k] || []).push(r); return m; }, {});
  const {repeated, intervals} = quality(inside);
  return {
    scope:'Environment dataset coverage of Waypoint, Skyline and Harbor (proposal #193), counted over the records Core holds after env.load_seed of every corpus seed',
    timezone:ZONE, window:[FROM, TO], date_fields:fields, undated:UNDATED,
    corpus:results.map(r => ({app:r.appId, seeds:r.loaded.length, records:r.loaded.reduce((n, s) => n + s.records, 0), files:r.loaded.map(s => ({file:'apps/' + r.appId + '/data/corpus/' + s.file, sha256:s.sha256, records:s.records}))})),
    dated_rows:rows.length, in_window:inside.length, before_window:before.length, after_window:after.length,
    distinct_dates:{global:distinct(inside), ...Object.fromEntries(APPS.map(a => [a, distinct(inside.filter(r => r.app === a))]))},
    earliest:inside.map(r => r.day).sort()[0], latest:inside.map(r => r.day).sort().at(-1),
    by_type:Object.fromEntries(Object.entries(by(rows, r => r.app + '.' + r.type)).sort().map(([k, list]) => [k, {total:list.length, in_window:list.filter(r => r.day >= FROM && r.day <= TO).length, distinct_dates:distinct(list.filter(r => r.day >= FROM && r.day <= TO))}])),
    by_seed:Object.fromEntries(Object.entries(by(inside, r => r.seed)).sort().map(([k, list]) => [k, {rows:list.length, distinct_dates:distinct(list)}])),
    by_kind:Object.fromEntries(Object.entries(by(inside, r => r.kind)).map(([k, list]) => [k, list.length])),
    by_source:Object.fromEntries(Object.entries(inside.flatMap(r => r.sources).reduce((m, s) => (m[s] = (m[s] || 0) + 1, m), {})).sort()),
    monthly:months.map(m => {
      const list = inside.filter(r => r.day.startsWith(m)), row = {month:m, rows:list.length, distinct_dates:distinct(list)};
      for (const a of APPS) { const l = list.filter(r => r.app === a); row[a] = {rows:l.length, distinct_dates:distinct(l)}; }
      for (const k of ['real', 'mixed', 'synthetic']) row[k] = list.filter(r => r.kind === k).length;
      return row;
    }),
    gaps:{months_without_rows:Object.fromEntries(APPS.map(a => [a, months.filter(m => !inside.some(r => r.app === a && r.day.startsWith(m)))])),
      days_in_window:730, days_with_rows:distinct(inside), days_with_rows_by_app:Object.fromEntries(APPS.map(a => [a, distinct(inside.filter(r => r.app === a))]))},
    quality:{repeated, intervals, flagged_intervals:intervals.filter(x => x.flagged).map(x => x.type)},
    trip_plans:require('./plans.json').plans,
    errors
  };
}

function markdown(s) {
  const L = [];
  const t = (head, body) => { L.push('| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...body.map(r => '| ' + r.join(' | ') + ' |'), ''); };
  L.push('# Points and awards: 2025-2026 dataset coverage', '',
    'Generated by `node examples/workflows/points-trip/dataset/coverage.cjs --write`; do not edit by hand. ' + s.scope + '. Dates are counted in ' + s.timezone + ' after normalizing each timestamp. Window ' + s.window[0] + ' to ' + s.window[1] + '.', '',
    '## Totals', '',
    '- Seeds loaded: ' + s.corpus.map(c => c.app + ' ' + c.seeds + ' (' + c.records + ' App records)').join(', ') + '. Each was loaded with `env.load_seed` on its own run and read back equal with `env.snapshot`.',
    '- Dated rows (App records plus ledger entries): ' + s.dated_rows + '; in the window ' + s.in_window + ', before it ' + s.before_window + ' (December 2024, and Hannah\'s opening Harbor balance from May 2024), after it ' + s.after_window + '.',
    '- Distinct dates in the window: **' + s.distinct_dates.global + ' of 730** (Waypoint ' + s.distinct_dates.waypoint + ', Skyline ' + s.distinct_dates.skyline + ', Harbor ' + s.distinct_dates.harbor + '). Earliest ' + s.earliest + ', latest ' + s.latest + '.',
    '- By provenance (rows in the window): ' + Object.entries(s.by_kind).map(([k, n]) => k + ' ' + n).join(', ') + '. Labels: mixed = a fictional member\'s booking, notice or ledger entry for a trip dated by a real federal holiday; synthetic = generated. No row states an observed real-world record.',
    '- Errors: ' + (s.errors.length ? s.errors.join('; ') : 'none') + '.', '');
  L.push('## Monthly coverage', '');
  t(['Month', 'Rows', 'Distinct dates', 'Waypoint rows / dates', 'Skyline rows / dates', 'Harbor rows / dates', 'Mixed', 'Synthetic'],
    s.monthly.map(m => [m.month, m.rows, m.distinct_dates, m.waypoint.rows + ' / ' + m.waypoint.distinct_dates, m.skyline.rows + ' / ' + m.skyline.distinct_dates, m.harbor.rows + ' / ' + m.harbor.distinct_dates, m.mixed, m.synthetic]));
  L.push('Months with no rows: ' + Object.entries(s.gaps.months_without_rows).map(([a, list]) => a + ' ' + (list.length ? list.join(', ') : 'none')).join('; ') + '. ' + s.gaps.days_with_rows + ' of ' + s.gaps.days_in_window + ' days in the window have at least one row (Waypoint ' + s.gaps.days_with_rows_by_app.waypoint + ', Skyline ' + s.gaps.days_with_rows_by_app.skyline + ', Harbor ' + s.gaps.days_with_rows_by_app.harbor + '). Skyline and Harbor rows cluster around bookings, trips and program events; card purchases make Waypoint the daily source.', '');
  L.push('## Accounts', '');
  t(['Seed', 'Rows in window', 'Distinct dates'], Object.entries(s.by_seed).map(([k, v]) => [k, v.rows, v.distinct_dates]));
  L.push('## Row types and date fields', '');
  t(['Type', 'Date field', 'Total', 'In window', 'Distinct dates'], Object.entries(s.by_type).map(([k, v]) => [k, s.date_fields[k], v.total, v.in_window, v.distinct_dates]));
  L.push('Not counted (no own date): ' + Object.entries(s.undated).map(([a, x]) => a + ': ' + x).join('; ') + '.', '');
  L.push('## Quality checks', '', 'Repeated values: rows of one type in one account whose content is identical apart from IDs and times (card purchases compare their description, which includes the amount, and points).', '');
  t(['Type', 'Rows', 'Repeated rows', 'Share'], s.quality.repeated.map(x => [x.type, x.rows, x.repeated_rows, x.share]));
  L.push('Fixed intervals: for each type, the account whose consecutive gaps are most often the same gap (types with at least 8 rows in an account).', '');
  t(['Type', 'Account', 'Most common gap (minutes)', 'Share of gaps', 'Periodic by design', 'Flagged'], s.quality.intervals.map(x => [x.type, x.seed, x.gap_minutes, x.share, x.periodic || '', x.flagged ? 'yes' : 'no']));
  L.push('Flagged (more than half the gaps equal, not periodic by design): ' + (s.quality.flagged_intervals.length ? s.quality.flagged_intervals.join(', ') : 'none') + '.', '');
  L.push('## Trip plans changed or not booked', '', 'A trip is booked both ways for every traveler or not at all: `build.cjs` quotes both directions first and books only when the points cover them, after the transfers the member would make (from Waypoint, the household\'s pooled points, or waiting for a transfer bonus) or after switching business to economy. These plans changed or were not booked ([`plans.json`](../../examples/workflows/points-trip/dataset/plans.json)):', '');
  t(['Member', 'Trip', 'Depart / return', 'Travelers', 'Planned cabins', 'Outcome', 'Why'], s.trip_plans.map(x => [x.member, x.trip, x.depart + ' / ' + x.return, x.travelers, x.cabins, x.outcome, x.detail]));
  L.push('## Sources', '');
  t(['Source', 'Rows in window citing it'], Object.entries(s.by_source).map(([k, n]) => [k, n]));
  L.push('The collected source (URL, capture time, SHA-256, facts used) is in [`sources.json`](../../examples/workflows/points-trip/dataset/sources.json); `points-generator` is the scripted simulation in [`build.cjs`](../../examples/workflows/points-trip/dataset/build.cjs).', '');
  L.push('## Corpus files', '');
  t(['File', 'Records', 'SHA-256'], s.corpus.flatMap(c => c.files.map(f => ['`' + f.file + '`', f.records, '`' + f.sha256.slice(0, 16) + '…`'])));
  return L.join('\n');
}

(async () => {
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-points-coverage-'));
  try {
    const results = [];
    for (const a of APPS) results.push(await loadApp(a, path.join(state, a)));
    const summary = report(results, count(results));
    if (process.argv.includes('--write')) {
      fs.writeFileSync(path.join(__dirname, 'coverage.json'), JSON.stringify(summary, null, 2) + '\n');
      fs.writeFileSync(path.join(root, 'docs/validation/points-and-awards-dataset-coverage.md'), markdown(summary) + '\n');
    }
    const {monthly, by_type, by_seed, quality:q, date_fields, ...head} = summary;
    console.log(JSON.stringify({...head, corpus:summary.corpus.map(c => ({app:c.app, seeds:c.seeds, records:c.records})),
      months_covered:Object.fromEntries(APPS.map(a => [a, 24 - summary.gaps.months_without_rows[a].length])), flagged_intervals:q.flagged_intervals}, null, 1));
    if (summary.errors.length) process.exitCode = 1;
  } finally { fs.rmSync(state, {recursive:true, force:true}); }
})().catch(e => { console.error(e); process.exit(1); });
