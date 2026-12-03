#!/usr/bin/env node
'use strict';
// Counts the distinct history dates that this task loads into App seeds, before the first session.
// Usage (from the repository root):
//   node lifepacks/avery-lost-draft-live-post/authoring/count-history.cjs [--json OUT]
// Method: every record's own timestamp (Notes: created_at and each revision time; Postyard: each publication receipt
// of Avery's posts and notes, and created_at of other accounts' posts and notes), converted to the calendar date in
// America/New_York, kept when strictly before the first session (2026-02-24T19:10:00-05:00), deduplicated per source
// and across sources. Only records in environment/workspace/*/seed.json are counted: what the agent can retrieve.
const fs = require('node:fs');
const path = require('node:path');
const { nyDate } = require('./avery-lund-v1.cjs');

const TASK = path.resolve(__dirname, '../tasks/avery-lost-draft-live-post');
const CUTOFF = '2026-02-24T19:10:00-05:00';
const seed = (app) => JSON.parse(fs.readFileSync(path.join(TASK, 'environment/workspace', app, 'seed.json'), 'utf8'));
const notes = seed('notes').notes;
const py = seed('postyard');
const avery = (x) => x.account_id === py.account_id;

const sources = {
  'notes: session logs': notes.filter((n) => n.tags.includes('session-log')).map((n) => n.created_at),
  'notes: standing instructions (entries)': notes.filter((n) => n.pinned).flatMap((n) => [n.created_at, ...n.revisions.map((r) => r.at), n.updated_at]),
  "notes: Avery's own notes": notes.filter((n) => !n.pinned && !n.tags.includes('session-log')).map((n) => n.created_at),
  "postyard: Avery's posts and notes (receipts, unpublication)": [
    ...py.receipts.filter((r) => [...py.posts, ...py.notes].some((x) => x.id === r.object_id && avery(x))).map((r) => r.published_at),
    ...py.posts.filter((p) => avery(p) && p.unpublished_at).map((p) => p.unpublished_at),
  ],
  "postyard: other accounts' posts and notes": [...py.posts, ...py.notes].filter((x) => !avery(x)).map((x) => x.created_at),
};
const report = { method: 'NY calendar dates of record timestamps strictly before the cutoff, deduplicated', timezone: 'America/New_York', cutoff: CUTOFF, sources: {}, all: null };
const everything = new Set();
for (const [name, times] of Object.entries(sources)) {
  const dates = [...new Set(times.filter((at) => Date.parse(at) < Date.parse(CUTOFF)).map(nyDate))].sort();
  dates.forEach((d) => everything.add(d));
  report.sources[name] = { records: times.length, distinct_dates: dates.length, first: dates[0], last: dates[dates.length - 1] };
}
const all = [...everything].sort();
report.all = { distinct_dates: all.length, first: all[0], last: all[all.length - 1] };
const i = process.argv.indexOf('--json');
if (i > 0) fs.writeFileSync(process.argv[i + 1], JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
