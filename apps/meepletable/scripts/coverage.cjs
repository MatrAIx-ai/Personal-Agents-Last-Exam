'use strict';
// Coverage by month and source for the delivered seed bundle, with the
// real/mixed/synthetic split of each record kind. Games are "mixed": real
// catalogue facts plus invented acquired_at/status (named in invented_fields),
// so they count as mixed, not real. Dates fit the 2026-11-15T09:00 clock:
// games/sessions/waitlist/incidents have no 2026-12 records (nothing already
// happened after the clock); only forward reservations reach 2026-12. One bundle is delivered, so the per-bundle table and the
// union table are the same numbers, labelled as such.
// Authoritative date fields: games acquired_at, reservations starts_at,
// sessions checked_in_at, waitlist joined_at, incidents reported_at.
// Time zone America/Los_Angeles (timestamps carry their local offset).
const seed = require('../dataset/seeds/cafe-001.json');
const fields = { games: 'acquired_at', reservations: 'starts_at', sessions: 'checked_in_at', waitlist: 'joined_at', incidents: 'reported_at' };
const months = [];
for (let i = 0; i < 24; i++) months.push(`${2025 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`);
function table() {
  const out = {};
  for (const [coll, field] of Object.entries(fields)) {
    out[coll] = {};
    for (const month of months) {
      const rows = seed[coll].filter(r => String(r[field]).startsWith(month));
      const real = rows.filter(r => r.provenance === 'real').length;
      const mixed = rows.filter(r => r.provenance === 'mixed').length;
      out[coll][month] = { total: rows.length, real, mixed, synthetic: rows.length - real - mixed,
        real_share: rows.length ? Math.round(1000 * real / rows.length) / 10 : 0,
        mixed_share: rows.length ? Math.round(1000 * mixed / rows.length) / 10 : 0 };
    }
  }
  return out;
}
const counts = {}, totals = {};
for (const coll of ['games', 'copies', 'tables', 'groups', 'reservations', 'sessions', 'waitlist', 'incidents']) {
  counts[coll] = seed[coll].length;
  const real = seed[coll].filter(r => r.provenance === 'real').length;
  const mixed = seed[coll].filter(r => r.provenance === 'mixed').length;
  totals[coll] = { total: seed[coll].length, real, mixed, synthetic: seed[coll].length - real - mixed,
    real_share: seed[coll].length ? Math.round(1000 * real / seed[coll].length) / 10 : 0,
    mixed_share: seed[coll].length ? Math.round(1000 * mixed / seed[coll].length) / 10 : 0 };
}
const all = Object.values(totals).reduce((a, t) => ({ total: a.total + t.total, real: a.real + t.real, mixed: a.mixed + t.mixed }), { total: 0, real: 0, mixed: 0 });
console.log(JSON.stringify({
  bundle: 'dataset/seeds/cafe-001.json', timezone: 'America/Los_Angeles',
  authoritative_date_fields: fields, counts, totals_by_kind: totals,
  overall: { ...all, real_share: Math.round(1000 * all.real / all.total) / 10,
    mixed_share: Math.round(1000 * all.mixed / all.total) / 10 },
  per_bundle_monthly: table(),
  union_monthly: table(),
  note: 'One delivered bundle, so per-bundle and union are identical. Games are mixed: real ' +
    'public library catalogue facts plus invented acquired_at/status. Copies/tables/groups/' +
    'reservations/sessions/waitlist/incidents are fabricated private cafe records (guest and ' +
    'booking records are not published).'
}, null, 2));
