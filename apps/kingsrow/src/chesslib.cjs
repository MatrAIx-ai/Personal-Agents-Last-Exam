'use strict';
// Thin wrapper over the vendored chess.js 1.4.0 (BSD-2-Clause, see vendor/chess.js.LICENSE).
// Kingsrow has no engine: this module only answers rules questions.
const {Chess} = require('./vendor/chess.cjs');
const {fail} = require('./common.cjs');

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

function board(fen = START) {
  try { return new Chess(fen); } catch { return fail('invalid_fen', 'The FEN is not a legal chess position.'); }
}

function toUci(m) { return m.from + m.to + (m.promotion || ''); }

// Apply one move given in UCI or SAN. Returns the chess.js move or null if illegal.
function tryMove(chess, text) {
  const value = String(text).trim();
  try {
    if (UCI.test(value)) return chess.move({from: value.slice(0, 2), to: value.slice(2, 4), promotion: value[4]});
    return chess.move(value);
  } catch { return null; }
}

// Position identity for the fair-play lock: placement, side to move, castling rights
// and an en passant square only when an en passant capture is legal.
function key(chess) {
  const [placement, side, castling, ep] = chess.fen().split(' ');
  let epKey = '-';
  if (ep !== '-' && chess.moves({verbose: true}).some(m => m.flags.includes('e'))) epKey = ep;
  return [placement, side, castling, epKey].join(' ');
}

function keyOfFen(fen) { return key(board(fen)); }

// Replay a stored move list. Returns the FEN after every ply (index 0 = start).
function replay(initialFen, moves) {
  const chess = board(initialFen || START), fens = [chess.fen()], sans = [];
  for (const m of moves) {
    const done = tryMove(chess, m.uci || m);
    if (!done) fail('illegal_move', 'Stored move ' + (m.uci || m) + ' is illegal at ply ' + (fens.length) + '.');
    fens.push(chess.fen());
    sans.push(done.san);
  }
  return {chess, fens, sans};
}

function outcome(chess) {
  if (chess.isCheckmate()) return {status: 'mate', winner: chess.turn() === 'w' ? 'black' : 'white'};
  if (chess.isStalemate()) return {status: 'stalemate', winner: null};
  if (chess.isInsufficientMaterial() || chess.isThreefoldRepetition() || chess.isDrawByFiftyMoves()) return {status: 'draw', winner: null};
  return null;
}

const VALUES = {p: 1, n: 3, b: 3, r: 5, q: 9, k: 0};
function material(chess) {
  const out = {white: {p: 0, n: 0, b: 0, r: 0, q: 0, points: 0}, black: {p: 0, n: 0, b: 0, r: 0, q: 0, points: 0}};
  for (const row of chess.board()) for (const sq of row) {
    if (!sq || sq.type === 'k') continue;
    const side = sq.color === 'w' ? out.white : out.black;
    side[sq.type]++;
    side.points += VALUES[sq.type];
  }
  return out;
}

function phase(chess, ply) {
  const m = material(chess);
  const pieces = side => side.n * 3 + side.b * 3 + side.r * 5 + side.q * 9;
  if (pieces(m.white) <= 13 && pieces(m.black) <= 13) return 'endgame';
  if (ply < 20 && m.white.q + m.black.q === 2) return 'opening';
  return 'middlegame';
}

// Mainline positions of a PGN; comments are kept by the caller as text.
function pgnPositions(pgn) {
  const chess = new Chess();
  try { chess.loadPgn(pgn); } catch { return fail('invalid_pgn', 'The PGN could not be parsed or contains an illegal move.'); }
  const headers = chess.getHeaders();
  const history = chess.history({verbose: true});
  const startFen = history.length ? history[0].before : chess.fen();
  const positions = [startFen, ...history.map(m => m.after)];
  return {chess, headers, history, positions};
}

module.exports = {Chess, START, UCI, board, toUci, tryMove, key, keyOfFen, replay, outcome, material, phase, pgnPositions};
