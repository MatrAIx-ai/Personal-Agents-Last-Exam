#!/usr/bin/env node
'use strict';
// Deterministic Task history coverage audit for devon-community-kiln-schedule (PR #335).
// Usage (from the repository root):
//   node lifepacks/devon-okafor/demo/devon-community-kiln-schedule/evidence/verify-history-coverage.cjs [--json]
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PKG_ROOT = path.resolve(__dirname, '../../..');
const TASK_DIR = path.join(PKG_ROOT, 'tasks/devon-community-kiln-schedule');
const WORKSPACE = path.join(TASK_DIR, 'environment/workspace');
const TZ = 'America/Los_Angeles';
const CUTOFF_ISO = '2026-11-11T18:30:00-08:00';
const CUTOFF_MS = Date.parse(CUTOFF_ISO);
const MIN_EXPECTED_ISO_DATE = '2025-01-01';
const MIN_REQUIRED_DATES = 325;

const SOURCES = [
  { app: 'mail', file: 'mail/seed.json', collection: 'messages', field: 'received_at', allowScheduledFuture: false },
  { app: 'calendar', file: 'calendar/seed.json', collection: 'events', field: 'start', allowScheduledFuture: true },
  { app: 'notes', file: 'notes/seed.json', collection: 'notes', field: 'created_at', allowScheduledFuture: false },
  { app: 'files', file: 'files/seed.json', collection: 'files', field: 'created_at', allowScheduledFuture: false },
  { app: 'messages', file: 'messages/seed.json', collection: 'messages', field: 'received_at', allowScheduledFuture: false },
  { app: 'tasks', file: 'tasks/seed.json', collection: 'tasks', field: 'created_at', allowScheduledFuture: false },
  { app: 'contacts', file: 'contacts/seed.json', collection: 'contacts', field: 'created_at', allowScheduledFuture: false },
];

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const dateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const offsetFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' });

function expectedOffset(ms) {
  const tzPart = offsetFmt.formatToParts(new Date(ms)).find((p) => p.type === 'timeZoneName')?.value || '';
  return tzPart === 'GMT' ? '+00:00' : tzPart.replace('GMT', '');
}

function audit() {
  const errors = [];
  const exclusions = [];
  const perSource = [];
  const globalDates = new Set();
  const monthlyCounts = new Map();
  let totalHistoricalRecords = 0;
  let earliest = null;
  let latest = null;

  for (const src of SOURCES) {
    const abs = path.join(WORKSPACE, src.file);
    if (!fs.existsSync(abs)) {
      errors.push(`Missing seed file: ${src.file}`);
      continue;
    }
    const raw = fs.readFileSync(abs);
    const digest = sha256(raw);
    const data = JSON.parse(raw.toString('utf8'));
    const records = data[src.collection];
    if (!Array.isArray(records)) {
      errors.push(`${src.file}: expected array "${src.collection}"`);
      continue;
    }

    const appDates = new Set();
    const seenIds = new Set();
    let appHistoricalCount = 0;
    let appEarliest = null;
    let appLatest = null;

    for (const rec of records) {
      if (!rec.id || seenIds.has(rec.id)) {
        errors.push(`${src.app}: duplicate or missing record ID "${rec.id}"`);
      }
      seenIds.add(rec.id);

      const ts = rec[src.field];
      const ms = typeof ts === 'string' ? Date.parse(ts) : Number.NaN;
      if (!Number.isFinite(ms) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/.test(ts)) {
        errors.push(`${src.app}/${rec.id}: invalid timestamp "${ts}" in field "${src.field}"`);
        continue;
      }
      const actualOffset = ts.slice(-6);
      const wantOffset = expectedOffset(ms);
      if (actualOffset !== wantOffset) {
        errors.push(`${src.app}/${rec.id}: UTC offset ${actualOffset} in "${ts}" does not match ${TZ} (${wantOffset})`);
      }

      if (ms >= CUTOFF_MS) {
        if (src.allowScheduledFuture) {
          exclusions.push({
            app: src.app,
            id: rec.id,
            timestamp: ts,
            reason: 'Scheduled future calendar event (>= Session 1 start 2026-11-11T18:30:00-08:00); excluded from pre-session history.',
          });
        } else {
          errors.push(`${src.app}/${rec.id}: timestamp "${ts}" is not strictly before Session 1 (${CUTOFF_ISO})`);
        }
        continue;
      }

      const localDay = dateFmt.format(new Date(ms));
      if (localDay < MIN_EXPECTED_ISO_DATE) {
        errors.push(`${src.app}/${rec.id}: local date ${localDay} precedes ${MIN_EXPECTED_ISO_DATE}`);
      }
      appHistoricalCount += 1;
      totalHistoricalRecords += 1;
      appDates.add(localDay);
      globalDates.add(localDay);

      const ym = localDay.slice(0, 7);
      monthlyCounts.set(ym, (monthlyCounts.get(ym) || 0) + 1);

      if (!appEarliest || ms < appEarliest.ms) appEarliest = { ms, ts, id: rec.id };
      if (!appLatest || ms > appLatest.ms) appLatest = { ms, ts, id: rec.id };
      if (!earliest || ms < earliest.ms) earliest = { ms, ts, app: src.app, id: rec.id };
      if (!latest || ms > latest.ms) latest = { ms, ts, app: src.app, id: rec.id };
    }

    perSource.push({
      app: src.app,
      seed_file: `tasks/devon-community-kiln-schedule/environment/workspace/${src.file}`,
      sha256: digest,
      authoritative_field: src.field,
      total_seed_records: records.length,
      historical_records: appHistoricalCount,
      excluded_future_records: records.length - appHistoricalCount,
      distinct_dates: appDates.size,
      earliest: appEarliest ? appEarliest.ts : null,
      latest: appLatest ? appLatest.ts : null,
    });
  }

  if (globalDates.size < MIN_REQUIRED_DATES) {
    errors.push(`Global distinct calendar dates (${globalDates.size}) is below minimum threshold (${MIN_REQUIRED_DATES}).`);
  }

  const sortedDates = [...globalDates].sort();
  const monthly = Object.fromEntries([...monthlyCounts.entries()].sort(([a], [b]) => a.localeCompare(b)));

  return {
    task_id: 'devon-community-kiln-schedule',
    persona_id: 'devon-okafor-v1',
    timezone: TZ,
    first_session_cutoff: CUTOFF_ISO,
    minimum_required_distinct_dates: MIN_REQUIRED_DATES,
    pass: errors.length === 0,
    total_historical_records: totalHistoricalRecords,
    global_distinct_calendar_dates: sortedDates.length,
    earliest_historical_record: earliest ? { app: earliest.app, id: earliest.id, at: earliest.ts } : null,
    latest_historical_record: latest ? { app: latest.app, id: latest.id, at: latest.ts } : null,
    per_source: perSource,
    monthly_record_distribution: monthly,
    excluded_scheduled_records: exclusions,
    errors,
  };
}

const report = audit();
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`Task History Coverage Audit — ${report.task_id} (${report.timezone})`);
  console.log(`Cutoff (strict <): ${report.first_session_cutoff}`);
  console.log(`Total pre-session historical records: ${report.total_historical_records}`);
  console.log(`Global deduplicated calendar dates:   ${report.global_distinct_calendar_dates} (required >= ${report.minimum_required_distinct_dates})`);
  console.log(`Earliest record: ${report.earliest_historical_record?.at} (${report.earliest_historical_record?.app}/${report.earliest_historical_record?.id})`);
  console.log(`Latest record:   ${report.latest_historical_record?.at} (${report.latest_historical_record?.app}/${report.latest_historical_record?.id})`);
  console.log('\nPer-App breakdown:');
  for (const s of report.per_source) {
    console.log(
      `  ${s.app.padEnd(9)} field=${s.authoritative_field.padEnd(11)} ` +
        `hist=${String(s.historical_records).padStart(3)} (excl=${s.excluded_future_records}) ` +
        `dates=${String(s.distinct_dates).padStart(3)}  sha256=${s.sha256.slice(0, 12)}...`
    );
  }
  console.log(`\nExcluded future scheduled events: ${report.excluded_scheduled_records.length}`);
  if (report.errors.length) {
    console.error('\nFAILURES:');
    for (const err of report.errors) console.error(`  - ${err}`);
  } else {
    console.log(`\nPASS: ${report.global_distinct_calendar_dates} distinct calendar dates verified (< ${report.first_session_cutoff}).`);
  }
}
process.exit(report.pass ? 0 : 1);
