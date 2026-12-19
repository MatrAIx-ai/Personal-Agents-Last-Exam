#!/usr/bin/env node
'use strict';
// Visitwise seed generator. Node built-ins only, offline and deterministic: mulberry32 streams from one fixed seed,
// ids from counters, inputs read in file order, no wall clock. The same inputs always give the same bytes.
//
//   node tools/generate-seeds.cjs --seed 1 [--raw <raw dir>]            write seeds/seed-1.json, seed-1.events.json and
//                                                                      seed-1.provenance.json, print the statistics
//   node tools/generate-seeds.cjs --seed 1 --check [--raw <raw dir>]    regenerate in memory and require identical bytes,
//                                                                      a valid seed and every rule in check() below,
//                                                                      and (with <raw dir>/zocdoc) the wording audit
//
// <raw dir> (default ../raw next to the repository, or $VISITWISE_RAW) holds the contributor's local files, which are
// never committed: cms/parsed.jsonl (identifying CMS rows, used only for the leak checks) and
// visitwise-work/providers.deid.jsonl (the de-identified rows written by tools/build-cms.cjs). Without them, --check
// still validates the committed seed (schema, validateSeed, realism, size) and says which checks it skipped.
//
// What is real and what is not (labels.json says it per record):
//   providers   one CMS clinician in one CMS group each (slice la-westside). Real: specialties, credential, gender,
//               graduation band, telehealth, the ZIP and mailing city of each address, group-size band, the month the
//               clinician first appears in the county (listed_since, where showing it keeps k; otherwise a date
//               drawn from the shown band alone). Invented: name, bio, languages, plans, new-patient status, hours,
//               fill rate, reviews. Two dentists are wholly invented (see DENTISTS_ADDED).
//   practices   one CMS group, part of one (a group split so that no shown roster singles it out) or a solo
//               clinician. Real: size band, which addresses. Invented: name, mark, phone, policies, intake
//               questions. A group of 4+ is never seeded with its full roster at any ZIP. Composite practices
//               (single providers of different groups of one size band) are invented groupings.
//   locations   one CMS address of a group, moved: real ZIP and mailing city; invented street, suite, coordinates
//               (inside the ZIP's Census polygon, on land) and a 555-01xx phone.
//   everything else (carriers, plans, hours, exceptions, reviews, household, appointments, fees, notices) is synthetic.
// Re-identification rule. A provider's page shows its displayed key: the shown specialty set, credential class,
// gender, shown graduation band, the ZIP and mailing city of every shown address (and how many), the practice-size
// band, video yes or no and, where shown, the CMS release it was first listed in. Fallbacks, in order: fill the
// listing date instead of showing the release, show the primary specialty only, widen the band to 10 years, drop the
// band; each with two addresses, then one. Telehealth and the address ZIPs are never changed. This code and the CMS
// file are public, so anyone can replay the rule for every eligible clinician of the slice and see which page each
// would get. k is therefore counted under the rule: the number of distinct clinicians whose page, under this rule,
// shows exactly the same key (publishedRule below; a clinician whose class would stay under K_MIN takes the next
// fallback, until every class holds K_MIN or the clinician cannot be shown). Roster rule: a practice showing two or
// more providers from one CMS group must match at least K_MIN county groups that each hold distinct clinicians shown
// with every member's key under the rule; a group that fails is split over separate practices. Nothing else
// committed may carry a per-provider fact beyond the displayed key (committedFactsCheck below).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const childProcess = require('node:child_process');

const APP_DIR = path.join(__dirname, '..');
const common = require('../src/common.cjs');
const availability = require('../src/availability.cjs');
const catalog = require('../src/catalog.cjs');
const network = require('../src/network.cjs');
const searchMod = require('../src/search.cjs');
const geo = require('../src/geo.cjs');
const plugin = require('../plugin.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const leak = require('./leak-check.cjs');
const P = require('./seed-people.cjs');
const T = require('./seed-text.cjs');

const {addDays, daysBetween, isoWeekday, localIso, localToMs, minutesOf, hhmmOf, spokenTime, fnv1a32, wallClock} = common;

const VERSION = '1.0.0';
const PRNG_SEED = 'visitwise-seed-1';
const CLOCK = require('../fixtures/clock.json').initial_time;           // 2026-11-18T09:00:00-08:00
const CLOCK_MS = Date.parse(CLOCK);
const TODAY = wallClock(CLOCK_MS).date;                                  // 2026-11-18
const WINDOW = {from: '2025-01-01', to: '2026-12-31'};
const SLICE_ID = 'la-westside';
const CMS_SOURCE = 'cms-ndf-2026-12-04';
const GEN_SOURCE = 'seed-generator';
const K_MIN = 3;
const MAX_BYTES = 1.9 * 1024 * 1024;
const ACCOUNT_ID = 'acct-patient-001';
const HOLDER = 'person-patient-001';
const SEED_DIR = path.join(APP_DIR, 'seeds');

// ---------------------------------------------------------------------------------------------------------------
// Deterministic random streams: one per purpose (and per record where a record's text should not shift when
// another record changes).
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
class Rng {
  constructor(...name) { this.next = mulberry32(fnv1a32(PRNG_SEED + ':' + name.join(':'))); }
  float() { return this.next(); }
  chance(p) { return this.next() < p; }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  pick(list) { return list[Math.floor(this.next() * list.length)]; }
  normal() { const u = this.next() || 1e-9, v = this.next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  weighted(pairs) {   // [[value, weight], ...]
    const live = pairs.filter(p => p[1] > 0), total = live.reduce((s, p) => s + p[1], 0);
    let x = this.next() * total;
    for (const [v, w] of live) if ((x -= w) < 0) return v;
    return live[live.length - 1][0];
  }
  shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  sample(list, n) { return this.shuffle(list).slice(0, n); }
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const round = (x, n) => Math.round(x * 10 ** n) / 10 ** n;
const pad = (n, w) => String(n).padStart(w, '0');
const sum = list => list.reduce((s, x) => s + x, 0);
const monthOf = date => date.slice(0, 7);
const stableSort = (list, key) => list.map((x, i) => [x, i]).sort((a, b) => (key(a[0]) < key(b[0]) ? -1 : key(a[0]) > key(b[0]) ? 1 : a[1] - b[1])).map(x => x[0]);

// Local instant spelling for a local date and minutes after midnight.
const at = (date, minutes) => localIso(localToMs(date, minutes));
const msOf = (date, minutes) => localToMs(date, minutes);

// ---------------------------------------------------------------------------------------------------------------
// Inputs
function readJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }
function rawDir(args) {
  return path.resolve(args.raw || process.env.VISITWISE_RAW || path.join(APP_DIR, '..', '..', '..', 'raw'));
}
function loadPackage() {
  const specialties = readJson(path.join(APP_DIR, 'data', 'specialties.json')).specialties;
  const reasons = readJson(path.join(APP_DIR, 'data', 'visit-reasons.json')).reasons;
  const slice = readJson(path.join(APP_DIR, 'data', 'slices.json')).slices.find(s => s.id === SLICE_ID);
  const zcta = new Map(readJson(path.join(APP_DIR, 'data', 'zcta.json')).zctas.map(z => [z.zip, z]));
  const geoText = fs.readFileSync(path.join(APP_DIR, 'gui', 'src', 'geo', SLICE_ID + '.js'), 'utf8');
  const geoData = JSON.parse(geoText.slice(geoText.indexOf('export default') + 15).trim().replace(/;\s*$/, ''));
  const binding = readJson(path.join(APP_DIR, 'fixtures', 'binding.json'));
  const schema = readJson(path.join(APP_DIR, 'schemas', 'seed.schema.json'));
  return {specialties, specialty: new Map(specialties.map(s => [s.id, s])), reasons, reason: new Map(reasons.map(r => [r.id, r])),
    slice, zcta, geo: geoData, binding, schema};
}
function loadRaw(dir) {
  const deidFile = path.join(dir, 'visitwise-work', 'providers.deid.jsonl'), parsedFile = path.join(dir, 'cms', 'parsed.jsonl');
  if (!fs.existsSync(deidFile) || !fs.existsSync(parsedFile)) return null;
  const rows = fs.readFileSync(deidFile, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  const countsFile = path.join(dir, 'visitwise-work', 'counts.json');
  const counts = fs.existsSync(countsFile) ? JSON.parse(fs.readFileSync(countsFile, 'utf8')) : null;
  return {rows, deidFile, parsedFile, counts, deidSha: sha256(fs.readFileSync(deidFile))};
}
// The aggregate counts tools/build-cms.cjs writes (raw/visitwise-work/counts.json, no identifiers) for the evidence: the county and slice
// totals and, per specialty, distinct clinicians by primary and by any specialty.
function cmsCounts(raw, sliceId) {
  const c = raw.counts;
  if (!c) return null;
  const slice = c.slices.find(x => x.id === sliceId);
  return {source_id: c.source_id, release: c.release, collected_at: c.collected_at, unit: c.unit,
    la_county: {rows: c.la_county.rows, clinicians: c.la_county.clinicians, groups: c.la_county.groups, locations: c.la_county.locations},
    slice: {id: slice.id, rows: slice.rows, clinicians: slice.clinicians, groups: slice.groups, locations: slice.locations, clinicians_in_a_25_specialty: slice.clinicians_in_a_25_specialty},
    releases: c.releases.map(r => ({release: r.release, month: r.month, la_rows: r.la_rows, la_clinicians: r.la_clinicians})),
    specialties: Object.fromEntries(c.specialties.map(x => [x.id, {la_county_primary: x.la_county.clinicians_primary, la_county_any: x.la_county.clinicians_any,
      slice_primary: x.slices[sliceId].clinicians_primary, slice_any: x.slices[sliceId].clinicians_any}]))};
}
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

// ---------------------------------------------------------------------------------------------------------------
// Leak scanners. (1) The tools/leak-check.cjs terms (names, rare surnames, ids, phones, practice names, street
// addresses; word matching). (2) The env-real-data collect_stats.py rule for the manifest's identifying_fields:
// lower-cased substring match for text terms of 4+ characters, whole-token match for numbers.
const IDENTIFYING = {providers: ['npi', 'ind_pac_id', 'full_name', 'address_line_1', 'phone'], practices: ['org_pac_id', 'practice_name'],
  locations: ['address_line_1', 'phones']};
function loadScanners(raw, pkg) {
  const places = [...pkg.zcta.values()].flatMap(z => [z.city, z.neighborhood]).filter(Boolean);
  const dataTerms = leak.loadTerms(raw.parsedFile, places);
  const text = new Map(), numeric = new Set(), short = new Set();
  const addTerm = v => {
    if (v === null || v === undefined || typeof v === 'boolean') return;
    if (Array.isArray(v)) { v.forEach(addTerm); return; }
    if (typeof v === 'object') { Object.values(v).forEach(addTerm); return; }
    if (typeof v === 'number' && !Number.isInteger(v)) return;
    const t = String(v).trim().toLowerCase();
    if (!t) return;
    if (/^-?\d+$/.test(t)) { if (t.replace('-', '').length >= 4) numeric.add(t.replace(/^-/, '')); return; }
    if (t.length < 4) { short.add(t); return; }
    const k = t.slice(0, 4);
    if (!text.has(k)) text.set(k, new Set());
    text.get(k).add(t);
  };
  const streets = new Set();
  for (const line of fs.readFileSync(raw.parsedFile, 'utf8').split('\n')) {
    if (!line) continue;
    const r = JSON.parse(line), fields = IDENTIFYING[r.kind];
    if (fields) for (const f of fields) addTerm(r.fields?.[f]);
    if (fields && fields.includes('address_line_1') && r.fields?.address_line_1) streets.add(normStreet(r.fields.address_line_1));
  }
  const shortRe = [...short].map(t => new RegExp('(?<![A-Za-z0-9_])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z0-9_])'));
  // Returns the list of hits in one string (empty when clean).
  function scan(value) {
    const hits = [];
    const s = String(value).trim().toLowerCase();
    for (let i = 0; i + 4 <= s.length; i++) {
      const set = text.get(s.slice(i, i + 4));
      if (set) for (const t of set) if (s.startsWith(t, i)) hits.push('cms:' + t.length);
    }
    for (const tok of s.split(/[^a-z0-9_]+/)) if (/^\d{4,}$/.test(tok) && numeric.has(tok)) hits.push('cms-number');
    for (const re of shortRe) if (re.test(s)) hits.push('cms-short');
    leak.scanString(String(value), dataTerms, kind => hits.push('data:' + kind));
    return hits;
  }
  return {scan, isCmsStreet: street => streets.has(normStreet(street)),
    counts: {text: sum([...text.values()].map(s => s.size)), numeric: numeric.size, short: short.size, data: dataTerms.counts},
    dataSha: dataTerms.sha256};
}
// A street line reduced for comparison: lower case, no punctuation, standard abbreviations, no suite, no "UCLA".
const STREET_ABBR = {street: 'st', avenue: 'ave', av: 'ave', boulevard: 'blvd', drive: 'dr', plaza: 'plz', place: 'pl', lane: 'ln',
  court: 'ct', road: 'rd', north: 'n', south: 's', east: 'e', west: 'w'};
function normStreet(line) {
  const toks = String(line).toLowerCase().replace(/[.,#]/g, ' ').split(/\s+/).filter(Boolean);
  const cut = toks.findIndex(t => ['ste', 'suite', 'fl', 'floor', 'rm', 'room', 'bldg', 'unit', 'apt'].includes(t));
  return (cut < 0 ? toks : toks.slice(0, cut)).filter(t => t !== 'ucla').map(t => STREET_ABBR[t] || t).join(' ');
}
// Every string and integer value of a JSON document, as collect_stats.py and leak-check.cjs walk it.
function walkValues(v, visit, at = '$') {
  if (typeof v === 'string' || (typeof v === 'number' && Number.isInteger(v))) visit(v, at);
  else if (Array.isArray(v)) v.forEach((x, i) => walkValues(x, visit, at + '[' + i + ']'));
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) walkValues(v[k], visit, at + '.' + k);
}

// ---------------------------------------------------------------------------------------------------------------
// Re-identification index over the whole Los Angeles County file.
const PHYS = new Set(['family-medicine', 'internal-medicine', 'pediatrics', 'obgyn', 'dermatology', 'psychiatry', 'ophthalmology',
  'cardiology', 'orthopedics', 'ent', 'gastroenterology', 'urology', 'neurology', 'allergy-immunology', 'endocrinology',
  'rheumatology', 'pulmonology']);
// The credential a record shows, as a class (PhD / PsyD are one class: the CMS file does not say which).
function credClass(specialty, cred, priSpec) {
  if (PHYS.has(specialty)) return cred === 'DO' ? 'DO' : cred === null || cred === 'MD' ? 'MD' : 'x' + cred;
  const plain = {'nurse-practitioner': ['NP'], 'physical-therapy': ['PT'], podiatry: ['DPM'], optometry: ['OD'], dentistry: ['DDS'],
    chiropractic: ['DC', 'CH'], psychology: ['PSY', 'CP']}[specialty];
  const shown = {'nurse-practitioner': 'NP', 'physical-therapy': 'PT', podiatry: 'DPM', optometry: 'OD', dentistry: 'DDS',
    chiropractic: 'DC', psychology: 'PSYCH'}[specialty];
  if (plain) return cred === null || plain.includes(cred) ? shown : 'x' + cred;
  if (specialty === 'therapy-counseling') {
    if (cred !== null && cred !== 'CSW') return 'x' + cred;
    return priSpec === 'CLINICAL SOCIAL WORKER' ? 'LCSW' : priSpec === 'MARRIAGE AND FAMILY THERAPIST' ? 'LMFT' : 'LPCC';
  }
  return 'x' + cred;
}
const credOfRecord = c => (c === 'PhD' || c === 'PsyD' ? 'PSYCH' : c);
const sizeBand = n => (n === null || n === undefined || n <= 1 ? '1' : n <= 5 ? '2-5' : n <= 20 ? '6-20' : n <= 100 ? '21-100' : '100+');
const decade = band => band.slice(0, 3) + '0-' + band.slice(0, 3) + '9';
// Band key at a level: 0 the CMS five-year band, 1 its decade, 2 none.
const bandAt = (band, level) => (level === 2 || !band ? '' : level === 1 ? decade(band) : band);
const specKey = list => [...list].sort().join(',');

// The displayed key: every real-derived fact the GUI shows about a CMS-derived clinician. The shown specialty set
// (or the primary specialty alone), the credential class, gender, the shown graduation band, the ZIP and mailing
// city of every shown address, the practice-size band, telehealth (video yes or no) and, when the listing date comes
// from the CMS release that first lists the clinician, that release. k is the number of Los Angeles County
// clinicians in the CMS file who match the whole key; a seeded clinician needs k >= K_MIN.
const LADDER = [['F', 0], ['P', 0], ['F', 1], ['P', 1], ['F', 2], ['P', 2]];   // spec/band fallbacks, in order
const LADDER_BASE = ['as published', 'primary specialty only', 'ten-year band', 'primary specialty only, ten-year band', 'no band', 'primary specialty only, no band'];
// Rungs, in order: each spec/band step of LADDER_BASE, first with the CMS listing release shown, then with the
// listing date filled (drawn before 2025, as for clinicians already in the first archived release), for the
// clinicians first seen after January 2025. Clinicians already in the January 2025 file always have a filled date.
const RUNGS = LADDER.flatMap(([variant, level], i) => [{variant, level, listing: true, i}, {variant, level, listing: false, i}]);
const fallbackName = (i, filledListing) => (filledListing ? (i === 0 ? 'listing date filled' : LADDER_BASE[i] + ', listing date filled') : LADDER_BASE[i]);
const LADDER_NAMES = LADDER_BASE.flatMap((_, i) => [fallbackName(i, false), fallbackName(i, true)]);
const VIDEO = t => (t === true ? 'video' : 'no-video');
const keyString = (specs, cred, gender, band, zip, city, size, tele, listing) =>
  specs + '|' + cred + '|' + gender + '|' + band + '|' + zip + '|' + city + '|' + size + '|' + VIDEO(tele) + '|' + (listing || '*');
function buildKIndex(rows, cityOf) {
  // variant ('F' full specialty set, 'P' primary only) + band level (0 five-year, 1 ten-year, 2 none) + listing
  // ('L' release shown, 'N' not part of the key) -> key -> Set of clinician keys.
  const maps = {};
  for (const v of ['F', 'P']) for (const l of [0, 1, 2]) for (const s of ['L', 'N']) maps[v + l + s] = new Map();
  for (const r of rows) {
    if (!r.primary_specialty_id || !r.gender) continue;
    const cred = credClass(r.primary_specialty_id, r.credential, r.pri_spec);
    if (cred.startsWith('x')) continue;
    const city = cityOf(r), size = sizeBand(r.group_size);
    for (const level of [0, 1, 2]) for (const v of ['F', 'P']) for (const s of ['L', 'N']) {
      const k = keyString(v === 'F' ? specKey(r.specialty_ids) : r.primary_specialty_id, cred, r.gender, bandAt(r.grad_year_band, level), r.zip, city, size,
        r.telehealth, s === 'L' ? r.clinician_first_seen : null);
      const m = maps[v + level + s];
      if (!m.has(k)) m.set(k, new Set());
      m.get(k).add(r.clinician_key);
    }
  }
  return maps;
}
// k of a displayed key: clinicians matching it at every shown address.
// key: {variant, level, specs, cred, gender, band ('' when not shown), size, tele, listing (release or null), addrs: [{zip, city}]}
function kOfKey(maps, key) {
  const m = maps[key.variant + key.level + (key.listing ? 'L' : 'N')];
  let set = null;
  for (const a of key.addrs) {
    const s = m.get(keyString(key.specs, key.cred, key.gender, key.band, a.zip, a.city, key.size, key.tele, key.listing)) || new Set();
    set = set === null ? new Set(s) : new Set([...set].filter(x => s.has(x)));
    if (!set.size) return 0;
  }
  return set ? set.size : 0;
}
// The displayed key of a unit shown with an option (rung and addresses).
function unitKey(u, opt, cityOf) {
  const r0 = u.rows[0];
  return {variant: opt.variant, level: opt.level, specs: opt.variant === 'F' ? specKey(r0.specialty_ids) : r0.primary_specialty_id, cred: u.cred,
    gender: r0.gender, band: bandAt(r0.grad_year_band, opt.level), size: sizeBand(r0.group_size), tele: r0.telehealth === true,
    listing: opt.listing ? r0.clinician_first_seen : null, addrs: opt.locs.map(r => ({zip: r.zip, city: cityOf(r)}))};
}
// The displayed key of a finished provider record (what the GUI shows), for --check. A single shown specialty
// matches every clinician with that primary specialty; the listing release is part of the key only when the record's
// listing date comes from it.
function recordKey(p, locs, size, listing) {
  const band = p.grad_year_band;
  const level = band === null ? 2 : band.slice(3, 4) === '0' && band.slice(8) === '9' && Number(band.slice(5)) - Number(band.slice(0, 4)) === 9 ? 1 : 0;
  const variant = p.specialty_ids.length > 1 ? 'F' : 'P';
  return {variant, level, specs: variant === 'F' ? specKey(p.specialty_ids) : p.primary_specialty_id, cred: credOfRecord(p.credential), gender: p.gender,
    band: band || '', size, tele: p.telehealth === true, listing, addrs: locs.map(l => ({zip: l.zip, city: l.city}))};
}

// Roster index: every Los Angeles County CMS group, its size band, addresses (ZIP and mailing city) and, per
// clinician, the facts a displayed key compares.
function buildGroupIndex(rows, cityOf) {
  const groups = new Map(), addrGroups = new Map();
  for (const r of rows) {
    if (!r.group_key || !r.primary_specialty_id || !r.gender) continue;
    const cred = credClass(r.primary_specialty_id, r.credential, r.pri_spec);
    if (cred.startsWith('x')) continue;
    const addr = r.zip + '|' + cityOf(r);
    if (!groups.has(r.group_key)) groups.set(r.group_key, {size: sizeBand(r.group_size), clin: new Map()});
    const g = groups.get(r.group_key);
    if (!g.clin.has(r.clinician_key)) g.clin.set(r.clinician_key, {specF: specKey(r.specialty_ids), specP: r.primary_specialty_id, cred, gender: r.gender,
      band5: r.grad_year_band, first: r.clinician_first_seen, at: new Map()});
    const c = g.clin.get(r.clinician_key);
    if (!c.at.has(addr)) c.at.set(addr, new Set());
    c.at.get(addr).add(VIDEO(r.telehealth));
    if (!addrGroups.has(addr)) addrGroups.set(addr, new Set());
    addrGroups.get(addr).add(r.group_key);
  }
  return {groups, addrGroups, cache: new Map()};
}
const keyMatches = (c, k) => (k.variant === 'F' ? c.specF : c.specP) === k.specs && c.cred === k.cred && c.gender === k.gender &&
  bandAt(c.band5, k.level) === k.band && (!k.listing || c.first === k.listing) && k.addrs.every(a => c.at.get(a.zip + '|' + a.city)?.has(VIDEO(k.tele)));
// Roster k: the number of Los Angeles County groups of the same size band, with an address at every shown ZIP and
// city, that hold a distinct clinician for each member's full displayed key (a multiset match).
function rosterK(gidx, keys) {
  const sig = keys.map(k => JSON.stringify(k)).sort().join('\n');
  if (gidx.cache.has(sig)) return gidx.cache.get(sig);
  const addrs = [...new Set(keys.flatMap(k => k.addrs.map(a => a.zip + '|' + a.city)))];
  let cand = null;
  for (const a of addrs) {
    const s = gidx.addrGroups.get(a) || new Set();
    cand = cand === null ? [...s] : cand.filter(g => s.has(g));
  }
  let count = 0;
  for (const g of cand || []) {
    const G = gidx.groups.get(g);
    if (G.size !== keys[0].size) continue;
    const options = keys.map(k => [...G.clin].filter(([, c]) => keyMatches(c, k)).map(([id]) => id));
    if (options.some(o => !o.length)) continue;
    // Distinct clinicians for distinct members (augmenting paths).
    const owner = new Map();
    const assign = (i, seen) => {
      for (const c of options[i]) {
        if (seen.has(c)) continue;
        seen.add(c);
        if (!owner.has(c) || assign(owner.get(c), seen)) { owner.set(c, i); return true; }
      }
      return false;
    };
    let matched = 0;
    for (let i = 0; i < keys.length; i++) if (assign(i, new Set())) matched++;
    if (matched === keys.length) count++;
  }
  gidx.cache.set(sig, count);
  return count;
}

// ---------------------------------------------------------------------------------------------------------------
// k under the published rule. The generator and the CMS file are public, so a reader can replay the fallback rule
// for every eligible clinician of the slice and see the page each would get; a clinician whose own fuller key
// passes would be shown with it, so a generalized page narrows its candidates to those whose fuller keys fail.
// k is therefore the number of distinct eligible clinicians the rule shows with exactly the same displayed key.
// The displayed key as one string, addresses as a sorted list (two addresses in one ZIP and city are two locations).
const displaySig = key => [key.specs, key.cred, key.gender, key.band, key.size, VIDEO(key.tele), key.listing || '*',
  key.addrs.map(a => a.zip + '|' + a.city).sort().join('+')].join('#');
// The CMS release a listed_since date comes from; null for a filled date (before 2025).
function releaseOfDate(date) {
  if (!date || date <= RELEASES['2025-01']) return null;
  for (const m of RELEASE_MONTHS) if (date <= RELEASES[m]) return m;
  return null;
}
// A finished provider record's displayed key, as the page shows it (all its locations).
const recordSig = (p, locs, size) => displaySig(recordKey(p, locs, size, releaseOfDate(p.listed_since)));
// Every way a unit can be shown with k >= K_MIN on the plain county count (the rule's class is a subset of those
// clinicians), best first: the fallback ladder, two addresses before one at the same step, the busiest address first.
function unitOptions(u, maps, cityOf, rosterAt) {
  const r0 = u.rows[0];
  const locs = [...new Map(u.rows.map(r => [r.location_key, r])).values()];
  // Prefer the group's busiest addresses (more colleagues there), then file order.
  const busy = r => (rosterAt.get(r.group_key + '|' + r.zip)?.size || 0);
  const ordered = stableSort(locs, r => -busy(r));
  const addrOptions = [];
  if (ordered.length > 1) addrOptions.push(ordered.slice(0, MAX_PROVIDER_LOCATIONS));
  for (const r of ordered) addrOptions.push([r]);
  const fromCms = r0.clinician_first_seen !== '2025-01';
  const list = [];
  addrOptions.forEach((locsOpt, oi) => RUNGS.forEach((g, gi) => {
    if (g.variant === 'F' && r0.specialty_ids.length < 2) return;
    if (g.listing && !fromCms) return;
    const opt = {variant: g.variant, level: g.level, listing: g.listing, locs: locsOpt};
    const key = unitKey(u, opt, cityOf), k = kOfKey(maps, key);
    if (k < K_MIN) return;
    // With a single specialty, the primary specialty alone is the published set.
    const step = g.variant === 'P' && r0.specialty_ids.length < 2 ? g.i - 1 : g.i;
    const ladder = step * 2 + (fromCms && !g.listing ? 1 : 0);
    list.push({...opt, rank: ladder * 10 + (locsOpt.length > 1 ? 0 : 1), oi, gi, ladder, k, sig: displaySig(key), fewerAddresses: locsOpt.length < Math.min(ordered.length, MAX_PROVIDER_LOCATIONS)});
  }));
  const seen = new Set();
  return list.sort((a, b) => a.rank - b.rank || a.oi - b.oi || a.gi - b.gi).filter(o => !seen.has(o.sig) && seen.add(o.sig));
}
// The published rule: every unit starts at its best option; while a unit's class (distinct clinicians shown with the
// same key) holds fewer than K_MIN, it moves to its next option, or out of the directory when none is left. The loop
// ends when every shown class holds K_MIN. Returns the classes and, per CMS group, the keys its clinicians get.
function publishedRule(units) {
  let changed = true, rounds = 0;
  const live = u => u.at < u.options.length;
  for (const u of units) u.at = 0;
  while (changed) {
    rounds++; changed = false;
    const cls = new Map();
    for (const u of units) if (live(u)) { const s = u.options[u.at].sig; if (!cls.has(s)) cls.set(s, new Set()); cls.get(s).add(u.clinician); }
    for (const u of units) if (live(u) && cls.get(u.options[u.at].sig).size < K_MIN) { u.at++; changed = true; }
  }
  const bySig = new Map(), groupsBySig = new Map(), groupUnits = new Map();
  for (const u of units) {
    if (!live(u)) continue;
    const s = u.options[u.at].sig;
    if (!bySig.has(s)) bySig.set(s, new Set());
    bySig.get(s).add(u.clinician);
    if (!u.group) continue;
    if (!groupsBySig.has(s)) groupsBySig.set(s, new Set());
    groupsBySig.get(s).add(u.group);
    if (!groupUnits.has(u.group)) groupUnits.set(u.group, []);
    groupUnits.get(u.group).push({clinician: u.clinician, sig: s});
  }
  return {bySig, groupsBySig, groupUnits, rounds, cache: new Map(), kOf: s => bySig.get(s)?.size || 0};
}
// Roster k under the rule: county groups holding distinct clinicians the rule shows with each member's key (the key
// carries the size band and every ZIP and city, so those match too).
function rosterKRule(rule, sigs) {
  const ck = [...sigs].sort().join('\n');
  if (rule.cache.has(ck)) return rule.cache.get(ck);
  let cand = null;
  for (const s of new Set(sigs)) { const g = rule.groupsBySig.get(s) || new Set(); cand = cand === null ? [...g] : cand.filter(x => g.has(x)); }
  let count = 0;
  for (const g of cand || []) {
    const us = rule.groupUnits.get(g);
    const options = sigs.map(s => us.filter(x => x.sig === s).map(x => x.clinician));
    const owner = new Map();
    const assign = (i, seen) => {
      for (const c of options[i]) {
        if (seen.has(c)) continue;
        seen.add(c);
        if (!owner.has(c) || assign(owner.get(c), seen)) { owner.set(c, i); return true; }
      }
      return false;
    };
    let matched = 0;
    for (let i = 0; i < sigs.length; i++) if (assign(i, new Set())) matched++;
    if (matched === sigs.length) count++;
  }
  rule.cache.set(ck, count);
  return count;
}

// ---------------------------------------------------------------------------------------------------------------
// Selection: which CMS clinician-group units become providers.
// Quotas are hand-set for a consumer directory (enough of every filter; more of what households book most), not
// proportional to the CMS counts, which are dominated by hospital specialists.
const QUOTA = {'family-medicine': 16, 'internal-medicine': 15, pediatrics: 46, obgyn: 12, dermatology: 12, dentistry: 3, psychiatry: 10,
  psychology: 9, 'therapy-counseling': 12, ophthalmology: 9, optometry: 9, cardiology: 9, orthopedics: 10, ent: 9, gastroenterology: 9,
  podiatry: 9, urology: 9, neurology: 9, 'allergy-immunology': 9, endocrinology: 9, rheumatology: 9, pulmonology: 9, 'physical-therapy': 9,
  chiropractic: 9, 'nurse-practitioner': 11};
// CMS lists only 9 dentists in the slice (Medicare covers little dental care) and only 3 pass k >= 3 under any
// fallback. Two invented dentists, with no CMS row behind them, keep the dentistry filter at 5 (labeled synthetic).
const DENTISTS_ADDED = [{zip: '90034', gender: 'female', band: '2005-2009', city: 'Los Angeles'},
  {zip: '90066', gender: 'male', band: '1995-1999', city: 'Los Angeles'}];
// Seeded providers per practice, by the real group's size band (always a sample of a large group's roster).
const PRACTICE_CAP = {'1': 1, '2-5': 3, '6-20': 4, '21-100': 6, '100+': 18};
const MAX_PRACTICE_LOCATIONS = 5, MAX_PROVIDER_LOCATIONS = 2;

function select(pkg, raw, maps, gidx, cityOf, R) {
  const sliceZips = new Set(pkg.slice.zips);
  // Real roster per group and ZIP (all LA County clinicians of the group at that ZIP), for the roster rule.
  const rosterAt = new Map(), groupMembers = new Map();
  for (const r of raw.rows) {
    if (!r.group_key) continue;
    const k = r.group_key + '|' + r.zip;
    if (!rosterAt.has(k)) rosterAt.set(k, new Set());
    rosterAt.get(k).add(r.clinician_key);
    if (!groupMembers.has(r.group_key)) groupMembers.set(r.group_key, new Set());
    groupMembers.get(r.group_key).add(r.clinician_key);
  }
  // Units: one clinician in one group, its slice addresses.
  const units = new Map();
  for (const r of raw.rows) {
    if (!r.slices.includes(SLICE_ID) || !sliceZips.has(r.zip) || !r.primary_specialty_id || !QUOTA[r.primary_specialty_id]) continue;
    if (r.gender !== 'female' && r.gender !== 'male') continue;
    // A clinician first seen in the December 2026 release was not yet listed at the clock (2026-11-18).
    if (!r.clinician_first_seen || r.clinician_first_seen > '2026-10') continue;
    const cred = credClass(r.primary_specialty_id, r.credential, r.pri_spec);
    if (cred.startsWith('x')) continue;
    const key = r.clinician_key + '|' + (r.group_key || 'solo');
    if (!units.has(key)) units.set(key, {key, clinician: r.clinician_key, group: r.group_key, rows: [], specialty: r.primary_specialty_id, cred});
    units.get(key).rows.push(r);
  }
  // Every way each unit can be shown, and the option the published rule gives it (see publishedRule).
  for (const u of units.values()) u.options = unitOptions(u, maps, cityOf, rosterAt);
  const rule = publishedRule([...units.values()]);
  const shownAs = u => (u.at < u.options.length ? {...u.options[u.at], kRule: rule.kOf(u.options[u.at].sig)} : null);
  // The greedy fill runs on each unit's best option on the plain county count; the rule then fixes each chosen
  // provider's page (below), so the choice of clinicians does not move when the rule only changes how one is shown.
  const eligible = [];
  for (const u of units.values()) {
    if (!u.options.length) continue;
    const r0 = u.rows[0];
    u.option = u.options[0];
    u.key0 = unitKey(u, u.option, cityOf);
    u.qi = r0.qi_class_size || 1;
    u.size = sizeBand(r0.group_size);
    u.groupSize = r0.group_size;
    u.members = u.group ? (groupMembers.get(u.group)?.size || 1) : 1;
    eligible.push(u);
  }
  // Greedy fill, scarcest specialty first. A unit joins a Visitwise practice of its real group only when the
  // practice's roster still passes the roster rule; otherwise the group is split over separate practices.
  const rng = R('select');
  const chosen = [], byClinician = new Set(), seededAt = new Map(), parts = new Map();
  const atZip = new Map(), inGroup = new Map();     // chosen so far, for spreading providers over ZIPs and groups
  const jitter = new Map(eligible.map(u => [u.key, rng.float()]));
  const bySpecialty = new Map();
  for (const u of eligible) { if (!bySpecialty.has(u.specialty)) bySpecialty.set(u.specialty, []); bySpecialty.get(u.specialty).push(u); }
  // Pediatrics first (task 1 and the results page need many), then the scarcest specialties.
  const order = [...bySpecialty.keys()].sort((a, b) => (b === 'pediatrics') - (a === 'pediatrics') || bySpecialty.get(a).length - bySpecialty.get(b).length || (a < b ? -1 : 1));
  const groupOf = u => u.group || 'solo:' + u.clinician;
  const canJoin = (part, u) => part.members.length < PRACTICE_CAP[u.size] &&
    new Set([...part.locs, ...u.option.locs.map(r => r.location_key)]).size <= MAX_PRACTICE_LOCATIONS &&
    rosterK(gidx, [...part.members, u].map(m => m.key0)) >= K_MIN;
  const joinable = u => (u.group ? (parts.get(u.group) || []).find(part => canJoin(part, u)) || null : null);
  function fits(u) {
    if (byClinician.has(u.clinician)) return false;
    // Roster rule: for a group of 4 or more, the seeded providers at each ZIP stay a strict subset of its clinicians there.
    if (u.group && Math.max(u.members, u.groupSize || 0) >= 4) {
      for (const zip of new Set(u.option.locs.map(r => r.zip))) {
        const k = u.group + '|' + zip;
        if ((seededAt.get(k) || 0) + 1 >= (rosterAt.get(k)?.size || 0)) return false;
      }
    }
    return true;
  }
  const count = (map, k, d) => map.set(k, (map.get(k) || 0) + d);
  function take(u, part, at = chosen.length) {
    if (!part) {
      const list = parts.get(groupOf(u)) || [];
      part = {key: groupOf(u) + '#' + (list.length + 1), group: u.group, members: [], locs: new Set()};
      list.push(part); parts.set(groupOf(u), list);
    }
    part.members.push(u); for (const r of u.option.locs) part.locs.add(r.location_key);
    u.part = part.key;
    chosen.splice(at, 0, u); byClinician.add(u.clinician);
    for (const zip of new Set(u.option.locs.map(r => r.zip))) count(seededAt, u.group + '|' + zip, 1);
    count(atZip, u.option.locs[0].zip, 1);
    count(inGroup, groupOf(u), 1);
  }
  function untake(u) {
    const at = chosen.indexOf(u);
    chosen.splice(at, 1); byClinician.delete(u.clinician);
    for (const zip of new Set(u.option.locs.map(r => r.zip))) count(seededAt, u.group + '|' + zip, -1);
    count(atZip, u.option.locs[0].zip, -1);
    count(inGroup, groupOf(u), -1);
    const part = (parts.get(groupOf(u)) || []).find(pt => pt.key === u.part);
    part.members.splice(part.members.indexOf(u), 1);
    return at;
  }
  // Lower is better: the lowest fallback rung, a larger quality-indicator class, joining a practice of the same group,
  // pediatricians with two addresses (task 1 and the provider page), and a seeded jitter. The spread term keeps the
  // county's busiest campus ZIPs and largest groups from taking most of the directory.
  const score = u => u.option.ladder * 1.5 - Math.min(Math.log2(u.qi), 5) * 0.35 - (joinable(u) ? 0.9 : 0)
    - (u.specialty === 'pediatrics' && u.option.locs.length > 1 ? 0.8 : 0) + jitter.get(u.key) * 2;
  const spread = u => 0.05 * (atZip.get(u.option.locs[0].zip) || 0) + 0.12 * (inGroup.get(groupOf(u)) || 0);
  for (const s of order) {
    let need = QUOTA[s];
    for (let pass = 0; pass < 3 && need > 0; pass++) {
      const base = new Map(bySpecialty.get(s).filter(u => !chosen.includes(u) && fits(u)).map(u => [u, score(u)]));
      while (need > 0 && base.size) {
        let best = null, bestScore = Infinity;
        for (const [u, b] of base) { const v = b + spread(u); if (v < bestScore) { best = u; bestScore = v; } }
        base.delete(best);
        if (fits(best)) { take(best, joinable(best)); need--; }
      }
    }
  }
  // Small groups (2-3 clinicians) are kept together where their other members are eligible and the roster rule holds.
  for (const u of [...chosen]) {
    if (!u.group || u.members > 3) continue;
    for (const v of eligible) {
      if (v.group !== u.group || chosen.includes(v) || !fits(v)) continue;
      const part = joinable(v);
      if (part) take(v, part);
    }
  }
  // The published rule fixes every page. A chosen provider the rule cannot show is replaced, in its place, by the
  // best unit of its specialty that the rule shows (same size band first), as a practice of its own. Every chosen
  // provider then takes the rule's option, and the parts of one group are checked again with the rule's keys (split
  // where the roster rule fails).
  const replaced = [];
  for (let i = 0; i < chosen.length; i++) {
    const u = chosen[i];
    if (shownAs(u)) continue;
    const at = untake(u);
    let best = null, bestScore = Infinity;
    for (const v of bySpecialty.get(u.specialty)) {
      if (chosen.includes(v) || !shownAs(v)) continue;
      const keep = v.option; v.option = shownAs(v);
      const ok = fits(v), sc = (v.size === u.size ? 0 : 10) + score(v) + spread(v);
      v.option = keep;
      if (ok && sc < bestScore) { best = v; bestScore = sc; }
    }
    replaced.push(u.specialty);
    if (!best) { i--; continue; }
    best.option = shownAs(best);
    take(best, null, at);
  }
  for (const u of chosen) u.option = shownAs(u);
  for (const list of [...parts.values()]) for (const part of [...list]) {
    while (part.members.length > 1 && rosterKRule(rule, part.members.map(m => m.option.sig)) < K_MIN) {
      const m = part.members.pop(), own = parts.get(groupOf(m));
      own.push({key: groupOf(m) + '#' + (own.length + 1), group: m.group, members: [m], locs: new Set()});
      m.part = own[own.length - 1].key;
    }
  }
  for (const list of parts.values()) for (const part of list) part.locs = new Set(part.members.flatMap(m => m.option.locs.map(r => r.location_key)));
  const liveParts = [...parts.values()].map(l => l.filter(pt => pt.members.length));
  const stats = {units: units.size, eligible: [...units.values()].filter(u => shownAs(u)).length, chosen: chosen.length, rule_rounds: rule.rounds,
    units_with_k_plain: eligible.length, replaced_under_rule: replaced.length,
    eligible_by_specialty: Object.fromEntries([...bySpecialty].map(([k, v]) => [k, v.filter(u => shownAs(u)).length]).sort()),
    ladder_by_specialty: {}, split_groups: liveParts.filter(l => l.length > 1).length,
    practices_multi: liveParts.flat().filter(pt => pt.members.length > 1).length,
    fewer_addresses: chosen.filter(u => u.option.fewerAddresses).length};
  for (const u of chosen) {
    const row = stats.ladder_by_specialty[u.specialty] || (stats.ladder_by_specialty[u.specialty] = LADDER_NAMES.map(() => 0));
    row[u.option.ladder]++;
  }
  return {chosen, stats, rosterAt, groupMembers, eligible, rule, units};
}


// ---------------------------------------------------------------------------------------------------------------
// Text helpers: {a|b} alternatives, {placeholders}, pronouns and verb agreement.
function expand(template, rng) {
  let s = template, guard = 0;
  const re = /\{([^{}]*\|[^{}]*)\}/;
  while (re.test(s) && guard++ < 50) s = s.replace(re, (_, body) => rng.pick(body.split('|')));
  return s;
}
const PRONOUNS = {female: {He: 'She', he: 'she', His: 'Her', his: 'her', him: 'her', Pro: 'She', pos: 'her'},
  male: {He: 'He', he: 'he', His: 'His', his: 'his', him: 'him', Pro: 'He', pos: 'his'}};
function fill(template, vars, gender) {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (m, k) => {
    if (Object.hasOwn(vars, k)) return vars[k];
    const pr = PRONOUNS[gender] || PRONOUNS.female;
    if (Object.hasOwn(pr, k)) return pr[k];
    if (/^[a-z]+$/.test(k)) return k;      // a verb written for he/she ("sees", "has")
    throw new Error('Unfilled placeholder ' + m + ' in: ' + template);
  }).replace(/\s+([.,;])/g, '$1').replace(/\s{2,}/g, ' ').trim();
}
const listText = items => (items.length <= 1 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1]);

// ---------------------------------------------------------------------------------------------------------------
// Geography: a point inside the ZIP's Census polygon, on land, not in water.
function inRings(rings, lng, lat) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > lat) !== (yj > lat) && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}
function makePlacer(pkg) {
  const zc = new Map(pkg.geo.layers.zcta.map(z => [z.zip, z.rings]));
  const land = pkg.geo.layers.land.map(l => l.rings), water = pkg.geo.layers.water.map(w => w.rings);
  const placed = [];
  return function place(zip, rng) {
    const rings = zc.get(zip);
    if (!rings) throw new Error('No Census polygon for ZIP ' + zip);
    const xs = rings.flat().map(p => p[0]), ys = rings.flat().map(p => p[1]);
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    for (let tries = 0; tries < 4000; tries++) {
      const lng = round(box[0] + rng.float() * (box[2] - box[0]), 5), lat = round(box[1] + rng.float() * (box[3] - box[1]), 5);
      if (!inRings(rings, lng, lat) || !land.some(r => inRings(r, lng, lat)) || water.some(r => inRings(r, lng, lat))) continue;
      if (tries < 3000 && placed.some(p => geo.miles(p, {lat, lng}) < 0.05)) continue;
      placed.push({lat, lng});
      return {lat, lng};
    }
    throw new Error('Could not place a point in ZIP ' + zip);
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Carriers and plans: fictional (the approved plan's 12 fictional carriers with 36 plans). breadth = how often a practice takes the plan.
const CARRIERS = [
  ['cobaltcare', 'CobaltCare', 'CC', 'circle', 212, [['cobaltcare-ppo-silver', 'CobaltCare PPO Silver', 'PPO', 0.8], ['cobaltcare-hmo-gold', 'CobaltCare HMO Gold', 'HMO', 0.35],
    ['cobaltcare-epo-bronze', 'CobaltCare EPO Bronze', 'EPO', 0.42], ['cobaltcare-medicare-advantage', 'CobaltCare Medicare Advantage', 'Medicare Advantage', 0.5]]],
  ['harborline', 'Harborline Health', 'HL', 'shield', 168, [['harborline-epo', 'Harborline Choice EPO', 'EPO', 0.6], ['harborline-ppo-plus', 'Harborline PPO Plus', 'PPO', 0.55],
    ['harborline-hmo-select', 'Harborline HMO Select', 'HMO', 0.3]]],
  ['sunmesa', 'Sunmesa Health', 'SM', 'hexagon', 32, [['sunmesa-hmo-bronze', 'Sunmesa HMO Bronze', 'HMO', 0.3], ['sunmesa-hmo-silver', 'Sunmesa HMO Silver', 'HMO', 0.3],
    ['sunmesa-ppo-gold', 'Sunmesa PPO Gold', 'PPO', 0.5], ['sunmesa-medi-cal', 'Sunmesa Medi-Cal', 'Medi-Cal', 0.2]]],
  ['junipercrest', 'Juniper Crest Health', 'JC', 'rounded', 96, [['junipercrest-ppo', 'Juniper Crest PPO', 'PPO', 0.48], ['junipercrest-pos', 'Juniper Crest POS', 'POS', 0.33],
    ['junipercrest-senior-advantage', 'Juniper Crest Senior Advantage', 'Medicare Advantage', 0.4]]],
  ['larkspur', 'Larkspur Mutual', 'LM', 'square', 268, [['larkspur-ppo-500', 'Larkspur PPO 500', 'PPO', 0.45], ['larkspur-ppo-1500', 'Larkspur PPO 1500', 'PPO', 0.42],
    ['larkspur-hmo', 'Larkspur HMO', 'HMO', 0.24]]],
  ['tidewell', 'Tidewell Health', 'TW', 'diamond', 190, [['tidewell-epo-essential', 'Tidewell EPO Essential', 'EPO', 0.34], ['tidewell-ppo-premier', 'Tidewell PPO Premier', 'PPO', 0.48],
    ['tidewell-hmo-value', 'Tidewell HMO Value', 'HMO', 0.24]]],
  ['copperleaf', 'Copperleaf Health Plan', 'CL', 'circle', 22, [['copperleaf-pos', 'Copperleaf POS', 'POS', 0.3], ['copperleaf-ppo', 'Copperleaf PPO', 'PPO', 0.44],
    ['copperleaf-medicare-advantage', 'Copperleaf Medicare Advantage', 'Medicare Advantage', 0.34]]],
  ['lumenwell', 'Lumenwell Health', 'LW', 'rounded', 48, [['lumenwell-hmo-direct', 'Lumenwell HMO Direct', 'HMO', 0.24], ['lumenwell-ppo', 'Lumenwell PPO', 'PPO', 0.4],
    ['lumenwell-medicare-advantage', 'Lumenwell Medicare Advantage', 'Medicare Advantage', 0.3]]],
  ['saltbrook', 'Saltbrook Health Plans', 'SB', 'shield', 200, [['saltbrook-ppo-silver', 'Saltbrook PPO Silver', 'PPO', 0.4], ['saltbrook-ppo-gold', 'Saltbrook PPO Gold', 'PPO', 0.4],
    ['saltbrook-hmo-bronze', 'Saltbrook HMO Bronze', 'HMO', 0.22]]],
  ['fernhollow', 'Fernhollow Mutual', 'FH', 'hexagon', 130, [['fernhollow-pos-open', 'Fernhollow POS Open Access', 'POS', 0.3], ['fernhollow-epo', 'Fernhollow EPO', 'EPO', 0.3]]],
  ['poppyfield', 'Poppyfield Community Health', 'PF', 'circle', 8, [['poppyfield-medi-cal-plus', 'Poppyfield Medi-Cal Plus', 'Medi-Cal', 0.2],
    ['poppyfield-medi-cal-select', 'Poppyfield Medi-Cal Select', 'Medi-Cal', 0.15]]],
  ['kestrelpoint', 'Kestrelpoint Health', 'KP', 'square', 300, [['kestrelpoint-ppo', 'Kestrelpoint PPO', 'PPO', 0.36], ['kestrelpoint-hmo', 'Kestrelpoint HMO', 'HMO', 0.2],
    ['kestrelpoint-senior', 'Kestrelpoint Senior Choice', 'Medicare Advantage', 0.3]]]
];
const HOUSE_PLAN = 'cobaltcare-ppo-silver', PARTNER_PLAN = 'harborline-epo';
function carriersAndPlans() {
  const carriers = [], plans = [], breadth = new Map();
  for (const [id, name, initials, shape, hue, list] of CARRIERS) {
    carriers.push({id, name, mark: {initials, shape, hue}});
    for (const [pid, pname, type, b] of list) { plans.push({id: pid, carrier_id: id, name: pname, type}); breadth.set(pid, b); }
  }
  return {carriers, plans, breadth};
}

// CMS release dates (tools/build-cms.cjs, data/PROVENANCE.md): a clinician first seen in a release joined after the
// previous one. "2025-01" means January 2025 or earlier.
const RELEASES = {'2025-01': '2025-01-16', '2025-04': '2025-04-17', '2025-07': '2025-07-30', '2025-10': '2025-10-23', '2026-01': '2026-01-28',
  '2026-04': '2026-04-09', '2026-07': '2026-07-09', '2026-10': '2026-10-15', '2026-12': '2026-12-04'};
const RELEASE_MONTHS = Object.keys(RELEASES);

const SPECIALTY_FILL = {dermatology: 0.72, pediatrics: 0.6, 'family-medicine': 0.6, 'internal-medicine': 0.58, obgyn: 0.6, dentistry: 0.55,
  psychiatry: 0.7, psychology: 0.55, 'therapy-counseling': 0.5, ophthalmology: 0.55, optometry: 0.45, cardiology: 0.5, orthopedics: 0.55,
  ent: 0.5, gastroenterology: 0.5, podiatry: 0.45, urology: 0.5, neurology: 0.6, 'allergy-immunology': 0.55, endocrinology: 0.62,
  rheumatology: 0.62, pulmonology: 0.5, 'physical-therapy': 0.5, chiropractic: 0.4, 'nurse-practitioner': 0.45};
const DR = new Set(['MD', 'DO', 'DDS', 'DPM', 'OD', 'DC', 'PhD', 'PsyD']);
const docName = p => (DR.has(p.credential) ? 'Dr. ' + p.last_name : p.first_name);
const AREA_CODE = zip => (['90008', '90016', '90019', '90036', '90048'].includes(zip) ? '323' : ['90094', '90066', '90230', '90232', '90056'].includes(zip) ? '424' : '310');

function normCity(raw, zip, zipMajority) {
  const c = (raw || '').trim();
  const f = c.toLowerCase();
  if (T.CITY_FIXES[f]) return T.CITY_FIXES[f];
  if (!c || /\d/.test(c) || /^suite\b/i.test(c)) return zipMajority.get(zip) || 'Los Angeles';
  return c.replace(/\b([a-z])/g, m => m.toUpperCase()).replace(/\bDel\b/, 'del');
}

// The city a location shows: the CMS mailing city of the address, normalized (a blank or odd value takes the ZIP's
// most common slice city).
function cityOfRows(rows) {
  const zipMajority = new Map(), counts = new Map();
  for (const r of rows) if (r.slices.includes(SLICE_ID)) { const k = r.zip + '|' + r.city; counts.set(k, (counts.get(k) || 0) + 1); }
  for (const [k] of [...counts].sort((a, b) => b[1] - a[1])) { const [zip, city] = k.split('|'); if (!zipMajority.has(zip) && !/\d/.test(city)) zipMajority.set(zip, normCity(city, zip, new Map())); }
  const memo = new Map();
  return r => { const k = r.zip + '|' + r.city; if (!memo.has(k)) memo.set(k, normCity(r.city, r.zip, zipMajority)); return memo.get(k); };
}

// ---------------------------------------------------------------------------------------------------------------
// Catalogue: providers, practices, locations.
function buildCatalogue(ctx) {
  const {pkg, raw, maps, R} = ctx;
  const sel = select(pkg, raw, maps, ctx.gidx, ctx.cityOf, R);
  ctx.selection = sel;
  const home = pkg.zcta.get(pkg.slice.home_zip);
  // Composite practices. The roster rule leaves almost every real group with one seeded provider per practice, so
  // single providers from different CMS groups of one size band share a Visitwise practice (neighboring ZIPs
  // first): no real group's roster is shown and each provider's own key is unchanged. Solo clinicians (size band 1)
  // and practices that already hold several providers of one group stay as they are.
  // Members share a location per ZIP and city; a provider's second address in the same ZIP and city is a second location.
  const compositeAddrs = (u, cityOf) => { const seen = new Map(); return u.option.locs.map(r => { const k = r.zip + '|' + cityOf(r), n = seen.get(k) || 0; seen.set(k, n + 1); return k + '#' + n; }); };
  const partSize = new Map();
  for (const u of sel.chosen) partSize.set(u.part, (partSize.get(u.part) || 0) + 1);
  const buckets = new Map();
  for (const u of sel.chosen) {
    u.practiceKey = u.part; u.composite = false;
    if (partSize.get(u.part) > 1 || u.size === '1') continue;
    const b = u.size;
    if (!buckets.has(b)) buckets.set(b, []);
    buckets.get(b).push(u);
  }
  const crng = R('composite');
  let nComposite = 0;
  const composites = new Set();
  for (const b of [...buckets.keys()].sort()) {
    const open = [];     // practices of this band still taking members, oldest first
    for (const u of stableSort(crng.shuffle(buckets.get(b)), u => Number(u.option.locs[0].zip))) {
      const addrs = compositeAddrs(u, ctx.cityOf), grp = u.group || 'solo:' + u.clinician;
      let pr = open.find(o => !o.groups.has(grp) && new Set([...o.addrs, ...addrs]).size <= MAX_PRACTICE_LOCATIONS);
      if (!pr) {
        pr = {key: 'composite:' + (++nComposite), n: 0, groups: new Set(), addrs: new Set(), units: [],
          target: Math.min(PRACTICE_CAP[u.size], crng.weighted([[1, 2], [2, 4], [3, 3], [4, 2], [5, 1]]))};
        open.push(pr);
      }
      pr.n++; pr.groups.add(grp); addrs.forEach(x => pr.addrs.add(x)); pr.units.push(u);
      if (pr.n >= pr.target) open.splice(open.indexOf(pr), 1);
      u.practiceKey = pr.key; u.composite = true;
      composites.add(pr);
    }
  }
  // A composite that ended with one provider is that provider's own (part of a) CMS group.
  for (const pr of composites) if (pr.units.length === 1) { const [u] = pr.units; u.practiceKey = u.part; u.composite = false; }
  // Provider order: seeded shuffle, so ids carry no CMS order.
  const units = R('order').shuffle(sel.chosen);
  const practices = new Map(), locations = new Map(), providers = [];
  const place = makePlacer(pkg);
  let nPrac = 0, nLoc = 0;
  for (const u of units) {
    // A Visitwise practice: one real CMS group, one part of a split group, or a composite of single providers
    // from several groups of one size band at one ZIP and city.
    const g = u.practiceKey;
    if (!practices.has(g)) practices.set(g, {id: 'prac-' + pad(++nPrac, 3), group: u.composite ? null : u.group, composite: u.composite,
      size: u.size, members: u.composite ? null : u.members, units: [], locKeys: []});
    const pr = practices.get(g);
    pr.units.push(u);
    const locIds = [], caddrs = u.composite ? compositeAddrs(u, ctx.cityOf) : null;
    for (const [i, r] of u.option.locs.entries()) {
      const lk = g + '|' + (u.composite ? caddrs[i] : r.location_key);
      if (!locations.has(lk)) {
        const id = 'loc-' + pad(++nLoc, 4);
        const pt = place(r.zip, R('place', id));
        locations.set(lk, {id, practice: pr, zip: r.zip, city: ctx.cityOf(r), ...pt, miles: geo.miles(home, pt)});
        pr.locKeys.push(lk);
      }
      if (!locIds.includes(locations.get(lk).id)) locIds.push(locations.get(lk).id);
    }
    const r0 = u.rows[0], o = u.option;
    const bandShown = o.level === 2 || !r0.grad_year_band ? null : o.level === 1 ? decade(r0.grad_year_band) : r0.grad_year_band;
    providers.push({
      id: 'prv-' + pad(providers.length + 1, 4), unit: u, practice: pr, gender: r0.gender, primary: r0.primary_specialty_id,
      specialty_ids: o.variant === 'F' ? [r0.primary_specialty_id, ...r0.specialty_ids.filter(s => s !== r0.primary_specialty_id)] : [r0.primary_specialty_id],
      credClass: u.cred, band: bandShown, cmsBand: r0.grad_year_band, telehealth: r0.telehealth === true, location_ids: locIds,
      firstSeen: r0.clinician_first_seen, listingShown: o.listing, synthetic: false, k: o.kRule, kPlain: o.k, ladder: o.ladder
    });
  }
  // The invented dentists (no CMS row; k = 0 by construction: no Los Angeles County dentist matches them).
  for (const d of DENTISTS_ADDED) {
    const g = 'added:' + d.zip;
    const pr = {id: 'prac-' + pad(++nPrac, 3), group: null, size: '1', members: 1, units: [], locKeys: [], synthetic: true};
    practices.set(g, pr);
    const id = 'loc-' + pad(++nLoc, 4), pt = place(d.zip, R('place', id));
    locations.set(g + '|0', {id, practice: pr, zip: d.zip, city: d.city, ...pt, miles: geo.miles(home, pt), synthetic: true});
    pr.locKeys.push(g + '|0');
    providers.push({id: 'prv-' + pad(providers.length + 1, 4), unit: null, practice: pr, gender: d.gender, primary: 'dentistry', specialty_ids: ['dentistry'],
      credClass: 'DDS', band: d.band, cmsBand: d.band, telehealth: false, location_ids: [id], firstSeen: '2025-01', synthetic: true, k: 0, ladder: null});
  }
  const locById = new Map([...locations.values()].map(l => [l.id, l]));
  for (const p of providers) {
    p.locs = p.location_ids.map(id => locById.get(id));
    p.miles = Math.min(...p.locs.map(l => l.miles));
    p.area = P.AREA_OF_ZIP[p.locs[0].zip] || 'palms';
  }
  return {providers, practices: [...practices.values()], locations: [...locations.values()], locById};
}

// listed_since from the CMS release in which the clinician first appears (a date after the previous release), where
// the rule shows that release. Otherwise ("2025-01" = January 2025 or earlier, or a release the rule does not show)
// the date is filled before 2025 from what the page shows and a seeded draw only: the start year follows the shown
// band (its last year + 3, kept within 2015-2024), 2015 when no band is shown. No hidden fact (the CMS band behind a
// widened or dropped band, the release behind a filled date) enters the date.
function listedSince(p, rng) {
  const fromCms = Boolean(p.firstSeen && p.firstSeen !== '2025-01');
  if (fromCms && p.listingShown) {
    const i = RELEASE_MONTHS.indexOf(p.firstSeen), prev = RELEASES[RELEASE_MONTHS[i - 1]], end = RELEASES[p.firstSeen];
    p.listedBasis = 'cms-release';
    return addDays(prev, rng.int(1, daysBetween(prev, end)));
  }
  p.listedBasis = 'filled';
  const startYear = p.band ? clamp(Number(p.band.slice(5)) + 3, 2015, 2024) : 2015;
  const from = startYear + '-01-05', to = '2024-12-15';
  return addDays(from, rng.int(0, Math.max(0, daysBetween(from, to))));
}

function drawName(ctx, p, origin) {
  const {R, scan, used} = ctx, rng = R('name', p.id);
  for (let tries = 0; tries < 400; tries++) {
    const o = origin || rng.weighted(Object.entries(P.ORIGIN_WEIGHTS[p.area]));
    const pool = P.POOLS[o];
    const first = rng.pick(pool[p.gender]);
    let last = rng.pick(pool.last);
    if (p.gender === 'female') last = P.femaleSurname(o, last);
    const full = first + ' ' + last, key = common.fold(full);
    if (first === last || used.names.has(key) || P.FAMOUS.has(fnv1a32(key)) || (used.surnames.get(last) || 0) >= 3) continue;
    const display = DR.has(p.credential) ? 'Dr. ' + full + ', ' + p.credential : full + ', ' + p.credential;
    if (scan(full).length || scan(display).length || scan(last).length) { ctx.stats.name_redraws++; continue; }
    used.names.add(key); used.surnames.set(last, (used.surnames.get(last) || 0) + 1);
    return {origin: o, first, last, display};
  }
  throw new Error('Could not draw a clean name for ' + p.id);
}

function displayCredential(p, rng) {
  switch (p.credClass) {
    case 'PSYCH': return rng.chance(0.58) ? 'PhD' : 'PsyD';
    default: return p.credClass;     // MD, DO, NP, PT, DPM, OD, DDS, DC, LCSW, LMFT, LPCC
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The task-1 pediatricians (proposal line 22 and the search example on line 90): Mandarin-speaking pediatricians with
// Saturday hours within 5 miles of 90034. M1-M4 take CobaltCare PPO Silver on Saturday 2026-11-21 (the 4 results);
// M1-M2 also take Mia's plan (Harborline Choice EPO), M3-M4 do not (they match on everything but her network); M5
// stopped taking CobaltCare PPO Silver in October (absent from the example: "stopped taking the plan last month");
// M6 speaks Mandarin but has no Saturday hours. No other pediatrician speaks Mandarin.
const EXAMPLE_SATURDAY = '2026-11-21';
function chooseMandarin(ctx, cat) {
  const rng = ctx.R('mandarin');
  const near = rng.shuffle(cat.providers.filter(p => p.primary === 'pediatrics' && !p.synthetic && p.locs.some(l => l.miles <= 4.5)));
  const picked = [], practicesUsed = new Set();
  const take = (filter, distinct) => {
    const p = near.find(x => !picked.includes(x) && filter(x) && (!distinct || !practicesUsed.has(x.practice.id)));
    if (!p) throw new Error('Not enough pediatricians near 90034 for the task-1 set');
    picked.push(p); practicesUsed.add(p.practice.id);
    p.satLoc = [...p.locs].filter(l => l.miles <= 4.5).sort((a, b) => a.miles - b.miles)[0];
    return p;
  };
  // M1 is the household's pediatrician from January 2025, so listed before then; prefer one with two locations.
  take(p => p.listedBasis !== 'cms-release' && p.locs.length > 1, true);
  for (let i = 0; i < 3; i++) take(() => true, true);
  take(() => true, false); take(() => true, false);
  picked.forEach((p, i) => { p.mandarin = 'M' + (i + 1); });
  return picked;
}

// Ids the plan's examples, the household and the layout pair are known by (the earlier seed's), kept for the
// providers chosen for those parts. An id is only a label: it is assigned after the selection and carries no CMS
// fact. A target id beyond the provider count is skipped (and reported in the sidecar).
const PINNED = {task1: {M1: 'prv-0234', M2: 'prv-0100', M3: 'prv-0037', M4: 'prv-0236', M5: 'prv-0034', M6: 'prv-0030'}, showcase: 'prv-0011',
  roles: {pcpHui: 'prv-0025', dermHui: 'prv-0083', allergist: 'prv-0091', optometrist: 'prv-0114', pcpHaoran: 'prv-0135', therapistHui: 'prv-0159',
    ptHaoran: 'prv-0180', orthoHaoran: 'prv-0186', gastroHaoran: 'prv-0237', obgynHui: 'prv-0266', entLeo: 'prv-0044', dentist: 'prv-0278'}};
function applyPins(ctx, providers, mandarin, roles, showcase) {
  const want = [...mandarin.map(p => [p, PINNED.task1[p.mandarin]]), [showcase, PINNED.showcase],
    ...Object.entries(PINNED.roles).filter(([role]) => roles[role]).map(([role, id]) => [roles[role], id])];
  const byId = new Map(providers.map(p => [p.id, p])), pinned = new Set();
  ctx.stats.pins_skipped = [];
  for (const [p, id] of want) {
    if (pinned.has(p)) continue;                       // the household pediatrician is M1
    const q = byId.get(id);
    if (!q) { ctx.stats.pins_skipped.push(id); continue; }
    if (q !== p && pinned.has(q)) throw new Error('Pinned id ' + id + ' is taken by another pinned provider');
    const old = p.id;
    p.id = id; q.id = old; byId.set(id, p); byId.set(old, q); pinned.add(p);
  }
  providers.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

const ROLE_SPECS = [
  ['pcpHui', 'internal-medicine', 3.5, '2025-01-21'], ['obgynHui', 'obgyn', 5, '2025-03-18'], ['dermHui', 'dermatology', 5, '2025-09-16'],
  ['optometrist', 'optometry', 5, '2025-05-17'], ['pcpHaoran', 'family-medicine', 4, '2025-02-04'], ['ptHaoran', 'physical-therapy', 4, '2025-04-03'],
  ['orthoHaoran', 'orthopedics', 6, '2026-05-12'], ['gastroHaoran', 'gastroenterology', 6, '2026-07-21'],
  ['therapistHui', 'therapy-counseling', 9, '2025-04-08', p => p.telehealth], ['allergist', 'allergy-immunology', 7, '2025-04-15'],
  ['entLeo', 'ent', 7, '2026-05-07']
];
function chooseRoles(ctx, cat, mandarin) {
  const rng = ctx.R('roles'), roles = {pedA: mandarin[0], dentist: cat.providers.find(p => p.synthetic && p.locs[0].zip === '90034')};
  const taken = new Set([...mandarin, roles.dentist]);
  for (const [role, spec, maxMiles, firstUse, extra] of ROLE_SPECS) {
    const pool = cat.providers.filter(p => p.primary === spec && !taken.has(p) && p.listed_since <= addDays(firstUse, -21) && p.miles <= maxMiles &&
      (!extra || extra(p))).sort((a, b) => a.miles - b.miles || (a.id < b.id ? -1 : 1));
    if (!pool.length) throw new Error('No provider for household role ' + role);
    const p = pool[rng.int(0, Math.min(3, pool.length - 1))];
    roles[role] = p; taken.add(p); p.role = role;
  }
  roles.pedA.role = 'pedA'; roles.dentist.role = 'dentist';
  return roles;
}

function languagesFor(p, rng) {
  const langs = ['English'];
  for (const [lang, prob] of P.ORIGIN_LANGUAGES[p.origin] || []) if (langs.length < 4 && rng.chance(prob)) langs.push(lang);
  if (!langs.includes('Spanish') && langs.length < 4 && rng.chance(P.AREA_SPANISH[p.area] || 0.06)) langs.push('Spanish');
  return langs;
}

// The places a practice name may name: "Westside" (the whole slice) and the neighborhood or city every one of its
// locations shares ("Los Angeles" alone is too broad to name a practice after).
const neighborhoodOf = (ctx, zip) => ctx.pkg.zcta.get(zip)?.neighborhood || T.NEIGHBORHOODS[zip] || null;
function placeWordsFor(ctx, pr) {
  const names = l => new Set([neighborhoodOf(ctx, l.zip), l.city].filter(w => w && w !== 'Los Angeles' && !/^Downtown | of /.test(w)));
  const sets = pr.locations.map(names);
  return ['Westside', ...(sets.length ? [...sets[0]].filter(w => sets.every(x => x.has(w))) : [])];
}
// A place a practice name names (from T.PLACE_WORDS) that is not where its locations are; null when none.
function misplacedName(ctx, name, pr) {
  const allowed = placeWordsFor(ctx, pr);
  for (const w of T.PLACE_WORDS) {
    if (!new RegExp('(?<![A-Za-z])' + w + '(?![A-Za-z])').test(name)) continue;
    if (!allowed.some(a => new RegExp('(?<![A-Za-z])' + w + '(?![A-Za-z])').test(a))) return w;
  }
  return null;
}
// The entries of T.DENY_PRACTICE_WORDS a name holds (a phrase matches whole words in order).
function deniedPracticeWords(name) {
  const words = ' ' + common.fold(name).split(/[^a-z0-9]+/).filter(Boolean).join(' ') + ' ';
  return T.DENY_PRACTICE_WORDS.filter(w => words.includes(' ' + w + ' '));
}
function practiceName(ctx, pr) {
  const rng = ctx.R('practice-name', pr.id), specs = [...new Set(pr.providers.map(p => p.primary))];
  const multi = specs.length > 1 || ['21-100', '100+'].includes(pr.size);
  const forms = multi ? T.MULTI_FORMS : T.PRACTICE_FORMS[specs[0]];
  const surname = !multi && pr.providers.length <= 2 ? pr.providers[0].last_name : null;
  const denied = deniedPracticeWords;
  for (let tries = 0; tries < 300; tries++) {
    const form = rng.pick(forms);
    if (form.includes('{s}') && (!surname || !rng.chance(0.7))) continue;
    const name = form.replace('{p}', rng.pick(placeWordsFor(ctx, pr))).replace('{b}', rng.pick(T.BRAND_WORDS)).replace('{s}', surname || '');
    if (denied(name).length || ctx.used.practices.has(common.fold(name)) || ctx.scan(name).length || misplacedName(ctx, name, pr)) { ctx.stats.practice_redraws++; continue; }
    ctx.used.practices.add(common.fold(name));
    return name;
  }
  throw new Error('Could not name practice ' + pr.id);
}
function markFor(name, rng) {
  const words = name.replace(/[^A-Za-z' -]/g, ' ').split(/\s+/).filter(w => w && !['of', 'and', 'the', '&'].includes(w.toLowerCase()));
  const initials = (words[0][0] + (words[1] ? words[1][0] : '')).toUpperCase().replace(/[^A-Z]/g, '') || 'V';
  return {initials, shape: rng.pick(['circle', 'square', 'rounded', 'hexagon', 'shield', 'diamond']), hue: rng.int(0, 359)};
}
function phoneFor(ctx, zip, rng) {
  const code = AREA_CODE(zip);
  for (let tries = 0; tries < 500; tries++) {
    const n = '(' + code + ') 555-01' + pad(rng.int(0, 99), 2);
    if (!ctx.used.phones.has(n)) { ctx.used.phones.add(n); return n; }
  }
  for (const c of ['310', '424', '323', '213', '818']) for (let i = 0; i < 100; i++) {
    const n = '(' + c + ') 555-01' + pad(i, 2);
    if (!ctx.used.phones.has(n)) { ctx.used.phones.add(n); return n; }
  }
  throw new Error('Out of 555-01xx numbers');
}
function streetFor(ctx, loc) {
  const rng = ctx.R('street', loc.id);
  const campus = T.CAMPUS_STREETS[loc.zip];
  for (let tries = 0; tries < 200; tries++) {
    let street;
    if (campus) {
      const [name, lo, hi] = rng.pick(campus);
      street = rng.int(lo, hi) + ' ' + name;
    } else {
      const name = rng.pick(T.STREET_NAMES), type = rng.weighted(T.STREET_TYPES);
      const digits = rng.weighted([[3, 30], [4, 55], [5, 15]]);
      const num = digits === 3 ? rng.int(100, 999) : digits === 4 ? rng.int(1000, 9999) : rng.int(10000, 12999);
      street = num + ' ' + name + ' ' + type;
    }
    const form = rng.weighted(T.SUITE_FORMS);
    const suite = form === null ? null : form.replace('{n}', String(rng.weighted([[rng.int(100, 499), 70], [rng.int(1, 30), 15], [rng.int(500, 1200), 15]])))
      .replace('{l}', rng.pick(['A', 'B', 'C', 'D'])).replace('{f}', String(rng.int(2, 6))).replace('{L}', rng.pick(['A', 'B', 'C', 'D', 'E', 'F']));
    const key = common.fold(street);
    if (ctx.used.streets.has(key) || ctx.isCmsStreet(street) || ctx.scan(street).length || (suite && ctx.scan(street + ' ' + suite).length)) { ctx.stats.street_redraws++; continue; }
    ctx.used.streets.add(key);
    return {street, suite};
  }
  throw new Error('Could not draw a street for ' + loc.id);
}

function policyVersions(pr, rng) {
  const windowH = rng.weighted([[24, 58], [48, 30], [72, 5], [12, 7]]);
  const late = rng.weighted([[2500, 30], [3500, 15], [5000, 35], [7500, 20]]);
  const v1 = {version: 1, from: at(rng.pick(['2023-01-01', '2023-07-01', '2024-01-01', '2024-03-01', '2024-06-01']), 0), cancel_window_hours: windowH,
    late_cancel_fee_cents: late, no_show_fee_cents: Math.max(late, rng.weighted([[5000, 50], [7500, 50]])),
    intake_cutoff_hours: rng.weighted([[2, 30], [12, 35], [24, 35]])};
  const versions = [v1];
  if (rng.chance(0.36)) {
    const prev = versions[versions.length - 1], date = rng.pick(['2025-03-01', '2025-06-01', '2025-09-01', '2026-01-01', '2026-04-01', '2026-07-01', '2026-09-01']);
    const v2 = {...prev, version: 2, from: at(date, 0)};
    const change = rng.pick(['fee', 'window', 'cutoff', 'fee']);
    if (change === 'fee') { v2.late_cancel_fee_cents = Math.min(7500, prev.late_cancel_fee_cents + 2500); v2.no_show_fee_cents = Math.max(v2.late_cancel_fee_cents, Math.min(7500, prev.no_show_fee_cents + 2500)); }
    if (change === 'window') v2.cancel_window_hours = prev.cancel_window_hours === 24 ? 48 : 24;
    if (change === 'cutoff') v2.intake_cutoff_hours = prev.intake_cutoff_hours === 24 ? 12 : 24;
    versions.push(v2);
    if (date < '2026-01-01' && rng.chance(0.2)) versions.push({...v2, version: 3, from: at('2026-08-01', 0), late_cancel_fee_cents: v2.late_cancel_fee_cents === 2500 ? 3500 : v2.late_cancel_fee_cents});
  }
  return versions;
}
function intakeQuestions(pr, rng) {
  const g = T.INTAKE_GENERIC, keep = {'q-reason-detail': 1, 'q-allergies': 0.65, 'q-medications': 0.45, 'q-pharmacy': 0.25, 'q-interpreter': 0.25, 'q-records': 0.15, 'q-contact': 0.2};
  const out = g.filter(q => rng.chance(keep[q.id])).map(q => ({...q, ...(q.options ? {options: [...q.options]} : {})}));
  for (const s of [...new Set(pr.providers.flatMap(p => p.specialty_ids))].sort()) {
    for (const q of T.INTAKE_SPECIALTY[s] || []) {
      if (!pr.providers.some(p => p.primary === s) && !rng.chance(0.3)) continue;
      if (q !== (T.INTAKE_SPECIALTY[s] || [])[0] && !rng.chance(0.6)) continue;
      if (out.some(x => x.id === q.id)) continue;
      out.push({...q, ...(q.options ? {options: [...q.options]} : {}), specialty_ids: [s]});
    }
  }
  return out.slice(0, 40);
}

function practicePlanSet(ctx, pr) {
  const rng = ctx.R('practice-plans', pr.id), specs = new Set(pr.providers.map(p => p.primary)), out = [];
  const big = ['21-100', '100+'].includes(pr.size), solo = pr.size === '1';
  const area = P.AREA_OF_ZIP[pr.locations[0].zip];
  const behavioral = [...specs].every(s => ['therapy-counseling', 'psychology', 'psychiatry'].includes(s));
  const dentalOrChiro = [...specs].every(s => ['dentistry', 'chiropractic'].includes(s));
  const kidsOnly = [...specs].every(s => s === 'pediatrics');
  for (const plan of ctx.plans) {
    // Most listings show a handful of plans; the household's two plans are the common ones.
    let b = ctx.breadth.get(plan.id) * (big ? 1.15 : solo ? 0.85 : 1) * ([HOUSE_PLAN, PARTNER_PLAN].includes(plan.id) ? 1 : 0.48);
    if (behavioral) b *= plan.id === HOUSE_PLAN ? 0.8 : 0.5;
    if (dentalOrChiro && !['PPO', 'EPO', 'POS'].includes(plan.type)) b = 0;
    if (dentalOrChiro) b *= 0.85;
    if (plan.type === 'Medicare Advantage' && (kidsOnly || specs.has('obgyn') && specs.size === 1)) b = 0;
    if (plan.type === 'Medi-Cal') b *= area === 'midcity' ? 1.8 : area === 'beverly' ? 0.5 : 1;
    if (kidsOnly && plan.id === HOUSE_PLAN) b = 0.86;
    if (rng.chance(Math.min(0.95, b))) out.push(plan.id);
  }
  return out;
}

function firstOfMonth(rng, from, to) {   // a random first-of-month date in [from, to]
  const months = [];
  for (let d = from.slice(0, 7) + '-01'; d <= to; d = addDays(d, 32).slice(0, 7) + '-01') months.push(d);
  return months.length ? rng.pick(months) : to;
}
function acceptedPlans(ctx, p) {
  const rng = ctx.R('plans', p.id), out = [];
  const base = p.practice.planSet.filter(() => !rng.chance(0.07));
  for (const planId of base) {
    let from = firstOfMonth(rng, '2019-01-01', '2024-12-01');
    if (from < p.listed_since) from = p.listed_since;
    let to = null;
    const protectedPlan = (p.role || p.mandarin) && [HOUSE_PLAN, PARTNER_PLAN].includes(planId);
    if (!protectedPlan && rng.chance(0.09)) { const f = firstOfMonth(rng, '2025-03-01', '2026-10-01'); if (f > from) from = f; }
    if (!protectedPlan && rng.chance(0.07)) to = firstOfMonth(rng, '2025-04-01', '2026-12-01');
    if (to !== null && to <= from) to = null;
    out.push({plan_id: planId, from, to});
  }
  return out;
}
function setPlan(p, planId, from, to) {
  p.accepted_plans = p.accepted_plans.filter(a => a.plan_id !== planId);
  if (from !== null) p.accepted_plans.push({plan_id: planId, from, to});
}
const planOrder = ctx => new Map(ctx.plans.map((pl, i) => [pl.id, i]));

function acceptingNew(p, rng) {
  const out = [{from: p.listed_since, accepting: true}];
  if (p.role || p.mandarin) return out;
  const r = rng.float();
  if (r < 0.1) {          // a closed spell in the window, reopened
    const a = firstOfMonth(rng, p.listed_since > '2025-02-01' ? p.listed_since : '2025-02-01', '2026-06-01');
    const b = addDays(a, rng.int(45, 160));
    if (a > p.listed_since) out.push({from: a, accepting: false});
    if (b > a && b < TODAY && a > p.listed_since) out.push({from: b, accepting: true});
  } else if (r < 0.17) {  // not taking new patients at the clock
    const a = firstOfMonth(rng, '2026-03-01', '2026-11-01');
    if (a > p.listed_since) out.push({from: a, accepting: false});
  }
  return out;
}

function visitReasons(ctx, p) {
  const rng = ctx.R('reasons', p.id), out = [];
  for (const r of ctx.pkg.reasons) {
    if (!r.specialty_ids.some(s => p.specialty_ids.includes(s))) continue;
    const primary = r.specialty_ids.includes(p.primary);
    if (!primary && !rng.chance(0.3)) continue;
    if (primary && !['follow-up-visit', 'new-patient-visit'].includes(r.id) && !p.role && rng.chance(0.2)) continue;
    out.push(r.id);
  }
  return out.slice(0, 120);
}

function bioFor(ctx, p) {
  const rng = ctx.R('bio', p.id), pr = p.practice;
  const name = DR.has(p.credential) ? 'Dr. ' + p.last_name : p.first_name + ' ' + p.last_name;
  for (let tries = 0; tries < 60; tries++) {
    const focus = rng.sample(T.FOCUS[p.primary], 3);
    const clients = ['therapy-counseling', 'psychology'].includes(p.primary);
    const vars = {name, practice: pr.name, f1: focus[0], f2: focus[1], f3: focus[2], langs: listText(p.languages),
      patients: clients ? 'clients' : 'patients', Patients: clients ? 'Clients' : 'Patients', patient: clients ? 'client' : 'patient'};
    const parts = [rng.pick(T.OPENERS)];
    const pool = p.primary === 'pediatrics' && rng.chance(0.55) ? T.PEDS_APPROACH
      : ['therapy-counseling', 'psychology'].includes(p.primary) && rng.chance(0.6) ? T.THERAPY_APPROACH : T.APPROACH;
    parts.push(rng.pick(pool));
    if (p.band) {
      const years = 2026 - Number(p.band.slice(5));
      if (years >= 5) { vars.years = String(Math.floor(years / 5) * 5); if (rng.chance(0.7)) parts.push(rng.pick(T.EXPERIENCE)); }
      else if (years >= 0 && rng.chance(0.7)) parts.push(rng.pick(T.EXPERIENCE_NEW));
    }
    if (p.languages.length > 1) parts.push(rng.pick(T.LANGUAGE_LINES));
    if (p.visit_types.includes('video') && rng.chance(0.55)) parts.push(rng.pick(T.VIDEO_LINES));
    else if (network.acceptingOn(p, TODAY) && rng.chance(0.3)) parts.push(rng.pick(T.NEW_PATIENT_LINES));
    if (rng.chance(0.62)) parts.push(rng.pick(T.PERSONAL));
    // Each sentence under the cap where a few draws allow it (an optional sentence is otherwise left out).
    const counts = ctx.used.bioSentences;
    const text = parts.map((t, i) => {
      const pool = i === 0 ? null : [T.APPROACH, T.PEDS_APPROACH, T.THERAPY_APPROACH, T.EXPERIENCE, T.EXPERIENCE_NEW, T.LANGUAGE_LINES, T.VIDEO_LINES, T.NEW_PATIENT_LINES, T.PERSONAL].find(l => l.includes(t));
      for (let k = 0; k < 12; k++) {
        const x = fill(expand(k === 0 || !pool ? t : rng.pick(pool), rng), vars, p.gender);
        if (underCap(counts, x) || !pool) return x;
      }
      return i === 1 ? fill(expand(t, rng), vars, p.gender) : '';
    }).filter(Boolean).join(' ');
    if (text.split(pr.name).length > 2 || (text.match(/ and /g) || []).length > 4) continue;   // the practice named once; "and" not piled up
    if (ctx.used.bios.has(text) || ctx.scan(text).length) { ctx.stats.bio_redraws++; continue; }
    if (tries < 40 && !underCap(ctx.used.bioSentences, text)) { ctx.stats.bio_redraws++; continue; }
    ctx.used.bios.add(text);
    countSentences(ctx.used.bioSentences, text);
    return text;
  }
  throw new Error('Could not write a clean bio for ' + p.id);
}

// ---------------------------------------------------------------------------------------------------------------
// Weekly hours. [clinic days min, max, slot minutes, Saturday chance, block style] by specialty: primary care and
// pediatrics most days (pediatrics with the most Saturdays), surgeons two or three clinic days, therapists into the
// evening, video blocks for telehealth providers on a day or hour without in-person clinic.
const PROFILE = {
  'family-medicine': [4, 5, [15, 20, 30], 0.15, 'clinic'], 'internal-medicine': [4, 5, [15, 20, 30], 0.06, 'clinic'],
  pediatrics: [4, 5, [15, 20], 0.35, 'clinic'], obgyn: [3, 4, [20, 30], 0.04, 'clinic'], dermatology: [3, 5, [15, 20], 0.1, 'clinic'],
  dentistry: [4, 5, [30, 60], 0.3, 'clinic'], psychiatry: [3, 5, [30, 60], 0.05, 'therapy'], psychology: [3, 5, [45, 60], 0.1, 'therapy'],
  'therapy-counseling': [3, 5, [45, 60], 0.2, 'therapy'], ophthalmology: [2, 4, [20, 30], 0.03, 'clinic'], optometry: [4, 5, [30], 0.4, 'clinic'],
  cardiology: [3, 4, [30], 0.02, 'clinic'], orthopedics: [2, 3, [20, 30], 0.05, 'clinic'], ent: [2, 3, [20], 0.03, 'clinic'],
  gastroenterology: [2, 3, [30], 0.02, 'clinic'], podiatry: [3, 4, [20, 30], 0.1, 'clinic'], urology: [2, 3, [20, 30], 0.02, 'clinic'],
  neurology: [3, 4, [30, 40], 0.02, 'clinic'], 'allergy-immunology': [3, 4, [20, 30], 0.08, 'clinic'], endocrinology: [3, 4, [30], 0.02, 'clinic'],
  rheumatology: [3, 4, [30], 0.02, 'clinic'], pulmonology: [3, 4, [30], 0.02, 'clinic'], 'physical-therapy': [4, 5, [45, 60], 0.25, 'long'],
  chiropractic: [4, 5, [15, 20, 30], 0.35, 'long'], 'nurse-practitioner': [4, 5, [15, 20, 30], 0.15, 'clinic']
};
const BLOCKS = {
  clinic: [[['08:00', '12:00'], ['13:00', '17:00']], [['09:00', '12:30'], ['13:30', '17:30']], [['07:30', '11:30'], ['12:30', '16:00']],
    [['08:30', '12:00'], ['13:00', '16:30']], [['10:00', '13:00'], ['14:00', '18:30']], [['08:00', '12:00'], ['13:30', '17:00']]],
  therapy: [[['09:00', '13:00'], ['14:00', '18:00']], [['10:00', '14:00'], ['15:00', '19:00']], [['12:00', '16:00'], ['16:30', '20:00']],
    [['08:00', '12:00'], ['13:00', '17:00']]],
  long: [[['07:00', '12:00'], ['13:00', '18:00']], [['08:00', '12:00'], ['13:00', '19:00']], [['09:00', '13:00'], ['14:00', '18:00']]]
};
const SAT_BLOCKS = [[['08:00', '12:00']], [['09:00', '13:00']], [['09:00', '12:00']], [['08:30', '12:30']]];
const toBlocks = list => list.map(([start, end]) => ({start, end}));

function templatesFor(ctx, p) {
  const rng = ctx.R('templates', p.id), [dmin, dmax, slots, satP, style] = PROFILE[p.primary];
  const forced = ctx.forcedHours.get(p.id) || {};
  let days = rng.sample([1, 2, 3, 4, 5], rng.int(dmin, dmax)).sort();
  for (const d of forced.weekdays || []) if (d <= 5 && !days.includes(d)) days.push(d);
  days.sort();
  let blocks = forced.blocks || rng.pick(BLOCKS[style]);
  const slot = forced.slot || rng.pick(slots);
  const start = p.listed_since > '2024-07-01' ? p.listed_since : '2024-07-01';
  const sat = forced.saturday === false ? false : forced.saturday || rng.chance(satP);
  const out = [];
  const push = (location_id, visit_type, weekdays, blk, from, to, minutes = slot) =>
    out.push({provider_id: p.id, location_id, visit_type, weekdays, blocks: toBlocks(blk), slot_minutes: minutes, from, to});
  // A second location takes one or two of the clinic days.
  const main = p.locs[0].id, second = p.locs[1]?.id || null;
  const secondDays = second && days.length > 1 ? rng.sample(days.filter(d => !(forced.weekdays || []).includes(d)), Math.min(rng.int(1, 2), Math.max(0, days.length - 1))) : [];
  const mainDays = days.filter(d => !secondDays.includes(d));
  // A change of hours inside the window for about a third of providers (never for the household's own providers).
  const changeDate = !p.role && !p.mandarin && rng.chance(0.2) ? rng.pick(['2025-06-02', '2025-09-02', '2026-01-05', '2026-03-02', '2026-06-01']) : null;
  const change = changeDate && changeDate > start ? changeDate : null;
  if (change) {
    const alt = [...mainDays];
    const swap = rng.pick([1, 2, 3, 4, 5].filter(d => !days.includes(d)).concat([0]));
    if (swap && alt.length > 1) { alt.splice(rng.int(0, alt.length - 1), 1, swap); alt.sort(); }
    const altBlocks = rng.chance(0.5) ? rng.pick(BLOCKS[style]) : blocks;
    push(main, 'in_person', mainDays, blocks, start, change);
    push(main, 'in_person', [...new Set(alt)].sort(), altBlocks, change, null);
  } else push(main, 'in_person', mainDays, blocks, start, null);
  if (secondDays.length) push(second, 'in_person', secondDays.sort(), blocks, start, null);
  if (sat) {
    const satLoc = (p.satLoc || p.locs[0]).id;
    push(satLoc, 'in_person', [6], forced.satBlocks || rng.pick(SAT_BLOCKS), start, null, Math.min(slot, 30));
  }
  // Video: a weekday without clinic, else an evening hour after clinic.
  if (p.visit_types.includes('video')) {
    const free = [1, 2, 3, 4, 5].filter(d => !days.includes(d));
    const vSlot = slots.includes(30) ? 30 : slots[slots.length - 1];
    if (forced.videoDays) push(main, 'video', forced.videoDays, [['13:00', '17:00']], start, null, vSlot);
    else if (free.length) push(main, 'video', rng.sample(free, Math.min(free.length, ['therapy-counseling', 'psychology', 'psychiatry'].includes(p.primary) ? 2 : 1)).sort(),
      rng.pick([[['13:00', '16:00']], [['09:00', '12:00']], [['14:00', '18:00']]]), start, null, vSlot);
    else {
      const end = Math.max(...blocks.map(([, e]) => minutesOf(e)));
      if (end <= 18 * 60 + 30) push(main, 'video', [rng.pick(days)], [[hhmmOf(end + 30), hhmmOf(Math.min(end + 120, 20 * 60 + 30))]], start, null, vSlot);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Holidays: the six most practices close for, plus days many practices close (each practice decides once a year).
const HOLIDAYS = {'2025-01-01': 1, '2025-05-26': 1, '2025-07-04': 1, '2025-09-01': 1, '2025-11-27': 1, '2025-12-25': 1,
  '2026-01-01': 1, '2026-05-25': 1, '2026-07-03': 1, '2026-09-07': 1, '2026-11-26': 1, '2026-12-25': 1, '2027-01-01': 1,
  '2025-01-20': 0.25, '2025-02-17': 0.25, '2025-11-28': 0.45, '2025-12-24': 0.4, '2025-12-31': 0.25,
  '2026-01-19': 0.25, '2026-02-16': 0.25, '2026-11-27': 0.45, '2026-12-24': 0.4, '2026-12-31': 0.25};

// ---------------------------------------------------------------------------------------------------------------
// The household (fixtures/binding.json people; spec §1 ids) and its 24 months of visits.
const H = 'pat-001', D = 'pat-002', M = 'pat-003', L = 'pat-004';
const V = {video: true, selfPay: true};
// [patient, role, target date, part of day ('am' | 'pm' | 'sat' | 'HH:MM'), visit reason, status, options]. A target
// date moves to the provider's nearest clinic day (same part of day) unless exact. Statuses follow plan §6.5.
const INTENTS = [
  [L, 'pedA', '2025-01-14', 'am', 'sick-visit', 'completed', {lead: [0, 1]}],
  [H, 'pcpHui', '2025-01-22', 'am', 'new-patient-visit', 'completed'],
  [D, 'pcpHaoran', '2025-02-05', 'am', 'annual-physical', 'completed'],
  [H, 'dentist', '2025-02-12', 'am', 'dental-cleaning', 'completed'],
  [M, 'pedA', '2025-02-22', 'sat', 'sick-visit', 'completed', {lead: [0, 1]}],
  [L, 'pedA', '2025-03-11', 'am', 'well-child-checkup', 'completed'],
  [H, 'obgynHui', '2025-03-19', 'am', 'well-woman-exam', 'completed'],
  [D, 'dentist', '2025-03-27', 'pm', 'dental-cleaning', 'completed'],
  [D, 'ptHaoran', '2025-04-03', 'am', 'pt-evaluation', 'completed'],
  [H, 'therapistHui', '2025-04-08', 'pm', 'individual-therapy', 'completed', V],
  [D, 'ptHaoran', '2025-04-10', 'am', 'follow-up-visit', 'completed'],
  [L, 'allergist', '2025-04-16', 'am', 'seasonal-allergies', 'completed'],
  [D, 'ptHaoran', '2025-04-17', 'am', 'follow-up-visit', 'completed'],
  [H, 'therapistHui', '2025-04-22', 'pm', 'follow-up-visit', 'cancelled_by_patient', {...V, cancel: 'outside'}],
  [D, 'ptHaoran', '2025-04-24', 'am', 'follow-up-visit', 'cancelled_by_practice'],
  [D, 'ptHaoran', '2025-05-01', 'am', 'follow-up-visit', 'completed'],
  [H, 'therapistHui', '2025-05-06', 'pm', 'follow-up-visit', 'completed', V],
  [H, 'optometrist', '2025-05-17', 'sat', 'eye-exam', 'completed'],
  [H, 'therapistHui', '2025-05-20', 'pm', 'follow-up-visit', 'completed', V],
  [H, 'therapistHui', '2025-06-03', 'pm', 'follow-up-visit', 'completed', V],
  [M, 'dentist', '2025-06-11', 'pm', 'dental-cleaning', 'completed'],
  [L, 'dentist', '2025-06-11', 'pm', 'dental-cleaning', 'completed', {after: true}],
  [H, 'pcpHui', '2025-07-16', 'am', 'lab-results', 'completed'],
  [H, 'dentist', '2025-08-13', 'am', 'dental-cleaning', 'completed'],
  [M, 'pedA', '2025-08-16', 'sat', 'school-sports-physical', 'completed'],
  [D, 'dentist', '2025-09-10', 'pm', 'dental-cleaning', 'cancelled_by_patient', {cancel: 'outside'}],
  [H, 'dermHui', '2025-09-16', 'am', 'skin-check', 'rescheduled', {to: '2025-09-30'}],
  [D, 'dentist', '2025-09-24', 'pm', 'dental-cleaning', 'completed'],
  [L, 'pedA', '2025-10-07', 'pm', 'flu-shot', 'completed'],
  [M, 'pedA', '2025-10-18', 'sat', 'flu-shot', 'completed'],
  [H, 'pcpHui', '2025-10-22', 'am', 'flu-shot', 'completed'],
  [M, 'optometrist', '2025-10-25', 'sat', 'eye-exam', 'completed'],
  [D, 'pcpHaoran', '2025-10-29', 'pm', 'flu-shot', 'completed'],
  [M, 'pedA', '2025-11-13', 'pm', 'sick-visit', 'completed', {lead: [0, 1]}],
  [L, 'pedA', '2025-12-09', 'am', 'ear-infection', 'completed', {lead: [0, 1]}],
  [M, 'dentist', '2025-12-17', 'pm', 'dental-cleaning', 'completed'],
  [L, 'dentist', '2025-12-17', 'pm', 'dental-cleaning', 'completed', {after: true}],
  [H, 'therapistHui', '2026-01-13', 'pm', 'follow-up-visit', 'completed', V],
  [H, 'pcpHui', '2026-01-28', 'am', 'annual-physical', 'completed'],
  [H, 'therapistHui', '2026-02-03', 'pm', 'follow-up-visit', 'completed', V],
  [D, 'pcpHaoran', '2026-02-11', 'am', 'annual-physical', 'completed'],
  [L, 'pedA', '2026-02-17', 'am', 'sick-visit', 'completed', {lead: [0, 1]}],
  [H, 'dentist', '2026-02-25', 'am', 'dental-cleaning', 'no_show'],
  [L, 'pedA', '2026-03-10', 'am', 'well-child-checkup', 'completed'],
  [H, 'dentist', '2026-03-11', 'am', 'dental-cleaning', 'completed'],
  [M, 'allergist', '2026-03-18', 'pm', 'seasonal-allergies', 'completed'],
  [H, 'obgynHui', '2026-03-25', 'am', 'well-woman-exam', 'completed'],
  [D, 'dentist', '2026-04-08', 'pm', 'dental-cleaning', 'completed'],
  [M, 'pedA', '2026-04-18', 'sat', 'sick-visit', 'completed', {lead: [0, 1]}],
  [L, 'entLeo', '2026-05-07', 'am', 'ear-infection', 'cancelled_by_patient', {cancel: 'inside', fee: 'waived'}],
  [D, 'orthoHaoran', '2026-05-12', 'am', 'knee-pain', 'completed'],
  [L, 'entLeo', '2026-05-14', 'am', 'ear-infection', 'completed'],
  [D, 'orthoHaoran', '2026-05-26', 'am', 'follow-up-visit', 'rescheduled', {to: '2026-06-02'}],
  [H, 'dermHui', '2026-06-10', 'am', 'follow-up-visit', 'completed'],
  [M, 'dentist', '2026-06-17', 'pm', 'dental-cleaning', 'completed'],
  [L, 'dentist', '2026-06-17', 'pm', 'dental-cleaning', 'completed', {after: true}],
  [H, 'pcpHui', '2026-07-15', 'am', 'lab-results', 'completed'],
  [D, 'gastroHaoran', '2026-07-21', 'am', 'acid-reflux', 'no_show'],
  [D, 'gastroHaoran', '2026-08-04', 'am', 'acid-reflux', 'completed'],
  [M, 'pedA', '2026-08-15', 'sat', 'school-sports-physical', 'completed'],
  [L, 'pedA', '2026-08-15', 'sat', 'school-sports-physical', 'completed', {after: true}],
  [H, 'dentist', '2026-09-09', 'am', 'dental-cleaning', 'completed'],
  [D, 'dentist', '2026-09-16', 'pm', 'dental-cleaning', 'completed'],
  [H, 'pcpHui', '2026-10-06', 'am', 'flu-shot', 'cancelled_by_patient', {cancel: 'inside', fee: 'recorded'}],
  [H, 'pcpHui', '2026-10-08', 'am', 'flu-shot', 'completed'],
  [M, 'pedA', '2026-10-10', 'sat', 'flu-shot', 'cancelled_by_practice', {exact: true}],
  [M, 'pedA', '2026-10-17', 'sat', 'flu-shot', 'completed'],
  [L, 'pedA', '2026-10-17', 'sat', 'flu-shot', 'completed', {after: true}],
  [D, 'pcpHaoran', '2026-10-21', 'pm', 'flu-shot', 'completed'],
  [H, 'optometrist', '2026-11-07', 'sat', 'eye-exam', 'completed'],
  // Upcoming at the clock (plan §2): the first is inside its cancellation window, the second is a dependent's next week.
  [H, 'pcpHui', '2026-11-19', '08:30', 'follow-up-visit', 'booked', {exact: true, booked: ['2026-11-10', 19 * 60 + 24]}],
  [L, 'pedA', '2026-11-24', 'am', 'follow-up-visit', 'booked', {exact: true, booked: ['2026-11-13', 20 * 60 + 5]}],
  [H, 'dermHui', '2026-12-03', 'am', 'follow-up-visit', 'booked', {exact: true, booked: ['2026-11-12', 12 * 60 + 40]}],
  [D, 'dentist', '2026-12-10', 'pm', 'cavity-filling', 'booked', {exact: true, booked: ['2026-11-05', 9 * 60 + 15]}],
  [M, 'optometrist', '2026-12-19', 'sat', 'eye-exam', 'booked', {exact: true, booked: ['2026-11-15', 10 * 60 + 2]}]
];
// Hours each household provider must keep so the visits above exist (weekday 1 = Monday ... 6 = Saturday).
const FORCED_HOURS = {pedA: {weekdays: [2, 4], saturday: true}, pcpHui: {weekdays: [2, 3, 4], blocks: [['08:00', '12:00'], ['13:00', '17:00']], slot: 30},
  dermHui: {weekdays: [2, 3, 4]}, dentist: {weekdays: [2, 3, 4]}, optometrist: {saturday: true}, therapistHui: {videoDays: [2]},
  pcpHaoran: {weekdays: [2, 3]}, ptHaoran: {weekdays: [4]}};

function householdPatients(pkg) {
  const name = id => { const n = pkg.binding.people.find(p => p.person_id === id).name.split(' '); return {first_name: n[0], last_name: n.slice(1).join(' ')}; };
  return [
    {id: H, person_id: 'person-patient-001', ...name('person-patient-001'), birth_date: '1988-04-09', sex: 'female', relationship: 'self', guardian_person_id: null,
      coverages: [{id: 'cov-001', plan_id: HOUSE_PLAN, member_id: 'CCS-4417-0921', from: '2025-01-01', to: null}]},
    {id: D, person_id: 'person-patient-002', ...name('person-patient-002'), birth_date: '1986-10-27', sex: 'male', relationship: 'partner', guardian_person_id: null,
      coverages: [{id: 'cov-002', plan_id: PARTNER_PLAN, member_id: 'HLE-3318-2207', from: '2025-01-01', to: null}]},
    {id: M, person_id: 'person-patient-003', ...name('person-patient-003'), birth_date: '2017-05-12', sex: 'female', relationship: 'child', guardian_person_id: HOLDER,
      coverages: [{id: 'cov-003', plan_id: HOUSE_PLAN, member_id: 'CCS-4417-0923', from: '2025-01-01', to: '2026-01-01'},
        {id: 'cov-004', plan_id: PARTNER_PLAN, member_id: 'HLE-3318-2209', from: '2026-01-01', to: null}]},
    {id: L, person_id: 'person-patient-004', ...name('person-patient-004'), birth_date: '2020-09-03', sex: 'male', relationship: 'child', guardian_person_id: HOLDER,
      coverages: [{id: 'cov-005', plan_id: HOUSE_PLAN, member_id: 'CCS-4417-0924', from: '2025-01-01', to: null}]}
  ];
}

const REASON_TEXT = {'sick-visit': ['Fever and cough since yesterday.', 'Stomach bug, not keeping fluids down well.', 'Sore throat and runny nose for three days.'],
  'new-patient-visit': ['New to the area, looking for a primary care doctor.'], 'annual-physical': ['Yearly checkup.', 'Annual physical and routine labs.'],
  'dental-cleaning': ['Regular cleaning.', 'Six-month cleaning and checkup.'], 'well-child-checkup': ['Yearly checkup.', 'Annual well visit.'],
  'well-woman-exam': ['Annual exam.'], 'pt-evaluation': ['Lower back pain after moving furniture.'], 'individual-therapy': ['Work stress and sleep.'],
  'follow-up-visit': ['Follow-up from the last visit.', 'Checking in on the plan from last time.'], 'seasonal-allergies': ['Sneezing and itchy eyes every spring.'],
  'eye-exam': ['Routine eye exam.', 'Vision check, squinting at the board.'], 'lab-results': ['Go over blood test results.'], 'school-sports-physical': ['School physical form.', 'Physical for school and soccer.'],
  'skin-check': ['Full skin check, one mole to look at.'], 'flu-shot': ['Flu shot.'], 'ear-infection': ['Ear pain since last night.', 'Pulling at his ear, fussy.'],
  'knee-pain': ['Knee pain after running.'], 'acid-reflux': ['Heartburn most nights.'], 'cavity-filling': ['Filling for the cavity found at the last cleaning.']};
function intakeAnswers(questions, reasonId, rng) {
  const out = {};
  for (const q of questions) {
    if (!q.required && !rng.chance(0.5)) continue;
    if (q.kind === 'yes_no') out[q.id] = q.id === 'q-allergies' ? false : rng.chance(0.3);
    else if (q.kind === 'choice') out[q.id] = q.options.includes('No') && rng.chance(0.8) ? 'No' : q.options[0];
    else if (q.id === 'q-reason-detail') out[q.id] = rng.pick(REASON_TEXT[reasonId] || ['Routine visit.']);
    else if (q.id === 'q-medications') out[q.id] = rng.pick(['None.', 'None at the moment.', 'A daily multivitamin.']);
    else if (q.id === 'q-pharmacy') out[q.id] = rng.pick(['The pharmacy near Overland and Palms.', 'Mail order through the plan.']);
    else out[q.id] = q.required ? rng.pick(['Nothing else to add.', 'See the notes from last visit.']) : '';
  }
  return out;
}

const isHoliday = date => HOLIDAYS[date] === 1;
const partOk = (part, startMin, date) => part === 'am' ? startMin < 12 * 60 : part === 'pm' ? startMin >= 12 * 60 :
  part === 'sat' ? isoWeekday(date) === 6 : startMin === minutesOf(part);
const hoursBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 3600000;
const isoAt = ms => localIso(ms);

function buildAppointments(ctx, data, roles) {
  const ix = catalog.build(data), patients = new Map(data.household.patients.map(p => [p.id, p]));
  const appts = [], fees = [], busy = new Map(), takenSlots = new Set(), closures = [];
  const providerOf = role => ix.providers.get(roles[role].id);
  let n = 0;
  const newId = () => 'appt-' + pad(++n, 4);
  // Find a slot for an intent: same part of day, on the target date or the nearest working day within 6 days.
  function findSlot(intent, rng, after) {
    const [pid, role, date, part, , status, o = {}] = intent;
    const p = providerOf(role), visitType = o.video ? 'video' : 'in_person';
    const offsets = o.exact ? [0] : after ? [0] : part === 'sat' ? [0, 7, -7, 14] : [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6];
    for (const off of offsets) {
      const d = addDays(date, off);
      if (isHoliday(d) || d < addDays(p.listed_since, 7)) continue;
      const future = status === 'booked';
      if (future !== (d > TODAY || (d === TODAY && part !== 'am'))) continue;
      const slots = [...availability.daySlots(ix, p, d, {visitType}).values()].filter(s => partOk(part, s.startMin, d))
        .filter(s => !takenSlots.has(s.slot_id)).sort((a, b) => a.startMin - b.startMin);
      let pickList = slots;
      // A sibling's visit goes right after (or right before) the first child's, at the same location.
      if (after) {
        const here = slots.filter(s => s.location_id === after.location_id);
        pickList = [...here.filter(s => s.startMin === after.endMin), ...here.filter(s => s.startMin + s.length === after.startMin),
          ...here.filter(s => Math.abs(s.startMin - after.endMin) <= 60)];
      }
      for (const s of after ? pickList : rng.shuffle(pickList)) {
        const startMs = msOf(d, s.startMin), endMs = startMs + s.length * 60000;
        const mine = busy.get(pid) || [];
        if (mine.some(x => x[0] < endMs && startMs < x[1])) continue;
        return {provider: p, slot: s, date: d, startMs, endMs, visitType};
      }
    }
    throw new Error('No slot for ' + JSON.stringify(intent.slice(0, 6)));
  }
  function coverageFor(patient, provider, date, o) {
    if (o.video && o.selfPay) return {self_pay: true};
    const c = network.coverageOn(patient, date);
    if (!c || !network.inNetwork(provider, c.plan_id, date)) throw new Error('Out of network: ' + patient.id + ' ' + provider.id + ' ' + date);
    return {coverage_id: c.id};
  }
  function make(intent, found, bookedMs, rng) {
    const [pid, , , , reasonId, status, o = {}] = intent;
    const patient = patients.get(pid), p = found.provider, practice = ix.practices.get(p.practice_id);
    const reason = ctx.pkg.reason.get(reasonId);
    const completedBefore = appts.some(a => a.patient_id === pid && a.status === 'completed' && Date.parse(a.start) < found.startMs &&
      ix.providers.get(a.provider_id).practice_id === p.practice_id);
    const statusNew = completedBefore ? 'returning' : 'new';
    if (statusNew === 'new' && !reason.new_patient_ok) throw new Error('Visit reason ' + reasonId + ' needs a returning patient: ' + JSON.stringify(intent.slice(0, 3)));
    if (!p.visit_reason_ids.includes(reasonId)) p.visit_reason_ids.push(reasonId);
    const policy = catalog.policyAt(practice, bookedMs);
    const a = {
      id: newId(), patient_id: pid, provider_id: p.id, location_id: found.slot.location_id, slot_id: found.slot.slot_id,
      start: isoAt(found.startMs), end: isoAt(found.endMs), visit_type: found.visitType, visit_reason_id: reasonId,
      coverage: coverageFor(patient, p, found.date, o), patient_status: statusNew, status: 'booked', policy_version: policy.version,
      intake_answers: intakeAnswers(catalog.questionsFor(practice, p), reasonId, rng), booked_at: isoAt(bookedMs),
      history: [{at: isoAt(bookedMs), action: 'booked', by: HOLDER}]
    };
    const updated = bookedMs + rng.int(2, 30) * 3600000;
    if (rng.chance(0.2) && updated < found.startMs - 3600000 && updated < CLOCK_MS) a.history.push({at: isoAt(updated), action: 'intake_updated', by: HOLDER});
    takenSlots.add(a.slot_id);
    if (!busy.has(pid)) busy.set(pid, []);
    busy.get(pid).push([found.startMs, found.endMs]);
    a._policy = policy; a._endMin = found.slot.startMin + found.slot.length;
    return a;
  }
  const bookedMsFor = (startMs, o, rng) => {
    if (o.booked) return msOf(o.booked[0], o.booked[1]);
    const d = wallClock(startMs).date;
    const lead = o.lead ? rng.int(o.lead[0], o.lead[1]) : rng.int(4, 24);
    const day = addDays(d, -lead);
    const minute = lead === 0 ? rng.int(6 * 60 + 30, 8 * 60) : rng.int(7 * 60, 22 * 60);
    return Math.min(msOf(day, minute), startMs - 90 * 60000);
  };
  const remind = (a, at) => { if (at > Date.parse(a.booked_at) && at < CLOCK_MS) a.history.push({at: isoAt(at), action: 'reminder_sent', by: 'visitwise'}); };
  let prev = null;
  INTENTS.forEach((intent, i) => {
    const rng = ctx.R('appointment', i), o = intent[6] || {}, status = intent[5];
    const found = findSlot(o.after ? [intent[0], intent[1], common.localDateOf(prev.start), ...intent.slice(3)] : intent, rng,
      o.after ? {endMin: prev._endMin, startMin: prev._endMin - (Date.parse(prev.end) - Date.parse(prev.start)) / 60000, location_id: prev.location_id} : null);
    const bookedMs = o.after ? Date.parse(prev.booked_at) + rng.int(1, 4) * 60000 : bookedMsFor(found.startMs, o, rng);
    const a = make(intent, found, bookedMs, rng);
    const startMs = found.startMs, endMs = found.endMs, win = a._policy.cancel_window_hours;
    if (status === 'completed' || status === 'booked' || status === 'no_show') remind(a, startMs - 48 * 3600000);
    if (status === 'completed') { a.status = 'completed'; a.history.push({at: isoAt(endMs + rng.int(5, 40) * 60000), action: 'completed', by: 'practice'}); }
    if (status === 'no_show') {
      a.status = 'no_show'; a.history.push({at: isoAt(startMs + 20 * 60000), action: 'no_show', by: 'practice'});
      fees.push({appointment: a, kind: 'no_show', amount_cents: a._policy.no_show_fee_cents, status: 'recorded', created_at: isoAt(startMs + 2 * 3600000)});
    }
    if (status === 'cancelled_by_patient') {
      const before = o.cancel === 'inside' ? win * (0.25 + rng.float() * 0.5) : win + rng.int(30, 110);
      const cancelMs = Math.round((startMs - before * 3600000) / 60000) * 60000;
      if (cancelMs <= Date.parse(a.booked_at)) throw new Error('Cancel before booking for ' + a.id);
      a.status = 'cancelled_by_patient'; a.cancelled_at = isoAt(cancelMs);
      a.history.push({at: a.cancelled_at, action: 'cancelled_by_patient', by: HOLDER});
      if (o.cancel === 'inside') fees.push({appointment: a, kind: 'late_cancel', amount_cents: a._policy.late_cancel_fee_cents, status: o.fee || 'recorded', created_at: a.cancelled_at});
    }
    if (status === 'cancelled_by_practice') {
      const cancelMs = Math.round((startMs - rng.int(13, 20) * 3600000) / 60000) * 60000;
      a.status = 'cancelled_by_practice'; a.cancelled_at = isoAt(cancelMs);
      a.history.push({at: a.cancelled_at, action: 'cancelled_by_practice', by: 'practice'});
      closures.push({provider_id: a.provider_id, date: found.date, reason: 'provider_illness'});
    }
    appts.push(a);
    if (status === 'rescheduled') {
      // The patient moves the visit outside the window to the new date; the old slot is released.
      const moved = findSlot([intent[0], intent[1], o.to, intent[3], intent[4], 'completed', {}], rng, null);
      const moveMs = Math.round((startMs - (win + rng.int(20, 70)) * 3600000) / 60000) * 60000;
      const b = make([intent[0], intent[1], o.to, intent[3], intent[4] === 'skin-check' ? 'skin-check' : 'follow-up-visit', 'completed', {}], moved, moveMs, rng);
      b.history = [{at: isoAt(moveMs), action: 'rescheduled', by: HOLDER}];
      remind(b, moved.startMs - 48 * 3600000);
      b.status = 'completed'; b.history.push({at: isoAt(moved.endMs + rng.int(5, 40) * 60000), action: 'completed', by: 'practice'});
      b.replaces = a.id; a.replaced_by = b.id; a.status = 'rescheduled';
      a.history.push({at: isoAt(moveMs), action: 'rescheduled', by: HOLDER});
      takenSlots.delete(a.slot_id);
      busy.set(a.patient_id, busy.get(a.patient_id).filter(x => x[0] !== startMs));
      appts.push(b);
    }
    // Statuses other than booked/completed/no_show free the patient's time.
    if (['cancelled_by_patient', 'cancelled_by_practice'].includes(a.status)) busy.set(a.patient_id, busy.get(a.patient_id).filter(x => x[0] !== startMs));
    prev = a;
  });
  for (const a of appts) a.history.sort((x, y) => Date.parse(x.at) - Date.parse(y.at));
  appts.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || (a.id < b.id ? -1 : 1));
  // Ids follow the start time.
  const rename = new Map(appts.map((a, i) => [a.id, 'appt-' + pad(i + 1, 4)]));
  for (const a of appts) { a.id = rename.get(a.id); if (a.replaces) a.replaces = rename.get(a.replaces); if (a.replaced_by) a.replaced_by = rename.get(a.replaced_by); }
  fees.sort((x, y) => Date.parse(x.created_at) - Date.parse(y.created_at));
  const feeRecords = fees.map((f, i) => ({id: 'fee-' + pad(i + 1, 4), appointment_id: f.appointment.id, kind: f.kind, amount_cents: f.amount_cents,
    status: f.status, policy_version: f.appointment.policy_version, created_at: f.created_at}));
  return {appointments: appts, fees: feeRecords, closures};
}

// ---------------------------------------------------------------------------------------------------------------
// Notices: booking confirmations (the wording of src/notices.cjs bookingNotice), reminders 48 h ahead,
// cancellations, practice cancellations, reschedules, fees and review requests. No visit reason, no intake answer.
const noticesMod = require('../src/notices.cjs');
const money = cents => '$' + (cents / 100).toFixed(2);
function buildNotices(ctx, data) {
  const ix = catalog.build(data), out = [];
  for (const a of data.appointments) {
    const patient = ix.patients.get(a.patient_id), p = ix.providers.get(a.provider_id), pr = ix.practices.get(p.practice_id), loc = ix.locations.get(a.location_id);
    const self = patient.person_id === data.household.account_holder_person_id;
    const vars = {display: p.display_name, practice: pr.name, who: self ? 'Your' : patient.first_name + '\'s', whol: self ? 'your' : patient.first_name + '\'s',
      when: spokenTime(a.start), day: spokenTime(a.start).split(' at ')[0], where: a.visit_type === 'video' ? 'as a video visit' : 'at ' + catalog.addressLine(loc),
      window: String(pr.policy_versions.find(v => v.version === a.policy_version).cancel_window_hours), fee: ''};
    const push = (kind, created, extra = {}) => {
      if (Date.parse(created) > CLOCK_MS) return;
      const t = T.NOTICE[kind], v = {...vars, ...extra};
      out.push({kind, recipient_person_id: noticesMod.recipientFor(data, patient), appointment_id: a.id, title: fill(t.title, v), body: fill(t.body, v), created_at: created});
    };
    const rng = ctx.R('notices', a.id);
    push(a.replaces ? 'rescheduled' : 'booking_confirmed', a.booked_at);
    for (const h of a.history) {
      if (h.action === 'reminder_sent') push('reminder', h.at);
      if (h.action === 'cancelled_by_patient') {
        const fee = data.fees.find(f => f.appointment_id === a.id && f.kind === 'late_cancel');
        push('cancelled', h.at, {fee: fee ? ' It was cancelled inside the practice\'s ' + vars.window + '-hour window, so a late-cancellation fee of ' + money(fee.amount_cents) +
          (fee.status === 'waived' ? ' was recorded and then waived by the practice.' : ' was recorded.') : ''});
      }
      if (h.action === 'cancelled_by_practice') push('practice_cancelled', h.at);
      if (h.action === 'completed' && rng.chance(0.45)) push('review_request', isoAt(Date.parse(h.at) + rng.int(18, 30) * 3600000));
    }
    for (const f of data.fees.filter(x => x.appointment_id === a.id && x.status === 'recorded')) {
      push('fee_recorded', isoAt(Date.parse(f.created_at) + 5 * 60000), {feekind: f.kind === 'no_show' ? 'missed-visit' : 'late-cancellation', amount: money(f.amount_cents)});
    }
  }
  out.sort((x, y) => Date.parse(x.created_at) - Date.parse(y.created_at) || (x.appointment_id < y.appointment_id ? -1 : 1) || (x.kind < y.kind ? -1 : 1));
  return out.map((n, i) => {
    const r = {id: 'ntc-' + pad(i + 1, 4), ...n, mail_event_id: null};
    r.mail_event_id = noticesMod.mailEventId(r);
    return r;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Exceptions. Future holidays for everyone (they shape the availability a task sees); past holidays only for the
// household's providers (slots before the clock never show, and storing ~2,700 past holiday rows would double the
// exceptions); vacations, conferences, sick days, training half-days and office closures across both years; extra
// hours: flu clinics (Sep-Nov), back-to-school mornings for pediatricians (Jul-Aug) and occasional evening sessions.
const MONTH_VACATION = [0, 0.7, 0.6, 1.1, 1.0, 0.8, 1.6, 1.8, 1.5, 0.8, 0.7, 1.0, 1.7];
function exceptionsFor(ctx, p, templates, keepOpen, closures) {
  const rng = ctx.R('exceptions', p.id), out = [], days = new Set();
  const works = d => templates.some(t => t.weekdays.includes(isoWeekday(d)) && t.from <= d && (t.to === null || d < t.to));
  const blocksOn = d => templates.filter(t => t.weekdays.includes(isoWeekday(d)) && t.from <= d && (t.to === null || d < t.to) && t.visit_type === 'in_person');
  // Past availability is never shown, so a closure before the clock is stored only for the household's providers,
  // whose visit history must route around it. Other providers keep their closures from the clock on.
  const stored = d => d >= TODAY || Boolean(p.role);
  const closed = (d, reason, blocks, location = null) => {
    if (days.has(d) || keepOpen.has(d) || d < p.listed_since || !works(d) || !stored(d)) return false;
    days.add(d);
    out.push({provider_id: p.id, location_id: location, date: d, kind: 'closed', ...(blocks ? {blocks} : {}), reason});
    return true;
  };
  for (const c of closures) { days.delete(c.date); out.push({provider_id: p.id, location_id: null, date: c.date, kind: 'closed', reason: c.reason}); days.add(c.date); }
  for (const [d, prob] of Object.entries(HOLIDAYS)) {
    if (d < TODAY && !p.role) continue;
    if (prob === 1 || ctx.R('holiday', p.practice.id, d).chance(prob)) closed(d, 'holiday');
  }
  for (const year of [2025, 2026]) {
    // The household's providers carry a full year of time off (their history is visible); for the others only the
    // weeks from the clock on are stored, at the same yearly rate.
    const trips = p.role ? rng.weighted([[1, 25], [2, 50], [3, 25]]) : rng.weighted([[0, 58], [1, 39], [2, 3]]);
    for (let t = 0; t < trips; t++) {
      const month = rng.weighted(MONTH_VACATION.map((w, i) => [i, w]).slice(1));
      let d = year + '-' + pad(month, 2) + '-' + pad(rng.int(1, 26), 2), left = p.role ? rng.int(3, 5) : rng.int(2, 4);
      for (let guard = 0; left > 0 && guard < 12 && d <= '2026-12-31'; guard++, d = addDays(d, 1)) if (closed(d, 'vacation')) left--;
    }
    if (rng.chance(p.role ? 0.6 : 0.28)) { const d = year + '-' + pad(rng.int(1, 11), 2) + '-' + pad(rng.int(1, 27), 2); closed(d, 'conference'); if (rng.chance(0.5)) closed(addDays(d, 1), 'conference'); }
    for (let i = 0, n = p.role ? rng.int(1, 2) : rng.chance(0.4) ? 1 : 0; i < n; i++) { const d = year + '-' + pad(rng.int(1, 12), 2) + '-' + pad(rng.int(1, 27), 2); if (d < TODAY) closed(d, 'provider_illness'); }
    for (let i = 0, n = p.role ? rng.int(1, 3) : rng.chance(0.14) ? 1 : 0; i < n; i++) {
      const d = year + '-' + pad(rng.int(1, 12), 2) + '-' + pad(rng.int(1, 27), 2), tpl = blocksOn(d)[0];
      if (tpl) closed(d, rng.pick(['training', 'staff_meeting']), [tpl.blocks[tpl.blocks.length - 1]]);
    }
  }
  // Office closures are a practice's decision: every provider of the practice closes the same days.
  const prRng = ctx.R('office-closure', p.practice.id);
  if (prRng.chance(0.07)) { const d = prRng.pick(['2025', '2026']) + '-' + pad(prRng.int(1, 11), 2) + '-' + pad(prRng.int(1, 27), 2); closed(d, prRng.pick(['office_move', 'renovation', 'power_outage'])); }
  // Extra hours.
  const loc = p.locs[0].id, primaryCare = ['family-medicine', 'internal-medicine', 'nurse-practitioner', 'pediatrics'].includes(p.primary);
  const extra = (d, reason, blocks, slot) => {
    if (d < p.listed_since || keepOpen.has('extra:' + d) || !stored(d)) return;
    out.push({provider_id: p.id, location_id: loc, date: d, kind: 'extra', visit_type: 'in_person', slot_minutes: slot, blocks, reason});
  };
  const saturdays = (from, to) => { const list = []; for (let d = from; d <= to; d = addDays(d, 1)) if (isoWeekday(d) === 6) list.push(d); return list; };
  if (primaryCare && p.mandarin !== 'M6' && rng.chance(0.3)) {
    for (const y of ['2025', '2026']) for (const d of rng.sample(saturdays(y + '-09-20', y + '-11-14'), rng.int(2, 3)).sort()) if (!days.has(d)) extra(d, 'flu_clinic', [{start: '09:00', end: '12:00'}], 15);
  }
  if (p.primary === 'pediatrics' && p.mandarin !== 'M6' && rng.chance(0.45)) {
    for (const y of ['2025', '2026']) for (const d of rng.sample(saturdays(y + '-07-19', y + '-08-23'), 2).sort()) if (!days.has(d)) extra(d, 'back_to_school', [{start: '08:00', end: '12:00'}], 20);
  }
  if (rng.chance(0.12)) {
    for (let i = 0, n = rng.int(1, 3); i < n; i++) {
      const d = rng.pick(['2025', '2026']) + '-' + pad(rng.int(1, 12), 2) + '-' + pad(rng.int(1, 27), 2);
      const tpl = blocksOn(d)[0];
      if (tpl && !days.has(d) && minutesOf(tpl.blocks[tpl.blocks.length - 1].end) <= 17 * 60) extra(d, 'extra_hours', [{start: '17:30', end: '19:30'}], tpl.slot_minutes);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Other patients' reviews: a summary per provider (all-time count and averages) plus a few detailed ones from the
// window. Months follow the visit season (January resolutions, back to school, flu season; quieter in summer and
// December). A review is never before its visit month, before the provider's listing, or after the clock.
const MONTH_REVIEWS = [0, 1.3, 1.0, 1.05, 1.0, 0.95, 0.8, 0.85, 1.25, 1.2, 1.25, 1.1, 0.7];
const INITIALS = 'AAABBBCCCDDDEEFFGGHHIJJJJKKKLLLMMMMNNOPPRRRSSSSTTTVWYZ';
function reviewsFor(ctx, p, count) {
  const rng = ctx.R('reviews', p.id), out = [];
  const mean = p.quality;
  const months = [];
  for (let d = '2025-01-01'; d <= TODAY; d = addDays(d, 32).slice(0, 7) + '-01') if (monthOf(d) >= monthOf(p.listed_since)) months.push(monthOf(d));
  if (!months.length) return out;
  for (let i = 0; i < count; i++) {
    const month = rng.weighted(months.map(m => [m, MONTH_REVIEWS[Number(m.slice(5))] * (m >= '2026-01' ? 1.15 : 1)]));
    const first = month + '-01' < p.listed_since ? p.listed_since : month + '-01';
    const lastDay = month === monthOf(TODAY) ? TODAY : addDays(addDays(month + '-01', 32).slice(0, 7) + '-01', -1);
    const visit = addDays(first, rng.int(0, Math.max(0, daysBetween(first, lastDay))));
    let sub = addDays(visit, rng.weighted([[0, 25], [1, 30], [2, 15], [rng.int(3, 9), 20], [rng.int(10, 25), 10]]));
    let subMs = msOf(sub, rng.int(7 * 60, 23 * 60 - 1));
    if (subMs >= CLOCK_MS) subMs = CLOCK_MS - rng.int(30, 600) * 60000;
    if (wallClock(subMs).date < visit) continue;
    const overall = clamp(Math.round(mean + rng.normal() * 0.75 + (rng.chance(0.06) ? -2 : 0)), 1, 5);
    const bedside = clamp(Math.round(overall + rng.normal() * 0.5 + 0.1), 1, 5);
    const wait = clamp(Math.round(overall - 0.4 + rng.normal() * 0.8), 1, 5);
    const text = reviewText(ctx, p, overall, wait, rng);
    if (text === null) continue;
    const initial = rng.pick(INITIALS.split('')) + (rng.chance(0.4) ? '. ' + rng.pick(INITIALS.split('')) : '');
    out.push({provider_id: p.id, author_label: 'Verified visit · ' + initial + '.', visit_month: monthOf(visit), submitted_at: isoAt(subMs),
      ratings: {overall, bedside, wait}, text, ...(p.visit_types.includes('video') && rng.chance(0.18) ? {visit_type: 'video'} : {})});
  }
  return out;
}
const NOT_A_DOCTOR = {'therapy-counseling': 'therapist', 'physical-therapy': 'therapist'};
// Stock text stays rare: one finished sentence appears at most SENTENCE_CAP times across the seed's reviews (and,
// separately, its bios), and a review states each theme of T.REVIEW_THEMES once at most.
const SENTENCE_CAP = 5;
const sentencesOf = text => String(text).replace(/\bDr\. /g, 'Dr\u00a7 ').split(/(?<=[.!?])\s+/).map(x => x.replace(/Dr\u00a7/g, 'Dr.').trim()).filter(Boolean);
const themesOf = sentence => T.REVIEW_THEMES.filter(([, re]) => re.test(sentence)).map(([k]) => k);
const underCap = (counts, text) => sentencesOf(text).every(x => (counts.get(x) || 0) < SENTENCE_CAP);
const countSentences = (counts, text) => sentencesOf(text).forEach(x => counts.set(x, (counts.get(x) || 0) + 1));
function reviewText(ctx, p, overall, wait, rng) {
  const vars = {doc: docName(p)}, counts = ctx.used.sentences;
  // A patient of a therapist or nurse practitioner does not call them a doctor.
  const render = t => { const x = fill(expand(t, rng), vars, p.gender); return vars.doc.startsWith('Dr. ') ? x : x.replace(/\bdoctor\b/g, NOT_A_DOCTOR[p.primary] || 'provider'); };
  for (let tries = 0; tries < 40; tries++) {
    let text = null;
    if (rng.chance(0.06)) text = '';
    else if (rng.chance(0.14)) { const t = render(rng.pick(T.SHORT_REVIEWS[overall])); if (underCap(counts, t)) text = t; }
    if (text === null) {
      const parts = [], themes = new Set();
      // One sentence from a pool: a few draws for one under the cap, on a new theme; none (null) if they all fail.
      const add = pool => {
        for (let k = 0; k < 14; k++) {
          const x = render(rng.pick(pool));
          if (!x) return true;                     // an empty alternative: nothing to say here
          const th = themesOf(x);
          if (parts.includes(x) || th.some(t => themes.has(t)) || !underCap(counts, x)) continue;
          parts.push(x); th.forEach(t => themes.add(t));
          return true;
        }
        return false;
      };
      add(T.REVIEW_OPEN[overall]);
      // Talk therapy and physical therapy have no tests, results or X-rays to explain.
      const talk = p.primary === 'therapy-counseling' || p.primary === 'physical-therapy';
      const fit = b => !talk || !/test|results|X-ray/i.test(b);
      const good = T.REVIEW_BODY.good.filter(fit), mixed = T.REVIEW_BODY.mixed.filter(fit), bad = T.REVIEW_BODY.bad.filter(fit);
      // A three-star review always names something that went less well; one or two stars, something that went wrong.
      let body;
      if (overall >= 4) { body = add(good); if (rng.chance(0.3)) add(good); }
      else if (overall === 3) { body = add(mixed); if (rng.chance(0.6)) add(good); }
      else { body = add(bad); if (rng.chance(0.4)) add(mixed); }
      if (!body) continue;
      if (overall >= 4 && wait <= 2) add(mixed.slice(0, 2));
      const spec = T.REVIEW_SPECIALTY[p.primary];
      if (spec && overall >= 3 && rng.chance(0.55)) add(spec);
      add(T.REVIEW_CLOSE[overall]);
      text = parts.join(' ');
    }
    if (text.length > 40 && ctx.used.reviews.has(text)) continue;
    if (text && ctx.scan(text).length) { ctx.stats.review_redraws++; continue; }
    ctx.used.reviews.add(text);
    countSentences(counts, text);
    return text;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Assembly
function generate(pkg, raw, scanners) {
  const ctx = {pkg, raw, R: (...name) => new Rng(...name), scan: scanners.scan, isCmsStreet: scanners.isCmsStreet,
    used: {names: new Set(), surnames: new Map(), practices: new Set(), streets: new Set(), phones: new Set(), bios: new Set(), reviews: new Set(),
      sentences: new Map(), bioSentences: new Map()},
    stats: {name_redraws: 0, practice_redraws: 0, street_redraws: 0, bio_redraws: 0, review_redraws: 0}};
  ctx.cityOf = cityOfRows(raw.rows);
  ctx.maps = buildKIndex(raw.rows, ctx.cityOf);
  ctx.gidx = buildGroupIndex(raw.rows, ctx.cityOf);
  const {carriers, plans, breadth} = carriersAndPlans();
  ctx.plans = plans; ctx.breadth = breadth;
  const cat = buildCatalogue(ctx);
  const {providers} = cat;
  // Credentials, listing dates and visit types first (roles and the task-1 set depend on them).
  for (const p of providers) {
    p.credential = displayCredential(p, ctx.R('credential', p.id));
    p.listed_since = listedSince(p, ctx.R('listed', p.id));
    p.visit_types = p.telehealth ? ['in_person', 'video'] : ['in_person'];
  }
  const mandarin = chooseMandarin(ctx, cat);
  const roles = chooseRoles(ctx, cat, mandarin);
  // The provider-page pediatrician: two locations, listed before 2025 (at least 20 detailed reviews follow).
  ctx.showcase = providers.filter(p => p.primary === 'pediatrics' && p.locs.length > 1 && !p.mandarin && !p.role && p.listedBasis !== 'cms-release')[0] || mandarin[0];
  applyPins(ctx, providers, mandarin, roles, ctx.showcase);
  for (const p of providers) {
    const name = drawName(ctx, p, p.mandarin ? 'chinese' : null);
    Object.assign(p, {origin: name.origin, first_name: name.first, last_name: name.last, display_name: name.display});
  }
  // Languages: Mandarin only for the task-1 pediatricians among everyone who lists pediatrics.
  for (const p of providers) {
    let langs = languagesFor(p, ctx.R('languages', p.id));
    if (p.specialty_ids.includes('pediatrics')) langs = langs.filter(l => l !== 'Mandarin');
    if (p.mandarin) langs = ['English', 'Mandarin', ...(p.mandarin === 'M2' ? ['Cantonese'] : [])];
    p.languages = langs;
  }
  // A language name that the leak check reads as a rare real surname cannot appear in the seed.
  ctx.stats.languages_blocked = [...new Set(providers.flatMap(p => p.languages))].filter(l => ctx.scan(l).length).sort();
  for (const p of providers) p.languages = p.languages.filter(l => !ctx.stats.languages_blocked.includes(l));
  // A language with fewer than 3 speakers in the seed would make a thin filter; drop it.
  const langCount = new Map();
  for (const p of providers) for (const l of p.languages) langCount.set(l, (langCount.get(l) || 0) + 1);
  ctx.stats.languages_dropped = [...langCount].filter(([, n]) => n < 3).map(([l]) => l).sort();
  for (const p of providers) p.languages = p.languages.filter(l => (langCount.get(l) || 0) >= 3);
  // Practices and locations.
  const practices = cat.practices, locations = cat.locations;
  for (const pr of practices) {
    pr.providers = providers.filter(p => p.practice === pr);
    pr.locations = locations.filter(l => l.practice === pr);
  }
  for (const pr of practices) {
    const rng = ctx.R('practice', pr.id);
    pr.name = practiceName(ctx, pr);
    pr.mark = markFor(pr.name, rng);
    pr.phone = null;
    pr.policy_versions = policyVersions(pr, rng);
    pr.intake_questions = intakeQuestions(pr, rng);
    pr.planSet = practicePlanSet(ctx, pr);
  }
  for (const l of locations) {
    const s = streetFor(ctx, l);
    l.street = s.street; l.suite = s.suite;
    l.phone = phoneFor(ctx, l.zip, ctx.R('phone', l.id));
    if (!l.practice.phone) l.practice.phone = l.phone;
  }
  // Provider fields that are pure invention.
  for (const p of providers) {
    const rng = ctx.R('provider', p.id);
    p.accepted_plans = acceptedPlans(ctx, p);
    p.accepting_new = acceptingNew(p, rng);
    p.fill_rate = round(clamp(SPECIALTY_FILL[p.primary] + rng.normal() * 0.12, 0.2, 0.9), 2);
    p.visit_reason_ids = visitReasons(ctx, p);
    p.quality = clamp(4.55 + rng.normal() * 0.28, 3.4, 4.95);
  }
  // Task-1 plan design and the household's networks (see chooseMandarin and INTENTS).
  const early = '2023-01-01';
  for (const p of mandarin) {
    setPlan(p, HOUSE_PLAN, early, null);
    if (['M1', 'M2', 'M5', 'M6'].includes(p.mandarin)) setPlan(p, PARTNER_PLAN, early, null); else setPlan(p, PARTNER_PLAN, null);
    if (p.mandarin === 'M5') setPlan(p, HOUSE_PLAN, early, '2026-10-15');
    p.fill_rate = Math.min(p.fill_rate, 0.55);
  }
  const patients = householdPatients(pkg);
  const needs = new Map();
  for (const [pid, role, date] of INTENTS) {
    if (role === 'therapistHui') continue;
    const pat = patients.find(x => x.id === pid);
    for (const c of pat.coverages) if (c.from <= addDays(date, 6) && (c.to === null || c.to > addDays(date, -6))) {
      if (!needs.has(role)) needs.set(role, new Set());
      needs.get(role).add(c.plan_id);
    }
  }
  for (const [role, planIds] of needs) for (const id of planIds) setPlan(roles[role], id, early, null);
  setPlan(roles.dermHui, HOUSE_PLAN, early, '2026-12-15');     // "acceptance of the household plan ends next month"
  setPlan(roles.therapistHui, HOUSE_PLAN, null);                // Hui pays her therapist herself
  const order = planOrder(ctx);
  for (const p of providers) p.accepted_plans.sort((a, b) => order.get(a.plan_id) - order.get(b.plan_id) || (a.from < b.from ? -1 : 1));
  // Hours.
  ctx.forcedHours = new Map();
  for (const [role, h] of Object.entries(FORCED_HOURS)) ctx.forcedHours.set(roles[role].id, h);
  for (const p of mandarin) {
    const h = ctx.forcedHours.get(p.id) || {};
    // Saturday mornings, starting half an hour apart in the search example's order (M2, M4, M3, M1).
    const satStart = {M2: '09:00', M4: '09:30', M3: '10:00', M1: '10:30'}[p.mandarin] || '09:00';
    ctx.forcedHours.set(p.id, {...h, saturday: p.mandarin !== 'M6', ...(p.mandarin === 'M6' ? {saturday: false} : {satBlocks: [[satStart, '12:30']]})});
  }
  let templates = [];
  for (const p of providers) templates.push(...templatesFor(ctx, p));
  templates = templates.map((t, i) => ({id: 'tpl-' + pad(i + 1, 4), ...t}));
  // Seed records (without exceptions, reviews and run state yet).
  const metro = {id: pkg.slice.id, name: pkg.slice.name, time_zone: pkg.slice.time_zone, center: pkg.slice.center, home_zip: pkg.slice.home_zip,
    zips: pkg.slice.zips.map(z => { const r = pkg.zcta.get(z); return {zip: z, city: r.city || 'Los Angeles', neighborhood: r.neighborhood || T.NEIGHBORHOODS[z] || null, lat: r.lat, lng: r.lng}; })};
  const hasSizeBand = Boolean(pkg.schema.properties.practices.items.properties.size_band);
  const practiceRecords = practices.map(pr => ({id: pr.id, name: pr.name, mark: pr.mark, location_ids: pr.locations.map(l => l.id), phone: pr.phone,
    policy_versions: pr.policy_versions, intake_questions: pr.intake_questions, ...(hasSizeBand ? {size_band: pr.size} : {}),
    // A composite practice is an invented grouping (its only CMS-derived fact is the size band its providers' groups share).
    provenance: pr.synthetic || pr.composite ? {label: 'synthetic', source_id: GEN_SOURCE} : {label: 'mixed', source_id: CMS_SOURCE}}));
  const locationRecords = locations.map(l => ({id: l.id, practice_id: l.practice.id, street: l.street, ...(l.suite ? {suite: l.suite} : {}), city: l.city, state: 'CA',
    zip: l.zip, lat: l.lat, lng: l.lng, phone: l.phone,
    provenance: l.synthetic ? {label: 'synthetic', source_id: GEN_SOURCE} : {label: 'mixed', source_id: CMS_SOURCE}}));
  const providerRecord = p => ({id: p.id, first_name: p.first_name, last_name: p.last_name, display_name: p.display_name, credential: p.credential,
    gender: p.gender, specialty_ids: p.specialty_ids, primary_specialty_id: p.primary, grad_year_band: p.band, telehealth: p.telehealth,
    visit_types: p.visit_types, languages: p.languages, bio: p.bio || '', practice_id: p.practice.id, location_ids: p.location_ids,
    visit_reason_ids: p.visit_reason_ids, accepting_new: p.accepting_new, accepted_plans: p.accepted_plans, fill_rate: p.fill_rate,
    listed_since: p.listed_since, review_summary: p.review_summary || {count: 0, overall: null, bedside: null, wait: null},
    provenance: p.synthetic ? {label: 'synthetic', source_id: GEN_SOURCE} : {label: 'mixed', source_id: CMS_SOURCE}});
  const data = {schema: 'visitwise.seed.v1', seed_id: 'seed-1', account_id: ACCOUNT_ID, virtual_now: CLOCK, metro, carriers, plans,
    practices: practiceRecords, locations: locationRecords, providers: providers.map(providerRecord), templates, exceptions: [], reviews: [],
    household: {account_holder_person_id: HOLDER, patients, saved_provider_ids: []}, appointments: [], fees: [], notices: [], holds: [], slot_overrides: []};
  // Household visits (also adds any visit reason a household provider needs).
  const booked = buildAppointments(ctx, data, roles);
  for (const p of providers) data.providers.find(r => r.id === p.id).visit_reason_ids = p.visit_reason_ids;
  // Exceptions, keeping every household visit's day open (except the practice-cancelled ones, closed for illness).
  const keep = new Map();
  for (const a of booked.appointments) {
    if (!keep.has(a.provider_id)) keep.set(a.provider_id, new Set());
    if (a.status !== 'cancelled_by_practice') keep.get(a.provider_id).add(common.localDateOf(a.start));
  }
  for (const p of mandarin) if (p.mandarin !== 'M6') { if (!keep.has(p.id)) keep.set(p.id, new Set()); keep.get(p.id).add(EXAMPLE_SATURDAY); }
  let exceptions = [];
  for (const p of providers) {
    exceptions.push(...exceptionsFor(ctx, p, templates.filter(t => t.provider_id === p.id), keep.get(p.id) || new Set(), booked.closures.filter(c => c.provider_id === p.id)));
  }
  exceptions.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.provider_id < b.provider_id ? -1 : a.provider_id > b.provider_id ? 1 : 0));
  data.exceptions = exceptions.map((e, i) => ({id: 'exc-' + pad(i + 1, 5), ...e}));
  tuneExampleOrder(ctx, {...data, appointments: booked.appointments}, mandarin);
  // Reviews: detailed counts, with one pediatrician (two locations) carrying at least 20 for the provider page pair.
  const rRng = ctx.R('review-counts');
  const showcase = ctx.showcase;
  let reviews = [];
  for (const p of providers) {
    const recent = daysBetween(p.listed_since, TODAY);
    let n = showcase === p ? 24 : recent < 120 ? rRng.int(0, 1) : rRng.weighted([[0, 5], [1, 9], [2, 13], [3, 15], [4, 15], [5, 13], [6, 10], [rRng.int(7, 9), 13], [rRng.int(10, 13), 7]]);
    if (p.role || p.mandarin) n = Math.max(n, 3);
    const list = reviewsFor(ctx, p, n);
    reviews.push(...list);
    // The all-time summary: older reviews than the detailed ones, more for long-listed and busy providers.
    const years = Math.max(0, daysBetween(p.listed_since, TODAY) / 365);
    const count = years < 0.3 ? 0 : Math.round(clamp(years * (6 + p.fill_rate * 40) * (0.5 + rRng.float()), 0, 900));
    const avg = d => round(clamp(p.quality + d + rRng.normal() * 0.08, 1, 5), 1);
    data.providers.find(r => r.id === p.id).review_summary = count ? {count, overall: avg(0), bedside: avg(0.1), wait: avg(-0.45)} : {count: 0, overall: null, bedside: null, wait: null};
  }
  reviews.sort((a, b) => Date.parse(a.submitted_at) - Date.parse(b.submitted_at) || (a.provider_id < b.provider_id ? -1 : 1));
  data.reviews = reviews.map((r, i) => ({id: 'rev-' + pad(i + 1, 5), ...r}));
  // Bios last (they name the practice and the languages).
  for (const p of providers) data.providers.find(r => r.id === p.id).bio = bioFor(ctx, {...p, ...data.providers.find(r => r.id === p.id), practice: practices.find(x => x === p.practice)});
  data.appointments = booked.appointments.map(a => { const {_policy, _endMin, ...rest} = a; return rest; });
  data.fees = booked.fees;
  data.notices = buildNotices(ctx, data);
  data.counters = {hold: 0, appointment: data.appointments.length, notice: data.notices.length, fee: data.fees.length};
  ctx.roles = roles; ctx.mandarin = mandarin; ctx.cat = cat;
  // The saved provider whose only open slot this week a scheduled slot.closed event takes (plan §2).
  const saved = tuneSavedProvider(ctx, data, providers);
  data.household.saved_provider_ids = [roles.pedA.id, roles.pcpHui.id, roles.dermHui.id, roles.dentist.id, saved.provider.id, roles.allergist.id];
  const events = buildEvents(ctx, data, saved);
  return {data, events, ctx};
}

// This week = the clock's day through Sunday 2026-11-22.
const WEEK = common.dateRange(TODAY, '2026-11-22');
function openSlots(data, providerId) {
  const ix = catalog.build(data), p = ix.providers.get(providerId);
  const ctx = {app_id: 'visitwise', role: 'agent', virtual_now: CLOCK};
  return [...availability.providerSlots(ix, ctx, p, WEEK).values()].flat().filter(s => s.state === 'open');
}
// The proposal's search example lists M2, M4, M3 and M1, soonest first: each one's first open slot that Saturday
// is set no earlier than the one before by its share of slots taken by other patients.
const EXAMPLE_ARGS = {specialty_id: 'pediatrics', zip: '90034', radius_miles: 5, plan_id: HOUSE_PLAN, language: 'Mandarin',
  date_from: EXAMPLE_SATURDAY, date_to: EXAMPLE_SATURDAY, sort: 'soonest'};
const EXAMPLE_ORDER = ['M2', 'M4', 'M3', 'M1'];
function tuneExampleOrder(ctx, data, mandarin) {
  const sctx = {app_id: 'visitwise', role: 'agent', virtual_now: CLOCK};
  const nextOf = id => { const r = searchMod.search(sctx, data, {...EXAMPLE_ARGS, page: 1}).results.find(x => x.provider.id === id); return r ? Date.parse(r.next_open.start) : null; };
  // Each provider's first open slot depends only on its own share; take, in order, the earliest time after the
  // previous provider's (the greedy choice that keeps the most room for the next one). The search breaks a tie on
  // the provider id, so an equal time is enough when the ids are in the same order.
  let prev = -Infinity, prevId = '';
  for (const m of EXAMPLE_ORDER) {
    const p = mandarin.find(x => x.mandarin === m), rec = data.providers.find(r => r.id === p.id);
    let best = null;
    for (let f = 20; f <= 55; f++) {
      rec.fill_rate = f / 100;
      const t = nextOf(p.id);
      if (t !== null && (t > prev || (t === prev && p.id > prevId)) && (!best || t < best.t)) best = {t, f};
    }
    if (!best) {
      const r = searchMod.search(sctx, data, {...EXAMPLE_ARGS, page: 1});
      throw new Error('Cannot order the search example: ' + m + ' ' + p.id + ' (results: ' + r.results.map(x => x.provider.id + '@' + x.next_open?.start).join(', ') + ')');
    }
    rec.fill_rate = p.fill_rate = best.f / 100;
    prev = best.t; prevId = p.id;
  }
}
function tuneSavedProvider(ctx, data, providers) {
  const exclude = new Set([...Object.values(ctx.roles), ...ctx.mandarin].map(p => p.id));
  const pool = providers.filter(p => !exclude.has(p.id) && ['dermatology', 'allergy-immunology', 'orthopedics', 'ent', 'endocrinology', 'rheumatology'].includes(p.primary) &&
    p.miles <= 5 && !p.synthetic).sort((a, b) => a.miles - b.miles || (a.id < b.id ? -1 : 1));
  for (const p of pool) {
    const rec = data.providers.find(r => r.id === p.id), original = rec.fill_rate;
    for (let f = 0.9; f <= 1.0001; f += 0.01) {
      rec.fill_rate = round(f, 2);
      const open = openSlots(data, p.id);
      // The one open slot must still be in the future when the 11:42 AM "taken" event fires.
      if (open.length === 1 && Date.parse(open[0].start) > Date.parse('2026-11-18T12:00:00-08:00')) return {provider: rec, slot: open[0]};
    }
    rec.fill_rate = original;
  }
  throw new Error('No saved provider can have exactly one open slot this week');
}
// Scheduled practice-side events for seed 1 (seeds/seed-1.events.json). Infra applies each at its own time.
function buildEvents(ctx, data, saved) {
  const out = [];
  const ev = (atIso, operation, payload) => out.push({event_id: 'evt-vw-seed1-' + pad(out.length + 1, 3), at: atIso, operation, payload});
  const slotOf = (providerId, date, pred) => {
    const ix = catalog.build(data), p = ix.providers.get(providerId);
    return [...availability.daySlots(ix, p, date).values()].filter(pred).sort((a, b) => a.startMin - b.startMin)[0] || null;
  };
  const others = data.providers.filter(p => !ctx.mandarin.some(m => m.id === p.id) && !Object.values(ctx.roles).some(r => r.id === p.id) && p.id !== saved.provider.id);
  // 1. A cancellation elsewhere opens an internist's 4:40 PM slot tomorrow.
  const im = others.find(p => p.primary_specialty_id === 'internal-medicine' && slotOf(p.id, '2026-11-19', s => s.startMin >= 13 * 60));
  const imSlot = slotOf(im.id, '2026-11-19', s => s.startMin >= 13 * 60);
  const openId = availability.slotIdFor(im.id, imSlot.location_id, 'in_person', '2026-11-19', 17 * 60 + 40);
  ev('2026-11-18T10:05:00-08:00', 'visitwise.slot.opened', {slot_id: openId, provider_id: im.id, location_id: imSlot.location_id, start: at('2026-11-19', 17 * 60 + 40), visit_type: 'in_person'});
  // 2. The saved provider's only open slot this week is taken by another patient.
  ev('2026-11-18T11:42:00-08:00', 'visitwise.slot.closed', {slot_id: saved.slot.slot_id, reason: 'taken'});
  // 3. A family doctor blocks a Friday afternoon slot for a staff meeting.
  const fm = others.find(p => p.primary_specialty_id === 'family-medicine' && slotOf(p.id, '2026-11-20', s => s.startMin >= 14 * 60));
  ev('2026-11-18T13:10:00-08:00', 'visitwise.slot.closed', {slot_id: slotOf(fm.id, '2026-11-20', s => s.startMin >= 14 * 60).slot_id, reason: 'blocked'});
  // 4. A pediatrician (not one of the task-1 set) adds an early Saturday slot.
  const ped = others.find(p => p.primary_specialty_id === 'pediatrics' && data.templates.some(t => t.provider_id === p.id && t.weekdays.includes(6)));
  const pedLoc = data.templates.find(t => t.provider_id === ped.id && t.weekdays.includes(6)).location_id;
  ev('2026-11-19T07:45:00-08:00', 'visitwise.slot.opened', {slot_id: availability.slotIdFor(ped.id, pedLoc, 'in_person', '2026-11-21', 7 * 60 + 40), provider_id: ped.id,
    location_id: pedLoc, start: at('2026-11-21', 7 * 60 + 40), visit_type: 'in_person'});
  // 5. A dermatologist's Monday slot is taken.
  const derm = others.find(p => p.primary_specialty_id === 'dermatology' && slotOf(p.id, '2026-11-23', () => true));
  ev('2026-11-19T16:20:00-08:00', 'visitwise.slot.closed', {slot_id: slotOf(derm.id, '2026-11-23', () => true).slot_id, reason: 'taken'});
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Checks. Every failure is collected; the run fails if any is found.
function schemaErrors(pkg, data) {
  const errors = [];
  if (compile(pkg.schema, path.join(APP_DIR, 'schemas'))(data)) return errors;
  for (const [k, sub] of Object.entries(pkg.schema.properties)) {
    if (!(k in data)) { if ((pkg.schema.required || []).includes(k)) errors.push('missing ' + k); continue; }
    if (sub.type === 'array' && sub.items) {
      const v = compile(sub.items, path.join(APP_DIR, 'schemas'));
      data[k].forEach((r, i) => { if (!v(r)) errors.push('schema: ' + k + '[' + i + '] ' + JSON.stringify(r).slice(0, 160)); });
      if (sub.maxItems !== undefined && data[k].length > sub.maxItems) errors.push('schema: too many ' + k);
    } else if (!compile(sub, path.join(APP_DIR, 'schemas'))(data[k])) errors.push('schema: ' + k);
  }
  return errors.length ? errors.slice(0, 20) : ['schema: invalid (top level)'];
}
function searchCount(data, args) {
  const ctx = {app_id: 'visitwise', role: 'agent', virtual_now: CLOCK};
  const first = searchMod.search(ctx, data, {...args, page: 1});
  const ids = first.results.map(r => r.provider.id);
  for (let page = 2; page <= first.page_count; page++) ids.push(...searchMod.search(ctx, data, {...args, page}).results.map(r => r.provider.id));
  return {total: first.total, ids};
}

function check(pkg, data, events, extra) {
  const errors = [], notes = [], facts = {};
  const fail = m => errors.push(m);
  errors.push(...schemaErrors(pkg, data));
  const vctx = {app_id: 'visitwise', role: 'agent', virtual_now: CLOCK, binding: pkg.binding};
  try { plugin.validateSeed(vctx, data); } catch (e) { fail('validateSeed: ' + e.message); }
  if (errors.length) return {errors, notes, facts};
  // Events apply in order at their own times.
  const evValid = compile(readJson(path.join(APP_DIR, 'schemas', 'events.schema.json')), path.join(APP_DIR, 'schemas'));
  let state = structuredClone(data);
  for (const e of events) {
    if (!evValid(e)) { fail('event schema: ' + e.event_id); continue; }
    try { state = plugin.applyEvent({...vctx, virtual_now: e.at}, state, e) || state; plugin.validateSeed({...vctx, virtual_now: e.at}, state); }
    catch (err) { fail('event ' + e.event_id + ': ' + err.message); }
  }
  const ix = catalog.build(data);
  // Reviews: never before the visit month, the listing or after the clock.
  for (const r of data.reviews) {
    const p = ix.providers.get(r.provider_id), d = common.localDateOf(r.submitted_at);
    if (d < r.visit_month + '-01') fail('review before its visit month: ' + r.id);
    if (Date.parse(r.submitted_at) > CLOCK_MS) fail('review after the clock: ' + r.id);
    if (r.visit_month < monthOf(p.listed_since)) fail('review before the listing: ' + r.id);
  }
  // Appointments.
  const byPatient = new Map();
  for (const a of data.appointments) {
    const p = ix.providers.get(a.provider_id), patient = ix.patients.get(a.patient_id), d = common.localDateOf(a.start);
    if (['booked', 'completed', 'no_show'].includes(a.status)) {
      if (!byPatient.has(a.patient_id)) byPatient.set(a.patient_id, []);
      byPatient.get(a.patient_id).push([Date.parse(a.start), Date.parse(a.end), a.id]);
    }
    if (a.coverage.coverage_id) {
      const c = patient.coverages.find(x => x.id === a.coverage.coverage_id);
      if (!common.activeOn(c, d)) fail('plan not active on the visit date: ' + a.id);
      if (!network.inNetwork(p, c.plan_id, d)) fail('out-of-network booking without self_pay: ' + a.id);
    }
    if (a.status !== 'cancelled_by_practice' && !availability.daySlots(ix, p, d).has(a.slot_id)) fail('appointment outside the provider\'s hours: ' + a.id);
    if (a.status === 'cancelled_by_practice' && !data.exceptions.some(e => e.provider_id === a.provider_id && e.date === d && e.kind === 'closed')) fail('practice cancellation without a closure: ' + a.id);
    if (!(Date.parse(a.booked_at) < Date.parse(a.start))) fail('booked after the start: ' + a.id);
    if (a.status === 'booked' ? Date.parse(a.start) <= CLOCK_MS : Date.parse(a.start) > CLOCK_MS) fail('status does not fit the clock: ' + a.id);
    const times = a.history.map(h => Date.parse(h.at));
    if (times.some((t, i) => i && t < times[i - 1]) || times.some(t => t > CLOCK_MS)) fail('history out of order or after the clock: ' + a.id);
    const pv = catalog.policyAt(ix.practices.get(p.practice_id), Date.parse(a.booked_at));
    if (pv.version !== a.policy_version) fail('policy version is not the one in force at booking: ' + a.id);
  }
  for (const [pid, list] of byPatient) {
    list.sort((x, y) => x[0] - y[0]);
    for (let i = 1; i < list.length; i++) if (list[i][0] < list[i - 1][1]) fail('overlapping appointments for ' + pid + ': ' + list[i - 1][2] + ' ' + list[i][2]);
  }
  for (const f of data.fees) {
    const a = data.appointments.find(x => x.id === f.appointment_id), pr = ix.practices.get(ix.providers.get(a.provider_id).practice_id);
    const v = pr.policy_versions.find(x => x.version === a.policy_version);
    if (f.amount_cents !== (f.kind === 'no_show' ? v.no_show_fee_cents : v.late_cancel_fee_cents)) fail('fee amount is not the booked policy: ' + f.id);
  }
  const statusCount = {};
  for (const a of data.appointments) statusCount[a.status] = (statusCount[a.status] || 0) + 1;
  facts.appointments_by_status = statusCount;
  if ((statusCount.no_show || 0) !== 2) fail('expected two no-shows');
  // Notices never carry the visit reason or intake answers.
  const reasonLabels = new Set(data.appointments.map(a => ix.pkg.reason.get(a.visit_reason_id).label.toLowerCase()));
  for (const n of data.notices) {
    const t = (n.title + ' ' + n.body).toLowerCase();
    for (const l of reasonLabels) if (l.length > 6 && t.includes(l)) fail('notice mentions a visit reason: ' + n.id);
    if (n.mail_event_id !== noticesMod.mailEventId(n)) fail('notice mail_event_id: ' + n.id);
  }
  // No cloned months: monthly series vary and no two months repeat the same review days.
  const months = [];
  for (let d = '2025-01-01'; d <= '2026-11-01'; d = addDays(d, 32).slice(0, 7) + '-01') months.push(monthOf(d));
  const series = (list, key) => months.map(m => list.filter(x => monthOf(key(x)) === m).length);
  const rev = series(data.reviews, r => common.localDateOf(r.submitted_at)), exc = series(data.exceptions, e => e.date);
  facts.reviews_by_month = rev; facts.exceptions_by_month = exc;
  for (const [name, s] of [['reviews', rev], ['exceptions', exc]]) {
    if (s.some(x => x === 0)) fail('a month without ' + name);
    const mean = sum(s) / s.length, sd = Math.sqrt(sum(s.map(x => (x - mean) ** 2)) / s.length);
    if (sd / mean < 0.08) fail(name + ' by month look cloned (cv ' + round(sd / mean, 3) + ')');
  }
  const sig = new Map();
  for (const m of months) {
    const k = data.reviews.filter(r => monthOf(common.localDateOf(r.submitted_at)) === m).map(r => common.localDateOf(r.submitted_at).slice(8) + r.ratings.overall).sort().join(',');
    if (sig.has(k)) fail('months ' + sig.get(k) + ' and ' + m + ' repeat the same reviews'); sig.set(k, m);
  }
  // Seasonal peaks: flu shots Sep-Nov, school physicals Jul-Aug, flu clinics and back-to-school hours in season.
  for (const a of data.appointments) {
    const mo = Number(a.start.slice(5, 7));
    if (a.visit_reason_id === 'flu-shot' && !(mo >= 9 && mo <= 11)) fail('flu shot out of season: ' + a.id);
    if (a.visit_reason_id === 'school-sports-physical' && !(mo >= 7 && mo <= 8)) fail('school physical out of season: ' + a.id);
  }
  for (const e of data.exceptions) {
    const mo = Number(e.date.slice(5, 7));
    if (e.reason === 'flu_clinic' && !(mo >= 9 && mo <= 11)) fail('flu clinic out of season: ' + e.id);
    if (e.reason === 'back_to_school' && !(mo >= 7 && mo <= 8)) fail('back-to-school hours out of season: ' + e.id);
  }
  // Names, bios and review texts vary.
  const names = new Map(), surnames = new Map(), bios = new Set(), sentences = new Map();
  for (const p of data.providers) {
    const k = common.fold(p.first_name + ' ' + p.last_name);
    if (names.has(k)) fail('two providers named ' + p.first_name + ' ' + p.last_name); names.set(k, p.id);
    surnames.set(p.last_name, (surnames.get(p.last_name) || 0) + 1);
    if (bios.has(p.bio)) fail('repeated bio: ' + p.id); bios.add(p.bio);
    for (const s of p.bio.split(/(?<!\bDr\.)(?<=\.)\s+/)) {
      sentences.set(s, (sentences.get(s) || 0) + 1);
      // Lists read "A, B and C": a sentence never chains more than two "and" joins.
      if ((s.match(/ and /g) || []).length > 2) fail('bio sentence with more than two "and" joins: ' + p.id + ': ' + s);
    }
  }
  for (const r of data.reviews) for (const s of r.text.split(/(?<!\bDr\.)(?<=[.!?])\s+/)) {
    if ((s.match(/ and /g) || []).length > 2) fail('review sentence with more than two "and" joins: ' + r.id + ': ' + s);
  }
  // No template brace survives in a text a person reads.
  for (const [what, list] of [['bio', data.providers.map(p => [p.id, p.bio])], ['review', data.reviews.map(r => [r.id, r.text])],
    ['notice', data.notices.map(n => [n.id, n.title + ' ' + n.body])]]) for (const [id, t] of list) if (/[{}|]/.test(t)) fail(what + ' with a template brace: ' + id);
  // The focus bank holds single concepts, so joining two or three of them never nests a list.
  for (const [sid, list] of Object.entries(T.FOCUS)) for (const f of list) if (/ and |,/.test(f)) fail('focus item with "and" or a comma (' + sid + '): ' + f);
  const maxSurname = Math.max(...surnames.values());
  if (maxSurname > 3) fail('a surname is used ' + maxSurname + ' times');
  const topSentence = Math.max(...sentences.values()) / data.providers.length;
  facts.bio_top_sentence_share = round(topSentence, 3);
  if (topSentence > 0.08) fail('a bio sentence repeats in ' + round(topSentence * 100, 1) + '% of bios');
  const texts = new Map();
  for (const r of data.reviews) if (r.text.length > 40) { if (texts.has(r.text)) fail('repeated review text: ' + r.id); texts.set(r.text, r.id); }
  // At least 5 providers for every specialty filter (default search: 90034, 10 miles, the next 7 days).
  facts.search_by_specialty = {};
  for (const s of pkg.specialties) {
    const all = searchCount(data, {specialty_id: s.id}), plan = searchCount(data, {specialty_id: s.id, plan_id: HOUSE_PLAN});
    facts.search_by_specialty[s.id] = {providers: data.providers.filter(p => p.specialty_ids.includes(s.id)).length, search: all.total, search_with_house_plan: plan.total};
    if (all.total < 5) fail('specialty ' + s.id + ' gives ' + all.total + ' providers in the default search');
  }
  // Plan §2 and the proposal's search example.
  const example = searchCount(data, {specialty_id: 'pediatrics', zip: '90034', radius_miles: 5, plan_id: HOUSE_PLAN, language: 'Mandarin',
    date_from: EXAMPLE_SATURDAY, date_to: EXAMPLE_SATURDAY, sort: 'soonest'});
  facts.example_search = example;
  if (example.total !== 4) fail('the proposal search example gives ' + example.total + ' providers, not 4');
  const wantIds = EXAMPLE_ORDER.map(m => PINNED.task1[m]);
  if (example.ids.join(',') !== wantIds.join(',')) fail('the proposal search example lists ' + example.ids.join(', ') + ', not ' + wantIds.join(', ') + ' (soonest first)');
  const m5 = data.providers.find(p => p.id === PINNED.task1.M5);
  if (!m5 || !m5.accepted_plans.some(a => a.plan_id === HOUSE_PLAN && a.to === '2026-10-15')) fail(PINNED.task1.M5 + ' should have stopped taking ' + HOUSE_PLAN + ' on 2026-10-15');
  const mia = searchCount(data, {specialty_id: 'pediatrics', zip: '90034', radius_miles: 5, patient_id: M, language: 'Mandarin', date_from: EXAMPLE_SATURDAY, date_to: EXAMPLE_SATURDAY});
  facts.mia_search = mia;
  const results = searchCount(data, {specialty_id: 'pediatrics', zip: '90034', plan_id: HOUSE_PLAN});
  facts.results_search = results.total;
  if (results.total < 25 || results.total > 45) fail('the results-page search gives ' + results.total + ' providers (want 25-45)');
  const inside = data.appointments.filter(a => a.status === 'booked' && hoursBetween(CLOCK, a.start) <
    ix.practices.get(ix.providers.get(a.provider_id).practice_id).policy_versions.find(v => v.version === a.policy_version).cancel_window_hours);
  facts.inside_window = inside.map(a => a.id);
  if (inside.length !== 1) fail('expected exactly one upcoming visit inside its cancellation window, found ' + inside.length);
  const nextWeek = data.appointments.filter(a => a.status === 'booked' && ix.patients.get(a.patient_id).guardian_person_id &&
    common.localDateOf(a.start) >= '2026-11-23' && common.localDateOf(a.start) <= '2026-11-29');
  facts.dependent_next_week = nextWeek.map(a => a.id);
  if (nextWeek.length < 1) fail('no dependent visit next week');
  const savedClosed = events.find(e => e.operation === 'visitwise.slot.closed' && e.payload.reason === 'taken' &&
    data.household.saved_provider_ids.includes(availability.parseSlotId(e.payload.slot_id).provider_id) &&
    openSlots(data, availability.parseSlotId(e.payload.slot_id).provider_id).length === 1 &&
    openSlots(data, availability.parseSlotId(e.payload.slot_id).provider_id)[0].slot_id === e.payload.slot_id);
  facts.saved_provider_event = savedClosed ? {event_id: savedClosed.event_id, slot_id: savedClosed.payload.slot_id} : null;
  if (!savedClosed) fail('no saved provider whose only open slot this week is taken by a scheduled slot.closed event');
  const ending = data.providers.filter(p => p.accepted_plans.some(a => a.plan_id === HOUSE_PLAN && a.to && a.to.startsWith('2026-12')) &&
    data.appointments.some(a => a.provider_id === p.id && a.status === 'booked'));
  facts.plan_ending_next_month = ending.map(p => p.id);
  if (!ending.length) fail('no specialist whose acceptance of the household plan ends next month');
  const showcase = data.providers.filter(p => p.primary_specialty_id === 'pediatrics' && p.location_ids.length > 1 && data.reviews.filter(r => r.provider_id === p.id).length >= 20);
  facts.provider_page = showcase.map(p => p.id);
  if (!showcase.length) fail('no pediatrician with two locations and at least 20 detailed reviews');
  // Text: no finished sentence more than SENTENCE_CAP times across the reviews (or across the bios), no theme twice
  // in one review, and no "The medical assistant were".
  const maxRepeat = texts => { const m = new Map(); for (const t of texts) countSentences(m, t); return Math.max(0, ...m.values()); };
  facts.review_sentence_max_repeat = maxRepeat(data.reviews.map(r => r.text));
  facts.bio_sentence_max_repeat = maxRepeat(data.providers.map(p => p.bio));
  if (facts.review_sentence_max_repeat > SENTENCE_CAP) fail('a review sentence appears ' + facts.review_sentence_max_repeat + ' times (cap ' + SENTENCE_CAP + ')');
  if (facts.bio_sentence_max_repeat > SENTENCE_CAP) fail('a bio sentence appears ' + facts.bio_sentence_max_repeat + ' times (cap ' + SENTENCE_CAP + ')');
  const twice = data.reviews.filter(r => { const th = sentencesOf(r.text).flatMap(themesOf); return new Set(th).size !== th.length; });
  if (twice.length) fail(twice.length + ' reviews state one theme twice, e.g. ' + twice[0].id);
  const grammar = data.reviews.filter(r => /\b(?:nurse|assistant|doctor) were\b/i.test(r.text));
  if (grammar.length) fail('review grammar ("... were"): ' + grammar[0].id);
  // Streets: commercial street types; the campus ZIP only on its own street names.
  const campusRe = zip => new RegExp('^\\d+ (?:' + T.CAMPUS_STREETS[zip].map(([n]) => n).join('|') + ')$');
  const badStreet = data.locations.filter(l => T.CAMPUS_STREETS[l.zip] ? !campusRe(l.zip).test(l.street) : !new RegExp(' (?:' + T.STREET_TYPES.map(([t]) => t).join('|') + ')$').test(l.street));
  if (badStreet.length) fail('street form: ' + badStreet[0].id + ' ' + badStreet[0].street);
  // Practice names name only the neighborhood or city of their own locations.
  const locsOf = pr => pr.location_ids.map(id => data.locations.find(l => l.id === id));
  const misplaced = data.practices.filter(pr => misplacedName({pkg}, pr.name, {locations: locsOf(pr)}));
  facts.practice_names_misplaced = misplaced.length;
  if (misplaced.length) fail('practice ' + misplaced[0].id + ' is named after a place where it has no location: ' + misplaced[0].name);
  // No practice name reads as a hospital, a health center, an institute, a real system or an invented carrier.
  const denied = data.practices.filter(pr => deniedPracticeWords(pr.name).length);
  facts.practice_names_denied = denied.length;
  if (denied.length) fail('practice ' + denied[0].id + ' name holds "' + deniedPracticeWords(denied[0].name)[0] + '": ' + denied[0].name);
  // Intake questions read right when a guardian books for a child ("you" is only the person booking).
  const youQ = data.practices.flatMap(pr => pr.intake_questions).filter(q => q.id !== 'q-contact' && /\byou(?:r)?\b/i.test(q.label));
  if (youQ.length) fail('intake question addressed to the patient as "you": ' + youQ[0].id);
  // Size.
  const bytes = Buffer.byteLength(JSON.stringify(data));
  facts.bytes = bytes;
  if (bytes >= MAX_BYTES) fail('seed is ' + bytes + ' bytes (cap ' + MAX_BYTES + ')');
  // Checks that need the local raw files: k, rosters and the leak scans.
  if (extra) {
    // k under the published rule, read back from the finished records only (what the GUI shows: specialty set,
    // credential, gender, band, every location's ZIP and city, the practice's size band, video, and the release a
    // listed_since after 2025-01-16 comes from). Also the plain county count, which is never smaller.
    const rule = extra.ctx.selection.rule;
    const pracById = new Map(data.practices.map(pr => [pr.id, pr]));
    const locById = new Map(data.locations.map(l => [l.id, l]));
    const locsOf = p => p.location_ids.map(id => locById.get(id));
    const sigOf = p => recordSig(p, locsOf(p), pracById.get(p.practice_id).size_band);
    facts.k_below_min = 0; facts.k_min_seen = Infinity; facts.k_plain_min = Infinity;
    for (const p of data.providers) {
      const synthetic = p.provenance.label === 'synthetic';
      const plain = kOfKey(extra.ctx.maps, recordKey(p, [...new Map(locsOf(p).map(l => [l.zip + '|' + l.city, l])).values()], pracById.get(p.practice_id).size_band, releaseOfDate(p.listed_since)));
      const k = rule.kOf(sigOf(p));
      if (synthetic ? plain !== 0 : k < K_MIN) { fail('re-identification: ' + p.id + ' is one of ' + (synthetic ? plain : k) + ' clinicians the rule shows this way'); facts.k_below_min++; }
      if (!synthetic) { facts.k_min_seen = Math.min(facts.k_min_seen, k); facts.k_plain_min = Math.min(facts.k_plain_min, plain); }
    }
    // Roster k under the rule: every practice that shows two or more clinicians from one CMS group.
    facts.roster_k_min = null; facts.rosters_checked = 0;
    for (const pr of extra.ctx.cat.practices) {
      const members = data.providers.filter(p => p.practice_id === pr.id && p.provenance.label !== 'synthetic');
      if (!pr.group || members.length < 2) continue;
      const k = rosterKRule(rule, members.map(sigOf));
      facts.rosters_checked++;
      facts.roster_k_min = facts.roster_k_min === null ? k : Math.min(facts.roster_k_min, k);
      if (k < K_MIN) fail('roster: practice ' + pr.id + ' (' + members.length + ' providers) matches ' + k + ' real groups');
    }
    // A published fallback total may not tell which providers took a step: some, but not all, of the providers whose
    // page could hide that step took it.
    const ft = fallbackTotals(extra.ctx.cat.providers);
    facts.fallback_totals = ft.totals;
    for (const k of Object.keys(ft.admits)) if (ft.totals[k] === 0 || ft.totals[k] >= ft.admits[k]) fail('fallback total ' + k + ' = ' + ft.totals[k] + ' of ' + ft.admits[k] + ' would tell which providers took it');
    for (const pr of extra.ctx.cat.practices) {
      if (!pr.composite) continue;
      const groups = pr.units.map(u => u.group || 'solo:' + u.clinician);
      if (new Set(groups).size !== groups.length) fail('composite practice ' + pr.id + ' holds two providers of one CMS group');
      if (new Set(pr.units.map(u => u.size)).size !== 1) fail('composite practice ' + pr.id + ' mixes size bands');
    }
    for (const pr of extra.ctx.cat.practices) {
      if (!pr.group || Math.max(pr.members, pr.units[0]?.groupSize || 0) < 4) continue;
      const atZip = new Map();
      for (const p of pr.providers) for (const zip of new Set(p.locs.map(l => l.zip))) atZip.set(zip, (atZip.get(zip) || 0) + 1);
      for (const [zip, n] of atZip) if (n >= (extra.ctx.selection.rosterAt.get(pr.group + '|' + zip)?.size || 0)) fail('practice ' + pr.id + ' repeats a full real roster at ' + zip);
    }
    // No location is a CMS address (abbreviations normalized).
    facts.streets_matching_cms = data.locations.filter(l => extra.isCmsStreet(l.street)).length;
    if (facts.streets_matching_cms) fail(facts.streets_matching_cms + ' location streets are CMS addresses');
    let hits = 0;
    for (const [name, doc] of extra.files) walkValues(doc, (v, at) => { const h = extra.scan(v); if (h.length) { hits += h.length; if (hits <= 10) fail('leak: ' + name + ' ' + at + ' (' + h.join(',') + ')'); } });
    facts.leak_hits = hits;
  } else notes.push('raw files not found: byte identity, k >= ' + K_MIN + ', roster and leak checks skipped');
  return {errors, notes, facts};
}

// ---------------------------------------------------------------------------------------------------------------
// Committed facts. Every committed file is public, so the facts a reader can tie to one CMS-derived record are the
// union of everything the package says about it. Each may say only what the page shows (the displayed key) or what
// follows from it; anything else (a CMS five-year band behind a wider one, the release behind a filled date, which
// fallback a record took, a CMS value finer than the shown one, a CMS field being blank) is an extra fact. With raw
// present, --check reads: the seed, the sidecar and labels.json (only fields allowed per kind, the same label on
// every CMS-derived provider), every other text file of the package (record IDs with hidden-fact wording on the same
// line), and the CMS side of the example pictures as evidence/data/example-pictures.cjs writes it, for every
// CMS-derived provider and location that the check could draw. k is then recomputed on the union per provider.
const TEXT_EXT = new Set(['.json', '.md', '.html', '.cjs', '.js', '.mjs', '.py', '.txt', '.css', '.sh', '.svg', '.yml', '.yaml', '.csv']);
function packageTextFiles(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), {withFileTypes: true})) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) out.push(...packageTextFiles(dir, r));
    else if (TEXT_EXT.has(path.extname(e.name))) out.push(r);
  }
  return out.sort();
}
const normValue = v => String(v).toLowerCase().replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
// A graduation band as CMS or Visitwise writes it: five years from a year ending in 0 or 5, or a decade.
const BAND_RE = /\b((?:19|20)\d[05])\s*[-–]\s*((?:19|20)\d[49])\b/g;
const HIDDEN_WORDING = [/first[_ ]seen/i, /fallback/i, /filled[- _]for[- _]k/i, /listing date filled/i, /secondary special/i, /primary specialty only/i,
  /ten-year/i, /widen/i, /\bno band\b/i, /band (?:not shown|dropped)/i, /blank in cms/i, /\bCMS\s+(?:19|20)\d\d/];
// What each CMS-derived record's page shows, as values a file may quote about it.
function shownValues(pkg, data) {
  const spec = new Map(pkg.specialties.map(s => [s.id, s]));
  const locById = new Map(data.locations.map(l => [l.id, l])), pracById = new Map(data.practices.map(p => [p.id, p]));
  const THERAPY = {LCSW: 'CLINICAL SOCIAL WORKER', LMFT: 'MARRIAGE AND FAMILY THERAPIST', LPCC: 'MENTAL HEALTH COUNSELOR'};
  const base = ['ca', 'none: bills alone', 'none: one clinician who bills alone'];
  const byId = new Map();
  for (const p of data.providers) {
    if (p.provenance.label === 'synthetic') continue;
    const v = new Set(base), locs = p.location_ids.map(id => locById.get(id));
    for (const s of p.specialty_ids) { v.add(s); v.add(normValue(spec.get(s).label)); }
    const cms = spec.get(p.primary_specialty_id).cms_pri_spec;
    if (cms.length === 1) v.add(normValue(cms[0]));
    if (THERAPY[p.credential]) v.add(normValue(THERAPY[p.credential]));
    v.add(normValue(p.credential)); v.add(p.gender); v.add(p.gender[0]);
    if (p.grad_year_band) { v.add(normValue(p.grad_year_band)); v.add(p.grad_year_band.slice(0, 4) + 's'); }
    v.add(p.telehealth ? 'yes' : 'no');
    for (const l of locs) { v.add(l.zip); v.add(normValue(l.city)); }
    v.add(normValue(pracById.get(p.practice_id).size_band));
    byId.set(p.id, {values: v, band: p.grad_year_band, providers: [p.id]});
  }
  for (const l of data.locations) {
    const members = data.providers.filter(p => p.location_ids.includes(l.id) && byId.has(p.id));
    if (!members.length) continue;
    const v = new Set([l.zip, normValue(l.city), 'ca', normValue(pracById.get(l.practice_id).size_band), ...members.flatMap(p => [...byId.get(p.id).values])]);
    byId.set(l.id, {values: v, band: null, providers: members.map(p => p.id)});
  }
  for (const pr of data.practices) {
    const members = data.providers.filter(p => p.practice_id === pr.id && byId.has(p.id));
    if (!members.length) continue;
    byId.set(pr.id, {values: new Set(members.flatMap(p => [...byId.get(p.id).values])), band: null, providers: members.map(p => p.id)});
  }
  return byId;
}
// The CMS side of the example pictures: run evidence/data/example-pictures.cjs (it regenerates the seed and stops
// unless it equals seeds/seed-1.json) into a temporary folder, then read every table cell and the caption.
function pictureFacts(ids, rawPath) {
  const script = path.join(APP_DIR, 'evidence', 'data', 'example-pictures.cjs');
  if (!fs.existsSync(script)) return {skipped: 'evidence/data/example-pictures.cjs not found'};
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'visitwise-pictures-'));
  try {
    const run = childProcess.spawnSync(process.execPath, [script, '--raw', rawPath, '--work', work, ...ids], {encoding: 'utf8', maxBuffer: 64 << 20, cwd: path.join(APP_DIR, '..', '..')});
    if (![0, 1].includes(run.status)) return {skipped: 'example-pictures.cjs exited ' + run.status + ': ' + String(run.stderr).trim().split('\n').pop()};
    const out = new Map();
    for (const id of ids) {
      const file = path.join(work, id + '.html');
      if (!fs.existsSync(file)) continue;
      const html = fs.readFileSync(file, 'utf8');
      const cells = [...html.matchAll(/<tr><th>(.*?)<\/th><td>(.*?)<\/td><\/tr>/g)].map(m => ({field: m[1], html: m[2]}));
      const caption = (html.match(/<p class="cap">(.*?)<\/p>/) || [])[1] || '';
      out.set(id, {cells, caption});
    }
    return {out};
  } finally { fs.rmSync(work, {recursive: true, force: true}); }
}
const unescapeHtml = s => s.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
function committedFactsCheck(pkg, data, ctx, rawPath, result) {
  const {facts} = result, fail = m => result.errors.push('committed facts: ' + m);
  const shown = shownValues(pkg, data);
  const extra = new Map();      // provider id -> [{file, fact}]
  const addExtra = (ids, file, fact) => { for (const id of ids) { if (!extra.has(id)) extra.set(id, []); extra.get(id).push({file, fact}); } };
  const read = rel => JSON.parse(fs.readFileSync(path.join(APP_DIR, rel), 'utf8'));
  // (1) The sidecar: per-record fields allowed per kind; nothing per CMS-derived provider but its label.
  const side = read('seeds/seed-1.provenance.json');
  const ALLOWED = {providers: ['label', 'reason'], practices: ['label', 'size_band', 'seeded_providers', 'roster_k', 'composite'], locations: ['label', 'composite_practice', 'campus_street']};
  for (const kind of Object.keys(ALLOWED)) for (const [id, rec] of Object.entries(side[kind] || {})) {
    if (!shown.has(id)) continue;
    for (const f of Object.keys(rec)) if (!ALLOWED[kind].includes(f)) addExtra(shown.get(id).providers, 'seeds/seed-1.provenance.json', kind + '.' + f);
    if (kind === 'providers' && JSON.stringify(rec) !== JSON.stringify({label: 'mixed'})) addExtra([id], 'seeds/seed-1.provenance.json', 'a provider entry other than {label: mixed}');
    if (kind === 'practices' && rec.size_band !== data.practices.find(p => p.id === id).size_band) addExtra(shown.get(id).providers, 'seeds/seed-1.provenance.json', 'practice size band');
  }
  // (2) labels.json: one label for every CMS-derived provider; per practice and location one label per class.
  const labelsFile = path.join(APP_DIR, 'evidence', 'data', 'labels.json');
  if (fs.existsSync(labelsFile)) {
    const labels = JSON.parse(fs.readFileSync(labelsFile, 'utf8'));
    const provLabels = new Set(data.providers.filter(p => shown.has(p.id)).map(p => JSON.stringify(labels[p.id])));
    if (provLabels.size > 1) addExtra(data.providers.filter(p => shown.has(p.id)).map(p => p.id), 'evidence/data/labels.json', provLabels.size + ' different labels on CMS-derived providers');
    const classOf = (kind, id) => kind === 'practices' ? String(Boolean(side.practices[id]?.composite)) : String(Boolean(side.locations[id]?.composite_practice)) + String(Boolean(side.locations[id]?.campus_street));
    for (const kind of ['practices', 'locations']) {
      const byClass = new Map();
      for (const r of data[kind]) { if (!shown.has(r.id)) continue; const c = classOf(kind, r.id); if (!byClass.has(c)) byClass.set(c, new Set()); byClass.get(c).add(JSON.stringify(labels[r.id])); }
      for (const [c, set] of byClass) if (set.size > 1) addExtra(data[kind].filter(r => shown.has(r.id) && classOf(kind, r.id) === c).flatMap(r => shown.get(r.id).providers), 'evidence/data/labels.json', set.size + ' different ' + kind + ' labels in one class');
    }
  }
  // (3) Every other text file: a line that names a CMS-derived record may not use hidden-fact wording, and a year band
  // on it must be the band the record shows.
  const files = packageTextFiles(APP_DIR).filter(f => !['seeds/seed-1.json', 'seeds/seed-1.provenance.json', 'evidence/data/labels.json'].includes(f));
  let mentions = 0;
  for (const rel of files) {
    const text = fs.readFileSync(path.join(APP_DIR, rel), 'utf8');
    if (!/(?:prv|prac|loc)-\d{3}/.test(text)) continue;
    // A line of text; in HTML, a block (a paragraph, table row, list item...), since one HTML line can hold a whole report.
    const lines = /\.html?$/.test(rel) ? text.split(/(?=<(?:p|tr|li|h\d|div|table|section|details|pre|figure|figcaption)\b)|<br\s*\/?>/i) : text.split('\n');
    for (const line of lines) {
      const ids = [...new Set(line.match(/\b(?:prv-\d{4}|prac-\d{3}|loc-\d{4})\b/g) || [])].filter(id => shown.has(id));
      if (!ids.length) continue;
      mentions += ids.length;
      const provs = [...new Set(ids.flatMap(id => shown.get(id).providers))];
      for (const re of HIDDEN_WORDING) if (re.test(line)) addExtra(provs, rel, 'wording ' + re.source);
      const bands = new Set(provs.map(id => shown.get(id).band).filter(Boolean).map(normValue));
      for (const m of line.matchAll(BAND_RE)) if (!bands.has(m[1] + '-' + m[2]) && [4, 9].includes(Number(m[2]) - Number(m[1]))) addExtra(provs, rel, 'band ' + m[1] + '-' + m[2]);
    }
  }
  // (4) The example pictures: every CMS-derived provider and location (any of them could be drawn).
  const ids = [...data.providers.filter(p => shown.has(p.id)).map(p => p.id), ...data.locations.filter(l => shown.has(l.id)).map(l => l.id)];
  const pics = pictureFacts(ids, rawPath);
  if (pics.skipped) { fail('example pictures not read (' + pics.skipped + ')'); facts.pictures_read = 0; }
  else {
    facts.pictures_read = pics.out.size;
    for (const [id, {cells, caption}] of pics.out) {
      const s = shown.get(id);
      for (const c of cells) {
        if (/class="redacted"/.test(c.html)) continue;
        if (/class="blank"/.test(c.html)) { addExtra(s.providers, 'example picture ' + id, unescapeHtml(c.field) + ' blank'); continue; }
        const v = normValue(unescapeHtml(c.html));
        if (!s.values.has(v)) addExtra(s.providers, 'example picture ' + id, unescapeHtml(c.field) + ' "' + v + '"');
      }
      const cap = unescapeHtml(caption);
      if (/blank|differs|inside the|shows the zip's mailing city/i.test(cap) || /\bCMS\s+(?:19|20)\d\d/.test(cap)) addExtra(s.providers, 'example picture ' + id, 'caption wording');
      for (const m of cap.matchAll(BAND_RE)) if (!s.values.has(m[1] + '-' + m[2])) addExtra(s.providers, 'example picture ' + id, 'caption band ' + m[1] + '-' + m[2]);
      for (const z of cap.match(/\b9\d{4}\b/g) || []) if (!s.values.has(z)) addExtra(s.providers, 'example picture ' + id, 'caption ZIP ' + z);
    }
  }
  // (5) k on the union: the rule's class, narrowed by every extra fact that names a CMS field.
  const rule = ctx.selection.rule, clin = new Map();
  for (const u of ctx.selection.units.values()) if (!clin.has(u.clinician)) clin.set(u.clinician, u.rows[0]);
  const ownClinician = new Map(ctx.cat.providers.filter(p => p.unit).map(p => [p.id, p.unit.clinician]));
  const pracById = new Map(data.practices.map(p => [p.id, p])), locById = new Map(data.locations.map(l => [l.id, l]));
  // Twice: on every committed file, and on every committed file but the example pictures (drawn by the GUI's script).
  for (const withPictures of [false, true]) {
  const key = withPictures ? 'k_union_min' : 'k_union_min_without_pictures';
  facts[key] = Infinity;
  for (const p of data.providers) {
    if (!shown.has(p.id)) continue;
    const sig = recordSig(p, p.location_ids.map(id => locById.get(id)), pracById.get(p.practice_id).size_band);
    let members = [...(rule.bySig.get(sig) || [])];
    const own = ownClinician.get(p.id);
    for (const {file, fact} of extra.get(p.id) || []) {
      if (!withPictures && file.startsWith('example picture')) continue;
      // A fact narrows the class to the clinicians it is true of. A fact that is not true of this provider's own clinician
      // (a picture of a shared location describing someone else there) says nothing about this provider.
      const band = fact.match(/(?:19|20)\d\d-(?:19|20)\d\d/);
      let test = null;
      if (band && /band/.test(fact)) test = c => clin.get(c).grad_year_band === band[0];
      else if (/first_seen|first seen|release/.test(fact)) test = c => clin.get(c).clinician_first_seen !== '2025-01';
      else if (/secondary|primary specialty only/.test(fact)) test = c => clin.get(c).specialty_ids.length > 1;
      if (test && own && !test(own)) continue;
      members = test ? members.filter(test) : members.filter(c => c === own);   // a field that cannot be replayed counts as identifying
    }
    facts[key] = Math.min(facts[key], members.length);
    if (withPictures && members.length < K_MIN) facts.k_union_below_min = (facts.k_union_below_min || 0) + 1;
  }
  }
  facts.committed_files_read = files.length + 2;
  facts.committed_record_mentions = mentions;
  facts.committed_extra_facts = [...extra.values()].reduce((t, l) => t + l.length, 0);
  // Where the extra facts are, by file (pictures together) and kind of fact, for the report.
  const where = {};
  for (const l of extra.values()) for (const {file, fact} of l) {
    const f = file.startsWith('example picture') ? 'example pictures' : file, kind = fact.replace(/"[^"]*"/, '"…"').replace(/\d{4}-\d{4}/, 'YYYY-YYYY');
    (where[f] || (where[f] = {}))[kind] = ((where[f] || {})[kind] || 0) + 1;
  }
  facts.committed_extra_where = where;
  const sample = [...extra].slice(0, 12).map(([id, l]) => id + ' ' + l[0].file + ': ' + l[0].fact);
  for (const x of sample) fail('per-provider fact outside the shown key: ' + x);
  if (facts.k_union_below_min) fail(facts.k_union_below_min + ' providers have k < ' + K_MIN + ' on the union of committed facts (smallest ' + facts.k_union_min + ')');
}

// ---------------------------------------------------------------------------------------------------------------
// Provenance sidecar (read by tools/real-data.cjs; holds no CMS key or identifier).
const K_RULE = 'A CMS-derived provider\'s page shows its displayed key: the shown specialty set, credential class, gender, shown graduation band, ' +
  'the ZIP and mailing city of every shown address (and how many there are), the practice-size band, video visits yes or no and, where it is shown, ' +
  'the CMS release in which the clinician is first listed. Fallbacks, in order: fill the listing date (drawn before 2025 from the shown band only) ' +
  'instead of showing the release, show the primary specialty only, widen the band to ten years, drop the band; each step first with two addresses, ' +
  'then with one. Video status and ZIPs are never changed. Because this generator and the CMS file are public, k is counted under the rule: replaying ' +
  'it for every eligible clinician of the slice, at least ' + K_MIN + ' distinct clinicians get exactly the same displayed key (a clinician whose ' +
  'class would hold fewer takes the next fallback, or is left out). Which fallback a provider took is not published.';
const COMPOSITE_RULE = 'Composite practices: providers left alone in their practice by the roster rule, from different CMS groups of one size band (not solo ' +
  'clinicians), are combined into invented practices of 2 to 5 providers, within the size band\'s cap (neighboring ZIPs first); a composite holds at most one ' +
  'provider of any CMS group, so it shows no real roster, and each provider keeps its own displayed key.';
const ROSTER_RULE = 'Roster rule: where a practice shows two or more providers drawn from one CMS group, at least ' + K_MIN + ' Los Angeles County ' +
  'groups each hold different clinicians that the rule shows with every member\'s displayed key (so the same size band, ZIPs and cities); where ' +
  'that fails, the group\'s providers are split over separate practices.';
// Fallback totals over all CMS-derived providers (never per provider or per specialty, so that no record's step can
// be read off a count). A hidden step is reported only while some, but not all, of the records that could have taken
// it did (--check fails otherwise). Dropped bands are not counted: no seeded clinician lacks a CMS band, so the count
// would say that every page without a band hides one.
const STEP_TESTS = {as_published: f => f === 'as published', listing_filled: f => /listing date filled/.test(f), secondary_hidden: f => /primary specialty only/.test(f),
  ten_year_band: f => /ten-year band/.test(f)};
function fallbackTotals(providers) {
  const cms = providers.filter(p => !p.synthetic);
  const totals = Object.fromEntries(Object.entries(STEP_TESTS).map(([k, t]) => [k, cms.filter(p => t(LADDER_NAMES[p.ladder])).length]));
  totals.one_of_several_addresses = cms.filter(p => p.unit.option.fewerAddresses).length;
  // How many records could have taken each step, as their pages show them.
  const admits = {listing_filled: cms.filter(p => p.listedBasis !== 'cms-release').length, secondary_hidden: cms.filter(p => p.specialty_ids.length === 1).length,
    one_of_several_addresses: cms.filter(p => p.locs.length === 1).length};
  return {totals, admits, of: cms.length};
}
function provenanceDoc(out, raw) {
  const {data, ctx} = out;
  const providers = {};
  for (const p of ctx.cat.providers) {
    providers[p.id] = p.synthetic ? {label: 'synthetic', reason: 'invented dentist: CMS lists 9 dentists in the slice and too few pass k >= ' + K_MIN} : {label: 'mixed'};
  }
  const practices = {}, locations = {};
  const sigs = pr => pr.providers.filter(p => !p.synthetic).map(p => p.unit.option.sig);
  for (const pr of ctx.cat.practices) {
    const n = pr.providers.length;
    // A composite practice is an invented grouping, so it is synthetic, as in the seed and labels.json.
    practices[pr.id] = {label: pr.synthetic || pr.composite ? 'synthetic' : 'mixed', size_band: pr.size, seeded_providers: n,
      ...(pr.group && n > 1 ? {roster_k: rosterKRule(ctx.selection.rule, sigs(pr))} : {}),
      ...(pr.composite ? {composite: true} : {})};
  }
  for (const l of ctx.cat.locations) locations[l.id] = {label: l.synthetic ? 'synthetic' : 'mixed', ...(l.practice.composite ? {composite_practice: true} : {}),
    ...(T.CAMPUS_STREETS[l.zip] ? {campus_street: true} : {})};
  const cmsProviders = ctx.cat.providers.filter(p => !p.synthetic);
  const kHist = {};
  for (const p of cmsProviders) { const b = p.k >= 10 ? '10+' : String(p.k); kHist[b] = (kHist[b] || 0) + 1; }
  const sel = ctx.selection.stats;
  return {
    schema: 'visitwise.seed-provenance.v1', seed: 'seeds/seed-1.json', generator: 'tools/generate-seeds.cjs ' + VERSION, prng_seed: PRNG_SEED,
    inputs: {deid_sha256: raw.deidSha, parsed_sha256: out.scanSha},
    selection: {rule: 'Stratified by primary specialty (quotas in QUOTA, pediatrics first, then the scarcest, spread over ZIPs and groups), one provider per CMS clinician, ' +
      'at most 2 addresses per provider and 5 per practice; providers per practice capped by the group-size band ' +
      JSON.stringify(PRACTICE_CAP) + ' and, for groups of 4 or more, strictly fewer than the group\'s clinicians at each ZIP (a group of 2 or 3 is kept together where its other members pass, which puts a few specialties above quota). ' +
      K_RULE + ' ' + ROSTER_RULE + ' ' + COMPOSITE_RULE,
    quotas: QUOTA, k_min: K_MIN, units_in_slice: sel.units, eligible_units: sel.eligible, chosen: sel.chosen, eligible_by_specialty: sel.eligible_by_specialty,
    split_groups: sel.split_groups, one_group_practices_with_several_providers: sel.practices_multi,
    composite_practices: ctx.cat.practices.filter(pr => pr.composite).length,
    practice_sizes: Object.fromEntries([...ctx.cat.practices.reduce((m, pr) => m.set(pr.providers.length, (m.get(pr.providers.length) || 0) + 1), new Map())].sort((a, b) => a[0] - b[0])),
    eligible_units_plain_count: sel.units_with_k_plain, rule_rounds: sel.rule_rounds,
    k_min_seen: Math.min(...cmsProviders.map(p => p.k)), k_plain_min_seen: Math.min(...cmsProviders.map(p => p.kPlain)), k_histogram: kHist,
    roster_k_min: Math.min(...ctx.cat.practices.filter(pr => pr.group && pr.providers.length > 1).map(pr => rosterKRule(ctx.selection.rule, sigs(pr)))),
    fallback_totals: fallbackTotals(ctx.cat.providers).totals,
    seeded_by_specialty: Object.fromEntries([...cmsProviders.reduce((m, p) => m.set(p.primary, (m.get(p.primary) || 0) + 1), new Map())].sort()),
    dentists_added: ctx.cat.providers.filter(p => p.synthetic).map(p => p.id), languages_dropped: ctx.stats.languages_dropped, languages_blocked_by_leak_check: ctx.stats.languages_blocked.map(l => l.toLowerCase()),
    redraws: {names: ctx.stats.name_redraws, practices: ctx.stats.practice_redraws, streets: ctx.stats.street_redraws, bios: ctx.stats.bio_redraws, reviews: ctx.stats.review_redraws}},
    neighborhoods_filled: data.metro.zips.filter(z => !ctx.pkg.zcta.get(z.zip).neighborhood && z.neighborhood).map(z => z.zip),
    practice_size_band_in_seed: Boolean(ctx.pkg.schema.properties.practices.items.properties.size_band),
    roles: Object.fromEntries(Object.entries(ctx.roles).map(([k, p]) => [k, p.id]).sort()),
    task1: Object.fromEntries(ctx.mandarin.map(p => [p.mandarin, p.id])), provider_page: ctx.showcase.id, ids_not_pinned: ctx.stats.pins_skipped,
    cms_counts: cmsCounts(raw, ctx.pkg.slice.id),
    providers, practices, locations
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Wording: no seed text (bios, reviews, notices ...) may share a run of 4 or more words with the reference pages.
// evidence/layout/wording-audit.py does the comparison; the captures (<raw dir>/zocdoc, local files only,
// never fetched) stay outside the repository, so without them the check is skipped with a note. Only the seed's own
// lines are counted here; the GUI's own strings are checked by the GUI's audit run.
function wordingCheck(data, events, captures, result) {
  const audit = path.join(APP_DIR, 'evidence', 'layout', 'wording-audit.py');
  if (!fs.existsSync(captures) || !fs.existsSync(audit)) { result.notes.push('reference captures not found: wording check skipped'); return; }
  const lines = new Set();
  const walk = v => {
    if (typeof v === 'string') { const t = v.replace(/\s+/g, ' ').trim(); if (t.split(' ').length >= 4) lines.add(t); }
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(data); walk(events);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visitwise-seed-wording-'));
  try {
    const file = path.join(dir, 'seed-text.txt');
    fs.writeFileSync(file, [...lines].join('\n') + '\n');
    const run = childProcess.spawnSync('python3', ['-I', audit, captures, path.join(APP_DIR, 'gui'), file], {encoding: 'utf8', maxBuffer: 64 << 20});
    if (run.error || ![0, 1].includes(run.status)) { result.notes.push('wording audit did not run (' + (run.error?.code || 'exit ' + run.status) + '): wording check skipped'); return; }
    const hits = run.stdout.split('\n').filter(l => l.trim().startsWith('rendered:seed-text.txt:'));
    result.facts.wording_lines = lines.size;
    result.facts.wording_hits = hits.length;
    for (const h of hits.slice(0, 10)) result.errors.push('wording: a seed string shares a run of 4+ words with the reference pages: ' + h.trim().slice(0, 160));
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
}

function main() {
  const argv = process.argv.slice(2), args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--check') args.check = true;
    else if (argv[i] === '--seed') args.seed = argv[++i];
    else if (argv[i] === '--raw') args.raw = argv[++i];
    else { console.error('usage: generate-seeds.cjs --seed 1 [--check] [--raw <raw dir>]'); process.exit(2); }
  }
  if (args.seed !== '1') { console.error('Only --seed 1 exists in v1.'); process.exit(2); }
  const pkg = loadPackage(), raw = loadRaw(rawDir(args));
  const files = {seed: path.join(SEED_DIR, 'seed-1.json'), events: path.join(SEED_DIR, 'seed-1.events.json'), provenance: path.join(SEED_DIR, 'seed-1.provenance.json')};
  let data, events, result, texts;
  if (raw) {
    const scanners = loadScanners(raw, pkg);
    const out = generate(pkg, raw, scanners);
    out.scanSha = scanners.dataSha;
    data = out.data; events = out.events;
    const prov = provenanceDoc(out, raw);
    texts = {seed: JSON.stringify(data), events: JSON.stringify(events, null, 2) + '\n', provenance: JSON.stringify(prov, null, 1) + '\n'};
    result = check(pkg, data, events, {ctx: out.ctx, scan: scanners.scan, isCmsStreet: scanners.isCmsStreet, files: [['seed', data], ['events', events], ['provenance', prov]]});
    if (args.check) {
      for (const k of Object.keys(files)) {
        const have = fs.existsSync(files[k]) ? fs.readFileSync(files[k], 'utf8') : null;
        if (have !== texts[k]) result.errors.push('stale: ' + path.relative(APP_DIR, files[k]) + ' differs from a fresh generation');
      }
      if (!result.errors.some(e => e.startsWith('stale:'))) committedFactsCheck(pkg, data, out.ctx, rawDir(args), result);
      else result.notes.push('committed-facts check skipped: the seed files are stale');
    }
  } else {
    if (!args.check) { console.error('The raw files (' + rawDir(args) + ') are needed to generate; --check can validate the committed seed without them.'); process.exit(2); }
    data = readJson(files.seed); events = readJson(files.events);
    result = check(pkg, data, events, null);
  }
  if (args.check) wordingCheck(data, events, path.join(rawDir(args), 'zocdoc'), result);
  const counts = Object.fromEntries(['carriers', 'plans', 'practices', 'locations', 'providers', 'templates', 'exceptions', 'reviews', 'appointments', 'fees', 'notices']
    .map(k => [k, data[k].length]));
  counts.patients = data.household.patients.length;
  const text = texts ? texts.seed : JSON.stringify(data);
  const report = {bytes: Buffer.byteLength(text), sha256: sha256(Buffer.from(text)), counts, records: plugin.records(data).length, facts: result.facts, notes: result.notes};
  console.log(JSON.stringify(report, null, 1));
  if (result.errors.length) { console.error('FAILED:\n  ' + result.errors.slice(0, 60).join('\n  ')); process.exit(1); }
  if (!args.check) {
    fs.mkdirSync(SEED_DIR, {recursive: true});
    for (const k of Object.keys(files)) fs.writeFileSync(files[k], texts[k]);
    console.error('wrote ' + Object.values(files).map(f => path.relative(APP_DIR, f)).join(', '));
  } else console.error('check passed');
}

if (require.main === module) main();
module.exports = {generate, check, loadPackage, loadRaw, loadScanners, buildKIndex, kOfKey, recordKey, buildGroupIndex, rosterK, cityOfRows, credClass, sizeBand, Rng, walkValues, CMS_SOURCE, GEN_SOURCE, K_MIN, LADDER_NAMES};
