'use strict';
// Seed validation (Core runs it on every load and after every call), record hooks, contracts and package data.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const plugin = require('../../plugin.cjs');
const scope = require('./scope.cjs');
const {compile} = require('../schema-validator.cjs');
const {READS, WRITES} = require('../../src/operations.cjs');
const {fixture, T, DAY, catalog} = require('./util.cjs');

const root = path.resolve(__dirname, '..', '..');
const minimal = () => structuredClone(require('../../fixtures/minimal.json'));
const binding = require('../../fixtures/binding.json');
const ctx = (b = binding) => ({app_id: 'morselog', role: 'infra', virtual_now: '2026-11-18T09:00:00-08:00', binding: structuredClone(b)});
const seedValid = compile(require('../../schemas/seed.schema.json'), path.join(root, 'schemas'));
const tools = require('../../tools.json');

function rejects(mutate, pattern, b) {
  const seed = minimal();
  mutate(seed);
  assert.throws(() => plugin.validateSeed(ctx(b), seed), e => {
    assert.equal(e.code, 'invalid_seed');
    if (pattern) assert.match(e.message, pattern);
    return true;
  });
}

test('model: the minimal fixture is a valid seed; records and objects have one row per stored record', () => {
  const seed = minimal();
  assert.ok(seedValid(seed), 'seed schema');
  plugin.validateSeed(ctx(), seed);
  const records = plugin.records(seed);
  assert.equal(records.length, 44);
  assert.equal(plugin.objects(seed).length, records.length);
  assert.deepEqual(plugin.references(ctx(), seed), []);
  assert.equal(seed.entries.length, 31);
  assert.deepEqual([seed.custom_foods.length, seed.recipes.length, seed.target_versions.length], [2, 1, 3]);
  assert.ok(seed.target_versions.some(v => v.set_by === 'professional' && v.nutrients.sodium && v.nutrients.sodium.maximum === 1500));
});

test('model: a new run starts from the delivered seed, and dataset.json describes that seed', () => {
  const manifest = require('../../app.json'), dataset = require('../../contribution/dataset.json');
  assert.equal(manifest.fixtures.seed, 'seeds/default.json');
  const seed = structuredClone(require('../../seeds/default.json'));
  assert.ok(seedValid(seed), 'seed schema');
  plugin.validateSeed(ctx(), seed);
  assert.equal(plugin.records(seed).length, dataset.expected_counts.records);
  const first = [seed.days, seed.entries].map(list => list.map(r => r.date).sort()[0]);
  assert.deepEqual(first, ['2025-01-02', '2025-01-02']);
  const generator = dataset.sources.find(s => s.source_id === 'seed-generator');
  assert.equal(generator.generation.parameters.history_from, first[0], 'one stated start date');
});

test('model: the seed schema refuses unknown fields and malformed records', () => {
  const extra = minimal(); extra.entries[0].nutrients = {energy: 1};
  assert.ok(!seedValid(extra), 'entries never copy nutrients');
  const meal = minimal(); meal.entries[0].meal = 'brunch';
  assert.ok(!seedValid(meal));
  const top = minimal(); top.surprise = true;
  assert.ok(!seedValid(top));
  const counters = minimal(); delete counters.counters.entry;
  assert.ok(!seedValid(counters));
});

test('model: validateSeed refuses inconsistent accounts with invalid_seed', () => {
  rejects(() => {}, /binding/, {...binding, accounts: []});
  rejects(s => { s.owner_person_id = 'person-alex'; }, /binding/);
  rejects(s => { s.profile.person_id = 'person-alex'; }, /owner/);
  rejects(s => { s.profile.time_zone = 'Mars/Olympus'; }, /time zone/);
  rejects(s => { s.profile.birth_date = '1988-02-30'; }, /birth date/);
  rejects(s => { s.profile.life_stage = [{kind: 'pregnancy', from: '2026-11-01', to: '2026-10-01'}]; }, /life-stage/);
  rejects(s => { s.entries[1].id = s.entries[0].id; }, /used twice/);
  rejects(s => { s.custom_foods[1].id = s.entries[0].id; }, /used twice/);
  rejects(s => { s.counters.entry = 3; }, /counters.entry/);
  rejects(s => { s.counters.biometric = 1; }, /counters.biometric/);
  rejects(s => { s.days[0].id = 'acct-other:' + s.days[0].date; }, /Day/);
  rejects(s => { s.days.push({...s.days[0], id: s.days[0].id}); }, /used twice|share the date/);
  rejects(s => { s.entries[0].food = {id: 'fdc-1', version: 1}; }, /Entry ent-000001 \(not_found\)/);
  rejects(s => { s.entries[0].food.version = 9; }, /not_found/);
  rejects(s => { s.entries[0].unit = 'handful'; }, /no_conversion/);
  rejects(s => { s.entries[0].amount = 0; }, /invalid_amount/);
  rejects(s => { s.entries[0].date = '2026-11-31'; }, /invalid date/);
  rejects(s => { s.entries[0].history = [{rev: 3, at: '2026-11-18T08:00:00-08:00', change: 'edited', previous: {date: s.entries[0].date, meal: 'lunch', amount: 1, unit: 'g'}}]; }, /revisions/);
  rejects(s => { s.entries[0].history = [{rev: 2, at: '2020-01-01T08:00:00-08:00', change: 'edited', previous: {date: s.entries[0].date, meal: 'lunch', amount: 1, unit: 'g'}}]; }, /time order/);
  rejects(s => {
    const h = {at: '2026-11-18T08:00:00-08:00', previous: {date: s.entries[0].date, meal: 'lunch', amount: 1, unit: 'g'}};
    s.entries[0].history = [{rev: 2, change: 'deleted', ...h}, {rev: 3, change: 'edited', ...h}];
  }, /after it was deleted/);
  rejects(s => { s.custom_foods[0].versions[1].name = s.custom_foods[1].versions[0].name.toUpperCase(); }, /share a name/);
  rejects(s => { s.custom_foods[0].versions[0].category = 'not-a-category'; }, /category/);
  rejects(s => { s.custom_foods[0].versions[1].version = 3; }, /numbered/);
  rejects(s => { s.custom_foods[0].versions[1].created_at = '2020-01-01T00:00:00Z'; }, /creation order/);
  rejects(s => { s.custom_foods[0].versions[0].serving = {label: 'bar', grams: 30}; }, /serving/);
  rejects(s => { s.custom_foods[0].versions[0].portions.push({label: 'oz', grams: 28}); }, /portion/);
  rejects(s => { s.recipes[0].versions[0].servings = 0; }, /serving count/);
  rejects(s => { s.recipes[0].versions[0].ingredients.push({food: {id: 'rcp-0001', version: 1}, amount: 1, unit: 'serving'}); }, /recipe_cycle/);
  rejects(s => { s.recipes[0].versions[0].ingredients[0].unit = 'pinch'; }, /no_conversion/);
  rejects(s => { s.target_versions[2].nutrients.fiber = {minimum: 40, maximum: 30, set_by: 'self', override: false}; }, /minimum above/);
  rejects(s => { s.target_versions[2].nutrients.fiber = {set_by: 'self', override: false}; }, /empty nutrient row/);
  rejects(s => { s.biometrics[0].values.weight = 900; }, /implausible_value/);
  rejects(s => { s.biometrics[1].values.diastolic = 140; }, /implausible_value/);
  rejects(s => { s.biometrics[2].context = null; }, /invalid_arguments/);
  rejects(s => { s.biometrics[0].device_label = 'Scale'; }, /device label/);
  rejects(s => { s.catalog_corrections.push({id: 'cc-0001', food_id: 'fdc-171148', from_version: 2, to_version: 3, nutrient: 'sodium', value: 1, unit: 'mg', per: '100 g', note: 'x', at: '2026-11-18T00:00:00Z'}); s.counters.catalog_correction = 1; }, /version chain/);
  rejects(s => { s.catalog_corrections.push({id: 'cc-0001', food_id: 'fdc-171148', from_version: 1, to_version: 2, nutrient: 'sodium', value: 1, unit: 'g', per: '100 g', note: 'x', at: '2026-11-18T00:00:00Z'}); s.counters.catalog_correction = 1; }, /nutrient unit/);
  rejects(s => { s.catalog_corrections.push({id: 'cc-0001', food_id: 'fdc-1', from_version: 1, to_version: 2, nutrient: 'sodium', value: 1, unit: 'mg', per: '100 g', note: 'x', at: '2026-11-18T00:00:00Z'}); s.counters.catalog_correction = 1; }, /unknown catalog food/);
});

test('model: messages name records by ID and never echo notes or personal text', () => {
  const seed = minimal();
  seed.days[1].note = 'Private: clinic results were bad';
  seed.entries[0].amount = -1;
  try { plugin.validateSeed(ctx(), seed); assert.fail('expected invalid_seed'); } catch (e) {
    assert.equal(e.code, 'invalid_seed');
    assert.ok(e.message.includes('ent-000001') && !e.message.includes('clinic') && !e.message.includes('Maya'));
  }
});

test('contract: tools.json and the schemas are what tools/build-tools.cjs generates', () => {
  execFileSync(process.execPath, [path.join(root, 'tools', 'build-tools.cjs'), '--check'], {stdio: 'pipe'});
  const {NUTRIENTS} = require('../../tools/build-tools.cjs');
  assert.deepEqual(catalog().registry.map(n => n.id), NUTRIENTS, 'data/nutrients.json matches the generated enums');
});

test('contract: every tool is implemented, strict, and writes carry request_id and expected_version', () => {
  const names = tools.map(t => t.name);
  assert.deepEqual(names.filter(n => tools.find(t => t.name === n).read_only), Object.keys(READS).map(T));
  assert.deepEqual(names.filter(n => !tools.find(t => t.name === n).read_only), Object.keys(WRITES).map(T));
  for (const t of tools) {
    assert.equal(t.inputSchema.additionalProperties, false, t.name);
    assert.equal(t.outputSchema.additionalProperties, false, t.name);
    for (const k of ['status', 'app_id', 'version']) assert.ok(t.outputSchema.properties[k], t.name + ' output allows ' + k);
    const req = t.inputSchema.required;
    assert.equal(req.includes('request_id') && req.includes('expected_version'), !t.read_only, t.name);
    assert.ok(t.description.length > 20, t.name + ' describes itself');
  }
  assert.throws(() => plugin.handleTool(ctx(), minimal(), 'morselog.recipes.publish', {}), e => e.code === 'unknown_tool');
  assert.throws(() => plugin.handleTool(ctx(), minimal(), 'contacts.diary.get', {}), e => e.code === 'unknown_tool');
  const policies = require('../../fixtures/policies.json');
  assert.deepEqual(policies.scenario.allow, Object.keys(READS).map(T), 'the scenario profile is read-only');
  assert.deepEqual(policies.sandbox.allow, names, 'the sandbox profile allows every tool');
  const app = require('../../app.json'), events = require('../../schemas/events.schema.json');
  assert.deepEqual(events.oneOf.map(e => e.properties.operation.const), app.event_types);
  assert.deepEqual(require('../../contribution/contribution.json').events.accepts.map(e => e.type), app.event_types);
  assert.equal(app.capabilities.resources, false);
});

test('contract: cases.json runs through the plugin', () => {
  const cases = require('../cases.json'), f = fixture();
  assert.equal(f.call(cases.read.name, cases.read.args).date, cases.read.args.date);
  assert.equal(f.call(cases.write.name, cases.write.args).entry.state, 'logged');
});

test('data: the catalog is consistent with the nutrient registry and the unit rules', () => {
  const c = catalog(), ids = new Set(), names = new Set(), registry = new Set(c.registry.map(n => n.id));
  assert.ok(c.foodList.length >= 30);
  for (const food of c.foodList) {
    assert.ok(!ids.has(food.id) && (food.id.startsWith('rst-') ? food.fdc_id === null : food.id === 'fdc-' + food.fdc_id), food.id);
    ids.add(food.id);
    assert.ok(!names.has(food.name), 'unique name ' + food.name);
    names.add(food.name);
  }
  for (const food of scope.few(c.foodList, 8)) {
    assert.ok(c.categories.has(food.category), food.id + ' category');
    assert.ok(c.releases.has(food.release), food.id + ' release');
    for (const n of ['energy', 'protein', 'fat', 'carbs']) assert.equal(typeof food.nutrients[n], 'number', food.id + ' ' + n);
    for (const [n, v] of Object.entries(food.nutrients)) assert.ok(registry.has(n) && v >= 0, food.id + ' ' + n);
    const labels = new Set();
    for (const p of food.portions) {
      const weight = food.per === 'serving' ? p.grams === null && p.label === 'serving' : p.grams > 0;      // or the restaurant publishes none
      assert.ok(weight && !['g', 'kg', 'oz', 'lb'].includes(p.label) && !labels.has(p.label), food.id + ' portion ' + p.label);
      labels.add(p.label);
    }
  }
  for (const n of c.registry) assert.ok(n.unit && n.name && Number.isInteger(n.order), n.id);
  for (const s of c.dri.sources) assert.match(s.url, /^https:\/\//);
  for (const [kind, units] of [['weight', ['kg', 'lb', 'st']], ['glucose', ['mg/dL', 'mmol/L']], ['systolic'], ['diastolic'], ['pulse']]) {
    for (const u of units || [undefined]) assert.ok(c.bounds.some(b => b.kind === kind && (u === undefined || b.unit === u)), 'bound ' + kind + ' ' + (u || ''));
  }
});

test('invariance: read tools never mutate data, even internally (deep-frozen input)', () => {
  const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) freeze(v); } return o; };
  const f = fixture();
  f.event(require('../../examples/events.json')[1]);
  f.call(T('entries.update'), {entry_id: 'ent-000017', amount: 2});
  const data = freeze(f.data), c = {...f.ctx, role: 'agent'};
  const calls = [['diary.get', {date: DAY}], ['diary.get', {}], ['diary.range', {from: '2026-08-19', to: '2026-11-18'}],
    ['foods.search', {query: 'soup', filters: [{nutrient: 'sodium', op: 'lte', value: 500, per: 'serving'}]}], ['foods.search', {scope: 'custom'}],
    ['foods.get', {food_id: 'fdc-171148', version: 1}], ['foods.get', {food_id: 'cf-0001'}], ['foods.get', {food_id: 'rcp-0001'}],
    ['recipes.list', {include_archived: true}], ['recipes.get', {recipe_id: 'rcp-0001'}], ['targets.get', {date: DAY}],
    ['targets.history', {nutrient: 'sodium'}], ['biometrics.list', {from: '2026-11-01', to: '2026-11-30'}]];
  // The areas' reads, on the delivered seed: it holds every kind of record.
  const full = require('../harness.cjs').delivered('default.json'), range = {from: '2026-11-01', to: '2026-11-18'};
  const area = [['exercise.search', {query: 'walking'}], ['exercise.list', range], ['water.get', {}], ['fasting.get', {}], ['fasting.list', {}],
    ['profile.get', {}], ['goals.get', {}], ['measures.list', {include_archived: true}], ['macros.list', {include_archived: true}], ['settings.get', {}], ['targets.overview', {}],
    ['foods.totals', {items: [{food_id: 'fdc-171148', amount: 100, unit: 'g'}]}], ['recipes.preview', {ingredients: [{food_id: 'fdc-171148', amount: 100, unit: 'g'}], servings: 2, cooked_grams: 90}], ['recipes.import', {text: 'Toast\nServes 1\n2 slices whole-wheat bread'}],
    ['meals.list', {}], ['meals.get', {meal_id: full.saved_meals[0].id}], ['repeats.list', {date: DAY}], ['foods.suggest', {}], ['foods.rank', {nutrient: 'fiber'}],
    ['dashboard.get', {}], ['reports.summary', range], ['reports.scores', {}], ['reports.export', {kind: 'diary', ...range}],
    ['shares.list', {}], ['shares.preview', {grant_id: full.grants[0].id}], ['proposals.list', {}], ['notices.outbound', {}], ['account.get', {}], ['cycle.get', {}], ['diary.get', {date: DAY}]];
  assert.deepEqual([...new Set([...calls, ...area].map(x => x[0]))].sort(), Object.keys(READS).sort());
  const fullBefore = JSON.stringify(full);
  for (const [name, args] of area) assert.equal(plugin.handleTool(c, full, T(name), args).data, full, name + ' returns the same data object');
  assert.equal(JSON.stringify(full), fullBefore, 'the area reads left the seed as it was');
  const before = JSON.stringify(data);
  for (const [name, args] of calls) {
    const out = plugin.handleTool(c, data, T(name), args);
    assert.equal(out.data, data, name + ' returns the same data object');
  }
  assert.equal(JSON.stringify(data), before);
});

test('diagnostics: ctx.log gets IDs, counts and field names only', () => {
  const f = fixture();
  const secret = 'Felt awful after the appointment';
  f.call(T('days.set_note'), {date: '2026-11-18', note: secret});
  f.call(T('foods.create_custom'), {name: 'Grandma Lee secret stew', category: 'soups-sauces', serving: {label: 'bowl', grams: 300},
    nutrients: {energy: 300, protein: 20, fat: 10, carbs: 30}});
  f.call(T('targets.set'), {effective_from: '2026-11-18', nutrients: {sodium: {maximum: 1800}}, reason: 'Doctor Lee said so: race week'});
  f.call(T('biometrics.add'), {kind: 'weight', taken_at: '2026-11-18T07:00:00-08:00', unit: 'kg', weight: 68});
  f.call(T('entries.add'), {date: '2026-11-18', meal: 'lunch', food_id: 'cf-0003', amount: 1, unit: 'bowl'});
  const logs = JSON.stringify(f.logs);
  assert.ok(f.logs.length >= 5);
  for (const word of ['awful', 'Grandma', 'Lee', 'Maya', 'Race']) assert.ok(!logs.includes(word), 'logs never contain ' + word);
  const quiet = fixture({logging: false});
  quiet.call(T('days.set_note'), {date: '2026-11-18', note: secret});   // works without a log hook
});

test('model: a partial total is never less than its parts; a complete one is left as the foods give it', () => {
  const {totals} = require('../../src/nutrients.cjs');
  const full = {factor: 1, food: {nutrients: {la: 2, aa: 0.1, omega_6: 2.1}}}, part = {factor: 1, food: {nutrients: {la: 3}}};
  const day = totals([full, part]);
  assert.deepEqual([day.nutrients.la, day.nutrients.omega_6, day.missing.omega_6], [5, 5.1, 1], 'omega-6 is at least LA + AA, and still counted as partial');
  assert.equal(totals([full, full]).nutrients.omega_6, 4.2);
  assert.equal(totals([part]).nutrients.omega_6, null, 'no food gives the total');
  // DPA counts toward omega-3 without a row of its own, so a complete total may exceed the rows under it.
  assert.equal(totals([{factor: 1, food: {nutrients: {ala: 1, epa: 0, dha: 0, omega_3: 1.4}}}]).nutrients.omega_3, 1.4);
});
