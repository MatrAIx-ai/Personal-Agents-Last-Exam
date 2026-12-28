#!/usr/bin/env node
'use strict';
// Monthly coverage report by source for the Roadmere Car Rental dataset (real snapshot plus the derived history),
// counted by pickup date at the one location, Washington DC Union Station (WAS-UNION), in America/New_York.
// Writes evidence/coverage.json; `--check` compares with the committed file instead of writing.
//   node scripts/coverage.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const K = require('../src/catalog.cjs');
const OUT = path.join(__dirname, '..', 'evidence', 'coverage.json');
const WINDOW = { start: '2025-01-01', end: '2026-12-31', time_zone: 'America/New_York', location_code: 'WAS-UNION' };

const days = [];
for (let t = Date.parse(WINDOW.start + 'T12:00:00Z'); t <= Date.parse(WINDOW.end + 'T12:00:00Z'); t += 86400000) days.push(new Date(t).toISOString().slice(0, 10));
const all = [...K.SNAPSHOT.records, ...K.HISTORY.records].filter(r => r.location_code === WINDOW.location_code);
const inWindow = r => r.date >= WINDOW.start && r.date <= WINDOW.end;
const empty = () => ({ rows: 0, pay_now_totals: 0, pay_later_totals: 0, pay_now_not_offered: 0, dates: new Set(), classes: new Set() });
const add = (s, r) => {
  s.rows++; s.pay_now_totals += r.pay_now_total_cents != null; s.pay_later_totals += r.pay_later_total_cents != null; s.pay_now_not_offered += !r.pay_now_offered;
  s.dates.add(r.date); s.classes.add(r.class_code); return s;
};
const side = s => ({ class_day_rows: s.rows, pay_now_totals: s.pay_now_totals, pay_later_totals: s.pay_later_totals, pay_now_not_offered: s.pay_now_not_offered,
  distinct_dates: s.dates.size, classes: s.classes.size, earliest: s.dates.size ? [...s.dates].sort()[0] : null, latest: s.dates.size ? [...s.dates].sort().at(-1) : null });
const ranges = list => {
  const out = [];
  for (const d of list) {
    const last = out.at(-1);
    if (last && Date.parse(d) - Date.parse(last.to) === 86400000) last.to = d; else out.push({ from: d, to: d });
  }
  return out.map(r => r.from === r.to ? r.from : `${r.from} to ${r.to}`);
};

const months = new Map();
for (const d of days) {
  const m = d.slice(0, 7);
  if (!months.has(m)) months.set(m, { month: m, real: empty(), synthetic: empty(), days: [] });
  months.get(m).days.push(d);
}
for (const r of all.filter(inWindow)) add(months.get(r.date.slice(0, 7))[r.provenance.kind], r);
const missing = m => m.days.filter(d => !m.real.dates.has(d) && !m.synthetic.dates.has(d));
const gapDates = [...months.values()].flatMap(m => missing(m));
const gen = K.HISTORY.records[0].provenance;
const real = all.filter(r => inWindow(r) && r.provenance.kind === 'real').reduce(add, empty());
const synthetic = all.filter(r => inWindow(r) && r.provenance.kind === 'synthetic').reduce(add, empty());
const report = {
  title: 'Roadmere Car Rental dataset coverage by month and source',
  window: WINDOW,
  sources: {
    real: `dataset/snapshot.json: the rental booking search crawl of Dec 2 to 3, 2026 (${K.SNAPSHOT.records.length} class-day rows, pickup dates Dec 9 to 30, 2026, 3-day Pay Now and Pay Later checkout totals)`,
    synthetic: `dataset/history.json: ${gen.generator} ${gen.version}, seed ${gen.seed}, derived from the real snapshot (never real)`,
  },
  totals: { real: side(real), synthetic: side(synthetic), real_outside_window: side(all.filter(r => !inWindow(r)).reduce(add, empty())) },
  months: [...months.values()].map(m => ({ month: m.month, dates_in_month: m.days.length, real: side(m.real), synthetic: side(m.synthetic), gaps: ranges(missing(m)) })),
  gaps: [
    { dates: ranges(gapDates.filter(d => d >= '2026-12-01' && d <= '2026-12-08')), reason: 'Pickup dates Dec 1 to 8, 2026 fall between the end of the derived history (Nov 30, 2026) and the first crawled pickup date (Dec 9, 2026); they were not crawled and are not generated. Search returns no cars.' },
    { dates: ranges(gapDates.filter(d => d === '2026-12-31')), reason: 'Dec 31, 2026 was not in the crawl (pickup dates Dec 9 to 30) and is not generated. Search returns no cars.' },
    { dates: ranges(gapDates.filter(d => d < '2026-12-01')), reason: 'None expected: the derived history covers every date from Jan 1, 2025 to Nov 30, 2026.' },
  ],
};
const text = JSON.stringify(report, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text) { console.error('evidence/coverage.json is out of date: run node scripts/coverage.cjs'); process.exit(1); }
  console.log('coverage ok');
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, text);
  console.log(`wrote evidence/coverage.json: real ${report.totals.real.class_day_rows} rows on ${report.totals.real.distinct_dates} dates, synthetic ${report.totals.synthetic.class_day_rows} rows on ${report.totals.synthetic.distinct_dates} dates; gaps ${report.gaps.map(g => g.dates.join(', ') || 'none').join('; ')}`);
}
