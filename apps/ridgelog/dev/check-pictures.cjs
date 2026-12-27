#!/usr/bin/env node
'use strict';
// Checks gui/public/img/ against the records and its credits: every trail (twice), area and overnight zone has a JPEG, every file
// has a credit with a source page, an author and an allowed licence, no Commons picture is used twice, nothing else is in
// the folder, and every file is small enough for the page. Exits 1 with the list of problems.
// Usage: node dev/check-pictures.cjs   (from apps/ridgelog)
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '..'), img = path.join(pkg, 'gui/public/img');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const MAX_BYTES = 400 * 1024;
const problems = [];

const index = read('gui/public/img/index.json'), credits = read('gui/public/img/credits.json').pictures;
const wanted = new Set(), trails = new Set(), places = new Set();
for (const file of ['data/evaluation/seed.json', 'data/evaluation/arjun/seed.json', 'fixtures/minimal.json', 'examples/task-data/seed.json']) {
  const seed = read(file);
  seed.trails.forEach(t => trails.add(t.trail_id)); seed.areas.forEach(a => places.add(a.area_id)); seed.zones.forEach(z => places.add(z.zone_id));
}
for (const t of trails) { wanted.add('trail/' + t + '.jpg'); wanted.add('view/' + t + '.jpg'); }
for (const p of places) wanted.add('place/' + p + '.jpg');

const onDisk = new Set();
for (const dir of fs.readdirSync(img, {withFileTypes: true})) {
  if (dir.isDirectory()) for (const f of fs.readdirSync(path.join(img, dir.name))) onDisk.add(dir.name + '/' + f);
  else if (!['index.json', 'credits.json'].includes(dir.name)) problems.push('Unexpected file ' + dir.name);
}
for (const f of wanted) if (!onDisk.has(f)) problems.push('Missing picture ' + f);
for (const f of onDisk) {
  if (!wanted.has(f)) problems.push('Picture with no record: ' + f);
  if (!/\.jpg$/.test(f)) problems.push('Not a JPEG file name: ' + f);
  const full = path.join(img, f), buf = fs.readFileSync(full);
  if (buf[0] !== 0xff || buf[1] !== 0xd8) problems.push('Not a JPEG: ' + f);
  if (buf.length > MAX_BYTES) problems.push('Too large (' + buf.length + ' bytes): ' + f);
  const c = credits[f];
  if (!c) { problems.push('No credit for ' + f); continue; }
  if (!/^https:\/\/commons\.wikimedia\.org\//.test(c.source_url || '')) problems.push('Credit without a Commons source page: ' + f);
  if (!c.author || c.author === 'Unknown' && !/^(cc0|public domain|pd)/i.test(c.license)) problems.push('Credit without an author: ' + f);
  if (c.license_url && !/^https:\/\//.test(c.license_url)) problems.push('Licence link is not https: ' + f);
  if (!ALLOWED.test(c.license || '') || FORBIDDEN.test(c.license || '')) problems.push('Disallowed licence "' + c.license + '": ' + f);
  if (!c.collected) problems.push('Credit without a collection date: ' + f);
}
// The same picture under two Commons titles (a re-upload) would have two source pages and one file: compare the bytes.
const byBytes = new Map();
for (const f of onDisk) { const h = require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(img, f))).digest('hex'); if (byBytes.has(h)) problems.push(f + ' and ' + byBytes.get(h) + ' are the same picture under two Commons titles'); byBytes.set(h, f); }
for (const f of Object.keys(credits)) if (!onDisk.has(f)) problems.push('Credit for a missing file: ' + f);
const seen = new Map();
for (const [f, c] of Object.entries(credits)) { if (seen.has(c.source_url)) problems.push(f + ' and ' + seen.get(c.source_url) + ' are the same Commons picture'); seen.set(c.source_url, f); }
if (index.trails.length !== trails.size) problems.push('index.json lists ' + index.trails.length + ' trail pictures for ' + trails.size + ' trails');
if (index.views.length !== trails.size) problems.push('index.json lists ' + index.views.length + ' view pictures for ' + trails.size + ' trails');
if (index.places.length !== places.size) problems.push('index.json lists ' + index.places.length + ' place pictures for ' + places.size + ' areas and zones');

if (problems.length) { console.error(problems.length + ' problems:\n' + problems.slice(0, 60).join('\n')); process.exit(1); }
const bytes = [...onDisk].reduce((s, f) => s + fs.statSync(path.join(img, f)).size, 0);
console.log('ok: ' + onDisk.size + ' pictures (' + trails.size + ' trails twice, ' + places.size + ' areas and zones), ' + bytes + ' bytes, each with an allowed licence and its own Commons page');
