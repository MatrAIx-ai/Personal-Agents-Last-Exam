'use strict';

// Reproducible Environment dataset coverage report for CuratorFolio (apps/curatorfolio).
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

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function toYmd(iso) {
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
  const monthly = {};
  for (const yr of [2025, 2026]) {
    for (let m = 1; m <= 12; m++) {
      monthly[`${yr}-${String(m).padStart(2, '0')}`] = { records: 0, active_exhibitions: 0 };
    }
  }
  const datedSpecs = [
    ['exhibitions', 'start_date'],
    ['memberships', 'started_on'],
    ['tickets', 'visit_date'],
    ['preview_reservations', 'date'],
    ['itineraries', 'created_at'],
    ['study_appointments', 'visit_date'],
  ];
  let totalRecords = (data.artworks || []).length + (data.galleries || []).length;
  const perCollection = {
    artworks: { record_count: (data.artworks || []).length },
    galleries: { record_count: (data.galleries || []).length },
  };
  for (const [col, field] of datedSpecs) {
    const arr = data[col] || [];
    totalRecords += arr.length;
    perCollection[col] = { record_count: arr.length, authoritative_date_field: field };
    for (const r of arr) {
      const d = toYmd(r[field]);
      if (d && d >= WINDOW_START && d <= WINDOW_END) {
        const ym = d.slice(0, 7);
        if (monthly[ym]) monthly[ym].records++;
      }
    }
  }
  for (const e of data.exhibitions || []) {
    for (const ym of Object.keys(monthly)) {
      const mStart = `${ym}-01`;
      const mEnd = `${ym}-28`;
      if (e.start_date <= mEnd && e.end_date >= mStart) monthly[ym].active_exhibitions++;
    }
  }
  const missingMonths = Object.entries(monthly).filter(([, v]) => v.records === 0 || v.active_exhibitions === 0).map(([k]) => k);
  return {
    file: relPath,
    sha256: sha256File(fullPath),
    timezone: TIMEZONE,
    window: { start: WINDOW_START, end: WINDOW_END },
    total_records: totalRecords,
    per_collection: perCollection,
    missing_months: missingMonths,
    monthly_breakdown: monthly,
  };
}

async function verifyLiveMcpLoad(relPath) {
  const fullData = JSON.parse(fs.readFileSync(path.join(repoRoot, relPath), 'utf8'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-cf-cov-'));
  const prepared = prepare(path.join(repoRoot, 'apps/curatorfolio'), []);
  const clients = [];
  try {
    const infra = new Client('curatorfolio', 'infra', 'cf-cov-run', dir, 'cov-infra', { registry: prepared.registry });
    const agent = new Client('curatorfolio', 'agent', 'cf-cov-run', dir, 'cov-agent', { registry: prepared.registry, profile: 'sandbox' });
    clients.push(infra, agent);
    await Promise.all(clients.map((c) => c.initialize()));
    const snap0 = await infra.call('env.snapshot', {});
    const loaded = await infra.call('env.load_seed', { expected_version: snap0.version, data: fullData });
    assert.equal(loaded.status, 'ready');
    const arts = await agent.call('curatorfolio.artwork.search', { limit: 100 });
    const exhs = await agent.call('curatorfolio.exhibition.list', {});
    assert.equal(arts.total, 60);
    assert.equal(exhs.total, fullData.exhibitions.length);
    return { load_seed_status: loaded.status, artworks: arts.total, exhibitions: exhs.total };
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    prepared.cleanup();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  const report = {
    minimal_fixture: analyzeDataset('apps/curatorfolio/fixtures/minimal.json'),
    full_window_dataset: analyzeDataset('apps/curatorfolio/fixtures/full-window.json'),
    live_mcp_load_verification: await verifyLiveMcpLoad('apps/curatorfolio/fixtures/full-window.json'),
  };
  fs.writeFileSync(path.join(repoRoot, 'apps/curatorfolio/evidence/coverage-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
