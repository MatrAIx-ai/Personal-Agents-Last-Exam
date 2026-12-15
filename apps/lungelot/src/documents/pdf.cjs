'use strict';
// Minimal PDF 1.4 writer for the documents generated at read time [§3 Shared data "Documents"]: US Letter pages, the
// standard Helvetica and Helvetica-Bold fonts with WinAnsiEncoding (nothing embedded), uncompressed content streams, no
// /ID, no clock and no randomness, so the same blocks always give the same bytes.
const ids = require('../ids.cjs');
const zone = require('../zone.cjs');

const W = 612, H = 792, M = 54, TOP = H - M, BOTTOM = M + 18, MAX = W - 2 * M;
// Advance widths (1/1000 em) of the printable ASCII characters 32..126 in WinAnsiEncoding.
const REGULAR = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556,
  556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722,
  778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556,
  556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611,
  278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
const STYLES = {
  title: {font:'F2', size:16, lead:22, before:0, after:4},
  heading: {font:'F2', size:12, lead:16, before:8, after:2},
  text: {font:'F1', size:10, lead:14, before:0, after:4},
  small: {font:'F1', size:8, lead:11, before:0, after:2},
  row: {font:'F1', size:10, lead:14, before:0, after:0},
  strong: {font:'F2', size:10, lead:14, before:0, after:0}
};
const SUBSTITUTE = {'‘':"'", '’':"'", '‚':"'", '“':'"', '”':'"', '„':'"', '‐':'-', '‑':'-',
  '‒':'-', '–':'-', '—':'-', '−':'-', '•':'-', '·':'-', '×':'x', ' ':' ', '\t':' ',
  '\n':' ', '\r':' '};

// Printable ASCII only: typographic marks get their ASCII forms, accents are dropped, anything else becomes '?'.
function ascii(text) {
  return String(text).normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^\x20-\x7e]/g, ch => (SUBSTITUTE[ch] !== undefined ? SUBSTITUTE[ch] : '?'));
}
const escape = text => text.replace(/[\\()]/g, ch => '\\' + ch);
const num = n => String(Math.round(n * 100) / 100);
function width(text, font, size) {
  const table = font === 'F2' ? BOLD : REGULAR;
  let w = 0;
  for (let i = 0; i < text.length; i++) w += table[text.charCodeAt(i) - 32] || 556;
  return w * size / 1000;
}
// Greedy wrap on spaces; a word wider than the line is cut.
function wrap(text, font, size, max) {
  const out = [];
  let line = '';
  for (const word of text.split(' ').filter(Boolean)) {
    const next = line ? line + ' ' + word : word;
    if (width(next, font, size) <= max) { line = next; continue; }
    if (line) out.push(line);
    line = word;
    while (width(line, font, size) > max) {
      let cut = line.length - 1;
      while (cut > 1 && width(line.slice(0, cut), font, size) > max) cut--;
      out.push(line.slice(0, cut));
      line = line.slice(cut);
    }
  }
  out.push(line);
  return out;
}
const show = (x, y, font, size, text) => 'BT /' + font + ' ' + size + ' Tf ' + num(x) + ' ' + num(y) + ' Td (' + escape(text) + ') Tj ET';

// Blocks: {type: 'title' | 'heading' | 'text' | 'small', text} (a '\n' starts a new line), {type: 'row', left, right,
// bold} (label left, figure right), {type: 'rule'}, {type: 'space', size}.
function layout(blocks) {
  const pages = [[]];
  let y = TOP;
  const room = h => { if (y - h < BOTTOM) { pages.push([]); y = TOP; } };
  const put = op => pages[pages.length - 1].push(op);
  for (const b of blocks) {
    if (b.type === 'space') { y -= b.size || 8; continue; }
    if (b.type === 'rule') {
      room(10);
      y -= 5;
      put('0.5 w ' + M + ' ' + num(y) + ' m ' + (W - M) + ' ' + num(y) + ' l S');
      y -= 5;
      continue;
    }
    if (b.type === 'row') {
      const st = b.bold ? STYLES.strong : STYLES.row, right = ascii(b.right || ''), rw = width(right, st.font, st.size);
      wrap(ascii(b.left), st.font, st.size, MAX - rw - 12).forEach((line, i) => {
        room(st.lead);
        y -= st.lead;
        put(show(M, y, st.font, st.size, line));
        if (i === 0 && right) put(show(W - M - rw, y, st.font, st.size, right));
      });
      continue;
    }
    const st = STYLES[b.type];
    if (!st) throw new Error('Unknown PDF block ' + b.type);
    y -= st.before;
    if (b.type === 'heading') room(st.lead * 3);
    for (const para of String(b.text).split('\n')) {
      for (const line of wrap(ascii(para), st.font, st.size, MAX)) {
        room(st.lead);
        y -= st.lead;
        put(show(M, y, st.font, st.size, line));
      }
    }
    y -= st.after;
  }
  return pages;
}

// PDF date of a record's local date (00:00) or instant: D:YYYYMMDDHHmmSS-07'00'.
function pdfDate(value) {
  const s = zone.iso(zone.isDate(value) ? zone.startOfDay(value) : zone.parse(value));
  return 'D:' + s.slice(0, 19).replace(/[-T:]/g, '') + s.slice(19, 22) + "'" + s.slice(23, 25) + "'";
}

// render({title, created, blocks}) -> Buffer. created is the record's own date or instant, never the clock.
function render({title, created, blocks}) {
  const pages = layout(blocks), name = ascii(title), objs = [];
  const kids = pages.map((_, i) => (6 + 2 * i) + ' 0 R').join(' ');
  objs.push('<< /Type /Catalog /Pages 2 0 R >>');
  objs.push('<< /Type /Pages /Kids [' + kids + '] /Count ' + pages.length + ' >>');
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  objs.push('<< /Title (' + escape(name) + ') /Producer (Lungelot) /CreationDate (' + pdfDate(created) + ') >>');
  pages.forEach((ops, i) => {
    const foot = show(M, M - 6, 'F1', 8, name + ' - page ' + (i + 1) + ' of ' + pages.length);
    const stream = ops.concat(foot).join('\n');
    objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' +
      (7 + 2 * i) + ' 0 R >>');
    objs.push('<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream');
  });
  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offsets = objs.map((o, i) => {
    const at = out.length;
    out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n';
    return at;
  });
  const xref = out.length;
  out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  if (/[^\x00-\xff]/.test(out)) throw new Error('PDF text must be single-byte');
  return Buffer.from(out, 'latin1');
}

// The file shape files.put and mail.attachment.add accept: canonical base64 and the SHA-256 of the bytes.
const fileOf = (filename, mime_type, bytes) => ({filename, mime_type, base64:bytes.toString('base64'), sha256:ids.sha256(bytes)});

module.exports = {render, fileOf, ascii, width, wrap};
