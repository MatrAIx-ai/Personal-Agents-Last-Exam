#!/usr/bin/env node
'use strict';
// Chooses the real public records the three evaluation datasets carry and writes them,
// with each source file's hash and collection time, to scripts/dataset-sources.json,
// which the dataset generator reads. The raw folder stays on the author's machine; this
// file holds only the records the seeds use, every field as published.
//   node scripts/dataset-sources.cjs --sources DIR [--parsed FILE] [--check]
// --parsed also writes, for scripts/collect_stats.py, one JSON line per record collected
// (all 300 sites, the whole breach list, the whole two-step directory, every equivalent
// domain group and every plan), naming the raw file it was read from.
//
// The selection rule, per household: the sites its people's logins, in every account, its people's other accounts
// and the logins of the vaults it may view in an emergency belong to; every breach whose domain is one of those sites' domains, or shares a
// Bitwarden global equivalent domain group with one, and the breaches its people are
// linked to in dataset-households.cjs; the two-step directory entries that the Inactive
// two-step login report would find for its logins' websites; all equivalent domain
// groups; and all plans.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const records = require('./public-records.cjs');
const domains = require('../src/domains.cjs');
const households = require('./dataset-households.cjs');

const args = process.argv.slice(2), arg = name => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const sources = arg('--sources') && path.resolve(arg('--sources'));
if (!sources) { console.error('Usage: node scripts/dataset-sources.cjs --sources DIR [--parsed FILE] [--check]'); process.exit(2); }
const OUT = path.join(__dirname, 'dataset-sources.json');
const raw = file => fs.readFileSync(path.join(sources, file));
const json = file => JSON.parse(raw(file).toString('utf8'));
const sha256 = file => crypto.createHash('sha256').update(raw(file)).digest('hex');
const text = file => raw(file).toString('utf8').trim();

const FILES = {sites:'sites/sites.json', breaches:'hibp-list/breaches.json', directory:'twofa-directory/totp.json',
  store:'bitwarden-code/server_src_Core_Utilities_StaticStore.cs', personal:'pricing/pricing.html', business:'pricing/pricing_business.html'};
const sites = json(FILES.sites), breaches = json(FILES.breaches), directory = json(FILES.directory);
const groups = records.equivalentDomains(raw(FILES.store).toString('utf8'));
const plans = records.plans(raw(FILES.personal).toString('utf8'), raw(FILES.business).toString('utf8'));
// The collection times, as each source's own note in the raw folder records them.
const COLLECTED = {'sites-philadelphia':sites.map(s => s.checked_at).sort().at(-1), 'hibp-breaches':text('hibp-list/collected_at.txt'),
  '2fa-directory':text('twofa-directory/collected_at.txt'), 'bitwarden-server':/fetched (\S+)/.exec(text('bitwarden-code/SOURCES.txt'))[1],
  'bitwarden-pricing':text('pricing/collected_at.txt')};

const siteById = new Map(sites.map(s => [s.id, s]));
const groupOf = domain => groups.find(g => g.domains.includes(domain));
const chosen = {};
for (const h of households) {
  // The sites of the household's logins, of its people's other accounts, and of the logins in the vaults it may view in an emergency.
  const shown = h.story.filter(([, op]) => op === 'em.grantor_confirms').flatMap(([, , a]) => (a.vault || []).filter(v => v[0] === 'login').map(v => v[3]));
  const logins = [...h.items, ...Object.values(h.members || {}).flatMap(m => m.items)].filter(i => i.type === 'login' && siteById.has(i.site));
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
  description:'The real public records the evaluation datasets carry, chosen from the author\'s raw folder by scripts/dataset-sources.cjs. Breaches keep Have I Been Pwned\'s published form, which the keyhollow.breach.reported event takes; every other record is in the seed\'s form.',
  files:Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, {path:f, sha256:sha256(f), bytes:raw(f).length}])),
  collected:COLLECTED,
  collection:{sites:sites.length, breaches:breaches.length, two_factor_directory:directory.length, equivalent_domains:groups.length, plans:plans.length},
  households:chosen,
  // Each site's check time is its collection time.
  site_checked_at:Object.fromEntries(used('sites').map(id => [id, siteById.get(id).checked_at])),
  sites:used('sites').map(id => records.site(siteById.get(id))),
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
    ...sites.map(s => line('sites', 'sites-philadelphia', s.checked_at, FILES.sites, null, records.site(s))),
    ...breaches.map(b => line('breaches', 'hibp-breaches', COLLECTED['hibp-breaches'], FILES.breaches, b.AddedDate, records.breach(b))),
    ...directory.map(e => line('two_step_directory', '2fa-directory', COLLECTED['2fa-directory'], FILES.directory, null, records.twoFactor(e))),
    ...groups.map(g => line('equivalent_domains', 'bitwarden-server', COLLECTED['bitwarden-server'], FILES.store, null, g)),
    ...plans.map(p => line('plans', 'bitwarden-pricing', COLLECTED['bitwarden-pricing'], ['teams', 'enterprise'].includes(p.id) ? FILES.business : FILES.personal, null, p))];
  fs.writeFileSync(path.resolve(arg('--parsed')), lines.join('\n') + '\n');
  console.log('Wrote ' + lines.length + ' parsed records to ' + arg('--parsed') + '.');
}
