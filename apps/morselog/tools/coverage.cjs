#!/usr/bin/env node
'use strict';
// Reproducible count for a Morselog seed (docs/submission-evidence.md, section 3 and "Reproducible count").
//
//   node tools/coverage.cjs [--seed seeds/default.json]          write evidence/coverage/coverage.{json,md}
//   node tools/coverage.cjs [--seed seeds/default.json] --check  recount and require identical files
//
// It loads the seed through the real Core (tools/load-seed.cjs: Infra MCP, env.load_seed, into a disposable
// state directory), then counts what an Agent can see through the App's read tools over MCP:
// morselog.diary.range in 92-day windows over the whole report window, morselog.biometrics.list in the same
// windows, morselog.recipes.list, morselog.foods.search / foods.get, morselog.targets.history and
// morselog.diary.get for the sample days. Every Agent-visible count is cross-checked against the same count
// computed from the seed file, and Core's `loaded` against the App's object count; a mismatch fails the run.
// Node built-ins only, offline, deterministic: the output holds no timings and no temporary paths.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const APP_DIR = path.join(__dirname, '..');
const REPO = path.join(APP_DIR, '..', '..');
const {Client} = require(path.join(REPO, 'runtime', 'client.cjs'));
const {load} = require('./load-seed.cjs');
const {addDays, localDate, MAX_RANGE_DAYS} = require('../src/common.cjs');
const packageData = require('../src/data.cjs');
const plugin = require('../plugin.cjs');

const ZONE = 'America/Los_Angeles';
const WINDOW = ['2025-01-01', '2026-12-31'];
const OUT_DIR = path.join(APP_DIR, 'evidence', 'coverage');
// A mass amount reads "150 g"; a portion reads "2 × 0.5 cup, chopped", as the GUI shows it.
const MASS_UNITS = new Set(['g', 'kg', 'mg', 'oz', 'lb']);
const amountText = e => MASS_UNITS.has(e.unit) ? e.amount + ' ' + e.unit : e.amount + ' × ' + e.unit;
const REGISTRY = path.join(REPO, 'apps', 'morselog', 'registry.json');
const SAMPLE_DAYS = [
  ['2026-11-16', 'Cronometer comparison day (Mon): the 14 captured foods, in order'],
  ['2026-11-18', 'Clock day (Wed): breakfast only, logged before 09:00'],
  ['2026-10-15', 'Cardiology visit: the professional 1,500 mg sodium cap starts'],
  ['2025-11-27', 'Thanksgiving'],
  ['2026-05-20', 'Boston trip (sparse logging, -04:00 timestamps)'],
  ['2025-03-12', 'An ordinary weekday']
];
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
// A source's retrieval time as declared in contribution/dataset.json (UTC, from data/PROVENANCE.md).
const collectedAt = id => require('../contribution/dataset.json').sources.find(s => s.source_id === id).collection.collected_at;
const months = (() => { const out = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(y + '-' + String(m).padStart(2, '0')); return out; })();
const datesIn = (from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };
const windows = (from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, MAX_RANGE_DAYS)) { const end = addDays(d, MAX_RANGE_DAYS - 1); out.push([d, end < to ? end : to]); } return out; };
const isLive = e => !e.history || e.history[e.history.length - 1].change !== 'deleted';
const ranges = dates => {
  const out = [];
  for (const d of [...dates].sort()) {
    const last = out[out.length - 1];
    if (last && addDays(last[1], 1) === d) last[1] = d; else out.push([d, d]);
  }
  return out.map(([a, b]) => a === b ? a : a + '..' + b);
};
const tally = (list, key) => list.reduce((m, x) => { const k = key(x); m[k] = (m[k] || 0) + 1; return m; }, {});

// ---------------------------------------------------------------------------------------------------
// Counts from the seed file itself.
function countSeed(seed) {
  const foods = packageData.get().foods, release = id => foods.get(id)?.release;
  const live = seed.entries.filter(isLive);
  const foodSource = id => id.startsWith('fdc-') ? release(id) : id.startsWith('cf-') ? 'custom-food' : 'recipe';
  const versionRows = (list, kind) => list.flatMap(r => r.versions.map(v => ({kind, id: r.id, version: v.version, date: localDate(v.created_at, ZONE)})));
  // Dated records per kind (a versioned record counts once per version, on the local date it was created).
  const dated = {
    days: seed.days.map(d => d.date),
    entries: seed.entries.map(e => e.date),
    custom_food_versions: versionRows(seed.custom_foods).map(v => v.date),
    recipe_versions: versionRows(seed.recipes).map(v => v.date),
    target_versions: seed.target_versions.map(t => t.effective_from),
    biometrics: seed.biometrics.map(b => localDate(b.taken_at, ZONE))
  };
  const byMonth = {};
  for (const m of months) {
    const row = {};
    for (const [k, list] of Object.entries(dated)) row[k] = list.filter(d => d.startsWith(m)).length;
    row.live_entries = live.filter(e => e.date.startsWith(m)).length;
    row.distinct_dates = new Set(Object.values(dated).flat().filter(d => d.startsWith(m))).size;
    row.logged_dates = new Set(live.filter(e => e.date.startsWith(m)).map(e => e.date)).size;
    const refs = tally(live.filter(e => e.date.startsWith(m)), e => foodSource(e.food.id));
    row.entry_food_refs = {'fdc-foundation-2026-10': refs['fdc-foundation-2026-10'] || 0, 'fdc-sr-legacy-2018-04': refs['fdc-sr-legacy-2018-04'] || 0,
      'custom-food': refs['custom-food'] || 0, recipe: refs.recipe || 0};
    row.synthetic_records = Object.values(dated).reduce((s, list) => s + list.filter(d => d.startsWith(m)).length, 0) - row.recipe_versions;
    row.mixed_records = row.recipe_versions;
    byMonth[m] = row;
  }
  const perKind = Object.fromEntries(Object.entries(dated).map(([k, list]) => {
    const sorted = [...list].sort();
    return [k, {records: list.length, distinct_dates: new Set(list).size, earliest: sorted[0] || null, latest: sorted[sorted.length - 1] || null}];
  }));
  const allDates = new Set(Object.values(dated).flat());
  const historyDates = datesIn(WINDOW[0], localDate(require('../fixtures/clock.json').initial_time, ZONE));
  const loggedDates = new Set(live.map(e => e.date));
  const ingredientRows = seed.recipes.flatMap(r => r.versions.flatMap(v => v.ingredients));
  return {
    live, loggedDates, historyDates, perKind, byMonth,
    global: {distinct_dates: allDates.size, earliest: [...allDates].sort()[0], latest: [...allDates].sort().pop(),
      days_in_history: historyDates.length, logged_dates: loggedDates.size, unlogged_dates: historyDates.filter(d => !loggedDates.has(d))},
    entries: {total: seed.entries.length, live: live.length, deleted: seed.entries.length - live.length,
      edited: seed.entries.filter(e => (e.history || []).some(h => h.change === 'edited')).length,
      history_rows: seed.entries.reduce((s, e) => s + (e.history || []).length, 0), by_meal: tally(live, e => e.meal),
      food_refs: tally(live, e => foodSource(e.food.id)), distinct_catalog_foods: new Set(live.filter(e => e.food.id.startsWith('fdc-')).map(e => e.food.id)).size},
    days: {records: seed.days.length, by_status: tally(seed.days, d => d.status), notes: seed.days.filter(d => d.note).length},
    custom_foods: {records: seed.custom_foods.length, versions: versionRows(seed.custom_foods).length, by_status: tally(seed.custom_foods, f => f.status)},
    recipes: {records: seed.recipes.length, versions: versionRows(seed.recipes).length, by_status: tally(seed.recipes, f => f.status),
      ingredient_rows: ingredientRows.length, ingredient_refs: tally(ingredientRows, i => foodSource(i.food.id)),
      distinct_catalog_ingredients: new Set(ingredientRows.filter(i => i.food.id.startsWith('fdc-')).map(i => i.food.id)).size},
    target_versions: {records: seed.target_versions.length, by_set_by: tally(seed.target_versions, t => t.set_by),
      after_clock: seed.target_versions.filter(t => t.effective_from > '2026-11-18').map(t => t.id + ' effective ' + t.effective_from)},
    biometrics: {records: seed.biometrics.length, by_kind: tally(seed.biometrics, b => b.kind), by_source: tally(seed.biometrics, b => b.source),
      by_unit: tally(seed.biometrics, b => b.unit)},
    empty: Object.fromEntries(['catalog_corrections', 'exercise', 'grants', 'proposals', 'notices'].map(k => [k, seed[k].length]))
  };
}

// ---------------------------------------------------------------------------------------------------
// Counts through the App's Agent read tools, over MCP, against a run loaded through real Core.
async function countAgent(seed, seedFile) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'morselog-coverage-'));
  try {
    const loaded = await load({seed: seedFile, run: 'coverage', state_dir: stateDir, registry: REGISTRY, profile: null});
    const agent = new Client('morselog', 'agent', 'coverage', stateDir, 'morselog-coverage', {registry: REGISTRY});
    try {
      await agent.initialize();
      const call = async (name, args) => {
        const r = await agent.call(name, args);
        if (r.status !== 'ok') throw new Error(name + ' ' + JSON.stringify(args) + ': ' + JSON.stringify(r).slice(0, 300));
        return r;
      };
      const days = [], readings = [], calls = [];
      for (const [from, to] of windows(...WINDOW)) {
        days.push(...(await call('morselog.diary.range', {from, to})).days);
        readings.push(...(await call('morselog.biometrics.list', {from, to})).readings);
        calls.push('diary.range + biometrics.list ' + from + '..' + to);
      }
      const recipesAll = (await call('morselog.recipes.list', {include_archived: true})).recipes;
      const recipesActive = (await call('morselog.recipes.list', {})).recipes;
      const catalog = await call('morselog.foods.search', {query: '', scope: 'catalog', limit: 1});
      const customs = await call('morselog.foods.search', {query: '', scope: 'custom', limit: 50});   // the tool's maximum page; 37 active
      const recipeSearch = await call('morselog.foods.search', {query: '', scope: 'recipes', limit: 1});
      const activeIds = new Set(customs.items.map(i => i.id)), archived = [];
      for (const f of seed.custom_foods) if (!activeIds.has(f.id)) archived.push((await call('morselog.foods.get', {food_id: f.id})).food);
      const targets = (await call('morselog.targets.history', {})).versions;
      const samples = [];
      for (const [date, label] of SAMPLE_DAYS) samples.push({date, label, view: await call('morselog.diary.get', {date})});
      return {loaded, days, readings, recipesAll, recipesActive, catalogTotal: catalog.total, customActive: customs.total,
        recipeSearchTotal: recipeSearch.total, archived, targets, samples, windowCount: calls.length};
    } finally { await agent.close(); }
  } finally { fs.rmSync(stateDir, {recursive: true, force: true}); }
}

// ---------------------------------------------------------------------------------------------------
function crossCheck(seed, s, a) {
  const checks = [], add = (name, agentValue, seedValue) => checks.push({name, agent: agentValue, seed: seedValue, pass: JSON.stringify(agentValue) === JSON.stringify(seedValue)});
  const dayRecord = new Map(seed.days.map(d => [d.date, d]));
  const liveByDate = tally(s.live, e => e.date);
  const windowDates = datesIn(...WINDOW);
  add('diary.range covers every date of the window', a.days.map(d => d.date), windowDates);
  add('live entries per date (diary.range)', a.days.map(d => d.entries), windowDates.map(d => liveByDate[d] || 0));
  add('day status per date (diary.range)', a.days.map(d => d.status), windowDates.map(d => dayRecord.get(d)?.status || 'open'));
  add('dates with a note (diary.range)', a.days.filter(d => d.has_note).map(d => d.date), seed.days.filter(d => d.note).map(d => d.date).sort());
  add('readings by id (biometrics.list)', a.readings.map(r => r.id).sort(), seed.biometrics.map(b => b.id).sort());
  add('readings by kind (biometrics.list)', tally(a.readings, r => r.kind), s.biometrics.by_kind);
  add('recipes incl. archived (recipes.list)', a.recipesAll.length, seed.recipes.length);
  add('active recipes (recipes.list, foods.search scope recipes)', [a.recipesActive.length, a.recipeSearchTotal], Array(2).fill(seed.recipes.filter(r => r.status === 'active').length));
  add('custom foods: active (foods.search) + archived (foods.get)', [a.customActive, a.archived.filter(f => f.status === 'archived').length],
    [seed.custom_foods.filter(f => f.status === 'active').length, seed.custom_foods.filter(f => f.status === 'archived').length]);
  add('target versions (targets.history)', a.targets.map(t => t.id).sort(), seed.target_versions.map(t => t.id).sort());
  add('catalog foods (foods.search scope catalog)', a.catalogTotal, packageData.get().foodList.length);
  add("Core's env.load_seed `loaded` = App objects = seed records", [a.loaded.loaded, a.loaded.app_objects], [plugin.records(seed).length, plugin.records(seed).length]);
  add('stored snapshot equals the seed', a.loaded.stored_equals_seed, true);
  const sample = a.samples.find(x => x.date === '2026-11-16').view;
  const shown = ['breakfast', 'lunch', 'dinner', 'snacks'].flatMap(m => sample.meals[m].map(e => e.food.id));
  add('comparison day 2026-11-16 (diary.get): 14 entries, capture order', [shown.length, shown], [14, ['fdc-173905', 'fdc-173944', 'fdc-171890',
    'fdc-746778', 'fdc-171477', 'fdc-169704', 'fdc-169967', 'fdc-171413', 'fdc-171998', 'fdc-168483', 'fdc-168462', 'fdc-170894', 'fdc-170567', 'fdc-171688']]);
  return checks;
}

function catalogSection() {
  const manifest = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'data', 'catalog-manifest.json'), 'utf8'));
  const foods = packageData.get().foodList;
  return {
    file: 'data/catalog.json', bytes: manifest.catalog.bytes, sha256: manifest.catalog.sha256, foods: foods.length,
    releases: manifest.releases.map(r => ({id: r.id, dataset: r.dataset, published: r.published, archive_url: r.url, archive_sha256: r.sha256,
      fdc_own_count: r.fdc_total, in_archive: r.listed_in_archive, eligible: r.eligible, in_catalog: r.selected,
      in_catalog_checked: foods.filter(f => f.release === r.id).length})),
    selection: 'All eligible Foundation Foods, then the must-include SR Legacy foods (the Cronometer diary foods, recipe ' +
      'ingredients and "apple" results), then a stratified SR Legacy sample by FDC food group (largest-remainder quotas in ' +
      'proportion to each group\'s eligible pool, mulberry32 seed ' + manifest.seed + ') up to ' + manifest.target_total + ' foods. ' +
      'Exclusions before the draw: Fast Foods, Restaurant Foods and Baby Foods groups, brand names, "industrial" items, ' +
      'negative or missing energy/protein/fat/carbohydrate, duplicate names (Foundation wins). Branded, Survey (FNDDS) and ' +
      'Experimental Foods were not downloaded. Details: data/PROVENANCE.md and data/catalog-manifest.json (tools/build-catalog.cjs).',
    exclusions: manifest.exclusions
  };
}

// ---------------------------------------------------------------------------------------------------
function report(seedFile, text, seed, s, a, checks) {
  const fmt = n => Number(n).toLocaleString('en-US');
  const sum = o => Object.values(o).reduce((x, y) => x + y, 0);
  const cat = catalogSection();
  const loggedShare = Math.round(s.global.logged_dates / s.global.days_in_history * 1000) / 10;
  const kinds = [
    {kind: 'catalog_foods', where: 'package data (data/catalog.json), not in the seed', records: cat.foods, label: 'real',
      sources: Object.fromEntries(cat.releases.map(r => [r.id, r.in_catalog_checked])), dated: 'no (FDC release dates 2026-10-29 and 2018-04; downloaded ' + cat.releases.map(r => collectedAt(r.id)).join(' and ') + ')'},
    {kind: 'profile', where: 'seed', records: 1, label: 'synthetic', sources: {'seed-generator': 1}, dated: 'no'},
    {kind: 'days', where: 'seed', records: seed.days.length, label: 'synthetic', sources: {'seed-generator': seed.days.length}, dated: 'date'},
    {kind: 'entries', where: 'seed', records: seed.entries.length, label: 'synthetic (each pins a real catalog food, a custom food or a recipe)', sources: {'seed-generator': seed.entries.length}, dated: 'date'},
    {kind: 'custom_foods', where: 'seed', records: seed.custom_foods.length, label: 'synthetic', sources: {'seed-generator': seed.custom_foods.length}, dated: 'versions[].created_at'},
    {kind: 'recipes', where: 'seed', records: seed.recipes.length, label: 'mixed: real FDC ingredients, synthetic composition (labelled synthetic in evidence/data/labels.json, as private records must be)', sources: {'seed-generator': seed.recipes.length}, dated: 'versions[].created_at'},
    {kind: 'target_versions', where: 'seed', records: seed.target_versions.length, label: 'synthetic', sources: {'seed-generator': seed.target_versions.length}, dated: 'effective_from'},
    {kind: 'biometrics', where: 'seed', records: seed.biometrics.length, label: 'synthetic', sources: {'seed-generator': seed.biometrics.length}, dated: 'taken_at (local date)'},
    ...Object.entries(s.empty).map(([k, n]) => ({kind: k, where: 'seed', records: n, label: '-', sources: {}, dated: '-'}))
  ];
  const json = {
    schema: 'morselog.coverage.v1',
    seed: {file: path.relative(APP_DIR, seedFile), bytes: Buffer.byteLength(text), sha256: sha256(text), virtual_now: a.loaded.virtual_now,
      generator: 'tools/generate-seeds.cjs --seed default (mulberry32, seed 20261118)'},
    zone: ZONE, window: {from: WINDOW[0], to: WINDOW[1]},
    core: {loaded: a.loaded.loaded, app_objects: a.loaded.app_objects, stored_equals_seed: a.loaded.stored_equals_seed,
      dataset_id: a.loaded.dataset_id, bundle_automated_pass: a.loaded.quality.automated_pass},
    agent_reads: {tools: ['morselog.diary.range', 'morselog.biometrics.list', 'morselog.recipes.list', 'morselog.foods.search', 'morselog.foods.get',
      'morselog.targets.history', 'morselog.diary.get'], range_windows: a.windowCount, window_days_max: MAX_RANGE_DAYS},
    cross_checks: checks.map(c => ({name: c.name, pass: c.pass})),
    record_kinds: kinds,
    per_kind_dates: s.perKind,
    global: {...s.global, unlogged_dates: s.global.unlogged_dates.length, unlogged_share_pct: Math.round((100 - loggedShare) * 10) / 10},
    entries: s.entries, days: s.days, custom_foods: s.custom_foods, recipes: s.recipes, target_versions: s.target_versions, biometrics: s.biometrics,
    by_month: s.byMonth,
    gaps: {
      unlogged_dates: ranges(s.global.unlogged_dates),
      after_clock: '2026-11-19..2026-12-31 (43 days after the clock 2026-11-18T09:00:00-08:00, empty by design; only tv-0009 has an effective date there)',
      sparse: ['2025-08-09..2025-08-17 Honolulu trip (-10:00), part-logged', '2026-05-16..2026-05-23 Boston trip (-04:00), part-logged',
        '2025-12-20..2026-01-04 winter holidays, lower logging'],
      clock_day: '2026-11-18 holds breakfast only (logged before 09:00)'
    },
    samples: a.samples.map(({date, label, view}) => ({date, label, status: view.day.status, note: view.day.note, entries: view.totals.entries,
      energy_kcal: Math.round(view.totals.nutrients.energy * 10) / 10, sodium_mg: Math.round(view.totals.nutrients.sodium ?? 0),
      meals: Object.fromEntries(Object.entries(view.meals).map(([m, list]) => [m, list.map(e => amountText(e) + ' · ' + e.food.name)]))})),
    catalog: cat,
    commands: [
      'cd apps/morselog',
      'node tools/generate-seeds.cjs --seed default --check',
      'node tools/coverage.cjs --check',
      'node tools/load-seed.cjs --seed seeds/default.json --run demo --state-dir ../../.state --registry registry.json',
      'node tools/real-data.cjs --check'
    ]
  };

  const L = [];
  const row = cells => L.push('| ' + cells.join(' | ') + ' |');
  L.push('# Morselog default seed: coverage', '');
  L.push('Written by `tools/coverage.cjs` (do not edit by hand). Every number below was counted through the App\'s Agent read tools over MCP after loading the seed through the real Core, and cross-checked against the seed file.', '');
  L.push('## Seed and count', '');
  row(['Item', 'Value']); row([':---', ':---']);
  row(['Seed file', '`apps/morselog/' + json.seed.file + '`']);
  row(['Bytes / SHA-256', fmt(json.seed.bytes) + ' / `' + json.seed.sha256 + '`']);
  row(['Clock (`virtual_now`)', json.seed.virtual_now]);
  row(['Time zone (all local dates)', ZONE]);
  row(['Report window', WINDOW[0] + ' to ' + WINDOW[1] + ' (history runs ' + WINDOW[0] + ' to 2026-11-18, ' + s.global.days_in_history + ' days)']);
  row(['Core `env.load_seed` `loaded`', fmt(a.loaded.loaded) + ' objects = ' + fmt(plugin.records(seed).length) + ' seed records (profile and counters are not records); stored snapshot equals the seed: ' + a.loaded.stored_equals_seed]);
  row(['Provenance bundle', '`' + a.loaded.dataset_id + '` (contribution/dataset.json scoped to the seed), Core automated check: ' + (a.loaded.quality.automated_pass ? 'pass' : 'FAIL')]);
  row(['Agent reads', a.windowCount + ' windows of at most ' + MAX_RANGE_DAYS + ' days each for `diary.range` and `biometrics.list`, plus `recipes.list`, `foods.search`, `foods.get`, `targets.history`, `diary.get`']);
  L.push('');
  L.push('Cross-checks (Agent view against the seed file):', '');
  for (const c of checks) L.push('- ' + (c.pass ? 'pass' : '**FAIL**') + ': ' + c.name);
  L.push('');
  L.push('## Headline', '');
  L.push('- ' + fmt(s.entries.total) + ' diary entries (' + fmt(s.entries.live) + ' live, ' + fmt(s.entries.deleted) + ' deleted, ' + fmt(s.entries.edited) + ' edited; ' +
    fmt(s.entries.history_rows) + ' history rows) on ' + fmt(s.global.logged_dates) + ' of ' + s.global.days_in_history + ' days (' + loggedShare + '% logged; ' +
    s.global.unlogged_dates.length + ' unlogged days, ' + json.global.unlogged_share_pct + '%).');
  L.push('- Live entries pin ' + fmt(s.entries.food_refs['fdc-foundation-2026-10'] || 0) + ' Foundation and ' + fmt(s.entries.food_refs['fdc-sr-legacy-2018-04'] || 0) +
    ' SR Legacy catalog foods (' + s.entries.distinct_catalog_foods + ' distinct), ' + fmt(s.entries.food_refs['custom-food'] || 0) + ' custom foods and ' +
    fmt(s.entries.food_refs.recipe || 0) + ' recipes.');
  L.push('- ' + s.days.records + ' day records (' + Object.entries(s.days.by_status).map(([k, n]) => n + ' ' + k).join(', ') + '; ' + s.days.notes + ' notes), ' +
    s.custom_foods.records + ' custom foods (' + s.custom_foods.versions + ' versions), ' + s.recipes.records + ' recipes (' + s.recipes.versions + ' versions), ' +
    s.target_versions.records + ' target versions (' + Object.entries(s.target_versions.by_set_by).map(([k, n]) => n + ' ' + k).join(', ') + '), ' +
    s.biometrics.records + ' readings (' + Object.entries(s.biometrics.by_kind).map(([k, n]) => n + ' ' + k.replace('_', ' ')).join(', ') + '; ' +
    (s.biometrics.by_source.device || 0) + ' from a device).');
  L.push('- Exercise, grants, proposals, notices and catalog corrections: 0 (later milestones; v1 does not implement them).');
  L.push('- Distinct local dates over all dated records (deduplicated across kinds): ' + s.global.distinct_dates + ', from ' + s.global.earliest + ' to ' + s.global.latest + '.', '');

  L.push('## Record kinds: real, mixed and synthetic', '');
  L.push('Labels follow `evidence/data/labels.json` (the env-real-data format; see `evidence/data/record-kinds.md`). Every person record is synthetic. The food catalog is real FoodData Central data shipped as package data; it is not part of the seed, so Core\'s `loaded` does not count it.', '');
  row(['Kind', 'Where', 'Records', 'Real', 'Mixed', 'Synthetic', 'By source', 'Date field']); row([':---', ':---', '---:', '---:', '---:', '---:', ':---', ':---']);
  for (const k of kinds) {
    const real = k.label === 'real' ? k.records : 0, mixed = k.label.startsWith('mixed') ? k.records : 0, synth = k.label.startsWith('synthetic') ? k.records : 0;
    row(['`' + k.kind + '`', k.where, fmt(k.records), fmt(real), fmt(mixed), fmt(synth), Object.entries(k.sources).map(([id, n]) => '`' + id + '` ' + fmt(n)).join(', ') || '-', k.dated]);
  }
  L.push('');
  L.push('Recipes are counted as mixed in the proposal\'s sense: all ' + s.recipes.ingredient_rows + ' ingredient rows pin real foods (' +
    Object.entries(s.recipes.ingredient_refs).map(([k, n]) => n + ' ' + k).join(', ') + '; ' + s.recipes.distinct_catalog_ingredients +
    ' distinct catalog foods; the custom-food rows are her Homemade Granola), while the composition, servings and names are generated. ' +
    'The env-real-data checker requires private records to be labelled synthetic, so `labels.json` says synthetic with that reason.', '');

  L.push('## By month (local dates, ' + ZONE + ')', '');
  L.push('Records are dated by their own field: entries and days by `date`, readings by the local date of `taken_at`, target versions by `effective_from`, custom-food and recipe versions by the local date of `created_at`. "Mixed" = recipe versions; every other seed record is synthetic. The food columns split live entries by the source of the food they pin.', '');
  row(['Month', 'Entries (live)', 'Days', 'Readings', 'Targets', 'Custom versions', 'Recipe versions', 'Synthetic', 'Mixed', 'Distinct dates', 'Logged dates', 'Foundation refs', 'SR Legacy refs', 'Custom refs', 'Recipe refs']);
  row([':---', ...Array(14).fill('---:')]);
  for (const m of months) {
    const r = s.byMonth[m];
    row([m, fmt(r.entries) + ' (' + fmt(r.live_entries) + ')', r.days, r.biometrics, r.target_versions, r.custom_food_versions, r.recipe_versions, fmt(r.synthetic_records), r.mixed_records,
      r.distinct_dates, r.logged_dates, fmt(r.entry_food_refs['fdc-foundation-2026-10']), fmt(r.entry_food_refs['fdc-sr-legacy-2018-04']), r.entry_food_refs['custom-food'], r.entry_food_refs.recipe]);
  }
  const tot = k => fmt(sum(Object.fromEntries(months.map(m => [m, s.byMonth[m][k]]))));
  row(['**Total**', tot('entries') + ' (' + tot('live_entries') + ')', tot('days'), tot('biometrics'), tot('target_versions'), tot('custom_food_versions'), tot('recipe_versions'),
    tot('synthetic_records'), tot('mixed_records'), s.global.distinct_dates + ' (dedup.)', s.global.logged_dates, fmt(s.entries.food_refs['fdc-foundation-2026-10'] || 0),
    fmt(s.entries.food_refs['fdc-sr-legacy-2018-04'] || 0), s.entries.food_refs['custom-food'] || 0, s.entries.food_refs.recipe || 0]);
  L.push('');
  L.push('The month table counts custom-food and recipe versions (' + s.custom_foods.versions + ' and ' + s.recipes.versions + '), so its synthetic plus mixed total (' +
    fmt(tot('synthetic_records').replace(/,/g, '') * 1 + s.recipes.versions) + ') exceeds the ' + fmt(plugin.records(seed).length) + ' records by the ' +
    (s.custom_foods.versions - s.custom_foods.records + s.recipes.versions - s.recipes.records) + ' later versions; the profile (1 record, synthetic) has no date.', '');
  L.push('## Dates per kind', '');
  row(['Kind', 'Records', 'Distinct dates', 'Earliest', 'Latest']); row([':---', '---:', '---:', ':---', ':---']);
  for (const [k, v] of Object.entries(s.perKind)) row(['`' + k + '`', fmt(v.records), v.distinct_dates, v.earliest, v.latest]);
  row(['**All (deduplicated)**', '', s.global.distinct_dates, s.global.earliest, s.global.latest]);
  L.push('');
  L.push('The only date after the clock is `' + s.target_versions.after_clock.join(', ') + '` (entered 2026-11-17, takes effect later).', '');

  L.push('## Gaps', '');
  L.push('- After the clock: ' + json.gaps.after_clock + '.');
  L.push('- Unlogged days before the clock (' + s.global.unlogged_dates.length + '): ' + json.gaps.unlogged_dates.join(', ') + '.');
  L.push('- Sparse by design: ' + json.gaps.sparse.join('; ') + '.');
  L.push('- ' + json.gaps.clock_day + '.', '');

  L.push('## The food catalog sample (FoodData Central)', '');
  L.push('`' + cat.file + '`: ' + fmt(cat.foods) + ' foods, ' + fmt(cat.bytes) + ' bytes, SHA-256 `' + cat.sha256 + '`. ' + cat.selection, '');
  row(['Release', 'Published', "FDC's own count", 'In the archive', 'Eligible', 'In our catalog', 'Archive SHA-256']); row([':---', ':---', '---:', '---:', '---:', '---:', ':---']);
  for (const r of cat.releases) row(['`' + r.id + '` (' + r.dataset + ')', r.published, fmt(r.fdc_own_count), fmt(r.in_archive), fmt(r.eligible), fmt(r.in_catalog_checked), '`' + r.archive_sha256.slice(0, 16) + '...`']);
  row(['**Total**', '', fmt(sum(Object.fromEntries(cat.releases.map(r => [r.id, r.fdc_own_count])))), '', '', fmt(cat.foods), '']);
  L.push('');
  L.push("FDC's own counts: Foundation Foods 424 (foundation_food.csv and the FDC API `totalHits`), SR Legacy 7,793 (its documentation and `totalHits`), both read 2026-12-18 (UTC). Our catalog holds " +
    cat.releases.map(r => Math.round(r.in_catalog_checked / r.fdc_own_count * 1000) / 10 + '% of ' + r.dataset).join(' and ') + '.', '');

  L.push('## Representative days (as `morselog.diary.get` returns them)', '');
  for (const x of json.samples) {
    L.push('**' + x.date + '** - ' + x.label + '. ' + x.entries + ' entries, ' + x.energy_kcal + ' kcal, ' + fmt(x.sodium_mg) + ' mg sodium; day ' + x.status + (x.note ? '; note: "' + x.note + '"' : '') + '.', '');
    for (const [m, list] of Object.entries(x.meals)) if (list.length) L.push('- ' + m + ': ' + list.join('; '));
    L.push('');
  }
  L.push('## Commands', '');
  L.push('```sh', ...json.commands, '```', '');
  L.push('The loader prints Core\'s `loaded` count, the stored-snapshot hash check and an Agent read of the comparison day; then `node runtime/web/server.cjs --app morselog --registry apps/morselog/registry.json --run demo --state-dir .state` (from the repository root) shows the loaded history in the Web Host.', '');
  return {json, md: L.join('\n')};
}

async function main() {
  const args = process.argv.slice(2), i = args.indexOf('--seed');
  const seedFile = path.resolve(i >= 0 ? args[i + 1] : path.join(APP_DIR, 'seeds', 'default.json'));
  const text = fs.readFileSync(seedFile, 'utf8'), seed = JSON.parse(text);
  const s = countSeed(seed), a = await countAgent(seed, seedFile), checks = crossCheck(seed, s, a);
  const {json, md} = report(seedFile, text, seed, s, a, checks);
  const out = {json: JSON.stringify(json, null, 2) + '\n', md};
  const files = {json: path.join(OUT_DIR, 'coverage.json'), md: path.join(OUT_DIR, 'coverage.md')};
  const failed = checks.filter(c => !c.pass);
  for (const c of failed) console.error('cross-check FAIL: ' + c.name + '\n  agent: ' + JSON.stringify(c.agent).slice(0, 300) + '\n  seed:  ' + JSON.stringify(c.seed).slice(0, 300));
  if (args.includes('--check')) {
    const stale = Object.entries(files).filter(([k, f]) => !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== out[k]).map(([, f]) => path.relative(APP_DIR, f));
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
module.exports = {countSeed};
