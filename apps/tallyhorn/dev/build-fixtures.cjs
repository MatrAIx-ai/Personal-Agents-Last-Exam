'use strict';
// Maintainer script (not run by tests or the verifier). Writes the smoke fixtures (fixtures/minimal.json, binding.json,
// clock.json), the second account's separate-run task data (examples/task-data/seed.json, binding.json, dataset.json),
// examples/scenario.json, examples/events.json and the record counts in contribution/dataset.json.
// The league is the real NBA (dev/real-league.cjs, from the snapshot in data/real/): its 30 teams, arenas, seasons,
// national partners, and the real games, tip-off times and scores the fixture uses. Synthetic, written for Tallyhorn: the 56
// players and their per-game profiles, the regional channels, the services and their carriage, which games a national
// partner carries, the injury updates, the accounts and the fantasy league. Box-score lines are worked out from each
// player's listed profile and the game's real final score by the fixed arithmetic in line() and box(); nothing is drawn
// at random. In examples/events.json the end-of-quarter and final scores are real; the one late-fourth-quarter score
// per live game is interpolated between the real end of the third quarter and the final, and the postponement of Utah
// at Portland is a scenario event (the real game was played as scheduled).
// Times are wall-clock times with their UTC offset: tip-offs in the home arena's zone, Ines's events in
// America/Los_Angeles (PST, -08:00, from 1 November 2026) and the fantasy league's America/Chicago.
// Usage, from the package directory: node dev/build-fixtures.cjs
const fs = require('node:fs'), path = require('node:path');
const {zonedInstant, zonedTime} = require('../src/domain-utils.cjs');
const {records} = require('../src/model.cjs');
const {weekOf, lineupAt, lineupId} = require('../src/catalog.cjs');
const R = require('./real-league.cjs');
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

// ---- League catalog: real teams, arenas, seasons and national partners; authored regional channels, league pass and
// services (dev/real-league.cjs) ----
const {league, seasons, regions, venues, teams, channels, services, league_dates} = R;

// ---- Players (authored): [id, name, team abbreviation, positions, jersey, per-game profile {pts, reb, ast, stl, blk, tov,
// three share, min}]. Five players and three reserves on each of ten real teams. ----
const P = (player_id, name, team, positions, jersey_number, pts, reb, ast, stl, blk, tov, three, min) =>
  ({player: {player_id, name, team_id: 'tm-' + team, positions, jersey_number}, profile: {pts, reb, ast, stl, blk, tov, three, min}});
const ROSTER = [
  P('pl-dario-venn', 'Dario Venn', 'por', ['G'], 3, 21, 4, 7, 1.4, 0.3, 2.8, 0.35, 34),
  P('pl-niall-sorensen', 'Niall Sorensen', 'por', ['F'], 21, 17, 7, 2, 1.0, 0.6, 1.9, 0.25, 32),
  P('pl-0107', 'Bertrand Okwu', 'por', ['C'], 44, 12, 10, 1, 0.5, 1.8, 1.6, 0, 28),
  P('pl-0102', 'Rowan Pike', 'por', ['G'], 11, 9, 3, 3, 0.8, 0.2, 1.2, 0.4, 22),
  P('pl-0105', 'Ilan Mercer', 'por', ['F'], 8, 8, 5, 1, 0.6, 0.4, 0.9, 0.3, 20),
  P('pl-amari-lindqvist', 'Amari Lindqvist', 'min', ['F'], 7, 25, 8, 4, 1.2, 0.8, 2.5, 0.3, 35),
  P('pl-silas-renner', 'Silas Renner', 'min', ['F', 'C'], 33, 15, 9, 2, 0.7, 1.4, 1.8, 0.1, 30),
  P('pl-luca-ferrante', 'Luca Ferrante', 'min', ['G'], 5, 16, 3, 6, 1.3, 0.2, 2.4, 0.38, 31),
  P('pl-0121', 'Desmond Hale', 'min', ['G'], 2, 8, 2, 3, 0.7, 0.1, 1.1, 0.4, 20),
  P('pl-0124', 'Oskar Brennan', 'min', ['C'], 40, 7, 7, 1, 0.4, 1.2, 1.0, 0, 19),
  P('pl-marek-sallis', 'Marek Sallis', 'mem', ['F'], 15, 18, 6, 3, 1.1, 0.5, 2.0, 0.3, 33),
  P('pl-rafe-castellan', 'Rafe Castellan', 'mem', ['G', 'F'], 9, 14, 5, 4, 1.2, 0.4, 1.7, 0.33, 29),
  P('pl-bastian-holt', 'Bastian Holt', 'mem', ['C'], 50, 13, 11, 2, 0.6, 1.9, 1.5, 0, 29),
  P('pl-0131', 'Tavish Monroe', 'mem', ['G'], 1, 11, 3, 5, 0.9, 0.2, 1.6, 0.4, 26),
  P('pl-0135', 'Femi Lowell', 'mem', ['F'], 24, 7, 4, 1, 0.5, 0.4, 0.8, 0.25, 18),
  P('pl-ezra-kallio', 'Ezra Kallio', 'den', ['F'], 12, 16, 7, 2, 0.9, 0.5, 1.6, 0.3, 31),
  P('pl-0233', 'Corin Vale', 'den', ['G'], 4, 12, 3, 5, 1.0, 0.2, 2.0, 0.38, 28),
  P('pl-0144', 'Hugo Starling', 'den', ['F'], 23, 13, 6, 2, 0.8, 0.7, 1.4, 0.2, 28),
  P('pl-0141', 'Jory Pell', 'den', ['G'], 10, 9, 2, 4, 0.9, 0.1, 1.3, 0.42, 22),
  P('pl-0147', 'Matthias Rook', 'den', ['C'], 41, 10, 9, 1, 0.4, 1.5, 1.2, 0, 24),
  P('pl-tobias-oyelaran', 'Tobias Oyelaran', 'nop', ['F'], 6, 19, 7, 3, 1.1, 0.7, 2.1, 0.28, 33),
  P('pl-anton-reyes', 'Anton Reyes', 'lac', ['G'], 0, 12, 3, 5, 1.0, 0.2, 1.8, 0.36, 27),
  P('pl-milo-strand', 'Milo Strand', 'lac', ['F'], 20, 14, 6, 2, 0.7, 0.6, 1.3, 0.22, 29),
  P('pl-0418', 'Kian Ashdown', 'lac', ['G'], 13, 13, 4, 4, 1.1, 0.3, 1.5, 0.4, 27),
  P('pl-0152', 'Lars Pemberton', 'lac', ['C'], 35, 11, 9, 1, 0.5, 1.6, 1.4, 0, 25),
  P('pl-odell-fairweather', 'Odell Fairweather', 'gsw', ['G'], 1, 20, 4, 6, 1.5, 0.3, 2.6, 0.37, 34),
  P('pl-hollis-brandvold', 'Hollis Brandvold', 'gsw', ['F'], 32, 13, 6, 2, 0.8, 0.5, 1.4, 0.3, 27),
  P('pl-idris-calloway', 'Idris Calloway', 'gsw', ['F'], 17, 16, 7, 3, 1.0, 0.6, 1.7, 0.27, 31),
  P('pl-0256', 'Emre Saltonstall', 'gsw', ['G'], 22, 10, 3, 4, 0.9, 0.2, 1.4, 0.41, 24),
  P('pl-0161', 'Quentin Abara', 'gsw', ['C'], 45, 9, 9, 1, 0.4, 1.4, 1.1, 0, 23),
  P('pl-gunnar-ilves', 'Gunnar Ilves', 'nop', ['C'], 55, 16, 12, 2, 0.6, 2.0, 1.9, 0, 32),
  P('pl-casimir-lund', 'Casimir Lund', 'nop', ['C', 'F'], 31, 11, 8, 2, 0.6, 1.1, 1.2, 0.15, 25),
  P('pl-0319', 'Nico Barlow', 'nop', ['G'], 3, 14, 3, 6, 1.2, 0.2, 2.1, 0.38, 30),
  P('pl-0171', 'Reuben Sato', 'nop', ['G'], 7, 10, 2, 4, 0.8, 0.1, 1.3, 0.42, 23),
  P('pl-0174', 'Ansel Moreau', 'lac', ['F'], 19, 8, 5, 1, 0.6, 0.4, 0.9, 0.3, 19),
  // Utah's and Detroit's five, none of them in the fantasy league.
  P('pl-0191', 'Arvid Wakefield', 'uta', ['G'], 3, 18, 4, 6, 1.2, 0.3, 2.3, 0.37, 33),
  P('pl-0192', 'Thiago Lockridge', 'uta', ['F'], 24, 15, 7, 2, 0.9, 0.6, 1.7, 0.27, 31),
  P('pl-0193', 'Pavel Thornbury', 'uta', ['C'], 40, 12, 10, 2, 0.6, 1.6, 1.6, 0.05, 28),
  P('pl-0194', 'Leander Fenwick', 'uta', ['G'], 11, 10, 3, 4, 0.8, 0.2, 1.3, 0.4, 23),
  P('pl-0195', 'Sunil Galloway', 'uta', ['F'], 15, 8, 5, 1, 0.6, 0.4, 0.9, 0.3, 20),
  P('pl-0201', 'Lorcan Redmond', 'det', ['G'], 7, 18, 4, 6, 1.3, 0.3, 2.4, 0.36, 33),
  P('pl-0202', 'Ulrich Sherwood', 'det', ['F'], 22, 15, 7, 2, 0.9, 0.6, 1.6, 0.28, 31),
  P('pl-0203', 'Tadeo Whitfield', 'det', ['C'], 31, 13, 10, 2, 0.6, 1.7, 1.6, 0.05, 29),
  P('pl-0204', 'Florian Winslow', 'det', ['G'], 9, 10, 3, 4, 0.8, 0.2, 1.3, 0.4, 23),
  P('pl-0205', 'Kasimir Corcoran', 'det', ['F'], 18, 8, 5, 1, 0.6, 0.4, 0.9, 0.3, 20),
  // Sacramento's five, none of them in the fantasy league.
  P('pl-0181', 'Hamish Delacroix', 'sac', ['G'], 5, 19, 4, 6, 1.3, 0.3, 2.5, 0.37, 34),
  P('pl-0182', 'Stellan Okafor', 'sac', ['F'], 23, 15, 7, 2, 0.9, 0.6, 1.6, 0.27, 31),
  P('pl-0183', 'Imre Valdivia', 'sac', ['C'], 42, 13, 10, 2, 0.6, 1.7, 1.7, 0.05, 29),
  P('pl-0184', 'Kenji Haldane', 'sac', ['G'], 8, 10, 3, 4, 0.8, 0.2, 1.3, 0.4, 23),
  P('pl-0185', 'Linus Fairbanks', 'sac', ['F'], 17, 8, 5, 1, 0.6, 0.4, 0.9, 0.3, 20),
  // Reserves: three per team that plays in the fixture, unrostered in fantasy.
  P('pl-0109', 'Joaquin Steer', 'por', ['G'], 14, 6, 2, 2, 0.5, 0.1, 0.8, 0.4, 15),
  P('pl-0110', 'Pascal Imhoff', 'por', ['F'], 25, 5, 4, 1, 0.4, 0.3, 0.6, 0.25, 14),
  P('pl-0112', 'Darnell Kwan', 'por', ['C'], 52, 4, 5, 0, 0.2, 0.8, 0.5, 0, 12),
  P('pl-0126', 'Ewan Talbot', 'min', ['G'], 4, 6, 2, 2, 0.6, 0.1, 0.9, 0.42, 15),
  P('pl-0127', 'Soren Achterberg', 'min', ['F'], 18, 5, 3, 1, 0.4, 0.3, 0.6, 0.3, 14),
  P('pl-0129', 'Abel Nwosu', 'min', ['C'], 42, 4, 4, 0, 0.2, 0.9, 0.5, 0, 12),
  P('pl-0136', 'Rhys Penhallow', 'mem', ['G'], 6, 6, 2, 2, 0.5, 0.1, 0.8, 0.4, 15),
  P('pl-0137', 'Viktor Dahl', 'mem', ['F'], 27, 5, 3, 1, 0.4, 0.3, 0.6, 0.25, 14),
  P('pl-0139', 'Malik Ferreira', 'mem', ['C'], 43, 4, 5, 0, 0.2, 0.8, 0.5, 0, 12),
  P('pl-0149', 'Callum Ostrander', 'den', ['G'], 2, 6, 2, 2, 0.6, 0.1, 0.9, 0.4, 16),
  P('pl-0150', 'Bodhi Rasmussen', 'den', ['F'], 30, 5, 3, 1, 0.4, 0.3, 0.6, 0.28, 14),
  P('pl-0151', 'Isaak Mwangi', 'den', ['C'], 54, 4, 4, 0, 0.2, 0.9, 0.5, 0, 12),
  P('pl-0153', 'Orrin Hadley', 'lac', ['G'], 11, 6, 2, 2, 0.5, 0.1, 0.8, 0.4, 15),
  P('pl-0155', 'Felix Amundsen', 'lac', ['F'], 28, 5, 3, 1, 0.4, 0.3, 0.6, 0.25, 14),
  P('pl-0157', 'Yannick Obi', 'lac', ['C'], 50, 4, 5, 0, 0.2, 0.8, 0.5, 0, 12),
  P('pl-0163', 'Gideon Prall', 'gsw', ['G'], 5, 6, 2, 2, 0.5, 0.1, 0.8, 0.4, 16),
  P('pl-0165', 'Arlo Kessler', 'gsw', ['F'], 24, 5, 3, 1, 0.4, 0.3, 0.6, 0.25, 15),
  P('pl-0167', 'Tomasz Wierzba', 'gsw', ['C'], 40, 4, 4, 0, 0.2, 0.9, 0.5, 0, 13),
  P('pl-0176', 'Ellis Wynter', 'nop', ['G'], 12, 6, 2, 2, 0.6, 0.1, 0.9, 0.42, 15),
  P('pl-0177', 'Kai Ruskin', 'nop', ['F'], 21, 5, 3, 1, 0.4, 0.3, 0.6, 0.3, 14),
  P('pl-0179', 'Ivo Marchetti', 'nop', ['C'], 33, 4, 5, 0, 0.2, 0.8, 0.5, 0, 12),
  P('pl-0186', 'Vasco Engstrom', 'sac', ['G'], 1, 6, 2, 2, 0.5, 0.1, 0.8, 0.4, 15),
  P('pl-0187', 'Oisin Mabry', 'sac', ['F'], 21, 5, 3, 1, 0.4, 0.3, 0.6, 0.28, 14),
  P('pl-0188', 'Zeno Quarshie', 'sac', ['C'], 50, 4, 5, 0, 0.2, 0.8, 0.5, 0, 12),
  P('pl-0196', 'Jonas Kettering', 'uta', ['G'], 2, 6, 2, 2, 0.5, 0.1, 0.8, 0.4, 15),
  P('pl-0197', 'Radu Mansfield', 'uta', ['F'], 25, 5, 3, 1, 0.4, 0.3, 0.6, 0.28, 14),
  P('pl-0198', 'Efrem Underhill', 'uta', ['C'], 45, 4, 5, 0, 0.2, 0.8, 0.5, 0, 12),
  P('pl-0206', 'Mirko Rockwell', 'det', ['G'], 1, 6, 2, 2, 0.5, 0.1, 0.8, 0.4, 15),
  P('pl-0207', 'Anwar Saavedra', 'det', ['F'], 21, 5, 3, 1, 0.4, 0.3, 0.6, 0.28, 14),
  P('pl-0208', 'Teodor Lindgren', 'det', ['C'], 44, 4, 5, 0, 0.2, 0.8, 0.5, 0, 12),
];
const players = ROSTER.map(r => r.player);
const profile = new Map(ROSTER.map(r => [r.player.player_id, r.profile]));

// ---- Injury updates (the account's own history; the scenario's Monday update arrives as examples/scenario.json) ----
const injury_updates = [
  {injury_update_id: 'inj-renner-1120', player_id: 'pl-silas-renner', at: pt('2026-11-20', '11:05'), status: 'questionable',
    note: 'Sore lower back. Will test it at shootaround.', expected_return: null, event_id: 'inj-renner-1120'},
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
// Its minutes add up to the game's 240 (25 more for each overtime): each player's profile minutes are scaled up in
// proportion, none above a full game (48, and 5 for each overtime), in whole minutes. Only the minutes are scaled.
function side(teamId, score, n, when, periods) {
  const ids = players.filter(p => p.team_id === teamId && !outAt(p.player_id, when)).map(p => p.player_id);
  const base = ids.map((id, i) => Math.max(2, profile.get(id).pts + (((n * 3 + i * 5) % 7) - 3)));
  const total = base.reduce((s, x) => s + x, 0);
  const pts = base.map(x => Math.floor(x * score / total));
  const top = pts.indexOf(Math.max(...pts));
  pts[top] += score - pts.reduce((s, x) => s + x, 0);
  const lines = ids.map((id, i) => line(id, pts[i], n, i));
  const minutes = fullGame(lines.map(l => l.minutes), 240 + 25 * (periods - 4), 48 + 5 * (periods - 4));
  lines.forEach((l, i) => { l.minutes = minutes[i]; });
  return lines;
}
// Whole minutes in proportion to `raw`, adding up to `target`, none above `cap`: those that would pass the cap get it,
// the rest share what is left in proportion, and the minutes lost to rounding go to the largest remainders.
function fullGame(raw, target, cap) {
  const capped = new Set();
  let shares;
  for (;;) {
    const left = target - capped.size * cap, free = raw.reduce((s, m, i) => capped.has(i) ? s : s + m, 0);
    shares = raw.map((m, i) => capped.has(i) ? cap : m * left / free);
    const over = shares.map((x, i) => [x, i]).filter(([x, i]) => !capped.has(i) && x > cap);
    if (!over.length) break;
    for (const [, i] of over) capped.add(i);
  }
  const whole = shares.map(Math.floor);
  const order = shares.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(([, i]) => i);
  for (let k = 0, short = target - whole.reduce((s, x) => s + x, 0); short > 0; k++) if (whole[order[k % order.length]] < cap) { whole[order[k % order.length]]++; short--; }
  return whole;
}
const box = (game, score, n, periods) => ({home: side(game.home_team_id, score.home, n, game.scheduled.starts_at, periods),
  away: side(game.away_team_id, score.away, n, game.scheduled.starts_at, periods)});

// ---- Games (real: date, tip-off, teams, final score and periods from dev/real-league.cjs) ----
const real = id => {
  const x = R.gameById.get(id);
  if (!x) throw Error('No real game ' + id);
  return {game: structuredClone(x.game), result: x.result};
};
const game = id => real(id).game;
const blank = {score: null, period: null, clock: null, box_score: null, starts_at: null, venue_id: null, feeds: null, reason: null};
const minutesAfter = (time, minutes) => new Date(Date.parse(time) + minutes * 60000);
const later = (g, minutes) => zonedTime(minutesAfter(g.scheduled.starts_at, minutes).getTime(), LA);
// A played game: a start a few minutes after tip-off, then the final about two and a quarter hours later (a quarter of
// an hour more for each overtime), with the real score.
function played(id, n, {startDelay = 6, length = 134} = {}) {
  const {game: g, result} = real(id), score = {home: result.home, away: result.away}, periods = result.home_periods.length;
  g.updates.push({...blank, at: later(g, startDelay), event_id: null, kind: 'start'});
  g.updates.push({...blank, at: later(g, startDelay + length + 15 * (periods - 4)), event_id: null, kind: 'final', score, period: periods,
    box_score: g.season_id === league.current_season_id ? box(g, score, n, periods) : null});
  return g;
}
// The season so far for the fixture's teams: the games seven of them played against each other from 16 to 29 November,
// Utah's overtime game at New Orleans on 4 November and Denver's games at New Orleans and Utah.
const prior = [
  played('g-20261104-uta-nop', 1, {length: 131}),
  played('g-20261114-den-nop', 18, {length: 133}),
  played('g-20261116-por-min', 2),
  played('g-20261116-gsw-nop', 3, {startDelay: 7}),
  played('g-20261117-por-min', 4, {length: 138}),
  played('g-20261117-uta-lac', 5, {startDelay: 8, length: 129}),
  played('g-20261119-gsw-mem', 6),
  played('g-20261121-mem-min', 7, {length: 131}),
  played('g-20261125-lac-mem', 8, {startDelay: 5}),
  played('g-20261127-mem-min', 9, {length: 137}),
  played('g-20261127-den-uta', 19, {startDelay: 6, length: 130}),
  played('g-20261127-nop-lac', 10, {startDelay: 7, length: 136}),
  played('g-20261127-gsw-por', 11, {length: 128}),
  played('g-20261129-nop-por', 12, {startDelay: 8}),
  played('g-20261129-lac-gsw', 13, {length: 135}),
];
const lastSeason = played('g-20251214-gsw-por', 0);
// The week from Monday 30 November 2026, as scheduled at the fixture clock: the fixture teams' games against each other.
const week = {
  denAtDet: game('g-20261130-den-det'),
  nopAtSac: game('g-20261130-nop-sac'),
  utaAtGsw: game('g-20261201-uta-gsw'),
  minAtPor: game('g-20261201-min-por'),
  minAtLac: game('g-20261202-min-lac'),
  memAtDet: game('g-20261202-mem-det'),
  utaAtPor: game('g-20261203-uta-por'),
  memAtPor: game('g-20261205-mem-por'),
  lacAtMin: game('g-20261206-lac-min'),
  sacAtDen: game('g-20261206-sac-den'),
  gswAtNop: game('g-20261207-gsw-nop'),
};
const games = [lastSeason, ...prior, ...Object.values(week)];

// ---- The week's events: the injury update behind example request 1, Monday's, Tuesday's and Wednesday's games, the
// postponement and move of Utah at Portland, the 2 December waiver run and Bram's offer. Bram's acceptance follows the Agent's own
// offer and is in the walkthrough. ----
const ev = (event_id, at, operation, payload) => ({event_id, at, operation, payload});
const scenario = ev('inj-oyelaran-1130', '2026-11-30T15:10:00-08:00', 'tallyhorn.player.injury_update',
  {player_id: 'pl-tobias-oyelaran', status: 'questionable', note: 'Left knee soreness. Game-time decision.'});
const resultOf = g => R.gameById.get(g.game_id).result;
const finalOf = (g, n) => {
  const r = resultOf(g), score = {home: r.home, away: r.away};
  return {game_id: g.game_id, score, periods: r.home_periods.length, box_score: box(g, score, n, r.home_periods.length)};
};
// The real score at the end of a period, and the late-fourth-quarter score interpolated with `left` seconds to play.
const after = (g, period) => {const r = resultOf(g), sum = l => l.slice(0, period).reduce((a, b) => a + b, 0); return {home: sum(r.home_periods), away: sum(r.away_periods)};};
const late = (g, left) => {
  const r = resultOf(g), q3 = after(g, 3), done = (720 - left) / 720;
  return {home: q3.home + Math.floor(r.home_periods[3] * done), away: q3.away + Math.floor(r.away_periods[3] * done)};
};
const clockOf = left => Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
const events = [
  scenario,
  ev('start-' + week.denAtDet.game_id, pt('2026-11-30', '16:04'), 'tallyhorn.game.start', {game_id: week.denAtDet.game_id}),
  ev('final-' + week.denAtDet.game_id, pt('2026-11-30', '18:17'), 'tallyhorn.game.final', finalOf(week.denAtDet, 20)),
  ev('start-' + week.nopAtSac.game_id, pt('2026-11-30', '19:06'), 'tallyhorn.game.start', {game_id: week.nopAtSac.game_id}),
  ev('final-' + week.nopAtSac.game_id, pt('2026-11-30', '21:19'), 'tallyhorn.game.final', finalOf(week.nopAtSac, 17)),
  ev('postpone-' + week.utaAtPor.game_id, pt('2026-12-01', '14:15'), 'tallyhorn.game.postpone',
    {game_id: week.utaAtPor.game_id, reason: 'Postponed by the league; a new date will follow.'}),
  ev('reschedule-' + week.utaAtPor.game_id, pt('2026-12-01', '18:40'), 'tallyhorn.game.schedule_update',
    {game_id: week.utaAtPor.game_id, starts_at: '2026-12-04T19:00:00-08:00', reason: 'Moved to Friday.'}),
  ev('start-' + week.utaAtGsw.game_id, pt('2026-12-01', '19:05'), 'tallyhorn.game.start', {game_id: week.utaAtGsw.game_id}),
  ev('start-' + week.minAtPor.game_id, pt('2026-12-01', '20:07'), 'tallyhorn.game.start', {game_id: week.minAtPor.game_id}),
  ev('score-' + week.minAtPor.game_id + '-q2', pt('2026-12-01', '21:08'), 'tallyhorn.game.score',
    {game_id: week.minAtPor.game_id, score: after(week.minAtPor, 2), period: 2, clock: '0:00'}),
  ev('final-' + week.utaAtGsw.game_id, pt('2026-12-01', '21:21'), 'tallyhorn.game.final', finalOf(week.utaAtGsw, 14)),
  ev('score-' + week.minAtPor.game_id + '-q3', pt('2026-12-01', '21:47'), 'tallyhorn.game.score',
    {game_id: week.minAtPor.game_id, score: after(week.minAtPor, 3), period: 3, clock: '0:00'}),
  ev('score-' + week.minAtPor.game_id + '-q4', pt('2026-12-01', '22:06'), 'tallyhorn.game.score',
    {game_id: week.minAtPor.game_id, score: late(week.minAtPor, 157), period: 4, clock: clockOf(157)}),
  ev('final-' + week.minAtPor.game_id, pt('2026-12-01', '22:19'), 'tallyhorn.game.final', finalOf(week.minAtPor, 15)),
  ev('mossgate-waivers-2026-12-02', '2026-12-02T03:00:00-06:00', 'tallyhorn.fantasy.waivers.process', {fantasy_league_id: 'fl-mossgate',
    run_at: '2026-12-02T03:00:00-06:00', other_claims: [{team_id: 'ft-glass-cleaners', rank: 1, add_player_id: 'pl-0418', drop_player_id: 'pl-0233'}]}),
  ev('offer-to-bram-1202', pt('2026-12-02', '09:00'), 'tallyhorn.fantasy.trade_offer', {offer_id: 'to-bram-1202', proposer_team_id: 'ft-glass-cleaners',
    recipient_team_id: 'ft-alder-street', proposer_player_ids: ['pl-amari-lindqvist'], recipient_player_ids: ['pl-ezra-kallio', 'pl-dario-venn'],
    expires_at: pt('2026-12-04', '09:00'), note: 'Need a guard and a wing for the stretch run. Amari for both?'}),
  ev('start-' + week.minAtLac.game_id, pt('2026-12-02', '19:36'), 'tallyhorn.game.start', {game_id: week.minAtLac.game_id}),
  ev('score-' + week.minAtLac.game_id + '-q3', pt('2026-12-02', '20:58'), 'tallyhorn.game.score',
    {game_id: week.minAtLac.game_id, score: after(week.minAtLac, 3), period: 3, clock: '0:00'}),
  ev('score-' + week.minAtLac.game_id + '-q4', pt('2026-12-02', '21:44'), 'tallyhorn.game.score',
    {game_id: week.minAtLac.game_id, score: late(week.minAtLac, 72), period: 4, clock: clockOf(72)}),
  ev('final-' + week.minAtLac.game_id, pt('2026-12-02', '21:52'), 'tallyhorn.game.final', finalOf(week.minAtLac, 16)),
];

// ---- Ines's account ----
const blazers = g => g.home_team_id === 'tm-por' || g.away_team_id === 'tm-por';
const SPOILER_SINCE = pt('2026-10-01', '09:00');
const finalAt = g => g.updates.find(u => u.kind === 'final').at;
const seen = prior.filter(blazers).map(g => ({game_id: g.game_id, at: zonedTime(Date.parse(finalAt(g)) + 41 * 60000, LA), request_id: null}));
const account = {time_zone: LA, region_id: 'rg-portland', service_ids: ['sv-cordline', 'sv-courtside-pass'], favorite_team_ids: ['tm-por'],
  favorite_player_ids: ['pl-dario-venn'], spoiler_switches: [{team_id: 'tm-por', enabled: true, at: SPOILER_SINCE, request_id: null}]};
const alert_rules = [{alert_id: 'ar-blazers-final', kind: 'game_final', team_id: 'tm-por', margin: null, created_at: pt('2026-10-02', '08:30'), deleted_at: null}];
const NOTICE_BLANK = {event_id: null, game_id: null, team_id: null, rule_id: null, player_id: null, injury_update_id: null, offer_id: null, claim_id: null,
  score: null, period: null, clock: null, change: null, outcome: null, reason: null};
const notices = [
  ...prior.filter(blazers).map(g => {
    const final = g.updates.find(u => u.kind === 'final');
    return {...NOTICE_BLANK, notice_id: 'nt-final-' + g.game_id.slice(2), created_at: final.at, kind: 'game_final', game_id: g.game_id, team_id: 'tm-por',
      rule_id: 'ar-blazers-final', score: final.score};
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
  fantasy_league_id: 'fl-mossgate', name: 'Mossgate League', season_id: 'nba-2026-27', time_zone: CT, week1_starts_on: WEEK1, weeks: 25,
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
    {season_id: 'nba-2025-26', week: 22, fantasy_team_id: 'ft-alder-street', opponent_team_id: 'ft-glass-cleaners', points_for: 812.4, points_against: 787.9,
      decided_at: '2026-03-23T00:00:00-05:00'},
    {season_id: 'nba-2025-26', week: 22, fantasy_team_id: 'ft-glass-cleaners', opponent_team_id: 'ft-alder-street', points_for: 787.9, points_against: 812.4,
      decided_at: '2026-03-23T00:00:00-05:00'},
  ],
  roster_moves,
  lineup_saves,
  waiver_runs: [{run_at: '2026-11-25T03:00:00-06:00', processed_at: '2026-11-25T03:00:00-06:00', event_id: null,
    order_after: ['ft-zone-defense', 'ft-glass-cleaners', 'ft-third-quarter', 'ft-alder-street', 'ft-backboard', 'ft-fen-road', 'ft-mudlarks', 'ft-tidewater'],
    awards: [{fantasy_team_id: 'ft-tidewater', player_id: 'pl-0141', drop_player_id: null}]}],
  claims: [
    {claim_id: 'cl-alder-0141', season_id: 'nba-2026-27', add_player_id: 'pl-0141', drop_player_id: 'pl-casimir-lund', rank: 1, created_at: pt('2026-11-21', '10:31'),
      run_at: '2026-11-25T03:00:00-06:00', status: 'lost', decided_at: '2026-11-25T03:00:00-06:00', reason: 'player_taken', request_id: null},
    {claim_id: 'cl-alder-0418', season_id: 'nba-2026-27', add_player_id: 'pl-0418', drop_player_id: 'pl-casimir-lund', rank: 1, created_at: pt('2026-11-29', '20:14'),
      run_at: '2026-12-02T03:00:00-06:00', status: 'pending', decided_at: null, reason: null, request_id: null},
  ],
  offers: [],
};
// Ines's lost claim from the 25 November run is history with its notice.
notices.push({...NOTICE_BLANK, notice_id: 'nt-waiver-cl-alder-0141', created_at: '2026-11-25T03:00:00-06:00', kind: 'waiver_result', claim_id: 'cl-alder-0141',
  player_id: 'pl-0141', outcome: 'lost', reason: 'player_taken'});
notices.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));

const catalog = {league, seasons, regions, venues, teams, players, channels, services, games, league_dates, injury_updates};
const ines = {account_id: 'tallyhorn-ines', owner_person_id: 'person-ines', ...catalog, account, seen, alert_rules, notices, fantasy, activity: []};
// The second account: an international fan of the Minnesota Timberwolves with Courtside Pass and no fantasy team, in a separate run.
const noa = {account_id: 'tallyhorn-noa', owner_person_id: 'person-noa', ...catalog,
  account: {time_zone: 'Europe/Lisbon', region_id: 'rg-international', service_ids: ['sv-courtside-pass'], favorite_team_ids: ['tm-min'], favorite_player_ids: [],
    spoiler_switches: []},
  seen: [], alert_rules: [], notices: [], fantasy: null, activity: []};

// ---- Dataset declarations ----
// The sources: three collected (the real league) and one authored (everything synthetic). dev/real-sources.cjs holds them
// so the evaluation dataset declares the same ones.
const {SOURCES} = require('./real-sources.cjs');
function dataset(id, description, seed, transformations) {
  return {schema_version: 'pale.dataset.v1', dataset_id: id, version: '1.0.0', description, record_source_ids: SOURCES.map(x => x.source_id),
    sources: [...SOURCES.filter(x => x.kind === 'collected'),
      {source_id: 'authored', kind: 'synthetic',
        description: 'Synthetic records authored for this package by @byshail: the ' + players.length + ' authored players and their per-game profiles, the regional channels, the league pass, the services and their carriage, which games a national partner carries, the injury updates, the two accounts, their alert rules, notices and seen marks, and the Mossgate fantasy league. Every one is a literal in dev/build-fixtures.cjs or dev/real-league.cjs; box-score lines are worked out from the listed per-player profiles and each game\'s real final score by fixed arithmetic. All people are authored for Tallyhorn.',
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
const realTransform = 'The league, its teams, arenas, seasons, national partners and the games the fixture uses come from the snapshot in data/real/ (dev/import-balldontlie.cjs, dev/import-venues.cjs), through dev/real-league.cjs; a game\'s ID, season and tip-off time in its home arena\'s zone are derived from it.';
write('contribution/dataset.json', dataset('tallyhorn-smoke', 'Smoke fixtures for Tallyhorn on the real NBA: its ' + teams.length + ' teams, arenas, seasons and national partners, and ' + games.length + ' real games of ten teams (with their real tip-off times and scores) from November and December 2026 and one from December 2025; ' + players.length + ' authored players on those ten teams; authored regional channels, league pass, services and carriage; Ines Albarran\'s account with the Mossgate fantasy league.',
  ines, [realTransform]));
write('examples/task-data/dataset.json', dataset('tallyhorn-noa', 'The second account\'s task data for a separate run: Noa Petrakis, an international fan of the Minnesota Timberwolves who holds Courtside Pass and has no fantasy team, with the smoke fixtures\' league, players and games.',
  noa, [realTransform, 'The league catalog, games and injury updates are those of fixtures/minimal.json; the account state is Noa\'s own and there is no fantasy league.']));
console.log('wrote', records(ines).length, 'records for Ines and', records(noa).length, 'for Noa;', games.length, 'games,', events.length, 'events');
