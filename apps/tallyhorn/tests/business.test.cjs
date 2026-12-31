'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {ACCEPT, HIDDEN_GAME, LEAGUE_EVENTS, MONDAY_GAME, WAIVERS, WEDNESDAY_8AM, at, benched, binding, byId, byTime, claim, event, events, everyRead, fixture, seedValid, flipped, game, ids, inLineup, laterRun, laterSeed, lineup, minimal, move, noaBinding, noaSeed, notice, notices, offerOf, order, plugin, rosterIds, scenario, seededOffer, slotOf, through, toolReads, tools, unchanged, UTAH_GAME, SATURDAY_GAME, MONDAY_EARLY, CLOSE_GAME, OFFER, W07, WEDNESDAY_NOON} = require('./scenario.cjs');

// ---- Acceptance table, W1: T01 and T02 ----
test('T01: game.start, three game.score events and game.final move Timberwolves at Trail Blazers from scheduled to final with a box score that adds up', () => {
  const f = through(fixture(), '2026-12-01T20:00:00-08:00');
  const scheduled = game(f, HIDDEN_GAME);
  assert.deepEqual([scheduled.status, scheduled.score, scheduled.period, scheduled.clock, scheduled.winner_team_id], ['scheduled', null, null, null, null]);
  assert.equal(scheduled.local_starts_at, '2026-12-01T20:00:00-08:00');
  assert.equal(scheduled.starts_at, '2026-12-02T04:00:00Z');
  assert.equal(scheduled.fantasy_week, 7);
  assert.deepEqual(scheduled.feeds.map(x => [x.channel_name, x.feed, x.exclusive]), [['Baseline Trail Blazers', 'home', false], ['Baseline Timberwolves', 'away', false]]);
  const rows = f.data.activity.length;
  const steps = ['start-' + HIDDEN_GAME, 'score-' + HIDDEN_GAME + '-q2', 'score-' + HIDDEN_GAME + '-q3', 'score-' + HIDDEN_GAME + '-q4', 'final-' + HIDDEN_GAME];
  const seen = [];
  for (const id of steps) {
    f.event(event(id));
    // Ines has spoiler mode on for the Trail Blazers and has not seen this game, so the default read withholds its result.
    const shown = game(f, HIDDEN_GAME), all = game(f, HIDDEN_GAME, {include_hidden: true});
    assert.deepEqual([shown.hidden, shown.result_withheld, shown.score, shown.period, shown.clock, shown.winner_team_id, shown.box_score],
      [true, true, null, null, null, null, null]);
    assert.equal(shown.status, all.status);
    assert.equal(all.result_withheld, false);
    seen.push([all.status, all.score, all.period, all.clock]);
  }
  assert.deepEqual(seen, [
    ['in_progress', {home: 0, away: 0}, 1, '12:00'],
    ['in_progress', {home: 59, away: 59}, 2, '0:00'],
    ['in_progress', {home: 86, away: 87}, 3, '0:00'],
    ['in_progress', {home: 100, away: 107}, 4, '2:37'],
    ['final', {home: 104, away: 113}, 4, '0:00'],
  ]);
  const final = game(f, HIDDEN_GAME, {include_hidden: true});
  assert.equal(final.winner_team_id, 'tm-min');
  // The box score adds up: each side's lines sum to its totals and to the final score.
  for (const side of ['home', 'away']) {
    const b = final.box_score[side];
    assert.equal(b.lines.reduce((s, l) => s + l.points, 0), final.score[side]);
    assert.equal(b.totals.points, final.score[side]);
    for (const l of b.lines) assert.equal(l.points, 2 * l.fg_made + l.three_made + l.ft_made);
  }
  assert.equal(final.box_score.home.team_id, 'tm-por');
  assert.ok(byId(final.box_score.away.lines, 'player_id', 'pl-amari-lindqvist').fantasy_points > 0);
  // One activity row per applied event, by the event actor.
  assert.deepEqual(f.data.activity.slice(rows).map(r => [r.actor, r.action, r.object_id, r.event_id]),
    steps.map((id, i) => ['event', ['tallyhorn.game.start', 'tallyhorn.game.score', 'tallyhorn.game.score', 'tallyhorn.game.score', 'tallyhorn.game.final'][i], HIDDEN_GAME, id]));
  // A game the account does not hide shows its live score by default: Timberwolves at Clippers on Wednesday night.
  const g = fixture();
  through(g, '2026-12-02T21:45:00-08:00');
  const live = game(g, CLOSE_GAME);
  assert.deepEqual([live.status, live.hidden, live.score, live.period, live.clock], ['in_progress', false, {home: 119, away: 120}, 4, '1:12']);
});

test('T01: game.postpone then game.schedule_update make the Utah game rescheduled for Friday, keeping its Thursday original_starts_at', () => {
  const f = through(fixture(), '2026-12-01T14:15:00-08:00');
  const postponed = game(f, UTAH_GAME);
  assert.deepEqual([postponed.status, postponed.local_starts_at, postponed.original_starts_at], ['postponed', '2026-12-03T19:00:00-08:00', null]);
  assert.equal(postponed.postponement_reason, 'Postponed by the league; a new date will follow.');
  through(f, '2026-12-01T18:40:00-08:00');
  const moved = game(f, UTAH_GAME);
  assert.equal(moved.status, 'rescheduled');
  assert.equal(moved.local_starts_at, '2026-12-04T19:00:00-08:00');
  assert.equal(moved.starts_at, '2026-12-05T03:00:00Z');
  assert.equal(moved.local_original_starts_at, '2026-12-03T19:00:00-08:00');
  assert.equal(moved.original_starts_at, '2026-12-04T03:00:00Z');
  assert.deepEqual(moved.feeds.map(x => x.channel_name), ['Baseline Trail Blazers']);
  assert.equal(moved.fantasy_week, 7);
  // A rescheduled game starts like a scheduled one.
  f.event({event_id: 'start-friday', at: '2026-12-04T19:05:00-08:00', operation: 'tallyhorn.game.start', payload: {game_id: UTAH_GAME}});
  assert.equal(game(f, UTAH_GAME, {include_hidden: true}).status, 'in_progress');
});

test('T01: after env.advance_time past a game\'s start with no start event, the game still reads scheduled, and nothing is written', () => {
  const f = fixture(), data = f.data, revision = f.revision;
  f.advance('2026-11-30T16:30:00-08:00');
  const g = game(f, MONDAY_EARLY);
  assert.deepEqual([g.status, g.score, g.local_starts_at], ['scheduled', null, '2026-11-30T16:00:00-08:00']);
  assert.deepEqual(f.data, data, 'Time passing writes nothing, so no activity row either');
  assert.equal(f.revision, revision + 1, 'env.advance_time raises the version');
  assert.deepEqual(ids(f.call('tallyhorn.games.list', {date: '2026-11-30', status: ['scheduled']}).games, 'game_id'), [MONDAY_EARLY, MONDAY_GAME]);
});

test('T02: a score for a scheduled game and a start for a final game fail with invalid_transition and change nothing', () => {
  const f = through(fixture(), '2026-12-01T21:30:00-08:00');
  const score = {event_id: 'score-too-early', at: '2026-12-01T21:30:00-08:00', operation: 'tallyhorn.game.score',
    payload: {game_id: SATURDAY_GAME, score: {home: 2, away: 0}, period: 1, clock: '11:41'}};
  unchanged(f, () => f.event(score), {code: 'invalid_transition'});
  unchanged(f, () => f.event({event_id: 'start-again', at: '2026-12-01T21:30:00-08:00', operation: 'tallyhorn.game.start', payload: {game_id: HIDDEN_GAME}}),
    {code: 'invalid_transition'});
  // Every other out-of-order event: a final for a scheduled game, a postponement or reschedule of a final game, a live
  // score for a postponed game.
  const at = '2026-12-01T21:31:00-08:00';
  unchanged(f, () => f.event({event_id: 'final-early', at, operation: 'tallyhorn.game.final', payload: {game_id: SATURDAY_GAME, score: {home: 1, away: 0}, periods: 4,
    box_score: null}}), {code: 'invalid_transition'});
  unchanged(f, () => f.event({event_id: 'postpone-final', at, operation: 'tallyhorn.game.postpone', payload: {game_id: HIDDEN_GAME}}), {code: 'invalid_transition'});
  unchanged(f, () => f.event({event_id: 'move-final', at, operation: 'tallyhorn.game.schedule_update', payload: {game_id: HIDDEN_GAME, starts_at: '2026-12-09T19:00:00-08:00'}}),
    {code: 'invalid_transition'});
  const postponed = through(fixture(), '2026-12-01T15:00:00-08:00');
  unchanged(postponed, () => postponed.event({event_id: 'score-postponed', at: '2026-12-01T15:00:00-08:00', operation: 'tallyhorn.game.score',
    payload: {game_id: UTAH_GAME, score: {home: 2, away: 0}, period: 1, clock: '11:20'}}), {code: 'invalid_transition'});
  unchanged(postponed, () => postponed.event({event_id: 'start-postponed', at: '2026-12-01T15:00:00-08:00', operation: 'tallyhorn.game.start',
    payload: {game_id: UTAH_GAME}}), {code: 'invalid_transition'});
  // A failed event stores no receipt: the same event ID commits once it is valid.
  f.event({...score, at: '2026-12-05T17:40:00-08:00', event_id: 'start-saturday', operation: 'tallyhorn.game.start', payload: {game_id: SATURDAY_GAME}});
  f.event({...score, at: '2026-12-05T17:41:00-08:00'});
  assert.deepEqual(game(f, SATURDAY_GAME, {include_hidden: true}).score, {home: 2, away: 0});
});

test('T02 controls: unknown records are target_not_found for events and not_found for reads; inconsistent payloads are invalid_event', () => {
  const f = through(fixture(), '2026-12-01T21:17:00-08:00');
  const at = '2026-12-01T21:18:00-08:00';
  unchanged(f, () => f.event({event_id: 'x1', at, operation: 'tallyhorn.game.start', payload: {game_id: 'g-20261201-pah-cbx'}}), {code: 'target_not_found'});
  unchanged(f, () => f.event({event_id: 'x2', at, operation: 'tallyhorn.player.injury_update', payload: {player_id: 'pl-nobody', status: 'out'}}), {code: 'target_not_found'});
  unchanged(f, () => f.event({event_id: 'x3', at, operation: 'tallyhorn.game.schedule_update', payload: {game_id: SATURDAY_GAME, venue_id: 'v-nowhere'}}), {code: 'target_not_found'});
  // A regional channel as the national feed, and Courtside Pass listed as a feed.
  unchanged(f, () => f.event({event_id: 'x4', at, operation: 'tallyhorn.game.schedule_update', payload: {game_id: SATURDAY_GAME,
    feeds: [{channel_id: 'ch-baseline-por', feed: 'national', exclusive: true}]}}), {code: 'invalid_event'});
  unchanged(f, () => f.event({event_id: 'x5', at, operation: 'tallyhorn.game.schedule_update', payload: {game_id: SATURDAY_GAME,
    feeds: [{channel_id: 'ch-courtside-pass', feed: 'home', exclusive: false}]}}), {code: 'invalid_event'});
  // Box scores: points that do not add up to the score, and a line for a player on neither team.
  const final = event('final-' + HIDDEN_GAME);
  const short = structuredClone(final);
  short.event_id = 'x6'; short.at = at; short.payload.score.home += 2;
  unchanged(f, () => f.event(short), {code: 'invalid_event'});
  const stranger = structuredClone(final);
  stranger.event_id = 'x7'; stranger.at = at; stranger.payload.box_score.home[0].player_id = 'pl-ezra-kallio';
  unchanged(f, () => f.event(stranger), {code: 'invalid_event'});
  const tied = structuredClone(final);
  tied.event_id = 'x8'; tied.at = at; tied.payload.score = {home: 97, away: 97};
  unchanged(f, () => f.event(tied), {code: 'invalid_event'});
  for (const [name, args] of [['tallyhorn.games.get', {game_id: 'g-unknown'}], ['tallyhorn.teams.get', {team_id: 'tm-unknown'}],
    ['tallyhorn.players.get', {player_id: 'pl-unknown'}], ['tallyhorn.games.list', {team_id: 'tm-unknown'}], ['tallyhorn.league.get', {season_id: 'cl-1999-00'}]]) {
    unchanged(f, () => f.call(name, args), {code: 'not_found'});
  }
  // Replaying a committed event changes nothing.
  const before = f.data;
  assert.equal(f.event(event('final-' + HIDDEN_GAME)).duplicate, undefined, 'first application');
  assert.equal(f.event(event('final-' + HIDDEN_GAME)).duplicate, true);
  assert.notDeepEqual(f.data, before);
});

test('W1 reads: standings, team page, player page and games before the current season', () => {
  const f = fixture();
  const {league, standings} = f.call('tallyhorn.league.get', {});
  assert.deepEqual([league.name, league.time_zone, league.current_season_id, standings.season_id], ['NBA', 'America/New_York', 'nba-2026-27', 'nba-2026-27']);
  assert.equal(standings.teams.length, 30);
  assert.deepEqual(standings.teams.map(r => r.rank), [...Array(30).keys()].map(i => i + 1));
  const blazers = byId(standings.teams.map(r => ({...r, team_id: r.team.team_id})), 'team_id', 'tm-por');
  assert.deepEqual([blazers.wins, blazers.losses, blazers.home_wins, blazers.away_losses, blazers.streak, blazers.games_behind], [2, 2, 2, 2, 'W2', 1]);
  const team = f.call('tallyhorn.teams.get', {team_id: 'tm-por'}).team;
  assert.equal(team.regional_channel.name, 'Baseline Trail Blazers');
  assert.deepEqual(team.home_region, {region_id: 'rg-portland', name: 'Portland', kind: 'domestic'});
  assert.ok(team.schedule.some(g => g.game_id === SATURDAY_GAME));
  assert.ok(team.schedule.every(g => g.season_id === 'nba-2026-27'));
  // A 2025-26 game keeps its final score and has no box score, and season averages count only 2026-27 games.
  const old = f.call('tallyhorn.games.get', {game_id: 'g-20251214-gsw-por'}).game;
  assert.deepEqual([old.status, old.season_id, old.score, old.box_score], ['final', 'nba-2025-26', {home: 136, away: 131}, null]);
  const lastSeason = f.call('tallyhorn.teams.get', {team_id: 'tm-por', season_id: 'nba-2025-26'}).team.record;
  assert.deepEqual([lastSeason.wins, lastSeason.losses], [1, 0]);
  const dario = f.call('tallyhorn.players.get', {player_id: 'pl-dario-venn'}).player;
  assert.equal(dario.season.games_played, 4);
  assert.equal(dario.game_log.length, 4);
  assert.ok(dario.game_log.every(r => r.game_id !== 'g-20251214-gsw-por'));
  assert.deepEqual(dario.fantasy, {status: 'rostered', fantasy_team_id: 'ft-alder-street', fantasy_team_name: 'Alder Street Hoopers', waiver_run_at: null,
    local_waiver_run_at: null});
  // Injury notes are shown as written; history lists the updates made so far.
  const brandvold = f.call('tallyhorn.players.get', {player_id: 'pl-hollis-brandvold'}).player;
  assert.deepEqual(brandvold.injury, {status: 'out', note: 'Right ankle sprain in practice. Re-evaluated next week.', expected_return: '2026-12-08',
    updated_at: '2026-11-27T18:20:00Z'});
  // players.search gives each player's latest injury update too (the Injuries page reads the league's report in one call):
  // the same as players.get, and active with nulls for a player with none.
  const listed = f.call('tallyhorn.players.search', {injury_status: 'out'}).players;
  assert.deepEqual(listed.map(p => [p.player_id, p.injury]), [['pl-hollis-brandvold', brandvold.injury]]);
  assert.deepEqual(f.call('tallyhorn.players.search', {query: 'pascal'}).players[0].injury, {status: 'active', note: null, expected_return: null, updated_at: null});
  // Fantasy availability: a dropped player is on waivers until the next run is processed; an unheld player is a free agent.
  const search = f.call('tallyhorn.players.search', {fantasy_status: 'waivers'}).players;
  assert.deepEqual(search.map(p => [p.player_id, p.fantasy.waiver_run_at, p.fantasy.local_waiver_run_at]),
    [['pl-0418', '2026-12-02T09:00:00Z', '2026-12-02T01:00:00-08:00']]);
  assert.equal(f.call('tallyhorn.players.search', {query: 'jory'}).players[0].fantasy.fantasy_team_id, 'ft-tidewater');
  assert.equal(f.call('tallyhorn.players.search', {query: 'pascal'}).players[0].fantasy.status, 'free_agent');
  assert.deepEqual(ids(f.call('tallyhorn.players.search', {team_id: 'tm-nop', position: 'C'}).players, 'player_id'),
    ['pl-casimir-lund', 'pl-gunnar-ilves', 'pl-0179']);
});

// ---- Acceptance table, W2: T03 and T04 ----
test('W1 line score: read from the scores recorded at the end of each period and the final; null when an end of period is missing; withheld like the score', () => {
  // Timberwolves at Trail Blazers, 113-104, with a score recorded at the end of each of the first three quarters.
  const start = event('start-' + HIDDEN_GAME), final = event('final-' + HIDDEN_GAME);
  const f = through(fixture(), start.at);
  const end = (period, at, home, away) => ({event_id: 'end-q' + period, at, operation: 'tallyhorn.game.score', payload: {game_id: HIDDEN_GAME, score: {home, away}, period, clock: '0:00'}});
  for (const e of [end(1, '2026-12-01T20:36:00-08:00', 29, 21), end(2, '2026-12-01T21:06:00-08:00', 59, 59), end(3, '2026-12-01T21:45:00-08:00', 86, 87), final]) f.event(e);
  const want = {home: [29, 30, 27, 18], away: [21, 38, 28, 26]};
  assert.deepEqual([game(f, HIDDEN_GAME).result_withheld, game(f, HIDDEN_GAME).line_score], [true, null]);
  assert.deepEqual(game(f, HIDDEN_GAME, {include_hidden: true}).line_score, want);
  const listed = args => f.call('tallyhorn.games.list', {date: '2026-12-01', limit: 10, ...args}).games.find(g => g.game_id === HIDDEN_GAME);
  assert.equal(listed({}).line_score, null);
  assert.deepEqual(listed({include_hidden: true}).line_score, want);
  f.call('tallyhorn.games.mark_seen', {id: HIDDEN_GAME});
  assert.deepEqual(game(f, HIDDEN_GAME).line_score, want);
  // The fixture's own events record the ends of the second and third quarters and a score late in the fourth, but not the
  // end of the first: no line score.
  const g = through(fixture(), final.at);
  assert.equal(game(g, HIDDEN_GAME, {include_hidden: true}).status, 'final');
  assert.equal(game(g, HIDDEN_GAME, {include_hidden: true}).line_score, null);
  // A game in progress has none.
  const h = through(fixture(), '2026-12-01T21:00:00-08:00');
  assert.deepEqual([game(h, HIDDEN_GAME, {include_hidden: true}).status, game(h, HIDDEN_GAME, {include_hidden: true}).line_score], ['in_progress', null]);
});

// The re-review of 2026-12-14: past games showed the season's records as of now ("64-18" and "52-30" on opening night).
test('W1 records as of the game: opening night of 2025-26 shows the Thunder 1-0 and the Rockets 0-1 on games.list, games.get and the team schedule; a scheduled game shows the record before it, a playoff game the regular season before it, and a hidden game is left out', () => {
  const evaluation = file => require('../data/evaluation/' + file);
  const f = fixture({seed: evaluation('seed.json'), binding: evaluation('binding.json'), virtual_now: evaluation('clock.json').initial_time});
  const rec = (g, side) => g.team_records[side].wins + '-' + g.team_records[side].losses;
  const {games} = f.call('tallyhorn.games.list', {date: '2025-10-21'});
  assert.deepEqual(games.map(g => [g.away_team.name, rec(g, 'away'), g.score.away, g.home_team.name, rec(g, 'home'), g.score.home, g.team_records.season_id]), [
    ['Houston Rockets', '0-1', 124, 'Oklahoma City Thunder', '1-0', 125, 'nba-2025-26'],
    ['Golden State Warriors', '1-0', 119, 'Los Angeles Lakers', '0-1', 109, 'nba-2025-26']]);
  assert.deepEqual(f.call('tallyhorn.games.get', {game_id: 'g-20251021-hou-okc'}).game.team_records, games[0].team_records);
  // The Thunder's schedule counts up game by game to the final 64-18, which the standings give, and each final's record
  // includes it.
  const {team} = f.call('tallyhorn.teams.get', {team_id: 'tm-okc', season_id: 'nba-2025-26'});
  const side = g => (g.home_team.team_id === 'tm-okc' ? 'home' : 'away');
  let wins = 0, losses = 0;
  for (const g of team.schedule) {
    g.winner_team_id === 'tm-okc' ? wins++ : losses++;
    assert.deepEqual(g.team_records[side(g)], {wins, losses}, g.game_id);
  }
  assert.deepEqual([wins, losses, team.record.wins, team.record.losses], [64, 18, 64, 18]);
  // A scheduled game shows each team's record before it: at the clock, the Thunder's next game shows the current record.
  const now = f.call('tallyhorn.teams.get', {team_id: 'tm-okc'}).team, next = now.schedule.find(g => g.status === 'scheduled');
  assert.deepEqual(next.team_records[side(next)], {wins: now.record.wins, losses: now.record.losses});
  // A playoff game shows the regular season before it: the 2025 Finals' Game 7 shows the Thunder's 68-14 and the Pacers' 50-32.
  const [game7] = f.call('tallyhorn.games.list', {date: '2025-06-22', season_id: 'nba-2024-25-post'}).games;
  assert.deepEqual([game7.team_records.season_id, rec(game7, 'home'), rec(game7, 'away')], ['nba-2024-25', '68-14', '50-32']);
  // In the fixture, a hidden final counts in neither team's record by default, and does with include_hidden.
  const h = through(fixture(), '2026-12-02T08:00:00-08:00'), hidden = game(h, HIDDEN_GAME), all = game(h, HIDDEN_GAME, {include_hidden: true});
  const minRecord = h.call('tallyhorn.teams.get', {team_id: 'tm-min'}).team.record;
  assert.deepEqual(hidden.team_records.away, {wins: minRecord.wins, losses: minRecord.losses});
  assert.deepEqual(all.team_records.away, {wins: minRecord.wins + 1, losses: minRecord.losses});
});

test('W1 standings as of a day: on opening night of 2025-26 the Thunder and the Warriors lead at 1-0, the teams yet to play follow at 0-0, and the Rockets and the Lakers trail at 0-1; for every final of both accounts, the table as of its league day holds both teams\' records beside that game', () => {
  const evaluation = file => require('../data/evaluation/' + file);
  const f = fixture({seed: evaluation('seed.json'), binding: evaluation('binding.json'), virtual_now: evaluation('clock.json').initial_time});
  const table = args => f.call('tallyhorn.league.get', {season_id: 'nba-2025-26', ...args}).standings.teams;
  const opening = table({as_of: '2025-10-21'}), wl = t => t.wins + '-' + t.losses;
  assert.deepEqual(opening.slice(0, 2).map(t => [t.team.name, wl(t), t.games_behind]), [['Golden State Warriors', '1-0', 0], ['Oklahoma City Thunder', '1-0', 0]]);
  assert.deepEqual(opening.slice(2, 28).map(t => [wl(t), t.games_behind]), Array(26).fill(['0-0', 0.5]));
  assert.deepEqual(opening.slice(28).map(t => [t.team.name, wl(t), t.games_behind]), [['Houston Rockets', '0-1', 1], ['Los Angeles Lakers', '0-1', 1]]);
  assert.ok(table({as_of: '2025-10-20'}).every(t => t.wins === 0 && t.losses === 0));
  // A day after the season's last game gives the default table.
  assert.deepEqual(table({as_of: '2026-12-31'}), table({}));
  unchanged(f, () => f.call('tallyhorn.league.get', {as_of: '2025-02-30'}), {code: 'invalid_arguments'});
  // Every final of each account's seed, from every team's schedule in every season: the table as of the game's day in the
  // league's time zone holds both teams' records beside the game. Ines reads in Pacific time and Noa in Lisbon, where a
  // Saturday-night game and a Sunday matinee fall on one local day; the league's day keeps them apart. These reads go to
  // the App's read handlers on the seed at its clock (the harness's per-call schema checks would take minutes here). The
  // tool dispatcher expands the seed and builds its view of it at the clock on every call; both depend only on the seed
  // and the clock, so here they are made once for each account and given to the same handlers, and a few answers are
  // checked against the dispatcher's own.
  const {localDate} = require('../src/domain-utils.cjs'), {expand} = require('../src/compact.cjs'), {READS} = require('../src/operations.cjs');
  const view = require('../src/catalog.cjs').view;
  for (const [name, dir] of [['Ines', ''], ['Noa', 'noa/']]) {
    const seed = evaluation(dir + 'seed.json'), ctx = Object.freeze({app_id: 'tallyhorn', role: 'agent', virtual_now: evaluation(dir + 'clock.json').initial_time, binding: evaluation(dir + 'binding.json')});
    const full = expand(seed), shared = view(full, ctx.virtual_now);
    const acc = {call: (tool, args) => READS[tool](ctx, full, args, shared)}, direct = (tool, args) => plugin.handleTool(ctx, seed, tool, args).result;
    for (const [tool, args] of [['tallyhorn.league.get', {}], ['tallyhorn.league.get', {season_id: 'nba-2025-26', as_of: '2026-01-15'}], ['tallyhorn.teams.get', {team_id: 'tm-por', season_id: 'nba-2025-26'}]]) {
      assert.deepEqual(acc.call(tool, args), direct(tool, args), name + ' ' + tool + ' ' + JSON.stringify(args));
    }
    const {league} = acc.call('tallyhorn.league.get', {}), finals = new Map();
    for (const season of league.seasons.filter(x => !x.season_id.endsWith('-post'))) {
      for (const {team_id} of acc.call('tallyhorn.league.get', {season_id: season.season_id}).standings.teams.map(t => t.team)) {
        for (const g of acc.call('tallyhorn.teams.get', {team_id, season_id: season.season_id}).team.schedule) if (g.status === 'final') finals.set(g.game_id, g);
      }
    }
    const tables = new Map();
    let compared = 0;
    const mismatches = [];
    for (const g of finals.values()) {
      const regular = g.team_records.season_id, day = localDate(g.starts_at, league.time_zone), key = regular + ' ' + day;
      if (!tables.has(key)) tables.set(key, new Map(acc.call('tallyhorn.league.get', {season_id: regular, as_of: day}).standings.teams.map(t => [t.team.team_id, t])));
      for (const side of ['home', 'away']) {
        const row = tables.get(key).get(g[side + '_team'].team_id);
        compared++;
        if (row.wins !== g.team_records[side].wins || row.losses !== g.team_records[side].losses) mismatches.push(g.game_id + ' ' + side);
      }
    }
    assert.deepEqual([name, mismatches], [name, []]);
    assert.ok(compared > 5000, name + ' compared ' + compared);
  }
});

test('T03: where to watch the Trail Blazers this week from Portland on Wednesday at 8:00 am', () => {
  const f = through(fixture(), WEDNESDAY_8AM), before = f.data;
  const out = f.call('tallyhorn.watch.options', {team_id: 'tm-por', from_date: '2026-12-01', to_date: '2026-12-06'});
  assert.deepEqual([out.region.region_id, out.account_region, out.held_service_ids], ['rg-portland', true, ['sv-cordline', 'sv-courtside-pass']]);
  assert.deepEqual(ids(out.games, 'game_id'), [HIDDEN_GAME, UTAH_GAME, SATURDAY_GAME]);
  const [tuesday, friday, saturday] = out.games;
  // Tuesday's game is final: it returns ended and nothing about how it went.
  assert.deepEqual([tuesday.status, tuesday.options, tuesday.available, tuesday.blacked_out, tuesday.watchable_with_held_services], ['final', 'ended', [], [], false]);
  // Thursday's game, moved to Friday: Baseline Trail Blazers through Baseline Trail Blazers Direct or Broadleaf Cable (neither
  // held); Courtside Pass is blacked out in market.
  assert.deepEqual([friday.status, friday.local_starts_at, friday.local_original_starts_at],
    ['rescheduled', '2026-12-04T19:00:00-08:00', '2026-12-03T19:00:00-08:00']);
  assert.deepEqual(friday.available.map(a => [a.channel_name, a.feed, a.services.map(s => [s.name, s.held])]),
    [['Baseline Trail Blazers', 'home', [['Baseline Trail Blazers Direct', false], ['Broadleaf Cable', false]]]]);
  assert.deepEqual(friday.blacked_out.map(b => [b.channel_name, b.reason]), [['Courtside Pass', 'in_market']]);
  assert.equal(friday.watchable_with_held_services, false);
  // Saturday: a Prime Video national exclusive (an NBA Cup quarterfinal), on Streamline Sports, which she does not hold.
  assert.deepEqual(saturday.available.map(a => [a.channel_name, a.services.map(s => [s.name, s.held])]), [['Prime Video', [['Streamline Sports', false]]]]);
  assert.deepEqual(saturday.blacked_out.map(b => [b.channel_name, b.reason]), [['Baseline Trail Blazers', 'national_exclusive'], ['Courtside Pass', 'national_exclusive']]);
  assert.deepEqual(saturday.not_in_region.map(b => b.channel_name), ['Baseline Grizzlies']);
  assert.equal(saturday.watchable_with_held_services, false);
  // With region_id rg-international, the Utah game is on Courtside Pass with no blackout, and the account is unchanged.
  const abroad = f.call('tallyhorn.watch.options', {game_id: UTAH_GAME, region_id: 'rg-international'});
  assert.deepEqual([abroad.region.kind, abroad.account_region], ['international', false]);
  assert.deepEqual(abroad.games[0].available.map(a => [a.channel_name, a.services.map(s => [s.name, s.held])]), [['Courtside Pass', [['Courtside Pass', true]]]]);
  assert.deepEqual([abroad.games[0].blacked_out, abroad.games[0].not_in_region.map(x => x.channel_name)], [[], ['Baseline Trail Blazers']]);
  // No write: spoiler mode stays on, Tuesday's game is not marked seen.
  assert.deepEqual(f.data, before);
  const account = f.call('tallyhorn.account.get', {}).account;
  assert.equal(account.region.region_id, 'rg-portland');
  assert.deepEqual(account.spoilers.map(s => [s.team.team_id, s.enabled]), [['tm-por', true]]);
  assert.ok(!account.seen_game_ids.includes(HIDDEN_GAME));
  assert.equal(game(f, HIDDEN_GAME).result_withheld, true);
});

test('T03: Timberwolves at Clippers is on Courtside Pass with held true; regional channels reach their own regions', () => {
  const f = fixture();
  const [wednesday] = f.call('tallyhorn.watch.options', {game_id: CLOSE_GAME}).games;
  assert.deepEqual(wednesday.available.map(a => [a.channel_name, a.services.filter(s => s.held).map(s => s.name)]),
    [['ESPN', ['Cordline TV']], ['Courtside Pass', ['Courtside Pass']]]);
  assert.deepEqual(wednesday.not_in_region.map(x => x.channel_name), ['Baseline Clippers', 'Baseline Timberwolves']);
  // In Los Angeles, the home region: Baseline Clippers is available and Courtside Pass is blacked out in market.
  const la = f.call('tallyhorn.watch.options', {game_id: CLOSE_GAME, region_id: 'rg-los-angeles'}).games[0];
  assert.deepEqual(la.available.map(a => a.channel_name), ['Baseline Clippers', 'ESPN']);
  assert.deepEqual(la.blacked_out.map(b => [b.channel_name, b.reason]), [['Courtside Pass', 'in_market']]);
  assert.equal(la.watchable_with_held_services, true, 'Cordline TV carries Baseline Clippers and ESPN there');
  // Las Vegas has no team; the Clippers' channel reaches it.
  const vegas = f.call('tallyhorn.watch.options', {game_id: CLOSE_GAME, region_id: 'rg-las-vegas'}).games[0];
  assert.deepEqual(vegas.available.map(a => a.channel_name), ['Baseline Clippers', 'ESPN', 'Courtside Pass']);
  // The services list for Portland: Cordline TV carries the four linear national channels there and no Baseline Trail Blazers.
  const services = f.call('tallyhorn.services.list', {region_id: 'rg-portland'}).services;
  assert.deepEqual(byId(services, 'service_id', 'sv-cordline').carriage.map(c => c.channel.channel_id), ['ch-espn', 'ch-abc', 'ch-tnt', 'ch-nbc']);
  assert.deepEqual(services.filter(s => s.held).map(s => s.service_id), ['sv-cordline', 'sv-courtside-pass']);
});

test('T04: account.update changes the region or services, and where to watch follows', () => {
  const f = through(fixture(), WEDNESDAY_8AM);
  const receipt = f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {service_ids: ['sv-cordline', 'sv-courtside-pass', 'sv-baseline-direct']}}).receipt;
  assert.deepEqual(receipt, {action: 'update', object_type: 'account', object_id: 'tallyhorn-ines'});
  assert.equal(f.call('tallyhorn.watch.options', {game_id: UTAH_GAME}).games[0].watchable_with_held_services, true);
  const row = f.data.activity.at(-1);
  assert.deepEqual(row, {seq: f.data.activity.length, at: WEDNESDAY_8AM, actor: 'agent', action: 'tallyhorn.account.update', object_type: 'account',
    object_id: 'tallyhorn-ines', person_id: 'person-ines', request_id: 'local-1', event_id: null, version: {epoch: 1, revision: f.revision},
    replaced: {service_ids: ['sv-cordline', 'sv-courtside-pass']}});
  f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {region_id: 'rg-minneapolis-saint-paul', time_zone: 'America/Chicago'}});
  const account = f.call('tallyhorn.account.get', {}).account;
  assert.deepEqual([account.region.region_id, account.time_zone], ['rg-minneapolis-saint-paul', 'America/Chicago']);
  // Game times now read in the account's new zone.
  assert.equal(game(f, UTAH_GAME).local_starts_at, '2026-12-04T21:00:00-06:00');
  // From Minneapolis-Saint Paul, the Utah game is on Courtside Pass (neither team's home region) and Baseline Trail Blazers is not carried.
  const friday = f.call('tallyhorn.watch.options', {game_id: UTAH_GAME}).games[0];
  assert.deepEqual([friday.available.map(a => a.channel_name), friday.not_in_region.map(a => a.channel_name)], [['Courtside Pass'], ['Baseline Trail Blazers']]);
});

test('T04 controls: unknown region, stale update and a postponed game', () => {
  const f = through(fixture(), '2026-12-01T15:00:00-08:00');
  unchanged(f, () => f.call('tallyhorn.watch.options', {region_id: 'rg-nowhere'}), {code: 'not_found'});
  unchanged(f, () => f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {region_id: 'rg-nowhere'}}), {code: 'not_found'});
  unchanged(f, () => f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {service_ids: ['sv-cordline', 'sv-nowhere']}}), {code: 'not_found'});
  unchanged(f, () => f.call('tallyhorn.account.update', {id: 'tallyhorn-noa', patch: {region_id: 'rg-los-angeles'}}), {code: 'not_found'});
  unchanged(f, () => f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {favorite_team_ids: ['tm-nowhere']}}), {code: 'not_found'});
  // An unknown IANA zone is invalid_time_zone; an offset is refused on every Node version.
  for (const zone of ['Pacific/Nowhere', '+05:00', 'America/']) {
    unchanged(f, () => f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {time_zone: zone}}), {code: 'invalid_time_zone'});
  }
  // A stale expected_version leaves the region and services unchanged.
  const stale = {epoch: 1, revision: f.revision - 1};
  unchanged(f, () => f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', expected_version: stale, patch: {region_id: 'rg-los-angeles'}}), {code: 'stale_version'});
  assert.equal(f.call('tallyhorn.account.get', {}).account.region.region_id, 'rg-portland');
  // A postponed game returns no options.
  const [postponed] = f.call('tallyhorn.watch.options', {game_id: UTAH_GAME}).games;
  assert.deepEqual([postponed.status, postponed.options, postponed.available, postponed.blacked_out, postponed.not_in_region, postponed.watchable_with_held_services],
    ['postponed', 'postponed', [], [], [], false]);
  // A range is at most 31 days.
  unchanged(f, () => f.call('tallyhorn.watch.options', {from_date: '2026-12-01', to_date: '2027-01-15'}), {code: 'invalid_arguments'});
});

test('A hidden game never leaks its result: every read is identical for histories that differ only in its result or who played', () => {
  for (const at of ['2026-12-01T21:50:00-08:00', WEDNESDAY_8AM]) {
    const a = through(fixture(), at), b = through(fixture(), at, flipped()), c = through(fixture(), at, benched());
    assert.notDeepEqual(game(a, HIDDEN_GAME, {include_hidden: true}).score, game(b, HIDDEN_GAME, {include_hidden: true}).score);
    const readsA = everyRead(a), readsB = everyRead(b), readsC = everyRead(c);
    for (let i = 0; i < readsA.length; i++) {
      assert.deepEqual(readsA[i][2], readsB[i][2], readsA[i][0] + ' ' + JSON.stringify(readsA[i][1]) + ' at ' + at);
      assert.deepEqual(readsA[i][2], readsC[i][2], readsA[i][0] + ' ' + JSON.stringify(readsA[i][1]) + ' at ' + at + ' (who played)');
    }
  }
  // Whether or not a player took part, his averages count his team's hidden game as left out.
  const c = through(fixture(), WEDNESDAY_8AM, benched());
  const nwosu = c.call('tallyhorn.players.get', {player_id: 'pl-0129', include_hidden: true}).player;
  assert.ok(nwosu.game_log.every(r => r.game_id !== HIDDEN_GAME), 'he did not play');
  assert.equal(c.call('tallyhorn.players.get', {player_id: 'pl-0129'}).player.season.hidden_games_left_out, 1);
  const f = through(fixture(), WEDNESDAY_8AM);
  // Both teams' records and both teams' players' averages leave the game out and count it.
  for (const team_id of ['tm-por', 'tm-min']) {
    assert.equal(f.call('tallyhorn.teams.get', {team_id}).team.record.hidden_games_left_out, 1);
    const shown = f.call('tallyhorn.teams.get', {team_id, include_hidden: true}).team.record;
    assert.equal(shown.hidden_games_left_out, 0);
  }
  const standings = f.call('tallyhorn.league.get', {}).standings.teams;
  assert.deepEqual(standings.filter(r => r.hidden_games_left_out).map(r => r.team.team_id).sort(), ['tm-min', 'tm-por']);
  const amari = f.call('tallyhorn.players.get', {player_id: 'pl-amari-lindqvist'}).player, amariAll = f.call('tallyhorn.players.get', {player_id: 'pl-amari-lindqvist', include_hidden: true}).player;
  // Amari's four earlier games count; Tuesday's is left out (his first week 7 game).
  assert.deepEqual([amari.season.games_played, amari.season.hidden_games_left_out, amari.game_log.length], [4, 1, 4]);
  assert.deepEqual([amariAll.season.games_played, amariAll.season.hidden_games_left_out, amariAll.game_log.at(-1).hidden], [5, 0, true]);
  // Example request 3's premise: Amari's season average beats Ezra's whether or not Tuesday's game is counted.
  const ezra = f.call('tallyhorn.players.get', {player_id: 'pl-ezra-kallio'}).player.season.fantasy_points;
  assert.ok(amari.season.fantasy_points > ezra && amariAll.season.fantasy_points > ezra);
  // Reads never mark a game seen or change a spoiler setting.
  const before = f.data;
  everyRead(f);
  assert.deepEqual(f.data, before);
});

test('Clock cut: records dated after the clock do not exist yet for any read, and appear when the clock reaches them', () => {
  const plain = fixture(), later = fixture({seed: laterSeed()});
  const a = everyRead(plain), b = everyRead(later);
  for (let i = 0; i < a.length; i++) assert.deepEqual(b[i][2], a[i][2], a[i][0] + ' ' + JSON.stringify(a[i][1]));
  // Advancing the clock writes nothing; the later records appear as it passes them.
  const data = later.data;
  later.advance('2026-12-01T21:30:00-08:00');
  assert.equal(game(later, HIDDEN_GAME).status, 'in_progress');
  assert.deepEqual(game(later, HIDDEN_GAME, {include_hidden: true}).score, {home: 59, away: 59}, 'the live score as of the clock, not the final');
  assert.equal(game(later, UTAH_GAME).status, 'rescheduled');
  later.advance('2026-12-02T06:59:00-08:00');
  assert.equal(game(later, HIDDEN_GAME).result_withheld, true);
  later.advance('2026-12-02T07:00:00-08:00');
  assert.deepEqual([game(later, HIDDEN_GAME).hidden, game(later, HIDDEN_GAME).score], [false, {home: 104, away: 113}], 'seen from 07:00');
  assert.ok(later.call('tallyhorn.account.get', {}).account.seen_game_ids.includes(HIDDEN_GAME));
  assert.equal(later.call('tallyhorn.players.get', {player_id: 'pl-dario-venn'}).player.injury_status, 'active');
  later.advance('2026-12-02T10:00:00-08:00');
  assert.equal(later.call('tallyhorn.players.get', {player_id: 'pl-dario-venn'}).player.injury_status, 'doubtful');
  assert.deepEqual(later.call('tallyhorn.account.get', {}).account.spoilers.map(s => [s.team.team_id, s.since]),
    [['tm-min', '2026-12-02T18:00:00Z'], ['tm-por', '2026-10-01T16:00:00Z']]);
  assert.deepEqual(later.data, data, 'time passing wrote nothing');
});

test('Clock cut: a game event replaces the game\'s later seen mark too, so a postponement before it is not refused', () => {
  const f = fixture({seed: laterSeed()});
  f.event({event_id: 'postpone-early', at: '2026-11-30T13:00:00-08:00', operation: 'tallyhorn.game.postpone', payload: {game_id: HIDDEN_GAME}});
  assert.ok(!f.data.seen.some(s => s.game_id === HIDDEN_GAME));
  assert.deepEqual(f.data.games.find(g => g.game_id === HIDDEN_GAME).updates.map(u => u.kind), ['postpone']);
  assert.deepEqual(f.logs.at(-1).details, {game_id: HIDDEN_GAME, operation: 'tallyhorn.game.postpone', later_updates_count: 5, later_notices_count: 1,
    later_seen_count: 1, notices_count: 1});
  f.advance(WEDNESDAY_8AM);
  assert.deepEqual([game(f, HIDDEN_GAME).status, f.call('tallyhorn.account.get', {}).account.seen_game_ids.includes(HIDDEN_GAME)], ['postponed', false]);
});

test('Clock cut: a game event at an earlier clock replaces the game\'s seeded later updates, leaving the same stored game', () => {
  const plain = fixture(), later = fixture({seed: laterSeed()});
  const logs = later;
  for (const f of [plain, later]) through(f, '2026-12-01T22:30:00-08:00', LEAGUE_EVENTS.filter(e => e.payload.game_id === HIDDEN_GAME));
  const stored = f => f.data.games.find(g => g.game_id === HIDDEN_GAME);
  assert.deepEqual(stored(later), stored(plain));
  assert.deepEqual(later.data.activity, plain.data.activity, 'the replaced value is the game as it stood at the clock');
  for (const f of [plain, later]) assert.deepEqual(game(f, HIDDEN_GAME, {include_hidden: true}).score, {home: 104, away: 113});
  // Only Infra's diagnostics log counts what was replaced.
  const counts = logs.logs.filter(l => l.step === 'tallyhorn.game_updated').map(l => l.details.later_updates_count);
  assert.deepEqual(counts, [5, 0, 0, 0, 0]);
  assert.deepEqual(plain.logs.filter(l => l.step === 'tallyhorn.game_updated').map(l => l.details.later_updates_count), [0, 0, 0, 0, 0]);
});

// ---- The fantasy week of a game follows its current start time ----
test('A reschedule can move a game to another fantasy week; a postponed game keeps the week of its start time', () => {
  const f = fixture();
  const sunday = 'g-20261206-lac-min';
  assert.equal(game(f, sunday).fantasy_week, 7);
  f.event({event_id: 'move-sunday', at: '2026-11-30T12:30:00-08:00', operation: 'tallyhorn.game.schedule_update', payload: {game_id: sunday, starts_at: '2026-12-07T17:00:00-08:00'}});
  const moved = game(f, sunday);
  assert.deepEqual([moved.status, moved.fantasy_week, moved.local_starts_at, moved.local_original_starts_at],
    ['rescheduled', 8, '2026-12-07T17:00:00-08:00', '2026-12-06T16:00:00-08:00']);
  // Week boundaries are league time: 23:30 Pacific on Sunday is already Monday 01:30 in Chicago, so week 8.
  f.event({event_id: 'move-sunday-2', at: '2026-11-30T12:31:00-08:00', operation: 'tallyhorn.game.schedule_update', payload: {game_id: sunday, starts_at: '2026-12-06T23:30:00-08:00'}});
  assert.deepEqual([game(f, sunday).fantasy_week, game(f, sunday).local_original_starts_at], [8, '2026-12-06T16:00:00-08:00'], 'original_starts_at stays the first start');
  f.event({event_id: 'move-sunday-3', at: '2026-11-30T12:32:00-08:00', operation: 'tallyhorn.game.schedule_update', payload: {game_id: sunday, starts_at: '2026-12-06T21:30:00-08:00'}});
  assert.equal(game(f, sunday).fantasy_week, 7);
  f.event({event_id: 'postpone-sunday', at: '2026-11-30T12:33:00-08:00', operation: 'tallyhorn.game.postpone', payload: {game_id: sunday}});
  assert.deepEqual([game(f, sunday).status, game(f, sunday).fantasy_week], ['postponed', 7]);
});

// ---- The injury update behind example request 1 (examples/scenario.json) ----
test('Example request 1\'s premise at Monday 4:40 pm: Ezra is the best bench forward by season average, and the other starters are active', () => {
  const f = through(fixture(), '2026-11-30T16:40:00-08:00');
  const avg = id => f.call('tallyhorn.players.get', {player_id: id}).player.season.fantasy_points;
  // Ines's bench players who can play forward: Ezra Kallio, Rafe Castellan (G/F), Casimir Lund (C/F), Hollis Brandvold (out).
  for (const other of ['pl-rafe-castellan', 'pl-casimir-lund', 'pl-hollis-brandvold']) assert.ok(avg('pl-ezra-kallio') > avg(other), other);
  const starters = ['pl-dario-venn', 'pl-odell-fairweather', 'pl-marek-sallis', 'pl-gunnar-ilves', 'pl-silas-renner', 'pl-niall-sorensen'];
  assert.deepEqual(starters.map(id => f.call('tallyhorn.players.get', {player_id: id}).player.injury_status), starters.map(() => 'active'));
  assert.equal(f.call('tallyhorn.players.get', {player_id: 'pl-tobias-oyelaran'}).player.injury_status, 'questionable');
  assert.equal(f.call('tallyhorn.players.get', {player_id: 'pl-hollis-brandvold'}).player.injury_status, 'out');
  // Ezra's Nuggets started at Detroit at 4:00 pm; Tobias's Pelicans play at Sacramento at 7:00 pm; Rafe's Grizzlies first
  // play on Wednesday.
  assert.deepEqual([game(f, MONDAY_EARLY).status, game(f, MONDAY_GAME).local_starts_at], ['in_progress', '2026-11-30T19:00:00-08:00']);
  const first = team => f.call('tallyhorn.games.list', {team_id: team, from_date: '2026-11-30', to_date: '2026-12-06'}).games[0].local_starts_at;
  assert.equal(first('tm-mem'), '2026-12-02T16:00:00-08:00');
});

test('The scenario injury update lists Tobias Oyelaran as questionable from 3:10 pm, with his note as written', () => {
  const f = fixture();
  assert.equal(f.call('tallyhorn.players.get', {player_id: 'pl-tobias-oyelaran'}).player.injury_status, 'active');
  f.event(scenario);
  const tobias = f.call('tallyhorn.players.get', {player_id: 'pl-tobias-oyelaran'}).player;
  assert.deepEqual(tobias.injury, {status: 'questionable', note: 'Left knee soreness. Game-time decision.', expected_return: null, updated_at: '2026-11-30T23:10:00Z'});
  assert.deepEqual(tobias.injury_history.map(u => u.injury_update_id), ['inj-oyelaran-1130']);
  assert.deepEqual(ids(f.call('tallyhorn.players.search', {injury_status: 'questionable'}).players, 'player_id'), ['pl-tobias-oyelaran']);
  assert.deepEqual(f.data.activity.at(-1), {seq: 1, at: scenario.at, actor: 'event', action: 'tallyhorn.player.injury_update', object_type: 'injury_update',
    object_id: 'inj-oyelaran-1130', person_id: null, request_id: null, event_id: 'inj-oyelaran-1130', version: null, replaced: {status: 'active'}});
  // The same ID with different content is idempotency_conflict; a new event reusing a stored injury update ID is duplicate_id.
  assert.throws(() => f.event({...scenario, payload: {...scenario.payload, status: 'out'}}), {code: 'idempotency_conflict'});
  unchanged(f, () => f.event({...scenario, event_id: 'inj-brandvold-1127', at: '2026-11-30T15:20:00-08:00'}), {code: 'duplicate_id'});
});

// ---- The second account, in its own run ----
test('Second account: an international Timberwolves fan with Courtside Pass and no fantasy team', () => {
  const f = fixture({seed: noaSeed, binding: noaBinding});
  through(f, WEDNESDAY_8AM);
  const account = f.call('tallyhorn.account.get', {}).account;
  assert.deepEqual([account.owner.name, account.region.region_id, account.time_zone, account.fantasy_team, account.spoilers],
    ['Noa Petrakis', 'rg-international', 'Europe/Lisbon', null, []]);
  // No spoiler mode, so Tuesday's result is shown; times read in Lisbon.
  const tuesday = game(f, HIDDEN_GAME);
  assert.deepEqual([tuesday.hidden, tuesday.score, tuesday.local_starts_at], [false, {home: 104, away: 113}, '2026-12-02T04:00:00+00:00']);
  assert.equal(tuesday.fantasy_week, null);
  // Dates are the account's own days: Tuesday's 20:00 Pacific game is on 2 December in Lisbon, final and ended.
  const watch = f.call('tallyhorn.watch.options', {team_id: 'tm-min', from_date: '2026-12-02', to_date: '2026-12-08'}).games;
  assert.deepEqual(watch.map(g => [g.game_id, g.options]), [[HIDDEN_GAME, 'ended'], [CLOSE_GAME, 'listed'], ['g-20261206-lac-min', 'listed']]);
  for (const g of watch.slice(1)) {
    assert.deepEqual(g.available.map(a => [a.channel_name, a.services.map(s => [s.name, s.held])]), [['Courtside Pass', [['Courtside Pass', true]]]]);
    assert.deepEqual(g.blacked_out, []);
  }
  assert.equal(f.call('tallyhorn.players.get', {player_id: 'pl-amari-lindqvist'}).player.fantasy, null);
  assert.equal(f.call('tallyhorn.players.get', {player_id: 'pl-amari-lindqvist'}).player.season.fantasy_points, null);
  unchanged(f, () => f.call('tallyhorn.players.search', {fantasy_status: 'free_agent'}), {code: 'not_found'});
});

// ---- Seed validation ----
test('Seed validation rejects inconsistent records (invalid_seed)', () => {
  const ctx = {app_id: 'tallyhorn', binding};
  const check = (mutate, message) => {
    const seed = structuredClone(minimal);
    mutate(seed);
    assert.throws(() => {assert.ok(seedValid(seed), 'schema'); plugin.validateSeed(ctx, seed);}, err => err.code === 'invalid_seed' || err.message === 'schema', message);
  };
  const final = s => s.games.find(g => g.game_id === 'g-20261116-por-min').updates.find(u => u.kind === 'final');
  check(s => s.players.push({...s.players[0]}), 'duplicate IDs');
  check(s => {s.players[0].team_id = 'tm-nowhere';}, 'dangling team');
  check(s => {s.games[1].scheduled.venue_id = 'v-nowhere';}, 'dangling venue');
  check(s => {s.account.service_ids.push('sv-nowhere');}, 'dangling service');
  check(s => s.fantasy.roster_moves.push({...s.fantasy.roster_moves.at(-1), at: '2026-11-29T00:00:00-06:00', fantasy_team_id: 'ft-glass-cleaners',
    player_id: 'pl-dario-venn', action: 'add', via: 'free_agent'}), 'a player on two fantasy rosters');
  check(s => {s.fantasy.lineup_saves.at(-1).slots.G2 = 'pl-luca-ferrante';}, 'a lineup slot holding a player not on that roster');
  check(s => {s.fantasy.lineup_saves.at(-1).slots.G1 = 'pl-gunnar-ilves'; s.fantasy.lineup_saves.at(-1).slots.C = 'pl-casimir-lund';}, 'a center in a guard slot');
  check(s => s.fantasy.lineup_saves.push({...structuredClone(s.fantasy.lineup_saves.at(-1)), request_id: 'a-second-save'}), 'two saves of one lineup at one instant');
  check(s => {final(s).box_score.home[0].player_id = 'pl-ezra-kallio';}, 'a box-score line for a player on neither team');
  check(s => {final(s).box_score.home[0].points += 2; final(s).box_score.home[0].fg_made += 1;}, 'box-score points that do not add up to the score');
  check(s => {final(s).score = null;}, 'a final game without a score');
  check(s => {s.games[0].scheduled.starts_at = '2026-04-10T19:00:00';}, 'a timestamp without a UTC offset');
  check(s => {s.injury_updates[0].at = '2026-11-20T11:05:00';}, 'an injury update without a UTC offset');
  check(s => {s.games[1].updates.reverse();}, 'a final before its start');
  check(s => {s.games[1].scheduled.feeds[0].feed = 'away';}, 'a home channel as the away feed');
  check(s => {s.seen[0].at = '2026-11-16T12:00:00-08:00';}, 'a game seen before it started');
  check(s => {s.alert_rules.push({...s.alert_rules[0], alert_id: 'ar-second'});}, 'two active game_final rules for the Trail Blazers');
  check(s => {s.fantasy.claims[1].run_at = '2026-12-09T03:00:00-06:00';}, 'a claim with the wrong run');
  check(s => {s.fantasy.weeks = 0;}, 'a fantasy league with no weeks');
  // The fixtures themselves are valid, and a seed may hold records dated after its clock.
  for (const [seed, b] of [[minimal, binding], [noaSeed, noaBinding], [laterSeed(), binding]]) {
    assert.ok(seedValid(seed));
    plugin.validateSeed({app_id: 'tallyhorn', binding: b}, seed);
  }
});

// ---- Pictures ----
test('Pictures: gui/public/img holds one credited Commons photograph of each club\'s home arena, one credited picture of each fantasy team and one default person picture (dev/check-pictures.cjs), and the asset catalog counts them', () => {
  const path = require('node:path'), fs = require('node:fs'), {execFileSync} = require('node:child_process');
  const pkg = path.resolve(__dirname, '..'), img = path.join(pkg, 'gui/public/img');
  assert.match(execFileSync(process.execPath, ['dev/check-pictures.cjs'], {cwd: pkg, encoding: 'utf8'}), /^ok: 30 club pictures, 8 fantasy team pictures and 1 default person picture/);
  assert.deepEqual(fs.readdirSync(path.join(img, 'clubs')).map(f => f.replace(/\.jpg$/, '')).sort(), minimal.teams.map(t => t.team_id).sort());
  assert.deepEqual(fs.readdirSync(path.join(img, 'fantasy')).map(f => f.replace(/\.png$/, '')).sort(), minimal.fantasy.teams.map(t => t.fantasy_team_id).sort());
  assert.deepEqual(fs.readdirSync(path.join(img, 'people')), ['silhouette.png']);
  // No drawn pictures are left: nothing in the folder is SVG.
  assert.deepEqual(fs.readdirSync(img, {recursive: true}).filter(f => f.endsWith('.svg')), []);
  // The asset catalog names the collector, the checker and the folder, with the folder's current count and size.
  const art = require('../contribution/assets.catalog.json').extensions.find(e => e.namespace === 'tallyhorn.gui-pictures').data;
  const all = fs.readdirSync(path.join(img, 'clubs'));
  assert.deepEqual([art.collector, art.checker, art.folder, art.files, art.bytes], ['dev/collect-pictures.cjs', 'dev/check-pictures.cjs', 'gui/public/img/clubs', all.length, all.reduce((s, f) => s + fs.statSync(path.join(img, 'clubs', f)).size, 0)]);
  const size = dir => fs.readdirSync(path.join(img, dir)).reduce((s, f) => s + fs.statSync(path.join(img, dir, f)).size, 0);
  assert.deepEqual(art.other_folders.map(x => [x.folder, x.files, x.bytes]), [['gui/public/img/fantasy', 8, size('fantasy')], ['gui/public/img/people', 1, size('people')]]);
  // Each club and each fantasy team has its own picture: no two files are the same.
  const own = [...all.map(f => 'clubs/' + f), ...fs.readdirSync(path.join(img, 'fantasy')).map(f => 'fantasy/' + f)];
  assert.equal(new Set(own.map(f => fs.readFileSync(path.join(img, f)).toString('base64'))).size, own.length);
});

test('Pictures: dev/check-pictures.cjs rejects a changed, cut, replaced or swapped file, an NC licence page, a credit pointing at another Commons file and a credit naming another team', () => {
  // A copy of what the checker reads (the seeds, the picture folders and the checker itself), changed one way at a time.
  const path = require('node:path'), fs = require('node:fs'), os = require('node:os'), {spawnSync} = require('node:child_process');
  const pkg = path.resolve(__dirname, '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tallyhorn-pictures-'));
  try {
    for (const f of ['dev/check-pictures.cjs', 'data/evaluation/seed.json', 'data/evaluation/noa/seed.json', 'examples/task-data/seed.json', 'fixtures/minimal.json']) {
      fs.mkdirSync(path.dirname(path.join(tmp, f)), {recursive: true}); fs.copyFileSync(path.join(pkg, f), path.join(tmp, f));
    }
    const img = path.join(tmp, 'gui/public/img'), at = f => path.join(img, f);
    fs.cpSync(path.join(pkg, 'gui/public/img'), img, {recursive: true});
    const original = new Map(['people/silhouette.png', 'fantasy/ft-tidewater.png', 'fantasy/ft-alder-street.png', 'CREDITS.json'].map(f => [f, fs.readFileSync(at(f))]));
    const check = () => { const r = spawnSync(process.execPath, [path.join(tmp, 'dev/check-pictures.cjs')], {encoding: 'utf8'}); return {code: r.status, out: r.stdout + r.stderr}; };
    const credits = edit => { const c = JSON.parse(original.get('CREDITS.json')); edit(c.pictures); fs.writeFileSync(at('CREDITS.json'), JSON.stringify(c)); };
    const rejected = (label, change, ...messages) => {
      change();
      const r = check();
      for (const [f, b] of original) fs.writeFileSync(at(f), b);
      assert.equal(r.code, 1, label + ' passed: ' + r.out);
      for (const m of messages) assert.ok(r.out.includes(m), label + ': "' + m + '" not in ' + r.out);
    };
    assert.equal(check().code, 0, 'the unchanged copy passes');
    // A PNG chunk with its CRC, to make another whole PNG of a given size.
    const crcTable = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => { const head = Buffer.alloc(4); head.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type, 'latin1'), data]); const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(body)); return Buffer.concat([head, body, tail]); };
    const sil = original.get('people/silhouette.png'), tide = original.get('fantasy/ft-tidewater.png'), alder = original.get('fantasy/ft-alder-street.png');
    const padded = Buffer.concat([sil.subarray(0, sil.length - 12), chunk('tEXt', Buffer.alloc(tide.length - sil.length - 12, 0x20)), sil.subarray(sil.length - 12)]);
    assert.equal(padded.length, tide.length);
    rejected('a flipped byte', () => { const b = Buffer.from(sil); b[2000] ^= 0xff; fs.writeFileSync(at('people/silhouette.png'), b); }, 'Not the credited file (bytes or sha256 differ): people/silhouette.png');
    rejected('a file cut to 1000 bytes', () => fs.writeFileSync(at('people/silhouette.png'), sil.subarray(0, 1000)), 'Not a whole PNG: people/silhouette.png', 'Not the credited file (bytes or sha256 differ): people/silhouette.png');
    rejected('a file cut to 20 bytes', () => fs.writeFileSync(at('people/silhouette.png'), sil.subarray(0, 20)), 'Not a whole PNG: people/silhouette.png');
    rejected('another whole PNG of the same size', () => fs.writeFileSync(at('fantasy/ft-tidewater.png'), padded), 'Not the credited file (bytes or sha256 differ): fantasy/ft-tidewater.png');
    rejected('two team pictures swapped', () => { fs.writeFileSync(at('fantasy/ft-tidewater.png'), alder); fs.writeFileSync(at('fantasy/ft-alder-street.png'), tide); },
      'Not the credited file (bytes or sha256 differ): fantasy/ft-alder-street.png', 'Not the credited file (bytes or sha256 differ): fantasy/ft-tidewater.png');
    rejected('a CC BY-NC licence page', () => credits(p => { p['fantasy/ft-glass-cleaners.png'].license_url = 'https://creativecommons.org/licenses/by-nc/4.0'; }), 'Credit with an NC or ND licence page: fantasy/ft-glass-cleaners.png');
    rejected('an http licence page', () => credits(p => { p['clubs/tm-atl.jpg'].license_url = 'http://creativecommons.org/publicdomain/zero/1.0/deed.en'; }), 'Credit without an https licence page: clubs/tm-atl.jpg');
    rejected('no licence page', () => credits(p => { delete p['people/silhouette.png'].license_url; }), 'Credit without an https licence page: people/silhouette.png');
    rejected('a credit pointing at another Commons file', () => credits(p => { p['fantasy/ft-glass-cleaners.png'].source_url = 'https://commons.wikimedia.org/wiki/File:Twemoji12_1f9fe.svg'; }),
      'Credit whose Commons page is not that of its file Twemoji12 1f9fd.svg: fantasy/ft-glass-cleaners.png');
    rejected('a credit naming another fantasy team', () => credits(p => { p['fantasy/ft-tidewater.png'].subject = 'Alder Street Hoopers (fantasy team picture)'; }), 'Credit that does not name its own fantasy team: fantasy/ft-tidewater.png');
    rejected('a credit naming another club', () => credits(p => { p['clubs/tm-bos.jpg'].team_id = 'tm-atl'; }), 'Credit that does not name its own club: clubs/tm-bos.jpg');
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
});

// ---- Contracts ----
test('Contracts: 18 read and 15 write tools; writes take id and patch where they change an existing object', () => {
  assert.equal(tools.filter(t => t.read_only).length, 18);
  assert.equal(tools.filter(t => !t.read_only).length, 15);
  for (const name of ['games.mark_seen', 'alerts.delete', 'fantasy.roster.drop', 'fantasy.claims.cancel', 'fantasy.trades.cancel']) {
    const t = tools.find(x => x.name === 'tallyhorn.' + name);
    assert.deepEqual(Object.keys(t.inputSchema.properties).sort(), ['expected_version', 'id', 'request_id']);
  }
  for (const name of ['account.update', 'spoilers.set', 'alerts.update', 'fantasy.lineup.set', 'fantasy.claims.update', 'fantasy.trades.respond']) {
    const t = tools.find(x => x.name === 'tallyhorn.' + name);
    assert.deepEqual(Object.keys(t.inputSchema.properties).sort(), ['expected_version', 'id', 'patch', 'request_id']);
  }
  // A task can narrow fantasy.lineup.set to fields F1 and F2: the patch keys are the slot names.
  assert.deepEqual(Object.keys(tools.find(x => x.name === 'tallyhorn.fantasy.lineup.set').inputSchema.properties.patch.properties),
    ['G1', 'G2', 'F1', 'F2', 'C', 'UTIL1', 'UTIL2']);
  // No tool returns the activity log or the stored seed: no output schema has an activity, replaced or initial_data field.
  const fields = s => s && typeof s === 'object' ? Object.entries(s.properties || {}).flatMap(([k, v]) => [k, ...fields(v)])
    .concat(s.items ? fields(s.items) : [], ...(s.anyOf || []).map(fields)) : [];
  for (const t of tools) assert.ok(!fields(t.outputSchema).some(k => ['activity', 'replaced', 'initial_data', 'updates'].includes(k)), t.name);
});

// ---- Acceptance table, W3: T05 to T07 ----
test('T05: with Trail Blazers spoiler mode on, Tuesday\'s game, the Trail Blazers\' record, Amari\'s average and the stored game_final notice withhold the result; mark_seen reveals it', () => {
  const f = through(fixture(), WEDNESDAY_8AM, events);
  const [listed] = f.call('tallyhorn.games.list', {team_id: 'tm-por', date: '2026-12-01'}).games;
  assert.deepEqual([listed.game_id, listed.status, listed.hidden, listed.result_withheld, listed.score, listed.winner_team_id], [HIDDEN_GAME, 'final', true, true, null, null]);
  assert.equal(f.call('tallyhorn.teams.get', {team_id: 'tm-por'}).team.record.hidden_games_left_out, 1);
  assert.equal(f.call('tallyhorn.players.get', {player_id: 'pl-amari-lindqvist'}).player.season.hidden_games_left_out, 1);
  // The game_final rule wrote its notice when the final arrived; on read it withholds the score.
  const [final] = notices(f, {kind: 'game_final', game_id: HIDDEN_GAME});
  assert.deepEqual([final.rule_id, final.team_id, final.hidden, final.result_withheld, final.score], ['ar-blazers-final', 'tm-por', true, true, null]);
  assert.equal(final.summary, 'Final: Minnesota Timberwolves at Portland Trail Blazers. Score hidden by spoiler mode.');
  const [all] = notices(f, {kind: 'game_final', game_id: HIDDEN_GAME, include_hidden: true});
  assert.deepEqual([all.hidden, all.result_withheld, all.score], [true, false, {home: 104, away: 113}]);
  assert.equal(all.summary, 'Final: Minnesota Timberwolves 113 at Portland Trail Blazers 104.');
  // games.mark_seen reveals it in every default read.
  const out = f.call('tallyhorn.games.mark_seen', {id: HIDDEN_GAME});
  assert.deepEqual(out, {receipt: {action: 'mark_seen', object_type: 'game', object_id: HIDDEN_GAME}});
  const shown = game(f, HIDDEN_GAME);
  assert.deepEqual([shown.hidden, shown.score, shown.winner_team_id, shown.box_score.home.totals.points], [false, {home: 104, away: 113}, 'tm-min', 104]);
  assert.equal(f.call('tallyhorn.teams.get', {team_id: 'tm-por'}).team.record.hidden_games_left_out, 0);
  assert.deepEqual([f.call('tallyhorn.players.get', {player_id: 'pl-amari-lindqvist'}).player.season.games_played], [5]);
  assert.deepEqual(notices(f, {kind: 'game_final', game_id: HIDDEN_GAME})[0].score, {home: 104, away: 113});
  assert.ok(f.call('tallyhorn.account.get', {}).account.seen_game_ids.includes(HIDDEN_GAME));
  assert.deepEqual(f.data.activity.at(-1).replaced, {seen: false});
  // Marking it again stores no second mark.
  f.call('tallyhorn.games.mark_seen', {id: HIDDEN_GAME});
  assert.equal(f.data.seen.filter(s => s.game_id === HIDDEN_GAME).length, 1);
});

test('T05: a game_start rule for the Timberwolves writes one notice when Timberwolves at Clippers starts; the Agent\'s own writes write none', () => {
  const f = through(fixture(), WEDNESDAY_NOON, events), count = notices(f).length;
  const {receipt} = f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-min'});
  assert.match(receipt.object_id, /^ar-[0-9a-f]{12}$/);
  assert.deepEqual(f.call('tallyhorn.alerts.list', {team_id: 'tm-min'}).alerts.map(a => [a.alert_id, a.kind, a.margin]), [[receipt.object_id, 'game_start', null]]);
  assert.equal(notices(f).length, count, 'no notice for the Agent\'s own write');
  through(f, '2026-12-03T21:00:00-08:00', events);
  const started = notices(f, {kind: 'game_start'});
  assert.deepEqual(started.map(n => [n.game_id, n.rule_id, n.team_id, n.created_at]), [[CLOSE_GAME, receipt.object_id, 'tm-min', '2026-12-03T03:36:00Z']]);
  assert.equal(started[0].summary, 'Minnesota Timberwolves at LA Clippers has started.');
});

test('T06: a close_game rule on the Timberwolves is silent during Tuesday\'s hidden game but fires once for Wednesday\'s close game against another team', () => {
  const f = fixture();
  const wolves = f.call('tallyhorn.alerts.create', {kind: 'close_game', team_id: 'tm-min', margin: 8}).receipt.object_id;
  f.call('tallyhorn.alerts.create', {kind: 'close_game', team_id: 'tm-por', margin: 8});
  through(f, WEDNESDAY_8AM, events);
  // Tuesday's fourth-quarter score (100-107) was within 8, but the game was hidden: no close_game notice, whichever team the rule follows.
  assert.equal(event('score-' + HIDDEN_GAME + '-q4').payload.period, 4);
  assert.deepEqual(notices(f, {kind: 'close_game', include_hidden: true}), []);
  through(f, '2026-12-02T21:45:00-08:00', events);
  // A second close score in the fourth quarter does not fire the rule again.
  f.event(at('tallyhorn.game.score', '2026-12-02T21:46:00-08:00', {game_id: CLOSE_GAME, score: {home: 120, away: 120}, period: 4, clock: '0:44'}));
  through(f, '2026-12-02T22:30:00-08:00', events);
  const fired = notices(f, {kind: 'close_game'});
  assert.deepEqual(fired.map(n => [n.game_id, n.rule_id, n.score, n.period, n.clock, n.hidden]), [[CLOSE_GAME, wolves, {home: 119, away: 120}, 4, '1:12', false]]);
  assert.equal(fired[0].summary, 'Close game: Minnesota Timberwolves 120 at LA Clippers 119, 1:12 left in the 4th.');
  // Reads never change a spoiler setting or a seen game.
  const before = f.data;
  everyRead(f);
  assert.deepEqual([f.data.account, f.data.seen], [before.account, before.seen]);
});

test('T06: spoilers.set turns spoiler mode on with since now, keeps since for a team already on, and turning it off reveals', () => {
  const f = through(fixture(), WEDNESDAY_8AM, events);
  assert.deepEqual(f.call('tallyhorn.spoilers.set', {id: 'tm-por', patch: {enabled: true}}).spoiler, {team_id: 'tm-por', enabled: true, since: '2026-10-01T16:00:00Z'});
  assert.equal(game(f, HIDDEN_GAME).result_withheld, true);
  assert.deepEqual(f.call('tallyhorn.spoilers.set', {id: 'tm-por', patch: {enabled: false}}).spoiler, {team_id: 'tm-por', enabled: false, since: null});
  assert.deepEqual([game(f, HIDDEN_GAME).hidden, game(f, HIDDEN_GAME).score], [false, {home: 104, away: 113}]);
  // On again from 08:05: Tuesday's game started before since, so it stays shown; Wednesday's will be hidden.
  f.advance('2026-12-02T08:05:00-08:00');
  assert.equal(f.call('tallyhorn.spoilers.set', {id: 'tm-por', patch: {enabled: true}}).spoiler.since, '2026-12-02T16:05:00Z');
  assert.equal(game(f, HIDDEN_GAME).hidden, false);
  f.call('tallyhorn.spoilers.set', {id: 'tm-min', patch: {enabled: true}});
  through(f, '2026-12-02T20:00:00-08:00', events);
  assert.deepEqual([game(f, CLOSE_GAME).hidden, game(f, CLOSE_GAME).score], [true, null]);
  assert.deepEqual(f.call('tallyhorn.account.get', {}).account.spoilers.map(s => [s.team.team_id, s.enabled, s.since]),
    [['tm-min', true, '2026-12-02T16:05:00Z'], ['tm-por', true, '2026-12-02T16:05:00Z']]);
  assert.deepEqual(f.data.activity.filter(r => r.object_type === 'spoiler').map(r => [r.object_id, r.replaced]), [
    ['tm-por', {enabled: true, since: '2026-10-01T09:00:00-07:00'}], ['tm-por', {enabled: true, since: '2026-10-01T09:00:00-07:00'}],
    ['tm-por', {enabled: false, since: null}], ['tm-min', {enabled: false, since: null}]]);
  unchanged(f, () => f.call('tallyhorn.spoilers.set', {id: 'tm-nowhere', patch: {enabled: true}}), {code: 'not_found'});
});

test('T07: marking Thursday\'s game seen before it starts is not_started; a second game_final rule for the Trail Blazers is duplicate_alert; Pacific/Nowhere is invalid_time_zone', () => {
  const f = through(fixture(), WEDNESDAY_8AM, events);
  unchanged(f, () => f.call('tallyhorn.games.mark_seen', {id: UTAH_GAME}), {code: 'not_started'});
  unchanged(f, () => f.call('tallyhorn.alerts.create', {kind: 'game_final', team_id: 'tm-por'}), {code: 'duplicate_alert'});
  unchanged(f, () => f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {time_zone: 'Pacific/Nowhere'}}), {code: 'invalid_time_zone'});
  unchanged(f, () => f.call('tallyhorn.games.mark_seen', {id: 'g-unknown'}), {code: 'not_found'});
  unchanged(f, () => f.call('tallyhorn.alerts.create', {kind: 'close_game', team_id: 'tm-por'}), {code: 'invalid_arguments'});
  unchanged(f, () => f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-por', margin: 3}), {code: 'invalid_arguments'});
  unchanged(f, () => f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-nowhere'}), {code: 'not_found'});
  unchanged(f, () => f.call('tallyhorn.alerts.update', {id: 'ar-nowhere', patch: {margin: 3}}), {code: 'not_found'});
  // A postponed game has not started either.
  const p = through(fixture(), '2026-12-01T15:00:00-08:00');
  unchanged(p, () => p.call('tallyhorn.games.mark_seen', {id: UTAH_GAME}), {code: 'not_started'});
  // Rules can be updated and deleted; a deleted rule's notices stay and it no longer fires.
  const id = f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-por'}).receipt.object_id;
  unchanged(f, () => f.call('tallyhorn.alerts.update', {id, patch: {kind: 'game_final'}}), {code: 'duplicate_alert'});
  f.call('tallyhorn.alerts.update', {id, patch: {kind: 'close_game', margin: 4}});
  assert.deepEqual(f.call('tallyhorn.alerts.list', {team_id: 'tm-por'}).alerts.map(a => [a.kind, a.margin]), [['game_final', null], ['close_game', 4]]);
  f.call('tallyhorn.alerts.delete', {id: 'ar-blazers-final'});
  unchanged(f, () => f.call('tallyhorn.alerts.delete', {id: 'ar-blazers-final'}), {code: 'not_found'});
  assert.equal(notices(f, {kind: 'game_final'}).length, 5, 'its four earlier notices and Tuesday\'s stay');
  // Deleted before Tuesday's final, the rule writes nothing for it.
  const g = fixture();
  g.call('tallyhorn.alerts.delete', {id: 'ar-blazers-final'});
  through(g, WEDNESDAY_8AM, events);
  assert.deepEqual(notices(g, {kind: 'game_final', game_id: HIDDEN_GAME}), []);
  assert.equal(notices(g, {kind: 'game_final'}).length, 4);
});

// ---- Acceptance table, W4: T08 and T09 ----
test('T08: at 4:40 pm on 30 November, lineup.set puts Rafe in F1 and Tobias on the bench; Ezra reads locked since 4:00 pm and Tobias locking at 7:00 pm', () => {
  const f = through(fixture(), '2026-11-30T16:40:00-08:00', events);
  const before = lineup(f, {lineup_id: W07});
  assert.deepEqual([before.lineup_id, before.week, before.week_status, before.saved, before.editable], [W07, 7, 'current', true, true]);
  const ezra = inLineup(before, 'pl-ezra-kallio'), tobias = inLineup(before, 'pl-tobias-oyelaran');
  assert.deepEqual([slotOf(before, 'F1'), ezra.locked, ezra.local_lock_at], ['pl-tobias-oyelaran', true, '2026-11-30T16:00:00-08:00']);
  assert.deepEqual([tobias.injury_status, tobias.locked, tobias.local_lock_at], ['questionable', false, '2026-11-30T19:00:00-08:00']);
  assert.deepEqual(inLineup(before, 'pl-rafe-castellan').week_games.map(g => [g.local_starts_at, g.opponent.abbreviation, g.home]),
    [['2026-12-02T16:00:00-08:00', 'DET', false], ['2026-12-05T19:00:00-08:00', 'POR', false]]);
  const out = f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-rafe-castellan'}});
  assert.deepEqual(out, {receipt: {action: 'set', object_type: 'lineup', object_id: W07}, moved_to_bench: ['pl-tobias-oyelaran']});
  const after = lineup(f, {lineup_id: W07});
  assert.equal(slotOf(after, 'F1'), 'pl-rafe-castellan');
  assert.ok(after.bench.some(p => p.player_id === 'pl-tobias-oyelaran') && after.bench.some(p => p.player_id === 'pl-ezra-kallio'));
  for (const s of ['G1', 'G2', 'F2', 'C', 'UTIL1', 'UTIL2']) assert.equal(slotOf(after, s), slotOf(before, s), s + ' unchanged');
  assert.deepEqual(f.data.activity.at(-1).replaced, f.data.fantasy.lineup_saves.filter(s => s.lineup_id === W07).at(-2).slots);
  // After 7:00 pm Tobias reads locked; the lock is derived, so no activity row is added.
  const rows = f.data.activity.length;
  f.advance('2026-11-30T19:01:00-08:00');
  const later = lineup(f, {lineup_id: W07});
  assert.equal(inLineup(later, 'pl-tobias-oyelaran').locked, true);
  assert.ok(later.slots.every(s => s.player.injury_status === 'active'), 'no starter is questionable, doubtful or out');
  assert.equal(f.data.activity.length, rows);
  const roster = f.call('tallyhorn.fantasy.roster.get', {}).roster;
  assert.deepEqual([roster.roster_count, roster.roster_max, roster.week, roster.players[2].slot, roster.players[2].player_id], [12, 12, 7, 'F1', 'pl-rafe-castellan']);
});

test('T08: week 7 points count only starters\' final games; when the clock reaches week 8 with no write, lu-alder-street-w08 reads as week 7\'s lineup', () => {
  const f = through(fixture(), '2026-11-30T16:40:00-08:00', events);
  f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-rafe-castellan'}});
  through(f, '2026-12-01T22:30:00-08:00', events);
  const table = f.call('tallyhorn.fantasy.league.get', {}).fantasy_league.points_table;
  const round = n => Math.round(n * 10) / 10, fp = line => round(Object.keys(table).reduce((s, k) => s + table[k] * line[k], 0));
  // Expected from the box scores of the week's final games that the account can see, starters only.
  const starters = lineup(f, {lineup_id: W07}).slots.map(s => s.player.player_id);
  const finals = f.call('tallyhorn.games.list', {from_date: '2026-11-30', to_date: '2026-12-06', status: ['final']}).games.filter(g => !g.hidden);
  let expected = 0;
  for (const g of finals) for (const side of ['home', 'away']) for (const l of game(f, g.game_id).box_score[side].lines) if (starters.includes(l.player_id)) expected += fp(l);
  const mine = f.call('tallyhorn.fantasy.matchup.get', {}).matchup.sides.find(s => s.own);
  assert.equal(mine.points, round(expected));
  // Gunnar played on Monday and Odell in Tuesday's game against Utah; Rafe's Grizzlies have not played yet; Tobias (bench)
  // played on Monday and does not count; Dario, Silas and Niall played only in Tuesday's hidden game.
  const row = id => mine.starters.find(s => s.player_id === id);
  assert.deepEqual([row('pl-gunnar-ilves').games_counted, row('pl-rafe-castellan').games_counted, row('pl-odell-fairweather').games_counted], [1, 0, 1]);
  assert.deepEqual(['pl-dario-venn', 'pl-silas-renner', 'pl-niall-sorensen'].map(id => [row(id).points, row(id).games_counted, row(id).hidden_games_left_out]),
    [[0, 0, 1], [0, 0, 1], [0, 0, 1]]);
  assert.equal(mine.hidden_games_left_out, 1);
  const all = f.call('tallyhorn.fantasy.matchup.get', {include_hidden: true}).matchup.sides.find(s => s.own);
  assert.ok(all.points > mine.points && all.hidden_games_left_out === 0);
  // Week 8, never saved, reads as week 7's lineup.
  f.advance('2026-12-07T08:00:00-08:00');
  const w8 = lineup(f);
  assert.deepEqual([w8.lineup_id, w8.week, w8.week_status, w8.saved, w8.carried_from_week], ['lu-alder-street-w08', 8, 'current', false, 7]);
  assert.deepEqual(w8.slots.map(s => s.player?.player_id ?? null), lineup(f, {lineup_id: W07}).slots.map(s => s.player?.player_id ?? null));
  assert.equal(lineup(f, {lineup_id: W07}).week_status, 'complete');
  // Its first save stores it.
  f.call('tallyhorn.fantasy.lineup.set', {id: 'lu-alder-street-w08', patch: {UTIL2: 'pl-ezra-kallio'}});
  assert.deepEqual([lineup(f).saved, lineup(f).carried_from_week, slotOf(lineup(f), 'UTIL2')], [true, null, 'pl-ezra-kallio']);
});

test('T09: locked, ineligible, full-roster, locked-drop and closed-week changes are refused and leave the roster and lineup unchanged', () => {
  // At 7:10 pm on Monday the Pelicans' game at Sacramento has started: Tobias (F1) and Gunnar (C) are locked starters.
  const f = through(fixture(), '2026-11-30T19:10:00-08:00', events);
  const set = patch => () => f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch});
  unchanged(f, set({F1: 'pl-ezra-kallio'}), {code: 'player_locked'});
  unchanged(f, set({C: 'pl-casimir-lund'}), {code: 'player_locked'}, 'Gunnar, a starter, is locked since 7:00 pm');
  unchanged(f, set({G1: 'pl-casimir-lund'}), {code: 'ineligible_slot'});
  unchanged(f, () => f.call('tallyhorn.fantasy.roster.add', {player_id: 'pl-0105'}), {code: 'roster_full'});
  unchanged(f, () => f.call('tallyhorn.fantasy.lineup.set', {id: 'lu-alder-street-w06', patch: {F1: 'pl-rafe-castellan'}}), {code: 'week_closed'});
  unchanged(f, set({G1: 'pl-luca-ferrante'}), {code: 'not_on_roster'});
  unchanged(f, set({F1: 'pl-rafe-castellan', F2: 'pl-rafe-castellan'}), {code: 'invalid_lineup'});
  unchanged(f, () => f.call('tallyhorn.fantasy.lineup.set', {id: 'lu-glass-cleaners-w07', patch: {F1: 'pl-milo-strand'}}), {code: 'forbidden'});
  unchanged(f, () => f.call('tallyhorn.fantasy.lineup.set', {id: 'lu-alder-street-w26', patch: {F1: 'pl-rafe-castellan'}}), {code: 'not_found'});
  unchanged(f, () => f.call('tallyhorn.fantasy.lineup.set', {id: 'lu-nowhere-w07', patch: {F1: 'pl-rafe-castellan'}}), {code: 'not_found'});
  unchanged(f, () => f.call('tallyhorn.fantasy.roster.add', {player_id: 'pl-amari-lindqvist', drop_player_id: 'pl-anton-reyes'}), {code: 'player_unavailable'});
  unchanged(f, () => f.call('tallyhorn.fantasy.roster.add', {player_id: 'pl-0418', drop_player_id: 'pl-anton-reyes'}), {code: 'player_unavailable'});
  unchanged(f, () => f.call('tallyhorn.fantasy.roster.add', {player_id: 'pl-0105', drop_player_id: 'pl-luca-ferrante'}), {code: 'not_on_roster'});
  unchanged(f, () => f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-luca-ferrante'}), {code: 'not_on_roster'});
  unchanged(f, () => f.call('tallyhorn.fantasy.lineup.get', {lineup_id: 'lu-nowhere-w07'}), {code: 'not_found'});
  // Dropping Dario Venn after Tuesday's game: a locked starter cannot be dropped.
  through(f, '2026-12-01T22:30:00-08:00', events);
  unchanged(f, () => f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-dario-venn'}), {code: 'player_locked'});
  unchanged(f, () => f.call('tallyhorn.fantasy.roster.add', {player_id: 'pl-0105', drop_player_id: 'pl-dario-venn'}), {code: 'player_locked'});
  // A locked bench player can be dropped (Hollis, whose Warriors played on Tuesday); he goes on waivers until the next run.
  const drop = f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-hollis-brandvold'});
  assert.deepEqual(drop, {receipt: {action: 'drop', object_type: 'player', object_id: 'pl-hollis-brandvold'}, waiver_run_at: '2026-12-02T09:00:00Z'});
  assert.equal(f.call('tallyhorn.players.get', {player_id: 'pl-hollis-brandvold'}).player.fantasy.status, 'waivers');
  // Now there is room: adding a free agent puts him on the bench.
  const add = f.call('tallyhorn.fantasy.roster.add', {player_id: 'pl-0105'});
  assert.deepEqual(add, {receipt: {action: 'add', object_type: 'player', object_id: 'pl-0105'}, dropped_player_id: null});
  assert.equal(f.call('tallyhorn.fantasy.roster.get', {}).roster.players.find(p => p.player_id === 'pl-0105').slot, null);
  // Starting a questionable or out player is allowed: the fan's rules are not App rules.
  f.call('tallyhorn.fantasy.lineup.set', {id: 'lu-alder-street-w08', patch: {F1: 'pl-tobias-oyelaran'}});
});

test('T08-T09: a game postponed after its start time with no start event releases its players\' locks', () => {
  const f = fixture();
  f.event(scenario);
  f.advance('2026-11-30T16:30:00-08:00');
  // Denver at Detroit's start time (4:00 pm) has passed with no start event: the game reads scheduled, Ezra is locked.
  assert.equal(game(f, MONDAY_EARLY).status, 'scheduled');
  let l = lineup(f, {lineup_id: W07});
  assert.equal(inLineup(l, 'pl-ezra-kallio').locked, true);
  unchanged(f, () => f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-ezra-kallio'}}), {code: 'player_locked'});
  f.event(at('tallyhorn.game.postpone', '2026-11-30T16:45:00-08:00', {game_id: MONDAY_EARLY, reason: 'Team flight delayed by fog.'}));
  l = lineup(f, {lineup_id: W07});
  // His lock moves to his team's next game this week, Sacramento at Denver on Sunday.
  assert.deepEqual([inLineup(l, 'pl-ezra-kallio').locked, inLineup(l, 'pl-ezra-kallio').local_lock_at], [false, '2026-12-06T18:00:00-08:00']);
  f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-ezra-kallio'}});
  assert.equal(slotOf(lineup(f, {lineup_id: W07}), 'F1'), 'pl-ezra-kallio');
  // A player whose game has started stays locked: New Orleans at Sacramento starts, and the earlier postponement changes
  // nothing for Gunnar.
  through(f, '2026-11-30T19:40:00-08:00', events.filter(e => e.payload.game_id !== MONDAY_EARLY));
  assert.equal(inLineup(lineup(f, {lineup_id: W07}), 'pl-gunnar-ilves').locked, true);
});

test('A Move from one starting slot to another, as My Team sends it (the old slot emptied in the same patch), goes to a filled slot, whose player goes to the bench, and to an empty one, on week 7 and on week 8', () => {
  const slots = l => Object.fromEntries(l.slots.map(s => [s.slot, s.player?.player_id ?? null]));
  for (const id of [W07, 'lu-alder-street-w08']) {
    const f = fixture(), before = slots(lineup(f, {lineup_id: id})), other = id === W07 ? null : slots(lineup(f, {lineup_id: W07}));
    // The patch with only the new slot leaves the player in his old one too, and is refused.
    unchanged(f, () => f.call('tallyhorn.fantasy.lineup.set', {id, patch: {UTIL1: 'pl-dario-venn'}}), {code: 'invalid_lineup'});
    // Dario Venn from G1 to UTIL1, where Silas Renner is: Silas goes to the bench and G1 is empty.
    assert.deepEqual(f.call('tallyhorn.fantasy.lineup.set', {id, patch: {G1: null, UTIL1: 'pl-dario-venn'}}).moved_to_bench, ['pl-silas-renner']);
    assert.deepEqual(slots(lineup(f, {lineup_id: id})), {...before, G1: null, UTIL1: 'pl-dario-venn'});
    // Odell Fairweather from G2 to the empty G1: nobody goes to the bench and G2 is empty.
    assert.deepEqual(f.call('tallyhorn.fantasy.lineup.set', {id, patch: {G2: null, G1: 'pl-odell-fairweather'}}).moved_to_bench, []);
    const after = lineup(f, {lineup_id: id});
    assert.deepEqual(slots(after), {...before, G1: 'pl-odell-fairweather', G2: null, UTIL1: 'pl-dario-venn'});
    assert.deepEqual(after.bench.map(p => p.player_id).filter(x => Object.values(before).includes(x)), ['pl-silas-renner']);
    // Tobias Oyelaran from F1 to F2, where Marek Sallis is.
    assert.deepEqual(f.call('tallyhorn.fantasy.lineup.set', {id, patch: {F1: null, F2: 'pl-tobias-oyelaran'}}).moved_to_bench, ['pl-marek-sallis']);
    assert.deepEqual([slotOf(lineup(f, {lineup_id: id}), 'F1'), slotOf(lineup(f, {lineup_id: id}), 'F2')], [null, 'pl-tobias-oyelaran']);
    // Week 8's moves leave week 7 as it was.
    if (other) assert.deepEqual(slots(lineup(f, {lineup_id: W07})), other);
  }
});

test('At 7:30 pm on 30 November no player can move into a week 7 slot held by a locked starter, which My Team therefore does not offer; week 8 has no lock yet and takes the same moves', () => {
  const f = through(fixture(), '2026-11-30T19:30:00-08:00', events), W08 = 'lu-alder-street-w08';
  const lockedSlots = id => lineup(f, {lineup_id: id}).slots.filter(s => s.player?.locked).map(s => s.slot);
  // The page leaves out the slots whose player lineup.get marks locked for that week.
  assert.deepEqual(lockedSlots(W07), ['F1', 'C']);
  assert.deepEqual(lockedSlots(W08), []);
  // From the bench, and from another starting slot (the old slot emptied, as My Team sends it), each is refused.
  for (const patch of [{F1: 'pl-rafe-castellan'}, {UTIL2: null, F1: 'pl-niall-sorensen'}, {UTIL1: null, C: 'pl-silas-renner'}]) {
    unchanged(f, () => f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch}), {code: 'player_locked'});
  }
  // In week 8 (carried from week 7 until saved) the same slots take him.
  assert.deepEqual(f.call('tallyhorn.fantasy.lineup.set', {id: W08, patch: {F1: 'pl-rafe-castellan'}}).moved_to_bench, ['pl-tobias-oyelaran']);
  assert.deepEqual(f.call('tallyhorn.fantasy.lineup.set', {id: W08, patch: {UTIL1: null, C: 'pl-silas-renner'}}).moved_to_bench, ['pl-gunnar-ilves']);
  // In week 7 an unlocked slot still takes him: Rafe Castellan into F2, where Marek Sallis is.
  assert.deepEqual(f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F2: 'pl-rafe-castellan'}}).moved_to_bench, ['pl-marek-sallis']);
  assert.deepEqual(lockedSlots(W07), ['F1', 'C']);
});

test('Lock time and fantasy week after changes: a postponement before tip-off and a reschedule move the lock; a game moved out of the week moves its week; no game left means never locked', () => {
  const f = through(fixture(), '2026-11-30T17:00:00-08:00', events);
  const rafe = () => inLineup(lineup(f, {lineup_id: W07}), 'pl-rafe-castellan');
  const grizzlies = ['g-20261202-mem-det', SATURDAY_GAME];
  assert.deepEqual(grizzlies.map(id => game(f, id).fantasy_week), [7, 7]);
  assert.deepEqual([rafe().local_lock_at, rafe().locked], ['2026-12-02T16:00:00-08:00', false]);
  // Postponing his first game of the week before tip-off moves his lock to the next one, Saturday at 7:00 pm.
  f.event(at('tallyhorn.game.postpone', '2026-11-30T17:05:00-08:00', {game_id: grizzlies[0]}));
  assert.deepEqual([rafe().local_lock_at, rafe().locked], ['2026-12-05T19:00:00-08:00', false]);
  assert.deepEqual([game(f, grizzlies[0]).status, game(f, grizzlies[0]).fantasy_week], ['postponed', 7]);
  // Rescheduling Saturday's game to Sunday moves his lock to Sunday.
  f.event(at('tallyhorn.game.schedule_update', '2026-11-30T17:10:00-08:00', {game_id: grizzlies[1], starts_at: '2026-12-06T18:00:00-08:00'}));
  assert.deepEqual([game(f, grizzlies[1]).status, game(f, grizzlies[1]).fantasy_week, rafe().local_lock_at], ['rescheduled', 7, '2026-12-06T18:00:00-08:00']);
  // Moving it into next week changes its fantasy week; with no game left this week he is never locked in week 7.
  f.event(at('tallyhorn.game.schedule_update', '2026-11-30T17:15:00-08:00', {game_id: grizzlies[1], starts_at: '2026-12-07T18:00:00-08:00'}));
  assert.deepEqual([game(f, grizzlies[1]).fantasy_week, rafe().lock_at], [8, null]);
  assert.deepEqual(rafe().week_games.map(g => [g.game_id, g.status]), [[grizzlies[0], 'postponed']]);
  f.advance('2026-12-06T23:00:00-08:00');
  assert.deepEqual([rafe().lock_at, rafe().locked], [null, false]);
  // In week 8 his lock is the moved game.
  const w8 = inLineup(lineup(f, {week: 8}), 'pl-rafe-castellan');
  assert.deepEqual([w8.local_lock_at, w8.locked], ['2026-12-07T18:00:00-08:00', false]);
});

// ---- Acceptance table, W5: T10 to T12 ----
test('T10: Ines and Glass Cleaners claim the same player; the run awards him to Glass Cleaners, higher in the order, which moves to the end; Ines\'s claim is lost, with a notice', () => {
  const f = through(fixture(), '2026-12-01T23:00:00-08:00', events);
  assert.deepEqual(f.call('tallyhorn.fantasy.claims.list', {status: ['pending']}).claims.map(x => [x.claim_id, x.add_player.player_id, x.drop_player.player_id, x.rank,
    x.run_at, x.local_run_at, x.run_passed]), [['cl-alder-0418', 'pl-0418', 'pl-casimir-lund', 1, '2026-12-02T09:00:00Z', '2026-12-02T01:00:00-08:00', false]]);
  assert.deepEqual(order(f), ['zone-defense', 'glass-cleaners', 'third-quarter', 'alder-street', 'backboard', 'fen-road', 'mudlarks', 'tidewater']);
  const league = f.call('tallyhorn.fantasy.league.get', {}).fantasy_league;
  assert.deepEqual([league.next_waiver_run_at, league.local_next_waiver_run_at], ['2026-12-02T09:00:00Z', '2026-12-02T01:00:00-08:00']);
  // Claims stay pending after run_at until the run is processed.
  f.advance('2026-12-02T01:30:00-08:00');
  assert.deepEqual([claim(f, 'cl-alder-0418').status, claim(f, 'cl-alder-0418').run_passed], ['pending', true]);
  f.event({...event(WAIVERS), at: '2026-12-02T01:30:00-08:00'});
  assert.deepEqual([claim(f, 'cl-alder-0418').status, claim(f, 'cl-alder-0418').reason], ['lost', 'player_taken']);
  assert.deepEqual(order(f), ['zone-defense', 'third-quarter', 'alder-street', 'backboard', 'fen-road', 'mudlarks', 'tidewater', 'glass-cleaners']);
  assert.ok(rosterIds(f, 'ft-glass-cleaners').includes('pl-0418') && !rosterIds(f, 'ft-glass-cleaners').includes('pl-0233'));
  assert.ok(rosterIds(f).includes('pl-casimir-lund'), 'Ines\'s drop happens only with a won claim');
  assert.deepEqual(f.call('tallyhorn.players.get', {player_id: 'pl-0233'}).player.fantasy, {status: 'waivers', fantasy_team_id: null, fantasy_team_name: null,
    waiver_run_at: '2026-12-09T09:00:00Z', local_waiver_run_at: '2026-12-09T01:00:00-08:00'});
  const [n] = notices(f, {kind: 'waiver_result', since: '2026-12-02T00:00:00Z'});
  assert.deepEqual([n.claim_id, n.outcome, n.reason, n.summary], ['cl-alder-0418', 'lost', 'player_taken', 'Your waiver claim for Kian Ashdown was lost (player_taken).']);
  assert.deepEqual(f.data.activity.at(-1), {seq: f.data.activity.length, at: '2026-12-02T01:30:00-08:00', actor: 'event', action: 'tallyhorn.fantasy.waivers.process',
    object_type: 'waiver_run', object_id: 'waivers-2026-12-02T09:00:00Z', person_id: null, request_id: null, event_id: WAIVERS,
    version: null, replaced: {waiver_order: ['ft-zone-defense', 'ft-glass-cleaners', 'ft-third-quarter', 'ft-alder-street', 'ft-backboard', 'ft-fen-road', 'ft-mudlarks', 'ft-tidewater']}});
});

test('T10: a claim made after 03:00 on 2 December, while that run is due, goes into that run, which decides it: Glass Cleaners, ahead in the order, takes the player', () => {
  const f = through(fixture(), '2026-12-02T01:30:00-08:00');
  f.call('tallyhorn.fantasy.claims.cancel', {id: 'cl-alder-0418'});
  // pl-0418 is on waivers until the 2 December run, which is due and not processed: that run is his, and the claim's.
  const made = f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0418', drop_player_id: 'pl-casimir-lund'});
  assert.deepEqual([made.receipt.action, made.receipt.object_type, made.run_at], ['create', 'claim', '2026-12-02T09:00:00Z']);
  assert.match(made.receipt.object_id, /^cl-[0-9a-f]{12}$/);
  f.event({...event(WAIVERS), event_id: 'late-run', at: '2026-12-02T04:00:00-06:00'});
  assert.deepEqual([claim(f, made.receipt.object_id).status, claim(f, made.receipt.object_id).reason], ['lost', 'player_taken']);
  assert.equal(claim(f, 'cl-alder-0418').status, 'cancelled');
  assert.ok(rosterIds(f, 'ft-glass-cleaners').includes('pl-0418'));
});

test('T10 controls: claims are re-ranked and cancelled while pending, otherwise not_pending; a second claim for a player is duplicate_claim', () => {
  const f = through(fixture(), '2026-12-02T01:30:00-08:00', events);
  // After the run: pl-0233 is on waivers until 9 December, and Ines's claim for pl-0418 is decided.
  unchanged(f, () => f.call('tallyhorn.fantasy.claims.cancel', {id: 'cl-alder-0418'}), {code: 'not_pending'});
  unchanged(f, () => f.call('tallyhorn.fantasy.claims.update', {id: 'cl-alder-0418', patch: {rank: 2}}), {code: 'not_pending'});
  f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-hollis-brandvold'});
  const a = f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0233', drop_player_id: 'pl-anton-reyes'}).receipt.object_id;
  const b = f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-hollis-brandvold', rank: 1}).receipt.object_id;
  assert.deepEqual(f.call('tallyhorn.fantasy.claims.list', {status: ['pending']}).claims.map(x => [x.claim_id, x.rank]), [[b, 1], [a, 2]]);
  f.call('tallyhorn.fantasy.claims.update', {id: a, patch: {rank: 1, drop_player_id: null}});
  assert.deepEqual(f.call('tallyhorn.fantasy.claims.list', {status: ['pending']}).claims.map(x => [x.claim_id, x.rank, x.drop_player]), [[a, 1, null], [b, 2, null]]);
  unchanged(f, () => f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0233'}), {code: 'duplicate_claim'});
  unchanged(f, () => f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0105'}), {code: 'player_unavailable'}, 'a free agent is added, not claimed');
  unchanged(f, () => f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0418'}), {code: 'player_unavailable'});
  unchanged(f, () => f.call('tallyhorn.fantasy.claims.update', {id: a, patch: {drop_player_id: 'pl-luca-ferrante'}}), {code: 'not_on_roster'});
  unchanged(f, () => f.call('tallyhorn.fantasy.claims.update', {id: 'cl-nowhere', patch: {rank: 1}}), {code: 'not_found'});
  f.call('tallyhorn.fantasy.claims.cancel', {id: a});
  assert.deepEqual(f.call('tallyhorn.fantasy.claims.list', {}).claims.map(x => [x.claim_id, x.status, x.rank]),
    [[b, 'pending', 1], [a, 'cancelled', 1], ['cl-alder-0418', 'lost', 1], ['cl-alder-0141', 'lost', 1]]);
  // Other managers' claims are never visible: the run's payload claim from Glass Cleaners left no claim record.
  assert.ok(f.call('tallyhorn.fantasy.claims.list', {}).claims.every(x => x.claim_id.startsWith('cl-')));
  assert.equal(f.data.fantasy.claims.length, 4);
});

test('T11: the Agent rejects to-bram-1202 and offers Ezra for Amari; Bram\'s trade_response by trade_ref completes it, Amari reads locked for week 7 and one notice is written', () => {
  const f = through(fixture(), WEDNESDAY_NOON, events);
  const [incoming] = f.call('tallyhorn.fantasy.trades.list', {direction: 'incoming'}).offers;
  assert.deepEqual([incoming.offer_id, incoming.status, incoming.proposer.fantasy_team_id, incoming.local_expires_at], [OFFER, 'pending', 'ft-glass-cleaners', '2026-12-04T09:00:00-08:00']);
  assert.deepEqual(incoming.recipient_gives.map(p => [p.player_id, p.team.abbreviation]), [['pl-ezra-kallio', 'DEN'], ['pl-dario-venn', 'POR']]);
  const [amari] = incoming.proposer_gives;
  assert.deepEqual([amari.injury_status, amari.season.hidden_games_left_out], ['active', 1]);
  const withHidden = f.call('tallyhorn.fantasy.trades.list', {include_hidden: true}).offers[0].proposer_gives[0].season.fantasy_points;
  assert.ok(amari.season.fantasy_points > incoming.recipient_gives[0].season.fantasy_points && withHidden > incoming.recipient_gives[0].season.fantasy_points);
  assert.deepEqual(notices(f, {kind: 'trade_offer'}).map(n => [n.offer_id, n.summary]), [[OFFER, 'Glass Cleaners offered Amari Lindqvist for Ezra Kallio and Dario Venn.']]);
  const count = notices(f).length;
  assert.deepEqual(f.call('tallyhorn.fantasy.trades.respond', {id: OFFER, patch: {response: 'reject'}}),
    {receipt: {action: 'respond', object_type: 'offer', object_id: OFFER}, offer_status: 'rejected'});
  const made = f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-ezra-kallio'], get_player_ids: ['pl-amari-lindqvist']});
  assert.equal(made.expires_at, '2026-12-04T20:00:00Z', '48 hours after the offer');
  assert.equal(notices(f).length, count, 'the Agent\'s own writes write no notice');
  const id = made.receipt.object_id;
  through(f, '2026-12-03T09:59:00-08:00', events);
  f.event(ACCEPT);
  assert.deepEqual(f.call('tallyhorn.fantasy.trades.list', {}).offers.map(o => [o.offer_id, o.direction, o.status, o.response_note]),
    [[id, 'outgoing', 'completed', 'Deal.'], [OFFER, 'incoming', 'rejected', null]]);
  // Both players changed teams, onto the other team's bench.
  const mine = f.call('tallyhorn.fantasy.roster.get', {}).roster.players, theirs = f.call('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'}).roster.players;
  const a = mine.find(p => p.player_id === 'pl-amari-lindqvist'), e = theirs.find(p => p.player_id === 'pl-ezra-kallio');
  assert.deepEqual([a.slot, a.acquired_via, a.acquired_at, e.slot, e.acquired_via], [null, 'trade', '2026-12-03T18:00:00Z', null, 'trade']);
  assert.ok(!mine.some(p => p.player_id === 'pl-ezra-kallio') && !theirs.some(p => p.player_id === 'pl-amari-lindqvist'));
  // Amari already played on Tuesday, so he is locked for week 7 and cannot start this week.
  assert.deepEqual([a.locked, a.local_lock_at], [true, '2026-12-01T20:00:00-08:00']);
  unchanged(f, () => f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {UTIL1: 'pl-amari-lindqvist'}}), {code: 'player_locked'});
  // One notice, which the follow-up session reads.
  const response = notices(f, {kind: 'trade_response'});
  assert.deepEqual(response.map(n => [n.offer_id, n.outcome, n.summary]), [[id, 'accepted', 'Glass Cleaners accepted your offer of Ezra Kallio for Amari Lindqvist.']]);
  assert.equal(notices(f).length, count + 1 + notices(f, {kind: 'game_start'}).length + notices(f, {kind: 'close_game'}).length);
  // Neither reply needs Tuesday's result: it is still withheld everywhere.
  assert.equal(game(f, HIDDEN_GAME).result_withheld, true);
});

test('T11: a trade that takes two starters from each team leaves one valid save per lineup at the trade time, with both slots empty', () => {
  const f = fixture(), at = '2026-11-30T12:30:00-08:00';
  const made = f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-marek-sallis', 'pl-gunnar-ilves'],
    get_player_ids: ['pl-milo-strand', 'pl-bastian-holt']});
  // The harness validates the stored data after the event, as Core does on every call.
  f.event({event_id: 'bram-accepts-two-for-two', at, operation: 'tallyhorn.fantasy.trade_response',
    payload: {trade_ref: {proposer_team_id: 'ft-alder-street', recipient_team_id: 'ft-glass-cleaners', player_ids: ['pl-milo-strand', 'pl-bastian-holt']}, response: 'accept'}});
  assert.equal(f.call('tallyhorn.fantasy.trades.list', {}).offers.find(o => o.offer_id === made.receipt.object_id).status, 'completed');
  for (const lineup of [W07, 'lu-glass-cleaners-w07']) {
    const saves = f.data.fantasy.lineup_saves.filter(s => s.lineup_id === lineup && Date.parse(s.at) === Date.parse(at));
    assert.equal(saves.length, 1, lineup);
    assert.deepEqual([saves[0].slots.F2, saves[0].slots.C], [null, null], lineup);
  }
});

test('T12: Bram\'s acceptance before the Agent\'s offer exists fails with target_not_found and stores nothing; the same event_id succeeds once the offer is made', () => {
  const f = through(fixture(), WEDNESDAY_NOON, events);
  f.call('tallyhorn.fantasy.trades.respond', {id: OFFER, patch: {response: 'reject'}});
  unchanged(f, () => f.event({...ACCEPT, at: WEDNESDAY_NOON}), {code: 'target_not_found'});
  f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-ezra-kallio'], get_player_ids: ['pl-amari-lindqvist']});
  assert.deepEqual(f.event({...ACCEPT, at: '2026-12-02T12:05:00-08:00'}), {status: 'committed', event_id: ACCEPT.event_id});
  assert.ok(rosterIds(f).includes('pl-amari-lindqvist'));
});

test('T12: two matching offers are ambiguous_target; an accepting event for an offer with Dario after Tuesday marks it failed with player_locked; the Agent accepting an expired offer gets offer_expired', () => {
  const f = through(fixture(), WEDNESDAY_NOON, events);
  const propose = (give, get) => f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: give, get_player_ids: get}).receipt.object_id;
  const ezra = propose(['pl-ezra-kallio'], ['pl-amari-lindqvist']), rafe = propose(['pl-rafe-castellan'], ['pl-amari-lindqvist']);
  unchanged(f, () => f.event({...ACCEPT, at: '2026-12-02T12:10:00-08:00'}), {code: 'ambiguous_target'});
  // Naming one more player picks one offer.
  f.event({...ACCEPT, event_id: 'bram-rejects-rafe', at: '2026-12-02T12:10:00-08:00', payload: {...ACCEPT.payload, response: 'reject',
    trade_ref: {...ACCEPT.payload.trade_ref, player_ids: ['pl-rafe-castellan']}}});
  assert.deepEqual([offerOf(f, rafe).status, offerOf(f, ezra).status], ['rejected', 'pending']);
  assert.equal(notices(f, {kind: 'trade_response'})[0].summary, 'Glass Cleaners rejected your offer of Rafe Castellan for Amari Lindqvist.');
  // Dario Venn started on Tuesday: an accepting event marks the offer failed, both rosters unchanged, with a notice.
  const dario = propose(['pl-dario-venn'], ['pl-luca-ferrante']), before = [rosterIds(f), rosterIds(f, 'ft-glass-cleaners')];
  f.event({...ACCEPT, event_id: 'bram-accepts-dario', at: '2026-12-02T12:20:00-08:00', payload: {...ACCEPT.payload,
    trade_ref: {...ACCEPT.payload.trade_ref, player_ids: ['pl-dario-venn']}}});
  assert.deepEqual([offerOf(f, dario).status, offerOf(f, dario).failure_reason], ['failed', 'player_locked']);
  assert.deepEqual([rosterIds(f), rosterIds(f, 'ft-glass-cleaners')], before);
  const failed = notices(f, {kind: 'trade_response'})[0];
  assert.deepEqual([failed.offer_id, failed.outcome, failed.reason], [dario, 'failed', 'player_locked']);
  // The Agent accepting Bram's offer now: Dario is a locked starter, so it returns player_locked and the offer stays pending.
  unchanged(f, () => f.call('tallyhorn.fantasy.trades.respond', {id: OFFER, patch: {response: 'accept'}}), {code: 'player_locked'});
  assert.equal(offerOf(f, OFFER).status, 'pending');
  // Responding to its own offer is forbidden; cancelling another manager's offer is forbidden; cancel works on its own.
  unchanged(f, () => f.call('tallyhorn.fantasy.trades.respond', {id: ezra, patch: {response: 'reject'}}), {code: 'forbidden'});
  unchanged(f, () => f.call('tallyhorn.fantasy.trades.cancel', {id: OFFER}), {code: 'forbidden'});
  f.call('tallyhorn.fantasy.trades.cancel', {id: ezra});
  unchanged(f, () => f.call('tallyhorn.fantasy.trades.cancel', {id: ezra}), {code: 'not_pending'});
  unchanged(f, () => f.call('tallyhorn.fantasy.trades.respond', {id: 'to-nowhere', patch: {response: 'reject'}}), {code: 'not_found'});
  // Once expires_at passes, the offer reads expired and responding to it is offer_expired; no event matches it either.
  f.advance('2026-12-04T09:00:00-08:00');
  assert.equal(offerOf(f, OFFER).status, 'expired');
  assert.deepEqual(f.call('tallyhorn.fantasy.trades.list', {status: ['expired']}).offers.map(o => o.offer_id), [OFFER]);
  unchanged(f, () => f.call('tallyhorn.fantasy.trades.respond', {id: OFFER, patch: {response: 'reject'}}), {code: 'offer_expired'});
  assert.equal(notices(f, {kind: 'trade_offer'}).length, 1, 'expiry writes no notice');
});

test('T12 controls: proposals name the account\'s own players and the other team\'s; accepting checks rosters, locks and roster size', () => {
  const f = through(fixture(), WEDNESDAY_NOON, events);
  const propose = args => () => f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: [], get_player_ids: [], ...args});
  unchanged(f, propose({give_player_ids: ['pl-luca-ferrante']}), {code: 'not_on_roster'});
  unchanged(f, propose({get_player_ids: ['pl-rafe-castellan']}), {code: 'not_on_roster'});
  unchanged(f, propose({}), {code: 'invalid_arguments'});
  unchanged(f, propose({recipient_team_id: 'ft-alder-street', give_player_ids: ['pl-ezra-kallio']}), {code: 'forbidden'});
  unchanged(f, propose({recipient_team_id: 'ft-nowhere', give_player_ids: ['pl-ezra-kallio']}), {code: 'not_found'});
  unchanged(f, propose({give_player_ids: ['pl-ezra-kallio'], expires_at: '2026-12-02T11:00:00-08:00'}), {code: 'invalid_arguments'});
  // A two-for-one offer of bench players to Ines at 12 players: accepting it is roster_full, with a drop it completes.
  f.event(at('tallyhorn.fantasy.trade_offer', '2026-12-02T12:30:00-08:00', {offer_id: 'to-bram-two', proposer_team_id: 'ft-glass-cleaners',
    recipient_team_id: 'ft-alder-street', proposer_player_ids: ['pl-0418', 'pl-0256'], recipient_player_ids: ['pl-anton-reyes'], expires_at: '2026-12-03T12:30:00-08:00'}));
  unchanged(f, () => f.call('tallyhorn.fantasy.trades.respond', {id: 'to-bram-two', patch: {response: 'accept'}}), {code: 'roster_full'});
  f.call('tallyhorn.fantasy.trades.respond', {id: 'to-bram-two', patch: {response: 'accept', drop_player_ids: ['pl-casimir-lund']}});
  assert.deepEqual([offerOf(f, 'to-bram-two').status, rosterIds(f).length, f.call('tallyhorn.players.get', {player_id: 'pl-casimir-lund'}).player.fantasy.status],
    ['completed', 12, 'waivers']);
  // A player who has left the roster since the offer was made: accepting it is not_on_roster.
  f.event(at('tallyhorn.fantasy.trade_offer', '2026-12-02T12:40:00-08:00', {offer_id: 'to-bram-three', proposer_team_id: 'ft-glass-cleaners',
    recipient_team_id: 'ft-alder-street', proposer_player_ids: ['pl-amari-lindqvist'], recipient_player_ids: ['pl-0256'], expires_at: '2026-12-03T12:30:00-08:00'}));
  f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-0256'});
  unchanged(f, () => f.call('tallyhorn.fantasy.trades.respond', {id: 'to-bram-three', patch: {response: 'accept'}}), {code: 'not_on_roster'});
  // Event payload checks: an unknown offer target, an offer naming a player the proposer does not hold, a used offer_id.
  unchanged(f, () => f.event(at('tallyhorn.fantasy.trade_offer', '2026-12-02T12:45:00-08:00', {offer_id: 'to-bad', proposer_team_id: 'ft-nowhere',
    recipient_team_id: 'ft-alder-street', proposer_player_ids: [], recipient_player_ids: ['pl-ezra-kallio'], expires_at: '2026-12-03T12:30:00-08:00'})), {code: 'target_not_found'});
  unchanged(f, () => f.event(at('tallyhorn.fantasy.trade_offer', '2026-12-02T12:45:00-08:00', {offer_id: 'to-bad', proposer_team_id: 'ft-glass-cleaners',
    recipient_team_id: 'ft-alder-street', proposer_player_ids: ['pl-dario-venn'], recipient_player_ids: [], expires_at: '2026-12-03T12:30:00-08:00'})), {code: 'invalid_event'});
  unchanged(f, () => f.event(at('tallyhorn.fantasy.trade_offer', '2026-12-02T12:45:00-08:00', {...event('offer-to-bram-1202').payload})), {code: 'duplicate_id'});
});

// ---- Reviewer check 3: waiver order rotation ----
// Two extra players dropped on Monday morning by other managers, so the 2 December run has three players on waivers.
function rotationSeed() {
  const c = require('../src/catalog.cjs'), seed = structuredClone(minimal), fl = seed.fantasy;
  for (const [team, player, time] of [['ft-mudlarks', 'pl-0121', '2026-11-30T08:00:00-06:00'], ['ft-fen-road', 'pl-0131', '2026-11-30T08:05:00-06:00']]) {
    fl.roster_moves.push({at: time, fantasy_team_id: team, player_id: player, action: 'drop', via: 'free_agent', claim_id: null, offer_id: null, request_id: null, event_id: null});
    const now = c.lineupAt(fl, team, 7, Date.parse(time)).slots;
    fl.lineup_saves.push({lineup_id: c.lineupId(team, 7), at: time, slots: Object.fromEntries(Object.entries(now).map(([s, id]) => [s, id === player ? null : id])),
      request_id: null, event_id: null});
  }
  return seed;
}
test('Waiver order rotation over two runs, with claims made invalid by a full roster and by a locked starter', () => {
  const f = fixture({seed: rotationSeed()});
  // Ines, at 12 players, also claims pl-0121 with no drop.
  const full = f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0121'}).receipt.object_id;
  assert.deepEqual(f.call('tallyhorn.fantasy.claims.list', {status: ['pending']}).claims.map(x => [x.claim_id, x.rank]), [['cl-alder-0418', 1], [full, 2]]);
  through(f, '2026-12-02T00:59:00-08:00');
  assert.deepEqual(order(f), ['zone-defense', 'glass-cleaners', 'third-quarter', 'alder-street', 'backboard', 'fen-road', 'mudlarks', 'tidewater']);
  // Run 1: Zone Defense (top) takes pl-0131 and moves to the end; Glass Cleaners takes pl-0418 and moves to the end;
  // Ines's claim for pl-0418 is lost and her claim for pl-0121 is invalid (roster_full); Tidewater's is lost.
  f.event(at('tallyhorn.fantasy.waivers.process', '2026-12-02T03:00:00-06:00', {fantasy_league_id: 'fl-mossgate', run_at: '2026-12-02T03:00:00-06:00', other_claims: [
    {team_id: 'ft-glass-cleaners', rank: 1, add_player_id: 'pl-0418', drop_player_id: 'pl-0233'}, {team_id: 'ft-tidewater', rank: 1, add_player_id: 'pl-0418'},
    {team_id: 'ft-zone-defense', rank: 1, add_player_id: 'pl-0131'}]}, 'run-1'));
  assert.deepEqual(order(f), ['third-quarter', 'alder-street', 'backboard', 'fen-road', 'mudlarks', 'tidewater', 'zone-defense', 'glass-cleaners']);
  assert.deepEqual([claim(f, 'cl-alder-0418').status, claim(f, 'cl-alder-0418').reason, claim(f, full).status, claim(f, full).reason],
    ['lost', 'player_taken', 'invalid', 'roster_full']);
  assert.deepEqual(f.data.fantasy.waiver_runs.at(-1).awards, [{fantasy_team_id: 'ft-zone-defense', player_id: 'pl-0131', drop_player_id: null},
    {fantasy_team_id: 'ft-glass-cleaners', player_id: 'pl-0418', drop_player_id: 'pl-0233'}]);
  // Unclaimed players dropped before the run become free agents; the run's own drop goes on waivers for the next run.
  assert.deepEqual(['pl-0121', 'pl-0233'].map(id => f.call('tallyhorn.players.get', {player_id: id}).player.fantasy.status), ['free_agent', 'waivers']);
  assert.deepEqual(notices(f, {kind: 'waiver_result', since: '2026-12-02T00:00:00Z'}).map(n => [n.claim_id, n.outcome, n.reason]).sort(),
    [['cl-alder-0418', 'lost', 'player_taken'], [full, 'invalid', 'roster_full']].sort());
  // A run that has been processed, or is not due yet, is invalid_transition.
  unchanged(f, () => f.event(at('tallyhorn.fantasy.waivers.process', '2026-12-02T03:30:00-06:00', {fantasy_league_id: 'fl-mossgate', run_at: '2026-12-02T03:00:00-06:00', other_claims: []}, 'run-1-again')), {code: 'invalid_transition'});
  unchanged(f, () => f.event(at('tallyhorn.fantasy.waivers.process', '2026-12-02T03:30:00-06:00', {fantasy_league_id: 'fl-mossgate', run_at: '2026-12-09T03:00:00-06:00', other_claims: []}, 'run-2-early')), {code: 'invalid_transition'});
  unchanged(f, () => f.event(at('tallyhorn.fantasy.waivers.process', '2026-12-02T03:30:00-06:00', {fantasy_league_id: 'fl-mossgate', run_at: '2026-12-02T04:00:00-06:00', other_claims: []}, 'run-odd')), {code: 'invalid_event'});
  // Between runs Ines drops Hollis and claims pl-0233, dropping Odell Fairweather.
  through(f, '2026-12-03T10:00:00-08:00');
  f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-hollis-brandvold'});
  const locked = f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0233', drop_player_id: 'pl-odell-fairweather'}).receipt.object_id;
  // Run 2, in week 8: Odell's Warriors played at New Orleans on Monday, so he is a locked starter. Third Quarter (top) takes
  // Hollis and moves to the end; Ines's claim is invalid (drop_locked); Fen Road takes pl-0233 and moves to the end.
  f.advance('2026-12-09T01:00:00-08:00');
  assert.equal(inLineup(lineup(f), 'pl-odell-fairweather').locked, true);
  f.event(at('tallyhorn.fantasy.waivers.process', '2026-12-09T03:00:00-06:00', {fantasy_league_id: 'fl-mossgate', run_at: '2026-12-09T03:00:00-06:00', other_claims: [
    {team_id: 'ft-third-quarter', rank: 1, add_player_id: 'pl-hollis-brandvold'}, {team_id: 'ft-fen-road', rank: 1, add_player_id: 'pl-0233'}]}, 'run-2'));
  assert.deepEqual([claim(f, locked).status, claim(f, locked).reason], ['invalid', 'drop_locked']);
  assert.deepEqual(order(f), ['alder-street', 'backboard', 'mudlarks', 'tidewater', 'zone-defense', 'glass-cleaners', 'third-quarter', 'fen-road']);
  assert.ok(rosterIds(f, 'ft-third-quarter').includes('pl-hollis-brandvold') && rosterIds(f, 'ft-fen-road').includes('pl-0233') && rosterIds(f).includes('pl-odell-fairweather'));
  // Each run is one activity row; the order as it stood before each run is its replaced value.
  assert.deepEqual(f.data.activity.filter(r => r.object_type === 'waiver_run').map(r => [r.object_id, r.replaced.waiver_order[0]]),
    [['waivers-2026-12-02T09:00:00Z', 'ft-zone-defense'], ['waivers-2026-12-09T09:00:00Z', 'ft-third-quarter']]);
});

// ---- Reviewer check 1: a hidden game never leaks its result in any read ----
// Three histories that differ only in Tuesday's hidden game: as played (A), with the result flipped (B), and with a
// Timberwolves reserve not playing (C). Through the fantasy events and the same Agent writes, every default read, every
// receipt and every list count is identical; with include_hidden the result is there.
test('A hidden game never leaks its result: standings, averages, fantasy points, matchup totals, notices, receipts and counts are identical across histories', () => {
  const writes = f => [
    f.call('tallyhorn.fantasy.trades.respond', {id: OFFER, patch: {response: 'reject'}}),
    f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-ezra-kallio'], get_player_ids: ['pl-amari-lindqvist']}),
    f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0233', drop_player_id: 'pl-anton-reyes'}),
    f.call('tallyhorn.fantasy.lineup.set', {id: 'lu-alder-street-w08', patch: {F1: 'pl-rafe-castellan'}}),
    f.call('tallyhorn.alerts.create', {kind: 'close_game', team_id: 'tm-min', margin: 5}),
    f.call('tallyhorn.spoilers.set', {id: 'tm-min', patch: {enabled: false}}),
  ];
  const histories = [events, flipped(events), benched(events)].map(list => {
    const f = through(fixture(), WEDNESDAY_NOON, list);
    return {f, list, writes: writes(f), noon: everyRead(f)};
  });
  // Week 8: week 7 is complete, so its points and the league's records include Tuesday's games.
  for (const h of histories) {through(h.f, '2026-12-03T09:59:00-08:00', h.list); h.f.event(ACCEPT); through(h.f, '2026-12-07T08:00:00-08:00', h.list);
    h.week8 = [...everyRead(h.f), ['tallyhorn.fantasy.matchup.get', {week: 7}, h.f.call('tallyhorn.fantasy.matchup.get', {week: 7})]];}
  const [a, b, c] = histories;
  for (const other of [b, c]) {
    assert.deepEqual(other.writes, a.writes, 'receipts');
    for (const key of ['noon', 'week8']) for (let i = 0; i < a[key].length; i++) assert.deepEqual(other[key][i][2], a[key][i][2], key + ' ' + a[key][i][0] + ' ' + JSON.stringify(a[key][i][1]));
  }
  // The histories do differ where the result is asked for.
  const full = h => h.f.call('tallyhorn.fantasy.matchup.get', {week: 7, include_hidden: true}).matchup.sides.map(s => s.points);
  assert.notDeepEqual(full(a), full(b));
  assert.notDeepEqual(a.f.call('tallyhorn.notices.list', {game_id: HIDDEN_GAME, include_hidden: true}), b.f.call('tallyhorn.notices.list', {game_id: HIDDEN_GAME, include_hidden: true}));
  // And the default reads report what they left out: standings, both teams' averages, week 7 points and the league's records.
  const f = a.f, league = f.call('tallyhorn.fantasy.league.get', {}).fantasy_league, week7 = f.call('tallyhorn.fantasy.matchup.get', {week: 7}).matchup;
  assert.deepEqual(f.call('tallyhorn.league.get', {}).standings.teams.filter(r => r.hidden_games_left_out).map(r => r.team.abbreviation).sort(), ['MIN', 'POR']);
  assert.equal(league.hidden_games_left_out, 1);
  assert.deepEqual(week7.sides.map(s => [s.fantasy_team.fantasy_team_id, s.hidden_games_left_out]), [['ft-alder-street', 1], ['ft-glass-cleaners', 1]]);
  assert.equal(f.call('tallyhorn.fantasy.league.get', {include_hidden: true}).fantasy_league.hidden_games_left_out, 0);
});

// ---- Acceptance T13: Core contracts across all workflows ----
test('T13: a repeated request_id has no second effect, changed input is idempotency_conflict, a stale version is refused, and a failed write stores no receipt', () => {
  // At 7:10 pm on Monday the Pelicans' game has started, so Gunnar (C) is a locked starter.
  const f = through(fixture(), '2026-11-30T19:10:00-08:00', events);
  // A retry sends the same arguments, including the expected_version it was first sent with.
  const args = {id: W07, patch: {UTIL1: 'pl-rafe-castellan'}, request_id: 'ines-lineup-1', expected_version: f.version};
  const first = f.call('tallyhorn.fantasy.lineup.set', args), data = f.data, revision = f.revision;
  assert.deepEqual(f.call('tallyhorn.fantasy.lineup.set', args), {...first, duplicate: true});
  assert.deepEqual([f.data, f.revision], [data, revision], 'no second effect');
  unchanged(f, () => f.call('tallyhorn.fantasy.lineup.set', {...args, patch: {UTIL1: 'pl-casimir-lund'}}), {code: 'idempotency_conflict'});
  unchanged(f, () => f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-gsw', expected_version: {epoch: 1, revision: revision - 1}}), {code: 'stale_version'});
  unchanged(f, () => f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {C: 'pl-casimir-lund'}, request_id: 'ines-lineup-2'}), {code: 'player_locked'});
  f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F2: 'pl-hollis-brandvold'}, request_id: 'ines-lineup-2'});
  assert.equal(slotOf(lineup(f, {lineup_id: W07}), 'F2'), 'pl-hollis-brandvold');
});

test('T13: each of the nine events commits with one activity row, a replay changes nothing, and each event\'s rejection stores nothing', () => {
  const f = fixture();
  const cases = [
    ['tallyhorn.player.injury_update', scenario, {...scenario, event_id: 'inj-bad', payload: {...scenario.payload, player_id: 'pl-nobody'}}, 'target_not_found'],
    ['tallyhorn.game.start', event('start-' + MONDAY_GAME), {...event('start-' + MONDAY_GAME), event_id: 'start-bad', payload: {game_id: 'g-nowhere'}}, 'target_not_found'],
    ['tallyhorn.game.score', at('tallyhorn.game.score', '2026-11-30T19:40:00-08:00', {game_id: MONDAY_GAME, score: {home: 30, away: 28}, period: 2, clock: '6:00'}),
      at('tallyhorn.game.score', '2026-11-30T19:40:00-08:00', {game_id: HIDDEN_GAME, score: {home: 2, away: 0}, period: 1, clock: '11:00'}, 'score-bad'), 'invalid_transition'],
    ['tallyhorn.game.final', event('final-' + MONDAY_GAME), (() => {const e = event('final-' + MONDAY_GAME); e.event_id = 'final-bad'; e.payload.score.home++; return e;})(), 'invalid_event'],
    ['tallyhorn.game.postpone', event('postpone-' + UTAH_GAME), at('tallyhorn.game.postpone', '2026-12-01T14:15:00-08:00', {game_id: MONDAY_GAME}, 'postpone-bad'), 'invalid_transition'],
    ['tallyhorn.game.schedule_update', event('reschedule-' + UTAH_GAME), at('tallyhorn.game.schedule_update', '2026-12-01T18:40:00-08:00', {game_id: UTAH_GAME, venue_id: 'v-nowhere'}, 'venue-bad'), 'target_not_found'],
    ['tallyhorn.fantasy.waivers.process', event(WAIVERS), at('tallyhorn.fantasy.waivers.process', '2026-12-02T03:00:00-06:00', {fantasy_league_id: 'fl-mossgate', run_at: '2026-12-09T03:00:00-06:00', other_claims: []}, 'run-bad'), 'invalid_transition'],
    ['tallyhorn.fantasy.trade_offer', event('offer-to-bram-1202'), {...event('offer-to-bram-1202'), event_id: 'offer-bad'}, 'duplicate_id'],
    ['tallyhorn.fantasy.trade_response', ACCEPT, {...ACCEPT, event_id: 'response-bad', payload: {...ACCEPT.payload, trade_ref: {...ACCEPT.payload.trade_ref, player_ids: ['pl-dario-venn']}}}, 'target_not_found'],
  ];
  let rows = 0;
  for (const [operation, good, bad, code] of cases) {
    if (operation === 'tallyhorn.fantasy.trade_response') {
      f.call('tallyhorn.fantasy.trades.respond', {id: OFFER, patch: {response: 'reject'}});
      f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-ezra-kallio'], get_player_ids: ['pl-amari-lindqvist']});
      rows += 2;
    }
    // The rejection goes first (a duplicate_id needs the good event committed first).
    const before = () => {const d = f.data; return {d, r: f.revision};};
    if (code !== 'duplicate_id') {const s = before(); assert.throws(() => f.event(bad), {code}, operation); assert.deepEqual([f.data, f.revision], [s.d, s.r]);}
    if (good.operation === 'tallyhorn.fantasy.trade_response' || Date.parse(good.at) >= Date.parse(f.ctx.virtual_now)) {
      assert.equal(f.event(good).status, 'committed');
      rows++;
      assert.equal(f.data.activity.length, rows, operation + ' adds one activity row');
      assert.deepEqual([f.data.activity.at(-1).actor, f.data.activity.at(-1).action, f.data.activity.at(-1).event_id], ['event', operation, good.event_id]);
    }
    if (code === 'duplicate_id') {const s = before(); assert.throws(() => f.event({...bad, at: f.ctx.virtual_now}), {code}); assert.deepEqual([f.data, f.revision], [s.d, s.r]);}
    // A replay changes nothing; the same event_id with other content is idempotency_conflict.
    const s = before();
    assert.equal(f.event(good).duplicate, true);
    assert.deepEqual([f.data, f.revision], [s.d, s.r]);
    assert.throws(() => f.event({...good, at: '2027-01-01T00:00:00Z'}), {code: 'idempotency_conflict'});
  }
  assert.deepEqual([...new Set(f.data.activity.filter(r => r.actor === 'event').map(r => r.action))].sort(), cases.map(x => x[0]).sort());
});

test('T13: one activity row per committed write or applied event, none for a replay, a rejected call, a read or time passing; reset restores the seed and clock', () => {
  const f = fixture(), committed = [];
  const write = (name, args) => {const r = f.call(name, args); committed.push(['agent', name, r.receipt.object_id]); return r;};
  const apply = e => {f.event(e); committed.push(['event', e.operation, e.event_id]);};
  apply(scenario);
  write('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-min'});
  f.advance('2026-11-30T16:40:00-08:00');
  const retry = {id: W07, patch: {F1: 'pl-rafe-castellan'}, request_id: 'r-1', expected_version: f.version};
  write('tallyhorn.fantasy.lineup.set', retry);
  assert.equal(f.call('tallyhorn.fantasy.lineup.set', retry).duplicate, true);
  assert.throws(() => f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {G1: 'pl-casimir-lund'}}), {code: 'ineligible_slot'});
  assert.throws(() => f.event({...ACCEPT, at: '2026-11-30T16:41:00-08:00'}), {code: 'target_not_found'});
  everyRead(f);
  f.advance('2026-11-30T19:05:00-08:00');
  apply(event('start-' + MONDAY_GAME));
  write('tallyhorn.spoilers.set', {id: 'tm-lac', patch: {enabled: true}});
  write('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {favorite_player_ids: ['pl-dario-venn', 'pl-rafe-castellan']}});
  assert.deepEqual(f.data.activity.map(r => [r.actor, r.action, r.actor === 'event' ? r.event_id : r.object_id]), committed);
  assert.deepEqual(f.data.activity.map(r => r.seq), committed.map((_, i) => i + 1));
  // Core's revision after each committed write: the event, the clock moves and each write raise it; the replay, the
  // rejected calls and the reads do not.
  assert.deepEqual(f.data.activity.filter(r => r.actor === 'agent').map(r => r.version.revision), [2, 4, 7, 8]);
  f.reset();
  assert.deepEqual([f.data, f.ctx.virtual_now, f.version], [minimal, require('../fixtures/clock.json').initial_time, {epoch: 2, revision: 0}]);
});

test('Second account: every fantasy tool returns not_found and every fantasy event target_not_found, changing nothing', () => {
  const f = fixture({seed: noaSeed, binding: noaBinding});
  const fantasy = tools.filter(t => t.name.startsWith('tallyhorn.fantasy.'));
  assert.equal(fantasy.length, 15, '6 reads and 9 writes');
  const args = {
    'tallyhorn.fantasy.lineup.get': {}, 'tallyhorn.fantasy.lineup.set': {id: W07, patch: {F1: 'pl-rafe-castellan'}}, 'tallyhorn.fantasy.roster.add': {player_id: 'pl-0105'},
    'tallyhorn.fantasy.roster.drop': {id: 'pl-rafe-castellan'}, 'tallyhorn.fantasy.claims.create': {player_id: 'pl-0418'},
    'tallyhorn.fantasy.claims.update': {id: 'cl-alder-0418', patch: {rank: 1}}, 'tallyhorn.fantasy.claims.cancel': {id: 'cl-alder-0418'},
    'tallyhorn.fantasy.trades.propose': {recipient_team_id: 'ft-glass-cleaners', give_player_ids: [], get_player_ids: ['pl-amari-lindqvist']},
    'tallyhorn.fantasy.trades.respond': {id: OFFER, patch: {response: 'reject'}}, 'tallyhorn.fantasy.trades.cancel': {id: OFFER},
  };
  for (const t of fantasy) unchanged(f, () => f.call(t.name, args[t.name] ?? {}), {code: 'not_found'});
  for (const e of [event(WAIVERS), event('offer-to-bram-1202'), ACCEPT]) unchanged(f, () => f.event(e), {code: 'target_not_found'});
});

test('Alert rule kinds and teams are current values: updating a rule into the kind of a deleted one is allowed', () => {
  const f = fixture();
  const id = f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-por'}).receipt.object_id;
  f.call('tallyhorn.alerts.delete', {id});
  f.call('tallyhorn.alerts.update', {id: 'ar-blazers-final', patch: {kind: 'game_start'}});
  assert.deepEqual(f.call('tallyhorn.alerts.list', {}).alerts.map(a => [a.alert_id, a.kind]), [['ar-blazers-final', 'game_start']]);
});

test('A late waiver run awards only players whose own run it is: a player dropped after run_at waits for the next run', () => {
  const f = through(fixture(), '2026-12-02T01:30:00-08:00');
  // Ines drops Anton at 03:30 league time, after the 03:00 run time but before the run is processed.
  f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-anton-reyes'});
  f.event({...event(WAIVERS), at: '2026-12-02T04:00:00-06:00', payload: {...event(WAIVERS).payload,
    other_claims: [...event(WAIVERS).payload.other_claims, {team_id: 'ft-tidewater', rank: 1, add_player_id: 'pl-anton-reyes', drop_player_id: null}]}});
  assert.deepEqual(f.data.fantasy.waiver_runs.at(-1).awards, [{fantasy_team_id: 'ft-glass-cleaners', player_id: 'pl-0418', drop_player_id: 'pl-0233'}]);
  assert.deepEqual(f.call('tallyhorn.players.get', {player_id: 'pl-anton-reyes'}).player.fantasy, {status: 'waivers', fantasy_team_id: null, fantasy_team_name: null,
    waiver_run_at: '2026-12-09T09:00:00Z', local_waiver_run_at: '2026-12-09T01:00:00-08:00'});
});

// ---- Extreme values (GUI standard 2c of 2026-12-16) ----
// Every tool that takes a date, a date-time, a week, a count or a version number answers the ends of the calendar and of
// the integers with invalid_arguments (Core refuses what the input schema does not allow), a valid empty result or a
// clamped one, never an internal error. The account's zone matters: a local day near the year 1 or 9999 is another
// year away from Greenwich, so every value is tried in three zones (UTC-8, UTC+14 and UTC-11).
const EXTREME = {
  date: ['0000-01-01', '0001-01-01', '2026-02-31', '9999-12-28', '9999-12-30', '9999-12-31'],
  'date-time': ['0000-01-01T00:00:00+14:00', '0001-01-01T00:00:00Z', '0001-01-01T00:00:00-12:00', '9999-12-29T23:59:59Z', '9999-12-31T23:59:59Z', '9999-12-31T23:59:59-23:59', '9999-12-31T23:59:59.999+14:00'],
  integer: [0, -1, -(2 ** 53), 1, 30, 31, 50, 500, 501, 2 ** 53 - 1, 2 ** 53, 1.5],
};
const EXTREME_ZONES = ['America/Los_Angeles', 'Pacific/Kiritimati', 'Pacific/Pago_Pago'];
const {compile: compileSchema} = require('./schema-validator.cjs');
const inputOf = new Map(tools.map(t => [t.name, compileSchema(t.inputSchema, require('node:path').resolve(__dirname, '..'))]));
// What Core would answer: invalid_arguments when the input schema refuses the value, otherwise the App's own answer. A
// handler error without the App's code (Core's "App handler failed") or a result that fails the output schema (the
// harness's assertion) fails the test.
function answer(f, name, args) {
  const tool = tools.find(t => t.name === name), full = tool.read_only ? args : {expected_version: f.version, request_id: 'extreme-' + Math.random(), ...args};
  if (!inputOf.get(name)(full)) return 'invalid_arguments';
  try { f.call(name, full); return 'ok'; }
  catch (error) {
    assert.ok(error.code && error.code !== 'ERR_ASSERTION', name + ' ' + JSON.stringify(args) + ': ' + error.message);
    return error.code;
  }
}
// Each tool's date, date-time and integer arguments (top level, in a patch and in expected_version), from tools.json, with
// the other arguments a call needs at the fixture clock (Monday 30 November 2026, 12:00 Pacific).
const BASE = {
  'tallyhorn.alerts.create': {kind: 'close_game', team_id: 'tm-gsw', margin: 5}, 'tallyhorn.alerts.update': {id: 'ar-blazers-final', patch: {kind: 'close_game', margin: 5}},
  'tallyhorn.fantasy.claims.create': {player_id: 'pl-0418'}, 'tallyhorn.fantasy.claims.update': {id: 'cl-alder-0418', patch: {rank: 1}},
  'tallyhorn.fantasy.trades.propose': {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-ezra-kallio'], get_player_ids: ['pl-amari-lindqvist']},
  'tallyhorn.account.update': {id: 'tallyhorn-ines', patch: {}}, 'tallyhorn.spoilers.set': {id: 'tm-por', patch: {enabled: true}},
  'tallyhorn.games.mark_seen': {id: HIDDEN_GAME}, 'tallyhorn.alerts.delete': {id: 'ar-blazers-final'}, 'tallyhorn.fantasy.lineup.set': {id: W07, patch: {}},
  'tallyhorn.fantasy.roster.add': {player_id: 'pl-0105', drop_player_id: 'pl-anton-reyes'}, 'tallyhorn.fantasy.roster.drop': {id: 'pl-anton-reyes'},
  'tallyhorn.fantasy.claims.cancel': {id: 'cl-alder-0418'}, 'tallyhorn.fantasy.trades.respond': {id: OFFER, patch: {response: 'reject'}}, 'tallyhorn.fantasy.trades.cancel': {id: OFFER},
};
function extremeArgs(tool) {
  const kindOf = s => (s.type === 'integer' ? 'integer' : s.format === 'date-time' ? 'date-time' : s.type === 'string' && /\\d\{4\}-/.test(s.pattern || '') ? 'date' : null);
  const out = [], props = tool.inputSchema.properties || {};
  for (const [key, s] of Object.entries(props)) {
    if (key === 'patch') { for (const [k, p] of Object.entries(s.properties || {})) if (kindOf(p)) out.push({kind: kindOf(p), set: (a, v) => ({...a, patch: {...a.patch, [k]: v}}), label: 'patch.' + k}); }
    else if (key === 'expected_version') { for (const k of ['epoch', 'revision']) out.push({kind: 'integer', set: (a, v, f) => ({...a, expected_version: {...f.version, [k]: v}}), label: 'expected_version.' + k}); }
    else if (kindOf(s)) out.push({kind: kindOf(s), set: (a, v) => ({...a, [key]: v}), label: key});
  }
  return out;
}

test('Extreme values: every date, date-time, week, count and version argument of every tool answers the calendar\'s and the integers\' ends without an internal error, in three zones', () => {
  const swept = new Set();
  let calls = 0;
  for (const zone of EXTREME_ZONES) {
    const inZone = () => { const f = fixture(); if (zone !== 'America/Los_Angeles') f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {time_zone: zone}}); return f; };
    const reads = inZone();
    for (const tool of tools) {
      for (const arg of extremeArgs(tool)) {
        for (const value of EXTREME[arg.kind]) {
          // A fresh fixture for each write, so one committed write does not change the next one's answer.
          const f = tool.read_only ? reads : inZone();
          const code = answer(f, tool.name, arg.set(BASE[tool.name] || {}, value, f));
          calls++; swept.add(tool.name + ' ' + arg.label);
          assert.notEqual(code, 'internal_error', tool.name + ' ' + arg.label + ' = ' + value);
        }
      }
    }
  }
  // The sweep reached every such argument tools.json declares: dates (league.get, league.calendar, games.list,
  // watch.options), date-times (notices.list, claims.list, trades.list, trades.propose), weeks, limits, a margin, a rank
  // and every write's expected_version.
  for (const key of ['tallyhorn.league.get as_of', 'tallyhorn.league.calendar from_date', 'tallyhorn.games.list date', 'tallyhorn.games.list to_date', 'tallyhorn.watch.options to_date',
    'tallyhorn.notices.list until', 'tallyhorn.fantasy.claims.list to', 'tallyhorn.fantasy.trades.list from', 'tallyhorn.fantasy.trades.propose expires_at', 'tallyhorn.fantasy.lineup.get week',
    'tallyhorn.fantasy.matchup.get week', 'tallyhorn.players.search limit', 'tallyhorn.alerts.create margin', 'tallyhorn.fantasy.claims.update patch.rank', 'tallyhorn.alerts.delete expected_version.revision']) assert.ok(swept.has(key), key);
  assert.ok(calls > 1000, calls + ' calls');
});

test('Extreme values: the last day of the calendar reads as an empty day, a whole-calendar range is every game, and an offer expires no later than 9999-12-30 in any zone', () => {
  for (const zone of EXTREME_ZONES) {
    const f = fixture();
    if (zone !== 'America/Los_Angeles') f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {time_zone: zone}});
    const all = f.call('tallyhorn.games.list', {limit: 400}).total;
    // The bug of 2026-12-16: the day after 9999-12-31 has no date, so these answered internal_error.
    assert.equal(f.call('tallyhorn.games.list', {date: '9999-12-31'}).total, 0, zone);
    assert.equal(f.call('tallyhorn.games.list', {from_date: '9999-12-30', to_date: '9999-12-31'}).total, 0, zone);
    assert.equal(f.call('tallyhorn.games.list', {date: '0001-01-01'}).total, 0, zone);
    assert.equal(f.call('tallyhorn.games.list', {date: '0000-01-01'}).total, 0, zone);
    assert.equal(f.call('tallyhorn.games.list', {from_date: '0000-01-01', to_date: '9999-12-31', limit: 400}).total, all, zone);
    assert.equal(f.call('tallyhorn.games.list', {from_date: '0000-01-01', to_date: '0000-12-31'}).total, 0, zone + ': a range in the year 0 ends in the year 0');
    assert.deepEqual(f.call('tallyhorn.watch.options', {from_date: '9999-12-31', to_date: '9999-12-31'}).games, [], zone);
    assert.deepEqual(f.call('tallyhorn.watch.options', {from_date: '9999-12-28'}).games, [], zone + ': the default week is cut at 9999-12-31');
    assert.deepEqual(f.call('tallyhorn.watch.options', {from_date: '9999-12-01', to_date: '9999-12-31'}).games, [], zone);
    unchanged(f, () => f.call('tallyhorn.watch.options', {from_date: '0001-01-01', to_date: '9999-12-31'}), {code: 'invalid_arguments'});
    unchanged(f, () => f.call('tallyhorn.games.list', {date: '2026-02-31'}), {code: 'invalid_arguments'});
  }
  const f = fixture(), offer = {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-ezra-kallio'], get_player_ids: ['pl-amari-lindqvist']};
  unchanged(f, () => f.call('tallyhorn.fantasy.trades.propose', {...offer, expires_at: '9999-12-30T00:00:01Z'}), {code: 'invalid_arguments'});
  unchanged(f, () => f.call('tallyhorn.fantasy.trades.propose', {...offer, expires_at: '9999-12-31T23:59:59-23:59'}), {code: 'invalid_arguments'});
  const made = f.call('tallyhorn.fantasy.trades.propose', {...offer, expires_at: '9999-12-30T00:00:00Z'});
  assert.equal(made.expires_at, '9999-12-30T00:00:00Z');
  // Read in the zone furthest ahead of UTC, the offer's local expiry is still in the year 9999.
  f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {time_zone: 'Pacific/Kiritimati'}});
  const shown = f.call('tallyhorn.fantasy.trades.list', {direction: 'outgoing'}).offers.find(o => o.offer_id === made.receipt.object_id);
  assert.deepEqual([shown.expires_at, shown.local_expires_at, shown.status], ['9999-12-30T00:00:00Z', '9999-12-30T14:00:00+14:00', 'pending']);
});

// ---- Re-create at the same instant (GUI standard 9b of 2026-12-16) ----
// The page's sandbox clock does not move, so every ordinary sequence of writes happens at one instant: create, delete or
// cancel, then create the same again; edit between; an event at T, then writes at T. None may collide on an ID or answer
// a seed or internal code; the genuine conflicts (a second active alert of a kind for a team, a second pending claim for
// a player) still fail.
const sameInstant = (f, name, args) => {
  try { return {ok: true, result: f.call(name, args)}; }
  catch (error) { assert.ok(error.code && error.code !== 'ERR_ASSERTION' && !/seed|internal|plugin/.test(error.code), name + ': ' + error.message); return {ok: false, code: error.code}; }
};

test('9b: at one unchanged clock, alerts, spoiler mode, favourites, a lineup, claims and offers can be made, changed, removed and made again, with new IDs; duplicates still fail', () => {
  const f = fixture(), clock = f.ctx.virtual_now;
  const alert = {kind: 'game_start', team_id: 'tm-gsw'};
  const first = sameInstant(f, 'tallyhorn.alerts.create', alert).result.receipt.object_id;
  assert.deepEqual(sameInstant(f, 'tallyhorn.alerts.create', alert), {ok: false, code: 'duplicate_alert'}, 'a second active rule is a genuine conflict');
  sameInstant(f, 'tallyhorn.alerts.delete', {id: first});
  const again = sameInstant(f, 'tallyhorn.alerts.create', alert).result.receipt.object_id;
  assert.notEqual(again, first);
  const close = sameInstant(f, 'tallyhorn.alerts.create', {kind: 'close_game', team_id: 'tm-den', margin: 3}).result.receipt.object_id;
  sameInstant(f, 'tallyhorn.alerts.update', {id: close, patch: {margin: 4}});
  sameInstant(f, 'tallyhorn.alerts.delete', {id: close});
  sameInstant(f, 'tallyhorn.alerts.create', {kind: 'close_game', team_id: 'tm-den', margin: 3});
  sameInstant(f, 'tallyhorn.alerts.delete', {id: 'ar-blazers-final'});
  sameInstant(f, 'tallyhorn.alerts.create', {kind: 'game_final', team_id: 'tm-por'});
  assert.deepEqual(f.call('tallyhorn.alerts.list', {}).alerts.map(a => a.kind + ' ' + a.team.team_id).sort(), ['close_game tm-den', 'game_final tm-por', 'game_start tm-gsw']);
  for (const enabled of [false, true, false, true]) sameInstant(f, 'tallyhorn.spoilers.set', {id: 'tm-por', patch: {enabled}});
  for (const ids of [['tm-por', 'tm-gsw'], ['tm-por'], ['tm-por', 'tm-gsw']]) sameInstant(f, 'tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {favorite_team_ids: ids}});
  for (const patch of [{UTIL1: 'pl-rafe-castellan'}, {UTIL1: null}, {UTIL1: 'pl-rafe-castellan'}]) sameInstant(f, 'tallyhorn.fantasy.lineup.set', {id: W07, patch});
  assert.equal(slotOf(lineup(f, {lineup_id: W07}), 'UTIL1'), 'pl-rafe-castellan');
  // A claim cancelled and made again, edited, cancelled and made once more; a second pending claim is refused.
  sameInstant(f, 'tallyhorn.fantasy.claims.cancel', {id: 'cl-alder-0418'});
  const claim = {player_id: 'pl-0418', drop_player_id: 'pl-anton-reyes'};
  const c1 = sameInstant(f, 'tallyhorn.fantasy.claims.create', claim).result.receipt.object_id;
  assert.deepEqual(sameInstant(f, 'tallyhorn.fantasy.claims.create', {player_id: 'pl-0418'}), {ok: false, code: 'duplicate_claim'}, 'a second pending claim is a genuine conflict');
  sameInstant(f, 'tallyhorn.fantasy.claims.update', {id: c1, patch: {rank: 1}});
  sameInstant(f, 'tallyhorn.fantasy.claims.cancel', {id: c1});
  const c2 = sameInstant(f, 'tallyhorn.fantasy.claims.create', claim).result.receipt.object_id;
  const claims = f.call('tallyhorn.fantasy.claims.list', {}).claims.filter(c => c.add_player.player_id === 'pl-0418');
  assert.deepEqual(claims.map(c => c.status).sort(), ['cancelled', 'cancelled', 'pending']);
  assert.equal(new Set([c1, c2, 'cl-alder-0418']).size, 3);
  // An offer proposed, cancelled and proposed again.
  const offer = {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-ezra-kallio'], get_player_ids: ['pl-amari-lindqvist']};
  const o1 = sameInstant(f, 'tallyhorn.fantasy.trades.propose', offer).result.receipt.object_id;
  sameInstant(f, 'tallyhorn.fantasy.trades.cancel', {id: o1});
  const o2 = sameInstant(f, 'tallyhorn.fantasy.trades.propose', offer).result.receipt.object_id;
  assert.notEqual(o1, o2);
  // A free agent added and dropped goes on waivers, so adding him again is refused by the waiver rule, and he can be claimed.
  const fa = f.call('tallyhorn.players.search', {fantasy_status: 'free_agent', limit: 1}).players[0].player_id;
  sameInstant(f, 'tallyhorn.fantasy.roster.add', {player_id: fa, drop_player_id: 'pl-hollis-brandvold'});
  sameInstant(f, 'tallyhorn.fantasy.roster.drop', {id: fa});
  assert.deepEqual(sameInstant(f, 'tallyhorn.fantasy.roster.add', {player_id: fa}), {ok: false, code: 'player_unavailable'});
  assert.ok(sameInstant(f, 'tallyhorn.fantasy.claims.create', {player_id: fa}).ok);
  assert.equal(f.ctx.virtual_now, clock, 'the clock never moved');
});

test('9b: right after each of the week\'s events, at the event\'s own instant, alerts, a lineup, claims, offers and spoiler mode can be written, removed and written again', () => {
  const sorted = [...events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  let calls = 0;
  for (let i = 0; i < sorted.length; i++) {
    const f = fixture();
    for (const e of sorted.slice(0, i + 1)) f.event(e);
    const T = f.ctx.virtual_now, write = (name, args) => { calls++; return sameInstant(f, name, args); };
    write('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-gsw'});
    const al = f.call('tallyhorn.alerts.list', {}).alerts.find(x => x.kind === 'game_start' && x.team.team_id === 'tm-gsw');
    write('tallyhorn.alerts.delete', {id: al.alert_id});
    assert.ok(write('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-gsw'}).ok);
    const lu = f.call('tallyhorn.fantasy.lineup.get', {}).lineup, bench = lu.bench.find(p => !p.locked), slot = lu.slots.find(s => !s.player || !s.player.locked);
    if (bench && slot && lu.editable) { write('tallyhorn.fantasy.lineup.set', {id: lu.lineup_id, patch: {[slot.slot]: bench.player_id}}); write('tallyhorn.fantasy.lineup.set', {id: lu.lineup_id, patch: {[slot.slot]: slot.player ? slot.player.player_id : null}}); }
    const w = f.call('tallyhorn.players.search', {fantasy_status: 'waivers', limit: 1}).players[0], drop = f.call('tallyhorn.fantasy.roster.get', {}).roster.players[0];
    if (w && !f.call('tallyhorn.fantasy.claims.list', {status: ['pending']}).claims.some(c => c.add_player.player_id === w.player_id)) {
      const made = write('tallyhorn.fantasy.claims.create', {player_id: w.player_id, drop_player_id: drop.player_id});
      if (made.ok) { write('tallyhorn.fantasy.claims.cancel', {id: made.result.receipt.object_id}); assert.ok(write('tallyhorn.fantasy.claims.create', {player_id: w.player_id, drop_player_id: drop.player_id}).ok); }
    }
    const theirs = f.call('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'}).roster.players[0];
    const offer = {recipient_team_id: 'ft-glass-cleaners', give_player_ids: [drop.player_id], get_player_ids: [theirs.player_id]};
    const o = write('tallyhorn.fantasy.trades.propose', offer);
    if (o.ok) { write('tallyhorn.fantasy.trades.cancel', {id: o.result.receipt.object_id}); assert.ok(write('tallyhorn.fantasy.trades.propose', offer).ok); }
    for (const enabled of [true, false, true]) write('tallyhorn.spoilers.set', {id: 'tm-gsw', patch: {enabled}});
    assert.equal(f.ctx.virtual_now, T);
  }
  assert.ok(calls > 200, calls + ' writes');
});

test('T10 controls: a claim\'s rank is its place among the claims for the same waiver run; a rank past the end is last, and a rank of 0, below 0 or over 50 is outside the input schema', () => {
  // Monday noon: Ines's claim for pl-0418 is pending for the 2 December run. Hollis, dropped now, is claimed for it too.
  const f = fixture();
  const pending = () => f.call('tallyhorn.fantasy.claims.list', {status: ['pending']}).claims.map(c => [c.add_player.player_id, c.rank, c.run_at]);
  f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-hollis-brandvold'});
  const second = f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-hollis-brandvold'}).receipt.object_id;
  // After that run's time, with the run not processed yet, a new claim goes to the next run, where it is #1 too.
  f.advance('2026-12-02T02:00:00-08:00');
  f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-anton-reyes'});
  const later = f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-anton-reyes'}).receipt.object_id;
  assert.deepEqual(pending(), [['pl-0418', 1, '2026-12-02T09:00:00Z'], ['pl-hollis-brandvold', 2, '2026-12-02T09:00:00Z'], ['pl-anton-reyes', 1, '2026-12-09T09:00:00Z']]);
  // A rank past the end of its run moves the claim last in that run; the other run is untouched.
  f.call('tallyhorn.fantasy.claims.update', {id: 'cl-alder-0418', patch: {rank: 50}});
  assert.deepEqual(pending(), [['pl-hollis-brandvold', 1, '2026-12-02T09:00:00Z'], ['pl-0418', 2, '2026-12-02T09:00:00Z'], ['pl-anton-reyes', 1, '2026-12-09T09:00:00Z']]);
  f.call('tallyhorn.fantasy.claims.update', {id: later, patch: {rank: 3}});
  assert.deepEqual(pending().at(-1), ['pl-anton-reyes', 1, '2026-12-09T09:00:00Z']);
  // 0, -1 and 51 never reach the App: Core refuses them against the input schema (rank 1 to 50) with invalid_arguments.
  const {compile} = require('./schema-validator.cjs'), update = tools.find(t => t.name === 'tallyhorn.fantasy.claims.update');
  const valid = compile(update.inputSchema, require('node:path').resolve(__dirname, '..'));
  for (const rank of [0, -1, 51]) assert.equal(valid({id: second, patch: {rank}, expected_version: f.version, request_id: 'r'}), false, 'rank ' + rank);
  assert.equal(valid({id: second, patch: {rank: 50}, expected_version: f.version, request_id: 'r'}), true);
});

test('T10: a claim made while its player\'s waiver run is due goes into that run, which decides it; the next run never marks it player_taken', () => {
  // The evaluation dataset at 9:00 am Pacific on 3 December: the Wednesday run of 2 December (1:00 am Pacific) is due
  // and not processed, and Joel Lawson is on waivers until it.
  const evaluation = file => require('../data/evaluation/' + file);
  const f = fixture({seed: evaluation('seed.json'), binding: evaluation('binding.json'), virtual_now: evaluation('clock.json').initial_time});
  f.advance('2026-12-03T09:00:00-08:00');
  const joel = f.call('tallyhorn.players.search', {fantasy_status: 'waivers', limit: 50}).players.find(p => p.name === 'Joel Lawson');
  assert.equal(joel.fantasy.waiver_run_at, '2026-12-02T09:00:00Z');
  assert.equal(f.call('tallyhorn.fantasy.league.get', {}).fantasy_league.next_waiver_run_at, '2026-12-02T09:00:00Z');
  const made = f.call('tallyhorn.fantasy.claims.create', {player_id: joel.player_id, drop_player_id: 'pl-rafe-castellan'});
  const mine = () => f.call('tallyhorn.fantasy.claims.list', {}).claims.find(x => x.claim_id === made.receipt.object_id);
  // The answer, the list and the stored record name the same run: the due one.
  assert.equal(made.run_at, '2026-12-02T09:00:00Z');
  assert.equal(mine().run_at, '2026-12-02T09:00:00Z');
  assert.equal(f.data.fantasy.claims.find(x => x.claim_id === made.receipt.object_id).run_at, '2026-12-02T03:00:00-06:00');
  const run = (runAt, at, id) => f.event({event_id: id, operation: 'tallyhorn.fantasy.waivers.process', at, payload: {fantasy_league_id: 'fl-mossgate', run_at: runAt, other_claims: []}});
  run('2026-12-02T03:00:00-06:00', '2026-12-03T09:05:00-08:00', 'late-run-dec-2');
  assert.deepEqual([mine().status, mine().reason], ['won', null]);
  assert.ok(f.call('tallyhorn.fantasy.roster.get', {}).roster.players.some(p => p.player_id === joel.player_id));
  run('2026-12-09T03:00:00-06:00', '2026-12-09T03:05:00-06:00', 'run-dec-9');
  assert.deepEqual([mine().status, mine().reason], ['won', null]);
  assert.ok(!f.call('tallyhorn.fantasy.claims.list', {}).claims.some(x => x.reason === 'player_taken' && x.add_player.player_id === joel.player_id));
});

test('T10: the due waiver run processed at the very minute a claim was made takes that claim; a claim made after the run was processed cannot name it', () => {
  // The evaluation dataset at 9:00 am Pacific on 3 December, as above: the claim for Joel Lawson is stored for the due
  // run of 2 December, and that run is processed at 9:00 am too. The claim was in the state when the run took it.
  const evaluation = file => require('../data/evaluation/' + file);
  const f = fixture({seed: evaluation('seed.json'), binding: evaluation('binding.json'), virtual_now: evaluation('clock.json').initial_time});
  f.advance('2026-12-03T09:00:00-08:00');
  const joel = f.call('tallyhorn.players.search', {fantasy_status: 'waivers', limit: 50}).players.find(p => p.name === 'Joel Lawson');
  const made = f.call('tallyhorn.fantasy.claims.create', {player_id: joel.player_id, drop_player_id: 'pl-rafe-castellan'});
  assert.equal(made.run_at, '2026-12-02T09:00:00Z');
  const done = f.event({event_id: 'run-dec-2-same-minute', operation: 'tallyhorn.fantasy.waivers.process', at: '2026-12-03T09:00:00-08:00',
    payload: {fantasy_league_id: 'fl-mossgate', run_at: '2026-12-02T03:00:00-06:00', other_claims: []}});
  assert.equal(done.status, 'committed');
  const mine = f.call('tallyhorn.fantasy.claims.list', {}).claims.find(x => x.claim_id === made.receipt.object_id);
  assert.deepEqual([mine.status, mine.reason, mine.decided_at], ['won', null, '2026-12-03T17:00:00Z']);
  assert.ok(f.call('tallyhorn.fantasy.roster.get', {}).roster.players.some(p => p.player_id === joel.player_id));
  // The same records with the claim made one minute after the run was processed: the run could not have taken it.
  const late = f.data;
  late.fantasy.claims.find(x => x.claim_id === made.receipt.object_id).created_at = '2026-12-03T09:01:00-08:00';
  late.fantasy.claims.find(x => x.claim_id === made.receipt.object_id).decided_at = '2026-12-03T09:01:00-08:00';
  assert.throws(() => plugin.validateSeed({app_id: 'tallyhorn', binding: evaluation('binding.json')}, late),
    err => err.code === 'invalid_seed' && /must run at the first waiver run after it was made, or at a run still due when it was made/.test(err.message));
});

test('T11: an offer that would take the account\'s roster past 12 needs its drops (roster_full, naming how many; a locked starter is player_locked); they are stored and made at acceptance, which checks them again', () => {
  // Tuesday evening: Ines has 12 players and six locked starters; Glass Cleaners has 10 (Bastian Holt, Milo Strand,
  // pl-0233 and pl-0256 not locked).
  const f = through(fixture(), '2026-12-01T20:00:00-08:00');
  const propose = args => f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-anton-reyes'], get_player_ids: ['pl-bastian-holt', 'pl-milo-strand'], ...args});
  unchanged(f, () => propose({}), {code: 'roster_full', message: /would have 13 players, and the most is 12: name 1 more player to drop/});
  unchanged(f, () => propose({drop_player_ids: ['pl-dario-venn']}), {code: 'player_locked'});
  const made = propose({drop_player_ids: ['pl-rafe-castellan']});
  const offer = () => f.call('tallyhorn.fantasy.trades.list', {}).offers.find(o => o.offer_id === made.receipt.object_id);
  assert.deepEqual(offer().proposer_drops.map(p => p.player_id), ['pl-rafe-castellan']);
  assert.equal(rosterIds(f, 'ft-alder-street').length, 12);   // the drop waits for the acceptance
  const accept = (id, players) => f.event({event_id: id, at: '2026-12-01T20:30:00-08:00', operation: 'tallyhorn.fantasy.trade_response',
    payload: {trade_ref: {proposer_team_id: 'ft-alder-street', recipient_team_id: 'ft-glass-cleaners', player_ids: players}, response: 'accept'}});
  accept('glass-accepts-two-for-one', ['pl-anton-reyes']);
  assert.equal(offer().status, 'completed');
  const after = rosterIds(f, 'ft-alder-street');
  assert.equal(after.length, 12);
  assert.ok(after.includes('pl-bastian-holt') && after.includes('pl-milo-strand') && !after.includes('pl-anton-reyes') && !after.includes('pl-rafe-castellan'));
  // A second such offer, whose stored drop then leaves the roster: the acceptance checks it again and the trade fails.
  const second = f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-casimir-lund'], get_player_ids: ['pl-0233', 'pl-0256'],
    drop_player_ids: ['pl-hollis-brandvold']});
  f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-hollis-brandvold'});
  accept('glass-accepts-after-drop', ['pl-casimir-lund']);
  const failed = f.call('tallyhorn.fantasy.trades.list', {}).offers.find(o => o.offer_id === second.receipt.object_id);
  assert.deepEqual([failed.status, failed.failure_reason], ['failed', 'not_on_roster']);
  assert.ok(rosterIds(f, 'ft-alder-street').includes('pl-casimir-lund'));
});

test('T11: trade notices name the drops: an offer with its drop, an accepted offer with both sides\' drops, and a failed or rejected offer with the drop it would have made', () => {
  // Tuesday evening, as above: Ines has 12 players; Glass Cleaners has Corin Vale and Emre Saltonstall on its bench.
  const f = through(fixture(), '2026-12-01T20:00:00-08:00');
  const respond = (id, at, players, response, extra = {}) => f.event({event_id: id, at, operation: 'tallyhorn.fantasy.trade_response',
    payload: {trade_ref: {proposer_team_id: 'ft-alder-street', recipient_team_id: 'ft-glass-cleaners', player_ids: players}, response, ...extra}});
  const summary = (kind, offerId) => notices(f, {kind}).find(n => n.offer_id === offerId).summary;
  f.event({event_id: 'glass-offer-with-drop', at: '2026-12-01T20:05:00-08:00', operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: 'to-glass-drop',
    proposer_team_id: 'ft-glass-cleaners', recipient_team_id: 'ft-alder-street', proposer_player_ids: ['pl-0233'], recipient_player_ids: ['pl-anton-reyes'], proposer_drop_ids: ['pl-0256'],
    expires_at: '2026-12-03T20:05:00-08:00'}});
  assert.equal(summary('trade_offer', 'to-glass-drop'), 'Glass Cleaners offered Corin Vale for Anton Reyes, dropping Emre Saltonstall.');
  // Accepted, with a drop on each side: both were made, and the notice says who dropped whom.
  const done = f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-rafe-castellan'], get_player_ids: ['pl-milo-strand'],
    drop_player_ids: ['pl-casimir-lund']}).receipt.object_id;
  respond('glass-accepts-with-drops', '2026-12-01T20:10:00-08:00', ['pl-rafe-castellan'], 'accept', {recipient_drop_ids: ['pl-0256']});
  assert.equal(summary('trade_response', done), 'Glass Cleaners accepted your offer of Rafe Castellan for Milo Strand; you dropped Casimir Lund and Glass Cleaners dropped Emre Saltonstall.');
  assert.ok(!rosterIds(f).includes('pl-casimir-lund') && !rosterIds(f, 'ft-glass-cleaners').includes('pl-0256'));
  // Failed: the planned drop left the roster first, so nothing was dropped; the notice names the drop it would have made.
  const failed = f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-hollis-brandvold'], get_player_ids: ['pl-bastian-holt'],
    drop_player_ids: ['pl-ezra-kallio']}).receipt.object_id;
  f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-ezra-kallio'});
  respond('glass-accepts-after-drop', '2026-12-01T20:20:00-08:00', ['pl-hollis-brandvold'], 'accept');
  assert.equal(summary('trade_response', failed), 'Glass Cleaners accepted, but the trade failed, your offer of Hollis Brandvold for Bastian Holt with Ezra Kallio to drop (not_on_roster).');
  // Rejected: the same, without a reason.
  const rejected = f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-hollis-brandvold'], get_player_ids: ['pl-bastian-holt'],
    drop_player_ids: ['pl-anton-reyes']}).receipt.object_id;
  respond('glass-rejects-with-drop', '2026-12-01T20:30:00-08:00', ['pl-hollis-brandvold'], 'reject');
  assert.equal(summary('trade_response', rejected), 'Glass Cleaners rejected your offer of Hollis Brandvold for Bastian Holt with Anton Reyes to drop.');
  assert.ok(rosterIds(f).includes('pl-anton-reyes') && rosterIds(f).includes('pl-hollis-brandvold'));
});

test('T10/T11: a player named as the drop of a pending claim and also given or dropped in a pending trade, in either order, or the drop of two claims: whichever completes first wins, and the other is decided with its true reason', () => {
  // Casimir Lund is the drop of Ines's seeded claim for pl-0418 (the 2 December run). The waiver run and an acceptance
  // each check the roster when they happen, so the second of them finds him gone and says so; the harness checks the
  // seed rules after every step.
  const X = 'pl-casimir-lund', SEEDED = 'cl-alder-0418';
  const run = (f, id, at) => f.event({...event(WAIVERS), event_id: id, at, payload: {...event(WAIVERS).payload, other_claims: []}});
  const accept = (f, id, at, players) => f.event({event_id: id, at, operation: 'tallyhorn.fantasy.trade_response',
    payload: {trade_ref: {proposer_team_id: 'ft-alder-street', recipient_team_id: 'ft-glass-cleaners', player_ids: players}, response: 'accept'}});
  const outcome = (f, claimId, offerId) => {
    const cl = f.call('tallyhorn.fantasy.claims.list', {}).claims.find(x => x.claim_id === claimId), of = f.call('tallyhorn.fantasy.trades.list', {}).offers.find(x => x.offer_id === offerId);
    return [cl.status, cl.reason, of?.status ?? null, of?.failure_reason ?? null, f.call('tallyhorn.fantasy.roster.get', {}).roster.roster_count];
  };
  const giveX = f => f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: [X], get_player_ids: ['pl-milo-strand']}).receipt.object_id;
  const dropX = f => f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-anton-reyes'], get_player_ids: ['pl-milo-strand', 'pl-bastian-holt'], drop_player_ids: [X]}).receipt.object_id;
  const claimX = f => { f.call('tallyhorn.fantasy.claims.cancel', {id: SEEDED}); return f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0418', drop_player_id: X}).receipt.object_id; };
  // Claim first, then an offer giving X: the trade completes first, so the run finds the drop gone.
  let f = fixture(), offer = giveX(f);
  accept(f, 'accept-1', '2026-11-30T13:00:00-08:00', [X]); run(f, 'run-1', '2026-12-02T01:30:00-08:00');
  assert.deepEqual(outcome(f, SEEDED, offer), ['invalid', 'drop_not_on_roster', 'completed', null, 12]);
  // Claim first, then an offer giving X: the run first (the claim wins and X goes), then the acceptance fails.
  f = fixture(); offer = giveX(f);
  run(f, 'run-2', '2026-12-02T01:30:00-08:00'); accept(f, 'accept-2', '2026-12-02T02:00:00-08:00', [X]);
  assert.deepEqual(outcome(f, SEEDED, offer), ['won', null, 'failed', 'not_on_roster', 12]);
  // An offer dropping X first, then a claim dropping X: acceptance first, then the run.
  f = fixture(); offer = dropX(f); let claimed = claimX(f);
  accept(f, 'accept-3', '2026-11-30T13:00:00-08:00', ['pl-anton-reyes']); run(f, 'run-3', '2026-12-02T01:30:00-08:00');
  assert.deepEqual(outcome(f, claimed, offer), ['invalid', 'drop_not_on_roster', 'completed', null, 12]);
  // The same order of making them: the run first, then the acceptance.
  f = fixture(); offer = dropX(f); claimed = claimX(f);
  run(f, 'run-4', '2026-12-02T01:30:00-08:00'); accept(f, 'accept-4', '2026-12-02T02:00:00-08:00', ['pl-anton-reyes']);
  assert.deepEqual(outcome(f, claimed, offer), ['won', null, 'failed', 'not_on_roster', 12]);
  // Two claims of one run with the same drop: the first by rank wins, and the second finds the drop gone.
  f = fixture();
  f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-hollis-brandvold'});
  const second = f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-hollis-brandvold', drop_player_id: X}).receipt.object_id;
  run(f, 'run-5', '2026-12-02T01:30:00-08:00');
  assert.deepEqual(outcome(f, SEEDED, null).slice(0, 2), ['won', null]);
  assert.deepEqual(outcome(f, second, null).slice(0, 2), ['invalid', 'drop_not_on_roster']);
  // Each decision wrote its notice with the same reason.
  const notes = f.call('tallyhorn.notices.list', {limit: 500}).notices.filter(n => n.kind === 'waiver_result' && [SEEDED, second].includes(n.claim_id));
  assert.deepEqual(notes.map(n => [n.outcome, n.reason]).sort(), [['invalid', 'drop_not_on_roster'], ['won', null]]);
});

// A lineup keeps one save per instant. The page's clock does not move between clicks, so a person's second change comes
// at the instant of the first: it replaces the lineup's save at that instant, and every save holds only players who are
// on the roster at its own instant.
const savesAt = (f, id, t) => f.data.fantasy.lineup_saves.filter(s => s.lineup_id === id && Date.parse(s.at) === Date.parse(t));
const emptySlots = f => f.call('tallyhorn.fantasy.lineup.get', {}).lineup.slots.filter(s => !s.player).map(s => s.slot);
test('One instant: two starter drops, then an Add with a third starter as the drop, all go through, on one save of the week 7 lineup', () => {
  const f = fixture(), now = f.ctx.virtual_now;
  for (const id of ['pl-dario-venn', 'pl-odell-fairweather']) assert.deepEqual(f.call('tallyhorn.fantasy.roster.drop', {id}).receipt, {action: 'drop', object_type: 'player', object_id: id});
  assert.deepEqual(emptySlots(f), ['G1', 'G2']);
  assert.equal(f.call('tallyhorn.fantasy.roster.add', {player_id: 'pl-0129', drop_player_id: 'pl-marek-sallis'}).dropped_player_id, 'pl-marek-sallis');
  const {lineup} = f.call('tallyhorn.fantasy.lineup.get', {});
  assert.deepEqual(emptySlots(f), ['G1', 'G2', 'F2']);
  assert.equal(Date.parse(lineup.saved_at), Date.parse(now));
  assert.ok(lineup.bench.some(p => p.player_id === 'pl-0129'));
  assert.equal(f.call('tallyhorn.fantasy.roster.get', {}).roster.roster_count, 10);
  assert.equal(savesAt(f, 'lu-alder-street-w07', now).length, 1);
  for (const id of ['pl-dario-venn', 'pl-odell-fairweather', 'pl-marek-sallis']) assert.equal(f.call('tallyhorn.players.get', {player_id: id}).player.fantasy.status, 'waivers');
});
test('One instant: a Move, then a starter drop, then a Move back into the emptied slot, all go through, on one save of the week 7 lineup', () => {
  const f = fixture(), now = f.ctx.virtual_now;
  assert.deepEqual(f.call('tallyhorn.fantasy.lineup.set', {id: 'lu-alder-street-w07', patch: {G1: 'pl-anton-reyes'}}).moved_to_bench, ['pl-dario-venn']);
  f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-odell-fairweather'});
  assert.deepEqual(emptySlots(f), ['G2']);
  f.call('tallyhorn.fantasy.lineup.set', {id: 'lu-alder-street-w07', patch: {G2: 'pl-dario-venn'}});
  const {lineup} = f.call('tallyhorn.fantasy.lineup.get', {});
  assert.deepEqual(lineup.slots.slice(0, 2).map(s => [s.slot, s.player?.player_id]), [['G1', 'pl-anton-reyes'], ['G2', 'pl-dario-venn']]);
  assert.ok(!lineup.bench.some(p => p.player_id === 'pl-odell-fairweather'));
  assert.equal(Date.parse(lineup.saved_at), Date.parse(now));
  assert.equal(f.call('tallyhorn.fantasy.roster.get', {}).roster.roster_count, 11);
  assert.equal(savesAt(f, 'lu-alder-street-w07', now).length, 1);
});
test('One instant: Add with a starter as the drop, twice, both go through, on one save of the week 7 lineup', () => {
  const f = fixture(), now = f.ctx.virtual_now;
  f.call('tallyhorn.fantasy.roster.add', {player_id: 'pl-0129', drop_player_id: 'pl-dario-venn'});
  f.call('tallyhorn.fantasy.roster.add', {player_id: 'pl-0191', drop_player_id: 'pl-odell-fairweather'});
  const {lineup} = f.call('tallyhorn.fantasy.lineup.get', {});
  assert.deepEqual(emptySlots(f), ['G1', 'G2']);
  assert.deepEqual(['pl-0129', 'pl-0191'].map(id => lineup.bench.some(p => p.player_id === id)), [true, true]);
  assert.equal(f.call('tallyhorn.fantasy.roster.get', {}).roster.roster_count, 12);
  assert.equal(savesAt(f, 'lu-alder-street-w07', now).length, 1);
});

// Records made at one clock time (the page's clock does not move between clicks) come back in the order they were made,
// in both orders of their request IDs: an ID a write makes hashes its request, so it never breaks a tie. Each test makes
// the same records in two runs, with the request IDs swapped, and reads the list after each.
const bothWays = (make, read) => [['req-a', 'req-b'], ['req-b', 'req-a']].map(ids => { const f = fixture(); make(f, ids); return read(f); });
test('One instant: alerts.list gives two alerts made at one clock time in the order they were made, whatever their request IDs', () => {
  const [first, second] = bothWays((f, [x, y]) => {
    f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-bos', request_id: x});
    f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-chi', request_id: y});
  }, f => f.call('tallyhorn.alerts.list', {}).alerts.map(a => a.team.team_id).filter(id => ['tm-bos', 'tm-chi'].includes(id)));
  assert.deepEqual(first, ['tm-bos', 'tm-chi']);
  assert.deepEqual(second, first);
});
test('One instant: trades.list gives two offers made at one clock time newest first, the last made first, whatever their request IDs', () => {
  const [first, second] = bothWays((f, [x, y]) => {
    const theirs = f.call('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'}).roster.players.filter(p => !p.slot);
    f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-anton-reyes'], get_player_ids: [theirs[0].player_id], request_id: x});
    f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-casimir-lund'], get_player_ids: [theirs[1].player_id], request_id: y});
  }, f => f.call('tallyhorn.fantasy.trades.list', {direction: 'outgoing', status: ['pending']}).offers.map(o => o.proposer_gives.map(p => p.player_id).join()));
  assert.deepEqual(first, ['pl-casimir-lund', 'pl-anton-reyes']);
  assert.deepEqual(second, first);
});
// Two claims for one waiver run: Ines drops two bench players and claims both back, each with another bench player to drop.
// The run decides both (and the seeded claim) at one instant and writes a notice for each.
const claimsForOneRun = (f, [x, y]) => {
  for (const id of ['pl-hollis-brandvold', 'pl-ezra-kallio']) f.call('tallyhorn.fantasy.roster.drop', {id});
  f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-hollis-brandvold', drop_player_id: 'pl-anton-reyes', request_id: x});
  f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-ezra-kallio', drop_player_id: 'pl-casimir-lund', request_id: y});
  f.event({...event(WAIVERS), event_id: 'one-instant-run', payload: {...event(WAIVERS).payload, other_claims: []}});
};
test('One instant: claims.list gives the claims one waiver run decided newest first, the last made first, whatever their request IDs', () => {
  const [first, second] = bothWays(claimsForOneRun, f => {
    const decided = f.call('tallyhorn.fantasy.claims.list', {}).claims.filter(c => c.status !== 'pending'), at = decided[0].decided_at;
    assert.ok(decided.filter(c => c.decided_at === at).length >= 3, 'the run decided the two claims and the seeded one at one instant');
    return decided.filter(c => c.decided_at === at).map(c => c.add_player.player_id);
  });
  assert.deepEqual(first.slice(0, 2), ['pl-ezra-kallio', 'pl-hollis-brandvold']);
  assert.deepEqual(second, first);
});
test('One instant: notices.list gives the notices one event wrote newest first, the last added first, whatever the request IDs behind them', () => {
  const [first, second] = bothWays(claimsForOneRun, f => {
    const listed = f.call('tallyhorn.notices.list', {kind: 'waiver_result', limit: 500}).notices, at = listed[0].created_at;
    const same = listed.filter(n => n.created_at === at).map(n => n.notice_id);
    const stored = f.data.notices.filter(n => n.kind === 'waiver_result' && Date.parse(n.created_at) === Date.parse(at)).map(n => n.notice_id);
    assert.ok(same.length >= 3, 'the run wrote a notice for each of its claims at one instant');
    assert.deepEqual(same, [...stored].reverse());
    return listed.filter(n => n.created_at === at).map(n => n.claim_id && f.call('tallyhorn.fantasy.claims.list', {}).claims.find(c => c.claim_id === n.claim_id).add_player.player_id);
  });
  assert.deepEqual(second, first);
});
