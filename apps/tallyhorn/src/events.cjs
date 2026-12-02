'use strict';
// Infra-applied incoming events. Core deduplicates event IDs, sets the clock to event.at and rolls back failures, so a
// failed event changes nothing and stores no receipt. Events name seeded records by ID: an unknown game, player, team,
// venue or channel fails with target_not_found, and an event out of order fails with invalid_transition. Every notice
// comes from an event.
const {fail, instant, utc, insertByTime} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const {eventActivity} = require('./activity.cjs');
const c = require('./catalog.cjs');
const fx = require('./fantasy.cjs');
const notices = require('./notices.cjs');
const {checkUpdate} = require('./model.cjs');

const blank = {score: null, period: null, clock: null, box_score: null, starts_at: null, venue_id: null, feeds: null, reason: null};
const stateOf = s => ({status: s.status, starts_at: s.starts_at, original_starts_at: s.original_starts_at, venue_id: s.venue_id,
  feeds: s.feeds, score: s.score, period: s.period, clock: s.clock});

// Game events. A game event at time T writes one dated update. Updates the seed recorded for the same game after T
// (for example a final recorded in a dataset loaded at an earlier clock) never happen in this run: the event replaces
// them, with the notices about the game and the account's seen marks for it dated after T. The diagnostics log counts
// what was replaced. Score alerts and schedule-change notices follow from the update.
function gameEvent(ctx, data, event, kind, fields) {
  const p = event.payload, t = instant(event.at), game = data.games.find(g => g.game_id === p.game_id);
  if (!game) fail('target_not_found', 'Game ' + p.game_id + ' does not exist in Tallyhorn.');
  const later = game.updates.filter(u => instant(u.at) > t).length;
  game.updates = game.updates.filter(u => instant(u.at) <= t);
  const laterNotices = data.notices.filter(n => n.game_id === game.game_id && instant(n.created_at) > t).length;
  data.notices = data.notices.filter(n => n.game_id !== game.game_id || instant(n.created_at) <= t);
  const laterSeen = data.seen.filter(s => s.game_id === game.game_id && instant(s.at) > t).length;
  data.seen = data.seen.filter(s => s.game_id !== game.game_id || instant(s.at) <= t);
  const state = c.gameAt(game, t), before = stateOf(state);
  const update = {at: event.at, event_id: event.event_id, kind, ...blank, ...fields};
  // An update out of order is invalid_transition; otherwise its content is checked (invalid_event, or target_not_found
  // for an unknown venue, channel or player).
  const problem = c.step(structuredClone(state), update);
  if (problem?.transition) fail('invalid_transition', 'Game ' + game.game_id + ': ' + problem.message + '.');
  const idx = {seasons: c.byId(data.seasons, 'season_id'), players: c.byId(data.players, 'player_id'), venues: c.byId(data.venues, 'venue_id'),
    channels: c.byId(data.channels, 'channel_id'), current: data.league.current_season_id};
  checkUpdate(idx, game, update, 'invalid_event', event.operation + ' for ' + game.game_id);
  if (problem) fail('invalid_event', 'Game ' + game.game_id + ': ' + problem.message + '.');
  game.updates.push(update);
  let written = 0;
  if (kind === 'start') written = notices.alertNotices(data, event, game.game_id, 'game_start');
  if (kind === 'score') written = notices.alertNotices(data, event, game.game_id, 'close_game');
  if (kind === 'final') written = notices.alertNotices(data, event, game.game_id, 'game_final');
  if (kind === 'postpone' || kind === 'schedule') written = notices.scheduleNotice(data, event, game, before, stateOf(c.gameAt(game, t)));
  eventActivity(data, event, {object_type: 'game', object_id: game.game_id, replaced: before});
  log(ctx, 'tallyhorn.game_updated', {game_id: game.game_id, operation: event.operation, later_updates_count: later, later_notices_count: laterNotices,
    later_seen_count: laterSeen, notices_count: written});
  return data;
}

// An injury update adds a dated record to the player's history; his status is the latest update made by the clock.
// Its ID is the event ID. The note is task-authored text and is shown as written.
function injuryUpdate(ctx, data, e) {
  const p = e.payload;
  if (!data.players.some(x => x.player_id === p.player_id)) fail('target_not_found', 'Player ' + p.player_id + ' does not exist in Tallyhorn.');
  if (data.injury_updates.some(u => u.injury_update_id === e.event_id)) fail('duplicate_id', 'Injury update ' + e.event_id + ' already exists.');
  const previous = c.view(data, e.at).injuries.get(p.player_id)?.at(-1) ?? null;
  const update = {injury_update_id: e.event_id, player_id: p.player_id, at: e.at, status: p.status, note: p.note ?? null,
    expected_return: p.expected_return ?? null, event_id: e.event_id};
  data.injury_updates.push(update);
  const written = notices.injuryNotice(data, e, update);
  eventActivity(data, e, {object_type: 'injury_update', object_id: e.event_id,
    replaced: previous ? {status: previous.status, note: previous.note, expected_return: previous.expected_return} : {status: 'active'}});
  log(ctx, 'tallyhorn.injury_updated', {player_id: p.player_id, injury_update_id: e.event_id, notices_count: written});
  return data;
}

// ---- Fantasy events ----
function league(data) {
  if (!data.fantasy) fail('target_not_found', 'The account has no fantasy league.');
  return data.fantasy;
}
function knownTeams(f, ids) {
  for (const id of ids) if (!f.teams.some(x => x.fantasy_team_id === id)) fail('target_not_found', 'Fantasy team ' + id + ' does not exist in Tallyhorn.');
}
function knownPlayers(data, ids) {
  for (const id of ids) if (!data.players.some(x => x.player_id === id)) fail('target_not_found', 'Player ' + id + ' does not exist in Tallyhorn.');
}

// Another manager's offer to the account's team, under the offer_id the task chooses. A seeded offer with that ID made
// after the event never happens in this run; an offer that already exists under it is duplicate_id.
function tradeOffer(ctx, data, e) {
  const f = league(data), p = e.payload, T = instant(e.at);
  knownTeams(f, [p.proposer_team_id, p.recipient_team_id]);
  const drops = p.proposer_drop_ids ?? [];
  knownPlayers(data, [...p.proposer_player_ids, ...p.recipient_player_ids, ...drops]);
  if (p.recipient_team_id !== f.account_team_id || p.proposer_team_id === f.account_team_id) {
    fail('invalid_event', 'A trade_offer event is another manager\'s offer to the account\'s team.');
  }
  const existing = f.offers.find(o => o.offer_id === p.offer_id);
  if (existing && instant(existing.created_at) <= T) fail('duplicate_id', 'Trade offer ' + p.offer_id + ' already exists.');
  const replaced = existing ? 1 : 0;
  f.offers = f.offers.filter(o => o.offer_id !== p.offer_id);
  data.notices = data.notices.filter(n => n.offer_id !== p.offer_id);
  const v = c.view(data, e.at), on = (team, ids) => ids.every(id => v.rosters.holder.get(id)?.fantasy_team_id === team);
  if (!on(p.proposer_team_id, [...p.proposer_player_ids, ...drops]) || !on(p.recipient_team_id, p.recipient_player_ids)) {
    fail('invalid_event', 'The offer names a player who is not on that team\'s roster.');
  }
  if (!p.proposer_player_ids.length && !p.recipient_player_ids.length) fail('invalid_event', 'A trade offer moves at least one player.');
  if (instant(p.expires_at) <= T) fail('invalid_event', 'The offer expires before it is made.');
  f.offers.push({offer_id: p.offer_id, season_id: f.season_id, proposer_team_id: p.proposer_team_id, recipient_team_id: p.recipient_team_id,
    proposer_player_ids: [...p.proposer_player_ids], recipient_player_ids: [...p.recipient_player_ids], proposer_drop_ids: [...drops], recipient_drop_ids: [],
    note: p.note ?? null, created_at: e.at, expires_at: p.expires_at, status: 'pending', decided_at: null, failure_reason: null, response_note: null,
    request_id: null, event_id: e.event_id});
  notices.add(data, e, 'offer', {kind: 'trade_offer', offer_id: p.offer_id});
  eventActivity(data, e, {object_type: 'offer', object_id: p.offer_id, replaced: null});
  log(ctx, 'tallyhorn.trade_offered', {offer_id: p.offer_id, later_offers_count: replaced});
  return data;
}

// The other manager's answer to an offer the account made, found by trade_ref: pending, unexpired offers from the
// proposer to the recipient that include every listed player. None is target_not_found, more than one is
// ambiguous_target. An acceptance whose checks fail marks the offer failed with the reason and leaves both rosters
// unchanged. Each outcome writes one trade_response notice.
function tradeResponse(ctx, data, e) {
  const f = league(data), p = e.payload, T = instant(e.at), ref = p.trade_ref;
  knownTeams(f, [ref.proposer_team_id, ref.recipient_team_id]);
  knownPlayers(data, [...ref.player_ids, ...(p.recipient_drop_ids ?? [])]);
  const matches = ref.proposer_team_id === f.account_team_id ? fx.matchingOffers(c.view(data, e.at), ref) : [];
  if (!matches.length) fail('target_not_found', 'No pending offer from ' + ref.proposer_team_id + ' to ' + ref.recipient_team_id + ' includes ' + (ref.player_ids.join(', ') || 'those players') + '.');
  if (matches.length > 1) fail('ambiguous_target', matches.length + ' pending offers match; name more players in trade_ref.');
  const id = matches[0].offer_id, drops = p.recipient_drop_ids ?? [];
  const counts = fx.decidedLater(f.offers.find(o => o.offer_id === id), T) ? fx.discardLaterFantasy(data, T) : {};
  const offer = f.offers.find(o => o.offer_id === id);
  if (drops.some(x => offer.recipient_player_ids.includes(x))) fail('invalid_event', 'A player cannot be both traded and dropped.');
  let outcome = 'rejected', reason = null;
  if (p.response === 'accept') {
    reason = fx.tradeProblem(c.view(data, e.at), offer, drops);
    if (reason) outcome = 'failed';
    else {
      outcome = 'accepted';
      fx.addCounts(counts, fx.discardLaterFantasy(data, T));
      fx.completeTrade(data, T, e.at, offer, drops, {event_id: e.event_id});
    }
  }
  Object.assign(offer, {status: {accepted: 'completed', rejected: 'rejected', failed: 'failed'}[outcome], decided_at: e.at, failure_reason: reason,
    response_note: p.note ?? null, recipient_drop_ids: outcome === 'accepted' ? [...drops] : []});
  notices.add(data, e, 'response', {kind: 'trade_response', offer_id: id, outcome, reason});
  eventActivity(data, e, {object_type: 'offer', object_id: id, replaced: {status: 'pending'}});
  log(ctx, 'tallyhorn.trade_responded', {offer_id: id, ...counts});
  return data;
}

// One waiver run, for a scheduled run_at that is due and not yet processed. It carries the other managers' claims in
// its payload, because those are private to their managers; the account's pending claims with that run_at (or an
// earlier one never run) take part with them. The order rotates as each award moves its team to the end. Unclaimed
// players dropped before run_at become free agents. The account gets a notice for each of its claims decided.
function waiversProcess(ctx, data, e) {
  const f = league(data), p = e.payload, T = instant(e.at), run = instant(p.run_at), own = f.account_team_id;
  if (p.fantasy_league_id !== f.fantasy_league_id) fail('target_not_found', 'Fantasy league ' + p.fantasy_league_id + ' does not exist in Tallyhorn.');
  if (c.nextRunAfter(f, run - 1) !== run) fail('invalid_event', p.run_at + ' is not a scheduled waiver run (Wednesdays 03:00 league time).');
  if (run > T) fail('invalid_transition', 'The waiver run at ' + p.run_at + ' is not due yet.');
  knownTeams(f, p.other_claims.map(x => x.team_id));
  knownPlayers(data, p.other_claims.flatMap(x => [x.add_player_id, ...(x.drop_player_id ? [x.drop_player_id] : [])]));
  if (p.other_claims.some(x => x.team_id === own)) fail('invalid_event', 'The account\'s own claims are stored in Tallyhorn, not carried by the event.');
  const counts = fx.discardLaterFantasy(data, T), v = c.view(data, e.at);
  if (v.lastRun !== null && v.lastRun >= run) fail('invalid_transition', 'The waiver run at ' + p.run_at + ' has already been processed.');
  const mine = v.claims.filter(x => x.status === 'pending' && instant(x.run_at) <= run);
  const claims = [
    ...mine.map(x => ({team: own, claim_id: x.claim_id, rank: x.rank, order: instant(x.created_at), add_player_id: x.add_player_id, drop_player_id: x.drop_player_id})),
    ...p.other_claims.map((x, i) => ({team: x.team_id, claim_id: null, rank: x.rank, order: i, add_player_id: x.add_player_id, drop_player_id: x.drop_player_id ?? null})),
  ];
  const result = fx.runWaivers(v, claims, run);
  const moves = [];
  for (const claim of claims.filter(x => result.decided.get(x)?.status === 'won')) {
    if (claim.drop_player_id) moves.push({fantasy_team_id: claim.team, player_id: claim.drop_player_id, action: 'drop', via: 'waivers', claim_id: claim.claim_id});
    moves.push({fantasy_team_id: claim.team, player_id: claim.add_player_id, action: 'add', via: 'waivers', claim_id: claim.claim_id});
  }
  fx.moveRoster(data, T, e.at, moves, {event_id: e.event_id});
  insertByTime(f.waiver_runs, {run_at: p.run_at, processed_at: e.at, event_id: e.event_id, order_after: result.order, awards: result.awards}, 'processed_at');
  for (const claim of claims.filter(x => x.team === own)) {
    const outcome = result.decided.get(claim), stored = f.claims.find(x => x.claim_id === claim.claim_id);
    Object.assign(stored, {status: outcome.status, decided_at: e.at, reason: outcome.reason});
    notices.add(data, e, claim.claim_id, {kind: 'waiver_result', claim_id: claim.claim_id, player_id: claim.add_player_id, outcome: outcome.status, reason: outcome.reason});
  }
  eventActivity(data, e, {object_type: 'waiver_run', object_id: 'waivers-' + utc(run), replaced: {waiver_order: fx.waiverOrder(v)}});
  log(ctx, 'tallyhorn.waivers_processed', {awards_count: result.awards.length, claims_count: mine.length, ...counts});
  return data;
}

const HANDLERS = {
  'tallyhorn.game.start': (ctx, data, e) => gameEvent(ctx, data, e, 'start', {}),
  'tallyhorn.game.score': (ctx, data, e) => gameEvent(ctx, data, e, 'score', {score: e.payload.score, period: e.payload.period, clock: e.payload.clock}),
  'tallyhorn.game.final': (ctx, data, e) => gameEvent(ctx, data, e, 'final', {score: e.payload.score, period: e.payload.periods, box_score: e.payload.box_score,
    ...(e.payload.line_score ? {line_score: e.payload.line_score} : {})}),
  'tallyhorn.game.postpone': (ctx, data, e) => gameEvent(ctx, data, e, 'postpone', {reason: e.payload.reason ?? null}),
  'tallyhorn.game.schedule_update': (ctx, data, e) => gameEvent(ctx, data, e, 'schedule', {starts_at: e.payload.starts_at ?? null,
    venue_id: e.payload.venue_id ?? null, feeds: e.payload.feeds ?? null, reason: e.payload.reason ?? null}),
  'tallyhorn.player.injury_update': injuryUpdate,
  'tallyhorn.fantasy.trade_offer': tradeOffer,
  'tallyhorn.fantasy.trade_response': tradeResponse,
  'tallyhorn.fantasy.waivers.process': waiversProcess,
};

function applyEvent(ctx, data, event) {
  if (HANDLERS[event.operation]) return HANDLERS[event.operation](ctx, data, event);
  fail('invalid_event', 'Unsupported operation.');
}

module.exports = {applyEvent};
