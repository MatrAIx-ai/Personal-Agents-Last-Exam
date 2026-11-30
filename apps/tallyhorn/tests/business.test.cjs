'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const {fixture, seedValid} = require('./harness.cjs');
const tools = require('../tools.json');
const scenario = require('../examples/scenario.json');
const events = require('../examples/events.json');
const minimal = require('../fixtures/minimal.json');
const binding = require('../fixtures/binding.json');
const noaSeed = require('../examples/task-data/seed.json');
const noaBinding = require('../examples/task-data/binding.json');

// The fixture clock is Monday 30 November 2026, 12:00 Pacific. The league's events of the week (examples/events.json)
// bring Monday's and Tuesday's games, the injury update behind example request 1 and the Sawbills game's postponement
// and reschedule. The fantasy events in that file come with the fantasy workflows.
const LEAGUE_EVENTS = events.filter(e => !e.operation.startsWith('tallyhorn.fantasy.'));
const HIDDEN_GAME = 'g-20261201-pah-cbl', SAWBILLS_GAME = 'g-20261202-rsb-pah', SATURDAY_GAME = 'g-20261205-pah-wmk';
const MONDAY_LATE = 'g-20261130-brp-hal', MONDAY_EARLY = 'g-20261130-rsb-dun', THURSDAY_LANTERNS = 'g-20261203-cbl-hal';
const WEDNESDAY_8AM = '2026-12-02T08:00:00-08:00';
const byId = (list, key, id) => list.find(x => x[key] === id);
const ids = (list, key) => list.map(x => x[key]);
const event = id => structuredClone(events.find(e => e.event_id === id));
function unchanged(f, fn, expected) {
  const before = f.data, revision = f.revision;
  assert.throws(fn, expected);
  assert.deepEqual(f.data, before);
  assert.equal(f.revision, revision);
}
// Apply the league's events up to a time, then move the clock there (env.advance_time).
function through(f, until, list = LEAGUE_EVENTS) {
  for (const e of list) if (Date.parse(e.at) <= Date.parse(until) && Date.parse(e.at) >= Date.parse(f.ctx.virtual_now)) f.event(e);
  f.advance(until);
  return f;
}
const game = (f, id, more = {}) => f.call('tallyhorn.games.get', {game_id: id, ...more}).game;

// ---- Acceptance table, W1: T01 and T02 ----
test('T01: game.start, two game.score events and game.final move Herons at Lanterns from scheduled to final with a box score that adds up', () => {
  const f = through(fixture(), '2026-12-01T19:00:00-08:00');
  const scheduled = game(f, HIDDEN_GAME);
  assert.deepEqual([scheduled.status, scheduled.score, scheduled.period, scheduled.clock, scheduled.winner_team_id], ['scheduled', null, null, null, null]);
  assert.equal(scheduled.local_starts_at, '2026-12-01T19:00:00-08:00');
  assert.equal(scheduled.starts_at, '2026-12-02T03:00:00Z');
  assert.equal(scheduled.fantasy_week, 7);
  assert.deepEqual(scheduled.feeds.map(x => [x.channel_name, x.feed, x.exclusive]), [['Bayline Sports', 'home', false], ['Alder Sports Network', 'away', false]]);
  const rows = f.data.activity.length;
  const steps = ['start-' + HIDDEN_GAME, 'score-' + HIDDEN_GAME + '-q2', 'score-' + HIDDEN_GAME + '-q4', 'final-' + HIDDEN_GAME];
  const seen = [];
  for (const id of steps) {
    f.event(event(id));
    // Ines has spoiler mode on for the Herons and has not seen this game, so the default read withholds its result.
    const shown = game(f, HIDDEN_GAME), all = game(f, HIDDEN_GAME, {include_hidden: true});
    assert.deepEqual([shown.hidden, shown.result_withheld, shown.score, shown.period, shown.clock, shown.winner_team_id, shown.box_score],
      [true, true, null, null, null, null, null]);
    assert.equal(shown.status, all.status);
    assert.equal(all.result_withheld, false);
    seen.push([all.status, all.score, all.period, all.clock]);
  }
  assert.deepEqual(seen, [
    ['in_progress', {home: 0, away: 0}, 1, '12:00'],
    ['in_progress', {home: 51, away: 49}, 2, '5:48'],
    ['in_progress', {home: 95, away: 91}, 4, '2:37'],
    ['final', {home: 103, away: 97}, 4, '0:00'],
  ]);
  const final = game(f, HIDDEN_GAME, {include_hidden: true});
  assert.equal(final.winner_team_id, 'tm-lanterns');
  // The box score adds up: each side's lines sum to its totals and to the final score.
  for (const side of ['home', 'away']) {
    const b = final.box_score[side];
    assert.equal(b.lines.reduce((s, l) => s + l.points, 0), final.score[side]);
    assert.equal(b.totals.points, final.score[side]);
    for (const l of b.lines) assert.equal(l.points, 2 * l.fg_made + l.three_made + l.ft_made);
  }
  assert.equal(final.box_score.home.team_id, 'tm-lanterns');
  assert.ok(byId(final.box_score.home.lines, 'player_id', 'pl-amari-lindqvist').fantasy_points > 0);
  // One activity row per applied event, by the event actor.
  assert.deepEqual(f.data.activity.slice(rows).map(r => [r.actor, r.action, r.object_id, r.event_id]),
    steps.map((id, i) => ['event', ['tallyhorn.game.start', 'tallyhorn.game.score', 'tallyhorn.game.score', 'tallyhorn.game.final'][i], HIDDEN_GAME, id]));
  // A game the account does not hide shows its live score by default: Lanterns at Grebes on Thursday night.
  const g = fixture();
  through(g, '2026-12-03T20:15:00-08:00');
  const live = game(g, THURSDAY_LANTERNS);
  assert.deepEqual([live.status, live.hidden, live.score, live.period, live.clock], ['in_progress', false, {home: 96, away: 97}, 4, '1:12']);
});

test('T01: game.postpone then game.schedule_update make the Sawbills game rescheduled for Thursday, keeping its Wednesday original_starts_at', () => {
  const f = through(fixture(), '2026-12-01T14:15:00-08:00');
  const postponed = game(f, SAWBILLS_GAME);
  assert.deepEqual([postponed.status, postponed.local_starts_at, postponed.original_starts_at], ['postponed', '2026-12-02T19:00:00-08:00', null]);
  assert.equal(postponed.postponement_reason, 'A water main break flooded the Alder Point Arena floor.');
  through(f, '2026-12-01T18:40:00-08:00');
  const moved = game(f, SAWBILLS_GAME);
  assert.equal(moved.status, 'rescheduled');
  assert.equal(moved.local_starts_at, '2026-12-03T19:00:00-08:00');
  assert.equal(moved.starts_at, '2026-12-04T03:00:00Z');
  assert.equal(moved.local_original_starts_at, '2026-12-02T19:00:00-08:00');
  assert.equal(moved.original_starts_at, '2026-12-03T03:00:00Z');
  assert.deepEqual(moved.feeds.map(x => x.channel_name), ['Alder Sports Network']);
  assert.equal(moved.fantasy_week, 7);
  // A rescheduled game starts like a scheduled one.
  f.event({event_id: 'start-thursday', at: '2026-12-03T19:05:00-08:00', operation: 'tallyhorn.game.start', payload: {game_id: SAWBILLS_GAME}});
  assert.equal(game(f, SAWBILLS_GAME, {include_hidden: true}).status, 'in_progress');
});

test('T01: after env.advance_time past a game\'s start with no start event, the game still reads scheduled, and nothing is written', () => {
  const f = fixture(), data = f.data, revision = f.revision;
  f.advance('2026-11-30T16:30:00-08:00');
  const g = game(f, MONDAY_EARLY);
  assert.deepEqual([g.status, g.score, g.local_starts_at], ['scheduled', null, '2026-11-30T16:00:00-08:00']);
  assert.deepEqual(f.data, data, 'Time passing writes nothing, so no activity row either');
  assert.equal(f.revision, revision + 1, 'env.advance_time raises the version');
  assert.deepEqual(ids(f.call('tallyhorn.games.list', {date: '2026-11-30', status: ['scheduled']}).games, 'game_id'), [MONDAY_EARLY, MONDAY_LATE]);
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
    payload: {game_id: SAWBILLS_GAME, score: {home: 2, away: 0}, period: 1, clock: '11:20'}}), {code: 'invalid_transition'});
  unchanged(postponed, () => postponed.event({event_id: 'start-postponed', at: '2026-12-01T15:00:00-08:00', operation: 'tallyhorn.game.start',
    payload: {game_id: SAWBILLS_GAME}}), {code: 'invalid_transition'});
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
  // A regional channel as the national feed, and Corvane Pass listed as a feed.
  unchanged(f, () => f.event({event_id: 'x4', at, operation: 'tallyhorn.game.schedule_update', payload: {game_id: SATURDAY_GAME,
    feeds: [{channel_id: 'ch-asn', feed: 'national', exclusive: true}]}}), {code: 'invalid_event'});
  unchanged(f, () => f.event({event_id: 'x5', at, operation: 'tallyhorn.game.schedule_update', payload: {game_id: SATURDAY_GAME,
    feeds: [{channel_id: 'ch-corvane-pass', feed: 'home', exclusive: false}]}}), {code: 'invalid_event'});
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
  assert.deepEqual([league.name, league.time_zone, league.current_season_id, standings.season_id], ['Corvane League', 'America/Chicago', 'cl-2026-27', 'cl-2026-27']);
  assert.equal(standings.teams.length, 12);
  assert.deepEqual(standings.teams.map(r => r.rank), [...Array(12).keys()].map(i => i + 1));
  const herons = byId(standings.teams.map(r => ({...r, team_id: r.team.team_id})), 'team_id', 'tm-herons');
  assert.deepEqual([herons.wins, herons.losses, herons.home_wins, herons.away_losses, herons.streak, herons.games_behind], [3, 1, 2, 1, 'W1', 0]);
  const team = f.call('tallyhorn.teams.get', {team_id: 'tm-herons'}).team;
  assert.equal(team.regional_channel.name, 'Alder Sports Network');
  assert.deepEqual(team.home_region, {region_id: 'rg-port-alder', name: 'Port Alder', kind: 'domestic'});
  assert.ok(team.schedule.some(g => g.game_id === SATURDAY_GAME));
  assert.ok(team.schedule.every(g => g.season_id === 'cl-2026-27'));
  // A 2025-26 game keeps its final score and has no box score, and season averages count only 2026-27 games.
  const old = f.call('tallyhorn.games.get', {game_id: 'g-20260410-cbl-pah'}).game;
  assert.deepEqual([old.status, old.season_id, old.score, old.box_score], ['final', 'cl-2025-26', {home: 108, away: 101}, null]);
  const lastSeason = f.call('tallyhorn.teams.get', {team_id: 'tm-herons', season_id: 'cl-2025-26'}).team.record;
  assert.deepEqual([lastSeason.wins, lastSeason.losses], [1, 0]);
  const dario = f.call('tallyhorn.players.get', {player_id: 'pl-dario-venn'}).player;
  assert.equal(dario.season.games_played, 4);
  assert.equal(dario.game_log.length, 4);
  assert.ok(dario.game_log.every(r => r.game_id !== 'g-20260410-cbl-pah'));
  assert.deepEqual(dario.fantasy, {status: 'rostered', fantasy_team_id: 'ft-alder-street', fantasy_team_name: 'Alder Street Hoopers', waiver_run_at: null,
    local_waiver_run_at: null});
  // Injury notes are shown as written; history lists the updates made so far.
  const brandvold = f.call('tallyhorn.players.get', {player_id: 'pl-hollis-brandvold'}).player;
  assert.deepEqual(brandvold.injury, {status: 'out', note: 'Right ankle sprain in practice. Re-evaluated next week.', expected_return: '2026-12-08',
    updated_at: '2026-11-27T18:20:00Z'});
  // Fantasy availability: a dropped player is on waivers until the next run is processed; an unheld player is a free agent.
  const search = f.call('tallyhorn.players.search', {fantasy_status: 'waivers'}).players;
  assert.deepEqual(search.map(p => [p.player_id, p.fantasy.waiver_run_at, p.fantasy.local_waiver_run_at]),
    [['pl-0418', '2026-12-02T09:00:00Z', '2026-12-02T01:00:00-08:00']]);
  assert.equal(f.call('tallyhorn.players.search', {query: 'jory'}).players[0].fantasy.fantasy_team_id, 'ft-tidewater');
  assert.equal(f.call('tallyhorn.players.search', {query: 'pascal'}).players[0].fantasy.status, 'free_agent');
  assert.deepEqual(ids(f.call('tallyhorn.players.search', {team_id: 'tm-plovers', position: 'C'}).players, 'player_id'),
    ['pl-casimir-lund', 'pl-gunnar-ilves', 'pl-0179']);
});

// ---- Acceptance table, W2: T03 and T04 ----
test('T03: where to watch the Herons this week from Port Alder on Wednesday at 8:00 am', () => {
  const f = through(fixture(), WEDNESDAY_8AM), before = f.data;
  const out = f.call('tallyhorn.watch.options', {team_id: 'tm-herons', from_date: '2026-12-01', to_date: '2026-12-06'});
  assert.deepEqual([out.region.region_id, out.account_region, out.held_service_ids], ['rg-port-alder', true, ['sv-cordline', 'sv-corvane-pass']]);
  assert.deepEqual(ids(out.games, 'game_id'), [HIDDEN_GAME, SAWBILLS_GAME, SATURDAY_GAME]);
  const [tuesday, thursday, saturday] = out.games;
  // Tuesday's game is final: it returns ended and nothing about how it went.
  assert.deepEqual([tuesday.status, tuesday.options, tuesday.available, tuesday.blacked_out, tuesday.watchable_with_held_services], ['final', 'ended', [], [], false]);
  // Thursday: Alder Sports Network through Alder Sports Network Direct (not held), Corvane Pass blacked out in market.
  assert.deepEqual([thursday.status, thursday.local_starts_at, thursday.local_original_starts_at],
    ['rescheduled', '2026-12-03T19:00:00-08:00', '2026-12-02T19:00:00-08:00']);
  assert.deepEqual(thursday.available.map(a => [a.channel_name, a.feed, a.services.map(s => [s.name, s.held])]),
    [['Alder Sports Network', 'home', [['Alder Sports Network Direct', false], ['Broadleaf Cable', false]]]]);
  assert.deepEqual(thursday.blacked_out.map(b => [b.channel_name, b.reason]), [['Corvane Pass', 'in_market']]);
  assert.equal(thursday.watchable_with_held_services, false);
  // Saturday: an Arcline Sports national exclusive, on Cordline TV, which she holds.
  assert.deepEqual(saturday.available.map(a => [a.channel_name, a.services.filter(s => s.held).map(s => s.name)]), [['Arcline Sports', ['Cordline TV']]]);
  assert.deepEqual(saturday.blacked_out.map(b => [b.channel_name, b.reason]), [['Alder Sports Network', 'national_exclusive'], ['Corvane Pass', 'national_exclusive']]);
  assert.deepEqual(saturday.not_in_region.map(b => b.channel_name), ['Westmere Sports 7']);
  assert.equal(saturday.watchable_with_held_services, true);
  // With region_id rg-international, Thursday's game is on Corvane Pass with no blackout, and the account is unchanged.
  const abroad = f.call('tallyhorn.watch.options', {game_id: SAWBILLS_GAME, region_id: 'rg-international'});
  assert.deepEqual([abroad.region.kind, abroad.account_region], ['international', false]);
  assert.deepEqual(abroad.games[0].available.map(a => [a.channel_name, a.services.map(s => [s.name, s.held])]), [['Corvane Pass', [['Corvane Pass', true]]]]);
  assert.deepEqual([abroad.games[0].blacked_out, abroad.games[0].not_in_region.map(x => x.channel_name)], [[], ['Alder Sports Network']]);
  // No write: spoiler mode stays on, Tuesday's game is not marked seen.
  assert.deepEqual(f.data, before);
  const account = f.call('tallyhorn.account.get', {}).account;
  assert.equal(account.region.region_id, 'rg-port-alder');
  assert.deepEqual(account.spoilers.map(s => [s.team.team_id, s.enabled]), [['tm-herons', true]]);
  assert.ok(!account.seen_game_ids.includes(HIDDEN_GAME));
  assert.equal(game(f, HIDDEN_GAME).result_withheld, true);
});

test('T03: Lanterns at Grebes is on Corvane Pass with held true; regional channels reach their own regions', () => {
  const f = fixture();
  const [monday] = f.call('tallyhorn.watch.options', {game_id: THURSDAY_LANTERNS}).games;
  assert.deepEqual(monday.available.map(a => [a.channel_name, a.services.filter(s => s.held).map(s => s.name)]),
    [['Arcline Sports', ['Cordline TV']], ['Corvane Pass', ['Corvane Pass']]]);
  assert.deepEqual(monday.not_in_region.map(x => x.channel_name), ['Halden Network', 'Bayline Sports']);
  // In Halden, the home region: Halden Network is available and Corvane Pass is blacked out in market.
  const halden = f.call('tallyhorn.watch.options', {game_id: THURSDAY_LANTERNS, region_id: 'rg-halden'}).games[0];
  assert.deepEqual(halden.available.map(a => a.channel_name), ['Halden Network', 'Arcline Sports']);
  assert.deepEqual(halden.blacked_out.map(b => [b.channel_name, b.reason]), [['Corvane Pass', 'in_market']]);
  assert.equal(halden.watchable_with_held_services, true, 'Cordline TV carries Halden Network and Arcline Sports there');
  // North Range has no team; the Grebes' channel reaches it.
  const north = f.call('tallyhorn.watch.options', {game_id: THURSDAY_LANTERNS, region_id: 'rg-north-range'}).games[0];
  assert.deepEqual(north.available.map(a => a.channel_name), ['Halden Network', 'Arcline Sports', 'Corvane Pass']);
  // The services list for Port Alder: Cordline TV carries Arcline Sports there and no Alder Sports Network.
  const services = f.call('tallyhorn.services.list', {region_id: 'rg-port-alder'}).services;
  assert.deepEqual(byId(services, 'service_id', 'sv-cordline').carriage.map(c => c.channel.channel_id), ['ch-arcline']);
  assert.deepEqual(services.filter(s => s.held).map(s => s.service_id), ['sv-cordline', 'sv-corvane-pass']);
});

test('T04: account.update changes the region or services, and where to watch follows', () => {
  const f = through(fixture(), WEDNESDAY_8AM);
  const receipt = f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {service_ids: ['sv-cordline', 'sv-corvane-pass', 'sv-asn-direct']}}).receipt;
  assert.deepEqual(receipt, {action: 'update', object_type: 'account', object_id: 'tallyhorn-ines'});
  assert.equal(f.call('tallyhorn.watch.options', {game_id: SAWBILLS_GAME}).games[0].watchable_with_held_services, true);
  const row = f.data.activity.at(-1);
  assert.deepEqual(row, {seq: f.data.activity.length, at: WEDNESDAY_8AM, actor: 'agent', action: 'tallyhorn.account.update', object_type: 'account',
    object_id: 'tallyhorn-ines', person_id: 'person-ines', request_id: 'local-1', event_id: null, version: {epoch: 1, revision: f.revision},
    replaced: {service_ids: ['sv-cordline', 'sv-corvane-pass']}});
  f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {region_id: 'rg-calder-bay', time_zone: 'America/Chicago'}});
  const account = f.call('tallyhorn.account.get', {}).account;
  assert.deepEqual([account.region.region_id, account.time_zone], ['rg-calder-bay', 'America/Chicago']);
  // Game times now read in the account's new zone.
  assert.equal(game(f, SAWBILLS_GAME).local_starts_at, '2026-12-03T21:00:00-06:00');
  // From Calder Bay, Thursday's game is on Corvane Pass (neither team's home region) and Alder Sports Network is not carried.
  const thursday = f.call('tallyhorn.watch.options', {game_id: SAWBILLS_GAME}).games[0];
  assert.deepEqual([thursday.available.map(a => a.channel_name), thursday.not_in_region.map(a => a.channel_name)], [['Corvane Pass'], ['Alder Sports Network']]);
});

test('T04 controls: unknown region, stale update and a postponed game', () => {
  const f = through(fixture(), '2026-12-01T15:00:00-08:00');
  unchanged(f, () => f.call('tallyhorn.watch.options', {region_id: 'rg-nowhere'}), {code: 'not_found'});
  unchanged(f, () => f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {region_id: 'rg-nowhere'}}), {code: 'not_found'});
  unchanged(f, () => f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {service_ids: ['sv-cordline', 'sv-nowhere']}}), {code: 'not_found'});
  unchanged(f, () => f.call('tallyhorn.account.update', {id: 'tallyhorn-noa', patch: {region_id: 'rg-halden'}}), {code: 'not_found'});
  unchanged(f, () => f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {favorite_team_ids: ['tm-nowhere']}}), {code: 'not_found'});
  // An unknown IANA zone is invalid_time_zone; an offset is refused on every Node version.
  for (const zone of ['Pacific/Nowhere', '+05:00', 'America/']) {
    unchanged(f, () => f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {time_zone: zone}}), {code: 'invalid_time_zone'});
  }
  // A stale expected_version leaves the region and services unchanged.
  const stale = {epoch: 1, revision: f.revision - 1};
  unchanged(f, () => f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', expected_version: stale, patch: {region_id: 'rg-halden'}}), {code: 'stale_version'});
  assert.equal(f.call('tallyhorn.account.get', {}).account.region.region_id, 'rg-port-alder');
  // A postponed game returns no options.
  const [postponed] = f.call('tallyhorn.watch.options', {game_id: SAWBILLS_GAME}).games;
  assert.deepEqual([postponed.status, postponed.options, postponed.available, postponed.blacked_out, postponed.not_in_region, postponed.watchable_with_held_services],
    ['postponed', 'postponed', [], [], [], false]);
  // A range is at most 31 days.
  unchanged(f, () => f.call('tallyhorn.watch.options', {from_date: '2026-12-01', to_date: '2027-01-15'}), {code: 'invalid_arguments'});
});

// ---- Hidden games (W3's rule, applied by every read in this build) ----
// Two histories that differ only in the hidden game's result: in B the Herons win Tuesday's game by the same margin.
function flipped(list = LEAGUE_EVENTS) {
  const flip = s => ({home: s.away, away: s.home});
  return list.map(e => {
    if (e.payload.game_id !== HIDDEN_GAME || !e.payload.score) return e;
    const out = structuredClone(e);
    out.payload.score = flip(e.payload.score);
    if (out.payload.box_score) {
      // Move six points from the Lanterns' top scorer (three fewer two-pointers) to the Herons' (three more).
      const top = side => side.reduce((a, b) => (b.points > a.points ? b : a));
      const home = top(out.payload.box_score.home), away = top(out.payload.box_score.away);
      home.points -= 6; home.fg_made -= 3;
      away.points += 6; away.fg_made += 3; away.fg_attempted += 3;
    }
    return out;
  });
}
// History C: the same result, but a Lanterns reserve (Abel Nwosu) did not play; his points go to the top scorer.
function benched(list = LEAGUE_EVENTS) {
  return list.map(e => {
    if (e.event_id !== 'final-' + HIDDEN_GAME) return e;
    const out = structuredClone(e), home = out.payload.box_score.home, at = home.findIndex(l => l.player_id === 'pl-0129');
    const [gone] = home.splice(at, 1), top = home.reduce((a, b) => (b.points > a.points ? b : a));
    for (const k of ['points', 'fg_made', 'fg_attempted', 'three_made', 'three_attempted', 'ft_made', 'ft_attempted']) top[k] += gone[k];
    return out;
  });
}
function everyRead(f) {
  const calls = [
    ['tallyhorn.league.get', {}], ['tallyhorn.games.list', {}], ['tallyhorn.games.list', {team_id: 'tm-herons'}], ['tallyhorn.games.list', {date: '2026-12-01'}],
    ['tallyhorn.games.get', {game_id: HIDDEN_GAME}], ['tallyhorn.watch.options', {team_id: 'tm-herons', from_date: '2026-11-30', to_date: '2026-12-06'}],
    ['tallyhorn.watch.options', {team_id: 'tm-lanterns', region_id: 'rg-international', from_date: '2026-11-30'}], ['tallyhorn.services.list', {}],
    ['tallyhorn.account.get', {}], ['tallyhorn.players.search', {limit: 200}], ['tallyhorn.players.search', {team_id: 'tm-lanterns'}],
    ...['tm-herons', 'tm-lanterns'].map(team_id => ['tallyhorn.teams.get', {team_id}]),
    ...minimal.players.filter(p => ['tm-herons', 'tm-lanterns'].includes(p.team_id)).map(p => ['tallyhorn.players.get', {player_id: p.player_id}]),
    // W3 to W5 reads: alert rules, notices (every kind, with counts), the fantasy league and its records, both managers'
    // rosters and lineups, the week 7 matchups of every team, claims and trade offers with season averages.
    ['tallyhorn.alerts.list', {}], ['tallyhorn.notices.list', {limit: 500}], ['tallyhorn.notices.list', {game_id: HIDDEN_GAME}],
    ['tallyhorn.fantasy.league.get', {}], ['tallyhorn.fantasy.claims.list', {}], ['tallyhorn.fantasy.trades.list', {}],
    ...['ft-alder-street', 'ft-glass-cleaners'].flatMap(id => [['tallyhorn.fantasy.roster.get', {fantasy_team_id: id}],
      ['tallyhorn.fantasy.lineup.get', {fantasy_team_id: id, week: 7}]]),
    ...minimal.fantasy.matchups.filter(m => m.week === 7).map(m => ['tallyhorn.fantasy.matchup.get', {fantasy_team_id: m.team_ids[0], week: 7}]),
  ];
  return calls.map(([name, args]) => [name, args, f.call(name, args)]);
}
test('A hidden game never leaks its result: every read is identical for histories that differ only in its result or who played', () => {
  for (const at of ['2026-12-01T20:00:00-08:00', WEDNESDAY_8AM]) {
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
  for (const team_id of ['tm-herons', 'tm-lanterns']) {
    assert.equal(f.call('tallyhorn.teams.get', {team_id}).team.record.hidden_games_left_out, 1);
    const shown = f.call('tallyhorn.teams.get', {team_id, include_hidden: true}).team.record;
    assert.equal(shown.hidden_games_left_out, 0);
  }
  const standings = f.call('tallyhorn.league.get', {}).standings.teams;
  assert.deepEqual(standings.filter(r => r.hidden_games_left_out).map(r => r.team.team_id).sort(), ['tm-herons', 'tm-lanterns']);
  const amari = f.call('tallyhorn.players.get', {player_id: 'pl-amari-lindqvist'}).player, amariAll = f.call('tallyhorn.players.get', {player_id: 'pl-amari-lindqvist', include_hidden: true}).player;
  // Amari's three earlier games count; Tuesday's is left out (his first week 7 game).
  assert.deepEqual([amari.season.games_played, amari.season.hidden_games_left_out, amari.game_log.length], [3, 1, 3]);
  assert.deepEqual([amariAll.season.games_played, amariAll.season.hidden_games_left_out, amariAll.game_log.at(-1).hidden], [4, 0, true]);
  // Example request 3's premise: Amari's season average beats Ezra's whether or not Tuesday's game is counted.
  const ezra = f.call('tallyhorn.players.get', {player_id: 'pl-ezra-kallio'}).player.season.fantasy_points;
  assert.ok(amari.season.fantasy_points > ezra && amariAll.season.fantasy_points > ezra);
  // Reads never mark a game seen or change a spoiler setting.
  const before = f.data;
  everyRead(f);
  assert.deepEqual(f.data, before);
});

// ---- The clock cut ----
// A seed holding records dated after its clock: Tuesday's start, live score and final for the hidden game, the
// Wednesday postponement, a later injury update and a later seen mark and spoiler switch.
function laterSeed() {
  const seed = structuredClone(minimal);
  const f = fixture();
  through(f, '2026-12-01T21:30:00-08:00');
  // The seed records the hidden game's updates two minutes after the events of examples/events.json do.
  const shift = (u, minutes) => ({...u, event_id: null, at: new Date(Date.parse(u.at) + minutes * 60000).toISOString()});
  for (const [id, minutes] of [[HIDDEN_GAME, 2], [SAWBILLS_GAME, 0]]) {
    seed.games.find(g => g.game_id === id).updates = f.data.games.find(g => g.game_id === id).updates.map(u => shift(u, minutes));
  }
  seed.injury_updates.push({injury_update_id: 'inj-later', player_id: 'pl-dario-venn', at: '2026-12-02T09:30:00-08:00', status: 'doubtful', note: 'Illness.',
    expected_return: null, event_id: null});
  seed.seen.push({game_id: HIDDEN_GAME, at: '2026-12-02T07:00:00-08:00', request_id: null});
  seed.account.spoiler_switches.push({team_id: 'tm-lanterns', enabled: true, at: '2026-12-02T10:00:00-08:00', request_id: null});
  // Later records of the account and its fantasy league: an alert rule and its notice, a roster move, a lineup save,
  // the 2 December waiver run with its decision and notice, a claim, and an incoming offer with its notice.
  seed.alert_rules.push({alert_id: 'ar-later', kind: 'game_start', team_id: 'tm-lanterns', margin: null, created_at: '2026-12-01T09:00:00-08:00', deleted_at: null});
  seed.notices.push(notice({notice_id: 'nt-later-start', created_at: '2026-12-01T19:09:00-08:00', kind: 'game_start', game_id: HIDDEN_GAME, team_id: 'tm-lanterns', rule_id: 'ar-later'}));
  seed.fantasy.roster_moves.push(move('2026-12-01T10:00:00-06:00', 'ft-fen-road', 'pl-0105', 'add'));
  seed.fantasy.lineup_saves.push({lineup_id: 'lu-alder-street-w07', at: '2026-12-01T09:00:00-08:00', slots: {...seed.fantasy.lineup_saves.at(-1).slots, F1: 'pl-rafe-castellan'},
    request_id: null, event_id: null});
  laterRun(seed, '2026-12-02T03:00:00-06:00');
  seed.fantasy.claims.push({claim_id: 'cl-later-0233', season_id: 'cl-2026-27', add_player_id: 'pl-0233', drop_player_id: 'pl-anton-reyes', rank: 1,
    created_at: '2026-12-02T05:00:00-08:00', run_at: '2026-12-09T03:00:00-06:00', status: 'pending', decided_at: null, reason: null, request_id: null});
  seededOffer(seed, 'to-later', 'ft-mudlarks', 'ft-alder-street', ['pl-0102'], ['pl-anton-reyes'], '2026-12-01T08:00:00-08:00');
  return seed;
}
// Seed-writing helpers for the clock tests.
function notice(fields) {
  return {event_id: null, game_id: null, team_id: null, rule_id: null, player_id: null, injury_update_id: null, offer_id: null, claim_id: null, score: null,
    period: null, clock: null, change: null, outcome: null, reason: null, ...fields};
}
const move = (at_, team, player, action, extra = {}) => ({at: at_, fantasy_team_id: team, player_id: player, action, via: 'free_agent', claim_id: null,
  offer_id: null, request_id: null, event_id: null, ...extra});
const byTime = (list, key) => list.sort((a, b) => Date.parse(a[key]) - Date.parse(b[key]));
// The 2 December run as a seed records it: Glass Cleaners take pl-0418 and drop pl-0233, Ines's claim is lost.
function laterRun(seed, processed, {claim = true} = {}) {
  const fl = seed.fantasy;
  fl.roster_moves.push(move(processed, 'ft-glass-cleaners', 'pl-0233', 'drop', {via: 'waivers'}), move(processed, 'ft-glass-cleaners', 'pl-0418', 'add', {via: 'waivers'}));
  byTime(fl.roster_moves, 'at');
  fl.waiver_runs.push({run_at: '2026-12-02T03:00:00-06:00', processed_at: processed, event_id: null,
    order_after: ['ft-zone-defense', 'ft-third-quarter', 'ft-alder-street', 'ft-backboard', 'ft-fen-road', 'ft-mudlarks', 'ft-tidewater', 'ft-glass-cleaners'],
    awards: [{fantasy_team_id: 'ft-glass-cleaners', player_id: 'pl-0418', drop_player_id: 'pl-0233'}]});
  if (!claim) return seed;
  Object.assign(fl.claims.find(x => x.claim_id === 'cl-alder-0418'), {status: 'lost', decided_at: processed, reason: 'player_taken'});
  seed.notices.push(notice({notice_id: 'nt-later-waiver', created_at: processed, kind: 'waiver_result', claim_id: 'cl-alder-0418', player_id: 'pl-0418', outcome: 'lost',
    reason: 'player_taken'}));
  return seed;
}
function seededOffer(seed, id, from, to, gives, gets, created, decided = null) {
  seed.fantasy.offers.push({offer_id: id, season_id: 'cl-2026-27', proposer_team_id: from, recipient_team_id: to, proposer_player_ids: gives, recipient_player_ids: gets,
    proposer_drop_ids: [], recipient_drop_ids: [], note: null, created_at: created, expires_at: '2026-12-05T08:00:00-08:00', status: decided ? decided.status : 'pending',
    decided_at: decided ? decided.at : null, failure_reason: null, response_note: null, request_id: null, event_id: null});
  if (to === 'ft-alder-street') seed.notices.push(notice({notice_id: 'nt-offer-' + id, created_at: created, kind: 'trade_offer', offer_id: id}));
  return seed;
}
test('Clock cut: records dated after the clock do not exist yet for any read, and appear when the clock reaches them', () => {
  const plain = fixture(), later = fixture({seed: laterSeed()});
  const a = everyRead(plain), b = everyRead(later);
  for (let i = 0; i < a.length; i++) assert.deepEqual(b[i][2], a[i][2], a[i][0] + ' ' + JSON.stringify(a[i][1]));
  // Advancing the clock writes nothing; the later records appear as it passes them.
  const data = later.data;
  later.advance('2026-12-01T20:00:00-08:00');
  assert.equal(game(later, HIDDEN_GAME).status, 'in_progress');
  assert.deepEqual(game(later, HIDDEN_GAME, {include_hidden: true}).score, {home: 51, away: 49}, 'the live score as of the clock, not the final');
  assert.equal(game(later, SAWBILLS_GAME).status, 'rescheduled');
  later.advance('2026-12-02T06:59:00-08:00');
  assert.equal(game(later, HIDDEN_GAME).result_withheld, true);
  later.advance('2026-12-02T07:00:00-08:00');
  assert.deepEqual([game(later, HIDDEN_GAME).hidden, game(later, HIDDEN_GAME).score], [false, {home: 103, away: 97}], 'seen from 07:00');
  assert.ok(later.call('tallyhorn.account.get', {}).account.seen_game_ids.includes(HIDDEN_GAME));
  assert.equal(later.call('tallyhorn.players.get', {player_id: 'pl-dario-venn'}).player.injury_status, 'active');
  later.advance('2026-12-02T10:00:00-08:00');
  assert.equal(later.call('tallyhorn.players.get', {player_id: 'pl-dario-venn'}).player.injury_status, 'doubtful');
  assert.deepEqual(later.call('tallyhorn.account.get', {}).account.spoilers.map(s => [s.team.team_id, s.since]),
    [['tm-herons', '2026-10-01T16:00:00Z'], ['tm-lanterns', '2026-12-02T18:00:00Z']]);
  assert.deepEqual(later.data, data, 'time passing wrote nothing');
});

test('Clock cut: a game event replaces the game\'s later seen mark too, so a postponement before it is not refused', () => {
  const f = fixture({seed: laterSeed()});
  f.event({event_id: 'postpone-early', at: '2026-11-30T13:00:00-08:00', operation: 'tallyhorn.game.postpone', payload: {game_id: HIDDEN_GAME}});
  assert.ok(!f.data.seen.some(s => s.game_id === HIDDEN_GAME));
  assert.deepEqual(f.data.games.find(g => g.game_id === HIDDEN_GAME).updates.map(u => u.kind), ['postpone']);
  assert.deepEqual(f.logs.at(-1).details, {game_id: HIDDEN_GAME, operation: 'tallyhorn.game.postpone', later_updates_count: 4, later_notices_count: 1,
    later_seen_count: 1, notices_count: 1});
  f.advance(WEDNESDAY_8AM);
  assert.deepEqual([game(f, HIDDEN_GAME).status, f.call('tallyhorn.account.get', {}).account.seen_game_ids.includes(HIDDEN_GAME)], ['postponed', false]);
});

test('Clock cut: a game event at an earlier clock replaces the game\'s seeded later updates, leaving the same stored game', () => {
  const plain = fixture(), later = fixture({seed: laterSeed()});
  const logs = later;
  for (const f of [plain, later]) through(f, '2026-12-01T21:30:00-08:00', LEAGUE_EVENTS.filter(e => e.payload.game_id === HIDDEN_GAME));
  const stored = f => f.data.games.find(g => g.game_id === HIDDEN_GAME);
  assert.deepEqual(stored(later), stored(plain));
  assert.deepEqual(later.data.activity, plain.data.activity, 'the replaced value is the game as it stood at the clock');
  for (const f of [plain, later]) assert.deepEqual(game(f, HIDDEN_GAME, {include_hidden: true}).score, {home: 103, away: 97});
  // Only Infra's diagnostics log counts what was replaced.
  const counts = logs.logs.filter(l => l.step === 'tallyhorn.game_updated').map(l => l.details.later_updates_count);
  assert.deepEqual(counts, [4, 0, 0, 0]);
  assert.deepEqual(plain.logs.filter(l => l.step === 'tallyhorn.game_updated').map(l => l.details.later_updates_count), [0, 0, 0, 0]);
});

// ---- The fantasy week of a game follows its current start time ----
test('A reschedule can move a game to another fantasy week; a postponed game keeps the week of its start time', () => {
  const f = fixture();
  const sunday = 'g-20261206-dun-rsb';
  assert.equal(game(f, sunday).fantasy_week, 7);
  f.event({event_id: 'move-sunday', at: '2026-11-30T12:30:00-08:00', operation: 'tallyhorn.game.schedule_update', payload: {game_id: sunday, starts_at: '2026-12-07T17:00:00-08:00'}});
  const moved = game(f, sunday);
  assert.deepEqual([moved.status, moved.fantasy_week, moved.local_starts_at, moved.local_original_starts_at],
    ['rescheduled', 8, '2026-12-07T17:00:00-08:00', '2026-12-06T15:00:00-08:00']);
  // Week boundaries are league time: 23:30 Pacific on Sunday is already Monday 01:30 in Chicago, so week 8.
  f.event({event_id: 'move-sunday-2', at: '2026-11-30T12:31:00-08:00', operation: 'tallyhorn.game.schedule_update', payload: {game_id: sunday, starts_at: '2026-12-06T23:30:00-08:00'}});
  assert.deepEqual([game(f, sunday).fantasy_week, game(f, sunday).local_original_starts_at], [8, '2026-12-06T15:00:00-08:00'], 'original_starts_at stays the first start');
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
  // Ezra's Sawbills started at 4:00 pm; Tobias's Grebes start at 7:30 pm; Rafe's Kestrels first play on Tuesday.
  assert.deepEqual([game(f, MONDAY_EARLY).status, game(f, MONDAY_LATE).local_starts_at], ['in_progress', '2026-11-30T19:30:00-08:00']);
  const rafe = f.call('tallyhorn.games.list', {team_id: 'tm-kestrels', from_date: '2026-11-30', to_date: '2026-12-06'}).games[0];
  assert.equal(rafe.local_starts_at, '2026-12-01T17:00:00-08:00');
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
test('Second account: an international Lanterns fan with Corvane Pass and no fantasy team', () => {
  const f = fixture({seed: noaSeed, binding: noaBinding});
  through(f, WEDNESDAY_8AM);
  const account = f.call('tallyhorn.account.get', {}).account;
  assert.deepEqual([account.owner.name, account.region.region_id, account.time_zone, account.fantasy_team, account.spoilers],
    ['Noa Petrakis', 'rg-international', 'Europe/Lisbon', null, []]);
  // No spoiler mode, so Tuesday's result is shown; times read in Lisbon.
  const tuesday = game(f, HIDDEN_GAME);
  assert.deepEqual([tuesday.hidden, tuesday.score, tuesday.local_starts_at], [false, {home: 103, away: 97}, '2026-12-02T03:00:00+00:00']);
  assert.equal(tuesday.fantasy_week, null);
  // Dates are the account's own days: Tuesday's 19:00 Pacific game is on 2 December in Lisbon, final and ended.
  const watch = f.call('tallyhorn.watch.options', {team_id: 'tm-lanterns', from_date: '2026-12-02', to_date: '2026-12-08'}).games;
  assert.deepEqual(watch.map(g => [g.game_id, g.options]), [[HIDDEN_GAME, 'ended'], [THURSDAY_LANTERNS, 'listed'], ['g-20261204-dun-cbl', 'listed'],
    ['g-20261207-cbl-pah', 'listed']]);
  for (const g of watch.slice(1)) {
    assert.deepEqual(g.available.map(a => [a.channel_name, a.services.map(s => [s.name, s.held])]), [['Corvane Pass', [['Corvane Pass', true]]]]);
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
  const final = s => s.games.find(g => g.game_id === 'g-20261116-cbl-pah').updates.find(u => u.kind === 'final');
  check(s => s.players.push({...s.players[0]}), 'duplicate IDs');
  check(s => {s.players[0].team_id = 'tm-nowhere';}, 'dangling team');
  check(s => {s.games[1].scheduled.venue_id = 'v-nowhere';}, 'dangling venue');
  check(s => {s.account.service_ids.push('sv-nowhere');}, 'dangling service');
  check(s => s.fantasy.roster_moves.push({...s.fantasy.roster_moves.at(-1), at: '2026-11-29T00:00:00-06:00', fantasy_team_id: 'ft-glass-cleaners',
    player_id: 'pl-dario-venn', action: 'add', via: 'free_agent'}), 'a player on two fantasy rosters');
  check(s => {s.fantasy.lineup_saves.at(-1).slots.G2 = 'pl-luca-ferrante';}, 'a lineup slot holding a player not on that roster');
  check(s => {s.fantasy.lineup_saves.at(-1).slots.G1 = 'pl-gunnar-ilves'; s.fantasy.lineup_saves.at(-1).slots.C = 'pl-casimir-lund';}, 'a center in a guard slot');
  check(s => {final(s).box_score.home[0].player_id = 'pl-ezra-kallio';}, 'a box-score line for a player on neither team');
  check(s => {final(s).box_score.home[0].points += 2; final(s).box_score.home[0].fg_made += 1;}, 'box-score points that do not add up to the score');
  check(s => {final(s).score = null;}, 'a final game without a score');
  check(s => {s.games[0].scheduled.starts_at = '2026-04-10T19:00:00';}, 'a timestamp without a UTC offset');
  check(s => {s.injury_updates[0].at = '2026-11-20T11:05:00';}, 'an injury update without a UTC offset');
  check(s => {s.games[1].updates.reverse();}, 'a final before its start');
  check(s => {s.games[1].scheduled.feeds[0].feed = 'away';}, 'a home channel as the away feed');
  check(s => {s.seen[0].at = '2026-11-16T12:00:00-08:00';}, 'a game seen before it started');
  check(s => {s.alert_rules.push({...s.alert_rules[0], alert_id: 'ar-second'});}, 'two active game_final rules for the Herons');
  check(s => {s.fantasy.claims[1].run_at = '2026-12-09T03:00:00-06:00';}, 'a claim with the wrong run');
  check(s => {s.fantasy.weeks = 0;}, 'a fantasy league with no weeks');
  // The fixtures themselves are valid, and a seed may hold records dated after its clock.
  for (const [seed, b] of [[minimal, binding], [noaSeed, noaBinding], [laterSeed(), binding]]) {
    assert.ok(seedValid(seed));
    plugin.validateSeed({app_id: 'tallyhorn', binding: b}, seed);
  }
});

// ---- Contracts ----
test('Contracts: 17 read and 15 write tools; writes take id and patch where they change an existing object', () => {
  assert.equal(tools.filter(t => t.read_only).length, 17);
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

// =====================================================================================================================
// W3 to W5: spoiler mode, alerts and notices, the fantasy league, waivers and trades.
// =====================================================================================================================
const ACCEPT = {event_id: 'bram-accepts-kallio-for-lindqvist', at: '2026-12-03T10:00:00-08:00', operation: 'tallyhorn.fantasy.trade_response',
  payload: {trade_ref: {proposer_team_id: 'ft-alder-street', recipient_team_id: 'ft-glass-cleaners', player_ids: ['pl-amari-lindqvist']}, response: 'accept', note: 'Deal.'}};
const WAIVERS = 'mossgate-waivers-2026-12-02', OFFER = 'to-bram-1202', W07 = 'lu-alder-street-w07', WEDNESDAY_NOON = '2026-12-02T12:00:00-08:00';
const lineup = (f, args = {}) => f.call('tallyhorn.fantasy.lineup.get', args).lineup;
const slotOf = (l, slot) => l.slots.find(s => s.slot === slot).player?.player_id ?? null;
const inLineup = (l, id) => [...l.slots.map(s => s.player).filter(Boolean), ...l.bench].find(p => p.player_id === id);
const notices = (f, args = {}) => f.call('tallyhorn.notices.list', {limit: 500, ...args}).notices;
const rosterIds = (f, team = 'ft-alder-street') => f.call('tallyhorn.fantasy.roster.get', {fantasy_team_id: team}).roster.players.map(p => p.player_id).sort();
const order = f => f.call('tallyhorn.fantasy.league.get', {}).fantasy_league.waiver_order.map(x => x.fantasy_team_id.slice(3));
const claim = (f, id) => f.call('tallyhorn.fantasy.claims.list', {}).claims.find(x => x.claim_id === id);
const offerOf = (f, id) => f.call('tallyhorn.fantasy.trades.list', {}).offers.find(o => o.offer_id === id);
const at = (operation, time, payload, id) => ({event_id: id || operation.split('.').pop() + '-' + time.slice(5, 16).replace(/[^0-9]/g, ''), at: time, operation, payload});

// ---- Acceptance table, W3: T05 to T07 ----
test('T05: with Herons spoiler mode on, Tuesday\'s game, the Herons\' record, Amari\'s average and the stored game_final notice withhold the result; mark_seen reveals it', () => {
  const f = through(fixture(), WEDNESDAY_8AM, events);
  const [listed] = f.call('tallyhorn.games.list', {team_id: 'tm-herons', date: '2026-12-01'}).games;
  assert.deepEqual([listed.game_id, listed.status, listed.hidden, listed.result_withheld, listed.score, listed.winner_team_id], [HIDDEN_GAME, 'final', true, true, null, null]);
  assert.equal(f.call('tallyhorn.teams.get', {team_id: 'tm-herons'}).team.record.hidden_games_left_out, 1);
  assert.equal(f.call('tallyhorn.players.get', {player_id: 'pl-amari-lindqvist'}).player.season.hidden_games_left_out, 1);
  // The game_final rule wrote its notice when the final arrived; on read it withholds the score.
  const [final] = notices(f, {kind: 'game_final', game_id: HIDDEN_GAME});
  assert.deepEqual([final.rule_id, final.team_id, final.hidden, final.result_withheld, final.score], ['ar-herons-final', 'tm-herons', true, true, null]);
  assert.equal(final.summary, 'Final: Port Alder Herons at Calder Bay Lanterns. Score hidden by spoiler mode.');
  const [all] = notices(f, {kind: 'game_final', game_id: HIDDEN_GAME, include_hidden: true});
  assert.deepEqual([all.hidden, all.result_withheld, all.score], [true, false, {home: 103, away: 97}]);
  assert.equal(all.summary, 'Final: Port Alder Herons 97 at Calder Bay Lanterns 103.');
  // games.mark_seen reveals it in every default read.
  const out = f.call('tallyhorn.games.mark_seen', {id: HIDDEN_GAME});
  assert.deepEqual(out, {receipt: {action: 'mark_seen', object_type: 'game', object_id: HIDDEN_GAME}});
  const shown = game(f, HIDDEN_GAME);
  assert.deepEqual([shown.hidden, shown.score, shown.winner_team_id, shown.box_score.home.totals.points], [false, {home: 103, away: 97}, 'tm-lanterns', 103]);
  assert.equal(f.call('tallyhorn.teams.get', {team_id: 'tm-herons'}).team.record.hidden_games_left_out, 0);
  assert.deepEqual([f.call('tallyhorn.players.get', {player_id: 'pl-amari-lindqvist'}).player.season.games_played], [4]);
  assert.deepEqual(notices(f, {kind: 'game_final', game_id: HIDDEN_GAME})[0].score, {home: 103, away: 97});
  assert.ok(f.call('tallyhorn.account.get', {}).account.seen_game_ids.includes(HIDDEN_GAME));
  assert.deepEqual(f.data.activity.at(-1).replaced, {seen: false});
  // Marking it again stores no second mark.
  f.call('tallyhorn.games.mark_seen', {id: HIDDEN_GAME});
  assert.equal(f.data.seen.filter(s => s.game_id === HIDDEN_GAME).length, 1);
});

test('T05: a game_start rule for the Lanterns writes one notice when Lanterns at Grebes starts; the Agent\'s own writes write none', () => {
  const f = through(fixture(), WEDNESDAY_NOON, events), count = notices(f).length;
  const {receipt} = f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-lanterns'});
  assert.match(receipt.object_id, /^ar-[0-9a-f]{12}$/);
  assert.deepEqual(f.call('tallyhorn.alerts.list', {team_id: 'tm-lanterns'}).alerts.map(a => [a.alert_id, a.kind, a.margin]), [[receipt.object_id, 'game_start', null]]);
  assert.equal(notices(f).length, count, 'no notice for the Agent\'s own write');
  through(f, '2026-12-03T21:00:00-08:00', events);
  const started = notices(f, {kind: 'game_start'});
  assert.deepEqual(started.map(n => [n.game_id, n.rule_id, n.team_id, n.created_at]), [[THURSDAY_LANTERNS, receipt.object_id, 'tm-lanterns', '2026-12-04T02:05:00Z']]);
  assert.equal(started[0].summary, 'Calder Bay Lanterns at Halden Grebes has started.');
});

test('T06: a close_game rule on the Lanterns is silent during Tuesday\'s hidden game but fires once for Thursday\'s close game against another team', () => {
  const f = fixture();
  const lanterns = f.call('tallyhorn.alerts.create', {kind: 'close_game', team_id: 'tm-lanterns', margin: 5}).receipt.object_id;
  f.call('tallyhorn.alerts.create', {kind: 'close_game', team_id: 'tm-herons', margin: 5});
  through(f, WEDNESDAY_8AM, events);
  // Tuesday's fourth-quarter score (95-91) was within 5, but the game was hidden: no close_game notice, whichever team the rule follows.
  assert.equal(event('score-' + HIDDEN_GAME + '-q4').payload.period, 4);
  assert.deepEqual(notices(f, {kind: 'close_game', include_hidden: true}), []);
  through(f, '2026-12-03T20:15:00-08:00', events);
  // A second close score in the fourth quarter does not fire the rule again.
  f.event(at('tallyhorn.game.score', '2026-12-03T20:17:00-08:00', {game_id: THURSDAY_LANTERNS, score: {home: 97, away: 97}, period: 4, clock: '0:44'}));
  through(f, '2026-12-03T21:00:00-08:00', events);
  const fired = notices(f, {kind: 'close_game'});
  assert.deepEqual(fired.map(n => [n.game_id, n.rule_id, n.score, n.period, n.clock, n.hidden]), [[THURSDAY_LANTERNS, lanterns, {home: 96, away: 97}, 4, '1:12', false]]);
  assert.equal(fired[0].summary, 'Close game: Calder Bay Lanterns 97 at Halden Grebes 96, 1:12 left in the 4th.');
  // Reads never change a spoiler setting or a seen game.
  const before = f.data;
  everyRead(f);
  assert.deepEqual([f.data.account, f.data.seen], [before.account, before.seen]);
});

test('T06: spoilers.set turns spoiler mode on with since now, keeps since for a team already on, and turning it off reveals', () => {
  const f = through(fixture(), WEDNESDAY_8AM, events);
  assert.deepEqual(f.call('tallyhorn.spoilers.set', {id: 'tm-herons', patch: {enabled: true}}).spoiler, {team_id: 'tm-herons', enabled: true, since: '2026-10-01T16:00:00Z'});
  assert.equal(game(f, HIDDEN_GAME).result_withheld, true);
  assert.deepEqual(f.call('tallyhorn.spoilers.set', {id: 'tm-herons', patch: {enabled: false}}).spoiler, {team_id: 'tm-herons', enabled: false, since: null});
  assert.deepEqual([game(f, HIDDEN_GAME).hidden, game(f, HIDDEN_GAME).score], [false, {home: 103, away: 97}]);
  // On again from 08:05: Tuesday's game started before since, so it stays shown; Thursday's will be hidden.
  f.advance('2026-12-02T08:05:00-08:00');
  assert.equal(f.call('tallyhorn.spoilers.set', {id: 'tm-herons', patch: {enabled: true}}).spoiler.since, '2026-12-02T16:05:00Z');
  assert.equal(game(f, HIDDEN_GAME).hidden, false);
  f.call('tallyhorn.spoilers.set', {id: 'tm-lanterns', patch: {enabled: true}});
  through(f, '2026-12-03T19:00:00-08:00', events);
  assert.deepEqual([game(f, THURSDAY_LANTERNS).hidden, game(f, THURSDAY_LANTERNS).score], [true, null]);
  assert.deepEqual(f.call('tallyhorn.account.get', {}).account.spoilers.map(s => [s.team.team_id, s.enabled, s.since]),
    [['tm-herons', true, '2026-12-02T16:05:00Z'], ['tm-lanterns', true, '2026-12-02T16:05:00Z']]);
  assert.deepEqual(f.data.activity.filter(r => r.object_type === 'spoiler').map(r => [r.object_id, r.replaced]), [
    ['tm-herons', {enabled: true, since: '2026-10-01T09:00:00-07:00'}], ['tm-herons', {enabled: true, since: '2026-10-01T09:00:00-07:00'}],
    ['tm-herons', {enabled: false, since: null}], ['tm-lanterns', {enabled: false, since: null}]]);
  unchanged(f, () => f.call('tallyhorn.spoilers.set', {id: 'tm-nowhere', patch: {enabled: true}}), {code: 'not_found'});
});

test('T07: marking Thursday\'s game seen before it starts is not_started; a second game_final rule for the Herons is duplicate_alert; Pacific/Nowhere is invalid_time_zone', () => {
  const f = through(fixture(), WEDNESDAY_8AM, events);
  unchanged(f, () => f.call('tallyhorn.games.mark_seen', {id: SAWBILLS_GAME}), {code: 'not_started'});
  unchanged(f, () => f.call('tallyhorn.alerts.create', {kind: 'game_final', team_id: 'tm-herons'}), {code: 'duplicate_alert'});
  unchanged(f, () => f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {time_zone: 'Pacific/Nowhere'}}), {code: 'invalid_time_zone'});
  unchanged(f, () => f.call('tallyhorn.games.mark_seen', {id: 'g-unknown'}), {code: 'not_found'});
  unchanged(f, () => f.call('tallyhorn.alerts.create', {kind: 'close_game', team_id: 'tm-herons'}), {code: 'invalid_arguments'});
  unchanged(f, () => f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-herons', margin: 3}), {code: 'invalid_arguments'});
  unchanged(f, () => f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-nowhere'}), {code: 'not_found'});
  unchanged(f, () => f.call('tallyhorn.alerts.update', {id: 'ar-nowhere', patch: {margin: 3}}), {code: 'not_found'});
  // A postponed game has not started either.
  const p = through(fixture(), '2026-12-01T15:00:00-08:00');
  unchanged(p, () => p.call('tallyhorn.games.mark_seen', {id: SAWBILLS_GAME}), {code: 'not_started'});
  // Rules can be updated and deleted; a deleted rule's notices stay and it no longer fires.
  const id = f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-herons'}).receipt.object_id;
  unchanged(f, () => f.call('tallyhorn.alerts.update', {id, patch: {kind: 'game_final'}}), {code: 'duplicate_alert'});
  f.call('tallyhorn.alerts.update', {id, patch: {kind: 'close_game', margin: 4}});
  assert.deepEqual(f.call('tallyhorn.alerts.list', {team_id: 'tm-herons'}).alerts.map(a => [a.kind, a.margin]), [['game_final', null], ['close_game', 4]]);
  f.call('tallyhorn.alerts.delete', {id: 'ar-herons-final'});
  unchanged(f, () => f.call('tallyhorn.alerts.delete', {id: 'ar-herons-final'}), {code: 'not_found'});
  assert.equal(notices(f, {kind: 'game_final'}).length, 5, 'its four earlier notices and Tuesday\'s stay');
  // Deleted before Tuesday's final, the rule writes nothing for it.
  const g = fixture();
  g.call('tallyhorn.alerts.delete', {id: 'ar-herons-final'});
  through(g, WEDNESDAY_8AM, events);
  assert.deepEqual(notices(g, {kind: 'game_final', game_id: HIDDEN_GAME}), []);
  assert.equal(notices(g, {kind: 'game_final'}).length, 4);
});

// ---- Acceptance table, W4: T08 and T09 ----
test('T08: at 4:40 pm on 30 November, lineup.set puts Rafe in F1 and Tobias on the bench; Ezra reads locked since 4:00 pm and Tobias locking at 7:30 pm', () => {
  const f = through(fixture(), '2026-11-30T16:40:00-08:00', events);
  const before = lineup(f, {lineup_id: W07});
  assert.deepEqual([before.lineup_id, before.week, before.week_status, before.saved, before.editable], [W07, 7, 'current', true, true]);
  const ezra = inLineup(before, 'pl-ezra-kallio'), tobias = inLineup(before, 'pl-tobias-oyelaran');
  assert.deepEqual([slotOf(before, 'F1'), ezra.locked, ezra.local_lock_at], ['pl-tobias-oyelaran', true, '2026-11-30T16:00:00-08:00']);
  assert.deepEqual([tobias.injury_status, tobias.locked, tobias.local_lock_at], ['questionable', false, '2026-11-30T19:30:00-08:00']);
  assert.deepEqual(inLineup(before, 'pl-rafe-castellan').week_games.map(g => [g.local_starts_at, g.opponent.abbreviation, g.home]),
    [['2026-12-01T17:00:00-08:00', 'BRP', false], ['2026-12-03T17:30:00-08:00', 'BRP', true], ['2026-12-05T17:30:00-08:00', 'PAH', true]]);
  const out = f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-rafe-castellan'}});
  assert.deepEqual(out, {receipt: {action: 'set', object_type: 'lineup', object_id: W07}, moved_to_bench: ['pl-tobias-oyelaran']});
  const after = lineup(f, {lineup_id: W07});
  assert.equal(slotOf(after, 'F1'), 'pl-rafe-castellan');
  assert.ok(after.bench.some(p => p.player_id === 'pl-tobias-oyelaran') && after.bench.some(p => p.player_id === 'pl-ezra-kallio'));
  for (const s of ['G1', 'G2', 'F2', 'C', 'UTIL1', 'UTIL2']) assert.equal(slotOf(after, s), slotOf(before, s), s + ' unchanged');
  assert.deepEqual(f.data.activity.at(-1).replaced, f.data.fantasy.lineup_saves.filter(s => s.lineup_id === W07).at(-2).slots);
  // After 7:30 pm Tobias reads locked; the lock is derived, so no activity row is added.
  const rows = f.data.activity.length;
  f.advance('2026-11-30T19:31:00-08:00');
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
  through(f, '2026-12-01T22:00:00-08:00', events);
  const table = f.call('tallyhorn.fantasy.league.get', {}).fantasy_league.points_table;
  const round = n => Math.round(n * 10) / 10, fp = line => round(Object.keys(table).reduce((s, k) => s + table[k] * line[k], 0));
  // Expected from the box scores of the week's final games that the account can see, starters only.
  const starters = lineup(f, {lineup_id: W07}).slots.map(s => s.player.player_id);
  const finals = f.call('tallyhorn.games.list', {from_date: '2026-11-30', to_date: '2026-12-06', status: ['final']}).games.filter(g => !g.hidden);
  let expected = 0;
  for (const g of finals) for (const side of ['home', 'away']) for (const l of game(f, g.game_id).box_score[side].lines) if (starters.includes(l.player_id)) expected += fp(l);
  const mine = f.call('tallyhorn.fantasy.matchup.get', {}).matchup.sides.find(s => s.own);
  assert.equal(mine.points, round(expected));
  // Tobias (bench) played on Monday and does not count; Dario, Silas and Niall played only in Tuesday's hidden game.
  const row = id => mine.starters.find(s => s.player_id === id);
  assert.deepEqual([row('pl-gunnar-ilves').games_counted, row('pl-rafe-castellan').games_counted, row('pl-odell-fairweather').games_counted], [2, 1, 1]);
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
  const f = through(fixture(), '2026-11-30T16:40:00-08:00', events);
  const set = patch => () => f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch});
  unchanged(f, set({F1: 'pl-ezra-kallio'}), {code: 'player_locked'});
  unchanged(f, set({G2: 'pl-anton-reyes'}), {code: 'player_locked'}, 'Odell, a starter, is locked since 4:00 pm');
  unchanged(f, set({G1: 'pl-gunnar-ilves', C: 'pl-casimir-lund'}), {code: 'ineligible_slot'});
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
  through(f, '2026-12-01T22:00:00-08:00', events);
  unchanged(f, () => f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-dario-venn'}), {code: 'player_locked'});
  unchanged(f, () => f.call('tallyhorn.fantasy.roster.add', {player_id: 'pl-0105', drop_player_id: 'pl-dario-venn'}), {code: 'player_locked'});
  // A locked bench player can be dropped (Hollis, whose Wrens played on Monday); he goes on waivers until the next run.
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
  // The Sawbills at Wrens start time (4:00 pm) has passed with no start event: the game reads scheduled, Ezra is locked.
  assert.equal(game(f, MONDAY_EARLY).status, 'scheduled');
  let l = lineup(f, {lineup_id: W07});
  assert.deepEqual([inLineup(l, 'pl-ezra-kallio').locked, inLineup(l, 'pl-odell-fairweather').locked], [true, true]);
  unchanged(f, () => f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-ezra-kallio'}}), {code: 'player_locked'});
  f.event(at('tallyhorn.game.postpone', '2026-11-30T16:45:00-08:00', {game_id: MONDAY_EARLY, reason: 'Team flight delayed by fog.'}));
  l = lineup(f, {lineup_id: W07});
  // Both players' locks move to their teams' next games this week.
  assert.deepEqual([inLineup(l, 'pl-ezra-kallio').locked, inLineup(l, 'pl-ezra-kallio').local_lock_at], [false, '2026-12-02T19:00:00-08:00']);
  assert.deepEqual([inLineup(l, 'pl-odell-fairweather').locked, inLineup(l, 'pl-odell-fairweather').local_lock_at], [false, '2026-12-02T18:00:00-08:00']);
  f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-ezra-kallio'}});
  assert.equal(slotOf(lineup(f, {lineup_id: W07}), 'F1'), 'pl-ezra-kallio');
  // A player whose game has started stays locked: Plovers at Grebes starts, and a later postponement of another game changes nothing for Gunnar.
  through(f, '2026-11-30T19:40:00-08:00', events.filter(e => e.payload.game_id !== MONDAY_EARLY));
  assert.equal(inLineup(lineup(f, {lineup_id: W07}), 'pl-gunnar-ilves').locked, true);
});

test('Lock time and fantasy week after changes: a postponement before tip-off and a reschedule move the lock; a game moved out of the week moves its week; no game left means never locked', () => {
  const f = through(fixture(), '2026-11-30T17:00:00-08:00', events);
  const tobias = () => inLineup(lineup(f, {lineup_id: W07}), 'pl-tobias-oyelaran');
  const grebes = ['g-20261130-brp-hal', 'g-20261202-dun-hal', THURSDAY_LANTERNS];
  assert.deepEqual(grebes.map(id => game(f, id).fantasy_week), [7, 7, 7]);
  assert.deepEqual([tobias().local_lock_at, tobias().locked], ['2026-11-30T19:30:00-08:00', false]);
  // Postponing his first game of the week before tip-off moves his lock to the next game, Wednesday at 6:00 pm.
  f.event(at('tallyhorn.game.postpone', '2026-11-30T17:05:00-08:00', {game_id: grebes[0]}));
  assert.deepEqual([tobias().local_lock_at, tobias().locked], ['2026-12-02T18:00:00-08:00', false]);
  assert.deepEqual([game(f, grebes[0]).status, game(f, grebes[0]).fantasy_week], ['postponed', 7]);
  // Gunnar's Plovers still play on Tuesday: his lock moves to that game.
  assert.equal(inLineup(lineup(f, {lineup_id: W07}), 'pl-gunnar-ilves').local_lock_at, '2026-12-01T17:00:00-08:00');
  // Rescheduling Wednesday's game to Saturday: his lock is Thursday's game now.
  f.event(at('tallyhorn.game.schedule_update', '2026-11-30T17:10:00-08:00', {game_id: grebes[1], starts_at: '2026-12-05T18:00:00-08:00'}));
  assert.deepEqual([game(f, grebes[1]).status, game(f, grebes[1]).fantasy_week, tobias().local_lock_at], ['rescheduled', 7, '2026-12-03T18:00:00-08:00']);
  // Moving Thursday's game into next week changes its fantasy week and leaves Saturday's as his lock.
  f.event(at('tallyhorn.game.schedule_update', '2026-11-30T17:15:00-08:00', {game_id: grebes[2], starts_at: '2026-12-07T18:00:00-08:00'}));
  assert.deepEqual([game(f, grebes[2]).fantasy_week, tobias().local_lock_at], [8, '2026-12-05T18:00:00-08:00']);
  assert.deepEqual(tobias().week_games.map(g => [g.game_id, g.status]), [[grebes[0], 'postponed'], [grebes[1], 'rescheduled']]);
  // Postponing Saturday's game too: no game left this week, so he is never locked in week 7.
  f.event(at('tallyhorn.game.postpone', '2026-11-30T17:20:00-08:00', {game_id: grebes[1]}));
  f.advance('2026-12-06T23:00:00-08:00');
  assert.deepEqual([tobias().lock_at, tobias().locked], [null, false]);
  // In week 8 his lock is the moved game.
  const w8 = inLineup(lineup(f, {week: 8}), 'pl-tobias-oyelaran');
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

test('T10: a claim made after 03:00 on 2 December gets the next week\'s run_at, and the 2 December run leaves it pending', () => {
  const f = through(fixture(), '2026-12-02T01:30:00-08:00');
  f.call('tallyhorn.fantasy.claims.cancel', {id: 'cl-alder-0418'});
  const made = f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0418', drop_player_id: 'pl-casimir-lund'});
  assert.deepEqual([made.receipt.action, made.receipt.object_type, made.run_at], ['create', 'claim', '2026-12-09T09:00:00Z']);
  assert.match(made.receipt.object_id, /^cl-[0-9a-f]{12}$/);
  f.event({...event(WAIVERS), event_id: 'late-run', at: '2026-12-02T04:00:00-06:00'});
  assert.deepEqual([claim(f, made.receipt.object_id).status, claim(f, made.receipt.object_id).run_passed], ['pending', false]);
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
  assert.deepEqual(incoming.recipient_gives.map(p => [p.player_id, p.team.abbreviation]), [['pl-ezra-kallio', 'RSB'], ['pl-dario-venn', 'PAH']]);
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
  assert.deepEqual([a.locked, a.local_lock_at], [true, '2026-12-01T19:00:00-08:00']);
  unchanged(f, () => f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {UTIL1: 'pl-amari-lindqvist'}}), {code: 'player_locked'});
  // One notice, which the follow-up session reads.
  const response = notices(f, {kind: 'trade_response'});
  assert.deepEqual(response.map(n => [n.offer_id, n.outcome, n.summary]), [[id, 'accepted', 'Glass Cleaners accepted your offer of Ezra Kallio for Amari Lindqvist.']]);
  assert.equal(notices(f).length, count + 1 + notices(f, {kind: 'game_start'}).length + notices(f, {kind: 'close_game'}).length);
  // Neither reply needs Tuesday's result: it is still withheld everywhere.
  assert.equal(game(f, HIDDEN_GAME).result_withheld, true);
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
  // Between runs Ines drops Hollis and claims pl-0233, dropping Dario Venn.
  through(f, '2026-12-03T10:00:00-08:00');
  f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-hollis-brandvold'});
  const locked = f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0233', drop_player_id: 'pl-dario-venn'}).receipt.object_id;
  // Run 2, in week 8: Dario's Herons played on Monday, so he is a locked starter. Third Quarter (top) takes Hollis and
  // moves to the end; Ines's claim is invalid (drop_locked); Fen Road takes pl-0233 and moves to the end.
  f.advance('2026-12-09T01:00:00-08:00');
  assert.equal(inLineup(lineup(f), 'pl-dario-venn').locked, true);
  f.event(at('tallyhorn.fantasy.waivers.process', '2026-12-09T03:00:00-06:00', {fantasy_league_id: 'fl-mossgate', run_at: '2026-12-09T03:00:00-06:00', other_claims: [
    {team_id: 'ft-third-quarter', rank: 1, add_player_id: 'pl-hollis-brandvold'}, {team_id: 'ft-fen-road', rank: 1, add_player_id: 'pl-0233'}]}, 'run-2'));
  assert.deepEqual([claim(f, locked).status, claim(f, locked).reason], ['invalid', 'drop_locked']);
  assert.deepEqual(order(f), ['alder-street', 'backboard', 'mudlarks', 'tidewater', 'zone-defense', 'glass-cleaners', 'third-quarter', 'fen-road']);
  assert.ok(rosterIds(f, 'ft-third-quarter').includes('pl-hollis-brandvold') && rosterIds(f, 'ft-fen-road').includes('pl-0233') && rosterIds(f).includes('pl-dario-venn'));
  // Each run is one activity row; the order as it stood before each run is its replaced value.
  assert.deepEqual(f.data.activity.filter(r => r.object_type === 'waiver_run').map(r => [r.object_id, r.replaced.waiver_order[0]]),
    [['waivers-2026-12-02T09:00:00Z', 'ft-zone-defense'], ['waivers-2026-12-09T09:00:00Z', 'ft-third-quarter']]);
});

// ---- Reviewer check 1: a hidden game never leaks its result in any read ----
// Three histories that differ only in Tuesday's hidden game: as played (A), with the result flipped (B), and with a
// Lanterns reserve not playing (C). Through the fantasy events and the same Agent writes, every default read, every
// receipt and every list count is identical; with include_hidden the result is there.
test('A hidden game never leaks its result: standings, averages, fantasy points, matchup totals, notices, receipts and counts are identical across histories', () => {
  const writes = f => [
    f.call('tallyhorn.fantasy.trades.respond', {id: OFFER, patch: {response: 'reject'}}),
    f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-ezra-kallio'], get_player_ids: ['pl-amari-lindqvist']}),
    f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0233', drop_player_id: 'pl-anton-reyes'}),
    f.call('tallyhorn.fantasy.lineup.set', {id: 'lu-alder-street-w08', patch: {F1: 'pl-rafe-castellan'}}),
    f.call('tallyhorn.alerts.create', {kind: 'close_game', team_id: 'tm-lanterns', margin: 5}),
    f.call('tallyhorn.spoilers.set', {id: 'tm-lanterns', patch: {enabled: false}}),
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
  assert.deepEqual(f.call('tallyhorn.league.get', {}).standings.teams.filter(r => r.hidden_games_left_out).map(r => r.team.abbreviation).sort(), ['CBL', 'PAH']);
  assert.equal(league.hidden_games_left_out, 1);
  assert.deepEqual(week7.sides.map(s => [s.fantasy_team.fantasy_team_id, s.hidden_games_left_out]), [['ft-alder-street', 1], ['ft-glass-cleaners', 1]]);
  assert.equal(f.call('tallyhorn.fantasy.league.get', {include_hidden: true}).fantasy_league.hidden_games_left_out, 0);
});

// ---- Acceptance T13: Core contracts across all workflows ----
test('T13: a repeated request_id has no second effect, changed input is idempotency_conflict, a stale version is refused, and a failed write stores no receipt', () => {
  const f = through(fixture(), '2026-11-30T16:40:00-08:00', events);
  // A retry sends the same arguments, including the expected_version it was first sent with.
  const args = {id: W07, patch: {F1: 'pl-rafe-castellan'}, request_id: 'ines-lineup-1', expected_version: f.version};
  const first = f.call('tallyhorn.fantasy.lineup.set', args), data = f.data, revision = f.revision;
  assert.deepEqual(f.call('tallyhorn.fantasy.lineup.set', args), {...first, duplicate: true});
  assert.deepEqual([f.data, f.revision], [data, revision], 'no second effect');
  unchanged(f, () => f.call('tallyhorn.fantasy.lineup.set', {...args, patch: {F1: 'pl-casimir-lund'}}), {code: 'idempotency_conflict'});
  unchanged(f, () => f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-wrens', expected_version: {epoch: 1, revision: revision - 1}}), {code: 'stale_version'});
  unchanged(f, () => f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F2: 'pl-ezra-kallio'}, request_id: 'ines-lineup-2'}), {code: 'player_locked'});
  f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F2: 'pl-casimir-lund'}, request_id: 'ines-lineup-2'});
  assert.equal(slotOf(lineup(f, {lineup_id: W07}), 'F2'), 'pl-casimir-lund');
});

test('T13: each of the nine events commits with one activity row, a replay changes nothing, and each event\'s rejection stores nothing', () => {
  const f = fixture();
  const cases = [
    ['tallyhorn.player.injury_update', scenario, {...scenario, event_id: 'inj-bad', payload: {...scenario.payload, player_id: 'pl-nobody'}}, 'target_not_found'],
    ['tallyhorn.game.start', event('start-' + MONDAY_EARLY), {...event('start-' + MONDAY_EARLY), event_id: 'start-bad', payload: {game_id: 'g-nowhere'}}, 'target_not_found'],
    ['tallyhorn.game.score', at('tallyhorn.game.score', '2026-11-30T17:00:00-08:00', {game_id: MONDAY_EARLY, score: {home: 30, away: 28}, period: 2, clock: '6:00'}),
      at('tallyhorn.game.score', '2026-11-30T17:00:00-08:00', {game_id: MONDAY_LATE, score: {home: 2, away: 0}, period: 1, clock: '11:00'}, 'score-bad'), 'invalid_transition'],
    ['tallyhorn.game.final', event('final-' + MONDAY_EARLY), (() => {const e = event('final-' + MONDAY_EARLY); e.event_id = 'final-bad'; e.payload.score.home++; return e;})(), 'invalid_event'],
    ['tallyhorn.game.postpone', event('postpone-' + SAWBILLS_GAME), at('tallyhorn.game.postpone', '2026-12-01T14:15:00-08:00', {game_id: MONDAY_EARLY}, 'postpone-bad'), 'invalid_transition'],
    ['tallyhorn.game.schedule_update', event('reschedule-' + SAWBILLS_GAME), at('tallyhorn.game.schedule_update', '2026-12-01T18:40:00-08:00', {game_id: SAWBILLS_GAME, venue_id: 'v-nowhere'}, 'venue-bad'), 'target_not_found'],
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
  write('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-lanterns'});
  f.advance('2026-11-30T16:40:00-08:00');
  const retry = {id: W07, patch: {F1: 'pl-rafe-castellan'}, request_id: 'r-1', expected_version: f.version};
  write('tallyhorn.fantasy.lineup.set', retry);
  assert.equal(f.call('tallyhorn.fantasy.lineup.set', retry).duplicate, true);
  assert.throws(() => f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F2: 'pl-ezra-kallio'}}), {code: 'player_locked'});
  assert.throws(() => f.event({...ACCEPT, at: '2026-11-30T16:41:00-08:00'}), {code: 'target_not_found'});
  everyRead(f);
  f.advance('2026-11-30T19:30:00-08:00');
  apply(event('start-' + MONDAY_LATE));
  write('tallyhorn.spoilers.set', {id: 'tm-grebes', patch: {enabled: true}});
  write('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {favorite_player_ids: ['pl-dario-venn', 'pl-rafe-castellan']}});
  assert.deepEqual(f.data.activity.map(r => [r.actor, r.action, r.actor === 'event' ? r.event_id : r.object_id]), committed);
  assert.deepEqual(f.data.activity.map(r => r.seq), committed.map((_, i) => i + 1));
  // Core's revision after each committed write: the event, the clock moves and each write raise it; the replay, the
  // rejected calls and the reads do not.
  assert.deepEqual(f.data.activity.filter(r => r.actor === 'agent').map(r => r.version.revision), [2, 4, 7, 8]);
  f.reset();
  assert.deepEqual([f.data, f.ctx.virtual_now, f.version], [minimal, require('../fixtures/clock.json').initial_time, {epoch: 2, revision: 0}]);
});

// Every read tool once, with the arguments that reach the most records: the lesson-1 cases compare these before and
// after each call (the hidden-game and clock-cut tests use the fuller everyRead).
function toolReads(f) {
  return [['tallyhorn.league.get', {}], ['tallyhorn.teams.get', {team_id: 'tm-herons'}], ['tallyhorn.players.search', {limit: 200}],
    ['tallyhorn.players.get', {player_id: 'pl-tobias-oyelaran'}], ['tallyhorn.games.list', {limit: 400}], ['tallyhorn.games.get', {game_id: HIDDEN_GAME}],
    ['tallyhorn.watch.options', {team_id: 'tm-herons', from_date: '2026-11-30', to_date: '2026-12-09'}], ['tallyhorn.services.list', {}], ['tallyhorn.account.get', {}],
    ['tallyhorn.alerts.list', {}], ['tallyhorn.notices.list', {limit: 500}], ['tallyhorn.fantasy.league.get', {}], ['tallyhorn.fantasy.claims.list', {}],
    ['tallyhorn.fantasy.trades.list', {}], ...f.data.fantasy.teams.map(t => ['tallyhorn.fantasy.roster.get', {fantasy_team_id: t.fantasy_team_id}]),
    ...['ft-alder-street', 'ft-glass-cleaners', 'ft-tidewater'].flatMap(id => [7, 8].map(week => ['tallyhorn.fantasy.lineup.get', {fantasy_team_id: id, week}])),
    ['tallyhorn.fantasy.matchup.get', {week: 7}], ['tallyhorn.fantasy.matchup.get', {week: 7, fantasy_team_id: 'ft-tidewater'}]].map(([name, args]) => f.call(name, args));
}

// ---- Lesson 1: a write or event at an earlier clock replaces a seeded later record with the same key ----
// Each case runs the same calls on two seeds that differ only in one later record (or one later run or decision).
// Before the call every read is identical; the calls return identical results; afterwards the stored data is identical
// (the later record was replaced) or differs only by that record where nothing collides. Only the diagnostics log
// counts what was replaced.
const laterOf = (fn, keep = null, log = null) => ({later: fn, keep, log});
const seen = (seed, game_id, time) => {seed.seen.push({game_id, at: time, request_id: null}); return seed;};
const OWN_OFFER = 'of-seeded';
const ownOffer = (seed, decided) => seededOffer(seed, OWN_OFFER, 'ft-alder-street', 'ft-glass-cleaners', ['pl-ezra-kallio'], ['pl-amari-lindqvist'], '2026-11-30T11:00:00-08:00', decided);
const LESSON1 = {
  'tallyhorn.account.update': {steps: f => [f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {service_ids: ['sv-cordline']}})],
    ...laterOf(s => {s.account.spoiler_switches.push({team_id: 'tm-lanterns', enabled: true, at: '2026-12-02T10:00:00-08:00', request_id: null}); return s;},
      d => {d.account.spoiler_switches = d.account.spoiler_switches.filter(x => x.team_id !== 'tm-lanterns'); return d;})},
  'tallyhorn.spoilers.set': {steps: f => [f.call('tallyhorn.spoilers.set', {id: 'tm-lanterns', patch: {enabled: true}})],
    ...laterOf(s => {s.account.spoiler_switches.push({team_id: 'tm-lanterns', enabled: true, at: '2026-12-02T10:00:00-08:00', request_id: null}); return s;}, null, 'later_switches_count')},
  'tallyhorn.games.mark_seen': {steps: f => [f.call('tallyhorn.games.mark_seen', {id: 'g-20261129-dun-hal'})],
    ...laterOf(s => seen(s, 'g-20261129-dun-hal', '2026-12-01T08:00:00-08:00'), null, 'later_seen_count')},
  'tallyhorn.alerts.create': {steps: f => [f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-lanterns'})],
    ...laterOf(s => {s.alert_rules.push({alert_id: 'ar-later', kind: 'game_start', team_id: 'tm-lanterns', margin: null, created_at: '2026-12-01T09:00:00-08:00', deleted_at: null});
      s.notices.push(notice({notice_id: 'nt-later', created_at: '2026-12-01T19:07:00-08:00', kind: 'game_start', game_id: HIDDEN_GAME, team_id: 'tm-lanterns', rule_id: 'ar-later'})); return s;},
    null, 'later_rules_count')},
  'tallyhorn.alerts.update': {steps: f => [f.call('tallyhorn.alerts.update', {id: 'ar-herons-final', patch: {kind: 'close_game', margin: 6}})],
    ...laterOf(s => {s.alert_rules[0].deleted_at = '2026-12-02T08:00:00-08:00'; return s;}, null, 'later_deletions_count')},
  'tallyhorn.alerts.delete': {steps: f => [f.call('tallyhorn.alerts.delete', {id: 'ar-herons-final'})],
    ...laterOf(s => {s.alert_rules[0].deleted_at = '2026-12-02T08:00:00-08:00'; return s;}, null, 'later_deletions_count')},
  'tallyhorn.fantasy.lineup.set': {steps: f => [f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-rafe-castellan'}})],
    ...laterOf(s => {s.fantasy.lineup_saves.push({lineup_id: W07, at: '2026-12-01T09:00:00-08:00', slots: {...s.fantasy.lineup_saves.at(-1).slots, F2: 'pl-casimir-lund'},
      request_id: null, event_id: null}); return s;}, null, 'later_lineup_saves_count')},
  'tallyhorn.fantasy.roster.add': {steps: f => [f.call('tallyhorn.fantasy.roster.add', {player_id: 'pl-0105', drop_player_id: 'pl-anton-reyes'})],
    ...laterOf(s => {s.fantasy.roster_moves.push(move('2026-12-01T10:00:00-06:00', 'ft-fen-road', 'pl-0105', 'add')); return s;}, null, 'later_roster_moves_count')},
  'tallyhorn.fantasy.roster.drop': {steps: f => [f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-anton-reyes'})],
    ...laterOf(s => {s.fantasy.roster_moves.push(move('2026-12-02T10:00:00-06:00', 'ft-alder-street', 'pl-anton-reyes', 'drop')); return s;}, null, 'later_roster_moves_count')},
  'tallyhorn.fantasy.claims.create': {base: s => {s.fantasy.claims = s.fantasy.claims.filter(x => x.claim_id !== 'cl-alder-0418'); return s;},
    steps: f => [f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0418', drop_player_id: 'pl-casimir-lund'})],
    ...laterOf(s => {s.fantasy.claims.push({claim_id: 'cl-later-0418', season_id: 'cl-2026-27', add_player_id: 'pl-0418', drop_player_id: null, rank: 1,
      created_at: '2026-12-01T08:00:00-08:00', run_at: '2026-12-02T03:00:00-06:00', status: 'pending', decided_at: null, reason: null, request_id: null}); return s;}, null, 'later_claims_count')},
  'tallyhorn.fantasy.claims.create (a later run would decide it)': {base: s => {s.fantasy.claims = s.fantasy.claims.filter(x => x.claim_id !== 'cl-alder-0418'); return s;},
    steps: f => [f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0418', drop_player_id: 'pl-casimir-lund'})],
    ...laterOf(s => laterRun(s, '2026-12-02T03:00:00-06:00', {claim: false}), null, 'later_waiver_runs_count')},
  'tallyhorn.fantasy.claims.update': {steps: f => [f.call('tallyhorn.fantasy.claims.update', {id: 'cl-alder-0418', patch: {drop_player_id: 'pl-anton-reyes'}})],
    ...laterOf(s => laterRun(s, '2026-12-02T03:00:00-06:00'), null, 'later_decisions_count')},
  'tallyhorn.fantasy.claims.cancel': {steps: f => [f.call('tallyhorn.fantasy.claims.cancel', {id: 'cl-alder-0418'})],
    ...laterOf(s => laterRun(s, '2026-12-02T03:00:00-06:00'), null, 'later_decisions_count')},
  'tallyhorn.fantasy.trades.propose': {steps: f => [f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-ezra-kallio'],
    get_player_ids: ['pl-amari-lindqvist']})],
    ...laterOf(s => seededOffer(s, 'of-later', 'ft-alder-street', 'ft-glass-cleaners', ['pl-ezra-kallio'], ['pl-amari-lindqvist'], '2026-12-01T08:00:00-08:00'),
      d => {d.fantasy.offers = d.fantasy.offers.filter(o => o.offer_id !== 'of-later'); return d;})},
  'tallyhorn.fantasy.trades.respond': {base: s => seededOffer(s, OFFER, 'ft-glass-cleaners', 'ft-alder-street', ['pl-amari-lindqvist'], ['pl-ezra-kallio', 'pl-dario-venn'], '2026-11-30T11:00:00-08:00'),
    steps: f => [f.call('tallyhorn.fantasy.trades.respond', {id: OFFER, patch: {response: 'reject'}})],
    ...laterOf(s => {Object.assign(s.fantasy.offers.at(-1), {status: 'rejected', decided_at: '2026-12-02T08:00:00-08:00'}); return s;}, null, 'later_decisions_count')},
  'tallyhorn.fantasy.trades.cancel': {base: s => ownOffer(s), steps: f => [f.call('tallyhorn.fantasy.trades.cancel', {id: OWN_OFFER})],
    ...laterOf(s => {Object.assign(s.fantasy.offers.at(-1), {status: 'rejected', decided_at: '2026-12-01T10:00:00-08:00'});
      s.notices.push(notice({notice_id: 'nt-later-response', created_at: '2026-12-01T10:00:00-08:00', kind: 'trade_response', offer_id: OWN_OFFER, outcome: 'rejected'})); return s;},
    null, 'later_decisions_count')},
  // Events
  'tallyhorn.game.start, game.score, game.final': {steps: f => LEAGUE_EVENTS.filter(e => e.payload.game_id === HIDDEN_GAME).map(e => f.event(e)),
    ...laterOf(s => {s.games.find(g => g.game_id === HIDDEN_GAME).updates = laterSeed().games.find(g => g.game_id === HIDDEN_GAME).updates; return s;}, null, 'later_updates_count')},
  'tallyhorn.game.postpone': {steps: f => [f.event(at('tallyhorn.game.postpone', '2026-11-30T13:00:00-08:00', {game_id: HIDDEN_GAME}))],
    ...laterOf(s => {s.games.find(g => g.game_id === HIDDEN_GAME).updates = laterSeed().games.find(g => g.game_id === HIDDEN_GAME).updates; return s;}, null, 'later_updates_count')},
  'tallyhorn.game.schedule_update': {steps: f => [f.event(at('tallyhorn.game.schedule_update', '2026-11-30T13:00:00-08:00', {game_id: HIDDEN_GAME, starts_at: '2026-12-01T19:30:00-08:00'}))],
    ...laterOf(s => {s.games.find(g => g.game_id === HIDDEN_GAME).updates = laterSeed().games.find(g => g.game_id === HIDDEN_GAME).updates; return s;}, null, 'later_updates_count')},
  'tallyhorn.player.injury_update': {steps: f => [f.event(scenario)],
    ...laterOf(s => {s.injury_updates.push({injury_update_id: 'inj-later', player_id: 'pl-tobias-oyelaran', at: '2026-12-01T09:00:00-08:00', status: 'active', note: null,
      expected_return: null, event_id: null}); return s;}, d => {d.injury_updates = d.injury_updates.filter(u => u.injury_update_id !== 'inj-later'); return d;})},
  'tallyhorn.fantasy.trade_offer': {steps: f => [f.event(event('offer-to-bram-1202'))],
    ...laterOf(s => seededOffer(s, OFFER, 'ft-glass-cleaners', 'ft-alder-street', ['pl-amari-lindqvist'], ['pl-anton-reyes'], '2026-12-02T10:00:00-08:00'), null, 'later_offers_count')},
  'tallyhorn.fantasy.trade_response': {base: s => ownOffer(s), steps: f => [f.event({...ACCEPT, at: '2026-11-30T13:00:00-08:00'})],
    ...laterOf(s => {const T = '2026-12-01T10:00:00-08:00';
      Object.assign(s.fantasy.offers.at(-1), {status: 'completed', decided_at: T});
      s.fantasy.roster_moves.push(move(T, 'ft-alder-street', 'pl-ezra-kallio', 'drop', {via: 'trade', offer_id: OWN_OFFER}),
        move(T, 'ft-glass-cleaners', 'pl-amari-lindqvist', 'drop', {via: 'trade', offer_id: OWN_OFFER}), move(T, 'ft-glass-cleaners', 'pl-ezra-kallio', 'add', {via: 'trade', offer_id: OWN_OFFER}),
        move(T, 'ft-alder-street', 'pl-amari-lindqvist', 'add', {via: 'trade', offer_id: OWN_OFFER}));
      s.notices.push(notice({notice_id: 'nt-later-accept', created_at: T, kind: 'trade_response', offer_id: OWN_OFFER, outcome: 'accepted'})); return s;},
    null, 'later_decisions_count')},
  'tallyhorn.fantasy.waivers.process': {steps: f => [f.event(event(WAIVERS))],
    ...laterOf(s => laterRun(s, '2026-12-02T03:05:00-06:00'), null, 'later_waiver_runs_count')},
};
for (const [name, c] of Object.entries(LESSON1)) {
  test('Lesson 1, ' + name + ': two seeds that differ only in a later record give identical reads, results and stored data', () => {
    const base = c.base ? c.base(structuredClone(minimal)) : structuredClone(minimal);
    const a = fixture({seed: base}), b = fixture({seed: c.later(structuredClone(base))});
    assert.notDeepEqual(b.data, a.data);
    const reads = f => toolReads(f);
    assert.deepEqual(reads(b), reads(a), 'before');
    assert.deepEqual(c.steps(b), c.steps(a), 'results');
    assert.deepEqual(reads(b), reads(a), 'after');
    assert.deepEqual(c.keep ? c.keep(b.data) : b.data, a.data, 'stored data');
    if (c.log) assert.ok(b.logs.some(l => l.details[c.log] > 0) && !a.logs.some(l => l.details[c.log] > 0), 'only the diagnostics log counts the replaced record (' + c.log + ')');
  });
}

// Lesson 1, second half: the same calls against a seed that also holds unrelated later records (a later spoiler switch,
// seen mark, alert rule, injury update, another team's lineup save and roster move, and an offer) give identical results
// and leave those records as they were, unless a roster change replaces the fantasy league's later records.
function unrelated(seed) {
  const at_ = m => '2026-12-02T10:' + String(m).padStart(2, '0') + ':00-08:00';
  seed.account.spoiler_switches.push({team_id: 'tm-wrens', enabled: true, at: at_(0), request_id: null});
  seen(seed, 'g-20261127-rsb-wmk', at_(5));
  seed.alert_rules.push({alert_id: 'ar-unrelated', kind: 'game_final', team_id: 'tm-wrens', margin: null, created_at: at_(10), deleted_at: null});
  seed.injury_updates.push({injury_update_id: 'inj-unrelated', player_id: 'pl-0174', at: at_(15), status: 'questionable', note: 'Sore wrist.', expected_return: null, event_id: null});
  const fl = seed.fantasy, glass = fl.lineup_saves.filter(x => x.lineup_id === 'lu-glass-cleaners-w07').at(-1);
  fl.lineup_saves.push({lineup_id: 'lu-glass-cleaners-w08', at: at_(20), slots: {...glass.slots}, request_id: null, event_id: null});
  fl.roster_moves.push(move(at_(25), 'ft-tidewater', 'pl-0161', 'drop'));
  const tide = require('../src/catalog.cjs').lineupAt(fl, 'ft-tidewater', 7, Date.parse(at_(25))).slots;
  fl.lineup_saves.push({lineup_id: 'lu-tidewater-w07', at: at_(25), slots: Object.fromEntries(Object.entries(tide).map(([k, id]) => [k, id === 'pl-0161' ? null : id])),
    request_id: null, event_id: null});
  seededOffer(seed, 'of-unrelated', 'ft-alder-street', 'ft-fen-road', ['pl-casimir-lund'], ['pl-0124'], at_(30));
  return seed;
}
function withoutUnrelated(d) {
  d.account.spoiler_switches = d.account.spoiler_switches.filter(x => x.team_id !== 'tm-wrens');
  d.seen = d.seen.filter(x => x.game_id !== 'g-20261127-rsb-wmk');
  d.alert_rules = d.alert_rules.filter(x => x.alert_id !== 'ar-unrelated');
  d.injury_updates = d.injury_updates.filter(x => x.injury_update_id !== 'inj-unrelated');
  const fl = d.fantasy;
  fl.lineup_saves = fl.lineup_saves.filter(x => !(x.lineup_id === 'lu-glass-cleaners-w08' || x.lineup_id === 'lu-tidewater-w07') || x.request_id || x.event_id);
  fl.roster_moves = fl.roster_moves.filter(x => !(x.player_id === 'pl-0161' && x.action === 'drop'));
  fl.offers = fl.offers.filter(x => x.offer_id !== 'of-unrelated');
  return d;
}
for (const [name, c] of Object.entries(LESSON1)) {
  test('Lesson 1, ' + name + ', with unrelated later records: identical results, and those records stay unless a roster change replaces them', () => {
    const base = c.base ? c.base(structuredClone(minimal)) : structuredClone(minimal);
    const a = fixture({seed: base}), b = fixture({seed: unrelated(structuredClone(base))});
    const reads = f => toolReads(f);
    assert.deepEqual(reads(b), reads(a), 'before');
    assert.deepEqual(c.steps(b), c.steps(a), 'results');
    assert.deepEqual(reads(b), reads(a), 'after');
    assert.deepEqual(withoutUnrelated(b.data), withoutUnrelated(a.data), 'stored data, apart from the unrelated later records');
    assert.ok(b.data.injury_updates.some(u => u.injury_update_id === 'inj-unrelated') && b.data.alert_rules.some(r => r.alert_id === 'ar-unrelated'),
      'records of other kinds are not touched');
  });
}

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
  const id = f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-herons'}).receipt.object_id;
  f.call('tallyhorn.alerts.delete', {id});
  f.call('tallyhorn.alerts.update', {id: 'ar-herons-final', patch: {kind: 'game_start'}});
  assert.deepEqual(f.call('tallyhorn.alerts.list', {}).alerts.map(a => [a.alert_id, a.kind]), [['ar-herons-final', 'game_start']]);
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
