'use strict';
// Maintainer script (not run by tests or the verifier). Turns a local raw dump of the balldontlie NBA API into the small,
// committed snapshot in data/real/: teams.json, games.json and seasons.json. The raw dump stays on the maintainer's
// machine and is never committed; its folder comes from the BALLDONTLIE_RAW environment variable. It holds the API's
// answers as returned: teams.json, games.json (2025-01-01 to 2026-12-11), games-2024.json (2024-10-01 to 2024-12-31,
// so the 2024-25 standings are complete), games-late.json (2026-12-12 to 2026-12-31, not yet played when fetched: the
// API gives the start time as the status and a score of 0) and games-2027-04.json (April 2027, read only for the
// 2026-27 regular season's last day).
// Terms read 2026-12-12: https://www.balldontlie.io/terms permits storing, publishing and distributing the data with no
// attribution; it only bars serving the data to third parties as a substitute sports-data API, which a fixed seed
// inside this App is not.
// What is written for each game: the date, the tip-off instant, final scores and the score of each period for games
// that are Final (a game that is not Final is written as scheduled with no score), and its part of the season:
// `regular`, `play_in` (the non-playoff games after the regular season's last day) or `playoffs`. The NBA Cup
// championship is left out: it is the one game that counts in neither the standings nor the playoffs. Its quarterfinals
// and semifinals count in the standings and are kept as regular games.
// Usage, from the package directory: BALLDONTLIE_RAW=<folder> node dev/import-balldontlie.cjs
// A rerun on the same dump writes byte-identical files.
const fs = require('node:fs'), path = require('node:path');
const raw = process.env.BALLDONTLIE_RAW;
if (!raw) throw new Error('Set BALLDONTLIE_RAW to the folder holding the raw API answers.');
const read = f => JSON.parse(fs.readFileSync(path.join(raw, f), 'utf8'));
const out = path.resolve(__dirname, '../data/real');
const FIRST = '2024-10-01', LAST = '2026-12-31', WINDOW = ['2025-01-01', '2026-12-31'];
const SOURCE = {source: 'balldontlie NBA API', terms: 'https://www.balldontlie.io/terms', terms_read_on: '2026-12-12', fetched_on: '2026-12-12'};
const fail = message => {throw new Error(message);};

const seen = new Set();
const games = ['games-2024.json', 'games.json', 'games-late.json'].flatMap(read)
  .filter(g => g.date >= FIRST && g.date <= LAST && !seen.has(g.id) && seen.add(g.id));
const used = new Set(games.flatMap(g => [g.home_team.id, g.visitor_team.id]));
// The API also lists historical and all-star teams; only the teams that play in these games are kept.
const teams = read('teams.json').filter(t => used.has(t.id)).sort((a, b) => a.id - b.id)
  .map(t => ({bdl_id: t.id, city: t.city, nickname: t.name, name: t.full_name, abbreviation: t.abbreviation, conference: t.conference, division: t.division}));
if (teams.length !== 30) fail('Expected 30 teams, found ' + teams.length);

// ---- Seasons ----
// A season's regular season ends on its last day with 14 or more games (every team plays on the final day; the play-in
// that follows has at most two a day). The NBA Cup championship is the one December game that the API marks
// 'Championship'; where the API left the Cup stage blank, it is the December game (10 to 20 December) between the two
// teams that played 83 regular-season games. A finished season must then come to exactly 82 games for every team.
const final = g => g.status === 'Final';
const seasons = [...new Set(games.map(g => g.season))].sort();
const facts = {}, cupFinals = new Set();
for (const season of seasons) {
  const list = games.filter(g => g.season === season).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  const perDay = new Map();
  for (const g of list) if (!g.postseason) perDay.set(g.date, (perDay.get(g.date) ?? 0) + 1);
  const busy = [...perDay].filter(([, n]) => n >= 14).map(([d]) => d).sort();
  const finished = list.some(g => g.postseason);
  const ends = finished ? busy.at(-1) : null;
  const regularish = list.filter(g => !g.postseason && (!ends || g.date <= ends));
  const counts = new Map();
  for (const g of regularish) for (const t of [g.home_team.id, g.visitor_team.id]) counts.set(t, (counts.get(t) ?? 0) + 1);
  let cup = regularish.filter(g => g.ist_stage === 'Championship');
  if (!cup.length && finished) {
    const pair = [...counts].filter(([, n]) => n === 83).map(([t]) => t);
    cup = pair.length === 2 ? regularish.filter(g => pair.includes(g.home_team.id) && pair.includes(g.visitor_team.id) && g.date.slice(5, 7) === '12'
      && g.date.slice(8) >= '10' && g.date.slice(8) <= '20') : [];
    if (cup.length !== 1) fail('Season ' + season + ': cannot place the NBA Cup championship.');
  }
  cup.forEach(g => cupFinals.add(g.id));
  if (finished) {
    const regular = regularish.filter(g => !cupFinals.has(g.id)), n = new Map();
    for (const g of regular) for (const t of [g.home_team.id, g.visitor_team.id]) n.set(t, (n.get(t) ?? 0) + 1);
    if (n.size !== 30 || [...n.values()].some(x => x !== 82)) fail('Season ' + season + ': not every team has 82 regular-season games.');
  }
  const post = list.filter(g => g.postseason), after = ends ? list.filter(g => g.date > ends) : [];
  facts[season] = {season: season + '-' + String(season + 1).slice(2), starts_on: list[0].date, regular_season_ends_on: ends,
    postseason_starts_on: after.length ? after[0].date : null, postseason_ends_on: post.length ? post.at(-1).date : null};
}
// The current season's last regular-season day, from the April 2027 schedule (its last day with 14 or more games).
const current = seasons.at(-1), april = read('games-2027-04.json').filter(g => g.season === current && !g.postseason);
if (!facts[current].regular_season_ends_on) {
  const days = new Map();
  for (const g of april) days.set(g.date, (days.get(g.date) ?? 0) + 1);
  facts[current].regular_season_ends_on = [...days].filter(([, n]) => n >= 14).map(([d]) => d).sort().at(-1) || fail('No final day in the April 2027 schedule.');
}

// ---- Games ----
const PERIODS = ['q1', 'q2', 'q3', 'q4', 'ot1', 'ot2', 'ot3'];
const periods = (g, side) => PERIODS.map(p => g[side + '_' + p]).filter(n => n !== null && n !== undefined);
const stage = g => g.postseason ? 'playoffs' : g.date > facts[g.season].regular_season_ends_on ? 'play_in' : 'regular';
const rows = games.filter(g => !cupFinals.has(g.id)).sort((a, b) => a.datetime < b.datetime ? -1 : a.datetime > b.datetime ? 1 : a.id - b.id).map(g => {
  const done = final(g), row = {bdl_id: g.id, date: g.date, starts_at_utc: g.datetime, season: facts[g.season].season, stage: stage(g),
    status: done ? 'final' : 'scheduled', home_team: g.home_team.id, away_team: g.visitor_team.id,
    home_score: done ? g.home_team_score : null, away_score: done ? g.visitor_team_score : null,
    home_periods: done ? periods(g, 'home') : [], away_periods: done ? periods(g, 'visitor') : [], in_window: g.date >= WINDOW[0] && g.date <= WINDOW[1]};
  if (done) {
    const sum = list => list.reduce((s, n) => s + n, 0);
    if (sum(row.home_periods) !== row.home_score || sum(row.away_periods) !== row.away_score || row.home_periods.length !== row.away_periods.length
      || row.home_periods.length < 4 || row.home_score === row.away_score) fail('Game ' + g.id + ' on ' + g.date + ': period scores do not add up to the final.');
  }
  return row;
});

fs.mkdirSync(out, {recursive: true});
const write = (f, v) => fs.writeFileSync(path.join(out, f), JSON.stringify(v, null, 1) + '\n');
write('teams.json', {...SOURCE, teams});
write('seasons.json', {...SOURCE, note: 'regular_season_ends_on is the season\'s last day with 14 or more games (all teams play); for 2026-27 it is read from the April 2027 schedule.',
  seasons: Object.values(facts), left_out: {nba_cup_championships: cupFinals.size}});
write('games.json', {...SOURCE, window: WINDOW, games: rows});
const by = k => rows.reduce((m, r) => (m[r[k]] = (m[r[k]] ?? 0) + 1, m), {});
console.log(teams.length + ' teams, ' + rows.length + ' games (' + JSON.stringify(by('stage')) + ', ' + rows.filter(r => !r.in_window).length
  + ' outside the window), ' + cupFinals.size + ' NBA Cup championships left out; seasons: ' + JSON.stringify(Object.values(facts)));
