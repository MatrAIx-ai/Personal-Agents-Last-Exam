#!/usr/bin/env node
'use strict';
// Counts the distinct history dates that this task loads into App seeds, before the first session.
// Usage (from the repository root):
//   node lifepacks/avery-unverified-drag-test/authoring/count-history.cjs [--json OUT]
// Method: every record's own timestamp (Notes: created_at, each revision time and updated_at), converted to the
// calendar date in America/New_York, kept when strictly before the first session (2026-05-16T09:10:00-04:00),
// deduplicated per source and across sources. Only seeds the task loads now are counted (Notes). The Tumblebar
// Recent activity seed is also loaded when using the local #355 overlay.
const fs = require('node:fs');
const path = require('node:path');
const { nyDate } = require('./avery-lund-v1.cjs');

const TASK = path.resolve(__dirname, '../tasks/avery-unverified-drag-test');
const CUTOFF = '2026-05-16T09:10:00-04:00';
const seed = (app) => JSON.parse(fs.readFileSync(path.join(TASK, 'environment/workspace', app, 'seed.json'), 'utf8'));
const notes = seed('notes').notes;
const activity = seed('tumblebar').accounts[0].activity;

const sources = {
  'notes: session logs (shared pack)': notes.filter((n) => n.tags.includes('session-log') && !n.tags.includes('game')).map((n) => n.created_at),
  'notes: session logs (game, this task)': notes.filter((n) => n.tags.includes('game')).map((n) => n.created_at),
  'notes: standing instructions (entries and Checks lines)': notes.filter((n) => n.pinned).flatMap((n) => [n.created_at, ...n.revisions.map((r) => r.at), n.updated_at]),
  "notes: Avery's own notes": notes.filter((n) => !n.pinned && !n.tags.includes('session-log')).map((n) => n.created_at),
};
const dates = (times) => [...new Set(times.filter((at) => Date.parse(at) < Date.parse(CUTOFF)).map(nyDate))].sort();
const report = { method: 'NY calendar dates of record timestamps strictly before the cutoff, deduplicated', timezone: 'America/New_York', cutoff: CUTOFF, sources: {}, all: null, not_counted: {} };
const everything = new Set();
for (const [name, times] of Object.entries(sources)) {
  const d = dates(times);
  d.forEach((x) => everything.add(x));
  report.sources[name] = { records: times.length, distinct_dates: d.length, first: d[0], last: d[d.length - 1] };
}
const all = [...everything].sort();
report.all = { distinct_dates: all.length, first: all[0], last: all[all.length - 1] };
const act = dates(activity.map((a) => a.start));
const phone = dates(activity.filter((a) => a.device === 'phone').map((a) => a.start));
report.integration_overlay = { distinct_dates: new Set([...all, ...act]).size, phone_dates: phone.length };
report.not_counted['tumblebar: Recent activity (excluded from the Notes-only build)'] = { records: activity.length, distinct_dates: act.length, phone_dates: phone.length, first: act[0], last: act[act.length - 1], new_dates_beyond_notes: act.filter((d) => !everything.has(d)).length };
const i = process.argv.indexOf('--json');
if (i > 0) fs.writeFileSync(process.argv[i + 1], JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
