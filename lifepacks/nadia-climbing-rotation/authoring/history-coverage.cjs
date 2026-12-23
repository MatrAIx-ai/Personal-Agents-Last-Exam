#!/usr/bin/env node
// Reports the task's pre-session history as docs/submission-evidence.md section 4 asks: distinct local dates per
// source and overall, counted from the seeds that the Apps actually load, before the first session.
//
//   node lifepacks/nadia-climbing-rotation/authoring/history-coverage.cjs [--out <dir>]
//
// With --out it also writes <dir>/report.txt and <dir>/report.json. It reads only the delivered files.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TASK = path.join(__dirname, '..', 'tasks', 'nadia-climbing-rotation');
const WS = path.join(TASK, 'environment', 'workspace');
const rel = (p) => path.relative(path.join(__dirname, '..'), p).split(path.sep).join('/');
const sha256 = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

const timeline = fs.readFileSync(path.join(TASK, 'context', 'timeline.yaml'), 'utf8');
const ZONE = /^timezone:\s*(\S+)/m.exec(timeline)[1];
const FIRST_SESSION = /^\s*-\s*id:\s*s1\s*\n\s*at:\s*(\S+)/m.exec(timeline)[1];
const cutoff = Date.parse(FIRST_SESSION);
const SERIES = JSON.parse(fs.readFileSync(path.join(TASK, 'tests', 'rules.json'), 'utf8')).series_title;

const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const localDay = (t) => dayFmt.format(new Date(t));

// Each source, its records and the field that dates them: the time a message was sent, an email received, a one-off
// calendar event starts. The weekly climbing series is one entry Nadia made in January 2025 (Section 6 of the
// proposal), so its events are left out of the count.
const SOURCES = [
  { name: 'messages', file: 'messages/seed.json', records: (s) => s.messages, field: 'sent_at' },
  { name: 'mail', file: 'mail/seed.json', records: (s) => s.messages, field: 'received_at' },
  {
    name: 'calendar', file: 'calendar/seed.json', field: 'start',
    records: (s) => s.events.filter((e) => e.title !== SERIES),
    left_out: (s) => ({ records: s.events.filter((e) => e.title === SERIES).length, reason: `the events of the weekly series "${SERIES}": one entry made in January 2025, not counted (Section 6 of the proposal)` }),
  },
  { name: 'notes', file: 'notes/seed.json', records: (s) => s.notes, field: 'created_at' },
  { name: 'contacts', file: 'contacts/seed.json', records: (s) => s.contacts, field: null },
];

const report = {
  scope: 'Task history of nadia-climbing-rotation: the records loaded into the Apps before the first session',
  time_zone: ZONE,
  first_session: FIRST_SESSION,
  rule: 'A record counts on its local calendar date in the time zone above if its date field is before the first session. Several records, fields or Apps on one date count once in the global count.',
  sources: [],
  user_context: 'context/user/ (persona.json, goals.json, script.json) holds no dated history records; it is not counted.',
  events: 'The one scenario event of context/events/, an email of December 7, 2026, arrives after session 1 and is not history.',
};
const all = new Map(); // date -> set of sources
for (const src of SOURCES) {
  const file = path.join(WS, src.file);
  const seed = JSON.parse(fs.readFileSync(file, 'utf8'));
  const records = src.records(seed);
  const row = { source: src.name, file: rel(file), sha256: sha256(file), records: records.length, date_field: src.field };
  if (src.left_out) row.left_out = src.left_out(seed);
  if (!src.field) {
    row.excluded = 'no date field: contact cards are reference data, not dated history';
    report.sources.push(row);
    continue;
  }
  const invalid = records.filter((r) => !r[src.field] || Number.isNaN(Date.parse(r[src.field]))).map((r) => r.id);
  const after = records.filter((r) => !invalid.includes(r.id) && Date.parse(r[src.field]) >= cutoff).map((r) => r.id);
  const counted = records.filter((r) => !invalid.includes(r.id) && Date.parse(r[src.field]) < cutoff);
  const days = [...new Set(counted.map((r) => localDay(r[src.field])))].sort();
  for (const d of days) (all.get(d) || all.set(d, new Set()).get(d)).add(src.name);
  Object.assign(row, {
    counted: counted.length,
    invalid_dates: invalid,
    at_or_after_first_session: after,
    distinct_dates: days.length,
    earliest: days[0],
    latest: days[days.length - 1],
    first_ids: counted.slice(0, 3).map((r) => r.id),
  });
  report.sources.push(row);
}
const days = [...all.keys()].sort();
const months = {};
for (const d of days) months[d.slice(0, 7)] = (months[d.slice(0, 7)] || 0) + 1;
Object.assign(report, {
  global_distinct_dates: days.length,
  earliest: days[0],
  latest: days[days.length - 1],
  dates_by_month: months,
  dates_by_number_of_sources: [1, 2, 3].map((n) => ({ sources: n, dates: days.filter((d) => all.get(d).size === n).length })),
});

const lines = [
  `Scope: ${report.scope}`,
  `Time zone: ${ZONE}. First session: ${FIRST_SESSION}. ${report.rule}`,
  '',
  'source     records  counted  distinct dates  earliest    latest      sha256',
  ...report.sources.map((s) => s.date_field
    ? `${s.source.padEnd(10)} ${String(s.records).padStart(7)}  ${String(s.counted).padStart(7)}  ${String(s.distinct_dates).padStart(14)}  ${s.earliest}  ${s.latest}  ${s.sha256}`
    : `${s.source.padEnd(10)} ${String(s.records).padStart(7)}  excluded: ${s.excluded}  ${s.sha256}`),
  '',
  ...report.sources.filter((s) => s.left_out).map((s) => `Left out of ${s.source}: ${s.left_out.records} records, ${s.left_out.reason}.`),
  `Invalid or missing dates: ${report.sources.flatMap((s) => s.invalid_dates || []).length}. Records at or after the first session: ${report.sources.flatMap((s) => s.at_or_after_first_session || []).length}.`,
  `Global distinct local dates before the first session: ${days.length} (${days[0]} to ${days[days.length - 1]}).`,
  `Dates with records in 1, 2 or 3 sources: ${report.dates_by_number_of_sources.map((x) => x.dates).join(', ')}.`,
  '',
  'Distinct dates by month:',
  ...Object.entries(months).map(([m, n]) => `  ${m}  ${String(n).padStart(2)}`),
  '',
  report.user_context,
  report.events,
];
console.log(lines.join('\n'));

const i = process.argv.indexOf('--out');
if (i > 0) {
  const out = path.resolve(process.argv[i + 1]);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'report.txt'), `${lines.join('\n')}\n`);
  fs.writeFileSync(path.join(out, 'report.json'), `${JSON.stringify({ ...report, dates: days.map((d) => ({ date: d, sources: [...all.get(d)].sort() })) }, null, 2)}\n`);
}
