'use strict';
// Small synthetic documents: one-page PDF letters and receipts, 1-bit PNG
// pictures of a receipt, and UTF-8 text. The same text always gives the same
// bytes. PNG data uses uncompressed deflate blocks, because compressed output
// can differ between the zlib versions that Node releases bundle.
const crypto = require('node:crypto');

const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function text(lines) {
  return Buffer.from(lines.join('\n') + '\n', 'utf8');
}

function pdf(lines) {
  const escape = line => line.replace(/[\\()]/g, ch => '\\' + ch);
  const stream = 'BT /F1 10 Tf 14 TL 36 360 Td ' + lines.map(line => '(' + escape(line) + ') Tj T*').join(' ') + ' ET';
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 360 400] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '<< /Length ' + Buffer.byteLength(stream) + ' >>\nstream\n' + stream + '\nendstream'];
  let out = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => { const at = Buffer.byteLength(out); out += (i + 1) + ' 0 obj\n' + body + '\nendobj\n'; return at; });
  const xref = Buffer.byteLength(out);
  out += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n' + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(out, 'latin1');
}

const CRC = Array.from({length:256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (const b of bytes) c = CRC[(c ^ b) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const head = Buffer.alloc(4), tail = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  head.writeUInt32BE(data.length);
  tail.writeUInt32BE(crc32(body));
  return Buffer.concat([head, body, tail]);
}
function stored(raw) {
  const parts = [Buffer.from([0x78, 0x01])];
  for (let i = 0; i < raw.length || i === 0; i += 65535) {
    const block = raw.subarray(i, i + 65535), head = Buffer.alloc(5);
    head[0] = i + 65535 >= raw.length ? 1 : 0;
    head.writeUInt16LE(block.length, 1);
    head.writeUInt16LE(~block.length & 0xFFFF, 3);
    parts.push(head, block);
  }
  let a = 1, b = 0;
  for (const byte of raw) { a = (a + byte) % 65521; b = (b + a) % 65521; }
  const adler = Buffer.alloc(4);
  adler.writeUInt32BE(((b << 16) | a) >>> 0);
  return Buffer.concat([...parts, adler]);
}
// A white slip with dark bars of different lengths standing for printed lines; the label decides the bars.
function png(label, width = 160, height = 220) {
  const seed = crypto.createHash('sha256').update(label).digest(), rowBytes = Math.ceil(width / 8), raw = Buffer.alloc((rowBytes + 1) * height);
  for (let y = 0; y < height; y++) {
    const line = Math.floor((y - 12) / 9), inBar = y >= 12 && (y - 12) % 9 < 5 && line < 22;
    const end = inBar ? 12 + Math.floor(seed[line % seed.length] / 255 * (width - 36)) : 0;
    raw[y * (rowBytes + 1)] = 0;
    for (let x = 0; x < width; x++) {
      const dark = inBar && x >= 12 && x < end;
      if (!dark) raw[y * (rowBytes + 1) + 1 + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 1;
  return {bytes:Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', stored(raw)), chunk('IEND', Buffer.alloc(0))]),
    media:{image:{width, height}}};
}

// The bytes of one document from its file name and lines: the extension decides the format.
function build(filename, lines) {
  if (filename.endsWith('.pdf')) return {mime_type:'application/pdf', bytes:pdf(lines), media:{}};
  if (filename.endsWith('.png')) { const image = png(filename + '\n' + lines.join('\n')); return {mime_type:'image/png', ...image}; }
  return {mime_type:'text/plain', bytes:text(lines), media:{}};
}
// Core's file identity: the same App, account, parent, name and bytes give the same asset ID.
const assetId = (account, objectType, objectId, filename, sha) => 'att-' + crypto.createHash('sha256')
  .update(JSON.stringify(['tripmend', account, objectType, objectId, filename, sha])).digest('hex').slice(0, 40);
function descriptor({asset_id, dataset_id, source_id, account_id, object_type, object_id, path, mime_type, bytes, media}) {
  return {schema_version:'pale.asset-descriptor.v1', asset_id, scope:{level:'package', app_id:'tripmend'}, roles:['content.attachment'],
    subjects:[{app_id:'tripmend', account_id, object_type, object_id}], mime_type, availability:{status:'ready'},
    storage:{adapter:'storage.file', path, packaging:'bundled'}, provenance:{dataset_id, source_ids:[source_id]}, publication:'restricted',
    access:{audience:['agent'], rule:'parent_object'}, media, extensions:[], integrity:{bytes:bytes.length, sha256:sha256(bytes)}};
}
module.exports = {sha256, text, pdf, png, build, assetId, descriptor};
