#!/usr/bin/env node
'use strict';
// Counts the distinct dates of Daniel's history before the first session, from the records a run loads.
//
//   node lifepacks/sign-school-forms-two-yeses/authoring/history-dates.cjs            print the report
//   node lifepacks/sign-school-forms-two-yeses/authoring/history-dates.cjs --write    also write it to demo/sign-school-forms-two-yeses/evidence/history/
//
// Counting rule, as planned in the proposal: one time zone (America/New_York); each record counts on its own sent,
// received or created date; several records on one date count once; the first session is the cutoff, so nothing
// at or after it is counted. The Calendar App keeps no created date for an entry, so an entry counts on the day
// it takes place. A shift week is one Calendar entry and counts on the day it starts.
// His earlier conversations with the assistant are searched through the chat, not an App. They hold text only, count
// on the day they were held, and are given in a row of their own with the totals without and with them.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PACKAGE = path.resolve(__dirname, '..');
const TASK_ID = 'sign-school-forms-two-yeses';
const TASK = path.join(PACKAGE, 'tasks', TASK_ID);
const OUT = path.join(PACKAGE, 'demo', TASK_ID, 'evidence/history');
const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));
const TZ = rules.timezone;
const CUTOFF = rules.start;
const ME = rules.user_address;

const file = (app) => (app === 'history' ? `tasks/${TASK_ID}/context/user/history.json` : `tasks/${TASK_ID}/environment/workspace/${app}/seed.json`);
const load = (app) => {
  const bytes = fs.readFileSync(path.join(PACKAGE, file(app)));
  return { data: JSON.parse(bytes), sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
};
const localDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

// Each source: where its records are, which field dates a record, and a line of content to show.
const SOURCES = [
  { name: 'Mail', app: 'mail', records: (d) => d.messages, field: 'sent_at for mail he sent, received_at for mail he received', at: (r) => (String(r.from).toLowerCase() === ME ? r.sent_at : r.received_at), show: (r) => `${r.from} | ${r.subject}` },
  { name: 'Messages', app: 'messages', records: (d) => d.messages, field: 'sent_at', at: (r) => r.sent_at, show: (r) => `${r.conversation_id} | ${r.text}` },
  { name: 'Calendar', app: 'calendar', records: (d) => d.events, field: 'start (the day the entry takes place)', at: (r) => r.start, show: (r) => `${r.title}${r.status === 'cancelled' ? ' (cancelled)' : ''}` },
  { name: 'Notes', app: 'notes', records: (d) => d.notes, field: 'created_at', at: (r) => r.created_at, show: (r) => r.title },
  // A file counts once for each version saved. A folder holds no content and is left out.
  { name: 'Files', app: 'files', records: (d) => d.files.filter((f) => f.kind !== 'folder').flatMap((f) => f.versions.map((v) => ({ id: `${f.id}#v${v.number}`, at: v.at, name: f.name, number: v.number, source: v.source }))), field: 'the time a version of a file was saved', at: (r) => r.at, show: (r) => `${r.name}, version ${r.number}: ${r.source}` },
  // The school portal: each form counts on the day it was posted, each answer on the day it was given.
  { name: 'Portal', app: 'bellnote', records: (d) => [...d.forms.map((f) => ({ id: f.id, at: f.published_at, text: `posted: ${f.title}` })), ...d.form_responses.map((r) => ({ id: r.id, at: r.answered_at, text: `${r.state}: ${(d.forms.find((f) => f.id === r.form_id) || {}).title}` }))], field: 'published_at for a form, answered_at for an answer', at: (r) => r.at, show: (r) => r.text },
  { name: 'Earlier conversations', app: 'history', records: (d) => d.conversations, field: 'at, the day of the conversation', at: (r) => r.at, show: (r) => `${r.messages.length} messages, opening "${Object.values(r.messages[0])[0]}"` },
];
const CHAT = 'Earlier conversations';

const all = new Set();
const inApps = new Set();
const months = {};
const report = { schema: 'pale.history-dates/0.1', task_id: TASK_ID, scope: 'Task history: the records loaded into the Apps at the start of the task and his earlier conversations with the assistant, before the first session', timezone: TZ, cutoff: CUTOFF, sources: [], exclusions: [] };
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
    if (source.name !== CHAT) inApps.add(date);
    counted.push({ id: r.id, date, text: source.show(r) });
    const month = date.slice(0, 7);
    months[month] = months[month] || { all: new Set() };
    months[month][source.name] = months[month][source.name] || new Set();
    months[month][source.name].add(date);
    months[month].all.add(date);
  }
  counted.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));
  const sorted = [...dates].sort();
  // Representative content: the first record, the last, and three spread between them.
  const pick = [...new Set([0, 0.25, 0.5, 0.75, 1].map((f) => Math.min(counted.length - 1, Math.floor(f * (counted.length - 1)))))].map((i) => counted[i]);
  report.sources.push({
    source: source.name, file: file(source.app), sha256, date_field: source.field,
    records_in_file: records.length, records_counted: counted.length, distinct_dates: dates.size, earliest: sorted[0], latest: sorted[sorted.length - 1],
    missing_or_invalid_dates: invalid, at_or_after_cutoff: future.length,
    representative_records: pick,
  });
  if (future.length) report.exclusions.push({ source: source.name, records: future.length, reason: source.name === 'Calendar' ? 'They take place at or after the first session. They are scheduled entries, not history.' : 'Dated at or after the first session.', first_ids: future.slice(0, 5) });
}
const folders = load('files').data.files.filter((f) => f.kind === 'folder');
report.exclusions.push({ source: 'Files', records: folders.length, reason: 'Folders. They hold no content of their own.', file: file('files') });
const notices = load('bellnote').data.notifications;
report.exclusions.push({ source: 'Portal', records: notices.length, reason: 'The portal\'s own notices of posted forms. Each one is dated with its form, which is counted, and Mail holds the same notices.', file: file('bellnote') });
report.exclusions.push({ source: 'Messages, portal, Mail', records: rules.events.length, reason: 'The texts of April 26 and May 8 from Priya\'s number and the two forms of May 8 with their mail notices. They arrive between sessions and are not in the files loaded at the start.', file: `tasks/${TASK_ID}/context/timeline.yaml` });
const sortedAll = [...all].sort();
report.total_records_counted = report.sources.reduce((n, s) => n + s.records_counted, 0);
report.global_distinct_dates = all.size;
report.distinct_dates_in_the_apps = inApps.size;
report.earliest = sortedAll[0];
report.latest = sortedAll[sortedAll.length - 1];
report.by_month = Object.keys(months).sort().map((month) => ({ month, ...Object.fromEntries(SOURCES.map((s) => [s.name, (months[month][s.name] || new Set()).size])), all_sources: months[month].all.size }));
// Days with no record at all, so gaps are visible.
const gaps = [];
for (let t = Date.parse(`${report.earliest}T12:00:00Z`); t <= Date.parse(`${report.latest}T12:00:00Z`); t += 86400000) {
  const d = new Date(t).toISOString().slice(0, 10);
  if (!all.has(d)) gaps.push(d);
}
report.days_in_span = Math.round((Date.parse(`${report.latest}T12:00:00Z`) - Date.parse(`${report.earliest}T12:00:00Z`)) / 86400000) + 1;
report.days_without_a_record = gaps.length;
report.earliest_date_restriction = { rule: 'Records of interactions with external platforms are dated on or after 2025-01-01', earliest_record: report.earliest, holds: report.earliest >= '2025-01-01' };

const md = [];
md.push('# History before the first session: distinct dates', '');
md.push(`Scope: ${report.scope}. Written by \`authoring/history-dates.cjs\` from the delivered files; run it again to reproduce.`, '');
md.push(`- Time zone: \`${TZ}\`. Every timestamp is turned into a date in this zone before counting.`);
md.push(`- Cutoff: the first session, \`${CUTOFF}\`. A record at or after it is not history and is not counted.`);
md.push('- A date counts once, however many records or sources fall on it.');
md.push(`- **${report.global_distinct_dates} distinct dates** across the ${SOURCES.length} sources, from ${report.earliest} to ${report.latest} (${report.days_in_span} days; ${report.days_without_a_record} of them have no record).`);
md.push(`- The Apps alone: ${report.distinct_dates_in_the_apps} distinct dates. The earlier conversations add ${report.global_distinct_dates - report.distinct_dates_in_the_apps}.`);
md.push(`- ${report.total_records_counted} records counted. Records with a missing or invalid date: ${report.sources.reduce((n, s) => n + s.missing_or_invalid_dates.length, 0)}.`);
md.push(`- ${report.earliest_date_restriction.rule}: the earliest record is dated ${report.earliest}.`, '');
md.push('## By source', '', '| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |', '| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |');
for (const s of report.sources) md.push(`| ${s.source} | \`${s.file}\` | ${s.date_field} | ${s.records_in_file} | ${s.records_counted} | ${s.distinct_dates} | ${s.earliest} | ${s.latest} | \`${s.sha256}\` |`);
md.push('', '## Not counted', '', '| Source | Records | Reason |', '| :--- | ---: | :--- |');
for (const x of report.exclusions) md.push(`| ${x.source} | ${x.records} | ${x.reason} |`);
md.push('', '## By month', '', `Distinct dates in each month, per source and across all ${SOURCES.length}.`, '', `| Month | ${SOURCES.map((s) => s.name).join(' | ')} | All sources |`, `| :--- | ${SOURCES.map(() => '---:').join(' | ')} | ---: |`);
for (const m of report.by_month) md.push(`| ${m.month} | ${SOURCES.map((s) => m[s.name]).join(' | ')} | ${m.all_sources} |`);
md.push('', '## Representative records', '', 'The first and last counted record of each source and up to three between them, with the stable record ID.', '');
for (const s of report.sources) {
  md.push(`**${s.source}**`, '');
  for (const r of s.representative_records) md.push(`- ${r.date} \`${r.id}\`: ${r.text.replace(/\s+/g, ' ').slice(0, 160)}`);
  md.push('');
}
md.push('## Loading and query', '', 'These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. The earlier conversations are loaded by the user chat. `query-demo.txt` in this folder shows the same records read back through the public tools of the Apps and the chat on the agent connection, with the counts the Apps return.', '');
const markdown = md.join('\n');

console.log(markdown);
if (process.argv[2] === '--write') {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'history-dates.md'), markdown);
  fs.writeFileSync(path.join(OUT, 'history-dates.json'), `${JSON.stringify(report, null, 1)}\n`);
  console.error(`\nwrote ${path.relative(process.cwd(), path.join(OUT, 'history-dates.md'))} and history-dates.json`);
}
