#!/usr/bin/env node
'use strict';
// Cut a loadable seed at another time from the full dataset (proposal section 4). The full
// dataset is the committed default seed plus every partition, deduplicated by record ID.
//
//   node dev/build-seed.cjs --as-of 2026-06-11T20:00:00-05:00 --out /tmp/seed-0611.json
//
// At the cut time T: records created after T are left out; a correspondence game in play at T
// keeps only the moves played by T; a challenge answered after T is open again (or expired, if
// its 14 days ran out); ratings are taken from each player's last rated game (and Daniela's
// puzzle rating from her last rated attempt) before T, with today's deviation and volatility.
// Size rules as for the default seed: full Swiss tables for the last 14 days, final standings
// before that, Daniela's own Swiss games only, moves archived for those older than a year,
// puzzles and attempts of the last 90 days plus 150 pool puzzles. T may not fall inside a
// Swiss event (Thursday evenings, Chicago time).
const fs = require('node:fs'), path = require('node:path');
const chess = require('../src/chesslib.cjs');
const domain = require('../src/domain.cjs');
const model = require('../src/model.cjs');
const {RULES} = require('../src/common.cjs');
const LIMIT = 1.8 * 1024 * 1024, DAY = 86400000;

function arg(name) { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; }
const asOf = arg('--as-of'), out = arg('--out');
if (!asOf || !out || !/[+-]\d\d:\d\d$|Z$/.test(asOf) || Number.isNaN(Date.parse(asOf))) {
  console.error('usage: node dev/build-seed.cjs --as-of <ISO time with offset> --out <file>');
  process.exit(2);
}
const T = Date.parse(asOf), at = v => Date.parse(v), before = v => v && at(v) <= T;
const localDate = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(T));

// ---------- the full dataset ----------
const dir = path.join(__dirname, '../data/evaluation');
const files = ['seed.json', ...fs.readdirSync(path.join(dir, 'partitions')).sort().map(f => 'partitions/' + f)];
const base = JSON.parse(fs.readFileSync(path.join(dir, 'seed.json'), 'utf8'));
const all = {};
for (const f of files) {
  const data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  for (const key of ['players', 'games', 'challenges', 'teams', 'swiss', 'puzzles', 'puzzle_attempts', 'studies', 'notifications']) {
    const into = all[key] ||= new Map();
    for (const r of data[key] || []) {
      const have = into.get(r.id);
      // Keep the copy with moves, and the Swiss copy with its rounds.
      if (!have || (have.archived && !r.archived) || (key === 'swiss' && !have.rounds.length && r.rounds.length)) into.set(r.id, r);
    }
  }
}
const list = key => [...all[key].values()].map(x => structuredClone(x));

// ---------- Swiss events ----------
for (const s of all.swiss.values()) {
  if (at(s.starts_at) <= T && s.finished_at && T < at(s.finished_at)) {
    console.error(`${asOf} falls inside ${s.id} (${s.starts_at} to ${s.finished_at}); choose a time outside Swiss events.`);
    process.exit(2);
  }
}
const allGames = list('games');
const swiss = list('swiss').filter(s => before(s.created_at) && (at(s.starts_at) > T || s.finished_at)).map(s => {
  if (at(s.starts_at) > T) return {...s, players: s.players.filter(p => before(p.joined_at)), rounds: [], finished_at: null, final_standings: null};
  if (at(s.finished_at) >= T - 14 * DAY) return s;
  return {...s, rounds: [], final_standings: s.final_standings || domain.standings({games: allGames, players: [], swiss: [s]}, s).map(r => ({player_id: r.player_id, rank: r.rank, points: r.points, tie_break: Math.round(r.tie_break * 100) / 100, state: r.state}))};
});
const fullTables = new Set(swiss.filter(s => s.rounds.length).map(s => s.id));

// ---------- games ----------
const me = base.player_id, mine = g => g.white_id === me || g.black_id === me;
const games = [];
for (const g of allGames) {
  if (!before(g.created_at)) continue;
  if (g.kind === 'swiss') {
    if (!swiss.some(s => s.id === g.swiss_id) || !before(g.ended_at)) continue;
    if (!fullTables.has(g.swiss_id) && !mine(g)) continue;
    games.push(!fullTables.has(g.swiss_id) && at(g.started_at) < T - 365 * DAY ? {...g, moves: [], fen: chess.START, archived: true} : g);
    continue;
  }
  if (before(g.ended_at)) { games.push(g); continue; }
  // In play at T: only the moves made by then.
  const n = (g.move_times || []).filter(before).length;
  const moves = g.moves.slice(0, n), replay = chess.replay(null, moves);
  games.push({...g, status: before(g.started_at) ? 'started' : 'created', started_at: before(g.started_at) ? g.started_at : g.created_at, ended_at: null,
    moves, move_times: g.move_times.slice(0, n), fen: replay.chess.fen(), result: '*', winner: null, termination: null, white_diff: null, black_diff: null,
    draw_offer: null, rev: Math.max(1, n)});
}

// ---------- challenges ----------
const challenges = list('challenges').filter(c => before(c.created_at)).map(c => {
  if (before(c.answered_at) || (c.status === 'expired' && at(c.created_at) + RULES.CHALLENGE_TTL_DAYS * DAY <= T)) return c;
  const expired = at(c.created_at) + RULES.CHALLENGE_TTL_DAYS * DAY <= T;
  return {...c, status: expired ? 'expired' : 'open', answered_at: null, game_id: null};
});
const challengeOf = new Map(challenges.map(c => [c.id, c]));
for (const g of games) if (g.challenge_id && !challengeOf.has(g.challenge_id)) g.challenge_id = null;

// ---------- puzzles and attempts ----------
const recent = T - 90 * DAY;
const attempts = list('puzzle_attempts').filter(a => before(a.at)).sort((a, b) => at(a.at) - at(b.at));
const seedAttempts = attempts.filter(a => at(a.at) >= recent);
const used = new Set(seedAttempts.map(a => a.puzzle_id));
const puzzles = list('puzzles').filter(p => p.daily_date ? p.daily_date <= localDate && (at(p.daily_date + 'T12:00:00Z') >= recent || used.has(p.id)) : true);
const pool = puzzles.filter(p => !p.daily_date && !used.has(p.id)).slice(0, 150).map(p => p.id);
const keepPuzzles = puzzles.filter(p => p.daily_date || used.has(p.id) || pool.includes(p.id));

// ---------- ratings at T ----------
const ratedBy = new Map(); // player -> perf -> {start, at (rating after the last game by T), count, after (games after T)}
for (const g of allGames.filter(g => g.rated && g.ended_at && g.white_diff !== null).sort((a, b) => at(a.ended_at) - at(b.ended_at))) {
  for (const [side, pid] of [['white', g.white_id], ['black', g.black_id]]) {
    const r = (ratedBy.get(pid) || ratedBy.set(pid, {}).get(pid))[g.perf] ||= {start: g[side + '_rating'], at: null, count: 0, after: 0};
    r.after++;
    if (at(g.ended_at) <= T) { r.at = g[side + '_rating'] + g[side + '_diff']; r.count++; r.after--; }
  }
}
const players = list('players').map(p => {
  const ratings = {...p.ratings};
  for (const [perf, r] of Object.entries(ratedBy.get(p.id) || {})) {
    if (ratings[perf]) ratings[perf] = {...ratings[perf], rating: r.at ?? r.start, games: Math.max(0, (ratings[perf].games || 0) - r.after)};
  }
  if (p.id === me && ratings.puzzle) {
    const ratedAll = [...all.puzzle_attempts.values()].filter(a => a.rated).sort((a, b) => at(a.at) - at(b.at)), ratedBefore = ratedAll.filter(a => before(a.at));
    const last = ratedBefore[ratedBefore.length - 1], first = ratedAll[0];
    ratings.puzzle = {...ratings.puzzle, rating: last ? last.rating_after : first ? first.rating_before : ratings.puzzle.rating,
      games: Math.max(0, ratings.puzzle.games - (ratedAll.length - ratedBefore.length))};
  }
  return {...p, ratings};
});

// ---------- the account's other records ----------
const teams = list('teams').filter(t => before(t.created_at)).map(t => ({...t, members: t.members.filter(m => before(m.since))}));
const studies = list('studies').filter(s => before(s.created_at)).map(s => {
  const chapters = s.chapters.filter(c => before(c.created_at));
  return {...s, chapters, rev: chapters.length + 1, updated_at: chapters.length ? chapters.map(c => c.updated_at).filter(before).sort().pop() || s.created_at : s.created_at};
}).filter(s => s.chapters.length);
const follows = base.follows.filter(f => before(f.created_at));
const notifications = list('notifications').filter(n => before(n.at));

const referenced = new Set([me, ...games.flatMap(g => [g.white_id, g.black_id]), ...challenges.flatMap(c => [c.from_id, c.to_id]), ...follows.flatMap(f => [f.follower_id, f.followed_id]),
  ...teams.flatMap(t => [...t.leaders, ...t.members.map(m => m.player_id)]), ...swiss.flatMap(s => [...s.players.map(p => p.player_id), ...(s.final_standings || []).map(r => r.player_id)]),
  ...notifications.map(n => n.actor_id).filter(Boolean)]);
const seed = {account_id: base.account_id, owner_person_id: base.owner_person_id, player_id: me, timezone: base.timezone,
  players: players.filter(p => referenced.has(p.id)), follows, games, challenges, teams, swiss, puzzles: keepPuzzles, puzzle_attempts: seedAttempts, studies,
  notifications, reminders_read: [], previews: [], activity: []};

// ---------- checks ----------
const text = JSON.stringify(seed) + '\n';
const binding = {people: [{person_id: seed.owner_person_id}], accounts: [{app_id: 'kingsrow', account_id: seed.account_id, owner_person_id: seed.owner_person_id}], objects: {}};
const valid = require('../tests/schema-validator.cjs').compile(require('../schemas/seed.schema.json'), path.join(__dirname, '../schemas'));
if (!valid(seed)) { console.error('The cut seed does not match schemas/seed.schema.json.'); process.exit(1); }
model.validateSeed({app_id: 'kingsrow', binding}, seed);
if (Buffer.byteLength(text) > LIMIT) { console.error(`The cut seed is ${Buffer.byteLength(text)} bytes, over 1.8 MiB.`); process.exit(1); }
fs.writeFileSync(out, text);
console.log(JSON.stringify({as_of: asOf, out, bytes: Buffer.byteLength(text), games: games.length, ongoing: games.filter(domain.isOngoing).length, swiss: swiss.length,
  challenges_open: challenges.filter(c => c.status === 'open').length, puzzles: keepPuzzles.length, attempts: seedAttempts.length, studies: studies.length,
  daniela: Object.fromEntries(Object.entries(seed.players.find(p => p.id === me).ratings).map(([k, v]) => [k, v && Math.round(v.rating)]))}));
