'use strict';
// A small, deterministic PDF writer: PDF 1.4, Helvetica, uncompressed content streams.
// The text of every page is plain in the file, so `strings`, `pdftotext` or a few lines of code recover it.
// No timestamps or random IDs are written, so the same input always gives the same bytes (and SHA-256).

const WIDTH = 92; // characters per line at 10 pt on a US Letter page with 56 pt margins

function wrap(line) {
  if (line.length <= WIDTH) return [line];
  const indent = (line.match(/^\s*/) || [''])[0];
  const out = [];
  let current = '';
  for (const word of line.trim().split(/\s+/)) {
    if ((current + ' ' + word).trim().length > WIDTH - (out.length ? indent.length : 0)) {
      out.push((out.length ? indent : '') + current);
      current = word;
    } else current = current ? `${current} ${word}` : word;
  }
  if (current) out.push((out.length ? indent : '') + current);
  return out;
}

const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

function asciiOnly(s, where) {
  if (/[^\x20-\x7e]/.test(s)) throw new Error(`PDF text must be printable ASCII (${where}): ${JSON.stringify(s)}`);
  return s;
}

// pages: [{ heading, lines: [string] }]. title goes into the document information dictionary.
function makePdf(title, pages, { footer } = {}) {
  const objs = [];
  const add = (body) => { objs.push(body); return objs.length; };
  const catalog = add(null);
  const pagesObj = add(null);
  const font = add(Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'));
  const bold = add(Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'));
  const kids = [];
  pages.forEach((page, i) => {
    const ops = ['BT'];
    let y = 742;
    if (page.heading) {
      ops.push('/F2 13 Tf', `56 ${y} Td`, `(${esc(asciiOnly(page.heading, title))}) Tj`, 'ET', 'BT');
      y -= 26;
    }
    ops.push('/F1 10 Tf', '13 TL', `56 ${y} Td`);
    const lines = page.lines.flatMap(wrap);
    if (lines.length > 50) throw new Error(`${title}: page ${i + 1} has ${lines.length} lines; split it`);
    for (const line of lines) ops.push(`(${esc(asciiOnly(line, title))}) Tj`, 'T*');
    ops.push('ET');
    if (footer) ops.push('BT', '/F1 8 Tf', '56 40 Td', `(${esc(asciiOnly(footer(i + 1, pages.length), title))}) Tj`, 'ET');
    const stream = Buffer.from(ops.join('\n') + '\n', 'latin1');
    const contents = add(Buffer.concat([Buffer.from(`<< /Length ${stream.length} >>\nstream\n`), stream, Buffer.from('endstream')]));
    kids.push(add(Buffer.from(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${font} 0 R /F2 ${bold} 0 R >> >> /Contents ${contents} 0 R >>`)));
  });
  objs[catalog - 1] = Buffer.from(`<< /Type /Catalog /Pages ${pagesObj} 0 R >>`);
  objs[pagesObj - 1] = Buffer.from(`<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`);
  const info = add(Buffer.from(`<< /Title (${esc(asciiOnly(title, title))}) /Producer (lifepack house-sitter-dose-handoff pdf.cjs) >>`));

  const chunks = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
  let offset = chunks[0].length;
  const offsets = [];
  objs.forEach((body, i) => {
    offsets.push(offset);
    const chunk = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), body, Buffer.from('\nendobj\n')]);
    chunks.push(chunk);
    offset += chunk.length;
  });
  const xref = [`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`, ...offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`)].join('');
  chunks.push(Buffer.from(`${xref}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${offset}\n%%EOF\n`));
  return Buffer.concat(chunks);
}

// The text a reader recovers from the page streams, in order. Used by the build check and the tests.
function extractText(pdf) {
  const s = pdf.toString('latin1');
  const out = [];
  for (const m of s.matchAll(/stream\n([\s\S]*?)endstream/g)) {
    for (const t of m[1].matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)) out.push(t[1].replace(/\\([\\()])/g, '$1'));
  }
  return out.join('\n');
}

const pageCount = (pdf) => (pdf.toString('latin1').match(/\/Type \/Page /g) || []).length;

module.exports = { makePdf, extractText, pageCount };
