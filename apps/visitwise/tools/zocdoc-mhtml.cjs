'use strict';
// MHTML ("Webpage, Single File" from Chrome) decoding for the local Zocdoc captures. Node built-ins only.
//
// The archive is untrusted data: it is only ever read as bytes and decoded as text or images. Nothing in it is
// executed, fetched or followed. The files themselves stay in the contributor's git-ignored raw folder.
//
//   const {readMhtml} = require('./zocdoc-mhtml.cjs');
//   const m = readMhtml('/path/to/page.mhtml');
//   m.snapshotLocation, m.subject, m.date, m.sha256    archive headers and the SHA-256 of the file bytes
//   m.html()                                          the main document (first text/html part), as UTF-8 text
//   m.parts                                           [{type, location, id, encoding, size, body()}]
//   m.byLocation(url)                                 the part saved for that URL (images, CSS), or null
//   m.byCid('cid:...')                                the part with that Content-ID, or null

const fs = require('fs');
const crypto = require('crypto');

// Quoted-printable (RFC 2045 6.7) to bytes: "=\r\n" soft breaks are removed, "=XX" becomes one byte. Bytes are kept
// as they are otherwise, so a UTF-8 document decodes correctly afterwards.
function decodeQuotedPrintable(buf) {
  const out = Buffer.alloc(buf.length);
  let o = 0;
  const hex = c => (c >= 48 && c <= 57) ? c - 48 : (c >= 65 && c <= 70) ? c - 55 : (c >= 97 && c <= 102) ? c - 87 : -1;
  for (let i = 0; i < buf.length; i++) {
    const c = buf[i];
    if (c !== 61) { out[o++] = c; continue; }                       // not "="
    const a = buf[i + 1], b = buf[i + 2];
    if (a === 13 && b === 10) { i += 2; continue; }                  // =\r\n soft break
    if (a === 10) { i += 1; continue; }                              // =\n soft break
    const h = hex(a), l = hex(b);
    if (h >= 0 && l >= 0) { out[o++] = h * 16 + l; i += 2; continue; }
    out[o++] = c;                                                    // a stray "=" is kept literally
  }
  return out.subarray(0, o);
}

// Header block (lines until the first empty line) to a lower-cased map; folded lines are joined.
function parseHeaders(text) {
  const h = {};
  let last = null;
  for (const line of text.split(/\r?\n/)) {
    if (/^[ \t]/.test(line) && last) { h[last] += ' ' + line.trim(); continue; }
    const m = /^([^:]+):\s*(.*)$/.exec(line);
    if (!m) continue;
    last = m[1].trim().toLowerCase();
    h[last] = h[last] === undefined ? m[2] : h[last] + ', ' + m[2];
  }
  return h;
}

function indexOfCrlfCrlf(buf, from) {
  for (let i = from; i < buf.length - 1; i++) {
    if (buf[i] === 10 && buf[i + 1] === 10) return {at: i, len: 2};
    if (buf[i] === 13 && buf[i + 1] === 10 && buf[i + 2] === 13 && buf[i + 3] === 10) return {at: i, len: 4};
  }
  return null;
}

function parseMhtml(buf) {
  const head = indexOfCrlfCrlf(buf, 0);
  if (!head) throw new Error('not an MHTML archive: no header block');
  const top = parseHeaders(buf.subarray(0, head.at).toString('latin1'));
  const ctype = top['content-type'] || '';
  const bm = /boundary="?([^";]+)"?/i.exec(ctype);
  if (!/multipart\/related/i.test(ctype) || !bm) throw new Error('not an MHTML archive: no multipart/related boundary');
  const delim = Buffer.from('--' + bm[1], 'latin1');
  const parts = [];
  let pos = buf.indexOf(delim, head.at);
  let closed = false;
  while (pos >= 0) {
    let start = pos + delim.length;
    if (buf[start] === 45 && buf[start + 1] === 45) { closed = true; break; } // closing "--"
    if (buf[start] === 13) start++;
    if (buf[start] === 10) start++;
    const next = buf.indexOf(delim, start);
    const end = next < 0 ? buf.length : next;
    const seg = buf.subarray(start, end);
    const hb = indexOfCrlfCrlf(seg, 0);
    if (hb) {
      const headers = parseHeaders(seg.subarray(0, hb.at).toString('latin1'));
      let raw = seg.subarray(hb.at + hb.len);
      // The CRLF before the next delimiter belongs to the delimiter.
      if (raw.length && raw[raw.length - 1] === 10) raw = raw.subarray(0, raw.length - (raw[raw.length - 2] === 13 ? 2 : 1));
      parts.push(makePart(headers, raw));
    }
    pos = next;
  }
  return {top, parts, closed};
}

function makePart(headers, raw) {
  const type = (headers['content-type'] || 'application/octet-stream').split(';')[0].trim().toLowerCase();
  const encoding = (headers['content-transfer-encoding'] || 'binary').trim().toLowerCase();
  const location = (headers['content-location'] || '').trim();
  const id = (headers['content-id'] || '').trim().replace(/^<|>$/g, '');
  let cache = null;
  const body = () => {
    if (cache) return cache;
    if (encoding === 'base64') cache = Buffer.from(raw.toString('latin1').replace(/[^A-Za-z0-9+/=]/g, ''), 'base64');
    else if (encoding === 'quoted-printable') cache = decodeQuotedPrintable(raw);
    else cache = Buffer.from(raw);
    return cache;
  };
  return {type, encoding, location, id, size: raw.length, body};
}

function readMhtml(file) {
  const buf = fs.readFileSync(file);
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  const {top, parts, closed} = parseMhtml(buf);
  const loc = new Map(), cid = new Map();
  for (const p of parts) {
    if (p.location && !loc.has(p.location)) loc.set(p.location, p);
    if (p.id) cid.set(p.id, p);
  }
  // The main document is the HTML part saved for the page's own address (later HTML parts are frames).
  const snap = (top['snapshot-content-location'] || '').trim();
  const htmlPart = parts.find(p => p.type === 'text/html' && p.location === snap) || parts.find(p => p.type === 'text/html');
  let htmlCache = null;
  return {
    file, sha256, bytes: buf.length, closed,
    snapshotLocation: (top['snapshot-content-location'] || '').trim(),
    subject: decodeEncodedWords((top.subject || '').trim()),
    date: (top.date || '').trim(),
    parts,
    html() { if (htmlCache === null) htmlCache = htmlPart ? htmlPart.body().toString('utf8') : ''; return htmlCache; },
    byLocation(url) { return loc.get(url) || null; },
    byCid(ref) { return cid.get(String(ref).replace(/^cid:/, '')) || null; },
  };
}

// RFC 2047 "=?utf-8?Q?...?=" words in the subject header.
function decodeEncodedWords(s) {
  return s.replace(/=\?([^?]+)\?([QqBb])\?([^?]*)\?=/g, (all, cs, enc, txt) => {
    try {
      const b = enc.toUpperCase() === 'B' ? Buffer.from(txt, 'base64') : decodeQuotedPrintable(Buffer.from(txt.replace(/_/g, ' '), 'latin1'));
      return b.toString(/utf-?8/i.test(cs) ? 'utf8' : 'latin1');
    } catch { return all; }
  }).replace(/\?=\s+=\?/g, '');
}

function sha256File(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }

module.exports = {readMhtml, parseMhtml, decodeQuotedPrintable, sha256File};
