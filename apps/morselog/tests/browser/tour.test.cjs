'use strict';
// A person's tour of the workflows added in version 2, from the diary toolbar and the rail to the visible result:
//   node --test apps/morselog/tests/browser/tour.test.cjs   (inside the Playwright image; see gui/README.md)
// Each test writes an ordered screenshot sequence in apps/morselog/evidence/sequences/<workflow>/, as gui.test.cjs does,
// and reads every change back through a separate Agent MCP connection. The finer checks are in the area tests.
const test = require('node:test');
const assert = require('node:assert/strict');
const {startMorselog} = require('./support/host.cjs');
const {launch, openPage, idle, visit, mark, writesSince, Sequence, VIEWPORT} = require('./support/browser.cjs');

const TODAY = '2026-11-18', DAY = '2026-11-16';
let host, browser, context, page, seq = 0;
const app = (name, args = {}) => host.agent.call('morselog.' + name, args);
const btn = (scope, name) => scope.getByRole('button', {name, exact: true});
const dlg = title => page.locator('dialog.modal[open]').filter({has: page.locator('.modal-title', {hasText: title})});
const act = async target => { await target.click(); await idle(page); };
const go = path => visit(page, host.url, path);
const type = async (field, text) => { await field.fill(text); await page.waitForTimeout(350); await idle(page); };
const tour = (workflow, title) => new Sequence(workflow, title, 'tour.test.cjs');
function committed(since, name) {
  const w = writesSince(page, since).filter(c => c.name === 'morselog.' + name).at(-1);
  assert.equal(w && w.result && w.result.status, 'committed', name + ': ' + JSON.stringify(w && w.result).slice(0, 300));
  return w.result;
}
async function event(operation, payload) {
  const s = await host.infra.call('env.snapshot');
  const r = await host.infra.call('env.apply_event', {expected_version: s.version, event: {event_id: 'evt-tour-' + ++seq, at: s.snapshot.virtual_now, operation: 'morselog.' + operation, payload}});
  assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300));
}
// Find a food in a dialog, set the amount and press the button.
async function pick(d, query, amount, unit, button) {
  await d.getByLabel('Search foods').fill(query);
  await act(btn(d, 'SEARCH'));
  await act(d.locator('tr.result').first());
  await d.locator('.amount-input').fill(String(amount));
  if (unit) await d.locator('.unit-select').selectOption(unit);
  await act(btn(d, button));
}
const openRail = async (group, item) => {
  const toggle = page.locator('.nav-toggle', {hasText: group});
  if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
  await act(page.locator('.rail').getByRole('link', {name: item, exact: true}));
};

test.before(async () => {
  host = await startMorselog({seed: 'default'});
  browser = await launch();
  context = await browser.newContext({viewport: VIEWPORT, acceptDownloads: true});
  page = await openPage(context);
  await page.goto(host.accessUrl);
  await idle(page);
});
test.after(async () => {
  if (browser) await browser.close();
  if (host) await host.close();
});

test('tour: exercise from the diary toolbar, its energy in the day, edit and delete', async () => {
  const s = tour('exercise', 'Exercise');
  await go('/diary/' + TODAY);
  const before = (await app('diary.get', {date: TODAY})).expenditure.total;
  let m = mark(page);
  await act(btn(page, 'EXERCISE'));
  let d = dlg('Add Exercise');
  await s.step(page, 'headings', 'EXERCISE in the toolbar: the 22 headings of the Compendium', {since: m});
  m = mark(page);
  await type(d.getByLabel('Search activities'), 'bicycling general');
  await act(d.locator('.ex-row[data-code="01014"]'));
  await d.getByLabel('Minutes').fill('40');
  const {weight_kg} = await app('exercise.search', {date: TODAY, limit: 1}), burn = Math.round(7 * weight_kg * 40 / 60);
  assert.equal(await d.locator('.ex-burn-value').innerText(), burn + ' kcal');
  await s.step(page, 'chosen', 'Search “bicycling general”, choose it, 40 minutes: the burn follows from the weight in effect that day', {since: m, readback: 'MET 7 × ' + weight_kg + ' kg × 40/60 h = ' + burn + ' kcal'});
  m = mark(page);
  await act(btn(d, 'ADD TO DIARY'));
  const {exercise} = committed(m, 'exercise.add'), row = page.locator('.entry[data-exercise-id="' + exercise.id + '"]');
  assert.match(await row.innerText(), /Bicycling, general[\s\S]*40[\s\S]*−\d+/);
  const day = await app('diary.get', {date: TODAY});
  assert.ok(day.expenditure.total > before && day.exercise.some(x => x.id === exercise.id));
  await row.scrollIntoViewIfNeeded();
  await s.step(page, 'added', 'ADD TO DIARY: the exercise is a row of the day, and Expenditure rises', {since: m, readback: 'diary.get: expenditure ' + Math.round(before) + ' to ' + Math.round(day.expenditure.total) + ' kcal'});
  m = mark(page);
  await act(row);
  d = dlg('Edit Exercise');
  await d.getByLabel('I know the energy burned').check();
  await d.getByLabel('Energy burned, kcal').fill('280');
  await d.getByLabel('Minutes').fill('42.5');
  await act(btn(d, 'SAVE'));
  assert.match(await row.innerText(), /42\.5\s+minutes/, 'the row shows the minutes as they were entered');
  assert.equal(committed(m, 'exercise.update').exercise.kcal, 280);
  await s.step(page, 'edited', 'Open the row, enter 42.5 minutes and 280 kcal of one’s own, SAVE', {since: m, readback: 'exercise.list: 280 kcal, entered by the person'});
  m = mark(page);
  await act(row);
  await act(btn(dlg('Edit Exercise'), 'DELETE'));
  await act(btn(dlg('Delete this exercise?'), 'Delete'));
  committed(m, 'exercise.delete');
  assert.equal(await row.count(), 0);
  await s.step(page, 'deleted', 'DELETE and confirm: the row is gone', {since: m, readback: 'exercise.list: ' + (await app('exercise.list', {from: TODAY, to: TODAY})).exercise.length + ' left on the day'});
  s.write();
});

test('tour: water on the diary card', async () => {
  const s = tour('water', 'Water');
  await go('/diary/' + TODAY);
  const card = page.locator('.water-card'), ml = async () => (await app('water.get', {date: TODAY})).water.ml, start = await ml();
  await s.step(page, 'start', 'The water card beside the diary', {readback: 'water.get: ' + start + ' ml'});
  let m = mark(page);
  await act(card.locator('.glass-add').first());
  assert.equal(await ml(), start + committed(m, 'water.add').added.ml);
  await s.step(page, 'glass', 'Press the next empty glass: it fills, and the Water row of the nutrient table counts it', {since: m, readback: 'water.get: ' + await ml() + ' ml'});
  await act(btn(card, 'ADD CUSTOM'));
  await s.step(page, 'other-amount', 'ADD CUSTOM: any amount, and the entries of the day to remove');
  await page.keyboard.press('Escape');
  m = mark(page);
  await act(card.locator('.glass-remove').last());
  committed(m, 'water.remove');
  assert.equal(await ml(), start);
  await s.step(page, 'removed', 'Press the full glass: it empties', {since: m, readback: 'water.get: ' + await ml() + ' ml'});
  await act(btn(card, 'WATER SETTINGS'));
  await s.step(page, 'settings', 'WATER SETTINGS: unit, daily goal and glass sizes');
  await page.keyboard.press('Escape');
  s.write();
});

test('tour: a fast from the toolbar, its timer, and ending it', async () => {
  const s = tour('fasting', 'Fasting');
  await go('/diary/' + TODAY);
  let m = mark(page);
  await act(btn(page, 'FAST'));
  let d = dlg('Start a fast');
  await d.getByRole('radio', {name: /16:8/}).check();
  await d.getByLabel('Start time').fill('06:30');
  await s.step(page, 'start-form', 'FAST in the toolbar: 16:8, started at 6:30 this morning');
  await act(btn(d, 'START'));
  const {fast} = committed(m, 'fasting.start');
  assert.match(await page.locator('.entry[data-fast-id="' + fast.id + '"]').innerText(), /Fast in progress, 16:8/);
  await page.locator('.entry[data-fast-id="' + fast.id + '"]').scrollIntoViewIfNeeded();
  await s.step(page, 'running', 'START: the running fast is a row of the day, and the day card says so', {since: m, readback: 'fasting.get: ' + fast.id + ', goal 16 h, 2.5 h so far'});
  await openRail('More', 'Fasting');
  assert.match(await page.locator('main').innerText(), /2 h 30 min/);
  await s.step(page, 'timer', 'Rail: More, Fasting: the timer on the App’s clock, statistics and history');
  m = mark(page);
  await act(btn(page, 'END FAST'));
  d = dlg('End fast');
  await d.getByLabel('Note').fill('Ended early for a work breakfast');
  await act(btn(d, 'END FAST'));
  assert.equal(committed(m, 'fasting.end').fast.hours, 2.5);
  await s.step(page, 'ended', 'END FAST with a note: it is in the history with its length', {since: m, readback: 'fasting.list: ' + (await app('fasting.list', {limit: 1})).total + ' finished fasts'});
  s.write();
});

test('tour: create a recipe, rescale it, refuse a cycle, import one from text', async () => {
  const s = tour('recipe-editor', 'Recipe editor and import');
  await go('/foods/recipes');
  await act(page.getByRole('link', {name: 'CREATE RECIPE'}));
  await page.getByLabel('Recipe name').fill('Berry oats (tour)');
  await act(btn(page, 'ADD INGREDIENTS'));
  let d = dlg('Add Ingredients');
  await pick(d, 'blueberries raw', 200, 'g', 'ADD INGREDIENT');
  await pick(d, 'milk whole', 400, 'g', 'ADD INGREDIENT');
  await s.step(page, 'ingredients', 'CREATE RECIPE, a name, ADD INGREDIENTS: 200 g blueberries and 400 g whole milk');
  await act(btn(d, 'DONE'));
  await page.getByLabel('Servings in the recipe').fill('4');
  await page.waitForTimeout(400); await idle(page);
  await s.step(page, 'live-nutrition', 'DONE, 4 servings: the nutrition of one serving is worked out as you type');
  let m = mark(page);
  await act(btn(page, 'SAVE RECIPE').first());
  const made = committed(m, 'recipes.create').recipe;
  await s.step(page, 'saved', 'SAVE RECIPE opens it', {since: m, readback: 'recipes.get ' + made.id + ': version 1, 4 servings'});
  m = mark(page);
  await act(page.getByRole('link', {name: 'Edit recipe'}));
  await page.getByLabel('Servings in the recipe').fill('6');
  await act(btn(page, 'SAVE CHANGES').first());
  const changed = committed(m, 'recipes.update').recipe;
  assert.deepEqual([changed.version, changed.servings], [2, 6]);
  await s.step(page, 'rescaled', 'Edit recipe, 6 servings instead of 4, SAVE CHANGES: version 2; days logged earlier keep version 1', {since: m, readback: 'recipes.get: version 2, 6 servings'});

  // The approved error case: a recipe that would contain itself.
  const lentil = 'rcp-0015', version = (await host.infra.call('env.snapshot')).version;
  await app('recipes.update', {recipe_id: made.id, ingredients: [{food_id: lentil, amount: 100, unit: 'g'}], request_id: 'tour-cycle-1', expected_version: version});
  await go('/foods/recipes/' + lentil + '/edit');
  await act(btn(page, 'ADD INGREDIENTS'));
  d = dlg('Add Ingredients');
  await act(d.getByRole('tab', {name: 'Recipes'}));
  await pick(d, 'Berry oats (tour)', 50, 'g', 'ADD INGREDIENT');
  await act(btn(d, 'DONE'));
  m = mark(page);
  await act(btn(page, 'SAVE CHANGES').first());
  assert.equal(writesSince(page, m).at(-1).result.status, 'recipe_cycle');
  await s.step(page, 'cycle', 'Berry oats now holds Lentil Soup. Putting Berry oats into Lentil Soup would make a circle: recipe_cycle, no new version', {since: m, readback: 'recipes.get ' + lentil + ': version ' + (await app('recipes.get', {recipe_id: lentil})).recipe.version});

  await go('/foods/recipes');
  await act(btn(page, 'IMPORT RECIPE'));
  d = dlg('Import a recipe');
  await d.getByLabel('Recipe text').fill('Weekend chili\nServes 5\n\n1 lb ground beef\n1 cup chopped onion\n2 cups kidney beans\n\nDirections\nBrown the beef.');
  m = mark(page);
  await act(btn(d, 'FIND THE FOODS'));
  await s.step(page, 'import-matched', 'IMPORT RECIPE: paste a recipe, FIND THE FOODS: each line with its food, amount and other matches', {since: m});
  if (await btn(d, 'USE THIS RECIPE').isEnabled()) await act(btn(d, 'USE THIS RECIPE'));
  assert.equal(await page.getByLabel('Recipe name').inputValue(), 'Weekend chili');
  m = mark(page);
  await act(btn(page, 'SAVE RECIPE').first());
  const chili = committed(m, 'recipes.create').recipe;
  await s.step(page, 'imported', 'USE THIS RECIPE fills the editor; SAVE RECIPE', {since: m, readback: 'recipes.get ' + chili.id + ': ' + chili.ingredients.length + ' ingredients, ' + chili.servings + ' servings'});
  s.write();
});

test('tour: save a diary meal, log it, and log what repeats', async () => {
  const s = tour('meals-repeats', 'Saved meals, repeating items and food suggestions');
  await go('/foods/meals');
  await s.step(page, 'meals', 'Rail: Foods, Custom Meals');
  await act(btn(page, 'FROM THE DIARY'));
  let d = dlg('Save a diary meal');
  await d.getByLabel('Name', {exact: true}).fill('Monday lunch (tour)');
  await d.getByLabel('Diary date').fill(DAY);
  await d.getByLabel('Diary meal').selectOption('lunch');
  let m = mark(page);
  await act(btn(d, 'SAVE MEAL'));
  const {meal} = committed(m, 'meals.save');
  await s.step(page, 'saved', 'FROM THE DIARY: the four foods of Monday’s lunch as one meal', {since: m, readback: 'meals.get ' + meal.id + ': ' + meal.item_count + ' foods'});
  m = mark(page);
  await act(btn(page, 'Log this meal'));
  d = dlg('Log Monday lunch');
  await d.getByLabel('Meal', {exact: true}).selectOption('lunch');
  await act(btn(d, 'ADD TO DIARY'));
  const logged = committed(m, 'meals.log').entries.length;
  await go('/diary/' + TODAY);
  await s.step(page, 'logged', 'Log this meal to today’s Lunch: each food is its own entry', {since: m, readback: 'diary.get: ' + logged + ' new entries in Lunch'});
  m = mark(page);
  const due = (await app('diary.get', {date: TODAY})).repeats_due;
  assert.ok(due.length >= 1);
  await act(page.locator('.banner-repeat').getByRole('button', {name: /^Log /}));
  committed(m, 'repeats.log');
  assert.deepEqual((await app('diary.get', {date: TODAY})).repeats_due, []);
  await s.step(page, 'repeats', 'The banner says ' + due.length + ' repeating item is due; Log item adds it', {since: m, readback: 'diary.get repeats_due: none left'});
  await openRail('Foods', 'Repeat Items');
  await s.step(page, 'repeat-page', 'Rail: Foods, Repeating Items: what is due on a day, and every item with its weekdays');
  await go('/diary/' + TODAY);
  await act(page.locator('main').getByRole('link', {name: 'SUGGEST FOOD'}));
  await s.step(page, 'suggest', 'SUGGEST FOOD on the diary: foods that fill the day’s gaps without passing a maximum');
  await openRail('Foods', 'Ask the Oracle');
  await s.step(page, 'finder', 'Rail: Foods, Ask the Oracle: foods ranked by one nutrient');
  s.write();
});

test('tour: weight goal, profile, macro schedule, a target for one day, display settings', async () => {
  const s = tour('goals-settings', 'Weight goal, profile, macro schedule and display settings');
  await go('/targets');
  const weight = page.locator('.weight-card'), profile = page.locator('.profile-card');
  await act(btn(weight, 'Update goal weight'));
  let d = dlg('Set a Weight Goal');
  await d.getByLabel('Goal weight in kg').fill('65');
  await d.getByLabel('Weekly rate in kg').fill('0.2');
  await s.step(page, 'goal-form', 'Targets, goal weight 65 kg at 0.2 kg a week: the energy it needs is worked out');
  let m = mark(page);
  await act(btn(d, 'SAVE GOAL'));
  const {goal} = committed(m, 'goals.set');
  await weight.scrollIntoViewIfNeeded();
  await s.step(page, 'goal-saved', 'SAVE GOAL: a new target version with that energy', {since: m, readback: 'targets.get: ' + (await app('targets.get')).energy.kcal + ' kcal; goals.get: ' + goal.goal_kg + ' kg'});
  m = mark(page);
  await profile.getByLabel('Activity level').selectOption('very');
  await act(btn(profile, 'SAVE PROFILE'));
  committed(m, 'profile.update');
  await profile.scrollIntoViewIfNeeded();
  await s.step(page, 'profile', 'Profile: activity level Very active, SAVE PROFILE', {since: m, readback: 'profile.get: ' + (await app('profile.get')).profile.activity_level});
  await openRail('More', 'Macro Scheduler');
  m = mark(page);
  await page.getByLabel('Saturday').selectOption({label: 'Lower carb day'});
  await act(btn(page, 'SAVE SCHEDULE'));
  committed(m, 'macros.set_schedule');
  await s.step(page, 'schedule', 'Rail: More, Macro Scheduler: Saturdays use “Lower carb day”; the next two weeks follow', {since: m});
  await go('/diary/' + TODAY);
  await act(page.locator('button.target-card'));
  d = page.locator('dialog.modal[open]');
  await d.getByText('Strength day').first().click();
  m = mark(page);
  await act(btn(d, 'SAVE'));
  committed(m, 'macros.set_day');
  assert.equal((await app('diary.get', {date: TODAY})).targets.plan.source, 'day');
  await s.step(page, 'day-target', 'TARGETS FOR THIS DAY on the diary: “Strength day” for today only', {since: m, readback: 'diary.get targets.plan: Strength day, this day'});
  await openRail('More', 'Display Settings');
  m = mark(page);
  await page.getByLabel('Snacks group name').fill('Treats');
  await act(btn(page, 'SAVE NAMES'));
  committed(m, 'settings.update');
  await s.step(page, 'display', 'Rail: More, Display Settings: Snacks renamed to Treats', {since: m});
  await go('/diary/' + TODAY);
  assert.equal(await page.locator('.meal[data-meal="snacks"] .meal-name').innerText(), 'Treats');
  await s.step(page, 'display-diary', 'The diary uses the new name');
  s.write();
});

test('tour: dashboard, charts, the 28-day report, export, print and snapshots', async () => {
  const s = tour('trends', 'Dashboard, trends and reports');
  await act(page.locator('.rail a[data-nav="dashboard"]'));
  await s.step(page, 'dashboard', 'Rail: Dashboard');
  await openRail('Trends', 'Charts');
  await page.getByLabel('Add a chart').selectOption('vitamin_c'); await idle(page);
  await s.step(page, 'charts', 'Rail: Trends, Charts: add Vitamin C');
  let m = mark(page);
  await openRail('Trends', 'Nutrition Report');
  const sodium = (await app('reports.summary', {last_days: 28, nutrients: ['sodium']})).nutrients[0];
  const row = page.locator('[data-nutrient="sodium"]');
  await row.scrollIntoViewIfNeeded();
  await s.step(page, 'report', 'Rail: Trends, Nutrition Report: the 28-day averages; sodium against the maximum in effect each day', {since: m, readback: 'reports.summary: sodium average ' + Math.round(sodium.average) + ' mg, ' + sodium.days_over + ' days over'});
  await page.getByLabel('Period', {exact: true}).selectOption('custom');
  await page.getByLabel('From', {exact: true}).fill('2026-11-10'); await page.getByLabel('To', {exact: true}).fill('2026-11-01');
  await act(btn(page, 'Show'));
  assert.match(await page.locator('.filter-card .inline-error').innerText(), /end date is before the start date/);
  await s.step(page, 'wrong-range', 'An end date before the start: the page says so and asks for nothing');
  await go('/trends/report');
  await act(btn(page, 'EXPORT'));
  const d = dlg('Export Your Records');
  await d.getByLabel('What to export').selectOption('diary');
  const [file] = await Promise.all([page.waitForEvent('download'), btn(d, 'DOWNLOAD').click()]);
  await idle(page);
  await s.step(page, 'export', 'EXPORT, foods, DOWNLOAD: a CSV file', {readback: 'downloaded ' + file.suggestedFilename()});
  await go('/trends/print');
  await s.step(page, 'print', 'Rail: Trends, Print Report: the sheet as it prints');
  await go('/trends/snapshots');
  await s.step(page, 'snapshots', 'Rail: Trends, Snapshots: two periods side by side');
  s.write();
});

test('tour: invite, accept, change and end a share; a second invitation refused; a proposal waits, then is accepted', async () => {
  const s = tour('sharing', 'Sharing with a professional');
  await openRail('More', 'Sharing');
  await s.step(page, 'start', 'Rail: More, Sharing: Ana Rivera’s active share and her proposals');
  await act(btn(page, '+ FIND A PROFESSIONAL'));
  let d = page.locator('dialog.modal[open]');
  await d.getByLabel('Dr. Grace Park').check();
  await d.locator('[data-scope="biometrics"] > label input').check();
  await d.getByLabel('Search measurements').fill('blood pressure');
  await d.getByLabel('Blood Pressure').check();
  await d.getByLabel('Last day of access').fill('2027-01-31');
  await s.step(page, 'invite-form', 'FIND A PROFESSIONAL: Dr. Grace Park may read the diary and blood pressure until Jan 31, 2027');
  let m = mark(page);
  await act(btn(d, 'SEND INVITATION'));
  const {share} = committed(m, 'shares.invite'), row = page.locator('[data-share="' + share.id + '"]');
  assert.deepEqual([share.status, share.biometric_kinds], ['invited', ['blood_pressure']]);
  const notices = async () => (await app('notices.outbound')).messages.filter(n => JSON.stringify(n).includes(share.id)).length;
  await row.scrollIntoViewIfNeeded();
  await s.step(page, 'invited', 'SEND INVITATION: the share is invited, and one Mail notice is written', {since: m, readback: 'shares.list ' + share.id + ': invited; notices.outbound: ' + await notices()});
  // The dialog no longer offers her, so the second invitation is sent as an agent would.
  const again = await app('shares.invite', {person_id: 'person-nephrologist-park', role: 'clinician', scopes: ['diary'], from: '2026-11-01', expires_on: '2027-01-31', request_id: 'tour-again-1', expected_version: (await host.infra.call('env.snapshot')).version}).catch(e => e);
  assert.match(JSON.stringify(again.status || again.code || again.message), /grant_exists/);
  await event('share.accepted', {grant_id: share.id});
  await go('/more/sharing');
  assert.equal(await row.getAttribute('data-status'), 'active');
  await s.step(page, 'accepted', 'She accepts (an Infra event): active. A second invitation to her is refused with grant_exists', {readback: 'shares.list: active'});
  await act(row.getByRole('link', {name: /^Preview/}));
  await s.step(page, 'preview', 'Preview: exactly what she can read, without the weight');
  await go('/more/sharing');
  m = mark(page);
  await act(row.getByRole('button', {name: 'End access'}));
  await act(btn(page.locator('dialog.modal[open]'), 'END ACCESS'));
  committed(m, 'shares.revoke');
  await s.step(page, 'ended', 'End access: revoked, with its own notice', {since: m, readback: 'shares.list: revoked; notices.outbound: ' + await notices()});
  m = mark(page);
  await act(page.getByRole('button', {name: 'Accept the Potassium target'}));
  d = page.locator('dialog.modal[open]');
  await s.step(page, 'proposal', 'Ana’s potassium proposal has waited for a decision; Accept shows what changes and from when');
  await act(btn(d, 'ACCEPT TARGET'));
  const accepted = committed(m, 'proposals.accept');
  assert.equal(accepted.target_version.set_by, 'professional');
  await s.step(page, 'accepted-target', 'ACCEPT TARGET: a target version set by the professional', {since: m, readback: 'targets.get ' + accepted.target_version.effective_from + ': potassium minimum ' + (await app('targets.get', {date: accepted.target_version.effective_from})).rows.find(r => r.nutrient === 'potassium').minimum + ' mg'});
  await openRail('More', 'Your Account');
  await s.step(page, 'account', 'Rail: More, Your Account');
  s.write();
});

test('no console errors and no stray text on the tour', () => {
  assert.deepEqual(page.morselog.errors, []);
  assert.deepEqual(page.morselog.strays, []);
});
