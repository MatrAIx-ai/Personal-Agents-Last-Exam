'use strict';
// The seed's compact form. A seed may leave out what is implied, so a league's full history fits in one env.load_seed
// request (Core's MCP request lines are limited to 2 MiB):
// - a game update's empty fields (null), including its event_id;
// - a game's scheduled feeds when they are the default: the home team's regional channel with the home feed, then the
//   away team's with the away feed (a team with no regional channel adds none);
// - a box-score line's field names: a line may be an array of the player ID and the thirteen stats in STAT_ORDER.
// expand() turns any seed into the full form the App's code reads; compact() turns the App's full form back into the
// canonical compact form that Core stores. compact(expand(x)) is x for a canonical x. plugin.cjs applies both, so tool
// results and events are unchanged.
const STAT_ORDER = ['minutes', 'points', 'rebounds', 'assists', 'steals', 'blocks', 'turnovers', 'fg_made', 'fg_attempted', 'three_made', 'three_attempted',
  'ft_made', 'ft_attempted'];
const UPDATE_KEYS = ['at', 'event_id', 'kind', 'score', 'period', 'clock', 'box_score', 'starts_at', 'venue_id', 'feeds', 'reason'];

function regionalOf(data) {
  const map = new Map();
  for (const ch of data.channels) if (ch.kind === 'regional') map.set(ch.team_id, ch.channel_id);
  return map;
}
function defaultFeeds(regional, game) {
  const out = [];
  if (regional.has(game.home_team_id)) out.push({channel_id: regional.get(game.home_team_id), feed: 'home', exclusive: false});
  if (regional.has(game.away_team_id)) out.push({channel_id: regional.get(game.away_team_id), feed: 'away', exclusive: false});
  return out;
}
const lineObject = l => (Array.isArray(l) ? Object.fromEntries([['player_id', l[0]], ...STAT_ORDER.map((k, i) => [k, l[i + 1]])]) : l);
const lineArray = l => (Array.isArray(l) ? l : [l.player_id, ...STAT_ORDER.map(k => l[k])]);
const mapBox = (box, f) => ({home: box.home.map(f), away: box.away.map(f)});

function expandUpdate(u) {
  const full = {};
  for (const k of UPDATE_KEYS) full[k] = u[k] ?? null;
  if (full.box_score) full.box_score = mapBox(full.box_score, lineObject);
  return full;
}
function compactUpdate(u) {
  const out = {};
  for (const k of UPDATE_KEYS) if (u[k] !== null && u[k] !== undefined) out[k] = k === 'box_score' ? mapBox(u[k], lineArray) : u[k];
  return out;
}
const sameFeeds = (a, b) => a.length === b.length && a.every((f, i) => f.channel_id === b[i].channel_id && f.feed === b[i].feed && f.exclusive === b[i].exclusive);

function expand(data) {
  if (!data || !Array.isArray(data.games) || !Array.isArray(data.channels)) return data;
  const regional = regionalOf(data);
  return {...data, games: data.games.map(g => ({...g,
    scheduled: g.scheduled.feeds ? g.scheduled : {starts_at: g.scheduled.starts_at, venue_id: g.scheduled.venue_id, feeds: defaultFeeds(regional, g)},
    updates: g.updates.map(expandUpdate)}))};
}
function compact(data) {
  if (!data || !Array.isArray(data.games) || !Array.isArray(data.channels)) return data;
  const regional = regionalOf(data);
  return {...data, games: data.games.map(g => {
    const feeds = g.scheduled.feeds;
    const scheduled = feeds && sameFeeds(feeds, defaultFeeds(regional, g)) ? {starts_at: g.scheduled.starts_at, venue_id: g.scheduled.venue_id} : g.scheduled;
    return {...g, scheduled, updates: g.updates.map(compactUpdate)};
  })};
}

module.exports = {expand, compact, STAT_ORDER, UPDATE_KEYS};
