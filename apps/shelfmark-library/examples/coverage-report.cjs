'use strict';

// Reproducible Environment dataset coverage report (per docs/submission-evidence.md §3).
// Computes SHA-256 hashes, per-collection counts, 24-month breakdown (2025-01..2026-12),
// global deduplicated distinct-date count in UTC, and verifies live MCP env.load_seed + queries.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const pkgDir = path.resolve(__dirname, '..');
function resolveRuntimeDir() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  let cur = pkgDir;
  while (!fs.existsSync(path.join(cur, 'runtime/launch.cjs'))) {
    const parent = path.dirname(cur);
    if (parent === cur) throw new Error('Run in a PALE checkout or set PALE_RUNTIME_ROOT.');
    cur = parent;
  }
  return path.join(cur, 'runtime');
}

const runtimeDir = resolveRuntimeDir();
const { Client } = require(path.join(runtimeDir, 'client.cjs'));
const { prepare } = require(path.join(runtimeDir, 'prepare.cjs'));

const TIMEZONE = 'UTC';
const WINDOW_START = '2025-01-01';
const WINDOW_END = '2026-12-31';

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function toUtcDate(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString().slice(0, 10);
}

function analyzeDataset(relPath) {
  const fullPath = path.join(pkgDir, relPath);
  const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const specs = [
    ['loans', 'checked_out_at'],
    ['holds', 'placed_at'],
    ['fines', 'assessed_at'],
    ['room_bookings', 'created_at'],
  ];

  const monthly = {};
  for (const yr of [2025, 2026]) {
    for (let m = 1; m <= 12; m++) {
      monthly[`${yr}-${String(m).padStart(2, '0')}`] = { records: 0, distinct_dates: new Set() };
    }
  }
  const perCollection = {};
  const globalDates = new Set();
  let datedRecords = 0;

  for (const [col, field] of specs) {
    const dates = new Set();
    const list = data[col] || [];
    for (const rec of list) {
      datedRecords++;
      const d = toUtcDate(rec[field]);
      if (!d || d < WINDOW_START || d > WINDOW_END) continue;
      dates.add(d);
      globalDates.add(d);
      const ym = d.slice(0, 7);
      if (monthly[ym]) {
        monthly[ym].records++;
        monthly[ym].distinct_dates.add(d);
      }
    }
    perCollection[col] = {
      record_count: list.length,
      authoritative_date_field: field,
      distinct_dates: dates.size,
    };
  }

  const staticRecords = (data.branches || []).length + (data.titles || []).length + (data.rooms || []).length + (data.managed_cards || []).length;
  const sortedDates = [...globalDates].sort();
  const monthlySummary = {};
  const missingMonths = [];
  for (const [ym, info] of Object.entries(monthly)) {
    monthlySummary[ym] = { records: info.records, distinct_dates: info.distinct_dates.size };
    if (info.records === 0) missingMonths.push(ym);
  }

  return {
    file: relPath,
    sha256: sha256File(fullPath),
    provenance: '100% synthetic (authored)',
    timezone: TIMEZONE,
    window: { start: WINDOW_START, end: WINDOW_END },
    total_records: staticRecords + datedRecords,
    static_catalog_records: staticRecords,
    dated_activity_records: datedRecords,
    per_collection: perCollection,
    global_deduplicated_distinct_dates: sortedDates.length,
    earliest_date: sortedDates[0] || null,
    latest_date: sortedDates[sortedDates.length - 1] || null,
    missing_months: missingMonths,
    monthly_breakdown: monthlySummary,
  };
}

async function verifyLiveMcpLoad(relPath) {
  const fullData = JSON.parse(fs.readFileSync(path.join(pkgDir, relPath), 'utf8'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-sm-cov-'));
  const prepared = prepare(pkgDir, []);
  const clients = [];
  try {
    const infra = new Client('shelfmark-library', 'infra', 'sm-cov-run', dir, 'cov-infra', { registry: prepared.registry });
    const agent = new Client('shelfmark-library', 'agent', 'sm-cov-run', dir, 'cov-agent', { registry: prepared.registry, profile: 'sandbox' });
    clients.push(infra, agent);
    await Promise.all(clients.map((c) => c.initialize()));

    const snap0 = await infra.call('env.snapshot', {});
    const loaded = await infra.call('env.load_seed', { expected_version: snap0.version, data: fullData });
    assert.equal(loaded.status, 'ready');

    const loans = await agent.call('shelfmark-library.loan.list', {});
    const holds = await agent.call('shelfmark-library.hold.list', {});
    const fines = await agent.call('shelfmark-library.fine.list', {});
    const bookings = await agent.call('shelfmark-library.room.list_bookings', {});
    assert.equal(loans.loans.length, fullData.loans.length);
    assert.equal(holds.holds.length, fullData.holds.length);
    assert.equal(fines.fines.length, fullData.fines.length);
    assert.equal(bookings.bookings.length, fullData.room_bookings.length);

    return {
      load_seed_status: loaded.status,
      loaded_version: loaded.version,
      mcp_query_counts: {
        loans: loans.loans.length,
        holds: holds.holds.length,
        fines: fines.fines.length,
        room_bookings: bookings.bookings.length,
      },
    };
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    prepared.cleanup();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  const minimal = analyzeDataset('fixtures/minimal.json');
  const fullWindow = analyzeDataset('fixtures/full-window.json');
  const liveLoad = await verifyLiveMcpLoad('fixtures/full-window.json');
  console.log(JSON.stringify({ minimal_fixture: minimal, full_window_dataset: fullWindow, live_mcp_load_verification: liveLoad }, null, 2));
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
}
