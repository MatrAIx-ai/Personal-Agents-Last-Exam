'use strict';
// Reproducible dataset coverage count (docs/submission-evidence.md §3, "Reproducible count").
//   npm run coverage              writes evidence/coverage.json and evidence/coverage.md
//   node scripts/coverage.cjs --check   fails if either file differs from a fresh count
// Each seed is loaded the way Core loads it (seed schema, then the App's validateSeed with the pack's
// binding and virtual_now). Every dated record a Gustline tool returns is counted, by the date it
// represents (when an alert version or forecast was issued, an observation taken, a notice created),
// normalized to one time zone; never a file or build date.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const plugin = require('../plugin.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const {parts, ms} = require('../src/time.cjs');
const root = path.resolve(__dirname, '..');
const TZ = 'America/Chicago', FROM = '2025-01-01', TO = '2026-12-31';
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));

// Counted collections: their authoritative date field, the stable record ID and the tool that returns them.
const COLLECTIONS = {
  alert_versions: {field: 'issued_at', tool: 'gustline.alerts.list / gustline.alerts.get (chain)', business: true},
  notifications: {field: 'created_at', tool: 'gustline.notifications.list', business: true},
  saved_places: {field: 'created_at', tool: 'gustline.saved_places.list', business: true},
  rule_revisions: {field: 'history[].at', tool: 'gustline.rules.get (history)', business: true},
  issuances: {field: 'issued_at', tool: 'gustline.forecast.history (weather); gustline.forecast.get for the current one', business: false},
  air_issuances: {field: 'issued_at', tool: 'gustline.forecast.history (air); gustline.air.forecast', business: false},
  observations: {field: 'observed_at', tool: 'gustline.observations.get', business: false},
  air_observations: {field: 'observed_at', tool: 'gustline.air.observations; gustline.air.current for the latest', business: false}
};
const EXCLUDED = {places: 'gazetteer reference data with no occurrence date', zones: 'reference data', stations: 'reference data',
  monitors: 'reference data', air_areas: 'reference data', settings: 'account preferences with no date'};

const SOURCES = [
  {source: 'default', role: 'default seed (app.json)', real: true, seed: 'fixtures/default.json', binding: 'fixtures/binding.json', clock: 'registry.json'},
  {source: 'desert-storm', role: 'evaluation', real: true, seed: 'examples/packs/desert-storm/seed.json', binding: 'examples/packs/desert-storm/binding.json', clock: 'examples/packs/desert-storm/events.json'},
  {source: 'smoke-week', role: 'evaluation', real: true, seed: 'examples/packs/smoke-week/seed.json', binding: 'examples/packs/smoke-week/binding.json', clock: 'examples/packs/smoke-week/events.json'},
  {source: 'commuter-week', role: 'evaluation', real: true, seed: 'examples/packs/commuter-week/seed.json', binding: 'examples/packs/commuter-week/binding.json', clock: 'examples/packs/commuter-week/events.json'},
  {source: 'minimal', role: 'smoke fixture (reported separately, not in the evaluation totals)', seed: 'fixtures/minimal.json', binding: 'fixtures/binding.json', clock: 'tests/minimal-clock.json'}];

const read = f => fs.readFileSync(path.join(root, f));
const sha256 = f => crypto.createHash('sha256').update(read(f)).digest('hex');
const localDate = v => parts(ms(v), TZ).date;
const months = (() => { const out = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(`${y}-${String(m).padStart(2, '0')}`); return out; })();
// History records (IDs start with h- or al-h-) come before each pack's clock; the rest is the scenario's live state.
const isHistory = id => /^(h-|al-h-)/.test(id);

function rows(data) {
  const out = [];
  const add = (collection, id, at, origin) => out.push({collection, id, at, origin});
  for (const a of data.alerts) for (const v of a.versions) add('alert_versions', `${a.alert_id}#${v.version}`, v.issued_at, a.alert_id);
  for (const n of data.notifications) add('notifications', n.notification_id, n.created_at, n.source ? n.source.id : n.trigger_key);
  for (const s of data.saved_places) add('saved_places', s.saved_place_id, s.created_at, 'account');
  for (const r of data.rules) for (const h of r.history) add('rule_revisions', `${r.rule_id}#${h.revision}`, h.at, 'account');
  for (const i of data.issuances) add('issuances', i.issuance_id, i.issued_at, i.issuance_id);
  for (const i of data.air_issuances) add('air_issuances', i.issuance_id, i.issued_at, i.issuance_id);
  for (const o of data.observations) add('observations', o.observation_id, o.observed_at, o.observation_id);
  for (const o of data.air_observations) add('air_observations', o.observation_id, o.observed_at, o.observation_id);
  return out;
}

function load(s) {
  const data = JSON.parse(read(s.seed)), binding = JSON.parse(read(s.binding)), clock = JSON.parse(read(s.clock));
  const now = clock.virtual_now || clock.initial_time;
  if (!seedValid(data)) throw new Error(s.seed + ' fails the seed schema');
  plugin.validateSeed({app_id: 'gustline', role: 'infra', virtual_now: now, binding}, data);
  const records = [], errors = [];
  for (const r of rows(data)) {
    if (typeof r.at !== 'string' || Number.isNaN(Date.parse(r.at))) { errors.push(`${r.collection} ${r.id} has no valid date`); continue; }
    records.push({collection: r.collection, id: r.id, date: localDate(r.at), part: isHistory(r.origin) || r.origin === 'account' ? 'history' : 'scenario', after_virtual_now: ms(r.at) > ms(now)});
  }
  return {data, now, records, errors, loaded: plugin.records(data).length};
}

function summarize(records) {
  const inWindow = records.filter(r => r.date >= FROM && r.date <= TO);
  const dates = [...new Set(inWindow.map(r => r.date))].sort();
  const byMonth = Object.fromEntries(months.map(m => {
    const rs = inWindow.filter(r => r.date.startsWith(m));
    return [m, {records: rs.length, dates: new Set(rs.map(r => r.date)).size, scenario: rs.filter(r => r.part === 'scenario').length}];
  }));
  let gap = {days: 0, from: null, to: null};
  for (let i = 1; i < dates.length; i++) {
    const d = Math.round((Date.parse(dates[i]) - Date.parse(dates[i - 1])) / 864e5) - 1;
    if (d > gap.days) gap = {days: d, from: dates[i - 1], to: dates[i]};
  }
  const byCollection = {}, datesByCollection = {};
  for (const r of inWindow) { byCollection[r.collection] = (byCollection[r.collection] || 0) + 1; (datesByCollection[r.collection] ||= new Set()).add(r.date); }
  // Dates carried by something other than the daily station observations, so their density is visible.
  const nonObs = new Set(inWindow.filter(r => r.collection !== 'observations').map(r => r.date));
  return {records: inWindow.length, out_of_window: records.length - inWindow.length, distinct_dates: dates.length, earliest: dates[0] || null, latest: dates[dates.length - 1] || null,
    distinct_dates_without_daily_observations: nonObs.size, history_records: inWindow.filter(r => r.part === 'history').length,
    scenario_records: inWindow.filter(r => r.part === 'scenario').length,
    after_virtual_now: inWindow.filter(r => r.after_virtual_now).length, by_collection: byCollection,
    distinct_dates_by_collection: Object.fromEntries(Object.entries(datesByCollection).map(([k, v]) => [k, v.size])),
    empty_months: months.filter(m => !byMonth[m].records), longest_gap_days: gap, by_month: byMonth};
}

// Real records from each pack, for reviewers to judge realism.
function samples(data) {
  const pick = (list, n) => list.filter((_, i) => i % Math.max(1, Math.floor(list.length / n)) === 0).slice(0, n);
  return {
    notifications: pick(data.notifications, 6).map(n => ({created_at: n.created_at, status: n.status, title: n.title})),
    alerts: pick(data.alerts.filter(a => a.versions.length > 1), 3).map(a => ({alert_id: a.alert_id,
      chain: a.versions.map(v => `v${v.version} ${v.msg_type} ${v.issued_at}: ${v.headline}`)})),
    observations: pick(data.observations, 4).map(o => ({observation_id: o.observation_id, observed_at: o.observed_at, temp_c: o.temp_c, gust_kph: o.gust_kph, precip_mm: o.precip_mm}))
  };
}

function count() {
  const sources = [], evaluation = [];
  for (const s of SOURCES) {
    const l = load(s);
    if (l.errors.length) throw new Error(s.seed + ': ' + l.errors.join('; '));
    sources.push({source: s.source, role: s.role, real: !!s.real, provenance: s.real ? 'real records, invented account' : 'synthetic', file: s.seed, sha256: sha256(s.seed), bytes: read(s.seed).length,
      account_id: l.data.account_id, virtual_now: l.now, loaded_business_records: l.loaded, dated_records: l.records.length, ...summarize(l.records),
      samples: s.real ? samples(l.data) : null});
    if (s.real) evaluation.push(...l.records);
  }
  const declared = JSON.parse(read('examples/packs/dataset.json'));
  const loadedTotal = sources.filter(s => s.role === 'evaluation').reduce((a, s) => a + s.loaded_business_records, 0);
  if (declared.expected_counts.records !== loadedTotal) throw new Error('examples/packs/dataset.json expects ' + declared.expected_counts.records + ' records; ' + loadedTotal + ' loaded');
  return {scope: 'Environment dataset coverage: the delivered evaluation data (examples/packs/dataset.json, gustline-scenario-packs ' + declared.version + ')',
    window: {from: FROM, to: TO}, time_zone: TZ, collections: COLLECTIONS, excluded: EXCLUDED,
    invalid_or_missing_dates: 'none (a record without a valid date fails the count)',
    dataset: {file: 'examples/packs/dataset.json', sha256: sha256('examples/packs/dataset.json'), expected_business_records: declared.expected_counts.records, loaded_business_records: loadedTotal},
    sources, global: summarize(evaluation), real_share: realShare()};
}

// Real, mixed, filled and synthetic records by collection and month (labels: evidence/data/labels.json).
function realShare() {
  const file = path.join(root, 'evidence/data/labels.json');
  if (!fs.existsSync(file)) return null;
  const labels = JSON.parse(fs.readFileSync(file, 'utf8')), out = {};
  for (const s of SOURCES.filter(x => x.real)) {
    const data = JSON.parse(read(s.seed));
    for (const r of rows(data)) {
      const id = r.collection === 'alert_versions' ? r.id.split('#')[0] : r.collection === 'rule_revisions' ? r.id.split('#')[0] : r.id;
      const label = (labels[id] || {}).label || 'unlabelled', m = localDate(r.at).slice(0, 7);
      ((out[r.collection] ||= {})[m] ||= {real: 0, mixed: 0, filled: 0, synthetic: 0, unlabelled: 0})[label]++;
    }
  }
  return out;
}

function markdown(r) {
  const ev = r.sources.filter(s => s.real), smoke = r.sources.filter(s => !s.real), g = r.global;
  const L = [];
  L.push('# Gustline dataset coverage', '');
  L.push('Generated by `npm run coverage` (`scripts/coverage.cjs`); `npm run check` fails if this file is stale. Do not edit by hand.', '');
  L.push(`- **Scope:** ${r.scope}.`);
  L.push(`- **Window:** ${r.window.from} to ${r.window.to}, inclusive. **Time zone:** \`${r.time_zone}\`; every timestamp is normalized to its local date there (the packs' places are in Los Angeles, Denver and Chicago time; a record within an hour or two of midnight may count on the neighbouring date).`);
  L.push('- **Provenance:** in the evaluation packs every observation, air reading, forecast, forecast discussion and alert is a real public record (NWS ASOS, GFS and NAM MOS, NWS forecast discussions and VTEC products, Air Quality Alert messages, EPA AirNow), collected on 2026-12-14 and built by `scripts/real-extract.cjs` and `scripts/real-packs.cjs`; the account (person, places, saved places, rules, settings) is invented and the notifications are made by replaying the real records through the App. The real share by record kind and month is below and in `evidence/data/real-data-report.md`. The smoke fixture stays synthetic.');
  L.push('- **Two parts per pack:** *history* (2025-01-01 up to the pack\'s clock: the account\'s saved places and rules, and records whose IDs start with `h-` or, for alerts, `al-h-`) and *scenario* (the pack\'s own week, after the clock, delivered as events; the seed holds only what is current at the clock).');
  L.push(`- **Loading:** each seed passes the seed schema and the App's \`validateSeed\` with its own binding and \`virtual_now\`, as \`env.load_seed\` does. Business records (\`plugin.records\`): declared ${r.dataset.expected_business_records}, loaded ${r.dataset.loaded_business_records}.`);
  L.push('- **Counted collections and date fields:**');
  for (const [c, x] of Object.entries(r.collections)) L.push(`  - \`${c}\`: \`${x.field}\`, returned by ${x.tool}${x.business ? '' : ' (App feed data, not in `plugin.records`)'}.`);
  L.push(`- **Excluded:** ${Object.entries(r.excluded).map(([c, why]) => `\`${c}\` (${why})`).join('; ')}. Invalid or missing dates: ${r.invalid_or_missing_dates}.`, '');
  L.push('## Sources', '');
  L.push('| Source | File | sha256 | Account | `virtual_now` | Business records | Dated records in window | Distinct dates | Dates without daily obs. | Earliest | Latest |');
  L.push('| :--- | :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: | :--- | :--- |');
  for (const s of r.sources) L.push(`| ${s.source}${s.real ? (s.role === 'evaluation' ? '' : ' (default)') : ' (smoke)'} | \`${s.file}\` | \`${s.sha256.slice(0, 16)}…\` | ${s.account_id} | ${s.virtual_now} | ${s.loaded_business_records} | ${s.records} | ${s.distinct_dates} | ${s.distinct_dates_without_daily_observations} | ${s.earliest} | ${s.latest} |`);
  L.push('', `**Global (evaluation packs, deduplicated by date):** ${g.records} dated records on **${g.distinct_dates} distinct dates**, ${g.earliest} to ${g.latest}; ` +
    `${g.distinct_dates_without_daily_observations} of those dates also carry something other than a daily station observation. History ${g.history_records}, scenario ${g.scenario_records}. Out of window: ${g.out_of_window}.`, '');
  L.push('| Collection | Records in window | Distinct dates |', '| :--- | ---: | ---: |');
  for (const c of Object.keys(r.collections)) L.push(`| \`${c}\` | ${g.by_collection[c] || 0} | ${g.distinct_dates_by_collection[c] || 0} |`);
  L.push('', '## By month', '', 'Each cell is records / distinct dates; "scenario" counts the live-week records inside the month.', '');
  L.push(`| Month | ${ev.map(s => s.source).join(' | ')} | All packs | Scenario | ${smoke.map(s => s.source + ' (smoke)').join(' | ')} |`);
  L.push(`| :--- | ${ev.map(() => '---:').join(' | ')} | ---: | ---: | ${smoke.map(() => '---:').join(' | ')} |`);
  for (const m of months) {
    const cell = x => `${x.records} / ${x.dates}`;
    L.push(`| ${m} | ${ev.map(s => cell(s.by_month[m])).join(' | ')} | **${cell(g.by_month[m])}** | ${g.by_month[m].scenario} | ${smoke.map(s => cell(s.by_month[m])).join(' | ')} |`);
  }
  L.push('', '## Gaps', '');
  L.push(`- **All packs:** ${g.empty_months.length ? 'no records in ' + g.empty_months.join(', ') : 'every month from 2025-01 to 2026-12 has records'}; the longest run without any record is ${g.longest_gap_days.days} days${g.longest_gap_days.from ? ` (${g.longest_gap_days.from} to ${g.longest_gap_days.to})` : ''}.`);
  for (const s of ev) L.push(`- **${s.source}:** history to a few days before ${s.virtual_now.slice(0, 10)}; ${s.empty_months.length ? 'no records in ' + s.empty_months.join(', ') : 'records in every month up to its week'}; longest gap ${s.longest_gap_days.days} days.`);
  L.push('- **After each pack\'s week:** a pack\'s seed ends at its `virtual_now`. Desert storm (clock 2026-09-20) and smoke week (2026-07-13) therefore have no records after them; commuter week (clock 2026-12-06) carries the window to December 2026. The real records end on 2026-12-13, the day before collection.');
  L.push('- **Daily observations dominate the date count.** One afternoon station observation per day per saved place is what gives `gustline.observations.get` a two-year history; without them each pack still has alerts, notices and issuances in most months (the "Dates without daily obs." column).');
  L.push('- **Smoke fixture:** `fixtures/minimal.json` (Ana\'s account, the proposal\'s worked example on 2026-10-09) is reported in its own column and not counted in the totals.', '');
  if (r.real_share) {
    L.push('## Real share by record kind and month', '', 'Counts are real / mixed / filled / synthetic records in the evaluation seeds, by local month; labels and their sources are in `evidence/data/labels.json`. Mixed records are real with stated changes (forecasts interpolated to hours, alert headlines in sentence case); filled air forecasts are built from the real readings of the forecast days.', '');
    const cols = Object.keys(r.real_share);
    L.push(`| Month | ${cols.map(c => '`' + c + '`').join(' | ')} |`, `| :--- | ${cols.map(() => '---:').join(' | ')} |`);
    for (const m of months) L.push(`| ${m} | ${cols.map(c => { const x = r.real_share[c][m]; return x ? `${x.real}/${x.mixed}/${x.filled}/${x.synthetic}` : '-'; }).join(' | ')} |`);
    const tot = c => Object.values(r.real_share[c]).reduce((a, x) => ({real: a.real + x.real, mixed: a.mixed + x.mixed, filled: a.filled + x.filled, synthetic: a.synthetic + x.synthetic, all: a.all + x.real + x.mixed + x.filled + x.synthetic + x.unlabelled}), {real: 0, mixed: 0, filled: 0, synthetic: 0, all: 0});
    L.push(`| **Real or mixed** | ${cols.map(c => { const t = tot(c); return `**${Math.round(100 * (t.real + t.mixed) / (t.all || 1))}%**`; }).join(' | ')} |`, '');
  }
  L.push('## Representative content', '', 'Taken from the seeds as stored (times in the place\'s zone).', '');
  for (const s of ev) {
    L.push(`### ${s.source}`, '', '| Notification created | Status | Title |', '| :--- | :--- | :--- |');
    for (const n of s.samples.notifications) L.push(`| ${n.created_at} | ${n.status} | ${n.title} |`);
    L.push('', 'Alert version chains:', '');
    for (const a of s.samples.alerts) L.push(`- \`${a.alert_id}\`: ${a.chain.join(' → ')}`);
    L.push('', '| Observation | Observed | °C | Gust kph | Precip. mm |', '| :--- | :--- | ---: | ---: | ---: |');
    for (const o of s.samples.observations) L.push(`| ${o.observation_id} | ${o.observed_at} | ${o.temp_c} | ${o.gust_kph} | ${o.precip_mm} |`);
    L.push('');
  }
  L.push('## Reproduce', '', '```sh', 'cd apps/gustline', 'npm run build      # regenerate seeds (deterministic; npm run check fails on drift)', 'npm run coverage   # recount and rewrite evidence/coverage.{json,md}', 'sha256sum examples/packs/*/seed.json', '```', '');
  L.push('`tests/runtime.integration.cjs` also loads every pack through the real runtime (`env.load_seed`) and reads its 2025 history back through the Agent tools (`gustline.observations.get` for January 2025, `gustline.notifications.list`, `gustline.alerts.list`).', '');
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
