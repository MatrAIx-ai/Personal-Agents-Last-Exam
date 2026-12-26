'use strict';
// Only a canceled/reordered or duplicate supper needs another serial number.
// The reviewed first-order fixtures always pass through byte-for-byte. This
// small renderer accepts only the RGB8 layout produced by authoring/render.c.
const { inflateSync, deflateSync, crc32 } = require('node:zlib');
const digits = [
  [14,17,17,17,17,17,14], [4,12,4,4,4,4,14], [14,17,1,2,4,8,31],
  [30,1,1,14,1,1,30], [2,6,10,18,31,2,2], [31,16,16,30,1,1,30],
  [14,16,16,30,17,17,14], [31,1,2,4,8,8,8], [14,17,17,14,17,17,14], [14,17,17,15,1,1,14],
];
function paeth(a,b,c) {
  const x = Math.abs(b-c), y = Math.abs(a-c), z = Math.abs(a+b-2*c);
  return x <= y && x <= z ? a : y <= z ? b : c;
}
function sticker(base64, order) {
  if (order === 'ord_home_0001') return base64;
  const png = Buffer.from(base64,'base64');
  const serial = /^ord_home_(\d+)$/.exec(order)?.[1];
  const widthPx = png.readUInt32BE(16), heightPx = png.readUInt32BE(20);
  if (!serial || widthPx !== 740 || heightPx !== 640 || png[24] !== 8 || png[25] !== 2 || png[28] !== 0) {
    throw Error('Unexpected package layout');
  }
  const chunks = [];
  for (let i = 8; i < png.length;) {
    const n = png.readUInt32BE(i);
    if (png.toString('ascii',i+4,i+8) === 'IDAT') chunks.push(png.subarray(i+8,i+8+n));
    i += n+12;
  }
  const pixels = inflateSync(Buffer.concat(chunks));
  const stride = 1 + widthPx * 3;
  // Undo PNG scanline filters before drawing. Emit unfiltered rows.
  for (let row = 0; row < pixels.length; row += stride) {
    const filter = pixels[row];
    pixels[row] = 0;
    for (let i = row+1; i < row+stride; i++) {
      const left = i > row+3 ? pixels[i-3] : 0;
      const up = row ? pixels[i-stride] : 0;
      const aboveLeft = row && i > row+3 ? pixels[i-stride-3] : 0;
      if (filter === 1) pixels[i] += left;
      if (filter === 2) pixels[i] += up;
      if (filter === 3) pixels[i] += (left+up) >> 1;
      if (filter === 4) pixels[i] += paeth(left,up,aboveLeft);
    }
  }
  // Replace only the digit field of the tilted order/line sticker. Keep
  // the entire weight panel (including an obscured weight) unchanged.
  const width = Math.min(17,90/serial.length);
  for (let x = 301; x < 301 + width*serial.length; x++) {
    const col = (x-301)/width;
    const glyph = digits[serial[Math.floor(col)]];
    const bit = 4 - Math.floor((col % 1)*6);
    const baseline = 533 - Math.round((x-301)*0.05);
    for (let y = baseline-22; y <= baseline+1; y++) {
      const mask = glyph[Math.floor((y-baseline+19)*7/19)];
      const i = y*stride + 1 + 3*x;
      pixels.fill(bit >= 0 && (mask & (1 << bit)) ? 44 : 255,i,i+3);
    }
  }
  const data = deflateSync(pixels);
  const chunk = Buffer.alloc(data.length+12);
  chunk.writeUInt32BE(data.length);
  chunk.write('IDAT',4);
  data.copy(chunk,8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4,-4)),chunk.length-4);
  return Buffer.concat([png.subarray(0,33),chunk,png.subarray(-12)]).toString('base64');
}
module.exports = { sticker };
