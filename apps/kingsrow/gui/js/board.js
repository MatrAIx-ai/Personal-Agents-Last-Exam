// Board view: FEN → 8×8 squares with Cburnett pieces. Moves are chosen by clicking a
// piece and a highlighted destination; legality comes from the App (games.get).
import {h} from './dom.js';
const FILES = 'abcdefgh';

export function parseFen(fen) {
  const rows = fen.split(' ')[0].split('/'), squares = {};
  rows.forEach((row, r) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) f += Number(ch); else { squares[FILES[f] + (8 - r)] = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase(); f++; } } });
  return {squares, turn: fen.split(' ')[1]};
}

export function board({fen, orientation = 'white', lastMove = null, check = false, legal = [], onMove = null, size = 'main', coords = true}) {
  const {squares, turn} = parseFen(fen);
  const root = h('div.board', {class: 'board-' + size + (orientation === 'black' ? ' flipped' : ''), role: 'grid', 'aria-label': 'Chess board'});
  const byFrom = new Map();
  for (const m of legal) { const f = m.uci.slice(0, 2); if (!byFrom.has(f)) byFrom.set(f, []); byFrom.get(f).push(m); }
  let selected = null;
  const cells = new Map();
  const ranks = orientation === 'white' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const files = orientation === 'white' ? FILES.split('') : FILES.split('').reverse();
  const kingSq = check ? Object.entries(squares).find(([, p]) => p === turn + 'K')?.[0] : null;
  for (const r of ranks) for (const f of files) {
    const sq = f + r, dark = (FILES.indexOf(f) + r) % 2 === 1;
    const cell = h('div.sq', {class: (dark ? 'dark' : 'light') + (lastMove && (lastMove.slice(0, 2) === sq || lastMove.slice(2, 4) === sq) ? ' last' : '') + (sq === kingSq ? ' check' : ''),
      'data-square': sq, role: 'gridcell', 'aria-label': sq + (squares[sq] ? ' ' + squares[sq] : '')});
    if (squares[sq]) cell.append(h('div.piece', {class: squares[sq]}));
    if (coords && f === files[0]) cell.append(h('span.coord.rank', {}, String(r)));
    if (coords && r === ranks[7]) cell.append(h('span.coord.file', {}, f));
    if (onMove) cell.addEventListener('click', () => click(sq));
    cells.set(sq, cell);
    root.append(cell);
  }
  function mark() {
    for (const [sq, c] of cells) {
      c.classList.toggle('selected', sq === selected);
      const dest = selected && byFrom.get(selected)?.some(m => m.uci.slice(2, 4) === sq);
      c.classList.toggle('dest', !!dest);
      c.classList.toggle('occupied', !!(dest && squares[sq]));
    }
  }
  function click(sq) {
    if (selected) {
      const options = (byFrom.get(selected) || []).filter(m => m.uci.slice(2, 4) === sq);
      if (options.length === 1) { selected = null; mark(); return onMove(options[0].uci); }
      if (options.length > 1) { const from = selected; selected = null; mark(); return promote(root, options, from, onMove); }
    }
    selected = byFrom.has(sq) ? (selected === sq ? null : sq) : null;
    mark();
  }
  if (onMove) root.classList.add('interactive');
  return root;
}

function promote(root, options, from, onMove) {
  const color = root.querySelector(`[data-square="${from}"] .piece`).classList.contains('wP') ? 'w' : 'b';
  const box = h('div.promotion', {role: 'dialog', 'aria-label': 'Promote to'},
    ...['q', 'r', 'b', 'n'].map(p => h('button.piece', {type: 'button', class: color + p.toUpperCase(), 'aria-label': {q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight'}[p],
      onclick: () => { box.remove(); onMove(options.find(m => m.uci.endsWith(p)).uci); }})));
  root.append(box);
}

export function miniBoard(fen, orientation, lastMove) {
  return board({fen, orientation, lastMove, size: 'mini', coords: false});
}
