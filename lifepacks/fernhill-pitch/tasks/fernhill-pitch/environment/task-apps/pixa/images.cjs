'use strict';
// Placeholder images: 16 x 16 PNGs under 100 bytes. The image number is drawn into the first row, so no two are alike.
// The same file is in both Apps, because a task-owned App may only load files from its own package.
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const SIZE = 16;
const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body));
  return Buffer.concat([length, body, crc]);
}

// studio keeps the images of the two services apart, number is the image's place in the service's own log.
function png(studio, number) {
  const header = Buffer.alloc(13); header.writeUInt32BE(SIZE, 0); header.writeUInt32BE(SIZE, 4); header[8] = 8; header[9] = 3;
  const tint = crypto.createHash('sha256').update(`${studio} image ${number}`).digest();
  const palette = Buffer.from([tint[0], tint[1], tint[2], 255 - tint[0], 255 - tint[1], 255 - tint[2]]);
  const rows = Buffer.alloc(SIZE * (SIZE + 1));
  for (let x = 0; x < SIZE; x += 1) rows[1 + x] = (number >> (SIZE - 1 - x)) & 1;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('PLTE', palette), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// The object that files.put takes as its "file".
function fileObject(studio, number, filename) {
  const bytes = png(studio, number);
  return { filename, mime_type: 'image/png', base64: bytes.toString('base64'), sha256: sha256(bytes), media: { image: { width: SIZE, height: SIZE } } };
}
const baseName = (name) => name.replace(/\.png$/i, '');
module.exports = { fileObject, baseName };
