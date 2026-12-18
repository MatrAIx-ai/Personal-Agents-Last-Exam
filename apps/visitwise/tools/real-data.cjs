#!/usr/bin/env node
'use strict';
// Real-data evidence for Visitwise in the env-real-data format (skills/env/skills/env-real-data), and the
// package's contribution/dataset.json.
//
//   node tools/real-data.cjs [--raw <raw>] [--examples N]   write the evidence, then run the skill's check
//   node tools/real-data.cjs --check [--examples N]          require every written file to be current and the check to pass
//
// Writes:
//   contribution/dataset.json           every source once (CMS current release and archives, Census, the seed
//                                       generator, the hand-authored banks, the smoke fixture). Its record count
//                                       stays the smoke fixture's (fixtures/minimal.json, which Core loads with
//                                       it); seed-1 is loaded with this file re-scoped to it (tools/coverage.cjs).
//   evidence/data/labels.json           one label per seed-1 record ID
//   evidence/data/real-data.json        the manifest; local_collection, local_distributions and leak_scan are
//                                       left to the skill's collect_stats.py and kept as it wrote them
//   evidence/data/record-kinds.md       the record-kinds table and the notes the skill asks for
//   evidence/data/real-data-report.md, real-data-report.html   the output of check_real_data.py
// With --raw (the contributor's raw folder, kept outside the repository: raw/cms with the CMS file and DATA's
// parsed.jsonl), it first checks the SHA-256 of the CMS file every real-derived label names, then runs
// collect_stats.py --write on raw/cms (slow: it searches about 137,000 non-public CMS values through every string
// of the seed). The Python scripts run with -I (isolated); only the skill's scripts directory is put on sys.path.
//
// Per-record facts come from seeds/seed-1.json and its sidecar seeds/seed-1.provenance.json (written by
// tools/generate-seeds.cjs; it holds no CMS identifier). Node built-ins only, deterministic.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawnSync} = require('node:child_process');

const APP_DIR = path.join(__dirname, '..');
const REPO = path.join(APP_DIR, '..', '..');
const APP_REL = 'apps/visitwise';
const SKILL = path.join(REPO, 'skills', 'env', 'skills', 'env-real-data', 'scripts');
const SEED = 'seeds/seed-1.json';
const SIDECAR = 'seeds/seed-1.provenance.json';
const ZONE = 'America/Los_Angeles';
const CLOCK = require('../fixtures/clock.json').initial_time;
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const readText = rel => fs.readFileSync(path.join(APP_DIR, rel), 'utf8');
const fmt = n => Number(n).toLocaleString('en-US');

// The CMS file every real-derived record was read from (relative to raw/cms, as in DATA's parsed.jsonl), with
// the size and SHA-256 recorded in data/PROVENANCE.md. --raw re-hashes it.
const CMS = {source_id: 'cms-ndf-2026-12-04', page: '2026-12-04/DAC_NationalDownloadableFile.csv', bytes: 908990004,
  sha256: '5069ba74f0926e08f838a363a8503db9e9c3ad6466d70484ea01285364914015', collected_at: '2026-12-18T09:40:34Z'};
// Retrieval times: the Date header saved with each download (raw/cms/*.headers.txt, raw/census/*.headers.txt).
const ARCHIVES = {source_id: 'cms-ndf-archives', collected_at: '2026-12-18T09:43:31Z',
  releases: [['2025-01-16', '21e897626b15f137c8d46972b84faf3de22e7828835cde291a371e60a7b5e00f'], ['2025-04-17', '670d258c255ff191b0b2590553c7fa4e5d20245ae47303bc210c7476d0ad12a4'],
    ['2025-07-30', '1f3bb48f6969bdef507d767e45378686447c37e957c79bd12e819f1f600b738c'], ['2025-10-23', 'cec3d43eebefe4cd76172d1a9dfd4f0486ac96e6575ef2d3477a3be2e2f14351'],
    ['2026-01-28', '44e64cf64e375c3435d603e67f0d8871b878dcb5026d7a0d39037855b5fad36c'], ['2026-04-09', '7007091562bae1b37acdb16e0594a532b59f3453e0a9c8fad3c36024ca6ec32c'],
    ['2026-07-09', 'd562c379d817730c1f5d496711059d3d086cd127a99d97693996b3ea04567334'], ['2026-10-15', '07e43826616f02629b6a644c1eb5e75512c8efd644599bf68910d40174a8a51c']]};
const CENSUS = {source_id: 'census-tiger-gazetteer-2026', collected_at: '2026-12-18T09:43:05Z'};
const TOU = 'Zocdoc publishes this kind, but its Terms of Use (sections 7.2, 11 and 12) forbid collecting it and Zocdoc was used as a layout reference only, so nothing was collected from it';

// ---------------------------------------------------------------------------------------------------
// Seed-1 against the counts of the approved proposal (proposals/environment/visitwise.md, "Synthetic data and
// assets"). Used by contribution/dataset.json's description and by evidence/coverage/seed-1.md.
const CAP = 2 * 1024 * 1024;
function planCounts(seed) {
  const bytes = Buffer.byteLength(JSON.stringify(seed));
  const peds = seed.providers.filter(p => p.primary_specialty_id === 'pediatrics').length;
  const invented = seed.providers.filter(p => p.provenance?.label === 'synthetic').length;
  const specialties = new Set(seed.providers.map(p => p.primary_specialty_id)).size;
  const spread = 'Under the revised real-data scope each provider is one real CMS clinician in one real CMS group, and k >= 3 with the roster rule ' +
    '(a group of 4 or more is never shown in full at a ZIP; providers per practice capped by size band) keeps few providers per group, so they spread over more real groups and addresses';
  return [
    {item: 'Providers', plan: 'about 140', seed: fmt(seed.providers.length) + ' (' + fmt(seed.providers.length - invented) + ' CMS-derived, ' + invented + ' invented)',
      reason: 'The search needs at least 5 providers in every one of the ' + specialties + ' specialty filters (most specialties take 9, so the plan, language and availability filters have providers left to narrow) and ' + peds +
        ' pediatricians so the 90034 results page with the household plan shows 25 to 45.'},
    {item: 'Practices', plan: '55', seed: fmt(seed.practices.length), reason: spread + '.'},
    {item: 'Locations', plan: '65', seed: fmt(seed.locations.length), reason: 'Each is a real address of its CMS group (ZIP and mailing city kept, street moved), at most 2 per provider and 5 per practice; more groups bring more addresses.'},
    {item: 'Carriers and plans', plan: '12 and 36', seed: seed.carriers.length + ' and ' + seed.plans.length, reason: 'As planned.'},
    {item: 'Dated verified reviews', plan: 'about 1,200', seed: fmt(seed.reviews.length), reason: 'As planned.'},
    {item: 'Household appointments', plan: '60 to 80', seed: fmt(seed.appointments.length), reason: 'As planned.'},
    {item: 'Seed size', plan: 'under the 2 MiB cap (about 1.5 MiB)', seed: fmt(bytes) + ' bytes (' + (bytes / 1048576).toFixed(2) + ' MiB)', reason: bytes < CAP ? 'Cap met.' : 'OVER THE CAP.'}
  ];
}

// ---------------------------------------------------------------------------------------------------
// contribution/dataset.json
function datasetDoc(seed, side) {
  const plugin = require('../plugin.cjs');
  const minimal = JSON.parse(readText('fixtures/minimal.json'));
  const seedRecords = plugin.records(seed).length;
  const counts = Object.entries(seedKindCounts(seed)).map(([k, n]) => fmt(n) + ' ' + k.replace('_', ' ')).join(', ');
  return {
    schema_version: 'pale.dataset.v1',
    dataset_id: 'visitwise-minimal',
    version: '1.0.0',
    description: 'Visitwise package dataset. Its records are the smoke fixture fixtures/minimal.json (' + plugin.records(minimal).length +
      ' hand-authored records, source fixture-authored), which Core loads with this file. The evaluation seed is seeds/seed-1.json (' +
      fmt(seedRecords) + ' records: ' + counts + '), generated by tools/generate-seeds.cjs from the CMS Doctors and Clinicians file; ' +
      'its load bundle is this file re-scoped to the seed (dataset_id visitwise-seed-1, record sources cms-ndf-2026-12-04, cms-ndf-archives, ' +
      'census-tiger-gazetteer-2026, seed-generator and visitwise-authored, expected_counts.records ' + fmt(seedRecords) + '; tools/coverage.cjs). ' +
      'Providers, practices and locations are CMS-derived with invented names and moved street addresses; reviews, hours, insurance plans and the household are synthetic. ' +
      'Labels per record: apps/visitwise/evidence/data/labels.json. Counts against the approved plan (plan / seed-1): ' +
      planCounts(seed).map(r => r.item.toLowerCase() + ' ' + r.plan + ' / ' + r.seed).join('; ') + '. Why more providers, practices and locations. ' +
      planCounts(seed).filter(r => r.reason !== 'As planned.' && r.reason !== 'Cap met.').map(r => r.item + ': ' + r.reason).join(' ') +
      ' The table is in apps/visitwise/evidence/coverage/seed-1.md.',
    record_source_ids: ['fixture-authored'],
    sources: [
      {source_id: CMS.source_id, kind: 'collected',
        description: 'CMS Doctors and Clinicians National Downloadable File, release 2026-12-04 (Provider Data Catalog dataset mj5m-pzi6), ' +
          fmt(CMS.bytes) + ' bytes, SHA-256 ' + CMS.sha256 + '. Used: the Los Angeles County rows\' specialties, credential, gender, graduation year ' +
          '(as a band), telehealth flag, ZIP and mailing city, group membership and group size (as a band, not shown). Names, NPIs, PAC and ' +
          'enrollment IDs, medical schools, group names, streets and phones are never copied. CMS does not endorse Visitwise.',
        uri: 'https://data.cms.gov/provider-data/dataset/mj5m-pzi6',
        license: 'Public domain (U.S. Government work); CMS credited as the source; no endorsement implied', usage: 'permitted',
        collection: {method: 'Official CSV download (URL from the Provider Data Catalog metastore API), parsed at build time by tools/build-cms.cjs', collected_at: CMS.collected_at},
        generation: null},
      {source_id: ARCHIVES.source_id, kind: 'collected',
        description: 'Eight archived quarterly releases of the same file (' + ARCHIVES.releases.map(r => r[0]).join(', ') + '; SHA-256 in data/PROVENANCE.md). ' +
          'Used only for the first release in which each seeded clinician appears in Los Angeles County, which dates the provider\'s listed_since; ' +
          'nothing else is taken from them.',
        uri: 'https://data.cms.gov/provider-data/api/1/archive/aggregate/theme/doctors-clinicians/relative',
        license: 'Public domain (U.S. Government work); CMS credited as the source; no endorsement implied', usage: 'permitted',
        collection: {method: 'Official archive zips (dataset-archives/theme/doctors-clinicians/doctors-clinicians_<date>.zip), read by tools/build-cms.cjs', collected_at: ARCHIVES.collected_at},
        generation: null},
      {source_id: CENSUS.source_id, kind: 'collected',
        description: 'U.S. Census Bureau TIGER/Line Shapefiles 2026 (ZCTA, county, area water, roads), 2026 Gazetteer files and the 2020 ZCTA relationship files ' +
          '(URLs and SHA-256 in data/PROVENANCE.md). Used for the ZIP centroids, city names and polygons in the seed\'s metro table, and to place every location ' +
          'inside its ZIP, on land.',
        uri: 'https://www2.census.gov/geo/tiger/TIGER2026/', license: 'Public domain (U.S. Government work); TIGER/Line terms, Technical Documentation chapter 1',
        usage: 'permitted', collection: {method: 'Official downloads, read by tools/build-geo.cjs', collected_at: CENSUS.collected_at}, generation: null},
      {source_id: 'seed-generator', kind: 'synthetic',
        description: 'tools/generate-seeds.cjs: deterministic generator (mulberry32 PRNG). Chooses the CMS-derived providers (k >= 3 on the shown fields across ' +
          'Los Angeles County), invents their names, bios, practices\' names, streets, phones and policies, and generates hours, closures, insurance plans ' +
          'and their acceptance, reviews, and the household with its visits, fees and notices.',
        uri: null, license: 'CC0-1.0', usage: 'permitted', collection: null,
        generation: {method: 'deterministic seeded generator', tool: 'apps/visitwise/tools/generate-seeds.cjs', tool_version: side.generator.split(' ').pop(), seed: side.prng_seed,
          parameters: {seed: 1, slice: 'la-westside', home_zip: '90034', virtual_now: CLOCK, history: '2025-01-01..2026-12-31', k_min: side.selection.k_min,
            max_bytes: 1992294, inputs: 'DATA\'s de-identified rows (raw/visitwise-work/providers.deid.jsonl, sha256 ' + side.inputs.deid_sha256 + ')'}}},
      {source_id: 'visitwise-authored', kind: 'synthetic',
        description: 'Hand-authored banks the generator draws from, in our own words: tools/seed-people.cjs (first names and surnames by origin, languages) and ' +
          'tools/seed-text.cjs (invented street names, practice-name parts, bio and review phrases, intake questions, notice templates, and the ZIP to ' +
          'neighbourhood table for ZIPs where Census names no neighbourhood). No word is taken from the CMS file or from Zocdoc.',
        uri: null, license: 'CC0-1.0', usage: 'permitted', collection: null,
        generation: {method: 'manual', tool: 'apps/visitwise/tools/seed-people.cjs and tools/seed-text.cjs', tool_version: '1.0.0', seed: null, parameters: {}}},
      {source_id: 'fixture-authored', kind: 'synthetic', description: 'Hand-authored smoke fixture fixtures/minimal.json: fictional providers, practices, plans and one household. No real person.',
        uri: null, license: 'CC0-1.0', usage: 'permitted', collection: null,
        generation: {method: 'manual', tool: 'fixture authoring (apps/visitwise/fixtures/minimal.json)', tool_version: '1.0.0', seed: null, parameters: {}}}
    ],
    transformations: [
      'tools/build-cms.cjs: CMS rows in the 295 Los Angeles County ZCTAs, de-identified (identifiers dropped, keys hashed under a local salt); first release seen from the archives.',
      'tools/generate-seeds.cjs --seed 1: slice la-westside (28 ZIPs around 90034); providers stratified by primary specialty; shown fields generalised until k >= 3 across the county (secondary specialties hidden, then a ten-year band, then no band); no real group roster reproduced.',
      'Names, bios, practice names, streets, suites, coordinates (inside the ZIP, on land) and 555-01xx phones invented; location city = the CMS mailing city; neighbourhood from Census or the hand-authored table.',
      'listed_since: a date between the release before and the release in which the clinician is first seen; clinicians already present in January 2025 get a filled earlier date.',
      'Reviews, hours, closures, insurance plans and acceptance, and the household (4 people, 77 visits, fees, notices) generated; leak-checked against the CMS file (tools/leak-check.cjs and the collect_stats.py rule) with zero hits.'
    ],
    expected_counts: {records: plugin.records(minimal).length, assets: 0},
    quality_policy: {duplicate_records: 'allow', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and reuse permissions.'}
  };
}
function seedKindCounts(seed) {
  return {carriers: seed.carriers.length, plans: seed.plans.length, practices: seed.practices.length, locations: seed.locations.length, providers: seed.providers.length,
    templates: seed.templates.length, exceptions: seed.exceptions.length, reviews: seed.reviews.length, patients: seed.household.patients.length,
    appointments: seed.appointments.length, fees: seed.fees.length, notices: seed.notices.length};
}

// ---------------------------------------------------------------------------------------------------
// Record kinds (real-data.json `kinds`). The three CMS-derived kinds use the parsed.jsonl kind names.
const PRIVATE = 'the household\'s own records (the Lin family of fixtures/binding.json); Zocdoc never publishes them, so all are generated by tools/generate-seeds.cjs';
const KINDS = [
  {kind: 'providers', path: 'providers', id_field: 'id', date_field: 'listed_since', public: true, catalogue: true, time_sensitive: true,
    filters: ['primary_specialty_id', 'gender', 'telehealth'], distribution_fields: ['primary_specialty_id', 'gender', 'telehealth'],
    text_fields: ['bio'], text_policy: 'rewritten', people_fields: ['first_name', 'last_name', 'display_name'], people: 'invented', picture_fields: [],
    public_fields: [], identifying_fields: ['npi', 'ind_pac_id', 'full_name', 'address_line_1', 'phone']},
  {kind: 'practices', path: 'practices', id_field: 'id', date_field: null, public: true, time_sensitive: false,
    text_fields: [], text_policy: 'rewritten', picture_fields: ['mark'], public_fields: [], identifying_fields: ['org_pac_id', 'practice_name']},
  {kind: 'locations', path: 'locations', id_field: 'id', date_field: null, public: true, time_sensitive: true,
    public_fields: [], identifying_fields: ['address_line_1', 'phones']},
  {kind: 'carriers', path: 'carriers', id_field: 'id', date_field: null, public: false, published_by_product: true,
    reason: 'insurance carriers are public, but Visitwise invents its 12 carriers so that no real insurer\'s network is misstated; ' + TOU + ' (generated by tools/generate-seeds.cjs)'},
  {kind: 'plans', path: 'plans', id_field: 'id', date_field: null, public: false, published_by_product: true,
    reason: 'the 36 plans belong to the invented carriers; which plans a provider accepts, and when, is generated (CMS publishes no network data); ' + TOU},
  {kind: 'templates', path: 'templates', id_field: 'id', date_field: null, public: false, published_by_product: true,
    reason: 'weekly hours behind the open slots; ' + TOU + ', and CMS publishes no hours, so they are generated by specialty (clinic days, slot lengths, Saturdays, video blocks)'},
  {kind: 'exceptions', path: 'exceptions', id_field: 'id', date_field: 'date', public: false, published_by_product: true,
    reason: 'closures and extra hours (holidays, vacations, conferences, flu clinics); ' + TOU + '; generated'},
  {kind: 'reviews', path: 'reviews', id_field: 'id', date_field: 'submitted_at', public: false, published_by_product: true,
    text_fields: ['text'], text_policy: 'rewritten', people_fields: ['author_label'], people: 'invented',
    reason: 'patients\' reviews and ratings; ' + TOU + '; generated in our own words with invented initials (each provider\'s all-time rating summary is part of the provider record and generated too)'},
  {kind: 'patients', path: 'household.patients', id_field: 'id', date_field: null, public: false, people_fields: ['first_name', 'last_name'], people: 'invented',
    reason: 'the household\'s four people and their coverages; ' + PRIVATE},
  {kind: 'appointments', path: 'appointments', id_field: 'id', date_field: 'start', public: false, reason: 'the household\'s visits with their history and intake answers; ' + PRIVATE},
  {kind: 'fees', path: 'fees', id_field: 'id', date_field: 'created_at', public: false, reason: 'late-cancel and no-show fees on the household\'s visits; ' + PRIVATE},
  {kind: 'notices', path: 'notices', id_field: 'id', date_field: 'created_at', public: false, reason: 'confirmations, reminders and practice messages sent to the household; ' + PRIVATE},
  {kind: 'holds', path: 'holds', id_field: 'id', date_field: null, public: false, reason: 'slot holds are run state, made by the agent at run time; empty in the seed'},
  {kind: 'slot_overrides', path: 'slot_overrides', id_field: 'slot_id', date_field: null, public: false, reason: 'slot overrides arrive as Infra events (seeds/seed-1.events.json) at run time; empty in the seed'}
];

// ---------------------------------------------------------------------------------------------------
// Labels.
const CMS_LABEL = {source_id: CMS.source_id, collected_at: CMS.collected_at, page: CMS.page, page_sha256: CMS.sha256};
const PROVIDER_INVENTED = ['first_name', 'last_name', 'display_name', 'bio', 'languages', 'visit_reason_ids', 'accepting_new', 'accepted_plans', 'fill_rate', 'review_summary'];
function providerLabel(p, s) {
  if (s.label === 'synthetic') return {label: 'synthetic', reason: s.reason + '; placed in a real slice ZIP with generated hours, plans and reviews'};
  const fields = [...PROVIDER_INVENTED], notes = [];
  if (/primary specialty only/.test(s.fallback)) { fields.push('specialty_ids'); notes.push('secondary specialties not shown'); }
  if (/ten-year band/.test(s.fallback)) { fields.push('grad_year_band'); notes.push('graduation band widened to ten years'); }
  if (/no band/.test(s.fallback)) { fields.push('grad_year_band'); notes.push('graduation band not shown'); }
  if (p.primary_specialty_id === 'psychology') { fields.push('credential'); notes.push('PhD or PsyD chosen (CMS gives only "clinical psychologist")'); }
  if (s.listed_since_basis === 'filled') fields.push('listed_since');
  const label = {label: 'mixed', ...CMS_LABEL, fields,
    reason: 'CMS clinician row: specialty, credential, gender, graduation band, telehealth, ZIP, group and address links kept; name, bio, languages and booking facts invented' +
      (notes.length ? '; for k >= 3 across Los Angeles County: ' + notes.join(', ') : '') + ' (k = ' + s.k + ')'};
  label.listed_since_basis = s.listed_since_basis === 'filled'
    ? 'filled: the clinician is in the first archived release (2025-01-16), so the date before 2025 is generated'
    : 'CMS: between the release before and the release in which the clinician is first seen (' + s.first_seen_release + ')';
  if (s.listed_since_basis === 'filled') label.based_on = 'clinician present in the CMS release of 2025-01-16 (the first archived), date drawn from the graduation band';
  return label;
}
function practiceLabel(pr, s) {
  if (s.label === 'synthetic') return {label: 'synthetic', reason: 'invented practice of an invented dentist'};
  return {label: 'mixed', ...CMS_LABEL, fields: ['name', 'mark', 'phone', 'policy_versions', 'intake_questions'],
    reason: 'CMS group: membership and addresses kept (a subset of the roster; size shown only as a band ' + s.size_band + '); name, mark, phone, policies and intake questions invented'};
}
function locationLabel(l, s) {
  if (s.label === 'synthetic') return {label: 'synthetic', reason: 'invented address of an invented dentist\'s practice, in a real slice ZIP'};
  return {label: 'mixed', ...CMS_LABEL, fields: ['street', 'suite', 'lat', 'lng', 'phone'],
    reason: 'CMS address: ZIP, mailing city and state kept; street, suite and 555-01xx phone invented; the point is placed inside the ZIP\'s Census polygon, on land'};
}
function labelsFor(seed, side) {
  const labels = {};
  const put = (id, l) => { if (labels[id]) throw new Error('Duplicate record ID across kinds: ' + id); labels[id] = l; };
  for (const p of seed.providers) put(p.id, providerLabel(p, side.providers[p.id]));
  for (const pr of seed.practices) put(pr.id, practiceLabel(pr, side.practices[pr.id]));
  for (const l of seed.locations) put(l.id, locationLabel(l, side.locations[l.id]));
  for (const k of KINDS.slice(3)) {
    const rows = k.path.split('.').reduce((o, x) => o[x], seed);
    for (const r of rows) put(String(r[k.id_field]), {label: 'synthetic'});
  }
  return labels;
}
const labelText = labels => '{\n' + Object.entries(labels).map(([id, l]) => JSON.stringify(id) + ': ' + JSON.stringify(l)).join(',\n') + '\n}\n';

// ---------------------------------------------------------------------------------------------------
// The manifest.
function manifest(seed, side, current) {
  const c = side.cms_counts;
  const fb = Object.values(side.providers).reduce((m, p) => { if (p.fallback) m[p.fallback] = (m[p.fallback] || 0) + 1; return m; }, {});
  const sel = side.selection;
  // Why the seed's distributions differ from the county file (the check asks the selection rule to say why).
  const dist = current?.local_distributions?.providers, pct = (a, b) => Math.round(100 * a / b) + '%';
  const countyRows = dist ? Object.values(dist.primary_specialty_id).reduce((a, b) => a + b, 0) : 0;
  const cmsProv = seed.providers.filter(p => side.providers[p.id]?.label !== 'synthetic');
  const why = !dist ? '' : ' The specialty mix is set by these quotas, not by county shares, so it is far from the county file on purpose: ' +
    fmt(dist.primary_specialty_id.None || 0) + ' of ' + fmt(countyRows) + ' county rows (' + pct(dist.primary_specialty_id.None || 0, countyRows) +
    ') have a primary specialty outside the 25 and cannot be chosen; pediatricians are scarce in a Medicare file (' + fmt(dist.primary_specialty_id.pediatrics || 0) +
    ' county rows) yet are raised for the search tasks; the smaller specialties get about 9 each so every one can be searched. Telehealth is the CMS flag as published: the ' +
    'Westside slice offers video more often than the county as a whole (' + pct(cmsProv.filter(p => p.telehealth).length, cmsProv.length) + ' of the seed\'s CMS-derived providers, ' +
    pct(dist.telehealth.True || 0, (dist.telehealth.True || 0) + (dist.telehealth.False || 0)) + ' of county rows).';
  return {
    schema: 'pale.real-data.v1',
    app: 'visitwise',
    timezone: ZONE,
    product: 'Zocdoc',
    seed_files: [SEED],
    labels: 'evidence/data/labels.json',
    kinds: KINDS,
    local_collection: current?.local_collection ?? [],
    selection: 'From the CMS Doctors and Clinicians file of 2026-12-04 (' + fmt(c.la_county.rows) + ' Los Angeles County clinician-group-address rows, ' + fmt(c.la_county.clinicians) +
      ' clinicians, ' + fmt(c.la_county.groups) + ' groups, ' + fmt(c.la_county.locations) + ' addresses), the slice la-westside (28 ZIPs around 90034: ' + fmt(c.slice.rows) + ' rows, ' +
      fmt(c.slice.clinicians) + ' clinicians, ' + fmt(c.slice.clinicians_in_a_25_specialty) + ' in one of the 25 specialties). tools/generate-seeds.cjs takes ' + sel.chosen +
      ' clinicians (one row each) of ' + fmt(sel.eligible_units) + ' eligible, stratified by primary specialty with quotas (' +
      Object.entries(sel.quotas || {}).map(([k, n]) => k + ' ' + n).join(', ') + '; pediatrics raised for the search tasks; a specialty stays below its quota where too few pass the rules, and a CMS group of 2 or 3 is kept whole where its other members pass, which puts a few above it), ' +
      'one CMS group per practice and at most ' + 'two addresses per provider. Every provider matches at least ' + sel.k_min + ' county clinicians on what it shows (specialties, ' +
      'credential, gender, graduation band, ZIP, practice-size band); where it did not, the shown fields were generalised in this order: secondary specialties hidden, ' +
      'a ten-year band, no band (as published ' + (fb['as published'] || 0) + ', secondary specialties hidden ' + (fb['primary specialty only'] || 0) + ', ten-year band ' +
      ((fb['ten-year band'] || 0) + (fb['primary specialty only, ten-year band'] || 0)) + ', no band ' + ((fb['no band'] || 0) + (fb['primary specialty only, no band'] || 0)) +
      '). No real group roster is reproduced: a group of four or more keeps strictly fewer providers than it has at each ZIP. Dentists: CMS lists ' +
      c.specialties.dentistry.slice_primary + ' in the slice and only 3 pass k >= 3, so 2 invented dentists complete five.' + why + ' Clinicians first seen in the 2026-12 release are left out ' +
      '(they could not be listed at the clock). Reviews, hours, closures, plans and the household are generated (seed generator, PRNG seed ' + side.prng_seed + ').',
    product_counts: [{kind: 'providers',
      query: 'Zocdoc\'s own count: N/A. Zocdoc is a layout reference only; its search was not queried and its listings were not collected (Terms of Use sections 7.2, 11 and 12). ' +
        'Standing in: CMS distinct clinicians in the la-westside slice (28 ZIPs around 90034) whose primary specialty is one of the 25 Visitwise specialties, release 2026-12-04',
      count: c.slice.clinicians_in_a_25_specialty, captured: '2026-12-18'}],
    leak_scan: current?.leak_scan ?? {run_at: null, terms: 0, hits: null, covers: []},
    note: 'Sources are declared once, in contribution/dataset.json. local_collection, local_distributions and leak_scan are written by collect_stats.py from raw/cms ' +
      '(the CMS file and DATA\'s parsed.jsonl, kept outside the repository; its kinds are providers, practices and locations). Kinds that Zocdoc publishes but whose ' +
      'collection its terms forbid (carriers, plans, hours, closures, reviews) are entered with public: false and published_by_product: true, because nothing was ' +
      'collected for them: see the reason of each and evidence/data/record-kinds.md. Core loads every kind (' + fmt(require('../plugin.cjs').records(seed).length) +
      ' records, counted in evidence/coverage/seed-1.md).',
    clocks: {[SEED]: CLOCK},
    product_domains: ['zocdoc.com'],
    pictures: {policy: 'No photographs or logos. Practice and carrier marks are drawn by the GUI from generated parameters (initials, shape, hue); provider avatars are generated drawings keyed by the provider id.',
      licence: 'CC0-1.0'},
    ...(current?.local_distributions ? {local_distributions: current.local_distributions} : {})
  };
}

// ---------------------------------------------------------------------------------------------------
// record-kinds.md
function recordKinds(seed, side, labels, man) {
  const c = side.cms_counts;
  const lc = Object.fromEntries((man.local_collection || []).map(x => [x.kind, x]));
  const split = rows => { const t = {real: 0, mixed: 0, filled: 0, synthetic: 0}; for (const r of rows) t[labels[String(r.id ?? r.slot_id)].label]++; return t; };
  const sp = t => fmt(t.real) + ' / ' + fmt(t.mixed) + ' / ' + fmt(t.filled) + ' / ' + fmt(t.synthetic);
  const fb = Object.values(side.providers).reduce((m, p) => { if (p.fallback) m[p.fallback] = (m[p.fallback] || 0) + 1; return m; }, {});
  const filledListed = Object.values(side.providers).filter(p => p.listed_since_basis === 'filled').length;
  const L = [], row = x => L.push('| ' + x.join(' | ') + ' |');
  L.push('# Record kinds: Visitwise, mirroring Zocdoc', '');
  L.push('Written by `tools/real-data.cjs` (do not edit by hand).', '');
  L.push('Collected: the CMS Doctors and Clinicians National Downloadable File, release 2026-12-04, at ' + CMS.collected_at + ', its eight archived quarterly releases at ' +
    ARCHIVES.collected_at + ', and the Census TIGER/Line and Gazetteer 2026 files at ' + CENSUS.collected_at + ' (UTC; `data/PROVENANCE.md`). Nothing was collected from Zocdoc. ' +
    'Seed: `apps/visitwise/' + SEED + '` (`tools/generate-seeds.cjs --seed 1`), with its scheduled events `seeds/seed-1.events.json`.');
  L.push('Window: 2025-01-01 to 2026-12-31. Counting timezone: ' + ZONE + ' (`timezone` in `real-data.json`). Clock: ' + CLOCK + '.', '');
  row(['Record kind', 'Public?', 'Time-sensitive?', 'Source IDs / URLs', 'Collected locally', 'In the seed', 'Real / mixed / filled / synthetic', 'Reason if synthetic']);
  row(['---', '---', '---', '---', '---:', '---:', '---', '---']);
  const local = k => lc[k] ? fmt(lc[k].records) + ' rows of `parsed.jsonl` (' + (k === 'providers' ? fmt(c.la_county.clinicians) + ' clinicians' : k === 'practices' ? 'CMS groups' : 'CMS addresses') + ', Los Angeles County)' : 'run collect_stats.py';
  row(['providers', 'yes', 'yes (directory listing)', '`' + CMS.source_id + '`, `' + ARCHIVES.source_id + '` (listed_since only); https://data.cms.gov/provider-data/dataset/mj5m-pzi6', local('providers'),
    fmt(seed.providers.length), sp(split(seed.providers)), '2 invented dentists (CMS has ' + c.specialties.dentistry.slice_primary + ' in the slice; 3 pass k >= 3)']);
  row(['practices', 'yes', 'no', '`' + CMS.source_id + '`', local('practices'), fmt(seed.practices.length), sp(split(seed.practices)), '2: the invented dentists\' practices']);
  row(['locations', 'yes', 'yes (directory listing)', '`' + CMS.source_id + '`, `' + CENSUS.source_id + '` (point inside the ZIP)', local('locations'), fmt(seed.locations.length), sp(split(seed.locations)), '2: the invented dentists\' addresses']);
  row(['metro ZIP table (`metro.zips`)', 'yes', 'no', '`' + CENSUS.source_id + '`, `visitwise-authored` (neighbourhoods)', '295 ZCTAs in `data/zcta.json`', fmt(seed.metro.zips.length),
    'real (Census) with ' + side.neighborhoods_filled.length + ' neighbourhood names filled; no record IDs, not a checked kind', 'Census names no neighbourhood inside a city; the hand-authored table in `tools/seed-text.cjs` fills them']);
  row(['specialties, visit reasons (package data `data/`)', 'yes', 'no', '`' + CMS.source_id + '` (mapping), our wording', 'see `data/PROVENANCE.md`', 'package data', 'not a checked kind', 'labels in our own words']);
  const syn = (name, kind, ts) => { const k = KINDS.find(x => x.kind === kind); const rows = k.path.split('.').reduce((o, x) => o[x], seed);
    row([name, k.published_by_product ? 'published by Zocdoc; not collected' : 'no', ts, '`seed-generator`, `visitwise-authored`', '', fmt(rows.length), sp(split(rows)), k.reason]); };
  syn('carriers', 'carriers', 'no'); syn('plans', 'plans', 'no'); syn('weekly hours (`templates`)', 'templates', 'yes'); syn('closures and extra hours (`exceptions`)', 'exceptions', 'yes');
  syn('reviews', 'reviews', 'no'); syn('household people (`household.patients`)', 'patients', 'no'); syn('appointments', 'appointments', 'no'); syn('fees', 'fees', 'no');
  syn('notices', 'notices', 'no'); syn('holds', 'holds', 'no'); syn('slot overrides', 'slot_overrides', 'no');
  L.push('');
  const lp = lc.providers;
  L.push('Local collection, per record kind (also in `real-data.json`, written by `collect_stats.py` from `raw/cms`): ' + (lp ? Object.values(lc).map(x =>
    '`' + x.kind + '` ' + fmt(x.records) + ' records (by source ' + Object.entries(x.by_source).map(([s, n]) => '`' + s + '` ' + fmt(n)).join(', ') + '; by month ' +
    Object.entries(x.by_month || {}).map(([m, n]) => m + ' ' + fmt(n)).join(', ') + ', the collection month: the rows carry no date of their own)').join('; ') + '; all from ' +
    lp.pages + ' page (`' + CMS.page + '`, ' + fmt(lp.raw_bytes) + ' bytes), collected ' + (lp.dates || []).join(', ') + '; SHA-256 of the sorted raw file list `' + lp.raw_list_sha256 + '`.' : 'not yet written.'), '');
  L.push('How the seed was chosen from the local collection: ' + man.selection, '');
  L.push('Re-identification rule (every provider): the fields a page shows that a reader could match against the public CMS file are specialty (with secondary specialties when shown), ' +
    'credential, gender, graduation band, ZIP and practice-size band (1, 2-5, 6-20, 21-100, 100+; the exact CMS group size and roster are never shown). k is the number of Los Angeles ' +
    'County clinicians in the whole CMS file who share all of them; every seeded provider has k >= 3 (`generate-seeds.cjs --check` recomputes it). Fallbacks, only where needed and in this order: ' +
    'hide the secondary specialties, widen the band to ten years, drop the band. A provider never moves out of its ZIP. Records by step:', '');
  row(['Specialty', 'Seeded (CMS)', 'As published', 'Secondary hidden', 'Ten-year band', 'No band']); row(['---', '---:', '---:', '---:', '---:', '---:']);
  for (const [sid, v] of Object.entries(side.selection.fallback_by_specialty)) {
    const n = Object.values(v).reduce((a, b) => a + b, 0);
    row(['`' + sid + '`', n, v['as published'] || 0, v['primary specialty only'] || 0, (v['ten-year band'] || 0) + (v['primary specialty only, ten-year band'] || 0),
      (v['no band'] || 0) + (v['primary specialty only, no band'] || 0)]);
  }
  row(['**All**', Object.values(fb).reduce((a, b) => a + b, 0), fb['as published'] || 0, fb['primary specialty only'] || 0,
    (fb['ten-year band'] || 0) + (fb['primary specialty only, ten-year band'] || 0), (fb['no band'] || 0) + (fb['primary specialty only, no band'] || 0)]);
  L.push('');
  L.push('The product\'s own count for the same query: ' + man.product_counts[0].query + '. Count used: ' + fmt(man.product_counts[0].count) + ' (' + man.product_counts[0].captured + ' UTC). ' +
    'The seed holds ' + fmt(seed.providers.length) + ' providers; per specialty, CMS primary counts in the slice are in `evidence/coverage/seed-1.md`.', '');
  L.push('Advisory notes and exceptions:', '');
  L.push('- **Kinds Zocdoc publishes but we could not collect.** Reviews, hours (and the open slots computed from them), closures, insurance carriers and plans are public on Zocdoc. ' +
    'The approved scope keeps them synthetic because Zocdoc\'s Terms of Use (sections 7.2, 11 and 12) forbid collecting them, and CMS publishes none of them. The check counts a ' +
    'public kind only with a local collection behind it, so `real-data.json` enters these kinds with `public: false` and `published_by_product: true`; their labels are synthetic with that reason.');
  L.push('- **Mixed, not real.** Every CMS-derived provider, practice and location is `mixed`: the facts a reader could check (specialty, credential, gender, graduation band, telehealth, ZIP, ' +
    'mailing city, group and address links) are kept; names, streets, phones and booking facts are invented so that no real clinician, practice or address is published. ' +
    'The changed fields are in each label (`fields`).');
  L.push('- **listed_since.** ' + filledListed + ' of ' + seed.providers.length + ' providers were already in the first archived release (2025-01-16, "January 2025 or earlier"), so their listing date before ' +
    '2025 is filled (`listed_since_basis` and `based_on` in their labels); the other ' + (seed.providers.length - filledListed - 2) + ' are dated between the release before and the release that ' +
    'first lists them. The month table of the check uses listed_since, so these months are in the past and count real + mixed + filled.');
  L.push('- **Location city** is the CMS mailing city (Venice, Playa Vista, Marina del Rey, West Hollywood ...), not the Census place; the neighbourhood comes from Census where it names one ' +
    'and from the hand-authored ZIP table in `tools/seed-text.cjs` elsewhere (' + side.neighborhoods_filled.length + ' ZIPs, labelled filled in this table; `metro.zips` has no record IDs).');
  L.push('- **Distributions.** The seed is stratified by specialty (pediatrics raised for the search tasks, dentistry and allergy thin in CMS) and holds only the Westside slice, so ' +
    '`primary_specialty_id` differs from the county file' + (man.local_distributions?.providers?.primary_specialty_id?.None
      ? ', where ' + fmt(man.local_distributions.providers.primary_specialty_id.None) + ' of ' + fmt(lc.providers.records) + ' rows have a specialty outside the 25 (`None`)' : '') + '.');
  L.push('- **Leak scans.** `collect_stats.py` searched every CMS NPI, PAC ID, full name, street line, phone, group PAC ID and group name of the county file through every string of the seed ' +
    '(`leak_scan` in `real-data.json`); `tools/leak-check.cjs` (word-level names, rare surnames, IDs, phones, practice names, addresses) also reports zero hits on the seed and on the ' +
    'generator\'s banks. Short real surnames that are ordinary words are matched only as `tools/leak-check.cjs` defines them; the check was not weakened.');
  L.push('- **Examples.** The check draws three CMS-derived records with a seed taken from `labels.json`; each picture in `evidence/data/examples/<id>.png` must show the CMS row (name, NPI, ' +
    'street and phone redacted) beside the record as Visitwise shows it. They are made with the GUI and are listed in the report below.');
  L.push('- The full-window coverage and loading evidence is `evidence/coverage/seed-1.md` (`tools/coverage.cjs`).', '');
  L.push('Commands (from `apps/visitwise`):', '');
  L.push('```sh');
  L.push('node tools/generate-seeds.cjs --seed 1 --check');
  L.push('node tools/real-data.cjs --raw <raw>   # dataset.json, labels, manifest; collect_stats.py --write on <raw>/cms; check');
  L.push('node tools/real-data.cjs --check       # everything current, check passes');
  L.push('cd ../.. && python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/visitwise --html apps/visitwise/evidence/data/real-data-report.html > apps/visitwise/evidence/data/real-data-report.md');
  L.push('```', '');
  return L.join('\n');
}

// ---------------------------------------------------------------------------------------------------
// The skill's scripts, isolated (-I): only the scripts directory is put on sys.path.
function python(script, args) {
  const code = 'import runpy, sys; d, s = sys.argv[1], sys.argv[2]; sys.path.insert(0, d); sys.argv = [s] + sys.argv[3:]; runpy.run_path(s, run_name="__main__")';
  return spawnSync('python3', ['-I', '-c', code, SKILL, path.join(SKILL, script), ...args], {cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
}
function runCheck(htmlRel, examples) {
  const r = python('check_real_data.py', ['--app', APP_REL, '--html', htmlRel, ...(examples === null ? [] : ['--examples', String(examples)])]);
  if (r.error) throw r.error;
  return {status: r.status, stdout: r.stdout, stderr: r.stderr};
}
const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(APP_DIR, rel)), {recursive: true}); fs.writeFileSync(path.join(APP_DIR, rel), text); };
const current = rel => fs.existsSync(path.join(APP_DIR, rel)) ? fs.readFileSync(path.join(APP_DIR, rel), 'utf8') : null;
const COLLECT_KEYS = ['local_collection', 'local_distributions', 'leak_scan'];
const withoutCollected = o => Object.fromEntries(Object.entries(o).filter(([k]) => !COLLECT_KEYS.includes(k)));

function build() {
  const seed = JSON.parse(readText(SEED)), side = JSON.parse(readText(SIDECAR));
  if (!side.cms_counts) throw new Error(SIDECAR + ' has no cms_counts (regenerate with the raw folder)');
  const labels = labelsFor(seed, side);
  return {seed, side, labels, labelText: labelText(labels), datasetText: JSON.stringify(datasetDoc(seed, side), null, 2) + '\n'};
}

function main() {
  const args = process.argv.slice(2), check = args.includes('--check');
  const raw = args.includes('--raw') ? path.resolve(args[args.indexOf('--raw') + 1]) : null;
  const examples = args.includes('--examples') ? Number(args[args.indexOf('--examples') + 1]) : null;
  const b = build();
  const manPath = 'evidence/data/real-data.json', present = current(manPath) ? JSON.parse(current(manPath)) : null;
  const man = manifest(b.seed, b.side, present);
  if (check) {
    const fails = [];
    const same = (rel, text) => { if (current(rel) !== text) fails.push(rel + ' is not current (run node tools/real-data.cjs)'); };
    same('contribution/dataset.json', b.datasetText);
    same('evidence/data/labels.json', b.labelText);
    if (!present || JSON.stringify(withoutCollected(present)) !== JSON.stringify(withoutCollected(man))) fails.push(manPath + ' differs outside the collect_stats.py fields');
    same('evidence/data/record-kinds.md', recordKinds(b.seed, b.side, b.labels, present || man));
    const tmpHtml = APP_REL + '/evidence/data/.real-data-report.check.html';
    const r = runCheck(tmpHtml, examples);
    const html = fs.existsSync(path.join(REPO, tmpHtml)) ? fs.readFileSync(path.join(REPO, tmpHtml), 'utf8') : null;
    fs.rmSync(path.join(REPO, tmpHtml), {force: true});
    if (r.status !== 0) fails.push('check_real_data.py exits ' + r.status);
    if (examples === null) { same('evidence/data/real-data-report.md', r.stdout); same('evidence/data/real-data-report.html', html); }
    console.log(JSON.stringify({check_real_data_exit: r.status, stale_or_failed: fails.length}));
    for (const f of fails) console.error('FAIL: ' + f);
    process.exit(fails.length ? 1 : 0);
  }
  write('contribution/dataset.json', b.datasetText);
  write('evidence/data/labels.json', b.labelText);
  // Keep the manifest in the layout collect_stats.py writes (json.dump, indent 2, no final newline).
  write(manPath, JSON.stringify(man, null, 2));
  if (raw) {
    const f = path.join(raw, 'cms', CMS.page);
    const got = fs.existsSync(f) ? sha256(fs.readFileSync(f)) : null;
    if (got !== CMS.sha256) throw new Error(f + ' has SHA-256 ' + got + ', expected ' + CMS.sha256);
    const r = python('collect_stats.py', ['--app', APP_REL, '--raw', path.join(raw, 'cms'), '--parsed', path.join(raw, 'cms', 'parsed.jsonl'), '--write']);
    process.stdout.write(r.stdout); process.stderr.write(r.stderr);
    if (r.status !== 0) throw new Error('collect_stats.py exited ' + r.status);
  }
  const written = JSON.parse(current(manPath));
  write('evidence/data/record-kinds.md', recordKinds(b.seed, b.side, b.labels, written));
  const r = runCheck(APP_REL + '/evidence/data/real-data-report.html', examples);
  write('evidence/data/real-data-report.md', r.stdout);
  process.stderr.write(r.stderr);
  const tail = r.stdout.slice(r.stdout.indexOf('## Evidence checks'));
  console.log('wrote contribution/dataset.json, evidence/data/labels.json, ' + manPath + ', evidence/data/record-kinds.md, evidence/data/real-data-report.md, evidence/data/real-data-report.html');
  console.log(tail.trim());
  process.exit(r.status);
}

if (require.main === module) main();
module.exports = {KINDS, labelsFor, datasetDoc, planCounts, seedKindCounts, CMS, ARCHIVES, CENSUS};
