'use strict';
// Browser checks across the page areas (links no single area builds alone): a card's menu plans a dish and adds it to
// a hand-made list; the recipe page's Add to List uses the household's lists; Settings opens Meal Plan Rules and
// Labels; cookbook and organizer pages draw the recipe home's card (heart, stars, menu) and its writes are saved;
// Random on the home keeps the search; a Finder result opens the recipe page; a note-only meal shows wherever a meal is
// shown (planner, This week, the timeline). Each entry: async (s) => [ok, detail]; every write is read back over the
// independent Agent MCP connection. Run with: node tests/web-f2.cjs --group x
const assert = require('node:assert/strict');
const {sleep, WAIT, P} = require('./web-session.cjs');

const TODAY = '2026-11-08';
const call = (s, tool, args = {}) => s.mcp.call(P + tool, args);
const version = async s => (await call(s, 'household.get')).version;
const write = async (s, tool, args) => call(s, tool, {...args, expected_version: await version(s), request_id: 'x-' + Math.random().toString(36).slice(2)});
const press = async (s, loc) => { await loc.scrollIntoViewIfNeeded(); await s.press(loc); };
const settle = async s => { await s.idle(); await sleep(300); await s.idle(); };
const card = (s, root, id) => s.page.locator(root + ' [data-record-id="' + id + '"]');
const choose = async (s, label) => { const item = s.page.getByRole('menuitem', {name: label, exact: true}); await item.waitFor(WAIT); await press(s, item); };
const noOverflow = s => s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const drawer = async s => { if (s.phone && !(await s.page.evaluate(() => document.body.classList.contains('pw-drawer-open')))) await press(s, s.page.locator('.pw-burger')); };
async function hash(s, h) { await s.page.waitForFunction(x => location.hash === x, h, WAIT); await settle(s); }
// A free future meal of the household's plan (no meal planned there yet).
async function freeMeal(s, meal = 'dinner', from = 2) {
  for (let i = from; i < 30; i++) {
    const d = new Date(TODAY + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i); const date = d.toISOString().slice(0, 10);
    const slots = (await call(s, 'plan.get', {start: date, end: date})).slots;
    if (!slots.some(x => x.meal === meal && x.state !== 'cleared')) return {date, id: date + ':' + meal};
  }
  throw new Error('no free ' + meal);
}

const CHECKS = {
  async 'X1 a card\'s menu plans the dish (planner) and adds its lines to a hand-made list (shopping lists)'(s) {
    const list = await write(s, 'shopping.lists.set', {name: 'Corner shop'});
    await s.go('#/recipes');
    const first = s.page.locator('.pw-rgrid .pw-rcard').first(), id = await first.getAttribute('data-record-id');
    const r = (await call(s, 'recipes.get', {id})).recipe;
    await press(s, first.locator('.pw-home-actions>button')); await choose(s, 'Plan this');
    const plan = s.page.locator('dialog[open][data-operation="' + P + 'plan.slot.set"]'); await plan.waitFor(WAIT);
    const {date, id: slotId} = await freeMeal(s);
    await plan.locator('input[type=date]').fill(date);
    await plan.locator('label:has-text("Meal") select').first().selectOption('dinner');
    await press(s, plan.locator('button[type=submit]')); await plan.waitFor({state: 'detached', ...WAIT}); await settle(s);
    const slot = (await call(s, 'plan.get', {start: date, end: date})).slots.find(x => x.id === slotId);
    // Planning a dish opens the planner on that meal; the recipe home is one press away.
    const planned = {hash: await s.page.evaluate(() => location.hash), sheet: await s.page.locator('dialog[open]').first().innerText().catch(() => '')};
    await s.page.keyboard.press('Escape'); await s.go('#/recipes');
    const again = s.page.locator('.pw-rgrid .pw-rcard[data-record-id="' + id + '"]');
    await press(s, again.locator('.pw-home-actions>button')); await choose(s, 'Add to List');
    const d = s.page.getByRole('dialog', {name: 'Add to List', exact: true}); await d.waitFor(WAIT);
    await d.locator('select').selectOption(list.id);
    await press(s, d.locator('button[type=submit]')); await d.waitFor({state: 'detached', ...WAIT}); await settle(s);
    const lines = (await call(s, 'shopping.lists.get', {id: list.id})).list.lines;
    // The planner shows the dish on that day; the list page shows the lines.
    await s.go('#/mealplan?view=days&start=' + date);
    const meal = await s.page.locator(`[data-slot-wrap="${slotId}"]`).innerText();
    await s.go('#/shopping-lists/' + list.id);
    const page = await s.page.locator('main, #app').first().innerText();
    const ok = slot && slot.dishes.map(x => x.recipe_id).join() === id && meal.includes(r.title) &&
      planned.hash.startsWith('#/mealplan') && planned.sheet.includes(r.title) &&
      lines.length === r.lines.length && lines.every(l => r.lines.some(x => x.ingredient_id === l.ingredient_id)) &&
      lines.slice(0, 3).every(l => page.includes(l.name)) && await noOverflow(s);
    return [ok, {id, slot: slot?.dishes, planned: planned.hash, lines: lines.length, want: r.lines.length}];
  },

  async 'X2 the recipe page\'s Add to List offers the household\'s lists and writes onto the chosen one'(s) {
    const list = await write(s, 'shopping.lists.set', {name: 'Weekend market'});
    const id = (await call(s, 'recipes.search', {limit: 1, order_by: 'name'})).items[0].id;
    await s.go('#/recipes/' + id);
    await press(s, s.page.locator('.pw-rp-buttons .pw-kebab>button')); await choose(s, 'Add to List');
    const d = s.page.getByRole('dialog', {name: 'Add to List', exact: true}); await d.waitFor(WAIT);
    const names = await d.locator('select option').allInnerTexts();
    const lists = (await call(s, 'shopping.lists.get')).lists;
    await d.locator('select').selectOption(list.id);
    const boxes = d.locator('input[type=checkbox]'), n = await boxes.count();
    for (let i = 1; i < n; i++) await boxes.nth(i).uncheck();
    await press(s, d.locator('button[type=submit]')); await d.waitFor({state: 'detached', ...WAIT}); await settle(s);
    const got = (await call(s, 'shopping.lists.get', {id: list.id})).list.lines;
    const still = await s.page.evaluate(() => location.hash);
    return [JSON.stringify(names) === JSON.stringify(lists.map(l => l.name)) && got.length === 1 && still === '#/recipes/' + id, {names, got: got.length, still}];
  },

  async 'X3 Settings opens Meal Plan Rules (planner) and Labels (shopping)'(s) {
    await s.go('#/recipes');
    const open = async label => { await drawer(s); await press(s, s.page.locator('.pw-nav-settings>button')); await choose(s, label); };
    await open('Meal Plan Rules'); await hash(s, '#/mealplan/rules');
    const rules = await s.page.getByRole('heading', {name: 'Meal Plan Rules'}).count();
    await open('Labels'); await hash(s, '#/labels');
    const labels = await s.page.getByRole('heading', {name: 'Labels'}).count();
    await s.page.goBack(); await hash(s, '#/mealplan/rules');
    return [rules > 0 && labels > 0 && await noOverflow(s), {rules, labels}];
  },

  async 'X4 cookbook and organizer pages draw the home card: heart, five stars and menu; the heart is saved'(s) {
    const book = (await call(s, 'cookbooks.list')).cookbooks[0];
    await s.go('#/cookbooks/' + book.id); await s.page.waitForSelector('.pw-cb-grid [data-record-id]', WAIT);
    const look = async root => { const c = s.page.locator(root + ' [data-record-id]').first();
      return {id: await c.getAttribute('data-record-id'), hearts: await c.locator('.pw-heart').count(), stars: await c.locator('.pw-star').count(), menu: await c.locator('.pw-home-actions>button').count()}; };
    const inBook = await look('.pw-cb-grid');
    const before = (await call(s, 'recipes.get', {id: inBook.id})).recipe.favourite;
    await press(s, card(s, '.pw-cb-grid', inBook.id).locator('.pw-heart')); await settle(s);
    const after = (await call(s, 'recipes.get', {id: inBook.id})).recipe.favourite;
    const cat = (await call(s, 'organizers.list')).categories.find(c => c.recipe_count > 0);
    await s.go('#/recipes/category/' + cat.id); await s.page.waitForSelector('.pw-org-grid [data-record-id]', WAIT);
    const inCat = await look('.pw-org-grid');
    await press(s, card(s, '.pw-org-grid', inCat.id).locator('.pw-star').nth(3)); await settle(s);
    const rated = (await call(s, 'recipes.get', {id: inCat.id})).recipe.my_rating;
    const ok = [inBook, inCat].every(x => x.hearts === 1 && x.stars === 5 && x.menu === 1) && after === !before && rated === 4;
    return [ok, {inBook, inCat, before, after, rated}];
  },

  async 'X5 Random on the home keeps the search: the recipe it opens matches it'(s) {
    await s.go('#/recipes');
    const box = s.page.locator('.pw-rsearch-input');
    await box.fill('salad'); await settle(s);
    const matches = (await call(s, 'recipes.search', {query: 'salad', limit: 100})).items.map(r => r.id);
    await press(s, s.page.locator('.pw-home-random')); await s.page.waitForSelector('body[data-pw-recipe=open]', WAIT); await settle(s);
    const opened = (await s.page.evaluate(() => location.hash)).replace('#/recipes/', '').split('?')[0];
    return [matches.length > 1 && matches.includes(opened), {opened, matches: matches.length}];
  },

  async 'X6 a Recipe Finder result opens its recipe page, and Back returns to the Finder'(s) {
    await s.go('#/recipes/finder');
    const row = s.page.locator('.pw-finder-results a, .pw-finder-results button, .pw-finder-result a, .pw-finder-result button').first();
    await row.waitFor(WAIT);
    await press(s, row); await s.page.waitForSelector('body[data-pw-recipe=open]', WAIT); await settle(s);
    const at = await s.page.evaluate(() => location.hash), title = await s.page.locator('.pw-rhead h2').innerText();
    const id = at.replace('#/recipes/', '').split('?')[0], r = (await call(s, 'recipes.get', {id})).recipe;
    await s.page.goBack(); await s.page.waitForFunction(() => location.hash.startsWith('#/recipes/finder'), null, WAIT);
    return [/^#\/recipes\/rec-/.test(at) && title === r.title, {at, title}];
  },

  async 'X7 a note-only meal shows in the planner, This week and the timeline, without a recipe picture'(s) {
    const {date, id} = await freeMeal(s, 'lunch', 1);
    await write(s, 'plan.slot.set', {id, dishes: [], title: 'Lunch at the street fair', note: 'Bring cash'});
    // Another member's change to that meal reaches the household timeline (events cannot plan a note-only meal, so a
    // guest joining it is the timeline's case): its card names the meal and carries no recipe's picture.
    await s.event('guest.changed', {id, action: 'set', guest: {guest_id: 'guest-street-fair', name: 'Sam', constraints: []}, by: 'person-evan'});
    await s.go('#/mealplan?view=days&start=' + date);
    const meal = s.page.locator(`[data-slot-wrap="${id}"]`);
    const inPlan = {text: await meal.innerText(), tile: await meal.locator('.pw-plan-noteic').count(), img: await meal.locator('img').count()};
    await s.go('#/mealplan');
    const week = await s.page.locator('.pw-panel [data-panel=next]').innerText().catch(() => '');
    await s.go('#/timeline');
    const act = s.page.locator('.pw-act').filter({hasText: 'Sam'}).first();
    const timeline = {text: await act.innerText(), img: await act.locator('img').count(), nopic: await act.evaluate(n => n.classList.contains('nopic'))};
    const ok = inPlan.text.includes('Lunch at the street fair') && inPlan.tile === 1 && inPlan.img === 0 &&
      week.includes('Lunch at the street fair') && timeline.img === 0 && timeline.nopic && /Sam/.test(timeline.text) && await noOverflow(s);
    return [ok, {inPlan, week: week.slice(0, 200), timeline}];
  },
};

module.exports = {CHECKS};
