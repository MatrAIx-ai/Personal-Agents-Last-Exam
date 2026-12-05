#!/usr/bin/env node
'use strict';
// Checks gui/public/img/clubs/ against the clubs and gui/public/img/CREDITS.json (the business test runs it): one JPEG for
// each club of the seeds, each with a credit naming its Commons page, author, an allowed licence (CC0, public domain, CC BY,
// CC BY-SA) and its collection date, no Commons picture used twice, and nothing else in the folder. Exits 1 with the problems.
// Usage, from the package directory: node dev/check-pictures.cjs
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '..'), img = path.join(pkg, 'gui/public/img');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const MAX_BYTES = 150 * 1024, problems = [];
const teams = new Set();
for (const dir of ['data/evaluation', 'data/evaluation/noa', 'examples/task-data', 'fixtures']) for (const t of read(dir + '/' + (dir === 'fixtures' ? 'minimal.json' : 'seed.json')).teams) teams.add(t.team_id);
const credits = read('gui/public/img/CREDITS.json').pictures;
const onDisk = new Set(fs.existsSync(path.join(img, 'clubs')) ? fs.readdirSync(path.join(img, 'clubs')).map(f => 'clubs/' + f) : []);
for (const entry of fs.readdirSync(img, {withFileTypes: true})) if (!(entry.isDirectory() ? entry.name === 'clubs' : ['CREDITS.json'].includes(entry.name))) problems.push('Unexpected ' + entry.name + ' in gui/public/img');
for (const id of teams) if (!onDisk.has('clubs/' + id + '.jpg')) problems.push('Missing club picture for ' + id);
const seen = new Map();
for (const f of onDisk) {
  const id = f.replace(/^clubs\/|\.jpg$/g, ''), buf = fs.readFileSync(path.join(img, f)), c = credits[f];
  if (!teams.has(id)) problems.push('Picture of no club: ' + f);
  if (buf[0] !== 0xff || buf[1] !== 0xd8) problems.push('Not a JPEG: ' + f);
  if (buf.length > MAX_BYTES) problems.push('Too large (' + buf.length + ' bytes): ' + f);
  if (!c) { problems.push('No credit for ' + f); continue; }
  if (!/^https:\/\/commons\.wikimedia\.org\//.test(c.source_url || '')) problems.push('Credit without a Commons source page: ' + f);
  if (!c.author || c.author === 'Unknown') problems.push('Credit without an author: ' + f);
  if (!ALLOWED.test(c.license || '') || FORBIDDEN.test(c.license || '')) problems.push('Disallowed licence "' + c.license + '": ' + f);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.collected || '')) problems.push('Credit without a collection date: ' + f);
  if (seen.has(c.source_url)) problems.push(f + ' and ' + seen.get(c.source_url) + ' are the same Commons picture'); seen.set(c.source_url, f);
}
for (const f of Object.keys(credits)) if (!onDisk.has(f)) problems.push('Credit for a missing file: ' + f);
if (problems.length) { console.error(problems.length + ' problems:\n' + problems.join('\n')); process.exit(1); }
console.log('ok: ' + onDisk.size + ' club pictures, ' + [...onDisk].reduce((s, f) => s + fs.statSync(path.join(img, f)).size, 0) + ' bytes, each with its Commons page, author and an allowed licence');
