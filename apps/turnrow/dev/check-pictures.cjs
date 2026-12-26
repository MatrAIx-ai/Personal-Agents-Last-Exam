#!/usr/bin/env node
'use strict';
// Checks gui/public/img/ against the records and its credits: every show title of every delivered seed has its performer's
// or (for a Volksoper production) its genre's picture, every venue its photograph and seating plan, and every section a
// view of its level, as dev/pictures/choices.cjs assigns them; every file has a credit with a Commons source page, a named
// author (or CC0 / public domain), an allowed licence with its https link, a collection date, the reviewed description of
// dev/pictures/descriptions.json and the sha256 of the file's bytes, which must match; no Commons file is used twice (by page or by bytes), no refused file ships, nothing else is
// in the folder (no nested folder), a chart's width and height in index.json are its own, and every file is small enough
// for the page. The account picture (person/silhouette.png, dev/pictures/choices.cjs PERSON) is checked the same way, as a
// PNG: Commons' own rendering of an SVG file, kept unchanged, with its width and height in index.json its own. No picture
// is drawn: the page's only SVG is its icon (gui/public/favicon.svg). Exits 1 with the problems.
// Usage: node dev/check-pictures.cjs   (from apps/turnrow)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..'), img = path.join(pkg, 'gui/public/img');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const C = require('./pictures/choices.cjs');
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fal|fair use|non-?commercial|no derivatives)\b/i;
const MAX_BYTES = 400 * 1024;
const problems = [];

const index = read('gui/public/img/index.json'), credits = read('gui/public/img/credits.json').pictures;
const genre = new Map(read('data/real/events.json').events.map(e => [e.event_id, e.facts?.genre]));
const shows = new Map(), venues = new Map();
for (const file of ['data/evaluation/seed.json', 'fixtures/sell-pair.json', 'fixtures/two-seats.json', 'fixtures/never-arrived.json', 'examples/task-data/seed.json']) {
  const seed = read(file);
  for (const s of seed.shows) if (!shows.has(s.title)) shows.set(s.title, {...s, genre: genre.get(s.show_id)});
  for (const v of seed.venues) { const had = venues.get(v.venue_id); if (!had) venues.set(v.venue_id, {...v, sections: [...v.sections]}); else for (const s of v.sections) if (!had.sections.some(x => x.section_id === s.section_id)) had.sections.push(s); }
}
const wanted = new Map(); // file -> the Commons title chosen for it
const want = (file, title) => { if (!title) problems.push('No picture chosen for ' + file); else if (wanted.has(file) && wanted.get(file) !== title) problems.push('Two choices for ' + file); else wanted.set(file, title); };
for (const s of shows.values()) want(C.showFile(s, s.genre), C.showChoice(s, s.genre));
let sections = 0;
for (const v of venues.values()) {
  want('venue/' + v.venue_id + '.jpg', C.VENUE[v.venue_id]);
  want(C.chartFile(v.venue_id), C.chartChoice(v.venue_id));
  for (const level of C.levelsOf(v)) (C.VIEW[v.venue_id]?.[level] || []).forEach((t, i) => want(C.viewFile(v.venue_id, level, i + 1), t));
  sections += v.sections.length;
}
want(C.PERSON.file, C.PERSON.title);

const onDisk = new Set();
for (const dir of fs.readdirSync(img, {withFileTypes: true})) {
  if (dir.isDirectory()) for (const f of fs.readdirSync(path.join(img, dir.name), {withFileTypes: true})) { if (f.isDirectory()) problems.push('Nested folder ' + dir.name + '/' + f.name); else onDisk.add(dir.name + '/' + f.name); }
  else if (!['index.json', 'credits.json'].includes(dir.name)) problems.push('Unexpected file ' + dir.name);
}
for (const f of wanted.keys()) if (!onDisk.has(f)) problems.push('Missing picture ' + f);
const rejected = read('dev/pictures/rejected.json').titles, described = read('dev/pictures/descriptions.json').titles;
// A JPEG's pixel size, from its frame header.
function jpegSize(buf) {
  for (let i = 2; i < buf.length - 9;) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1], len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  return null;
}
// A PNG's pixel size, from its IHDR chunk (the first one, right after the signature).
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const pngSize = buf => buf.length >= 24 && buf.toString('latin1', 12, 16) === 'IHDR' ? [buf.readUInt32BE(16), buf.readUInt32BE(20)] : null;
const sizes = new Map();
for (const f of onDisk) {
  // Only the person/ folder holds PNG files; every other picture is a JPEG.
  const png = f.startsWith('person/');
  if (!wanted.has(f)) problems.push('Picture with no record: ' + f);
  if (!(png ? /\.png$/ : /\.jpg$/).test(f)) problems.push((png ? 'Not a PNG file name: ' : 'Not a JPEG file name: ') + f);
  const buf = fs.readFileSync(path.join(img, f)), sha = crypto.createHash('sha256').update(buf).digest('hex');
  if (png ? !buf.subarray(0, 8).equals(PNG) : buf[0] !== 0xff || buf[1] !== 0xd8) problems.push((png ? 'Not a PNG: ' : 'Not a JPEG: ') + f);
  if (buf.length > MAX_BYTES) problems.push('Too large (' + buf.length + ' bytes): ' + f);
  sizes.set(f, png ? pngSize(buf) : jpegSize(buf));
  if (png && !sizes.get(f)) problems.push('No pixel size in the PNG header: ' + f);
  if (!f.startsWith('chart/') && !png && String(sizes.get(f)) !== '640,384') problems.push('Not 640x384: ' + f);
  const c = credits[f];
  if (!c) { problems.push('No credit for ' + f); continue; }
  if (wanted.has(f) && c.title !== wanted.get(f)) problems.push('Credit names ' + c.title + ', the choice is ' + wanted.get(f) + ': ' + f);
  if (!/^https:\/\/commons\.wikimedia\.org\//.test(c.source_url || '')) problems.push('Credit without a Commons source page: ' + f);
  if (!c.author || (c.author === 'Unknown' && !/^(cc0|public domain|pd)/i.test(c.license))) problems.push('Credit without an author: ' + f);
  if (/@|https?:/.test(c.author || '')) problems.push('Credit author holds an address: ' + f);
  if (!/^https:\/\//.test(c.license_url || '')) problems.push('Credit without an https licence link: ' + f);
  // The bytes are pinned: a changed, cut or swapped file fails even when its header still reads right.
  if (!/^[0-9a-f]{64}$/.test(c.sha256 || '')) problems.push('Credit without the file\'s sha256: ' + f);
  else if (c.sha256 !== sha) problems.push('File bytes differ from the sha256 in its credit: ' + f);
  if (!ALLOWED.test(c.license || '') || FORBIDDEN.test(c.license || '')) problems.push('Disallowed licence "' + c.license + '": ' + f);
  if (!c.collected) problems.push('Credit without a collection date: ' + f);
  if (rejected['File:' + c.title]) problems.push('Refused picture still shipped: ' + f);
  const d = described['File:' + c.title];
  if (!d) problems.push('No reviewed description: ' + f);
  else if (c.subject !== d) problems.push('Description differs from the reviewed one: ' + f);
  if (!c.subject || c.subject.length > 80) problems.push('No short subject description: ' + f);
}
// The same picture under two Commons titles (a re-upload) would have two source pages and one file: compare the bytes.
const byBytes = new Map();
for (const f of onDisk) { const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(img, f))).digest('hex'); if (byBytes.has(h)) problems.push(f + ' and ' + byBytes.get(h) + ' are the same picture'); byBytes.set(h, f); }
for (const f of Object.keys(credits)) if (!onDisk.has(f)) problems.push('Credit for a missing file: ' + f);
const seen = new Map();
for (const [f, c] of Object.entries(credits)) { if (seen.has(c.source_url)) problems.push(f + ' and ' + seen.get(c.source_url) + ' are the same Commons picture'); seen.set(c.source_url, f); }
// index.json: the picture and the reviewed description of every record.
for (const s of shows.values()) { const e = index.shows[C.slug(s.title)], f = C.showFile(s, s.genre); if (!e || e[0] !== f || e[1] !== credits[f]?.subject) problems.push('index.json: wrong entry for show ' + s.title); }
for (const v of venues.values()) {
  const f = 'venue/' + v.venue_id + '.jpg', e = index.venues[v.venue_id]; if (!e || e[0] !== f || e[1] !== credits[f]?.subject) problems.push('index.json: wrong entry for venue ' + v.venue_id);
  const cf = C.chartFile(v.venue_id), ce = index.charts?.[v.venue_id];
  if (!ce || ce[0] !== cf || ce[1] !== credits[cf]?.subject || String(ce.slice(2)) !== String(sizes.get(cf))) problems.push('index.json: wrong entry for chart ' + v.venue_id);
  for (const s of v.sections) { const k = v.venue_id + '-' + s.section_id, g = C.viewFor(v, s), x = index.views[k]; if (!x || x[0] !== g || x[1] !== credits[g]?.subject) problems.push('index.json: wrong entry for view ' + k); }
}
const pe = index.person;
if (!pe || pe[0] !== C.PERSON.file || pe[1] !== credits[C.PERSON.file]?.subject || String(pe.slice(2)) !== String(sizes.get(C.PERSON.file))) problems.push('index.json: wrong entry for the account picture');
const titles = new Set([...shows.values()].map(s => C.slug(s.title)));
if (Object.keys(index.shows).length !== titles.size) problems.push('index.json lists ' + Object.keys(index.shows).length + ' show pictures for ' + titles.size + ' titles');
if (Object.keys(index.venues).length !== venues.size) problems.push('index.json lists ' + Object.keys(index.venues).length + ' venue pictures for ' + venues.size + ' venues');
if (Object.keys(index.charts || {}).length !== venues.size) problems.push('index.json lists ' + Object.keys(index.charts || {}).length + ' charts for ' + venues.size + ' venues');
if (Object.keys(index.views).length !== sections) problems.push('index.json lists ' + Object.keys(index.views).length + ' views for ' + sections + ' sections');
// No drawn picture: no SVG besides the page's icon, and no canvas in the page.
(function walk(d) { for (const x of fs.readdirSync(d, {withFileTypes: true})) x.isDirectory() ? walk(path.join(d, x.name)) : /\.svg$/i.test(x.name) && path.relative(pkg, path.join(d, x.name)) !== 'gui/public/favicon.svg' && problems.push('SVG picture file: ' + path.relative(pkg, path.join(d, x.name))); })(path.join(pkg, 'gui'));
if (/<canvas|getContext\(/.test(fs.readFileSync(path.join(pkg, 'gui/src/app.js'), 'utf8'))) problems.push('gui/src/app.js draws on a canvas');

if (problems.length) { console.error(problems.length + ' problems:\n' + problems.slice(0, 60).join('\n')); process.exit(1); }
const bytes = [...onDisk].reduce((s, f) => s + fs.statSync(path.join(img, f)).size, 0);
const count = k => [...onDisk].filter(f => f.startsWith(k + '/')).length;
const licences = Object.values(credits).reduce((m, c) => { const k = c.license.replace(/ \d.*$/, '').replace(/^cc0$/i, 'CC0'); m[k] = (m[k] || 0) + 1; return m; }, {});
console.log('ok: ' + onDisk.size + ' pictures, ' + bytes + ' bytes: ' + count('show') + ' event pictures for ' + titles.size + ' show titles, ' + count('venue') + ' venue pictures, ' + count('chart') + ' seating plans, '
  + count('view') + ' view pictures for ' + sections + ' sections, ' + count('person') + ' account picture; licences ' + JSON.stringify(licences) + '; each with a Commons page, an author, an allowed licence with its link, a reviewed description and the sha256 its bytes match; none refused or used twice');
