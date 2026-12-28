#!/usr/bin/env node
'use strict';
// Hyott crawl importer. Reads the real hyatt.com crawl (one markdown file per city and check-in date plus
// world-of-hyatt-rules.md, collected Dec 4 to Dec 15, 2026) and writes the package dataset, the single
// source of truth that the App tools and the GUI read:
//   dataset/hotels.json   cities and properties (brand names mapped to Hyott tiers)
//   dataset/rates.json    one record per city + stay date + property, as recorded by the crawl
//   dataset/rules.json    Hyott Rewards program rules parsed from the captured program terms
//   dataset/sources.json  one row per crawl file: city, stay date, crawl date, parser, reported and
//                         imported counts, search URL (the import coverage report)
// The raw crawl stays with the data owner; it is not part of the package.
//
// Usage: node scripts/import-crawl.cjs --crawl <crawl dir> [--out <dataset dir>] [--check]
//   --check  rebuild in memory and fail if the files on disk differ (byte-identical rebuild).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const L = require('./importer/legacy.cjs');
const G = require('./importer/generic.cjs');
const B = require('./importer/brand-map.cjs');

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const CRAWL = arg('--crawl') || process.env.HYOTT_CRAWL_DIR;
const OUT = path.resolve(arg('--out') || path.join(__dirname, '../dataset'));
const CHECK = process.argv.includes('--check');
if (!CRAWL || !fs.existsSync(path.join(CRAWL, 'world-of-hyatt-rules.md'))) {
  console.error('Give the crawl directory with --crawl (it must contain world-of-hyatt-rules.md).');
  process.exit(2);
}
L.setCrawl(CRAWL);
const DATASET_VERSION = '2026-12-28.1';
const LEGACY = new Set(require('./importer/legacy-files.json').files);

// City slug -> [name, state]. The 50 cities of the first waves plus the 30 of the expansion waves, as the
// crawl file headers and search URLs name them. "greenville" files are Greenville, SC searches.
const CITY_META = {
  ...L.CITY_META,
  albany: ['Albany', 'NY'], anchorage: ['Anchorage', 'AK'], 'baton-rouge': ['Baton Rouge', 'LA'], birmingham: ['Birmingham', 'AL'],
  boise: ['Boise', 'ID'], 'colorado-springs': ['Colorado Springs', 'CO'], 'corpus-christi': ['Corpus Christi', 'TX'], dayton: ['Dayton', 'OH'],
  'des-moines': ['Des Moines', 'IA'], fresno: ['Fresno', 'CA'], 'grand-rapids': ['Grand Rapids', 'MI'], greensboro: ['Greensboro', 'NC'],
  'greenville-sc': ['Greenville', 'SC'], harrisburg: ['Harrisburg', 'PA'], hartford: ['Hartford', 'CT'], jackson: ['Jackson', 'MS'],
  knoxville: ['Knoxville', 'TN'], lexington: ['Lexington', 'KY'], 'little-rock': ['Little Rock', 'AR'], lubbock: ['Lubbock', 'TX'],
  norfolk: ['Norfolk', 'VA'], omaha: ['Omaha', 'NE'], 'palm-springs': ['Palm Springs', 'CA'], providence: ['Providence', 'RI'],
  reno: ['Reno', 'NV'], rochester: ['Rochester', 'NY'], shreveport: ['Shreveport', 'LA'], syracuse: ['Syracuse', 'NY'],
  tulsa: ['Tulsa', 'OK'], wichita: ['Wichita', 'KS']
};
const CITY_ALIAS = { greenville: 'greenville-sc' };
const MONTHS = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };

function crawlDate(text, file) {
  let m = /crawled live (\d{4}-\d{2}-\d{2})/.exec(text) || /Crawl time: (\d{4}-\d{2}-\d{2})/.exec(text);
  if (m) return { date: m[1], basis: 'file header' };
  m = /(?:Crawl date|captured|completed|checked)[^.\n]{0,20}?(?:[A-Z][a-z]{2},? )?([A-Z][a-z]{2})[a-z]* (\d{1,2}),? (2026)/.exec(text);
  if (m && MONTHS[m[1]]) return { date: `${m[3]}-${MONTHS[m[1]]}-${m[2].padStart(2, '0')}`, basis: 'file text' };
  // The Feb 10 detail files of the first wave carry no stamp; the Space data plan records that wave as
  // completed on Dec 4, 2026.
  if (/2027-02-10\.md$/.test(file)) return { date: '2026-12-04', basis: 'Space DATA-PLAN.md (first wave completed Dec 4, 2026)' };
  return { date: null, basis: 'not stated' };
}

// ------------------------------------------------------------------ parse every file
const files = fs.readdirSync(CRAWL).filter(f => /^[a-z-]+-\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort();
const raw = [], sources = [], warnings = [];
// Lowercase five-letter words used as ordinary words in the crawl notes ("names", "first"): never property codes.
const freeWords = new Map();
for (const file of files) {
  const [, slug, date] = /^(.+)-(\d{4}-\d{2}-\d{2})\.md$/.exec(file);
  const cityId = CITY_ALIAS[slug] || slug;
  if (!CITY_META[cityId]) { warnings.push(`no city meta for ${file}`); continue; }
  const text = fs.readFileSync(path.join(CRAWL, file), 'utf8');
  for (const m of text.matchAll(/(?<![(\[\/])\b([a-z]{5})\b/g)) freeWords.set(m[1], (freeWords.get(m[1]) || 0) + 1);
  let family, out;
  if (LEGACY.has(file)) {
    family = L.detectFamily(text);
    out = family === 'unknown' ? { records: [] } : L.PARSERS[family](cityId, date, file, text);
  } else {
    family = 'generic';
    out = G.parseGenericFile(cityId, date, file, text);
  }
  const lines = text.split('\n');
  for (const r of out.records) {
    r._family = family;
    if (!r._lineNo) {
      // Legacy parsers do not keep line numbers: locate the first line naming the property.
      const key = L.normName(r.name).split(' ').slice(0, 4).join(' ');
      const idx = lines.findIndex(l => L.normName(l).includes(key));
      r._lineNo = idx >= 0 ? idx + 1 : null;
      r._line = idx >= 0 ? lines[idx] : null;
    }
    if (r.cityId !== cityId) r.cityId = cityId;
  }
  const cd = crawlDate(text, file);
  const url = (/https:\/\/www\.hyatt\.com\/search\/hotels\/[^\s)]+/.exec(text) || [null])[0];
  const zero = /0 Results|\(0 properties\)/.test(text) && out.records.length === 0;
  sources.push({ source_file: file, city_id: cityId, stay_date: date, crawled_on: cd.date, crawled_on_basis: cd.basis, parser: family,
    reported_results: zero ? 0 : (out.reported ?? G.reportedCount(text)), imported_records: 0, zero_results: zero, excluded_records: 0, excluded_reason: null,
    search_url: url ? url.replace(/[.,;]+$/, '') : null, sha256: crypto.createHash('sha256').update(text).digest('hex') });
  raw.push(...out.records);
}

// ------------------------------------------------------------------ name cleanup
// Crawl lines decorate names with list numbers, fallback tags, brand tags and category suffixes. Strip
// them; drop "names" that are not property names (plan names, counts, city headings).
const D = '\u2014', N = '\u2013';
const TAG_WORDS = /\s+(?:Unbound|JdV|Bunkhouse|Unscripted|MMS|Destination|Mr & Mrs Smith|Hyatt)$/;
function cleanName(n) {
  let s = String(n || '').replace(/\*\*/g, '').trim();
  s = s.replace(/^\d{1,2}[.)]\s+/, '').replace(/^\d+\s+NEWLY ADDED:\s*/i, '');
  s = s.replace(/^(?:(?:FAR|FALLBACK|FAR FALLBACK|OUTSIDE-CITY|UNAVAILABLE|IN CITY|NEAR)\s*[/]?\s*)+:?\s+/i, '');
  s = s.replace(new RegExp(`\\s+[-${D}${N}]\\s+(?:Cat\\s*\\d|Hyatt\\b|Mr & Mrs|no cat|Award).*$`, 'i'), '');
  s = s.replace(/\s*\((?:MMS|JdV|Smith|Mr & Mrs Smith|Bunkhouse[^)]*|Unscripted[^)]*|NEWLY ADDED[^)]*|The Unbound Collection|Unbound[^)]*|)\)?\s*$/i, '');
  s = s.replace(/\s*\((?:MMS|Mr & Mrs Smith)[^)]*$/i, '').replace(/,\s*\d\.\d\s*$/, '').replace(/:\s+cash\b.*$/i, '');
  s = s.replace(/,\s*(?:both\s+)?(?:Mr & Mrs Smith|JdV by Hyatt|JdV)(?:,.*)?$/i, '').replace(/,?\s+JdV(?:,\s*Cat\s*\d)?$/, '');
  s = s.replace(/\s*\[[^\]]*\]\s*$/, '').replace(/\s*\((?:[a-z]{5}\d?|m\d{4}|[a-z]{4,6}\d|all-suites)\)\s*$/, '').replace(/[\s,]+\d+(?:\.\d)?(?:\s*mi)?$/, '');
  s = s.replace(new RegExp(`\\s+[-${D}${N}]\\s+(?:no award|no category|adults only|coming soon|opening soon|\\d+(?:\\.\\d)?\\s*mi|Miraval|NEWLY).*$`, 'i'), '').replace(/\s+Cat\s*\d$/, '');
  s = s.replace(/\s*\((?:Miraval|Thompson Hotels?|Mr & Mrs Smith|MMS)[^)]*\)?$/i, '').replace(/^NOT bookable\.\s*/i, '').replace(/\s+COMING SOON\b.*$/, '');
  if (TAG_WORDS.test(s) && s.replace(TAG_WORDS, '').split(' ').length >= 2) s = s.replace(TAG_WORDS, '');
  s = s.replace(/,?\s*(?:-\s*)?(?:Destination|JdV) by(?: Hyatt)?$/, '').replace(/,\s*(?:OPENING SOON|COMING SOON|NEWLY ADDED)$/i, '').replace(/\s*\([^()]*\)?\s*$/, '').replace(/,?\s+Cat\.?$/, '');
  s = s.replace(/[\s,;:(]+$/, '').trim();
  return s;
}
const JUNK = /^BLOCKED\b|SITE-WIDE MAINTENANCE|(?:,\s*(?:both|all)|[\u2014-]\s*all)$|\b(?:Regency|House|Place|Centric|Thompson)\b[^,]*(?:\band\b|,)\s*(?:ME\d|SJ\d|(?:Hyatt\s+)?(?:Regency|House|Place|Centric|Thompson|Galleria)\b)|^(?:all|none|advance purchase|double points|free parking|member rate|standard rate|accepting\b)|\bpts\b|^[\d,.$ ]+$|^[A-Z .'-]+,\s*[A-Z]{2}$|;|"/i;
for (const r of raw) { r.name = cleanName(r.name); if (JUNK.test(r.name) || r.name.length < 3) { warnings.push(`skipped non-property name "${r.name}" in ${r.sourceFile}`); r._junk = true; } }
for (let i = raw.length - 1; i >= 0; i--) if (raw[i]._junk) raw.splice(i, 1);

// ------------------------------------------------------------------ zero-result city searches
// A file whose own city search returned 0 results lists, at most, properties from a separate statewide,
// zoomed-out or other-city search. Those are not results of this city's search and are not imported here.
const zeroFiles = new Set();
for (const s of sources) {
  const [name] = CITY_META[s.city_id];
  const text = fs.readFileSync(path.join(CRAWL, s.source_file), 'utf8');
  const enc = encodeURIComponent(name).replace(/%20/g, '%20');
  const zero = text.split('\n').some(l => (l.toLowerCase().includes(name.toLowerCase()) || l.includes(enc)) && /\b0 Results|No Results|ZERO local results|\bzero\b[^.]{0,20}No Results|returned 0\b|\(0 properties\)/i.test(l));
  if (zero) {
    zeroFiles.add(s.source_file);
    s.zero_results = true;
    s.reported_results = 0;
    const excluded = raw.filter(r => r.sourceFile === s.source_file);
    s.excluded_records = excluded.length;
    s.excluded_reason = excluded.length ? 'The city search returned 0 results; the lines name properties from a separate statewide, zoomed-out or other-city search, which are not results of this search.' : null;
  }
}
for (let i = raw.length - 1; i >= 0; i--) if (zeroFiles.has(raw[i].sourceFile)) raw.splice(i, 1);

// Base room names: drop parser labels ("cash dialog (King Bed)", "ladder, King Bed)"); a label with no room
// name left becomes null (room name not recorded).
function cleanRoom(v) {
  if (!v) return null;
  let s = v.replace(/^\)?\s*(?:cash\s+)?(?:dialog|rate ladder|ladder)\s*[,(]\s*/i, '').replace(/^\(|\)$/g, (m, i, str) => (str.split('(').length === str.split(')').length ? m : '')).trim();
  if (/^(?:\)?\s*(?:cash\s+)?(?:rate\s+)?ladder|Points\+?|Brand|Good|Fee|\/?cash\/.*|Cash\/.*|Deep)$/i.test(s) || !/[A-Za-z]{3}/.test(s)) return null;
  s = s.replace(/^Deep\s+/, '').replace(/\s+cash\s*\(\d+ plans?\)$/i, '');
  return B.debrand(s);
}

// ------------------------------------------------------------------ name resolution
// Full names come from records whose name carries a brand word or comes from a full-name family; short
// forms ("Airport", "HP Bloomington", "CI1 Regency Cincinnati") resolve to a full name of the same city by
// Hyatt property code, exact match or token subset (fewest extra tokens, unique).
const fullName = r => /\b(Hyatt|Andaz|Thompson|Alila|Miraval|Caption|JdV|Dream|Unbound|Destination)\b/.test(r.name) && L.normName(r.name).split(' ').length >= 3;
for (const r of raw) if (r.code && (freeWords.get(r.code) || 0) >= 2) r.code = null;
const registry = new Map(), codes = new Map();
for (const r of raw) {
  if (!r.name) continue;
  const fam = r._family === 'generic' ? fullName(r) || /\d\s*mi\b/.test(r._line || '') : L.FULL_NAME_FAMILIES.has(r._family);
  if (!fam || !(fullName(r) || !/^(?:Place|House|Regency|Centric|Select|Studios|Grand|Hotel)\b/.test(r.name))) continue;
  if (!registry.has(r.cityId)) registry.set(r.cityId, new Map());
  const reg = registry.get(r.cityId), k = L.normName(r.name);
  reg.set(k, (reg.get(k) || { name: r.name, n: 0 })); reg.get(k).n++;
  if (r.code && fullName(r)) { const c = codes.get(r.code) || new Map(); c.set(r.name, (c.get(r.name) || 0) + 1); codes.set(r.code, c); }
}
const codeName = code => { const c = codes.get(code); return c ? [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0] : null; };
function resolve(r) {
  if (r.code && codeName(r.code)) return codeName(r.code);
  const reg = registry.get(r.cityId);
  if (!reg) return r.name;
  const k = L.normName(r.name);
  if (reg.has(k)) return reg.get(k).name;
  const st = L.tokens(G.expandAbbrev(r.name).replace(/\bSFO\b/g, 'San Francisco Airport').replace(/\bSF\b/g, 'San Francisco').replace(/\bSJ\b/g, 'San Jose')
    .replace(/\bSLC\b/g, 'Salt Lake City').replace(/\bIntl\b/g, 'International').replace(/\bGWB\b/g, 'George Washington Bridge').replace(/\bSan Francisco San Francisco\b/g, 'San Francisco'));
  if (st.size > 1) st.delete('hyatt');
  let best = null, bestExtra = Infinity, tie = false;
  for (const { name } of reg.values()) {
    const ft = L.tokens(name);
    if ([...st].every(t => ft.has(t))) {
      const extra = ft.size - st.size;
      if (extra < bestExtra) { best = name; bestExtra = extra; tie = false; } else if (extra === bestExtra && name !== best) tie = true;
    }
  }
  return best && !tie ? best : r.name;
}
for (const r of raw) {
  r.name = resolve(r);
  if (/^(?:Place|House|Regency|Centric|Select|Studios)\b/.test(r.name)) r.name = 'Hyatt ' + r.name;
  r.brand = L.deriveBrand(r.name) || r.brand || null;
}

// Same property under a shorter name that only drops the city words ("Hyatt Centric Wall Street" and
// "Hyatt Centric Wall Street New York"): use the longer name when it is the only such superset.
{
  const filler = new Set(['new', 'york', 'hotel', 'the', 'and', 'resort', 'spa', 'city', 'at', 'on', 'by']);
  const byCity = new Map();
  for (const r of raw) { if (!byCity.has(r.cityId)) byCity.set(r.cityId, new Map()); byCity.get(r.cityId).set(L.normName(r.name), r.name); }
  const remap = new Map();
  for (const [cityId, names] of byCity) {
    const cw = new Set([...L.tokens(CITY_META[cityId][0]), ...filler]);
    for (const [ka] of names) {
      const ta = L.tokens(ka);
      const supers = [...names.keys()].filter(kb => kb !== ka && [...ta].every(t => L.tokens(kb).has(t)) && [...L.tokens(kb)].every(t => ta.has(t) || cw.has(t)));
      if (supers.length === 1) remap.set(`${cityId}|${ka}`, names.get(supers[0]));
    }
  }
  for (const r of raw) { const m = remap.get(`${r.cityId}|${L.normName(r.name)}`); if (m) r.name = m; }
}

// Group display names: the most frequent spelling of a normalized name is the property's name.
const spellings = new Map();
for (const r of raw) { const k = L.normName(r.name); const m = spellings.get(k) || new Map(); m.set(r.name, (m.get(r.name) || 0) + 1); spellings.set(k, m); }
const display = k => [...spellings.get(k).entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];

// Drop lines that name a property of another city (summary and discrepancy notes): a property seen in
// this city only once, without a distance, while another city lists it on several dates.
const seen = new Map();
for (const r of raw) { const k = L.normName(r.name); const m = seen.get(k) || new Map(); m.set(r.cityId, (m.get(r.cityId) || 0) + 1); seen.set(k, m); }
const kept = raw.filter(r => {
  const m = seen.get(L.normName(r.name));
  const here = m.get(r.cityId), elsewhere = Math.max(0, ...[...m.entries()].filter(([c]) => c !== r.cityId).map(([, n]) => n));
  if (here === 1 && elsewhere >= 3 && r.distanceMi == null) { warnings.push(`dropped ${r.sourceFile}: "${r.name}" belongs to another city's search`); return false; }
  return true;
});

// ------------------------------------------------------------------ merge per city + date + property
const LEVEL = { list: 0, rates: 1, full: 2 };
function mergeInto(a, b) {
  for (const k of Object.keys(b)) {
    if (k === 'recordLevel' || k.startsWith('_') && k !== '_fallback') continue;
    const av = a[k], bv = b[k];
    if (Array.isArray(bv)) { if (bv.length > (Array.isArray(av) ? av.length : 0)) a[k] = bv; continue; }
    if (bv == null || bv === 0 || bv === '' || bv === false) continue;
    if (av == null || av === 0 || av === '' || av === false) { a[k] = bv; continue; }
    if (k === 'pointsState' && av === 'not-recorded' && bv !== 'not-recorded') { a.pointsState = bv; a.points = b.points; if (b.pointsNote) a.pointsNote = b.pointsNote; }
    if (k === 'status' && av === 'bookable' && bv !== 'bookable' && !a.baseRates.length) { a.status = bv; if (b.statusNote) a.statusNote = b.statusNote; }
  }
  if (LEVEL[b.recordLevel] > LEVEL[a.recordLevel]) a.recordLevel = b.recordLevel;
  a._lines = [...(a._lines || []), ...(b._lines || [])];
}
const byKey = new Map();
for (const r of kept) {
  r._lines = r._lineNo ? [{ line: r._lineNo, text: r._line }] : [];
  const key = `${r.cityId}|${r.date}|${L.normName(r.name)}`;
  const e = byKey.get(key);
  if (!e) { byKey.set(key, r); continue; }
  if (LEVEL[r.recordLevel] > LEVEL[e.recordLevel]) { mergeInto(r, e); byKey.set(key, r); } else mergeInto(e, r);
}
const merged = [...byKey.values()];

// Figure sanity: a points price below 1,000 or a cash price below $20 is a parse slip (for example a room
// count read as points by a legacy parser), never a real award or rate. Drop the figure; keep the record.
for (const r of merged) {
  if (r.points != null && r.points < 1000) { warnings.push(`dropped points ${r.points} (parse slip) for ${r.sourceFile} ${r.name}`); r.points = null; r.pointsState = 'not-recorded'; }
  if (r.listPoints != null && r.listPoints < 1000) r.listPoints = null;
  if (r.pointsCash && (r.pointsCash.points < 500 || r.pointsCash.cash < 1)) r.pointsCash = null;
  const bad = r.baseRates.filter(p => !(p.price >= 20));
  if (bad.length) { r.baseRates = r.baseRates.filter(p => p.price >= 20); warnings.push(`dropped ${bad.length} cash figure(s) below $20 for ${r.sourceFile} ${r.name}`); }
}

// Status consistency: a property with recorded cash rates is not "Hotel Not Available" for that date.
for (const r of merged) {
  if (r.baseRates.length && r.status !== 'bookable' && r.status !== 'opening') { r.statusNote = `${r.statusNote || r.status} (search card), rates page showed rates`; r.status = 'bookable'; }
  if (r.points != null && r.pointsState !== 'bookable') r.points = null;
  if (r.pointsState === 'bookable' && r.points == null) r.pointsState = 'not-recorded';
}

// Property-constant fields: fill from any record of the same property.
const groups = new Map();
for (const r of merged) { const k = L.normName(r.name); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
const constField = (g, f) => { const counts = new Map(); for (const r of g) if (r[f] != null && r[f] !== '') counts.set(r[f], (counts.get(r[f]) || 0) + 1); return counts.size ? [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0] : null; };

// ------------------------------------------------------------------ exactness self-check
// Every figure stored for a generic record must occur in one of its source lines.
const fig = n => { const s = String(n); const withComma = Number(n).toLocaleString('en-US'); return [s, withComma, Number(n).toFixed(2)]; };
let checked = 0;
for (const r of merged) {
  if (r._family !== 'generic') continue;
  const text = r._lines.map(l => l.text || '').join(' ');
  const figures = [r.listRate, r.listPoints, r.points, r.pointsCash?.points, r.pointsCash?.cash, ...r.baseRates.map(p => p.price)].filter(v => v != null);
  for (const v of figures) { checked++; if (!fig(v).some(f => text.includes(f))) warnings.push(`figure ${v} not found in source lines of ${r.sourceFile} ${r.name}`); }
}

// ------------------------------------------------------------------ output
const usedNames = new Map();
const properties = [];
const propId = new Map();
for (const [k, g] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  const name = display(k);
  const brand = constField(g, 'brand') || L.deriveBrand(name);
  const mapped = B.mapName(name, brand);
  let id = L.slugify(mapped.name);
  if (usedNames.has(id)) { let i = 2; while (usedNames.has(`${id}-${i}`)) i++; id = `${id}-${i}`; }
  usedNames.set(id, k);
  propId.set(k, id);
  const cities = [...new Set(g.map(r => r.cityId))].sort();
  const distance = Object.fromEntries(cities.map(c => [c, constField(g.filter(r => r.cityId === c), 'distanceMi')]));
  properties.push({
    property_id: id, name: mapped.name, tier: mapped.tier, category: constField(g, 'category'),
    rating: constField(g, 'rating'), reviews: constField(g, 'reviews'),
    address: B.debrand(constField(g, 'address')), phone: constField(g, 'phone'),
    currency: /Windsor|Ontario|Niagara Falls Fallsview|Clayfield|Scotsman/i.test(name) ? (g.some(r => r.currency === 'CAD') ? 'CAD' : 'USD') : 'USD',
    country: /Windsor|Fallsview|Clayfield|Scotsman/i.test(name) ? 'CA' : 'US',
    cities, distance_mi: distance, dates_recorded: g.length,
    provenance: { origin: 'real', method: 'reference-site crawl; brand names mapped (contribution/dataset.json)' }
  });
}
const cityDates = new Map();
for (const s of sources) { if (!cityDates.has(s.city_id)) cityDates.set(s.city_id, new Set()); cityDates.get(s.city_id).add(s.stay_date); }
const records = merged.map(r => {
  const k = L.normName(r.name);
  return {
    record_id: `${r.cityId}|${r.date}|${propId.get(k)}`, city_id: r.cityId, stay_date: r.date, property_id: propId.get(k),
    status: r.status, status_note: B.debrand(r.statusNote), fallback: !!r._fallback,
    list_rate: r.listRate, list_points: r.listPoints, record_level: r.recordLevel,
    base_room: cleanRoom(r.baseRoom),
    rates: r.baseRates.map(p => ({ plan: B.debrand(p.name), label: B.debrand(p.label || p.name), price: p.price, prepaid: !!p.prepaid })),
    standard_rate: r.standardRate, member_rate: r.memberRate, members_save_more_rate: r.membersSaveMoreRate,
    points_state: r.pointsState, points: r.points, points_cash: r.pointsCash, points_note: B.debrand(r.pointsNote),
    fee_per_night: r.feePerNight || 0, fee_label: r.feeLabel, cancel_days: r.cancelDays, cancel_note: B.debrand(r.cancelNote),
    distance_mi: r.distanceMi, currency: r.currency,
    ladder: (r.ladder || []).map(l => ({ plan: B.debrand(l.name), prepaid: !!l.prepaid })),
    rooms: (r.rooms || []).map(x => ({ name: B.debrand(x.name), kind: x.kind, prices: x.prices })),
    check_in_time: r.checkInTime || null, check_out_time: r.checkOutTime || null, parking: B.debrand(r.parking || null),
    provenance: { origin: 'real', source_file: r.sourceFile, source_lines: [...new Set(r._lines.map(l => l.line))].sort((a, b) => a - b), parser: r._family }
  };
}).sort((a, b) => a.city_id.localeCompare(b.city_id) || a.stay_date.localeCompare(b.stay_date) || a.property_id.localeCompare(b.property_id));
for (const s of sources) s.imported_records = 0;
const byFile = new Map(sources.map(s => [s.source_file, s]));
for (const r of records) byFile.get(r.provenance.source_file).imported_records++;
// Records merged across files of the same city and date (continuations) count under their first file.

const rules = B.mapRules(L.parseRules());
const cities = Object.entries(CITY_META).filter(([id]) => cityDates.has(id)).map(([id, [name, state]]) => {
  const recs = records.filter(r => r.city_id === id);
  const zeroDates = sources.filter(s => s.city_id === id && s.zero_results).map(s => s.stay_date);
  return { city_id: id, name, state, stay_dates: [...cityDates.get(id)].sort(), properties: new Set(recs.map(r => r.property_id)).size,
    zero_supply: recs.length === 0, zero_result_dates: zeroDates.sort(),
    fallback_only: recs.length > 0 && recs.every(r => r.fallback || (r.distance_mi != null && r.distance_mi > 25)),
    note: recs.length === 0 ? 'Every crawled search for this city returned 0 results and no fallback properties (real outcome).' : null };
}).sort((a, b) => a.city_id.localeCompare(b.city_id));

const meta = { dataset_id: 'hyott-crawl', version: DATASET_VERSION, generated_by: 'scripts/import-crawl.cjs',
  source: 'Real hyatt.com crawl (read-only, cloud browser), crawl dates 2026-12-04 to 2026-12-15, stay dates 2026-12-09 to 2027-03-31, one night, 1 room, 2 adults.',
  label: 'real' };
const out = {
  'hotels.json': { schema: 'hyott.hotels.v1', ...meta, counts: { cities: cities.length, properties: properties.length }, cities, properties },
  'rates.json': { schema: 'hyott.rates.v1', ...meta, counts: { records: records.length }, records },
  'rules.json': { schema: 'hyott.rules.v1', ...meta, rules },
  'sources.json': { schema: 'hyott.sources.v1', ...meta, rules_file: { source_file: 'world-of-hyatt-rules.md', sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(CRAWL, 'world-of-hyatt-rules.md'))).digest('hex') },
    counts: { files: sources.length, legacy_parser: sources.filter(s => s.parser !== 'generic').length, generic_parser: sources.filter(s => s.parser === 'generic').length, figures_checked: checked },
    warnings: warnings.map(w => B.debrand(w)).sort(), files: sources }
};
const stale = [];
for (const [name, value] of Object.entries(out)) {
  const text = JSON.stringify(value) + '\n', file = path.join(OUT, name);
  if (CHECK) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) stale.push(name); }
  else { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(file, text); }
}
const lv = {}, st = {}, ps = {};
for (const r of records) { lv[r.record_level] = (lv[r.record_level] || 0) + 1; st[r.status] = (st[r.status] || 0) + 1; ps[r.points_state] = (ps[r.points_state] || 0) + 1; }
console.log(`files: ${sources.length} (legacy ${out['sources.json'].counts.legacy_parser}, generic ${out['sources.json'].counts.generic_parser})`);
console.log(`cities: ${cities.length} (zero supply: ${cities.filter(c => c.zero_supply).map(c => c.city_id).join(', ') || 'none'}), stay dates: ${new Set(records.map(r => r.stay_date)).size}`);
console.log(`records: ${records.length}; levels ${JSON.stringify(lv)}; status ${JSON.stringify(st)}; points ${JSON.stringify(ps)}`);
console.log(`properties: ${properties.length}; figures checked against source lines: ${checked}; warnings: ${warnings.length}`);
if (CHECK) { if (stale.length) { console.error('Out of date: ' + stale.join(', ')); process.exit(1); } console.log('Dataset matches a fresh import.'); }
