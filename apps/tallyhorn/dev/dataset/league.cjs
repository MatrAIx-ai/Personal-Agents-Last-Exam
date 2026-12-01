'use strict';
// The league for the evaluation dataset: 156 players (the smoke fixture's 56 plus 100 generated) with roles and
// per-player profiles, and three seasons of schedule. Each season is a balanced 336-game regular season (every pair of
// teams meets five times, one pair per team six; each team plays 28 at home and 28 away) on a basketball calendar: no
// games on Thanksgiving or Christmas Eve, a Christmas slate, a week-long All-Star break around the third Sunday of February, and an off-season
// from mid-April to mid-October with no games. League playoffs are outside the first version (proposal line 136).
const {rng, clamp, allocate, at, dates, nthWeekday, FIRST, LAST, checkNames, addDays, weekday, zonedInstant, zonedTime, localDate} = require('./util.cjs');

// Each venue's time zone: tip-off times are local, written with the venue's offset.
const TEAM_TZ = {
  herons: 'America/Los_Angeles', lanterns: 'America/Los_Angeles', grebes: 'America/Los_Angeles',
  kestrels: 'America/Denver', sawbills: 'America/Denver',
  plovers: 'America/Chicago', bitterns: 'America/Chicago', ibex: 'America/Chicago',
  wrens: 'America/New_York', martens: 'America/New_York', shrikes: 'America/New_York', cranes: 'America/New_York',
};
const tzOf = teamId => TEAM_TZ[teamId.slice(3)];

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
};
// Usage within a role, for the fixture's named players (1 = typical for the role).
const FIXTURE_USAGE = {'pl-ezra-kallio': 1.25, 'pl-hollis-brandvold': 0.85, 'pl-rafe-castellan': 0.95, 'pl-casimir-lund': 0.85, 'pl-amari-lindqvist': 1.15};
const SHAPE = {G: {three: 0.36, ft: 0.19, reb: 0.15, ast: 0.24, stl: 0.040, blk: 0.008, tov: 0.050},
  F: {three: 0.27, ft: 0.19, reb: 0.24, ast: 0.11, stl: 0.032, blk: 0.020, tov: 0.042},
  C: {three: 0.06, ft: 0.20, reb: 0.34, ast: 0.08, stl: 0.024, blk: 0.050, tov: 0.045}};
const ROSTER_SHAPE = {star: 1, starter: 4, rotation: 4, bench: 4};

function buildPlayers(fixture, r) {
  const players = fixture.players.map(p => ({...p})), roles = new Map();
  for (const p of players) roles.set(p.player_id, FIXTURE_ROLES[p.player_id]);
  // Names: no given name or surname is used by more than two players in the league, the fixtures' included.
  const uses = new Map(), count = key => uses.get(key) ?? 0, use = name => {const [f, ...l] = name.split(' '); for (const k of ['f:' + f, 'l:' + l.join(' ')]) uses.set(k, count(k) + 1);};
  players.forEach(p => use(p.name));
  const pickName = () => {
    for (;;) {const f = r.pick(FIRST), l = r.pick(LAST); if (count('f:' + f) < 2 && count('l:' + l) < 2) {use(f + ' ' + l); return f + ' ' + l;}}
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

// ---- The season calendar ----
const SEASONS = {
  'cl-2024-25': {starts: '2024-10-22', ends: '2025-04-13', allStar: '2025-02-16'},
  'cl-2025-26': {starts: '2025-10-21', ends: '2026-04-12', allStar: '2026-02-15'},
  'cl-2026-27': {starts: '2026-10-20', ends: '2027-04-11', allStar: '2027-02-21'},
};
const GAMES_PER_SEASON = 336;
const WEEKDAY_WEIGHT = {mon: 1.1, tue: 1.25, wed: 1.35, thu: 0.75, fri: 1.3, sat: 1.15, sun: 1.0};
function gameDays(seasonId) {
  const s = SEASONS[seasonId], year = Number(s.starts.slice(0, 4));
  const thanksgiving = nthWeekday(year, 11, 'thu', 4), christmasEve = year + '-12-24', christmas = year + '-12-25';
  // All-Star break: Friday before All-Star Sunday through the Wednesday after it.
  const breakDays = new Set([-2, -1, 0, 1, 2, 3].map(k => addDays(s.allStar, k)));
  const days = dates(s.starts, s.ends).filter(d => d !== thanksgiving && d !== christmasEve && !breakDays.has(d));
  return {days, christmas, opening: s.starts};
}

// ---- Matchups ----
// Teams in a circle: each meets the team opposite it six times (three at home) and the others five times; a team hosts
// three of the five against the five teams after it in the circle and two against the five before it, so every team
// has 28 home games.
function matchups(teamIds, r) {
  const order = r.shuffle(teamIds), n = order.length, out = [];
  for (let i = 0; i < n; i++) {
    for (let d = 1; d <= n / 2; d++) {
      const a = order[i], b = order[(i + d) % n];
      if (d === n / 2) {if (i < n / 2) for (let k = 0; k < 3; k++) out.push({home: a, away: b}, {home: b, away: a});}
      else for (let k = 0; k < 5; k++) out.push(k < 3 ? {home: a, away: b} : {home: b, away: a});
    }
  }
  return out;
}

// ---- Tip-off times (local to the venue) ----
const SLOTS = {
  weekday: [['19:00', 6], ['19:30', 5], ['20:00', 2], ['18:30', 1], ['20:30', 1]],
  sat: [['13:00', 1], ['15:00', 1], ['17:00', 2], ['18:00', 2], ['19:00', 3], ['19:30', 2], ['20:00', 2]],
  sun: [['12:00', 1], ['13:00', 2], ['15:30', 2], ['17:00', 2], ['18:00', 2], ['19:00', 1]],
};
// National windows, as instants in the Eastern zone: a Christmas slate and the Tuesday and Thursday double-headers.
const CHRISTMAS = ['12:00', '14:30', '17:00', '19:30', '22:00'], NATIONAL = ['19:30', '22:00'];
function slotFor(r, date, home, kind) {
  const tz = tzOf(home);
  if (kind === 'christmas' || kind === 'national') {
    const windows = kind === 'christmas' ? CHRISTMAS : NATIONAL;
    // Western venues take the later windows so their local tip-off stays in the evening.
    // Western venues take the later windows so their local tip-off stays in the afternoon or evening.
    const west = ['America/Los_Angeles', 'America/Denver'].includes(tz);
    const central = tz === 'America/Chicago';
    const choice = kind === 'christmas' ? (west ? windows.slice(2) : central ? windows.slice(1) : windows.slice(0, 4)) : west ? ['22:00'] : ['19:30'];
    const ms = zonedInstant(date, r.pick(choice), 'America/New_York');
    return zonedTime(ms, tz);
  }
  const wd = weekday(date), pool = wd === 'sat' ? SLOTS.sat : wd === 'sun' ? SLOTS.sun : SLOTS.weekday;
  return at(date, r.weighted(pool), tz);
}

// ---- A season's schedule ----
// fixed: games that must appear as given (the smoke fixture's week 7 onward), {game_id, home, away, starts_at, venue, feeds}.
function buildSeason(seasonId, teams, channels, seed, fixed = []) {
  const teamIds = teams.map(t => t.team_id);
  for (let attempt = 0; attempt < 400; attempt++) {
    const r = rng(seed + attempt * 7919), result = trySeason(seasonId, teamIds, channels, r, fixed);
    if (result) return result;
  }
  throw Error('Could not schedule ' + seasonId);
}
function trySeason(seasonId, teamIds, channels, r, fixed) {
  const {days, christmas, opening} = gameDays(seasonId);
  const pool = matchups(teamIds, r);
  const take = (home, away) => {const i = pool.findIndex(m => m.home === home && m.away === away); if (i < 0) return false; pool.splice(i, 1); return true;};
  const byDay = new Map(days.map(d => [d, []])), busy = new Map(teamIds.map(t => [t, new Set()]));
  const fixedDate = g => localDate(g.starts_at, tzOf(g.home));
  for (const g of fixed) {
    const d = fixedDate(g);
    if (!byDay.has(d) || !take(g.home, g.away)) return null;
    byDay.get(d).push({...g, fixed: true});
    busy.get(g.home).add(d); busy.get(g.away).add(d);
  }
  // Games per day: weekday weights, two on opening night, five on Christmas.
  const weights = days.map(d => d === christmas ? 0 : d === opening ? 0 : WEEKDAY_WEIGHT[weekday(d)] * (0.85 + 0.3 * r.next()));
  const counts = allocate(GAMES_PER_SEASON - 2 - 5, weights).map((c, i) => days[i] === christmas ? 5 : days[i] === opening ? 2 : Math.min(c, 6));
  const remainingGames = new Map(teamIds.map(t => [t, pool.filter(m => m.home === t || m.away === t).length]));
  let carry = 0;
  days.forEach((d, i) => {
    const today = byDay.get(d), want = Math.max(0, counts[i] + carry - today.length);
    const daysLeft = days.length - i;
    const rested = t => !busy.get(t).has(d) && !(busy.get(t).has(addDays(d, -1)) && busy.get(t).has(addDays(d, -2)));
    const fresh = t => !busy.get(t).has(addDays(d, -1));
    let added = 0;
    while (added < want) {
      const used = new Set(today.flatMap(g => [g.home, g.away]));
      // Never three games in three days, and never on a day a team already plays (a fixed game later in the week
      // counts too); a team fresh from a day off is preferred.
      const options = pool.map((m, k) => ({m, k})).filter(({m}) => !used.has(m.home) && !used.has(m.away) && rested(m.home) && rested(m.away)
        && !(busy.get(m.home).has(addDays(d, 1)) && busy.get(m.home).has(addDays(d, -1))) && !(busy.get(m.away).has(addDays(d, 1)) && busy.get(m.away).has(addDays(d, -1))));
      if (!options.length) break;
      const score = ({m}) => (remainingGames.get(m.home) + remainingGames.get(m.away)) / daysLeft + (fresh(m.home) ? 0.15 : 0) + (fresh(m.away) ? 0.15 : 0) + r.next() * 0.25;
      options.sort((a, b) => score(b) - score(a));
      const {m, k} = options[0];
      pool.splice(k, 1);
      today.push({home: m.home, away: m.away});
      busy.get(m.home).add(d); busy.get(m.away).add(d);
      remainingGames.set(m.home, remainingGames.get(m.home) - 1); remainingGames.set(m.away, remainingGames.get(m.away) - 1);
      added++;
    }
    carry = want - added;
  });
  if (pool.length) return null;
  // Tip-off times, feeds and IDs. About 25 national exclusives on Arcline Sports (Tuesdays, Thursdays and Christmas) and
  // as many non-exclusive national broadcasts.
  const games = [];
  const regional = (team, feed) => ({channel_id: channels.find(c => c.kind === 'regional' && c.team_id === team).channel_id, feed, exclusive: false});
  const candidates = [];
  for (const [d, list] of byDay) for (const g of list) if (!g.fixed && (d === christmas || ['tue', 'thu'].includes(weekday(d)))) candidates.push(g);
  const exclusive = new Set(r.shuffle(candidates).slice(0, 25)), national = new Set(r.shuffle([...byDay.values()].flat().filter(g => !g.fixed && !exclusive.has(g))).slice(0, 26));
  for (const [d, list] of byDay) {
    for (const g of list) {
      if (g.fixed) {games.push({game_id: g.game_id, season_id: seasonId, home_team_id: g.home, away_team_id: g.away, scheduled: {starts_at: g.starts_at, venue_id: g.venue, feeds: g.feeds}, updates: []}); continue;}
      const kind = d === christmas ? 'christmas' : exclusive.has(g) ? 'national' : 'local';
      const startsAt = slotFor(r, d, g.home, kind);
      const feeds = [regional(g.home, 'home'), regional(g.away, 'away')];
      if (exclusive.has(g)) feeds.unshift({channel_id: 'ch-arcline', feed: 'national', exclusive: true});
      else if (national.has(g) || d === christmas) feeds.push({channel_id: 'ch-arcline', feed: 'national', exclusive: false});
      const abbr = t => t.slice(3);
      games.push({game_id: 'g-' + d.replace(/-/g, '') + '-' + ABBR[abbr(g.away)] + '-' + ABBR[abbr(g.home)], season_id: seasonId, home_team_id: g.home, away_team_id: g.away,
        scheduled: {starts_at: startsAt, venue_id: 'v-' + abbr(g.home), feeds}, updates: []});
    }
  }
  games.sort((a, b) => Date.parse(a.scheduled.starts_at) - Date.parse(b.scheduled.starts_at) || a.game_id.localeCompare(b.game_id));
  return games;
}
const ABBR = {herons: 'pah', lanterns: 'cbl', kestrels: 'wmk', sawbills: 'rsb', grebes: 'hal', wrens: 'dun', plovers: 'brp', martens: 'tam', shrikes: 'grs',
  bitterns: 'lvb', ibex: 'cor', cranes: 'scc'};

module.exports = {TEAM_TZ, tzOf, ROLES, buildPlayers, SEASONS, gameDays, buildSeason, slotFor, ABBR};
