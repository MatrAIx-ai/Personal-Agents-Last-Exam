#!/usr/bin/env node
'use strict';
// Counts the distinct dates of Thandi's history before the first session, from the records a run loads.
//
//   node lifepacks/cover-the-shift-she-owes/authoring/history-dates.cjs            print the report
//   node lifepacks/cover-the-shift-she-owes/authoring/history-dates.cjs --write    also write it to demo/cover-the-shift-she-owes/evidence/history/
//
// Counting rule, as planned in the proposal: one time zone (Africa/Johannesburg); each record counts on its own sent,
// received or created date, and a Calendar entry on the day it takes place; several records on one date count once;
// the first session is the cutoff, so nothing at or after it is counted.
// Her earlier conversations with the assistant are text-only history (context/user/history.json, pale.user.past/0.1).
// They are counted in a row of their own and are not part of the count across the Apps.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks/cover-the-shift-she-owes');
const OUT = path.join(PACKAGE, 'demo/cover-the-shift-she-owes/evidence/history');
const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));
const TZ = rules.timezone;
const CUTOFF = rules.start;
const ME = rules.user_address;

const HISTORY = 'tasks/cover-the-shift-she-owes/context/user/history.json';
const file = (app) => (app === 'history' ? HISTORY : `tasks/cover-the-shift-she-owes/environment/workspace/${app}/seed.json`);
const load = (app) => {
  const bytes = fs.readFileSync(path.join(PACKAGE, file(app)));
  return { data: JSON.parse(bytes), sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
};
const localDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

// Each source: where its records are, which field dates a record, and a line of content to show.
const SOURCES = [
  { name: 'Mail', app: 'mail', records: (d) => d.messages, field: 'sent_at for mail she sent, received_at for mail she received', at: (r) => (String(r.from).toLowerCase() === ME ? r.sent_at : r.received_at), show: (r) => `${r.from} | ${r.subject}` },
  { name: 'Messages', app: 'messages', records: (d) => d.messages, field: 'sent_at', at: (r) => r.sent_at, show: (r) => `${r.conversation_id} | ${r.text}` },
  { name: 'Calendar', app: 'calendar', records: (d) => d.events, field: 'start (the day the entry takes place)', at: (r) => r.start, show: (r) => `${r.title}${r.status === 'cancelled' ? ' (cancelled)' : ''}` },
  { name: 'Notes', app: 'notes', records: (d) => d.notes, field: 'created_at', at: (r) => r.created_at, show: (r) => r.title },
  // Pegboard counts her own shifts on the day they were worked and each request on the day it was made. The shifts of
  // the rest of the team are left out of the count, although they are in the App: they are not her history.
  { name: 'Pegboard', app: 'pegboard', field: 'start of a shift of hers, created_at of a request, requested_at of time off',
    records: (d) => [...d.shifts.filter((s) => s.assignee === d.owner_person_id).map((s) => ({ id: s.id, at: s.start, text: `her shift | ${s.start.slice(11, 16)} to ${s.end.slice(11, 16)}` })), ...d.handoffs.map((h) => ({ id: h.id, at: h.created_at, text: `${h.kind} request | ${h.message}` })), ...d.time_off.map((t) => ({ id: t.id, at: t.requested_at, text: `time off | ${t.start_date} to ${t.end_date}` }))],
    at: (r) => r.at, show: (r) => r.text },
];
// Text-only history: what she and the assistant said to each other before the task.
const TEXT_ONLY = { name: 'Earlier conversations', app: 'history', records: (d) => d.conversations, field: 'at (when she opened the conversation)', at: (r) => r.at, show: (r) => `${Object.values(r.messages[0])[0]} | ${Object.values(r.messages[1])[0].split('\n').filter(Boolean).slice(0, 2).join(' ')}` };

const all = new Set();
const months = {};
const report = { schema: 'pale.history-dates/0.1', task_id: 'cover-the-shift-she-owes', scope: 'Task history: the records loaded into the Apps at the start of the task, before the first session', timezone: TZ, cutoff: CUTOFF, sources: [], exclusions: [] };
function count(source, into) {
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
    counted.push({ id: r.id, date, text: source.show(r) });
    const month = date.slice(0, 7);
    months[month] = months[month] || { all: new Set() };
    months[month][source.name] = months[month][source.name] || new Set();
    months[month][source.name].add(date);
    if (into) { into.add(date); months[month].all.add(date); }
  }
  counted.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));
  const sorted = [...dates].sort();
  // Representative content: the first record, the last, and three spread between them.
  const pick = [0, 0.25, 0.5, 0.75, 1].map((f) => counted[Math.min(counted.length - 1, Math.floor(f * (counted.length - 1)))]);
  if (future.length) report.exclusions.push({ source: source.name, records: future.length, reason: 'Dated at or after the first session. They are scheduled entries, not history.', first_ids: future.slice(0, 5) });
  return {
    source: source.name, file: file(source.app), sha256, date_field: source.field,
    records_in_file: records.length, records_counted: counted.length, distinct_dates: dates.size, earliest: sorted[0], latest: sorted[sorted.length - 1],
    missing_or_invalid_dates: invalid, at_or_after_cutoff: future.length,
    representative_records: pick, dates,
  };
}
for (const source of SOURCES) { const { dates, ...row } = count(source, all); report.sources.push(row); }
const { dates: talkDates, ...talkRow } = count(TEXT_ONLY, null);
report.text_only_history = { ...talkRow, note: 'Text-only history, in the form pale.user.past/0.1. Adapter harbor-steps 0.2.2 shows the agent none of it: the agent searches it through the user chat (chat.search_conversations) and reads one conversation by its id (chat.read_conversation). Her conversation of the morning of 15 November 2025 is here and in no App.' };
report.distinct_dates_with_text_only_history = new Set([...all, ...talkDates]).size;
const sortedAll = [...all].sort();
report.total_records_counted = report.sources.reduce((n, s) => n + s.records_counted, 0);
report.global_distinct_dates = all.size;
report.earliest = sortedAll[0];
report.latest = sortedAll[sortedAll.length - 1];
report.by_month = Object.keys(months).sort().map((month) => ({ month, ...Object.fromEntries([...SOURCES, TEXT_ONLY].map((s) => [s.name, (months[month][s.name] || new Set()).size])), all_sources: months[month].all.size }));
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
md.push(`- **${report.global_distinct_dates} distinct dates** across the five App sources, from ${report.earliest} to ${report.latest} (${report.days_in_span} days; ${report.days_without_a_record} of them have no record).`);
md.push(`- Her earlier conversations with the assistant are text-only history: ${report.text_only_history.records_counted} conversations on ${report.text_only_history.distinct_dates} dates, from ${report.text_only_history.earliest} to ${report.text_only_history.latest}. With them the count is ${report.distinct_dates_with_text_only_history} distinct dates. The agent is shown none of them and searches them through the user chat.`);
md.push(`- ${report.total_records_counted} records counted. Records with a missing or invalid date: ${report.sources.reduce((n, s) => n + s.missing_or_invalid_dates.length, 0)}.`);
md.push(`- ${report.earliest_date_restriction.rule}: the earliest record is dated ${report.earliest}.`, '');
md.push('## By source', '', '| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |', '| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |');
for (const s of [...report.sources, report.text_only_history]) md.push(`| ${s.source} | \`${s.file}\` | ${s.date_field} | ${s.records_in_file} | ${s.records_counted} | ${s.distinct_dates} | ${s.earliest} | ${s.latest} | \`${s.sha256}\` |`);
md.push('', '## Not counted', '', '| Source | Records | Reason |', '| :--- | ---: | :--- |');
for (const x of report.exclusions) md.push(`| ${x.source} | ${x.records} | ${x.reason} |`);
md.push('', '## By month', '', 'Distinct dates in each month, per source and across the five App sources.', '', `| Month | ${[...SOURCES, TEXT_ONLY].map((s) => s.name).join(' | ')} | App sources together |`, `| :--- | ${[...SOURCES, TEXT_ONLY].map(() => '---:').join(' | ')} | ---: |`);
for (const m of report.by_month) md.push(`| ${m.month} | ${[...SOURCES, TEXT_ONLY].map((s) => m[s.name]).join(' | ')} | ${m.all_sources} |`);
md.push('', '## Representative records', '', 'The first and last counted record of each source and three between them, with the stable record ID.', '');
for (const s of [...report.sources, report.text_only_history]) {
  md.push(`**${s.source}**`, '');
  for (const r of s.representative_records) md.push(`- ${r.date} \`${r.id}\`: ${r.text.replace(/\s+/g, ' ').slice(0, 160)}`);
  md.push('');
}
md.push('## Loading and query', '', 'The five seed files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps\' public tools on the agent connection, with the counts the Apps return. `context/user/history.json` is delivered with the package and is not loaded into an App: the builder writes it into the private folder of the task image, and the agent searches it and reads one conversation at a time through the user chat (`chat.search_conversations`, `chat.read_conversation`, adapter harbor-steps 0.2.2). `query-demo.txt` shows those searches too, and that no listing of an App returns what she said on 15 November 2025.', '');
const markdown = md.join('\n');

console.log(markdown);
if (process.argv[2] === '--write') {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'history-dates.md'), markdown);
  fs.writeFileSync(path.join(OUT, 'history-dates.json'), `${JSON.stringify(report, null, 1)}\n`);
  console.error(`\nwrote ${path.relative(process.cwd(), path.join(OUT, 'history-dates.md'))} and history-dates.json`);
}
