'use strict';
// Drawing helpers for Kitewatch's pictures: a seeded random generator, number formatting that is the same on every
// machine, and SVG elements written with presentation attributes only (the Web Host's content policy refuses style
// attributes and <style> elements). Every picture is plain SVG text, so the generator is byte-identical on re-run.

function hash(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  return h;
}
// mulberry32: a small seeded generator; r() in [0, 1), r.int(n) in [0, n), r.pick(list), r.range(a, b).
function rng(seed) {
  let s = (typeof seed === 'number' ? seed : hash(seed)) >>> 0;
  const r = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = n => Math.floor(r() * n);
  r.pick = list => list[Math.floor(r() * list.length)];
  r.range = (a, b) => a + r() * (b - a);
  r.chance = p => r() < p;
  return r;
}
// Numbers with at most one decimal, without a trailing ".0".
const n = x => { const v = Math.round(x * 10) / 10; return Object.is(v, -0) ? '0' : String(v); };
const esc = t => String(t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
function attrs(a) {
  return Object.entries(a).filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => ' ' + k + '="' + (typeof v === 'number' ? n(v) : esc(v)) + '"').join('');
}
const rect = (x, y, w, h, fill, a = {}) => '<rect' + attrs({x, y, width: w, height: h, fill, ...a}) + '/>';
const circ = (cx, cy, r, fill, a = {}) => '<circle' + attrs({cx, cy, r, fill, ...a}) + '/>';
const ell = (cx, cy, rx, ry, fill, a = {}) => '<ellipse' + attrs({cx, cy, rx, ry, fill, ...a}) + '/>';
const path = (d, fill, a = {}) => '<path' + attrs({d, fill, ...a}) + '/>';
const line = (x1, y1, x2, y2, stroke, width = 2, a = {}) => '<line' + attrs({x1, y1, x2, y2, stroke, 'stroke-width': width, 'stroke-linecap': 'round', ...a}) + '/>';
const poly = (points, fill, a = {}) => '<polygon' + attrs({points: points.map(n).join(' '), fill, ...a}) + '/>';
const pline = (points, stroke, width = 2, a = {}) => '<polyline' + attrs({points: points.map(n).join(' '), fill: 'none', stroke, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...a}) + '/>';
const g = (transform, ...children) => '<g' + attrs({transform}) + '>' + children.join('') + '</g>';
const ga = (a, ...children) => '<g' + attrs(a) + '>' + children.join('') + '</g>';
// Text with a dark outline under the fill, as thumbnail titles are drawn.
const FONT = 'Impact, Haettenschweiler, \'Arial Narrow Bold\', \'Arial Black\', sans-serif';
const SANS = '\'Helvetica Neue\', Arial, sans-serif';
function text(x, y, t, size, fill, a = {}) {
  return '<text' + attrs({x, y, 'font-family': FONT, 'font-size': size, 'font-weight': 900, fill, 'text-anchor': 'middle', ...a}) + '>' + esc(t) + '</text>';
}
const outlined = (x, y, t, size, fill, outline = '#111', a = {}) =>
  text(x, y, t, size, fill, {stroke: outline, 'stroke-width': Math.max(2, size / 9), 'stroke-linejoin': 'round', 'paint-order': 'stroke', ...a});
// Rough width of a word in the thumbnail font, to fit it in a box.
const textWidth = (t, size) => [...String(t)].reduce((w, c) => w + (/[MW@%#]/.test(c) ? 0.78 : /[IJ1.,:;'!|]/.test(c) ? 0.28 : /[A-Z0-9$?&]/.test(c) ? 0.55 : 0.48), 0) * size;
const fitSize = (t, maxWidth, maxSize) => Math.max(10, Math.min(maxSize, maxWidth / Math.max(1, textWidth(t, 1))));

function linear(id, stops, x2 = 0, y2 = 1) {
  return '<linearGradient' + attrs({id, x1: 0, y1: 0, x2, y2}) + '>' + stops.map(([o, c]) => '<stop' + attrs({offset: o, 'stop-color': c}) + '/>').join('') + '</linearGradient>';
}
function radial(id, stops, cx = 0.5, cy = 0.5, r = 0.6) {
  return '<radialGradient' + attrs({id, cx, cy, r}) + '>' + stops.map(([o, c, op]) => '<stop' + attrs({offset: o, 'stop-color': c, 'stop-opacity': op}) + '/>').join('') + '</radialGradient>';
}
// A tile repeated over an area: pegboard holes, wall tiles, blocks.
const pattern = (id, w, h, content) => '<pattern' + attrs({id, width: w, height: h, patternUnits: 'userSpaceOnUse'}) + '>' + content + '</pattern>';
function svg(w, h, body, defs = '') {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">' + (defs ? '<defs>' + defs + '</defs>' : '') + body + '</svg>\n';
}

// Colours. hsl() strings keep the files short and readable.
const hsl = (h, s, l) => 'hsl(' + Math.round(((h % 360) + 360) % 360) + ' ' + Math.round(s) + '% ' + Math.round(l) + '%)';
const WOOD = ['#c8955c', '#b07a43', '#d9a86c', '#8a5a2b', '#e0b47c', '#9c6b3c', '#a8693a', '#caa073'];
const PLASTIC = ['#d6453d', '#f2b632', '#2f6fd1', '#3a9a5b', '#ef7d2d', '#7a4fc9', '#e0507f', '#1f9bb0'];
const SKIN = ['#f6d3b3', '#eab48f', '#d39a6a', '#b97a4a', '#8d5a36', '#5e3b24', '#f0c8a0', '#c58c5c'];
const HAIR = ['#2b1d14', '#5a3a22', '#8b5a2b', '#c99a5b', '#e8d08a', '#a33b20', '#6d6d6d', '#1d1d24', '#d9d4cc'];
const STEEL = '#9aa5ad', STEEL_DARK = '#59656d', STEEL_LIGHT = '#d3dade', INK = '#1d232a';

module.exports = {hash, rng, n, esc, attrs, pattern, rect, circ, ell, path, line, poly, pline, g, ga, text, outlined, textWidth, fitSize, linear, radial, svg,
  hsl, WOOD, PLASTIC, SKIN, HAIR, STEEL, STEEL_DARK, STEEL_LIGHT, INK, FONT, SANS};
