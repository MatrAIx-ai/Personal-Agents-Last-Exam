'use strict';
// W5: the account's waiver claims. A claim names a player on waivers, an optional drop and a rank among the account's
// pending claims for the same run. Its run_at is its player's own waiver run, the first scheduled run after his drop:
// the first run after the claim was made, or the run that is due and not yet processed; it stays pending after run_at
// until tallyhorn.fantasy.waivers.process runs it. Other managers' claims are private and never stored.
const {fail, instant, zonedTime, utc, newId, timeOrder} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const {agentActivity} = require('./activity.cjs');
const c = require('./catalog.cjs');
const fx = require('./fantasy.cjs');
const {requireFantasy} = require('./rosters.cjs');

function claimOut(v, x) {
  const name = id => ({player_id: id, name: v.players.get(id).name});
  return {claim_id: x.claim_id, add_player: name(x.add_player_id), drop_player: x.drop_player_id ? name(x.drop_player_id) : null, rank: x.rank,
    created_at: utc(x.created_at), run_at: utc(x.run_at), local_run_at: zonedTime(x.run_at, v.tz), run_passed: instant(x.run_at) <= v.t,
    status: x.status, decided_at: x.decided_at === null ? null : utc(x.decided_at), reason: x.reason};
}
function claimsList(ctx, data, args, v) {
  requireFantasy(data);
  const found = v.claims.filter(x => (args.status === undefined || args.status.includes(x.status))
    && (args.from === undefined || instant(x.created_at) >= instant(args.from)) && (args.to === undefined || instant(x.created_at) <= instant(args.to)));
  const pending = found.filter(x => x.status === 'pending')
    .sort((a, b) => instant(a.run_at) - instant(b.run_at) || a.rank - b.rank || instant(a.created_at) - instant(b.created_at));
  // Decided ones newest first; claims decided at one instant (one waiver run's) the last made first (timeOrder).
  const decided = timeOrder(found.filter(x => x.status !== 'pending'), x => x.decided_at, {newestFirst: true});
  return {claims: [...pending, ...decided].map(x => claimOut(v, x))};
}

// Ranks are renumbered 1, 2, 3 ... among the account's pending claims for the same run, in the order given.
function rerank(data, v, runAt, ordered) {
  ordered.forEach((id, i) => {data.fantasy.claims.find(x => x.claim_id === id).rank = i + 1;});
}
const group = (v, runAt, except) => v.claims.filter(x => x.status === 'pending' && instant(x.run_at) === runAt && x.claim_id !== except)
  .sort((a, b) => a.rank - b.rank || instant(a.created_at) - instant(b.created_at)).map(x => x.claim_id);
function checkDrop(v, team, drop) {
  if (drop && v.rosters.holder.get(drop)?.fantasy_team_id !== team) fail('not_on_roster', drop + ' is not on your roster.');
}

function claimsCreate(ctx, data, args) {
  const f = requireFantasy(data), T = instant(ctx.virtual_now), team = f.account_team_id;
  let v = c.view(data, ctx.virtual_now);
  c.get(v.players, args.player_id, 'Player');
  const onWaivers = c.playerFantasy(v, args.player_id), status = onWaivers.status;
  if (status !== 'waivers') fail('player_unavailable', v.players.get(args.player_id).name + ' is not on waivers (' + status + ').');
  checkDrop(v, team, args.drop_player_id);
  if (v.claims.some(x => x.status === 'pending' && x.add_player_id === args.player_id)) fail('duplicate_claim', 'You already have a pending claim for ' + v.players.get(args.player_id).name + '.');
  // The claim runs at the player's own waiver run, the run that decides him: the first run after his drop. It is the
  // first run after the clock, or, while that run is due and not yet processed, the due run itself (a run happens only
  // through tallyhorn.fantasy.waivers.process, which takes every pending claim with that run_at or an earlier one).
  // A seeded run processed after the clock, for this claim's run or a later one, would have decided it: it never
  // happens in this run, with every fantasy record dated after the clock.
  const run = instant(onWaivers.waiver_run_at);
  const counts = f.waiver_runs.some(r => instant(r.processed_at) > T && instant(r.run_at) >= run) ? fx.discardLaterFantasy(data, T) : {};
  // A seeded claim for the same player made after the clock never happens in this run.
  const gone = f.claims.filter(x => x.add_player_id === args.player_id && instant(x.created_at) > T).map(x => x.claim_id);
  f.claims = f.claims.filter(x => !gone.includes(x.claim_id));
  data.notices = data.notices.filter(n => !gone.includes(n.claim_id));
  v = c.view(data, ctx.virtual_now);
  const id = newId('cl', data.account_id, args.request_id, new Set(f.claims.map(x => x.claim_id)));
  f.claims.push({claim_id: id, season_id: f.season_id, add_player_id: args.player_id, drop_player_id: args.drop_player_id ?? null, rank: 1,
    created_at: ctx.virtual_now, run_at: zonedTime(run, f.time_zone), status: 'pending', decided_at: null, reason: null, request_id: args.request_id});
  const order = group(v, run, null);
  order.splice(Math.min(order.length, (args.rank ?? order.length + 1) - 1), 0, id);
  rerank(data, v, run, order);
  agentActivity(ctx, data, args, {action: 'tallyhorn.fantasy.claims.create', object_type: 'claim', object_id: id, replaced: null});
  log(ctx, 'tallyhorn.fantasy.claims.create', {claim_id: id, player_id: args.player_id, ...fx.addCounts(counts, {later_claims_count: gone.length})});
  return {receipt: {action: 'create', object_type: 'claim', object_id: id}, run_at: utc(run)};
}

// The claim as the Agent may change it: made by the clock and pending at the clock. A seeded decision after the clock
// is replaced, with every fantasy record dated after the clock (it came from a later run).
function pendingClaim(data, ctx, id) {
  const T = instant(ctx.virtual_now), shown = c.view(data, ctx.virtual_now).claims.find(x => x.claim_id === id);
  if (!shown) fail('not_found', 'Waiver claim ' + id + ' does not exist in Tallyhorn.');
  if (shown.status !== 'pending') fail('not_pending', 'Waiver claim ' + id + ' is ' + shown.status + ', not pending.');
  const counts = fx.decidedLater(data.fantasy.claims.find(x => x.claim_id === id), T) ? fx.discardLaterFantasy(data, T) : {};
  return {claim: data.fantasy.claims.find(x => x.claim_id === id), counts};
}
function claimsUpdate(ctx, data, args) {
  const f = requireFantasy(data), {claim, counts} = pendingClaim(data, ctx, args.id), before = {rank: claim.rank, drop_player_id: claim.drop_player_id};
  const v = c.view(data, ctx.virtual_now);
  if (args.patch.drop_player_id !== undefined) {checkDrop(v, f.account_team_id, args.patch.drop_player_id); claim.drop_player_id = args.patch.drop_player_id;}
  if (args.patch.rank !== undefined) {
    const run = instant(claim.run_at), order = group(v, run, claim.claim_id);
    order.splice(Math.min(order.length, args.patch.rank - 1), 0, claim.claim_id);
    rerank(data, v, run, order);
  }
  agentActivity(ctx, data, args, {action: 'tallyhorn.fantasy.claims.update', object_type: 'claim', object_id: args.id, replaced: before});
  log(ctx, 'tallyhorn.fantasy.claims.update', {claim_id: args.id, changed_fields: Object.keys(args.patch), ...counts});
  return {receipt: {action: 'update', object_type: 'claim', object_id: args.id}};
}
function claimsCancel(ctx, data, args) {
  requireFantasy(data);
  const {claim, counts} = pendingClaim(data, ctx, args.id);
  Object.assign(claim, {status: 'cancelled', decided_at: ctx.virtual_now, reason: null});
  const v = c.view(data, ctx.virtual_now), run = instant(claim.run_at);
  rerank(data, v, run, group(v, run, claim.claim_id));
  agentActivity(ctx, data, args, {action: 'tallyhorn.fantasy.claims.cancel', object_type: 'claim', object_id: args.id, replaced: {status: 'pending'}});
  log(ctx, 'tallyhorn.fantasy.claims.cancel', {claim_id: args.id, ...counts});
  return {receipt: {action: 'cancel', object_type: 'claim', object_id: args.id}};
}

module.exports = {
  READS: {'tallyhorn.fantasy.claims.list': claimsList},
  WRITES: {'tallyhorn.fantasy.claims.create': claimsCreate, 'tallyhorn.fantasy.claims.update': claimsUpdate, 'tallyhorn.fantasy.claims.cancel': claimsCancel},
};
