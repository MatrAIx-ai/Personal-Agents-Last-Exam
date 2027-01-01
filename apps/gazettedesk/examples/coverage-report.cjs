'use strict';

// Reproducible Environment dataset coverage report (per docs/submission-evidence.md section 3).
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
const SCENARIO_START = '2026-11-24T09:00:00-05:00';
const SCENARIO_TODAY = '2026-11-24';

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
    ['documents', 'publication_date'],
    ['meetings', 'publication_date'],
    ['subscriptions', 'created_at'],
    ['compliance_items', 'created_at'],
    ['rsvps', 'submitted_at'],
    ['binders', 'created_at'],
  ];
  const undatedSpecs = ['agencies'];
  const monthly = {};
  for (const yr of [2025, 2026]) {
    for (let m = 1; m <= 12; m++) {
      monthly[`${yr}-${String(m).padStart(2, '0')}`] = { records: 0, distinct_dates: new Set(), documents_real: 0, meetings_real: 0 };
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
          if (col === 'documents' && rec.provenance === 'real') monthly[ym].documents_real++;
          if (col === 'meetings' && rec.provenance === 'real') monthly[ym].meetings_real++;
        }
      }
    }
    perCollection[col] = { record_count: cnt, authoritative_date_field: field, distinct_dates: dates.size };
  }

  const missingMonths = [];
  const monthlySummary = {};
  for (const [ym, info] of Object.entries(monthly)) {
    monthlySummary[ym] = {
      records: info.records,
      distinct_dates: info.distinct_dates.size,
      documents_real: info.documents_real,
      meetings_real: info.meetings_real,
    };
    if (info.records === 0 || info.documents_real === 0) missingMonths.push(ym);
  }

  const preDocs = (data.documents || []).filter((d) => d.publication_date <= SCENARIO_TODAY);
  const postDocs = (data.documents || []).filter((d) => d.publication_date > SCENARIO_TODAY);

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
      visible_documents_at_start: preDocs.length,
      hidden_future_documents_at_start: postDocs.length,
    },
    missing_months: missingMonths,
    monthly_breakdown: monthlySummary,
  };
}

async function verifyLiveMcpLoad(relPath) {
  const fullData = JSON.parse(fs.readFileSync(path.join(repoRoot, relPath), 'utf8'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-gd-cov-'));
  const prepared = prepare(path.join(repoRoot, 'apps/gazettedesk'), []);
  const clients = [];
  try {
    const infra = new Client('gazettedesk', 'infra', 'gd-cov-run', dir, 'cov-infra', { registry: prepared.registry });
    const agent = new Client('gazettedesk', 'agent', 'gd-cov-run', dir, 'cov-agent', { registry: prepared.registry, profile: 'sandbox' });
    clients.push(infra, agent);
    await Promise.all(clients.map((c) => c.initialize()));
    const snap0 = await infra.call('env.snapshot', {});
    const loaded = await infra.call('env.load_seed', { expected_version: snap0.version, data: fullData });
    assert.equal(loaded.status, 'ready');

    const agencies = await agent.call('gazettedesk.agency.list', {});
    const docs = await agent.call('gazettedesk.document.search', { limit: 200 });
    const meetings = await agent.call('gazettedesk.meeting.list', {});
    assert.equal(agencies.total, fullData.agencies.length);
    assert.ok(docs.items.every((d) => d.publication_date <= SCENARIO_TODAY), 'No post-clock document may leak');
    const hiddenFuture = fullData.documents.filter((d) => d.publication_date > SCENARIO_TODAY);
    assert.ok(hiddenFuture.length > 0, 'Expected post-clock December 2026 documents in full-window seed');
    assert.equal(docs.items.some((d) => d.document_number === '2026-24958'), false);

    return {
      load_seed_status: loaded.status,
      agencies: agencies.total,
      documents_visible_at_start: docs.total,
      documents_hidden_future: hiddenFuture.length,
      meetings_visible_at_start: meetings.total,
      tested_future_document_number: '2026-24958',
      future_document_leak_check_passed: true,
    };
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    prepared.cleanup();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  const minimal = analyzeDataset('apps/gazettedesk/fixtures/minimal.json');
  const fullWindow = analyzeDataset('apps/gazettedesk/fixtures/full-window.json');
  const liveMcp = await verifyLiveMcpLoad('apps/gazettedesk/fixtures/full-window.json');
  const report = {
    minimal_fixture: minimal,
    full_window_dataset: fullWindow,
    live_mcp_load_verification: liveMcp,
  };
  fs.writeFileSync(path.join(repoRoot, 'apps/gazettedesk/evidence/coverage-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
