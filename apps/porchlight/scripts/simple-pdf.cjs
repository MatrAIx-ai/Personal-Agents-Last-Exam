'use strict';
// A small PDF writer for the documents of the evaluation dataset (care plans, assessments, receipts, letters): US Letter
// pages, Helvetica and Helvetica-Bold, left-aligned lines wrapped to the page width, a page number at the foot.
// The bytes depend only on the input, so `generate-dataset.cjs --check` can compare them.
const WIDTH = 612, HEIGHT = 792, MARGIN = 60, FOOT = 40;

// Helvetica's standard encoding is Latin-1 here (WinAnsiEncoding); letters outside it lose their accents.
function latin1(text) {
  return text.replace(/[\u2018\u2019]/g, '\'').replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u0142/g, 'l').replace(/\u0141/g, 'L')
    .split('').map(ch => ch.charCodeAt(0) <= 0xFF ? ch : ch.normalize('NFD')[0].charCodeAt(0) <= 0xFF ? ch.normalize('NFD')[0] : '?').join('');
}
const escape = text => latin1(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

// Wraps a line to the page width; Helvetica averages about half an em per character in running English text.
function wrap(text, size, indent) {
  const max = Math.floor((WIDTH - 2 * MARGIN - indent) / (size * 0.5)), out = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    if (line && (line + ' ' + word).length > max) { out.push(line); line = word; } else line = line ? line + ' ' + word : word;
  }
  out.push(line);
  return out;
}

// lines: [{text, size = 10, bold = false, gap = 0 (points before the line), indent = 0}] or plain strings.
function pdf({title, lines}) {
  const pages = [[]];
  let y = HEIGHT - MARGIN;
  for (const raw of lines) {
    const line = typeof raw === 'string' ? {text: raw} : raw, size = line.size || 10, indent = line.indent || 0;
    y -= line.gap || 0;
    for (const part of wrap(line.text, size, indent)) {
      y -= size * 1.4;
      if (y < MARGIN + FOOT / 2) { pages.push([]); y = HEIGHT - MARGIN - size * 1.4; }
      if (part) pages.at(-1).push('BT /' + (line.bold ? 'F2' : 'F1') + ' ' + size + ' Tf ' + (MARGIN + indent) + ' ' + y.toFixed(1) + ' Td (' + escape(part) + ') Tj ET');
    }
  }
  pages.forEach((ops, i) => ops.push('BT /F1 8 Tf ' + (WIDTH / 2 - 20) + ' ' + FOOT + ' Td (Page ' + (i + 1) + ' of ' + pages.length + ') Tj ET'));

  // Objects: 1 catalog, 2 page tree, 3-4 fonts, 5 document information, then a page and its content stream per page.
  const objects = [];
  const kids = pages.map((_, i) => (6 + 2 * i) + ' 0 R').join(' ');
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push('<< /Type /Pages /Kids [' + kids + '] /Count ' + pages.length + ' >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  objects.push('<< /Title (' + escape(title) + ') /Producer (Porchlight dataset generator) >>');
  pages.forEach((ops, i) => {
    const stream = ops.join('\n');
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + WIDTH + ' ' + HEIGHT + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (7 + 2 * i) + ' 0 R >>');
    objects.push('<< /Length ' + Buffer.byteLength(stream, 'latin1') + ' >>\nstream\n' + stream + '\nendstream');
  });
  let body = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offsets = [];
  objects.forEach((object, i) => { offsets.push(Buffer.byteLength(body, 'latin1')); body += (i + 1) + ' 0 obj\n' + object + '\nendobj\n'; });
  const xref = Buffer.byteLength(body, 'latin1');
  body += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n' + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  body += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(body, 'latin1');
}

module.exports = {pdf};
