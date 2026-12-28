'use strict';
// Dataset-level oracle checks (see ../../ORACLE-CHECKS.md in the package root
// docs). Full-pull pins are exact for the 996-record real dataset: the 978
// records merged 2026-12-14 plus the 18-record late-December pull of 2026-12-27
// (RecallDate 2025-01-02..2026-12-17, queries through 2026-12-27); the original 6-record
// sample pins run against the frozen recalls.sample.json split.
// Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dsDir = path.join(__dirname, '..', 'dataset');
const read = (p) => JSON.parse(fs.readFileSync(path.join(dsDir, p), 'utf8'));
const { recalls } = read('recalls.json');
const sample = read('recalls.sample.json').recalls;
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

test('normalized count equals raw count; full pin 996, sample pin 6', () => {
  assert.strictEqual(recalls.length, rawCount);
  assert.strictEqual(recalls.length, 996);
  assert.strictEqual(new Set(recalls.map((r) => r.id)).size, 996);
  assert.strictEqual(sample.length, 6);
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

test('image pool: poolKeys resolve + SHA-256; rest are placeholders (pin: 13 pooled)', () => {
  const byKey = new Map(pool.map((im) => [im.poolKey, im]));
  assert.strictEqual(pool.length, 13);
  let referenced = 0;
  let placeholders = 0;
  for (const r of recalls) {
    for (const im of r.images) {
      assert.ok(im.sourceUrl, 'image metadata preserved');
      if (im.placeholder) {
        placeholders += 1;
        assert.strictEqual(im.poolKey, null);
        assert.ok(im.placeholderReason, 'placeholder reason recorded');
        continue;
      }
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
  assert.strictEqual(placeholders, 3356);
});

test('debranding: normalized text fields carry no real agency name or domain', () => {
  const bad = /CPSC|Consumer Product Safety Commission|cpsc\.gov|saferproducts\.gov/;
  for (const r of recalls) {
    for (const f of ['title', 'description', 'hazard', 'remedy', 'contact', 'soldAt']) {
      assert.ok(!bad.test(r[f] || ''), `${r.recallNumberRaw}.${f}`);
    }
  }
});

test('display order pin (date-desc, id-desc); sample order frozen', () => {
  assert.strictEqual(displayOrder[0].recallNumberRaw, '27154'); // 2026-12-17 (late-December pull)
  assert.strictEqual(displayOrder[displayOrder.length - 1].recallNumberRaw, '25081'); // 2025-01-02
  const sampleOrder = [...sample]
    .sort((a, b) => b.date.localeCompare(a.date) || Number(b.id) - Number(a.id));
  assert.deepStrictEqual(sampleOrder.map((r) => r.recallNumberRaw),
    ['27102', '27117', '27113', '27115', '27112', '27116']);
});

test('search pins (every-token rule over the documented index)', () => {
  assert.strictEqual(search('amazon').length, 560);
  assert.strictEqual(search('high chair').length, 17);
  assert.strictEqual(search('china').length, 763);
  assert.deepStrictEqual(search('27-116'), ['27116']);
  assert.deepStrictEqual(search('harppa amazon'), ['27112', '26651']);
  assert.deepStrictEqual(search('harppa scheels'), []);
});

test('date and category pins', () => {
  // The last query ended 2026-12-27: nothing later exists; 18 records are dated 2026-12-17.
  assert.strictEqual(recalls.filter((r) => r.date > '2026-12-27').length, 0);
  assert.strictEqual(recalls.filter((r) => r.date === '2026-12-17').length, 18);
  assert.strictEqual(recalls.filter((r) => r.date > '2026-12-10' && r.date !== '2026-12-17').length, 0);
  assert.strictEqual(recalls.filter((r) => r.date < '2025-01-01').length, 0);
  assert.strictEqual(recalls.filter((r) => r.date === '2026-12-03').length, 6);
  assert.strictEqual(recalls.filter((r) => r.historyUnavailable).length, 349);
  const cats = [...new Set(recalls.map((r) => r.productType).filter(Boolean))].sort();
  assert.strictEqual(cats.length, 106);
  const sampleCats = [...new Set(sample.map((r) => r.productType))].sort();
  assert.deepStrictEqual(sampleCats, ['Climbing Equipment', 'Hair Dryers',
    'Headgear or Helmets', 'High Chairs', 'Horseback Riding Accessories', 'Speakers']);
});

test('hazard keyword pins (heuristic as-is, incl. the electrocution artifact)', () => {
  const haz = (kw) => recalls.filter((r) => r.hazard.toLowerCase().includes(kw)).length;
  assert.strictEqual(haz('death'), 508);
  assert.strictEqual(haz('fall'), 157);
  assert.strictEqual(haz('injur'), 562);
  assert.strictEqual(haz('lead'), 24);
  assert.strictEqual(haz('fire'), 188);
  assert.strictEqual(haz('electr'), 55);
  // Known artifact, pinned on purpose: "cut" substring-matches "electrocution".
  assert.strictEqual(haz('cut'), 33);
});

test('household seeds: 6, generated, match classes, no invented UPC/model', () => {
  const named = new Set(require('../dataset/recall-models.json').recalls.flatMap(x => x.models));
  assert.strictEqual(households.length, 6);
  const classes = new Set();
  const byId = new Map(recalls.map((r) => [r.id, r]));
  for (const h of households) {
    assert.ok(Array.isArray(h.ownedProducts));
    for (const p of h.ownedProducts) {
      classes.add(p.matchClass);
      // A model is either absent or copied from a model number a real recall names in its text.
      assert.ok(p.model === null || named.has(p.model), 'model named by a recall: ' + p.model);
      if (p.upc !== null) {
        // The only non-null UPC is copied from its source record.
        assert.ok(p.recallId && byId.get(p.recallId).upcs.includes(p.upc),
          `UPC sourced from record ${p.recallId}`);
      }
      if (p.recallId) assert.ok(byId.has(p.recallId), `recallId ${p.recallId} resolves`);
    }
  }
  assert.deepStrictEqual([...classes].sort(),
    ['exact', 'missing-field', 'near-miss', 'no-match', 'possible', 'unknown']);
});
