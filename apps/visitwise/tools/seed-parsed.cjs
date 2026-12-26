'use strict';
// The local collection as env-real-data's collect_stats.py reads it: one JSON line per record as read from the saved
// pages (and, for practices named after their CMS group, the CMS file), written to <raw>/visitwise-work/parsed.jsonl
// by tools/build-seeds.cjs. It stays on the contributor's machine with the pages; tools/real-data.cjs --raw runs
// collect_stats.py on it.
//
//   {"kind": "providers", "source_id": "zocdoc-pages", "collected_at": "2026-12-18T09:52:29Z",
//    "page": "zocdoc/provider.mhtml", "date": null, "fields": {...}}
//
// Kinds: providers (every distinct provider on the saved pages, in Los Angeles County or not), practices, locations,
// carriers and plans (as the catalogue reads them), reviews (every review a saved profile shows) and templates: the
// open-slot count per provider and day that cards and profiles show, the only part of a schedule Zocdoc publishes
// (the weekly hours themselves are generated; their fill rate is calibrated against these counts). `page` is the
// raw file's path under the raw folder. Node built-ins only, deterministic.
const fs = require('node:fs');
const path = require('node:path');
const SM = require('./specialty-map.cjs');

const ZOCDOC = 'zocdoc-pages';
const CMS = {source_id: 'cms-ndf-2026-12-04', page: 'cms/2026-12-04/DAC_NationalDownloadableFile.csv', collected_at: '2026-12-18T09:40:34Z'};
const readJsonl = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l)) : []);

function parsedRows(zocdocDir, catalog) {
  const pages = readJsonl(path.join(zocdocDir, 'pages.jsonl'));
  const saved = new Map(pages.map(p => [p.file, p.saved_at]));
  const fileOf = new Map(pages.map(p => [p.sha256, p.file]));
  const listings = readJsonl(path.join(zocdocDir, 'listings.jsonl'));
  const profiles = readJsonl(path.join(zocdocDir, 'profiles.jsonl'));
  const rows = [];
  const row = (kind, page, date, fields, source = ZOCDOC) => rows.push({kind, source_id: source, collected_at: source === ZOCDOC ? saved.get(page) : CMS.collected_at,
    page: source === ZOCDOC ? page : CMS.page, date: date || null, fields});
  const byZid = new Map(catalog.providers.map(p => [p.id.slice(5), p]));

  for (const p of readJsonl(path.join(zocdocDir, 'providers.jsonl'))) {
    const page = p.profile_pages[0] || p.listing_pages[0];
    const rec = byZid.get(p.zocdoc_id), mine = listings.filter(l => l.zocdoc_id === p.zocdoc_id);
    row('providers', page, null, {zocdoc_id: p.zocdoc_id, display_name: p.display_name, primary_specialty_id: SM.slugOfLabel(p.specialty_labels[0]) || null,
      gender: rec ? rec.gender : null, telehealth: p.virtual_only || mine.some(l => l.video === true), in_la_county: p.in_la_county, county_city: p.county_city || null,
      has_profile: p.profile_pages.length > 0, in_catalogue: !!rec});
  }
  const pageOfProvider = id => { const p = catalog.providers.find(x => x.id === id); return p ? fileOf.get(p._sources[0]) : null; };
  for (const pr of catalog.practices) {
    const member = catalog.providers.find(p => p.practice_id === pr.id);
    if (pr.name_basis === 'cms') row('practices', null, null, {name: pr.name, name_basis: pr.name_basis, size_band: pr.size_band}, CMS.source_id);
    else row('practices', pageOfProvider(member.id), null, {name: pr.name, name_basis: pr.name_basis, size_band: pr.size_band});
  }
  for (const l of catalog.locations) {
    const member = catalog.providers.find(p => p.location_ids.includes(l.id));
    row('locations', pageOfProvider(member.id), null, {zip: l.zip, city: l.city, coord_source: l.coord_source, in_la_county: l._in_county});
  }
  for (const c of catalog.carriers) {
    const p = catalog.providers.find(x => x.accepted_carriers.some(a => a.carrier_id === c.id) || x.accepted_plans.some(a => catalog.plans.find(pl => pl.id === a.plan_id).carrier_id === c.id));
    row('carriers', p ? pageOfProvider(p.id) : pages.find(x => x.kind === 'search').file, null, {name: c.name});
  }
  for (const pl of catalog.plans) row('plans', (pages.find(x => x.kind === 'search') || pages[0]).file, null, {name: pl.name, type: pl.type, carrier_id: pl.carrier_id});
  for (const p of profiles) for (const r of p.reviews || []) row('reviews', p.source.file, r.date_published || null,
    {rating: r.rating, verified: r.verified === true, date_kind: r.date_kind || null});
  // Open-slot counts per provider and day, once each (the first page that shows that day).
  const seen = new Set();
  for (const x of [...profiles, ...listings]) for (const d of (x.availability && x.availability.days) || []) {
    const k = x.zocdoc_id + '|' + d.date;
    if (seen.has(k)) continue;
    seen.add(k);
    row('templates', x.source.file, d.date, {zocdoc_id: x.zocdoc_id, open_slots_shown: d.count});
  }
  const order = ['providers', 'practices', 'locations', 'carriers', 'plans', 'reviews', 'templates'];
  return rows.map((r, i) => [r, i]).sort((a, b) => order.indexOf(a[0].kind) - order.indexOf(b[0].kind) || a[1] - b[1]).map(([r]) => r);
}

function writeParsed(file, zocdocDir, catalog) {
  const rows = parsedRows(zocdocDir, catalog);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
  const counts = {};
  for (const r of rows) counts[r.kind] = (counts[r.kind] || 0) + 1;
  return counts;
}

module.exports = {parsedRows, writeParsed, ZOCDOC, CMS};
