#!/usr/bin/env node
'use strict';
// Checks Dayline's photographs against the records and their credits: every edition of the evaluation dataset has a JPEG
// in gui/public/img/e/, every real-news edition's picture file exists (its stock photograph, or its agency photo or Commons
// graphic; an article page added by dev/import-real-news.cjs may have none), every Commons file has a credit with a source page, an author and an allowed licence, no Commons picture is
// used twice, no two files are the same bytes, nothing else is in the folders, no drawn (SVG) picture remains (only the
// tab icon favicon.svg), and every JPEG is small enough for the page. Exits 1 with the list of problems.
// Usage: node dev/check-pictures.cjs   (from apps/dayline)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..'), img = path.join(pkg, 'gui/public/img'), real = path.join(pkg, 'gui/public/real');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const MAX_BYTES = 400 * 1024;
const UNCLEAR = /^(es )?https?:|no machine-readable|unknown author|author unknown|assumed|see file history|see below/i;
const problems = [];
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const isJpeg = f => { const b = fs.readFileSync(f); return b[0] === 0xff && b[1] === 0xd8; };

const index = read('gui/public/img/index.json'), credits = read('gui/public/img/credits.json').pictures;
const seed = read('data/evaluation/seed.json'), realSeed = read('data/real-news/seed.json');
const wanted = new Set(seed.editions.map(e => 'e/' + e.edition_id + '.jpg'));
const onDisk = new Set();
for (const dir of fs.readdirSync(img, {withFileTypes: true})) {
  if (dir.isDirectory()) { if (dir.name !== 'e') problems.push('Unexpected folder ' + dir.name); else for (const f of fs.readdirSync(path.join(img, dir.name))) onDisk.add(dir.name + '/' + f); }
  else if (!['index.json', 'credits.json'].includes(dir.name)) problems.push('Unexpected file ' + dir.name);
}
if (fs.existsSync(path.join(img, 'pictures.json'))) problems.push('The drawn pictures.json is still there');
for (const f of wanted) if (!onDisk.has(f)) problems.push('Missing picture ' + f);
const hashes = new Map();
function checkCommons(key, c, file) {
  if (!c) { problems.push('No credit for ' + key); return; }
  if (!/^https:\/\/commons\.wikimedia\.org\//.test(c.source_url || '')) problems.push('Credit without a Commons source page: ' + key);
  if (!c.author || c.author === 'Unknown' && !/^(cc0|public domain|pd)/i.test(c.license)) problems.push('Credit without an author: ' + key);
  // The five Commons graphics of the real-news snapshot are the refresh's, checked by its own rules.
  if (c.collected && !/^(cc0|public domain|pd)/i.test(c.license) && UNCLEAR.test(c.author || '')) problems.push('Author not named plainly: ' + key);
  if (!ALLOWED.test(c.license || '') || FORBIDDEN.test(c.license || '')) problems.push('Disallowed licence "' + c.license + '": ' + key);
  if (!/^e\//.test(key) && !c.collected && !/\.(png|webp)$/.test(key)) problems.push('Credit without a collection date: ' + key);
  if (/^e\//.test(key) && !c.collected) problems.push('Credit without a collection date: ' + key);
  const h = sha(file); if (hashes.has(h)) problems.push(key + ' and ' + hashes.get(h) + ' are the same picture under two Commons titles'); hashes.set(h, key);
}
for (const f of onDisk) {
  if (!wanted.has(f)) problems.push('Picture with no record: ' + f);
  if (!/\.jpg$/.test(f)) problems.push('Not a JPEG file name: ' + f);
  const full = path.join(img, f);
  if (!isJpeg(full)) problems.push('Not a JPEG: ' + f);
  if (fs.statSync(full).size > MAX_BYTES) problems.push('Too large: ' + f);
  checkCommons(f, credits[f], full);
}
// The real-news snapshot: every edition's picture exists with a sidecar; every stock photograph is a credited JPEG.
// Only an article page added by dev/import-real-news.cjs may have none: no picture was collected for those, and the page
// shows its no-picture form.
let stock = 0, unpictured = 0;
const {IMPORTS, importId} = require('./refresh-real-news.cjs'), imported = new Set(IMPORTS.items.map(importId));
const named = new Set(['fronts.json']);
for (const e of realSeed.editions) {
  const i = e.source.image; if (!i) { if (imported.has(e.edition_id)) unpictured++; else problems.push('Real-news edition without a picture: ' + e.edition_id); continue; }
  const name = i.file.replace(/^real\//, ''), side = name.replace(/\.[a-z]+$/, '.json');
  named.add(name); named.add(side);
  if (/\.svg$/.test(name) || i.credit === 'Dayline') problems.push('Drawn picture in the real-news snapshot: ' + e.edition_id);
  if (!fs.existsSync(path.join(real, name))) { problems.push('Missing real-news picture ' + name); continue; }
  if (!fs.existsSync(path.join(real, side))) problems.push('Missing sidecar ' + side);
  if (i.kind === 'stock') {
    stock++;
    if (!isJpeg(path.join(real, name))) problems.push('Not a JPEG: real/' + name);
    if (fs.statSync(path.join(real, name)).size > MAX_BYTES) problems.push('Too large: real/' + name);
    checkCommons('real/' + name, credits['real/' + name], path.join(real, name));
    if (i.source_url !== credits['real/' + name]?.source_url) problems.push('Sidecar and credits disagree: real/' + name);
  }
}
for (const f of fs.readdirSync(real)) if (!named.has(f)) problems.push('File in gui/public/real/ that no edition names: ' + f);
const svgs = [];
(function walk(d) { for (const x of fs.readdirSync(d, {withFileTypes: true})) x.isDirectory() ? walk(path.join(d, x.name)) : /\.svg$/i.test(x.name) && svgs.push(path.relative(pkg, path.join(d, x.name))); })(path.join(pkg, 'gui/public'));
for (const s of svgs) if (s !== 'gui/public/favicon.svg') problems.push('SVG picture file: ' + s);
// The same Commons page under two files is one picture used twice.
const seen = new Map();
for (const [f, c] of Object.entries(credits)) { if (seen.has(c.source_url)) problems.push(f + ' and ' + seen.get(c.source_url) + ' are the same Commons picture'); seen.set(c.source_url, f); }
for (const f of Object.keys(credits)) if (!(onDisk.has(f) || (f.startsWith('real/') && named.has(f.slice(5))))) problems.push('Credit for a missing file: ' + f);
// Alt text: the credit's short subject description, not the Commons title (which can name real people and places).
for (const [key, c] of Object.entries(credits)) if (c.collected && (!c.subject || c.subject.length > 60 || /\d/.test(c.subject))) problems.push('No plain subject description: ' + key);
// Every shipped picture has a description written by looking at it, and the credit carries that text.
const described = read('dev/pictures/descriptions.json').titles;
for (const [key, c] of Object.entries(credits)) {
  const d = described['File:' + c.title];
  if (!d) problems.push('No reviewed description: ' + key);
  else if (c.collected && c.subject !== d) problems.push('Description differs from the reviewed one: ' + key);
}
// A picture rejected in review is not shipped.
const rejected = new Set(Object.keys(read('dev/pictures/rejected.json').titles));
for (const [key, c] of Object.entries(credits)) if (rejected.has('File:' + c.title)) problems.push('Rejected picture still shipped: ' + key);
for (const e of seed.editions) if (!index.editions[e.edition_id] || index.editions[e.edition_id][0] !== 'e/' + e.edition_id + '.jpg' || index.editions[e.edition_id][1] !== credits['e/' + e.edition_id + '.jpg']?.subject + ' (photograph)') problems.push('index.json: wrong entry for ' + e.edition_id);
for (const s of new Set(seed.editions.map(e => e.story_id))) if (!onDisk.has(index.stories[s])) problems.push('index.json: no picture for story ' + s);
if (Object.keys(index.editions).length !== seed.editions.length) problems.push('index.json lists ' + Object.keys(index.editions).length + ' editions for ' + seed.editions.length);

if (problems.length) { console.error(problems.length + ' problems:\n' + problems.slice(0, 60).join('\n')); process.exit(1); }
const bytes = [...onDisk].reduce((s, f) => s + fs.statSync(path.join(img, f)).size, 0);
console.log('ok: ' + onDisk.size + ' evaluation photographs (' + bytes + ' bytes) and ' + stock + ' real-news stock photographs (' + unpictured + ' imported articles have none), each with an allowed licence and its own Commons page; no drawn pictures; the only SVG is favicon.svg');
