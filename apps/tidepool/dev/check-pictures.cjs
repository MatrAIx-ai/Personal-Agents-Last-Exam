#!/usr/bin/env node
'use strict';
// Checks Tidepool's photographs against the records and their credits: every album, artist and show has a JPEG in
// gui/public/img/ (a/, r/, s/), every file has a credit with a Commons source page, a named author and an allowed
// licence, no Commons picture is used twice, no two files are the same bytes, nothing else is in the folder, no drawn (SVG)
// picture exists, every JPEG is small enough for the page, every picture has a reviewed description that is its alt
// text, and no rejected picture is shipped. Exits 1 with the list of problems.
// Usage: node dev/check-pictures.cjs   (from apps/tidepool)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..'), img = path.join(pkg, 'gui/public/img');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const UNCLEAR = /^(es )?https?:|no machine-readable|unknown author|author unknown|assumed|see file history|see below/i;
const MAX_BYTES = 400 * 1024;
const problems = [];
const index = read('gui/public/img/index.json'), credits = read('gui/public/img/credits.json').pictures;
const wanted = new Map(), names = {a: 'albums', r: 'artists', s: 'shows'};
for (const file of ['data/evaluation/seed.json', 'fixtures/minimal.json', 'examples/task-data/seed.json']) {
  const seed = read(file);
  for (const a of seed.albums) wanted.set('a/' + a.album_id + '.jpg', a.album_id);
  for (const a of seed.artists) wanted.set('r/' + a.artist_id + '.jpg', a.artist_id);
  for (const s of seed.shows) wanted.set('s/' + s.show_id + '.jpg', s.show_id);
}
const onDisk = new Set();
for (const dir of fs.readdirSync(img, {withFileTypes: true})) {
  if (dir.isDirectory()) { if (!names[dir.name]) problems.push('Unexpected folder ' + dir.name); else for (const f of fs.readdirSync(path.join(img, dir.name))) onDisk.add(dir.name + '/' + f); }
  else if (!['index.json', 'credits.json'].includes(dir.name)) problems.push('Unexpected file ' + dir.name);
}
for (const f of wanted.keys()) if (!onDisk.has(f)) problems.push('Missing picture ' + f);
const described = read('dev/pictures/descriptions.json').titles, rejected = new Set(Object.keys(read('dev/pictures/rejected.json').titles));
const hashes = new Map(), pages = new Map();
for (const f of onDisk) {
  if (!wanted.has(f)) problems.push('Picture with no record: ' + f);
  const buf = fs.readFileSync(path.join(img, f));
  if (!/\.jpg$/.test(f) || buf[0] !== 0xff || buf[1] !== 0xd8) problems.push('Not a JPEG: ' + f);
  if (buf.length > MAX_BYTES) problems.push('Too large (' + buf.length + ' bytes): ' + f);
  const h = crypto.createHash('sha256').update(buf).digest('hex');
  if (hashes.has(h)) problems.push(f + ' and ' + hashes.get(h) + ' are the same picture under two Commons titles'); hashes.set(h, f);
  const c = credits[f];
  if (!c) { problems.push('No credit for ' + f); continue; }
  if (!/^https:\/\/commons\.wikimedia\.org\//.test(c.source_url || '')) problems.push('Credit without a Commons source page: ' + f);
  if (!c.author || c.author === 'Unknown' && !/^(cc0|public domain|pd)/i.test(c.license) || !/^(cc0|public domain|pd)/i.test(c.license) && UNCLEAR.test(c.author)) problems.push('Credit without a named author: ' + f);
  if (!ALLOWED.test(c.license || '') || FORBIDDEN.test(c.license || '')) problems.push('Disallowed licence "' + c.license + '": ' + f);
  if (!c.collected) problems.push('Credit without a collection date: ' + f);
  if (pages.has(c.source_url)) problems.push(f + ' and ' + pages.get(c.source_url) + ' are the same Commons picture'); pages.set(c.source_url, f);
  const d = described['File:' + c.title];
  if (!d) problems.push('No reviewed description: ' + f);
  else if (c.subject !== d) problems.push('Credit and reviewed description differ: ' + f);
  if (d && (d.length > 70 || /\d/.test(d))) problems.push('Description not plain (long, or with digits): ' + f);
  if (rejected.has('File:' + c.title)) problems.push('Rejected picture still shipped: ' + f);
  const [kind] = f.split('/'), entry = index[names[kind]]?.[wanted.get(f)];
  if (!entry || entry[0] !== f || entry[1] !== d + ' (photograph)') problems.push('index.json: wrong entry for ' + f);
}
for (const f of Object.keys(credits)) if (!onDisk.has(f)) problems.push('Credit for a missing file: ' + f);
for (const k of Object.values(names)) if (Object.keys(index[k] || {}).length !== [...wanted.keys()].filter(f => names[f[0]] === k).length) problems.push('index.json lists a different number of ' + k);
const svgs = [];
(function walk(d) { for (const x of fs.readdirSync(d, {withFileTypes: true})) x.isDirectory() ? walk(path.join(d, x.name)) : /\.svg$/i.test(x.name) && svgs.push(path.relative(pkg, path.join(d, x.name))); })(path.join(pkg, 'gui/public'));
for (const s of svgs) problems.push('Drawn (SVG) file: ' + s);

if (problems.length) { console.error(problems.length + ' problems:\n' + problems.slice(0, 60).join('\n')); process.exit(1); }
const bytes = [...onDisk].reduce((s, f) => s + fs.statSync(path.join(img, f)).size, 0);
console.log('ok: ' + onDisk.size + ' photographs (' + bytes + ' bytes) for ' + [...wanted.keys()].filter(f => f[0] === 'a').length + ' albums, ' + [...wanted.keys()].filter(f => f[0] === 'r').length + ' artists and ' + [...wanted.keys()].filter(f => f[0] === 's').length + ' shows, each with an allowed licence, a named author, its own Commons page and a reviewed description; no drawn pictures');
