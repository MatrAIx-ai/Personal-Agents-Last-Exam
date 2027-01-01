#!/usr/bin/env node
'use strict';
// Offline normalizer: downloading data is an explicit, separate step.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const city = process.argv[2];
if (!require('../data/cities/registry.json').cities.some(c => c.id === city && city !== 'chicago')) throw Error('Unknown city.');
const directory = path.resolve(__dirname, '../data/cities', city);
const area = JSON.parse(fs.readFileSync(path.join(directory, 'area.json'), 'utf8'));
const [input, endpoint, output] = process.argv.slice(3);
if (!input || !endpoint || !output) {
  console.error('Usage: node prepare-city.cjs CITY RAW_JSON SOURCE_ENDPOINT OUTPUT_JSON');
  process.exit(1);
}
if (new URL(endpoint).protocol !== 'https:') throw Error('Source endpoint must be HTTPS.');
const bytes = fs.readFileSync(input);
const raw = JSON.parse(bytes.toString('utf8'));
if (raw.remark || !Array.isArray(raw.elements) || !raw.osm3s?.timestamp_osm_base) {
  throw Error('Missing source metadata or incomplete Overpass response; do not use partial data.');
}
function category(tags) {
  if (tags.tourism === 'hotel') return 'hotel';
  if (['restaurant', 'cafe'].includes(tags.amenity)) return 'dining';
  if (['supermarket', 'department_store', 'mall'].includes(tags.shop)) return 'retail';
  if (['museum', 'gallery', 'attraction'].includes(tags.tourism)) return 'culture';
  if (['hospital', 'clinic'].includes(tags.amenity)) return 'healthcare';
  if (tags.railway === 'station') return 'transit';
  if (['library', 'townhall'].includes(tags.amenity)) return 'civic';
  return null;
}
function distanceSquared(a, b) {
  // Local distance approximation is used only for sampling/deduplication, never routing.
  return ((a.lon - b.lon) * 111320 * Math.cos(((area.selection_bbox.north + area.selection_bbox.south) / 2) * Math.PI / 180)) ** 2
    + ((a.lat - b.lat) * 111320) ** 2;
}
const bbox = area.selection_bbox;
const candidates = [];
let skipped = 0;
const ids = new Set();
for (const element of raw.elements) {
  const tags = element.tags || {};
  const kind = category(tags);
  const point = element.type === 'node' ? element : element.center;
  if (!kind || typeof tags.name !== 'string' || !tags.name.trim()
      || !['node', 'way', 'relation'].includes(element.type) || !Number.isSafeInteger(element.id)
      || !point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon)
      || point.lat < bbox.south || point.lat > bbox.north || point.lon < bbox.west || point.lon > bbox.east
      || ['private', 'no'].includes(tags.access)
      || ['disused', 'abandoned', 'demolished'].some(key => tags[key] === 'yes')) {
    skipped++;
    continue;
  }
  const id = `osm-${element.type}-${element.id}`;
  if (ids.has(id)) { skipped++; continue; }
  ids.add(id);
  const address = Object.fromEntries(Object.entries(tags).filter(([key]) => key.startsWith('addr:')));
  candidates.push({
    id,
    name: tags.name,
    aliases: [...new Set(['name:en', 'alt_name', 'short_name', 'official_name'].flatMap(key =>
      typeof tags[key] === 'string' ? tags[key].split(';').map(s => s.trim()).filter(Boolean) : []))]
      .filter(name => name !== tags.name),
    category: kind,
    location: {lat: point.lat, lon: point.lon},
    coordinate_kind: element.type === 'node' ? 'osm_node' : 'osm_bounding_box_center',
    address_tags: address,
    source: {type: 'openstreetmap', object_type: element.type, object_id: element.id,
      url: `https://www.openstreetmap.org/${element.type}/${element.id}`},
    classification_tags: Object.fromEntries(['amenity', 'tourism', 'shop', 'railway', 'access']
      .filter(key => tags[key]).map(key => [key, tags[key]])),
    context_tags: Object.fromEntries(['network', 'operator', 'brand', 'ref', 'website']
      .filter(key => tags[key]).map(key => [key, tags[key]])),
    review_status: 'pending',
    pickup_point: null,
    dropoff_point: null,
    bookable: false
  });
}
// Stable ordering makes output independent of Overpass element order.
candidates.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const unique = [];
let duplicates = 0;
for (const place of candidates) {
  if (unique.some(other => other.name.normalize('NFKC').toLowerCase() === place.name.normalize('NFKC').toLowerCase()
      && distanceSquared(other.location, place.location) < 75 ** 2)) {
    duplicates++;
  } else unique.push(place);
}
const selected = [];
const summary = {};
for (const [kind, count] of Object.entries(area.category_targets)) {
  const pool = unique.filter(place => place.category === kind);
  const available = pool.length;
  const group = [];
  const center = {lat: (bbox.north + bbox.south) / 2, lon: (bbox.west + bbox.east) / 2};
  // First choose near the center; then spread candidates across the selection area.
  while (group.length < count && pool.length) {
    let best = 0, score = -Infinity;
    pool.forEach((place, index) => {
      const value = group.length ? Math.min(...group.map(other => distanceSquared(other.location, place.location)))
        : -distanceSquared(center, place.location);
      if (value > score) { best = index; score = value; }
    });
    group.push(pool.splice(best, 1)[0]);
  }
  selected.push(...group);
  summary[kind] = {target: count, available, selected: group.length, shortfall: Math.max(0, count - group.length)};
}
const sha256 = data => crypto.createHash('sha256').update(data).digest('hex');
const result = {
  schema_version: 1,
  area_id: area.id,
  status: 'candidates-awaiting-manual-review',
  source: {endpoint, snapshot_at: raw.osm3s.timestamp_osm_base, raw_sha256: sha256(bytes),
    query_sha256: sha256(fs.readFileSync(path.join(directory, 'places.overpassql'))),
    area_sha256: sha256(fs.readFileSync(path.join(directory, 'area.json'))),
    generator_sha256: sha256(fs.readFileSync(__filename)),
    attribution: '© OpenStreetMap contributors', license: 'ODbL-1.0',
    license_url: 'https://opendatacommons.org/licenses/odbl/1-0/'},
  selection: {algorithm: 'category-quota-spatial-spread-v1', target: area.target_count,
    count: selected.length, input_count: raw.elements.length, skipped, duplicates_removed: duplicates,
    categories: summary},
  limitations: ['OSM presence does not establish current opening status or a legal pickup point.',
    'Way/relation centers may lie inside buildings, pedestrian areas or water.',
    'All points require manual identity, entrance and road-access review before booking.',
    'Addresses and aliases are only those supplied by OSM and may be incomplete.',
    'This is a source snapshot, not evidence of historical place availability.'],
  locations: selected
};
fs.mkdirSync(path.dirname(path.resolve(output)), {recursive: true});
fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
const columns = ['id', 'category', 'name', 'street_address', 'lat', 'lon', 'coordinate_kind',
  'network', 'operator', 'source_url', 'review_status', 'pickup_lat', 'pickup_lon', 'review_notes'];
function csvCell(value) {
  let text = String(value ?? '');
  if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
const rows = selected.map(place => [place.id, place.category, place.name,
  [place.address_tags['addr:housenumber'], place.address_tags['addr:street']].filter(Boolean).join(' '),
  place.location.lat, place.location.lon, place.coordinate_kind, place.context_tags.network,
  place.context_tags.operator, place.source.url, place.review_status, '', '', '']);
fs.writeFileSync(output.replace(/\.json$/, '') + '.review.csv',
  [columns, ...rows].map(row => row.map(csvCell).join(',')).join('\n') + '\n');
console.log(JSON.stringify(result.selection, null, 2));
