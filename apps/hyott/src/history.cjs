'use strict';
// hyott-history: deterministic derivation of past nightly prices (stay dates 2025-01-01 to 2026-11-30) from
// the real crawl snapshot. Every derived figure is labelled generated with this generator's name, version,
// seed and method. Rules:
//   - Only properties, room types and rate plans that the real snapshot recorded are used.
//   - A past night takes the real record of the same property on the same weekday (the crawl sampled
//     Wednesdays and Saturdays only), choosing the real record whose calendar month is closest.
//   - Cash rates are scaled by the fixed month factors below (target month over source month) and the
//     fixed year factor, then rounded to whole dollars, as the reference site shows them.
//   - Points prices stay on the captured award chart at the real record's category and award level;
//     Points + Cash points are half the award points (program rule), its cash part is scaled like cash.
//   - Only nights whose real source record was bookable with that figure are derived. The generator never
//     derives a sold-out, unavailable or points-unavailable state: those exist only where the crawl saw them.
const D = require('./dataset.cjs');

const GENERATOR = { name: 'hyott-history', version: '1.0.0' };
// Modeled parameters, fixed in code and recorded in contribution/dataset.json. They are not measured from
// any source; they only spread the real December to March prices across the year.
const MONTH_FACTOR = { 1: 0.92, 2: 0.95, 3: 1.0, 4: 1.02, 5: 1.04, 6: 1.06, 7: 1.05, 8: 1.03, 9: 1.04, 10: 1.06, 11: 0.98, 12: 0.96 };
const YEAR_FACTOR = { 2025: 0.97, 2026: 1.0 };
const WINDOW = { from: '2025-01-01', to: '2026-11-30' };

const weekday = date => new Date(`${date}T00:00:00Z`).getUTCDay();
const month = date => Number(date.slice(5, 7));
const monthGap = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 12 - d); };

// Deterministic PRNG (mulberry32) seeded from a string.
function rng(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function sourceRecord(propertyId, date, need) {
  const recs = (D.load().byProperty.get(propertyId) || []).filter(r => r.status === 'bookable' && weekday(r.stay_date) === weekday(date) && need(r));
  if (!recs.length) return null;
  return recs.slice().sort((a, b) => monthGap(month(a.stay_date), month(date)) - monthGap(month(b.stay_date), month(date)) || (a.stay_date < b.stay_date ? -1 : 1))[0];
}

// One derived night for a property and past date, or null when no real record supports it.
// payment: cash (needs the plan), points (needs a bookable points price), points_cash.
function derive(propertyId, date, { payment, plan = 'Member Rate', seed }) {
  if (date < WINDOW.from || date > WINDOW.to) throw new Error(`hyott-history only derives stay dates ${WINDOW.from} to ${WINDOW.to}.`);
  const need = payment === 'cash' ? r => r.rates.some(p => p.plan === plan)
    : payment === 'points' ? r => r.points_state === 'bookable' && r.points != null
      : r => r.points_cash != null && r.points_state !== 'unavailable';
  const src = sourceRecord(propertyId, date, need);
  if (!src) return null;
  const factor = (MONTH_FACTOR[month(date)] * YEAR_FACTOR[date.slice(0, 4)]) / (MONTH_FACTOR[month(src.stay_date)] * (YEAR_FACTOR[src.stay_date.slice(0, 4)] || 1));
  const scale = v => Math.round(v * factor);
  const out = { property_id: propertyId, stay_date: date, payment, fee_per_night: src.fee_per_night || 0, cancel_days: src.cancel_days,
    provenance: { origin: 'generated', generator: GENERATOR.name, version: GENERATOR.version, seed,
      method: `Derived from real record ${src.record_id} (same weekday, nearest month); cash x ${factor.toFixed(4)} (month and year factors), points on the captured award chart.`,
      derived_from: src.record_id } };
  if (payment === 'cash') { const p = src.rates.find(x => x.plan === plan); Object.assign(out, { plan: p.plan, prepaid: p.prepaid, nightly: scale(p.price) }); }
  else if (payment === 'points') Object.assign(out, { plan: 'Free Night Award', points: src.points });
  else Object.assign(out, { plan: 'Points + Cash', points: src.points_cash.points, cash: scale(src.points_cash.cash) });
  return out;
}

module.exports = { GENERATOR, MONTH_FACTOR, YEAR_FACTOR, WINDOW, rng, derive, weekday };
