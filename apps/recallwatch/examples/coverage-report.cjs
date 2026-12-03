'use strict';

// Reproducible Environment dataset coverage report (per docs/submission-evidence.md §3).
// Computes SHA-256 hashes, per-collection counts, month × source breakdown (2025-01..2026-12),
// global deduplicated distinct-date count in UTC, and verifies live MCP env.load_seed + future-recall cutoff.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const repoRoot = path.resolve(__dirname, '../../..');
const { Client } = require(path.join(repoRoot, 'runtime/client.cjs'));
const { prepare } = require(path.join(repoRoot, 'runtime/prepare.cjs'));

const TIMEZONE = 'UTC';
const WINDOW_START = '2025-01-01';
const WINDOW_END = '2026-12-31';
const SCENARIO_START = '2026-11-18T12:00:00+00:00';

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function toUtcDate(isoOrDate) {
  if (!isoOrDate || typeof isoOrDate !== 'string') return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) return isoOrDate;
  const ms = Date.parse(isoOrDate);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString().slice(0, 10);
}

function analyzeDataset(relPath) {
  const fullPath = path.join(repoRoot, relPath);
  const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const specs = [
    ['recalls', 'published_at'],
    ['inventory', 'created_at'],
    ['watchlists', 'created_at'],
    ['claims', 'created_at'],
  ];

  const perCollection = {};
  const monthly = {};
  for (const yr of [2025, 2026]) {
    for (let m = 1; m <= 12; m++) {
      monthly[`${yr}-${String(m).padStart(2, '0')}`] = {
        records: 0,
        distinct_dates: new Set(),
        recalls_cpsc_official_api: 0,
        recalls_synthetic: 0,
      };
    }
  }
  const globalDates = new Set();
  const excluded = [];
  const recallSources = { cpsc_official_api: 0, synthetic: 0 };
  let totalRecords = 0;

  for (const [col, field] of specs) {
    const dates = new Set();
    let count = 0;
    for (const rec of data[col] || []) {
      totalRecords++;
      count++;
      const d = toUtcDate(rec[field]);
      if (!d || d < WINDOW_START || d > WINDOW_END) {
        excluded.push({ collection: col, id: rec.id, field, value: rec[field] || null, reason: 'outside_window' });
        continue;
      }
      dates.add(d);
      globalDates.add(d);
      const ym = d.slice(0, 7);
      if (monthly[ym]) {
        monthly[ym].records++;
        monthly[ym].distinct_dates.add(d);
        if (col === 'recalls') {
          const src = rec.data_source === 'cpsc_official_api' ? 'cpsc_official_api' : 'synthetic';
          recallSources[src]++;
          monthly[ym][src === 'cpsc_official_api' ? 'recalls_cpsc_official_api' : 'recalls_synthetic']++;
        }
      }
    }
    perCollection[col] = {
      record_count: count,
      authoritative_date_field: field,
      distinct_dates: dates.size,
    };
  }

  const sortedDates = [...globalDates].sort();
  const monthlySummary = {};
  const gaps = [];
  for (const [ym, info] of Object.entries(monthly)) {
    monthlySummary[ym] = {
      records: info.records,
      distinct_dates: info.distinct_dates.size,
      recalls_cpsc_official_api: info.recalls_cpsc_official_api,
      recalls_synthetic: info.recalls_synthetic,
    };
    if (info.records === 0) gaps.push(ym);
  }

  const cutMs = Date.parse(SCENARIO_START);
  const preScenarioRecalls = (data.recalls || []).filter((r) => Date.parse(r.published_at) <= cutMs);
  const postScenarioRecalls = (data.recalls || []).filter((r) => Date.parse(r.published_at) > cutMs);

  return {
    file: relPath,
    sha256: sha256File(fullPath),
    provenance: {
      public_recalls: 'U.S. CPSC Recalls REST API (https://www.saferproducts.gov/RestWebServices/Recall, public domain 17 U.S.C. § 105)',
      household_records: 'Synthetic (inventory, watchlists, receipts, claim outcomes, and core lot-matching scenario notices)',
    },
    recall_source_breakdown: recallSources,
    scenario_start_cutoff: {
      virtual_now: SCENARIO_START,
      visible_recalls_at_start: preScenarioRecalls.length,
      hidden_future_recalls_at_start: postScenarioRecalls.length,
    },
    timezone: TIMEZONE,
    window: { start: WINDOW_START, end: WINDOW_END },
    total_records: totalRecords,
    per_collection: perCollection,
    global_deduplicated_distinct_dates: sortedDates.length,
    earliest_date: sortedDates[0] || null,
    latest_date: sortedDates[sortedDates.length - 1] || null,
    excluded_records: excluded,
    missing_months: gaps,
    monthly_breakdown: monthlySummary,
  };
}

async function verifyLiveMcpLoad(relPath) {
  const fullPath = path.join(repoRoot, relPath);
  const fullData = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-rw-cov-'));
  const prepared = prepare(path.join(repoRoot, 'apps/recallwatch'), []);
  const clients = [];
  try {
    const infra = new Client('recallwatch', 'infra', 'rw-cov-run', dir, 'cov-infra', { registry: prepared.registry });
    const agent = new Client('recallwatch', 'agent', 'rw-cov-run', dir, 'cov-agent', { registry: prepared.registry, profile: 'sandbox' });
    clients.push(infra, agent);
    await Promise.all(clients.map((c) => c.initialize()));

    const snap0 = await infra.call('env.snapshot', {});
    const loaded = await infra.call('env.load_seed', { expected_version: snap0.version, data: fullData });
    assert.equal(loaded.status, 'ready');

    const cutMs = Date.parse(SCENARIO_START);
    const expectedVisible = fullData.recalls.filter((r) => Date.parse(r.published_at) <= cutMs);
    const expectedHidden = fullData.recalls.filter((r) => Date.parse(r.published_at) > cutMs);

    const recalls = await agent.call('recallwatch.recall.search', {});
    const inv = await agent.call('recallwatch.inventory.list', { include_archived: true });
    const claims = await agent.call('recallwatch.claim.list', {});
    assert.equal(recalls.status, 'ok');
    assert.equal(recalls.items.length, expectedVisible.length);
    assert.ok(recalls.items.every((r) => Date.parse(r.published_at) <= cutMs), 'No future recall may leak at scenario start');
    assert.equal(inv.items.length, fullData.inventory.length);
    assert.equal(claims.items.length, fullData.claims.length);

    // Explicitly verify a post-scenario CPSC recall is rejected by recall.get at scenario start
    const futureCpsc = expectedHidden.find((r) => r.data_source === 'cpsc_official_api');
    assert.ok(futureCpsc, 'Expected at least one post-scenario CPSC recall in full-window dataset');
    const futureGet = await agent.call('recallwatch.recall.get', { id: futureCpsc.id });
    assert.equal(futureGet.status, 'not_found');

    const cpscVisible = recalls.items
      .filter((r) => r.data_source === 'cpsc_official_api')
      .sort((a, b) => a.published_at.localeCompare(b.published_at));

    return {
      load_seed_status: loaded.status,
      loaded_version: loaded.version,
      scenario_start: SCENARIO_START,
      mcp_query_counts: {
        recalls_visible_at_start: recalls.items.length,
        recalls_hidden_future: expectedHidden.length,
        recalls_total_seeded: fullData.recalls.length,
        inventory: inv.items.length,
        claims: claims.items.length,
      },
      future_recall_leak_check: {
        tested_future_id: futureCpsc.id,
        published_at: futureCpsc.published_at,
        visible_in_search: recalls.items.some((r) => r.id === futureCpsc.id),
        get_status: futureGet.status,
        passed: true,
      },
      representative_records: {
        earliest_2025_cpsc_recall: {
          id: cpscVisible[0].id,
          announcement_id: cpscVisible[0].announcement_id,
          published_at: cpscVisible[0].published_at,
          product_name: cpscVisible[0].product_name,
          source_url: cpscVisible[0].source_url,
        },
        latest_pre_scenario_cpsc_recall: {
          id: cpscVisible[cpscVisible.length - 1].id,
          announcement_id: cpscVisible[cpscVisible.length - 1].announcement_id,
          published_at: cpscVisible[cpscVisible.length - 1].published_at,
          product_name: cpscVisible[cpscVisible.length - 1].product_name,
          source_url: cpscVisible[cpscVisible.length - 1].source_url,
        },
      },
    };
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    prepared.cleanup();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  const minimal = analyzeDataset('apps/recallwatch/fixtures/minimal.json');
  const fullWindow = analyzeDataset('apps/recallwatch/fixtures/full-window.json');
  const liveLoad = await verifyLiveMcpLoad('apps/recallwatch/fixtures/full-window.json');
  const report = { minimal_fixture: minimal, full_window_dataset: fullWindow, live_mcp_load_verification: liveLoad };
  console.log(JSON.stringify(report, null, 2));
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
}
