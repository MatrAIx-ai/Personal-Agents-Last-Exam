#!/usr/bin/env node
'use strict';
// Reproducible count for each Visitwise seed (docs/submission-evidence.md, "Reproducible count").
//
//   node tools/coverage.cjs [--seed seeds/seed-<n>.json ...]           write evidence/coverage/seed-<n>.{json,md}
//   node tools/coverage.cjs [--seed seeds/seed-<n>.json ...] --check   recount and require identical files
//
// Without --seed it counts every seeds/seed-<n>.json. Each seed is loaded on its own through the real Core (Infra MCP,
// env.load_seed at data/clock.json, into a disposable state directory, with the repository's visitwise.registry.json)
// with contribution/dataset.json re-scoped to it; the stored snapshot is read back, then the tool counts what an Agent
// sees through the App's read tools over MCP: visitwise.providers.get for every provider, visitwise.reviews.list
// (every page), visitwise.practices.get for every practice, visitwise.plans.list, visitwise.household.get,
// visitwise.appointments.list for every patient, visitwise.notices.list, visitwise.specialties.list, and
// visitwise.search for every seeded specialty from the seed's home ZIP. Each Agent-visible count is cross-checked
// against the seed file, and Core's `loaded` against the App's record count; a mismatch fails the run. Hours and
// closures are not records an Agent reads (it sees the open times computed from them), so they are counted from the
// seed file. Labels (real / mixed / synthetic) are those of tools/real-data.cjs.
// Node built-ins only, offline, deterministic: the output holds no timings and no temporary paths.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const APP_DIR = path.join(__dirname, '..');
const REPO = path.join(APP_DIR, '..', '..');
const {Client} = require(path.join(REPO, 'runtime', 'client.cjs'));
const plugin = require('../plugin.cjs');
const {localDateOf} = require('../src/common.cjs');
const realData = require('./real-data.cjs');

const ZONE = 'America/Los_Angeles';
const WINDOW = ['2025-01-01', '2026-12-31'];
const REGISTRY = path.join(REPO, 'visitwise.registry.json');
const OUT_DIR = path.join(APP_DIR, 'evidence', 'coverage');
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const CLOCK = readJson(path.join(APP_DIR, 'data', 'clock.json')).virtual_now;
const TODAY = CLOCK.slice(0, 10);
const SEARCH_RADIUS = 50;   // the search tool's largest radius
const SPECIALTY_COUNT = 72; // Zocdoc's specialty list (data/specialties.json)
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const fmt = n => Number(n).toLocaleString('en-US');
const pl = (n, one, many = one + 's') => fmt(n) + ' ' + (n === 1 ? one : many);
const months = (() => { const out = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(y + '-' + String(m).padStart(2, '0')); return out; })();
const BEFORE = 'before 2025', AFTER = 'after 2026', NONE = 'no date';
const bucket = d => (d === null ? NONE : d < WINDOW[0] ? BEFORE : d > WINDOW[1] ? AFTER : d.slice(0, 7));
const day = v => (v === null || v === undefined ? null : v.length === 10 ? v : localDateOf(v));   // a date stays; a timestamp becomes its Los Angeles date
const tally = (list, key) => list.reduce((m, x) => { const k = key(x); m[k] = (m[k] || 0) + 1; return m; }, {});
const sorted = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));   // key order never decides a comparison
const monthEnd = m => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10); };
const ids = list => list.map(x => x.id).sort();

// The provenance bundle for one seed: the package dataset re-scoped to the seed's records.
function bundleFor(seed, seedName) {
  const dataset = readJson(path.join(APP_DIR, 'contribution', 'dataset.json'));
  dataset.dataset_id = 'visitwise-' + seedName;
  dataset.description = 'Visitwise evaluation seed seeds/' + seedName + '.json (tools/build-seeds.cjs): Zocdoc-listed providers joined to the CMS ' +
    'Doctors and Clinicians file, with their practices, locations, accepted plans and reviews as published (review and About text rewritten), ' +
    'and synthetic office hours, closures, policies and household. Package dataset: contribution/dataset.json.';
  dataset.sources = dataset.sources.filter(s => s.source_id !== 'fixture-authored');
  dataset.record_source_ids = dataset.sources.map(s => s.source_id);
  dataset.expected_counts = {records: plugin.records(seed).length, assets: 0};
  return {dataset, catalog: readJson(path.join(APP_DIR, 'contribution', 'assets.catalog.json')), blobs: {}};
}

// ---------------------------------------------------------------------------------------------------
// Counts from the seed file itself. A null date (an open-ended plan acceptance, a review the page dates only
// as "More than 1 year ago", a listing date the CMS archives do not give) is counted as "no date", never guessed.
function datedFields(seed) {
  return {
    'providers.listed_since': seed.providers.map(p => p.listed_since),
    'providers.accepted_plans[].from': seed.providers.flatMap(p => p.accepted_plans.map(a => a.from)),
    'household.patients[].coverages[].from': seed.household.patients.flatMap(p => p.coverages.map(c => c.from)),
    'practices.policy_versions[].from': seed.practices.flatMap(pr => pr.policy_versions.map(v => day(v.from))),
    'templates.from': seed.templates.map(t => t.from),
    'exceptions.date': seed.exceptions.map(e => e.date),
    'reviews.submitted_at': seed.reviews.map(r => day(r.submitted_at)),
    'appointments.start': seed.appointments.map(a => day(a.start)),
    'fees.created_at': seed.fees.map(f => day(f.created_at)),
    'notices.created_at': seed.notices.map(n => day(n.created_at))
  };
}
function countSeed(seed, side, labels) {
  const dated = datedFields(seed);
  const cols = [NONE, BEFORE, ...months, AFTER];
  const byMonth = Object.fromEntries(cols.map(m => [m, {}]));
  for (const [k, list] of Object.entries(dated)) for (const m of cols) byMonth[m][k] = list.filter(d => bucket(d) === m).length;
  for (const m of cols) byMonth[m].distinct_dates = m === NONE ? 0 : new Set(Object.values(dated).flat().filter(d => d !== null && bucket(d) === m)).size;
  const perKind = Object.fromEntries(Object.entries(dated).map(([k, list]) => {
    const have = list.filter(d => d !== null).sort();
    return [k, {records: list.length, no_date: list.length - have.length, distinct_dates: new Set(have).size,
      in_window: have.filter(d => d >= WINDOW[0] && d <= WINDOW[1]).length, earliest: have[0] || null, latest: have[have.length - 1] || null}];
  }));
  const all = [...new Set(Object.values(dated).flat().filter(d => d !== null))].sort(), inWin = all.filter(d => d >= WINDOW[0] && d <= WINDOW[1]);
  const household = Object.fromEntries(months.map(m => {
    const appts = seed.appointments.filter(a => day(a.start).startsWith(m));
    return [m, {appointments: appts.length, by_status: sorted(tally(appts, a => a.status)), by_patient: sorted(tally(appts, a => a.patient_id)),
      fees: seed.fees.filter(f => day(f.created_at).startsWith(m)).length, notices: seed.notices.filter(n => day(n.created_at).startsWith(m)).length}];
  }));
  // Providers listed by the end of each month, by the CMS release that first lists the clinician in the county
  // (listed_since); a provider the archives do not date is counted apart.
  const presence = Object.fromEntries(months.map(m => {
    const end = monthEnd(m);
    return [m, {listed: seed.providers.filter(p => p.listed_since !== null && p.listed_since <= end).length}];
  }));
  const kinds = realData.KINDS.map(k => {
    const rows = k.path.split('.').reduce((o, x) => o[x], seed);
    const split = {real: 0, mixed: 0, filled: 0, synthetic: 0};
    for (const r of rows) split[labels[String(r[k.id_field])].label]++;
    const sources = sorted(tally(rows, r => (r.provenance ? r.provenance.source_id : labels[String(r[k.id_field])].source_id || 'seed-generator')));
    return {kind: k.kind, path: k.path, records: rows.length, public: k.public, ...split, sources, date_field: k.date_field};
  });
  return {dated, byMonth, perKind, household, presence, kinds, undated_providers: seed.providers.filter(p => p.listed_since === null).length,
    global: {distinct_dates: all.length, earliest: all[0], latest: all[all.length - 1], distinct_dates_in_window: inWin.length,
      window_days: (Date.parse(WINDOW[1]) - Date.parse(WINDOW[0])) / 86400000 + 1}};
}

// ---------------------------------------------------------------------------------------------------
// Counts through the App's Agent read tools, over MCP, against a run loaded through real Core.
async function countAgent(seed, seedName, seedText) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visitwise-seed-coverage-'));
  try {
    const infra = new Client('visitwise', 'infra', 'coverage', stateDir, 'visitwise-coverage', {registry: REGISTRY, initialProfile: 'sandbox'});
    let loaded;
    try {
      await infra.initialize();
      const before = await infra.call('env.snapshot');
      const bundle = bundleFor(seed, seedName);
      const result = await infra.call('env.load_seed', {expected_version: before.version, request_id: 'coverage-' + seedName + '-' + sha256(seedText).slice(0, 16),
        data: seed, binding: readJson(path.join(APP_DIR, 'fixtures', 'binding.json')), policies: readJson(path.join(APP_DIR, 'fixtures', 'policies.json')),
        bundle, virtual_now: CLOCK});
      if (result.status !== 'ready') throw new Error('env.load_seed: ' + JSON.stringify(result).slice(0, 600));
      const after = await infra.call('env.snapshot');
      loaded = {loaded: result.loaded, app_objects: plugin.objects(seed).length, records: plugin.records(seed).length,
        stored_equals_seed: sha256(JSON.stringify(after.snapshot.data)) === sha256(JSON.stringify(seed)), virtual_now: after.snapshot.virtual_now,
        dataset_id: bundle.dataset.dataset_id, automated_pass: result.quality.automated_pass, warnings: result.quality.warnings || []};
    } finally { await infra.close(); }
    const agent = new Client('visitwise', 'agent', 'coverage', stateDir, 'visitwise-coverage', {registry: REGISTRY});
    const calls = {};
    try {
      await agent.initialize();
      const call = async (name, args = {}) => {
        const r = await agent.call(name, args);
        if (r.status !== 'ok') throw new Error(name + ' ' + JSON.stringify(args) + ': ' + JSON.stringify(r).slice(0, 300));
        calls[name] = (calls[name] || 0) + 1;
        return r;
      };
      const specialties = (await call('visitwise.specialties.list')).specialties;
      const plans = await call('visitwise.plans.list');
      const household = await call('visitwise.household.get');
      const appointments = [];
      for (const p of household.patients) appointments.push(...(await call('visitwise.appointments.list', {patient_id: p.id, when: 'all'})).appointments);
      const notices = (await call('visitwise.notices.list')).notices;
      const providers = [], reviews = [], reviewTotals = {};
      for (const p of seed.providers) {
        const got = await call('visitwise.providers.get', {provider_id: p.id});
        providers.push({id: got.provider.id, listed_since: got.provider.listed_since, photo: got.provider.photo || null, summary: got.review_summary,
          accepted_plans: got.accepted_plans.map(a => a.plan_id).sort(), carrier_line: got.accepted_carriers ? {carriers: got.accepted_carriers.map(a => a.carrier_id), more: got.insurance_more_count} : null,
          locations: got.locations.map(l => l.id).sort(), practice_id: got.practice.id, primary: got.provider.primary_specialty.id});
        let page = 1, pages = 1;
        do {
          const r = await call('visitwise.reviews.list', {provider_id: p.id, page});
          pages = r.page_count; reviewTotals[p.id] = r.total;
          reviews.push(...r.reviews.map(x => ({id: x.id, provider_id: p.id, submitted_at: x.submitted_at})));
          page++;
        } while (page <= pages);
      }
      const practices = [];
      for (const pr of seed.practices) {
        const got = await call('visitwise.practices.get', {practice_id: pr.id});
        practices.push({id: got.practice.id, locations: got.locations.map(l => l.id), policy_versions: got.policy_versions.length,
          intake_questions: got.intake_questions.length, providers: got.providers.map(x => x.id).sort()});
      }
      // Search from the seed's home ZIP: every seeded specialty, the widest radius, the next 90 days.
      const search = {};
      const seeded = [...new Set(seed.providers.flatMap(p => p.specialty_ids))].sort();
      for (const id of seeded) {
        const args = {specialty_id: id, radius_miles: SEARCH_RADIUS, include_later: true};
        const first = await call('visitwise.search', {...args, page: 1}), found = first.results.map(r => r.provider.id);
        for (let page = 2; page <= first.page_count; page++) found.push(...(await call('visitwise.search', {...args, page})).results.map(r => r.provider.id));
        search[id] = {total: first.total, ids: [...new Set(found)].sort()};
      }
      return {loaded, specialties, plans, household, appointments, notices, providers, reviews, reviewTotals, practices, search, calls: sorted(calls)};
    } finally { await agent.close(); }
  } finally { fs.rmSync(stateDir, {recursive: true, force: true}); }
}

// ---------------------------------------------------------------------------------------------------
function crossCheck(seed, a) {
  const norm = v => (v && typeof v === 'object' && !Array.isArray(v) ? sorted(v) : v);
  const checks = [], add = (name, agentValue, seedValue) => checks.push({name, agent: norm(agentValue), seed: norm(seedValue),
    pass: JSON.stringify(norm(agentValue)) === JSON.stringify(norm(seedValue))});
  const perProvider = tally(seed.reviews, r => r.provider_id);
  const photoOf = p => (p.photo ? {src: p.photo.src, width: p.photo.width, height: p.photo.height, bytes: p.photo.bytes, sha256: p.photo.sha256} : null);
  const onDisk = p => {
    if (!p.photo) return null;
    const file = path.join(APP_DIR, 'gui', 'public', p.photo.src.replace(/^\//, ''));
    if (!fs.existsSync(file)) return 'missing';
    const b = fs.readFileSync(file);
    return {bytes: b.length, sha256: sha256(b)};
  };
  add("Core's env.load_seed `loaded` = App objects = seed records", [a.loaded.loaded, a.loaded.app_objects], [plugin.records(seed).length, plugin.records(seed).length]);
  add('stored snapshot equals the seed', a.loaded.stored_equals_seed, true);
  add('provenance bundle passes Core\'s automated check', a.loaded.automated_pass, true);
  add('clock: the run starts at data/clock.json and the seed\'s virtual_now', [a.loaded.virtual_now, seed.virtual_now], [CLOCK, CLOCK]);
  add('providers by id (providers.get)', ids(a.providers), ids(seed.providers));
  add('photo per provider: src, size, bytes and SHA-256 (providers.get)', a.providers.map(p => p.photo && photoOf(p)), seed.providers.map(photoOf));
  add('photo files in gui/public/photos have the bytes and SHA-256 the seed gives', seed.providers.map(onDisk),
    seed.providers.map(p => (p.photo ? {bytes: p.photo.bytes, sha256: p.photo.sha256} : null)));
  add('listed_since per provider (providers.get)', a.providers.map(p => p.listed_since), seed.providers.map(p => p.listed_since));
  add('accepted plans per provider (providers.get)', a.providers.map(p => p.accepted_plans), seed.providers.map(p => p.accepted_plans.map(x => x.plan_id).sort()));
  add('carrier line where the plan list is partial (providers.get accepted_carriers, insurance_more_count)', a.providers.map(p => p.carrier_line),
    seed.providers.map(p => (p.accepted_carriers ? {carriers: p.accepted_carriers.map(x => x.carrier_id), more: p.insurance_more_count ?? null} : null)));
  add('locations per provider (providers.get)', a.providers.map(p => p.locations), seed.providers.map(p => p.location_ids.slice().sort()));
  add('published review totals per provider (providers.get review_summary)', a.providers.map(p => p.summary), seed.providers.map(p => p.review_summary));
  add('stored reviews per provider (reviews.list total)', seed.providers.map(p => a.reviewTotals[p.id]), seed.providers.map(p => perProvider[p.id] || 0));
  add('reviews by id (reviews.list, every page)', ids(a.reviews), ids(seed.reviews));
  add('reviews by month, "no date" where the page shows only a relative date (reviews.list submitted_at)', tally(a.reviews, r => bucket(day(r.submitted_at))),
    tally(seed.reviews, r => bucket(day(r.submitted_at))));
  add('practices by id (practices.get)', ids(a.practices), ids(seed.practices));
  add('locations by id (practices.get)', a.practices.flatMap(p => p.locations).sort(), ids(seed.locations));
  add('policy versions and intake questions per practice (practices.get)', a.practices.map(p => [p.policy_versions, p.intake_questions]),
    seed.practices.map(p => [p.policy_versions.length, p.intake_questions.length]));
  add('providers per practice (practices.get)', a.practices.map(p => p.providers), seed.practices.map(pr => seed.providers.filter(p => p.practice_id === pr.id).map(p => p.id).sort()));
  add('carriers and plans (plans.list)', [ids(a.plans.carriers), ids(a.plans.plans)], [ids(seed.carriers), ids(seed.plans)]);
  add('household people and coverages (household.get)', a.household.patients.map(p => [p.id, p.coverages.map(c => c.id)]),
    seed.household.patients.map(p => [p.id, p.coverages.map(c => c.id)]));
  add('saved providers (household.get)', a.household.saved_providers.map(p => p.id), seed.household.saved_provider_ids);
  add('holds (household.get; none in the seed, the agent makes them at run time)', (a.household.holds || []).map(h => h.id).sort(), ids(seed.holds));
  add('household clock (household.get today)', a.household.today, TODAY);
  add('appointments by id (appointments.list, every patient, when all)', ids(a.appointments), ids(seed.appointments));
  add('appointments by status (appointments.list)', tally(a.appointments, x => x.status), tally(seed.appointments, x => x.status));
  add('appointments by month (appointments.list start, Los Angeles date)', tally(a.appointments, x => bucket(day(x.start))), tally(seed.appointments, x => bucket(day(x.start))));
  add('notices by id (notices.list)', ids(a.notices), ids(seed.notices));
  add('specialties.list gives Zocdoc\'s ' + SPECIALTY_COUNT + ' specialties', a.specialties.length, SPECIALTY_COUNT);
  add('providers per specialty (specialties.list provider_count)', a.specialties.map(x => [x.id, x.provider_count]),
    a.specialties.map(x => [x.id, seed.providers.filter(p => p.specialty_ids.includes(x.id)).length]));
  add('specialty searches list only seeded providers of that specialty (search)',
    Object.entries(a.search).every(([id, r]) => r.ids.every(pid => seed.providers.some(p => p.id === pid && p.specialty_ids.includes(id)))), true);
  return checks;
}

// ---------------------------------------------------------------------------------------------------
function report(seedFile, text, seed, side, s, a, checks, seedName) {
  const eventsFile = seedFile.replace(/\.json$/, '.events.json');
  const evs = fs.existsSync(eventsFile) ? readJson(eventsFile) : [];
  const listedBySearch = new Set(Object.values(a.search).flatMap(r => r.ids));
  const specialties = a.specialties.filter(x => x.provider_count > 0).map(x => ({id: x.id, label: x.label,
    seeded_primary: seed.providers.filter(p => p.primary_specialty_id === x.id).length, shown_in_specialty: x.provider_count,
    search: a.search[x.id] ? a.search[x.id].total : 0}));
  const rel = f => path.relative(APP_DIR, f).split(path.sep).join('/');
  const json = {
    schema: 'visitwise.coverage.v2',
    seed: {file: rel(seedFile), bytes: Buffer.byteLength(text), sha256: sha256(text), virtual_now: a.loaded.virtual_now, clock_file: 'data/clock.json',
      region: side.region, dev: Boolean(side.dev), generator: 'tools/build-seeds.cjs' + (side.dev ? ' --dev --single' : '') + ' (PRNG seed ' + side.prng_seed + ')',
      events: rel(eventsFile)},
    zone: ZONE, window: {from: WINDOW[0], to: WINDOW[1]},
    core: {loaded: a.loaded.loaded, app_objects: a.loaded.app_objects, records: a.loaded.records, stored_equals_seed: a.loaded.stored_equals_seed,
      dataset_id: a.loaded.dataset_id, bundle_automated_pass: a.loaded.automated_pass, registry: 'visitwise.registry.json'},
    agent_reads: a.calls,
    cross_checks: checks.map(x => ({name: x.name, pass: x.pass})),
    record_kinds: s.kinds,
    per_field_dates: s.perKind,
    global: s.global,
    by_month: s.byMonth,
    household_by_month: s.household,
    provider_presence_by_month: s.presence,
    specialties,
    region_search: {home_zip: seed.metro.home_zip, radius_miles: SEARCH_RADIUS, days: 90, providers_listed: listedBySearch.size, providers: seed.providers.length},
    household_roles: {filled: side.household.roles, needs_the_real_capture: side.household.roles_missing},
    events: evs.map(e => ({event_id: e.event_id, at: e.at, operation: e.operation})),
    plan_dropped: side.plan_dropped || null,
    left_out: side.left_out,
    gaps: {
      no_date: 'Null dates are counted as "no date", never filled: ' + Object.entries(s.perKind).filter(([, v]) => v.no_date).map(([f, v]) => f + ' ' + v.no_date).join(', ') + '.',
      roles: side.household.roles_missing.length + ' household roles have no provider of their specialty in the saved pages, so their visits are left out until the real capture: ' + side.household.roles_missing.join(', ') + '.',
      after_clock: 'After ' + CLOCK + ': the household\'s booked visits, closures and the scheduled events; no reviews, fees or past notices (by design).',
      dev: side.dev ? 'Development seed from the five pages saved on 2026-12-18: it keeps providers seen only on a results page (discovery_only); the final seeds hold only providers with a saved profile.' : null
    },
    commands: ['cd apps/visitwise', 'node tools/build-seeds.cjs' + (side.dev ? ' --dev --single' : '') + ' --check', 'node tools/coverage.cjs --check', 'node tools/real-data.cjs --check']
  };

  const L = [], row = cells => L.push('| ' + cells.join(' | ') + ' |');
  const sum = (list, k) => list.reduce((t, x) => t + (x[k] || 0), 0);
  L.push('# Visitwise ' + seedName + ': coverage', '');
  L.push('Written by `tools/coverage.cjs`; do not edit. Every Agent-visible number below was counted through the App\'s Agent read tools over MCP after loading the seed through the real Core, and cross-checked against the seed file. Hours and closures are counted from the seed file (an Agent sees only the open times computed from them).', '');
  L.push('## Seed and count', '');
  row(['Item', 'Value']); row([':---', ':---']);
  row(['Seed file', '`apps/visitwise/' + json.seed.file + '` (' + side.region.name + '; scheduled events: `' + json.seed.events + '`, ' + json.events.length + ')']);
  row(['Bytes / SHA-256', fmt(json.seed.bytes) + ' / `' + json.seed.sha256 + '`']);
  row(['Generator', '`' + json.seed.generator + '`']);
  row(['Clock (`virtual_now`)', json.seed.virtual_now + ' (`data/clock.json`)']);
  row(['Time zone (all local dates)', ZONE]);
  row(['Report window', WINDOW[0] + ' to ' + WINDOW[1] + ' (' + s.global.window_days + ' days)']);
  row(['Core `env.load_seed` `loaded`', fmt(a.loaded.loaded) + ' objects = ' + fmt(a.loaded.records) + ' seed records; stored snapshot equals the seed: ' + a.loaded.stored_equals_seed]);
  row(['Provenance bundle', '`' + a.loaded.dataset_id + '` (contribution/dataset.json re-scoped to the seed), Core automated check: ' + (a.loaded.automated_pass ? 'pass' : 'FAIL')]);
  row(['Agent reads', Object.entries(a.calls).map(([k, n]) => '`' + k.replace('visitwise.', '') + '` ' + n).join(', ') + ' (registry `visitwise.registry.json`)']);
  L.push('');
  L.push('Cross-checks (Agent view against the seed file):', '');
  for (const x of checks) L.push('- ' + (x.pass ? 'pass' : '**FAIL**') + ': ' + x.name);
  L.push('');
  L.push('## Headline', '');
  const k = Object.fromEntries(s.kinds.map(x => [x.kind, x]));
  L.push('- ' + pl(seed.providers.length, 'provider') + ' in ' + pl(seed.practices.length, 'practice') + ' at ' + pl(seed.locations.length, 'location') + '; ' +
    specialties.length + ' of the ' + a.specialties.length + ' specialties have a provider. A search from the home ZIP ' + seed.metro.home_zip + ' (each seeded specialty, ' +
    SEARCH_RADIUS + ' miles, the next 90 days) lists ' + listedBySearch.size + ' of the ' + seed.providers.length + ' providers.');
  L.push('- ' + pl(seed.carriers.length, 'carrier') + ' and ' + pl(seed.plans.length, 'plan') + ' as published; ' + pl(s.perKind['providers.accepted_plans[].from'].records, 'provider-plan acceptance row') +
    '; ' + pl(seed.providers.filter(p => p.accepted_carriers).length, 'provider') + ' with a partial plan list carry their published carrier line.');
  L.push('- ' + fmt(seed.reviews.length) + ' reviews (' + s.perKind['reviews.submitted_at'].no_date + ' dated only "More than 1 year ago"; the rest from ' + s.perKind['reviews.submitted_at'].earliest +
    ' to ' + s.perKind['reviews.submitted_at'].latest + '); published review totals sum to ' + fmt(seed.providers.reduce((t, p) => t + p.review_summary.count, 0)) + ' ratings.');
  L.push('- ' + fmt(seed.templates.length) + ' weekly-hours templates and ' + fmt(seed.exceptions.length) + ' closures or extra hours (synthetic: Zocdoc does not publish office hours).');
  L.push('- The household (' + seed.household.patients.length + ' people): ' + seed.appointments.length + ' visits (' + Object.entries(sorted(tally(seed.appointments, x => x.status))).map(([st, n]) => n + ' ' + st.replace(/_/g, ' ')).join(', ') +
    '), ' + pl(seed.fees.length, 'fee') + ', ' + pl(seed.notices.length, 'notice') + '.');
  L.push('- Distinct local dates over all dated fields (deduplicated): ' + fmt(s.global.distinct_dates) + ', from ' + s.global.earliest + ' to ' + s.global.latest + '; ' +
    fmt(s.global.distinct_dates_in_window) + ' of the ' + s.global.window_days + ' days of the window.', '');

  L.push('## Record kinds: real, mixed and synthetic', '');
  L.push('Labels are those of `evidence/data/labels.json` (`tools/real-data.cjs`; format and reasons in `evidence/data/record-kinds.md`).', '');
  row(['Kind', 'Records', 'Real', 'Mixed', 'Synthetic', 'By source', 'Date field']); row([':---', '---:', '---:', '---:', '---:', ':---', ':---']);
  for (const x of s.kinds) row(['`' + x.kind + '`' + (x.public ? ' (public)' : ''), fmt(x.records), fmt(x.real), fmt(x.mixed), fmt(x.synthetic),
    Object.entries(x.sources).map(([id, n]) => '`' + id + '` ' + fmt(n)).join(', ') || '-', x.date_field ? '`' + x.date_field + '`' : '-']);
  row(['**All records**', fmt(sum(s.kinds, 'records')), fmt(sum(s.kinds, 'real')), fmt(sum(s.kinds, 'mixed')), fmt(sum(s.kinds, 'synthetic')), '', '']);
  L.push('');
  const pub = ['providers', 'practices', 'locations', 'carriers', 'plans', 'reviews'];
  L.push('The total equals Core\'s `loaded` (' + fmt(a.loaded.loaded) + '). Published kinds (' + pub.join(', ') + '): ' + fmt(pub.reduce((t, x) => t + k[x].real + k[x].mixed, 0)) +
    ' of ' + fmt(pub.reduce((t, x) => t + k[x].records, 0)) + ' records are real or mixed.', '');

  L.push('## By month (local dates, ' + ZONE + ')', '');
  L.push('One date field per source. Columns: providers listed (`listed_since`), plan acceptance starts (`accepted_plans[].from`; Zocdoc publishes none, so all are "no date"), household coverage starts, practice policy versions, hours templates (`from`), closures and extra hours (`date`), reviews (`submitted_at`), household visits (`start`), fees and notices (`created_at`).', '');
  const fields = Object.keys(s.dated), short = {'providers.listed_since': 'Listed', 'providers.accepted_plans[].from': 'Plan from', 'household.patients[].coverages[].from': 'Coverage from',
    'practices.policy_versions[].from': 'Policy from', 'templates.from': 'Hours from', 'exceptions.date': 'Closures', 'reviews.submitted_at': 'Reviews', 'appointments.start': 'Visits',
    'fees.created_at': 'Fees', 'notices.created_at': 'Notices'};
  row(['Month', ...fields.map(f => short[f]), 'Distinct dates']); row([':---', ...fields.map(() => '---:'), '---:']);
  for (const m of [NONE, BEFORE, ...months, AFTER]) row([m, ...fields.map(f => fmt(s.byMonth[m][f])), m === NONE ? '-' : fmt(s.byMonth[m].distinct_dates)]);
  row(['**Total**', ...fields.map(f => fmt(s.perKind[f].records)), fmt(s.global.distinct_dates) + ' (dedup.)']);
  L.push('');
  L.push('## Dates per field', '');
  row(['Field', 'Records', 'No date', 'In the window', 'Distinct dates', 'Earliest', 'Latest']); row([':---', '---:', '---:', '---:', '---:', ':---', ':---']);
  for (const [f, v] of Object.entries(s.perKind)) row(['`' + f + '`', fmt(v.records), fmt(v.no_date), fmt(v.in_window), fmt(v.distinct_dates), v.earliest || '-', v.latest || '-']);
  row(['**All (deduplicated)**', '', '', '', fmt(s.global.distinct_dates), s.global.earliest, s.global.latest]);
  L.push('');
  L.push('## The household by month', '');
  row(['Month', 'Visits', 'By status', 'By patient', 'Fees', 'Notices']); row([':---', '---:', ':---', ':---', '---:', '---:']);
  for (const m of months) {
    const h = s.household[m];
    row([m, h.appointments, Object.entries(h.by_status).map(([st, n]) => n + ' ' + st.replace(/_/g, ' ')).join(', ') || '-', Object.entries(h.by_patient).map(([p, n]) => p + ' ' + n).join(', ') || '-', h.fees, h.notices]);
  }
  row(['**Total**', seed.appointments.length, '', '', seed.fees.length, seed.notices.length]);
  L.push('');
  L.push('Household roles filled from the saved pages: ' + Object.entries(side.household.roles).map(([r, id]) => r + ' `' + id + '`').join(', ') + '. Waiting for the real capture: ' +
    (side.household.roles_missing.join(', ') || 'none') + '.', '');
  L.push('## Providers listed, by month', '');
  L.push('A provider counts from its `listed_since`, the CMS release that first lists the clinician in Los Angeles County (quarterly archives from 2025-01-16; a clinician already in the first archived release shows 2025-01-16). ' +
    s.undated_providers + ' providers have no listing date (not found in the CMS file) and are not counted here.', '');
  row(['Month', 'Listed']); row([':---', '---:']);
  for (const m of months) row([m, s.presence[m].listed]);
  L.push('');
  L.push('## Specialties with a provider', '');
  L.push('Seeded = providers whose primary specialty it is; shown = `specialties.list` `provider_count` (any of the provider\'s specialties); search = `visitwise.search` with the specialty, ' +
    SEARCH_RADIUS + ' miles from ' + seed.metro.home_zip + ', the next 90 days (a provider with no open time then is not listed).', '');
  row(['Specialty', 'Seeded', 'Shown', 'Search']); row([':---', '---:', '---:', '---:']);
  for (const x of specialties) row(['`' + x.id + '` (' + x.label + ')', x.seeded_primary, x.shown_in_specialty, x.search]);
  L.push('');
  L.push('## Scheduled events and the plan change', '');
  for (const e of json.events) L.push('- `' + e.event_id + '` ' + e.operation.replace('visitwise.', '') + ' at ' + e.at);
  if (json.plan_dropped) L.push('- The plan change drops `' + json.plan_dropped.plan_id + '` for `' + json.plan_dropped.provider_id + '` from ' + json.plan_dropped.effective_from + ', before the booked visit `' + json.plan_dropped.appointment_id + '`.');
  L.push('');
  L.push('## Gaps', '');
  for (const g of Object.values(json.gaps)) if (g) L.push('- ' + g);
  const empty = months.filter(m => fields.every(f => !s.byMonth[m][f]));
  L.push('- Months with no dated record at all: ' + (empty.length ? empty.join(', ') : 'none') + '.', '');
  L.push('## Commands', '');
  L.push('```sh', ...json.commands, '```', '');
  return {json, md: L.join('\n')};
}

async function main() {
  const args = process.argv.slice(2);
  const named = args.flatMap((x, i) => (x === '--seed' ? [args[i + 1]] : []));
  const seedFiles = named.length ? named.map(f => path.resolve(f)) : fs.readdirSync(path.join(APP_DIR, 'seeds')).filter(f => /^seed-\d+\.json$/.test(f))
    .sort((x, y) => Number(x.match(/\d+/)[0]) - Number(y.match(/\d+/)[0])).map(f => path.join(APP_DIR, 'seeds', f));
  const all = realData.loadSeeds();
  const labels = realData.labelsFor(all);
  let failed = 0, stale = 0, loadedTotal = 0;
  for (const seedFile of seedFiles) {
    const seedName = path.basename(seedFile).replace(/\.json$/, '');
    const text = fs.readFileSync(seedFile, 'utf8'), seed = JSON.parse(text);
    const side = readJson(seedFile.replace(/\.json$/, '.provenance.json'));
    const s = countSeed(seed, side, labels), a = await countAgent(seed, seedName, text), checks = crossCheck(seed, a);
    const {json, md} = report(seedFile, text, seed, side, s, a, checks, seedName);
    const out = {json: JSON.stringify(json, null, 2) + '\n', md};
    const files = {json: path.join(OUT_DIR, seedName + '.json'), md: path.join(OUT_DIR, seedName + '.md')};
    const bad = checks.filter(x => !x.pass);
    for (const x of bad) console.error(seedName + ' cross-check FAIL: ' + x.name + '\n  agent: ' + JSON.stringify(x.agent).slice(0, 300) + '\n  seed:  ' + JSON.stringify(x.seed).slice(0, 300));
    failed += bad.length; loadedTotal += a.loaded.loaded;
    if (args.includes('--check')) {
      const off = Object.entries(files).filter(([key, f]) => !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== out[key]).map(([, f]) => path.relative(APP_DIR, f));
      if (off.length) console.error('stale: ' + off.join(', ') + ' (run node tools/coverage.cjs to rewrite)');
      stale += off.length;
      console.log(JSON.stringify({seed: seedName, cross_checks: checks.length, failed: bad.length, stale: off.length, loaded: a.loaded.loaded}));
    } else {
      fs.mkdirSync(OUT_DIR, {recursive: true});
      fs.writeFileSync(files.json, out.json);
      fs.writeFileSync(files.md, out.md);
      console.log('wrote ' + Object.values(files).map(f => path.relative(APP_DIR, f)).join(', ') + ': ' + checks.length + ' cross-checks, ' + bad.length + ' failed; Core loaded ' + a.loaded.loaded);
    }
  }
  if (!args.includes('--check') && !named.length) {
    const want = new Set(seedFiles.flatMap(f => { const n = path.basename(f, '.json'); return [n + '.json', n + '.md']; }));
    for (const f of fs.existsSync(OUT_DIR) ? fs.readdirSync(OUT_DIR) : []) if (/^seed-\d+\.(json|md)$/.test(f) && !want.has(f)) fs.rmSync(path.join(OUT_DIR, f));
  }
  if (failed || stale) process.exit(1);
}

if (require.main === module) main().catch(e => { console.error(e.stack || e.message); process.exit(1); });
module.exports = {bundleFor, countSeed};
