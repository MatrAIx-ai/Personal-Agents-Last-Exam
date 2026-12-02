'use strict';
// The pictures the class schedule shows beside each class: one per department,
// as the reference site shows one per subject, and four spares for a department
// this list does not know. They are drawn here, from nothing but the
// department's name: no photograph, no downloaded file, no third-party
// material. The same name always gives the same picture. The script also draws
// the site's icon.
//
//   node dev/generate-artwork.cjs            write gui/site/art/*.png and gui/site/favicon.ico
//   node dev/generate-artwork.cjs --check    fail if a committed file shows a different picture
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const out = path.resolve(__dirname, '../gui/site/art');
const W = 308, H = 230; // shown at 154 by 115, so twice that for sharp screens

// Every department a packaged seed names. Two hues and a motif each, chosen to
// suit the subject and to keep neighbours in a listing apart.
const DEPARTMENTS = [
  ['Biology', 128, 78, 'cells'],
  ['Chemistry', 176, 262, 'lattice'],
  ['Computer Science', 214, 286, 'grid'],
  ['Economics', 36, 12, 'bars'],
  ['English', 24, 340, 'lines'],
  ['History', 28, 52, 'arches'],
  ['Mathematics', 258, 198, 'waves'],
  ['Music', 318, 268, 'rings'],
  ['Philosophy', 196, 232, 'rays'],
  ['Physics', 232, 186, 'orbits'],
  ['Psychology', 292, 332, 'ripples'],
  ['Statistics', 162, 204, 'dots']
];
const SPARES = [['Spare 1', 204, 172, 'waves'], ['Spare 2', 48, 20, 'rings'], ['Spare 3', 268, 304, 'rays'], ['Spare 4', 142, 104, 'grid']];
const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// A small repeatable random source, seeded from the name.
function random(name) {
  let s = 2166136261;
  for (const ch of name) s = Math.imul(s ^ ch.charCodeAt(0), 16777619) >>> 0;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function hsl(h, s, l) {
  const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}
const clamp = v => Math.max(0, Math.min(1, v));
const smooth = (edge, d) => clamp(0.5 - d / edge); // 1 inside a shape, 0 outside, soft over `edge` pixels

function draw([name, hueA, hueB, motif]) {
  const rnd = random(name), px = new Float32Array(W * H * 3);
  const top = hsl(hueA, 0.62, 0.3), bottom = hsl(hueB, 0.58, 0.52), light = hsl(hueB, 0.7, 0.86), warm = hsl((hueA + 40) % 360, 0.85, 0.66);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = clamp((y / H) * 0.8 + (x / W) * 0.35), i = (y * W + x) * 3;
    for (let c = 0; c < 3; c++) px[i + c] = top[c] + (bottom[c] - top[c]) * t;
  }
  // Paint one colour over the picture where `cover(x, y)` says, between 0 and 1.
  const paint = (colour, strength, cover) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const a = cover(x, y) * strength;
      if (a <= 0) continue;
      const i = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) px[i + c] += (colour[c] - px[i + c]) * a;
    }
  };
  const ring = (cx, cy, r, w) => (x, y) => smooth(1.5, Math.abs(Math.hypot(x - cx, y - cy) - r) - w / 2);
  const disc = (cx, cy, r) => (x, y) => smooth(1.5, Math.hypot(x - cx, y - cy) - r);
  const segment = (x1, y1, x2, y2, w) => (x, y) => {
    const dx = x2 - x1, dy = y2 - y1, t = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy));
    return smooth(1.5, Math.hypot(x - x1 - t * dx, y - y1 - t * dy) - w / 2);
  };
  const box = (x1, y1, x2, y2) => (x, y) => smooth(1.5, Math.max(x1 - x, x - x2, y1 - y, y - y2));
  if (motif === 'rings' || motif === 'ripples') {
    const cx = W * (0.3 + rnd() * 0.4), cy = H * (motif === 'ripples' ? 0.55 : 1.05);
    for (let k = 1; k <= 9; k++) paint(k % 3 ? light : warm, 0.5 - k * 0.035, ring(cx, cy, k * (motif === 'ripples' ? 19 : 27), motif === 'ripples' ? 3 : 7));
  } else if (motif === 'waves') {
    for (let k = 0; k < 7; k++) {
      const base = H * (0.2 + k * 0.12), amp = 10 + rnd() * 16, len = 60 + rnd() * 70, shift = rnd() * 6.28;
      paint(k % 2 ? warm : light, 0.55, (x, y) => smooth(1.5, Math.abs(y - base - amp * Math.sin(x / len * 6.28 + shift)) - 1.6));
    }
  } else if (motif === 'grid' || motif === 'lattice') {
    const step = motif === 'grid' ? 44 : 52, nodes = [];
    for (let gy = -1; gy * step < H + step; gy++) for (let gx = -1; gx * step < W + step; gx++) {
      const x = gx * step + (motif === 'lattice' && gy % 2 ? step / 2 : 0) + (rnd() - 0.5) * 8, y = gy * step * (motif === 'lattice' ? 0.86 : 1) + (rnd() - 0.5) * 8;
      nodes.push([x, y, rnd()]);
    }
    for (const [x, y, r] of nodes) for (const [u, v] of nodes) {
      const d = Math.hypot(x - u, y - v);
      if (d > 4 && d < step * 1.25 && (x < u || (x === u && y < v)) && r > 0.25) paint(light, 0.42, segment(x, y, u, v, 1.6));
    }
    for (const [x, y, r] of nodes) paint(r > 0.7 ? warm : light, 0.9, disc(x, y, r > 0.7 ? 6 : 3.6));
  } else if (motif === 'rays') {
    const cx = W * (0.2 + rnd() * 0.6), cy = H * 1.15;
    for (let k = 0; k < 15; k++) {
      const a = Math.PI * (1.08 + k * 0.06), len = 190 + rnd() * 130;
      paint(k % 4 === 1 ? warm : light, 0.4, segment(cx, cy, cx + Math.cos(a) * len, cy + Math.sin(a) * len, 2 + rnd() * 5));
    }
    paint(warm, 0.75, disc(cx, cy, 34));
  } else if (motif === 'bars') {
    let level = 0.3;
    for (let k = 0; k < 9; k++) {
      level = clamp(level + (rnd() - 0.35) * 0.22);
      const x = 22 + k * 30, h = 24 + level * 150;
      paint(k % 3 === 2 ? warm : light, 0.6, box(x, H - 18 - h, x + 20, H - 18));
    }
    paint(light, 0.7, box(14, H - 18, W - 14, H - 15));
  } else if (motif === 'lines') {
    for (let k = 0; k < 11; k++) {
      const y = 26 + k * 17, x1 = 28 + (k % 4 === 0 ? 22 : 0), x2 = W - 30 - rnd() * (k % 4 === 3 ? 150 : 40);
      paint(k % 4 === 0 ? warm : light, 0.6, box(x1, y, x2, y + 5));
    }
  } else if (motif === 'arches') {
    for (let k = 0; k < 4; k++) {
      const cx = 46 + k * 72, cy = H * 0.62, r = 30;
      paint(light, 0.6, (x, y) => (y <= cy ? ring(cx, cy, r, 7)(x, y) : Math.max(box(cx - r - 3.5, cy, cx - r + 3.5, H - 22)(x, y), box(cx + r - 3.5, cy, cx + r + 3.5, H - 22)(x, y))));
    }
    paint(warm, 0.7, box(10, H - 22, W - 10, H - 15));
    paint(light, 0.6, box(10, 34, W - 10, 40));
  } else if (motif === 'orbits') {
    const cx = W * 0.5, cy = H * 0.5;
    for (let k = 0; k < 4; k++) {
      const a = k * 0.8 + rnd(), rx = 60 + k * 26, ry = 20 + k * 11, ca = Math.cos(a), sa = Math.sin(a);
      paint(light, 0.55, (x, y) => { const u = ((x - cx) * ca + (y - cy) * sa) / rx, v = (-(x - cx) * sa + (y - cy) * ca) / ry; return smooth(0.05, Math.abs(Math.hypot(u, v) - 1) - 0.022); });
      const t = rnd() * 6.28, bx = cx + rx * Math.cos(t) * ca - ry * Math.sin(t) * sa, by = cy + rx * Math.cos(t) * sa + ry * Math.sin(t) * ca;
      paint(warm, 0.95, disc(bx, by, 5));
    }
    paint(warm, 0.9, disc(cx, cy, 13));
  } else if (motif === 'cells') {
    for (let k = 0; k < 16; k++) {
      const x = rnd() * W, y = rnd() * H, r = 14 + rnd() * 26;
      paint(light, 0.3, disc(x, y, r));
      paint(light, 0.55, ring(x, y, r, 2.4));
      paint(warm, 0.8, disc(x + (rnd() - 0.5) * r * 0.6, y + (rnd() - 0.5) * r * 0.6, r * 0.24));
    }
  } else if (motif === 'dots') {
    for (let k = 0; k < 70; k++) {
      const x = 16 + rnd() * (W - 32), y = H - 20 - (x / W) * (H - 60) + (rnd() - 0.5) * 70;
      paint(k % 6 === 0 ? warm : light, 0.8, disc(x, y, 2.6 + rnd() * 2.4));
    }
    paint(warm, 0.55, segment(12, H - 24, W - 12, 34, 2.4));
  }
  return px;
}

// A PNG file, 8-bit RGB, from the picture.
const CRC = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc(buffer) { let c = 0xffffffff; for (const b of buffer) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const head = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type, 'ascii'), data]), tail = Buffer.alloc(4);
  head.writeUInt32BE(data.length); tail.writeUInt32BE(crc(body));
  return Buffer.concat([head, body, tail]);
}
function png(px, width = W, height = H) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const at = y * (width * 3 + 1);
    raw[at] = 0;
    for (let i = 0; i < width * 3; i++) raw[at + 1 + i] = Math.round(clamp(px[y * width * 3 + i]) * 255);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))]);
}

// The picture a PNG file of this kind holds: its size and its rows of pixels. Two Node.js versions compress the
// same picture to different bytes, so a committed file is compared by what it shows, not by its bytes.
function shown(file) {
  const parts = [];
  let width = 0, height = 0;
  for (let at = 8; at < file.length;) {
    const length = file.readUInt32BE(at), type = file.toString('ascii', at + 4, at + 8), data = file.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); }
    if (type === 'IDAT') parts.push(data);
    at += 12 + length;
  }
  return {width, height, rows: zlib.inflateSync(Buffer.concat(parts))};
}
const same = (a, b) => a.width === b.width && a.height === b.height && a.rows.equals(b.rows);

// The site's icon, 64 by 64: a letter L in the banner's colour over a rule, as an .ico file that holds one PNG.
// A browser asks for an icon whether or not a page names one, so the page has one to give.
const ICON = 22; // the length of an .ico header for one picture
function icon() {
  const size = 64, px = new Float32Array(size * size * 3), deep = [0x4a / 255, 0x1c / 255, 0x2c / 255], rule = [0xf0 / 255, 0xb4 / 255, 0x29 / 255], white = [1, 1, 1];
  const fill = (colour, x1, y1, x2, y2) => { for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) px.set(colour, (y * size + x) * 3); };
  fill(deep, 0, 0, size, size);
  fill(white, 19, 11, 29, 45);
  fill(white, 19, 36, 46, 45);
  fill(rule, 10, 51, 54, 55);
  const picture = png(px, size, size), head = Buffer.alloc(ICON);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); head[6] = size; head[7] = size;
  head.writeUInt16LE(1, 10); head.writeUInt16LE(24, 12); head.writeUInt32LE(picture.length, 14); head.writeUInt32LE(ICON, 18);
  return Buffer.concat([head, picture]);
}

const art = [...DEPARTMENTS, ...SPARES].map(spec => [slug(spec[0]) + '.png', png(draw(spec))]);
// Every file this script owns: where it is, its bytes, and how many bytes come before the PNG in it.
const files = [...art.map(([name, bytes]) => [path.join(out, name), bytes, 0]), [path.join(out, '..', 'favicon.ico'), icon(), ICON]];
const label = file => path.relative(path.join(out, '..'), file);
if (process.argv.includes('--check')) {
  const stale = files.filter(([file, bytes, skip]) => {
    if (!fs.existsSync(file)) return true;
    try { return !same(shown(fs.readFileSync(file).subarray(skip)), shown(bytes.subarray(skip))); } catch { return true; }
  }).map(([file]) => label(file));
  const extra = fs.existsSync(out) ? fs.readdirSync(out).filter(name => !art.some(([f]) => f === name)).map(name => 'art/' + name) : [];
  if (stale.length || extra.length) { console.error('gui/site is out of date: ' + [...stale, ...extra].join(', ') + '. Run node dev/generate-artwork.cjs'); process.exit(1); }
  console.log('gui/site: ' + art.length + ' pictures and the icon match');
} else {
  fs.mkdirSync(out, {recursive: true});
  for (const [file, bytes] of files) fs.writeFileSync(file, bytes);
  console.log('wrote ' + art.length + ' pictures to gui/site/art and gui/site/favicon.ico (' + files.reduce((sum, [, b]) => sum + b.length, 0) + ' bytes)');
}
module.exports = {departments: DEPARTMENTS.map(d => slug(d[0])), spares: SPARES.map(d => slug(d[0])), slug};
