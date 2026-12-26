'use strict';
// The seed's compact form. A seed may leave out what is implied, so a league's full history fits in one env.load_seed
// request (Core's MCP request lines are limited to 2 MiB):
// - a game update's empty fields (null), including its event_id, and a final's period when it is 4 (regulation);
// - a game's home_team_id and away_team_id when its game_id names them: g-<date>-<away>-<home>, with the teams' IDs
//   tm-<away> and tm-<home>;
// - a game's scheduled venue when it is the home team's arena, and its scheduled feeds when they are the default: the
//   home team's regional channel with the home feed, then the away team's with the away feed (a team with no regional
//   channel adds none);
// - a box-score line's field names: a line may be an array of the player ID and the thirteen stats in STAT_ORDER;
// - an injury update's field names: an update whose event_id is its own ID may be an array of injury_update_id,
//   player_id, at, status, note and expected_return, without trailing nulls.
// expand() turns any seed into the full form the App's code reads; compact() turns the App's full form back into the
// canonical compact form that Core stores. compact(expand(x)) is x for a canonical x. plugin.cjs applies both, so tool
// results and events are unchanged.
const STAT_ORDER = ['minutes', 'points', 'rebounds', 'assists', 'steals', 'blocks', 'turnovers', 'fg_made', 'fg_attempted', 'three_made', 'three_attempted',
  'ft_made', 'ft_attempted'];
const UPDATE_KEYS = ['at', 'event_id', 'kind', 'score', 'period', 'clock', 'box_score', 'starts_at', 'venue_id', 'feeds', 'reason'];
const INJURY_ORDER = ['injury_update_id', 'player_id', 'at', 'status', 'note', 'expected_return'];
const REGULATION = 4;
const GAME_ID = /^g-\d{8}-([a-z0-9]+)-([a-z0-9]+)$/;

function regionalOf(data) {
  const map = new Map();
  for (const ch of data.channels) if (ch.kind === 'regional') map.set(ch.team_id, ch.channel_id);
  return map;
}
const venuesOf = data => new Map(data.teams.map(t => [t.team_id, t.venue_id]));
// The teams a game ID names, or null.
function teamsNamed(gameId) {
  const m = GAME_ID.exec(gameId);
  return m ? {away: 'tm-' + m[1], home: 'tm-' + m[2]} : null;
}
function defaultFeeds(regional, homeId, awayId) {
  const out = [];
  if (regional.has(homeId)) out.push({channel_id: regional.get(homeId), feed: 'home', exclusive: false});
  if (regional.has(awayId)) out.push({channel_id: regional.get(awayId), feed: 'away', exclusive: false});
  return out;
}
const lineObject = l => (Array.isArray(l) ? Object.fromEntries([['player_id', l[0]], ...STAT_ORDER.map((k, i) => [k, l[i + 1]])]) : l);
const lineArray = l => (Array.isArray(l) ? l : [l.player_id, ...STAT_ORDER.map(k => l[k])]);
const mapBox = (box, f) => ({home: box.home.map(f), away: box.away.map(f)});

function expandUpdate(u) {
  const full = {};
  for (const k of UPDATE_KEYS) full[k] = u[k] ?? null;
  if (full.kind === 'final' && full.period === null) full.period = REGULATION;
  if (full.box_score) full.box_score = mapBox(full.box_score, lineObject);
  return full;
}
function compactUpdate(u) {
  const out = {};
  for (const k of UPDATE_KEYS) {
    if (u[k] === null || u[k] === undefined || (k === 'period' && u.kind === 'final' && u[k] === REGULATION)) continue;
    out[k] = k === 'box_score' ? mapBox(u[k], lineArray) : u[k];
  }
  return out;
}
const sameFeeds = (a, b) => a.length === b.length && a.every((f, i) => f.channel_id === b[i].channel_id && f.feed === b[i].feed && f.exclusive === b[i].exclusive);
const expandInjury = u => (Array.isArray(u) ? {...Object.fromEntries(INJURY_ORDER.map((k, i) => [k, u[i] ?? null])), event_id: u[0]} : u);
function compactInjury(u) {
  if (Array.isArray(u) || u.event_id !== u.injury_update_id) return u;
  const out = INJURY_ORDER.map(k => u[k] ?? null);
  while (out.length > 4 && out.at(-1) === null) out.pop();
  return out;
}

function expand(data) {
  if (!data || !Array.isArray(data.games) || !Array.isArray(data.channels) || !Array.isArray(data.teams)) return data;
  const regional = regionalOf(data), venues = venuesOf(data);
  return {...data, games: data.games.map(g => {
    const named = teamsNamed(g.game_id), home = g.home_team_id ?? named?.home, away = g.away_team_id ?? named?.away;
    return {game_id: g.game_id, season_id: g.season_id, home_team_id: home, away_team_id: away,
      scheduled: {starts_at: g.scheduled.starts_at, venue_id: g.scheduled.venue_id ?? venues.get(home), feeds: g.scheduled.feeds ?? defaultFeeds(regional, home, away)},
      updates: g.updates.map(expandUpdate)};
  }), ...(Array.isArray(data.injury_updates) ? {injury_updates: data.injury_updates.map(expandInjury)} : {})};
}
function compact(data) {
  if (!data || !Array.isArray(data.games) || !Array.isArray(data.channels) || !Array.isArray(data.teams)) return data;
  const regional = regionalOf(data), venues = venuesOf(data);
  return {...data, games: data.games.map(g => {
    const named = teamsNamed(g.game_id), implied = named && named.home === g.home_team_id && named.away === g.away_team_id;
    const {starts_at, venue_id, feeds} = g.scheduled;
    const scheduled = {starts_at, ...(venue_id !== venues.get(g.home_team_id) ? {venue_id} : {}),
      ...(feeds && !sameFeeds(feeds, defaultFeeds(regional, g.home_team_id, g.away_team_id)) ? {feeds} : {})};
    return {game_id: g.game_id, season_id: g.season_id, ...(implied ? {} : {home_team_id: g.home_team_id, away_team_id: g.away_team_id}), scheduled,
      updates: g.updates.map(compactUpdate)};
  }), ...(Array.isArray(data.injury_updates) ? {injury_updates: data.injury_updates.map(compactInjury)} : {})};
}

module.exports = {expand, compact, STAT_ORDER, UPDATE_KEYS, INJURY_ORDER};
