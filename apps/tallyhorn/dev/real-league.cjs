'use strict';
// Maintainer module (not run by tests or the verifier): the real league catalog that dev/build-fixtures.cjs and
// dev/build-dataset.cjs share, read from the committed snapshot in data/real/.
//
// Real, from data/real/ (see the importers dev/import-balldontlie.cjs and dev/import-venues.cjs):
// - the NBA's 30 teams, their home arenas, and the national TV partners of each season (data/real/national-tv.json);
// - the seasons: each regular season and, as a separate season record, its play-in and playoffs, with their real dates;
// - the arenas of the games played away from the home team's own (data/real/other-venues.json, a table with each game's
//   sources): the NBA Cup semifinals in Las Vegas, the games abroad and the Spurs' games in Austin;
// - every game from 22 October 2024 to 31 December 2026 except the three NBA Cup championships (which count neither in
//   the standings nor in the playoffs): its date, tip-off, teams, final score and the score of each period;
// - the league calendar: dated league events (draft, free agency, Summer League, NBA Cup rounds ...) with their sources.
// Authored here (synthetic, labelled in contribution/dataset.json): the regions each team's channel reaches, one regional
// channel per team ("Baseline <team>", a network written for Tallyhorn), the league-pass channel ("Courtside Pass"), the TV services
// and their carriage, and which games each national partner carries. No source this App may reuse says which games a
// national partner aired, so feedsFor() spreads them by weekday the way each season's deals are described, and marks
// the broadcast-network and streaming games exclusive.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {zonedTime, localDate} = require('../src/domain-utils.cjs');
const read = name => JSON.parse(fs.readFileSync(path.resolve(__dirname, '../data/real', name + '.json'), 'utf8'));
const REAL = {teams: read('teams').teams, venues: read('venues').venues, seasons: read('seasons').seasons, tv: read('national-tv').seasons,
  games: read('games').games, dates: read('league-dates').dates, other: read('other-venues')};

const slug = s => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const abbrOf = new Map(REAL.teams.map(t => [t.bdl_id, t.abbreviation]));
const teamId = abbr => 'tm-' + abbr.toLowerCase();
const venueOf = new Map(REAL.venues.map(v => [v.abbreviation, v]));
const tzOfAbbr = abbr => venueOf.get(abbr).time_zone;
const tzOf = id => tzOfAbbr(id.slice(3).toUpperCase());

// ---- League and seasons ----
const CURRENT = REAL.seasons.at(-1).season;
const seasonId = (season, stage) => 'nba-' + season + (stage && stage !== 'regular' ? '-post' : '');
const league = {league_id: 'lg-nba', name: 'NBA', time_zone: 'America/New_York', current_season_id: seasonId(CURRENT)};
const seasons = REAL.seasons.flatMap(s => [
  {season_id: seasonId(s.season), name: s.season, starts_on: s.starts_on, ends_on: s.regular_season_ends_on},
  ...(s.postseason_starts_on ? [{season_id: seasonId(s.season, 'playoffs'), name: s.season + ' play-in and playoffs', starts_on: s.postseason_starts_on,
    ends_on: s.postseason_ends_on}] : []),
]);

// ---- Regions (authored) ----
// Each team's home region is its metropolitan area; two pairs of teams share one (Los Angeles, New York). Las Vegas has
// no team and is reached by the Clippers' channel, and the international region is everywhere outside the United States
// and Canada.
const METRO = {ATL: 'Atlanta', BOS: 'Boston', BKN: 'New York', CHA: 'Charlotte', CHI: 'Chicago', CLE: 'Cleveland', DAL: 'Dallas-Fort Worth', DEN: 'Denver',
  DET: 'Detroit', GSW: 'San Francisco Bay Area', HOU: 'Houston', IND: 'Indianapolis', LAC: 'Los Angeles', LAL: 'Los Angeles', MEM: 'Memphis', MIA: 'Miami',
  MIL: 'Milwaukee', MIN: 'Minneapolis-Saint Paul', NOP: 'New Orleans', NYK: 'New York', OKC: 'Oklahoma City', ORL: 'Orlando', PHI: 'Philadelphia',
  PHX: 'Phoenix', POR: 'Portland', SAC: 'Sacramento', SAS: 'San Antonio', TOR: 'Toronto', UTA: 'Salt Lake City', WAS: 'Washington'};
const NO_TEAM = {name: 'Las Vegas', reached_by: 'LAC'};
const regionOf = abbr => 'rg-' + slug(METRO[abbr]);
const regions = [
  ...[...new Set(REAL.teams.map(t => METRO[t.abbreviation]))].sort().map(name => ({region_id: 'rg-' + slug(name), name, kind: 'domestic'})),
  {region_id: 'rg-' + slug(NO_TEAM.name), name: NO_TEAM.name, kind: 'domestic'},
  {region_id: 'rg-international', name: 'Outside the United States and Canada', kind: 'international'},
];
const DOMESTIC = regions.filter(r => r.kind === 'domestic').map(r => r.region_id);

// ---- Venues and teams (real) ----
const venues = REAL.teams.map(t => {const v = venueOf.get(t.abbreviation); return {venue_id: 'v-' + t.abbreviation.toLowerCase(), name: v.name, city: v.city};});
const teams = REAL.teams.map(t => ({team_id: teamId(t.abbreviation), name: t.name, location: t.city, nickname: t.nickname, abbreviation: t.abbreviation,
  home_region_id: regionOf(t.abbreviation), venue_id: 'v-' + t.abbreviation.toLowerCase()}));
const teamByAbbr = new Map(teams.map(t => [t.abbreviation, t]));
// The arenas that are no team's home, and the arena of each game played at one (by the game's source ID).
const otherVenues = REAL.other.venues.map(v => ({venue_id: v.venue_id, name: v.name, city: v.city}));
const playedAt = new Map(REAL.other.games.map(x => [x.bdl_id, x.venue_id]));

// ---- Channels (national partners real; regional channels and the league pass authored) ----
const NATIONAL = {ESPN: 'ch-espn', ABC: 'ch-abc', TNT: 'ch-tnt', NBC: 'ch-nbc', 'Prime Video': 'ch-prime-video'};
const regionalId = abbr => 'ch-baseline-' + abbr.toLowerCase();
const channels = [
  ...REAL.teams.map(t => ({channel_id: regionalId(t.abbreviation), name: 'Baseline ' + t.nickname, kind: 'regional', team_id: teamId(t.abbreviation),
    region_ids: t.abbreviation === NO_TEAM.reached_by ? [regionOf(t.abbreviation), 'rg-' + slug(NO_TEAM.name)] : [regionOf(t.abbreviation)]})),
  ...Object.entries(NATIONAL).map(([name, channel_id]) => ({channel_id, name, kind: 'national', team_id: null, region_ids: null})),
  {channel_id: 'ch-courtside-pass', name: 'Courtside Pass', kind: 'league_pass', team_id: null, region_ids: null},
];
const regionsOfChannel = id => channels.find(c => c.channel_id === id).region_ids;
const carry = (id, regionIds) => ({channel_id: id, region_ids: regionIds});
const ownRegions = abbr => carry(regionalId(abbr), regionsOfChannel(regionalId(abbr)));
const LINEAR = ['ESPN', 'ABC', 'TNT', 'NBC'];
const WEST = ['POR', 'SAC', 'GSW', 'LAC', 'LAL', 'UTA', 'PHX', 'DEN'], NORTH = ['MIN', 'MIL', 'CHI', 'DET', 'DEN', 'UTA'];

// ---- Services (authored, with authored carriage) ----
const services = [
  {service_id: 'sv-cordline', name: 'Cordline TV', description: 'Live TV bundle streamed over the internet: ESPN, ABC, TNT and NBC everywhere in the United States and Canada, and every team\'s regional channel in its own region except Baseline Trail Blazers.',
    carriage: [...LINEAR.map(n => carry(NATIONAL[n], DOMESTIC)), ...REAL.teams.filter(t => t.abbreviation !== 'POR').map(t => ownRegions(t.abbreviation))]},
  {service_id: 'sv-courtside-pass', name: 'Courtside Pass', description: 'The out-of-market package: every game on Courtside Pass, except where a game is blacked out.',
    carriage: [carry('ch-courtside-pass', regions.map(r => r.region_id))]},
  {service_id: 'sv-baseline-direct', name: 'Baseline Trail Blazers Direct', description: 'Baseline Trail Blazers streamed on its own, for viewers in the Portland region.',
    carriage: [ownRegions('POR')]},
  {service_id: 'sv-broadleaf', name: 'Broadleaf Cable', description: 'Cable television in the western regions, with ESPN, ABC, TNT and NBC and the western teams\' regional channels.',
    carriage: [...LINEAR.map(n => carry(NATIONAL[n], DOMESTIC)), ...WEST.map(ownRegions)]},
  {service_id: 'sv-streamline', name: 'Streamline Sports', description: 'The national partners streamed on their own: ESPN, ABC, NBC and Prime Video.',
    carriage: ['ESPN', 'ABC', 'NBC', 'Prime Video'].map(n => carry(NATIONAL[n], DOMESTIC))},
  {service_id: 'sv-northwire', name: 'Northwire TV', description: 'Satellite television in the northern regions, with ESPN, ABC, TNT and NBC and six regional channels.',
    carriage: [...LINEAR.map(n => carry(NATIONAL[n], DOMESTIC)), ...NORTH.map(ownRegions)]},
];

// ---- Games ----
const hash = s => crypto.createHash('sha256').update(s).digest().readUInt32BE(0) / 2 ** 32;
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
// The national partner for each weekday: TNT on Tuesdays and Thursdays in the last season of its deal; from 2025-26 NBC
// on Tuesdays and Sundays and Prime Video on Thursdays and Fridays. ABC has the weekends' afternoon windows.
const PARTNER = {
  '2024-25': {mon: 'ESPN', tue: 'TNT', wed: 'ESPN', thu: 'TNT', fri: 'ESPN', sat: 'ABC', sun: 'ABC'},
  later: {mon: 'ESPN', tue: 'NBC', wed: 'ESPN', thu: 'Prime Video', fri: 'Prime Video', sat: 'ABC', sun: 'NBC'},
};
const EXCLUSIVE = new Set(['ABC', 'NBC', 'Prime Video', 'TNT']);
// Feeds for a real game: both teams' regional channels, and for about one game in five (every play-in and playoff game,
// and every Christmas game) a national partner; a broadcast-network or streaming partner's game is exclusive.
function feedsFor(g) {
  const home = abbrOf.get(g.home_team), away = abbrOf.get(g.away_team), local = localDate(Date.parse(g.starts_at_utc), tzOfAbbr(home));
  const regional = [{channel_id: regionalId(home), feed: 'home', exclusive: false}, {channel_id: regionalId(away), feed: 'away', exclusive: false}];
  const christmas = local.slice(5) === '12-25', post = g.stage !== 'regular', roll = hash('feeds|' + g.bdl_id);
  if (!post && !christmas && roll >= 0.2) return regional;
  // Play-in and playoff games are national only: the league's partners hold them, with no regional broadcast.
  const day = WEEKDAYS[new Date(local + 'T12:00:00Z').getUTCDay()];
  const partner = christmas ? 'ABC' : (PARTNER[g.season] || PARTNER.later)[day];
  const exclusive = EXCLUSIVE.has(partner) || post;
  const national = {channel_id: NATIONAL[partner], feed: 'national', exclusive};
  return post ? [national] : exclusive ? [national, ...regional] : [...regional, national];
}
// Games whose real national network is known (data/real/national-tv.json "games": both seasons' conference finals and
// Finals, and NBC's 2025 opening night): the network alone, exclusive, as aired.
const REAL_TV = new Map(read('national-tv').games.flatMap(s => s.games.map(id => [id, (s.except || {})[id] || s.partner])));
const realFeeds = id => REAL_TV.has(id) ? [{channel_id: NATIONAL[REAL_TV.get(id)], feed: 'national', exclusive: true}] : null;
// Feeds the smoke fixture's scenario relies on (authored like the rest of the carriage): Utah at Portland on 3 December
// is on Portland's own channel only; Memphis at Portland on 5 December, an NBA Cup quarterfinal, is a Prime Video
// exclusive; Golden State at Portland on 27 November is also on ESPN.
const home = abbr => ({channel_id: regionalId(abbr), feed: 'home', exclusive: false}), away = abbr => ({channel_id: regionalId(abbr), feed: 'away', exclusive: false});
const FEEDS = {
  'g-20261203-uta-por': [home('POR')],
  'g-20261205-mem-por': [{channel_id: NATIONAL['Prime Video'], feed: 'national', exclusive: true}, home('POR'), away('MEM')],
  'g-20261127-gsw-por': [home('POR'), away('GSW'), {channel_id: NATIONAL.ESPN, feed: 'national', exclusive: false}],
};
const gameId = g => {
  const home = abbrOf.get(g.home_team), away = abbrOf.get(g.away_team);
  return 'g-' + localDate(Date.parse(g.starts_at_utc), tzOfAbbr(home)).replace(/-/g, '') + '-' + away.toLowerCase() + '-' + home.toLowerCase();
};
// One game record (no updates) and the real result beside it: {game, result: {home, away, home_periods, away_periods} | null}.
function toGame(g) {
  const home = abbrOf.get(g.home_team), away = abbrOf.get(g.away_team);
  return {
    real: g,
    game: {game_id: gameId(g), season_id: seasonId(g.season, g.stage), home_team_id: teamId(home), away_team_id: teamId(away),
      scheduled: {starts_at: zonedTime(Date.parse(g.starts_at_utc), tzOfAbbr(home)), venue_id: playedAt.get(g.bdl_id) || 'v-' + home.toLowerCase(),
        feeds: structuredClone(FEEDS[gameId(g)] || realFeeds(gameId(g)) || feedsFor(g))}, updates: []},
    result: g.status === 'final' ? {home: g.home_score, away: g.away_score, home_periods: g.home_periods, away_periods: g.away_periods} : null,
  };
}
const games = REAL.games.map(toGame);
{
  const ids = new Set();
  for (const {game} of games) {if (ids.has(game.game_id)) throw new Error('Two games share the ID ' + game.game_id); ids.add(game.game_id);}
}
const gameById = new Map(games.map(x => [x.game.game_id, x]));
{
  const known = new Set(otherVenues.map(v => v.venue_id)), used = new Set(playedAt.values());
  if (playedAt.size !== REAL.other.games.length || known.size !== otherVenues.length) throw Error('other-venues.json names a game or an arena twice');
  for (const v of otherVenues) if (venues.some(h => h.venue_id === v.venue_id) || !used.has(v.venue_id)) throw Error('other-venues.json: ' + v.venue_id + ' is a home arena or has no game');
  for (const x of REAL.other.games) {
    if (gameById.get(x.game_id)?.real.bdl_id !== x.bdl_id) throw Error('other-venues.json names ' + x.game_id + ', which is not that real game');
    if (!known.has(x.venue_id)) throw Error('other-venues.json: ' + x.game_id + ' names an unknown arena');
  }
}
for (const id of REAL_TV.keys()) if (!gameById.has(id)) throw Error('national-tv.json names ' + id + ', which is not a real game');

// ---- League calendar (real: dated league events from data/real/league-dates.json) ----
const league_dates = REAL.dates.map(d => ({date_id: d.date_id, date: d.date, kind: d.kind, name: d.name, place: d.place, season_id: d.season_id,
  source_url: d.source_url}));

module.exports = {REAL, slug, league, seasons, league_dates, seasonId, regions, DOMESTIC, venues, otherVenues, teams, teamByAbbr, teamId, tzOf, tzOfAbbr, channels, regionalId,
  NATIONAL, services, games, gameById, feedsFor, CURRENT};
