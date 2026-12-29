'use strict';
// Assembles the default seed, partitions, manifest and coverage from build_dataset.cjs.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const B = require('./build_dataset.cjs');
const chess = require('../../src/chesslib.cjs');
const glicko = require('../../src/glicko.cjs');
const fixture = require('../../fixtures/minimal.json');
const LIMIT = 1.8 * 1024 * 1024;

function main() {
  const {players, OUT, CLOCK, DAY, rnd, pick} = B;
  const rapidDays = B.thursdays('2025-01-02', '2026-12-03'), blitzDays = B.thursdays('2026-10-01', '2026-12-03');
  const events = B.sourceMonths.flatMap(m => B.reconstruct(m));
  const rapid = B.buildSwiss(events.filter(e => e.cat === 'rapid'), 'rapid', rapidDays, 0.85);
  const blitz = B.buildSwiss(events.filter(e => e.cat === 'blitz'), 'blitz', blitzDays, 0);
  const corr = B.buildCorrespondence();
  B.rateAll();
  const {daily, pool, hasDaily} = B.buildPuzzles();

  // Present-day objects of the examples come from the fixture (synthetic, Dec 2026).
  const present = fixture.games.filter(g => ['g-marek-09', 'g-jonah-04'].includes(g.id)).map(g => ({...structuredClone(g),
    white_rating: Math.round(players.get(g.white_id).ratings.correspondence?.rating || 1500), black_rating: Math.round(players.get(g.black_id).ratings.correspondence?.rating || 1500)}));
  const upcoming = fixture.swiss.map(s => ({...structuredClone(s), players: s.players.filter(p => B.members.includes(p.player_id))}));

  // ---------- puzzles and attempts (synthetic attempts on real puzzles) ----------
  const lastDaily = daily.map(p => p.daily_date).sort().pop() || '2024-12-31';
  const byDate = new Map(daily.map(p => [p.daily_date, {...p, provenance: {label: 'real', source_id: 'lichess-puzzles', changed_fields: [], date_shifted_from: null}}]));
  let poolIndex = 0;
  const poolLeft = pool.slice();
  for (let t = Date.parse('2025-01-01T12:00:00Z'); t <= Date.parse('2026-12-31T12:00:00Z'); t += DAY) {
    const day = new Date(t).toISOString().slice(0, 10);
    if (byDate.has(day)) continue;
    const p = poolLeft.pop(); if (!p) break;
    byDate.set(day, {...p, daily_date: day, provenance: {label: 'mixed', source_id: 'lichess-puzzles', changed_fields: ['daily_date'], date_shifted_from: null}});
  }
  const poolPuzzles = poolLeft.map(p => ({...p, daily_date: null, provenance: {label: 'real', source_id: 'lichess-puzzles', changed_fields: [], date_shifted_from: null}}));
  const me = players.get('p-daniela');
  let pr = {rating: 1760, rd: 80, vol: 0.06, games: 300};
  const attempts = [], triedOnce = new Set();
  for (let t = Date.parse('2025-01-01T13:00:00Z'); t < Date.parse(CLOCK); t += DAY) {
    const day = new Date(t).toISOString().slice(0, 10);
    if (rnd('active' + day) > 0.8) continue;
    const n = 1 + Math.floor(rnd('n' + day) * 3);
    for (let k = 0; k < n; k++) {
      const p = k === 0 && byDate.has(day) ? byDate.get(day) : poolPuzzles[poolIndex++ % poolPuzzles.length];
      if (!p) continue;
      const at = B.chicagoMs(t + (k * 23 + Math.floor(rnd('m' + day + k) * 600)) * 60000);
      const rated = !triedOnce.has(p.id); triedOnce.add(p.id);
      const win = rnd('w' + day + k) < 1 / (1 + Math.pow(10, (p.rating - pr.rating) / 400));
      const before = Math.round(pr.rating);
      if (rated) pr = glicko.update(pr, {rating: p.rating, rd: p.rd, vol: 0.09}, win ? 1 : 0);
      attempts.push({id: 'pa-' + (attempts.length + 1), puzzle_id: p.id, at, win, rated, moves: win ? p.moves.filter((_, i) => i % 2 === 1) : [p.moves[1]].filter(Boolean).map(u => u === p.moves[1] ? altMove(p) : u),
        rating_before: rated ? before : null, rating_after: rated ? Math.round(pr.rating) : null});
    }
  }
  me.ratings.puzzle = pr;
  const allDaily = [...byDate.values()];

  // ---------- studies (synthetic text around real games) ----------
  const finished = corr.filter(g => !['started'].includes(g.status));
  const pgnOf = (g, comment) => chess.replay(null, g.moves).sans.map((san, j) => (j % 2 === 0 ? (j / 2 + 1) + '. ' : '') + san + (comment && j === 13 ? ' {' + comment + '}' : '')).join(' ') + ' ' + g.result + '\n';
  const chapter = (sid, i, name, pgn, orientation, src, at) => ({id: sid + '-c' + i, name, pgn, orientation, source_game_id: src, created_at: at, updated_at: at});
  const studies = [];
  const addStudy = (id, name, visibility, list) => list.length && studies.push({id, owner_id: 'p-daniela', name, visibility, created_at: list[0].created_at, updated_at: list[list.length - 1].updated_at, rev: list.length + 1, chapters: list});
  const marek = finished.filter(g => g.id.startsWith('g-marek-')).sort((a, b) => a.id.localeCompare(b.id)).slice(0, 8);
  addStudy('st-marek', 'Marek rivalry', 'private', marek.map((g, i) => chapter('st-marek', i + 1, 'Game ' + (i + 1), pgnOf(g, i % 2 ? 'This is where it turned.' : 'Book ends here.'), g.white_id === 'p-daniela' ? 'white' : 'black', g.id, g.ended_at)));
  const mySwiss = B.allGames.filter(g => g.kind === 'swiss' && (g.white_id === 'p-daniela' || g.black_id === 'p-daniela') && Date.parse(g.started_at) > Date.parse('2026-06-01T00:00:00Z')).slice(-20);
  addStudy('st-rapid', 'Thursday Rapid reviews', 'private', mySwiss.map((g, i) => chapter('st-rapid', i + 1, B.chicagoMs(Date.parse(g.started_at)).slice(0, 10) + ' round ' + g.round, pgnOf(g, 'Clock trouble from here.'), g.white_id === 'p-daniela' ? 'white' : 'black', g.id, g.ended_at)));
  const byEco = new Map();
  for (const g of finished) { const k = g.opening?.name.split(':')[0]; if (!k) continue; (byEco.get(k) || byEco.set(k, []).get(k)).push(g); }
  const openings = [...byEco.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 6);
  openings.forEach(([name, gs], n) => {
    const sid = 'st-prep-' + (n + 1);
    addStudy(sid, name + ' prep', n % 3 === 0 ? 'unlisted' : 'private', gs.slice(0, 8).map((g, i) => {
      const line = chess.replay(null, g.moves.slice(0, 16)).sans.map((san, j) => (j % 2 === 0 ? (j / 2 + 1) + '. ' : '') + san).join(' ');
      return chapter(sid, i + 1, 'Line ' + (i + 1), line + ' {Main idea: ' + pick(['keep the bishop pair', 'play for the minority attack', 'do not castle early', 'trade the dark-squared bishops', 'push the h-pawn'], g.id) + '.} *\n', g.white_id === 'p-daniela' ? 'white' : 'black', g.id, g.ended_at);
    }));
  });
  const endgames = ['8/8/8/4k3/8/8/4P3/4K3 w - - 0 1', '8/8/8/8/5k2/8/5PK1/8 w - - 0 1', '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', '8/5k2/8/3K4/8/8/3P4/8 w - - 0 1', '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1',
    '8/8/1k6/8/8/8/R7/K7 w - - 0 1', '8/p7/8/8/8/k7/8/K7 b - - 0 1', '8/8/8/3k4/8/8/2RK4/8 w - - 0 1'];
  addStudy('st-endgames', 'Endgames I keep messing up', 'private', endgames.map((fen, i) => chapter('st-endgames', i + 1, 'Position ' + (i + 1), '[SetUp "1"]\n[FEN "' + fen + '"]\n\n*\n', 'white', null, B.chicagoMs(Date.parse('2025-03-01T03:00:00Z') + i * 40 * DAY))));
  const jonah = finished.filter(g => g.id.startsWith('g-jonah-'));
  if (jonah.length) addStudy('st-jonah', 'Games with Jonah', 'unlisted', jonah.map((g, i) => chapter('st-jonah', i + 1, 'Game ' + (i + 1), pgnOf(g, 'Ask Jonah what he was planning here.'), 'white', g.id, g.ended_at)));

  // ---------- follows, notifications ----------
  const follows = [...B.followed.map(id => ['p-daniela', id]), ['p-marek', 'p-daniela'], ['p-wendell', 'p-daniela'], ['p-ines', 'p-daniela'], ...B.members.slice(8, 16).map(id => [id, 'p-daniela'])]
    .filter(([a, b]) => a !== b).map(([a, b], i) => ({follower_id: a, followed_id: b, created_at: B.chicagoMs(Date.parse('2025-01-15T02:00:00Z') + i * 30 * DAY)}));
  const notifications = corr.filter(g => Date.parse(g.ended_at) > Date.parse('2026-11-25T00:00:00Z')).map((g, i) => ({id: 'n-hist-' + (i + 1), at: g.ended_at, kind: g.status === 'resign' && g.winner === (g.white_id === 'p-daniela' ? 'white' : 'black') ? 'opponent_resigned' : 'opponent_moved',
    ref_type: 'game', ref_id: g.id, actor_id: g.white_id === 'p-daniela' ? g.black_id : g.white_id, read: true}));

  // ---------- seed and partitions ----------
  const swissAll = [...rapid, ...blitz];
  const games = new Map(B.allGames.map(g => [g.id, g]));
  const recentCut = Date.parse('2026-11-25T00:00:00Z'), archiveCut = Date.parse('2025-12-09T00:00:00Z');
  const standingsOf = s => require('../../src/domain.cjs').standings({games: B.allGames, players: [...players.values()], swiss: [s]}, s).map(r => ({player_id: r.player_id, rank: r.rank, points: r.points, tie_break: Math.round(r.tie_break * 100) / 100, state: r.state}));
  const seedSwiss = swissAll.map(s => {
    if (Date.parse(s.starts_at) >= recentCut) return s; // full tables for the last two Thursdays
    return {...s, rounds: [], final_standings: standingsOf(s)};
  });
  const mineSwissGames = [];
  for (const s of swissAll) for (const r of s.rounds) for (const p of r.pairings) {
    const g = games.get(p.game_id);
    const recent = Date.parse(s.starts_at) >= recentCut;
    if (recent) mineSwissGames.push(g);
    else if (g.white_id === 'p-daniela' || g.black_id === 'p-daniela') mineSwissGames.push(Date.parse(g.started_at) < archiveCut ? {...g, moves: [], fen: chess.START, archived: true} : g);
  }
  const seedPuzzlesCut = Date.parse('2026-09-10T00:00:00Z');
  const seedAttempts = attempts.filter(a => Date.parse(a.at) >= seedPuzzlesCut);
  const dailyInSeed = allDaily.filter(p => p.daily_date >= '2026-09-10');
  const used = new Set(seedAttempts.map(a => a.puzzle_id));
  const puzzleIndex = new Map([...allDaily, ...poolPuzzles].map(p => [p.id, p]));
  const seedPuzzles = [...new Map([...dailyInSeed, ...[...used].map(id => puzzleIndex.get(id)), ...poolPuzzles.slice(0, 150)].map(p => [p.id, p])).values()];

  const playerList = ids => [...ids].map(id => players.get(id)).filter(Boolean);
  const account = {account_id: fixture.account_id, owner_person_id: fixture.owner_person_id, player_id: 'p-daniela', timezone: 'America/Chicago'};
  const teams = [B.team, B.team2];
  const empty = {follows: [], games: [], challenges: [], teams, swiss: [], puzzles: [], puzzle_attempts: [], studies: [], notifications: [], reminders_read: [], previews: [], activity: []};
  const idsOf = (gs, ss) => new Set(['p-daniela', ...B.members, ...B.team2.members.map(m => m.player_id), ...gs.flatMap(g => [g.white_id, g.black_id]), ...ss.flatMap(s => s.players.map(p => p.player_id))]);
  const seedGames = [...corr, ...present, ...mineSwissGames];
  const seed = {...account, players: playerList(new Set([...idsOf(seedGames, [...seedSwiss, ...upcoming]), ...follows.flatMap(f => [f.follower_id, f.followed_id])])),
    ...empty, follows, games: seedGames, swiss: [...seedSwiss, ...upcoming], puzzles: seedPuzzles, puzzle_attempts: seedAttempts, studies, notifications};

  const partitions = [];
  for (const [label, from, to] of [['2025-q1', '2025-01-01', '2025-04-01'], ['2025-q2', '2025-04-01', '2025-07-01'], ['2025-q3', '2025-07-01', '2025-10-01'], ['2025-q4', '2025-10-01', '2026-01-01'],
    ['2026-q1', '2026-01-01', '2026-04-01'], ['2026-q2', '2026-04-01', '2026-07-01'], ['2026-q3', '2026-07-01', '2026-10-01'], ['2026-q4', '2026-10-01', '2026-12-09']]) {
    const ss = swissAll.filter(s => s.starts_at.slice(0, 10) >= from && s.starts_at.slice(0, 10) < to);
    const gs = ss.flatMap(s => s.rounds.flatMap(r => r.pairings.map(p => games.get(p.game_id))));
    partitions.push({id: 'swiss-' + label, clock: B.chicago(to === '2026-12-09' ? '2026-12-09' : to, '00:00'), data: {...account, players: playerList(idsOf(gs, ss)), ...empty, swiss: ss, games: gs}});
  }
  for (const [label, from, to] of [['2025-h1', '2025-01-01', '2025-07-01'], ['2025-h2', '2025-07-01', '2026-01-01'], ['2026-h1', '2026-01-01', '2026-07-01'], ['2026-h2', '2026-07-01', '2027-01-01']]) {
    const at = attempts.filter(a => a.at.slice(0, 10) >= from && a.at.slice(0, 10) < to);
    const ps = new Map([...allDaily.filter(p => p.daily_date >= from && p.daily_date < to), ...at.map(a => puzzleIndex.get(a.puzzle_id))].map(p => [p.id, p]));
    partitions.push({id: 'puzzles-' + label, clock: label === '2026-h2' ? CLOCK : B.chicago(to, '00:00'), data: {...account, players: playerList(['p-daniela']), ...empty, teams: [], puzzles: [...ps.values()], puzzle_attempts: at}});
  }
  partitions.push({id: 'puzzle-pool', clock: CLOCK, data: {...account, players: playerList(['p-daniela']), ...empty, teams: [], puzzles: poolPuzzles}});

  // ---------- write ----------
  fs.mkdirSync(path.join(OUT, 'partitions'), {recursive: true});
  const write = (rel, v) => { const text = JSON.stringify(v) + '\n'; fs.writeFileSync(path.join(OUT, rel), text); return {file: rel, bytes: Buffer.byteLength(text), sha256: crypto.createHash('sha256').update(text).digest('hex')}; };
  const files = [write('seed.json', seed), ...partitions.map(p => ({...write('partitions/' + p.id + '.json', p.data), clock: p.clock}))];
  write('clock.json', {virtual_now: CLOCK, partitions: Object.fromEntries(partitions.map(p => [p.id, p.clock]))});

  // ---------- coverage (whole dataset, America/Chicago months) ----------
  const local = iso => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Chicago', year: 'numeric', month: '2-digit'}).format(new Date(iso));
  const cov = {};
  const add = (kind, when, label, source) => { const m = local(when); const row = ((cov[kind] ||= {})[m] ||= {real: 0, mixed: 0, synthetic: 0, sources: {}}); row[label]++; row.sources[source] = (row.sources[source] || 0) + 1; };
  for (const g of [...corr, ...present]) add('correspondence_games', g.started_at, g.provenance.label, g.provenance.source_id);
  for (const s of [...swissAll, ...upcoming]) add('swiss_events', s.starts_at, s.provenance.label, s.provenance.source_id);
  for (const g of B.allGames.filter(g => g.kind === 'swiss')) add('swiss_games', g.started_at, g.provenance.label, g.provenance.source_id);
  for (const p of allDaily) add('daily_puzzles', p.daily_date + 'T12:00:00Z', p.provenance.label, p.provenance.source_id);
  for (const a of attempts) add('puzzle_attempts', a.at, 'synthetic', 'kingsrow-synthetic');
  for (const f of follows) add('follows', f.created_at, 'synthetic', 'kingsrow-synthetic');
  for (const s of studies) for (const c of s.chapters) add('study_chapters', c.created_at, c.source_game_id ? 'mixed' : 'synthetic', c.source_game_id ? 'kingsrow-from-games' : 'kingsrow-synthetic');
  const window = []; for (const m of B.months) window.push(m);
  const coverage = {counting_zone: 'America/Chicago', window: ['2025-01-01', '2026-12-31'], kinds: Object.fromEntries(Object.entries(cov).map(([k, rows]) => [k, {
    months: Object.fromEntries(window.map(m => [m, rows[m] || {real: 0, mixed: 0, synthetic: 0, sources: {}}])),
    gaps: window.filter(m => !rows[m] || !(rows[m].real + rows[m].mixed + rows[m].synthetic)), distinct_dates: null}]))};
  write('coverage.json', coverage);

  const manifest = {schema: 'kingsrow.dataset-manifest.v1', built_at: new Date().toISOString().slice(0, 10), collected_at: B.collectedAt, counting_zone: 'America/Chicago', seed_clock: CLOCK,
    license_record: {source: 'https://database.lichess.org/', checked: '2026-12-11', text: 'Database exports are released under the Creative Commons CC0 license'},
    sources: [...B.sources, {source_id: 'lichess-puzzles', url: 'https://database.lichess.org/lichess_db_puzzle.csv.zst', license: 'CC0-1.0', daily_date_column: hasDaily, last_daily_date: lastDaily, ...fileFacts(path.join(B.RAW, 'lichess_db_puzzle.csv.zst'))},
      {source_id: 'kingsrow-cast', kind: 'synthetic', description: 'Fictional players, teams and follows'}, {source_id: 'kingsrow-fixture', kind: 'synthetic', description: 'Present-day example objects (Dec 2026)'}],
    selection: {correspondence: '6 games per source month (3 date-shifted for 2026-12) with Termination Normal or Time forfeit, 20-55 moves, one side rated 1550-1850 (becomes Daniela)',
      swiss: 'one complete real rapid event (5-9 rounds, 8-29 players) per Thursday 2025-01-02..2026-12-03 and one blitz event per Thursday 2026-10-01..2026-12-03, from the same source month; Daniela takes a participant rated 1550-1850 who played every round on 85% of Thursdays',
      puzzles: 'all daily puzzles dated 2025-01-01..2026-12-31, then dates without one are filled from a 2,000-puzzle pool stratified by rating band and first theme (label mixed)'},
    counts: {correspondence_games: corr.length, swiss_events: swissAll.length, swiss_games: B.allGames.filter(g => g.kind === 'swiss').length, daily_puzzles: allDaily.length, pool_puzzles: poolPuzzles.length,
      attempts: attempts.length, studies: studies.length, chapters: studies.reduce((n, s) => n + s.chapters.length, 0), players: players.size},
    excluded: B.excluded, files, provenance_map: {path: 'local only', sha256: null}};
  const map = JSON.stringify(B.provenance);
  fs.writeFileSync(path.join(B.RAW, 'provenance-map.json'), map);
  manifest.provenance_map.sha256 = crypto.createHash('sha256').update(map).digest('hex');
  write('manifest.json', manifest);
  for (const f of files) if (f.bytes > LIMIT) console.error('TOO LARGE: ' + f.file + ' ' + f.bytes);
  console.log(JSON.stringify({counts: manifest.counts, files: files.map(f => f.file + ' ' + (f.bytes / 1048576).toFixed(2) + ' MiB'), excluded: B.excluded.length}, null, 1));
}

function fileFacts(file) {
  if (!fs.existsSync(file)) return {};
  return {bytes: fs.statSync(file).size, sha256: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')};
}

function altMove(p) {
  // A plausible wrong first move: any other legal move in the puzzle position.
  const b = chess.board(p.fen); chess.tryMove(b, p.moves[0]);
  const m = b.moves({verbose: true}).map(x => chess.toUci(x)).find(u => u !== p.moves[1]);
  return m || p.moves[1];
}

module.exports = {main};
