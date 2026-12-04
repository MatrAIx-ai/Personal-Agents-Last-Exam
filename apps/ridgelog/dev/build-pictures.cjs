#!/usr/bin/env node
'use strict';
// Ridgelog's pictures: original drawings made from the catalog's records, written as SVG files that the web page
// shows with <img> (gui/public/pictures, served by the Web Host's file route; contribution/gui.json "root").
// Nothing is downloaded or copied. Each picture is drawn from the record it shows and seeded by that record's ID,
// so a rerun writes the same bytes. The scenery follows the area: alpine wilderness, a coast, or oak hills.
//   trail/<trail_id>.svg    the trail's landscape; its near ridge is the trail's elevation profile
//   view/<trail_id>.svg     a closer view on the trail: a lake shore, a creek, a spring meadow, the summit, a cove
//   profile/<trail_id>.svg  the elevation profile, with its low and high points and length
//   place/<area_id>.svg     an area panorama (permit pages, Current Conditions)
//   place/<zone_id>.svg     an overnight zone's camp (permit pages)
//   avatar/<id>.svg         a small portrait, landscape or emblem for each trip-report author and each person
//   index.json              every file with its SHA-256
// Usage, from apps/ridgelog: node dev/build-pictures.cjs [--check]   (--check compares without writing)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const c = require('../src/catalog.cjs');

const pkg = path.resolve(__dirname, '..'), out = path.join(pkg, 'gui/public/pictures');
const read = f => JSON.parse(fs.readFileSync(path.join(pkg, f), 'utf8'));
const seed = read('data/evaluation/seed.json'), clock = read('data/evaluation/clock.json').initial_time;
const people = new Map();
for (const f of ['data/evaluation/binding.json', 'data/evaluation/arjun/binding.json', 'fixtures/binding.json']) for (const p of read(f).people) people.set(p.person_id, p.name);

// ---------- numbers, the same seeded randomness as the page (gui/src/app.js) ----------
function hash(text) { let h = 2166136261; for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0; return h; }
function rng(seedValue) {
  let a = seedValue >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// A ridge line by midpoint displacement: n + 1 heights, n a power of two.
function ridge(rand, n, rough) {
  const ys = new Array(n + 1).fill(0);
  ys[0] = rand(); ys[n] = rand();
  for (let step = n, amp = 0.9; step > 1; step /= 2, amp *= rough)
    for (let i = 0; i < n; i += step) ys[i + step / 2] = (ys[i] + ys[i + step]) / 2 + (rand() - 0.5) * amp;
  return ys;
}
const pick = (rand, xs) => xs[Math.floor(rand() * xs.length) % xs.length];
const f1 = n => String(Math.round(n * 10) / 10);
const esc = s => String(s).replace(/[&<>"]/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch]));
function hex(h, s, l) { // hsl to #rrggbb
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}

// ---------- SVG pieces ----------
const svg = (w, h, title, body) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img"><title>' + esc(title) + '</title>' + body.join('') + '</svg>\n';
const area = (pts, fill, W, H) => '<path d="M0 ' + H + 'L' + pts.map(([x, y]) => f1(x) + ' ' + f1(y)).join('L') + 'L' + W + ' ' + H + 'Z" fill="' + fill + '"/>';
const poly = (pts, fill) => '<path d="M' + pts.map(([x, y]) => f1(x) + ' ' + f1(y)).join('L') + 'Z" fill="' + fill + '"/>';
const line = (pts, stroke, width, extra = '') => '<path d="M' + pts.map(([x, y]) => f1(x) + ' ' + f1(y)).join('L') + '" fill="none" stroke="' + stroke + '" stroke-width="' + width + '" stroke-linecap="round" stroke-linejoin="round"' + extra + '/>';
const circle = (x, y, r, fill) => '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(r) + '" fill="' + fill + '"/>';
const ellipse = (x, y, rx, ry, fill) => '<ellipse cx="' + f1(x) + '" cy="' + f1(y) + '" rx="' + f1(rx) + '" ry="' + f1(ry) + '" fill="' + fill + '"/>';
const rect = (x, y, w, h, fill) => '<rect x="' + f1(x) + '" y="' + f1(y) + '" width="' + f1(w) + '" height="' + f1(h) + '" fill="' + fill + '"/>';
const gradient = (id, stops, vertical = true) => '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="' + (vertical ? 0 : 1) + '" y2="' + (vertical ? 1 : 0) + '">'
  + stops.map(([o, col]) => '<stop offset="' + o + '" stop-color="' + col + '"/>').join('') + '</linearGradient></defs>';
const ridgeLine = (ys, W, base, amp) => ys.map((y, i) => [i / (ys.length - 1) * W, base - y * amp]);

// Scenery by area kind: sky colours, far ranges, near ground, foreground and trees.
const BIOME = {
  wilderness: {skies: [['#8fb4d6', '#dce8ee', '#f8f1dc'], ['#e9b48c', '#f5d9c0', '#fbeedb'], ['#7187b5', '#c6b8cb', '#f4d0a8'], ['#9fc0d8', '#e6eef0', '#eef0e2'],
    ['#5f8fc4', '#a9c8e4', '#e8f0f2'], ['#b9c2c9', '#dde1e3', '#eceeed'], ['#d98f6a', '#efc29a', '#f8e3c4'], ['#4f6f9f', '#8fa9c9', '#d9e3ea']],
    far: ['#bccad5', '#9aaebd', '#7790a0'], snow: true, near: ['#4d6b55', '#56704a', '#466257', '#5d7350', '#3f5e4f'], fore: '#2f4a39', tree: 'conifer', treeFill: '#23392c', water: '#86b4cf'},
  state_park: {skies: [['#9cc3dd', '#dceaf0', '#f5efe0'], ['#f0b98f', '#f7dcc4', '#fbeedd'], ['#a9b9c9', '#dfe5ea', '#eef0ea']],
    far: ['#9aa9b3', '#7f919c'], sea: ['#6f9bb8', '#4f7f9f'], near: ['#7c8f55', '#6f8a4c', '#88955c', '#73864f'], fore: '#56683c', tree: 'cypress', treeFill: '#2e4030', water: '#7fb0c8', cliff: '#a8957a'},
  open_space: {skies: [['#a8c8e0', '#e6eef0', '#f6ecd2'], ['#e8b48a', '#f4d8b8', '#fbf0dc'], ['#b6c7d6', '#ecefe6', '#f3e6c8']],
    far: ['#c9bd96', '#b5a476'], near: ['#a98f52', '#b39a5a', '#9c8a4e', '#b08a4a'], fore: '#8c7440', tree: 'oak', treeFill: '#4f6a3a', water: '#8db9c9'}
};
const biomeOf = areaId => BIOME[seed.areas.find(a => a.area_id === areaId)?.kind] || BIOME.wilderness;

function sky(rand, b, W, H, id, horizon = 0.72) {
  const s = pick(rand, b.skies), sun = rand();
  return [gradient(id, [[0, s[0]], [0.65, s[1]], [1, s[2]]]), '<rect width="' + W + '" height="' + f1(H * horizon) + '" fill="url(#' + id + ')"/>',
    rect(0, H * horizon - 1, W, H * (1 - horizon) + 1, s[2]), sun < 0.75 ? circle(W * (0.08 + rand() * 0.84), H * (0.08 + rand() * 0.2), H * (0.035 + sun * 0.04), '#fffaf0d0') : ''];
}
const nearColour = (rand, b) => Array.isArray(b.near) ? pick(rand, b.near) : b.near;
function trees(rand, b, n, W, H, top, bottom) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const x = rand() * W, h = H * (0.1 + rand() * 0.16), base = H * (top + rand() * (bottom - top)), w = h * 0.36;
    out.push(tree(b, x, base, h, w, rand));
  }
  return out;
}
function tree(b, x, base, h, w, rand) {
  if (b.tree === 'oak') { // a spreading oak: a trunk and a cluster of round crowns
    const parts = [rect(x - w * 0.07, base - h * 0.45, w * 0.14, h * 0.45, '#4a3a28')];
    for (let i = 0; i < 5; i++) parts.push(circle(x + (rand() - 0.5) * w * 1.6, base - h * (0.55 + rand() * 0.3), w * (0.35 + rand() * 0.2), i % 2 ? b.treeFill : '#5d7842'));
    return parts.join('');
  }
  if (b.tree === 'cypress') { // a wind-shaped cypress: a leaning trunk and flat layered crowns
    const lean = (rand() - 0.5) * w * 0.8, parts = [poly([[x - w * 0.05, base], [x + w * 0.05, base], [x + lean + w * 0.04, base - h * 0.7], [x + lean - w * 0.04, base - h * 0.7]], '#3b2f24')];
    for (let i = 0; i < 3; i++) parts.push(ellipse(x + lean + (rand() - 0.5) * w * 0.6, base - h * (0.62 + i * 0.12), w * (0.9 - i * 0.2), h * 0.07, b.treeFill));
    return parts.join('');
  }
  const parts = [];
  for (let tier = 0; tier < 3; tier++) {
    const top = base - h + tier * h * 0.22, bottom = base - h * 0.3 + tier * h * 0.15, half = w * (0.45 + tier * 0.28);
    parts.push(poly([[x, top], [x - half, bottom], [x + half, bottom]], b.treeFill));
  }
  parts.push(rect(x - w * 0.06, base - h * 0.32, w * 0.12, h * 0.32, b.treeFill));
  return parts.join('');
}
// Far ranges, with snow above a ragged snowline on the farthest in the wilderness, and the sea on the coast.
function ranges(rand, b, W, H, fromY = 0.4) {
  const out = [];
  const far = b.sea ? b.far.slice(0, 1) : rand() < 0.35 ? b.far.slice(0, -1) : b.far, rough = 0.45 + rand() * 0.2;
  far.forEach((colour, k) => {
    const ys = ridge(rand, 64, rough), base = H * (fromY + k * 0.075), amp = H * ((b.sea ? 0.12 : b.tree === 'oak' ? 0.14 : 0.18 + rand() * 0.14) - k * 0.04);
    const pts = ridgeLine(ys, W, base, amp);
    out.push(area(pts, colour, W, H));
    if (k === 0 && b.snow) { // the snow is the part of the range above the snowline
      const snow = Math.min(...pts.map(p => p[1])) + amp * 0.32, edge = ridge(rand, 64, 0.7);
      out.push('<clipPath id="far"><path d="M0 ' + H + 'L' + pts.map(([x, y]) => f1(x) + ' ' + f1(y)).join('L') + 'L' + W + ' ' + H + 'Z"/></clipPath>',
        '<g clip-path="url(#far)">' + poly([[0, 0], ...edge.map((e, i) => [i / 64 * W, snow + e * amp * 0.14]), [W, 0]], '#f7f9fbd9') + '</g>');
    }
  });
  // On the coast the far range is a headland across the water, and the sea runs from its foot to the shore.
  if (b.sea) out.push(rect(0, H * (fromY + 0.04), W, H * (0.96 - fromY), b.sea[0]), rect(0, H * (fromY + 0.04), W, H * 0.008, '#dbe8ee'),
    ...[0, 1, 2, 3, 4].map(k => line([[W * ((k * 0.23 + 0.05) % 1), H * (fromY + 0.1 + k * 0.05)], [W * ((k * 0.23 + 0.05) % 1) + W * 0.06, H * (fromY + 0.1 + k * 0.05)]], '#d6e6ee', 2)));
  return out;
}

// ---------- trails ----------
const idx = c.index(seed);
const full = seed.trails.map(t => c.trailFull(idx, seed, t, clock));
function profileOf(trail) {
  const pts = [[0, trail.segments[0].from_junction.elevation_ft]];
  for (const s of trail.segments) {
    if (s.high_point_ft > Math.max(s.from_junction.elevation_ft, s.to_junction.elevation_ft) + 20) pts.push([(s.start_mile + s.end_mile) / 2, s.high_point_ft]);
    pts.push([s.end_mile, s.to_junction.elevation_ft]);
  }
  return pts;
}
function elevationAt(pts, m) {
  const i = Math.max(0, pts.findIndex((p, k) => k > 0 && p[0] >= m) - 1), [a, b] = [pts[i], pts[i + 1] || pts[i]];
  const t = b[0] > a[0] ? (m - a[0]) / (b[0] - a[0]) : 0, s = t * t * (3 - 2 * t);
  return a[1] + (b[1] - a[1]) * s;
}
const mi = n => (Math.round(n * 10) / 10).toLocaleString('en-US') + ' mi', ft = n => Number(n).toLocaleString('en-US') + ' ft';

function landscape(trail) {
  const W = 1480, H = 744, rand = rng(hash(trail.trail_id)), b = biomeOf(trail.area_id), body = [...sky(rand, b, W, H, 's'), ...ranges(rand, b, W, H)];
  // The near ridge is the trail's own profile, from its first mile to its last, across the frame.
  const pts = profileOf(trail), miles = pts.at(-1)[0] || 1, lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1]));
  const span = Math.max(hi - lo, 500), wob = ridge(rand, 128, 0.62);
  const near = wob.map((w, i) => [i / 128 * W, H * 0.8 - (elevationAt(pts, i / 128 * miles) - lo) / span * H * 0.34 - w * H * 0.03]);
  if (b.cliff) body.push(area(near.map(([x, y]) => [x, y + H * 0.05]), b.cliff, W, H));
  body.push(area(near, nearColour(rand, b), W, H));
  if (trail.water_sources.some(w => w.kind === 'lake')) {
    const x = W * (0.12 + rand() * 0.76), y = H * (0.83 + rand() * 0.06);
    body.push(ellipse(x, y, W * 0.16, H * 0.045, b.water));
    for (let k = 0; k < 4; k++) { const yy = y - H * 0.02 + k * H * 0.012, half = W * (0.1 - k * 0.018); body.push(line([[x - half, yy], [x - half + W * 0.05, yy]], '#e6f1f6', 3)); }
  }
  body.push(area(ridge(rand, 32, 0.5).map((y, i) => [i / 32 * W, H * 0.93 - y * H * 0.05]), b.fore, W, H));
  body.push(...trees(rand, b, 3 + Math.floor(rand() * 16), W, H, 0.94, 0.98));
  return svg(W, H, 'Drawing of ' + trail.name + ': its near ridge follows the trail’s elevation profile', body);
}

// A closer view on the trail, from what the trail has: its water, its high point, or the coast. Within a kind the
// shoreline, the trees, the peaks and the side the scene faces all come from the trail's own seed.
function view(trail) {
  const W = 800, H = 400, rand = rng(hash('view:' + trail.trail_id)), b = biomeOf(trail.area_id);
  const water = trail.water_sources.map(w => w.kind), kind = b.sea ? pick(rand, ['cove', 'bluff']) : water.includes('lake') ? 'lake'
    : water.includes('creek') ? 'creek' : water.includes('spring') ? 'meadow' : b.tree === 'oak' ? 'oaks' : 'summit';
  const between = (lo, hi) => lo + rand() * (hi - lo), flip = rand() < 0.5;
  const body = sky(rand, b, W, H, 'v');
  if (kind === 'lake') {
    const shore = H * between(0.5, 0.62);
    body.push(...ranges(rand, b, W, H, between(0.24, 0.34)));
    body.push(rect(0, shore, W, H - shore, b.water), rect(0, shore, W, 3, '#eaf3f7'));
    for (let k = 0; k < 7; k++) { const y = shore + (H - shore) * (0.15 + k * 0.12), x = rand() * W; body.push(line([[x, y], [x + W * between(0.05, 0.13), y]], '#d8e9f1', 2)); }
    if (rand() < 0.55) { const ix = W * between(0.35, 0.7), iy = shore + (H - shore) * 0.25; body.push(ellipse(ix, iy, W * between(0.06, 0.12), H * 0.025, '#5f6b5c'), tree(b, ix, iy, H * 0.2, H * 0.07, rand), tree(b, ix + 18, iy, H * 0.15, H * 0.05, rand)); }
    body.push(area(ridge(rand, 16, 0.5).map((y, i) => [i / 16 * W, H * between(0.92, 0.96) - y * H * 0.06]), pick(rand, ['#7d7f78', '#8a8478', '#6f766c']), W, H));
    for (let k = 0, n = 1 + Math.floor(rand() * 4); k < n; k++) body.push(tree(b, W * (k % 2 ? between(0.82, 0.98) : between(0.02, 0.2)), H * 0.98, H * between(0.35, 0.65), H * between(0.12, 0.22), rand));
  } else if (kind === 'creek') {
    body.push(area(ridgeLine(ridge(rand, 32, 0.6), W, H * between(0.38, 0.5), H * 0.2), b.far[1], W, H));
    const lx = between(0.3, 0.48), rx = between(0.52, 0.7), meet = between(0.55, 0.68);
    body.push(poly([[0, H * between(0.25, 0.45)], [W * lx, H * meet], [0, H]], nearColour(rand, b)), poly([[W, H * between(0.25, 0.45)], [W * rx, H * meet], [W, H]], b.fore));
    const run = [], start = (lx + rx) / 2, wiggle = between(3, 7);
    for (let i = 0; i <= 12; i++) { const t = i / 12; run.push([W * start + Math.sin(t * wiggle) * W * 0.07 * t, H * meet + t * H * (1 - meet)]); }
    body.push(line(run, b.water, between(24, 40)), line(run, '#e8f3f7', 4, ' stroke-dasharray="10 16"'));
    for (let k = 0, n = 5 + Math.floor(rand() * 8); k < n; k++) body.push(ellipse(W * between(0.25, 0.75), H * between(0.7, 0.98), 10 + rand() * 18, 6 + rand() * 8, '#8a8d86'));
    body.push(...trees(rand, b, 3 + Math.floor(rand() * 9), W, H, 0.5, 0.78));
  } else if (kind === 'meadow') {
    body.push(...ranges(rand, b, W, H, between(0.32, 0.44)));
    body.push(area(ridgeLine(ridge(rand, 16, 0.4), W, H * between(0.64, 0.74), H * 0.05), pick(rand, ['#8fae62', '#9bb56a', '#86a85c']), W, H));
    for (let k = 0; k < 40; k++) body.push(circle(rand() * W, H * between(0.76, 0.99), 2.5, pick(rand, ['#f2e6a0', '#e9b3c2', '#ffffff', '#c9b8e6'])));
    body.push(ellipse(W * between(0.2, 0.8), H * between(0.82, 0.9), W * between(0.05, 0.1), H * 0.03, b.water));
    body.push(...trees(rand, b, 3 + Math.floor(rand() * 7), W, H, 0.66, 0.76));
  } else if (kind === 'summit') {
    body.push(...ranges(rand, b, W, H, between(0.5, 0.6)));
    const top = [W * between(0.35, 0.6), H * between(0.32, 0.46)];
    const peak = [[0, H], [W * between(0.05, 0.2), H * between(0.6, 0.75)], top, [top[0] + W * between(0.1, 0.2), top[1] + H * between(0.05, 0.12)], [W * between(0.8, 0.9), H * between(0.65, 0.78)], [W, H * between(0.72, 0.85)], [W, H]];
    body.push(poly(peak, pick(rand, ['#8b8e8a', '#8f8a80', '#7f8784'])), poly([[top[0] - 40, top[1] + 30], top, [top[0] + 50, top[1] + 24], [top[0] + 4, top[1] + 60]], '#a7aaa5'));
    for (let k = 0; k < 4; k++) body.push(ellipse(top[0], top[1] - 6 - k * 9, 14 - k * 3, 6, '#6a6d69')); // a cairn
  } else if (kind === 'oaks') {
    body.push(...ranges(rand, b, W, H, between(0.4, 0.5)));
    body.push(area(ridgeLine(ridge(rand, 16, 0.35), W, H * between(0.68, 0.76), H * 0.12), nearColour(rand, b), W, H));
    const ox = W * between(0.15, 0.85);
    body.push(line([[W * between(0, 0.3), H], [W * between(0.3, 0.45), H * 0.82], [W * between(0.5, 0.7), H * 0.74]], '#c9b58a', 10));
    body.push(tree(b, ox, H * between(0.76, 0.84), H * between(0.4, 0.62), H * between(0.3, 0.45), rand), ...trees(rand, b, 2 + Math.floor(rand() * 5), W, H, 0.7, 0.78));
  } else { // a cove or the bluff, on the coast
    const horizon = H * between(0.38, 0.5);
    body.push(rect(0, horizon, W, H - horizon, b.sea[0]), rect(0, horizon, W, 3, '#e2edf2'));
    for (let k = 0; k < 6; k++) { const y = horizon + (H - horizon) * (0.1 + k * 0.13), x = rand() * W; body.push(line([[x, y], [x + 40 + rand() * 60, y]], '#d6e6ee', 2)); }
    const stack = (x, w, h) => poly([[x - w, horizon + h * 0.9], [x - w * 0.6, horizon - h * 0.2], [x + w * 0.4, horizon - h * 0.1], [x + w, horizon + h * 0.9]], '#8b7a62');
    if (kind === 'cove') {
      const l = between(0.18, 0.32), r = between(0.68, 0.82);
      body.push(poly([[0, horizon - H * 0.04], [W * l, horizon], [W * (l + 0.06), H * 0.72], [W * (l - 0.12), H], [0, H]], b.cliff), poly([[W, horizon - H * 0.08], [W * r, horizon - H * 0.02], [W * (r - 0.06), H * 0.72], [W * (r + 0.1), H], [W, H]], b.cliff));
      body.push(area([[0, H * 0.86], [W * 0.3, H * between(0.76, 0.82)], [W * 0.5, H * between(0.76, 0.81)], [W * 0.7, H * between(0.76, 0.83)], [W, H * 0.86]], '#e8d9b5', W, H));
      for (let k = 0, n = Math.floor(rand() * 3) + 1; k < n; k++) body.push(stack(W * between(l + 0.1, r - 0.1), between(12, 26), H * between(0.12, 0.22)));
    } else {
      const y0 = between(0.5, 0.62), y1 = between(0.62, 0.78);
      if (rand() < 0.6) body.push(stack(W * between(0.2, 0.8), between(10, 22), H * between(0.08, 0.16)));
      body.push(area([[0, H * y0], [W * 0.4, H * (y0 + (y1 - y0) * 0.4)], [W, H * y1]], b.cliff, W, H), area([[0, H * (y0 + 0.03)], [W * 0.4, H * (y0 + (y1 - y0) * 0.4 + 0.03)], [W, H * (y1 + 0.03)]], nearColour(rand, b), W, H));
      body.push(line([[0, H * between(0.8, 0.9)], [W * between(0.35, 0.55), H * (y0 + 0.16)], [W, H * between(0.78, 0.9)]], '#d8c79c', 8));
      for (let k = 0, n = 1 + Math.floor(rand() * 3); k < n; k++) body.push(tree(b, W * between(0.1, 0.9), H * (y0 + 0.12 + k * 0.04), H * between(0.25, 0.4), H * between(0.2, 0.32), rand));
    }
  }
  const label = {lake: 'a lake shore', creek: 'a creek crossing', meadow: 'a spring meadow', summit: 'the high point', oaks: 'oak grassland', cove: 'a cove', bluff: 'the bluff'}[kind];
  const scene = flip ? ['<g transform="translate(' + W + ' 0) scale(-1 1)">', ...body, '</g>'] : body;
  return svg(W, H, 'Drawing of ' + label + ' on ' + trail.name, scene);
}

function profile(trail) {
  const W = 740, H = 364, pts = profileOf(trail), miles = pts.at(-1)[0], lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1]));
  const L = 34, R = W - 34, T = 72, B = H - 62, span = Math.max(hi - lo, 200), x = m => L + m / miles * (R - L), y = e => B - (e - lo) / span * (B - T);
  const body = [rect(0, 0, W, H, '#f7f8f3')];
  for (let k = 0; k <= 3; k++) { const yy = T + (B - T) * k / 3; body.push(line([[L, yy], [R, yy]], '#e1e5dc', 2)); }
  const pl = [];
  for (let i = 0; i <= 160; i++) { const m = i / 160 * miles; pl.push([x(m), y(elevationAt(pts, m))]); }
  body.push(gradient('p', [[0, '#24564a99'], [1, '#24564a14']]), '<path d="M' + L + ' ' + B + 'L' + pl.map(([a, b]) => f1(a) + ' ' + f1(b)).join('L') + 'L' + R + ' ' + B + 'Z" fill="url(#p)"/>');
  body.push(line(pl, '#173a31', 4));
  const font = ' font-family="system-ui, -apple-system, Segoe UI, sans-serif"';
  // The page heads the picture "Elevation"; the picture gives the range and the length.
  body.push('<text x="' + L + '" y="46" font-size="24" font-weight="600" fill="#1d2721"' + font + '>' + esc(ft(lo) + ' – ' + ft(hi)) + '</text>',
    '<text x="' + L + '" y="' + (H - 24) + '" font-size="22" font-weight="500" fill="#4b5650"' + font + '>0 mi</text>',
    '<text x="' + R + '" y="' + (H - 24) + '" font-size="22" font-weight="500" fill="#4b5650" text-anchor="end"' + font + '>' + esc(mi(miles)) + '</text>');
  return svg(W, H, 'Elevation profile of ' + trail.name + ': ' + ft(lo) + ' to ' + ft(hi) + ' over ' + mi(miles), body);
}

// ---------- places: area panoramas and overnight zones ----------
function panorama(a) {
  const W = 1600, H = 600, rand = rng(hash(a.area_id)), b = biomeOf(a.area_id), body = [...sky(rand, b, W, H, 'a'), ...ranges(rand, b, W, H, 0.38)];
  body.push(area(ridgeLine(ridge(rand, 64, 0.55), W, H * 0.78, H * 0.16), nearColour(rand, b), W, H));
  if (b.sea) body.push(poly([[W * 0.8, H * 0.62], [W * 0.805, H * 0.5], [W * 0.815, H * 0.5], [W * 0.82, H * 0.62]], '#f3efe6'), rect(W * 0.802, H * 0.49, W * 0.016, H * 0.02, '#a5231b')); // a light on the point
  if (b.snow) body.push(ellipse(W * (0.3 + rand() * 0.4), H * 0.86, W * 0.12, H * 0.035, b.water));
  body.push(area(ridge(rand, 32, 0.5).map((y, i) => [i / 32 * W, H * 0.93 - y * H * 0.05]), b.fore, W, H));
  body.push(...trees(rand, b, 10 + Math.floor(rand() * 6), W, H, 0.93, 0.98));
  return svg(W, H, 'Drawing of ' + a.name, body);
}
function camp(z) {
  // The scene comes from the zone's name (a meadow, a lake, a granite basin), then its description (forested, slabs).
  const W = 800, H = 400, rand = rng(hash(z.zone_id)), b = biomeOf(z.area_id), name = z.name.toLowerCase(), text = z.description.toLowerCase();
  const body = [...sky(rand, b, W, H, 'z'), ...ranges(rand, b, W, H, 0.3)];
  if (/meadow/.test(name)) body.push(area(ridgeLine(ridge(rand, 16, 0.4), W, H * 0.68, H * 0.05), '#8fae62', W, H));
  else if (!/lake/.test(name) && /granite|slab/.test(name + ' ' + text)) body.push(area(ridgeLine(ridge(rand, 16, 0.5), W, H * 0.66, H * 0.08), '#a9aba4', W, H), poly([[W * 0.1, H], [W * 0.3, H * 0.74], [W * 0.62, H * 0.78], [W * 0.9, H]], '#bfc1ba'));
  else body.push(rect(0, H * 0.58, W, H * 0.42, b.water), rect(0, H * 0.58, W, 3, '#eaf3f7'), area(ridgeLine(ridge(rand, 16, 0.4), W, H * 0.86, H * 0.05), nearColour(rand, b), W, H));
  if (/forest|trees/.test(text)) body.push(...trees(rand, b, 12, W, H, 0.6, 0.72));
  else body.push(...trees(rand, b, 4, W, H, 0.62, 0.7));
  const tx = W * (0.35 + rand() * 0.3), ty = H * 0.9, hue = Math.floor(rand() * 50);
  body.push(poly([[tx - 46, ty], [tx, ty - 52], [tx + 46, ty]], hex(hue, 75, 52)), poly([[tx - 10, ty], [tx, ty - 34], [tx + 10, ty]], '#3b2a1c'));
  return svg(W, H, 'Drawing of the ' + z.name + ' camp', body);
}

// ---------- avatars: the same kinds and colours as the page's drawn fallback (face() in gui/src/app.js) ----------
function avatar(id, name) {
  const h = hash(id), hue = h % 360, other = (hue + 40 + (h >>> 9) % 140) % 360, kind = (h >>> 3) % 4;
  const A = hex(hue, 45, 62), B = hex(other, 38, 30), C = hex((hue + 180) % 360, 55, 88), S = 96, body = ['<clipPath id="r"><circle cx="48" cy="48" r="48"/></clipPath><g clip-path="url(#r)">'];
  if (kind === 0) body.push(gradient('g', [[0, C], [1, A]]), rect(0, 0, S, S, 'url(#g)'), circle(48, 34, 16, B), ellipse(48, 96, 36, 30, B));
  else if (kind === 1) body.push(gradient('g', [[0, A], [1, C]]), rect(0, 0, S, S, 'url(#g)'), circle(66, 26, 13, '#fff8e6'), ellipse(48, 112, 72, 52, B));
  else if (kind === 2) body.push(rect(0, 0, S, S, B), '<circle cx="48" cy="48" r="23" fill="none" stroke="' + C + '" stroke-width="10"/>', circle(48, 48, 6, A));
  else body.push(rect(0, 0, S, S, A), circle(22, 18, 30, C + '99'), circle(55, 35, 14, B), ellipse(56, 92, 33, 28, B));
  body.push('</g>');
  return svg(S, S, 'Picture of ' + name, body);
}

// ---------- write ----------
const files = new Map();
for (const t of full) { files.set('trail/' + t.trail_id + '.svg', landscape(t)); files.set('view/' + t.trail_id + '.svg', view(t)); files.set('profile/' + t.trail_id + '.svg', profile(t)); }
for (const a of seed.areas) files.set('place/' + a.area_id + '.svg', panorama(a));
for (const z of seed.zones) files.set('place/' + z.zone_id + '.svg', camp(z));
for (const m of seed.members) files.set('avatar/' + m.member_id + '.svg', avatar(m.member_id, m.display_name));
for (const [id, name] of people) files.set('avatar/' + id + '.svg', avatar(id, name));
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const sorted = [...files.keys()].sort();
const index = {generator: 'dev/build-pictures.cjs', format: 'image/svg+xml',
  provenance: 'Original drawings made by the generator from Ridgelog\'s synthetic records, under the App licence (MIT). Nothing is downloaded or copied.',
  counts: {trails: full.length, views: full.length, profiles: full.length, areas: seed.areas.length, zones: seed.zones.length, avatars: seed.members.length + people.size},
  files: Object.fromEntries(sorted.map(f => [f, sha(files.get(f))]))};
files.set('index.json', JSON.stringify(index, null, 1) + '\n');

const check = process.argv.includes('--check');
const existing = [];
(function walk(dir) { if (!fs.existsSync(dir)) return; for (const e of fs.readdirSync(dir, {withFileTypes: true})) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else existing.push(path.relative(out, p)); } })(out);
const differs = [...files].filter(([f, s]) => !fs.existsSync(path.join(out, f)) || fs.readFileSync(path.join(out, f), 'utf8') !== s).map(([f]) => f);
const stale = existing.filter(f => !files.has(f));
if (check) {
  console.log((differs.length || stale.length ? 'DIFFERS' : 'byte-identical') + ': ' + files.size + ' files' + (differs.length ? '; changed ' + differs.slice(0, 5).join(', ') : '') + (stale.length ? '; stale ' + stale.slice(0, 5).join(', ') : ''));
  process.exitCode = differs.length || stale.length ? 1 : 0;
} else {
  for (const f of stale) fs.unlinkSync(path.join(out, f));
  for (const [f, s] of files) { fs.mkdirSync(path.dirname(path.join(out, f)), {recursive: true}); fs.writeFileSync(path.join(out, f), s); }
  const bytes = [...files.values()].reduce((n, s) => n + Buffer.byteLength(s), 0);
  console.log('wrote ' + files.size + ' files, ' + bytes + ' bytes, to gui/public/pictures');
}
