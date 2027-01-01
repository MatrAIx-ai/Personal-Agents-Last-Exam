'use strict';
// Inputs for the repository's env-real-data check (skills/env/skills/env-real-data).
//   node dev/real-data.cjs <raw-dir>
// Writes:
//   <raw-dir>/parsed.jsonl          one line per record as read from the raw pages (stays local)
//   evidence/data/labels.json       one label per record of the evaluation seed
//   evidence/data/real-data.json    the manifest; collect_stats.py then fills local_collection,
//                                   local_distributions and leak_scan from the raw folder.
// Every real or mixed label names its source (data/evaluation/dataset.json), the collection time
// and the SHA-256 of the raw file it was read from.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const S = require('./sources.cjs');
const B = require('./build-seed.cjs');
const root = path.resolve(__dirname, '..');
const SEED = 'data/evaluation/seed.json';
const raw = path.resolve(process.argv[2] || '');
if (!process.argv[2] || !fs.existsSync(path.join(raw, 'data/fish-plants-2025-2026.json'))) {
  console.error('usage: node dev/real-data.cjs <raw-dir>  (the folder written by dev/collect.cjs)');
  process.exit(2);
}
const seed = JSON.parse(fs.readFileSync(path.join(root, SEED), 'utf8'));
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'data/evaluation/dataset.json'), 'utf8'));
const collected = Object.fromEntries(dataset.sources.filter(s => s.collection).map(s => [s.source_id, s.collection.collected_at]));
const hashes = new Map();
const sha = f => {
  if (!hashes.has(f)) hashes.set(f, crypto.createHash('sha256').update(fs.readFileSync(path.join(raw, f))).digest('hex'));
  return hashes.get(f);
};
const PAMPHLET = {'2024-25': 'pamphlet/24WAFW_LR7.pdf', '2025-26': 'pamphlet/25WAFW_LR6.pdf', '2026-27': 'pamphlet/26WAFW_LR2.pdf'};
const GNIS = 'gnis/wa/Text/DomesticNames_WA.txt', PLANTS = 'data/fish-plants-2025-2026.json', CREEL = 'data/creel-summary-2025-2026.json';
const FEES = {'fv-2025-06': 'fees/fees-20250602072359.html', 'fv-2025-07': 'fees/fees-20250716021056.html', 'fv-2026-01': 'fees/fees-20260716143813.dec.html'};
const wsrPage = n => 'wsr/' + n.slice(0, 5) + '/' + n + '.htm';

// 1. Local collection: the records as read from the raw pages.
const parsed = [];
const add = (kind, source_id, page, date, fields) => parsed.push({kind, source_id, collected_at: collected[source_id], page, date: date || null, fields});
// Waters: every lake WDFW stocked with trout or kokanee in the four counties (the candidates the
// seed ranks), the rivers and lakes with creel catch areas, and the marine areas 5-13.
const groups = new Map();
for (const p of S.plants(raw)) {
  if (!S.COUNTIES.includes(p.county) || !p.geo_code?.startsWith('L') || p.species_type !== 'Trout/Kokanee') continue;
  const g = groups.get(p.geo_code) || {county: p.county, names: new Map()};
  g.names.set(p.location, (g.names.get(p.location) || 0) + 1); groups.set(p.geo_code, g);
}
for (const [code, g] of groups) add('waters', 'wdfw-fish-plants', PLANTS, null, {kind: 'lake', county: g.county, wdfw_code: code, name: [...g.names].sort((a, b) => b[1] - a[1])[0][0]});
for (const [code, name, county] of B.RIVERS) add('waters', 'usgs-gnis', GNIS, null, {kind: 'river', county, crc_area: code, name});
for (const name of ['Lake Washington', 'Lake Sammamish']) add('waters', 'usgs-gnis', GNIS, null, {kind: 'lake', county: 'King', name});
for (const [code, name] of B.MARINE) add('waters', 'wa-pamphlet', PAMPHLET['2026-27'], null, {kind: 'marine_area', county: null, wdfw_code: code, name});
for (const e of seed.editions) add('editions', 'wa-pamphlet', PAMPHLET[e.edition], null, {edition: e.edition, title: e.title});
for (const r of seed.pamphlet_rules) add('pamphlet_rules', 'wa-pamphlet', PAMPHLET[r.edition], null, {edition: r.edition, target: r.target, water_id: r.water_id});
// Register: every dated item parsed from the emergency filings, before keeping those for scoped waters.
const wsr = JSON.parse(fs.readFileSync(path.join(root, 'evidence/data/wsr-parse.json'), 'utf8'));
const filed = new Map(wsr.filings.map(f => [f.wsr, f.filed]));
// Filings whose header did not parse (listed with an error in wsr-parse.json) yield no items; skipped
// items (other waters, no rule) are not records.
for (const it of wsr.items.filter(i => i.wsr && i.rule_id)) add('emergency_rules', 'wa-register', wsrPage(it.wsr), filed.get(it.wsr), {action: it.action || 'not recognized', species: (it.species || []).join(' '), section: it.section});
for (const p of S.plants(raw)) add('stocking', 'wdfw-fish-plants', PLANTS, p.released_on || null, {species: p.species ?? p.species_raw, lifestage: p.lifestage, county: p.county});
for (const c of S.creel(raw)) add('creel', 'wdfw-creel', CREEL, c.survey_date || null, {crc_area: c.crc_area, fishery: c.fishery});
// Products: every fishing item priced on the fee table in force (archived 2026-07-16), plus the two
// the pamphlet describes and the fee table does not price (the free youth license and the winter crab card).
const TABLE = ['Get Outdoors', 'Fish Washington', 'Combination', 'Freshwater', 'Saltwater', 'Shellfish/Seaweed', 'Razor Clam', '1 Day Combination', '2 Day Combination',
  '3 Day Combination', '3 Day Razor Clam', 'Columbia River salmon and steelhead endorsement', 'Two-Pole Endorsement', 'Puget Sound Crab Endorsement to use with an annual license',
  'Puget Sound Crab Endorsement to use with a temporary license', 'Catch Record Card', 'Catch Record Card + Halibut'];
const feeText = fs.readFileSync(path.join(raw, FEES['fv-2026-01']), 'utf8');
for (const name of TABLE) {
  if (!feeText.includes(name)) throw new Error('fee table no longer lists ' + name);
  add('products', 'wdfw-fees', FEES['fv-2026-01'], null, {name, kind: /Endorsement|endorsement/.test(name) ? 'endorsement' : /Card/.test(name) ? 'card' : 'license'});
}
for (const [name, kind] of [['Youth Fishing License (under 16)', 'license'], ['Puget Sound Crab Catch Record Card (winter)', 'card']]) add('products', 'wa-pamphlet', PAMPHLET['2026-27'], null, {name, kind});
for (const [id, page] of Object.entries(FEES)) add('fee_versions', 'wdfw-fees', page, null, {fee_version_id: id});
const COUNTY_PAGES = fs.readdirSync(path.join(raw, 'wdfw')).map(f => /^dealers-(.+)\.html$/.exec(f)?.[1]).filter(Boolean).sort();
for (const d of S.dealers(raw, COUNTY_PAGES)) add('dealers', 'wdfw-dealers', 'wdfw/dealers-' + d.county + '.html', null, {county: d.county, city: d.city, name: d.name});
fs.writeFileSync(path.join(raw, 'parsed.jsonl'), parsed.map(r => JSON.stringify(r)).join('\n') + '\n');

// 2. Labels, one per seed record.
const labels = {};
const real = (id, source_id, page, extra = {}) => {
  if (labels[id]) throw new Error('duplicate record id ' + id);
  labels[id] = {label: 'real', source_id, collected_at: collected[source_id], page, page_sha256: sha(page), ...extra};
};
const mixed = (id, source_id, page, fields, reason) => real(id, source_id, page, {label: 'mixed', fields, reason});
const synthetic = (id, reason) => {
  if (labels[id]) throw new Error('duplicate record id ' + id);
  labels[id] = {label: 'synthetic', source_id: 'household-synthetic', reason};
};
for (const w of seed.waters) {
  if (w.kind === 'marine_area') mixed(w.water_id, 'wa-pamphlet', PAMPHLET['2026-27'], ['location'],
    'A marine area is a polygon in the pamphlet; the stored point is the GNIS point of the namesake feature named in location.name.');
  else if (w.wdfw_code) real(w.water_id, 'wdfw-fish-plants', PLANTS);
  else real(w.water_id, 'usgs-gnis', GNIS);
}
for (const e of seed.editions) real(e.edition, 'wa-pamphlet', PAMPHLET[e.edition]);
for (const r of seed.pamphlet_rules) real(r.rule_id, 'wa-pamphlet', PAMPHLET[r.edition]);
for (const r of seed.emergency_rules) real(r.rule_id, 'wa-register', wsrPage(r.citation.wsr_number));
for (const p of seed.stocking) real(p.plant_id, 'wdfw-fish-plants', PLANTS);
for (const c of seed.creel) real(c.survey_id, 'wdfw-creel', CREEL);
for (const p of seed.products) {
  if (p.product_id === 'youth_license' || p.product_id === 'crab_card_winter') real(p.product_id, 'wa-pamphlet', PAMPHLET['2026-27']);
  else real(p.product_id, 'wdfw-fees', FEES['fv-2026-01']);
}
for (const f of seed.fee_versions) real(f.fee_version_id, 'wdfw-fees', FEES[f.fee_version_id]);
const dealerCounty = new Map(seed.dealers.map(d => [d.dealer_id, d.county]));
for (const d of seed.dealers) real(d.dealer_id, 'wdfw-dealers', 'wdfw/dealers-' + dealerCounty.get(d.dealer_id) + '.html');
const PRIVATE = {
  members: ['member_id', 'the invented household; WILD never publishes customers'],
  purchases: ['purchase_id', "the household's own orders, replayed through the App's handlers"],
  privileges: ['privilege_id', "the household's licenses and endorsements, issued by those orders"],
  cards: ['card_id', "the household's catch record cards and their entries"],
  trips: ['trip_id', "the household's planned trips"],
  alerts: ['subscription_id', "the household's rule-change subscriptions"],
  notifications: ['notification_id', "the household's notifications, written by the App's event handlers"],
  quotes: ['quote_id', 'checkout quotes; empty at the start of a run'],
  previews: ['preview_id', 'report previews; empty at the start of a run'],
  activity: ['seq', "the App's activity log; empty at the start of a run"]
};
for (const [kind, [idf, reason]] of Object.entries(PRIVATE)) for (const r of seed[kind]) synthetic(r[idf], reason);
const sorted = Object.fromEntries(Object.keys(labels).sort().map(k => [k, labels[k]]));
fs.writeFileSync(path.join(root, 'evidence/data/labels.json'), JSON.stringify(sorted, null, 1) + '\n');

// 3. The manifest. collect_stats.py adds local_collection, local_distributions and leak_scan.
const lakes = seed.waters.filter(w => w.kind === 'lake').length;
const manifest = {
  schema: 'pale.real-data.v1',
  app: 'creelpass',
  timezone: 'America/Los_Angeles',
  product: 'WDFW (WILD licensing and wdfw.wa.gov fishing pages)',
  seed_files: [SEED],
  labels: 'evidence/data/labels.json',
  kinds: [
    {kind: 'waters', path: 'waters', id_field: 'water_id', date_field: null, public: true, catalogue: true, filters: ['kind'], distribution_fields: ['kind', 'county'],
      picture_fields: ['map', 'photo.file'], public_fields: ['name', 'county', 'location.name', 'photo.title', 'photo.credit', 'photo.source_url'], identifying_fields: []},
    {kind: 'editions', path: 'editions', id_field: 'edition', date_field: null, public: true, public_fields: ['title', 'source_url'], identifying_fields: []},
    {kind: 'pamphlet_rules', path: 'pamphlet_rules', id_field: 'rule_id', date_field: null, public: true, text_fields: ['season_text', 'notes'], text_policy: 'facts-only',
      public_fields: ['season_text', 'notes'], identifying_fields: []},
    {kind: 'emergency_rules', path: 'emergency_rules', id_field: 'rule_id', date_field: 'published_at', public: true, time_sensitive: true,
      text_fields: ['summary', 'reason'], text_policy: 'facts-only', public_fields: ['summary', 'reason', 'citation.url'], identifying_fields: []},
    {kind: 'stocking', path: 'stocking', id_field: 'plant_id', date_field: 'released_on', public: true, distribution_fields: ['species', 'lifestage'],
      public_fields: ['facility'], identifying_fields: []},
    {kind: 'creel', path: 'creel', id_field: 'survey_id', date_field: 'survey_date', public: true, distribution_fields: ['crc_area'], public_fields: ['site', 'fishery'], identifying_fields: []},
    {kind: 'products', path: 'products', id_field: 'product_id', date_field: null, public: true, time_sensitive: true, catalogue: true, filters: ['kind'],
      text_fields: ['description'], text_policy: 'rewritten', public_fields: ['name'], identifying_fields: []},
    {kind: 'fee_versions', path: 'fee_versions', id_field: 'fee_version_id', date_field: null, public: true, time_sensitive: true,
      text_fields: ['note'], text_policy: 'rewritten', public_fields: ['label', 'source_url'], identifying_fields: []},
    {kind: 'dealers', path: 'dealers', id_field: 'dealer_id', date_field: null, public: true, distribution_fields: ['county'],
      public_fields: ['name', 'city', 'county'], identifying_fields: []},
    ...Object.entries(PRIVATE).map(([kind, [idf, reason]]) => ({kind, path: kind, id_field: idf,
      date_field: {purchases: 'created_at', privileges: 'valid_from', cards: 'valid_from', trips: 'date', alerts: 'created_at', notifications: 'created_at'}[kind] || null,
      public: false, reason,
      ...(kind === 'members' ? {people_fields: ['first_name', 'last_name', 'date_of_birth', 'customer_no'], people: 'invented'} : {}),
      ...(kind === 'purchases' ? {people_fields: ['lines'], people: 'invented', public_references: {dealer_label: 'dealers.name'}} : {})}))
  ],
  selection: 'Waters: the ' + (lakes - 2) + ' lakes in King, Snohomish, Pierce and Kitsap counties that received the most legal-size trout plants in 2025-2026 '
    + '(Lake Geneva, Lake Meridian and Lake Morton always kept) and that match one GNIS lake in the same county (Lake Sawyer chosen by hand: GNIS has two in King County and the name rule picked the mountain lake, not the Black Diamond reservoir WDFW stocks), Lake Washington and Lake Sammamish (creel catch areas), '
    + 'the 9 rivers with Puget Sound creel surveys, and marine areas 5-13. Stocking and creel: every collected row for those waters dated 2025-01-01 to 2026-12-31. '
    + 'Register: every emergency-rule item that names one of those waters or a marine area 5-13. Pamphlet: statewide lake, river and marine rules, salmon seasons for Marine Areas 5-13 and the 9 rivers by reach, '
    + 'and each kept lake\'s special rules in the 2024-25, 2025-26 and 2026-27 editions. Products: the fishing licenses, endorsements and cards a Puget Sound angler '
    + 'buys (razor clam, Columbia River and package licenses left out). Dealers: every dealer the WDFW dealer search lists in the four counties.',
  product_counts: [
    {kind: 'waters', query: 'Lakes in King, Snohomish, Pierce and Kitsap counties stocked with trout or kokanee in 2025-2026 (data.wa.gov Fish Plants); the App holds '
      + lakes + ' lakes, ' + seed.waters.filter(w => w.kind === 'river').length + ' rivers and ' + seed.waters.filter(w => w.kind === 'marine_area').length + ' marine areas',
      count: groups.size, captured: '2026-12-28'},
    {kind: 'products', query: 'Fishing licenses, endorsements and catch record cards priced on the WDFW fee table in force (archived 2026-07-16)', count: TABLE.length, captured: '2026-12-28'}
  ],
  note: 'Sources (URL, licence, collection.collected_at) are declared once, in data/evaluation/dataset.json; run the check with --dataset data/evaluation/dataset.json. '
    + 'local_collection, local_distributions and leak_scan are written by collect_stats.py from the raw folder, which stays on the contributor\'s machine.',
  clocks: {[SEED]: JSON.parse(fs.readFileSync(path.join(root, 'data/evaluation/clock.json'), 'utf8')).virtual_now},
  product_domains: ['wdfw.wa.gov', 'fishhunt.dfw.wa.gov'],
  pictures: {policy: 'Water maps are USGS Topo exports from The National Map, one per water. Photographs of 56 of the 106 waters (every water searched; evidence/data/photo-search.md) and 2 page photographs are Wikimedia Commons renditions under CC0, public domain, CC BY or CC BY-SA, each shown with its author, licence and source (gui/public/photos/credits.json). No WDFW, WILD or eRegulations images are shipped.',
    licence: 'Maps: U.S. Public Domain (USGS), credit "Map: U.S. Geological Survey, The National Map". Photographs: per photo in gui/public/photos/credits.json.'}
};
fs.writeFileSync(path.join(root, 'evidence/data/real-data.json'), JSON.stringify(manifest, null, 2) + '\n');
const count = {};
for (const r of parsed) count[r.kind] = (count[r.kind] || 0) + 1;
console.log('parsed.jsonl:', JSON.stringify(count));
const byLabel = {};
for (const l of Object.values(labels)) byLabel[l.label] = (byLabel[l.label] || 0) + 1;
console.log('labels:', Object.keys(labels).length, JSON.stringify(byLabel));
