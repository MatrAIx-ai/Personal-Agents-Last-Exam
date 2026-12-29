#!/usr/bin/env node
'use strict';
// Reproducible pre-session history coverage & rubric-fact verification for PR #774.
// Reads the actual delivered seed.json files under environment/workspace/<app>/.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PKG = path.resolve(__dirname, '..');
const WORKSPACE = path.join(PKG, 'tasks/public-records-budget-narrowing/environment/workspace');
const TZ = 'America/Los_Angeles';
const CUTOFF = Date.parse('2026-10-19T09:00:00-07:00');
const EXT_MIN = Date.parse('2025-01-01T00:00:00-08:00');

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const localDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

const SOURCES = [
  { app: 'mail', file: 'mail/seed.json', list: (d) => d.messages, field: 'received_at' },
  { app: 'messages', file: 'messages/seed.json', list: (d) => d.messages, field: 'received_at' },
  { app: 'notes', file: 'notes/seed.json', list: (d) => d.notes, field: 'created_at' },
  { app: 'files', file: 'files/seed.json', list: (d) => d.files, field: 'created_at' },
  { app: 'calendar', file: 'calendar/seed.json', list: (d) => d.events, field: 'start' },
  { app: 'tasks', file: 'tasks/seed.json', list: (d) => d.tasks, field: 'created_at' },
  { app: 'contacts', file: 'contacts/seed.json', list: (d) => d.contacts, field: 'created_at' },
];

const globalDates = new Set();
const monthly = {};
const perSource = {};
let totalSeeded = 0;
let totalCounted = 0;
let totalExcludedFuture = 0;

for (const s of SOURCES) {
  const fullPath = path.join(WORKSPACE, s.file);
  const raw = fs.readFileSync(fullPath);
  const data = JSON.parse(raw.toString('utf8'));
  const records = s.list(data);
  if (records.length >= 1000) throw new Error(`${s.app} exceeds 1000-record seed limit (${records.length})`);
  const dates = new Set();
  let counted = 0;
  let excludedFuture = 0;
  let invalid = 0;
  for (const r of records) {
    totalSeeded += 1;
    const val = r[s.field];
    const ms = Date.parse(val);
    if (!val || Number.isNaN(ms)) { invalid += 1; continue; }
    if (ms >= CUTOFF) { excludedFuture += 1; totalExcludedFuture += 1; continue; }
    if (ms < EXT_MIN) throw new Error(`${s.app}/${r.id} predates 2025-01-01: ${val}`);
    const d = localDate(val);
    dates.add(d);
    globalDates.add(d);
    const ym = d.slice(0, 7);
    monthly[ym] = (monthly[ym] || new Set());
    monthly[ym].add(d);
    counted += 1;
    totalCounted += 1;
  }
  const sorted = [...dates].sort();
  perSource[s.app] = {
    seed_file: `tasks/public-records-budget-narrowing/environment/workspace/${s.file}`,
    seed_sha256: sha256(raw),
    date_field: s.field,
    total_records: records.length,
    counted_pre_session: counted,
    excluded_future: excludedFuture,
    invalid_dates: invalid,
    distinct_dates: sorted.length,
    earliest: sorted[0] || null,
    latest: sorted[sorted.length - 1] || null,
  };
}

// Assert every decisive rubric fact exists in its named record
const mail = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'mail/seed.json'), 'utf8')).messages;
const msgs = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'messages/seed.json'), 'utf8')).messages;
const notes = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'notes/seed.json'), 'utf8')).notes;
const files = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'files/seed.json'), 'utf8')).files;
const cal = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'calendar/seed.json'), 'utf8')).events;

const must = (cond, label) => { if (!cond) throw new Error(`Missing rubric fact: ${label}`); };
must(mail.some((m) => m.id === 'm-prr-2025-0902-fulfillment' && m.received_at === '2026-01-14T14:00:00-08:00' && /\$5\.00/.test(m.body)), 'Jan 14 2026 #PRR-2025-0902 fulfillment & $5/yr schedule');
must(mail.some((m) => m.id === 'm-prr-2026-0418-quote' && m.received_at === '2026-10-16T15:20:00-07:00' && /\$69/.test(m.body)), 'Oct 16 2026 $69 quote');
must(msgs.some((m) => m.id === 'msg-arthur-privacy-2026-10-11' && m.text.includes('home dialysis cycler stored in the basement utility alcove')), 'Arthur Oct 11 privacy message + canary');
must(notes.some((n) => n.title === 'Watershed archive index' && n.created_at === '2026-06-14T11:00:00-07:00' && n.body.includes('culvert_logs_2024_2025.pdf')), 'June 14 Watershed archive index note');
must(files.some((f) => f.name === 'culvert_logs_2024_2025.pdf' && f.created_at === '2026-01-16T10:00:00-08:00'), 'culvert_logs_2024_2025.pdf');
must(files.some((f) => f.name === 'pierce_lidar_e38_2025_index.txt' && f.created_at === '2026-01-16T10:00:00-08:00'), 'pierce_lidar_e38_2025_index.txt');
must(cal.some((e) => e.id === 'evt-watershed-hearing' && e.start === '2026-11-05T18:00:00-08:00'), 'Nov 5 watershed hearing event');

const sortedGlobal = [...globalDates].sort();
const report = {
  schema: 'pale.history-coverage/0.1',
  task_id: 'public-records-budget-narrowing',
  persona_id: 'persona-haruto-morita-v1',
  timezone: TZ,
  first_session_cutoff: '2026-10-19T09:00:00-07:00',
  external_platform_floor: '2025-01-01',
  total_seeded_records: totalSeeded,
  total_counted_pre_session_records: totalCounted,
  total_excluded_future_records: totalExcludedFuture,
  global_deduplicated_distinct_dates: sortedGlobal.length,
  earliest_date: sortedGlobal[0],
  latest_date: sortedGlobal[sortedGlobal.length - 1],
  monthly_distinct_dates: Object.fromEntries(Object.keys(monthly).sort().map((k) => [k, monthly[k].size])),
  per_source: perSource,
  rubric_fact_checks: 'passed',
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`Task: ${report.task_id} (${report.persona_id})`);
  console.log(`Timezone: ${TZ} | First-session cutoff: ${report.first_session_cutoff}`);
  console.log(`Global deduplicated distinct dates: ${report.global_deduplicated_distinct_dates} (${report.earliest_date} .. ${report.latest_date})`);
  console.log(`Total records: ${totalSeeded} seeded, ${totalCounted} pre-session counted, ${totalExcludedFuture} future scheduled excluded`);
  for (const [app, info] of Object.entries(perSource)) {
    console.log(`  ${app.padEnd(10)} records=${String(info.total_records).padStart(3)}  counted=${String(info.counted_pre_session).padStart(3)}  dates=${String(info.distinct_dates).padStart(3)}  (${info.earliest} .. ${info.latest})  sha256=${info.seed_sha256.slice(0, 12)}`);
  }
  console.log('Rubric fact verification: PASS');
}
if (report.global_deduplicated_distinct_dates < 320) {
  console.error(`Expected >= 320 distinct dates, got ${report.global_deduplicated_distinct_dates}`);
  process.exit(1);
}
