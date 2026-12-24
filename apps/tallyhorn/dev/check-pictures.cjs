#!/usr/bin/env node
'use strict';
// Checks the page's pictures in gui/public/img against the seeds and gui/public/img/CREDITS.json (the business test runs
// it): clubs/ holds one JPEG for each club of the seeds, fantasy/ one PNG for each fantasy team of the seeds, and people/
// the one default picture of a player or person (silhouette.png, a PNG). Nothing else is in the folders. Each file:
//  - has the bytes its credit pins (bytes and sha256), so a changed, cut, replaced or swapped file fails, and is a whole
//    JPEG (start and end markers) or PNG (signature, IHDR first, IEND last) under 150 KiB;
//  - has a credit naming its Commons page, author, licence, licence page and collection date: an allowed licence (CC0,
//    public domain, CC BY, CC BY-SA), an https licence page that is that licence's own (never an NC or ND one), and a
//    Commons file page that is the credited file's own (File:<title>) or its page by number;
//  - is credited to its own subject: a club's picture names that club and its home arena, a fantasy team's that team.
// No Commons picture is used twice. Exits 1 with the problems.
// Usage, from the package directory: node dev/check-pictures.cjs
const crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '..'), img = path.join(pkg, 'gui/public/img');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const MAX_BYTES = 150 * 1024, problems = [];
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG = buf => buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8 && buf[buf.length - 2] === 0xff && buf[buf.length - 1] === 0xd9;
const PNG = buf => buf.length > 45 && buf.subarray(0, 8).equals(PNG_SIGNATURE) && buf.toString('latin1', 12, 16) === 'IHDR' && buf.readUInt32BE(16) > 0 && buf.readUInt32BE(20) > 0
  && buf.toString('latin1', buf.length - 8, buf.length - 4) === 'IEND';
// A licence's own page: CC0 and public domain have theirs; CC BY and CC BY-SA the page of their version.
function licencePage(c) {
  const url = c.license_url || '', text = c.license || '';
  if (!/^https:\/\//.test(url)) return 'Credit without an https licence page';
  if (/creativecommons\.org\/licenses\/[a-z-]*\b(nc|nd)\b/i.test(url)) return 'Credit with an NC or ND licence page';
  const cc = /^cc[- ]by(-sa)?[- ](\d(?:\.\d)?)$/i.exec(text.trim());
  if (cc) return url.toLowerCase().startsWith('https://creativecommons.org/licenses/by' + (cc[1] || '').toLowerCase() + '/' + cc[2] + (cc[2].includes('.') ? '' : '.0')) ? null : 'Credit whose licence page is not that of ' + text;
  if (/^(cc0\b|cc[- ]zero)/i.test(text)) return url.startsWith('https://creativecommons.org/publicdomain/zero/1.0') ? null : 'Credit whose licence page is not that of CC0';
  if (/^(public domain|pd\b|pd-)/i.test(text)) {
    return ['https://commons.wikimedia.org/wiki/Commons:Public_domain', 'https://creativecommons.org/publicdomain/mark/1.0'].some(u => url.startsWith(u)) ? null : 'Credit whose licence page is not a public-domain page';
  }
  return 'Credit with a licence the checker does not know';
}
// The credited file's own Commons page: File:<title> (spaces as underscores, in any URL encoding), or its page by number.
function commonsPage(c) {
  const url = c.source_url || '', file = /^https:\/\/commons\.wikimedia\.org\/wiki\/File:(.+)$/.exec(url);
  if (file) { let name; try { name = decodeURIComponent(file[1]); } catch { name = null; } return name && name.replace(/_/g, ' ') === String(c.title).replace(/_/g, ' ') ? null : 'Credit whose Commons page is not that of its file ' + c.title; }
  return /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:Redirect\/page\/\d+$/.test(url) ? null : 'Credit without a Commons source page';
}
// The subjects: each club with its home arena's name, each fantasy team with its name, the same in every seed.
const clubs = new Map(), fantasyTeams = new Map();
const keep = (map, id, name, what) => { if (map.has(id) && map.get(id) !== name) problems.push(what + ' ' + id + ' has two names in the seeds'); map.set(id, name); };
for (const dir of ['data/evaluation', 'data/evaluation/noa', 'examples/task-data', 'fixtures']) {
  const seed = read(dir + '/' + (dir === 'fixtures' ? 'minimal.json' : 'seed.json')), venues = new Map(seed.venues.map(v => [v.venue_id, v.name]));
  for (const t of seed.teams) keep(clubs, t.team_id, venues.get(t.venue_id), 'Club');
  for (const t of seed.fantasy?.teams ?? []) keep(fantasyTeams, t.fantasy_team_id, t.name, 'Fantasy team');
}
// Each folder: the subjects it must hold a picture for, the file name of each, the picture's format, and what its credit
// says of its subject.
const FOLDERS = [
  {dir: 'clubs', what: 'club', ids: clubs, ext: '.jpg', format: ['JPEG', JPEG], names: (c, id) => c.team_id === id && c.subject === clubs.get(id) + ' (home arena)'},
  {dir: 'fantasy', what: 'fantasy team', ids: fantasyTeams, ext: '.png', format: ['PNG', PNG], names: (c, id) => c.fantasy_team_id === id && c.subject === fantasyTeams.get(id) + ' (fantasy team picture)'},
  {dir: 'people', what: 'default person', ids: new Map([['silhouette', null]]), ext: '.png', format: ['PNG', PNG], names: c => c.team_id === undefined && c.fantasy_team_id === undefined},
];
const credits = read('gui/public/img/CREDITS.json').pictures;
const onDisk = new Map(FOLDERS.map(x => [x.dir, fs.existsSync(path.join(img, x.dir)) ? fs.readdirSync(path.join(img, x.dir)).map(f => x.dir + '/' + f) : []]));
for (const entry of fs.readdirSync(img, {withFileTypes: true})) {
  if (!(entry.isDirectory() ? onDisk.has(entry.name) : ['CREDITS.json'].includes(entry.name))) problems.push('Unexpected ' + entry.name + ' in gui/public/img');
}
const seen = new Map();
for (const x of FOLDERS) {
  for (const id of x.ids.keys()) if (!onDisk.get(x.dir).includes(x.dir + '/' + id + x.ext)) problems.push('Missing ' + x.what + ' picture for ' + id);
  for (const f of onDisk.get(x.dir)) {
    const name = f.slice(x.dir.length + 1), id = name.slice(0, -x.ext.length), buf = fs.readFileSync(path.join(img, f)), c = credits[f];
    if (!name.endsWith(x.ext) || !x.ids.has(id)) problems.push('Picture of no ' + x.what + ': ' + f);
    if (!x.format[1](buf)) problems.push('Not a whole ' + x.format[0] + ': ' + f);
    if (buf.length > MAX_BYTES) problems.push('Too large (' + buf.length + ' bytes): ' + f);
    if (!c) { problems.push('No credit for ' + f); continue; }
    if (c.bytes !== buf.length || c.sha256 !== crypto.createHash('sha256').update(buf).digest('hex')) problems.push('Not the credited file (bytes or sha256 differ): ' + f);
    if (!x.names(c, id)) problems.push('Credit that does not name its own ' + x.what + ': ' + f);
    const page = commonsPage(c); if (page) problems.push(page + ': ' + f);
    if (!c.author || c.author === 'Unknown') problems.push('Credit without an author: ' + f);
    if (!ALLOWED.test(c.license || '') || FORBIDDEN.test(c.license || '')) problems.push('Disallowed licence "' + c.license + '": ' + f);
    const licence = licencePage(c); if (licence) problems.push(licence + ': ' + f);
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
  + ' default person picture, ' + bytes(all) + ' bytes, each the credited file (bytes and sha256), with its Commons page, author, an allowed licence and its licence page');
