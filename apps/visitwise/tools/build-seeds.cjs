#!/usr/bin/env node
'use strict';
// Visitwise v2 seeds: Zocdoc-listed Los Angeles County providers (the parsed captures, tools/zocdoc-parse.cjs) joined
// to the CMS Doctors and Clinicians file, split into one seed per county region, each with the synthetic office hours,
// closures, policies and the household's history around them.
//
//   node tools/build-seeds.cjs [--raw <raw>] [--zocdoc <dir>] [--dev] [--single] [--clock <ISO>] [--set-clock] [--list-rewrites] [--check]
//
//   --zocdoc         parsed records (default <raw>/visitwise-work/zocdoc). Any source the pages come from works if
//                    its parser writes the same records ("Parsed Zocdoc records" in the data-shape plan).
//   --dev            the dev seed: providers seen only on results pages are kept (discovery_only), and a ZIP centroid
//                    stands in for a missing map point. The final seeds hold only providers with a saved profile.
//   --single         everything in seed-1 (the dev seed), instead of one seed per region
//   --clock          virtual_now for this run only; default data/clock.json, the package's one clock (09:00 local on
//                    the day after the latest capture was saved; the build stops if the captures say otherwise)
//   --set-clock      move data/clock.json to the day after the latest capture, then build
//   --check          build into a temporary folder and require the committed seeds, data files and photos to be
//                    identical, and visitwise.registry.json and fixtures/clock.json to start at data/clock.json
//   --list-rewrites  write the texts that still need a rewrite to <raw>/visitwise-work/rewrite-queue.json and stop
//
// Writes seeds/seed-<n>.json, .events.json and .provenance.json, data/specialties.json, data/visit-reasons.json,
// data/regions.json and gui/public/photos/ (tools/build-photos.cjs). Reads, never writes, the raw folder except for
// the rewrite queue. No network. Node built-ins plus ImageMagick and cwebp for the photos; deterministic.
const fs = require('node:fs');
const path = require('node:path');
const common = require('../src/common.cjs');
const CMS = require('./cms-index.cjs');
const C = require('./seed-catalog.cjs');
const S = require('./seed-synthetic.cjs');
const PH = require('./build-photos.cjs');
const SP = require('./seed-parsed.cjs');

const APP_DIR = path.join(__dirname, '..');
const PRNG_SEED = 'visitwise-v2';
const MAX_BYTES = Math.floor(1.9 * 1024 * 1024);
const ACCOUNT_ID = 'acct-patient-001';
const CMS_SOURCE = 'cms-ndf-2026-12-04';
// The Zocdoc pages saved in the author's own browser session (contribution/dataset.json source).
const ZOCDOC_SOURCE = 'zocdoc-pages';
const {addDays, localIso, localToMs, wallClock, isoWeekday} = common;

// ---------------------------------------------------------------------------------------------------------------
// Regions: one seed each, in this order (seed-1 is the Westside, home 90034, as in v1).
const LIST = s => s.split(' ');
const REGIONS = [
  {id: 'westside', name: 'Westside, Los Angeles', home_zip: '90034', zips: LIST('90008 90016 90019 90024 90025 90034 90035 90036 90045 90048 90049 90056 90064 90066 90067 90069 90073 90077 90094 90095 90210 90211 90212 90230 90232 90263 90265 90272 90290 90291 90292 90293 90401 90402 90403 90404 90405')},
  {id: 'central', name: 'Central Los Angeles', home_zip: '90026', zips: LIST('90004 90005 90006 90007 90010 90012 90013 90014 90015 90017 90018 90020 90021 90022 90023 90026 90027 90028 90029 90031 90032 90033 90038 90039 90041 90042 90046 90052 90057 90063 90065 90068 90071 90079 90089')},
  {id: 'san-fernando-valley', name: 'San Fernando Valley, Glendale and Santa Clarita', home_zip: '91403', match: z => /^91[2-6]/.test(z) || ['91040', '91042', '91046'].includes(z)},
  {id: 'san-gabriel-valley', name: 'San Gabriel Valley and Pasadena', home_zip: '91106', match: z => /^91(0|1|7|8)/.test(z)},
  {id: 'south-la', name: 'South Los Angeles and Inglewood', home_zip: '90043', zips: LIST('90001 90002 90003 90011 90037 90043 90044 90047 90058 90059 90061 90062 90220 90221 90222 90262 90301 90302 90303 90304 90305')},
  {id: 'southeast', name: 'Southeast Los Angeles County', home_zip: '90640', zips: LIST('90040 90201 90240 90241 90242 90255 90270 90280 90601 90602 90603 90604 90605 90606 90638 90639 90640 90650 90660 90670 90701 90703 90706 90712 90713 90715 90716 90723')},
  {id: 'south-bay', name: 'South Bay, Long Beach and the Harbor', home_zip: '90277', match: z => /^90(2[4-7]|50|7[0-5]|8)/.test(z)},
  {id: 'antelope-valley', name: 'Antelope Valley', home_zip: '93551', match: z => /^935|^92397/.test(z)}
];
function regionTable(zcta) {
  const of = new Map();
  for (const r of REGIONS) for (const z of r.zips || []) of.set(z, r.id);
  for (const z of [...zcta.keys()].sort()) if (!of.has(z)) { const r = REGIONS.find(x => x.match && x.match(z)); if (r) of.set(z, r.id); }
  const missing = [...zcta.keys()].filter(z => !of.has(z));
  if (missing.length) throw new Error('ZIPs in no region: ' + missing.join(' '));
  return of;
}

// ---------------------------------------------------------------------------------------------------------------
function parseArgs(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (['--raw', '--zocdoc', '--clock'].includes(k)) a[k.slice(2)] = argv[++i];
    else if (['--dev', '--single', '--list-rewrites', '--quiet', '--check', '--set-clock'].includes(k)) a[k.slice(2).replace('-', '_')] = true;
    else throw new Error('unknown argument ' + k);
  }
  return a;
}
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const CLOCK_FILE = path.join(__dirname, '..', 'data', 'clock.json');
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
const pad = (n, w) => String(n).padStart(w, '0');
const clockFor = pages => {
  const last = pages.map(p => p.saved_at).filter(Boolean).sort().pop();
  return localIso(localToMs(addDays(wallClock(Date.parse(last)).date, 1), 9 * 60));
};
const strip = o => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('_')));

// The provider fields a seed holds (the schema's), in this order.
const SEED_PROVIDER_KEYS = ['id', 'zocdoc_slug', 'npi', 'first_name', 'middle_name', 'last_name', 'suffix', 'display_name', 'credential', 'credentials', 'gender',
  'specialty_ids', 'primary_specialty_id', 'specialty_label', 'telehealth', 'visit_types', 'languages', 'bio', 'photo', 'practice_id', 'location_ids', 'visit_reason_ids',
  'popular_visit_reason_ids', 'accepting_new', 'accepted_plans', 'fill_rate', 'listed_since', 'review_summary', 'highlights', 'board_certifications',
  'hospital_affiliations', 'education', 'awards', 'discovery_only', 'provenance'];
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
// Fields the seed schema may or may not take yet (BACKEND adds them): carrier-level acceptance where plan data is
// partial, and reviews whose page shows only a relative date (submitted_at null, date_label as shown).
const SEED_SCHEMA = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'schemas', 'seed.schema.json'), 'utf8'));
const PROVIDER_PROPS = SEED_SCHEMA.properties.providers.items.properties;
for (const k of ['insurance_more_count', 'accepted_carriers']) if (k in PROVIDER_PROPS) SEED_PROVIDER_KEYS.splice(SEED_PROVIDER_KEYS.indexOf('accepted_plans') + 1, 0, k);
const NULL_REVIEW_DATES = /"null"/.test(JSON.stringify(SEED_SCHEMA.properties.reviews.items.properties.submitted_at));

// The GUI base map every v2 seed is drawn on (tools/build-geo.cjs). Every office must lie inside its frame, on land
// and outside its area water, so its pin sits on the drawn map.
const BASE_MAP = 'gui/src/geo/la-county.js';
function pointIn([x, y], rings) {
  let inside = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
let baseMap = null;
function mapCheck(locations) {
  if (!baseMap) {
    const text = fs.readFileSync(path.join(APP_DIR, BASE_MAP), 'utf8').replace(/^\/\/.*\n/gm, '').replace(/^export default /m, '').replace(/;\s*$/, '');
    baseMap = JSON.parse(text);
  }
  const [x0, y0, x1, y1] = baseMap.bbox, off = [];
  for (const l of locations) {
    const p = [l.lng, l.lat];
    if (!(p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1)) off.push(l.id + ' outside the frame');
    else if (!baseMap.layers.land.some(f => pointIn(p, f.rings))) off.push(l.id + ' not on land');
    else if (baseMap.layers.water.some(f => pointIn(p, f.rings))) off.push(l.id + ' in ' + (baseMap.layers.water.find(f => pointIn(p, f.rings)).name || 'area water'));
  }
  return {off, summary: {module: BASE_MAP, offices: locations.length, on_land: locations.length - off.length}};
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (args.check) return check(argv.filter(a => a !== '--check'));
  return mainWith(args);
}
function mainWith(args) {
  // Where the package files go: the package itself, or a temporary copy for --check (args.out).
  const OUT = args.out || APP_DIR;
  const raw = path.resolve(args.raw || process.env.VISITWISE_RAW || CMS.DEFAULT_RAW);
  const zocdocDir = path.resolve(args.zocdoc || path.join(raw, 'visitwise-work', 'zocdoc'));
  const zcta = new Map(readJson(path.join(APP_DIR, 'data', 'zcta.json')).zctas.map(z => [z.zip, z]));
  const v1 = readJson(path.join(__dirname, 'v1-package-data.json'));
  const binding = readJson(path.join(APP_DIR, 'fixtures', 'binding.json'));
  const rewritesFile = path.join(raw, 'visitwise-work', 'rewrites.json');
  const rewrites = fs.existsSync(rewritesFile) ? readJson(rewritesFile) : {entries: {}};
  const geocodeFile = path.join(raw, 'visitwise-work', 'geocode-cache.json');
  const geocodes = fs.existsSync(geocodeFile) ? readJson(geocodeFile).results || {} : {};
  const cms = CMS.load(raw);
  const built = C.buildCatalog({zocdocDir, cms, zcta, rewrites, geocodes, allowZipCentroid: !!args.dev, v1Specialties: v1.specialties});
  const {catalog, report} = built;
  const log = s => { if (!args.quiet) process.stdout.write(s + '\n'); };

  if (args.list_rewrites) {
    const file = path.join(raw, 'visitwise-work', 'rewrite-queue.json');
    writeJson(file, {schema: 'visitwise.rewrite-queue.v1', note: 'Texts with no current rewrite in rewrites.json (key "<record id>|<field>"). Write each as an entry {source_sha256, text} with the same meaning in new words.',
      items: built.queue});
    log('rewrite queue: ' + built.queue.length + ' texts -> ' + file + (built.unusedRewrites.length ? ' (' + built.unusedRewrites.length + ' unused entries)' : ''));
    return 0;
  }

  // A rewrite that shares REWRITE_MAX_RUN or more words with its original stops the build (list them with --list-rewrites).
  const refused = built.rewriteOverlap.refused;
  if (refused.length) throw new Error(refused.length + ' rewrites share ' + C.REWRITE_MAX_RUN + ' or more words with their original: ' +
    refused.map(r => r.key + ' (' + r.words + ')').join(', ') + '; reword them (node tools/build-seeds.cjs --list-rewrites)');

  // The local collection for collect_stats.py (stays in the raw folder).
  const parsedCounts = SP.writeParsed(args.out ? path.join(args.out, 'parsed.jsonl') : path.join(raw, 'visitwise-work', 'parsed.jsonl'), zocdocDir, catalog);

  // Package data.
  const specialties = catalog.specialties;
  const reasons = C.packageReasons(catalog.reasons, v1.reasons, specialties);
  const reasonMap = new Map(reasons.map(r => [r.id, r]));
  const v1Map = Object.fromEntries(Object.entries(C.V1_SPECIALTY).map(([k, list]) => [k, list[0]]));
  const regionOf = regionTable(zcta);

  // Providers kept: in the final seeds only those with a saved profile.
  // The clock: data/clock.json, the package's one clock, unless --clock overrides it for this run.
  const clockDoc = readJson(CLOCK_FILE), implied = clockFor(catalog.pages);
  const latest = catalog.pages.map(p => p.saved_at).filter(Boolean).sort().pop();
  if (args.set_clock && !args.out) {
    Object.assign(clockDoc, {virtual_now: implied, latest_capture_saved_at: latest});
    writeJson(CLOCK_FILE, clockDoc);
    log('data/clock.json now ' + implied + '; set visitwise.registry.json and fixtures/clock.json initial_time to it');
  } else if (!args.clock && clockDoc.virtual_now !== implied) {
    throw new Error('data/clock.json is ' + clockDoc.virtual_now + ' but the latest capture (' + latest + ') puts the clock at ' + implied + '; run with --set-clock');
  }
  const clock = args.clock || clockDoc.virtual_now;
  const clockMs = Date.parse(clock), today = wallClock(clockMs).date;
  const left = {discovery_only: 0, no_coordinates: 0};
  const locById = new Map(catalog.locations.map(l => [l.id, l]));
  const providers = catalog.providers.filter(p => {
    if (p.discovery_only && !args.dev) { left.discovery_only++; return false; }
    if (p.location_ids.some(id => locById.get(id).lat === null)) { left.no_coordinates++; return false; }
    return true;
  });

  // Photos for every kept provider with a published portrait.
  const photoList = providers.filter(p => p._photoSource).map(p => ({zid: p.id.slice(5), file: p._photoSource.file}));
  const pages = catalog.pages.filter(p => p.kind !== 'other');
  const photos = PH.writePhotos(photoList, {zocdocDir, outDir: path.join(OUT, 'gui', 'public', 'photos'), sourceNote: 'pages saved ' + [...new Set(pages.map(p => p.saved_at.slice(0, 10)))].sort().join(', ')});
  for (const p of providers) { const ph = photos.photos.get(p.id.slice(5)); p.photo = ph ? strip(ph) : null; }

  // Group by region (the first LA County office's ZIP).
  const groups = new Map();
  for (const p of providers) {
    const zips = p.location_ids.map(id => locById.get(id).zip);
    const rid = args.single ? 'la-county' : regionOf.get(zips.find(z => regionOf.has(z)));
    if (!groups.has(rid)) groups.set(rid, []);
    groups.get(rid).push(p);
  }
  const plan = args.single ? [{id: 'la-county', name: 'Los Angeles County (dev seed)', home_zip: '90034', providers}]
    : REGIONS.filter(r => groups.has(r.id)).map(r => ({...r, providers: groups.get(r.id)}));

  const seedsDir = path.join(OUT, 'seeds');
  fs.mkdirSync(seedsDir, {recursive: true});
  for (const f of fs.readdirSync(seedsDir)) if (/^seed-\d+(\.events|\.provenance)?\.json$/.test(f)) fs.rmSync(path.join(seedsDir, f));
  const summary = [];
  plan.forEach((region, i) => {
    const n = i + 1, seedId = 'seed-' + n;
    const out = buildSeed({seedId, n, region, catalog, reasons, reasonMap, clock, clockMs, today, zcta, regionOf, binding, args, report, left});
    const text = JSON.stringify(out.data, null, 2) + '\n', bytes = Buffer.byteLength(text);
    if (bytes > MAX_BYTES) throw new Error(seedId + ' is ' + bytes + ' bytes, over ' + MAX_BYTES + ' (split its region)');
    fs.writeFileSync(path.join(seedsDir, seedId + '.json'), text);
    writeJson(path.join(seedsDir, seedId + '.events.json'), out.events);
    const {refused: _none, ...overlap} = built.rewriteOverlap;
    const onMap = mapCheck(out.data.locations);
    if (onMap.off.length) throw new Error(seedId + ': offices off the drawn base map (' + BASE_MAP + '): ' + onMap.off.join(', '));
    writeJson(path.join(seedsDir, seedId + '.provenance.json'), {...out.provenance, rewrite_check: overlap, base_map: onMap.summary, bytes});
    summary.push({seed: seedId, region: region.id, bytes, providers: out.data.providers.length, practices: out.data.practices.length, locations: out.data.locations.length,
      reviews: out.data.reviews.length, templates: out.data.templates.length, exceptions: out.data.exceptions.length, appointments: out.data.appointments.length,
      notices: out.data.notices.length, events: out.events.length, roles: Object.keys(out.provenance.household.roles).length});
  });

  writeJson(path.join(OUT, 'data', 'specialties.json'), {schema: 'visitwise.specialties.v2', source: 'zocdoc-specialty-directory-2026-12-18',
    note: 'The 72 specialties of Zocdoc\'s specialty directory: id is Zocdoc\'s URL slug, plural the directory\'s label as shown, label the singular a provider card shows. cms_pri_spec lists the CMS primary-specialty values that correspond (empty where CMS has none). aliases are search words. v1_map gives each v1 id its v2 id.',
    v1_map: v1Map, specialties});
  writeJson(path.join(OUT, 'data', 'visit-reasons.json'), {schema: 'visitwise.visit-reasons.v2',
    note: 'source "zocdoc": the label and id as shown in a saved Zocdoc profile\'s visit-reason list; specialty_ids are the specialties of the profiles that list it. source "visitwise": v1\'s own wording, kept for specialties whose saved profiles list none. new_patient_ok and video_ok are Visitwise\'s rules (Zocdoc shows neither).',
    reasons});
  writeJson(path.join(OUT, 'data', 'regions.json'), {schema: 'visitwise.regions.v1', note: 'One seed per region (tools/build-seeds.cjs). zips lists every LA County ZCTA of data/zcta.json once.',
    regions: REGIONS.map(r => ({id: r.id, name: r.name, home_zip: r.home_zip, zips: [...regionOf].filter(([, id]) => id === r.id).map(([z]) => z).sort()}))});

  log('build-seeds: clock ' + clock + (args.dev ? ' (dev)' : '') + '; ' + catalog.providers.length + ' providers in the catalogue, ' + providers.length + ' seeded' +
    (left.discovery_only ? ', ' + left.discovery_only + ' left out without a saved profile' : '') + (left.no_coordinates ? ', ' + left.no_coordinates + ' without coordinates' : ''));
  for (const s of summary) log('  ' + s.seed + ' ' + s.region + ': ' + s.bytes + ' B, ' + s.providers + ' providers, ' + s.reviews + ' reviews, ' + s.appointments + ' visits, ' + s.events + ' events, ' + s.roles + ' household roles');
  log('  photos ' + photos.photos.size + ' (' + (photos.total / 1024).toFixed(1) + ' KiB); rewrites missing ' + built.queue.length + '; joins ' + JSON.stringify(report.joins));
  log('  local collection (raw/visitwise-work/parsed.jsonl): ' + Object.entries(parsedCounts).map(([k, n]) => k + ' ' + n).join(', '));
  return 0;
}

// ---------------------------------------------------------------------------------------------------------------
function buildSeed(o) {
  const {seedId, n, region, catalog, reasons, reasonMap, clock, clockMs, today, zcta, binding, args, report, left} = o;
  const R = (...name) => new S.Rng(PRNG_SEED, ...name);
  const provs = region.providers.map(p => ({...p}));
  const locIds = new Set(provs.flatMap(p => p.location_ids));
  const locations = catalog.locations.filter(l => locIds.has(l.id));
  const pracIds = new Set(provs.map(p => p.practice_id));
  const practices = catalog.practices.filter(p => pracIds.has(p.id)).map(p => ({...p, location_ids: p.location_ids.filter(id => locIds.has(id))}));

  // Plans: the household's plan is the one most providers list; the partner's the next one of another carrier.
  const planCount = new Map();
  for (const p of provs) for (const a of p.accepted_plans) planCount.set(a.plan_id, (planCount.get(a.plan_id) || 0) + 1);
  const ranked = [...planCount].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([id]) => catalog.plans.find(x => x.id === id));
  if (!ranked.length) throw new Error(seedId + ': no provider lists a plan');
  const house = ranked[0], partner = ranked.find(x => x.carrier_id !== house.carrier_id) || house;
  const patients = S.householdPatients(binding, house.id, partner.id);
  const usedPlans = new Set([...provs.flatMap(p => p.accepted_plans.map(a => a.plan_id)), house.id, partner.id]);
  const plans = catalog.plans.filter(p => usedPlans.has(p.id));
  const carrierIds = new Set([...plans.map(p => p.carrier_id),
    ...(SEED_PROVIDER_KEYS.includes('accepted_carriers') ? provs.flatMap(p => (p.accepted_carriers || []).map(a => a.carrier_id)) : [])]);
  const carriers = catalog.carriers.filter(c => carrierIds.has(c.id));

  // The household's providers and their hours.
  const home = zcta.get(region.home_zip);
  const {intents, shift, firstUpcoming} = S.intentsFor(today);
  const year = Number(today.slice(0, 4));
  const ctx = {clock, clockMs, today, horizon: addDays(today, 365), years: [...new Set([2025, 2026, year, year + 1])].sort(),
    changeDates: ['2025-06-02', '2025-09-02', '2026-01-05', '2026-03-02', '2026-06-01'].filter(d => d < today), R, intents, reasons, reason: reasonMap, home};
  const roles = S.chooseRoles(ctx, provs, locations, patients);
  ctx.roles = roles;
  ctx.forcedHours = new Map();
  for (const [role, h] of Object.entries(S.FORCED_HOURS)) if (roles[role]) ctx.forcedHours.set(roles[role].id, {...h});
  if (roles.pcpHui) { const h = ctx.forcedHours.get(roles.pcpHui.id); h.weekdays = [...new Set([...(h.weekdays || []), isoWeekday(firstUpcoming)])].sort(); }

  // Practices: policies and intake forms (synthetic).
  const policyFromAbout = [];
  const policyDates = ['2025-03-01', '2025-06-01', '2025-09-01', '2026-01-01', '2026-04-01', '2026-07-01', '2026-09-01'].filter(d => d < today);
  for (const pr of practices) {
    const rng = R('practice', pr.id), members = provs.filter(p => p.practice_id === pr.id);
    pr.policy_versions = S.policyVersions(rng, policyDates);
    // A no-show fee the provider's About text states replaces the generated one in every version.
    const stated = members.map(p => p._policy).find(Boolean);
    if (stated) {
      for (const v of pr.policy_versions) { v.no_show_fee_cents = stated.no_show_fee_cents; v.late_cancel_fee_cents = Math.min(v.late_cancel_fee_cents, stated.no_show_fee_cents); }
      policyFromAbout.push({practice_id: pr.id, provider_id: members.find(p => p._policy).id, no_show_fee_cents: stated.no_show_fee_cents});
    }
    pr.intake_questions = S.intakeQuestions(rng, new Set(members.flatMap(p => p.specialty_ids)), new Set(members.map(p => p.primary_specialty_id)));
  }
  // The first upcoming visit falls inside its practice's cancellation window.
  if (roles.pcpHui) {
    const pr = practices.find(x => x.id === roles.pcpHui.practice_id), hours = (localToMs(firstUpcoming, 8 * 60 + 30) - clockMs) / 3600000;
    const v = pr.policy_versions[pr.policy_versions.length - 1];
    if (v.cancel_window_hours < hours) v.cancel_window_hours = [24, 48, 72].find(h => h > hours) || 72;
  }

  // Hours and the fill rate.
  let templates = [];
  const fills = {};
  for (const p of provs) {
    const t = S.templatesFor(ctx, p), f = S.fillRateFor(ctx, p, t);
    p.fill_rate = f.fill; fills[p.id] = f;
    templates.push(...t);
  }
  templates = templates.map((t, i) => ({id: 'tpl-' + pad(i + 1, 4), ...t}));

  // Seed records: the public part plus the synthetic fields, with each record's label.
  const providerRecs = provs.map(p => {
    const real = SEED_PROVIDER_KEYS.filter(k => !['id', 'fill_rate', 'bio', 'provenance', 'discovery_only'].includes(k) && !p._fields.includes(k) && p[k] !== undefined);
    return pick({...p, provenance: {label: 'mixed', source_id: ZOCDOC_SOURCE, fields_real: real}}, SEED_PROVIDER_KEYS);
  });
  const practiceRecs = practices.map(pr => {
    const r = {id: pr.id, name: pr.name, mark: pr.mark, location_ids: pr.location_ids, phone: pr.phone, cms_group_name: pr.cms_group_name, org_pac_id: pr.org_pac_id,
      policy_versions: pr.policy_versions, intake_questions: pr.intake_questions,
      provenance: {label: 'mixed', source_id: pr.cms_group_name ? CMS_SOURCE : ZOCDOC_SOURCE,
        fields_real: ['name', 'location_ids', 'phone', 'cms_group_name', 'org_pac_id', 'size_band'].filter(k => pr[k] !== null && pr[k] !== undefined)}};
    if (pr.size_band) r.size_band = pr.size_band;
    return r;
  });
  const locationRecs = locations.map(l => {
    const r = {id: l.id, practice_id: l.practice_id};
    if (l.name) r.name = l.name;
    Object.assign(r, {street: l.street, suite: l.suite, city: l.city, state: 'CA', zip: l.zip, lat: l.lat, lng: l.lng, phone: l.phone});
    const centroid = l.coord_source === 'zip-centroid';
    if (l.coord_source && !centroid) r.coord_source = l.coord_source;
    r.provenance = centroid ? {label: 'mixed', source_id: ZOCDOC_SOURCE, fields_real: ['practice_id', 'name', 'street', 'suite', 'city', 'state', 'zip', 'phone']}
      : {label: 'real', source_id: ZOCDOC_SOURCE};
    return r;
  });
  const provIds = new Set(provs.map(p => p.id));
  const allReviews = catalog.reviews.filter(r => provIds.has(r.provider_id));
  // A relative date ("More than 1 year ago") has no published day; such reviews wait until the schema takes a null date.
  const reviewRecs = allReviews.filter(r => (r.submitted_at || NULL_REVIEW_DATES) && r.text && r.ratings.overall).map(r => ({id: r.id, provider_id: r.provider_id, author_label: r.author_label,
    verified: r.verified, submitted_at: r.submitted_at, date_label: r.date_label, ratings: r.ratings, text: r.text, visit_type: r.visit_type,
    provenance: {label: 'mixed', source_id: ZOCDOC_SOURCE, fields_real: ['provider_id', 'author_label', 'verified', 'submitted_at', 'date_label', 'ratings', 'visit_type']}}));
  const zipRec = z => ({zip: z.zip, city: z.city || 'Los Angeles', neighborhood: z.neighborhood || null, lat: z.lat, lng: z.lng});
  const zips = [...zcta.values()].filter(z => args.single || o.regionOf.get(z.zip) === region.id || z.zip === region.home_zip).map(zipRec);
  for (const l of locations) if (!zips.some(z => z.zip === l.zip) && zcta.get(l.zip)) zips.push(zipRec(zcta.get(l.zip)));
  zips.sort((a, b) => (a.zip < b.zip ? -1 : 1));
  const metro = {id: region.id.startsWith('la-') ? region.id : 'la-' + region.id, name: region.name, time_zone: 'America/Los_Angeles', center: {lat: home.lat, lng: home.lng}, home_zip: region.home_zip, zips,
    region_id: region.id, cities: [...new Set(locations.filter(l => l._in_county).map(l => l.city))].sort()};
  const data = {schema: 'visitwise.seed.v2', seed_id: seedId, account_id: ACCOUNT_ID, virtual_now: clock, metro, carriers: carriers.map(c => ({...c})), plans: plans.map(p => ({...p})),
    practices: practiceRecs, locations: locationRecs, providers: providerRecs, templates, exceptions: [], reviews: reviewRecs,
    household: {account_holder_person_id: S.HOLDER, patients, saved_provider_ids: []}, appointments: [], fees: [], notices: [], holds: [], slot_overrides: []};
  // The household's visits, then closures that keep every visit day open.
  const recRoles = Object.fromEntries(Object.entries(roles).map(([k, v]) => [k, data.providers.find(p => p.id === v.id)]));
  const booked = S.buildAppointments(ctx, data, recRoles);
  const keep = new Map();
  for (const a of booked.appointments) {
    if (!keep.has(a.provider_id)) keep.set(a.provider_id, new Set());
    if (a.status !== 'cancelled_by_practice') keep.get(a.provider_id).add(common.localDateOf(a.start));
  }
  const exceptions = [];
  for (const p of provs) exceptions.push(...S.exceptionsFor(ctx, p, templates.filter(t => t.provider_id === p.id), keep.get(p.id) || new Set(), booked.closures.filter(c => c.provider_id === p.id)));
  exceptions.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.provider_id < b.provider_id ? -1 : a.provider_id > b.provider_id ? 1 : 0));
  data.exceptions = exceptions.map((e, i) => ({id: 'exc-' + pad(i + 1, 5), ...e}));
  data.appointments = booked.appointments.map(a => { const {_policy, _endMin, ...rest} = a; return rest; });
  data.fees = booked.fees;
  data.notices = S.buildNotices(ctx, data);
  data.counters = {hold: 0, appointment: data.appointments.length, notice: data.notices.length, fee: data.fees.length};
  // Saved providers: the household's own plus the nearest other provider.
  const saved = ['pedA', 'pcpHui', 'dermHui', 'dentist', 'allergist'].filter(r => roles[r]).map(r => roles[r].id);
  const locs = new Map(locationRecs.map(l => [l.id, l]));
  const extra = data.providers.filter(p => !Object.values(roles).some(r => r.id === p.id))
    .map(p => ({p, miles: S.haversine(home, locs.get(p.location_ids[0]))})).sort((a, b) => a.miles - b.miles || (a.p.id < b.p.id ? -1 : 1))[0];
  if (extra) saved.push(extra.p.id);
  data.household.saved_provider_ids = saved;
  const ev = S.buildEvents(ctx, data, n);

  const provenance = {
    schema: 'visitwise.provenance.v2', seed: seedId, generator: 'tools/build-seeds.cjs', prng_seed: PRNG_SEED, dev: !!args.dev,
    clock: {virtual_now: clock, reason: args.clock ? 'set with --clock for this build' : readJson(CLOCK_FILE).reason, file: 'data/clock.json'},
    region: {id: region.id, name: region.name, home_zip: region.home_zip, rule: args.single ? 'dev seed: every seeded provider' : 'providers whose first Los Angeles County office is in the region (data/regions.json)'},
    inputs: {zocdoc_pages: catalog.pages.map(p => ({file: p.file, kind: p.kind, sha256: p.sha256, saved_at: p.saved_at})), cms: CMS_SOURCE},
    joins: report.joins, merged: report.merged, excluded: report.excluded, gender_checks: report.gender_checks,
    // Providers of the whole catalogue left out before the split into regions.
    left_out: {discovery_only: left.discovery_only, no_coordinates: left.no_coordinates},
    household: {house_plan: house.id, partner_plan: partner.id, roles: Object.fromEntries(Object.entries(roles).map(([k, v]) => [k, v.id])),
      roles_missing: Object.keys(S.ROLES).filter(r => !roles[r]), intents_dropped: booked.dropped, intents_shift_days: shift, first_upcoming: firstUpcoming},
    events_missing: ev.missing, plan_dropped: ev.plan_dropped, policy_from_about: policyFromAbout,
    reviews: {on_pages: allReviews.length, stored: reviewRecs.length, without_a_published_day: allReviews.filter(r => !r.submitted_at).length,
      without_rewrite: allReviews.filter(r => !r.text).length},
    practices: Object.fromEntries(practices.map(pr => [pr.id, {name_basis: pr.name_basis, zocdoc_practice_id: pr.zocdoc_practice_id,
      sources: [...new Set(provs.filter(p => p.practice_id === pr.id).map(p => p._sources[0]))]}])),
    locations: Object.fromEntries(locations.map(l => [l.id, {coord_source: l.coord_source, phone_source: l._phone_source || null, in_la_county: l._in_county,
      sources: [...new Set(provs.filter(p => p.location_ids.includes(l.id)).map(p => p._sources[0]))]}])),
    providers: Object.fromEntries(provs.map(p => [p.id, {sources: p._sources, cms: p._cms, discovery_only: p.discovery_only,
      plans: {complete: p.plans_complete, partial: !p.plans_complete, plans_listed: p.accepted_plans.map(a => a.plan_id), carriers_shown: p._carriers_shown,
        more_count_shown: p._more_count_shown, carrier_line_in_seed: p.accepted_carriers !== undefined},
      fill_rate: fills[p.id], bio: p.bio ? 'rewritten' : null, photo: p._photoSource ? {role: p._photoSource.role, source_url: p._photoSource.source_url, sha256: p._photoSource.sha256} : null,
      fields_not_from_zocdoc: p._fields}]))
  };
  return {data, events: ev.events, provenance};
}

// --check: the same build into a temporary folder, compared file by file with the package.
function check(argv) {
  const os = require('node:os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'visitwise-build-check-'));
  const fails = [];
  try {
    for (const d of ['seeds', 'data', path.join('gui', 'public', 'photos')]) fs.mkdirSync(path.join(tmp, d), {recursive: true});
    const args = {...parseArgs(argv), out: tmp, quiet: true};
    delete args.set_clock;
    mainWith(args);
    const list = (root, rel, re) => fs.existsSync(path.join(root, rel)) ? fs.readdirSync(path.join(root, rel)).filter(f => re.test(f)).map(f => path.join(rel, f)) : [];
    const sets = [['seeds', /^seed-\d+(\.events|\.provenance)?\.json$/], ['data', /^(specialties|visit-reasons|regions)\.json$/], [path.join('gui', 'public', 'photos'), /^(z\d+\.webp|NOTICE\.md)$/]];
    for (const [rel, re] of sets) {
      const want = list(tmp, rel, re), have = list(APP_DIR, rel, re);
      for (const f of want) if (!have.includes(f)) fails.push(f + ' is missing');
      for (const f of have) if (!want.includes(f)) fails.push(f + ' is not built any more');
      for (const f of want) if (have.includes(f) && !fs.readFileSync(path.join(tmp, f)).equals(fs.readFileSync(path.join(APP_DIR, f)))) fails.push(f + ' differs from a fresh build');
    }
    // One clock: the registry and the fixture start where data/clock.json says.
    const clock = readJson(CLOCK_FILE).virtual_now;
    const registry = path.join(APP_DIR, '..', '..', 'visitwise.registry.json');
    for (const [name, file] of [['visitwise.registry.json', registry], ['fixtures/clock.json', path.join(APP_DIR, 'fixtures', 'clock.json')]]) {
      const t = fs.existsSync(file) ? readJson(file).initial_time : null;
      if (t !== clock) fails.push(name + ' initial_time is ' + t + ', not data/clock.json ' + clock);
    }
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
  for (const f of fails) process.stderr.write('FAIL: ' + f + '\n');
  process.stdout.write('build-seeds --check: ' + (fails.length ? fails.length + ' problem' + (fails.length === 1 ? '' : 's') : 'seeds, data files and photos are current; the clock is one') + '\n');
  return fails.length ? 1 : 0;
}

module.exports = {main, REGIONS, regionTable};
if (require.main === module) {
  try { process.exitCode = main(); } catch (e) { process.stderr.write('build-seeds: ' + (e.stack || e.message) + '\n'); process.exitCode = 2; }
}
