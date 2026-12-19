'use strict';
// Counts the history that the task loads before session 1, from the delivered App records.
//   node lifepacks/imogen-rmv-date/demo/imogen-rmv-appointment-day-first-date/evidence/history-coverage.cjs [--write]
// Prints the report. With --write it also saves it as history-coverage.json next to this file.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const TZ = 'America/New_York';
const CUTOFF = '2027-03-16T07:40:00-04:00'; // session 1
const workspace = path.resolve(__dirname, '../../../tasks/imogen-rmv-appointment-day-first-date/environment/workspace');
const local = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const sources = [
  { app: 'messages', file: 'messages/seed.json', records: 'messages', date_field: 'sent_at' },
  { app: 'calendar', file: 'calendar/seed.json', records: 'events', date_field: 'start' },
  { app: 'notes', file: 'notes/seed.json', records: 'notes', date_field: 'created_at' },
];
const all = new Set();
const months = {};
const report = {
  scope: 'App records of the starting workspace that are dated before session 1. The message delivered between the sessions and everything the agent writes are not in these files.',
  timezone: TZ, cutoff: CUTOFF,
  method: 'Each record counts on the local date of its date field. A date counts once, whatever the number of records or Apps.',
  origin: 'All records are invented for this task. None are copied from real accounts.',
  sources: sources.map((s) => {
    const raw = fs.readFileSync(path.join(workspace, s.file));
    const rows = JSON.parse(raw)[s.records];
    const invalid = rows.filter((r) => Number.isNaN(Date.parse(r[s.date_field])));
    const used = rows.filter((r) => Date.parse(r[s.date_field]) < Date.parse(CUTOFF));
    const dates = new Set(used.map((r) => local.format(new Date(r[s.date_field]))));
    for (const d of dates) { all.add(d); (months[d.slice(0, 7)] ||= new Set()).add(d); }
    return { app: s.app, file: `environment/workspace/${s.file}`, sha256: crypto.createHash('sha256').update(raw).digest('hex'), date_field: s.date_field,
      records: rows.length, before_session_1: used.length, after_cutoff_not_counted: rows.length - used.length - invalid.length, invalid_dates: invalid.length, distinct_dates: dates.size };
  }),
};
const sorted = [...all].sort();
Object.assign(report, {
  not_counted: 'Contacts (17 records) have no date of their own.',
  distinct_dates: sorted.length, earliest: sorted[0], latest: sorted[sorted.length - 1],
  distinct_dates_by_month: Object.fromEntries(Object.entries(months).sort().map(([m, d]) => [m, d.size])),
});
const text = `${JSON.stringify(report, null, 2)}\n`;
process.stdout.write(text);
if (process.argv.includes('--write')) fs.writeFileSync(path.join(__dirname, 'history-coverage.json'), text);
