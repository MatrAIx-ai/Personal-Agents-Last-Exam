#!/usr/bin/env node
'use strict';
// Monthly coverage report by source for the Ironvale Rail dataset (real snapshot plus the derived history).
// Writes evidence/coverage.json; `--check` compares with the committed file instead of writing.
//   node scripts/coverage.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const C = require('../src/catalog.cjs');
const OUT = path.join(__dirname, '..', 'evidence', 'coverage.json');
const WINDOW = { start: '2025-01-01', end: '2026-12-31', time_zone: 'America/New_York' };

const days = [];
for (let t = Date.parse(WINDOW.start + 'T12:00:00Z'); t <= Date.parse(WINDOW.end + 'T12:00:00Z'); t += 86400000) days.push(new Date(t).toISOString().slice(0, 10));
const all = [...C.SNAPSHOT.records, ...C.HISTORY.records];
const months = new Map();
for (const d of days) {
  const m = d.slice(0, 7);
  if (!months.has(m)) months.set(m, { month: m, real: { trains: 0, fares: 0, sold_out: 0, dates: new Set() }, synthetic: { trains: 0, fares: 0, sold_out: 0, dates: new Set() }, days: [] });
  months.get(m).days.push(d);
}
let outside = 0;
for (const r of all) {
  const m = months.get(r.date.slice(0, 7));
  if (!m) { outside++; continue; }
  const s = m[r.provenance.kind];
  s.trains++; s.fares += r.fares.length; s.sold_out += r.fares.filter(f => f.sold_out).length; s.dates.add(r.date);
}
const ranges = list => {
  const out = [];
  for (const d of list) {
    const last = out.at(-1);
    if (last && Date.parse(d) - Date.parse(last.to) === 86400000) last.to = d; else out.push({ from: d, to: d });
  }
  return out.map(r => r.from === r.to ? r.from : `${r.from} to ${r.to}`);
};
const side = s => ({ trains: s.trains, fare_offers: s.fares, sold_out_offers: s.sold_out, distinct_dates: s.dates.size,
  earliest: s.dates.size ? [...s.dates].sort()[0] : null, latest: s.dates.size ? [...s.dates].sort().at(-1) : null });
const rows = [...months.values()].map(m => {
  const missing = m.days.filter(d => !m.real.dates.has(d) && !m.synthetic.dates.has(d));
  return { month: m.month, real: side(m.real), synthetic: side(m.synthetic), dates_in_month: m.days.length, gaps: ranges(missing) };
});
const total = kind => side(all.filter(r => r.provenance.kind === kind).reduce((s, r) => { s.trains++; s.fares += r.fares.length; s.sold_out += r.fares.filter(f => f.sold_out).length; s.dates.add(r.date); return s; }, { trains: 0, fares: 0, sold_out: 0, dates: new Set() }));
const report = {
  title: 'Ironvale Rail dataset coverage by month and source',
  route: 'New York Penn Station (NYP) to Washington Union Station (WAS), one direction',
  window: WINDOW,
  sources: {
    real: 'dataset/snapshot.json: the amtrak-com booking search crawl of Dec 2, 2026',
    synthetic: `dataset/history.json: ${C.HISTORY.records[0].provenance.generator} ${C.HISTORY.records[0].provenance.version}, seed ${C.HISTORY.records[0].provenance.seed}, derived from the real snapshot (never real)`,
  },
  totals: { real: total('real'), synthetic: total('synthetic'), records_outside_window: outside },
  months: rows,
  gaps: [
    { dates: rows.flatMap(r => r.gaps), reason: 'Travel dates in the window the December 2026 crawl did not return. They are not synthesized: search returns no trains for them.' },
    { dates: ['2027-01'], reason: 'The 298 real January 2027 records named in the plan are not in this repository and are not loaded. No January 2027 travel date returns trains. The forward crawl was not continued in this build: the reference site refused every request on 2026-12-28 (HTTP 403), and no more data was collected.' },
  ],
};
const text = JSON.stringify(report, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text) { console.error('evidence/coverage.json is out of date: run node scripts/coverage.cjs'); process.exit(1); }
  console.log('coverage ok');
} else {
  fs.writeFileSync(OUT, text);
  console.log(`wrote evidence/coverage.json: real ${report.totals.real.trains} trains on ${report.totals.real.distinct_dates} dates, synthetic ${report.totals.synthetic.trains} trains on ${report.totals.synthetic.distinct_dates} dates, gaps ${report.gaps[0].dates.join(', ')}`);
}
