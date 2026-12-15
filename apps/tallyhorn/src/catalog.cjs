'use strict';
// Read-side helpers: the clock cut, lookups, the game timeline, the hidden-game rule, records and averages, rosters and
// waiver status at the clock, and the where-to-watch rules. No business mutations here.
const {fail, copy, instant, localDate, zonedInstant, zonedTime, utc, addDays, daysBetween, weekday, round1, round3} = require('./domain-utils.cjs');

const SLOT_NAMES = ['G1', 'G2', 'F1', 'F2', 'C', 'UTIL1', 'UTIL2'];
const SLOT_POSITIONS = {G1: ['G'], G2: ['G'], F1: ['F'], F2: ['F'], C: ['C'], UTIL1: ['G', 'F', 'C'], UTIL2: ['G', 'F', 'C']};
const ROSTER_MAX = 12;
// Waivers run on Wednesdays at 03:00 league time.
const WAIVER_DAY = 'wed', WAIVER_TIME = '03:00';
const STAT_KEYS = ['minutes', 'points', 'rebounds', 'assists', 'steals', 'blocks', 'turnovers', 'fg_made', 'fg_attempted', 'three_made',
  'three_attempted', 'ft_made', 'ft_attempted'];
const AVERAGE_KEYS = ['minutes', 'points', 'rebounds', 'assists', 'steals', 'blocks', 'turnovers', 'three_made'];

const byId = (list, key) => new Map(list.map(x => [x[key], x]));
function get(map, id, label) {
  const found = map.get(id);
  if (!found) fail('not_found', label + ' ' + id + ' does not exist in Tallyhorn.');
  return found;
}

// ---- The game timeline ----
// A game is published with its first schedule. Each update is dated and applies once the clock reaches it, so a game
// reads as it stood at the clock: a start or final recorded after the clock is not there yet, and neither is its score.
// step() applies one update, or returns its problem: {transition: true} when the update comes out of order (a score
// for a scheduled game, a start for a final one, a live score going backwards), otherwise a problem with its content.
// Seed validation and the events use the same rules.
function initialState(game) {
  return {status: 'scheduled', starts_at: game.scheduled.starts_at, original_starts_at: null, venue_id: game.scheduled.venue_id,
    feeds: game.scheduled.feeds, score: null, period: null, clock: null, box_score: null, started_at: null, final_at: null,
    postponement_reason: null};
}
const ALLOWED = {start: ['scheduled', 'rescheduled'], score: ['in_progress'], final: ['in_progress'], postpone: ['scheduled', 'rescheduled'],
  schedule: ['scheduled', 'rescheduled', 'postponed']};
const FIELDS = {start: [], score: ['score', 'period', 'clock'], final: ['score', 'period', 'box_score'], postpone: ['reason'],
  schedule: ['starts_at', 'venue_id', 'feeds', 'reason']};
function step(state, u) {
  const transition = message => ({transition: true, message}), content = message => ({transition: false, message});
  if (!ALLOWED[u.kind]) return content('unknown update kind');
  if (!ALLOWED[u.kind].includes(state.status)) return transition('a ' + state.status + ' game cannot take a ' + u.kind + ' update');
  if (['score', 'period', 'clock', 'box_score', 'starts_at', 'venue_id', 'feeds', 'reason'].some(k => !FIELDS[u.kind].includes(k) && u[k] !== null)) {
    return content('a ' + u.kind + ' update carries only ' + (FIELDS[u.kind].join(', ') || 'its time'));
  }
  switch (u.kind) {
    case 'start':
      Object.assign(state, {status: 'in_progress', started_at: u.at, score: {home: 0, away: 0}, period: 1, clock: '12:00'});
      return null;
    case 'score':
      if (u.score === null || u.period === null || u.clock === null) return content('a score update needs the score, period and clock');
      if (u.score.home < state.score.home || u.score.away < state.score.away || u.period < state.period) return transition('a live score cannot go backwards');
      Object.assign(state, {score: copy(u.score), period: u.period, clock: u.clock});
      return null;
    case 'final':
      if (u.score === null || u.period === null || u.period < 4) return content('a final update needs the score and at least four periods');
      if (u.score.home === u.score.away) return content('a final score cannot be tied');
      if (u.score.home < state.score.home || u.score.away < state.score.away || u.period < state.period) return transition('a final score cannot be below the live score');
      Object.assign(state, {status: 'final', final_at: u.at, score: copy(u.score), period: u.period, clock: '0:00', box_score: copy(u.box_score)});
      return null;
    case 'postpone':
      Object.assign(state, {status: 'postponed', postponement_reason: u.reason});
      return null;
    default:
      if (u.starts_at === null && u.venue_id === null && u.feeds === null) return content('a schedule update changes the start time, venue or feeds');
      // A new start time makes the game rescheduled and keeps its first start time as original_starts_at.
      if (u.starts_at !== null && instant(u.starts_at) !== instant(state.starts_at)) {
        state.original_starts_at = state.original_starts_at ?? state.starts_at;
        state.starts_at = u.starts_at;
        state.status = 'rescheduled';
      }
      if (u.venue_id !== null) state.venue_id = u.venue_id;
      if (u.feeds !== null) state.feeds = copy(u.feeds);
      return null;
  }
}
// The game as it stands at time t (milliseconds): only updates dated at or before t apply.
function gameAt(game, t) {
  const state = initialState(game);
  for (const u of game.updates) {
    if (instant(u.at) > t) break;
    const problem = step(state, u);
    if (problem) fail('invalid_seed', 'Game ' + game.game_id + ': ' + problem.message + '.');
  }
  return state;
}

// ---- The fantasy calendar ----
const weekStart = (fantasy, week) => addDays(fantasy.week1_starts_on, (week - 1) * 7);
function weekBounds(fantasy, week) {
  const startsOn = weekStart(fantasy, week), endsOn = addDays(startsOn, 6);
  return {week, starts_on: startsOn, ends_on: endsOn, start: zonedInstant(startsOn, '00:00', fantasy.time_zone),
    end: zonedInstant(addDays(startsOn, 7), '00:00', fantasy.time_zone)};
}
// The fantasy week an instant falls in (league time), or null outside the season's weeks.
function weekOf(fantasy, value) {
  const n = Math.floor(daysBetween(fantasy.week1_starts_on, localDate(value, fantasy.time_zone)) / 7) + 1;
  return n >= 1 && n <= fantasy.weeks ? n : null;
}
function weekStatus(fantasy, week, t) {
  const b = weekBounds(fantasy, week);
  return t < b.start ? 'upcoming' : t < b.end ? 'current' : 'complete';
}
// The first scheduled waiver run strictly after an instant: the next Wednesday 03:00 in the fantasy league's time zone.
function nextRunAfter(fantasy, t) {
  let date = localDate(t, fantasy.time_zone);
  for (let i = 0; i < 9; i++, date = addDays(date, 1)) {
    if (weekday(date) !== WAIVER_DAY) continue;
    const run = zonedInstant(date, WAIVER_TIME, fantasy.time_zone);
    if (run > t) return run;
  }
  throw Error('No waiver run found');
}

// ---- Lineups ----
// Lineup IDs are lu-<slug>-wNN for the fantasy team ft-<slug>.
function parseLineup(id) {
  const m = /^lu-([a-z0-9-]+)-w(\d{2})$/.exec(id);
  return m ? {fantasy_team_id: 'ft-' + m[1], week: Number(m[2])} : null;
}
const lineupId = (fantasyTeamId, week) => 'lu-' + fantasyTeamId.slice(3) + '-w' + String(week).padStart(2, '0');
// A week's lineup is its latest save made by time t. A week never saved reads as the previous week's lineup, carried
// forward; before any save every slot is empty.
// Saves grouped by lineup, rebuilt whenever the list is replaced or changes length (writes insert or filter).
const saveIndex = new WeakMap();
function savesOf(f, id) {
  let cached = saveIndex.get(f.lineup_saves);
  if (!cached || cached.length !== f.lineup_saves.length) {
    cached = {length: f.lineup_saves.length, by: new Map()};
    for (const s of f.lineup_saves) (cached.by.get(s.lineup_id) || cached.by.set(s.lineup_id, []).get(s.lineup_id)).push(s);
    saveIndex.set(f.lineup_saves, cached);
  }
  return cached.by.get(id) || [];
}
function lineupAt(f, fantasyTeamId, week, t) {
  for (let w = week; w >= 1; w--) {
    let save = null;
    for (const s of savesOf(f, lineupId(fantasyTeamId, w))) if (instant(s.at) <= t) save = s;
    if (save) return {slots: copy(save.slots), saved: w === week, saved_at: w === week ? save.at : null, carried_from_week: w === week ? null : w};
  }
  return {slots: Object.fromEntries(SLOT_NAMES.map(s => [s, null])), saved: false, saved_at: null, carried_from_week: null};
}
const starters = slots => SLOT_NAMES.map(s => slots[s]).filter(Boolean);

// ---- Rosters at the clock ----
// Rosters are the fold of dated roster moves. dropped holds when each unrostered player last left a roster.
function rostersAt(fantasy, t) {
  const holder = new Map(), dropped = new Map();
  for (const m of fantasy.roster_moves) {
    if (instant(m.at) > t) break;
    if (m.action === 'add') {holder.set(m.player_id, {fantasy_team_id: m.fantasy_team_id, acquired_at: m.at, via: m.via}); dropped.delete(m.player_id);}
    else {holder.delete(m.player_id); dropped.set(m.player_id, instant(m.at));}
  }
  return {holder, dropped};
}

// ---- The view at the run clock ----
// Everything a read needs, cut at ctx.virtual_now. Records dated after the clock do not exist yet: injury updates,
// spoiler switches, seen marks, alert rules, notices, roster moves, lineup saves, waiver runs, claims and offers are
// absent before their own time, and a game reads as it stood at the clock.
function view(data, now) {
  const t = instant(now), at = value => instant(value) <= t;
  const v = {data, now, t, tz: data.account.time_zone};
  v.seasons = byId(data.seasons, 'season_id');
  v.regions = byId(data.regions, 'region_id');
  v.venues = byId(data.venues, 'venue_id');
  v.teams = byId(data.teams, 'team_id');
  v.players = byId(data.players, 'player_id');
  v.channels = byId(data.channels, 'channel_id');
  v.services = byId(data.services, 'service_id');
  // The season at the clock: the latest regular season begun by then, in the league's time zone (a season's play-in and
  // playoffs are the record "<season>-post"). During the playoffs and the off-season that is the season just played, as
  // ESPN's standings show it. The league's current_season_id is the data's newest season (the one with box scores).
  const postIds = new Set(data.seasons.map(x => x.season_id + '-post')), day = localDate(t, data.league.time_zone);
  const begun = data.seasons.filter(x => !postIds.has(x.season_id) && x.starts_on <= day).sort((a, b) => a.starts_on.localeCompare(b.starts_on));
  v.current = begun.length ? begun.at(-1).season_id : data.league.current_season_id;
  v.postIds = postIds;
  v.games = new Map(data.games.map(g => [g.game_id, {game: g, state: gameAt(g, t)}]));
  v.injuries = new Map();
  for (const u of data.injury_updates) if (at(u.at)) (v.injuries.get(u.player_id) || v.injuries.set(u.player_id, []).get(u.player_id)).push(u);
  for (const list of v.injuries.values()) list.sort((a, b) => instant(a.at) - instant(b.at) || a.injury_update_id.localeCompare(b.injury_update_id));
  v.seen = new Set(data.seen.filter(s => at(s.at)).map(s => s.game_id));
  v.spoilers = new Map();
  for (const s of data.account.spoiler_switches) {
    if (!at(s.at)) continue;
    const prior = v.spoilers.get(s.team_id);
    if (s.enabled && prior?.enabled) continue;
    v.spoilers.set(s.team_id, {enabled: s.enabled, since: s.enabled ? s.at : null});
  }
  // Alert rules made by the clock, active unless deleted by then; notices written by then.
  v.rules = data.alert_rules.filter(r => at(r.created_at)).map(r => ({...r, active: r.deleted_at === null || !at(r.deleted_at)}));
  v.notices = data.notices.filter(n => at(n.created_at));
  const f = data.fantasy;
  if (f) {
    v.fantasy = f;
    v.rosters = rostersAt(f, t);
    // Waiver runs processed by the clock, in run order; the latest one's run time.
    v.runs = f.waiver_runs.filter(r => at(r.processed_at));
    v.lastRun = v.runs.length ? instant(v.runs.at(-1).run_at) : null;
    // A claim or offer exists from the time it was made. A decision dated after the clock has not happened yet, so the
    // claim or offer reads pending until then.
    v.claims = f.claims.filter(x => at(x.created_at)).map(x => x.decided_at === null || at(x.decided_at) ? x
      : {...x, status: 'pending', decided_at: null, reason: null});
    v.offers = f.offers.filter(x => at(x.created_at)).map(x => x.decided_at === null || at(x.decided_at) ? x
      : {...x, status: 'pending', decided_at: null, failure_reason: null, response_note: null, recipient_drop_ids: []});
  }
  v.lines = null;
  return v;
}
const injuryStatus = (v, playerId) => v.injuries.get(playerId)?.at(-1)?.status ?? 'active';

// ---- Hidden games (W3) ----
// A game is hidden when spoiler mode is on for either team, the game started at or after the setting's since, it is
// in_progress or final, and it is not marked seen. Reads withhold a hidden game's result unless include_hidden.
function isHidden(v, gameId) {
  const {game, state} = v.games.get(gameId);
  if (state.status !== 'in_progress' && state.status !== 'final') return false;
  if (v.seen.has(gameId)) return false;
  return [game.home_team_id, game.away_team_id].some(team => {
    const s = v.spoilers.get(team);
    return s?.enabled && instant(state.started_at) >= instant(s.since);
  });
}

// ---- Shapes ----
const teamRef = (v, id) => {const tm = v.teams.get(id); return {team_id: tm.team_id, name: tm.name, abbreviation: tm.abbreviation};};
const venueRef = (v, id) => {const vn = v.venues.get(id); return {venue_id: vn.venue_id, name: vn.name, city: vn.city};};
const regionRef = (v, id) => {const r = v.regions.get(id); return {region_id: r.region_id, name: r.name, kind: r.kind};};
const local = (v, value) => value === null ? null : zonedTime(value, v.tz);
const at = value => value === null ? null : utc(value);
function fantasyPoints(v, line) {
  if (!v.fantasy) return null;
  const table = v.fantasy.points_table;
  return round1(Object.keys(table).reduce((sum, k) => sum + table[k] * line[k], 0));
}
// Each game's fantasy week by its current start (computed once per view).
function gameWeek(v, game) {
  if (!v.fantasy) return null;
  if (!v.weeks) v.weeks = new Map([...v.games.values()].map(({game: g, state}) => [g.game_id, g.season_id === v.fantasy.season_id ? weekOf(v.fantasy, state.starts_at) : null]));
  return v.weeks.get(game.game_id);
}
function winner(game, state) {
  if (state.status !== 'final') return null;
  return state.score.home > state.score.away ? game.home_team_id : game.away_team_id;
}

function gameOut(v, gameId, {includeHidden = false, full = false} = {}) {
  const {game, state} = v.games.get(gameId), hidden = isHidden(v, gameId), withheld = hidden && !includeHidden;
  const live = state.status === 'in_progress' || state.status === 'final';
  const out = {
    game_id: game.game_id, season_id: game.season_id, status: state.status, starts_at: at(state.starts_at), local_starts_at: local(v, state.starts_at),
    original_starts_at: at(state.original_starts_at), local_original_starts_at: local(v, state.original_starts_at), fantasy_week: gameWeek(v, game),
    home_team: teamRef(v, game.home_team_id), away_team: teamRef(v, game.away_team_id), venue: venueRef(v, state.venue_id),
    feeds: state.feeds.map(f => {const ch = v.channels.get(f.channel_id); return {channel_id: ch.channel_id, channel_name: ch.name, kind: ch.kind, feed: f.feed, exclusive: f.exclusive};}),
    postponement_reason: state.postponement_reason, hidden, result_withheld: withheld,
    score: live && !withheld ? copy(state.score) : null, period: live && !withheld ? state.period : null,
    clock: live && !withheld ? state.clock : null, winner_team_id: withheld ? null : winner(game, state),
    line_score: withheld ? null : lineScore(v, game, state), team_records: recordsAsOf(v, includeHidden).get(game.game_id),
  };
  if (full) out.box_score = state.box_score && !withheld ? boxOut(v, game, state.box_score) : null;
  return out;
}
// A final's score by period, from what the game's records hold up to the clock: the score recorded at the end of each
// period (a score update with 0:00 left) and the final. When the end of a period before the last was not recorded
// (earlier seasons keep the final alone; a live update can come before a period ends), there is no line score.
function lineScore(v, game, state) {
  if (state.status !== 'final') return null;
  const ends = new Map();
  for (const u of game.updates) if (u.kind === 'score' && u.clock === '0:00' && instant(u.at) <= v.t) ends.set(u.period, u.score);
  const line = {home: [], away: []};
  let before = {home: 0, away: 0};
  for (let p = 1; p <= state.period; p++) {
    const at = p === state.period ? state.score : ends.get(p);
    if (!at) return null;
    for (const side of ['home', 'away']) line[side].push(at[side] - before[side]);
    before = at;
  }
  return line;
}
function boxOut(v, game, box) {
  const side = (teamId, lines) => {
    const totals = Object.fromEntries(STAT_KEYS.map(k => [k, lines.reduce((s, l) => s + l[k], 0)]));
    return {team_id: teamId, totals, lines: lines.map(l => {
      const p = v.players.get(l.player_id);
      return {player_id: l.player_id, name: p.name, positions: copy(p.positions), ...Object.fromEntries(STAT_KEYS.map(k => [k, l[k]])),
        fantasy_points: fantasyPoints(v, l)};
    })};
  };
  return {home: side(game.home_team_id, box.home), away: side(game.away_team_id, box.away)};
}

// Games sorted by their current start, then ID (computed once per view).
function sortedGames(v) {
  if (!v.sorted) v.sorted = [...v.games.values()].sort((a, b) => instant(a.state.starts_at) - instant(b.state.starts_at) || a.game.game_id.localeCompare(b.game.game_id));
  return v.sorted;
}

// ---- Records and averages (final games only; hidden games are left out and counted) ----
// asOf, a calendar day in the league's time zone, counts only the games that started on or before it. The league's day,
// not the account's: a team plays at most once on a league day, so the table at the end of a final's league day holds
// both teams' records as of that game (recordsAsOf), in any account zone.
function teamRecord(v, teamId, seasonId, includeHidden, asOf) {
  const rec = {season_id: seasonId, wins: 0, losses: 0, win_pct: 0, home_wins: 0, home_losses: 0, away_wins: 0, away_losses: 0, streak: null,
    hidden_games_left_out: 0};
  const results = [];
  for (const {game, state} of sortedGames(v)) {
    if (game.season_id !== seasonId || state.status !== 'final' || (game.home_team_id !== teamId && game.away_team_id !== teamId)) continue;
    if (asOf !== undefined && localDate(state.starts_at, v.data.league.time_zone) > asOf) continue;
    if (isHidden(v, game.game_id) && !includeHidden) {rec.hidden_games_left_out++; continue;}
    const won = winner(game, state) === teamId, home = game.home_team_id === teamId;
    rec[won ? 'wins' : 'losses']++;
    rec[(home ? 'home_' : 'away_') + (won ? 'wins' : 'losses')]++;
    results.push(won ? 'W' : 'L');
  }
  if (rec.wins + rec.losses) rec.win_pct = round3(rec.wins / (rec.wins + rec.losses));
  if (results.length) {
    const last = results.at(-1);
    let n = 0;
    for (let i = results.length - 1; i >= 0 && results[i] === last; i--) n++;
    rec.streak = last + n;
  }
  return rec;
}
// Each team's regular-season wins and losses as of each game, as ESPN prints them beside a game: including the game once
// it is final, and before it otherwise (scheduled, in progress or postponed), counting the season's finals that started
// earlier. A play-in or playoff game ("<season>-post") gives the whole regular season that preceded it. Hidden games are
// left out unless includeHidden, as in teamRecord, so no game's record reveals a withheld result. Computed once per view.
function recordsAsOf(v, includeHidden) {
  const key = includeHidden ? 'recordsAll' : 'recordsShown';
  if (v[key]) return v[key];
  const tally = new Map(), out = new Map(), post = [];
  const of = (seasonId, teamId) => {const k = seasonId + '|' + teamId; return tally.get(k) || tally.set(k, {wins: 0, losses: 0}).get(k);};
  const both = (seasonId, game) => ({season_id: seasonId, home: {...of(seasonId, game.home_team_id)}, away: {...of(seasonId, game.away_team_id)}});
  for (const {game, state} of sortedGames(v)) {
    if (v.postIds.has(game.season_id)) {post.push(game); continue;}
    if (state.status === 'final' && (includeHidden || !isHidden(v, game.game_id))) {
      const won = winner(game, state);
      for (const teamId of [game.home_team_id, game.away_team_id]) of(game.season_id, teamId)[teamId === won ? 'wins' : 'losses']++;
    }
    out.set(game.game_id, both(game.season_id, game));
  }
  for (const game of post) out.set(game.game_id, both(game.season_id.slice(0, -'-post'.length), game));
  v[key] = out;
  return out;
}
// Ranked by win percentage, then wins, then fewer losses (so on opening night a team yet to play ranks above one that
// lost), then team name.
function standings(v, seasonId, includeHidden, asOf) {
  const rows = v.data.teams.map(tm => ({team: teamRef(v, tm.team_id), ...teamRecord(v, tm.team_id, seasonId, includeHidden, asOf)}));
  rows.sort((a, b) => b.win_pct - a.win_pct || b.wins - a.wins || a.losses - b.losses || a.team.name.localeCompare(b.team.name));
  const lead = rows[0];
  return rows.map((r, i) => ({rank: i + 1, ...r, games_behind: lead ? Math.max(0, ((lead.wins - r.wins) + (r.losses - lead.losses)) / 2) : 0}));
}
// Every current-season box-score line by player, in game order: {game_id, home, line}.
function lines(v) {
  if (v.lines) return v.lines;
  v.lines = new Map();
  for (const {game, state} of sortedGames(v)) {
    if (game.season_id !== v.current || state.status !== 'final' || !state.box_score) continue;
    for (const [side, home] of [['home', true], ['away', false]]) {
      for (const line of state.box_score[side]) {
        (v.lines.get(line.player_id) || v.lines.set(line.player_id, []).get(line.player_id)).push({game_id: game.game_id, home, line});
      }
    }
  }
  return v.lines;
}
// A player's left-out count is the number of his team's hidden final games, whether or not he played in them, so the
// count does not reveal his part in a hidden game.
function hiddenTeamGames(v, teamId) {
  return sortedGames(v).filter(({game, state}) => game.season_id === v.current && state.status === 'final'
    && (game.home_team_id === teamId || game.away_team_id === teamId) && isHidden(v, game.game_id)).length;
}
function averages(v, playerId, includeHidden) {
  const out = {season_id: v.current, games_played: 0, ...Object.fromEntries(AVERAGE_KEYS.map(k => [k, 0])), fantasy_points: v.fantasy ? 0 : null,
    hidden_games_left_out: includeHidden ? 0 : hiddenTeamGames(v, v.players.get(playerId).team_id)};
  const counted = [];
  for (const row of lines(v).get(playerId) || []) {
    if (includeHidden || !isHidden(v, row.game_id)) counted.push(row.line);
  }
  out.games_played = counted.length;
  if (!counted.length) return out;
  for (const k of AVERAGE_KEYS) out[k] = round1(counted.reduce((s, l) => s + l[k], 0) / counted.length);
  if (v.fantasy) out.fantasy_points = round1(counted.reduce((s, l) => s + fantasyPoints(v, l), 0) / counted.length);
  return out;
}

// ---- Fantasy availability at the clock ----
// A rostered player belongs to a fantasy team. A dropped player is on waivers until the first run after his drop, or a
// later one, is processed (a run happens only through tallyhorn.fantasy.waivers.process), then a free agent, as is
// every player no team has held.
function playerFantasy(v, playerId) {
  if (!v.fantasy) return null;
  const held = v.rosters.holder.get(playerId);
  if (held) {
    const team = v.fantasy.teams.find(x => x.fantasy_team_id === held.fantasy_team_id);
    return {status: 'rostered', fantasy_team_id: team.fantasy_team_id, fantasy_team_name: team.name, waiver_run_at: null, local_waiver_run_at: null};
  }
  const droppedAt = v.rosters.dropped.get(playerId);
  if (droppedAt !== undefined) {
    const run = nextRunAfter(v.fantasy, droppedAt);
    if (v.lastRun === null || v.lastRun < run) return {status: 'waivers', fantasy_team_id: null, fantasy_team_name: null, waiver_run_at: utc(run), local_waiver_run_at: zonedTime(run, v.tz)};
  }
  return {status: 'free_agent', fantasy_team_id: null, fantasy_team_name: null, waiver_run_at: null, local_waiver_run_at: null};
}

// ---- Where to watch (W2) ----
// Three fixed rules. A regional feed is available only in its channel's regions. An exclusive national feed blacks out
// the regional feeds and the league pass in every domestic region (national_exclusive). the league pass carries every game and
// is blacked out in both teams' home regions (in_market). In an international region only the league pass is available,
// with no blackouts. A feed whose channel is not carried in the region is listed under not_in_region.
function watchGame(v, gameId, regionId, held) {
  const {game, state} = v.games.get(gameId), region = v.regions.get(regionId);
  const out = {game_id: game.game_id, status: state.status, starts_at: at(state.starts_at), local_starts_at: local(v, state.starts_at),
    original_starts_at: at(state.original_starts_at), local_original_starts_at: local(v, state.original_starts_at),
    home_team: teamRef(v, game.home_team_id), away_team: teamRef(v, game.away_team_id), options: 'listed', available: [], blacked_out: [],
    not_in_region: [], watchable_with_held_services: false};
  if (state.status === 'postponed') {out.options = 'postponed'; return out;}
  if (state.status === 'final') {out.options = 'ended'; return out;}
  const services = channelId => v.data.services.filter(s => s.carriage.some(c => c.channel_id === channelId && c.region_ids.includes(regionId)))
    .map(s => ({service_id: s.service_id, name: s.name, held: held.has(s.service_id)}));
  const exclusive = region.kind === 'domestic' && state.feeds.some(f => f.exclusive);
  const homeRegions = [game.home_team_id, game.away_team_id].map(id => v.teams.get(id).home_region_id);
  const add = (ch, feed) => {
    const row = {channel_id: ch.channel_id, channel_name: ch.name, kind: ch.kind, feed};
    if (ch.kind === 'national' ? region.kind !== 'domestic' : ch.kind === 'regional' && (region.kind !== 'domestic' || !ch.region_ids.includes(regionId))) {
      out.not_in_region.push(row);
    } else if (exclusive && ch.kind !== 'national') out.blacked_out.push({...row, reason: 'national_exclusive'});
    else if (ch.kind === 'league_pass' && region.kind === 'domestic' && homeRegions.includes(regionId)) out.blacked_out.push({...row, reason: 'in_market'});
    else out.available.push({...row, services: services(ch.channel_id)});
  };
  for (const f of state.feeds) add(v.channels.get(f.channel_id), f.feed);
  for (const ch of v.data.channels.filter(c => c.kind === 'league_pass')) add(ch, null);
  out.watchable_with_held_services = out.available.some(a => a.services.some(s => s.held));
  return out;
}

// Case- and accent-insensitive word-start matching, as in the other PALE Apps.
const fold = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const words = value => fold(value).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const matches = (query, fields) => {
  const terms = words(query || ''), haystack = words(fields.join(' '));
  return terms.every(term => haystack.some(word => word.startsWith(term)));
};

module.exports = {
  SLOT_NAMES, SLOT_POSITIONS, ROSTER_MAX, STAT_KEYS, byId, get, initialState, step, gameAt, weekBounds, weekOf, weekStatus, nextRunAfter, rostersAt,
  parseLineup, lineupId, lineupAt, starters,
  view, injuryStatus, isHidden, winner, boxOut, gameWeek, teamRef, venueRef, regionRef, local, at, fantasyPoints, gameOut, sortedGames, teamRecord, recordsAsOf, standings, lines,
  averages, hiddenTeamGames, playerFantasy, watchGame, matches,
};
