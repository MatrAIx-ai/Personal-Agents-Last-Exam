'use strict';
// Counts the days with history before session 1, over the records that the Apps load.
// Usage (from the repository root): node lifepacks/<package>/authoring/history-coverage.cjs [OUT.json]
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const TASK_ID = 'hannah-when-the-concert-starts';
const PACKAGE = path.resolve(__dirname, '..');
const WORKSPACE = path.join(PACKAGE, 'tasks', TASK_ID, 'environment/workspace');
const TIMEZONE = 'Europe/London';
const CUTOFF = '2027-02-10T08:20:00+00:00';
const SOURCES = [
  { app: 'messages', list: 'messages', field: 'sent_at' },
  { app: 'notes', list: 'notes', field: 'created_at' },
  { app: 'calendar', list: 'events', field: 'start' },
];
const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const localDate = (iso) => parts.format(new Date(iso));

const byDate = {};
const sources = SOURCES.map(({ app, list, field }) => {
  const file = path.join(WORKSPACE, app, 'seed.json'); const bytes = fs.readFileSync(file);
  const records = JSON.parse(bytes)[list]; const before = []; const after = []; const invalid = [];
  for (const r of records) (Number.isNaN(Date.parse(r[field])) ? invalid : Date.parse(r[field]) < Date.parse(CUTOFF) ? before : after).push(r);
  for (const r of before) (byDate[localDate(r[field])] ||= []).push(r.id);
  return {
    app, file: path.relative(PACKAGE, file), sha256: crypto.createHash('sha256').update(bytes).digest('hex'), date_field: field, records: records.length,
    before_session_1: before.length, after_cutoff_not_counted: after.map((r) => r.id), invalid_dates: invalid.map((r) => r.id), distinct_dates: new Set(before.map((r) => localDate(r[field]))).size,
  };
});
const dates = Object.keys(byDate).sort();
const months = {};
for (const d of dates) months[d.slice(0, 7)] = (months[d.slice(0, 7)] || 0) + 1;
const gaps = dates.slice(1).map((d, i) => (Date.parse(d) - Date.parse(dates[i])) / 864e5);
const report = {
  schema: 'pale.history-coverage/0.1', task_id: TASK_ID, scope: 'Task history before session 1, over the records in environment/workspace', timezone: TIMEZONE, cutoff: CUTOFF,
  method: 'Each record is dated by its date field, turned into a local date. A date counts once, whatever the number of records or Apps.',
  origin: 'Synthetic. authoring/generate-history.cjs (seed 789) sets dates, times and senders; the texts are in authoring/history/.',
  sources, not_counted: 'Contacts (7 records) carry no date of an event. Calendar entries after the cutoff are listed under after_cutoff_not_counted.',
  distinct_dates: dates.length, earliest: dates[0], latest: dates.at(-1), longest_gap_days: Math.max(...gaps), distinct_dates_by_month: months, records_by_date: Object.fromEntries(dates.map((d) => [d, byDate[d]])),
};
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(report, null, 1) + '\n');
console.log(`${dates.length} distinct dates (${TIMEZONE}) before ${CUTOFF}, ${dates[0]} to ${dates.at(-1)}, longest gap ${Math.max(...gaps)} days`);
for (const s of sources) console.log(`  ${s.app}: ${s.before_session_1} of ${s.records} records, ${s.distinct_dates} dates`);
