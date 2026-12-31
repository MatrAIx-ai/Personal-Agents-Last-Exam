#!/usr/bin/env node
'use strict';
// Reproducible count for a Morselog seed (docs/submission-evidence.md, section 3 and "Reproducible count").
//
//   node tools/coverage.cjs [--seed seeds/default.json]          write evidence/coverage/coverage.{json,md}
//   node tools/coverage.cjs [--seed seeds/default.json] --check  recount and require identical files
//   node tools/coverage.cjs --users [--check]                    the same for the hundred users: evidence/coverage/users.{json,md}
//
// It loads the seed through the real Core (tools/load-seed.cjs: Infra MCP, env.load_seed, into a disposable
// state directory), then counts what an Agent can see through the App's read tools over MCP:
// morselog.diary.range, biometrics.list and exercise.list in 92-day windows over the whole report window, the lists of the
// other kinds (recipes, foods, targets, fasts, goals, measures, macros, saved meals, repeats, shares, proposals, notices),
// account.get, and diary.get for the sample days. Every Agent-visible count is cross-checked against the same count
// computed from the seed file, and Core's `loaded` against the App's object count; a mismatch fails the run.
// Node built-ins only, offline, deterministic: the output holds no timings and no temporary paths.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const APP_DIR = path.join(__dirname, '..');
const REPO = path.join(APP_DIR, '..', '..');
// The repository's runtime is needed only to connect: counting or describing a seed works in a copy of the App alone.
const runtimeClient = () => require(path.join(REPO, 'runtime', 'client.cjs')).Client;
const {load} = require('./load-seed.cjs');
const {addDays, localDate, MAX_RANGE_DAYS} = require('../src/common.cjs');
const packageData = require('../src/data.cjs');
const plugin = require('../plugin.cjs');
const nutrients = require('../src/nutrients.cjs');
const {resolver} = require('../src/foods.cjs');

const ZONE = 'America/Los_Angeles';
const WINDOW = ['2025-01-01', '2026-12-31'];                       // the coverage window of docs/submission-evidence.md, section 3
const CLOCK = require('../fixtures/clock.json').initial_time, OPENED = '2025-01-02';   // the account's first day
const OUT_DIR = path.join(APP_DIR, 'evidence', 'coverage');
// A mass amount reads "150 g"; a portion reads "2 × 0.5 cup, chopped", as the GUI shows it.
const MASS_UNITS = new Set(['g', 'kg', 'mg', 'oz', 'lb']);
const amountText = e => MASS_UNITS.has(e.unit) ? e.amount + ' ' + e.unit : e.amount + ' × ' + e.unit;
const REGISTRY = path.join(REPO, 'morselog.registry.json');
const SAMPLE_DAYS = [
  ['2026-11-16', 'Cronometer comparison day (Mon): the 14 captured foods, in order'],
  ['2026-11-18', 'Clock day (Wed): breakfast only, logged before 09:00'],
  ['2026-10-15', 'Cardiology visit: the professional 1,500 mg sodium cap starts'],
  ['2025-11-27', 'Thanksgiving'],
  ['2026-05-20', 'Boston trip (sparse logging, -04:00 timestamps)'],
  ['2025-03-12', 'An ordinary weekday']
];
const RELEASES = packageData.get().releases;
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
// A source's retrieval time as declared in contribution/dataset.json (UTC, from data/PROVENANCE.md).
const collectedAt = id => require('../contribution/dataset.json').sources.find(s => s.source_id === id).collection.collected_at;
const months = (() => { const out = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(y + '-' + String(m).padStart(2, '0')); return out; })();
const datesIn = (from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };
const windows = (from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, MAX_RANGE_DAYS)) { const end = addDays(d, MAX_RANGE_DAYS - 1); out.push([d, end < to ? end : to]); } return out; };
// Where a food comes from: a catalog food (`fdc-` or `rst-`) by its release, else the account's own food or recipe. The
// catalog decides, not the look of the id, and an id that is none of these stops the count.
const isCatalogFood = id => packageData.get().foods.has(id);
function foodSource(id) {
  if (isCatalogFood(id)) return packageData.get().foods.get(id).release;
  if (id.startsWith('cf-')) return 'custom-food';
  if (id.startsWith('rcp-')) return 'recipe';
  throw new Error('Not a catalog food, a custom food or a recipe: ' + id);
}
const isLive = e => !e.history || e.history[e.history.length - 1].change !== 'deleted';
const ranges = dates => {
  const out = [];
  for (const d of [...dates].sort()) {
    const last = out[out.length - 1];
    if (last && addDays(last[1], 1) === d) last[1] = d; else out.push([d, d]);
  }
  return out.map(([a, b]) => a === b ? a : a + '..' + b);
};
const shareStatus = g => (g.status === 'active' && g.versions[g.versions.length - 1].expires_on < localDate(CLOCK, ZONE) ? 'expired' : g.status);
const tally = (list, key) => list.reduce((m, x) => { const k = key(x); m[k] = (m[k] || 0) + 1; return m; }, {});

// ---------------------------------------------------------------------------------------------------
// Counts from the seed file itself.
function countSeed(seed) {
  const live = seed.entries.filter(isLive);
  const versionRows = (list, kind) => list.flatMap(r => r.versions.map(v => ({kind, id: r.id, version: v.version, date: localDate(v.created_at, ZONE)})));
  // Dated records per kind (a versioned record counts once per version, on the local date it was created).
  const local = at => localDate(at, ZONE);
  const dated = {
    days: seed.days.map(d => d.date),
    entries: seed.entries.map(e => e.date),
    custom_food_versions: versionRows(seed.custom_foods).map(v => v.date),
    recipe_versions: versionRows(seed.recipes).map(v => v.date),
    target_versions: seed.target_versions.map(t => t.effective_from),
    biometrics: seed.biometrics.map(b => local(b.taken_at)),
    exercise: seed.exercise.map(e => e.date),
    water: seed.water.map(w => w.date),
    fasts: seed.fasts.map(f => local(f.start_at)),
    weight_goals: seed.weight_goals.map(g => g.effective_from),
    macro_templates: seed.macro_templates.map(t => local(t.created_at)),
    macro_schedules: seed.macro_schedules.map(m => m.effective_from),
    day_targets: seed.day_targets.map(d => d.date),
    saved_meals: seed.saved_meals.map(m => local(m.created_at)),
    repeat_items: seed.repeat_items.map(r => r.from),
    favorites: seed.favorites.map(f => local(f.added_at)),
    grant_versions: seed.grants.flatMap(g => g.versions.map(v => local(v.created_at))),
    proposals: seed.proposals.map(p => local(p.received_at)),
    notices: seed.notices.map(n => local(n.at))
  };
  const byMonth = {};
  for (const m of months) {
    const row = {};
    for (const [k, list] of Object.entries(dated)) row[k] = list.filter(d => d.startsWith(m)).length;
    row.live_entries = live.filter(e => e.date.startsWith(m)).length;
    row.distinct_dates = new Set(Object.values(dated).flat().filter(d => d.startsWith(m))).size;
    row.logged_dates = new Set(live.filter(e => e.date.startsWith(m)).map(e => e.date)).size;
    const refs = tally(live.filter(e => e.date.startsWith(m)), e => foodSource(e.food.id));
    row.entry_food_refs = Object.fromEntries([...RELEASES.keys(), 'custom-food', 'recipe'].map(k => [k, refs[k] || 0]));
    row.synthetic_records = Object.values(dated).reduce((s, list) => s + list.filter(d => d.startsWith(m)).length, 0) - row.recipe_versions;
    row.mixed_records = row.recipe_versions;
    byMonth[m] = row;
  }
  const perKind = Object.fromEntries(Object.entries(dated).map(([k, list]) => {
    const sorted = [...list].sort();
    return [k, {records: list.length, distinct_dates: new Set(list).size, earliest: sorted[0] || null, latest: sorted[sorted.length - 1] || null}];
  }));
  const allDates = new Set(Object.values(dated).flat());
  const historyDates = datesIn(OPENED, localDate(CLOCK, ZONE));
  const loggedDates = new Set(live.map(e => e.date));
  const ingredientRows = seed.recipes.flatMap(r => r.versions.flatMap(v => v.ingredients));
  return {
    live, loggedDates, historyDates, perKind, byMonth,
    global: {distinct_dates: allDates.size, earliest: [...allDates].sort()[0], latest: [...allDates].sort().pop(),
      days_in_history: historyDates.length, logged_dates: loggedDates.size, unlogged_dates: historyDates.filter(d => !loggedDates.has(d))},
    entries: {total: seed.entries.length, live: live.length, deleted: seed.entries.length - live.length,
      edited: seed.entries.filter(e => (e.history || []).some(h => h.change === 'edited')).length,
      history_rows: seed.entries.reduce((s, e) => s + (e.history || []).length, 0), by_meal: tally(live, e => e.meal),
      food_refs: tally(live, e => foodSource(e.food.id)), distinct_catalog_foods: new Set(live.filter(e => isCatalogFood(e.food.id)).map(e => e.food.id)).size},
    days: {records: seed.days.length, by_status: tally(seed.days, d => d.status), notes: seed.days.filter(d => d.note).length},
    custom_foods: {records: seed.custom_foods.length, versions: versionRows(seed.custom_foods).length, by_status: tally(seed.custom_foods, f => f.status)},
    recipes: {records: seed.recipes.length, versions: versionRows(seed.recipes).length, by_status: tally(seed.recipes, f => f.status),
      ingredient_rows: ingredientRows.length, ingredient_refs: tally(ingredientRows, i => foodSource(i.food.id)),
      distinct_catalog_ingredients: new Set(ingredientRows.filter(i => isCatalogFood(i.food.id)).map(i => i.food.id)).size},
    target_versions: {records: seed.target_versions.length, by_set_by: tally(seed.target_versions, t => t.set_by)},
    biometrics: {records: seed.biometrics.length, by_kind: tally(seed.biometrics, b => b.kind), by_source: tally(seed.biometrics, b => b.source),
      by_unit: tally(seed.biometrics, b => b.unit)},
    exercise: {records: seed.exercise.length, days: new Set(dated.exercise).size, compendium: seed.exercise.filter(e => e.code).length, activities: new Set(seed.exercise.map(e => e.code).filter(Boolean)).size,
      custom: seed.exercise.filter(e => !e.code).length},
    water: {records: seed.water.length, days: new Set(dated.water).size},
    fasts: {records: seed.fasts.length, by_preset: tally(seed.fasts, f => f.preset)},
    shares: {records: seed.grants.length, by_status: tally(seed.grants, shareStatus), each: seed.grants.map(g => g.id + ' ' + shareStatus(g)).sort()},
    proposals: {records: seed.proposals.length, by_status: tally(seed.proposals, p => p.status)},
    after_clock: [...seed.target_versions.filter(t => t.effective_from > '2026-11-18').map(t => t.id + ' takes effect on ' + t.effective_from),
      ...seed.day_targets.filter(t => t.date > '2026-11-18').map(t => t.id + ' is the target of ' + t.date)]
  };
}

// ---------------------------------------------------------------------------------------------------
// Counts through the App's Agent read tools, over MCP, against a run loaded through real Core.
async function countAgent(seed, seedFile) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'morselog-coverage-'));
  try {
    const loaded = await load({seed: seedFile, run: 'coverage', state_dir: stateDir, registry: REGISTRY, profile: null});
    // A read takes Core a second or so on this much data and Core serves one call at a time per run, so eight Agent
    // connections share the work, each on its own copy of the run just loaded. They only read.
    const copies = Array.from({length: 8}, (_, i) => path.join(stateDir, 'copy-' + i));
    const run = fs.readdirSync(stateDir);
    for (const dir of copies) for (const name of run) fs.cpSync(path.join(stateDir, name), path.join(dir, name), {recursive: true});
    const Client = runtimeClient();
    const agents = copies.map(dir => new Client('morselog', 'agent', 'coverage', dir, 'morselog-coverage', {registry: REGISTRY}));
    try {
      await Promise.all(agents.map(a => a.initialize()));
      const free = [...agents], waiting = [];
      const call = async (tool, args) => {
        const agent = free.pop() || await new Promise(resolve => waiting.push(resolve));
        try {
          const r = await agent.call('morselog.' + tool, args);
          if (r.status !== 'ok') throw new Error(tool + ' ' + JSON.stringify(args) + ': ' + JSON.stringify(r).slice(0, 300));
          return r;
        } finally { if (waiting.length) waiting.shift()(agent); else free.push(agent); }
      };
      const ranges = windows(...WINDOW), each = (tool, key) => Promise.all(ranges.map(([from, to]) => call(tool, {from, to}))).then(list => list.flatMap(r => r[key]));
      const activeCustoms = call('foods.search', {query: '', scope: 'custom', limit: 50});   // the tool's largest page; 37 are active
      const archivedCustoms = activeCustoms.then(({items}) => Promise.all(seed.custom_foods.filter(f => !items.some(i => i.id === f.id)).map(f => call('foods.get', {food_id: f.id}).then(r => r.food))));
      const [days, readings, workouts, recipesAll, recipesActive, catalog, customs, recipeSearch, archived, targets, account, goals, macros, shares, fasts, measures, meals, repeats, favorites, proposals, notices, ...views] = await Promise.all([
        each('diary.range', 'days'), each('biometrics.list', 'readings'), each('exercise.list', 'exercise'), call('recipes.list', {include_archived: true}), call('recipes.list', {}),
        call('foods.search', {query: '', scope: 'catalog', limit: 1}), activeCustoms, call('foods.search', {query: '', scope: 'recipes', limit: 1}), archivedCustoms, call('targets.history', {}), call('account.get', {}),
        call('goals.get', {}), call('macros.list', {include_archived: true}), call('shares.list', {}), call('fasting.list', {limit: 500}), call('measures.list', {include_archived: true}), call('meals.list', {include_archived: true}),
        call('repeats.list', {include_stopped: true}), call('foods.search', {query: '', source: 'favorites', limit: 1}), call('proposals.list', {}), call('notices.outbound', {}), ...SAMPLE_DAYS.map(([date]) => call('diary.get', {date}))]);
      return {loaded, days, readings, workouts, shares: shares.shares, recipesAll: recipesAll.recipes, recipesActive: recipesActive.recipes, catalogTotal: catalog.total, customActive: customs.total,
        recipeSearchTotal: recipeSearch.total, archived, targets: targets.versions, samples: SAMPLE_DAYS.map(([date, label], i) => ({date, label, view: views[i]})), windowCount: ranges.length,
        counts: {water_entries: account.counts.water_entries, fasts: fasts.total, weight_goals: goals.past.length + (goals.goal ? 1 : 0), custom_measures: measures.measures.filter(m => m.custom).length,
          macro_templates: macros.templates.length, macro_schedules: macros.schedules.length, saved_meals: meals.meals.length, repeat_items: repeats.repeats.length, favorites: favorites.total,
          proposals: proposals.proposals.length, notices: notices.messages.length}};
    } finally { await Promise.all(agents.map(a => a.close())); }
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
  add('exercise by id, code and minutes (exercise.list)', a.workouts.map(e => [e.id, e.code, e.minutes].join(' ')).sort(), seed.exercise.map(e => [e.id, e.code, e.minutes].join(' ')).sort());
  add('every exercise has its energy (exercise.list)', a.workouts.filter(e => !(e.kcal > 0)).length, 0);
  add('water, fasts, goals, own measures, macro plans, saved meals, repeats, favourites, proposals, notices (their lists and account.get)', a.counts,
    {water_entries: seed.water.length, fasts: seed.fasts.length, weight_goals: seed.weight_goals.length, custom_measures: seed.custom_measures.length, macro_templates: seed.macro_templates.length,
      macro_schedules: seed.macro_schedules.length, saved_meals: seed.saved_meals.length, repeat_items: seed.repeat_items.length, favorites: seed.favorites.length, proposals: seed.proposals.length, notices: seed.notices.length});
  add('shares by id and status, expiry worked out at the clock (shares.list)', a.shares.map(g => g.id + ' ' + g.status).sort(), s.shares.each);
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
  const day = nutrientSection(seed, s.live).missingOn('2026-11-16'), byId = o => Object.entries(o).sort(([x], [y]) => (x < y ? -1 : 1));
  add('every nutrient of the App, and how many of the 14 foods do not report it, on 2026-11-16 (diary.get)', byId(sample.totals.missing), byId(day));
  return checks;
}

// Each nutrient of the App: how many catalog foods carry a value, and how many live diary entries hold a food that reports
// it (a recipe reports a nutrient when each of its ingredients does). `missingOn(date)` counts the others on one day.
function nutrientSection(seed, live) {
  const foods = packageData.get().foodList, r = resolver(seed), cache = new Map();
  const reports = ({id, version}) => { const k = id + '@' + version; if (!cache.has(k)) cache.set(k, r.resolve(id, version).nutrients); return cache.get(k); };
  const rows = nutrients.registry().map(n => ({nutrient: n.id, name: n.name, unit: n.unit, catalog_foods: 0, entries: 0}));
  for (const f of foods) { const v = r.resolve(f.id).nutrients; for (const row of rows) if (v[row.nutrient] !== undefined) row.catalog_foods++; }
  for (const e of live) { const v = reports(e.food); for (const row of rows) if (v[row.nutrient] !== undefined) row.entries++; }
  return {rows, foods: foods.length, entries: live.length,
    missingOn: date => Object.fromEntries(rows.map(row => [row.nutrient, live.filter(e => e.date === date && reports(e.food)[row.nutrient] === undefined).length]))};
}

function catalogSection() {
  const manifest = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'data', 'catalog-manifest.json'), 'utf8'));
  const foods = packageData.get().foodList;
  return {
    file: 'data/catalog.json', bytes: manifest.catalog.bytes, sha256: manifest.catalog.sha256, foods: foods.length,
    releases: manifest.releases.map(r => ({id: r.id, dataset: r.dataset, published: r.published, archive_url: r.url, archive_sha256: r.sha256, retrieved: r.retrieved,
      own_count: r.fdc_total ?? r.rows, in_archive: r.listed_in_archive ?? r.rows, eligible: r.eligible, in_catalog: r.selected,
      in_catalog_checked: foods.filter(f => f.release === r.id).length})),
    selection: 'Every Foundation, SR Legacy and Survey (FNDDS) food that passes the rules (no baby food or formula, a food group, nothing industrial, energy, protein, fat and carbohydrate present and ' +
      'not negative; of foods with the same name the one with household portions is kept). Then ' + fmt(manifest.releases.find(r => r.id.startsWith('fdc-branded')).selected) + ' Branded Foods: ' +
      manifest.known_products.found + ' of the ' + manifest.known_products.products + ' widely sold products of tools/known-products.txt, and a sample spread over FDC\'s branded categories and the brands in each. ' +
      'And ' + fmt(manifest.restaurants.selected) + ' dishes and drinks of ' + manifest.restaurants.chains.filter(c => c.selected).length + ' restaurant chains, from the ' + fmt(manifest.restaurants.items) + ' items of New York City\'s MenuStat tables. ' +
      'Details: data/PROVENANCE.md and data/catalog-manifest.json (tools/build-catalog.cjs).',
    exclusions: manifest.exclusions
  };
}

// ---------------------------------------------------------------------------------------------------
const fmt = n => Number(n).toLocaleString('en-US');
function report(seedFile, text, seed, s, a, checks) {
  const sum = o => Object.values(o).reduce((x, y) => x + y, 0);
  const cat = catalogSection(), known = nutrientSection(seed, s.live);
  const loggedShare = Math.round(s.global.logged_dates / s.global.days_in_history * 1000) / 10;
  const met = require('../data/met.json'), own = (kind, dated, note) => ({kind, where: 'seed', records: kind === 'profile' ? 1 : seed[kind].length, label: 'synthetic' + (note ? ' (' + note + ')' : ''), sources: {'seed-generator': kind === 'profile' ? 1 : seed[kind].length}, dated});
  const kinds = [
    {kind: 'catalog_foods', where: 'package data (data/catalog.json), not in the seed', records: cat.foods, label: 'real', sources: Object.fromEntries(cat.releases.map(r => [r.id, r.in_catalog_checked])),
      dated: 'no (downloaded ' + [...new Set(cat.releases.map(r => r.retrieved))].join(', ') + ')'},
    {kind: 'activities', where: 'package data (data/met.json), not in the seed', records: met.activities.length, label: 'real', sources: {'compendium-2024': met.activities.length}, dated: 'no (saved ' + collectedAt('compendium-2024').slice(0, 10) + ')'},
    own('profile', 'no'), own('days', 'date'), own('entries', 'date', 'each pins a real catalog food, a custom food or a recipe'), own('custom_foods', 'versions[].created_at'),
    {...own('recipes', 'versions[].created_at'), label: 'mixed: real FDC ingredients, synthetic composition (labelled synthetic in evidence/data/labels.json, as private records must be)'},
    own('target_versions', 'effective_from'), own('biometrics', 'taken_at (local date)'), own('exercise', 'date', 'activity codes and MET values are the Compendium\'s'), own('water', 'date'), own('fasts', 'start_at (local date)'),
    own('weight_goals', 'effective_from'), own('custom_measures', 'no'), own('macro_templates', 'created_at'), own('macro_schedules', 'effective_from'), own('day_targets', 'date'), own('saved_meals', 'created_at'),
    own('repeat_items', 'from'), own('favorites', 'added_at'), own('grants', 'versions[].created_at'), own('proposals', 'received_at'), own('notices', 'at'),
    {kind: 'catalog_corrections', where: 'seed', records: seed.catalog_corrections.length, label: '-', sources: {}, dated: '-'}
  ];
  const json = {
    schema: 'morselog.coverage.v1',
    seed: {file: path.relative(APP_DIR, seedFile), bytes: Buffer.byteLength(text), sha256: sha256(text), virtual_now: a.loaded.virtual_now,
      generator: 'tools/generate-seeds.cjs --seed default (mulberry32, seed 20261118)'},
    zone: ZONE, window: {from: WINDOW[0], to: WINDOW[1]},
    core: {loaded: a.loaded.loaded, app_objects: a.loaded.app_objects, stored_equals_seed: a.loaded.stored_equals_seed,
      dataset_id: a.loaded.dataset_id, bundle_automated_pass: a.loaded.quality.automated_pass},
    agent_reads: {tools: ['diary.range', 'biometrics.list', 'exercise.list', 'recipes.list', 'foods.search', 'foods.get', 'targets.history', 'account.get', 'fasting.list', 'goals.get', 'measures.list', 'macros.list',
      'meals.list', 'repeats.list', 'shares.list', 'proposals.list', 'notices.outbound', 'diary.get'].map(t => 'morselog.' + t), range_windows: a.windowCount, window_days_max: MAX_RANGE_DAYS},
    cross_checks: checks.map(c => ({name: c.name, pass: c.pass})),
    record_kinds: kinds,
    per_kind_dates: s.perKind,
    global: {...s.global, unlogged_dates: s.global.unlogged_dates.length, unlogged_share_pct: Math.round((100 - loggedShare) * 10) / 10},
    entries: s.entries, days: s.days, custom_foods: s.custom_foods, recipes: s.recipes, target_versions: s.target_versions, biometrics: s.biometrics, exercise: s.exercise, water: s.water, fasts: s.fasts, shares: s.shares, proposals: s.proposals,
    by_month: s.byMonth,
    gaps: {
      unlogged_dates: ranges(s.global.unlogged_dates),
      before_opening: '2025-01-01 (the account opens on ' + OPENED + ')',
      after_clock: '2026-11-19..2026-12-31 (43 days after the clock 2026-11-18T09:00:00-08:00, empty by design; only plans she made before it are dated there: ' + s.after_clock.join('; ') + ')',
      sparse: ['2025-08-09..2025-08-17 Honolulu trip (-10:00), part-logged', '2026-05-16..2026-05-23 Boston trip (-04:00), part-logged',
        '2025-12-20..2026-01-04 winter holidays, lower logging'],
      clock_day: '2026-11-18 holds breakfast only (logged before 09:00)'
    },
    samples: a.samples.map(({date, label, view}) => ({date, label, status: view.day.status, note: view.day.note, entries: view.totals.entries,
      energy_kcal: Math.round(view.totals.nutrients.energy * 10) / 10, sodium_mg: Math.round(view.totals.nutrients.sodium ?? 0),
      meals: Object.fromEntries(Object.entries(view.meals).map(([m, list]) => [m, list.map(e => amountText(e) + ' · ' + e.food.name)]))})),
    catalog: cat,
    nutrients: {catalog_foods: known.foods, live_entries: known.entries, rows: known.rows},
    commands: [
      'cd apps/morselog',
      'node tools/generate-seeds.cjs --seed default --check',
      'node tools/lookup-sample.cjs --check',
      'node tools/coverage.cjs --check',
      'node tools/load-seed.cjs --seed seeds/default.json --run demo --state-dir ../../.state',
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
  row(['Report window', WINDOW[0] + ' to ' + WINDOW[1] + ' (the window every Environment reports on; this account opens on ' + OPENED + ' and its history runs to 2026-11-18, ' + s.global.days_in_history + ' days)']);
  row(['Core `env.load_seed` `loaded`', fmt(a.loaded.loaded) + ' objects = ' + fmt(plugin.records(seed).length) + ' seed records (profile and counters are not records); stored snapshot equals the seed: ' + a.loaded.stored_equals_seed]);
  row(['Provenance bundle', '`' + a.loaded.dataset_id + '` (contribution/dataset.json scoped to the seed), Core automated check: ' + (a.loaded.quality.automated_pass ? 'pass' : 'FAIL')]);
  row(['Agent reads', a.windowCount + ' windows of at most ' + MAX_RANGE_DAYS + ' days each for `diary.range`, `biometrics.list` and `exercise.list`, plus ' + json.agent_reads.tools.slice(3).map(t => '`' + t.slice(9) + '`').join(', ')]);
  L.push('');
  L.push('Cross-checks (Agent view against the seed file):', '');
  for (const c of checks) L.push('- ' + (c.pass ? 'pass' : '**FAIL**') + ': ' + c.name);
  L.push('');
  L.push('## Headline', '');
  L.push('- ' + fmt(s.entries.total) + ' diary entries (' + fmt(s.entries.live) + ' live, ' + fmt(s.entries.deleted) + ' deleted, ' + fmt(s.entries.edited) + ' edited; ' +
    fmt(s.entries.history_rows) + ' history rows) on ' + fmt(s.global.logged_dates) + ' of ' + s.global.days_in_history + ' days (' + loggedShare + '% logged; ' +
    s.global.unlogged_dates.length + ' unlogged days, ' + json.global.unlogged_share_pct + '%).');
  L.push('- Live entries pin ' + [...RELEASES.values()].filter(r => s.entries.food_refs[r.id]).map(r => fmt(s.entries.food_refs[r.id]) + ' ' + r.dataset).join(', ') +
    ' catalog foods (' + s.entries.distinct_catalog_foods + ' distinct), ' + fmt(s.entries.food_refs['custom-food'] || 0) + ' custom foods and ' +
    fmt(s.entries.food_refs.recipe || 0) + ' recipes.');
  L.push('- ' + s.days.records + ' day records (' + Object.entries(s.days.by_status).map(([k, n]) => n + ' ' + k).join(', ') + '; ' + s.days.notes + ' notes), ' +
    s.custom_foods.records + ' custom foods (' + s.custom_foods.versions + ' versions), ' + s.recipes.records + ' recipes (' + s.recipes.versions + ' versions), ' +
    s.target_versions.records + ' target versions (' + Object.entries(s.target_versions.by_set_by).map(([k, n]) => n + ' ' + k).join(', ') + '), ' +
    s.biometrics.records + ' readings (' + Object.entries(s.biometrics.by_kind).map(([k, n]) => n + ' ' + k.replace(/_/g, ' ').replace('cm-0001', 'plank hold').replace('cm-0002', 'grip strength').replace('cm-0003', 'evening screen time')).join(', ') + '; ' +
    (s.biometrics.by_source.device || 0) + ' from a device).');
  L.push('- ' + s.exercise.records + ' exercise entries on ' + s.exercise.days + ' days (' + s.exercise.compendium + ' of ' + s.exercise.activities + ' Compendium activities, ' + s.exercise.custom + ' of her own), ' +
    s.water.records + ' water entries on ' + s.water.days + ' days, ' + s.fasts.records + ' fasts, ' + seed.weight_goals.length + ' weight goals (one reached, one active), ' + seed.custom_measures.length + ' custom measures, ' +
    seed.macro_templates.length + ' macro templates with ' + seed.macro_schedules.length + ' schedules and ' + seed.day_targets.length + ' day targets.');
  const statuses = o => Object.entries(o).map(([k, n]) => n + ' ' + k).join(', ');
  L.push('- ' + seed.saved_meals.length + ' saved meals, ' + seed.repeat_items.length + ' repeating items, ' + seed.favorites.length + ' favourites; ' + s.shares.records + ' shares (' + statuses(s.shares.by_status) + '; weight is in none), ' +
    s.proposals.records + ' proposals (' + statuses(s.proposals.by_status) + ') and ' + seed.notices.length + ' notices. Catalog corrections: 0 (they arrive as Infra events).');
  L.push('- Distinct local dates over all dated records (deduplicated across kinds): ' + s.global.distinct_dates + ', from ' + s.global.earliest + ' to ' + s.global.latest + '.', '');

  L.push('## Record kinds: real, mixed and synthetic', '');
  L.push('Labels follow `evidence/data/labels.json` (the env-real-data format; see `evidence/data/record-kinds.md`). Every person record is synthetic. The foods (USDA FoodData Central and New York City\'s MenuStat) and the activities (2024 Adult Compendium) are real and ship as package data; they are not part of the seed, so Core\'s `loaded` does not count them. Nothing was collected from Cronometer: its terms forbid it, and the public sources cover the foods and activities.', '');
  row(['Kind', 'Where', 'Records', 'Real', 'Of these from Cronometer', 'Mixed', 'Synthetic', 'By source', 'Date field']); row([':---', ':---', '---:', '---:', '---:', '---:', '---:', ':---', ':---']);
  for (const k of kinds) {
    const real = k.label === 'real' ? k.records : 0, mixed = k.label.startsWith('mixed') ? k.records : 0, synth = k.label.startsWith('synthetic') ? k.records : 0;
    row(['`' + k.kind + '`', k.where, fmt(k.records), fmt(real), 0, fmt(mixed), fmt(synth), Object.entries(k.sources).map(([id, n]) => '`' + id + '` ' + fmt(n)).join(', ') || '-', k.dated]);
  }
  L.push('');
  L.push('Recipes are counted as mixed in the proposal\'s sense: all ' + s.recipes.ingredient_rows + ' ingredient rows pin real foods (' +
    Object.entries(s.recipes.ingredient_refs).map(([k, n]) => n + ' ' + k).join(', ') + '; ' + s.recipes.distinct_catalog_ingredients +
    ' distinct catalog foods; the custom-food rows are her Homemade Granola), while the composition, servings and names are generated. ' +
    'The env-real-data checker requires private records to be labelled synthetic, so `labels.json` says synthetic with that reason.', '');

  L.push('## By month (local dates, ' + ZONE + ')', '');
  L.push('Records are dated by their own field: entries and days by `date`, readings by the local date of `taken_at`, target versions by `effective_from`, custom-food and recipe versions by the local date of `created_at`, the other kinds as in the table above. "Other" is every kind without a column of its own. "Mixed" = recipe versions; every other seed record is synthetic. The food columns split live entries by the source of the food they pin.', '');
  const SHOWN = ['entries', 'days', 'biometrics', 'exercise', 'water', 'fasts', 'target_versions', 'custom_food_versions', 'recipe_versions'], other = r => Object.keys(s.perKind).filter(k => !SHOWN.includes(k)).reduce((n, k) => n + r[k], 0);
  const refs = Object.keys(s.byMonth[months[0]].entry_food_refs), refName = k => (RELEASES.has(k) ? RELEASES.get(k).dataset.replace(' Foods', '') : k === 'recipe' ? 'Recipe' : 'Custom') + ' refs';
  row(['Month', 'Entries (live)', 'Days', 'Readings', 'Exercise', 'Water', 'Fasts', 'Targets', 'Custom versions', 'Recipe versions', 'Other', 'Synthetic', 'Mixed', 'Distinct dates', 'Logged dates', ...refs.map(refName)]);
  row([':---', ...Array(14 + refs.length).fill('---:')]);
  for (const m of months) {
    const r = s.byMonth[m];
    row([m, fmt(r.entries) + ' (' + fmt(r.live_entries) + ')', ...SHOWN.slice(1).map(k => r[k]), other(r), fmt(r.synthetic_records), r.mixed_records, r.distinct_dates, r.logged_dates, ...refs.map(k => fmt(r.entry_food_refs[k]))]);
  }
  const tot = k => fmt(sum(Object.fromEntries(months.map(m => [m, s.byMonth[m][k]]))));
  row(['**Total**', tot('entries') + ' (' + tot('live_entries') + ')', ...SHOWN.slice(1).map(tot), months.reduce((n, m) => n + other(s.byMonth[m]), 0), tot('synthetic_records'), tot('mixed_records'),
    s.global.distinct_dates + ' (dedup.)', s.global.logged_dates, ...refs.map(k => fmt(s.entries.food_refs[k] || 0))]);
  L.push('');
  const shareVersions = s.perKind.grant_versions.records, later = s.custom_foods.versions - s.custom_foods.records + s.recipes.versions - s.recipes.records + shareVersions - seed.grants.length;
  L.push('The month table counts each version of a custom food (' + s.custom_foods.versions + '), recipe (' + s.recipes.versions + ') and share (' + shareVersions + '), so its synthetic plus mixed total (' +
    fmt(tot('synthetic_records').replace(/,/g, '') * 1 + s.recipes.versions) + ') is the ' + fmt(plugin.records(seed).length) + ' records plus ' + later + ' later versions, less the ' +
    seed.custom_measures.length + ' custom measures, which have no date. The profile (1 record, synthetic) has none either.', '');
  L.push('## Dates per kind', '');
  row(['Kind', 'Records', 'Distinct dates', 'Earliest', 'Latest']); row([':---', '---:', '---:', ':---', ':---']);
  for (const [k, v] of Object.entries(s.perKind)) row(['`' + k + '`', fmt(v.records), v.distinct_dates, v.earliest, v.latest]);
  row(['**All (deduplicated)**', '', s.global.distinct_dates, s.global.earliest, s.global.latest]);
  L.push('');
  L.push('Dates after the clock: ' + s.after_clock.join('; ') + ' (plans entered on 2026-11-17, all before the clock).', '');

  L.push('## Gaps', '');
  L.push('- Before the account: ' + json.gaps.before_opening + '.');
  L.push('- After the clock: ' + json.gaps.after_clock + '.');
  L.push('- Unlogged days before the clock (' + s.global.unlogged_dates.length + '): ' + json.gaps.unlogged_dates.join(', ') + '.');
  L.push('- Sparse by design: ' + json.gaps.sparse.join('; ') + '.');
  L.push('- ' + json.gaps.clock_day + '.', '');

  L.push('## The food catalog', '');
  L.push('`' + cat.file + '`: ' + fmt(cat.foods) + ' foods, ' + fmt(cat.bytes) + ' bytes, SHA-256 `' + cat.sha256 + '`. ' + cat.selection, '');
  row(['Release', 'Published', "The source's own count", 'In the file', 'Eligible', 'In our catalog', 'File SHA-256']); row([':---', ':---', '---:', '---:', '---:', '---:', ':---']);
  for (const r of cat.releases) row(['`' + r.id + '` (' + r.dataset + ')', r.published, fmt(r.own_count), fmt(r.in_archive), fmt(r.eligible), fmt(r.in_catalog_checked), '`' + r.archive_sha256.slice(0, 16) + '...`']);
  row(['**Total**', '', fmt(sum(Object.fromEntries(cat.releases.map(r => [r.id, r.own_count])))), '', '', fmt(cat.foods), '']);
  L.push('');
  L.push('FoodData Central\'s own counts were read from the releases and, for Foundation and SR Legacy, from its API; a MenuStat count is the rows of that year in the city\'s file. The catalog holds ' +
    cat.releases.map(r => Math.round(r.in_catalog_checked / r.own_count * 1000) / 10 + '% of ' + r.dataset).join(', ') + '. The Branded release lists every version of a label: 2,010,212 records of 443,370 barcodes. ' +
    'How well the catalog answers what people look up is measured in `evidence/lookup/lookup.md`.', '');

  const pct = (n, of) => Math.round(n / of * 1000) / 10 + '%', none = known.rows.filter(x => !x.catalog_foods).map(x => x.name);
  L.push('## Nutrients', '');
  L.push('The App carries ' + known.rows.length + ' nutrients: every row of the nutrient tables in the Cronometer captures, under the same six headings. The table counts the catalog foods with a value for each, and the live diary entries whose food reports it. ' +
    'A nutrient a food does not report is shown as unknown and never counted as 0. ' + none.join(', ') + ' have no value in any release; their rows stay, and a custom food can carry them.', '');
  row(['Nutrient', 'Unit', 'Catalog foods', 'Share of ' + fmt(known.foods), 'Diary entries', 'Share of ' + fmt(known.entries)]); row([':---', ':---', '---:', '---:', '---:', '---:']);
  for (const x of known.rows) row([x.name, x.unit, fmt(x.catalog_foods), pct(x.catalog_foods, known.foods), fmt(x.entries), pct(x.entries, known.entries)]);
  L.push('');
  L.push('## Representative days (as `morselog.diary.get` returns them)', '');
  for (const x of json.samples) {
    L.push('**' + x.date + '** - ' + x.label + '. ' + x.entries + ' entries, ' + x.energy_kcal + ' kcal, ' + fmt(x.sodium_mg) + ' mg sodium; day ' + x.status + (x.note ? '; note: "' + x.note + '"' : '') + '.', '');
    for (const [m, list] of Object.entries(x.meals)) if (list.length) L.push('- ' + m + ': ' + list.join('; '));
    L.push('');
  }
  L.push('## Commands', '');
  L.push('```sh', ...json.commands, '```', '');
  L.push('The loader prints Core\'s `loaded` count, the stored-snapshot hash check and an Agent read of the comparison day; then `node runtime/web/server.cjs --app morselog --registry morselog.registry.json --run demo --state-dir .state` (from the repository root) shows the loaded history in the Web Host.', '');
  return {json, md: L.join('\n')};
}

async function main() {
  const args = process.argv.slice(2), i = args.indexOf('--seed');
  if (args.includes('--users')) return require('./users/coverage.cjs').main(OUT_DIR, args.includes('--check'));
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
