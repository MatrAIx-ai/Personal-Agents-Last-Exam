#!/usr/bin/env node
'use strict';
// Reproducible count for a Visitwise seed (docs/submission-evidence.md, section 3 and "Reproducible count").
//
//   node tools/coverage.cjs [--seed seeds/seed-1.json]           write evidence/coverage/seed-1.{json,md}
//   node tools/coverage.cjs [--seed seeds/seed-1.json] --check   recount and require identical files
//
// It loads the seed through the real Core (Infra MCP, env.load_seed, into a disposable state directory, with
// the repository's visitwise.registry.json), reads the stored snapshot back, then counts what an Agent sees
// through the App's read tools over MCP: visitwise.providers.get for every provider, visitwise.reviews.list
// (every page), visitwise.practices.get for every practice, visitwise.plans.list, visitwise.household.get (people,
// coverages, saved providers, holds),
// visitwise.appointments.list for every patient, visitwise.notices.list, visitwise.specialties.list, and
// visitwise.search for each specialty and for the layout states. Each Agent-visible count is cross-checked
// against the seed file, and Core's `loaded` against the App's record count; a mismatch fails the run. Hours
// and closures are not records an Agent reads (it sees the open slots computed from them), so they are counted
// from the seed file. Labels (real / mixed / filled / synthetic) are those of tools/real-data.cjs.
// Node built-ins only, offline, deterministic: the output holds no timings and no temporary paths. A run makes
// about 800 sequential MCP calls (Core serialises them) and takes several minutes.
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
const CLOCK = require('../fixtures/clock.json').initial_time;
const TODAY = CLOCK.slice(0, 10);
const HOUSE_PLAN = 'cobaltcare-ppo-silver';
const EXAMPLE_SATURDAY = '2026-11-21';
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const fmt = n => Number(n).toLocaleString('en-US');
const months = (() => { const out = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(y + '-' + String(m).padStart(2, '0')); return out; })();
const BEFORE = 'before 2025', AFTER = 'after 2026';
const bucket = d => (d < WINDOW[0] ? BEFORE : d > WINDOW[1] ? AFTER : d.slice(0, 7));
const day = v => (v.length === 10 ? v : localDateOf(v));            // a date stays; a timestamp becomes its Los Angeles date
const tally = (list, key) => list.reduce((m, x) => { const k = key(x); m[k] = (m[k] || 0) + 1; return m; }, {});
const sorted = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));   // key order never decides a comparison
const monthEnd = m => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10); };

// The provenance bundle for seed-1: the package dataset re-scoped to the seed's records.
function bundleFor(seed, seedName) {
  const dataset = readJson(path.join(APP_DIR, 'contribution', 'dataset.json'));
  dataset.dataset_id = 'visitwise-' + seedName;
  dataset.description = 'Visitwise evaluation seed seeds/' + seedName + '.json (tools/generate-seeds.cjs): CMS-derived providers, practices and locations ' +
    'with invented names and moved street addresses; synthetic reviews, hours, closures, insurance plans and household. Package dataset: contribution/dataset.json.';
  dataset.record_source_ids = ['cms-ndf-2026-12-04', 'cms-ndf-archives', 'census-tiger-gazetteer-2026', 'seed-generator', 'visitwise-authored'];
  dataset.sources = dataset.sources.filter(s => s.source_id !== 'fixture-authored');
  dataset.expected_counts = {records: plugin.records(seed).length, assets: 0};
  return {dataset, catalog: readJson(path.join(APP_DIR, 'contribution', 'assets.catalog.json')), blobs: {}};
}

// ---------------------------------------------------------------------------------------------------
// Counts from the seed file itself.
function datedFields(seed) {
  const patients = seed.household.patients;
  return {
    'providers.listed_since': seed.providers.map(p => p.listed_since),
    'providers.accepted_plans[].from': seed.providers.flatMap(p => p.accepted_plans.map(a => a.from)),
    'household.patients[].coverages[].from': patients.flatMap(p => p.coverages.map(c => c.from)),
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
  const cols = [...months, BEFORE, AFTER];
  const byMonth = Object.fromEntries(cols.map(m => [m, {}]));
  for (const [k, list] of Object.entries(dated)) for (const m of cols) byMonth[m][k] = list.filter(d => bucket(d) === m).length;
  for (const m of cols) byMonth[m].distinct_dates = new Set(Object.values(dated).flat().filter(d => bucket(d) === m)).size;
  const perKind = Object.fromEntries(Object.entries(dated).map(([k, list]) => {
    const sorted = [...list].sort();
    return [k, {records: list.length, distinct_dates: new Set(list).size, in_window: list.filter(d => d >= WINDOW[0] && d <= WINDOW[1]).length,
      earliest: sorted[0] || null, latest: sorted[sorted.length - 1] || null}];
  }));
  const all = [...new Set(Object.values(dated).flat())].sort(), inWin = all.filter(d => d >= WINDOW[0] && d <= WINDOW[1]);
  // The household by month (its own visits, fees and notices).
  const household = Object.fromEntries(months.map(m => {
    const appts = seed.appointments.filter(a => day(a.start).startsWith(m));
    return [m, {appointments: appts.length, by_status: tally(appts, a => a.status), by_patient: tally(appts, a => a.patient_id),
      fees: seed.fees.filter(f => day(f.created_at).startsWith(m)).length, notices: seed.notices.filter(n => day(n.created_at).startsWith(m)).length}];
  }));
  // Providers listed in each month, by what the page shows: a listing date from the CMS release that first lists the
  // clinician (any date after the first archived release, 2025-01-16), a filled date (before 2025), or synthetic.
  // Nothing hidden (the release behind a filled date) is counted.
  const presence = Object.fromEntries(months.map(m => {
    const end = monthEnd(m), row = {listed: 0, from_cms_release: 0, filled: 0, synthetic: 0};
    for (const p of seed.providers) {
      if (p.listed_since > end) continue;
      row.listed++;
      const s = side.providers[p.id];
      if (s.label === 'synthetic') row.synthetic++;
      else if (p.listed_since > '2025-01-16') row.from_cms_release++;
      else row.filled++;
    }
    return [m, row];
  }));
  // Labels per kind.
  const kinds = realData.KINDS.map(k => {
    const rows = k.path.split('.').reduce((o, x) => o[x], seed);
    const split = {real: 0, mixed: 0, filled: 0, synthetic: 0};
    for (const r of rows) split[labels[String(r[k.id_field])].label]++;
    const sources = tally(rows, r => (r.provenance ? r.provenance.source_id : 'seed-generator'));
    return {kind: k.kind, path: k.path, records: rows.length, public: k.public, published_by_product: Boolean(k.published_by_product), ...split, sources,
      date_field: k.date_field};
  });
  return {dated, byMonth, perKind, household, presence, kinds,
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
        providers.push({id: got.provider.id, listed_since: got.provider.listed_since, review_count: got.provider.review_count, summary: got.review_summary,
          accepted_plans: got.accepted_plans.length, locations: got.locations.map(l => l.id), practice_id: got.practice.id, primary: got.provider.primary_specialty.id});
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
          intake_questions: got.intake_questions.length, providers: got.providers.map(x => x.id), size_band: got.practice.size_band ?? null});
      }
      // Search: every specialty in the default search (home ZIP, the next 7 days), and the layout states.
      const search = {};
      for (const s of specialties) {
        const all = await call('visitwise.search', {specialty_id: s.id}), plan = await call('visitwise.search', {specialty_id: s.id, plan_id: HOUSE_PLAN});
        search[s.id] = {total: all.total, with_house_plan: plan.total};
      }
      const allIds = async args => {
        const first = await call('visitwise.search', {...args, page: 1}), ids = first.results.map(r => r.provider.id);
        for (let page = 2; page <= first.page_count; page++) ids.push(...(await call('visitwise.search', {...args, page})).results.map(r => r.provider.id));
        return {total: first.total, ids};
      };
      const layout = {
        example: await allIds({specialty_id: 'pediatrics', zip: '90034', radius_miles: 5, plan_id: HOUSE_PLAN, language: 'Mandarin', date_from: EXAMPLE_SATURDAY, date_to: EXAMPLE_SATURDAY, sort: 'soonest'}),
        mia: await allIds({specialty_id: 'pediatrics', zip: '90034', radius_miles: 5, patient_id: 'pat-003', language: 'Mandarin', date_from: EXAMPLE_SATURDAY, date_to: EXAMPLE_SATURDAY}),
        results: await allIds({specialty_id: 'pediatrics', zip: '90034', plan_id: HOUSE_PLAN})
      };
      return {loaded, specialties, plans, household, appointments, notices, providers, reviews, reviewTotals, practices, search, layout, calls};
    } finally { await agent.close(); }
  } finally { fs.rmSync(stateDir, {recursive: true, force: true}); }
}

// ---------------------------------------------------------------------------------------------------
function crossCheck(seed, s, a) {
  const norm = v => (v && typeof v === 'object' && !Array.isArray(v) ? sorted(v) : v);
  const checks = [], add = (name, agentValue, seedValue) => checks.push({name, agent: norm(agentValue), seed: norm(seedValue),
    pass: JSON.stringify(norm(agentValue)) === JSON.stringify(norm(seedValue))});
  const ids = list => list.map(x => x.id).sort();
  const detailed = tally(seed.reviews, r => r.provider_id);
  add("Core's env.load_seed `loaded` = App objects = seed records", [a.loaded.loaded, a.loaded.app_objects], [plugin.records(seed).length, plugin.records(seed).length]);
  add('stored snapshot equals the seed', a.loaded.stored_equals_seed, true);
  add('provenance bundle passes Core\'s automated check', a.loaded.automated_pass, true);
  add('providers by id (providers.get)', ids(a.providers), ids(seed.providers));
  add('listed_since per provider (providers.get)', a.providers.map(p => p.listed_since), seed.providers.map(p => p.listed_since));
  add('accepted plans per provider (providers.get)', a.providers.map(p => p.accepted_plans), seed.providers.map(p => p.accepted_plans.length));
  add('locations per provider (providers.get)', a.providers.map(p => p.locations.slice().sort()), seed.providers.map(p => p.location_ids.slice().sort()));
  add('review count per provider = summary + detailed (providers.get)', a.providers.map(p => p.review_count),
    seed.providers.map(p => p.review_summary.count + (detailed[p.id] || 0)));
  add('detailed reviews per provider (reviews.list total)', seed.providers.map(p => a.reviewTotals[p.id]), seed.providers.map(p => detailed[p.id] || 0));
  add('reviews by id (reviews.list, every page)', ids(a.reviews), ids(seed.reviews));
  add('reviews by month (reviews.list submitted_at, Los Angeles date)', tally(a.reviews, r => bucket(day(r.submitted_at))), tally(seed.reviews, r => bucket(day(r.submitted_at))));
  add('practices by id (practices.get)', ids(a.practices), ids(seed.practices));
  add('locations by id (practices.get)', a.practices.flatMap(p => p.locations).sort(), ids(seed.locations));
  add('policy versions and intake questions per practice (practices.get)', a.practices.map(p => [p.policy_versions, p.intake_questions]),
    seed.practices.map(p => [p.policy_versions.length, p.intake_questions.length]));
  add('providers per practice (practices.get)', a.practices.map(p => p.providers.slice().sort()),
    seed.practices.map(pr => seed.providers.filter(p => p.practice_id === pr.id).map(p => p.id).sort()));
  add('practice size band (practices.get)', a.practices.map(p => p.size_band), seed.practices.map(p => p.size_band ?? null));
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
  add('providers per specialty (specialties.list provider_count)', a.specialties.map(x => [x.id, x.provider_count]),
    a.specialties.map(x => [x.id, seed.providers.filter(p => p.specialty_ids.includes(x.id)).length]));
  add('every specialty has at least 5 providers in the default search (search)', Object.values(a.search).every(x => x.total >= 5), true);
  add('proposal search example: pediatrics, 90034, 5 miles, ' + HOUSE_PLAN + ', Mandarin, Sat ' + EXAMPLE_SATURDAY + ' (search)', a.layout.example.total, 4);
  add('results page: pediatrics near 90034 with the household plan gives 25 to 45 (search)', a.layout.results.total >= 25 && a.layout.results.total <= 45, true);
  return checks;
}

// ---------------------------------------------------------------------------------------------------
function planState(seed, side, a) {
  const events = readJson(path.join(APP_DIR, 'seeds', 'seed-1.events.json'));
  const evs = Array.isArray(events) ? events : events.events;
  const taken = evs.find(e => e.operation === 'visitwise.slot.closed' && e.payload.reason === 'taken' &&
    seed.household.saved_provider_ids.some(id => e.payload.slot_id.startsWith('slot:' + id + ':')));
  const booked = seed.appointments.filter(x => x.status === 'booked').sort((x, y) => (x.start < y.start ? -1 : 1));
  const ending = seed.providers.filter(p => p.accepted_plans.some(x => x.plan_id === HOUSE_PLAN && x.to && x.to.startsWith('2026-12')) &&
    booked.some(x => x.provider_id === p.id));
  const showcase = side.provider_page;
  return {
    upcoming_visits: booked.map(x => ({id: x.id, patient_id: x.patient_id, provider_id: x.provider_id, start: x.start, visit_reason_id: x.visit_reason_id})),
    saved_provider_slot_taken: taken ? {event_id: taken.event_id, at: taken.at, slot_id: taken.payload.slot_id} : null,
    plan_ending_next_month: ending.map(p => ({id: p.id, to: p.accepted_plans.find(x => x.plan_id === HOUSE_PLAN).to})),
    provider_page: {id: showcase, detailed_reviews: seed.reviews.filter(r => r.provider_id === showcase).length,
      locations: seed.providers.find(p => p.id === showcase).location_ids.length},
    task1_mandarin_pediatricians: side.task1,
    search_example: a.layout.example, search_example_for_mia: a.layout.mia, results_page_total: a.layout.results.total,
    events: evs.map(e => ({event_id: e.event_id, at: e.at, operation: e.operation}))
  };
}

// Fallback totals over all CMS-derived providers (the sidecar publishes no per-provider or per-specialty step).
const STEPS = [['as_published', 'as published'], ['listing_filled', 'listing date filled'], ['secondary_hidden', 'secondary specialties hidden'],
  ['ten_year_band', 'ten-year band'], ['one_of_several_addresses', 'one of several addresses shown']];
function report(seedFile, text, seed, side, s, a, checks) {
  const c = side.cms_counts, ps = planState(seed, side, a);
  const specialties = a.specialties.map(x => {
    return {id: x.id, label: x.label, seeded_primary: seed.providers.filter(p => p.primary_specialty_id === x.id).length, shown_in_specialty: x.provider_count,
      search_default: a.search[x.id].total, search_with_house_plan: a.search[x.id].with_house_plan,
      cms_slice_primary: c.specialties[x.id].slice_primary, cms_slice_any: c.specialties[x.id].slice_any, cms_county_primary: c.specialties[x.id].la_county_primary,
      synthetic: seed.providers.filter(p => p.primary_specialty_id === x.id && side.providers[p.id].label === 'synthetic').length};
  });
  const json = {
    schema: 'visitwise.coverage.v1',
    seed: {file: path.relative(APP_DIR, seedFile), bytes: Buffer.byteLength(text), sha256: sha256(text), virtual_now: a.loaded.virtual_now,
      generator: 'tools/generate-seeds.cjs --seed 1 (mulberry32, seed ' + side.prng_seed + ')', events: 'seeds/seed-1.events.json'},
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
    against_plan: realData.planCounts(seed),
    reidentification: {k_min: side.selection.k_min, rule: side.selection.rule, k_min_seen: side.selection.k_min_seen, k_plain_min_seen: side.selection.k_plain_min_seen,
      k_histogram: side.selection.k_histogram, fallback_totals: side.selection.fallback_totals, roster_k_min: side.selection.roster_k_min, dentists_added: side.selection.dentists_added},
    plan_state: ps,
    cms: c,
    gaps: {
      past_closures: 'Closures before the clock are stored only for the household\'s ' + Object.keys(side.roles).length + ' providers (their history routes around them); past slots are never shown, ' +
        'so other providers\' past closures would be invisible. From the clock on, every provider has its holidays, vacations and other closures.',
      after_clock: 'After ' + CLOCK + ': the household\'s booked visits (to ' + ps.upcoming_visits.map(x => day(x.start)).sort().pop() + '), closures and plan changes; no reviews, fees or past notices (by design).',
      before_window: 'listed_since, plan acceptance and hours start before 2025 for providers already listed then (filled dates; see provider presence).',
      thin: ['dentistry: ' + (side.selection.eligible_by_specialty.dentistry || 0) + ' CMS dentists pass k >= 3, ' + side.selection.dentists_added.length + ' invented',
        'reviews are a detailed sample per provider; each provider\'s all-time count and averages are in review_summary']
    },
    commands: [
      'cd apps/visitwise',
      'node tools/generate-seeds.cjs --seed 1 --check',
      'node tools/coverage.cjs --check',
      'node tools/real-data.cjs --check'
    ]
  };

  const L = [], row = cells => L.push('| ' + cells.join(' | ') + ' |');
  const sum = (list, k) => list.reduce((t, x) => t + (x[k] || 0), 0);
  L.push('# Visitwise seed-1: coverage', '');
  L.push('Written by `tools/coverage.cjs` (do not edit by hand). Every Agent-visible number below was counted through the App\'s Agent read tools over MCP after loading the seed through the real Core, and cross-checked against the seed file. Hours and closures are counted from the seed file (an Agent sees only the open slots computed from them).', '');
  L.push('## Seed and count', '');
  row(['Item', 'Value']); row([':---', ':---']);
  row(['Seed file', '`apps/visitwise/' + json.seed.file + '` (scheduled events: `seeds/seed-1.events.json`, ' + ps.events.length + ')']);
  row(['Bytes / SHA-256', fmt(json.seed.bytes) + ' / `' + json.seed.sha256 + '`']);
  row(['Generator', '`' + json.seed.generator + '`']);
  row(['Clock (`virtual_now`)', json.seed.virtual_now]);
  row(['Time zone (all local dates)', ZONE]);
  row(['Report window', WINDOW[0] + ' to ' + WINDOW[1] + ' (' + s.global.window_days + ' days)']);
  row(['Core `env.load_seed` `loaded`', fmt(a.loaded.loaded) + ' objects = ' + fmt(a.loaded.records) + ' seed records; stored snapshot equals the seed: ' + a.loaded.stored_equals_seed]);
  row(['Provenance bundle', '`' + a.loaded.dataset_id + '` (contribution/dataset.json re-scoped to the seed), Core automated check: ' + (a.loaded.automated_pass ? 'pass' : 'FAIL')]);
  row(['Agent reads', Object.entries(a.calls).map(([k, n]) => '`' + k.replace('visitwise.', '') + '` ' + n).join(', ') + ' (registry `visitwise.registry.json`)']);
  L.push('');
  L.push('Cross-checks (Agent view against the seed file):', '');
  for (const x of checks) L.push('- ' + (x.pass ? 'pass' : '**FAIL**') + ': ' + x.name);
  L.push('');
  L.push('## Counts against the approved plan', '');
  L.push('The approved proposal (`proposals/environment/visitwise.md`, "Synthetic data and assets") gives these counts per seed.', '');
  row(['Item', 'Plan', 'Seed-1', 'Why']); row([':---', ':---', ':---', ':---']);
  for (const r of json.against_plan) row([r.item, r.plan, r.seed, r.reason]);
  L.push('');
  L.push('## Headline', '');
  const k = Object.fromEntries(s.kinds.map(x => [x.kind, x]));
  L.push('- ' + fmt(seed.providers.length) + ' providers (' + k.providers.mixed + ' CMS-derived, ' + k.providers.synthetic + ' invented dentists) in ' + fmt(seed.practices.length) + ' practices at ' +
    fmt(seed.locations.length) + ' locations, across ' + seed.metro.zips.length + ' ZIPs of the `la-westside` slice; every one of the ' + a.specialties.length + ' specialties has at least ' +
    Math.min(...specialties.map(x => x.seeded_primary)) + ' providers by primary specialty and ' + Math.min(...specialties.map(x => x.search_default)) + ' in the default search.');
  L.push('- ' + fmt(seed.templates.length) + ' weekly-hours templates and ' + fmt(seed.exceptions.length) + ' closures or extra hours; ' + fmt(seed.carriers.length) + ' carriers and ' +
    fmt(seed.plans.length) + ' plans, ' + fmt(s.perKind['providers.accepted_plans[].from'].records) + ' provider-plan acceptance rows.');
  L.push('- ' + fmt(seed.reviews.length) + ' detailed reviews (from ' + s.perKind['reviews.submitted_at'].earliest + ' to ' + s.perKind['reviews.submitted_at'].latest + '); review summaries total ' +
    fmt(seed.providers.reduce((t, p) => t + p.review_summary.count, 0)) + ' all-time ratings.');
  L.push('- The household (4 people): ' + seed.appointments.length + ' visits (' + Object.entries(tally(seed.appointments, x => x.status)).map(([st, n]) => n + ' ' + st.replace(/_/g, ' ')).join(', ') +
    '), ' + seed.fees.length + ' fees, ' + seed.notices.length + ' notices.');
  L.push('- Distinct local dates over all dated fields (deduplicated): ' + fmt(s.global.distinct_dates) + ', from ' + s.global.earliest + ' to ' + s.global.latest + '; ' +
    fmt(s.global.distinct_dates_in_window) + ' of the ' + s.global.window_days + ' days of the window.', '');

  L.push('## Record kinds: real, mixed, filled and synthetic', '');
  L.push('Labels are those of `evidence/data/labels.json` (`tools/real-data.cjs`; format and reasons in `evidence/data/record-kinds.md`). "Published by Zocdoc" kinds are synthetic because Zocdoc\'s terms forbid collecting them; keeping them synthetic is proposed in the PR and the reviewer has not yet answered.', '');
  row(['Kind', 'Records', 'Real', 'Mixed', 'Filled', 'Synthetic', 'By source', 'Date field']); row([':---', '---:', '---:', '---:', '---:', '---:', ':---', ':---']);
  for (const x of s.kinds) row(['`' + x.kind + '`' + (x.published_by_product ? ' (published by Zocdoc)' : x.public ? ' (public)' : ''), fmt(x.records), fmt(x.real), fmt(x.mixed), fmt(x.filled), fmt(x.synthetic),
    Object.entries(x.sources).map(([id, n]) => '`' + id + '` ' + fmt(n)).join(', '), x.date_field ? '`' + x.date_field + '`' : '-']);
  row(['**All records**', fmt(sum(s.kinds, 'records')), fmt(sum(s.kinds, 'real')), fmt(sum(s.kinds, 'mixed')), fmt(sum(s.kinds, 'filled')), fmt(sum(s.kinds, 'synthetic')), '', '']);
  L.push('');
  L.push('The total equals Core\'s `loaded` (' + fmt(a.loaded.loaded) + '). Real-derived share: ' + Math.round(sum(s.kinds, 'mixed') / sum(s.kinds, 'records') * 1000) / 10 +
    '% of all records; ' + Math.round((k.providers.mixed + k.practices.mixed + k.locations.mixed) / (k.providers.records + k.practices.records + k.locations.records) * 1000) / 10 +
    '% of the directory kinds (providers, practices, locations): providers ' + k.providers.mixed + ' of ' + k.providers.records + ', practices ' + k.practices.mixed + ' of ' +
    k.practices.records + ', locations ' + k.locations.mixed + ' of ' + k.locations.records + '.', '');
  const labels = realData.labelsFor(seed, side);
  const practiceKinds = {group: seed.practices.filter(pr => labels[pr.id].label === 'mixed'), composite: seed.practices.filter(pr => side.practices[pr.id]?.composite)};
  L.push('Practices: ' + practiceKinds.group.length + ' of one CMS group, or a clinician who bills alone (`mixed`; ' + practiceKinds.group.filter(pr => side.practices[pr.id].seeded_providers === 1).length +
    ' of them show one provider), ' + practiceKinds.composite.length + ' composite practices (`synthetic`: invented groupings of single providers from different CMS groups, whose only ' +
    'CMS-derived fact is the size band those groups share) and ' + (seed.practices.length - practiceKinds.group.length - practiceKinds.composite.length) + ' invented dentists\' practices.', '');

  L.push('## By month (local dates, ' + ZONE + ')', '');
  L.push('One date field per source. Columns: providers listed (`listed_since`), plan acceptance starts (`accepted_plans[].from`), household coverage starts, practice policy versions, hours templates (`from`), closures and extra hours (`date`), reviews (`submitted_at`), household visits (`start`), fees and notices (`created_at`).', '');
  const fields = Object.keys(s.dated), short = {'providers.listed_since': 'Listed', 'providers.accepted_plans[].from': 'Plan from', 'household.patients[].coverages[].from': 'Coverage from',
    'practices.policy_versions[].from': 'Policy from', 'templates.from': 'Hours from', 'exceptions.date': 'Closures', 'reviews.submitted_at': 'Reviews', 'appointments.start': 'Visits',
    'fees.created_at': 'Fees', 'notices.created_at': 'Notices'};
  row(['Month', ...fields.map(f => short[f]), 'Distinct dates']); row([':---', ...fields.map(() => '---:'), '---:']);
  for (const m of [BEFORE, ...months, AFTER]) row([m, ...fields.map(f => fmt(s.byMonth[m][f])), fmt(s.byMonth[m].distinct_dates)]);
  row(['**Total**', ...fields.map(f => fmt(s.perKind[f].records)), fmt(s.global.distinct_dates) + ' (dedup.)']);
  L.push('');
  L.push('## Dates per field', '');
  row(['Field', 'Records', 'In the window', 'Distinct dates', 'Earliest', 'Latest']); row([':---', '---:', '---:', '---:', ':---', ':---']);
  for (const [f, v] of Object.entries(s.perKind)) row(['`' + f + '`', fmt(v.records), fmt(v.in_window), fmt(v.distinct_dates), v.earliest, v.latest]);
  row(['**All (deduplicated)**', '', '', fmt(s.global.distinct_dates), s.global.earliest, s.global.latest]);
  L.push('');
  L.push('## The household by month', '');
  row(['Month', 'Visits', 'By status', 'By patient', 'Fees', 'Notices']); row([':---', '---:', ':---', ':---', '---:', '---:']);
  for (const m of months) {
    const h = s.household[m];
    row([m, h.appointments, Object.entries(h.by_status).map(([st, n]) => n + ' ' + st.replace(/_/g, ' ')).join(', ') || '-', Object.entries(h.by_patient).sort().map(([p, n]) => p + ' ' + n).join(', ') || '-', h.fees, h.notices]);
  }
  row(['**Total**', seed.appointments.length, '', '', seed.fees.length, seed.notices.length]);
  L.push('');
  L.push('## Providers listed, by month: listing date from a CMS release, filled, synthetic', '');
  L.push('A provider counts from its `listed_since`, as the page shows it. A date after 2025-01-16 comes from the CMS release that first lists the clinician in Los Angeles County (quarterly archives 2025-01-16 to 2026-10-15); a date before 2025 is filled (drawn from the shown graduation band); the 2 invented dentists are synthetic. Nothing hidden, such as the release behind a filled date, is counted.', '');
  row(['Month', 'Listed', 'From a CMS release', 'Filled', 'Synthetic']); row([':---', '---:', '---:', '---:', '---:']);
  for (const m of months) { const p = s.presence[m]; row([m, p.listed, p.from_cms_release, p.filled, p.synthetic]); }
  L.push('');
  L.push('## Specialties', '');
  L.push('Seeded = providers whose primary specialty it is; shown = `specialties.list` `provider_count` (primary or shown secondary specialty); search = `visitwise.search` with the specialty only (home ZIP 90034, the next 7 days) and with the household plan ' + HOUSE_PLAN +
    '; CMS = distinct clinicians in the slice (primary / any) and in Los Angeles County (primary), release 2026-12-04.', '');
  row(['Specialty', 'Seeded', 'Shown', 'Search', 'With plan', 'CMS slice', 'CMS county', 'Invented']);
  row([':---', ...Array(7).fill('---:')]);
  for (const x of specialties) row(['`' + x.id + '`', x.seeded_primary, x.shown_in_specialty, x.search_default, x.search_with_house_plan, fmt(x.cms_slice_primary) + ' / ' + fmt(x.cms_slice_any),
    fmt(x.cms_county_primary), x.synthetic]);
  row(['**All**', seed.providers.length, '', '', '', fmt(c.slice.clinicians_in_a_25_specialty), '', side.selection.dentists_added.length]);
  L.push('');
  const ft = side.selection.fallback_totals;
  L.push('Re-identification rule: ' + side.selection.rule + ' Fallback totals over the ' + (seed.providers.length - side.selection.dentists_added.length) +
    ' CMS-derived providers (never per provider or per specialty; a provider can take more than one step): ' + STEPS.map(([key, name]) => name + ' ' + ft[key]).join(', ') +
    '. Smallest k under the rule: ' + side.selection.k_min_seen + ' (providers by k: ' + Object.entries(side.selection.k_histogram).map(([key, n]) => key + ': ' + n).join(', ') +
    '); smallest plain county k: ' + side.selection.k_plain_min_seen + '; smallest roster k: ' + side.selection.roster_k_min +
    '. No Zocdoc count was recorded (part of the exception we proposed in the PR, which the reviewer has not yet answered); the CMS slice count stands in.', '');
  L.push('## Plan §2 state at the clock and layout states', '');
  L.push('- Upcoming visits: ' + ps.upcoming_visits.map(x => '`' + x.id + '` (' + x.patient_id + ', ' + x.provider_id + ', ' + x.start + ')').join('; ') + '.');
  L.push('- The saved provider\'s only open slot this week is taken by the scheduled event `' + (ps.saved_provider_slot_taken ? ps.saved_provider_slot_taken.event_id + '` at ' + ps.saved_provider_slot_taken.at + ' (`' + ps.saved_provider_slot_taken.slot_id + '`)' : 'none`') + '.');
  L.push('- Acceptance of ' + HOUSE_PLAN + ' ending next month: ' + ps.plan_ending_next_month.map(x => '`' + x.id + '` (to ' + x.to + ')').join(', ') + '.');
  L.push('- Provider page: `' + ps.provider_page.id + '`, a pediatrician with ' + ps.provider_page.detailed_reviews + ' detailed reviews and ' + ps.provider_page.locations + ' locations.');
  L.push('- Task 1 Mandarin-speaking pediatricians with Saturday hours: ' + Object.entries(ps.task1_mandarin_pediatricians).map(([m, id]) => m + ' `' + id + '`').join(', ') + '.');
  L.push('- Search example (pediatrics, 90034, 5 miles, ' + HOUSE_PLAN + ', Mandarin, ' + EXAMPLE_SATURDAY + '): ' + ps.search_example.total + ' (' + ps.search_example.ids.map(x => '`' + x + '`').join(', ') + '); for Mia (her own plan): ' +
    ps.search_example_for_mia.total + ' (' + ps.search_example_for_mia.ids.map(x => '`' + x + '`').join(', ') + '). Results page (pediatrics near 90034 with the plan): ' + ps.results_page_total + '.');
  L.push('- Scheduled events: ' + ps.events.map(e => '`' + e.event_id + '` ' + e.operation.replace('visitwise.', '') + ' at ' + e.at).join('; ') + '.', '');
  L.push('## Gaps', '');
  L.push('- Past closures: ' + json.gaps.past_closures);
  L.push('- ' + json.gaps.after_clock);
  L.push('- Before the window: ' + json.gaps.before_window);
  L.push('- Thin by source: ' + json.gaps.thin.join('; ') + '.');
  const empty = months.filter(m => fields.every(f => !s.byMonth[m][f]));
  L.push('- Months with no dated record at all: ' + (empty.length ? empty.join(', ') : 'none') + '.', '');
  L.push('## Commands', '');
  L.push('```sh', ...json.commands, '```', '');
  return {json, md: L.join('\n')};
}

async function main() {
  const args = process.argv.slice(2), i = args.indexOf('--seed');
  const seedFile = path.resolve(i >= 0 ? args[i + 1] : path.join(APP_DIR, 'seeds', 'seed-1.json'));
  const seedName = path.basename(seedFile).replace(/\.json$/, '');
  const text = fs.readFileSync(seedFile, 'utf8'), seed = JSON.parse(text);
  const side = readJson(seedFile.replace(/\.json$/, '.provenance.json'));
  const labels = realData.labelsFor(seed, side);
  const s = countSeed(seed, side, labels), a = await countAgent(seed, seedName, text), checks = crossCheck(seed, s, a);
  const {json, md} = report(seedFile, text, seed, side, s, a, checks);
  const out = {json: JSON.stringify(json, null, 2) + '\n', md};
  const files = {json: path.join(OUT_DIR, seedName + '.json'), md: path.join(OUT_DIR, seedName + '.md')};
  const failed = checks.filter(x => !x.pass);
  for (const x of failed) console.error('cross-check FAIL: ' + x.name + '\n  agent: ' + JSON.stringify(x.agent).slice(0, 300) + '\n  seed:  ' + JSON.stringify(x.seed).slice(0, 300));
  if (args.includes('--check')) {
    const stale = Object.entries(files).filter(([key, f]) => !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== out[key]).map(([, f]) => path.relative(APP_DIR, f));
    if (stale.length) console.error('stale: ' + stale.join(', ') + ' (run node tools/coverage.cjs to rewrite)');
    console.log(JSON.stringify({cross_checks: checks.length, failed: failed.length, stale: stale.length, loaded: a.loaded.loaded}));
    process.exit(failed.length || stale.length ? 1 : 0);
  }
  fs.mkdirSync(OUT_DIR, {recursive: true});
  fs.writeFileSync(files.json, out.json);
  fs.writeFileSync(files.md, out.md);
  console.log('wrote ' + Object.values(files).map(f => path.relative(APP_DIR, f)).join(', ') + ': ' + checks.length + ' cross-checks, ' + failed.length + ' failed; Core loaded ' + a.loaded.loaded);
  if (failed.length) process.exit(1);
}

if (require.main === module) main().catch(e => { console.error(e.stack || e.message); process.exit(1); });
module.exports = {bundleFor, countSeed};
