'use strict';
// Browser tests of a food whose restaurant publishes no weight (Playwright + node:test): logging, editing, copying, a saved
// meal, a repeating item, the printed report, the CSV file, the shared view and the food's own details, at 1920, 1280 and
// 390 px. No page may put a number of grams beside such a food, nor a total weight beside a meal that holds one.
//
//   node --test apps/morselog/tests/browser/no-weight.test.cjs
//
// The food is added to a throwaway copy of the App (support/no-weight-food.json). Every write is read back through a separate
// Agent MCP connection. The tests build on each other's entries and run in order. They write no evidence; MORSELOG_LOOK_DIR
// keeps a picture of each page.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {startMorselog} = require('./support/host.cjs');
const {launch, openPage, idle, visit, mark, writesSince} = require('./support/browser.cjs');

const FOODS = path.join(__dirname, 'support', 'no-weight-food.json'), TODAY = '2026-11-18', DAY = '2026-11-16', NEXT = '2026-11-19';
const ID = 'rst-test-1', NAME = 'Test Grill, Harbor fish taco', WORDS = 'harbor fish taco';
let host, browser, context, page;
const T = name => 'morselog.' + name, agent = (name, args = {}) => host.agent.call(T(name), args);
const dlg = title => page.locator('dialog.modal[open]').filter({has: page.locator('.modal-title', {hasText: title})});
const btn = (scope, name) => scope.getByRole('button', {name, exact: true});
async function act(locator) { await locator.click(); await idle(page); }
const go = p => visit(page, host.url, p);
const mine = day => Object.values(day.meals).flat().filter(e => e.food.id === ID);
function committed(since, name) {
  const w = writesSince(page, since).filter(c => c.name === T(name)).pop();
  assert.ok(w, 'the GUI sent ' + name);
  assert.equal(w.result && w.result.status, 'committed', name + ': ' + JSON.stringify(w.result).slice(0, 400));
  return w;
}
// The text of a part of the page that is about the food alone: it says the weight is not listed (unless `silent`) and has no
// gram weight. Amounts of nutrients are not weights, so the parts are chosen without them.
async function weightless(locator, silent = false) {
  const text = (await locator.innerText()).replace(/\u00a0/g, ' ');
  if (!silent) assert.match(text, /weight not listed/i);
  assert.doesNotMatch(text, /\d\s*g\b|\bnull\b|NaN|undefined/, text.slice(0, 300));
  return text;
}
async function look(name) {
  if (process.env.MORSELOG_LOOK_DIR) { fs.mkdirSync(process.env.MORSELOG_LOOK_DIR, {recursive: true}); await page.screenshot({path: path.join(process.env.MORSELOG_LOOK_DIR, name + '.png'), fullPage: true}); }
}

test.before(async () => {
  host = await startMorselog({seed: 'default', foods: FOODS});
  browser = await launch();
  context = await browser.newContext({viewport: {width: 1280, height: 1000}});
  page = await openPage(context);
  await page.goto(host.accessUrl);
  await idle(page);
});
test.after(async () => {
  if (browser) await browser.close();
  if (host) await host.close();
});

test('log it: servings are the only unit, and no weight is shown or made up', async () => {
  await go('/diary/' + TODAY);
  await act(btn(page, 'Add food to Lunch'));
  const d = dlg('Add Food to Diary');
  await d.getByLabel('Search foods').fill(WORDS);
  await act(btn(d, 'SEARCH'));
  await act(d.locator('tr.result[data-food-id="' + ID + '"]'));
  assert.deepEqual(await d.locator('.unit-select option').allInnerTexts(), ['serving'], 'the unit is the serving, without a number of grams');
  assert.equal(await d.locator('.grams').innerText(), 'Weight not listed');
  assert.match(await d.locator('.no-weight').innerText(), /does not publish what a serving weighs/);
  await d.locator('.food-detail .amount-input').fill('1.5');
  assert.equal(await d.locator('.preview-energy .preview-value').innerText(), '645 kcal');
  assert.equal(await d.locator('.preview-protein .preview-value').innerText(), '31.5 g');
  assert.match(await d.locator('.fd-source-name').innerText(), /^Test Grill menu table name: Harbor Fish Taco, Tacos & More$/);
  await look('add-food');
  const m = mark(page);
  await act(btn(d, 'ADD TO DIARY'));
  committed(m, 'entries.add');
  const [entry] = mine(await agent('diary.get', {date: TODAY}));
  assert.deepEqual([entry.amount, entry.unit, entry.grams, entry.energy, entry.meal], [1.5, 'serving', null, 645, 'lunch']);
  const row = page.locator('[data-entry-id="' + entry.id + '"]');
  assert.equal(await weightless(row.locator('.e-unit')), 'serving, weight not listed');
  assert.equal((await row.locator('.e-energy').innerText()).trim(), '645');
  await look('diary');
});

test('edit it: the amount changes in servings, and the values follow', async () => {
  await go('/diary/' + TODAY);
  const [before] = mine(await agent('diary.get', {date: TODAY}));
  await act(page.locator('[data-entry-id="' + before.id + '"]'));
  const d = dlg('Edit Diary Entry');
  assert.deepEqual(await d.locator('.unit-select option').allInnerTexts(), ['serving']);
  assert.equal(await d.locator('.grams').innerText(), 'Weight not listed');
  await d.getByLabel('Amount', {exact: true}).fill('');
  assert.equal(await d.locator('.grams').innerText(), '', 'nothing is said about an amount that is missing');
  await d.getByLabel('Amount', {exact: true}).fill('2');
  assert.equal(await d.locator('.preview-energy .preview-value').innerText(), '860 kcal');
  await look('edit-entry');
  const m = mark(page);
  await act(btn(d, 'SAVE'));
  assert.deepEqual(Object.keys(committed(m, 'entries.update').args).filter(k => !['request_id', 'expected_version'].includes(k)), ['entry_id', 'amount']);
  const [after] = mine(await agent('diary.get', {date: TODAY}));
  assert.deepEqual([after.amount, after.grams, after.energy], [2, null, 860]);
});

test('copy it with its meal to another day', async () => {
  await go('/diary/' + TODAY);
  await act(btn(page, 'Copy Lunch'));
  const d = dlg('Copy Lunch');
  await d.getByLabel('Copy to date').fill(NEXT);
  const m = mark(page);
  await act(btn(d, 'COPY'));
  committed(m, 'entries.copy');
  const [copied] = mine(await agent('diary.get', {date: NEXT}));
  assert.deepEqual([copied.amount, copied.unit, copied.grams, copied.energy], [2, 'serving', null, 860]);
  await go('/diary/' + NEXT);
  await weightless(page.locator('[data-entry-id="' + copied.id + '"] .e-unit'));
});

test('a saved meal that holds it has no total weight, on its page, in its editor and when it is logged', async () => {
  await go('/foods/meals?new=1');
  await page.getByLabel('Meal name').fill('Taco night');
  await act(btn(page, 'ADD FOODS'));
  let d = dlg('Add Foods');
  for (const [words, unit, amount] of [[WORDS, 'serving', '2'], ['bananas raw', 'g', '100']]) {
    await d.getByLabel('Search foods').fill(words);
    await act(btn(d, 'SEARCH'));
    await act(d.locator('tr.result').first());
    await d.locator('.food-detail .amount-input').fill(amount);
    await d.locator('.food-detail .unit-select').selectOption(unit);
    await act(btn(d, 'ADD FOOD'));
  }
  await act(btn(d, 'DONE'));
  await page.waitForTimeout(400); await idle(page);
  const row = page.locator('.food-list tr[data-food-id="' + ID + '"]');
  assert.deepEqual([await row.locator('.fl-energy').innerText(), await row.locator('.fl-weight').innerText()], ['860 kcal', 'Not listed']);
  assert.equal(await row.locator('.fl-src').innerText(), 'Restaurant');
  assert.match(await page.locator('.food-list tfoot').innerText(), /Not available/, 'no part of a total is passed off as the whole');
  assert.ok(await page.locator('.table-scroll:has(> .food-list)').evaluate(x => x.scrollWidth <= x.clientWidth), 'the row, with its remove button, fits at 1280 px');
  assert.match(await page.locator('.facts-serving').innerText(), /1 meal \(total weight not available\)/);
  await look('meal-editor');
  let m = mark(page);
  await act(btn(page, 'SAVE MEAL').first());
  const {meal} = committed(m, 'meals.save').result;
  assert.equal(meal.grams, null);
  assert.match(await page.locator('.detail-head .page-desc').innerText(), /^2 foods · total weight not available · [\d,]+ kcal/);
  await weightless(page.locator('.ingredients tbody tr').filter({hasText: NAME}));
  await look('meal');
  await act(btn(page, 'Log this meal'));
  d = dlg('Log Taco night');
  await d.getByLabel('Times').fill('2');
  assert.equal((await d.locator('.form-note').innerText()), Math.round(meal.energy * 2).toLocaleString('en-US') + ' kcal in all, total weight not available.');
  await d.getByLabel('Date').fill(NEXT);
  const had = mine(await agent('diary.get', {date: NEXT})).length;
  m = mark(page);
  await act(btn(d, 'ADD TO DIARY'));
  committed(m, 'meals.log');
  assert.equal(mine(await agent('diary.get', {date: NEXT})).length, had + 1);
  // The same meal from Add Food's Meals tab.
  await go('/diary/' + TODAY + '?add=food&scope=meals&q=Taco');
  d = dlg('Add Food to Diary');
  await act(d.locator('tr.result').first());
  assert.match(await d.locator('.fd-form .grams').innerText(), /^[\d,]+ kcal, total weight not available$/);
  // It can be edited again: the energy of each row is worked out without a weight.
  await go('/foods/meals?meal=' + meal.id + '&edit=1');
  await row.locator('.amount-input').fill('3');
  assert.equal(await row.locator('.fl-energy').innerText(), '1,290 kcal');
});

test('a recipe says why it cannot use it', async () => {
  await go('/foods/recipes/new');
  await act(btn(page, 'ADD INGREDIENTS'));
  const d = dlg('Add Ingredients');
  await d.getByLabel('Search foods').fill(WORDS);
  await act(btn(d, 'SEARCH'));
  await act(d.locator('tr.result[data-food-id="' + ID + '"]'));
  assert.match(await d.locator('.food-detail .inline-error').innerText(), /has no published weight, so a recipe cannot use it/);
  assert.equal(await btn(d, 'ADD INGREDIENT').isDisabled(), true);
});

test('a repeating item counts it in servings', async () => {
  await go('/foods/search?food=' + ID);
  const label = page.locator('.facts-card');
  assert.match((await label.locator('.facts-serving').innerText()).replace(/\s+/g, ' '), /^Per serving Weight not listed$/i);
  assert.equal(await label.locator('.facts-energy strong').innerText(), '430');
  await page.locator('.fs-detail .amount-input').fill('2');
  assert.match((await label.locator('.facts-serving').innerText()).replace(/\s+/g, ' '), /^Per 2 servings/i);
  assert.equal(await label.locator('.facts-energy strong').innerText(), '860');
  await look('food-details');
  await act(btn(page, 'Repeat…'));
  const m = mark(page);
  await act(btn(dlg('Repeat a food'), 'REPEAT THIS FOOD'));
  const {repeat} = committed(m, 'repeats.save').result;
  assert.deepEqual([repeat.amount, repeat.grams, repeat.energy], [2, null, 860]);
  await go('/foods/repeat');
  assert.equal(await weightless(page.locator('.repeat-table tr[data-repeat-id="' + repeat.id + '"] .rt-amount')), '2 serving, weight not listed');
  await weightless(page.locator('.due-list li[data-repeat-id="' + repeat.id + '"]'));
  await look('repeat');
});

test('the Oracle and Suggest Food name its serving without a weight', async () => {
  await agent('favorites.set', {food_id: ID, favorite: true, request_id: 'fav-1', expected_version: (await agent('diary.get')).version});
  await go('/foods/finder?n=protein&per=serving&source=favorites');
  await weightless(page.locator('.finder-table tr[data-food-id="' + ID + '"] .ft-serving'));
  await go('/foods/finder?n=protein&source=favorites');
  assert.equal(await page.locator('.finder-table tr[data-food-id="' + ID + '"]').count(), 0, 'nothing is known for 100 g');
});

test('the printed report, the CSV file and the shared view', async () => {
  await go('/trends/print?from=' + TODAY + '&to=' + TODAY + '&parts=foods');
  const line = page.locator('.sheet-foods li').filter({hasText: NAME});
  assert.equal(await weightless(line.locator('.sheet-amount'), true), '2 serving');
  assert.match(await line.innerText(), /860/);
  await page.emulateMedia({media: 'print'});
  await weightless(line.locator('.sheet-amount'), true);
  await look('print');
  await page.emulateMedia({media: 'screen'});
  const {text} = await agent('reports.export', {kind: 'diary', from: TODAY, to: TODAY, nutrients: ['energy']});
  assert.match(text.split(/\r?\n/).find(l => l.includes('Harbor fish taco')), /,2,serving,,860,$/);
  const share = (await agent('shares.list')).shares.find(s => s.status === 'active' && s.scopes.includes('diary'));
  await go('/more/sharing/preview/' + share.id + '?date=' + TODAY);
  const row = page.locator('.preview-foods tr').filter({hasText: NAME});
  assert.equal(await weightless(row.locator('td').nth(1)), '2 serving (weight not listed)');
  await look('shared-view');
});

test('every page with it holds at 1920 and 390 px', async () => {
  const meal = (await agent('meals.list', {query: 'Taco night'})).meals[0];
  for (const width of [1920, 390]) {
    await page.setViewportSize({width, height: 1000});
    for (const p of ['/diary/' + TODAY, '/foods/meals?meal=' + meal.id, '/foods/meals?meal=' + meal.id + '&edit=1', '/foods/search?food=' + ID, '/foods/repeat', '/trends/print?from=' + TODAY + '&to=' + TODAY + '&parts=foods', '/diary/' + TODAY + '?add=food&q=' + encodeURIComponent(WORDS)]) {
      await go(p);
      if (p.includes('add=food')) await act(dlg('Add Food to Diary').locator('tr.result').first());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), p + ' at ' + width);
      await look(width + p.replace(/[^a-z]+/gi, '-').slice(0, 40));
    }
  }
});

// The food above is made up; this one is in the catalog, as its restaurant publishes it.
test('a real one: found by the name of its chain at 390 px, logged, summed, saved with its meal and ranked', async () => {
  const REAL = 'rst-12684', real = (await agent('foods.get', {food_id: REAL})).food;
  assert.equal(real.per, 'serving');
  await page.setViewportSize({width: 390, height: 844});
  try {
    await go('/diary/' + TODAY);
    await act(btn(page, 'Add food to Dinner'));
    const d = dlg('Add Food to Diary');
    await d.getByLabel('Search foods').fill('chick-fil-a');
    await act(btn(d, 'SEARCH'));
    const names = await d.locator('tr.result .r-name').allInnerTexts();
    assert.ok(names.length === 20 && names.every(n => /^Chick-fil-A, /i.test(n)), 'every result is of the chain: ' + names.join(' | '));
    assert.deepEqual(await d.locator('tr.result td, tr.result button').evaluateAll(all => all.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.innerText)), [], 'no name is cut off');
    await look('chain-390');
    await act(d.locator('tr.result[data-food-id="' + REAL + '"]'));
    await d.locator('.food-detail .amount-input').fill('2');
    await act(btn(d, 'ADD TO DIARY'));
  } finally { await page.setViewportSize({width: 1280, height: 1000}); }
  const dinner = (await agent('diary.get', {date: TODAY})).meals.dinner, sum = Math.round(dinner.reduce((a, e) => a + e.energy, 0));
  assert.deepEqual(dinner.filter(e => e.food.id === REAL).map(e => [e.amount, e.unit, e.grams, e.energy]), [[2, 'serving', null, 2 * real.nutrients.energy]]);
  await go('/diary/' + TODAY);
  assert.match(await page.locator('.meal[data-meal="dinner"] .meal-sum').innerText(), new RegExp('^' + sum.toLocaleString('en-US') + ' kcal'));
  await act(btn(page, 'Save Dinner as a meal'));
  const d = dlg('Save a diary meal');
  await d.getByLabel('Name').fill('Nuggets for two');
  const m = mark(page);
  await act(btn(d, 'SAVE MEAL'));
  assert.equal(committed(m, 'meals.save').result.meal.grams, null);
  await go('/foods/finder?n=protein&per=serving&source=restaurant');
  assert.ok(await page.locator('.finder-table tbody tr').count() >= 20);
  assert.doesNotMatch(await page.locator('.finder-table').innerText(), /\bnull\b|NaN|undefined/);
  await look('finder-restaurants');
});

test('nothing went wrong on the way: no console error, no stray null or NaN', () => {
  assert.deepEqual(page.morselog.errors, []);
  assert.deepEqual(page.morselog.strays, []);
});
