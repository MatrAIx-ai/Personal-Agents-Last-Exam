#!/usr/bin/env node
'use strict';
// History coverage: the distinct calendar dates (local date of each timestamp) that the starting records hold
// before the first session, per App instance and in total.
//
//   node lifepacks/visa-bound-conference-trip/authoring/history.cjs
//
// Every offset-aware timestamp in environment/workspace/<instance>/seed.json counts, at or before the first
// session (2027-08-24T21:00:00-05:00). Future items (calendar entries, flights, certificate dates) are left out.
const fs = require('node:fs');
const path = require('node:path');
const W = path.resolve(__dirname, '../tasks/visa-bound-conference-trip/environment/workspace');
const meta = JSON.parse(fs.readFileSync(path.join(W, 'meta.json'), 'utf8'));
const first = Date.parse(meta.simulated_time);
const all = new Set(), rows = [];
for (const {dir} of meta.apps) {
  const dates = new Set();
  const walk = v => {
    if (typeof v === 'string') { const m = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.exec(v); if (m && Date.parse(v) <= first) dates.add(m[1]); }
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(JSON.parse(fs.readFileSync(path.join(W, dir, 'seed.json'), 'utf8')));
  dates.forEach(d => all.add(d));
  const sorted = [...dates].sort();
  rows.push(dir.padEnd(15) + String(dates.size).padStart(4) + '  ' + (sorted.length ? sorted[0] + ' to ' + sorted.at(-1) : '-'));
}
const sorted = [...all].sort();
console.log('instance        dates  span');
for (const r of rows) console.log(r);
console.log('all'.padEnd(15) + String(all.size).padStart(4) + '  ' + sorted[0] + ' to ' + sorted.at(-1));
