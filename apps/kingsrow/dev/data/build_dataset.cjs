#!/usr/bin/env node
'use strict';
// Builds the delivery dataset from the local raw extracts (dev/data/collect_all.sh):
//   data/evaluation/seed.json          default seed, clock 2026-12-09T20:00-06:00
//   data/evaluation/partitions/*.json  self-contained, separately loadable seeds
//   data/evaluation/{clock,manifest,coverage}.json
//   RAW/provenance-map.json            source ID -> Kingsrow ID (local only)
// usage: node dev/data/build_dataset.cjs [RAW]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), {execFileSync} = require('node:child_process');
const chess = require('../../src/chesslib.cjs');
const glicko = require('../../src/glicko.cjs');
const {readPgn} = require('./pgn.cjs');
const fixture = require('../../fixtures/smoke.json');

const APP = path.resolve(__dirname, '../..');
const RAW = path.resolve(process.argv[2] || path.join(APP, '../../.artifacts/kingsrow-raw'));
const OUT = path.join(APP, 'data/evaluation');
const CLOCK = '2026-12-09T20:00:00-06:00';
const DAY = 86400000, H = 3600000;
const months = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
const sourceMonths = months.filter(m => m !== '2026-12' && fs.existsSync(path.join(RAW, `stats-${m}.json`)));

// ---------- deterministic helpers ----------
const hash = s => crypto.createHash('sha256').update(String(s)).digest();
const rnd = s => hash(s).readUInt32BE(0) / 2 ** 32;
const pick = (arr, s) => arr[Math.floor(rnd(s) * arr.length)];
function chicago(dateIso, hm) {
  const probe = new Date(dateIso + 'T18:00:00Z');
  const off = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Chicago', timeZoneName: 'shortOffset'}).formatToParts(probe).find(p => p.type === 'timeZoneName').value;
  const h = Number(off.replace('GMT', '')) || 0;
  return `${dateIso}T${hm}:00${h < 0 ? '-' : '+'}${String(Math.abs(h)).padStart(2, '0')}:00`;
}
function iso(msValue, like = '-06:00') {
  const off = like.match(/([+-])(\d{2}):(\d{2})$/), sign = off[1] === '-' ? -1 : 1, mins = sign * (Number(off[2]) * 60 + Number(off[3]));
  return new Date(msValue + mins * 60000).toISOString().slice(0, 19) + off[0];
}
function chicagoMs(msValue) {
  // ISO in America/Chicago with the offset in force at that instant.
  const probe = new Date(msValue);
  const off = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Chicago', timeZoneName: 'shortOffset'}).formatToParts(probe).find(p => p.type === 'timeZoneName').value;
  const h = Number(off.replace('GMT', '')) || 0;
  return iso(msValue, (h < 0 ? '-' : '+') + String(Math.abs(h)).padStart(2, '0') + ':00');
}
const thursdays = (from, to) => { const out = []; for (let t = Date.parse(from + 'T12:00:00Z'); t <= Date.parse(to + 'T12:00:00Z'); t += 7 * DAY) out.push(new Date(t).toISOString().slice(0, 10)); return out; };

// ---------- names ----------
const FIRST = ['Amara', 'Bastian', 'Celia', 'Dmitri', 'Esme', 'Farid', 'Greta', 'Hiro', 'Ilse', 'Jarek', 'Kalani', 'Leona', 'Mateo', 'Nadia', 'Osric', 'Priya', 'Quentin', 'Rosa', 'Soren', 'Talia',
  'Ulrich', 'Vera', 'Wes', 'Ximena', 'Yusuf', 'Zora', 'Anika', 'Bruno', 'Cyrus', 'Delphine', 'Emil', 'Fiona', 'Gustavo', 'Hana', 'Ivo', 'Juno', 'Kasper', 'Lucia', 'Milo', 'Noor', 'Pavel', 'Renata',
  'Silas', 'Tamsin', 'Uma', 'Viktor', 'Willa', 'Yara', 'Arjun', 'Beatriz', 'Corin', 'Dalia', 'Ezra', 'Freya', 'Gideon', 'Helga', 'Imran', 'Jonas', 'Keira', 'Lorenzo'];
const LAST = ['Abernathy', 'Bergstrom', 'Calloway', 'Dresner', 'Eastwick', 'Farrow', 'Garnier', 'Holloway', 'Ibarra', 'Jansen', 'Kowal', 'Lindgren', 'Marchetti', 'Novak', 'Oyelaran', 'Prescott',
  'Quist', 'Rasmussen', 'Sandoval', 'Thorne', 'Underhill', 'Varga', 'Whitlock', 'Yamada', 'Zielinski', 'Achterberg', 'Brennan', 'Castellano', 'Delacroix', 'Ekwueme', 'Fairbanks', 'Grimaldi'];
const RESERVED = new Set(fixture.players.map(p => p.display_name));
let nameIndex = 0;
function freshName() {
  for (;;) {
    const n = FIRST[nameIndex % FIRST.length] + ' ' + LAST[Math.floor(nameIndex / FIRST.length * 7 + nameIndex) % LAST.length];
    nameIndex++;
    if (!RESERVED.has(n)) { RESERVED.add(n); return n; }
  }
}

// ---------- cast ----------
const base = Object.fromEntries(fixture.players.map(p => [p.id, structuredClone(p)]));
const players = new Map(Object.entries(base));
const startRatings = {'p-daniela': {correspondence: 1650, rapid: 1640, blitz: 1580, puzzle: 1760}, 'p-marek': {correspondence: 1690, rapid: 1700}, 'p-jonah': {correspondence: 1180, rapid: 1150}};
for (const p of players.values()) for (const perf of Object.keys(p.ratings)) {
  const r = startRatings[p.id]?.[perf];
  p.ratings[perf] = r ? {rating: r, rd: 80, vol: 0.06, games: 20} : p.ratings[perf] ? {rating: p.ratings[perf].rating - 40, rd: 90, vol: 0.06, games: 10} : null;
}
function addPlayer(prefix, rating, perf) {
  const id = prefix + '-' + String(players.size + 1).padStart(3, '0');
  const p = {id, display_name: freshName(), person_id: null, title: null, bio: '', joined_at: '2022-06-01T12:00:00-05:00', challenge_pref: pick(['everyone', 'everyone', 'everyone', 'friends'], id),
    ratings: {correspondence: null, rapid: null, blitz: null, puzzle: null}};
  p.ratings[perf] = {rating, rd: 90, vol: 0.06, games: 15};
  players.set(id, p);
  return p;
}
const followed = ['p-marek', 'p-jonah', 'p-ines', 'p-tomas', 'p-wendell'];
for (let i = 0; i < 7; i++) followed.push(addPlayer('p-c', 1500 + i * 60, 'correspondence').id);
const corrPool = followed.filter(id => !['p-marek', 'p-jonah'].includes(id));
const team = structuredClone(fixture.teams[0]);
const members = team.members.map(m => m.player_id);
while (members.length < 30) { const p = addPlayer('p-h', 1350 + members.length * 25, 'rapid'); members.push(p.id); team.members.push({player_id: p.id, status: 'member', since: '2024-09-05T19:00:00-05:00'}); }
const team2 = {id: 't-lakeshore', name: 'Lakeshore Correspondence Club', description: 'Slow chess by email-era rules: one move a day, no engines, long post-mortems.', leaders: ['p-marek'],
  created_at: '2019-04-02T20:00:00-05:00', members: [{player_id: 'p-marek', status: 'member', since: '2019-04-02T20:00:00-05:00'}, {player_id: 'p-daniela', status: 'member', since: '2025-02-11T21:40:00-06:00'},
    // The correspondence club grows during the window: one new member about every three months.
    ...followed.slice(5).map((id, i) => ({player_id: id, status: 'member', since: chicagoMs(Date.parse('2025-03-20T02:00:00Z') + i * 91 * DAY + Math.floor(rnd('lk' + id) * 20) * DAY)})),
    {player_id: 'p-wendell', status: 'left', since: '2026-04-07T19:15:00-05:00'}, {player_id: 'p-ines', status: 'requested', since: '2026-12-02T08:30:00-06:00'}]};

// ---------- sources ----------
const sources = [], provenance = [], labels = {real: 0, mixed: 0, synthetic: 0};
const coverage = {}; // kind -> month -> {label: n}
const count = (kind, when, label) => { const m = when.slice(0, 7); ((coverage[kind] ||= {})[m] ||= {real: 0, mixed: 0, synthetic: 0})[label]++; labels[label]++; };
for (const m of sourceMonths) {
  const stats = JSON.parse(fs.readFileSync(path.join(RAW, `stats-${m}.json`), 'utf8'));
  sources.push({source_id: 'lichess-db-' + m, month: m, url: `https://database.lichess.org/standard/lichess_db_standard_rated_${m}.pgn.zst`, license: 'CC0-1.0',
    bytes_requested: stats.compressed_bytes_requested, games_scanned: stats.games_scanned, first_utc: stats.first_utc, last_utc: stats.last_utc,
    extracts: {['corr-' + m + '.pgn']: stats['corr-' + m + '.pgn'], ['swiss-' + m + '.pgn']: stats['swiss-' + m + '.pgn']}});
}
const collectedAt = fs.existsSync(path.join(RAW, 'collected_at.txt')) ? fs.readFileSync(path.join(RAW, 'collected_at.txt'), 'utf8').trim() : null;

// ---------- Swiss reconstruction ----------
function clockOf(tc) { const [l, i] = tc.split('+').map(Number); return {limit_s: l, increment_s: i}; }
function category(c) { const est = c.limit_s + 40 * c.increment_s; return est < 180 ? 'bullet' : est < 480 ? 'blitz' : est < 1500 ? 'rapid' : 'classical'; }
function reconstruct(month) {
  const games = readPgn(path.join(RAW, `swiss-${month}.pgn`));
  const lastStart = Math.max(...games.map(g => g.start));
  const byEvent = new Map();
  for (const g of games) { const id = g.headers.Event.split('/swiss/')[1]; if (!byEvent.has(id)) byEvent.set(id, []); byEvent.get(id).push(g); }
  const events = [];
  for (const [sid, list] of byEvent) {
    const clock = clockOf(list[0].headers.TimeControl), cat = category(clock);
    if (!['rapid', 'blitz'].includes(cat) || list.some(g => g.headers.TimeControl !== list[0].headers.TimeControl)) continue;
    if (list.some(g => !['Normal', 'Time forfeit'].includes(g.headers.Termination))) continue;
    list.sort((a, b) => a.start - b.start);
    const rounds = [];
    for (const g of list) { const r = rounds[rounds.length - 1]; if (!r || g.start - r.start > 120000) rounds.push({start: g.start, games: [g]}); else r.games.push(g); }
    const ids = new Set(list.flatMap(g => [g.headers.White, g.headers.Black]));
    const okRounds = rounds.every(r => { const seen = new Set(); return r.games.every(g => !seen.has(g.headers.White) && seen.add(g.headers.White) && !seen.has(g.headers.Black) && seen.add(g.headers.Black)); });
    if (!okRounds || rounds.length < 5 || rounds.length > 9 || ids.size < 8 || ids.size > 29) continue;
    if (lastStart - rounds[rounds.length - 1].start < 60 * 60000) continue; // may be truncated by the stream
    const elo = new Map();
    for (const g of list) { elo.set(g.headers.White, Number(g.headers.WhiteElo) || 1500); elo.set(g.headers.Black, Number(g.headers.BlackElo) || 1500); }
    const everyRound = [...ids].filter(u => rounds.every(r => r.games.some(g => g.headers.White === u || g.headers.Black === u)));
    // Daniela takes a 1550-1850 participant from the middle of the field (rating percentile
    // 0.25-0.75), so her expected score is near 50% and her recomputed rating stays near her own.
    const pct = u => [...ids].filter(v => v !== u && elo.get(v) < elo.get(u)).length / (ids.size - 1);
    const daniela = everyRound.filter(u => elo.get(u) >= 1550 && elo.get(u) <= 1850 && Math.abs(pct(u) - 0.5) <= 0.25)
      .sort((a, b) => Math.abs(pct(a) - 0.5) - Math.abs(pct(b) - 0.5) || a.localeCompare(b))[0] || null;
    events.push({sid, month, cat, clock, rounds, players: [...ids], elo, daniela});
  }
  return events.sort((a, b) => a.sid.localeCompare(b.sid));
}

// ---------- games ----------
const opening = h => /^[A-E]\d\d$/.test(h.ECO || '') && h.Opening && h.Opening !== '?' ? {eco: h.ECO, name: h.Opening.slice(0, 120)} : null;
function replaySans(sans, id) {
  const b = chess.board(), ucis = [];
  for (const san of sans) { const m = chess.tryMove(b, san); if (!m) throw Error('illegal ' + san + ' in ' + id); ucis.push(chess.toUci(m)); }
  return {ucis, board: b};
}
function finalStatus(h, board) {
  const winner = h.Result === '1-0' ? 'white' : h.Result === '0-1' ? 'black' : null;
  if (h.Termination === 'Time forfeit') return {status: 'outoftime', winner};
  const end = chess.outcome(board);
  if (end) return end;
  return winner ? {status: 'resign', winner} : {status: 'draw', winner: null};
}
const allGames = [], excluded = [];
const rateQueue = []; // {at, game}

function buildSwiss(events, perf, slots, playsShare) {
  const out = [];
  events = events.slice();
  for (const day of slots) {
    const month = day.slice(0, 7);
    const sourceMonth = month === '2026-12' ? '2026-11' : month;
    let plays = perf === 'rapid' && rnd('plays' + day) < playsShare;
    // Daniela skips a Thursday when no event of the month has a participant she can take.
    if (plays && !events.some(e => e.month === sourceMonth && !e.used && e.daniela)) { plays = false; excluded.push({kind: 'swiss_note', reason: 'Daniela sits out: no matching participant', day}); }
    const open = events.filter(e => e.month === sourceMonth && !e.used);
    // Weeks without Daniela use events she could not join first, keeping the others for her.
    const ev = plays ? open.find(e => e.daniela) : (open.find(e => !e.daniela) || open[0]);
    if (!ev) { excluded.push({kind: 'swiss', reason: 'no complete ' + perf + ' event left in ' + sourceMonth, day}); continue; }
    ev.used = true;
    const startsAt = chicago(day, perf === 'rapid' ? '19:00' : '21:00');
    const t0 = ev.rounds[0].start, startMs = Date.parse(startsAt);
    // Real participants -> team members by rating order; Daniela takes her matched participant.
    const order = ev.players.filter(u => !(plays && u === ev.daniela)).sort((a, b) => ev.elo.get(b) - ev.elo.get(a));
    const pool = members.filter(id => id !== 'p-daniela').sort((a, b) => (players.get(b).ratings[perf]?.rating || 1500) - (players.get(a).ratings[perf]?.rating || 1500));
    // Spread the field over the whole cast by rating percentile, so a mid-field participant
    // becomes a mid-cast member whatever the field size.
    const map = new Map(order.map((u, i) => [u, pool[Math.floor((i + 0.5) * pool.length / order.length)]]));
    if (plays) map.set(ev.daniela, 'p-daniela');
    const id = 'sw-' + perf + '-' + day.replace(/-/g, '').slice(2);
    const s = {id, team_id: 't-halsted', name: 'Halsted Thursday ' + (perf === 'rapid' ? 'Rapid' : 'Blitz'), perf, rated: true, clock: ev.clock, nb_rounds: ev.rounds.length, starts_at: startsAt,
      round_interval_s: 60, created_at: iso(startMs - 6 * DAY, startsAt), conditions: {min_rated_games: null, min_rating: null, max_rating: null},
      players: [...map.values()].map(pid => ({player_id: pid, state: 'active', joined_at: iso(startMs - DAY, startsAt), rating: 1500})), rounds: [], finished_at: null, final_standings: null,
      provenance: {label: 'mixed', source_id: 'lichess-db-' + sourceMonth, changed_fields: ['players', 'name', 'starts_at', 'ratings'], date_shifted_from: null}};
    ev.rounds.forEach((r, i) => {
      const at = iso(startMs + (r.start - t0), startsAt);
      const pairings = [];
      r.games.forEach((g, k) => {
        const gid = id + '-r' + (i + 1) + '-' + (k + 1);
        let replay;
        try { replay = replaySans(g.sans, gid); } catch (e) { excluded.push({kind: 'swiss_game', id: gid, reason: e.message}); }
        const fs2 = replay ? finalStatus(g.headers, replay.board) : {status: 'draw', winner: null};
        const w = map.get(g.headers.White), b = map.get(g.headers.Black);
        const game = {id: gid, kind: 'swiss', rated: true, perf, white_id: w, black_id: b, white_rating: 1500, black_rating: 1500, white_diff: null, black_diff: null,
          days_per_move: null, clock: ev.clock, assistance: 'none', created_at: at, started_at: at, ended_at: iso(startMs + (r.start - t0) + 25 * 60000, startsAt),
          swiss_id: id, round: i + 1, challenge_id: null, opening: opening(g.headers),
          moves: replay ? replay.ucis : [], move_times: [], fen: replay ? replay.board.fen() : chess.START, status: fs2.status, result: g.headers.Result,
          winner: fs2.winner, termination: g.headers.Termination, draw_offer: null, rev: 1, archived: false,
          provenance: {label: 'mixed', source_id: 'lichess-db-' + sourceMonth, changed_fields: ['players', 'ratings', 'started_at'], date_shifted_from: sourceMonth === month ? null : sourceMonth + '-01'}};
        if (g.headers.Result === '1/2-1/2' && fs2.winner) game.winner = null;
        allGames.push(game); rateQueue.push({at: Date.parse(game.ended_at), game});
        provenance.push({source: 'lichess-db-' + sourceMonth, source_event: ev.sid, source_game: g.headers.Site, kingsrow_id: gid});
        pairings.push({game_id: gid, white: w, black: b});
      });
      // A single unpaired player in a round with an odd field is a bye; others are absent.
      const inRound = new Set(pairings.flatMap(x => [x.white, x.black]));
      const missing = [...map.values()].filter(pid => !inRound.has(pid));
      const byes = missing.length === 1 && map.size % 2 === 1 ? missing : [];
      s.rounds.push({n: i + 1, started_at: at, pairings, byes});
    });
    s.finished_at = s.rounds.length ? iso(Date.parse(s.rounds[s.rounds.length - 1].started_at) + 40 * 60000, startsAt) : null;
    provenance.push({source: 'lichess-db-' + sourceMonth, source_event: ev.sid, kingsrow_id: id});
    out.push(s);
  }
  return out;
}

// ---------- correspondence ----------
function buildCorrespondence() {
  const out = [], counters = {};
  const marekMonths = new Set(['2025-02', '2025-05', '2025-08', '2025-11', '2026-02', '2026-05', '2026-08', '2026-10']);
  const jonahMonths = new Set(['2026-04', '2026-07', '2026-09']);
  for (const month of months) {
    const shifted = month === '2026-12', sourceMonth = shifted ? '2026-11' : month;
    const pool = readPgn(path.join(RAW, `corr-${sourceMonth}.pgn`)).filter(g => g.sans.length >= 40 && g.sans.length <= (shifted ? 60 : 110));
    const want = shifted ? 3 : 6;
    const candidates = pool.map(g => {
      const we = Number(g.headers.WhiteElo), be = Number(g.headers.BlackElo);
      const side = we >= 1550 && we <= 1850 ? 'white' : be >= 1550 && be <= 1850 ? 'black' : null;
      return side ? {g, side} : null;
    }).filter(Boolean).sort((a, b) => rnd(a.g.headers.Site) - rnd(b.g.headers.Site));
    const used = new Set();
    for (let k = 0; k < want && candidates.length; k++) {
      const c = candidates.find(x => !used.has(x.g.headers.Site)); if (!c) break; used.add(c.g.headers.Site);
      let opp = k === 0 && marekMonths.has(month) ? 'p-marek' : k === 1 && jonahMonths.has(month) ? 'p-jonah' : pick(corrPool, month + k);
      const casual = opp === 'p-jonah';
      counters[opp] = (counters[opp] || 0) + 1;
      const id = opp === 'p-marek' ? 'g-marek-' + String(counters[opp]).padStart(2, '0') : opp === 'p-jonah' ? 'g-jonah-' + String(counters[opp]).padStart(2, '0') : 'g-' + opp.slice(2) + '-' + String(counters[opp]).padStart(2, '0');
      let replay;
      try { replay = replaySans(c.g.sans, id); } catch (e) { excluded.push({kind: 'correspondence', id, reason: e.message}); counters[opp]--; continue; }
      const days = opp === 'p-marek' ? 3 : opp === 'p-jonah' ? 5 : pick([1, 2, 3, 3, 5, 7], id);
      const shiftDays = shifted ? 1 + k * 2 : 0;
      const start = c.g.start + shiftDays * 30 * DAY / 30 + (shifted ? 30 * DAY : 0);
      const status = finalStatus(c.g.headers, replay.board);
      // Move times: drawn inside each move's deadline; a time forfeit ends exactly at the deadline.
      const end = Math.min(Date.parse(CLOCK) - 6 * H, start + (shifted ? 7 * DAY : 30 * DAY));
      const n = replay.ucis.length, budget = (end - start) * (status.status === 'outoftime' ? 0.6 : 0.95);
      const gaps = replay.ucis.map((_, i) => 0.2 + rnd(id + ':' + i));
      const scale = Math.min(days * DAY * 0.9 / Math.max(...gaps), budget / gaps.reduce((a, b) => a + b, 0));
      const times = []; let t = start;
      for (const gp of gaps) { t += Math.max(60000, Math.round(gp * scale)); times.push(t); }
      const last = times[times.length - 1];
      const endedAt = status.status === 'outoftime' ? last + days * DAY : status.status === 'resign' ? last + Math.round(rnd(id + 'r') * 6 * H) : last;
      const daniWhite = c.side === 'white';
      const game = {id, kind: 'correspondence', rated: !casual, perf: 'correspondence', white_id: daniWhite ? 'p-daniela' : opp, black_id: daniWhite ? opp : 'p-daniela',
        white_rating: 1500, black_rating: 1500, white_diff: null, black_diff: null, days_per_move: days, clock: null, assistance: casual ? 'allowed' : 'none',
        created_at: chicagoMs(start - 2 * H), started_at: chicagoMs(start), ended_at: chicagoMs(endedAt), swiss_id: null, round: null, challenge_id: null,
        opening: opening(c.g.headers), moves: replay.ucis, move_times: times.map(chicagoMs), fen: replay.board.fen(),
        status: status.status, result: c.g.headers.Result, winner: c.g.headers.Result === '1/2-1/2' ? null : status.winner, termination: c.g.headers.Termination, draw_offer: null, rev: 1, archived: false,
        provenance: {label: 'mixed', source_id: 'lichess-db-' + sourceMonth, changed_fields: ['players', 'ratings', 'days_per_move', 'move_times', ...(casual ? ['rated', 'assistance'] : []), ...(shifted ? ['started_at'] : [])],
          date_shifted_from: shifted ? new Date(c.g.start).toISOString().slice(0, 10) : null}};
      out.push(game); allGames.push(game); rateQueue.push({at: endedAt, game});
      provenance.push({source: 'lichess-db-' + sourceMonth, source_game: c.g.headers.Site, kingsrow_id: id});
    }
  }
  return out;
}

// ---------- puzzles ----------
const puzzleGameUrl = new Map();
// Whole-database counts, for the evidence: rows, pool candidates, rows per theme and per 200-point rating band.
const puzzleDb = {rows: 0, pool_candidates: 0, by_theme: {}, by_rating_band: {}};
function buildPuzzles() {
  const file = path.join(RAW, 'lichess_db_puzzle.csv.zst');
  if (!fs.existsSync(file)) return {daily: [], pool: [], hasDaily: false};
  // The decompressed CSV exceeds Node's string limit, so lines are cut from the byte buffer.
  const buf = execFileSync('zstd', ['-dc', file], {maxBuffer: 2 ** 31 - 1});
  const lines = {length: 0, at: []};
  for (let start = 0; start < buf.length;) { let end = buf.indexOf(10, start); if (end < 0) end = buf.length; lines.at.push(start, end); start = end + 1; }
  lines.length = lines.at.length / 2;
  const line = i => buf.toString('utf8', lines.at[2 * i], lines.at[2 * i + 1]);
  const header = line(0).split(',');
  const col = name => header.indexOf(name);
  const iDaily = col('DailyDate');
  const daily = [], strata = new Map(), dailyDays = new Set();
  for (let i = 1; i < lines.length; i++) {
    const text = line(i);
    if (!text) continue;
    const f = text.split(',');
    puzzleDb.rows++;
    for (const t of f[col('Themes')].split(' ')) if (t) puzzleDb.by_theme[t] = (puzzleDb.by_theme[t] || 0) + 1;
    const band = Math.floor(Number(f[col('Rating')]) / 200) * 200;
    puzzleDb.by_rating_band[band] = (puzzleDb.by_rating_band[band] || 0) + 1;
    const row = {id: f[col('PuzzleId')], fen: f[col('FEN')], moves: f[col('Moves')].split(' '), rating: Number(f[col('Rating')]), rd: Number(f[col('RatingDeviation')]),
      popularity: Number(f[col('Popularity')]), nb_plays: Number(f[col('NbPlays')]), themes: f[col('Themes')].split(' ').filter(Boolean).slice(0, 30),
      opening_tags: (f[col('OpeningTags')] || '').split(' ').filter(Boolean).slice(0, 10).map(t => t.replace(/_/g, ' ')), daily_date: null};
    // DailyDate is the epoch time (ms) at which Lichess made it the daily puzzle; its UTC date is used.
    const stamp = iDaily >= 0 && f[iDaily] ? Number(f[iDaily]) : NaN;
    if (Number.isFinite(stamp)) {
      const day = new Date(stamp).toISOString().slice(0, 10);
      if (day >= '2025-01-01' && day <= '2026-12-31' && !dailyDays.has(day)) { dailyDays.add(day); row.daily_date = day; daily.push(row); puzzleGameUrl.set(row.id, f[col('GameUrl')]); continue; }
    }
    if (row.nb_plays < 1000 || row.popularity < 80 || row.moves.length > 8) continue;
    puzzleDb.pool_candidates++;
    const key = Math.floor(row.rating / 200) + ':' + row.themes.filter(t => !['short', 'long', 'veryLong', 'oneMove', 'middlegame', 'endgame', 'opening', 'advantage', 'crushing'].includes(t))[0];
    const r = rnd(row.id), list = strata.get(key) || [];
    // The source game link stays in the local provenance map, never in a record.
    if (list.length < 6) { list.push([r, row]); puzzleGameUrl.set(row.id, f[col('GameUrl')]); } else { list.sort((a, b) => a[0] - b[0]); if (r < list[5][0]) { list[5] = [r, row]; puzzleGameUrl.set(row.id, f[col('GameUrl')]); } }
    strata.set(key, list);
  }
  const pool = [...strata.values()].flat().sort((a, b) => a[0] - b[0]).slice(0, 2000).map(x => x[1]);
  return {daily, pool, hasDaily: iDaily >= 0};
}

// ---------- ratings in date order ----------
function rateAll() {
  rateQueue.sort((a, b) => a.at - b.at);
  for (const {game} of rateQueue) {
    const w = players.get(game.white_id), b = players.get(game.black_id);
    const rw = w.ratings[game.perf] || {...glicko.DEFAULT}, rb = b.ratings[game.perf] || {...glicko.DEFAULT};
    game.white_rating = Math.round(rw.rating); game.black_rating = Math.round(rb.rating);
    if (!game.rated || ['started', 'playing'].includes(game.status)) continue;
    const score = game.winner === 'white' ? 1 : game.winner === 'black' ? 0 : 0.5;
    const nw = glicko.update(rw, rb, score), nb = glicko.update(rb, rw, 1 - score);
    game.white_diff = Math.round(nw.rating) - Math.round(rw.rating); game.black_diff = Math.round(nb.rating) - Math.round(rb.rating);
    w.ratings[game.perf] = nw; b.ratings[game.perf] = nb;
  }
}

module.exports = {reconstruct, buildSwiss, buildCorrespondence, buildPuzzles, rateAll, thursdays, chicago, chicagoMs, iso, rnd, pick, months, sourceMonths, players, team, team2, followed, members,
  allGames, excluded, provenance, sources, coverage, count, labels, collectedAt, puzzleGameUrl, puzzleDb, RAW, OUT, CLOCK, DAY, H};
if (require.main === module) require('./write_dataset.cjs').main();
