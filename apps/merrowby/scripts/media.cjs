'use strict';
// Deterministic synthetic name documents for the fixture and the evaluation
// dataset: one-page text PDFs, marked as synthetic, and the shared file object
// the tools take. Node built-ins only, so a reviewer regenerates the same bytes
// on any platform. Applicant photos are CC0 portraits (scripts/portraits.cjs).
const crypto = require('node:crypto');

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
module.exports = {pdf, nameDocument, file};
