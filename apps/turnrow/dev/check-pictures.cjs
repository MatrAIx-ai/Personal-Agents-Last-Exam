#!/usr/bin/env node
'use strict';
// Checks gui/public/img/ against the records and its credits: every show title, venue and level of a venue has its JPEGs and every section a view, every file
// has a credit with a Commons source page, a named author (or CC0 / public domain), an allowed licence, a collection date
// and a reviewed description, no Commons picture is used twice (by page or by bytes), no rejected picture ships, nothing
// else is in the folder (no SVG, no nested folder), and every file is small enough for the page. Exits 1 with the problems.
// Usage: node dev/check-pictures.cjs   (from apps/turnrow)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..'), img = path.join(pkg, 'gui/public/img');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const MAX_BYTES = 400 * 1024;
const problems = [];
const Q = require('./pictures/queries.cjs'), slug = Q.slug;

const index = read('gui/public/img/index.json'), credits = read('gui/public/img/credits.json').pictures;
const wanted = new Set(), titles = new Set(), venues = new Map();
for (const file of ['data/evaluation/seed.json', 'fixtures/sell-pair.json', 'fixtures/two-seats.json', 'fixtures/never-arrived.json', 'examples/task-data/seed.json']) {
  const seed = read(file);
  seed.shows.forEach(s => titles.add(s.title));
  // A venue's sections are the union over the seeds (the smoke fixtures hold a few of the evaluation dataset's).
  for (const v of seed.venues) { const had = venues.get(v.venue_id); if (!had) venues.set(v.venue_id, {...v, sections: [...v.sections]}); else for (const s of v.sections) if (!had.sections.some(x => x.section_id === s.section_id)) had.sections.push(s); }
}
for (const t of titles) wanted.add('show/' + slug(t) + '.jpg');
let sections = 0;
for (const v of venues.values()) {
  wanted.add('venue/' + v.venue_id + '.jpg');
  for (const level of new Set(v.sections.map(s => s.level))) for (let n = 1; n <= Q.viewCount(v.venue_id, level); n++) wanted.add(Q.viewFile(v.venue_id, level, n));
  sections += v.sections.length;
}

const onDisk = new Set();
for (const dir of fs.readdirSync(img, {withFileTypes: true})) {
  if (dir.isDirectory()) for (const f of fs.readdirSync(path.join(img, dir.name), {withFileTypes: true})) { if (f.isDirectory()) problems.push('Nested folder ' + dir.name + '/' + f.name); else onDisk.add(dir.name + '/' + f.name); }
  else if (!['index.json', 'credits.json'].includes(dir.name)) problems.push('Unexpected file ' + dir.name);
}
for (const f of wanted) if (!onDisk.has(f)) problems.push('Missing picture ' + f);
const rejected = new Set(Object.keys(read('dev/pictures/rejected.json').titles));
const described = read('dev/pictures/descriptions.json').titles;
for (const f of onDisk) {
  if (!wanted.has(f)) problems.push('Picture with no record: ' + f);
  if (!/\.jpg$/.test(f)) problems.push('Not a JPEG file name: ' + f);
  const buf = fs.readFileSync(path.join(img, f));
  if (buf[0] !== 0xff || buf[1] !== 0xd8) problems.push('Not a JPEG: ' + f);
  if (buf.length > MAX_BYTES) problems.push('Too large (' + buf.length + ' bytes): ' + f);
  const c = credits[f];
  if (!c) { problems.push('No credit for ' + f); continue; }
  if (!/^https:\/\/commons\.wikimedia\.org\//.test(c.source_url || '')) problems.push('Credit without a Commons source page: ' + f);
  if (!c.author || c.author === 'Unknown' && !/^(cc0|public domain|pd)/i.test(c.license)) problems.push('Credit without an author: ' + f);
  if (c.license_url && !/^https:\/\//.test(c.license_url)) problems.push('Licence link is not https: ' + f);
  if (!ALLOWED.test(c.license || '') || FORBIDDEN.test(c.license || '')) problems.push('Disallowed licence "' + c.license + '": ' + f);
  if (!c.collected) problems.push('Credit without a collection date: ' + f);
  if (rejected.has('File:' + c.title)) problems.push('Rejected picture still shipped: ' + f);
  const d = described['File:' + c.title];
  if (!d) problems.push('No reviewed description: ' + f);
  else if (c.subject !== d) problems.push('Description differs from the reviewed one: ' + f);
  if (!c.subject || c.subject.length > 70 || /\d/.test(c.subject)) problems.push('No plain subject description: ' + f);
}
// The same picture under two Commons titles (a re-upload) would have two source pages and one file: compare the bytes.
const byBytes = new Map();
for (const f of onDisk) { const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(img, f))).digest('hex'); if (byBytes.has(h)) problems.push(f + ' and ' + byBytes.get(h) + ' are the same picture under two Commons titles'); byBytes.set(h, f); }
for (const f of Object.keys(credits)) if (!onDisk.has(f)) problems.push('Credit for a missing file: ' + f);
const seen = new Map();
for (const [f, c] of Object.entries(credits)) { if (seen.has(c.source_url)) problems.push(f + ' and ' + seen.get(c.source_url) + ' are the same Commons picture'); seen.set(c.source_url, f); }
// index.json: the picture and the reviewed description of every record.
for (const t of titles) { const e = index.shows[slug(t)], f = 'show/' + slug(t) + '.jpg'; if (!e || e[0] !== f || e[1] !== credits[f]?.subject) problems.push('index.json: wrong entry for show ' + t); }
for (const v of venues.values()) {
  const f = 'venue/' + v.venue_id + '.jpg', e = index.venues[v.venue_id]; if (!e || e[0] !== f || e[1] !== credits[f]?.subject) problems.push('index.json: wrong entry for venue ' + v.venue_id);
  for (const s of v.sections) { const k = v.venue_id + '-' + s.section_id, g = Q.viewFor(v, s), x = index.views[k]; if (!x || x[0] !== g || x[1] !== credits[g]?.subject) problems.push('index.json: wrong entry for view ' + k); }
}
if (Object.keys(index.shows).length !== titles.size) problems.push('index.json lists ' + Object.keys(index.shows).length + ' show pictures for ' + titles.size + ' titles');
if (Object.keys(index.venues).length !== venues.size) problems.push('index.json lists ' + Object.keys(index.venues).length + ' venue pictures for ' + venues.size + ' venues');
if (Object.keys(index.views).length !== sections) problems.push('index.json lists ' + Object.keys(index.views).length + ' views for ' + sections + ' sections');
// No SVG or drawn picture besides the page's own files.
(function walk(d) { for (const x of fs.readdirSync(d, {withFileTypes: true})) x.isDirectory() ? walk(path.join(d, x.name)) : /\.svg$/i.test(x.name) && problems.push('SVG picture file: ' + path.relative(pkg, path.join(d, x.name))); })(path.join(pkg, 'gui/public'));

if (problems.length) { console.error(problems.length + ' problems:\n' + problems.slice(0, 60).join('\n')); process.exit(1); }
const bytes = [...onDisk].reduce((s, f) => s + fs.statSync(path.join(img, f)).size, 0);
console.log('ok: ' + onDisk.size + ' pictures (' + titles.size + ' show titles, ' + venues.size + ' venues, ' + [...onDisk].filter(f => f.startsWith('view/')).length + ' view pictures for ' + sections + ' sections), ' + bytes + ' bytes, each with an allowed licence, its own Commons page and a reviewed description; no drawn pictures');
