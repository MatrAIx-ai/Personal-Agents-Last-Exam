#!/usr/bin/env node
'use strict';
// Provider portraits for the GUI: gui/public/photos/z<zocdoc id>.webp, 140 x 140, WebP quality 72, metadata stripped.
// Each is the provider's portrait as Zocdoc publishes it: the profile's photo cropped to a square from the top, or the
// results page's 140 px round picture where no profile was saved. Never Zocdoc's silhouette (no file then).
//
//   node tools/build-photos.cjs [--check]     every photo the catalogue names is here with its size and hash, and no other
//
// The files were made for version 2 (git 73005727, tools/build-photos.cjs and build-seeds.cjs) and are unchanged: only the
// 25 providers saved from Zocdoc have a photo. The open data has none, so every other clinician shows initials.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const APP_DIR = path.join(__dirname, '..');
const OUT_DIR = path.join(APP_DIR, 'gui', 'public', 'photos');
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');

function webpSize(b) {
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') return null;
  const c = b.toString('latin1', 12, 16);
  if (c === 'VP8 ') return {width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff};
  if (c === 'VP8L') { const v = b.readUInt32LE(21); return {width: 1 + (v & 0x3fff), height: 1 + ((v >> 14) & 0x3fff)}; }
  if (c === 'VP8X') return {width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3)};
  return null;
}
function check() {
  const dir = path.join(APP_DIR, 'data', 'catalog'), named = new Set(), errors = [];
  for (const f of fs.readdirSync(dir).filter(f => f !== 'index.json').sort()) {
    for (const p of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).providers) {
      if (!p.photo) continue;
      const file = path.join(APP_DIR, 'gui', 'public', p.photo.src), name = path.basename(file);
      named.add(name);
      if (!fs.existsSync(file)) { errors.push(f + ': ' + p.id + ' photo missing'); continue; }
      const b = fs.readFileSync(file), size = webpSize(b);
      if (b.length !== p.photo.bytes || sha256(b) !== p.photo.sha256 || !size || size.width !== p.photo.width || size.height !== p.photo.height) errors.push(f + ': ' + p.id + ' photo differs from the catalogue');
    }
  }
  const extra = fs.existsSync(OUT_DIR) ? fs.readdirSync(OUT_DIR).filter(f => /\.webp$/.test(f) && !named.has(f)) : [];
  for (const f of extra) errors.push('gui/public/photos/' + f + ' is named by no provider');
  return {photos: named.size, errors};
}

module.exports = {check, webpSize, OUT_DIR};

if (require.main === module) {
  const r = check();
  console.log('build-photos --check: ' + r.photos + ' photos named by the catalogue' + (r.errors.length ? '\n  ' + r.errors.join('\n  ') : ', all present and matching'));
  process.exitCode = r.errors.length ? 1 : 0;
}
