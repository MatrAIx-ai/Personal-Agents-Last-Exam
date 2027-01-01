'use strict';
// Draws the smoke fixture's schematic map, gui/web/img/map.png. The fixture's metro is invented, so it
// has no streets to draw. The picture is the same on every run.
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const dir = path.join(__dirname, '..'), outDir = path.join(dir, 'gui/web/img');
const W = 1200, H = 900;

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

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'map.png'), png(drawMap()));
console.log('Wrote gui/web/img/map.png.');
