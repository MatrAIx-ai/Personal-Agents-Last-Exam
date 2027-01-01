#!/usr/bin/env node
'use strict';
// The data report of Visitwise, in the env-real-data format (skills/env/skills/env-real-data).
//
//   node tools/real-data.cjs               write the report from the package's files, then run the skill's check
//   node tools/real-data.cjs --raw <raw>   the same, after counting everything collected in <raw> (about a minute)
//   node tools/real-data.cjs --check       require every written file to be current and the check to pass
//
// It reads data/catalog/ and data/catalog-report.json (ten cities, package data), seeds/index.json with every account it
// lists, and evidence/data/zocdoc-pages.json. Run it again whenever one of these changes. It writes:
//   contribution/dataset.json          every source once. Its record count is that of seeds/default.json, which Core loads
//                                      with it and every new run starts from
//   evidence/data/dataset-export.json  one array per record kind (see "Why an export")
//   evidence/data/labels.json          one label per record ID
//   evidence/data/real-data.json       the manifest; local_collection, local_distributions and leak_scan are written by
//                                      the skill's collect_stats.py and kept as it wrote them
//   evidence/data/record-kinds.md      the tables a reader needs: kinds, local beside shipped, selection, #832 coverage
//   evidence/data/real-data-report.md, real-data-report.html   the output of check_real_data.py
//
// <raw> is the author's folder of downloads, kept outside the repository. --raw writes one line per collected record to
// <raw>/visitwise-v3/parsed.jsonl and runs collect_stats.py --write on it. The Python scripts run with -I (isolated); only
// the skill's scripts directory is added.
//
// Why an export: check_real_data.py wants every record kind in every seed file it is given. Here the public kinds are
// package data and the private ones are in one seed per account. So the check reads one file made from both. It leaves out
// what the check cannot use: lists of ids and slot ids (an NPI has ten digits, so the check would read one as a telephone
// number), drawings, cancellation policies and intake questions (synthetic, from a small bank). tools/leak-check.cjs reads
// the shipped files whole. `--check` rebuilds the export and requires the same bytes.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawnSync} = require('node:child_process');

const APP_DIR = path.join(__dirname, '..'), REPO = path.join(APP_DIR, '..', '..'), APP_REL = 'apps/visitwise';
const SKILL = path.join(REPO, 'skills', 'env', 'skills', 'env-real-data', 'scripts');
const EXPORT = 'evidence/data/dataset-export.json', LABELS = 'evidence/data/labels.json', MANIFEST = 'evidence/data/real-data.json', KINDS_MD = 'evidence/data/record-kinds.md';
const REPORT_MD = 'evidence/data/real-data-report.md', REPORT_HTML = 'evidence/data/real-data-report.html', DATASET = 'contribution/dataset.json';
const ZONE = 'America/Los_Angeles', VERSION = '3.0.0', PR = 'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470';
const readText = rel => fs.readFileSync(path.join(APP_DIR, rel), 'utf8'), readJson = rel => JSON.parse(readText(rel));
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const fmt = n => Number(n).toLocaleString('en-US'), sum = list => list.reduce((a, b) => a + b, 0);
const tally = (list, key) => list.reduce((m, x) => { const k = key(x); if (k != null) m[k] = (m[k] || 0) + 1; return m; }, {});

// ---------------------------------------------------------------------------------------------------------------------
// Sources. Name, address, terms, size and SHA-256 come from data/catalog-report.json (tools/catalog-sources.cjs); here are
// the id the labels use and when each file was downloaded (the Date header saved with it, else the file's own time).
const CMS = 'cms-ndf-2026-12-04', NPPES = 'nppes-2026-12-14', ZOCDOC = 'zocdoc-pages', NPD = 'cms-npd-2026-12-10', PUF = 'cms-exchange-puf', MEDI_CAL = 'ca-medi-cal-ffs-2026-12-28', NY_MEDICAID = 'ny-medicaid-2026-12-28';
const COLLECTED = {
  [CMS]: ['cms-doctors-clinicians', '2026-12-18T09:40:34Z'],
  [NPPES]: ['nppes', '2026-12-31T20:46:28Z'],
  'cms-npd-practitioners-2026-12-10': ['npd-practitioners', '2026-12-31T21:14:44Z'],
  [NPD]: ['npd-networks', '2026-12-31T21:42:38Z'],
  'cms-ppef-2026-09-29': ['ppef', '2026-12-31T21:42:10Z'],
  'cms-affiliations-2026-12-04': ['cms-affiliations', '2026-12-31T20:46:52Z'],
  'cms-hospitals-2026-10-26': ['cms-hospitals', '2026-12-31T20:46:57Z'],
  'census-geocoder': ['census-geocoder', '2026-12-31T21:22:35Z'],
  'census-tiger-gazetteer-2026': ['census-tiger', '2026-12-31T21:07:41Z'],
  'gnis-domestic-names-2026': ['gnis', '2027-01-01T01:24:51Z'],
  'natural-earth-10m': ['natural-earth', '2027-01-01T01:38:26Z'],
  [MEDI_CAL]: ['medi-cal', '2026-12-31T21:30:24Z'],
  [NY_MEDICAID]: ['ny-medicaid', '2026-12-31T21:33:36Z'],
  [PUF]: ['marketplace-pufs', '2026-12-31T21:29:14Z'],
  'insurer-community-first': ['community-first', '2026-12-31T21:28:00Z'],
  'insurer-christus': ['christus', '2026-12-31T21:30:00Z'],
  'insurer-emi-health': ['emi-health', '2026-12-31T21:28:00Z']
};
// The files that name the marketplace networks, by state, relative to <raw>.
const PUF_FILES = {TX: 'healthcare-gov/network_PUF-py2027.csv', AZ: 'healthcare-gov/network_PUF-py2027.csv', CA: 'sbe-puf/californiasbpuf2026.zip', NY: 'sbe-puf/newyorksbepuf2026.zip', IL: 'sbe-puf/illinoissbepuf2026.zip', PA: 'sbe-puf/pennsylvaniasbepuf2026.zip'};
const PUF_SHA = {TX: '2fa61948d8aacd2d3e6ba588bfc91eacaf91b90794ddc706ae03b1af3ab47c55', CA: '8a6d606a6da66b6d61296416d720f0d6b7a2766b398f52757f6ebe3600c52225', NY: 'add2693a835b2f042e43c1bbf1207020ac484c5d18b2cbc0cda49700bb9a30ad', IL: '59c46abf772009bc4783ae7336f4f27d72d67b13749eb1b9b5b649339491fb5e', PA: '427a126ed79003bf28eac6630c51aab187d78fec8b3b6d9e87ce3b001491e3ac'};
PUF_SHA.AZ = PUF_SHA.TX;
const NPD_PLANS_SHA = '7c3815d3b9328c27635045a1ecdd43450d8dbc33740f0b40d67705fb8441e737';   // 05-InsurancePlan.ndjson.zst, which names the plans
const NPD_NAMES_SHA = 'e107ebb680eb7e946b3265766112de6c09cd08e96fbc815addd827f6df00ec33';   // 01-Organization.ndjson.zst, which names the networks
// Plans none of our sources lists under this name: the insurer is real, the plan is its name with the product type.
const NAMED_BY_US = new Set(['cigna-ppo', 'unitedhealthcare-ppo', 'cigna-dental-ppo', 'vsp-vision', 'eyemed-vision']);

// ---------------------------------------------------------------------------------------------------------------------
// Record kinds.
const OWN = 'an invented household\'s own records (tools/users/)';
const own = (kind, title, what, more = {}) => ({kind, title, what, id_field: 'id', date_field: null, public: false, reason: OWN, public_fields: [], identifying_fields: [], ...more});
const pub = (kind, title, more) => ({kind, title, id_field: 'id', date_field: null, public: true, identifying_fields: [], ...more});
const OF_PROVIDER = {public_references: {provider_id: 'providers.id'}};
const KINDS = [
  pub('providers', 'clinicians and care sites', {catalogue: true, time_sensitive: true, filters: ['metro_id', 'source', 'primary_specialty_id', 'telehealth'], distribution_fields: ['metro_id', 'source', 'primary_specialty_id', 'gender', 'telehealth'],
    text_fields: ['bio'], text_policy: 'rewritten', picture_fields: ['photo'],
    public_fields: ['id', 'npi', 'first_name', 'middle_name', 'last_name', 'suffix', 'display_name', 'credential', 'specialty_label', 'medical_school', 'practice_id', 'zocdoc_slug', 'photo.src', 'photo.sha256']}),
  pub('practices', 'practices', {time_sensitive: false, public_fields: ['id', 'name', 'phone', 'cms_group_name', 'org_pac_id']}),
  pub('locations', 'offices', {time_sensitive: false, public_fields: ['id', 'practice_id', 'street', 'suite', 'city', 'state', 'zip', 'phone']}),
  pub('carriers', 'insurers', {time_sensitive: false, public_fields: ['name']}),
  pub('plans', 'plans and networks', {time_sensitive: true, public_fields: ['name']}),
  pub('reviews', 'published reviews', {time_sensitive: false, text_fields: ['text'], text_policy: 'rewritten', people_fields: ['author_label'], people: 'as published', public_fields: ['author_label', 'date_label']}),
  pub('templates', 'weekly hours', {time_sensitive: true, public_fields: [], ...OF_PROVIDER,
    reason: 'No source we may use publishes office hours, so the open times come from hours we made for each kind of specialty. Collected locally: the open-slot counts per day on the saved Zocdoc pages'}),
  own('exceptions', 'closures, time off and extra sessions', 'all: an office\'s calendar. The 17 public holidays per city are the real ones; that every office closes on them is our assumption', {date_field: 'date', ...OF_PROVIDER,
    reason: 'No source we may use publishes when an office closes, so all are ours: 17 real U.S. public holidays per city, on which we assume every office closes, and invented time off, half days and evening sessions'}),
  own('accounts', 'accounts', 'all: contact details and home'),
  own('patients', 'household people', 'all: the households and their insurance plans', {people_fields: ['first_name', 'last_name'], people: 'invented'}),
  own('appointments', 'visits', 'all: visits with clinicians of the catalog', {date_field: 'start', ...OF_PROVIDER}),
  own('fees', 'fees', 'all: late-cancellation and missed-visit fees', {date_field: 'created_at'}),
  own('saved', 'saved clinicians', 'all', {date_field: 'saved_at', ...OF_PROVIDER}),
  own('own_reviews', 'the accounts\' own reviews', 'all: reviews of completed visits. The pages show them as "Your review" and never count them', {date_field: 'submitted_at', ...OF_PROVIDER}),
  own('notices', 'notices', 'all: confirmations, reminders and other notices the App wrote', {date_field: 'created_at'}),
  own('password_resets', 'password resets', 'all', {date_field: 'requested_at'}),
  own('provider_changes', 'changes to a clinician', 'all: simulated, seen by one account only', {...OF_PROVIDER}),
  own('slot_overrides', 'times opened or closed', 'all: simulated, seen by one account only', {...OF_PROVIDER})
].map(k => ({...k, path: k.kind}));
const RUN_STATE = ['holds', 'simulated_reviews'];   // made during a run; empty in every account

// ---------------------------------------------------------------------------------------------------------------------
// Inputs.
function load() {
  const index = readJson('data/catalog/index.json'), report = readJson('data/catalog-report.json'), zocdoc = readJson('evidence/data/zocdoc-pages.json');
  const metros = index.metros.map(m => ({...m, doc: readJson('data/catalog/' + m.file)}));
  const seeds = readJson('seeds/index.json'), clock = readJson('data/clock.json').virtual_now;
  const accounts = seeds.accounts.map(a => {
    const text = readText(a.file), data = JSON.parse(text);
    if (sha256(text) !== a.sha256) throw new Error(a.file + ' is not the file seeds/index.json lists; run node tools/users/build.cjs');
    if (data.virtual_now !== clock) throw new Error(a.file + ' does not start at data/clock.json');
    for (const k of RUN_STATE) if ((data[k] || []).length) throw new Error(a.file + ': ' + k + ' is not empty; add a record kind for it');
    return {...a, text, data};
  });
  return {index, report, zocdoc, metros, accounts, clock, source: id => report.sources.find(s => s.id === COLLECTED[id][0])};
}
const providersOf = input => input.metros.flatMap(m => m.doc.providers.map(p => ({...p, metro_id: m.id})));

// One array per record kind.
const without = (row, ...keys) => Object.fromEntries(Object.entries(row).filter(([k]) => !keys.includes(k)));
const given = row => Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null && !(Array.isArray(v) && !v.length)));   // empty values left out
function exportOf(input) {
  const {metros, index, accounts} = input, each = f => metros.flatMap(m => f(m.doc).map(r => [m.id, r])), count = (p, s) => p.accepted_plans.filter(a => a.source === s).length;
  const mine = f => accounts.flatMap(a => f(a.data).map(r => ({account: a.id, ...r})));
  return {
    providers: each(d => d.providers).map(([metro_id, p]) => given({metro_id, ...without(p, 'location_ids', 'visit_reason_ids', 'popular_visit_reason_ids', 'accepting_new', 'accepted_plans', 'accepted_carriers', 'provenance'),
      accepting_new: p.accepting_new[p.accepting_new.length - 1].accepting, plans_published: count(p, 'published'), plans_synthetic: count(p, 'synthetic')})),
    practices: each(d => d.practices).map(([metro_id, p]) => given({metro_id, ...without(p, 'mark', 'location_ids', 'policy_versions', 'intake_questions', 'provenance')})),
    locations: each(d => d.locations).map(([metro_id, l]) => given({metro_id, ...without(l, 'provenance', 'tz')})),
    carriers: index.carriers.map(c => without(c, 'mark')), plans: index.plans,
    reviews: each(d => d.reviews).map(([, r]) => without(r, 'provenance')),
    templates: each(d => d.templates).map(([, t]) => ({id: t.id, provider_id: t.provider_id, visit_type: t.visit_type})),
    exceptions: each(d => d.exceptions).map(([metro_id, e]) => ({id: e.id, metro_id, provider_id: e.provider_id, date: e.date, kind: e.kind})),
    accounts: accounts.map(a => ({id: a.id, city: a.city, home_zip: a.data.home_zip, ...a.data.account})),
    patients: mine(d => d.household.patients), appointments: mine(d => d.appointments.map(v => without(v, 'slot_id', 'location_id', 'history', 'moved_by_practice'))),
    fees: mine(d => d.fees), saved: mine(d => d.saved), own_reviews: mine(d => d.reviews),
    notices: mine(d => d.notices.map(n => without(n, 'body', 'mail_event_id', 'recipient_person_id'))), password_resets: mine(d => d.password_resets || []), provider_changes: mine(d => d.provider_changes || []),
    slot_overrides: mine(d => (d.slot_overrides || []).map((o, i) => ({id: 'override-' + (i + 1), ...without(o, 'slot_id', 'location_id')})))
  };
}
const exportText = x => '{\n' + Object.entries(x).map(([k, rows]) => JSON.stringify(k) + ': [' + (rows.length ? '\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n' : '') + ']').join(',\n') + '\n}\n';

// ---------------------------------------------------------------------------------------------------------------------
// Labels.
function labelsFor(input) {
  const {metros, index, report, zocdoc, accounts} = input, labels = {}, from = new Map(), fixes = new Map(report.corrections.map(c => [c.location_id, c]));
  const src = (id, sha) => ({source_id: id, collected_at: COLLECTED[id][1], page_sha256: sha || input.source(id).sha256});
  for (const p of zocdoc.pages) for (const id of p.records) from.set(id, {source_id: ZOCDOC, collected_at: p.saved_at, page_sha256: p.sha256});
  const put = (id, l) => { if (labels[id] && JSON.stringify(labels[id]) !== JSON.stringify(l)) throw new Error('record ID ' + id + ' has two different labels'); labels[id] = l; };
  const POLICY = ['mark', 'policy_versions', 'intake_questions'];
  for (const {doc} of metros) {
    const site = new Set(doc.providers.filter(p => p.source !== 'zocdoc' && !p.last_name).map(p => p.practice_id));
    for (const p of doc.providers) {
      const made = p.accepted_plans.some(a => a.source === 'synthetic');
      if (p.source === 'zocdoc') put(p.id, {label: 'mixed', ...from.get(p.id), fields: [...(p.bio ? ['bio'] : []), 'fill_rate'], reason: (p.bio ? 'the About text is reworded; ' : '') + 'how full the calendar is, is ours'});
      else put(p.id, {label: 'mixed', ...src(p.source === 'cms' ? CMS : NPPES), fields: [...(made ? ['accepted_plans'] : []), 'accepting_new', 'fill_rate'],
        reason: (made ? 'plan entries with source "synthetic", ' : '') + 'the "takes new patients" default and how full the calendar is are ours'});
    }
    for (const p of doc.practices) {
      const nameless = !p.cms_group_name && !site.has(p.id) && (!from.has(p.id) || (p.provenance.fields_real || []).length === 2 && isPerson(doc, p));
      put(p.id, {label: 'mixed', ...(from.get(p.id) || src(p.provenance.source_id)), fields: [...(nameless ? ['name'] : []), ...POLICY],
        reason: (nameless ? 'no source names a practice, so it has the clinician\'s own name; ' : '') + 'the monogram, cancellation policy and intake questions are ours'});
    }
    // The map point of an office from CMS or NPPES is the Census geocoder's exact match for the published address.
    for (const l of doc.locations) {
      const c = fixes.get(l.id), base = from.get(l.id) || src(l.provenance.source_id);
      put(l.id, c ? {label: 'mixed', ...base, fields: [c.field], reason: 'the file says "' + c.published + '": ' + c.basis} : {label: 'real', ...base});
    }
    for (const r of doc.reviews) put(r.id, {label: 'mixed', ...from.get(r.id), fields: ['text'], reason: 'the text is reworded; rating, date and reviewer label as displayed'});
    for (const t of doc.templates) put(t.id, {label: 'synthetic', reason: 'no source publishes office hours'});
    for (const e of doc.exceptions) put(e.id, {label: 'synthetic'});
  }
  // Plans and insurers: the file that names them.
  const plan = new Map(report.insurance.plans.map(p => [p.plan_id, p])), state = new Map(report.insurance.plans.map(p => [p.plan_id, p.cities === 'all' ? 'TX' : index.metros.find(m => m.id === p.cities[0]).state])), carrierFrom = new Map();
  for (const p of index.plans) {
    const x = plan.get(p.id), own = ownList(p.id);
    let l;
    if (from.has(p.id)) l = {label: 'real', ...from.get(p.id)};
    else if (NAMED_BY_US.has(p.id)) l = {label: 'synthetic', reason: 'the insurer is real; no source here lists a plan of this name, which is the insurer\'s name with the product type'};
    else if (x.network) l = {label: 'mixed', ...src(NPD, NPD_PLANS_SHA), fields: ['name'], reason: 'the network is the directory\'s; its name there is "' + x.network.published_name + '"'};
    else if (own) l = {label: 'real', ...src(own, own.startsWith('insurer-') ? input.source(own).files[0].sha256 : null)};
    else l = {label: 'mixed', ...src(PUF, PUF_SHA[state.get(p.id)]), fields: ['name'], reason: 'a marketplace network of the public use file, with the insurer\'s name and the product type written out'};
    put(p.id, l);
    if (l.source_id && !carrierFrom.has(p.carrier_id)) carrierFrom.set(p.carrier_id, {source_id: l.source_id, collected_at: l.collected_at, page_sha256: l.page_sha256});
  }
  for (const c of index.carriers) {
    const l = from.get(c.id) || carrierFrom.get(c.id) || (c.id === 'eyemed' ? src(NPD, NPD_NAMES_SHA) : null);   // EyeMed is in the names of two networks of the directory
    put(c.id, l ? {label: 'real', ...l} : {label: 'synthetic', reason: 'a real insurer that no source here lists; the name is typed'});
  }
  for (const [kind, rows] of Object.entries(exportOf({...input, metros: []}))) if (KINDS.find(k => k.kind === kind).public === false) for (const r of rows) put(r.id, {label: 'synthetic'});
  return labels;
}
// A Zocdoc-sourced practice that carries its clinician's own name, because the page names none.
const isPerson = (doc, practice) => doc.providers.some(p => p.practice_id === practice.id && p.last_name && practice.name.includes(p.last_name));
const ownList = id => ({'original-medicare': CMS, 'medi-cal': MEDI_CAL, 'new-york-medicaid': NY_MEDICAID, 'community-first-epo': 'insurer-community-first', 'christus-health-plan-texas-hmo': 'insurer-christus', 'emi-health-premier-ppo': 'insurer-emi-health', 'emi-health-advantage-ppo': 'insurer-emi-health'}[id] || null);
const labelText = labels => '{\n' + Object.entries(labels).map(([id, l]) => JSON.stringify(id) + ': ' + JSON.stringify(l)).join(',\n') + '\n}\n';
const splitOf = (rows, labels) => rows.reduce((t, r) => { t[labels[r.id].label]++; return t; }, {real: 0, mixed: 0, filled: 0, synthetic: 0});

// ---------------------------------------------------------------------------------------------------------------------
// Links between clinicians and plans, counted by who says so.
function links(input) {
  const kind = new Map(input.report.insurance.plans.map(p => [p.plan_id, p.network ? 'practice' : p.plan_id === 'original-medicare' ? 'medicare' : ['medi-cal', 'new-york-medicaid'].includes(p.plan_id) ? 'medicaid' : ownList(p.plan_id) ? 'insurer' : null]));
  const t = {medicare: 0, medicaid: 0, insurer: 0, practice: 0, zocdoc: 0, synthetic: 0};
  for (const p of providersOf(input)) for (const a of p.accepted_plans) {
    if (a.source === 'synthetic') t.synthetic++;
    else if (p.source === 'zocdoc') t.zocdoc++;
    else { if (!kind.get(a.plan_id)) throw new Error(p.id + ': ' + a.plan_id + ' is published without a list'); t[kind.get(a.plan_id)]++; }
  }
  return {...t, published: t.medicare + t.medicaid + t.insurer + t.practice + t.zocdoc};
}
// Geographic points of #832: offices with a map point of their own address, and the different points among them.
const points = m => new Set(m.doc.locations.map(l => l.lat + ',' + l.lng)).size;

// What we changed or added by hand or by rule, counted from the build: neighborhoods placed by us, and the corrected lines.
const NAMED = {places: Object.values(require('./build-places.cjs').BY_HAND).reduce((n, city) => n + Object.keys(city).length, 0), allPlaces: readJson('data/places.json').places.filter(p => !p.outside).length, outside: readJson('data/places.json').places.filter(p => p.outside).length};
const linesFixed = (report, field) => report.corrections.filter(c => (field === 'address') === (c.field === 'address')).length;
// ---------------------------------------------------------------------------------------------------------------------
// contribution/dataset.json
function datasetDoc(input) {
  const days = input.accounts.flatMap(a => a.data.appointments.map(v => v.start)).sort(), monthName = d => new Date(d.slice(0, 7) + '-15T12:00:00Z').toLocaleString('en-US', {month: 'long', year: 'numeric', timeZone: 'UTC'});
  const used = input.accounts.filter(a => a.data.account.registered), perCity = Object.values(tally(used.filter(a => a.id !== 'default'), a => a.city)), waiting = input.accounts.length - used.length, cities = 'the default household and ' + (new Set(perCity).size === 1 ? perCity[0] : 'at least ' + Math.min(...perCity)) + ' per city in ' + perCity.length + ' cities' + (waiting ? ', and ' + waiting + ' people who have not signed up yet and have nothing on file' : '');
  const {report, zocdoc, accounts} = input, standard = require('../plugin.cjs').records(readJson('seeds/default.json')).length, t = report.totals, l = links(input), z = providersOf(input).filter(p => p.source === 'zocdoc').length;
  const syn = (source_id, description, tool, method = 'deterministic generator', parameters = {}) => ({source_id, kind: 'synthetic', description, uri: null, license: 'CC0-1.0', usage: 'permitted', collection: null, generation: {method, tool, tool_version: VERSION, seed: null, parameters}});
  const collected = Object.entries(COLLECTED).map(([source_id, [id, collected_at]]) => {
    const s = report.sources.find(x => x.id === id), size = s.bytes ? ' ' + fmt(s.bytes) + ' bytes, SHA-256 ' + s.sha256 + '.' : s.files ? ' ' + s.files.map(f => f.url.split('/').pop() + ' ' + fmt(f.bytes) + ' bytes, SHA-256 ' + f.sha256).join('; ') + '.' : '';
    return {source_id, kind: 'collected', description: s.name + ' (' + s.date + '). Used for: ' + s.used_for + '.' + (source_id === 'census-tiger-gazetteer-2026' ? ' Its area landmarks place some neighborhoods (visitwise-place-names), and its primary roads are drawn far outside a city.' : '') + size, uri: s.url, license: s.terms, usage: source_id.startsWith('insurer-') ? 'review_required' : 'permitted', collection: {method: source_id === 'census-geocoder' ? 'Address batches sent to the public geocoder; answers kept' : 'Download of the published file', collected_at}, generation: null};
  });
  return {
    schema_version: 'pale.dataset.v1', dataset_id: 'visitwise-default', version: VERSION,
    description: 'Visitwise\'s delivered evaluation data. Every new run starts from seeds/default.json, the Lin household of Los Angeles (' + standard + ' records with its notices), which expected_counts is for. The data are the package catalog data/catalog/ (' + t.cities + ' U.S. cities, ' + fmt(t.providers) + ' real clinicians and care sites, ' +
      fmt(t.practices) + ' practices, ' + fmt(t.offices) + ' offices; the same in every run) and one seed per account, listed in seeds/index.json (' + accounts.length + ' accounts, all invented). ' +
      'Revised scope (reviews of 2026-12-21 on PR #470 and of 2026-12-30 and 12-31 on comparable Apps; #633; the #832 draft): real clinicians of the ten standard cities at their real practice addresses, from open government data, with names, offices and phones as published, in our letter case and with listed corrections; ' +
      z + ' Los Angeles providers keep what Zocdoc publishes about them, from five pages saved in the author\'s own browser session, and whether that source is acceptable is still open with the reviewer; no other clinician has a photo, rating, review or biography, and what no source has reads "Not listed" or "No reviews yet". ' +
      'Of the clinician-to-plan links, ' + fmt(l.published) + ' are published and ' + fmt(l.synthetic) + ' are synthetic and marked so; no office confirmed any of them. Office hours, open times, closures, fees, cancellation windows, intake questions and the "takes new patients" default are synthetic. ' +
      'The accounts are ' + cities + '. Together they have ' + fmt(days.length) + ' visits from ' + monthName(days[0]) + ' to ' + monthName(days[days.length - 1]) + '. Labels: evidence/data/labels.json. Report: evidence/data/record-kinds.md.',
    record_source_ids: ['account-generator'],
    sources: [
      {source_id: ZOCDOC, kind: 'collected',
        description: 'Five Zocdoc pages saved as MHTML from the author\'s own browser session, not signed in: ' + zocdoc.pages.map(p => p.what).join(', ') + ' (evidence/data/zocdoc-pages.json has each file\'s SHA-256). They give ' + z + ' Los Angeles providers: names, practices, addresses, map points, ratings, review counts, ' +
          'reviewer labels, plans and photographs as displayed (25 portraits, gui/public/photos/, each with its SHA-256 in data/catalog/la.json); review and About texts are reworded. They also give the list of 72 specialties and one profile\'s visit reasons. Nothing else comes from Zocdoc, because its terms restrict scraping. Zocdoc does not endorse Visitwise.',
        uri: 'https://www.zocdoc.com/', license: 'Zocdoc Terms of Use. Facts as published, prose reworded, photographs remain their owners\'. Whether this source is acceptable was asked on ' + PR + ' and is open.', usage: 'review_required',
        collection: {method: 'Pages saved from the author\'s own browser session, not signed in; nothing fetched by a script', collected_at: zocdoc.pages.map(p => p.saved_at).sort().pop()}, generation: null},
      ...collected,
      {source_id: 'cms-ndf-archives', kind: 'collected', description: 'Eight archived quarterly releases of the CMS Doctors and Clinicians file (2025-01-16 to 2026-10-15). Used only for the listed_since date of the Zocdoc-sourced providers that join the file.', uri: 'https://data.cms.gov/provider-data/api/1/archive/aggregate/theme/doctors-clinicians/relative',
        license: '17 U.S.C. 105: a work of the United States Government has no copyright', usage: 'permitted', collection: {method: 'Download of the official archive files', collected_at: '2026-12-18T09:43:31Z'}, generation: null},
      syn('catalog-generator', 'Synthetic fields of the catalog: weekly hours, slot lengths, closures and time off, how full a calendar is, cancellation windows, fees, intake cutoffs and questions, monograms, and every plan link marked "synthetic". Drawn from the records\' ids, with no random numbers and no clock.', 'apps/visitwise/tools/build-catalog.cjs, tools/catalog-synthetic.cjs, tools/catalog-plans.cjs'),
      syn('visitwise-place-names', NAMED.places + ' of the ' + fmt(NAMED.allPlaces) + ' places of data/places.json: neighborhoods everybody knows by name that the GNIS has no record of (Upper East Side, Deep Ellum). The names are real; choosing them and placing them is ours. Each stands on the Census point of its ZIP code or of a Census landmark, which is right to about a mile. No office has its point from here.', 'apps/visitwise/tools/build-places.cjs (BY_HAND)', 'a table written for this package, placed on Census points'),
      syn('account-generator', 'The accounts of seeds/: invented households played through the App\'s own tools and events, so statuses, fees, notices and histories agree. The visits name real clinicians of the catalog; no such visit took place.', 'apps/visitwise/tools/users/build.cjs', 'invented personas, replayed through the App', {accounts: accounts.length, virtual_now: input.clock}),
      syn('visitwise-authored', 'Our own wording: intake questions, notice texts, and the visit reasons of specialties that no saved page covers.', 'apps/visitwise/tools/seed-text.cjs, tools/build-reasons.cjs', 'written for this package'),
      syn('visitwise-rewrites', 'Review and About texts of the Zocdoc-sourced providers, reworded with the same meaning (text_policy rewritten). tools/leak-check.cjs checks that no run of eight words of a saved text is left in the package.', 'apps/visitwise/tools/leak-check.cjs (check)', 'reworded for this package'),
      {source_id: 'figtree-font', kind: 'reused', description: 'The typeface of the pages: Figtree 6.0.1, variable weight, Latin and Latin Extended (gui/public/fonts/figtree-latin.woff2 and figtree-latin-ext.woff2, unchanged from the package).', uri: 'https://registry.npmjs.org/@fontsource-variable/figtree/-/figtree-6.0.1.tgz',
        license: 'SIL Open Font License 1.1 (gui/public/fonts/OFL.txt)', usage: 'permitted', collection: null, generation: null},
      syn('visitwise-artwork', 'The pages\' logo, icons and drawings (gui/public/icons/, gui/public/art/, favicon.svg, backdrop-results.svg). None is copied or traced from the reference.', 'none (drawn as SVG files)', 'drawn for this package'),
      syn('fixture-authored', 'fixtures/minimal.json: a small invented household for the App\'s own tests only. No real person.', 'apps/visitwise/tests/support/make-minimal.cjs', 'replayed through the App')
    ],
    transformations: [
      'tools/catalog-extract.cjs: the ten cities\' clinicians and care sites from the national files, into the raw folder.',
      'tools/catalog-pool.cjs, tools/catalog-geocode.cjs, tools/build-catalog.cjs: the selection rule, exact map points inside the city, practices and offices; upper case turned into usual case; the address lines cleaned by a rule; corrections listed in data/catalog-report.json.',
      'tools/catalog-networks.cjs, tools/catalog-plans.cjs: published plan links from the lists that name the clinician or the practice; synthetic ones by a stated rule.',
      'tools/users/build.cjs: the accounts and their binding.',
      'tools/leak-check.cjs: no invented person has a real clinician\'s name, private contacts are reserved numbers and domains, and no saved prose or session value is in the package.'
    ],
    expected_counts: {records: standard, assets: 0},
    quality_policy: {duplicate_records: 'allow', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and reuse permissions.'}
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// The manifest.
function cityRows(input) {
  return input.metros.map(m => {
    const c = input.report.cities.find(x => x.metro_id === m.id), a = input.accounts.filter(x => x.city === m.id), visits = a.flatMap(x => x.data.appointments);
    return {id: m.id, name: m.name, state: m.state, collected: {cms: c.local.cms, nppes: c.local.nppes_not_in_cms, zocdoc_listings: m.id === 'la' ? 40 : 0}, eligible: c.local.eligible, shipped: {cms: 0, nppes: 0, zocdoc: 0, ...c.shipped.by_source}, practices: c.shipped.practices,
      offices: c.shipped.offices, different_map_points: points(m), synthetic_map_points: 0, accounts: a.length, visits: visits.length};
  });
}
function manifest(input, current) {
  const s = input.report.selection, z = input.zocdoc.pages.find(p => p.file.endsWith('results.mhtml'));
  return {
    schema: 'pale.real-data.v1', app: 'visitwise', timezone: ZONE, product: 'Zocdoc', seed_files: [EXPORT], labels: LABELS, kinds: KINDS,
    local_collection: current?.local_collection ?? [],
    selection: 'Clinicians: ' + s.rule + ' Eligible: ' + s.eligible + ' Workplaces only: ' + s.workplaces_only.split(' local.dropped')[0] + ' Map points: ' + s.map_points +
      ' Limits: 22 clinicians per specialty and city for the 15 most common specialties, 13 for the next 13, 7 for the others, 6 care sites. The ' + input.metros.find(m => m.id === 'la').doc.providers.filter(p => p.source === 'zocdoc').length +
      ' Zocdoc-sourced providers are every provider of the saved pages with an office in Los Angeles County and one of the 72 specialties. Accounts: invented, one seed each (seeds/index.json); they use clinicians of the catalog.',
    by_city: cityRows(input), plan_links: links(input),
    product_counts: [{kind: 'providers', query: 'Zocdoc\'s search page saved on 2026-12-18: pediatricians near Los Angeles, CA 90034 for a pediatric consultation with Aetna PPO, "44 In-network providers". The number of the App on the left is its whole catalog, ten cities', count: 44, captured: z.saved_at.slice(0, 10)}],
    leak_scan: current?.leak_scan ?? {run_at: null, terms: 0, hits: null, covers: []},
    note: 'The one file the check reads is an export made from data/catalog/ and the accounts of seeds/index.json (tools/real-data.cjs, "Why an export"). identifying_fields is empty for every kind: the files are public, and addresses CMS withholds as residential never enter the catalog. Private people are invented.',
    clocks: {[EXPORT]: input.clock}, product_domains: ['zocdoc.com'],
    pictures: {policy: '25 provider portraits as published on Zocdoc, cropped and resized to 140 px (gui/public/photos/NOTICE.md). No other clinician has a picture; the pages show an outline. No portrait is generated.',
      licence: 'Not openly licensed: the portraits remain their owners\'. Whether they may ship is part of the open question on ' + PR},
    ...(current?.local_distributions ? {local_distributions: current.local_distributions} : {})
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// record-kinds.md
const table = (head, align, rows) => ['| ' + head.join(' | ') + ' |', '| ' + align.map(a => (a === 'r' ? '---:' : '---')).join(' | ') + ' |', ...rows.map(r => '| ' + r.join(' | ') + ' |')];
function recordKinds(input, labels, man, x, verdict) {
  const {report, accounts} = input, lc = Object.fromEntries((man.local_collection || []).map(k => [k.kind, k])), L = [], cities = man.by_city, total = f => fmt(sum(cities.map(f))), l = links(input), provs = providersOf(input), t = report.totals;
  const unlisted = f => x[f].filter(r => labels[r.id].label === 'synthetic').map(r => r.name).join(', ');
  const src = k => ({practices: '`' + CMS + '`, `' + NPPES + '`, Zocdoc pages', locations: 'the same; map points `census-geocoder`', carriers: '`' + [NPD, PUF].join('`, `') + '`, the lists below, Zocdoc pages', plans: 'the same as insurers', reviews: 'Zocdoc pages', templates: 'ours; Zocdoc pages (open-slot counts)',
    providers: '`' + CMS + '`, `' + NPPES + '`, Zocdoc pages'}[k] || 'ours');
  L.push('# Data report: record kinds, sources and coverage', '', 'Written by `tools/real-data.cjs`; do not edit. The check\'s own output is [real-data-report.md](real-data-report.md) ([HTML](real-data-report.html)): **' + verdict.text + '**.', '');
  L.push('- **Public and real:** ' + fmt(t.providers) + ' clinicians and care sites in ten cities, ' + fmt(t.practices) + ' practices, ' + fmt(t.offices) + ' offices, from open government files.');
  L.push('- **Private and invented:** ' + fmt(accounts.length) + ' accounts with ' + fmt(sum(cities.map(c => c.visits))) + ' visits; ' + accounts.filter(a => !a.data.account.registered).length + ' of them belong to people who have not signed up yet and hold nothing.');
  L.push('- **Collected in December 2026**, each file once. Every count below is recomputed from the shipped files.', '');

  L.push('## Record kinds', '');
  L.push(...table(['Record kind', 'Public?', 'Sources', 'Collected locally', 'In the App', 'Real / mixed / filled / synthetic', 'What is not real'], ['', '', '', 'r', 'r', '', ''], KINDS.map(k => {
    const n = splitOf(x[k.kind], labels), why = {providers: 'plan links marked synthetic, the "takes new patients" default, how full a calendar is', practices: 'monogram, cancellation policy, intake questions; the name where no source names a practice', locations: 'nothing; ' + report.corrections.length + ' have an abbreviated city, a wrong state or a repeated part of the street line corrected',
      carriers: 'a real insurer that no source here lists: ' + unlisted('carriers'), plans: 'mixed: names written out from a network\'s name. Synthetic: no source here lists a plan of this name (' + unlisted('plans') + ')', reviews: 'the text is reworded',
      templates: 'all: no source we may use publishes office hours. Collected: the open-slot counts per day on the saved Zocdoc pages'}[k.kind] || k.what;
    return [k.title + ' (`' + k.kind + '`)', k.public ? 'yes' : 'no', src(k.kind), lc[k.kind] ? fmt(lc[k.kind].records) : '', fmt(x[k.kind].length), [n.real, n.mixed, n.filled, n.synthetic].map(fmt).join(' / '), why];
  })), '');
  L.push('- **The share on the first line of the HTML report** is that low only because it counts the weekly hours as a public kind. Every other public kind is above 90% real or mixed.');
  L.push('- **Private kinds** are the accounts\' own records. No source publishes them, so all are invented; a visit names a real clinician, but no such visit took place.');
  L.push('- **Practices collected** are the CMS group practices of a city, plus one for each clinician or care site without a group.');
  L.push('- **Offices collected** are the different street addresses of a city.');
  L.push('- Holds and simulated reviews are made during a run; no account starts with one. Specialties (72, Zocdoc\'s list) and visit reasons are package data without a label per record.', '');

  L.push('## Collected and shipped, by city and source', '');
  L.push('Collected: clinicians and care sites whose practice address is in the city\'s ZIP codes, one per NPI. CMS is the Doctors and Clinicians file, NPPES the national registry for people CMS lacks. Eligible: those that pass the rules under "How the records were chosen".', '');
  L.push(...table(['City', 'Collected, CMS', 'Collected, NPPES', 'Eligible', 'Shipped, CMS', 'Shipped, NPPES', 'Shipped, Zocdoc', 'Practices', 'Offices', 'Different map points', 'Accounts', 'Visits'], ['', ...Array(11).fill('r')],
    [...cities.map(c => [c.name + ', ' + c.state, c.collected.cms, c.collected.nppes, c.eligible, c.shipped.cms, c.shipped.nppes, c.shipped.zocdoc, c.practices, c.offices, c.different_map_points, c.accounts, c.visits].map((v, i) => (i ? fmt(v) : v))),
      ['**All**', total(c => c.collected.cms), total(c => c.collected.nppes), total(c => c.eligible), total(c => c.shipped.cms), total(c => c.shipped.nppes), total(c => c.shipped.zocdoc), total(c => c.practices), total(c => c.offices), total(c => c.different_map_points), total(c => c.accounts), total(c => c.visits)]]), '');
  L.push('The five Zocdoc pages list 40 providers; 25 are shipped, 11 have no office in the county, 3 are video-only without an address and 1 is a second listing of the same person. Counts per specialty and city: `specialties` in [catalog-report.json](../../data/catalog-report.json).', '');

  L.push('## How the records were chosen', '');
  for (const k of ['eligible', 'workplaces_only', 'rule', 'second_look', 'map_points']) L.push('- **' + {eligible: 'Who can be chosen', workplaces_only: 'Workplaces only', rule: 'Order', second_look: 'A second look', map_points: 'Map points'}[k] + '.** ' + report.selection[k]);
  L.push('- **Limits.** 22 per specialty and city for the 15 most common specialties, 13 for the next 13, 7 for the others, 6 care sites. This is why the shares differ from the collection: a rare specialty gets as many places as its limit allows, and a big city no more than a small one.');
  L.push('- **Thin spots.** ' + report.specialties.below_five.length + ' of the 720 pairs of specialty and city list fewer than five clinicians (`below_five`), because the open files have no more that pass these rules.', '');

  L.push('## Which fields are real', '', '`public_fields` are kept as published, apart from letter case and the listed corrections; `identifying_fields` is empty for every kind, because every collected file is public and the accounts are invented.', '');
  L.push(...table(['Record kind', '`public_fields`', '`identifying_fields`'], ['', '', ''], KINDS.filter(k => k.public).map(k => ['`' + k.kind + '`', (k.public_fields || []).map(f => '`' + f + '`').join(', ') || 'none: all synthetic', 'none'])), '');
  L.push('Field by field, from the build:', '');
  L.push(...table(['Field', 'Status', 'From'], ['', '', ''], report.fields.map(f => [f.field, f.status, f.from])), '');
  const w = report.names_written_out;
  L.push('- **Names.** The CMS and NPPES files are written in upper case throughout, so the letter case is ours, with the inner capitals we know a company to write (AdvantageCare). Where more than the case differs, [catalog-report.json](../../data/catalog-report.json) lists the published form beside ours: ' +
    linesFixed(report) + ' cities and states and ' + linesFixed(report, 'address') + ' street lines (`corrections`), and ' + w.practices.length + ' practice, ' + w.hospitals.length + ' hospitals and ' + w.medical_schools.length + ' schools (`names_written_out`). Nearly all write out an abbreviation. Three correct a slip in the file: "UT OF TEXAS SOUTHWESTERN UNIVERSITY HOSPITAL", "CEDAR-SINAI MARINA DEL REY HOSPITAL" and "UNIVERISTY OF TEXAS RIO GRANDE VALLEY".');
  L.push('- **Street lines.** One rule cleans every one of them: a city, state or ZIP code repeated in the line, a suite written on both lines, a mail-routing line, and a unit word at the end of the line whose number stands on the next. It changed ' + linesFixed(report, 'address') + '; the published line stands beside ours.');
  L.push('- **Places a patient can type.** `data/places.json` has ' + fmt(NAMED.allPlaces) + ' towns, boroughs and neighborhoods: towns from the Census, boroughs and neighborhoods from the GNIS of the U.S. Board on Geographic Names. ' + 'Another ' + fmt(NAMED.outside) + ' are Census towns and townships we do not cover, within 30 miles of the ten areas and marked `outside`: a search there says so and names the nearest place we do cover. ' + NAMED.places + ' neighborhoods the GNIS has no record of are ours, each on the Census point of its ZIP code or of a landmark: right to about a mile. They only say where a search looks; no office takes its point from them.');
  L.push('- **The 25 Zocdoc-sourced providers** also have a photograph, a rating with its review count, badge titles, and (one of them) 50 reviews. Those are as displayed; review and About texts are reworded. Whether this source is acceptable is open with the reviewer.');
  const rest = provs.filter(p => p.source !== 'zocdoc');
  L.push('- **The other ' + fmt(rest.length) + '** have none of these: ' + rest.filter(p => p.photo).length + ' photos, ' + rest.filter(p => p.review_summary).length + ' ratings, ' + rest.filter(p => p.bio).length + ' biographies. ' + rest.filter(p => p.languages.length).length + ' have languages listed. Their pages say "Not listed" and "No reviews yet". Nothing else was taken from Zocdoc, because its terms restrict scraping.');
  L.push('- **"Takes new patients"** is our default. ' + provs.filter(p => !p.accepting_new[p.accepting_new.length - 1].accepting).length + ' clinicians are marked as not taking them, where an insurer\'s file says so.', '');

  L.push('## Insurance', '');
  L.push(...table(['Who says so', 'Links', 'What it means'], ['', 'r', ''], [
    ['Medicare: CMS lists the clinician as accepting assignment', fmt(l.medicare), 'about the clinician'], ['Medi-Cal and New York Medicaid provider lists', fmt(l.medicaid), 'about the clinician'], ['Community First, CHRISTUS and EMI Health directory files', fmt(l.insurer), 'about the clinician'],
    ['CMS\'s National Provider Directory', fmt(l.practice), 'about the practice: its group is a member of the network. The directory does not name the clinician'], ['Zocdoc pages', fmt(l.zocdoc), 'as displayed on 2026-12-18'], ['**Published**', '**' + fmt(l.published) + '**', ''], ['**Synthetic**', '**' + fmt(l.synthetic) + '**', 'the plan and the insurer are named, the link is ours']]), '');
  L.push('Nobody asked an office about any of these links. ' + report.insurance.dates, '');

  L.push('## Coverage the #832 draft asks for', '');
  L.push(...table(['Axis', 'Applies?', 'Result'], ['', '', ''], [
    ['Static catalogue: variation, no time quota', 'yes: clinicians, practices, plans', '72 specialties; ' + report.specialties.list.filter(s => Object.values(s.cities).some(v => v[4])).length + ' have a clinician in at least one city. Women ' + fmt(provs.filter(p => p.gender === 'female').length) + ', men ' + fmt(provs.filter(p => p.gender === 'male').length) + ', with video visits ' + fmt(provs.filter(p => p.telehealth).length)],
    ['Ten standard cities, at least 50 different real points each', 'yes: offices', 'met: ' + fmt(Math.min(...cities.map(c => c.different_map_points))) + ' to ' + fmt(Math.max(...cities.map(c => c.different_map_points))) + ' per city, table above; no synthetic point. An office is counted at its own published address; several offices in one building are one point'],
    ['Chronology: one year and 300 different real dates', 'no', 'A directory states how things are now. The only dated public records are ' + x.reviews.filter(r => r.submitted_at).length + ' reviews of one clinician. Dates such as the graduation year describe a clinician, not an event'],
    ['Place and time together', 'no', 'No public record has both a place and an event date. Open times are generated, and generated availability does not count'],
    ['Window 2025-01-01 to 2026-12-31', 'yes: the accounts, synthetic', 'next table; per account in [coverage/accounts.md](../coverage/accounts.md)']]), '');

  L.push('## Visits by city and month', '', 'Synthetic. Month of the visit on the office\'s own calendar.', '');
  const months = [...new Set(x.appointments.map(a => a.start.slice(0, 7)))].sort(), cityOf = new Map(accounts.map(a => [a.id, a.city])), cell = new Map();
  for (const a of x.appointments) { const k = cityOf.get(a.account) + a.start.slice(0, 7); cell.set(k, (cell.get(k) || 0) + 1); }
  L.push(...table(['Month', ...cities.map(c => c.name), 'All'], ['', ...cities.map(() => 'r'), 'r'], months.map(m => { const v = cities.map(c => cell.get(c.id + m) || 0); return [m, ...v, sum(v)]; })), '');
  const gaps = months.filter(m => m <= '2026-12').flatMap(m => cities.filter(c => !cell.get(c.id + m)).map(c => c.name + ' in ' + m));
  L.push('Months of 2025 and 2026 without a visit: ' + (gaps.join(', ') || 'none') + '. Fees, reviews and the other records by month: [coverage/accounts.md](../coverage/accounts.md).', '');

  L.push('## Sources', '', 'Addresses, sizes and SHA-256 values: [contribution/dataset.json](../../contribution/dataset.json).', '');
  L.push(...table(['Source', 'Date', 'Terms'], ['', '', ''], report.sources.filter(s => s.id !== 'zocdoc-2026-12-18').map(s => [s.name, s.date, s.terms])), '');
  L.push('**Left out, and why**', '', ...table(['Source', 'Reason'], ['', ''], report.sources_left_out.map(s => [s.name, s.reason])), '');
  L.push('- **Zocdoc beyond the five pages:** its terms restrict scraping.');
  L.push('- **Clock.** Every account starts at ' + input.clock + '. The two Medicaid lists are dated 2026-12-28, nine days later; they are used as standing facts.', '');

  L.push('## Commands', '', 'From `apps/visitwise`:', '', '```sh', 'node tools/real-data.cjs --check       # everything current, check passes', 'node tools/real-data.cjs --raw <raw>   # recount the local collection, then write', '```', '',
    'The skill\'s check on its own, from the repository root:', '', '```sh', 'python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/visitwise', '```', '');
  return L.join('\n');
}

// ---------------------------------------------------------------------------------------------------------------------
// The local collection: one line per record in <raw>, for collect_stats.py. Counts must agree with data/catalog-report.json.
function writeCollection(raw, input) {
  const P = require('./catalog-pool.cjs'), X = require('./catalog-extract.cjs'), SM = require('./specialty-map.cjs'), {TAXONOMY} = require('./taxonomy-map.cjs'), N = require('./catalog-networks.cjs');
  const dir = path.join(raw, 'visitwise-v3', 'pool'), file = path.join(raw, 'visitwise-v3', 'parsed.jsonl'), fd = fs.openSync(file, 'w'), read = f => X.readLines(path.join(dir, f));
  const PAGE = {[CMS]: X.INPUTS.cms, [NPPES]: X.INPUTS.nppes, [NPD]: 'npd/05-InsurancePlan.ndjson.zst', [MEDI_CAL]: 'medicaid/ca-ffs.csv', [NY_MEDICAID]: 'medicaid/ny-ffs.csv'};
  let buf = [];
  const flush = () => { fs.writeSync(fd, buf.join('')); buf = []; };
  const line = (kind, source_id, fields = {}, page = PAGE[source_id]) => { buf.push(JSON.stringify({kind, source_id, collected_at: COLLECTED[source_id][1], page, date: null, fields}) + '\n'); if (buf.length > 20000) flush(); };
  const join = new Map(read('nppes-join.jsonl').map(r => [r.npi, r])), home = new Map(), cms = new Map(), GENDER = {F: 'female', M: 'male'}, pool = P.loadPool(raw);
  for (const m of input.index.metros) { const list = read('cms-' + m.id + '.jsonl'); cms.set(m.id, list); for (const c of list) { const h = home.get(c.npi); if (!h || c.rows.length > h.n) home.set(c.npi, {id: m.id, n: c.rows.length}); } }
  for (const m of input.index.metros) {
    const groups = new Set(), office = new Set(), seen = {cms: {}, nppes: {}}, {all} = pool.get(m.id), want = input.report.cities.find(c => c.metro_id === m.id).local;
    const place = (source, a1, zip) => { const k = P.officeKey(a1, zip); if (!office.has(k)) { office.add(k); line('locations', source, {metro_id: m.id}); } };
    const person = (source, slug, gender, telehealth) => { seen[source === CMS ? 'cms' : 'nppes'][slug] = (seen[source === CMS ? 'cms' : 'nppes'][slug] || 0) + 1; line('providers', source, {metro_id: m.id, source: source === CMS ? 'cms' : 'nppes', primary_specialty_id: slug, gender, telehealth}); };
    for (const c of cms.get(m.id)) {
      if (home.get(c.npi).id !== m.id) continue;
      const np = join.get(c.npi), t = np && np.tax.length ? TAXONOMY[np.tax[0]] : null;
      const slug = c.spec === 'PEDIATRIC MEDICINE' && t && /^2080P0|^2084N0402X$/.test(np.tax[0]) ? t[0] : SM.slugOfCms(c.spec) || 'not offered: ' + c.spec;
      person(CMS, slug, GENDER[c.gender] || null, c.telehealth);
      const own = c.rows.filter(r => r.pac);
      for (const r of own) if (!groups.has(r.pac)) { groups.add(r.pac); line('practices', CMS, {metro_id: m.id}); }
      if (!own.length) line('practices', CMS, {metro_id: m.id});
      for (const r of c.rows) place(CMS, r.a1, r.zip);
    }
    for (const r of read('nppes-' + m.id + '.jsonl')) {
      if (r.type === 2 || home.has(r.npi)) continue;
      person(NPPES, TAXONOMY[r.tax[0]][0], GENDER[r.gender] || null, false);
      line('practices', NPPES, {metro_id: m.id});
      place(NPPES, r.a1, r.zip);
    }
    // Care sites: the pool counts those whose own name says what they are.
    for (const [slug, n] of Object.entries(all.nppes)) for (let i = seen.nppes[slug] || 0; i < n; i++) { person(NPPES, slug, null, false); line('practices', NPPES, {metro_id: m.id}); }
    for (const [k, w] of [['cms', want.cms], ['nppes', want.nppes_not_in_cms]]) {
      const got = sum(Object.values(seen[k]));
      if (got !== w || JSON.stringify(Object.entries(seen[k]).sort()) !== JSON.stringify(Object.entries(all[k]).sort())) throw new Error(m.id + ' ' + k + ': counted ' + got + ', data/catalog-report.json says ' + w);
    }
  }
  // Networks and plans, and the insurers behind them.
  const npd = JSON.parse(fs.readFileSync(path.join(N.dirOf(raw), 'npd.json'), 'utf8')).networks, insurers = new Set();
  for (const n of Object.values(npd)) { line('plans', NPD, {}); for (const p of n.plans) insurers.add(p.owner); }
  for (const _ of insurers) line('carriers', NPD);
  for (const [st, f] of Object.entries(PUF_FILES)) {
    const nets = new Set(), issuers = new Set();
    for (const r of networksOf(path.join(raw, f), st)) { nets.add(r.issuer + '|' + r.name); issuers.add(r.issuer); }
    for (const _ of nets) line('plans', PUF, {}, f);
    for (const _ of issuers) line('carriers', PUF, {}, f);
  }
  line('plans', CMS); line('plans', MEDI_CAL); line('plans', NY_MEDICAID);
  for (const id of ['community-first', 'christus', 'emi-health']) { const f = 'visitwise-v3/networks/' + id + '.plans.json'; for (const _ of new Set(JSON.parse(fs.readFileSync(path.join(raw, f), 'utf8')).map(p => p.plan_id))) line('plans', 'insurer-' + id, {}, f); line('carriers', 'insurer-' + id, {}, f); }
  // The saved Zocdoc pages, as version 2 parsed them. Its two CMS-named practices are among the groups counted above.
  for (const l of fs.readFileSync(path.join(raw, 'visitwise-work', 'parsed.jsonl'), 'utf8').split('\n').filter(Boolean)) { const r = JSON.parse(l); if (r.source_id === ZOCDOC) buf.push(JSON.stringify({...r, fields: {metro_id: 'la', source: 'zocdoc', primary_specialty_id: r.fields.primary_specialty_id, gender: r.fields.gender, telehealth: r.fields.telehealth}}) + '\n'); }
  flush(); fs.closeSync(fd);
  return file;
}
// The networks a public use file lists for one state (a CSV, or the *Networks* member of a state's archive).
function networksOf(file, state) {
  const X = require('./catalog-extract.cjs');
  let text;
  if (file.endsWith('.csv')) text = fs.readFileSync(file, 'utf8');
  else { const z = require('./build-geo.cjs').openZip(file), name = spawnSync('unzip', ['-Z1', file], {encoding: 'utf8'}).stdout.split('\n').find(n => /Networks/.test(n)); text = z.read(name).toString('utf8'); z.close(); }
  const rows = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean).map(X.csvLine), head = rows[0].map(h => h.toUpperCase().replace(/[^A-Z]/g, '')), at = k => head.indexOf(k);
  return rows.slice(1).filter(r => r[at('STATECODE')] === state).map(r => ({issuer: r[at('ISSUERID')], name: r[at('NETWORKNAME')].trim()}));
}

// ---------------------------------------------------------------------------------------------------------------------
// The skill's scripts, isolated (-I): only the scripts directory is put on sys.path.
function python(script, args) {
  const code = 'import runpy, sys; d, s = sys.argv[1], sys.argv[2]; sys.path.insert(0, d); sys.argv = [s] + sys.argv[3:]; runpy.run_path(s, run_name="__main__")';
  const r = spawnSync('python3', ['-I', '-c', code, SKILL, path.join(SKILL, script), ...args], {cwd: REPO, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024});
  if (r.error) throw r.error;
  return r;
}
function verdictOf(stdout) {
  const at = stdout.indexOf('## Evidence checks'), fails = at < 0 ? ['no result in the output'] : stdout.slice(at).split('\n').filter(l => l.startsWith('- ')).map(l => l.slice(2).trim());
  return {ok: !fails.length, text: fails.length ? 'check_real_data: FAIL: ' + fails.join('; ') : 'check_real_data: PASS'};
}
const runCheck = html => { const r = python('check_real_data.py', ['--app', APP_REL, '--html', html]); return {stdout: r.stdout, stderr: r.stderr, verdict: verdictOf(r.stdout)}; };
const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(APP_DIR, rel)), {recursive: true}); fs.writeFileSync(path.join(APP_DIR, rel), text); };
const current = rel => (fs.existsSync(path.join(APP_DIR, rel)) ? readText(rel) : null);
const COLLECT_KEYS = ['local_collection', 'local_distributions', 'leak_scan'], fixed = o => JSON.stringify(Object.fromEntries(Object.entries(o || {}).filter(([k]) => !COLLECT_KEYS.includes(k))));
// The records the check drew for the example pictures.
function drawnOf(stdout) {
  const at = stdout.indexOf('## Examples'), end = stdout.indexOf('\n## ', at + 3);
  return at < 0 ? [] : stdout.slice(at, end < 0 ? undefined : end).split('\n').filter(l => l.startsWith('- ')).flatMap(l => l.split(': ')[1].split(', '));
}

function main() {
  const args = process.argv.slice(2), check = args.includes('--check'), at = args.indexOf('--raw'), raw = at < 0 ? null : path.resolve(args[at + 1]);
  const input = load(), x = exportOf(input), labels = labelsFor(input), present = JSON.parse(current(MANIFEST) || 'null');
  const files = {[DATASET]: JSON.stringify(datasetDoc(input), null, 2) + '\n', [EXPORT]: exportText(x), [LABELS]: labelText(labels)}, man = manifest(input, present);
  if (check) {
    const fails = [], same = (rel, text) => { if (current(rel) !== text) fails.push(rel + ' is not current (run node tools/real-data.cjs)'); };
    for (const [rel, text] of Object.entries(files)) same(rel, text);
    if (fixed(present) !== fixed(man)) fails.push(MANIFEST + ' is not current (run node tools/real-data.cjs)');
    const html = 'evidence/data/.check.html', r = runCheck(APP_REL + '/' + html);
    same(REPORT_MD, r.stdout); same(REPORT_HTML, current(html)); same(KINDS_MD, recordKinds(input, labels, present || man, x, r.verdict));
    fs.rmSync(path.join(APP_DIR, html), {force: true});
    if (!r.verdict.ok) fails.push(r.verdict.text);
    console.log(r.verdict.text + '; ' + fails.length + ' stale or failed');
    for (const f of fails) console.error('FAIL: ' + f);
    process.exit(fails.length ? 1 : 0);
  }
  for (const [rel, text] of Object.entries(files)) write(rel, text);
  write(MANIFEST, JSON.stringify(man, null, 2));
  if (raw) {
    const r = python('collect_stats.py', ['--app', APP_REL, '--raw', raw, '--parsed', writeCollection(raw, input), '--write']);
    process.stdout.write(r.stdout); process.stderr.write(r.stderr);
    if (r.status !== 0) throw new Error('collect_stats.py exited ' + r.status);
  }
  const r = runCheck(APP_REL + '/' + REPORT_HTML), drawn = new Set(drawnOf(r.stdout)), dir = path.join(APP_DIR, 'evidence', 'data', 'examples');
  write(REPORT_MD, r.stdout);
  write(KINDS_MD, recordKinds(input, labels, JSON.parse(current(MANIFEST)), x, r.verdict));
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (/\.(png|jpe?g)$/.test(f) && !drawn.has(f.replace(/\.\w+$/, ''))) fs.rmSync(path.join(dir, f));   // no longer drawn
  process.stderr.write(r.stderr);
  console.log(fmt(input.accounts.length) + ' accounts; drawn examples: ' + [...drawn].join(', ') + '\n' + r.verdict.text);
  process.exit(r.verdict.ok ? 0 : 1);
}

if (require.main === module) main();
module.exports = {KINDS, load, exportOf, labelsFor, splitOf, datasetDoc, drawnOf, COLLECTED, ZOCDOC, CMS, NPPES};
