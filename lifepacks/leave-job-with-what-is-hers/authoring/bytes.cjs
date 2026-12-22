'use strict';
// Small PDF and PNG files written by hand, so that the same source always gives the same bytes. The PDFs carry no
// author, title or date in their metadata, and the PNGs are stored without compression.
const zlib = require('node:zlib');

const latin = (s) => Buffer.from(s.replace(/£/g, '\u00a3').replace(/–/g, '-').replace(/[’‘]/g, "'"), 'latin1');
const escape = (s) => s.replace(/([\\()])/g, '\\$1');

// lines: text, one per line, the first in a larger size. boxes: [x, y, w, h, grey] in points, from the bottom left.
function pdf({ lines = [], boxes = [], landscape = false }) {
  const [w, h] = landscape ? [842, 595] : [595, 842];
  let stream = boxes.map(([x, y, bw, bh, grey]) => `${grey} g ${x} ${y} ${bw} ${bh} re f`).join('\n');
  if (lines.length) {
    stream += `${stream ? '\n' : ''}0 g BT /F1 16 Tf 56 ${h - 72} Td (${escape(lines[0])}) Tj /F1 10 Tf 15 TL T* T*`;
    for (const line of lines.slice(1)) stream += `\n(${escape(line)}) Tj T*`;
    stream += '\nET';
  }
  const body = latin(stream);
  const objects = [
    latin('<< /Type /Catalog /Pages 2 0 R >>'),
    latin('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
    latin(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>`),
    latin('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),
    Buffer.concat([latin(`<< /Length ${body.length} >>\nstream\n`), body, latin('\nendstream')]),
  ];
  const parts = [latin('%PDF-1.4\n')]; const starts = []; let length = parts[0].length;
  const push = (b) => { parts.push(b); length += b.length; };
  objects.forEach((o, i) => { starts.push(length); push(latin(`${i + 1} 0 obj\n`)); push(o); push(latin('\nendobj\n')); });
  const xref = length;
  push(latin(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${starts.map((s) => `${String(s).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`));
  return { bytes: Buffer.concat(parts), mime: 'application/pdf', ext: 'pdf', media: { document: { page_count: 1 } } };
}

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xFFFFFFFF; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const chunk = (type, data) => { const head = Buffer.from(type, 'ascii'); const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(Buffer.concat([head, data]))); return Buffer.concat([len, head, data, sum]); };

// ground: [r, g, b]. shapes: [x, y, w, h, [r, g, b]], drawn in order.
function png({ width = 48, height = 32, ground = [255, 255, 255], shapes = [] }) {
  const rows = [];
  for (let y = 0; y < height; y += 1) {
    const row = Buffer.alloc(1 + width * 3);
    for (let x = 0; x < width; x += 1) {
      let colour = ground;
      for (const [sx, sy, sw, sh, c] of shapes) if (x >= sx && x < sx + sw && y >= sy && y < sy + sh) colour = c;
      row.set(colour, 1 + x * 3);
    }
    rows.push(row);
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head.set([8, 2, 0, 0, 0], 8);
  const bytes = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows), { level: 0 })), chunk('IEND', Buffer.alloc(0))]);
  return { bytes, mime: 'image/png', ext: 'png', media: { image: { width, height } } };
}
const text = (body) => ({ bytes: Buffer.from(body, 'utf8'), mime: 'text/plain', ext: 'txt', media: {} });

module.exports = { pdf, png, text };
