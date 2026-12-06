#!/usr/bin/env node
'use strict';
// Coverage report for the Ridgelog evaluation dataset (docs/submission-evidence.md, section 3). Counts the records in
// a delivered seed, as delivered, on the calendar date of each record's own date field in one IANA time zone.
// Usage, from the package directory:
//   node dev/coverage-report.cjs                    Markdown report for Maya's household (data/evaluation/seed.json)
//   node dev/coverage-report.cjs --account arjun    the same for Arjun's account (data/evaluation/arjun/seed.json)
//   node dev/coverage-report.cjs --json             the same numbers as JSON
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {textOverlap} = require('../tests/consistency.cjs');
const {textStats, LIMITS} = require('../tests/realism.cjs');
const pkg = path.resolve(__dirname, '..');
const account = process.argv.includes('--account') ? process.argv[process.argv.indexOf('--account') + 1] : 'maya';
const dir = path.join(pkg, 'data/evaluation', account === 'arjun' ? 'arjun' : '');
const TIME_ZONE = 'America/Los_Angeles', WINDOW = ['2025-01-01', '2026-12-31'];

const seedText = fs.readFileSync(path.join(dir, 'seed.json'), 'utf8'), seed = JSON.parse(seedText);
const dataset = JSON.parse(fs.readFileSync(path.join(dir, 'dataset.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(dir, 'clock.json'), 'utf8')).initial_time;
const fixture = JSON.parse(fs.readFileSync(path.join(pkg, account === 'arjun' ? 'examples/task-data/seed.json' : 'fixtures/minimal.json'), 'utf8'));
const sha256 = crypto.createHash('sha256').update(seedText).digest('hex');
const recorded = dataset.sources.find(s => s.source_id === 'generated')?.generation?.parameters?.outputs?.['seed.json'];
const localDate = new Intl.DateTimeFormat('en-CA', {timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
const dateOf = iso => localDate.format(new Date(Date.parse(iso)));
const authored = new Set([...fixture.reports, ...fixture.alerts, ...fixture.lists, ...fixture.plans, ...fixture.permits, ...fixture.notices].map(x => JSON.stringify(x)));
const alertAuthored = new Set(fixture.alerts.map(a => a.alert_id));

// Each source names the field its date comes from.
const SOURCES = [
  ['alert versions', 'issued_at', seed.alerts.flatMap(a => a.versions.map(v => ({id: a.alert_id + ' v' + v.version, at: v.issued_at, authored: alertAuthored.has(a.alert_id)})))],
  ['alert lifts', 'lifted_at', seed.alerts.filter(a => a.lift).map(a => ({id: a.alert_id + ' lift', at: a.lift.lifted_at, authored: alertAuthored.has(a.alert_id)}))],
  ['trip reports', 'posted_at (hiked_on alongside)', seed.reports.map(r => ({id: r.report_id, at: r.posted_at, hiked: r.hiked_on, authored: authored.has(JSON.stringify(r))}))],
  ['draw records', 'drawn_at', seed.draws.map(d => ({id: d.draw_id, at: d.drawn_at, authored: false}))],
  ['saved lists', 'created_at', seed.lists.map(l => ({id: l.list_id, at: l.created_at, authored: authored.has(JSON.stringify(l))}))],
  ['planned hikes', 'created_at', seed.plans.map(p => ({id: p.plan_id, at: p.created_at, authored: authored.has(JSON.stringify(p))}))],
  ['permits (own)', 'created_at', seed.permits.filter(p => p.account_id === seed.account_id).map(p => ({id: p.permit_id, at: p.created_at, authored: authored.has(JSON.stringify(p))}))],
  ['permits (another account, as alternate leader)', 'created_at', seed.permits.filter(p => p.account_id !== seed.account_id).map(p => ({id: p.permit_id, at: p.created_at, authored: authored.has(JSON.stringify(p))}))],
  ['lottery applications', 'submitted_at', seed.applications.map(a => ({id: a.application_id, at: a.submitted_at, authored: false}))],
  ['notices', 'created_at', seed.notices.map(n => ({id: n.notice_id, at: n.created_at, authored: authored.has(JSON.stringify(n))}))],
].filter(([, , list]) => list.length);

const counted = [], excluded = [];
for (const [source, field, list] of SOURCES) {
  for (const r of list) {
    const date = dateOf(r.at), row = {...r, source, field, date};
    if (date < WINDOW[0] || date > WINDOW[1]) excluded.push({...row, reason: date < WINDOW[0] ? 'issued before the window; the version is in force on ' + WINDOW[0] : 'after the window'});
    else counted.push(row);
  }
}
const months = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
const clockMs = Date.parse(clock), clockDate = dateOf(clock);
const bySource = SOURCES.map(([source, field]) => {
  const list = counted.filter(r => r.source === source), dates = [...new Set(list.map(r => r.date))].sort();
  return {source, field, records: list.length, distinct_dates: dates.length, earliest: dates[0] ?? null, latest: dates.at(-1) ?? null,
    after_clock: list.filter(r => Date.parse(r.at) > clockMs).length, authored: list.filter(r => r.authored).length};
});
const allDates = [...new Set(counted.map(r => r.date))].sort();
const monthly = months.map(month => {
  const list = counted.filter(r => r.date.startsWith(month)), row = {month};
  for (const [source] of SOURCES) row[source] = list.filter(r => r.source === source).length;
  return {...row, distinct_dates: new Set(list.map(r => r.date)).size, after_clock: list.filter(r => Date.parse(r.at) > clockMs).length};
});
const addDay = (d, n = 1) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
let gap = {days: 0, from: null, to: null}, prev = null, emptyDays = 0;
for (const d of [...allDates, addDay(WINDOW[1])]) {
  const start = prev ? addDay(prev) : WINDOW[0], span = Math.round((Date.parse(d) - Date.parse(start)) / 86400000);
  emptyDays += Math.max(0, span);
  if (span > gap.days) gap = {days: span, from: start, to: addDay(d, -1)};
  prev = d;
}
// Trip-report content: two dates, staleness, disagreement and duplicates.
const reports = seed.reports, days = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
const delay = reports.map(r => days(r.hiked_on, dateOf(r.posted_at)));
const CONTRA = [['snow', 'clear'], ['ice', 'clear'], ['mud', 'clear'], ['blowdown', 'clear'], ['water_flowing', 'water_dry']];
let disagreements = 0;
const bySeg = new Map();
for (const r of reports) for (const s of r.segments) bySeg.set(s.segment_id, [...(bySeg.get(s.segment_id) ?? []), [r.hiked_on, s.tags]]);
for (const list of bySeg.values()) {
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const gapDays = Math.abs(days(list[i][0], list[j][0]));
    if (gapDays > 0 && gapDays <= 14 && CONTRA.some(([a, b]) => (list[i][1].includes(a) && list[j][1].includes(b)) || (list[i][1].includes(b) && list[j][1].includes(a)))) disagreements++;
  }
}
const overlap = textOverlap(reports), stats = textStats(seed, {fixture});
const area = new Map(seed.trails.map(t => [t.trail_id, t.area_id]));
const winter = reports.filter(r => ['12', '01', '02'].includes(r.hiked_on.slice(5, 7)));
const report = {
  scope: 'Ridgelog evaluation dataset as delivered in apps/ridgelog/' + path.relative(pkg, path.join(dir, 'seed.json')),
  account: seed.account_id, dataset_id: dataset.dataset_id, dataset_version: dataset.version,
  seed: {bytes: Buffer.byteLength(seedText), sha256, matches_dataset_json: recorded?.sha256 === sha256 && recorded?.bytes === Buffer.byteLength(seedText)},
  // The proposal's planned size, against the delivered one.
  size_against_proposal: {trip_reports: reports.length, proposal_trip_reports: 'about 1,500', seed_bytes: Buffer.byteLength(seedText), proposal_seed_size: 'about 1–1.5 MB'},
  time_zone: TIME_ZONE, window: WINDOW, dataset_clock: clock,
  method: 'Each record is counted on the calendar date of its own date field in America/Los_Angeles; several records on one date count once in the global figure.',
  totals: {records: counted.length + excluded.length, counted: counted.length, excluded: excluded.length, global_distinct_dates: allDates.length,
    distinct_dates_on_or_before_clock: allDates.filter(d => d <= clockDate).length, months_with_records: monthly.filter(m => m.distinct_dates > 0).length,
    days_without_records: emptyDays, longest_gap: gap},
  provenance: {synthetic_authored: counted.filter(r => r.authored).length, synthetic_generated: counted.filter(r => !r.authored).length, real: 0},
  by_source: bySource, monthly,
  trip_reports: {reports: reports.length, members: new Set(reports.map(r => r.author_member_id ?? r.author_person_id)).size,
    posted_same_day: delay.filter(d => d === 0).length, posted_next_day: delay.filter(d => d === 1).length,
    posted_two_weeks_or_more_later: delay.filter(d => d >= 14).length, longest_delay_days: Math.max(...delay),
    disagreeing_pairs_within_14_days: disagreements, winter_reports: winter.length,
    winter_from_state_park_or_open_space: winter.filter(r => area.get(r.trail_id) !== 'area-larkspur-wilderness').length,
    identical_texts: overlap.identical.length, near_duplicate_pairs_at_0_8: overlap.near.length, max_5gram_jaccard: overlap.max,
    // Repetition and posting spread, as tests/realism.cjs measures them (its limits alongside).
    sentence_limit: stats.sentence_limit, top_sentences: stats.top_sentences, report_pairs: stats.pairs, jaccard_threshold: stats.jaccard,
    pairs_at_or_above_threshold: stats.close_pairs, share_of_pairs_at_or_above_threshold: stats.close_pair_share, pair_share_limit: LIMITS.pair_share,
    posting_hours_of_generated_reports: stats.posting_hours, generated_reports: stats.generated, hour_share_limit: LIMITS.hour_share},
  not_counted: ['areas, junctions, segments, trails, trailheads, water sources, zones, permit types and rules, members (no date fields)',
    'inventory rows and lotteries (their dates are scheduled entry dates and windows, not when a record was made)'],
  excluded: excluded.map(({id, source, field, at, reason}) => ({id, source, field, at, reason})),
};

// Let the process end on its own: process.exit() can cut off piped output on Node 18.
if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(report, null, 2) + '\n');
else markdown();
function markdown() {
const row = cells => '| ' + cells.join(' | ') + ' |';
const t = report.totals, tr = report.trip_reports;
const out = [`# Ridgelog evaluation dataset coverage (${seed.account_id})`, '',
  `- Scope: ${report.scope}, version ${report.dataset_version}; ${report.seed.bytes.toLocaleString('en-US')} bytes, sha256 \`${sha256}\` (${report.seed.matches_dataset_json ? 'matches' : 'DOES NOT MATCH'} \`dataset.json\`).`,
  `- Window ${WINDOW[0]} to ${WINDOW[1]}; dates counted in ${TIME_ZONE}; dataset clock ${clock}.`,
  `- ${t.records} dated records: ${t.counted} counted, ${t.excluded} outside the window (listed below with the reason).`,
  `- **${t.global_distinct_dates} distinct dates** in ${t.months_with_records} of 24 months; ${t.distinct_dates_on_or_before_clock} on or before the dataset clock. ${t.days_without_records} days have no record; the longest stretch without one is ${gap.days} days (${gap.from} to ${gap.to}).`,
  `- Provenance: every record is synthetic: ${report.provenance.synthetic_authored} copied from the hand-written fixture, ${report.provenance.synthetic_generated} generated. No real-world records.`,
  `- Trip reports: ${tr.reports} by ${tr.members} authors. ${tr.posted_same_day} posted the day of the hike, ${tr.posted_next_day} the next day and ${tr.posted_two_weeks_or_more_later} two weeks or more later (up to ${tr.longest_delay_days} days). ${tr.disagreeing_pairs_within_14_days} pairs of reports on one segment disagree within 14 days (on different hike days). Of ${tr.winter_reports} winter reports, ${tr.winter_from_state_park_or_open_space} come from the state park or the open space.`,
  `- Size: ${tr.reports.toLocaleString('en-US')} trip reports against the proposal's "about 1,500", and a seed of ${report.seed.bytes.toLocaleString('en-US')} bytes (${(report.seed.bytes / 1e6).toFixed(2)} MB) against its "about 1–1.5 MB".`,
  `- Text: ${tr.identical_texts} identical report texts, ${tr.near_duplicate_pairs_at_0_8} pairs sharing 80% or more of their word 5-grams (highest overlap ${tr.max_5gram_jaccard}).`,
  `- 5-gram overlap: ${tr.pairs_at_or_above_threshold} of ${tr.report_pairs.toLocaleString('en-US')} report pairs (${(tr.share_of_pairs_at_or_above_threshold * 100).toFixed(4)}%) share ${tr.jaccard_threshold * 100}% or more of their word 5-grams (Jaccard); the realism limit is ${tr.pair_share_limit * 100}%.`, '',
  '## Most repeated sentences', '', `Clock times read as #T and other numbers as #; each sentence is counted once per report. The realism limit is ${tr.sentence_limit} reports (2%).`, '',
  row(['Reports', 'Sentence']), row(['---:', '---']), ...tr.top_sentences.map(x => row([x.reports, x.sentence])), '',
  '## Posting hours', '', `Reports not copied from the fixture (${tr.generated_reports}), by local hour of \`posted_at\`. Every hour from 07:00 to 22:59 must have reports and none more than ${tr.hour_share_limit * 100}%.`, '',
  row(['Hour', 'Reports', 'Share']), row(['---', '---:', '---:']),
  ...tr.posting_hours_of_generated_reports.map((n, h) => row([String(h).padStart(2, '0') + ':00', n, (n / tr.generated_reports * 100).toFixed(1) + '%'])), '',
  '## By source', '', row(['Source', 'Date field', 'Records', 'Distinct dates', 'Earliest', 'Latest', 'After the clock']), row(['---', '---', '---:', '---:', '---', '---', '---:']),
  ...bySource.map(s => row([s.source, '`' + s.field + '`', s.records, s.distinct_dates, s.earliest, s.latest, s.after_clock])),
  row(['**All sources, deduplicated**', '', t.counted, t.global_distinct_dates, allDates[0], allDates.at(-1), counted.filter(r => Date.parse(r.at) > clockMs).length]), '',
  '## By month', '', row(['Month', ...SOURCES.map(([s]) => s), 'Distinct dates', 'After the clock']), row(['---', ...SOURCES.map(() => '---:'), '---:', '---:']),
  ...monthly.map(m => row([m.month, ...SOURCES.map(([s]) => m[s]), m.distinct_dates, m.after_clock])), '',
  '## Exclusions', '', ...(report.excluded.length ? report.excluded.map(e => `- ${e.id} (${e.source}, \`${e.field}\` ${e.at}): ${e.reason}.`) : ['None.']), '',
  'Records after the dataset clock are alert versions, alert lifts and trip reports only. Ridgelog shows each when the run clock reaches its date; household records end at the clock.', ''];
process.stdout.write(out.join('\n'));
}
