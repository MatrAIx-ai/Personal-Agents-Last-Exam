#!/usr/bin/env node
'use strict';
// Automated Data Quality Rubric & No-Generator-Pattern Checker for Cornerpost.
// Runs against both fixtures/minimal.json and data/seed.json.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const model = require('../src/model.cjs');
const derive = require('../src/derive.cjs');

const APP = path.resolve(__dirname, '..');
const binding = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/binding.json'), 'utf8'));

function wordTrigrams(text) {
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const s = new Set();
  for (let i = 0; i + 2 < words.length; i++) s.add(words[i] + ' ' + words[i + 1] + ' ' + words[i + 2]);
  return s;
}

function checkDataset(label, seedPath, catalogPath) {
  const data = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

  // 1. Model validateSeed (chronology, uniqueness, binding, no dangling refs, UTC offsets)
  model.validateSeed({ binding }, data);

  // 2. Variation: trigram overlap <= 0.50 across all pairs of reviews + zero exact duplicate texts
  const exactTexts = new Set();
  const triSets = data.reviews.map((r) => wordTrigrams(r.text));
  const inverted = new Map();
  let maxOverlap = 0;
  let worstPair = null;
  for (let i = 0; i < data.reviews.length; i++) {
    const norm = data.reviews[i].text.trim().toLowerCase();
    assert.ok(!exactTexts.has(norm), `${label}: duplicate review text at ${data.reviews[i].review_id}`);
    exactTexts.add(norm);
    const tris = triSets[i];
    const counts = new Map();
    for (const tri of tris) {
      const prev = inverted.get(tri);
      if (prev) {
        for (const j of prev) counts.set(j, (counts.get(j) || 0) + 1);
        prev.push(i);
      } else {
        inverted.set(tri, [i]);
      }
    }
    for (const [j, shared] of counts.entries()) {
      const denom = Math.min(tris.size, triSets[j].size);
      if (denom >= 3) {
        const ratio = shared / denom;
        if (ratio > maxOverlap) {
          maxOverlap = ratio;
          worstPair = [data.reviews[j].review_id, data.reviews[i].review_id];
        }
      }
    }
  }
  assert.ok(maxOverlap <= 0.5, `${label}: trigram overlap ${maxOverlap.toFixed(3)} exceeds 0.50 on ${worstPair}`);

  // 3. Length buckets: short (<200), medium (200-399), long (>=400) each >= 20%
  let shortN = 0, medN = 0, longN = 0;
  for (const r of data.reviews) {
    if (r.text.length < 200) shortN++;
    else if (r.text.length < 400) medN++;
    else longN++;
  }
  const total = data.reviews.length;
  const pct = (n) => Number(((n / total) * 100).toFixed(1));
  assert.ok(shortN / total >= 0.2, `${label}: short reviews ${pct(shortN)}% < 20%`);
  assert.ok(medN / total >= 0.2, `${label}: medium reviews ${pct(medN)}% < 20%`);
  assert.ok(longN / total >= 0.2, `${label}: long reviews ${pct(longN)}% < 20%`);

  // 4. Category diversity: each category has >=1 listing with high avg + recent run of 1-2★ AND >=1 listing with many (>=10) not-recommended reviews
  const cats = ['auto_transport_moving', 'home_repair', 'clinics'];
  for (const cat of cats) {
    const catPlaces = data.places.filter((p) => p.category === cat);
    const hasHighWithRecentLow = catPlaces.some((p) => {
      const agg = derive.placeAggregates(data, p.place_id);
      const newest6 = derive.sortReviews(derive.visibleReviewsForPlace(data, p.place_id, 'recommended'), 'newest', '2027-01-01T00:00:00-08:00').slice(0, 6);
      return agg.rating_average >= 3.8 && newest6.length === 6 && newest6.every((x) => x.review.rating <= 2);
    });
    const hasManyNotRec = catPlaces.some((p) => derive.placeAggregates(data, p.place_id).not_recommended_count >= 10);
    assert.ok(hasHighWithRecentLow, `${label}: category ${cat} missing high-avg + recent low-rating run listing`);
    assert.ok(hasManyNotRec, `${label}: category ${cat} missing listing with >=10 not-recommended reviews`);
  }

  // 5. Photo checks: every photo belongs to 1 review, has a non-empty caption, resolves in catalog
  const catalogIds = new Set(catalog.assets.map((a) => a.asset_id));
  const seenAssets = new Set();
  let photoCount = 0;
  for (const r of data.reviews) {
    for (const ph of r.photos) {
      photoCount++;
      assert.ok(catalogIds.has(ph.asset_id), `${label}: dangling photo asset ${ph.asset_id}`);
      assert.ok(!seenAssets.has(ph.asset_id), `${label}: asset ${ph.asset_id} reused across reviews`);
      seenAssets.add(ph.asset_id);
      assert.ok(ph.caption.trim().length > 10, `${label}: photo ${ph.photo_id} missing descriptive caption`);
    }
  }
  assert.equal(photoCount, 20, `${label}: expected 20 review photos`);

  // 6. No-generator-pattern check: no fixed intervals between consecutive dated reviews per listing
  let fixedIntervalFlags = 0;
  for (const p of data.places) {
    const times = data.reviews
      .filter((r) => r.place_id === p.place_id)
      .map((r) => Date.parse(r.posted_at))
      .sort((a, b) => a - b);
    if (times.length < 6) continue;
    const diffs = [];
    for (let i = 1; i < times.length; i++) diffs.push(times[i] - times[i - 1]);
    // Flag if >= 5 consecutive identical positive intervals occur
    let run = 1;
    for (let i = 1; i < diffs.length; i++) {
      if (diffs[i] > 0 && diffs[i] === diffs[i - 1]) {
        run++;
        if (run >= 5) fixedIntervalFlags++;
      } else {
        run = 1;
      }
    }
  }
  assert.equal(fixedIntervalFlags, 0, `${label}: detected fixed-interval review timestamps`);

  // 7. Neutrality check: no review/place field labels a business as "scam_flag" or "trustworthy_score"
  const rawJson = JSON.stringify(data);
  assert.ok(!/"(risk_label|trust_score|is_scam|recommended_choice)"/.test(rawJson), `${label}: forbidden risk/trust label field`);

  return {
    label,
    places: data.places.length,
    reviewers: data.reviewers.length,
    reviews: total,
    not_recommended: data.reviews.filter((r) => !r.recommended).length,
    length_pct: { short: pct(shortN), medium: pct(medN), long: pct(longN) },
    max_trigram_overlap: Number(maxOverlap.toFixed(3)),
    photos: photoCount,
    fixed_interval_flags: fixedIntervalFlags,
    passed: true,
  };
}

const results = [
  checkDataset('fixture', path.join(APP, 'fixtures/minimal.json'), path.join(APP, 'contribution/assets.catalog.json')),
  checkDataset('evaluation', path.join(APP, 'data/seed.json'), path.join(APP, 'data/catalog.json')),
];
console.log(JSON.stringify({ passed: true, results }, null, 2));
