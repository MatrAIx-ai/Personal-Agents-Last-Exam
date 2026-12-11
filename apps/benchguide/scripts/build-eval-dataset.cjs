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
const BINDING_PATH = path.join(ROOT, 'fixtures', 'binding.json');
const plugin = require(path.join(ROOT, 'plugin.cjs'));
const { compile } = require(path.join(ROOT, 'tests', 'schema-validator.cjs'));

const existing = JSON.parse(fs.readFileSync(EVAL_PATH, 'utf8'));
const collected = JSON.parse(fs.readFileSync(REAL_PATH, 'utf8'));
const binding = JSON.parse(fs.readFileSync(BINDING_PATH, 'utf8'));

// Keep the 30 baseline products (8 core real + 22 synthetic evaluation fixtures) idempotently
const coreProducts = existing.products.filter(p => !/-(rt|ho|co)(-\d+)?$/.test(p.id));
const existingIds = new Set(coreProducts.map(p => p.id));
const existingNames = new Set(coreProducts.map(p => p.name.toLowerCase()));

const addedReal = [];
for (const p of collected.products || []) {
  if (existingIds.has(p.id) || existingNames.has(p.name.toLowerCase())) continue;
  existingIds.add(p.id);
  existingNames.add(p.name.toLowerCase());
  addedReal.push(structuredClone(p));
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
