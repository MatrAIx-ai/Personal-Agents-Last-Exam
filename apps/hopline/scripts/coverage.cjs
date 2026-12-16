'use strict';
// Reproducible dataset coverage count (docs/submission-evidence.md §3, "Reproducible count").
//   npm run coverage              writes evidence/coverage.json and evidence/coverage.md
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

// The authoritative date field and ID of each counted collection.
const FIELDS = {cards: ['card_id', 'created_at'], ledger: ['entry_id', 'at'], taps: ['tap_id', 'at'], passes: ['pass_id', 'purchased_at'],
  applications: ['application_id', 'submitted_at'], saved: ['saved_id', 'created_at'], subscriptions: ['subscription_id', 'created_at'],
  notifications: ['notification_id', 'created_at'], alerts: ['alert_id', 'versions[0].issued_at']};
const dateOf = (r, field) => field === 'versions[0].issued_at' ? r.versions[0].issued_at : r[field];
const EXCLUDED = {places: 'network reference data (fictional Ashford addresses), no occurrence date', stops: 'network reference data, no occurrence date',
  routes: 'network reference data (patterns and frequencies), no occurrence date',
  facilities: 'network reference data; the packs seed no facility status history, and outages arrive as scenario events in events.json'};

const PACKS = ['wheelchair-commute', 'stroller-weekend', 'airport-lost-card'];
const SOURCES = [...PACKS.map(p => ({source: p, role: 'evaluation', seed: `examples/packs/${p}/seed.json`, binding: `examples/packs/${p}/binding.json`, clock: `examples/packs/${p}/clock.json`})),
  {source: 'minimal', role: 'smoke fixture (reported separately, not in the evaluation totals)', seed: 'fixtures/minimal.json', binding: 'fixtures/binding.json', clock: 'fixtures/clock.json'}];

const read = f => fs.readFileSync(path.join(root, f));
const sha256 = f => crypto.createHash('sha256').update(read(f)).digest('hex');
const localDate = v => parts(ms(v), TZ).date;
const months = (() => { const out = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(`${y}-${String(m).padStart(2, '0')}`); return out; })();

function load(s) {
  const data = JSON.parse(read(s.seed)), binding = JSON.parse(read(s.binding)), now = JSON.parse(read(s.clock)).initial_time;
  if (!seedValid(data)) throw new Error(s.seed + ' fails the seed schema');
  plugin.validateSeed({app_id: 'hopline', role: 'infra', virtual_now: now, binding}, data);
  const loaded = new Set(plugin.objects(data)), records = [], errors = [];
  for (const [collection, [key, field]] of Object.entries(FIELDS)) for (const r of data[collection]) {
    const id = r[key], at = dateOf(r, field);
    if (!loaded.has(id)) { errors.push(`${collection} ${id} is not a loaded record`); continue; }
    if (typeof at !== 'string' || Number.isNaN(Date.parse(at))) { errors.push(`${collection} ${id} has no valid ${field}`); continue; }
    records.push({collection, id, date: localDate(at), after_virtual_now: ms(at) > ms(now)});
  }
  return {data, now, records, errors, loaded: loaded.size, reference: Object.keys(EXCLUDED).reduce((n, c) => n + data[c].length, 0)};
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
    after_virtual_now: inWindow.filter(r => r.after_virtual_now).length, by_collection: byCollection,
    empty_months: months.filter(m => !byMonth[m].records), longest_gap_days: gap, by_month: byMonth};
}

// The first tap of each charging basis and the first ledger entry of each kind, as stored.
const dollars = c => (c < 0 ? '-$' : '$') + (Math.abs(c) / 100).toFixed(2);
function samples(data) {
  const stop = id => data.stops.find(s => s.stop_id === id)?.name || id, route = id => data.routes.find(r => r.route_id === id)?.name || id, out = [], seen = new Set();
  for (const t of data.taps) {
    const key = 'tap ' + (t.result === 'declined' ? 'declined: ' + t.reason : t.basis);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({id: t.tap_id, at: t.at, kind: key, detail: `${route(t.route_id)} at ${stop(t.stop_id)}, charged ${dollars(t.charged_cents || 0)}${t.entry_id ? ' (' + t.entry_id + ')' : ''}`});
  }
  for (const e of data.ledger) {
    const key = 'ledger ' + e.kind;
    if (seen.has(key) || e.kind === 'fare') continue;
    seen.add(key);
    out.push({id: e.entry_id, at: e.at, kind: key, detail: `${dollars(e.amount_cents)} on ${e.card_id}${e.settled_at ? ', settled ' + e.settled_at : ''}${e.payment_method_id ? ' via ' + e.payment_method_id : ''}`});
  }
  return out;
}

function count() {
  const sources = [], evaluation = [];
  for (const s of SOURCES) {
    const l = load(s);
    if (l.errors.length) throw new Error(s.seed + ': ' + l.errors.join('; '));
    sources.push({source: s.source, role: s.role, provenance: 'synthetic', file: s.seed, sha256: sha256(s.seed), bytes: read(s.seed).length,
      account_id: l.data.account_id, rider: l.data.rider.name, virtual_now: l.now, loaded_records: l.loaded, excluded_reference_records: l.reference, ...summarize(l.records),
      samples: s.role === 'evaluation' ? samples(l.data) : []});
    if (s.role === 'evaluation') evaluation.push(...l.records);
  }
  const declared = JSON.parse(read('examples/packs/dataset.json')), {VERSION} = require('./generate-fixtures.cjs');
  for (const f of ['examples/packs/dataset.json', 'contribution/dataset.json']) for (const src of JSON.parse(read(f)).sources.filter(x => x.generation)) {
    if (src.generation.tool_version !== VERSION) throw new Error(`${f} declares generator ${src.generation.tool_version}; scripts/generate-fixtures.cjs is ${VERSION}`);
  }
  const loadedTotal = sources.filter(s => s.role === 'evaluation').reduce((a, s) => a + s.loaded_records, 0);
  if (declared.expected_counts.records !== loadedTotal) throw new Error('examples/packs/dataset.json expects ' + declared.expected_counts.records + ' records; ' + loadedTotal + ' loaded');
  return {scope: 'Environment dataset coverage: the delivered evaluation data (examples/packs/dataset.json, ' + declared.dataset_id + ' ' + declared.version + ')',
    window: {from: FROM, to: TO}, time_zone: TZ, date_fields: Object.fromEntries(Object.entries(FIELDS).map(([c, [, f]]) => [c, f])), excluded: EXCLUDED,
    invalid_or_missing_dates: 'none (a record without a valid date fails the count)',
    dataset: {file: 'examples/packs/dataset.json', sha256: sha256('examples/packs/dataset.json'), expected_records: declared.expected_counts.records, loaded_records: loadedTotal},
    sources, global: summarize(evaluation)};
}

function markdown(r) {
  const ev = r.sources.filter(s => s.role === 'evaluation'), smoke = r.sources.filter(s => s.role !== 'evaluation'), g = r.global, L = [];
  const by = name => r.sources.find(s => s.source === name);
  L.push('# Hopline dataset coverage', '');
  L.push('Generated by `npm run coverage` (`scripts/coverage.cjs`); `npm run check` fails if this file is stale. Do not edit by hand.', '');
  L.push(`- **Scope:** ${r.scope}.`);
  L.push(`- **Window:** ${r.window.from} to ${r.window.to}, inclusive. **Time zone:** \`${r.time_zone}\`; every timestamp is normalized to its local date there.`);
  L.push('- **Provenance:** every record is synthetic. The seeded generator `scripts/generate-fixtures.cjs` writes the fictional Ashford network and runs Hopline\'s own handlers in time order to produce each rider\'s taps, loads, settlements, saved items and subscriptions. No record is observed or collected.');
  L.push(`- **Loading:** each seed passes the seed schema and the App's \`validateSeed\` with its own binding and \`virtual_now\`, as \`env.load_seed\` does, and only records in \`plugin.records\` are counted. Declared ${r.dataset.expected_records} records, loaded ${r.dataset.loaded_records}; the dated rider records below exclude the network reference records.`);
  L.push(`- **Date fields:** ${Object.entries(r.date_fields).map(([c, f]) => `\`${c}.${f}\``).join(', ')}.`);
  L.push(`- **Excluded:** ${Object.entries(r.excluded).map(([c, why]) => `\`${c}\` (${why})`).join('; ')}. Invalid or missing dates: ${r.invalid_or_missing_dates}.`, '');
  L.push('## Sources', '');
  L.push('| Source | File | sha256 | Account (rider) | `virtual_now` | Loaded records | Reference records | Dated records in window | Distinct dates | Earliest | Latest |');
  L.push('| :--- | :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: | :--- | :--- |');
  for (const s of r.sources) L.push(`| ${s.source}${s.role === 'evaluation' ? '' : ' (smoke)'} | \`${s.file}\` | \`${s.sha256.slice(0, 16)}…\` | ${s.account_id} (${s.rider}) | ${s.virtual_now} | ${s.loaded_records} | ${s.excluded_reference_records} | ${s.records} | ${s.distinct_dates} | ${s.earliest} | ${s.latest} |`);
  L.push('', `**Global (evaluation packs, deduplicated by date):** ${g.records} dated records on **${g.distinct_dates} distinct dates**, ${g.earliest} to ${g.latest}. ` +
    `Out of window: ${g.out_of_window}. After the pack's \`virtual_now\`: ${g.after_virtual_now}. By collection: ${Object.entries(g.by_collection).map(([c, n]) => `${c} ${n}`).join(', ')}.`, '');
  L.push('## By month', '', 'Each cell is records / distinct dates.', '');
  L.push(`| Month | ${ev.map(s => s.source).join(' | ')} | All packs | ${smoke.map(s => s.source + ' (smoke)').join(' | ')} |`);
  L.push(`| :--- | ${ev.map(() => '---:').join(' | ')} | ---: | ${smoke.map(() => '---:').join(' | ')} |`);
  const cell = x => `${x.records} / ${x.dates}`;
  for (const m of months) L.push(`| ${m} | ${ev.map(s => cell(s.by_month[m])).join(' | ')} | **${cell(g.by_month[m])}** | ${smoke.map(s => cell(s.by_month[m])).join(' | ')} |`);
  L.push('', '## Gaps', '');
  L.push(`- **All packs:** ${g.empty_months.length ? 'no records in ' + g.empty_months.join(', ') : 'every month from 2025-01 to 2026-12 has records'}; the longest run without any record is ${g.longest_gap_days.days} days (${g.longest_gap_days.from} to ${g.longest_gap_days.to}).`);
  for (const s of ev) L.push(`- **${s.source}:** ${s.empty_months.length ? 'no records in ' + s.empty_months.join(', ') : 'records in every month'}; longest gap ${s.longest_gap_days.days} days (${s.longest_gap_days.from} to ${s.longest_gap_days.to}).`);
  const w = by('wheelchair-commute');
  L.push(`- **2025 is deliberately sparse.** Each rider rides less before the task timeline starts in 2026: Ines (wheelchair-commute) commutes on Tuesdays in 2025 and Monday to Thursday in 2026; Tomas (stroller-weekend) rides on Saturdays until May 2026 and on Mondays, Wednesdays, Fridays and Saturdays from June 2026; Kenji (airport-lost-card) visits Ashford twice in 2025 (March and August).`);
  L.push(`- **wheelchair-commute 2025-05 has ${w.by_month['2025-05'].records} records.** The generator skips each 2025 commuting Tuesday with probability 0.45, and all four Tuesdays of May 2025 were skipped. This is kept as generated rather than filled in.`);
  L.push(`- **December 2026 is partial by design:** history ends at each pack's \`virtual_now\` (${ev.map(s => `${s.source} ${s.virtual_now}`).join('; ')}). Later dates belong to the pack's scenario events (\`events.json\`) or to a task, not to seeded history.`);
  L.push('- **Smoke fixture:** `fixtures/minimal.json` (Dana\'s account for the proposal\'s worked examples) exists for package validation and is not counted above.', '');
  L.push('## Representative content', '', 'The first tap of each charging basis and the first ledger entry of each kind in each pack, as stored (times in `America/New_York`).', '');
  for (const s of ev) {
    L.push(`### ${s.source}`, '', '| Record | At | Kind | Detail |', '| :--- | :--- | :--- | :--- |');
    for (const x of s.samples) L.push(`| ${x.id} | ${x.at} | ${x.kind} | ${x.detail} |`);
    L.push('');
  }
  L.push('## Reproduce', '', '```sh', 'cd apps/hopline', 'npm run build      # regenerate the seeds (deterministic; npm run check fails on drift)',
    'npm run coverage   # recount and rewrite evidence/coverage.{json,md}', 'sha256sum examples/packs/*/seed.json', '```', '');
  L.push('`tests/runtime.integration.cjs` also loads every pack through the real runtime (`env.load_seed`) and reads each card\'s history back with the Agent\'s `hopline.cards.history`, checking the tap count and the earliest and latest tap dates.', '');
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
