#!/usr/bin/env node
'use strict';
// Coverage report for the Tallyhorn evaluation dataset. Counts the dated records in a delivered seed, as delivered, on
// the calendar date of each record's own date field in America/Los_Angeles, by source and by month, and reports the
// seed's size, SHA-256 and provenance (fully synthetic), its record counts by kind and the injury-note wording.
// Usage, from the package directory:
//   node dev/coverage-report.cjs                   Markdown report for Ines's account (data/evaluation/seed.json)
//   node dev/coverage-report.cjs --account noa     the same for Noa's account (data/evaluation/noa/seed.json)
//   node dev/coverage-report.cjs --json            the same numbers as JSON
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {noteStats, LIMITS, measures} = require('../tests/realism.cjs');
const {records} = require('../src/model.cjs');
const pkg = path.resolve(__dirname, '..');
const account = process.argv.includes('--account') ? process.argv[process.argv.indexOf('--account') + 1] : 'ines';
const dir = path.join(pkg, 'data/evaluation', account === 'noa' ? 'noa' : '');
const TIME_ZONE = 'America/Los_Angeles', WINDOW = ['2025-01-01', '2026-12-31'];

const seedText = fs.readFileSync(path.join(dir, 'seed.json'), 'utf8'), seed = JSON.parse(seedText);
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
].filter(([, , list]) => list.length);

const counted = [], excluded = [];
for (const [source, field, list] of SOURCES) {
  for (const r of list) {
    const date = dateOf(r.at), row = {...r, source, field, date};
    if (date < WINDOW[0] || date > WINDOW[1]) excluded.push({...row, reason: date < WINDOW[0] ? 'before the window' : 'after the window: the rest of the published 2026-27 schedule'});
    else counted.push(row);
  }
}
const months = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
const bySource = SOURCES.map(([source, field]) => {
  const list = counted.filter(r => r.source === source), dates = [...new Set(list.map(r => r.date))].sort();
  return {source, field, records: list.length, distinct_dates: dates.length, earliest: dates[0] ?? null, latest: dates.at(-1) ?? null,
    after_clock: list.filter(r => Date.parse(r.at) > clockMs).length, from_fixture: list.filter(r => r.authored).length};
});
const allDates = [...new Set(counted.map(r => r.date))].sort();
const OFF_SEASON = new Set(['2025-05', '2025-06', '2025-07', '2025-08', '2025-09', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09']);
const monthly = months.map(month => {
  const list = counted.filter(r => r.date.startsWith(month)), row = {month, phase: OFF_SEASON.has(month) ? 'off-season' : 'season'};
  for (const [source] of SOURCES) row[source] = list.filter(r => r.source === source).length;
  return {...row, records: list.length, distinct_dates: new Set(list.map(r => r.date)).size, after_clock: list.filter(r => Date.parse(r.at) > clockMs).length};
});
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
  const off = monthly.filter(m => m.phase === 'off-season'), kinds = SOURCES.map(([s]) => s).filter(s => off.some(m => m[s] > 0));
  const counts = off.map(m => m.records), empty = off.filter(m => !m.records).map(m => m.month);
  return 'The Corvane League plays from late October to mid-April, and the proposal leaves out playoffs, so there is no postseason. From mid-April to mid-October there are no games. '
    + 'The off-season months (May to September) hold ' + (kinds.length ? 'only ' + kinds.join(' and ') : 'no records') + ': ' + Math.min(...counts) + ' to ' + Math.max(...counts)
    + ' records a month' + (empty.length ? ', none in ' + empty.join(', ') : '') + '. They are thin by design.';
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
  const perVenue = [...starts.values()].map(l => ({delays: new Set(l.map(([a, b]) => Math.floor((Date.parse(a) - Date.parse(b)) / 60000))).size, seconds: new Set(l.map(([a]) => a.slice(17, 19))).size}));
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
  seed: {bytes: Buffer.byteLength(seedText), compact_bytes: Buffer.byteLength(JSON.stringify(seed)), sha256,
    matches_dataset_json: recorded?.sha256 === sha256 && recorded?.bytes === Buffer.byteLength(seedText)},
  time_zone: TIME_ZONE, window: WINDOW, dataset_clock: clock,
  method: 'Each record is counted on the calendar date of its own date field in America/Los_Angeles; several records on one date count once in the global figure.',
  totals: {records: counted.length + excluded.length, counted: counted.length, excluded: excluded.length, global_distinct_dates: allDates.length,
    distinct_dates_on_or_before_clock: allDates.filter(d => d <= clockDate).length, months_with_records: monthly.filter(m => m.distinct_dates > 0).length,
    days_without_records: emptyDays, longest_gap: gap},
  provenance: {fully_synthetic: true, copied_from_fixture: counted.filter(r => r.authored).length, generated: counted.filter(r => !r.authored).length, real: 0,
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
  not_counted: ['league, seasons, regions, venues, teams, players, channels and services (catalog records without a date of their own)',
    'fantasy teams, the initial waiver order and matchups (league settings)'],
  excluded: excluded.map(({id, source, field, at, reason}) => ({id, source, field, at, reason})),
};

// Let the process end on its own: process.exit() can cut off piped output on Node 18.
if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(report, null, 2) + '\n');
else markdown();
function markdown() {
  const row = cells => '| ' + cells.join(' | ') + ' |', t = report.totals, g = report.games, n = report.injury_notes, rc = report.record_counts;
  const shown = SOURCES.map(([s]) => s);
  const excludedBySource = [...new Set(report.excluded.map(e => e.source))].map(s => [s, report.excluded.filter(e => e.source === s)]);
  const out = [`# Tallyhorn evaluation dataset coverage (${seed.account_id})`, '',
    `- Scope: ${report.scope}, version ${report.dataset_version}; ${report.seed.bytes.toLocaleString('en-US')} bytes as written (${report.seed.compact_bytes.toLocaleString('en-US')} compact), sha256 \`${sha256}\` (${report.seed.matches_dataset_json ? 'matches' : 'DOES NOT MATCH'} \`dataset.json\`).`,
    `- Window ${WINDOW[0]} to ${WINDOW[1]}; dates counted in ${TIME_ZONE}; dataset clock ${clock}.`,
    `- **Fully synthetic.** ${report.provenance.copied_from_fixture} counted records are copied from the hand-written fixture and ${report.provenance.generated} are generated by \`dev/build-dataset.cjs\`. No real-world records.`,
    `- ${t.records} dated records: ${t.counted} counted, ${t.excluded} outside the window (summarized below).`,
    `- **${t.global_distinct_dates} distinct dates** in ${t.months_with_records} of 24 months; ${t.distinct_dates_on_or_before_clock} on or before the dataset clock. ${t.days_without_records} days have no record; the longest stretch without one is ${gap.days} days (${gap.from} to ${gap.to}).`,
    `- Off-season: ${report.off_season}`,
    `- Games: ${g.played} played (${g.with_box_scores} with box scores), mean team score ${g.mean_team_score}, home teams win ${(g.home_win_share * 100).toFixed(1)}%, ${(g.overtime_share * 100).toFixed(1)}% go to overtime; FG ${(g.fg_pct * 100).toFixed(1)}%, 3P ${(g.three_pct * 100).toFixed(1)}%, FT ${(g.ft_pct * 100).toFixed(1)}%; ${g.postponed_by_clock} games postponed.`,
    `- Injury notes: ${n.notes} notes; the most repeated clause is in ${n.top_clauses[0]?.notes ?? 0} (limit: ${n.clause_limit}, that is ${n.clause_share_limit * 100}% of notes and at least 2). ${n.close_pairs} of ${n.pairs.toLocaleString('en-US')} note pairs (${(n.close_pair_share * 100).toFixed(3)}%) share ${n.jaccard_threshold * 100}% or more of their word 5-grams (limit ${n.pair_share_limit * 100}%).`, '',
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
    `- Names: ${lesson2.names.names} team, venue, channel, service and fantasy team names; the most shared invented stem ("${lesson2.names.most_shared_stem?.stem}") starts words in ${lesson2.names.most_shared_stem?.names ?? 0} names (limit 2); cross-products ${Object.values(lesson2.names.cross_products).reduce((a, b) => a + b, 0)}; ${lesson2.names.managers} managers with ${lesson2.names.distinct_manager_given_names} given names and ${lesson2.names.distinct_manager_surnames} surnames.`,
    `- Notices, as rendered: ${lesson2.notices.notices} notices, ${lesson2.notices.distinct_summaries} distinct summaries; the most repeated summary is in ${lesson2.notices.most_repeated_summary} and the most repeated phrase of its own in ${lesson2.notices.most_repeated_free_phrase} (limit ${lesson2.notices.limit}, that is 2% and at least 2). The template words are fixed product wording: counted with them, the most repeated phrase ("${lesson2.notices.phrase_with_template_words}") is in ${lesson2.notices.most_repeated_phrase_with_template_words} notices.`,
    `- Times per source: tip-offs are scheduled at minutes ${lesson2.times.tip_off_slot_minutes.join(' and ')} past the hour (a league rule); at each of ${lesson2.times.venues} venues the actual starts come at ${lesson2.times.fewest_start_delays_at_a_venue} or more different delays and ${lesson2.times.fewest_start_seconds_at_a_venue} or more different seconds. Waiver runs are at 03:00 league time (a league rule) and are processed ${lesson2.times.waiver_processing_offsets_s.join(', ')} seconds later. ${lesson2.times.trade_offers} trade offers at ${lesson2.times.distinct_offer_times} different times of day.`, '',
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
