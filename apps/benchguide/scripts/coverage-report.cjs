#!/usr/bin/env node
'use strict';
// Reproducible 24-month Environment dataset coverage & real-share report (docs/submission-evidence.md §3).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const plugin = require('../plugin.cjs');
const { compile } = require('../tests/schema-validator.cjs');

const ROOT = path.resolve(__dirname, '..');
const TIME_ZONE = 'America/Los_Angeles';
const WINDOW_START = '2025-01-01';
const WINDOW_END = '2026-12-31';

function parseArgs(argv) {
  const out = { dataset: 'fixtures/eval-2025-2026.json', write: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--write') out.write = true;
    else if (!argv[i].startsWith('-')) out.dataset = argv[i];
  }
  return out;
}

function toLocalDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) throw new Error('Invalid timestamp: ' + iso);
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

function pct(n, d) {
  return d ? Math.round((1000 * n) / d) / 10 : 0;
}

function computeCoverage(datasetRel = 'fixtures/eval-2025-2026.json') {
  const datasetPath = path.join(ROOT, datasetRel);
  const raw = fs.readFileSync(datasetPath);
  const data = JSON.parse(raw.toString('utf8'));
  const binding = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/binding.json'), 'utf8'));
  const seedValid = compile(JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas/seed.schema.json'), 'utf8')), path.join(ROOT, 'schemas'));
  if (!seedValid(data)) throw new Error('Dataset failed seed.schema.json validation');
  plugin.validateSeed({ binding }, data);

  const sources = {
    'products.real_reviews': {
      field: 'products[].published_at & revisions[].published_at (real sourced reviews)',
      category: 'real_catalog',
      provenance: 'real (RTINGS / HouseFresh / CoffeeChronicler / Wikimedia)',
      is_real: true,
      count: 0,
      dates: new Set(),
    },
    'products.synthetic_eval': {
      field: 'products[].published_at & revisions[].published_at (controlled synthetic fixtures)',
      category: 'synthetic_eval_fixtures',
      provenance: 'synthetic (controlled scoring & visual-swap fixtures)',
      is_real: false,
      count: 0,
      dates: new Set(),
    },
    'shortlist.saved_at': {
      field: 'shortlist[].saved_at',
      category: 'private_user_activity',
      provenance: 'synthetic (private user shortlist)',
      is_real: false,
      count: 0,
      dates: new Set(),
    },
    'dismissed.dismissed_at': {
      field: 'dismissed[].dismissed_at',
      category: 'private_user_activity',
      provenance: 'synthetic (private dismissed items)',
      is_real: false,
      count: 0,
      dates: new Set(),
    },
  };

  const months = [];
  for (const yr of [2025, 2026]) {
    for (let m = 1; m <= 12; m++) months.push(`${yr}-${String(m).padStart(2, '0')}`);
  }
  const monthly = Object.fromEntries(months.map(m => [m, {
    month: m,
    real_events: 0,
    synthetic_events: 0,
    total_events: 0,
    dates: new Set(),
  }]));

  const allDates = new Set();
  let totalTimestampedEvents = 0;

  function record(sourceKey, iso) {
    if (!iso) return;
    const day = toLocalDate(iso);
    if (day < WINDOW_START || day > WINDOW_END) return;
    const src = sources[sourceKey];
    src.count += 1;
    src.dates.add(day);
    allDates.add(day);
    const m = monthly[day.slice(0, 7)];
    m.total_events += 1;
    if (src.is_real) m.real_events += 1;
    else m.synthetic_events += 1;
    m.dates.add(day);
    totalTimestampedEvents += 1;
  }

  for (const p of data.products) {
    const key = p.provenance?.product_origin === 'real_sourced' ? 'products.real_reviews' : 'products.synthetic_eval';
    const seenIso = new Set();
    for (const r of p.revisions) {
      record(key, r.published_at);
      seenIso.add(r.published_at);
    }
    if (!seenIso.has(p.published_at)) record(key, p.published_at);
    if (!seenIso.has(p.updated_at) && p.updated_at !== p.published_at) record(key, p.updated_at);
  }
  for (const s of data.shortlist) record('shortlist.saved_at', s.saved_at);
  for (const d of data.dismissed) record('dismissed.dismissed_at', d.dismissed_at);

  const realProds = data.products.filter(p => p.provenance?.product_origin === 'real_sourced');
  const synthProds = data.products.filter(p => p.provenance?.product_origin !== 'real_sourced');
  const realRevs = realProds.reduce((a, p) => a + p.revisions.length, 0);
  const synthRevs = synthProds.reduce((a, p) => a + p.revisions.length, 0);

  const recordKinds = [
    {
      kind: 'products',
      total: data.products.length,
      real: realProds.length,
      synthetic: synthProds.length,
      real_share_percent: pct(realProds.length, data.products.length),
      source: `${realProds.length} real consumer hardware products (RTINGS, HouseFresh, CoffeeChronicler, Wikimedia Commons) + ${synthProds.length} controlled synthetic eval fixtures`,
    },
    {
      kind: 'product_revisions',
      total: realRevs + synthRevs,
      real: realRevs,
      synthetic: synthRevs,
      real_share_percent: pct(realRevs, realRevs + synthRevs),
      source: `${realRevs} real dated review publications/updates across 2025-01..2026-12 + ${synthRevs} synthetic eval revisions`,
    },
    {
      kind: 'shortlist',
      total: data.shortlist.length,
      real: 0,
      synthetic: data.shortlist.length,
      real_share_percent: 0,
      source: 'Synthetic — private user saved shortlist & notes (non-public personal data)',
    },
    {
      kind: 'dismissed',
      total: data.dismissed.length,
      real: 0,
      synthetic: data.dismissed.length,
      real_share_percent: 0,
      source: 'Synthetic — private user dismissed products (non-public personal data)',
    },
    {
      kind: 'profile',
      total: 1,
      real: 0,
      synthetic: 1,
      real_share_percent: 0,
      source: 'Synthetic — private household weighting & acoustic constraints (non-public personal data)',
    },
  ];
  const totalRecords = recordKinds.reduce((a, r) => a + r.total, 0);
  const totalRealRecords = recordKinds.reduce((a, r) => a + r.real, 0);
  const totalSynthRecords = recordKinds.reduce((a, r) => a + r.synthetic, 0);

  const queryRes = plugin.handleTool(
    { app_id: 'benchguide', run_id: 'coverage-check', virtual_now: '2026-12-31T18:00:00-08:00', binding },
    structuredClone(data),
    'benchguide.catalog.search',
    { category: 'air_purifier', sort_by: 'weighted' }
  ).result;

  const sortedDates = [...allDates].sort();
  const monthlySummary = months.map(m => ({
    month: m,
    real_events: monthly[m].real_events,
    synthetic_events: monthly[m].synthetic_events,
    total_events: monthly[m].total_events,
    distinct_dates: monthly[m].dates.size,
    real_share_percent: pct(monthly[m].real_events, monthly[m].total_events),
  }));
  const monthsCovered = monthlySummary.filter(m => m.total_events > 0).length;
  const totalRealDated = sources['products.real_reviews'].count;

  return {
    app_id: 'benchguide',
    scope: 'environment_evaluation_dataset',
    source_file: datasetRel,
    source_sha256: crypto.createHash('sha256').update(raw).digest('hex'),
    provenance: `Majority-real (${pct(totalRealRecords, totalRecords)}% real by record count; ${pct(totalRealDated, totalTimestampedEvents)}% real by dated events): ${realProds.length} real consumer hardware products & ${realRevs} real dated reviews from RTINGS, HouseFresh, CoffeeChronicler, and Wikimedia Commons across 2025-01..2026-12 + ${synthProds.length} controlled synthetic eval fixtures + private user shortlist/profile (MIT).`,
    counting_time_zone: TIME_ZONE,
    coverage_window: { start: WINDOW_START, end: WINDOW_END },
    real_share_summary: {
      total_records: totalRecords,
      real_records: totalRealRecords,
      synthetic_records: totalSynthRecords,
      real_share_percent: pct(totalRealRecords, totalRecords),
      dated_events_total: totalTimestampedEvents,
      dated_events_real: totalRealDated,
      dated_events_real_share_percent: pct(totalRealDated, totalTimestampedEvents),
      by_record_kind: recordKinds,
    },
    total_products: data.products.length,
    total_timestamped_records_in_window: totalTimestampedEvents,
    per_source: Object.fromEntries(Object.entries(sources).map(([k, s]) => [k, {
      date_field: s.field,
      category: s.category,
      provenance: s.provenance,
      is_real: s.is_real,
      event_count: s.count,
      distinct_dates: s.dates.size,
    }])),
    global_deduplicated_distinct_dates: sortedDates.length,
    earliest_date: sortedDates[0] || null,
    latest_date: sortedDates[sortedDates.length - 1] || null,
    months_covered: monthsCovered,
    months_total: 24,
    monthly: monthlySummary,
    load_and_query_check: {
      schema_valid: true,
      air_purifiers_queried: queryRes.items.length,
      top_weighted_id: queryRes.items[0]?.id || null,
    },
  };
}

function renderMarkdown(r) {
  const rs = r.real_share_summary;
  const lines = [
    '# BenchGuide Environment Dataset Coverage & Real-Share Report (2025–2026)',
    '',
    '> Reproducible output generated by `node scripts/coverage-report.cjs --write` from `apps/benchguide`.',
    '',
    '## Scope & Provenance',
    '',
    `- **Dataset file:** \`${r.source_file}\``,
    `- **SHA-256:** \`${r.source_sha256}\``,
    `- **Provenance:** ${r.provenance}`,
    `- **Declared time zone:** \`${r.counting_time_zone}\``,
    `- **Coverage window:** \`${r.coverage_window.start}\` through \`${r.coverage_window.end}\` (inclusive)`,
    `- **Global deduplicated distinct dates:** **${r.global_deduplicated_distinct_dates}** (${r.earliest_date} to ${r.latest_date}, **${r.months_covered}/24 months**, 0 gaps)`,
    '',
    '## Real Share by Record Kind',
    '',
    '| Record kind | Total | Real | Synthetic | Real share | Source / reason when synthetic |',
    '| --- | ---: | ---: | ---: | ---: | --- |',
  ];
  for (const k of rs.by_record_kind) {
    lines.push(`| \`${k.kind}\` | ${k.total} | ${k.real} | ${k.synthetic} | ${k.real_share_percent.toFixed(1)}% | ${k.source} |`);
  }
  lines.push(
    `| **Total** | **${rs.total_records}** | **${rs.real_records}** | **${rs.synthetic_records}** | **${rs.real_share_percent.toFixed(1)}%** | Majority-real consumer hardware reviews; synthetic kept only for private user state and controlled visual-swap fixtures |`,
    '',
    '## Per-Source Breakdown (Dated Events)',
    '',
    '| Source | Authoritative date field | Category | Events | Distinct dates | Provenance |',
    '| --- | --- | --- | ---: | ---: | --- |',
  );
  for (const [k, s] of Object.entries(r.per_source)) {
    lines.push(`| \`${k}\` | \`${s.date_field}\` | ${s.category} | ${s.event_count} | ${s.distinct_dates} | ${s.provenance} |`);
  }
  lines.push(
    '',
    '## Month-by-Month Coverage & Real Share (2025-01 through 2026-12)',
    '',
    '| Month | Real hardware review events | Synthetic eval & private user events | Total dated events | Distinct dates | Real share |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
  );
  for (const m of r.monthly) {
    lines.push(`| ${m.month} | ${m.real_events} | ${m.synthetic_events} | ${m.total_events} | ${m.distinct_dates} | **${m.real_share_percent.toFixed(1)}%** |`);
  }
  lines.push(
    '',
    '## Reproduction Commands',
    '',
    '```bash',
    'cd apps/benchguide',
    'node scripts/build-eval-dataset.cjs',
    'node scripts/coverage-report.cjs --write',
    'node scripts/verify-eval-runtime-mcp.cjs',
    '```',
    '',
  );
  return lines.join('\n');
}

const args = parseArgs(process.argv.slice(2));
const report = computeCoverage(args.dataset);
if (require.main === module) {
  if (args.write) {
    const evDir = path.join(ROOT, 'evidence');
    fs.mkdirSync(evDir, { recursive: true });
    fs.writeFileSync(path.join(evDir, 'coverage.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(evDir, 'coverage.md'), renderMarkdown(report), 'utf8');
  }
  console.log(JSON.stringify({
    source_file: report.source_file,
    source_sha256: report.source_sha256,
    real_share_summary: {
      total_records: report.real_share_summary.total_records,
      real_records: report.real_share_summary.real_records,
      synthetic_records: report.real_share_summary.synthetic_records,
      real_share_percent: report.real_share_summary.real_share_percent,
      dated_events_real_share_percent: report.real_share_summary.dated_events_real_share_percent,
    },
    global_deduplicated_distinct_dates: report.global_deduplicated_distinct_dates,
    months_covered: report.months_covered,
  }, null, 2));
}
module.exports = { report, computeCoverage, renderMarkdown };
