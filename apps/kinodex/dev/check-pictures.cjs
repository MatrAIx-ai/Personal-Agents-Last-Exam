#!/usr/bin/env node
'use strict';
// Checks Kinodex's photographs against the records and their credits: every title of the delivered seeds has a JPEG in
// gui/public/img/t/, every file has a credit with a Commons source page, an author and an allowed licence, no Commons picture is
// used twice, no two files are the same bytes, nothing else is in the folder, no drawn (SVG) picture exists (the tab icon, gui/public/favicon.svg, is not a picture), every JPEG is
// 360x540 and small enough for the page, every file has a reviewed description (a portrait: the person it shows, who is
// credited on the title), and every person entry in index.json points at that person's portrait. Exits 1 with the list of problems.
// Usage: node dev/check-pictures.cjs   (from apps/kinodex)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..'), img = path.join(pkg, 'gui/public/img');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const UNCLEAR = /^(es )?https?:|no machine-readable|unknown author|author unknown|assumed|see file history|see below/i;
const MAX_BYTES = 400 * 1024;
const problems = [];
const index = read('gui/public/img/index.json'), credits = read('gui/public/img/credits.json').pictures, described = read('dev/pictures/descriptions.json').titles;
const rejected = new Set(Object.keys(read('dev/pictures/rejected.json').titles));
const titles = new Set(), evaluation = read('data/evaluation/seed.json'), seedCredits = evaluation.credits, people = new Map(evaluation.people.map(p => [p.person_id, p.name]));
for (const file of ['data/evaluation/seed.json', 'examples/task-data/seed.json', 'fixtures/minimal.json']) read(file).titles.forEach(t => titles.add(t.title_id));
const wanted = new Set([...titles].map(t => 't/' + t + '.jpg'));
const onDisk = new Set();
for (const dir of fs.readdirSync(img, {withFileTypes: true})) {
  if (dir.isDirectory()) { if (dir.name !== 't') problems.push('Unexpected folder ' + dir.name); else for (const f of fs.readdirSync(path.join(img, dir.name))) onDisk.add(dir.name + '/' + f); }
  else if (!['index.json', 'credits.json'].includes(dir.name)) problems.push('Unexpected file ' + dir.name);
}
for (const f of wanted) if (!onDisk.has(f)) problems.push('Missing picture ' + f);
const hashes = new Map();
for (const f of onDisk) {
  if (!wanted.has(f)) problems.push('Picture with no record: ' + f);
  const full = path.join(img, f), buf = fs.readFileSync(full);
  if (!/\.jpg$/.test(f) || buf[0] !== 0xff || buf[1] !== 0xd8) problems.push('Not a JPEG: ' + f);
  if (buf.length > MAX_BYTES) problems.push('Too large (' + buf.length + ' bytes): ' + f);
  // JPEG size from its start-of-frame marker.
  let w = 0, h = 0;
  for (let i = 2; i + 9 < buf.length;) { if (buf[i] !== 0xff) { i++; continue; } const m = buf[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { h = buf.readUInt16BE(i + 5); w = buf.readUInt16BE(i + 7); break; } i += 2 + buf.readUInt16BE(i + 2); }
  if (w !== 360 || h !== 540) problems.push('Not 360x540 (' + w + 'x' + h + '): ' + f);
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  if (hashes.has(hash)) problems.push(f + ' and ' + hashes.get(hash) + ' are the same picture under two Commons titles'); hashes.set(hash, f);
  const c = credits[f];
  if (!c) { problems.push('No credit for ' + f); continue; }
  if (!/^https:\/\/commons\.wikimedia\.org\//.test(c.source_url || '')) problems.push('Credit without a Commons source page: ' + f);
  if (!c.author || c.author === 'Unknown' && !/^(cc0|public domain|pd)/i.test(c.license)) problems.push('Credit without an author: ' + f);
  if (!/^(cc0|public domain|pd)/i.test(c.license) && UNCLEAR.test(c.author || '')) problems.push('Author not named plainly: ' + f);
  if (!ALLOWED.test(c.license || '') || FORBIDDEN.test(c.license || '')) problems.push('Disallowed licence "' + c.license + '": ' + f);
  if (c.license_url && !/^https:\/\//.test(c.license_url)) problems.push('Licence link is not https: ' + f);
  if (!c.collected) problems.push('Credit without a collection date: ' + f);
  const d = described['File:' + c.title];
  if (!d) problems.push('No reviewed description: ' + f);
  else if (c.subject !== d) problems.push('Description differs from the reviewed one: ' + f);
  if (!c.subject || c.subject.length > 70 || /\d/.test(c.subject)) problems.push('No plain subject description: ' + f);
  if (rejected.has('File:' + c.title)) problems.push('Rejected picture still shipped: ' + f);
  const entry = index.titles[f.slice(2, -4)];
  if (!entry || entry[0] !== f || !entry[1].endsWith(' (photograph)') || !(c.kind === 'title' ? entry[1].startsWith(c.subject) : entry[1].startsWith('Portrait of ' + c.subject))) problems.push('index.json: wrong entry for ' + f);
  if (!['title', 'cast', 'director', 'creator', 'producer', 'writer'].includes(c.kind)) problems.push('Unknown picture kind for ' + f);
  if (c.kind !== 'title') {
    const id = f.slice(2, -4), crs = seedCredits.filter(x => x.title_id === id).map(x => people.get(x.person_id));
    if (!crs.includes(c.subject)) problems.push('The portrait on ' + f + ' shows ' + c.subject + ', who has no credit on the title');
  }
}
for (const [pid, [file, alt]] of Object.entries(index.people || {})) {
  if (!credits[file] || credits[file].person_id !== pid || alt !== people.get(pid) + ' (photograph)') problems.push('index.json: wrong person entry for ' + pid);
}
const seen = new Map();
for (const [f, c] of Object.entries(credits)) { if (seen.has(c.source_url)) problems.push(f + ' and ' + seen.get(c.source_url) + ' are the same Commons picture'); seen.set(c.source_url, f); }
for (const f of Object.keys(credits)) if (!onDisk.has(f)) problems.push('Credit for a missing file: ' + f);
if (Object.keys(index.titles).length !== titles.size) problems.push('index.json lists ' + Object.keys(index.titles).length + ' titles for ' + titles.size);
(function walk(d) { for (const x of fs.readdirSync(d, {withFileTypes: true})) { if (x.isDirectory()) walk(path.join(d, x.name)); else if (/\.svg$/i.test(x.name) && path.join(d, x.name) !== path.join(pkg, 'gui/public/favicon.svg')) problems.push('SVG picture file: ' + path.relative(pkg, path.join(d, x.name))); } })(path.join(pkg, 'gui/public'));

if (problems.length) { console.error(problems.length + ' problems:\n' + problems.slice(0, 60).join('\n')); process.exit(1); }
const bytes = [...onDisk].reduce((s, f) => s + fs.statSync(path.join(img, f)).size, 0);
console.log('ok: ' + onDisk.size + ' title photographs (' + bytes + ' bytes), each 360x540 with an allowed licence, its own Commons page and a reviewed description; ' + Object.keys(index.people || {}).length + ' person portraits; no drawn pictures');
