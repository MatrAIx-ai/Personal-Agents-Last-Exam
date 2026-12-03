#!/usr/bin/env node
'use strict';
// Reproducible pre-session history depth and America/Denver calendar-date audit for
// PR #333: tomas-fieldwork-equipment-handover (persona: tomas-lindqvist-v1).
//
// Usage (from the PALE repository root):
//   node lifepacks/tomas-lindqvist/demo/tomas-fieldwork-equipment-handover/evidence/verify-history-coverage.cjs
//
// Follows docs/submission-evidence.md#4-task-history-depth:
//   - Reports SHA-256 hashes of every App's seed.json
//   - Normalizes authoritative occurrence/receipt timestamps in America/Denver (-07:00 MST / -06:00 MDT)
//   - Excludes scheduled future Calendar events (>= 2026-10-13T08:30:00-06:00) with explicit audit output
//   - Verifies strict < 2026-10-13T08:30:00-06:00 cutoff and >= 335 global deduplicated calendar dates

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PKG_ROOT = path.resolve(__dirname, '../../..');
const WORKSPACE = path.join(PKG_ROOT, 'tasks/tomas-fieldwork-equipment-handover/environment/workspace');
const TZ = 'America/Denver';
const CUTOFF_ISO = '2026-10-13T08:30:00-06:00';
const CUTOFF_MS = Date.parse(CUTOFF_ISO);
const MIN_HISTORY_MS = Date.parse('2025-01-01T00:00:00-07:00');
const REQUIRED_DISTINCT_DATES = 335;

const denverDateFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const sha256File = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

const SOURCES = [
  {
    app: 'mail',
    field: 'sent_at || received_at',
    extract: (seed) => (seed.messages || []).map((r) => ({ id: r.id, ts: r.sent_at || r.received_at })),
    allowFutureScheduled: false,
  },
  {
    app: 'calendar',
    field: 'start',
    extract: (seed) => (seed.events || []).map((r) => ({ id: r.id, ts: r.start, title: r.title })),
    allowFutureScheduled: true,
  },
  {
    app: 'notes',
    field: 'updated_at',
    extract: (seed) => (seed.notes || []).map((r) => ({ id: r.id, ts: r.updated_at })),
    allowFutureScheduled: false,
  },
  {
    app: 'files',
    field: 'updated_at',
    extract: (seed) => (seed.files || []).map((r) => ({ id: r.id, ts: r.updated_at })),
    allowFutureScheduled: false,
  },
  {
    app: 'messages',
    field: 'received_at',
    extract: (seed) => (seed.messages || []).map((r) => ({ id: r.id, ts: r.received_at })),
    allowFutureScheduled: false,
  },
  {
    app: 'tasks',
    field: 'created_at',
    extract: (seed) => (seed.tasks || []).map((r) => ({ id: r.id, ts: r.created_at })),
    allowFutureScheduled: false,
  },
  {
    app: 'contacts',
    field: 'created_at',
    extract: (seed) => (seed.contacts || []).map((r) => ({ id: r.id, ts: r.created_at })),
    allowFutureScheduled: false,
  },
];

function main() {
  const errors = [];
  const globalDates = new Set();
  const monthlyDates = new Map();
  const excludedScheduled = [];
  const perAppSummary = [];
  let totalPreSessionRecords = 0;

  for (const src of SOURCES) {
    const seedFile = path.join(WORKSPACE, src.app, 'seed.json');
    if (!fs.existsSync(seedFile)) {
      errors.push(`Missing seed file: ${seedFile}`);
      continue;
    }
    const seedSha = sha256File(seedFile);
    const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
    const rows = src.extract(seed);
    const seenIds = new Set();
    const appDates = new Set();
    let appHistCount = 0;

    for (const row of rows) {
      if (!row.id || seenIds.has(row.id)) {
        errors.push(`${src.app}: duplicate or missing record ID "${row.id}"`);
      }
      seenIds.add(row.id);

      const ms = Date.parse(row.ts);
      if (!row.ts || Number.isNaN(ms) || !/[+-]\d{2}:\d{2}$/.test(row.ts)) {
        errors.push(`${src.app}/${row.id}: invalid or offset-less timestamp "${row.ts}"`);
        continue;
      }
      if (ms >= CUTOFF_MS) {
        if (src.allowFutureScheduled) {
          excludedScheduled.push({ app: src.app, id: row.id, start: row.ts, reason: 'scheduled_future_event' });
          continue;
        }
        errors.push(`${src.app}/${row.id}: timestamp ${row.ts} is not strictly before Session 1 (${CUTOFF_ISO})`);
        continue;
      }
      if (ms < MIN_HISTORY_MS) {
        errors.push(`${src.app}/${row.id}: timestamp ${row.ts} precedes 2025-01-01 window`);
        continue;
      }

      const localDate = denverDateFmt.format(new Date(ms));
      appHistCount += 1;
      totalPreSessionRecords += 1;
      appDates.add(localDate);
      globalDates.add(localDate);
      const ym = localDate.slice(0, 7);
      if (!monthlyDates.has(ym)) monthlyDates.set(ym, new Set());
      monthlyDates.get(ym).add(localDate);
    }

    perAppSummary.push({
      app: src.app,
      authoritative_field: src.field,
      seed_sha256: seedSha,
      total_seed_records: rows.length,
      pre_session_records: appHistCount,
      distinct_dates: appDates.size,
    });
  }

  const sortedGlobalDates = [...globalDates].sort();
  if (sortedGlobalDates.length < REQUIRED_DISTINCT_DATES) {
    errors.push(
      `Global deduplicated calendar dates (${sortedGlobalDates.length}) < required minimum (${REQUIRED_DISTINCT_DATES})`
    );
  }

  const report = {
    task_id: 'tomas-fieldwork-equipment-handover',
    persona_id: 'tomas-lindqvist-v1',
    timezone: TZ,
    first_session_cutoff: CUTOFF_ISO,
    total_pre_session_records: totalPreSessionRecords,
    global_distinct_dates: sortedGlobalDates.length,
    required_minimum_distinct_dates: REQUIRED_DISTINCT_DATES,
    earliest_date: sortedGlobalDates[0] || null,
    latest_date: sortedGlobalDates[sortedGlobalDates.length - 1] || null,
    excluded_scheduled_records: excludedScheduled,
    per_app: perAppSummary,
    monthly_distinct_dates: Object.fromEntries(
      [...monthlyDates.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([ym, s]) => [ym, s.size])
    ),
    status: errors.length === 0 ? 'PASS' : 'FAIL',
    errors,
  };

  console.log(JSON.stringify(report, null, 2));
  if (errors.length > 0) {
    process.exit(1);
  }
}

main();
