'use strict';
// Coverage over the delivered seed: counts, monthly distribution on each
// source's authoritative date field, distinct dates, provenance labels.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const seedPath = path.join(__dirname, '..', 'dataset/seeds/resort-001.json');
const raw = fs.readFileSync(seedPath);
const seed = JSON.parse(raw);
const fields = { pass_products: 'observed_date', lesson_offerings: 'observed_date', rental_offerings: 'observed_date',
  lifts: 'status_date', trails: 'status_date', snow_reports: 'report_date', passes: 'purchase_date',
  lessons: 'lesson_date', rentals: 'pickup_date' };
const out = { seed: 'dataset/seeds/resort-001.json', sha256: crypto.createHash('sha256').update(raw).digest('hex'),
  bytes: raw.length, timezone: 'America/Los_Angeles', window: '2025-01-01..2026-12-31',
  counts: {}, monthly: {}, distinct_dates: {}, provenance: {} };
const allDates = new Set();
for (const [coll, f] of Object.entries(fields)) {
  out.counts[coll] = seed[coll].length;
  out.monthly[coll] = {};
  const dates = new Set();
  for (const r of seed[coll]) {
    const d = String(r[f]).slice(0, 10);
    if (d >= '2025-01-01' && d <= '2026-12-31') { dates.add(d); allDates.add(d); }
    const m = d.slice(0, 7);
    out.monthly[coll][m] = (out.monthly[coll][m] || 0) + 1;
    out.provenance[r.provenance] = (out.provenance[r.provenance] || 0) + 1;
  }
  out.distinct_dates[coll] = dates.size;
}
out.counts.guests = seed.guests.length;
out.distinct_dates.deduplicated_total = allDates.size;
out.earliest = [...allDates].sort()[0];
out.latest = [...allDates].sort().at(-1);
console.log(JSON.stringify(out, null, 2));
