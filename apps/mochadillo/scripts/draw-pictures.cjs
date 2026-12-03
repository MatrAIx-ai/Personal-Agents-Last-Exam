'use strict';
// Draws every picture the Mochadillo pages show, and their index gui/public/media/manifest.json: one picture per menu
// item, menu category, gift-card design, reward tier, size and offer kind, a map of the stores' own town, and the line
// icons the pages show as masks (tabs, quick actions, notes and activity rows). Each file
// is self-contained SVG drawn here from shapes (no scripts, text, fonts, styles or external references), CC0-1.0.
// Deterministic: two runs write identical bytes. Node built-ins only.
//   node scripts/draw-pictures.cjs          write gui/public/media (files it no longer draws are removed)
//   node scripts/draw-pictures.cjs --check  exit 1 unless the files on disk equal what it would write and every record
//                                           of data/default-seed.json and fixtures/minimal.json has its picture
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const PKG = path.resolve(__dirname, '..'), OUT = path.join(PKG, 'gui/public/media');
const SOURCE = 'drawn for Mochadillo by scripts/draw-pictures.cjs', LICENSE = 'CC0-1.0';
const SEEDS = ['data/default-seed.json', 'fixtures/minimal.json'];

// ---- SVG writing ----
const f = v => { const n = Math.round(v * 10) / 10; return String(n === 0 ? 0 : n); };
const f2 = v => { const n = Math.round(v * 100) / 100; return String(n === 0 ? 0 : n); };
const p = (s, ...v) => s.reduce((a, x, i) => a + x + (i < v.length ? (typeof v[i] === 'number' ? f(v[i]) : v[i]) : ''), '');
const attrs = o => Object.keys(o).map(k => o[k] === undefined || o[k] === null ? '' : ' ' + k + '="' + (typeof o[k] === 'number' ? f2(o[k]) : o[k]) + '"').join('');
const el = (tag, o, inner) => '<' + tag + attrs(o) + (inner === undefined ? '/>' : '>' + inner + '</' + tag + '>');
const P = (d, fill, o) => el('path', {d, fill, ...o});
const E = (cx, cy, rx, ry, fill, o) => el('ellipse', {cx, cy, rx, ry, fill, ...o});
const C = (cx, cy, r, fill, o) => el('circle', {cx, cy, r, fill, ...o});
const R = (x, y, w, h, rx, fill, o) => el('rect', {x, y, width: w, height: h, rx: rx || undefined, fill, ...o});
const use = (id, o) => el('use', {href: '#' + id, ...o});
const G = (inner, o) => inner ? el('g', o || {}, inner) : '';
const L = (d, color, w, o) => P(d, 'none', {stroke: color, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...o});
const dots = (pts, col, w, o) => pts.length ? P(pts.map(([x, y]) => p`M${x} ${y}h.1`).join(''), 'none', {stroke: col, 'stroke-width': w, 'stroke-linecap': 'round', ...o}) : '';
const dashes = (segs, col, w, o) => segs.length ? P(segs.map(([x, y, dx, dy]) => p`M${x} ${y}l${dx} ${dy}`).join(''), 'none', {stroke: col, 'stroke-width': w, 'stroke-linecap': 'round', ...o}) : '';
const rot = (a, x, y) => ({transform: 'rotate(' + f(a) + ' ' + f(x) + ' ' + f(y) + ')'});
const place = (x, y, s) => ({transform: 'translate(' + f2(x) + ' ' + f2(y) + ') scale(' + f2(s) + ')'});
const stops = list => list.map(([o, c, a]) => el('stop', {offset: o, 'stop-color': c, 'stop-opacity': a === undefined || a === 1 ? undefined : a})).join('');

class Doc {
  constructor() { this.defs = []; this.ids = new Map(); }
  ref(key, make) {
    if (!this.ids.has(key)) { const id = 'd' + this.ids.size.toString(36); this.ids.set(key, id); this.defs.push(make(id)); }
    return 'url(#' + this.ids.get(key) + ')';
  }
  lin(list, x1 = 0, y1 = 0, x2 = 1, y2 = 0) {
    return this.ref('l' + JSON.stringify([list, x1, y1, x2, y2]), id => el('linearGradient', {id, x1: x1 || undefined, y1: y1 || undefined, x2: x2 === 1 ? undefined : x2, y2: y2 || undefined}, stops(list)));
  }
  down(list) { return this.lin(list, 0, 0, 0, 1); }
  rad(list, cx = .5, cy = .5, r = .5) {
    return this.ref('r' + JSON.stringify([list, cx, cy, r]), id => el('radialGradient', {id, cx: cx === .5 ? undefined : cx, cy: cy === .5 ? undefined : cy, r: r === .5 ? undefined : r}, stops(list)));
  }
  clip(d) { return this.ref('c' + d, id => el('clipPath', {id}, P(d))); }
  shape(d) { return this.ref('s' + d, id => el('path', {id, d})).slice(5, -1); }
  clipUse(ids) { return this.ref('u' + ids.join(), id => el('clipPath', {id}, ids.map(i => use(i)).join(''))); }
  svg(w, h, body) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">' +
      (this.defs.length ? '<defs>' + this.defs.join('') + '</defs>' : '') + body + '</svg>\n';
  }
}

const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const lite = (c, t) => mix(c, '#ffffff', t), dark = (c, t) => mix(c, '#000000', t);
function rng(key) {
  let h = 2166136261; for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ---- Brand and shared pieces (light from the upper left) ----
const BG = '#4c2e1e', SPOT = '#7a4f35', MOCHA = '#6b4226', CREAM = '#f5ebde', FOAM = '#fbf4ea', GOLD = '#e0a73c';
const backdrop = d => R(0, 0, 240, 240, 0, BG) + C(120, 116, 120, d.rad([[0, SPOT], [.6, mix(SPOT, BG, .5)], [1, BG]]));
const shadow = (d, cx, cy, rx, ry, a = .5) => E(cx, cy, rx, ry, d.rad([[0, '#140904', a], [1, '#140904', 0]]));
const cyl = (d, a = 1) => d.lin([[0, '#fff', .24 * a], [.32, '#fff', 0], [.62, '#000', 0], [1, '#000', .3 * a]]);
const glaze = (d, c) => d.lin([[0, lite(c, .22)], [.38, c], [1, dark(c, .32)]]);
const cupPath = (cx, t, wt, b, wb, rr) => p`M${cx - wt} ${t}L${cx - wb} ${b - rr}Q${cx - wb} ${b} ${cx - wb + rr} ${b}H${cx + wb - rr}Q${cx + wb} ${b} ${cx + wb} ${b - rr}L${cx + wt} ${t}Z`;
const wave = (xa, xb, y, a) => { let s = ''; const st = (xb - xa) / 4; for (let i = 0; i < 4; i++) s += p`Q${xa + st * (i + .5)} ${y + (i % 2 ? a : -a)} ${xa + st * (i + 1)} ${y}`; return s; };
const steam = (x, y, n = 2, h = 40) => {
  let o = '';
  for (let i = 0; i < n; i++) { const sx = x + (i - (n - 1) / 2) * 15; o += L(p`M${sx} ${y}c-7 ${-h * .2} 7 ${-h * .32} 0 ${-h * .52}s-7 ${-h * .3} 0 ${-h * .48}`, '#fff', 3.6, {'stroke-opacity': .3}); }
  return o;
};
const gloss = (x, y, w, h, a) => R(x, y, w, h, w / 2, '#fff', {opacity: a});
const markGlyph = (x, y, s, fg) => P(p`M${x - s * .34} ${y - s * .2}h${s * .5}v${s * .26}a${s * .25} ${s * .25} 0 0 1 ${-s * .5} 0z`, fg) +
  L(p`M${x + s * .16} ${y - s * .12}h${s * .07}a${s * .12} ${s * .12} 0 0 1 0 ${s * .24}h${-s * .07}`, fg, s * .075);
const mark = (x, y, s, bg, fg) => R(x - s / 2, y - s / 2, s, s, s * .22, bg) + markGlyph(x, y, s, fg);

// Liquid in a clear vessel: layers listed from the top, each shaded top to bottom; the last fills to the bottom.
function liquid(d, clipD, x0, x1, top, bottom, layers, extra) {
  let y = top, o = '';
  const regions = layers.map((l, i) => { const y1 = i === layers.length - 1 ? bottom + 4 : y + l.h, r = [y, y1, l]; y = y1; return r; });
  for (let i = regions.length - 1; i >= 0; i--) {
    const [ya, yb, l] = regions[i], fill = l.flat ? l.c : d.down([[0, lite(l.c, l.lift === undefined ? .08 : l.lift)], [1, dark(l.c, l.deep === undefined ? .2 : l.deep)]]);
    o += i === regions.length - 1 ? R(x0 - 3, ya - 3, x1 - x0 + 6, bottom - ya + 8, 0, fill)
      : P(p`M${x0 - 3} ${ya - 3}H${x1 + 3}V${yb}` + wave(x1 + 3, x0 - 3, yb, l.wave === undefined ? 2.4 : l.wave) + 'Z', fill);
  }
  o += (extra || '') + R(x0 - 3, top - 3, x1 - x0 + 6, bottom - top + 8, 0, cyl(d, .85));
  return G(o, {'clip-path': d.clip(clipD)});
}

// Latte art, ice, straws and whipped cream.
function heart(cx, cy, s, k, fill) {
  const q = (x, y) => f(cx + x * s) + ' ' + f(cy + y * s * k);
  return P('M' + q(0, .66) + 'C' + q(-.82, .08) + ' ' + q(-.96, -.62) + ' ' + q(-.44, -.72) + 'C' + q(-.16, -.76) + ' ' + q(0, -.52) + ' ' + q(0, -.38) +
    'C' + q(0, -.52) + ' ' + q(.16, -.76) + ' ' + q(.44, -.72) + 'C' + q(.96, -.62) + ' ' + q(.82, .08) + ' ' + q(0, .66) + 'Z', fill);
}
function latteArt(kind, cx, cy, s, k, fill, base) {
  if (kind === 'heart') return heart(cx, cy, s, k, fill);
  if (kind === 'tulip') return heart(cx, cy + s * k * .5, s * .62, k, fill) + heart(cx, cy - s * k * .1, s * .5, k, fill) + heart(cx, cy - s * k * .62, s * .36, k, fill);
  let o = '';
  for (let i = 0; i < 5; i++) {
    const w = s * (1 - i * .16), y = cy + s * k * (.62 - i * .3);
    o += P(p`M${cx - w} ${y}Q${cx} ${y + s * k * .62} ${cx + w} ${y}Q${cx} ${y + s * k * .26} ${cx - w} ${y}Z`, fill);
  }
  return o + heart(cx, cy - s * k * .86, s * .3, k, fill) + L(p`M${cx} ${cy - s * k * .7}L${cx} ${cy + s * k * .95}`, base, 1.4);
}
const cube = (x, y, s, a) => G(R(x - s / 2, y - s / 2, s, s, s * .2, '#fff', {'fill-opacity': .2, stroke: '#fff', 'stroke-opacity': .55, 'stroke-width': 1.3}) +
  R(x - s * .34, y - s * .34, s * .3, s * .13, s * .06, '#fff', {opacity: .6}), rot(a, x, y));
function straw(x0, y0, x1, y1, w, col, stripe) {
  let o = L(p`M${x0} ${y0}L${x1} ${y1}`, col, w, {'stroke-linecap': 'butt'});
  if (stripe) o += L(p`M${x0} ${y0}L${x1} ${y1}`, stripe, w, {'stroke-linecap': 'butt', 'stroke-dasharray': '6 6'});
  return o + L(p`M${x0 - w * .22} ${y0}L${x1 - w * .22} ${y1}`, '#fff', w * .2, {'stroke-opacity': .4, 'stroke-linecap': 'butt'});
}
function whip(d, cx, y0, w, h) {
  const tier = (x0, x1, yb, yt, n, bh) => {
    const bw = (x1 - x0) / n; let s = p`M${x0} ${yb}Q${x0 - 4} ${(yb + yt) / 2} ${x0} ${yt}`;
    for (let i = 0; i < n; i++) s += p`c${bw * .04} ${-bh} ${bw * .96} ${-bh} ${bw} 0`;
    return s + p`Q${x1 + 4} ${(yb + yt) / 2} ${x1} ${yb}Q${(x0 + x1) / 2} ${yb + 7} ${x0} ${yb}Z`;
  };
  const t = [tier(cx - w / 2, cx + w / 2, y0 + 3, y0 - h * .3, 4, h * .17), tier(cx - w * .36, cx + w * .36, y0 - h * .2, y0 - h * .57, 3, h * .16),
    tier(cx - w * .2, cx + w * .2, y0 - h * .48, y0 - h * .8, 2, h * .14), p`M${cx - 10} ${y0 - h * .76}Q${cx - 5} ${y0 - h * 1.04} ${cx + 7} ${y0 - h}Q${cx + 2} ${y0 - h * .9} ${cx + 9} ${y0 - h * .76}Z`];
  const fill = d.rad([[0, '#ffffff'], [.62, '#f8f0e5'], [1, '#e2d0ba']], .36, .3, .78);
  const ids = t.map(x => d.shape(x));
  let o = '';
  ids.forEach((id, i) => { if (i) o += use(id, {fill: '#cdb79c', opacity: .55, transform: 'translate(1.5 3)'}); o += use(id, {fill}); });
  return {svg: o, clip: ids};
}
function whipTop(d, s, cx, y0, w, h, r) {
  const wp = whip(d, cx, y0, w, h);
  let o = wp.svg, top = '';
  if (s.drizzle) {
    const [col, style] = s.drizzle;
    if (style === 'lattice') for (let i = -4; i <= 4; i++) top += L(p`M${cx + i * 13 - 22} ${y0 + 4}L${cx + i * 13 + 22} ${y0 - h}`, col, 2.4) + L(p`M${cx + i * 13 + 22} ${y0 + 4}L${cx + i * 13 - 22} ${y0 - h}`, col, 2.4);
    else for (let k = 0; k < 3; k++) {
      const y = y0 - h * (.12 + k * .26), ww = w * (.44 - k * .11); let z = p`M${cx - ww} ${y}`;
      for (let i = 1; i <= 6; i++) z += p`L${cx - ww + i * ww / 3} ${y + (i % 2 ? -5 : 5)}`;
      top += L(z, col, 2.6);
    }
  }
  for (const [col, n, kind] of s.bits || []) {
    const pts = [];
    for (let i = 0; i < n; i++) { const a = r() * Math.PI, rr = Math.sqrt(r()); pts.push([cx + Math.cos(a * 2) * rr * w * .4, 0, r()]); pts[i][1] = y0 - h * .15 - r() * h * .62 + Math.abs(pts[i][0] - cx) * .3; }
    if (kind === 'chip') top += P(pts.map(([x, y]) => p`M${x} ${y}l2.6 -3.6l2.6 3.6z`).join(''), col);
    else if (kind === 'sprinkle') top += dashes(pts.map(([x, y, t]) => [x, y, Math.cos(t * 6.28) * 4, Math.sin(t * 6.28) * 4]), col, 2.2);
    else if (kind === 'curl') top += L(pts.map(([x, y]) => p`M${x - 4} ${y}q4 -5 8 0`).join(''), col, 2.4);
    else top += dots(pts, col, 2.4, {'stroke-opacity': .85});
  }
  return o + G(top, {'clip-path': d.clipUse(wp.clip)});
}

// ---- Garnishes: [name, x, y, size, angle] ----
const GARNISH = {
  cinnamon: (d, x, y, n, a) => G(R(x - n / 2, y - 5, n, 10, 4, '#874621') + R(x - n / 2 + 2, y - 4.5, n - 4, 3.4, 1.7, '#b06833') +
    L(p`M${x - n / 2 + 5} ${y + 2.2}H${x + n / 2 - 6}`, '#5a2a10', 1.1, {'stroke-opacity': .6}) + E(x + n / 2 - 1.5, y, 3.4, 5, '#5f2d13') +
    P(p`M${x + n / 2 - 1.5} ${y - 2.8}a2.2 2.8 0 1 1 -1.6 4`, 'none', {stroke: '#c07a45', 'stroke-width': 1.1}), rot(a, x, y)),
  anise: (d, x, y, n) => { let o = ''; for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4, px = x + Math.cos(t) * n * .55, py = y + Math.sin(t) * n * .4; o += E(px, py, n * .42, n * .2, '#7a3a17', rot(i * 45 * .72, px, py)) + C(x + Math.cos(t) * n * .62, y + Math.sin(t) * n * .45, n * .09, '#d29a5c'); } return o + C(x, y, n * .16, '#4e2410'); },
  pod: (d, x, y, n, a) => G(E(x, y, n, n * .5, '#a2a45b') + L(p`M${x - n * .7} ${y}Q${x} ${y - n * .25} ${x + n * .7} ${y}`, '#6f7a37', 1) + E(x - n * .3, y - n * .18, n * .3, n * .1, '#fff', {opacity: .3}), rot(a, x, y)),
  apple: (d, x, y, n, a) => G(P(p`M${x - n} ${y}A${n} ${n} 0 0 1 ${x + n} ${y}Z`, '#b83228') + P(p`M${x - n * .86} ${y}A${n * .86} ${n * .86} 0 0 1 ${x + n * .86} ${y}Z`, '#f6e6bd') +
    E(x - n * .2, y - n * .3, n * .1, n * .16, '#4b2a14', rot(-20, x - n * .2, y - n * .3)) + E(x + n * .2, y - n * .3, n * .1, n * .16, '#4b2a14', rot(20, x + n * .2, y - n * .3)), rot(a, x, y)),
  lemon: (d, x, y, n) => { let o = C(x, y, n, '#efbf2a') + C(x, y, n * .84, '#fbeea2'); for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; o += L(p`M${x} ${y}L${x + Math.cos(t) * n * .8} ${y + Math.sin(t) * n * .8}`, '#f0d35d', 1.4); } return o + C(x, y, n * .14, '#fff6cf'); },
  mint: (d, x, y, n, a) => G(P(p`M${x} ${y}Q${x + n * .5} ${y - n * .48} ${x + n} ${y}Q${x + n * .5} ${y + n * .48} ${x} ${y}Z`, '#4f9a47') + L(p`M${x + n * .08} ${y}L${x + n * .85} ${y}`, '#2f6b2c', 1.1), rot(a, x, y)),
  leaf: (d, x, y, n, a) => G(P(p`M${x} ${y}Q${x + n * .45} ${y - n * .34} ${x + n} ${y}Q${x + n * .45} ${y + n * .34} ${x} ${y}Z`, '#6aa84f') + L(p`M${x + n * .06} ${y}L${x + n * .9} ${y}`, '#3d7a2a', 1), rot(a, x, y)),
  lavender: (d, x, y, n, a) => { let o = L(p`M${x} ${y}L${x + n} ${y}`, '#6f8f45', 2); for (let i = 0; i < 8; i++) o += E(x + n * .42 + i * n * .075, y + (i % 2 ? -2.6 : 2.6), 3.3, 2.3, i % 3 ? '#8f6bbf' : '#a487cf'); return G(o, rot(a, x, y)); },
  almond: (d, x, y, n, a) => G(P(p`M${x - n} ${y}Q${x - n * .2} ${y - n * .62} ${x + n} ${y}Q${x - n * .2} ${y + n * .62} ${x - n} ${y}Z`, '#f1dcbf', {stroke: '#b27b4b', 'stroke-width': 1.2}), rot(a, x, y)),
  pecan: (d, x, y, n, a) => G(E(x, y - n * .2, n, n * .34, '#7b3c19') + E(x, y + n * .22, n, n * .34, '#6a3214') + L(p`M${x - n * .8} ${y - n * .2}Q${x} ${y - n * .4} ${x + n * .8} ${y - n * .2}M${x - n * .8} ${y + n * .22}Q${x} ${y + n * .02} ${x + n * .8} ${y + n * .22}`, '#3f1d0a', 1) +
    E(x - n * .4, y - n * .34, n * .3, n * .08, '#fff', {opacity: .25}), rot(a, x, y)),
  maple: (d, x, y, n, a) => {
    const pts = [[0, -1], [.16, -.62], [.5, -.78], [.4, -.3], [.92, -.36], [.66, 0], [.8, .26], [.26, .2], [.1, .62], [0, .5]];
    const all = pts.concat(pts.slice(0, -1).reverse().map(([u, v]) => [-u, v]));
    return G(P('M' + all.map(([u, v]) => f(x + u * n) + ' ' + f(y + v * n)).join('L') + 'Z', '#cc5a1f') + L(p`M${x} ${y + n * .55}L${x} ${y + n * 1.05}M${x} ${y + n * .3}L${x} ${y - n * .7}M${x} ${y + n * .2}L${x + n * .6} ${y - n * .2}M${x} ${y + n * .2}L${x - n * .6} ${y - n * .2}`, '#8f3a12', 1.2), rot(a, x, y));
  },
  gingerbread: (d, x, y, n, a) => {
    const c = '#a2602b', ic = '#fff8ec';
    let o = C(x, y - n * .72, n * .34, c) + L(p`M${x - n * .28} ${y - n * .22}L${x - n * .74} ${y - n * .02}M${x + n * .28} ${y - n * .22}L${x + n * .74} ${y - n * .02}`, c, n * .3) +
      L(p`M${x - n * .14} ${y + n * .26}L${x - n * .36} ${y + n * .82}M${x + n * .14} ${y + n * .26}L${x + n * .36} ${y + n * .82}`, c, n * .32) + R(x - n * .3, y - n * .45, n * .6, n * .8, n * .26, c);
    o += C(x - n * .12, y - n * .78, n * .05, ic) + C(x + n * .12, y - n * .78, n * .05, ic) + L(p`M${x - n * .12} ${y - n * .62}q${n * .12} ${n * .1} ${n * .24} 0`, ic, n * .045);
    o += C(x, y - n * .2, n * .06, '#d23b2f') + C(x, y + n * .02, n * .06, '#3f8f4a');
    o += L(p`M${x - n * .68} ${y - n * .1}l${n * .08} ${n * .08}l${n * .08} ${-n * .08}M${x + n * .52} ${y - n * .1}l${n * .08} ${n * .08}l${n * .08} ${-n * .08}M${x - n * .4} ${y + n * .7}h${n * .14}M${x + n * .26} ${y + n * .7}h${n * .14}`, ic, n * .05);
    return G(o, rot(a, x, y));
  },
  raspberry: (d, x, y, n) => { let o = ''; for (const [u, v] of [[0, 0], [-.5, -.3], [.5, -.3], [-.5, .35], [.5, .35], [0, -.6], [0, .6]]) o += C(x + u * n, y + v * n, n * .42, '#c2234a') + C(x + u * n - n * .12, y + v * n - n * .12, n * .1, '#fff', {opacity: .45}); return o; },
  blueberry: (d, x, y, n) => C(x, y, n, '#3d4a8c') + C(x - n * .35, y - n * .35, n * .25, '#fff', {opacity: .28}) + C(x + n * .2, y - n * .1, n * .22, '#1f2650'),
  blackberry: (d, x, y, n) => { let o = ''; for (const [u, v] of [[0, 0], [-.5, -.3], [.5, -.3], [-.5, .35], [.5, .35], [0, -.62], [0, .62]]) o += C(x + u * n, y + v * n, n * .42, '#3a1a3e') + C(x + u * n - n * .12, y + v * n - n * .12, n * .1, '#fff', {opacity: .4}); return o; },
  strawberry: (d, x, y, n, a) => { let o = P(p`M${x} ${y + n}C${x - n * 1.1} ${y + n * .2} ${x - n * .9} ${y - n * .7} ${x} ${y - n * .55}C${x + n * .9} ${y - n * .7} ${x + n * 1.1} ${y + n * .2} ${x} ${y + n}Z`, '#d7263d');
    for (const [u, v] of [[-.4, -.2], [.3, -.25], [0, .1], [-.3, .4], [.35, .3], [0, .65]]) o += E(x + u * n, y + v * n, n * .05, n * .08, '#ffd65a');
    for (let i = 0; i < 5; i++) { const t = -Math.PI / 2 + (i - 2) * .5; o += P(p`M${x} ${y - n * .55}L${x + Math.cos(t) * n * .55} ${y - n * .55 + Math.sin(t) * n * .35 - n * .05}L${x + Math.cos(t) * n * .2} ${y - n * .5}Z`, '#3f8f3a'); }
    return G(o, rot(a || 0, x, y)); },
  hibiscus: (d, x, y, n) => { let o = ''; for (let i = 0; i < 5; i++) { const t = i * Math.PI * .4 - Math.PI / 2, px = x + Math.cos(t) * n * .5, py = y + Math.sin(t) * n * .5; o += E(px, py, n * .55, n * .36, '#d6386e', rot(i * 72 - 90, px, py)); } return o + C(x, y, n * .3, '#8c1a44') + L(p`M${x} ${y}l${n * .3} ${-n * .5}`, '#f5d36b', 1.6) + C(x + n * .3, y - n * .5, n * .08, '#f5d36b'); },
  watermelon: (d, x, y, n, a) => { let o = P(p`M${x - n} ${y}A${n} ${n} 0 0 0 ${x + n} ${y}Z`, '#3d8a39') + P(p`M${x - n * .9} ${y}A${n * .9} ${n * .9} 0 0 0 ${x + n * .9} ${y}Z`, '#e8f1d2') + P(p`M${x - n * .8} ${y}A${n * .8} ${n * .8} 0 0 0 ${x + n * .8} ${y}Z`, '#ee5a5f');
    for (const [u, v] of [[-.4, .25], [0, .42], [.4, .25]]) o += E(x + u * n, y + v * n, n * .05, n * .09, '#2b1a14'); return G(o, rot(a, x, y)); },
  mangoslice: (d, x, y, n, a) => G(P(p`M${x - n} ${y}A${n} ${n} 0 0 1 ${x + n} ${y}Z`, '#e8961c') + P(p`M${x - n * .86} ${y}A${n * .86} ${n * .86} 0 0 1 ${x + n * .86} ${y}Z`, '#ffc44d'), rot(a, x, y)),
  mango: (d, x, y, n, a) => G(R(x - n / 2, y - n / 2, n, n, n * .25, '#f49b1d') + R(x - n / 2, y - n / 2, n, n * .4, n * .2, '#fbc55a'), rot(a, x, y)),
  coconut: (d, x, y, n) => { let o = E(x, y + n * .1, n, n * .62, '#6b3f22') + E(x, y, n * .92, n * .5, '#fbf6ee') + E(x, y + n * .04, n * .72, n * .36, '#efe6d6');
    for (let i = 0; i < 9; i++) o += L(p`M${x - n * .9 + i * n * .22} ${y + n * .45}l${n * .05} ${n * .12}`, '#3d2212', 1); return o; },
  chamomile: (d, x, y, n) => { const pe = []; for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6; pe.push([x + Math.cos(t) * n * .3, y + Math.sin(t) * n * .18, Math.cos(t) * n * .45, Math.sin(t) * n * .27]); } return dashes(pe, '#fffdf4', n * .26) + E(x, y, n * .3, n * .2, '#f2b705') + C(x - n * .06, y - n * .06, n * .08, '#ffe27a'); },
  bean: (d, x, y, n, a) => G(E(x, y, n, n * .68, '#5a3018') + L(p`M${x - n * .7} ${y}C${x - n * .3} ${y - n * .3} ${x + n * .3} ${y + n * .3} ${x + n * .7} ${y}`, '#2b1408', n * .16) + E(x - n * .35, y - n * .3, n * .3, n * .12, '#fff', {opacity: .22}), rot(a, x, y)),
  whisk: (d, x, y, n) => { let o = ''; for (let i = -6; i <= 6; i++) o += L(p`M${x + i * n * .04} ${y - n * .2}Q${x + i * n * .11} ${y + n * .5} ${x + i * n * .07} ${y + n * .9}`, '#e8d3a6', 1.3); return R(x - n * .09, y - n * 1.1, n * .18, n * .95, n * .08, '#c9a56f') + o + E(x, y - n * .2, n * .3, n * .06, '#b88f55'); },
  dipper: (d, x, y, n, a) => { let o = L(p`M${x} ${y}L${x + n * 1.3} ${y}`, '#b9854f', n * .14) + E(x - n * .1, y, n * .32, n * .26, '#c9935a'); for (let i = 0; i < 3; i++) o += L(p`M${x - n * .32 + i * n * .2} ${y - n * .24}v${n * .48}`, '#9c6a37', 1.2); return G(o + P(p`M${x - n * .05} ${y + n * .24}q${n * .05} ${n * .2} 0 ${n * .32}q${-n * .05} ${-n * .12} 0 ${-n * .32}z`, '#e8a317'), rot(a, x, y)); },
  spoon: (d, x, y, n, a) => G(L(p`M${x} ${y}L${x + n} ${y}`, '#d8d2c9', n * .07) + E(x + n * 1.12, y, n * .18, n * .1, '#e9e5de') + L(p`M${x + n * .04} ${y - n * .02}L${x + n * .7} ${y - n * .02}`, '#fff', n * .02, {'stroke-opacity': .7}), rot(a, x, y)),
  orangeslice: (d, x, y, n, a) => { let o = P(p`M${x - n} ${y}A${n} ${n} 0 0 1 ${x + n} ${y}Z`, '#ef8a1f') + P(p`M${x - n * .86} ${y}A${n * .86} ${n * .86} 0 0 1 ${x + n * .86} ${y}Z`, '#ffc069'); for (let i = 1; i < 6; i++) { const t = Math.PI + i * Math.PI / 6; o += L(p`M${x} ${y}L${x + Math.cos(t) * n * .8} ${y + Math.sin(t) * n * .8}`, '#f6a748', 1.3); } return G(o + E(x, y, n * .9, n * .08, '#f6e3c3'), rot(a, x, y)); },
  tagl: (d, x, y, n) => L(p`M${x} ${y}C${x - n * .2} ${y + n * .4} ${x - n * .5} ${y + n * .5} ${x - n * .55} ${y + n}`, '#efe6d8', 1.1) + G(R(x - n * .74, y + n, n * .34, n * .42, 2, '#f5ebde') + R(x - n * .67, y + n * 1.08, n * .2, n * .2, 1, MOCHA), rot(8, x - n * .55, y + n * 1.2)),
  holly: (d, x, y, n) => GARNISH.leaf(d, x - n, y, n, -15) + GARNISH.leaf(d, x + n * .1, y, n, -165 + 180) + C(x, y - n * .1, n * .2, '#c62b2b') + C(x + n * .26, y + n * .05, n * .2, '#d63a35'),
};
const garnish = (d, list) => (list || []).map(([g, ...a]) => GARNISH[g](d, ...a)).join('');
const front = (d, s) => G(garnish(d, s.front), {transform: 'translate(0 -7)'});

// ---- Vessels ----
function surface(d, s, cx, y, rx, ry) {
  const kind = s.top || 'foam';
  if (kind === 'none') return '';
  if (kind === 'crema') return E(cx, y, rx, ry, d.rad([[0, '#d9a56a'], [.7, '#b77940'], [1, '#7a4522']], .45, .4, .6)) + E(cx - rx * .25, y - ry * .2, rx * .3, ry * .25, '#f0c993', {opacity: .5});
  if (kind === 'clear') return E(cx, y, rx, ry, lite(s.layers[0].c, .18)) + E(cx - rx * .3, y - ry * .15, rx * .35, ry * .3, '#fff', {opacity: .25}) + garnish(d, s.float);
  const base = s.surf || (s.art ? '#c9996d' : FOAM);
  let o = E(cx, y, rx, ry, d.rad([[0, lite(base, .35)], [1, dark(base, .08)]], .4, .35, .7));
  if (s.art) o += latteArt(s.art, cx, y + ry * .08, rx * .56, ry / rx * 1.1, s.artCol || '#fffaf2', base);
  for (const [col, n] of s.dust || []) { const pts = []; for (let i = 0; i < n; i++) { const a = i * 2.39996, rr = Math.sqrt((i + .5) / n) * .86; pts.push([cx + Math.cos(a) * rx * rr, y + Math.sin(a) * ry * rr]); } o += dots(pts, col, 2.3, {'stroke-opacity': .8}); }
  if (s.lattice) { let z = ''; for (let i = -3; i <= 3; i++) z += p`M${cx + i * rx * .3 - rx * .3} ${y + ry}L${cx + i * rx * .3 + rx * .3} ${y - ry}M${cx + i * rx * .3 + rx * .3} ${y + ry}L${cx + i * rx * .3 - rx * .3} ${y - ry}`; o += G(L(z, s.lattice, 1.8), {'clip-path': d.clip(p`M${cx - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`)}); }
  if (s.swirl) o += L(p`M${cx - rx * .6} ${y}c${rx * .2} ${-ry * .7} ${rx * .5} ${ry * .7} ${rx * .7} 0s${rx * .4} ${ry * .7} ${rx * .5} 0`, s.swirl, 2.2);
  return o + garnish(d, s.float);
}
function glassMug(d, s, r) {
  const cx = 108, B = 200, wt = 44, wb = 41, T = s.whip ? 94 : 74, ins = 4.5, LT = T + (s.whip ? 6 : 9);
  const outer = cupPath(cx, T, wt, B, wb, 13), inner = cupPath(cx, LT, wt - ins, B - 10, wb - ins, 10);
  const hx = cx + wt - 3, h0 = T + 22, h1 = B - 30, hd = p`M${hx} ${h0}C${hx + 36} ${h0 - 6} ${hx + 36} ${h1 + 8} ${hx - 2} ${h1}`;
  let o = shadow(d, cx + 14, B + 3, 72, 10) + garnish(d, s.behind) + L(hd, '#fff', 10, {'stroke-opacity': .26}) + L(hd, '#fff', 2.2, {'stroke-opacity': .6});
  o += P(outer, '#fff', {'fill-opacity': .1}) + liquid(d, inner, cx - wt, cx + wt, LT, B - 10, s.layers, streaks(s, cx, wt, LT, B)) + surface(d, s, cx, LT, wt - ins - .5, 10);
  if (s.whip) o += whipTop(d, s, cx, LT + 4, 2 * wt + 2, s.whipH || 50, r);
  o += P(p`M${cx - wt} ${T}A${wt} 8 0 0 0 ${cx + wt} ${T}`, 'none', {stroke: '#fff', 'stroke-opacity': .6, 'stroke-width': 1.8}) + P(p`M${cx - wt} ${T}A${wt} 8 0 0 1 ${cx + wt} ${T}`, 'none', {stroke: '#fff', 'stroke-opacity': .35, 'stroke-width': 1.4}) + gloss(cx - wt + 6, T + 14, 6, B - T - 36, .3) + gloss(cx - wt + 15, T + 22, 2.5, B - T - 66, .18) + gloss(cx + wt - 11, T + 18, 3.5, B - T - 50, .14);
  o += L(p`M${cx - wb + 3} ${B - 9}H${cx + wb - 3}`, '#fff', 1.4, {'stroke-opacity': .3});
  return o + (s.steam ? steam(cx, T - 8) : '') + front(d, s);
}
const streaks = (s, cx, wt, top, B) => (s.streaks ? [-.82, -.5, .55, .85].map((u, i) => L(p`M${cx + u * wt} ${top + 4}q${i % 2 ? 5 : -5} ${(B - top) * .3} 0 ${(B - top) * .55}`, s.streaks, 3, {'stroke-opacity': .75})).join('') : '');
function ceramicMug(d, s, r) {
  const cx = 110, B = 200, w = s.w || 46, T = s.T || 96, col = s.mug, rimTop = T;
  const body = cupPath(cx, T, w, B, w - 2, 16), hd = p`M${cx + w - 4} ${T + 20}C${cx + w + 34} ${T + 16} ${cx + w + 34} ${B - 28} ${cx + w - 6} ${B - 24}`;
  let o = shadow(d, cx + 14, B + 3, 74, 10) + garnish(d, s.behind) + L(hd, dark(col, .2), 13) + L(hd, lite(col, .15), 3, {'stroke-opacity': .7, transform: 'translate(-1 -2)'});
  o += P(body, glaze(d, col));
  if (s.dip) o += G(P(p`M${cx - w - 2} ${B - 26}` + wave(cx - w - 2, cx + w + 2, B - 26, 3) + p`V${B + 2}H${cx - w - 2}Z`, glaze(d, s.dip)), {'clip-path': d.clip(body)});
  if (s.band) o += G(R(cx - w - 2, T + s.band[1], 2 * w + 4, s.band[2], 0, glaze(d, s.band[0])), {'clip-path': d.clip(body)});
  if (s.dots) { let k = ''; for (let i = 0; i < s.dots[1]; i++) { const x = cx - w + 6 + r() * (2 * w - 12), y = T + 12 + r() * (B - T - 30); k += s.dots[2] === 'flake' ? L(p`M${x - 3} ${y}h6M${x} ${y - 3}v6M${x - 2} ${y - 2}l4 4M${x + 2} ${y - 2}l-4 4`, s.dots[0], 1) : C(x, y, .9 + r(), s.dots[0], {opacity: .7}); } o += G(k, {'clip-path': d.clip(body)}); }
  if (s.markOn) o += mark(cx - 4, T + (B - T) * .52, 26, s.markOn[0], s.markOn[1]);
  o += E(cx, rimTop, w, 9, lite(col, .3)) + E(cx, rimTop + 1.2, w - 4, 7.4, s.inside || dark(col, .3));
  const liq = s.layers[0].c, ly = rimTop + 4, lrx = w - 6;
  o += E(cx, ly, lrx, 5.6, d.rad([[0, lite(liq, .25)], [1, liq]], .4, .35, .7));
  if (s.top && s.top !== 'clear') o += surface(d, s, cx, ly, lrx, 5.6);
  else o += E(cx - lrx * .3, ly - 1.2, lrx * .32, 1.6, '#fff', {opacity: .28}) + garnish(d, s.float);
  return o + (s.steam !== false ? steam(cx, T - 10) : '') + front(d, s);
}
function cupSaucer(d, s, r) {
  const cx = s.cx || 118, sy = s.sy || 186, cw = s.cw || 54, ch = s.ch || 56, T = sy - ch, col = s.cup || '#f3ece2', k = .2;
  let o = shadow(d, cx + 10, sy + 10, cw + 40, 12) + garnish(d, s.behind);
  o += E(cx, sy + 5, cw + 26, 14, dark(s.saucer || col, .28)) + E(cx, sy, cw + 26, 13, s.saucer || col) + E(cx, sy + 1, cw * .66, 6.5, dark(s.saucer || col, .1));
  const body = p`M${cx - cw} ${T}C${cx - cw} ${T + ch * .72} ${cx - cw * .5} ${T + ch} ${cx - cw * .28} ${T + ch}H${cx + cw * .28}C${cx + cw * .5} ${T + ch} ${cx + cw} ${T + ch * .72} ${cx + cw} ${T}Z`;
  const ear = p`M${cx + cw * .86} ${T + ch * .22}c${cw * .5} ${-ch * .08} ${cw * .5} ${ch * .52} ${cw * .08} ${ch * .58}`;
  o += L(ear, dark(col, .22), Math.max(6, cw * .15)) + P(body, glaze(d, col));
  if (s.band) o += G(R(cx - cw - 2, T + s.band[1], 2 * cw + 4, s.band[2], 0, s.band[0]), {'clip-path': d.clip(body)});
  o += E(cx, T, cw, cw * k, lite(col, .35)) + E(cx, T + 1, cw - 3.5, cw * k - 2.6, s.inside || dark(col, .18));
  const ly = T + 3, lrx = cw - 5.5, lry = cw * k - 2.4;
  if (s.dome) o += P(p`M${cx - lrx} ${ly}C${cx - lrx * .8} ${ly - s.dome} ${cx + lrx * .8} ${ly - s.dome} ${cx + lrx} ${ly}A${lrx} ${lry} 0 0 1 ${cx - lrx} ${ly}Z`, d.rad([[0, '#ffffff'], [.7, '#f6ede1'], [1, '#e3d2bd']], .38, .32, .75));
  else o += surface(d, s, cx, ly, lrx, lry);
  if (s.dome && s.dust) for (const [colr, n] of s.dust) { const pts = []; for (let i = 0; i < n; i++) { const a = i * 2.39996, rr = Math.sqrt((i + .5) / n); pts.push([cx + Math.cos(a) * lrx * .78 * rr, ly - s.dome * .55 + Math.sin(a) * s.dome * .38 * rr]); } o += dots(pts, colr, 2.3, {'stroke-opacity': .8}); }
  o += gloss(cx - cw * .74, T + 8, 5, ch * .45, .25);
  return o + (s.steam ? steam(cx, T - (s.dome || 0) - 8, 2, 34) : '') + front(d, s);
}
function bowlCup(d, s) {
  const cx = 120, T = 112, w = 72, B = 190, col = s.cup;
  let o = shadow(d, cx + 10, B + 4, 82, 11);
  const body = p`M${cx - w} ${T}C${cx - w + 2} ${T + 52} ${cx - 34} ${B - 6} ${cx - 26} ${B - 6}H${cx + 26}C${cx + 34} ${B - 6} ${cx + w - 2} ${T + 52} ${cx + w} ${T}Z`;
  o += R(cx - 28, B - 10, 56, 12, 5, dark(col, .25)) + P(body, glaze(d, col)) + G(R(cx - w - 2, T + 16, 2 * w + 4, 9, 0, s.band), {'clip-path': d.clip(body)});
  o += E(cx, T, w, 13, lite(col, .3)) + E(cx, T + 1.5, w - 4.5, 11, dark(col, .14)) + E(cx, T + 5, w - 8, 9.5, d.rad([[0, '#d7ad82'], [.8, s.layers[0].c], [1, dark(s.layers[0].c, .15)]], .42, .38, .7));
  const bub = []; for (let i = 0; i < 14; i++) { const a = i * 2.39996, rr = Math.sqrt((i + .5) / 14) * .8; bub.push([cx + Math.cos(a) * (w - 10) * rr, T + 5 + Math.sin(a) * 8 * rr]); } o += dots(bub, '#f3e2c8', 2.6, {'stroke-opacity': .7});
  return o + gloss(cx - w + 14, T + 14, 6, 36, .22) + steam(cx, T - 12, 3, 38);
}
function paperCup(d, s) {
  const cx = 120, B = 202, T = 76, wt = 44, wb = 33, side = (y, sgn) => cx + sgn * (wt - (wt - wb) * (y - T) / (B - T));
  const body = cupPath(cx, T, wt, B, wb, 6), sl = [T + 46, T + 96];
  let o = shadow(d, cx + 10, B + 3, 66, 9) + P(body, d.lin([[0, '#ffffff'], [.45, s.paper || '#f2ebe1'], [1, '#c9bba8']]));
  o += P(p`M${side(sl[0], -1) - 1.5} ${sl[0]}L${side(sl[1], -1) - 1.5} ${sl[1]}L${side(sl[1], 1) + 1.5} ${sl[1]}L${side(sl[0], 1) + 1.5} ${sl[0]}Z`, glaze(d, s.sleeve || '#b47b4a'));
  let ribs = ''; for (let i = 1; i < 12; i++) { const u = -1 + i / 6; ribs += p`M${cx + u * (wt - 4)} ${sl[0] + 2}L${cx + u * (wt - 14)} ${sl[1] - 2}`; }
  o += L(ribs, '#000', 1, {'stroke-opacity': .1}) + mark(cx, (sl[0] + sl[1]) / 2, 26, s.markBg || CREAM, s.markFg || MOCHA);
  if (s.moon) o += P(p`M${cx + 24} ${sl[0] + 12}a9 9 0 1 0 8 13a7 7 0 1 1 -8 -13z`, '#f3b33d');
  if (s.blossoms) for (const [u, v] of s.blossoms) { const x = side(sl[0], -1) + u, y = v; for (let i = 0; i < 5; i++) { const t = i * Math.PI * .4; o += C(x + Math.cos(t) * 3.4, y + Math.sin(t) * 3.4, 2.8, '#f6c6d2'); } o += C(x, y, 1.8, '#f0a43a'); }
  o += R(cx - wt - 5, T - 11, 2 * wt + 10, 13, 6, d.down([[0, '#f8f2ea'], [1, '#d6c9b8']])) + P(p`M${cx - wt + 2} ${T - 10}C${cx - wt + 4} ${T - 24} ${cx - 30} ${T - 26} ${cx - 20} ${T - 26}H${cx + 20}C${cx + 30} ${T - 26} ${cx + wt - 4} ${T - 24} ${cx + wt - 2} ${T - 10}Z`, d.down([[0, '#fbf7f1'], [1, '#e6dbcd']]));
  o += E(cx + 16, T - 22, 7, 2.4, '#3b2a20');
  if (s.sticker) o += C(cx - 18, T - 18, 6.5, s.sticker) + C(cx - 20, T - 20, 2, '#fff', {opacity: .5});
  return o + gloss(cx - wt + 7, T + 8, 5, 36, .5) + gloss(side(sl[1] + 6, -1) + 5, sl[1] + 6, 4, 20, .4) + steam(cx + 16, T - 32, 1, 30) + front(d, s);
}
function iced(d, s, r) {
  const kind = s.cup || 'plastic', cx = s.cx || 114, B = 202;
  const [T, wt, wb, rr, base] = {plastic: [62, 47, 35, 9, 0], tumbler: [72, 41, 37, 11, 16], jar: [66, 42, 41, 16, 8], short: [98, 46, 38, 10, 0]}[kind];
  const LT = T + (s.fill === undefined ? 12 : s.fill), bot = B - base - 3, outer = cupPath(cx, T, wt, B, wb, rr), inner = cupPath(cx, LT, wt - 3, bot, wb - 3, rr - 2);
  const xw = y => wt - (wt - wb) * (y - T) / (B - T);
  let o = shadow(d, cx + 10, B + 3, wt + 24, 9) + garnish(d, s.behind) + P(outer, '#fff', {'fill-opacity': .1});
  let inside = '';
  if (s.marble) for (let i = 0; i < 4; i++) { const y = LT + 8 + i * 16; inside += L(p`M${cx - wt} ${y}c${wt * .4} ${-14} ${wt * .8} ${16} ${wt * 1.2} ${2}s${wt * .6} ${-12} ${wt * .9} ${6}`, s.marble, 7 - i, {'stroke-opacity': .55 - i * .1}); }
  if (s.ribbons) for (let i = 0; i < 3; i++) { const x = cx - 26 + i * 24; inside += L(p`M${x} ${LT + 6}c${-12} 20 ${14} 30 ${2} 52s${10} 30 ${-4} 48`, s.ribbons, 6 - i, {'stroke-opacity': .8}); }
  inside += garnish(d, s.inside);
  for (let i = 0; i < (s.ice === undefined ? 5 : s.ice); i++) { const y = LT + 14 + i * ((bot - LT - 34) / Math.max(1, (s.ice || 5) - 1)), x = cx + (i % 2 ? 1 : -1) * (6 + r() * (xw(y) - 30)); inside += cube(x, y, 22 + r() * 6, r() * 50 - 25); }
  o += liquid(d, inner, cx - wt, cx + wt, LT, bot, s.layers, inside);
  if (s.top !== 'none') o += E(cx, LT, wt - 3.4, 6, s.top === 'froth' ? d.rad([[0, '#fff8f0'], [1, lite(s.layers[0].c, .35)]]) : lite(s.layers[0].c, .22));
  if (s.cap) o += P(p`M${cx - wt + 3.5} ${LT + 1}C${cx - wt + 6} ${LT - s.cap[1]} ${cx + wt - 6} ${LT - s.cap[1]} ${cx + wt - 3.5} ${LT + 1}Q${cx} ${LT + 10} ${cx - wt + 3.5} ${LT + 1}Z`, d.rad([[0, '#ffffff'], [1, s.cap[0]]], .4, .35, .75));
  if (s.ice !== 0 && !s.cap && !s.whip) o += cube(cx - 14, LT - 3, 20, -12) + cube(cx + 14, LT - 1, 18, 18);
  o += garnish(d, s.float);
  if (s.whip) o += whipTop(d, s, cx, LT + 3, 2 * wt - 2, s.whipH || 46, r);
  if (s.straw) o += straw(cx + 10, LT + 4, cx + 34, s.lid ? 14 : 20, s.straw[2] || 8, s.straw[0], s.straw[1]);
  if (s.lid) o += R(cx - wt - 3, T - 7, 2 * wt + 6, 10, 5, '#fff', {'fill-opacity': .28, stroke: '#fff', 'stroke-opacity': .7, 'stroke-width': 1.4}) + E(cx + 22, T - 2, 7, 2, '#fff', {opacity: .5});
  else o += E(cx, T, wt, 5.5, 'none', {stroke: '#fff', 'stroke-opacity': .55, 'stroke-width': 1.8});
  if (kind === 'jar') o += L(p`M${cx - wt + 1} ${T + 7}H${cx + wt - 1}M${cx - wt + 1} ${T + 12}H${cx + wt - 1}`, '#fff', 1.6, {'stroke-opacity': .45});
  if (base) o += R(cx - wb + 3, B - base, 2 * wb - 6, base - 2, 6, '#fff', {opacity: .16}) + L(p`M${cx - wb + 8} ${B - base + 3}H${cx + wb - 12}`, '#fff', 1.4, {'stroke-opacity': .4});
  o += gloss(cx - wt + 7, T + 14, 6, B - T - 40, .3) + gloss(cx + wt - 13, T + 18, 3.5, B - T - 60, .16);
  if (kind === 'plastic' || kind === 'short') { const drops = []; for (let i = 0; i < 7; i++) { const y = T + 24 + r() * (B - T - 50); drops.push([cx - xw(y) + 12 + r() * (2 * xw(y) - 24), y]); } o += dots(drops, '#fff', 3, {'stroke-opacity': .35}); }
  return o + front(d, s);
}
function pint(d, s) {
  const cx = 116, B = 202, T = 58, wt = 44, wb = 33, outer = cupPath(cx, T, wt, B, wb, 8), inner = cupPath(cx, T + 4, wt - 3, B - 12, wb - 3, 6);
  let o = shadow(d, cx + 10, B + 3, 70, 9) + P(outer, '#fff', {'fill-opacity': .1});
  const bp = []; for (let i = 0; i < 40; i++) { const a = i * 2.39996; bp.push([cx + Math.cos(a) * (wt - 12) * ((i * 53 % 100) / 100), T + 30 + (i * 37 % 100) / 100 * 90]); } const bub = dots(bp, '#e6c49a', 1.8, {'stroke-opacity': .35});
  o += liquid(d, inner, cx - wt, cx + wt, T + 4, B - 12, [{h: 24, c: '#e8c9a0', lift: .2, deep: .05, wave: 1.5}, {h: 34, c: '#8a5634', lift: .1, deep: .25}, {c: '#2b150a', lift: .05, deep: .2}], bub);
  o += E(cx, T + 4, wt - 3, 6, d.rad([[0, '#fff6e8'], [1, '#e2bf93']], .4, .35, .7)) + P(p`M${cx - wt + 3} ${T + 4}C${cx - wt + 8} ${T - 9} ${cx + wt - 8} ${T - 9} ${cx + wt - 3} ${T + 4}Z`, d.rad([[0, '#fffaf0'], [1, '#ecd2ae']], .4, .4, .7));
  return o + E(cx, T, wt, 5, 'none', {stroke: '#fff', 'stroke-opacity': .5, 'stroke-width': 1.6}) + R(cx - wb + 3, B - 10, 2 * wb - 6, 8, 4, '#fff', {opacity: .15}) + gloss(cx - wt + 7, T + 14, 6, 100, .28) + gloss(cx + wt - 12, T + 20, 3, 70, .15);
}
function blended(d, s, r) {
  const cx = 116, B = 202, T = s.dome ? 96 : 84, wt = 44, wb = 31, outer = cupPath(cx, T, wt, B, wb, 9), inner = cupPath(cx, T + 3, wt - 3, B - 3, wb - 3, 7);
  let o = shadow(d, cx + 10, B + 3, 68, 9) + P(outer, '#fff', {'fill-opacity': .1});
  const fa = [], fb = []; for (let i = 0; i < (s.frost || 34); i++) (i % 2 ? fa : fb).push([cx - wt + 6 + r() * (2 * wt - 12), T + 8 + r() * (B - T - 14)]); let frost = dots(fa, '#fff', 2, {'stroke-opacity': .3}) + dots(fb, '#fff', 3.2, {'stroke-opacity': .22});
  if (s.streaks) for (const u of [-.78, -.3, .25, .72]) frost += L(p`M${cx + u * wt} ${T + 4}q${u * 8} ${(B - T) * .4} ${u * -4} ${(B - T) * .9}`, s.streaks, 4, {'stroke-opacity': .7});
  o += liquid(d, inner, cx - wt, cx + wt, T + 3, B - 3, s.layers, frost);
  const domeD = p`M${cx - wt - 2} ${T}C${cx - wt} ${T - 50} ${cx + wt} ${T - 50} ${cx + wt + 2} ${T}Z`;
  if (s.dome) {
    o += P(domeD, '#fff', {'fill-opacity': .08}) + G(whipTop(d, s, cx, T + 2, 2 * wt - 4, 44, r), {'clip-path': d.clip(domeD)});
    o += straw(cx + 6, T + 10, cx + 22, 12, 10, s.straw || CREAM) + P(domeD, 'none', {stroke: '#fff', 'stroke-opacity': .55, 'stroke-width': 1.8}) + E(cx + 14, T - 37, 9, 3, 'none', {stroke: '#fff', 'stroke-opacity': .6, 'stroke-width': 1.4});
    o += P(p`M${cx - wt + 8} ${T - 8}C${cx - wt + 10} ${T - 30} ${cx - 16} ${T - 37} ${cx - 6} ${T - 38}`, 'none', {stroke: '#fff', 'stroke-opacity': .5, 'stroke-width': 3, 'stroke-linecap': 'round'});
    o += R(cx - wt - 4, T - 3, 2 * wt + 8, 7, 3.5, '#fff', {opacity: .45});
  } else o += straw(cx + 8, T + 10, cx + 28, 22, 10, s.straw || MOCHA) + whipTop(d, s, cx, T + 3, 2 * wt - 2, 50, r) + E(cx, T, wt, 5, 'none', {stroke: '#fff', 'stroke-opacity': .55, 'stroke-width': 1.6});
  return o + gloss(cx - wt + 7, T + 14, 6, B - T - 36, .3) + front(d, s);
}
function gibraltar(d, s) {
  const cx = 118, B = 196, T = 96, w = 44, outer = cupPath(cx, T, w, B, w - 3, 8), inner = cupPath(cx, T + 9, w - 4, B - 11, w - 7, 6);
  let o = shadow(d, cx + 10, B + 4, 64, 10) + E(cx, B + 2, 66, 12, dark(CREAM, .3)) + E(cx, B - 2, 66, 11, CREAM) + E(cx, B - 1, 42, 6, dark(CREAM, .1));
  o += P(outer, '#fff', {'fill-opacity': .12}) + liquid(d, inner, cx - w, cx + w, T + 9, B - 11, s.layers) + surface(d, s, cx, T + 9, w - 4.5, 7);
  return o + E(cx, T, w, 6, 'none', {stroke: '#fff', 'stroke-opacity': .55, 'stroke-width': 1.6}) + R(cx - w + 6, B - 10, 2 * w - 12, 7, 3, '#fff', {opacity: .18}) + gloss(cx - w + 6, T + 12, 6, 70, .3) + L(p`M${cx - w + 2} ${T + 34}H${cx + w - 2}`, '#fff', 1, {'stroke-opacity': .25}) + front(d, s);
}
function yunomi(d, s) {
  const cx = 116, B = 198, T = 104, w = 42, col = '#93ad8f', body = cupPath(cx, T, w, B, w - 4, 12);
  let o = shadow(d, cx + 12, B + 3, 66, 9) + P(body, glaze(d, '#c9a882')) + G(P(p`M${cx - w - 2} ${T - 2}H${cx + w + 2}V${B - 26}` + wave(cx + w + 2, cx - w - 2, B - 26, 4) + 'Z', glaze(d, col)), {'clip-path': d.clip(body)});
  for (let i = 0; i < 4; i++) o += L(p`M${cx - w + 8} ${T + 24 + i * 14}H${cx + w - 8}`, dark(col, .12), 1.2, {'stroke-opacity': .5});
  o += E(cx, T, w, 9, lite(col, .3)) + E(cx, T + 1.2, w - 4, 7.4, dark(col, .25)) + E(cx, T + 4, w - 6, 5.6, d.rad([[0, '#ece28e'], [1, '#c6b64e']], .4, .35, .7)) + E(cx - 12, T + 3, 10, 1.5, '#fff', {opacity: .35});
  return o + steam(cx, T - 10) + front(d, s);
}

const DRINKS = [glassMug, ceramicMug, cupSaucer, bowlCup, paperCup, iced, pint, blended, gibraltar, yunomi];

// ---- Food ----
function croissant(d, s, r) {
  const gold = d.down([[0, '#f7d08a'], [.45, '#e09a48'], [1, '#a65a22']]), ridge = '#8a4718';
  const seg = [[35, 31], [27, 24], [20, 17], [15, 11]], ang = [0, 26, 49, 67];
  let o = shadow(d, 122, 184, 98, 13);
  for (const k of [3, 2, 1, 0]) for (const sg of k ? [-k, k] : [0]) {
    const [rx, ry] = seg[k], deg = Math.sign(sg) * ang[k], t = (-90 + deg) * Math.PI / 180, x = 120 + Math.cos(t) * 80, y = 198 + Math.sin(t) * 76;
    o += G(E(x, y, rx, ry, gold) + E(x - rx * .1, y - ry * .5, rx * .55, ry * .17, '#fff', {opacity: .3}) +
      L(p`M${x - rx * .86} ${y + ry * .05}Q${x} ${y + ry * .8} ${x + rx * .86} ${y + ry * .05}`, ridge, 1.8, {'stroke-opacity': .42}) +
      L(p`M${x - rx * .6} ${y - ry * .3}Q${x} ${y + ry * .15} ${x + rx * .6} ${y - ry * .3}`, ridge, 1.1, {'stroke-opacity': .25}), rot(deg * (k === 3 ? 1.25 : 1), x, y));
  }
  return o;
}

function painChoc(d, s, r) {
  const gold = d.down([[0, '#f1c072'], [.5, '#d0853a'], [1, '#8f4c1b']]);
  const body = (x, y, w, h) => R(x, y, w, h, h * .36, gold) + L(p`M${x + 12} ${y + 8}Q${x + w / 2} ${y - 1} ${x + w - 12} ${y + 8}`, '#fff', 5, {'stroke-opacity': .28}) +
    L(p`M${x + 9} ${y + h * .42}Q${x + w / 2} ${y + h * .3} ${x + w - 8} ${y + h * .44}M${x + 9} ${y + h * .72}Q${x + w / 2} ${y + h * .62} ${x + w - 8} ${y + h * .74}`, '#87451a', 1.8, {'stroke-opacity': .45});
  let o = shadow(d, 124, 188, 98, 12) + G(body(84, 70, 124, 52) + E(204, 96, 7, 22, '#9a5622') + R(200, 84, 10, 9, 3, '#3a1a0c') + R(200, 100, 10, 9, 3, '#3a1a0c'), rot(-7, 146, 96));
  o += body(30, 128, 104, 58);
  let face = R(118, 124, 34, 66, 13, d.down([[0, '#f7dfb1'], [1, '#e0b46f']]));
  for (let i = 0; i < 5; i++) face += L(p`M${122} ${132 + i * 12}q13 -4 26 0`, '#c58a49', 1.3, {'stroke-opacity': .7});
  face += R(123, 140, 24, 11, 4, '#2c1309') + R(123, 162, 24, 11, 4, '#2c1309') + L('M126 143h12M126 165h12', '#5a2d16', 1.4);
  return o + face + L('M120 128V186', '#a35f25', 2.4, {'stroke-opacity': .6});
}

function muffin(d, s, r) {
  let o = shadow(d, 122, 198, 74, 11) + P(p`M70 130L82 196H158L170 130Z`, d.lin([[0, '#f3e6d1'], [.6, '#e1cdaf'], [1, '#bda27f']]));
  let pl = ''; for (let i = 0; i < 11; i++) pl += p`M${73 + i * 9.4} 132L${84 + i * 7.3} 194`; o += L(pl, '#a88a63', 1.4, {'stroke-opacity': .55});
  o += P(p`M58 138C48 116 64 72 120 70C176 72 192 116 182 138C150 150 90 150 58 138Z`, d.rad([[0, '#e8b46a'], [.65, '#c8803a'], [1, '#93521f']], .42, .32, .75));
  for (let i = 0; i < 9; i++) { const x = 74 + r() * 92, y = 86 + r() * 46; o += C(x, y, 5 + r() * 2.5, '#3a3f78') + C(x - 1.6, y - 1.8, 1.4, '#fff', {opacity: .4}); }
  const sug = []; for (let i = 0; i < 18; i++) sug.push([70 + r() * 100, 84 + r() * 48]); o += dots(sug, '#fff6e8', 2.6, {'stroke-opacity': .7});
  return o + E(98, 92, 26, 8, '#fff', {opacity: .14});
}
function scone(d, s, r) {
  let o = shadow(d, 124, 194, 94, 12) + P('M40 156L200 156L198 182Q196 192 186 192H54Q44 192 42 182Z', d.down([[0, '#dba062'], [1, '#a5642c']]));
  o += P('M42 158Q36 148 46 140L112 68Q120 60 128 68L194 140Q204 148 198 158Q120 170 42 158Z', d.rad([[0, '#f3cc88'], [.7, '#dea055'], [1, '#bd7934']], .45, .52, .72));
  const cr = []; for (let i = 0; i < 14; i++) cr.push([48 + r() * 144, 158 + r() * 8]); o += dots(cr, '#c98942', 5, {'stroke-opacity': .7});
  const sp = []; for (let i = 0; i < 12; i++) { const x = 66 + r() * 108, y = 102 + r() * 48; if (Math.abs(x - 120) <= (y - 70) * .95) sp.push([x, y]); } o += dots(sp, '#c57d36', 8, {'stroke-opacity': .55});
  for (let i = 0; i < 9; i++) { const x = 76 + r() * 88, y = 104 + r() * 46; o += P(p`M${x} ${y}q4 -4 7 0t0 6q-4 3 -7 0z`, '#9a1d2c'); }
  const ze = [], su = []; for (let i = 0; i < 10; i++) ze.push([70 + r() * 100, 110 + r() * 42, 4, -1.5]); o += dashes(ze, '#f08a26', 1.6);
  for (let i = 0; i < 22; i++) { const x = 64 + r() * 112, y = 96 + r() * 56; if (Math.abs(x - 120) <= (y - 70) * .95) su.push([x, y]); } o += dots(su, '#fffaf0', 2.6, {'stroke-opacity': .85});
  return o + L('M68 140L94 118L110 144L130 108L150 142L170 124', '#fffaf0', 2.8, {'stroke-opacity': .9});
}

function loafSlice(d, s, r) {
  const crumb = d.down([[0, '#d39a5e'], [1, '#a96c37']]);
  const face = (x, y, w, h) => {
    let o = P(p`M${x - w} ${y + h}V${y}C${x - w} ${y - h * .62} ${x + w} ${y - h * .62} ${x + w} ${y}V${y + h}Z`, crumb) + L(p`M${x - w + 2.5} ${y + h}V${y}C${x - w + 2.5} ${y - h * .58} ${x + w - 2.5} ${y - h * .58} ${x + w - 2.5} ${y}V${y + h}`, '#673217', 5);
    for (let i = 0; i < 7; i++) { const a = x - w * .7 + r() * w * 1.4, b = y - h * .2 + r() * h * 1.1; o += P(p`M${a} ${b}l5 -3l5 2l-1 5l-6 2z`, '#e4c290', {stroke: '#8a5a2e', 'stroke-width': .8}); }
    const sk = []; for (let i = 0; i < 14; i++) sk.push([x - w * .8 + r() * w * 1.6, y - h * .2 + r() * h * 1.15]); o += dots(sk, '#4a2510', 2.2, {'stroke-opacity': .7});
    return o;
  };
  let o = shadow(d, 128, 196, 90, 11) + P('M108 82C108 58 206 58 206 84V176H108Z', d.lin([[0, '#7c3d19'], [1, '#4c230c']])) + L('M120 70C140 62 180 62 198 72', '#a35a2a', 3, {'stroke-opacity': .6});
  o += face(100, 104, 40, 72) + G(face(150, 140, 36, 44), rot(10, 150, 160));
  return o;
}

function cinnamonRoll(d, s, r) {
  let o = shadow(d, 122, 182, 86, 13) + E(120, 160, 70, 34, '#a25f28') + R(50, 132, 140, 28, 0, '#b8732f') + E(120, 132, 70, 34, d.rad([[0, '#eab26a'], [1, '#c27a35']], .45, .4, .6));
  let sp = 'M120 132'; for (let i = 1; i <= 40; i++) { const t = i * .42, rr = t * 2.6; sp += 'L' + f(120 + Math.cos(t) * rr * 1.7) + ' ' + f(132 + Math.sin(t) * rr * .85); }
  o += L(sp, '#7d3f16', 4.2) + L(sp, '#c98a48', 1.2, {transform: 'translate(-1 -1.5)'});
  return o + L('M74 124q14 10 26 0t26 4t26 -4t22 6M80 142q20 8 40 0t36 2', '#fffaf2', 3.4, {'stroke-opacity': .92});
}
function bagel(d, s, r) {
  const ring = (cy, c) => P(p`M50 ${cy}A70 42 0 1 0 190 ${cy}A70 42 0 1 0 50 ${cy}ZM102 ${cy - 4}A18 9 0 1 1 138 ${cy - 4}A18 9 0 1 1 102 ${cy - 4}Z`, c, {'fill-rule': 'evenodd'});
  let o = shadow(d, 122, 186, 90, 12) + ring(154, '#8f4d1d') + ring(140, d.rad([[0, '#e7ad62'], [.7, '#c47a35'], [1, '#9b5420']], .45, .4, .6));
  const seeds = [[], [], [], []];
  for (let i = 0; i < 64; i++) { const a = r() * Math.PI * 2, rr = .35 + r() * .6, x = 120 + Math.cos(a) * 68 * rr, y = 138 + Math.sin(a) * 38 * rr, t = r() * 6.28; if (rr < .42 && Math.abs(Math.sin(a)) > .3) continue; seeds[i % 4].push([x, y, Math.cos(t) * 1.6, Math.sin(t) * 1.6]); }
  ['#fffaf0', '#2b1d17', '#f3e2bd', '#d9b37a'].forEach((c, k) => { o += dashes(seeds[k], c, 2.2); });
  return o + E(90, 120, 22, 6, '#fff', {opacity: .14});
}
function eggSandwich(d, s, r) {
  const muf = (y, h, top) => P(top ? p`M66 ${y + h}C66 ${y - 6} 174 ${y - 6} 174 ${y + h}Z` : p`M68 ${y}H172C176 ${y} 176 ${y + h} 170 ${y + h}H70C64 ${y + h} 64 ${y} 68 ${y}Z`, d.down([[0, '#e4b679'], [1, '#b47a3e']]));
  let o = shadow(d, 122, 186, 82, 11) + muf(160, 20, false) + R(62, 146, 116, 14, 7, '#fbf6ea') + E(118, 150, 34, 7, '#f4b92c');
  o += P(p`M66 140H176L170 148L150 147L140 160L130 147H66Z`, '#f29a26') + muf(102, 40, true);
  for (let i = 0; i < 26; i++) o += C(72 + r() * 96, 108 + r() * 30, .9, '#fff5dc', {opacity: .8});
  return o + E(100, 110, 22, 6, '#fff', {opacity: .2});
}
function biscuit(d, s, r) {
  const bacon = y => P(p`M44 ${y}q11 -7 22 0t22 0t22 0t22 0t22 0t22 0t22 0v11q-11 7 -22 0t-22 0t-22 0t-22 0t-22 0t-22 0t-22 0z`, '#a3382a') + L(p`M44 ${y + 5}q11 -7 22 0t22 0t22 0t22 0t22 0t22 0t22 0`, '#f3c6ac', 2.4);
  let o = shadow(d, 122, 192, 84, 11) + R(70, 156, 100, 28, 10, d.down([[0, '#f0d29b'], [1, '#c79552']]));
  o += bacon(150) + R(64, 138, 112, 12, 6, '#f5bd31') + bacon(134) + P('M68 136C66 94 174 94 172 136Z', d.down([[0, '#eab86c'], [1, '#c2843f']]));
  for (let i = 0; i < 3; i++) o += L(p`M${76 + i * 4} ${124 - i * 9}Q120 ${114 - i * 10} ${164 - i * 4} ${124 - i * 9}`, '#a8682c', 1.4, {'stroke-opacity': .5});
  return o + E(104, 106, 22, 6, '#fff', {opacity: .2});
}

function eggBites(d, s, r) {
  let o = shadow(d, 122, 186, 88, 12) + P(p`M42 168H198L188 186H52Z`, '#efe2cc') + L('M42 168H198', '#cbb898', 1.6);
  const bite = (x, y) => { let s = E(x, y + 22, 38, 12, '#b9852f') + R(x - 38, y, 76, 22, 0, '#d6a443') + E(x, y, 38, 13, d.rad([[0, '#f6d77a'], [1, '#dca740']], .45, .4, .6));
    const sp = [], fe = [], si = [];
    for (let i = 0; i < 9; i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * .8, t = r() * 6.28; sp.push([x + Math.cos(a) * 32 * rr, y + Math.sin(a) * 10 * rr, Math.cos(t) * 4, Math.sin(t) * 2]); }
    for (let i = 0; i < 6; i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * .75; fe.push([x + Math.cos(a) * 30 * rr, y + Math.sin(a) * 9 * rr]); }
    for (let i = 0; i < 5; i++) si.push([x - 30 + i * 15, y + 10 + (i % 2) * 6]);
    return s + dashes(sp, '#3f7a35', 3.4) + dots(fe, '#fffdf6', 4.6) + dots(si, '#4d8a3c', 4.2, {'stroke-opacity': .8}); };
  return o + bite(82, 132) + bite(158, 140);
}
function oatmeal(d, s, r) {
  let o = shadow(d, 122, 196, 84, 11) + P(p`M50 114C56 160 74 192 120 192C166 192 184 160 190 114Z`, glaze(d, CREAM)) + G(R(48, 150, 144, 12, 0, MOCHA), {'clip-path': d.clip('M50 114C56 160 74 192 120 192C166 192 184 160 190 114Z')});
  o += E(120, 114, 70, 15, lite(CREAM, .3)) + E(120, 116, 64, 12, d.rad([[0, '#ead2a4'], [1, '#c9a46a']], .45, .4, .6));
  const oa = [[], []]; for (let i = 0; i < 40; i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * .9; oa[i % 3 ? 0 : 1].push([120 + Math.cos(a) * 60 * rr - 1, 116 + Math.sin(a) * 11 * rr, 2, 0]); } o += dashes(oa[0], '#f4e4c4', 2.4) + dashes(oa[1], '#b88a50', 2.4);
  for (let i = 0; i < 6; i++) o += GARNISH.blueberry(d, 96 + r() * 40, 110 + r() * 8, 3.4);
  o += L('M150 112L186 60', '#b98b55', 7) + E(150, 114, 12, 6, '#c9995e', rot(-55, 150, 114));
  return o + mark(120, 172, 18, CREAM, MOCHA);
}
function burrito(d, s, r) {
  const tort = d.down([[0, '#f7e6bf'], [1, '#d3ad72']]);
  const spots = (x0, y0, w) => { let o = ''; for (let i = 0; i < 6; i++) o += E(x0 + r() * w, y0 + r() * 30, 3 + r() * 3, 1.6 + r(), '#b5844a', {opacity: .7}); return o; };
  let o = shadow(d, 122, 198, 94, 12);
  o += G(R(104, 84, 104, 52, 26, tort) + spots(118, 94, 70) + E(198, 110, 14, 26, '#e9cf98'), rot(-16, 156, 110));
  let face = E(160, 160, 25, 30, '#efd6a2') + E(160, 160, 20, 25, '#f6c94b');
  for (const [u, v, c] of [[-8, -12, '#d6452f'], [6, -14, '#f4e8c4'], [-10, 4, '#5f9a3a'], [8, 2, '#d6452f'], [-2, 14, '#f4e8c4'], [10, 14, '#c98a3a'], [0, -2, '#fff3c4'], [-12, 16, '#5f9a3a']]) face += R(160 + u - 4, 160 + v - 4, 8, 8, 2, c);
  o += G(R(36, 130, 130, 60, 30, tort) + spots(70, 140, 80) + P('M36 160A30 30 0 0 1 66 130H96V190H66A30 30 0 0 1 36 160Z', d.lin([[0, '#fbf6ee'], [1, '#d8cbb8']])) +
    L('M76 130V190M88 130V190', MOCHA, 3.2, {'stroke-opacity': .75, 'stroke-linecap': 'butt'}) + face, rot(-16, 100, 160));
  return o;
}

function panini(d, s) {
  const half = (x, y, a, fill) => {
    let o = P(p`M${x - 60} ${y + 18}L${x + 60} ${y + 18}L${x + 56} ${y + 30}H${x - 56}Z`, '#c7894a') + G(fill(x, y), {});
    o += P(p`M${x - 62} ${y}C${x - 60} ${y - 28} ${x + 60} ${y - 28} ${x + 62} ${y}Z`, d.down([[0, '#e8b46f'], [1, '#c4823d']]));
    for (let i = 0; i < 5; i++) o += L(p`M${x - 48 + i * 22} ${y - 14}l14 12`, '#6a3816', 3.2, {'stroke-opacity': .8});
    return G(o, rot(a, x, y));
  };
  return shadow(d, 122, 192, 90, 12) + half(130, 112, 8, s.fillA) + half(108, 150, -4, s.fillA);
}
function wrap(d, s, r) {
  const piece = (x, y, a) => {
    let o = P(p`M${x - 30} ${y}V${y + 58}Q${x - 30} ${y + 70} ${x - 18} ${y + 70}H${x + 18}Q${x + 30} ${y + 70} ${x + 30} ${y + 58}V${y}Z`, d.lin([[0, '#f6e7c6'], [1, '#c9a46c']])) + E(x - 12, y + 40, 4, 2, '#b98a4e') + E(x + 10, y + 56, 5, 2.2, '#b98a4e');
    o += E(x, y, 31, 22, '#f3e0b6') + E(x, y, 27, 19, '#efe2c4') + L(p`M${x - 22} ${y}a22 16 0 0 1 44 2a17 12 0 0 1 -34 1a12 8 0 0 1 24 0`, '#7ab55c', 5);
    for (const [u, v, c] of [[-14, -8, '#d9b07c'], [10, -10, '#e3bf8c'], [-4, 8, '#d9b07c'], [14, 6, '#cfa06a'], [-16, 6, '#fffaf0'], [4, -2, '#fffaf0']]) o += R(x + u - 4.5, y + v - 3, 9, 6, 2, c);
    return G(o, rot(a, x, y + 30));
  };
  return shadow(d, 122, 196, 90, 12) + piece(86, 112, -12) + piece(156, 124, 10);
}

function box(d, s, r) {
  let o = shadow(d, 122, 192, 94, 12) + R(36, 96, 168, 92, 16, '#fff', {'fill-opacity': .22, stroke: '#fff', 'stroke-opacity': .6, 'stroke-width': 2}) + R(44, 104, 152, 76, 10, '#f3ece2');
  o += L('M100 104V180M150 104V142M150 142H196', '#d8ccbb', 2.4);
  for (let i = 0; i < 6; i++) o += R(52 + (i % 3) * 15, 112 + Math.floor(i / 3) * 30, 13, 13, 2, i % 2 ? '#f2c94c' : '#e9b93a');
  for (let i = 0; i < 7; i++) o += C(112 + (i % 4) * 9 + (i > 3 ? 4 : 0), 116 + (i > 3 ? 12 : 0), 6, i % 2 ? '#8a2c5c' : '#9a3a6a') + C(110 + (i % 4) * 9 + (i > 3 ? 4 : 0), 114 + (i > 3 ? 12 : 0), 1.6, '#fff', {opacity: .4});
  for (let i = 0; i < 5; i++) o += GARNISH.almond(d, 160 + (i % 3) * 12, 116 + Math.floor(i / 3) * 12, 6, 20 + i * 30);
  for (let i = 0; i < 3; i++) o += GARNISH.apple(d, 116 + i * 22, 164, 12, 180);
  return o + R(160, 150, 28, 22, 3, '#e6c48c') + L('M166 156h4M176 156h4M166 164h4M176 164h4', '#b88c4c', 1.5);
}
function beanBag(d, s, r) {
  const cx = 116, T = 66, B = 196, w = 46, col = s.bag;
  let o = shadow(d, cx + 12, B + 3, 76, 10) + P(p`M${cx - w} ${T + 16}H${cx + w}L${cx + w + 4} ${B - 6}Q${cx + w + 4} ${B} ${cx + w - 4} ${B}H${cx - w + 4}Q${cx - w - 4} ${B} ${cx - w - 4} ${B - 6}Z`, glaze(d, col));
  o += P(p`M${cx - w} ${T + 18}L${cx - w + 6} ${T}H${cx + w - 6}L${cx + w} ${T + 18}Z`, dark(col, .18)) + R(cx - w - 6, T + 12, 2 * w + 12, 6, 3, '#c9a24a');
  o += R(cx - w + 4, T + 52, 2 * w - 8, 70, 6, s.label || CREAM) + mark(cx, T + 76, 30, s.markBg || MOCHA, s.markFg || CREAM) + R(cx - 28, T + 98, 56, 5, 2.5, s.band || MOCHA, {opacity: .8}) + R(cx - 18, T + 108, 36, 4, 2, s.band || MOCHA, {opacity: .5});
  if (s.motif === 'moon') o += P(p`M${cx + 26} ${T + 60}a7 7 0 1 0 6 10a5.5 5.5 0 1 1 -6 -10z`, '#f08c2a');
  if (s.motif === 'peaks') o += P(p`M${cx - w + 4} ${T + 52}H${cx + w - 4}V${T + 64}L${cx + 22} ${T + 54}L${cx + 8} ${T + 62}L${cx - 10} ${T + 50}L${cx - w + 4} ${T + 64}Z`, s.band, {opacity: .9});
  o += C(cx + 26, T + 34, 5, dark(col, .25)) + C(cx + 26, T + 34, 2.2, lite(col, .2)) + gloss(cx - w + 6, T + 24, 6, 96, .2);
  for (const [x, y, a] of [[56, 194, 20], [72, 204, -30], [176, 200, 60]]) o += GARNISH.bean(d, x, y, 9, a);
  return o;
}
function cookie(d, s, r) {
  const ck = (x, y, bite) => { let o = C(x, y, 52, d.rad([[0, '#d9a159'], [.8, '#bc7a35'], [1, '#93531f']], .45, .4, .6));
    const oat = []; for (let i = 0; i < 16; i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * 44, t = r() * 6.28; oat.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr, Math.cos(t) * 3.4, Math.sin(t) * 3.4]); } o += dashes(oat, '#ecc68a', 3);
    for (let i = 0; i < 8; i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * 40, px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; o += P(p`M${px} ${py}l5 -4l5 3l-2 6l-7 1z`, '#3b1d0e'); }
    if (bite) o += C(x + 44, y - 30, 16, BG) + C(x + 26, y - 42, 12, BG);
    return o; };
  return shadow(d, 124, 186, 86, 12) + G(ck(148, 116, false), {opacity: .97}) + ck(100, 138, true);
}
function granola(d, s, r) {
  let o = shadow(d, 122, 182, 92, 12) + R(36, 110, 120, 54, 10, d.down([[0, '#d9a964'], [1, '#a86e32']]));
  const gr = [[], []]; for (let i = 0; i < 40; i++) { const t = r() * 6.28; gr[i % 4 ? 0 : 1].push([42 + r() * 108, 116 + r() * 42, Math.cos(t) * 3.4, Math.sin(t) * 3.4]); } o += dashes(gr[0], '#f0d39b', 3.6) + dashes(gr[1], '#7a4520', 3.6);
  o += P(p`M120 102H206V172H120l6 -6l-6 -6l6 -6l-6 -6l6 -6l-6 -6l6 -6l-6 -6l6 -6l-6 -6l6 -6Z`, glaze(d, MOCHA)) + R(150, 118, 44, 38, 4, CREAM) + mark(172, 137, 24, MOCHA, CREAM);
  return o + gloss(126, 106, 74, 5, .25);
}
function fruitCup(d, s, r) {
  const cx = 120, T = 96, B = 196, wt = 50, wb = 38, body = cupPath(cx, T, wt, B, wb, 8);
  let o = shadow(d, cx + 10, B + 3, 74, 9) + P(body, '#fff', {'fill-opacity': .14});
  let fr = ''; const cols = ['#f5a04a', '#b8d66b', '#f6d24a', '#7a2a5a', '#e5334a', '#f5a04a', '#b8d66b'];
  for (let i = 0; i < 18; i++) { const x = cx - 40 + (i % 5) * 20 + r() * 6, y = T + 14 + Math.floor(i / 5) * 24 + r() * 6, c = cols[i % cols.length];
    fr += c === '#7a2a5a' ? C(x, y, 9, c) + C(x - 3, y - 3, 2.4, '#fff', {opacity: .4}) : R(x - 10, y - 10, 20, 19, 4, c, rot(r() * 40 - 20, x, y)) + R(x - 8, y - 9, 14, 5, 2, '#fff', {opacity: .25}); }
  o += G(fr, {'clip-path': d.clip(body)}) + R(cx - wt - 5, T - 9, 2 * wt + 10, 11, 5.5, '#fff', {'fill-opacity': .35, stroke: '#fff', 'stroke-opacity': .7, 'stroke-width': 1.4});
  return o + gloss(cx - wt + 7, T + 10, 6, 70, .35) + R(cx - 30, T + 42, 60, 22, 4, CREAM, {opacity: .92}) + mark(cx, T + 53, 16, MOCHA, CREAM);
}
function chips(d, s, r) {
  let o = shadow(d, 120, 196, 90, 11) + P(p`M64 70l6 -6l6 6l6 -6l6 6l6 -6l6 6l6 -6l6 6l6 -6l6 6l6 -6l6 6l6 -6l6 6l6 -6l6 6V178l-6 6l-6 -6l-6 6l-6 -6l-6 6l-6 -6l-6 6l-6 -6l-6 6l-6 -6l-6 6l-6 -6l-6 6l-6 -6l-6 6l-6 -6Z`, glaze(d, '#f2e6d4'));
  o += R(64, 100, 102, 44, 0, MOCHA) + mark(115, 122, 30, CREAM, MOCHA) + gloss(70, 76, 6, 96, .4) + L('M84 158q30 -8 64 0', '#d0b48a', 3);
  for (const [x, y, a] of [[150, 176, -20], [178, 168, 30], [166, 192, 10], [96, 194, -8]]) o += G(E(x, y, 20, 13, d.rad([[0, '#f7d488'], [1, '#d99a3e']])) + L(p`M${x - 14} ${y}q14 -8 28 0`, '#c4822e', 1.4, {'stroke-opacity': .7}), rot(a, x, y));
  return o;
}

// ---- Menu items: one hand-written row per item_id (vessel, liquid, top, toppings and garnish; or the food shape) ----
const lay = (...l) => l.map(([c, h, x]) => ({c, h, ...x}));
const ITEMS = {
  'itm-drip': {draw: ceramicMug, mug: '#f1e9dd', inside: '#d9cdbd', layers: lay(['#3a1e0f']), alt: 'Drip coffee: a white diner mug filled with hot black coffee, steam rising'},
  'itm-drip-decaf': {draw: paperCup, sticker: '#ee8a2b', moon: true, alt: 'Decaf drip coffee in a paper to-go cup with a lid, a kraft sleeve with a crescent moon and an orange decaf dot on the lid'},
  'itm-dark-roast': {draw: ceramicMug, mug: '#3d3331', dip: '#c5a483', dots: ['#c9b8a8', 22], inside: '#2a2220', layers: lay(['#1f100a']), alt: 'Dark roast coffee in a speckled charcoal stoneware mug, the coffee nearly black'},
  'itm-cafe-au-lait': {draw: bowlCup, cup: '#f3ece2', band: MOCHA, layers: lay(['#b98a5f']), alt: 'Cafe au lait in a wide footed bowl with a brown stripe, filled with milky coffee'},
  'itm-cold-brew': {draw: iced, cup: 'tumbler', layers: lay(['#3b1d0e', 0, {lift: .15, deep: .25}]), straw: [MOCHA], alt: 'Cold brew: a tall glass of dark coffee over large ice cubes with a brown straw'},
  'itm-cold-brew-honey': {draw: iced, cup: 'tumbler', layers: lay(['#3b1d0e', 0, {lift: .15, deep: .25}]), ribbons: '#f2e3cc', cap: ['#efd9b8', 12], ice: 4, straw: ['#e0a73c'], front: [['dipper', 160, 196, 26, -20]], alt: 'Honey cream cold brew: dark cold brew in a tall glass with ribbons of cream, a cap of honey cream and a honey dipper beside it'},
  'itm-nitro': {draw: pint, alt: 'Nitro cold brew in a pint glass: a cascading dark body under a thick tan head of foam'},
  'itm-coconut-cold-brew': {draw: iced, layers: lay(['#f4ece0', 30, {lift: .1, deep: .05}], ['#4a2715', 0, {deep: .25}]), straw: ['#f5ebde'], front: [['coconut', 176, 194, 34]], alt: 'Coconut cold brew: cold brew under a layer of coconut milk in a clear cup with ice, half a coconut beside it'},
  'itm-espresso': {draw: cupSaucer, cw: 42, ch: 44, sy: 176, cup: '#f3ece2', top: 'crema', zoom: 1.2, front: [['spoon', 160, 184, 30, 10]], alt: 'Espresso: a small white demitasse on a saucer, the dark shot topped with golden crema, a spoon on the saucer'},
  'itm-americano': {draw: glassMug, layers: lay(['#c48a52', 5, {flat: true}], ['#2b150a', 0, {lift: .12, deep: .15}]), top: 'crema', steam: true, alt: 'Americano: a clear glass mug of dark, clear coffee with a thin layer of crema'},
  'itm-latte': {draw: glassMug, layers: lay([FOAM, 16, {lift: 0, deep: .04}], ['#c7956a', 0, {lift: .12, deep: .3}]), art: 'rosetta', alt: 'Latte in a clear glass mug: pale coffee under steamed-milk foam with a leaf poured on top'},
  'itm-latte-iced': {draw: iced, layers: lay(['#f1e5d4', 0, {lift: .1, deep: .12}]), marble: '#6e3d1f', straw: [MOCHA], alt: 'Iced latte: milk swirled with espresso over ice in a clear cup with a straw'},
  'itm-cappuccino': {draw: cupSaucer, cw: 60, ch: 54, cup: '#f6f0e7', band: [MOCHA, 4, 4], saucer: '#f3ece2', dome: 28, dust: [['#5a2d14', 26]], zoom: 1.04, alt: 'Cappuccino: a wide white cup with a brown rim band on a saucer, under a tall dome of milk foam dusted with cocoa'},
  'itm-flat-white': {draw: cupSaucer, cw: 50, ch: 48, sy: 182, cup: '#f3ece2', band: ['#c9a27a', 10, 3], surf: '#b98256', art: 'tulip', zoom: 1.16, alt: 'Flat white: a small white cup with a tan band on a saucer, a thin glossy layer of milk with a tulip poured in it'},
  'itm-cortado': {draw: gibraltar, layers: lay(['#efe1cb', 8, {lift: 0, deep: .02}], ['#c59265', 30, {deep: .15}], ['#3a1d0e', 0, {deep: .15}]), surf: '#efe1cb', alt: 'Cortado: a short glass on a saucer, half espresso and half steamed milk'},
  'itm-mocha': {draw: glassMug, whip: true, layers: lay(['#6b3820', 0, {lift: .1, deep: .3}]), drizzle: ['#3a1a0b', 'zig'], bits: [['#2d140a', 12, 'curl']], alt: 'Mocha in a clear glass mug: chocolate-brown coffee under whipped cream with mocha drizzle and chocolate curls'},
  'itm-mocha-iced': {draw: iced, whip: true, whipH: 40, layers: lay(['#8a5636', 0, {lift: .12, deep: .28}]), drizzle: ['#3a1a0b', 'zig'], straw: [MOCHA], alt: 'Iced mocha: chocolate milk and espresso over ice in a clear cup, topped with whipped cream and mocha drizzle'},
  'itm-caramel-latte': {draw: glassMug, layers: lay([FOAM, 14, {lift: 0, deep: .04}], ['#c28a55', 0, {lift: .12, deep: .3}]), streaks: '#d98b26', lattice: '#d98b26', alt: 'Caramel latte in a clear glass mug: caramel sauce streaks down the glass and a caramel lattice on the foam'},
  'itm-honey-oat-latte': {draw: iced, layers: lay(['#e2c592', 0, {lift: .1, deep: .18}]), marble: '#e0a73c', straw: ['#f5ebde'], front: [['dipper', 166, 198, 24, -25]], alt: 'Iced honey oat latte: pale gold coffee and oat milk over ice with honey streaks, a honey dipper beside the cup'},
  'itm-chai-hot': {draw: glassMug, layers: lay([FOAM, 14, {lift: 0, deep: .04}], ['#c98652', 0, {lift: .12, deep: .3}]), dust: [['#8a4a20', 30]], front: [['cinnamon', 170, 206, 48, -10], ['anise', 62, 208, 13]], alt: 'Chai latte in a clear glass mug: spiced orange-tan milk under foam dusted with cinnamon, a cinnamon stick and star anise beside it'},
  'itm-chai-iced': {draw: iced, layers: lay(['#d39a63', 0, {lift: .12, deep: .25}]), marble: '#f6eadb', straw: [MOCHA], inside: [['cinnamon', 92, 120, 70, 80]], alt: 'Iced chai latte: spiced chai and milk over ice in a clear cup, with a cinnamon stick standing in the drink'},
  'itm-dirty-chai': {draw: glassMug, layers: lay([FOAM, 10, {lift: 0, deep: .04}], ['#3a1d0e', 10, {wave: 3}], ['#c08350', 0, {lift: .1, deep: .3}]), surf: FOAM, dust: [['#8a4a20', 16]], float: [['bean', 112, 85, 4.6, 30]], front: [['bean', 60, 208, 8, 20], ['bean', 76, 214, 8, -40], ['bean', 172, 210, 8, 70]], alt: 'Dirty chai in a clear glass mug: chai latte with a dark layer of espresso under the foam, coffee beans beside it'},
  'itm-apple-chai': {draw: ceramicMug, mug: '#f1e9dd', band: ['#b8432f', 40, 12], inside: '#ddd0bf', layers: lay(['#d6a26a']), top: 'foam', surf: '#f3dcc0', dust: [['#8a4a20', 26]], front: [['apple', 70, 206, 20, 0], ['cinnamon', 168, 208, 46, 15]], alt: 'Spiced apple chai in a white mug with a red band: foamed chai dusted with cinnamon, an apple slice and a cinnamon stick beside it'},
  'itm-tea-hot': {draw: cupSaucer, cw: 58, ch: 40, sy: 182, zoom: 1.06, cup: '#f7f1e8', band: [MOCHA, 6, 5], layers: lay(['#a8571c']), top: 'clear', steam: true, front: [['tagl', 72, 146, 30]], alt: 'Hot black tea in a white porcelain teacup on a saucer, amber tea with a tea-bag tag hanging over the rim'},
  'itm-tea-green': {draw: yunomi, front: [['leaf', 52, 206, 30, -18], ['leaf', 160, 210, 26, 12]], alt: 'Green tea in a handleless celadon cup, pale green-gold tea with two tea leaves beside it'},
  'itm-tea-herbal': {draw: glassMug, layers: lay(['#e2b54a', 0, {lift: .2, deep: .12}]), top: 'clear', steam: true, float: [['chamomile', 92, 84, 12], ['chamomile', 120, 88, 10]], front: [['mint', 156, 206, 26, -15], ['mint', 158, 210, 22, 25]], alt: 'Chamomile mint tea in a clear glass mug, golden tea with chamomile flowers floating on it and mint leaves beside it'},
  'itm-tea-iced': {draw: iced, cup: 'tumbler', layers: lay(['#9b4a17', 0, {lift: .25, deep: .2}]), straw: ['#f5ebde', MOCHA], behind: [['lemon', 76, 76, 20]], alt: 'Iced black tea: amber tea over ice in a tall glass with a lemon wheel on the rim and a striped straw'},
  'itm-matcha-latte': {draw: glassMug, layers: lay(['#eef3dc', 14, {lift: 0, deep: .04}], ['#86ad52', 0, {lift: .12, deep: .3}]), surf: '#8fb85a', art: 'heart', artCol: '#f7f9ec', front: [['whisk', 184, 186, 26]], alt: 'Matcha latte in a clear glass mug: bright green tea and milk under foam with a heart, a bamboo whisk beside it'},
  'itm-cooler-berry': {draw: iced, cup: 'tumbler', layers: lay(['#c6305f', 0, {lift: .2, deep: .25}]), inside: [['raspberry', 96, 150, 7], ['blueberry', 130, 126, 5], ['raspberry', 126, 170, 6]], straw: ['#f5ebde'], behind: [['hibiscus', 78, 74, 19]], alt: 'Berry hibiscus cooler: deep pink drink over ice in a tall glass with raspberries and blueberries, a hibiscus flower on the rim'},
  'itm-refresher-berry': {draw: iced, lid: true, fill: 18, top: 'froth', layers: lay(['#f4b6c8', 8, {lift: .2, deep: 0, wave: 1.5}], ['#b8325d', 0, {lift: .15, deep: .25}]), inside: [['blackberry', 100, 136, 7], ['blackberry', 132, 160, 6.5], ['blackberry', 108, 176, 6]], straw: [CREAM, MOCHA], alt: 'Berry hibiscus drink over ice: a lidded to-go cup of magenta juice with a pale froth, blackberries and a striped cream straw'},
  'itm-cooler-mango': {draw: iced, cup: 'tumbler', layers: lay(['#f2a22e', 0, {lift: .25, deep: .2}]), inside: [['mango', 98, 140, 14, 15], ['mango', 132, 168, 13, -20], ['mango', 110, 178, 12, 40]], straw: ['#f5ebde', '#f2a22e'], behind: [['mangoslice', 80, 72, 18, -25]], alt: 'Mango ginger cooler: golden drink over ice in a tall glass with cubes of mango, a mango slice on the rim and a striped straw'},
  'itm-lemonade': {draw: iced, cup: 'jar', layers: lay(['#f6df74', 0, {lift: .3, deep: .15}]), inside: [['lemon', 98, 150, 15], ['lemon', 134, 176, 13]], straw: ['#f5ebde', '#e0a73c'], behind: [['lemon', 156, 70, 18]], alt: 'Lemonade in a glass jar: pale yellow lemonade with lemon wheels and ice, a lemon wheel on the rim and a striped paper straw'},
  'itm-watermelon-cooler': {draw: iced, layers: lay(['#ef6170', 0, {lift: .2, deep: .25}]), inside: [['mint', 92, 140, 22, -30], ['mint', 120, 168, 20, 20]], straw: ['#3d8a39'], behind: [['watermelon', 76, 64, 24, -30]], alt: 'Watermelon mint cooler: pink-red drink over ice with mint leaves, a watermelon wedge on the rim and a green straw'},
  'itm-blended-mocha': {draw: blended, dome: true, layers: lay(['#93603f', 0, {lift: .15, deep: .25}]), drizzle: ['#3a1a0b', 'zig'], bits: [['#2d140a', 10, 'chip']], streaks: '#4a2412', straw: CREAM, alt: 'Mocha blended: a frosty chocolate-coffee drink in a cup with a clear dome lid over whipped cream with mocha drizzle and chips'},
  'itm-blended-caramel': {draw: blended, dome: true, layers: lay(['#cfa676', 0, {lift: .15, deep: .22}]), drizzle: ['#d98b26', 'lattice'], streaks: '#d98b26', straw: '#e0a73c', alt: 'Caramel blended: a frosty caramel-coffee drink with caramel streaks down the cup, whipped cream and a caramel lattice under a clear dome lid'},
  'itm-blended-strawberry': {draw: blended, layers: lay(['#f3a7b9', 0, {lift: .15, deep: .2}]), streaks: '#d7263d', straw: '#d7263d', bits: [['#ffd1dc', 10, 'sprinkle']], front: [['strawberry', 172, 196, 15, 10]], alt: 'Strawberry cream blended: a thick pink drink with strawberry swirls, whipped cream on top and a fresh strawberry beside the cup'},
  'itm-lavender-latte': {draw: glassMug, layers: lay(['#ece2f1', 14, {lift: 0, deep: .04}], ['#c4946a', 0, {lift: .12, deep: .3}]), surf: '#e6d9ee', swirl: '#e0a73c', float: [['lavender', 82, 74, 52, -12]], front: [['lavender', 150, 210, 46, -20]], alt: 'Lavender honey latte in a clear glass mug: lavender-tinted foam with a honey swirl and a sprig of lavender laid across the top'},
  'itm-cardamom-mocha': {draw: glassMug, whip: true, layers: lay(['#6e3a20', 0, {lift: .1, deep: .3}]), bits: [['#e8862a', 9, 'curl'], ['#2d140a', 8, 'chip']], front: [['orangeslice', 168, 200, 24, -20], ['pod', 62, 210, 9, 20], ['pod', 80, 215, 9, -30]], alt: 'Orange cardamom mocha in a clear glass mug: chocolate coffee under whipped cream with candied orange curls, an orange slice and cardamom pods beside it'},
  'itm-honey-almond-latte': {draw: paperCup, sleeve: '#d9a8b3', markBg: CREAM, blossoms: [[22, 140], [40, 158], [64, 146]], front: [['almond', 172, 204, 10, 30], ['almond', 188, 196, 9, -20], ['almond', 62, 206, 10, 60]], alt: 'Honey almond latte in a spring paper cup with a blossom-print sleeve, sliced almonds beside it'},
  'itm-maple-pecan-latte': {draw: glassMug, layers: lay([FOAM, 14, {lift: 0, deep: .04}], ['#b67d47', 0, {lift: .12, deep: .3}]), swirl: '#9a4d1a', float: [['pecan', 98, 72, 8, -20], ['pecan', 120, 78, 8, 25]], front: [['maple', 64, 202, 15, -20], ['pecan', 168, 210, 9, 10]], alt: 'Maple pecan latte in a clear glass mug: foam with a maple swirl and pecan halves, an autumn maple leaf beside the mug'},
  'itm-gingerbread-oat-latte': {draw: ceramicMug, mug: '#8f2d2d', dots: ['#f5ebde', 14, 'flake'], inside: '#5c1d1d', layers: lay(['#c99b6c']), top: 'foam', surf: '#efdcc4', dust: [['#7a3e16', 20]], front: [['gingerbread', 172, 186, 30, 12], ['holly', 64, 208, 12]], alt: 'Gingerbread oat latte in a cranberry holiday mug with snowflakes: spiced foam dusted with nutmeg, a gingerbread cookie leaning on the mug'},
  // Food
  'itm-croissant': {draw: croissant, alt: 'Butter croissant, golden and flaky with curved tips'},
  'itm-choc-croissant': {draw: painChoc, alt: 'Chocolate croissant: a rectangular laminated pastry behind a cut half that shows two bars of dark chocolate in its layers'},
  'itm-muffin': {draw: muffin, alt: 'Blueberry muffin with a domed golden top full of blueberries, in a pleated paper liner'},
  'itm-scone': {draw: scone, alt: 'Cranberry orange scone: a triangular wedge with cranberries and orange zest under a white glaze drizzle'},
  'itm-banana-bread': {draw: loafSlice, alt: 'Banana walnut bread: a loaf with its cut end showing and a thick slice in front, walnut pieces in the crumb'},
  'itm-cinnamon-roll': {draw: cinnamonRoll, alt: 'Cinnamon roll with a cinnamon swirl and white icing drizzled over it'},
  'itm-bagel': {draw: bagel, alt: 'Everything bagel, golden brown and covered in sesame, poppy seeds and onion flakes'},
  'itm-egg-sandwich': {draw: eggSandwich, alt: 'Egg and cheddar sandwich on a toasted English muffin, melted cheddar draping over the egg'},
  'itm-bacon-biscuit': {draw: biscuit, alt: 'Bacon and egg biscuit: a flaky biscuit with egg and wavy strips of bacon'},
  'itm-egg-cups': {draw: eggBites, alt: 'Spinach feta egg cups: two golden egg bites flecked with spinach and feta on a paper tray'},
  'itm-oatmeal': {draw: oatmeal, alt: 'Steel-cut oatmeal in a paper bowl with a few blueberries and a wooden spoon'},
  'itm-burrito': {draw: burrito, alt: 'Breakfast burrito cut in half, showing egg, potato and peppers, wrapped in paper'},
  'itm-turkey-pesto': {draw: panini, fillA: (x, y) => R(x - 58, y + 2, 116, 8, 3, '#e3b8a2') + L(p`M${x - 58} ${y + 12}q14 6 29 0t29 0t29 0t29 0`, '#4f8a33', 5) + R(x - 56, y + 14, 112, 5, 2, '#f6edd8'), alt: 'Turkey pesto panini: two pressed halves with grill marks, sliced turkey and green pesto inside'},
  'itm-chicken-wrap': {draw: wrap, alt: 'Chicken caesar wrap cut into two halves, showing chicken, romaine and parmesan inside the tortilla'},
  'itm-caprese': {draw: panini, fillA: (x, y) => { let o = R(x - 56, y + 6, 112, 9, 3, '#fbf5e6'); for (let i = 0; i < 4; i++) o += E(x - 42 + i * 28, y + 6, 14, 6, '#d8402f'); return o + GARNISH.leaf(null, x - 64, y + 4, 18, 200) + GARNISH.leaf(null, x + 50, y + 8, 18, -20); }, alt: 'Tomato mozzarella panini: pressed halves with grill marks, red tomato slices, white mozzarella and basil leaves'},
  'itm-protein-box': {draw: box, alt: 'Cheese, fruit and nut box: cheese cubes, grapes, almonds, apple slices and crackers in a clear tray'},
  'itm-beans-house': {draw: beanBag, bag: '#c19a6b', alt: 'House blend beans: a kraft coffee bag with a cream label and the Mochadillo cup, beans spilled in front'},
  'itm-beans-dark': {draw: beanBag, bag: '#2a2422', band: '#b8734a', label: '#3a3330', markBg: '#b8734a', markFg: '#2a2422', alt: 'Dark roast beans: a black coffee bag with a copper label band, beans spilled in front'},
  'itm-beans-decaf': {draw: beanBag, bag: '#f0e4d2', band: '#ee8a2b', motif: 'moon', alt: 'Decaf beans: a cream coffee bag with an orange band and a crescent moon, beans spilled in front'},
  'itm-beans-single': {draw: beanBag, bag: '#3f6b63', band: '#3f6b63', motif: 'peaks', label: '#f3efe6', alt: 'Single-origin beans: a teal coffee bag with mountain peaks on its label, beans spilled in front'},
  'itm-cookie': {draw: cookie, alt: 'Oat chocolate cookies: two chewy cookies with chocolate chunks, one with a bite taken'},
  'itm-granola-bar': {draw: granola, alt: 'Granola bar, oats and nuts pressed together, half out of its brown wrapper'},
  'itm-fruit-cup': {draw: fruitCup, alt: 'Fruit cup: melon, pineapple, grapes and strawberries in a clear lidded cup'},
  'itm-chips': {draw: chips, alt: 'Kettle chips: a crinkled snack bag with golden chips spilled in front'},
};

// ---- Menu categories: a picture of its own for each (none repeats an item's picture) ----
const scaled = (svg, x, y, s) => G(svg, place(x, y, s));
function catBrewed(d) {
  const cx = 120, bulb = p`M${cx - 22} 128C${cx - 22} 140 ${cx - 58} 146 ${cx - 58} 174C${cx - 58} 198 ${cx - 36} 204 ${cx} 204C${cx + 36} 204 ${cx + 58} 198 ${cx + 58} 174C${cx + 58} 146 ${cx + 22} 140 ${cx + 22} 128Z`;
  let o = shadow(d, cx + 10, 206, 74, 10) + P(bulb, '#fff', {'fill-opacity': .12}) + G(R(cx - 60, 160, 120, 46, 0, d.down([[0, '#6a3a1c'], [1, '#2a1409']])) + E(cx, 160, 60, 6, '#9a6238'), {'clip-path': d.clip(bulb)});
  o += P(bulb, 'none', {stroke: '#fff', 'stroke-opacity': .5, 'stroke-width': 1.8}) + gloss(cx - 46, 162, 5, 28, .35) + R(cx - 26, 126, 52, 15, 5, glaze(d, '#a3693b')) + L(p`M${cx - 26} 133.5H${cx + 26}`, '#5e3518', 1.6);
  o += L(p`M${cx + 40} 88c22 0 22 24 -2 26`, dark(CREAM, .2), 8) + P(p`M${cx - 46} 82H${cx + 46}L${cx + 20} 124H${cx - 20}Z`, glaze(d, '#efe5d8')) + R(cx - 52, 76, 104, 10, 5, lite(CREAM, .35));
  for (let i = -2; i <= 2; i++) o += L(p`M${cx + i * 14} 90L${cx + i * 6} 118`, '#cdbfae', 1.4);
  return o + steam(cx, 64, 2, 34);
}
function catColdBrew(d, r) {
  const bx = 92, bottle = p`M${bx - 11} 62H${bx + 11}V92C${bx + 11} 104 ${bx + 34} 108 ${bx + 34} 126V196Q${bx + 34} 204 ${bx + 26} 204H${bx - 26}Q${bx - 34} 204 ${bx - 34} 196V126C${bx - 34} 108 ${bx - 11} 104 ${bx - 11} 92Z`;
  let o = shadow(d, 130, 206, 92, 10) + P(bottle, '#fff', {'fill-opacity': .12}) + G(R(bx - 40, 98, 80, 110, 0, d.down([[0, '#4a250f'], [1, '#1e0e06']])), {'clip-path': d.clip(bottle)});
  o += P(bottle, 'none', {stroke: '#fff', 'stroke-opacity': .5, 'stroke-width': 1.8}) + R(bx - 34, 140, 68, 36, 3, CREAM) + mark(bx, 158, 24, MOCHA, CREAM) + gloss(bx - 28, 112, 5, 76, .3);
  o += R(bx - 13, 50, 26, 14, 5, '#f3ece2') + L(p`M${bx - 13} 60L${bx - 20} 82M${bx + 13} 60L${bx + 20} 82`, '#b9b2a8', 2);
  return o + scaled(iced(d, {cup: 'short', layers: lay(['#3b1d0e', 0, {lift: .15, deep: .25}]), ice: 2, top: 'clear'}, r), 92, 66, .62);
}
function catEspresso(d, r) {
  let o = shadow(d, 128, 132, 98, 90, .5) + C(120, 120, 90, lite(CREAM, .35)) + C(120, 121, 86, d.rad([[0, '#fbf6ef'], [1, '#e3d6c4']])) + C(120, 121, 64, dark(CREAM, .07));
  o += R(170, 108, 40, 24, 12, glaze(d, '#f3ece2')) + C(120, 120, 60, d.rad([[0, '#ffffff'], [1, '#e7dccc']], .4, .35, .7)) + C(120, 120, 51, d.rad([[0, '#d0a172'], [.8, '#b07a4a'], [1, '#8a5530']], .45, .4, .6));
  o += latteArt('rosetta', 120, 124, 30, 1, '#fffaf2', '#b98256');
  for (const [x, y, a] of [[48, 196, 30], [64, 206, -20], [186, 198, 60], [200, 182, 10]]) o += GARNISH.bean(d, x, y, 9, a);
  return o;
}
function catChai(d, r) {
  const cx = 116, T = 104, B = 194, body = p`M${cx - 48} ${T}L${cx - 34} ${B - 6}Q${cx - 33} ${B} ${cx - 26} ${B}H${cx + 26}Q${cx + 33} ${B} ${cx + 34} ${B - 6}L${cx + 48} ${T}Z`;
  let o = shadow(d, cx + 10, B + 4, 76, 10) + P(body, glaze(d, '#b5603a')) + L(p`M${cx - 44} ${T + 26}H${cx + 44}`, '#8e4426', 2, {'stroke-opacity': .6});
  o += E(cx, T, 48, 10, '#c97a52') + E(cx, T + 2, 43, 8, d.rad([[0, '#ecd2b0'], [1, '#c58a55']], .4, .35, .7));
  for (let i = 0; i < 18; i++) { const a = i * 2.39996, rr = Math.sqrt((i + .5) / 18) * .85; o += C(cx + Math.cos(a) * 40 * rr, T + 2 + Math.sin(a) * 7 * rr, 1.1, '#8a4a20', {opacity: .8}); }
  return o + steam(cx, T - 12) + garnish(d, [['cinnamon', 176, 190, 52, -24], ['cinnamon', 182, 204, 46, -6], ['anise', 54, 196, 15], ['pod', 70, 214, 8, 30], ['pod', 186, 172, 7, 60]]);
}
function catTea(d) {
  const col = '#f3ece2';
  let o = shadow(d, 126, 202, 92, 10) + L('M150 120c30 -8 34 46 4 52', dark(col, .2), 9) + P('M62 150C52 136 40 120 30 104C42 104 54 116 66 128Z', glaze(d, col));
  o += E(104, 156, 58, 46, glaze(d, col)) + R(46, 150, 116, 10, 0, MOCHA, {opacity: .85}) + E(104, 112, 34, 9, lite(col, .2)) + E(104, 108, 26, 7, dark(col, .08)) + C(104, 98, 7, MOCHA) + gloss(62, 128, 6, 40, .3);
  o += E(178, 196, 38, 8, dark(col, .25)) + E(178, 193, 38, 7, col) + P('M152 172C152 190 164 198 178 198C192 198 204 190 204 172Z', glaze(d, col)) + E(178, 172, 26, 5.5, lite(col, .3)) + E(178, 173, 22, 4.5, '#a8571c');
  return o + steam(178, 160, 1, 28);
}
function catRefresher(d, r) {
  const cx = 112, T = 70, B = 202, body = p`M${cx - 44} ${T}C${cx - 50} ${T + 40} ${cx - 54} ${B - 30} ${cx - 46} ${B}H${cx + 46}C${cx + 54} ${B - 30} ${cx + 50} ${T + 40} ${cx + 44} ${T}Z`;
  let o = shadow(d, cx + 12, B + 3, 80, 10) + L(p`M${cx + 44} ${T + 20}C${cx + 84} ${T + 16} ${cx + 84} ${B - 50} ${cx + 48} ${B - 40}`, '#fff', 9, {'stroke-opacity': .3}) + P(body, '#fff', {'fill-opacity': .1});
  let inside = garnish(d, [['lemon', cx - 18, 128, 15], ['raspberry', cx + 18, 150, 7], ['lemon', cx + 10, 176, 14], ['blueberry', cx - 22, 170, 5]]);
  for (let i = 0; i < 3; i++) inside += cube(cx - 20 + i * 22, 104 + (i % 2) * 18, 22, r() * 40 - 20);
  o += liquid(d, body, cx - 56, cx + 56, T + 20, B, lay(['#e95a7e', 0, {lift: .25, deep: .25}]), inside) + E(cx, T + 20, 46, 6, '#f39ab0');
  o += P(p`M${cx - 44} ${T}Q${cx - 60} ${T - 6} ${cx - 58} ${T + 10}`, 'none', {stroke: '#fff', 'stroke-opacity': .55, 'stroke-width': 2}) + E(cx, T, 44, 6, 'none', {stroke: '#fff', 'stroke-opacity': .55, 'stroke-width': 1.8});
  return o + gloss(cx - 40, T + 30, 6, 90, .3) + GARNISH.mint(d, 150, 206, 24, -10);
}
function catBlended(d, r) {
  const a = blended(d, {dome: true, frost: 12, layers: lay(['#93603f', 0, {lift: .15, deep: .25}]), drizzle: ['#3a1a0b', 'zig'], straw: CREAM}, r);
  const b = blended(d, {frost: 12, layers: lay(['#f3a7b9', 0, {lift: .15, deep: .2}]), streaks: '#d7263d', straw: '#d7263d', bits: [['#ffd1dc', 8, 'sprinkle']]}, r);
  return scaled(a, -2, 30, .82) + scaled(b, 66, 46, .8);
}
const catBakery = (d, r) => scaled(muffin(d, {}, r), 52, 10, .72) + scaled(croissant(d, {}, r), 4, 66, .66);
const catBreakfast = (d, r) => scaled(eggBites(d, {}, r), 70, 70, .62) + scaled(eggSandwich(d, {}, r), -4, 6, .74);
function catLunch(d, r) {
  let o = shadow(d, 150, 200, 64, 9) + P('M114 92H190L196 202H108Z', glaze(d, '#c9a173')) + P('M114 92l6 -8l6 8l6 -8l6 8l6 -8l6 8l6 -8l6 8l6 -8l6 8l6 -8l6 8Z', '#b88e5f') + mark(152, 150, 28, MOCHA, CREAM);
  return o + scaled(panini(d, {fillA: ITEMS['itm-turkey-pesto'].fillA}, r), -12, 70, .62);
}
function catBeans(d, r) {
  const sack = 'M54 112C46 150 50 190 66 202H174C190 190 194 150 186 112Z';
  let o = shadow(d, 124, 206, 88, 10) + P(sack, glaze(d, '#c8a57a'));
  for (let i = 0; i < 9; i++) o += L(p`M${60 + i * 15} 116Q${58 + i * 15} 160 ${66 + i * 13} 200`, '#a5825a', 1, {'stroke-opacity': .5});
  o += E(120, 112, 70, 18, '#b48e62') + E(120, 110, 62, 14, '#3a1d0d');
  const beans = []; for (let i = 0; i < 26; i++) { const a = i * 2.39996, rr = Math.sqrt((i + .5) / 26); beans.push([120 + Math.cos(a) * 56 * rr, 106 + Math.sin(a) * 11 * rr - (1 - rr) * 14, (i * 47) % 180]); }
  o += beanMarks(beans.map(([x, y, a]) => [x, y, a * Math.PI / 180]), '#5a3018', 7.5);
  for (const [x, y, a] of [[50, 206, 30], [196, 200, -40], [180, 214, 80]]) o += GARNISH.bean(d, x, y, 8.5, a);
  return o + L('M54 112Q120 136 186 112', '#9c784e', 3);
}
const catSnack = (d, r) => scaled(chips(d, {}, r), 34, 8, .72) + scaled(cookie(d, {}, r), -12, 84, .62);
const CATEGORIES = {
  brewed: [catBrewed, 'Brewed coffee: a pour-over dripper on a glass server of coffee, steam rising'],
  cold_brew: [catColdBrew, 'Cold brew: a swing-top bottle of cold brew coffee beside a short glass on ice'],
  espresso: [catEspresso, 'Espresso drinks: a cup on its saucer seen from above, a leaf poured in the foam, coffee beans around it'],
  chai: [catChai, 'Chai: a terracotta cup of foamed chai with cinnamon sticks, star anise and cardamom pods'],
  tea: [catTea, 'Tea: a cream teapot with a brown band and a small cup of amber tea'],
  refresher: [catRefresher, 'Coolers and lemonade: a glass pitcher of pink cooler with lemon wheels, berries and ice'],
  blended: [catBlended, 'Blended drinks: a mocha blended drink with a dome lid and a pink strawberry blended drink'],
  bakery: [catBakery, 'Bakery: a blueberry muffin and a butter croissant'],
  breakfast: [catBreakfast, 'Breakfast: an egg and cheddar sandwich with two egg bites'],
  lunch: [catLunch, 'Lunch: a brown paper lunch bag with a pressed panini in front'],
  beans: [catBeans, 'Coffee beans: an open burlap sack full of roasted beans, a few spilled in front'],
  snack: [catSnack, 'Snacks: a bag of kettle chips and an oat chocolate cookie'],
};

// ---- Reward tiers and the birthday reward (a gold rim marks a reward) ----
const rim = () => C(120, 120, 114, 'none', {stroke: GOLD, 'stroke-width': 3.2, 'stroke-opacity': .9}) + C(120, 120, 108.5, 'none', {stroke: GOLD, 'stroke-width': 1, 'stroke-opacity': .5});
function syrup(d) {
  let o = shadow(d, 112, 204, 50, 8) + R(76, 96, 52, 106, 12, d.lin([[0, '#f6c76a'], [.4, '#d98b26'], [1, '#8f5212']])) + R(80, 128, 44, 42, 4, CREAM) + mark(102, 149, 22, MOCHA, CREAM);
  o += R(92, 80, 20, 18, 3, '#3a3030') + R(98, 52, 8, 30, 2, '#2a2222') + R(84, 44, 40, 11, 5, '#3a3030') + L('M124 49h22v8', '#3a3030', 6) + gloss(82, 104, 5, 84, .35);
  return o + scaled(gibraltar(d, {layers: lay(['#c48a52', 6, {flat: true}], ['#2b150a', 0, {deep: .1}]), top: 'crema'}), 96, 64, .58);
}
function cupcake(d, r) {
  let o = shadow(d, 122, 204, 66, 9) + P('M76 146L88 202H152L164 146Z', d.lin([[0, '#f6c9d4'], [1, '#d98ea2']]));
  for (let i = 0; i < 9; i++) o += L(p`M${79 + i * 10.6} 148L${90 + i * 7.8} 200`, '#c47488', 1.4, {'stroke-opacity': .6});
  o += P('M66 150C56 132 72 112 92 116C96 96 144 96 148 116C168 112 184 132 174 150C140 160 100 160 66 150Z', d.rad([[0, '#fff8f2'], [1, '#e9d4c4']], .4, .35, .75)) + P('M84 120C92 102 148 102 156 120C140 112 100 112 84 120Z', '#f3e2d6');
  const sp = [[], [], [], []]; for (let i = 0; i < 18; i++) { const t = r() * 6.28; sp[i % 4].push([72 + r() * 96, 112 + r() * 36, Math.cos(t) * 3, Math.sin(t) * 3]); } ['#e5334a', '#f6c142', '#3d8ad8', '#3f9a4a'].forEach((c, k) => { o += dashes(sp[k], c, 2.2); });
  o += R(116, 66, 8, 36, 3, '#f5ebde') + L('M116 74l8 -4M116 84l8 -4M116 94l8 -4', '#e5334a', 2) + P('M120 44C112 54 114 64 120 66C126 64 128 54 120 44Z', '#f6b73c') + P('M120 52C117 57 118 62 120 63C122 62 123 57 120 52Z', '#fff2c4');
  const cf = [[], [], [], []]; for (let i = 0; i < 14; i++) { const a = r() * 6.28, rr = 70 + r() * 30, x = 120 + Math.cos(a) * rr, y = 120 + Math.sin(a) * rr * .8, t = r() * 6.28; if (y <= 200) cf[i % 4].push([x, y, Math.cos(t) * 3, Math.sin(t) * 3]); } ['#e5334a', '#f6c142', '#3d8ad8', '#f5ebde'].forEach((c, k) => { o += dashes(cf[k], c, 3); });
  return o;
}
const REWARDS = {
  'tier-50': [(d, r) => syrup(d), 'Reward for 50 points: an add-on, a bottle of syrup with a pump and a shot of espresso', '50'],
  'tier-150': [(d, r) => scaled(ceramicMug(d, ITEMS['itm-drip'], r), -8, 6, .74) + scaled(croissant(d, {}, r), 74, 80, .56), 'Reward for 150 points: a classic, a mug of drip coffee with a butter croissant', '150'],
  'tier-300': [(d, r) => scaled(iced(d, {...ITEMS['itm-chai-iced'], ice: 3}, r), 76, 38, .64) + scaled(glassMug(d, ITEMS['itm-mocha'], r), -6, 34, .76), 'Reward for 300 points: a handcrafted drink, a mocha with whipped cream and an iced chai', '300'],
  'tier-450': [(d, r) => scaled(beanBag(d, ITEMS['itm-beans-house'], r), 74, 18, .66) + scaled(panini(d, ITEMS['itm-turkey-pesto'], r), -10, 64, .68), 'Reward for 450 points: lunch or beans, a pressed panini and a bag of coffee beans', '450'],
  'birthday': [cupcake, 'Birthday reward: a frosted cupcake with sprinkles and one lit candle', 'birthday'],
};

// ---- Offers: a picture per kind. An offer naming items uses the first item's picture instead. ----
function badge(kind) {
  if (kind === 'points') { let s = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 15 : 34; s += (i ? 'L' : 'M') + f(180 + Math.cos(a) * rr) + ' ' + f(64 + Math.sin(a) * rr); }
    return C(180, 66, 42, '#000', {opacity: .18}) + P(s + 'Z', GOLD, {stroke: '#fff1cf', 'stroke-width': 3, 'stroke-linejoin': 'round'}) + P('M172 52l6 -2l-2 8z', '#fff', {opacity: .5}) + L('M214 26v12M208 32h12M150 30v8M146 34h8', '#fff1cf', 2.4); }
  return G(P('M150 46H196L214 66L196 86H150Q144 86 144 80V52Q144 46 150 46Z', CREAM, {stroke: '#fff', 'stroke-width': 2}) + C(200, 66, 4.5, BG) + C(163, 58, 5, 'none', {stroke: MOCHA, 'stroke-width': 3}) + C(181, 74, 5, 'none', {stroke: MOCHA, 'stroke-width': 3}) + L('M184 54L160 78', MOCHA, 3.4), rot(-14, 178, 66));
}
function storefront(d) {
  let o = shadow(d, 112, 200, 92, 10) + R(30, 104, 164, 96, 4, glaze(d, '#efe5d8')) + R(24, 92, 176, 16, 3, '#5a3520');
  for (let i = 0; i < 8; i++) o += P(p`M${30 + i * 20.5} 108h20.5v18q-10.25 8 -20.5 0z`, i % 2 ? CREAM : MOCHA);
  o += R(44, 140, 56, 46, 3, '#9fc2d0') + R(48, 144, 48, 38, 2, '#c7dfe6') + mark(72, 163, 22, MOCHA, CREAM) + R(118, 136, 36, 64, 3, '#6b4226') + C(146, 170, 2.2, GOLD) + R(162, 140, 24, 30, 3, '#9fc2d0');
  return o + R(24, 196, 176, 6, 2, '#d8ccbb');
}
function clock(d) {
  let o = shadow(d, 108, 200, 80, 10) + C(104, 128, 64, '#3a241a') + C(104, 128, 58, d.rad([[0, '#fffaf2'], [1, '#e7dac8']], .4, .35, .7));
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; o += L(p`M${104 + Math.cos(a) * 48} ${128 + Math.sin(a) * 48}L${104 + Math.cos(a) * (i % 3 ? 52 : 44)} ${128 + Math.sin(a) * (i % 3 ? 52 : 44)}`, MOCHA, i % 3 ? 2 : 3.4); }
  o += L('M104 128L132 140M104 128L104 88', MOCHA, 4.4) + C(104, 128, 5, GOLD);
  return o + scaled(paperCup(d, {}), 128, 96, .5);
}
function toGoBag(d) {
  let o = shadow(d, 116, 204, 80, 10) + P('M52 92H180L188 202H44Z', glaze(d, '#c9a173')) + L('M84 92C84 60 148 60 148 92', '#8a6a44', 6) + mark(116, 148, 40, MOCHA, CREAM);
  return o + P('M52 92H180L176 104H56Z', '#b08856') + gloss(58, 108, 6, 80, .25);
}
const OFFER_SCOPES = {any: [toGoBag, 'any order'], store: [storefront, 'orders at one store'], hours: [clock, 'orders at certain hours']};
const REWARD_OF_KIND = {bonus_points: 'points', amount_off: 'discount', percent_off: 'discount', fixed_price: 'discount'};

// ---- Size icons (outline cups on a transparent ground) ----
function sizeIcon(size) {
  const d = new Doc(), st = {stroke: MOCHA, 'stroke-width': 2.2, 'stroke-linejoin': 'round'};
  if (size === 'one') return d.svg(48, 48, E(24, 40, 19, 4.5, '#fffaf3', st) + P('M11 22H37C37 33 31 38 24 38C17 38 11 33 11 22Z', '#fffaf3', st) + L('M36.5 25c5 0 5 8 -1 8', MOCHA, 2.2) + L('M18 15c-2 -3 2 -5 0 -8M26 15c-2 -3 2 -5 0 -8', MOCHA, 1.8, {'stroke-opacity': .6}));
  const h = {S: 24, M: 31, L: 38}[size], top = 45 - h, tw = 7 + h * .24, bw = tw * .74;
  return d.svg(48, 48, P(p`M${24 - tw} ${top + 4}L${24 - bw} 45H${24 + bw}L${24 + tw} ${top + 4}Z`, '#fffaf3', st) + R(24 - tw - 2, top, 2 * tw + 4, 4.5, 2, '#fffaf3', st) +
    P(p`M${24 - tw * .9} ${top + h * .36}L${24 - tw * .82} ${top + h * .66}H${24 + tw * .82}L${24 + tw * .9} ${top + h * .36}Z`, '#e3c9ae', {stroke: MOCHA, 'stroke-width': 1.4}));
}
const SIZE_ALT = {S: 'Small cup', M: 'Medium cup', L: 'Large cup', one: 'One size: a single cup on a saucer'};

// ---- Icons (24 x 24 line drawings in black on a transparent ground; style.css shows each as a mask in the text colour) ----
const starPath = (cx, cy, ro, ri) => { let s = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? ri : ro; s += (i ? 'L' : 'M') + f(cx + Math.cos(a) * rr) + ' ' + f(cy + Math.sin(a) * rr); } return s + 'Z'; };
const ICONS = {
  menu: ['M5 10h11v4.5a5.5 5.5 0 0 1 -11 0z M16 11.5h1.6a2.4 2.4 0 0 1 0 4.8h-2 M8.5 3.5c-.9 1 .9 2 0 3.2 M12.5 3.5c-.9 1 .9 2 0 3.2 M4 21.5h13', 'A cup of coffee with steam (the Menu tab)'],
  bag: ['M5 8h14l-1 12.5a1.5 1.5 0 0 1 -1.5 1.5h-9a1.5 1.5 0 0 1 -1.5 -1.5z M9 10.5V6.5a3 3 0 0 1 6 0v4', 'A shopping bag (the Cart tab and order activity)'],
  receipt: ['M6 3h12v18l-2 -1.4l-2 1.4l-2 -1.4l-2 1.4l-2 -1.4l-2 1.4z M9 8h6 M9 11.5h6 M9 15h3.5', 'A receipt (the Orders tab)'],
  star: [starPath(12, 12.8, 9.6, 4.2), 'A star (the Rewards tab and points)'],
  'star-fill': [starPath(12, 12.8, 9.6, 4.2), 'A filled star (the points balance and reward choices)', true],
  card: ['M3 6.5a1.5 1.5 0 0 1 1.5 -1.5h15a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1 -1.5 1.5h-15a1.5 1.5 0 0 1 -1.5 -1.5z M3 9.5h18 M6.5 15h4', 'A payment card (the Cards tab and payments)'],
  refresh: ['M19 12a7 7 0 1 1 -2.05 -4.95 M19.5 4v4h-4', 'A circular arrow (Refresh and auto-reload)'],
  plus: ['M12 5v14 M5 12h14', 'A plus sign (add money)'],
  transfer: ['M4 8.5h14 M14.5 5l3.5 3.5l-3.5 3.5 M20 15.5H6 M9.5 12L6 15.5l3.5 3.5', 'Two arrows in opposite directions (transfer)'],
  pencil: ['M4.5 19.5l1 -4.5L16 4.5a2.1 2.1 0 0 1 3 3L8.5 18z M14 6.5l3 3', 'A pencil (rename)'],
  alert: ['M12 4l9 15.5H3z M12 10v4 M12 16.8v.1', 'A warning triangle (report lost, reports and failures)'],
  tag: ['M3.5 12V4.5a1 1 0 0 1 1 -1H12l8.5 8.5l-8.5 8.5z M8.2 7.2a1.3 1.3 0 1 0 .1 0z', 'A price tag (offers)'],
  clock: ['M12 3.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 1 1 0 -17z M12 7.5V12l3 2', 'A clock (pickup timing and expired points)'],
  refund: ['M9 6.5L5 10.5l4 4 M5 10.5h9.5a5 5 0 0 1 0 10H11', 'An arrow turning back (refunds and returned points)'],
  gift: ['M4 9.5h16v3.5H4z M5.5 13v7.5h13V13 M12 9.5v11 M12 9.5C11 6.5 6.5 5 6.5 8S11 9.5 12 9.5z M12 9.5C13 6.5 17.5 5 17.5 8S13 9.5 12 9.5z', 'A wrapped gift (eGifts and rewards used)'],
  store: ['M4 9l1.5 -5h13L20 9 M4 9a2.7 2.7 0 0 0 5.3 0a2.7 2.7 0 0 0 5.4 0a2.7 2.7 0 0 0 5.3 0 M5.5 11.5V20h13v-8.5 M10 20v-5h4v5', 'A cafe storefront with an awning (in-store purchases)'],
  minus: ['M5 12h14', 'A minus sign (points used)'],
  'arrow-right': ['M5 12h14 M13 6l6 6l-6 6', 'An arrow to the right (money moved out)'],
  'arrow-left': ['M19 12H5 M11 6l-6 6l6 6', 'An arrow to the left (money moved in)'],
  check: ['M5 12.5l4.5 4.5L19 7.5', 'A check mark (points repaid)'],
  'chevron-down': ['M6 9.5l6 6l6 -6', 'A chevron pointing down (open the store list)'],
  'chevron-right': ['M9.5 6l6 6l-6 6', 'A chevron pointing right (open a setting)'],
};
const iconSvg = ([d, , fill]) => new Doc().svg(24, 24, fill ? P(d, '#000', {stroke: '#000', 'stroke-width': 1.2, 'stroke-linejoin': 'round'}) :
  P(d, 'none', {stroke: '#000', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}));

// ---- Gift-card designs (428 x 270; the page writes the masked number and the label at the lower left) ----
const CARD_W = 428, CARD_H = 270, CARD_FRAME = p`M18 0H${CARD_W - 18}Q${CARD_W} 0 ${CARD_W} 18V${CARD_H - 18}Q${CARD_W} ${CARD_H} ${CARD_W - 18} ${CARD_H}H18Q0 ${CARD_H} 0 ${CARD_H - 18}V18Q0 0 18 0Z`;
function beanMarks(list, col, n) {
  let body = '', crease = '';
  for (const [x, y, t] of list) {
    const c = Math.cos(t), s = Math.sin(t), b = n * .68, deg = t * 180 / Math.PI, px = -s * n * .32, py = c * n * .32;
    body += p`M${x - c * n} ${y - s * n}A${n} ${b} ${deg} 1 0 ${x + c * n} ${y + s * n}A${n} ${b} ${deg} 1 0 ${x - c * n} ${y - s * n}Z`;
    crease += p`M${x - c * n * .72} ${y - s * n * .72}C${x - c * n * .25 + px} ${y - s * n * .25 + py} ${x + c * n * .25 - px} ${y + s * n * .25 - py} ${x + c * n * .72} ${y + s * n * .72}`;
  }
  return P(body, col) + L(crease, dark(col, .5), n * .17);
}
function beansPattern(r, col, a, box) { const list = []; for (let i = 0; i < box[4]; i++) list.push([box[0] + r() * box[2], box[1] + r() * box[3], r() * 3.14]); return G(beanMarks(list, col, 9), {opacity: a}); }
const CARDS = {
  classic: [(d, r) => R(0, 0, CARD_W, CARD_H, 0, d.lin([[0, '#7a4a2a'], [1, '#3f2414']], 0, 0, 1, 1)) + beansPattern(r, '#a06a43', .5, [20, 20, 220, 120, 14]) + C(316, 112, 86, '#000', {opacity: .12}) + mark(316, 106, 120, CREAM, MOCHA) + R(12, 12, CARD_W - 24, CARD_H - 24, 12, 'none', {stroke: CREAM, 'stroke-opacity': .35, 'stroke-width': 1.5}),
    'Gift card design "classic": a large cream Mochadillo cup mark on mocha brown with a scatter of coffee beans'],
  beans: [(d, r) => R(0, 0, CARD_W, CARD_H, 0, '#f4e9dc') + beansPattern(r, '#8a5a3a', .55, [-10, -10, CARD_W + 20, 150, 34]) + R(0, 168, CARD_W, 102, 0, d.down([[0, '#f4e9dc', 0], [.3, '#f4e9dc']])) + mark(366, 60, 64, MOCHA, CREAM),
    'Gift card design "beans": cream with a pattern of roasted coffee beans and a brown Mochadillo mark'],
  birthday: [(d, r) => { let o = R(0, 0, CARD_W, CARD_H, 0, d.lin([[0, '#f6c3a8'], [1, '#e58c7c']], 0, 0, 1, 1)); const cf = [[], [], [], [], []]; for (let i = 0; i < 46; i++) { const x = r() * CARD_W, y = r() * 170, t = r() * 6.28; cf[i % 5].push([x, y, Math.cos(t) * 5, Math.sin(t) * 5]); } ['#fff6e8', '#6b4226', '#f6c142', '#3d8ad8', '#3f9a4a'].forEach((c, k) => { o += dashes(cf[k], c, 3.6); });
    return o + scaled(cupcake(d, r), 236, -6, .78) + mark(46, 44, 44, MOCHA, CREAM); }, 'Gift card design "birthday": a peach card with confetti and a cupcake with a lit candle'],
  thanks: [(d, r) => R(0, 0, CARD_W, CARD_H, 0, d.lin([[0, '#a9c0a2'], [1, '#6f8f73']], 0, 0, 1, 1)) + scaled(ceramicMug(d, {mug: CREAM, inside: '#ddd0bf', layers: lay(['#5a3018']), steam: false}, r), 224, 8, .82) +
    P('M342 70c-10 -16 -32 -6 -24 10l24 22l24 -22c8 -16 -14 -26 -24 -10z', '#fff6ec') + GARNISH.leaf(null, 228, 186, 40, -30) + GARNISH.leaf(null, 380, 196, 36, 200) + mark(46, 44, 44, CREAM, '#5f7f63'),
    'Gift card design "thanks": a sage-green card with a cream mug of coffee and a heart rising like steam'],
  gift: [(d, r) => R(0, 0, CARD_W, CARD_H, 0, d.lin([[0, '#6b4226'], [1, '#4a2c18']], 0, 0, 1, 1)) + R(290, 0, 30, CARD_H, 0, GOLD) + R(0, 96, CARD_W, 30, 0, GOLD) +
    P('M305 111C270 70 250 92 272 108C254 120 276 140 305 111ZM305 111C340 70 360 92 338 108C356 120 334 140 305 111Z', '#f3c463', {stroke: '#b98323', 'stroke-width': 2}) + C(305, 111, 10, '#d99a2b') + mark(46, 44, 44, CREAM, MOCHA),
    'Gift card design "gift": mocha brown tied with a gold ribbon and bow'],
  default: [(d, r) => { let o = R(0, 0, CARD_W, CARD_H, 0, d.lin([[0, '#c99a6b'], [1, '#9c6a40']], 0, 0, 1, 1)); for (let i = 0; i < 6; i++) o += L(p`M${-20} ${40 + i * 30}c60 -24 110 24 170 0s110 -24 170 0s110 24 170 0`, '#fff', 6, {'stroke-opacity': .1 + (i % 2) * .05}); return o + mark(330, 96, 96, CREAM, '#8a5a36'); },
    'Gift card design "default": latte brown with soft waves and a cream Mochadillo mark'],
};

// ---- The town map (no names: streets, blocks, a river, parks and the hills to the west); the page draws the pins ----
const MAP_W = 780, MAP_H = 534;
const PINS = {
  'st-larch': [414, 236], 'st-union': [330, 206], 'st-millrace': [292, 292], 'st-riverside': [226, 404], 'st-college': [522, 330],
  'st-aspen': [436, 412], 'st-foothill': [176, 224], 'st-northgate': [520, 62], 'st-cottonwood': [730, 316], 'st-canyon': [96, 452],
};
function townMap() {
  const d = new Doc(), r = rng('map'), street = '#fbf8f2', green = '#cde1b4', block = '#e8e0d2';
  const city = 'M150 96H676V500C600 512 520 522 430 514C330 506 250 522 200 502C178 430 166 300 150 200Z', downtown = 'M262 206L330 140L404 204L336 272Z';
  let o = R(0, 0, MAP_W, MAP_H, 0, '#efe8dc') + P('M0 0H122C108 60 142 112 124 172C106 232 148 284 130 344C114 404 160 454 150 534H0Z', '#e1d9c5');
  o += L('M0 44C50 62 84 34 108 78M0 128C46 146 92 116 114 170M0 214C56 232 100 206 128 252M0 300C52 318 96 292 122 340M0 384C48 402 104 376 132 426M0 470C50 486 108 462 140 508M30 0C40 30 70 40 92 30', '#cfc2a7', 1.5);
  const tr = [[], []]; for (let i = 0; i < 46; i++) { const x = 12 + r() * 150, y = 372 + r() * 160; if (x <= 140 || y >= 420) tr[i % 3 ? 0 : 1].push([x, y]); } o += dots(tr[0], '#b7cd9c', 11) + dots(tr[1], '#a2bd88', 13);
  o += P(city, block) + P('M700 100H780V534H700Z', block);
  let minor = '';
  for (let x = 162; x < 680; x += 22) minor += p`M${x} 96V524`;
  for (let y = 108; y < 524; y += 22) minor += p`M146 ${y}H680`;
  o += G(L(minor, street, 2.6, {'stroke-linecap': 'butt'}), {'clip-path': d.clip(city)});
  let east = ''; for (let y = 130; y < 534; y += 34) east += p`M700 ${y}C730 ${y - 10} 750 ${y + 8} 780 ${y - 4}`; for (let x = 716; x < 780; x += 30) east += p`M${x} 100V534`;
  o += L(east, street, 2.6) + P(downtown, '#e2d6c4');
  let dt = ''; for (let c = 60; c <= 200; c += 13) dt += p`M${c + 160} 160L${c + 300} 300`; for (let c = 470; c <= 610; c += 13) dt += p`M${c - 340} 340L${c - 140} 140`;
  o += G(L(dt, street, 2.4, {'stroke-linecap': 'butt'}), {'clip-path': d.clip(downtown)});
  for (const [x, y, w, h] of [[476, 150, 32, 20], [608, 196, 28, 26], [212, 324, 26, 22], [560, 436, 30, 24], [256, 450, 30, 22]]) o += R(x, y, w, h, 2, green);
  o += R(380, 380, 108, 90, 4, green) + L('M392 392h40v28h-40zM444 392h34v28h-34zM398 432h72v26h-72z', '#fff', 2) + R(470, 296, 92, 78, 3, '#eadcc3') + R(496, 316, 40, 32, 4, green);
  for (const [x, y, w, h] of [[474, 300, 18, 12], [540, 300, 18, 14], [474, 354, 16, 14], [542, 356, 16, 12], [500, 299, 30, 9], [148, 204, 28, 20], [182, 206, 24, 16], [150, 232, 20, 20], [180, 232, 28, 24], [712, 296, 52, 22]]) o += R(x, y, w, h, 2, '#d7cfc3');
  o += R(140, 198, 76, 64, 2, 'none', {stroke: '#d7cfc3', 'stroke-width': 1}) + R(704, 290, 68, 48, 3, 'none', {stroke: '#d7cfc3', 'stroke-width': 1.2}) + R(272, 276, 44, 34, 3, '#efdfc0') + C(294, 293, 8, green);
  o += P('M724 408C744 386 772 398 774 426C778 456 770 492 744 494C716 496 708 470 716 452C722 438 708 424 724 408Z', '#b9d6e8', {stroke: '#a8cbe0', 'stroke-width': 3});
  const art = 'M146 152H700M146 262H700M196 372H700M196 476H640M244 96V510M400 96V516M556 96V512M180 96C176 200 190 300 198 500M404 204L470 140L620 110M520 100V152';
  o += L(art, '#e0c99a', 8.4) + L(art, '#fdf2d6', 5.6);
  const river = 'M150 534C176 480 214 470 236 420C256 372 286 352 318 322C352 292 384 296 420 286C470 272 506 252 560 236C620 218 680 186 780 150';
  o += L(river, green, 26) + L(river, '#9fc3d8', 14) + L(river, '#b9d6e8', 4.5) + L('M298 312C292 300 284 292 272 290', '#9fc3d8', 4);
  const rail = 'M310 0C316 120 330 220 324 330C318 420 330 480 340 534';
  o += L(rail, '#9c9389', 3.4) + L(rail, '#efe8dc', 2, {'stroke-dasharray': '2 6', 'stroke-linecap': 'butt'}) + R(316, 194, 28, 14, 3, '#cfc4b6');
  o += P('M330 76C334 40 350 14 380 0H690V76Z', block) + P('M140 76C150 50 180 34 230 30C270 26 300 40 312 76Z', block);
  let north = 'M520 84V0M360 60C392 40 430 50 452 30M452 30C468 18 490 22 500 8M560 66C580 46 610 58 630 40C646 26 668 32 690 16M560 24C584 14 610 20 640 6M590 70C610 62 640 66 666 56M420 72C430 62 448 64 460 56M150 60C190 48 230 62 270 44M200 30C230 20 260 28 290 14';
  o += L(north, street, 3) + C(452, 30, 4.5, street) + C(640, 6, 4.5, street) + C(270, 44, 4.5, street);
  const hwy = 'M0 84H780M694 0V534', ramps = 'M490 84C506 84 514 76 520 64M550 84C534 84 526 92 520 104';
  o += L(hwy + ramps, '#d4914a', 12) + L(hwy, '#f6c57e', 8) + L(ramps, '#f6c57e', 6.4);
  o += P('M88 444H112L116 462H86Z', '#ddd6ca') + L('M108 446C126 424 118 398 136 380C148 362 132 332 146 304', '#8f7f5f', 1.6, {'stroke-dasharray': '4 4'});
  return d.svg(MAP_W, MAP_H, o);
}

// ---- Build, write and check ----
const read = f => JSON.parse(fs.readFileSync(path.join(PKG, f), 'utf8'));
function offerPicture(manifest, o) {
  const reward = manifest.offers.reward[o.kind], c = o.conditions || o;
  if (c.item_ids && c.item_ids.length) return manifest.items[c.item_ids[0]];
  if (c.categories && c.categories.length) return (manifest.offers.by_category[c.categories[0]] || {})[reward];
  if (c.store_ids && c.store_ids.length) return manifest.offers.store[reward];
  if (c.hours) return manifest.offers.hours[reward];
  return manifest.offers.any[reward];
}
function build() {
  const seeds = SEEDS.map(f => ({file: f, data: read(f)})), files = new Map(), list = [];
  const add = (rel, svg, kind, subjects, alt, w, h) => { files.set(rel, svg); list.push({url: '/media/' + rel, kind, subjects, alt, width: w, height: h}); return '/media/' + rel; };
  const items = new Map(), cats = new Map(), sizes = new Set(), stores = new Set(), cards = new Map(), egifts = new Map();
  for (const {data} of seeds) {
    for (const it of data.menu.items) { if (!items.has(it.item_id)) items.set(it.item_id, it); it.sizes.forEach(z => sizes.add(z)); }
    for (const c of data.menu.categories) if (!cats.has(c.category)) cats.set(c.category, c.name);
    data.stores.forEach(s => stores.add(s.store_id)); data.gift_cards.forEach(c => cards.set(c.gift_card_id, c)); data.egifts.forEach(e => egifts.set(e.egift_id, e));
  }
  const missing = [...items.keys()].filter(id => !ITEMS[id]), stale = Object.keys(ITEMS).filter(id => !items.has(id));
  if (missing.length || stale.length) throw Error('ITEMS table out of step with the menu: ' + (missing.length ? 'no row for ' + missing.join(', ') : '') + (stale.length ? ' rows without an item: ' + stale.join(', ') : ''));
  const m = {schema_version: 'mochadillo.media.v1', source: SOURCE, license: LICENSE, generator: 'scripts/draw-pictures.cjs',
    frame: {color: BG, spot: SPOT, note: 'Item, category, reward and offer pictures are 240 x 240 squares filled with this backdrop colour and centred for a round frame: the subject sits in the inscribed circle (only straw tips and steam may reach its edge), so a circular crop or a band of this colour both show it whole.'},
    items: {}, categories: {}, sizes: {}, rewards: {tiers: {}, birthday: null}, cards: {}, offers: {}, icons: {}, map: {}, files: []};
  for (const id of [...items.keys()].sort()) { const row = ITEMS[id], d = new Doc(), z = row.zoom || (DRINKS.includes(row.draw) ? 1.12 : 1.06); m.items[id] = add('items/' + id + '.svg', d.svg(240, 240, backdrop(d) + G(row.draw(d, row, rng(id)), place(120 - 120 * z, 132 - 132 * z - 4, z))), 'item', [id], row.alt, 240, 240); }
  for (const [cat, name] of cats) { if (!CATEGORIES[cat]) throw Error('No picture for category ' + cat + ' (' + name + ')'); const d = new Doc(); m.categories[cat] = add('categories/' + cat + '.svg', d.svg(240, 240, backdrop(d) + CATEGORIES[cat][0](d, rng('category ' + cat))), 'category', [cat], CATEGORIES[cat][1], 240, 240); }
  for (const z of ['S', 'M', 'L', 'one']) if (sizes.has(z)) m.sizes[z] = add('sizes/' + z + '.svg', sizeIcon(z), 'size', [z], SIZE_ALT[z], 48, 48);
  for (const z of sizes) if (!m.sizes[z]) throw Error('No icon for size ' + z);
  for (const [name, [draw, alt, subject]] of Object.entries(REWARDS)) { const d = new Doc(), url = add('rewards/' + name + '.svg', d.svg(240, 240, backdrop(d) + draw(d, rng('reward ' + name)) + rim()), 'reward', [subject], alt, 240, 240); if (name === 'birthday') m.rewards.birthday = url; else m.rewards.tiers[subject] = url; }
  for (const {data} of seeds) for (const t of data.program.tiers) if (!m.rewards.tiers[String(t.tier)]) throw Error('No picture for reward tier ' + t.tier);
  const DESIGN_OF = {'gc-0001': 'classic', 'gc-0002': 'beans', 'gc-0003': 'birthday', 'eg-0001': 'birthday', 'eg-0002': 'thanks'};
  m.cards = {rule: 'A card shows by_id[gift_card_id], else by_origin[origin.kind], else default; an eGift shows by_id[egift_id], else by_origin.egift, else default. Values are design names; designs maps each to its URL.',
    by_id: DESIGN_OF, by_origin: {egift: 'gift'}, default: 'default', designs: {}};
  for (const [name, [draw, alt]] of Object.entries(CARDS)) {
    const d = new Doc(), subjects = Object.keys(DESIGN_OF).filter(k => DESIGN_OF[k] === name);
    m.cards.designs[name] = add('cards/' + name + '.svg', d.svg(CARD_W, CARD_H, G(draw(d, rng('card ' + name)), {'clip-path': d.clip(CARD_FRAME)})), 'card_design', subjects, alt, CARD_W, CARD_H);
  }
  const designFor = (id, origin) => m.cards.by_id[id] || (origin ? m.cards.by_origin[origin.kind] : m.cards.by_origin.egift) || m.cards.default;
  for (const [id, c] of cards) if (!m.cards.designs[designFor(id, c.origin)]) throw Error('No card design for ' + id);
  for (const id of egifts.keys()) if (!m.cards.designs[designFor(id, null)]) throw Error('No card design for ' + id);
  m.offers = {rule: 'Read from offers.list: when conditions.item_ids is not empty, the picture of its first item (items); else when conditions.categories is not empty, by_category[its first category][reward]; else when conditions.store_ids is not empty, store[reward]; else when conditions.hours is set, hours[reward]; else any[reward]. reward is reward[kind].',
    reward: REWARD_OF_KIND, by_category: {}, store: {}, hours: {}, any: {}};
  for (const cat of cats.keys()) for (const rw of ['points', 'discount']) {
    const d = new Doc(), art = scaled(CATEGORIES[cat][0](d, rng('offer ' + cat)), 8, 34, .8);
    (m.offers.by_category[cat] = m.offers.by_category[cat] || {})[rw] = add('offers/' + cat + '-' + rw + '.svg', d.svg(240, 240, backdrop(d) + art + badge(rw)), 'offer', [cat + '-' + rw],
      (rw === 'points' ? 'Bonus points offer on ' : 'Discount offer on ') + cats.get(cat).toLowerCase() + ': ' + CATEGORIES[cat][1].split(': ')[1] + ', with a ' + (rw === 'points' ? 'gold star' : 'price tag'), 240, 240);
  }
  for (const [scope, [draw, words]] of Object.entries(OFFER_SCOPES)) for (const rw of ['points', 'discount']) {
    const d = new Doc();
    m.offers[scope][rw] = add('offers/' + scope + '-' + rw + '.svg', d.svg(240, 240, backdrop(d) + scaled(draw(d), 6, 28, .84) + badge(rw)), 'offer', [scope + '-' + rw],
      (rw === 'points' ? 'Bonus points on ' : 'Money off ') + words + ': ' + {any: 'a paper to-go bag with the Mochadillo mark', store: 'a cafe storefront with a striped awning', hours: 'a clock face beside a paper cup'}[scope] + ', with a ' + (rw === 'points' ? 'gold star' : 'price tag'), 240, 240);
  }
  for (const {file, data} of seeds) for (const o of data.offers) if (!offerPicture(m, o) || !files.has(offerPicture(m, o).slice(7))) throw Error('No picture for offer ' + o.offer_id + ' of ' + file);
  m.icons = {};
  for (const [name, row] of Object.entries(ICONS)) m.icons[name] = add('icons/' + name + '.svg', iconSvg(row), 'icon', [name], row[1], 24, 24);
  for (const id of stores) if (!PINS[id]) throw Error('No map pin for store ' + id);
  m.map = {url: add('map.svg', townMap(), 'map', [...stores].sort(), 'Map of the stores\' town: a dense street grid with a diagonal downtown, a river with green banks, a railway, two highways with an interchange, a park with sports fields, a campus, a business park, a lake to the east and wooded hills to the west', MAP_W, MAP_H),
    width: MAP_W, height: MAP_H, rule: 'pins[store_id] = [x, y] as fractions of the map\'s width and height from its top left corner', pins: {}};
  for (const id of Object.keys(PINS).sort()) m.map.pins[id] = [Math.round(PINS[id][0] / MAP_W * 1e4) / 1e4, Math.round(PINS[id][1] / MAP_H * 1e4) / 1e4];
  m.files = list.map(e => { const buf = Buffer.from(files.get(e.url.slice(7))); return {...e, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), source: SOURCE, license: LICENSE}; });
  files.set('manifest.json', JSON.stringify(m, null, 2) + '\n');
  return {files, manifest: m, seeds};
}
function lint(files) {
  const bad = [], seen = new Map();
  for (const [rel, text] of files) {
    if (!rel.endsWith('.svg')) continue;
    for (const [name, rx] of [['script', /<script/i], ['text', /<text|<tspan/i], ['image', /<image|<foreignObject/i], ['style', /<style|\sstyle=/i], ['font', /font-family|@font/i], ['external reference', /(?:href|src)="(?!#)|url\((?!#)/i], ['event handler', /\son[a-z]+=/i]]) if (rx.test(text)) bad.push(rel + ': ' + name);
    const h = crypto.createHash('sha256').update(text).digest('hex');
    if (seen.has(h)) bad.push(rel + ': same bytes as ' + seen.get(h)); else seen.set(h, rel);
  }
  return bad;
}
function walk(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) { const f = path.join(dir, e.name); if (e.isDirectory()) walk(f, base, out); else out.push(path.relative(base, f).split(path.sep).join('/')); }
  return out.sort();
}
function main() {
  const check = process.argv.includes('--check'), {files, manifest} = build(), problems = lint(files);
  if (problems.length) { console.error('draw-pictures: ' + problems.join('\n  ')); process.exit(1); }
  const onDisk = walk(OUT), want = [...files.keys()].sort();
  if (check) {
    const diff = [...want.filter(f => !onDisk.includes(f)).map(f => 'missing ' + f), ...onDisk.filter(f => !files.has(f)).map(f => 'not drawn by this script ' + f),
      ...want.filter(f => onDisk.includes(f) && !fs.readFileSync(path.join(OUT, f)).equals(Buffer.from(files.get(f)))).map(f => 'differs ' + f)];
    if (diff.length) { console.error('draw-pictures --check: gui/public/media is not what the script draws (run node scripts/draw-pictures.cjs):\n  ' + diff.join('\n  ')); process.exit(1); }
  } else {
    for (const f of onDisk) if (!files.has(f)) fs.rmSync(path.join(OUT, f));
    for (const [f, text] of files) { fs.mkdirSync(path.dirname(path.join(OUT, f)), {recursive: true}); fs.writeFileSync(path.join(OUT, f), text); }
  }
  const count = k => manifest.files.filter(e => e.kind === k).length, sizes = manifest.files.map(e => e.bytes);
  console.log((check ? 'draw-pictures --check: OK, ' : 'draw-pictures: wrote ') + manifest.files.length + ' pictures and manifest.json (items ' + count('item') + ', categories ' + count('category') +
    ', card designs ' + count('card_design') + ', rewards ' + count('reward') + ', sizes ' + count('size') + ', offer kinds ' + count('offer') + ', icons ' + count('icon') + ', map ' + count('map') + '); largest ' +
    Math.max(...sizes) + ' bytes, total ' + sizes.reduce((a, b) => a + b, 0) + ' bytes; every item, category, size, tier, card, eGift, offer and store of ' + SEEDS.join(' and ') + ' has its picture');
}
if (require.main === module) try { main(); } catch (e) { console.error('draw-pictures: ' + e.message); process.exit(1); }
module.exports = {build};
