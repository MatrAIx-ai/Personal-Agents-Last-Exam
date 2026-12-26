'use strict';
// The fantasy league: weekly games and lineup locks, lineups carried forward, weekly points, the waiver order, and the
// write helpers shared by the Agent's fantasy tools and the fantasy events. Lock, the week's status and a claim's or
// offer's state at the clock are derived when read or checked and never stored.
const {fail, copy, instant, zonedTime, utc, round1, insertByTime} = require('./domain-utils.cjs');
const c = require('./catalog.cjs');

const SLOTS = c.SLOT_NAMES;

// ---- Weeks and locks ----
// The week the clock is in, or null before week 1 and after the last week.
const currentWeek = v => c.weekOf(v.fantasy, v.t);
// A real team's games in a fantasy week of the fantasy season, by their current start time, as they stand at the clock.
function weekGames(v, teamId, week) {
  return c.sortedGames(v).filter(({game}) => (game.home_team_id === teamId || game.away_team_id === teamId) && c.gameWeek(v, game) === week);
}
// A player's lock in a week: the earliest start among his team's games that week that are not postponed. He is locked
// once the clock reaches it or once one of those games is in progress or final. With no such game he is never locked.
function lockOf(v, playerId, week) {
  const games = weekGames(v, v.players.get(playerId).team_id, week).filter(({state}) => state.status !== 'postponed');
  if (!games.length) return {lock_at: null, locked: false};
  const lockAt = Math.min(...games.map(({state}) => instant(state.starts_at)));
  return {lock_at: lockAt, locked: v.t >= lockAt || games.some(({state}) => state.status === 'in_progress' || state.status === 'final')};
}

// ---- Lineups ----
const {lineupAt, starters, parseLineup, lineupId} = c;
function lockedStarter(v, fantasyTeamId, playerId) {
  const week = currentWeek(v);
  return week !== null && starters(lineupAt(v.fantasy, fantasyTeamId, week, v.t).slots).includes(playerId) && lockOf(v, playerId, week).locked;
}
const roster = (v, fantasyTeamId) => [...v.rosters.holder].filter(([, h]) => h.fantasy_team_id === fantasyTeamId).map(([id]) => id);
const fantasyTeam = (v, id) => v.fantasy.teams.find(x => x.fantasy_team_id === id);
const teamRef = (v, id) => ({fantasy_team_id: id, name: fantasyTeam(v, id).name});

function weekGameOut(v, playerTeamId, {game, state}) {
  const home = game.home_team_id === playerTeamId;
  return {game_id: game.game_id, starts_at: utc(state.starts_at), local_starts_at: zonedTime(state.starts_at, v.tz), status: state.status,
    opponent: c.teamRef(v, home ? game.away_team_id : game.home_team_id), home};
}
function lineupPlayer(v, playerId, week) {
  const p = v.players.get(playerId), lock = lockOf(v, playerId, week);
  return {player_id: p.player_id, name: p.name, team: c.teamRef(v, p.team_id), positions: copy(p.positions), injury_status: c.injuryStatus(v, p.player_id),
    locked: lock.locked, lock_at: lock.lock_at === null ? null : utc(lock.lock_at), local_lock_at: lock.lock_at === null ? null : zonedTime(lock.lock_at, v.tz),
    week_games: weekGames(v, p.team_id, week).map(g => weekGameOut(v, p.team_id, g))};
}

// ---- Points (W4) ----
// A team's weekly points are its starters' fantasy points from final games that week. A hidden game is left out; each
// starter reports how many of his team's games that week were left out, whether or not he played in them.
function sidePoints(v, fantasyTeamId, week, includeHidden) {
  const {slots} = lineupAt(v.fantasy, fantasyTeamId, week, v.t), hiddenGames = new Set();
  const rows = SLOTS.map(slot => {
    const id = slots[slot];
    if (!id) return {slot, player_id: null, name: null, points: 0, games_counted: 0, hidden_games_left_out: 0};
    const p = v.players.get(id);
    let points = 0, counted = 0, left = 0;
    for (const {game, state} of weekGames(v, p.team_id, week)) {
      if (state.status !== 'final') continue;
      if (c.isHidden(v, game.game_id) && !includeHidden) {left++; hiddenGames.add(game.game_id); continue;}
      const line = [...state.box_score.home, ...state.box_score.away].find(l => l.player_id === id);
      if (line) {points += c.fantasyPoints(v, line); counted++;}
    }
    return {slot, player_id: id, name: p.name, points: round1(points), games_counted: counted, hidden_games_left_out: left};
  });
  return {points: round1(rows.reduce((s, r) => s + r.points, 0)), starters: rows, hidden: hiddenGames};
}

// ---- Waivers ----
// The order is the league's starting order, then the order each processed run left.
const waiverOrder = v => copy(v.runs.length ? v.runs.at(-1).order_after : v.fantasy.initial_waiver_order);
// The next run: the first scheduled run after the latest processed one (it may be overdue, since runs happen only
// through the event), or the first after the clock if none has run.
const nextRun = v => c.nextRunAfter(v.fantasy, v.lastRun ?? v.t);

// ---- Writes ----
// Records the fantasy league dated after time T. A write or event that changes rosters at T, or decides a claim or
// offer that the seed decided after T, replaces them all: they never happen in this run. Claims and offers made by T
// that were decided after T return to pending. Counts go to the diagnostics log only.
function discardLaterFantasy(data, T) {
  const f = data.fantasy, after = x => instant(x) > T, counts = {};
  const keep = (key, list, test) => {const before = list.length, kept = list.filter(x => !test(x)); counts[key] = before - kept.length; return kept;};
  f.roster_moves = keep('later_roster_moves_count', f.roster_moves, m => after(m.at));
  f.lineup_saves = keep('later_lineup_saves_count', f.lineup_saves, s => after(s.at));
  f.waiver_runs = keep('later_waiver_runs_count', f.waiver_runs, r => after(r.processed_at));
  f.claims = keep('later_claims_count', f.claims, x => after(x.created_at));
  f.offers = keep('later_offers_count', f.offers, x => after(x.created_at));
  counts.later_decisions_count = 0;
  for (const x of f.claims) if (x.decided_at !== null && after(x.decided_at)) {Object.assign(x, {status: 'pending', decided_at: null, reason: null}); counts.later_decisions_count++;}
  for (const x of f.offers) {
    if (x.decided_at !== null && after(x.decided_at)) {
      Object.assign(x, {status: 'pending', decided_at: null, failure_reason: null, response_note: null, recipient_drop_ids: []});
      counts.later_decisions_count++;
    }
  }
  data.notices = keep('later_notices_count', data.notices, n => ['trade_offer', 'trade_response', 'waiver_result'].includes(n.kind) && after(n.created_at));
  return counts;
}
// Adds one set of diagnostics counts to another.
const addCounts = (into, more) => {for (const [k, n] of Object.entries(more)) into[k] = (into[k] ?? 0) + n; return into;};
// Whether a claim or offer stored with a decision after T must first replace the league's later records.
const decidedLater = (x, T) => x.decided_at !== null && instant(x.decided_at) > T;

// A lineup keeps one save per instant. A save at the instant of one the lineup already has replaces it: the new save is
// made from that one's slots (lineupAt reads the last save at an instant), so nothing it held is lost. Two changes at one
// clock time (a Move and a drop, two drops, two Adds that each drop a starter) then leave one save, and no save holds a
// player who left the roster at its instant. The list is replaced rather than changed in place, so the save index in
// catalog.cjs is built again.
function saveLineup(f, save) {
  const t = instant(save.at);
  if (f.lineup_saves.some(s => s.lineup_id === save.lineup_id && instant(s.at) === t)) f.lineup_saves = f.lineup_saves.filter(s => s.lineup_id !== save.lineup_id || instant(s.at) !== t);
  return insertByTime(f.lineup_saves, save, 'at');
}

// Roster moves at time T: every drop is written before every add, so no player is on two rosters at once. A player
// who leaves a roster is removed from that team's current and later lineups (a save at T, replacing any save of that
// lineup at T); past weeks keep him. So no save at T holds a player who left at T.
function moveRoster(data, T, at, moves, refs) {
  const f = data.fantasy;
  for (const m of [...moves.filter(x => x.action === 'drop'), ...moves.filter(x => x.action === 'add')]) {
    insertByTime(f.roster_moves, {at, fantasy_team_id: m.fantasy_team_id, player_id: m.player_id, action: m.action, via: m.via, claim_id: m.claim_id ?? null,
      offer_id: m.offer_id ?? null, request_id: refs.request_id ?? null, event_id: refs.event_id ?? null}, 'at');
  }
  const leaving = new Map();
  for (const m of moves.filter(x => x.action === 'drop')) leaving.set(m.fantasy_team_id, [...(leaving.get(m.fantasy_team_id) ?? []), m.player_id]);
  for (const [team, ids] of leaving) removeFromLineups(f, team, ids, T, at, refs);
}
function removeFromLineups(f, fantasyTeamId, playerIds, T, at, refs) {
  const first = c.weekOf(f, T) ?? (T < c.weekBounds(f, 1).start ? 1 : null);
  if (first === null) return;
  for (let w = first; w <= f.weeks; w++) {
    const lineup = lineupAt(f, fantasyTeamId, w, T);
    if ((w !== first && !lineup.saved) || !starters(lineup.slots).some(id => playerIds.includes(id))) continue;
    const slots = Object.fromEntries(SLOTS.map(s => [s, playerIds.includes(lineup.slots[s]) ? null : lineup.slots[s]]));
    saveLineup(f, {lineup_id: lineupId(fantasyTeamId, w), at, slots, request_id: refs.request_id ?? null, event_id: refs.event_id ?? null});
  }
}

// The checks for completing a trade at the clock: every player still on his roster, none locked in a starting slot,
// and both rosters at 12 or fewer after drops. Returns the first failing code, or null.
function tradeProblem(v, offer, recipientDrops) {
  const sides = [[offer.proposer_team_id, offer.proposer_player_ids, offer.proposer_drop_ids, offer.recipient_player_ids],
    [offer.recipient_team_id, offer.recipient_player_ids, recipientDrops, offer.proposer_player_ids]];
  for (const [team, gives, drops] of sides) {
    if ([...gives, ...drops].some(id => v.rosters.holder.get(id)?.fantasy_team_id !== team)) return 'not_on_roster';
  }
  for (const [team, gives, drops] of sides) if ([...gives, ...drops].some(id => lockedStarter(v, team, id))) return 'player_locked';
  for (const [team, gives, drops, gets] of sides) if (roster(v, team).length - gives.length - drops.length + gets.length > c.ROSTER_MAX) return 'roster_full';
  return null;
}
// The same checks in words, naming the player and whether he was to be traded or dropped.
function tradeProblemText(v, offer, recipientDrops, problem) {
  const sides = [[offer.proposer_team_id, offer.proposer_player_ids, offer.proposer_drop_ids, offer.recipient_player_ids],
    [offer.recipient_team_id, offer.recipient_player_ids, recipientDrops, offer.proposer_player_ids]];
  const who = (team, id, gives) => v.players.get(id).name + ', ' + (gives.includes(id) ? 'traded' : 'to be dropped') + ' by ' + fantasyTeam(v, team).name + ',';
  for (const [team, gives, drops, gets] of sides) {
    const ids = [...gives, ...drops];
    if (problem === 'not_on_roster') { const id = ids.find(x => v.rosters.holder.get(x)?.fantasy_team_id !== team); if (id) return who(team, id, gives) + ' is no longer on that roster.'; }
    if (problem === 'player_locked') { const id = ids.find(x => lockedStarter(v, team, x)); if (id) return who(team, id, gives) + ' is a locked starter this week.'; }
    if (problem === 'roster_full' && roster(v, team).length - gives.length - drops.length + gets.length > c.ROSTER_MAX) return fantasyTeam(v, team).name + '\'s roster would go over ' + c.ROSTER_MAX + ' players.';
  }
  return 'The trade cannot complete now (' + problem + ').';
}
function completeTrade(data, T, at, offer, recipientDrops, refs) {
  const via = 'trade', o = offer.offer_id;
  moveRoster(data, T, at, [
    ...offer.proposer_drop_ids.map(id => ({fantasy_team_id: offer.proposer_team_id, player_id: id, action: 'drop', via: 'free_agent', offer_id: o})),
    ...recipientDrops.map(id => ({fantasy_team_id: offer.recipient_team_id, player_id: id, action: 'drop', via: 'free_agent', offer_id: o})),
    ...offer.proposer_player_ids.map(id => ({fantasy_team_id: offer.proposer_team_id, player_id: id, action: 'drop', via, offer_id: o})),
    ...offer.recipient_player_ids.map(id => ({fantasy_team_id: offer.recipient_team_id, player_id: id, action: 'drop', via, offer_id: o})),
    ...offer.proposer_player_ids.map(id => ({fantasy_team_id: offer.recipient_team_id, player_id: id, action: 'add', via, offer_id: o})),
    ...offer.recipient_player_ids.map(id => ({fantasy_team_id: offer.proposer_team_id, player_id: id, action: 'add', via, offer_id: o})),
  ], refs);
}
// Trade-offer matching for tallyhorn.fantasy.trade_response: pending, unexpired offers from the proposer to the
// recipient that include every listed player on either side.
function matchingOffers(v, ref) {
  return v.offers.filter(o => o.status === 'pending' && v.t < instant(o.expires_at) && o.proposer_team_id === ref.proposer_team_id
    && o.recipient_team_id === ref.recipient_team_id && ref.player_ids.every(id => o.proposer_player_ids.includes(id) || o.recipient_player_ids.includes(id)));
}

// ---- A waiver run ----
// The run repeats one step: the highest team in the order with a valid pending claim gets its best-ranked claim and
// moves to the end of the order. A claim for a player not on waivers for this run is lost; a claim whose drop player has left
// the roster, whose drop is a locked starter, or that would take the roster past 12 is invalid. claims are
// {team, claim_id (the account's only), rank, order, add_player_id, drop_player_id}.
function runWaivers(v, claims, runAt) {
  let order = waiverOrder(v);
  const decided = new Map(), awards = [], rosters = new Map(v.fantasy.teams.map(x => [x.fantasy_team_id, new Set(roster(v, x.fantasy_team_id))]));
  // Players on waivers whose own run is this one or an earlier one: a player dropped after run_at waits for his own run.
  const available = new Set(v.data.players.filter(p => {const f = c.playerFantasy(v, p.player_id); return f.status === 'waivers' && instant(f.waiver_run_at) <= runAt;})
    .map(p => p.player_id));
  const pending = team => claims.filter(x => x.team === team && !decided.has(x)).sort((a, b) => a.rank - b.rank || a.order - b.order);
  for (;;) {
    let award = null;
    for (const team of order) {
      for (const claim of pending(team)) {
        const own = rosters.get(team);
        if (!available.has(claim.add_player_id)) {decided.set(claim, {status: 'lost', reason: 'player_taken'}); continue;}
        if (claim.drop_player_id && !own.has(claim.drop_player_id)) {decided.set(claim, {status: 'invalid', reason: 'drop_not_on_roster'}); continue;}
        if (claim.drop_player_id && lockedStarter(v, team, claim.drop_player_id)) {decided.set(claim, {status: 'invalid', reason: 'drop_locked'}); continue;}
        if (own.size + 1 - (claim.drop_player_id ? 1 : 0) > c.ROSTER_MAX) {decided.set(claim, {status: 'invalid', reason: 'roster_full'}); continue;}
        award = claim;
        break;
      }
      if (award) break;
    }
    if (!award) break;
    decided.set(award, {status: 'won', reason: null});
    available.delete(award.add_player_id);
    const own = rosters.get(award.team);
    if (award.drop_player_id) own.delete(award.drop_player_id);
    own.add(award.add_player_id);
    awards.push({fantasy_team_id: award.team, player_id: award.add_player_id, drop_player_id: award.drop_player_id ?? null});
    order = [...order.filter(x => x !== award.team), award.team];
  }
  return {order, awards, decided};
}

module.exports = {currentWeek, weekGames, lockOf, lineupAt, starters, lockedStarter, roster, fantasyTeam, teamRef, weekGameOut, lineupPlayer, sidePoints,
  waiverOrder, nextRun, discardLaterFantasy, addCounts, decidedLater, saveLineup, moveRoster, tradeProblem, tradeProblemText, completeTrade, matchingOffers, runWaivers, parseLineup, lineupId};
