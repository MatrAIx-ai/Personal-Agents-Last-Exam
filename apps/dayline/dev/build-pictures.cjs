'use strict';
// Maintainer script (not run by tests or the verifier). Draws the web page's pictures as original SVG
// artwork from the evaluation dataset: a scene for every edition (gui/public/img/e/<edition>.svg), a mark
// for every outlet (gui/public/img/o/<outlet>.svg), the tab icon (gui/public/favicon.svg), and the list the
// page reads to find them, with a caption for each scene (gui/public/img/pictures.json).
//
// Each edition's scene is chosen from a library of hand-drawn motifs by the subject its headline names (a
// homer, a pitching start, a road trip, a council vote, a cruise ship, a wind alert, a rate decision, a
// bakery opening, a wildfire...), or else by its section. Editions that share a subject take its motifs in
// turn in order of publication, so neighbours in a list differ. The sky follows the hour of publication in
// the reader's time zone, team colours follow the teams the headline names, and the figures, framing and
// details are placed by a fixed seed from the edition's ID. Deterministic: a re-run writes the same bytes.
// Usage, from the package directory: node dev/build-pictures.cjs
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
const seed = JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation/seed.json'), 'utf8'));
const dataset = JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation/dataset.json'), 'utf8'));
const ZONE = dataset.sources.map(x => x.generation?.parameters?.time_zone).find(Boolean);
const OUT = path.join(pkg, 'gui/public'), W = 400, H = 240;

// ---------- deterministic randomness ----------
function hash(text) { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; }
function rng(n) {
  return () => { n = (n + 0x6d2b79f5) >>> 0; let t = n; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- SVG writing ----------
const num = n => { const r = Math.round(n * 10) / 10; return Object.is(r, -0) ? '0' : String(r); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const attrs = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== false)
  .map(([k, v]) => ' ' + k + '="' + (typeof v === 'number' ? num(v) : esc(v)) + '"').join('');
const tag = (name, o = {}, inner = null) => inner === null ? '<' + name + attrs(o) + '/>' : '<' + name + attrs(o) + '>' + inner + '</' + name + '>';
const rect = (x, y, w, h, fill, o = {}) => tag('rect', {x, y, width: w, height: h, fill, ...o});
const circle = (cx, cy, r, fill, o = {}) => tag('circle', {cx, cy, r, fill, ...o});
const ellipse = (cx, cy, rx, ry, fill, o = {}) => tag('ellipse', {cx, cy, rx, ry, fill, ...o});
const shape = (d, fill, o = {}) => tag('path', {d, fill, ...o});
const poly = (pts, fill, o = {}) => tag('polygon', {points: pts.map(p => num(p[0]) + ',' + num(p[1])).join(' '), fill, ...o});
const line = (x1, y1, x2, y2, stroke, w, o = {}) => tag('line', {x1, y1, x2, y2, stroke, 'stroke-width': w, ...o}); // round caps are set on <svg>
const group = (o, ...kids) => tag('g', o, kids.join(''));
const label = (x, y, s, size, fill, o = {}) => tag('text', {x, y, 'font-family': 'Arial, Helvetica, sans-serif', 'font-weight': 700, 'font-size': size, 'text-anchor': 'middle', fill, ...o}, esc(s));
const d = (...parts) => parts.map(p => typeof p === 'number' ? num(p) : p).join(' ');
const shadow = (cx, cy, rx, ry = rx / 5) => ellipse(cx, cy, rx, ry, '#000000', {opacity: 0.18});

// ---------- colour ----------
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const shade = (c, t) => t < 0 ? mix(c, '#000000', -t) : mix(c, '#ffffff', t);
const SKIN = ['#f1c7a5', '#e0a882', '#c68863', '#a8714b', '#8a5a3c', '#5f3d29'];
const HAIR = ['#1f1a17', '#3b2a1e', '#6b4a2f', '#a7763f', '#d9b26a', '#8f8f8f', '#b2452a'];
const CLOTHES = ['#2f5d8a', '#c0392b', '#2e7d4f', '#e3a325', '#6c4a9e', '#30343b', '#e8e2d6', '#d35f8d', '#1f8a8a', '#8a5a2b', '#4a6fa5', '#b54b2c'];
const PERIOD_SKY = {night: ['#0d1730', '#2c3a68'], dawn: ['#e9967a', '#fbe3c2'], day: ['#5f9fe3', '#d6e9fb'], dusk: ['#4f4386', '#f2946a']};
const hourIn = iso => Number(new Intl.DateTimeFormat('en-US', {timeZone: ZONE, hour: 'numeric', hourCycle: 'h23'}).format(new Date(iso))) % 24;
const periodOf = iso => { const h = hourIn(iso); return h < 5 || h >= 21 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'dusk'; };

// ---------- teams named in sports headlines ----------
const TEAMS = {Gulls: ['#1d3c6e', '#f4f6f9', '#f2b632'], Herons: ['#0f766e', '#e8f5f2', '#f59e0b'], Owls: ['#6b3f1d', '#f5e8d3', '#e07a1f'],
  Pelicans: ['#1e88c8', '#fff8dc', '#f6c343'], Otters: ['#3e2c23', '#efe3cf', '#7fb39a'], Foxes: ['#d4561b', '#1f1f1f', '#f7efe6'], Millers: ['#7a1f2b', '#f3e7c9', '#c9a227']};
const PLACES = ['Lakeport', 'Northgate', 'Granby', 'Ridgeview', 'Cinder Bay', 'Kestrel Point'];
const PLACE_COLOURS = [['#4b2e83', '#f1ecfa', '#b7a6e0'], ['#245c3a', '#eef6ef', '#d4b44a'], ['#9b2226', '#fbeee6', '#ee9b00'], ['#005f73', '#e9f5f7', '#94d2bd'], ['#3d405b', '#f4f1de', '#e07a5f'], ['#5c4033', '#f7efe2', '#c08552']];
function opponentOf(headline) {
  const team = Object.keys(TEAMS).find(t => t !== 'Gulls' && headline.includes(t));
  if (team) return {name: team, colours: TEAMS[team]};
  const place = PLACES.find(p => headline.includes(p));
  if (place) return {name: place, colours: PLACE_COLOURS[PLACES.indexOf(place)]};
  return {name: 'Visitors', colours: PLACE_COLOURS[hash(headline) % PLACE_COLOURS.length]};
}

// Whether a sports headline reports a Gulls loss or a win ("Harbor City" is the Gulls' city); one test for
// the motif rules, the scoreboard and the dugout, so a picture never celebrates a loss.
const GULLS_LOST = /\b(beats? Gulls|holds? off Gulls|over Gulls|edges? Gulls|tops? Gulls|Gulls fall|falls? to|beats? Harbor City|tops? Harbor City|over Harbor City)\b/i;
const GULLS_WON = /\b(Gulls top|Gulls beat|leads Gulls|lifts Gulls|Gulls past|Gulls over|Harbor City beats?|Harbor City tops?|sweep)\b/i;
const scoreOf = headline => headline.match(/\b(\d{1,2})-(\d{1,2})\b/);

// ---------- the picture being drawn ----------
function context(e) {
  const r = rng(hash(e.edition_id)), defs = [];
  const k = {
    e, r, defs, period: periodOf(e.published_at), tone: OUTLET_TONES[e.outlet_id] || OUTLET_TONES.tallywire,
    pick: arr => arr[Math.floor(r() * arr.length)],
    between: (a, b) => a + r() * (b - a),
    int: (a, b) => a + Math.floor(r() * (b - a + 1)),
    chance: p => r() < p,
    grad(stops, {x1 = 0, y1 = 0, x2 = 0, y2 = 1} = {}) {
      const id = 'g' + defs.length;
      defs.push(tag('linearGradient', {id, x1, y1, x2, y2}, stops.map(([o, c, a]) => tag('stop', {offset: o, 'stop-color': c, 'stop-opacity': a})).join('')));
      return 'url(#' + id + ')';
    },
    radial(stops, {cx = 0.5, cy = 0.5, r: rr = 0.5} = {}) {
      const id = 'g' + defs.length;
      defs.push(tag('radialGradient', {id, cx, cy, r: rr}, stops.map(([o, c, a]) => tag('stop', {offset: o, 'stop-color': c, 'stop-opacity': a})).join('')));
      return 'url(#' + id + ')';
    }
  };
  k.night = k.period === 'night';
  k.skin = () => k.pick(SKIN); k.hair = () => k.pick(HAIR); k.cloth = () => k.pick(CLOTHES);
  return k;
}

// ---------- backgrounds ----------
function cloud(k, x, y, s, color) {
  return group({opacity: 0.9}, ellipse(x, y, 30 * s, 10 * s, color), circle(x - 12 * s, y - 6 * s, 11 * s, color), circle(x + 6 * s, y - 10 * s, 14 * s, color), circle(x + 20 * s, y - 3 * s, 9 * s, color));
}
function sky(k, bottom = H, {clouds = true, sun = true} = {}) {
  const [a, b] = PERIOD_SKY[k.period];
  let s = rect(0, 0, W, bottom + 1, k.grad([[0, a], [1, b]]));
  if (k.night) {
    for (let i = 0; i < 26; i++) s += circle(k.between(0, W), k.between(0, bottom * 0.7), k.between(0.5, 1.3), '#ffffff', {opacity: k.between(0.4, 0.9)});
    if (sun) s += circle(k.between(40, W - 40), k.between(20, bottom * 0.35), 13, '#f2efdc');
  } else if (sun) {
    const x = k.between(30, W - 30), y = k.between(18, bottom * 0.4), glow = k.period === 'day' ? '#fff6d0' : '#ffd29a';
    s += circle(x, y, 34, k.radial([[0, glow, 0.7], [1, glow, 0]])) + circle(x, y, 15, glow);
  }
  if (clouds) {
    const c = k.night ? '#3b4778' : k.period === 'day' ? '#ffffff' : '#f6c8b4';
    for (let i = k.int(1, 3); i > 0; i--) s += cloud(k, k.between(20, W - 20), k.between(20, bottom * 0.45), k.between(0.6, 1.3), c);
  }
  return s;
}
function hills(k, y, color, amp = 14, step = 40) {
  let p = 'M0 ' + num(H) + ' L0 ' + num(y);
  for (let x = 0; x <= W + step; x += step) p += ' Q' + num(x + step / 2) + ' ' + num(y - k.between(0, amp * 2)) + ' ' + num(x + step) + ' ' + num(y + k.between(-amp / 2, amp / 2));
  return shape(p + ' L' + num(W + step) + ' ' + num(H) + ' Z', color);
}
const ground = (k, y, color) => rect(0, y, W, H - y, k.grad([[0, color], [1, shade(color, -0.25)]]));
function water(k, y, color) {
  let s = rect(0, y, W, H - y, k.grad([[0, shade(color, 0.15)], [1, shade(color, -0.3)]]));
  for (let i = 0; i < 9; i++) { const wy = k.between(y + 4, H - 4), wx = k.between(0, W - 60); s += line(wx, wy, wx + k.between(20, 60), wy, '#ffffff', 1.2, {opacity: 0.35}); }
  return s;
}
function windowsOf(k, x, y, w, h, lit, cols = 3, rows = 4) {
  let s = '';
  const cw = w / (cols * 2 + 1), rh = h / (rows * 2 + 1);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const on = lit ? k.chance(0.55) : k.chance(0.15);
    s += rect(x + cw * (1 + i * 2), y + rh * (1 + j * 2), cw, rh, on ? (lit ? '#ffd98a' : '#e8f1fb') : (lit ? '#26304a' : '#9fb3c8'));
  }
  return s;
}
function skyline(k, base, color, {lit = k.night, minH = 30, maxH = 110} = {}) {
  let s = '', x = -k.between(0, 20);
  while (x < W) {
    const w = k.between(26, 52), h = k.between(minH, maxH), c = shade(color, k.between(-0.12, 0.12));
    s += rect(x, base - h, w, h, c) + windowsOf(k, x, base - h, w, h, lit, Math.max(2, Math.round(w / 14)), Math.max(2, Math.round(h / 18)));
    x += w + k.between(2, 8);
  }
  return s;
}
function tree(k, x, y, s, kind = k.pick(['round', 'pine', 'palm'])) {
  const leaf = k.night ? '#1f3a2c' : k.pick(['#3f7d3a', '#4c8f43', '#2f6b3a', '#6a9a3a']);
  if (kind === 'pine') return shadow(x, y, 10 * s) + rect(x - 2 * s, y - 10 * s, 4 * s, 10 * s, '#5a3b22') + poly([[x, y - 52 * s], [x - 16 * s, y - 10 * s], [x + 16 * s, y - 10 * s]], leaf) + poly([[x, y - 62 * s], [x - 11 * s, y - 30 * s], [x + 11 * s, y - 30 * s]], shade(leaf, 0.1));
  if (kind === 'palm') {
    let p = line(x, y, x + 6 * s, y - 50 * s, '#7a5634', 4 * s);
    for (const a of [-150, -110, -60, -20, 20]) { const rad = a * Math.PI / 180; p += shape(d('M', x + 6 * s, y - 50 * s, 'Q', x + 6 * s + Math.cos(rad) * 18 * s, y - 58 * s + Math.sin(rad) * 6 * s, x + 6 * s + Math.cos(rad) * 30 * s, y - 44 * s + Math.sin(rad) * 14 * s), 'none', {stroke: leaf, 'stroke-width': 4 * s, 'stroke-linecap': 'round'}); }
    return shadow(x, y, 10 * s) + p;
  }
  return shadow(x, y, 14 * s) + rect(x - 2.5 * s, y - 16 * s, 5 * s, 16 * s, '#5a3b22') + circle(x, y - 30 * s, 17 * s, leaf) + circle(x - 10 * s, y - 22 * s, 11 * s, shade(leaf, -0.1)) + circle(x + 9 * s, y - 36 * s, 10 * s, shade(leaf, 0.12));
}
function vignette(k) { return rect(0, 0, W, H, k.radial([[0.55, '#000000', 0], [1, '#000000', 0.32]], {r: 0.75})); }

// ---------- people ----------
// Angles in degrees: 0 points down, 90 forward (the way the figure faces), 180 up, -90 back.
const POSES = {
  stand: {l: [-5, 0], r: [6, 0], la: [-12, -6], ra: [12, 6]},
  walk: {l: [-24, -6], r: [22, 12], la: [24, 12], ra: [-22, -12], lean: 3},
  run: {l: [-50, 15], r: [48, 100], la: [70, 120], ra: [-60, -100], lean: 16},
  cheer: {l: [-12, -2], r: [12, 2], la: [-155, -172], ra: [155, 172]},
  swing: {l: [-26, -4], r: [24, 6], la: [100, 135], ra: [82, 125], lean: -4},
  pitch: {l: [-10, 0], r: [-100, -30], la: [-130, -165], ra: [70, 25], lean: 12},
  crouch: {l: [-80, 12], r: [80, -12], la: [70, 100], ra: [-40, -80], lean: 22, drop: 17},
  reach: {l: [-14, 6], r: [18, 40], la: [-30, -15], ra: [168, 176], lean: -6},
  point: {l: [-5, 0], r: [6, 0], la: [-12, -6], ra: [96, 92]},
  sit: {l: [88, 0], r: [84, 6], la: [40, 75], ra: [30, 65], drop: 21},
  carry: {l: [-7, 0], r: [9, 0], la: [55, 100], ra: [-55, -100]},
  slide: {l: [95, 92], r: [70, 100], la: [175, 178], ra: [120, 140], lean: -62, drop: 26},
  dive: {l: [-95, -100], r: [-80, -95], la: [96, 92], ra: [80, 88], lean: 72, drop: 30},
  podium: {l: [-5, 0], r: [6, 0], la: [40, 85], ra: [-20, -10]}
};
function person(k, x, y, s, o = {}) {
  const pose = POSES[o.pose || 'stand'], facing = o.facing || 1, drop = pose.drop || 0, lean = (pose.lean || 0) * Math.PI / 180;
  const shirt = o.shirt || k.cloth(), pants = o.pants || shade(k.cloth(), -0.35), skin = o.skin || k.skin(), hair = o.hair || k.hair();
  const at = (x0, y0, a, len) => { const rad = a * Math.PI / 180; return [x0 + Math.sin(rad) * len, y0 + Math.cos(rad) * len]; };
  const hip = [0, -44 + drop], sh = [hip[0] + Math.sin(lean) * 28, hip[1] - Math.cos(lean) * 28], head = [hip[0] + Math.sin(lean) * 40, hip[1] - Math.cos(lean) * 40];
  const limb = (p0, p1, p2, c, w) => shape(d('M', p0[0], p0[1], 'L', p1[0], p1[1], p2[0], p2[1]), 'none', {stroke: c, 'stroke-width': w, 'stroke-linejoin': 'round'});
  const leg = ([a1, a2], c) => { const knee = at(hip[0], hip[1], a1, 22), foot = at(knee[0], knee[1], a2, 22); return limb(hip, knee, foot, c, 7.5) + ellipse(foot[0] + 3, foot[1], 5, 2.6, '#2a2522'); };
  const arm = ([a1, a2], c, front) => {
    const el = at(sh[0], sh[1], a1, 15), hand = at(el[0], el[1], a2, 14);
    let s2 = limb(sh, el, hand, c, 6) + circle(hand[0], hand[1], 3, skin);
    if (front && o.bat) { const tip = at(hand[0], hand[1], o.bat, 34); s2 += line(hand[0], hand[1], tip[0], tip[1], '#c89b5e', 4); }
    if (front && o.glove) s2 += circle(hand[0], hand[1], 5.5, '#8a5a2b');
    if (front && o.hold) s2 += o.hold(hand[0], hand[1]);
    return s2;
  };
  let body = leg(pose.l, shade(pants, -0.18)) + arm(pose.la, shade(shirt, -0.2), false) + line(hip[0], hip[1], sh[0], sh[1], shirt, 15) + leg(pose.r, pants);
  body += circle(head[0], head[1], 8, skin);
  if (o.helmet || o.cap) body += shape(d('M', head[0] - 8.5, head[1] - 1, 'A 8.5 8.5 0 0 1', head[0] + 8.5, head[1] - 1, 'Z'), o.helmet || o.cap) + rect(head[0] + 4, head[1] - 2.5, 8, 2.5, shade(o.helmet || o.cap, -0.2));
  else if (o.mortar) body += poly([[head[0] - 12, head[1] - 8], [head[0], head[1] - 13], [head[0] + 12, head[1] - 8], [head[0], head[1] - 4]], o.mortar);
  else body += shape(d('M', head[0] - 8, head[1] - 1, 'A 8 8 0 0 1', head[0] + 8, head[1] - 2, 'L', head[0] + 7, head[1] - 4, 'Q', head[0], head[1] - 9, head[0] - 8, head[1] + 2, 'Z'), hair);
  body += arm(pose.ra, shirt, true);
  return (o.noShadow ? '' : shadow(x, y, 15 * s)) + group({transform: 'translate(' + num(x) + ' ' + num(y) + ') scale(' + num(s * facing) + ' ' + num(s) + ')'}, body);
}
// A crowd is two repeating tiles of heads and shoulders at different widths, so it reads as many people in
// a few hundred bytes.
function crowd(k, x0, x1, y0, y1, s, colours = CLOTHES) {
  let out = '';
  for (const [tw, oy] of [[46, 0], [57, 4.5]]) {
    const id = 'p' + k.defs.length;
    let tile = '';
    for (let i = 0; i < 5; i++) { const x = (i * tw / 5 + k.between(0, 3)) * s, y = (oy + 6) * s; tile += ellipse(x + 4 * s, y + 5 * s, 4.5 * s, 4 * s, k.pick(colours)) + circle(x + 4 * s, y - 1 * s, 2.6 * s, k.pick(SKIN)); }
    k.defs.push(tag('pattern', {id, width: tw * s, height: 9 * s, patternUnits: 'userSpaceOnUse', x: x0 + k.between(0, 20), y: y0}, tile));
    out += rect(x0, y0, x1 - x0, y1 - y0 + 9 * s, 'url(#' + id + ')');
  }
  return out;
}

// ---------- the motif library ----------
// Each motif draws one scene and returns [svg, caption]. Motifs that show words or numbers are not mirrored.
const M = {};
const NOMIRROR = new Set();
const words = (...names) => names.forEach(n => NOMIRROR.add(n));

// Baseball, for the Gulls beat.
function field(k, top) {
  const grass = k.night ? '#2f6b3c' : '#4e9a49';
  let s = ground(k, top, grass);
  for (let i = 0; i < 8; i += 2) s += poly([[i * 60 - 40, H], [i * 60 + 20, H], [i * 40 + 60, top], [i * 40 + 30, top]], '#ffffff', {opacity: 0.06});
  return s;
}
function stands(k, top, bottom, c) {
  let s = rect(0, top, W, bottom - top, shade(c[0], -0.25)) + crowd(k, 0, W, top + 6, bottom - 6, 0.9, [c[0], c[1], c[2], '#d9d4c7', '#3a3f4b']);
  return s + rect(0, bottom - 4, W, 6, shade(c[0], -0.45));
}
const lights = (k, xs, top) => xs.map(x => line(x, top + 70, x, top + 6, '#c9ccd4', 2.5) + rect(x - 12, top, 24, 9, '#fff9dc') + circle(x, top + 4, 26, k.radial([[0, '#fff7cc', 0.55], [1, '#fff7cc', 0]]))).join('');
M.batterSwing = k => {
  const us = TEAMS.Gulls, them = opponentOf(k.e.headline).colours, top = 112;
  let s = sky(k, top, {clouds: !k.night}) + stands(k, 70, top, them) + (k.night ? lights(k, [60, 340], 18) : '') + field(k, top);
  s += ellipse(210, 200, 90, 22, '#c99a64') + poly([[200, 196], [214, 196], [214, 201], [207, 205], [200, 201]], '#ffffff');
  s += person(k, 175, 205, 1.25, {pose: 'swing', shirt: us[1], pants: us[1], helmet: us[0], bat: k.between(60, 110)});
  s += person(k, 262, 214, 1.15, {pose: 'crouch', shirt: them[0], pants: them[1], helmet: shade(them[0], -0.2), facing: -1, glove: true});
  s += person(k, 300, 210, 1.1, {pose: 'crouch', shirt: '#2b2f38', pants: '#7d8590', cap: '#1d1f24', facing: -1});
  const bx = k.between(60, 150), by = k.between(120, 160);
  s += circle(bx, by, 3.2, '#ffffff') + line(bx + 6, by + 2, bx + 26, by + 8, '#ffffff', 1.5, {opacity: 0.5});
  return [s, 'A Gulls batter swings at a pitch' + (k.night ? ' under the lights' : '')];
};
M.pitcherWindup = k => {
  const us = TEAMS.Gulls, them = opponentOf(k.e.headline).colours, side = k.chance(0.5) ? us : them;
  let s = sky(k, 150) + (k.night ? lights(k, [k.between(30, 90), k.between(310, 370)], 12) : '') + stands(k, 108, 150, them) + field(k, 150);
  s += ellipse(200, 205, 110, 26, '#c99a64') + rect(186, 196, 28, 4, '#f4f4f4');
  s += person(k, 200, 200, 1.7, {pose: 'pitch', shirt: side[1], pants: side[1], cap: side[0], glove: true, facing: k.chance(0.5) ? 1 : -1});
  return [s, 'A pitcher winds up on the mound'];
};
M.slideBase = k => {
  const us = TEAMS.Gulls, them = opponentOf(k.e.headline).colours;
  let s = sky(k, 96) + stands(k, 52, 96, us) + field(k, 96) + ellipse(200, 200, 190, 50, '#c99a64');
  for (let i = 0; i < 8; i++) s += circle(k.between(150, 250), k.between(180, 215), k.between(6, 16), '#d9b98c', {opacity: 0.55});
  s += rect(200, 196, 18, 8, '#ffffff', {transform: 'rotate(8 209 200)'});
  s += person(k, 175, 214, 1.4, {pose: 'slide', shirt: us[1], pants: us[1], helmet: us[0]});
  s += person(k, 250, 210, 1.35, {pose: 'reach', shirt: them[1], pants: them[1], cap: them[0], glove: true, facing: -1});
  return [s, 'A runner slides into the bag ahead of the tag'];
};
M.outfieldCatch = k => {
  const us = TEAMS.Gulls;
  let s = sky(k, 110) + stands(k, 70, 110, opponentOf(k.e.headline).colours) + rect(0, 110, W, 34, '#245c3a') + label(k.between(80, 320), 134, k.pick(['400', '385', '372', '410']), 16, '#f4f1de');
  s += rect(0, 144, W, 6, '#e3c26b') + field(k, 150);
  s += person(k, 210, 208, 1.6, {pose: 'reach', shirt: us[1], pants: us[1], cap: us[0], glove: true, facing: k.chance(0.5) ? 1 : -1});
  s += circle(k.between(196, 236), 92, 3.4, '#ffffff');
  return [s, 'An outfielder leaps at the wall for a fly ball'];
};
words('outfieldCatch');
M.homerArc = k => {
  const us = TEAMS.Gulls, them = opponentOf(k.e.headline).colours;
  let s = sky(k, 120) + (k.night ? lights(k, [40, 360], 14) : '') + stands(k, 74, 120, them) + field(k, 120);
  const sx = k.between(120, 200);
  s += shape(d('M', sx, 205, 'Q', sx + 90, k.between(0, 30), k.between(300, 380), 70), 'none', {stroke: '#ffffff', 'stroke-width': 2, 'stroke-dasharray': '4 5', opacity: 0.9});
  s += circle(k.between(300, 380), 66, 3.6, '#ffffff');
  s += person(k, sx - 10, 215, 1.3, {pose: 'swing', shirt: us[1], pants: us[1], helmet: us[0], bat: 150});
  s += crowd(k, 250, 400, 80, 112, 0.9, ['#ffffff', us[2], us[0]]);
  return [s, 'A home run sails toward the seats'];
};
M.plateCelebration = k => {
  const us = TEAMS.Gulls;
  let s = sky(k, 104) + stands(k, 60, 104, us) + field(k, 104) + ellipse(200, 214, 150, 26, '#c99a64');
  const n = k.int(4, 6);
  for (let i = 0; i < n; i++) s += person(k, 70 + i * (260 / (n - 1)) + k.between(-10, 10), 214 + k.between(-6, 4), k.between(1.05, 1.3), {pose: k.pick(['cheer', 'cheer', 'run', 'stand']), shirt: us[1], pants: us[1], cap: us[0], facing: k.chance(0.5) ? 1 : -1});
  for (let i = 0; i < 14; i++) s += rect(k.between(40, 360), k.between(20, 120), 3, 6, k.pick([us[2], '#ffffff', '#e94f37']), {transform: 'rotate(' + num(k.between(0, 90)) + ')', opacity: 0.85});
  return [s, 'Gulls players mob the plate after the winning run'];
};
M.dugout = k => {
  const lost = GULLS_LOST.test(k.e.headline), us = TEAMS.Gulls;
  let s = field(k, 0) + rect(0, 96, W, 144, '#3a3d44') + rect(0, 96, W, 10, '#22252b') + rect(0, 186, W, 54, '#55595f') + rect(0, 150, W, 6, '#9aa0a8');
  const n = k.int(4, 6);
  for (let i = 0; i < n; i++) s += person(k, 50 + i * 62 + k.between(-8, 8), 186, 1.15, {pose: lost ? k.pick(['stand', 'sit']) : k.pick(['cheer', 'point', 'stand']), shirt: us[1], pants: us[1], cap: us[0], noShadow: true});
  s += rect(0, 150, W, 4, '#c0c5cc');
  return [s, lost ? 'The Gulls dugout watches the final out' : 'The Gulls dugout leans on the rail as a rally builds'];
};
M.stadiumWide = k => {
  const them = opponentOf(k.e.headline).colours;
  let s = sky(k, 100, {clouds: !k.night}) + (k.night ? lights(k, [30, 120, 280, 370], 10) : '');
  s += shape('M0 100 Q200 60 400 100 L400 150 L0 150 Z', shade(them[0], -0.3)) + crowd(k, 0, 400, 90, 140, 0.75, ['#ffffff', them[0], them[2], '#c9c2b6', '#3d4450']);
  s += field(k, 150) + shape('M200 236 L120 190 L200 160 L280 190 Z', '#c99a64') + shape('M200 226 L145 192 L200 172 L255 192 Z', k.night ? '#2f6b3c' : '#4e9a49');
  for (const [x, y] of [[200, 232], [276, 190], [200, 163], [124, 190]]) s += rect(x - 3, y - 3, 6, 6, '#ffffff');
  for (let i = 0; i < 9; i++) s += circle(k.between(110, 300), k.between(165, 225), 2.2, '#f4f4f4');
  return [s, 'A full ballpark ' + (k.night ? 'under the lights' : 'on a ' + k.period + ' game')];
};
M.scoreboard = k => {
  // Only headlines that carry a final score get this motif (see candidates()); the board shows that score.
  const them = opponentOf(k.e.headline), score = scoreOf(k.e.headline), us = TEAMS.Gulls;
  const [a, b] = [Number(score[1]), Number(score[2])];
  const [g, o] = GULLS_LOST.test(k.e.headline) ? [Math.min(a, b), Math.max(a, b)] : [Math.max(a, b), Math.min(a, b)];
  let s = sky(k, 160) + field(k, 160) + rect(60, 26, 280, 150, '#1b2620') + rect(60, 26, 280, 22, us[0]) + label(200, 42, 'FINAL', 14, '#ffd866');
  s += rect(78, 62, 244, 46, '#101712') + rect(78, 116, 244, 46, '#101712');
  s += label(140, 94, 'GULLS', 20, '#f4f1de') + label(290, 94, String(g), 26, '#ffd866') + label(140, 148, them.name.toUpperCase().slice(0, 9), 20, '#f4f1de') + label(290, 148, String(o), 26, '#ffd866');
  s += line(110, 176, 110, 200, '#5d636b', 6) + line(290, 176, 290, 200, '#5d636b', 6) + crowd(k, 0, 400, 205, 236, 0.9);
  return [s, 'The scoreboard shows the final score'];
};
words('scoreboard');
M.fansStands = k => {
  const us = TEAMS.Gulls;
  let s = sky(k, 60) + rect(0, 60, W, 180, shade(us[0], -0.35));
  s += crowd(k, 0, W, 66, 96, 0.9, [us[0], us[1], us[2], '#d9d4c7']);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
    const x = 34 + i * 66 + (row % 2) * 30 + k.between(-6, 6), y = 120 + row * 44;
    s += person(k, x, y + 30, 0.72, {pose: k.chance(0.45) ? 'cheer' : 'stand', shirt: k.pick([us[0], us[1], us[2], k.cloth()]), cap: k.chance(0.4) ? us[0] : undefined, noShadow: true});
  }
  const bx = k.between(40, 270), by = k.between(68, 86);
  s += rect(bx, by, 96, 24, '#ffffff', {rx: 3}) + label(bx + 48, by + 17, 'GO GULLS', 13, us[0]);
  return [s, 'Gulls fans on their feet in the stands'];
};
words('fansStands');
M.ballparkGate = k => {
  const us = TEAMS.Gulls;
  let s = sky(k, 150) + rect(40, 50, 320, 110, '#b9a58c') + rect(40, 50, 320, 16, shade('#b9a58c', -0.2));
  for (let i = 0; i < 5; i++) s += shape(d('M', 64 + i * 58, 160, 'L', 64 + i * 58, 110, 'A 22 22 0 0 1', 108 + i * 58, 110, 'L', 108 + i * 58, 160, 'Z'), '#3a2f28');
  s += rect(120, 66, 160, 26, us[0]) + label(200, 85, 'GULLS BASEBALL', 15, us[2]);
  for (const x of [52, 348]) s += rect(x - 9, 30, 18, 46, k.pick([us[2], '#e94f37'])) + line(x, 30, x, 76, '#6b6f78', 2);
  s += ground(k, 160, '#9a9488');
  for (let i = 0; i < 7; i++) s += person(k, k.between(30, 370), k.between(190, 232), k.between(0.75, 1.05), {pose: 'walk', shirt: k.pick([us[0], us[1], us[2], k.cloth()]), cap: k.chance(0.5) ? us[0] : undefined, facing: k.chance(0.6) ? 1 : -1});
  return [s, 'Fans walk to the ballpark gates before the first pitch'];
};
words('ballparkGate');
M.teamBus = k => {
  const us = TEAMS.Gulls;
  let s = sky(k, 140) + hills(k, 130, k.night ? '#24304a' : '#8fae7a', 12) + ground(k, 150, '#5f6368');
  s += rect(0, 186, W, 4, '#f2d16b') + rect(0, 150, W, 3, '#d6d6d6');
  const bx = k.between(40, 150);
  s += shadow(bx + 110, 196, 120, 8) + rect(bx, 126, 220, 64, us[0], {rx: 10}) + rect(bx, 168, 220, 8, us[2]);
  for (let i = 0; i < 6; i++) s += rect(bx + 14 + i * 32, 136, 24, 20, k.night ? '#ffe39a' : '#bcd6ee', {rx: 3});
  s += label(bx + 110, 186, 'GULLS', 11, '#ffffff') + circle(bx + 44, 192, 12, '#1f1f1f') + circle(bx + 176, 192, 12, '#1f1f1f') + circle(bx + 44, 192, 5, '#8d929a') + circle(bx + 176, 192, 5, '#8d929a');
  return [s, 'The Gulls team bus heads out on a road trip'];
};
words('teamBus');
M.scheduleBoard = k => {
  const us = TEAMS.Gulls, them = opponentOf(k.e.headline);
  let s = rect(0, 0, W, H, '#e9e4da') + rect(40, 24, 320, 192, '#ffffff', {rx: 8}) + rect(40, 24, 320, 36, us[0], {rx: 8}) + rect(40, 48, 320, 12, us[0]) + label(200, 50, 'THIS WEEK', 16, us[2]);
  const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
  for (let i = 0; i < 7; i++) {
    const x = 50 + i * 44, game = k.chance(0.6);
    s += rect(x, 70, 40, 132, game ? shade(them.colours[0], 0.8) : '#f3f1ec', {rx: 4}) + label(x + 20, 88, days[i], 10, '#4a4f58');
    if (game) s += circle(x + 20, 126, 12, them.colours[0]) + label(x + 20, 162, k.chance(0.5) ? 'HOME' : 'AWAY', 8, '#4a4f58') + label(x + 20, 182, k.pick(['1:05', '6:40', '7:10', '4:05']), 9, '#1f2a3a');
  }
  return [s, 'The Gulls schedule for the week'];
};
words('scheduleBoard');
M.gloveBall = k => {
  let s = ground(k, 0, k.night ? '#2f6b3c' : '#5aa152');
  for (let i = 0; i < 40; i++) s += line(k.between(0, W), k.between(0, H), k.between(0, W), k.between(0, H), '#ffffff', 0.6, {opacity: 0.08});
  const x = k.between(150, 250), y = k.between(110, 140);
  s += shadow(x + 10, y + 52, 90, 16) + shape(d('M', x - 70, y + 40, 'Q', x - 90, y - 40, x - 30, y - 60, 'Q', x + 30, y - 75, x + 70, y - 30, 'Q', x + 90, y + 10, x + 50, y + 45, 'Z'), '#8a5a2b');
  for (let i = 0; i < 4; i++) s += line(x - 40 + i * 22, y - 55, x - 50 + i * 26, y + 20, '#6b4220', 3);
  s += circle(x + 6, y - 8, 30, '#f7f5ef') + shape(d('M', x - 14, y - 32, 'Q', x - 2, y - 8, x - 14, y + 16), 'none', {stroke: '#c0392b', 'stroke-width': 2, 'stroke-dasharray': '3 3'}) + shape(d('M', x + 26, y - 32, 'Q', x + 14, y - 8, x + 26, y + 16), 'none', {stroke: '#c0392b', 'stroke-width': 2, 'stroke-dasharray': '3 3'});
  return [s, 'A baseball rests in a worn glove on the grass'];
};

// The coast: Costa Norte's towns and port.
M.cruisePort = k => {
  let s = sky(k, 130) + hills(k, 118, k.night ? '#1f2c44' : '#8aa7b5', 10) + water(k, 140, k.night ? '#1b3756' : '#2f7fb4');
  const x = k.between(60, 150);
  s += shape(d('M', x, 170, 'L', x + 230, 170, 'L', x + 215, 196, 'L', x + 18, 196, 'Z'), '#ffffff') + rect(x + 30, 140, 170, 30, '#f2f4f7') + rect(x + 60, 120, 110, 22, '#e6eaef');
  for (let i = 0; i < 12; i++) s += rect(x + 38 + i * 13.5, 150, 8, 6, k.night ? '#ffe39a' : '#3b6ea5');
  s += rect(x + 140, 100, 16, 22, k.tone[0]) + rect(0, 196, W, 44, '#7d7f84') + rect(0, 196, W, 6, '#a9adb3');
  for (let i = 0; i < 5; i++) s += person(k, k.between(20, 380), k.between(214, 236), 0.7, {pose: 'walk', facing: k.chance(0.5) ? 1 : -1});
  return [s, 'A cruise ship docked at the port'];
};
M.windPalms = k => {
  let s = rect(0, 0, W, H, k.grad([[0, k.night ? '#1b2235' : '#7f8ea3'], [1, k.night ? '#3a4458' : '#c9d2dc']])) + water(k, 150, '#4f7896');
  for (let i = 0; i < 4; i++) s += cloud(k, k.between(0, W), k.between(20, 90), k.between(0.9, 1.6), k.night ? '#2f3a50' : '#9aa6b6');
  for (let i = 0; i < 10; i++) { const y = k.between(150, 230), x = k.between(0, 320); s += shape(d('M', x, y, 'q 18 -8 36 0 t 36 0'), 'none', {stroke: '#ffffff', 'stroke-width': 1.6, opacity: 0.6}); }
  for (const x of [k.between(40, 120), k.between(250, 360)]) {
    s += line(x, 200, x + 18, 120, '#6b4a2f', 5);
    for (let i = 0; i < 5; i++) s += shape(d('M', x + 18, 120, 'q', 30, k.between(-8, 10), 56, k.between(4, 22)), 'none', {stroke: '#2f6b3a', 'stroke-width': 5, 'stroke-linecap': 'round'});
  }
  for (let i = 0; i < 8; i++) { const y = k.between(30, 140), x = k.between(0, W); s += line(x, y, x + 50, y + 4, '#ffffff', 1.2, {opacity: 0.5}); }
  s += ground(k, 200, '#d8c39a') + person(k, k.between(150, 250), 228, 0.9, {pose: 'walk', facing: -1});
  return [s, 'Palms bend in a strong wind on the shore'];
};
M.festival = k => {
  let s = sky(k, 120) + skyline(k, 128, k.night ? '#2c3346' : '#c4b8a6', {maxH: 50}) + ground(k, 128, '#a1937e');
  const cols = [k.tone[0], '#e94f37', '#f2b632', '#2e7d4f', '#3b6ea5'];
  for (let i = 0; i < 4; i++) { const x = 20 + i * 96 + k.between(-6, 6); s += poly([[x, 150], [x + 40, 120], [x + 80, 150]], k.pick(cols)) + rect(x + 4, 150, 72, 44, '#f4ede2') + rect(x + 4, 150, 72, 8, shade(k.pick(cols), -0.1)); }
  s += shape('M0 112 Q100 140 200 112 T400 112', 'none', {stroke: '#3a3a3a', 'stroke-width': 1});
  for (let i = 0; i < 20; i++) s += circle(i * 20 + 10, 112 + Math.sin(i / 3) * 10 + 8, 3, k.pick(['#ffd866', '#ff8c69', '#9be7ff']));
  s += crowd(k, 0, W, 196, 236, 1.0);
  return [s, 'Festival stalls and a crowd on the waterfront'];
};
M.promenade = k => {
  let s = sky(k, 120) + water(k, 120, k.night ? '#1b3756' : '#3b8fc4') + rect(0, 168, W, 72, '#d9cdb5') + rect(0, 164, W, 6, '#8f8a82');
  for (let x = 10; x < W; x += 24) s += line(x, 164, x, 150, '#8f8a82', 2);
  s += line(0, 150, W, 150, '#8f8a82', 2);
  for (let i = 0; i < 3; i++) s += tree(k, 40 + i * 150 + k.between(-20, 20), 204, 0.9, 'palm');
  for (let i = 0; i < 6; i++) s += person(k, k.between(10, 390), k.between(200, 236), k.between(0.7, 0.95), {pose: 'walk', facing: k.chance(0.5) ? 1 : -1});
  s += rect(k.between(80, 300), 200, 40, 6, '#6b4a2f');
  return [s, 'People stroll along the seafront promenade'];
};
M.fishingBoats = k => {
  let s = sky(k, 120) + hills(k, 112, k.night ? '#1d2a40' : '#7f9eb0', 16) + water(k, 120, k.night ? '#183250' : '#2f7fb4');
  for (let i = 0; i < 3; i++) {
    const x = 30 + i * 120 + k.between(-20, 20), y = 160 + i * 18, c = k.pick(['#c0392b', '#2e7d4f', '#f2b632', '#3b6ea5', '#ffffff']);
    s += shape(d('M', x, y, 'L', x + 90, y, 'L', x + 76, y + 18, 'L', x + 10, y + 18, 'Z'), c) + rect(x + 34, y - 18, 26, 18, '#f4f1e6') + line(x + 50, y - 18, x + 50, y - 60, '#5a3b22', 2.5) + line(x + 50, y - 58, x + 88, y - 10, '#5a3b22', 1);
    s += ellipse(x + 45, y + 22, 50, 4, '#000000', {opacity: 0.15});
  }
  return [s, 'Fishing boats in the harbour'];
};
M.lighthouse = k => {
  let s = sky(k, 150) + water(k, 150, k.night ? '#172e4c' : '#2c79ad');
  const x = k.between(90, 300);
  s += shape(d('M', x - 80, 240, 'Q', x - 40, 150, x + 10, 150, 'Q', x + 70, 160, x + 110, 240, 'Z'), '#6b6155') + poly([[x - 12, 152], [x + 12, 152], [x + 8, 70], [x - 8, 70]], '#f4f1ea');
  for (let i = 0; i < 3; i++) s += poly([[x - 11 + i * 1.3, 140 - i * 26], [x + 11 - i * 1.3, 140 - i * 26], [x + 10.5 - i * 1.3, 128 - i * 26], [x - 10.5 + i * 1.3, 128 - i * 26]], '#c0392b');
  s += rect(x - 10, 56, 20, 14, '#ffd866') + poly([[x - 12, 56], [x + 12, 56], [x, 44]], '#30343b');
  if (k.night || k.period === 'dusk') s += poly([[x, 63], [x + 200, 30], [x + 200, 96]], '#fff3b0', {opacity: 0.35});
  return [s, 'A lighthouse on the rocks above the sea'];
};
M.clinic = k => {
  let s = sky(k, 100) + rect(50, 70, 300, 130, '#f2f4f7') + rect(50, 62, 300, 12, '#c8ced6') + windowsOf(k, 50, 74, 300, 70, k.night, 6, 2);
  s += rect(170, 150, 60, 50, '#9fc5e8') + rect(178, 92, 44, 44, '#ffffff') + rect(194, 98, 12, 32, '#d62828') + rect(184, 108, 32, 12, '#d62828') + ground(k, 200, '#9a9488');
  const ax = k.chance(0.5) ? 40 : 250;
  s += shadow(ax + 55, 226, 60, 6) + rect(ax, 182, 110, 40, '#ffffff', {rx: 6}) + rect(ax, 202, 110, 6, '#d62828') + rect(ax + 70, 186, 34, 16, '#bcd6ee') + circle(ax + 24, 224, 9, '#1f1f1f') + circle(ax + 88, 224, 9, '#1f1f1f') + rect(ax + 40, 178, 18, 5, '#3b82f6');
  return [s, 'An ambulance outside a new health clinic'];
};
M.busStreet = k => {
  let s = sky(k, 110) + skyline(k, 150, k.night ? '#2c3346' : '#c9bfb2', {maxH: 90}) + ground(k, 150, '#5f6368') + rect(0, 150, W, 8, '#b5b1a8');
  for (let x = 0; x < W; x += 50) s += rect(x + 10, 200, 26, 4, '#f2f2f2');
  const bx = k.between(40, 170), c = k.pick(['#f2b632', '#2e7d4f', '#3b6ea5', '#c0392b']);
  s += shadow(bx + 100, 196, 105, 7) + rect(bx, 136, 200, 56, c, {rx: 8}) + rect(bx + 160, 144, 34, 26, '#bcd6ee');
  for (let i = 0; i < 5; i++) s += rect(bx + 10 + i * 30, 144, 24, 22, k.night ? '#ffe39a' : '#bcd6ee', {rx: 2});
  s += label(bx + 178, 186, String(k.int(2, 9)), 12, '#ffffff') + circle(bx + 40, 194, 11, '#1f1f1f') + circle(bx + 160, 194, 11, '#1f1f1f');
  s += person(k, bx + 220, 184, 0.85, {pose: 'stand'}) + person(k, bx + 240, 186, 0.8, {pose: 'stand', facing: -1});
  return [s, 'A city bus pulls up at a stop'];
};
words('busStreet');

// Civic life: councils, capitols, votes.
M.councilChamber = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#d9cbb5'], [1, '#b59f82']])) + rect(0, 0, W, 40, '#8a6f52');
  s += shape('M30 120 Q200 70 370 120 L370 150 Q200 104 30 150 Z', '#6b4a2f') + rect(150, 60, 100, 14, k.tone[0]);
  const n = k.int(5, 7);
  for (let i = 0; i < n; i++) { const t = i / (n - 1), x = 50 + t * 300, y = 118 - Math.sin(t * Math.PI) * 30; s += person(k, x, y + 4, 0.72, {pose: 'stand', noShadow: true}); }
  s += shape('M30 120 Q200 74 370 120 L370 154 Q200 110 30 154 Z', '#7d5a3c');
  for (let row = 0; row < 2; row++) for (let i = 0; i < 7; i++) s += person(k, 30 + i * 56 + row * 24 + k.between(-4, 4), 214 + row * 24, 0.95, {pose: 'sit', noShadow: true});
  s += rect(180, 150, 40, 30, '#5a3b22') + line(200, 150, 200, 132, '#30343b', 2) + circle(200, 130, 3, '#30343b');
  return [s, 'Council members at the dais during a public vote'];
};
M.townHall = k => {
  let s = sky(k, 150) + ground(k, 190, '#a8a49b');
  const stone = k.pick(['#e8dcc8', '#d9d3c7', '#eae2d2']);
  s += rect(70, 70, 260, 120, stone) + poly([[60, 72], [200, 30], [340, 72]], shade(stone, -0.08)) + rect(180, 18, 40, 32, shade(stone, -0.05)) + circle(200, 34, 9, '#ffffff', {stroke: '#30343b', 'stroke-width': 1.5});
  for (let i = 0; i < 6; i++) s += rect(86 + i * 44, 84, 12, 96, shade(stone, 0.25)) + rect(86 + i * 44, 84, 12, 6, shade(stone, -0.1));
  s += rect(180, 140, 40, 50, '#5a3b22');
  for (let i = 0; i < 3; i++) s += rect(70 - i * 8, 190 + i * 7, 260 + i * 16, 7, shade('#a8a49b', 0.15 - i * 0.05));
  s += line(52, 40, 52, 190, '#6b6f78', 2) + rect(53, 40, 30, 18, k.tone[0]) + tree(k, 24, 210, 0.9, 'round') + tree(k, 376, 212, 0.95, 'round');
  for (let i = 0; i < 3; i++) s += person(k, k.between(120, 300), k.between(214, 234), 0.8, {pose: 'walk', facing: k.chance(0.5) ? 1 : -1});
  return [s, 'City hall on a ' + (k.night ? 'quiet night' : k.period + ' of meetings')];
};
M.capitolDome = k => {
  let s = sky(k, 160) + ground(k, 180, '#7fa36b');
  const stone = '#ece6da';
  s += rect(60, 110, 280, 70, stone) + rect(50, 102, 300, 10, shade(stone, -0.12)) + rect(150, 74, 100, 30, stone);
  s += shape('M150 76 A50 50 0 0 1 250 76 Z', shade(stone, -0.05)) + rect(196, 14, 8, 20, stone) + circle(200, 12, 5, '#c9a227');
  for (let i = 0; i < 9; i++) s += rect(70 + i * 30, 114, 9, 62, shade(stone, 0.3));
  for (let i = 0; i < 4; i++) s += rect(158 + i * 25, 80, 6, 22, shade(stone, 0.3));
  for (let i = 0; i < 3; i++) s += rect(40 - i * 10, 180 + i * 6, 320 + i * 20, 6, shade('#cfc8b8', -i * 0.06));
  s += shape('M200 240 L180 198 L220 198 Z', '#cfc8b8') + tree(k, 30, 220, 1.0, 'round') + tree(k, 370, 222, 1.05, 'round');
  return [s, 'The state Capitol and its dome'];
};
M.billSigning = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#e8e0d2'], [1, '#c9b99f']])) + rect(0, 0, W, 30, '#8a6f52');
  s += line(60, 30, 60, 170, '#6b6f78', 3) + shape('M62 34 Q90 44 118 34 L118 74 Q90 84 62 74 Z', k.tone[0]) + line(340, 30, 340, 170, '#6b6f78', 3) + shape('M342 34 Q370 44 398 34 L398 74 Q370 84 342 74 Z', '#2f5d8a');
  for (let i = 0; i < 4; i++) s += person(k, 100 + i * 70 + k.between(-8, 8), 160, 1.0, {pose: k.pick(['stand', 'cheer', 'stand']), shirt: k.pick(['#30343b', '#2f3e5c', '#5b4a3f', '#e8e2d6']), noShadow: true});
  s += person(k, 200, 190, 1.25, {pose: 'sit', shirt: '#2f3e5c', noShadow: true});
  s += rect(80, 168, 240, 72, '#5a3b22') + rect(150, 172, 100, 30, '#fbfaf6', {transform: 'rotate(-4 200 187)'}) + line(220, 196, 246, 176, '#1f1f1f', 2.5);
  return [s, 'A bill is signed into law at a desk of witnesses'];
};
M.podium = k => {
  let s = rect(0, 0, W, H, k.grad([[0, shade(k.tone[0], -0.3)], [1, shade(k.tone[0], -0.55)]]));
  for (let i = 0; i < 5; i++) s += circle(k.between(0, W), k.between(0, 120), k.between(20, 60), '#ffffff', {opacity: 0.05});
  s += line(70, 40, 70, 200, '#6b6f78', 3) + shape('M72 44 Q100 54 128 44 L128 84 Q100 94 72 84 Z', k.pick(['#c0392b', '#2f5d8a', '#e3a325']));
  s += person(k, 200, 196, 1.5, {pose: 'podium', shirt: k.pick(['#2f3e5c', '#30343b', '#8a2f3c', '#3c5a4a'])});
  s += poly([[160, 150], [240, 150], [232, 240], [168, 240]], '#4a3523') + rect(178, 164, 44, 18, k.tone[1]);
  for (let i = 0; i < 4; i++) s += line(178 + i * 14, 150, 186 + i * 8, 126, '#1f1f1f', 2) + circle(186 + i * 8, 124, 3.5, k.pick(['#c0392b', '#1f1f1f', '#3b6ea5', '#f2b632']));
  s += crowd(k, 0, 400, 222, 240, 1.1, ['#1f2330', '#30343b', '#3d4450']);
  return [s, 'A speaker takes questions at a podium'];
};
M.ballotBox = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#eef1f6'], [1, '#cfd6e2']])) + rect(0, 170, W, 70, '#b9b2a6');
  for (let i = 0; i < 3; i++) { const x = 20 + i * 130; s += rect(x, 60, 70, 110, '#f6f3ec') + rect(x, 50, 70, 14, k.tone[0]) + rect(x + 70, 60, 4, 110, '#d6d0c4'); }
  s += person(k, 58, 170, 0.95, {pose: 'stand', noShadow: true});
  s += shadow(260, 222, 60, 8) + rect(210, 120, 100, 100, '#3b6ea5', {rx: 4}) + rect(210, 120, 100, 18, '#2f5d8a', {rx: 4}) + rect(240, 126, 40, 5, '#1f2a3a');
  s += rect(244, 98, 32, 40, '#ffffff', {transform: 'rotate(' + num(k.between(-12, 12)) + ' 260 118)'}) + label(260, 186, 'VOTE', 18, '#ffffff');
  s += person(k, 340, 222, 1.1, {pose: 'point', facing: -1});
  return [s, 'A ballot goes into the box at a polling place'];
};
words('ballotBox');
M.courthouse = k => {
  let s = sky(k, 150) + ground(k, 196, '#b2ab9e');
  const stone = '#e9e4da';
  s += poly([[60, 76], [200, 30], [340, 76]], stone) + rect(70, 76, 260, 12, shade(stone, -0.1)) + rect(70, 88, 260, 96, stone);
  for (let i = 0; i < 8; i++) s += rect(80 + i * 33, 92, 14, 92, shade(stone, 0.35));
  for (let i = 0; i < 4; i++) s += rect(60 - i * 8, 184 + i * 4, 280 + i * 16, 4, shade(stone, -0.1 - i * 0.04));
  for (let i = 0; i < 4; i++) s += person(k, k.between(60, 340), k.between(212, 236), 0.85, {pose: k.pick(['walk', 'stand']), shirt: k.pick(['#30343b', '#2f3e5c', '#e8e2d6']), facing: k.chance(0.5) ? 1 : -1});
  return [s, 'The high court building'];
};

// The economy.
M.jobFair = k => {
  let s = rect(0, 0, W, H, '#e9edf3') + rect(0, 0, W, 30, '#cfd6e2') + rect(0, 180, W, 60, '#c2b8a8');
  const cols = [k.tone[0], '#2e7d4f', '#e3a325', '#c0392b'];
  for (let i = 0; i < 3; i++) { const x = 84 + i * 80, c = cols[(i + k.int(0, 3)) % 4]; s += rect(x, 60, 72, 60, c) + label(x + 36, 95, k.pick(['HIRING', 'JOBS', 'APPLY', 'WORK']), 12, '#ffffff') + rect(x, 130, 72, 50, '#f6f3ec') + rect(x, 126, 72, 8, shade(c, -0.2)); }
  s += rect(10, 70, 64, 110, '#dfe4ea') + rect(326, 70, 64, 110, '#dfe4ea');
  for (let i = 0; i < 7; i++) s += person(k, 20 + i * 56 + k.between(-6, 6), 228, k.between(0.9, 1.05), {pose: k.pick(['stand', 'walk', 'carry']), facing: k.chance(0.5) ? 1 : -1, hold: (x, y) => rect(x - 4, y - 2, 9, 12, '#ffffff')});
  return [s, 'Job seekers line up at a hiring fair'];
};
words('jobFair');
M.centralBank = k => {
  let s = sky(k, 140) + ground(k, 186, '#a7a297');
  const stone = '#ddd6c8';
  s += rect(40, 60, 320, 126, stone) + poly([[30, 62], [200, 16], [370, 62]], shade(stone, -0.06)) + rect(30, 60, 340, 10, shade(stone, -0.15));
  for (let i = 0; i < 7; i++) s += rect(56 + i * 46, 78, 16, 108, shade(stone, 0.3));
  s += circle(200, 44, 12, '#ffffff', {stroke: '#4a4f58', 'stroke-width': 2}) + line(200, 44, 200, 36, '#4a4f58', 1.5) + line(200, 44, 206, 46, '#4a4f58', 1.5);
  for (let i = 0; i < 3; i++) s += rect(40 - i * 8, 186 + i * 6, 320 + i * 16, 6, shade('#bdb6a8', -i * 0.05));
  for (let i = 0; i < 3; i++) s += person(k, k.between(40, 360), k.between(214, 236), 0.85, {pose: 'walk', shirt: k.pick(['#30343b', '#2f3e5c', '#4a4f58']), facing: k.chance(0.5) ? 1 : -1});
  return [s, 'The Reserve Council building as a rate decision lands'];
};
M.groceryAisle = k => {
  let s = rect(0, 0, W, H, '#f3efe7') + rect(0, 0, W, 24, '#e2dbcf') + rect(0, 200, W, 40, '#d9d1c3');
  const goods = ['#c0392b', '#e3a325', '#2e7d4f', '#3b6ea5', '#f4f1e6', '#8a5a2b', '#d35f8d'];
  for (let row = 0; row < 4; row++) {
    s += rect(20, 40 + row * 40, 360, 4, '#9aa0a8');
    for (let x = 24; x < 376; x += k.between(10, 18)) { const h = k.between(14, 30); s += rect(x, 40 + row * 40 - h, k.between(7, 14), h, k.pick(goods), {rx: 1.5}); }
    s += rect(k.between(40, 340), 44 + row * 40, 22, 10, '#ffd866');
  }
  const cx = k.between(100, 300);
  s += shadow(cx, 232, 40, 5) + poly([[cx - 36, 170], [cx + 30, 170], [cx + 24, 206], [cx - 30, 206]], 'none', {stroke: '#6b6f78', 'stroke-width': 3}) + circle(cx - 24, 226, 6, '#30343b') + circle(cx + 18, 226, 6, '#30343b') + line(cx + 30, 170, cx + 44, 156, '#6b6f78', 3);
  s += person(k, cx + 62, 232, 1.1, {pose: 'carry', facing: -1});
  return [s, 'A shopper checks prices in a grocery aisle'];
};
M.containerPort = k => {
  let s = sky(k, 140) + water(k, 170, k.night ? '#183250' : '#2f6f9c');
  const cols = ['#c0392b', '#2f5d8a', '#e3a325', '#2e7d4f', '#7a5c3e', '#f2f2f2'];
  s += shape('M30 170 L330 170 L310 200 L50 200 Z', '#30343b');
  for (let i = 0; i < 9; i++) for (let j = 0; j < k.int(2, 4); j++) s += rect(50 + i * 28, 158 - j * 14, 26, 12, k.pick(cols));
  for (const x of [80, 260]) s += line(x, 60, x, 170, '#e3a325', 6) + line(x - 20, 60, x + 90, 60, '#e3a325', 5) + line(x + 70, 60, x + 70, 120, '#30343b', 1.5) + rect(x + 62, 120, 16, 10, k.pick(cols));
  return [s, 'Container cranes load a cargo ship at the port'];
};
M.factory = k => {
  let s = sky(k, 150) + ground(k, 190, '#8f8a82');
  s += rect(40, 110, 220, 80, '#a6533a');
  for (let i = 0; i < 5; i++) s += poly([[40 + i * 44, 110], [84 + i * 44, 110], [84 + i * 44, 86]], '#8d4430');
  s += windowsOf(k, 40, 120, 220, 60, k.night, 6, 2) + rect(270, 60, 18, 130, '#7a3d2d') + rect(300, 80, 14, 110, '#7a3d2d');
  for (let i = 0; i < 4; i++) s += circle(279 + i * 6, 50 - i * 12, 8 + i * 3, '#d7d7d7', {opacity: 0.65 - i * 0.12});
  for (let i = 0; i < 4; i++) s += person(k, k.between(30, 380), k.between(206, 234), 0.85, {pose: 'walk', shirt: k.pick(['#e3a325', '#3b6ea5', '#2e7d4f']), helmet: '#f2d16b', facing: k.chance(0.5) ? 1 : -1});
  return [s, 'Workers arrive for a shift at a plant'];
};
M.chartBoard = k => {
  let s = rect(0, 0, W, H, '#121a2b') + rect(20, 20, 360, 180, '#1a2540', {rx: 6});
  for (let i = 1; i < 6; i++) s += line(30, 20 + i * 30, 370, 20 + i * 30, '#2d3b5c', 1);
  const up = !/cut|falls short|shrank|contract|drop|down/i.test(k.e.headline);
  let v = k.between(0.35, 0.55), p = '';
  for (let i = 0; i < 12; i++) {
    v = Math.min(0.92, Math.max(0.1, v + (k.r() - (up ? 0.38 : 0.62)) * 0.18));
    const x = 40 + i * 28, y = 190 - v * 160;
    s += rect(x - 8, y, 16, 190 - y, up ? '#2e7d4f' : '#a33', {opacity: 0.55});
    p += (i ? ' L' : 'M') + num(x) + ' ' + num(y - 6);
  }
  s += shape(p, 'none', {stroke: up ? '#7ee2a8' : '#ff8a80', 'stroke-width': 3}) + person(k, 380, 236, 1.0, {pose: 'point', facing: -1, shirt: '#e8e2d6'});
  return [s, up ? 'A board of economic data trending up' : 'A board of economic data trending down'];
};
M.coins = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#f3efe6'], [1, '#d8cfbf']])) + rect(0, 170, W, 70, '#b89b74');
  for (let st = 0; st < 5; st++) { const x = 70 + st * 62, n = k.int(4, 12); for (let i = 0; i < n; i++) s += ellipse(x, 178 - i * 7, 24, 7, i === n - 1 ? '#f2c94c' : '#d4a62a', {stroke: '#a67c1a', 'stroke-width': 1}); }
  s += shape('M300 60 Q340 40 372 70 Q380 100 350 116 L300 116 Q270 100 280 76 Z', '#f4b6c2') + circle(352, 74, 3, '#30343b') + rect(318, 50, 22, 4, '#30343b');
  s += label(170, 60, k.e.headline.match(/\d+(\.\d+)?%/)?.[0] || '%', 34, '#2f3e5c');
  return [s, 'Stacks of coins beside a savings jar'];
};
words('coins');

// Weather.
M.rainStreet = k => {
  let s = rect(0, 0, W, H, k.grad([[0, k.night ? '#1a2133' : '#6d7a8c'], [1, k.night ? '#2d3548' : '#a9b4c2']])) + skyline(k, 160, k.night ? '#262d40' : '#8792a2', {maxH: 120});
  s += ground(k, 160, '#4a5160');
  for (let i = 0; i < 8; i++) s += ellipse(k.between(0, W), k.between(176, 236), k.between(16, 40), 3, '#9fb3c8', {opacity: 0.5});
  for (let i = 0; i < 4; i++) { const x = k.between(30, 370), y = k.between(208, 232), c = k.pick(['#c0392b', '#2f5d8a', '#e3a325', '#2e7d4f', '#30343b']); s += person(k, x, y, 0.95, {pose: 'walk', facing: k.chance(0.5) ? 1 : -1}) + shape(d('M', x - 22, y - 92, 'Q', x, y - 118, x + 22, y - 92, 'Z'), c) + line(x, y - 92, x, y - 70, '#30343b', 1.5); }
  for (let i = 0; i < 70; i++) { const x = k.between(0, W), y = k.between(0, H); s += line(x, y, x - 4, y + 12, '#dbe7f5', 1, {opacity: 0.6}); }
  return [s, 'Umbrellas up on a rainy street'];
};
M.stormClouds = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#2b3345'], [1, '#6b7588']])) + hills(k, 190, '#3f5a3c', 10) + ground(k, 205, '#4c6b45');
  for (let i = 0; i < 6; i++) s += cloud(k, k.between(0, W), k.between(30, 90), k.between(1.4, 2.4), k.pick(['#3a4357', '#4a5368', '#2f374a']));
  const x = k.between(100, 300);
  s += poly([[x, 100], [x - 14, 140], [x + 2, 140], [x - 12, 190], [x + 18, 130], [x + 2, 130], [x + 14, 100]], '#fff4b0');
  for (let i = 0; i < 40; i++) { const rx = k.between(0, W), ry = k.between(100, 210); s += line(rx, ry, rx - 3, ry + 10, '#c9d6e8', 1, {opacity: 0.5}); }
  s += tree(k, k.between(20, 80), 210, 0.8, 'round') + tree(k, k.between(320, 380), 214, 0.9, 'pine');
  return [s, 'Lightning flashes as a storm rolls over the valley'];
};
M.frostField = k => {
  let s = sky(k, 140, {clouds: false}) + hills(k, 130, '#9fb0c0', 10) + ground(k, 150, '#cfdbe3');
  for (let i = 0; i < 60; i++) s += line(k.between(0, W), k.between(150, H), k.between(0, W), k.between(150, H), '#ffffff', 0.8, {opacity: 0.4});
  for (let i = 0; i < 5; i++) { const x = 30 + i * 80 + k.between(-15, 15); s += line(x, 200, x, 150, '#6d6a64', 3) + line(x, 160, x + 80, 160, '#8d8a84', 1.5) + line(x, 176, x + 80, 176, '#8d8a84', 1.5); }
  s += tree(k, k.between(40, 360), 160, 1.1, 'round') + circle(k.between(60, 340), 40, 18, '#fff2d6', {opacity: 0.9});
  return [s, 'Frost coats a field at sunrise'];
};
M.heatCity = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#f6b24a'], [1, '#fbe3a6']])) + circle(k.between(60, 340), 46, 30, '#fff5c2') + circle(k.between(60, 340), 46, 50, '#fff5c2', {opacity: 0.3});
  s += skyline(k, 170, '#c98f5a', {lit: false, maxH: 110}) + ground(k, 170, '#b8a185');
  for (let i = 0; i < 6; i++) s += shape(d('M', k.between(0, 340), 150 + i * 6, 'q 15 -5 30 0 t 30 0 t 30 0'), 'none', {stroke: '#ffffff', 'stroke-width': 1.2, opacity: 0.35});
  const tx = k.between(300, 370);
  s += rect(tx - 7, 60, 14, 100, '#ffffff', {rx: 7}) + circle(tx, 166, 12, '#d62828') + rect(tx - 3, 74, 6, 84, '#d62828');
  for (let i = 0; i < 3; i++) s += person(k, k.between(30, 270), k.between(206, 234), 0.95, {pose: 'walk', shirt: k.pick(['#ffffff', '#f2d16b', '#9fd3c7']), facing: k.chance(0.5) ? 1 : -1, hold: (x, y) => k.chance(0.5) ? rect(x - 3, y - 6, 6, 10, '#3b82f6') : ''});
  return [s, 'Heat shimmers over the city on a hot afternoon'];
};
M.windTrees = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#8a99ab'], [1, '#d3dbe4']])) + hills(k, 170, '#6f8f5c', 8) + ground(k, 190, '#7f9a63');
  for (let i = 0; i < 4; i++) { const x = 40 + i * 100 + k.between(-15, 15); s += line(x, 200, x + 10, 120, '#5a3b22', 5) + ellipse(x + 34, 108, 40, 22, '#3f7d3a', {transform: 'rotate(18 ' + num(x + 34) + ' 108)'}); }
  for (let i = 0; i < 14; i++) { const x = k.between(0, W), y = k.between(20, 180); s += ellipse(x, y, 4, 2, k.pick(['#e3a325', '#6a9a3a', '#c0392b']), {transform: 'rotate(' + num(k.between(0, 90)) + ' ' + num(x) + ' ' + num(y) + ')'}); }
  for (let i = 0; i < 6; i++) { const x = k.between(0, 300), y = k.between(30, 170); s += shape(d('M', x, y, 'q 30 -8 60 0 t 40 4'), 'none', {stroke: '#ffffff', 'stroke-width': 1.5, opacity: 0.55}); }
  s += person(k, k.between(150, 260), 222, 1.0, {pose: 'walk', facing: -1});
  return [s, 'Trees bend in gusty winds'];
};
M.fogRoad = k => {
  let s = rect(0, 0, W, H, '#c9cfd6') + hills(k, 130, '#a7b0ba', 12) + ground(k, 150, '#8d9299');
  s += poly([[170, 150], [230, 150], [330, 240], [70, 240]], '#5d636b');
  for (let i = 0; i < 5; i++) { const t = i / 5; s += rect(198 - t * 2, 152 + t * t * 90, 4 + t * 6, 6 + t * 10, '#f2f2f2', {opacity: 0.8}); }
  const cx = k.between(160, 220);
  s += rect(cx - 30, 176, 60, 26, '#3b4250', {rx: 5}) + circle(cx - 20, 190, 5, '#fff7cc') + circle(cx + 20, 190, 5, '#fff7cc') + poly([[cx - 22, 190], [cx - 70, 240], [cx - 2, 240]], '#fff7cc', {opacity: 0.25}) + poly([[cx + 22, 190], [cx + 70, 240], [cx + 2, 240]], '#fff7cc', {opacity: 0.25});
  s += rect(0, 0, W, H, k.grad([[0, '#e5e9ee', 0.75], [0.6, '#e5e9ee', 0.35], [1, '#e5e9ee', 0.1]]));
  return [s, 'Headlights cut through dense morning fog'];
};
M.snowStreet = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#9fb0c4'], [1, '#e3eaf2']])) + skyline(k, 170, '#7d8798', {maxH: 100}) + ground(k, 170, '#f2f5f9');
  for (let i = 0; i < 3; i++) s += tree(k, k.between(20, 380), 200, 0.9, 'pine');
  for (let i = 0; i < 80; i++) s += circle(k.between(0, W), k.between(0, H), k.between(0.8, 2.2), '#ffffff', {opacity: 0.85});
  s += person(k, k.between(100, 300), 226, 1.0, {pose: 'walk', shirt: k.pick(['#c0392b', '#2f5d8a', '#2e7d4f']), facing: k.chance(0.5) ? 1 : -1});
  return [s, 'Snow falls on a quiet street'];
};
M.rainbowValley = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#8fb6e0'], [1, '#e2eef9']]));
  const cols = ['#e74c3c', '#f39c12', '#f1c40f', '#2ecc71', '#3498db', '#8e44ad'], cx = k.between(160, 240);
  cols.forEach((c, i) => { s += shape(d('M', cx - 160 + i * 6, 200, 'A', 160 - i * 6, 150 - i * 6, 0, 0, 1, cx + 160 - i * 6, 200), 'none', {stroke: c, 'stroke-width': 6, opacity: 0.55}); });
  s += cloud(k, k.between(40, 120), 50, 1.4, '#ffffff') + hills(k, 170, '#6f9a5c', 14) + hills(k, 196, '#5c8a4a', 10) + tree(k, k.between(40, 360), 214, 1, 'round');
  return [s, 'A rainbow over the valley after the showers'];
};

// Streets, works and services.
M.paving = k => {
  let s = sky(k, 120) + skyline(k, 140, k.night ? '#2c3346' : '#cbbfae', {maxH: 70}) + ground(k, 140, '#4a4d52') + rect(0, 140, 180, 100, '#2b2d31');
  for (let i = 0; i < 4; i++) s += poly([[180 + i * 50, 236], [196 + i * 50, 236], [210 + i * 50, 140], [204 + i * 50, 140]], '#ff8c1a');
  const rx = k.between(60, 150);
  s += shadow(rx + 50, 222, 70, 6) + rect(rx, 160, 90, 44, '#f2b632', {rx: 4}) + rect(rx + 50, 140, 36, 26, '#3b4250') + ellipse(rx + 10, 210, 30, 20, '#6d7278') + circle(rx + 80, 212, 14, '#30343b');
  for (let i = 0; i < 3; i++) s += person(k, k.between(220, 380), k.between(206, 232), 0.95, {pose: k.pick(['stand', 'point', 'carry']), shirt: '#ff8c1a', helmet: '#f2d16b'});
  return [s, 'A paving crew lays fresh asphalt'];
};
M.waterWorks = k => {
  let s = sky(k, 150) + ground(k, 160, '#7b6a55') + rect(0, 160, W, 14, '#5d4c39');
  const tx = k.between(200, 270);
  s += line(tx - 30, 160, tx - 20, 60, '#8d929a', 4) + line(tx + 30, 160, tx + 20, 60, '#8d929a', 4) + ellipse(tx, 50, 44, 28, '#c8d2dc') + rect(tx - 44, 40, 88, 14, '#b4c0cc') + label(tx, 56, 'WATER', 10, '#3b6ea5');
  s += rect(30, 180, 200, 40, '#3a2f25', {rx: 4}) + rect(40, 192, 180, 14, '#6d7278', {rx: 7});
  for (let i = 0; i < 6; i++) s += circle(k.between(60, 200), k.between(170, 196), k.between(3, 6), '#9fc5e8', {opacity: 0.8});
  for (let i = 0; i < 2; i++) s += person(k, 60 + i * 120, 216, 0.95, {pose: k.pick(['carry', 'point']), shirt: '#1f8a8a', helmet: '#f2d16b'});
  return [s, 'Crews work on a water main below the tower'];
};
words('waterWorks');
M.fireStation = k => {
  let s = sky(k, 110) + rect(40, 60, 320, 140, '#b4533a') + rect(40, 52, 320, 12, '#8d3f2b') + label(200, 82, k.e.headline.match(/\b(Millbrook|Eastbank|Harbor City|Riverside|Alder Creek|Pine Hollow)\b/)?.[1]?.toUpperCase() || 'FIRE STATION', 15, '#f4ede2');
  s += rect(70, 96, 120, 104, '#30343b') + rect(210, 96, 120, 104, '#3a3f48') + ground(k, 200, '#9a9488');
  s += rect(76, 132, 112, 54, '#d62828', {rx: 4}) + rect(76, 120, 50, 20, '#d62828') + rect(132, 140, 50, 6, '#f2f2f2') + circle(98, 190, 9, '#1f1f1f') + circle(166, 190, 9, '#1f1f1f');
  s += person(k, k.between(240, 330), 222, 1.1, {pose: 'stand', shirt: '#2f3e5c', cap: '#2f3e5c'});
  return [s, 'Fire engines in the bays of the station'];
};
words('fireStation');
M.crane = k => {
  let s = sky(k, 170) + skyline(k, 190, k.night ? '#262d40' : '#b9b2a6', {maxH: 80}) + ground(k, 190, '#a08c70');
  const bx = k.between(60, 200);
  s += rect(bx, 80, 130, 110, '#cfd3d8');
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) s += rect(bx + 8 + i * 20, 90 + j * 24, 12, 14, j === 0 && i > 3 ? '#cfd3d8' : '#7d8a99');
  for (let i = 0; i < 8; i++) s += line(bx + i * 18, 80, bx + i * 18, 60, '#8d929a', 2);
  const cx = bx + 170;
  s += line(cx, 200, cx, 30, '#e3a325', 6) + line(cx - 120, 34, cx + 50, 34, '#e3a325', 5) + line(cx - 90, 34, cx - 90, 80, '#30343b', 1.5) + rect(cx - 100, 80, 20, 12, '#5d636b');
  s += person(k, k.between(30, 370), 226, 0.9, {pose: 'point', shirt: '#ff8c1a', helmet: '#f2d16b'});
  return [s, 'A crane rises over a new apartment building'];
};
M.bikeLane = k => {
  let s = sky(k, 110) + skyline(k, 140, k.night ? '#2c3346' : '#c4b9a8', {maxH: 80}) + ground(k, 140, '#5f6368') + rect(0, 170, W, 34, '#2e7d4f') + rect(0, 168, W, 3, '#ffffff') + rect(0, 204, W, 3, '#ffffff');
  for (let x = 20; x < W; x += 110) s += circle(x + 20, 188, 6, 'none', {stroke: '#ffffff', 'stroke-width': 1.5}) + circle(x + 40, 188, 6, 'none', {stroke: '#ffffff', 'stroke-width': 1.5});
  for (let i = 0; i < 2; i++) {
    const x = k.between(60, 330), y = 196;
    s += circle(x - 16, y, 11, 'none', {stroke: '#1f1f1f', 'stroke-width': 2.5}) + circle(x + 16, y, 11, 'none', {stroke: '#1f1f1f', 'stroke-width': 2.5}) + line(x - 16, y, x + 2, y - 16, '#c0392b', 2.5) + line(x + 2, y - 16, x + 16, y, '#c0392b', 2.5);
    s += person(k, x, y - 8, 0.78, {pose: 'sit', helmet: k.pick(['#f2b632', '#3b6ea5', '#ffffff']), noShadow: true});
  }
  s += rect(0, 210, W, 30, '#8f8a82');
  return [s, 'Cyclists ride a new protected bike lane'];
};

// Business openings and closings on main streets.
const SHOPS = {
  bakery: {test: /bakery/i, name: 'bakery', sign: 'BAKERY', awning: '#c0392b', goods: (k, x, y) => [0, 1, 2, 3].map(i => ellipse(x + 14 + i * 22, y, 10, 6, '#d8a05a') + line(x + 8 + i * 22, y - 2, x + 20 + i * 22, y - 4, '#b07a3a', 1.5)).join('')},
  nursery: {test: /nursery/i, name: 'plant nursery', sign: 'PLANTS', awning: '#2e7d4f', goods: (k, x, y) => [0, 1, 2, 3].map(i => rect(x + 6 + i * 22, y, 14, 12, '#b4533a') + circle(x + 13 + i * 22, y - 8, 10, k.pick(['#3f7d3a', '#6a9a3a', '#2f6b3a']))).join('')},
  climbing: {test: /climbing/i, name: 'climbing gym', sign: 'CLIMB', awning: '#6c4a9e', goods: (k, x, y) => [0, 1, 2, 3, 4, 5, 6].map(i => circle(x + 10 + (i % 4) * 22, y - 30 + Math.floor(i / 4) * 20, 4, k.pick(['#e94f37', '#f2b632', '#3b82f6', '#2ecc71']))).join('')},
  ramen: {test: /ramen/i, name: 'ramen restaurant', sign: 'RAMEN', awning: '#1f1f1f', goods: (k, x, y) => ellipse(x + 46, y, 30, 10, '#f4f1ea') + shape(d('M', x + 26, y - 6, 'q 6 -14 0 -24 M', x + 46, y - 8, 'q 6 -14 0 -24 M', x + 66, y - 6, 'q 6 -14 0 -24'), 'none', {stroke: '#ffffff', 'stroke-width': 2, opacity: 0.7})},
  coffee: {test: /coffee|caf/i, name: 'coffee roaster', sign: 'COFFEE', awning: '#6b4a2f', goods: (k, x, y) => [0, 1, 2].map(i => rect(x + 12 + i * 28, y - 10, 16, 18, '#f4f1ea', {rx: 2}) + rect(x + 14 + i * 28, y - 6, 12, 4, '#6b4a2f')).join('')},
  taqueria: {test: /taquer/i, name: 'taqueria', sign: 'TACOS', awning: '#e3a325', goods: (k, x, y) => [0, 1, 2].map(i => shape(d('M', x + 8 + i * 30, y, 'A 13 13 0 0 1', x + 34 + i * 30, y, 'Z'), '#f2c86b') + circle(x + 21 + i * 30, y - 6, 3, '#2e7d4f')).join('')},
  brewery: {test: /brewery/i, name: 'brewery', sign: 'BREWERY', awning: '#8a5a2b', goods: (k, x, y) => [0, 1, 2].map(i => ellipse(x + 18 + i * 30, y - 8, 12, 16, '#a6713d') + line(x + 6 + i * 30, y - 14, x + 30 + i * 30, y - 14, '#5a3b22', 2)).join('')},
  books: {test: /book/i, name: 'bookstore', sign: 'BOOKS', awning: '#2f5d8a', goods: (k, x, y) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => rect(x + 4 + i * 11, y - 22, 9, 24, k.pick(['#c0392b', '#e3a325', '#2e7d4f', '#6c4a9e', '#f4f1e6']))).join('')},
  hardware: {test: /hardware/i, name: 'hardware store', sign: 'HARDWARE', awning: '#c0392b', goods: (k, x, y) => line(x + 10, y, x + 40, y - 24, '#8a5a2b', 4) + rect(x + 34, y - 30, 16, 8, '#6d7278') + line(x + 60, y, x + 90, y - 20, '#9aa0a8', 3) + circle(x + 92, y - 22, 6, 'none', {stroke: '#9aa0a8', 'stroke-width': 3})},
  pharmacy: {test: /pharmacy/i, name: 'pharmacy', sign: 'PHARMACY', awning: '#2e7d4f', goods: (k, x, y) => rect(x + 36, y - 32, 12, 32, '#2ecc71') + rect(x + 26, y - 22, 32, 12, '#2ecc71') + [0, 1, 2].map(i => rect(x + 66 + i * 10, y - 12, 8, 12, '#f4f1ea', {rx: 2})).join('')},
  records: {test: /record store|used-record/i, name: 'record store', sign: 'RECORDS', awning: '#30343b', goods: (k, x, y) => [0, 1, 2].map(i => circle(x + 18 + i * 30, y - 10, 13, '#1f1f1f') + circle(x + 18 + i * 30, y - 10, 4, k.pick(['#e94f37', '#f2b632', '#3b82f6']))).join('')},
  bikes: {test: /bike shop/i, name: 'bike shop', sign: 'BIKES', awning: '#1f8a8a', goods: (k, x, y) => circle(x + 20, y - 6, 12, 'none', {stroke: '#1f1f1f', 'stroke-width': 2.5}) + circle(x + 60, y - 6, 12, 'none', {stroke: '#1f1f1f', 'stroke-width': 2.5}) + line(x + 20, y - 6, x + 38, y - 24, '#c0392b', 3) + line(x + 38, y - 24, x + 60, y - 6, '#c0392b', 3)},
  shop: {test: /./, name: 'shop', sign: 'OPEN', awning: '#2f5d8a', goods: (k, x, y) => [0, 1, 2].map(i => rect(x + 10 + i * 26, y - 14, 18, 22, k.cloth())).join('')}
};
M.shopFront = k => {
  const h = k.e.headline, spec = Object.values(SHOPS).find(x => x.test.test(h));
  const closing = /clos/i.test(h), wall = k.pick(['#e8dcc8', '#d9c7b0', '#c9d6df', '#e6d3c3', '#d7dccf']), awning = closing ? '#7d7f84' : spec.awning;
  let s = sky(k, 40, {clouds: false}) + rect(0, 30, W, 170, wall) + rect(0, 30, W, 10, shade(wall, -0.15)) + ground(k, 200, '#a8a49b');
  const x = k.between(40, 120);
  s += rect(x, 70, 240, 26, awning) + label(x + 120, 89, spec.sign, 16, '#ffffff');
  for (let i = 0; i < 6; i++) s += poly([[x + i * 40, 96], [x + 40 + i * 40, 96], [x + 34 + i * 40, 116], [x + 6 + i * 40, 116]], i % 2 ? shade(awning, 0.25) : awning);
  s += rect(x + 10, 118, 120, 70, closing ? '#4b4f57' : (k.night ? '#ffe7a8' : '#cfe3f1')) + rect(x + 150, 118, 50, 82, '#5a3b22');
  s += closing ? rect(x + 30, 140, 80, 26, '#ffffff') + label(x + 70, 158, 'CLOSED', 13, '#c0392b') : spec.goods(k, x + 20, 176);
  s += tree(k, k.chance(0.5) ? 20 : 380, 214, 0.8, 'round') + person(k, k.between(30, 380), 230, 0.95, {pose: closing ? 'stand' : 'walk', facing: k.chance(0.5) ? 1 : -1});
  if (!closing && k.chance(0.5)) s += line(x + 4, 120, x + 236, 120, k.pick(['#e94f37', '#3b82f6', '#f2b632']), 3) + label(x + 120, 62, 'NOW OPEN', 10, '#30343b');
  return [s, closing ? 'The ' + spec.name + ' storefront with a closing sign' : 'A new ' + spec.name + ' opens on the street'];
};
words('shopFront');
M.counterInside = k => {
  const spec = Object.values(SHOPS).find(x => x.test.test(k.e.headline)), dark = /ramen|brewery|record/i.test(spec.name);
  let s = rect(0, 0, W, H, dark ? '#3a2a22' : k.pick(['#e8dccb', '#e3e9ee', '#efe3d6'])) + rect(0, 0, W, 70, dark ? '#2a1d17' : '#d4c3ab');
  for (let i = 0; i < 5; i++) s += circle(50 + i * 75, 40, 9, '#ffd98a', {opacity: 0.9}) + line(50 + i * 75, 0, 50 + i * 75, 31, '#30343b', 1);
  const mx = k.between(115, 145);
  s += rect(mx, 72, 140, 56, '#1f2a24', {rx: 4}) + label(mx + 70, 92, spec.sign, 12, '#ffd866');
  for (let i = 0; i < 3; i++) s += line(mx + 14, 104 + i * 8, mx + 126 - k.between(0, 40), 104 + i * 8, '#f4f1e6', 1.5, {opacity: 0.7});
  s += rect(0, 150, W, 90, '#6b4a2f') + rect(0, 142, W, 12, '#8a6440');
  for (let i = 0; i < 2; i++) s += person(k, 90 + i * 200 + k.between(-20, 20), 150, 1.0, {pose: k.pick(['stand', 'carry', 'point']), noShadow: true, shirt: k.pick(['#f4f1ea', '#30343b', '#c0392b', '#2e7d4f'])});
  s += spec.goods(k, k.between(20, 120), 140) + spec.goods(k, k.between(220, 300), 140);
  return [s, 'Inside the ' + spec.name + ', at the counter'];
};

words('counterInside');
// The land: fires, snowpack, creeks.
M.wildfire = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#6e4b3a'], [1, '#e0915a']])) + hills(k, 120, '#4b3a30', 22) + hills(k, 160, '#3d3025', 14);
  for (let i = 0; i < 10; i++) s += circle(k.between(60, 340), k.between(20, 110), k.between(20, 50), '#8a7c74', {opacity: 0.35});
  for (let i = 0; i < 9; i++) { const x = k.between(60, 340), y = k.between(118, 150); s += poly([[x - 8, y], [x, y - k.between(16, 30)], [x + 8, y]], k.pick(['#ff7b25', '#ffb347', '#e4572e'])); }
  s += ground(k, 200, '#5a4a3a');
  for (let i = 0; i < 3; i++) s += person(k, k.between(40, 360), k.between(214, 234), 0.95, {pose: k.pick(['point', 'carry', 'stand']), shirt: '#e3a325', pants: '#6b5b3a', helmet: '#f2d16b'});
  return [s, 'Firefighters watch a wildfire burn along the ridge'];
};
M.burnScar = k => {
  let s = sky(k, 120) + hills(k, 110, '#5d5248', 24) + hills(k, 150, '#4a4038', 14);
  for (let i = 0; i < 14; i++) { const x = k.between(10, 390), y = k.between(130, 200); s += line(x, y, x + k.between(-3, 3), y - k.between(18, 36), '#2a2420', 2.5); }
  for (let i = 0; i < 30; i++) s += circle(k.between(0, W), k.between(170, 236), k.between(2, 5), '#6a9a3a', {opacity: 0.8});
  s += ground(k, 210, '#6b5b47') + person(k, k.between(80, 320), 230, 0.95, {pose: 'point', shirt: '#e3a325', helmet: '#f2d16b'});
  return [s, 'New green shoots on a burned hillside after the fire'];
};
M.snowSurvey = k => {
  let s = sky(k, 130) + poly([[0, 150], [90, 40], [170, 120], [250, 30], [400, 150]], '#8a9bb0') + poly([[60, 76], [90, 40], [116, 74], [104, 80], [92, 70], [76, 82]], '#ffffff') + poly([[214, 70], [250, 30], [288, 68], [270, 74], [252, 62], [232, 76]], '#ffffff');
  s += ground(k, 150, '#f4f7fb');
  for (let i = 0; i < 5; i++) s += tree(k, k.between(10, 390), k.between(160, 180), 0.8, 'pine');
  const px = k.between(140, 260);
  s += line(px, 230, px, 150, '#c0392b', 3);
  for (let i = 0; i < 6; i++) s += line(px - 4, 222 - i * 12, px + 4, 222 - i * 12, '#1f1f1f', 1.5);
  s += person(k, px + 34, 230, 1.05, {pose: 'point', facing: -1, shirt: '#e94f37'}) + person(k, px - 36, 232, 1.0, {pose: 'stand', shirt: '#2f5d8a'});
  return [s, 'Surveyors measure the mountain snowpack'];
};
M.floodCreek = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#7d8898'], [1, '#c2cad4']])) + hills(k, 120, '#6c8a5c', 12);
  s += shape(d('M0 150 Q100', k.between(130, 160), '200 150 T400 150 L400 240 L0 240 Z'), '#7a6a4f');
  for (let i = 0; i < 12; i++) { const y = k.between(158, 236), x = k.between(0, 340); s += shape(d('M', x, y, 'q 15 -5 30 0 t 30 0'), 'none', {stroke: '#d8cbb0', 'stroke-width': 1.5, opacity: 0.6}); }
  for (let i = 0; i < 3; i++) { const x = k.between(30, 370); s += line(x, 176, x, 150, '#5a3b22', 3) + circle(x, 136, 16, '#3f7d3a'); }
  s += rect(k.between(40, 280), 168, 70, 4, '#8a6f52') + line(300, 150, 300, 120, '#6b6f78', 2) + rect(286, 112, 28, 16, '#f2d16b') + label(300, 124, 'HIGH', 8, '#1f1f1f');
  return [s, 'A creek runs over its banks after heavy rain'];
};
words('floodCreek');
M.forestRiver = k => {
  let s = sky(k, 130) + hills(k, 110, '#7c9db5', 18);
  for (let i = 0; i < 14; i++) s += tree(k, k.between(0, W), k.between(140, 200), k.between(0.7, 1.2), 'pine');
  s += shape(d('M', 160, 240, 'Q', 230, 190, 190, 160, 'Q', 170, 140, 200, 130, 'L', 214, 130, 'Q', 190, 150, 220, 170, 'Q', 260, 200, 250, 240, 'Z'), '#5b93c4');
  return [s, 'A river winds through the forest'];
};

// Getting around.
M.trainStation = k => {
  let s = sky(k, 120) + skyline(k, 130, k.night ? '#2c3346' : '#c9bfb2', {maxH: 70}) + rect(0, 130, W, 110, '#8f8a82') + rect(0, 120, W, 12, '#30343b');
  for (let i = 0; i < 4; i++) s += line(40 + i * 110, 120, 40 + i * 110, 60, '#5d636b', 4);
  s += rect(20, 56, 360, 8, '#5d636b');
  const tx = k.between(-60, 60), c = k.tone[0];
  s += shadow(tx + 190, 206, 200, 6) + rect(tx, 140, 380, 62, '#eef1f4', {rx: 12}) + rect(tx, 176, 380, 10, c);
  for (let i = 0; i < 9; i++) s += rect(tx + 18 + i * 40, 150, 26, 20, k.night ? '#ffe39a' : '#3b4a5c', {rx: 3});
  s += rect(0, 206, W, 34, '#bdb6a8') + rect(0, 206, W, 4, '#f2d16b');
  for (let i = 0; i < 6; i++) s += person(k, k.between(10, 390), k.between(226, 238), 0.75, {pose: k.pick(['walk', 'stand']), facing: k.chance(0.5) ? 1 : -1});
  return [s, 'A Valley Line train pulls into the station'];
};
M.trackRepair = k => {
  let s = sky(k, 120) + hills(k, 112, k.night ? '#24304a' : '#8fae7a', 10) + ground(k, 130, '#8a7d6a');
  s += poly([[150, 130], [250, 130], [380, 240], [20, 240]], '#6d6150');
  for (let i = 0; i < 9; i++) { const y = 136 + i * i * 1.4; s += rect(150 - (y - 130) * 1.2, y, 100 + (y - 130) * 2.4, 4, '#5a3b22'); }
  s += line(180, 130, 70, 240, '#9aa0a8', 3) + line(220, 130, 330, 240, '#9aa0a8', 3);
  for (let i = 0; i < 4; i++) s += person(k, k.between(40, 360), k.between(196, 236), 1.0, {pose: k.pick(['carry', 'point', 'stand']), shirt: '#ff8c1a', helmet: '#f2d16b'});
  return [s, 'Crews repair the rail line'];
};
M.controlTower = k => {
  let s = sky(k, 160) + ground(k, 160, '#6d7278') + rect(0, 196, W, 16, '#3d4148');
  for (let i = 0; i < 8; i++) s += rect(i * 56, 202, 30, 4, '#f2f2f2');
  const tx = k.between(40, 120);
  s += rect(tx, 70, 30, 100, '#d4d7dc') + poly([[tx - 18, 50], [tx + 48, 50], [tx + 40, 74], [tx - 10, 74]], '#2f3b4c') + rect(tx - 12, 54, 54, 14, k.night ? '#9be7ff' : '#7fb3d5');
  for (let i = 0; i < 2; i++) {
    const px = 200 + i * 100 + k.between(-10, 10), py = 176 + i * 4;
    s += shadow(px, py + 16, 50, 4) + ellipse(px, py, 56, 9, '#f4f6f8') + poly([[px - 6, py], [px - 40, py + 16], [px - 30, py + 16], [px + 14, py]], '#dfe4ea') + poly([[px + 44, py - 2], [px + 56, py - 26], [px + 62, py - 26], [px + 56, py]], k.tone[0]);
  }
  return [s, 'Planes wait on the apron below the control tower'];
};
M.platformCrowd = k => {
  let s = rect(0, 0, W, H, '#d8d4cc') + rect(0, 0, W, 40, '#30343b');
  for (let i = 0; i < 6; i++) s += rect(i * 70 + 10, 50, 50, 30, '#1f2a3a') + label(i * 70 + 35, 70, k.pick(['VALLEY', 'EAST', 'MILL', 'HARBOR']), 8, '#ffd866');
  s += rect(0, 150, W, 90, '#a9a398') + rect(0, 150, W, 6, '#f2d16b');
  for (let i = 0; i < 16; i++) s += person(k, k.between(5, 395), k.between(196, 238), k.between(0.8, 1.05), {pose: k.pick(['stand', 'walk', 'carry']), facing: k.chance(0.5) ? 1 : -1});
  return [s, 'A crowded platform at rush hour'];
};
words('platformCrowd');
M.highway = k => {
  const snow = /snow|winter|storm/i.test(k.e.headline);
  let s = sky(k, 120) + hills(k, 114, snow ? '#dfe7ef' : '#8fae7a', 14) + ground(k, 130, snow ? '#eef2f6' : '#9aa38c');
  s += poly([[180, 130], [220, 130], [400, 240], [0, 240]], '#4a4d52');
  for (let i = 0; i < 6; i++) { const t = i / 6; s += rect(198 - t * 4, 132 + t * t * 108, 4 + t * 6, 4 + t * 10, '#f2d16b'); }
  for (let i = 0; i < k.int(3, 6); i++) {
    const t = k.between(0.15, 0.9), y = 132 + t * 100, x = 200 + (k.chance(0.5) ? -1 : 1) * t * k.between(30, 150), w2 = 14 + t * 44;
    s += rect(x - w2 / 2, y - w2 * 0.4, w2, w2 * 0.45, k.cloth(), {rx: 3}) + circle(x - w2 * 0.3, y + 2, 2 + t * 3, '#ff4d4d');
  }
  if (snow) { for (let i = 0; i < 60; i++) s += circle(k.between(0, W), k.between(0, H), 1.4, '#ffffff', {opacity: 0.85}); s += rect(236, 70, 80, 36, '#2e7d4f') + label(276, 93, 'CLOSED', 12, '#ffffff'); }
  return [s, snow ? 'Snow closes the interstate' : 'Holiday traffic fills the highway'];
};
words('highway');

// Community life.
M.lanterns = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#141b33'], [1, '#3a3060']])) + water(k, 170, '#1d2747');
  for (let i = 0; i < 26; i++) { const x = k.between(10, 390), y = k.between(20, 160), sz = k.between(5, 11); s += circle(x, y, sz * 2.2, '#ffcf70', {opacity: 0.18}) + rect(x - sz / 2, y - sz * 0.7, sz, sz * 1.4, k.pick(['#ffb347', '#ffcf70', '#ff8c69']), {rx: 2}); }
  for (let i = 0; i < 12; i++) { const x = k.between(10, 390); s += rect(x - 3, k.between(176, 230), 6, 4, '#ffcf70', {opacity: 0.6}); }
  s += crowd(k, 0, W, 200, 236, 1.0, ['#1f2330', '#30343b', '#3d4450', '#5a4a6a']);
  return [s, 'Lanterns float over the waterfront at night'];
};
M.countyFair = k => {
  let s = sky(k, 160) + ground(k, 180, '#a6b37a');
  const fx = k.between(250, 330);
  s += circle(fx, 96, 66, 'none', {stroke: '#d4d7dc', 'stroke-width': 3});
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, x = fx + Math.cos(a) * 66, y = 96 + Math.sin(a) * 66; s += line(fx, 96, x, y, '#d4d7dc', 1.5) + rect(x - 6, y, 12, 9, k.pick(['#e94f37', '#f2b632', '#3b82f6', '#2ecc71'])); }
  s += line(fx - 30, 180, fx, 96, '#8d929a', 4) + line(fx + 30, 180, fx, 96, '#8d929a', 4);
  s += rect(30, 116, 110, 64, '#a33a2b') + poly([[24, 118], [85, 82], [146, 118]], '#7a2b20') + rect(70, 140, 30, 40, '#f4ede2');
  s += crowd(k, 0, W, 196, 236, 1.0);
  return [s, 'The Ferris wheel and barns at the county fair'];
};
M.library = k => {
  let s = rect(0, 0, W, H, '#efe4d0') + rect(0, 200, W, 40, '#a07c56');
  for (let col = 0; col < 3; col++) {
    const x = 20 + col * 130;
    s += rect(x, 30, 110, 170, '#6b4a2f');
    for (let row = 0; row < 5; row++) {
      s += rect(x + 4, 62 + row * 34, 102, 4, '#4a3220');
      for (let bx = x + 6; bx < x + 104;) { const bw = k.between(5, 10), bh = k.between(18, 28); s += rect(bx, 62 + row * 34 - bh, bw, bh, k.pick(['#c0392b', '#2f5d8a', '#e3a325', '#2e7d4f', '#6c4a9e', '#f4f1e6', '#8a5a2b'])); bx += bw + 1; }
    }
  }
  s += person(k, k.between(60, 340), 232, 1.05, {pose: 'carry', hold: (x, y) => rect(x - 6, y - 8, 12, 14, k.pick(['#c0392b', '#2f5d8a', '#e3a325']))});
  return [s, 'Readers among the library shelves'];
};
M.kidsReading = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#fdf3dc'], [1, '#f3dfb8']])) + rect(0, 180, W, 60, '#d98b5f');
  s += rect(130, 30, 140, 90, '#9fd3c7', {rx: 8}) + label(200, 84, 'READ', 22, '#ffffff') + circle(k.chance(0.5) ? 60 : 340, 70, 30, '#ffd866', {opacity: 0.6});
  for (let i = 0; i < 4; i++) { const x = 60 + i * 90 + k.between(-10, 10); s += person(k, x, 214, 0.8, {pose: 'sit', noShadow: true, hold: (hx, hy) => rect(hx - 8, hy - 6, 16, 11, k.pick(['#c0392b', '#2f5d8a', '#2e7d4f', '#e3a325']))}); }
  return [s, 'Young readers with their books'];
};
words('kidsReading');
M.toyDrive = k => {
  let s = rect(0, 0, W, H, '#f2ece2') + rect(0, 190, W, 50, '#bca88c');
  for (let i = 0; i < 4; i++) { const x = 30 + i * 90; s += rect(x, 120, 76, 70, '#c99a64') + rect(x, 120, 76, 10, '#b07f4a'); }
  for (let i = 0; i < 18; i++) { const x = k.between(30, 360), y = k.between(96, 130); s += k.chance(0.5) ? circle(x, y, k.between(6, 11), k.pick(['#e94f37', '#3b82f6', '#f2b632', '#2ecc71'])) : rect(x, y - 10, 14, 14, k.pick(['#e94f37', '#3b82f6', '#f2b632', '#6c4a9e']), {rx: 2}); }
  s += rect(140, 30, 120, 34, '#c0392b', {rx: 4}) + label(200, 53, 'TOY DRIVE', 14, '#ffffff');
  s += person(k, 60, 232, 1.0, {pose: 'carry', hold: (x, y) => rect(x - 9, y - 9, 18, 16, '#e94f37')}) + person(k, 340, 232, 1.0, {pose: 'cheer', facing: -1});
  return [s, 'Donated toys pile up in boxes'];
};
words('toyDrive');
M.treeRecycling = k => {
  let s = sky(k, 140) + ground(k, 150, '#9a9488');
  for (let i = 0; i < 9; i++) { const x = k.between(30, 260), y = k.between(160, 210); s += poly([[x, y], [x + 70, y - 14], [x + 70, y + 14]], k.pick(['#2f6b3a', '#3f7d3a', '#4c8f43']), {transform: 'rotate(' + num(k.between(-20, 20)) + ' ' + num(x) + ' ' + num(y) + ')'}); }
  s += rect(270, 140, 110, 70, '#2e7d4f', {rx: 4}) + rect(250, 160, 24, 50, '#246b40') + circle(290, 212, 10, '#1f1f1f') + circle(360, 212, 10, '#1f1f1f');
  s += person(k, k.between(60, 220), 234, 1.0, {pose: 'carry', shirt: '#c0392b'});
  return [s, 'Christmas trees collected for chipping'];
};
M.picnicPark = k => {
  let s = sky(k, 130) + hills(k, 130, '#7fae6a', 10) + ground(k, 150, '#86b56b');
  for (let i = 0; i < 4; i++) s += tree(k, k.between(10, 390), k.between(150, 170), k.between(0.8, 1.2), 'round');
  s += rect(k.between(60, 260), 200, 90, 30, '#e94f37', {opacity: 0.85});
  for (let i = 0; i < 5; i++) s += person(k, k.between(30, 370), k.between(200, 236), 0.9, {pose: k.pick(['sit', 'stand', 'walk', 'cheer']), facing: k.chance(0.5) ? 1 : -1});
  return [s, 'Neighbours gather in the park'];
};

// Schools.
M.schoolFront = k => {
  let s = sky(k, 150) + ground(k, 190, '#8fae7a');
  s += rect(50, 80, 300, 110, '#c97b5a') + rect(160, 50, 80, 40, '#c97b5a') + poly([[150, 52], [200, 24], [250, 52]], '#8d4430') + circle(200, 66, 9, '#ffffff', {stroke: '#30343b', 'stroke-width': 1.5});
  s += windowsOf(k, 50, 90, 300, 60, k.night, 8, 2) + rect(180, 150, 40, 40, '#5a3b22') + line(60, 40, 60, 190, '#6b6f78', 2) + rect(61, 40, 28, 16, '#2f5d8a');
  s += label(200, 162, 'SCHOOL', 9, '#ffffff');
  for (let i = 0; i < 4; i++) s += person(k, k.between(90, 330), k.between(208, 234), k.between(0.7, 0.9), {pose: 'walk', facing: k.chance(0.5) ? 1 : -1, hold: (x, y) => rect(x - 5, y - 10, 10, 12, k.pick(['#e94f37', '#3b82f6', '#f2b632']))});
  return [s, 'Students arrive at the school'];
};
words('schoolFront');
M.graduation = k => {
  let s = sky(k, 150) + ground(k, 170, '#7fae6a');
  for (let i = 0; i < 7; i++) s += person(k, 30 + i * 56 + k.between(-6, 6), 226, 1.0, {pose: k.pick(['cheer', 'cheer', 'stand']), shirt: '#1f2a4a', pants: '#1f2a4a', mortar: '#1f2a4a', noShadow: false});
  for (let i = 0; i < 5; i++) { const x = k.between(40, 360), y = k.between(20, 90); s += poly([[x - 12, y], [x, y - 5], [x + 12, y], [x, y + 5]], '#1f2a4a', {transform: 'rotate(' + num(k.between(-30, 30)) + ' ' + num(x) + ' ' + num(y) + ')'}) + line(x, y, x + 4, y + 12, '#f2b632', 1.5); }
  return [s, 'Graduates toss their caps'];
};
M.classroom = k => {
  let s = rect(0, 0, W, H, '#f1ead9') + rect(40, 30, 220, 100, '#2f4f3e') + rect(36, 26, 228, 108, 'none', {stroke: '#8a6440', 'stroke-width': 6});
  s += shape(d('M', 60, 60, 'q 20 -10 40 0 t 40 0'), 'none', {stroke: '#ffffff', 'stroke-width': 2}) + line(60, 90, 160, 90, '#ffffff', 2) + line(60, 110, 120, 110, '#ffffff', 2);
  s += rect(290, 40, 80, 60, '#bcd6ee') + rect(0, 190, W, 50, '#c9a77c');
  for (let i = 0; i < 4; i++) { const x = 30 + i * 96; s += rect(x, 176, 70, 10, '#b07f4a') + line(x + 6, 186, x + 6, 210, '#6b4a2f', 3) + line(x + 64, 186, x + 64, 210, '#6b4a2f', 3); s += person(k, x + 35, 176, 0.75, {pose: 'sit', noShadow: true}); }
  s += person(k, 290, 160, 1.0, {pose: 'point', facing: -1, shirt: k.pick(['#6c4a9e', '#2f5d8a', '#c0392b'])});
  return [s, 'A lesson under way in a classroom'];
};
M.schoolBus = k => {
  let s = sky(k, 120) + tree(k, 30, 150, 1, 'round') + tree(k, 370, 150, 1.1, 'round') + ground(k, 150, '#6d7278') + rect(0, 150, W, 8, '#b5b1a8');
  const bx = k.between(60, 140);
  s += shadow(bx + 110, 204, 120, 8) + rect(bx, 126, 220, 70, '#f2b632', {rx: 10}) + rect(bx + 186, 150, 44, 44, '#f2b632', {rx: 6});
  for (let i = 0; i < 6; i++) s += rect(bx + 12 + i * 30, 136, 22, 20, '#bcd6ee', {rx: 2});
  s += rect(bx, 170, 220, 4, '#1f1f1f') + label(bx + 100, 188, 'SCHOOL BUS', 11, '#1f1f1f') + circle(bx + 40, 198, 12, '#1f1f1f') + circle(bx + 190, 198, 12, '#1f1f1f');
  s += person(k, bx - 20, 214, 0.75, {pose: 'walk', hold: (x, y) => rect(x - 5, y - 10, 10, 12, '#e94f37')});
  return [s, 'A school bus on the first day of school'];
};
words('schoolBus');

// The nation and the world.
M.stamps = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#efe8da'], [1, '#d9cdb5']]));
  for (let i = 0; i < 3; i++) { const x = 40 + i * 30, y = 70 + i * 20; s += rect(x, y, 200, 120, '#fbf8f1', {transform: 'rotate(' + num(k.between(-8, 8)) + ' ' + num(x + 100) + ' ' + num(y + 60) + ')'}); }
  const cents = k.e.headline.match(/(\d{2})[- ]?cent/)?.[1] || k.e.headline.match(/(\d{2}) cents/)?.[1] || String(k.int(60, 80));
  for (let i = 0; i < 3; i++) { const x = 150 + i * 52, y = 40 + i * 40; s += rect(x, y, 56, 66, '#ffffff', {'stroke-dasharray': '3 2', stroke: '#c9c0ae'}) + rect(x + 5, y + 5, 46, 44, k.pick(['#2f5d8a', '#c0392b', '#2e7d4f', '#6c4a9e'])) + circle(x + 28, y + 22, 9, '#ffd866') + label(x + 28, y + 62, cents + '¢', 11, '#1f2a3a'); }
  s += line(80, 120, 200, 120, '#9aa0a8', 2) + line(80, 140, 180, 140, '#9aa0a8', 2);
  return [s, 'Envelopes and new stamps'];
};
words('stamps');
M.mailbox = k => {
  let s = sky(k, 150) + ground(k, 170, '#9a9488') + skyline(k, 170, k.night ? '#2c3346' : '#cbbfae', {maxH: 60});
  const x = k.between(120, 260);
  s += shadow(x + 30, 224, 40, 5) + rect(x, 130, 60, 70, '#2f5d8a', {rx: 6}) + shape(d('M', x, 136, 'A 30 22 0 0 1', x + 60, 136, 'Z'), '#2f5d8a') + rect(x + 12, 140, 36, 6, '#1f2a3a') + rect(x + 6, 200, 10, 20, '#1f2a3a') + rect(x + 44, 200, 10, 20, '#1f2a3a');
  s += person(k, x + 100, 228, 1.0, {pose: 'carry', hold: (hx, hy) => rect(hx - 8, hy - 5, 16, 10, '#fbf8f1')});
  return [s, 'Letters go into a blue mailbox'];
};
M.airportCrowd = k => {
  let s = rect(0, 0, W, H, '#dfe3e8') + rect(0, 0, W, 80, k.grad([[0, '#8fb6e0'], [1, '#cfe2f3']]));
  for (let i = 0; i < 5; i++) s += line(i * 90 + 20, 0, i * 90 + 20, 80, '#9aa6b2', 4);
  s += rect(140, 90, 130, 50, '#1f2a3a') + label(205, 112, 'DEPARTURES', 10, '#ffd866');
  for (let i = 0; i < 3; i++) s += rect(148, 118 + i * 6, 114, 3, '#ffd866', {opacity: 0.6});
  s += rect(0, 160, W, 80, '#c8ccd2');
  for (let i = 0; i < 14; i++) s += person(k, k.between(5, 395), k.between(190, 238), k.between(0.75, 1.0), {pose: k.pick(['walk', 'stand', 'carry']), facing: k.chance(0.5) ? 1 : -1, hold: (x, y) => k.chance(0.5) ? rect(x - 6, y, 12, 14, k.pick(['#30343b', '#c0392b', '#2f5d8a'])) : ''});
  return [s, 'Travellers crowd an airport terminal'];
};
words('airportCrowd');
M.rally = k => {
  let s = sky(k, 120) + rect(120, 70, 160, 70, k.tone[0]) + rect(110, 140, 180, 20, shade(k.tone[0], -0.3));
  s += person(k, 200, 140, 1.15, {pose: 'cheer', shirt: '#2f3e5c', noShadow: true});
  s += crowd(k, 0, W, 170, 238, 1.15);
  for (let i = 0; i < 6; i++) { const x = k.between(20, 380), y = k.between(150, 190); s += line(x, y + 30, x, y, '#6b4a2f', 2) + rect(x - 14, y - 16, 28, 16, k.pick(['#ffffff', '#ffd866', '#e94f37', '#3b82f6'])); }
  return [s, 'Supporters wave signs at a campaign rally'];
};
M.mapDesk = k => {
  let s = rect(0, 0, W, H, '#1d2a4f') + rect(30, 30, 340, 180, '#2c5d8a', {rx: 6});
  for (let i = 0; i < 7; i++) s += ellipse(k.between(60, 340), k.between(60, 180), k.between(20, 55), k.between(12, 34), '#6aa36a', {transform: 'rotate(' + num(k.between(0, 180)) + ' 200 120)'});
  for (let i = 1; i < 6; i++) s += line(30, 30 + i * 30, 370, 30 + i * 30, '#ffffff', 0.6, {opacity: 0.25}) + line(30 + i * 57, 30, 30 + i * 57, 210, '#ffffff', 0.6, {opacity: 0.25});
  const px = k.between(120, 280), py = k.between(80, 160);
  s += circle(px, py, 10, '#e94f37', {opacity: 0.4}) + circle(px, py, 5, '#e94f37');
  return [s, 'A map marks where the story is unfolding'];
};

// More weather: fog, frost, smoke, fair days and beaches.
const fogVeil = k => rect(0, 0, W, H, k.grad([[0, '#e8ecf0', 0.85], [0.55, '#e8ecf0', 0.5], [1, '#e8ecf0', 0.15]]));
M.fogBridge = k => {
  let s = rect(0, 0, W, H, '#cfd5dc') + water(k, 170, '#8fa3b5');
  const x1 = k.between(60, 120), x2 = x1 + k.between(180, 240);
  for (const x of [x1, x2]) s += rect(x - 8, 40, 16, 140, '#b5523b') + rect(x - 12, 70, 24, 6, '#9a4532');
  s += shape(d('M', 0, 120, 'Q', x1, 40, (x1 + x2) / 2, 110, 'Q', x2, 40, W, 120), 'none', {stroke: '#b5523b', 'stroke-width': 2.5}) + rect(0, 120, W, 8, '#8d4430');
  return [s + fogVeil(k), 'Fog wraps the bridge over the bay'];
};
M.fogHarbor = k => {
  let s = rect(0, 0, W, H, '#d3d8de') + water(k, 150, '#93a7b8');
  for (let i = 0; i < 3; i++) { const x = 40 + i * 120 + k.between(-15, 15), y = 170 + i * 12; s += shape(d('M', x, y, 'L', x + 70, y, 'L', x + 60, y + 14, 'L', x + 8, y + 14, 'Z'), '#5d6b78') + line(x + 35, y, x + 35, y - 40, '#5d6b78', 2); }
  s += circle(k.between(240, 360), 110, 4, '#ffe39a') + rect(k.between(250, 350), 100, 10, 50, '#8a9098');
  return [s + fogVeil(k), 'Boats and the breakwater fade into the fog'];
};
M.fogFields = k => {
  let s = rect(0, 0, W, H, '#d9dde1') + ground(k, 160, '#9aa88c');
  for (let i = 0; i < 9; i++) { const x = k.between(0, W), sc = k.between(0.6, 1.3); s += group({opacity: num(0.35 + (sc - 0.6) * 0.6)}, tree(k, x, 150 + sc * 40, sc, k.pick(['round', 'pine']))); }
  for (let i = 0; i < 6; i++) s += line(20 + i * 70, 220, 20 + i * 70, 196, '#6d6a64', 3);
  s += line(0, 202, W, 202, '#8d8a84', 1.5);
  return [s + fogVeil(k), 'Trees loom out of the fog over the fields'];
};
M.frostCar = k => {
  let s = sky(k, 120, {clouds: false}) + skyline(k, 140, '#9aa6b6', {lit: false, maxH: 60}) + ground(k, 140, '#dde6ee');
  const cx = k.between(110, 250);
  s += shadow(cx + 60, 206, 80, 6) + rect(cx, 150, 130, 44, k.cloth(), {rx: 10}) + poly([[cx + 24, 150], [cx + 40, 118], [cx + 100, 118], [cx + 116, 150]], '#e8f1f8') + circle(cx + 28, 196, 13, '#1f1f1f') + circle(cx + 104, 196, 13, '#1f1f1f');
  for (let i = 0; i < 14; i++) { const x = cx + k.between(40, 110), y = k.between(122, 148); s += line(x, y, x + 5, y + 4, '#ffffff', 1); }
  s += person(k, cx - 26, 214, 1.0, {pose: 'point', shirt: k.pick(['#c0392b', '#2f5d8a']), hold: (x, y) => rect(x - 2, y - 2, 12, 4, '#3b82f6')});
  return [s, 'A driver scrapes frost off a windscreen'];
};
M.smokeHaze = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#c98a54'], [1, '#e8c49a']])) + circle(k.between(80, 320), 60, 20, '#ff6a2b', {opacity: 0.8});
  s += hills(k, 120, '#9c7a5c', 18) + skyline(k, 170, '#a98a6c', {lit: false, maxH: 80}) + ground(k, 170, '#9a8770');
  for (let i = 0; i < 4; i++) s += person(k, k.between(30, 370), k.between(206, 234), 0.95, {pose: 'walk', facing: k.chance(0.5) ? 1 : -1});
  for (let i = 0; i < 8; i++) s += circle(k.between(0, W), k.between(40, 160), k.between(30, 70), '#b08868', {opacity: 0.18});
  return [s, 'Wildfire smoke turns the sky orange over town'];
};
M.sunnyValley = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#5f9fe3'], [1, '#d6e9fb']])) + circle(k.between(60, 340), 50, 18, '#fff6cf') + circle(k.between(60, 340), 50, 40, '#fff6cf', {opacity: 0.25});
  s += cloud(k, k.between(40, 360), 60, 0.9, '#ffffff') + hills(k, 150, '#7fae6a', 16) + hills(k, 180, '#6c9a56', 10);
  for (let r = 0; r < 4; r++) s += line(0, 196 + r * 12, W, 190 + r * 14, '#8db86a', 3);
  s += tree(k, k.between(30, 370), 196, 1.1, 'round') + person(k, k.between(60, 340), 232, 0.9, {pose: 'walk', facing: k.chance(0.5) ? 1 : -1});
  return [s, 'A clear, mild day over the valley'];
};
M.heatBeach = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#79b8ef'], [1, '#d9eefc']])) + circle(k.between(60, 340), 40, 22, '#fff6cf') + water(k, 110, '#3b9ad2') + ground(k, 160, '#ecd7a6');
  for (let i = 0; i < 5; i++) { const x = 30 + i * 80 + k.between(-12, 12), c = k.pick(['#e94f37', '#f2b632', '#3b82f6', '#2ecc71']); s += line(x, 210, x, 170, '#8a6440', 2) + shape(d('M', x - 24, 172, 'Q', x, 150, x + 24, 172, 'Z'), c) + rect(x - 18, 206, 30, 10, k.pick(['#ffffff', '#ffd866', '#9be7ff'])); }
  for (let i = 0; i < 5; i++) s += person(k, k.between(20, 380), k.between(200, 236), 0.85, {pose: k.pick(['walk', 'sit', 'stand']), shirt: k.pick(['#ffffff', '#f2d16b', '#9fd3c7', '#e94f37']), facing: k.chance(0.5) ? 1 : -1});
  return [s, 'Crowds head to the beach to escape the heat'];
};

// Seasons, celebrations and more of the coast.
M.fireworks = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#0b1230'], [1, '#2a2350']])) + skyline(k, 170, '#1d2238', {lit: true, maxH: 70}) + water(k, 170, '#141c3a');
  for (let b = 0; b < k.int(3, 5); b++) {
    const cx = k.between(50, 350), cy = k.between(30, 110), r = k.between(24, 46), c = k.pick(['#ffd866', '#ff6b6b', '#7ee2ff', '#b48cff', '#7dffa2']);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; s += line(cx + Math.cos(a) * r * 0.25, cy + Math.sin(a) * r * 0.25, cx + Math.cos(a) * r, cy + Math.sin(a) * r, c, 1.8); }
    s += circle(cx, cy, r * 0.9, c, {opacity: 0.12});
  }
  s += crowd(k, 0, W, 214, 236, 1.0, ['#1f2330', '#30343b', '#3d4450']);
  return [s, 'Fireworks burst over the harbour at midnight'];
};
M.iceRink = k => {
  let s = rect(0, 0, W, H, k.grad([[0, k.night ? '#141b33' : '#9fb8d6'], [1, k.night ? '#2c3a62' : '#dbe7f3']])) + skyline(k, 120, k.night ? '#262d40' : '#8792a2', {maxH: 60});
  s += ellipse(200, 190, 200, 56, '#e8f2fb') + ellipse(200, 190, 200, 56, 'none', {stroke: '#9fb3c8', 'stroke-width': 4});
  for (let i = 0; i < 12; i++) s += line(i * 36, 120, i * 36 + 18, 110, '#30343b', 1) + circle(i * 36 + 18, 112, 3, k.pick(['#ffd866', '#ff8c69', '#9be7ff']));
  for (let i = 0; i < 6; i++) s += person(k, k.between(40, 360), k.between(170, 220), 0.85, {pose: k.pick(['walk', 'run', 'cheer']), shirt: k.pick(['#c0392b', '#2f5d8a', '#2e7d4f', '#e3a325', '#6c4a9e']), facing: k.chance(0.5) ? 1 : -1});
  return [s, 'Skaters circle the ice rink by the pier'];
};
M.lightsParade = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#121a33'], [1, '#2d2a4e']])) + skyline(k, 150, '#202842', {lit: true, maxH: 90}) + ground(k, 150, '#30343b');
  const fx = k.between(60, 200);
  s += rect(fx, 120, 150, 50, k.pick(['#c0392b', '#2e7d4f', '#2f5d8a']), {rx: 6}) + poly([[fx + 20, 120], [fx + 75, 70], [fx + 130, 120]], '#2e7d4f') + circle(fx + 75, 66, 6, '#ffd866');
  for (let i = 0; i < 18; i++) s += circle(fx + k.between(0, 150), k.between(80, 168), 2.4, k.pick(['#ffd866', '#ff6b6b', '#7ee2ff', '#ffffff']));
  s += circle(fx + 30, 176, 10, '#1f1f1f') + circle(fx + 120, 176, 10, '#1f1f1f') + crowd(k, 0, W, 196, 236, 1.0, ['#1f2330', '#c0392b', '#2e7d4f', '#30343b']);
  return [s, 'A lit float rolls by in the holiday lights parade'];
};
M.fishCatch = k => {
  let s = sky(k, 110) + water(k, 110, k.night ? '#183250' : '#2f7fb4') + rect(0, 150, W, 90, '#8a6f52');
  for (let x = 0; x < W; x += 40) s += line(x, 150, x, 240, '#6b5640', 2);
  const fish = /calamar/i.test(k.e.headline) ? 'squid' : /langost/i.test(k.e.headline) ? 'shrimp' : 'fish';
  for (let b = 0; b < 3; b++) {
    const bx = 40 + b * 120 + k.between(-10, 10);
    s += rect(bx, 176, 90, 34, '#3b82c4', {rx: 4});
    for (let i = 0; i < 6; i++) { const fx = bx + 10 + i * 13, fy = 186 + (i % 2) * 8; s += fish === 'squid' ? ellipse(fx, fy, 6, 3, '#f3c9c0') + line(fx - 6, fy, fx - 12, fy + 2, '#f3c9c0', 1.5) : fish === 'shrimp' ? shape(d('M', fx - 6, fy, 'q 6 -8 12 0'), 'none', {stroke: '#ff8c69', 'stroke-width': 3}) : ellipse(fx, fy, 7, 3, '#c9d6e3') + poly([[fx - 7, fy], [fx - 12, fy - 3], [fx - 12, fy + 3]], '#c9d6e3'); }
  }
  s += person(k, k.between(40, 360), 172, 0.9, {pose: 'carry', shirt: '#e3a325', pants: '#2f3e5c'});
  return [s, 'The catch of the ' + (fish === 'squid' ? 'squid' : fish === 'shrimp' ? 'prawn' : 'hake') + ' season on the fishermen\'s pier'];
};
M.pierWaves = k => {
  let s = rect(0, 0, W, H, k.grad([[0, k.night ? '#1b2235' : '#7f8ea3'], [1, k.night ? '#3a4458' : '#c9d2dc']])) + water(k, 130, '#4f7896');
  s += rect(0, 150, 260, 12, '#6b5640');
  for (let x = 10; x < 260; x += 30) s += line(x, 162, x, 210, '#4a3b2c', 4);
  for (let i = 0; i < 6; i++) { const x = k.between(150, 380), y = k.between(120, 170); s += shape(d('M', x - 30, y + 10, 'Q', x, y - 30, x + 30, y + 10), '#ffffff', {opacity: 0.7}); }
  for (let i = 0; i < 4; i++) s += cloud(k, k.between(0, W), k.between(20, 80), k.between(1, 1.6), k.night ? '#2f3a50' : '#9aa6b6');
  s += line(240, 150, 240, 110, '#6b6f78', 2) + poly([[241, 110], [280, 116], [241, 122]], '#e94f37');
  return [s, 'Waves break over the pier in high wind'];
};
M.sailboats = k => {
  let s = sky(k, 130) + hills(k, 124, k.night ? '#1d2a40' : '#87a2b4', 10) + water(k, 130, k.night ? '#183250' : '#3b8fc4');
  for (let i = 0; i < 4; i++) {
    const x = 30 + i * 95 + k.between(-12, 12), y = 180 + (i % 2) * 20, tilt = k.between(-14, 14);
    s += group({transform: 'rotate(' + num(tilt) + ' ' + num(x + 30) + ' ' + num(y) + ')'}, shape(d('M', x, y, 'L', x + 60, y, 'L', x + 52, y + 12, 'L', x + 8, y + 12, 'Z'), '#f4f1ea') + line(x + 30, y, x + 30, y - 64, '#5a3b22', 2) + poly([[x + 31, y - 62], [x + 31, y - 4], [x + 58, y - 4]], k.pick(['#ffffff', '#f2d16b', '#e94f37', '#9be7ff'])));
  }
  return [s, 'Sailboats rock at their moorings in the marina'];
};
M.touristsDock = k => {
  let s = sky(k, 100) + rect(0, 30, 260, 110, '#ffffff') + rect(20, 56, 220, 10, '#3b6ea5');
  for (let i = 0; i < 10; i++) s += rect(24 + i * 22, 76, 12, 9, k.night ? '#ffe39a' : '#3b6ea5');
  s += water(k, 140, '#2f7fb4') + rect(0, 160, W, 80, '#9a9488') + line(150, 140, 230, 200, '#6b6f78', 6);
  for (let i = 0; i < 7; i++) s += person(k, k.between(180, 390), k.between(196, 236), k.between(0.75, 0.95), {pose: 'walk', facing: 1, hold: (x, y) => k.chance(0.6) ? rect(x - 6, y, 12, 14, k.pick(['#c0392b', '#2f5d8a', '#e3a325', '#30343b'])) : ''});
  return [s, 'Cruise passengers come ashore with their bags'];
};
M.pedestrianStreet = k => {
  let s = sky(k, 90) + rect(0, 0, 90, 200, '#d9c7b0') + rect(310, 0, 90, 200, '#e6d3c3') + poly([[90, 200], [310, 200], [400, 240], [0, 240]], '#cbbba3');
  for (let i = 0; i < 4; i++) s += rect(10, 30 + i * 40, 60, 24, '#9fc5e8') + rect(330, 30 + i * 40, 60, 24, '#9fc5e8');
  s += poly([[90, 200], [310, 200], [250, 90], [150, 90]], '#c9b89c') + line(90, 110, 310, 110, '#30343b', 1);
  for (let i = 0; i < 12; i++) s += circle(90 + i * 20, 112 + Math.sin(i) * 4, 3, k.pick(['#ffd866', '#ff8c69', '#9be7ff']));
  for (let i = 0; i < 2; i++) s += rect(k.between(110, 260), k.between(160, 180), 20, 26, '#2e7d4f', {rx: 3});
  for (let i = 0; i < 7; i++) s += person(k, k.between(60, 340), k.between(196, 236), k.between(0.7, 1.0), {pose: k.pick(['walk', 'stand']), facing: k.chance(0.5) ? 1 : -1});
  return [s, 'People walk a street closed to cars'];
};
M.councilVote = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#e4d8c4'], [1, '#c2ad8d']])) + rect(0, 0, W, 36, '#7a5c3e') + rect(40, 140, 320, 100, '#6b4a2f') + rect(40, 132, 320, 12, '#8a6440');
  const n = k.int(5, 7);
  for (let i = 0; i < n; i++) s += person(k, 60 + i * (280 / (n - 1)), 140, 1.0, {pose: k.chance(0.7) ? 'reach' : 'stand', shirt: k.pick(['#30343b', '#2f3e5c', '#5b4a3f', '#e8e2d6', '#8a2f3c']), noShadow: true, facing: k.chance(0.5) ? 1 : -1});
  s += rect(160, 50, 80, 30, k.tone[0], {rx: 3}) + label(200, 70, 'A FAVOR', 11, '#ffffff');
  return [s, 'Council members raise their hands in a vote'];
};
words('councilVote');
M.shoppers = k => {
  let s = sky(k, 70) + skyline(k, 140, k.night ? '#2c3346' : '#d6c7b4', {maxH: 90}) + rect(0, 140, W, 100, '#bdb3a3');
  for (let i = 0; i < 3; i++) { const x = 84 + i * 80; s += rect(x, 96, 72, 44, k.night ? '#ffe7a8' : '#cfe3f1') + rect(x, 88, 72, 10, k.pick(['#c0392b', '#2e7d4f', '#2f5d8a', '#e3a325'])) + rect(x + 11, 104, 50, 12, '#ffffff') + label(x + 36, 114, k.pick(['SALE', '20% OFF', 'NEW', 'DEALS']), 8, '#c0392b'); }
  for (let i = 0; i < 7; i++) s += person(k, k.between(10, 390), k.between(190, 236), k.between(0.85, 1.05), {pose: 'walk', facing: k.chance(0.5) ? 1 : -1, hold: (x, y) => rect(x - 6, y - 2, 12, 14, k.pick(['#c0392b', '#f2b632', '#2f5d8a', '#ffffff']))});
  return [s, 'Shoppers carry bags along the high street'];
};
words('shoppers');
M.fuelPrices = k => {
  let s = sky(k, 150) + ground(k, 170, '#6d7278') + rect(60, 100, 230, 14, '#c0392b') + line(80, 114, 80, 170, '#9aa0a8', 5) + line(270, 114, 270, 170, '#9aa0a8', 5);
  for (let i = 0; i < 2; i++) s += rect(110 + i * 90, 130, 30, 40, '#e8e2d6', {rx: 3}) + rect(116 + i * 90, 136, 18, 10, '#1f2a3a');
  s += line(280, 170, 280, 60, '#6b6f78', 4) + rect(248, 40, 64, 70, '#1f2a3a', {rx: 4});
  for (let i = 0; i < 3; i++) s += label(280, 62 + i * 18, (k.int(3, 5) + '.' + k.int(10, 99)), 12, '#ffd866');
  s += shadow(180, 196, 50, 5) + rect(140, 170, 80, 24, k.cloth(), {rx: 6}) + circle(156, 196, 7, '#1f1f1f') + circle(204, 196, 7, '#1f1f1f');
  return [s, 'Pump prices posted at a filling station'];
};
words('fuelPrices');
M.officeDesks = k => {
  let s = rect(0, 0, W, H, '#e9edf2') + rect(0, 0, W, 90, k.grad([[0, '#9fc5e8'], [1, '#d6e6f5']]));
  for (let i = 0; i < 5; i++) s += line(i * 90, 0, i * 90, 90, '#b9c4cf', 4);
  s += skyline(k, 90, '#8792a2', {lit: false, minH: 20, maxH: 60}) + rect(0, 90, W, 150, '#e9edf2');
  for (let i = 0; i < 3; i++) { const x = 20 + i * 130; s += rect(x, 170, 110, 8, '#b07f4a') + rect(x + 30, 140, 50, 30, '#30343b', {rx: 2}) + rect(x + 34, 144, 42, 22, k.pick(['#7fb3d5', '#a8d5a2', '#f2d16b'])); s += person(k, x + 55, 196, 0.85, {pose: 'sit', noShadow: true}); }
  return [s, 'Staff at their desks in an office'];
};
M.nightTrain = k => {
  let s = rect(0, 0, W, H, k.grad([[0, '#0f1730'], [1, '#2a3560']])) + skyline(k, 150, '#1d2238', {lit: true, maxH: 100}) + rect(0, 150, W, 90, '#3a3f4a');
  s += line(0, 196, W, 196, '#8d929a', 3) + line(0, 206, W, 206, '#8d929a', 3);
  const tx = k.between(-40, 80);
  s += rect(tx, 150, 360, 46, '#d6dbe1', {rx: 10}) + rect(tx, 178, 360, 6, k.tone[0]);
  for (let i = 0; i < 9; i++) s += rect(tx + 14 + i * 38, 158, 24, 16, '#ffe39a', {rx: 2});
  s += circle(tx + 352, 186, 5, '#fff7cc') + poly([[tx + 356, 186], [400, 170], [400, 202]], '#fff7cc', {opacity: 0.25});
  return [s, 'A late train runs through the city at night'];
};

// ---------- choosing a motif ----------
// Each section has its own rules, tried in order on the headline (Spanish and English words alike); the
// first that matches gives the candidate motifs, and the section's list is the fallback. Rules are kept
// per section so a place name ("Riverside", "Alder Creek") never turns a shop opening into a flood.
const RULES = {
  sports: [
    [GULLS_LOST, ['dugout', 'scoreboard', 'pitcherWindup', 'outfieldCatch', 'stadiumWide']],
    [/schedule/i, ['scheduleBoard', 'ballparkGate', 'stadiumWide', 'fansStands']],
    [/road trip/i, ['teamBus', 'stadiumWide', 'scheduleBoard', 'gloveBall']],
    [/gets the ball|meet the/i, ['pitcherWindup', 'stadiumWide', 'gloveBall', 'dugout']],
    [/homer|home run/i, ['homerArc', 'plateCelebration', 'fansStands', 'scoreboard']],
    [/double|triple/i, ['slideBase', 'dugout', 'fansStands', 'scoreboard']],
    [/single|groundout|\bfly\b/i, ['batterSwing', 'outfieldCatch', 'plateCelebration', 'scoreboard']],
    [GULLS_WON, ['plateCelebration', 'scoreboard', 'batterSwing', 'fansStands', 'slideBase', 'homerArc']],
    [/homestand|open .* against|begin|three-game|series|Gulls and/i, ['ballparkGate', 'fansStands', 'stadiumWide', 'pitcherWindup', 'gloveBall']]
  ],
  region: [
    [/crucero|tasa turística/i, ['cruisePort', 'touristsDock', 'promenade', 'lighthouse', 'sailboats']],
    [/viento/i, ['windPalms', 'pierWaves', 'sailboats', 'lighthouse', 'windTrees']],
    [/temporada de/i, ['fishCatch', 'fishingBoats', 'lighthouse']],
    [/muelle/i, ['fishingBoats', 'fishCatch', 'councilVote']],
    [/festival|corvina|feria/i, ['festival', 'lanterns', 'promenade']],
    [/ciclov/i, ['bikeLane', 'councilVote']],
    [/residuos|recicl/i, ['treeRecycling', 'councilVote', 'paving']],
    [/ambulanc|atención primaria|salud/i, ['clinic', 'councilVote']],
    [/colectivo|línea \d/i, ['busStreet', 'pedestrianStreet']],
    [/corte de agua/i, ['waterWorks', 'paving']],
    [/alquiler/i, ['crane', 'councilVote', 'promenade']],
    [/peatonal/i, ['pedestrianStreet', 'councilVote']],
    [/costanera/i, ['promenade', 'councilVote', 'sailboats']],
    [/listas|intendencia|mandato|asumen|concejales|elecci/i, ['rally', 'ballotBox', 'councilChamber', 'podium']],
    [/concejo|aprueba|inaugura/i, ['councilVote', 'councilChamber', 'townHall']]
  ],
  economy: [
    [/jobs|employ|unemploy|hiring/i, ['jobFair', 'factory', 'officeDesks', 'chartBoard', 'shoppers']],
    [/key rate|reserve council|interest/i, ['centralBank', 'coins', 'chartBoard', 'officeDesks']],
    [/prices|inflation|cost of/i, ['groceryAisle', 'fuelPrices', 'shoppers', 'coins']],
    [/econom|grew|growth|quarter|output/i, ['containerPort', 'factory', 'chartBoard', 'shoppers', 'crane']]
  ],
  politics: [
    [/signs|signed/i, ['billSigning', 'capitolDome', 'podium']],
    [/runoff|election|poll|votes|race|candidate|president|mayor/i, ['rally', 'ballotBox', 'podium']],
    [/budget|stopgap|deadline/i, ['capitolDome', 'podium', 'councilChamber', 'chartBoard']],
    [/wage/i, ['counterInside', 'jobFair', 'capitolDome', 'podium']],
    [/court/i, ['courthouse', 'podium']],
    [/passes|clears|stalls|committee|senate|assembly|\bAB\b|\bSB\b|bill|capitol/i, ['councilChamber', 'capitolDome', 'podium', 'billSigning', 'councilVote']]
  ],
  weather: [
    [/smoke|air quality/i, ['smokeHaze', 'wildfire']],
    [/cooler|cool/i, ['sunnyValley', 'windTrees', 'rainbowValley', 'picnicPark']],
    [/frost|freeze/i, ['frostField', 'frostCar', 'snowStreet']],
    [/heat|triple digits|record high|hot\b/i, ['heatCity', 'heatBeach', 'picnicPark']],
    [/wind|gust/i, ['windTrees', 'windPalms', 'pierWaves']],
    [/fog/i, ['fogRoad', 'fogBridge', 'fogHarbor', 'fogFields']],
    [/snow|winter storm/i, ['snowStreet', 'highway']],
    [/storm|rain|showers|soak|dry spell|flood/i, ['rainStreet', 'stormClouds', 'rainbowValley', 'floodCreek']],
    [/mild|dry|sunny|clear|warm/i, ['sunnyValley', 'picnicPark', 'heatBeach']]
  ],
  'local-government': [
    [/repave|streets/i, ['paving', 'townHall']],
    [/water/i, ['waterWorks', 'townHall']],
    [/fire chief|fire/i, ['fireStation', 'townHall']],
    [/apartment|housing|rental|units/i, ['crane', 'councilChamber', 'townHall']],
    [/bike/i, ['bikeLane', 'councilChamber']],
    [/council|vote|approves|delays/i, ['councilChamber', 'councilVote', 'townHall']]
  ],
  business: [[/./, ['shopFront', 'counterInside', 'shopFront', 'shoppers', 'shopFront']]],
  environment: [
    [/fire.*contained/i, ['burnScar', 'wildfire']],
    [/fire|acres|evacuat|burn/i, ['wildfire', 'burnScar', 'forestRiver']],
    [/snowpack/i, ['snowSurvey', 'forestRiver']],
    [/creek|river|banks|flood/i, ['floodCreek', 'forestRiver']]
  ],
  transport: [
    [/controlador|controllers|airport|aeropuerto|strike|paro|acuerdo/i, ['controlTower', 'airportCrowd', 'podium']],
    [/late trains|holiday schedule/i, ['nightTrain', 'trainStation', 'platformCrowd']],
    [/hearing/i, ['councilChamber', 'platformCrowd']],
    [/fare|ridership|pass/i, ['trainStation', 'platformCrowd', 'nightTrain', 'busStreet']],
    [/tracks|repairs|damaged|flood/i, ['trackRepair', 'trainStation']]
  ],
  community: [
    [/lantern/i, ['lanterns', 'festival']],
    [/fireworks/i, ['fireworks']],
    [/ice rink/i, ['iceRink']],
    [/parade|holiday lights/i, ['lightsParade', 'fireworks']],
    [/\bfair\b/i, ['countyFair', 'picnicPark']],
    [/library|libraries|literacy|reading|book club|post office/i, ['library', 'kidsReading', 'mailbox']],
    [/toy/i, ['toyDrive']],
    [/christmas tree|recycle/i, ['treeRecycling']]
  ],
  education: [
    [/graduat/i, ['graduation', 'schoolFront']],
    [/roof|bond projects/i, ['crane', 'schoolFront']],
    [/school bond|bond passes|bond/i, ['ballotBox', 'schoolFront']],
    [/first day|school year|bell times|dual-language/i, ['schoolBus', 'classroom', 'schoolFront']]
  ],
  world: [
    [/strike|controllers|airport|paro/i, ['controlTower', 'airportCrowd', 'podium']],
    [/crucero|cruise/i, ['cruisePort', 'touristsDock', 'sailboats']],
    [/runoff|election|poll|votes|race|candidate|president|mayor|term/i, ['rally', 'ballotBox', 'podium', 'mapDesk']]
  ],
  national: [
    [/stamp|postal|mail/i, ['stamps', 'mailbox']],
    [/interstate|winter storm/i, ['highway', 'snowStreet']],
    [/travel|holiday/i, ['airportCrowd', 'highway']],
    [/highway/i, ['highway', 'capitolDome']],
    [/court/i, ['courthouse', 'podium']],
    [/heat/i, ['heatCity']]
  ]
};
const BY_SECTION = {
  sports: ['batterSwing', 'pitcherWindup', 'stadiumWide', 'fansStands', 'gloveBall', 'outfieldCatch'],
  region: ['promenade', 'fishingBoats', 'lighthouse', 'busStreet', 'sailboats'], economy: ['containerPort', 'centralBank', 'groceryAisle', 'officeDesks', 'shoppers'],
  politics: ['capitolDome', 'councilChamber', 'podium'], weather: ['rainStreet', 'rainbowValley', 'stormClouds'], 'local-government': ['townHall', 'councilChamber', 'councilVote'],
  business: ['shopFront', 'counterInside'], environment: ['forestRiver', 'snowSurvey'], transport: ['trainStation', 'busStreet', 'platformCrowd'],
  community: ['picnicPark', 'festival', 'library'], education: ['classroom', 'schoolFront', 'councilChamber'], world: ['mapDesk', 'rally'], national: ['capitolDome', 'highway', 'courthouse']
};
function candidates(e) {
  const rules = RULES[e.section] || [], i = rules.findIndex(([re]) => re.test(e.headline));
  const c = i >= 0 ? {key: e.section + ':' + i, list: rules[i][1]} : {key: e.section, list: BY_SECTION[e.section] || BY_SECTION.region};
  // The scoreboard shows the headline's own final score, so a headline without one never gets it.
  return scoreOf(e.headline) ? c : {key: c.key + ':unscored', list: c.list.filter(m => m !== 'scoreboard')};
}

// ---------- outlet marks and the tab icon ----------
const OUTLET_TONES = {tallywire: ['#2c5fb8', '#5d8fe0'], 'valley-daily': ['#276b5d', '#4fa38e'], 'harbor-ledger': ['#93472f', '#d07a52'],
  'capitol-courier': ['#5b4797', '#8f7ad0'], 'national-standard': ['#33405a', '#6f809f'], 'el-faro': ['#8a5d10', '#cf9a35']};
const MARKS = {
  tallywire: c => rect(0, 0, 64, 64, c[0], {rx: 14}) + [0, 1, 2, 3].map(i => line(16 + i * 9, 16, 16 + i * 9, 48, '#ffffff', 4.5)).join('') + line(10, 44, 54, 20, '#ffd866', 4.5),
  'valley-daily': c => circle(32, 32, 32, c[0]) + circle(42, 24, 8, '#ffd866') + shape('M4 46 Q18 26 32 40 Q44 30 60 44 L60 52 Q32 70 4 52 Z', c[1]) + shape('M8 52 Q24 38 38 50 Q48 44 58 52 Q32 70 8 52 Z', '#ffffff', {opacity: 0.85}),
  'harbor-ledger': c => rect(0, 0, 64, 64, c[0], {rx: 6}) + circle(32, 15, 5, 'none', {stroke: '#ffffff', 'stroke-width': 3}) + line(32, 20, 32, 50, '#ffffff', 4) + line(22, 28, 42, 28, '#ffffff', 4) + shape('M14 38 Q18 54 32 52 Q46 54 50 38', 'none', {stroke: '#ffffff', 'stroke-width': 4, 'stroke-linecap': 'round'}),
  'capitol-courier': c => circle(32, 32, 32, c[0]) + shape('M18 36 A14 14 0 0 1 46 36 Z', '#ffffff') + rect(30, 14, 4, 8, '#ffffff') + rect(14, 36, 36, 4, '#ffffff') + [0, 1, 2, 3].map(i => rect(17 + i * 9, 40, 4, 10, '#ffffff')).join('') + rect(12, 50, 40, 4, '#ffffff'),
  'national-standard': c => rect(0, 0, 64, 64, c[0], {rx: 10}) + [0, 1, 2].map(i => rect(8, 36 + i * 8, 48, 4, i % 2 ? c[1] : '#e94f37')).join('') + poly([[32, 8], [36, 20], [49, 20], [39, 27], [43, 39], [32, 31], [21, 39], [25, 27], [15, 20], [28, 20]], '#ffffff'),
  'el-faro': c => rect(0, 0, 64, 64, c[0], {rx: 32}) + poly([[32, 24], [64, 10], [64, 38]], '#ffd866', {opacity: 0.7}) + poly([[26, 54], [38, 54], [36, 26], [28, 26]], '#ffffff') + rect(27, 18, 10, 8, '#ffd866') + poly([[26, 18], [38, 18], [32, 12]], '#ffffff') + rect(10, 54, 44, 4, c[1])
};
const ICON = rect(0, 0, 64, 64, '#3269c9', {rx: 14}) + label(32, 45, 'D', 40, '#ffffff') + line(14, 52, 50, 52, '#ffd866', 3);
const svgFile = (w, h, body, defs = '') => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" stroke-linecap="round">' + (defs ? '<defs>' + defs + '</defs>' : '') + body + '</svg>\n';

// ---------- build ----------
function draw(e, motif) {
  const k = context(e), [body, caption] = M[motif](k);
  // The framing: a slight zoom and shift, and for scenes without words a mirror, so one motif never repeats a picture.
  // The zoom is written with the precision it was drawn with, and the shift is rounded toward the centre,
  // so the scene always covers the whole frame.
  const zoom = Math.round(k.between(1, 1.14) * 100) / 100, toward = v => Math.trunc(v * 10) / 10;
  const dx = toward(k.between(-1, 1) * (zoom - 1) * W / 2), dy = toward(k.between(-1, 1) * (zoom - 1) * H / 2);
  const mirror = !NOMIRROR.has(motif) && k.chance(0.5);
  const frame = 'translate(' + num(W / 2 + dx) + ' ' + num(H / 2 + dy) + ') scale(' + String(zoom * (mirror ? -1 : 1)) + ' ' + String(zoom) + ') translate(' + num(-W / 2) + ' ' + num(-H / 2) + ')';
  return {svg: svgFile(W, H, group({transform: frame}, body) + vignette(k), k.defs.join('')), caption};
}
function build() {
  const dir = path.join(OUT, 'img'), eDir = path.join(dir, 'e'), oDir = path.join(dir, 'o');
  fs.rmSync(dir, {recursive: true, force: true});
  fs.mkdirSync(eDir, {recursive: true}); fs.mkdirSync(oDir, {recursive: true});
  // Each subject's editions take its motifs in turn, oldest first, starting from a fixed point per subject.
  // A motif the previous edition of the same story or section already has is skipped, so neighbours in a
  // story's coverage and in a section's newest-first list differ wherever the subject has another motif.
  const groups = new Map(), lastOfStory = new Map(), lastOfSection = new Map();
  for (const e of [...seed.editions].sort((x, y) => Date.parse(x.published_at) - Date.parse(y.published_at) || x.edition_id.localeCompare(y.edition_id))) {
    const c = candidates(e);
    if (!groups.has(c.key)) groups.set(c.key, {list: c.list, n: hash(c.key) % c.list.length});
    const g = groups.get(c.key);
    let motif = g.list[g.n++ % g.list.length];
    for (let tries = 1; tries < g.list.length && (motif === lastOfStory.get(e.story_id) || motif === lastOfSection.get(e.section)); tries++) motif = g.list[g.n++ % g.list.length];
    e._motif = motif; lastOfStory.set(e.story_id, motif); lastOfSection.set(e.section, motif);
  }
  const editions = {}, stories = {}, outlets = {}, used = {};
  for (const e of seed.editions) {
    const {svg, caption} = draw(e, e._motif);
    fs.writeFileSync(path.join(eDir, e.edition_id + '.svg'), svg);
    editions[e.edition_id] = ['e/' + e.edition_id + '.svg', caption];
    if (!stories[e.story_id] || Date.parse(e.published_at) < Date.parse(seed.editions.find(x => 'e/' + x.edition_id + '.svg' === stories[e.story_id]).published_at)) stories[e.story_id] = 'e/' + e.edition_id + '.svg';
    used[e._motif] = (used[e._motif] || 0) + 1;
  }
  for (const o of seed.outlets) {
    fs.writeFileSync(path.join(oDir, o.outlet_id + '.svg'), svgFile(64, 64, MARKS[o.outlet_id](OUTLET_TONES[o.outlet_id])));
    outlets[o.outlet_id] = 'o/' + o.outlet_id + '.svg';
  }
  fs.writeFileSync(path.join(OUT, 'favicon.svg'), svgFile(64, 64, ICON));
  const sorted = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(path.join(dir, 'pictures.json'), JSON.stringify({schema: 'dayline.pictures.v1', note: 'Original artwork drawn by dev/build-pictures.cjs; MIT, as the package.',
    editions: sorted(editions), stories: sorted(stories), outlets: sorted(outlets)}) + '\n');
  return {editions: seed.editions.length, outlets: seed.outlets.length, motifs: Object.keys(used).length, library: Object.keys(M).length};
}
if (require.main === module) console.log(JSON.stringify(build()));
module.exports = {build, candidates, RULES, draw};
