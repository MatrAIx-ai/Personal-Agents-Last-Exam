#!/usr/bin/env node
'use strict';
// Coverage report for the Hyott data: every record kind counted by month, real (crawled) and generated kept apart,
// plus the gaps (zero-supply, zero-result dates, fallback-only cities). Reads only dataset/*.json and the seeds.
//   node apps/hyott/scripts/coverage.cjs           write dataset/coverage.json and print the summary
//   node apps/hyott/scripts/coverage.cjs --check   fail if dataset/coverage.json differs from a fresh count
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(pkg, f), 'utf8'));
const hotels = read('dataset/hotels.json'), rates = read('dataset/rates.json');
const seeds = fs.readdirSync(path.join(pkg, 'fixtures/users')).filter(f => f.endsWith('.json')).sort().map(f => read('fixtures/users/' + f)).concat([read('fixtures/minimal.json')]);

const month = d => String(d).slice(0, 7);
const bump = (o, ...keys) => { let t = o; keys.slice(0, -1).forEach(k => { t = t[k] = t[k] || {}; }); const k = keys.at(-1); t[k] = (t[k] || 0) + 1; };
const sortObj = o => (o && typeof o === 'object' && !Array.isArray(o)) ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sortObj(o[k])])) : o;

// Real: one record per city, sampled stay date and property, as crawled in December 2026.
const real = { total: 0, by_month: {}, status: {}, record_level: {}, points_state: {}, fallback: {}, origin: {} };
for (const r of rates.records) {
  const m = month(r.stay_date);
  real.total++; bump(real.by_month, m);
  bump(real.status, r.status, m); bump(real.record_level, r.record_level, m); bump(real.points_state, r.points_state, m);
  bump(real.fallback, r.fallback ? 'fallback_list' : 'city_list', m); bump(real.origin, (r.provenance && r.provenance.origin) || 'missing');
}
const properties = { total: hotels.properties.length, by_brand: {} };
hotels.properties.forEach(p => bump(properties.by_brand, p.brand || 'unknown'));

// Generated: accounts, reservations (by stay month and payment) and points ledger entries (by month and kind).
const generated = { accounts: 0, guest_profiles: 0, reservations: { total: 0, by_month: {}, payment: {}, status: {}, origin: {} }, ledger: { total: 0, by_month: {}, kind: {}, origin: {} } };
for (const s of seeds) {
  generated.accounts++; generated.guest_profiles += (s.guest_profiles || []).length;
  for (const r of s.reservations || []) {
    const g = generated.reservations; g.total++; bump(g.by_month, month(r.check_in)); bump(g.payment, r.payment, month(r.check_in)); bump(g.status, r.status); bump(g.origin, (r.provenance && r.provenance.origin) || 'missing');
  }
  for (const e of s.ledger || []) { const g = generated.ledger; g.total++; bump(g.by_month, month(e.at)); bump(g.kind, e.kind, month(e.at)); bump(g.origin, e.origin || 'missing'); }
}

const gaps = {
  zero_supply_cities: hotels.cities.filter(c => c.zero_supply).map(c => c.name),
  fallback_only_cities: hotels.cities.filter(c => c.fallback_only).map(c => c.name),
  zero_result_dates: Object.fromEntries(hotels.cities.filter(c => !c.zero_supply && (c.zero_result_dates || []).length).map(c => [c.name, c.zero_result_dates])),
  stay_dates: [...new Set(hotels.cities.flatMap(c => c.stay_dates))].sort(),
  generated_unavailable_states: 0,
  notes: [
    'Rates exist only for the sampled stay dates (Wednesdays and Saturdays, Dec 16, 2026 to Mar 27, 2027); other nights are refused, not filled in.',
    'Generated reservations are priced from a real record of the same property (same weekday, nearest sampled month) with documented month and year factors; they never create a sold-out or unavailable state.',
    'Taxes were not recorded (the reference site shows them only at the booking step).',
    'No hotel photographs: none in the materials is licensed for redistribution.'
  ]
};
if (rates.records.some(r => (r.provenance || {}).origin !== 'real')) throw new Error('A dataset record is not labelled real.');
const report = sortObj({ schema: 'hyott.coverage.v1', dataset: { hotels: hotels.version, rates: rates.version }, cities: hotels.cities.length, properties, real, generated, gaps });
report.gaps.stay_dates = gaps.stay_dates; report.gaps.notes = gaps.notes;
const text = JSON.stringify(report, null, 2) + '\n', file = path.join(pkg, 'dataset/coverage.json');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { console.error('dataset/coverage.json is out of date; run node apps/hyott/scripts/coverage.cjs'); process.exit(1); }
  console.log(`${real.total} real records; OK: coverage.json matches the dataset and seeds`); process.exit(0);
}
fs.writeFileSync(file, text);
const months = Object.keys(real.by_month).sort();
console.log('month    real  bookable  unavail  temp  opening  pts-bookable  pts-not-rec  pts-unavail | gen-res  gen-ledger');
const g = (o, k, m) => (o[k] && o[k][m]) || 0;
for (const m of [...new Set([...months, ...Object.keys(generated.reservations.by_month), ...Object.keys(generated.ledger.by_month)])].sort())
  console.log([m, real.by_month[m] || 0, g(real.status, 'bookable', m), g(real.status, 'unavailable', m), g(real.status, 'temp-unavailable', m), g(real.status, 'opening', m),
    g(real.points_state, 'bookable', m), g(real.points_state, 'not-recorded', m), g(real.points_state, 'unavailable', m), '|', generated.reservations.by_month[m] || 0, generated.ledger.by_month[m] || 0].join('\t'));
console.log(`real ${real.total} records, ${properties.total} properties, ${hotels.cities.length} cities; generated ${generated.accounts} accounts, ${generated.reservations.total} reservations, ${generated.ledger.total} ledger entries`);
console.log(`zero supply: ${gaps.zero_supply_cities.join(', ')}; fallback only: ${gaps.fallback_only_cities.join(', ')}; zero-result dates: ${Object.entries(gaps.zero_result_dates).map(([c, d]) => c + ' ' + d.length).join(', ')}`);
