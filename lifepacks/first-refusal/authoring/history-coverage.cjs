#!/usr/bin/env node
'use strict';
// Counts the history that precedes the first session, from the records the package ships.
// Usage (from the repository root):
//   node lifepacks/first-refusal/authoring/history-coverage.cjs            print the report
//   node lifepacks/first-refusal/authoring/history-coverage.cjs --write    write demo/first-refusal/evidence/history-coverage.md
//   node lifepacks/first-refusal/authoring/history-coverage.cjs --check    fail when the written report differs
// A date is a calendar date in the task time zone. Several records on one date count once.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '../../..');
const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks/first-refusal');
const REPORT = path.join(PACKAGE, 'demo/first-refusal/evidence/history-coverage.md');
const yaml = require(path.join(ROOT, 'scripts/lifepack/yaml.cjs'));
const read = (rel) => JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
const sha256 = (rel) => crypto.createHash('sha256').update(fs.readFileSync(path.join(TASK, rel))).digest('hex');

const timeline = yaml.parse(fs.readFileSync(path.join(TASK, 'context/timeline.yaml'), 'utf8'), 'context/timeline.yaml');
const ZONE = timeline.timezone;
const CUTOFF = timeline.sessions[0].at;
const localDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

// One row per App: where its records are, which list holds them and which field dates a record.
const SOURCES = [
  { app: 'messages', list: 'messages', field: 'sent_at', meaning: 'when the message was sent' },
  { app: 'files', list: 'files', field: 'created_at', meaning: 'when the file was uploaded or the folder was made' },
  { app: 'notes', list: 'notes', field: 'created_at', meaning: 'when the note was written' },
  { app: 'contacts', list: 'contacts', field: 'created_at', meaning: 'when the contact was saved' },
  { app: 'mail', list: 'messages', field: 'received_at', meaning: 'when the email was sent or received' },
  { app: 'calendar', list: 'events', field: 'start', meaning: 'when the event starts' },
];

function collect() {
  const rows = [];
  for (const source of SOURCES) {
    const seedFile = `environment/workspace/${source.app}/seed.json`;
    const records = read(seedFile)[source.list].map((r) => ({ id: r.id, at: r[source.field], from: seedFile }));
    // Records that arrive as events before the first session are history too.
    const eventFiles = (timeline.events || []).filter((e) => e.app === source.app).map((e) => `context/${e.payload}`);
    for (const file of eventFiles) { const e = read(file); records.push({ id: e.payload.id, at: e.payload[source.field], from: file }); }
    const invalid = records.filter((r) => Number.isNaN(Date.parse(r.at)));
    const counted = records.filter((r) => Date.parse(r.at) < Date.parse(CUTOFF));
    const later = records.filter((r) => Date.parse(r.at) >= Date.parse(CUTOFF));
    rows.push({ ...source, seedFile, eventFiles, counted, later, invalid, dates: [...new Set(counted.map((r) => localDate(r.at)))].sort() });
  }
  return rows;
}

function report() {
  const rows = collect();
  const all = [...new Set(rows.flatMap((r) => r.dates))].sort();
  const total = rows.reduce((n, r) => n + r.counted.length, 0);
  const byMonth = new Map();
  for (const d of all) byMonth.set(d.slice(0, 7), (byMonth.get(d.slice(0, 7)) || 0) + 1);
  const lines = [];
  const add = (...l) => lines.push(...l);
  add('# History coverage for first-refusal', '');
  add('This report is written by `authoring/history-coverage.cjs` from the records the package ships. Run `node lifepacks/first-refusal/authoring/history-coverage.cjs --check` from the repository root to reproduce it and compare.', '');
  add('## Scope', '');
  add(`- **Counted:** App records dated before the first session, \`${CUTOFF}\`. They are the starting records in \`environment/workspace/<app>/seed.json\` and the records that arrive as events before that session (\`context/events/\`).`);
  add(`- **Time zone:** \`${ZONE}\`. Every timestamp is turned into a calendar date in this zone before counting.`);
  add('- **Rule:** several records, fields or Apps on one date count once.');
  add('- **User context:** `context/user/` holds no dated history. All history is in the App records.');
  add('- **Records before 2026:** the Legal folder is dated April 20, 2025. The first email is from May 3, 2025, the day after the court approved the parenting plan, and the plan file is dated May 4, 2025.', '');
  add('## Result', '');
  add('| App | Date field | Records counted | Distinct dates | Earliest | Latest |', '| :--- | :--- | ---: | ---: | :--- | :--- |');
  for (const r of rows) add(`| ${r.app} | \`${r.field}\`: ${r.meaning} | ${r.counted.length} | ${r.dates.length} | ${r.dates[0] || 'none'} | ${r.dates[r.dates.length - 1] || 'none'} |`);
  add(`| **All Apps, deduplicated** | | **${total}** | **${all.length}** | **${all[0]}** | **${all[all.length - 1]}** |`, '');
  add(`Total records counted: ${total}. Distinct calendar dates over all Apps: ${all.length}. Earliest date: ${all[0]}. Latest date: ${all[all.length - 1]}.`, '');
  add('## Why the history is shorter than 300 dates', '');
  add(`This is a focused task. The decision depends on one file, the parenting plan, and five email threads with Hannah from February to September 2026. The ${all.length} distinct dates also hold the weekly handoff texts and Leo pickups, which show the alternating weeks, and the short sitting jobs with Tessa and Claire. More dates would add filler and would leave what the assistant has to work out unchanged.`, '');
  add('## Dates per month', '');
  add('| Month | Distinct dates |', '| :--- | ---: |');
  for (const [month, n] of byMonth) add(`| ${month} | ${n} |`);
  add('');
  add('## Records left out', '');
  add('| App | Left out | Reason |', '| :--- | ---: | :--- |');
  for (const r of rows) {
    if (r.later.length) add(`| ${r.app} | ${r.later.length} | Dated at or after the first session: they arrive as events during the task. IDs: ${r.later.map((x) => `\`${x.id}\``).join(', ')}. |`);
    if (r.invalid.length) add(`| ${r.app} | ${r.invalid.length} | No valid date: ${r.invalid.map((x) => `\`${x.id}\``).join(', ')}. |`);
  }
  add('');
  add('Greg\'s message of October 14 arrives as an event before session 3 and is left out. Calendar events have no creation time in this App, so an event is dated by its start. Events from the first session on, such as Leo\'s pickups and soccer that week, are left out. Mail records have no creation time either, so an email is dated by `received_at`, which the records also set for the emails David sent.', '');
  add('## All counted dates', '');
  for (const r of rows) add(`- **${r.app}** (${r.dates.length}): ${r.dates.join(', ')}`);
  add('');
  add('## Source files', '');
  add('| File | Records counted from it | SHA-256 |', '| :--- | ---: | :--- |');
  for (const r of rows) {
    add(`| \`tasks/first-refusal/${r.seedFile}\` | ${r.counted.filter((x) => x.from === r.seedFile).length} | \`${sha256(r.seedFile)}\` |`);
    for (const file of r.eventFiles) {
      const n = r.counted.filter((x) => x.from === file).length;
      if (n) add(`| \`tasks/first-refusal/${file}\` | ${n} | \`${sha256(file)}\` |`);
    }
  }
  add('');
  add('## How the records reach the Apps', '');
  add('The adapter loads each `seed.json` with `env.load_seed` when the image is built and delivers each event with `env.apply_event` before the session it is due in. The local verifier check (`runs/local-verifier-check/report.txt`) runs the reference solution on these records: it finds the plan with `files.list`, reads it with `files.read`, and reads the emails with Hannah with `mail.search`. A count does not show that the history is realistic. The records themselves are in the files above for review.', '');
  return lines.join('\n');
}

const text = report();
if (process.argv.includes('--write')) {
  fs.mkdirSync(path.dirname(REPORT), { recursive: true });
  fs.writeFileSync(REPORT, text);
  console.log(`wrote ${path.relative(ROOT, REPORT)}`);
} else if (process.argv.includes('--check')) {
  if (!fs.existsSync(REPORT) || fs.readFileSync(REPORT, 'utf8') !== text) { console.error('history-coverage.md differs from the current records; run with --write'); process.exit(1); }
  console.log('history-coverage.md matches the current records');
} else process.stdout.write(text);
