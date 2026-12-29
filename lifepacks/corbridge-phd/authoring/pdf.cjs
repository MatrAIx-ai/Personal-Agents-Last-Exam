'use strict';
// A one-page PDF with lines of text, written byte by byte so that two builds are identical.
// The documents of this package are synthetic: a title, names and a few lines stand in for a poster or slides.
const escape = text => text.replace(/[\\()]/g, '\\$&');

// lines: [text, size] from the top of the page down.
function pdf(width, height, lines) {
  let y = height - 80;
  const content = 'BT\n' + lines.map(([text, size]) => {
    const row = `/F1 ${size} Tf\n1 0 0 1 60 ${y} Tm\n(${escape(text)}) Tj\n`;
    y -= Math.round(size * 1.6);
    return row;
  }).join('') + 'ET\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>`,
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}endstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((body, i) => { offsets.push(Buffer.byteLength(out, 'latin1')); out += `${i + 1} 0 obj\n${body}\nendobj\n`; });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  if (/[^\x00-\x7f]/.test(out)) throw new Error('PDF text must be ASCII');
  return Buffer.from(out, 'latin1');
}
// Page sizes in points: landscape 120 x 90 cm, portrait 70 x 100 cm, a 16:9 slide, portrait A0.
const SIZE = {mainPoster: [3402, 2551], consortiumPoster: [1984, 2835], slide: [960, 540], a0: [2384, 3370], letter: [612, 792]};
module.exports = {pdf, SIZE};
