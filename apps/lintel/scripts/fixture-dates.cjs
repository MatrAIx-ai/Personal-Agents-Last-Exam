'use strict';
// Date report for the smoke fixture: what dates its records represent, by month and by record
// type, counted in the account's time zone. It reads the fixture exactly as env.load_seed
// receives it. This is the smoke fixture's report, not the evaluation dataset's coverage report.
//   node scripts/fixture-dates.cjs [path/to/seed.json]
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const file = process.argv[2] || path.join(__dirname, '..', 'fixtures', 'minimal.json');
const bytes = fs.readFileSync(file);
const seed = JSON.parse(bytes);
const zone = seed.timezone;
const day = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
// A timestamp becomes its calendar date in the account's zone; a date-only value is already one.
// The date is assembled from formatToParts, so no locale's date layout matters.
const localDate = value => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const p = Object.fromEntries(day.formatToParts(new Date(value)).map(x => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day;
};

// The authoritative date of each record type: when the represented thing happened.
const FIELDS = {
  listings: 'listed_at', slots: 'start', tours: 'confirmed_at', applications: 'created_at', ledger: 'at',
  leases: 'start_date', renewals: 'issued_at', terms_requests: 'created_at', offers: 'issued_at', notices: 'confirmed_at',
  saved_searches: 'created_at', favorites: 'saved_at', messages: 'sent_at', notifications: 'created_at',
};
const UNDATED = ['landlords', 'agents', 'lease_templates'];
const rows = [];
for (const [collection, field] of Object.entries(FIELDS)) {
  for (const record of seed[collection]) rows.push({ collection, id: record.id, field, date: localDate(record[field]) });
}
const dates = rows.map(r => r.date).sort();
const byMonth = {};
for (const r of rows) {
  const month = r.date.slice(0, 7);
  byMonth[month] = byMonth[month] || { records: 0, dates: new Set(), types: {} };
  byMonth[month].records++;
  byMonth[month].dates.add(r.date);
  byMonth[month].types[r.collection] = (byMonth[month].types[r.collection] || 0) + 1;
}
const months = [];
for (let y = Number(dates[0].slice(0, 4)), m = Number(dates[0].slice(5, 7)); `${y}-${String(m).padStart(2, '0')}` <= dates.at(-1).slice(0, 7); m === 12 ? (y++, m = 1) : m++) {
  const key = `${y}-${String(m).padStart(2, '0')}`, entry = byMonth[key];
  months.push({ month: key, records: entry ? entry.records : 0, distinct_dates: entry ? entry.dates.size : 0, types: entry ? entry.types : {} });
}
const report = {
  scope: 'Smoke fixture only (fixtures/minimal.json). The evaluation dataset has its own report, evidence/data/coverage.md.',
  file: path.relative(process.cwd(), file), sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
  time_zone: zone, provenance: 'synthetic: every record is invented (see contribution/dataset.json)',
  date_fields: FIELDS, undated_collections: UNDATED,
  dated_records: rows.length, distinct_dates: new Set(dates).size, earliest: dates[0], latest: dates.at(-1),
  by_type: Object.fromEntries(Object.keys(FIELDS).map(c => [c, rows.filter(r => r.collection === c).length])),
  months_without_records: months.filter(m => m.records === 0).map(m => m.month),
  by_month: months,
};
console.log(JSON.stringify(report, null, 2));
