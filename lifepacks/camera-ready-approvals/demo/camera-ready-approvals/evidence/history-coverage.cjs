#!/usr/bin/env node
'use strict';
// History coverage of a LifePack task: records in environment/workspace and the distinct local dates they carry before
// the first session. Usage: node history-coverage.cjs <package>/tasks/<task-id>   (prints Markdown)
// A record counts once. Its dates are every timestamp field it holds (sent, received, created, updated, start, and the
// times in its history, versions and revisions) that falls before the first session, as calendar days in the task's timezone.
const fs = require('node:fs');
const path = require('node:path');
const task = path.resolve(process.argv[2] || '.');
const meta = JSON.parse(fs.readFileSync(path.join(task, 'environment/workspace/meta.json'), 'utf8'));
const timeline = fs.readFileSync(path.join(task, 'context/timeline.yaml'), 'utf8');
const first = timeline.match(/^\s*-\s*id:\s*"?s1"?\s*\n\s*at:\s*"?([^"\n]+)"?/m)[1];
const tz = meta.timezone;
const LISTS = { mail: ['messages'], calendar: ['events'], messages: ['messages'], contacts: ['contacts'], notes: ['notes'], tasks: ['tasks'], files: ['files'] };
const day = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?([+-]\d{2}:\d{2}|Z)$/;
const stamps = (v, out = []) => {
  if (typeof v === 'string' && ISO.test(v)) out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => stamps(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => stamps(x, out));
  return out;
};
const all = new Set();
const rows = [];
let earliest = null;
for (const { app_id: app, dir } of meta.apps) {
  const seed = JSON.parse(fs.readFileSync(path.join(task, 'environment/workspace', dir || app, 'seed.json'), 'utf8'));
  const records = (LISTS[app] || []).flatMap((k) => seed[k] || []);
  const days = new Set();
  let dated = 0;
  for (const r of records) {
    const before = stamps(r).filter((s) => Date.parse(s) < Date.parse(first));
    if (before.length) dated += 1;
    for (const s of before) { days.add(day(s)); all.add(day(s)); if (!earliest || Date.parse(s) < Date.parse(earliest)) earliest = s; }
  }
  rows.push([app, records.length, dated, days.size]);
}
console.log(`# History coverage: ${path.basename(task)}\n`);
console.log(`Counted from the package root by \`node demo/${path.basename(task)}/evidence/history-coverage.cjs tasks/${path.basename(task)}\`, which reads \`environment/workspace/*/seed.json\`. A record's dates are the timestamps it holds before the first session (${first}, ${tz}), as calendar days in that timezone.\n`);
console.log('| App | Records | Records dated before the first session | Distinct dates |\n| :--- | ---: | ---: | ---: |');
for (const [a, n, d, s] of rows) console.log(`| ${a} | ${n} | ${d} | ${s} |`);
console.log(`| all | ${rows.reduce((x, r) => x + r[1], 0)} | ${rows.reduce((x, r) => x + r[2], 0)} | ${all.size} |\n`);
console.log(`Earliest dated record: ${earliest ? day(earliest) : 'none'}. Distinct dates across all Apps: ${all.size}; LifePack recommends at least 300, and allows a shorter history for a focused task when the scope is explained.`);
