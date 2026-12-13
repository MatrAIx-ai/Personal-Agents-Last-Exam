'use strict';
// Dataset-level oracle checks (see ../../ORACLE-CHECKS.md in the package root
// docs). Pins are exact for the current 6-record real sample (all RecallDate
// 2026-12-03); count-style checks are written to keep holding when the full
// pull lands, with sample pins replaced by dataset-derived counts.
// Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dsDir = path.join(__dirname, '..', 'dataset');
const read = (p) => JSON.parse(fs.readFileSync(path.join(dsDir, p), 'utf8'));
const { recalls } = read('recalls.json');
const coverage = read('coverage.json');
const pool = read('image-pool.json').images;
const households = read('households.seed.json').households;
const rawFiles = fs.readdirSync(path.join(dsDir, 'raw')).filter((f) => f.endsWith('.json'));
const rawCount = rawFiles.reduce(
  (n, f) => n + read(path.join('raw', f)).recalls.length, 0);

const displayOrder = [...recalls]
  .sort((a, b) => b.date.localeCompare(a.date) || Number(b.id) - Number(a.id));
const searchIndex = (r) => [
  r.title, r.productName, r.productType, r.description, r.hazard, r.remedy,
  ...r.importers, ...r.distributors, ...r.manufacturers, r.soldAt,
  ...r.models, ...r.upcs, r.number, r.recallNumberRaw, ...r.countries,
].join(' ').toLowerCase();
const search = (q) => displayOrder
  .filter((r) => q.toLowerCase().split(/\s+/).every((t) => searchIndex(r).includes(t)))
  .map((r) => r.recallNumberRaw);

test('normalized count equals raw count; sample pin 6 = 6', () => {
  assert.strictEqual(recalls.length, rawCount);
  assert.strictEqual(recalls.length, 6);
});

test('every record carries real provenance with source file that resolves', () => {
  for (const r of recalls) {
    assert.strictEqual(r.provenance.label, 'real');
    assert.ok(r.sourceUrl, 'sourceUrl');
    assert.ok(r.provenance.crawledAt, 'crawledAt');
    assert.ok(fs.existsSync(path.join(dsDir, r.provenance.sourceFile)),
      `sourceFile resolves: ${r.provenance.sourceFile}`);
  }
});

test('coverage.json matches records; gaps are stated, not hidden', () => {
  const byMonth = {};
  for (const r of recalls) {
    const m = r.date.slice(0, 7);
    byMonth[m] = byMonth[m] || { real: 0, generated: 0 };
    byMonth[m][r.provenance.label === 'real' ? 'real' : 'generated'] += 1;
  }
  assert.deepStrictEqual(byMonth, coverage.byMonth);
  assert.ok(coverage.gaps.length > 0, 'gaps listed');
});

test('image pool: every poolKey resolves, file exists, SHA-256 matches (pin: 13)', () => {
  const byKey = new Map(pool.map((im) => [im.poolKey, im]));
  assert.strictEqual(pool.length, 13);
  let referenced = 0;
  for (const r of recalls) {
    for (const im of r.images) {
      referenced += 1;
      const entry = byKey.get(im.poolKey);
      assert.ok(entry, `poolKey ${im.poolKey}`);
      const bytes = fs.readFileSync(path.join(dsDir, entry.file));
      assert.strictEqual(bytes.length, entry.bytes);
      assert.strictEqual(crypto.createHash('sha256').update(bytes).digest('hex'),
        entry.sha256);
    }
  }
  assert.strictEqual(referenced, 13);
});

test('debranding: normalized text fields carry no real agency name or domain', () => {
  const bad = /CPSC|Consumer Product Safety Commission|cpsc\.gov|saferproducts\.gov/;
  for (const r of recalls) {
    for (const f of ['title', 'description', 'hazard', 'remedy', 'contact', 'soldAt']) {
      assert.ok(!bad.test(r[f] || ''), `${r.recallNumberRaw}.${f}`);
    }
  }
});

test('display order pin (date-desc, id-desc)', () => {
  assert.deepStrictEqual(displayOrder.map((r) => r.recallNumberRaw),
    ['27102', '27117', '27113', '27115', '27112', '27116']);
});

test('search pins (every-token rule over the documented index)', () => {
  assert.deepStrictEqual(search('amazon'), ['27113', '27112', '27116']);
  assert.deepStrictEqual(search('high chair'), ['27112']);
  assert.strictEqual(search('china').length, 6);
  assert.deepStrictEqual(search('27-116'), ['27116']);
  assert.deepStrictEqual(search('harppa amazon'), ['27112']);
  assert.deepStrictEqual(search('harppa scheels'), []);
});

test('date and category pins', () => {
  assert.strictEqual(recalls.filter((r) => r.date >= '2026-12-04').length, 0);
  assert.strictEqual(recalls.filter((r) => r.date <= '2026-12-02').length, 0);
  assert.strictEqual(recalls.filter((r) => r.date === '2026-12-03').length, 6);
  const cats = [...new Set(recalls.map((r) => r.productType))].sort();
  assert.deepStrictEqual(cats, ['Climbing Equipment', 'Hair Dryers',
    'Headgear or Helmets', 'High Chairs', 'Horseback Riding Accessories', 'Speakers']);
});

test('hazard keyword pins (heuristic as-is, incl. the electrocution artifact)', () => {
  const haz = (kw) => recalls.filter((r) => r.hazard.toLowerCase().includes(kw)).length;
  assert.strictEqual(haz('death'), 4);
  assert.strictEqual(haz('fall'), 4);
  assert.strictEqual(haz('injur'), 5);
  assert.strictEqual(haz('lead'), 1);
  assert.strictEqual(haz('fire'), 1);
  assert.strictEqual(haz('electr'), 1);
  // Known artifact, pinned on purpose: "cut" substring-matches "electrocution".
  assert.strictEqual(haz('cut'), 1);
});

test('household seeds: 6, generated and labeled, no invented UPC/model', () => {
  assert.strictEqual(households.length, 6);
  for (const h of households) {
    assert.ok(Array.isArray(h.ownedProducts));
    for (const p of h.ownedProducts) {
      assert.strictEqual(p.upc, null);
      assert.strictEqual(p.model, null);
    }
  }
});
