'use strict';
// The itemized receipt of an order as a text-based PDF (workflow 5). It is made at read time from the order alone, so
// the same order state gives the same bytes, and it is returned in the shape a file store or a mail attachment takes:
// filename, MIME type, base64 bytes and their SHA-256. One page per 54 lines, Courier, no pictures.
const crypto = require('node:crypto');
const PER_PAGE = 54;
const esc = s => s.replace(/[^\x20-\x7e]/g, '?').replace(/([\\()])/g, '\\$1');
function pdf(lines, title) {
  const pages = [];
  for (let i = 0; i < Math.max(lines.length, 1); i += PER_PAGE) pages.push(lines.slice(i, i + PER_PAGE));
  const objects = [];
  const add = body => {objects.push(body); return objects.length;};
  const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');
  const pagesId = objects.length + 1 + pages.length * 2;   // the Pages object comes after every page and its text
  const kids = [];
  for (const page of pages) {
    const text = 'BT /F1 10 Tf 12 TL 50 742 Td ' + page.map(l => '(' + esc(l) + ') Tj T*').join(' ') + ' ET';
    const content = add('<< /Length ' + Buffer.byteLength(text, 'latin1') + ' >>\nstream\n' + text + '\nendstream');
    kids.push(add('<< /Type /Page /Parent ' + pagesId + ' 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ' + font + ' 0 R >> >> /Contents ' + content + ' 0 R >>'));
  }
  add('<< /Type /Pages /Kids [' + kids.map(k => k + ' 0 R').join(' ') + '] /Count ' + kids.length + ' >>');
  const catalog = add('<< /Type /Catalog /Pages ' + pagesId + ' 0 R >>');
  const info = add('<< /Title (' + esc(title) + ') /Producer (Framewright Optical) >>');
  let out = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((body, i) => {offsets.push(Buffer.byteLength(out, 'latin1')); out += (i + 1) + ' 0 obj\n' + body + '\nendobj\n';});
  const xref = Buffer.byteLength(out, 'latin1');
  out += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n' + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root ' + catalog + ' 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(out, 'latin1');
}
function file(order_id, lines) {
  const bytes = pdf(lines, 'Receipt for order ' + order_id);
  return {order_id, filename:'framewright-receipt-' + order_id + '.pdf', mime_type:'application/pdf', base64:bytes.toString('base64'), sha256:crypto.createHash('sha256').update(bytes).digest('hex'), size_bytes:bytes.length, text:lines};
}
module.exports = {file, pdf};
