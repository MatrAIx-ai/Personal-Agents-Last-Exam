'use strict';
// Morselog GUI browser tests (Playwright + node:test), run from the repository root:
//
//   node --test apps/morselog/tests/browser/gui.test.cjs   (inside the Playwright image; see gui/README.md)
//
// One PALE Web Host runs on 127.0.0.1 with apps/morselog/seeds/default.json loaded through the Infra MCP. Steps
// are real clicks, keystrokes and page loads in Chromium. The error-code test also stages replies: it answers
// /api/call itself with page.route (each such reply carries injected_by_test, and steps.md labels it "response
// injected by the test"), cuts the connection, and sends one request the page cannot send through the page's own
// bridge module. Each GUI write is read back through a separate Agent MCP connection (or an Infra snapshot). The
// tests also write the ordered screenshot sequences in apps/morselog/evidence/sequences/<workflow>/ (NN-<step>.png
// and steps.md).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {startMorselog, APP_DIR} = require('./support/host.cjs');
const {launch, openPage, idle, visit, mark, writesSince, Sequence, VIEWPORT} = require('./support/browser.cjs');

const TODAY = '2026-11-18', COMPARISON = '2026-11-16';
const LATER = 'Coming in a later version';
const metaSource = fs.readFileSync(path.join(APP_DIR, 'gui', 'src', 'meta.js'), 'utf8');
const ERRORS = Function('return ' + metaSource.slice(metaSource.indexOf('{', metaSource.indexOf('export const ERRORS')), metaSource.indexOf('};', metaSource.indexOf('export const ERRORS')) + 1))();

let host, browser, context, page;
const pages = [];

const dlg = (p, title) => p.locator('dialog.modal[open]').filter({has: p.locator('.modal-title', {hasText: title})});
const btn = (scope, name) => scope.getByRole('button', {name, exact: true});
const entriesOf = day => Object.values(day.meals).flat();
const diary = date => host.agent.call('morselog.diary.get', {date});
// The meal header line the reference shows ("339 kcal • 10 g protein • 59 g carbs • 5 g fat"), worked out here from
// the App's entry views: whole numbers, a macro left out when no entry of the meal reports it.
function mealLine(entries) {
  const parts = [Math.round(entries.reduce((a, e) => a + (e.energy || 0), 0)) + ' kcal'];
  for (const k of ['protein', 'carbs', 'fat']) {
    const v = entries.map(e => e.macros ? e.macros[k] : null).filter(x => typeof x === 'number');
    if (v.length) parts.push(Math.round(v.reduce((a, x) => a + x, 0)) + ' g ' + k);
  }
  return parts.join(' • ');
}
// The page is dimmed from top to bottom while a dialog is open (not only the window).
const shade = p => p.evaluate(() => {
  const after = getComputedStyle(document.querySelector('.shell'), '::after');
  return {on: document.documentElement.classList.contains('has-modal'), content: after.content,
    height: Math.round(parseFloat(after.height)), page: document.documentElement.scrollHeight};
});
async function act(p, locator) { await locator.click(); await idle(p); }
async function newPage(p) { const pg = await openPage(context); pages.push(pg); if (p) await visit(pg, host.url, p); return pg; }
function lastWrite(p, since, name) {
  const w = writesSince(p, since).filter(c => !name || c.name === 'morselog.' + name);
  assert.ok(w.length, 'the GUI sent ' + name);
  return w[w.length - 1];
}
// The last write of `name` since a mark, which must have committed.
function committed(p, since, name) {
  const w = lastWrite(p, since, name);
  assert.equal(w.result && w.result.status, 'committed', name + ': ' + JSON.stringify(w.result).slice(0, 400));
  return w;
}

test.before(async () => {
  host = await startMorselog({seed: 'default'});
  browser = await launch();
  context = await browser.newContext({viewport: VIEWPORT});
  page = await openPage(context);
  pages.push(page);
});

test.after(async () => {
  if (browser) await browser.close();
  if (host) await host.close();
});

test('diary: today, day navigation, calendar, rail and later-version controls', async () => {
  const seq = new Sequence('diary', 'Diary: open, move between days, calendar, navigation rail');
  let m = mark(page);
  await page.goto(host.accessUrl);
  await idle(page);
  assert.equal(new URL(page.url()).pathname, '/diary/' + TODAY, 'the diary opens on the App’s today');
  assert.equal(new URL(page.url()).hash, '', 'the access token is removed from the address bar');
  const todayView = await diary(TODAY);
  assert.ok(todayView.account && todayView.account.display_name, 'diary.get reports the account');
  assert.equal(await page.locator('.account-name').innerText(), todayView.account.display_name, 'the account’s name from the App, in the top strip');
  assert.match(await page.locator('.account-chip').getAttribute('title'), new RegExp(todayView.account.timezone.replace(/_/g, ' ')));
  await seq.step(page, 'open-today', 'Open the access link; the diary opens on today, with the account’s name in the top strip', {since: m,
    readback: 'diary.get today = ' + todayView.date + ', account ' + todayView.account.display_name + ' (' + todayView.account.timezone + ')'});

  m = mark(page);
  await act(page, page.getByRole('link', {name: 'Previous day'}));
  assert.equal(new URL(page.url()).pathname, '/diary/2026-11-17');
  await seq.step(page, 'previous-day', 'Click the previous-day arrow', {since: m});

  m = mark(page);
  await act(page, page.locator('.date-btn'));
  assert.ok(await page.locator('.calendar').isVisible());
  assert.ok(await page.locator('.cal-day.has-food').count() > 10, 'days with food carry a dot (diary.range)');
  await seq.step(page, 'calendar', 'Open the calendar on the date card', {since: m});

  m = mark(page);
  await act(page, page.getByRole('button', {name: 'Mon, Nov 16, 2026', exact: true}));
  assert.equal(new URL(page.url()).pathname, '/diary/' + COMPARISON);
  const day = await diary(COMPARISON);
  assert.equal(await page.locator('.entry[data-entry-id]').count(), entriesOf(day).length);
  assert.equal(entriesOf(day).length, 14, 'the comparison day has 14 entries');
  assert.equal(await page.getByRole('heading', {level: 1}).innerText(), 'Diary, Mon, Nov 16, 2026', 'a page title for screen readers');
  assert.equal(await page.locator('h1.visually-hidden').evaluate(n => n.getBoundingClientRect().width <= 1), true, 'the title is not drawn');
  const numberLed = [];
  for (const e of entriesOf(day)) {
    const row = page.locator('.entry[data-entry-id="' + e.id + '"]');
    assert.equal(await row.locator('.e-amount').innerText(), String(Number(e.amount.toFixed(2))));
    // A portion whose label starts with a number reads "2 × 0.5 cup, chopped", not "2 0.5 cup, chopped".
    if (/^[\d.]/.test(e.unit)) {
      numberLed.push(e.unit);
      assert.ok((await row.locator('.e-unit').innerText()).startsWith('× ' + e.unit + ' — '), e.unit);
    }
  }
  assert.ok(numberLed.length >= 1, 'the comparison day has a portion that starts with a number (' + numberLed.join(', ') + ')');
  // The macro rows of the nutrient tables use the same basis as the energy card's bars, and say so.
  for (const [id, label] of [['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Fat']]) {
    const bar = await page.locator('.energy-right .macro', {has: page.locator('strong', {hasText: new RegExp('^' + label + '$')})}).locator('.macro-pct').innerText();
    const cell = page.locator('tr.n-row[data-nutrient="' + id + '"] .n-pct');
    assert.equal(await cell.innerText(), bar, label + ': one percent in the table and in the energy card');
    assert.equal(await cell.getAttribute('data-basis'), 'of the macro target');
    assert.match(await cell.getAttribute('title'), /% of the macro target, [\d.]+ g$/);
  }
  assert.match(await page.locator('tr.n-row[data-nutrient="sodium"] .n-pct').getAttribute('title'), /of the maximum, 1,500 mg$/, 'a maximum-only row says so');
  // Each meal header: energy, protein, carbs and fat of its entries, like the reference.
  const lines = {};
  for (const meal of ['breakfast', 'lunch', 'dinner', 'snacks']) {
    const shown = await page.locator('.meal[data-meal="' + meal + '"] .meal-sum').innerText();
    assert.equal(shown, mealLine(day.meals[meal]), meal + ' header line');
    assert.match(shown, /^\d+ kcal • \d+ g protein • \d+ g carbs • \d+ g fat$/, meal + ': every food of the day reports its macros');
    lines[meal] = shown;
  }
  await seq.step(page, 'comparison-day', 'Choose Mon, Nov 16 in the calendar: 14 foods in four meals, each meal header with energy and macros', {since: m,
    readback: 'diary.get 2026-11-16: 14 entries, ' + Math.round(day.energy.consumed) + ' kcal; Breakfast “' + lines.breakfast + '”'});

  m = mark(page);
  await act(page, page.getByRole('link', {name: 'Next day'}));
  assert.equal(new URL(page.url()).pathname, '/diary/2026-11-17');
  await act(page, page.getByRole('link', {name: 'Go to today'}));
  assert.equal(new URL(page.url()).pathname, '/diary/' + TODAY);
  await seq.step(page, 'back-to-today', 'Next-day arrow, then “Go to today” on the day card', {since: m});

  // Toolbar: Exercise and Fast are visibly disabled with the reason; the ⋯ menu lists the day actions.
  for (const name of ['EXERCISE', 'FAST']) {
    const b = btn(page, name);
    assert.equal(await b.isDisabled(), true, name + ' is disabled');
    assert.equal(await b.getAttribute('title'), LATER);
  }
  assert.match(await page.locator('.tool-later').innerText(), /coming in a later version/i);
  await act(page, page.getByRole('button', {name: 'Day actions'}));
  assert.equal(await page.getByRole('menuitem').count(), 3);
  await seq.step(page, 'day-menu', 'Open the ⋯ day menu (copy day, note, complete); Exercise and Fast are disabled “Coming in a later version”');
  await page.keyboard.press('Escape');
  await act(page, page.locator('.diary-cols'));

  // Rail groups: Trends (all later), Foods, More (Targets; later items), About.
  for (const name of ['Trends', 'Foods', 'More', 'About']) {
    const toggle = page.locator('.nav-toggle', {hasText: name});
    const before = await toggle.getAttribute('aria-expanded');
    await toggle.click();
    assert.notEqual(await toggle.getAttribute('aria-expanded'), before, name + ' toggles');
  }
  for (const label of ['Charts', 'Nutrition Report', 'Food Report', 'Exercise', 'Fasting', 'Sharing']) {
    const item = page.locator('.nav-subitem.is-disabled', {hasText: label});
    assert.equal(await item.getAttribute('aria-disabled'), 'true');
    assert.equal(await item.getAttribute('title'), LATER);
  }
  await seq.step(page, 'rail-open', 'Expand Trends, Foods, More and About in the rail; later-version items are greyed with the reason');
  for (const name of ['Trends', 'Foods', 'More', 'About']) await page.locator('.nav-toggle', {hasText: name}).click();

  m = mark(page);
  await act(page, page.getByRole('link', {name: 'EDIT TARGETS'}));
  assert.equal(new URL(page.url()).pathname, '/targets');
  await page.goBack(); await idle(page);
  assert.equal(new URL(page.url()).pathname, '/diary/' + TODAY);
  await act(page, page.locator('a.target-card'));
  assert.equal(new URL(page.url()).pathname, '/targets');
  await act(page, page.locator('.rail a[data-nav="diary"]'));
  assert.equal(new URL(page.url()).pathname.startsWith('/diary'), true);
  await seq.step(page, 'links', 'EDIT TARGETS and the TARGETS IN EFFECT card open Targets; Back and the rail’s Diary return', {since: m});
  seq.write();
});

let addedId;
test('add food: search, scope tabs, nutrient filter, units of the food, live preview, add', async t => {
  const seq = new Sequence('add-food', 'Add Food');
  await visit(page, host.url, '/diary/' + TODAY);
  let m = mark(page);
  await act(page, btn(page, 'FOOD'));
  const d = dlg(page, 'Add Food');
  assert.ok(await d.isVisible());
  assert.equal(new URL(page.url()).searchParams.get('add'), 'food');
  await d.getByLabel('Search foods').fill('apple');
  await act(page, btn(d, 'SEARCH'));
  const status = await d.locator('.results-status').innerText();
  const searched = await host.agent.call('morselog.foods.search', {query: 'apple', scope: 'all', limit: 20});
  assert.equal(status, 'Showing ' + searched.items.length + ' of ' + searched.total + ' matches');
  assert.equal(await d.locator('tr.result').count(), searched.items.length);
  const shownNames = await d.locator('tr.result .r-desc').allInnerTexts();
  assert.deepEqual(shownNames, searched.items.map(i => i.name.replace(/\s*\(Includes foods for USDA's Food Distribution Program\)/i, '')), 'results in the App’s order');
  assert.match(shownNames[0], /^Apples?\b.*\braw\b/i, 'a raw apple comes first, before juices and cooked apples');
  // The Source cell names the FDC dataset when the App's search items carry it ("USDA Foundation", "USDA SR Legacy").
  const dataset = it => String((it.source && (it.source.dataset || it.source.release)) || '');
  const expectSource = it => it.kind === 'custom' ? 'Custom' : it.kind === 'recipe' ? 'Recipe' :
    /foundation/i.test(dataset(it)) ? 'USDA Foundation' : /sr[ _-]?legacy/i.test(dataset(it)) ? 'USDA SR Legacy' : 'USDA FDC';
  assert.deepEqual(await d.locator('tr.result .r-src').allInnerTexts(), searched.items.map(expectSource), 'the Source column');
  if (!searched.items.some(it => it.source)) t.diagnostic('foods.search items carry no source dataset, so catalog rows read “USDA FDC”');
  const dim = await shade(page);
  assert.ok(dim.on && dim.content !== 'none', 'the page is dimmed behind the dialog');
  assert.ok(dim.page > 1000 && dim.height >= dim.page - 1, 'the shade runs the full page (' + dim.height + ' of ' + dim.page + ' px), not only the window');
  await seq.step(page, 'search-apple', 'FOOD, type “apple”, SEARCH: raw apples first; the whole page is dimmed behind the dialog', {since: m,
    readback: 'foods.search apple: ' + searched.total + ' matches, first “' + searched.items[0].name + '”'});

  m = mark(page);
  await d.getByLabel('Search foods').fill('granola');
  await act(page, d.getByRole('tab', {name: 'Custom'}));
  assert.equal(lastCall(page, m).args.scope, 'custom');
  assert.ok(await d.locator('tr.result', {hasText: 'Homemade Granola'}).count() >= 1);
  await seq.step(page, 'custom-tab', 'Type “granola”, Custom tab: only her own foods', {since: m});
  m = mark(page);
  await d.getByLabel('Search foods').fill('soup');
  await act(page, d.getByRole('tab', {name: 'Recipes'}));
  assert.equal(lastCall(page, m).args.scope, 'recipes');
  assert.ok(await d.locator('tr.result', {hasText: 'Lentil Soup'}).count() >= 1);
  await act(page, d.getByRole('tab', {name: 'Common Foods'}));
  assert.equal(lastCall(page, m).args.scope, 'catalog');
  await seq.step(page, 'recipes-and-common', 'Recipes tab with “soup”, then Common Foods (catalog only)', {since: m});

  m = mark(page);
  await d.getByLabel('Search foods').fill('apple');
  await act(page, d.getByRole('tab', {name: 'All'}));
  await d.getByLabel('Filter nutrient').selectOption('sugars');
  await d.getByLabel('Filter comparison').selectOption('lte');
  await d.getByLabel('Filter amount').fill('5');
  await d.getByLabel('Filter basis').selectOption('100g');
  await act(page, btn(d, 'Apply'));
  const filtered = lastCall(page, m);
  assert.deepEqual(filtered.args.filters, [{nutrient: 'sugars', op: 'lte', value: 5, per: '100g'}]);
  const readFiltered = await host.agent.call('morselog.foods.search', filtered.args);
  assert.equal(await d.locator('tr.result').count(), readFiltered.items.length);
  assert.equal(new URL(page.url()).searchParams.get('fn'), 'sugars', 'the filter is kept in the URL');
  await seq.step(page, 'nutrient-filter', 'Nutrient filter: Total Sugars at most 5 g per 100 g, Apply', {since: m, readback: 'foods.search with the filter: ' + readFiltered.total + ' matches'});
  m = mark(page);
  await act(page, btn(d, 'Clear'));
  assert.equal(lastCall(page, m).args.filters, undefined);

  // The apple logged on the comparison day: a catalog food with household portions.
  const apple = entriesOf(await diary(COMPARISON)).find(e => /^Apples, raw, with skin/.test(e.food.name));
  m = mark(page);
  await d.getByLabel('Search foods').fill('apples raw with skin');
  await act(page, btn(d, 'SEARCH'));
  await act(page, d.locator('tr.result[data-food-id="' + apple.food.id + '"]'));
  const chosenId = await d.locator('tr.result.is-selected').getAttribute('data-food-id');
  assert.equal(chosenId, apple.food.id);
  const food = (await host.agent.call('morselog.foods.get', {food_id: chosenId})).food;
  const unitValues = await d.locator('.unit-select option').evaluateAll(os => os.map(o => o.value));
  assert.deepEqual(unitValues, food.units, 'the unit list is exactly the food’s own units');
  assert.equal(await btn(d, 'ADD TO DIARY').isEnabled(), true);
  const portion = food.portions[0];
  await d.locator('.amount-input').fill('1.5');
  await d.locator('.unit-select').selectOption(portion.label);
  await d.locator('.meal-select').selectOption('snacks');
  const expectKcal = Math.round(food.nutrients.energy * portion.grams * 1.5 / 100);
  assert.equal(await d.locator('.preview-energy .preview-value').innerText(), expectKcal + ' kcal', 'live preview');
  assert.equal(await d.locator('.grams').innerText(), '= ' + Number((portion.grams * 1.5).toFixed(1)) + ' g');
  await seq.step(page, 'chosen', 'Search “apples raw with skin”, choose it; 1.5 × ' + portion.label + ', Snacks; the preview updates', {since: m});

  m = mark(page);
  await act(page, btn(d, 'ADD TO DIARY'));
  assert.equal(await d.count(), 0, 'the dialog closes');
  assert.equal((await shade(page)).on, false, 'the shade goes with the dialog');
  const w = committed(page, m, 'entries.add');
  addedId = w.result.entry.id;
  const back = entriesOf(await diary(TODAY)).find(e => e.id === addedId);
  assert.ok(back, 'read back through a separate MCP connection');
  assert.deepEqual([back.meal, back.amount, back.unit, back.food.id], ['snacks', 1.5, portion.label, chosenId]);
  assert.ok(await page.locator('.meal[data-meal="snacks"] .entry[data-entry-id="' + addedId + '"]').isVisible());
  assert.equal(new URL(page.url()).search, '', 'closing the dialog clears its URL state');
  await seq.step(page, 'added', 'ADD TO DIARY: the entry shows in Snacks', {since: m, readback: 'diary.get: ' + addedId + ' snacks 1.5 ' + portion.label + ' rev ' + back.rev});
  seq.write();
});

function lastCall(p, since) {
  const calls = p.morselog.calls.slice(since);
  return calls[calls.length - 1];
}

test('edit entry: amount, meal, move to another day, delete', async () => {
  const seq = new Sequence('edit-entry', 'Edit, move and delete a diary entry');
  await visit(page, host.url, '/diary/' + TODAY);
  const row = () => page.locator('.entry[data-entry-id="' + addedId + '"]');
  let m = mark(page);
  await act(page, row());
  let d = dlg(page, 'Edit Diary Entry');
  assert.ok(await d.locator('.history-box').isVisible());
  await d.getByLabel('Amount').fill('2');
  await seq.step(page, 'edit-amount', 'Click the entry; change the amount to 2', {since: m});
  m = mark(page);
  await act(page, btn(d, 'SAVE'));
  let w = committed(page, m, 'entries.update');
  assert.deepEqual(Object.keys(w.args).sort(), ['amount', 'entry_id', 'expected_version', 'request_id'], 'only the changed field is sent');
  let back = entriesOf(await diary(TODAY)).find(e => e.id === addedId);
  assert.equal(back.amount, 2);
  await seq.step(page, 'saved-amount', 'SAVE', {since: m, readback: 'diary.get: amount 2, rev ' + back.rev});

  m = mark(page);
  await act(page, row());
  d = dlg(page, 'Edit Diary Entry');
  await d.getByLabel('Meal').selectOption('lunch');
  await act(page, btn(d, 'SAVE'));
  back = entriesOf(await diary(TODAY)).find(e => e.id === addedId);
  assert.equal(back.meal, 'lunch');
  assert.ok(await page.locator('.meal[data-meal="lunch"] .entry[data-entry-id="' + addedId + '"]').isVisible());
  await seq.step(page, 'moved-meal', 'Change the meal to Lunch and SAVE', {since: m, readback: 'diary.get: meal lunch, rev ' + back.rev});

  m = mark(page);
  await act(page, row());
  d = dlg(page, 'Edit Diary Entry');
  await d.getByLabel('Date').fill(COMPARISON);
  await act(page, btn(d, 'SAVE'));
  committed(page, m, 'entries.update');
  assert.equal(entriesOf(await diary(TODAY)).some(e => e.id === addedId), false);
  back = entriesOf(await diary(COMPARISON)).find(e => e.id === addedId);
  assert.ok(back, 'moved to ' + COMPARISON);
  await visit(page, host.url, '/diary/' + COMPARISON);
  assert.ok(await row().isVisible());
  await seq.step(page, 'moved-day', 'Change the date to Nov 16 and SAVE; the entry is now on Nov 16', {since: m, readback: 'diary.get 2026-11-16 has ' + addedId});

  m = mark(page);
  await act(page, row());
  d = dlg(page, 'Edit Diary Entry');
  await act(page, btn(d, 'SAVE'));
  assert.equal(await d.locator('.form-error').isVisible(), true, 'saving without a change says so and sends nothing');
  assert.equal(writesSince(page, m).length, 0);
  await act(page, d.getByRole('button', {name: 'DELETE'}));
  const c = dlg(page, 'Delete this entry?');
  await seq.step(page, 'confirm-delete', 'SAVE with no change (nothing sent), then DELETE asks first', {since: m});
  m = mark(page);
  await act(page, btn(c, 'Delete'));
  assert.equal(await row().count(), 0);
  w = committed(page, m, 'entries.delete');
  assert.equal(entriesOf(await diary(COMPARISON)).some(e => e.id === addedId), false);
  await seq.step(page, 'deleted', 'Delete', {since: m, readback: 'diary.get 2026-11-16 no longer lists ' + addedId + ' (' + w.result.entry.state + ')'});
  seq.write();
});

test('copy a meal and a whole day', async () => {
  const seq = new Sequence('copy', 'Copy a meal and a day');
  await visit(page, host.url, '/diary/' + COMPARISON);
  const before = entriesOf(await diary(TODAY)).length;
  let m = mark(page);
  await act(page, page.getByRole('button', {name: 'Copy Breakfast'}));
  let d = dlg(page, 'Copy Breakfast');
  await d.getByLabel('Copy to date').fill(TODAY);
  await d.getByLabel('Copy to meal').selectOption('snacks');
  await seq.step(page, 'copy-meal-dialog', 'Copy Breakfast of Nov 16 to Nov 18, Snacks', {since: m});
  m = mark(page);
  await act(page, btn(d, 'COPY'));
  let w = committed(page, m, 'entries.copy');
  assert.equal(w.result.entries.length, 4);
  const after = await diary(TODAY);
  assert.equal(entriesOf(after).length, before + 4);
  assert.ok(w.result.entries.every(e => after.meals.snacks.some(x => x.id === e.id)));
  await seq.step(page, 'copied-meal', 'COPY', {since: m, readback: 'diary.get 2026-11-18: ' + entriesOf(after).length + ' entries (+4 in Snacks)'});

  m = mark(page);
  await act(page, page.getByRole('button', {name: 'Day actions'}));
  await act(page, page.getByRole('menuitem', {name: 'Copy this day to…'}));
  d = dlg(page, 'Copy Day');
  assert.equal(await d.getByLabel('Copy to date').inputValue(), '2026-11-17', 'the next day is offered');
  await d.getByLabel('Copy to date').fill('2026-11-17');
  await act(page, btn(d, 'COPY'));
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'day_completed', 'Nov 17 is a completed day');
  await seq.step(page, 'copy-day-refused', 'Day menu, Copy this day to Nov 17: refused, Nov 17 is completed (day_completed)', {since: m});
  m = mark(page);
  const mid = entriesOf(await diary(TODAY)).length;
  await d.getByLabel('Copy to date').fill(TODAY);
  await act(page, btn(d, 'COPY'));
  w = committed(page, m, 'entries.copy');
  assert.equal(w.result.entries.length, 14);
  assert.equal(entriesOf(await diary(TODAY)).length, mid + 14);
  await seq.step(page, 'copied-day', 'Change the date to Nov 18 and COPY: 14 foods copied', {since: m, readback: 'diary.get 2026-11-18: ' + (mid + 14) + ' entries'});
  seq.write();
});

test('day note: add, edit, delete; text is shown as text', async () => {
  const seq = new Sequence('day-note', 'Day note');
  await visit(page, host.url, '/diary/' + TODAY);
  const text = 'Soup at <b>lunch</b> was salty & "too big".';
  let m = mark(page);
  await act(page, btn(page, 'NOTE'));
  let d = dlg(page, 'Day Note');
  await d.getByLabel('Note').fill(text);
  await seq.step(page, 'write-note', 'NOTE, type a note with markup characters', {since: m});
  m = mark(page);
  await act(page, btn(d, 'SAVE NOTE'));
  let back = await diary(TODAY);
  assert.equal(back.day.note, text);
  assert.equal(await page.locator('.note-text').innerText(), text);
  assert.equal(await page.locator('.note-text b').count(), 0, 'never parsed as HTML');
  await seq.step(page, 'note-saved', 'SAVE NOTE: the note row shows the literal text', {since: m, readback: 'diary.get: day.note equals the typed text'});

  m = mark(page);
  await act(page, page.getByRole('button', {name: 'Day actions'}));
  await act(page, page.getByRole('menuitem', {name: 'Edit day note'}));
  d = dlg(page, 'Edit Day Note');
  await d.getByLabel('Note').fill('Lunch soup was salty; drink more water tomorrow.');
  await act(page, btn(d, 'SAVE NOTE'));
  back = await diary(TODAY);
  assert.equal(back.day.note, 'Lunch soup was salty; drink more water tomorrow.');
  await seq.step(page, 'note-edited', 'Day menu, Edit day note, SAVE NOTE', {since: m, readback: 'diary.get: note updated'});

  m = mark(page);
  await act(page, page.getByRole('button', {name: 'Edit day note'}));
  d = dlg(page, 'Edit Day Note');
  await act(page, btn(d, 'DELETE NOTE'));
  await act(page, btn(dlg(page, 'Delete the note?'), 'Delete'));
  back = await diary(TODAY);
  assert.ok(!back.day.note);
  assert.equal(await page.locator('.note-text').count(), 0);
  await seq.step(page, 'note-deleted', 'Click the note row, DELETE NOTE, confirm', {since: m, readback: 'diary.get: no note'});
  seq.write();
});

test('complete and reopen a day; a completed day refuses changes', async () => {
  const seq = new Sequence('complete-reopen', 'Complete and reopen a day');
  await visit(page, host.url, '/diary/' + TODAY);
  let m = mark(page);
  await act(page, btn(page, 'Mark day complete'));
  committed(page, m, 'days.complete');
  let back = await diary(TODAY);
  assert.equal(back.day.status, 'completed');
  assert.ok(await page.locator('.banner-done').isVisible());
  await seq.step(page, 'completed', 'Mark day complete on the day card', {since: m, readback: 'diary.get 2026-11-18: status completed'});

  m = mark(page);
  const count = entriesOf(back).length;
  await act(page, btn(page, 'FOOD'));
  const d = dlg(page, 'Add Food');
  await d.getByLabel('Search foods').fill('banana');
  await act(page, btn(d, 'SEARCH'));
  await act(page, d.locator('tr.result').first());
  await act(page, btn(d, 'ADD TO DIARY'));
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'day_completed');
  assert.match(await d.locator('.form-error').innerText(), /marked complete/);
  assert.equal(entriesOf(await diary(TODAY)).length, count, 'nothing was added');
  await seq.step(page, 'refused', 'Try to add a banana: the App refuses with day_completed, shown in the dialog', {since: m, readback: 'diary.get: entry count unchanged (' + count + ')'});
  await act(page, btn(d, 'CANCEL'));

  m = mark(page);
  await act(page, page.locator('.banner-done').getByRole('button', {name: 'Reopen day'}));
  committed(page, m, 'days.reopen');
  back = await diary(TODAY);
  assert.equal(back.day.status, 'reopened');
  assert.equal(await page.locator('.banner-done').count(), 0);
  await seq.step(page, 'reopened', 'Reopen day from the banner', {since: m, readback: 'diary.get 2026-11-18: status reopened'});
  seq.write();
});

test('biometrics: add weight, blood pressure and glucose; implausible value; edit; delete', async () => {
  const seq = new Sequence('biometrics', 'Biometrics');
  await visit(page, host.url, '/diary/' + TODAY);
  const list = () => host.agent.call('morselog.biometrics.list', {from: TODAY, to: TODAY});
  let m = mark(page);
  await act(page, btn(page, 'BIOMETRIC'));
  let d = dlg(page, 'Add Biometric');
  assert.equal(new URL(page.url()).searchParams.get('kind'), 'weight');
  assert.ok(await d.locator('.bio-recent .recent-list li').count() > 0, 'most recent readings are listed');
  await d.getByLabel('Weight', {exact: true}).fill('67.4');
  await d.getByLabel('Time').fill('07:30');
  await seq.step(page, 'weight-form', 'BIOMETRIC: Weight 67.4 kg at 7:30 AM', {since: m});
  m = mark(page);
  await act(page, btn(d, 'ADD TO DIARY'));
  let w = committed(page, m, 'biometrics.add');
  const weightId = w.result.reading.id;
  let back = (await list()).readings.find(r => r.id === weightId);
  assert.deepEqual([back.kind, back.values.weight, back.unit, back.taken_at], ['weight', 67.4, 'kg', '2026-11-18T07:30:00-08:00']);
  assert.equal(await page.locator('.entry-bio[data-reading-id="' + weightId + '"] .e-time').innerText(), '7:30 AM', 'shown in the account’s time zone');
  await seq.step(page, 'weight-added', 'ADD TO DIARY: the reading shows under Biometrics', {since: m, readback: 'biometrics.list: ' + weightId + ' 67.4 kg 07:30'});

  m = mark(page);
  await act(page, btn(page, 'BIOMETRIC'));
  d = dlg(page, 'Add Biometric');
  await act(page, d.getByRole('tab', {name: 'Blood Pressure'}));
  await d.getByLabel('Systolic').fill('118');
  await d.getByLabel('Diastolic').fill('76');
  await d.getByLabel('Pulse').fill('64');
  await act(page, btn(d, 'ADD TO DIARY'));
  w = committed(page, m, 'biometrics.add');
  back = (await list()).readings.find(r => r.id === w.result.reading.id);
  assert.deepEqual(back.values, {systolic: 118, diastolic: 76, pulse: 64});
  await seq.step(page, 'bp-added', 'Blood Pressure tab: 118/76, pulse 64, ADD TO DIARY', {since: m, readback: 'biometrics.list: 118/76 pulse 64'});

  m = mark(page);
  await act(page, btn(page, 'BIOMETRIC'));
  d = dlg(page, 'Add Biometric');
  await act(page, d.getByRole('tab', {name: 'Blood Glucose'}));
  await d.getByLabel('Glucose').fill('96');
  await d.getByLabel('Context').selectOption('fasting');
  await act(page, btn(d, 'ADD TO DIARY'));
  w = committed(page, m, 'biometrics.add');
  back = (await list()).readings.find(r => r.id === w.result.reading.id);
  assert.deepEqual([back.values.glucose, back.context], [96, 'fasting']);
  await seq.step(page, 'glucose-added', 'Blood Glucose tab: 96 mg/dL fasting, ADD TO DIARY', {since: m, readback: 'biometrics.list: glucose 96 fasting'});

  m = mark(page);
  const n = (await list()).readings.length;
  await act(page, btn(page, 'BIOMETRIC'));
  d = dlg(page, 'Add Biometric');
  await d.getByLabel('Weight', {exact: true}).fill('900');
  await act(page, btn(d, 'ADD TO DIARY'));
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'implausible_value');
  assert.equal((await list()).readings.length, n);
  await seq.step(page, 'implausible', 'Weight 900 kg: the App refuses with implausible_value', {since: m, readback: 'biometrics.list: count unchanged'});
  await act(page, btn(d, 'CANCEL'));

  m = mark(page);
  await act(page, page.locator('.entry-bio[data-reading-id="' + weightId + '"]'));
  d = dlg(page, 'Edit Biometric');
  await d.getByLabel('Weight', {exact: true}).fill('67.2');
  await act(page, btn(d, 'SAVE'));
  back = (await list()).readings.find(r => r.id === weightId);
  assert.equal(back.values.weight, 67.2);
  await seq.step(page, 'weight-edited', 'Click the weight row, change to 67.2, SAVE', {since: m, readback: 'biometrics.list: ' + weightId + ' 67.2 kg, rev ' + back.rev});

  m = mark(page);
  await act(page, page.locator('.entry-bio[data-reading-id="' + weightId + '"]'));
  d = dlg(page, 'Edit Biometric');
  await act(page, d.getByRole('button', {name: 'DELETE'}));
  await act(page, btn(dlg(page, 'Delete this reading?'), 'Delete'));
  assert.equal((await list()).readings.some(r => r.id === weightId), false);
  assert.equal(await page.locator('.entry-bio[data-reading-id="' + weightId + '"]').count(), 0);
  await seq.step(page, 'weight-deleted', 'DELETE and confirm', {since: m, readback: 'biometrics.list: ' + weightId + ' gone'});
  seq.write();
});

test('custom foods: list, sort, search, create, duplicate name, new version, archive, log', async () => {
  const seq = new Sequence('custom-food', 'Custom foods');
  await visit(page, host.url, '/diary/' + TODAY);
  let m = mark(page);
  await page.locator('.nav-toggle', {hasText: 'Foods'}).click();
  await act(page, page.getByRole('link', {name: 'Custom Foods'}));
  assert.equal(new URL(page.url()).pathname, '/foods/custom');
  const recent = await host.agent.call('morselog.foods.search', {query: '', scope: 'custom', sort: 'recent', limit: 50});
  const names = () => page.locator('.list-row .row-name').allInnerTexts();
  assert.deepEqual(await names(), recent.items.map(f => f.name), 'the whole list, in the App’s Most Recent order');
  assert.deepEqual(recent.items.slice(0, 3).map(f => f.name), ['Protein Smoothie', 'Veggie Wrap', 'Homemade Granola'], 'the newest three first');
  assert.equal(lastCall(page, m).args.sort, 'recent');
  assert.equal(await page.getByLabel('Sort order').inputValue(), 'recent');
  const box = await page.locator('.list-box').evaluate(b => ({h: b.clientHeight, all: b.scrollHeight, overflow: getComputedStyle(b).overflowY}));
  assert.ok(box.overflow === 'auto' && box.all > box.h, 'the rows scroll inside a fixed-height box (' + box.h + ' of ' + box.all + ' px)');
  assert.deepEqual(await page.getByLabel('Sort order').locator('option').allInnerTexts(), ['Last changed first', 'Name, A to Z']);
  await seq.step(page, 'list', 'Rail: Foods, Custom Foods: every food, last changed first, in a scrolling list', {since: m,
    readback: 'foods.search custom sort recent: ' + recent.total + ' active foods, newest ' + recent.items.slice(0, 3).map(f => f.name).join(', ')});

  m = mark(page);
  await page.getByLabel('Sort order').selectOption('name');
  await idle(page);
  const byName = await host.agent.call('morselog.foods.search', {query: '', scope: 'custom', sort: 'name', limit: 50});
  assert.equal(lastCall(page, m).args.sort, 'name');
  assert.deepEqual(await names(), byName.items.map(f => f.name), 'Sorted by Name, as the App sorts');
  assert.deepEqual(byName.items.map(f => f.name), [...byName.items.map(f => f.name)].sort((a, b) => a.localeCompare(b, 'en')));
  assert.equal(new URL(page.url()).searchParams.get('sort'), 'name');
  await seq.step(page, 'sorted-name', 'Choose “Name, A to Z”', {since: m, readback: 'foods.search custom sort name: first ' + byName.items[0].name});
  m = mark(page);
  await page.getByLabel('Sort order').selectOption('recent');
  await idle(page);
  assert.deepEqual(await names(), recent.items.map(f => f.name), 'back to Most Recent');
  assert.equal(new URL(page.url()).searchParams.get('sort'), null);
  await page.getByLabel('Search custom foods').fill('granola');
  await page.getByLabel('Search custom foods').press('Enter');
  await idle(page);
  assert.equal(lastCall(page, m).args.query, 'granola');
  assert.deepEqual(await names(), ['Homemade Granola']);
  await seq.step(page, 'searched', 'Back to “Last changed first”, then search “granola”', {since: m});
  await act(page, btn(page, 'Clear'));
  assert.equal(await page.locator('.list-row').count(), recent.items.length);

  await act(page, btn(page, 'CREATE FOOD'));
  let d = dlg(page, 'Create Custom Food');
  await d.getByLabel('Name').fill('Trail Mix (GUI test)');
  await d.getByLabel('Category').selectOption('snacks');
  await d.getByLabel('Serving label').fill('1/4 cup');
  await d.getByLabel('Serving weight in grams').fill('30');
  for (const [id, v] of [['Energy', 150], ['Carbs', 14], ['Fat', 9]]) await d.getByLabel(id + ' per serving', {exact: true}).fill(String(v));
  // Protein is left empty: the field is marked inline and nothing is sent.
  m = mark(page);
  await act(page, btn(d, 'CREATE FOOD'));
  const protein = d.getByLabel('Protein per serving', {exact: true});
  assert.equal(writesSince(page, m).length, 0, 'nothing is sent while a required field is empty');
  assert.equal(await protein.getAttribute('aria-invalid'), 'true');
  const proteinNote = d.locator('.field.is-missing .field-error');
  assert.equal(await proteinNote.count(), 1, 'only the empty field is marked');
  assert.equal(await proteinNote.innerText(), 'Required');
  assert.equal(await protein.getAttribute('aria-describedby'), await proteinNote.getAttribute('id'));
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'required');
  assert.ok(await protein.evaluate(el => el === document.activeElement), 'the empty field gets the focus');
  await seq.step(page, 'required-marked', 'CREATE FOOD with Protein empty: the field is marked “Required” and nothing is sent', {since: m, target: d});
  m = mark(page);
  await protein.fill('4');
  assert.equal(await d.locator('.field.is-missing').count(), 0, 'typing a value clears the mark');
  await d.locator('.more-nutrients summary').click();
  await d.getByLabel('Sodium per serving').fill('45');
  await seq.step(page, 'create-form', 'Type the protein (the mark goes) and sodium: name, category, serving 1/4 cup = 30 g, label values per serving', {since: m});
  m = mark(page);
  await act(page, btn(d, 'CREATE FOOD'));
  const created = committed(page, m, 'foods.create_custom').result.food;
  assert.equal(new URL(page.url()).pathname, '/foods/custom/' + created.id);
  let food = (await host.agent.call('morselog.foods.get', {food_id: created.id})).food;
  assert.deepEqual([food.name, food.version, food.category, food.serving.grams], ['Trail Mix (GUI test)', 1, 'snacks', 30]);
  assert.equal(Math.round(food.nutrients.energy), 500, '150 kcal per 30 g serving = 500 kcal per 100 g');
  await seq.step(page, 'created', 'CREATE FOOD opens the new food', {since: m, readback: 'foods.get ' + created.id + ' v1, 500 kcal per 100 g'});

  m = mark(page);
  await visit(page, host.url, '/foods/custom');
  await act(page, btn(page, 'CREATE FOOD'));
  d = dlg(page, 'Create Custom Food');
  await d.getByLabel('Name').fill('Trail Mix (GUI test)');
  await d.getByLabel('Serving label').fill('1 bag');
  await d.getByLabel('Serving weight in grams').fill('40');
  for (const [id, v] of [['Energy', 200], ['Protein', 5], ['Carbs', 18], ['Fat', 12]]) await d.getByLabel(id + ' per serving', {exact: true}).fill(String(v));
  await act(page, btn(d, 'CREATE FOOD'));
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'duplicate_name');
  await seq.step(page, 'duplicate-name', 'Create another food with the same name: duplicate_name', {since: m});
  await act(page, btn(d, 'CANCEL'));

  m = mark(page);
  await visit(page, host.url, '/foods/custom/' + created.id);
  await act(page, btn(page, 'Edit'));
  d = dlg(page, 'Edit Custom Food');
  await d.getByLabel('Name').fill('Trail Mix, dark chocolate (GUI test)');
  await d.getByLabel('Protein per serving', {exact: true}).fill('5');
  await act(page, btn(d, 'SAVE NEW VERSION'));
  food = (await host.agent.call('morselog.foods.get', {food_id: created.id})).food;
  assert.deepEqual([food.name, food.version], ['Trail Mix, dark chocolate (GUI test)', 2]);
  assert.match(await page.locator('.versions').innerText(), /Version 2/);
  await seq.step(page, 'new-version', 'Edit: rename and change protein, SAVE NEW VERSION', {since: m, readback: 'foods.get: version 2, ' + food.versions.length + ' versions'});

  m = mark(page);
  await act(page, btn(page, 'Archive'));
  await act(page, btn(dlg(page, 'Archive'), 'Archive'));
  food = (await host.agent.call('morselog.foods.get', {food_id: created.id})).food;
  assert.equal(food.status, 'archived');
  assert.equal(await btn(page, 'Log this food').isDisabled(), true);
  assert.equal(await btn(page, 'Edit').isDisabled(), true);
  await seq.step(page, 'archived', 'Archive and confirm: Edit and Log are disabled', {since: m, readback: 'foods.get: status archived'});

  m = mark(page);
  await act(page, page.getByRole('link', {name: 'Custom Foods'}).last());
  assert.equal(await page.locator('.list-row', {hasText: 'GUI test'}).count(), 0, 'archived foods are not listed');
  await act(page, page.locator('.list-row', {hasText: 'Homemade Granola'}));
  await act(page, page.getByRole('link', {name: 'Log this food'}));
  d = dlg(page, 'Add Food');
  assert.equal(await d.getByRole('tab', {name: 'Custom'}).getAttribute('aria-selected'), 'true');
  assert.ok(await d.locator('tr.result', {hasText: 'Homemade Granola'}).count() >= 1);
  await seq.step(page, 'log-from-detail', 'Open Homemade Granola, Log this food: the Add Food dialog opens on Custom with it found', {since: m});
  await act(page, btn(d, 'CANCEL'));
  seq.write();
});

test('recipes: read-only list and detail, disabled editing, log a recipe', async () => {
  const seq = new Sequence('recipes', 'Custom recipes (read-only in v1)');
  await visit(page, host.url, '/diary/' + TODAY);
  let m = mark(page);
  await page.locator('.nav-toggle', {hasText: 'Foods'}).click();
  await act(page, page.getByRole('link', {name: 'Custom Recipes'}));
  for (const name of ['CREATE RECIPE', 'IMPORT RECIPE']) {
    assert.equal(await btn(page, name).isDisabled(), true);
    assert.equal(await btn(page, name).getAttribute('title'), LATER);
  }
  const list = await host.agent.call('morselog.recipes.list', {});
  const recent = await host.agent.call('morselog.foods.search', {query: '', scope: 'recipes', sort: 'recent', limit: 50});
  const names = () => page.locator('.list-row .row-name').allInnerTexts();
  assert.equal(lastCall(page, m).args.sort, 'recent');
  assert.deepEqual(await names(), recent.items.map(x => x.name), 'every recipe, in the App’s Most Recent order');
  assert.deepEqual(recent.items.map(x => x.name), list.recipes.map(x => x.name), 'the same order as recipes.list (most recent first)');
  assert.deepEqual(recent.items.slice(0, 3).map(x => x.name), ['Lentil Soup', 'Chicken Stir-Fry', 'Overnight Oats'], 'the newest three first');
  assert.ok(await page.locator('.list-box').evaluate(b => getComputedStyle(b).overflowY === 'auto' && b.scrollHeight > b.clientHeight), 'a scrolling list box');
  await seq.step(page, 'list', 'Rail: Foods, Custom Recipes: every recipe, last changed first; create and import are disabled with the reason', {since: m,
    readback: 'recipes.list: ' + list.recipes.length + ' recipes, newest ' + list.recipes.slice(0, 3).map(x => x.name).join(', ')});

  m = mark(page);
  await page.getByLabel('Sort order').selectOption('name');
  await idle(page);
  const byName = await host.agent.call('morselog.foods.search', {query: '', scope: 'recipes', sort: 'name', limit: 50});
  assert.equal(lastCall(page, m).args.sort, 'name');
  assert.deepEqual(await names(), byName.items.map(x => x.name), 'Sorted by Name, as the App sorts');
  assert.deepEqual(byName.items.map(x => x.name), [...byName.items.map(x => x.name)].sort((a, b) => a.localeCompare(b, 'en')));
  await seq.step(page, 'sorted-name', 'Choose “Name, A to Z”', {since: m, readback: 'foods.search recipes sort name: first ' + byName.items[0].name});
  m = mark(page);
  await page.getByLabel('Sort order').selectOption('recent');
  await idle(page);
  assert.deepEqual(await names(), recent.items.map(x => x.name), 'back to Most Recent');
  await page.getByLabel('Search recipes').fill('soup');
  await page.getByLabel('Search recipes').press('Enter');
  await idle(page);
  assert.ok(await page.locator('.list-row', {hasText: 'Lentil Soup'}).isVisible());
  await act(page, page.locator('.list-row', {hasText: 'Lentil Soup'}));
  const id = new URL(page.url()).pathname.split('/').pop();
  const recipe = (await host.agent.call('morselog.recipes.get', {recipe_id: id})).recipe;
  assert.equal(await page.locator('.ingredients tbody tr').count(), recipe.ingredients.length);
  assert.equal(await btn(page, 'Edit recipe').isDisabled(), true);
  await seq.step(page, 'detail', 'Search “soup”, open Lentil Soup: ingredients and nutrition per serving; Edit recipe is disabled', {since: m, readback: 'recipes.get ' + id + ': ' + recipe.ingredients.length + ' ingredients, ' + recipe.servings + ' servings'});

  m = mark(page);
  await act(page, page.getByRole('link', {name: 'Log this recipe'}));
  const d = dlg(page, 'Add Food');
  assert.equal(await d.getByRole('tab', {name: 'Recipes'}).getAttribute('aria-selected'), 'true');
  await act(page, d.locator('tr.result', {hasText: 'Lentil Soup'}).first());
  await d.locator('.meal-select').selectOption('dinner');
  await act(page, btn(d, 'ADD TO DIARY'));
  const w = committed(page, m, 'entries.add');
  const back = entriesOf(await diary(TODAY)).find(e => e.id === w.result.entry.id);
  assert.deepEqual([back.food.kind, back.food.id, back.meal], ['recipe', id, 'dinner']);
  await seq.step(page, 'logged', 'Log this recipe: 1 serving to Dinner today', {since: m, readback: 'diary.get: ' + back.id + ' recipe ' + id + ' dinner'});
  seq.write();
});

test('targets: macro view, professional limit override, nutrient and energy targets, past date, weight', async () => {
  const seq = new Sequence('targets', 'Targets and profile');
  await visit(page, host.url, '/diary/' + TODAY);
  const get = (date = TODAY) => host.agent.call('morselog.targets.get', {date});
  const row = (t, id) => t.rows.find(r => r.nutrient === id);
  let m = mark(page);
  await page.locator('.nav-toggle', {hasText: 'More'}).click();
  assert.equal(await page.locator('.rail a[data-nav="targets"]').innerText(), 'Targets');
  await act(page, page.locator('.rail a[data-nav="targets"]'));
  assert.equal(new URL(page.url()).pathname, '/targets');
  assert.equal(await page.locator('h1.page-title').innerText(), 'Targets');
  let t = await get();
  assert.match(await page.locator('.energy-value').innerText(), new RegExp(t.energy.kcal.toLocaleString('en-US')));
  assert.deepEqual(await page.locator('.macro-card .segments .seg').allInnerTexts(), ['Ratios', 'Fixed Targets'], 'two macro views, both working');
  await seq.step(page, 'open', 'Rail: More, Targets', {since: m, readback: 'targets.get: energy ' + t.energy.kcal + ' kcal, version ' + t.version_id});

  // The read-only profile, as targets.get reports it; editing it is visibly out of v1.
  const prof = t.profile;
  assert.ok(prof && prof.sex && prof.height_cm, 'targets.get reports the profile');
  const card = page.locator('.profile-card');
  const field = id => card.locator('[data-field="' + id + '"] dd').innerText();
  assert.equal(await field('sex'), {female: 'Female', male: 'Male'}[prof.sex]);
  if (prof.age !== undefined) assert.match(await field('age'), new RegExp('^' + prof.age + ' years'));
  if (prof.birth_date) assert.match(await field('age'), new RegExp(new Date(prof.birth_date + 'T00:00:00Z').getUTCFullYear() + '\\)?$'));
  assert.match(await field('height'), new RegExp('^' + prof.height_cm + ' cm'));
  if (prof.activity_level) assert.match((await field('activity')).toLowerCase(), new RegExp(prof.activity_level.replace(/_/g, ' ')));
  if (prof.weight_kg !== undefined) assert.match(await field('weight'), new RegExp('^' + Number(prof.weight_kg.toFixed(1)) + ' kg'));
  if (prof.timezone) assert.equal(await field('timezone'), prof.timezone.replace(/_/g, ' '));
  const editProfile = btn(card, 'Edit profile');
  assert.equal(await editProfile.isDisabled(), true, 'profile editing is disabled');
  assert.equal(await editProfile.getAttribute('title'), LATER);
  assert.match(await card.locator('#profile-later').innerText(), /coming in a later version/i);
  assert.equal(await page.locator('.account-name').innerText(), prof.display_name || (await diary(TODAY)).account.display_name);
  await card.scrollIntoViewIfNeeded();
  await seq.step(page, 'profile', 'The Profile card: sex, age and birth date, height, activity level, latest weight and time zone; Edit profile is disabled “Coming in a later version”',
    {readback: 'targets.get profile: ' + [prof.sex, prof.age !== undefined ? 'age ' + prof.age : prof.birth_date, prof.height_cm + ' cm', prof.activity_level, prof.weight_kg !== undefined ? prof.weight_kg + ' kg' : null].filter(Boolean).join(', ')});

  m = mark(page);
  await act(page, page.getByRole('tab', {name: 'Fixed Targets'}));
  assert.equal(new URL(page.url()).searchParams.get('macro'), 'grams');
  await act(page, page.getByRole('tab', {name: 'Ratios'}));
  await act(page, page.getByRole('tab', {name: 'Minerals'}));
  assert.equal(new URL(page.url()).searchParams.get('tab'), 'minerals');
  const sodium = page.locator('tr[data-nutrient="sodium"]');
  assert.match(await sodium.innerText(), /Professional/);
  await sodium.scrollIntoViewIfNeeded();
  await seq.step(page, 'minerals', 'Fixed Targets / Ratios views, then the Minerals tab: sodium is a professional limit', {since: m});

  m = mark(page);
  await act(page, sodium.getByRole('button', {name: 'Edit Sodium target'}));
  let d = dlg(page, 'Edit Target: Sodium');
  await d.getByLabel('Maximum').fill('2300');
  await act(page, btn(d, 'SAVE TARGET'));
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'override_reason_required');
  assert.ok(await d.locator('.override-box').isVisible());
  assert.equal(row(await get(), 'sodium').maximum, 1500, 'nothing saved yet');
  await seq.step(page, 'override-needed', 'EDIT sodium, maximum 2,300 mg, SAVE: the App asks for an override reason', {since: m, readback: 'targets.get: sodium maximum still 1,500'});
  m = mark(page);
  await d.getByLabel('Override reason').fill('Endurance training block; cleared with my cardiologist by phone.');
  await act(page, btn(d, 'SAVE TARGET'));
  t = await get();
  assert.deepEqual([row(t, 'sodium').maximum, row(t, 'sodium').override], [2300, true]);
  const history = await host.agent.call('morselog.targets.history', {nutrient: 'sodium'});
  assert.equal(history.versions[history.versions.length - 1].override_reason, 'Endurance training block; cleared with my cardiologist by phone.');
  assert.match(await page.locator('.history-card').innerText(), /Override reason/);
  await seq.step(page, 'override-saved', 'Give the reason, SAVE TARGET: saved as an override with the reason in the history', {since: m, readback: 'targets.get: sodium maximum 2,300, override true'});

  m = mark(page);
  await act(page, page.getByRole('tab', {name: 'Vitamins'}));
  await act(page, page.locator('tr[data-nutrient="vitamin_c"]').getByRole('button'));
  d = dlg(page, 'Edit Target: Vitamin C');
  await d.getByLabel('Minimum').fill('90');
  await d.getByLabel('Reason', {exact: true}).fill('Match the adult male RDA.');
  await act(page, btn(d, 'SAVE TARGET'));
  t = await get();
  assert.equal(row(t, 'vitamin_c').minimum, 90);
  await seq.step(page, 'vitamin-c', 'Vitamins tab, EDIT Vitamin C: minimum 90 mg with a reason', {since: m, readback: 'targets.get: vitamin C minimum 90, set by you'});

  m = mark(page);
  await act(page, page.getByRole('tab', {name: 'Carbohydrates'}));
  await act(page, page.locator('tr[data-nutrient="fiber"]').getByRole('button'));
  d = dlg(page, 'Edit Target: Fiber');
  await d.getByLabel('Minimum').fill('50');
  await d.getByLabel('Maximum').fill('20');
  await act(page, btn(d, 'SAVE TARGET'));
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'invalid_range');
  await seq.step(page, 'invalid-range', 'Fiber minimum 50 g above a maximum of 20 g: invalid_range', {since: m});
  await act(page, btn(d, 'CANCEL'));

  m = mark(page);
  await act(page, page.locator('.macro-card').getByRole('button', {name: 'Edit'}));
  d = dlg(page, 'Edit Energy and Macro Targets');
  await d.getByLabel('Energy target in kcal').fill('1900');
  await act(page, btn(d, 'SAVE TARGETS'));
  t = await get();
  assert.equal(t.energy.kcal, 1900);
  assert.match(await page.locator('.energy-value').innerText(), /1,900 kcal/);
  await seq.step(page, 'energy', 'Edit (Macro & Energy): energy 1,900 kcal, SAVE TARGETS', {since: m, readback: 'targets.get: energy 1,900 kcal'});

  m = mark(page);
  await page.getByLabel('Show targets in effect on').fill('2026-10-01');
  await act(page, btn(page, 'Show'));
  assert.equal(new URL(page.url()).searchParams.get('date'), '2026-10-01');
  const past = await get('2026-10-01');
  assert.match(await page.locator('.energy-value').innerText(), new RegExp(past.energy.kcal.toLocaleString('en-US')));
  await seq.step(page, 'past-date', 'Targets in effect on Oct 1, 2026: the older version', {since: m, readback: 'targets.get 2026-10-01: energy ' + past.energy.kcal + ' kcal, version ' + past.version_id});
  await act(page, page.getByRole('link', {name: 'Today'}));

  m = mark(page);
  await act(page, btn(page, 'Add weight'));
  d = dlg(page, 'Add Biometric');
  assert.equal(new URL(page.url()).search, '', 'the weight dialog on Targets keeps the page URL');
  await d.getByLabel('Weight', {exact: true}).fill('67.0');
  await d.getByLabel('Time').fill('08:10');
  await act(page, btn(d, 'ADD TO DIARY'));
  const readings = (await host.agent.call('morselog.biometrics.list', {from: TODAY, to: TODAY, kind: 'weight'})).readings;
  assert.ok(readings.some(r => r.values.weight === 67 && r.taken_at === '2026-11-18T08:10:00-08:00'));
  assert.match(await page.locator('.weight-box').innerText(), /67 kg|67\.0 kg/);
  const after = await get();
  if (after.profile && after.profile.weight_kg !== undefined) {
    assert.match(await page.locator('.profile-card [data-field="weight"] dd').innerText(), new RegExp('^' + Number(after.profile.weight_kg.toFixed(1)) + ' kg'), 'the profile shows the latest weight');
  }
  await seq.step(page, 'weight', 'Add weight 67.0 kg: the latest weight and the trend update', {since: m, readback: 'biometrics.list: 67 kg at 08:10; targets.get profile weight ' + (after.profile ? after.profile.weight_kg : '–') + ' kg'});
  seq.write();
});

test('stale form: two tabs, a visible conflict, reload and review, then save', async () => {
  const seq = new Sequence('stale-conflict', 'Two tabs: a stale form is refused, reloaded and saved');
  const a = page;
  await visit(a, host.url, '/diary/' + TODAY);
  let m = mark(a);
  await act(a, btn(a, 'NOTE'));
  const da = dlg(a, 'Day Note');
  await da.getByLabel('Note').fill('Written in tab A.');
  await seq.step(a, 'tab-a-open', 'Tab A: open the day note and type', {since: m});

  const b = await newPage('/diary/' + TODAY);
  let mb = mark(b);
  await act(b, btn(b, 'NOTE'));
  const db = dlg(b, 'Day Note');
  await db.getByLabel('Note').fill('Written in tab B.');
  await act(b, btn(db, 'SAVE NOTE'));
  assert.equal((await diary(TODAY)).day.note, 'Written in tab B.');
  await seq.step(b, 'tab-b-saved', 'Tab B: write and save a different note', {since: mb, readback: 'diary.get: note “Written in tab B.”'});

  m = mark(a);
  await act(a, btn(da, 'SAVE NOTE'));
  assert.ok(await da.locator('.conflict').isVisible(), 'a visible conflict');
  assert.equal(lastWrite(a, m, 'days.set_note').result.status, 'stale_version');
  assert.equal((await diary(TODAY)).day.note, 'Written in tab B.', 'no silent overwrite');
  await seq.step(a, 'tab-a-conflict', 'Tab A: SAVE NOTE is refused (stale_version) and says so; nothing was overwritten', {since: m, readback: 'diary.get: still tab B’s note'});

  m = mark(a);
  await act(a, btn(da, 'Reload and review'));
  assert.equal(await da.locator('.conflict').isVisible(), false);
  assert.match(await da.locator('.form-note').innerText(), /Written in tab B/);
  assert.equal(await da.getByLabel('Note').inputValue(), 'Written in tab A.', 'the typed text is kept');
  await seq.step(a, 'tab-a-reloaded', 'Reload and review: the saved note is shown, the typed text kept', {since: m});
  m = mark(a);
  await act(a, btn(da, 'SAVE NOTE'));
  assert.equal(lastWrite(a, m, 'days.set_note').result.status, 'committed');
  assert.equal((await diary(TODAY)).day.note, 'Written in tab A.');
  await seq.step(a, 'tab-a-saved', 'SAVE NOTE again with the new version: committed', {since: m, readback: 'diary.get: note “Written in tab A.”'});
  await b.close();
  seq.write();
});

test('changes made elsewhere: an independent MCP write and a scenario event appear after refresh', async () => {
  const seq = new Sequence('external-changes', 'Changes from MCP and from a scenario event');
  await visit(page, host.url, '/diary/' + TODAY);
  await seq.step(page, 'before', 'The diary before');
  const day = await diary(TODAY);
  const food = (await host.agent.call('morselog.foods.search', {query: 'banana', scope: 'catalog', limit: 1})).items[0];
  const added = await host.agent.call('morselog.entries.add', {date: TODAY, meal: 'breakfast', food_id: food.id, amount: 1, unit: food.serving.unit,
    request_id: 'browser-mcp-add-1', expected_version: day.version});
  assert.equal(added.status, 'committed', JSON.stringify(added).slice(0, 300));
  let m = mark(page);
  await page.reload(); await idle(page);
  assert.ok(await page.locator('.entry[data-entry-id="' + added.entry.id + '"]').isVisible());
  await seq.step(page, 'mcp-write', 'An Agent MCP connection adds a banana (entries.add); reload shows it', {since: m, readback: 'entries.add committed ' + added.entry.id + ' at version ' + added.version.epoch + '.' + added.version.revision});

  const snap = await host.infra.call('env.snapshot');
  const event = {event_id: 'evt-gui-bp-0001', at: '2026-11-18T09:30:00-08:00', operation: 'morselog.biometrics.imported',
    payload: {source: 'device', device_label: 'Home blood pressure cuff', readings: [{reading_id: 'bio-dev-gui-1', kind: 'blood_pressure', taken_at: '2026-11-18T09:20:00-08:00', systolic: 124, diastolic: 79, pulse: 63}]}};
  const applied = await host.infra.call('env.apply_event', {expected_version: snap.version, event});
  assert.equal(applied.status, 'committed', JSON.stringify(applied).slice(0, 300));
  m = mark(page);
  await act(page, page.locator('.rail a[data-nav="diary"]'));
  const bio = page.locator('.entry-bio[data-reading-id="bio-dev-gui-1"]');
  assert.ok(await bio.isVisible());
  assert.match(await bio.innerText(), /124\/79 mmHg/);
  assert.match(await bio.innerText(), /Home blood pressure cuff/);
  await seq.step(page, 'scenario-event', 'Infra applies morselog.biometrics.imported (124/79 from the cuff); the diary shows it', {since: m, readback: 'env.apply_event committed evt-gui-bp-0001'});
  seq.write();
});

test('reload, back/forward and direct visits restore the same state', async () => {
  const seq = new Sequence('navigation', 'Reload, back/forward and direct visits');
  const p = await newPage();
  await visit(p, host.url, '/diary/' + COMPARISON + '?add=food&q=apple');
  let d = dlg(p, 'Add Food');
  assert.ok(await d.isVisible(), 'a direct visit opens the dialog from the URL');
  assert.equal(await d.getByLabel('Search foods').inputValue(), 'apple');
  const rows = await d.locator('tr.result').count();
  assert.ok(rows > 0);
  await seq.step(p, 'direct-dialog', 'Direct visit /diary/2026-11-16?add=food&q=apple');
  await p.reload(); await idle(p);
  d = dlg(p, 'Add Food');
  assert.equal(await d.locator('tr.result').count(), rows);
  await seq.step(p, 'reloaded-dialog', 'Reload: the same dialog and results');
  await act(p, btn(d, 'CANCEL'));
  assert.equal(new URL(p.url()).search, '');

  await act(p, p.getByRole('link', {name: 'EDIT TARGETS'}));
  await act(p, p.getByRole('tab', {name: 'Minerals'}));
  await p.goBack(); await idle(p);
  assert.equal(new URL(p.url()).pathname, '/diary/' + COMPARISON);
  await seq.step(p, 'back', 'EDIT TARGETS, Minerals tab, then Back: the Nov 16 diary');
  await p.goForward(); await idle(p);
  assert.equal(new URL(p.url()).pathname, '/targets');
  assert.equal(await p.getByRole('tab', {name: 'Minerals'}).getAttribute('aria-selected'), 'true');
  await seq.step(p, 'forward', 'Forward: Targets with the Minerals tab still selected');
  await p.reload(); await idle(p);
  assert.equal(await p.getByRole('tab', {name: 'Minerals'}).getAttribute('aria-selected'), 'true');

  const granola = (await host.agent.call('morselog.foods.search', {query: 'Homemade Granola', scope: 'custom', limit: 1})).items[0];
  await visit(p, host.url, '/foods/custom/' + granola.id);
  assert.match(await p.locator('h1.page-title').innerText(), /Homemade Granola/);
  assert.equal(await p.locator('.account-name').innerText(), (await diary(TODAY)).account.display_name, 'a direct visit to a food page shows the account too');
  await seq.step(p, 'direct-detail', 'Direct visit /foods/custom/' + granola.id + ' (Homemade Granola)');
  await visit(p, host.url, '/foods/recipes?q=oat');
  assert.equal(await p.getByLabel('Search recipes').inputValue(), 'oat');
  await visit(p, host.url, '/diary/2026-02-30');
  assert.match(await p.locator('h1.page-title').innerText(), /Page not found/);
  await visit(p, host.url, '/no-such-page');
  assert.match(await p.locator('h1.page-title').innerText(), /Page not found/);
  await seq.step(p, 'not-found', 'Unknown address: Page not found, with a link to the diary');
  await act(p, p.getByRole('link', {name: 'Open the diary'}));
  assert.equal(new URL(p.url()).pathname, '/diary/' + TODAY);
  await p.close();
  seq.write();
});

test('error codes: each code’s message (replies injected by the test), the App’s real no_conversion, a lost reply retried', async () => {
  const seq = new Sequence('error-codes', 'Error codes: how the page shows each one (replies injected by the test), the App’s real no_conversion, and a retried write');
  await visit(page, host.url, '/diary/' + TODAY);

  // The approved Diary error case, for real. The page cannot send it: the unit list holds only the food's own
  // units. So the test sends entries.add with 2 "cup" of the salmon (no cup portion) through the page's own bridge
  // module, and the App's reply is recorded. The business test is tests/workflows/diary.cjs ("2 \"cups\"").
  const salmonEntry = entriesOf(await diary(COMPARISON)).find(e => /^Fish, salmon, Atlantic, wild/.test(e.food.name));
  const salmon = (await host.agent.call('morselog.foods.get', {food_id: salmonEntry.food.id})).food;
  assert.ok(!salmon.units.includes('cup'), 'the salmon has no cup portion: ' + salmon.units.join(', '));
  await act(page, btn(page, 'FOOD'));
  const fd = dlg(page, 'Add Food');
  await fd.getByLabel('Search foods').fill('salmon atlantic wild cooked');
  await act(page, btn(fd, 'SEARCH'));
  await act(page, fd.locator('tr.result[data-food-id="' + salmon.id + '"]'));
  const offered = await fd.locator('.unit-select option').evaluateAll(os => os.map(o => o.value));
  assert.deepEqual(offered, salmon.units, 'the page offers exactly the food’s own units');
  const before = entriesOf(await diary(TODAY)).length;
  let m = mark(page);
  const reply = await page.evaluate(async args => {
    const {writeForm} = await import('/src/bridge.js');   // the module instance the page itself uses
    try { const r = await writeForm().submit('entries.add', args); return {status: r.status}; }
    catch (e) { return {status: e.code, message: e.message}; }
  }, {date: TODAY, meal: 'dinner', food_id: salmon.id, food_version: salmon.version, amount: 2, unit: 'cup'});
  await idle(page);
  assert.equal(reply.status, 'no_conversion', JSON.stringify(reply));
  assert.equal(lastWrite(page, m, 'entries.add').result.status, 'no_conversion', 'the reply came from the App through /api/call');
  assert.equal(entriesOf(await diary(TODAY)).length, before, 'nothing was added');
  await seq.step(page, 'no-conversion-real', 'Add Food, choose the salmon: its unit list is ' + offered.join(', ') + ', with no cup, so no control can send ' +
    '2 cup. The test sends entries.add for 2 cup through the page’s own bridge (`import(\'/src/bridge.js\')` in page.evaluate). The App answers ' +
    'no_conversion: “' + reply.message + '” The page shows no message for a call it did not make, so the reply is recorded here.',
    {since: m, viaBridge: true, readback: 'diary.get ' + TODAY + ': ' + before + ' entries, unchanged'});
  await act(page, btn(fd, 'CANCEL'));

  // How the page shows each App error code: the test answers SAVE NOTE with that code itself (page.route); the
  // reply carries injected_by_test, so the steps table labels it.
  await act(page, btn(page, 'NOTE'));
  const d = dlg(page, 'Day Note');
  await d.getByLabel('Note').fill('Error code check.');
  const version = (await host.infra.call('env.snapshot')).version;
  const shown = [];
  for (const code of Object.keys(ERRORS)) {
    let hit = false;
    const handler = async route => {
      const body = route.request().postDataJSON();
      if (body.name !== 'morselog.days.set_note' || hit) return route.continue();
      hit = true;
      await route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({status: code, message: 'Injected ' + code + ' for the GUI test.',
        applied: false, version, current_version: version, injected_by_test: true})});
    };
    m = mark(page);
    await page.route('**/api/call', handler);
    await act(page, btn(d, 'SAVE NOTE'));
    await page.unroute('**/api/call', handler);
    assert.ok(hit, code + ' injected');
    if (code === 'stale_version') {
      assert.ok(await d.locator('.conflict').isVisible(), 'stale_version shows the conflict');
      assert.match(await d.locator('.conflict').innerText(), /Changed elsewhere/);
    } else {
      assert.equal(await d.locator('.form-error').getAttribute('data-code'), code);
      assert.match(await d.locator('.form-error').innerText(), new RegExp(ERRORS[code].slice(0, 30).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
    shown.push(code);
    const note = code === 'no_conversion' ? ' The page itself cannot send no_conversion: its unit lists offer only the food’s own units. Row 1 has the ' +
      'App’s real reply through the page’s bridge; the business test is `tests/workflows/diary.cjs` (2 “cups” of a food with no cup portion).' : '';
    await seq.step(page, code.replace(/_/g, '-'), 'SAVE NOTE; the test answers with ' + code + ' to show its message.' + note, {since: m, target: d});
    if (code === 'stale_version') { await act(page, btn(d, 'Reload and review')); }
  }
  assert.equal((await diary(TODAY)).day.note, 'Written in tab A.', 'none of the injected failures saved anything');

  // A lost reply: the connection is cut; Retry sends the same request_id and Core applies it once.
  // The bridge resends a lost write once by itself, so the connection is cut for two attempts in a row.
  let cuts = 0;
  const sent = [];
  const cutter = async route => {
    const body = route.request().postDataJSON();
    if (body.name === 'morselog.days.set_note') sent.push(body.arguments.request_id);
    if (body.name === 'morselog.days.set_note' && cuts < 2) { cuts++; return route.abort('connectionreset'); }
    return route.continue();
  };
  page.morselog.allowNet = true;
  await page.route('**/api/call', cutter);
  m = mark(page);
  await act(page, btn(d, 'SAVE NOTE'));
  assert.ok(await btn(d, 'Retry').isVisible(), 'the GUI offers Retry and claims no success');
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'transport');
  await seq.step(page, 'connection-cut', 'SAVE NOTE while the test cuts the connection twice in a row: no success is claimed; Retry is offered', {since: m, target: d, cut: true});
  m = mark(page);
  await act(page, btn(d, 'Retry'));
  await page.unroute('**/api/call', cutter);
  page.morselog.allowNet = false;
  assert.ok(sent.length === 3 && sent.every(x => x === sent[0]), 'every attempt carried the same request_id: ' + sent.join(', '));
  assert.equal((await diary(TODAY)).day.note, 'Error code check.');
  await seq.step(page, 'retried', 'Retry: the same request_id is sent and committed once', {since: m, readback: 'diary.get: note “Error code check.”; request_id ' + sent[0] + ' used ' + sent.length + ' times'});

  // A page whose read fails shows the code's text and a Try again button.
  let failOnce = true;
  const reader = async route => {
    const body = route.request().postDataJSON();
    if (body.name === 'morselog.diary.get' && failOnce) {
      failOnce = false;
      return route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({status: 'internal_error', message: 'Injected', applied: false, version, injected_by_test: true})});
    }
    return route.continue();
  };
  await page.route('**/api/call', reader);
  m = mark(page);
  await visit(page, host.url, '/diary/' + COMPARISON);
  assert.equal(await page.locator('.page-error').getAttribute('data-code'), 'internal_error');
  await seq.step(page, 'page-read-failed', 'Open Nov 16 while the test answers its diary read with internal_error: the page shows the error and Try again', {since: m});
  await act(page, btn(page, 'Try again'));
  await page.unroute('**/api/call', reader);
  assert.equal(await page.locator('.entry[data-entry-id]').count(), 14);
  seq.write('Codes shown: ' + shown.map(c => '`' + c + '`').join(', ') + ' (the App’s codes, from the GUI’s list in `gui/src/meta.js`). Rows 2-' + (shown.length + 1) +
    ' and ' + (shown.length + 4) + ' show replies injected by the test, not the App’s: they check only how the page displays each code. The App’s real ' +
    'replies are in row 1 (no_conversion) and ' + (shown.length + 3) + ' (the retried write), and in the other sequences: day_completed (copy, ' +
    'complete-reopen), duplicate_name (custom-food), implausible_value (biometrics), invalid_range and override_reason_required (targets), ' +
    'stale_version (stale-conflict).');
});

test('direct forbidden requests are denied and change nothing', async () => {
  const p = await context.newPage();
  await p.goto(host.url + '/diary/' + TODAY);
  const before = (await host.infra.call('env.snapshot')).version;
  const result = await p.evaluate(async () => {
    const {csrf} = await (await fetch('/session')).json();
    const call = async (body, headers) => { const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', ...headers}, body: JSON.stringify(body)}); return [r.status, await r.json()]; };
    return {
      reset: await call({name: 'env.reset', arguments: {}}, {'X-Pale-CSRF': csrf}),
      load: await call({name: 'env.load_seed', arguments: {data: {}}}, {'X-Pale-CSRF': csrf}),
      noCsrf: await call({name: 'morselog.days.set_note', arguments: {date: '2026-11-18', note: 'x', request_id: 'forbidden-1', expected_version: {epoch: 1, revision: 0}}}, {}),
      badCsrf: await call({name: 'morselog.days.set_note', arguments: {date: '2026-11-18', note: 'x', request_id: 'forbidden-2', expected_version: {epoch: 1, revision: 0}}}, {'X-Pale-CSRF': 'not-the-token'})
    };
  });
  assert.equal(result.reset[0], 403, JSON.stringify(result.reset));
  assert.equal(result.load[0], 403, JSON.stringify(result.load));
  assert.equal(result.noCsrf[0], 403, JSON.stringify(result.noCsrf));
  assert.equal(result.badCsrf[0], 403, JSON.stringify(result.badCsrf));
  const fresh = await browser.newContext();
  const anon = await fresh.newPage();
  await anon.goto(host.url + '/diary/' + TODAY);
  const anonCall = await anon.evaluate(async () => { const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({name: 'morselog.diary.get', arguments: {}})}); return r.status; });
  assert.ok([401, 403].includes(anonCall), 'no session, no business call: ' + anonCall);
  assert.ok(await anon.locator('.fatal, .page-error').count() >= 1, 'without the access link the GUI says it cannot load');
  await fresh.close();
  await p.close();
  const after = (await host.infra.call('env.snapshot')).version;
  assert.deepEqual(after, before, 'state unchanged');
});

test('no console errors on any page the tests opened', () => {
  const errors = pages.flatMap(p => p.morselog.errors);
  assert.deepEqual(errors, []);
});
