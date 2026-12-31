'use strict';
// W5: trade offers involving the account's team. The Agent proposes, responds to and cancels offers; other managers'
// offers and responses arrive as events. A pending offer reads expired once the clock reaches expires_at. Accepting
// checks every player is still on his roster (not_on_roster), none is locked in a starting slot (player_locked) and
// both rosters stay at 12 or fewer after drops (roster_full); when the Agent accepts and a check fails, the offer stays
// pending. A completed trade moves every player to the other team's bench at once. Counter-offers are out of scope.
const {fail, instant, zonedTime, utc, newId, timeOrder} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const {agentActivity} = require('./activity.cjs');
const c = require('./catalog.cjs');
const fx = require('./fantasy.cjs');
const {requireFantasy} = require('./rosters.cjs');

const DEFAULT_EXPIRY_HOURS = 48;
// The latest expiry an offer can have: its local time is written in the account's zone (up to 14 hours ahead of UTC,
// and the zone can change later), so it must stay inside the year 9999 in every zone.
const LAST_EXPIRY = Date.parse('9999-12-30T00:00:00Z');
const shownStatus = (v, o) => o.status === 'pending' && v.t >= instant(o.expires_at) ? 'expired' : o.status;
function offerPlayer(v, id, includeHidden) {
  const p = v.players.get(id);
  return {player_id: id, name: p.name, team: c.teamRef(v, p.team_id), positions: [...p.positions], injury_status: c.injuryStatus(v, id),
    season: c.averages(v, id, includeHidden)};
}
function offerOut(v, o, includeHidden) {
  const own = v.fantasy.account_team_id, list = ids => ids.map(id => offerPlayer(v, id, includeHidden));
  return {offer_id: o.offer_id, direction: o.proposer_team_id === own ? 'outgoing' : 'incoming', proposer: fx.teamRef(v, o.proposer_team_id),
    recipient: fx.teamRef(v, o.recipient_team_id), proposer_gives: list(o.proposer_player_ids), recipient_gives: list(o.recipient_player_ids),
    proposer_drops: list(o.proposer_drop_ids), recipient_drops: list(o.recipient_drop_ids), note: o.note, created_at: utc(o.created_at),
    expires_at: utc(o.expires_at), local_expires_at: zonedTime(o.expires_at, v.tz), status: shownStatus(v, o),
    decided_at: o.decided_at === null ? null : utc(o.decided_at), failure_reason: o.failure_reason, response_note: o.response_note};
}
function tradesList(ctx, data, args, v) {
  requireFantasy(data);
  const own = v.fantasy.account_team_id;
  // Newest first; offers made at one instant the last made first (timeOrder).
  const found = timeOrder(v.offers.filter(o => (args.status === undefined || args.status.includes(shownStatus(v, o)))
    && (args.direction === undefined || (o.proposer_team_id === own ? 'outgoing' : 'incoming') === args.direction)
    && (args.from === undefined || instant(o.created_at) >= instant(args.from)) && (args.to === undefined || instant(o.created_at) <= instant(args.to))),
    o => o.created_at, {newestFirst: true});
  return {offers: found.map(o => offerOut(v, o, args.include_hidden === true))};
}

function tradesPropose(ctx, data, args) {
  const f = requireFantasy(data), T = instant(ctx.virtual_now), own = f.account_team_id, v = c.view(data, ctx.virtual_now);
  if (!f.teams.some(x => x.fantasy_team_id === args.recipient_team_id)) fail('not_found', 'Fantasy team ' + args.recipient_team_id + ' does not exist in Tallyhorn.');
  if (args.recipient_team_id === own) fail('forbidden', 'A trade offer goes to another manager\'s team.');
  const drops = args.drop_player_ids ?? [];
  if (!args.give_player_ids.length && !args.get_player_ids.length) fail('invalid_arguments', 'A trade offer moves at least one player.');
  if (drops.some(id => args.give_player_ids.includes(id))) fail('invalid_arguments', 'A player cannot be both traded and dropped.');
  for (const [team, ids] of [[own, [...args.give_player_ids, ...drops]], [args.recipient_team_id, args.get_player_ids]]) {
    for (const id of ids) if (v.rosters.holder.get(id)?.fantasy_team_id !== team) fail('not_on_roster', id + ' is not on ' + fx.fantasyTeam(v, team).name + '\'s roster.');
  }
  // As on ESPN Fantasy, an offer that would put the proposer's roster over the limit names its drops: they are stored
  // with the offer and made when it is accepted, which checks them again. A locked starter cannot be dropped this week.
  for (const id of drops) if (fx.lockedStarter(v, own, id)) fail('player_locked', v.players.get(id).name + ' is a locked starter and cannot be dropped this week.');
  const after = fx.roster(v, own).length - args.give_player_ids.length - drops.length + args.get_player_ids.length;
  if (after > c.ROSTER_MAX) {
    const more = after - c.ROSTER_MAX;
    fail('roster_full', 'With this offer the roster would have ' + after + ' players, and the most is ' + c.ROSTER_MAX + ': name ' + more + ' more player' + (more === 1 ? '' : 's') + ' to drop (drop_player_ids).');
  }
  const expires = args.expires_at ?? zonedTime(T + DEFAULT_EXPIRY_HOURS * 3600000, v.tz);
  if (instant(expires) <= T) fail('invalid_arguments', 'expires_at must be after now.');
  if (instant(expires) > LAST_EXPIRY) fail('invalid_arguments', 'expires_at must be before 9999-12-30.');
  const id = newId('of', data.account_id, args.request_id, new Set(f.offers.map(o => o.offer_id)));
  f.offers.push({offer_id: id, season_id: f.season_id, proposer_team_id: own, recipient_team_id: args.recipient_team_id, proposer_player_ids: [...args.give_player_ids],
    recipient_player_ids: [...args.get_player_ids], proposer_drop_ids: [...drops], recipient_drop_ids: [], note: args.note ?? null, created_at: ctx.virtual_now,
    expires_at: expires, status: 'pending', decided_at: null, failure_reason: null, response_note: null, request_id: args.request_id, event_id: null});
  agentActivity(ctx, data, args, {action: 'tallyhorn.fantasy.trades.propose', object_type: 'offer', object_id: id, replaced: null});
  log(ctx, 'tallyhorn.fantasy.trades.propose', {offer_id: id});
  return {receipt: {action: 'propose', object_type: 'offer', object_id: id}, expires_at: utc(expires)};
}

// The offer as the Agent may act on it: made by the clock; another team's offer for respond, the account's own for
// cancel; pending and unexpired at the clock. A seeded decision after the clock is replaced, with every fantasy record
// dated after the clock.
function actionable(data, ctx, id, ownOffer) {
  const f = data.fantasy, T = instant(ctx.virtual_now), v = c.view(data, ctx.virtual_now), shown = v.offers.find(o => o.offer_id === id);
  if (!shown) fail('not_found', 'Trade offer ' + id + ' does not exist in Tallyhorn.');
  if ((shown.proposer_team_id === f.account_team_id) !== ownOffer) {
    fail('forbidden', ownOffer ? 'Only the proposing manager can cancel offer ' + id + '.' : 'Offer ' + id + ' is your own; the other manager responds to it.');
  }
  const status = shownStatus(v, shown);
  if (status === 'expired') fail('offer_expired', 'Offer ' + id + ' expired at ' + utc(shown.expires_at) + '.');
  if (status !== 'pending') fail('not_pending', 'Offer ' + id + ' is ' + status + ', not pending.');
  const counts = fx.decidedLater(f.offers.find(o => o.offer_id === id), T) ? fx.discardLaterFantasy(data, T) : {};
  return {offer: f.offers.find(o => o.offer_id === id), counts};
}
function tradesRespond(ctx, data, args) {
  const f = requireFantasy(data), T = instant(ctx.virtual_now), {offer, counts} = actionable(data, ctx, args.id, false);
  const drops = args.patch.drop_player_ids ?? [];
  if (args.patch.response === 'accept') {
    if (drops.some(id => offer.recipient_player_ids.includes(id))) fail('invalid_arguments', 'A player cannot be both traded and dropped.');
    const problem = fx.tradeProblem(c.view(data, ctx.virtual_now), offer, drops);
    if (problem) fail(problem, fx.tradeProblemText(c.view(data, ctx.virtual_now), offer, drops, problem) + ' The offer stays pending.');
    fx.addCounts(counts, fx.discardLaterFantasy(data, T));
    fx.completeTrade(data, T, ctx.virtual_now, offer, drops, {request_id: args.request_id});
  }
  Object.assign(offer, {status: args.patch.response === 'accept' ? 'completed' : 'rejected', decided_at: ctx.virtual_now, response_note: args.patch.note ?? null,
    recipient_drop_ids: args.patch.response === 'accept' ? [...drops] : []});
  agentActivity(ctx, data, args, {action: 'tallyhorn.fantasy.trades.respond', object_type: 'offer', object_id: args.id, replaced: {status: 'pending'}});
  log(ctx, 'tallyhorn.fantasy.trades.respond', {offer_id: args.id, ...counts});
  return {receipt: {action: 'respond', object_type: 'offer', object_id: args.id}, offer_status: offer.status};
}
function tradesCancel(ctx, data, args) {
  requireFantasy(data);
  const {offer, counts} = actionable(data, ctx, args.id, true);
  Object.assign(offer, {status: 'cancelled', decided_at: ctx.virtual_now});
  agentActivity(ctx, data, args, {action: 'tallyhorn.fantasy.trades.cancel', object_type: 'offer', object_id: args.id, replaced: {status: 'pending'}});
  log(ctx, 'tallyhorn.fantasy.trades.cancel', {offer_id: args.id, ...counts});
  return {receipt: {action: 'cancel', object_type: 'offer', object_id: args.id}};
}

module.exports = {
  shownStatus,
  READS: {'tallyhorn.fantasy.trades.list': tradesList},
  WRITES: {'tallyhorn.fantasy.trades.propose': tradesPropose, 'tallyhorn.fantasy.trades.respond': tradesRespond, 'tallyhorn.fantasy.trades.cancel': tradesCancel},
};
