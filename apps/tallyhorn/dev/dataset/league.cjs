'use strict';
// The invented players for the evaluation dataset: 390, thirteen on each of the NBA's 30 teams (the smoke fixture's 56
// on seven teams, topped up, and 334 generated), with roles and per-player profiles. The league, its teams and its
// schedule are real (dev/real-league.cjs); only the players and what follows from them (box scores, fantasy) are
// synthetic, because the free data has no current rosters and no box scores.
const {rng, clamp, checkNames, isRealPerson, FIRST, LAST} = require('./util.cjs');
const R = require('../real-league.cjs');
const tzOf = R.tzOf;

// ---- Players ----
// Roles: one or two stars, five starters in all, four rotation players and four deep-bench players per team.
const ROLES = {
  star: {minutes: 36, usage: 1.45, dnp: 0},
  starter: {minutes: 32, usage: 1.0, dnp: 0},
  rotation: {minutes: 20, usage: 0.8, dnp: 0.02},
  bench: {minutes: 7, usage: 0.65, dnp: 0.5},
};
// The fixture's players keep their teams, names and positions; their roles are set here. Ezra Kallio is a strong
// starter and Rafe Castellan a sixth man, so Ezra stays the best bench forward on Ines's fantasy team, and Amari
// Lindqvist is a star, as the example requests describe.
const FIXTURE_ROLES = {
  'pl-dario-venn': 'star', 'pl-niall-sorensen': 'starter', 'pl-0107': 'starter', 'pl-0102': 'rotation', 'pl-0105': 'rotation', 'pl-0109': 'bench',
  'pl-0110': 'bench', 'pl-0112': 'bench',
  'pl-amari-lindqvist': 'star', 'pl-silas-renner': 'starter', 'pl-luca-ferrante': 'starter', 'pl-0121': 'rotation', 'pl-0124': 'bench', 'pl-0126': 'bench',
  'pl-0127': 'bench', 'pl-0129': 'bench',
  'pl-marek-sallis': 'star', 'pl-rafe-castellan': 'rotation', 'pl-bastian-holt': 'starter', 'pl-0131': 'rotation', 'pl-0135': 'bench', 'pl-0136': 'bench',
  'pl-0137': 'bench', 'pl-0139': 'bench',
  'pl-ezra-kallio': 'starter', 'pl-0233': 'starter', 'pl-0144': 'starter', 'pl-0141': 'rotation', 'pl-0147': 'rotation', 'pl-0149': 'bench', 'pl-0150': 'bench',
  'pl-0151': 'bench',
  'pl-tobias-oyelaran': 'star', 'pl-anton-reyes': 'starter', 'pl-milo-strand': 'starter', 'pl-0418': 'starter', 'pl-0152': 'rotation', 'pl-0153': 'bench',
  'pl-0155': 'bench', 'pl-0157': 'bench',
  'pl-odell-fairweather': 'star', 'pl-hollis-brandvold': 'starter', 'pl-idris-calloway': 'starter', 'pl-0256': 'rotation', 'pl-0161': 'rotation',
  'pl-0163': 'bench', 'pl-0165': 'bench', 'pl-0167': 'bench',
  'pl-gunnar-ilves': 'starter', 'pl-casimir-lund': 'rotation', 'pl-0319': 'starter', 'pl-0171': 'rotation', 'pl-0174': 'rotation', 'pl-0176': 'bench',
  'pl-0177': 'bench', 'pl-0179': 'bench',
  'pl-0181': 'star', 'pl-0182': 'starter', 'pl-0183': 'starter', 'pl-0184': 'rotation', 'pl-0185': 'rotation', 'pl-0186': 'bench', 'pl-0187': 'bench',
  'pl-0188': 'bench',
  'pl-0191': 'star', 'pl-0192': 'starter', 'pl-0193': 'starter', 'pl-0194': 'rotation', 'pl-0195': 'rotation', 'pl-0196': 'bench', 'pl-0197': 'bench',
  'pl-0198': 'bench',
  'pl-0201': 'star', 'pl-0202': 'starter', 'pl-0203': 'starter', 'pl-0204': 'rotation', 'pl-0205': 'rotation', 'pl-0206': 'bench', 'pl-0207': 'bench',
  'pl-0208': 'bench',
};
// Usage within a role, for the fixture's named players (1 = typical for the role).
const FIXTURE_USAGE = {'pl-ezra-kallio': 1.4, 'pl-hollis-brandvold': 0.85, 'pl-rafe-castellan': 0.95, 'pl-casimir-lund': 0.85, 'pl-amari-lindqvist': 1.15};
const SHAPE = {G: {three: 0.36, ft: 0.19, reb: 0.15, ast: 0.24, stl: 0.040, blk: 0.008, tov: 0.050},
  F: {three: 0.27, ft: 0.19, reb: 0.24, ast: 0.11, stl: 0.032, blk: 0.020, tov: 0.042},
  C: {three: 0.06, ft: 0.20, reb: 0.34, ast: 0.08, stl: 0.024, blk: 0.050, tov: 0.045}};
const ROSTER_SHAPE = {star: 1, starter: 4, rotation: 4, bench: 4};

function buildPlayers(fixture, r) {
  const players = fixture.players.map(p => ({...p})), roles = new Map();
  for (const p of players) roles.set(p.player_id, FIXTURE_ROLES[p.player_id]);
  // Names: no given name or surname is used by more than two players in the league, the fixtures' included, and no name is
  // a real NBA player's.
  const uses = new Map(), count = key => uses.get(key) ?? 0, use = name => {const [f, ...l] = name.split(' '); for (const k of ['f:' + f, 'l:' + l.join(' ')]) uses.set(k, count(k) + 1);};
  players.forEach(p => use(p.name));
  const pickName = () => {
    for (;;) {const f = r.pick(FIRST), l = r.pick(LAST); if (count('f:' + f) < 2 && count('l:' + l) < 2 && !isRealPerson(f + ' ' + l)) {use(f + ' ' + l); return f + ' ' + l;}}
  };
  let serial = 1001;
  for (const team of fixture.teams) {
    const mine = players.filter(p => p.team_id === team.team_id), have = {star: 0, starter: 0, rotation: 0, bench: 0};
    for (const p of mine) have[roles.get(p.player_id)]++;
    // A team without a star gets one; starters count stars.
    const need = [];
    if (!have.star) need.push('star');
    for (let i = have.star + have.starter + (have.star ? 0 : 1); i < 5; i++) need.push('starter');
    for (let i = have.rotation; i < 4; i++) need.push('rotation');
    for (let i = have.bench; i < 4; i++) need.push('bench');
    const numbers = new Set(mine.map(p => p.jersey_number));
    // Positions: a playable mix, about two guards, two forwards and a center among the starters.
    const positions = [['G'], ['G'], ['F'], ['F'], ['C'], ['G', 'F'], ['F', 'C'], ['G'], ['F'], ['C'], ['G'], ['F'], ['F']];
    need.forEach((role, i) => {
      let n;
      do n = r.int(0, 55); while (numbers.has(n));
      numbers.add(n);
      const id = 'pl-' + serial++;
      players.push({player_id: id, name: pickName(), team_id: team.team_id, positions: positions[(mine.length + i) % positions.length], jersey_number: n});
      roles.set(id, role);
    });
  }
  checkNames(players.map(p => p.name));
  // Profiles: minutes and usage by role, shape by primary position, and a player-specific spread.
  const profiles = new Map(players.map(p => {
    const role = roles.get(p.player_id), base = ROLES[role], shape = SHAPE[p.positions[0]];
    const usage = (FIXTURE_USAGE[p.player_id] ?? clamp(r.normal(1, 0.1), 0.8, 1.2)) * base.usage;
    return [p.player_id, {role, minutes: base.minutes + r.normal(0, 1.5), usage, dnp: base.dnp,
      three: clamp(shape.three * r.normal(1, 0.25), 0.01, 0.55), ft: clamp(shape.ft * r.normal(1, 0.2), 0.08, 0.32),
      fg: clamp(r.normal(p.positions[0] === 'C' ? 0.55 : 0.46, 0.03), 0.38, 0.64), three_pct: clamp(r.normal(0.38, 0.035), 0.30, 0.46),
      ft_pct: clamp(r.normal(p.positions[0] === 'C' ? 0.70 : 0.80, 0.06), 0.55, 0.93),
      reb: shape.reb * r.normal(1, 0.15), ast: shape.ast * r.normal(1, 0.2), stl: shape.stl * r.normal(1, 0.2), blk: shape.blk * r.normal(1, 0.25),
      tov: shape.tov * r.normal(1, 0.15)}];
  }));
  return {players, profiles};
}

module.exports = {tzOf, ROLES, buildPlayers};
