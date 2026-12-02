'use strict';
// Maintainer script (not run by tests or the verifier). Draws the web page's pictures as original SVG
// artwork into gui/public, which the Web Host serves as same-origin files (contribution/gui.json, pale.web
// root): a round-cropped portrait or emblem per account, a 3:1 profile banner per account, a picture per
// link card, a default avatar and the page icon, and img/index.json, which tells the page which pictures
// exist, describes them and names each post image's catalogued file (assets/, the pale.web public folder). Every account and image of the fixtures, the
// task data and the evaluation dataset gets its own picture, and so does every link. Coordinates are rounded and the only
// randomness is a generator seeded by the record, so a re-run writes the same bytes.
// Usage, from the package directory: node dev/build-pictures.cjs [--check]
//   --check writes nothing and exits 1 if any file would change.
const fs = require('node:fs'), path = require('node:path');
const {FONT} = require('../tests/board-image.cjs');
const pkg = path.resolve(__dirname, '..'), out = path.join(pkg, 'gui/public');
const check = process.argv.includes('--check');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const SOURCES = ['fixtures/minimal.json', 'examples/task-data/seed.json', 'data/evaluation/seed.json'];

// ---------- SVG helpers: every number is rounded to one decimal ----------
const n = x => String(Math.round(x * 10) / 10);
const P = (strings, ...values) => strings.reduce((a, s, i) => a + s + (i < values.length ? (typeof values[i] === 'number' ? n(values[i]) : values[i]) : ''), '');
const attrs = o => Object.entries(o).filter(([, v]) => v != null && v !== false).map(([k, v]) => ' ' + k + '="' + (typeof v === 'number' ? n(v) : v) + '"').join('');
const tag = (name, o, inner) => '<' + name + attrs(o) + (inner == null ? '/>' : '>' + inner + '</' + name + '>');
const rect = (x, y, width, height, fill, o = {}) => tag('rect', {x, y, width, height, fill, ...o});
const circle = (cx, cy, r, fill, o = {}) => tag('circle', {cx, cy, r, fill, ...o});
const ellipse = (cx, cy, rx, ry, fill, o = {}) => tag('ellipse', {cx, cy, rx, ry, fill, ...o});
const pathEl = (d, fill, o = {}) => tag('path', {d, fill, ...o});
const stroke = (d, color, width, o = {}) => tag('path', {d, fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...o});
const poly = (points, fill, o = {}) => tag('polygon', {points: points.map(([x, y]) => n(x) + ',' + n(y)).join(' '), fill, ...o});
const linear = (id, stops, vertical = true) => tag('linearGradient', {id, x1: 0, y1: 0, x2: vertical ? 0 : 1, y2: vertical ? 1 : 0},
  stops.map(([offset, color]) => tag('stop', {offset, 'stop-color': color})).join(''));
const svg = (w, h, title, body) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">\n' +
  '<title>' + title.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</title>\n' + body.filter(Boolean).join('\n') + '\n</svg>\n';
function hash(text) { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; }
function seeded(text) {
  let a = hash(text);
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];
const range = (r, a, b) => a + r() * (b - a);

// ---------- portraits (people) ----------
const SKIN = {porcelain: ['#f6dccb', '#e7bfa8'], light: ['#f1cfb4', '#ddb093'], warm: ['#e8b98f', '#cf9a70'], olive: ['#d7a77a', '#bd8a5e'],
  tan: ['#c68b5e', '#a8704a'], brown: ['#a86a43', '#8a5333'], deep: ['#7d4a2c', '#653922'], ebony: ['#5c3620', '#472816']};
const HAIR = {black: '#1f1a17', espresso: '#3b2a20', brown: '#6b4428', auburn: '#8e3b1f', blond: '#d9b26a', ash: '#9a948c', silver: '#c9c6c1', white: '#ecebe7'};
// Hand-picked so that the people of the dataset differ at a glance; each also carries something from their bio.
const PEOPLE = {
  'mika-sorensen': {head: 'oval', eyes: 'almond', nose: 'button', brows: 'arch', marks: ['freckles'], skin: 'light', hair: 'blond', style: 'bun', shirt: '#2a9d8f', cut: 'scrubs', bg: ['#1d2b53', '#2f4b8a'], scene: 'moon', extras: ['badge'], mouth: 'smile', describe: 'a nurse in teal scrubs under a night sky'},
  'devin-hart': {head: 'round', eyes: 'wide', nose: 'curve', brows: 'thick', marks: [], skin: 'deep', hair: 'black', style: 'curly', shirt: '#d1495b', cut: 'tshirt', bg: ['#f4a259', '#f7c59f'], scene: 'rays', extras: ['headphones'], mouth: 'grin', describe: 'a man with headphones in front of stage lights'},
  'june-okoro': {head: 'round', eyes: 'smile', nose: 'button', brows: 'arch', marks: [], skin: 'ebony', hair: 'black', style: 'afro', shirt: '#f2f2f2', cut: 'cardigan', jacket: '#e0a526', bg: ['#2f5d50', '#3d7a69'], scene: 'chalk', extras: ['glassesRound'], mouth: 'smile', describe: 'a teacher with round glasses in front of a chalkboard'},
  'tessa-lu': {head: 'oval', eyes: 'almond', nose: 'line', brows: 'flat', marks: [], skin: 'porcelain', hair: 'black', style: 'bob', shirt: '#243b6b', cut: 'jacket', bg: ['#8fbf9f', '#5f9a76'], scene: 'pines', extras: ['scarf'], mouth: 'smile', describe: 'a woman with a black bob and a green scarf among pines'},
  'hal-reyes': {head: 'square', eyes: 'dot', nose: 'curve', brows: 'thick', marks: ['lines'], skin: 'tan', hair: 'silver', style: 'crop', shirt: '#a33b32', cut: 'flannel', bg: ['#7d8ea3', '#5d6e84'], scene: 'gear', extras: ['cap', 'mustache'], mouth: 'flat', describe: 'an older man in a work cap and flannel shirt with a grey mustache'},
  'quinn-maddox': {head: 'long', eyes: 'dot', nose: 'line', brows: 'flat', marks: ['freckles'], skin: 'light', hair: 'auburn', style: 'sidepart', shirt: '#f5f5f5', cut: 'blazer', jacket: '#3b3f4a', bg: ['#c9b8e8', '#a993d6'], scene: 'trend', extras: [], mouth: 'smirk', describe: 'a man with auburn hair in a charcoal blazer, a rising chart behind'},
  'odile-park': {head: 'oval', eyes: 'almond', nose: 'button', brows: 'flat', marks: [], skin: 'porcelain', hair: 'black', style: 'long', shirt: '#ffffff', cut: 'blazer', jacket: '#1f7a8c', bg: ['#cfeef3', '#a6dbe6'], scene: 'grid', extras: ['glassesRect'], mouth: 'smile', describe: 'a woman with long black hair and rectangular glasses before glass panes'},
  'ravi-castellano': {head: 'square', eyes: 'wide', nose: 'curve', brows: 'thick', marks: [], skin: 'brown', hair: 'black', style: 'crop', shirt: '#8ecae6', cut: 'collar', bg: ['#e9d8a6', '#d4bd7a'], scene: 'shelves', extras: ['beard', 'lanyard'], mouth: 'smile', describe: 'a bearded man in a light blue shirt with a lanyard, shelves behind'},
  'marisol-vega': {head: 'round', eyes: 'smile', nose: 'button', brows: 'arch', marks: ['mole'], skin: 'warm', hair: 'espresso', style: 'wavy', shirt: '#ef6f6c', cut: 'zip', bg: ['#9ad1f5', '#6fb5e6'], scene: 'wheel', extras: ['helmet'], mouth: 'grin', describe: 'a cyclist in a yellow helmet and coral jacket'},
  'nadia-ferrante': {head: 'long', eyes: 'almond', nose: 'line', brows: 'arch', marks: [], skin: 'olive', hair: 'espresso', style: 'bun', shirt: '#7b2d43', cut: 'blazer', jacket: '#7b2d43', bg: ['#efe6d2', '#dccfb1'], scene: 'columns', extras: ['earrings', 'press'], mouth: 'smile', describe: 'a reporter with hoop earrings and a press pass, newspaper columns behind'},
  'beatrice-lam': {head: 'oval', eyes: 'smile', nose: 'curve', brows: 'arch', marks: ['lines'], skin: 'light', hair: 'white', style: 'bob', shirt: '#f3efe6', cut: 'cardigan', jacket: '#8aa37b', bg: ['#f6d6c8', '#eeb9a3'], scene: 'leaves', extras: ['glassesRound', 'chain'], mouth: 'smile', describe: 'an older woman with white hair, glasses on a chain and a sage cardigan, tomato leaves behind'},
  'omar-haddad': {head: 'square', eyes: 'dot', nose: 'curve', brows: 'thick', marks: [], skin: 'tan', hair: 'black', style: 'crop', shirt: '#efe3cf', cut: 'apron', jacket: '#6d4c41', bg: ['#b07d62', '#8c5e46'], scene: 'steam', extras: ['beard'], mouth: 'grin', describe: 'a bearded man in a brown apron with a steaming cup behind'}
};
function personTraits(account) {
  if (PEOPLE[account.id]) return PEOPLE[account.id];
  const r = seeded(account.id + '/person'); // an account added later still gets a portrait of its own
  return {skin: pick(r, Object.keys(SKIN)), hair: pick(r, Object.keys(HAIR)), style: pick(r, ['crop', 'sidepart', 'bob', 'long', 'bun', 'curly', 'wavy']),
    shirt: pick(r, ['#3d5a80', '#e07a5f', '#81b29a', '#f2cc8f', '#6d597a']), cut: pick(r, ['tshirt', 'collar', 'zip']), bg: pick(r, [['#cde7f0', '#a9d3e3'], ['#f3e1c7', '#e7c99c'], ['#dcd3f0', '#c0b0e5']]),
    scene: pick(r, ['plain', 'trend', 'wheel', 'pines']), extras: r() < 0.4 ? ['glassesRound'] : [], mouth: pick(r, ['smile', 'grin', 'flat']), describe: 'a portrait',
    head: pick(r, ['oval', 'round', 'long', 'square']), eyes: pick(r, ['dot', 'almond', 'smile', 'wide']), nose: pick(r, ['curve', 'button', 'line']), brows: pick(r, ['arch', 'flat', 'thick']), marks: []};
}
function portraitScene(t) {
  const [a, b] = t.bg, out = [rect(0, 0, 200, 200, 'url(#bg)')];
  const faint = {opacity: 0.35};
  switch (t.scene) {
    case 'moon': out.push(circle(150, 46, 18, '#f7f3d6'), circle(158, 40, 16, a), ...[[30, 30], [60, 18], [112, 22], [176, 92], [22, 84]].map(([x, y]) => circle(x, y, 2, '#ffffff', {opacity: 0.8}))); break;
    case 'rays': for (const [x, w] of [[30, 26], [100, 30], [170, 26]]) out.push(poly([[x - 6, 0], [x + 6, 0], [x + w, 200], [x - w, 200]], '#fff6d6', {opacity: 0.35})); break;
    case 'chalk': out.push(stroke('M18 40 L70 40 M18 54 L56 54', '#e8f1ea', 3, faint), stroke('M130 30 Q150 20 170 34', '#e8f1ea', 3, faint), stroke('M140 60 L176 60 M158 46 L158 74', '#e8f1ea', 3, faint)); break;
    case 'pines': for (const [x, h] of [[18, 90], [44, 120], [160, 110], [186, 86]]) out.push(poly([[x, 200 - h], [x - 18, 200], [x + 18, 200]], b, {opacity: 0.8})); break;
    case 'gear': out.push(circle(160, 44, 24, 'none', {stroke: '#d9dee6', 'stroke-width': 8, opacity: 0.5, 'stroke-dasharray': '9 6'}), circle(160, 44, 9, '#d9dee6', faint)); break;
    case 'trend': out.push(stroke('M10 170 L50 140 L80 152 L120 100 L150 112 L192 56', '#ffffff', 5, {opacity: 0.55}), poly([[192, 56], [176, 54], [186, 70]], '#ffffff', {opacity: 0.55})); break;
    case 'grid': for (let x = 0; x < 200; x += 40) for (let y = 0; y < 200; y += 50) out.push(rect(x + 3, y + 3, 34, 44, '#ffffff', {opacity: (x + y) % 80 ? 0.28 : 0.5})); break;
    case 'shelves': for (let y = 40; y < 200; y += 46) { out.push(rect(0, y, 200, 5, '#a88b4a', faint)); for (let x = 8; x < 200; x += 30) out.push(rect(x, y - 22, 22, 22, '#b9985a', {opacity: 0.3})); } break;
    case 'wheel': out.push(circle(158, 50, 34, 'none', {stroke: '#ffffff', 'stroke-width': 4, opacity: 0.6}), ...[0, 1, 2, 3].map(i => stroke(P`M${158 - 34 + i * 17} ${50 - 30 + i * 20} L${158 + 34 - i * 17} ${50 + 30 - i * 20}`, '#ffffff', 2, {opacity: 0.5}))); break;
    case 'columns': for (let x = 12; x < 200; x += 46) for (let y = 16; y < 200; y += 12) out.push(rect(x, y, 36, 4, '#b9ab8c', {opacity: 0.5})); break;
    case 'leaves': for (const [x, y, s] of [[24, 40, 1], [170, 60, -1], [30, 150, -1], [178, 160, 1]]) out.push(pathEl(P`M${x} ${y} q${18 * s} -20 ${36 * s} 0 q${-18 * s} 20 ${-36 * s} 0z`, '#6a994e', {opacity: 0.55}), circle(x + 10 * s, y + 18, 7, '#d1495b', {opacity: 0.6})); break;
    case 'steam': out.push(rect(140, 52, 34, 30, '#f4ede4', {rx: 4, opacity: 0.85}), stroke('M174 60 q12 4 0 14', '#f4ede4', 4, {opacity: 0.85}), stroke('M148 44 q-8 -10 2 -18 M160 44 q-8 -10 2 -18', '#f4ede4', 3, {opacity: 0.7})); break;
    default: break;
  }
  return out;
}
function hairBack(t, hc) {
  switch (t.style) {
    case 'long': return pathEl('M58 92 C56 40 144 40 142 92 L150 176 C130 188 70 188 50 176 Z', hc);
    case 'wavy': return pathEl('M58 92 C56 40 144 40 142 92 C150 120 140 140 152 168 C130 186 70 186 48 168 C60 140 50 120 58 92 Z', hc);
    case 'bob': return pathEl('M56 92 C54 40 146 40 144 92 L146 134 C130 142 70 142 54 134 Z', hc);
    case 'afro': return circle(100, 80, 62, hc);
    case 'bun': return circle(100, 38, 18, hc);
    default: return '';
  }
}
function hairFront(t, hc) {
  switch (t.style) {
    case 'crop': return pathEl('M60 92 C58 46 142 46 140 92 C134 72 118 62 100 62 C82 62 66 72 60 92 Z', hc);
    case 'sidepart': return pathEl('M60 96 C56 44 144 44 140 92 C132 70 110 62 84 70 C74 74 64 84 60 96 Z', hc);
    case 'bob': return pathEl('M58 96 C58 48 142 48 142 96 C130 80 118 74 104 72 L96 84 L92 72 C78 74 66 82 58 96 Z', hc);
    case 'long': case 'wavy': return pathEl('M60 94 C60 48 140 48 140 94 C128 70 112 62 100 66 C88 62 72 70 60 94 Z', hc);
    case 'bun': return pathEl('M60 92 C60 50 140 50 140 92 C128 70 112 64 100 64 C88 64 72 70 60 92 Z', hc);
    case 'curly': return [[66, 74, 15], [80, 60, 16], [100, 54, 17], [120, 60, 16], [134, 74, 15], [62, 90, 11], [138, 90, 11]].map(([x, y, r]) => circle(x, y, r, hc)).join('');
    case 'afro': return pathEl('M62 86 C66 60 134 60 138 86 C124 74 76 74 62 86 Z', hc);
    default: return '';
  }
}
function clothing(t) {
  const out = [pathEl('M22 200 C24 160 58 144 100 144 C142 144 176 160 178 200 Z', t.shirt)];
  const jacket = t.jacket || '#333';
  switch (t.cut) {
    case 'scrubs': out.push(pathEl('M84 146 L100 172 L116 146 Z', SKIN[t.skin][0])); break;
    case 'tshirt': out.push(pathEl('M84 146 Q100 160 116 146 Z', SKIN[t.skin][0])); break;
    case 'cardigan': out.push(pathEl('M22 200 C24 162 56 146 86 145 L96 200 Z', jacket), pathEl('M178 200 C176 162 144 146 114 145 L104 200 Z', jacket), ...[168, 184].map(y => circle(92, y, 2.5, '#5a4632'))); break;
    case 'blazer': out.push(pathEl('M22 200 C24 160 58 144 84 144 L100 182 L86 200 Z', jacket), pathEl('M178 200 C176 160 142 144 116 144 L100 182 L114 200 Z', jacket), pathEl('M86 144 L100 166 L114 144 Z', SKIN[t.skin][0])); break;
    case 'collar': out.push(pathEl('M84 144 L94 162 L100 150 Z', '#ffffff'), pathEl('M116 144 L106 162 L100 150 Z', '#ffffff'), stroke('M100 152 L100 200', '#6aa9c9', 2)); break;
    case 'zip': out.push(stroke('M100 150 L100 200', '#ffffff', 3, {opacity: 0.7}), pathEl('M86 144 Q100 154 114 144 L112 140 Q100 148 88 140 Z', '#c75a57')); break;
    case 'jacket': out.push(pathEl('M86 146 L100 176 L114 146 Z', '#f0f0f0'), stroke('M100 176 L100 200', '#1a2b4f', 2)); break;
    case 'flannel': for (let x = 30; x < 180; x += 18) out.push(stroke(P`M${x} 160 L${x} 200`, '#5c1f1a', 2, {opacity: 0.5})); for (let y = 164; y < 200; y += 14) out.push(stroke(P`M28 ${y} L172 ${y}`, '#5c1f1a', 2, {opacity: 0.4})); out.push(pathEl('M84 144 L96 160 L100 150 Z', '#7a2620'), pathEl('M116 144 L104 160 L100 150 Z', '#7a2620')); break;
    case 'apron': out.push(pathEl('M70 162 L130 162 L136 200 L64 200 Z', jacket), stroke('M74 164 L88 146 M126 164 L112 146', jacket, 4), pathEl('M86 145 Q100 156 114 145 Z', SKIN[t.skin][0])); break;
    default: break;
  }
  return out;
}
const HEADS = {oval: [38, 46], round: [42, 44], long: [35, 49], square: [40, 45]};
function face(t) {
  const [skin, shade] = SKIN[t.skin], hc = HAIR[t.hair], [rx, ry] = HEADS[t.head], out = [];
  const brow = hc === HAIR.white || hc === HAIR.silver ? '#8d877f' : hc;
  out.push(pathEl('M87 118 L87 150 Q100 158 113 150 L113 118 Z', shade));
  out.push(ellipse(100 - rx, 102, 7, 10, shade), ellipse(100 + rx, 102, 7, 10, shade));
  if (t.head === 'square') out.push(pathEl(P`M${100 - rx} 90 C${100 - rx} 52 ${100 + rx} 52 ${100 + rx} 90 L${100 + rx - 2} 118 C${100 + rx - 10} 142 ${100 - rx + 10} 142 ${100 - rx + 2} 118 Z`, skin));
  else out.push(ellipse(100, 98, rx, ry, skin));
  for (const side of [-1, 1]) {
    const x = 100 + side * 14;
    if (t.eyes === 'dot') out.push(ellipse(x, 100, 3.4, 4, '#2b2522'));
    if (t.eyes === 'almond') out.push(pathEl(P`M${x - 7} 100 Q${x} 93 ${x + 7} 100 Q${x} 106 ${x - 7} 100 Z`, '#ffffff'), circle(x, 100, 3, '#2b2522'));
    if (t.eyes === 'wide') out.push(circle(x, 100, 6, '#ffffff'), circle(x + side * 0.5, 101, 3.4, '#3a2a20'), circle(x + 1, 99, 1, '#ffffff'));
    if (t.eyes === 'smile') out.push(stroke(P`M${x - 6} 102 Q${x} 95 ${x + 6} 102`, '#2b2522', 3));
    if (t.brows === 'arch') out.push(stroke(P`M${x - 7} 88 Q${x} 83 ${x + 7} 88`, brow, 3));
    if (t.brows === 'flat') out.push(stroke(P`M${x - 7} 87 L${x + 7} 87`, brow, 3));
    if (t.brows === 'thick') out.push(stroke(P`M${x - 8} ${88 - side} L${x + 8} ${86 + side}`, brow, 5));
  }
  if (t.nose === 'curve') out.push(stroke('M100 104 Q96 114 101 116', shade, 2.5));
  if (t.nose === 'button') out.push(ellipse(100, 114, 4.5, 3.5, shade));
  if (t.nose === 'line') out.push(stroke('M100 102 L100 114 L104 115', shade, 2.5));
  const mouth = {smile: 'M89 126 Q100 134 111 126', grin: 'M87 124 Q100 138 113 124', flat: 'M90 128 Q100 131 110 128', smirk: 'M90 128 Q102 132 112 124'}[t.mouth];
  if (t.mouth === 'grin') out.push(pathEl('M87 124 Q100 138 113 124 Z', '#ffffff', {stroke: '#7a3b3b', 'stroke-width': 2}));
  else out.push(stroke(mouth, '#7a3b3b', 3));
  out.push(circle(76, 114, 6, '#e07a6c', {opacity: 0.18}), circle(124, 114, 6, '#e07a6c', {opacity: 0.18}));
  if (t.marks.includes('freckles')) for (const [x, y] of [[80, 110], [85, 113], [90, 110], [110, 110], [115, 113], [120, 110]]) out.push(circle(x, y, 1.3, shade));
  if (t.marks.includes('mole')) out.push(circle(118, 120, 1.8, '#5a3b2a'));
  if (t.marks.includes('lines')) out.push(stroke('M70 96 L76 98 M130 96 L124 98', shade, 1.5), stroke('M88 136 Q100 140 112 136', shade, 1.5, {opacity: 0.6}));
  return out;
}
function extras(t, list) {
  const out = [], hc = HAIR[t.hair];
  for (const x of list) {
    if (x === 'glassesRound') out.push(circle(86, 100, 10, 'none', {stroke: '#3a3a3a', 'stroke-width': 3}), circle(114, 100, 10, 'none', {stroke: '#3a3a3a', 'stroke-width': 3}), stroke('M96 100 L104 100', '#3a3a3a', 3));
    if (x === 'glassesRect') out.push(rect(74, 93, 24, 15, 'none', {rx: 3, stroke: '#2a2a2a', 'stroke-width': 3}), rect(102, 93, 24, 15, 'none', {rx: 3, stroke: '#2a2a2a', 'stroke-width': 3}), stroke('M98 100 L102 100', '#2a2a2a', 3));
    if (x === 'chain') out.push(stroke('M76 104 Q70 140 84 150 M124 104 Q130 140 116 150', '#c9a227', 1.5));
    if (x === 'beard') out.push(pathEl('M64 104 C66 150 84 150 100 150 C116 150 134 150 136 104 C128 126 118 120 100 120 C82 120 72 126 64 104 Z', hc), pathEl('M88 126 Q100 134 112 126 Q100 130 88 126 Z', '#7a3b3b'));
    if (x === 'mustache') out.push(pathEl('M84 122 Q100 112 116 122 Q100 118 84 122 Z', hc));
    if (x === 'cap') out.push(pathEl('M58 88 C58 40 142 40 142 88 Z', '#2c3e66'), pathEl('M58 86 L150 86 Q160 90 150 96 L58 92 Z', '#22314f'), circle(100, 46, 4, '#22314f'));
    if (x === 'helmet') out.push(pathEl('M54 90 C52 34 148 34 146 90 Z', '#f2c14e'), ...[78, 100, 122].map(cx => ellipse(cx, 56, 5, 12, '#c99a2e')), stroke('M64 96 L84 140 M136 96 L116 140', '#4a4a4a', 2));
    if (x === 'headphones') out.push(stroke('M66 150 Q100 176 134 150', '#2b2b2b', 6), rect(56, 140, 16, 22, '#2b2b2b', {rx: 6}), rect(128, 140, 16, 22, '#2b2b2b', {rx: 6}));
    if (x === 'scarf') out.push(pathEl('M78 140 Q100 156 122 140 L124 154 Q100 170 76 154 Z', '#3f8f4f'), pathEl('M110 156 L120 196 L106 196 L102 160 Z', '#357a43'));
    if (x === 'badge') out.push(rect(124, 168, 22, 14, '#ffffff', {rx: 2}), rect(127, 171, 10, 3, '#2a9d8f'), stroke('M135 160 L135 168', '#cfcfcf', 2));
    if (x === 'lanyard') out.push(stroke('M84 146 L98 186 M116 146 L102 186', '#1d3557', 3), rect(90, 184, 20, 14, '#ffffff', {rx: 2}));
    if (x === 'press') out.push(stroke('M86 146 L96 182 M114 146 L104 182', '#c9a227', 3), rect(88, 180, 24, 16, '#ffffff', {rx: 2}), rect(91, 184, 18, 4, '#7b2d43'));
    if (x === 'earrings') out.push(circle(62, 118, 5, 'none', {stroke: '#d4af37', 'stroke-width': 2.5}), circle(138, 118, 5, 'none', {stroke: '#d4af37', 'stroke-width': 2.5}));
  }
  return out;
}
function portrait(account) {
  const t = personTraits(account), hc = HAIR[t.hair];
  const over = ['cap', 'helmet'].filter(x => t.extras.includes(x)), under = t.extras.filter(x => !over.includes(x));
  return {describe: t.describe, svg: svg(200, 200, 'Portrait of ' + account.display_name + ': ' + t.describe, [
    '<defs>' + linear('bg', [[0, t.bg[0]], [1, t.bg[1]]]) + '</defs>',
    ...portraitScene(t), hairBack(t, hc), ...clothing(t), ...face(t), over.length ? '' : hairFront(t, hc), ...extras(t, under), ...extras(t, over)])};
}

// ---------- emblems (organizations) ----------
const EMBLEMS = {
  'green-line-ops': {bg: ['#2e7d32', '#1b5e20'], describe: 'the front of a green light-rail car', draw: () => [
    stroke('M70 46 L86 34 L100 46 L114 34 L130 46', '#e8f5e9', 4), stroke('M100 46 L100 56', '#e8f5e9', 4),
    rect(58, 56, 84, 96, '#f1f8e9', {rx: 18}), rect(68, 68, 64, 34, '#1b3a1d', {rx: 8}), rect(58, 112, 84, 10, '#66bb6a'),
    circle(74, 136, 7, '#ffd54f'), circle(126, 136, 7, '#ffd54f'), rect(90, 132, 20, 8, '#9e9e9e', {rx: 3}),
    stroke('M46 166 L154 166', '#c8e6c9', 5), stroke('M64 166 L56 178 M136 166 L144 178', '#c8e6c9', 4)]},
  'corvale-transit': {bg: ['#1565c0', '#0d47a1'], describe: 'a county bus inside a C-shaped ring', draw: () => [
    pathEl('M146 58 A60 60 0 1 0 146 142 L132 128 A40 40 0 1 1 132 72 Z', '#90caf9'),
    rect(70, 66, 64, 70, '#ffffff', {rx: 10}), rect(76, 74, 52, 26, '#1e3a5f', {rx: 4}), rect(70, 108, 64, 6, '#ffb300'),
    circle(82, 124, 5, '#ffe082'), circle(122, 124, 5, '#ffe082'), rect(76, 136, 12, 10, '#263238', {rx: 3}), rect(116, 136, 12, 10, '#263238', {rx: 3})]},
  'corvale-scanner': {bg: ['#263238', '#11181c'], describe: 'a handheld radio scanner sending waves', draw: () => [
    stroke('M86 58 L86 26', '#b0bec5', 5), rect(66, 58, 44, 104, '#455a64', {rx: 10}), rect(74, 68, 28, 22, '#a5d6a7', {rx: 3}),
    ...[100, 110, 120, 130].map(y => stroke(P`M76 ${y} L100 ${y}`, '#90a4ae', 3)), circle(88, 146, 6, '#ff7043'),
    stroke('M122 84 Q132 100 122 116', '#ffca28', 5), stroke('M134 74 Q150 100 134 126', '#ffca28', 5), stroke('M146 64 Q168 100 146 136', '#ffca28', 5, {opacity: 0.7})]},
  'pine-hollow-neighbors': {bg: ['#e8f5e9', '#c8e6c9'], describe: 'three pines behind a small red-roofed house', draw: () => [
    ...[[58, 48, 42], [100, 30, 52], [142, 48, 42]].map(([x, top, w]) => poly([[x, top], [x - w / 2, top + 60], [x - w / 3.2, top + 60], [x - w / 1.6, top + 104], [x + w / 1.6, top + 104], [x + w / 3.2, top + 60], [x + w / 2, top + 60]], '#2e7d32')),
    rect(76, 120, 48, 40, '#fff8e1'), poly([[70, 122], [100, 96], [130, 122]], '#c62828'), rect(94, 138, 12, 22, '#6d4c41'), rect(80, 128, 10, 10, '#90caf9'), rect(110, 128, 10, 10, '#90caf9'),
    stroke('M36 162 L164 162', '#558b2f', 5)]},
  'tamsen-oem': {bg: ['#0d47a1', '#002171'], describe: 'an orange shield with a warning sign', draw: () => [
    pathEl('M100 30 L156 50 C156 110 136 146 100 170 C64 146 44 110 44 50 Z', '#ff8f00'), pathEl('M100 44 L144 60 C144 108 128 136 100 156 C72 136 56 108 56 60 Z', '#fff3e0'),
    poly([[100, 70], [132, 128], [68, 128]], '#e65100'), rect(96, 88, 8, 24, '#ffffff', {rx: 3}), circle(100, 120, 4.5, '#ffffff')]},
  'tamsen-fire': {bg: ['#b71c1c', '#7f0000'], describe: 'a gold fire-service cross with a flame', draw: () => [
    pathEl('M80 30 L120 30 L112 72 L154 64 L154 104 L112 96 L120 170 L80 170 L88 96 L46 104 L46 64 L88 72 Z', '#ffc107'),
    circle(100, 84, 30, '#7f0000'), pathEl('M100 58 C112 74 120 82 116 98 C114 108 106 112 100 112 C92 112 84 106 84 96 C84 86 92 82 92 74 C98 80 98 84 100 86 C104 78 104 68 100 58 Z', '#ff7043'),
    pathEl('M100 82 C106 90 108 96 104 104 C102 108 98 108 96 104 C94 98 98 92 100 82 Z', '#ffe082')]},
  'alder-glass': {bg: ['#006064', '#00363a'], describe: 'a glass facade with an alder leaf', draw: () => [
    ...[0, 1, 2].flatMap(c => [0, 1, 2].map(rw => rect(50 + c * 34, 42 + rw * 40, 30, 36, (c + rw) % 2 ? '#80deea' : '#b2ebf2', {opacity: 0.9}))),
    poly([[50, 120], [150, 54], [150, 74], [50, 140]], '#ffffff', {opacity: 0.35}),
    pathEl('M128 152 C110 140 112 118 132 110 C152 118 154 140 136 152 Z', '#8bc34a'), stroke('M132 112 L132 162', '#33691e', 3), stroke('M132 128 L122 122 M132 140 L142 134', '#33691e', 2)]},
  'brindlemark-desk': {bg: ['#1a237e', '#0b1250'], describe: 'a rising candlestick chart', draw: () => [
    stroke('M40 160 L164 160', '#9fa8da', 3), ...[[52, 126, 140, 112, 150, '#ef5350'], [72, 116, 132, 104, 140, '#66bb6a'], [92, 120, 134, 108, 142, '#ef5350'],
      [112, 90, 120, 80, 128, '#66bb6a'], [132, 72, 104, 62, 112, '#66bb6a'], [152, 52, 82, 42, 92, '#66bb6a']].flatMap(([x, t, b, wt, wb, c]) => [stroke(P`M${x} ${wt} L${x} ${wb}`, c, 2), rect(x - 6, t, 12, b - t, c)]),
    stroke('M44 140 L84 120 L116 96 L156 58', '#fff59d', 3, {'stroke-dasharray': '6 5'})]},
  'corvale-lantern': {bg: ['#4e342e', '#2b1d19'], describe: 'a glowing lantern', draw: () => [
    circle(100, 104, 58, '#ffca28', {opacity: 0.18}), circle(100, 104, 40, '#ffca28', {opacity: 0.22}),
    circle(100, 36, 8, 'none', {stroke: '#d7ccc8', 'stroke-width': 4}), poly([[78, 56], [122, 56], [112, 44], [88, 44]], '#3e2723'),
    rect(78, 56, 44, 84, '#ffe082', {rx: 4}), stroke('M78 56 L78 140 M122 56 L122 140 M100 56 L100 140', '#3e2723', 4), pathEl('M100 82 C110 96 106 112 100 116 C94 112 90 96 100 82 Z', '#ff8f00'),
    rect(72, 140, 56, 10, '#3e2723', {rx: 3}), rect(84, 150, 32, 8, '#3e2723', {rx: 3})]},
  'quillfeather-hall': {bg: ['#4a148c', '#2a0a54'], describe: 'a quill crossing a music note', draw: () => [
    circle(82, 142, 18, '#ffd54f'), stroke('M98 142 L98 52 Q122 62 130 80', '#ffd54f', 7),
    pathEl('M150 32 C120 46 92 90 72 158 L78 160 C100 100 126 62 156 40 Z', '#e1bee7'), stroke('M148 40 L76 158', '#7b1fa2', 2.5),
    ...[[134, 54], [124, 70], [114, 88], [104, 106]].map(([x, y]) => stroke(P`M${x} ${y} L${x + 14} ${y + 4}`, '#7b1fa2', 2))]},
  'cinder-fork-recovery': {bg: ['#33691e', '#1b3d0f'], describe: 'a rebuilt house with a sprout', draw: () => [
    pathEl('M30 168 Q100 140 170 168 L170 200 L30 200 Z', '#795548'), poly([[56, 92], [100, 54], [144, 92]], 'none', {stroke: '#fff8e1', 'stroke-width': 8, 'stroke-linejoin': 'round'}),
    stroke('M66 92 L66 150 L134 150 L134 92', '#fff8e1', 8), rect(92, 116, 16, 34, '#fff8e1'),
    stroke('M152 160 L152 126', '#aed581', 5), pathEl('M152 132 C136 130 132 114 140 108 C150 112 154 122 152 132 Z', '#c5e1a5'), pathEl('M152 128 C166 124 170 110 164 104 C154 108 150 118 152 128 Z', '#aed581')]}
};
function emblem(account) {
  let e = EMBLEMS[account.id];
  if (!e) { // an organization added later gets a badge of its own: a shape, a symbol and colours from its handle
    const r = seeded(account.id + '/emblem'), hue = Math.floor(r() * 360), shape = pick(r, ['circle', 'diamond', 'square']), sym = pick(r, ['star', 'leaf', 'wave', 'tower']);
    e = {bg: ['hsl(' + hue + ',45%,40%)', 'hsl(' + hue + ',45%,28%)'], describe: 'a ' + sym + ' badge', draw: () => [
      shape === 'circle' ? circle(100, 100, 56, '#ffffff', {opacity: 0.9}) : shape === 'diamond' ? poly([[100, 40], [160, 100], [100, 160], [40, 100]], '#ffffff', {opacity: 0.9}) : rect(48, 48, 104, 104, '#ffffff', {rx: 16, opacity: 0.9}),
      sym === 'star' ? poly([[100, 64], [110, 92], [138, 92], [116, 108], [124, 136], [100, 120], [76, 136], [84, 108], [62, 92], [90, 92]], 'hsl(' + hue + ',45%,40%)')
        : sym === 'leaf' ? pathEl('M70 130 C70 80 110 64 134 66 C136 92 118 132 70 130 Z', 'hsl(' + hue + ',45%,40%)')
          : sym === 'wave' ? stroke('M60 100 Q80 80 100 100 T140 100 M60 120 Q80 100 100 120 T140 120', 'hsl(' + hue + ',45%,40%)', 8)
            : poly([[100, 58], [126, 140], [74, 140]], 'none', {stroke: 'hsl(' + hue + ',45%,40%)', 'stroke-width': 8})]};
  }
  return {describe: e.describe, svg: svg(200, 200, account.display_name + ': ' + e.describe, [
    '<defs>' + linear('bg', [[0, e.bg[0]], [1, e.bg[1]]]) + '</defs>', rect(0, 0, 200, 200, 'url(#bg)'), ...e.draw()])};
}

// ---------- banners (1500 × 500, X's 3:1) ----------
const SKY = {dawn: ['#f6b7a0', '#fde2c4', '#fff3e0'], day: ['#7ec8f0', '#b9e3f7', '#e8f6fd'], dusk: ['#46316b', '#c8577a', '#f4a76b'], night: ['#0b1433', '#1b2a5a', '#2c3e74']};
const TOWN = {dawn: '#8a6f7f', day: '#8ea2b6', dusk: '#4b3159', night: '#1c2648'}; // building colours by time of day
const LAND = {dawn: ['#9c7c8a', '#6e5468', '#4a3449'], day: ['#7fae8a', '#4f8a62', '#2f5e40'], dusk: ['#6a3d63', '#4a2a4f', '#2c1733'], night: ['#26345e', '#1a2447', '#0e1530']};
function ridge(r, y, amp, color) { // a ridge line across the banner, a seeded random walk
  let d = P`M0 500 L0 ${y}`, h = y;
  for (let x = 60; x <= 1500; x += 60) { h = Math.max(y - amp, Math.min(y + amp, h + range(r, -amp / 2, amp / 2))); d += P` L${x} ${h}`; }
  return pathEl(d + ' L1500 500 Z', color);
}
function skyline(r, base, color, lit, from = 0, to = 1500) {
  const out = [];
  for (let x = from; x < to;) {
    const w = range(r, 50, 120), h = range(r, 90, 260);
    out.push(rect(x, base - h, w - 6, h + 40, color));
    if (lit) for (let wy = base - h + 16; wy < base - 10; wy += 22) for (let wx = x + 10; wx < x + w - 20; wx += 18) if (r() < 0.55) out.push(rect(wx, wy, 8, 10, '#ffd77a', {opacity: 0.85}));
    x += w;
  }
  return out;
}
const pine = (x, base, h, color) => poly([[x, base - h], [x - h * 0.28, base - h * 0.45], [x - h * 0.16, base - h * 0.45], [x - h * 0.36, base], [x + h * 0.36, base], [x + h * 0.16, base - h * 0.45], [x + h * 0.28, base - h * 0.45]], color);
const PROPS = {
  viaduct: (r, y) => [rect(0, y, 1500, 18, '#5d6470'), ...Array.from({length: 11}, (_, i) => pathEl(P`M${i * 150} ${y + 18} L${i * 150 + 150} ${y + 18} L${i * 150 + 150} 500 L${i * 150 + 130} 500 Q${i * 150 + 75} ${y + 70} ${i * 150 + 20} 500 L${i * 150} 500 Z`, '#6b7380'))],
  train: (r, y, at = range(r, 200, 900)) => [rect(at, y - 74, 420, 70, '#e8f5e9', {rx: 16}), rect(at, y - 30, 420, 12, '#43a047'),
    ...Array.from({length: 6}, (_, i) => rect(at + 24 + i * 64, y - 64, 46, 26, '#1b3a1d', {rx: 5})), stroke(P`M${at + 140} ${y - 74} L${at + 170} ${y - 104} L${at + 200} ${y - 74}`, '#37474f', 4),
    circle(at + 408, y - 22, 6, '#ffd54f')],
  bus: (r, y, at = range(r, 900, 1250)) => [rect(at, y - 90, 220, 84, '#1e88e5', {rx: 14}), ...Array.from({length: 4}, (_, i) => rect(at + 14 + i * 50, y - 80, 40, 30, '#bbdefb', {rx: 4})),
    rect(at, y - 44, 220, 8, '#ffb300'), circle(at + 46, y - 6, 16, '#263238'), circle(at + 176, y - 6, 16, '#263238')],
  tower: (r, y) => { const x = range(r, 1000, 1300); return [stroke(P`M${x - 60} ${y} L${x} ${y - 300} L${x + 60} ${y} M${x - 40} ${y - 100} L${x + 40} ${y - 100} M${x - 22} ${y - 190} L${x + 22} ${y - 190} M${x - 40} ${y - 100} L${x + 22} ${y - 190} M${x + 40} ${y - 100} L${x - 22} ${y - 190}`, '#b0bec5', 6),
    circle(x, y - 306, 9, '#ff5252'), ...[60, 110, 160].map(rr => pathEl(P`M${x + rr * 0.7} ${y - 306 - rr * 0.7} A${rr} ${rr} 0 0 1 ${x + rr * 0.7} ${y - 306 + rr * 0.7}`, 'none', {stroke: '#ffca28', 'stroke-width': 6, opacity: 0.8})),
    ...[60, 110, 160].map(rr => pathEl(P`M${x - rr * 0.7} ${y - 306 - rr * 0.7} A${rr} ${rr} 0 0 0 ${x - rr * 0.7} ${y - 306 + rr * 0.7}`, 'none', {stroke: '#ffca28', 'stroke-width': 6, opacity: 0.8}))]; },
  houses: (r, y) => Array.from({length: 5}, (_, i) => { const x = 160 + i * 250 + range(r, -30, 30), w = range(r, 110, 150), c = pick(r, ['#fff3e0', '#e3f2fd', '#fce4ec', '#f1f8e9']), roof = pick(r, ['#c62828', '#6d4c41', '#37474f', '#ad1457']);
    return [rect(x, y - 90, w, 90, c), poly([[x - 12, y - 88], [x + w / 2, y - 150], [x + w + 12, y - 88]], roof), rect(x + w / 2 - 12, y - 46, 24, 46, '#5d4037'), rect(x + 14, y - 72, 22, 20, '#ffe082')].join(''); }),
  shelter: (r, y) => { const x = range(r, 1050, 1250); return [stroke(P`M${x} ${y} L${x} ${y - 190}`, '#cfd8dc', 10), rect(x - 70, y - 300, 140, 120, '#1565c0', {rx: 10}), poly([[x - 40, y - 230], [x, y - 270], [x + 40, y - 230]], '#ffffff'), rect(x - 30, y - 230, 60, 36, '#ffffff'), rect(x - 10, y - 216, 20, 22, '#1565c0')]; },
  smoke: (r, y) => { const x = range(r, 300, 700), out = []; for (let i = 0; i < 9; i++) out.push(circle(x + i * 34 + range(r, -20, 20), y - 40 - i * 34, 40 + i * 10, '#9e9e9e', {opacity: 0.28})); return out; },
  truck: (r, y) => { const x = range(r, 700, 1000); return [rect(x, y - 96, 300, 80, '#c62828', {rx: 8}), rect(x + 220, y - 128, 80, 112, '#c62828', {rx: 8}), rect(x + 232, y - 118, 56, 34, '#ffcdd2', {rx: 4}),
    stroke(P`M${x + 10} ${y - 110} L${x + 200} ${y - 110} M${x + 10} ${y - 104} L${x + 200} ${y - 104}`, '#eeeeee', 4), ...[x + 40, x + 70, x + 100, x + 130, x + 160].map(lx => stroke(P`M${lx} ${y - 112} L${lx} ${y - 102}`, '#eeeeee', 3)),
    rect(x, y - 52, 300, 8, '#ffeb3b'), circle(x + 60, y - 12, 24, '#212121'), circle(x + 250, y - 12, 24, '#212121')]; },
  sprouts: (r, y) => Array.from({length: 9}, (_, i) => { const x = 80 + i * 160 + range(r, -20, 20), h = range(r, 40, 90);
    return [stroke(P`M${x} ${y} L${x} ${y - h}`, '#689f38', 6), pathEl(P`M${x} ${y - h + 10} c-30 -4 -36 -28 -26 -36 c18 4 26 18 26 36z`, '#9ccc65'), pathEl(P`M${x} ${y - h + 16} c28 -6 32 -30 22 -36 c-16 6 -22 20 -22 36z`, '#7cb342')].join(''); }),
  factory: (r, y) => { const x = range(r, 820, 1000); return [rect(x, y - 150, 420, 150, '#5d4037'), ...Array.from({length: 5}, (_, i) => poly([[x + i * 84, y - 150], [x + i * 84 + 84, y - 150], [x + i * 84 + 84, y - 196]], '#6d4c41')),
    rect(x + 60, y - 300, 34, 150, '#795548'), rect(x + 150, y - 280, 34, 130, '#795548'), circle(x + 77, y - 330, 30, '#bdbdbd', {opacity: 0.4}), circle(x + 167, y - 310, 26, '#bdbdbd', {opacity: 0.4}),
    ...Array.from({length: 6}, (_, i) => rect(x + 20 + i * 66, y - 110, 40, 30, '#ffb74d', {opacity: 0.9}))]; },
  glass: (r, y) => { const x = range(r, 160, 400), out = []; for (let t = 0; t < 2; t++) { const tx = x + t * 190, h = 300 + t * 60; out.push(rect(tx, y - h, 160, h, '#4fc3f7', {opacity: 0.9})); for (let gy = y - h + 10; gy < y; gy += 34) for (let gx = tx + 8; gx < tx + 150; gx += 38) out.push(rect(gx, gy, 32, 28, (gx + gy) % 3 ? '#b3e5fc' : '#e1f5fe', {opacity: 0.85})); out.push(poly([[tx, y - h + 40], [tx + 160, y - h + 160], [tx + 160, y - h + 200], [tx, y - h + 80]], '#ffffff', {opacity: 0.3})); } return out; },
  chart: (r, y) => { let d = P`M80 ${y - 60}`, h = y - 60; const pts = []; for (let x = 180; x <= 1420; x += 124) { h = Math.max(80, h - range(r, -30, 70)); d += P` L${x} ${h}`; pts.push([x, h]); }
    return [...[120, 220, 320].map(gy => stroke(P`M60 ${gy} L1440 ${gy}`, '#ffffff', 2, {opacity: 0.18})), stroke(d, '#69f0ae', 8), ...pts.map(([px, py]) => circle(px, py, 9, '#b9f6ca'))]; },
  lamp: (r, y) => { const x = range(r, 1050, 1300); return [stroke(P`M${x} ${y} L${x} ${y - 250} Q${x} ${y - 290} ${x + 50} ${y - 290}`, '#263238', 10), rect(x + 36, y - 296, 40, 22, '#263238', {rx: 6}),
    circle(x + 56, y - 262, 60, '#ffd54f', {opacity: 0.25}), rect(x - 160, y - 110, 90, 110, '#c62828', {rx: 6}), rect(x - 150, y - 98, 70, 40, '#fff8e1'), ...[0, 1, 2].map(i => stroke(P`M${x - 146} ${y - 88 + i * 10} L${x - 84} ${y - 88 + i * 10}`, '#8d6e63', 3))]; },
  hall: (r, y) => { const x = range(r, 480, 700); return [rect(x, y - 260, 420, 260, '#311b92'), rect(x + 40, y - 230, 340, 70, '#ffecb3'), ...Array.from({length: 18}, (_, i) => circle(x + 52 + i * 19, y - 238, 5, '#ffd54f')),
    ...Array.from({length: 18}, (_, i) => circle(x + 52 + i * 19, y - 152, 5, '#ffd54f')), ...[0, 1, 2, 3, 4].map(i => rect(x + 70 + i * 60, y - 216, 36, 40, '#4a148c', {rx: 4})),
    rect(x + 170, y - 120, 80, 120, '#ffb74d'), ...[x + 60, x + 300].map(wx => rect(wx, y - 120, 60, 70, '#ffe082', {opacity: 0.8}))]; },
  stage: (r, y) => [...[200, 480, 760, 1040, 1320].map(x => poly([[x - 14, 0], [x + 14, 0], [x + 160, y], [x - 160, y]], pick(r, ['#ffffff', '#fff59d', '#f8bbd0']), {opacity: 0.2})),
    ...Array.from({length: 30}, (_, i) => circle(i * 52 + range(r, 0, 20), y + 30 + range(r, -6, 6), range(r, 26, 36), '#1a1033'))],
  bike: (r, y) => { const x = range(r, 300, 600); return [circle(x, y - 46, 44, 'none', {stroke: '#212121', 'stroke-width': 8}), circle(x + 160, y - 46, 44, 'none', {stroke: '#212121', 'stroke-width': 8}),
    stroke(P`M${x} ${y - 46} L${x + 60} ${y - 120} L${x + 130} ${y - 120} L${x + 160} ${y - 46} M${x + 60} ${y - 120} L${x + 84} ${y - 46} L${x} ${y - 46} M${x + 84} ${y - 46} L${x + 130} ${y - 120} M${x + 130} ${y - 120} L${x + 124} ${y - 146} L${x + 150} ${y - 146} M${x + 60} ${y - 120} L${x + 52} ${y - 138} L${x + 76} ${y - 138}`, pick(r, ['#ef6c00', '#00897b', '#c2185b']), 8)]; },
  hospital: (r, y) => { const x = range(r, 820, 1050), out = [rect(x, y - 300, 380, 300, '#eceff1')]; for (let wy = y - 280; wy < y - 40; wy += 44) for (let wx = x + 20; wx < x + 360; wx += 54) out.push(rect(wx, wy, 34, 26, r() < 0.6 ? '#ffe082' : '#90a4ae'));
    out.push(rect(x + 150, y - 370, 80, 80, '#ffffff', {rx: 8}), rect(x + 182, y - 360, 16, 60, '#e53935'), rect(x + 160, y - 338, 60, 16, '#e53935')); return out; },
  school: (r, y) => { const x = range(r, 500, 800); return [rect(x, y - 180, 460, 180, '#d84315'), poly([[x - 20, y - 178], [x + 230, y - 260], [x + 480, y - 178]], '#5d4037'), rect(x + 200, y - 320, 60, 80, '#ffccbc'), poly([[x + 190, y - 318], [x + 230, y - 360], [x + 270, y - 318]], '#5d4037'),
    circle(x + 230, y - 286, 16, '#ffd54f'), ...[0, 1, 2, 3, 4, 5].map(i => rect(x + 30 + i * 70, y - 140, 40, 46, '#fff8e1')), rect(x + 205, y - 80, 50, 80, '#4e342e')]; },
  boats: (r, y) => Array.from({length: 4}, (_, i) => { const x = 200 + i * 300 + range(r, -40, 40), c = pick(r, ['#ffffff', '#ffe0b2', '#e1f5fe']);
    return [pathEl(P`M${x} ${y} L${x + 140} ${y} L${x + 120} ${y + 26} L${x + 20} ${y + 26} Z`, '#455a64'), stroke(P`M${x + 70} ${y} L${x + 70} ${y - 150}`, '#37474f', 5), poly([[x + 74, y - 146], [x + 74, y - 10], [x + 136, y - 10]], c), poly([[x + 66, y - 130], [x + 66, y - 14], [x + 18, y - 14]], c, {opacity: 0.85})].join(''); }),
  warehouse: (r, y) => { const x = range(r, 500, 760); return [rect(x, y - 200, 560, 200, '#8d6e63'), pathEl(P`M${x - 10} ${y - 198} Q${x + 280} ${y - 290} ${x + 570} ${y - 198} Z`, '#6d4c41'),
    ...[0, 1, 2].map(i => rect(x + 40 + i * 180, y - 140, 140, 140, '#d7ccc8')), ...[0, 1, 2].flatMap(i => [0, 1, 2].map(k => rect(x + 52 + i * 180 + k * 40, y - 60, 34, 34, '#ffb74d'))), ...[0, 1, 2].flatMap(i => [0, 1].map(k => rect(x + 72 + i * 180 + k * 40, y - 96, 34, 34, '#ffa726')))]; },
  cityhall: (r, y) => { const x = range(r, 520, 700); return [rect(x, y - 200, 440, 200, '#eceff1'), poly([[x - 20, y - 198], [x + 220, y - 268], [x + 460, y - 198]], '#cfd8dc'), rect(x + 160, y - 330, 120, 70, '#eceff1'),
    pathEl(P`M${x + 160} ${y - 330} Q${x + 220} ${y - 420} ${x + 280} ${y - 330} Z`, '#90a4ae'), stroke(P`M${x + 220} ${y - 395} L${x + 220} ${y - 440}`, '#607d8b', 5), ...Array.from({length: 8}, (_, i) => rect(x + 30 + i * 52, y - 180, 22, 170, '#ffffff')), rect(x - 10, y - 14, 460, 14, '#b0bec5')]; },
  cafe: (r, y) => { const x = range(r, 760, 980); return [rect(x, y - 260, 400, 260, '#4e342e'), ...Array.from({length: 8}, (_, i) => poly([[x - 10 + i * 52, y - 200], [x + 42 + i * 52, y - 200], [x + 36 + i * 52, y - 160], [x - 4 + i * 52, y - 160]], i % 2 ? '#fff3e0' : '#d84315')),
    rect(x + 30, y - 150, 220, 120, '#ffcc80', {opacity: 0.95}), rect(x + 280, y - 150, 80, 150, '#3e2723'), rect(x + 120, y - 250, 160, 40, '#ffe0b2', {rx: 8}), rect(x + 182, y - 240, 30, 22, '#6d4c41', {rx: 3}),
    stroke(P`M${x + 160} ${y - 300} q-12 -16 0 -32 M${x + 190} ${y - 300} q-12 -16 0 -32 M${x + 220} ${y - 300} q-12 -16 0 -32`, '#fff3e0', 5, {opacity: 0.7})]; },
  bridge: (r, y) => [stroke(P`M0 ${y} L1500 ${y}`, '#78909c', 16), ...Array.from({length: 6}, (_, i) => pathEl(P`M${i * 300} ${y} Q${i * 300 + 150} ${y - 120} ${i * 300 + 300} ${y}`, 'none', {stroke: '#90a4ae', 'stroke-width': 8})),
    ...Array.from({length: 30}, (_, i) => stroke(P`M${i * 50} ${y} L${i * 50} ${y + 60}`, '#78909c', 6))],
  lookout: (r, y) => { const x = range(r, 1150, 1350); return [stroke(P`M${x - 40} ${y} L${x - 16} ${y - 200} M${x + 40} ${y} L${x + 16} ${y - 200} M${x - 34} ${y - 50} L${x + 34} ${y - 50} M${x - 26} ${y - 120} L${x + 26} ${y - 120}`, '#4e342e', 6), rect(x - 34, y - 240, 68, 44, '#6d4c41'), poly([[x - 44, y - 238], [x, y - 272], [x + 44, y - 238]], '#3e2723'), rect(x - 22, y - 232, 44, 20, '#ffcc80')]; }
};
const BANNERS = {
  'green-line-ops': {set: 'city', time: 'day', props: ['viaduct', 'train'], describe: 'Corvale\'s skyline by day, a Green Line train on the viaduct'},
  'corvale-transit': {set: 'city', time: 'dawn', props: ['train', 'bus'], describe: 'A county bus and a Green Line train below Corvale\'s skyline at dawn'},
  'corvale-scanner': {set: 'city', time: 'night', props: ['tower'], describe: 'A radio mast sending signals over Corvale at night'},
  'pine-hollow-neighbors': {set: 'forest', time: 'day', props: ['houses'], describe: 'Houses under the pine ridges of Pine Hollow'},
  'tamsen-oem': {set: 'county', time: 'day', props: ['bus', 'shelter'], describe: 'An evacuation shelter sign and a county bus on the Tamsen County hills by day'},
  'tamsen-fire': {set: 'county', time: 'dusk', props: ['smoke', 'lookout', 'truck'], describe: 'A fire engine below smoke and a fire lookout on a Tamsen County ridge'},
  'cinder-fork-recovery': {set: 'forest', time: 'dawn', props: ['houses', 'sprouts'], describe: 'New houses and young trees after the Cinder Fork Fire, at dawn'},
  'alder-glass': {set: 'city', time: 'day', props: ['glass', 'factory'], describe: 'Glass towers beside a glass plant with its furnace stacks'},
  'brindlemark-desk': {set: 'city', time: 'night', props: ['chart'], describe: 'A rising market chart over a city at night'},
  'corvale-lantern': {set: 'city', time: 'dusk', props: ['lamp'], describe: 'A street lamp and a newspaper box on a Corvale corner at dusk'},
  'quillfeather-hall': {set: 'city', time: 'night', props: ['hall'], describe: 'Quillfeather Hall\'s lit marquee on Fennick St at night'},
  'mika-sorensen': {set: 'city', time: 'night', props: ['hospital', 'viaduct', 'train'], describe: 'A hospital at night with a Green Line train passing on the viaduct'},
  'devin-hart': {set: 'city', time: 'dusk', props: ['stage', 'bike'], describe: 'Stage lights over a concert crowd at dusk, a bike in front'},
  'june-okoro': {set: 'county', time: 'day', props: ['school'], describe: 'A brick schoolhouse with a bell tower on a clear day'},
  'tessa-lu': {set: 'forest', time: 'dusk', props: ['train'], describe: 'A Green Line train under the Pine Hollow ridge at dusk'},
  'hal-reyes': {set: 'lake', time: 'day', props: ['boats'], describe: 'Sailboats at the Lakeview marina on a clear day'},
  'quinn-maddox': {set: 'lake', time: 'dawn', props: ['chart'], describe: 'A rising chart over a lake at dawn'},
  'odile-park': {set: 'city', time: 'day', props: ['glass', 'chart'], describe: 'Glass towers with a stock chart line across the sky'},
  'ravi-castellano': {set: 'county', time: 'day', props: ['warehouse'], describe: 'A distribution warehouse with stacked building materials'},
  'marisol-vega': {set: 'lake', time: 'dawn', props: ['bridge', 'bike'], describe: 'A bike by the Lakeview bridge at dawn'},
  'nadia-ferrante': {set: 'city', time: 'day', props: ['cityhall'], describe: 'Corvale City Hall by day'},
  'beatrice-lam': {set: 'forest', time: 'day', props: ['sprouts'], describe: 'Tomato seedlings in a Pine Hollow garden under the pines'},
  'omar-haddad': {set: 'city', time: 'night', props: ['cafe'], describe: 'A coffee bar lit up on Fennick St at night'}
};
function banner(account) {
  const r = seeded(account.id + '/banner');
  const b = BANNERS[account.id] || {set: pick(r, ['city', 'forest', 'lake', 'county']), time: pick(r, ['dawn', 'day', 'dusk']), props: [], describe: 'A landscape'};
  const sky = SKY[b.time], land = LAND[b.time], out = ['<defs>' + linear('sky', [[0, sky[0]], [0.6, sky[1]], [1, sky[2]]]) + linear('water', [[0, '#4f8fc0'], [1, '#1f4e79']]) + '</defs>', rect(0, 0, 1500, 500, 'url(#sky)')];
  if (b.time === 'night') for (let i = 0; i < 60; i++) out.push(circle(range(r, 0, 1500), range(r, 0, 260), range(r, 1, 3), '#ffffff', {opacity: range(r, 0.4, 0.9)}));
  const sx = range(r, 150, 1350), sy = range(r, 70, 170);
  out.push(b.time === 'night' ? circle(sx, sy, 38, '#f7f3d6') : circle(sx, sy, b.time === 'day' ? 46 : 56, b.time === 'day' ? '#fff8d6' : '#ffd29a', {opacity: 0.95}));
  if (b.time === 'day') for (let i = 0; i < 4; i++) { const cx = range(r, 0, 1500), cy = range(r, 50, 180); out.push(ellipse(cx, cy, 70, 22, '#ffffff', {opacity: 0.8}), ellipse(cx + 40, cy - 14, 48, 22, '#ffffff', {opacity: 0.8})); }
  const ground = {city: 420, forest: 440, lake: 330, county: 430}[b.set];
  if (b.set === 'city') { out.push(ridge(r, 330, 30, land[0])); out.push(...skyline(r, ground, TOWN[b.time], b.time === 'night' || b.time === 'dusk')); out.push(rect(0, ground, 1500, 80, land[2])); }
  if (b.set === 'forest') { out.push(ridge(r, 250, 50, land[0]), ridge(r, 320, 40, land[1])); for (let x = 20; x < 1500; x += range(r, 40, 80)) out.push(pine(x, 470, range(r, 90, 170), land[2])); out.push(rect(0, 466, 1500, 34, land[2])); }
  if (b.set === 'lake') { out.push(ridge(r, 230, 50, land[0]), ridge(r, 290, 30, land[1])); out.push(rect(0, ground, 1500, 170, 'url(#water)')); for (let i = 0; i < 24; i++) { const wx = range(r, 0, 1440), wy = range(r, ground + 20, 490); out.push(stroke(P`M${wx} ${wy} L${wx + 60} ${wy}`, '#ffffff', 3, {opacity: 0.35})); } }
  if (b.set === 'county') { out.push(ridge(r, 260, 40, land[0])); out.push(pathEl(P`M0 500 L0 ${330} Q375 ${270} 750 ${330} T1500 ${320} L1500 500 Z`, land[1])); for (let y = 380; y < 500; y += 22) out.push(stroke(P`M0 ${y} Q750 ${y - 30} 1500 ${y}`, land[2], 8, {opacity: 0.5})); }
  const base = {city: ground, forest: 468, lake: b.props.includes('bridge') ? 360 : ground + 20, county: 470}[b.set];
  for (const p of b.props) {
    if (p === 'train' && b.props.includes('viaduct')) out.push(...PROPS.train(r, 300));
    else if (p === 'train' && b.props.includes('bus')) out.push(...PROPS.train(r, base, range(r, 80, 380))); // clear of the bus
    else if (p === 'viaduct') out.push(...PROPS.viaduct(r, 300));
    else if (p === 'bike' && b.set === 'lake') out.push(...PROPS.bike(r, 355));
    else out.push(...[].concat(PROPS[p](r, base)));
  }
  return {describe: b.describe, svg: svg(1500, 500, 'Profile banner of ' + account.display_name + ': ' + b.describe, out)};
}

// ---------- post images: the post's own image file ----------
// A post image is its catalogued asset (assets/, served by the Host as the pale.web "public" folder), so
// the page shows the very bytes the post carries; its description stays the alt text.
const CATALOGS = ['contribution/assets.catalog.json', 'examples/task-data/assets.catalog.json', 'data/evaluation/assets.catalog.json'];
function assetFiles() {
  const out = new Map();
  for (const file of CATALOGS) for (const a of read(file).assets) {
    const p = a.storage?.path;
    if (!p || !p.startsWith('assets/') || !fs.existsSync(path.join(pkg, p)) || out.has(a.asset_id)) continue;
    out.set(a.asset_id, {src: '/' + p.slice('assets/'.length), width: a.media?.image?.width, height: a.media?.image?.height});
  }
  return out;
}

// ---------- link-card pictures (240 × 240) ----------
// Each link gets the scene its title names, from a library of topical motifs, with what makes the record
// itself: the meeting's month (its season in the window), the work weekend's dates, the fire update's day
// and hour (smoke thinning as the fire is contained), the quarter of a result; the outlet's mark sits in the
// corner. Layout, framing and colours vary with the address.
const MONTHS = {Jan: 0, Feb: 1, March: 2, Mar: 2, April: 3, Apr: 3, May: 4, June: 5, Jun: 5, July: 6, Jul: 6, Aug: 7, Sept: 8, Sep: 8, Oct: 9, Nov: 10, Dec: 11};
const SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const SEASON = m => [11, 0, 1].includes(m) ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'fall';
const textEl = (x, y, size, fill, value, o = {}) => tag('text', {x, y, 'font-size': size, 'font-family': 'Helvetica, Arial, sans-serif', 'font-weight': 700, fill, 'text-anchor': 'middle', ...o}, value.replace(/&/g, '&amp;'));
const chip = (x, y, w, label, fill = '#ffffff', ink = '#1c2738') => rect(x, y, w, 30, fill, {rx: 8, opacity: 0.95}) + textEl(x + w / 2, y + 21, 15, ink, label);
const OUTLETS = { // a small mark per site, bottom right
  'corvale-transit.example': (x, y) => circle(x, y, 15, '#1565c0') + pathEl(P`M${x + 7} ${y - 7} A10 10 0 1 0 ${x + 7} ${y + 7}`, 'none', {stroke: '#ffffff', 'stroke-width': 4}),
  'corvale-lantern.example': (x, y) => circle(x, y, 15, '#4e342e') + rect(x - 5, y - 7, 10, 14, '#ffca28', {rx: 2}) + rect(x - 7, y + 7, 14, 3, '#ffe082'),
  'investors.alder-glass.example': (x, y) => circle(x, y, 15, '#006064') + pathEl(P`M${x - 6} ${y + 7} C${x - 6} ${y - 4} ${x + 2} ${y - 9} ${x + 8} ${y - 8} C${x + 8} ${y} ${x + 2} ${y + 8} ${x - 6} ${y + 7} Z`, '#8bc34a'),
  'alerts.tamsen-county.example': (x, y) => circle(x, y, 15, '#0d47a1') + poly([[x, y - 8], [x + 8, y + 6], [x - 8, y + 6]], '#ff8f00')
};
function sky(r, top, bottom) { return rect(0, 0, 240, 240, 'url(#bg)'); }
const SEASON_SKY = {winter: ['#cfd8e3', '#eef2f6'], spring: ['#bfe3f2', '#e9f7ea'], summer: ['#7ec8f0', '#e3f4fb'], fall: ['#f3c98b', '#fbe8cf']};
const SEASON_TREE = {winter: '#ffffff', spring: '#f8bbd0', summer: '#43a047', fall: '#e65100'};
function windowScene(x, y, w, h, season, r) { // a window onto the season outside
  const out = [rect(x, y, w, h, SEASON_SKY[season][0]), rect(x, y + h * 0.65, w, h * 0.35, season === 'winter' ? '#f5f7fa' : '#9ccc65')];
  for (let i = 0; i < 3; i++) { const tx = x + 10 + i * (w - 20) / 2; out.push(rect(tx - 2, y + h * 0.45, 4, h * 0.25, '#6d4c41'), circle(tx, y + h * 0.42, 9 + r() * 4, SEASON_TREE[season])); }
  if (season === 'winter') for (let i = 0; i < 8; i++) out.push(circle(x + r() * w, y + r() * h * 0.6, 1.6, '#ffffff'));
  out.push(stroke(P`M${x + w / 2} ${y} L${x + w / 2} ${y + h} M${x} ${y + h / 2} L${x + w} ${y + h / 2}`, '#ffffff', 3), rect(x, y, w, h, 'none', {stroke: '#ffffff', 'stroke-width': 4}));
  return out;
}
const person = (x, y, s, coat, skin = '#d7a77a') => circle(x, y - 26 * s, 8 * s, skin) + pathEl(P`M${x - 12 * s} ${y} Q${x - 12 * s} ${y - 18 * s} ${x} ${y - 18 * s} Q${x + 12 * s} ${y - 18 * s} ${x + 12 * s} ${y} Z`, coat);
const MOTIFS = [
  [/^Board meeting/, 'boardroom', (r, l, d) => { const season = SEASON(d.month), layout = Math.floor(r() * 3), date = SHORT[d.month] + ' ' + d.day, month = SHORT[d.month].toLowerCase().replace(/^./, c => c.toUpperCase());
    const seats = () => pick(r, ['#37474f', '#5d4037', '#1565c0', '#6a1b9a', '#2e7d32', '#ad1457']);
    if (layout === 0) { const wx = r() < 0.5 ? 20 : 140;
      return {bg: ['#efe6da', '#e2d4c2'], draw: [...windowScene(wx, 22, 80, 70, season, r), rect(wx === 20 ? 120 : 20, 26, 100, 56, '#263238', {rx: 4}), textEl(wx === 20 ? 170 : 70, 50, 14, '#90caf9', 'BOARD'), textEl(wx === 20 ? 170 : 70, 70, 13, '#ffffff', date),
        poly([[50, 150], [190, 150], [214, 196], [26, 196]], '#8d6e63'), ...[0, 1, 2, 3].map(i => person(60 + i * 40, 150, 0.9, seats())), chip(16, 204, 72, String(d.year))],
        describe: 'The transit board around its table in ' + month + ' ' + d.year + ', ' + season + ' outside the window'}; }
    if (layout === 1) return {bg: ['#e3e8f0', '#cfd8e3'], draw: [...windowScene(150, 16, 74, 58, season, r), rect(16, 20, 120, 54, '#1a237e', {rx: 4}), textEl(76, 42, 13, '#ffffff', 'AGENDA · ' + date), ...[0, 1, 2].map(i => rect(30, 50 + i * 8, 90 - i * 18, 4, '#9fa8da')),
      rect(20, 100, 200, 34, '#6d4c41'), ...[0, 1, 2, 3, 4].map(i => person(44 + i * 38, 100, 0.75, seats()) + rect(32 + i * 38, 112, 24, 8, '#fff8e1')),
      ...[0, 1, 2].flatMap(row => [0, 1, 2, 3, 4, 5].map(i => rect(22 + i * 34 + row * 6, 160 + row * 26, 24, 16, '#90a4ae', {rx: 3}))), chip(16, 204, 72, String(d.year))],
      describe: 'The transit board at its dais in ' + month + ' ' + d.year + ', public seats in front'};
    return {top: true, bg: ['#263238', '#37474f'], draw: [rect(70, 24, 150, 90, '#eceff1', {rx: 4}), textEl(145, 54, 14, '#1a237e', 'BOARD ' + date), ...[0, 1, 2].map(i => rect(90, 66 + i * 12, 110 - i * 24, 6, '#90a4ae')), person(140, 190, 1.2, seats()), rect(120, 150, 40, 50, '#5d4037'),
      rect(16, 130, 46, 30, '#212121', {rx: 6}), circle(62, 145, 9, '#424242'), circle(28, 128, 5, '#e53935'), stroke('M38 160 L22 236 M38 160 L54 236 M38 160 L38 236', '#9e9e9e', 3), chip(16, 16, 72, String(d.year))],
      describe: 'A camera streaming the transit board meeting of ' + month + ' ' + d.year};
  }],
  [/^Track work/, 'trackwork', (r, l, d) => { const night = r() < 0.4, season = SEASON(d.month), layout = Math.floor(r() * 4), ground = night ? '#37474f' : season === 'winter' ? '#eceff1' : '#90a4ae';
    const base = [rect(0, 140, 240, 100, ground)], lamp = night ? poly([[200, 40], [214, 40], [240, 170], [160, 170]], '#fff59d', {opacity: 0.3}) : '';
    const what = ['crews and cones on the track', 'a bus bridge replacing trains', 'crews on the overhead wire', 'a rail crane laying new rail'][layout];
    const scene = [
      () => [poly([[100, 120], [140, 120], [230, 240], [10, 240]], '#6d4c41'), ...[0, 1, 2, 3, 4, 5].map(i => stroke(P`M${108 - i * 18} ${128 + i * 20} L${132 + i * 18} ${128 + i * 20}`, '#4e342e', 5)), stroke('M110 120 L40 240 M130 120 L200 240', '#cfd8dc', 4),
        ...Array.from({length: 2 + Math.floor(r() * 3)}, (_, i) => poly([[30 + i * 50 + r() * 10, 210], [40 + i * 50 + r() * 10, 180], [50 + i * 50 + r() * 10, 210]], '#ff6d00')), person(170 + r() * 30, 200, 1.4, '#ffd600')],
      () => [rect(0, 150, 240, 12, '#9e9e9e'), stroke('M0 132 L240 132', '#cfd8dc', 3), stroke('M0 140 L240 140', '#cfd8dc', 3), rect(90, 120, 10, 40, '#ff6d00'), stroke('M60 136 L130 136', '#ffffff', 6, {'stroke-dasharray': '10 8'}),
        rect(30, 170, 170, 54, '#1e88e5', {rx: 10}), ...[0, 1, 2, 3].map(i => rect(42 + i * 38, 178, 30, 20, '#bbdefb', {rx: 3})), circle(62, 226, 12, '#263238'), circle(170, 226, 12, '#263238'), rect(206, 120, 26, 34, '#ffffff', {rx: 4}), textEl(219, 142, 11, '#1e88e5', 'BUS'), stroke('M219 154 L219 230', '#9e9e9e', 4)],
      () => [stroke('M40 40 L40 170 M200 40 L200 170', '#795548', 8), stroke('M20 50 L220 50 M20 64 L220 64', '#424242', 2), rect(110, 150, 90, 40, '#fbc02d', {rx: 6}), stroke('M150 150 L130 90', '#757575', 8), rect(112, 70, 36, 22, '#fbc02d'), person(130, 72, 0.8, '#ffd600'),
        circle(130, 194, 12, '#212121'), circle(186, 194, 12, '#212121'), poly([[0, 200], [240, 200], [240, 240], [0, 240]], '#6d4c41')],
      () => [poly([[0, 190], [240, 170], [240, 240], [0, 240]], '#6d4c41'), stroke('M0 200 L240 180 M0 214 L240 194', '#cfd8dc', 4), rect(150, 110, 60, 60, '#f57c00', {rx: 6}), stroke('M170 110 L70 40', '#f57c00', 10), stroke('M70 40 L70 90', '#424242', 2),
        rect(20, 90, 110, 8, '#b0bec5'), person(40, 200, 1.1, '#ffd600'), person(110, 196, 1.1, '#ffd600')]
    ][layout]();
    return {top: true, bg: night ? ['#1b2a5a', '#3a4a7a'] : SEASON_SKY[season], draw: [...base, ...scene, lamp, chip(14, 16, 110, d.label)], describe: 'Green Line track work ' + d.label + ': ' + what + (night ? ', at night' : '')}; }],
  [/fire update|Fire update/i, 'fireupdate', (r, l, d) => {
    // Two updates of one day can share a title; the hour in their address (not shown) gives each its own layout.
    const night = d.hour >= 19, later = Math.max(0, d.dayIndex || 0), posted = l.url.match(/-(\d{2})\d{2}$/), layout = posted ? Math.floor(Number(posted[1]) / 8) % 3 : Math.floor(r() * 3);
    const label = 'UPDATE ' + d.label, w = Math.max(110, label.length * 9 + 20);
    if (layout === 1) return {top: true, bg: ['#eceff1', '#cfd8dc'], draw: [pathEl('M30 200 L60 80 L120 60 L190 90 L210 190 L120 214 Z', '#a5d6a7'), pathEl(P`M70 170 L90 100 L140 ${96 + later * 3} L170 140 L130 180 Z`, '#ef5350', {opacity: 0.75}), stroke(P`M70 170 L90 100 L140 ${96 + later * 3}`, '#212121', 4),
      circle(150, 160, 8, '#1565c0'), chip(14, 16, w, label, '#ffffff', '#b71c1c')], describe: 'A map of the Cinder Fork Fire\'s burned area, update of ' + d.label};
    if (layout === 2) return {top: true, bg: ['#1a1033', '#4a1c2e'], draw: [pathEl('M0 160 Q120 120 240 150 L240 240 L0 240 Z', '#3e2723'), ...[0, 1, 2, 3].map(i => pathEl(P`M${40 + i * 50} 150 q10 -${30 + r() * 20} 0 -${50 + r() * 20} q20 20 18 50 z`, '#ff7043', {opacity: Math.max(0.25, 1 - later / 10)})),
      rect(60, 180, 120, 40, '#c62828', {rx: 6}), circle(84, 222, 10, '#212121'), circle(156, 222, 10, '#212121'), rect(150, 168, 30, 14, '#eeeeee'), chip(14, 16, w, label, '#ffffff', '#b71c1c')], describe: 'A fire engine below the burning ridge, update of ' + d.label};
    const smoke = Math.max(2, 9 - Math.floor(Math.max(0, d.dayIndex || 0) * 0.9));
    return {top: true, bg: night ? ['#2b1a3a', '#6a2c3a'] : ['#f6b26b', '#fde2c4'], draw: [pathEl('M0 240 L0 160 L40 140 L90 150 L130 128 L180 146 L240 136 L240 240 Z', night ? '#3e2723' : '#8d6e63'),
      ...Array.from({length: smoke}, (_, i) => circle(70 + i * 14 + r() * 10, 140 - i * 12, 16 + i * 4, '#9e9e9e', {opacity: 0.35})), ...((d.dayIndex || 0) < 3 ? [0, 1, 2].map(i => pathEl(P`M${60 + i * 30} 160 q8 -24 0 -40 q16 14 14 40 z`, '#ff7043')) : []),
      chip(14, 16, w, label, '#ffffff', '#b71c1c')], describe: 'Smoke over the ridge from the Cinder Fork Fire, update of ' + d.label}; }],
  [/evacuation zone|LV-3|named evacuation/i, 'zones', (r, l) => { const named = [...new Set((l.title + ' ' + l.description).match(/\b[A-Z]{2}-\d\b/g) || [])], colors = ['#ef5350', '#ffa726', '#ffee58', '#66bb6a'];
    return {bg: ['#e8eef3', '#dfe7ee'], draw: [...colors.map((c, i) => poly([[20 + (i % 2) * 104, 50 + Math.floor(i / 2) * 90], [118 + (i % 2) * 100 - r() * 10, 50 + Math.floor(i / 2) * 90 + r() * 10], [116 + (i % 2) * 104, 134 + Math.floor(i / 2) * 90], [24 + (i % 2) * 100, 130 + Math.floor(i / 2) * 90 - r() * 8]], c, {opacity: named.length && i ? 0.35 : 0.85, stroke: '#ffffff', 'stroke-width': 3})),
      ...named.slice(0, 1).map(z => textEl(70, 100, 20, '#1c2738', z))], describe: 'A map of evacuation zones' + (named.length ? ', ' + named.join(' and ') + ' marked' : '')}; }],
  [/flood watch|debris flow/i, 'flood', (r) => ({bg: ['#546e7a', '#90a4ae'], draw: [ellipse(80, 50, 60, 22, '#455a64'), ellipse(150, 40, 70, 26, '#37474f'), ...Array.from({length: 18}, () => { const x = r() * 240, y = 70 + r() * 60; return stroke(P`M${x} ${y} l-6 16`, '#bbdefb', 2); }),
    pathEl('M0 240 L0 170 Q80 120 160 160 T240 150 L240 240 Z', '#4e342e'), ...[0, 1, 2, 3, 4].map(i => ellipse(60 + i * 26, 206, 14, 8, '#d7ccc8'))], describe: 'Rain over a burned slope, with sandbags'})],
  [/quarter|shipments/i, 'results', (r, l, d) => { const layout = Math.floor(r() * 4), tag = d.q ? 'Q' + d.q + ' ' + (d.year || '') : 'SHIPMENTS', vals = [0, 1, 2, 3].map(() => 40 + Math.round(r() * 100));
    const art = [
      () => [...vals.map((v, i) => rect(36 + i * 44, 190 - v, 32, v, i === (d.q || 4) - 1 ? '#00838f' : '#80cbc4')), stroke('M24 190 L216 190', '#004d40', 3)],
      () => [pathEl(P`M24 190 L24 ${190 - vals[0]} L88 ${190 - vals[1]} L152 ${190 - vals[2]} L216 ${190 - vals[3]} L216 190 Z`, '#80cbc4', {opacity: 0.7}), stroke(P`M24 ${190 - vals[0]} L88 ${190 - vals[1]} L152 ${190 - vals[2]} L216 ${190 - vals[3]}`, '#00695c', 5)],
      () => [circle(120, 130, 70, 'none', {stroke: '#b2dfdb', 'stroke-width': 30}), circle(120, 130, 70, 'none', {stroke: '#00838f', 'stroke-width': 30, 'stroke-dasharray': n(vals[0] / 140 * 440) + ' 440', transform: 'rotate(-90 120 130)'})],
      () => [...[0, 1, 2, 3].map(i => rect(40 + i * 10, 80 + i * 22, 120, 60, '#b2ebf2', {opacity: 0.85, stroke: '#ffffff', 'stroke-width': 3})), poly(vals[3] > 90 ? [[190, 70], [214, 110], [166, 110]] : [[190, 110], [214, 70], [166, 70]], vals[3] > 90 ? '#2e7d32' : '#c62828')]
    ][layout]();
    return {top: true, bg: ['#e0f2f1', '#b2dfdb'], draw: [...art, chip(14, 16, 116, tag, '#004d40', '#ffffff')], describe: ['A bar chart', 'A line chart', 'A ring chart', 'Stacked glass panes and an arrow'][layout] + ' of Alder Glass ' + (d.q ? 'results for the ' + ['first', 'second', 'third', 'fourth'][d.q - 1] + ' quarter of ' + d.year : 'shipments')}; }],
  [/annual meeting/i, 'agm', (r, l, d) => ({top: true, bg: ['#263238', '#455a64'], draw: [rect(70, 120, 100, 90, '#795548'), rect(60, 112, 120, 12, '#5d4037'), stroke('M120 112 L120 84', '#9e9e9e', 3), ellipse(120, 80, 6, 9, '#424242'), ...[0, 1, 2, 3, 4].map(i => circle(30 + i * 45, 226, 18, '#11181c')), chip(14, 16, 130, 'ANNUAL ' + d.year, '#ffffff', '#006064')], describe: 'A podium at the Alder Glass ' + d.year + ' annual meeting'})],
  [/price notice|pricing/i, 'price', (r, l, d) => ({bg: ['#e1f5fe', '#b3e5fc'], draw: [...[0, 1, 2].map(i => rect(30 + i * 62, 40, 54, 150, '#81d4fa', {opacity: 0.8, stroke: '#ffffff', 'stroke-width': 3})), poly([[110, 120], [196, 120], [214, 150], [196, 180], [110, 180]], '#ffca28'), circle(196, 150, 6, '#795548'), textEl(150, 158, 22, '#3e2723', String(d.year))], describe: 'A price tag on glass panes for ' + d.year})],
  [/furnace/i, 'furnace', (r) => ({bg: ['#3e2723', '#5d4037'], draw: [rect(40, 70, 160, 140, '#6d4c41'), pathEl('M80 210 L80 140 Q120 100 160 140 L160 210 Z', '#ff6f00'), pathEl('M95 210 L95 150 Q120 124 145 150 L145 210 Z', '#ffca28'), rect(150, 20, 24, 50, '#795548'), circle(162, 16, 12, '#bdbdbd', {opacity: 0.5})], describe: 'The glowing mouth of a glass furnace'})],
  [/hiring|jobs/i, 'hiring', (r) => ({bg: ['#fff8e1', '#ffecb3'], draw: [pathEl('M50 140 Q50 70 120 70 Q190 70 190 140 Z', '#fbc02d'), rect(36, 136, 168, 16, '#f9a825', {rx: 6}), rect(60, 170, 120, 44, '#00838f', {rx: 6}), textEl(120, 200, 20, '#ffffff', r() < 0.5 ? 'HIRING' : 'JOBS')], describe: 'A hard hat over a hiring sign'})],
  [/holiday|parade/i, 'holiday', (r) => ({bg: ['#0d1b3d', '#1a2f5c'], draw: [stroke('M0 50 Q60 80 120 50 T240 50', '#cfd8dc', 2), ...Array.from({length: 12}, (_, i) => circle(10 + i * 20, 58 + (i % 2) * 8, 6, pick(r, ['#ef5350', '#ffd54f', '#66bb6a', '#42a5f5']))), rect(30, 150, 180, 60, '#c62828', {rx: 10}), ...[0, 1].map(i => circle(70 + i * 100, 214, 14, '#212121')), poly([[120, 100], [150, 150], [90, 150]], '#2e7d32'), circle(120, 96, 6, '#ffd54f')], describe: 'Holiday lights over a parade float'})],
  [/streetlight/i, 'streetlights', (r) => ({bg: ['#1a237e', '#3949ab'], draw: [rect(0, 200, 240, 40, '#37474f'), ...[0, 1, 2, 3].map(i => { const x = 30 + i * 60, h = 150 - i * 20; return stroke(P`M${x} 200 L${x} ${200 - h} Q${x} ${190 - h} ${x + 18} ${190 - h}`, '#cfd8dc', 4) + circle(x + 20, 194 - h, 7, '#fff59d') + poly([[x + 12, 198 - h], [x + 28, 198 - h], [x + 46, 200], [x - 6, 200]], '#fff59d', {opacity: 0.2}); })], describe: 'A row of new streetlights at night'})],
  [/bridge/i, 'bridge', (r) => ({bg: ['#90caf9', '#e3f2fd'], draw: [rect(0, 160, 240, 80, '#1e88e5'), rect(0, 120, 240, 12, '#78909c'), ...[40, 120, 200].map(x => rect(x - 6, 132, 12, 60, '#607d8b')), pathEl('M0 120 Q60 60 120 120 Q180 60 240 120', 'none', {stroke: '#546e7a', 'stroke-width': 5}), person(170, 120, 0.8, '#ff6f00')], describe: 'A road bridge over the river, an inspector on the deck'})],
  [/tax help/i, 'tax', (r) => ({bg: ['#f3e5f5', '#e1bee7'], draw: [rect(50, 40, 120, 160, '#ffffff', {stroke: '#9575cd', 'stroke-width': 3}), ...[0, 1, 2, 3, 4, 5].map(i => rect(66, 64 + i * 20, 88 - (i % 3) * 18, 8, '#b39ddb')), rect(140, 120, 70, 90, '#4527a0', {rx: 8}), rect(150, 130, 50, 20, '#b3e5fc'), ...[0, 1, 2].flatMap(i => [0, 1].map(j => rect(150 + i * 18, 160 + j * 20, 12, 12, '#d1c4e9')))], describe: 'A tax form and a calculator'})],
  [/grant|home-hardening/i, 'hardening', (r) => ({bg: ['#fff3e0', '#ffe0b2'], draw: [rect(50, 110, 110, 90, '#efebe9'), poly([[40, 112], [105, 60], [170, 112]], '#795548'), rect(92, 150, 26, 50, '#5d4037'), pathEl('M150 120 L200 136 C200 176 186 200 170 214 C154 200 140 176 140 136 Z', '#2e7d32'), stroke('M156 156 L168 168 L186 146', '#ffffff', 5)], describe: 'A house with a green shield: wildfire hardening'})],
  [/fare/i, 'fare', (r, l) => { const price = ((l.title + ' ' + l.description).match(/\$\d+\.\d{2}/) || [])[0]; return {bg: ['#e8f5e9', '#c8e6c9'], draw: [rect(30, 60, 150, 96, '#43a047', {rx: 12}), rect(46, 76, 40, 30, '#ffd54f', {rx: 4}), textEl(130, 140, 16, '#ffffff', 'FARE'), ...[0, 1, 2].map(i => circle(160 + i * 12, 190 - i * 10, 22, '#ffca28', {stroke: '#f9a825', 'stroke-width': 3})), price ? textEl(184, 176, 14, '#5d4037', price) : ''], describe: 'A fare card and coins' + (price ? ': ' + price : '')}; }],
  [/crosswalk/i, 'crosswalk', (r) => ({bg: ['#cfd8dc', '#eceff1'], draw: [rect(0, 150, 240, 90, '#455a64'), ...[0, 1, 2, 3, 4, 5].map(i => rect(20 + i * 36, 170, 22, 60, '#ffffff')), rect(186, 40, 30, 70, '#212121', {rx: 4}), circle(201, 58, 9, '#ffca28'), circle(201, 88, 9, '#9e9e9e'), stroke('M201 110 L201 160', '#616161', 5)], describe: 'A crosswalk with a flashing signal'})],
  [/water rates/i, 'water', (r) => ({bg: ['#e1f5fe', '#b3e5fc'], draw: [rect(40, 50, 100, 24, '#90a4ae', {rx: 8}), rect(120, 50, 24, 60, '#90a4ae', {rx: 8}), pathEl('M132 120 C120 146 116 158 132 170 C148 158 144 146 132 120 Z', '#0288d1'), chip(150, 186, 72, '+4%', '#01579b', '#ffffff')], describe: 'A tap and a water drop: rates rise'})],
  [/marina|boat ramp/i, 'marina', (r) => ({bg: ['#81d4fa', '#e1f5fe'], draw: [rect(0, 150, 240, 90, '#0277bd'), poly([[0, 150], [120, 150], [200, 240], [0, 240]], '#8d6e63'), pathEl('M60 150 L150 150 L136 172 L74 172 Z', '#ffffff'), stroke('M104 150 L104 70', '#455a64', 4), poly([[108, 74], [108, 146], [150, 146]], '#ffccbc')], describe: 'A sailboat at the reopened boat ramp'})],
  [/farmers market/i, 'market', (r) => ({bg: ['#fff8e1', '#ffecb3'], draw: [...[0, 1, 2, 3, 4, 5].map(i => poly([[20 + i * 34, 60], [54 + i * 34, 60], [50 + i * 34, 90], [24 + i * 34, 90]], i % 2 ? '#ffffff' : '#e53935')), rect(30, 140, 180, 60, '#8d6e63'), ...Array.from({length: 14}, (_, i) => circle(44 + (i % 7) * 24, 140 - Math.floor(i / 7) * 14, 9, pick(r, ['#e53935', '#fb8c00', '#7cb342', '#fdd835'])))], describe: 'A farmers market stall with produce'})],
  [/operators? short|operator shortage/i, 'operators', (r) => ({bg: ['#eceff1', '#cfd8dc'], draw: [rect(30, 60, 180, 120, '#e8f5e9', {rx: 14}), rect(44, 74, 70, 50, '#1b3a1d', {rx: 6}), circle(166, 110, 24, '#263238'), rect(150, 84, 32, 10, '#263238'), rect(46, 140, 60, 30, '#9e9e9e', {rx: 4}), chip(120, 190, 100, 'NO DRIVER', '#c62828', '#ffffff')], describe: 'An empty driver\'s seat in a Green Line car'})],
  [/fire station|firefighter/i, 'station', (r) => ({bg: ['#ffebee', '#ffcdd2'], draw: [rect(30, 80, 180, 130, '#c62828'), poly([[20, 84], [120, 40], [220, 84]], '#8e0000'), rect(50, 120, 60, 90, '#eeeeee'), rect(130, 120, 60, 90, '#eeeeee'), ...[0, 1, 2].map(i => stroke(P`M50 ${140 + i * 22} L110 ${140 + i * 22} M130 ${140 + i * 22} L190 ${140 + i * 22}`, '#bdbdbd', 3)), circle(120, 64, 10, '#ffd54f')], describe: 'A fire station with its bay doors'})],
  [/leaf blower/i, 'leaves', (r) => ({bg: ['#fff3e0', '#ffe0b2'], draw: [rect(60, 90, 90, 50, '#fb8c00', {rx: 14}), stroke('M150 118 L210 150', '#757575', 10), circle(80, 150, 12, '#424242'), ...Array.from({length: 10}, () => { const x = 120 + r() * 110, y = 150 + r() * 70; return ellipse(x, y, 9, 5, pick(r, ['#e65100', '#f9a825', '#8d6e63']), {transform: 'rotate(' + Math.round(r() * 90) + ' ' + Math.round(x) + ' ' + Math.round(y) + ')'}); }), stroke('M40 40 L200 200 M200 40 L40 200', '#c62828', 8, {opacity: 0.5})], describe: 'A gas leaf blower, crossed out'})],
  [/library/i, 'library', (r) => ({bg: ['#efebe9', '#d7ccc8'], draw: [rect(20, 40, 200, 160, '#8d6e63'), ...[0, 1, 2].map(i => rect(20, 90 + i * 50, 200, 8, '#5d4037')), ...Array.from({length: 24}, (_, i) => rect(28 + (i % 8) * 24, 50 + Math.floor(i / 8) * 50, 16, 40, pick(r, ['#c62828', '#1565c0', '#2e7d32', '#f9a825', '#6a1b9a'])))], describe: 'Library shelves full of books'})],
  [/animal shelter/i, 'shelter', (r) => ({bg: ['#fce4ec', '#f8bbd0'], draw: [ellipse(90, 160, 46, 34, '#8d6e63'), circle(70, 118, 26, '#8d6e63'), ellipse(52, 106, 10, 18, '#6d4c41'), circle(64, 116, 3, '#212121'), ellipse(170, 168, 30, 26, '#616161'), circle(170, 130, 20, '#616161'), poly([[156, 118], [160, 100], [168, 114]], '#616161'), poly([[184, 118], [180, 100], [172, 114]], '#616161')], describe: 'A dog and a cat waiting for adoption'})],
  [/county fair|livestock/i, 'fair', (r) => ({bg: ['#bbdefb', '#e3f2fd'], draw: [circle(80, 100, 60, 'none', {stroke: '#e53935', 'stroke-width': 6}), ...[0, 1, 2, 3].map(i => stroke(P`M${80 + [60, 0, -60, 0][i]} ${100 + [0, 60, 0, -60][i]} L${80 - [60, 0, -60, 0][i]} ${100 - [0, 60, 0, -60][i]}`, '#e53935', 3)), stroke('M80 100 L60 200 M80 100 L100 200', '#757575', 5), rect(140, 140, 80, 70, '#c62828'), poly([[134, 142], [180, 104], [226, 142]], '#8e0000')], describe: 'A Ferris wheel and a barn at the county fair'})],
  [/elevator/i, 'elevator', (r) => ({bg: ['#eceff1', '#cfd8dc'], draw: [rect(50, 40, 140, 170, '#90a4ae'), rect(62, 70, 56, 140, '#cfd8dc'), rect(122, 70, 56, 140, '#cfd8dc'), poly([[120, 46], [110, 60], [130, 60]], '#43a047'), rect(196, 110, 20, 40, '#ffca28', {rx: 4})], describe: 'Elevator doors at Fennick St station'})],
  [/heat|°F|cooling/i, 'heat', (r, l) => { const t = (l.title.match(/\d{3}°F/) || [])[0]; return {bg: ['#ff8a65', '#ffccbc'], draw: [circle(170, 60, 36, '#ffeb3b'), rect(60, 40, 30, 140, '#ffffff', {rx: 15}), circle(75, 190, 26, '#e53935'), rect(68, 80, 14, 110, '#e53935'), t ? chip(110, 186, 100, t, '#bf360c', '#ffffff') : ''], describe: 'A thermometer under a hot sun' + (t ? ': ' + t : '')}; }],
  [/warming center|cold snap/i, 'cold', (r) => ({bg: ['#b3e5fc', '#e1f5fe'], draw: [...[0, 1, 2].map(i => stroke('M120 60 L120 180', '#ffffff', 8, {transform: 'rotate(' + i * 60 + ' 120 120)'})), circle(120, 120, 14, '#ffffff'), rect(150, 170, 70, 50, '#ff7043', {rx: 6}), textEl(185, 202, 14, '#ffffff', 'WARM')], describe: 'A snowflake and a warming-center sign'})],
  [/school|bell times|bond/i, 'school', (r) => ({bg: ['#fff9c4', '#fff59d'], draw: [rect(30, 120, 180, 70, '#fbc02d', {rx: 14}), ...[0, 1, 2, 3].map(i => rect(44 + i * 40, 132, 30, 24, '#e3f2fd')), circle(70, 196, 16, '#212121'), circle(170, 196, 16, '#212121'), rect(40, 168, 160, 8, '#212121')], describe: 'A yellow school bus'})],
  [/fuel break|ridge road|slide/i, 'ridge', (r, l) => ({bg: ['#c5e1a5', '#f1f8e9'], draw: [pathEl('M0 240 L0 120 Q60 60 120 100 T240 90 L240 240 Z', '#558b2f'), pathEl('M0 150 Q80 110 160 130 T240 120 L240 136 Q160 146 80 128 T0 166 Z', /road|slide/.test(l.title) ? '#9e9e9e' : '#d7ccc8'),
    ...Array.from({length: 8}, (_, i) => pine(16 + i * 30, 200, 40 + r() * 20, '#33691e')), /goat|begins/.test(l.description + l.title) ? ellipse(120, 140, 10, 6, '#ffffff') : ''], describe: /road/.test(l.title) ? 'A ridge road cut along the slope' : 'A cleared fuel break along the ridge'})],
  [/bike lane/i, 'bikelane', (r) => ({bg: ['#cfd8dc', '#eceff1'], draw: [rect(0, 0, 240, 240, '#546e7a'), rect(70, 0, 100, 240, '#43a047'), stroke('M60 0 L60 240 M180 0 L180 240', '#ffffff', 6), circle(100, 130, 18, 'none', {stroke: '#ffffff', 'stroke-width': 5}), circle(150, 130, 18, 'none', {stroke: '#ffffff', 'stroke-width': 5}), stroke('M100 130 L118 104 L140 104 L150 130 M118 104 L128 130 L100 130', '#ffffff', 5)], describe: 'A green protected bike lane'})],
  [/flu shot|clinic/i, 'clinic', (r) => ({bg: ['#e3f2fd', '#bbdefb'], draw: [rect(40, 60, 160, 150, '#ffffff'), rect(100, 80, 40, 110, '#e53935'), rect(65, 115, 110, 40, '#e53935'), circle(200, 50, 20, '#1a237e'), textEl(200, 56, 14, '#ffffff', '8PM')], describe: 'A clinic cross with evening hours'})],
  [/food bank|pickup site/i, 'food', (r) => ({bg: ['#fff3e0', '#ffe0b2'], draw: [...[0, 1, 2].map(i => rect(30 + i * 62, 120 - (i % 2) * 20, 56, 80 + (i % 2) * 20, '#a1887f', {stroke: '#6d4c41', 'stroke-width': 3})), ...Array.from({length: 6}, (_, i) => rect(40 + i * 28, 96 - (i % 2) * 14, 18, 28, pick(r, ['#e53935', '#43a047', '#fb8c00']), {rx: 3}))], describe: 'Boxes and cans at the food bank'})],
  [/burn|burning/i, 'burnban', (r) => ({bg: ['#ffe0b2', '#ffcc80'], draw: [rect(80, 110, 80, 90, '#616161'), pathEl('M100 110 q10 -30 20 -10 q10 -30 20 10 z', '#ff7043'), circle(120, 140, 80, 'none', {stroke: '#c62828', 'stroke-width': 10}), stroke('M64 84 L176 196', '#c62828', 10)], describe: 'A burn barrel, crossed out: no burning during a ban'})],
  [/coffee bar/i, 'coffee', (r) => ({bg: ['#4e342e', '#6d4c41'], draw: [rect(70, 100, 90, 90, '#fff8e1', {rx: 10}), pathEl('M160 120 q30 0 30 24 q0 24 -30 24', 'none', {stroke: '#fff8e1', 'stroke-width': 10}), ...[0, 1, 2].map(i => stroke(P`M${92 + i * 22} 86 q-10 -16 0 -32`, '#fff8e1', 4, {opacity: 0.7})), circle(196, 50, 16, '#f7f3d6')], describe: 'A cup of coffee late at night'})],
  [/apartments/i, 'apartments', (r) => ({bg: ['#bbdefb', '#e3f2fd'], draw: [rect(50, 30, 140, 190, '#8d6e63'), ...Array.from({length: 18}, (_, i) => rect(64 + (i % 3) * 42, 46 + Math.floor(i / 3) * 28, 28, 18, r() < 0.4 ? '#ffe082' : '#e3f2fd')), rect(104, 190, 32, 30, '#4e342e')], describe: 'A new apartment building'})],
  [/Quillfeather Hall/i, 'hall', (r) => ({bg: ['#311b92', '#4a148c'], draw: [rect(30, 60, 180, 150, '#4a148c', {stroke: '#ffd54f', 'stroke-width': 4}), textEl(120, 130, 54, '#ffd54f', '20'), textEl(120, 160, 14, '#ffffff', 'YEARS'), ...Array.from({length: 12}, (_, i) => circle(42 + i * 15, 70, 4, '#ffd54f'))], describe: 'Quillfeather Hall\'s marquee: 20 years'})],
  [/candidate|supervisor|debate|wins/i, 'election', (r) => ({bg: ['#e8eaf6', '#c5cae9'], draw: [rect(70, 110, 100, 100, '#3949ab'), rect(90, 96, 60, 14, '#1a237e'), rect(96, 70, 48, 40, '#ffffff', {transform: 'rotate(-8 120 90)'}), stroke('M106 88 L114 96 L130 80', '#43a047', 4), textEl(120, 170, 16, '#ffffff', 'VOTE')], describe: 'A ballot going into a ballot box'})],
  [/pool/i, 'pool', (r) => ({bg: ['#80deea', '#e0f7fa'], draw: [rect(20, 100, 200, 120, '#00acc1', {rx: 10}), ...[0, 1, 2].map(i => stroke(P`M30 ${130 + i * 26} Q80 ${120 + i * 26} 120 ${130 + i * 26} T210 ${130 + i * 26}`, '#e0f7fa', 3)), stroke('M170 70 L170 140 M196 70 L196 140 M170 90 L196 90 M170 112 L196 112', '#cfd8dc', 5)], describe: 'A public pool'})],
  [/scam/i, 'scam', (r) => ({bg: ['#fff3e0', '#ffe0b2'], draw: [rect(80, 40, 80, 150, '#263238', {rx: 14}), rect(88, 56, 64, 110, '#90caf9'), poly([[120, 76], [146, 130], [94, 130]], '#ff6f00'), rect(117, 92, 6, 22, '#ffffff'), circle(120, 120, 3.5, '#ffffff')], describe: 'A phone with a scam warning'})],
  [/repaving|Lakeview Rd/i, 'paving', (r) => ({bg: ['#1a237e', '#283593'], draw: [rect(0, 140, 240, 100, '#424242'), stroke('M0 190 L240 190', '#ffeb3b', 4, {'stroke-dasharray': '20 14'}), rect(60, 90, 110, 50, '#fbc02d', {rx: 6}), circle(90, 146, 18, '#757575'), circle(150, 146, 18, '#757575'), ...[0, 1, 2].map(i => poly([[20 + i * 80, 230], [30 + i * 80, 200], [40 + i * 80, 230]], '#ff6d00'))], describe: 'Night repaving on Lakeview Rd'})],
  [/phone tree/i, 'phonetree', (r) => ({bg: ['#e8f5e9', '#c8e6c9'], draw: [...[[120, 50], [60, 120], [180, 120], [40, 196], [100, 196], [160, 196], [210, 196]].map(([x, y], i) => (i ? stroke(P`M${i < 3 ? 120 : i < 5 ? 60 : 180} ${i < 3 ? 50 : 120} L${x} ${y}`, '#2e7d32', 3) : '') + circle(x, y, 18, '#2e7d32') + rect(x - 6, y - 9, 12, 18, '#ffffff', {rx: 3}))], describe: 'A phone tree: neighbors calling neighbors'})],
  [/returning|order is downgraded|homes lost|Pine Hollow order/i, 'return', (r, l) => ({bg: ['#ffe0b2', '#fff3e0'], draw: [pathEl('M0 240 L0 150 Q120 110 240 150 L240 240 Z', '#8d6e63'), ...[0, 1, 2].map(i => rect(30 + i * 70, 120, 50, 40, /lost/.test(l.title) ? 'none' : '#efebe9', {stroke: '#4e342e', 'stroke-width': 3})), ...[0, 1, 2].map(i => poly([[24 + i * 70, 122], [55 + i * 70, 96], [86 + i * 70, 122]], /lost/.test(l.title) ? 'none' : '#795548', {stroke: '#4e342e', 'stroke-width': 3})), rect(150, 190, 60, 24, '#1e88e5', {rx: 8})], describe: /lost/.test(l.title) ? 'Outlines of homes lost to the fire' : 'Residents driving back to Pine Hollow'})],
  [/late trains|Saturday .*trains|late-night bus|ridership|transit budget|cancellation/i, 'latetrain', (r, l) => { const time = (l.title.match(/\d{1,2}:\d{2} pm/) || [''])[0];
    return {top: !!time, bg: ['#0b1433', '#1b2a5a'], draw: [circle(196, 46, 26, '#ffffff'), stroke('M196 46 L196 30 M196 46 L208 52', '#1b2a5a', 4), rect(10, 140, 220, 60, '#e8f5e9', {rx: 14}), rect(10, 172, 220, 8, '#43a047'), ...[0, 1, 2, 3].map(i => rect(24 + i * 52, 150, 40, 18, '#ffe082', {rx: 3})), stroke('M0 210 L240 210', '#90a4ae', 4), time ? chip(14, 20, 112, time.toUpperCase()) : '', /ridership/.test(l.title) ? stroke('M20 110 L80 90 L140 96 L220 50', '#69f0ae', 5) : ''],
      describe: 'A late Green Line train at night' + (time ? ', ' + time : '')}; }],
  [/.*/, 'newspaper', (r, l) => ({bg: ['#fafafa', '#eeeeee'], draw: [rect(30, 24, 180, 196, '#ffffff', {stroke: '#bdbdbd', 'stroke-width': 2}), rect(44, 38, 152, 18, '#4e342e'), ...[0, 1, 2, 3, 4, 5, 6].map(i => rect(44, 70 + i * 18, i % 3 === 0 ? 152 : 70, 8, '#bdbdbd')), rect(124, 88, 72, 70, pick(r, ['#90caf9', '#a5d6a7', '#ffcc80']))], describe: 'A front page of the Lantern'})]
];
function linkDetails(l) { // what the title and address say about this record: its month, dates, hour or quarter
  const d = {}, t = l.title, m = t.match(/(Jan|Feb|March|Mar|April|Apr|May|June|Jun|July|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\.? (\d{1,2})(?:-(\d{1,2}))?/);
  if (m) { d.month = MONTHS[m[1]]; d.day = Number(m[2]); d.label = SHORT[d.month] + ' ' + m[2] + (m[3] ? '–' + m[3] : ''); }
  const y = l.url.match(/(20\d\d)/); if (y) d.year = Number(y[1]);
  const h = t.match(/(\d{1,2}):(\d{2}) (am|pm)/); if (h) { d.hour = Number(h[1]) % 12 + (h[3] === 'pm' ? 12 : 0); d.label += ', ' + h[1] + ':' + h[2] + ' ' + h[3].toUpperCase(); }
  const day = l.url.match(/cinder-fork\/2026-10-(\d\d)/); if (day) d.dayIndex = Number(day[1]) - 11;
  const q = t.match(/(first|second|third|fourth)-quarter/); if (q) d.q = ['first', 'second', 'third', 'fourth'].indexOf(q[1]) + 1;
  if (d.month === undefined) d.month = 0;
  return d;
}
// A one-line kicker from the title for a story whose motif carries no words: a figure ("$40 million",
// "4%", "108°F") or what happened ("APPROVED", "BEGINS", "DONE"), so two stories on one subject differ.
const VERBS = [[/backup generator/i, 'BACKUP POWER'], [/returning/i, 'RETURNING'], [/half finished/i, 'HALF DONE'], [/is finished|finished/i, 'DONE'], [/begins|starts/i, 'BEGINS'], [/approv|adopts/i, 'APPROVED'], [/reopens/i, 'REOPENED'], [/opens/i, 'OPEN'], [/closes/i, 'CLOSED'],
  [/wins/i, 'WINNER'], [/debate/i, 'DEBATE'], [/file for/i, 'CANDIDATES'], [/passes/i, 'PASSED'], [/bans/i, 'BANNED'], [/proposes?/i, 'PROPOSED'], [/extends/i, 'LONGER HOURS'], [/returns/i, 'RETURNS'], [/adds|add /i, 'ADDED'],
  [/warns/i, 'WARNING'], [/lost/i, 'LOST'], [/waives/i, 'FREE'], [/hires/i, 'HIRED'], [/moves/i, 'MOVED'], [/stays/i, 'IN PLACE'], [/keeps/i, 'KEPT'], [/tops|record/i, 'RECORD'], [/in operation|online/i, 'ONLINE'], [/announces/i, 'ANNOUNCED'], [/replaced/i, 'REPLACING'], [/permanent/i, 'PERMANENT'], [/fines/i, 'FINES'], [/worked/i, 'IT WORKED']];
function kicker(title) {
  const day = title.match(/\b(Jan|Feb|March|Mar|April|Apr|May|June|Jun|July|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\.? (\d{1,2})\b/);
  if (day) return SHORT[MONTHS[day[1]]] + ' ' + day[2];
  const n = title.match(/\$[\d,.]+(?: million)?|\d+%|\d+°F|\b\d{1,3}(?:,\d{3})+\b|(?<![-\w])\d+(?![-\w])/);
  if (n && !/^\d{4}$/.test(n[0])) return n[0].toUpperCase();
  const v = VERBS.find(([re]) => re.test(title));
  return v ? v[1] : null;
}
// Scenes without words may be mirrored, seeded by the address, so one subject never repeats exactly.
const MIRROR = new Set(['school', 'trackwork', 'flood', 'furnace', 'streetlights', 'bridge', 'hardening', 'crosswalk', 'marina', 'market', 'station', 'leaves', 'library', 'shelter', 'fair', 'elevator', 'ridge', 'bikelane', 'food', 'burnban', 'coffee', 'apartments', 'scam', 'paving', 'phonetree', 'return', 'agm', 'newspaper', 'holiday', 'tax']);
function shade(hex, amount) { const v = parseInt(hex.slice(1), 16), c = [v >> 16, (v >> 8) & 255, v & 255].map(x => Math.max(0, Math.min(255, Math.round(x + amount)))); return '#' + c.map(x => x.toString(16).padStart(2, '0')).join(''); }
function linkPicture(l) {
  const r = seeded(l.url), host = l.url.replace(/^https:\/\//, '').split('/')[0], [, kind, make] = MOTIFS.find(([re]) => re.test(l.title)), m = make(r, l, linkDetails(l));
  const tint = Math.round((r() - 0.5) * 24), words = m.draw.filter(x => x && x.includes('<text')), shapes = m.draw.filter(x => x && !x.includes('<text'));
  const mirrored = MIRROR.has(kind) && r() < 0.5, k = m.top ? null : kicker(l.title);
  // Every number a picture shows or describes must come from the record (title, description or address).
  const source = l.title + ' ' + l.description + ' ' + l.url, quarters = {1: 'first', 2: 'second', 3: 'third', 4: 'fourth'};
  for (const said of [...words.map(w => (w.match(/>([^<]*)<\/text>/) || [])[1] || ''), k || '', m.describe]) for (const num of said.match(/\d+/g) || []) {
    const quarter = /Q(\d)/.test(said) && said.match(/Q(\d)/)[1] === num && source.includes(quarters[num] + '-quarter');
    if (!source.includes(num) && !quarter) throw Error('The picture for ' + l.url + ' states "' + num + '", which its record does not');
  }
  return {kind, describe: m.describe, svg: svg(240, 240, m.describe, ['<defs>' + linear('bg', [[0, shade(m.bg[0], tint)], [1, shade(m.bg[1], tint)]]) + '</defs>', rect(0, 0, 240, 240, 'url(#bg)'),
    mirrored ? '<g transform="matrix(-1 0 0 1 240 0)">' + shapes.join('') + '</g>' : shapes.join('\n'), ...words, k ? chip(14, 16, Math.max(64, k.length * 10 + 20), k, '#1c2738', '#ffffff') : '', (OUTLETS[host] || (() => ''))(214, 214)])};
}
// The account row of the reader, whose own account no tool returns, and any account without a picture.
const defaultAvatar = svg(200, 200, 'No profile picture', [rect(0, 0, 200, 200, '#cfd9e6'), circle(100, 78, 34, '#8197bf'), pathEl('M30 200 C30 140 66 122 100 122 C134 122 170 140 170 200 Z', '#8197bf')]);
// A short, stable file name for a link: the site's first word and a hash of the address.
const linkFile = url => url.replace(/^https:\/\//, '').split(/[./]/)[0] + '-' + hash(url).toString(36) + '.svg';

// ---------- the page icon ----------
const icon = svg(64, 64, 'Wirewalk', [rect(0, 0, 64, 64, '#3269c9', {rx: 14}), stroke('M14 20 L23 46 L32 26 L41 46 L50 20', '#ffffff', 6)]);

// ---------- build ----------
const accounts = new Map(), images = new Map(), links = new Map();
for (const file of SOURCES) {
  const seed = read(file);
  for (const a of seed.accounts) if (!accounts.has(a.id)) accounts.set(a.id, a);
  for (const p of seed.posts) for (const m of p.media) if (!images.has(m.asset_id)) images.set(m.asset_id, m.alt_text);
  for (const p of seed.posts) for (const l of p.links) if (!links.has(l.url)) links.set(l.url, l);
}
const files = new Map(), index = {avatars: {}, banners: {}, media: {}, links: {}};
for (const a of [...accounts.values()].sort((x, y) => (x.id < y.id ? -1 : 1))) {
  const avatar = a.kind === 'organization' ? emblem(a) : portrait(a), b = banner(a);
  files.set('img/avatars/' + a.id + '.svg', avatar.svg);
  files.set('img/banners/' + a.id + '.svg', b.svg);
  index.avatars[a.id] = avatar.describe;
  index.banners[a.id] = b.describe;
}
const stored = assetFiles();
for (const id of [...images.keys()].sort()) {
  if (!stored.has(id)) throw Error('Post image ' + id + ' has no catalogued file in assets/');
  index.media[id] = stored.get(id);
}
const kinds = new Map();
for (const url of [...links.keys()].sort()) {
  const l = linkPicture(links.get(url)), name = linkFile(url);
  if (files.has('img/links/' + name)) throw Error('Two links share the file name ' + name);
  files.set('img/links/' + name, l.svg);
  index.links[url] = {file: name, describe: l.describe};
  kinds.set(l.kind, (kinds.get(l.kind) || 0) + 1);
}
files.set('img/default-avatar.svg', defaultAvatar);
files.set('favicon.svg', icon);
files.set('img/index.json', JSON.stringify(index, null, 2) + '\n');

// Every file under gui/public is this script's: stale ones are removed, so the folder is exactly the list.
function listed(dir, rel = '') {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => e.isDirectory() ? listed(path.join(dir, e.name), rel + e.name + '/') : [rel + e.name]);
}
const existing = listed(out), changed = [];
for (const [rel, text] of files) { const file = path.join(out, rel); if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) changed.push(rel); }
const stale = existing.filter(rel => !files.has(rel));
if (check) {
  if (changed.length || stale.length) { console.error('gui/public is out of date: ' + [...changed, ...stale].join(', ')); process.exit(1); }
  console.log('gui/public matches dev/build-pictures.cjs: ' + files.size + ' files');
} else {
  for (const rel of stale) fs.rmSync(path.join(out, rel));
  for (const [rel, text] of files) { fs.mkdirSync(path.dirname(path.join(out, rel)), {recursive: true}); fs.writeFileSync(path.join(out, rel), text); }
  const bytes = [...files.values()].reduce((s, t) => s + Buffer.byteLength(t), 0);
  console.log('wrote ' + files.size + ' files to gui/public (' + accounts.size + ' avatars, ' + accounts.size + ' banners, ' + links.size + ' link pictures in ' + kinds.size + ' motifs, the default avatar, the icon and the index; ' + bytes + ' bytes); ' + changed.length + ' changed, ' + stale.length + ' removed; post images: ' + Object.keys(index.media).length + ' catalogued files in assets/');
}
