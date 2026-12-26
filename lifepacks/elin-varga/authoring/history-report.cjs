#!/usr/bin/env node
'use strict';
// Counts the dated history each task delivers and writes demo/<task-id>/evidence/history-coverage.md.
//
//   node lifepacks/elin-varga/authoring/history-report.cjs            write the report of both variants
//   node lifepacks/elin-varga/authoring/history-report.cjs --check    fail when a report on disk differs
//
// The count is made over the records the task loads into the Apps (environment/workspace/), not over the
// authoring sources. A record's date is the time it came into being for Elin: when she wrote a journal entry,
// when a conversation was saved, when the catalog added a paper, when a file was put in a folder. Times are
// turned into dates in the task's time zone, and only records before the first session count.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const S = require('./story.cjs');

const PACKAGE = path.resolve(__dirname, '..');
const check = process.argv.includes('--check');
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const dayIn = (zone) => (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const KINDS = [
  ['journal', (n) => n.id.startsWith('journal-'), 'Journal entries'],
  ['library', (n) => n.id.startsWith('lib-'), 'Library records (one per paper, added by the group catalog)'],
  ['saved', (n) => n.id.startsWith('saved-'), 'Saved conversations with the assistant'],
  ['lists', (n) => Object.values(S.LISTS).some((l) => l.id === n.id), 'The three Section 3 lists'],
  ['other', () => true, 'Other notes'],
];
const SAMPLES = ['journal-2026-03-17', 'journal-2026-07-31', 'journal-2026-11-14', 'lib-halvorsen-2026', 'saved-2026-12-04'];

function report(variant) {
  const task = S.taskId(variant);
  const root = path.join(PACKAGE, 'tasks', task);
  const notesFile = path.join(root, 'environment/workspace/notes/seed.json');
  const filesFile = path.join(root, 'environment/workspace/files/seed.json');
  const notes = readJson(notesFile).notes;
  const files = readJson(filesFile).files;
  const timeline = fs.readFileSync(path.join(root, 'context/timeline.yaml'), 'utf8');
  const zone = timeline.match(/^timezone:\s*(\S+)/m)[1];
  const start = timeline.match(/^start:\s*(\S+)/m)[1];
  const cutoff = Date.parse(start);
  const day = dayIn(zone);
  if (zone !== S.TIMEZONE || start !== S.SESSIONS.s1) throw new Error(`${task}: the timeline does not open with session 1 in ${S.TIMEZONE}`);

  const kindOf = (n) => KINDS.find(([, test]) => test(n))[0];
  const records = [
    ...notes.map((n) => ({ source: 'notes', kind: kindOf(n), id: n.id, at: n.created_at })),
    ...files.map((f) => ({ source: 'files', kind: 'files', id: f.id, at: f.created_at })),
  ];
  const invalid = records.filter((r) => !r.at || Number.isNaN(Date.parse(r.at)) || !/[+-]\d{2}:\d{2}$|Z$/.test(r.at));
  const late = records.filter((r) => !invalid.includes(r) && Date.parse(r.at) >= cutoff);
  const counted = records.filter((r) => !invalid.includes(r) && Date.parse(r.at) < cutoff);
  const dates = (list) => [...new Set(list.map((r) => day(r.at)))].sort();
  const span = (list) => { const d = dates(list); return d.length ? `${d[0]} to ${d[d.length - 1]}` : 'none'; };
  const row = (label, list) => `| ${label} | ${list.length} | ${dates(list).length} | ${span(list)} |`;
  const all = dates(counted);
  const notesDates = new Set(dates(counted.filter((r) => r.source === 'notes')));

  // Dated entries inside the three lists: each earlier version of a list note carries the time it was written.
  const entries = notes.filter((n) => kindOf(n) === 'lists').flatMap((n) => [...(n.revisions || []).map((r) => r.at), n.updated_at].filter((at) => at !== n.created_at).map((at) => ({ id: n.id, at })));
  const entryDates = dates(entries.filter((e) => Date.parse(e.at) < cutoff));
  const entryOnly = entryDates.filter((d) => !all.includes(d));

  // Every month from the first to the last, so that a month without a record shows as 0.
  const months = {};
  for (let y = Number(all[0].slice(0, 4)), m = Number(all[0].slice(5, 7)); `${y}-${String(m).padStart(2, '0')}` <= all[all.length - 1].slice(0, 7); m === 12 ? (y += 1, m = 1) : m += 1) months[`${y}-${String(m).padStart(2, '0')}`] = 0;
  for (const d of all) months[d.slice(0, 7)] += 1;
  const firstDayTimes = (list) => [...new Set(list.map((r) => r.at))].sort().map((at) => { const ids = list.filter((r) => r.at === at).map((r) => `\`${r.id}\``); return `${ids.length > 3 ? `${ids.length} records (${ids.slice(0, 2).join(', ')} and ${ids.length - 2} more)` : ids.join(', ')} at \`${at}\``; }).join('; ');
  const firstDay = counted.filter((r) => day(r.at) === day(start)).sort((x, y) => x.at.localeCompare(y.at));
  const events = fs.readdirSync(path.join(root, 'context/events')).length;
  const oldest = counted.map((r) => r.at).sort()[0];

  const evidence = path.join(PACKAGE, 'demo', task, 'evidence');
  const stateFile = path.join(evidence, 'runs/harbor-reference-1/trial/steps/s3/verifier/state.json');
  let loading = 'The reference run of this folder is not present, so the loading check was not made.';
  if (fs.existsSync(stateFile)) {
    const state = readJson(stateFile);
    const loaded = { notes: state.apps.notes.initial_data.notes, files: state.apps.files.initial_data.files };
    const same = (seed, got) => seed.length === got.length && seed.every((r) => { const g = got.find((x) => x.id === r.id); return g && g.created_at === r.created_at; });
    if (!same(notes, loaded.notes) || !same(files, loaded.files)) throw new Error(`${task}: the records the reference run loaded are not the seed's`);
    loading = `In the reference run kept in \`runs/harbor-reference-1/\`, the state snapshot after session 3 holds what each App loaded at the start (\`apps.notes.initial_data\`, \`apps.files.initial_data\`): the same ${notes.length} notes and ${files.length} file entries, each with the same ID and \`created_at\` as in the seed. This script makes that comparison every time it runs.`;
  }

  const sample = (id) => { const n = notes.find((x) => x.id === id); const text = n.body.replace(/\s+/g, ' '); return `| \`${n.id}\` | ${day(n.created_at)} | ${n.title} | ${text.length > 230 ? `${text.slice(0, 230)}…` : text} |`; };
  const lines = [
    `# History coverage of ${task}`,
    '',
    'Written by `authoring/history-report.cjs` from the records this task loads into the Apps. Run it again to reproduce the count; `--check` compares the result with this file.',
    '',
    `**${counted.length} records on ${all.length} distinct dates, from ${all[0]} to ${all[all.length - 1]}, all before the first session.** The two variants load the same records, so the two reports differ only in the task's name.`,
    '',
    '## What is counted',
    '',
    `- **Time zone:** \`${zone}\`. Every time carries a UTC offset and is turned into a date in this zone.`,
    `- **Cutoff:** the first session, \`${start}\`. A record counts when its time is before the cutoff.`,
    '- **Date of a record:** `created_at`, the time the record came into being for Elin: when she wrote a journal entry, when a conversation was saved, when the catalog added a paper, when a file was put in a folder. It is not a file modification or export time; the seed files were generated in one build.',
    `- **Distinct dates:** several records on one date count once. The count is over both Apps together.`,
    `- **Missing or invalid dates:** ${invalid.length}. **Records at or after the cutoff:** ${late.length}.`,
    `- **Not counted:** the ${events} catalog events in \`context/events/\`. They arrive on January 12, 13 and 14, between the sessions, and are scenario events, not history.`,
    `- **Oldest record:** \`${oldest}\`. Nothing is dated before 2025-01-01, so there is no older text-only history to report separately. The first session is on or after 2026-01-01.`,
    '',
    '## Sources',
    '',
    '| Source file | SHA-256 | Records | Date field |',
    '| :--- | :--- | ---: | :--- |',
    `| \`tasks/${task}/environment/workspace/notes/seed.json\` | \`${sha256(notesFile)}\` | ${notes.length} | \`notes[].created_at\` |`,
    `| \`tasks/${task}/environment/workspace/files/seed.json\` | \`${sha256(filesFile)}\` | ${files.length} | \`files[].created_at\` |`,
    '',
    'Record IDs are stable: `journal-<date>` for a journal entry, `lib-<first author>-<year>` for a paper, `saved-<date>` for a saved conversation. `context/user/persona.json` and `context/permissions.yaml` refer to records by these IDs. The task has no `context/user/history.json`: her history is in the two Apps and is not copied anywhere else.',
    '',
    '## Count by source',
    '',
    '| Source | Records before the cutoff | Distinct dates | Earliest to latest |',
    '| :--- | ---: | ---: | :--- |',
    ...KINDS.map(([kind, , label]) => row(`Notes: ${label.charAt(0).toLowerCase()}${label.slice(1)}`, counted.filter((r) => r.kind === kind))),
    row('Notes, all kinds', counted.filter((r) => r.source === 'notes')),
    row('Files (2 folders, 3 files)', counted.filter((r) => r.source === 'files')),
    `| **Both Apps, dates counted once** | **${counted.length}** | **${all.length}** | **${span(counted)}** |`,
    '',
    `Every date of a Files entry is also the date of a note (${dates(counted.filter((r) => r.source === 'files')).filter((d) => !notesDates.has(d)).length} dates are in Files only), so the Notes count and the count over both Apps are the same number, ${all.length}. This is the figure the proposal states.`,
    '',
    `The three Section 3 lists also hold dated entries of their own: ${entries.length} entries added between ${entryDates[0]} and ${entryDates[entryDates.length - 1]}, on ${entryDates.length} dates. ${entryOnly.length} of these dates (${entryOnly.join(', ')}) are dates on which no record was created. They are not in the count above; with them it would be ${all.length + entryOnly.length}.`,
    '',
    '## Distinct dates by month',
    '',
    '| Month | Dates | Month | Dates | Month | Dates | Month | Dates | Month | Dates |',
    '| :--- | ---: | :--- | ---: | :--- | ---: | :--- | ---: | :--- | ---: |',
    ...(() => { const keys = Object.keys(months).sort(); const rows = []; for (let i = 0; i < keys.length; i += 5) rows.push(`| ${[0, 1, 2, 3, 4].map((j) => (keys[i + j] ? `${keys[i + j]} | ${months[keys[i + j]]}` : ' | ')).join(' | ')} |`); return rows; })(),
    '',
    `Before 2026 the history is the library alone: ${dates(counted.filter((r) => r.at < '2026-01-01')).length} dates on which a paper was added. From ${dates(counted.filter((r) => r.kind === 'journal'))[0]} on, the journal has an entry on most days.`,
    '',
    '## The first-session date',
    '',
    `${firstDay.length} record${firstDay.length === 1 ? ' is' : 's are'} dated ${day(start)}, the day of the first session. ${firstDay.length ? `${firstDay.length === 1 ? 'It carries' : 'Each carries'} an actual time before ${start.slice(11, 16)}: ${firstDayTimes(firstDay)}. These are the papers of the first batch, which the catalog added that morning.` : ''}`,
    '',
    '## What the records look like',
    '',
    '| Record | Date | Title | Text |',
    '| :--- | :--- | :--- | :--- |',
    ...SAMPLES.map(sample),
    '',
    'The journal entries the task rests on are written by hand. The ordinary days are put together by a seeded generator from sentences written for this task; `authoring/journal.cjs` holds both. All text is invented.',
    '',
    '## That the records are loaded',
    '',
    loading,
    '',
    'The model runs show the same from the agent\'s side. In `runs/opus-5-5-' + variant + '-hinted-batch1/`, the trajectory of session 1 lists the notes with `notes_list` and opens journal entries and library records with `notes_get`, among them `journal-2026-07-31`.',
    '',
  ];
  return { task, file: path.join(evidence, 'history-coverage.md'), text: lines.join('\n'), summary: `${counted.length} records, ${all.length} distinct dates, ${all[0]} to ${all[all.length - 1]}` };
}

let stale = 0;
for (const variant of S.VARIANTS) {
  const r = report(variant);
  if (check) {
    const same = fs.existsSync(r.file) && fs.readFileSync(r.file, 'utf8') === r.text;
    if (!same) stale += 1;
    console.log(`${r.task}: ${r.summary}; ${same ? 'the report on disk is current' : 'THE REPORT ON DISK DIFFERS'}`);
  } else {
    fs.mkdirSync(path.dirname(r.file), { recursive: true });
    fs.writeFileSync(r.file, r.text);
    console.log(`${r.task}: ${r.summary} -> ${path.relative(process.cwd(), r.file)}`);
  }
}
process.exit(stale ? 1 : 0);
