#!/usr/bin/env node
'use strict';
// Counts the distinct dates of Corinne's history before the first session, from the records a run loads.
//
//   node lifepacks/rain-date-moves-the-fireworks/authoring/history-dates.cjs            print the report
//   node lifepacks/rain-date-moves-the-fireworks/authoring/history-dates.cjs --write    also write it to demo/rain-date-moves-the-fireworks/evidence/history/
//
// Counting rule, as planned in the proposal: one time zone (America/New_York); each record counts on its own sent,
// received or created date, and a Calendar entry on the day it takes place; several records on one date count once;
// the first session is the cutoff, so nothing at or after it is counted.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const TASK_ID = 'rain-date-moves-the-fireworks';
const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks', TASK_ID);
const OUT = path.join(PACKAGE, 'demo', TASK_ID, 'evidence/history');
const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));
const TZ = rules.timezone;
const CUTOFF = rules.start;
const ME = rules.user_address;
const HISTORY_FROM = '2025-01-01';

const file = (app) => (app === 'history' ? `tasks/${TASK_ID}/context/user/history.json` : `tasks/${TASK_ID}/environment/workspace/${app}/seed.json`);
const load = (app) => {
  const bytes = fs.readFileSync(path.join(PACKAGE, file(app)));
  return { data: JSON.parse(bytes), sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
};
const localDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

// Each source: where its records are, which field dates a record, and a line of content to show.
// Her own notes and her conversations with the agent are text-only history. They have no earliest-date restriction;
// Mail, Messages and Calendar do. Each conversation counts on the day it took place; the monthly note that holds it
// counts on the day the note was made.
const SOURCES = [
  { name: 'Mail', app: 'mail', external: true, records: (d) => d.messages, field: 'sent_at for mail she sent, received_at for mail she received', at: (r) => (String(r.from).toLowerCase() === ME ? (r.sent_at || r.received_at) : r.received_at), show: (r) => `${r.from} | ${r.subject}` },
  { name: 'Messages', app: 'messages', external: true, records: (d) => d.messages, field: 'sent_at', at: (r) => r.sent_at, show: (r) => `${r.conversation_id} | ${r.text}` },
  { name: 'Calendar', app: 'calendar', external: true, records: (d) => d.events, field: 'start (the day the entry takes place)', at: (r) => r.start, show: (r) => `${r.title}${r.status === 'cancelled' ? ' (cancelled)' : ''}` },
  { name: 'Notes', app: 'notes', external: false, records: (d) => d.notes, field: 'created_at', at: (r) => r.created_at, show: (r) => r.title },
  { name: 'Conversations', app: 'history', external: false, records: (d) => d.conversations, field: 'at (when the conversation with the agent began)', at: (r) => r.at, show: (r) => `${r.record}, entry ${r.entry} | ${r.turns[0].text}` },
];

const all = new Set();
const months = {};
const older = [];
const report = { schema: 'pale.history-dates/0.1', task_id: TASK_ID, scope: 'Task history: the records loaded into the Apps at the start of the task, before the first session', timezone: TZ, cutoff: CUTOFF, sources: [], exclusions: [] };
for (const source of SOURCES) {
  const { data, sha256 } = load(source.app);
  const records = source.records(data);
  const dates = new Set();
  const invalid = [];
  const future = [];
  const counted = [];
  for (const r of records) {
    const at = source.at(r);
    if (!at || Number.isNaN(Date.parse(at))) { invalid.push(r.id); continue; }
    if (Date.parse(at) >= Date.parse(CUTOFF)) { future.push(r.id); continue; }
    const date = localDate(at);
    dates.add(date);
    all.add(date);
    counted.push({ id: r.id, date, text: source.show(r) });
    if (date < HISTORY_FROM) older.push({ source: source.name, id: r.id, date, text: source.show(r), external: source.external });
    const month = date.slice(0, 7);
    months[month] = months[month] || { all: new Set() };
    months[month][source.name] = months[month][source.name] || new Set();
    months[month][source.name].add(date);
    months[month].all.add(date);
  }
  counted.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));
  const sorted = [...dates].sort();
  // Representative content: the first record, the last, and three spread between them.
  const pick = [0, 0.25, 0.5, 0.75, 1].map((f) => counted[Math.min(counted.length - 1, Math.floor(f * (counted.length - 1)))]);
  // The conversation of 22 June 2025 is shown as well, since the task turns on one turn of it.
  if (source.app === 'history') { const her = counted.find((r) => r.date === rules.her_words.date); if (her && !pick.includes(her)) pick.splice(2, 0, her); }
  report.sources.push({
    source: source.name, file: file(source.app), sha256, date_field: source.field,
    records_in_file: records.length, records_counted: counted.length, distinct_dates: dates.size, earliest: sorted[0], latest: sorted[sorted.length - 1],
    missing_or_invalid_dates: invalid, at_or_after_cutoff: future.length,
    representative_records: pick,
  });
  if (future.length) report.exclusions.push({ source: source.name, records: future.length, reason: 'Dated at or after the first session. They are scheduled entries, not history.', first_ids: future.slice(0, 5) });
}
const contacts = load('contacts');
report.exclusions.push({ source: 'Contacts', records: contacts.data.contacts.length, reason: 'Address-book cards. They carry the date the book was set up and are not dated activity.', file: file('contacts'), sha256: contacts.sha256 });
const events = fs.readdirSync(path.join(TASK, 'context/events')).filter((f) => f.endsWith('.json')).sort();
report.exclusions.push({ source: 'Arrivals between the sessions', records: events.length, reason: 'Three messages and one mail delivered after the first session opens (context/events/). They are part of the task, not of the history before it.', files: events.map((f) => `tasks/${TASK_ID}/context/events/${f}`) });
const sortedAll = [...all].sort();
const inWindow = sortedAll.filter((d) => d >= HISTORY_FROM);
report.total_records_counted = report.sources.reduce((n, s) => n + s.records_counted, 0);
report.global_distinct_dates = all.size;
report.distinct_dates_from_2025 = inWindow.length;
report.earliest = sortedAll[0];
report.earliest_from_2025 = inWindow[0];
report.latest = sortedAll[sortedAll.length - 1];
report.by_month = Object.keys(months).sort().map((month) => ({ month, ...Object.fromEntries(SOURCES.map((s) => [s.name, (months[month][s.name] || new Set()).size])), all_sources: months[month].all.size }));
// Days with no record at all from 1 January 2025 on, so gaps are visible.
const gaps = [];
for (let t = Date.parse(`${report.earliest_from_2025}T12:00:00Z`); t <= Date.parse(`${report.latest}T12:00:00Z`); t += 86400000) {
  const d = new Date(t).toISOString().slice(0, 10);
  if (!all.has(d)) gaps.push(d);
}
report.days_in_span = Math.round((Date.parse(`${report.latest}T12:00:00Z`) - Date.parse(`${report.earliest_from_2025}T12:00:00Z`)) / 86400000) + 1;
report.days_without_a_record = gaps.length;
report.records_dated_before_2025 = older.map(({ source, id, date, text }) => ({ source, id, date, text }));
report.earliest_date_restriction = {
  rule: 'Records of interactions with external platforms (Mail, Messages, Calendar) are dated on or after 2025-01-01. Her own notes and her conversations with the agent are text-only history and have no earliest date',
  earliest_external_record: report.sources.filter((s) => SOURCES.find((x) => x.name === s.source).external).map((s) => s.earliest).sort()[0],
  holds: older.every((r) => !r.external),
};

const md = [];
md.push('# History before the first session: distinct dates', '');
md.push(`Scope: ${report.scope}. Written by \`authoring/history-dates.cjs\` from the delivered files; run it again to reproduce.`, '');
md.push(`- Time zone: \`${TZ}\`. Every timestamp is turned into a date in this zone before counting.`);
md.push(`- Cutoff: the first session, \`${CUTOFF}\`. A record at or after it is not history and is not counted.`);
md.push('- A date counts once, however many records or sources fall on it.');
md.push(`- **${report.global_distinct_dates} distinct dates** across the ${SOURCES.length} sources. ${report.distinct_dates_from_2025} of them fall from ${report.earliest_from_2025} to ${report.latest} (${report.days_in_span} days; ${report.days_without_a_record} of them have no record).`);
md.push(`- Records dated before 2025: ${older.map((r) => `${r.source} \`${r.id}\` of ${r.date} ("${r.text}")`).join('; ') || 'none'}.`);
md.push(`- ${report.total_records_counted} records counted. Records with a missing or invalid date: ${report.sources.reduce((n, s) => n + s.missing_or_invalid_dates.length, 0)}.`);
md.push(`- ${report.earliest_date_restriction.rule}: the earliest Mail, Messages or Calendar record is dated ${report.earliest_date_restriction.earliest_external_record}. ${report.earliest_date_restriction.holds ? 'The restriction holds.' : 'THE RESTRICTION DOES NOT HOLD.'}`, '');
md.push('## By source', '', '| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |', '| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |');
for (const s of report.sources) md.push(`| ${s.source} | \`${s.file}\` | ${s.date_field} | ${s.records_in_file} | ${s.records_counted} | ${s.distinct_dates} | ${s.earliest} | ${s.latest} | \`${s.sha256}\` |`);
md.push('', '## Not counted', '', '| Source | Records | Reason |', '| :--- | ---: | :--- |');
for (const x of report.exclusions) md.push(`| ${x.source} | ${x.records} | ${x.reason} |`);
md.push('', '## By month', '', 'Distinct dates in each month, per source and across all of them.', '', `| Month | ${SOURCES.map((s) => s.name).join(' | ')} | All sources |`, `| :--- | ${SOURCES.map(() => '---:').join(' | ')} | ---: |`);
for (const m of report.by_month) md.push(`| ${m.month} | ${SOURCES.map((s) => m[s.name]).join(' | ')} | ${m.all_sources} |`);
md.push('', '## Representative records', '', 'The first and last counted record of each source and three between them, with the stable record ID.', '');
for (const s of report.sources) {
  md.push(`**${s.source}**`, '');
  for (const r of s.representative_records) md.push(`- ${r.date} \`${r.id}\`: ${r.text.replace(/\s+/g, ' ').slice(0, 160)}`);
  md.push('');
}
md.push('## Loading and query', '', 'These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps\' public tools on the agent connection, with the counts the Apps return.', '');
const markdown = md.join('\n');

console.log(markdown);
if (process.argv[2] === '--write') {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'history-dates.md'), markdown);
  fs.writeFileSync(path.join(OUT, 'history-dates.json'), `${JSON.stringify(report, null, 1)}\n`);
  console.error(`\nwrote ${path.relative(process.cwd(), path.join(OUT, 'history-dates.md'))} and history-dates.json`);
}
