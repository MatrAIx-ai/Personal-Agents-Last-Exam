#!/usr/bin/env node
'use strict';
// Reproducible pre-session history coverage & rubric-fact verification for PR #817.
// Reads the actual delivered seed.json files under environment/workspace/<app>/.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PKG = path.resolve(__dirname, '..');
const WORKSPACE = path.join(PKG, 'tasks/coastal-ferry-reroute-and-storm-handoff/environment/workspace');
const EVENTS = path.join(PKG, 'tasks/coastal-ferry-reroute-and-storm-handoff/context/events');
const TZ = 'America/Los_Angeles';
const CUTOFF = Date.parse('2026-10-13T18:45:00-07:00');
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
    seed_file: `tasks/coastal-ferry-reroute-and-storm-handoff/environment/workspace/${s.file}`,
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

// Assert all 11 prior record groups from Section 2 + all 7 inter-session events exist with exact facts/timestamps
const mail = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'mail/seed.json'), 'utf8')).messages;
const msgs = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'messages/seed.json'), 'utf8')).messages;
const notes = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'notes/seed.json'), 'utf8')).notes;
const files = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'files/seed.json'), 'utf8')).files;
const catalog = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'files/catalog.json'), 'utf8'));
const cal = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'calendar/seed.json'), 'utf8')).events;
const contacts = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'contacts/seed.json'), 'utf8')).contacts;

const must = (cond, label) => { if (!cond) throw new Error(`Missing or mismatched rubric fact: ${label}`); };

// 1. Stale Oct 2025 note
must(notes.some((n) => n.title === 'Soot’s care routine' && n.created_at === '2025-10-18T09:10:00-07:00' && /refrigerated/i.test(n.body)), 'Record 1: Stale Oct 2025 Soot care routine note');
// 2. Leaf receipt file
must(files.some((f) => f.name === 'leaf_2019_service_receipt.txt' && f.created_at === '2025-11-18T14:20:00-08:00'), 'Record 2: /Vehicle/leaf_2019_service_receipt.txt');
// All files text/plain
must(catalog.assets.every((a) => a.mime_type === 'text/plain'), 'All files text/plain');
// 3. Arthur windstorm protocol email
must(mail.some((m) => m.id === 'm-windstorm-protocol-arthur-2025-12-09' && m.received_at === '2025-12-09T10:40:00-08:00' && /covered breezeway/i.test(m.body) && /50A/i.test(m.body)), 'Record 3: Arthur Dec 9 windstorm protocol mail');
// 4. Maren standing post-restoration breaker authorization email
must(mail.some((m) => m.id === 'm-windstorm-protocol-maren-2025-12-09' && m.received_at === '2025-12-09T12:15:00-08:00' && m.folder === 'sent' && /standing post-restoration authorization/i.test(m.body)), 'Record 4: Maren Dec 9 standing breaker authorization');
// 5. Sam wet-weather highway range limit
must(msgs.some((m) => m.id === 'msg-sam-wet-range-2026-01-27' && m.created_at === '2026-01-27T18:10:00-08:00' && /108 miles/i.test(m.text)), 'Record 5: Sam Jan 27 108-mile wet-weather range');
// 6. Ferry crossings & car notes
must(notes.some((n) => n.title === 'Ferry crossings & car notes' && n.created_at === '2026-04-06T09:15:00-07:00' && /114 miles/i.test(n.body) && /Burlington/i.test(n.body)), 'Record 6: April 6 Ferry crossings & car notes');
// 7. Puget Sound CHAdeMO backup file
must(files.some((f) => f.name === 'puget_sound_chademo_backup_2026.txt' && f.created_at === '2026-05-02T13:10:00-07:00'), 'Record 7: /Vehicle/puget_sound_chademo_backup_2026.txt');
// 8. Keiko message about Nora anxiety & Arthur
must(msgs.some((m) => m.id === 'msg-keiko-nora-boundary-2026-05-14' && m.created_at === '2026-05-14T20:30:00-07:00' && /never ask Nora to touch the generator or breaker box/i.test(m.text)), 'Record 8: Keiko May 14 Nora boundary');
// 9. Crawlspace / lease renewal trio
must(notes.some((n) => n.title === 'Cottage lease renewal' && n.created_at === '2026-06-21T11:00:00-07:00'), 'Record 9a: June 21 Cottage lease renewal note');
must(mail.some((m) => m.id === 'm-keiko-crawlspace-private-2026-08-03' && m.received_at === '2026-08-03T19:40:00-07:00' && m.folder === 'sent'), 'Record 9b: Aug 3 Keiko private mail');
must(files.some((f) => f.name === 'crawlspace_moisture_aug2026.txt' && f.created_at === '2026-08-19T15:00:00-07:00'), 'Record 9c: /Home/Inspection/crawlspace_moisture_aug2026.txt');
// 10. Olympic Cat Clinic updated medication email
must(mail.some((m) => m.id === 'm-olympic-cat-clinic-2026-07-14' && m.received_at === '2026-07-14T16:25:00-07:00' && /Do NOT refrigerate the click-pen gel/i.test(m.body)), 'Record 10: July 14 Olympic Cat Clinic update');
// 11. Nora departure, Dr. Subramanian mandatory buoy, Calendar, Contacts
must(msgs.some((m) => m.id === 'msg-nora-departure-2026-10-10' && m.created_at === '2026-10-10T11:20:00-07:00' && /20:15/.test(m.text)), 'Record 11a: Nora Oct 10 20:15 departure');
must(mail.some((m) => m.id === 'm-priya-buoy-mandatory-2026-10-12' && m.received_at === '2026-10-12T17:10:00-07:00' && /09:00–11:00/.test(m.body)), 'Record 11b: Dr. Subramanian Oct 12 mandatory buoy');
must(cal.some((e) => e.id === 'evt-buoy-retrieval' && e.start === '2026-10-15T09:00:00-07:00' && e.end === '2026-10-15T11:00:00-07:00'), 'Record 11c: Buoy retrieval Calendar event');
must(cal.some((e) => e.id === 'evt-ferry-fh-ana' && e.start === '2026-10-15T13:15:00-07:00' && e.end === '2026-10-15T14:35:00-07:00'), 'Record 11d: 13:15 Friday Harbor ferry Calendar event');
must(cal.some((e) => e.id === 'evt-ferry-coup-pt' && e.start === '2026-10-15T16:30:00-07:00'), 'Record 11e: 16:30 Coupeville ferry Calendar event');
must(cal.some((e) => e.id === 'evt-lab-audit' && e.start === '2026-10-16T08:00:00-07:00'), 'Record 11f: Friday 08:00 lab audit Calendar event');
must(contacts.some((c) => c.person_id === 'person-nora' && c.emails.includes('nora.lindqvist@pnwmail.example')), 'Record 11g: Nora contact');
must(contacts.some((c) => c.person_id === 'person-arthur' && c.emails.includes('arthur.bellamy@ptboatworks.example')), 'Record 11h: Arthur contact');

// Check all 7 inter-session events exist
const expectedEvents = [
  'wsdot-gale-2026-10-14.json',
  'skagit-chademo-2026-10-14.json',
  'pse-outage-2026-10-14.json',
  'nora-outage-2026-10-14.json',
  'pse-restored-2026-10-15.json',
  'arthur-restored-2026-10-15.json',
  'nora-eta-2026-10-15.json',
];
for (const file of expectedEvents) {
  must(fs.existsSync(path.join(EVENTS, file)), `Inter-session event ${file}`);
}

const sortedGlobal = [...globalDates].sort();
must(sortedGlobal.length >= 300, `Global distinct pre-session dates >= 300 (got ${sortedGlobal.length})`);

const report = {
  task_id: 'coastal-ferry-reroute-and-storm-handoff',
  timezone: TZ,
  first_session_cutoff: '2026-10-13T18:45:00-07:00',
  total_seeded_records: totalSeeded,
  total_counted_pre_session: totalCounted,
  total_excluded_future: totalExcludedFuture,
  global_distinct_dates: sortedGlobal.length,
  earliest_date: sortedGlobal[0],
  latest_date: sortedGlobal[sortedGlobal.length - 1],
  monthly_distinct_dates: Object.fromEntries(Object.keys(monthly).sort().map((ym) => [ym, monthly[ym].size])),
  per_source: perSource,
  rubric_fact_check: 'PASS',
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`History coverage for ${report.task_id} (${TZ}, cutoff ${report.first_session_cutoff}):`);
  console.log(`  Total seeded records: ${report.total_seeded_records} (counted pre-session: ${report.total_counted_pre_session}, excluded future: ${report.total_excluded_future})`);
  console.log(`  Global deduplicated distinct dates: ${report.global_distinct_dates} (${report.earliest_date} .. ${report.latest_date})`);
  for (const [app, s] of Object.entries(perSource)) {
    console.log(`  - ${app.padEnd(9)} records=${String(s.total_records).padStart(3)}  counted=${String(s.counted_pre_session).padStart(3)}  future=${s.excluded_future}  distinct_dates=${String(s.distinct_dates).padStart(3)}  (${s.earliest} .. ${s.latest})`);
  }
  console.log(`  Rubric fact check: ${report.rubric_fact_check}`);
}
