#!/usr/bin/env node
'use strict';
// Checks the page's pictures in gui/public/img against the seeds and gui/public/img/CREDITS.json (the business test runs
// it): clubs/ holds one JPEG for each club of the seeds, fantasy/ one PNG for each fantasy team of the seeds, and people/
// the one default picture of a player or person (silhouette.png, a PNG). Each file has a credit naming its Commons page,
// author, an allowed licence (CC0, public domain, CC BY, CC BY-SA) and its collection date, no Commons picture is used
// twice, and nothing else is in the folders. Exits 1 with the problems.
// Usage, from the package directory: node dev/check-pictures.cjs
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '..'), img = path.join(pkg, 'gui/public/img');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const MAX_BYTES = 150 * 1024, problems = [];
const JPEG = buf => buf[0] === 0xff && buf[1] === 0xd8, PNG = buf => buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
const teams = new Set(), fantasyTeams = new Set();
for (const dir of ['data/evaluation', 'data/evaluation/noa', 'examples/task-data', 'fixtures']) {
  const seed = read(dir + '/' + (dir === 'fixtures' ? 'minimal.json' : 'seed.json'));
  for (const t of seed.teams) teams.add(t.team_id);
  for (const t of seed.fantasy?.teams ?? []) fantasyTeams.add(t.fantasy_team_id);
}
// Each folder: the IDs it must hold a picture for, the file name of each, and the picture's format.
const FOLDERS = [
  {dir: 'clubs', what: 'club', ids: teams, file: id => id + '.jpg', id: f => f.replace(/\.jpg$/, ''), format: ['JPEG', JPEG]},
  {dir: 'fantasy', what: 'fantasy team', ids: fantasyTeams, file: id => id + '.png', id: f => f.replace(/\.png$/, ''), format: ['PNG', PNG]},
  {dir: 'people', what: 'default person', ids: new Set(['silhouette']), file: id => id + '.png', id: f => f.replace(/\.png$/, ''), format: ['PNG', PNG]},
];
const credits = read('gui/public/img/CREDITS.json').pictures;
const onDisk = new Map(FOLDERS.map(x => [x.dir, fs.existsSync(path.join(img, x.dir)) ? fs.readdirSync(path.join(img, x.dir)).map(f => x.dir + '/' + f) : []]));
for (const entry of fs.readdirSync(img, {withFileTypes: true})) {
  if (!(entry.isDirectory() ? onDisk.has(entry.name) : ['CREDITS.json'].includes(entry.name))) problems.push('Unexpected ' + entry.name + ' in gui/public/img');
}
const seen = new Map();
for (const x of FOLDERS) {
  for (const id of x.ids) if (!onDisk.get(x.dir).includes(x.dir + '/' + x.file(id))) problems.push('Missing ' + x.what + ' picture for ' + id);
  for (const f of onDisk.get(x.dir)) {
    const name = f.slice(x.dir.length + 1), id = x.id(name), buf = fs.readFileSync(path.join(img, f)), c = credits[f];
    if (!x.ids.has(id) || x.file(id) !== name) problems.push('Picture of no ' + x.what + ': ' + f);
    if (!x.format[1](buf)) problems.push('Not a ' + x.format[0] + ': ' + f);
    if (buf.length > MAX_BYTES) problems.push('Too large (' + buf.length + ' bytes): ' + f);
    if (!c) { problems.push('No credit for ' + f); continue; }
    if (!/^https:\/\/commons\.wikimedia\.org\//.test(c.source_url || '')) problems.push('Credit without a Commons source page: ' + f);
    if (!c.author || c.author === 'Unknown') problems.push('Credit without an author: ' + f);
    if (!ALLOWED.test(c.license || '') || FORBIDDEN.test(c.license || '')) problems.push('Disallowed licence "' + c.license + '": ' + f);
    if (!/^https?:\/\/creativecommons\.org\//.test(c.license_url || '') && !/public domain|^pd/i.test(c.license || '')) problems.push('Credit without a licence page: ' + f);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.collected || '')) problems.push('Credit without a collection date: ' + f);
    if (!c.subject || !c.title) problems.push('Credit without a subject or title: ' + f);
    if (seen.has(c.source_url)) problems.push(f + ' and ' + seen.get(c.source_url) + ' are the same Commons picture'); seen.set(c.source_url, f);
  }
}
const all = [...onDisk.values()].flat();
for (const f of Object.keys(credits)) if (!all.includes(f)) problems.push('Credit for a missing file: ' + f);
if (problems.length) { console.error(problems.length + ' problems:\n' + problems.join('\n')); process.exit(1); }
const bytes = list => list.reduce((s, f) => s + fs.statSync(path.join(img, f)).size, 0);
console.log('ok: ' + onDisk.get('clubs').length + ' club pictures, ' + onDisk.get('fantasy').length + ' fantasy team pictures and ' + onDisk.get('people').length
  + ' default person picture, ' + bytes(all) + ' bytes, each with its Commons page, author and an allowed licence');
