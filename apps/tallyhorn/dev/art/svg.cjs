'use strict';
// Small helpers for the hand-authored SVG artwork: fixed-precision numbers, a seeded random source and colour mixing.
// Nothing reads the clock or Math.random, so the same records always give the same bytes.

// A number with at most one decimal, without a trailing ".0".
const n = x => String(Math.round(x * 10) / 10);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function hash(text) { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; }
// mulberry32: a seeded random source, one per record.
function rng(seed) {
  let a = hash(seed);
  const next = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return {next, int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), pick: list => list[Math.floor(next() * list.length)],
    weighted: pairs => { const total = pairs.reduce((s, [, w]) => s + w, 0); let x = next() * total; for (const [v, w] of pairs) { if ((x -= w) < 0) return v; } return pairs[pairs.length - 1][0]; }};
}
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const toHex = rgb => '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
// t of the way from colour a to colour b.
const mix = (a, b, t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));
const shade = (c, t) => (t < 0 ? mix(c, '#000000', -t) : mix(c, '#ffffff', t));
const svg = (w, h, title, body) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img">'
  + '<title>' + esc(title) + '</title>' + body + '</svg>\n';
module.exports = {n, esc, hash, rng, mix, shade, svg};
