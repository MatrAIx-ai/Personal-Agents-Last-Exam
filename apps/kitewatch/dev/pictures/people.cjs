'use strict';
// Faces, drawn in a 100×100 box (head and shoulders): skin, hair style and colour, eyes, brows and mouth for an
// expression, and glasses, a beard, earrings, a cap or a beanie. A person's look comes from their name; a channel's
// presenter keeps one look on every thumbnail and changes only the expression.
const {rect, circ, ell, path, line, hsl, SKIN, HAIR, INK, PLASTIC} = require('./kit.cjs');

const STYLES = ['short', 'side', 'bun', 'long', 'curly', 'bald', 'ponytail', 'buzz', 'bob', 'afro', 'cap', 'beanie'];
function look(r) {
  const style = r.pick(STYLES);
  return {skin: r.pick(SKIN), hair: r.pick(HAIR), style, shirt: hsl(r.int(360), r.range(35, 70), r.range(35, 60)),
    glasses: r.chance(0.28), beard: !['bun', 'ponytail', 'bob', 'long'].includes(style) && r.chance(0.3), earrings: r.chance(0.2),
    hat: hsl(r.int(360), 60, 45), freckles: r.chance(0.15), eyeColor: r.pick(['#2c1d12', '#3a2a18', '#2f4f6f', '#3f5a2a'])};
}
const EXPRESSIONS = ['smile', 'grin', 'surprised', 'wow', 'smirk', 'think'];
function face(lk, expression = 'smile') {
  const k = lk, dark = 'rgba(0,0,0,0.18)';
  let back = '', front = '';
  if (k.style === 'long') back = path('M22 40 C22 14 78 14 78 40 L82 84 L18 84 Z', k.hair);
  if (k.style === 'bob') back = path('M20 44 C20 12 80 12 80 44 L80 70 L20 70 Z', k.hair);
  if (k.style === 'afro') back = circ(50, 36, 34, k.hair);
  if (k.style === 'ponytail') back = path('M70 30 C88 34 92 56 84 70 C80 56 76 44 68 40 Z', k.hair);
  if (k.style === 'bun') back = circ(50, 10, 10, k.hair);
  if (k.style === 'curly') back = [26, 38, 50, 62, 74].map((x, i) => circ(x, 22 + (i % 2) * 4, 11, k.hair)).join('') + circ(24, 38, 9, k.hair) + circ(76, 38, 9, k.hair);
  const shoulders = path('M8 100 C10 80 28 72 50 72 C72 72 90 80 92 100 Z', k.shirt) + path('M40 72 L50 84 L60 72 Z', k.skin);
  const head = rect(42, 58, 16, 16, k.skin) + ell(50, 42, 22, 26, k.skin) + ell(28, 44, 4, 6, k.skin) + ell(72, 44, 4, 6, k.skin);
  if (k.style === 'short' || k.style === 'side' || k.style === 'ponytail' || k.style === 'bun') front = path('M28 38 C26 16 40 12 52 13 C66 14 76 22 72 40 C66 30 54 26 40 28 C34 30 30 34 28 38 Z', k.hair);
  if (k.style === 'side') front += path('M30 30 C40 18 62 16 74 30 C60 24 46 26 30 36 Z', k.hair);
  if (k.style === 'long' || k.style === 'bob') front = path('M27 42 C26 18 40 14 50 14 C62 14 76 20 73 42 C68 30 60 24 50 26 C40 24 32 30 27 42 Z', k.hair);
  if (k.style === 'curly') front = [32, 42, 52, 62, 70].map((x, i) => circ(x, 22 + (i % 2) * 3, 8, k.hair)).join('');
  if (k.style === 'afro') front = path('M28 34 C30 18 70 18 72 34 C64 28 36 28 28 34 Z', k.hair);
  if (k.style === 'buzz') front = path('M28 36 C28 18 72 18 72 36 C64 26 36 26 28 36 Z', k.hair, {opacity: 0.85});
  if (k.style === 'cap') front = path('M27 34 C27 12 73 12 73 34 Z', k.hat) + path('M60 32 L90 34 C90 38 70 38 60 36 Z', k.hat) + circ(50, 14, 2.5, 'rgba(0,0,0,0.25)');
  if (k.style === 'beanie') front = path('M26 36 C26 8 74 8 74 36 Z', k.hat) + rect(25, 30, 50, 8, k.hat, {rx: 3}) + rect(25, 30, 50, 8, 'rgba(0,0,0,0.15)', {rx: 3}) + circ(50, 8, 5, k.hat);
  const surprised = expression === 'surprised' || expression === 'wow';
  const eyeY = 42, eyeR = surprised ? 4.2 : 3.2;
  let eyes = circ(41, eyeY, eyeR + 1.5, '#ffffff') + circ(59, eyeY, eyeR + 1.5, '#ffffff') + circ(41, eyeY + 0.5, eyeR, k.eyeColor) + circ(59, eyeY + 0.5, eyeR, k.eyeColor) +
    circ(42, eyeY - 0.5, 1, '#ffffff') + circ(60, eyeY - 0.5, 1, '#ffffff');
  if (expression === 'grin') eyes = path('M36 43 C38 39 44 39 46 43', 'none', {stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round'}) + path('M54 43 C56 39 62 39 64 43', 'none', {stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round'});
  const browY = surprised ? 31 : expression === 'think' ? 34 : 34.5;
  const brows = line(36, browY + (expression === 'think' ? 2 : 0), 46, browY - 1, k.hair === '#d9d4cc' ? '#9a948c' : k.hair, 2.4) + line(54, browY - 1, 64, browY + (expression === 'smirk' ? -2 : 0), k.hair === '#d9d4cc' ? '#9a948c' : k.hair, 2.4);
  const nose = path('M50 44 C48 50 47 53 50 54', 'none', {stroke: dark, 'stroke-width': 1.8, 'stroke-linecap': 'round'});
  const mouths = {
    smile: path('M42 58 C46 63 54 63 58 58', 'none', {stroke: '#7a2e2a', 'stroke-width': 2.4, 'stroke-linecap': 'round'}),
    grin: path('M40 56 C44 66 56 66 60 56 Z', '#7a2e2a') + path('M42 57 L58 57 L57 59 L43 59 Z', '#ffffff'),
    surprised: ell(50, 60, 4.5, 6, '#7a2e2a'),
    wow: ell(50, 60, 7, 8, '#7a2e2a') + ell(50, 63, 4, 3, '#d9707a'),
    smirk: path('M43 59 C48 61 54 60 58 55', 'none', {stroke: '#7a2e2a', 'stroke-width': 2.4, 'stroke-linecap': 'round'}),
    think: line(44, 60, 56, 58, '#7a2e2a', 2.4),
  };
  const beard = k.beard ? path('M30 46 C30 66 40 74 50 74 C60 74 70 66 70 46 C66 56 60 62 50 62 C40 62 34 56 30 46 Z', k.hair, {opacity: 0.9}) : '';
  const glasses = k.glasses ? circ(41, 42, 7, 'none', {stroke: INK, 'stroke-width': 2}) + circ(59, 42, 7, 'none', {stroke: INK, 'stroke-width': 2}) + line(48, 42, 52, 42, INK, 2) : '';
  const earrings = k.earrings ? circ(28, 52, 2.4, '#f2c234') + circ(72, 52, 2.4, '#f2c234') : '';
  const freckles = k.freckles ? [[36, 50], [39, 52], [61, 52], [64, 50]].map(([x, y]) => circ(x, y, 0.9, 'rgba(120,60,30,0.5)')).join('') : '';
  const blush = surprised || expression === 'grin' ? ell(36, 54, 4, 2.5, '#e88a8a', {opacity: 0.35}) + ell(64, 54, 4, 2.5, '#e88a8a', {opacity: 0.35}) : '';
  return back + shoulders + head + front + beard + eyes + brows + nose + (k.beard && expression === 'smile' ? '' : '') + mouths[expression] + glasses + earrings + freckles + blush;
}
// A user's picture that is not a face, as many people use: a pet, a landscape, a flower or a planet.
function otherAvatar(r) {
  const kind = r.pick(['dog', 'catface', 'landscape', 'flower', 'planet', 'mug', 'bike', 'leafy']);
  const bg = hsl(r.int(360), 55, r.range(55, 75));
  if (kind === 'dog') { const fur = r.pick(['#c98b4a', '#f5f1e6', '#3a2a22', '#e3b066']);
    return rect(0, 0, 100, 100, bg) + ell(28, 40, 12, 22, '#5a3a22') + ell(72, 40, 12, 22, '#5a3a22') + ell(50, 54, 28, 30, fur) + ell(50, 68, 14, 10, '#f5f1e6') + ell(50, 62, 6, 4, INK) +
      circ(40, 48, 3.5, INK) + circ(60, 48, 3.5, INK) + path('M50 66 L50 72 M44 74 C48 78 52 78 56 74', 'none', {stroke: INK, 'stroke-width': 2}); }
  if (kind === 'catface') { const fur = r.pick(['#8d96a0', '#e9a55a', '#2c2c2c', '#f5f1e6']);
    return rect(0, 0, 100, 100, bg) + path('M24 40 L28 14 L44 30 L56 30 L72 14 L76 40 C82 60 74 86 50 86 C26 86 18 60 24 40 Z', fur) + ell(40, 52, 4, 6, '#9fd96a') + ell(60, 52, 4, 6, '#9fd96a') +
      ell(40, 52, 1.5, 5, INK) + ell(60, 52, 1.5, 5, INK) + path('M46 64 L54 64 L50 68 Z', '#e07a8a'); }
  if (kind === 'landscape') return rect(0, 0, 100, 100, hsl(r.pick([200, 30, 260]), 60, 70)) + circ(70, 30, 10, '#fff3c4') + path('M0 70 L30 36 L50 58 L66 44 L100 74 L100 100 L0 100 Z', hsl(r.pick([120, 200, 30]), 30, 40)) + rect(0, 80, 100, 20, hsl(200, 50, 45));
  if (kind === 'flower') return rect(0, 0, 100, 100, bg) + [0, 1, 2, 3, 4, 5].map(i => ell(50 + Math.cos(i * 1.047) * 18, 50 + Math.sin(i * 1.047) * 18, 13, 9, hsl(r.int(360), 80, 70), {transform: 'rotate(' + i * 60 + ' ' + (50 + Math.cos(i * 1.047) * 18) + ' ' + (50 + Math.sin(i * 1.047) * 18) + ')'})).join('') + circ(50, 50, 10, '#f2c234');
  if (kind === 'planet') return rect(0, 0, 100, 100, '#1a1f3a') + circ(50, 50, 22, hsl(r.int(360), 60, 55)) + ell(50, 52, 38, 8, 'none', {stroke: '#f0d9a0', 'stroke-width': 3, transform: 'rotate(-18 50 52)'}) + circ(20, 20, 1.5, '#ffffff') + circ(80, 76, 1.2, '#ffffff');
  if (kind === 'mug') return rect(0, 0, 100, 100, bg) + rect(28, 36, 36, 40, r.pick(PLASTIC), {rx: 4}) + path('M64 44 C78 44 78 64 64 64', 'none', {stroke: '#ffffff', 'stroke-width': 5}) + path('M38 30 C34 22 42 18 38 10 M52 30 C48 22 56 18 52 10', 'none', {stroke: '#ffffff', 'stroke-width': 3, opacity: 0.8});
  if (kind === 'bike') return rect(0, 0, 100, 100, bg) + circ(28, 62, 16, 'none', {stroke: INK, 'stroke-width': 4}) + circ(72, 62, 16, 'none', {stroke: INK, 'stroke-width': 4}) + path('M28 62 L44 36 L64 36 L72 62 M44 36 L52 62 L64 36', 'none', {stroke: r.pick(PLASTIC), 'stroke-width': 4, 'stroke-linejoin': 'round'});
  return rect(0, 0, 100, 100, bg) + path('M50 88 C24 70 20 40 50 14 C80 40 76 70 50 88 Z', hsl(r.pick([110, 140, 30]), 50, 40)) + line(50, 88, 50, 22, 'rgba(0,0,0,0.25)', 2);
}
module.exports = {look, face, otherAvatar, EXPRESSIONS};
