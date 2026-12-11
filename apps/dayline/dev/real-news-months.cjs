#!/usr/bin/env node
'use strict';
// The real-news snapshot's coverage by month, counted from data/real-news/seed.json, the file the page loads (the reader's
// reads and saves in it are synthetic and are not editions, so they are not counted). Months run from the archive's start
// (dev/real-news-sources.json, the Wikipedia source's history.from) to the month of the snapshot's clock.
//   node dev/real-news-months.cjs [--check]      --check exits 1 when a month in the window has no edition
const fs = require('node:fs'), path = require('node:path');
const PKG = path.resolve(__dirname, '..');

function months(seed, clock, from) {
  const start = from.slice(0, 7), end = clock.slice(0, 7), rows = [];
  for (let y = +start.slice(0, 4), m = +start.slice(5); ; m++) {
    if (m > 12) { y++; m = 1; }
    const key = y + '-' + String(m).padStart(2, '0');
    rows.push({month: key, editions: 0, bySource: {}, newest: null, oldest: null});
    if (key === end) break;
  }
  const at = new Map(rows.map(r => [r.month, r]));
  for (const e of seed.editions) {
    const r = at.get(e.published_at.slice(0, 7));
    if (!r) continue;
    r.editions++; r.bySource[e.outlet_id] = (r.bySource[e.outlet_id] || 0) + 1;
    if (!r.oldest || e.published_at < r.oldest) r.oldest = e.published_at;
    if (!r.newest || e.published_at > r.newest) r.newest = e.published_at;
  }
  return rows;
}
function load() {
  const seed = require('../data/real-news/seed.json'), clock = require('../data/real-news/clock.json').initial_time;
  const from = require('./real-news-sources.json').sources.find(s => s.history).history.from;
  return {seed, clock, from, rows: months(seed, clock, from)};
}
module.exports = {months, load};

if (require.main === module) {
  const {seed, clock, from, rows} = load();
  const sources = [...new Set(seed.editions.map(e => e.outlet_id))].sort();
  console.log('| Month | Editions | ' + sources.join(' | ') + ' |');
  console.log('| --- | ---: | ' + sources.map(() => '---:').join(' | ') + ' |');
  for (const r of rows) console.log('| ' + r.month + ' | ' + r.editions + ' | ' + sources.map(s => r.bySource[s] || 0).join(' | ') + ' |');
  const total = rows.reduce((n, r) => n + r.editions, 0);
  console.log('| **Total** | **' + total + '** | ' + sources.map(s => rows.reduce((n, r) => n + (r.bySource[s] || 0), 0)).join(' | ') + ' |');
  console.log('\nWindow ' + from + ' to ' + clock.slice(0, 10) + '; ' + seed.editions.length + ' editions in the snapshot, ' + (seed.editions.length - total) + ' outside the window.');
  const empty = rows.filter(r => !r.editions);
  if (process.argv.includes('--check') && empty.length) { console.error('No edition in: ' + empty.map(r => r.month).join(', ')); process.exit(1); }
}
