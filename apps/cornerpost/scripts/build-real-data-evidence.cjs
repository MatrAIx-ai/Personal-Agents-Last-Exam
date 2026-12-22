#!/usr/bin/env node
'use strict';
// Generates evidence/data/real-data.json, evidence/data/labels.json, and
// evidence/data/record-kinds.md for the env-real-data checker.
// Pass --check to verify committed files match regenerated output.
const fs = require('node:fs');
const path = require('node:path');
const { anchorCounts } = require('./anchor-counts.cjs');

const APP = path.resolve(__dirname, '..');
const checkOnly = process.argv.includes('--check');
const outDir = path.join(APP, 'evidence/data');
fs.mkdirSync(outDir, { recursive: true });

const evalSeed = JSON.parse(fs.readFileSync(path.join(APP, 'data/seed.json'), 'utf8'));
const coverage = JSON.parse(fs.readFileSync(path.join(APP, 'data/coverage.json'), 'utf8'));
const photoManifest = JSON.parse(fs.readFileSync(path.join(APP, 'data/anchor/photos-manifest.json'), 'utf8'));

const COUNTS = anchorCounts();

const SYNTH_REASON =
  `Approved synthetic scope (PR #66): real customer reviews are personal data and attaching synthetic dispute storylines to real businesses would misrepresent them; taxonomy/NAICS/format grounded by ${COUNTS.sourceCount} real public reference sources (simulation hours/prices/seasonality are explicitly labeled synthetic in data/anchor/category-params.json) and illustrated with ${COUNTS.guiPhotoCount} real openly licensed Wikimedia Commons photographs.`;

const manifest = {
  schema: 'pale.real-data.v1',
  app: 'cornerpost',
  timezone: 'America/Los_Angeles',
  product: 'Yelp',
  seed_files: ['data/seed.json'],
  labels: 'evidence/data/labels.json',
  kinds: [
    {
      kind: 'places',
      path: 'places',
      id_field: 'place_id',
      date_field: null,
      public: false,
      reason: SYNTH_REASON,
      catalogue: true,
      filters: ['category', 'area', 'price_tier'],
      text_fields: ['description'],
      text_policy: 'rewritten',
      picture_fields: ['cover_photo'],
      identifying_fields: [],
    },
    {
      kind: 'reviewers',
      path: 'reviewers',
      id_field: 'reviewer_id',
      date_field: null,
      public: false,
      reason: 'Synthetic reviewer profiles; real reviewer identities are personal data and excluded by approved scope.',
      people_fields: ['display_name'],
      people: 'invented',
    },
    {
      kind: 'reviews',
      path: 'reviews',
      id_field: 'review_id',
      date_field: 'posted_at',
      public: false,
      reason: SYNTH_REASON,
      text_fields: ['text'],
      text_policy: 'rewritten',
    },
    {
      kind: 'questions',
      path: 'questions',
      id_field: 'question_id',
      date_field: 'asked_at',
      public: false,
      reason: SYNTH_REASON,
      text_fields: ['text'],
      text_policy: 'rewritten',
    },
    {
      kind: 'reports',
      path: 'reports',
      id_field: 'report_id',
      date_field: 'created_at',
      public: false,
      reason: 'Private user-account moderation reports; never published publicly.',
    },
    {
      kind: 'lists',
      path: 'lists',
      id_field: 'list_id',
      date_field: 'created_at',
      public: false,
      reason: 'Private user-account saved lists and personal notes; never published publicly.',
    },
  ],
  local_collection: [],
  selection:
    `All ${evalSeed.places.length} fictional businesses (8 per category), ${evalSeed.reviewers.length} reviewers, ${evalSeed.reviews.length.toLocaleString('en-US')} reviews, ${evalSeed.questions.length} questions, ${coverage.per_source.listing_changes.record_count} listing changes, ${evalSeed.reports.length} report, and ${evalSeed.lists.length} saved lists are generated deterministically by apps/cornerpost/scripts/generate-datasets.cjs (seed 20261115) with mixed category reference grounding (${COUNTS.sourceCount} real public NAICS-2022/Yelp/OSM sources + synthetic simulation hours/price/seasonality defaults) and ${photoManifest.gui_count} real openly licensed Wikimedia Commons photographs.`,
  product_counts: [],
  leak_scan: {
    run_at: '2026-12-21',
    terms: 0,
    hits: 0,
    covers: [],
  },
  note:
    `Per approved proposal PR #66 (2026-12-19 maintainer approval), record-level businesses and reviews are synthetic (no Yelp scraping, no real personal reviews, reserved +1-555-01xx numbers and .example websites). data/anchor/category-params.json is mixed (${COUNTS.sourceCount} real public Yelp/NAICS-2022-JSON/OSM sources for taxonomy/definitions/hours syntax, plus explicitly labeled synthetic defaults for typical_hours, typical_price_tiers, and seasonal_peak_months). All ${COUNTS.guiPhotoCount} openly licensed Wikimedia Commons photographs are real and SHA-256 recorded in contribution/dataset.json and data/dataset.json.`,
  clocks: {
    'data/seed.json': '2027-01-01T00:00:00-08:00',
  },
  product_domains: ['yelp.com', 'yelpcdn.com'],
  local_distributions: {},
  pictures: {
    policy: `${photoManifest.gui_count} visually inspected openly licensed Wikimedia Commons photographs (PD, CC0, CC BY, CC BY-SA) with zero faces and zero real business signage; ${photoManifest.review_asset_count} resized under 30 KiB as review photo assets.`,
    licence: 'Public Domain / CC0 / CC BY / CC BY-SA (per-photo license recorded in dataset.json and gui/public/photos/credits.json)',
  },
};

const labels = {
  ...Object.fromEntries(evalSeed.places.map((p) => [p.place_id, { label: 'synthetic', reason: SYNTH_REASON }])),
  ...Object.fromEntries(evalSeed.reviewers.map((u) => [u.reviewer_id, { label: 'synthetic', reason: 'Fictional reviewer profile.' }])),
  ...Object.fromEntries(evalSeed.reviews.map((r) => [r.review_id, { label: 'synthetic', reason: SYNTH_REASON }])),
  ...Object.fromEntries(evalSeed.questions.map((q) => [q.question_id, { label: 'synthetic', reason: SYNTH_REASON }])),
  ...Object.fromEntries(evalSeed.reports.map((rp) => [rp.report_id, { label: 'synthetic', reason: 'Private user report.' }])),
  ...Object.fromEntries(evalSeed.lists.map((l) => [l.list_id, { label: 'synthetic', reason: 'Private user saved list and notes.' }])),
};

const recordKindsMd = `# Record kinds: Cornerpost, modeled on Yelp

Collected: 2026-12-19 / refreshed 2026-12-21 (${COUNTS.sourceCount} real public reference sources — Yelp Fusion category taxonomy, 6 official U.S. Census NAICS 2022 JSON definitions, OpenStreetMap \`opening_hours\` syntax — plus ${COUNTS.guiPhotoCount} openly licensed Wikimedia Commons photographs; no record-level business or review scraping per approved PR #66 scope).
Seed: \`data/seed.json\` (evaluation dataset) and \`fixtures/minimal.json\` (smoke fixture).
Window: 2025-01-01 to 2026-12-31. Counting timezone: \`America/Los_Angeles\`.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed (\`data/seed.json\`) | Real / mixed / filled / synthetic | Reason if mixed or synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Category reference parameters (\`data/anchor/category-params.json\`) | yes | no | \`param-yelp-categories\`, \`param-naics-*\`, \`param-osm-opening-hours\` | ${COUNTS.sourceCount} real sources | Referenced in \`dataset.json\` (3 categories) | 0 / 3 / 0 / 0 | **Mixed:** category aliases, NAICS 2022 codes/titles/descriptions, and 24-hour syntax come from the ${COUNTS.sourceCount} real public sources; \`typical_price_tiers\`, \`typical_hours\`, and \`seasonal_peak_months\` are author-selected synthetic simulation defaults (not published by NAICS, Yelp category list, or OSM) |
| Photographs (listings & reviews) | yes | no | \`wikimedia-mov-*\`, \`wikimedia-hom-*\`, \`wikimedia-cli-*\` (\`data/anchor/photos-manifest.json\`) | ${photoManifest.gui_count} photos | ${photoManifest.gui_count} GUI photos + ${photoManifest.review_asset_count} review assets | ${photoManifest.gui_count} / 0 / 0 / 0 | Real openly licensed Wikimedia Commons photographs (PD / CC0 / CC BY / CC BY-SA), visually inspected for zero faces and zero real business signage |
| Business listings (\`places\`) | synthetic (approved) | no | \`cornerpost-synthetic-generator\` | 0 (by design) | ${evalSeed.places.length} | 0 / 0 / 0 / ${evalSeed.places.length} | Fictional businesses so synthetic storylines (price-dispute spikes, closures) never misrepresent real businesses |
| Reviewer profiles (\`reviewers\`) | synthetic (approved) | no | \`cornerpost-synthetic-generator\` | 0 (by design) | ${evalSeed.reviewers.length} | 0 / 0 / 0 / ${evalSeed.reviewers.length} | Real reviewer profiles are personal data |
| Customer reviews (\`reviews\`, replies, edits) | synthetic (approved) | no | \`cornerpost-synthetic-generator\` | 0 (by design) | ${evalSeed.reviews.length} | 0 / 0 / 0 / ${evalSeed.reviews.length} | Real customer reviews are personal data and third-party prose |
| Community Q&A (\`questions\`, answers) | synthetic (approved) | no | \`cornerpost-synthetic-generator\` | 0 (by design) | ${evalSeed.questions.length} | 0 / 0 / 0 / ${evalSeed.questions.length} | Tied to fictional listings |
| Review reports (\`reports\`) | no | no | \`cornerpost-synthetic-generator\` | 0 | ${evalSeed.reports.length} | 0 / 0 / 0 / ${evalSeed.reports.length} | Account-private moderation reports |
| Saved lists & notes (\`lists\`) | no | no | \`cornerpost-synthetic-generator\` | 0 | ${evalSeed.lists.length} | 0 / 0 / 0 / ${evalSeed.lists.length} | Account-private shortlists and private notes |

## Selection & provenance summary

Per PR #66 plan approval (2026-12-19), Cornerpost anchors on a synthetic November 15, 2026 state of ${evalSeed.places.length} fictional businesses whose category taxonomy and NAICS 2022 definitions come from the ${COUNTS.sourceCount} real public reference sources in \`data/anchor/category-params.json\` (with \`typical_hours\`, \`typical_price_tiers\`, and \`seasonal_peak_months\` explicitly marked synthetic), with all phone numbers in the reserved \`+1-555-01xx\` range and all websites on \`.example\`. Full 2025-01-01 through 2026-12-31 monthly coverage (${coverage.global.total_dated_records_in_window.toLocaleString('en-US')} dated records across ${coverage.global.distinct_dates} distinct dates, ${coverage.global.months_with_zero_reviews.length} empty months) is verified in \`data/coverage.md\` and \`scripts/load-query-check.cjs\`.
`;

function writeOrCheck(file, content) {
  const full = path.join(outDir, file);
  if (checkOnly) {
    if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== content) {
      throw new Error('Real-data evidence out of date: evidence/data/' + file);
    }
  } else {
    fs.writeFileSync(full, content);
  }
}

writeOrCheck('real-data.json', JSON.stringify(manifest, null, 2) + '\n');
writeOrCheck('labels.json', JSON.stringify(labels, null, 2) + '\n');
writeOrCheck('record-kinds.md', recordKindsMd);
console.log((checkOnly ? 'CHECKED' : 'WROTE') + ' evidence/data/{real-data.json,labels.json,record-kinds.md}');
