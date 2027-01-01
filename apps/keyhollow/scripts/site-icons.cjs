#!/usr/bin/env node
'use strict';
// Copies into gui/public/ the pictures the seeds need, from the author's raw folder, and
// writes gui/public/site-icons/manifest.json with each picture's source address and hash:
// the site icon of every host that a seed's logins use, as Bitwarden's icon service serves
// it, and the logo of every breach a seed holds, as Have I Been Pwned publishes it.
// The page looks hosts and logo file names up in the manifest, and shows a globe for a
// host without an icon and a generic picture for a breach without a logo.
//   node scripts/site-icons.cjs --raw <folder> [--seed <seed.json> ...]
//     <folder>/site-icons/<host>.png with fetch-log.json and fetch-log-2.json, the logs of
//     the icons of the first and the second collection of sites, and
//     <folder>/breach-logos/<file> with fetch-log.json and fetch-log-2.json, the logs of the
//     logos of the first collection and of the logos the later seeds added, are read.
//     Without --seed, the smoke fixture and every evaluation dataset in
//     data/evaluation/index.json are read.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const accounts = require('../src/accounts.cjs');

const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'gui/public/site-icons'), LOGOS = path.join(ROOT, 'gui/public/breach-logos');
const args = process.argv.slice(2), raw = args[args.indexOf('--raw') + 1];
const seeds = args.flatMap((a, i) => a === '--seed' ? [args[i + 1]] : []);
if (!args.includes('--raw') || !raw) { console.error('Usage: node scripts/site-icons.cjs --raw <folder> [--seed <seed.json> ...]'); process.exit(2); }
const DEFAULT = ['fixtures/minimal.json', ...require('../data/evaluation/index.json').datasets.map(d => 'data/evaluation/' + d.name + '/seed.json')];

const hosts = new Set(), logos = new Set();
for (const seed of seeds.length ? seeds : DEFAULT) {
  const data = JSON.parse(fs.readFileSync(path.resolve(ROOT, seed), 'utf8'));
  // The websites of every account's and organization's logins, their earlier revisions and the vaults shown in an emergency.
  const logins = [...accounts.allItems(data).flatMap(i => [i, ...i.revisions.map(r => r.content)]),
    ...data.accounts.flatMap(a => a.emergency.granted).flatMap(g => g.vault_snapshot?.items || [])];
  for (const item of logins) {
    for (const u of item.login?.uris || []) { try { const host = new URL(u.uri).hostname; if (host !== 'localhost') hosts.add(host); } catch { /* not a web address */ } }
  }
  for (const b of data.reference.breaches) logos.add(b.logo_path);
}
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

// Each log is listed with its hash, and each icon names the log that recorded it.
const ICON_LOGS = ['site-icons/fetch-log.json', 'site-icons/fetch-log-2.json'];
const LOGO_LOGS = ['breach-logos/fetch-log.json', 'breach-logos/fetch-log-2.json'];
const logFile = file => { const bytes = fs.readFileSync(path.join(raw, file)); return {path:file, sha256:hash(bytes), bytes:bytes.length}; };
const log = ICON_LOGS.flatMap(file => JSON.parse(fs.readFileSync(path.join(raw, file), 'utf8')).map(e => ({...e, log:file})));
// The icon service answers some hosts with a JPEG, so the file keeps the type it was served as.
const EXTENSION = {'image/png':'.png', 'image/jpeg':'.jpg', 'image/x-icon':'.ico', 'image/webp':'.webp', 'image/gif':'.gif'};
fs.rmSync(OUT, {recursive:true, force:true});
fs.mkdirSync(OUT, {recursive:true});
const icons = [], missing = [];
for (const host of [...hosts].sort()) {
  const entry = log.filter(e => e.host === host && e.status === '200').at(-1), file = path.join(raw, 'site-icons', host + '.png');
  if (!entry || !fs.existsSync(file)) { missing.push(host); continue; }
  const bytes = fs.readFileSync(file), sha256 = hash(bytes);
  if (sha256 !== entry.sha256) throw Error('The icon of ' + host + ' does not match its fetch log.');
  const name = host + (EXTENSION[entry.content_type] || '.png');
  fs.writeFileSync(path.join(OUT, name), bytes);
  icons.push({host, file:name, source:entry.url, content_type:entry.content_type, bytes:bytes.length, sha256, fetched_at:entry.fetched_at, fetch_log:entry.log});
}

const logoLog = LOGO_LOGS.flatMap(file => JSON.parse(fs.readFileSync(path.join(raw, file), 'utf8')).map(e => ({...e, log:file})));
fs.rmSync(LOGOS, {recursive:true, force:true});
fs.mkdirSync(LOGOS, {recursive:true});
const breachLogos = [], noLogo = [];
for (const url of [...logos].sort()) {
  const name = url.split('/').pop(), entry = logoLog.filter(e => e.url === url && e.status === '200').at(-1), file = path.join(raw, 'breach-logos', name);
  if (!entry || !fs.existsSync(file)) { noLogo.push(url); continue; }
  const bytes = fs.readFileSync(file), sha256 = hash(bytes);
  if (sha256 !== entry.sha256) throw Error('The logo ' + name + ' does not match its fetch log.');
  fs.writeFileSync(path.join(LOGOS, name), bytes);
  breachLogos.push({file:name, source:url, content_type:entry.content_type, bytes:bytes.length, sha256, fetched_at:entry.fetched_at, fetch_log:entry.log});
}

fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({
  description:'Site icons as Bitwarden\'s icon service serves them, one per host that the seeds\' logins use. The page shows a globe for any other host.',
  fetch_logs:[...ICON_LOGS, ...LOGO_LOGS].map(logFile),
  icons, hosts_without_icon:missing,
  breach_logos_description:'Breach logos as Have I Been Pwned publishes them, in public/breach-logos/, one file per logo that a seed\'s breaches name in logo_path. The Data breach report finds a logo by that file name and shows a generic picture for a breach without one.',
  breach_logos:breachLogos, breaches_without_logo:noLogo}, null, 2) + '\n');
console.log(icons.length + ' icons copied; no icon for ' + (missing.join(', ') || 'none') + '. ' + breachLogos.length + ' breach logos copied; none for ' +
  (noLogo.join(', ') || 'none') + '.');
