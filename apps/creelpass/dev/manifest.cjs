'use strict';
// Writes data/evaluation/manifest.json and data/evaluation/dataset.json: every raw
// source with its URL, request time, HTTP status and SHA-256 (from the collector's
// request log), the transformations, the labels and the hashes of the outputs.
// Usage: node dev/manifest.cjs <raw-dir>
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const raw = path.resolve(process.argv[2] || '');
const hash = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const log = fs.readFileSync(path.join(raw, 'requests.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(r => r.status === 200);
const byFile = new Map(); for (const r of log) byFile.set(r.file, r);
const pick = prefix => [...byFile.values()].filter(r => r.file.startsWith(prefix));
const summary = (rows, note) => ({requests: rows.length, first_request: rows.map(r => r.at).sort()[0] || null, last_request: rows.map(r => r.at).sort().slice(-1)[0] || null,
  files: rows.length > 12 ? undefined : rows.map(r => ({url: r.url, at: r.at, status: r.status, bytes: r.bytes, sha256: r.sha256})), sha256_of_listing: crypto.createHash('sha256').update(rows.map(r => r.sha256).sort().join('\n')).digest('hex'), note});
const SOURCES = [
  {source_id: 'wdfw-fish-plants', kind: 'collected', label: 'real', uri: 'https://data.wa.gov/d/6fex-3r7d', license: 'No license stated on data.wa.gov; factual fields only (water names and codes, counties, dates, species, counts)', usage: 'review_required',
    records: 'stocking', description: 'WDFW-Fish Plants, releases 2025-01-01 to 2026-12-31; lakes in King, Snohomish, Pierce and Kitsap counties.', log: pick('data/fish-plants')},
  {source_id: 'wdfw-creel', kind: 'collected', label: 'real', uri: 'https://data.wa.gov/d/dpqw-kc2b', license: 'No license stated on data.wa.gov; factual fields only', usage: 'review_required',
    records: 'creel', description: 'WDFW Creel Summary Counts, 2025-2026, for the scoped Puget Sound rivers; species rows grouped into one survey.', log: pick('data/creel-summary')},
  {source_id: 'wa-register', kind: 'collected', label: 'real', uri: 'https://lawfilesext.leg.wa.gov/law/WSR/', license: 'Public record (Washington State Register)', usage: 'permitted',
    records: 'emergency_rules', description: 'Department of Fish and Wildlife emergency filings in issues 25-01 to 26-24; recreational sections WAC 220-312-040, 220-313-060, 220-314-030 and 220-330-040 parsed for the scoped waters.', log: pick('wsr/')},
  {source_id: 'wa-pamphlet', kind: 'collected', label: 'real', uri: 'https://www.eregulations.com/washington/fishing', license: 'Public regulations used as facts with citations', usage: 'permitted',
    records: 'pamphlet_rules', description: 'Washington Sport Fishing Rules 2024-25 (LR7), 2025-26 (LR6) and 2026-27 (LR2): statewide freshwater and marine rules (pp. 23-24, 116, 144), Marine Areas 5-13 salmon seasons by area, zone and division (pp. 116-131, encoded by hand in dev/marine-salmon.cjs), the scoped rivers by reach and the scoped lakes (Special Rules).', log: pick('pamphlet/')},
  {source_id: 'wdfw-fees', kind: 'collected', label: 'real', uri: 'https://wdfw.wa.gov/licenses/fishing/types-fees', license: 'Public record; factual prices', usage: 'permitted',
    records: 'products, fee_versions', description: 'Archived WDFW fee tables of 2025-06-02, 2025-07-16 and 2026-07-16 (web.archive.org), cross-checked with RCW 77.32.600.', log: []},
  {source_id: 'usgs-gnis', kind: 'collected', label: 'real', uri: 'https://www.usgs.gov/us-board-on-geographic-names/download-gnis-data', license: 'U.S. Public Domain (USGS); credit "U.S. Geological Survey"', usage: 'permitted',
    records: 'waters.location, account.home', description: 'GNIS Domestic Names for Washington (staged 2026-11-02); points matched by name and county.', log: pick('gnis/DomesticNames')},
  {source_id: 'wdfw-dealers', kind: 'collected', label: 'real', uri: 'https://wdfw.wa.gov/licenses/dealers', license: 'Public business listing; business name and city only', usage: 'permitted',
    records: 'dealers', description: 'License dealers in King, Snohomish, Pierce and Kitsap counties.', log: pick('wdfw/dealers')},
  {source_id: 'usgs-topo', kind: 'collected', label: 'real', uri: 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer', license: 'U.S. Public Domain (USGS and other federal data); credit "Map: U.S. Geological Survey, The National Map"', usage: 'permitted',
    records: 'gui/public/maps', description: 'Map images exported once for each water and a regional overview.', log: pick('maps/')},
  {source_id: 'wikimedia-photos', kind: 'collected', label: 'real', uri: 'https://commons.wikimedia.org/', license: 'Per photo: CC0, public domain, CC BY or CC BY-SA, with author and licence in gui/public/photos/credits.json', usage: 'permitted',
    records: 'gui/public/photos, waters.photo', description: 'Photographs of 56 of the 106 scoped waters and 2 page photographs, the 960-pixel renditions served by Wikimedia Commons (the original file where narrower). The search for every water is listed in evidence/data/photo-search.md.',
    log: (() => { const used = new Set(JSON.parse(fs.readFileSync(path.join(root, 'gui/public/photos/credits.json'), 'utf8')).photos.map(p => p.sha256)); return pick('photos/').filter(r => used.has(r.sha256)); })()},
  {source_id: 'household-synthetic', kind: 'synthetic', label: 'synthetic', uri: null, license: 'MIT', usage: 'permitted', records: 'members, purchases, privileges, cards, entries, trips, alerts, notifications',
    description: 'Invented Halvorsen household replayed through the App handlers with the real rule events (dev/household.cjs, fixed seed 20260412).', log: []}
];
const outputs = ['data/evaluation/seed.json', 'data/evaluation/clock.json', 'data/evaluation/coverage.json'].filter(f => fs.existsSync(path.join(root, f)))
  .map(f => ({file: f, sha256: hash(path.join(root, f)), bytes: fs.statSync(path.join(root, f)).size}));
const manifest = {schema: 'creelpass.manifest.v1', dataset_id: 'creelpass-evaluation-puget-sound', region: 'puget-sound', built_with: 'node dev/build-seed.cjs <raw-dir> && node dev/coverage.cjs && node dev/manifest.cjs <raw-dir>',
  raw_files_kept_locally: true, request_log: {entries: log.length, note: 'One request at a time with a pause; every request logged with URL, time, status and SHA-256.'},
  sources: SOURCES.map(({log: rows, ...s}) => ({...s, collection: rows.length ? summary(rows) : null})), outputs,
  transformations: ['Plant species names to the App vocabulary; counts and fish-per-pound kept as published; one row per release.',
    'Creel species rows grouped by fishery, water, catch area and date into one survey.', 'Register sections split into dated sub-items; each becomes one emergency rule with waters, species, action and parameters; later repeals become rescissions.',
    'Pamphlet season text resolved into dated open periods per edition.', 'GNIS name forms normalized (LK -> Lake) and matched within the county; ambiguous names are left out and listed in evidence/data/places.json.',
    'Prices to integer cents.', 'Local dates in America/Los_Angeles.'],
  labels: {real: ['waters', 'pamphlet_rules', 'emergency_rules (source register)', 'stocking', 'creel', 'products', 'fee_versions', 'dealers', 'editions'], synthetic: ['members', 'purchases', 'privileges', 'cards', 'entries', 'trips', 'alerts', 'notifications', 'emergency_rules (source task)']}};
fs.writeFileSync(path.join(root, 'data/evaluation/manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
const seed = JSON.parse(fs.readFileSync(path.join(root, 'data/evaluation/seed.json'), 'utf8'));
const dataset = {schema_version: 'pale.dataset.v1', dataset_id: 'creelpass-evaluation-puget-sound', version: '1.0.0',
  description: 'Creelpass delivery dataset for the Puget Sound region, 2025-01-01 to 2026-12-31: real waters, rules, stocking, creel, fees and dealers, and one synthetic household. Coverage in coverage.json; sources and hashes in manifest.json.',
  record_source_ids: SOURCES.map(s => s.source_id),
  sources: SOURCES.map(s => ({source_id: s.source_id, kind: s.kind, description: s.description, uri: s.uri, license: s.license, usage: s.usage,
    collection: s.kind === 'collected' ? {method: s.log.length ? 'HTTP GET, logged with SHA-256' : 'Archived pages fetched once and hashed', collected_at: (s.log.map(r => r.at).sort().slice(-1)[0] || '2026-12-28T08:30:00Z')} : null,
    generation: s.kind === 'synthetic' ? {method: 'scripted replay through App handlers', tool: 'dev/household.cjs', tool_version: '1.0.0', seed: 20260412, parameters: {as_of: JSON.parse(fs.readFileSync(path.join(root, 'data/evaluation/clock.json'))).virtual_now}} : null})),
  transformations: manifest.transformations, expected_counts: {records: require('../plugin.cjs').records(seed).length, assets: 0},
  quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
  review: {status: 'pending', reviewer: null, notes: 'Automatic checks do not replace human provenance and realism review.'}};
fs.writeFileSync(path.join(root, 'data/evaluation/dataset.json'), JSON.stringify(dataset, null, 2) + '\n');
console.log('manifest sources', manifest.sources.map(s => s.source_id + ':' + (s.collection ? s.collection.requests : 0)).join(' '));
