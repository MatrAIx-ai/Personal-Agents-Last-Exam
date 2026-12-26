'use strict';
// Lossless re-encoding of the sequence screenshots, with Node's zlib only. Chromium writes its PNGs with per-row
// prediction filters and a fast deflate; flat UI screenshots compress about a fifth smaller with no filter and
// deflate level 9. The pixels are unchanged: decode(optimize(png)) equals decode(png). zlib output is
// deterministic for a given zlib build, so the same Docker image writes the same bytes.
const zlib = require('node:zlib');

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CHANNELS = {0: 1, 2: 3, 4: 2, 6: 4};   // grey, RGB, grey+alpha, RGBA (8-bit only)

const CRC_TABLE = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

// The image's header and its raw pixel rows (filters undone), or null for a PNG this module does not handle
// (palette, 16-bit or interlaced), which is then kept as it is.
function decode(png) {
  if (!png.subarray(0, 8).equals(SIGNATURE)) return null;
  let p = 8, ihdr = null;
  const idat = [];
  while (p + 8 <= png.length) {
    const len = png.readUInt32BE(p), type = png.toString('latin1', p + 4, p + 8), data = png.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') ihdr = {width: data.readUInt32BE(0), height: data.readUInt32BE(4), depth: data[8], color: data[9], interlace: data[12], raw: Buffer.from(data)};
    else if (type === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  if (!ihdr || ihdr.depth !== 8 || ihdr.interlace !== 0 || !CHANNELS[ihdr.color]) return null;
  const bpp = CHANNELS[ihdr.color], stride = ihdr.width * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const px = Buffer.alloc(stride * ihdr.height);
  for (let y = 0; y < ihdr.height; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, row = y * stride, up = row - stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? px[row + i - bpp] : 0, b = y ? px[up + i] : 0, c = y && i >= bpp ? px[up + i - bpp] : 0;
      let v = raw[src + i];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[row + i] = v & 0xff;
    }
  }
  return {ihdr, stride, px};
}

// The same picture, re-encoded: unfiltered rows, deflate level 9. Returns the smaller of the two files.
function optimize(png) {
  const img = decode(png);
  if (!img) return png;
  const {ihdr, stride, px} = img;
  const rows = Buffer.alloc((stride + 1) * ihdr.height);
  for (let y = 0; y < ihdr.height; y++) px.copy(rows, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  const out = Buffer.concat([SIGNATURE, chunk('IHDR', ihdr.raw),
    chunk('IDAT', zlib.deflateSync(rows, {level: 9, memLevel: 9})), chunk('IEND', Buffer.alloc(0))]);
  return out.length < png.length ? out : png;
}

module.exports = {optimize, decode};
