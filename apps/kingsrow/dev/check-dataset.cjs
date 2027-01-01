#!/usr/bin/env node
'use strict';
// Full consistency check of a seed: replays every game, puzzle and study chapter with
// the rules library and checks what per-call validation cannot afford (proposal §4).
// usage: node dev/check-dataset.cjs [seed.json ...]   (default fixtures/smoke.json)
const fs = require('node:fs'), path = require('node:path');
const chess = require('../src/chesslib.cjs');
const {RULES, DAY} = require('../src/common.cjs');
const model = require('../src/model.cjs');
const d = require('../src/domain.cjs');
const LIMIT = 1.8 * 1024 * 1024;
const seedValid = require('../tests/schema-validator.cjs').compile(require('../schemas/seed.schema.json'), path.join(__dirname, '../schemas'));

function check(file) {
  const text = fs.readFileSync(file, 'utf8'), data = JSON.parse(text), problems = [];
  const bad = (id, msg) => problems.push(id + ': ' + msg);
  if (Buffer.byteLength(text) > LIMIT) bad(path.basename(file), 'size ' + Buffer.byteLength(text) + ' exceeds 1.8 MiB');
  const binding = {people: [{person_id: data.owner_person_id}], accounts: [{app_id: 'kingsrow', account_id: data.account_id, owner_person_id: data.owner_person_id}], objects: {}};
  if (!seedValid(data)) bad('seed', 'does not match schemas/seed.schema.json');
  try { model.validateSeed({app_id: 'kingsrow', binding}, data); } catch (e) { bad('seed', e.message); }
  for (const g of data.games) {
    if (g.archived) continue; // a seed from elsewhere may leave out a game's moves; the delivered files do not
    let replay;
    try { replay = chess.replay(null, g.moves); } catch (e) { bad(g.id, e.message); continue; }
    if (replay.chess.fen() !== g.fen) bad(g.id, 'stored FEN differs from the replay');
    const end = chess.outcome(replay.chess);
    if (['mate', 'stalemate'].includes(g.status) && (!end || end.status !== g.status)) bad(g.id, 'status ' + g.status + ' does not match the final position');
    if (end && end.status === 'mate' && g.status !== 'mate') bad(g.id, 'final position is mate but status is ' + g.status);
    if (g.status === 'mate' && g.winner !== end?.winner) bad(g.id, 'mate winner mismatch');
    if (!d.isOngoing(g) && g.result !== (g.status === 'aborted' ? '*' : g.winner === 'white' ? '1-0' : g.winner === 'black' ? '0-1' : '1/2-1/2')) bad(g.id, 'result does not match winner');
    if (g.kind === 'correspondence') {
      let previous = Date.parse(g.started_at);
      for (const [i, t] of g.move_times.entries()) {
        const at = Date.parse(t);
        if (at - previous > g.days_per_move * DAY + 1000) bad(g.id, 'ply ' + (i + 1) + ' played after its deadline');
        previous = at;
      }
      if (g.status === 'outoftime' && g.ended_at && Math.abs(Date.parse(g.ended_at) - (previous + g.days_per_move * DAY)) > 1000) bad(g.id, 'outoftime ended_at is not the deadline');
      if (!d.isOngoing(g) && g.ended_at && Date.parse(g.ended_at) < previous) bad(g.id, 'move after the game ended');
    }
  }
  for (const s of data.swiss) {
    if (s.final_standings) continue;
    const games = new Map(data.games.map(g => [g.id, g]));
    for (const r of s.rounds) for (const p of r.pairings) {
      const g = games.get(p.game_id);
      if (!g) { bad(s.id, 'missing game ' + p.game_id); continue; }
      if (g.white_id !== p.white || g.black_id !== p.black || g.swiss_id !== s.id || g.round !== r.n) bad(s.id, 'pairing ' + p.game_id + ' disagrees with its game');
    }
  }
  for (const p of data.puzzles) {
    const b = chess.board(p.fen);
    for (const m of p.moves) if (!chess.tryMove(b, m)) { bad(p.id, 'illegal solution move ' + m); break; }
  }
  for (const s of data.studies) for (const c of s.chapters) { try { chess.pgnPositions(c.pgn); } catch { bad(c.id, 'PGN does not parse'); } }
  return {file: path.relative(process.cwd(), file), bytes: Buffer.byteLength(text), games: data.games.length, puzzles: data.puzzles.length, problems};
}

const files = process.argv.slice(2).length ? process.argv.slice(2) : [path.join(__dirname, '../fixtures/smoke.json')];
let failed = false;
for (const f of files) {
  const r = check(f);
  failed ||= r.problems.length > 0;
  console.log(JSON.stringify({...r, problems: r.problems.slice(0, 20), problem_count: r.problems.length}));
}
process.exitCode = failed ? 1 : 0;
