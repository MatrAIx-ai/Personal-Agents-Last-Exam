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

// Clean up four scraped review headlines into canonical consumer hardware model names
const CLEAN_MODEL_NAMES = {
  'grinder-df64-grinder-co': 'Turin DF64 Grinder',
  'purifier-xiaomi-4-compact-ho': 'Xiaomi Smart Air Purifier 4 Compact',
  'purifier-blueair-blue-signature-ho': 'Blueair Blue Signature',
  'grinder-ssp-burrs-explained-co': 'SSP 64mm Flat Burrs',
};

// Verified published independent HouseFresh 1 m / 3 ft SPL readings & rated CADR specs
// (collected verbatim from HouseFresh independent review pages on 2026-12-29)
const VERIFIED_ENRICHMENT = {
  'purifier-levoit-core-300s-ho': {
    price_usd: 149,
    summary: 'Smart Wi-Fi version of the cylindrical Levoit Core 300 tabletop HEPA purifier with AirSight Plus laser dust sensor, auto mode, and VeSync app control (219 sq ft / 141 CFM smoke CADR). Published HouseFresh 1 m SPL testing measured 38.9 dBA on Speed 1, 45.7 dBA on Speed 2, and 54.5 dBA on Speed 3 (High).',
    measured_noise_db_high: 54.5,
    test_values_origin: 'published_independent_and_manufacturer_spec',
    test_values_note: 'Noise readings (38.9 / 45.7 / 54.5 dBA at 1 m / 3 ft) sourced from published HouseFresh review; CADR, coverage, and rated noise range from Levoit Core 300S official specs.',
    measurement_source_url: 'https://housefresh.com/levoit-core-300s-review/',
    spec_source_url: 'https://levoit.com/products/core-300s-smart-true-hepa-air-purifier',
    measurements: [
      { metric: 'Noise — High / Speed 3', value: '54.5 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft (same protocol as Levoit Core 300)' },
      { metric: 'Noise — Medium / Speed 2', value: '45.7 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Sleep / Speed 1', value: '38.9 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Rated Noise Range', value: '22–48 dB', source_type: 'manufacturer_spec', source_label: 'Levoit Core 300S Official Specs', source_url: null, method: 'Manufacturer acoustic chamber rating' },
      { metric: 'CADR (Smoke)', value: '141 CFM (240 m³/h)', source_type: 'manufacturer_spec', source_label: 'Levoit / AHAM Rated Spec', source_url: null, method: 'AHAM AC-1 rated CADR' },
      { metric: 'Room Coverage & Power', value: '219 sq ft (4.8 ACH) · 26 W · 2.7 kg', source_type: 'manufacturer_spec', source_label: 'Levoit Core 300S Official Specs', source_url: null, method: 'Manufacturer datasheet' },
    ],
  },
  'purifier-winix-5500-2-ho': {
    summary: 'Medium-to-large room True HEPA purifier with washable AOC carbon pellet filter and PlasmaWave. Published HouseFresh 1 m / 3 ft SPL testing measured 38.8 dBA (Speed 1), 42.5 dBA (Speed 2), 47.5 dBA (Speed 3), and 58.9 dBA (Turbo / Speed 4), with 232 CFM smoke / 243 CFM dust / 246 CFM pollen CADR.',
    measured_noise_db_high: 58.9,
    test_values_origin: 'published_independent_and_manufacturer_spec',
    test_values_note: 'Noise readings (38.8 / 42.5 / 47.5 / 58.9 dBA at 3 ft) and AHAM CADR (232 smoke / 243 dust / 246 pollen CFM) verified from published HouseFresh review.',
    measurement_source_url: 'https://housefresh.com/winix-5500-2-review/',
    spec_source_url: 'https://housefresh.com/winix-5500-2-review/',
    measurements: [
      { metric: 'Noise — High / Turbo (Speed 4)', value: '58.9 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Speed 3', value: '47.5 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Speed 2 (Sub-45 dBA)', value: '42.5 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Sleep / Speed 1', value: '38.8 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'CADR (Smoke / Dust / Pollen)', value: '232 / 243 / 246 CFM', source_type: 'manufacturer_spec', source_label: 'Winix / AHAM Rated Spec', source_url: null, method: 'AHAM AC-1 rated CADR' },
    ],
  },
  'purifier-blueair-blue-pure-411-ho': {
    summary: 'Compact cylindrical bedroom purifier with washable fabric pre-filter and one-button 3-speed control. Published HouseFresh 1 m / 3 ft SPL testing measured 36.2 dBA (Speed 1), 42.1 dBA (Speed 2), and 53.1 dBA (Speed 3), with 105 CFM smoke / 120 CFM dust & pollen CADR.',
    measured_noise_db_high: 53.1,
    test_values_origin: 'published_independent_and_manufacturer_spec',
    test_values_note: 'Noise readings (36.2 / 42.1 / 53.1 dBA at 3 ft) and CADR (105 smoke / 120 dust CFM) verified from published HouseFresh review.',
    measurement_source_url: 'https://housefresh.com/blueair-blue-pure-411-review/',
    spec_source_url: 'https://housefresh.com/blueair-blue-pure-411-review/',
    measurements: [
      { metric: 'Noise — High / Speed 3', value: '53.1 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Medium / Speed 2', value: '42.1 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Low / Speed 1', value: '36.2 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'CADR (Smoke / Dust / Pollen)', value: '105 / 120 / 120 CFM', source_type: 'manufacturer_spec', source_label: 'Blueair / AHAM Rated Spec', source_url: null, method: 'AHAM AC-1 rated CADR' },
    ],
  },
  'purifier-levoit-core-200s-ho': {
    summary: 'Compact smart bedroom HEPA purifier with VeSync scheduling and low-noise nightstand operation. Published HouseFresh 1 m / 3 ft SPL testing measured 39.6 dBA (Speed 1), 43.7 dBA (Speed 2), and 49.1 dBA (Speed 3), with 118 CFM CADR.',
    measured_noise_db_high: 49.1,
    test_values_origin: 'published_independent_and_manufacturer_spec',
    test_values_note: 'Noise readings (39.6 / 43.7 / 49.1 dBA at 3 ft) and 118 CFM CADR verified from published HouseFresh review.',
    measurement_source_url: 'https://housefresh.com/levoit-core-200s-review/',
    spec_source_url: 'https://housefresh.com/levoit-core-200s-review/',
    measurements: [
      { metric: 'Noise — High / Speed 3', value: '49.1 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Medium / Speed 2', value: '43.7 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Low / Speed 1', value: '39.6 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'CADR', value: '118 CFM', source_type: 'manufacturer_spec', source_label: 'Levoit / AHAM Rated Spec', source_url: null, method: 'AHAM AC-1 rated CADR' },
    ],
  },
  'purifier-levoit-core-400s-rt': {
    summary: 'Large-room cylindrical smart True HEPA purifier with laser PM2.5 sensor. Published HouseFresh 1 m / 3 ft SPL testing measured 35.5 dBA (Sleep), 38.3 dBA (Speed 1), 43.2 dBA (Speed 2), 51.2 dBA (Speed 3), and 60.3 dBA (Speed 4), with 247 CFM AHAM PM2.5 CADR (249 CFM tested PM1 CADR).',
    measured_noise_db_high: 60.3,
    test_values_origin: 'published_independent_and_manufacturer_spec',
    test_values_note: 'Noise readings (35.5 to 60.3 dBA at 3 ft) and PM1/AHAM CADR (249 / 247 CFM) verified from published HouseFresh review alongside RTINGS review entry.',
    measurement_source_url: 'https://housefresh.com/levoit-core-400s-review/',
    spec_source_url: 'https://www.rtings.com/air-purifier/reviews/levoit/core-400s',
    measurements: [
      { metric: 'Noise — High / Speed 4', value: '60.3 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft (US unit)' },
      { metric: 'Noise — Speed 3', value: '51.2 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Speed 2 (Sub-45 dBA)', value: '43.2 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Sleep Mode', value: '35.5 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'CADR (Tested PM1 / AHAM PM2.5)', value: '249 / 247 CFM', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'HouseFresh chamber PM1 & AHAM rating' },
    ],
  },
  'purifier-germguardian-ac4825e-ho': {
    summary: 'Tower HEPA purifier with optional UV-C bulb for small bedrooms. Published HouseFresh 1 m / 3 ft SPL testing measured 40.0 dBA (Speed 1), 44.8 dBA (Speed 2), 51.6 dBA (Speed 3), and 55.6 dBA (Speed 4), with 99 CFM smoke / 118 CFM dust / 125 CFM pollen CADR.',
    measured_noise_db_high: 55.6,
    test_values_origin: 'published_independent_and_manufacturer_spec',
    test_values_note: 'Noise readings (40.0 / 44.8 / 51.6 / 55.6 dBA at 3 ft) and CADR (99 smoke / 118 dust / 125 pollen CFM) verified from published HouseFresh review.',
    measurement_source_url: 'https://housefresh.com/germguardian-ac4825e-review/',
    spec_source_url: 'https://housefresh.com/germguardian-ac4825e-review/',
    measurements: [
      { metric: 'Noise — High / Speed 4', value: '55.6 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Speed 3', value: '51.6 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Speed 1', value: '40.0 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'CADR (Smoke / Dust / Pollen)', value: '99 / 118 / 125 CFM', source_type: 'manufacturer_spec', source_label: 'GermGuardian / AHAM Rated Spec', source_url: null, method: 'AHAM AC-1 rated CADR' },
    ],
  },
  'purifier-smart-air-sa600-ho': {
    summary: 'Dual-filter H13 HEPA air purifier tuned for ultra-quiet sub-45 dBA airflow across 3 of its 5 fan speeds. Published HouseFresh 1 m / 3 ft SPL testing measured 35.2 dBA (Speed 1), 37.2 dBA (Speed 2), 41.5 dBA (Speed 3), 46.1 dBA (Speed 4), and 56.7 dBA (Speed 5), with 287 CFM AHAM PM2.5 CADR.',
    measured_noise_db_high: 56.7,
    test_values_origin: 'published_independent_and_manufacturer_spec',
    test_values_note: 'Noise readings (35.2 to 56.7 dBA at 3 ft) and CADR (249 tested PM1 / 287 AHAM PM2.5 CFM) verified from published HouseFresh review.',
    measurement_source_url: 'https://housefresh.com/smart-air-sa600-review/',
    spec_source_url: 'https://housefresh.com/smart-air-sa600-review/',
    measurements: [
      { metric: 'Noise — High / Speed 5', value: '56.7 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Speed 3 (Sub-45 dBA)', value: '41.5 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Speed 1', value: '35.2 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'CADR (Tested PM1 / AHAM PM2.5)', value: '249 / 287 CFM', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'HouseFresh chamber PM1 & AHAM rating' },
    ],
  },
  'purifier-blast-mini-ho': {
    summary: 'High-airflow commercial-grade H13 HEPA box purifier built for quiet large-room filtration. Published HouseFresh 1 m / 3 ft SPL testing measured 44.9 dBA (Speed 1), 51.2 dBA (Speed 2), and 56.3 dBA (Speed 3 / High), with 400 CFM tested PM1 CADR (437 CFM manufacturer rating).',
    measured_noise_db_high: 56.3,
    test_values_origin: 'published_independent_and_manufacturer_spec',
    test_values_note: 'Noise readings (44.9 / 51.2 / 56.3 dBA at 3 ft) and CADR (400 tested PM1 / 437 manufacturer CFM) verified from published HouseFresh review.',
    measurement_source_url: 'https://housefresh.com/blast-mini-review/',
    spec_source_url: 'https://housefresh.com/blast-mini-review/',
    measurements: [
      { metric: 'Noise — High / Speed 3', value: '56.3 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Medium / Speed 2', value: '51.2 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'Noise — Low / Speed 1', value: '44.9 dBA', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'SPL meter at 1 m / 3 ft' },
      { metric: 'CADR (Tested PM1 / Rated)', value: '400 / 437 CFM', source_type: 'published_measurement', source_label: 'HouseFresh Review', source_url: null, method: 'HouseFresh chamber PM1 & manufacturer rating' },
    ],
  },
};

const CATEGORY_LABEL = {
  air_purifier: 'air purifier',
  cordless_vacuum: 'vacuum',
  anc_headphones: 'headphones',
  coffee_grinder: 'coffee grinder',
};

function sourcePubName(url) {
  if (!url) return 'published hardware review';
  if (url.includes('rtings.com')) return 'RTINGS';
  if (url.includes('housefresh.com')) return 'HouseFresh';
  if (url.includes('coffeechronicler.com')) return 'The Coffee Chronicler';
  return 'published hardware review';
}

function rewriteCatalogSummary(prod, hasLocalPhoto) {
  const cat = CATEGORY_LABEL[prod.category] || 'consumer hardware product';
  const pub = sourcePubName(prod.provenance?.specs_source);
  const pubDate = String(prod.published_at || prod.updated_at || '').slice(0, 10);
  const dateClause = pubDate ? ` (${pubDate})` : '';
  const photoClause = hasLocalPhoto ? ' Includes a verified Wikimedia Commons product photograph.' : '';
  return `${prod.name} — ${cat} cataloged from the ${pub} review${dateClause}.${photoClause} Independent 1 m High-mode SPL acoustic measurement is not available in BenchGuide; see the linked source review for full lab notes.`;
}

function hoistMeasurementUrls(prod) {
  const prov = prod.provenance || (prod.provenance = {});
  const list = prod.measurements || [];
  let measUrl = prov.test_values_origin === 'manufacturer_spec_only' ? null : (prov.measurement_source_url || null);
  let specUrl = prov.spec_source_url || null;
  for (const m of list) {
    if (m.source_url) {
      if (m.source_type === 'published_measurement') {
        if (!measUrl) measUrl = m.source_url;
      } else if (m.source_type === 'manufacturer_spec') {
        if (!specUrl) specUrl = m.source_url;
      }
      m.source_url = null;
    }
  }
  if (measUrl) prov.measurement_source_url = measUrl;
  else delete prov.measurement_source_url;
  if (specUrl) prov.spec_source_url = specUrl;
  else delete prov.spec_source_url;
  return prod;
}

const CORE_REAL_IDS = new Set([
  'purifier-levoit-core-300',
  'purifier-xiaomi-2s',
  'purifier-rowenta-intense',
  'vac-dyson-v8',
  'vac-dyson-v10-absolute',
  'hp-apple-airpods-max',
  'hp-bose-qc35-ii',
  'grinder-baratza-encore',
]);

// Keep the 30 baseline products (8 core real + 22 synthetic evaluation fixtures) idempotently
const collectedIds = new Set((collected.products || []).map(p => p.id));
const coreProducts = existing.products
  .filter(p => !collectedIds.has(p.id) && !/-(rt|ho|co)(-\d+)?$/.test(p.id))
  .map(p => {
    const clone = hoistMeasurementUrls(structuredClone(p));
    if (clone.provenance?.product_origin === 'real_sourced' && !CORE_REAL_IDS.has(clone.id) && !VERIFIED_ENRICHMENT[clone.id]) {
      clone.summary = rewriteCatalogSummary(clone, Boolean(clone.provenance?.local_photo));
    }
    return clone;
  });
const existingIds = new Set(coreProducts.map(p => p.id));
const existingNames = new Set(coreProducts.map(p => p.name.toLowerCase()));

const addedReal = [];
for (const p of collected.products || []) {
  if (existingIds.has(p.id)) continue;
  const clone = structuredClone(p);
  if (CLEAN_MODEL_NAMES[clone.id]) clone.name = CLEAN_MODEL_NAMES[clone.id];
  if (existingNames.has(clone.name.toLowerCase())) continue;
  existingIds.add(clone.id);
  existingNames.add(clone.name.toLowerCase());
  const enr = VERIFIED_ENRICHMENT[clone.id];
  if (enr) {
    if (enr.price_usd !== undefined) clone.price_usd = enr.price_usd;
    clone.summary = enr.summary;
    clone.metrics.measured_noise_db_high = enr.measured_noise_db_high;
    clone.provenance.test_values_origin = enr.test_values_origin;
    clone.provenance.test_values_note = enr.test_values_note;
    if (enr.measurement_source_url) clone.provenance.measurement_source_url = enr.measurement_source_url;
    if (enr.spec_source_url) clone.provenance.spec_source_url = enr.spec_source_url;
    clone.measurements = structuredClone(enr.measurements);
  }
  hoistMeasurementUrls(clone);
  const photo = photoByProductId.get(clone.id);
  if (photo) {
    clone.provenance.photo_credit = photo.photo_credit;
    clone.provenance.photo_license = photo.photo_license;
    clone.provenance.photo_source_url = photo.photo_source_url;
    clone.provenance.local_photo = photo.web_path;
    clone.provenance.local_photo_sha256 = photo.sha256;
  }
  if (!enr) {
    clone.summary = rewriteCatalogSummary(clone, Boolean(photo));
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
