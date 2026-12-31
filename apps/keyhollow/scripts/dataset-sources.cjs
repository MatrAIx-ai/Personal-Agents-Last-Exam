#!/usr/bin/env node
'use strict';
// Chooses the real public records the ten evaluation datasets carry and writes them,
// with each source file's hash and collection time, to scripts/dataset-sources.json,
// which the dataset generator reads. The raw folder stays on the author's machine; this
// file holds only the records the seeds use, every field as published.
//   node scripts/dataset-sources.cjs --sources DIR [--parsed FILE] [--check]
// --parsed also writes, for scripts/collect_stats.py, one JSON line per record collected
// (every site of both collections, the whole breach list, the whole two-step directory,
// every equivalent domain group and every plan, and the site icons, breach logos and
// report pictures the pages may show), naming the raw file it was read from.
//
// The selection rule, per household: the sites its people's logins, in every account, its people's other accounts
// and the logins of the vaults it may view in an emergency belong to; every breach whose domain is one of those sites' domains, or shares a
// Bitwarden global equivalent domain group with one, and the breaches its people are
// linked to in dataset-households.cjs and dataset-people.cjs; the two-step directory entries that the Inactive
// two-step login report would find for its logins' websites; all equivalent domain
// groups; and all plans.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const records = require('./public-records.cjs');
const domains = require('../src/domains.cjs');
const households = require('./dataset-people.cjs');

const args = process.argv.slice(2), arg = name => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const sources = arg('--sources') && path.resolve(arg('--sources'));
if (!sources) { console.error('Usage: node scripts/dataset-sources.cjs --sources DIR [--parsed FILE] [--check]'); process.exit(2); }
const OUT = path.join(__dirname, 'dataset-sources.json');
const raw = file => fs.readFileSync(path.join(sources, file));
const json = file => JSON.parse(raw(file).toString('utf8'));
const sha256 = file => crypto.createHash('sha256').update(raw(file)).digest('hex');
const text = file => raw(file).toString('utf8').trim();

const FILES = {sites:'sites/sites.json', sites_2:'sites/sites-2.json', breaches:'hibp-list/breaches.json', directory:'twofa-directory/totp.json',
  store:'bitwarden-code/server_src_Core_Utilities_StaticStore.cs', personal:'pricing/pricing.html', business:'pricing/pricing_business.html'};
// Both collections of sites. Each site keeps the file it was read from, because that file
// names its source and carries its check.
const siteLists = {sites:json(FILES.sites), sites_2:json(FILES.sites_2)};
const sites = Object.entries(siteLists).flatMap(([key, list]) => list.map(s => ({...s, file:FILES[key]})));
const breaches = json(FILES.breaches), directory = json(FILES.directory);
const groups = records.equivalentDomains(raw(FILES.store).toString('utf8'));
const plans = records.plans(raw(FILES.personal).toString('utf8'), raw(FILES.business).toString('utf8'));
// The collection times, as each source's own note in the raw folder records them.
const lastCheck = list => list.map(s => s.checked_at).sort().at(-1);
const COLLECTED = {'sites-philadelphia':lastCheck(siteLists.sites), 'sites-united-states':lastCheck(siteLists.sites_2), 'hibp-breaches':text('hibp-list/collected_at.txt'),
  '2fa-directory':text('twofa-directory/collected_at.txt'), 'bitwarden-server':/fetched (\S+)/.exec(text('bitwarden-code/SOURCES.txt'))[1],
  'bitwarden-pricing':text('pricing/collected_at.txt')};

const siteById = new Map(sites.map(s => [s.id, s]));
if (siteById.size !== sites.length) throw Error('The two site collections share a site ID.');
const groupOf = domain => groups.find(g => g.domains.includes(domain));
const chosen = {};
for (const h of households) {
  // The sites of the household's logins, of its people's other accounts, and of the logins in the vaults it may view in an emergency.
  const shown = h.story.filter(([, op]) => op === 'em.grantor_confirms').flatMap(([, , a]) => (a.vault || []).filter(v => v[0] === 'login').map(v => v[3]));
  // A login saved with its own address, such as a server on the household's network, belongs to no site, even when its key names one.
  const logins = [...h.items, ...Object.values(h.members || {}).flatMap(m => m.items)].filter(i => i.type === 'login' && !i.uri && siteById.has(i.site));
  const ids = new Set([...logins.map(i => i.site), ...h.accounts.map(([, site]) => site), ...shown]);
  for (const id of ids) if (!siteById.has(id)) throw Error(h.name + ': unknown site ' + id);
  // A site's own domains, and the domains Bitwarden treats as the same through its global groups.
  const reach = new Set();
  for (const id of ids) for (const d of [siteById.get(id).domain, ...siteById.get(id).other_domains]) {
    reach.add(d);
    for (const other of groupOf(d)?.domains || []) reach.add(other);
  }
  const linked = new Set(h.linked_breaches.map(([name]) => name));
  const picked = breaches.filter(b => reach.has((b.Domain || '').toLowerCase()) || linked.has(b.Name)).map(b => b.Name);
  for (const name of linked) if (!picked.includes(name)) throw Error(h.name + ': no breach named ' + name);
  // The report's lookup: each website without its first "www.", by host and then by registrable domain.
  const keys = new Set();
  for (const id of ids) { const uri = siteById.get(id).login_url.replace('www.', ''); keys.add(domains.hostOf(uri)); keys.add(domains.baseDomain(uri)); }
  const entries = directory.filter(([, e]) => e.documentation && e.tfa.includes('totp') && [e.domain, ...(e['additional-domains'] || [])].some(d => keys.has(d)))
    .map(([name]) => name);
  chosen[h.name] = {sites:[...ids].sort(), breaches:picked, two_factor_directory:entries};
}
const used = key => [...new Set(Object.values(chosen).flatMap(c => c[key]))];
const out = {
  description:'The real public records the evaluation datasets carry, chosen from the author\'s raw folder by scripts/dataset-sources.cjs. Breaches keep Have I Been Pwned\'s published form, which the keyhollow.breach.reported event takes; every other record is in the seed\'s form. Sites come from two collections, sites/sites.json (sites-philadelphia) and sites/sites-2.json (sites-united-states); site_checks gives, for each site, the file it was read from and its check as recorded there: a live request to its sign-in address, or, where the site refused automated requests or its robots.txt disallowed them, the Wayback Machine capture or other public source that confirms the address.',
  files:Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, {path:f, sha256:sha256(f), bytes:raw(f).length}])),
  collected:COLLECTED,
  // Records per collection; sites and sites_2 count the two site files that files names.
  collection:{sites:siteLists.sites.length, sites_2:siteLists.sites_2.length, breaches:breaches.length, two_factor_directory:directory.length, equivalent_domains:groups.length, plans:plans.length},
  households:chosen,
  // Each site's check time is its collection time.
  site_checked_at:Object.fromEntries(used('sites').map(id => [id, siteById.get(id).checked_at])),
  site_checks:Object.fromEntries(used('sites').map(id => [id, {file:siteById.get(id).file, check:siteById.get(id).check}])),
  sites:used('sites').map(id => records.site(siteById.get(id), siteById.get(id).file)),
  breaches:breaches.filter(b => used('breaches').includes(b.Name)),
  two_factor_directory:directory.filter(([name]) => used('two_factor_directory').includes(name)).map(records.twoFactor),
  equivalent_domains:groups,
  plans
};
const body = JSON.stringify(out, null, 2) + '\n';
if (args.includes('--check')) {
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== body) { console.error('scripts/dataset-sources.json differs from the raw folder\'s selection.'); process.exit(1); }
  console.log('scripts/dataset-sources.json matches the raw folder.');
} else {
  fs.writeFileSync(OUT, body);
  console.log(`Chose ${out.sites.length} sites, ${out.breaches.length} breaches and ${out.two_factor_directory.length} two-step directory entries.`);
}

// One line per record collected, as collect_stats.py reads them. A breach's own date is
// the day Have I Been Pwned added it; the other records count in their collection month.
if (arg('--parsed')) {
  const line = (kind, source_id, collected_at, page, date, fields) => JSON.stringify({kind, source_id, collected_at, page, date, fields});
  const lines = [
    ...sites.map(s => line('sites', records.SITE_SOURCES[s.file], s.checked_at, s.file, null, {...records.site(s, s.file), check:s.check})),
    ...breaches.map(b => line('breaches', 'hibp-breaches', COLLECTED['hibp-breaches'], FILES.breaches, b.AddedDate, records.breach(b))),
    ...directory.map(e => line('two_step_directory', '2fa-directory', COLLECTED['2fa-directory'], FILES.directory, null, records.twoFactor(e))),
    ...groups.map(g => line('equivalent_domains', 'bitwarden-server', COLLECTED['bitwarden-server'], FILES.store, null, g)),
    ...plans.map(p => line('plans', 'bitwarden-pricing', COLLECTED['bitwarden-pricing'], ['teams', 'enterprise'].includes(p.id) ? FILES.business : FILES.personal, null, p)),
    ...pictures(line)];
  fs.writeFileSync(path.resolve(arg('--parsed')), lines.join('\n') + '\n');
  console.log('Wrote ' + lines.length + ' parsed records to ' + arg('--parsed') + '.');
}

// The pictures the pages may show, one line each, so that their collection is counted
// as the records' is: every site icon that Bitwarden's icon service answered with a
// picture, in both fetch logs; every breach logo Have I Been Pwned served, in both of its
// fetch logs; and the seven report drawings read from bitwarden/clients. An icon or a logo
// counts only when its file still matches the hash its log recorded, as
// scripts/site-icons.cjs requires before copying it.
function pictures(line) {
  const matches = (file, hash) => fs.existsSync(path.join(sources, file)) && sha256(file) === hash;
  const icons = ['site-icons/fetch-log.json', 'site-icons/fetch-log-2.json'].flatMap(log => json(log)
    .filter(e => e.status === '200' && matches('site-icons/' + e.host + '.png', e.sha256))
    .map(e => line('site_icons', 'bitwarden-icons', e.fetched_at, 'site-icons/' + e.host + '.png', null,
      {host:e.host, source:e.url, content_type:e.content_type, bytes:e.bytes, sha256:e.sha256, fetch_log:log})));
  // A logo fetched more than once counts once, with its latest answer.
  const logos = [...new Map(['breach-logos/fetch-log.json', 'breach-logos/fetch-log-2.json'].flatMap(log => json(log).map(e => ({...e, log})))
    .filter(e => e.status === '200').map(e => [e.file, e])).values()]
    .filter(e => matches('breach-logos/' + e.file, e.sha256))
    .map(e => line('breach_logos', 'hibp-logos', e.fetched_at, 'breach-logos/' + e.file, null,
      {breach:e.breach, file:e.file, source:e.url, content_type:e.content_type, bytes:e.bytes, sha256:e.sha256, fetch_log:e.log}));
  // gui/public/report-art/SOURCE.md names each drawing's file in bitwarden/clients, which the
  // raw folder keeps with its slashes written as underscores. The clients and server files
  // were fetched together, so they share one collection time.
  const art = fs.readFileSync(path.join(__dirname, '../gui/public/report-art/SOURCE.md'), 'utf8');
  const drawings = [...art.matchAll(/^\| `([\w-]+\.svg)` \| ([^|]+) \| `([^`]+)` \|$/gm)].map(([, file, report, source]) =>
    line('report_pictures', 'bitwarden-clients', COLLECTED['bitwarden-server'], 'bitwarden-code/' + source.replace(/\//g, '_'), null,
      {file, report:report.trim(), source}));
  if (drawings.length !== 7) throw Error('gui/public/report-art/SOURCE.md should name seven drawings, not ' + drawings.length + '.');
  return [...icons, ...logos, ...drawings];
}
