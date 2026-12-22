#!/usr/bin/env node
'use strict';
// Generates reproducible coverage report (data/coverage.json and data/coverage.md)
// over apps/cornerpost/data/seed.json in America/Los_Angeles for 2025-01-01..2026-12-31.
// Pass --check to verify committed reports match.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { anchorCounts } = require('./anchor-counts.cjs');

const APP = path.resolve(__dirname, '..');
const checkOnly = process.argv.includes('--check');

const TZ = 'America/Los_Angeles';
const WINDOW_START = '2025-01-01';
const WINDOW_END = '2026-12-31';

const COUNTS = anchorCounts();
const seedPath = path.join(APP, 'data/seed.json');
const datasetPath = path.join(APP, 'data/dataset.json');
const catalogPath = path.join(APP, 'data/catalog.json');

const seedRaw = fs.readFileSync(seedPath);
const data = JSON.parse(seedRaw.toString('utf8'));
const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));

function shaFile(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function toLaDate(iso) {
  const d = new Date(Date.parse(iso));
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const g = (t) => parts.find((x) => x.type === t).value;
  return `${g('year')}-${g('month')}-${g('day')}`;
}

const months = [];
for (const y of [2025, 2026]) {
  for (let m = 1; m <= 12; m++) {
    months.push(`${y}-${String(m).padStart(2, '0')}`);
  }
}

const sources = {
  reviews: [],
  review_edits: [],
  owner_replies: [],
  questions: [],
  answers: [],
  listing_changes: [],
};
const preWindow = {
  place_creations: [],
  reviewer_joins: [],
};

for (const p of data.places) {
  preWindow.place_creations.push(toLaDate(p.created_at));
  for (const h of p.history) sources.listing_changes.push(toLaDate(h.changed_at));
}
for (const u of data.reviewers) {
  preWindow.reviewer_joins.push(toLaDate(u.joined_at));
}
for (const r of data.reviews) {
  sources.reviews.push(toLaDate(r.posted_at));
  if (r.edited_at) sources.review_edits.push(toLaDate(r.edited_at));
  if (r.owner_reply) sources.owner_replies.push(toLaDate(r.owner_reply.replied_at));
}
for (const q of data.questions) {
  sources.questions.push(toLaDate(q.asked_at));
  for (const a of q.answers) sources.answers.push(toLaDate(a.answered_at));
}

const inWindow = (d) => d >= WINDOW_START && d <= WINDOW_END;

const perSource = {};
const globalDates = new Set();
const monthly = Object.fromEntries(
  months.map((m) => [m, { reviews: 0, review_edits: 0, owner_replies: 0, questions: 0, answers: 0, listing_changes: 0, total: 0 }])
);

for (const [name, dates] of Object.entries(sources)) {
  const valid = dates.filter(inWindow);
  const distinct = new Set(valid);
  for (const d of distinct) globalDates.add(d);
  for (const d of valid) {
    const ym = d.slice(0, 7);
    if (monthly[ym]) {
      monthly[ym][name]++;
      monthly[ym].total++;
    }
  }
  const sorted = [...distinct].sort();
  perSource[name] = {
    record_count: valid.length,
    out_of_window: dates.length - valid.length,
    distinct_dates: distinct.size,
    earliest: sorted[0] || null,
    latest: sorted[sorted.length - 1] || null,
  };
}

const sortedGlobal = [...globalDates].sort();
const emptyMonths = months.filter((m) => monthly[m].reviews === 0);

const report = {
  schema_version: 'cornerpost.coverage.v1',
  dataset_id: dataset.dataset_id,
  timezone: TZ,
  window: { start: WINDOW_START, end: WINDOW_END },
  files: {
    'data/seed.json': { bytes: seedRaw.length, sha256: shaFile(seedPath) },
    'data/dataset.json': { bytes: fs.statSync(datasetPath).size, sha256: shaFile(datasetPath) },
    'data/catalog.json': { bytes: fs.statSync(catalogPath).size, sha256: shaFile(catalogPath) },
  },
  provenance_split: {
    business_and_review_records: '100% synthetic (24 fictional businesses anchored to a synthetic 2026-11-15 baseline)',
    category_parameter_sources: `mixed (${COUNTS.sourceCount} real public Yelp/NAICS-2022-JSON/OSM reference pages with SHA-256 hashes for taxonomy, NAICS definitions, and hours syntax; author-selected synthetic defaults for typical_hours, typical_price_tiers, and seasonal_peak_months)`,
    photographs: `real (${COUNTS.guiPhotoCount} openly licensed Wikimedia Commons photographs, ${COUNTS.reviewAssetCount} attached as review photo assets)`,
  },
  global: {
    total_dated_records_in_window: Object.values(perSource).reduce((s, x) => s + x.record_count, 0),
    distinct_dates: globalDates.size,
    earliest: sortedGlobal[0] || null,
    latest: sortedGlobal[sortedGlobal.length - 1] || null,
    months_with_zero_reviews: emptyMonths,
  },
  per_source: perSource,
  pre_window_metadata_excluded_from_coverage: {
    place_creations: { count: preWindow.place_creations.length, earliest: [...preWindow.place_creations].sort()[0], latest: [...preWindow.place_creations].sort().slice(-1)[0] },
    reviewer_joins: { count: preWindow.reviewer_joins.length, earliest: [...preWindow.reviewer_joins].sort()[0], latest: [...preWindow.reviewer_joins].sort().slice(-1)[0] },
  },
  monthly,
  samples: {
    recent_dispute_review: data.reviews.find((r) => r.place_id === 'pl-01' && r.rating <= 2 && r.recommended && r.posted_at >= '2026-11-20'),
    photo_review: data.reviews.find((r) => r.photos.length > 0),
    not_recommended_review: data.reviews.find((r) => !r.recommended),
    answered_question: data.questions.find((q) => q.answers.length > 0),
    listing_change: data.places.find((p) => p.place_id === 'pl-13').history[0],
  },
};

const mdLines = [
  '# Cornerpost Evaluation Dataset Coverage (2025-01-01 to 2026-12-31)',
  '',
  `- **Dataset ID:** \`${report.dataset_id}\``,
  `- **Counting time zone:** \`${TZ}\``,
  `- **Window:** \`${WINDOW_START}\` through \`${WINDOW_END}\` (inclusive)`,
  `- **Seed file:** \`data/seed.json\` (${report.files['data/seed.json'].bytes.toLocaleString('en-US')} bytes, SHA-256 \`${report.files['data/seed.json'].sha256}\`)`,
  `- **Global deduplicated distinct dates in window:** **${report.global.distinct_dates}** (${report.global.earliest} to ${report.global.latest})`,
  `- **Months with zero reviews:** ${emptyMonths.length === 0 ? 'None (24/24 months covered)' : emptyMonths.join(', ')}`,
  `- **Provenance split:** All business, reviewer, review, reply, question, answer, and listing-change records are **synthetic** (anchored to a synthetic 2026-11-15 baseline). Category reference parameters in \`data/anchor/category-params.json\` are **mixed**: ${COUNTS.sourceCount} real public reference sources (Yelp Fusion category taxonomy, official U.S. Census NAICS 2022 JSON definitions, OpenStreetMap \`opening_hours\` syntax) plus author-selected synthetic defaults for \`typical_hours\`, \`typical_price_tiers\`, and \`seasonal_peak_months\`. All ${COUNTS.guiPhotoCount} GUI photographs and ${COUNTS.reviewAssetCount} review photo assets are **real** openly licensed Wikimedia Commons photographs.`,
  '',
  '## Per-source coverage (in window)',
  '',
  '| Source | Date field | Records in window | Distinct dates | Earliest | Latest |',
  '| --- | --- | ---: | ---: | --- | --- |',
  `| Reviews | \`posted_at\` | ${perSource.reviews.record_count} | ${perSource.reviews.distinct_dates} | ${perSource.reviews.earliest} | ${perSource.reviews.latest} |`,
  `| Review edits | \`edited_at\` | ${perSource.review_edits.record_count} | ${perSource.review_edits.distinct_dates} | ${perSource.review_edits.earliest} | ${perSource.review_edits.latest} |`,
  `| Owner replies | \`replied_at\` | ${perSource.owner_replies.record_count} | ${perSource.owner_replies.distinct_dates} | ${perSource.owner_replies.earliest} | ${perSource.owner_replies.latest} |`,
  `| Questions | \`asked_at\` | ${perSource.questions.record_count} | ${perSource.questions.distinct_dates} | ${perSource.questions.earliest} | ${perSource.questions.latest} |`,
  `| Answers | \`answered_at\` | ${perSource.answers.record_count} | ${perSource.answers.distinct_dates} | ${perSource.answers.earliest} | ${perSource.answers.latest} |`,
  `| Listing changes | \`changed_at\` | ${perSource.listing_changes.record_count} | ${perSource.listing_changes.distinct_dates} | ${perSource.listing_changes.earliest} | ${perSource.listing_changes.latest} |`,
  '',
  'Pre-window / account-setup metadata (reported separately, excluded from coverage counts):',
  `- Listing \`created_at\`: ${report.pre_window_metadata_excluded_from_coverage.place_creations.count} listings (${report.pre_window_metadata_excluded_from_coverage.place_creations.earliest} to ${report.pre_window_metadata_excluded_from_coverage.place_creations.latest})`,
  `- Reviewer \`joined_at\`: ${report.pre_window_metadata_excluded_from_coverage.reviewer_joins.count} reviewers (${report.pre_window_metadata_excluded_from_coverage.reviewer_joins.earliest} to ${report.pre_window_metadata_excluded_from_coverage.reviewer_joins.latest})`,
  '',
  '## Monthly breakdown',
  '',
  '| Month | Reviews | Edits | Owner replies | Questions | Answers | Listing changes | Total |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...months.map((m) => {
    const row = monthly[m];
    return `| ${m} | ${row.reviews} | ${row.review_edits} | ${row.owner_replies} | ${row.questions} | ${row.answers} | ${row.listing_changes} | ${row.total} |`;
  }),
  '',
  '## Reproduce and verify loading',
  '',
  '```sh',
  'node apps/cornerpost/scripts/coverage-report.cjs --check',
  'node apps/cornerpost/scripts/check-rubric.cjs',
  'node apps/cornerpost/scripts/load-query-check.cjs',
  '```',
  '',
];

function writeOrCheck(rel, text) {
  const full = path.join(APP, rel);
  if (checkOnly) {
    if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== text) {
      throw new Error('Coverage report out of date: ' + rel);
    }
  } else {
    fs.writeFileSync(full, text);
  }
}

writeOrCheck('data/coverage.json', JSON.stringify(report, null, 2) + '\n');
writeOrCheck('data/coverage.md', mdLines.join('\n'));
console.log((checkOnly ? 'CHECKED' : 'WROTE') + ` coverage report: ${report.global.total_dated_records_in_window} dated records across ${report.global.distinct_dates} distinct dates (${emptyMonths.length} empty months).`);
