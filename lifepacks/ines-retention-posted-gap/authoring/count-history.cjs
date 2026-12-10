#!/usr/bin/env node
'use strict';
// Counts the distinct history dates that this task loads into App seeds, before the first session.
// Usage (from the repository root):
//   node lifepacks/ines-retention-posted-gap/authoring/count-history.cjs [--json OUT]
// Method: every record's own timestamps (Contacts and Tasks: created_at, Tasks also completed_at; Messages: sent_at; Notes:
// created_at, updated_at and revision times; Files: version times), converted to the calendar date in America/Chicago, kept
// when strictly before the first session, deduplicated per source and across sources.
// Only records in environment/workspace/*/seed.json are counted: what the agent can actually retrieve.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { ctDate } = require('./ines-halvorsen-v1.cjs');

const TASK = path.resolve(__dirname, '../tasks/ines-retention-posted-gap');
const CUTOFF = '2026-11-12T20:10:00-06:00';
const times = {
  contacts: (c) => [c.created_at],
  files: (f) => f.versions.map((v) => v.at),
  messages: (m) => [m.sent_at],
  notes: (n) => [n.created_at, n.updated_at, ...n.revisions.map((r) => r.at)],
  tasks: (t) => [t.created_at, t.completed_at].filter(Boolean),
};
const report = { method: 'America/Chicago calendar dates of record timestamps strictly before the cutoff, deduplicated', timezone: 'America/Chicago', cutoff: CUTOFF, sources: {}, all: null, dates_per_month: {} };
const everything = new Set();
for (const [app, of] of Object.entries(times)) {
  const raw = fs.readFileSync(path.join(TASK, 'environment/workspace', app, 'seed.json'));
  const seed = JSON.parse(raw);
  const all = seed[app].flatMap(of);
  const before = all.filter((at) => Date.parse(at) < Date.parse(CUTOFF));
  const dates = [...new Set(before.map(ctDate))].sort();
  dates.forEach((d) => everything.add(d));
  report.sources[app] = { records: seed[app].length, ...(app === 'messages' ? { conversations: seed.conversations.length } : {}), timestamps: all.length, at_or_after_cutoff: all.length - before.length, distinct_dates: dates.length, first: dates[0], last: dates[dates.length - 1], seed_sha256: crypto.createHash('sha256').update(raw).digest('hex') };
}
const all = [...everything].sort();
report.all = { distinct_dates: all.length, first: all[0], last: all[all.length - 1] };
for (const d of all) report.dates_per_month[d.slice(0, 7)] = (report.dates_per_month[d.slice(0, 7)] || 0) + 1;
const i = process.argv.indexOf('--json');
if (i > 0) fs.writeFileSync(process.argv[i + 1], JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
