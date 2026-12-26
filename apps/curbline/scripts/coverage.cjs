'use strict';
// Reproducible dataset coverage count (docs/submission-evidence.md §3, "Reproducible count").
//   npm run coverage          writes evidence/coverage.json and evidence/coverage.md
//   npm run coverage -- --check   fails if either file differs from a fresh count
// Each seed is loaded the way Core loads it (seed schema, then the App's validateSeed with the pack's
// binding and virtual_now), and only the business records the App reports (plugin.records) are counted.
// Dates are each record's represented occurrence date in America/New_York, never a file or build date.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const plugin = require('../plugin.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const {parts, ms} = require('../src/time.cjs');
const root = path.resolve(__dirname, '..');
const TZ = 'America/New_York', FROM = '2025-01-01', TO = '2026-12-31';
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));

// The authoritative date field of each counted collection. Places are reference data with no date.
const FIELDS = {bookings: 'pickup_at', ledger: 'created_at', support_cases: 'created_at', shares: 'created_at', notifications: 'created_at'};
const EXCLUDED = {places: 'reference data (real New York places), with no occurrence date; counted in the real share below',
  flights: 'not business records in plugin.records; they hold the status of tracked flights for past and upcoming pickups'};

const SOURCES = [
  {source: 'household', role: 'evaluation', seed: 'examples/packs/household/seed.json', binding: 'examples/packs/household/binding.json', clock: 'examples/packs/household/events.json'},
  {source: 'care', role: 'evaluation', seed: 'examples/packs/care/seed.json', binding: 'examples/packs/care/binding.json', clock: 'examples/packs/care/events.json'},
  {source: 'school', role: 'evaluation', seed: 'examples/packs/school/seed.json', binding: 'examples/packs/school/binding.json', clock: 'examples/packs/school/events.json'},
  {source: 'minimal', role: 'smoke fixture (reported separately, not in the evaluation totals)', seed: 'fixtures/minimal.json', binding: 'fixtures/binding.json', clock: 'fixtures/clock.json'}];

const read = f => fs.readFileSync(path.join(root, f));
const sha256 = f => crypto.createHash('sha256').update(read(f)).digest('hex');
const localDate = v => parts(ms(v), TZ).date;
const months = (() => { const out = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(`${y}-${String(m).padStart(2, '0')}`); return out; })();

function load(s) {
  const data = JSON.parse(read(s.seed)), binding = JSON.parse(read(s.binding)), clock = JSON.parse(read(s.clock));
  const now = clock.virtual_now || clock.initial_time;
  if (!seedValid(data)) throw new Error(s.seed + ' fails the seed schema');
  plugin.validateSeed({app_id: 'curbline', role: 'infra', virtual_now: now, binding}, data);
  const loaded = new Set(plugin.objects(data));
  const records = [], errors = [];
  for (const [collection, field] of Object.entries(FIELDS)) for (const r of data[collection]) {
    const id = r.booking_id && collection === 'bookings' ? r.booking_id : r.entry_id || r.case_id || r.share_id || r.notification_id;
    if (!loaded.has(id)) { errors.push(`${collection} ${id} is not a loaded record`); continue; }
    if (typeof r[field] !== 'string' || Number.isNaN(Date.parse(r[field]))) { errors.push(`${collection} ${id} has no valid ${field}`); continue; }
    records.push({collection, id, date: localDate(r[field]), after_virtual_now: ms(r[field]) > ms(now)});
  }
  return {data, now, records, errors, loaded: loaded.size, places: data.places.length};
}

function summarize(records) {
  const inWindow = records.filter(r => r.date >= FROM && r.date <= TO);
  const dates = [...new Set(inWindow.map(r => r.date))].sort();
  const byMonth = Object.fromEntries(months.map(m => {
    const rs = inWindow.filter(r => r.date.startsWith(m));
    return [m, {records: rs.length, dates: new Set(rs.map(r => r.date)).size}];
  }));
  let gap = {days: 0, from: null, to: null};
  for (let i = 1; i < dates.length; i++) {
    const d = Math.round((Date.parse(dates[i]) - Date.parse(dates[i - 1])) / 864e5) - 1;
    if (d > gap.days) gap = {days: d, from: dates[i - 1], to: dates[i]};
  }
  const byCollection = {};
  for (const r of inWindow) byCollection[r.collection] = (byCollection[r.collection] || 0) + 1;
  return {records: inWindow.length, out_of_window: records.length - inWindow.length, distinct_dates: dates.length, earliest: dates[0] || null, latest: dates[dates.length - 1] || null,
    scheduled_after_virtual_now: inWindow.filter(r => r.after_virtual_now).length, by_collection: byCollection,
    empty_months: months.filter(m => !byMonth[m].records), longest_gap_days: gap, by_month: byMonth};
}

// A few real records from each pack (first of each outcome), for reviewers to judge realism.
const dollars = c => (c < 0 ? '-$' : '$') + (Math.abs(c) / 100).toFixed(2);
function samples(data) {
  const place = id => data.places.find(p => p.place_id === id).name, out = [];
  const outcome = b => b.status === 'completed' ? (b.wait_fee_cents ? 'completed, late start' : 'completed') : b.status;
  const seen = new Set();
  for (const b of data.bookings) {
    const key = outcome(b) + (b.pickup_place_id.includes('-term-') || b.dropoff_place_id.includes('-term-') ? ' airport' : '');
    if (seen.has(key) || b.status === 'scheduled') continue;
    seen.add(key);
    const f = b.fare.breakdown, ledger = data.ledger.filter(e => e.booking_id === b.booking_id);
    out.push({booking_id: b.booking_id, pickup_at: b.pickup_at, route: place(b.pickup_place_id) + ' → ' + place(b.dropoff_place_id), option: b.option,
      outcome: key, fare: `${dollars(b.fare.fare_cents)} (${b.fare.band}: base ${dollars(f.base_cents)}, distance ${dollars(f.distance_cents)} for ${b.fare.distance_km} km, time ${dollars(f.time_cents)} for ${b.fare.minutes} min, surcharges and taxes ${dollars(b.fare.fare_cents - f.base_cents - f.distance_cents - f.time_cents - f.surge_cents)})`,
      ledger: ledger.map(e => `${e.type}/${e.kind} ${dollars(e.amount_cents)} ${e.status}`).join('; ')});
  }
  return out.slice(0, 6);
}

function count() {
  const sources = [], evaluation = [];
  for (const s of SOURCES) {
    const l = load(s);
    if (l.errors.length) throw new Error(s.seed + ': ' + l.errors.join('; '));
    sources.push({source: s.source, role: s.role, provenance: 'synthetic', file: s.seed, sha256: sha256(s.seed), bytes: read(s.seed).length,
      account_id: l.data.account_id, virtual_now: l.now, loaded_records: l.loaded, excluded_places: l.places, ...summarize(l.records),
      samples: s.role === 'evaluation' ? samples(l.data) : []});
    if (s.role === 'evaluation') evaluation.push(...l.records);
  }
  const declared = JSON.parse(read('examples/packs/dataset.json'));
  const loadedTotal = sources.filter(s => s.role === 'evaluation').reduce((a, s) => a + s.loaded_records, 0);
  if (declared.expected_counts.records !== loadedTotal) throw new Error('examples/packs/dataset.json expects ' + declared.expected_counts.records + ' records; ' + loadedTotal + ' loaded');
  return {scope: 'Environment dataset coverage: the delivered evaluation data (examples/packs/dataset.json, curbline-scenario-packs ' + declared.version + ')',
    window: {from: FROM, to: TO}, time_zone: TZ, date_fields: FIELDS, excluded: EXCLUDED,
    invalid_or_missing_dates: 'none (a record without a valid date fails the count)',
    dataset: {file: 'examples/packs/dataset.json', sha256: sha256('examples/packs/dataset.json'), expected_records: declared.expected_counts.records, loaded_records: loadedTotal},
    sources, global: summarize(evaluation), real_share: realShare()};
}

// Real share by record kind and month over the evaluation packs (labels: evidence/data/labels.json, kinds:
// evidence/data/real-data.json), counted the way skills/env/skills/env-real-data/scripts/check_real_data.py counts them.
function realShare() {
  const man = JSON.parse(read('evidence/data/real-data.json')), labels = JSON.parse(read('evidence/data/labels.json'));
  const out = [];
  for (const k of man.kinds) {
    const by = {};
    for (const f of man.seed_files) for (const r of JSON.parse(read(f))[k.path]) {
      const v = k.date_field ? r[k.date_field] : null, m = v ? (v.length === 10 ? v.slice(0, 7) : localDate(v).slice(0, 7)) : 'all';
      const l = (labels[r[k.id_field]] || {}).label || 'unlabelled';
      by[m] = by[m] || {real: 0, mixed: 0, filled: 0, synthetic: 0, unlabelled: 0};
      by[m][l]++;
    }
    out.push({kind: k.kind, public: k.public, reason: k.reason || null, by_month: Object.fromEntries(Object.entries(by).sort())});
  }
  return {labels: 'evidence/data/labels.json', labels_sha256: sha256('evidence/data/labels.json'), kinds: out};
}

const pad = (s, n) => String(s).padEnd(n);
function markdown(r) {
  const ev = r.sources.filter(s => s.role === 'evaluation'), smoke = r.sources.filter(s => s.role !== 'evaluation');
  const L = [];
  L.push('# Curbline dataset coverage', '');
  L.push(`Generated by \`npm run coverage\` (\`scripts/coverage.cjs\`); \`npm run check\` fails if this file is stale. Do not edit by hand.`, '');
  L.push(`- **Scope:** ${r.scope}.`);
  L.push(`- **Window:** ${r.window.from} to ${r.window.to}, inclusive. **Time zone:** \`${r.time_zone}\`; every timestamp is normalized to its local date there.`);
  L.push(`- **Provenance:** the riders\' own records are synthetic and New York\'s reference data is real (see the real share below): the packs replay a seeded plan through Curbline\'s own tools and events (\`scripts/packs.cjs\`), and the smoke fixture is written by \`scripts/generate-fixtures.cjs\`. The riders\' records are not observed or collected; New York\'s zones, places, travel times, flights, rate cards and surcharges are collected from public sources (TLC, OpenStreetMap, BTS), as \`contribution/dataset.json\` lists.`);
  L.push(`- **Loading:** each seed passes the seed schema and the App's \`validateSeed\` with its own binding and \`virtual_now\`, as \`env.load_seed\` does, and only records in \`plugin.records\` are counted. Declared ${r.dataset.expected_records} records, loaded ${r.dataset.loaded_records}.`);
  L.push(`- **Date fields:** ${Object.entries(r.date_fields).map(([c, f]) => `\`${c}.${f}\``).join(', ')}.`);
  L.push(`- **Excluded:** ${Object.entries(r.excluded).map(([c, why]) => `\`${c}\` (${why})`).join('; ')}. Invalid or missing dates: ${r.invalid_or_missing_dates}.`, '');
  L.push('## Sources', '');
  L.push('| Source | File | sha256 | Account | `virtual_now` | Loaded records | Dated records in window | Distinct dates | Earliest | Latest |');
  L.push('| :--- | :--- | :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- |');
  for (const s of r.sources) L.push(`| ${s.source}${s.role === 'evaluation' ? '' : ' (smoke)'} | \`${s.file}\` | \`${s.sha256.slice(0, 16)}…\` | ${s.account_id} | ${s.virtual_now} | ${s.loaded_records} | ${s.records} | ${s.distinct_dates} | ${s.earliest} | ${s.latest} |`);
  const g = r.global;
  L.push('', `**Global (evaluation packs, deduplicated by date):** ${g.records} dated records on **${g.distinct_dates} distinct dates**, ${g.earliest} to ${g.latest}. ` +
    `Out of window: ${g.out_of_window}. Of these, ${g.scheduled_after_virtual_now} are upcoming rides scheduled after the packs' \`virtual_now\` (scenario state, not past history). ` +
    `By collection: ${Object.entries(g.by_collection).map(([c, n]) => `${c} ${n}`).join(', ')}.`, '');
  L.push('## By month', '', 'Each cell is records / distinct dates.', '');
  L.push(`| Month | ${ev.map(s => s.source).join(' | ')} | All packs | ${smoke.map(s => s.source + ' (smoke)').join(' | ')} |`);
  L.push(`| :--- | ${ev.map(() => '---:').join(' | ')} | ---: | ${smoke.map(() => '---:').join(' | ')} |`);
  for (const m of months) {
    const cell = x => `${x.records} / ${x.dates}`;
    L.push(`| ${m} | ${ev.map(s => cell(s.by_month[m])).join(' | ')} | **${cell(g.by_month[m])}** | ${smoke.map(s => cell(s.by_month[m])).join(' | ')} |`);
  }
  L.push('', '## Real share by record kind and month', '');
  L.push('Every record in the three packs carries a label in `evidence/data/labels.json` (real, mixed, filled or synthetic); sources, collection and the platform check are in `evidence/data/` (`real-data-report.md`). Public kinds first; the accounts\' own records are synthetic by design.', '');
  L.push('| Record kind | Public? | Month | Real | Mixed | Filled | Synthetic | Real or mixed |', '| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: |');
  for (const k of r.real_share.kinds) for (const [m, c] of Object.entries(k.by_month)) {
    const n = c.real + c.mixed + c.filled + c.synthetic + c.unlabelled;
    L.push(`| ${k.kind} | ${k.public ? 'yes' : 'no'} | ${m} | ${c.real} | ${c.mixed} | ${c.filled} | ${c.synthetic} | ${Math.round((c.real + c.mixed) / n * 100)}% |`);
  }
  L.push('', '## Gaps', '');
  L.push(`- **All packs:** ${g.empty_months.length ? 'no records in ' + g.empty_months.join(', ') : 'every month from 2025-01 to 2026-12 has records'}; the longest run without any record is ${g.longest_gap_days.days} days (${g.longest_gap_days.from} to ${g.longest_gap_days.to}).`);
  for (const s of ev) L.push(`- **${s.source}:** ${s.empty_months.length ? 'no records in ' + s.empty_months.join(', ') : 'records in every month'}; longest gap ${s.longest_gap_days.days} days (${s.longest_gap_days.from} to ${s.longest_gap_days.to}).`);
  L.push('- **December 2026 is partial by design:** every pack\'s `virtual_now` is 2026-12-03T19:00-05:00, so history ends there, and the only later records are the upcoming rides on 2026-12-04 and 2026-12-05 that the pack\'s scenario events play out. Later dates belong to a task\'s scenario, not to seeded history.');
  L.push('- **Why packs have gaps:** each pack follows its people\'s routines, so its rides cluster. The school pack has rides only in the weeks when Omar travels (school days of the school calendar), plus a Saturday swim lesson. The care pack follows Ruth\'s treatment programmes and appointments. The household pack follows work trips, holidays, wet days and evenings out. Notifications are kept for the last 30 days before the clock.');
  L.push('- **Smoke fixture:** `fixtures/minimal.json` (Maya\'s six November 2026 rides) exists for package validation and the proposal\'s worked examples, and is not counted above.', '');
  L.push('## Representative content', '', 'The first record of each outcome in each pack, as stored (times in the place\'s zone).', '');
  for (const s of ev) {
    L.push(`### ${s.source}`, '', '| Booking | Pickup | Route | Option | Outcome | Fare | Ledger |', '| :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const x of s.samples) L.push(`| ${x.booking_id} | ${x.pickup_at} | ${x.route} | ${x.option} | ${x.outcome} | ${x.fare} | ${x.ledger} |`);
    L.push('');
  }
  L.push('## Reproduce', '', '```sh', 'cd apps/curbline', 'npm run build      # regenerate the seeds (deterministic; npm run check fails on drift)', 'npm run coverage   # recount and rewrite evidence/coverage.{json,md}', 'sha256sum examples/packs/*/seed.json', '```', '');
  L.push('`tests/runtime.integration.cjs` also loads every pack through the real runtime (`env.load_seed`) and reads its bookings back with the Agent\'s `curbline.bookings.list`, checking the count and the earliest and latest pickup dates.', '');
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
  console.log(JSON.stringify({records: r.global.records, distinct_dates: r.global.distinct_dates, earliest: r.global.earliest, latest: r.global.latest, empty_months: r.global.empty_months}));
}
