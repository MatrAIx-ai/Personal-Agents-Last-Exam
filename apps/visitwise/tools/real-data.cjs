#!/usr/bin/env node
'use strict';
// Real-data evidence for Visitwise v2 in the env-real-data format (skills/env/skills/env-real-data), and the
// package's contribution/dataset.json.
//
//   node tools/real-data.cjs [--raw <raw>] [--examples N]   write the evidence, then run the skill's check
//   node tools/real-data.cjs --check [--examples N]          require every written file to be current and the check
//                                                            to fail on nothing but the pending items below
//
// Writes:
//   contribution/dataset.json           every source once (the Zocdoc pages, the CMS file and its archives, Census,
//                                       the seed builder, the hand-authored banks, the rewrites, the smoke fixture).
//                                       Its record count stays the smoke fixture's (fixtures/minimal.json, which Core
//                                       loads with it); each seed loads with this file re-scoped to it (tools/coverage.cjs).
//   evidence/data/labels.json           one label per record ID of every seed
//   evidence/data/real-data.json        the manifest; local_collection, local_distributions and leak_scan are left to
//                                       the skill's collect_stats.py and kept as it wrote them
//   evidence/data/record-kinds.md       the record-kinds table, the data report's notes (discovery-only providers left
//                                       out, the household roles, the held sources)
//   evidence/data/real-data-report.md, real-data-report.html   the output of check_real_data.py
// With --raw (the contributor's raw folder, kept outside the repository), it first runs collect_stats.py --write on
// <raw>/visitwise-work/parsed.jsonl, which tools/build-seeds.cjs writes from the saved pages (tools/seed-parsed.cjs),
// with the pages themselves under <raw>/zocdoc. The Python scripts run with -I (isolated); only the skill's scripts
// directory is put on sys.path.
//
// Per-record facts come from seeds/seed-<n>.json and their sidecars seeds/seed-<n>.provenance.json (written by
// tools/build-seeds.cjs). Node built-ins only, deterministic.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const APP_DIR = path.join(__dirname, '..');
const REPO = path.join(APP_DIR, '..', '..');
const APP_REL = 'apps/visitwise';
const SKILL = path.join(REPO, 'skills', 'env', 'skills', 'env-real-data', 'scripts');
const ZONE = 'America/Los_Angeles';
const readText = rel => fs.readFileSync(path.join(APP_DIR, rel), 'utf8');
const readJson = rel => JSON.parse(readText(rel));
const fmt = n => Number(n).toLocaleString('en-US');
const PR = 'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470';

// Sources. The CMS file every CMS-derived fact was read from, with the size and SHA-256 recorded in
// data/PROVENANCE.md; retrieval times are the Date header saved with each download (raw/cms/*.headers.txt).
const ZOCDOC = {source_id: 'zocdoc-pages'};
const CMS = {source_id: 'cms-ndf-2026-12-04', page: 'cms/2026-12-04/DAC_NationalDownloadableFile.csv', bytes: 908990004,
  sha256: '5069ba74f0926e08f838a363a8503db9e9c3ad6466d70484ea01285364914015', collected_at: '2026-12-18T09:40:34Z'};
const ARCHIVES = {source_id: 'cms-ndf-archives', collected_at: '2026-12-18T09:43:31Z',
  releases: ['2025-01-16', '2025-04-17', '2025-07-30', '2025-10-23', '2026-01-28', '2026-04-09', '2026-07-09', '2026-10-15']};
const CENSUS = {source_id: 'census-tiger-gazetteer-2026', collected_at: '2026-12-18T09:43:05Z'};
// Approved public sources whose download waits for the reviewer's answer on how pages may be collected.
const HELD = [
  {name: 'NPPES NPI Registry (CMS)', use: 'NPIs and practice addresses for providers whose profile shows no NPI and who are not in the CMS Doctors and Clinicians file; the bulk file is preferred, else the API for the joined NPIs, cached', status: 'approved as a public CMS file; download held until the reviewer answers'},
  {name: 'U.S. Census Bureau Geocoder', use: 'a map point for an office whose page shows none (otherwise the Zocdoc map point is kept)', status: 'download held until the reviewer answers; the dev seed uses the Census ZIP centroid instead'}
];

// The scope agreed with the reviewer on PR #470 on 2026-12-21 (apps/visitwise/README.md, "Deviations from the approved
// plan", "Revised scope"), condensed for contribution/dataset.json's description, whose schema allows no other key.
const REVISED_SCOPE = dev => 'Revised scope (agreed with the reviewer on PR #470 on 2026-12-21, under the rule merged in #633): the catalog becomes thousands of ' +
  'providers across Los Angeles County, split across seeds each under the 2 MiB env.load_seed cap, with public business facts (clinician and practice names, ' +
  'street addresses, map points, practice phones) and what Zocdoc publishes about each provider (photograph, rating and sub-ratings, review count, ' +
  'accepted plans and languages, and each review\'s rating, date and reviewer) kept exactly as displayed; review text and the About text are rewritten ' +
  'with the same meaning (text_policy rewritten, env-real-data rule 10) unless the reviewer asks for them verbatim. Office hours and closures, which Zocdoc\'s pages do not publish, the open times generated inside ' +
  'them and the household\'s records stay synthetic, labelled with that reason. How the Zocdoc-published fields may be collected waits for the reviewer\'s ' +
  'answer; ' + (dev ? 'until then the seeds are a development build from the five pages saved on 2026-12-18.' : 'the seeds below hold the pages saved since.');

// Evidence errors the check reports today that are known and pending, each with its reason. Anything else fails --check.
// None now: the rule-12 pictures exist (evidence/data/example-pictures.cjs); a newly drawn record without one fails.
const PENDING = [];

// ---------------------------------------------------------------------------------------------------
function loadSeeds() {
  const files = fs.readdirSync(path.join(APP_DIR, 'seeds')).filter(f => /^seed-\d+\.json$/.test(f)).sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  if (!files.length) throw new Error('no seeds/seed-<n>.json (run node tools/build-seeds.cjs)');
  const seeds = files.map(f => {
    const rel = 'seeds/' + f, side = readJson(rel.replace(/\.json$/, '.provenance.json'));
    if (side.schema !== 'visitwise.provenance.v2') throw new Error(rel + ': sidecar is not visitwise.provenance.v2');
    return {rel, data: readJson(rel), side};
  });
  // The one clock (data/clock.json): every seed must have been built on it.
  const clock = readJson('data/clock.json').virtual_now;
  const off = seeds.filter(s => s.data.virtual_now !== clock);
  if (off.length) throw new Error(off.map(s => s.rel).join(', ') + ' not built on data/clock.json ' + clock + ' (run node tools/build-seeds.cjs)');
  return seeds;
}
const pagesOf = seeds => {
  const m = new Map();
  for (const s of seeds) for (const p of s.side.inputs.zocdoc_pages) m.set(p.sha256, p);
  return m;
};
const kindCounts = d => ({carriers: d.carriers.length, plans: d.plans.length, practices: d.practices.length, locations: d.locations.length, providers: d.providers.length,
  templates: d.templates.length, exceptions: d.exceptions.length, reviews: d.reviews.length, patients: d.household.patients.length, appointments: d.appointments.length,
  fees: d.fees.length, notices: d.notices.length});

// ---------------------------------------------------------------------------------------------------
// contribution/dataset.json
function datasetDoc(seeds) {
  const plugin = require('../plugin.cjs');
  const minimal = readJson('fixtures/minimal.json');
  const pages = [...pagesOf(seeds).values()];
  const used = pages;
  const savedAt = used.map(p => p.saved_at).sort().pop();
  const dev = seeds.some(s => s.side.dev);
  const perSeed = seeds.map(s => s.rel + ' (' + s.side.region.id + ', ' + fmt(plugin.records(s.data).length) + ' records: ' +
    Object.entries(kindCounts(s.data)).map(([k, n]) => fmt(n) + ' ' + k).join(', ') + '; ' + fmt(s.side.bytes) + ' bytes)').join('; ');
  const kinds = [...new Set(used.map(p => p.kind === 'other' ? 'home page' : p.kind))].join(', ');
  return {
    schema_version: 'pale.dataset.v1',
    dataset_id: 'visitwise-minimal',
    version: '1.0.0',
    description: 'Visitwise package dataset. Its records are the smoke fixture fixtures/minimal.json (' + plugin.records(minimal).length +
      ' hand-authored records, source fixture-authored), which Core loads with this file. ' + REVISED_SCOPE(dev) + ' The evaluation seeds are ' + perSeed +
      ', built by tools/build-seeds.cjs from the Zocdoc pages saved in the author\'s own browser session and the CMS Doctors and Clinicians file; each loads ' +
      'with this file re-scoped to it (tools/coverage.cjs). Labels per record: apps/visitwise/evidence/data/labels.json; the data report is ' +
      'apps/visitwise/evidence/data/record-kinds.md and real-data-report.md.',
    record_source_ids: ['fixture-authored'],
    sources: [
      {source_id: ZOCDOC.source_id, kind: 'collected',
        description: 'Zocdoc pages (www.zocdoc.com) saved as MHTML in the author\'s own browser session, not signed in: ' + used.length + ' pages (' + kinds + '), saved ' +
          [...new Set(used.map(p => p.saved_at.slice(0, 10)))].join(', ') + ' (file SHA-256 in each seeds/seed-<n>.provenance.json), read by tools/zocdoc-parse.cjs. ' +
          'Kept as displayed: clinician and practice names, street addresses, map points, practice phones, specialties, languages, gender, the carriers and plans ' +
          'a page lists, ratings and review counts, each review\'s rating, date and reviewer label, highlights, education, certifications, affiliations, visit ' +
          'reasons and the provider photograph. Rewritten with the same meaning: review text and the About text (source visitwise-rewrites). Not published by ' +
          'Zocdoc, so generated: office hours, closures and the open times inside them (their fill rate calibrated to the open-slot counts the pages show). ' +
          'Zocdoc does not endorse Visitwise.',
        uri: 'https://www.zocdoc.com/',
        license: 'Zocdoc Terms of Use. Facts are kept as published and expression is rewritten (env-real-data rule 10); provider photographs remain their owners\' ' +
          '(pictures in evidence/data/real-data.json). Which collection method PALE accepts for these fields was asked on ' + PR + ' and awaits the reviewer\'s answer.',
        usage: 'review_required',
        collection: {method: 'Pages saved as MHTML ("Webpage, Single File") in the author\'s own browser session, not signed in; nothing fetched by a script', collected_at: savedAt},
        generation: null},
      {source_id: CMS.source_id, kind: 'collected',
        description: 'CMS Doctors and Clinicians National Downloadable File, release 2026-12-04 (Provider Data Catalog dataset mj5m-pzi6), ' + fmt(CMS.bytes) +
          ' bytes, SHA-256 ' + CMS.sha256 + '. Each Zocdoc provider is joined to its Los Angeles County row by NPI, or by name and office ZIP (tools/seed-catalog.cjs). ' +
          'Used: the NPI where the profile shows none, gender where the page shows none (checked where both do), the group\'s name, PAC ID and size band for a ' +
          'practice the pages do not name, and the group\'s phone where the page shows none. CMS does not endorse Visitwise.',
        uri: 'https://data.cms.gov/provider-data/dataset/mj5m-pzi6',
        license: 'Public domain (U.S. Government work); CMS credited as the source; no endorsement implied', usage: 'permitted',
        collection: {method: 'Official CSV download (URL from the Provider Data Catalog metastore API), parsed by tools/build-cms.cjs and indexed by tools/cms-index.cjs', collected_at: CMS.collected_at},
        generation: null},
      {source_id: ARCHIVES.source_id, kind: 'collected',
        description: 'Eight archived quarterly releases of the same file (' + ARCHIVES.releases.join(', ') + '; SHA-256 in data/PROVENANCE.md). Used only for the ' +
          'release in which each joined clinician first appears in Los Angeles County, which dates the provider\'s listed_since; nothing else is taken from them.',
        uri: 'https://data.cms.gov/provider-data/api/1/archive/aggregate/theme/doctors-clinicians/relative',
        license: 'Public domain (U.S. Government work); CMS credited as the source; no endorsement implied', usage: 'permitted',
        collection: {method: 'Official archive zips (dataset-archives/theme/doctors-clinicians/doctors-clinicians_<date>.zip), read by tools/build-cms.cjs', collected_at: ARCHIVES.collected_at},
        generation: null},
      {source_id: CENSUS.source_id, kind: 'collected',
        description: 'U.S. Census Bureau TIGER/Line Shapefiles 2026 (ZCTA, county), 2026 Gazetteer files and the 2020 ZCTA relationship files (URLs and SHA-256 in ' +
          'data/PROVENANCE.md). Used for the Los Angeles County ZIP list, ZIP centroids and city names (data/zcta.json), the regions that split the seeds ' +
          '(data/regions.json), and, in a development seed only, the ZIP centroid of an office whose page shows no map point.',
        uri: 'https://www2.census.gov/geo/tiger/TIGER2026/', license: 'Public domain (U.S. Government work); TIGER/Line terms, Technical Documentation chapter 1',
        usage: 'permitted', collection: {method: 'Official downloads, read by tools/build-geo.cjs', collected_at: CENSUS.collected_at}, generation: null},
      {source_id: 'seed-generator', kind: 'synthetic',
        description: 'tools/build-seeds.cjs with tools/seed-synthetic.cjs: deterministic (seeded PRNG). Generates office hours by specialty and their closures, ' +
          'each provider\'s fill rate (calibrated to the open-slot counts per day a saved page shows, where it shows at least three days), practices\' ' +
          'cancellation policies (a no-show fee the provider\'s About text states is kept) and intake questions, the household\'s visits with their history, ' +
          'fees and notices, and the scheduled practice-side events (seeds/seed-<n>.events.json).',
        uri: null, license: 'CC0-1.0', usage: 'permitted', collection: null,
        generation: {method: 'deterministic seeded generator', tool: 'apps/visitwise/tools/build-seeds.cjs', tool_version: '2.0.0', seed: seeds[0].side.prng_seed,
          parameters: {seeds: seeds.map(s => s.rel), regions: seeds.map(s => s.side.region.id), virtual_now: readJson('data/clock.json').virtual_now,
            clock_reason: seeds[0].side.clock.reason, clock_file: 'apps/visitwise/data/clock.json', max_bytes: 1992294, dev: dev}}},
      {source_id: 'visitwise-authored', kind: 'synthetic',
        description: 'Hand-authored banks, in our own words: tools/seed-text.cjs (intake questions, notice templates), the household\'s visit intents (tools/seed-synthetic.cjs), ' +
          'tools/v1-package-data.json (the v1 visit reasons, kept for specialties whose saved profiles list none) and tools/specialty-map.cjs (the CMS ' +
          'specialties and search words matched to each of Zocdoc\'s 72 specialties).',
        uri: null, license: 'CC0-1.0', usage: 'permitted', collection: null,
        generation: {method: 'manual', tool: 'apps/visitwise/tools/seed-text.cjs, tools/seed-synthetic.cjs (INTENTS), tools/v1-package-data.json and tools/specialty-map.cjs', tool_version: '2.0.0', seed: null, parameters: {}}},
      {source_id: 'visitwise-rewrites', kind: 'synthetic',
        description: 'Review text and About text rewritten by the author with the same meaning and new words (text_policy rewritten): the rewrite stage of ' +
          'tools/seed-catalog.cjs reads them from the raw folder (visitwise-work/rewrites.json), each keyed to its source text\'s SHA-256, so a changed page ' +
          'text goes back on the queue. tools/leak-check.cjs checks that no 8-word prose run of a saved text is left in the package.',
        uri: null, license: 'CC0-1.0', usage: 'permitted', collection: null,
        generation: {method: 'manual', tool: 'apps/visitwise/tools/seed-catalog.cjs (rewrite stage)', tool_version: '2.0.0', seed: null, parameters: {}}},
      {source_id: 'fixture-authored', kind: 'synthetic', description: 'Hand-authored smoke fixture fixtures/minimal.json: fictional providers, practices, plans and one household. No real person.',
        uri: null, license: 'CC0-1.0', usage: 'permitted', collection: null,
        generation: {method: 'manual', tool: 'fixture authoring (apps/visitwise/fixtures/minimal.json)', tool_version: '1.0.0', seed: null, parameters: {}}}
    ],
    transformations: [
      'tools/zocdoc-parse.cjs: the saved pages to parsed records (listings, profiles, specialties, photos) in the raw folder.',
      'tools/seed-catalog.cjs: one record per provider (a video-only twin merged by NPI or name and specialty); providers without a Los Angeles County office left out; ' +
        'joined to the CMS file by NPI or by name and office ZIP; practices from the profile, else the CMS group, else the office named on the card, else the clinician; ' +
        'locations with the page\'s map point and phone; carriers and plans as listed (plans marked partial where the page lists only some); review and About text through the rewrite stage.',
      'tools/build-seeds.cjs: one seed per region (data/regions.json, by the first Los Angeles County office), each under 1.9 MiB; in the final seeds only providers with a saved ' +
        'profile; photos to 140 px WebP in gui/public/photos/; hours, closures, fill rates, policies, intake questions, the household and its records generated (seed-generator); ' +
        'virtual_now the day after the latest page was saved, so every published review and profile state lies before the run.',
      'tools/leak-check.cjs: the household is not real people and its contacts are reserved (555-0100..0199, example domains); no 8-word prose run of a saved text; no session value of the saved pages.'
    ],
    expected_counts: {records: plugin.records(minimal).length, assets: 0},
    quality_policy: {duplicate_records: 'allow', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and reuse permissions.'}
  };
}

// ---------------------------------------------------------------------------------------------------
// Record kinds (real-data.json `kinds`), with the parsed.jsonl kind names.
const PRIVATE = 'the household\'s own records (the Lin family of fixtures/binding.json); Zocdoc never publishes them, so all are generated by tools/build-seeds.cjs';
const KINDS = [
  {kind: 'providers', path: 'providers', id_field: 'id', date_field: null, public: true, catalogue: true, time_sensitive: true,
    filters: ['primary_specialty_id', 'telehealth'], distribution_fields: ['primary_specialty_id', 'gender', 'telehealth'],
    text_fields: ['bio'], text_policy: 'rewritten', picture_fields: ['photo'],
    // photo.sha256 is the digest of the shipped file; a hex digest can hold a 10-digit run the check would read as a phone.
    // highlights are Zocdoc's published badge titles ("Excellent wait time"), a fact field kept as displayed.
    public_fields: ['zocdoc_slug', 'npi', 'first_name', 'middle_name', 'last_name', 'suffix', 'display_name', 'credential', 'specialty_label', 'highlights', 'photo.src', 'photo.sha256'],
    identifying_fields: []},
  {kind: 'practices', path: 'practices', id_field: 'id', date_field: null, public: true, time_sensitive: false,
    public_fields: ['name', 'phone', 'cms_group_name', 'org_pac_id'], identifying_fields: []},
  {kind: 'locations', path: 'locations', id_field: 'id', date_field: null, public: true, time_sensitive: false,
    public_fields: ['name', 'street', 'suite', 'city', 'state', 'zip', 'phone'], identifying_fields: []},
  {kind: 'carriers', path: 'carriers', id_field: 'id', date_field: null, public: true, time_sensitive: false, public_fields: ['name'], identifying_fields: []},
  {kind: 'plans', path: 'plans', id_field: 'id', date_field: null, public: true, time_sensitive: true, public_fields: ['name'], identifying_fields: []},
  {kind: 'reviews', path: 'reviews', id_field: 'id', date_field: null, public: true, time_sensitive: false,
    text_fields: ['text'], text_policy: 'rewritten', people_fields: ['author_label'], people: 'as published',
    public_fields: ['author_label', 'date_label'], identifying_fields: []},
  {kind: 'templates', path: 'templates', id_field: 'id', date_field: null, public: true, time_sensitive: true,
    reason: 'weekly office hours behind the open slots; Zocdoc\'s pages show only how many slots are open per day, not the hours, and CMS publishes none, so they are ' +
      'generated by specialty (tools/seed-synthetic.cjs) and each provider\'s fill rate is calibrated to the counts shown; collected locally: those counts'},
  {kind: 'exceptions', path: 'exceptions', id_field: 'id', date_field: 'date', public: false,
    reason: 'closures and extra hours (holidays, time off, blocked hours) are kept in a practice\'s own calendar; neither Zocdoc nor CMS publishes them, so they are generated'},
  {kind: 'patients', path: 'household.patients', id_field: 'id', date_field: null, public: false, people_fields: ['first_name', 'last_name'], people: 'invented',
    reason: 'the household\'s four people and their coverages; ' + PRIVATE},
  {kind: 'appointments', path: 'appointments', id_field: 'id', date_field: 'start', public: false, reason: 'the household\'s visits with their history and intake answers; ' + PRIVATE},
  {kind: 'fees', path: 'fees', id_field: 'id', date_field: 'created_at', public: false, reason: 'late-cancel and no-show fees on the household\'s visits; ' + PRIVATE},
  {kind: 'notices', path: 'notices', id_field: 'id', date_field: 'created_at', public: false, reason: 'confirmations, reminders and practice messages sent to the household; ' + PRIVATE},
  {kind: 'holds', path: 'holds', id_field: 'id', date_field: null, public: false, reason: 'slot holds are run state, made by the agent at run time; empty in the seed'},
  {kind: 'slot_overrides', path: 'slot_overrides', id_field: 'slot_id', date_field: null, public: false, reason: 'slot overrides arrive as Infra events (seeds/seed-<n>.events.json) at run time; empty in the seed'}
];
const rowsOf = (data, k) => k.path.split('.').reduce((o, x) => o[x], data);

// ---------------------------------------------------------------------------------------------------
// Labels.
const CMS_LABEL = {source_id: CMS.source_id, collected_at: CMS.collected_at, page_sha256: CMS.sha256};
const CHANGED_WHY = {
  bio: 'bio is the About text rewritten with the same meaning (text_policy rewritten)',
  fill_rate: 'fill_rate is generated, calibrated to the open-slot counts per day the pages show',
  npi: 'npi is the CMS row\'s, joined by name and office ZIP (the page shows none)',
  gender: 'gender is the CMS row\'s (the page shows none)',
  listed_since: 'listed_since is the first CMS release that lists the clinician in Los Angeles County (cms-ndf-archives)'
};
function labelsFor(seeds) {
  const pages = pagesOf(seeds);
  const zoc = sha => { const p = pages.get(sha); if (!p) throw new Error('page ' + sha + ' not in the sidecars'); return {source_id: ZOCDOC.source_id, collected_at: p.saved_at, page_sha256: sha}; };
  const labels = {};
  const put = (id, l) => {
    const k = String(id), t = JSON.stringify(l);
    if (labels[k] && JSON.stringify(labels[k]) !== t) throw new Error('record ID ' + k + ' has two different labels across seeds');
    labels[k] = l;
  };
  for (const {data, side} of seeds) {
    for (const p of data.providers) {
      const s = side.providers[p.id];
      // Changed: the rewritten bio and the generated fill rate. Facts from the CMS file are real, from another source, and named in the reason.
      const changed = ['bio', 'fill_rate'].filter(f => f !== 'bio' || p.bio);
      const why = [...changed, ...s.fields_not_from_zocdoc.filter(f => f !== 'bio')].map(f => CHANGED_WHY[f] || f + ' is not as the page shows it');
      if (s.discovery_only) why.push('a directory card shows no languages, visit reasons or full plan list, so they are left empty, not invented');
      put(p.id, {label: 'mixed', ...zoc(s.sources[0]), fields: changed, reason: why.join('; ')});
    }
    for (const pr of data.practices) {
      const s = side.practices[pr.id];
      const generated = ['mark', 'policy_versions', 'intake_questions'];
      const base = s.name_basis === 'cms' ? CMS_LABEL : zoc(s.sources[0]);
      const named = {zocdoc: 'the practice as the profile names it', cms: 'the CMS group of the joined clinician (name title-cased; cms_group_name as CMS writes it)',
        'zocdoc-office': 'the office name the card shows', clinician: 'no practice named on the page or in CMS, so the clinician\'s own office, named after the clinician as shown',
        facility: 'a facility listed as the provider itself'}[s.name_basis];
      const fields = s.name_basis === 'clinician' ? ['name', ...generated] : generated;
      const fee = (side.policy_from_about || []).find(x => x.practice_id === pr.id);
      put(pr.id, {label: 'mixed', ...base, fields, reason: 'practice: ' + named + '; its mark, cancellation policy and intake questions are generated' +
        (fee ? ' (the no-show fee is the one the provider\'s About text states)' : '')});
    }
    for (const l of data.locations) {
      const s = side.locations[l.id];
      const fields = [], why = [];
      if (s.coord_source === 'zip-centroid') { fields.push('lat', 'lng'); why.push('the page shows no map point, so the Census ZIP centroid stands in (development seed; the Census geocoder is held)'); }
      // A phone from the CMS group row is a real fact from another source, not a change.
      if (s.phone_source === 'cms') why.push('the page shows no phone, so the phone is the CMS group row\'s (' + CMS.source_id + ')');
      put(l.id, fields.length ? {label: 'mixed', ...zoc(s.sources[0]), fields, reason: why.join('; ')} : {label: 'real', ...zoc(s.sources[0]), ...(why.length ? {reason: why.join('; ')} : {})});
    }
    // Carriers and plans: the page of the first provider that lists them.
    const listing = new Map();
    for (const p of data.providers) {
      for (const a of p.accepted_plans) if (!listing.has('plan:' + a.plan_id)) listing.set('plan:' + a.plan_id, side.providers[p.id].sources[0]);
      for (const c of side.providers[p.id].plans.carriers_shown) if (!listing.has('carrier:' + c)) listing.set('carrier:' + c, side.providers[p.id].sources[0]);
    }
    const searchPage = [...pages.values()].find(p => p.kind === 'search');
    for (const pl of data.plans) put(pl.id, {label: 'real', ...zoc(searchPage && searchPage.sha256 || listing.get('plan:' + pl.id))});
    for (const c of data.carriers) {
      const sha = listing.get('carrier:' + c.id) || (searchPage ? searchPage.sha256 : side.inputs.zocdoc_pages[0].sha256);
      put(c.id, {label: 'real', ...zoc(sha)});
    }
    for (const r of data.reviews) put(r.id, {label: 'mixed', ...zoc(side.providers[r.provider_id].sources[0]), fields: ['text'],
      reason: 'review text rewritten with the same meaning (text_policy rewritten); rating, date, reviewer label and visit type as displayed'});
    for (const t of data.templates) put(t.id, {label: 'synthetic', reason: 'generated weekly hours; Zocdoc shows only the open-slot count per day, to which the fill rate is calibrated'});
    for (const k of KINDS.filter(x => !x.public)) for (const r of rowsOf(data, k)) put(r[k.id_field], {label: 'synthetic'});
  }
  return labels;
}
const labelText = labels => '{\n' + Object.entries(labels).map(([id, l]) => JSON.stringify(id) + ': ' + JSON.stringify(l)).join(',\n') + '\n}\n';

// ---------------------------------------------------------------------------------------------------
// The manifest.
// fresh: collect_stats.py is about to run, so the collected parts it may leave out (local_distributions) start empty.
function manifest(seeds, current, fresh = false) {
  const dev = seeds.some(s => s.side.dev);
  const s0 = seeds[0].side;
  const excluded = s0.excluded;
  const left = s0.left_out.discovery_only;
  const discovery = seeds.reduce((n, s) => n + s.data.providers.filter(p => p.discovery_only).length, 0);
  const total = seeds.reduce((n, s) => n + s.data.providers.length, 0);
  const why = excluded.reduce((m, e) => { m[e.reason] = (m[e.reason] || 0) + 1; return m; }, {});
  return {
    schema: 'pale.real-data.v1',
    app: 'visitwise',
    timezone: ZONE,
    product: 'Zocdoc',
    seed_files: seeds.map(s => s.rel),
    labels: 'evidence/data/labels.json',
    kinds: KINDS,
    local_collection: current?.local_collection ?? [],
    selection: (dev ? 'Development build from the five pages saved on 2026-12-18. ' : '') + 'Every provider of the saved pages with an office in Los Angeles County ' +
      'and a specialty among Zocdoc\'s 72 (left out: ' + Object.entries(why).map(([r, n]) => n + ' ' + r).join(', ') +
      (s0.merged.length ? '; ' + s0.merged.length + ' video-only listing merged into its in-person twin' : '') + '). ' +
      (dev ? 'This build also keeps providers known only from a directory card (discovery_only, ' + discovery + ' of ' + total + '); the final seeds hold only providers with a saved profile. '
        : left + ' providers known only from a directory card are left out, because a card shows no languages, gender, NPI, full plans or visit reasons. ') +
      'Seeds split by region: a provider goes to the region of its first Los Angeles County office (data/regions.json, every county ZIP in one region), each seed under 1.9 MiB. ' +
      'Reviews: every review a saved profile shows, in its order. Hours, closures, fill rates, policies and the household are generated (seed generator, PRNG seed ' + s0.prng_seed + ').',
    product_counts: [{kind: 'providers', query: 'Zocdoc search, 2026-12-18: Pediatrician, Pediatric Consultation, near Los Angeles, CA 90034, Aetna - PPO ("44 In-network providers"; ' +
      'the directory page "pediatricians in Los Angeles, CA" says 315 verified pediatricians)', count: 44, captured: '2026-12-18'}],
    leak_scan: current?.leak_scan ?? {run_at: null, terms: 0, hits: null, covers: []},
    note: 'Sources are declared once, in contribution/dataset.json. local_collection, local_distributions and leak_scan are written by collect_stats.py from the raw folder ' +
      '(the saved pages under zocdoc/ and visitwise-work/parsed.jsonl, which tools/build-seeds.cjs writes; both kept outside the repository). No field is non-public, so ' +
      'identifying_fields is empty and the scan searches zero terms; tools/leak-check.cjs checks what is private now (the household, rewritten text, session values). ' +
      'templates is collected as the open-slot counts per provider and day the pages show (the hours themselves are generated); exceptions (closures) are a practice\'s own calendar. ' +
      'Reviews carry no date_field because a page shows some only as "More than 1 year ago" (submitted_at null, date_label as displayed).',
    clocks: Object.fromEntries(seeds.map(s => [s.rel, s.data.virtual_now])),
    clock_reasons: Object.fromEntries(seeds.map(s => [s.rel, s.side.clock.reason])),
    product_domains: ['zocdoc.com'],
    pictures: {policy: 'Provider portraits as published on the provider\'s Zocdoc profile or card, cropped square and resized to 140 px WebP (tools/build-photos.cjs), served as ' +
      'GUI files from gui/public/photos/ (NOTICE.md there); each provider\'s photo gives the file\'s size and SHA-256. Practice and carrier marks are generated drawings.',
      licence: 'Not openly licensed: the portraits remain their owners\' (the providers and Zocdoc) and are shown as published listing photos in this benchmark\'s local GUI only; ' +
        'whether they may be shipped is part of the collection question awaiting the reviewer (' + PR + ').'},
    held_sources: HELD,
    ...(!fresh && current?.local_distributions ? {local_distributions: current.local_distributions} : {})
  };
}

// ---------------------------------------------------------------------------------------------------
// record-kinds.md: the record-kinds table and the data report's notes.
const ROLE_SPECIALTY = {
  pedA: 'pediatricians (Mia and Leo)', pcpHui: 'family physicians or internists (Hui)', pcpHaoran: 'family physicians or internists (Haoran)', dentist: 'dentists',
  obgynHui: 'OB-GYNs (Hui)', ptHaoran: 'physical therapists (Haoran)', therapistHui: 'therapists or counselors (Hui)', allergist: 'allergists (Leo)', optometrist: 'optometrists',
  dermHui: 'dermatologists (Hui)', entLeo: 'ear, nose and throat doctors (Leo)', orthoHaoran: 'orthopedic surgeons (Haoran)', gastroHaoran: 'gastroenterologists (Haoran)'};
function recordKinds(seeds, labels, man, verdict) {
  const plugin = require('../plugin.cjs');
  const lc = Object.fromEntries((man.local_collection || []).map(x => [x.kind, x]));
  const all = k => seeds.flatMap(s => rowsOf(s.data, k));
  const split = (k, rows) => { const t = {real: 0, mixed: 0, filled: 0, synthetic: 0}; for (const r of rows) t[labels[String(r[k.id_field])].label]++; return t; };
  const sp = t => fmt(t.real) + ' / ' + fmt(t.mixed) + ' / ' + fmt(t.filled) + ' / ' + fmt(t.synthetic);
  const s0 = seeds[0].side, dev = seeds.some(s => s.side.dev);
  const L = [], row = x => L.push('| ' + x.join(' | ') + ' |');
  L.push('# Record kinds: Visitwise, mirroring Zocdoc', '');
  L.push('Written by `tools/real-data.cjs` (do not edit by hand).', '');
  const pages = [...pagesOf(seeds).values()];
  L.push('Collected: ' + pages.length + ' Zocdoc pages saved in the author\'s own browser session on ' + [...new Set(pages.map(p => p.saved_at.slice(0, 10)))].join(', ') +
    ' (' + pages.map(p => '`' + path.basename(p.file) + '` ' + (p.kind === 'other' ? 'home page, no records' : p.kind)).join(', ') + '; not signed in), the CMS Doctors and Clinicians file, release 2026-12-04, at ' +
    CMS.collected_at + ', its eight archived quarterly releases at ' + ARCHIVES.collected_at + ', and the Census TIGER/Line and Gazetteer 2026 files at ' + CENSUS.collected_at +
    ' (UTC; `data/PROVENANCE.md`). The raw pages stay on the contributor\'s machine; their SHA-256 are in `labels.json` and each seed\'s sidecar.' +
    (dev ? ' **Development build:** these seeds come from the five pages of 2026-12-18; collection at county scale waits for the reviewer\'s answer on which method PALE accepts.' : ''));
  L.push('Seeds: ' + seeds.map(s => '`' + s.rel + '` (' + s.side.region.name + ', ' + fmt(plugin.records(s.data).length) + ' records, ' + fmt(s.side.bytes) + ' bytes, clock ' + s.data.virtual_now + ')').join('; ') +
    ', built by `tools/build-seeds.cjs`' + (dev ? ' `--dev --single`' : '') + ', with their scheduled events `seeds/seed-<n>.events.json`. Counting timezone: ' + ZONE + '. Clock: ' + s0.clock.reason, '');
  row(['Record kind', 'Public?', 'Time-sensitive?', 'Source IDs', 'Collected locally', 'In the seeds', 'Real / mixed / filled / synthetic', 'Reason if not real']);
  row(['---', '---', '---', '---', '---:', '---:', '---', '---']);
  const local = k => lc[k] ? fmt(lc[k].records) + ' (' + lc[k].pages + ' page' + (lc[k].pages === 1 ? '' : 's') + ')' : 'run `real-data.cjs --raw`';
  const kind = name => KINDS.find(k => k.kind === name);
  const pubRow = (name, ts, src, reason, label = name) => { const k = kind(name), rows = all(k); row([label, 'yes', ts, src, local(name), fmt(rows.length), sp(split(k, rows)), reason]); };
  pubRow('providers', 'yes (accepting new patients, plans)', '`zocdoc-pages`, `' + CMS.source_id + '`, `' + ARCHIVES.source_id + '`', 'mixed: bio rewritten, fill rate generated; NPI, gender and listed_since from CMS where the page shows none');
  pubRow('practices', 'no', '`zocdoc-pages`, `' + CMS.source_id + '`', 'mixed: mark, policy and intake questions generated; practices the pages do not name take the CMS group, else the clinician\'s own office');
  pubRow('locations', 'no', '`zocdoc-pages`', 'mixed where a ZIP centroid stands in for a missing map point or the CMS phone for a missing phone');
  pubRow('carriers', 'no', '`zocdoc-pages`', '');
  pubRow('plans', 'yes', '`zocdoc-pages`', 'plans are partial: a profile\'s plan list was not opened, so only the plan a search was run with is a plan-level fact; the carriers a card names are kept as accepted carriers');
  pubRow('reviews', 'no', '`zocdoc-pages`, `visitwise-rewrites`', 'mixed: text rewritten with the same meaning');
  pubRow('templates', 'yes', '`seed-generator` (hours), `zocdoc-pages` (open-slot counts)', kind('templates').reason, 'weekly hours (`templates`)');
  const privRow = (label, name) => { const k = kind(name), rows = all(k); row([label, 'no', 'no', '`seed-generator`, `visitwise-authored`', '', fmt(rows.length), sp(split(k, rows)), k.reason]); };
  privRow('closures and extra hours (`exceptions`)', 'exceptions'); privRow('household people (`household.patients`)', 'patients'); privRow('appointments', 'appointments');
  privRow('fees', 'fees'); privRow('notices', 'notices'); privRow('holds', 'holds'); privRow('slot overrides', 'slot_overrides');
  row(['specialties, visit reasons (package data `data/`)', 'yes', 'no', '`zocdoc-pages`, `visitwise-authored`', '72 specialties; ' + fmt(readJson('data/visit-reasons.json').reasons.length) + ' reasons', 'package data', 'not a checked kind',
    'the 72 specialties of Zocdoc\'s directory; reasons as saved profiles list them, else v1\'s own']);
  L.push('');
  const lcs = Object.values(lc);
  L.push('Local collection, per record kind (written by `collect_stats.py` into `real-data.json` from `raw/visitwise-work/parsed.jsonl` and the saved pages): ' + (lcs.length ? lcs.map(x =>
    '`' + x.kind + '` ' + fmt(x.records) + ' records from ' + x.pages + ' page' + (x.pages === 1 ? '' : 's') + ' (' + fmt(x.raw_bytes) + ' bytes; by source ' +
    Object.entries(x.by_source).map(([s, n]) => '`' + s + '` ' + fmt(n)).join(', ') + '; by month ' + Object.entries(x.by_month || {}).map(([m, n]) => m + ' ' + fmt(n)).join(', ') +
    '; collected ' + (x.dates || []).join(', ') + '; raw list SHA-256 `' + x.raw_list_sha256.slice(0, 16) + '…`)').join('; ') + '.' : 'not yet written.'), '');
  L.push('How the seeds were chosen: ' + man.selection, '');
  L.push('The product\'s own count for the same query: ' + man.product_counts[0].query + '. The seeds hold ' + fmt(all(kind('providers')).length) + ' providers.', '');

  // The data report's notes.
  const provs = seeds.flatMap(s => s.data.providers.map(p => ({p, side: s.side.providers[p.id]})));
  const disc = provs.filter(x => x.p.discovery_only);
  L.push('## Data report', '');
  L.push('- **Providers known only from a directory card.** ' + fmt(disc.length) + ' of the ' + fmt(provs.length) + ' providers in ' + (seeds.length === 1 ? 'the seed' : 'the seeds') +
    ' have no saved profile (`discovery_only`). ' + (dev ? 'Under the rule for the final seeds (only providers with a saved profile) they would be left out: ' + fmt(disc.length) +
      ' dropped, ' + fmt(provs.length - disc.length) + ' kept.' : fmt(s0.left_out.discovery_only) + ' such providers were left out.') +
    ' A card shows no languages, NPI, full plan list or visit reasons; those fields are left empty, not invented, and the App offers a discovery-only provider every reason of its specialty.');
  const joins = s0.joins, gc = s0.gender_checks;
  L.push('- **Joins to CMS.** ' + Object.entries(joins).map(([k, n]) => k + ' ' + n).join(', ') + '. Gender: ' + gc.agree + ' agree with CMS, ' + gc.differ.length + ' differ, ' +
    gc.cms_only + ' from CMS only, ' + gc.page_only + ' from the page only, ' + gc.none + ' unknown.');
  const plans = provs.map(x => x.side.plans);
  L.push('- **Plans.** ' + fmt(plans.filter(x => x.partial).length) + ' of ' + fmt(plans.length) + ' providers have a partial plan list (a profile\'s list was not opened, ' +
    'or the provider is known from cards). Plan-level acceptance comes only from a search run with that plan; ' + fmt(plans.filter(x => x.carrier_line_in_seed).length) +
    ' of the partial ones carry the carriers their card or profile names (`accepted_carriers`) and the "+N more" count as shown (`insurance_more_count`), ' +
    'which the "Accepts" line then shows; with a full plan list it comes from the plans. Nothing is filled in.');
  const rv = seeds.reduce((m, s) => { for (const k of ['on_pages', 'stored', 'without_a_published_day']) m[k] = (m[k] || 0) + s.side.reviews[k]; return m; }, {});
  L.push('- **Reviews.** ' + fmt(rv.stored) + ' of the ' + fmt(rv.on_pages) + ' reviews the saved profiles show are stored; ' + fmt(rv.without_a_published_day) +
    ' show only a relative date ("More than 1 year ago"), so `submitted_at` is null and `date_label` is as displayed. Text rewritten with the same meaning; rating, date, reviewer label and visit type as displayed.');
  const rc = seeds[0].side.rewrite_check;
  if (rc) L.push('- **Rewrites in new words.** The build compares every rewritten text with its original and refuses one that shares a run of ' + (rc.max_shared_run + 1) +
    ' or more words (case and punctuation ignored; proper names such as a school or hospital are facts and are left out of the comparison): ' +
    Object.entries(rc.checked).map(([f, n]) => fmt(n) + ' ' + (f === 'bio' ? 'About texts' : 'reviews')).join(' and ') + ' checked, longest shared run ' +
    Math.max(...Object.values(rc.longest_shared_run)) + ' words. Highlights are Zocdoc\'s own badge titles ("Excellent wait time"), kept as displayed like a specialty name; their detail lines are not stored.');
  const fees = seeds.flatMap(s => s.side.policy_from_about || []);
  if (fees.length) L.push('- **Policies stated on a page.** ' + fees.map(f => '`' + f.practice_id + '` keeps the $' + (f.no_show_fee_cents / 100).toFixed(2) + ' no-show fee its provider\'s About text states').join('; ') +
    '; every other cancellation policy is generated.');
  L.push('- **Clock.** ' + seeds.map(s => '`' + s.rel + '` ' + s.data.virtual_now).join(', ') + ': ' + s0.clock.reason + ' It is kept in one place, `data/clock.json`; ' +
    'the builder gives it to every seed, `contribution/dataset.json` and `visitwise.registry.json` take it, and `node tools/build-seeds.cjs --check` fails if any differ. ' +
    'When a later capture lands, `--set-clock` moves it.');
  L.push('- **Held sources.** ' + HELD.map(h => h.name + ' (' + h.use + '): ' + h.status).join('. ') + '.');
  L.push('');
  L.push('Household roles: who fills each in ' + (seeds.length === 1 ? 'the seed' : 'each seed') + ' (`household.roles` in the sidecar). A role with no provider of its specialty in the saved pages needs the real capture; its visits are left out until then.', '');
  row(['Role', 'Specialty', ...seeds.map(s => s.rel)]); row(['---', '---', ...seeds.map(() => '---')]);
  for (const role of Object.keys(ROLE_SPECIALTY)) {
    row(['`' + role + '`', ROLE_SPECIALTY[role], ...seeds.map(s => {
      const id = s.side.household.roles[role];
      if (!id) return 'needs the real capture';
      const p = s.data.providers.find(x => x.id === id);
      return '`' + id + '` ' + p.display_name + (p.discovery_only ? ' (card only: needs its saved profile for the final seeds)' : '');
    })]);
  }
  L.push('');
  L.push('Household plans: ' + seeds.map(s => '`' + s.rel + '` ' + s.side.household.house_plan + (s.side.household.partner_plan !== s.side.household.house_plan ? ' and ' + s.side.household.partner_plan : ' for all four')).join('; ') +
    '. Visit history: ' + seeds.map(s => { const h = {}; for (const a of s.data.appointments) for (const x of a.history || []) h[x.action] = (h[x.action] || 0) + 1; return '`' + s.rel + '` ' + Object.entries(h).map(([k, n]) => k + ' ' + n).join(', '); }).join('; ') +
    '. Scheduled events: ' + seeds.map(s => '`' + s.rel + '` ' + (s.side.plan_dropped ? 'plan dropped (' + s.side.plan_dropped.provider_id + ', ' + s.side.plan_dropped.plan_id + ' from ' + s.side.plan_dropped.effective_from + ', before ' + s.side.plan_dropped.appointment_id + ')' : 'no plan dropped') +
      (s.side.events_missing.length ? '; missing ' + s.side.events_missing.join(', ') : '')).join('; ') + '.', '');
  L.push('Check result: ' + verdict.text + '.', '');
  L.push('Commands (from `apps/visitwise`):', '');
  L.push('```sh');
  L.push('node tools/build-seeds.cjs' + (dev ? ' --dev --single' : '') + ' --check');
  L.push('node tools/leak-check.cjs');
  L.push('node tools/real-data.cjs --raw <raw>   # dataset.json, labels, manifest; collect_stats.py --write on <raw>; check');
  L.push('node tools/real-data.cjs --check       # everything current');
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
function verdictOf(stdout) {
  const at = stdout.indexOf('## Evidence checks');
  const fails = at < 0 ? ['no evidence-check section in the output'] : stdout.slice(at).split('\n').filter(l => l.startsWith('- ')).map(l => l.slice(2).trim());
  const pending = fails.filter(f => PENDING.some(p => f.includes(p.match))), other = fails.filter(f => !pending.includes(f));
  const ok = !other.length;
  const text = !fails.length ? 'check_real_data: PASS'
    : ok ? 'check_real_data: FAIL only on pending items: ' + pending.map(f => f + ' (' + PENDING.find(p => f.includes(p.match)).reason + ')').join('; ')
      : 'check_real_data: FAIL on ' + other.length + ' evidence error' + (other.length === 1 ? '' : 's') + ': ' + other.join('; ');
  return {ok, text, fails};
}
const reportMd = r => r.stdout + '\n## Result, read by tools/real-data.cjs\n\n' + r.verdict.text + '.\n';
const escHtml = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const reportHtml = (html, r) => html && html.replace(/<body[^>]*>/, m => m + '\n<p style="border:2px solid #b00020;padding:8px 12px;margin:12px;font:14px/1.4 sans-serif">' +
  '<b>Result, read by tools/real-data.cjs:</b> ' + escHtml(r.verdict.text) + '.</p>');
const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(APP_DIR, rel)), {recursive: true}); fs.writeFileSync(path.join(APP_DIR, rel), text); };
const current = rel => fs.existsSync(path.join(APP_DIR, rel)) ? fs.readFileSync(path.join(APP_DIR, rel), 'utf8') : null;
const COLLECT_KEYS = ['local_collection', 'local_distributions', 'leak_scan'];
const withoutCollected = o => Object.fromEntries(Object.entries(o).filter(([k]) => !COLLECT_KEYS.includes(k)));
// The records the check drew (its "Examples" section).
const drawnOf = stdout => { const at = stdout.indexOf('## Examples'); if (at < 0) return []; const end = stdout.indexOf('\n## ', at + 3);
  return stdout.slice(at, end < 0 ? undefined : end).split('\n').filter(l => l.startsWith('- ')).flatMap(l => l.split(': ')[1].split(', ')); };

function build() {
  const seeds = loadSeeds();
  const labels = labelsFor(seeds);
  return {seeds, labels, labelText: labelText(labels), datasetText: JSON.stringify(datasetDoc(seeds), null, 2) + '\n'};
}

function main() {
  const args = process.argv.slice(2), check = args.includes('--check');
  const raw = args.includes('--raw') ? path.resolve(args[args.indexOf('--raw') + 1]) : null;
  const examples = args.includes('--examples') ? Number(args[args.indexOf('--examples') + 1]) : null;
  const b = build();
  const manPath = 'evidence/data/real-data.json', present = current(manPath) ? JSON.parse(current(manPath)) : null;
  const man = manifest(b.seeds, present, !check && !!raw);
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
    const rDefault = examples === null ? r : runCheck(tmpHtml, null);
    fs.rmSync(path.join(REPO, tmpHtml), {force: true});
    same('evidence/data/record-kinds.md', recordKinds(b.seeds, b.labels, present || man, rDefault.verdict));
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
    const parsed = path.join(raw, 'visitwise-work', 'parsed.jsonl');
    if (!fs.existsSync(parsed)) throw new Error(parsed + ' is missing (run node tools/build-seeds.cjs)');
    const r = python('collect_stats.py', ['--app', APP_REL, '--raw', raw, '--parsed', parsed, '--write']);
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
  write('evidence/data/record-kinds.md', recordKinds(b.seeds, b.labels, written, rDefault.verdict));
  // Pictures of records the check no longer draws are stale.
  const drawn = new Set(drawnOf(rDefault.stdout)), exDir = path.join(APP_DIR, 'evidence', 'data', 'examples');
  if (fs.existsSync(exDir)) for (const f of fs.readdirSync(exDir)) if (/\.(png|jpe?g)$/.test(f) && !drawn.has(f.replace(/\.(png|jpe?g)$/, ''))) fs.rmSync(path.join(exDir, f));
  process.stderr.write(r.stderr);
  const tail = r.stdout.slice(r.stdout.indexOf('## Evidence checks'));
  console.log('wrote contribution/dataset.json, evidence/data/labels.json, ' + manPath + ', evidence/data/record-kinds.md, evidence/data/real-data-report.md, evidence/data/real-data-report.html');
  console.log('drawn examples: ' + [...drawn].join(', '));
  console.log(tail.trim());
  console.log(r.verdict.text);
  process.exit(r.verdict.ok ? 0 : 1);
}

if (require.main === module) main();
module.exports = {KINDS, labelsFor, datasetDoc, kindCounts, loadSeeds, CMS, ARCHIVES, CENSUS, ZOCDOC, HELD, REVISED_SCOPE};
