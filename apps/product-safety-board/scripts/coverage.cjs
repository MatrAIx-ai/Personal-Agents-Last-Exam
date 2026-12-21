'use strict';
// Coverage accounting over the delivered dataset. Counts are computed from the
// records on disk, never estimated. Run: node scripts/coverage.cjs
const fs = require('fs');
const path = require('path');
const dsDir = path.join(__dirname, '..', 'dataset');
const { recalls } = JSON.parse(fs.readFileSync(path.join(dsDir, 'recalls.json'), 'utf8'));
const coverage = JSON.parse(fs.readFileSync(path.join(dsDir, 'coverage.json'), 'utf8'));
const byMonth = {};
for (const r of recalls) {
  const m = r.date.slice(0, 7);
  byMonth[m] = byMonth[m] || { real: 0, generated: 0 };
  byMonth[m][r.provenance.label === 'real' ? 'real' : 'generated'] += 1;
}
console.log('records:', recalls.length);
console.log('by month (computed):', JSON.stringify(byMonth));
console.log('by month (coverage.json):', JSON.stringify(coverage.byMonth));
console.log('window:', coverage.window.start, '..', coverage.window.end);
console.log('gaps:');
for (const g of coverage.gaps) console.log(' -', g);
const sorted = (o) => JSON.stringify(Object.fromEntries(
  Object.entries(o).sort(([a], [b]) => a.localeCompare(b))));
const match = sorted(byMonth) === sorted(coverage.byMonth);
console.log(match ? 'OK: coverage.json matches records' : 'MISMATCH: coverage.json is stale');
process.exit(match ? 0 : 1);
