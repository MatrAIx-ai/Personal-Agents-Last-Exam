#!/usr/bin/env node
'use strict';
// Coverage report for the Tallyhorn evaluation dataset. Counts the dated records in a delivered seed, as delivered, on
// the calendar date of each record's own date field in America/Los_Angeles, by source and by month, with each kind's
// provenance (real, from data/real/, or synthetic, with the reason it is synthetic) and the real share by kind and by
// month (and by kind and month); and reports the seed's size, SHA-256, its record counts by kind and the injury-note wording.
// Usage, from the package directory:
//   node dev/coverage-report.cjs                   Markdown report for Ines's account (data/evaluation/seed.json)
//   node dev/coverage-report.cjs --account noa     the same for Noa's account (data/evaluation/noa/seed.json)
//   node dev/coverage-report.cjs --json            the same numbers as JSON
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {noteStats, LIMITS, measures} = require('../tests/realism.cjs');
const {records} = require('../src/model.cjs');
const {expand} = require('../src/compact.cjs');
const pkg = path.resolve(__dirname, '..');
const account = process.argv.includes('--account') ? process.argv[process.argv.indexOf('--account') + 1] : 'ines';
const dir = path.join(pkg, 'data/evaluation', account === 'noa' ? 'noa' : '');
const TIME_ZONE = 'America/Los_Angeles', WINDOW = ['2025-01-01', '2026-12-31'];

// The seed is stored in the compact form (src/compact.cjs); it is counted in the full form.
const seedText = fs.readFileSync(path.join(dir, 'seed.json'), 'utf8'), stored = JSON.parse(seedText), seed = expand(stored);
const dataset = JSON.parse(fs.readFileSync(path.join(dir, 'dataset.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(dir, 'clock.json'), 'utf8')).initial_time;
const fixture = JSON.parse(fs.readFileSync(path.join(pkg, account === 'noa' ? 'examples/task-data/seed.json' : 'fixtures/minimal.json'), 'utf8'));
const sha256 = crypto.createHash('sha256').update(seedText).digest('hex');
const recorded = dataset.sources.find(s => s.source_id === 'generated')?.generation?.parameters?.outputs?.['seed.json'];
const localDate = new Intl.DateTimeFormat('en-CA', {timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
const dateOf = iso => localDate.format(new Date(Date.parse(iso)));
const clockMs = Date.parse(clock), clockDate = dateOf(clock);

// Records copied from the hand-written fixture, by ID (games are copied with venue-local offsets, so not byte for byte).
const fixtureIds = new Set([...fixture.games.map(g => g.game_id), ...fixture.injury_updates.map(u => u.injury_update_id), ...fixture.notices.map(n => n.notice_id),
  ...fixture.alert_rules.map(a => a.alert_id), ...(fixture.fantasy?.lineup_saves ?? []).map(s => s.lineup_id + '@' + s.at)]);
const final = g => g.updates.find(u => u.kind === 'final');
const f = seed.fantasy;
// Each source names the field its date comes from.
const SOURCES = [
  ['games played', 'start update `at`', seed.games.filter(final).map(g => ({id: g.game_id, at: g.updates.find(u => u.kind === 'start').at, authored: fixtureIds.has(g.game_id)}))],
  ['games scheduled', '`scheduled.starts_at`', seed.games.filter(g => !final(g)).map(g => ({id: g.game_id, at: g.scheduled.starts_at, authored: fixtureIds.has(g.game_id)}))],
  ['postponements and reschedules', 'postpone or schedule update `at`', seed.games.flatMap(g => g.updates.filter(u => u.kind === 'postpone' || u.kind === 'schedule')
    .map(u => ({id: g.game_id + ' ' + u.kind, at: u.at, authored: fixtureIds.has(g.game_id)})))],
  ['injury updates', '`at`', seed.injury_updates.map(u => ({id: u.injury_update_id, at: u.at, authored: fixtureIds.has(u.injury_update_id)}))],
  ['notices', '`created_at`', seed.notices.map(n => ({id: n.notice_id, at: n.created_at, authored: fixtureIds.has(n.notice_id)}))],
  ['seen marks', '`at`', seed.seen.map(s => ({id: 'seen ' + s.game_id, at: s.at, authored: false}))],
  ['alert rules', '`created_at`', seed.alert_rules.map(a => ({id: a.alert_id, at: a.created_at, authored: fixtureIds.has(a.alert_id)}))],
  ['spoiler switches', '`at`', seed.account.spoiler_switches.map(x => ({id: 'spoilers ' + x.team_id + ' ' + x.enabled, at: x.at, authored: false}))],
  ['fantasy weekly results', '`decided_at`', (f?.past_results ?? []).map(x => ({id: x.season_id + ' w' + x.week + ' ' + x.fantasy_team_id, at: x.decided_at, authored: false}))],
  ['fantasy roster moves', '`at`', (f?.roster_moves ?? []).map(m => ({id: m.fantasy_team_id + ' ' + m.action + ' ' + m.player_id, at: m.at, authored: false}))],
  ['fantasy lineup saves', '`at`', (f?.lineup_saves ?? []).map(s => ({id: s.lineup_id, at: s.at, authored: fixtureIds.has(s.lineup_id + '@' + s.at)}))],
  ['waiver runs', '`processed_at`', (f?.waiver_runs ?? []).map(r => ({id: 'run ' + r.run_at, at: r.processed_at, authored: false}))],
  ['waiver claims', '`created_at`', (f?.claims ?? []).map(x => ({id: x.claim_id, at: x.created_at, authored: false}))],
  ['trade offers', '`created_at`', (f?.offers ?? []).map(x => ({id: x.offer_id, at: x.created_at, authored: false}))],
  ['league dates', '`date`', (seed.league_dates ?? []).map(d => ({id: d.date_id, at: d.date + 'T12:00:00-08:00', authored: false}))],
].filter(([, , list]) => list.length);
// Where each dated kind comes from, and why a synthetic kind is synthetic.
const NO_SOURCE = 'no source this App may reuse has it';
const PROVENANCE = {
  'games played': ['mixed', 'real (balldontlie): date, tip-off, teams and final score, and the end-of-quarter scores in 2026-27; synthetic: the box scores of the synthetic players (2026-27), the minutes of the start and final events, one late fourth-quarter score per 2026-27 game, and the channels that carry the game (except the 36 games with their real network, data/real/national-tv.json)'],
  'games scheduled': ['mixed', 'balldontlie: date, tip-off and teams of the published schedule; the channels that carry it are synthetic (' + NO_SOURCE + ')'],
  'postponements and reschedules': ['synthetic', 'a change of broadcast feeds (carriage is synthetic: ' + NO_SOURCE + ')'],
  'injury updates': ['synthetic', 'the players are synthetic (balldontlie\'s free tier has no current-roster endpoint, box scores or injuries, and made-up injury reports would be attributed to real people), and ' + NO_SOURCE + ' for injury reports'],
  'notices': ['synthetic', 'the fan\'s own notices, written by the App from her rules and the events'],
  'seen marks': ['synthetic', 'the fan\'s own records (private by nature)'],
  'alert rules': ['synthetic', 'the fan\'s own records (private by nature)'],
  'spoiler switches': ['synthetic', 'the fan\'s own records (private by nature)'],
  'fantasy weekly results': ['synthetic', 'the fan\'s private fantasy league, scored from the synthetic players'],
  'fantasy roster moves': ['synthetic', 'the fan\'s private fantasy league'],
  'fantasy lineup saves': ['synthetic', 'the fan\'s private fantasy league'],
  'waiver runs': ['synthetic', 'the fan\'s private fantasy league'],
  'waiver claims': ['synthetic', 'the fan\'s private fantasy league'],
  'trade offers': ['synthetic', 'the fan\'s private fantasy league'],
  'league dates': ['real', 'English Wikipedia and news reports, one public page cited per date'],
};
// The kinds a public source publishes (the league's records); the others are the fan's own records, which no public
// source has and which stay synthetic by nature.
const PUBLIC_KINDS = new Set(['games played', 'games scheduled', 'postponements and reschedules', 'injury updates', 'league dates']);
// Records without a date of their own (the league catalog), with their provenance.
const CATALOG = [
  ['league and seasons', 1 + seed.seasons.length, 'real', 'balldontlie (season dates from the games)'],
  ['teams', seed.teams.length, 'real', 'balldontlie'],
  ['venues', seed.venues.length, 'real', 'Wikidata (cities and time zones authored); the arenas of the games played away from the home team\'s are in data/real/other-venues.json'],
  ['national channels', seed.channels.filter(c => c.kind === 'national').length, 'real', 'English Wikipedia (each season\'s national partners)'],
  ['regions', seed.regions.length, 'synthetic', 'which metro areas each channel reaches: ' + NO_SOURCE],
  ['regional channels and the league pass', seed.channels.filter(c => c.kind !== 'national').length, 'synthetic', 'regional carriage: ' + NO_SOURCE],
  ['services', seed.services.length, 'synthetic', 'carriage by region: ' + NO_SOURCE],
  ['players', seed.players.length, 'synthetic', 'balldontlie\'s free tier lists players with their latest team but has no current-roster endpoint, box scores or injuries; made-up stat lines would be attributed to real people, so the players are synthetic (none shares a real player\'s name)'],
];

const counted = [], excluded = [];
for (const [source, field, list] of SOURCES) {
  for (const r of list) {
    const prov = PROVENANCE[source][0], date = dateOf(r.at), row = {...r, source, field, date, provenance: prov, real: prov !== 'synthetic', fully: prov === 'real'};
    if (date < WINDOW[0] || date > WINDOW[1]) excluded.push({...row, reason: date > WINDOW[1] ? 'after the window'
      : source === 'league dates' ? 'before the window: the NBA Cup championship of the 2024-25 season, whose games are all kept'
      : 'before the window: the 2024-25 season\'s games from October to December 2024, kept so its standings are complete'});
    else counted.push(row);
  }
}
const months = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
const bySource = SOURCES.map(([source, field]) => {
  const list = counted.filter(r => r.source === source), dates = [...new Set(list.map(r => r.date))].sort();
  return {source, field, provenance: PROVENANCE[source][0], reason: PROVENANCE[source][1], records: list.length, distinct_dates: dates.length, earliest: dates[0] ?? null,
    latest: dates.at(-1) ?? null, after_clock: list.filter(r => Date.parse(r.at) > clockMs).length, from_fixture: list.filter(r => r.authored).length};
});
const allDates = [...new Set(counted.map(r => r.date))].sort();
// The NBA plays from late October to mid-April, then the play-in and the playoffs to June; July to September has no games.
const OFF_SEASON = new Set(['2025-07', '2025-08', '2025-09', '2026-07', '2026-08', '2026-09']);
const monthly = months.map(month => {
  const list = counted.filter(r => r.date.startsWith(month)), row = {month, phase: OFF_SEASON.has(month) ? 'off-season' : 'season'};
  for (const [source] of SOURCES) row[source] = list.filter(r => r.source === source).length;
  const real = list.filter(r => r.real).length, fully = list.filter(r => r.fully).length, pub = list.filter(r => PUBLIC_KINDS.has(r.source)), pubReal = pub.filter(r => r.real).length;
  return {...row, records: list.length, real_or_mixed: real, real: fully, mixed: real - fully, synthetic: list.length - real, real_share: list.length ? +(real / list.length).toFixed(3) : null,
    public_records: pub.length, public_real: pubReal, public_real_share: pub.length ? +(pubReal / pub.length).toFixed(3) : null, own_records: list.length - pub.length,
    distinct_dates: new Set(list.map(r => r.date)).size, after_clock: list.filter(r => Date.parse(r.at) > clockMs).length};
});
// The synthetic parts of the mixed game records, listed as kinds of their own but not counted again in the totals.
const inWindow = g => { const d = dateOf(g.scheduled.starts_at); return d >= WINDOW[0] && d <= WINDOW[1]; };
const realTv = new Set(JSON.parse(fs.readFileSync(path.join(__dirname, '../data/real/national-tv.json'), 'utf8')).games.flatMap(x => x.games));
const PARTS = [
  ['box scores (part of games played)', seed.games.filter(g => inWindow(g) && g.updates.some(u => u.kind === 'final' && u.box_score)).length, 'synthetic',
    'one per played 2026-27 game: the lines of the synthetic players, adding up to the real team score; balldontlie\'s free tier has no box scores'],
  ['per-game carriage (part of every game)', seed.games.filter(g => inWindow(g) && !realTv.has(g.game_id)).length, 'synthetic',
    'which channels carry each game: regional carriage has no source this App may reuse, and which national partner aired a regular-season game is not in one either; the ' + seed.games.filter(g => inWindow(g) && realTv.has(g.game_id)).length + ' conference-final, Finals and opening-night games carry their real network'],
];
const byKind = [...bySource.map(s => ({kind: s.source, records: s.records, provenance: s.provenance, published: PUBLIC_KINDS.has(s.source), reason: s.reason})),
  ...PARTS.map(([kind, n, provenance, reason]) => ({kind, records: n, provenance, published: true, counted_separately: false, reason})),
  ...CATALOG.map(([kind, n, provenance, reason]) => ({kind: kind + ' (catalog)', records: n, provenance, published: true, reason}))];
const realCounted = counted.filter(r => r.real).length, fullyCounted = counted.filter(r => r.fully).length, catalogReal = CATALOG.filter(c => c[2] === 'real').reduce((a, c) => a + c[1], 0),
  catalogAll = CATALOG.reduce((a, c) => a + c[1], 0);
const addDay = (d, n = 1) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
let gap = {days: 0, from: null, to: null}, prev = null, emptyDays = 0;
for (const d of [...allDates, addDay(WINDOW[1])]) {
  const start = prev ? addDay(prev) : WINDOW[0], span = Math.round((Date.parse(d) - Date.parse(start)) / 86400000);
  emptyDays += Math.max(0, span);
  if (span > gap.days) gap = {days: span, from: start, to: addDay(d, -1)};
  prev = d;
}
// Game results, as tests/realism.cjs reads them.
const played = seed.games.filter(final).map(final), lines = played.filter(u => u.box_score).flatMap(u => [...u.box_score.home, ...u.box_score.away]);
const scores = played.flatMap(u => [u.score.home, u.score.away]), sum = k => lines.reduce((a, l) => a + l[k], 0);
const mean = list => list.reduce((a, b) => a + b, 0) / (list.length || 1);
const notes = noteStats(seed);
// The off-season, described from the monthly counts.
function offSeason() {
  const off = monthly.filter(m => m.phase === 'off-season');
  return 'The NBA plays from late October to mid-April, then the play-in and the playoffs to June. July to September has no games: those months hold the league calendar\'s real dated events ('
    + off.map(m => m.month + ': ' + m['league dates']).join(', ') + ') and synthetic injury updates and account records (' + off.map(m => m.month + ': ' + m.synthetic).join(', ') + ').';
}
// Busiest local day per kind, and what explains a cluster (tests/realism.cjs allows only these).
const busiest = [['injury updates', seed.injury_updates.map(u => u.at), null], ['notices', seed.notices.map(n => n.created_at), null], ['seen marks', seed.seen.map(x => x.at), null],
  ['game finals', played.map(u => u.at), null], ['claims', (f?.claims ?? []).map(x => x.created_at), null],
  ['roster moves (draft)', (f?.roster_moves ?? []).filter(m => m.via === 'draft').map(m => m.at), 'the draft on one evening'],
  ['roster moves (other)', (f?.roster_moves ?? []).filter(m => m.via !== 'draft').map(m => m.at), 'waiver runs and trades move several players at one instant'],
  ['lineup saves', (f?.lineup_saves ?? []).map(x => x.at), 'managers set lineups on the weekend before a fantasy week starts'],
  ['weekly results', (f?.past_results ?? []).map(x => x.decided_at), 'each week is decided for all eight teams at Monday 00:00']].filter(([, list]) => list.length).map(([kind, list, why]) => {
  const byDay = new Map();
  for (const at of list) byDay.set(dateOf(at), (byDay.get(dateOf(at)) ?? 0) + 1);
  const [day, n] = [...byDay].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  return {kind, records: list.length, busiest_day: day, on_that_day: n, share: +(n / list.length).toFixed(3), explained_by: why};
});
const given = new Map(), surname = new Map();
for (const p of seed.players) {const [g, ...rest] = p.name.split(' '); given.set(g, (given.get(g) ?? 0) + 1); surname.set(rest.join(' '), (surname.get(rest.join(' ')) ?? 0) + 1);}
const names = {players: seed.players.length, given_names: given.size, surnames: surname.size, most_used_given_name: Math.max(...given.values()), most_used_surname: Math.max(...surname.values()),
  first_alphabetical: seed.players.map(p => p.name).sort((a, b) => a.localeCompare(b)).slice(0, 12)};
// Lesson-2 measures: central tendency, other names, notice text, and times per source.
const lesson2 = measures(seed, {clock});
{
  const starts = new Map();
  for (const g of seed.games) {
    const st = g.updates.find(u => u.kind === 'start'), at = (g.updates.filter(u => u.kind === 'schedule' && u.starts_at).at(-1) ?? g.scheduled).starts_at;
    if (st) (starts.get(g.scheduled.venue_id) || starts.set(g.scheduled.venue_id, []).get(g.scheduled.venue_id)).push([st.at, at]);
  }
  // As in the realism rule, an arena counts from ten games on: the arenas of the few games played elsewhere are left out.
  const perVenue = [...starts.values()].filter(l => l.length >= 10).map(l => ({delays: new Set(l.map(([a, b]) => Math.floor((Date.parse(a) - Date.parse(b)) / 60000))).size, seconds: new Set(l.map(([a]) => a.slice(17, 19))).size}));
  const slots = new Set(seed.games.map(g => ((g.updates.filter(u => u.kind === 'schedule' && u.starts_at).at(-1) ?? g.scheduled).starts_at).slice(14, 19)));
  const offers = f?.offers ?? [], runs = f?.waiver_runs ?? [];
  lesson2.times = {tip_off_slot_minutes: [...slots].sort(), venues: perVenue.length, fewest_start_delays_at_a_venue: Math.min(...perVenue.map(x => x.delays)),
    fewest_start_seconds_at_a_venue: Math.min(...perVenue.map(x => x.seconds)), waiver_runs: runs.length,
    waiver_processing_offsets_s: runs.map(r => (Date.parse(r.processed_at) - Date.parse(r.run_at)) / 1000),
    trade_offers: offers.length, distinct_offer_times: new Set(offers.map(o => o.created_at.slice(11, 19))).size};
}
const kinds = {};
for (const r of records(seed)) kinds[r.kind ?? r.type ?? 'record'] = (kinds[r.kind ?? r.type ?? 'record'] ?? 0) + 1;
const report = {
  scope: 'Tallyhorn evaluation dataset as delivered in apps/tallyhorn/' + path.relative(pkg, path.join(dir, 'seed.json')),
  account: seed.account_id, dataset_id: dataset.dataset_id, dataset_version: dataset.version,
  seed: {bytes: Buffer.byteLength(seedText), compact_bytes: Buffer.byteLength(JSON.stringify(stored)), sha256,
    matches_dataset_json: recorded?.sha256 === sha256 && recorded?.bytes === Buffer.byteLength(seedText)},
  time_zone: TIME_ZONE, window: WINDOW, dataset_clock: clock,
  method: 'Each record is counted on the calendar date of its own date field in America/Los_Angeles; several records on one date count once in the global figure.',
  totals: {records: counted.length + excluded.length, counted: counted.length, excluded: excluded.length, global_distinct_dates: allDates.length,
    distinct_dates_on_or_before_clock: allDates.filter(d => d <= clockDate).length, months_with_records: monthly.filter(m => m.distinct_dates > 0).length,
    days_without_records: emptyDays, longest_gap: gap},
  provenance: {labels: 'real: every field from a public source; mixed: a real record (the NBA game: date, tip-off, teams, scores) with synthetic parts (box scores of the synthetic players, event minutes, carriage); synthetic: made for this dataset',
    real_or_mixed_dated: realCounted, real_dated: fullyCounted, mixed_dated: realCounted - fullyCounted, synthetic_dated: counted.length - realCounted, real_or_mixed_share_dated: +(realCounted / counted.length).toFixed(3),
    public_dated: counted.filter(r => PUBLIC_KINDS.has(r.source)).length, public_real_dated: counted.filter(r => PUBLIC_KINDS.has(r.source) && r.real).length,
    real_catalog: catalogReal, synthetic_catalog: catalogAll - catalogReal, months_with_real_records: monthly.filter(m => m.real_or_mixed > 0).length,
    months_with_more_synthetic: monthly.filter(m => m.synthetic > m.real_or_mixed).map(m => ({month: m.month, real_or_mixed: m.real_or_mixed, synthetic: m.synthetic, own_records: m.own_records, public_real_share: m.public_real_share})),
    copied_from_fixture: counted.filter(r => r.authored).length, by_kind: byKind,
    sources: dataset.sources.map(s => ({source_id: s.source_id, kind: s.kind, tool: s.generation?.tool ?? null}))},
  record_counts: {core_records: records(seed).length, declared_in_dataset_json: dataset.expected_counts.records, teams: seed.teams.length, players: seed.players.length,
    games: seed.games.length, game_updates: seed.games.reduce((a, g) => a + g.updates.length, 0), injury_updates: seed.injury_updates.length, notices: seed.notices.length,
    seen: seed.seen.length, alert_rules: seed.alert_rules.length, spoiler_switches: seed.account.spoiler_switches.length,
    ...(f ? {fantasy_roster_moves: f.roster_moves.length, fantasy_lineup_saves: f.lineup_saves.length, waiver_runs: f.waiver_runs.length, waiver_claims: f.claims.length,
      trade_offers: f.offers.length, fantasy_weekly_results: f.past_results.length} : {})},
  by_source: bySource, monthly,
  games: {played: played.length, with_box_scores: played.filter(u => u.box_score).length, mean_team_score: +mean(scores).toFixed(1),
    home_win_share: +(played.filter(u => u.score.home > u.score.away).length / played.length).toFixed(3), overtime_share: +(played.filter(u => u.period > 4).length / played.length).toFixed(3),
    fg_pct: +(sum('fg_made') / sum('fg_attempted')).toFixed(3), three_pct: +(sum('three_made') / sum('three_attempted')).toFixed(3), ft_pct: +(sum('ft_made') / sum('ft_attempted')).toFixed(3),
    postponed_by_clock: seed.games.filter(g => g.updates.some(u => u.kind === 'postpone')).length},
  busiest_days: busiest, names, lesson2,
  injury_notes: {...notes, clause_share_limit: LIMITS.note_clause_share, jaccard_threshold: LIMITS.note_jaccard, pair_share_limit: LIMITS.note_pair_share},
  off_season: offSeason(),
  not_counted: ['league, seasons, regions, venues, teams, players, channels and services (catalog records without a date of their own; their provenance is under provenance.by_kind)',
    'fantasy teams, the initial waiver order and matchups (league settings)'],
  excluded: excluded.map(({id, source, field, at, reason}) => ({id, source, field, at, reason})),
};

// Let the process end on its own: process.exit() can cut off piped output on Node 18.
if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(report, null, 2) + '\n');
else markdown();
function markdown() {
  const pct = x => x === null ? '–' : (x * 100).toFixed(1) + '%', row = cells => '| ' + cells.join(' | ') + ' |', t = report.totals, g = report.games, n = report.injury_notes, rc = report.record_counts;
  const shown = SOURCES.map(([s]) => s);
  const excludedBySource = [...new Set(report.excluded.map(e => e.source))].map(s => [s, report.excluded.filter(e => e.source === s)]);
  const out = [`# Tallyhorn evaluation dataset coverage (${seed.account_id})`, '',
    `- Scope: ${report.scope}, version ${report.dataset_version}; ${report.seed.bytes.toLocaleString('en-US')} bytes as written (${report.seed.compact_bytes.toLocaleString('en-US')} compact), sha256 \`${sha256}\` (${report.seed.matches_dataset_json ? 'matches' : 'DOES NOT MATCH'} \`dataset.json\`).`,
    `- Window ${WINDOW[0]} to ${WINDOW[1]}; dates counted in ${TIME_ZONE}; dataset clock ${clock}.`,
    `- **Real share.** ${report.provenance.real_or_mixed_dated} of ${t.counted} counted dated records are real or mixed (${(report.provenance.real_or_mixed_share_dated * 100).toFixed(1)}%): ${report.provenance.mixed_dated} mixed (the NBA's games: real date, tip-off, teams and scores, with synthetic box scores, event minutes and carriage) and ${report.provenance.real_dated} real (the league calendar); ${report.provenance.synthetic_dated} are synthetic. Of the ${catalogAll} catalog records without a date, ${catalogReal} are real (league, seasons, teams, venues, national channels). Every month has real records (${report.provenance.months_with_real_records} of 24). Of the ${report.provenance.public_dated} dated records of the kinds a public source publishes, ${report.provenance.public_real_dated} are real or mixed (${(report.provenance.public_real_dated / report.provenance.public_dated * 100).toFixed(1)}%); the rest are injury updates of the synthetic players and one change of feeds. ${report.provenance.months_with_more_synthetic.length ? 'Synthetic records outnumber real and mixed ones in ' + report.provenance.months_with_more_synthetic.map(m => m.month + ' (' + m.synthetic + ' against ' + m.real_or_mixed + ', of which ' + m.own_records + ' are the fan\'s own records)').join(', ') + '. ' : ''}Each kind's provenance and its reason is in the table below; the box scores and carriage inside the mixed game records have rows of their own, not counted again.`,
    `- ${t.records} dated records: ${t.counted} counted, ${t.excluded} outside the window (summarized below).`,
    `- **${t.global_distinct_dates} distinct dates** in ${t.months_with_records} of 24 months; ${t.distinct_dates_on_or_before_clock} on or before the dataset clock. ${t.days_without_records} days have no record; the longest stretch without one is ${gap.days} days (${gap.from} to ${gap.to}).`,
    `- Off-season: ${report.off_season}`,
    `- Games: ${g.played} played (${g.with_box_scores} with box scores), mean team score ${g.mean_team_score}, home teams win ${(g.home_win_share * 100).toFixed(1)}%, ${(g.overtime_share * 100).toFixed(1)}% go to overtime; FG ${(g.fg_pct * 100).toFixed(1)}%, 3P ${(g.three_pct * 100).toFixed(1)}%, FT ${(g.ft_pct * 100).toFixed(1)}%; ${g.postponed_by_clock} games postponed.`,
    `- Injury notes: ${n.notes} notes; the most repeated clause is in ${n.top_clauses[0]?.notes ?? 0} (limit: ${n.clause_limit}, that is ${n.clause_share_limit * 100}% of notes and at least 2). ${n.close_pairs} of ${n.pairs.toLocaleString('en-US')} note pairs (${(n.close_pair_share * 100).toFixed(3)}%) share ${n.jaccard_threshold * 100}% or more of their word 5-grams (limit ${n.pair_share_limit * 100}%).`, '',
    '## Real and synthetic, by record kind', '', row(['Kind', 'Records', 'Provenance', 'Why']), row(['---', '---:', '---', '---']),
    ...byKind.map(k => row([k.kind, k.records, k.provenance, k.reason])), '',
    '## Real share by month', '', 'Public kinds are the league\'s records (games, postponements, injury updates, league dates); the fan\'s own records (notices, seen marks, alert rules, spoiler switches and the fantasy league) have no public source and stay synthetic.', '',
    row(['Month', 'Phase', 'Real', 'Mixed', 'Synthetic', 'Real or mixed', 'Public kinds real or mixed', 'Fan\'s own records', 'Games', 'League dates']), row(['---', '---', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:']),
    ...monthly.map(m => row([m.month, m.phase, m.real, m.mixed, m.synthetic, pct(m.real_share), m.public_records ? m.public_real + ' of ' + m.public_records + ' (' + pct(m.public_real_share) + ')' : '–', m.own_records, (m['games played'] ?? 0) + (m['games scheduled'] ?? 0), m['league dates'] ?? 0])), '',
    '## Real share by kind and month', '', 'Each dated kind\'s records per month, with its provenance in the header (each kind is wholly real, mixed or synthetic), and the month\'s share of real or mixed records. The fan\'s own records are the notices, seen marks, alert rules, spoiler switches and the fantasy league\'s records.', '',
    row(['Month', 'Games played (mixed)', 'Games scheduled (mixed)', 'League dates (real)', 'Injury updates (synthetic)', 'Postponements and reschedules (synthetic)', 'Fan\'s own records (synthetic)', 'Real or mixed']),
    row(['---', '---:', '---:', '---:', '---:', '---:', '---:', '---:']),
    ...monthly.map(m => row([m.month, m['games played'] ?? 0, m['games scheduled'] ?? 0, m['league dates'] ?? 0, m['injury updates'] ?? 0, m['postponements and reschedules'] ?? 0, m.own_records, m.real_or_mixed + ' of ' + m.records + ' (' + pct(m.real_share) + ')'])),
    row(['**All**', ...['games played', 'games scheduled', 'league dates', 'injury updates', 'postponements and reschedules'].map(k => monthly.reduce((a, m) => a + (m[k] ?? 0), 0)), monthly.reduce((a, m) => a + m.own_records, 0),
      report.provenance.real_or_mixed_dated + ' of ' + t.counted + ' (' + (report.provenance.real_or_mixed_share_dated * 100).toFixed(1) + '%)']), '',
    '## Most repeated injury-note clauses', '', 'Notes split at ; . ! and ?, numbers read as #; each clause is counted once per note.', '',
    row(['Notes', 'Clause']), row(['---:', '---']), ...n.top_clauses.map(x => row([x.notes, x.clause])), '',
    '## Most common injury-note openings', '', 'The first three words of each note.', '',
    row(['Notes', 'Opening']), row(['---:', '---']), ...n.top_openings.map(x => row([x.notes, x.opening])), '',
    '## Busiest day per kind', '', 'Local days in America/Los_Angeles. A cluster is allowed only where the fantasy league\'s calendar explains it; other kinds stay at or under 3% of their records a day (at least 2).', '',
    row(['Kind', 'Records', 'Busiest day', 'That day', 'Share', 'Explained by']), row(['---', '---:', '---', '---:', '---:', '---']),
    ...busiest.map(b => row([b.kind, b.records, b.busiest_day, b.on_that_day, (b.share * 100).toFixed(1) + '%', b.explained_by ?? ''])), '',
    '## Player names', '', `${names.players} players with ${names.given_names} given names and ${names.surnames} surnames; no given name is used by more than ${names.most_used_given_name} players and no surname by more than ${names.most_used_surname}. The first names in alphabetical order: ${names.first_alphabetical.join(', ')}.`, '',
    '## Lesson-2 measures', '',
    'Central tendency: share of values within one and within half a standard deviation of the mean (realism limits ' + LIMITS.within_sd * 100 + '% and ' + LIMITS.within_half_sd * 100
      + '%; a flat spread gives about 58% and 29%, a normal one 68% and 38%). Player rows are each regular\'s values around his own mean.', '',
    row(['Values', 'Count', 'Mean', 'Sd', 'Within one sd', 'Within half an sd']), row(['---', '---:', '---:', '---:', '---:', '---:']),
    ...Object.entries(lesson2.central).map(([k, x]) => row([k.replace(/_/g, ' '), x.n, x.mean, x.sd, (x.within_sd * 100).toFixed(1) + '%', (x.within_half_sd * 100).toFixed(1) + '%'])), '',
    `- Names: ${lesson2.names.names} team, venue, channel, service and fantasy team names; the most shared name stem ("${lesson2.names.most_shared_stem?.stem}") starts words in ${lesson2.names.most_shared_stem?.names ?? 0} names (limit 2); cross-products ${Object.values(lesson2.names.cross_products).reduce((a, b) => a + b, 0)}; ${lesson2.names.managers} managers with ${lesson2.names.distinct_manager_given_names} given names and ${lesson2.names.distinct_manager_surnames} surnames.`,
    `- Notices, as rendered: ${lesson2.notices.notices} notices, ${lesson2.notices.distinct_summaries} distinct summaries; the most repeated summary is in ${lesson2.notices.most_repeated_summary} and the most repeated phrase of its own in ${lesson2.notices.most_repeated_free_phrase} (limit ${lesson2.notices.limit}, that is 2% and at least 2). The template words are fixed product wording: counted with them, the most repeated phrase ("${lesson2.notices.phrase_with_template_words}") is in ${lesson2.notices.most_repeated_phrase_with_template_words} notices.`,
    `- Times per source: tip-offs are scheduled at minutes ${lesson2.times.tip_off_slot_minutes.join(' and ')} past the hour (a league rule); at each of the ${lesson2.times.venues} venues with ten or more games played the actual starts come at ${lesson2.times.fewest_start_delays_at_a_venue} or more different delays and ${lesson2.times.fewest_start_seconds_at_a_venue} or more different seconds. Waiver runs are at 03:00 league time (a league rule) and are processed ${lesson2.times.waiver_processing_offsets_s.join(', ')} seconds later. ${lesson2.times.trade_offers} trade offers at ${lesson2.times.distinct_offer_times} different times of day.`, '',
    '## Record counts by kind', '', row(['Kind', 'Records']), row(['---', '---:']), ...Object.entries(rc).map(([k, v]) => row([k.replace(/_/g, ' '), v])), '',
    '## By source', '', row(['Source', 'Date field', 'Records', 'Distinct dates', 'Earliest', 'Latest', 'After the clock', 'From the fixture']),
    row(['---', '---', '---:', '---:', '---', '---', '---:', '---:']),
    ...bySource.map(s => row([s.source, s.field, s.records, s.distinct_dates, s.earliest, s.latest, s.after_clock, s.from_fixture])),
    row(['**All sources, deduplicated**', '', t.counted, t.global_distinct_dates, allDates[0], allDates.at(-1), counted.filter(r => Date.parse(r.at) > clockMs).length, report.provenance.copied_from_fixture]), '',
    '## By month', '', 'Columns: ' + shown.map((s, i) => `(${i + 1}) ${s}`).join(', ') + '.', '',
    row(['Month', 'Phase', ...shown.map((s, i) => '(' + (i + 1) + ')'), 'Records', 'Distinct dates', 'After the clock']), row(['---', '---', ...shown.map(() => '---:'), '---:', '---:', '---:']),
    ...monthly.map(m => row([m.month, m.phase, ...shown.map(s => m[s]), m.records, m.distinct_dates, m.after_clock])), '',
    '## Exclusions', '', ...(excludedBySource.length ? excludedBySource.map(([s, list]) => `- ${list.length} ${s} (${list[0].field}) from ${dateOf(list[0].at)} to ${dateOf(list.at(-1).at)}: ${list[0].reason}.`) : ['None.']), '',
    'Records after the dataset clock are scheduled games only. The account\'s and the league\'s other records end at the clock; Tallyhorn shows each game update as the run\'s events report it.', ''];
  process.stdout.write(out.join('\n'));
}
