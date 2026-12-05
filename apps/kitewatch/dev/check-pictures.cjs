#!/usr/bin/env node
'use strict';
// Checks gui/public/img/ against the records and its credits: every video, channel and commenter has a JPEG, every file
// has a credit with a source page, an author and an allowed licence, no Commons picture is used twice, nothing else is in
// the folder, and every file is small enough for the page. Exits 1 with the list of problems.
// Usage: node dev/check-pictures.cjs   (from apps/kitewatch)
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '..'), img = path.join(pkg, 'gui/public/img');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const MAX_BYTES = 400 * 1024;
const problems = [];
const slug = name => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const index = read('gui/public/img/index.json'), credits = read('gui/public/img/credits.json').pictures;
const wanted = new Set();
const videos = new Set(), channels = new Set(), people = new Set();
for (const file of ['data/evaluation/seed.json', 'data/evaluation/joss/seed.json', 'fixtures/minimal.json', 'examples/task-data/seed.json']) {
  const seed = read(file);
  seed.channels.forEach(c => channels.add(c.channel_id)); seed.videos.forEach(v => videos.add(v.video_id));
  for (const cm of seed.comments || []) if (!cm.author_is_creator && cm.author_name) people.add(cm.author_name);
}
for (const file of ['data/evaluation/binding.json', 'data/evaluation/joss/binding.json', 'fixtures/binding.json', 'examples/task-data/binding.json']) read(file).people.forEach(p => people.add(p.name));
const events = (x => x.events || x)(read('examples/events.json'));
for (const e of events) { const p = e.payload || {}; if (p.video_id && p.channel_id && p.title) videos.add(p.video_id); if (p.reply && !p.reply.author_is_creator && p.reply.author_name) people.add(p.reply.author_name); }
for (const v of videos) wanted.add('v/' + v + '.jpg');
for (const c of channels) wanted.add('c/' + c + '.jpg');
for (const p of people) wanted.add('p/' + slug(p) + '.jpg');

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
  if (!ALLOWED.test(c.license || '') || FORBIDDEN.test(c.license || '')) problems.push('Disallowed licence "' + c.license + '": ' + f);
  if (!c.collected) problems.push('Credit without a collection date: ' + f);
}
// The same picture under two Commons titles (a re-upload) would have two source pages and one file: compare the bytes.
const byBytes = new Map();
for (const f of onDisk) { const h = require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(img, f))).digest('hex'); if (byBytes.has(h)) problems.push(f + ' and ' + byBytes.get(h) + ' are the same picture under two Commons titles'); byBytes.set(h, f); }
for (const f of Object.keys(credits)) if (!onDisk.has(f)) problems.push('Credit for a missing file: ' + f);
const seen = new Map();
for (const [f, c] of Object.entries(credits)) { if (seen.has(c.source_url)) problems.push(f + ' and ' + seen.get(c.source_url) + ' are the same Commons picture'); seen.set(c.source_url, f); }
for (const v of index.videos) if (!onDisk.has('v/' + v + '.jpg')) problems.push('index.json lists a missing video picture ' + v);
if (index.videos.length !== videos.size) problems.push('index.json lists ' + index.videos.length + ' video pictures for ' + videos.size + ' videos');
if (index.channels.length !== channels.size) problems.push('index.json lists ' + index.channels.length + ' channel pictures for ' + channels.size + ' channels');
if (Object.keys(index.people).length !== people.size) problems.push('index.json lists ' + Object.keys(index.people).length + ' people pictures for ' + people.size + ' people');

if (problems.length) { console.error(problems.length + ' problems:\n' + problems.slice(0, 60).join('\n')); process.exit(1); }
const bytes = [...onDisk].reduce((s, f) => s + fs.statSync(path.join(img, f)).size, 0);
console.log('ok: ' + onDisk.size + ' pictures (' + videos.size + ' videos, ' + channels.size + ' channels, ' + people.size + ' people), ' + bytes + ' bytes, each with an allowed licence and its own Commons page');
