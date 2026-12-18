#!/usr/bin/env node
'use strict';
// Real-data evidence for Visitwise in the env-real-data format (skills/env/skills/env-real-data), and the
// package's contribution/dataset.json.
//
//   node tools/real-data.cjs [--raw <raw>] [--examples N]   write the evidence, then run the skill's check
//   node tools/real-data.cjs --check [--examples N]          require every written file to be current and the check to fail
//                                                            only as expected (below)
//
// The five kinds Zocdoc publishes but whose collection its Terms of Use forbid (carriers, plans, templates,
// exceptions, reviews) are declared public and listed in the manifest's not_collected, so check_real_data.py
// fails on them, as it must: "no collection date for its sources" and "no local collection statistics", once per
// kind. Those ten failures are accepted (keeping the kinds synthetic is proposed in the PR; the reviewer has not
// answered); any other failure, or a missing one, fails this tool. The reports say so; they never say PASS.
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
// With --raw (the contributor's raw folder, kept outside the repository: raw/cms with the CMS file and the
// parsed.jsonl that tools/build-cms.cjs writes), it first checks the SHA-256 of the CMS file every real-derived label names, then runs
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

// The CMS file every real-derived record was read from (relative to raw/cms, as in parsed.jsonl), with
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
// The exception we proposed for the kinds Zocdoc publishes; the reviewer has not answered it.
const PROPOSAL_URL = 'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470#issuecomment-7837119360';
const PROPOSAL_STATUS = 'proposed in PR comment ' + PROPOSAL_URL + ' on 2026-12-18; reviewer has not answered';
const TOU = 'Zocdoc publishes this kind, but its Terms of Use (sections 7.2, 11 and 12) forbid collecting it, so it is generated and nothing from Zocdoc is in the seed; ' +
  'keeping it synthetic is ' + PROPOSAL_STATUS;
const NOT_COLLECTED = ['carriers', 'plans', 'templates', 'exceptions', 'reviews'];
// What the checker must report for them, and nothing else.
const EXPECTED_FAILS = NOT_COLLECTED.flatMap(k => [k + ': no collection date for its sources in dataset.json', k + ': no local collection statistics in the manifest']);
// Where the Zocdoc pages came from (the layout comparison), said the same way everywhere.
const ZOCDOC_PAGES = 'Nothing from Zocdoc is in the seed. Five public Zocdoc pages were saved as MHTML only for the layout comparison, one of them a submitted search ' +
  '(pediatrician near 90034, Aetna PPO); no Zocdoc count was recorded (part of the proposed exception); how the pages were saved is in evidence/layout/README.md';

// ---------------------------------------------------------------------------------------------------
// Seed-1 against the counts of the approved proposal (proposals/environment/visitwise.md, "Synthetic data and
// assets"). Used by contribution/dataset.json's description and by evidence/coverage/seed-1.md.
const CAP = 2 * 1024 * 1024;
function planCounts(seed) {
  const bytes = Buffer.byteLength(JSON.stringify(seed));
  const peds = seed.providers.filter(p => p.primary_specialty_id === 'pediatrics').length;
  const invented = seed.providers.filter(p => p.provenance?.label === 'synthetic').length;
  const specialties = new Set(seed.providers.map(p => p.primary_specialty_id)).size;
  const spread = 'Each provider is one real CMS clinician. k >= 3 under the published rule on every displayed fact and the roster rule (a practice showing several ' +
    'providers of one CMS group must match at least 3 county groups) leave almost every real group with one provider per practice, so providers of different ' +
    'groups of one size band are combined into invented composite practices of 2 to 5 (labeled synthetic); each provider keeps its own real addresses';
  return [
    {item: 'Providers', plan: 'about 140', seed: fmt(seed.providers.length) + ' (' + fmt(seed.providers.length - invented) + ' CMS-derived, ' + invented + ' invented)',
      reason: 'The search needs at least 5 providers in every one of the ' + specialties + ' specialty filters (most specialties take 9, so the plan, language and availability filters have providers left to narrow) and ' + peds +
        ' pediatricians so the 90034 results page with the household plan shows 25 to 45.'},
    {item: 'Practices', plan: '55', seed: fmt(seed.practices.length), reason: spread + '.'},
    {item: 'Locations', plan: '65', seed: fmt(seed.locations.length), reason: 'Each is a real address of a provider\'s CMS group (ZIP and mailing city kept, street invented), at most 2 per provider and 5 per practice; providers of a composite practice share a location only within one ZIP and city, so more providers bring more addresses.'},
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
      'Providers, locations and the practices of one CMS group are CMS-derived with invented names and invented street addresses; composite practices (single providers of different CMS groups) are invented groupings; reviews, hours, insurance plans and the household are synthetic. ' +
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
        description: 'tools/generate-seeds.cjs: deterministic generator (mulberry32 PRNG). Chooses the CMS-derived providers (k >= 3 under its published rule ' +
          'on every real-derived fact a page shows, and the roster rule for practices), groups single providers into composite practices, invents their names, bios, practices\' names, streets, phones and policies, and generates hours, closures, insurance plans ' +
          'and their acceptance, reviews, and the household with its visits, fees and notices.',
        uri: null, license: 'CC0-1.0', usage: 'permitted', collection: null,
        generation: {method: 'deterministic seeded generator', tool: 'apps/visitwise/tools/generate-seeds.cjs', tool_version: side.generator.split(' ').pop(), seed: side.prng_seed,
          parameters: {seed: 1, slice: 'la-westside', home_zip: '90034', virtual_now: CLOCK, history: '2025-01-01..2026-12-31', k_min: side.selection.k_min,
            max_bytes: 1992294, inputs: 'the de-identified rows written by tools/build-cms.cjs (raw/visitwise-work/providers.deid.jsonl, sha256 ' + side.inputs.deid_sha256 + ')'}}},
      {source_id: 'visitwise-authored', kind: 'synthetic',
        description: 'Hand-authored banks the generator draws from, in our own words: tools/seed-people.cjs (first names and surnames by origin, languages) and ' +
          'tools/seed-text.cjs (invented street names, practice-name parts, bio and review phrases, intake questions, notice templates, and the ZIP to ' +
          'neighborhood table for ZIPs where Census names no neighborhood). No word is taken from the CMS file or from Zocdoc.',
        uri: null, license: 'CC0-1.0', usage: 'permitted', collection: null,
        generation: {method: 'manual', tool: 'apps/visitwise/tools/seed-people.cjs and tools/seed-text.cjs', tool_version: '1.0.0', seed: null, parameters: {}}},
      {source_id: 'fixture-authored', kind: 'synthetic', description: 'Hand-authored smoke fixture fixtures/minimal.json: fictional providers, practices, plans and one household. No real person.',
        uri: null, license: 'CC0-1.0', usage: 'permitted', collection: null,
        generation: {method: 'manual', tool: 'fixture authoring (apps/visitwise/fixtures/minimal.json)', tool_version: '1.0.0', seed: null, parameters: {}}}
    ],
    transformations: [
      'tools/build-cms.cjs: CMS rows in the 295 Los Angeles County ZCTAs, de-identified (identifiers dropped, keys hashed under a local salt); first release seen from the archives.',
      'tools/generate-seeds.cjs --seed 1: slice la-westside (28 ZIPs around 90034); providers stratified by primary specialty; every real-derived fact a page shows (specialties, credential, gender, graduation band, ZIP and mailing city of each address, practice-size band, video, first-listed release) generalized until k >= 3 under the published rule, replayed for every eligible clinician of the slice (listing date filled, secondary specialties hidden, a ten-year band, no band, one address); a practice showing several providers of one CMS group matches at least 3 county groups, otherwise the group is split; providers of different groups of one size band combined into invented composite practices; no per-provider fallback, CMS band or release is published.',
      'Names, bios, practice names, streets, suites, coordinates (inside the ZIP, on land) and 555-01xx phones invented (no street is a CMS address; in the campus ZIP 90095 a campus street name with an invented number); location city = the CMS mailing city; neighborhood from Census or the hand-authored table.',
      'listed_since: a date between the release before and the release in which the clinician is first seen, where the rule shows that release; otherwise (clinicians already present in January 2025, or a release the rule does not show) a date before 2025 drawn from the shown graduation band and a seeded draw only.',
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
  {kind: 'carriers', path: 'carriers', id_field: 'id', date_field: null, public: true, published_by_product: true, collected: false,
    reason: 'insurance carriers are public, and Visitwise invents its 12 carriers so that no real insurer\'s network is misstated (generated by tools/generate-seeds.cjs). ' + TOU},
  {kind: 'plans', path: 'plans', id_field: 'id', date_field: null, public: true, published_by_product: true, collected: false,
    reason: 'the 36 plans belong to the invented carriers; which plans a provider accepts, and when, is generated (CMS publishes no network data). ' + TOU},
  {kind: 'templates', path: 'templates', id_field: 'id', date_field: null, public: true, published_by_product: true, collected: false,
    reason: 'weekly hours behind the open slots; CMS publishes no hours, so they are generated by specialty (clinic days, slot lengths, Saturdays, video blocks). ' + TOU},
  {kind: 'exceptions', path: 'exceptions', id_field: 'id', date_field: 'date', public: true, published_by_product: true, collected: false,
    reason: 'closures and extra hours (holidays, vacations, conferences, flu clinics), generated. ' + TOU},
  {kind: 'reviews', path: 'reviews', id_field: 'id', date_field: 'submitted_at', public: true, published_by_product: true, collected: false,
    text_fields: ['text'], text_policy: 'rewritten', people_fields: ['author_label'], people: 'invented',
    reason: 'patients\' reviews and ratings, generated in our own words with invented initials (each provider\'s all-time rating summary is part of the provider record and generated too). ' + TOU},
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
// One label for every CMS-derived provider: the union of the fields that are invented, or that the rule may coarsen
// or fill, with one reason. Which of them changed for a given provider is not published.
const PROVIDER_CHANGED = [...PROVIDER_INVENTED, 'specialty_ids', 'grad_year_band', 'credential', 'location_ids', 'listed_since'];
const PROVIDER_REASON = 'CMS clinician row: specialty, credential class, gender, graduation band, telehealth, the ZIP and mailing city of the addresses shown and the ' +
  'group-size band come from it; name, bio, languages and booking facts are invented. So that at least 3 county clinicians would get the same page under the ' +
  'published rule (tools/generate-seeds.cjs, replayed for every eligible clinician of the slice), a record may show its primary specialty only, a ten-year band ' +
  'or no band, one of its addresses, or a listing date drawn before 2025 from the shown band instead of the CMS release; the same fields are listed on every ' +
  'record and which of them changed for a given record is not published. Psychologists show PhD or PsyD, drawn (CMS gives only "clinical psychologist").';
function providerLabel(p, s) {
  if (s.label === 'synthetic') return {label: 'synthetic', reason: s.reason + '; placed in a real slice ZIP with generated hours, plans and reviews'};
  return {label: 'mixed', ...CMS_LABEL, fields: PROVIDER_CHANGED, reason: PROVIDER_REASON};
}
function practiceLabel(pr, s) {
  if (s.label === 'synthetic') return {label: 'synthetic', reason: 'invented practice of an invented dentist'};
  if (s.composite) return {label: 'synthetic', reason: 'composite practice: an invented grouping of single providers from different CMS groups (at most one per ' +
    'group) that share one size band, so no real roster is shown; its only CMS-derived fact is that size band, and its locations are its providers\' real ' +
    'addresses (ZIP and city); name, mark, phone, policies and intake questions invented'};
  return {label: 'mixed', ...CMS_LABEL, fields: ['name', 'mark', 'phone', 'policy_versions', 'intake_questions'],
    reason: 'one CMS group, or a clinician who bills alone: the size band and its providers\' addresses (ZIP and city) are kept and its providers are a subset of ' +
      'the group\'s roster (a group may be split over several Visitwise practices; where a practice shows two or more of its clinicians, at least 3 county groups ' +
      'could show the same roster under the published rule); name, mark, phone, policies and intake questions invented'};
}
function locationLabel(l, s) {
  if (s.label === 'synthetic') return {label: 'synthetic', reason: 'invented address of an invented dentist\'s practice, in a real slice ZIP'};
  return {label: 'mixed', ...CMS_LABEL, fields: ['street', 'suite', 'lat', 'lng', 'phone'],
    reason: 'CMS address: ZIP, mailing city and state kept; street' + (s.campus_street ? ' (a campus street name with an invented building number)' : '') +
      ', suite and 555-01xx phone invented, never a CMS address; the point is placed inside the ZIP\'s Census polygon, on land' +
      (s.composite_practice ? '; shared by the composite practice\'s providers at this ZIP and city' : '')};
}
// The reason on every record of a kind Zocdoc publishes but we did not collect.
const NOT_YET = ' (keeping it synthetic is proposed in the PR; the reviewer has not answered)';
const NOT_COLLECTED_LABEL = {
  carriers: 'invented carrier, so no real insurer\'s network is misstated; Zocdoc\'s insurer list is not collected' + NOT_YET,
  plans: 'invented plan of an invented carrier; Zocdoc\'s plan list is not collected' + NOT_YET,
  templates: 'generated weekly hours; Zocdoc\'s availability is not collected and CMS publishes no hours' + NOT_YET,
  exceptions: 'generated closure or extra hours; Zocdoc\'s availability is not collected' + NOT_YET,
  reviews: 'generated review in our own words; Zocdoc\'s reviews are not collected' + NOT_YET};
function labelsFor(seed, side) {
  const labels = {};
  const put = (id, l) => { if (labels[id]) throw new Error('Duplicate record ID across kinds: ' + id); labels[id] = l; };
  for (const p of seed.providers) put(p.id, providerLabel(p, side.providers[p.id]));
  for (const pr of seed.practices) put(pr.id, practiceLabel(pr, side.practices[pr.id]));
  for (const l of seed.locations) put(l.id, locationLabel(l, side.locations[l.id]));
  for (const k of KINDS.slice(3)) {
    const rows = k.path.split('.').reduce((o, x) => o[x], seed);
    for (const r of rows) put(String(r[k.id_field]), NOT_COLLECTED_LABEL[k.kind] ? {label: 'synthetic', reason: NOT_COLLECTED_LABEL[k.kind]} : {label: 'synthetic'});
  }
  return labels;
}
const labelText = labels => '{\n' + Object.entries(labels).map(([id, l]) => JSON.stringify(id) + ': ' + JSON.stringify(l)).join(',\n') + '\n}\n';

// ---------------------------------------------------------------------------------------------------
// The re-identification rule in words (manifest, record-kinds.md), with the fallback totals (over all CMS-derived
// providers, never per provider or per specialty).
const STEPS = [['as_published', 'as published'], ['listing_filled', 'listing date filled'], ['secondary_hidden', 'secondary specialties hidden'],
  ['ten_year_band', 'ten-year band'], ['one_of_several_addresses', 'one of several addresses shown']];
const totalsText = sel => STEPS.map(([k, name]) => name + ' ' + fmt(sel.fallback_totals[k])).join(', ');
const K_TEXT = sel => 'A CMS-derived provider\'s page shows its displayed key: the shown specialty set, credential class, gender, shown graduation band, the ZIP ' +
  'and mailing city of every shown address (and how many), the practice-size band, video visits yes or no and, where it is shown, the CMS release that first ' +
  'lists the clinician. tools/generate-seeds.cjs and the CMS file are public, so k is counted under the rule: replayed for every eligible clinician of the ' +
  'slice (' + fmt(sel.eligible_units_plain_count) + ' with k >= 3 on the plain county count), at least 3 distinct clinicians get exactly the same displayed key; ' +
  'a clinician whose class would hold fewer takes the next fallback, or is left out (' + fmt(sel.eligible_units) + ' can be shown). Fallbacks, in order: fill ' +
  'the listing date (drawn before 2025 from the shown band only) instead of showing the release, hide the secondary specialties, widen the band to ten years, ' +
  'drop the band; each first with two addresses, then one. Video status and ZIPs are never changed. Which fallback a provider took is not published; totals ' +
  'over the ' + fmt(Object.values(sel.seeded_by_specialty).reduce((a, b) => a + b, 0)) + ' CMS-derived providers: ' + totalsText(sel) + ' (a provider can take ' +
  'more than one step; dropped bands are not counted, because no seeded clinician lacks a CMS band, so the count would tell that every page without a band ' +
  'hides one). Smallest k under the rule ' + sel.k_min_seen + ', smallest plain county k ' + sel.k_plain_min_seen + '.';
const ROSTER_TEXT = sel => 'Roster rule: wherever a practice shows two or more providers drawn from one CMS group, at least 3 county groups each hold different ' +
  'clinicians that the rule shows with every member\'s displayed key; otherwise the group is split over separate practices (' + sel.split_groups + ' groups split; ' +
  sel.one_group_practices_with_several_providers + ' practice' + (sel.one_group_practices_with_several_providers === 1 ? '' : 's') + ' with several providers of one ' +
  'group, roster k >= ' + sel.roster_k_min + '). A group of four or more also keeps strictly fewer providers than it has at each ZIP. Providers left alone in their ' +
  'practice, from different CMS groups of one size band, are combined into ' + sel.composite_practices + ' composite practices of 2 to 5 (at most one provider of ' +
  'any group, so no real roster is shown); these are invented groupings and are labeled synthetic.';

// ---------------------------------------------------------------------------------------------------
// The manifest.
function manifest(seed, side, current) {
  const c = side.cms_counts;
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
      Object.entries(sel.quotas || {}).map(([k, n]) => k + ' ' + n).join(', ') + '; pediatrics raised for the search tasks; a specialty stays below its quota where too few pass the rules, and a CMS group of 2 or 3 is kept together where its other members pass, which puts a few above it), ' +
      'spread over ZIPs and groups, at most two addresses per provider; a chosen clinician the rule cannot show is replaced by the next of its specialty. ' + K_TEXT(sel) + ' ' + ROSTER_TEXT(sel) +
      ' Dentists: CMS lists ' + c.specialties.dentistry.slice_primary + ' in the slice and ' + (sel.eligible_by_specialty.dentistry || 0) + ' pass, so ' + sel.dentists_added.length +
      ' invented dentists complete five.' + why + ' Clinicians first seen in the 2026-12 release are left out ' +
      '(they could not be listed at the clock). Reviews, hours, closures, plans and the household are generated (seed generator, PRNG seed ' + side.prng_seed + ').',
    product_counts: [{kind: 'providers',
      query: 'Zocdoc\'s own count: N/A. ' + ZOCDOC_PAGES + '. Standing in: CMS distinct clinicians in the la-westside slice (28 ZIPs around 90034) whose primary specialty is one of the 25 Visitwise specialties, release 2026-12-04',
      count: c.slice.clinicians_in_a_25_specialty, captured: '2026-12-18'}],
    not_collected: NOT_COLLECTED.map(kind => ({kind, reason: KINDS.find(k => k.kind === kind).reason.split('. Zocdoc publishes')[0] + '. Zocdoc publishes this kind, ' +
      'but its Terms of Use (sections 7.2, 11 and 12) forbid collecting it.', status: PROPOSAL_STATUS})),
    leak_scan: current?.leak_scan ?? {run_at: null, terms: 0, hits: null, covers: []},
    note: 'Sources are declared once, in contribution/dataset.json. local_collection, local_distributions and leak_scan are written by collect_stats.py from raw/cms ' +
      '(the CMS file and the parsed.jsonl that tools/build-cms.cjs writes, both kept outside the repository; its kinds are providers, practices and locations). The kinds ' +
      'Zocdoc publishes but whose collection its terms forbid (carriers, plans, hours, closures, reviews) are entered with public: true and listed in not_collected; ' +
      'no records of these kinds were collected, so check_real_data.py fails on them (no collection date, no local collection statistics), and tools/real-data.cjs reports that ' +
      'result as it is. Core loads every kind (' + fmt(require('../plugin.cjs').records(seed).length) + ' records, counted in evidence/coverage/seed-1.md).',
    clocks: {[SEED]: CLOCK},
    product_domains: ['zocdoc.com'],
    pictures: {policy: 'No photographs or logos. Practice and carrier marks are drawn by the GUI from generated parameters (initials, shape, hue); provider avatars are generated drawings keyed by the provider id.',
      licence: 'CC0-1.0'},
    ...(current?.local_distributions ? {local_distributions: current.local_distributions} : {})
  };
}

// ---------------------------------------------------------------------------------------------------
// record-kinds.md
function recordKinds(seed, side, labels, man, verdict) {
  const c = side.cms_counts;
  const lc = Object.fromEntries((man.local_collection || []).map(x => [x.kind, x]));
  const split = rows => { const t = {real: 0, mixed: 0, filled: 0, synthetic: 0}; for (const r of rows) t[labels[String(r.id ?? r.slot_id)].label]++; return t; };
  const sp = t => fmt(t.real) + ' / ' + fmt(t.mixed) + ' / ' + fmt(t.filled) + ' / ' + fmt(t.synthetic);
  // listed_since as the pages show it: a date after the first archived release (2025-01-16) comes from a CMS release.
  const cmsProv = seed.providers.filter(p => labels[p.id].label === 'mixed');
  const fromRelease = cmsProv.filter(p => p.listed_since > '2025-01-16').length, filledListed = cmsProv.length - fromRelease;
  const composites = seed.practices.filter(pr => side.practices[pr.id]?.composite).length;
  const L = [], row = x => L.push('| ' + x.join(' | ') + ' |');
  L.push('# Record kinds: Visitwise, mirroring Zocdoc', '');
  L.push('Written by `tools/real-data.cjs` (do not edit by hand).', '');
  L.push('Collected: the CMS Doctors and Clinicians National Downloadable File, release 2026-12-04, at ' + CMS.collected_at + ', its eight archived quarterly releases at ' +
    ARCHIVES.collected_at + ', and the Census TIGER/Line and Gazetteer 2026 files at ' + CENSUS.collected_at + ' (UTC; `data/PROVENANCE.md`). The CMS download (' + CMS.collected_at.slice(11) + ') ' +
    'predates our reply in the PR (10:04Z) that proposed the exception below; the CMS file is a source the approved plan names. ' +
    ZOCDOC_PAGES.replace('evidence/layout/README.md', '`evidence/layout/README.md`') + '. ' +
    'Seed: `apps/visitwise/' + SEED + '` (`tools/generate-seeds.cjs --seed 1`), with its scheduled events `seeds/seed-1.events.json`.');
  L.push('Window: 2025-01-01 to 2026-12-31. Counting timezone: ' + ZONE + ' (`timezone` in `real-data.json`). Clock: ' + CLOCK + '.', '');
  row(['Record kind', 'Public?', 'Time-sensitive?', 'Source IDs / URLs', 'Collected locally', 'In the seed', 'Real / mixed / filled / synthetic', 'Reason if synthetic']);
  row(['---', '---', '---', '---', '---:', '---:', '---', '---']);
  const local = k => lc[k] ? fmt(lc[k].records) + ' rows of `parsed.jsonl` (' + (k === 'providers' ? fmt(c.la_county.clinicians) + ' clinicians' : k === 'practices' ? 'CMS groups' : 'CMS addresses') + ', Los Angeles County)' : 'run collect_stats.py';
  row(['providers', 'yes', 'yes (directory listing)', '`' + CMS.source_id + '`, `' + ARCHIVES.source_id + '` (listed_since only); https://data.cms.gov/provider-data/dataset/mj5m-pzi6', local('providers'),
    fmt(seed.providers.length), sp(split(seed.providers)), side.selection.dentists_added.length + ' invented dentists (CMS has ' + c.specialties.dentistry.slice_primary + ' in the slice; ' +
      (side.selection.eligible_by_specialty.dentistry || 0) + ' pass k >= 3)']);
  row(['practices', 'yes', 'no', '`' + CMS.source_id + '`', local('practices'), fmt(seed.practices.length), sp(split(seed.practices)), composites + ' composite practices (invented groupings of single providers from different CMS groups of one size band) and the 2 invented dentists\' practices']);
  row(['locations', 'yes', 'yes (directory listing)', '`' + CMS.source_id + '`, `' + CENSUS.source_id + '` (point inside the ZIP)', local('locations'), fmt(seed.locations.length), sp(split(seed.locations)), '2: the invented dentists\' addresses']);
  row(['metro ZIP table (`metro.zips`)', 'yes', 'no', '`' + CENSUS.source_id + '`, `visitwise-authored` (neighborhoods)', '295 ZCTAs in `data/zcta.json`', fmt(seed.metro.zips.length),
    'real (Census) with ' + side.neighborhoods_filled.length + ' neighborhood names filled; no record IDs, not a checked kind', 'Census names no neighborhood inside a city; the hand-authored table in `tools/seed-text.cjs` fills them']);
  row(['specialties, visit reasons (package data `data/`)', 'yes', 'no', '`' + CMS.source_id + '` (mapping), our wording', 'see `data/PROVENANCE.md`', 'package data', 'not a checked kind', 'labels in our own words']);
  const syn = (name, kind, ts) => { const k = KINDS.find(x => x.kind === kind); const rows = k.path.split('.').reduce((o, x) => o[x], seed);
    row([name, k.published_by_product ? 'yes (published by Zocdoc); not collected' : 'no', ts, '`seed-generator`, `visitwise-authored`', k.published_by_product ? 'none' : '',
      fmt(rows.length), sp(split(rows)), k.reason]); };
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
  L.push('Re-identification rule (every CMS-derived provider): the facts a page shows that a reader could match against the public CMS file are the shown specialty set, ' +
    'credential class, gender, shown graduation band, the ZIP and mailing city of every shown address (and how many), the practice-size band (1, 2-5, 6-20, 21-100, 100+; the exact CMS ' +
    'group size is never shown), video visits yes or no and, where shown, the CMS release that first lists the clinician ("Listed on Visitwise since"). The generator and the CMS ' +
    'file are public, so a reader can replay the fallback rule for every eligible clinician of the slice: k is the number of distinct clinicians the rule shows with exactly the ' +
    'same key, and every seeded provider has k >= 3 (smallest k ' + side.selection.k_min_seen + '; the plain count of county clinicians sharing the key is never smaller; ' +
    '`generate-seeds.cjs --check` recomputes both from the finished records). Fallbacks, only where needed and in this order: fill the listing date (drawn before 2025 from the ' +
    'shown band only) instead of showing the release, hide the secondary specialties, widen the band to ten years, drop the band; each step first with two addresses, then with ' +
    'one. A clinician whose class would hold fewer than 3 at every step is not shown. Video status and ZIPs are never changed. ' + ROSTER_TEXT(side.selection), '');
  L.push('Which fallback a given provider took is not published anywhere (labels name the same changed fields on every provider). Totals over the ' + fmt(cmsProv.length) +
    ' CMS-derived providers, not per provider or per specialty (a provider can take more than one step):', '');
  row(['Step', 'Providers']); row(['---', '---:']);
  for (const [k, name] of STEPS) row([name, fmt(side.selection.fallback_totals[k])]);
  L.push('');
  L.push('Dropped bands are not counted: no seeded clinician lacks a CMS band, so that count would say that every page without a band hides one. k under the rule, providers by k: ' +
    Object.entries(side.selection.k_histogram).map(([k, n]) => 'k ' + k + ': ' + n).join(', ') + '. `generate-seeds.cjs --check` also reads every committed file of the package and the ' +
    'CMS side of the example pictures for any per-provider fact beyond the displayed key, and recomputes k on the union (smallest ' + side.selection.k_min_seen + ' when the files say nothing more).', '');
  L.push('The product\'s own count for the same query: ' + man.product_counts[0].query + '. Count used: ' + fmt(man.product_counts[0].count) + ' (' + man.product_counts[0].captured + ' UTC). ' +
    'The seed holds ' + fmt(seed.providers.length) + ' providers; per specialty, CMS primary counts in the slice are in `evidence/coverage/seed-1.md`.', '');
  L.push('Advisory notes and exceptions:', '');
  L.push('- **Kinds Zocdoc publishes but we did not collect.** Reviews, hours (and the open slots computed from them), closures, insurance carriers and plans are public on Zocdoc. ' +
    'Zocdoc\'s Terms of Use (sections 7.2, 11 and 12) forbid collecting them and CMS publishes none of them, so they are generated. We proposed keeping them synthetic in ' +
    'PR comment ' + PROPOSAL_URL + ' (2026-12-18, 10:04Z); the reviewer has not yet answered. `real-data.json` enters them with `public: true` and lists them in ' +
    '`not_collected`; their labels are synthetic with that reason. The check counts a public kind only with a local collection behind it, so it fails on each of them ' +
    '(no collection date, no local collection statistics). Result: ' + verdict.text + '.');
  L.push('- **Mixed, not real.** Every CMS-derived provider and location, and every practice of one CMS group, is `mixed`: the facts a reader could check (specialty, credential, ' +
    'gender, graduation band, telehealth, ZIP, mailing city, group-size band and, for practices of one group, which providers share it) are kept; names, streets, phones and ' +
    'booking facts are invented so that no real clinician, practice or address is published. The ' + composites + ' composite practices are invented groupings whose only ' +
    'CMS-derived fact is the size band their providers\' groups share, so they are labeled `synthetic` with that reason. Streets are invented (in the campus ZIP 90095, ' +
    'a campus street name with an invented building number) and none is a CMS address. Every CMS-derived provider\'s label lists the same `fields` (every field that is ' +
    'invented or that the rule may coarsen or fill), so no label tells which fallback a provider took.');
  L.push('- **listed_since.** ' + fromRelease + ' CMS-derived providers are dated between the release before and the release that first lists them. The other ' + filledListed +
    ' have a date before 2025, drawn from the shown graduation band and a seeded draw only: clinicians already in the first archived release (2025-01-16, "January 2025 or ' +
    'earlier"), and clinicians whose release the rule does not show. Which of the two a provider is, is not published; no hidden fact enters the date. The 2 invented ' +
    'dentists have generated dates. The month table of the check uses listed_since, so these months are in the past and count real + mixed + filled.');
  L.push('- **Location city** is the CMS mailing city (Venice, Playa Vista, Marina del Rey, West Hollywood ...), not the Census place; the neighborhood comes from Census where it names one ' +
    'and from the hand-authored ZIP table in `tools/seed-text.cjs` elsewhere (' + side.neighborhoods_filled.length + ' ZIPs, labeled filled in this table; `metro.zips` has no record IDs).');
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
  L.push('node tools/real-data.cjs --check       # everything current; the check fails only on the five kinds not collected');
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
  return {status: r.status, stdout: r.stdout, stderr: r.stderr, verdict: verdictOf(r.stdout)};
}
// The checker's result, read against the failures the five kinds not collected must produce.
function verdictOf(stdout) {
  const at = stdout.indexOf('## Evidence checks');
  const fails = at < 0 ? ['no evidence-check section in the output'] : stdout.slice(at).split('\n').filter(l => l.startsWith('- ')).map(l => l.slice(2).trim());
  const other = fails.filter(f => !EXPECTED_FAILS.includes(f)), missing = EXPECTED_FAILS.filter(f => !fails.includes(f));
  const ok = !other.length && !missing.length;
  const n = NOT_COLLECTED.length;
  const text = ok ? 'check_real_data: FAIL only on ' + n + ' published kinds not collected (proposed exception, awaiting reviewer)'
    : !fails.length ? 'check_real_data: PASS, although the ' + n + ' kinds not collected should fail; the manifest no longer matches tools/real-data.cjs'
      : 'check_real_data: FAIL on ' + other.length + ' other check' + (other.length === 1 ? '' : 's') + ' besides the ' + n + ' published kinds not collected' +
        (missing.length ? ' (' + missing.length + ' of their expected failures missing)' : '') + ': ' + other.join('; ');
  return {ok, text};
}
// The result, appended to the checker's own Markdown and shown at the top of its HTML.
const RESULT_NOTE = v => v.text + '. Carriers, plans, templates, exceptions and reviews are published by Zocdoc and declared public, but no records of these kinds were collected; ' +
  'keeping them synthetic is ' + PROPOSAL_STATUS + '. Their ten failures above (no collection date, no local collection statistics) are expected; any other failure is not.';
const reportMd = r => r.stdout + '\n## Result, read by tools/real-data.cjs\n\n' + RESULT_NOTE(r.verdict) + '\n';
const escHtml = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const reportHtml = (html, r) => html && html.replace(/<body[^>]*>/, m => m + '\n<p style="border:2px solid #b00020;padding:8px 12px;margin:12px;font:14px/1.4 sans-serif">' +
  '<b>Result, read by tools/real-data.cjs:</b> ' + escHtml(RESULT_NOTE(r.verdict)) + '</p>');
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
    const tmpHtml = APP_REL + '/evidence/data/.real-data-report.check.html';
    const r = runCheck(tmpHtml, examples);
    const html = fs.existsSync(path.join(REPO, tmpHtml)) ? fs.readFileSync(path.join(REPO, tmpHtml), 'utf8') : null;
    fs.rmSync(path.join(REPO, tmpHtml), {force: true});
    // record-kinds.md quotes the result of the default run (three drawn examples).
    const rDefault = examples === null ? r : runCheck(tmpHtml, null);
    fs.rmSync(path.join(REPO, tmpHtml), {force: true});
    same('evidence/data/record-kinds.md', recordKinds(b.seed, b.side, b.labels, present || man, rDefault.verdict));
    if (!r.verdict.ok) fails.push(r.verdict.text);
    if (examples === null) { same('evidence/data/real-data-report.md', reportMd(r)); same('evidence/data/real-data-report.html', reportHtml(html, r)); }
    console.log(JSON.stringify({check_real_data_exit: r.status, result: r.verdict.text, stale_or_failed: fails.length}));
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
  const htmlRel = 'evidence/data/real-data-report.html';
  const r = runCheck(APP_REL + '/' + htmlRel, examples);
  write('evidence/data/real-data-report.md', reportMd(r));
  write(htmlRel, reportHtml(current(htmlRel), r));
  const rDefault = examples === null ? r : runCheck(APP_REL + '/.real-data-report.default.html', null);
  fs.rmSync(path.join(APP_DIR, '.real-data-report.default.html'), {force: true});
  write('evidence/data/record-kinds.md', recordKinds(b.seed, b.side, b.labels, written, rDefault.verdict));
  process.stderr.write(r.stderr);
  const tail = r.stdout.slice(r.stdout.indexOf('## Evidence checks'));
  console.log('wrote contribution/dataset.json, evidence/data/labels.json, ' + manPath + ', evidence/data/record-kinds.md, evidence/data/real-data-report.md, evidence/data/real-data-report.html');
  console.log(tail.trim());
  console.log(r.verdict.text);
  process.exit(r.verdict.ok ? 0 : 1);
}

if (require.main === module) main();
module.exports = {KINDS, labelsFor, datasetDoc, planCounts, seedKindCounts, CMS, ARCHIVES, CENSUS};
