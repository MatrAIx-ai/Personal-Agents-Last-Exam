#!/usr/bin/env node
'use strict';
// The v3 package catalogue: real clinicians and care sites of ten U.S. cities from open government data, plus the 25
// Los Angeles providers v2 took from saved Zocdoc pages.
//
//   node tools/build-catalog.cjs [--raw <raw>] [--metros la,phoenix] [--check]
//
// Writes data/catalog/index.json, data/catalog/<metro>.json and data/catalog-report.json. Reads only local files
// (no network): the pool of tools/catalog-extract.cjs, the map points of tools/catalog-geocode.cjs, the CMS hospital
// list, the Census place boundaries and ZIP points, and the insurers' directory rows of tools/catalog-networks.cjs.
// Node built-ins only; every list is sorted and nothing depends on the time or on chance, so two runs give the same
// bytes. --check builds in memory and compares with the committed files.
//
// What is real in a record and what is synthetic is in data/catalog-report.json ("fields").
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const X = require('./catalog-extract.cjs');
const P = require('./catalog-pool.cjs');
const T = require('./catalog-text.cjs');
const S = require('./catalog-synthetic.cjs');
const G = require('./build-geo.cjs');
const N = require('./catalog-plans.cjs');
const GEO = require('./catalog-geocode.cjs');
const R = require('./catalog-report.cjs');
const {METROS} = require('./metros.cjs');
const {compile} = require('../tests/schema-validator.cjs');

const APP = path.join(__dirname, '..'), VERSION = '3.0.0', BUILT_AT = '2026-12-31';
const CMS_SOURCE = 'cms-ndf-2026-12-04', NPPES_SOURCE = 'nppes-2026-12-14', ZOCDOC_SOURCE = 'zocdoc-pages';
// v2's public records (apps/visitwise/seeds/seed-1.json at commit 73005727), kept as they were.
const V2 = {file: 'visitwise-v3/zocdoc-v2/seed-1.json', sha256: '70373e9e5a55d1562a49c899ad345064ba2d24d96eb5d840bca14372dec6992a'};
// "+ N more" of a listing counts insurers. The profile page of this clinician says "200+ more in-network plans", which v2 took for it; the
// card on the specialty page has the insurers: three named and 95 more, so 93 after the five that the profile names.
const V2_MORE = {'prv-z12637': {was: 200, is: 93}};
const HOSPITAL_MILES = 40;
const CITY = {Phila: 'Philadelphia', 'N Hollywood': 'North Hollywood', 'Cambria Hts': 'Cambria Heights', 'New York City': 'New York', 'Jbsa Ft Sam Houston': 'Fort Sam Houston'};

const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const pad = (n, w) => String(n).padStart(w, '0');
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byId = (a, b) => cmp(a.id, b.id);
const miles = (a, b) => { const r = Math.PI / 180, dy = (b.lat - a.lat) * r, dx = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) / 2 * r); return 3958.8 * Math.sqrt(dx * dx + dy * dy); };
const usDate = s => { const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s || ''); return m ? `${m[3]}-${m[1]}-${m[2]}` : null; };
const band = n => (n === null ? null : n <= 1 ? '1' : n <= 5 ? '2-5' : n <= 20 ? '6-20' : n <= 100 ? '21-100' : '100+');
function markOf(name, salt) {
  const words = name.replace(/[^A-Za-z ]/g, ' ').split(/\s+/).filter(w => w && !/^(the|of|and|for|at|in|inc|llc|pc|pllc|pa|md|do|apc|llp|corp)$/i.test(w)), h = parseInt(P.sha1(salt).slice(0, 8), 16);
  return {initials: (words.slice(0, 2).map(w => w[0]).join('') || 'V').toUpperCase(), shape: ['circle', 'square', 'rounded', 'hexagon', 'shield', 'diamond'][h % 6], hue: (h >>> 8) % 360};
}

// ---- inputs -------------------------------------------------------------------------------------------------------
async function boundaries(raw, metros) {
  const out = new Map();
  for (const st of [...new Set(metros.map(m => m.place.slice(0, 2)))].sort()) {
    const z = G.openZip(path.join(raw, 'census', 'tiger2026-place-' + st, 'tl_2026_' + st + '_place.zip')), base = 'tl_2026_' + st + '_place';
    const rows = G.readDbf(z.read(base + '.dbf'), ['GEOID']), want = new Set(metros.map(m => m.place));
    await G.readShp(z.stream(base + '.shp'), (a, b, c, d, i) => want.has(rows[i].GEOID), (i, shape) => out.set(rows[i].GEOID, shape.parts));
    z.close();
  }
  return out;
}
function zipPoints(raw) {
  const z = G.openZip(path.join(raw, 'census', 'gaz2026-zcta', '2026_Gaz_zcta_national.zip')), text = z.read('2026_Gaz_zcta_national.txt').toString('utf8');
  z.close();
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean), head = lines[0].split('|').map(s => s.trim()), at = k => head.indexOf(k), out = new Map();
  for (const l of lines.slice(1)) { const v = l.split('|').map(s => s.trim()); out.set(v[at('GEOID')], {lat: Number(v[at('INTPTLAT')]), lng: Number(v[at('INTPTLONG')])}); }
  return out;
}
function hospitals(raw) {
  const out = new Map(), lines = fs.readFileSync(path.join(raw, X.INPUTS.hospitals), 'utf8').split(/\r?\n/).filter(Boolean), head = X.csvLine(lines[0]), at = k => head.indexOf(k);
  for (const l of lines.slice(1)) { const v = X.csvLine(l); out.set(v[at('Facility ID')], {ccn: v[at('Facility ID')], ...T.hospitalName(v[at('Facility ID')], v[at('Facility Name')]), city: T.orgName(v[at('City/Town')]), state: v[at('State')], zip: v[at('ZIP Code')].slice(0, 5)}); }
  return out;
}

// ---- one metro ----------------------------------------------------------------------------------------------------
const name = p => ({first: T.personName(p.first), middle: T.personName(p.middle), last: T.personName(p.last), suffix: T.suffixOf(p.suffix)});
function displayName(p) {
  const n = name(p), full = [n.first, n.last].join(' ') + (n.suffix ? ' ' + n.suffix : ''), first = p.creds[0];
  return (T.DOCTORAL.has(first) ? 'Dr. ' : '') + full + ', ' + p.creds.slice(0, 2).join(', ');
}
function buildMetro(m, ctx) {
  const {pool, geo, places, hosp, zips, v2, clock, networks} = ctx, city = places.get(m.place), center = zips.get(m.home_zip);
  const taken = new Set(), names = new Set(), out = {metro_id: m.id, practices: [], locations: [], providers: [], templates: [], exceptions: [], reviews: []};
  if (m.id === 'la') for (const p of v2.providers) { if (p.npi) taken.add(p.npi); if (p.last_name) names.add((p.first_name + ' ' + p.last_name).toUpperCase()); }
  const point = r => { const g = geo.results[P.officeKey(r.a1, r.zip)]; return g && g.match === 'Exact' && g.address.endsWith(' ' + r.zip) && G.pointInRings([g.lng, g.lat], city) ? g : null; };
  const tally = {tried: 0, no_exact_match: 0, outside_city: 0};
  const chosen = [], seenSite = new Set();
  // One candidate of a specialty's order: in when the office has a map point inside the city and is not in already.
  const take = (slug, p) => {
    if (taken.has(p.npi) || (!p.facility && names.has((p.first + ' ' + p.last).toUpperCase()))) return false;
    tally.tried++;
    const g = geo.results[P.officeKey(p.rows[0].a1, p.rows[0].zip)];
    if (!g) throw new Error(m.id + ': no geocoder answer for an office of ' + p.npi + '; run tools/catalog-geocode.cjs');
    if (!point(p.rows[0])) { if (g.match === 'Exact' && g.address.endsWith(' ' + p.rows[0].zip)) tally.outside_city++; else tally.no_exact_match++; return false; }
    if (p.facility) { const k = P.officeKey(p.rows[0].a1, p.rows[0].zip) + slug; if (seenSite.has(k)) return false; seenSite.add(k); }
    chosen.push({...p, rows: p.rows.filter((r, i) => i === 0 || point(r))});
    return true;
  };
  const entry = pool.get(m.id), added = {video: 0, care_sites: 0};
  for (const [slug, list] of P.ranked(m.id, entry.people)) {
    let n = 0;
    for (const p of list.slice(0, GEO.depth(slug))) { if (n >= P.QUOTA[slug]) break; if (take(slug, p)) n++; }
  }
  // The second look only adds, after every specialty had its first, so nobody of the first look changes.
  for (const {slug, target, counts, list} of P.second(m.id, entry)) {
    const have = new Set(chosen.map(p => p.npi));
    let n = chosen.filter(p => p.sp.slug === slug && counts(p)).length;
    for (const p of list) { if (n >= target) break; if (!have.has(p.npi) && take(slug, p)) { n++; added[p.facility ? 'care_sites' : 'video']++; } }
  }
  // Practices and their offices.
  const prac = new Map(), locs = new Map(), corrections = [];
  for (const p of chosen) {
    const first = p.rows[0], group = Boolean(first.pac), pid = 'prac-' + m.id + '-' + (first.pac || p.npi);
    if (!prac.has(pid)) prac.set(pid, {id: pid, group, name: group ? T.practiceName(first.pac, first.org) : p.facility ? T.orgName(p.name) : displayName(p).replace(/^Dr\. /, ''), org: first.org, pac: first.pac || null, size: group ? first.size : p.facility || p.source === 'nppes' ? null : 1,
      source: p.source, locs: new Set(), phones: new Map(), specs: new Set(), primaries: new Set()});
    const pr = prac.get(pid);
    p.practice_id = pid;
    p.location_ids = p.rows.map(r => {
      const g = point(r), id = 'loc-' + m.id + '-' + P.sha1([pid, r.a1, r.a2, r.zip].join('|')).slice(0, 10), ph = T.phone(r.phone);
      // The source row's state is a typo when the ZIP's city and the geocoder's match agree on another one: theirs is used.
      // An abbreviated city name is written out, so that one city has one name in the directories.
      const matched = /, ([A-Z]{2}), \d{5}$/.exec(g.address)[1], city = T.orgName(r.city), fixed = {};
      if (matched !== r.state && matched === m.state) fixed.state = [r.state, matched, 'ZIP ' + r.zip + ' and the Census geocoder match ' + g.address];
      if (CITY[city]) fixed.city = [city, CITY[city], 'the same city, abbreviated'];
      const {notes, ...lines} = T.addressLines(r);
      if (notes.length) fixed.address = [[r.a1, r.a2].filter(Boolean).join(' / '), [lines.street, lines.suite].filter(Boolean).join(', '), notes.join('; ')];
      if (!locs.has(id)) for (const [field, [published, used, basis]] of Object.entries(fixed)) corrections.push({location_id: id, provider_id: 'prv-' + p.npi, field, published, used, basis});
      const wrong = Object.keys(fixed).flatMap(f => (f === 'address' ? ['street', 'suite'] : [f]));
      if (!locs.has(id)) locs.set(id, {id, practice_id: pid, ...lines, city: fixed.city ? fixed.city[1] : city, state: fixed.state ? matched : r.state, zip: r.zip, lat: g.lat, lng: g.lng, phone: ph, tz: m.tz, coord_source: 'census-geocoder',
        provenance: {label: wrong.length ? 'mixed' : 'real', source_id: p.source === 'cms' ? CMS_SOURCE : NPPES_SOURCE, ...(wrong.length ? {fields_real: ['practice_id', 'street', 'suite', 'city', 'state', 'zip', 'lat', 'lng', 'phone'].filter(f => !wrong.includes(f))} : {})}});
      pr.locs.add(id); pr.phones.set(ph, (pr.phones.get(ph) || 0) + 1);
      return id;
    });
    for (const s of p.sp.ids) pr.specs.add(s);
    pr.primaries.add(p.sp.slug);
  }
  for (const pr of [...prac.values()].sort(byId)) {
    const r = {id: pr.id, name: pr.name, mark: markOf(pr.name, pr.id), location_ids: [...pr.locs].sort(), phone: [...pr.phones].sort((a, b) => b[1] - a[1] || cmp(a[0], b[0]))[0][0], cms_group_name: pr.group ? pr.org : null, org_pac_id: pr.pac,
      policy_versions: S.policyVersions(pr.id, m.tz), intake_questions: S.intakeQuestions(pr.id, pr.specs, pr.primaries), provenance: {label: 'mixed', source_id: pr.source === 'cms' ? CMS_SOURCE : NPPES_SOURCE}};
    if (pr.size !== null) r.size_band = band(pr.size);
    out.practices.push(r);
  }
  out.locations = [...locs.values()].sort(byId);
  // Clinicians.
  for (const p of chosen.sort((a, b) => cmp(a.npi, b.npi))) {
    const n = p.facility ? {first: null, middle: null, last: null, suffix: null} : name(p), near = [...new Set(p.ccn)].map(c => hosp.get(c)).filter(h => h && zips.get(h.zip) && miles(center, zips.get(h.zip)) <= HOSPITAL_MILES);
    const net = N.networkOf(p, m, networks);
    const r = {id: 'prv-' + p.npi, source: p.source, npi: p.npi, first_name: n.first, middle_name: n.middle, last_name: n.last, suffix: n.suffix, display_name: p.facility ? T.orgName(p.name) : displayName(p), credential: p.facility ? null : p.creds[0], credentials: p.facility ? [] : p.creds,
      gender: p.facility ? null : p.gender === 'F' ? 'female' : 'male', specialty_ids: p.sp.ids, primary_specialty_id: p.sp.slug, specialty_label: p.sp.label, telehealth: Boolean(p.telehealth), visit_types: p.telehealth ? ['in_person', 'video'] : ['in_person'],
      languages: net.languages, sees_children: p.children, bio: null, photo: null, practice_id: p.practice_id, location_ids: p.location_ids, visit_reason_ids: [], accepting_new: [{from: null, accepting: net.accepting}], accepted_plans: net.plans, fill_rate: 0, listed_since: null, review_summary: null,
      hospital_affiliations: near.map(h => h.ccn).sort(), medical_school: p.school && p.school !== 'OTHER' ? T.schoolName(p.school).name : null, grad_year: p.grad || null, medicare_assignment: p.assign === 'Y' ? true : p.assign === 'M' ? false : null, enrolled_since: usDate(p.since),
      provenance: {label: 'mixed', source_id: p.source === 'cms' ? CMS_SOURCE : NPPES_SOURCE}};
    r.fill_rate = S.fillRate(r);
    out.providers.push(r);
    const t = S.templatesFor(r);
    out.templates.push(...t);
    out.exceptions.push(...S.exceptionsFor(r, t, clock, S.addDays(clock, 365)));
  }
  out.templates = out.templates.map((t, i) => ({id: 'tpl-' + m.id + '-' + pad(i + 1, 5), ...t}));
  out.exceptions = [...S.metroClosures(), ...out.exceptions].map((e, i) => ({id: 'exc-' + m.id + '-' + pad(i + 1, 5), ...e}));
  if (m.id === 'la') addV2(out, v2, m);
  const renamed = [...prac.values()].sort(byId).filter(p => T.PRACTICE[p.pac]).map(p => ({practice_id: p.id, published: p.org, used: p.name}));
  return {doc: out, tally, added, corrections, renamed};
}
// The 25 Zocdoc-sourced providers with their practices, offices, hours, closures and reviews, as v2 had them.
function addV2(out, v2, m) {
  const holiday = new Set(S.metroClosures().map(e => e.date));
  out.practices.push(...v2.practices);
  out.locations.push(...v2.locations.map(({provenance, ...l}) => ({...l, tz: m.tz, coord_source: l.coord_source || 'zocdoc', provenance})));
  for (const [id, {was}] of Object.entries(V2_MORE)) if (v2.providers.find(p => p.id === id)?.insurance_more_count !== was) throw new Error(id + ': the count to correct is not ' + was);
  out.providers.push(...v2.providers.map(p => ({...p, ...(V2_MORE[p.id] ? {insurance_more_count: V2_MORE[p.id].is} : {}), specialty_ids: P.primaryCare(p.specialty_ids), sees_children: P.seesChildren({ids: p.specialty_ids, label: p.specialty_label}, []), source: 'zocdoc', medical_school: null, grad_year: null, medicare_assignment: null, enrolled_since: null, accepted_plans: p.accepted_plans.map(a => ({...a, source: 'published'}))})));
  out.templates.push(...v2.templates);
  out.exceptions.push(...v2.exceptions.filter(e => !(e.reason === 'holiday' && !e.blocks && holiday.has(e.date))));   // the metro-wide record covers them
  out.reviews.push(...v2.reviews);
}

// Hospital names: keyed by CMS facility number until here. Two facilities with one name get their city; two that still
// share it stop the build, because the App makes a hospital's id from its name.
function nameHospitals(docs, hosp) {
  const used = new Set(docs.flatMap(d => d.providers.filter(p => p.source !== 'zocdoc').flatMap(p => p.hospital_affiliations))), by = new Map(), label = new Map(), key = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  for (const c of [...used].sort()) { const k = key(hosp.get(c).name); by.set(k, [...(by.get(k) || []), c]); }
  for (const list of by.values()) for (const c of list) label.set(c, hosp.get(c).name + (list.length > 1 ? ' (' + hosp.get(c).city + ')' : ''));
  hosp.shown = [...label].map(([c, n]) => ({ccn: c, name: n, published: hosp.get(c).published, written_out: hosp.get(c).written_out}));
  const seen = new Map();
  for (const [c, n] of label) { const k = key(n); if (seen.has(k)) throw new Error('hospitals ' + seen.get(k) + ' and ' + c + ' are both "' + n + '"'); seen.set(k, c); }
  for (const d of docs) for (const p of d.providers) if (p.source !== 'zocdoc') p.hospital_affiliations = p.hospital_affiliations.map(c => label.get(c)).sort();
  return label;
}

// ---- output -------------------------------------------------------------------------------------------------------
const lines = list => (list.length ? '[\n' + list.map(x => JSON.stringify(x)).join(',\n') + '\n]' : '[]');
const metroText = d => '{"metro_id":' + JSON.stringify(d.metro_id) + ',\n' + ['practices', 'locations', 'providers', 'templates', 'exceptions', 'reviews'].map(k => JSON.stringify(k) + ':' + lines(d[k])).join(',\n') + '\n}\n';
const countsOf = d => Object.fromEntries(['providers', 'practices', 'locations', 'templates', 'exceptions', 'reviews'].map(k => [k, d[k].length]));
const indexText = ix => { const {metros, carriers, plans, ...head} = ix; return JSON.stringify(head).slice(0, -1) + ',\n' + Object.entries({metros, carriers, plans}).map(([k, v]) => JSON.stringify(k) + ':' + lines(v)).join(',\n') + '\n}\n'; };

function checkRefs(docs, index) {
  const stateOf = new Map(METROS.map(m => [m.id, m.state])), bad = [], ids = new Map(), plan = new Set(index.plans.map(p => p.id)), spec = new Set(require('./specialty-map.cjs').SPECIALTIES.map(s => s.slug));
  for (const d of docs) {
    for (const k of ['practices', 'locations', 'providers', 'templates', 'exceptions', 'reviews']) for (const r of d[k]) { if (ids.has(r.id)) bad.push(r.id + ' is in ' + ids.get(r.id) + ' and ' + d.metro_id); ids.set(r.id, d.metro_id); }
    const pr = new Map(d.practices.map(x => [x.id, x])), lo = new Map(d.locations.map(x => [x.id, x])), pv = new Set(d.providers.map(x => x.id));
    for (const l of d.locations) if (!pr.has(l.practice_id) || !pr.get(l.practice_id).location_ids.includes(l.id)) bad.push(l.id + ' is not an office of its practice');
    for (const l of d.locations) if (l.state !== stateOf.get(d.metro_id)) bad.push(l.id + ' is in ' + l.state + ', not ' + stateOf.get(d.metro_id));
    for (const p of d.practices) for (const l of p.location_ids) if (!lo.has(l)) bad.push(p.id + ' has no ' + l);
    for (const p of d.providers) {
      if (!pr.has(p.practice_id)) bad.push(p.id + ' has no practice');
      for (const l of p.location_ids) if (!lo.has(l)) bad.push(p.id + ' has no ' + l);
      for (const a of p.accepted_plans) if (!plan.has(a.plan_id)) bad.push(p.id + ' takes an unknown plan ' + a.plan_id);
      for (const s of p.specialty_ids) if (!spec.has(s)) bad.push(p.id + ' has an unknown specialty ' + s);
    }
    for (const t of [...d.templates, ...d.exceptions, ...d.reviews]) if (t.provider_id !== null && !pv.has(t.provider_id)) bad.push(t.id + ' has no provider');
  }
  return bad;
}

// The document against its schema; a failure names the first records and fields that do not fit.
function checkSchema(file, doc, schemaFile) {
  const dir = path.join(APP, 'schemas'), schema = JSON.parse(fs.readFileSync(path.join(dir, schemaFile), 'utf8')), out = [];
  if (compile(schema, dir)(doc)) return out;
  for (const [k, list] of Object.entries(doc)) {
    const item = Array.isArray(list) && schema.properties[k] && schema.properties[k].items;
    if (!item) continue;
    const fits = compile(item, dir);
    for (const r of list) if (!fits(r)) out.push(file + ': ' + (r.id || '?') + ' ' + (item.properties ? Object.keys(r).filter(f => !item.properties[f] || !compile(item.properties[f], dir)(r[f])).concat((item.required || []).filter(f => !(f in r))).join(', ') : JSON.stringify(r).slice(0, 200)));
  }
  return out.length ? out : [file + ' does not fit ' + schemaFile];
}

async function build(raw, ids) {
  const metros = METROS.filter(m => !ids || ids.includes(m.id)), v2Text = fs.readFileSync(path.join(raw, V2.file), 'utf8');
  if (sha256(v2Text) !== V2.sha256) throw new Error(V2.file + ' is not v2\'s seed');
  const v2 = JSON.parse(v2Text), clock = JSON.parse(fs.readFileSync(path.join(APP, 'data', 'clock.json'), 'utf8')).virtual_now.slice(0, 10);
  const ctx = {pool: P.loadPool(raw), geo: GEO.load(raw), places: await boundaries(raw, metros), hosp: hospitals(raw), zips: zipPoints(raw), v2, clock, networks: N.load(raw)};
  const built = metros.map(m => buildMetro(m, ctx)), docs = built.map(b => b.doc);
  nameHospitals(docs, ctx.hosp);
  const files = {}, listed = N.lists(docs, v2, ctx.networks, markOf);
  const index = {schema: 'visitwise.catalog.v3', version: VERSION, built_at: BUILT_AT,
    note: 'Built by tools/build-catalog.cjs from CMS Doctors and Clinicians (2026-12-04), NPPES (2026-12-14), the CMS hospital and affiliation files, CMS\'s National Provider Directory, the California and New York Medicaid provider lists, three insurers\' directory files and the Census geocoder. data/catalog-report.json lists what is real and what is synthetic.',
    metros: metros.map((m, i) => { const text = metroText(docs[i]); files['data/catalog/' + m.id + '.json'] = text; const c = ctx.zips.get(m.home_zip); return {id: m.id, name: m.name, state: m.state, tz: m.tz, center: {lat: c.lat, lng: c.lng}, home_zip: m.home_zip, file: m.id + '.json', sha256: sha256(text), counts: countsOf(docs[i])}; }),
    carriers: listed.carriers, plans: listed.plans};
  files['data/catalog/index.json'] = indexText(index);
  files['data/catalog-report.json'] = JSON.stringify(R.report({built, metros, ctx, raw}), null, 1) + '\n';
  const problems = [...checkRefs(docs, index), ...checkSchema('index.json', index, 'catalog-index.schema.json'), ...docs.flatMap(d => checkSchema(d.metro_id + '.json', d, 'catalog.schema.json'))];
  if (problems.length) throw new Error(problems.length + ' problems:\n  ' + problems.slice(0, 20).join('\n  '));
  return {files, docs, index, built, metros, ctx};
}

async function main(argv = process.argv.slice(2)) {
  const opt = k => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : null), raw = opt('--raw') ? path.resolve(opt('--raw')) : X.DEFAULT_RAW;
  const r = await build(raw, opt('--metros') && opt('--metros').split(','));
  let bytes = 0;
  for (const m of r.index.metros) { const b = Buffer.byteLength(r.files['data/catalog/' + m.file]); bytes += b; console.log(m.id.padEnd(13) + (b / 1e6).toFixed(2) + ' MB  ' + JSON.stringify(m.counts) + '  ' + JSON.stringify(r.built.find(x => x.doc.metro_id === m.id).tally)); }
  console.log('all ' + (bytes / 1e6).toFixed(2) + ' MB, ' + r.index.carriers.length + ' carriers, ' + r.index.plans.length + ' plans');
  if (argv.includes('--check')) {
    const off = Object.entries(r.files).filter(([f, t]) => !fs.existsSync(path.join(APP, f)) || fs.readFileSync(path.join(APP, f), 'utf8') !== t).map(([f]) => f);
    if (off.length) { console.error('differs from a fresh build: ' + off.join(', ')); process.exitCode = 1; } else console.log('check: ' + Object.keys(r.files).length + ' files are what a fresh build gives');
    return;
  }
  for (const [f, t] of Object.entries(r.files)) { fs.mkdirSync(path.dirname(path.join(APP, f)), {recursive: true}); fs.writeFileSync(path.join(APP, f), t); }
}
module.exports = {build, boundaries, zipPoints, hospitals, miles};
if (require.main === module) main().catch(e => { console.error(e.stack); process.exit(1); });
