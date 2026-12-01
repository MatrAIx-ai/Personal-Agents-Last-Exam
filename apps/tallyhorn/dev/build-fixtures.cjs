'use strict';
// Maintainer script (not run by tests or the verifier). Writes the smoke fixtures (fixtures/minimal.json, binding.json,
// clock.json), the second account's separate-run task data (examples/task-data/seed.json, binding.json, dataset.json),
// examples/scenario.json, examples/events.json and the record counts in contribution/dataset.json.
// Every team, player, game, schedule and score is a literal below. Box-score lines are worked out from each player's
// listed per-game profile and the game's listed final score by the fixed arithmetic in line() and box(); nothing is
// drawn at random. All places, people, channels and services are invented.
// Times are wall-clock times with their UTC offset: Ines's America/Los_Angeles (PST, -08:00, from 1 November 2026)
// and the league's America/Chicago.
// Usage, from the package directory: node dev/build-fixtures.cjs
const fs = require('node:fs'), path = require('node:path');
const {zonedInstant, zonedTime} = require('../src/domain-utils.cjs');
const {records} = require('../src/model.cjs');
const {weekOf, lineupAt, lineupId} = require('../src/catalog.cjs');
const out = path.resolve(__dirname, '..');
const LA = 'America/Los_Angeles', CT = 'America/Chicago';
const pt = (date, hhmm) => zonedTime(zonedInstant(date, hhmm, LA), LA);
const ct = (date, hhmm) => zonedTime(zonedInstant(date, hhmm, CT), CT);
const CLOCK = pt('2026-11-30', '12:00');

// ---- People and accounts ----
const people = [
  {person_id: 'person-ines', name: 'Ines Albarran'},
  {person_id: 'person-bram', name: 'Bram Oduya'},
  {person_id: 'person-noa', name: 'Noa Petrakis'},
];
const binding = owner => ({people, accounts: [{app_id: 'tallyhorn', account_id: 'tallyhorn-' + owner, owner_person_id: 'person-' + owner}], objects: {}});

// ---- League catalog ----
const league = {league_id: 'lg-corvane', name: 'Corvane League', time_zone: CT, current_season_id: 'cl-2026-27'};
const seasons = [
  {season_id: 'cl-2024-25', name: '2024-25', starts_on: '2024-10-22', ends_on: '2025-04-13'},
  {season_id: 'cl-2025-26', name: '2025-26', starts_on: '2025-10-21', ends_on: '2026-04-12'},
  {season_id: 'cl-2026-27', name: '2026-27', starts_on: '2026-10-20', ends_on: '2027-04-11'},
];
// The twelve teams: [slug, location, nickname, abbreviation, venue, regional channel].
const TEAMS = [
  ['herons', 'Port Alder', 'Herons', 'PAH', 'Alder Point Arena', 'Alder Sports Network', 'asn'],
  ['lanterns', 'Calder Bay', 'Lanterns', 'CBL', 'Harbor Light Center', 'Bayline Sports', 'bayline'],
  ['kestrels', 'Westmere', 'Kestrels', 'WMK', 'Kestrel Fieldhouse', 'Westmere Sports 7', 'westmere-7'],
  ['sawbills', 'Rushford', 'Sawbills', 'RSB', 'Millrace Arena', 'Rushford Sports Channel', 'rushford-sc'],
  ['grebes', 'Halden', 'Grebes', 'HAL', 'Reedbank Pavilion', 'Halden Network', 'halden-net'],
  ['wrens', 'Dunmore', 'Wrens', 'DUN', 'Wrenfield Center', 'Dunmore 24', 'dunmore-24'],
  ['plovers', 'Brightwell', 'Plovers', 'BRP', 'Tidemark Arena', 'Brightwell Sports Net', 'brightwell-sn'],
  ['martens', 'Tamsford', 'Martens', 'TAM', 'Foundry Hall', 'Tamsford TV Sports', 'tamsford-tv'],
  ['shrikes', 'Greymoor', 'Shrikes', 'GRS', 'Moorgate Coliseum', 'Moorland Sports', 'moorland'],
  ['bitterns', 'Larch Valley', 'Bitterns', 'LVB', 'Larchwood Center', 'Valley Sports Live', 'valley-live'],
  ['ibex', 'Corriden', 'Ibex', 'COR', 'Ridgeway Arena', 'Corriden Sports Network', 'corriden-sn'],
  ['cranes', 'Sallow Creek', 'Cranes', 'SCC', 'Creekside Fieldhouse', 'Creekside Sports', 'creekside'],
];
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const regions = [
  ...TEAMS.map(([, location]) => ({region_id: 'rg-' + slug(location), name: location, kind: 'domestic'})),
  {region_id: 'rg-north-range', name: 'North Range', kind: 'domestic'},
  {region_id: 'rg-international', name: 'Outside the league\'s home countries', kind: 'international'},
];
const DOMESTIC = regions.filter(r => r.kind === 'domestic').map(r => r.region_id);
const venues = TEAMS.map(([s, location, , , venue]) => ({venue_id: 'v-' + s, name: venue, city: location}));
const teams = TEAMS.map(([s, location, nickname, abbreviation]) => ({team_id: 'tm-' + s, name: location + ' ' + nickname, location, nickname, abbreviation,
  home_region_id: 'rg-' + slug(location), venue_id: 'v-' + s}));
// The Grebes' channel also reaches North Range, the domestic region with no team.
const channels = [
  ...TEAMS.map(([s, location, , , , channel, ch]) => ({channel_id: 'ch-' + ch, name: channel, kind: 'regional', team_id: 'tm-' + s,
    region_ids: s === 'grebes' ? ['rg-halden', 'rg-north-range'] : ['rg-' + slug(location)]})),
  {channel_id: 'ch-arcline', name: 'Arcline Sports', kind: 'national', team_id: null, region_ids: null},
  {channel_id: 'ch-corvane-pass', name: 'Corvane Pass', kind: 'league_pass', team_id: null, region_ids: null},
];
const regionalIn = (ch, regionIds) => ({channel_id: 'ch-' + ch, region_ids: regionIds});
const ownRegion = ch => channels.find(x => x.channel_id === 'ch-' + ch).region_ids;
const services = [
  {service_id: 'sv-cordline', name: 'Cordline TV', description: 'Live TV bundle streamed over the internet: Arcline Sports everywhere in the league\'s home countries and most teams\' regional channels in their own regions. It does not carry Alder Sports Network.',
    carriage: [regionalIn('arcline', DOMESTIC), ...TEAMS.filter(([s]) => s !== 'herons').map(([, , , , , , ch]) => regionalIn(ch, ownRegion(ch)))]},
  {service_id: 'sv-corvane-pass', name: 'Corvane Pass', description: 'The league\'s out-of-market package: every game on Corvane Pass, except where a game is blacked out.',
    carriage: [regionalIn('corvane-pass', regions.map(r => r.region_id))]},
  {service_id: 'sv-asn-direct', name: 'Alder Sports Network Direct', description: 'Alder Sports Network streamed on its own, for viewers in the Port Alder region.',
    carriage: [regionalIn('asn', ['rg-port-alder'])]},
  {service_id: 'sv-broadleaf', name: 'Broadleaf Cable', description: 'Cable television in the western regions, with Arcline Sports and the local regional channels.',
    carriage: [regionalIn('arcline', DOMESTIC), regionalIn('asn', ['rg-port-alder']), regionalIn('bayline', ['rg-calder-bay']), regionalIn('westmere-7', ['rg-westmere'])]},
  {service_id: 'sv-arcline-plus', name: 'Arcline Plus', description: 'Arcline Sports streamed on its own.', carriage: [regionalIn('arcline', DOMESTIC)]},
  {service_id: 'sv-northwire', name: 'Northwire TV', description: 'Satellite television in the northern regions, with Arcline Sports and three regional channels.',
    carriage: [regionalIn('arcline', DOMESTIC), regionalIn('halden-net', ['rg-halden', 'rg-north-range']), regionalIn('rushford-sc', ['rg-rushford']),
      regionalIn('dunmore-24', ['rg-dunmore'])]},
];

// ---- Players: [id, name, team, positions, jersey, per-game profile {pts, reb, ast, stl, blk, tov, three share, min}] ----
const P = (player_id, name, team, positions, jersey_number, pts, reb, ast, stl, blk, tov, three, min) =>
  ({player: {player_id, name, team_id: 'tm-' + team, positions, jersey_number}, profile: {pts, reb, ast, stl, blk, tov, three, min}});
const ROSTER = [
  P('pl-dario-venn', 'Dario Venn', 'herons', ['G'], 3, 21, 4, 7, 1.4, 0.3, 2.8, 0.35, 34),
  P('pl-niall-sorensen', 'Niall Sorensen', 'herons', ['F'], 21, 17, 7, 2, 1.0, 0.6, 1.9, 0.25, 32),
  P('pl-0107', 'Bertrand Okwu', 'herons', ['C'], 44, 12, 10, 1, 0.5, 1.8, 1.6, 0, 28),
  P('pl-0102', 'Rowan Pike', 'herons', ['G'], 11, 9, 3, 3, 0.8, 0.2, 1.2, 0.4, 22),
  P('pl-0105', 'Ilan Mercer', 'herons', ['F'], 8, 8, 5, 1, 0.6, 0.4, 0.9, 0.3, 20),
  P('pl-amari-lindqvist', 'Amari Lindqvist', 'lanterns', ['F'], 7, 25, 8, 4, 1.2, 0.8, 2.5, 0.3, 35),
  P('pl-silas-renner', 'Silas Renner', 'lanterns', ['F', 'C'], 33, 15, 9, 2, 0.7, 1.4, 1.8, 0.1, 30),
  P('pl-luca-ferrante', 'Luca Ferrante', 'lanterns', ['G'], 5, 16, 3, 6, 1.3, 0.2, 2.4, 0.38, 31),
  P('pl-0121', 'Desmond Hale', 'lanterns', ['G'], 2, 8, 2, 3, 0.7, 0.1, 1.1, 0.4, 20),
  P('pl-0124', 'Oskar Brennan', 'lanterns', ['C'], 40, 7, 7, 1, 0.4, 1.2, 1.0, 0, 19),
  P('pl-marek-sallis', 'Marek Sallis', 'kestrels', ['F'], 15, 18, 6, 3, 1.1, 0.5, 2.0, 0.3, 33),
  P('pl-rafe-castellan', 'Rafe Castellan', 'kestrels', ['G', 'F'], 9, 14, 5, 4, 1.2, 0.4, 1.7, 0.33, 29),
  P('pl-bastian-holt', 'Bastian Holt', 'kestrels', ['C'], 50, 13, 11, 2, 0.6, 1.9, 1.5, 0, 29),
  P('pl-0131', 'Tavish Monroe', 'kestrels', ['G'], 1, 11, 3, 5, 0.9, 0.2, 1.6, 0.4, 26),
  P('pl-0135', 'Femi Lowell', 'kestrels', ['F'], 24, 7, 4, 1, 0.5, 0.4, 0.8, 0.25, 18),
  P('pl-ezra-kallio', 'Ezra Kallio', 'sawbills', ['F'], 12, 16, 7, 2, 0.9, 0.5, 1.6, 0.3, 31),
  P('pl-0233', 'Corin Vale', 'sawbills', ['G'], 4, 12, 3, 5, 1.0, 0.2, 2.0, 0.38, 28),
  P('pl-0144', 'Hugo Starling', 'sawbills', ['F'], 23, 13, 6, 2, 0.8, 0.7, 1.4, 0.2, 28),
  P('pl-0141', 'Jory Pell', 'sawbills', ['G'], 10, 9, 2, 4, 0.9, 0.1, 1.3, 0.42, 22),
  P('pl-0147', 'Matthias Rook', 'sawbills', ['C'], 41, 10, 9, 1, 0.4, 1.5, 1.2, 0, 24),
  P('pl-tobias-oyelaran', 'Tobias Oyelaran', 'grebes', ['F'], 6, 19, 7, 3, 1.1, 0.7, 2.1, 0.28, 33),
  P('pl-anton-reyes', 'Anton Reyes', 'grebes', ['G'], 0, 12, 3, 5, 1.0, 0.2, 1.8, 0.36, 27),
  P('pl-milo-strand', 'Milo Strand', 'grebes', ['F'], 20, 14, 6, 2, 0.7, 0.6, 1.3, 0.22, 29),
  P('pl-0418', 'Kian Ashdown', 'grebes', ['G'], 13, 13, 4, 4, 1.1, 0.3, 1.5, 0.4, 27),
  P('pl-0152', 'Lars Pemberton', 'grebes', ['C'], 35, 11, 9, 1, 0.5, 1.6, 1.4, 0, 25),
  P('pl-odell-fairweather', 'Odell Fairweather', 'wrens', ['G'], 1, 20, 4, 6, 1.5, 0.3, 2.6, 0.37, 34),
  P('pl-hollis-brandvold', 'Hollis Brandvold', 'wrens', ['F'], 32, 13, 6, 2, 0.8, 0.5, 1.4, 0.3, 27),
  P('pl-idris-calloway', 'Idris Calloway', 'wrens', ['F'], 17, 16, 7, 3, 1.0, 0.6, 1.7, 0.27, 31),
  P('pl-0256', 'Emre Saltonstall', 'wrens', ['G'], 22, 10, 3, 4, 0.9, 0.2, 1.4, 0.41, 24),
  P('pl-0161', 'Quentin Abara', 'wrens', ['C'], 45, 9, 9, 1, 0.4, 1.4, 1.1, 0, 23),
  P('pl-gunnar-ilves', 'Gunnar Ilves', 'plovers', ['C'], 55, 16, 12, 2, 0.6, 2.0, 1.9, 0, 32),
  P('pl-casimir-lund', 'Casimir Lund', 'plovers', ['C', 'F'], 31, 11, 8, 2, 0.6, 1.1, 1.2, 0.15, 25),
  P('pl-0319', 'Nico Barlow', 'plovers', ['G'], 3, 14, 3, 6, 1.2, 0.2, 2.1, 0.38, 30),
  P('pl-0171', 'Reuben Sato', 'plovers', ['G'], 7, 10, 2, 4, 0.8, 0.1, 1.3, 0.42, 23),
  P('pl-0174', 'Ansel Moreau', 'plovers', ['F'], 19, 8, 5, 1, 0.6, 0.4, 0.9, 0.3, 19),
  // Reserves: three per team that plays in the fixture, unrostered in fantasy.
  P('pl-0109', 'Joaquin Steer', 'herons', ['G'], 14, 6, 2, 2, 0.5, 0.1, 0.8, 0.4, 15),
  P('pl-0110', 'Pascal Imhoff', 'herons', ['F'], 25, 5, 4, 1, 0.4, 0.3, 0.6, 0.25, 14),
  P('pl-0112', 'Darnell Kwan', 'herons', ['C'], 52, 4, 5, 0, 0.2, 0.8, 0.5, 0, 12),
  P('pl-0126', 'Ewan Talbot', 'lanterns', ['G'], 4, 6, 2, 2, 0.6, 0.1, 0.9, 0.42, 15),
  P('pl-0127', 'Soren Achterberg', 'lanterns', ['F'], 18, 5, 3, 1, 0.4, 0.3, 0.6, 0.3, 14),
  P('pl-0129', 'Abel Nwosu', 'lanterns', ['C'], 42, 4, 4, 0, 0.2, 0.9, 0.5, 0, 12),
  P('pl-0136', 'Rhys Penhallow', 'kestrels', ['G'], 6, 6, 2, 2, 0.5, 0.1, 0.8, 0.4, 15),
  P('pl-0137', 'Viktor Dahl', 'kestrels', ['F'], 27, 5, 3, 1, 0.4, 0.3, 0.6, 0.25, 14),
  P('pl-0139', 'Malik Ferreira', 'kestrels', ['C'], 43, 4, 5, 0, 0.2, 0.8, 0.5, 0, 12),
  P('pl-0149', 'Callum Ostrander', 'sawbills', ['G'], 2, 6, 2, 2, 0.6, 0.1, 0.9, 0.4, 16),
  P('pl-0150', 'Bodhi Rasmussen', 'sawbills', ['F'], 30, 5, 3, 1, 0.4, 0.3, 0.6, 0.28, 14),
  P('pl-0151', 'Isaak Mwangi', 'sawbills', ['C'], 54, 4, 4, 0, 0.2, 0.9, 0.5, 0, 12),
  P('pl-0153', 'Orrin Hadley', 'grebes', ['G'], 11, 6, 2, 2, 0.5, 0.1, 0.8, 0.4, 15),
  P('pl-0155', 'Felix Amundsen', 'grebes', ['F'], 28, 5, 3, 1, 0.4, 0.3, 0.6, 0.25, 14),
  P('pl-0157', 'Yannick Obi', 'grebes', ['C'], 50, 4, 5, 0, 0.2, 0.8, 0.5, 0, 12),
  P('pl-0163', 'Gideon Prall', 'wrens', ['G'], 5, 6, 2, 2, 0.5, 0.1, 0.8, 0.4, 16),
  P('pl-0165', 'Arlo Kessler', 'wrens', ['F'], 24, 5, 3, 1, 0.4, 0.3, 0.6, 0.25, 15),
  P('pl-0167', 'Tomasz Wierzba', 'wrens', ['C'], 40, 4, 4, 0, 0.2, 0.9, 0.5, 0, 13),
  P('pl-0176', 'Ellis Wynter', 'plovers', ['G'], 12, 6, 2, 2, 0.6, 0.1, 0.9, 0.42, 15),
  P('pl-0177', 'Kai Ruskin', 'plovers', ['F'], 21, 5, 3, 1, 0.4, 0.3, 0.6, 0.3, 14),
  P('pl-0179', 'Ivo Marchetti', 'plovers', ['C'], 33, 4, 5, 0, 0.2, 0.8, 0.5, 0, 12),
];
const players = ROSTER.map(r => r.player);
const profile = new Map(ROSTER.map(r => [r.player.player_id, r.profile]));

// ---- Injury updates (the account's own history; the scenario's Monday update arrives as examples/scenario.json) ----
const injury_updates = [
  {injury_update_id: 'inj-renner-1120', player_id: 'pl-silas-renner', at: pt('2026-11-20', '11:05'), status: 'questionable',
    note: 'Sore lower back after Wednesday\'s game. Will test it at shootaround.', expected_return: null, event_id: 'inj-renner-1120'},
  {injury_update_id: 'inj-renner-1121', player_id: 'pl-silas-renner', at: pt('2026-11-21', '13:40'), status: 'active', note: 'Cleared to play.',
    expected_return: null, event_id: 'inj-renner-1121'},
  {injury_update_id: 'inj-brandvold-1127', player_id: 'pl-hollis-brandvold', at: pt('2026-11-27', '10:20'), status: 'out',
    note: 'Right ankle sprain in practice. Re-evaluated next week.', expected_return: '2026-12-08', event_id: 'inj-brandvold-1127'},
];
const outAt = (playerId, when) => {
  const updates = injury_updates.filter(u => u.player_id === playerId && Date.parse(u.at) <= Date.parse(when));
  return updates.length > 0 && updates.at(-1).status === 'out';
};

// ---- Box scores ----
// One line from a player's per-game profile, the points he scored and the game's number (n). Shooting is worked
// out from the points: threes from his three-point share, a free throw when the rest is odd plus a share of free
// throws, the rest two-pointers; attempts follow fixed percentages. Counting stats vary with (n + player index).
function line(playerId, points, n, i) {
  const p = profile.get(playerId), wobble = k => ((n * 7 + i * 3 + k) % 5) - 2, frac = k => ((n * 5 + i * 3 + k) % 10) / 10;
  const three = Math.floor(points * p.three / 3), rest = points - 3 * three;
  const ftExtra = 2 * Math.floor(rest * 0.18 / 2), ft = (rest % 2) + Math.min(ftExtra, rest - (rest % 2));
  const two = (rest - ft) / 2, fg = two + three;
  return {player_id: playerId, minutes: Math.max(8, p.min + wobble(1)), points, rebounds: Math.max(0, p.reb + wobble(2)), assists: Math.max(0, p.ast + wobble(3)),
    steals: Math.floor(p.stl + frac(4)), blocks: Math.floor(p.blk + frac(6)), turnovers: Math.floor(p.tov + frac(8)),
    fg_made: fg, fg_attempted: fg + Math.ceil(fg * 0.12) + Math.floor(two * 0.9), three_made: three, three_attempted: three + Math.ceil(three * 1.6),
    ft_made: ft, ft_attempted: ft + Math.floor(ft / 4)};
}
// A side's lines adding up to its listed score: profile points scaled to the score, the remainder on the top scorer.
function side(teamId, score, n, when) {
  const ids = players.filter(p => p.team_id === teamId && !outAt(p.player_id, when)).map(p => p.player_id);
  const base = ids.map((id, i) => Math.max(2, profile.get(id).pts + (((n * 3 + i * 5) % 7) - 3)));
  const total = base.reduce((s, x) => s + x, 0);
  const pts = base.map(x => Math.floor(x * score / total));
  const top = pts.indexOf(Math.max(...pts));
  pts[top] += score - pts.reduce((s, x) => s + x, 0);
  return ids.map((id, i) => line(id, pts[i], n, i));
}
const box = (game, score, n) => ({home: side(game.home_team_id, score.home, n, game.scheduled.starts_at),
  away: side(game.away_team_id, score.away, n, game.scheduled.starts_at)});

// ---- Games ----
const regionalFeed = (team, feed) => ({channel_id: channels.find(ch => ch.kind === 'regional' && ch.team_id === 'tm-' + team).channel_id, feed, exclusive: false});
const ARCLINE = {channel_id: 'ch-arcline', feed: 'national', exclusive: false};
const ARCLINE_EXCLUSIVE = {channel_id: 'ch-arcline', feed: 'national', exclusive: true};
// [date, local time PT, away, home, feeds (default both regional feeds), season]
function game(date, time, away, home, feeds, season = 'cl-2026-27') {
  const a = TEAMS.find(x => x[0] === away)[3].toLowerCase(), h = TEAMS.find(x => x[0] === home)[3].toLowerCase();
  return {game_id: 'g-' + date.replace(/-/g, '') + '-' + a + '-' + h, season_id: season, home_team_id: 'tm-' + home, away_team_id: 'tm-' + away,
    scheduled: {starts_at: pt(date, time), venue_id: 'v-' + home, feeds: feeds || [regionalFeed(home, 'home'), regionalFeed(away, 'away')]}, updates: []};
}
const blank = {score: null, period: null, clock: null, box_score: null, starts_at: null, venue_id: null, feeds: null, reason: null};
const minutesAfter = (time, minutes) => new Date(Date.parse(time) + minutes * 60000);
const later = (g, minutes) => zonedTime(minutesAfter(g.scheduled.starts_at, minutes).getTime(), LA);
// A played game: a start a few minutes after tip-off time, then a final about two and a quarter hours later.
function played(g, score, n, {startDelay = 6, length = 134, periods = 4} = {}) {
  g.updates.push({...blank, at: later(g, startDelay), event_id: null, kind: 'start'});
  g.updates.push({...blank, at: later(g, startDelay + length), event_id: null, kind: 'final', score, period: periods,
    box_score: g.season_id === league.current_season_id ? box(g, score, n) : null});
  return g;
}
const prior = [
  played(game('2026-11-16', '19:00', 'lanterns', 'herons'), {home: 98, away: 94}, 1),
  played(game('2026-11-18', '18:00', 'sawbills', 'grebes'), {home: 96, away: 91}, 2, {length: 128}),
  played(game('2026-11-19', '16:30', 'kestrels', 'wrens', [regionalFeed('wrens', 'home'), regionalFeed('kestrels', 'away'), ARCLINE]), {home: 97, away: 102}, 3, {startDelay: 9}),
  played(game('2026-11-20', '19:00', 'plovers', 'herons'), {home: 101, away: 89}, 4, {length: 131}),
  played(game('2026-11-21', '17:00', 'lanterns', 'sawbills'), {home: 99, away: 90}, 5, {startDelay: 7}),
  played(game('2026-11-23', '18:00', 'grebes', 'kestrels'), {home: 93, away: 95}, 6, {length: 149, periods: 5}),
  played(game('2026-11-24', '16:00', 'herons', 'wrens'), {home: 92, away: 88}, 7, {startDelay: 5}),
  played(game('2026-11-25', '19:30', 'plovers', 'lanterns'), {home: 96, away: 104}, 8, {length: 137}),
  played(game('2026-11-27', '18:30', 'sawbills', 'kestrels'), {home: 90, away: 97}, 9),
  played(game('2026-11-28', '17:00', 'herons', 'plovers', [regionalFeed('plovers', 'home'), regionalFeed('herons', 'away'), ARCLINE]), {home: 93, away: 100}, 10, {length: 129}),
  played(game('2026-11-29', '15:00', 'wrens', 'grebes'), {home: 92, away: 99}, 11, {startDelay: 8}),
];
const lastSeason = played(game('2026-04-10', '19:00', 'lanterns', 'herons', null, 'cl-2025-26'), {home: 108, away: 101}, 0);
// Week 7 (Monday 30 November to Sunday 6 December 2026) and the start of week 8, as scheduled at the fixture clock.
const week = {
  sawbillsAtWrens: game('2026-11-30', '16:00', 'sawbills', 'wrens'),
  ploversAtGrebes: game('2026-11-30', '19:30', 'plovers', 'grebes'),
  kestrelsAtPlovers: game('2026-12-01', '17:00', 'kestrels', 'plovers'),
  heronsAtLanterns: game('2026-12-01', '19:00', 'herons', 'lanterns'),
  wrensAtGrebes: game('2026-12-02', '18:00', 'wrens', 'grebes'),
  sawbillsAtHerons: game('2026-12-02', '19:00', 'sawbills', 'herons', [regionalFeed('herons', 'home')]),
  ploversAtKestrels: game('2026-12-03', '17:30', 'plovers', 'kestrels'),
  lanternsAtGrebes: game('2026-12-03', '18:00', 'lanterns', 'grebes', [regionalFeed('grebes', 'home'), regionalFeed('lanterns', 'away'), ARCLINE]),
  wrensAtLanterns: game('2026-12-04', '19:00', 'wrens', 'lanterns'),
  heronsAtKestrels: game('2026-12-05', '17:30', 'herons', 'kestrels', [ARCLINE_EXCLUSIVE, regionalFeed('kestrels', 'home'), regionalFeed('herons', 'away')]),
  wrensAtSawbills: game('2026-12-06', '15:00', 'wrens', 'sawbills'),
  lanternsAtHerons: game('2026-12-07', '19:00', 'lanterns', 'herons'),
  sawbillsAtPlovers: game('2026-12-09', '18:00', 'sawbills', 'plovers'),
};
const games = [lastSeason, ...prior, ...Object.values(week)];

// ---- The week's events: the injury update behind example request 1, Monday's and Tuesday's games, the postponement
// and reschedule of the Sawbills game, the 2 December waiver run and Bram's offer. Bram's acceptance follows the
// Agent's own offer and is in the walkthrough. ----
const ev = (event_id, at, operation, payload) => ({event_id, at, operation, payload});
const scenario = ev('inj-oyelaran-1130', '2026-11-30T15:10:00-08:00', 'tallyhorn.player.injury_update',
  {player_id: 'pl-tobias-oyelaran', status: 'questionable', note: 'Left knee soreness. Game-time decision.'});
function finalOf(g, score, n, periods = 4) {
  const lines = box(g, score, n);
  return {game_id: g.game_id, score, periods, box_score: lines};
}
const events = [
  scenario,
  ev('start-' + week.sawbillsAtWrens.game_id, pt('2026-11-30', '16:00'), 'tallyhorn.game.start', {game_id: week.sawbillsAtWrens.game_id}),
  ev('final-' + week.sawbillsAtWrens.game_id, pt('2026-11-30', '18:17'), 'tallyhorn.game.final', finalOf(week.sawbillsAtWrens, {home: 90, away: 94}, 12)),
  ev('start-' + week.ploversAtGrebes.game_id, pt('2026-11-30', '19:36'), 'tallyhorn.game.start', {game_id: week.ploversAtGrebes.game_id}),
  ev('final-' + week.ploversAtGrebes.game_id, pt('2026-11-30', '21:49'), 'tallyhorn.game.final', finalOf(week.ploversAtGrebes, {home: 104, away: 98}, 13)),
  ev('postpone-' + week.sawbillsAtHerons.game_id, pt('2026-12-01', '14:15'), 'tallyhorn.game.postpone',
    {game_id: week.sawbillsAtHerons.game_id, reason: 'A water main break flooded the Alder Point Arena floor.'}),
  ev('start-' + week.kestrelsAtPlovers.game_id, pt('2026-12-01', '17:04'), 'tallyhorn.game.start', {game_id: week.kestrelsAtPlovers.game_id}),
  ev('reschedule-' + week.sawbillsAtHerons.game_id, pt('2026-12-01', '18:40'), 'tallyhorn.game.schedule_update',
    {game_id: week.sawbillsAtHerons.game_id, starts_at: '2026-12-03T19:00:00-08:00', reason: 'Moved to Thursday after the arena repair.'}),
  ev('start-' + week.heronsAtLanterns.game_id, pt('2026-12-01', '19:07'), 'tallyhorn.game.start', {game_id: week.heronsAtLanterns.game_id}),
  ev('final-' + week.kestrelsAtPlovers.game_id, pt('2026-12-01', '19:16'), 'tallyhorn.game.final', finalOf(week.kestrelsAtPlovers, {home: 101, away: 96}, 14)),
  ev('score-' + week.heronsAtLanterns.game_id + '-q2', pt('2026-12-01', '19:52'), 'tallyhorn.game.score',
    {game_id: week.heronsAtLanterns.game_id, score: {home: 51, away: 49}, period: 2, clock: '5:48'}),
  ev('score-' + week.heronsAtLanterns.game_id + '-q4', pt('2026-12-01', '21:03'), 'tallyhorn.game.score',
    {game_id: week.heronsAtLanterns.game_id, score: {home: 95, away: 91}, period: 4, clock: '2:37'}),
  ev('final-' + week.heronsAtLanterns.game_id, pt('2026-12-01', '21:18'), 'tallyhorn.game.final', finalOf(week.heronsAtLanterns, {home: 103, away: 97}, 15)),
  ev('mossgate-waivers-2026-12-02', '2026-12-02T03:00:00-06:00', 'tallyhorn.fantasy.waivers.process', {fantasy_league_id: 'fl-mossgate',
    run_at: '2026-12-02T03:00:00-06:00', other_claims: [{team_id: 'ft-glass-cleaners', rank: 1, add_player_id: 'pl-0418', drop_player_id: 'pl-0233'}]}),
  ev('offer-to-bram-1202', pt('2026-12-02', '09:00'), 'tallyhorn.fantasy.trade_offer', {offer_id: 'to-bram-1202', proposer_team_id: 'ft-glass-cleaners',
    recipient_team_id: 'ft-alder-street', proposer_player_ids: ['pl-amari-lindqvist'], recipient_player_ids: ['pl-ezra-kallio', 'pl-dario-venn'],
    expires_at: pt('2026-12-04', '09:00'), note: 'Need a guard and a wing for the stretch run. Amari for both?'}),
  ev('start-' + week.lanternsAtGrebes.game_id, pt('2026-12-03', '18:05'), 'tallyhorn.game.start', {game_id: week.lanternsAtGrebes.game_id}),
  ev('score-' + week.lanternsAtGrebes.game_id + '-q3', pt('2026-12-03', '19:28'), 'tallyhorn.game.score',
    {game_id: week.lanternsAtGrebes.game_id, score: {home: 72, away: 70}, period: 3, clock: '0:00'}),
  ev('score-' + week.lanternsAtGrebes.game_id + '-q4', pt('2026-12-03', '20:14'), 'tallyhorn.game.score',
    {game_id: week.lanternsAtGrebes.game_id, score: {home: 96, away: 97}, period: 4, clock: '1:12'}),
  ev('final-' + week.lanternsAtGrebes.game_id, pt('2026-12-03', '20:21'), 'tallyhorn.game.final', finalOf(week.lanternsAtGrebes, {home: 99, away: 97}, 16)),
];

// ---- Ines's account ----
const herons = g => g.home_team_id === 'tm-herons' || g.away_team_id === 'tm-herons';
const SPOILER_SINCE = pt('2026-10-01', '09:00');
const seen = prior.filter(herons).map(g => ({game_id: g.game_id, at: later(g, 6 + 134 + 41), request_id: null}));
const account = {time_zone: LA, region_id: 'rg-port-alder', service_ids: ['sv-cordline', 'sv-corvane-pass'], favorite_team_ids: ['tm-herons'],
  favorite_player_ids: ['pl-dario-venn'], spoiler_switches: [{team_id: 'tm-herons', enabled: true, at: SPOILER_SINCE, request_id: null}]};
const alert_rules = [{alert_id: 'ar-herons-final', kind: 'game_final', team_id: 'tm-herons', margin: null, created_at: pt('2026-10-02', '08:30'), deleted_at: null}];
const NOTICE_BLANK = {event_id: null, game_id: null, team_id: null, rule_id: null, player_id: null, injury_update_id: null, offer_id: null, claim_id: null,
  score: null, period: null, clock: null, change: null, outcome: null, reason: null};
const notices = [
  ...prior.filter(herons).map(g => {
    const final = g.updates.find(u => u.kind === 'final');
    return {...NOTICE_BLANK, notice_id: 'nt-final-' + g.game_id.slice(2), created_at: final.at, kind: 'game_final', game_id: g.game_id, team_id: 'tm-herons',
      rule_id: 'ar-herons-final', score: final.score};
  }),
  {...NOTICE_BLANK, notice_id: 'nt-inj-brandvold-1127', created_at: injury_updates[2].at, kind: 'injury', event_id: 'inj-brandvold-1127',
    player_id: 'pl-hollis-brandvold', injury_update_id: 'inj-brandvold-1127'},
].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));

// ---- The Mossgate fantasy league ----
const FT = [
  ['alder-street', 'Alder Street Hoopers', 'Ines Albarran', 'person-ines'],
  ['glass-cleaners', 'Glass Cleaners', 'Bram Oduya', 'person-bram'],
  ['mudlarks', 'Mossgate Mudlarks', 'Petra Halloran', null],
  ['fen-road', 'Fen Road Fadeaways', 'Davi Okuma', null],
  ['backboard', 'Backboard Bandits', 'Ruth Abernethy', null],
  ['third-quarter', 'Third Quarter Collapse', 'Mateo Viljoen', null],
  ['tidewater', 'Tidewater Triples', 'Saoirse Nakamura', null],
  ['zone-defense', 'Zone Defense Zealots', 'Kwame Lindahl', null],
];
const DRAFT = {
  'alder-street': ['pl-dario-venn', 'pl-odell-fairweather', 'pl-tobias-oyelaran', 'pl-marek-sallis', 'pl-gunnar-ilves', 'pl-silas-renner', 'pl-niall-sorensen',
    'pl-ezra-kallio', 'pl-rafe-castellan', 'pl-hollis-brandvold', 'pl-anton-reyes', 'pl-casimir-lund'],
  'glass-cleaners': ['pl-luca-ferrante', 'pl-0319', 'pl-idris-calloway', 'pl-milo-strand', 'pl-bastian-holt', 'pl-0144', 'pl-0107', 'pl-amari-lindqvist',
    'pl-0233', 'pl-0256'],
  'mudlarks': ['pl-0102', 'pl-0121', 'pl-0418'],
  'fen-road': ['pl-0124', 'pl-0131'],
  'backboard': ['pl-0135', 'pl-0141'],
  'third-quarter': ['pl-0147', 'pl-0152'],
  'tidewater': ['pl-0161'],
  'zone-defense': ['pl-0171'],
};
const MOVE = {claim_id: null, offer_id: null, request_id: null, event_id: null};
const DRAFT_AT = ct('2026-10-14', '19:00'), WEEK1 = '2026-10-19';
const roster_moves = [
  ...Object.entries(DRAFT).flatMap(([team, list], ti) => list.map((player_id, i) => ({at: zonedTime(Date.parse(DRAFT_AT) + (ti * 12 + i) * 90000, CT),
    fantasy_team_id: 'ft-' + team, player_id, action: 'add', via: 'draft', ...MOVE}))),
  {at: ct('2026-11-20', '08:12'), fantasy_team_id: 'ft-backboard', player_id: 'pl-0141', action: 'drop', via: 'free_agent', ...MOVE},
  {at: '2026-11-25T03:00:00-06:00', fantasy_team_id: 'ft-tidewater', player_id: 'pl-0141', action: 'add', via: 'waivers', ...MOVE},
  {at: ct('2026-11-28', '11:42'), fantasy_team_id: 'ft-mudlarks', player_id: 'pl-0418', action: 'drop', via: 'free_agent', ...MOVE},
].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const slots = (G1, G2, F1, F2, C, UTIL1, UTIL2) => ({G1, G2, F1, F2, C, UTIL1, UTIL2});
const SAVE = {request_id: null, event_id: null};
// The six other managers set their week 1 lineups on the Sunday after the draft: each player in the first slot his
// position fits (G1, F1 or C), and nothing else, since their smoke rosters are short.
function firstLineup(list) {
  const out = slots(null, null, null, null, null, null, null);
  for (const id of list) {
    const pos = players.find(p => p.player_id === id).positions[0], slot = {G: 'G1', F: 'F1', C: 'C'}[pos];
    out[out[slot] === null ? slot : out.UTIL1 === null ? 'UTIL1' : 'UTIL2'] = id;
  }
  return out;
}
const lineup_saves = [
  ...FT.slice(2).map(([s], i) => ({lineup_id: 'lu-' + s + '-w01', at: ct('2026-10-18', '20:' + String(10 + i * 4)), slots: firstLineup(DRAFT[s]), ...SAVE})),
  {lineup_id: 'lu-alder-street-w05', at: pt('2026-11-15', '21:05'), slots: slots('pl-dario-venn', 'pl-odell-fairweather', 'pl-tobias-oyelaran', 'pl-marek-sallis',
    'pl-gunnar-ilves', 'pl-silas-renner', 'pl-niall-sorensen'), ...SAVE},
  {lineup_id: 'lu-glass-cleaners-w07', at: pt('2026-11-29', '18:22'), slots: slots('pl-luca-ferrante', 'pl-0319', 'pl-idris-calloway', 'pl-milo-strand',
    'pl-bastian-holt', 'pl-0144', 'pl-0107'), ...SAVE},
  {lineup_id: 'lu-alder-street-w07', at: pt('2026-11-29', '19:40'), slots: slots('pl-dario-venn', 'pl-odell-fairweather', 'pl-tobias-oyelaran', 'pl-marek-sallis',
    'pl-gunnar-ilves', 'pl-silas-renner', 'pl-niall-sorensen'), ...SAVE},
].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
// A player dropped mid-season leaves that week's lineup: the drop writes a save for the week with his slot empty.
for (const m of roster_moves.filter(x => x.action === 'drop')) {
  const f = {week1_starts_on: WEEK1, weeks: 25, time_zone: CT, lineup_saves}, week = weekOf(f, m.at), lineup = lineupAt(f, m.fantasy_team_id, week, Date.parse(m.at));
  const slots_ = Object.fromEntries(Object.entries(lineup.slots).map(([slot, id]) => [slot, id === m.player_id ? null : id]));
  lineup_saves.push({lineup_id: lineupId(m.fantasy_team_id, week), at: m.at, slots: slots_, ...SAVE});
}
lineup_saves.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const fantasy = {
  fantasy_league_id: 'fl-mossgate', name: 'Mossgate League', season_id: 'cl-2026-27', time_zone: CT, week1_starts_on: WEEK1, weeks: 25,
  points_table: {points: 1, rebounds: 1.2, assists: 1.5, steals: 3, blocks: 3, turnovers: -1, three_made: 0.5},
  account_team_id: 'ft-alder-street',
  teams: FT.map(([s, name, manager_name, person_id]) => ({fantasy_team_id: 'ft-' + s, name, manager_name, person_id})),
  initial_waiver_order: ['ft-tidewater', 'ft-zone-defense', 'ft-glass-cleaners', 'ft-third-quarter', 'ft-alder-street', 'ft-backboard', 'ft-fen-road', 'ft-mudlarks'],
  matchups: [
    [6, ['alder-street', 'mudlarks'], ['glass-cleaners', 'fen-road'], ['backboard', 'tidewater'], ['third-quarter', 'zone-defense']],
    [7, ['alder-street', 'glass-cleaners'], ['mudlarks', 'fen-road'], ['backboard', 'third-quarter'], ['tidewater', 'zone-defense']],
    [8, ['alder-street', 'fen-road'], ['glass-cleaners', 'mudlarks'], ['backboard', 'zone-defense'], ['third-quarter', 'tidewater']],
  ].flatMap(([w, ...pairs]) => pairs.map(pair => ({week: w, team_ids: pair.map(s => 'ft-' + s)}))),
  past_results: [
    {season_id: 'cl-2025-26', week: 22, fantasy_team_id: 'ft-alder-street', opponent_team_id: 'ft-glass-cleaners', points_for: 812.4, points_against: 787.9,
      decided_at: '2026-03-23T00:00:00-05:00'},
    {season_id: 'cl-2025-26', week: 22, fantasy_team_id: 'ft-glass-cleaners', opponent_team_id: 'ft-alder-street', points_for: 787.9, points_against: 812.4,
      decided_at: '2026-03-23T00:00:00-05:00'},
  ],
  roster_moves,
  lineup_saves,
  waiver_runs: [{run_at: '2026-11-25T03:00:00-06:00', processed_at: '2026-11-25T03:00:00-06:00', event_id: null,
    order_after: ['ft-zone-defense', 'ft-glass-cleaners', 'ft-third-quarter', 'ft-alder-street', 'ft-backboard', 'ft-fen-road', 'ft-mudlarks', 'ft-tidewater'],
    awards: [{fantasy_team_id: 'ft-tidewater', player_id: 'pl-0141', drop_player_id: null}]}],
  claims: [
    {claim_id: 'cl-alder-0141', season_id: 'cl-2026-27', add_player_id: 'pl-0141', drop_player_id: 'pl-casimir-lund', rank: 1, created_at: pt('2026-11-21', '10:31'),
      run_at: '2026-11-25T03:00:00-06:00', status: 'lost', decided_at: '2026-11-25T03:00:00-06:00', reason: 'player_taken', request_id: null},
    {claim_id: 'cl-alder-0418', season_id: 'cl-2026-27', add_player_id: 'pl-0418', drop_player_id: 'pl-casimir-lund', rank: 1, created_at: pt('2026-11-29', '20:14'),
      run_at: '2026-12-02T03:00:00-06:00', status: 'pending', decided_at: null, reason: null, request_id: null},
  ],
  offers: [],
};
// Ines's lost claim from the 25 November run is history with its notice.
notices.push({...NOTICE_BLANK, notice_id: 'nt-waiver-cl-alder-0141', created_at: '2026-11-25T03:00:00-06:00', kind: 'waiver_result', claim_id: 'cl-alder-0141',
  player_id: 'pl-0141', outcome: 'lost', reason: 'player_taken'});
notices.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));

const catalog = {league, seasons, regions, venues, teams, players, channels, services, games, injury_updates};
const ines = {account_id: 'tallyhorn-ines', owner_person_id: 'person-ines', ...catalog, account, seen, alert_rules, notices, fantasy, activity: []};
// The second account: an international fan of the Lanterns with Corvane Pass and no fantasy team, in a separate run.
const noa = {account_id: 'tallyhorn-noa', owner_person_id: 'person-noa', ...catalog,
  account: {time_zone: 'Europe/Lisbon', region_id: 'rg-international', service_ids: ['sv-corvane-pass'], favorite_team_ids: ['tm-lanterns'], favorite_player_ids: [],
    spoiler_switches: []},
  seen: [], alert_rules: [], notices: [], fantasy: null, activity: []};

// ---- Dataset declarations ----
function dataset(id, description, seed, transformations) {
  return {schema_version: 'pale.dataset.v1', dataset_id: id, version: '1.0.0', description, record_source_ids: ['authored'],
    sources: [{source_id: 'authored', kind: 'synthetic',
      description: 'Fully synthetic. Original fictional records authored for this package by @byshail. Every team, player, game, schedule and score is a literal in dev/build-fixtures.cjs, and box-score lines are worked out from listed per-player profiles and final scores by fixed arithmetic; nothing is drawn at random. All leagues, teams, players, venues, channels, services and fantasy managers are invented; no real league data, schedules or statistics were collected or adapted.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'manual', tool: 'dev/build-fixtures.cjs', tool_version: '1.0.0', seed: null, parameters: {}}}],
    transformations, expected_counts: {records: records(seed).length, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and reuse permissions.'}};
}
const write = (file, value) => fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2) + '\n');
write('fixtures/minimal.json', ines);
write('fixtures/binding.json', binding('ines'));
write('fixtures/clock.json', {initial_time: CLOCK});
write('examples/scenario.json', scenario);
write('examples/events.json', events);
write('examples/task-data/seed.json', noa);
write('examples/task-data/binding.json', binding('noa'));
write('contribution/dataset.json', dataset('tallyhorn-smoke', 'Fully synthetic, hand-authored smoke fixtures for Tallyhorn: the Corvane League\'s ' + teams.length + ' teams, regions, channels and services, ' + players.length + ' players of ' + new Set(players.map(p => p.team_id)).size + ' teams, their games from 16 November to 9 December 2026 and one 2025-26 game, and the account of Ines Albarran (Port Alder, Herons spoiler mode, the Alder Street Hoopers in the Mossgate fantasy league) at Monday 30 November 2026, 12:00 Pacific. Not a benchmark task. The evaluation dataset in data/evaluation/ is fully synthetic too; it is declared in data/evaluation/dataset.json and written by dev/build-dataset.cjs.',
  ines, []));
write('examples/task-data/dataset.json', dataset('tallyhorn-noa', 'The second account\'s task data for a separate run: Noa Petrakis, an international fan of the Lanterns who holds Corvane Pass and has no fantasy team, with the smoke fixtures\' league catalog and games.',
  noa, ['The league catalog, games and injury updates are those of fixtures/minimal.json; the account state is Noa\'s own and there is no fantasy league.']));
console.log('wrote', records(ines).length, 'records for Ines and', records(noa).length, 'for Noa;', games.length, 'games,', events.length, 'events');
