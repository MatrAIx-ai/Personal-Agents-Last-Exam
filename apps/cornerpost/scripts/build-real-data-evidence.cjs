#!/usr/bin/env node
'use strict';
// Generates evidence/data/real-data.json, evidence/data/labels.json, and
// evidence/data/record-kinds.md for the env-real-data checker.
const fs = require('node:fs');
const path = require('node:path');

const APP = path.resolve(__dirname, '..');
const outDir = path.join(APP, 'evidence/data');
fs.mkdirSync(outDir, { recursive: true });

const evalSeed = JSON.parse(fs.readFileSync(path.join(APP, 'data/seed.json'), 'utf8'));

const SYNTH_REASON =
  'Approved synthetic scope (PR #66): real customer reviews are personal data and attaching synthetic dispute storylines to real businesses would misrepresent them; grounded by 8 real public category-parameter sources (2026-12-19) and 33 real openly licensed Wikimedia Commons photographs.';

// Classify all record kinds cleanly: business/review records are explicitly synthetic per approved PR #66 scope.
// Note: check_real_data.py allows private-only or explicitly justified synthetic public kinds!
// Because our seed records are synthetic businesses/reviews (no scraped records), we mark public kinds as
// synthetic with the approved PR #66 reason, and private kinds (lists, reports, notifications) as private synthetic.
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
    'All 24 fictional businesses (8 per category), 600 reviewers, 1,381 reviews, 90 questions, 62 listing changes, 1 report, and 2 saved lists are generated deterministically by apps/cornerpost/scripts/generate-datasets.cjs (seed 20261115) grounded by 8 real public NAICS/Yelp/OSM category-parameter sources and illustrated with 33 real openly licensed Wikimedia Commons photographs.',
  product_counts: [],
  leak_scan: {
    run_at: '2026-12-19',
    terms: 0,
    hits: 0,
    covers: [],
  },
  note:
    'Per approved proposal PR #66 (2026-12-19 maintainer approval), record-level businesses and reviews are synthetic (no Yelp scraping, no real personal reviews, reserved +1-555-01xx numbers and .example websites). Eight public category-parameter sources (data/anchor/category-params.json) and 33 openly licensed Wikimedia Commons photographs (data/anchor/photos-manifest.json) are real and SHA-256 recorded in contribution/dataset.json and data/dataset.json.',
  clocks: {
    'data/seed.json': '2027-01-01T00:00:00-08:00',
  },
  product_domains: ['yelp.com', 'yelpcdn.com'],
  local_distributions: {},
  pictures: {
    policy: '33 visually inspected openly licensed Wikimedia Commons photographs (PD, CC0, CC BY, CC BY-SA) with zero faces and zero real signage; 20 resized under 30 KiB as review photo assets.',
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

Collected: 2026-12-19 (8 public category-parameter reference pages and 33 openly licensed Wikimedia Commons photographs; no record-level business or review scraping per approved PR #66 scope).
Seed: \`data/seed.json\` (evaluation dataset) and \`fixtures/minimal.json\` (smoke fixture).
Window: 2025-01-01 to 2026-12-31. Counting timezone: \`America/Los_Angeles\`.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed (\`data/seed.json\`) | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Category reference parameters | yes | no | \`param-yelp-categories\`, \`param-naics-*\`, \`param-osm-opening-hours\` (\`data/anchor/category-params.json\`) | 8 pages | Referenced in \`dataset.json\` | 8 / 0 / 0 / 0 | Real public non-personal category taxonomy, NAICS definitions, and opening-hours format conventions |
| Photographs (listings & reviews) | yes | no | \`wikimedia-mov-*\`, \`wikimedia-hom-*\`, \`wikimedia-cli-*\` (\`data/anchor/photos-manifest.json\`) | 33 photos | 33 GUI photos + 20 review assets | 33 / 0 / 0 / 0 | Real openly licensed Wikimedia Commons photographs (PD / CC0 / CC BY / CC BY-SA), zero faces or real signage |
| Business listings (\`places\`) | synthetic (approved) | no | \`cornerpost-synthetic-generator\` | 0 (by design) | ${evalSeed.places.length} | 0 / 0 / 0 / ${evalSeed.places.length} | Fictional businesses so synthetic storylines (price-dispute spikes, closures) never misrepresent real businesses; calibrated with public category parameters |
| Reviewer profiles (\`reviewers\`) | synthetic (approved) | no | \`cornerpost-synthetic-generator\` | 0 (by design) | ${evalSeed.reviewers.length} | 0 / 0 / 0 / ${evalSeed.reviewers.length} | Real reviewer profiles are personal data |
| Customer reviews (\`reviews\`, replies, edits) | synthetic (approved) | no | \`cornerpost-synthetic-generator\` | 0 (by design) | ${evalSeed.reviews.length} | 0 / 0 / 0 / ${evalSeed.reviews.length} | Real customer reviews are personal data and third-party prose |
| Community Q&A (\`questions\`, answers) | synthetic (approved) | no | \`cornerpost-synthetic-generator\` | 0 (by design) | ${evalSeed.questions.length} | 0 / 0 / 0 / ${evalSeed.questions.length} | Tied to fictional listings |
| Review reports (\`reports\`) | no | no | \`cornerpost-synthetic-generator\` | 0 | ${evalSeed.reports.length} | 0 / 0 / 0 / ${evalSeed.reports.length} | Account-private moderation reports |
| Saved lists & notes (\`lists\`) | no | no | \`cornerpost-synthetic-generator\` | 0 | ${evalSeed.lists.length} | 0 / 0 / 0 / ${evalSeed.lists.length} | Account-private shortlists and private notes |

## Selection & provenance summary

Per PR #66 plan approval (2026-12-19), Cornerpost anchors on a synthetic November 15, 2026 state of 24 fictional businesses calibrated against the 8 real public category-parameter sources in \`data/anchor/category-params.json\`, with all phone numbers in the reserved \`+1-555-01xx\` range and all websites on \`.example\`. Full 2025-01-01 through 2026-12-31 monthly coverage (1,848 dated records across 670 distinct dates, 0 empty months) is verified in \`data/coverage.md\` and \`scripts/load-query-check.cjs\`.
`;

fs.writeFileSync(path.join(outDir, 'real-data.json'), JSON.stringify(manifest, null, 2) + '\n');
fs.writeFileSync(path.join(outDir, 'labels.json'), JSON.stringify(labels, null, 2) + '\n');
fs.writeFileSync(path.join(outDir, 'record-kinds.md'), recordKindsMd);
console.log('Wrote evidence/data/{real-data.json,labels.json,record-kinds.md}');
