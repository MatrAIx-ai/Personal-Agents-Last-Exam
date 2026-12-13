'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { ms } = require('../src/time.cjs');
const lib = require('../dataset/lib.cjs');
const history = require('../dev/generate-history.cjs');
const coverage = require('../dataset/fixture-coverage.cjs');

const root = path.join(__dirname, '..');
const bytes = rel => fs.readFileSync(path.join(root, rel));
const sha256 = buffer => crypto.createHash('sha256').update(buffer).digest('hex');
const FIXTURE = 'fixtures/minimal.json';
const raw = bytes(FIXTURE);
const seed = () => JSON.parse(raw.toString('utf8'));
const report = coverage.compute(raw);
const delivery = JSON.parse(bytes('dataset/COVERAGE.json').toString('utf8'));
const DELIVERY_SHA256 = {
  'dataset/COVERAGE.md': '409cd057c6797449b9043f7e85ae915a524c3cfd35b3b65b650ccdd74f0ab6ae',
  'dataset/COVERAGE.json': '537f7797d8cfef0eb56fb374d73b7520c4c944318e75e66efb3e2d6f0a78f5bc',
};
const COPIED = ['dataset/fixture-coverage.cjs', 'src/time.cjs', FIXTURE, 'fixtures/clock.json', 'dataset/COVERAGE.json', coverage.OUT.json, coverage.OUT.md];

const inCopy = run => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'plateway-fixture-coverage-')), copy = path.join(temporary, 'plateway');
  try {
    for (const rel of COPIED) { fs.mkdirSync(path.dirname(path.join(copy, rel)), { recursive: true }); fs.writeFileSync(path.join(copy, rel), bytes(rel)); }
    return run(copy);
  } finally { fs.rmSync(temporary, { recursive: true, force: true }); }
};
const check = copy => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(?:NODE_|NO_COLOR$|FORCE_COLOR$)/.test(name)));
  const { status, stdout, stderr } = spawnSync(process.execPath, ['dataset/fixture-coverage.cjs', '--check'], { cwd: copy, env, encoding: 'utf8' });
  return { status, out: stdout + stderr };
};
const flip = (copy, rel, at) => {
  const file = path.join(copy, rel), data = fs.readFileSync(file);
  data[at] = data[at] === 0x31 ? 0x32 : 0x31;
  fs.writeFileSync(file, data);
};

test('Fixture coverage counts the smoke fixture\'s 60 orders on 60 distinct dates, 48 generated and 12 authored, under its SHA-256', () => {
  assert.equal(report.schema, 'plateway.fixture-coverage.v1');
  assert.equal(report.file, FIXTURE);
  assert.equal(report.sha256, sha256(raw));
  assert.ok(report.sha256.startsWith('ee56a1f7'), report.sha256);
  assert.equal(report.time_zone, 'America/New_York');
  assert.equal(seed().time_zone, report.time_zone);
  assert.equal(report.date_field, 'placed_at');
  assert.equal(report.orders, 60);
  assert.equal(report.orders, seed().orders.length);
  assert.equal(report.distinct_dates, 60);
  assert.equal(report.distinct_dates, new Set(seed().orders.map(o => lib.localDate(o.placed_at))).size);
  assert.deepEqual(report.by_source, { generated: 48, authored: 12 });
  const sum = key => report.by_month.reduce((n, m) => n + m[key], 0);
  assert.equal(sum('generated'), report.by_source.generated);
  assert.equal(sum('authored'), report.by_source.authored);
  assert.equal(sum('distinct_dates'), report.distinct_dates);
  for (const m of report.by_month) {
    const list = seed().orders.filter(o => lib.localDate(o.placed_at).startsWith(m.month));
    assert.equal(m.generated + m.authored, list.length, m.month);
    assert.equal(m.distinct_dates, new Set(list.map(o => lib.localDate(o.placed_at))).size, m.month);
  }
  const md = bytes(coverage.OUT.md).toString('utf8');
  assert.ok(md.includes('\n| Month | Generated | Authored | Orders | Distinct dates |\n'));
  for (const m of report.by_month) assert.ok(md.includes('\n| ' + [m.month, m.generated, m.authored, m.generated + m.authored, m.distinct_dates].join(' | ') + ' |\n'), m.month);
  assert.ok(md.includes('\n- Orders: 60 (48 generated, 12 authored).\n- Distinct dates: 60.\n- Months with orders: 23 of 24.\n'));
});

test('Fixture coverage finds orders in 23 of the window\'s 24 months, and the only gap, 2026-12, follows the fixture clock', () => {
  assert.deepEqual(report.window, { from: lib.FIRST, to: lib.LAST, months: 24 });
  assert.deepEqual(report.window, { ...delivery.window, months: 24 });
  assert.deepEqual(report.by_month.map(m => m.month), lib.months());
  assert.equal(report.months_with_orders, 23);
  assert.equal(report.by_month.filter(m => m.generated + m.authored > 0).length, report.months_with_orders);
  assert.deepEqual(report.gaps.map(g => g.month), ['2026-12']);
  assert.equal(report.clock, lib.REFERENCE);
  assert.ok(lib.localDate(report.clock).slice(0, 7) < '2026-12');
  assert.ok(seed().orders.every(o => ms(o.placed_at) < ms(report.clock)));
  assert.ok(report.gaps[0].reason.includes('after the fixture clock ' + report.clock), report.gaps[0].reason);
  const md = bytes(coverage.OUT.md).toString('utf8');
  assert.ok(md.includes('- 2026-12: ' + report.gaps[0].reason), 'the Markdown report lists the gap with its reason');
});

test('Fixture coverage source rule agrees with the IDs dev/generate-history.cjs writes', () => {
  const data = seed();
  const written = history.build(seed()).history.orders.map(o => o.id);
  const kept = history.authored(seed()).orders.map(o => o.id);
  assert.equal(written.length, 48);
  assert.deepEqual(data.orders.filter(o => coverage.source(o.id) === 'generated').map(o => o.id), written);
  assert.deepEqual(data.orders.filter(o => coverage.source(o.id) === 'authored').map(o => o.id), kept);
  for (const o of data.orders) assert.equal(coverage.source(o.id) === 'generated', history.HISTORY.test(o.id), o.id);
  assert.deepEqual(report.by_source, { generated: written.length, authored: kept.length });
});

test('Fixture coverage --check passes on the committed report and fails when one byte changes', () => {
  const fresh = coverage.outputs(raw);
  for (const rel of [coverage.OUT.json, coverage.OUT.md]) assert.ok(bytes(rel).equals(Buffer.from(fresh[rel])), rel + ' matches a fresh computation');
  assert.equal(inCopy(copy => check(copy).status), 0);
  for (const rel of [coverage.OUT.md, coverage.OUT.json]) {
    inCopy(copy => {
      const at = fs.readFileSync(path.join(copy, rel)).indexOf('2026-');
      assert.ok(at > 0);
      flip(copy, rel, at + 1);
      const { status, out } = check(copy);
      assert.equal(status, 1, rel);
      assert.ok(out.includes('differs: ' + rel), out);
    });
  }
  inCopy(copy => {
    const at = fs.readFileSync(path.join(copy, FIXTURE)).indexOf('plateway-minimal-1');
    assert.ok(at > 0);
    flip(copy, FIXTURE, at + 'plateway-minimal-'.length);
    const { status, out } = check(copy);
    assert.equal(status, 1);
    assert.ok(out.includes(coverage.OUT.json) && out.includes(coverage.OUT.md), out);
  });
});

test('Fixture coverage leaves the delivery coverage report byte for byte as it was', () => {
  for (const [rel, digest] of Object.entries(DELIVERY_SHA256)) assert.equal(sha256(bytes(rel)), digest, rel);
});

test('Fixture coverage says it covers the smoke fixture and cites the delivery dataset\'s 222 and 253 dates and the dates of its observed pages', () => {
  const anchor = delivery.gaps.find(g => g.kind === 'real_data_anchor');
  assert.deepEqual(report.delivery_dataset, {
    report: 'dataset/COVERAGE.md',
    dataset_id: delivery.dataset_id,
    record_dates: delivery.distinct_dates.coverage,
    record_dates_with_replay_log: delivery.distinct_dates.global,
    real_data_anchor: { period: anchor.period, status: anchor.status },
  });
  assert.equal(report.delivery_dataset.record_dates, 222);
  assert.equal(report.delivery_dataset.record_dates_with_replay_log, 253);
  assert.deepEqual(report.delivery_dataset.real_data_anchor, { period: anchor.period, status: 'catalog observed where a page was retrieved; account records synthetic' });
  const md = coverage.render(report);
  assert.ok(md.startsWith('# Plateway smoke fixture: coverage\n'));
  assert.ok(md.includes('covers the smoke fixture `' + FIXTURE + '`'));
  assert.ok(md.includes('222 distinct dates of App records, 253 with the replay log'));
  assert.ok(md.includes('Its catalog follows the store pages observed on ' + anchor.period + ' (catalog observed where a page was retrieved; account records synthetic); the fixture shares that catalog.'));
  const without = coverage.render({ ...report, delivery_dataset: { ...report.delivery_dataset, real_data_anchor: null } });
  assert.ok(!without.includes('store pages observed'));
});
