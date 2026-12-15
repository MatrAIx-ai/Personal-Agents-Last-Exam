'use strict';
// Draws every picture the Lungelot pages show and their index gui/public/media/manifest.json: the brand mark and
// wordmark (also gui/icon.svg, the tab icon), one street view per club, the club-floor picture of the plan comparison,
// one card face per card on file, and the line icons the pages show as masks. Each file is self-contained SVG drawn here
// from shapes (no scripts, text, fonts, styles or external references) and dedicated under CC0 1.0. Deterministic: two
// runs write identical bytes. Node built-ins only.
//   node scripts/draw-pictures.cjs          write gui/icon.svg and gui/public/media (files it no longer draws are removed)
//   node scripts/draw-pictures.cjs --check  exit 1 unless the files on disk equal what it would write and every club and
//                                           card of the seeds and fixtures has its picture
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const PKG = path.resolve(__dirname, '..'), OUT = path.join(PKG, 'gui/public/media'), ICON = path.join(PKG, 'gui/icon.svg');
const SOURCE = 'drawn for Lungelot by scripts/draw-pictures.cjs', LICENSE = 'CC0-1.0';
const SEEDS = ['data/default-seed.json', 'data/end-seed.json', 'fixtures/minimal.json', 'fixtures/variant-in-club-or-mail.json'];
const BRAND = '#0c3440', BRAND2 = '#12505e', ACCENT = '#e4572e', MINT = '#2bb08f', CREAM = '#f6efe4';

// ---- SVG writing ----
const n1 = v => { const n = Math.round(v * 10) / 10; return String(n === 0 ? 0 : n); };
const p = (s, ...v) => s.reduce((a, x, i) => a + x + (i < v.length ? (typeof v[i] === 'number' ? n1(v[i]) : v[i]) : ''), '');
const attrs = o => Object.keys(o).map(k => o[k] === undefined || o[k] === null ? '' : ' ' + k + '="' + (typeof o[k] === 'number' ? n1(o[k]) : o[k]) + '"').join('');
const el = (tag, o, inner) => '<' + tag + attrs(o) + (inner === undefined ? '/>' : '>' + inner + '</' + tag + '>');
const P = (d, fill, o) => el('path', {d, fill, ...o});
const R = (x, y, w, h, rx, fill, o) => el('rect', {x, y, width: w, height: h, rx: rx || undefined, fill, ...o});
const C = (cx, cy, r, fill, o) => el('circle', {cx, cy, r, fill, ...o});
const E = (cx, cy, rx, ry, fill, o) => el('ellipse', {cx, cy, rx, ry, fill, ...o});
const L = (d, color, w, o) => P(d, 'none', {stroke: color, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...o});
const G = (inner, o) => inner ? el('g', o || {}, inner) : '';
class Doc {
  constructor() { this.defs = []; this.ids = new Map(); }
  ref(key, make) {
    if (!this.ids.has(key)) { const id = 'd' + this.ids.size.toString(36); this.ids.set(key, id); this.defs.push(make(id)); }
    return 'url(#' + this.ids.get(key) + ')';
  }
  grad(list, vertical = true) {
    return this.ref('g' + JSON.stringify([list, vertical]), id => el('linearGradient', {id, x2: vertical ? 0 : undefined, y2: vertical ? 1 : undefined},
      list.map(([o, c, a]) => el('stop', {offset: o, 'stop-color': c, 'stop-opacity': a === undefined ? undefined : a})).join('')));
  }
  clip(d) { return this.ref('c' + d, id => el('clipPath', {id}, P(d))); }
  svg(w, h, body, size) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '"' + (size ? ' width="' + size[0] + '" height="' + size[1] + '"' : '') + '>' +
      (this.defs.length ? '<defs>' + this.defs.join('') + '</defs>' : '') + body + '</svg>\n';
  }
}
const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const lite = (c, t) => mix(c, '#ffffff', t), dark = (c, t) => mix(c, '#000000', t);
function rng(key) {
  let s = crypto.createHash('sha256').update(key).digest().readUInt32LE(0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];

// ---- brand: a shield with a lunging figure, and the wordmark drawn as strokes ----
function markBody(x, y, s) {
  const t = v => v * s;
  const shield = p`M${x + t(4)} ${y + t(3)}H${x + t(28)}V${y + t(15)}C${x + t(28)} ${y + t(23.5)} ${x + t(22)} ${y + t(27.5)} ${x + t(16)} ${y + t(30)}C${x + t(10)} ${y + t(27.5)} ${x + t(4)} ${y + t(23.5)} ${x + t(4)} ${y + t(15)}Z`;
  const fig = L(p`M${x + t(17.6)} ${y + t(12.2)}L${x + t(15.2)} ${y + t(18.4)}L${x + t(10.4)} ${y + t(24.6)}M${x + t(15.2)} ${y + t(18.4)}L${x + t(20.4)} ${y + t(19.4)}L${x + t(21)} ${y + t(25.4)}M${x + t(16.9)} ${y + t(14.2)}L${x + t(22.6)} ${y + t(12)}M${x + t(16.9)} ${y + t(14.2)}L${x + t(12.2)} ${y + t(15.6)}`, '#fff', t(2.5));
  return P(shield, ACCENT) + C(x + t(18.6), y + t(8.6), t(2.5), '#fff') + fig;
}
function mark() { return new Doc().svg(32, 32, R(0, 0, 32, 32, 7, BRAND) + markBody(0, 0, 1)); }
const GLYPH = {
  L: 'M1 0V14H9', U: 'M1 0V9.5Q1 14 5 14Q9 14 9 9.5V0', N: 'M1 14V0L9 14V0', G: 'M9 3.4Q8.2 0 5 0Q1 0 1 4.5V9.5Q1 14 5 14Q9 14 9 10V7.6H5.6',
  E: 'M9.2 0H1V14H9.2M1 7H7.6', O: 'M5 0Q1 0 1 4.5V9.5Q1 14 5 14Q9 14 9 9.5V4.5Q9 0 5 0Z', T: 'M0 0H10M5 0V14'
};
function wordmark() {
  const word = 'LUNGELOT', s = 1.32, adv = 12.6;
  let body = markBody(0, 0, 1);
  [...word].forEach((ch, i) => {
    const x = 40 + i * adv * s;
    body += P(GLYPH[ch], 'none', {stroke: i >= 5 ? ACCENT : '#fff', 'stroke-width': 2.7, 'stroke-linejoin': 'miter', 'stroke-linecap': 'butt',
      transform: 'translate(' + n1(x) + ' 6.5) scale(' + s + ') skewX(-9)', 'vector-effect': 'non-scaling-stroke'});
  });
  const w = Math.ceil(40 + word.length * adv * s + 2);
  return new Doc().svg(w, 32, body, [w, 32]);
}

// ---- clubs: a street view of each club, varied by its ID and amenities ----
const SKIES = [['#9fd3f0', '#e8f4fb'], ['#f6c7a1', '#fde9d6'], ['#b7c9ef', '#eef1fb'], ['#a6dccf', '#eef8f4'], ['#f3b7a9', '#fbe5df'], ['#c2b6e8', '#f1edfb']];
const FACADES = ['#e9e3d8', '#d9e4e6', '#ece0cf', '#dfe2e8', '#e6d8d1', '#d8e6dc', '#efe9df', '#dcdfe6'];
const BRICKS = ['#b86b4b', '#8f6a55', '#6f7f86', '#a3593f', '#5f6f63', '#7d5d66'];
function mountains(d, r, W, base) {
  let back = 'M0 ' + base, front = 'M0 ' + (base + 18);
  for (let x = 0; x <= W; x += 60) { back += p`L${x + 30} ${base - 40 - r() * 70}L${x + 60} ${base - 10 - r() * 30}`; }
  for (let x = 0; x <= W; x += 80) { front += p`L${x + 40} ${base - 20 - r() * 45}L${x + 80} ${base + 5 - r() * 20}`; }
  return P(back + p`L${W} ${base + 40}H0Z`, '#9bb1bf', {opacity: .55}) + P(front + p`L${W} ${base + 60}H0Z`, '#7f98a4', {opacity: .55});
}
function tree(r, x, y, s) {
  const kind = r() < .5;
  if (kind) return R(x - 3 * s, y - 26 * s, 6 * s, 26 * s, 2, '#6b4f3a') + P(p`M${x} ${y - 86 * s}L${x + 26 * s} ${y - 22 * s}H${x - 26 * s}Z`, '#2f7a5b') +
    P(p`M${x} ${y - 100 * s}L${x + 20 * s} ${y - 50 * s}H${x - 20 * s}Z`, '#3a8d69');
  return R(x - 3 * s, y - 30 * s, 6 * s, 30 * s, 2, '#6b4f3a') + C(x, y - 50 * s, 26 * s, '#3f8f62') + C(x - 14 * s, y - 40 * s, 17 * s, '#4f9f70') + C(x + 15 * s, y - 42 * s, 18 * s, '#358457');
}
function windowArt(d, kind, x, y, w, h, r) {
  const ink = '#1d3b44';
  if (kind === 'pool') {
    let s = R(x, y + h * .55, w, h * .45, 0, '#5fb6d6');
    for (let i = 0; i < 3; i++) s += L(p`M${x + 4} ${y + h * (.65 + i * .12)}q${w / 8} -6 ${w / 4} 0t${w / 4} 0t${w / 4} 0`, '#e6f7fd', 2);
    return s;
  }
  if (kind === 'cycling studio') {
    const cx = x + w / 2, cy = y + h * .72;
    return C(cx - 13, cy, 8, 'none', {stroke: ink, 'stroke-width': 2.4}) + C(cx + 13, cy, 8, 'none', {stroke: ink, 'stroke-width': 2.4}) +
      L(p`M${cx - 13} ${cy}L${cx - 2} ${cy - 16}L${cx + 13} ${cy}M${cx - 2} ${cy - 16}L${cx + 6} ${cy - 18}M${cx - 4} ${cy - 22}H${cx + 2}`, ink, 2.4);
  }
  if (kind === 'free weights') {
    const cy = y + h * .7;
    return L(p`M${x + 10} ${cy}H${x + w - 10}`, ink, 3) + R(x + 8, cy - 9, 6, 18, 2, ink) + R(x + w - 14, cy - 9, 6, 18, 2, ink) +
      L(p`M${x + 12} ${y + h * .45}H${x + w - 12}`, ink, 2) + R(x + w / 2 - 12, y + h * .45 - 7, 5, 14, 1, ink) + R(x + w / 2 + 7, y + h * .45 - 7, 5, 14, 1, ink);
  }
  if (kind === 'climbing wall') {
    let s = R(x, y, w, h, 0, '#f1d9b5');
    for (let i = 0; i < 9; i++) s += C(x + 6 + r() * (w - 12), y + 6 + r() * (h - 12), 3 + r() * 2.5, pick(r, ['#e4572e', '#2bb08f', '#f2b134', '#3d7fc4', '#8e5bc4']));
    return s;
  }
  if (kind === 'turf') return R(x, y + h * .74, w, h * .26, 0, '#5aa55c') + L(p`M${x + w * .3} ${y + h * .74}V${y + h}M${x + w * .7} ${y + h * .74}V${y + h}`, '#e9f6e5', 1.5);
  if (kind === 'sauna') { let s = R(x, y, w, h, 0, '#c9925c'); for (let i = 1; i < 5; i++) s += L(p`M${x} ${y + h * i / 5}H${x + w}`, '#a8743f', 1.5); return s; }
  if (kind === 'basketball court') {
    const cx = x + w / 2;
    return R(x, y + h * .8, w, h * .2, 0, '#d49a5c') + R(cx - 12, y + h * .2, 24, 16, 1, 'none', {stroke: ink, 'stroke-width': 2}) +
      L(p`M${cx - 7} ${y + h * .2 + 16}H${cx + 7}l-3 10h-8z`, '#e4572e', 2) + C(cx + w * .25, y + h * .62, 6, '#e07b2f');
  }
  if (kind === 'group studio' || kind === 'kids corner') {
    let s = '';
    for (let i = 0; i < 3; i++) {
      const fx = x + w * (.22 + i * .28), fy = y + h * .85, c = kind === 'kids corner' ? pick(r, ['#f2b134', '#e4572e', '#3d7fc4', '#2bb08f']) : ink;
      s += C(fx, fy - 30, 4.5, c) + L(p`M${fx} ${fy - 25}V${fy - 12}M${fx} ${fy - 21}l${-8} ${-7}M${fx} ${fy - 21}l8 ${-7}M${fx} ${fy - 12}l-6 12M${fx} ${fy - 12}l6 12`, c, 2.4);
    }
    return s;
  }
  if (kind === 'cardio deck') {
    const cx = x + w / 2, cy = y + h * .82;
    return L(p`M${cx - 18} ${cy}H${cx + 16}L${cx + 20} ${cy - 6}M${cx + 12} ${cy}L${cx + 14} ${cy - 26}H${cx + 22}`, ink, 2.6) + C(cx - 2, cy - 30, 4.5, ink) +
      L(p`M${cx - 2} ${cy - 25}L${cx - 4} ${cy - 13}L${cx - 10} ${cy - 3}M${cx - 4} ${cy - 13}L${cx + 3} ${cy - 3}M${cx - 2} ${cy - 22}L${cx + 6} ${cy - 17}`, ink, 2.4);
  }
  if (kind === 'recovery room') return C(x + w / 2, y + h * .3, 7, '#ffd98a') + R(x + 6, y + h * .72, w - 12, h * .16, 4, '#8fb3c9');
  return '';
}
function club(record) {
  const d = new Doc(), r = rng(record.club_id), W = 780, H = 360, ground = 300;
  const sky = pick(r, SKIES), facade = pick(r, FACADES), brick = pick(r, BRICKS), glass = '#9cc7d8';
  let s = R(0, 0, W, H, 0, d.grad([[0, sky[0]], [1, sky[1]]]));
  s += C(80 + r() * 600, 50 + r() * 30, 26, '#fff7dc', {opacity: .8});
  s += mountains(d, r, W, 205 + r() * 25);
  const bx = 90 + r() * 70, bw = 470 + r() * 90, bh = 150 + r() * 50, by = ground - bh, tower = r() < .55;
  s += R(0, ground - 4, W, H - ground + 4, 0, '#8d9a98') + R(0, ground + 26, W, H - ground, 0, '#5f6b6a') + L(p`M0 ${ground + 46}H${W}`, '#e7e2c8', 3, {'stroke-dasharray': '26 22'});
  s += R(0, ground - 4, W, 12, 0, '#b9c2c0');
  if (tower) s += R(bx + bw * .62, by - 46, bw * .3, 50, 0, brick);
  s += R(bx, by, bw, bh, 0, facade) + R(bx, by, bw, 14, 0, dark(facade, .12)) + R(bx - 6, by - 8, bw + 12, 10, 2, dark(facade, .3));
  s += R(bx + 24, by + 22, bw * .46, 30, 4, ACCENT) + G(markBody(0, 0, 1), {transform: 'translate(' + n1(bx + 30) + ' ' + n1(by + 21) + ') scale(1)'}) +
    R(bx + 72, by + 33, bw * .46 - 62, 8, 4, '#ffffff', {opacity: .85});
  const amen = (record.amenities || []).slice(0, 3), cols = 4 + (r() < .5 ? 1 : 0), ww = (bw - 40 - (cols - 1) * 10) / cols, wy = by + 66, wh = bh - 66 - 44;
  for (let i = 0; i < cols; i++) {
    const wx = bx + 20 + i * (ww + 10), art = amen[i % Math.max(1, amen.length)] && i < amen.length + 1 ? amen[i % amen.length] : null;
    s += R(wx, wy, ww, wh, 3, d.grad([[0, lite(glass, .35)], [1, glass]]));
    s += G(windowArt(d, art, wx, wy, ww, wh, r), {'clip-path': d.clip(p`M${wx} ${wy}h${ww}v${wh}h${-ww}z`)});
    s += P(p`M${wx + ww * .55} ${wy}l${ww * .25} 0l${-ww * .5} ${wh}l${-ww * .25} 0z`, '#ffffff', {opacity: .22}) + R(wx, wy, ww, wh, 3, 'none', {stroke: dark(facade, .35), 'stroke-width': 3});
  }
  const dx = bx + bw * (.55 + r() * .2), dw = 70;
  s += R(dx - 10, ground - 52, dw + 20, 8, 2, BRAND) + R(dx, ground - 44, dw, 44, 0, d.grad([[0, '#bfe0ea'], [1, '#7fb2c5']])) + L(p`M${dx + dw / 2} ${ground - 44}V${ground}`, BRAND2, 3);
  s += R(bx - 6, ground - 6, bw + 12, 6, 0, dark(facade, .25));
  if (/2026/.test(record.opened_on || '')) {
    let fl = L(p`M${bx} ${by - 4}Q${bx + bw / 2} ${by + 26} ${bx + bw} ${by - 4}`, '#33464c', 1.5);
    for (let i = 1; i < 12; i++) { const t = i / 12, fx = bx + bw * t, fy = by - 4 + 30 * 2 * t * (1 - t); fl += P(p`M${fx - 7} ${fy}h14l-7 14z`, pick(r, [ACCENT, MINT, '#f2b134', '#3d7fc4'])); }
    s += fl;
  }
  s += tree(r, 40 + r() * 30, ground, .9 + r() * .3) + tree(r, W - 60 - r() * 30, ground, .9 + r() * .3);
  if (r() < .7) { const rx = bx - 46; s += L(p`M${rx} ${ground}v-16h28v16`, '#4a5a5e', 2.5) + C(rx + 2, ground - 4, 7, 'none', {stroke: '#33464c', 'stroke-width': 2}) + C(rx + 26, ground - 4, 7, 'none', {stroke: '#33464c', 'stroke-width': 2}); }
  return d.svg(W, H, s);
}

// ---- the club floor of the plan comparison ----
function plansHero() {
  const d = new Doc(), W = 780, H = 300, floor = 228;
  let s = R(0, 0, W, H, 0, '#e8ecea') + R(0, 0, W, floor, 0, d.grad([[0, '#f4f1ea'], [1, '#e5ded2']]));
  for (let i = 0; i < 3; i++) {
    const x = 40 + i * 250, w = 210, y = 26, h = 120;
    s += R(x, y, w, h, 4, d.grad([[0, '#9fd3f0'], [1, '#e6f3fa']])) + G(G(mountains(d, rng('plans' + i), w + 60, 112), {transform: 'translate(' + x + ' ' + (y - 20) + ')'}), {'clip-path': d.clip(p`M${x} ${y}h${w}v${h}h${-w}z`)}) +
      R(x, y, w, h, 4, 'none', {stroke: '#43555a', 'stroke-width': 6}) + L(p`M${x + w / 2} ${y}V${y + h}`, '#43555a', 4);
  }
  s += R(0, floor, W, H - floor, 0, d.grad([[0, '#c98f5c'], [1, '#a87245']]));
  for (let x = 0; x < W; x += 52) s += L(p`M${x} ${floor}L${x - 30} ${H}`, '#b27b4c', 2);
  s += R(0, floor - 6, W, 8, 0, '#3a4b50');
  // squat rack with a bar
  const rx = 70;
  s += L(p`M${rx} ${floor}V${floor - 150}M${rx + 120} ${floor}V${floor - 150}M${rx} ${floor - 150}H${rx + 120}M${rx - 10} ${floor}H${rx + 20}M${rx + 100} ${floor}H${rx + 130}`, '#2c3c41', 8) +
    L(p`M${rx - 34} ${floor - 92}H${rx + 154}`, '#7c8b8f', 6) + R(rx - 40, floor - 112, 14, 40, 3, BRAND) + R(rx + 140, floor - 112, 14, 40, 3, BRAND) +
    R(rx - 52, floor - 106, 10, 28, 3, ACCENT) + R(rx + 156, floor - 106, 10, 28, 3, ACCENT);
  // bench
  s += R(260, floor - 46, 110, 14, 6, BRAND) + L(p`M275 ${floor - 32}V${floor}M355 ${floor - 32}V${floor}M265 ${floor}H285M345 ${floor}H365`, '#2c3c41', 6);
  // dumbbell rack
  const dr = 420;
  s += L(p`M${dr} ${floor}L${dr + 14} ${floor - 70}H${dr + 196}L${dr + 210} ${floor}M${dr + 8} ${floor - 36}H${dr + 202}`, '#2c3c41', 6);
  for (let i = 0; i < 6; i++) {
    const x = dr + 30 + i * 30, c = [ACCENT, MINT, BRAND2, ACCENT, MINT, BRAND2][i];
    s += R(x - 11, floor - 84, 8, 16, 2, c) + R(x + 3, floor - 84, 8, 16, 2, c) + L(p`M${x - 4} ${floor - 76}H${x + 4}`, '#2c3c41', 3) +
      R(x - 11, floor - 50, 8, 16, 2, c) + R(x + 3, floor - 50, 8, 16, 2, c) + L(p`M${x - 4} ${floor - 42}H${x + 4}`, '#2c3c41', 3);
  }
  // kettlebells and a plant
  for (const [x, c] of [[660, ACCENT], [700, BRAND2], [734, MINT]]) s += C(x, floor - 14, 14, c) + L(p`M${x - 8} ${floor - 24}Q${x} ${floor - 44} ${x + 8} ${floor - 24}`, c, 5);
  s += R(735, floor - 110, 26, 40, 4, '#d9cbb5') + P(p`M748 ${floor - 108}Q726 ${floor - 160} 718 ${floor - 150}Q736 ${floor - 140} 748 ${floor - 108}ZM748 ${floor - 108}Q770 ${floor - 168} 778 ${floor - 152}Q760 ${floor - 138} 748 ${floor - 108}Z`, '#3f8f62');
  s += E(390, floor + 40, 300, 10, '#000', {opacity: .08});
  return d.svg(W, H, s);
}

// ---- card faces: no issuer or network marks, one colour per card on file ----
const CARD_COLOURS = [[BRAND, BRAND2], ['#1f6f5c', '#2bb08f'], ['#5b4a8a', '#8e75c9'], ['#7a3b2e', '#c1603f'], ['#2f4f74', '#4f81b5']];
function cardFace(c) {
  const d = new Doc(), r = rng(c.method_id), base = c.brand === 'debit' ? CARD_COLOURS[1] : pick(r, [CARD_COLOURS[0], CARD_COLOURS[2], CARD_COLOURS[3], CARD_COLOURS[4]]);
  let s = R(0, 0, 104, 68, 8, d.grad([[0, base[1]], [1, base[0]]], false));
  s += P('M0 46Q40 30 104 40V68H0Z', '#ffffff', {opacity: .1}) + R(12, 24, 18, 14, 3, '#e9c46a') + L('M12 31H30M21 24V38', '#c9a24a', 1);
  s += L('M80 22q4 6 0 12M86 19q6 9 0 18', '#ffffff', 2, {opacity: .8}) + R(12, 50, 34, 5, 2.5, '#ffffff', {opacity: .7}) + R(52, 50, 14, 5, 2.5, '#ffffff', {opacity: .5});
  if (c.brand === 'debit') s += C(88, 52, 7, '#ffffff', {opacity: .35}) + C(80, 52, 7, '#ffffff', {opacity: .25});
  else s += R(76, 48, 18, 9, 4.5, '#ffffff', {opacity: .35});
  return d.svg(104, 68, s);
}

// ---- line icons (24 x 24, black strokes, used as masks in the text colour) ----
const ICONS = {
  menu: 'M4 7h16M4 12h16M4 17h16', close: 'M6 6l12 12M18 6L6 18', 'chevron-right': 'M9 5l7 7-7 7', 'chevron-down': 'M5 9l7 7 7-7',
  check: 'M5 12.5l4.5 4.5L19 7.5', cross: 'M7 7l10 10M17 7L7 17', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5',
  'user-minus': 'M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 20c1.1-3.5 3.7-5.5 7-5.5 1.6 0 3 .4 4.2 1.2M16 18h6',
  alert: 'M12 4l9 16H3zM12 10v4.5M12 17.5v.1', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.1',
  refresh: 'M19.5 8A8 8 0 0 0 5 9M4.5 16A8 8 0 0 0 19 15M19.5 3.5V8H15M4.5 20.5V16H9', calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3M13 14h3M8 17h3',
  exit: 'M14 4H6v16h8M10 12h10M16.5 8.5L20 12l-3.5 3.5', receipt: 'M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5zM9 8h6M9 12h6M9 16h3',
  snow: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5', swap: 'M4 8h14M14.5 4.5L18 8l-3.5 3.5M20 16H6M9.5 12.5L6 16l3.5 3.5',
  id: 'M3 6h18v12H3zM8.5 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.5 16c.6-1.6 1.6-2.4 3-2.4s2.4.8 3 2.4M14 10h4M14 13.5h4',
  key: 'M8.5 15.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12.2 12.5H21M18 12.5v3M15 12.5v2', dumbbell: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',
  mail: 'M3 6h18v12H3zM3.5 6.5L12 13l8.5-6.5', undo: 'M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3'
};
const iconSvg = d => new Doc().svg(24, 24, L(d, '#000', 2), [24, 24]);

// ---- inputs and outputs ----
function seedRecords() {
  const clubs = new Map(), cards = new Map();
  for (const rel of SEEDS) {
    const file = path.join(PKG, rel);
    if (!fs.existsSync(file)) continue;
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const c of data.clubs || []) if (!clubs.has(c.club_id)) clubs.set(c.club_id, c);
    for (const c of data.cards || []) if (!cards.has(c.method_id)) cards.set(c.method_id, c);
  }
  return {clubs: [...clubs.values()].sort((a, b) => a.club_id < b.club_id ? -1 : 1), cards: [...cards.values()].sort((a, b) => a.method_id < b.method_id ? -1 : 1)};
}
function build() {
  const {clubs, cards} = seedRecords(), files = new Map(), put = (rel, text) => files.set(rel, text);
  const manifest = {schema_version: 'lungelot.media.v1', source: SOURCE, license: LICENSE, generator: 'scripts/draw-pictures.cjs',
    brand: {mark: '/media/brand/mark.svg', wordmark: '/media/brand/wordmark.svg'}, clubs: {}, hero: {plans: '/media/hero/plans.svg'}, cards: {}, icons: {}};
  put('brand/mark.svg', mark());
  put('brand/wordmark.svg', wordmark());
  for (const c of clubs) { put('clubs/' + c.club_id + '.svg', club(c)); manifest.clubs[c.club_id] = '/media/clubs/' + c.club_id + '.svg'; }
  put('hero/plans.svg', plansHero());
  for (const c of cards) { put('cards/' + c.method_id + '.svg', cardFace(c)); manifest.cards[c.method_id] = '/media/cards/' + c.method_id + '.svg'; }
  for (const [name, d] of Object.entries(ICONS)) { put('icons/' + name + '.svg', iconSvg(d)); manifest.icons[name] = '/media/icons/' + name + '.svg'; }
  put('manifest.json', JSON.stringify(manifest, null, 2) + '\n');
  return {files, clubs, cards, manifest, icon: mark()};
}
function onDisk(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) onDisk(f, base, out); else out.push(path.relative(base, f).split(path.sep).join('/'));
  }
  return out.sort();
}
function main() {
  const check = process.argv.includes('--check'), {files, clubs, cards, manifest, icon} = build();
  const existing = onDisk(OUT), problems = [];
  if (check) {
    for (const [rel, text] of files) {
      const f = path.join(OUT, rel);
      if (!fs.existsSync(f)) problems.push('missing ' + rel); else if (fs.readFileSync(f, 'utf8') !== text) problems.push('differs ' + rel);
    }
    for (const rel of existing) if (!files.has(rel)) problems.push('not drawn by this script ' + rel);
    if (!fs.existsSync(ICON) || fs.readFileSync(ICON, 'utf8') !== icon) problems.push('differs gui/icon.svg');
    for (const c of clubs) if (!manifest.clubs[c.club_id]) problems.push('no picture for club ' + c.club_id);
    for (const c of cards) if (!manifest.cards[c.method_id]) problems.push('no picture for card ' + c.method_id);
    for (const [rel, text] of files) if (/<(script|text|style|image|foreignObject)\b|href="(?!#)|xlink:/.test(text)) problems.push('not self-contained ' + rel);
    if (problems.length) { console.error('draw-pictures --check FAIL\n  ' + problems.join('\n  ')); process.exit(1); }
    console.log('draw-pictures --check PASS: ' + files.size + ' files (' + clubs.length + ' clubs, ' + cards.length + ' cards, ' +
      Object.keys(manifest.icons).length + ' icons) and gui/icon.svg equal what the script draws');
    return;
  }
  for (const rel of existing) if (!files.has(rel)) fs.rmSync(path.join(OUT, rel));
  for (const [rel, text] of files) { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, text); }
  fs.writeFileSync(ICON, icon);
  const bytes = [...files.values()].reduce((a, t) => a + Buffer.byteLength(t), 0);
  console.log('draw-pictures: wrote ' + files.size + ' files (' + bytes + ' bytes) under gui/public/media and gui/icon.svg');
}
if (require.main === module) main();
module.exports = {build};
