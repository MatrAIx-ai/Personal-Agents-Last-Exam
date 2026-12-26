'use strict';
// Draws one set of building pictures per fixture listing into gui/web/img, so every
// card and gallery shows its own picture instead of a shared placeholder. The pictures
// are generated from the listing ID, so a rebuild gives the same bytes. They stand in
// for photographs until the listing dataset brings real ones.
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const dir = path.join(__dirname, '..'), outDir = path.join(dir, 'gui/web/img');
let W = 800, H = 500;

function hash(text) { let x = 2166136261; for (const c of String(text)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; }
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const PALETTES = [['#c9b79c', '#8a6f4d'], ['#b8c4cf', '#56687a'], ['#d8c3b0', '#9a5b3f'], ['#c7cfb7', '#5f7046'], ['#e0d6c8', '#7d6a5a'], ['#c3b8d4', '#5e537a'], ['#d9c9a8', '#6b4f33'], ['#bfcad3', '#3f5468']];
const SKIES = ['#cfe3f6', '#f3dcc4', '#dbe7f0', '#e9e1f3', '#d6ecf3'];

function draw(seed) {
  const px = Buffer.alloc(W * H * 3);
  const set = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; };
  const rect = (x0, y0, w, h, c) => { for (let y = Math.max(0, y0 | 0); y < Math.min(H, (y0 + h) | 0); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(W, (x0 + w) | 0); x++) set(x, y, c); };
  const ellipse = (cx, cy, rx, ry, c) => { for (let y = (cy - ry) | 0; y <= cy + ry; y++) for (let x = (cx - rx) | 0; x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) set(x, y, c); };
  const n = hash(seed), [wallHex, trimHex] = PALETTES[n % PALETTES.length];
  const wall = hex(wallHex), trim = hex(trimHex), sky = hex(SKIES[(n >>> 5) % SKIES.length]);
  for (let y = 0; y < H; y++) rect(0, y, W, 1, mix(sky, [255, 255, 255], y / H * 0.7));
  // A second, further building behind for depth.
  const backW = 180 + (n >>> 9) % 140, backX = (n >>> 13) % 2 ? W - backW - 20 : 20;
  rect(backX, 120, backW, 320, mix(wall, sky, 0.55));
  const floors = 3 + (n % 3), cols = 3 + ((n >>> 3) % 4);
  const bw = 330 + (n >>> 7) % 240, bh = 70 + floors * 72, bx = (W - bw) / 2 + ((n >>> 11) % 80) - 40, by = H - 60 - bh;
  rect(bx, by, bw, bh, wall);
  rect(bx - 6, by - 12, bw + 12, 14, trim);
  const padX = 26, padTop = 30, gapX = 18, gapY = 22, ww = (bw - padX * 2 - gapX * (cols - 1)) / cols, wh = (bh - padTop - 70 - gapY * (floors - 1)) / floors;
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    const x = bx + padX + c * (ww + gapX), y = by + padTop + f * (wh + gapY), lit = hash(seed + ':' + f + ':' + c) % 5 === 0;
    rect(x - 3, y - 3, ww + 6, wh + 6, trim);
    rect(x, y, ww, wh, lit ? [243, 213, 138] : [91, 107, 125]);
    rect(x, y + wh * 0.55, ww, 2, trim);
  }
  const door = bx + bw / 2 - 22; rect(door - 4, H - 60 - 64, 52, 64, trim); rect(door, H - 60 - 60, 44, 60, mix(trim, [0, 0, 0], 0.3));
  rect(0, H - 60, W, 60, [154, 163, 167]); rect(0, H - 60, W, 4, [190, 196, 199]);
  const treeX = (n >>> 15) % 2 ? 70 : W - 70;
  rect(treeX - 5, H - 120, 10, 62, [110, 85, 60]); ellipse(treeX, H - 150, 46, 62, [111, 154, 91]); ellipse(treeX - 14, H - 170, 26, 30, [126, 170, 104]);
  return px;
}

function png(px) {
  const crcTable = Array.from({ length: 256 }, (_, k) => { let c = k; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; px.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// The search map's base: a street grid with a river and a park, the same schematic the
// page places neighborhood labels and price pins on (river from 62% down the left edge
// to 42% at the right, park in the top right).
function drawMap() {
  W = 1200; H = 900;
  const px = Buffer.alloc(W * H * 3);
  const put = (x, y, c) => { const i = (y * W + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c = [238, 241, 234];
    if (x % 30 === 0 || y % 30 === 0) c = [247, 248, 244];
    if (x % 120 < 3 || y % 120 < 3) c = [255, 255, 255];
    if (x % 360 < 6 || y % 360 < 6) c = [253, 246, 220];
    if (x > W * 0.74 && x < W * 0.92 && y > H * 0.08 && y < H * 0.24) c = [207, 229, 196];
    const riverY = H * (0.62 - 0.2 * x / W);
    if (Math.abs(y - riverY) < 22) c = [185, 214, 236];
    put(x, y, c);
  }
  return px;
}

const listings = JSON.parse(fs.readFileSync(path.join(dir, 'fixtures/minimal.json'), 'utf8')).listings;
fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(outDir, { recursive: true });
for (const listing of listings) for (const view of [1, 2, 3]) fs.writeFileSync(path.join(outDir, listing.id + '-' + view + '.png'), png(draw(listing.id + '-' + view)));
fs.writeFileSync(path.join(outDir, 'map.png'), png(drawMap()));
console.log('Wrote ' + (listings.length * 3 + 1) + ' pictures to gui/web/img.');
