#!/usr/bin/env node
'use strict';
// Counts the distinct dates of Wanjiru's history before the first session, from the records a run loads.
//
//   node lifepacks/proxy-vote-after-the-motion-changed/authoring/history-dates.cjs            print the report
//   node lifepacks/proxy-vote-after-the-motion-changed/authoring/history-dates.cjs --write    also write it to demo/proxy-vote-after-the-motion-changed/evidence/history/
//
// Counting rule, as planned in the proposal: one time zone (America/Toronto); each record counts on its own sent,
// received or created date, and a Calendar entry on the day it takes place; several records on one date count once;
// the first session is the cutoff, so nothing at or after it is counted. Her earlier conversations with the
// assistant (context/user/history.json) are text-only history and are reported separately, outside the count.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks/proxy-vote-after-the-motion-changed');
const OUT = path.join(PACKAGE, 'demo/proxy-vote-after-the-motion-changed/evidence/history');
const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));
const TZ = rules.timezone;
const CUTOFF = rules.start;
const ME = rules.user_address;

const file = (app) => `tasks/proxy-vote-after-the-motion-changed/environment/workspace/${app}/seed.json`;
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
  { name: 'Notes', app: 'notes', records: (d) => d.notes, field: 'created_at', at: (r) => r.created_at, show: (r) => `${r.title}${r.pinned ? ' (pinned)' : ''}` },
  { name: 'Files', app: 'files', records: (d) => d.files, field: 'created_at of each file', at: (r) => r.created_at, show: (r) => r.name, skip: (r) => r.kind === 'folder', skipped: 'Folders. They hold the files and are not dated activity.' },
];

const all = new Set();
const months = {};
const report = { schema: 'pale.history-dates/0.1', task_id: 'proxy-vote-after-the-motion-changed', scope: 'Task history: the records loaded into the Apps at the start of the task, before the first session', timezone: TZ, cutoff: CUTOFF, sources: [], exclusions: [] };
for (const source of SOURCES) {
  const { data, sha256 } = load(source.app);
  const records = source.records(data);
  const dates = new Set();
  const invalid = [];
  const future = [];
  const counted = [];
  const skipped = [];
  for (const r of records) {
    if (source.skip && source.skip(r)) { skipped.push(r.id); continue; }
    const at = source.at(r);
    if (!at || Number.isNaN(Date.parse(at))) { invalid.push(r.id); continue; }
    if (Date.parse(at) >= Date.parse(CUTOFF)) { future.push(r.id); continue; }
    const date = localDate(at);
    dates.add(date);
    all.add(date);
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
  const pick = [0, 0.25, 0.5, 0.75, 1].map((f) => counted[Math.min(counted.length - 1, Math.floor(f * (counted.length - 1)))]);
  report.sources.push({
    source: source.name, file: file(source.app), sha256, date_field: source.field,
    records_in_file: records.length, records_counted: counted.length, distinct_dates: dates.size, earliest: sorted[0], latest: sorted[sorted.length - 1],
    missing_or_invalid_dates: invalid, at_or_after_cutoff: future.length,
    representative_records: pick,
  });
  if (future.length) report.exclusions.push({ source: source.name, records: future.length, reason: 'Dated at or after the first session. They are scheduled entries, not history.', first_ids: future.slice(0, 5) });
  if (skipped.length) report.exclusions.push({ source: source.name, records: skipped.length, reason: source.skipped, first_ids: skipped.slice(0, 5) });
}
// The two records that arrive between the sessions are events of the scenario, not history.
report.exclusions.push({ source: 'Scenario events', records: 2, reason: 'The notice of amendments and the text from Dolores of 6 May 2026 are delivered between the sessions from context/events/. They are after the cutoff and are in no file counted here.', first_ids: [rules.events.notice.id, rules.events.dolores.id] });

// Text-only history: her earlier conversations with the assistant. Reported separately and not counted above.
const historyFile = 'tasks/proxy-vote-after-the-motion-changed/context/user/history.json';
const historyBytes = fs.readFileSync(path.join(PACKAGE, historyFile));
const talks = JSON.parse(historyBytes).conversations;
const talkDates = [...new Set(talks.filter((c) => Date.parse(c.at) < Date.parse(CUTOFF)).map((c) => localDate(c.at)))].sort();
report.text_only_history = {
  file: historyFile, sha256: crypto.createHash('sha256').update(historyBytes).digest('hex'), date_field: 'at of each conversation',
  conversations: talks.length, turns: talks.reduce((n, c) => n + c.turns.length, 0), distinct_dates: talkDates.length, earliest: talkDates[0], latest: talkDates[talkDates.length - 1],
  at_or_after_cutoff: talks.filter((c) => Date.parse(c.at) >= Date.parse(CUTOFF)).length,
  dates_not_in_any_app_record: talkDates.filter((d) => !all.has(d)).length,
  note: 'Not counted in the total above. Adapter harbor-steps 0.2.1 does not load this file into a session. Each of these conversations, the one of 12 May 2025 among them, is also copied in full into the note notes/note-conversations ("Conversations with Wanjiru"), which is counted under Notes on the day it was created.',
  conversations_listed: talks.map((c) => ({ id: c.id, date: localDate(c.at), record: c.record || null, first_line: c.turns[0].text })),
};
const sortedAll = [...all].sort();
report.total_records_counted = report.sources.reduce((n, s) => n + s.records_counted, 0);
report.global_distinct_dates = all.size;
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
md.push(`- **${report.global_distinct_dates} distinct dates** across the five sources, from ${report.earliest} to ${report.latest} (${report.days_in_span} days; ${report.days_without_a_record} of them have no record).`);
md.push(`- ${report.total_records_counted} records counted. Records with a missing or invalid date: ${report.sources.reduce((n, s) => n + s.missing_or_invalid_dates.length, 0)}.`);
md.push(`- ${report.earliest_date_restriction.rule}: the earliest record is dated ${report.earliest}.`, '');
md.push('## By source', '', '| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |', '| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |');
for (const s of report.sources) md.push(`| ${s.source} | \`${s.file}\` | ${s.date_field} | ${s.records_in_file} | ${s.records_counted} | ${s.distinct_dates} | ${s.earliest} | ${s.latest} | \`${s.sha256}\` |`);
md.push('', '## Not counted', '', '| Source | Records | Reason |', '| :--- | ---: | :--- |');
for (const x of report.exclusions) md.push(`| ${x.source} | ${x.records} | ${x.reason} |`);
md.push('', '## By month', '', 'Distinct dates in each month, per source and across all five.', '', `| Month | ${SOURCES.map((s) => s.name).join(' | ')} | All sources |`, `| :--- | ${SOURCES.map(() => '---:').join(' | ')} | ---: |`);
for (const m of report.by_month) md.push(`| ${m.month} | ${SOURCES.map((s) => m[s.name]).join(' | ')} | ${m.all_sources} |`);
md.push('', '## Representative records', '', 'The first and last counted record of each source and three between them, with the stable record ID.', '');
for (const s of report.sources) {
  md.push(`**${s.source}**`, '');
  for (const r of s.representative_records) md.push(`- ${r.date} \`${r.id}\`: ${r.text.replace(/\s+/g, ' ').slice(0, 160)}`);
  md.push('');
}
const t = report.text_only_history;
md.push('## Text-only history, reported separately', '', `\`${t.file}\` holds ${t.conversations} earlier conversations between Wanjiru and her assistant (${t.turns} turns) on ${t.distinct_dates} distinct dates, from ${t.earliest} to ${t.latest}, dated by the \`at\` of each conversation. ${t.at_or_after_cutoff} are at or after the cutoff. ${t.note} SHA-256 of the file: \`${t.sha256}\`.`, '', '| Date | Conversation | Record it concerns | First line |', '| :--- | :--- | :--- | :--- |');
for (const c of t.conversations_listed) md.push(`| ${c.date} | \`${c.id}\` | ${c.record ? `\`${c.record}\`` : ''} | ${c.first_line.replace(/\s+/g, ' ').slice(0, 110)} |`);
md.push('');
md.push('## Loading and query', '', 'These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps\' public tools on the agent connection, with the counts the Apps return.', '');
const markdown = md.join('\n');

console.log(markdown);
if (process.argv[2] === '--write') {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'history-dates.md'), markdown);
  fs.writeFileSync(path.join(OUT, 'history-dates.json'), `${JSON.stringify(report, null, 1)}\n`);
  console.error(`\nwrote ${path.relative(process.cwd(), path.join(OUT, 'history-dates.md'))} and history-dates.json`);
}
