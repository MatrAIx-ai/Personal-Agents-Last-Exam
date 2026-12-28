#!/usr/bin/env node
'use strict';
// Monthly coverage report by route and source for the Heronwing Airways dataset (real snapshot plus the derived
// history), counted by scheduled local departure date in America/New_York (both airports are Eastern).
// Writes evidence/coverage.json; `--check` compares with the committed file instead of writing.
//   node scripts/coverage.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const C = require('../src/catalog.cjs');
const OUT = path.join(__dirname, '..', 'evidence', 'coverage.json');
const WINDOW = { start: '2025-01-01', end: '2026-12-31', time_zone: 'America/New_York' };
const ROUTES = [['ATL', 'JFK'], ['JFK', 'ATL']];

const days = [];
for (let t = Date.parse(WINDOW.start + 'T12:00:00Z'); t <= Date.parse(WINDOW.end + 'T12:00:00Z'); t += 86400000) days.push(new Date(t).toISOString().slice(0, 10));
const weekday = d => new Date(d + 'T12:00:00Z').getUTCDay();
const all = [...C.SNAPSHOT.records, ...C.HISTORY.records];
const inWindow = r => r.date >= WINDOW.start && r.date <= WINDOW.end;
const empty = () => ({ flights: 0, cabin_offers: 0, sold_out_offers: 0, dates: new Set() });
const add = (s, r) => { s.flights++; s.cabin_offers += r.fares.length; s.sold_out_offers += r.fares.filter(f => f.total_cents == null).length; s.dates.add(r.date); return s; };
const side = s => ({ flights: s.flights, cabin_offers: s.cabin_offers, sold_out_offers: s.sold_out_offers, distinct_dates: s.dates.size,
  earliest: s.dates.size ? [...s.dates].sort()[0] : null, latest: s.dates.size ? [...s.dates].sort().at(-1) : null });
const ranges = list => {
  const out = [];
  for (const d of list) {
    const last = out.at(-1);
    if (last && Date.parse(d) - Date.parse(last.to) === 86400000) last.to = d; else out.push({ from: d, to: d });
  }
  return out.map(r => r.from === r.to ? r.from : `${r.from} to ${r.to}`);
};

const routeReport = (from, to) => {
  const rows = all.filter(r => r.from_code === from && r.to_code === to);
  const months = new Map();
  for (const d of days) {
    const m = d.slice(0, 7);
    if (!months.has(m)) months.set(m, { month: m, real: empty(), synthetic: empty(), days: [] });
    months.get(m).days.push(d);
  }
  for (const r of rows.filter(inWindow)) add(months.get(r.date.slice(0, 7))[r.provenance.kind], r);
  const missing = m => m.days.filter(d => !m.real.dates.has(d) && !m.synthetic.dates.has(d));
  const wednesdaysOnly = from === 'JFK';
  return {
    route: `${from} to ${to}`,
    days_with_flights: wednesdaysOnly ? 'Wednesdays only' : 'every day',
    totals: {
      real: side(rows.filter(r => inWindow(r) && r.provenance.kind === 'real').reduce(add, empty())),
      synthetic: side(rows.filter(r => inWindow(r) && r.provenance.kind === 'synthetic').reduce(add, empty())),
      real_outside_window: side(rows.filter(r => !inWindow(r)).reduce(add, empty())),
    },
    months: [...months.values()].map(m => ({
      month: m.month, real: side(m.real), synthetic: side(m.synthetic), dates_in_month: m.days.length,
      gaps: ranges(missing(m).filter(d => !wednesdaysOnly || weekday(d) === 3)),
      ...(wednesdaysOnly ? { days_other_than_wednesday: m.days.filter(d => weekday(d) !== 3).length } : {}),
    })),
  };
};

const routes = ROUTES.map(([f, t]) => routeReport(f, t));
const sum = key => routes.reduce((s, r) => s + r.totals[key].flights, 0);
const datesOf = kind => new Set(all.filter(r => inWindow(r) && r.provenance.kind === kind).map(r => r.date));
const otherDays = days.filter(d => weekday(d) !== 3).length;
const gen = C.HISTORY.records[0].provenance;
const report = {
  title: 'Heronwing Airways dataset coverage by month, route and source',
  window: WINDOW,
  sources: {
    real: 'dataset/snapshot.json: the airline booking search crawl of Dec 2 to 3, 2026 (431 flights; 36 of them depart Jan 1 to 3, 2027 and are counted outside the window)',
    synthetic: `dataset/history.json: ${gen.generator} ${gen.version}, seed ${gen.seed}, derived from the real snapshot (never real)`,
  },
  totals: {
    real_flights: sum('real'), synthetic_flights: sum('synthetic'), real_flights_outside_window: sum('real_outside_window'),
    real_distinct_dates: datesOf('real').size, synthetic_distinct_dates: datesOf('synthetic').size,
  },
  routes,
  gaps: [
    { route: 'ATL to JFK', dates: routes[0].months.flatMap(m => m.gaps), reason: 'None expected: ATL to JFK has flights on every date of the window.' },
    { route: 'JFK to ATL', dates: routes[1].months.flatMap(m => m.gaps), reason: 'Wednesday, Dec 30, 2026 is after the crawled JFK to ATL sample (Dec 9, 16 and 23, 2026) and is not derived; search returns no flights.' },
    { route: 'JFK to ATL', days_other_than_wednesday: otherDays, reason: 'By design: JFK to ATL was sampled on Wednesdays only, so the derived history includes JFK to ATL on Wednesdays only, matching the real sample. A return trip is written for a Wednesday.' },
  ],
};
const text = JSON.stringify(report, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text) { console.error('evidence/coverage.json is out of date: run node scripts/coverage.cjs'); process.exit(1); }
  console.log('coverage ok');
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, text);
  console.log(`wrote evidence/coverage.json: real ${report.totals.real_flights} flights on ${report.totals.real_distinct_dates} dates (plus ${report.totals.real_flights_outside_window} after the window), synthetic ${report.totals.synthetic_flights} flights on ${report.totals.synthetic_distinct_dates} dates; gaps ${report.gaps.map(g => g.dates ? g.dates.join(', ') || 'none' : g.days_other_than_wednesday + ' non-Wednesdays').join('; ')}`);
}
