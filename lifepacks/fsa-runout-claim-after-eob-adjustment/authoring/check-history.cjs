#!/usr/bin/env node
'use strict';
// Reproducible pre-session history coverage & rubric-fact verification for PR #778.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PKG = path.resolve(__dirname, '..');
const WORKSPACE = path.join(PKG, 'tasks/fsa-runout-claim-after-eob-adjustment/environment/workspace');
const TZ = 'America/Chicago';
const CUTOFF = Date.parse('2026-03-09T09:00:00-05:00');
const EXT_MIN = Date.parse('2025-01-01T00:00:00-06:00');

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
    seed_file: `tasks/fsa-runout-claim-after-eob-adjustment/environment/workspace/${s.file}`,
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

// Verify all decisive rubric facts exist in named records
const mail = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'mail/seed.json'), 'utf8')).messages;
const msgs = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'messages/seed.json'), 'utf8')).messages;
const notes = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'notes/seed.json'), 'utf8')).notes;
const files = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'files/seed.json'), 'utf8')).files;
const cal = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'calendar/seed.json'), 'utf8')).events;
const tasks = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'tasks/seed.json'), 'utf8')).tasks;

const must = (cond, label) => { if (!cond) throw new Error(`Missing rubric fact: ${label}`); };
must(mail.some((m) => m.id === 'm-northstar-rules-2025-11-18' && m.received_at === '2025-11-18T10:00:00-06:00'), 'NorthStar Nov 18 rules');
must(mail.some((m) => m.id === 'm-elena-2025-12-04' && m.received_at === '2025-12-04T14:30:00-06:00'), 'Elena Brooks Dec 4 HSA/cosmetic rules');
must(mail.some((m) => m.id === 'm-northstar-stmt-2026-01-12' && /\$420\.00/.test(m.body)), 'Jan 12 $420 statement');
must(msgs.some((m) => m.id === 'msg-hana-vision-2025-10-03' && /\$210\.00/.test(m.text)), 'Hana Oct 3 vision reimbursement text');
must(notes.some((n) => n.title === '2025 FSA & HSA rules' && n.created_at === '2026-01-15T18:00:00-06:00'), 'Jan 15 2025 FSA & HSA rules note');
for (const fname of [
  'R1_Optometry_2025-09-14.txt', 'R2_PhysicalTherapy_2025-11-22.txt', 'R3_Podiatry_Orthotics_2025-12-19.txt',
  'R4_Dermatology_2026-01-08.txt', 'R5_BehavioralHealth_Superbill_2025-10-28.txt', 'Therapy_Notes_2025-10-28.txt',
]) must(files.some((f) => f.name === fname), `File ${fname}`);
must(cal.some((e) => e.id === 'evt-fsa-runout-cutoff' && e.end === '2026-03-15T23:59:00-05:00'), 'March 15 cutoff calendar event');
must(tasks.some((t) => t.id === 'task-fsa-runout-claim' && t.title === 'File 2025 NorthStar FSA run-out claim ($420)'), 'FSA run-out task');

const sortedGlobal = [...globalDates].sort();
const report = {
  schema: 'pale.history-coverage/0.1',
  task_id: 'fsa-runout-claim-after-eob-adjustment',
  persona_id: 'persona-nabil-farouk-v1',
  timezone: TZ,
  first_session_cutoff: '2026-03-09T09:00:00-05:00',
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
