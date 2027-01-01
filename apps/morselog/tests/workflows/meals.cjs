'use strict';
// Workflow 8: recipes (create, edit, archive, import), saved meals, repeating items, favourites, suggestions and rankings.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, refuses, schemaRefuses, catalog, food, per100, close, entriesOf} = require('./util.cjs');
const scope = require('./scope.cjs');

const GRANOLA = 'cf-0001', SOUP = 'cf-0002', OATS = 'rcp-0001', BANANA = 'fdc-173944', TODAY = '2026-11-18', DAY = '2026-11-16';
const g = (food_id, amount = 100, extra = {}) => ({food_id, amount, unit: 'g', ...extra});
const bowl = (extra = {}) => ({name: 'Banana granola bowl', servings: 2, ingredients: [g(BANANA, 240), g(GRANOLA, 60)], ...extra});

// ---- recipes ----
test('meals: a new recipe pins its ingredients, adds them up and logs by its named serving', () => {
  const f = fixture();
  const {recipe} = f.call(T('recipes.create'), bowl({serving_name: 'bowl', note: 'Slice the banana last.'}));
  assert.deepEqual([recipe.id, recipe.version, recipe.name, recipe.servings, recipe.note], ['rcp-0002', 1, 'Banana granola bowl', 2, 'Slice the banana last.']);
  assert.deepEqual(recipe.ingredients.map(i => [i.food.id, i.food.version, i.grams]), [[BANANA, 1, 240], [GRANOLA, 2, 60]], 'the latest versions are pinned');
  assert.deepEqual([recipe.serving.label, recipe.serving.grams, recipe.total_grams], ['bowl', 150, 300]);
  const granola = f.data.custom_foods[0].versions[1].nutrients;
  close(recipe.per_serving.energy, (2.4 * per100(BANANA, 'energy') + 0.6 * granola.energy) / 2);
  assert.ok(recipe.ingredients[0].portions.length, 'each ingredient names the portions it can be measured in');
  const entry = f.call(T('entries.add'), {date: TODAY, meal: 'breakfast', food_id: recipe.id, amount: 1, unit: 'bowl'}).entry;
  close(entry.energy, recipe.per_serving.energy);
  assert.deepEqual(f.call(T('foods.search'), {query: 'banana granola bowl'}).items.map(i => i.id), [recipe.id]);
  // The same foods without saving give the same totals.
  const tried = f.call(T('foods.totals'), {items: bowl().ingredients});
  close(tried.nutrients.energy, recipe.per_serving.energy * 2);
  assert.deepEqual([tried.total_grams, tried.items.length, tried.missing.energy], [300, 2, 0]);
});

test('meals: editing a recipe appends a version; logged days keep theirs; order, name, servings and note change', () => {
  const f = fixture();
  const v1 = f.call(T('recipes.create'), bowl({note: 'First try.'})).recipe;
  const logged = f.call(T('entries.add'), {date: TODAY, meal: 'breakfast', food_id: v1.id, amount: 1, unit: 'serving'}).entry;
  f.advance('2026-11-18T10:00:00-08:00');
  const v2 = f.call(T('recipes.update'), {recipe_id: v1.id, ingredients: [g(GRANOLA, 90), g(BANANA, 240)], serving_name: 'bowl'}).recipe;
  assert.deepEqual([v2.version, v2.latest_version, v2.servings, v2.note, v2.serving.label], [2, 2, 2, 'First try.', 'bowl'], 'what is not given stays');
  assert.deepEqual(v2.ingredients.map(i => i.food.id), [GRANOLA, BANANA], 'the order given is kept');
  const v3 = f.call(T('recipes.update'), {recipe_id: v1.id, servings: 3, note: '', serving_name: 'serving', name: 'Granola bowl'}).recipe;
  assert.deepEqual([v3.version, v3.name, v3.note, v3.serving.label, v3.serving.grams], [3, 'Granola bowl', '', 'serving', 110]);
  assert.deepEqual(v3.versions.map(v => [v.version, v.name, v.servings]), [[1, 'Banana granola bowl', 2], [2, 'Banana granola bowl', 2], [3, 'Granola bowl', 3]]);
  assert.deepEqual(f.call(T('recipes.get'), {recipe_id: v1.id, version: 1}).recipe.per_serving, v1.per_serving, 'version 1 is unchanged');
  const again = entriesOf(f.call(T('diary.get'), {date: TODAY})).find(e => e.id === logged.id);
  assert.deepEqual([again.food.version, again.energy], [1, logged.energy]);
  assert.equal(f.call(T('recipes.list')).recipes[0].id, v1.id, 'the latest change is first');
});

test('meals: other serving sizes of a recipe are units to log it by; they carry over until they are replaced', () => {
  const f = fixture(), sizes = [{label: 'cup', grams: 120}, {label: 'jar', grams: 300}];
  const {recipe} = f.call(T('recipes.create'), bowl({sizes}));
  assert.deepEqual(recipe.sizes, sizes);
  const log = (unit, amount = 1) => f.call(T('entries.add'), {date: TODAY, meal: 'breakfast', food_id: recipe.id, amount, unit}).entry;
  close(log('cup').energy, recipe.per_serving.energy * 120 / 150);
  close(log('jar').energy, recipe.per_serving.energy * 2);
  assert.deepEqual(f.call(T('recipes.update'), {recipe_id: recipe.id, note: 'Keeps two days.'}).recipe.sizes, sizes, 'what is not given stays');
  assert.deepEqual(f.call(T('recipes.update'), {recipe_id: recipe.id, sizes: []}).recipe.sizes, []);
  refuses(f, () => log('cup'), 'no_conversion');
  for (const [bad, code] of [[[{label: 'g', grams: 5}], 'invalid_arguments'], [[{label: ' Serving ', grams: 5}], 'invalid_arguments'], [[{label: 'cup', grams: 5}, {label: 'CUP', grams: 6}], 'invalid_arguments'], [[{label: 'cup', grams: 0}], 'invalid_amount']])
    refuses(f, () => f.call(T('recipes.update'), {recipe_id: recipe.id, sizes: bad}), code);
});

test('meals: a recipe may use recipes, but one that reaches itself is recipe_cycle', () => {
  const f = fixture();
  const inner = f.call(T('recipes.create'), bowl()).recipe;
  const outer = f.call(T('recipes.create'), {name: 'Brunch plate', servings: 1, ingredients: [{food_id: inner.id, amount: 1, unit: 'serving'}, g(SOUP)]}).recipe;
  close(outer.ingredients[0].energy, inner.per_serving.energy);
  // A nutrient only some ingredients of the inner recipe report still counts in the outer one, and is marked as a gap.
  assert.ok(inner.missing.vitamin_c > 0 && inner.per_serving.vitamin_c > 0);
  assert.ok(outer.per_serving.vitamin_c >= inner.per_serving.vitamin_c && outer.missing.vitamin_c > 0);
  close(f.call(T('foods.totals'), {items: [{food_id: inner.id, amount: 1, unit: 'serving'}]}).nutrients.vitamin_c, inner.per_serving.vitamin_c);
  const third = f.call(T('recipes.create'), {name: 'Party tray', servings: 4, ingredients: [{food_id: outer.id, amount: 4, unit: 'serving'}]}).recipe;
  refuses(f, () => f.call(T('recipes.update'), {recipe_id: inner.id, ingredients: [g(inner.id)]}), 'recipe_cycle');
  refuses(f, () => f.call(T('recipes.update'), {recipe_id: inner.id, ingredients: [g(BANANA), g(outer.id)]}), 'recipe_cycle');
  refuses(f, () => f.call(T('recipes.update'), {recipe_id: inner.id, ingredients: [g(third.id)]}), 'recipe_cycle');
  // A seed with such a loop is refused as well.
  const seed = f.data;
  seed.recipes.find(x => x.id === inner.id).versions.push({version: 2, name: 'Loop', servings: 1, created_at: '2026-11-18T09:00:00-08:00',
    ingredients: [{food: {id: outer.id, version: 1}, amount: 1, unit: 'g'}]});
  assert.throws(() => fixture({seed}), e => e.code === 'invalid_seed');
});

test('meals: recipe fields are checked, and an archived recipe or food cannot be added', () => {
  const f = fixture(), create = extra => f.call(T('recipes.create'), bowl(extra));
  refuses(f, () => create({servings: 0}), 'invalid_amount');
  refuses(f, () => create({servings: 1001}), 'invalid_amount');
  refuses(f, () => create({servings: 0.003}), 'invalid_amount');      // one serving would weigh 333 times the recipe
  refuses(f, () => create({name: '   '}), 'invalid_arguments');
  refuses(f, () => create({serving_name: 'oz'}), 'invalid_arguments');
  refuses(f, () => create({ingredients: [g('fdc-0')]}), 'not_found');
  refuses(f, () => create({ingredients: [g(BANANA, 0)]}), 'invalid_amount');
  refuses(f, () => create({ingredients: [{food_id: BANANA, amount: 1, unit: 'bathtub'}]}), 'no_conversion');
  schemaRefuses(f, T('recipes.create'), bowl({ingredients: []}));
  const {recipe} = create();
  refuses(f, () => create({name: '  banana GRANOLA bowl '}), 'duplicate_name');
  refuses(f, () => f.call(T('recipes.update'), {recipe_id: recipe.id}), 'invalid_arguments');
  refuses(f, () => f.call(T('recipes.update'), {recipe_id: 'rcp-0404', name: 'x'}), 'not_found');
  refuses(f, () => f.call(T('recipes.update'), {recipe_id: GRANOLA, name: 'x'}), 'not_found');
  // A list keeps an archived food it already holds; a new one is refused.
  f.call(T('foods.archive_custom'), {food_id: GRANOLA});
  refuses(f, () => create({name: 'Another bowl'}), 'archived_food');
  assert.equal(f.call(T('recipes.update'), {recipe_id: recipe.id, ingredients: [g(GRANOLA, 30), g(BANANA)]}).recipe.version, 2);
  // Archiving: not listed, logged, edited or added any more; still readable, and its name is free again.
  f.call(T('recipes.archive'), {recipe_id: recipe.id});
  assert.ok(!f.call(T('recipes.list')).recipes.some(x => x.id === recipe.id));
  assert.equal(f.call(T('recipes.get'), {recipe_id: recipe.id}).recipe.status, 'archived');
  refuses(f, () => f.call(T('recipes.archive'), {recipe_id: recipe.id}), 'archived_food');
  refuses(f, () => f.call(T('recipes.update'), {recipe_id: recipe.id, name: 'x'}), 'archived_food');
  refuses(f, () => f.call(T('entries.add'), {date: TODAY, meal: 'lunch', food_id: recipe.id, amount: 1, unit: 'serving'}), 'archived_food');
  assert.equal(create({ingredients: [g(BANANA)]}).recipe.id, 'rcp-0003');
  assert.equal(create({name: 'Half a serving', servings: 0.5, ingredients: [g(BANANA)]}).recipe.serving.grams, 200, 'a fraction is fine');
});

test('meals: recipes.import reads a pasted recipe, converts amounts through the food’s own portions and says what it could not match', () => {
  const f = fixture(), before = f.data;
  const text = ['Weeknight Chili', 'Serves 6', '', 'Ingredients:', '1 lb ground beef', '• 1 large onion, diced', '2 (15 oz) cans black beans, drained', '1 1/2 cups low-sodium chicken broth',
    '½ tsp salt', '2 Tbsp. olive oil', '3 eggs', '1 cup homemade maple granola', 'salt to taste', '2 cups unobtainium shavings', 'Directions', '1. Brown the beef for 10 minutes.', '2 cups of patience'].join('\n');
  const out = f.call(T('recipes.import'), {text});
  assert.deepEqual([out.name, out.servings, out.items.length], ['Weeknight Chili', 6, 10], 'the directions are not ingredients');
  assert.deepEqual(out.left_out, ['Brown the beef for 10 minutes.', '2 cups of patience']);
  const item = start => out.items.find(i => i.line.includes(start));
  const is = (start, re) => assert.match(item(start).food.name, re);
  is('ground beef', /beef.*ground/i); is('onion', /onion.*raw/i); is('black beans', /beans, black|black beans/i); is('chicken broth', /chicken broth.*(low|reduced) sodium/i);
  is('salt', /^salt/i); is('olive oil', /olive/i); is('eggs', /^egg, whole/i);
  assert.deepEqual([item('ground beef').amount, item('ground beef').unit], [1, 'lb']);
  assert.deepEqual([item('black beans').amount, item('black beans').unit], [30, 'oz'], 'two cans of 15 oz');
  assert.deepEqual([item('maple granola').food.id, item('maple granola').amount, item('maple granola').unit], [GRANOLA, 2, '1/2 cup'], 'her own food with that name comes first');
  // Volumes go through a volume portion of that food: 2 tablespoons weigh twice its own tablespoon.
  const oil = catalog().foods.get(item('olive oil').food.id), spoon = oil.portions.find(p => /^(tbsp|tablespoon)/.test(p.label));
  close(item('olive oil').grams, 2 * spoon.grams, 1e-3);
  for (const i of out.items) if (i.food && i.amount !== null) assert.ok(i.grams > 0 && i.energy !== null, i.line);
  const unmatched = out.items.filter(i => i.food === null || i.amount === null).map(i => i.line);
  assert.deepEqual(out.unmatched.map(x => x.line), unmatched, 'every line without a food or an amount is listed, with a reason');
  assert.ok(unmatched.includes('salt to taste') && unmatched.includes('2 cups unobtainium shavings'));
  assert.deepEqual([item('unobtainium').food, item('unobtainium').alternatives], [null, []]);
  assert.equal(item('to taste').amount, null, 'no amount is made up');
  assert.ok(item('onion').alternatives.length >= 1 && item('onion').alternatives.length <= 5);
  assert.deepEqual(f.data, before, 'importing saves nothing');
  // What matched can be saved as it is.
  const ingredients = out.items.filter(i => i.amount !== null).map(i => ({food_id: i.food.id, food_version: i.food.version, amount: i.amount, unit: i.unit}));
  assert.equal(f.call(T('recipes.create'), {name: out.name, servings: out.servings, ingredients}).recipe.ingredients.length, ingredients.length);
  refuses(f, () => f.call(T('recipes.import'), {text: 'Just a title'}), 'invalid_arguments');
  schemaRefuses(f, T('recipes.import'), {text: ''});
});

test('meals: import tells cooking steps from ingredients without a heading, and hands them back', () => {
  const f = fixture(), read = lines => { const {items, left_out} = f.call(T('recipes.import'), {text: ['Bake sale brownies', ...lines].join('\n')}); return [items.map(i => i.line), left_out]; };
  const foods = ['1 cup butter', 'brown sugar', 'Cooking spray', 'Toast, for serving', 'Roast beef', 'Peel of 1 orange', 'To serve: lime wedges', 'Freshly ground black pepper, to taste', '1 lemon', 'salt to taste'];
  const steps = ['Simmer for 30 minutes until thick.', 'In a bowl, mix the butter and sugar.', 'Brown the butter in 2 batches', '10 minutes before serving, add the lemon.', 'Season to taste'];
  assert.deepEqual(read([...foods, ...steps]), [foods, steps], 'a step is not an ingredient, and food words that are also verbs still are');
  assert.deepEqual(read(['1. 2 cups rice', '2. Salt', '3. Boil the rice.']), [['2 cups rice', 'Salt'], ['Boil the rice.']], 'a numbered list may hold either');
  assert.deepEqual(read(['2 cups rice', 'Rinse the rice.', 'For the frosting:', 'vanilla']), [['2 cups rice', 'vanilla'], ['Rinse the rice.']], 'a new part starts with ingredients again');
  assert.deepEqual(read(['2 cups rice', 'Step 1: Boil the rice', '2 cups of patience']), [['2 cups rice'], ['Step 1: Boil the rice', '2 cups of patience']]);
  assert.equal(f.call(T('recipes.import'), {text: '1 cup rice\nsalt to taste'}).name, null, 'a line after the first ingredient is not the name');
  // A plain word means the usual kind, and a dish with a second food is not the plain food.
  const plain = f.call(T('recipes.import'), {text: '1 cup flour\n2 cups rice\n4 slices bread\n1 cup greek yogurt'}).items.map(i => i.food.name);
  assert.match(plain[0], /^Wheat flour/);
  assert.match(plain[1], /^White rice(?!.*with corn)/);
  assert.match(plain[2], /^White bread/);
  assert.match(plain[3], /^Greek yogurt, .*plain/);
});

// tests/workflows/ingredient-lines*.txt: common recipe lines, each with the food it means. Returns the lines that came out wrong.
function wrongLines(t, file) {
  const rows = require('node:fs').readFileSync(require('node:path').join(__dirname, file), 'utf8').split('\n').filter(l => l && !l.startsWith('#')).map(l => {
    const [line, must, not] = l.split(' | ');
    return {line: line.replace(/^~ /, ''), free: line.startsWith('~'), must: new RegExp(must.trim(), 'i'), not: not ? new RegExp(not.trim(), 'i') : null};
  });
  const all = rows.length;
  rows.splice(0, all, ...scope.few(rows, 3));
  const f = fixture(), wrong = [];
  for (let i = 0; i < rows.length; i += 80) {
    const part = rows.slice(i, i + 80), {items} = f.call(T('recipes.import'), {text: ['Ingredients:', ...part.map(x => x.line)].join('\n')});
    assert.equal(items.length, part.length);
    part.forEach((x, k) => {
      const {food, amount} = items[k];
      if (!food || !x.must.test(food.name) || (x.not && x.not.test(food.name)) || (!x.free && amount === null)) wrong.push([x.line, food && food.name, amount]);
    });
  }
  t.diagnostic(rows.length - wrong.length + ' of ' + rows.length + ' lines');
  assert.ok(all >= 120 && rows.length >= (scope.all ? 120 : 40));
  return wrong;
}
test('meals: import finds the food that a common ingredient line means, with an amount', t => assert.deepEqual(wrongLines(t, 'ingredient-lines.txt'), []));
test('meals: import on the third list: what is left has the right food and no portion for the amount, or a near one', t => {
  const wrong = wrongLines(t, 'ingredient-lines-3.txt'), known = [['1/4 cup grated Romano cheese', 'Romano cheese', null], ['1 head broccoli', 'Broccoli, raw', null], ['2 parsnips, peeled and chopped', 'Parsnips, raw', null], ['4 Roma tomatoes, diced', 'Tomato, roma', null],
    ['1 cup steel-cut oats', 'Oats, whole grain, steel cut', null], ['1 cup almond flour', 'Almond flour', null], ['1 sheet puff pastry', 'Pastry, puff', null], ['6 slices sourdough bread', 'Bread, French or Vienna', 6]];
  assert.deepEqual(wrong, scope.all ? known : known.filter(x => wrong.some(y => y[0] === x[0])));
});

test('meals: import and Search Foods agree on the first plain match', () => {
  const f = fixture(), wrong = [];
  // Of what the search lists, the first food that can be measured by the cup. (A dry grain is the exception: a recipe
  // measures quinoa dry, the diary logs it cooked.)
  const cup = food => food.portions.some(p => /^(serving )?([\d./]+ )?(cup|tbsp|tablespoon|tsp|teaspoon|fl oz|quart|pint)\b/i.test(p.label));
  for (const w of scope.few(['tomato sauce', 'tomato paste', 'soy sauce', 'barbecue sauce', 'ketchup', 'salsa', 'olive oil', 'canola oil', 'sesame oil', 'butter', 'honey', 'maple syrup', 'molasses', 'cornstarch', 'brown sugar', 'sour cream', 'cream cheese', 'buttermilk',
    'cottage cheese', 'peanut butter', 'mayonnaise', 'applesauce', 'orange juice', 'lemon juice', 'apple juice', 'black beans', 'chickpeas', 'blueberries', 'strawberries', 'raspberries', 'pineapple', 'mango', 'broccoli', 'cauliflower', 'spinach', 'kale', 'zucchini',
    'cucumber', 'carrots', 'onion', 'mushrooms', 'green beans', 'asparagus', 'eggplant', 'cabbage', 'walnuts', 'pecans', 'almonds', 'raisins', 'hummus', 'chicken broth', 'vegetable broth', 'milk', 'cocoa powder', 'garlic', 'celery', 'avocado', 'cherries', 'grapes',
    'watermelon', 'cantaloupe', 'tofu', 'granola'], 4)) {
    const [item] = f.call(T('recipes.import'), {text: 'Ingredients:\n1 cup ' + w}).items, listed = f.call(T('foods.search'), {query: w, source: 'common', limit: 8}).items;
    const first = listed.find(i => cup(catalog().foods.get(i.id)));
    if (!item.food || !first || item.food.id !== first.id) wrong.push([w, item.food && item.food.name, first && first.name]);
  }
  assert.deepEqual(wrong, []);
});

test('meals: import reads the usual ways to write an amount', () => {
  const {parseLine} = require('../../src/recipe-import.cjs');
  const p = line => { const x = parseLine(line); return [x.quantity, x.unit && Object.values(x.unit)[0], x.text]; };
  assert.deepEqual(p('1 1/2 cups cooked brown rice'), [1.5, 'cup', 'cooked brown rice']);
  assert.deepEqual(p('- 1½ tsp. vanilla extract'), [1.5, 'tsp', 'vanilla extract']);
  assert.deepEqual(p('200ml almond milk'), [200, 'ml', 'almond milk']);
  assert.deepEqual(p('1 T maple syrup'), [1, 'tbsp', 'maple syrup']);
  assert.deepEqual(p('1 t salt'), [1, 'tsp', 'salt']);
  assert.deepEqual(p('3. 2 cups flour'), [2, 'cup', 'flour'], 'a list number is not an amount');
  assert.deepEqual(p('8 fl oz milk'), [8, 'fl oz', 'milk']);
  assert.deepEqual(p('a dozen eggs'), [12, null, 'eggs']);
  assert.deepEqual(p('4 salmon fillets, skin on'), [4, 'fillet', 'salmon']);
  assert.deepEqual(p('pinch of salt'), [1, 'pinch', 'salt']);
  assert.deepEqual(p('fresh basil'), [null, null, 'fresh basil']);
  assert.deepEqual(parseLine('1 (13.5 oz) can coconut milk').each, {quantity: 13.5, mass: 'oz'});
  assert.match(parseLine('2-3 bananas').note, /range/);
});

// ---- saved meals ----
test('meals: a saved meal comes from items or from a diary meal, logs each food, and scales with times', () => {
  const f = fixture();
  const {meal} = f.call(T('meals.save'), {name: 'Usual breakfast', items: [{food_id: BANANA, amount: 1, unit: 'medium (7" to 7-7/8" long)'}, g(GRANOLA, 60)]});
  assert.deepEqual([meal.id, meal.status, meal.item_count, meal.rev, meal.items.length], ['meal-0001', 'active', 2, 1, 2]);
  close(meal.energy, meal.items.reduce((s, i) => s + i.energy, 0));
  close(meal.nutrients.protein, meal.macros.protein);
  const out = f.call(T('meals.log'), {meal_id: meal.id, date: TODAY, meal: 'breakfast', times: 0.5});
  assert.deepEqual(out.entries.map(e => [e.food.id, e.amount, e.meal]), [[BANANA, 0.5, 'breakfast'], [GRANOLA, 30, 'breakfast']]);
  // From the diary: the live entries of that meal, with their versions.
  const lunch = f.call(T('diary.get'), {date: DAY}).meals.lunch;
  const copied = f.call(T('meals.save'), {name: 'Monday lunch', from_date: DAY, from_meal: 'lunch'}).meal;
  assert.deepEqual(copied.items.map(i => [i.food.id, i.food.version, i.amount, i.unit]), lunch.map(e => [e.food.id, e.food.version, e.amount, e.unit]));
  assert.deepEqual(f.call(T('meals.list')).meals.map(m => m.name), ['Monday lunch', 'Usual breakfast'], 'ties in time go by name');
  assert.deepEqual(f.call(T('meals.list'), {query: 'breakfasts'}).meals.map(m => m.name), ['Usual breakfast']);
});

test('meals: changing or archiving a saved meal leaves the diary alone; refusals change nothing', () => {
  const f = fixture();
  const {meal} = f.call(T('meals.save'), {name: 'Usual breakfast', items: [g(BANANA), g(SOUP)]});
  f.call(T('meals.log'), {meal_id: meal.id, date: TODAY, meal: 'lunch'});
  const day = f.call(T('diary.get'), {date: TODAY}).meals;
  f.advance('2026-11-18T10:00:00-08:00');
  const changed = f.call(T('meals.update'), {meal_id: meal.id, name: 'Soup and fruit', items: [g(SOUP, 350)]}).meal;
  assert.deepEqual([changed.name, changed.item_count, changed.rev, changed.updated_at], ['Soup and fruit', 1, 2, '2026-11-18T10:00:00-08:00']);
  assert.deepEqual(f.call(T('diary.get'), {date: TODAY}).meals, day);
  const save = args => f.call(T('meals.save'), {name: 'Other', ...args});
  refuses(f, () => save({}), 'invalid_arguments');
  refuses(f, () => save({items: [g(BANANA)], from_date: DAY, from_meal: 'lunch'}), 'invalid_arguments');
  refuses(f, () => save({from_date: DAY}), 'invalid_arguments');
  refuses(f, () => save({from_date: '2026-10-01', from_meal: 'lunch'}), 'not_found');
  refuses(f, () => save({name: 'SOUP and fruit', items: [g(BANANA)]}), 'duplicate_name');
  refuses(f, () => f.call(T('meals.update'), {meal_id: meal.id}), 'invalid_arguments');
  refuses(f, () => f.call(T('meals.get'), {meal_id: 'meal-0404'}), 'not_found');
  refuses(f, () => f.call(T('meals.log'), {meal_id: meal.id, date: TODAY, meal: 'lunch', times: 0}), 'invalid_amount');
  refuses(f, () => f.call(T('meals.log'), {meal_id: meal.id, date: '2026-11-14', meal: 'lunch'}), 'day_completed');
  // A food archived since then cannot be logged, and nothing of the meal is logged either.
  f.call(T('foods.archive_custom'), {food_id: SOUP});
  refuses(f, () => f.call(T('meals.log'), {meal_id: meal.id, date: TODAY, meal: 'lunch'}), 'archived_food');
  f.call(T('meals.archive'), {meal_id: meal.id});
  assert.deepEqual(f.call(T('meals.list')).meals, []);
  assert.equal(f.call(T('meals.list'), {include_archived: true}).meals[0].status, 'archived');
  refuses(f, () => f.call(T('meals.log'), {meal_id: meal.id, date: TODAY, meal: 'lunch'}), 'invalid_state');
  refuses(f, () => f.call(T('meals.archive'), {meal_id: meal.id}), 'invalid_state');
});

// ---- repeating items ----
test('meals: a repeating item is due on its weekdays, logs once, and shows as due again when its entry is deleted', () => {
  const f = fixture(), save = args => f.call(T('repeats.save'), args).repeat, list = args => f.call(T('repeats.list'), args).repeats;
  const daily = save({food_id: BANANA, amount: 120, unit: 'g', meal: 'breakfast'});
  assert.deepEqual([daily.id, daily.weekdays.length, daily.from, daily.to, daily.status, daily.due, daily.logged], ['rep-0001', 7, TODAY, null, 'active', true, false]);
  const soup = save({food_id: SOUP, amount: 1, unit: 'bowl', meal: 'lunch', weekdays: ['fri', 'mon'], from: '2026-11-16', to: '2026-11-30'});
  assert.deepEqual(soup.weekdays, ['mon', 'fri'], 'weekdays are kept in week order');
  const dueOn = date => list({date, only_due: true}).map(x => x.id);
  assert.deepEqual(dueOn('2026-11-16'), ['rep-0002'], 'Monday, before the daily item starts');
  assert.deepEqual(dueOn(TODAY), ['rep-0001'], 'Wednesday');
  assert.deepEqual(dueOn('2026-11-20'), ['rep-0001', 'rep-0002'], 'Friday');
  assert.deepEqual(dueOn('2026-12-04'), ['rep-0001'], 'after the last day');
  // The diary lists what is due and not logged yet.
  const waiting = date => require('../../src/meals.cjs').repeatsDue(f.data, date);
  assert.deepEqual(waiting('2026-11-20').map(x => [x.id, x.meal, x.amount, x.unit]), [['rep-0001', 'breakfast', 120, 'g'], ['rep-0002', 'lunch', 1, 'bowl']]);
  assert.deepEqual(Object.keys(waiting(TODAY)[0]), ['id', 'food', 'amount', 'unit', 'meal']);
  const {entries} = f.call(T('repeats.log'), {date: '2026-11-20'});
  assert.deepEqual(entries.map(e => [e.food.id, e.meal, e.date]), [[BANANA, 'breakfast', '2026-11-20'], [SOUP, 'lunch', '2026-11-20']]);
  assert.deepEqual(waiting('2026-11-20'), []);
  assert.ok(list({date: '2026-11-20'}).every(x => x.due && x.logged));
  refuses(f, () => f.call(T('repeats.log'), {date: '2026-11-20'}), 'invalid_state');
  f.call(T('entries.delete'), {entry_id: entries[1].id});
  assert.deepEqual(waiting('2026-11-20').map(x => x.id), ['rep-0002']);
  // One of several, and a food logged by hand counts too.
  f.call(T('entries.add'), {date: '2026-11-23', meal: 'breakfast', food_id: BANANA, amount: 1, unit: 'g'});
  assert.deepEqual(waiting('2026-11-23').map(x => x.id), ['rep-0002']);
  refuses(f, () => f.call(T('repeats.log'), {date: '2026-11-23', repeat_ids: ['rep-0001']}), 'invalid_state');
  assert.equal(f.call(T('repeats.log'), {date: '2026-11-23', repeat_ids: ['rep-0002']}).entries.length, 1);
});

test('meals: repeating items can be changed and stopped; bad fields are refused', () => {
  const f = fixture(), save = args => f.call(T('repeats.save'), args).repeat;
  const x = save({food_id: GRANOLA, amount: 1, unit: '1/2 cup', meal: 'breakfast', food_version: 2});
  const y = save({repeat_id: x.id, weekdays: ['sat', 'sun'], meal: 'snacks', to: '2026-12-31'});
  assert.deepEqual([y.id, y.rev, y.meal, y.weekdays, y.to, y.amount, y.food.version], [x.id, 2, 'snacks', ['sat', 'sun'], '2026-12-31', 1, 2]);
  assert.equal(save({repeat_id: x.id, to: null}).to, null, 'null removes the last day');
  refuses(f, () => save({repeat_id: x.id}), 'invalid_arguments');
  refuses(f, () => save({repeat_id: x.id, unit: 'bathtub'}), 'no_conversion');
  refuses(f, () => save({repeat_id: x.id, to: '2026-01-01'}), 'invalid_date_range');
  refuses(f, () => save({repeat_id: 'rep-0404', amount: 2}), 'not_found');
  refuses(f, () => save({food_id: BANANA, amount: 100, unit: 'g'}), 'invalid_arguments');
  refuses(f, () => save({food_id: BANANA, amount: 100, unit: 'g', meal: 'lunch', from: '2026-02-30'}), 'invalid_arguments');
  schemaRefuses(f, T('repeats.save'), {food_id: BANANA, amount: 100, unit: 'g', meal: 'lunch', weekdays: []});
  refuses(f, () => f.call(T('repeats.log'), {date: TODAY}), 'invalid_state');
  f.call(T('foods.archive_custom'), {food_id: GRANOLA});
  assert.deepEqual(require('../../src/meals.cjs').repeatsDue(f.data, '2026-11-21'), [], 'an archived food is not due to be logged');
  assert.equal(f.call(T('repeats.stop'), {repeat_id: x.id}).repeat.status, 'stopped');
  assert.deepEqual(f.call(T('repeats.list')).repeats, []);
  assert.equal(f.call(T('repeats.list'), {include_stopped: true}).repeats.length, 1);
  refuses(f, () => f.call(T('repeats.stop'), {repeat_id: x.id}), 'invalid_state');
  refuses(f, () => save({repeat_id: x.id, amount: 2}), 'invalid_state');
});

// ---- favourites ----
test('meals: favourites are marked once, listed latest first, and removed again', () => {
  const f = fixture(), set = (food_id, favorite) => f.call(T('favorites.set'), {food_id, favorite});
  assert.equal(set(BANANA, true).favorites, 1);
  assert.equal(set(OATS, true).favorites, 2);
  assert.equal(set(BANANA, true).favorites, 2, 'marking twice changes nothing');
  assert.deepEqual(f.call(T('foods.search'), {source: 'favorites'}).items.map(i => [i.id, i.favorite]), [[OATS, true], [BANANA, true]]);
  assert.deepEqual(f.call(T('foods.search'), {source: 'favorites', query: 'banana'}).items.map(i => i.id), [BANANA]);
  assert.equal(f.call(T('foods.search'), {query: 'bananas raw', source: 'common'}).items.find(i => i.id === BANANA).favorite, true);
  assert.equal(set(BANANA, false).favorites, 1);
  assert.equal(set(BANANA, false).favorites, 1);
  refuses(f, () => set('fdc-0', true), 'not_found');
  refuses(f, () => set('fdc-0', false), 'not_found');
  f.call(T('foods.archive_custom'), {food_id: SOUP});
  refuses(f, () => set(SOUP, true), 'archived_food');
});

// ---- suggestions and rankings ----
test('meals: suggestions close unmet minimums and never pass a maximum or the energy left', () => {
  const f = fixture();
  for (const args of [{date: DAY}, {date: TODAY}, {date: DAY, source: 'survey', limit: 50}, {date: TODAY, category: 'fruits'}]) {
    const day = f.call(T('diary.get'), {date: args.date}), out = f.call(T('foods.suggest'), args);
    assert.ok(out.gaps.length && out.foods.length, JSON.stringify(args));
    const row = id => day.targets.rows.find(r => r.nutrient === id);
    for (const gap of out.gaps) {
      close(gap.needed, (row(gap.nutrient).target ?? row(gap.nutrient).minimum) - (row(gap.nutrient).value ?? 0));
      assert.ok(gap.needed > 0 && gap.nutrient !== 'water');
    }
    const room = Math.max(out.energy_left, 100) + 1e-6, gaps = new Map(out.gaps.map(x => [x.nutrient, x]));
    for (const item of out.foods) {
      const one = id => { const v = id === 'net_carbs' ? Math.max(0, per100(item.id, 'carbs') - (per100(item.id, 'fiber') ?? 0) - (per100(item.id, 'sugar_alcohol') ?? 0)) : per100(item.id, id); return v === undefined ? undefined : v * item.serving.grams / 100; };
      assert.ok(item.energy_per_serving <= room, item.name + ' fits the energy left');
      for (const limit of out.limits) {
        const v = one(limit.nutrient);
        if (v === undefined) assert.ok(item.unknown.includes(limit.nutrient) && limit.left > 0, item.name + ' ' + limit.nutrient);
        else assert.ok(v <= (limit.left > 0 ? limit.left : limit.maximum / 100) + 1e-3, item.name + ' passes no maximum of ' + limit.nutrient);
      }
      for (const c of item.closes) { close(c.amount, one(c.nutrient)); close(c.share, Math.min(1, c.amount / gaps.get(c.nutrient).needed)); }
      assert.ok(!/\braw\b/i.test(item.name) || !['beef', 'pork', 'poultry', 'fish-seafood'].includes(item.category), 'no raw meat: ' + item.name);
    }
  }
  const iron = f.call(T('foods.suggest'), {date: TODAY, nutrients: ['iron']});
  assert.deepEqual(iron.gaps.map(x => x.nutrient), ['iron']);
  assert.ok(iron.foods.every(x => x.closes.length === 1 && /Iron/.test(x.reason)));
  refuses(f, () => f.call(T('foods.suggest'), {category: 'planets'}), 'invalid_arguments');
});

test('meals: the cooked weight of a recipe sets its values per 100 g and its serving; tags are kept once each', () => {
  const f = fixture(), BANANA = 'fdc-173944', kcal = per100(BANANA, 'energy'), recipe = {name: 'Baked bananas', servings: 2, ingredients: [{food_id: BANANA, amount: 400, unit: 'g'}]};
  const raw = f.call(T('recipes.create'), recipe).recipe;
  assert.deepEqual([raw.raw_grams, raw.cooked_grams, raw.total_grams, raw.serving.grams, raw.tags], [400, null, 400, 200, []]);
  assert.deepEqual(Object.keys(f.data.recipes.at(-1).versions[0]).sort(), ['created_at', 'ingredients', 'name', 'servings', 'version'], 'nothing is stored for what was not given');
  const cooked = f.call(T('recipes.update'), {recipe_id: raw.id, cooked_grams: 320, tags: [' Dessert ', 'dessert', 'Quick']}).recipe;
  assert.deepEqual([cooked.version, cooked.raw_grams, cooked.cooked_grams, cooked.total_grams, cooked.serving.grams, cooked.tags], [2, 400, 320, 320, 160, ['Dessert', 'Quick']]);
  close(cooked.per_serving.energy, 2 * kcal);
  close(f.call(T('foods.get'), {food_id: raw.id}).food.nutrients.energy, kcal * 400 / 320);
  const log = (amount, unit) => f.call(T('entries.add'), {date: '2026-11-18', meal: 'snacks', food_id: raw.id, amount, unit}).entry;
  close(log(1, 'serving').energy, 2 * kcal); close(log(160, 'g').energy, 2 * kcal);
  assert.deepEqual(f.call(T('recipes.list')).recipes.find(x => x.id === raw.id).tags, ['Dessert', 'Quick']);
  assert.equal(f.call(T('recipes.update'), {recipe_id: raw.id, note: 'Bake 20 minutes.'}).recipe.cooked_grams, 320, 'another change keeps it');
  assert.equal(f.call(T('recipes.update'), {recipe_id: raw.id, ingredients: [{food_id: BANANA, amount: 600, unit: 'g'}]}).recipe.cooked_grams, null, 'other ingredients weigh something else');
  for (const cooked_grams of [0, -5, 100001]) refuses(f, () => f.call(T('recipes.update'), {recipe_id: raw.id, cooked_grams}), 'invalid_amount');
  refuses(f, () => f.call(T('recipes.update'), {recipe_id: raw.id, tags: ['  ']}), 'invalid_arguments');
  const seed = f.data;
  seed.recipes.at(-1).versions[0].cooked_grams = 0;
  assert.throws(() => fixture({seed}), /Seed schema|impossible cooked weight/, 'a stored recipe cannot weigh nothing');
});

test('meals: foods.rank orders by one nutrient per 100 g, serving or 100 kcal', () => {
  const f = fixture(), rank = args => f.call(T('foods.rank'), {nutrient: 'fiber', limit: 100, ...args});
  const common = catalog().foodList.filter(x => x.category === 'fruits' && !/branded/i.test(catalog().releases.get(x.release).dataset));
  const top = rank({category: 'fruits'});
  assert.equal(top.total + top.not_reported, f.call(T('foods.search'), {source: 'common', category: 'fruits'}).total);
  assert.deepEqual([top.unit, top.per, top.order], ['g', '100g', 'highest']);
  const amounts = top.foods.map(x => x.amount);
  assert.deepEqual(amounts, [...amounts].sort((a, b) => b - a));
  close(amounts[0], Math.max(...common.map(x => x.nutrients.fiber ?? 0)));
  // A word of the source's own name finds the food too, as it does in foods.search.
  const banana = catalog().foods.get('fdc-173944');
  assert.deepEqual([/\bbananas\b/i.test(banana.source_name), /\braw\b/i.test(banana.source_name), /\braw\b/i.test(banana.name)], [true, true, false]);
  assert.ok(rank({query: 'bananas raw'}).foods.some(x => x.id === banana.id));
  const low = rank({order: 'lowest', per: 'serving', source: 'custom'});
  assert.ok(low.foods.every(x => ['cf-0001', 'cf-0002'].includes(x.id)));
  const dense = rank({nutrient: 'protein', per: '100kcal', query: 'yogurt', filters: [{nutrient: 'fat', op: 'lt', value: 1, per: '100g'}]});
  for (const x of dense.foods) { close(x.amount, per100(x.id, 'protein') / per100(x.id, 'energy') * 100); assert.ok(per100(x.id, 'fat') < 1); }
  // Labels with a rounded or mistaken energy never put an impossible amount on top: 100 kcal hold at most 25 g of protein,
  // and rounding on a label can double that at most.
  for (const source of ['branded', 'common']) assert.ok(rank({nutrient: 'protein', per: '100kcal', source}).foods.every(x => x.amount <= 50), source);
  schemaRefuses(f, T('foods.rank'), {nutrient: 'happiness'});
});

test('meals: search, ranking, suggestions and import stay fast over the whole catalog', t => {
  const plugin = require('../../plugin.cjs'), state = require('../../seeds/default.json'), ctx = {virtual_now: '2026-11-18T09:00:00-08:00'};
  const run = (name, args) => { const at = process.hrtime.bigint(); plugin.handleTool(ctx, state, T(name), args); return Number(process.hrtime.bigint() - at) / 1e6; };
  run('foods.suggest', {});         // builds the table of catalog values once per process
  for (const [name, args] of [['foods.search', {query: 'a'}], ['foods.search', {}], ['foods.search', {query: 'chicken', filters: [{nutrient: 'sodium', op: 'lt', value: 140, per: 'serving'}]}],
    ['foods.rank', {nutrient: 'iron', per: '100kcal'}], ['foods.suggest', {date: '2026-11-16'}], ['recipes.import', {text: '1 cup rice\n2 eggs\n1 tbsp olive oil'}]]) {
    const took = Math.min(run(name, args), run(name, args));
    t.diagnostic(name + ' ' + JSON.stringify(args) + ' ' + took.toFixed(0) + ' ms');
    assert.ok(took < 1500, name + ' took ' + took.toFixed(0) + ' ms');     // about 150 ms on a workstation; a busy host has been seen to need 400
  }
});

test('meals: a seed with inconsistent meals, repeating items or favourites is refused', () => {
  const base = require('../../fixtures/minimal.json'), at = '2026-11-18T09:00:00-08:00', ref = {id: BANANA, version: 1};
  const bad = change => { const seed = structuredClone(base); change(seed); assert.throws(() => fixture({seed}), e => e.code === 'invalid_seed'); };
  const meal = (id, extra = {}) => ({id, name: 'Snack', status: 'active', items: [{food: ref, amount: 1, unit: 'g'}], created_at: at, updated_at: at, rev: 1, ...extra});
  const repeat = extra => ({id: 'rep-0001', food: ref, amount: 1, unit: 'g', meal: 'lunch', weekdays: ['mon'], from: DAY, to: null, status: 'active', created_at: at, rev: 1, ...extra});
  bad(s => { s.counters.saved_meal = 2; s.saved_meals.push(meal('meal-0001'), meal('meal-0002', {name: 'SNACK'})); });
  bad(s => { s.counters.saved_meal = 1; s.saved_meals.push(meal('meal-0001', {items: [{food: ref, amount: 1, unit: 'bathtub'}]})); });
  bad(s => { s.counters.repeat_item = 1; s.repeat_items.push(repeat({to: '2026-11-01'})); });
  bad(s => { s.counters.repeat_item = 1; s.repeat_items.push(repeat({weekdays: ['mon', 'mon']})); });
  bad(s => { s.counters.favorite = 1; s.favorites.push({id: 'fav-0001', food_id: 'fdc-0', added_at: at}); });
  bad(s => { s.counters.favorite = 2; s.favorites.push({id: 'fav-0001', food_id: BANANA, added_at: at}, {id: 'fav-0002', food_id: BANANA, added_at: at}); });
});
