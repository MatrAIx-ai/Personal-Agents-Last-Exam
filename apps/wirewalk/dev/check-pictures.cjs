#!/usr/bin/env node
'use strict';
// Checks gui/public/img/ against the records and its credits: every organization has an avatar photograph, every account a
// banner and every link a card picture (all JPEG); people have no avatar file (the page draws their initials); every file has a
// credit with a Commons source page, a named author (unless CC0 or public domain) and an allowed licence; no Commons picture
// is used twice, no two files are byte-identical, no title of dev/pictures/rejected.json is in use, nothing else is in the
// folder, and every file is small enough for the page. Exits 1 with the list of problems.
// Usage: node dev/check-pictures.cjs   (from apps/wirewalk)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const C = require('./pictures/subjects.cjs');
const img = path.join(C.pkg, 'gui/public/img');
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const MAX_BYTES = 200 * 1024;
const problems = [];

const index = C.read('gui/public/img/index.json'), credits = C.read('gui/public/img/credits.json').pictures;
const rejected = new Set(Object.keys(C.read('dev/pictures/rejected.json').titles));
const wanted = new Set();
let orgs = 0;
for (const [id, a] of C.accounts) { if (a.kind === 'organization') { wanted.add('a/' + id + '.jpg'); orgs++; } wanted.add('b/' + id + '.jpg'); }
for (const url of C.links.keys()) wanted.add('l/' + C.linkFile(url));
if (new Set([...C.links.keys()].map(C.linkFile)).size !== C.links.size) problems.push('Two links share a file name');

const onDisk = new Set();
for (const dir of fs.readdirSync(img, {withFileTypes: true})) {
  if (dir.isDirectory()) for (const f of fs.readdirSync(path.join(img, dir.name))) onDisk.add(dir.name + '/' + f);
  else if (!['index.json', 'credits.json'].includes(dir.name)) problems.push('Unexpected file ' + dir.name);
}
for (const f of wanted) if (!onDisk.has(f)) problems.push('Missing picture ' + f);
const byBytes = new Map();
for (const f of onDisk) {
  if (!wanted.has(f)) problems.push('Picture with no record: ' + f);
  if (!/\.jpg$/.test(f)) problems.push('Not a JPEG file name: ' + f);
  const buf = fs.readFileSync(path.join(img, f));
  if (buf[0] !== 0xff || buf[1] !== 0xd8) problems.push('Not a JPEG: ' + f);
  if (buf.length > MAX_BYTES) problems.push('Too large (' + buf.length + ' bytes): ' + f);
  const h = crypto.createHash('sha256').update(buf).digest('hex');
  if (byBytes.has(h)) problems.push(f + ' and ' + byBytes.get(h) + ' are the same picture under two Commons titles');
  byBytes.set(h, f);
  const c = credits[f];
  if (!c) { problems.push('No credit for ' + f); continue; }
  if (!/^https:\/\/commons\.wikimedia\.org\//.test(c.source_url || '')) problems.push('Credit without a Commons source page: ' + f);
  if (!c.author || c.author === 'Unknown' && !/^(cc0|public domain|pd)/i.test(c.license)) problems.push('Credit without an author: ' + f);
  if (!ALLOWED.test(c.license || '') || FORBIDDEN.test(c.license || '')) problems.push('Disallowed licence "' + c.license + '": ' + f);
  if (c.license_url && !/^https:\/\//.test(c.license_url)) problems.push('Licence address that is not https: ' + f);
  if (!c.collected) problems.push('Credit without a collection date: ' + f);
  if (rejected.has('File:' + c.title)) problems.push(f + ' uses a title that dev/pictures/rejected.json rejects');
}
for (const f of Object.keys(credits)) if (!onDisk.has(f)) problems.push('Credit for a missing file: ' + f);
const seen = new Map();
for (const [f, c] of Object.entries(credits)) { if (seen.has(c.source_url)) problems.push(f + ' and ' + seen.get(c.source_url) + ' are the same Commons picture'); seen.set(c.source_url, f); }
for (const [id, f] of Object.entries(index.avatars)) if (!onDisk.has(f)) problems.push('index.json lists a missing avatar ' + id);
if (Object.keys(index.avatars).length !== orgs) problems.push('index.json lists ' + Object.keys(index.avatars).length + ' avatars for ' + orgs + ' organizations');
if (Object.keys(index.banners).length !== C.accounts.size) problems.push('index.json lists ' + Object.keys(index.banners).length + ' banners for ' + C.accounts.size + ' accounts');
if (Object.keys(index.links).length !== C.links.size) problems.push('index.json lists ' + Object.keys(index.links).length + ' link pictures for ' + C.links.size + ' links');
for (const [url, l] of Object.entries(index.links)) if (!onDisk.has(l.file)) problems.push('index.json lists a missing link picture for ' + url);

if (problems.length) { console.error(problems.length + ' problems:\n' + problems.slice(0, 60).join('\n')); process.exit(1); }
const bytes = [...onDisk].reduce((s, f) => s + fs.statSync(path.join(img, f)).size, 0);
console.log('ok: ' + onDisk.size + ' pictures (' + orgs + ' avatars, ' + C.accounts.size + ' banners, ' + C.links.size + ' link cards), ' + bytes + ' bytes, each with an allowed licence and its own Commons page; ' + rejected.size + ' titles rejected');
