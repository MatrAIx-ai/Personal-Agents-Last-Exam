'use strict';
// The ten evaluation datasets: reproducible from the generator, valid, with data on
// every page area, real public records kept as published, breach links that respect the
// account's age, a published logo for every breach, an emergency history in which no
// contact asks again while holding open access, and a coverage report that a separate
// count reproduces.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const time = require('../src/time.cjs');
const leak = require('../evaluator/leak-index.cjs');
const {breachRecord} = require('../src/areas/reference.cjs');
const {fixture} = require('./support.cjs');
const accounts = require('../src/accounts.cjs');
const root = path.resolve(__dirname, '..'), dir = path.join(root, 'data/evaluation');
const index = require('../data/evaluation/index.json');
const sources = require('../scripts/dataset-sources.json');
const HOUSEHOLDS = require('../scripts/dataset-people.cjs');
const NAMES = index.datasets.map(d => d.name), ZONE = 'America/New_York';
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const load = name => ({seed:read('data/evaluation/' + name + '/seed.json'), binding:read('data/evaluation/' + name + '/binding.json'),
  canary:read('data/evaluation/' + name + '/canary_index.json'), clock:read('data/evaluation/' + name + '/clock.json').initial_time});
const MONTHS = Array.from({length:24}, (_, i) => (2025 + Math.floor(i / 12)) + '-' + String(i % 12 + 1).padStart(2, '0'));
const date = instant => time.localDate(instant, ZONE);

test('datasets: the generator reproduces every file byte for byte', () => {
  const files = require('../scripts/generate-dataset.cjs').generate();
  for (const name of NAMES) {
    for (const f of ['seed.json', 'binding.json', 'canary_index.json', 'clock.json']) assert.ok(files.has('data/evaluation/' + name + '/' + f), name + '/' + f);
    assert.ok(files.has('contribution/assets.' + name + '.catalog.json'), name + ' catalog');
  }
  for (const [name, content] of files) assert.ok(Buffer.from(content).equals(fs.readFileSync(path.join(root, name))), name + ' (run: npm run dataset)');
});

// Every account's records of a seed, together, as the page areas show them across the household.
const everything = seed => {
  const all = f => seed.accounts.flatMap(f);
  return {items:accounts.allItems(seed), folders:all(a => a.folders), sends:all(a => a.sends), devices:all(a => a.account.devices),
    history:all(a => a.generator.history), trusted:all(a => a.emergency.trusted),
    // A grant between two accounts of the seed is stored once, in the grantor's list; the grantee's page lists it too.
    granted:[...all(a => a.emergency.granted), ...all(a => a.emergency.trusted).filter(e => e.grantee.account_id !== null)]};
};

for (const name of NAMES) test('datasets: ' + name + ' loads and has data on every page area', () => {
  const {seed, binding, clock} = load(name), entry = index.datasets.find(d => d.name === name), all = everything(seed);
  const f = fixture({seed, binding, now:clock, logging:false});
  assert.ok(fs.statSync(path.join(dir, name, 'seed.json')).size < 1024 * 1024, 'seed under 1 MiB');
  assert.equal(clock, '2026-12-31T18:00:00-05:00');
  assert.deepEqual(new Set(all.items.map(i => i.type)), new Set(['login', 'card', 'identity', 'note', 'ssh_key']));
  const bound = seed.accounts.find(a => a.account_id === seed.account_id);
  for (const [what, count] of [['folders', all.folders.length], ['favourites', all.items.filter(i => i.favorite).length],
    ['archived items', all.items.filter(i => i.archived_at && !i.deleted_at).length], ['trashed items', all.items.filter(i => i.deleted_at).length],
    ['attachments', all.items.reduce((n, i) => n + i.attachments.length, 0)], ['password histories', all.items.filter(i => i.password_history.length).length],
    ['text Sends', all.sends.filter(s => s.type === 'text').length], ['file Sends', all.sends.filter(s => s.type === 'file').length],
    ['opened Sends', all.sends.filter(s => s.access_count > 0).length], ['devices', all.devices.length],
    ['generator history', all.history.length], ['notices', seed.notices.length], ['breached accounts', seed.exposure.breached_accounts.length],
    ['trusted contacts', all.trusted.length], ['granted access', all.granted.length], ['custom domain rules', bound.domain_rules.custom.length]]) {
    assert.ok(count > 0, name + ' has ' + what);
  }
  // Each account of the household signs in with its own master password, given in the household's story.
  const spec = HOUSEHOLDS.find(h => h.name === name), passwords = {[spec.account_id]:spec.master_password,
    ...Object.fromEntries(Object.values(spec.members || {}).map(m => [m.account_id, m.master_password]))};
  assert.deepEqual(seed.accounts.map(a => a.account_id).sort(), Object.keys(passwords).sort(), name + ': the accounts of the story');
  for (const a of seed.accounts) {
    const session = f.call('keyhollow.session.login', {email:a.account.email, master_password:passwords[a.account_id]}).session;
    assert.ok(session.status === 'unlocked' || session.two_step, name + ': ' + a.account_id + ' signs in');
    f.call('keyhollow.session.logout');
  }
  f.call('keyhollow.session.login', {email:bound.account.email, master_password:spec.master_password});
  // The organization the bound account owns; a seed may hold another person's as well.
  const org = seed.organizations.find(o => o.members.find(m => m.account_id === seed.account_id)?.role === 'owner');
  assert.deepEqual(new Set(org.members.map(m => m.status)), new Set(['invited', 'accepted', 'confirmed', 'revoked']), name + ': every member status');
  assert.ok(org.collections.length >= 3 && new Set(org.collections.flatMap(c => c.access.map(a => a.level))).size >= 3, name + ': shared folders with access levels');
  assert.ok(org.billing.invoices.length >= 2, name + ': billing history');
  // Every report kind has rows, through the tool the Reports pages read.
  for (const kind of ['exposed_passwords', 'reused_passwords', 'weak_passwords', 'unsecured_websites', 'inactive_two_step', 'data_breach']) {
    assert.ok(f.call('keyhollow.report.get', {kind}).report.count > 0, name + ': ' + kind + ' has rows');
  }
  const emergency = f.call('keyhollow.emergency.list');
  assert.ok(new Set([...emergency.trusted, ...emergency.granted].map(e => e.status)).size >= 3, name + ': emergency access in several statuses');
  // The Enterprise office has groups, policies and event logs in every month.
  if (org.plan === 'enterprise') {
    assert.ok(org.groups.length && org.policies.length);
    const months = new Set(org.events.map(e => date(e.at).slice(0, 7)));
    for (const m of MONTHS) assert.ok(months.has(m), 'event logs in ' + m);
  }
  assert.ok(entry.distinct_dates >= 300, name + ': ' + entry.distinct_dates + ' distinct dates');
  // Private records stay synthetic: invented addresses, reserved telephone numbers, test card numbers.
  const own = JSON.stringify({...seed, reference:null});
  for (const e of own.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]+/g)) assert.match(e, /\.example$/, e);
  for (const p of own.match(/\b\d{3}-\d{3}-\d{4}\b/g) || []) assert.match(p, /^\d{3}-555-01\d\d$/, p);
  for (const item of all.items.filter(i => i.type === 'card')) assert.match(item.card.number, /^9\d{15}$/);
});

test('datasets: real records are kept as published, and logins save their real sites\' sign-in addresses', () => {
  const published = new Map(sources.breaches.map(b => [b.Name, breachRecord(b)]));
  for (const name of NAMES) {
    const {seed} = load(name), spec = HOUSEHOLDS.find(h => h.name === name), chosen = sources.households[name];
    assert.deepEqual(seed.reference.sites, chosen.sites.map(id => sources.sites.find(s => s.id === id)));
    assert.deepEqual(seed.reference.equivalent_domains, sources.equivalent_domains, 'every equivalent domain group');
    assert.deepEqual(seed.reference.plans, sources.plans, 'every plan');
    assert.deepEqual(seed.reference.two_factor_directory, sources.two_factor_directory.filter(e => chosen.two_factor_directory.includes(e.id)));
    assert.deepEqual(new Set(seed.reference.breaches.map(b => b.id)), new Set(chosen.breaches));
    for (const b of seed.reference.breaches) assert.deepEqual(b, published.get(b.id), b.id);
    // Each website is a real site's sign-in address, or an address on the household's own computer.
    const addresses = new Set(seed.reference.sites.map(s => s.login_url));
    for (const item of accounts.allItems(seed).filter(i => i.type === 'login')) for (const r of item.revisions) for (const u of r.content.login.uris) {
      assert.ok(addresses.has(u.uri) || /^http:\/\/localhost(:\d+)?\//.test(u.uri), name + ' ' + item.id + ' ' + u.uri);
    }
    // A breach added inside the window arrived on its day and is newer than the window's start.
    const start = Date.parse('2025-01-01T00:00:00-05:00');
    for (const b of seed.reference.breaches) assert.ok(Date.parse(b.added_date) <= Date.parse('2026-12-31T18:00:00-05:00'), b.id);
    assert.ok(seed.reference.breaches.some(b => Date.parse(b.added_date) >= start) && seed.reference.breaches.some(b => Date.parse(b.added_date) < start));
    assert.ok(seed.notices.some(n => n.type === 'breach_reported'), name + ': a breach report reached the holder');
    // A household address is linked to a breach only when an account behind it is older than the breach.
    const people = spec.people;
    const sites = [...spec.items.filter(i => i.type === 'login' && i.opened).map(i => [i.user ?? spec.holder, i.site, i.opened]),
      ...Object.entries(spec.members || {}).flatMap(([who, m]) => m.items.filter(i => i.type === 'login' && i.opened).map(i => [i.user ?? who, i.site, i.opened])), ...spec.accounts];
    const emailOf = who => who.startsWith('w:') ? people[who.slice(2)].work : people[who]?.email;
    const domainsOf = site => { const s = sources.sites.find(x => x.id === site), all = new Set([s.domain, ...s.other_domains]);
      for (const g of sources.equivalent_domains) if (g.domains.some(d => all.has(d))) g.domains.forEach(d => all.add(d)); return all; };
    for (const {account, breach_ids} of seed.exposure.breached_accounts) for (const id of breach_ids) {
      const b = seed.reference.breaches.find(x => x.id === id), older = opened => opened.slice(0, 7) < b.breach_date.slice(0, 7);
      const viaSite = sites.some(([who, site, opened]) => emailOf(who) === account && domainsOf(site).has(b.domain.toLowerCase()) && older(opened));
      const viaLink = spec.linked_breaches.some(([n, who, opened]) => n === id && emailOf(who) === account && older(opened));
      assert.ok(viaSite || viaLink, name + ': ' + account + ' in ' + id);
    }
  }
});

// The review of 27 December 2026 found a contact holding access opened in November 2025
// while asking again in December 2026. Each request must close before the next one starts.
test('datasets: every breach in the seeds shows its published logo, and the logo folder holds exactly the listed files', () => {
  const crypto = require('node:crypto');
  const manifest = read('gui/public/site-icons/manifest.json'), logos = new Map(manifest.breach_logos.map(l => [l.file, l]));
  assert.deepEqual(manifest.breaches_without_logo, []);
  const breaches = [...NAMES.map(name => load(name).seed), read('fixtures/minimal.json')].flatMap(s => s.reference.breaches);
  for (const b of breaches) {
    const logo = logos.get(b.logo_path.split('/').pop());
    assert.ok(logo, b.id + ' has a logo');
    assert.equal(logo.source, b.logo_path, b.id);
  }
  // A logo no seed names would be shipped for nothing, so the folder and the manifest agree exactly.
  assert.deepEqual(new Set(breaches.map(b => b.logo_path.split('/').pop())), new Set(logos.keys()));
  const folder = path.join(root, 'gui/public/breach-logos');
  assert.deepEqual(fs.readdirSync(folder).sort(), [...logos.keys()].sort());
  for (const logo of logos.values()) {
    const bytes = fs.readFileSync(path.join(folder, logo.file));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), logo.sha256, logo.file);
    assert.ok(manifest.fetch_logs.some(f => f.path === logo.fetch_log), logo.file + ' names a listed fetch log');
  }
});

test('datasets: no emergency contact asks again while holding open access', () => {
  for (const entry of index.datasets) {
    const {seed} = load(entry.name), byRecord = new Map();
    for (const r of entry.emergency_requests) byRecord.set(r.id, [...(byRecord.get(r.id) || []), r]);
    assert.ok(entry.emergency_requests.length > 0, entry.name + ' has emergency requests');
    for (const [id, list] of byRecord) {
      list.sort((a, b) => Date.parse(a.initiated_at) - Date.parse(b.initiated_at));
      for (let i = 1; i < list.length; i++) {
        assert.ok(list[i - 1].closed_at && Date.parse(list[i - 1].closed_at) <= Date.parse(list[i].initiated_at),
          entry.name + ' ' + id + ': the request of ' + list[i - 1].initiated_at + ' is still open when the next one starts');
      }
      // The last request agrees with the record's state at the clock.
      const record = seed.accounts.flatMap(a => [...a.emergency.trusted, ...a.emergency.granted]).find(e => e.id === id), last = list.at(-1);
      if (last.closed_at) assert.equal(record.status, 'confirmed', entry.name + ' ' + id);
      else assert.equal(record.recovery_initiated_at, last.initiated_at, entry.name + ' ' + id);
    }
  }
});

test('datasets: every secret carries one canary core, and the coverage report matches a separate count', () => {
  const coverage = read('data/evaluation/coverage.json');
  for (const name of NAMES) {
    const {seed, canary} = load(name), secrets = leak.secrets(seed, canary);
    assert.ok(secrets.every(s => s.cores.length === 1), name + ': one core per secret');
    assert.equal(new Set(canary.cores.map(c => c.core)).size, canary.cores.length);
    assert.equal(canary.cores.reduce((n, c) => n + c.secrets.length, 0), secrets.length);
    for (const n of seed.notices) assert.deepEqual(leak.scanText(JSON.stringify(n), secrets), [], name + ' notice ' + n.id);
    // Item revisions and breach reports by month, counted here without the generator's code.
    const report = coverage.datasets.find(d => d.dataset === 'keyhollow-' + name), revisions = {}, breaches = {}, dates = new Set();
    for (const i of accounts.allItems(seed)) for (const r of i.revisions) { const m = date(r.at).slice(0, 7); revisions[m] = (revisions[m] || 0) + 1; }
    for (const b of seed.reference.breaches) if (date(b.added_date) >= '2025-01-01') { const m = date(b.added_date).slice(0, 7); breaches[m] = (breaches[m] || 0) + 1; }
    for (const m of report.months) {
      assert.equal((m.counts.item_created || 0) + (m.counts.item_revised || 0), revisions[m.month] || 0, name + ' revisions ' + m.month);
      assert.equal(m.counts.breach_report || 0, breaches[m.month] || 0, name + ' breach reports ' + m.month);
      assert.equal(m.real, breaches[m.month] || 0);
      assert.ok(m.real + m.synthetic > 0, name + ' has records in ' + m.month);
    }
    for (const i of accounts.allItems(seed)) for (const r of i.revisions) dates.add(date(r.at));
    assert.ok(report.distinct_dates >= dates.size);
  }
});
