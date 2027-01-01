'use strict';
// Results that an agent which had not built the App found wrong, each checked on the diary where it was seen and then over more of them.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, T, refuses, close, entriesOf, catalog} = require('./util.cjs');
const foods = require('../../src/foods.cjs');
const units = require('../../src/units.cjs');

const {SEEDS, MAYA, users, account, near, one, sameTargets, sameRecipes, sameWeek, wrongWords} = require('./people.cjs');
const scope = require('./scope.cjs');

// The foods behind an amount of a food, a recipe opened down to what it is made of: [{factor, values, share}], `share`
// being the part of the recipe's ingredients each one is.
function leaves(r, food, factor, share = 1) {
  if (food.kind !== 'recipe') return [{factor, values: food.nutrients, share}];
  const scale = factor * 100 / food.total_grams;
  return food.parts.flatMap(p => leaves(r, p.food, p.factor * scale, share / food.parts.length));
}
function addUp(list, id) {
  const known = list.filter(x => x.values[id] !== undefined);
  return known.length ? known.reduce((a, x) => a + x.factor * x.values[id], 0) : null;
}

// ---- 1. recipes keep what their ingredients report ----
test('walk 1: a logged recipe counts what its ingredients report, as its own page does', () => {
  const f = account(MAYA), day = f.call(T('diary.get'), {date: '2026-11-14'});
  const soup = entriesOf(day).find(e => e.food.name === 'Lentil Soup');
  assert.ok(soup, 'lentil soup is logged on this day');
  // 20.7 g in the other foods, 8.7 g in the soup and 1.9 g in an omelet that had lost its fiber too.
  assert.ok(Math.abs(day.totals.nutrients.fiber - 31.2) < 0.1, 'fiber of the day: ' + day.totals.nutrients.fiber);
  const page = f.call(T('recipes.get'), {recipe_id: soup.food.id, version: soup.food.version}).recipe, food = f.call(T('foods.get'), {food_id: soup.food.id, version: soup.food.version}).food;
  assert.ok(Math.abs(page.per_serving.fiber - 8.7) < 0.1, 'fiber of a serving: ' + page.per_serving.fiber);
  near(food.nutrients.fiber * food.serving.grams / 100, page.per_serving.fiber, 'Add Food and the recipe page');
  assert.ok(food.partial.fiber > 0 && food.partial.fiber === page.missing.fiber && food.ingredient_count === page.ingredients.length);
  assert.ok(!food.missing.includes('fiber') && day.totals.missing.fiber > 0, 'the sum is marked as a lower bound');
});

test('walk 1: recipes, entries and days are the sum of every food in them, for every nutrient', () => {
  const f = account(MAYA), r = foods.resolver(f.data), registry = catalog().registry;
  for (const {id} of f.call(T('recipes.list'), {include_archived: true}).recipes) {
    const page = f.call(T('recipes.get'), {recipe_id: id}).recipe, food = r.resolve(id), list = leaves(r, food, food.total_grams / 100);
    const shown = f.call(T('foods.get'), {food_id: id}).food;
    for (const n of registry) {
      const sum = addUp(list, n.id), lacks = food.parts.filter(p => leaves(r, p.food, p.factor).some(x => x.values[n.id] === undefined)).length;
      assert.equal(page.missing[n.id], lacks, page.name + ', ingredients without ' + n.id);
      if (['omega_3', 'omega_6'].includes(n.id) && lacks) continue;      // at least the sum of its parts, see nutrients.cjs
      near(page.per_serving[n.id], sum === null ? null : sum / page.servings, page.name + ' ' + n.id);
      assert.equal(shown.missing.includes(n.id), sum === null);
      assert.equal(shown.partial[n.id] ?? 0, sum === null ? 0 : lacks);
    }
  }
  for (const date of ['2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17']) {
    const day = f.call(T('diary.get'), {date}), entries = entriesOf(day).map(e => { const food = r.resolve(e.food.id, e.food.version); return {e, list: leaves(r, food, units.measure(food, e.amount, e.unit).factor)}; });
    for (const n of registry) {
      if (n.id === 'water' || ['omega_3', 'omega_6'].includes(n.id)) continue;
      near(day.totals.nutrients[n.id], addUp(entries.flatMap(x => x.list), n.id), date + ' ' + n.id);
      assert.equal(day.totals.missing[n.id], entries.filter(x => x.list.some(l => l.values[n.id] === undefined)).length, date + ', foods without ' + n.id);
    }
  }
});

test('walk 1: a gap inside a recipe marks the day as the same gap in a food does', () => {
  const f = fixture(), make = (name, nutrients) => f.call(T('foods.create_custom'), {name, category: 'soups-sauces', serving: {label: 'bowl', grams: 100}, nutrients: {energy: 50, protein: 2, fat: 1, carbs: 8, ...nutrients}}).food.id;
  const full = make('Full label', {fiber: 4, iron: 2}), short = make('Short label', {}), item = food_id => ({food_id, amount: 1, unit: 'bowl'});
  const recipe = f.call(T('recipes.create'), {name: 'Two bowls', servings: 1, ingredients: [item(full), item(short)]}).recipe;
  assert.deepEqual([recipe.per_serving.fiber, recipe.missing.fiber, recipe.per_serving.zinc, recipe.missing.zinc], [4, 1, null, 2]);
  const nested = f.call(T('recipes.create'), {name: 'With a recipe', servings: 1, ingredients: [{food_id: recipe.id, amount: 1, unit: 'serving'}, item(full)]}).recipe;
  assert.deepEqual([nested.per_serving.fiber, nested.missing.fiber], [8, 1]);
  const log = (date, ids) => { for (const id of ids) f.call(T('entries.add'), {date, meal: 'lunch', food_id: id, amount: 1, unit: id.startsWith('rcp-') ? 'serving' : 'bowl'}); return f.call(T('diary.get'), {date}); };
  const apart = log('2026-11-10', [full, short]), inside = log('2026-11-11', [recipe.id]), row = day => day.targets.rows.find(x => x.nutrient === 'fiber');
  for (const day of [apart, inside]) assert.deepEqual([day.totals.nutrients.fiber, day.totals.missing.fiber, row(day).status], [4, 1, 'under'], 'half of it reports fiber, so the day is judged, as a lower bound');
  assert.equal(row(log('2026-11-12', [short, short, full])).status, 'not_reported');
  assert.equal(row(log('2026-11-13', [recipe.id, short])).status, 'not_reported', 'three quarters do not report it');
  // Report, chart values and export.
  const s = f.call(T('reports.summary'), {from: '2026-11-10', to: '2026-11-13', nutrients: ['fiber', 'energy']}), fiber = s.nutrients[0];
  assert.deepEqual([fiber.average, fiber.days_partial, fiber.days_low_coverage, s.nutrients[1].days_partial], [4, 4, 2, 0]);
  assert.deepEqual(s.days.map(d => [d.values.fiber, d.partial]), [[4, ['fiber']], [4, ['fiber']], [4, ['fiber']], [4, ['fiber']]]);
  const csv = f.call(T('reports.export'), {kind: 'diary', from: '2026-11-11', to: '2026-11-11', nutrients: ['energy', 'fiber', 'zinc']});
  assert.match(csv.text, /Fiber \(g\),Zinc \(mg\),Partly reported\r\n.*,100,4,,Fiber\r\n$/);
  const days = f.call(T('reports.export'), {kind: 'nutrients', from: '2026-11-11', to: '2026-11-11', nutrients: ['energy', 'fiber']});
  assert.match(days.text, /,Partly reported\r\n.*,Fiber\r\n$/);
});

// ---- 2. one function gives the targets of a day ----
test('walk 2: a keto split is the target in the report, the charts and Suggest Food, as it is in the diary', () => {
  const f = account('ian-prescott'), s = f.call(T('reports.summary'), {from: '2026-03-01', to: '2026-03-28', nutrients: ['energy', 'protein', 'carbs', 'fat']});
  assert.deepEqual(s.nutrients.map(n => n.nutrient), ['energy', 'protein', 'carbs', 'net_carbs', 'fat'], 'net carbs come with carbs for a person who counts them');
  const carbs = one(s.nutrients, 'carbs'), net = one(s.nutrients, 'net_carbs'), fat = one(s.nutrients, 'fat'), days = s.days.filter(d => d.counted);
  assert.deepEqual([carbs.minimum, carbs.maximum, carbs.days_under], [null, null, 0], 'the general range for carbs does not apply to this split');
  // Each day against its own target, worked out from the diary.
  const macros = days.map(d => f.call(T('diary.get'), {date: d.date}).macros);
  for (const [n, key] of [[net, 'carbs'], [fat, 'fat'], [one(s.nutrients, 'protein'), 'protein']]) {
    const own = macros.map(m => m[key]), total = k => own.reduce((a, m) => a + m[k], 0);
    near(n.average, total('consumed') / own.length, n.name + ' average');
    near(n.minimum, total('target') / own.length, n.name + ' target');
    assert.equal(n.maximum, n.minimum);
    near(n.percent, 100 * total('consumed') / total('target'), n.name + ' percent');
    assert.deepEqual([n.days_under, n.days_over], [own.filter(m => m.consumed < 0.9 * m.target).length, own.filter(m => m.consumed > 1.1 * m.target).length], n.name);
  }
  assert.ok(net.percent > 60 && net.percent < 140 && fat.percent > 90 && fat.percent < 120, net.percent + ' %, ' + fat.percent + ' %');
  const date = '2026-03-27', day = f.call(T('diary.get'), {date}), tips = f.call(T('foods.suggest'), {date});
  assert.equal(one(tips.gaps, 'carbs'), undefined, 'no carbs are missing');
  assert.equal(one(tips.limits, 'net_carbs').total, day.macros.carbs.consumed);
  const room = one(tips.limits, 'net_carbs').left;
  near(room, Math.max(0, 1.1 * day.macros.carbs.target - day.macros.carbs.consumed), 'room for net carbs');
  for (const x of tips.foods) { const food = f.call(T('foods.get'), {food_id: x.id}).food, in1 = id => (food.nutrients[id] ?? 0) * (food.serving.grams === null ? 1 : food.serving.grams / 100); assert.ok(in1('carbs') - in1('fiber') - in1('sugar_alcohol') <= room + 0.01, x.name); }
});

test('walk 2: the diary, the report, the scores and the calendar judge every day by the same targets', t => {
  const people = scope.all ? users.map(u => u.id) : ['ian-prescott', 'imani-brooks'];
  const split = sameTargets(MAYA, ['2026-11-12', '2026-11-17']) + people.reduce((n, id) => n + sameTargets(id), 0);
  t.diagnostic(people.length + ' people, ' + split + ' targets of a macro split');
  assert.ok(scope.all ? people.length === 100 && split > 100 : split > 12, 'targets of a split: ' + split);
});

test('walk 2: a professional\'s limit still holds under a split, and the energy target of a report has the exercise eaten back', () => {
  const f = fixture(), date = '2026-11-18';
  f.call(T('settings.update'), {energy: {add_exercise: true}});
  f.call(T('targets.set'), {effective_from: '2026-11-17', macros: {mode: 'percent', protein: 30, carbs: 40, fat: 30}});
  f.call(T('exercise.add'), {date, code: '12030', minutes: 30});
  f.call(T('entries.add'), {date, meal: 'lunch', food_id: catalog().foodList.find(x => x.source_name === 'Bananas, raw').id, amount: 100, unit: 'g'});
  const day = f.call(T('diary.get'), {date}), e = f.call(T('reports.summary'), {from: date, to: date}).nutrients[0];
  assert.ok(day.energy.exercise > 0 && day.macros.protein.target > 100);
  assert.equal(e.minimum, day.energy.target);
  const seed = f.data;
  seed.target_versions.push({id: 'tv-limit', effective_from: '2026-11-18', created_at: '2026-11-17T09:00:00-08:00', set_by: 'professional', reason: 'kidneys', override: false, energy: null, macros: null,
    nutrients: {protein: {minimum: null, maximum: 60, set_by: 'professional', override: false}}});
  const g = fixture({seed}), row = () => one(g.call(T('diary.get'), {date}).targets.rows, 'protein');
  assert.deepEqual([row().target, row().maximum], [60, 60]);
  const bar = g.call(T('foods.create_custom'), {name: 'Protein only', category: 'snacks', serving: {label: 'bar', grams: 100}, nutrients: {energy: 250, protein: 62, fat: 0, carbs: 0}}).food.id;
  const eat = amount => { g.call(T('entries.add'), {date, meal: 'snacks', food_id: bar, amount, unit: 'bar'}); return row(); }, before = eat(0.5), after = eat(0.5);
  assert.ok(before.value < 60 && before.status !== 'over' && after.value > 60 && after.value < 66 && after.status === 'over', 'above the limit by less than a tenth is over it: ' + after.value);
});

// ---- 3. import keeps the food a line names ----
test('walk 3: a line that is exactly a food\'s name takes that food, and a cooked food never becomes a raw one', () => {
  const f = account(MAYA), read = lines => f.call(T('recipes.import'), {text: ['Ingredients:', ...lines].join('\n')}).items;
  const [soup, after, before] = read(['792 g Lentils, boiled', '2 cups lentils, cooked', '2 cups cooked lentils']);
  assert.deepEqual([soup.food.name, soup.grams], ['Lentils, boiled', 792]);
  assert.ok(Math.abs(soup.energy - 919) < 2, soup.energy + ' kcal');
  for (const x of [after, before]) assert.ok(!/\braw\b/i.test(x.food.name) && x.energy < 700, x.line + ' became ' + x.food.name + ', ' + x.energy + ' kcal');
  // Every way of cooking, before and after the food, for what most recipes hold; a raw food is not offered even as an alternative.
  const raw = id => { const x = catalog().foods.get(id), s = x ? x.source_name : ''; return /\b(raw|uncooked|unprepared)\b/i.test(s) && !/\b(cooked|boiled|roasted|baked|braised|broiled|grilled|stewed|steamed|canned)\b/i.test(s); };
  const names = ['lentils', 'rice', 'brown rice', 'quinoa', 'chickpeas', 'black beans', 'kidney beans', 'pasta', 'chicken breast', 'chicken thighs', 'ground beef', 'salmon', 'shrimp', 'broccoli', 'carrots', 'potatoes', 'sweet potatoes', 'spinach', 'oatmeal', 'turkey breast', 'pork loin', 'kale', 'barley', 'couscous', 'cod'];
  for (const how of ['cooked', 'boiled', 'roasted', 'baked', 'steamed']) for (const x of read(scope.few(names, 3).flatMap(n => ['200 g ' + how + ' ' + n, '200 g ' + n + ', ' + how]))) {
    for (const y of [x, ...x.alternatives]) if (y.food) assert.ok(!raw(y.food.id), x.line + ' became ' + y.food.name);
  }
});

test('walk 3: recipes go through the text that Sharing writes and come back the same', t => {
  const people = scope.all ? users.map(u => u.id) : [MAYA, 'imani-brooks'], [recipes, lines] = people.map(sameRecipes).reduce((a, b) => [a[0] + b[0], a[1] + b[1]]);
  t.diagnostic(people.length + ' people, ' + recipes + ' recipes, ' + lines + ' lines');
  assert.ok(scope.all ? recipes >= 70 && lines > 350 : recipes >= 20 && lines > 100, recipes + ' recipes, ' + lines + ' lines');
});

// ---- 4 and 5. omega-6 as a share of the energy ----
test('walk 4, 5: omega-6 is 9 kcal a gram over all the energy, of one day as of a month', () => {
  const share = (f, from, to) => f.call(T('reports.summary'), {from, to, nutrients: ['omega_6', 'energy']}), balance = x => x.analysis.balances.find(b => b.id === 'omega_6_share');
  const maya = account(MAYA);
  for (const from of ['2026-10-31', '2026-10-29', '2026-10-25', '2026-10-01']) {
    const s = share(maya, from, '2026-10-31'), by = id => s.days.filter(d => d.counted).reduce((a, d) => a + (d.values[id] ?? 0), 0);
    near(balance(s).value, 900 * by('omega_6') / by('energy'), 'from ' + from);
  }
  // October: 9.8 g a day (8.3 g before recipes kept theirs) at 1,855 kcal.
  assert.ok(Math.abs(balance(share(maya, '2026-10-01', '2026-10-31')).value - 4.74) < 0.01);
  for (const [who, date, want] of [['eun-ji-cho', '2026-05-21', 6.5], ['ian-prescott', '2026-03-28', 7.3]]) {
    const f = account(who), day = f.call(T('diary.get'), {date}), b = balance(day);
    near(b.value, 900 * day.totals.nutrients.omega_6 / day.energy.consumed, who);
    assert.ok(Math.abs(b.value - want) < 0.3, who + ': ' + b.value);
    assert.deepEqual([b.foods, b.missing, b.lower_bound], [day.totals.entries, day.totals.missing.omega_6, true], 'some foods do not report it, and the balance says so');
    near(balance(share(f, date, date)).value, b.value, 'the report of that day');
  }
  // Ratios count the foods that report both sides, and say how many do not.
  for (const b of maya.call(T('diary.get'), {date: '2026-11-16'}).analysis.balances) assert.ok(b.missing <= b.foods && (b.lower_bound === false || b.id === 'omega_6_share'), b.id);
  // Too few foods report it: no figure.
  const g = fixture(), plain = g.call(T('foods.create_custom'), {name: 'Label only', category: 'snacks', serving: {label: 'bar', grams: 50}, nutrients: {energy: 200, protein: 2, fat: 10, carbs: 20}}).food.id;
  const oil = catalog().foodList.find(x => x.category === 'fats-oils' && x.nutrients.omega_6 > 5 && x.per !== 'serving').id;
  for (const id of [plain, plain, oil]) g.call(T('entries.add'), {date: '2026-11-10', meal: 'snacks', food_id: id, amount: 50, unit: 'g'});
  assert.equal(balance(g.call(T('diary.get'), {date: '2026-11-10'})).value, null);
});

// ---- 9. the parts of the energy ----
test('walk 9: the parts of a day\'s energy add up to its total, and the rest has a name', () => {
  const f = account(MAYA), total = {}, kcal = list => list.reduce((a, p) => a + p.kcal, 0);
  for (const [g, dates] of [[f, ['2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17']], [account('ian-prescott'), ['2026-03-26', '2026-03-27', '2026-03-28']], [account('eun-ji-cho'), ['2026-05-20', '2026-05-21']]]) for (const date of dates) {
    const day = g.call(T('diary.get'), {date}), {parts, consumed} = day.energy, part = id => parts.find(p => p.id === id);
    assert.equal(kcal(parts), Math.round(consumed), date);
    const carbs = day.macros.carbs_as === 'net' ? 'net_carbs' : 'carbs';
    assert.deepEqual(parts.slice(0, 3).map(p => p.id), ['protein', carbs, 'fat']);
    for (const [id, key, per] of [['protein', 'protein', 4], [carbs, 'carbs', 4], ['fat', 'fat', 9]]) assert.deepEqual([part(id).grams, part(id).kcal], [day.macros[key].consumed, Math.round(day.macros[key].consumed * per)], date + ' ' + id);
    for (const p of parts.slice(3)) { assert.ok(p.kcal !== 0 && p.name.length > 3); total[p.id] = (total[p.id] || 0) + p.kcal; }
  }
  const day = f.call(T('diary.get'), {date: '2026-11-15'});
  assert.ok(day.energy.parts.length > 3, JSON.stringify(day.energy.parts));
  assert.ok(total.fiber > 0, JSON.stringify(total));
  assert.deepEqual(f.call(T('diary.get'), {date: '2027-01-01'}).energy.parts.map(p => p.kcal), [0, 0, 0], 'a day without food');
});

// ---- 7. a usual serving first ----
test('walk 7: the serving offered first is a usual one, and what is in the diary does not change with it', () => {
  const f = account(MAYA), serving = id => f.call(T('foods.get'), {food_id: id}).food.serving, first = query => f.call(T('foods.search'), {query, limit: 1}).items[0];
  const is = (s, unit, amount, low, high, what) => assert.ok(s.amount === amount && unit.test(s.unit) && s.grams >= low && s.grams <= high, what + ': ' + JSON.stringify(s));
  // As it met them: the first result of the search, with the amount left as it is.
  for (const [query, unit, amount, low, high] of [['olive oil', /^tablespoon|^tbsp/, 1, 12, 15], ['butter', /^tablespoon|^tbsp/, 1, 12, 15], ['honey', /^tbsp|^tablespoon/, 1, 20, 22], ['almonds', /oz/, 1, 28, 29], ['banana', /banana|medium/, 1, 100, 130],
    ['coffee', /^cup/, 1, 230, 250], ['tea', /^cup/, 1, 230, 250], ['milk', /^cup/, 1, 240, 250], ['beer', /12 fl oz/, 1, 350, 365], ['shrimp', /^(oz|3 oz.*)$/, null, 84, 86]]) {
    const {name, serving: s} = first(query);
    is(s, unit, amount ?? s.amount, low, high, query + ' (' + name + ')');
  }
  const named = name => catalog().foodList.find(x => x.source_name === name).id;
  is(serving(named('Big Mac (McDonalds)')), /Big Mac$/, 1, 205, 205, 'Big Mac');
  is(serving(named('Soft drink, cola')), /12 fl oz/, 1, 360, 375, 'cola');
  is(serving(named('Coffee, Iced Latte')), /cup/, 1, 230, 250, 'latte');
  is(serving(named('Shrimp, steamed or boiled')), /^oz$/, 3, 85, 85.1, 'shrimp');
  // The 200 foods logged most, over all hundred people.
  const count = new Map();
  for (const u of scope.few(users, 10)) for (const e of JSON.parse(fs.readFileSync(path.join(SEEDS, u.file), 'utf8')).entries) count.set(e.food.id, (count.get(e.food.id) || 0) + 1);
  const top = [...count].filter(([id]) => catalog().foods.has(id)).sort((a, b) => b[1] - a[1]).slice(0, scope.all ? 200 : 60).map(([id]) => id), odd = [];
  const most = {'fats-oils': 20, 'spices-herbs': 10, 'nuts-seeds': 35, snacks: 70, fruits: 250, vegetables: 300, 'fish-seafood': 210, poultry: 140, beef: 170, pork: 140, 'sausages-deli': 80, beverages: 375};
  for (const id of top) {
    const s = serving(id), food = catalog().foods.get(id), kcal = food.nutrients.energy * s.grams / 100;
    if (s.grams > (most[food.category] || 260) || s.grams < 4 || kcal > 470 || (food.portions.length && /inch|yields|refuse|tiny|miniature|^cup, (mashed|diced|melted)/.test(s.unit))) odd.push(food.name + ': ' + s.label + ', ' + s.grams + ' g, ' + Math.round(kcal) + ' kcal');
    close(units.toGrams(f.call(T('foods.get'), {food_id: id}).food, s.amount, s.unit), s.grams, 1e-4);      // the amount and unit are ones the food takes
  }
  assert.deepEqual(odd, []);
});

// ---- 8 and 32. names that say what the food is, in the right spelling; plain foods first ----
test('walk 8: a short name keeps the word that tells the food apart', () => {
  const list = catalog().foodList, named = source => { const f = list.find(x => x.source_name === source); assert.ok(f, source); return f.name; };
  for (const [source, name] of [['Beverages, carbonated, orange', 'Orange soda'], ['Candies, hard', /hard.*candy|candies, hard/i], ['Fish, smoked', 'Fish, smoked'], ['Fish, stick', 'Fish stick'], ['Fish, white, mixed species, baked or broiled', 'White fish, baked'], ['Candies, Tamarind', 'Tamarind candy'],
    ['Alcoholic beverage, distilled, rum, 80 proof', 'Rum, 80 proof'], ['Sweeteners, tabletop, aspartame, EQUAL, packets', /tabletop sweetener/i], ['Nuts, formulated, wheat-based, unflavored, with salt added', /^Formulated nuts/], ['Water, carbonated, plain', /carbonated/], ['Fish, tofu, and vegetables, tempura', /fish/i],
    ['Beverages, COCA-COLA, POWERADE, lemon-lime flavored, ready-to-drink', 'Powerade, lemon-lime flavored']]) {
    if (name instanceof RegExp) assert.match(named(source), name); else assert.equal(named(source), name);
  }
  // Over the whole catalog: a name whose first words only describe ("White", "Canned", "Low calorie, cola") has lost what the food is.
  const BARE = /^(raw|cooked|boiled|baked|fried|roasted|dried|dry|fresh|frozen|canned|pickled|smoked|hard|soft|sweet|sweetened|plain|white|black|green|red|yellow|brown|dark|light|whole|ground|high fiber|low calorie|reduced sugar|no sugar added|sugar free|imitation|stick|strips|pieces|type|chocolate covered|flavored|formulated|for baking|tabletop|ready-to-eat|pepper-types?|ice cream type|juice type|mixed|assorted|other|instant|distilled)(,|$)/i;
  assert.deepEqual(list.filter(x => x.name !== x.source_name && !x.id.startsWith('rst-') && BARE.test(x.name)).map(x => x.name + ' <- ' + x.source_name), []);
  // A product keeps its product: "Strawberry, Blackberry & Raspberry Three Fruits Light Preserves" is not "Strawberry".
  const {group} = require('../../src/catalog.cjs').index();
  assert.deepEqual(list.filter((x, i) => group[i] === 'branded' && /\b(preserves|ice cream|bars?|dressing|sparkling water|pizza|gum|shrimp|soup|confection)\b[^,]*(,|$)/i.test(x.source_name) && /^[^,]+, (strawberry|cherry|orange|rose|original( cherry)?|cooked|unsweetened jalapeno|awesome orange|supreme bacon|lemon|lime|grape)(, |$)[^,]{0,12}$/i.test(x.name)).map(x => x.name + ' <- ' + x.source_name), []);
});

test('walk 8: plain foods come before drinks and products that only share the word, and a cola is found by its everyday names', () => {
  const f = fixture(), top = (query, limit = 1) => f.call(T('foods.search'), {query, limit}).items;
  assert.match(top('orange')[0].name, /^Orange, (fresh|raw)$/);
  for (const query of ['coke', 'coca cola', 'Coca-Cola', 'pepsi', 'cola']) { const [x] = top(query); assert.ok(x.category === 'beverages' && /cola/i.test(x.name) && !/diet|zero|light|powerade/i.test(x.name) && x.energy_per_serving > 100, query + ' gives ' + x.name); }
  assert.match(top('diet coke')[0].name, /diet/i);
  assert.ok(top('orange soda', 5).some(x => x.name === 'Orange soda'));
  // Every fruit and vegetable by its own word: the first result is one, not a drink, a sweet or a sauce of that name.
  const odd = [];
  for (const q of scope.few(['apple', 'apricot', 'avocado', 'banana', 'blueberries', 'cantaloupe', 'cherries', 'cranberries', 'grapefruit', 'grapes', 'guava', 'kiwi', 'lemon', 'lime', 'mango', 'nectarine', 'orange', 'papaya', 'peach', 'pear', 'pineapple', 'plum', 'pomegranate', 'raspberries', 'strawberries', 'tangerine', 'watermelon',
    'asparagus', 'beets', 'broccoli', 'cabbage', 'carrots', 'cauliflower', 'celery', 'corn', 'cucumber', 'eggplant', 'garlic', 'green beans', 'kale', 'lettuce', 'mushrooms', 'onion', 'peas', 'potato', 'pumpkin', 'radish', 'spinach', 'squash', 'sweet potato', 'tomato', 'turnip', 'zucchini'], 4)) {
    const [x] = top(q);
    if (!['fruits', 'vegetables'].includes(x.category) || x.source_group !== 'common') odd.push(q + ' gives ' + x.name);
  }
  assert.deepEqual(odd, []);
});

test('walk 32: names are spelled right, and the source\'s own description stays as published', () => {
  const list = catalog().foodList, bread = list.find(x => x.source_name === 'Bread, mulitgrain, commercial');
  assert.match(bread.name, /^Multigrain bread/);
  const slips = /\b(mulitgrain|turrnip|bluberries|reconsitituted|chesnut|pannetone|mulligatawany|alantic|amercian|argugula|proscuitto|chaddar|chilpotle|chiptole|chociolate|choclate|chocoloate|dresssing|protien|eblow|everythiing|feild|guawa|harvet|holiiday|kumbucha|lorganic|nautral|peant|pinapple|preaded|sausge|seosoned|sncaks|sstyle|stawberry|toritilla|mcdonald'?s's)\b|\bMCDonald|\b(european|virginia|russian|new zealand)\b/;
  assert.deepEqual(list.filter(x => slips.test(x.name.replace(/^./, c => c)) || /^(MCDonald|Mulitgrain|Turrnip|Bluberries|Chesnut|Pannetone|Mulligatawany)/.test(x.name)).map(x => x.name), []);
  assert.deepEqual(list.flatMap(x => x.portions.filter(p => /MCDonald|raviloi|quesadila\b|Cappucino/.test(p.label)).map(p => p.label)), []);
});

// ---- 15. custom foods that cannot be ----
test('walk 15: a custom food with values no food can have is refused, and a rounded label is not', () => {
  const f = fixture(), make = (grams, nutrients, name = 'Plate') => f.call(T('foods.create_custom'), {name, category: 'meals-sides', serving: {label: 'plate', grams}, nutrients: {energy: 100, protein: 1, fat: 1, carbs: 20, ...nutrients}});
  const says = (grams, nutrients, words) => { refuses(f, () => make(grams, nutrients), 'implausible_value'); assert.throws(() => make(grams, nutrients), {message: words}); };
  says(250, {energy: 9999999}, /9,999,999 kcal.*250 g.*2,250 kcal/);
  says(100, {energy: 50000}, /50,000 kcal/);
  says(100, {sodium: 900000}, /Sodium is 900 g.*100 g/);
  says(100, {fiber: 60}, /Fiber is 60 g, more than the 20 g of carbs/);
  says(100, {sugars: 30}, /Sugars is|Sugars are 30 g, more than the 20 g of carbs/);
  says(100, {sugars: 5, added_sugars: 12}, /Added sugars.*12 g, more than the 5 g of sugars/i);
  says(100, {saturated: 9}, /Saturated.*9 g, more than the 1 g of fat/);
  says(100, {calcium: 150000}, /Calcium is 150 g/);
  // What labels and kitchens do have: salt, oil, a mint of 1 g rounded up to 5 kcal, sugars rounded above carbs by a gram.
  make(6, {energy: 0, protein: 0, fat: 0, carbs: 0, sodium: 2326}, 'Salt'); make(14, {energy: 124, protein: 0, fat: 14, carbs: 0, saturated: 2}, 'Oil');
  make(1, {energy: 5, protein: 0, fat: 0, carbs: 1, sugars: 1}, 'Mint'); make(30, {carbs: 20, sugars: 21, fiber: 1}, 'Bar');
  const id = make(100, {}, 'Changed later').food.id;
  refuses(f, () => f.call(T('foods.update_custom'), {food_id: id, nutrients: {energy: 5000, protein: 1, fat: 1, carbs: 1}}), 'implausible_value');
  // Every custom food of the hundred diaries would pass.
  const foodsModule = require('../../src/foods.cjs');
  for (const u of scope.few(users, 10)) for (const x of JSON.parse(fs.readFileSync(path.join(SEEDS, u.file))).custom_foods) for (const v of x.versions) assert.doesNotThrow(() => foodsModule.checkValues(v.nutrients, 100), v.name);
});

// ---- 18. the time of a new reading ----
test('walk 18: a reading without a time is taken now, and the reads that fill the form say what now is', () => {
  const f = fixture();
  f.advance('2026-11-18T12:07:00-08:00');
  const {reading} = f.call(T('biometrics.add'), {kind: 'weight', unit: 'kg', weight: 68.2});
  assert.deepEqual([Date.parse(reading.taken_at), reading.date], [Date.parse('2026-11-18T12:07:00-08:00'), '2026-11-18']);
  for (const name of ['diary.get', 'measures.list']) assert.equal(Date.parse(f.call(T(name)).now), Date.parse('2026-11-18T12:07:00-08:00'), name);
});

// ---- 19. the usual targets for one day ----
test('walk 19: a scheduled weekday can go back to the usual targets for one day', () => {
  const f = account('imani-brooks'), day = date => f.call(T('diary.get'), {date}), plan = date => day(date).targets.plan;
  const date = ['2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25'].find(d => plan(d)?.source === 'schedule');
  assert.ok(date, 'a weekday of the schedule');
  const before = day(date), {day: set} = f.call(T('macros.set_day'), {date, usual: true});
  assert.deepEqual(set.plan, {source: 'day', template_id: null, name: 'Usual targets'});
  const after = day(date), dated = f.data.target_versions.filter(v => v.effective_from <= date);
  assert.deepEqual(after.targets.plan, set.plan);
  assert.equal(after.energy.target, dated.filter(v => v.energy).at(-1)?.energy.kcal ?? after.energy.target);
  assert.notDeepEqual([after.energy.target, after.macros.protein.target], [before.energy.target, before.macros.protein.target]);
  assert.deepEqual(f.call(T('macros.list'), {date}).day_targets.filter(x => x.date === date), [{date, template_id: null, name: 'Usual targets'}]);
  // Back to the schedule, and only one of the two choices at a time.
  assert.equal(f.call(T('macros.set_day'), {date, template_id: null}).day.plan.source, 'schedule');
  refuses(f, () => f.call(T('macros.set_day'), {date, template_id: null}), 'invalid_state');
  refuses(f, () => f.call(T('macros.set_day'), {date}), 'invalid_arguments');
  refuses(f, () => f.call(T('macros.set_day'), {date, usual: true, template_id: f.data.macro_templates[0].id}), 'invalid_arguments');
});

// ---- 20. archived recipes come back ----
test('walk 20: an archived recipe is listed and can be restored', () => {
  const f = fixture(), id = f.call(T('recipes.list')).recipes[0].id, ids = all => f.call(T('recipes.list'), all ? {include_archived: true} : {}).recipes.map(x => x.id);
  refuses(f, () => f.call(T('recipes.restore'), {recipe_id: id}), 'invalid_state');
  const {recipe} = f.call(T('recipes.archive'), {recipe_id: id});
  assert.ok(!ids().includes(id) && ids(true).includes(id));
  refuses(f, () => f.call(T('entries.add'), {date: '2026-11-18', meal: 'lunch', food_id: id, amount: 1, unit: 'serving'}), 'archived_food');
  // Its name may be taken meanwhile.
  const other = f.call(T('recipes.create'), {name: recipe.name, servings: 1, ingredients: [{food_id: recipe.ingredients[0].food.id, amount: 50, unit: 'g'}]}).recipe;
  refuses(f, () => f.call(T('recipes.restore'), {recipe_id: id}), 'duplicate_name');
  f.call(T('recipes.update'), {recipe_id: other.id, name: 'Another name'});
  const back = f.call(T('recipes.restore'), {recipe_id: id}).recipe;
  assert.deepEqual([back.status, back.version], ['active', recipe.version]);
  assert.ok(ids().includes(id));
  f.call(T('entries.add'), {date: '2026-11-18', meal: 'lunch', food_id: id, amount: 1, unit: 'serving'});
  refuses(f, () => f.call(T('recipes.restore'), {recipe_id: 'rcp-0404'}), 'not_found');
});

// ---- 22. the devices of an account are one fact ----
test('walk 22: the account, the dashboard and the targets name the same devices', () => {
  for (const [who, some] of [[MAYA, true], ['ian-prescott', null]]) {
    const f = account(who), {devices} = f.call(T('account.get'));
    if (some) assert.ok(devices.length >= 4);
    assert.equal(devices.length, new Set(f.data.biometrics.filter(b => b.source === 'device').map(b => b.device_label)).size);
    for (const name of ['dashboard.get', 'targets.overview']) assert.deepEqual(f.call(T(name)).devices, devices, name);
  }
});

// ---- 25. cooking takes up or boils away water, nothing else ----
test('walk 25: a cooked weight above or below the ingredients changes only the water', () => {
  const f = fixture(), stew = f.call(T('recipes.create'), {name: 'Test stew', servings: 6, ingredients: [
    {food_id: catalog().foodList.find(x => x.source_name === 'Beverages, water, tap, municipal' || /water, tap/i.test(x.source_name)).id, amount: 1000, unit: 'g'},
    {food_id: catalog().foodList.find(x => x.source_name === 'Carrots, raw').id, amount: 500, unit: 'g'}, {food_id: catalog().foodList.find(x => x.source_name === 'Beef, chuck, arm pot roast, separable lean only, trimmed to 1/8" fat, all grades, raw' || /^Beef, chuck, .*lean only.*raw$/.test(x.source_name)).id, amount: 700, unit: 'g'}]}).recipe;
  const weigh = n => ['water', 'protein', 'carbs', 'fat'].reduce((a, id) => a + n[id], 0);
  for (const cooked of [1800, 2600]) {
    const {recipe} = f.call(T('recipes.update'), {recipe_id: stew.id, cooked_grams: cooked});
    near(recipe.serving.grams, cooked / 6, 'the weight of a serving');
    for (const [id, v] of Object.entries(recipe.per_serving)) if (id !== 'water') assert.equal(v, stew.per_serving[id], id + ' stays');
    near(recipe.per_serving.water, stew.per_serving.water + (cooked - stew.raw_grams) / 6, 'water at ' + cooked + ' g');
    assert.ok(weigh(recipe.per_serving) <= recipe.serving.grams + 1, 'a serving holds no more than it weighs: ' + weigh(recipe.per_serving) + ' of ' + recipe.serving.grams);
    const food = f.call(T('foods.get'), {food_id: stew.id}).food;
    near(food.nutrients.water * recipe.serving.grams / 100, recipe.per_serving.water, 'the food as logged');
  }
  // Boiled down to what is not water: none of it is left, never less than none. Below that it is refused (walk N2).
  const {per_serving: {water}, serving} = f.call(T('recipes.update'), {recipe_id: stew.id, cooked_grams: 260}).recipe;
  assert.ok(water >= 0 && water < serving.grams, water + ' g of water');
  refuses(f, () => f.call(T('recipes.update'), {recipe_id: stew.id, cooked_grams: 150}), 'implausible_value');
});

// ---- 16. one reason ----
test('walk 16: one reason goes with a change, and it is asked for where it loosens what a professional set', () => {
  const seed = fixture().data;
  seed.target_versions.push({id: 'tv-limit', effective_from: '2026-11-17', created_at: '2026-11-16T09:00:00-08:00', set_by: 'professional', reason: 'kidneys', override: false, energy: {kcal: 1700}, macros: null,
    nutrients: {sodium: {maximum: 1300, set_by: 'professional', override: false}}});
  const f = fixture({seed}), from = '2026-11-18', set = args => f.call(T('targets.set'), {effective_from: from, ...args}).target_version;
  const asks = (tool, args) => { refuses(f, () => f.call(T(tool), args), 'override_reason_required'); assert.throws(() => f.call(T(tool), args), {message: /^This changes a target or loosens a limit that a professional set\. Give a reason/}); };
  asks('targets.set', {effective_from: from, nutrients: {sodium: {maximum: 2000}}});
  asks('targets.set', {effective_from: from, nutrients: {sodium: {maximum: 2000}}, reason: '   '});
  asks('targets.set', {effective_from: from, energy: {kcal: 2000}});
  assert.throws(() => set({nutrients: {sodium: {maximum: 2000}}, override_reason: 'Agreed by phone'}), 'the second field is gone');
  const loose = set({nutrients: {sodium: {maximum: 2000}}, reason: 'Agreed by phone'});
  assert.deepEqual([loose.reason, loose.override, loose.nutrients.sodium.override, Object.hasOwn(loose, 'override_reason')], ['Agreed by phone', true, true, false]);
  const own = set({nutrients: {fiber: {minimum: 30}}});
  assert.deepEqual([own.reason, own.override], [null, false]);
  // A weight goal gives its own reason, which is not the person's word about a professional's target.
  asks('goals.set', {goal_weight: 130, unit: 'lb', rate_per_week: 0.5});
  const goal = f.call(T('goals.set'), {goal_weight: 130, unit: 'lb', rate_per_week: 0.5, reason: 'Dr Lee agreed'}).target_version;
  assert.deepEqual([goal.reason, goal.override], ['Dr Lee agreed', true]);
  const end = f.call(T('goals.end'), {energy: 'maintenance'}).target_version;
  assert.deepEqual([end.reason, end.override], ['Weight goal ended: maintenance energy.', false]);
});

// ---- 17. one activity level ----
test('walk 17: the profile holds the one activity level, and the energy used and the default target both read it', () => {
  const f = fixture(), dri = require('../../data/dri.json'), rows = [['none', 0, 'sedentary'], ['sedentary', 0.2, 'sedentary'], ['light', 0.375, 'moderately_active'], ['moderate', 0.55, 'active'], ['very', 0.725, 'active']];
  const default_kcal = level => dri.energy.find(e => e.sex === 'female' && e.age_min <= 38 && 38 <= e.age_max && e.activity === level).kcal;
  for (const [level, share, row] of rows) {
    const {profile, expenditure} = f.call(T('profile.update'), {activity_level: level}), all = f.call(T('targets.overview'), {});
    assert.deepEqual([profile.activity_level, expenditure.baseline_level, all.profile.activity_level, all.expenditure.baseline_level], [level, level, level, level]);
    assert.equal(expenditure.baseline, Math.round(expenditure.bmr * share), level);
    assert.equal(all.targets.default_kcal, default_kcal(row), level);
  }
  assert.equal(Object.hasOwn(f.call(T('settings.get'), {}).settings.energy, 'baseline'), false);
  assert.throws(() => f.call(T('settings.update'), {energy: {baseline: 'very'}}));
});

// ---- 26. messages in a customer's words ----
// Every text given to fail() in src/. The codes left out answer a device, a seed or a program, never a person.
test('walk 26: what the App says when it refuses names no field, tool or id', () => {
  const dir = path.join(__dirname, '../../src'), texts = [];
  for (const file of fs.readdirSync(dir)) for (const line of fs.readFileSync(path.join(dir, file), 'utf8').split('\n')) {
    for (const [, code, rest] of line.matchAll(/fail\('([a-z_]+)', (.*)/g)) {
      if (['invalid_event', 'invalid_seed', 'unknown_tool'].includes(code)) continue;
      for (const [, text] of rest.matchAll(/'((?:[^'\\]|\\.)*)'/g)) if (/ /.test(text.trim())) texts.push([file, text]);
    }
  }
  assert.ok(texts.length > 150, 'the texts were found: ' + texts.length);
  const inner = texts.filter(([, text]) => /[a-z]_[a-z]|[a-z]\.[a-z]|\bIDs?\b|\bid\b|\bnull\b|\bIANA\b|\bkcal or\b|\bUnknown\b|\bfield\b/.test(text));
  assert.deepEqual(inner, []);
  // The ones it met, as they come out.
  const f = fixture(), says = (tool, args, message) => assert.throws(() => f.call(T(tool), args), {message});
  says('fasting.start', {}, 'Choose a fasting plan or a number of hours.');
  says('entries.copy', {from_date: '2026-11-17', to_date: '2026-11-18', to_meal: 'lunch'}, 'Choose the meal to copy from as well.');
  says('foods.get', {food_id: 'fdc-1'}, 'There is no such food, custom food or recipe.');
  says('profile.update', {timezone: 'Mars/Olympus'}, 'There is no such time zone.');
});

// ==== The second walk (2027-01-01) ====
test('walk N1: a bare word in a recipe means the usual raw food, and a cooking word on the line is followed', () => {
  const f = fixture(), rows = [['2 lb potatoes, peeled and diced', /^Potatoes, with skin, raw$/, 620, 760], ['4 potatoes', /^Potatoes, with skin, raw$/, 500, 750], ['500 g potatoes', /^Potatoes, with skin, raw$/, 340, 420], ['3 raw potatoes', /^Potatoes.*raw$/, 350, 560], ['2 lb russet potatoes', /russet.*raw$/, 620, 760],
    ['1 lb beef', /^Beef, chuck.*raw$/, 500, 1100], ['1 lb beef, cut into strips', /^Beef, chuck.*raw$/, 500, 1100], ['1 lb chicken', /^Chicken, no skin, raw$/, 450, 700], ['1 whole chicken', /^Chicken, with skin, raw$/, 1500, 2500], ['1 lb pork', /^Pork, shoulder.*raw$/, 600, 1200], ['1 lb turkey', /^Turkey, with skin, raw$/, 500, 900],
    ['2 eggs, hard-boiled', /^Egg, whole, hard-boiled$/, 140, 170], ['1 lb chicken breast, grilled', /^Chicken breast.*grilled$/, 600, 900], ['3 eggs, scrambled', /scrambled$/, 200, 400], ['2 cups chicken, cooked and shredded', /^Chicken, (baked or )?roasted|^Chicken, baked/, 350, 700], ['1 cup cooked rice', /rice.*cooked$/i, 180, 260],
    ['1 cup artichoke hearts', /^Artichoke/, 20, 250], ['1 cup peppers, chopped', /bell pepper/i, 20, 50], ['1/2 tsp pepper', /^Black pepper/, 1, 5]];
  const items = f.call(T('recipes.import'), {text: 'Ingredients:\n' + rows.map(r => r[0]).join('\n')}).items;
  rows.forEach(([line, name, low, high], i) => assert.ok(name.test(items[i].food.name) && items[i].energy >= low && items[i].energy <= high, line + ' became ' + items[i].food.name + ', ' + items[i].energy + ' kcal'));
  // No cut that a person would not mean, as the food or as a second choice, for the kinds of meat.
  for (const meat of ['beef', 'pork', 'lamb', 'veal', 'chicken', 'turkey', 'duck']) for (const x of f.call(T('recipes.import'), {text: 'Ingredients:\n1 lb ' + meat + '\n500 g diced ' + meat}).items) {
    for (const y of [x, ...x.alternatives]) assert.ok(y.food && !/\b(liver|heart|kidney|tongue|brain|lung|spleen|giblets|gizzard|neck|feet|suet|backfat|(fat|skin) only|seam fat)\b/i.test(y.food.name), x.line + ' offers ' + y.food.name);
  }
});

test('walk N2: a recipe being written and a saved one come to the same, and a dish cannot boil away what is not water', () => {
  const f = scope.all ? account('walt-jorgensen') : fixture();
  let weighed = 0;
  for (const {id} of f.call(T('recipes.list')).recipes) {
    const {recipe} = f.call(T('recipes.get'), {recipe_id: id}), ingredients = recipe.ingredients.map(i => ({food_id: i.food.id, food_version: i.food.version, amount: i.amount, unit: i.unit}));
    const ask = cooked_grams => f.call(T('recipes.preview'), {ingredients, servings: recipe.servings, cooked_grams}), same = (p, r) => assert.deepEqual([p.per_serving, p.missing, p.lacking, p.raw_grams, p.total_grams, p.serving.grams], [r.per_serving, r.missing, r.lacking, r.raw_grams, r.total_grams, r.serving.grams], r.name);
    same(ask(recipe.cooked_grams), recipe);
    const {protein, carbs, fat, ash} = ask(null).per_serving, solids = Math.min(recipe.raw_grams, recipe.servings * (protein + carbs + fat + (ash ?? 0)));
    for (const cooked of [solids * 1.02, recipe.raw_grams * 1.2]) {
      const p = ask(cooked);
      same(p, f.call(T('recipes.update'), {recipe_id: id, cooked_grams: cooked}).recipe);
      assert.ok(p.per_serving.water === null || p.per_serving.water <= p.serving.grams + 0.01, recipe.name + ': ' + p.per_serving.water + ' g of water in ' + p.serving.grams + ' g');
      weighed++;
    }
    if (solids < 20) continue;
    for (const call of [() => ask(solids / 2), () => f.call(T('recipes.update'), {recipe_id: id, cooked_grams: solids / 2}), () => f.call(T('recipes.create'), {name: 'Boiled dry', servings: 2, ingredients, cooked_grams: solids / 2})]) {
      refuses(f, call, 'implausible_value');
      assert.throws(call, {message: /^The ingredients hold [\d,]+ g of protein, carbs, fat and minerals, which do not boil away, so the cooked dish cannot weigh [\d.,]+ g\./});
    }
  }
  assert.ok(weighed >= 2, 'recipes weighed: ' + weighed);
});

test('walk N3: net carbs are a series for everyone, with a target only where a split gives one', () => {
  const ask = (f, from, to) => f.call(T('reports.summary'), {from, to, nutrients: ['net_carbs']}), only = s => { assert.equal(s.nutrients.length, 1); return s.nutrients[0]; };
  const ian = account('ian-prescott'), s = ask(ian, '2026-03-01', '2026-03-28'), net = only(s), day = s.days.find(d => d.date === '2026-03-27');
  assert.equal(day.values.net_carbs, ian.call(T('diary.get'), {date: '2026-03-27'}).macros.carbs.consumed);
  assert.ok(net.minimum > 0 && net.minimum === net.maximum && net.targets.length >= 1 && net.targets.every(t => t.minimum === t.maximum && t.set_by === 'self'));
  const f = account('deshawn-harris'), days = f.data.entries.map(e => e.date).sort(), to = days[days.length - 1], from = new Date(Date.parse(to) - 27 * 86400000).toISOString().slice(0, 10), none = only(ask(f, from, to));      // net carbs without a split
  assert.ok(f.call(T('settings.get')).settings.carbs === 'net' && none.average > 0);
  assert.deepEqual([none.minimum, none.maximum, none.percent, none.targets.map(t => [t.minimum, t.maximum])], [null, null, null, [[null, null]]]);
  f.call(T('settings.update'), {carbs: 'total'});
  const total = ask(f, from, to);
  assert.equal(only(total).average, none.average, 'the same for a person who counts all carbs');
  assert.ok(total.days.some(d => d.values.net_carbs > 0));
});

test('walk N6: archived foods and meals are listed and come back', () => {
  const f = fixture(), make = (name, energy) => f.call(T('foods.create_custom'), {name, category: 'snacks', serving: {label: 'bar', grams: 50}, nutrients: {energy, protein: 2, fat: 1, carbs: 20}}).food.id, id = make('House bar', 100);
  const mine = more => f.call(T('foods.search'), {source: 'custom', query: 'house bar', ...more}).items.map(i => [i.id, i.status]);
  f.call(T('foods.archive_custom'), {food_id: id});
  assert.deepEqual([mine({}), mine({include_archived: true})], [[], [[id, 'archived']]]);
  const other = make('House Bar', 120);
  refuses(f, () => f.call(T('foods.restore_custom'), {food_id: id}), 'duplicate_name');
  f.call(T('foods.archive_custom'), {food_id: other});
  assert.equal(f.call(T('foods.restore_custom'), {food_id: id}).food.status, 'active');
  assert.deepEqual(mine({}), [[id, 'active']]);
  refuses(f, () => f.call(T('foods.restore_custom'), {food_id: id}), 'invalid_state');
  const meal = f.call(T('meals.save'), {name: 'Two bars', items: [{food_id: id, amount: 2, unit: 'bar'}]}).meal;
  f.call(T('meals.archive'), {meal_id: meal.id});
  const twin = f.call(T('meals.save'), {name: 'two bars', items: [{food_id: id, amount: 1, unit: 'bar'}]}).meal;
  refuses(f, () => f.call(T('meals.restore'), {meal_id: meal.id}), 'duplicate_name');
  f.call(T('meals.archive'), {meal_id: twin.id});
  const back = f.call(T('meals.restore'), {meal_id: meal.id}).meal;
  assert.deepEqual([back.status, back.energy, back.items.length], ['active', 200, 1]);
  refuses(f, () => f.call(T('meals.restore'), {meal_id: meal.id}), 'invalid_state');
});

test('walk N8: each sum says how much of the energy comes from foods that lack the value', () => {
  const f = fixture(), make = (name, energy, nutrients) => f.call(T('foods.create_custom'), {name, category: 'soups-sauces', serving: {label: 'bowl', grams: 100}, nutrients: {energy, protein: 1, fat: 1, carbs: 8, ...nutrients}}).food.id, item = food_id => ({food_id, amount: 1, unit: 'bowl'});
  const big = make('Big', 180, {fiber: 4}), small = make('Small', 20, {}), none = make('Broth', 0, {});
  const dish = f.call(T('recipes.create'), {name: 'Both', servings: 1, ingredients: [item(big), item(small), item(none)]}).recipe;
  assert.deepEqual([dish.lacking.fiber, dish.missing.fiber, dish.lacking.iron, dish.lacking.energy, dish.lacking.carbs], [0.1, 2, 1, undefined, undefined]);
  assert.deepEqual(f.call(T('foods.get'), {food_id: dish.id}).food.lacking, dish.lacking);
  assert.deepEqual(f.call(T('foods.get'), {food_id: big}).food.lacking, {});
  // In a day a recipe counts for the energy of its ingredients that lack the value: 20 of 200 kcal, and 20 more of the small one.
  const date = '2026-11-11';
  f.call(T('entries.add'), {date, meal: 'lunch', food_id: dish.id, amount: 1, unit: 'serving'});
  f.call(T('entries.add'), {date, meal: 'lunch', food_id: small, amount: 1, unit: 'bowl'});
  const want = 40 / 220, day = f.call(T('diary.get'), {date}), s = f.call(T('reports.summary'), {from: date, to: date, nutrients: ['fiber', 'net_carbs']});
  const close1 = x => assert.ok(Math.abs(x - want) < 1e-5, x + ' is not ' + want);
  [day.totals.lacking.fiber, s.nutrients[0].lacking, s.days[0].lacking.fiber, f.call(T('foods.totals'), {items: [{food_id: dish.id, amount: 1, unit: 'serving'}, item(small)]}).lacking.fiber].forEach(close1);
  assert.deepEqual([s.nutrients[1].lacking, s.days[0].lacking.net_carbs], [0, undefined], 'net carbs are no lower bound');
  // Over several days by their energy, and only the days that the average is of.
  f.call(T('entries.add'), {date: '2026-11-12', meal: 'lunch', food_id: big, amount: 2, unit: 'bowl'});
  f.call(T('entries.add'), {date: '2026-11-13', meal: 'lunch', food_id: small, amount: 9, unit: 'bowl'});
  assert.ok(Math.abs(f.call(T('reports.summary'), {from: date, to: '2026-11-13', nutrients: ['fiber']}).nutrients[0].lacking - 40 / 580) < 1e-5);
  // By hand on real days: every nutrient, a recipe opened down to its foods.
  const maya = account(MAYA), r = foods.resolver(maya.data);
  for (const on of ['2026-11-14', '2026-11-16']) {
    const d = maya.call(T('diary.get'), {date: on}), list = entriesOf(d).flatMap(e => { const food = r.resolve(e.food.id, e.food.version); return leaves(r, food, units.measure(food, e.amount, e.unit).factor); }), kcal = l => l.reduce((a, x) => a + x.factor * (x.values.energy ?? 0), 0);
    for (const n of catalog().registry) near(d.totals.lacking[n.id] ?? 0, kcal(list.filter(x => x.values[n.id] === undefined)) / kcal(list), on + ' ' + n.id);
    const b = d.analysis.balances.find(x => x.id === 'omega_6_share');
    near(b.lacking, d.totals.lacking.omega_6 ?? 0, 'the balance');
  }
  // The CSV names a column as partly reported from a tenth of the energy on, and never one that it does not have.
  const csv = (kind, nutrients) => f.call(T('reports.export'), {kind, from: date, to: '2026-11-12', ...(nutrients ? {nutrients} : {})}).text.split('\r\n').map(l => l.split(','));
  assert.deepEqual(csv('nutrients', ['energy', 'fiber', 'zinc']).slice(1, 3).map(l => l[l.length - 1]), ['Fiber', '']);
  const [head, ...rows] = csv('nutrients');
  for (const row of rows) for (const name of (row[row.length - 1] || '').split('; ').filter(Boolean)) assert.ok(head.some(h => h.startsWith(name + ' (')), name + ' is no column');
});

test('walk N9: a weight far from the last one is saved only after it is confirmed', () => {
  const f = fixture(), add = (weight, unit, more = {}) => f.call(T('biometrics.add'), {kind: 'weight', unit, weight, ...more}).reading;      // 150.2 lb on 17 November
  refuses(f, () => add(150, 'kg'), 'confirm_needed');
  assert.throws(() => add(150, 'kg'), {message: '150 kg is 120% more than the last weight, 150.2 lb (68.1 kg) on November 17. Check the number and the unit. If both are right, confirm it to save it.'});
  assert.throws(() => add(68.1, 'lb'), {message: /^68\.1 lb is 55% less than the last weight, 150\.2 lb on November 17\./});
  assert.equal(add(78, 'kg').values.weight, 78, 'within 15%');
  assert.equal(add(150, 'kg', {confirmed: true}).values.weight, 150);
  const fine = add(151, 'kg');      // from the new one on
  refuses(f, () => f.call(T('biometrics.update'), {reading_id: fine.id, weight: 51}), 'confirm_needed');
  f.call(T('biometrics.update'), {reading_id: fine.id, group: 'breakfast'});
  f.call(T('biometrics.update'), {reading_id: fine.id, weight: 90, confirmed: true});
  // No weight in the 30 days before it, other measures and devices: no question.
  add(50, 'kg', {taken_at: '2026-10-01T08:00:00-07:00'});
  f.call(T('biometrics.add'), {kind: 'body_fat', unit: '%', value: 20}); f.call(T('biometrics.add'), {kind: 'body_fat', unit: '%', value: 40});
  f.event({...require('../../examples/events.json').find(e => e.operation.endsWith('biometrics.imported')), event_id: 'evt-far-weight', payload: {source: 'device', device_label: 'Scale', readings: [{reading_id: 'scale-1', kind: 'weight', taken_at: '2026-11-18T08:00:00-08:00', unit: 'kg', weight: 40}]}});
});

test('walk, second list: a notice writes HbA1c and LDL as they are written', () => {
  const f = fixture(), people = f.ctx.binding.people.filter(p => p.person_id !== f.data.owner_person_id);
  f.call(T('shares.invite'), {person_id: people[0].person_id, role: 'dietitian', scopes: ['biometrics'], biometric_kinds: ['hba1c', 'ldl_cholesterol', 'blood_pressure'], from: '2026-11-01', expires_on: '2027-02-01'});
  const text = JSON.stringify(f.call(T('notices.outbound')));
  assert.match(text, /HbA1c, LDL cholesterol and blood pressure readings/);
});

test('walk N7: plain words find the plain food first', () => {      // of 121 words
  assert.deepEqual(wrongWords(scope.all ? null : ['raw potato', 'flour', 'soy milk', 'french fries', 'lemonade', 'skim milk', 'pizza', 'chocolate milk', 'fried chicken', 'sugar']), []);
});

test('walk, second list: no short name is cut off in the middle of a phrase', () => {
  const list = catalog().foodList, named = source => list.find(x => x.source_name === source).name;
  assert.equal(named("Bookbinder's Traditional Tartar Sauce in 9.5 ounce"), "Bookbinder's, Traditional Tartar Sauce");
  assert.doesNotMatch(named('Orange juice, chilled, includes from concentrate, with added calcium and vitamins A, D, E'), /concentrate, D, E/);
  const cut = x => !x.id.startsWith('rst-') && /,\s*$|, [A-K]\d{0,2}(,|$)|\b(with|and|or|of|the|for|from)$/i.test(x.name) && !/(added|vitamins)[^,]*(, [^,]+)*, [A-K]\d{0,2}$/.test(x.name) || (/\bin$/.test(x.name) && !/\d in$|(drive|walk|mix)[- ]in$/i.test(x.name));
  assert.deepEqual(list.filter(cut).map(x => x.name), []);
});

// ==== The third walk (2027-01-01) ====
test('walk N10: a count word after the food is its measure, whatever follows it, and the three ways to write it are one line', () => {
  const f = fixture(), read = lines => f.call(T('recipes.import'), {text: 'Ingredients:\n' + lines.join('\n')}).items;
  // [the food, its count word, the same for several, how it is cut, the food's name, whether it has a portion for it]
  const rows = [['garlic', 'clove', 'cloves', 'minced', /^Garlic, raw$/, true], ['garlic', 'clove', 'cloves', 'finely chopped', /^Garlic, raw$/, true], ['garlic', 'head', 'heads', 'halved', /^Garlic, raw$/, false], ['celery', 'rib', 'ribs', 'diced', /^Celery, raw$/, true], ['celery', 'stalk', 'stalks', 'chopped', /^Celery, raw$/, true],
    ['celery', 'stick', 'sticks', 'chopped', /^Celery, raw$/, false], ['cabbage', 'head', 'heads', 'shredded', /^Cabbage, raw$/, true], ['cauliflower', 'head', 'heads', 'chopped', /^Cauliflower, raw$/, true], ['romaine lettuce', 'head', 'heads', 'shredded', /^Romaine lettuce, raw$/, true], ['corn', 'ear', 'ears', 'shucked', /^Corn, raw$/, true],
    ['basil', 'leaf', 'leaves', 'torn', /^Basil, fresh$/, true], ['lettuce', 'leaf', 'leaves', 'torn', /^Lettuce, raw$/, true], ['cabbage', 'leaf', 'leaves', 'rinsed', /^Cabbage, raw$/, true], ['spinach', 'leaf', 'leaves', 'chopped', /^Spinach, raw$/, true], ['sage', 'leaf', 'leaves', 'chopped', /^Sage/, false],
    ['butter', 'stick', 'sticks', 'softened', /^Butter, salted$/, true], ['cinnamon', 'stick', 'sticks', 'broken', /^Cinnamon/, false], ['sausage', 'link', 'links', 'sliced', /^Sausage/, true], ['Italian sausage', 'link', 'links', 'grilled', /^Italian sausage/, true], ['bacon', 'strip', 'strips', 'crumbled', /^Bacon, cooked$/, false],
    ['bacon', 'slice', 'slices', 'crumbled', /^Bacon, cooked$/, true], ['bread', 'slice', 'slices', 'cubed', /^White bread$/, true], ['parsley', 'sprig', 'sprigs', 'chopped', /^Parsley, fresh$/, true], ['kale', 'bunch', 'bunches', 'chopped', /^Kale, raw$/, false], ['salmon', 'fillet', 'fillets', 'grilled', /^Salmon.*grilled/, true]];
  for (const [food, unit, units, cut, name, measured] of scope.few(rows, x => ['garlic', 'butter', 'basil', 'corn', 'cinnamon', 'Italian sausage'].includes(x[0]))) for (const [n, word] of [[1, unit], [4, units]]) {
    const lines = [n + ' ' + word + ' ' + food + ', ' + cut, n + ' ' + food + ' ' + word + ', ' + cut, n + ' ' + word + ' of ' + food + ' (' + cut + ')', n + ' ' + food + ' ' + word + ' ' + cut, n + ' ' + food + ' ' + word + ' - ' + cut], found = read(lines);
    found.forEach((x, i) => {
      assert.match(x.food ? x.food.name : 'nothing', name, lines[i]);
      assert.equal(x.amount !== null, measured, lines[i] + ' has an amount');
      assert.deepEqual([x.food.id, x.amount, x.unit], [found[0].food.id, found[0].amount, found[0].unit], lines[i] + ' is ' + lines[0]);
    });
  }
  // The word belongs to the food where a food is called so, and is the food where the line names no other.
  const own = [['4 fish sticks', /^Fish stick/], ['4 fish sticks, baked', /^Fish stick/], ['8 grape leaves, rinsed', /^Grape leaves, raw$/], ['2 bay leaves, crumbled', /^Bay leaf$/], ['4 mozzarella sticks, fried', /^Mozzarella sticks/], ['4 pork ribs, trimmed', /^Pork.*\bribs\b/], ['4 beef short ribs, trimmed', /^Beef.*short ribs.*raw$/],
    ['2 rib eye steaks, grilled', /^Beef.*\brib ?eye\b.*grilled/], ['2 strip steaks, trimmed', /^Beef.*\bstrip\b/], ['4 cube steaks', /^Beef.*\bcube\b/], ['4 whole cloves, crushed', /^Cloves, ground$/], ['6 whole cloves', /^Cloves, ground$/], ['5 cloves', /^Cloves, ground$/]];
  read(own.map(x => x[0])).forEach((x, i) => assert.match(x.food ? x.food.name : 'nothing', own[i][1], own[i][0]));
});

test('walk N10: a can or a tin holds the canned food where there is one', () => {
  const f = fixture(), read = lines => f.call(T('recipes.import'), {text: 'Ingredients:\n' + lines.join('\n')}).items;
  const milk = read(['1 can (13.5 oz) coconut milk', '1 (13.5 oz) can coconut milk', '1 can coconut milk (13.5 oz)', '1 tin (383 g) coconut milk', '1 can (13.5 oz) unsweetened coconut milk, shaken', '13.5 oz canned coconut milk']);
  for (const x of milk) assert.ok(/^Coconut milk, canned/.test(x.food.name) && x.energy > 700 && x.energy < 800, x.line + ' became ' + x.food.name + ', ' + x.energy + ' kcal');
  // What is sold in cans and has no canned food of its own stays what it is.
  const rows = [['1 (15 oz) can tomato sauce', /^Tomato sauce/], ['1 (15 oz) can black beans, drained', /^Black beans.*canned/], ['1 (15 oz) can corn', /^Corn.*canned/], ['1 (14 oz) can sweetened condensed milk', /condensed/i], ['1 (12 oz) can beer', /^Beer/], ['1 (6 oz) can tomato paste', /^Tomato paste/]];
  read(rows.map(x => x[0])).forEach((x, i) => assert.match(x.food.name, rows[i][1], rows[i][0]));
  assert.doesNotMatch(read(['1 cup coconut milk'])[0].food.name, /canned/, 'without a can nothing says so');
});

test('walk N11: the week on the Dashboard lists what the report of the same days has above and below', t => {
  const week = account('walt-jorgensen').call(T('dashboard.get')).week, sodium = one(week.over, 'sodium');
  assert.deepEqual([sodium && Math.round(sodium.percent), sodium.limit], [113, 1700], 'an average above the limit, over on three days of seven');
  const all = scope.few(users, u => ['chicago-deshawn-harris', 'san-diego-zahra-warsame', 'houston-marisol-garza', 'san-diego-fernando-cota'].includes(u.id)).map(u => sameWeek(u.id)).filter(Boolean);
  const count = key => all.reduce((a, x) => a + x[key], 0);
  t.diagnostic(all.length + ' people with food in the week, ' + count('over') + ' nutrients above, ' + count('under') + ' below');
  assert.ok(all.length >= (scope.all ? 50 : 4) && count('over') >= (scope.all ? 50 : 3) && count('under') >= 20);
});

test('walk N11: a limit of nothing is above its maximum with the first gram', () => {
  const f = account(MAYA);
  f.call(T('targets.set'), {effective_from: '2026-11-11', nutrients: {alcohol: {maximum: 0}, caffeine: {maximum: 0}}});
  const {week} = f.call(T('dashboard.get')), s = f.call(T('reports.summary'), {from: week.from, to: week.to, nutrients: ['alcohol', 'caffeine']});
  for (const n of s.nutrients) if (n.shown) assert.equal(!!one(week.over, n.nutrient), n.average > 0, n.name);
  sameWeek(f);
});

test('walk 8: cherry and plum tomatoes are raw tomatoes, by the cherry and by the plum tomato', () => {
  const f = fixture(), first = query => f.call(T('foods.search'), {query, limit: 2}).items;
  for (const query of ['cherry tomatoes', 'Cherry tomato', 'plum tomatoes']) {
    const [item, next] = first(query), {portions} = f.call(T('foods.get'), {food_id: item.id}).food;
    assert.equal(item.name, 'Tomatoes, raw', query);
    assert.ok(portions.some(p => /cherry/.test(p.unit || p.label || p.name)) && portions.some(p => /plum/.test(p.unit || p.label || p.name)), 'its portions: ' + JSON.stringify(portions).slice(0, 200));
    assert.notEqual(next.id, item.id);
  }
  assert.match(first('roma tomatoes')[0].name, /roma/i);
});
