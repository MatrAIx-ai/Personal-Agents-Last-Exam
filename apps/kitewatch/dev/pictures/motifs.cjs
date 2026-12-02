'use strict';
// The objects Kitewatch's pictures show, each drawn by hand in a 100×100 box: shop tools, furniture, games, pranks,
// science, history, maths, landscapes, slime and crafts, kitchen science and space. A motif takes the picture's random
// generator and its colours ({wood, wood2, plastic, plastic2, accent, metal}), so one object varies between pictures.
const {rect, circ, ell, path, line, poly, pline, g, text, STEEL, STEEL_DARK, STEEL_LIGHT, INK, hsl, SANS} = require('./kit.cjs');

const M = {
  // ---------- woodworking and tools ----------
  plane: (r, c) => rect(8, 62, 84, 11, '#3f4850', {rx: 2}) + path('M14 62 L22 45 L80 45 L88 62 Z', c.metal) +
    ell(25, 38, 7, 9, c.wood) + path('M60 45 C58 30 64 21 75 19 L80 23 C73 28 71 35 73 45 Z', c.wood) +
    path('M42 46 L53 22 L60 24 L50 47 Z', STEEL_LIGHT) + rect(44, 30, 10, 14, STEEL_DARK, {rx: 2, transform: 'rotate(24 49 37)'}) +
    (r.chance(0.5) ? path('M90 60 C96 56 98 50 97 44', 'none', {stroke: '#e8c89a', 'stroke-width': 3, 'stroke-linecap': 'round'}) +
      path('M92 66 C100 64 103 58 101 52', 'none', {stroke: '#e8c89a', 'stroke-width': 2.5, 'stroke-linecap': 'round'}) : ''),
  chisel: (r, c) => g('rotate(-35 50 50)', rect(44, 6, 12, 36, c.wood, {rx: 4}), rect(43, 40, 14, 5, STEEL_DARK, {rx: 1}),
    path('M45 45 L55 45 L56 88 L44 92 Z', STEEL_LIGHT), path('M44 92 L56 88 L56 84 L44 86 Z', '#eef3f5'), line(47, 12, 47, 38, 'rgba(0,0,0,0.15)', 1.5)),
  saw: (r, c) => path('M8 34 L72 26 L76 62 L10 70 Z', STEEL_LIGHT) + pline([10, 70, 14, 74, 18, 70, 22, 74, 26, 70, 30, 74, 34, 70, 38, 74, 42, 70, 46, 74, 50, 70, 54, 74, 58, 70, 62, 74, 66, 70, 70, 74, 74, 70], STEEL_DARK, 2) +
    path('M68 22 C88 18 96 30 94 44 C92 60 84 66 74 64 L72 52 C80 52 84 46 84 40 C84 32 78 30 72 32 Z', c.wood) + circ(73, 34, 2, '#d9c27a') + circ(74, 48, 2, '#d9c27a'),
  scraper: (r, c) => g('rotate(-12 50 50)', rect(16, 28, 66, 44, STEEL_LIGHT, {rx: 3}), rect(16, 28, 66, 6, '#eef3f5', {rx: 2}), line(20, 70, 78, 70, STEEL_DARK, 1.5)) +
    path('M58 80 C66 78 76 82 86 88', 'none', {stroke: '#e8c89a', 'stroke-width': 3, 'stroke-linecap': 'round'}) +
    path('M54 86 C62 84 70 88 80 94', 'none', {stroke: '#dcb57e', 'stroke-width': 2, 'stroke-linecap': 'round'}),
  burnisher: (r, c) => g('rotate(-30 50 50)', rect(14, 44, 34, 12, c.wood, {rx: 6}), rect(46, 47, 46, 6, STEEL_LIGHT, {rx: 3}), circ(92, 50, 3, '#eef3f5')),
  spokeshave: (r, c) => path('M6 52 C16 40 30 44 38 48 L62 48 C70 44 84 40 94 52 C86 58 72 56 62 56 L38 56 C28 56 14 58 6 52 Z', c.wood) +
    rect(36, 44, 28, 16, c.metal, {rx: 3}) + rect(40, 58, 20, 4, STEEL_LIGHT) + circ(50, 48, 3, STEEL_DARK),
  mallet: (r, c) => g('rotate(-25 50 50)', rect(46, 36, 8, 58, c.wood2, {rx: 3}), rect(22, 12, 56, 28, c.wood, {rx: 5}), line(26, 18, 74, 18, 'rgba(0,0,0,0.12)', 2)),
  clamp: (r, c) => rect(16, 10, 10, 80, STEEL_DARK, {rx: 2}) + rect(26, 10, 46, 10, STEEL_DARK) + rect(26, 64, 40, 10, c.plastic, {rx: 2}) +
    rect(58, 20, 14, 8, STEEL, {rx: 1}) + rect(62, 28, 6, 22, STEEL_LIGHT) + rect(56, 50, 18, 8, STEEL, {rx: 2}) +
    rect(66, 74, 10, 20, c.plastic, {rx: 3}) + rect(30, 46, 32, 18, c.wood, {opacity: 0.9}),
  square: (r, c) => rect(14, 16, 18, 70, c.wood, {rx: 2}) + rect(32, 20, 56, 9, STEEL_LIGHT) +
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => line(36 + i * 5.4, 20, 36 + i * 5.4, i % 2 ? 24 : 26, STEEL_DARK, 0.8)).join('') + circ(23, 30, 2, '#d9c27a') + circ(23, 70, 2, '#d9c27a'),
  gauge: (r, c) => rect(8, 44, 84, 10, c.wood, {rx: 2}) + rect(30, 26, 22, 46, c.wood2, {rx: 4}) + circ(41, 34, 3, '#d9c27a') + path('M88 54 L92 62 L84 54 Z', STEEL_DARK),
  rasp: (r, c) => g('rotate(-20 50 50)', rect(10, 44, 26, 12, c.wood, {rx: 6}), rect(36, 46, 6, 8, STEEL_DARK), path('M42 43 L92 46 L92 54 L42 57 Z', STEEL),
    [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => line(46 + i * 5, 45, 49 + i * 5, 55, STEEL_DARK, 1)).join('')),
  knife: (r, c) => g('rotate(-28 50 50)', rect(8, 44, 40, 13, c.wood, {rx: 6}), path('M48 44 L90 46 C94 48 94 52 90 54 L48 57 Z', STEEL_LIGHT), line(52, 47, 86, 48.5, '#ffffff', 1, {opacity: 0.8}), circ(18, 50, 1.8, '#d9c27a'), circ(36, 50, 1.8, '#d9c27a')),
  brace: (r, c) => pline([20, 20, 20, 40, 50, 40, 50, 60, 80, 60, 80, 80], STEEL_DARK, 5) + ell(20, 14, 9, 6, c.wood) + ell(50, 50, 4, 9, c.wood) + rect(76, 78, 8, 8, STEEL) + path('M78 86 L82 86 L81 98 L79 98 Z', STEEL_LIGHT),
  drill: (r, c) => path('M20 30 L70 30 C78 30 80 36 80 42 L80 46 C80 50 76 52 70 52 L50 52 L46 82 C46 88 30 88 30 82 L34 52 L24 52 C18 52 16 46 16 42 L16 36 C16 32 18 30 20 30 Z', c.plastic) +
    rect(80, 37, 10, 8, '#333a40') + rect(90, 39, 10, 4, STEEL_LIGHT) + rect(28, 84, 22, 10, '#2c3238', {rx: 2}) + circ(40, 41, 5, '#2c3238'),
  vise: (r, c) => rect(10, 30, 36, 40, c.metal, {rx: 3}) + rect(54, 30, 36, 40, c.metal, {rx: 3}) + rect(10, 30, 36, 8, c.wood) + rect(54, 30, 36, 8, c.wood) +
    rect(46, 50, 8, 8, STEEL_LIGHT) + rect(90, 51, 8, 6, STEEL_LIGHT) + line(98, 40, 98, 68, STEEL_DARK, 3) + rect(6, 70, 88, 10, '#3f4850', {rx: 2}),
  stone: (r, c) => rect(10, 54, 80, 16, '#4a5056', {rx: 3}) + rect(14, 40, 72, 16, c.accent === '#3a9a5b' ? '#6a8f6b' : hsl(r.int(360), 22, 58), {rx: 2}) +
    g('rotate(-18 50 34)', rect(30, 24, 46, 10, STEEL_LIGHT, {rx: 1})) + circ(26, 46, 1.2, '#ffffff', {opacity: 0.7}) + circ(70, 44, 1.5, '#ffffff', {opacity: 0.6}),
  grinder: (r, c) => rect(30, 34, 40, 30, c.plastic, {rx: 6}) + circ(20, 48, 18, STEEL_DARK) + circ(20, 48, 12, '#7c858c') + circ(80, 48, 18, STEEL_DARK) + circ(80, 48, 12, '#b6a68a') +
    rect(36, 64, 28, 18, '#3f4850') + rect(26, 82, 48, 6, '#2c3238', {rx: 2}) + path('M4 38 L10 30 L8 42 Z', '#ffcf4a') + path('M2 52 L8 46 L8 58 Z', '#ff9a3c'),
  bowl: (r, c) => ell(50, 40, 40, 11, c.wood2) + path('M10 40 C12 74 34 84 50 84 C66 84 88 74 90 40 Z', c.wood) + ell(50, 40, 32, 7, '#6b4424', {opacity: 0.55}) +
    path('M18 52 C30 60 70 60 82 52', 'none', {stroke: 'rgba(0,0,0,0.15)', 'stroke-width': 2}) + path('M22 64 C36 72 64 72 78 64', 'none', {stroke: 'rgba(0,0,0,0.12)', 'stroke-width': 2}),
  lathe: (r, c) => rect(6, 70, 88, 10, '#3f4850') + rect(8, 34, 18, 36, c.plastic, {rx: 3}) + rect(76, 40, 16, 30, c.plastic, {rx: 3}) +
    rect(26, 42, 50, 20, c.wood, {rx: 8}) + ell(51, 52, 6, 10, c.wood2) + line(30, 46, 72, 46, 'rgba(0,0,0,0.12)', 1.5) + line(30, 58, 72, 58, 'rgba(0,0,0,0.12)', 1.5),
  top: (r, c) => path('M50 92 L28 52 C28 38 72 38 72 52 Z', c.plastic) + ell(50, 50, 22, 8, c.plastic2) + rect(47, 22, 6, 24, c.wood, {rx: 2}) +
    path('M30 56 L70 56', 'none', {stroke: '#ffffff', 'stroke-width': 3, opacity: 0.6}) + path('M78 40 C86 46 86 58 78 64', 'none', {stroke: INK, 'stroke-width': 2, opacity: 0.4}),
  spoon: (r, c) => g('rotate(-38 50 50)', ell(50, 22, 14, 19, c.wood), ell(50, 22, 9, 13, c.wood2, {opacity: 0.7}), rect(46, 38, 8, 56, c.wood, {rx: 4}),
    line(48, 50, 48, 88, 'rgba(0,0,0,0.12)', 1.2)),
  axe: (r, c) => g('rotate(-20 50 50)', rect(46, 16, 8, 80, c.wood, {rx: 4}), path('M40 14 L70 10 C80 18 82 34 74 42 L40 34 Z', c.metal), path('M70 10 C80 18 82 34 74 42', 'none', {stroke: STEEL_LIGHT, 'stroke-width': 3})),
  tape: (r, c) => rect(14, 24, 52, 52, c.plastic, {rx: 12}) + circ(40, 50, 13, '#2c3238') + circ(40, 50, 6, c.plastic2) + rect(64, 64, 32, 10, '#f2d24a') +
    [0, 1, 2, 3, 4].map(i => line(68 + i * 6, 64, 68 + i * 6, 68, INK, 1)).join('') + rect(94, 60, 4, 16, STEEL_DARK),
  ruler: (r, c) => g('rotate(-14 50 50)', rect(4, 40, 92, 18, STEEL_LIGHT, {rx: 1}),
    [...Array(18).keys()].map(i => line(8 + i * 5, 40, 8 + i * 5, i % 2 ? 45 : 49, INK, 0.9)).join(''),
    text(30, 55, '1', 7, INK, {'font-family': SANS, 'font-weight': 700}), text(55, 55, '2', 7, INK, {'font-family': SANS, 'font-weight': 700}), text(80, 55, '3', 7, INK, {'font-family': SANS, 'font-weight': 700})),
  sandpaper: (r, c) => g('rotate(-8 50 50)', rect(14, 26, 70, 50, '#d8b56a', {rx: 2}),
    [...Array(40).keys()].map(i => circ(18 + (i * 37) % 62, 30 + (i * 23) % 42, 0.9, '#9a7a3a')).join('')) + rect(26, 50, 52, 26, c.plastic, {rx: 6}) + rect(26, 72, 52, 6, '#2c3238', {rx: 2}),
  glue: (r, c) => path('M34 34 L66 34 L70 88 C70 92 30 92 30 88 Z', '#f5f1e6') + rect(30, 54, 40, 22, c.plastic) + path('M40 34 L44 20 L56 20 L60 34 Z', c.plastic2) +
    path('M47 20 L50 8 L53 20 Z', c.plastic2) + text(50, 69, 'GLUE', 10, '#ffffff', {'font-family': SANS}),
  level: (r, c) => rect(6, 38, 88, 24, c.plastic, {rx: 3}) + rect(38, 42, 24, 16, '#e9f2ea', {rx: 6}) + ell(50, 50, 8, 4, '#9fd96a') + line(44, 42, 44, 58, INK, 1) + line(56, 42, 56, 58, INK, 1),
  pencil: (r, c) => g('rotate(-30 50 50)', rect(14, 44, 62, 12, '#f2c234'), path('M76 44 L92 50 L76 56 Z', '#e8c89a'), path('M86 48 L92 50 L86 52 Z', INK), rect(8, 44, 8, 12, '#e98a8a', {rx: 2}), line(14, 50, 76, 50, '#d9a722', 1)),
  hinge: (r, c) => rect(16, 24, 30, 52, '#c9a24a', {rx: 3}) + rect(54, 24, 30, 52, '#c9a24a', {rx: 3}) + rect(44, 22, 12, 56, '#a8842f', {rx: 5}) +
    [30, 50, 70].map(y => circ(31, y - 4, 3, '#7a5f22') + circ(69, y - 4, 3, '#7a5f22')).join(''),
  dovetail: (r, c) => rect(10, 20, 80, 30, c.wood) + poly([22, 50, 34, 50, 38, 76, 18, 76], c.wood) + poly([50, 50, 62, 50, 66, 76, 46, 76], c.wood) +
    poly([10, 80, 10, 50, 22, 50, 18, 76, 38, 76, 34, 50, 50, 50, 46, 76, 66, 76, 62, 50, 90, 50, 90, 80], c.wood2) +
    line(10, 50, 90, 50, 'rgba(0,0,0,0.3)', 1),
  tenon: (r, c) => rect(6, 30, 46, 40, c.wood) + rect(52, 40, 22, 20, c.wood) + rect(78, 18, 18, 64, c.wood2) + rect(82, 40, 10, 20, '#5a3a1e', {opacity: 0.7}) + path('M60 50 L72 50', 'none', {stroke: INK, 'stroke-width': 2, 'stroke-dasharray': '2 3'}),
  log: (r, c) => rect(14, 36, 66, 36, c.wood2) + ell(80, 54, 12, 18, '#e3bf86') + ell(80, 54, 8, 12, 'none', {stroke: c.wood2, 'stroke-width': 1.2}) +
    ell(80, 54, 4, 6, 'none', {stroke: c.wood2, 'stroke-width': 1.2}) + ell(14, 54, 12, 18, '#6b4424') + line(24, 44, 66, 44, 'rgba(0,0,0,0.2)', 1.5) + line(22, 62, 70, 62, 'rgba(0,0,0,0.2)', 1.5),
  slab: (r, c) => path('M6 40 C24 30 46 36 60 32 C74 28 86 34 94 30 L94 70 C80 74 66 68 50 72 C34 76 20 70 6 72 Z', c.wood) +
    path('M14 50 C30 44 50 52 70 46 C80 44 88 48 92 46', 'none', {stroke: 'rgba(0,0,0,0.18)', 'stroke-width': 2}) + path('M12 62 C30 58 46 64 66 58', 'none', {stroke: 'rgba(0,0,0,0.15)', 'stroke-width': 2}) +
    rect(6, 70, 88, 6, c.wood2),
  chair: (r, c) => rect(24, 8, 6, 62, c.wood) + rect(64, 8, 6, 62, c.wood) + [18, 30, 42].map(y => rect(28, y, 38, 5, c.wood2, {rx: 2})).join('') +
    rect(18, 52, 58, 8, c.wood, {rx: 2}) + rect(22, 60, 6, 34, c.wood) + rect(66, 60, 6, 34, c.wood) + rect(28, 78, 40, 4, c.wood2),
  stool: (r, c) => ell(50, 34, 36, 10, c.wood) + ell(50, 32, 30, 6, c.wood2, {opacity: 0.5}) + path('M26 40 L16 92 L22 92 L32 42 Z', c.wood) + path('M74 40 L84 92 L78 92 L68 42 Z', c.wood) +
    path('M48 44 L48 92 L54 92 L54 44 Z', c.wood2) + rect(22, 68, 58, 4, c.wood2, {rx: 2}),
  table: (r, c) => rect(4, 34, 92, 10, c.wood, {rx: 2}) + rect(10, 44, 80, 8, c.wood2) + rect(14, 52, 7, 40, c.wood) + rect(79, 52, 7, 40, c.wood) +
    (r.chance(0.5) ? rect(21, 74, 58, 5, c.wood2) : '') + line(12, 38, 88, 38, 'rgba(255,255,255,0.25)', 1.5),
  trestle: (r, c) => rect(4, 30, 92, 10, c.wood, {rx: 2}) + rect(18, 40, 8, 40, c.wood2) + rect(74, 40, 8, 40, c.wood2) + rect(8, 80, 28, 8, c.wood, {rx: 3}) +
    rect(64, 80, 28, 8, c.wood, {rx: 3}) + rect(26, 56, 48, 7, c.wood) + rect(30, 54, 5, 11, '#5a3a1e'),
  cabinet: (r, c) => rect(16, 10, 68, 82, c.wood) + rect(20, 14, 60, 36, c.wood2) + rect(24, 18, 52, 28, c.wood, {opacity: 0.6}) +
    [54, 66, 78].map(y => rect(20, y, 60, 10, c.wood2) + rect(46, y + 4, 8, 2.4, '#3a2a18', {rx: 1})).join(''),
  drawers: (r, c) => rect(12, 14, 76, 78, c.wood) + [18, 37, 56, 75].map(y => rect(16, y, 68, 16, c.wood2, {rx: 1}) + circ(36, y + 8, 2.4, '#3a2a18') + circ(64, y + 8, 2.4, '#3a2a18')).join(''),
  bookcase: (r, c) => rect(16, 6, 68, 88, c.wood) + [8, 36, 64].map((y, i) => rect(20, y, 60, 24, '#3a2a18', {opacity: 0.85}) +
    [0, 1, 2, 3, 4, 5].map(k => rect(22 + k * 9, y + 4 + (k % 3) * 2, 7, 20 - (k % 3) * 2, hsl((i * 70 + k * 47) % 360, 45, 45))).join('')).join(''),
  box: (r, c) => path('M14 44 L50 30 L86 44 L50 58 Z', c.wood2) + path('M14 44 L14 76 L50 90 L50 58 Z', c.wood) + path('M86 44 L86 76 L50 90 L50 58 Z', c.wood2) +
    line(14, 52, 50, 66, 'rgba(0,0,0,0.25)', 1.5) + line(86, 52, 50, 66, 'rgba(0,0,0,0.25)', 1.5),
  chest: (r, c) => rect(10, 40, 80, 48, c.wood) + path('M10 40 C10 22 90 22 90 40 Z', c.wood2) + rect(10, 38, 80, 5, '#5a3a1e') + rect(44, 44, 12, 12, '#c9a24a', {rx: 2}) + circ(50, 50, 2, '#5a3a1e'),
  bench: (r, c) => rect(4, 40, 92, 12, c.wood, {rx: 2}) + rect(12, 52, 8, 38, c.wood2) + rect(80, 52, 8, 38, c.wood2) + rect(12, 72, 76, 6, c.wood2) +
    rect(6, 30, 14, 10, STEEL_DARK) + circ(50, 44, 2, '#3a2a18') + circ(62, 44, 2, '#3a2a18'),
  desk: (r, c) => rect(6, 36, 88, 8, c.wood) + rect(10, 44, 26, 48, c.wood2) + rect(14, 50, 18, 12, c.wood, {opacity: 0.7}) + rect(14, 68, 18, 12, c.wood, {opacity: 0.7}) +
    rect(82, 44, 8, 48, c.wood2) + rect(52, 18, 30, 18, '#2c3238', {rx: 2}) + rect(55, 21, 24, 12, '#7fc6e8'),
  brush: (r, c) => g('rotate(-35 50 50)', rect(44, 4, 12, 44, c.wood, {rx: 5}), rect(42, 46, 16, 10, STEEL), path('M42 56 L58 56 L60 82 C56 88 44 88 40 82 Z', '#3a2a18'),
    path('M40 82 C44 88 56 88 60 82 L60 76 L40 76 Z', c.accent)),
  can: (r, c) => ell(50, 26, 28, 8, STEEL) + rect(22, 26, 56, 58, c.plastic) + ell(50, 84, 28, 8, c.plastic) + rect(22, 42, 56, 26, '#f5f1e6') +
    text(50, 60, c.label || 'FINISH', 11, INK, {'font-family': SANS}) + path('M30 20 C30 6 70 6 70 20', 'none', {stroke: STEEL_DARK, 'stroke-width': 2.5}),
  jar: (r, c) => rect(28, 14, 44, 10, c.metal, {rx: 2}) + path('M24 26 C24 22 76 22 76 26 L78 84 C78 92 22 92 22 84 Z', 'rgba(220,240,250,0.55)', {stroke: '#ffffff', 'stroke-width': 2}) +
    path('M24 56 L76 56 L78 84 C78 92 22 92 22 84 Z', c.accent, {opacity: 0.85}) + line(32, 32, 32, 76, '#ffffff', 3, {opacity: 0.5}),
  glasses: (r, c) => path('M8 44 C8 30 46 30 46 44 C46 62 8 62 8 44 Z', 'rgba(170,220,250,0.6)', {stroke: c.plastic, 'stroke-width': 4}) +
    path('M54 44 C54 30 92 30 92 44 C92 62 54 62 54 44 Z', 'rgba(170,220,250,0.6)', {stroke: c.plastic, 'stroke-width': 4}) + path('M46 42 C48 38 52 38 54 42', 'none', {stroke: c.plastic, 'stroke-width': 4}),
  earmuffs: (r, c) => path('M20 54 C20 14 80 14 80 54', 'none', {stroke: c.plastic, 'stroke-width': 8, 'stroke-linecap': 'round'}) + ell(20, 62, 12, 18, c.plastic2) + ell(80, 62, 12, 18, c.plastic2),
  screwdriver: (r, c) => g('rotate(-40 50 50)', rect(38, 6, 24, 40, c.plastic, {rx: 8}), rect(46, 46, 8, 40, STEEL_LIGHT), path('M46 86 L54 86 L52 96 L48 96 Z', STEEL),
    line(44, 12, 44, 40, 'rgba(255,255,255,0.4)', 2)),
  hammer: (r, c) => g('rotate(-25 50 50)', rect(46, 30, 8, 64, c.wood, {rx: 3}), path('M24 18 L70 18 C80 18 84 24 84 30 L70 30 L70 38 L24 38 Z', STEEL_DARK), path('M84 30 C90 30 94 24 92 18', 'none', {stroke: STEEL_DARK, 'stroke-width': 5})),
  router: (r, c) => rect(28, 20, 44, 50, c.plastic, {rx: 8}) + rect(16, 34, 12, 20, '#2c3238', {rx: 5}) + rect(72, 34, 12, 20, '#2c3238', {rx: 5}) +
    rect(20, 70, 60, 10, '#2c3238', {rx: 2}) + rect(46, 80, 8, 14, STEEL_LIGHT) + circ(50, 36, 6, '#2c3238'),
  vacuum: (r, c) => rect(16, 36, 46, 52, c.plastic, {rx: 8}) + ell(39, 36, 23, 8, '#2c3238') + path('M58 52 C80 52 90 40 86 22', 'none', {stroke: '#2c3238', 'stroke-width': 7, 'stroke-linecap': 'round'}) +
    circ(24, 90, 5, '#2c3238') + circ(54, 90, 5, '#2c3238'),
  calipers: (r, c) => rect(10, 26, 80, 10, STEEL_LIGHT) + path('M14 36 L22 36 L22 82 L14 76 Z', STEEL_LIGHT) + rect(44, 22, 28, 22, STEEL, {rx: 3}) + rect(48, 26, 20, 10, '#9fbf7a') +
    path('M50 44 L58 44 L58 82 L50 76 Z', STEEL) + text(58, 34, '12.7', 7, INK, {'font-family': SANS}),
  bandsaw: (r, c) => rect(28, 6, 44, 84, c.plastic, {rx: 10}) + rect(36, 44, 28, 6, STEEL_LIGHT) + rect(10, 50, 80, 6, '#3f4850') + line(50, 14, 50, 82, STEEL_DARK, 1.5) + rect(40, 90, 20, 6, '#2c3238'),
  toolbox: (r, c) => rect(10, 40, 80, 48, c.plastic, {rx: 4}) + rect(10, 54, 80, 6, '#00000033') + path('M34 40 L34 28 L66 28 L66 40', 'none', {stroke: STEEL_DARK, 'stroke-width': 6}) +
    rect(44, 50, 12, 12, STEEL_LIGHT, {rx: 2}),
  trophy: (r, c) => path('M28 14 L72 14 L70 44 C68 58 32 58 30 44 Z', '#f2c234') + path('M28 20 C14 20 14 40 30 42', 'none', {stroke: '#f2c234', 'stroke-width': 5}) +
    path('M72 20 C86 20 86 40 70 42', 'none', {stroke: '#f2c234', 'stroke-width': 5}) + rect(44, 56, 12, 16, '#d9a722') + rect(32, 72, 36, 12, '#8a5a2b', {rx: 2}) + text(50, 42, '1', 22, '#b07d12'),
  money: (r, c) => [0, 1, 2, 3].map(i => ell(36, 82 - i * 9, 20, 6, '#e3b93c', {stroke: '#a37d1c', 'stroke-width': 1.5})).join('') +
    rect(48, 30, 46, 26, '#7fbf7a', {rx: 3, transform: 'rotate(-12 70 43)'}) + text(70, 49, '$', 18, '#2f6b2a', {transform: 'rotate(-12 70 43)'}),
  // ---------- games ----------
  controller: (r, c) => path('M20 34 C8 34 4 50 6 66 C8 82 20 84 28 74 L36 64 L64 64 L72 74 C80 84 92 82 94 66 C96 50 92 34 80 34 Z', c.plastic) +
    rect(18, 46, 16, 5, '#ffffff', {rx: 1}) + rect(23.5, 40.5, 5, 16, '#ffffff', {rx: 1}) + circ(72, 44, 4, '#f2c234') + circ(80, 52, 4, '#3a9a5b') + circ(64, 52, 4, '#2f6fd1') + circ(72, 60, 4, '#d6453d'),
  kart: (r, c) => path('M12 62 L22 44 L58 44 L66 34 L80 34 L86 52 L92 62 Z', c.plastic) + circ(26, 68, 11, '#2c3238') + circ(26, 68, 4, STEEL_LIGHT) + circ(78, 68, 11, '#2c3238') +
    circ(78, 68, 4, STEEL_LIGHT) + circ(48, 34, 9, c.plastic2) + rect(40, 28, 16, 6, '#2c3238', {rx: 2}) + text(56, 58, String(1 + r.int(9)), 13, '#ffffff') +
    line(2, 50, 10, 50, '#ffffff', 2, {opacity: 0.7}) + line(0, 58, 8, 58, '#ffffff', 2, {opacity: 0.6}),
  banana: (r, c) => path('M14 30 C22 70 60 86 88 64 C76 66 58 66 42 54 C30 44 24 34 22 26 Z', '#f5d03b') + path('M14 30 L22 26 L20 22 Z', '#6b4b1a') +
    path('M22 30 C30 58 56 72 82 66', 'none', {stroke: '#d9a722', 'stroke-width': 2}),
  sprite: (r, c) => {
    const px = (x, y, w, h, f) => rect(20 + x * 6, 8 + y * 6, w * 6, h * 6, f);
    return px(3, 0, 6, 2, c.plastic) + px(2, 2, 8, 1, c.plastic) + px(3, 3, 6, 4, '#f6d3b3') + px(4, 4, 1, 1, INK) + px(7, 4, 1, 1, INK) + px(5, 6, 2, 1, '#c0503a') +
      px(2, 7, 8, 5, c.plastic2) + px(0, 8, 2, 3, '#f6d3b3') + px(10, 8, 2, 3, '#f6d3b3') + px(3, 12, 2, 2, '#2c3238') + px(7, 12, 2, 2, '#2c3238');
  },
  sword: (r, c) => g('rotate(35 50 50)', path('M46 6 L54 6 L54 62 L50 68 L46 62 Z', STEEL_LIGHT), rect(34, 62, 32, 6, '#c9a24a', {rx: 2}), rect(46, 68, 8, 18, c.wood, {rx: 2}), circ(50, 90, 5, '#c9a24a')) +
    path('M10 60 C10 46 30 40 30 40 C30 40 50 46 50 60 C50 80 30 92 30 92 C30 92 10 80 10 60 Z', c.plastic, {opacity: 0.95}) + path('M30 48 L30 84 M16 62 L44 62', 'none', {stroke: '#f2c234', 'stroke-width': 4}),
  castle: (r, c) => rect(16, 40, 68, 52, '#b9b2a6') + [16, 30, 44, 58, 72].map(x => rect(x, 32, 9, 9, '#b9b2a6')).join('') + rect(8, 24, 20, 68, '#a39b8f') + rect(72, 24, 20, 68, '#a39b8f') +
    path('M4 24 L18 8 L32 24 Z', c.plastic) + path('M68 24 L82 8 L96 24 Z', c.plastic) + path('M40 92 L40 66 C40 56 60 56 60 66 L60 92 Z', '#4a3a2a') + rect(15, 40, 6, 10, '#3a3a44') + rect(79, 40, 6, 10, '#3a3a44'),
  lighthouse: (r, c) => path('M38 92 L44 30 L56 30 L62 92 Z', '#f3efe6') + path('M40.5 70 L59.5 70 L60.5 80 L39.5 80 Z', c.plastic) + path('M42.5 46 L57.5 46 L58.3 56 L41.7 56 Z', c.plastic) +
    rect(40, 20, 20, 10, '#2c3238') + rect(43, 22, 14, 7, '#ffe07a') + path('M38 20 L50 10 L62 20 Z', c.plastic) + path('M58 25 L98 12 L98 38 Z', '#ffe07a', {opacity: 0.45}) + rect(30, 90, 40, 6, '#6a6a6a'),
  map: (r, c) => path('M8 22 L36 14 L64 22 L92 14 L92 82 L64 90 L36 82 L8 90 Z', '#f2e6c4') + path('M36 14 L36 82 M64 22 L64 90', 'none', {stroke: '#d4c49c', 'stroke-width': 1.5}) +
    path('M16 40 C26 34 34 48 44 42 C54 36 60 52 72 46 C80 42 86 50 88 48', 'none', {stroke: '#5aa0c8', 'stroke-width': 3}) + path('M20 70 L30 60 L38 66 L48 56', 'none', {stroke: '#7a9a5a', 'stroke-width': 2}) +
    path('M62 64 L70 72 M70 64 L62 72', 'none', {stroke: '#c0392b', 'stroke-width': 3}) + path('M28 52 C28 44 38 44 38 52 C38 58 33 64 33 64 C33 64 28 58 28 52 Z', '#c0392b') + circ(33, 51, 2, '#ffffff'),
  ship: (r, c) => path('M10 64 L90 64 L80 82 L20 82 Z', c.wood2) + rect(48, 14, 3, 50, '#5a3a1e') + path('M52 18 L80 40 L52 46 Z', '#f5f1e6') + path('M47 20 L22 44 L47 50 Z', '#ece4d0') +
    path('M50 14 L62 10 L50 6 Z', c.plastic) + path('M0 84 C12 78 22 90 34 84 C46 78 56 90 68 84 C80 78 90 90 100 84 L100 100 L0 100 Z', '#3f86c4'),
  boat: (r, c) => path('M8 56 L92 56 L74 78 L26 78 Z', c.plastic) + path('M50 16 L50 56 L20 56 Z', '#f5f1e6') + path('M54 22 L54 56 L80 56 Z', c.plastic2) + rect(49, 14, 3, 44, INK) +
    path('M0 80 C12 74 22 86 34 80 C46 74 56 86 68 80 C80 74 90 86 100 80 L100 100 L0 100 Z', '#3f86c4'),
  chart: (r, c) => rect(8, 10, 84, 80, '#ffffff', {rx: 4}) + line(18, 80, 86, 80, INK, 2) + line(18, 80, 18, 18, INK, 2) +
    [[24, 54], [38, 40], [52, 60], [66, 28], [80, 46]].map(([x, h], i) => rect(x - 4, 80 - h, 9, h, i === 3 ? c.accent : c.plastic)).join('') + pline([20, 66, 34, 52, 48, 58, 62, 30, 78, 40], '#c0392b', 2.5),
  turnip: (r, c) => path('M50 92 C30 86 20 70 22 56 C24 40 38 34 50 34 C62 34 76 40 78 56 C80 70 70 86 50 92 Z', '#f1e8f2') + path('M22 56 C24 40 38 34 50 34 C62 34 76 40 78 56 C64 50 36 50 22 56 Z', '#a14fa8') +
    path('M50 34 C44 20 34 14 26 12 C34 22 40 28 46 34 Z', '#4f9a3a') + path('M50 34 C52 18 60 8 70 6 C64 18 58 26 54 34 Z', '#5fb046') + path('M50 92 L50 98', 'none', {stroke: '#d6c6d8', 'stroke-width': 2}),
  frog: (r, c) => ell(50, 64, 34, 22, '#5fb046') + circ(32, 40, 12, '#5fb046') + circ(68, 40, 12, '#5fb046') + circ(32, 40, 7, '#ffffff') + circ(68, 40, 7, '#ffffff') +
    circ(33, 41, 3.5, INK) + circ(67, 41, 3.5, INK) + path('M34 66 C42 74 58 74 66 66', 'none', {stroke: '#2f6b2a', 'stroke-width': 3, 'stroke-linecap': 'round'}) +
    ell(22, 84, 12, 5, '#4f9a3a') + ell(78, 84, 12, 5, '#4f9a3a') + (c.hat ? path('M30 30 L50 8 L70 30 Z', c.plastic) : ''),
  cartridge: (r, c) => path('M18 10 L82 10 L82 90 L18 90 L18 26 Z', '#8d8f94') + rect(26, 22, 48, 40, c.plastic, {rx: 3}) + circ(50, 40, 10, '#f2c234') + rect(30, 70, 40, 14, '#5f6166') +
    [0, 1, 2, 3, 4, 5, 6].map(i => rect(32 + i * 5.4, 84, 3, 6, '#d9b23a')).join(''),
  ghost: (r, c) => path('M24 92 L24 44 C24 20 76 20 76 44 L76 92 L68 84 L60 92 L50 84 L40 92 L32 84 Z', '#f5f7fa') + ell(40, 46, 5, 7, INK) + ell(60, 46, 5, 7, INK) + ell(50, 64, 6, 8, INK),
  skeleton: (r, c) => circ(50, 24, 14, '#f5f1e6') + circ(45, 22, 3.5, INK) + circ(55, 22, 3.5, INK) + rect(46, 30, 8, 3, INK, {opacity: 0.5}) + rect(48, 38, 4, 40, '#f5f1e6') +
    [44, 52, 60].map(y => rect(38, y, 24, 4, '#f5f1e6', {rx: 2})).join('') + line(38, 46, 18, 32, '#f5f1e6', 4) + line(62, 46, 80, 60, '#f5f1e6', 4) + line(48, 78, 38, 96, '#f5f1e6', 4) + line(52, 78, 62, 96, '#f5f1e6', 4),
  note: (r, c) => circ(30, 76, 12, c.plastic) + circ(70, 66, 12, c.plastic) + rect(39, 22, 5, 54, c.plastic) + rect(79, 12, 5, 54, c.plastic) + path('M39 22 L84 12 L84 24 L39 34 Z', c.plastic),
  cat: (r, c) => path('M22 40 L28 12 L44 30 L56 30 L72 12 L78 40 C84 52 82 74 70 84 C60 92 40 92 30 84 C18 74 16 52 22 40 Z', c.fur || '#e9a55a') +
    ell(38, 52, 6, 7, '#ffffff') + ell(62, 52, 6, 7, '#ffffff') + ell(38, 53, 3, 5, '#2c6e3a') + ell(62, 53, 3, 5, '#2c6e3a') + path('M46 64 L54 64 L50 69 Z', '#e07a8a') +
    path('M50 69 C48 74 42 74 40 72 M50 69 C52 74 58 74 60 72', 'none', {stroke: INK, 'stroke-width': 1.5}) + line(14, 62, 34, 64, INK, 1) + line(66, 64, 86, 62, INK, 1),
  bridge: (r, c) => rect(0, 44, 100, 8, '#9a8f80') + path('M8 92 L8 60 C8 50 26 50 26 60 L26 92 Z', '#b9b2a6') + path('M74 92 L74 60 C74 50 92 50 92 60 L92 92 Z', '#b9b2a6') +
    path('M26 92 L26 60 C26 30 74 30 74 60 L74 92 L66 92 L66 62 C66 42 34 42 34 62 L34 92 Z', '#a39b8f') + path('M0 88 C20 82 30 94 50 88 C70 82 80 94 100 88 L100 100 L0 100 Z', '#4a8fc8'),
  clock: (r, c) => circ(50, 50, 40, c.plastic) + circ(50, 50, 33, '#fbf8f0') + [...Array(12).keys()].map(i => { const a = i * Math.PI / 6; return line(50 + Math.sin(a) * 27, 50 - Math.cos(a) * 27, 50 + Math.sin(a) * 31, 50 - Math.cos(a) * 31, INK, i % 3 ? 1.2 : 2.5); }).join('') +
    line(50, 50, 50 + Math.sin(r.range(0, 6.28)) * 16, 50 - 18, INK, 3.5) + line(50, 50, 72, 56, INK, 2.5) + circ(50, 50, 3, '#c0392b'),
  hourglass: (r, c) => rect(22, 8, 56, 8, c.wood, {rx: 2}) + rect(22, 84, 56, 8, c.wood, {rx: 2}) + path('M28 16 L72 16 C72 40 54 44 54 50 C54 56 72 60 72 84 L28 84 C28 60 46 56 46 50 C46 44 28 40 28 16 Z', 'rgba(220,240,250,0.6)', {stroke: '#ffffff', 'stroke-width': 1.5}) +
    path('M34 24 L66 24 C62 36 54 42 50 48 C46 42 38 36 34 24 Z', '#e3bf6a') + path('M36 84 C40 72 46 68 50 66 C54 68 60 72 64 84 Z', '#e3bf6a') + line(50, 50, 50, 66, '#e3bf6a', 1.5),
  moon: (r, c) => path('M62 10 C36 14 22 40 30 64 C38 88 66 96 86 80 C64 82 46 68 44 46 C42 30 50 16 62 10 Z', '#f3e9b8') + circ(46, 64, 4, '#e0d39a') + circ(56, 78, 3, '#e0d39a'),
  star: (r, c) => poly([50, 8, 61, 38, 94, 38, 67, 57, 78, 90, 50, 70, 22, 90, 33, 57, 6, 38, 39, 38], '#ffd447', {stroke: '#f0a92a', 'stroke-width': 2}),
  comet: (r, c) => path('M70 30 L10 80 L20 86 L74 38 Z', '#ffd78a', {opacity: 0.5}) + path('M68 28 L24 92 L74 36 Z', '#ffffff', {opacity: 0.4}) + circ(74, 30, 13, '#fff3c4') + circ(74, 30, 8, '#ffffff'),
  planet: (r, c) => circ(50, 50, 30, c.planet || '#d9844a') + path('M22 40 C40 36 64 44 80 40', 'none', {stroke: 'rgba(0,0,0,0.15)', 'stroke-width': 4}) +
    path('M20 56 C40 52 62 60 80 56', 'none', {stroke: 'rgba(255,255,255,0.2)', 'stroke-width': 3}) + ell(50, 52, 46, 10, 'none', {stroke: '#f0d9a0', 'stroke-width': 4, transform: 'rotate(-14 50 52)', opacity: c.ring ? 1 : 0}) + circ(64, 60, 5, 'rgba(0,0,0,0.18)'),
  blackhole: (r, c) => ell(50, 50, 46, 14, '#ff9a3c', {opacity: 0.8, transform: 'rotate(-12 50 50)'}) + ell(50, 50, 38, 10, '#ffd447', {opacity: 0.7, transform: 'rotate(-12 50 50)'}) + circ(50, 50, 18, '#05060a', {stroke: '#ffcf7a', 'stroke-width': 2}),
  rocket: (r, c) => path('M50 6 C66 20 68 46 64 70 L36 70 C32 46 34 20 50 6 Z', '#f5f7fa') + path('M50 6 C58 13 62 22 63 30 L37 30 C38 22 42 13 50 6 Z', c.plastic) + circ(50, 42, 7, '#7fc6e8', {stroke: STEEL_DARK, 'stroke-width': 2}) +
    path('M36 56 L22 74 L36 70 Z', c.plastic) + path('M64 56 L78 74 L64 70 Z', c.plastic) + path('M40 70 L50 96 L60 70 Z', '#ff9a3c') + path('M44 70 L50 86 L56 70 Z', '#ffe07a'),
  sun: (r, c) => [...Array(12).keys()].map(i => { const a = i * Math.PI / 6; return line(50 + Math.cos(a) * 30, 50 + Math.sin(a) * 30, 50 + Math.cos(a) * 44, 50 + Math.sin(a) * 44, '#ffb020', 5); }).join('') + circ(50, 50, 24, '#ffd447'),
  // ---------- pranks and comedy ----------
  eyes: (r, c) => circ(32, 50, 20, '#ffffff', {stroke: INK, 'stroke-width': 2}) + circ(70, 50, 20, '#ffffff', {stroke: INK, 'stroke-width': 2}) + circ(26 + r.int(12), 56, 9, INK) + circ(64 + r.int(12), 42 + r.int(14), 9, INK),
  rooster: (r, c) => path('M30 90 L34 74 L46 74 L42 90 Z', '#e0a030') + ell(50, 60, 28, 22, '#f5f1e6') + path('M70 52 C84 36 90 54 80 64 C90 62 92 76 76 74 Z', c.plastic) +
    circ(36, 34, 13, '#f5f1e6') + path('M28 22 C30 14 34 18 36 14 C38 18 42 14 44 22 Z', '#d6453d') + path('M22 36 L12 40 L22 42 Z', '#f2b632') + circ(33, 32, 2.5, INK) + ell(28, 46, 4, 6, '#d6453d'),
  parrot: (r, c) => ell(50, 56, 20, 30, '#3a9a5b') + circ(50, 28, 16, '#d6453d') + path('M60 28 C70 28 72 40 64 42 L58 34 Z', '#f2d24a') + circ(52, 24, 3, INK) +
    path('M38 70 L30 96 L46 80 Z', '#2f6fd1') + path('M62 70 L70 96 L54 80 Z', '#f2b632'),
  bird: (r, c) => ell(46, 56, 26, 18, c.bird || '#9aa5ad') + circ(70, 40, 12, c.bird || '#9aa5ad') + path('M80 40 L92 44 L80 46 Z', '#f2b632') + circ(73, 38, 2.4, INK) +
    path('M30 50 C40 30 56 34 58 50 Z', 'rgba(0,0,0,0.15)') + path('M22 58 L6 52 L14 64 Z', c.bird || '#9aa5ad') + line(42, 74, 40, 88, '#e0a030', 2.5) + line(52, 74, 54, 88, '#e0a030', 2.5),
  penguin: (r, c) => ell(50, 56, 26, 36, '#1d232a') + ell(50, 62, 17, 27, '#ffffff') + circ(43, 36, 3, '#ffffff') + circ(57, 36, 3, '#ffffff') + circ(43, 36, 1.5, INK) + circ(57, 36, 1.5, INK) +
    path('M46 42 L54 42 L50 48 Z', '#f2b632') + ell(40, 92, 9, 4, '#f2b632') + ell(60, 92, 9, 4, '#f2b632') + path('M24 52 L12 70 L26 64 Z', '#1d232a') + path('M76 52 L88 70 L74 64 Z', '#1d232a'),
  sock: (r, c) => path('M34 6 L64 6 L64 54 C64 60 70 62 80 66 C94 72 92 92 78 94 C64 96 44 88 38 78 C34 72 34 64 34 56 Z', c.plastic) + rect(34, 6, 30, 12, '#f5f1e6') +
    [26, 36, 46].map(y => rect(34, y, 30, 4, c.plastic2)).join('') + path('M70 80 C76 82 82 88 80 92', 'none', {stroke: c.plastic2, 'stroke-width': 4}),
  sticky: (r, c) => g('rotate(-8 50 50)', rect(14, 14, 64, 64, '#ffe466'), path('M14 70 L22 78 L14 78 Z', '#e8c93c'), line(22, 32, 68, 32, '#5a6b8a', 2), line(22, 44, 62, 44, '#5a6b8a', 2), line(22, 56, 56, 56, '#5a6b8a', 2)) +
    g('rotate(10 70 66)', rect(48, 46, 44, 44, '#7fd1e8')),
  house: (r, c) => path('M10 48 L50 14 L90 48 Z', c.plastic) + rect(18, 48, 64, 44, '#f3e6cc') + rect(42, 62, 16, 30, c.wood2) + rect(24, 58, 12, 12, '#a7d4ee') + rect(64, 58, 12, 12, '#a7d4ee') + circ(54, 78, 1.5, '#f2c234'),
  doorbell: (r, c) => rect(30, 10, 40, 80, '#2c3238', {rx: 12}) + circ(50, 34, 10, '#7fc6e8') + circ(50, 66, 11, c.plastic) + circ(50, 66, 6, '#ffffff', {opacity: 0.6}) +
    path('M78 40 C86 46 86 56 78 62 M84 34 C96 44 96 58 84 68', 'none', {stroke: c.accent, 'stroke-width': 3, 'stroke-linecap': 'round'}),
  remote: (r, c) => rect(32, 6, 36, 90, '#2c3238', {rx: 10}) + circ(50, 20, 6, '#d6453d') + [0, 1, 2, 3].map(row => [0, 1, 2].map(col => circ(40 + col * 10, 38 + row * 11, 3.5, '#8d96a0')).join('')).join('') + rect(42, 82, 16, 6, c.plastic, {rx: 3}),
  confetti: (r, c) => [...Array(26).keys()].map(i => rect(6 + r.int(86), 6 + r.int(86), 4 + r.int(5), 3 + r.int(4), hsl(r.int(360), 80, 60), {transform: 'rotate(' + r.int(180) + ' 50 50)'})).join('') +
    poly([50, 30, 56, 46, 72, 46, 60, 56, 64, 72, 50, 62, 36, 72, 40, 56, 28, 46, 44, 46], '#ffd447'),
  dragon: (r, c) => path('M20 80 C10 60 20 40 40 40 C40 26 52 18 64 20 C78 22 84 34 80 44 C90 46 94 58 86 64 C78 70 70 64 66 58 C64 70 58 82 46 86 C36 90 26 88 20 80 Z', '#5fb046') +
    path('M40 40 C36 24 26 20 18 24 C26 30 30 36 34 44 Z', '#4f9a3a') + circ(66, 34, 4, '#ffffff') + circ(67, 34, 2, INK) + path('M72 46 C76 48 80 46 82 44', 'none', {stroke: '#2f6b2a', 'stroke-width': 2}) +
    path('M54 24 L58 12 L62 22 Z', '#f2d24a') + path('M66 20 L72 10 L74 22 Z', '#f2d24a') + path('M30 82 C28 90 36 94 40 88', 'none', {stroke: '#4f9a3a', 'stroke-width': 4}),
  snowman: (r, c) => circ(50, 72, 22, '#ffffff', {stroke: '#d0dbe4', 'stroke-width': 1.5}) + circ(50, 38, 16, '#ffffff', {stroke: '#d0dbe4', 'stroke-width': 1.5}) + rect(36, 10, 28, 14, INK, {rx: 2}) + rect(30, 22, 40, 4, INK) +
    circ(44, 36, 2, INK) + circ(56, 36, 2, INK) + path('M50 40 L64 44 L50 44 Z', '#ef7d2d') + rect(36, 50, 28, 6, c.plastic, {rx: 3}) + circ(50, 66, 2, INK) + circ(50, 76, 2, INK),
  snowflake: (r, c) => [0, 1, 2, 3, 4, 5].map(i => g('rotate(' + i * 60 + ' 50 50)', line(50, 50, 50, 10, '#ffffff', 4), line(50, 24, 42, 16, '#ffffff', 3), line(50, 24, 58, 16, '#ffffff', 3), line(50, 36, 44, 30, '#ffffff', 2.5), line(50, 36, 56, 30, '#ffffff', 2.5))).join('') + circ(50, 50, 6, '#ffffff'),
  pancake: (r, c) => ell(50, 74, 40, 10, '#f5f1e6') + [0, 1, 2, 3].map(i => ell(50, 66 - i * 9, 32, 8, '#e3a857', {stroke: '#b87a2c', 'stroke-width': 1.5})).join('') +
    path('M30 36 C40 30 60 30 70 36 C66 44 62 46 58 54 C54 46 40 44 30 36 Z', '#b0641c', {opacity: 0.85}) + rect(42, 26, 16, 8, '#fff3c4', {rx: 2}),
  muffin: (r, c) => path('M24 54 L76 54 L68 90 L32 90 Z', c.plastic) + [0, 1, 2, 3, 4].map(i => line(32 + i * 9, 56, 34 + i * 8, 88, 'rgba(0,0,0,0.15)', 2)).join('') +
    path('M18 56 C14 36 30 22 50 22 C70 22 86 36 82 56 Z', '#c98b4a') + circ(38, 40, 3, '#5a3a1e') + circ(56, 34, 3, '#5a3a1e') + circ(64, 46, 3, '#5a3a1e'),
  cake: (r, c) => rect(16, 46, 68, 40, '#f5e1c8', {rx: 4}) + path('M16 50 C24 58 30 50 38 58 C46 50 54 58 62 50 C70 58 76 50 84 58 L84 46 L16 46 Z', c.plastic) + rect(16, 66, 68, 4, c.plastic2) +
    [30, 50, 70].map(x => rect(x - 2, 30, 4, 16, '#ffffff') + path('M' + x + ' 22 C' + (x + 4) + ' 26 ' + (x + 2) + ' 30 ' + x + ' 30 C' + (x - 2) + ' 30 ' + (x - 4) + ' 26 ' + x + ' 22 Z', '#ffb020')).join(''),
  mask: (r, c) => path('M14 30 C30 22 70 22 86 30 C88 60 74 86 50 90 C26 86 12 60 14 30 Z', '#ffffff', {stroke: INK, 'stroke-width': 2}) + ell(36, 46, 7, 5, INK) + ell(64, 46, 7, 5, INK) +
    path('M36 66 C44 74 56 74 64 66', 'none', {stroke: INK, 'stroke-width': 3}) + path('M30 38 L42 40 M58 40 L70 38', 'none', {stroke: INK, 'stroke-width': 2}),
  puppet: (r, c) => rect(8, 10, 84, 80, c.wood2, {rx: 4}) + path('M8 10 L30 10 C26 40 22 60 8 70 Z', '#c0392b') + path('M92 10 L70 10 C74 40 78 60 92 70 Z', '#c0392b') + rect(8, 78, 84, 12, c.wood) +
    circ(50, 50, 12, '#f2d24a') + circ(46, 48, 2, INK) + circ(54, 48, 2, INK) + path('M44 55 C48 59 52 59 56 55', 'none', {stroke: INK, 'stroke-width': 2}) + path('M38 62 L62 62 L58 78 L42 78 Z', c.plastic),
  // ---------- science ----------
  flask: (r, c) => path('M40 8 L60 8 L60 36 L84 82 C88 90 84 94 76 94 L24 94 C16 94 12 90 16 82 L40 36 Z', 'rgba(220,240,250,0.55)', {stroke: '#ffffff', 'stroke-width': 2.5}) +
    path('M28 62 L72 62 L84 82 C88 90 84 94 76 94 L24 94 C16 94 12 90 16 82 Z', c.accent) + rect(36, 4, 28, 6, c.metal, {rx: 2}) + circ(40, 76, 4, '#ffffff', {opacity: 0.6}) + circ(58, 70, 3, '#ffffff', {opacity: 0.6}) + circ(50, 52, 2.5, c.accent, {opacity: 0.7}),
  magnet: (r, c) => path('M18 20 L38 20 L38 56 C38 64 62 64 62 56 L62 20 L82 20 L82 56 C82 82 18 82 18 56 Z', '#d6453d') + rect(18, 14, 20, 12, STEEL_LIGHT) + rect(62, 14, 20, 12, STEEL_LIGHT) +
    path('M30 6 L28 0 M50 6 L50 0 M70 6 L72 0', 'none', {stroke: c.accent, 'stroke-width': 2.5, 'stroke-linecap': 'round'}),
  bat: (r, c) => path('M50 40 C40 24 24 26 6 34 C14 40 16 48 12 56 C22 52 30 56 34 64 C38 56 44 54 50 56 C56 54 62 56 66 64 C70 56 78 52 88 56 C84 48 86 40 94 34 C76 26 60 24 50 40 Z', '#3a3046') +
    path('M44 36 L42 26 L48 32 L52 32 L58 26 L56 36 Z', '#3a3046') + circ(46, 38, 1.6, '#ffd447') + circ(54, 38, 1.6, '#ffd447'),
  ice: (r, c) => path('M20 34 L56 22 L84 36 L84 70 L48 82 L20 70 Z', 'rgba(200,232,250,0.85)', {stroke: '#ffffff', 'stroke-width': 2}) + path('M20 34 L48 46 L84 36 M48 46 L48 82', 'none', {stroke: '#ffffff', 'stroke-width': 2}) +
    path('M28 40 L40 46', 'none', {stroke: '#ffffff', 'stroke-width': 3, opacity: 0.8}),
  cloud: (r, c) => path('M22 70 C8 70 6 50 20 48 C18 32 36 26 46 36 C52 22 76 22 78 40 C94 40 96 64 80 70 Z', c.cloud || '#ffffff') + path('M24 70 L80 70', 'none', {stroke: 'rgba(0,0,0,0.08)', 'stroke-width': 3}),
  rain: (r, c) => M.cloud(r, {...c, cloud: '#c9d3dc'}) + [24, 40, 56, 72].map((x, i) => line(x, 76 + (i % 2) * 4, x - 4, 88 + (i % 2) * 4, '#4a8fc8', 3)).join(''),
  lightning: (r, c) => M.cloud(r, {...c, cloud: '#7d8794'}) + poly([54, 60, 40, 82, 50, 82, 42, 100, 64, 74, 54, 74, 60, 60], '#ffd447'),
  volcano: (r, c) => path('M4 92 L38 30 L62 30 L96 92 Z', '#7a5a4a') + path('M38 30 L44 40 L50 34 L56 42 L62 30 Z', '#e04a2a') + path('M44 40 L40 60 L46 56 L48 70 L52 50 L56 58 L56 42 Z', '#ff7a2a') +
    path('M40 26 C30 10 46 4 50 14 C54 2 72 8 62 26 Z', '#9aa1a8', {opacity: 0.85}),
  tree: (r, c) => rect(44, 56, 12, 38, c.wood2) + circ(50, 38, 26, c.leaf || '#3f9a4a') + circ(30, 50, 16, c.leaf || '#3f9a4a') + circ(70, 50, 16, c.leaf || '#3f9a4a') + circ(42, 30, 8, '#ffffff', {opacity: 0.12}),
  leaf: (r, c) => path('M50 92 C20 70 14 36 50 8 C86 36 80 70 50 92 Z', c.leaf || '#e07a2a') + line(50, 92, 50, 16, 'rgba(0,0,0,0.25)', 2) +
    [30, 44, 58].map(y => line(50, y + 10, 34, y, 'rgba(0,0,0,0.2)', 1.5) + line(50, y + 10, 66, y, 'rgba(0,0,0,0.2)', 1.5)).join(''),
  sprout: (r, c) => path('M14 92 C14 76 86 76 86 92 Z', '#6b4424') + path('M50 82 C50 64 50 50 50 40', 'none', {stroke: '#4f9a3a', 'stroke-width': 4}) +
    path('M50 50 C36 50 26 40 24 28 C38 28 48 36 50 50 Z', '#5fb046') + path('M50 42 C62 40 72 30 74 18 C60 18 50 28 50 42 Z', '#6fc24a') + ell(50, 86, 8, 5, '#e3bf86'),
  rainbow: (r, c) => ['#e04a3a', '#f2a03a', '#f2d24a', '#5fb046', '#3f86c4', '#7a4fc9'].map((col, i) => path('M' + (8 + i * 6) + ' 80 A' + (42 - i * 6) + ' ' + (42 - i * 6) + ' 0 0 1 ' + (92 - i * 6) + ' 80', 'none', {stroke: col, 'stroke-width': 6})).join(''),
  fish: (r, c) => path('M14 50 C30 26 64 26 78 50 C64 74 30 74 14 50 Z', c.fish || '#ef8a3a') + path('M76 50 L96 34 L94 66 Z', c.fish || '#ef8a3a') + circ(30, 46, 4, '#ffffff') + circ(30, 46, 2, INK) +
    path('M44 36 C50 44 50 56 44 64', 'none', {stroke: 'rgba(0,0,0,0.18)', 'stroke-width': 2}) + circ(8, 36, 3, 'none', {stroke: '#bfe3f5', 'stroke-width': 1.5}) + circ(4, 26, 2, 'none', {stroke: '#bfe3f5', 'stroke-width': 1.5}),
  whale: (r, c) => path('M8 56 C8 34 40 28 62 36 C76 40 82 50 90 46 C96 44 96 30 90 26 C98 26 100 40 96 50 C92 64 78 74 56 76 C30 78 8 72 8 56 Z', '#3f6f9c') +
    path('M10 62 C26 72 46 74 60 70', 'none', {stroke: '#a9c8e0', 'stroke-width': 5}) + circ(24, 50, 2.5, INK) + path('M30 26 C28 16 22 12 18 12 M30 26 C32 16 38 12 42 12', 'none', {stroke: '#a9d8f0', 'stroke-width': 3}),
  egg: (r, c) => path('M50 8 C72 8 84 44 84 62 C84 82 68 94 50 94 C32 94 16 82 16 62 C16 44 28 8 50 8 Z', '#f5ead6', {stroke: '#d9c6a6', 'stroke-width': 1.5}) + path('M30 48 L38 40 L44 50 L52 38 L58 48 L66 40', 'none', {stroke: '#9a7a5a', 'stroke-width': 2}) + ell(40, 34, 6, 10, '#ffffff', {opacity: 0.6}),
  spider: (r, c) => [0, 1, 2, 3].map(i => path('M50 50 L' + (20 - i * 2) + ' ' + (26 + i * 14) + ' L' + (8 - i) + ' ' + (36 + i * 16) + ' M50 50 L' + (80 + i * 2) + ' ' + (26 + i * 14) + ' L' + (92 + i) + ' ' + (36 + i * 16), 'none', {stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round'})).join('') +
    ell(50, 58, 14, 16, '#3a3046') + circ(50, 38, 9, '#3a3046') + circ(46, 36, 2, '#ffffff') + circ(54, 36, 2, '#ffffff') + line(50, 0, 50, 30, '#cfd6db', 1),
  web: (r, c) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4; return line(50, 50, 50 + Math.cos(a) * 46, 50 + Math.sin(a) * 46, '#e6edf2', 1.2); }).join('') +
    [14, 26, 38].map(rr => poly([...Array(8).keys()].flatMap(i => [50 + Math.cos(i * Math.PI / 4) * rr, 50 + Math.sin(i * Math.PI / 4) * rr]), 'none', {stroke: '#e6edf2', 'stroke-width': 1.2})).join('') + circ(66, 40, 1.5, '#bfe3f5'),
  honeycomb: (r, c) => [[30, 30], [56, 30], [43, 52], [69, 52], [17, 52], [30, 74], [56, 74]].map(([x, y], i) => poly([...Array(6).keys()].flatMap(k => [x + Math.cos(k * Math.PI / 3 + Math.PI / 6) * 13, y + Math.sin(k * Math.PI / 3 + Math.PI / 6) * 13]),
    i % 3 ? '#f2b632' : '#e8941a', {stroke: '#b86e12', 'stroke-width': 2})).join(''),
  bee: (r, c) => ell(50, 56, 26, 18, '#f2c234') + rect(40, 38, 6, 36, INK, {rx: 2}) + rect(54, 38, 6, 36, INK, {rx: 2}) + ell(42, 34, 12, 8, 'rgba(220,240,250,0.85)') + ell(60, 32, 12, 8, 'rgba(220,240,250,0.85)') +
    circ(74, 54, 9, INK) + circ(77, 52, 2, '#ffffff') + path('M22 56 L14 56', 'none', {stroke: INK, 'stroke-width': 3}),
  popcorn: (r, c) => path('M24 40 L76 40 L68 94 L32 94 Z', '#ffffff') + [0, 1, 2].map(i => path('M' + (28 + i * 16) + ' 40 L' + (34 + i * 12) + ' 94 L' + (40 + i * 12) + ' 94 L' + (36 + i * 16) + ' 40 Z', '#d6453d')).join('') +
    [[30, 34], [42, 26], [54, 30], [66, 34], [38, 38], [60, 24], [48, 18]].map(([x, y]) => circ(x, y, 8, '#fff6d8', {stroke: '#e8d29a', 'stroke-width': 1.5})).join(''),
  bug: (r, c) => ell(50, 56, 20, 26, c.bug || '#3a9a5b') + circ(50, 28, 10, INK) + line(50, 32, 50, 82, INK, 2) + [0, 1, 2].map(i => line(32, 46 + i * 12, 16, 40 + i * 14, INK, 2.5) + line(68, 46 + i * 12, 84, 40 + i * 14, INK, 2.5)).join('') +
    path('M46 20 L38 6 M54 20 L62 6', 'none', {stroke: INK, 'stroke-width': 2}) + (c.glow ? circ(50, 74, 12, '#f8ff7a', {opacity: 0.85}) : ''),
  ant: (r, c) => circ(24, 50, 9, '#3a2a22') + ell(44, 52, 9, 7, '#3a2a22') + ell(70, 54, 15, 11, '#3a2a22') + [0, 1, 2].map(i => line(38 + i * 6, 56, 30 + i * 10, 74, '#3a2a22', 2)).join('') + path('M20 42 L10 30 M26 42 L24 28', 'none', {stroke: '#3a2a22', 'stroke-width': 2}),
  butterfly: (r, c) => path('M50 48 C34 20 8 22 12 44 C14 58 34 60 50 52 Z', c.plastic) + path('M50 48 C66 20 92 22 88 44 C86 58 66 60 50 52 Z', c.plastic) +
    path('M50 54 C38 60 24 76 34 84 C42 88 48 74 50 58 Z', c.plastic2) + path('M50 54 C62 60 76 76 66 84 C58 88 52 74 50 58 Z', c.plastic2) + ell(50, 54, 3, 18, INK) +
    circ(28, 40, 5, '#ffffff', {opacity: 0.6}) + circ(72, 40, 5, '#ffffff', {opacity: 0.6}),
  microscope: (r, c) => rect(18, 84, 64, 10, '#2c3238', {rx: 3}) + path('M60 84 C76 70 76 44 60 30', 'none', {stroke: '#2c3238', 'stroke-width': 8}) + g('rotate(-28 46 40)', rect(38, 10, 16, 44, c.plastic, {rx: 3}), rect(41, 54, 10, 10, STEEL_DARK)) +
    rect(30, 66, 36, 5, STEEL_DARK) + circ(70, 56, 5, STEEL),
  lens: (r, c) => circ(50, 50, 42, '#0b1320') + circ(50, 50, 38, c.cell || '#bfe3c8') + [...Array(9).keys()].map(i => ell(26 + (i * 23) % 50, 28 + (i * 31) % 46, 7 + (i % 3) * 2, 5 + (i % 2) * 2, 'none', {stroke: '#3f8a5a', 'stroke-width': 1.5, transform: 'rotate(' + i * 40 + ' 50 50)'})).join('') +
    [...Array(9).keys()].map(i => circ(28 + (i * 19) % 46, 30 + (i * 29) % 42, 1.8, '#2f6b4a')).join(''),
  mushroom: (r, c) => path('M14 52 C14 22 86 22 86 52 Z', '#d6453d') + rect(40, 52, 20, 38, '#f5f1e6', {rx: 6}) + circ(32, 40, 5, '#ffffff') + circ(54, 32, 6, '#ffffff') + circ(70, 44, 4, '#ffffff') + path('M14 52 L86 52', 'none', {stroke: '#e8dcc6', 'stroke-width': 4}),
  worm: (r, c) => path('M10 70 C20 50 34 50 42 66 C50 82 64 82 72 62 C78 48 88 48 92 56', 'none', {stroke: '#e48a8a', 'stroke-width': 12, 'stroke-linecap': 'round'}) + circ(90, 54, 1.8, INK) +
    path('M0 86 C30 80 70 92 100 84 L100 100 L0 100 Z', '#6b4424'),
  balloon: (r, c) => ell(46, 40, 26, 30, c.plastic) + path('M40 70 L52 70 L46 76 Z', c.plastic) + path('M46 76 C40 84 52 88 46 98', 'none', {stroke: INK, 'stroke-width': 1.2}) + ell(38, 30, 6, 9, '#ffffff', {opacity: 0.4}) +
    line(0, 18, 100, 18, '#c9a24a', 1.5) + path('M72 40 L90 36 M72 48 L92 50', 'none', {stroke: '#ffffff', 'stroke-width': 2, opacity: 0.7}),
  crystal: (r, c) => poly([30, 92, 22, 50, 34, 20, 44, 52, 42, 92], c.crystal || '#9fd6f5', {stroke: '#ffffff', 'stroke-width': 1.5}) + poly([50, 92, 46, 40, 58, 8, 68, 40, 66, 92], c.crystal || '#9fd6f5', {stroke: '#ffffff', 'stroke-width': 1.5, opacity: 0.9}) +
    poly([70, 92, 70, 58, 80, 36, 88, 60, 84, 92], c.crystal || '#9fd6f5', {stroke: '#ffffff', 'stroke-width': 1.5}) + rect(14, 88, 76, 8, '#6a6f78', {rx: 3}) + line(58, 14, 58, 88, '#ffffff', 1, {opacity: 0.7}),
  lemon: (r, c) => ell(46, 54, 32, 24, '#f5d03b', {transform: 'rotate(-14 46 54)'}) + ell(18, 58, 5, 4, '#f5d03b') + ell(74, 46, 5, 4, '#e8c22c') + line(40, 40, 60, 66, '#d4a92a', 1, {opacity: 0.5}) +
    rect(70, 14, 4, 30, '#c0392b') + rect(80, 14, 4, 30, STEEL) + path('M72 14 C72 4 82 4 82 14', 'none', {stroke: INK, 'stroke-width': 1.5}) + circ(77, 6, 5, '#fff7a8', {opacity: 0.9}),
  camera: (r, c) => rect(8, 28, 84, 56, c.plastic, {rx: 6}) + rect(30, 18, 26, 12, c.plastic2, {rx: 3}) + circ(50, 56, 20, '#2c3238') + circ(50, 56, 12, '#4a6a8a') + circ(45, 51, 4, '#ffffff', {opacity: 0.5}) + rect(74, 34, 10, 6, '#ffe07a', {rx: 1}),
  helicopter: (r, c) => path('M50 54 L50 94', 'none', {stroke: c.plastic, 'stroke-width': 8}) + path('M50 54 L14 30 L18 22 L50 46 L82 22 L86 30 Z', c.plastic2) + rect(44, 86, 12, 8, c.plastic, {rx: 2}) +
    path('M10 14 C20 6 30 10 26 18 M90 14 C80 6 70 10 74 18', 'none', {stroke: INK, 'stroke-width': 1.5, opacity: 0.5}),
  marble: (r, c) => path('M10 20 L60 34 L20 52 L70 66 L30 84', 'none', {stroke: '#c8a36e', 'stroke-width': 12, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}) +
    circ(26, 22, 7, '#3f86c4') + circ(46, 48, 7, '#d6453d') + circ(52, 72, 7, '#3a9a5b') + circ(24, 20, 2, '#ffffff', {opacity: 0.7}),
  ball: (r, c) => circ(50, 46, 26, c.plastic) + ell(42, 36, 8, 6, '#ffffff', {opacity: 0.45}) + ell(50, 90, 22, 5, 'rgba(0,0,0,0.2)') + path('M22 78 C30 72 40 72 46 78', 'none', {stroke: '#ffffff', 'stroke-width': 2, opacity: 0.6}),
  lavalamp: (r, c) => path('M40 6 L60 6 L72 70 L28 70 Z', 'rgba(220,240,250,0.35)', {stroke: '#ffffff', 'stroke-width': 2}) + ell(50, 54, 10, 12, c.plastic) + ell(46, 32, 6, 8, c.plastic) + ell(56, 20, 4, 5, c.plastic) +
    path('M28 70 L72 70 L80 94 L20 94 Z', STEEL_DARK) + rect(36, 2, 28, 6, STEEL_DARK, {rx: 2}),
  // ---------- history and everyday trades ----------
  torch: (r, c) => rect(44, 46, 12, 50, c.wood, {rx: 3}) + rect(40, 42, 20, 8, STEEL_DARK, {rx: 2}) + path('M50 4 C64 18 66 30 60 42 L40 42 C34 30 38 18 50 4 Z', '#ff8a2a') + path('M50 16 C58 24 58 34 54 42 L46 42 C42 34 44 26 50 16 Z', '#ffd447'),
  candle: (r, c) => rect(36, 40, 28, 52, '#f5ead6', {rx: 3}) + path('M36 40 C40 46 44 42 48 48 C50 52 52 44 64 40', '#f5ead6', {stroke: '#e6d6b6', 'stroke-width': 1.5}) + line(50, 40, 50, 30, INK, 2) +
    path('M50 8 C58 18 58 26 50 30 C42 26 42 18 50 8 Z', '#ffb020') + path('M50 16 C54 22 54 26 50 28 C46 26 46 22 50 16 Z', '#fff3a0') + ell(50, 92, 22, 5, '#c9a24a'),
  lantern: (r, c) => path('M30 8 L70 8 L62 18 L38 18 Z', STEEL_DARK) + rect(34, 18, 32, 56, 'rgba(255,210,120,0.75)', {stroke: STEEL_DARK, 'stroke-width': 4}) + line(50, 18, 50, 74, STEEL_DARK, 2) +
    rect(30, 74, 40, 8, STEEL_DARK, {rx: 2}) + path('M50 36 C56 44 56 52 50 56 C44 52 44 44 50 36 Z', '#ffb020') + path('M42 8 C42 0 58 0 58 8', 'none', {stroke: STEEL_DARK, 'stroke-width': 3}),
  paperlantern: (r, c) => ell(50, 52, 30, 36, c.plastic) + [30, 40, 50, 60, 70].map(x => path('M' + x + ' 18 C' + (x + (x - 50) * 0.4) + ' 40 ' + (x + (x - 50) * 0.4) + ' 64 ' + x + ' 86', 'none', {stroke: 'rgba(0,0,0,0.15)', 'stroke-width': 1.5})).join('') +
    rect(38, 12, 24, 8, INK, {rx: 2}) + rect(38, 84, 24, 8, INK, {rx: 2}) + line(50, 0, 50, 12, INK, 1.5) + ell(50, 52, 14, 18, '#fff3a0', {opacity: 0.5}),
  barrel: (r, c) => path('M24 10 C18 30 18 70 24 90 L76 90 C82 70 82 30 76 10 Z', c.wood) + ell(50, 10, 26, 5, c.wood2) + [20, 50, 80].map(y => path('M' + (y === 50 ? 18 : 21) + ' ' + y + ' L' + (y === 50 ? 82 : 79) + ' ' + y, 'none', {stroke: STEEL_DARK, 'stroke-width': 5})).join('') +
    [36, 50, 64].map(x => line(x, 12, x, 88, 'rgba(0,0,0,0.15)', 1.5)).join(''),
  wheel: (r, c) => circ(50, 50, 42, 'none', {stroke: c.wood2, 'stroke-width': 8}) + circ(50, 50, 42, 'none', {stroke: STEEL_DARK, 'stroke-width': 3}) + circ(50, 50, 10, c.wood) +
    [...Array(10).keys()].map(i => { const a = i * Math.PI / 5; return line(50 + Math.cos(a) * 10, 50 + Math.sin(a) * 10, 50 + Math.cos(a) * 38, 50 + Math.sin(a) * 38, c.wood, 4); }).join(''),
  anvil: (r, c) => path('M10 30 L80 30 C88 30 94 34 96 40 L62 44 L60 56 L72 56 L76 70 L24 70 L28 56 L40 56 L38 44 L18 42 C12 40 10 36 10 30 Z', '#3f4850') + rect(20, 70, 60, 12, '#2c3238', {rx: 2}) +
    path('M58 18 L72 18 L66 28 Z', '#ff8a2a') + circ(70, 14, 2, '#ffd447') + circ(80, 20, 1.5, '#ffd447'),
  boot: (r, c) => path('M30 10 L58 10 L60 58 C62 64 80 66 88 72 C94 76 94 86 88 88 L22 88 C18 88 18 82 20 76 L24 50 Z', c.wood2) + rect(18, 86, 74, 8, '#2c3238', {rx: 3}) +
    [20, 30, 40].map(y => line(34, y, 54, y + 2, '#f5f1e6', 2)).join(''),
  watermill: (r, c) => rect(4, 34, 52, 58, '#b9b2a6') + path('M0 36 L30 12 L60 36 Z', c.plastic) + rect(20, 62, 16, 30, c.wood2) + circ(74, 64, 24, 'none', {stroke: c.wood2, 'stroke-width': 5}) +
    [...Array(8).keys()].map(i => { const a = i * Math.PI / 4; return line(74, 64, 74 + Math.cos(a) * 24, 64 + Math.sin(a) * 24, c.wood, 3); }).join('') + path('M50 90 C64 84 78 96 100 88 L100 100 L50 100 Z', '#4a8fc8'),
  bell: (r, c) => path('M50 10 C70 10 74 30 76 50 C78 66 86 72 90 76 L10 76 C14 72 22 66 24 50 C26 30 30 10 50 10 Z', '#e3b93c', {stroke: '#a37d1c', 'stroke-width': 2}) + circ(50, 82, 7, '#a37d1c') + rect(46, 2, 8, 10, c.wood, {rx: 2}) +
    path('M8 40 C2 50 2 60 8 70 M92 40 C98 50 98 60 92 70', 'none', {stroke: INK, 'stroke-width': 2.5, opacity: 0.5}),
  hat: (r, c) => ell(50, 74, 44, 10, c.plastic) + path('M24 74 L28 28 C28 20 72 20 72 28 L76 74 Z', c.plastic) + rect(26, 58, 48, 8, c.plastic2) + ell(50, 26, 22, 5, c.plastic2, {opacity: 0.6}),
  plague: (r, c) => path('M30 24 C30 6 70 6 70 24 L70 46 C70 52 30 52 30 46 Z', '#2c2a28') + path('M44 40 C60 44 86 64 94 82 C78 74 58 64 44 58 Z', '#e8dcc6', {stroke: '#9a8f80', 'stroke-width': 1.5}) +
    circ(42, 32, 6, '#bfe3f5', {stroke: '#9a8f80', 'stroke-width': 2}) + path('M20 24 L80 24 L84 30 L16 30 Z', '#1d1d1d'),
  wheat: (r, c) => [-14, 0, 14].map(dx => line(50, 94, 50 + dx, 30, '#c9a24a', 2.5) + [0, 1, 2, 3].map(i => ell(50 + dx * (1 - i * 0.15) - 4, 32 + i * 10, 4, 7, '#e3b93c', {transform: 'rotate(-25 ' + (50 + dx - 4) + ' ' + (32 + i * 10) + ')'}) +
    ell(50 + dx * (1 - i * 0.15) + 4, 34 + i * 10, 4, 7, '#e3b93c', {transform: 'rotate(25 ' + (50 + dx + 4) + ' ' + (34 + i * 10) + ')'})).join('')).join('') + rect(40, 70, 20, 6, c.plastic, {rx: 2}),
  bread: (r, c) => path('M10 66 C8 40 30 30 50 30 C70 30 92 40 90 66 C90 74 84 78 76 78 L24 78 C16 78 10 74 10 66 Z', '#c98b4a') + path('M28 44 L36 56 M46 40 L54 54 M64 42 L72 54', 'none', {stroke: '#f0c88a', 'stroke-width': 3, 'stroke-linecap': 'round'}) +
    path('M14 66 C40 70 60 70 86 66', 'none', {stroke: '#a86a2a', 'stroke-width': 2}),
  coffee: (r, c) => path('M20 34 L72 34 L68 82 C68 88 24 88 24 82 Z', c.plastic) + path('M72 44 C88 44 88 66 70 66', 'none', {stroke: c.plastic, 'stroke-width': 6}) + ell(46, 34, 26, 6, '#5a3a1e') +
    path('M36 26 C32 18 40 14 36 6 M50 26 C46 18 54 14 50 6', 'none', {stroke: '#c9d3dc', 'stroke-width': 2.5, 'stroke-linecap': 'round'}) + ell(46, 90, 34, 5, '#f5f1e6'),
  scroll: (r, c) => rect(20, 16, 60, 70, '#f2e6c4') + rect(14, 10, 72, 10, '#d9c49a', {rx: 5}) + rect(14, 82, 72, 10, '#d9c49a', {rx: 5}) +
    [30, 40, 50, 60, 70].map(y => line(28, y, 72 - (y % 20), y, '#7a6a4a', 1.5)).join('') + g('rotate(30 70 40)', path('M68 6 C78 14 76 34 70 44 L66 44 C64 34 62 18 68 6 Z', '#f5f7fa'), line(68, 44, 66, 62, INK, 1.5)),
  letter: (r, c) => rect(10, 26, 80, 52, '#f5f1e6', {stroke: '#d4c49c', 'stroke-width': 2}) + path('M10 26 L50 56 L90 26', 'none', {stroke: '#d4c49c', 'stroke-width': 2}) + circ(50, 56, 8, '#c0392b') + rect(70, 32, 14, 16, c.plastic),
  pigeon: (r, c) => M.bird(r, {...c, bird: '#8d96a8'}) + rect(36, 64, 14, 10, '#f5f1e6', {stroke: '#d4c49c', 'stroke-width': 1}),
  cathedral: (r, c) => rect(20, 46, 60, 46, '#b9b2a6') + path('M20 46 L50 22 L80 46 Z', '#a39b8f') + rect(40, 8, 20, 84, '#a39b8f') + path('M40 8 L50 -6 L60 8 Z', '#8d8578') + circ(50, 34, 6, c.plastic, {stroke: '#6a6258', 'stroke-width': 2}) +
    path('M44 92 L44 72 C44 64 56 64 56 72 L56 92 Z', '#4a3a2a') + [26, 66].map(x => path('M' + x + ' 80 L' + x + ' 62 C' + x + ' 56 ' + (x + 8) + ' 56 ' + (x + 8) + ' 62 L' + (x + 8) + ' 80 Z', '#6a7a9a')).join(''),
  market: (r, c) => rect(10, 44, 80, 46, c.wood2) + path('M6 44 L14 22 L86 22 L94 44 Z', '#f5f1e6') + [0, 1, 2, 3].map(i => path('M' + (14 + i * 18) + ' 22 L' + (6 + i * 22) + ' 44 L' + (17 + i * 22) + ' 44 L' + (23 + i * 18) + ' 22 Z', c.plastic)).join('') +
    [20, 34, 48, 62, 76].map((x, i) => circ(x, 52, 6, ['#d6453d', '#f2b632', '#3a9a5b', '#ef7d2d', '#7a4fc9'][i])).join(''),
  horse: (r, c) => path('M20 46 C24 36 44 34 62 36 L72 20 C76 14 84 14 88 20 L92 30 C94 34 90 36 86 34 L80 32 L76 48 C74 56 70 60 64 60 L64 88 L58 88 L56 62 L34 62 L32 88 L26 88 L26 60 C20 58 18 52 20 46 Z', c.horse || '#8a5a2b') +
    path('M72 20 C68 24 66 32 64 38', 'none', {stroke: '#3a2a18', 'stroke-width': 4}) + path('M20 48 C12 52 10 62 14 70', 'none', {stroke: '#3a2a18', 'stroke-width': 4}) + circ(82, 24, 1.6, INK),
  cow: (r, c) => rect(18, 36, 58, 32, '#f5f1e6', {rx: 12}) + ell(34, 46, 8, 6, INK) + ell(58, 58, 9, 6, INK) + rect(22, 66, 7, 22, '#f5f1e6') + rect(64, 66, 7, 22, '#f5f1e6') +
    ell(82, 42, 12, 10, '#f5f1e6') + ell(88, 48, 7, 5, '#e8a6a6') + path('M76 32 L72 24 M86 32 L90 24', 'none', {stroke: '#c9a24a', 'stroke-width': 3}) + circ(80, 39, 1.6, INK),
  coach: (r, c) => rect(28, 28, 56, 40, c.plastic, {rx: 6}) + rect(36, 34, 16, 14, '#a7d4ee') + rect(58, 34, 16, 14, '#a7d4ee') + circ(38, 76, 12, 'none', {stroke: c.wood2, 'stroke-width': 4}) +
    circ(74, 76, 12, 'none', {stroke: c.wood2, 'stroke-width': 4}) + rect(30, 20, 52, 8, '#2c3238', {rx: 2}) + line(28, 56, 6, 60, c.wood2, 3),
  signpost: (r, c) => rect(46, 14, 8, 82, c.wood2) + path('M12 22 L70 22 L80 30 L70 38 L12 38 Z', c.wood) + path('M88 46 L30 46 L20 54 L30 62 L88 62 Z', c.wood) +
    line(20, 30, 60, 30, '#3a2a18', 2) + line(36, 54, 78, 54, '#3a2a18', 2),
  milestone: (r, c) => path('M30 92 L30 40 C30 18 70 18 70 40 L70 92 Z', '#b9b2a6') + text(50, 50, String(3 + r.int(40)), 18, '#5a5248', {'font-family': SANS}) + text(50, 68, 'MILES', 8, '#5a5248', {'font-family': SANS}) + rect(20, 88, 60, 8, '#7a9a5a'),
  shell: (r, c) => path('M50 92 C22 84 8 60 14 40 C20 22 36 14 50 14 C64 14 80 22 86 40 C92 60 78 84 50 92 Z', '#f5e1c8', {stroke: '#d9b48a', 'stroke-width': 2}) +
    [-30, -15, 0, 15, 30].map(a => line(50, 90, 50 + a * 1.2, 20, '#d9b48a', 2)).join(''),
  seamonster: (r, c) => path('M0 70 C20 62 30 78 50 70 C70 62 80 78 100 70 L100 100 L0 100 Z', '#3f86c4') + path('M14 70 C14 50 26 44 32 56 C38 68 44 40 54 40 C66 40 66 60 76 56 C84 52 82 40 90 36 C96 34 98 44 94 50', 'none', {stroke: '#3a9a5b', 'stroke-width': 9, 'stroke-linecap': 'round'}) +
    circ(92, 40, 2, INK),
  pyramid: (r, c) => path('M10 90 L50 20 L90 90 Z', '#e3bf6a') + path('M50 20 L90 90 L60 90 Z', '#c9a24a') + [40, 56, 72].map(y => line(10 + (90 - y) * 0.57, y, 90 - (90 - y) * 0.57, y, '#b88e3a', 1.2)).join(''),
  storm: (r, c) => path('M0 70 C10 40 30 30 46 50 C56 62 70 34 84 30 C92 28 100 34 100 40 L100 100 L0 100 Z', '#3f6f9c') + path('M84 30 C78 40 82 48 92 46', 'none', {stroke: '#ffffff', 'stroke-width': 4}) +
    path('M0 80 C20 74 30 86 50 80 C70 74 80 86 100 80', 'none', {stroke: '#a9d8f0', 'stroke-width': 3}),
  // ---------- maths ----------
  pizza: (r, c) => circ(50, 50, 40, '#e3a857') + circ(50, 50, 34, '#f5d27a') + [0, 1, 2, 3].map(i => line(50, 50, 50 + Math.cos(i * Math.PI / 2 + 0.4) * 40, 50 + Math.sin(i * Math.PI / 2 + 0.4) * 40, '#c98b3a', 2)).join('') +
    [[36, 34], [64, 40], [40, 64], [62, 64], [50, 50]].map(([x, y]) => circ(x, y, 5, '#c0392b')).join('') + path('M50 50 L90 50 L86 30 Z', '#f5d27a', {transform: 'translate(8 -6)'}),
  numbers: (r, c) => text(30, 52, String(r.int(10)), 40, c.plastic) + text(70, 48, String(r.int(10)), 34, c.plastic2) + text(52, 90, String(r.int(10)), 30, c.accent),
  dice: (r, c) => rect(12, 30, 40, 40, '#ffffff', {rx: 7, stroke: INK, 'stroke-width': 2}) + circ(22, 40, 3.5, INK) + circ(42, 60, 3.5, INK) + circ(32, 50, 3.5, INK) +
    g('rotate(18 70 54)', rect(52, 36, 36, 36, c.plastic, {rx: 6}), circ(62, 46, 3, '#ffffff'), circ(78, 46, 3, '#ffffff'), circ(62, 62, 3, '#ffffff'), circ(78, 62, 3, '#ffffff')),
  triangle: (r, c) => poly([50, 12, 90, 84, 10, 84], c.plastic, {opacity: 0.9}) + poly([50, 36, 70, 72, 30, 72], '#ffffff', {opacity: 0.85}) + path('M26 84 A 16 16 0 0 0 18 70', 'none', {stroke: INK, 'stroke-width': 2}),
  shapes: (r, c) => circ(30, 36, 18, c.plastic) + rect(54, 18, 34, 34, c.plastic2, {rx: 2}) + poly([30, 60, 50, 92, 10, 92], c.accent) + poly([70, 58, 90, 72, 82, 94, 58, 94, 50, 72], '#f2b632'),
  cards: (r, c) => g('rotate(-14 50 60)', rect(18, 20, 40, 60, '#ffffff', {rx: 5, stroke: '#c9d0d6', 'stroke-width': 1.5}), text(28, 34, 'A', 11, '#c0392b', {'font-family': SANS})) +
    g('rotate(12 50 60)', rect(42, 18, 40, 60, '#ffffff', {rx: 5, stroke: '#c9d0d6', 'stroke-width': 1.5}), text(52, 32, 'K', 11, INK, {'font-family': SANS}), path('M62 46 C56 38 68 34 62 46 C56 52 62 58 62 58 C62 58 68 52 62 46', INK)) +
    path('M38 48 C32 40 44 36 38 48 L38 60 Z', '#c0392b', {transform: 'rotate(-14 50 60)'}),
  jellybeans: (r, c) => M.jar(r, {...c, accent: 'rgba(255,255,255,0.15)'}) + [...Array(22).keys()].map(i => ell(30 + (i * 13) % 42, 40 + (i * 17) % 46, 4.5, 3, hsl(i * 57, 75, 58), {transform: 'rotate(' + i * 33 + ' 50 60)'})).join(''),
  hand: (r, c) => path('M30 94 L28 56 L18 44 C14 38 20 32 26 38 L32 46 L32 16 C32 10 40 10 40 16 L40 40 L42 10 C42 4 50 4 50 10 L50 40 L52 14 C52 8 60 8 60 14 L60 42 L64 22 C64 16 72 16 72 22 L70 60 C68 80 62 86 62 94 Z', c.skin || '#eab48f'),
  calendar: (r, c) => rect(12, 18, 76, 72, '#ffffff', {rx: 6, stroke: '#c9d0d6', 'stroke-width': 2}) + rect(12, 18, 76, 18, c.plastic, {rx: 6}) + rect(26, 10, 6, 16, STEEL_DARK, {rx: 2}) + rect(68, 10, 6, 16, STEEL_DARK, {rx: 2}) +
    text(50, 76, String(29), 34, INK, {'font-family': SANS}) + text(50, 32, 'FEB', 11, '#ffffff', {'font-family': SANS}),
  abacus: (r, c) => rect(8, 12, 84, 76, 'none', {stroke: c.wood2, 'stroke-width': 6, rx: 3}) + [24, 40, 56, 72].map((y, row) => line(10, y, 90, y, STEEL_DARK, 1.5) +
    [...Array(6).keys()].map(i => ell(18 + i * 9 + (i > 2 + row % 2 ? 26 : 0), y, 4.5, 6, ['#d6453d', '#f2b632', '#3a9a5b', '#2f6fd1'][row])).join('')).join(''),
  tangram: (r, c) => poly([10, 10, 50, 50, 10, 90], '#d6453d') + poly([10, 10, 90, 10, 50, 50], '#f2b632') + poly([90, 10, 90, 50, 70, 30], '#3a9a5b') + poly([50, 50, 70, 30, 90, 50, 70, 70], '#2f6fd1') +
    poly([10, 90, 50, 50, 50, 90], '#7a4fc9') + poly([50, 90, 90, 90, 90, 50], '#ef7d2d'),
  wolf: (r, c) => path('M18 76 L24 34 L36 46 L50 40 L64 46 L76 34 L82 76 C70 90 30 90 18 76 Z', '#8d96a0') + path('M36 66 L50 86 L64 66 Z', '#e8ecef') + circ(38, 56, 3, '#f2d24a') + circ(62, 56, 3, '#f2d24a') + path('M46 74 L54 74 L50 80 Z', INK),
  goat: (r, c) => ell(50, 56, 22, 26, '#f5f1e6') + path('M30 36 C20 22 24 12 32 16 M70 36 C80 22 76 12 68 16', 'none', {stroke: '#c9b48a', 'stroke-width': 5, 'stroke-linecap': 'round'}) + circ(42, 52, 2.5, INK) + circ(58, 52, 2.5, INK) +
    path('M44 82 L50 96 L56 82', '#e8dcc6') + ell(50, 70, 6, 4, '#e8a6a6'),
  magichat: (r, c) => rect(28, 30, 44, 50, INK, {rx: 2}) + ell(50, 80, 34, 8, INK) + rect(28, 66, 44, 8, c.plastic) + g('rotate(30 74 24)', rect(70, 4, 6, 40, INK), rect(70, 4, 6, 8, '#ffffff')) +
    [[18, 20], [86, 52], [24, 56], [80, 14]].map(([x, y]) => poly([x, y - 6, x + 2, y - 2, x + 6, y, x + 2, y + 2, x, y + 6, x - 2, y + 2, x - 6, y, x - 2, y - 2], '#ffd447')).join(''),
  // ---------- landscapes ----------
  mountain: (r, c) => path('M0 92 L34 28 L52 58 L68 36 L100 92 Z', c.rock || '#7d8a96') + path('M34 28 L26 44 L34 40 L40 46 L44 42 Z', '#ffffff') + path('M68 36 L62 48 L68 46 L74 50 Z', '#ffffff'),
  river: (r, c) => path('M0 92 L0 70 C20 60 30 80 50 66 C70 52 80 64 100 50 L100 92 Z', '#7fbf6a') + path('M30 100 C40 84 20 74 40 62 C60 50 50 36 66 28 C76 22 86 20 100 18 L100 30 C88 32 78 36 72 42 C60 52 72 62 54 74 C40 84 54 92 48 100 Z', '#4a8fc8'),
  waterfall: (r, c) => rect(0, 0, 36, 100, '#7d8a96') + rect(64, 0, 36, 100, '#6f7c88') + rect(36, 0, 28, 80, '#9fd6f5') + [40, 48, 56].map(x => line(x, 4, x, 76, '#ffffff', 2, {opacity: 0.7})).join('') +
    ell(50, 86, 34, 10, '#4a8fc8') + circ(36, 80, 5, '#ffffff', {opacity: 0.8}) + circ(62, 82, 6, '#ffffff', {opacity: 0.8}),
  island: (r, c) => rect(0, 60, 100, 40, '#3f86c4') + ell(50, 64, 34, 10, '#e3cf8a') + path('M48 62 C46 46 48 36 52 26', 'none', {stroke: c.wood2, 'stroke-width': 4}) +
    path('M52 26 C40 22 30 28 26 34 C36 30 44 30 52 26 C62 20 72 24 78 30 C70 28 60 28 52 26 C54 16 62 10 70 10 C62 16 56 20 52 26 Z', '#3f9a4a'),
  globe: (r, c) => circ(50, 46, 36, '#4a8fc8') + path('M30 24 C40 30 36 40 44 44 C50 48 44 58 52 62 C58 66 56 76 50 80 C38 76 24 64 20 50 C18 40 22 30 30 24 Z', '#5fb046') +
    path('M60 16 C70 20 80 32 80 42 C74 40 70 34 62 34 C58 30 56 22 60 16 Z', '#5fb046') + ell(50, 46, 36, 14, 'none', {stroke: '#ffffff', 'stroke-width': 1, opacity: 0.4}) + rect(46, 82, 8, 8, STEEL_DARK) + rect(30, 90, 40, 6, STEEL_DARK, {rx: 2}),
  compass: (r, c) => circ(50, 50, 40, '#c9a24a') + circ(50, 50, 34, '#fbf8f0') + poly([50, 18, 56, 50, 50, 82, 44, 50], '#d6453d') + poly([50, 50, 56, 50, 50, 82, 44, 50], '#2c3238') + circ(50, 50, 4, '#c9a24a') +
    text(50, 30, 'N', 9, INK, {'font-family': SANS}),
  cave: (r, c) => rect(0, 0, 100, 100, '#6f6258') + path('M14 100 C14 50 30 26 50 26 C70 26 86 50 86 100 Z', '#1d1a18') + poly([30, 26, 34, 40, 38, 26], '#8a7c70') + poly([58, 28, 62, 44, 66, 30], '#8a7c70') + circ(50, 80, 6, '#ffd447', {opacity: 0.7}),
  dune: (r, c) => rect(0, 0, 100, 100, '#f5d9a0') + path('M0 70 C20 40 40 40 60 60 C70 70 84 50 100 46 L100 100 L0 100 Z', '#e3b870') + path('M0 84 C30 70 60 90 100 74 L100 100 L0 100 Z', '#d4a45a') + circ(80, 20, 12, '#ffd447'),
  wave: (r, c) => path('M0 60 C20 40 40 44 50 60 C56 70 70 70 76 60 C66 62 62 52 70 46 C80 38 94 44 100 52 L100 100 L0 100 Z', '#3f86c4') + path('M70 46 C80 38 94 44 100 52 C92 48 84 46 76 50', 'none', {stroke: '#ffffff', 'stroke-width': 3}) +
    path('M0 80 C20 72 40 88 60 80 C80 72 90 86 100 80', 'none', {stroke: '#a9d8f0', 'stroke-width': 3}),
  rocks: (r, c) => path('M4 92 L10 60 L30 52 L46 66 L50 92 Z', '#8a8f96') + path('M40 92 L48 48 L70 40 L88 56 L94 92 Z', '#9aa1a8') + path('M48 48 L60 56 L70 40', 'none', {stroke: '#ffffff', 'stroke-width': 2, opacity: 0.4}) + path('M24 92 C30 86 40 86 46 92', '#7a9a5a'),
  potato: (r, c) => path('M14 54 C10 34 34 24 54 28 C78 32 92 44 88 62 C84 80 58 84 38 80 C22 76 16 68 14 54 Z', '#c9a066') + [[34, 44], [60, 40], [70, 64], [42, 68]].map(([x, y]) => circ(x, y, 2, '#8a6a3a')).join('') +
    path('M24 50 C40 44 60 48 80 52 M26 62 C44 58 62 62 78 66', 'none', {stroke: '#8a5a2b', 'stroke-width': 1.5, opacity: 0.7}),
  pond: (r, c) => ell(50, 60, 46, 26, '#4a8fc8') + ell(30, 56, 12, 5, '#5fb046') + path('M30 56 L38 54', 'none', {stroke: '#4a8fc8', 'stroke-width': 2}) + ell(64, 66, 10, 4, '#5fb046') + ell(70, 50, 7, 3, '#5fb046') +
    path('M84 34 L84 60 M88 30 L88 58', 'none', {stroke: '#7a9a5a', 'stroke-width': 3}) + ell(84, 30, 3, 8, '#8a5a2b'),
  dam: (r, c) => rect(0, 66, 100, 34, '#4a8fc8') + [...Array(9).keys()].map(i => line(8 + i * 10, 78, 14 + i * 10, 46, c.wood2, 6)).join('') + path('M0 50 L100 50 L100 66 L0 66 Z', '#4a8fc8', {opacity: 0.7}) +
    ell(78, 40, 12, 8, '#8a5a2b') + circ(86, 36, 1.5, INK),
  sunset: (r, c) => rect(0, 0, 100, 60, '#f7a65c') + circ(50, 60, 22, '#ffd447') + rect(0, 60, 100, 40, '#3f6f9c') + [66, 74, 82].map(y => line(28 + (y - 60), y, 72 - (y - 60), y, '#ffd447', 2, {opacity: 0.6})).join(''),
  // ---------- slime and crafts ----------
  // Slime: a blob on the table or a jar spilling over; bouncing slime is a glossy ball in the air.
  slime: (r, c) => c.bounce ? M.slimeBall(r, c) : [M.slimeBlob, M.slimeJar][r.int(2)](r, c),
  slimeBlob: (r, c) => path('M10 70 C10 50 24 40 34 46 C40 30 62 28 68 44 C80 40 92 52 88 66 C96 74 90 88 76 86 L24 86 C12 88 4 80 10 70 Z', c.slime || '#7fd17a') +
    ell(36, 56, 8, 5, '#ffffff', {opacity: 0.55}) + circ(64, 60, 3, '#ffffff', {opacity: 0.5}) + path('M30 86 C30 92 34 96 36 92 M60 86 C60 94 66 96 66 90', 'none', {stroke: c.slime || '#7fd17a', 'stroke-width': 5, 'stroke-linecap': 'round'}) +
    (c.sparkle ? [[28, 70], [52, 52], [72, 72], [44, 78]].map(([x, y]) => circ(x, y, 1.8, '#ffffff')).join('') : ''),
  slimeJar: (r, c) => rect(30, 30, 40, 8, c.plastic, {rx: 2}) + path('M28 38 L72 38 L76 88 C76 94 24 94 24 88 Z', 'rgba(220,240,250,0.5)', {stroke: '#ffffff', 'stroke-width': 2}) +
    path('M26 52 L74 52 L76 88 C76 94 24 94 24 88 Z', c.slime || '#7fd17a') + path('M30 40 C30 20 46 12 54 22 C62 14 74 24 68 40 C78 46 76 62 72 70 L70 48 L30 48 Z', c.slime || '#7fd17a') +
    ell(42, 30, 6, 4, '#ffffff', {opacity: 0.5}) + (c.sparkle ? [[40, 66], [58, 74], [50, 30]].map(([x, y]) => circ(x, y, 1.8, '#ffffff')).join('') : ''),
  slimeBall: (r, c) => circ(50, 38, 26, c.slime || '#7fd17a') + ell(40, 28, 9, 6, '#ffffff', {opacity: 0.55}) + circ(60, 48, 3, '#ffffff', {opacity: 0.5}) +
    ell(50, 92, 22, 4, 'rgba(0,0,0,0.2)') + path('M30 74 C34 70 40 70 44 74 M56 74 C60 70 66 70 70 74', 'none', {stroke: c.slime || '#7fd17a', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.7}) +
    path('M22 18 L14 10 M78 18 L86 10 M50 6 L50 0', 'none', {stroke: INK, 'stroke-width': 2, 'stroke-linecap': 'round', opacity: 0.5}),
  snowglobe: (r, c) => circ(50, 44, 34, 'rgba(200,232,250,0.55)', {stroke: '#ffffff', 'stroke-width': 2.5}) + path('M26 60 C36 54 64 54 74 60 L70 70 L30 70 Z', '#ffffff') + path('M44 58 L50 36 L56 58 Z', '#3f9a4a') +
    [[34, 30], [62, 24], [70, 44], [40, 46], [54, 18]].map(([x, y]) => circ(x, y, 2, '#ffffff')).join('') + path('M24 74 L76 74 L82 92 L18 92 Z', c.wood2),
  pumpkin: (r, c) => ell(50, 60, 40, 30, '#ef7d2d') + ell(50, 60, 22, 30, '#f28f3c') + ell(50, 60, 8, 30, '#ef7d2d') + rect(46, 22, 8, 12, '#5a7a2a', {rx: 2}) + path('M54 26 C62 18 72 22 70 28', 'none', {stroke: '#5fb046', 'stroke-width': 3}),
  paperboat: (r, c) => path('M6 56 L94 56 L76 76 L24 76 Z', c.plastic) + path('M24 56 L50 14 L76 56 Z', c.plastic2) + path('M50 14 L50 56', 'none', {stroke: 'rgba(0,0,0,0.15)', 'stroke-width': 1.5}) +
    path('M0 82 C14 76 24 88 38 82 C52 76 62 88 76 82 C88 78 94 84 100 82 L100 100 L0 100 Z', '#7fc6e8'),
  popup: (r, c) => path('M6 70 L50 84 L94 70 L94 40 L50 54 L6 40 Z', '#f5f1e6', {stroke: '#d4c49c', 'stroke-width': 1.5}) + path('M50 54 L50 84', 'none', {stroke: '#d4c49c', 'stroke-width': 1.5}) +
    path('M34 58 L34 30 L50 16 L66 30 L66 58 L50 64 Z', c.plastic) + rect(44, 40, 12, 16, '#f5f1e6') + poly([20, 52, 26, 36, 32, 52], '#3a9a5b') + poly([68, 52, 74, 34, 80, 52], '#3a9a5b'),
  origami: (r, c) => poly([20, 70, 50, 30, 80, 70], c.plastic) + poly([20, 70, 50, 56, 80, 70, 50, 84], c.plastic2) + poly([36, 48, 26, 34, 44, 40], c.plastic) + poly([64, 48, 74, 34, 56, 40], c.plastic) +
    circ(42, 48, 2.5, INK) + circ(58, 48, 2.5, INK),
  scissors: (r, c) => circ(28, 70, 12, 'none', {stroke: c.plastic, 'stroke-width': 6}) + circ(72, 70, 12, 'none', {stroke: c.plastic, 'stroke-width': 6}) + path('M34 60 L70 10 L74 14 L42 62 Z', STEEL_LIGHT) + path('M66 60 L30 10 L26 14 L58 62 Z', STEEL) + circ(50, 38, 3, STEEL_DARK),
  mobile: (r, c) => line(50, 0, 50, 16, INK, 1.5) + line(14, 16, 86, 16, c.wood2, 3) + [[22, 50], [50, 62], [78, 44]].map(([x, y], i) => line(x, 16, x, y - 12, INK, 1) +
    circ(x, y, 8, ['#ffd447', '#7fc6e8', '#e0507f'][i]) + path('M' + x + ' ' + y + ' L' + (x - 16) + ' ' + (y + 14), 'none', {stroke: ['#ffd447', '#7fc6e8', '#e0507f'][i], 'stroke-width': 4, opacity: 0.6})).join(''),
  // ---------- kitchen ----------
  pot: (r, c) => rect(14, 40, 72, 46, c.metal, {rx: 6}) + rect(10, 36, 80, 8, STEEL_DARK, {rx: 3}) + rect(2, 46, 14, 6, STEEL_DARK, {rx: 3}) + rect(84, 46, 14, 6, STEEL_DARK, {rx: 3}) +
    path('M34 30 C30 22 38 18 34 10 M50 30 C46 22 54 18 50 10 M66 30 C62 22 70 18 66 10', 'none', {stroke: '#c9d3dc', 'stroke-width': 2.5, 'stroke-linecap': 'round'}) + ell(50, 40, 34, 4, c.soup || '#e3a857'),
  kettle: (r, c) => path('M22 80 C16 60 24 36 50 36 C76 36 84 60 78 80 Z', c.plastic) + path('M24 52 L8 40 L10 34 L26 46', c.plastic) + path('M36 36 C36 22 64 22 64 36', 'none', {stroke: STEEL_DARK, 'stroke-width': 5}) +
    rect(18, 78, 64, 6, STEEL_DARK, {rx: 2}) + ell(64, 52, 6, 10, '#ffffff', {opacity: 0.3}) + path('M8 30 C4 22 12 18 8 10', 'none', {stroke: '#c9d3dc', 'stroke-width': 2.5}),
  icecream: (r, c) => path('M30 50 L50 96 L70 50 Z', '#e3b066') + path('M34 58 L66 58 M38 68 L62 68 M42 78 L58 78', 'none', {stroke: '#b8823a', 'stroke-width': 1.5}) + circ(40, 44, 14, c.plastic2) + circ(60, 44, 14, '#f5e6d0') + circ(50, 28, 14, c.plastic) +
    circ(54, 14, 4, '#d6453d'),
  apple: (r, c) => path('M50 28 C66 16 92 26 88 56 C86 78 70 92 58 88 C54 86 46 86 42 88 C30 92 14 78 12 56 C8 26 34 16 50 28 Z', c.apple || '#d6453d') + path('M50 28 C50 18 52 10 56 6', 'none', {stroke: '#5a3a1e', 'stroke-width': 3}) +
    path('M54 16 C62 8 74 10 76 14 C68 18 60 18 54 16 Z', '#5fb046') + (c.bite ? path('M88 44 C78 46 74 58 82 66 C86 62 88 54 88 44 Z', '#f5e6c0') : '') + ell(34, 42, 5, 9, '#ffffff', {opacity: 0.35}),
  soda: (r, c) => path('M38 8 L62 8 L62 20 C72 28 74 36 74 46 L74 88 C74 94 26 94 26 88 L26 46 C26 36 28 28 38 20 Z', 'rgba(140,200,120,0.55)', {stroke: '#ffffff', 'stroke-width': 2}) + rect(36, 2, 28, 8, c.plastic, {rx: 2}) +
    rect(26, 50, 48, 22, c.plastic) + [[40, 80], [56, 84], [48, 40], [60, 34], [36, 30]].map(([x, y]) => circ(x, y, 2.5, '#ffffff', {opacity: 0.8})).join(''),
  chili: (r, c) => path('M28 22 C40 22 58 30 70 50 C82 70 84 86 78 92 C70 86 60 76 46 64 C30 50 22 36 28 22 Z', '#d6453d') + path('M28 22 C24 14 30 8 38 10 C36 16 34 20 28 22 Z', '#4f9a3a') + path('M40 32 C50 38 60 48 66 58', 'none', {stroke: '#ffffff', 'stroke-width': 3, opacity: 0.35}),
  onion: (r, c) => path('M50 10 C56 30 80 36 82 60 C84 80 66 92 50 92 C34 92 16 80 18 60 C20 36 44 30 50 10 Z', '#d9a066') + path('M50 18 C52 40 66 50 64 70 M50 18 C48 40 34 50 36 70', 'none', {stroke: '#b8823a', 'stroke-width': 1.5}) +
    path('M40 92 L44 98 M50 92 L50 99 M60 92 L56 98', 'none', {stroke: '#8a6a3a', 'stroke-width': 1.5}),
  egghalf: (r, c) => ell(50, 56, 38, 30, '#ffffff', {stroke: '#e6e0d4', 'stroke-width': 2}) + circ(50, 56, 15, '#f5b52a') + ell(44, 50, 4, 3, '#ffffff', {opacity: 0.6}),
  bottle: (r, c) => rect(42, 6, 16, 18, c.plastic, {rx: 2}) + path('M42 24 L58 24 L72 44 L72 90 C72 94 28 94 28 90 L28 44 Z', 'rgba(250,236,180,0.75)', {stroke: '#ffffff', 'stroke-width': 2}) + path('M28 64 L72 64 L72 90 C72 94 28 94 28 90 Z', '#c9a24a', {opacity: 0.8}) +
    rect(34, 44, 32, 14, '#f5f1e6'),
  sandwich: (r, c) => path('M8 50 C8 36 92 36 92 50 Z', '#e3b066') + rect(8, 50, 84, 6, '#5fb046') + rect(10, 56, 80, 6, '#d6453d') + rect(8, 62, 84, 6, '#f5d03b') + path('M8 68 L92 68 C92 80 8 80 8 68 Z', '#e3b066'),
  pie: (r, c) => ell(50, 64, 42, 20, '#c98b4a') + ell(50, 58, 38, 16, '#e3b066') + [...Array(5).keys()].map(i => line(20 + i * 15, 46, 26 + i * 12, 70, '#c98b4a', 4)).join('') + path('M8 64 C8 80 92 80 92 64', '#a86a2a'),
};
// Some motifs reuse others with a fixed colour.
M.firefly = (r, c) => M.bug(r, {...c, bug: '#5a4a2a', glow: true});
M.dragonfly = (r, c) => ell(50, 50, 4, 34, '#2f6fd1') + circ(50, 18, 6, '#2f6fd1') + ell(32, 38, 18, 6, 'rgba(200,232,250,0.8)', {transform: 'rotate(-12 32 38)'}) +
  ell(68, 38, 18, 6, 'rgba(200,232,250,0.8)', {transform: 'rotate(12 68 38)'}) + ell(32, 50, 16, 5, 'rgba(200,232,250,0.8)', {transform: 'rotate(8 32 50)'}) + ell(68, 50, 16, 5, 'rgba(200,232,250,0.8)', {transform: 'rotate(-8 68 50)'});
M.gecko = (r, c) => path('M50 10 C58 10 60 22 58 30 L60 70 C60 82 56 90 64 96 C52 96 48 86 46 74 L42 30 C40 22 42 10 50 10 Z', '#7fbf4a') + path('M44 36 L24 28 M58 36 L78 26 M46 62 L26 74 M58 62 L78 76', 'none', {stroke: '#7fbf4a', 'stroke-width': 5, 'stroke-linecap': 'round'}) +
  [[24, 28], [78, 26], [26, 74], [78, 76]].map(([x, y]) => circ(x, y, 4, '#9fd96a')).join('') + circ(46, 18, 2, INK) + circ(54, 18, 2, INK);
M.raccoon = (r, c) => path('M14 30 L22 10 L36 24 C44 20 56 20 64 24 L78 10 L86 30 C92 44 90 66 78 78 C66 90 34 90 22 78 C10 66 8 44 14 30 Z', '#8d96a0') +
  path('M20 50 C28 40 44 42 48 54 C40 60 26 60 20 50 Z', '#2c3238') + path('M80 50 C72 40 56 42 52 54 C60 60 74 60 80 50 Z', '#2c3238') + circ(36, 50, 3.5, '#ffffff') + circ(64, 50, 3.5, '#ffffff') +
  path('M40 70 C44 76 56 76 60 70 C56 64 44 64 40 70 Z', '#f5f1e6') + ell(50, 68, 4, 3, INK);
M.yeti = (r, c) => path('M14 40 C10 20 30 8 50 8 C70 8 90 20 86 40 C94 56 88 80 70 90 C56 96 44 96 30 90 C12 80 6 56 14 40 Z', '#f0f3f6') +
  ell(50, 54, 22, 18, '#8fb6d4') + circ(42, 50, 3.5, INK) + circ(58, 50, 3.5, INK) + path('M42 62 C46 68 54 68 58 62', 'none', {stroke: INK, 'stroke-width': 2.5}) + path('M46 62 L48 66 L50 62 L52 66 L54 62', '#ffffff');
M.atom = (r, c) => [0, 60, 120].map(a => ell(50, 50, 42, 14, 'none', {stroke: c.plastic, 'stroke-width': 3, transform: 'rotate(' + a + ' 50 50)'})).join('') + circ(50, 50, 8, c.accent) + circ(88, 44, 4, c.plastic2);
M.tardigrade = (r, c) => path('M12 56 C12 36 30 28 50 30 C70 28 90 36 88 56 C88 70 72 76 50 74 C28 76 12 70 12 56 Z', '#d9c6a6') + [24, 40, 56, 72].map(x => path('M' + x + ' 72 L' + (x - 2) + ' 86', 'none', {stroke: '#c9b48a', 'stroke-width': 6, 'stroke-linecap': 'round'})).join('') +
  circ(84, 52, 2, INK) + [30, 44, 58, 72].map(x => line(x, 34, x - 2, 70, 'rgba(0,0,0,0.08)', 2)).join('');
M.pollen = (r, c) => circ(50, 50, 26, '#f2c234') + [...Array(18).keys()].map(i => { const a = i * Math.PI / 9; return poly([50 + Math.cos(a - 0.12) * 26, 50 + Math.sin(a - 0.12) * 26, 50 + Math.cos(a) * 38, 50 + Math.sin(a) * 38, 50 + Math.cos(a + 0.12) * 26, 50 + Math.sin(a + 0.12) * 26], '#e8a71a'); }).join('') + circ(42, 42, 6, '#ffffff', {opacity: 0.35});
M.feather = (r, c) => path('M20 90 C30 60 50 30 84 10 C78 40 60 66 30 84 Z', c.plastic2) + path('M20 90 C40 64 60 40 82 14', 'none', {stroke: '#ffffff', 'stroke-width': 2});
M.rope = (r, c) => [...Array(10).keys()].map(i => ell(14 + i * 8, 50, 6, 14, '#c9a066', {stroke: '#8a6a3a', 'stroke-width': 1.5, transform: 'rotate(30 ' + (14 + i * 8) + ' 50)'})).join('');
M.roof = (r, c) => path('M4 60 L50 16 L96 60 Z', '#d9b45a') + [...Array(12).keys()].map(i => line(10 + i * 7.5, 58, 46 + i * 0.6, 20, '#b8902e', 1.4)).join('') + rect(14, 60, 72, 34, '#f3e6cc') + rect(42, 70, 16, 24, c.wood2);
M.churn = (r, c) => path('M30 24 L70 24 L76 92 L24 92 Z', c.wood) + [36, 60, 82].map(y => line(28 + (y - 24) * -0.09, y, 72 + (y - 24) * 0.09, y, STEEL_DARK, 3)).join('') + rect(46, 4, 8, 26, c.wood2) + ell(50, 24, 20, 4, '#f5ead6');
M.apothecary = (r, c) => [[22, '#3a9a5b'], [50, '#7a4fc9'], [78, '#c0392b']].map(([x, col]) => path('M' + (x - 8) + ' 30 L' + (x + 8) + ' 30 L' + (x + 12) + ' 50 L' + (x + 12) + ' 88 L' + (x - 12) + ' 88 L' + (x - 12) + ' 50 Z', col, {opacity: 0.85}) +
  rect(x - 6, 22, 12, 8, c.wood2) + rect(x - 10, 58, 20, 14, '#f5f1e6')).join('');
M.glassblow = (r, c) => line(4, 30, 54, 50, STEEL_DARK, 4) + circ(66, 56, 18, '#ff9a3c', {opacity: 0.85}) + circ(66, 56, 10, '#ffd447', {opacity: 0.8}) + rect(60, 80, 30, 14, '#bfe3f5', {opacity: 0.8, stroke: '#ffffff', 'stroke-width': 1.5});
M.tollgate = (r, c) => rect(8, 30, 30, 62, '#b9b2a6') + path('M4 32 L23 14 L42 32 Z', c.plastic) + rect(16, 54, 12, 38, c.wood2) + line(38, 60, 96, 60, '#d6453d', 6) + line(48, 60, 58, 60, '#ffffff', 6) + line(68, 60, 78, 60, '#ffffff', 6);
M.ferry = (r, c) => path('M6 58 L94 58 L84 76 L16 76 Z', c.plastic) + rect(20, 42, 50, 16, '#f5f1e6') + rect(26, 46, 8, 6, '#a7d4ee') + rect(40, 46, 8, 6, '#a7d4ee') + rect(54, 46, 8, 6, '#a7d4ee') + rect(64, 32, 8, 12, INK) +
  path('M0 80 C12 74 22 86 34 80 C46 74 56 86 68 80 C80 74 90 86 100 80 L100 100 L0 100 Z', '#3f86c4');
M.inn = (r, c) => rect(16, 36, 68, 56, '#f3e6cc') + path('M10 38 L50 10 L90 38 Z', '#8a5a2b') + rect(42, 62, 16, 30, c.wood2) + line(84, 40, 98, 40, STEEL_DARK, 2) + rect(88, 42, 12, 16, c.plastic, {rx: 2}) +
  rect(22, 48, 12, 10, '#ffe07a') + rect(66, 48, 12, 10, '#ffe07a');

module.exports = M;
