'use strict';
// Coverage by month and source on the authoritative date fields, per-bundle
// and union, with the real-anchor (mixed provenance) share by record kind
// and month. Anchor records carry anonymised listing facts; see
// evidence/dataset/provenance.json and dataset/manifest.json.
const fs = require('node:fs'), path = require('node:path');
const fields = { venues: 'booked_at', vendors: 'booked_at', guests: 'rsvp_at',
  budget_items: 'recorded_at', timeline_items: 'due_date' };
// Evaluation window 2025-01..2026-12 (proposal); dates after it are the
// future planning horizon (weddings/timeline after the 2026-11-15 clock)
// and are counted separately in outside_window, not as in-window coverage.
const months = Array.from({ length: 24 }, (_, i) =>
  `${2025 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`);
const blank = () => Object.fromEntries(months.map(m => [m, 0]));
const perBundle = {}, union = {}, realShare = {}, outsideWindow = {};
for (const c of Object.keys(fields)) union[c] = blank();
let guests = 0, rsvps = 0, records = 0, anchorRecords = 0;
const kindTotals = {};
for (let b = 1; b <= 20; b++) {
  const id = 'wedding-' + String(b).padStart(3, '0');
  const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '../dataset/seeds', id + '.json'), 'utf8'));
  perBundle[id] = {};
  guests += seed.guests.length;
  rsvps += seed.guests.filter(g => g.rsvp_at).length;
  for (const coll of ['weddings', 'venues', 'vendors', 'guests', 'budget_items',
                      'checklist_items', 'timeline_items']) {
    kindTotals[coll] = kindTotals[coll] || { records: 0, anchor_records: 0 };
    for (const r of seed[coll]) {
      records++; kindTotals[coll].records++;
      if (r.provenance === 'mixed') { anchorRecords++; kindTotals[coll].anchor_records++; }
    }
  }
  for (const [coll, f] of Object.entries(fields)) {
    perBundle[id][coll] = blank();
    realShare[coll] = realShare[coll] ||
      Object.fromEntries(months.map(m => [m, { records: 0, anchor_records: 0, real_share: null }]));
    outsideWindow[coll] = outsideWindow[coll] || 0;
    for (const r of seed[coll]) {
      const m = String(r[f] || '').slice(0, 7);
      if (r[f] && !(m in perBundle[id][coll])) outsideWindow[coll]++;
      if (m in perBundle[id][coll]) {
        perBundle[id][coll][m]++; union[coll][m]++;
        realShare[coll][m].records++;
        if (r.provenance === 'mixed') realShare[coll][m].anchor_records++;
      }
    }
  }
}
for (const coll of Object.keys(realShare))
  for (const m of months) {
    const cell = realShare[coll][m];
    cell.real_share = cell.records ? +(cell.anchor_records / cell.records).toFixed(3) : null;
  }
for (const coll of Object.keys(kindTotals)) {
  const k = kindTotals[coll];
  k.real_share = k.records ? +(k.anchor_records / k.records).toFixed(3) : null;
}
console.log(JSON.stringify({
  bundles: 20, guests_total: guests, rsvps_total: rsvps,
  records_total: records, anchor_records_total: anchorRecords,
  real_share_overall: +(anchorRecords / records).toFixed(3),
  real_share_by_kind: kindTotals,
  real_share_by_kind_and_month: realShare,
  evaluation_window: '2025-01-01 through 2026-12-31', outside_window: outsideWindow,
  per_bundle: perBundle, union,
}, null, 2));
