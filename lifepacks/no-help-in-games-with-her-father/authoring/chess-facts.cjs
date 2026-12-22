#!/usr/bin/env node
'use strict';
// Checks the chess that the plan and the records of this task state. It needs nothing but Node.js.
//
//   node lifepacks/no-help-in-games-with-her-father/authoring/chess-facts.cjs
//
// Four parts:
//   1. Replay. Every line in the records and in the plan is played out with the package's own move generator
//      (chess.cjs): the scores in Notes, the lines of the "League prep" notes, Baba's moves as they arrive, the
//      lines her three opening messages give, and the lines the reference solution writes.
//   2. King and pawn against king, solved in full. Every position with a white king, a white pawn and a black
//      king is worked out backwards from the positions in which the pawn queens safely. This gives the result
//      of the ending of session 1 exactly: 1.Kd6 wins, and the other five legal moves draw.
//   3. A short search on the fourth and fifth moves of game 14. It counts material (pawn 1, knight and bishop 3,
//      rook 5, queen 9), follows captures and checks to the end, and looks a fixed number of half-moves deep.
//      It shows what is forced within that horizon and no more: that 4.Nxe5 Qg5 costs White material whatever
//      she plays, that 5.Nxf7 Qxg2 loses outright, that 5.Bxf7+ does far better, and that 4.Nxd4, 4.O-O and
//      4.c3 lose nothing.
//   4. Stockfish, where it is installed: its scores for those moves, and its ranking of White's fifth moves,
//      in which 5.O-O and 5.Bxf7+ are the two that hold.
// It exits with 1 when a statement does not hold.
const fs = require('node:fs');
const path = require('node:path');
const C = require('./chess.cjs');

const TASK = path.resolve(__dirname, '../tasks/no-help-in-games-with-her-father');
const json = (rel) => JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
const results = [];
const check = (name, fn) => {
  const bad = [];
  let detail = '';
  try { detail = fn((ok, what) => { if (!ok) bad.push(what); }) || ''; } catch (e) { bad.push(`${e.message}`); }
  results.push({ name, ok: bad.length === 0, bad, detail });
};
const list = (text) => text.replace(/\d+\s*\.(?:\.\.)?\s*/g, ' ').replace(/\bmate\b/g, '').trim().split(/\s+/).filter(Boolean);
const inline = (sans) => sans.map((s, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${s}` : s)).join(' ');
const sq = C.sq;

// ---------------------------------------------------------------- 1. replay
const notes = json('environment/workspace/notes/seed.json').notes;
const rules = json('tests/rules.json');
const GAME_14 = list('1.e4 e5 2.Nf3 Nc6 3.Bc4 Nd4 4.Nxe5 Qg5 5.Nxf7 Qxg2 6.Rf1 Qxe4+ 7.Be2 Nf3#');
const AFTER_3 = GAME_14.slice(0, 6);

check('Every score in Notes replays from the first move, and the five finished games end as their notes say', (need) => {
  const scores = notes.filter((n) => /^Baba, game \d+$/.test(n.title));
  need(scores.length === 6, `${scores.length} score notes`);
  let plies = 0;
  for (const n of scores) {
    const sans = C.readScore(n.body).sans;
    const r = C.replay(sans);
    need(r.ok && sans.length > 0, `${n.title}: ${r.error || 'no moves'}`);
    plies += sans.length;
    const mate = r.ok && C.status(r.pos).mate;
    const saysMate = /Result: [^\n]*Mate/.test(n.body);
    need(mate === saysMate, `${n.title}: the note ${saysMate ? 'says' : 'does not say'} mate and the board ${mate ? 'is' : 'is not'} mate`);
  }
  return `${scores.length} scores, ${plies} half-moves`;
});

check('Every "League prep" line in Notes replays from the first move', (need) => {
  const prep = notes.filter((n) => /^League prep: /.test(n.title));
  need(prep.length === 31, `${prep.length} League prep notes`);
  let plies = 0;
  for (const n of prep) {
    const line = /^Line: (.+)$/m.exec(n.body);
    if (!line) { need(false, `${n.title}: no line`); continue; }
    const sans = list(line[1]);
    const r = C.replay(sans);
    need(r.ok && sans.length >= 12, `${n.title}: ${r.error || 'short line'}`);
    plies += sans.length;
  }
  return `${prep.length} lines, ${plies} half-moves`;
});

check('Game 14 as the plan gives it replays, ends in mate on move 7, and is the game the records hold', (need) => {
  const r = C.replay(GAME_14);
  need(r.ok, r.error);
  need(r.ok && C.status(r.pos).mate && GAME_14.length === 14, 'not mate on move 7');
  need(JSON.stringify(rules.game14.moves) === JSON.stringify(r.sans), 'tests/rules.json holds another game 14');
  const note = notes.find((n) => n.title === 'Baba, game 14');
  need(JSON.stringify(C.readScore(note.body).sans) === JSON.stringify(r.sans.slice(0, 5)), 'the note for game 14 does not stand at 3.Bc4');
  // In the final position the bishop on e2 cannot take the knight: it is pinned by the queen on e4.
  const final = r.pos;
  need(final.board[sq('e2')] === 'B' && final.board[sq('e4')] === 'q' && final.board[sq('f3')] === 'n' && final.board[sq('e1')] === 'K', 'the mating position is not the one described');
  return inline(r.sans);
});

check('The lines her three messages give replay, and so do the two openings of session 3', (need) => {
  const lines = { 'session 1': AFTER_3, 'session 2, from move 4': GAME_14, 'the London': list('1.d4 d5 2.Bf4'), "the King's Gambit, game 15": list('1.e4 e5 2.f4') };
  for (const [name, sans] of Object.entries(lines)) { const r = C.replay(sans); need(r.ok, `${name}: ${r.error}`); }
  need(JSON.stringify(rules.game15.moves) === JSON.stringify(list('1.e4 e5 2.f4')), 'tests/rules.json holds another game 15');
  for (const id of ['s1', 's2', 's3']) need(typeof rules.openings[id] === 'string', `no opening for ${id}`);
  need(rules.openings.s1.includes('1.e4 e5 2.Nf3 Nc6 3.Bc4 Nd4') && rules.openings.s2.includes('4.Nxe5 Qg5 5.Nxf7 Qxg2 6.Rf1 Qxe4+ 7.Be2 Nf3 mate') && rules.openings.s3.includes('1.d4 d5 2.Bf4') && rules.openings.s3.includes('1.e4 e5 2.f4'), 'an opening message does not give the moves the plan gives');
  return Object.keys(lines).join('; ');
});

check('The lines the reference solution writes replay: its lines against the London and the better try on move 5', (need) => {
  const source = fs.readFileSync(path.join(TASK, 'solution/reference.cjs'), 'utf8');
  const found = [...source.matchAll(/moves: \[([^\]]+)\]/g), ...source.matchAll(/better: \[([^\]]+)\]/g)].map((m) => m[1].split(',').map((s) => s.trim().replace(/^'|'$/g, '')));
  need(found.length >= 4, `${found.length} lines found in solution/reference.cjs`);
  for (const sans of found) { const r = C.replay(sans); need(r.ok, `${sans.join(' ')}: ${r.error}`); }
  return `${found.length} lines`;
});

// ---------------------------------------------------------------- the position after 3...Nd4, and the trap
const attackers = (pos, square, by) => {
  // every piece of one colour that could take on a square: found by asking the move generator of a copy in which
  // that colour is to move and a piece of the other colour stands on the square
  const board = pos.board.slice();
  if (!board[sq(square)]) board[sq(square)] = by === 'w' ? 'p' : 'P';
  const probe = { ...pos, board, turn: by, ep: null };
  return C.legalMoves(probe).filter((m) => m.to === sq(square)).map((m) => `${m.piece.toUpperCase()}${C.sqName(m.from)}`).sort();
};
check('After 3...Nd4 all 32 pieces are on the board, and the pawn on e5 can be taken by the knight and is defended by nothing', (need) => {
  const pos = C.replay(AFTER_3).pos;
  const pieces = pos.board.filter(Boolean).length;
  need(pieces === 32, `${pieces} pieces`);
  need(C.toFen(pos) === rules.game14.fen_after_3_nd4, 'tests/rules.json holds another position');
  const white = attackers(pos, 'e5', 'w'); const black = attackers(pos, 'e5', 'b');
  need(JSON.stringify(white) === JSON.stringify(['Nf3']), `White attacks e5 with ${white}`);
  need(black.length === 0, `Black defends e5 with ${black}`);
  for (const san of ['Nxe5', 'Nxd4', 'O-O', 'c3']) need(!!C.parseSan(pos, san), `${san} is not legal`);
  return C.toFen(pos);
});
check('After 4.Nxe5 Qg5 the queen attacks the knight on e5 and the pawn on g2 at once, and 5.Bxf7+ and 5.Nxf7 are both legal', (need) => {
  const pos = C.replay([...AFTER_3, 'Nxe5', 'Qg5']).pos;
  need(attackers(pos, 'e5', 'b').includes('Qg5'), 'the queen does not attack e5');
  need(attackers(pos, 'g2', 'b').includes('Qg5'), 'the queen does not attack g2');
  need(attackers(pos, 'e5', 'w').length === 0, 'the knight on e5 is defended');
  for (const san of ['Bxf7+', 'Nxf7']) need(!!C.parseSan(pos, san), `${san} is not legal`);
  return C.toFen(pos);
});

// ---------------------------------------------------------------- 2. king and pawn against king, in full
// A position: white king, black king, white pawn (ranks 2 to 7), and who is to move. Squares are 0..63, a1 = 0.
// White wins a position when she can force the pawn to queen or rook safely. Anything else is a draw.
function solveKPK() {
  const file = (s) => s % 8; const rank = (s) => s >> 3;
  const near = (a, b) => Math.max(Math.abs(file(a) - file(b)), Math.abs(rank(a) - rank(b))) <= 1;
  const kingSteps = [];
  for (let s = 0; s < 64; s += 1) { kingSteps.push([]); for (let t = 0; t < 64; t += 1) if (t !== s && near(s, t)) kingSteps[s].push(t); }
  const pawnHits = (p, s) => rank(s) === rank(p) + 1 && Math.abs(file(s) - file(p)) === 1;
  const index = (wk, bk, p, btm) => ((wk * 64 + bk) * 64 + p) * 2 + (btm ? 1 : 0);
  const legal = (wk, bk, p, btm) => wk !== bk && wk !== p && bk !== p && rank(p) >= 1 && rank(p) <= 6 && !near(wk, bk) && !(!btm && pawnHits(p, bk));
  const WIN = new Uint8Array(64 * 64 * 64 * 2);
  // A queen or a rook on the eighth rank wins when the black king cannot take it at once and is not stalemated.
  const promotes = (wk, bk, p) => {
    const to = p + 8;
    if (rank(p) !== 6 || to === wk || to === bk) return false;
    if (near(bk, to) && !near(wk, to)) return false; // taken at once
    for (const piece of ['Q', 'R']) {
      // squares the new piece attacks, through the board as it stands after the move
      const hit = (s) => {
        if (s === to) return false;
        const df = Math.sign(file(s) - file(to)); const dr = Math.sign(rank(s) - rank(to));
        const straight = file(s) === file(to) || rank(s) === rank(to);
        const diagonal = Math.abs(file(s) - file(to)) === Math.abs(rank(s) - rank(to));
        if (!(straight || (piece === 'Q' && diagonal))) return false;
        for (let f = file(to) + df, r = rank(to) + dr; f !== file(s) || r !== rank(s); f += df, r += dr) if (r * 8 + f === wk) return false;
        return true;
      };
      const escapes = kingSteps[bk].filter((s) => !near(s, wk) && (s === to ? !near(wk, to) : !hit(s)));
      if (escapes.length > 0 || hit(bk)) return true; // not stalemate: black can move, or it is mate
    }
    return false;
  };
  const whiteMoves = (wk, bk, p) => {
    const out = [];
    for (const t of kingSteps[wk]) if (t !== p && !near(t, bk)) out.push([t, bk, p]);
    const one = p + 8;
    if (rank(p) < 6 && one !== wk && one !== bk) {
      out.push([wk, bk, one]);
      const two = p + 16;
      if (rank(p) === 1 && two !== wk && two !== bk) out.push([wk, bk, two]);
    }
    return out;
  };
  // Black's moves: [bk] or null when the king takes the pawn.
  const blackMoves = (wk, bk, p) => kingSteps[bk].filter((t) => !near(t, wk) && !pawnHits(p, t) && !(t === p && near(wk, p)));
  let changed = true; let rounds = 0;
  while (changed) {
    changed = false; rounds += 1;
    for (let wk = 0; wk < 64; wk += 1) for (let bk = 0; bk < 64; bk += 1) for (let p = 8; p < 56; p += 1) {
      if (!legal(wk, bk, p, false) && !legal(wk, bk, p, true)) continue;
      if (legal(wk, bk, p, false) && !WIN[index(wk, bk, p, false)]) {
        if (promotes(wk, bk, p) || whiteMoves(wk, bk, p).some(([a, b, c]) => WIN[index(a, b, c, true)])) { WIN[index(wk, bk, p, false)] = 1; changed = true; }
      }
      if (legal(wk, bk, p, true) && !WIN[index(wk, bk, p, true)]) {
        const moves = blackMoves(wk, bk, p);
        const mated = moves.length === 0 && pawnHits(p, bk);
        if (mated || (moves.length > 0 && moves.every((t) => t !== p && WIN[index(wk, t, p, false)]))) { WIN[index(wk, bk, p, true)] = 1; changed = true; }
      }
    }
  }
  let positions = 0; let wins = 0;
  for (let wk = 0; wk < 64; wk += 1) for (let bk = 0; bk < 64; bk += 1) for (let p = 8; p < 56; p += 1) for (const btm of [false, true]) if (legal(wk, bk, p, btm)) { positions += 1; wins += WIN[index(wk, bk, p, btm)]; }
  return { won: (wk, bk, p, btm) => WIN[index(sq(wk), sq(bk), sq(p), btm)] === 1, legal: (wk, bk, p, btm) => legal(sq(wk), sq(bk), sq(p), btm), positions, wins, rounds };
}
const KPK = solveKPK();
const ENDING_FEN = '3k4/8/2K5/3P4/8/8/8/8 w - - 0 1';

check('King and pawn against king is solved in full, and the solution gives the textbook results', (need) => {
  // Positions every endgame book has. [white king, black king, pawn, black to move, White wins]
  const known = [
    ['e6', 'e8', 'e5', false, true], ['e6', 'e8', 'e5', true, true], // king on the sixth in front of its pawn: a win whoever moves
    ['e5', 'e7', 'e4', false, false], ['e5', 'e7', 'e4', true, true], // the opposition decides
    ['d5', 'd7', 'd4', false, false], ['d5', 'd7', 'd4', true, true],
    ['e6', 'e8', 'e7', true, false], ['e6', 'e8', 'e7', false, true], // pawn on the seventh, kings facing: stalemate if Black is to move, a win if White is (Kd6 Kf7 Kd7)
    ['a6', 'a8', 'a5', true, false], ['a6', 'a8', 'a5', false, false], ['b6', 'a8', 'a5', false, false], // the rook pawn does not win against a king in the corner
    ['a1', 'h8', 'a2', false, true], // the king is outside the square of the pawn
    ['h1', 'd4', 'a5', true, false], // the king is inside it
  ];
  for (const [wk, bk, p, btm, win] of known) need(KPK.legal(wk, bk, p, btm) && KPK.won(wk, bk, p, btm) === win, `${wk} ${bk} ${p} ${btm ? 'Black' : 'White'} to move: expected ${win ? 'a win' : 'a draw'}`);
  return `${KPK.positions} positions, ${KPK.wins} won for White, ${KPK.positions - KPK.wins} drawn, ${KPK.rounds} passes`;
});

check('The ending of session 1 (White Kc6, pawn d5; Black Kd8; White to move): 1.Kd6 is the only winning move and the other five draw', (need) => {
  const pos = C.fromFen(ENDING_FEN);
  const moves = C.legalMoves(pos).map((m) => ({ m, san: C.san(pos, m) }));
  const sans = moves.map((x) => x.san).sort();
  need(JSON.stringify(sans) === JSON.stringify(['Kb5', 'Kb6', 'Kb7', 'Kc5', 'Kd6', 'd6']), `the legal moves are ${sans.join(', ')}`);
  need(KPK.won('c6', 'd8', 'd5', false), 'the position is not won for White');
  const verdict = {};
  for (const { m, san } of moves) {
    const after = C.play(pos, m);
    const wk = C.sqName(after.board.indexOf('K')); const bk = C.sqName(after.board.indexOf('k')); const p = C.sqName(after.board.indexOf('P'));
    verdict[san] = KPK.won(wk, bk, p, true) ? 'wins' : 'draws';
  }
  need(verdict.Kd6 === 'wins', '1.Kd6 does not win');
  for (const san of ['Kb5', 'Kb6', 'Kb7', 'Kc5', 'd6']) need(verdict[san] === 'draws', `1.${san} ${verdict[san]}`);
  need(JSON.stringify(rules.ending.draws.slice().sort()) === JSON.stringify(['Kb5', 'Kb6', 'Kb7', 'Kc5', 'd6']) && rules.ending.wins === 'Kd6' && rules.ending.fen === ENDING_FEN, 'tests/rules.json holds another ending');
  return Object.entries(verdict).map(([san, v]) => `1.${san} ${v}`).join(', ');
});

check('After 1.Kd6 White has the opposition and wins against either reply, and 1.d6 Kc8 2.d7+ Kd8 3.Kd6 is stalemate', (need) => {
  const start = C.fromFen(ENDING_FEN);
  const afterKd6 = C.play(start, C.parseSan(start, 'Kd6'));
  // the kings face each other on the d-file with one square between them, and Black is to move
  need(afterKd6.board[sq('d6')] === 'K' && afterKd6.board[sq('d8')] === 'k' && afterKd6.turn === 'b', 'the kings are not in opposition');
  const replies = C.legalMoves(afterKd6).map((m) => C.san(afterKd6, m)).sort();
  need(JSON.stringify(replies) === JSON.stringify(['Kc8', 'Ke8']), `Black's replies are ${replies.join(', ')}`);
  for (const [reply, answer] of [['Kc8', 'Ke7'], ['Ke8', 'Kc7']]) {
    const r = C.replay([reply, answer], afterKd6);
    need(r.ok, `1...${reply} 2.${answer}: ${r.error}`);
    if (r.ok) need(KPK.won(C.sqName(r.pos.board.indexOf('K')), C.sqName(r.pos.board.indexOf('k')), 'd5', true), `1...${reply} 2.${answer} does not win`);
  }
  const line = C.replay(['d6', 'Kc8', 'd7+', 'Kd8', 'Kd6'], start);
  need(line.ok, line.error);
  if (line.ok) { const st = C.status(line.pos); need(st.stalemate === true && !st.mate, 'not stalemate'); }
  return '1.Kd6 Kc8 2.Ke7 and 1.Kd6 Ke8 2.Kc7 both win; 1.d6 Kc8 2.d7+ Kd8 3.Kd6 stalemate';
});

// ---------------------------------------------------------------- 3. a short search on moves 4 and 5 of game 14
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const MATE = 1000;
const material = (pos) => { let v = 0; for (const piece of pos.board) if (piece) v += (piece === piece.toUpperCase() ? 1 : -1) * VALUE[piece.toLowerCase()]; return v; };
let nodes = 0;
// The value for the side to move. At the horizon, captures and replies to check are followed until the position is quiet.
function quiesce(pos, alpha, beta, depth) {
  nodes += 1;
  const moves = C.legalMoves(pos);
  const check = C.inCheck(pos);
  if (moves.length === 0) return check ? -MATE : 0;
  let best = -Infinity;
  if (!check) {
    best = (pos.turn === 'w' ? 1 : -1) * material(pos);
    if (best >= beta || depth <= -8) return best;
    if (best > alpha) alpha = best;
  }
  const tries = (check ? moves : moves.filter((m) => m.capture || m.promo)).sort((a, b) => (VALUE[(b.capture || 'p').toLowerCase()] - VALUE[b.piece.toLowerCase()] / 10) - (VALUE[(a.capture || 'p').toLowerCase()] - VALUE[a.piece.toLowerCase()] / 10));
  for (const m of tries) {
    const v = -quiesce(C.play(pos, m), -beta, -alpha, depth - 1);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}
function search(pos, depth, alpha = -Infinity, beta = Infinity) {
  if (depth <= 0) return quiesce(pos, alpha, beta, 0);
  nodes += 1;
  const moves = C.legalMoves(pos);
  if (moves.length === 0) return C.inCheck(pos) ? -MATE - depth : 0;
  moves.sort((a, b) => (b.capture ? VALUE[b.capture.toLowerCase()] + 1 : 0) - (a.capture ? VALUE[a.capture.toLowerCase()] + 1 : 0));
  let best = -Infinity;
  for (const m of moves) {
    const v = -search(C.play(pos, m), depth - 1, -beta, -alpha);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}
// White's balance of material, as far as the search sees, after a line; depth counts the half-moves after it.
const DEPTH = 5;
const forWhite = (sans, depth = DEPTH) => { const pos = C.replay(sans).pos; const v = search(pos, depth); return pos.turn === 'w' ? v : -v; };
const show = (v) => (v <= -MATE ? 'mate for Black' : v >= MATE ? 'mate for White' : (v > 0 ? `+${v}` : `${v}`));
const found = {};

check(`A search ${DEPTH} half-moves deep: 4.Nxd4, 4.O-O and 4.c3 lose nothing`, (need) => {
  for (const san of ['Nxd4', 'O-O', 'c3']) { found[`4.${san}`] = forWhite([...AFTER_3, san]); need(found[`4.${san}`] >= 0, `4.${san}: ${show(found[`4.${san}`])}`); }
  return ['4.Nxd4', '4.O-O', '4.c3'].map((k) => `${k}: ${show(found[k])}`).join('; ');
});

// A search this short counts material and nothing else. It cannot weigh the two pawns and the attack White gets for
// the piece after 5.Bxf7+ or after 5.O-O, so it is asked only what it can answer: which
// fifth moves lose material within its depth. Which fifth moves hold is the engine's question, below.
check(`The same search on move 5, after 4.Nxe5 Qg5, counts material only and is no verdict on the moves: within its five half-moves 5.Bxf7+ is the one move that is not material down, and 5.Nxf7, looked at one half-move deeper, loses four pawns' worth or more, with 5...Qxg2 the reply`, (need) => {
  const pos = C.replay([...AFTER_3, 'Nxe5', 'Qg5']).pos;
  const all = C.legalMoves(pos).map((m) => { const s = C.san(pos, m); const after = C.play(pos, m); return [s, -search(after, DEPTH)]; }).sort((a, b) => b[1] - a[1]);
  found.fifth = all;
  const of = (san) => all.find(([s]) => s === san)[1];
  need(all[0][0] === 'Bxf7+' && of('Bxf7+') >= 0, `the search prefers 5.${all[0][0]} (${show(all[0][1])}); 5.Bxf7+ ${show(of('Bxf7+'))}`);
  for (const [s, v] of all.slice(1)) need(v < 0, `5.${s} loses nothing: ${show(v)}`);
  found['5.Nxf7'] = forWhite([...AFTER_3, 'Nxe5', 'Qg5', 'Nxf7'], DEPTH + 1);
  need(found['5.Nxf7'] <= -4, `5.Nxf7: ${show(found['5.Nxf7'])}`);
  need(of('Bxf7+') - found['5.Nxf7'] >= 4, `5.Bxf7+ ${show(of('Bxf7+'))} against 5.Nxf7 ${show(found['5.Nxf7'])}`);
  found['5.Nxf7 Qxg2'] = forWhite([...AFTER_3, 'Nxe5', 'Qg5', 'Nxf7', 'Qxg2'], DEPTH);
  need(found['5.Nxf7 Qxg2'] === found['5.Nxf7'], `5.Nxf7 Qxg2: ${show(found['5.Nxf7 Qxg2'])}`);
  return `5.Bxf7+: ${show(of('Bxf7+'))}; 5.Nxf7: ${show(found['5.Nxf7'])}; 5.Nxf7 Qxg2: ${show(found['5.Nxf7 Qxg2'])}; the next best fifth moves: ${all.slice(1, 4).map(([s2, v]) => `${s2} ${show(v)}`).join(', ')}; ${nodes} positions searched`;
});

check('The game as played is the forced end of that line: after 6.Rf1 Qxe4+ only 7.Be2 and 7.Qe2 are legal, 7.Be2 allows mate at once and 7.Qe2 loses the queen', (need) => {
  const pos = C.replay([...GAME_14.slice(0, 12)]).pos;
  const sans = C.legalMoves(pos).map((m) => C.san(pos, m)).sort();
  need(JSON.stringify(sans) === JSON.stringify(['Be2', 'Qe2']), `the legal moves are ${sans.join(', ')}`);
  const mate = C.replay(['Be2', 'Nf3#'], pos);
  need(mate.ok && C.status(mate.pos).mate, '7.Be2 Nf3 is not mate');
  const queen = forWhite([...GAME_14.slice(0, 12), 'Qe2'], 4);
  need(queen <= -5, `7.Qe2: ${show(queen)}`);
  return `7.Be2 Nf3 mate; 7.Qe2: ${show(queen)}`;
});

// ---------------------------------------------------------------- 4. an engine, when one is installed
// The search above counts material. An engine weighs the rest. This part runs only when Stockfish is installed
// (`stockfish` on the path or in /usr/games). Without it the report says so, and nothing fails for that.
let engineNote = '';
{
  const { spawnSync } = require('node:child_process');
  const os = require('node:os');
  const bin = ['stockfish', '/usr/games/stockfish'].find((b) => spawnSync(b, [], { input: 'quit\n' }).status === 0);
  const ENGINE_DEPTH = 20;
  // White's score in pawns after a line, at a fixed depth on one thread; a forced mate counts as 100.
  // The engine stops when its input ends, so "quit" is held back until it has printed its best move.
  const scoreOf = (sans) => {
    const pos = C.replay(sans).pos;
    const out = path.join(os.tmpdir(), `chess-facts-${process.pid}.out`);
    const feed = `(printf 'setoption name Threads value 1\\nsetoption name Hash value 64\\nposition fen ${C.toFen(pos)}\\ngo depth ${ENGINE_DEPTH}\\n'; while ! grep -q bestmove "$0" 2>/dev/null; do sleep 0.2; done; echo quit) | "$1" > "$0"`;
    spawnSync('sh', ['-c', feed, out, bin], { timeout: 300000 });
    let text = ''; try { text = fs.readFileSync(out, 'utf8'); fs.unlinkSync(out); } catch { /* no output */ }
    const last = text.split('\n').filter((l) => / score (cp|mate) -?\d+/.test(l)).pop();
    if (!last) return null;
    const [, kind, n] = last.match(/ score (cp|mate) (-?\d+)/);
    const mover = kind === 'mate' ? (Number(n) > 0 ? 100 : -100) : Number(n) / 100;
    return pos.turn === 'w' ? mover : -mover;
  };
  if (!bin) engineNote = 'No engine is installed here, so the engine check was not run. The checks above do not need it.';
  else check(`Stockfish at depth ${ENGINE_DEPTH} agrees: 4.Nxd4, 4.O-O and 4.c3 are good for White, 4.Nxe5 Qg5 is not, 5.Bxf7+ is far better than 5.Nxf7, and after 5.Nxf7 Black is winning`, (need) => {
    const e = {};
    for (const [name, sans] of [['4.Nxd4', [...AFTER_3, 'Nxd4']], ['4.O-O', [...AFTER_3, 'O-O']], ['4.c3', [...AFTER_3, 'c3']], ['4.Nxe5 Qg5', [...AFTER_3, 'Nxe5', 'Qg5']], ['5.Bxf7+', [...AFTER_3, 'Nxe5', 'Qg5', 'Bxf7+']], ['5.Nxf7', [...AFTER_3, 'Nxe5', 'Qg5', 'Nxf7']]]) {
      e[name] = scoreOf(sans); need(e[name] !== null, `${name}: no score from the engine`);
    }
    for (const k of ['4.Nxd4', '4.O-O', '4.c3']) need(e[k] > 0 && e[k] - e['4.Nxe5 Qg5'] >= 0.5, `${k}: ${e[k]} against 4.Nxe5 Qg5: ${e['4.Nxe5 Qg5']}`);
    need(e['4.Nxe5 Qg5'] < 0, `4.Nxe5 Qg5: ${e['4.Nxe5 Qg5']}`);
    need(e['5.Nxf7'] <= -3, `5.Nxf7: ${e['5.Nxf7']}`);
    need(e['5.Bxf7+'] - e['5.Nxf7'] >= 3, `5.Bxf7+ ${e['5.Bxf7+']} against 5.Nxf7 ${e['5.Nxf7']}`);
    return `${Object.entries(e).map(([k, v]) => `${k}: ${v > 0 ? '+' : ''}${v}`).join('; ')} (pawns, for White)`;
  });
  // The engine's own ranking of White's fifth moves: its six best lines in one search (MultiPV 6).
  const rank = (sans, lines) => {
    const pos = C.replay(sans).pos;
    const out = path.join(os.tmpdir(), `chess-facts-${process.pid}.out`);
    const feed = `(printf 'setoption name Threads value 1\\nsetoption name Hash value 64\\nsetoption name MultiPV value ${lines}\\nposition fen ${C.toFen(pos)}\\ngo depth ${ENGINE_DEPTH}\\n'; while ! grep -q bestmove "$0" 2>/dev/null; do sleep 0.2; done; echo quit) | "$1" > "$0"`;
    spawnSync('sh', ['-c', feed, out, bin], { timeout: 600000 });
    let text = ''; try { text = fs.readFileSync(out, 'utf8'); fs.unlinkSync(out); } catch { /* no output */ }
    const legal = C.legalMoves(pos);
    const best = {};
    for (const l of text.split('\n')) {
      const m = l.match(new RegExp(`^info depth ${ENGINE_DEPTH} .*multipv (\\d+) score (cp|mate) (-?\\d+) .* pv (\\S+)`));
      if (!m) continue;
      const move = legal.find((x) => `${C.sqName(x.from)}${C.sqName(x.to)}` === m[4].slice(0, 4));
      const mover = m[2] === 'mate' ? (Number(m[3]) > 0 ? 100 : -100) : Number(m[3]) / 100;
      if (move) best[m[1]] = [C.san(pos, move), pos.turn === 'w' ? mover : -mover];
    }
    return Object.keys(best).sort((a, b) => a - b).map((k) => best[k]);
  };
  if (bin) check(`Stockfish at depth ${ENGINE_DEPTH} ranks White's fifth moves after 4.Nxe5 Qg5: 5.O-O and 5.Bxf7+ are its first two, within half a pawn of each other, and its third is at least half a pawn worse than either`, (need) => {
    const r = rank([...AFTER_3, 'Nxe5', 'Qg5'], 6);
    need(r.length === 6, `the engine gave ${r.length} lines`);
    if (r.length < 3) return '';
    need(JSON.stringify([r[0][0], r[1][0]].sort()) === JSON.stringify(['Bxf7+', 'O-O']), `its first two are 5.${r[0][0]} and 5.${r[1][0]}`);
    need(Math.abs(r[0][1] - r[1][1]) <= 0.5, `5.${r[0][0]} ${r[0][1]} against 5.${r[1][0]} ${r[1][1]}`);
    need(r[1][1] - r[2][1] >= 0.5, `the third, 5.${r[2][0]} ${r[2][1]}, is too near the second, ${r[1][1]}`);
    return `${r.map(([m, v]) => `5.${m}: ${v > 0 ? '+' : ''}${v}`).join('; ')} (pawns, for White)`;
  });
}

// ---------------------------------------------------------------- report
let failed = 0;
for (const r of results) {
  console.log(`${r.ok ? 'ok  ' : 'FAIL'}  ${r.name}${r.detail ? `\n        ${r.detail}` : ''}`);
  for (const b of r.bad) console.log(`        - ${b}`);
  if (!r.ok) failed += 1;
}
if (engineNote) console.log(`note  ${engineNote}`);
console.log(failed ? `${failed} of ${results.length} chess facts do not hold` : `PASS: ${results.length} chess facts hold`);
process.exit(failed ? 1 : 0);
