'use strict';
// The evaluation dataset: the generator and the coverage report reproduce every
// file byte for byte, every seed loads through the harness at its clock, and
// the dataset meets the plan's counts, statuses, dates and file budget.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const plugin = require('../plugin.cjs');
const rules = require('../src/rules.cjs');
const {fixture} = require('./harness.cjs');
const {compile} = require('./schema-validator.cjs');
const app = path.resolve(__dirname, '..');
const descriptorValid = compile(require('../schemas/asset-descriptor.schema.json'), path.join(app, 'schemas'));
const index = require('../data/evaluation/index.json'), coverage = require('../data/evaluation/coverage.json');
const read = (account, file) => JSON.parse(fs.readFileSync(path.join(app, 'data/evaluation', account, file), 'utf8'));
const sha256 = body => crypto.createHash('sha256').update(body).digest('hex');
const tally = list => Object.fromEntries([...new Set(list)].sort().map(k => [k, list.filter(x => x === k).length]));
const node = args => execFileSync(process.execPath, args, {cwd:app, encoding:'utf8', stdio:['ignore', 'pipe', 'pipe']});
const STATUSES = ['draft', 'discarded', 'submitted', 'in_process', 'action_required', 'approved', 'mailed', 'completed', 'superseded', 'draft_expired',
  'closed_incomplete'];
const filesOf = seed => seed.applications.flatMap(a => [...a.photos, ...a.name_documents.flatMap(n => n.files)].map(f => ({f, app:a})));

test('dataset: the generator and the coverage report reproduce every file', () => {
  assert.match(node(['scripts/generate-dataset.cjs', '--check']), /^Checked [0-9]+ files\./);
  assert.match(node(['scripts/coverage.cjs', '--check']), /^Checked the coverage report/);
});

test('dataset: every seed loads through the harness at its clock, with its binding and an index entry', () => {
  assert.equal(index.accounts.length, 24);
  for (const entry of index.accounts) {
    const seed = read(entry.name, 'seed.json'), binding = read(entry.name, 'binding.json'), clock = read(entry.name, 'clock.json').initial_time;
    const f = fixture({seed, binding, now:clock});
    f.load(seed, clock);
    assert.deepEqual(f.data, seed, entry.name);
    assert.deepEqual([seed.account_id, clock, binding.objects.merrowby, binding.accounts[0].account_id], [entry.account_id, entry.clock, plugin.objects(seed), seed.account_id]);
    assert.equal(seed.account.synthetic, true, entry.name);
    assert.equal(seed.account.time_zone, 'America/Chicago');
    // The clock is inside the window's last day or just after it.
    assert.ok(clock >= '2026-12-31' && Date.parse(clock) <= Date.parse('2027-01-01T23:59:59-06:00'), entry.name + ' ' + clock);
    assert.ok(seed.account.cards.every(c => c.masked_number.startsWith('9')));
    assert.deepEqual(seed.offices.map(o => o.id), ['of-1', 'of-2', 'of-3', 'of-4']);
  }
});

test('dataset: the counts of every seed match the index, and the totals meet the plan', () => {
  const sum = {documents:0, applications:0, corrections:0, shipments:0, scans:0, appointments:0, reports:0, notices:0, records:0, assets:0};
  const statuses = [], appointments = [];
  for (const entry of index.accounts) {
    const seed = read(entry.name, 'seed.json'), clock = read(entry.name, 'clock.json').initial_time, d = plugin.derive(seed, clock), n = entry.counts;
    const shipments = seed.applications.flatMap(a => a.shipments), status = [...d.applications.values()].map(x => x.status);
    assert.ok(shipments.every(x => x.scans.length <= 2), entry.name);
    const got = {documents:seed.documents.length, applications:seed.applications.length, corrections:seed.applications.reduce((k, a) => k + a.corrections.length, 0),
      shipments:shipments.length, scans:shipments.reduce((k, s) => k + s.scans.length, 0), appointments:seed.appointments.length, reports:seed.reports.length,
      notices:seed.notices.length, records:plugin.records(seed).length, assets:read(entry.name, 'assets.catalog.json').assets.length};
    assert.deepEqual(got, {documents:n.documents, applications:n.applications, corrections:n.corrections, shipments:n.shipments, scans:n.scans,
      appointments:n.appointments, reports:n.reports, notices:n.notices, records:entry.records, assets:n.assets}, entry.name);
    assert.deepEqual(tally(status), n.application_status, entry.name);
    assert.deepEqual(tally(seed.appointments.map(a => a.status)), n.appointment_status, entry.name);
    for (const k of Object.keys(sum)) sum[k] += got[k];
    statuses.push(...status);
    appointments.push(...seed.appointments.map(a => a.status));
  }
  for (const k of Object.keys(sum)) assert.equal(index.totals[k], sum[k], k);
  // The plan asks for about 70 books and cards and 80 shipments, which cannot both hold; the dataset sits between them.
  // It also asks for about 55 applications, 30 corrections, 30 appointments, 12 reports and 40 address changes.
  assert.ok(sum.documents >= 70 && sum.documents <= 95, 'documents ' + sum.documents);
  assert.ok(sum.shipments >= 45 && sum.shipments <= 55, 'shipments ' + sum.shipments);
  assert.ok(sum.scans >= 2 * sum.shipments - index.totals.in_transit * 2 && sum.scans <= 2 * sum.shipments, 'scans ' + sum.scans);
  assert.ok(sum.applications >= 50 && sum.applications <= 60, 'applications ' + sum.applications);
  assert.ok(sum.corrections >= 30 && sum.appointments >= 30, 'corrections and appointments');
  assert.equal(sum.reports, 12);
  assert.ok(index.totals.address_changes >= 40 && index.totals.address_changes <= 50, 'address changes ' + index.totals.address_changes);
  // About half of the mailed applications order a book and a card together.
  const mailed = index.totals.mailed_applications, total = Object.values(mailed).reduce((n, x) => n + x, 0);
  assert.ok(mailed.both / total >= 0.4 && mailed.both / total <= 0.65, JSON.stringify(mailed));
  assert.deepEqual([...new Set(statuses)].sort(), [...STATUSES].sort());
  assert.deepEqual([...new Set(appointments)].sort(), ['attended', 'booked', 'cancelled', 'no_show']);
});

test('dataset: each seed is under 1 MiB with at most 16 kept files and 400 KiB, and each kept file matches its catalog', () => {
  let older = 0;
  for (const entry of index.accounts) {
    const seedBytes = fs.statSync(path.join(app, 'data/evaluation', entry.name, 'seed.json')).size;
    const seed = read(entry.name, 'seed.json'), catalog = read(entry.name, 'assets.catalog.json'), files = filesOf(seed);
    assert.ok(seedBytes < 1024 * 1024, entry.name + ' seed is ' + seedBytes + ' bytes');
    assert.ok(catalog.assets.length <= 16, entry.name);
    assert.deepEqual(files.filter(x => x.f.asset_id !== null).map(x => x.f.asset_id).sort(), catalog.assets.map(a => a.asset_id).sort(), entry.name);
    let bytes = 0;
    for (const asset of catalog.assets) {
      const body = fs.readFileSync(path.join(app, asset.storage.path)), {f, app:owner} = files.find(x => x.f.asset_id === asset.asset_id);
      bytes += body.length;
      assert.ok(descriptorValid(asset), asset.asset_id);
      assert.ok(asset.storage.path.startsWith('assets/evaluation/' + entry.name + '/'));
      assert.deepEqual([asset.integrity.sha256, asset.integrity.bytes, asset.mime_type, asset.subjects[0].object_id, asset.subjects[0].account_id],
        [sha256(body), body.length, f.mime_type, owner.id, seed.account_id], asset.asset_id);
      assert.deepEqual([f.sha256, f.size], [sha256(body), body.length]);
      if (f.mime_type === 'application/pdf') assert.ok(body.length < 6 * 1024 && body.toString('latin1').includes('SYNTHETIC DOCUMENT'));
      else assert.equal(rules.photoProblem({mime_type:f.mime_type, base64:body.toString('base64')}, seed.rules), null);
    }
    assert.ok(bytes <= 400 * 1024 && bytes === entry.counts.asset_bytes, entry.name);
    older += files.filter(x => x.f.asset_id === null).length;
  }
  // Older files and repeated uploads stay as metadata: a hash, a size and no asset.
  assert.ok(older > 0);
  const total = fs.readdirSync(path.join(app, 'data/evaluation'), {recursive:true}).map(f => path.join(app, 'data/evaluation', f))
    .filter(f => fs.statSync(f).isFile()).reduce((n, f) => n + fs.statSync(f).size, 0);
  assert.ok(total < 10 * 1024 * 1024, 'data/evaluation holds ' + total + ' bytes');
});

test('dataset: records cover every month of 2025 and 2026 on at least 300 distinct local dates', () => {
  assert.equal(coverage.months.length, 24);
  assert.deepEqual(coverage.months_without_records, []);
  assert.ok(coverage.months.every(m => m.all > 0 && m.source === 'synthetic'));
  assert.ok(coverage.distinct_dates >= 300, coverage.distinct_dates + ' distinct dates');
  assert.ok(coverage.first_date >= '2025-01-01' && coverage.last_date <= '2026-12-31');
  assert.deepEqual(coverage.synthetic, {accounts:24, all_synthetic:true});
  assert.deepEqual(coverage.accounts.map(a => [a.account, a.distinct_dates]), index.accounts.map(a => [a.name, a.distinct_dates]));
});

// The text a JPEG carries outside its image data: its comment segments.
function jpegComments(b) {
  const out = [];
  for (let i = 2; i + 4 < b.length && b[i] === 0xff && b[i + 1] !== 0xda;) {
    const length = b.readUInt16BE(i + 2);
    if (b[i + 1] === 0xfe) out.push(b.toString('latin1', i + 4, i + 2 + length));
    i += 2 + length;
  }
  return out.join('\n');
}
test('dataset: every email address and host name ends in .example, and no local path appears', () => {
  const emails = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+/g, hosts = /https?:\/\/([^/\s"')]+)/g;
  const check = (text, where) => {
    for (const m of text.match(emails) || []) assert.match(m, /\.example$/, where + ': ' + m);
    for (const m of text.matchAll(hosts)) assert.match(m[1], /\.example$/, where + ': ' + m[1]);
    assert.doesNotMatch(text, /\/Users\/|\/home\/|[A-Z]:\\/, where);
  };
  for (const entry of index.accounts) {
    const seed = read(entry.name, 'seed.json');
    // The rule sources and office pages cite the State Department pages that the published values come from; they are not personal data.
    check(JSON.stringify({...seed, rules:{...seed.rules, sources:[]}, offices:seed.offices.map(o => ({...o, source_url:null}))}), entry.name + ' seed');
    for (const file of ['binding.json', 'assets.catalog.json']) check(fs.readFileSync(path.join(app, 'data/evaluation', entry.name, file), 'utf8'), entry.name + ' ' + file);
    // A photo's compressed bytes can look like any text, so only its comment segments are read; a PDF is read whole.
    for (const asset of read(entry.name, 'assets.catalog.json').assets) {
      const bytes = fs.readFileSync(path.join(app, asset.storage.path));
      check(asset.mime_type === 'image/jpeg' ? jpegComments(bytes) : bytes.toString('latin1'), asset.storage.path);
    }
  }
  for (const file of ['index.json', 'coverage.json', 'coverage.md', 'README.md']) check(fs.readFileSync(path.join(app, 'data/evaluation', file), 'utf8'), file);
});

test('dataset: --as-of writes seeds that stood at an earlier instant, with later records left out', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'merrowby-as-of-'));
  try {
    node(['scripts/generate-dataset.cjs', '--as-of', '2026-04-20T12:00:00-05:00', '--out', out, '--account', 'castillo,okonkwo,quintero']);
    const status = {};
    for (const name of ['castillo', 'okonkwo', 'quintero']) {
      const folder = path.join(out, 'data/evaluation', name), load = file => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
      const seed = load('seed.json'), clock = load('clock.json').initial_time;
      assert.equal(clock, '2026-04-20T12:00:00-05:00');
      fixture({seed, binding:load('binding.json'), now:clock});
      for (const asset of load('assets.catalog.json').assets) assert.equal(sha256(fs.readFileSync(path.join(out, asset.storage.path))), asset.integrity.sha256);
      const d = plugin.derive(seed, clock);
      status[name] = seed.applications.map(a => d.applications.get(a.id).status);
    }
    // Castillo had answered her photo request and not yet upgraded; Okonkwo's photo request was open; Quintero's 2025 renewal had closed incomplete.
    assert.deepEqual(status, {castillo:['discarded', 'in_process'], okonkwo:['action_required'], quintero:['closed_incomplete']});
  } finally {
    fs.rmSync(out, {recursive:true, force:true});
  }
});
