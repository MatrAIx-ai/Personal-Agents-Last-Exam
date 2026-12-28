'use strict';
// Deterministic synthetic media for the fixture and the evaluation dataset:
// illustrated head-and-shoulders portraits encoded as baseline JPEG, and
// one-page text PDFs for name documents. Node built-ins only, so a reviewer
// regenerates the same bytes on any platform. No real person is depicted.
const crypto = require('node:crypto');

// A small seeded generator, so every picture follows from its seed alone.
function random(seed) {
  let state = crypto.createHash('sha256').update(String(seed)).digest().readUInt32LE(0) || 1;
  return () => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state / 4294967296; };
}

// Baseline JPEG, 4:4:4, with fixed-length Huffman codes: 4-bit DC and 8-bit AC
// codes form a valid prefix code that never uses the all-ones code.
const ZIGZAG = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56,
  57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
const LUMA = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
const CHROMA = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99,
  ...Array(32).fill(99)];
const DC_SYMBOLS = [...Array(12).keys()];
const AC_SYMBOLS = [0x00, 0xf0, ...[...Array(16).keys()].flatMap(run => [...Array(10).keys()].map(size => (run << 4) | (size + 1)))];
const scaled = (table, quality) => {
  const f = quality < 50 ? 5000 / quality : 200 - quality * 2;
  return table.map(q => Math.min(255, Math.max(1, Math.floor((q * f + 50) / 100))));
};
const COS = [...Array(8).keys()].map(x => [...Array(8).keys()].map(u => Math.cos((2 * x + 1) * u * Math.PI / 16)));

function encodeJpeg(width, height, rgb, {quality = 82, comment = ''} = {}) {
  const qt = [scaled(LUMA, quality), scaled(CHROMA, quality)];
  const out = [];
  const segment = (marker, body) => out.push(Buffer.from([0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 255]), Buffer.from(body));
  out.push(Buffer.from([0xff, 0xd8]));
  segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
  if (comment) segment(0xfe, [...Buffer.from(comment, 'latin1')]);
  segment(0xdb, [0, ...ZIGZAG.map(i => qt[0][i]), 1, ...ZIGZAG.map(i => qt[1][i])]);
  segment(0xc0, [8, height >> 8, height & 255, width >> 8, width & 255, 3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1]);
  const counts = (n, len) => { const c = Array(16).fill(0); c[len - 1] = n; return c; };
  for (const [cls, id] of [[0, 0], [0, 1]]) segment(0xc4, [(cls << 4) | id, ...counts(DC_SYMBOLS.length, 4), ...DC_SYMBOLS]);
  for (const [cls, id] of [[1, 0], [1, 1]]) segment(0xc4, [(cls << 4) | id, ...counts(AC_SYMBOLS.length, 8), ...AC_SYMBOLS]);
  segment(0xda, [3, 1, 0x00, 2, 0x11, 3, 0x11, 0, 63, 0]);
  const dcCode = new Map(DC_SYMBOLS.map((s, i) => [s, i])), acCode = new Map(AC_SYMBOLS.map((s, i) => [s, i]));
  const bytes = [];
  let acc = 0, bits = 0;
  const put = (value, length) => {
    for (let i = length - 1; i >= 0; i--) {
      acc = (acc << 1) | ((value >> i) & 1); bits += 1;
      if (bits === 8) { bytes.push(acc); if (acc === 0xff) bytes.push(0); acc = 0; bits = 0; }
    }
  };
  const magnitude = v => { let n = 0, a = Math.abs(v); while (a) { n += 1; a >>= 1; } return n; };
  const amplitude = (v, n) => v >= 0 ? v : v + (1 << n) - 1;
  const previous = [0, 0, 0], block = new Float64Array(64);
  for (let by = 0; by < height; by += 8) for (let bx = 0; bx < width; bx += 8) for (let c = 0; c < 3; c++) {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const px = Math.min(width - 1, bx + x), py = Math.min(height - 1, by + y), i = (py * width + px) * 3;
      const [r, g, b] = [rgb[i], rgb[i + 1], rgb[i + 2]];
      block[y * 8 + x] = (c === 0 ? 0.299 * r + 0.587 * g + 0.114 * b : c === 1 ? -0.168736 * r - 0.331264 * g + 0.5 * b + 128 :
        0.5 * r - 0.418688 * g - 0.081312 * b + 128) - 128;
    }
    const q = qt[c === 0 ? 0 : 1], coefficients = new Int32Array(64);
    for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) {
      let sum = 0;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) sum += block[y * 8 + x] * COS[x][u] * COS[y][v];
      const value = sum * (u ? 1 : Math.SQRT1_2) * (v ? 1 : Math.SQRT1_2) / 4;
      coefficients[v * 8 + u] = Math.round(value / q[v * 8 + u]);
    }
    const diff = coefficients[0] - previous[c], size = magnitude(diff);
    previous[c] = coefficients[0];
    put(dcCode.get(size), 4);
    if (size) put(amplitude(diff, size), size);
    let run = 0;
    for (let k = 1; k < 64; k++) {
      const value = coefficients[ZIGZAG[k]];
      if (!value) { run += 1; continue; }
      while (run > 15) { put(acCode.get(0xf0), 8); run -= 16; }
      const n = magnitude(value);
      put(acCode.get((run << 4) | n), 8);
      put(amplitude(value, n), n);
      run = 0;
    }
    if (run) put(acCode.get(0x00), 8);
  }
  if (bits) put(0x7f >> (bits - 1), 8 - bits);
  out.push(Buffer.from(bytes), Buffer.from([0xff, 0xd9]));
  return Buffer.concat(out);
}

const SKIN = [[241, 204, 177], [224, 172, 138], [198, 134, 96], [160, 104, 72], [118, 77, 54], [233, 190, 160]];
const HAIR = [[40, 30, 24], [88, 58, 36], [150, 108, 64], [196, 160, 104], [120, 120, 124], [24, 22, 26], [134, 64, 38]];
const SHIRT = [[46, 74, 120], [92, 92, 98], [128, 46, 52], [44, 96, 78], [180, 170, 150], [64, 64, 70], [104, 82, 140]];
// An illustrated portrait on an off-white background, framed like a passport photo.
function portrait(seed, size = 400) {
  const rnd = random(seed), pick = list => list[Math.floor(rnd() * list.length)];
  const skin = pick(SKIN), hair = pick(HAIR), shirt = pick(SHIRT), long = rnd() < 0.45, bald = !long && rnd() < 0.12;
  const cx = size / 2 + (rnd() - 0.5) * size * 0.04, cy = size * (0.40 + rnd() * 0.03), rx = size * (0.17 + rnd() * 0.03), ry = size * (0.22 + rnd() * 0.03);
  const rgb = new Uint8Array(size * size * 3);
  const inEllipse = (x, y, ex, ey, ax, ay) => ((x - ex) / ax) ** 2 + ((y - ey) / ay) ** 2 <= 1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let color = [246 - y / size * 10, 244 - y / size * 10, 238 - y / size * 8];
    const shoulders = inEllipse(x, y, size / 2, size * 1.08, size * 0.48, size * 0.36);
    const neck = Math.abs(x - cx) < rx * 0.48 && y > cy + ry * 0.6 && y < size * 0.86;
    const hairBack = !bald && (long ? inEllipse(x, y, cx, cy + ry * 0.35, rx * 1.28, ry * 1.25) && y < cy + ry * 1.4 : false);
    const head = inEllipse(x, y, cx, cy, rx, ry);
    const hairTop = !bald && inEllipse(x, y, cx, cy - ry * 0.18, rx * 1.1, ry * 0.95) && y < cy - ry * 0.35;
    if (hairBack) color = hair;
    if (shoulders) color = shirt;
    if (neck) color = skin.map(v => v * 0.92);
    if (head) color = skin;
    if (hairTop) color = hair;
    const eye = side => inEllipse(x, y, cx + side * rx * 0.38, cy - ry * 0.05, rx * 0.11, ry * 0.06);
    if (head && (eye(-1) || eye(1))) color = [52, 44, 40];
    if (head && Math.abs(y - (cy + ry * 0.45)) < size * 0.006 && Math.abs(x - cx) < rx * 0.3) color = skin.map(v => v * 0.7);
    if (head && Math.abs(x - cx) < size * 0.008 && y > cy && y < cy + ry * 0.25) color = skin.map(v => v * 0.88);
    const grain = (rnd() - 0.5) * 6, i = (y * size + x) * 3;
    for (let k = 0; k < 3; k++) rgb[i + k] = Math.max(0, Math.min(255, Math.round(color[k] + grain)));
  }
  const bytes = encodeJpeg(size, size, rgb, {comment:'Synthetic illustration for the Merrowby environment. It depicts no real person.'});
  return {bytes, width:size, height:size};
}

// One-page PDF with plain text lines, marked as synthetic.
function pdf(lines) {
  const esc = s => s.replace(/[\\()]/g, m => '\\' + m);
  const body = ['BT', '/F1 11 Tf', '14 TL', '60 760 Td', ...lines.flatMap((line, i) => [(i ? 'T* ' : '') + '(' + esc(line) + ') Tj']), 'ET'].join('\n');
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '<< /Length ' + Buffer.byteLength(body, 'latin1') + ' >>\nstream\n' + body + '\nendstream'];
  let out = '%PDF-1.4\n';
  const offsets = objects.map((o, i) => { const at = Buffer.byteLength(out, 'latin1'); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; return at; });
  const xref = Buffer.byteLength(out, 'latin1');
  out += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n' + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(out, 'latin1');
}
const KIND_TITLE = {marriage_certificate:'CERTIFICATE OF MARRIAGE', divorce_decree:'DECREE OF DIVORCE', court_order:'ORDER FOR CHANGE OF NAME'};
function nameDocument({kind, issuedOn, formerName, newName, place}) {
  return pdf(['SYNTHETIC DOCUMENT - NOT A REAL RECORD', '', KIND_TITLE[kind], '', 'Issued on: ' + issuedOn, 'Place: ' + place,
    'Former name: ' + formerName, 'New name: ' + newName, '', 'Prepared for the Merrowby test environment. It depicts no real person or event.']);
}
const file = (filename, mime_type, bytes, media) => ({filename, mime_type, base64:bytes.toString('base64'),
  sha256:crypto.createHash('sha256').update(bytes).digest('hex'), ...(media ? {media} : {})});
module.exports = {random, encodeJpeg, portrait, pdf, nameDocument, file};
