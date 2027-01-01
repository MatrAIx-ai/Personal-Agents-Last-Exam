'use strict';

// Reproducible Environment dataset coverage report (per docs/submission-evidence.md §3).
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const repoRoot = path.resolve(__dirname, '../../..');
const { Client } = require(path.join(repoRoot, 'runtime/client.cjs'));
const { prepare } = require(path.join(repoRoot, 'runtime/prepare.cjs'));

const TIMEZONE = 'America/New_York';
const WINDOW_START = '2025-01-01';
const WINDOW_END = '2026-12-31';
const SCENARIO_START = '2026-11-18T08:00:00-05:00';

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function toNyDate(iso) {
  if (!iso || typeof iso !== 'string') return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
  const m = {};
  for (const p of fmt.formatToParts(new Date(ms))) if (p.type !== 'literal') m[p.type] = p.value;
  return `${m.year}-${m.month}-${m.day}`;
}

function analyzeDataset(relPath) {
  const fullPath = path.join(repoRoot, relPath);
  const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const datedSpecs = [
    ['alerts', 'created_at'],
    ['cards', 'created_at'],
    ['passes', 'purchased_at'],
    ['trips', 'tapped_at'],
    ['tickets', 'purchased_at'],
    ['subscriptions', 'created_at'],
    ['claims', 'submitted_at'],
  ];
  const undatedSpecs = ['routes', 'stops', 'schedules'];
  const monthly = {};
  for (const yr of [2025, 2026]) {
    for (let m = 1; m <= 12; m++) {
      monthly[`${yr}-${String(m).padStart(2, '0')}`] = { records: 0, distinct_dates: new Set(), alerts_real: 0 };
    }
  }
  const perCollection = {};
  const globalDates = new Set();
  let totalRecords = 0;

  for (const col of undatedSpecs) {
    const cnt = (data[col] || []).length;
    totalRecords += cnt;
    perCollection[col] = { record_count: cnt, authoritative_date_field: null, distinct_dates: 0 };
  }

  for (const [col, field] of datedSpecs) {
    const dates = new Set();
    let cnt = 0;
    for (const rec of data[col] || []) {
      totalRecords++;
      cnt++;
      const d = toNyDate(rec[field]);
      if (d && d >= WINDOW_START && d <= WINDOW_END) {
        dates.add(d);
        globalDates.add(d);
        const ym = d.slice(0, 7);
        if (monthly[ym]) {
          monthly[ym].records++;
          monthly[ym].distinct_dates.add(d);
          if (col === 'alerts' && rec.data_source !== 'synthetic') monthly[ym].alerts_real++;
        }
      }
    }
    perCollection[col] = { record_count: cnt, authoritative_date_field: field, distinct_dates: dates.size };
  }

  const missingMonths = [];
  const monthlySummary = {};
  for (const [ym, info] of Object.entries(monthly)) {
    monthlySummary[ym] = { records: info.records, distinct_dates: info.distinct_dates.size, alerts_real: info.alerts_real };
    if (info.records === 0 || info.alerts_real === 0) missingMonths.push(ym);
  }

  const cutMs = Date.parse(SCENARIO_START);
  const preAlerts = (data.alerts || []).filter((a) => Date.parse(a.created_at) <= cutMs);
  const postAlerts = (data.alerts || []).filter((a) => Date.parse(a.created_at) > cutMs);

  return {
    file: relPath,
    sha256: sha256File(fullPath),
    timezone: TIMEZONE,
    window: { start: WINDOW_START, end: WINDOW_END },
    total_records: totalRecords,
    per_collection: perCollection,
    global_deduplicated_distinct_dates: globalDates.size,
    scenario_start_cutoff: {
      virtual_now: SCENARIO_START,
      visible_alerts_at_start: preAlerts.length,
      hidden_future_alerts_at_start: postAlerts.length,
    },
    missing_months: missingMonths,
    monthly_breakdown: monthlySummary,
  };
}

async function verifyLiveMcpLoad(relPath) {
  const fullData = JSON.parse(fs.readFileSync(path.join(repoRoot, relPath), 'utf8'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-br-cov-'));
  const prepared = prepare(path.join(repoRoot, 'apps/bayride'), []);
  const clients = [];
  try {
    const infra = new Client('bayride', 'infra', 'br-cov-run', dir, 'cov-infra', { registry: prepared.registry });
    const agent = new Client('bayride', 'agent', 'br-cov-run', dir, 'cov-agent', { registry: prepared.registry, profile: 'sandbox' });
    clients.push(infra, agent);
    await Promise.all(clients.map((c) => c.initialize()));
    const snap0 = await infra.call('env.snapshot', {});
    const loaded = await infra.call('env.load_seed', { expected_version: snap0.version, data: fullData });
    assert.equal(loaded.status, 'ready');

    const cutMs = Date.parse(SCENARIO_START);
    const routes = await agent.call('bayride.route.search', {});
    const stops = await agent.call('bayride.stop.search', {});
    const alerts = await agent.call('bayride.alert.list', { include_historical: true });
    assert.equal(routes.items.length, fullData.routes.length);
    assert.equal(stops.items.length, fullData.stops.length);
    assert.ok(alerts.items.every((a) => Date.parse(a.created_at) <= cutMs), 'No post-clock alert may leak');
    const hiddenFuture = fullData.alerts.filter((a) => Date.parse(a.created_at) > cutMs);
    assert.ok(hiddenFuture.length > 0, 'Expected post-clock alerts in full-window seed');
    assert.equal(alerts.items.some((a) => a.id === hiddenFuture[0].id), false);

    return {
      load_seed_status: loaded.status,
      routes: routes.items.length,
      stops: stops.items.length,
      alerts_visible_at_start: alerts.items.length,
      alerts_hidden_future: hiddenFuture.length,
      tested_future_alert_id: hiddenFuture[0].id,
      future_alert_leak_check_passed: true,
    };
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    prepared.cleanup();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  const minimal = analyzeDataset('apps/bayride/fixtures/minimal.json');
  const fullWindow = analyzeDataset('apps/bayride/fixtures/full-window.json');
  const liveMcp = await verifyLiveMcpLoad('apps/bayride/fixtures/full-window.json');
  console.log(JSON.stringify({ minimal_fixture: minimal, full_window_dataset: fullWindow, live_mcp_load_verification: liveMcp }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
