#!/usr/bin/env node
'use strict';

/**
 * Reproducible majority-real 2025-01-01..2026-12-31 dataset builder for BenchGuide.
 * Combines:
 *  - 8 core real consumer products (with Wikimedia Commons CC0/CC-BY/CC-BY-SA photos &
 *    published HouseFresh/manufacturer specs) preserved from the baseline eval seed.
 *  - 120+ additional real 2025-01..2026-12 consumer hardware reviews collected from
 *    RTINGS.com, HouseFresh, and The Coffee Chronicler (stored in fixtures/real-reviews-2025-2026.json)
 *    spanning all 4 categories (air_purifier, cordless_vacuum, anc_headphones, coffee_grinder)
 *    and all 24 months 2025-01 through 2026-12.
 *  - 22 controlled synthetic evaluation products (preserving deterministic scoring/visual-swap
 *    fixture IDs & bundled chart asset references) plus private user shortlist/dismissed/profile.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const EVAL_PATH = path.join(ROOT, 'fixtures', 'eval-2025-2026.json');
const REAL_PATH = path.join(ROOT, 'fixtures', 'real-reviews-2025-2026.json');
const PHOTOS_MANIFEST_PATH = path.join(ROOT, 'fixtures', 'photos-manifest.json');
const BINDING_PATH = path.join(ROOT, 'fixtures', 'binding.json');
const plugin = require(path.join(ROOT, 'plugin.cjs'));
const { compile } = require(path.join(ROOT, 'tests', 'schema-validator.cjs'));

const existing = JSON.parse(fs.readFileSync(EVAL_PATH, 'utf8'));
const collected = JSON.parse(fs.readFileSync(REAL_PATH, 'utf8'));
const photosManifest = fs.existsSync(PHOTOS_MANIFEST_PATH)
  ? JSON.parse(fs.readFileSync(PHOTOS_MANIFEST_PATH, 'utf8'))
  : { photos: [] };
const photoByProductId = new Map((photosManifest.photos || []).map(p => [p.product_id, p]));
const binding = JSON.parse(fs.readFileSync(BINDING_PATH, 'utf8'));

// Verified published independent HouseFresh 1 m SPL readings for Levoit Core 300S
// (exact same HouseFresh 3 ft / 1 m SPL protocol used for Levoit Core 300)
const VERIFIED_ENRICHMENT = {
  'purifier-levoit-core-300s-ho': {
    price_usd: 149,
    summary: 'Smart Wi-Fi version of the cylindrical Levoit Core 300 tabletop HEPA purifier with AirSight Plus laser dust sensor, auto mode, and VeSync app control (219 sq ft / 141 CFM smoke CADR). Published HouseFresh 1 m SPL testing measured 38.9 dBA on Speed 1, 45.7 dBA on Speed 2, and 54.5 dBA on Speed 3 (High).',
    measured_noise_db_high: 54.5,
    test_values_origin: 'published_independent_and_manufacturer_spec',
    test_values_note: 'Noise readings (38.9 / 45.7 / 54.5 dBA at 1 m / 3 ft) sourced from published HouseFresh review; CADR, coverage, and rated noise range from Levoit Core 300S official specs.',
    measurements: [
      {
        metric: 'Noise — High / Speed 3',
        value: '54.5 dBA',
        source_type: 'published_measurement',
        source_label: 'HouseFresh Review',
        source_url: 'https://housefresh.com/levoit-core-300s-review/',
        method: 'SPL meter at 1 m / 3 ft (same protocol as Levoit Core 300)',
      },
      {
        metric: 'Noise — Medium / Speed 2',
        value: '45.7 dBA',
        source_type: 'published_measurement',
        source_label: 'HouseFresh Review',
        source_url: 'https://housefresh.com/levoit-core-300s-review/',
        method: 'SPL meter at 1 m / 3 ft',
      },
      {
        metric: 'Noise — Sleep / Speed 1',
        value: '38.9 dBA',
        source_type: 'published_measurement',
        source_label: 'HouseFresh Review',
        source_url: 'https://housefresh.com/levoit-core-300s-review/',
        method: 'SPL meter at 1 m / 3 ft',
      },
      {
        metric: 'Rated Noise Range',
        value: '22–48 dB',
        source_type: 'manufacturer_spec',
        source_label: 'Levoit Core 300S Official Specs',
        source_url: 'https://levoit.com/products/core-300s-smart-true-hepa-air-purifier',
        method: 'Manufacturer acoustic chamber rating',
      },
      {
        metric: 'CADR (Smoke)',
        value: '141 CFM (240 m³/h)',
        source_type: 'manufacturer_spec',
        source_label: 'Levoit / AHAM Rated Spec',
        source_url: 'https://levoit.com/products/core-300s-smart-true-hepa-air-purifier',
        method: 'AHAM AC-1 rated CADR',
      },
      {
        metric: 'Room Coverage & Power',
        value: '219 sq ft (4.8 ACH) · 26 W · 2.7 kg',
        source_type: 'manufacturer_spec',
        source_label: 'Levoit Core 300S Official Specs',
        source_url: 'https://levoit.com/products/core-300s-smart-true-hepa-air-purifier',
        method: 'Manufacturer datasheet',
      },
    ],
  },
};

// Keep the 30 baseline products (8 core real + 22 synthetic evaluation fixtures) idempotently
const coreProducts = existing.products.filter(p => !/-(rt|ho|co)(-\d+)?$/.test(p.id));
const existingIds = new Set(coreProducts.map(p => p.id));
const existingNames = new Set(coreProducts.map(p => p.name.toLowerCase()));

const addedReal = [];
for (const p of collected.products || []) {
  if (existingIds.has(p.id) || existingNames.has(p.name.toLowerCase())) continue;
  existingIds.add(p.id);
  existingNames.add(p.name.toLowerCase());
  const clone = structuredClone(p);
  const enr = VERIFIED_ENRICHMENT[clone.id];
  if (enr) {
    clone.price_usd = enr.price_usd;
    clone.summary = enr.summary;
    clone.metrics.measured_noise_db_high = enr.measured_noise_db_high;
    clone.provenance.test_values_origin = enr.test_values_origin;
    clone.provenance.test_values_note = enr.test_values_note;
    clone.measurements = structuredClone(enr.measurements);
  }
  const photo = photoByProductId.get(clone.id);
  if (photo) {
    clone.provenance.photo_credit = photo.photo_credit;
    clone.provenance.photo_license = photo.photo_license;
    clone.provenance.photo_source_url = photo.photo_source_url;
    clone.provenance.local_photo = photo.web_path;
    clone.provenance.local_photo_sha256 = photo.sha256;
  }
  addedReal.push(clone);
}

const merged = {
  account_id: existing.account_id,
  owner_person_id: existing.owner_person_id,
  products: [...coreProducts, ...addedReal],
  profile: structuredClone(existing.profile),
  shortlist: structuredClone(existing.shortlist),
  dismissed: structuredClone(existing.dismissed),
};

const seedValidator = compile(
  JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'seed.schema.json'), 'utf8')),
  path.join(ROOT, 'schemas')
);
if (!seedValidator(merged)) {
  console.error('BenchGuide eval seed schema errors:', seedValidator.errors);
  process.exit(1);
}
plugin.validateSeed({ binding }, merged);

fs.writeFileSync(EVAL_PATH, JSON.stringify(merged, null, 2) + '\n', 'utf8');
const sha = crypto.createHash('sha256').update(fs.readFileSync(EVAL_PATH)).digest('hex');

const realProds = merged.products.filter(p => p.provenance?.product_origin === 'real_sourced');
const synthProds = merged.products.filter(p => p.provenance?.product_origin !== 'real_sourced');
const realRevs = realProds.reduce((a, p) => a + p.revisions.length, 0);
const synthRevs = synthProds.reduce((a, p) => a + p.revisions.length, 0);
const totalReal = realProds.length + realRevs;
const totalSynth = synthProds.length + synthRevs + merged.shortlist.length + merged.dismissed.length + 1;

console.log(JSON.stringify({
  eval_path: path.relative(ROOT, EVAL_PATH),
  sha256: sha,
  real_products: realProds.length,
  real_revisions: realRevs,
  synthetic_products: synthProds.length,
  synthetic_revisions: synthRevs,
  private_user_records: merged.shortlist.length + merged.dismissed.length + 1,
  total_real_records: totalReal,
  total_synthetic_records: totalSynth,
  real_share_percent: Math.round((1000 * totalReal) / (totalReal + totalSynth)) / 10,
  status: 'VALIDATED',
}, null, 2));
