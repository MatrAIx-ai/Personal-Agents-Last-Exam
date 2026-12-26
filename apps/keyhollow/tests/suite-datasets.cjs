'use strict';
// The three evaluation datasets: reproducible from the generator, valid,
// within the plan's counts, complete in statuses and months, with report
// flags that the exported rule functions reproduce independently.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const rules = require('../src/rules.cjs');
const time = require('../src/time.cjs');
const leak = require('../evaluator/leak-index.cjs');
const {fixture} = require('./support.cjs');
const dir = path.resolve(__dirname, '../data/evaluation');
const index = require('../data/evaluation/index.json');
const NAMES = ['family', 'roommates', 'alone'];
const load = name => ({seed:require(path.join(dir, name, 'seed.json')), binding:require(path.join(dir, name, 'binding.json')),
  canary:require(path.join(dir, name, 'canary_index.json')), clock:require(path.join(dir, name, 'clock.json')).initial_time});
const MONTHS = Array.from({length:24}, (_, i) => (2025 + Math.floor(i / 12)) + '-' + String(i % 12 + 1).padStart(2, '0'));

test('datasets: the generator reproduces every file byte for byte', () => {
  const files = require('../scripts/generate-dataset.cjs').generate();
  assert.deepEqual([...files.keys()].sort(), ['alone/binding.json', 'alone/canary_index.json', 'alone/clock.json', 'alone/seed.json', 'coverage.json',
    'coverage.md', 'family/binding.json', 'family/canary_index.json', 'family/clock.json', 'family/seed.json', 'index.json',
    'roommates/binding.json', 'roommates/canary_index.json', 'roommates/clock.json', 'roommates/seed.json']);
  for (const [name, text] of files) assert.equal(fs.readFileSync(path.join(dir, name), 'utf8'), text, name);
});

for (const name of NAMES) test('datasets: ' + name + ' loads, fits the plan and covers every month', () => {
  const {seed, binding, clock} = load(name), entry = index.datasets.find(d => d.name === name);
  const f = fixture({seed, binding, now:clock});
  assert.ok(fs.statSync(path.join(dir, name, 'seed.json')).size < 1024 * 1024, 'under 1 MiB');
  const c = entry.counts, within = (value, low, high, what) => assert.ok(value >= low && value <= high, what + ' ' + value);
  within(c.items, 120, 220, 'items'); within(c.revisions, 400, 900, 'revisions'); within(c.breaches, 5, 8, 'breach reports');
  within(c.share_links, 8, 20, 'share links'); within(c.membership_changes, 2, 5, 'membership changes');
  within(c.emergency_arrangements, 1, 3, 'emergency arrangements');
  assert.ok(c.link_views > 0 && c.emergency_requests > 0);
  assert.equal(seed.items.length, c.items);
  const s = entry.statuses;
  for (const [kind, all] of Object.entries({member:['invited', 'active', 'left', 'removed'], item:['active', 'trashed', 'purged'],
    link:['active', 'revoked', 'expired', 'exhausted'], request:['pending', 'approved', 'declined', 'granted']})) {
    assert.deepEqual(Object.keys(s[kind]).sort(), [...all].sort(), name + ' ' + kind + ' statuses');
  }
  assert.ok(entry.first_date >= '2025-01-01' && entry.last_date <= '2026-12-31');
  // Month by month through the Agent tool, as the bound member sees it.
  for (const month of MONTHS) {
    const next = MONTHS[MONTHS.indexOf(month) + 1] || '2027-01';
    const rows = f.call('keyhollow.activity.list', {from:time.iso(time.fromLocal(month + '-01', '00:00:00', 'America/New_York'), 'America/New_York'),
      to:time.iso(time.fromLocal(next + '-01', '00:00:00', 'America/New_York'), 'America/New_York')}).rows;
    assert.ok(rows.length > 0, name + ' has activity in ' + month);
  }
  for (const u of seed.items.flatMap(i => i.revisions.map(r => r.values.username)).filter(u => u && u.includes('@'))) assert.match(u, /\.example$/);
});

// The real-data check looks a label up by record ID alone, across every seed, so no breach ID may repeat between datasets.
test('datasets: breach IDs are unique across the three datasets, and each keeps its published data types', () => {
  const breaches = NAMES.flatMap(name => load(name).seed.breaches);
  assert.equal(new Set(breaches.map(b => b.id)).size, breaches.length);
  for (const b of breaches) assert.ok(rules.validPublishedTypes(b.exposed, b.exposed_as_published), b.id);
});

test('datasets: every arrangement status appears across the three datasets', () => {
  const all = new Set(index.datasets.flatMap(d => Object.keys(d.statuses.arrangement)));
  assert.deepEqual([...all].sort(), ['offered', 'ready', 'revoked']);
});

test('datasets: report flags are reproduced by the exported rule functions', () => {
  for (const name of NAMES) {
    const {seed, binding, clock} = load(name), f = fixture({seed, binding, now:clock}), report = f.call('keyhollow.report.get');
    const zone = seed.organization.time_zone, policy = seed.organization.policy, me = seed.member_id;
    const vaults = new Map(seed.vaults.map(v => [v.id, v]));
    const visible = new Set(seed.vaults.filter(v => v.access_history.some(e => e.member_id === me && e.to === null)).map(v => v.id));
    const logins = seed.items.filter(i => i.type === 'login' && i.status === 'active' && visible.has(i.vault_id)).map(i => {
      const current = i.revisions.at(-1), set = i.revisions.findLast(r => r.changed.includes('password'));
      return {item:i, id:i.id, urls:current.values.urls, password:current.values.password, password_set_at:current.values.password === null ? null : set.at};
    });
    assert.deepEqual(report.weak.map(r => [r.item_id, r.reasons]),
      logins.filter(l => l.password !== null && rules.weakReasons(l.password, policy).length).map(l => [l.id, rules.weakReasons(l.password, policy)]));
    const reuse = rules.reuseCounts(logins);
    assert.deepEqual(report.reused.map(r => [r.item_id, r.reuse_count]), logins.filter(l => reuse.has(l.id)).map(l => [l.id, reuse.get(l.id).length]));
    assert.deepEqual(report.exposed.map(r => [r.item_id, r.breach_ids]), logins.map(l => [l.id, seed.breaches.filter(b => rules.breachExposes(b, l, zone)).map(b => b.id)])
      .filter(([, ids]) => ids.length));
    const departed = seed.members.filter(m => ['left', 'removed'].includes(m.status));
    assert.deepEqual(report.former_members.map(r => [r.item_id, r.members.map(m => m.member_id)]), logins.map(l => [l.id,
      departed.filter(m => rules.formerMemberKnows(m, m.status_history.at(-1).at, l.item, l.password_set_at, vaults)).map(m => m.id)]).filter(([, ids]) => ids.length));
    assert.ok(report.weak.length && report.reused.length && report.exposed.length && report.former_members.length, name + ' shows every kind of flag');
    assert.ok(report.breaches.some(b => b.resolved) && report.breaches.some(b => !b.resolved));
  }
});

test('datasets: every secret carries one unique canary core, and no notice or activity row leaks one', () => {
  for (const name of NAMES) {
    const {seed, canary} = load(name), secrets = leak.secrets(seed, canary);
    assert.ok(secrets.every(s => s.cores.length === 1), name + ': one core per secret');
    assert.equal(new Set(canary.cores.map(c => c.core)).size, canary.cores.length);
    for (const c of canary.cores) assert.match(c.core, /^[abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789]{10}$/);
    assert.equal(canary.cores.reduce((n, c) => n + c.secrets.length, 0), secrets.length);
    assert.ok(seed.items.filter(i => i.type === 'card').every(i => i.revisions.every(r => r.values.number.startsWith('9'))));
    for (const record of [...seed.notices, ...seed.activity]) assert.deepEqual(leak.scanText(JSON.stringify(record), secrets), [], name + ' ' + record.id);
    assert.ok(!JSON.stringify(canary).includes(seed.organization.generator_seed));
    // The App never reads the index: its state holds no core list.
    assert.ok(!JSON.stringify(plugin.derive(seed, require(path.join(dir, name, 'clock.json')).initial_time).policy).includes(canary.cores[0].core));
  }
});
