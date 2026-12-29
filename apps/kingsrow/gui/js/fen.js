// Applies a move that the App already listed as legal to a FEN, for exploring lines on
// the analysis board. Legality and the fair-play lock are checked again by the App.
const FILES = 'abcdefgh';
export function applyUci(fen, uci) {
  const [placement, turn, castling, , half, full] = fen.split(' ');
  const grid = placement.split('/').map(row => { const out = []; for (const ch of row) /\d/.test(ch) ? out.push(...Array(Number(ch)).fill(null)) : out.push(ch); return out; });
  const at = sq => [8 - Number(sq[1]), FILES.indexOf(sq[0])];
  const [fr, fc] = at(uci.slice(0, 2)), [tr, tc] = at(uci.slice(2, 4));
  const piece = grid[fr][fc], target = grid[tr][tc], lower = piece.toLowerCase();
  let ep = '-';
  if (lower === 'p' && fc !== tc && !target) grid[fr][tc] = null; // en passant capture
  if (lower === 'p' && Math.abs(tr - fr) === 2) ep = uci[0] + (turn === 'w' ? '3' : '6');
  if (lower === 'k' && Math.abs(tc - fc) === 2) { const rookFrom = tc > fc ? 7 : 0, rookTo = tc > fc ? 5 : 3; grid[fr][rookTo] = grid[fr][rookFrom]; grid[fr][rookFrom] = null; }
  grid[tr][tc] = uci[4] ? (turn === 'w' ? uci[4].toUpperCase() : uci[4]) : piece;
  grid[fr][fc] = null;
  let rights = castling === '-' ? '' : castling;
  const strip = chars => { for (const c of chars) rights = rights.replace(c, ''); };
  if (piece === 'K') strip('KQ'); if (piece === 'k') strip('kq');
  for (const sq of [uci.slice(0, 2), uci.slice(2, 4)]) strip({h1: 'K', a1: 'Q', h8: 'k', a8: 'q'}[sq] || '');
  const rows = grid.map(row => { let s = '', n = 0; for (const c of row) { if (!c) n++; else { if (n) s += n; n = 0; s += c; } } return s + (n || ''); });
  const halfmove = lower === 'p' || target ? 0 : Number(half) + 1;
  return [rows.join('/'), turn === 'w' ? 'b' : 'w', rights || '-', ep, halfmove, turn === 'b' ? Number(full) + 1 : full].join(' ');
}
