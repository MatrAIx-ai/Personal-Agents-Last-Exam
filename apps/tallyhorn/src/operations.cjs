'use strict';
// Agent business tools. Every tool sees only what exists at the run clock (catalog.view): a record dated after the
// clock is absent from lists and counts and not_found by ID, and a game reads as it stood at the clock. The acting
// person is the bound account holder (data.owner_person_id); no tool takes a person as the actor.
const {fail, copy, instant, localDate, zonedInstant, addDays, daysBetween, validDate, validTimeZone, person} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const {agentActivity} = require('./activity.cjs');
const c = require('./catalog.cjs');

const byName = (a, b) => a.name.localeCompare(b.name);
const page = (list, limit, fallback) => ({total: list.length, items: list.slice(0, limit ?? fallback)});
const known = (map, id, label) => {if (id !== undefined) c.get(map, id, label);};
const MAX_WATCH_DAYS = 31;

// ---- W1 league, schedule and live games ----
function leagueGet(ctx, data, args, v) {
  const seasonId = args.season_id ?? v.current;
  known(v.seasons, seasonId, 'Season');
  if (args.as_of !== undefined && !validDate(args.as_of)) fail('invalid_arguments', 'as_of is not a calendar date.');
  const hidden = args.include_hidden === true;
  return {
    league: {league_id: data.league.league_id, name: data.league.name, time_zone: data.league.time_zone, current_season_id: v.current,
      seasons: [...data.seasons].sort((a, b) => a.starts_on.localeCompare(b.starts_on)).map(s => copy(s))},
    standings: {season_id: seasonId, teams: c.standings(v, seasonId, hidden, args.as_of)},
  };
}

// The league calendar: dated league events, in date order (ties by ID), filtered by calendar days and kind.
function leagueCalendar(ctx, data, args) {
  for (const [key, value] of [['from_date', args.from_date], ['to_date', args.to_date]]) if (value !== undefined && !validDate(value)) fail('invalid_arguments', key + ' is not a calendar date.');
  const found = data.league_dates.filter(d => (args.from_date === undefined || d.date >= args.from_date) && (args.to_date === undefined || d.date <= args.to_date)
    && (args.kind === undefined || d.kind === args.kind)).sort((a, b) => a.date.localeCompare(b.date) || a.date_id.localeCompare(b.date_id));
  const {total, items} = page(found, args.limit, 100);
  return {total, dates: items.map(d => copy(d))};
}

function teamsGet(ctx, data, args, v) {
  const team = c.get(v.teams, args.team_id, 'Team'), seasonId = args.season_id ?? v.current, hidden = args.include_hidden === true;
  known(v.seasons, seasonId, 'Season');
  const channel = data.channels.find(ch => ch.kind === 'regional' && ch.team_id === team.team_id);
  return {team: {
    team_id: team.team_id, name: team.name, location: team.location, nickname: team.nickname, abbreviation: team.abbreviation,
    home_region: c.regionRef(v, team.home_region_id), venue: c.venueRef(v, team.venue_id),
    regional_channel: channel ? {channel_id: channel.channel_id, name: channel.name, kind: channel.kind} : null,
    record: c.teamRecord(v, team.team_id, seasonId, hidden),
    players: data.players.filter(p => p.team_id === team.team_id).sort(byName).map(p => ({player_id: p.player_id, name: p.name,
      positions: copy(p.positions), jersey_number: p.jersey_number, injury_status: c.injuryStatus(v, p.player_id)})),
    schedule: c.sortedGames(v).filter(({game}) => game.season_id === seasonId && (game.home_team_id === team.team_id || game.away_team_id === team.team_id))
      .map(({game}) => c.gameOut(v, game.game_id, {includeHidden: hidden})),
  }};
}

// A player's latest injury update made by the clock: status, note, expected return and when it was made.
function injuryNow(v, p) {
  const latest = (v.injuries.get(p.player_id) || []).at(-1);
  return latest ? {status: latest.status, note: latest.note, expected_return: latest.expected_return, updated_at: c.at(latest.at)}
    : {status: 'active', note: null, expected_return: null, updated_at: null};
}
function playerSummary(v, p, hidden) {
  return {player_id: p.player_id, name: p.name, team: c.teamRef(v, p.team_id), positions: copy(p.positions), jersey_number: p.jersey_number,
    injury_status: c.injuryStatus(v, p.player_id), injury: injuryNow(v, p), fantasy: c.playerFantasy(v, p.player_id), season: c.averages(v, p.player_id, hidden)};
}

function playersSearch(ctx, data, args, v) {
  known(v.teams, args.team_id, 'Team');
  if (args.fantasy_team_id !== undefined && !data.fantasy?.teams.some(x => x.fantasy_team_id === args.fantasy_team_id)) {
    fail('not_found', 'Fantasy team ' + args.fantasy_team_id + ' does not exist in Tallyhorn.');
  }
  if (args.fantasy_status !== undefined && !data.fantasy) fail('not_found', 'The account has no fantasy league.');
  const found = data.players.filter(p => (args.team_id === undefined || p.team_id === args.team_id)
    && (args.position === undefined || p.positions.includes(args.position))
    && (args.injury_status === undefined || c.injuryStatus(v, p.player_id) === args.injury_status)
    && (args.fantasy_status === undefined || c.playerFantasy(v, p.player_id).status === args.fantasy_status)
    && (args.fantasy_team_id === undefined || c.playerFantasy(v, p.player_id)?.fantasy_team_id === args.fantasy_team_id)
    && c.matches(args.query, [p.name])).sort((a, b) => byName(a, b) || a.player_id.localeCompare(b.player_id));
  const {total, items} = page(found, args.limit, 25);
  return {total, players: items.map(p => playerSummary(v, p, args.include_hidden === true))};
}

function playersGet(ctx, data, args, v) {
  const p = c.get(v.players, args.player_id, 'Player'), hidden = args.include_hidden === true;
  const history = v.injuries.get(p.player_id) || [];
  const log = [];
  for (const row of c.lines(v).get(p.player_id) || []) {
    const isHidden = c.isHidden(v, row.game_id);
    if (isHidden && !hidden) continue;
    const {game, state} = v.games.get(row.game_id);
    log.push({game_id: game.game_id, starts_at: c.at(state.starts_at), local_starts_at: c.local(v, state.starts_at),
      opponent: c.teamRef(v, row.home ? game.away_team_id : game.home_team_id), home: row.home, hidden: isHidden,
      line: Object.fromEntries(c.STAT_KEYS.map(k => [k, row.line[k]])), fantasy_points: c.fantasyPoints(v, row.line)});
  }
  return {player: {
    ...playerSummary(v, p, hidden),
    injury_history: history.map(u => ({injury_update_id: u.injury_update_id, at: c.at(u.at), status: u.status, note: u.note, expected_return: u.expected_return})),
    game_log: log,
  }};
}

// A local calendar day in the account's time zone as an instant range [from, to). A range that ends on the calendar's
// last day (9999-12-31) has no later day to end before, so it runs to the end of time.
function dayRange(v, from, to) {
  for (const [key, value] of [['from_date', from], ['to_date', to]]) if (value !== undefined && !validDate(value)) fail('invalid_arguments', key + ' is not a calendar date.');
  const next = to === undefined ? null : addDays(to, 1);
  return {from: from === undefined ? -Infinity : zonedInstant(from, '00:00', v.tz), to: next === null ? Infinity : zonedInstant(next, '00:00', v.tz)};
}

function gamesList(ctx, data, args, v) {
  known(v.teams, args.team_id, 'Team');
  known(v.seasons, args.season_id, 'Season');
  const range = args.date !== undefined ? dayRange(v, args.date, args.date) : dayRange(v, args.from_date, args.to_date);
  const found = c.sortedGames(v).filter(({game, state}) => (args.team_id === undefined || game.home_team_id === args.team_id || game.away_team_id === args.team_id)
    && (args.season_id === undefined || game.season_id === args.season_id) && (args.status === undefined || args.status.includes(state.status))
    && instant(state.starts_at) >= range.from && instant(state.starts_at) < range.to);
  const {total, items} = page(found, args.limit, 50);
  return {total, games: items.map(({game}) => c.gameOut(v, game.game_id, {includeHidden: args.include_hidden === true}))};
}

const gamesGet = (ctx, data, args, v) => {
  c.get(v.games, args.game_id, 'Game');
  return {game: c.gameOut(v, args.game_id, {includeHidden: args.include_hidden === true, full: true})};
};

// ---- W2 where to watch ----
function watchOptions(ctx, data, args, v) {
  const regionId = args.region_id ?? data.account.region_id;
  c.get(v.regions, regionId, 'Region');
  known(v.teams, args.team_id, 'Team');
  let games;
  if (args.game_id !== undefined) {
    const {game} = c.get(v.games, args.game_id, 'Game');
    if (args.team_id !== undefined && game.home_team_id !== args.team_id && game.away_team_id !== args.team_id) games = [];
    else games = [game.game_id];
  } else {
    // The default range is a week from from_date, cut at the calendar's last day.
    const from = args.from_date ?? localDate(v.now, v.tz), to = args.to_date ?? (validDate(from) ? addDays(from, 6) ?? '9999-12-31' : undefined);
    const range = dayRange(v, from, to);
    if (to !== undefined && daysBetween(from, to) > MAX_WATCH_DAYS) fail('invalid_arguments', 'A where-to-watch range covers at most ' + MAX_WATCH_DAYS + ' days.');
    games = c.sortedGames(v).filter(({game, state}) => (args.team_id === undefined || game.home_team_id === args.team_id || game.away_team_id === args.team_id)
      && instant(state.starts_at) >= range.from && instant(state.starts_at) < range.to).map(({game}) => game.game_id);
  }
  const held = new Set(data.account.service_ids);
  return {region: c.regionRef(v, regionId), account_region: regionId === data.account.region_id, held_service_ids: [...data.account.service_ids],
    games: games.slice(0, 100).map(id => c.watchGame(v, id, regionId, held))};
}

function servicesList(ctx, data, args, v) {
  known(v.regions, args.region_id, 'Region');
  const inRegion = ids => args.region_id === undefined ? [...ids] : ids.filter(id => id === args.region_id);
  const held = new Set(data.account.service_ids);
  return {
    services: data.services.map(s => ({service_id: s.service_id, name: s.name, description: s.description, held: held.has(s.service_id),
      carriage: s.carriage.map(x => {const ch = v.channels.get(x.channel_id); return {channel: {channel_id: ch.channel_id, name: ch.name, kind: ch.kind}, region_ids: inRegion(x.region_ids)};})
        .filter(x => x.region_ids.length)})),
    channels: data.channels.map(ch => ({channel_id: ch.channel_id, name: ch.name, kind: ch.kind, team_id: ch.team_id, region_ids: ch.region_ids ? [...ch.region_ids] : null})),
    regions: data.regions.map(r => ({region_id: r.region_id, name: r.name, kind: r.kind,
      team_ids: data.teams.filter(tm => tm.home_region_id === r.region_id).map(tm => tm.team_id)})),
  };
}

// ---- W3 account ----
function accountGet(ctx, data, args, v) {
  const a = data.account, f = data.fantasy;
  const team = f ? f.teams.find(x => x.fantasy_team_id === f.account_team_id) : null;
  return {account: {
    account_id: data.account_id, owner: person(ctx, data.owner_person_id), time_zone: a.time_zone, region: c.regionRef(v, a.region_id),
    services: a.service_ids.map(id => ({service_id: id, name: v.services.get(id).name})),
    favorite_teams: a.favorite_team_ids.map(id => c.teamRef(v, id)),
    favorite_players: a.favorite_player_ids.map(id => ({player_id: id, name: v.players.get(id).name})),
    spoilers: data.teams.filter(tm => v.spoilers.has(tm.team_id)).map(tm => ({team: c.teamRef(v, tm.team_id), enabled: v.spoilers.get(tm.team_id).enabled,
      since: c.at(v.spoilers.get(tm.team_id).since)})),
    seen_game_ids: data.seen.filter(s => v.seen.has(s.game_id)).map(s => s.game_id),
    fantasy_team: team ? {fantasy_team_id: team.fantasy_team_id, name: team.name, fantasy_league_id: f.fantasy_league_id} : null,
  }};
}

const READS = {
  'tallyhorn.league.get': leagueGet, 'tallyhorn.league.calendar': leagueCalendar, 'tallyhorn.teams.get': teamsGet, 'tallyhorn.players.search': playersSearch, 'tallyhorn.players.get': playersGet,
  'tallyhorn.games.list': gamesList, 'tallyhorn.games.get': gamesGet, 'tallyhorn.watch.options': watchOptions, 'tallyhorn.services.list': servicesList,
  'tallyhorn.account.get': accountGet,
};

// ---- W2 write: the account's region, services, time zone and favorites ----
// The account's settings are current state: they carry no date, so they read as stored at any clock.
function accountUpdate(ctx, data, args) {
  const v = c.view(data, ctx.virtual_now), p = args.patch, a = data.account;
  if (args.id !== data.account_id) fail('not_found', 'Account ' + args.id + ' does not exist in Tallyhorn.');
  if (p.region_id !== undefined) c.get(v.regions, p.region_id, 'Region');
  for (const id of p.service_ids || []) c.get(v.services, id, 'Service');
  for (const id of p.favorite_team_ids || []) c.get(v.teams, id, 'Team');
  for (const id of p.favorite_player_ids || []) c.get(v.players, id, 'Player');
  if (p.time_zone !== undefined && !validTimeZone(p.time_zone)) fail('invalid_time_zone', p.time_zone + ' is not an IANA time zone name, such as America/Los_Angeles.');
  const replaced = Object.fromEntries(Object.keys(p).map(k => [k, copy(a[k])]));
  for (const [k, value] of Object.entries(p)) a[k] = copy(value);
  agentActivity(ctx, data, args, {action: 'tallyhorn.account.update', object_type: 'account', object_id: data.account_id, replaced});
  log(ctx, 'tallyhorn.account.update', {account_id: data.account_id, changed_fields: Object.keys(p)});
  return {receipt: {action: 'update', object_type: 'account', object_id: data.account_id}};
}

const WRITES = {'tallyhorn.account.update': accountUpdate};

// W3 (spoilers, seen games, alerts, notices), W4 (fantasy rosters, lineups, matchups) and W5 (claims and trades).
const modules = [require('./spoilers.cjs'), require('./rosters.cjs'), require('./waivers.cjs'), require('./trades.cjs')];
for (const m of modules) {Object.assign(READS, m.READS); Object.assign(WRITES, m.WRITES);}

function handleTool(ctx, data, name, args) {
  if (READS[name]) return {data, result: READS[name](ctx, data, args, c.view(data, ctx.virtual_now))};
  if (WRITES[name]) return {data, result: WRITES[name](ctx, data, args)};
  fail('unknown_tool', 'Unknown Tallyhorn operation.');
}

// READS is exported for tests that read one seed many times at one clock with one view of it.
module.exports = {handleTool, READS};
