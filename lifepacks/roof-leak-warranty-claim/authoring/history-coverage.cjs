#!/usr/bin/env node
'use strict';
// Reproducible pre-session Task history coverage calculator (docs/submission-evidence.md#4-task-history-depth).
// Usage: node authoring/history-coverage.cjs [--json]
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const pkgRoot = path.resolve(__dirname, '..');
const taskId = path.basename(pkgRoot);
const taskDir = path.join(pkgRoot, 'tasks', taskId);
const wsDir = path.join(taskDir, 'environment', 'workspace');
const rules = JSON.parse(fs.readFileSync(path.join(taskDir, 'tests', 'rules.json'), 'utf8'));

const TZ = rules.timezone || 'America/Los_Angeles';
const CUTOFF_ISO = rules.start;
const CUTOFF_MS = Date.parse(CUTOFF_ISO);

const localDate = (iso) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));

const sha256File = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

const SOURCES = [
  { app: 'mail', file: 'mail/seed.json', arrayKey: 'messages', dateField: 'received_at' },
  { app: 'messages', file: 'messages/seed.json', arrayKey: 'messages', dateField: 'sent_at' },
  { app: 'calendar', file: 'calendar/seed.json', arrayKey: 'events', dateField: 'start' },
  { app: 'notes', file: 'notes/seed.json', arrayKey: 'notes', dateField: 'created_at' },
  { app: 'tasks', file: 'tasks/seed.json', arrayKey: 'tasks', dateField: 'created_at' },
  { app: 'files', file: 'files/seed.json', arrayKey: 'files', dateField: 'created_at' },
  { app: 'contacts', file: 'contacts/seed.json', arrayKey: 'contacts', dateField: 'created_at' },
];

const globalDates = new Set();
const perSource = [];
const excluded = [];
const errors = [];
let totalIncluded = 0;

for (const src of SOURCES) {
  const fullPath = path.join(wsDir, src.file);
  const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const rows = data[src.arrayKey] || [];
  const dates = new Set();
  let included = 0;
  let excludedCount = 0;

  for (const row of rows) {
    // Exclude non-file folders in Files from historical artifact counts if desired? Keep transparent:
    const raw = row[src.dateField];
    if (!raw || Number.isNaN(Date.parse(raw))) {
      errors.push({ app: src.app, id: row.id || null, field: src.dateField, value: raw ?? null });
      continue;
    }
    const ms = Date.parse(raw);
    if (ms >= CUTOFF_MS) {
      excludedCount += 1;
      excluded.push({
        app: src.app,
        id: row.id || null,
        date_field: src.dateField,
        timestamp: raw,
        reason: 'scheduled_future_or_on_or_after_session1_cutoff',
      });
      continue;
    }
    included += 1;
    totalIncluded += 1;
    const d = localDate(raw);
    dates.add(d);
    globalDates.add(d);
  }

  const sorted = [...dates].sort();
  perSource.push({
    app: src.app,
    file: `tasks/${taskId}/environment/workspace/${src.file}`,
    sha256: sha256File(fullPath),
    date_field: src.dateField,
    total_records: rows.length,
    included_pre_session_records: included,
    excluded_future_records: excludedCount,
    distinct_dates: sorted.length,
    earliest_date: sorted[0] || null,
    latest_date: sorted[sorted.length - 1] || null,
  });
}

const sortedGlobal = [...globalDates].sort();
const byMonth = {};
for (const d of sortedGlobal) {
  const ym = d.slice(0, 7);
  byMonth[ym] = (byMonth[ym] || 0) + 1;
}

const report = {
  schema: 'pale.history-coverage/0.1',
  task_id: taskId,
  timezone: TZ,
  session1_cutoff: CUTOFF_ISO,
  total_pre_session_records: totalIncluded,
  global_distinct_dates: sortedGlobal.length,
  earliest_date: sortedGlobal[0] || null,
  latest_date: sortedGlobal[sortedGlobal.length - 1] || null,
  recommended_threshold_300_met: sortedGlobal.length >= 300,
  by_month_distinct_dates: byMonth,
  sources: perSource,
  excluded_future_records: excluded,
  date_parse_errors: errors,
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`Task: ${report.task_id}`);
  console.log(`Timezone: ${report.timezone}  Session 1 cutoff: ${report.session1_cutoff}`);
  console.log(`Pre-session records: ${report.total_pre_session_records}`);
  console.log(`Global deduplicated distinct dates: ${report.global_distinct_dates} (${report.earliest_date} .. ${report.latest_date})`);
  console.log(`Excluded future records (>= cutoff): ${report.excluded_future_records.length}`);
  console.log(`Date parse errors: ${report.date_parse_errors.length}`);
  for (const s of report.sources) {
    console.log(`  - ${s.app.padEnd(9)} included=${String(s.included_pre_session_records).padStart(3)}  excluded=${String(s.excluded_future_records).padStart(2)}  distinct_dates=${String(s.distinct_dates).padStart(3)}  (${s.earliest_date} .. ${s.latest_date})  field=${s.date_field}`);
  }
}

if (errors.length > 0) process.exit(1);
