'use strict';
// Specialty directory: package specialties and visit reasons with the loaded seed's provider counts.
const catalog = require('./catalog.cjs');

function counts(data) {
  const n = new Map();
  for (const p of data.providers) for (const s of p.specialty_ids) n.set(s, (n.get(s) || 0) + 1);
  return n;
}
const view = (s, n) => ({id: s.id, label: s.label, plural: s.plural, icon: s.icon ?? null, order: s.order ?? 0, provider_count: n.get(s.id) || 0});

function list(ctx, data) {
  const ix = catalog.index(data), n = counts(data);
  return {specialties: ix.pkg.specialties.map(s => view(s, n)), visit_reasons: ix.pkg.reasons.map(catalog.reasonView)};
}

function get(ctx, data, args) {
  const ix = catalog.index(data), s = catalog.specialty(ix, args.specialty_id), n = counts(data);
  const providers = data.providers.filter(p => p.specialty_ids.includes(s.id));
  // A provider counts once per city and neighborhood where they have a location.
  const cities = new Map();
  for (const p of providers) {
    const seen = new Set();
    for (const id of p.location_ids) {
      const l = ix.locations.get(id), hood = catalog.neighborhoodOf(ix, l.zip);
      if (!cities.has(l.city)) cities.set(l.city, {providers: new Set(), hoods: new Map()});
      const c = cities.get(l.city);
      c.providers.add(p.id);
      if (hood && !seen.has(l.city + '|' + hood)) {
        seen.add(l.city + '|' + hood);
        c.hoods.set(hood, (c.hoods.get(hood) || 0) + 1);
      }
    }
  }
  const byCity = [...cities].map(([city, c]) => ({city, count: c.providers.size,
    neighborhoods: [...c.hoods].map(([name, count]) => ({name, count})).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))}))
    .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));
  const top = providers.map(p => catalog.providerSummary(ix, p))
    .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.review_count - a.review_count || (a.id < b.id ? -1 : 1)).slice(0, 6);
  return {specialty: view(s, n), visit_reasons: ix.pkg.reasons.filter(r => r.specialty_ids.includes(s.id)).map(catalog.reasonView),
    total: providers.length, by_city: byCity, top_providers: top};
}

module.exports = {list, get};
