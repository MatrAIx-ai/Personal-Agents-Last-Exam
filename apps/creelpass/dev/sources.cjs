'use strict';
// Parsers from the raw public extracts (dev/collect.cjs) to App records. Only
// factual fields are kept: names, codes, counties, dates, species and counts.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const COUNTIES = ['King', 'Snohomish', 'Pierce', 'Kitsap'];
const COUNTY_TAG = {KING: 'King', SNOH: 'Snohomish', PIER: 'Pierce', KITS: 'Kitsap'};
const readJson = (raw, f) => JSON.parse(fs.readFileSync(path.join(raw, f), 'utf8'));
const sha = (raw, f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(raw, f))).digest('hex');
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function core(n) {
  n = n.toUpperCase().replace(/\((KING|SNOH|PIER|KITS|THUR\/PIER)\)/g, '').replace(/\bT\d+\b/g, '')
    .replace(/\bLKS\b/g, 'LAKES').replace(/\bPDS\b/g, 'PONDS').replace(/\bPD\b/g, 'POND').replace(/\bLK\b/g, 'LAKE')
    .replace(/\bPRK\b/g, 'PARK').replace(/\bISL\b/g, 'ISLAND').replace(/\(.*?\)/g, '')
    .replace(/\b(LAKE|LAKES|POND|PONDS|RESERVOIR)\b/g, '').replace(/[^A-Z0-9 ]/g, ' ');
  return n.split(/\s+/).filter(Boolean).join(' ');
}
// WDFW's "LK GENEVA (KING)" -> "Lake Geneva"; used only when no GNIS name matches.
function wdfwName(n) {
  let s = n.replace(/\((KING|SNOH|PIER|KITS|THUR\/PIER)\)/g, '').replace(/\bT\d+\b/g, '').trim();
  s = s.replace(/\bLKS\b/g, 'Lakes').replace(/\bLK\b/g, 'Lake').replace(/\bPDS\b/g, 'Ponds').replace(/\bPD\b/g, 'Pond').replace(/\bPRK\b/g, 'Park').replace(/\bISL\b/g, 'Island');
  s = s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\s+/g, ' ').trim();
  if (/^Lake /.test(s) || !/ Lake$/.test(s)) return s;
  return s;
}
const SPECIES = {Rainbow: 'rainbow_trout', Cutthroat: 'cutthroat_trout', 'Brown Trout': 'brown_trout', 'Eastern Brook Trout': 'brook_trout', 'Brook Trout': 'brook_trout',
  'Tiger Trout': 'tiger_trout', Kokanee: 'kokanee', Steelhead: 'steelhead', Coho: 'coho', Chinook: 'chinook', Chum: 'chum', Pink: 'pink', Sockeye: 'sockeye',
  'Channel Catfish': 'channel_catfish', 'Largemouth Bass': 'largemouth_bass', 'Smallmouth Bass': 'smallmouth_bass', 'Yellow Perch': 'yellow_perch',
  'White Sturgeon': 'white_sturgeon', 'Golden Trout': null, 'Tiger Muskie': null};
// GNIS Domestic Names for Washington (pipe-separated): feature ID, name, class, county, point.
function gnisIndex(raw) {
  const text = fs.readFileSync(path.join(raw, 'gnis/wa/Text/DomesticNames_WA.txt'), 'utf8').replace(/^\uFEFF/, '');
  const [head, ...rows] = text.split(/\r?\n/).filter(Boolean), cols = head.split('|');
  const at = k => cols.indexOf(k), I = {id: at('feature_id'), name: at('feature_name'), cls: at('feature_class'), county: at('county_name'), lat: at('prim_lat_dec'), lon: at('prim_long_dec')};
  const lakes = new Map(), byName = new Map(), all = [];
  for (const line of rows) {
    const f = line.split('|'), x = {gnis_id: f[I.id], name: f[I.name], cls: f[I.cls], county: f[I.county], lat: Number(f[I.lat]), lon: Number(f[I.lon])};
    if (!x.lat || !x.lon) continue;
    all.push(x);
    if (!byName.has(x.name)) byName.set(x.name, []);
    byName.get(x.name).push(x);
    if (['Lake', 'Reservoir'].includes(x.cls)) {
      const k = core(x.name) + '|' + x.county;
      if (!lakes.has(k)) lakes.set(k, []);
      lakes.get(k).push(x);
    }
  }
  return {lakes, byName, all};
}
// Choose one GNIS point: a unique core match, or among several the one named like
// WDFW's form ("LK X" -> "Lake X", "X LK" -> "X Lake") with feature class Lake.
function matchLake(index, location, county) {
  const all = index.lakes.get(core(location) + '|' + county) || [];
  if (all.length === 1) return {match: all[0], how: 'gnis-unique'};
  if (!all.length) return {match: null, how: 'none'};
  const want = wdfwName(location).toLowerCase();
  const exact = all.filter(x => x.name.toLowerCase() === want && x.cls === 'Lake');
  if (exact.length === 1) return {match: exact[0], how: 'gnis-name-form'};
  const lakeOnly = all.filter(x => x.cls === 'Lake' && !/ lakes$/i.test(x.name));
  const names = new Set(lakeOnly.map(x => x.name));
  if (lakeOnly.length === 1) return {match: lakeOnly[0], how: 'gnis-class'};
  return {match: null, how: 'ambiguous:' + all.length + (names.size === 1 ? ' same-name' : '')};
}
function plants(raw) {
  const rows = readJson(raw, 'data/fish-plants-2025-2026.json');
  return rows.map(r => ({geo_code: r.geo_code || null, location: (r.release_location || '').trim(), county: (r.county || '').trim(), released_on: (r.release_start_date || '').slice(0, 10),
    species_raw: r.species, species: SPECIES[r.species] ?? undefined, species_type: r.species_type, count: Number(r.number_released), fish_per_lb: r.number_of_fish_per_pound ? Number(r.number_of_fish_per_pound) : null,
    facility: r.facility ? r.facility.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()) : null, lifestage: r.lifestage || null}));
}
// Creel species names as data.wa.gov publishes them; names Creelpass does not track (whitefish,
// bull trout, Dolly Varden, suckers, unspecified groups) are left out of a survey's catch.
const CREEL_SPECIES = {Chinook: 'chinook', Coho: 'coho', Chum: 'chum', Pink: 'pink', Sockeye: 'sockeye', Steelhead: 'steelhead', 'Coastal Cutthroat': 'cutthroat_trout',
  'Rainbow Trout': 'rainbow_trout', 'Brook Trout': 'brook_trout', 'White Sturgeon': 'white_sturgeon', 'Smallmouth Bass': 'smallmouth_bass', 'Largemouth Bass': 'largemouth_bass',
  'Channel Catfish': 'channel_catfish'};
// Creel rows are one species per survey; group them into one survey per fishery, water, area and date.
function creel(raw) {
  const rows = readJson(raw, 'data/creel-summary-2025-2026.json'), by = new Map();
  for (const r of rows) {
    const date = (r.survey_date || '').slice(0, 10), key = [r.fishery_name, r.water_body, r.catch_area_code, date].join('|');
    if (!by.has(key)) by.set(key, {fishery: r.fishery_name, water_body: r.water_body, crc_area: r.catch_area_code, survey_date: date, project: r.project_name, anglers: Number(r.anglers || 0), catch: []});
    const s = by.get(key), sp = CREEL_SPECIES[r.species_name];
    s.anglers = Math.max(s.anglers, Number(r.anglers || 0));
    if (!sp) continue;
    s.catch.push({species: sp, kept_hatchery: Number(r.hatchery_harvest || 0), kept_wild: Number(r.wild_harvest || 0), released_hatchery: Number(r.hatchery_released || 0),
      released_wild: Number(r.wild_released || 0), kept_other: Number(r.other_harvest || 0), released_other: Number(r.other_released || 0)});
  }
  return [...by.values()];
}
// WDFW's dealer search lists name, street, city and phone for each dealer under "<County> County".
function dealers(raw, counties) {
  const out = [];
  for (const county of counties) {
    const f = 'wdfw/dealers-' + county + '.html';
    if (!fs.existsSync(path.join(raw, f))) continue;
    const text = fs.readFileSync(path.join(raw, f), 'utf8').replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '\n')
      .replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ');
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    let i = lines.indexOf(county + ' County');
    if (i < 0) continue;
    for (i += 1; i + 3 < lines.length; i += 4) {
      if (!/^\(?\d{3}\)?[-. ]?\d{3}-\d{4}$/.test(lines[i + 3])) break;
      out.push({name: lines[i].replace(/\s+/g, ' '), street: lines[i + 1], city: lines[i + 2], county});
    }
  }
  return out;
}
module.exports = {COUNTIES, COUNTY_TAG, readJson, sha, slug, core, wdfwName, SPECIES, gnisIndex, matchLake, plants, creel, dealers};
