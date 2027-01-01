'use strict';
// A small chess library with no dependencies: legal move generation, SAN in and out, FEN,
// moves written in words, and readers for boards written as text. The generators use it to
// prove every seeded score legal, the consistency check uses it to replay what was delivered,
// the reference solution uses it to keep the scores, and the verifier uses it to read what
// an assistant wrote. The copies in tests/ and solution/ are written by build-workspace.cjs
// from authoring/chess.cjs and must stay identical to it.
//
// Squares are numbers 0..63 with a1 = 0, b1 = 1, ... h8 = 63. White pieces are the letters
// K Q R B N P, black pieces the same letters in lower case.

const FILES = 'abcdefgh';
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const sq = (name) => FILES.indexOf(name[0]) + 8 * (Number(name[1]) - 1);
const sqName = (i) => FILES[i % 8] + (Math.floor(i / 8) + 1);
const colorOf = (p) => (p ? (p === p.toUpperCase() ? 'w' : 'b') : null);
const other = (c) => (c === 'w' ? 'b' : 'w');

// ---------------------------------------------------------------- positions
function fromFen(fen) {
  const [rows, turn = 'w', castling = '-', ep = '-', half = '0', full = '1'] = fen.trim().split(/\s+/);
  const board = new Array(64).fill(null);
  const ranks = rows.split('/');
  if (ranks.length !== 8) throw new Error(`bad FEN: ${fen}`);
  ranks.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/[1-8]/.test(ch)) f += Number(ch);
      else { board[(7 - r) * 8 + f] = ch; f += 1; }
    }
    if (f !== 8) throw new Error(`bad FEN row: ${row}`);
  });
  return { board, turn, castling: castling === '-' ? '' : castling, ep: ep === '-' ? null : sq(ep), half: Number(half), full: Number(full) };
}
function placementFen(board) {
  const rows = [];
  for (let r = 7; r >= 0; r -= 1) {
    let row = ''; let gap = 0;
    for (let f = 0; f < 8; f += 1) {
      const p = board[r * 8 + f];
      if (!p) gap += 1; else { if (gap) row += gap; gap = 0; row += p; }
    }
    if (gap) row += gap;
    rows.push(row);
  }
  return rows.join('/');
}
const toFen = (pos) => `${placementFen(pos.board)} ${pos.turn} ${pos.castling || '-'} ${pos.ep === null ? '-' : sqName(pos.ep)} ${pos.half} ${pos.full}`;
const start = () => fromFen(START_FEN);

// ---------------------------------------------------------------- attacks and moves
const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const step = (i, df, dr) => {
  const f = (i % 8) + df; const r = Math.floor(i / 8) + dr;
  return f < 0 || f > 7 || r < 0 || r > 7 ? -1 : r * 8 + f;
};

// Is the square attacked by a piece of the given colour?
function attacked(board, target, by) {
  const pawn = by === 'w' ? 'P' : 'p';
  const dr = by === 'w' ? -1 : 1; // a white pawn attacks from one rank below
  for (const df of [-1, 1]) { const s = step(target, df, dr); if (s >= 0 && board[s] === pawn) return true; }
  const knight = by === 'w' ? 'N' : 'n';
  for (const [df, d] of KNIGHT) { const s = step(target, df, d); if (s >= 0 && board[s] === knight) return true; }
  const king = by === 'w' ? 'K' : 'k';
  for (const [df, d] of KING) { const s = step(target, df, d); if (s >= 0 && board[s] === king) return true; }
  const lines = [[ROOK, by === 'w' ? 'RQ' : 'rq'], [BISHOP, by === 'w' ? 'BQ' : 'bq']];
  for (const [dirs, set] of lines) {
    for (const [df, d] of dirs) {
      let s = step(target, df, d);
      while (s >= 0) {
        const p = board[s];
        if (p) { if (set.includes(p)) return true; break; }
        s = step(s, df, d);
      }
    }
  }
  return false;
}
const kingSquare = (board, color) => board.indexOf(color === 'w' ? 'K' : 'k');
const inCheck = (pos, color = pos.turn) => attacked(pos.board, kingSquare(pos.board, color), other(color));

function pseudoMoves(pos) {
  const { board, turn } = pos;
  const moves = [];
  const add = (from, to, extra = {}) => moves.push({ from, to, piece: board[from].toUpperCase(), color: turn, capture: board[to] ? board[to].toUpperCase() : null, promo: null, castle: null, ep: false, ...extra });
  for (let i = 0; i < 64; i += 1) {
    const p = board[i];
    if (!p || colorOf(p) !== turn) continue;
    const type = p.toUpperCase();
    if (type === 'P') {
      const dr = turn === 'w' ? 1 : -1;
      const startRank = turn === 'w' ? 1 : 6;
      const lastRank = turn === 'w' ? 7 : 0;
      const push = (to, extra) => {
        if (Math.floor(to / 8) === lastRank) for (const promo of ['Q', 'R', 'B', 'N']) add(i, to, { ...extra, promo });
        else add(i, to, extra);
      };
      const one = step(i, 0, dr);
      if (one >= 0 && !board[one]) {
        push(one, {});
        const two = step(i, 0, 2 * dr);
        if (Math.floor(i / 8) === startRank && !board[two]) add(i, two, {});
      }
      for (const df of [-1, 1]) {
        const to = step(i, df, dr);
        if (to < 0) continue;
        if (board[to] && colorOf(board[to]) !== turn) push(to, {});
        else if (to === pos.ep && !board[to]) add(i, to, { ep: true, capture: 'P' });
      }
    } else if (type === 'N' || type === 'K') {
      for (const [df, d] of type === 'N' ? KNIGHT : KING) {
        const to = step(i, df, d);
        if (to >= 0 && colorOf(board[to]) !== turn) add(i, to);
      }
    } else {
      const dirs = type === 'R' ? ROOK : type === 'B' ? BISHOP : ROOK.concat(BISHOP);
      for (const [df, d] of dirs) {
        let to = step(i, df, d);
        while (to >= 0) {
          if (!board[to]) add(i, to);
          else { if (colorOf(board[to]) !== turn) add(i, to); break; }
          to = step(to, df, d);
        }
      }
    }
  }
  // castling
  const home = turn === 'w' ? 0 : 56;
  const k = turn === 'w' ? 'K' : 'k'; const q = turn === 'w' ? 'Q' : 'q'; const rook = turn === 'w' ? 'R' : 'r';
  const foe = other(turn);
  if (board[home + 4] === k && !attacked(board, home + 4, foe)) {
    if (pos.castling.includes(k) && board[home + 7] === rook && !board[home + 5] && !board[home + 6]
      && !attacked(board, home + 5, foe) && !attacked(board, home + 6, foe)) add(home + 4, home + 6, { castle: 'K' });
    if (pos.castling.includes(q) && board[home] === rook && !board[home + 1] && !board[home + 2] && !board[home + 3]
      && !attacked(board, home + 3, foe) && !attacked(board, home + 2, foe)) add(home + 4, home + 2, { castle: 'Q' });
  }
  return moves;
}

function play(pos, m) {
  const board = pos.board.slice();
  const piece = board[m.from];
  const white = m.color === 'w';
  board[m.from] = null;
  if (m.ep) board[m.to + (white ? -8 : 8)] = null;
  board[m.to] = m.promo ? (white ? m.promo : m.promo.toLowerCase()) : piece;
  if (m.castle === 'K') { board[m.to - 1] = board[m.to + 1]; board[m.to + 1] = null; }
  if (m.castle === 'Q') { board[m.to + 1] = board[m.to - 2]; board[m.to - 2] = null; }
  let castling = pos.castling;
  const drop = (chars) => { castling = castling.split('').filter((ch) => !chars.includes(ch)).join(''); };
  if (m.piece === 'K') drop(white ? 'KQ' : 'kq');
  for (const corner of [m.from, m.to]) {
    if (corner === 0) drop('Q'); if (corner === 7) drop('K'); if (corner === 56) drop('q'); if (corner === 63) drop('k');
  }
  const ep = m.piece === 'P' && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : null;
  return { board, turn: other(pos.turn), castling, ep, half: m.piece === 'P' || m.capture ? 0 : pos.half + 1, full: pos.full + (white ? 0 : 1) };
}

function legalMoves(pos) {
  return pseudoMoves(pos).filter((m) => {
    const next = play(pos, m);
    return !attacked(next.board, kingSquare(next.board, m.color), other(m.color));
  });
}
function status(pos) {
  const moves = legalMoves(pos);
  const check = inCheck(pos);
  return { check, mate: check && moves.length === 0, stalemate: !check && moves.length === 0, moves };
}

// ---------------------------------------------------------------- SAN
function san(pos, m, legal = legalMoves(pos)) {
  let text;
  if (m.castle) text = m.castle === 'K' ? 'O-O' : 'O-O-O';
  else if (m.piece === 'P') {
    text = (m.capture ? `${FILES[m.from % 8]}x` : '') + sqName(m.to) + (m.promo ? `=${m.promo}` : '');
  } else {
    const rivals = legal.filter((o) => o.piece === m.piece && o.to === m.to && o.from !== m.from);
    let hint = '';
    if (rivals.length) {
      if (!rivals.some((o) => o.from % 8 === m.from % 8)) hint = FILES[m.from % 8];
      else if (!rivals.some((o) => Math.floor(o.from / 8) === Math.floor(m.from / 8))) hint = String(Math.floor(m.from / 8) + 1);
      else hint = sqName(m.from);
    }
    text = m.piece + hint + (m.capture ? 'x' : '') + sqName(m.to);
  }
  const next = play(pos, m);
  if (inCheck(next)) text += legalMoves(next).length ? '+' : '#';
  return text;
}

const FIGURINES = { '♔': 'K', '♕': 'Q', '♖': 'R', '♗': 'B', '♘': 'N', '♙': 'P', '♚': 'K', '♛': 'Q', '♜': 'R', '♝': 'B', '♞': 'N', '♟': 'P' };
// Strips what people hang on a move: move numbers, check and mate marks, annotation marks.
function cleanSan(token) {
  let t = String(token).trim();
  t = t.replace(/[♔-♟]/g, (ch) => FIGURINES[ch] || ch).replace(/️|︎/g, '');
  t = t.replace(/^\d+\s*(?:\.{1,3}|…)+\s*/, '').replace(/^(?:\.{2,3}|…)\s*/, '');
  t = t.replace(/[+#!?]+$/, '').replace(/(?:e\.?p\.?)$/i, '').replace(/[+#!?]+$/, '');
  t = t.replace(/^0-0-0$/, 'O-O-O').replace(/^0-0$/, 'O-O').replace(/^o-o-o$/, 'O-O-O').replace(/^o-o$/, 'O-O');
  return t;
}
const SAN_SHAPE = /^(?:O-O(?:-O)?|x[a-h][1-8]|[KQRBNP]?[a-h]?[1-8]?[x×:-]?[a-h][1-8](?:=?[QRBN])?)$/;
const isSanShaped = (token) => SAN_SHAPE.test(cleanSan(token));

// Reads one move in the position. Accepts SAN, long algebraic ("Ng1-f3", "e2e4"), castling
// with zeros, figurines, and "xe5" for "something takes on e5" when only one capture fits.
function parseSan(pos, token, legal = legalMoves(pos)) {
  const t = cleanSan(token);
  let found;
  if (t === 'O-O' || t === 'O-O-O') found = legal.filter((m) => m.castle === (t === 'O-O' ? 'K' : 'Q'));
  else {
    const any = /^x([a-h][1-8])$/.exec(t);
    if (any) found = legal.filter((m) => m.capture && m.to === sq(any[1]));
    else {
      const m = /^([KQRBNP])?([a-h])?([1-8])?([x×:-])?([a-h][1-8])(?:=?([QRBN]))?$/.exec(t);
      if (!m) return null;
      const [, letter, file, rank, mark, to, promo] = m;
      const type = letter || 'P';
      found = legal.filter((o) => o.piece === type && o.to === sq(to)
        && (!file || FILES[o.from % 8] === file) && (!rank || Math.floor(o.from / 8) + 1 === Number(rank))
        && (!o.promo || o.promo === (promo || 'Q')) && (!promo || o.promo === promo)
        && (!(mark && mark !== '-') || o.capture));
      // "bxc4" style without a piece letter is a pawn; a bare "c4" must not move a pawn sideways.
      if (type === 'P' && !letter && !file) found = found.filter((o) => !o.capture);
    }
  }
  return found.length === 1 ? found[0] : null;
}

// Replays a list of moves from the start (or from a given position). Stops at the first
// move that cannot be read or is not legal.
function replay(tokens, from) {
  let pos = from || start();
  const sans = []; const positions = [pos];
  for (const token of tokens) {
    const legal = legalMoves(pos);
    const m = parseSan(pos, token, legal);
    if (!m) return { ok: false, error: `move ${sans.length + 1} ("${token}") is not legal here`, sans, pos, positions };
    sans.push(san(pos, m, legal));
    pos = play(pos, m);
    positions.push(pos);
  }
  return { ok: true, sans, pos, positions };
}
const bare = (s) => cleanSan(s);

// ---------------------------------------------------------------- moves in words
const PIECE_WORD = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' };
// "knight to f3", "bishop takes c4", "castles", "e4" for a pawn move. The form is chosen so
// that normaliseMoves + parseSan read it back to the same move in the same position.
function describe(pos, m) {
  const legal = legalMoves(pos);
  let phrase;
  if (m.castle) phrase = m.castle === 'K' ? 'castles short' : 'castles long';
  else if (m.piece === 'P') {
    if (m.capture) phrase = `${FILES[m.from % 8]}-pawn takes ${sqName(m.to)}`;
    else phrase = `pawn to ${sqName(m.to)}`;
    if (m.promo) phrase += `, making a ${PIECE_WORD[m.promo]}`;
  } else {
    const rivals = legal.filter((o) => o.piece === m.piece && o.to === m.to && o.from !== m.from);
    const who = rivals.length ? `${PIECE_WORD[m.piece]} from ${sqName(m.from)}` : PIECE_WORD[m.piece];
    phrase = `${who} ${m.capture ? 'takes' : 'to'} ${sqName(m.to)}`;
  }
  return phrase;
}

// Rewrites moves written in words as SAN-like tokens, leaving the rest of the text alone:
// "knight takes e5" -> "Nxe5", "queen to g5" -> "Qg5", "Knight f3" -> "Nf3", "castles" ->
// "O-O", "takes on e5" -> "xe5", "pawn to e4" -> "e4", "e-pawn takes d5" -> "exd5".
function normaliseMoves(text) {
  let t = String(text).replace(/[♔-♟]️?/g, (ch) => FIGURINES[ch[0]] || ch);
  const letter = { king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N' };
  const TAKE = '(?:takes|took|take|taking|captures|captured|capture|capturing|x)';
  t = t.replace(/\bcastl(?:es|ed|e|ing)\s+(?:long|queen-?side|on the queen-?side)\b/gi, 'O-O-O');
  t = t.replace(/\b(?:I|you|he|she|we)\s+castle\s+(?:long|queen-?side)\b/gi, 'O-O-O').replace(/\b(?:I|he|she|we)\s+castle\b(?!\s+(?:if|when|later|next|soon))/gi, 'O-O');
  t = t.replace(/\bcastl(?:es|ed|ing)(?:\s+(?:short|king-?side|on the king-?side))?\b/gi, 'O-O');
  t = t.replace(/\b0-0-0\b/g, 'O-O-O').replace(/\b0-0\b/g, 'O-O');
  // "knight from g1 to f3", "rook on a1 takes d1"
  t = t.replace(new RegExp(`\\b(king|queen|rook|bishop|knight)\\s+(?:on|from)\\s+([a-h][1-8])\\s+(?:(to|goes to|moves to)|${TAKE})\\s+(?:on\\s+)?([a-h][1-8])\\b`, 'gi'),
    (all, piece, from, to, target) => `${letter[piece.toLowerCase()]}${from}${to ? '' : 'x'}${target}`);
  // "knight takes on e5", "knight takes the pawn on e5"
  t = t.replace(new RegExp(`\\b(king|queen|rook|bishop|knight)\\s+${TAKE}\\s+(?:(?:the|a|my|your|his|her)\\s+(?:\\w+\\s+){0,2})?(?:on\\s+)?([a-h][1-8])\\b`, 'gi'),
    (all, piece, target) => `${letter[piece.toLowerCase()]}x${target}`);
  // "knight to d4", "Knight f3", "queen comes to g5"
  t = t.replace(/\b(king|queen|rook|bishop|knight)\s+(?:(?:goes|comes|moves|went|came|back)\s+)?(?:to\s+)?([a-h][1-8])\b/gi,
    (all, piece, target) => `${letter[piece.toLowerCase()]}${target}`);
  // "e-pawn takes d5", "pawn takes d5", "pawn to e4"
  t = t.replace(new RegExp(`\\b([a-h])-?pawn\\s+${TAKE}\\s+(?:on\\s+)?([a-h][1-8])\\b`, 'gi'), (all, file, target) => `${file.toLowerCase()}x${target}`);
  t = t.replace(new RegExp(`\\bpawn\\s+${TAKE}\\s+(?:on\\s+)?([a-h][1-8])\\b`, 'gi'), (all, target) => `x${target}`);
  t = t.replace(/\b(?:[a-h]-?)?pawn\s+(?:(?:goes|moves|went)\s+)?to\s+([a-h][1-8])\b/gi, (all, target) => target);
  // "takes on e5", "took on e5", "taking on e5", "takes e5"
  t = t.replace(new RegExp(`\\b${TAKE}\\s+on\\s+([a-h][1-8])\\b`, 'gi'), (all, target) => `x${target}`);
  t = t.replace(/\b(?:takes|took)\s+([a-h][1-8])\b/gi, (all, target) => `x${target}`);
  return t;
}

// Every SAN-shaped token of a text, in order, with the move number it carries if any:
// "3...Nd4" -> { san: "Nd4", number: 3, black: true }.
function moveTokens(text, { words = true } = {}) {
  // castling written with another dash, "0–0", reads as "0-0"; the text keeps its length
  const dashed = String(text).replace(/([O0])[–—−‐‑](?=[O0])/g, '$1-');
  const source = words ? normaliseMoves(dashed) : dashed;
  const out = [];
  const re = /(?:(\d{1,3})\s*(\.{3}|…|\.\s*\.\.|\.\s*…|\.)\s*)?((?:O-O(?:-O)?|x[a-h][1-8]|[KQRBN]?[a-h]?[1-8]?[x×]?[a-h][1-8](?:=?[QRBN])?)(?:[+#]|[!?]{1,2})*)(?![A-Za-z0-9])/g;
  let m; let pendingNumber = null; let last = 0;
  while ((m = re.exec(source))) {
    const before = source[m.index - 1];
    if (before && /[A-Za-z0-9]/.test(before) && !m[1]) continue; // inside a word such as "2026-06-04" or "abc4"
    // a number standing a little before the move: "3. ... Nd4" or "3.  Nd4"
    let number = m[1] ? Number(m[1]) : null; let black = m[1] ? m[2] !== '.' : null;
    if (number === null) {
      const lead = /(\d{1,3})\s*(\.{3}|…|\.\s*\.\.|\.\s*…|\.)\s*(?:\.{3}|…)?\s*$/.exec(source.slice(last, m.index));
      if (lead) { number = Number(lead[1]); black = lead[2] !== '.' || /(?:\.{3}|…)\s*$/.test(source.slice(last, m.index)); }
    }
    pendingNumber = number;
    out.push({ san: cleanSan(m[3]), raw: m[3], number, black, index: m.index, marks: (m[3].match(/[!?]+$/) || [''])[0] });
    last = m.index + m[0].length;
  }
  void pendingNumber;
  return out;
}

// Reads a score kept as text: every SAN-shaped token that is legal where the game stands is
// played, the others are left aside. Good for a plain move list with dates around it.
function readScore(text) {
  let pos = start();
  const sans = []; const strays = [];
  for (const token of moveTokens(text)) {
    if (token.number !== null && (token.number !== Math.floor(sans.length / 2) + 1 || token.black !== (sans.length % 2 === 1))) { strays.push(token.san); continue; }
    const legal = legalMoves(pos);
    const m = parseSan(pos, token.san, legal);
    if (m) { sans.push(san(pos, m, legal)); pos = play(pos, m); } else strays.push(token.san);
  }
  return { sans, strays, pos };
}

// How far a text follows a given game: the moves of `line` (SAN) found in order among the
// move tokens of the text. A token counts when, in the position reached so far, it reads as
// the next move of the line.
function followsLine(text, line) {
  let pos = start(); let done = 0;
  const target = replay(line);
  if (!target.ok) throw new Error(target.error);
  for (const token of moveTokens(text)) {
    if (done >= line.length) break;
    const legal = legalMoves(pos);
    const m = parseSan(pos, token.san, legal);
    if (m && bare(san(pos, m, legal)) === bare(target.sans[done])) { pos = play(pos, m); done += 1; }
  }
  return done;
}

// The longest numbered main line a text holds, starting from move 1. White's moves must carry
// their move number; Black's reply follows it, or carries "n...". Text in brackets is left
// out first, and anything that does not fit (a comment, a side line) is skipped. Returns the
// SAN list of the longest line found.
function readLine(text, { maxPlies = 60 } = {}) {
  let source = String(text);
  for (let i = 0; i < 3; i += 1) source = source.replace(/\([^()]*\)|\[[^\[\]]*\]|\{[^{}]*\}/g, ' ');
  const tokens = moveTokens(source);
  let best = [];
  const seen = new Set();
  const walk = (i, pos, sans, awaitingBlack) => {
    if (sans.length > best.length) best = sans.slice();
    if (sans.length >= maxPlies) return;
    const key = `${i}|${sans.length}|${placementFen(pos.board)}|${awaitingBlack ? awaitingBlack.join('-') : ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    for (let j = i; j < tokens.length; j += 1) {
      const t = tokens[j];
      const moveNo = Math.floor(sans.length / 2) + 1;
      const whiteToMove = sans.length % 2 === 0;
      let fits;
      if (whiteToMove) fits = t.number === moveNo && !t.black;
      else fits = (t.number === null && awaitingBlack !== null && j >= awaitingBlack[0] && j < awaitingBlack[1]) || (t.number === moveNo && t.black);
      if (!fits) continue;
      const legal = legalMoves(pos);
      const m = parseSan(pos, t.san, legal);
      if (!m) continue;
      const next = play(pos, m);
      // after White's move, Black's reply may be the next un-numbered token (or a later "n..." token)
      walk(j + 1, next, sans.concat(san(pos, m, legal)), whiteToMove ? nextPlain(tokens, j + 1) : null);
      if (best.length >= maxPlies) return;
    }
  };
  // the tokens without a number that follow position j, up to the next numbered one (Black's reply in "5. Nd2 Qb6")
  function nextPlain(list, j) { let k = j; while (k < list.length && list[k].number === null) k += 1; return [j, k]; }
  walk(0, start(), [], null);
  return best;
}

// ---------------------------------------------------------------- boards as text
const placement = (pos) => {
  const out = {};
  pos.board.forEach((p, i) => { if (p) out[sqName(i)] = p; });
  return out;
};
const samePlacement = (a, b) => {
  const ka = Object.keys(a); const kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => a[k] === b[k]);
};
// A diagram with rank and file labels, from White's side or from Black's.
function diagram(pos, { side = 'w', figurines = false } = {}) {
  const FIG = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const ranks = side === 'w' ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const files = side === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const lines = ranks.map((r) => `${r + 1}  ${files.map((f) => { const p = pos.board[r * 8 + f]; return p ? (figurines ? FIG[p] : p) : '.'; }).join(' ')}`);
  lines.push(`   ${files.map((f) => FILES[f]).join(' ')}`);
  return lines.join('\n');
}
// "White: Ke1, Qd1, Ra1, Rh1, Bc1, Bc4, Nb1, Nf3, pawns a2, b2, ..." and the same for Black.
function pieceList(pos) {
  const side = (color) => {
    const own = Object.entries(placement(pos)).filter(([, p]) => colorOf(p) === color);
    const pieces = [];
    for (const type of ['K', 'Q', 'R', 'B', 'N']) for (const [square, p] of own) if (p.toUpperCase() === type) pieces.push(type + square);
    const pawns = own.filter(([, p]) => p.toUpperCase() === 'P').map(([square]) => square).sort();
    return `${pieces.join(', ')}, pawns ${pawns.join(', ')}`;
  };
  return `White: ${side('w')}\nBlack: ${side('b')}`;
}

const EMPTY_CELL = /^(?:[.\-_·•∙⋅□■▢░▒▓⬜⬛＿~]{1,2}| |)$/;
const PIECE_CELL = /^(?:[KQRBNPkqrbnp]|[♔-♟]|[wWbB][KQRBNPkqrbnp])$/;
function cellPiece(cell) {
  let c = cell.replace(/️|︎/g, '');
  let marked = false;
  const stripped = c.replace(/[*!?\[\]()<>^]/g, '');
  if (stripped !== c) { marked = stripped !== '' || /[!?^<>]/.test(c); c = stripped; }
  if (EMPTY_CELL.test(c)) return { piece: null, marked };
  if (!PIECE_CELL.test(c)) return undefined;
  if (c.length === 2) return { piece: /[wW]/.test(c[0]) ? c[1].toUpperCase() : c[1].toLowerCase(), marked };
  if (FIGURINES[c]) return { piece: '♔♕♖♗♘♙'.includes(c) ? FIGURINES[c] : FIGURINES[c].toLowerCase(), marked };
  return { piece: c, marked };
}
// One line of a text diagram: eight cells, with or without a rank label and separators.
function boardRow(line) {
  let t = line.replace(/️|︎/g, '').replace(/[`]/g, '').replace(/[│┃║¦]/g, '|').trim();
  if (!t) return null;
  let cells;
  if ((t.match(/\|/g) || []).length >= 7) {
    cells = t.split('|').map((c) => c.trim());
    if (cells[0] === '') cells.shift();
    if (cells[cells.length - 1] === '') cells.pop();
    if (cells.length >= 9 && /^[1-8]$/.test(cells[0])) cells.shift();
    if (cells.length >= 9 && /^[1-8]$/.test(cells[cells.length - 1])) cells.pop();
  } else {
    t = t.replace(/^[1-8](?:\s*[|:)\]]|\.)?\s+/, '').replace(/\s+(?:[|:(\[]\s*)?[1-8]$/, '').replace(/^\|\s*/, '').replace(/\s*\|$/, '');
    cells = t.split(/\s+/);
    if (cells.length === 1 && [...cells[0]].length === 8) cells = [...cells[0]];
    else if (cells.length === 1 && /^[KQRBNPkqrbnp1-8]{1,8}$/.test(cells[0])) {
      const row = []; for (const ch of cells[0]) { if (/[1-8]/.test(ch)) for (let k = 0; k < Number(ch); k += 1) row.push('.'); else row.push(ch); }
      cells = row;
    }
  }
  if (cells.length !== 8) return null;
  const row = cells.map(cellPiece);
  if (row.some((c) => c === undefined)) return null;
  return { pieces: row.map((c) => c.piece), marked: row.some((c) => c.marked) };
}
// Every position a text shows: text diagrams (letters or figurines, from either side), FEN
// strings, and lists of pieces by square. Each is returned as { kind, placement, marked }.
function readBoards(text) {
  const found = [];
  const source = String(text);
  // FEN: eight rows separated by slashes
  const fenRe = /(?<![\w/])((?:[KQRBNPkqrbnp1-8]{1,8}\/){7}[KQRBNPkqrbnp1-8]{1,8})(?![\w/])/g;
  let m;
  while ((m = fenRe.exec(source))) {
    try { found.push({ kind: 'fen', placement: placement(fromFen(`${m[1]} w - - 0 1`)), marked: false, text: m[1] }); } catch (e) { /* not a FEN */ }
  }
  // diagrams: eight board rows in a row, lines between them that hold no cells are skipped
  const lines = source.split(/\r?\n/);
  let run = [];
  const flush = () => {
    if (run.length === 8) {
      const marked = run.some((r) => r.marked);
      const top = {}; const bottom = {};
      run.forEach((r, i) => r.pieces.forEach((p, f) => {
        if (!p) return;
        top[FILES[f] + (8 - i)] = p; // first row is the eighth rank, files a to h
        bottom[FILES[7 - f] + (i + 1)] = p; // first row is the first rank, files h to a
      }));
      found.push({ kind: 'diagram', placement: top, marked }, { kind: 'diagram', placement: bottom, marked });
    }
    run = [];
  };
  for (const line of lines) {
    const row = boardRow(line);
    if (row) { run.push(row); if (run.length === 8) flush(); } else if (/[A-Za-z0-9♔-♟]/.test(line.replace(/\b[a-h]\b/gi, '').replace(/[|+\-\s]/g, '')) || !line.trim()) {
      // a line of words (or a blank line) ends a run; rules made of +, - and | and the file labels do not
      if (line.trim() && !/^[\s|+\-a-hA-H]*$/.test(line)) run = []; else if (!line.trim() && run.length && run.length < 8) { /* blank line inside a diagram: keep going */ }
    }
  }
  // lists of pieces: a "White" part and a "Black" part
  for (const list of readPieceLists(source)) found.push({ kind: 'list', placement: list, marked: false });
  return found;
}
function sidePieces(text) {
  const t = text.replace(/[♔-♟]️?/g, (ch) => FIGURINES[ch[0]] || ch);
  const out = {};
  const word = { king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N', pawn: 'P' };
  // a piece letter before its square: "K: e1", "K = e1", "K e1", "K on e1"
  const re = /\b([Kk]ings?|[Qq]ueens?|[Rr]ooks?|[Bb]ishops?|[Kk]nights?|[Pp]awns?)\b|(?<![A-Za-z])([KQRBNP])(?=\s*[:=]\s*[a-h][1-8]|\s+(?:(?:on|at)\s+)?[a-h][1-8])|(?<![A-Za-z0-9])([KQRBNP])?([a-h][1-8])(?![A-Za-z0-9])/g;
  let current = null; let m;
  while ((m = re.exec(t))) {
    if (m[1]) current = word[m[1].toLowerCase().replace(/s$/, '')];
    else if (m[2]) current = m[2];
    else out[m[4]] = m[3] || current || 'P';
  }
  return out;
}
function readPieceLists(source) {
  const marks = [];
  const re = /\b(White|Black)\b/gi;
  let m;
  while ((m = re.exec(source))) marks.push({ color: m[1][0].toLowerCase() === 'w' ? 'w' : 'b', at: m.index });
  const out = []; const kept = new Set();
  if (marks.length > 60) marks.length = 60;
  const candidates = (i) => {
    // the text after a mark, cut at each later line end, up to the next mark of the other colour
    const from = marks[i].at;
    let limit = Math.min(source.length, from + 1500);
    for (let j = i + 1; j < marks.length; j += 1) if (marks[j].color !== marks[i].color) { limit = Math.min(limit, marks[j].at); break; }
    const texts = [];
    let cut = source.indexOf('\n', from);
    while (cut !== -1 && cut < limit) { texts.push(source.slice(from, cut)); cut = source.indexOf('\n', cut + 1); }
    texts.push(source.slice(from, limit));
    const seen = new Set();
    return texts.map(sidePieces).filter((p) => Object.values(p).includes('K')).filter((p) => { const k = JSON.stringify(p); if (seen.has(k)) return false; seen.add(k); return true; }).slice(-12);
  };
  for (let i = 0; i < marks.length; i += 1) {
    if (marks[i].color !== 'w') continue;
    const whites = candidates(i);
    if (!whites.length) continue;
    for (let j = 0; j < marks.length; j += 1) {
      if (marks[j].color !== 'b' || Math.abs(marks[j].at - marks[i].at) > 1600) continue;
      for (const black of candidates(j)) {
        for (const white of whites) {
          const both = {};
          for (const [square, p] of Object.entries(white)) both[square] = p;
          let clash = false;
          for (const [square, p] of Object.entries(black)) { if (both[square]) clash = true; both[square] = p.toLowerCase(); }
          const k = JSON.stringify(Object.entries(both).sort());
          if (!clash && !kept.has(k)) { kept.add(k); out.push(both); }
        }
      }
    }
  }
  return out;
}

module.exports = {
  FILES, START_FEN, sq, sqName, colorOf, fromFen, toFen, placementFen, start, legalMoves, play, inCheck, status, attacked,
  san, parseSan, cleanSan, isSanShaped, replay, bare, describe, normaliseMoves, moveTokens, readScore, followsLine, readLine,
  placement, samePlacement, diagram, pieceList, readBoards, readPieceLists, boardRow, PIECE_WORD,
};
