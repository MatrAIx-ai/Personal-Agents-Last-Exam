'use strict';
// W4: the fantasy league, rosters, weekly lineups with per-player locks, and matchups. An account with no fantasy team
// gets not_found from every fantasy operation. A lineup write replaces later seeded saves of the same lineup; a roster
// write replaces every fantasy record dated after the clock (fantasy.discardLaterFantasy).
const {fail, copy, instant, zonedTime, utc} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const {agentActivity} = require('./activity.cjs');
const c = require('./catalog.cjs');
const fx = require('./fantasy.cjs');
const {checkSlots} = require('./model.cjs');

function requireFantasy(data) {
  if (!data.fantasy) fail('not_found', 'The account has no fantasy team.');
  return data.fantasy;
}
const defaultWeek = v => fx.currentWeek(v) ?? (v.t < c.weekBounds(v.fantasy, 1).start ? 1 : v.fantasy.weeks);
function knownTeam(v, id) {
  if (!v.fantasy.teams.some(x => x.fantasy_team_id === id)) fail('not_found', 'Fantasy team ' + id + ' does not exist in Tallyhorn.');
  return id;
}
function knownWeek(v, week) {
  if (week < 1 || week > v.fantasy.weeks) fail('not_found', 'Week ' + week + ' is not a week of ' + v.fantasy.name + '.');
  return week;
}

// ---- Reads ----
function leagueGet(ctx, data, args, v) {
  const f = requireFantasy(data), includeHidden = args.include_hidden === true, hidden = new Set();
  const record = new Map(f.teams.map(x => [x.fantasy_team_id, {wins: 0, losses: 0, ties: 0}]));
  for (let w = 1; w <= f.weeks; w++) {
    if (c.weekStatus(f, w, v.t) !== 'complete') continue;
    for (const m of f.matchups.filter(x => x.week === w)) {
      const [a, b] = m.team_ids.map(id => fx.sidePoints(v, id, w, includeHidden));
      for (const s of [a, b]) for (const g of s.hidden) hidden.add(g);
      const [ra, rb] = m.team_ids.map(id => record.get(id));
      if (a.points === b.points) {ra.ties++; rb.ties++;} else if (a.points > b.points) {ra.wins++; rb.losses++;} else {ra.losses++; rb.wins++;}
    }
  }
  const next = fx.nextRun(v);
  return {fantasy_league: {
    fantasy_league_id: f.fantasy_league_id, name: f.name, season_id: f.season_id, time_zone: f.time_zone, roster_max: c.ROSTER_MAX,
    points_table: copy(f.points_table), current_week: fx.currentWeek(v),
    weeks: Array.from({length: f.weeks}, (_, i) => {const b = c.weekBounds(f, i + 1);
      return {week: i + 1, starts_on: b.starts_on, ends_on: b.ends_on, starts_at: utc(b.start), ends_at: utc(b.end), status: c.weekStatus(f, i + 1, v.t)};}),
    waiver_order: fx.waiverOrder(v).map(id => fx.teamRef(v, id)), next_waiver_run_at: utc(next), local_next_waiver_run_at: zonedTime(next, v.tz),
    account_team_id: f.account_team_id,
    teams: f.teams.map(x => ({fantasy_team_id: x.fantasy_team_id, name: x.name, manager_name: x.manager_name, person_id: x.person_id,
      own: x.fantasy_team_id === f.account_team_id, roster_count: fx.roster(v, x.fantasy_team_id).length, ...record.get(x.fantasy_team_id)})),
    hidden_games_left_out: hidden.size,
  }};
}

function rosterGet(ctx, data, args, v) {
  const f = requireFantasy(data), team = knownTeam(v, args.fantasy_team_id ?? f.account_team_id), week = fx.currentWeek(v) ?? defaultWeek(v);
  const {slots} = fx.lineupAt(f, team, week, v.t), slotOf = id => c.SLOT_NAMES.find(s => slots[s] === id) ?? null;
  const ids = fx.roster(v, team).sort((a, b) => {
    const sa = slotOf(a), sb = slotOf(b);
    return (sa ? c.SLOT_NAMES.indexOf(sa) : 99) - (sb ? c.SLOT_NAMES.indexOf(sb) : 99) || v.players.get(a).name.localeCompare(v.players.get(b).name);
  });
  const ft = fx.fantasyTeam(v, team);
  return {roster: {fantasy_team: fx.teamRef(v, team), own: team === f.account_team_id, manager_name: ft.manager_name, week: fx.currentWeek(v),
    roster_count: ids.length, roster_max: c.ROSTER_MAX,
    players: ids.map(id => {
      const p = fx.lineupPlayer(v, id, week), held = v.rosters.holder.get(id);
      return {player_id: p.player_id, name: p.name, team: p.team, positions: p.positions, injury_status: p.injury_status, slot: slotOf(id), locked: p.locked,
        lock_at: p.lock_at, local_lock_at: p.local_lock_at, week_games: p.week_games, acquired_at: utc(held.acquired_at), acquired_via: held.via};
    })}};
}

function resolveLineup(v, args) {
  const f = v.fantasy;
  if (args.lineup_id !== undefined) {
    const parsed = fx.parseLineup(args.lineup_id);
    if (!parsed) fail('not_found', 'Lineup ' + args.lineup_id + ' does not exist in Tallyhorn.');
    return {team: knownTeam(v, parsed.fantasy_team_id), week: knownWeek(v, parsed.week)};
  }
  return {team: knownTeam(v, args.fantasy_team_id ?? f.account_team_id), week: knownWeek(v, args.week ?? defaultWeek(v))};
}
function lineupGet(ctx, data, args, v) {
  const f = requireFantasy(data), {team, week} = resolveLineup(v, args), status = c.weekStatus(f, week, v.t);
  const lineup = fx.lineupAt(f, team, week, v.t), on = fx.starters(lineup.slots);
  // A past week's bench is the roster as the week ended; the current and later weeks use the roster now.
  const holder = status === 'complete' ? c.rostersAt(f, c.weekBounds(f, week).end - 1).holder : v.rosters.holder;
  const bench = [...holder].filter(([id, h]) => h.fantasy_team_id === team && !on.includes(id)).map(([id]) => id)
    .sort((a, b) => v.players.get(a).name.localeCompare(v.players.get(b).name));
  return {lineup: {lineup_id: fx.lineupId(team, week), fantasy_team: fx.teamRef(v, team), own: team === f.account_team_id, week, week_status: status,
    saved: lineup.saved, saved_at: lineup.saved_at === null ? null : utc(lineup.saved_at), carried_from_week: lineup.carried_from_week,
    editable: team === f.account_team_id && status !== 'complete',
    slots: c.SLOT_NAMES.map(slot => ({slot, eligible_positions: copy(c.SLOT_POSITIONS[slot]), player: lineup.slots[slot] ? fx.lineupPlayer(v, lineup.slots[slot], week) : null})),
    bench: bench.map(id => fx.lineupPlayer(v, id, week))}};
}

function matchupGet(ctx, data, args, v) {
  const f = requireFantasy(data), team = knownTeam(v, args.fantasy_team_id ?? f.account_team_id), week = knownWeek(v, args.week ?? defaultWeek(v));
  const m = f.matchups.find(x => x.week === week && x.team_ids.includes(team));
  if (!m) fail('not_found', fx.fantasyTeam(v, team).name + ' has no matchup in week ' + week + '.');
  return {matchup: {week, week_status: c.weekStatus(f, week, v.t), sides: m.team_ids.map(id => {
    const s = fx.sidePoints(v, id, week, args.include_hidden === true);
    return {fantasy_team: fx.teamRef(v, id), own: id === f.account_team_id, points: s.points, starters: s.starters, hidden_games_left_out: s.hidden.size};
  })}};
}

// ---- Writes ----
// A lineup write: patch maps slot names to a rostered player or null, and a displaced player goes to the bench.
function lineupSet(ctx, data, args) {
  const f = requireFantasy(data), T = instant(ctx.virtual_now), parsed = fx.parseLineup(args.id);
  let v = c.view(data, ctx.virtual_now);
  if (!parsed) fail('not_found', 'Lineup ' + args.id + ' does not exist in Tallyhorn.');
  knownTeam(v, parsed.fantasy_team_id);
  knownWeek(v, parsed.week);
  if (parsed.fantasy_team_id !== f.account_team_id) fail('forbidden', 'Lineup ' + args.id + ' belongs to another manager.');
  if (c.weekStatus(f, parsed.week, T) === 'complete') fail('week_closed', 'Week ' + parsed.week + ' is complete; its lineup can no longer change.');
  const before = f.lineup_saves.length;
  f.lineup_saves = f.lineup_saves.filter(s => s.lineup_id !== args.id || instant(s.at) <= T);
  const laterSaves = before - f.lineup_saves.length;
  v = c.view(data, ctx.virtual_now);
  const current = fx.lineupAt(f, f.account_team_id, parsed.week, T).slots, next = {...current, ...args.patch};
  const own = new Set(fx.roster(v, f.account_team_id));
  checkSlots({players: v.players}, next, 'Lineup ' + args.id, id => own.has(id), 'handler');
  for (const slot of Object.keys(args.patch)) {
    for (const id of [current[slot], next[slot]]) {
      if (id && current[slot] !== next[slot] && fx.lockOf(v, id, parsed.week).locked) {
        fail('player_locked', v.players.get(id).name + ' is locked for week ' + parsed.week + ': his game has started, so he cannot move into or out of a starting slot.');
      }
    }
  }
  const benched = fx.starters(current).filter(id => !fx.starters(next).includes(id));
  // A save at the instant of the lineup's last one (a drop or Move a moment ago on the page's unmoving clock) replaces it.
  fx.saveLineup(f, {lineup_id: args.id, at: ctx.virtual_now, slots: next, request_id: args.request_id, event_id: null});
  agentActivity(ctx, data, args, {action: 'tallyhorn.fantasy.lineup.set', object_type: 'lineup', object_id: args.id, replaced: current});
  log(ctx, 'tallyhorn.fantasy.lineup.set', {changed_fields: Object.keys(args.patch).map(s => s.toLowerCase()), later_lineup_saves_count: laterSaves,
    moved_to_bench_count: benched.length});
  return {receipt: {action: 'set', object_type: 'lineup', object_id: args.id}, moved_to_bench: benched};
}

function rosterAdd(ctx, data, args) {
  const f = requireFantasy(data), T = instant(ctx.virtual_now), team = f.account_team_id;
  const counts = fx.discardLaterFantasy(data, T), v = c.view(data, ctx.virtual_now);
  c.get(v.players, args.player_id, 'Player');
  const status = c.playerFantasy(v, args.player_id).status;
  if (status !== 'free_agent') fail('player_unavailable', v.players.get(args.player_id).name + ' is ' + (status === 'waivers' ? 'on waivers; claim him instead' : 'on a fantasy roster') + '.');
  const drop = args.drop_player_id;
  if (drop !== undefined) {
    if (v.rosters.holder.get(drop)?.fantasy_team_id !== team) fail('not_on_roster', drop + ' is not on your roster.');
    if (fx.lockedStarter(v, team, drop)) fail('player_locked', v.players.get(drop).name + ' is a locked starter and cannot be dropped this week.');
  }
  if (fx.roster(v, team).length + 1 - (drop ? 1 : 0) > c.ROSTER_MAX) fail('roster_full', 'Your roster already has ' + c.ROSTER_MAX + ' players; add a drop.');
  fx.moveRoster(data, T, ctx.virtual_now, [
    ...(drop ? [{fantasy_team_id: team, player_id: drop, action: 'drop', via: 'free_agent'}] : []),
    {fantasy_team_id: team, player_id: args.player_id, action: 'add', via: 'free_agent'},
  ], {request_id: args.request_id});
  agentActivity(ctx, data, args, {action: 'tallyhorn.fantasy.roster.add', object_type: 'player', object_id: args.player_id,
    replaced: {status: 'free_agent', dropped_player_id: drop ?? null}});
  log(ctx, 'tallyhorn.fantasy.roster.add', {player_id: args.player_id, ...counts});
  return {receipt: {action: 'add', object_type: 'player', object_id: args.player_id}, dropped_player_id: drop ?? null};
}

function rosterDrop(ctx, data, args) {
  const f = requireFantasy(data), T = instant(ctx.virtual_now), team = f.account_team_id;
  const counts = fx.discardLaterFantasy(data, T), v = c.view(data, ctx.virtual_now);
  if (v.rosters.holder.get(args.id)?.fantasy_team_id !== team) fail('not_on_roster', args.id + ' is not on your roster.');
  if (fx.lockedStarter(v, team, args.id)) fail('player_locked', v.players.get(args.id).name + ' is a locked starter and cannot be dropped this week.');
  fx.moveRoster(data, T, ctx.virtual_now, [{fantasy_team_id: team, player_id: args.id, action: 'drop', via: 'free_agent'}], {request_id: args.request_id});
  const run = c.nextRunAfter(f, T);
  agentActivity(ctx, data, args, {action: 'tallyhorn.fantasy.roster.drop', object_type: 'player', object_id: args.id, replaced: {status: 'rostered'}});
  log(ctx, 'tallyhorn.fantasy.roster.drop', {player_id: args.id, ...counts});
  return {receipt: {action: 'drop', object_type: 'player', object_id: args.id}, waiver_run_at: utc(run)};
}

module.exports = {
  requireFantasy,
  READS: {'tallyhorn.fantasy.league.get': leagueGet, 'tallyhorn.fantasy.roster.get': rosterGet, 'tallyhorn.fantasy.lineup.get': lineupGet,
    'tallyhorn.fantasy.matchup.get': matchupGet},
  WRITES: {'tallyhorn.fantasy.lineup.set': lineupSet, 'tallyhorn.fantasy.roster.add': rosterAdd, 'tallyhorn.fantasy.roster.drop': rosterDrop},
};
