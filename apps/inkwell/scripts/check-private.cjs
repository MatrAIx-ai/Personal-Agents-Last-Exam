#!/usr/bin/env node
'use strict';
// Checks that nothing personal from the author's own Dropbox Sign account, whose pages were measured for
// evidence/layout/, is in this package.
//     INKWELL_PRIVATE_TERMS=/a/file/outside/the/repository node apps/inkwell/scripts/check-private.cjs
// INKWELL_PRIVATE_TERMS names a file kept outside the repository, one term per line: the account holder's name, the
// parts of it, the initials and the email address. The terms are read from that file only. They are never printed,
// and nothing is written.
//
// Every file of the package is checked:
// - No saved web page. An .mhtml or .mht file, or a file that is a saved page by its content, fails: the saved Dropbox
//   Sign pages hold the account's name and email address and are kept outside the repository.
// - The terms, in every text file and in the text a PNG or JPEG file carries (PNG text chunks, JPEG comments and APP
//   segments). A term longer than three characters counts anywhere, in any case. A shorter one, such as initials,
//   counts as a word of its own (letters, digits and _ join a word, so "rate_hz" holds no word "hz"), as written in
//   the terms file or in capitals.
// - Email addresses, in the same places: only the reserved example domains (RFC 2606: a name under .example, and
//   example.com, example.net and example.org) may appear.
// - Every reference page in evidence/layout*/reference.json records what was blurred (masked_in_picture) and the search
//   made after the blur (mask_check) with nothing still sharp (mask_check.sharp is 0), and its address holds no
//   document ID. Every reference picture beside it (shots-ref/, and the report's ref-* copies) is one that such a
//   measurement made.
// Without INKWELL_PRIVATE_TERMS the term check is skipped, and the output says so; the other checks run.
// One match is reported and not counted: the GitHub handle in app.json's maintainer.contact. That is the
// contributor's own account name, which a pull request shows anyway; whether to keep it is the author's call.
// Exit 0 when every check passes, 1 when one fails, 2 when the terms file cannot be used.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const appDir = path.resolve(__dirname, '..');
const rel = file => path.relative(appDir, file).split(path.sep).join('/');
const failures = [], notes = [];
const fail = (file, what) => failures.push(rel(file) + ': ' + what);

// The repository: the nearest folder above the package that holds .git, or the package itself.
let repo = appDir;
for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) if (fs.existsSync(path.join(dir, '.git'))) { repo = dir; break; }

// ---- the terms ----
let terms = null;
const termsFile = process.env.INKWELL_PRIVATE_TERMS;
if (termsFile) {
  let real;
  try { real = fs.realpathSync(termsFile); } catch { console.error('INKWELL_PRIVATE_TERMS names a file that cannot be read.'); process.exit(2); }
  if (real === repo || real.startsWith(repo + path.sep)) { console.error('The terms file is inside the repository. Keep it outside, and out of every commit.'); process.exit(2); }
  terms = fs.readFileSync(real, 'utf8').split(/\r?\n/).map(t => t.trim()).filter(Boolean);
  if (!terms.length) { console.error('The terms file holds no term.'); process.exit(2); }
}
const escape = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const matchers = (terms || []).map(t => (t.length > 3
  ? text => text.toLowerCase().includes(t.toLowerCase())
  : (re => text => re.test(text))(new RegExp('(^|[^\\p{L}\\p{N}_])(' + escape(t) + '|' + escape(t.toUpperCase()) + ')($|[^\\p{L}\\p{N}_])', 'u'))));

// ---- email addresses ----
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const reserved = address => {
  const domain = address.split('@')[1].toLowerCase();
  return domain === 'example' || domain.endsWith('.example') || ['example.com', 'example.net', 'example.org'].some(d => domain === d || domain.endsWith('.' + d));
};

// ---- the handle in app.json, reported and not counted ----
let handle = null;
try {
  const contact = JSON.parse(fs.readFileSync(path.join(appDir, 'app.json'), 'utf8')).maintainer.contact || '';
  const m = contact.match(/\(@[A-Za-z0-9-]+\)/);
  if (m) handle = m[0];
} catch { /* app.json is checked as text below */ }

function scanText(file, text, where) {
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    const at = where || 'line ' + (i + 1);
    let checked = line;
    if (handle && rel(file) === 'app.json' && line.includes(handle)) {
      if (matchers.some(match => match(handle))) notes.push('app.json ' + at + ': the GitHub handle in maintainer.contact holds a private term (not counted: it is the contributor\'s own account name, which the pull request shows; the author decides)');
      checked = line.split(handle).join(' ');
    }
    matchers.forEach((match, k) => { if (match(checked)) fail(file, at + ': term ' + (k + 1) + ' of the terms file'); });
    for (const address of checked.match(EMAIL) || []) if (!reserved(address)) fail(file, at + ': an email address outside the example domains');
  });
}

// The text a picture carries: PNG tEXt, zTXt and iTXt chunks; JPEG comments and APP segments (EXIF, XMP and the like).
const inflate = bytes => { try { return require('node:zlib').inflateSync(bytes).toString('utf8'); } catch { return bytes.toString('latin1'); } };
function pictureText(buf, ext) {
  const out = [];
  if (ext === '.png' && buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    for (let at = 8; at + 8 <= buf.length;) {
      const len = buf.readUInt32BE(at), type = buf.toString('latin1', at + 4, at + 8), data = buf.subarray(at + 8, at + 8 + len);
      if (type === 'tEXt') out.push(data.toString('latin1'));
      if (type === 'zTXt') { const k = data.indexOf(0); out.push(data.toString('latin1', 0, k), inflate(data.subarray(k + 2))); }
      if (type === 'iTXt') {
        // keyword \0 compressed? method language \0 translated keyword \0 text
        const k = data.indexOf(0), language = data.indexOf(0, k + 3), translated = data.indexOf(0, language + 1), body = data.subarray(translated + 1);
        out.push(data.toString('utf8', 0, translated), data[k + 1] ? inflate(body) : body.toString('utf8'));
      }
      if (type === 'IEND') break;
      at += 12 + len;
    }
  } else if ((ext === '.jpg' || ext === '.jpeg') && buf[0] === 0xff && buf[1] === 0xd8) {
    for (let at = 2; at + 4 <= buf.length && buf[at] === 0xff;) {
      const marker = buf[at + 1];
      if (marker === 0xda || marker === 0xd9) break;          // the picture itself starts
      const len = buf.readUInt16BE(at + 2);
      if (marker === 0xfe || (marker >= 0xe0 && marker <= 0xef)) out.push(buf.toString('latin1', at + 4, at + 2 + len));
      at += 2 + len;
    }
  }
  return out.join('\n');
}

// ---- every file of the package ----
const SKIP = new Set(['node_modules', '.git', '__pycache__']);
const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { if (!SKIP.has(entry.name)) walk(full); } else if (entry.isFile()) files.push(full);
  }
})(appDir);

let textFiles = 0, pictures = 0;
for (const file of files) {
  const ext = path.extname(file).toLowerCase(), buf = fs.readFileSync(file);
  const head = buf.toString('latin1', 0, 4096);
  if (ext === '.mhtml' || ext === '.mht' || /Snapshot-Content-Location:/i.test(head) || (/^MIME-Version:/im.test(head) && /multipart\/related/i.test(head))) {
    fail(file, 'a saved web page; saved pages stay outside the repository');
    continue;
  }
  if (['.png', '.jpg', '.jpeg'].includes(ext)) { pictures++; const text = pictureText(buf, ext); if (text) scanText(file, text, 'text inside the picture'); continue; }
  if (buf.includes(0)) continue;                                // another binary file: none is expected
  textFiles++;
  scanText(file, buf.toString('utf8'));
}

// ---- the reference pages measured for evidence/layout*/ ----
let referencePages = 0;
const references = files.filter(f => path.basename(f) === 'reference.json' && rel(f).split('/').some((part, i, all) => i < all.length - 1 && /^layout/.test(part)) && rel(f).startsWith('evidence/'));
for (const file of references) {
  let facts;
  try { facts = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { fail(file, 'not JSON'); continue; }
  const dir = path.dirname(file), allowed = new Map();
  for (const [name, page] of Object.entries(facts)) {
    if (/[0-9a-f]{20,}/i.test(page.url || '')) fail(file, name + ': the address holds a document ID');
    if (page.measurement_error) { notes.push(rel(file) + ' ' + name + ': not measured, so no picture: ' + page.measurement_error); continue; }
    referencePages++;
    const masked = Array.isArray(page.masked_in_picture) && page.masked_in_picture.length > 0;
    const check = page.mask_check;
    if (!masked) fail(file, name + ': records nothing blurred (masked_in_picture)');
    if (!check || typeof check.frames !== 'number' || check.sharp !== 0) fail(file, name + ': no search after the blur with nothing still sharp (mask_check.sharp must be 0)');
    if (page.shot && masked && check && check.sharp === 0) {
      allowed.set(path.join(dir, page.shot), null);
      const key = crypto.createHash('sha256').update(name + '\0' + page.shot).digest('hex');
      allowed.set(path.join(dir, 'report', 'shots', 'ref-' + key + path.extname(page.shot)), path.join(dir, page.shot));
    }
  }
  // Each reference picture beside it must be one of those, and a report copy must be the same bytes when both are kept.
  const kept = files.filter(f => path.dirname(f) === path.join(dir, 'shots-ref') || (path.dirname(f) === path.join(dir, 'report', 'shots') && path.basename(f).startsWith('ref-')));
  for (const picture of kept) {
    if (!allowed.has(picture)) { fail(picture, 'a reference picture that no masked measurement in ' + rel(file) + ' made'); continue; }
    const source = allowed.get(picture);
    if (source && fs.existsSync(source) && !fs.readFileSync(source).equals(fs.readFileSync(picture))) fail(picture, 'differs from the masked picture it copies (' + rel(source) + ')');
  }
}

for (const n of notes) console.log('note  ' + n);
for (const f of failures) console.log('FAIL  ' + f);
console.log([
  files.length + ' files checked (' + textFiles + ' text, ' + pictures + ' pictures)',
  terms ? terms.length + ' private terms checked' : 'private terms NOT checked: INKWELL_PRIVATE_TERMS is not set',
  'email addresses checked',
  'no saved web page allowed',
  referencePages + ' reference pages in ' + references.length + ' reference.json files checked for masking'
].join('; ') + '.');
console.log(failures.length ? failures.length + ' problem(s).' : 'Passed' + (terms ? '.' : ', without the term check.'));
process.exit(failures.length ? 1 : 0);
