#!/usr/bin/env node
'use strict';
// Parse the local Zocdoc captures (MHTML saved from the author's own browser session) into JSONL records and photo
// files. Node built-ins only, offline and deterministic: inputs are read in sorted order and nothing depends on the
// wall clock.
//
//   node tools/zocdoc-parse.cjs [--raw <raw dir>] [--in <folder>]... [--out <folder>] [--quiet]
//
// <raw dir> defaults to ../raw next to the repository (or $VISITWISE_RAW), as for tools/generate-seeds.cjs.
// Inputs default to <raw>/zocdoc and <raw>/zocdoc-v2 (every .mhtml below them). Output goes to
// <raw>/visitwise-work/zocdoc/, which is git-ignored; the tool refuses an output folder inside this repository,
// because the records carry real people's names, photos and reviews.
//
// Output (one record per provider per page; every record names its page file and that file's SHA-256):
//   pages.jsonl        one row per input file: kind, URL, saved time, SHA-256, record count, notes hash match, warnings
//   specialties.jsonl  Zocdoc's specialty directory (72 entries on the 12-18 capture)
//   listings.jsonl     one row per provider row on a directory ("Pediatricians in Los Angeles, CA") or search page
//   profiles.jsonl     one row per saved /doctor/<slug> page
//   providers.jsonl    one row per provider slug: the pages it appears on and whether it is in Los Angeles County
//   photos/<slug>/     each provider photo saved in the pages, under the name of its source URL
//   round2-urls.txt    the profiles still to save: "<file name> <URL>" per line, ordered so any first part is spread
//                      across specialties and cities
//   summary.json       counts
// The record shape is documented in plans/visitwise-v2-data-shape.md ("Parsed Zocdoc records").

const fs = require('fs');
const path = require('path');
const {readMhtml} = require('./zocdoc-mhtml.cjs');
const H = require('./zocdoc-html.cjs');
const X = require('./zocdoc-extract.cjs');

const APP_DIR = path.resolve(__dirname, '..');
const REPO_DIR = path.resolve(APP_DIR, '..', '..');

function parseArgs(argv) {
  const a = {in: []};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--raw') a.raw = argv[++i];
    else if (k === '--in') a.in.push(argv[++i]);
    else if (k === '--out') a.out = argv[++i];
    else if (k === '--quiet') a.quiet = true;
    else if (k === '--help' || k === '-h') a.help = true;
    else throw new Error('unknown argument ' + k);
  }
  return a;
}
const rawDir = a => path.resolve(a.raw || process.env.VISITWISE_RAW || path.join(APP_DIR, '..', '..', '..', 'raw'));
const inside = (child, parent) => { const r = path.relative(parent, child); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };

function listMhtml(dir) {
  const out = [];
  const walk = d => {
    for (const e of fs.readdirSync(d, {withFileTypes: true}).sort((x, y) => x.name.localeCompare(y.name))) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else if (e.isFile() && /\.mhtml?$/i.test(e.name)) out.push(p);
    }
  };
  if (fs.existsSync(dir)) walk(dir);
  return out;
}
// SHA-256 recorded at save time: the rows of notes.md or files.md ("| file.mhtml | ... | `sha` |").
function notedHashes(dirs) {
  const map = new Map();
  for (const d of dirs) {
    const walk = x => {
      if (!fs.existsSync(x)) return;
      for (const e of fs.readdirSync(x, {withFileTypes: true})) {
        const p = path.join(x, e.name);
        if (e.isDirectory()) walk(p);
        else if (/^(notes|files)(-[\w-]+)?\.md$/i.test(e.name)) {
          for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
            const m = /^\|\s*([^|]+?\.mhtml)\s*\|.*`([0-9a-f]{64})`/i.exec(line);
            if (m) map.set(m[1].trim(), m[2].toLowerCase());
          }
        }
      }
    };
    walk(d);
  }
  return map;
}
// The capture list line a file answers, from its name: r1-001-<specialty>--<city key>-p1[-search].mhtml,
// r1b-001-<specialty>--<place>-p1.mhtml, r2-0001-<slug>.mhtml or pilot-<slug>.mhtml. Null for other names.
function listLine(name) {
  let m = /^(r1b?)-(\d+)-([a-z0-9-]+?)--([a-z0-9-]+?)-p(\d+)(-search)?\.mhtml$/i.exec(name);
  if (m) return {round: m[1].toLowerCase(), line: Number(m[2]), specialty_slug: m[3], place: m[4], page: Number(m[5]), via_search_bar: !!m[6] || m[1].toLowerCase() === 'r1b'};
  m = /^(r2)-(\d+)-([a-z0-9-]+)\.mhtml$/i.exec(name) || /^(pilot)-()([a-z0-9-]+)\.mhtml$/i.exec(name);
  if (m) return {round: m[1].toLowerCase(), line: m[2] ? Number(m[2]) : null, slug: m[3]};
  return null;
}
function loadCountyZips() {
  const z = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'data', 'zcta.json'), 'utf8'));
  return new Map(z.zctas.map(r => [r.zip, r]));
}

function writePhoto(outDir, slug, photo, written) {
  const bytes = photo.bytes;
  delete photo.bytes;
  if (!bytes || !slug || photo.is_default) { photo.file = null; return photo; }
  let base = decodeURIComponent(path.basename(new URL(photo.source_url).pathname)).replace(/[^\w.-]+/g, '_');
  if (!/\.(png|jpe?g|webp|gif)$/i.test(base) || (photo.ext && !base.toLowerCase().endsWith('.' + photo.ext) && !(photo.ext === 'jpg' && /\.jpe?g$/i.test(base)))) base += '.' + (photo.ext || 'bin');
  const rel = path.posix.join('photos', slug, base);
  const abs = path.join(outDir, rel);
  const prev = written.get(rel);
  if (prev && prev !== photo.sha256) {
    const alt = path.posix.join('photos', slug, photo.sha256.slice(0, 12) + '-' + base);
    fs.writeFileSync(path.join(outDir, alt), bytes);
    written.set(alt, photo.sha256);
    photo.file = alt;
    return photo;
  }
  if (!prev) { fs.mkdirSync(path.dirname(abs), {recursive: true}); fs.writeFileSync(abs, bytes); written.set(rel, photo.sha256); }
  photo.file = rel;
  return photo;
}

// Round 2: every in-county provider with an office, minus those whose profile is already saved with every carrier
// group of the plans list open (or with no "View All" control). Ordered round-robin across specialties, and within a specialty
// round-robin across the office cities, so that any first part of the list is spread out.
function round2(providers) {
  const todo = providers.filter(p => p.in_la_county && !p.virtual_only && !p.profile_done);
  const groups = new Map();
  for (const p of todo) {
    const g = p.first_specialty_slug || 'unknown';
    if (!groups.has(g)) groups.set(g, new Map());
    const byCity = groups.get(g);
    const c = p.county_city || 'unknown';
    if (!byCity.has(c)) byCity.set(c, []);
    byCity.get(c).push(p);
  }
  const rr = lists => { const out = []; for (let k = 0; lists.some(l => k < l.length); k++) for (const l of lists) if (k < l.length) out.push(l[k]); return out; };
  const perGroup = [...groups.keys()].sort().map(g => rr([...groups.get(g).keys()].sort().map(c => groups.get(g).get(c))));
  const seen = new Set();
  return rr(perGroup).filter(p => (seen.has(p.slug) ? false : seen.add(p.slug)));
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (args.help) { process.stdout.write(fs.readFileSync(__filename, 'utf8').split('\n').slice(2, 27).map(l => l.replace(/^\/\/ ?/, '')).join('\n') + '\n'); return 0; }
  const raw = rawDir(args);
  const inputs = (args.in.length ? args.in : [path.join(raw, 'zocdoc'), path.join(raw, 'zocdoc-v2')]).map(d => path.resolve(d));
  const outDir = path.resolve(args.out || path.join(raw, 'visitwise-work', 'zocdoc'));
  if (inside(outDir, REPO_DIR)) throw new Error('refusing to write parsed Zocdoc records inside the repository: ' + outDir);
  for (const d of inputs) if (inside(d, REPO_DIR)) throw new Error('raw captures must stay outside the repository: ' + d);
  const files = inputs.flatMap(listMhtml);
  if (!files.length) throw new Error('no .mhtml files under ' + inputs.join(', '));
  fs.mkdirSync(outDir, {recursive: true});
  const noted = notedHashes(inputs);
  const county = loadCountyZips();
  const inCounty = zip => !!zip && county.has(String(zip).slice(0, 5));

  const pages = [], listings = [], profiles = [];
  let specialties = [];
  const bySha = new Map(), written = new Map();
  for (const file of files) {
    const m = readMhtml(file);
    const rel = path.relative(path.dirname(inputs.find(d => inside(file, d))), file).split(path.sep).join('/');
    const row = {file: rel, sha256: m.sha256, bytes: m.bytes, url: m.snapshotLocation, saved_at: X.savedAt(m.date), title: m.subject,
      mime_closed: m.closed, kind: null, records: 0, notes_sha256: noted.get(path.basename(file)) || null, notes_match: null, duplicate_of: null, warnings: []};
    row.notes_match = row.notes_sha256 ? row.notes_sha256 === m.sha256 : null;
    if (row.notes_match === false) row.warnings.push('SHA-256 differs from the one recorded in notes');
    if (bySha.has(m.sha256)) { row.kind = 'duplicate'; row.duplicate_of = bySha.get(m.sha256); pages.push(row); continue; }
    bySha.set(m.sha256, rel);
    const doc = H.parse(m.html());
    const kind = X.pageKind(m, doc);
    row.kind = kind;
    const source = {file: rel, sha256: m.sha256, url: m.snapshotLocation, saved_at: row.saved_at, kind};
    if (kind === 'specialties') {
      specialties = X.extractSpecialties(m, doc).map(s => ({...s, source}));
      row.records = specialties.length;
    } else if (kind === 'directory' || kind === 'search') {
      const {query, cards, warnings} = X.extractListings(m, doc, kind);
      row.warnings.push(...warnings);
      query.list = listLine(path.basename(file));
      row.query = query;
      for (const c of cards) {
        writePhoto(outDir, c.slug, c.photo, written);
        const zip = c.address && c.address.zip;
        listings.push({record: 'listing', source, query, ...c, in_la_county: inCounty(zip), county_city: zip && county.has(zip) ? county.get(zip).city : null});
      }
      row.records = cards.length;
    } else if (kind === 'profile') {
      const p = X.extractProfile(m, doc);
      row.warnings.push(...p.warnings);
      delete p.warnings;
      writePhoto(outDir, p.slug, p.photo, written);
      for (const l of p.locations) { l.in_la_county = inCounty(l.zip); l.county_city = l.zip && county.has(l.zip) ? county.get(l.zip).city : null; }
      profiles.push({record: 'profile', source, ...p, in_la_county: p.locations.some(l => l.in_la_county)});
      row.records = 1;
    }
    pages.push(row);
  }

  // One row per provider slug, joining its listing rows and profile pages.
  const prov = new Map();
  const get = slug => { if (!prov.has(slug)) prov.set(slug, {slug, zocdoc_id: null, display_name: null, specialty_labels: [], first_specialty_slug: null,
    listing_pages: [], profile_pages: [], in_la_county: false, has_office: false, virtual_only: true, county_city: null, cities: [], photo_files: [],
    profile_done: false, plans_expanded: false}); return prov.get(slug); };
  const addU = (arr, v) => { if (v && !arr.includes(v)) arr.push(v); };
  for (const l of listings) {
    if (!l.slug) continue;
    const p = get(l.slug);
    p.zocdoc_id = p.zocdoc_id || l.zocdoc_id;
    p.display_name = p.display_name || l.name.display;
    addU(p.specialty_labels, l.specialty_label);
    if (!p.first_specialty_slug && l.query.list && l.query.list.specialty_slug) p.first_specialty_slug = l.query.list.specialty_slug;
    if (!p.first_specialty_slug && l.query.specialty_slug) p.first_specialty_slug = l.query.specialty_slug;
    if (!p.first_specialty_slug && l.query.page_kind === 'search') p.first_specialty_slug = 'search:' + (l.query.search_query || 'dr_specialty=' + l.query.specialty_id).toLowerCase();
    addU(p.listing_pages, l.source.file);
    if (l.address && l.address.street) { p.has_office = true; p.virtual_only = false; }
    if (l.in_la_county) { p.in_la_county = true; p.county_city = p.county_city || l.county_city; }
    addU(p.cities, l.address && l.address.city);
    addU(p.photo_files, l.photo.file);
  }
  for (const r of profiles) {
    if (!r.slug) continue;
    const p = get(r.slug);
    p.zocdoc_id = p.zocdoc_id || r.zocdoc_id;
    p.display_name = p.display_name || r.name.display;
    addU(p.specialty_labels, r.specialty_label);
    addU(p.profile_pages, r.source.file);
    if (r.locations.length) { p.has_office = true; p.virtual_only = false; }
    if (r.in_la_county) { p.in_la_county = true; p.county_city = p.county_city || (r.locations.find(l => l.in_la_county) || {}).county_city || null; }
    for (const l of r.locations) addU(p.cities, l.city);
    addU(p.photo_files, r.photo.file);
    if (r.plans.expanded) p.plans_expanded = true;
    // Done when the plans list was saved with every carrier group open, or when the profile has nothing to open.
    if (r.plans.expanded || (r.plans.more_count === null && !r.plans.has_view_all)) p.profile_done = true;
  }
  const providers = [...prov.values()].sort((a, b) => a.slug.localeCompare(b.slug));
  const todo = round2(providers);
  const r2 = todo.map((p, k) => `r2-${String(k + 1).padStart(4, '0')}-${p.slug}.mhtml https://www.zocdoc.com/doctor/${p.slug}`);

  // Write
  const jsonl = (name, rows) => fs.writeFileSync(path.join(outDir, name), rows.map(r => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
  jsonl('pages.jsonl', pages);
  jsonl('specialties.jsonl', specialties);
  jsonl('listings.jsonl', listings);
  jsonl('profiles.jsonl', profiles);
  jsonl('providers.jsonl', providers);
  fs.writeFileSync(path.join(outDir, 'round2-urls.txt'), r2.join('\r\n') + (r2.length ? '\r\n' : ''));
  const count = (rows, f) => rows.reduce((o, r) => { const k = f(r); o[k] = (o[k] || 0) + 1; return o; }, {});
  const summary = {
    inputs: inputs.map(d => path.basename(d)), files: pages.length, kinds: count(pages, p => p.kind),
    notes_mismatches: pages.filter(p => p.notes_match === false).map(p => p.file),
    specialties: specialties.length,
    listings: {rows: listings.length, distinct_providers: new Set(listings.map(l => l.slug)).size, sponsored_rows: listings.filter(l => l.sponsored).length,
      with_coords: listings.filter(l => l.coords).length, virtual_only_rows: listings.filter(l => l.virtual_only).length,
      in_la_county_rows: listings.filter(l => l.in_la_county).length, with_photo: listings.filter(l => l.photo.file).length,
      with_more_plans_count: listings.filter(l => l.insurance.more_count !== null).length},
    profiles: profiles.map(p => ({file: p.source.file, reviews_shown: p.reviews.length, review_count: p.review_count, plans_listed: p.plans.list.length,
      plans_expanded: p.plans.expanded, carrier_groups: p.plans.carrier_groups, carrier_groups_open: p.plans.carrier_groups_open, plans_more_count: p.plans.more_count, header_carriers: p.plans.header_carriers.length, locations: p.locations.length,
      locations_with_coords: p.locations.filter(l => l.lat !== null && l.lng !== null).length, languages: p.languages.length, visit_reasons: p.visit_reasons.length,
      photo: !!p.photo.file})),
    providers: {distinct: providers.length, in_la_county: providers.filter(p => p.in_la_county).length,
      in_la_county_with_office: providers.filter(p => p.in_la_county && p.has_office).length, virtual_only: providers.filter(p => p.virtual_only).length,
      with_profile: providers.filter(p => p.profile_pages.length).length},
    photos_written: written.size,
    round2_urls: r2.length,
    warnings: pages.filter(p => p.warnings.length).map(p => ({file: p.file, warnings: p.warnings})),
  };
  fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
  if (!args.quiet) {
    const L = s => process.stdout.write(s + '\n');
    L(`zocdoc-parse: ${pages.length} files (${Object.entries(summary.kinds).map(([k, v]) => v + ' ' + k).join(', ')}) -> ${outDir}`);
    L(`  specialties ${summary.specialties}; listing rows ${listings.length} (${summary.listings.distinct_providers} providers, ${summary.listings.with_coords} with map points); profiles ${profiles.length}`);
    L(`  providers ${providers.length}, in Los Angeles County ${summary.providers.in_la_county}; photos ${written.size}; round 2 URLs ${r2.length}`);
    for (const w of summary.warnings) L(`  ! ${w.file}: ${w.warnings.join('; ')}`);
  }
  return summary.notes_mismatches.length ? 1 : 0;
}

if (require.main === module) {
  try { process.exitCode = main(); } catch (e) { process.stderr.write('zocdoc-parse: ' + e.message + '\n'); process.exitCode = 2; }
}
module.exports = {main, round2, listLine};
