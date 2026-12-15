'use strict';
// Shared scenario helpers for the business tests (tests/business.test.cjs) and the clock-rule tests
// (tests/clock-rule.test.cjs): the fixture's events, its key game and offer IDs, read sweeps, and seed-writing helpers.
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
// bring Monday's, Tuesday's and Wednesday's games (real games with their real scores), the injury update behind example
// request 1, and the postponement and move of Thursday's Utah game at Portland. The fantasy events in that file come with
// the fantasy workflows.
const LEAGUE_EVENTS = events.filter(e => !e.operation.startsWith('tallyhorn.fantasy.'));
// Tuesday's Minnesota at Portland (hidden by Ines's spoiler mode), Thursday's Utah at Portland (postponed on Tuesday and
// moved to Friday), Saturday's Memphis at Portland (a Prime Video exclusive), Monday's Denver at Detroit (4:00 pm) and New
// Orleans at Sacramento (7:00 pm), and Wednesday's close game, Minnesota at the Clippers.
const HIDDEN_GAME = 'g-20261201-min-por', UTAH_GAME = 'g-20261203-uta-por', SATURDAY_GAME = 'g-20261205-mem-por';
const MONDAY_GAME = 'g-20261130-nop-sac', MONDAY_EARLY = 'g-20261130-den-det', CLOSE_GAME = 'g-20261202-min-lac';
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

// ---- Hidden games (W3's rule, applied by every read in this build) ----
// Two histories that differ only in the hidden game's result: in B the Trail Blazers win Tuesday's game by the same margin.
function flipped(list = LEAGUE_EVENTS) {
  const flip = s => ({home: s.away, away: s.home});
  return list.map(e => {
    if (e.payload.game_id !== HIDDEN_GAME || !e.payload.score) return e;
    const out = structuredClone(e);
    out.payload.score = flip(e.payload.score);
    if (out.payload.box_score) {
      // Move the margin's points between the two top scorers so each side's lines add up to its new score: as threes when
      // the change is a multiple of three, otherwise as two-pointers.
      const top = side => side.reduce((a, b) => (b.points > a.points ? b : a));
      const d = out.payload.score.home - e.payload.score.home, home = top(out.payload.box_score.home), away = top(out.payload.box_score.away);
      const [k, made] = d % 3 === 0 ? [3, 'three_made'] : [2, null], n = Math.abs(d) / k, sign = Math.sign(d);
      for (const [line, dir] of [[home, sign], [away, -sign]]) {
        line.points += dir * n * k; line.fg_made += dir * n;
        if (made) line[made] += dir * n;
        if (dir > 0) {line.fg_attempted += n; if (made) line.three_attempted += n;}
      }
    }
    return out;
  });
}
// History C: the same result, but a Timberwolves reserve (Abel Nwosu) did not play; his points go to the top scorer.
function benched(list = LEAGUE_EVENTS) {
  return list.map(e => {
    if (e.event_id !== 'final-' + HIDDEN_GAME) return e;
    const out = structuredClone(e), side = out.payload.box_score.away, at = side.findIndex(l => l.player_id === 'pl-0129');
    const [gone] = side.splice(at, 1), top = side.reduce((a, b) => (b.points > a.points ? b : a));
    for (const k of ['points', 'fg_made', 'fg_attempted', 'three_made', 'three_attempted', 'ft_made', 'ft_attempted']) top[k] += gone[k];
    return out;
  });
}
function everyRead(f) {
  const calls = [
    ['tallyhorn.league.get', {}], ['tallyhorn.games.list', {}], ['tallyhorn.games.list', {team_id: 'tm-por'}], ['tallyhorn.games.list', {date: '2026-12-01'}],
    ['tallyhorn.games.get', {game_id: HIDDEN_GAME}], ['tallyhorn.watch.options', {team_id: 'tm-por', from_date: '2026-11-30', to_date: '2026-12-06'}],
    ['tallyhorn.watch.options', {team_id: 'tm-min', region_id: 'rg-international', from_date: '2026-11-30'}], ['tallyhorn.services.list', {}],
    ['tallyhorn.account.get', {}], ['tallyhorn.players.search', {limit: 200}], ['tallyhorn.players.search', {team_id: 'tm-min'}],
    ...['tm-por', 'tm-min'].map(team_id => ['tallyhorn.teams.get', {team_id}]),
    ...minimal.players.filter(p => ['tm-por', 'tm-min'].includes(p.team_id)).map(p => ['tallyhorn.players.get', {player_id: p.player_id}]),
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
// ---- The clock cut ----
// A seed holding records dated after its clock: Tuesday's start, live scores and final for the hidden game, the
// Tuesday postponement and move of Thursday's game, a later injury update and a later seen mark and spoiler switch.
function laterSeed() {
  const seed = structuredClone(minimal);
  const f = fixture();
  through(f, '2026-12-01T22:30:00-08:00');
  // The seed records the hidden game's updates two minutes after the events of examples/events.json do.
  const shift = (u, minutes) => ({...u, event_id: null, at: new Date(Date.parse(u.at) + minutes * 60000).toISOString()});
  for (const [id, minutes] of [[HIDDEN_GAME, 2], [UTAH_GAME, 0]]) {
    seed.games.find(g => g.game_id === id).updates = f.data.games.find(g => g.game_id === id).updates.map(u => shift(u, minutes));
  }
  seed.injury_updates.push({injury_update_id: 'inj-later', player_id: 'pl-dario-venn', at: '2026-12-02T09:30:00-08:00', status: 'doubtful', note: 'Illness.',
    expected_return: null, event_id: null});
  seed.seen.push({game_id: HIDDEN_GAME, at: '2026-12-02T07:00:00-08:00', request_id: null});
  seed.account.spoiler_switches.push({team_id: 'tm-min', enabled: true, at: '2026-12-02T10:00:00-08:00', request_id: null});
  // Later records of the account and its fantasy league: an alert rule and its notice, a roster move, a lineup save,
  // the 2 December waiver run with its decision and notice, a claim, and an incoming offer with its notice.
  seed.alert_rules.push({alert_id: 'ar-later', kind: 'game_start', team_id: 'tm-min', margin: null, created_at: '2026-12-01T09:00:00-08:00', deleted_at: null});
  seed.notices.push(notice({notice_id: 'nt-later-start', created_at: '2026-12-01T19:09:00-08:00', kind: 'game_start', game_id: HIDDEN_GAME, team_id: 'tm-min', rule_id: 'ar-later'}));
  seed.fantasy.roster_moves.push(move('2026-12-01T10:00:00-06:00', 'ft-fen-road', 'pl-0105', 'add'));
  seed.fantasy.lineup_saves.push({lineup_id: 'lu-alder-street-w07', at: '2026-12-01T09:00:00-08:00', slots: {...seed.fantasy.lineup_saves.at(-1).slots, F1: 'pl-rafe-castellan'},
    request_id: null, event_id: null});
  laterRun(seed, '2026-12-02T03:00:00-06:00');
  seed.fantasy.claims.push({claim_id: 'cl-later-0233', season_id: 'nba-2026-27', add_player_id: 'pl-0233', drop_player_id: 'pl-anton-reyes', rank: 1,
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
  seed.fantasy.offers.push({offer_id: id, season_id: 'nba-2026-27', proposer_team_id: from, recipient_team_id: to, proposer_player_ids: gives, recipient_player_ids: gets,
    proposer_drop_ids: [], recipient_drop_ids: [], note: null, created_at: created, expires_at: '2026-12-05T08:00:00-08:00', status: decided ? decided.status : 'pending',
    decided_at: decided ? decided.at : null, failure_reason: null, response_note: null, request_id: null, event_id: null});
  if (to === 'ft-alder-street') seed.notices.push(notice({notice_id: 'nt-offer-' + id, created_at: created, kind: 'trade_offer', offer_id: id}));
  return seed;
}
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

// Every read tool once, with the arguments that reach the most records: the lesson-1 cases compare these before and
// after each call (the hidden-game and clock-cut tests use the fuller everyRead).
function toolReads(f) {
  return [['tallyhorn.league.get', {}], ['tallyhorn.teams.get', {team_id: 'tm-por'}], ['tallyhorn.players.search', {limit: 200}],
    ['tallyhorn.players.get', {player_id: 'pl-tobias-oyelaran'}], ['tallyhorn.games.list', {limit: 400}], ['tallyhorn.games.get', {game_id: HIDDEN_GAME}],
    ['tallyhorn.watch.options', {team_id: 'tm-por', from_date: '2026-11-30', to_date: '2026-12-09'}], ['tallyhorn.services.list', {}], ['tallyhorn.account.get', {}],
    ['tallyhorn.alerts.list', {}], ['tallyhorn.notices.list', {limit: 500}], ['tallyhorn.fantasy.league.get', {}], ['tallyhorn.fantasy.claims.list', {}],
    ['tallyhorn.fantasy.trades.list', {}], ...f.data.fantasy.teams.map(t => ['tallyhorn.fantasy.roster.get', {fantasy_team_id: t.fantasy_team_id}]),
    ...['ft-alder-street', 'ft-glass-cleaners', 'ft-tidewater'].flatMap(id => [7, 8].map(week => ['tallyhorn.fantasy.lineup.get', {fantasy_team_id: id, week}])),
    ['tallyhorn.fantasy.matchup.get', {week: 7}], ['tallyhorn.fantasy.matchup.get', {week: 7, fantasy_team_id: 'ft-tidewater'}]].map(([name, args]) => f.call(name, args));
}


module.exports = {UTAH_GAME, SATURDAY_GAME, MONDAY_EARLY, CLOSE_GAME, OFFER, W07, WEDNESDAY_NOON, ACCEPT, HIDDEN_GAME, LEAGUE_EVENTS, MONDAY_GAME, WAIVERS, WEDNESDAY_8AM, at, benched, binding, byId, byTime, claim, event, events, everyRead, fixture, seedValid, flipped, game, ids, inLineup, laterRun, laterSeed, lineup, minimal, move, noaBinding, noaSeed, notice, notices, offerOf, order, plugin, rosterIds, scenario, seededOffer, slotOf, through, toolReads, tools, unchanged};
