'use strict';
// Browser tests of the meals area (Playwright + node:test): recipes, import, saved meals, repeating items, Add Food's
// tabs, favourites, Suggest Food, Ask the Oracle and Search Foods, at 1920, 1280 and 390 px. Run as gui.test.cjs is run,
// from the repository root:
//
//   node --test apps/morselog/tests/browser/meals.test.cjs
//
// Every write made in the page is read back through a separate Agent MCP connection. Each test runs on its own, so
// --test-name-pattern works. They write no evidence.
const test = require('node:test');
const assert = require('node:assert/strict');
const {startMorselog} = require('./support/host.cjs');
const {launch, openPage, idle, visit, mark, callsSince, writesSince} = require('./support/browser.cjs');

const TODAY = '2026-11-18', DAY = '2026-11-16';
let host, browser, context, page;
const pages = [];

const T = name => 'morselog.' + name;
const agent = (name, args = {}) => host.agent.call(T(name), args);
const dlg = title => page.locator('dialog.modal[open]').filter({has: page.locator('.modal-title', {hasText: title})});
const btn = (scope, name) => scope.getByRole('button', {name, exact: true});
const entriesOf = day => Object.values(day.meals).flat();
const query = () => new URL(page.url()).searchParams;
const path = () => new URL(page.url()).pathname;
async function act(locator) { await locator.click(); await idle(page); }
const go = p => visit(page, host.url, p);
function committed(since, name) {
  const w = writesSince(page, since).filter(c => c.name === T(name)).pop();
  assert.ok(w, 'the GUI sent ' + name);
  assert.equal(w.result && w.result.status, 'committed', name + ': ' + JSON.stringify(w.result).slice(0, 400));
  return w;
}
// A write by someone else (the assistant), through the other connection.
let writes = 0;
async function elsewhere(name, args) {
  const {version} = await agent('diary.get');
  const r = await agent(name, {...args, request_id: 'elsewhere-' + (++writes), expected_version: version});
  assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300));
  return r;
}
async function pick(d, words, {amount, unit, button} = {}) {
  await d.getByLabel('Search foods').fill(words);
  await act(btn(d, 'SEARCH'));
  await act(d.locator('tr.result').first());
  if (amount !== undefined) await d.locator('.food-detail .amount-input').fill(String(amount));
  if (unit) await d.locator('.food-detail .unit-select').selectOption(unit);
  if (button) await act(btn(d, button));
}

test.before(async () => {
  host = await startMorselog({seed: 'default'});
  browser = await launch();
  context = await browser.newContext({viewport: {width: 1920, height: 1000}});
  page = await openPage(context);
  pages.push(page);
  await page.goto(host.accessUrl);
  await idle(page);
});
test.after(async () => {
  if (browser) await browser.close();
  if (host) await host.close();
});

// What the page says is wrong: the message, whether it is in the window, and the field it marks.
const said = async (scope = page) => ({text: await scope.locator('.page-notices:visible, .form-error:visible').allInnerTexts(), beside: await scope.locator('.inline-error:visible, .field-error:visible').allInnerTexts(),
  marked: await scope.locator('[aria-invalid="true"]:visible').evaluateAll(xs => xs.map(x => x.getAttribute('aria-label') || x.textContent.trim())),
  seen: await page.evaluate(() => [...document.querySelectorAll('.page-notices, .form-error, .inline-error, .field-error')].some(x => { const r = x.getBoundingClientRect(); return r.height && r.top >= 0 && r.bottom <= innerHeight; }))});
const nothing = {text: [], beside: [], marked: [], seen: false};

// ---- recipes ----
test('recipes: the list shows names without a repeated picture; create one with live nutrition, order and servings', async () => {
  await go('/foods/recipes');
  assert.equal(await page.locator('.list-row').count(), (await agent('foods.search', {scope: 'recipes', limit: 50})).total);
  assert.equal(await page.locator('.list-row img').count(), 0, 'no picture repeats down the list');
  await act(page.getByRole('link', {name: 'CREATE RECIPE'}));
  assert.equal(path(), '/foods/recipes/new');
  // Saving too early says what is missing and sends nothing.
  let m = mark(page);
  await act(btn(page, 'SAVE RECIPE').first());
  assert.match(await page.locator('.page-notices').innerText(), /Give the recipe a name/);
  await page.getByLabel('Recipe name').fill('Test berry oats');
  await act(btn(page, 'SAVE RECIPE').first());
  assert.match(await page.locator('.page-notices').innerText(), /Add at least one ingredient/);
  assert.equal(writesSince(page, m).length, 0);

  await act(btn(page, 'ADD INGREDIENTS'));
  const d = dlg('Add Ingredients');
  assert.equal(await d.getByRole('tab', {name: 'Meals'}).count(), 0, 'a saved meal is not an ingredient');
  await pick(d, 'blueberries', {amount: 100, unit: 'g', button: 'ADD INGREDIENT'});
  await pick(d, 'milk whole', {amount: 200, unit: 'g', button: 'ADD INGREDIENT'});
  assert.match(await d.locator('.picked').innerText(), /^2 added/);
  await act(btn(d, 'DONE'));
  const rows = page.locator('.food-list tbody tr');
  assert.equal(await rows.count(), 2);
  const order = () => rows.evaluateAll(rs => rs.map(r => r.dataset.foodId)), first = await order();
  await act(rows.nth(1).locator('.fl-up'));
  assert.deepEqual(await order(), [...first].reverse(), 'move up changes the order');
  await rows.nth(0).locator('.amount-input').fill('0');
  await act(btn(page, 'SAVE RECIPE').first());
  assert.match(await page.locator('.page-notices').innerText(), /amount above 0/);
  await rows.nth(0).locator('.amount-input').fill('300');
  await page.getByLabel('Servings in the recipe').fill('4');
  await page.getByLabel('Serving name').fill('cup');
  await page.getByLabel('Notes').fill('Stir twice.');
  await page.waitForTimeout(400); await idle(page);
  const total = await agent('foods.totals', {items: [{food_id: first[1], amount: 300, unit: 'g'}, {food_id: first[0], amount: 100, unit: 'g'}]});
  assert.equal(await page.locator('.facts-energy strong').innerText(), Math.round(total.nutrients.energy / 4).toLocaleString('en-US'), 'one serving, live');
  await act(btn(page, 'Whole recipe'));
  assert.equal(await page.locator('.facts-energy strong').innerText(), Math.round(total.nutrients.energy).toLocaleString('en-US'), 'the whole recipe');
  // By weight: 100 g a serving makes 4 servings of this 400 g recipe.
  await page.getByLabel('By weight').check();
  await page.getByLabel('Weight of one serving in grams').fill('100');
  assert.match(await page.locator('.editor-page').innerText(), /The recipe makes 4 × 100 g/);
  // Another serving size, and the label in its older form.
  await page.getByRole('switch', {name: 'More serving sizes'}).check();
  await page.getByLabel('Name of serving size 1').fill('small bowl');
  await page.getByLabel('Weight of serving size 1 in grams').fill('250');
  await page.getByLabel('Label style').selectOption('older');
  assert.match(await page.locator('.facts-card').innerText(), /Calories from fat[\s\S]*Vitamin A/);
  await page.getByLabel('Label style').selectOption('current');
  m = mark(page);
  await act(btn(page, 'SAVE RECIPE').first());
  const saved = committed(m, 'recipes.create').result.recipe;
  assert.equal(path(), '/foods/recipes/' + saved.id);
  assert.deepEqual(saved.sizes, [{label: 'small bowl', grams: 250}]);
  const {recipe} = await agent('recipes.get', {recipe_id: saved.id});
  assert.deepEqual([recipe.name, recipe.servings, recipe.serving.label, recipe.note, recipe.ingredients.map(i => [i.food.id, i.grams])],
    ['Test berry oats', 4, 'cup', 'Stir twice.', [[first[1], 300], [first[0], 100]]]);
  assert.equal(await page.getByRole('heading', {level: 1}).innerText(), 'Test berry oats');
  assert.match(await page.locator('.detail-page').innerText(), /Stir twice\./);
});

test('recipes: a mistake is named where it can be seen, its field is marked, and correcting it takes the message away', async () => {
  for (const viewport of [{width: 1280, height: 900}, {width: 390, height: 844}]) {
    await page.setViewportSize(viewport);
    try {
      // The lower SAVE CHANGES is far below the message at the top.
      await go('/foods/recipes/rcp-0001/edit');
      await page.getByRole('switch', {name: 'More serving sizes'}).check();
      await act(btn(page, 'SAVE CHANGES').last());
      let now = await said();
      assert.deepEqual([now.marked, now.seen, now.beside.length], [['Name of serving size 1'], true, 1]);
      await act(btn(page, 'Remove serving size 1'));
      assert.deepEqual(await said(), nothing, 'removing the empty size answers it');
      await act(btn(page, 'CANCEL').first());
      await act(btn(dlg('Discard your changes?'), 'Discard'));

      await go('/foods/recipes/new');
      await page.getByLabel('Recipe name').fill('Test heavy serving');
      await act(btn(page, 'SAVE RECIPE').last());
      assert.deepEqual((await said()).marked, ['ADD INGREDIENTS']);
      await act(btn(page, 'ADD INGREDIENTS'));
      await pick(dlg('Add Ingredients'), 'black beans canned', {amount: 1430, unit: 'g', button: 'ADD INGREDIENT'});
      await act(btn(dlg('Add Ingredients'), 'DONE'));
      assert.deepEqual(await said(), nothing, 'an added ingredient answers it');
      assert.match(await page.locator('.food-list tfoot').innerText(), /1,430 g/, 'weights have a thousands separator');
      const m = mark(page);
      await page.getByLabel('Servings in the recipe').fill('0');
      await act(btn(page, 'SAVE RECIPE').last());
      now = await said();
      assert.deepEqual([now.marked, now.seen], [['Servings in the recipe'], true]);
      assert.match(now.text[0], /number of servings/);
      await page.getByLabel('By weight').check();
      assert.deepEqual(await said(), nothing, 'the other way to say it answers it');
      await page.getByLabel('Weight of one serving in grams').fill('99999');
      await act(btn(page, 'SAVE RECIPE').last());
      now = await said();
      assert.deepEqual([now.marked, now.seen], [['Weight of one serving in grams'], true]);
      assert.match(now.text[0], /cannot weigh more than the whole recipe, which is 1,430 g/);
      assert.equal(writesSince(page, m).length, 0, 'nothing was sent');
      await page.getByLabel('Weight of one serving in grams').fill('1430');
      await page.locator('.editor-page').getByText(/The recipe makes 1 × 1,430 g/).waitFor({timeout: 5000});      // the App's sums come a moment after a change
      await act(btn(page, 'CANCEL').first());
      await act(btn(dlg('Discard your changes?'), 'Discard'));
    } finally { await page.setViewportSize({width: 1920, height: 1000}); }
  }
});

test('recipes: editing saves a new version, survives a change made elsewhere, and keeps unsaved work', async () => {
  const id = (await agent('recipes.list')).recipes.find(x => x.name === 'Minestrone').id, before = (await agent('recipes.get', {recipe_id: id})).recipe;
  await go('/foods/recipes/' + id);
  await act(page.getByRole('link', {name: 'Edit recipe'}));
  assert.equal(path(), '/foods/recipes/' + id + '/edit');
  assert.equal(await page.locator('.food-list tbody tr').count(), before.ingredients.length);
  await page.getByLabel('Servings in the recipe').fill('7');
  // Opening another page and coming back keeps the edit, and says so.
  await act(page.locator('.rail a[data-nav="recipes"]'));
  await act(btn(dlg('Leave without saving?'), 'Leave'));
  await page.goBack(); await idle(page);
  assert.equal(await page.getByLabel('Servings in the recipe').inputValue(), '7');
  assert.match(await page.locator('.editor-state').innerText(), /unsaved edits are still here/);
  // The assistant changes the same recipe meanwhile: nothing is overwritten without a word.
  await elsewhere('recipes.update', {recipe_id: id, note: 'Changed by the assistant.'});
  await act(btn(page, 'SAVE CHANGES').first());
  assert.equal(await page.locator('.page-notices').getAttribute('data-code'), 'stale_version');
  await act(btn(page, 'Reload and review'));
  assert.match(await page.locator('.editor-state').innerText(), new RegExp('now at version ' + (before.version + 1)));
  assert.equal(await page.getByLabel('Servings in the recipe').inputValue(), '7', 'the edit is still there');
  const m = mark(page);
  await act(btn(page, 'SAVE CHANGES').first());
  committed(m, 'recipes.update');
  const after = (await agent('recipes.get', {recipe_id: id})).recipe;
  assert.deepEqual([after.version, after.servings], [before.version + 2, 7]);
  // A name in use is refused where it is typed; Cancel asks before it drops the edits.
  await act(page.getByRole('link', {name: 'Edit recipe'}));
  await page.getByLabel('Recipe name').fill('guacamole');
  await act(btn(page, 'SAVE CHANGES').first());
  assert.equal(await page.locator('.page-notices').getAttribute('data-code'), 'duplicate_name');
  await act(btn(page, 'CANCEL').first());
  await act(btn(dlg('Discard your changes?'), 'Keep editing'));
  assert.equal(await page.getByLabel('Recipe name').inputValue(), 'guacamole');
  await act(btn(page, 'CANCEL').first());
  await act(btn(dlg('Discard your changes?'), 'Discard'));
  assert.equal(path(), '/foods/recipes/' + id);
  assert.equal((await agent('recipes.get', {recipe_id: id})).recipe.name, 'Minestrone');
});

test('recipes: import reads pasted text, asks for what it could not match, and fills the editor', async () => {
  await go('/foods/recipes');
  await act(btn(page, 'IMPORT RECIPE'));
  const d = dlg('Import a recipe');
  await act(btn(d, 'FIND THE FOODS'));
  assert.match(await d.locator('.form-error').innerText(), /Paste a recipe first/);
  await d.getByLabel('Recipe text').fill('Test chili\nServes 5\n\n1 lb ground beef\n1 large onion, diced\n2 (15 oz) cans black beans\n1 cup unobtainium\n\nBrown the beef.\nSimmer for 30 minutes until thick.');
  let m = mark(page);
  await act(btn(d, 'FIND THE FOODS'));
  assert.equal(callsSince(page, m).filter(c => c.name === T('recipes.import')).length, 1);
  assert.equal(writesSince(page, m).length, 0, 'importing saves nothing');
  assert.equal(await d.locator('.import-line').count(), 4);
  assert.match(await d.locator('.import-left summary').innerText(), /^2 lines left out as cooking steps/);
  assert.equal(await d.locator('.import-line.is-open').count(), 1);
  assert.equal(await btn(d, 'USE THIS RECIPE').isDisabled(), true, 'a line without a food blocks it');
  await act(d.locator('.import-line.is-open').getByRole('button', {name: 'Find the food'}));
  await pick(dlg('Find a food'), 'tomatoes canned', {amount: 200, unit: 'g', button: 'USE THIS FOOD'});
  assert.equal(await d.locator('.import-line.is-open').count(), 0);
  // Another match for the onion, and one line left out.
  const onion = d.locator('.import-line').nth(1);
  await onion.locator('.import-choice').selectOption('1');
  await d.locator('.import-line').nth(2).getByRole('checkbox').uncheck();
  if (await onion.evaluate(el => el.classList.contains('is-open'))) await onion.locator('.amount-input').fill('1');
  await act(btn(d, 'USE THIS RECIPE'));
  assert.equal(path(), '/foods/recipes/new');
  assert.equal(await page.getByLabel('Recipe name').inputValue(), 'Test chili');
  assert.equal(await page.getByLabel('Servings in the recipe').inputValue(), '5');
  assert.equal(await page.locator('.food-list tbody tr').count(), 3);
  m = mark(page);
  await act(btn(page, 'SAVE RECIPE').first());
  const {recipe} = committed(m, 'recipes.create').result;
  assert.deepEqual([recipe.name, recipe.servings, recipe.ingredients.length], ['Test chili', 5, 3]);
  // Archive it: it leaves the list, and its page offers nothing to do with it.
  m = mark(page);
  await act(btn(page, 'Archive'));
  await act(btn(dlg('Archive Test chili?'), 'Archive'));
  committed(m, 'recipes.archive');
  assert.match(await page.locator('.banner').first().innerText(), /archived/);
  assert.equal(await page.locator('.detail-actions').count(), 0);
  await go('/foods/recipes?q=chili');
  assert.equal(await page.locator('.list-row', {hasText: 'Test chili'}).count(), 0);
  await go('/foods/recipes/rcp-9999/edit');
  assert.equal(await page.getByRole('heading', {level: 1}).innerText(), 'Recipe not found');
});

// ---- saved meals ----
test('meals: create one, save one from the diary, edit, log and archive', async () => {
  await go('/foods/meals');
  assert.equal(await page.locator('.list-row').count(), (await agent('meals.list')).meals.length);
  await act(page.getByRole('link', {name: 'CREATE MEAL'}));
  await page.getByLabel('Meal name').fill('Test snack plate');
  await act(btn(page, 'ADD FOODS'));
  const d = dlg('Add Foods');
  await pick(d, 'almonds', {amount: 20, unit: 'g', button: 'ADD FOOD'});
  await pick(d, 'banana raw', {amount: 1, button: 'ADD FOOD'});
  await act(btn(d, 'DONE'));
  await page.getByLabel('Meal name').fill('');
  await act(btn(page, 'SAVE MEAL').first());
  assert.deepEqual((await said()).marked, ['Meal name']);
  await page.getByLabel('Meal name').fill('Test snack plate');
  assert.deepEqual(await said(), nothing);
  let m = mark(page);
  await act(btn(page, 'SAVE MEAL').first());
  const id = committed(m, 'meals.save').result.meal.id;
  assert.equal(query().get('meal'), id);
  // Log half of it to a day.
  await act(btn(page, 'Log this meal'));
  let box = dlg('Log Test snack plate');
  for (const times of ['0', '99999']) {
    await box.getByLabel('Times').fill(times);
    await act(btn(box, 'ADD TO DIARY'));
    assert.deepEqual((await said(box)).text, ['Enter how many times to log it: more than 0 and at most 100.']);
  }
  await box.getByLabel('Meal', {exact: true}).selectOption('snacks');
  await box.getByLabel('Times').fill('0.5');
  m = mark(page);
  await act(btn(box, 'ADD TO DIARY'));
  const logged = committed(m, 'meals.log').result.entries.map(e => e.id), day = await agent('diary.get', {date: TODAY});
  assert.equal(logged.length, 2);
  assert.equal(day.meals.snacks.find(e => e.id === logged[0]).amount, 10);
  // Change it, then archive it; the diary keeps what was logged.
  await act(page.getByRole('link', {name: 'Edit meal'}));
  await act(page.locator('.food-list tbody tr').first().locator('.fl-remove'));
  m = mark(page);
  await act(btn(page, 'SAVE CHANGES').first());
  assert.equal(committed(m, 'meals.update').result.meal.item_count, 1);
  await act(btn(page, 'Archive'));
  await act(btn(dlg('Archive Test snack plate?'), 'Archive'));
  assert.equal(path() + new URL(page.url()).search, '/foods/meals');
  assert.equal((await agent('meals.get', {meal_id: id})).meal.status, 'archived');
  assert.equal(entriesOf(await agent('diary.get', {date: TODAY})).filter(e => logged.includes(e.id)).length, 2);
  // From the diary: the foods of Monday's lunch.
  await act(btn(page, 'FROM THE DIARY'));
  box = dlg('Save a diary meal');
  await box.getByLabel('Name', {exact: true}).fill('Test Monday lunch');
  await box.getByLabel('Diary date').fill(DAY);
  await box.getByLabel('Diary meal').selectOption('lunch');
  m = mark(page);
  await act(btn(box, 'SAVE MEAL'));
  assert.equal(committed(m, 'meals.save').result.meal.item_count, (await agent('diary.get', {date: DAY})).meals.lunch.length);
  assert.equal(await page.getByRole('heading', {level: 1}).innerText(), 'Test Monday lunch');
  await go('/foods/meals?meal=meal-9999');
  assert.equal(await page.getByRole('heading', {level: 1}).innerText(), 'Meal not found');
});

// ---- repeating items ----
test('repeating items: add one, log what is due, change it and stop it', async () => {
  await go('/foods/repeat?date=2026-11-20');
  assert.equal(await page.getByRole('heading', {level: 1}).innerText(), 'Repeat Items');
  await act(btn(page, 'ADD A REPEATING ITEM'));
  await pick(dlg('Choose a food to repeat'), 'orange raw', {amount: 120, unit: 'g', button: 'NEXT'});
  let d = dlg('Repeat a food');
  await d.locator('.meal-select').waitFor();
  assert.equal(await d.locator('.amount-input').inputValue(), '120');
  await d.locator('.meal-select').selectOption('uncategorized');
  await act(btn(d, 'Weekends'));
  await d.getByRole('checkbox', {name: 'Fri'}).check();
  let m = mark(page);
  await act(btn(d, 'REPEAT THIS FOOD'));
  const made = committed(m, 'repeats.save').result.repeat;
  assert.deepEqual([made.weekdays, made.from, made.to, made.meal, made.amount], [['fri', 'sat', 'sun'], '2026-11-20', null, 'uncategorized', 120]);
  // Friday: this one is due; log it, and it reads as in the diary.
  const row = page.locator('.due-list li[data-repeat-id="' + made.id + '"]');
  m = mark(page);
  await act(row.getByRole('button', {name: /^Log /}));
  const {entries} = committed(m, 'repeats.log').result;
  assert.deepEqual(entries.map(e => [e.date, e.meal, e.grams]), [['2026-11-20', 'uncategorized', 120]]);
  assert.match(await row.innerText(), /in the diary/);
  // The rest of the day at once.
  const open = (await agent('repeats.list', {date: '2026-11-20', only_due: true})).repeats.filter(x => !x.logged).length;
  if (open > 1) { await act(btn(page, 'LOG ALL ' + open)); assert.equal(await page.locator('.due-list li:not(.is-logged)').count(), 0); }
  // Change the days and give it an end.
  const line = page.locator('.repeat-table tr[data-repeat-id="' + made.id + '"]');
  await act(line.getByRole('button', {name: /^Change /}));
  d = dlg('Change a repeating item');
  await d.locator('.meal-select').waitFor();
  await act(btn(d, 'Weekdays'));
  await d.getByLabel('Last day').fill('2026-12-31');
  m = mark(page);
  await act(btn(d, 'SAVE'));
  const changed = committed(m, 'repeats.save').result.repeat;
  assert.deepEqual([changed.id, changed.rev, changed.weekdays.length, changed.to], [made.id, 2, 5, '2026-12-31']);
  await act(line.getByRole('button', {name: /^Stop /}));
  await act(btn(dlg('Stop repeating'), 'Stop'));
  assert.equal(await line.count(), 0);
  await act(btn(page, 'Show stopped items'));
  assert.match(await line.innerText(), /stopped/);
  assert.equal(query().get('stopped'), '1');
});

// ---- custom foods ----
test('custom foods: a value that cannot be is named and marked, and a food cannot hold more than it weighs', async () => {
  await go('/foods/custom');
  await act(btn(page, 'CREATE FOOD'));
  const d = dlg('Create Custom Food'), type = (label, v) => d.getByLabel(label, {exact: true}).fill(v), m = mark(page);
  for (const [label, v] of [['Name', 'Test bar'], ['Serving label', 'bar'], ['Serving weight in grams', '40'], ['Energy per serving', '99'], ['Fat per serving', '99'], ['Carbs per serving', '99'], ['Protein per serving', '-9']]) await type(label, v);
  await act(btn(d, 'CREATE FOOD'));
  let now = await said(d);
  assert.deepEqual([now.marked, now.beside], [['Protein per serving'], ['Cannot be below 0']]);
  assert.match(now.text[0], /Protein per serving cannot be below 0/);
  await type('Protein per serving', '99');
  assert.deepEqual((await said(d)).marked, []);
  await type('Serving weight in grams', '0');
  await act(btn(d, 'CREATE FOOD'));
  assert.deepEqual((await said(d)).marked, ['Serving weight in grams']);
  assert.equal(writesSince(page, m).length, 0);
  await type('Serving weight in grams', '40');
  await act(btn(d, 'CREATE FOOD'));
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'implausible_value');
  assert.match((await said(d)).text[0], /add up to 297 g, more than the 40 g a serving weighs/);
  await act(btn(d, 'CANCEL'));
});

// ---- Add Food ----
test('add food: every tab asks for its own source, a star makes a favorite, and a saved meal is logged in one step', async () => {
  await go('/diary/' + TODAY + '?add=food&q=chicken');
  const d = dlg('Add Food to Diary'), tab = name => d.getByRole('tab', {name, exact: true});
  assert.deepEqual(await d.getByRole('tab').allInnerTexts(), ['All', 'Favorites', 'Common Foods', 'Beverages', 'Supplements', 'Brands', 'Restaurants', 'Custom', 'Meals', 'Recipes']);
  for (const [name, args] of [['Common Foods', {source: 'common'}], ['Beverages', {source: 'beverages'}], ['Supplements', {source: 'supplements'}], ['Brands', {source: 'branded'}], ['Restaurants', {source: 'restaurant'}], ['Custom', {scope: 'custom'}], ['Recipes', {scope: 'recipes'}]]) {
    const m = mark(page);
    await act(tab(name));
    const call = callsSince(page, m).pop(), read = await agent('foods.search', {query: 'chicken', limit: 20, ...args});
    assert.deepEqual(call.args, {query: 'chicken', limit: 20, ...args}, name);
    assert.deepEqual(await d.locator('tr.result').evaluateAll(rs => rs.map(r => r.dataset.foodId)), read.items.map(i => i.id), name + ' lists what the App returns');
  }
  // A category narrows the results and stays in the address.
  await act(tab('All'));
  await d.getByLabel('Category').selectOption('soups-sauces');
  await idle(page);
  assert.equal(query().get('cat'), 'soups-sauces');
  await page.reload(); await idle(page);
  assert.equal(await d.getByLabel('Category').inputValue(), 'soups-sauces', 'a reload keeps the category');
  await act(btn(d, 'Clear'));
  // The star, then the Favorites tab.
  await pick(d, 'kiwifruit raw');
  const id = await d.locator('tr.result.is-selected').getAttribute('data-food-id');
  let m = mark(page);
  await act(btn(d, 'Add to favorites'));
  assert.deepEqual([committed(m, 'favorites.set').args.food_id, committed(m, 'favorites.set').args.favorite], [id, true]);
  // The star is this dialog's own change, so the food can still be added without a conflict.
  await d.locator('.fd-all summary').click();
  await d.locator('.fd-all .nt-table').first().waitFor({state: 'visible', timeout: 5000});     // all nutrients of the amount, filled when the section opens
  m = mark(page);
  await act(btn(d, 'ADD TO DIARY'));
  committed(m, 'entries.add');
  await act(btn(page, 'FOOD'));
  await act(tab('Favorites'));
  assert.equal(await d.locator('tr.result').first().getAttribute('data-food-id'), id, 'the latest favorite is first');
  await act(d.locator('tr.result').first());
  await act(btn(d, 'Remove from favorites'));
  assert.ok(!(await agent('foods.search', {source: 'favorites', limit: 50})).items.some(i => i.id === id));
  // The Meals tab.
  const saved = (await agent('meals.list')).meals[0];
  await act(tab('Meals'));
  await act(d.locator('tr.result[data-food-id="' + saved.id + '"]'));
  await d.locator('.meal-select').selectOption('dinner');
  m = mark(page);
  await act(btn(d, 'ADD TO DIARY'));
  const out = committed(m, 'meals.log').result;
  assert.deepEqual([out.entries.length, out.entries[0].meal, out.entries[0].date], [saved.item_count, 'dinner', TODAY]);
  assert.equal(await page.locator('.meal[data-meal="dinner"] .entry[data-entry-id="' + out.entries[0].id + '"]').count(), 1);
});

// ---- suggest, finder, search ----
test('suggest food: shows the day in the address, focuses on one gap, and adds a food to that day', async () => {
  await go('/foods/suggest?date=2026-11-17');
  const read = await agent('foods.suggest', {date: '2026-11-17', source: 'common', limit: 12});
  assert.equal(await page.getByLabel('Day', {exact: true}).inputValue(), '2026-11-17');
  assert.deepEqual(await page.locator('.suggestion').evaluateAll(xs => xs.map(x => x.dataset.foodId)), read.foods.map(f => f.id));
  assert.equal(await page.locator('.gap').count(), read.gaps.length);
  await act(page.locator('.gap', {hasText: 'Iron'}));
  assert.equal(query().get('n'), 'iron');
  assert.ok((await page.locator('.suggestion .sg-closes').allInnerTexts()).every(t => /Iron/.test(t)), 'each food gives iron');
  assert.equal(await page.locator('.gap').count(), read.gaps.length, 'the other gaps stay in view');
  await act(btn(page, 'Show all gaps'));
  await page.getByLabel('Look in').selectOption('recipes'); await idle(page);
  assert.ok((await page.locator('.suggestion .source').allInnerTexts()).every(t => t === 'Recipe'));
  // Today is open (Nov 17 is marked complete), so a suggestion can be added to it. Nov 17 answers with the reason instead.
  await page.getByLabel('Look in').selectOption('common'); await idle(page);
  await act(page.locator('.suggestion').first().getByRole('button', {name: /^Add /}));
  await act(btn(dlg('Add Food to Diary'), 'ADD TO DIARY'));
  assert.equal(await dlg('Add Food to Diary').locator('.form-error').getAttribute('data-code'), 'day_completed');
  await page.keyboard.press('Escape');
  await page.getByLabel('Day', {exact: true}).fill(TODAY); await idle(page);
  const food = await page.locator('.suggestion').first().getAttribute('data-food-id');
  await act(page.locator('.suggestion').first().getByRole('button', {name: /^Add /}));
  const d = dlg('Add Food to Diary');
  assert.match(await d.locator('.modal-subtitle').innerText(), /Nov 18, 2026/);
  const m = mark(page);
  await act(btn(d, 'ADD TO DIARY'));
  const {entry} = committed(m, 'entries.add').result;
  assert.deepEqual([entry.food.id, entry.date], [food, TODAY]);
  assert.deepEqual([path(), query().get('date')], ['/foods/suggest', TODAY], 'the page keeps its day');
  await go('/foods/suggest');
  assert.equal(await page.getByLabel('Day', {exact: true}).inputValue(), TODAY, 'today without a date');
});

test('nutrient finder: nutrient, basis, order, source, category and name are all in the address', async () => {
  await go('/foods/finder');
  for (const [label, value] of [['Nutrient', 'vitamin_c'], ['Compare by', 'serving'], ['Category', 'fruits']]) { await page.getByLabel(label, {exact: true}).selectOption(value); await idle(page); }
  const shown = () => page.locator('.finder-table tbody tr').evaluateAll(rs => rs.map(r => r.dataset.foodId));
  const read = await agent('foods.rank', {nutrient: 'vitamin_c', per: 'serving', order: 'highest', source: 'common', category: 'fruits', limit: 25});
  assert.deepEqual(await shown(), read.foods.map(f => f.id));
  await page.reload(); await idle(page);
  assert.deepEqual(await shown(), read.foods.map(f => f.id), 'a reload shows the same');
  await page.getByLabel('Order', {exact: true}).selectOption('lowest'); await idle(page);
  await page.getByLabel('Name contains').fill('juice');
  await act(btn(page, 'Find'));
  assert.ok((await page.locator('.ff-name').allInnerTexts()).every(t => /juice/i.test(t)));
  assert.deepEqual([query().get('order'), query().get('q')], ['lowest', 'juice']);
  const id = (await shown())[0];
  await act(page.locator('.finder-table tbody tr').first().getByRole('button', {name: /^Add /}));
  const d = dlg('Add Food to Diary');
  await d.getByLabel('Date').fill(DAY);
  const m = mark(page);
  await act(btn(d, 'ADD TO DIARY'));
  const {args, result} = committed(m, 'entries.add');
  assert.deepEqual([result.entry.food.id, args.date], [id, DAY]);
  const {food} = await agent('foods.get', {food_id: id});
  assert.deepEqual([args.amount, args.unit], [food.serving.amount, food.serving.unit], 'one serving, not the ranked amount');
  await elsewhere('entries.delete', {entry_id: result.entry.id});     // the comparison day keeps its foods
  await act(page.locator('.ff-name').first());
  assert.deepEqual([path(), query().get('food')], ['/foods/search', id]);
});

test('search foods: results, full details for any amount, and a direct link to a food', async () => {
  await go('/foods/search');
  const search = page.locator('.food-search');
  await search.getByLabel('Search foods').fill('almonds');
  await act(btn(search, 'SEARCH'));
  // A nutrient filter without an amount: said beside the filter, over the results that are there.
  const count = await search.locator('.results-status').innerText();
  await search.getByLabel('Filter nutrient').selectOption('protein');
  await act(btn(search, 'Apply'));
  const gap = await said(search);
  assert.deepEqual([gap.marked, gap.beside, gap.seen, await search.locator('.results-status').innerText()], [['Filter amount'], ['Enter an amount for the nutrient filter, or clear it.'], true, count]);
  await act(btn(search, 'Clear'));
  assert.deepEqual(await said(search), nothing);
  await act(search.locator('tr.result').first());
  const id = query().get('food'), {food} = await agent('foods.get', {food_id: id}), detail = page.locator('.fs-detail');
  await detail.locator('.amount-input').fill('50');
  await detail.locator('.unit-select').selectOption('g');
  assert.equal(await detail.locator('.facts-energy strong').innerText(), String(Math.round(food.nutrients.energy / 2)));
  const magnesium = food.nutrients.magnesium / 2;
  assert.equal(await detail.locator('.nt-table tr[data-nutrient="magnesium"] td').nth(1).innerText(), Number(magnesium.toFixed(magnesium >= 100 ? 1 : 2)) + ' mg');
  assert.equal(await detail.locator('.nt-table').count(), 6, 'the six nutrient tables');
  await act(btn(detail, 'ADD TO DIARY'));
  const d = dlg('Add Food to Diary');
  assert.deepEqual([await d.locator('.food-detail .amount-input').inputValue(), await d.locator('.food-detail .unit-select').inputValue(), await d.getByLabel('Date').inputValue()], ['50', 'g', TODAY], 'the amount goes along');
  await page.keyboard.press('Escape');
  assert.equal(await d.count(), 0, 'Escape closes the dialog');
  await go('/foods/search?food=' + id);
  assert.equal(await page.locator('.fs-detail .fd-name').innerText(), food.name.replace(/\s*\(Includes foods for USDA's Food Distribution Program\)/i, ''));
  await go('/foods/search?food=fdc-1');
  assert.match(await page.locator('.fs-detail').innerText(), /no food with the ID/);
});

// ---- layout ----
// At each width: the page never scrolls sideways, and nothing outside a table's own scroll box runs past the window.
const spills = () => page.evaluate(() => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth) out.push('the page is ' + document.documentElement.scrollWidth + ' px wide');
  for (const el of document.querySelectorAll('main *, dialog[open] *')) {
    if (el.closest('.table-scroll, .visually-hidden, svg, option') || !el.getClientRects().length) continue;
    const r = el.getBoundingClientRect(), name = el.tagName + '.' + el.className;
    if (r.width && (r.right > innerWidth + 1 || r.left < -1)) out.push(name + ' reaches ' + Math.round(r.right));
    if ((/^(BUTTON|A|H1|H2|STRONG|LABEL)$/.test(el.tagName) || el.matches('.field-label')) && el.clientWidth && el.scrollWidth > el.clientWidth + 2) out.push(name + ' is cut off: ' + el.textContent.slice(0, 40));
  }
  // A food's name keeps the room to be read: never a column a few letters wide.
  for (const el of document.querySelectorAll('.ff-name, .fl-name, .row-name, .rt-food, .r-name, .ingredients td:first-child')) {
    if (el.getClientRects().length && el.parentElement.getBoundingClientRect().width < 110) out.push('a name has only ' + Math.round(el.parentElement.getBoundingClientRect().width) + ' px: ' + el.textContent.slice(0, 30));
  }
  // No word of a nutrient table is broken over two lines, and no amount leaves its cell.
  for (const cell of document.querySelectorAll('.nt-table td, .nt-table th')) {
    const text = cell.firstChild;
    if (!text || text.nodeType !== 3 || !cell.getClientRects().length) continue;
    for (const word of text.data.matchAll(/[^\s-]+/g)) {
      const range = document.createRange();
      range.setStart(text, word.index); range.setEnd(text, word.index + word[0].length);
      if (new Set([...range.getClientRects()].map(b => Math.round(b.top))).size > 1) out.push('a broken word: ' + word[0]);
    }
    if (cell.scrollWidth > cell.clientWidth + 1) out.push('a nutrient cell is cut off: ' + text.data);
  }
  return out.slice(0, 5);
});
for (const width of [1920, 1280, 390]) {
  test('no page or dialog of the area scrolls sideways or is cut off at ' + width + ' px', async () => {
    await page.setViewportSize({width, height: width < 500 ? 844 : 1000});
    try {
      const recipe = (await agent('recipes.list')).recipes.at(-1).id, meal = (await agent('meals.list')).meals.at(-1).id;
      for (const p of ['/foods/recipes', '/foods/recipes/rcp-0001', '/foods/recipes/' + recipe, '/foods/recipes/' + recipe + '/edit', '/foods/custom', '/foods/custom/cf-0002', '/foods/meals', '/foods/meals?meal=' + meal, '/foods/meals?meal=' + meal + '&edit=1',
        '/foods/repeat', '/foods/suggest?date=2026-11-17', '/foods/finder?n=protein&source=branded', '/foods/search?q=soup&food=' + recipe]) {
        await go(p);
        assert.equal(await page.locator('.page-error').count(), 0, p);
        assert.equal(await page.locator('h1').count(), 1, p + ' has one title');
        await page.locator('main details.fd-all:not([open]) > summary').evaluateAll(all => all.forEach(s => s.click()));
        await page.waitForTimeout(100);
        assert.deepEqual(await spills(), [], p);
      }
      await go('/diary/' + TODAY + '?add=food&q=soup');
      await act(dlg('Add Food to Diary').locator('tr.result').first());
      await dlg('Add Food to Diary').locator('.fd-all summary').click();
      await dlg('Add Food to Diary').locator('.fd-all .nt-table').first().waitFor({state: 'visible', timeout: 5000});
      assert.deepEqual(await spills(), [], 'Add Food');
      await go('/foods/custom');
      await act(btn(page, 'CREATE FOOD'));
      assert.deepEqual(await spills(), [], 'Create Custom Food');
      await go('/foods/recipes');
      await act(btn(page, 'IMPORT RECIPE'));
      await dlg('Import a recipe').getByLabel('Recipe text').fill('1 cup rice\n2 eggs\n1 cup unobtainium');
      await act(btn(dlg('Import a recipe'), 'FIND THE FOODS'));
      assert.deepEqual(await spills(), [], 'Import a recipe');
    } finally { await page.setViewportSize({width: 1920, height: 1000}); }
  });
}

test('no console error, and no stray null, undefined or NaN on any page', () => {
  for (const p of pages) {
    assert.deepEqual(p.morselog.errors, []);
    assert.deepEqual(p.morselog.strays, []);
  }
});
