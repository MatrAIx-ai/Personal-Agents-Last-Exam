#!/usr/bin/env node
'use strict';
// Copies into gui/public/site-icons/ the site icon of every host that a seed's logins
// use, from the author's raw folder of icons fetched from Bitwarden's icon service,
// and writes manifest.json beside them with each icon's source address and hash.
// The page looks hosts up in the manifest and shows a globe for a host without an icon.
//   node scripts/site-icons.cjs --raw <folder> [--seed fixtures/minimal.json ...]
//     <folder>/site-icons/<host>.png and <folder>/site-icons/fetch-log.json are read.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'gui/public/site-icons');
const args = process.argv.slice(2), raw = args[args.indexOf('--raw') + 1];
const seeds = args.flatMap((a, i) => a === '--seed' ? [args[i + 1]] : []);
if (!args.includes('--raw') || !raw) { console.error('Usage: node scripts/site-icons.cjs --raw <folder> [--seed <seed.json> ...]'); process.exit(2); }

const hosts = new Set();
for (const seed of seeds.length ? seeds : ['fixtures/minimal.json']) {
  for (const item of JSON.parse(fs.readFileSync(path.resolve(ROOT, seed), 'utf8')).items) {
    for (const u of item.login?.uris || []) { try { hosts.add(new URL(u.uri).hostname); } catch { /* not a web address */ } }
  }
}
const log = JSON.parse(fs.readFileSync(path.join(raw, 'site-icons/fetch-log.json'), 'utf8'));
// The icon service answers some hosts with a JPEG, so the file keeps the type it was served as.
const EXTENSION = {'image/png':'.png', 'image/jpeg':'.jpg', 'image/x-icon':'.ico', 'image/webp':'.webp', 'image/gif':'.gif'};
fs.rmSync(OUT, {recursive:true, force:true});
fs.mkdirSync(OUT, {recursive:true});
const icons = [], missing = [];
for (const host of [...hosts].sort()) {
  const entry = log.filter(e => e.host === host && e.status === '200').at(-1), file = path.join(raw, 'site-icons', host + '.png');
  if (!entry || !fs.existsSync(file)) { missing.push(host); continue; }
  const bytes = fs.readFileSync(file), sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  if (sha256 !== entry.sha256) throw Error('The icon of ' + host + ' does not match its fetch log.');
  const name = host + (EXTENSION[entry.content_type] || '.png');
  fs.writeFileSync(path.join(OUT, name), bytes);
  icons.push({host, file:name, source:entry.url, content_type:entry.content_type, bytes:bytes.length, sha256, fetched_at:entry.fetched_at});
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({
  description:'Site icons as Bitwarden\'s icon service serves them, one per host that the seed\'s logins use. The page shows a globe for any other host.',
  icons, hosts_without_icon:missing}, null, 2) + '\n');
console.log(icons.length + ' icons copied; no icon for ' + (missing.join(', ') || 'none') + '.');
