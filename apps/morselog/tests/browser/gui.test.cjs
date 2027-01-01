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
const {launch, openPage, idle, visit, mark, writesSince, strayText, Sequence, VIEWPORT} = require('./support/browser.cjs');

const TODAY = '2026-11-18', COMPARISON = '2026-11-16', APPLE = 'fdc-171688';
const metaSource = fs.readFileSync(path.join(APP_DIR, 'gui', 'src', 'meta.js'), 'utf8');
const ERRORS = Function('return ' + metaSource.slice(metaSource.indexOf('{', metaSource.indexOf('export const ERRORS')), metaSource.indexOf('};', metaSource.indexOf('export const ERRORS')) + 1))();

let host, browser, context, page;
const pages = [];

const dlg = (p, title) => p.locator('dialog.modal[open]').filter({has: p.locator('.modal-title', {hasText: title})});
// The menu remembers which groups are open, so an open one is left alone.
async function openGroup(page, name) { const b = page.locator('.nav-toggle', {hasText: name}); if (await b.getAttribute('aria-expanded') === 'false') await b.click(); }
const btn = (scope, name) => scope.getByRole('button', {name, exact: true});
const many = n => n.toLocaleString('en-US');      // as a page writes a count
const entriesOf = day => Object.values(day.meals).flat();
const diary = date => host.agent.call('morselog.diary.get', {date});
// The meal header line the reference shows ("339 kcal • 10 g protein • 59 g carbs • 5 g fat"), worked out here from
// the App's entry views: whole numbers, a macro left out when no entry of the meal reports it.
function mealLine(entries) {
  const parts = [Math.round(entries.reduce((a, e) => a + (e.energy || 0), 0)).toLocaleString('en-US') + ' kcal'];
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
  // Sign in here, so each test also runs on its own (--test-name-pattern).
  await page.goto(host.accessUrl);
  await idle(page);
});

test.after(async () => {
  if (browser) await browser.close();
  if (host) await host.close();
});

test('diary: today, day navigation, calendar, toolbar, energy card and the whole rail', async () => {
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
  assert.equal(await page.locator('.date-btn').getAttribute('aria-expanded'), 'true');
  // Escape closes the calendar and gives the focus back to the date button.
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.calendar').isVisible(), false, 'Escape closes the calendar');
  assert.equal(await page.locator('.date-btn').getAttribute('aria-expanded'), 'false');
  assert.ok(await page.locator('.date-btn').evaluate(b => b === document.activeElement), 'the focus goes back to the date button');
  await act(page, page.locator('.date-btn'));
  assert.ok(await page.locator('.calendar').isVisible());
  assert.ok(await page.locator('.cal-day.has-food').count() > 10, 'days with food carry a dot (diary.range)');
  await seq.step(page, 'calendar', 'Open the calendar on the date card (Escape closes it; it is opened again here)', {since: m});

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
      assert.ok((await row.locator('.e-unit').innerText()).startsWith('× ' + e.unit + ' —\u00a0'), e.unit);
    }
  }
  assert.ok(numberLed.length >= 1, 'the comparison day has a portion that starts with a number (' + numberLed.join(', ') + ')');
  // The macro rows of the nutrient tables use the same basis as the energy card's bars, and say so.
  for (const [id, label] of [['protein', 'Protein'], ...(day.macros.carbs_as === 'net' ? [['net_carbs', 'Net Carbs']] : [['carbs', 'Carbs']]), ['fat', 'Fat']]) {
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
    assert.match(shown, /^[\d,]+ kcal • \d+ g protein • \d+ g carbs • \d+ g fat$/, meal + ': every food of the day reports its macros');
    lines[meal] = shown;
  }
  await seq.step(page, 'comparison-day', 'Choose Mon, Nov 16 in the calendar: 14 foods in four meals, each meal header with energy and macros', {since: m,
    readback: 'diary.get 2026-11-16: 14 entries, ' + Math.round(day.energy.consumed) + ' kcal; Breakfast “' + lines.breakfast + '”'});

  m = mark(page);
  await act(page, page.getByRole('link', {name: 'Next day'}));
  assert.equal(new URL(page.url()).pathname, '/diary/2026-11-17');
  await act(page, btn(page, 'Calendar'));
  await act(page, page.locator('.calendar').getByRole('button', {name: 'Go to today'}));
  assert.equal(new URL(page.url()).pathname, '/diary/' + TODAY);
  await seq.step(page, 'back-to-today', 'Next-day arrow, then “Go to today” under the calendar', {since: m});

  // Toolbar: every control opens its dialog, and Escape closes it; the ⋯ menu lists the day actions.
  for (const [name, title] of [['FOOD', 'Add Food to Diary'], ['EXERCISE', 'Exercise'], ['BIOMETRIC', 'Biometric'], ['NOTE', 'Note'], ['FAST', 'Fast']]) {
    assert.equal(await btn(page, name).isEnabled(), true, name + ' works');
    await act(page, btn(page, name));
    assert.ok(await dlg(page, title).isVisible(), name + ' opens its dialog');
    await page.keyboard.press('Escape');
    await idle(page);
    assert.equal(await page.locator('dialog.modal[open]').count(), 0, name + ': Escape closes it');
  }
  // An empty meal has nothing to copy, so it offers no copy button.
  assert.equal((await diary(TODAY)).meals.lunch.length, 0, 'Lunch on Nov 18 is empty');
  assert.equal(await btn(page, 'Copy Lunch').count(), 0);
  assert.equal(await btn(page, 'Copy Breakfast').isEnabled(), true, 'a meal with foods can be copied');
  await act(page, page.getByRole('button', {name: 'Day actions'}));
  assert.equal(await page.getByRole('menuitem').count(), 3);
  await seq.step(page, 'day-menu', 'FOOD, EXERCISE, BIOMETRIC, NOTE and FAST each open their dialog; then the ⋯ day menu (copy day, note, complete)');
  await page.keyboard.press('Escape');
  await act(page, page.locator('.diary-cols'));

  // The energy card: what was eaten, what is burned and what is left, as rings and as numbers.
  const energy = (await diary(TODAY)).energy, burn = (await diary(TODAY)).expenditure;
  const card = page.locator('.energy-card');
  for (const label of ['Consumed', 'Expenditure']) assert.ok(await card.getByText(label, {exact: true}).first().isVisible(), label + ' ring');
  await act(page, btn(card, 'RINGS, show the numbers'));
  assert.ok(await card.locator('.energy-list').isVisible());
  assert.match(await card.locator('.energy-list').innerText(), new RegExp(burn.total.toLocaleString('en-US', {maximumFractionDigits: 0}) + ' kcal'));
  await seq.step(page, 'energy-numbers', 'The switch on Energy Summary shows consumed, expenditure and target as numbers',
    {readback: 'diary.get: consumed ' + Math.round(energy.consumed) + ', expenditure ' + Math.round(burn.total) + ' (BMR ' + Math.round(burn.bmr) + ') kcal'});
  await act(page, btn(card, 'NUMBERS, show the rings'));

  // The rail: every group opens, no item is greyed, and every item opens its page.
  for (const name of ['Trends', 'Foods', 'More', 'About']) {
    const toggle = page.locator('.nav-toggle', {hasText: name});
    const before = await toggle.getAttribute('aria-expanded');
    await toggle.click();
    assert.notEqual(await toggle.getAttribute('aria-expanded'), before, name + ' toggles');
  }
  assert.equal(await page.locator('.rail .is-disabled, .rail [disabled], .rail [aria-disabled="true"]').count(), 0, 'nothing in the rail is greyed out');
  await seq.step(page, 'rail-open', 'Expand Trends, Foods, More and About in the rail: every item is a working link');
  const items = await page.locator('.rail a[data-nav]').evaluateAll(all => all.map(a => ({nav: a.dataset.nav, path: a.getAttribute('href'), label: a.textContent.trim()})));
  assert.ok(items.length >= 27, items.length + ' rail items');
  const p = await newPage(null);
  for (const item of items) {
    await visit(p, host.url, item.path);
    assert.equal(await p.locator('.fatal, .page-error').count(), 0, item.label + ' opens');
    assert.notEqual(await p.locator('h1').first().innerText(), 'Page not found', item.label);
    assert.equal(await p.locator('.rail a[aria-current="page"]').getAttribute('data-nav'), item.nav, item.label + ' is marked in the rail');
    assert.doesNotMatch(await p.locator('main').innerText(), /coming (soon|later)|later version|not offered in|not available yet/i, item.label + ' is finished');
  }
  await p.close();
  for (const name of ['Trends', 'Foods', 'More', 'About']) await page.locator('.nav-toggle', {hasText: name}).click();

  m = mark(page);
  await act(page, page.getByRole('link', {name: 'EDIT TARGETS'}));
  assert.equal(new URL(page.url()).pathname, '/targets');
  await page.goBack(); await idle(page);
  assert.equal(new URL(page.url()).pathname, '/diary/' + TODAY);
  await act(page, page.getByRole('link', {name: 'SUGGEST FOOD'}));
  assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, '/foods/suggest?date=' + TODAY);
  await page.goBack(); await idle(page);
  await act(page, page.locator('button.target-card'));
  assert.equal(await page.locator('dialog.modal[open]').count(), 1, 'the day’s target opens');
  await page.keyboard.press('Escape');
  await act(page, page.getByRole('link', {name: 'EDIT TARGETS'}));
  await act(page, page.locator('.rail a[data-nav="diary"]'));
  assert.equal(new URL(page.url()).pathname.startsWith('/diary'), true);
  await seq.step(page, 'links', 'EDIT TARGETS opens Targets, SUGGEST FOOD opens its page for this day and the target card its dialog; Back and the rail’s Diary return', {since: m});
  seq.write();
});

let addedId;
test('add food: search, scope tabs, nutrient filter, units of the food, live preview, add', async t => {
  const seq = new Sequence('add-food', 'Add Food');
  // The plan's accepted case: 150 g of a food logged to Lunch on 2026-11-16, the comparison day. The next test moves
  // the entry to today and deletes it, so the comparison day is back to its 14 foods for the later tests.
  await visit(page, host.url, '/diary/' + COMPARISON);
  let m = mark(page);
  await act(page, btn(page, 'FOOD'));
  const d = dlg(page, 'Add Food to Diary');
  assert.ok(await d.isVisible());
  assert.equal(new URL(page.url()).searchParams.get('add'), 'food');
  await d.getByLabel('Search foods').fill('avocado');
  await act(page, btn(d, 'SEARCH'));
  const status = await d.locator('.results-status').innerText();
  const searched = await host.agent.call('morselog.foods.search', {query: 'avocado', scope: 'all', limit: 20});
  assert.equal(status, 'Showing ' + searched.items.length + ' of ' + many(searched.total) + ' matches');
  assert.equal(await d.locator('tr.result').count(), searched.items.length);
  const shownNames = await d.locator('tr.result .r-desc').allInnerTexts();
  assert.deepEqual(shownNames, searched.items.map(i => i.name.replace(/\s*\(Includes foods for USDA's Food Distribution Program\)/i, '')), 'results in the App’s order');
  assert.match(shownNames[0], /^Avocado, (fresh|raw)$/, 'the plain food comes first, before dressings, dishes and branded products');
  // The Source cell names the FDC dataset when the App's search items carry it ("USDA Foundation", "USDA SR Legacy").
  const dataset = it => String((it.source && (it.source.dataset || it.source.release)) || '');
  const expectSource = it => it.kind === 'custom' ? 'Custom' : it.kind === 'recipe' ? 'Recipe' : it.source_group === 'restaurant' ? 'Restaurant' :
    /foundation/i.test(dataset(it)) ? 'USDA Foundation' : /sr[ _-]?legacy/i.test(dataset(it)) ? 'USDA SR Legacy' :
      /survey/i.test(dataset(it)) ? 'USDA Survey' : /branded/i.test(dataset(it)) ? 'USDA Branded' : 'USDA FDC';
  assert.deepEqual(await d.locator('tr.result .r-src').allInnerTexts(), searched.items.map(expectSource), 'the Source column');
  if (!searched.items.some(it => it.source)) t.diagnostic('foods.search items carry no source dataset, so catalog rows read “USDA FDC”');
  const dim = await shade(page);
  assert.ok(dim.on && dim.content !== 'none', 'the page is dimmed behind the dialog');
  assert.ok(dim.page > 1000 && dim.height >= dim.page - 1, 'the shade runs the full page (' + dim.height + ' of ' + dim.page + ' px), not only the window');
  const top = Math.min(searched.total, 50);
  assert.ok(searched.total > searched.items.length, 'avocado has more matches than the first 20');
  assert.equal(await btn(d, 'Show more (up to ' + top + ')').isVisible(), true, 'a way to the rest of the matches');
  await seq.step(page, 'search-avocado', 'FOOD, type “avocado”, SEARCH: the plain food first; the whole page is dimmed behind the dialog', {since: m,
    readback: 'foods.search avocado: ' + many(searched.total) + ' matches, first “' + searched.items[0].name + '”'});

  // Show more asks for the first 50 (the most foods.search returns); the address keeps it, so a reload shows the same.
  m = mark(page);
  await act(page, btn(d, 'Show more (up to ' + top + ')'));
  assert.equal(lastCall(page, m).args.limit, 50);
  const searched50 = await host.agent.call('morselog.foods.search', {query: 'avocado', scope: 'all', limit: 50});
  assert.equal(await d.locator('tr.result').count(), searched50.items.length);
  assert.equal(searched50.items.length, top, 'the most a search lists');
  assert.ok((await d.locator('.results-status').innerText()).startsWith('Showing ' + top + ' of ' + many(searched.total) + ' matches'));
  assert.equal(await d.locator('.more-btn').isVisible(), false, 'nothing more to show');
  assert.equal(new URL(page.url()).searchParams.get('more'), '1');
  await seq.step(page, 'show-more', 'Show more: ' + top + ' of ' + many(searched.total) + ' avocado matches; the address keeps more=1 (a reload after this step shows the same list)', {since: m,
    readback: 'foods.search avocado limit 50: ' + searched50.items.length + ' of ' + searched50.total});
  const beforeReload = mark(page);
  await page.reload(); await idle(page);
  assert.equal(await dlg(page, 'Add Food to Diary').locator('tr.result').count(), top, 'a reload shows the same ' + top + ' rows');
  const again = page.morselog.calls.slice(beforeReload).filter(c => c.name === 'morselog.foods.search').pop();
  assert.equal(again && again.args.limit, 50, 'and asks for them again with limit 50');

  m = mark(page);
  await d.getByLabel('Search foods').fill('granola');
  await act(page, d.getByRole('tab', {name: 'Custom'}));
  assert.equal(lastCall(page, m).args.scope, 'custom');
  assert.equal(lastCall(page, m).args.limit, 20, 'a new search starts again at 20');
  assert.equal(new URL(page.url()).searchParams.get('more'), null);
  assert.ok(await d.locator('tr.result', {hasText: 'Homemade Granola'}).count() >= 1);
  await seq.step(page, 'custom-tab', 'Type “granola”, Custom tab: only her own foods', {since: m});
  m = mark(page);
  await d.getByLabel('Search foods').fill('soup');
  await act(page, d.getByRole('tab', {name: 'Recipes'}));
  assert.equal(lastCall(page, m).args.scope, 'recipes');
  assert.ok(await d.locator('tr.result', {hasText: 'Lentil Soup'}).count() >= 1);
  for (const [name, source] of [['Common Foods', 'common'], ['Beverages', 'beverages'], ['Supplements', 'supplements'], ['Brands', 'branded'], ['Restaurants', 'restaurant']]) {
    await act(page, d.getByRole('tab', {name}));
    assert.equal(lastCall(page, m).args.source, source, name + ' asks for its own source');
    if (!['beverages', 'supplements'].includes(source)) assert.ok(await d.locator('tr.result').count() >= 1, name + ' has soups');
    if (source === 'supplements') assert.match(await d.innerText(), /no vitamin or mineral pills/);
  }
  await seq.step(page, 'recipes-and-sources', 'Recipes tab with “soup”, then Common Foods, Brands and Restaurants', {since: m});

  // More than 50 matches: Show more lists the first 50 and says so.
  m = mark(page);
  await d.getByLabel('Search foods').fill('chicken');
  await act(page, d.getByRole('tab', {name: 'All'}));
  const chicken = await host.agent.call('morselog.foods.search', {query: 'chicken', scope: 'all', limit: 50});
  assert.ok(chicken.total > 50, 'more chicken matches than the App returns at once');
  await act(page, btn(d, 'Show more (up to 50)'));
  assert.equal(await d.locator('tr.result').count(), 50);
  assert.equal(await d.locator('.results-status').innerText(),
    'Showing 50 of ' + many(chicken.total) + ' matches. Only the first 50 are listed; type more of the name to narrow the list.');
  assert.equal(await d.locator('.more-btn').isVisible(), false, '50 is the most the App returns');
  await seq.step(page, 'show-more-many', 'Search “chicken” (' + many(chicken.total) + ' matches), Show more: the first 50, and the page says to type more of the name', {since: m,
    readback: 'foods.search chicken limit 50: ' + chicken.items.length + ' of ' + many(chicken.total)});

  // The plan's example: sodium under 140 mg per serving narrows the chicken matches.
  m = mark(page);
  await d.getByLabel('Filter nutrient').selectOption('sodium');
  await d.getByLabel('Filter comparison').selectOption('lt');
  await d.getByLabel('Filter amount').fill('140');
  await d.getByLabel('Filter basis').selectOption('serving');
  await act(page, btn(d, 'Apply'));
  const filtered = lastCall(page, m);
  assert.deepEqual(filtered.args.filters, [{nutrient: 'sodium', op: 'lt', value: 140, per: 'serving'}]);
  const readFiltered = await host.agent.call('morselog.foods.search', {...filtered.args, limit: 50});
  assert.ok(readFiltered.total > 20 && readFiltered.total < chicken.total, 'the filter narrows the matches');
  const most = Math.min(50, readFiltered.total);
  assert.equal(await d.locator('.results-status').innerText(), 'Showing 20 of ' + many(readFiltered.total) + ' matches', 'a new search starts again at 20');
  await act(page, btn(d, 'Show more (up to ' + most + ')'));
  assert.deepEqual(await d.locator('tr.result').evaluateAll(rs => rs.map(r => r.dataset.foodId)), readFiltered.items.map(i => i.id), 'the foods the App returns, in its order');
  assert.equal(new URL(page.url()).searchParams.get('fn'), 'sodium', 'the filter is kept in the URL');
  const menu = async label => d.getByLabel(label).evaluate(sel => sel.options[sel.selectedIndex].text);
  const said = [await menu('Filter nutrient'), await menu('Filter comparison'), '140', await d.locator('.f-unit').innerText(), await menu('Filter basis')].join(' ');
  assert.equal(said, 'Sodium less than 140 mg per serving', 'the caption below uses the menus’ own words');
  await seq.step(page, 'nutrient-filter', 'Nutrient filter: ' + said + ', Apply: ' + many(readFiltered.total) + ' of the ' + many(chicken.total) + ' chicken matches; Show more lists ' + most,
    {since: m, readback: 'foods.search chicken, sodium lt 140 per serving: ' + many(readFiltered.total) + ' matches'});
  m = mark(page);
  await act(page, btn(d, 'Clear'));
  assert.equal(lastCall(page, m).args.filters, undefined);

  // The apple logged on the comparison day: a catalog food with household portions.
  const apple = entriesOf(await diary(COMPARISON)).find(e => e.food.id === APPLE);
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
  // An empty amount reads as the same mistake as 0: the same message, and nothing is sent. 0 goes to the App, which
  // answers invalid_amount; the page shows that headline for both, never the schema text.
  m = mark(page);
  await d.locator('.amount-input').fill('');
  await act(page, btn(d, 'ADD TO DIARY'));
  assert.equal(writesSince(page, m).length, 0, 'an empty amount sends nothing');
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'invalid_amount');
  const emptyText = await d.locator('.form-error-text').innerText();
  assert.equal(emptyText, ERRORS.invalid_amount);
  assert.doesNotMatch(await d.locator('.form-error').innerText(), /inputSchema/);
  assert.ok(await d.locator('.amount-input').evaluate(el => el === document.activeElement), 'the amount gets the focus');
  await seq.step(page, 'empty-amount', 'Clear the amount and ADD TO DIARY: “' + emptyText + '”, and nothing is sent', {since: m});
  m = mark(page);
  await d.locator('.amount-input').fill('0');
  await act(page, btn(d, 'ADD TO DIARY'));
  assert.equal(lastWrite(page, m, 'entries.add').result.status, 'invalid_amount', 'the App refuses 0');
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'invalid_amount');
  assert.equal(await d.locator('.form-error-text').innerText(), emptyText, 'the same message for 0 as for an empty amount');
  await seq.step(page, 'zero-amount', 'Amount 0 and ADD TO DIARY: the App refuses it (invalid_amount), with the same message', {since: m});
  m = mark(page);
  const portion = food.portions[0];
  await d.locator('.amount-input').fill('1.5');
  assert.equal(await d.locator('.form-error').isVisible(), false, 'typing a new amount clears the amount message');
  await d.locator('.unit-select').selectOption(portion.label);
  assert.equal(await d.locator('.grams').innerText(), '= ' + Number((portion.grams * 1.5).toFixed(1)) + ' g', 'a portion is shown in grams');
  await d.locator('.amount-input').fill('150');
  await d.locator('.unit-select').selectOption('g');
  await d.locator('.meal-select').selectOption('lunch');
  const expectKcal = Math.round(food.nutrients.energy * 150 / 100);
  assert.equal(await d.locator('.preview-energy .preview-value').innerText(), expectKcal + ' kcal', 'live preview');
  assert.equal(await d.locator('.grams').innerText(), '= 150 g');
  await seq.step(page, 'chosen', 'Search “apples raw with skin”, choose it; 150 g, Lunch; the preview updates', {since: m});

  m = mark(page);
  await act(page, btn(d, 'ADD TO DIARY'));
  assert.equal(await d.count(), 0, 'the dialog closes');
  assert.equal((await shade(page)).on, false, 'the shade goes with the dialog');
  const w = committed(page, m, 'entries.add');
  addedId = w.result.entry.id;
  assert.deepEqual([w.args.date, w.args.meal, w.args.amount, w.args.unit], [COMPARISON, 'lunch', 150, 'g']);
  const after = await diary(COMPARISON);
  const back = entriesOf(after).find(e => e.id === addedId);
  assert.ok(back, 'read back through a separate MCP connection');
  assert.deepEqual([back.meal, back.amount, back.unit, back.food.id, back.state], ['lunch', 150, 'g', chosenId, 'logged']);
  assert.ok(await page.locator('.meal[data-meal="lunch"] .entry[data-entry-id="' + addedId + '"]').isVisible());
  assert.equal(await page.locator('.meal[data-meal="lunch"] .meal-sum').innerText(), mealLine(after.meals.lunch), 'the Lunch line counts it');
  assert.equal(new URL(page.url()).search, '', 'closing the dialog clears its URL state');
  await seq.step(page, 'added', 'ADD TO DIARY: 150 g logged to Lunch on Nov 16; the entry shows in Lunch and the Lunch line counts it', {since: m,
    readback: 'diary.get 2026-11-16: ' + addedId + ' lunch 150 g, ' + back.state + ', rev ' + back.rev + ', ' + back.energy + ' kcal'});
  seq.write();
});

const callsSinceCount = (p, since) => p.morselog.calls.length - since;
function lastCall(p, since) {
  const calls = p.morselog.calls.slice(since);
  return calls[calls.length - 1];
}

test('edit entry: amount, meal, move to another day, delete', async () => {
  const seq = new Sequence('edit-entry', 'Edit, move and delete a diary entry');
  // The entry the add-food test logged: 150 g in Lunch on Nov 16.
  await visit(page, host.url, '/diary/' + COMPARISON);
  const row = () => page.locator('.entry[data-entry-id="' + addedId + '"]');
  let m = mark(page);
  await act(page, row());
  let d = dlg(page, 'Edit Diary Entry');
  assert.ok(await d.locator('.history-box').isVisible());
  // The optional corrected-data banner is left out for this entry; nothing stands in its place (it once read "null").
  assert.equal(await d.locator('.banner-info').count(), 0);
  assert.deepEqual(await strayText(page), [], 'no stray null, undefined or NaN text in the dialog');
  assert.doesNotMatch(await d.innerText(), /\bnull\b/);
  await d.getByLabel('Amount').fill('200');
  await seq.step(page, 'edit-amount', 'Click the entry; change the amount to 200 g', {since: m});
  m = mark(page);
  await act(page, btn(d, 'SAVE'));
  let w = committed(page, m, 'entries.update');
  assert.deepEqual(Object.keys(w.args).sort(), ['amount', 'entry_id', 'expected_version', 'request_id'], 'only the changed field is sent');
  let back = entriesOf(await diary(COMPARISON)).find(e => e.id === addedId);
  assert.equal(back.amount, 200);
  await seq.step(page, 'saved-amount', 'SAVE', {since: m, readback: 'diary.get: amount 200 g, rev ' + back.rev});

  m = mark(page);
  await act(page, row());
  d = dlg(page, 'Edit Diary Entry');
  await page.setViewportSize({width: 390, height: 844});
  const top = name => d.getByLabel(name, {exact: true}).evaluate(e => Math.round(e.getBoundingClientRect().top));
  assert.equal(await top('Meal'), await top('Date'), 'on a phone Meal and Date stand on one line');
  await page.setViewportSize(VIEWPORT);
  await d.getByLabel('Meal').selectOption('snacks');
  await act(page, btn(d, 'SAVE'));
  back = entriesOf(await diary(COMPARISON)).find(e => e.id === addedId);
  assert.equal(back.meal, 'snacks');
  assert.ok(await page.locator('.meal[data-meal="snacks"] .entry[data-entry-id="' + addedId + '"]').isVisible());
  await seq.step(page, 'moved-meal', 'Change the meal to Snacks and SAVE', {since: m, readback: 'diary.get: meal snacks, rev ' + back.rev});

  m = mark(page);
  await act(page, row());
  d = dlg(page, 'Edit Diary Entry');
  await d.getByLabel('Date').fill(TODAY);
  await act(page, btn(d, 'SAVE'));
  committed(page, m, 'entries.update');
  assert.equal(entriesOf(await diary(COMPARISON)).some(e => e.id === addedId), false);
  assert.equal(entriesOf(await diary(COMPARISON)).length, 14, 'Nov 16 is back to its 14 foods');
  back = entriesOf(await diary(TODAY)).find(e => e.id === addedId);
  assert.ok(back, 'moved to ' + TODAY);
  await visit(page, host.url, '/diary/' + TODAY);
  assert.ok(await row().isVisible());
  await seq.step(page, 'moved-day', 'Change the date to Nov 18 (today) and SAVE; the entry is now on Nov 18', {since: m, readback: 'diary.get 2026-11-18 has ' + addedId});

  m = mark(page);
  await act(page, row());
  d = dlg(page, 'Edit Diary Entry');
  await d.getByLabel('Amount').fill('');
  await act(page, btn(d, 'SAVE'));
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'invalid_amount', 'an empty amount is refused in the form');
  assert.equal(await d.locator('.form-error-text').innerText(), ERRORS.invalid_amount);
  await d.getByLabel('Amount').fill(String(back.amount));
  await act(page, btn(d, 'SAVE'));
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'no_change', 'saving without a change says so and sends nothing');
  assert.equal(writesSince(page, m).length, 0);
  await act(page, d.getByRole('button', {name: 'DELETE'}));
  const c = dlg(page, 'Delete this entry?');
  await seq.step(page, 'confirm-delete', 'SAVE with the amount empty, then with no change: each is refused in the form and nothing is sent; then DELETE asks first', {since: m});
  m = mark(page);
  await act(page, btn(c, 'Delete'));
  assert.equal(await row().count(), 0);
  w = committed(page, m, 'entries.delete');
  assert.equal(entriesOf(await diary(TODAY)).some(e => e.id === addedId), false);
  await seq.step(page, 'deleted', 'Delete', {since: m, readback: 'diary.get 2026-11-18 no longer lists ' + addedId + ' (' + w.result.entry.state + ')'});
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
  await d.getByLabel('Copy to date').fill(COMPARISON);
  await act(page, btn(d, 'COPY'));
  assert.equal(await d.locator('.form-error-text').innerText(), 'Choose another day to copy to.', 'a day is not copied onto itself');
  await d.getByLabel('Copy to date').fill('');
  await act(page, btn(d, 'COPY'));
  assert.equal(await d.locator('.form-error-text').innerText(), 'Enter a date.');
  assert.equal(writesSince(page, m).length, 0, 'nothing is sent');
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
  // A long link has no space to break at: it wraps inside the card and never widens the page.
  await act(page, page.getByRole('button', {name: 'Edit day note'}));
  d = dlg(page, 'Edit Day Note');
  await d.getByLabel('Note').fill('https://example.com/' + 'soup'.repeat(120));
  await act(page, btn(d, 'SAVE NOTE'));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page keeps its width');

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
  // The page asks before a form opens, for each thing a completed day refuses. A reading and a fast it takes.
  const ask = dlg(page, 'This day is complete');
  for (const name of ['EXERCISE', 'NOTE', 'Add food to Lunch', 'FOOD']) {
    await act(page, btn(page, name));
    assert.ok(await ask.isVisible(), name + ' asks to reopen the day first');
    assert.equal(await page.locator('dialog.modal[open]').count(), 1, name + ' opens nothing else');
    if (name !== 'FOOD') await act(page, btn(ask, 'Cancel'));
  }
  await seq.step(page, 'asks-first', 'FOOD on the completed day: the page asks to reopen it before any form opens', {since: m, readback: 'diary.get: entry count unchanged (' + count + ')'});
  await act(page, btn(ask, 'Cancel'));
  assert.equal(await page.locator('dialog.modal[open]').count(), 0);
  await act(page, btn(page, 'BIOMETRIC'));
  assert.ok(await dlg(page, 'Add Biometric').isVisible(), 'a completed day still takes a reading');
  await page.keyboard.press('Escape'); await idle(page);
  // An entry can be looked at, not changed.
  await act(page, page.locator('.entry[data-entry-id]').first());
  const seen = dlg(page, 'Edit Diary Entry');
  assert.deepEqual([await btn(seen, 'SAVE').isDisabled(), await btn(seen, 'Reopen day').isEnabled()], [true, true]);
  await page.keyboard.press('Escape'); await idle(page);
  assert.equal(writesSince(page, m).length, 0, 'nothing was sent');
  assert.equal((await diary(TODAY)).day.status, 'completed');

  m = mark(page);
  await act(page, page.locator('.banner-done').getByRole('button', {name: 'Reopen day'}));
  committed(page, m, 'days.reopen');
  back = await diary(TODAY);
  assert.equal(back.day.status, 'reopened');
  assert.equal(await page.locator('.banner-done').count(), 0);
  await seq.step(page, 'reopened', 'Reopen day from the banner', {since: m, readback: 'diary.get 2026-11-18: status reopened'});
  // Agreeing to reopen goes on to the form that was asked for.
  await act(page, btn(page, 'Mark day complete'));
  m = mark(page);
  await act(page, btn(page, 'Add food to Lunch'));
  await act(page, btn(ask, 'Reopen day'));
  committed(page, m, 'days.reopen');
  assert.equal(await dlg(page, 'Add Food to Diary').count(), 1, 'the Add Food dialog opens after the day is reopened');
  assert.equal(new URL(page.url()).searchParams.get('meal'), 'lunch');
  await page.keyboard.press('Escape'); await idle(page);
  seq.write();
});

test('biometrics: the measure picker (search, tabs, choose, back), add three kinds, implausible value, edit, delete', async () => {
  const seq = new Sequence('biometrics', 'Biometrics: the Add Biometric picker and form');
  await visit(page, host.url, '/diary/' + TODAY);
  const list = () => host.agent.call('morselog.biometrics.list', {from: TODAY, to: TODAY});
  const shownKinds = d => d.locator('.measure-row').evaluateAll(rs => rs.map(r => r.dataset.kind));
  // The picker's MOST RECENT tab: the latest reading of each measure in the 92 days up to the day, newest first.
  const window = await host.agent.call('morselog.biometrics.list', {from: '2026-08-19', to: TODAY});
  const latest = new Map();
  for (const r of window.readings) latest.set(r.kind, r);
  const used = [...latest.values()].sort((a, b) => Date.parse(b.taken_at) - Date.parse(a.taken_at));
  const valueText = r => r.kind === 'blood_pressure' ? r.values.systolic + '/' + r.values.diastolic + ' mmHg'
    : Number((r.values[r.kind] ?? r.values.value).toFixed(1)).toLocaleString('en-US');

  let m = mark(page);
  await act(page, btn(page, 'BIOMETRIC'));
  let d = dlg(page, 'Add Biometric');
  assert.equal(await d.getAttribute('data-step'), 'picker', 'BIOMETRIC opens the picker');
  assert.equal(new URL(page.url()).search, '?add=biometric');
  assert.ok(await d.getByRole('searchbox', {name: 'Search measures'}).isVisible(), 'a search box');
  assert.ok(await d.getByRole('searchbox', {name: 'Search measures'}).evaluate(el => el === document.activeElement), 'the search box has the focus');
  assert.deepEqual(await d.getByRole('tab').allInnerTexts(), ['MOST RECENT', 'BROWSE ALL']);
  assert.equal(await d.getByRole('tab', {name: 'MOST RECENT'}).getAttribute('aria-selected'), 'true');
  assert.equal(await btn(d, 'ADD CUSTOM BIOMETRIC').isEnabled(), true, 'a measure of one’s own can be added');
  const recentKinds = await shownKinds(d), taken = new Map((await host.agent.call('morselog.measures.list', {date: TODAY})).measures.map(x => [x.kind, x.latest && Date.parse(x.latest.taken_at)]));
  assert.deepEqual([...recentKinds].sort(), [...taken].filter(x => x[1]).map(x => x[0]).sort(), 'MOST RECENT: every measure that has a reading');
  assert.ok(recentKinds.every((k, i) => !i || taken.get(k) <= taken.get(recentKinds[i - 1])), 'newest first');
  for (const r of used) {
    const detail = await d.locator('.measure-row[data-kind="' + r.kind + '"] .measure-detail').innerText();
    assert.ok(detail.startsWith(valueText(r)), r.kind + ': latest reading ' + valueText(r) + ' (shown: ' + detail + ')');
    assert.match(detail, /· [A-Z][a-z]{2} \d{1,2}, 2026, \d{1,2}:\d{2}\s[AP]M$/, r.kind + ': with its date and time');
  }
  assert.equal(await btn(d, 'ADD TO DIARY').isDisabled(), true, 'nothing to add before a measure is chosen');
  assert.ok(await d.locator('.bio-panel').evaluate(p => parseFloat(getComputedStyle(p).borderTopWidth) >= 1), 'the measures sit in a bordered panel');
  assert.deepEqual(await strayText(page), []);
  await seq.step(page, 'picker', 'BIOMETRIC: the picker, with a search box, MOST RECENT and BROWSE ALL, ADD CUSTOM BIOMETRIC, and ' +
    'the measures with their latest readings', {since: m, readback: 'biometrics.list 2026-08-19..' + TODAY + ': latest ' + used.map(r => r.kind + ' ' + valueText(r)).join(', ')});

  m = mark(page);
  const searchBox = d.getByRole('searchbox', {name: 'Search measures'});
  await searchBox.fill('pres');
  await idle(page);
  assert.deepEqual(await shownKinds(d), ['blood_pressure'], 'the search filters the measures');
  assert.equal(new URL(page.url()).searchParams.get('q'), 'pres', 'the search is kept in the URL');
  await seq.step(page, 'search', 'Type “pres”: only Blood Pressure is left', {since: m});
  await searchBox.fill('zzz');
  await idle(page);
  assert.equal(await d.locator('.measure-row').count(), 0);
  assert.match(await d.locator('.bio-panel').innerText(), /No recently used measure matches “zzz”/);
  await searchBox.fill('');
  await idle(page);
  assert.equal(await d.locator('.measure-row').count(), recentKinds.length);

  m = mark(page);
  await act(page, d.getByRole('tab', {name: 'BROWSE ALL'}));
  assert.equal(await d.getByRole('tab', {name: 'BROWSE ALL'}).getAttribute('aria-selected'), 'true');
  const measures = (await host.agent.call('morselog.measures.list', {date: TODAY})).measures;
  assert.deepEqual((await shownKinds(d)).sort(), measures.map(x => x.kind).sort(), 'BROWSE ALL: every kind the App knows, custom ones too');
  assert.equal(new URL(page.url()).searchParams.get('tab'), 'all');
  assert.equal(callsSinceCount(page, m), 0, 'the tabs need no further read');
  await seq.step(page, 'all-measures', 'BROWSE ALL tab: the ' + measures.length + ' kinds of measure in their groups', {since: m});

  m = mark(page);
  await act(page, d.locator('.measure-row[data-kind="weight"]'));
  assert.equal(await d.getAttribute('data-step'), 'form');
  assert.equal(new URL(page.url()).searchParams.get('kind'), 'weight');
  assert.ok(await btn(d, 'Back').isVisible(), 'a Back control');
  assert.ok(await d.locator('.bio-recent .recent-list li').count() > 0, 'recent readings of the measure are listed');
  assert.equal(await btn(d, 'ADD TO DIARY').isEnabled(), true);
  await d.getByLabel('Weight', {exact: true}).fill('67.4');
  await d.getByLabel('Time').fill('07:30');
  await seq.step(page, 'weight-form', 'Choose Weight: the form, with its recent readings; type 67.4 kg at 7:30 AM', {since: m});

  m = mark(page);
  await act(page, btn(d, 'Back'));
  assert.equal(await d.getAttribute('data-step'), 'picker', 'Back returns to the picker');
  assert.equal(await d.getByRole('tab', {name: 'BROWSE ALL'}).getAttribute('aria-selected'), 'true', 'on the tab it came from');
  assert.equal(new URL(page.url()).searchParams.get('kind'), null);
  assert.equal(await btn(d, 'ADD TO DIARY').isDisabled(), true);
  await seq.step(page, 'back', 'Back: the picker again, on BROWSE ALL', {since: m});
  await act(page, d.locator('.measure-row[data-kind="weight"]'));
  await d.getByLabel('Weight', {exact: true}).fill('67.4');
  await d.getByLabel('Time').fill('07:30');
  m = mark(page);
  await act(page, btn(d, 'ADD TO DIARY'));
  let w = committed(page, m, 'biometrics.add');
  const weightId = w.result.reading.id;
  let back = (await list()).readings.find(r => r.id === weightId);
  assert.deepEqual([back.kind, back.values.weight, back.unit, back.taken_at], ['weight', 67.4, 'kg', '2026-11-18T07:30:00-08:00']);
  assert.equal(await page.locator('.entry-bio[data-reading-id="' + weightId + '"] .e-time').innerText(), '7:30 AM', 'shown in the account’s time zone');
  assert.equal(new URL(page.url()).search, '', 'closing the dialog clears its URL state');
  await seq.step(page, 'weight-added', 'Choose Weight again, 67.4 kg at 7:30 AM, ADD TO DIARY: the reading shows under Biometrics', {since: m, readback: 'biometrics.list: ' + weightId + ' 67.4 kg 07:30'});

  m = mark(page);
  await act(page, btn(page, 'BIOMETRIC'));
  d = dlg(page, 'Add Biometric');
  await d.getByRole('searchbox', {name: 'Search measures'}).fill('bp');
  await d.getByRole('searchbox', {name: 'Search measures'}).press('Enter');
  await idle(page);
  assert.equal(await d.getAttribute('data-step'), 'form', 'Enter in the search box opens the only match');
  assert.equal(new URL(page.url()).searchParams.get('kind'), 'blood_pressure');
  await d.getByLabel('Systolic').fill('132');
  await d.getByLabel('Diastolic').fill('84');
  await d.getByLabel('Pulse').fill('64');
  await act(page, btn(d, 'ADD TO DIARY'));
  w = committed(page, m, 'biometrics.add');
  back = (await list()).readings.find(r => r.id === w.result.reading.id);
  assert.deepEqual([back.kind, back.values, back.unit], ['blood_pressure', {systolic: 132, diastolic: 84, pulse: 64}, 'mmHg'], 'the plan’s accepted reading, 132/84 mmHg');
  assert.match(await page.locator('.entry-bio[data-reading-id="' + w.result.reading.id + '"]').innerText(), /132\/84 mmHg/);
  await seq.step(page, 'bp-added', 'BIOMETRIC, search “bp”, Enter: Blood Pressure; 132/84 mmHg, pulse 64, ADD TO DIARY: the reading is stored', {since: m, readback: 'biometrics.list: ' + w.result.reading.id + ' blood_pressure 132/84 mmHg pulse 64'});

  m = mark(page);
  await act(page, btn(page, 'BIOMETRIC'));
  d = dlg(page, 'Add Biometric');
  await act(page, d.getByRole('tab', {name: 'BROWSE ALL'}));
  await act(page, d.locator('.measure-row[data-kind="glucose"]'));
  await d.getByLabel('Glucose').fill('96');
  await d.getByLabel('Context').selectOption('fasting');
  await act(page, btn(d, 'ADD TO DIARY'));
  w = committed(page, m, 'biometrics.add');
  back = (await list()).readings.find(r => r.id === w.result.reading.id);
  assert.deepEqual([back.values.glucose, back.context], [96, 'fasting']);
  await seq.step(page, 'glucose-added', 'BIOMETRIC, BROWSE ALL, Blood Glucose: 96 mg/dL fasting, ADD TO DIARY', {since: m, readback: 'biometrics.list: glucose 96 fasting'});

  // A direct address with the measure opens the form at once, and a reload keeps it. The plan's refused case:
  // systolic 400 is implausible_value, and nothing is stored.
  m = mark(page);
  const before = (await list()).readings.map(r => r.id + ' ' + r.rev);
  await visit(page, host.url, '/diary/' + TODAY + '?add=biometric&kind=blood_pressure');
  d = dlg(page, 'Add Biometric');
  assert.equal(await d.getAttribute('data-step'), 'form', '?add=biometric&kind=blood_pressure opens the form');
  await page.reload(); await idle(page);
  d = dlg(page, 'Add Biometric');
  assert.equal(await d.getAttribute('data-step'), 'form', 'and a reload keeps it');
  assert.equal(new URL(page.url()).searchParams.get('kind'), 'blood_pressure');
  await d.getByLabel('Systolic').fill('400');
  await d.getByLabel('Diastolic').fill('84');
  await act(page, btn(d, 'ADD TO DIARY'));
  const refused = lastWrite(page, m, 'biometrics.add');
  assert.deepEqual([refused.args.kind, refused.args.systolic, refused.args.diastolic, refused.result && refused.result.status],
    ['blood_pressure', 400, 84, 'implausible_value'], 'the form sent the reading, and the App refused it');
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'implausible_value');
  assert.equal(await d.locator('.form-error-text').innerText(), 'This systolic reading is outside the plausible range (60 to 260 mmHg).');
  assert.deepEqual((await list()).readings.map(r => r.id + ' ' + r.rev), before, 'nothing stored');
  await seq.step(page, 'implausible', 'Open ?add=biometric&kind=blood_pressure directly (the form; a reload keeps it); systolic 400, diastolic 84: the App refuses with implausible_value', {since: m, readback: 'biometrics.list: unchanged, ' + before.length + ' readings that day'});
  await d.getByLabel('Systolic').fill('124');
  for (const [name, text] of [['Date', 'Enter a date.'], ['Time', 'Enter a time.']]) {
    const box = d.getByLabel(name, {exact: true}), was = await box.inputValue();
    m = mark(page);
    await box.fill('');
    await act(page, btn(d, 'ADD TO DIARY'));
    assert.equal(await d.locator('.form-error-text').innerText(), text);
    assert.equal(writesSince(page, m).length, 0);
    await box.fill(was);
    assert.equal(await d.locator('.form-error').isVisible(), false, 'the message goes away with the correction');
  }
  await act(page, btn(d, 'CANCEL'));
  await act(page, btn(dlg(page, 'Discard what you typed?'), 'Discard'));

  m = mark(page);
  await act(page, page.locator('.entry-bio[data-reading-id="' + weightId + '"]'));
  d = dlg(page, 'Edit Biometric');
  assert.equal(await d.getAttribute('data-step'), 'form', 'editing a reading opens its form');
  assert.equal(await d.locator('.bio-picker').count(), 0, 'with no picker');
  assert.equal(await btn(d, 'Back').count(), 0, 'and no Back');
  await d.getByLabel('Weight', {exact: true}).fill('67.2');
  await act(page, btn(d, 'SAVE'));
  back = (await list()).readings.find(r => r.id === weightId);
  assert.equal(back.values.weight, 67.2);
  await seq.step(page, 'weight-edited', 'Click the weight row: the form opens directly; change to 67.2, SAVE', {since: m, readback: 'biometrics.list: ' + weightId + ' 67.2 kg, rev ' + back.rev});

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

test('Display Settings reach the diary: first day of the week, units of readings, lab results and water', async () => {
  const NAMES = ['week', 'mass', 'lab', 'water-unit'], call = (name, args = {}) => host.agent.call('morselog.' + name, args);
  const set = async values => {
    await visit(page, host.url, '/more/display');
    const was = {};
    for (const name of NAMES) {
      was[name] = await page.locator('input[name="' + name + '"]:checked').getAttribute('value');
      await page.locator('input[name="' + name + '"][value="' + values[name] + '"]').check();
      await idle(page);
    }
    return was;
  };
  const week = async () => {
    await act(page, page.locator('.date-btn'));
    const r = await page.locator('.cal-grid').evaluate(g => {
      const cells = [...g.children];
      return [cells.slice(0, 7).map(x => x.textContent).join(''), cells.findIndex(x => x.getAttribute('aria-label') === 'Wed, Nov 18, 2026') % 7];
    });
    await page.keyboard.press('Escape');
    return r;
  };
  const was = await set({week: 'mon', mass: 'oz', lab: 'mmol/L', 'water-unit': 'ml'});
  assert.notDeepEqual(was, {week: 'mon', mass: 'oz', lab: 'mmol/L', 'water-unit': 'ml'});
  try {
    await visit(page, host.url, '/diary/' + TODAY);
    assert.deepEqual(await week(), ['MTWTFSS', 2], 'the calendar starts on Monday, and Wednesday is its third column');
    assert.match(await page.locator('.water-sum').innerText(), / ml$/);
    // The picker: the latest reading of each measure, converted by the App.
    const measures = (await call('measures.list', {date: TODAY})).measures.filter(x => x.latest);
    assert.ok(measures.some(x => x.latest.unit === 'kg') && measures.some(x => x.latest.unit === 'mg/dL'), 'the account has readings stored in the other units');
    await act(page, btn(page, 'BIOMETRIC'));
    let d = dlg(page, 'Add Biometric');
    for (const x of measures.filter(x => x.units.length > 1)) {
      const text = await d.locator('.measure-row[data-kind="' + x.kind + '"] .measure-detail').innerText();
      assert.ok(text.includes(x.preferred_unit + ' · '), x.name + ' in ' + x.preferred_unit + ': ' + text);
    }
    await act(page, d.locator('.measure-row[data-kind="weight"]'));
    assert.equal(await d.getByLabel('Unit').inputValue(), 'lb', 'the form starts in the chosen unit');
    for (const text of await d.locator('.recent-value').allInnerTexts()) assert.match(text, /^[\d.]+ lb$/);
    // A reading entered in kg keeps its unit; it is only shown in lb.
    await d.getByLabel('Unit').selectOption('kg');
    await d.getByLabel('Weight', {exact: true}).fill('68');
    let m = mark(page);
    await act(page, btn(d, 'ADD TO DIARY'));
    const {reading} = committed(page, m, 'biometrics.add').result, row = page.locator('.entry-bio[data-reading-id="' + reading.id + '"]');
    assert.deepEqual([reading.unit, reading.values], ['kg', {weight: 68}]);
    assert.match(await page.locator('.toast').innerText(), /Weight: 149\.9 lb$/);
    assert.equal(await row.locator('.e-bio').innerText(), '149.9 lb');
    await act(page, row);
    d = dlg(page, 'Edit Biometric');
    assert.deepEqual([await d.getByLabel('Weight', {exact: true}).inputValue(), await d.getByLabel('Unit').inputValue()], ['149.9', 'lb']);
    await d.getByLabel('Time').fill('08:20');
    m = mark(page);
    await act(page, btn(d, 'SAVE'));
    const saved = committed(page, m, 'biometrics.update');
    assert.deepEqual([saved.args.unit, saved.args.weight, saved.result.reading.unit, saved.result.reading.values], [undefined, undefined, 'kg', {weight: 68}], 'a new time leaves the stored value alone');
    await act(page, row);
    d = dlg(page, 'Edit Biometric');
    await act(page, d.getByRole('button', {name: 'DELETE'}));
    assert.match(await dlg(page, 'Delete this reading?').innerText(), /149\.9 lb/);
    await act(page, btn(dlg(page, 'Delete this reading?'), 'Delete'));
    await visit(page, host.url, '/diary/' + TODAY + '?add=exercise&code=01014');
    assert.match(await dlg(page, 'Add Exercise').locator('.ex-burn').innerText(), /7 MET · [\d.]+ lb · 30 minutes/);
    await page.keyboard.press('Escape'); await idle(page);
  } finally { await set(was); }
  await visit(page, host.url, '/diary/' + TODAY);
  assert.deepEqual(await week(), ['SMTWTFS', 3]);
  assert.doesNotMatch(await page.locator('.meal[data-meal="biometrics"]').innerText(), / lb/);
});

test('an empty day: nothing to copy, no targets met, empty rings; a list of foods refuses an amount the App would refuse', async () => {
  const empty = '2026-11-25';
  assert.equal(entriesOf(await diary(empty)).length, 0);
  await visit(page, host.url, '/diary/' + empty);
  await act(page, page.getByRole('button', {name: 'Day actions'}));
  const copy = page.getByRole('menuitem', {name: /^Copy this day to/});
  assert.equal(await copy.isDisabled(), true);
  assert.match(await copy.innerText(), /No food is logged on this day/, 'and it says why');
  await act(page, page.locator('.diary-cols'));
  assert.match(await page.locator('.score-row').innerText(), /^–\s+Targets met\s+No food is logged on this day/);
  assert.equal(await page.locator('.energy-rings .ring').first().locator('.ring-arc').count(), 0, 'the Consumed ring is empty at 0 kcal');

  // "Add Foods" for a saved meal or a recipe: more than 10,000 is refused at once, as 0 is, and nothing is added.
  const added = await page.evaluate(async () => {
    const {openPickFood} = await import('/src/dialogs/add-food.js');
    window.picked = [];
    openPickFood({title: 'Add Foods', button: 'ADD FOOD', many: true, onPick: x => window.picked.push(x.amount)});
    return window.picked.length;
  });
  assert.equal(added, 0);
  const d = dlg(page, 'Add Foods');
  await d.getByLabel('Search foods').fill('banana');
  await act(page, btn(d, 'SEARCH'));
  await act(page, d.locator('tr.result').first());
  for (const amount of ['0', '99999']) {
    await d.locator('.amount-input').fill(amount);
    await act(page, btn(d, 'ADD FOOD'));
    assert.equal(await d.locator('.form-error-text').innerText(), ERRORS.invalid_amount, amount);
  }
  await act(page, d.getByRole('tab', {name: 'Custom'}));
  assert.equal(await d.locator('.form-error').isVisible(), false, 'another tab leaves the message behind');
  await act(page, d.getByRole('tab', {name: 'All', exact: true}));
  await act(page, d.locator('tr.result').first());
  await d.locator('.amount-input').fill('2');
  await act(page, btn(d, 'ADD FOOD'));
  assert.deepEqual(await page.evaluate(() => window.picked), [2]);
  await page.keyboard.press('Escape'); await idle(page);
});

test('custom foods: list, sort, search, create, duplicate name, new version, archive, log', async () => {
  const seq = new Sequence('custom-food', 'Custom foods');
  await visit(page, host.url, '/diary/' + TODAY);
  let m = mark(page);
  await openGroup(page, 'Foods');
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
  assert.deepEqual(await page.getByLabel('Sort order').locator('option').allInnerTexts(), ['Last changed first', 'Name, A to Z', 'Name, Z to A']);
  await seq.step(page, 'list', 'Rail: Foods, Custom Foods: every food, last changed first, in a scrolling list', {since: m,
    readback: 'foods.search custom sort recent: ' + recent.total + ' custom foods active and listed, newest ' + recent.items.slice(0, 3).map(f => f.name).join(', ')});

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
  await act(page, btn(dlg(page, 'Discard what you typed?'), 'Discard'));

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
  for (const role of ['button', 'link']) for (const name of ['Log this food', 'Edit']) assert.equal(await page.getByRole(role, {name, exact: true}).count(), 0, name + ' is gone');
  await seq.step(page, 'archived', 'Archive and confirm: the food can no longer be edited or logged', {since: m, readback: 'foods.get: status archived'});

  m = mark(page);
  await act(page, page.getByRole('link', {name: 'Custom Foods'}).last());
  assert.equal(await page.locator('.list-row', {hasText: 'GUI test'}).count(), 0, 'archived foods are not listed');
  await act(page, page.locator('.list-row', {hasText: 'Homemade Granola'}));
  await act(page, page.getByRole('link', {name: 'Log this food'}));
  d = dlg(page, 'Add Food to Diary');
  assert.equal(await d.getByRole('tab', {name: 'Custom'}).getAttribute('aria-selected'), 'true');
  assert.ok(await d.locator('tr.result', {hasText: 'Homemade Granola'}).count() >= 1);
  await seq.step(page, 'log-from-detail', 'Open Homemade Granola, Log this food: the Add Food dialog opens on Custom with it found', {since: m});
  await act(page, btn(d, 'CANCEL'));
  seq.write();
});

test('recipes: list, sort, search, detail, log a recipe', async () => {
  const seq = new Sequence('recipes', 'Custom recipes: list, detail, log');
  await visit(page, host.url, '/diary/' + TODAY);
  let m = mark(page);
  await openGroup(page, 'Foods');
  await act(page, page.getByRole('link', {name: 'Custom Recipes'}));
  const list = await host.agent.call('morselog.recipes.list', {});
  const recent = await host.agent.call('morselog.foods.search', {query: '', scope: 'recipes', sort: 'recent', limit: 50});
  const names = () => page.locator('.list-row .row-name').allInnerTexts();
  assert.equal(lastCall(page, m).args.sort, 'recent');
  assert.deepEqual(await names(), recent.items.map(x => x.name), 'every recipe, in the App’s Most Recent order');
  assert.deepEqual(recent.items.map(x => x.name), list.recipes.map(x => x.name), 'the same order as recipes.list (most recent first)');
  assert.deepEqual(recent.items.slice(0, 3).map(x => x.name), ['Lentil Soup', 'Chicken Stir-Fry', 'Overnight Oats'], 'the newest three first');
  assert.ok(await page.locator('.list-box').evaluate(b => getComputedStyle(b).overflowY === 'auto' && b.scrollHeight > b.clientHeight), 'a scrolling list box');
  await seq.step(page, 'list', 'Rail: Foods, Custom Recipes: every recipe, last changed first, with CREATE RECIPE and IMPORT RECIPE', {since: m,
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
  assert.equal(await page.getByRole('link', {name: 'Edit recipe'}).getAttribute('href'), '/foods/recipes/' + id + '/edit');
  await seq.step(page, 'detail', 'Search “soup”, open Lentil Soup: ingredients, nutrition per serving and Edit recipe', {since: m, readback: 'recipes.get ' + id + ': ' + recipe.ingredients.length + ' ingredients, ' + recipe.servings + ' servings'});

  m = mark(page);
  await act(page, page.getByRole('link', {name: 'Log this recipe'}));
  const d = dlg(page, 'Add Food to Diary');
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
  await openGroup(page, 'More');
  assert.equal(await page.locator('.rail a[data-nav="targets"]').innerText(), 'Targets + Profile');
  await act(page, page.locator('.rail a[data-nav="targets"]'));
  assert.equal(new URL(page.url()).pathname, '/targets');
  assert.equal(await page.locator('h1.page-title').innerText(), 'Targets + Profile');
  let t = await get();
  assert.match(await page.locator('.energy-value').innerText(), new RegExp(t.energy.kcal.toLocaleString('en-US')));
  assert.deepEqual(await page.locator('.macro-card .segments .seg').allInnerTexts(), ['Ratios', 'Fixed Targets', 'Keto Calculator'], 'three ways to set the macros');
  await seq.step(page, 'open', 'Rail: More, Targets + Profile', {since: m, readback: 'targets.get: energy ' + t.energy.kcal + ' kcal, version ' + t.version_id});

  // The profile form holds what the App reports (tests/browser/body.test.cjs changes it).
  const prof = (await host.agent.call('morselog.profile.get', {})).profile, card = page.locator('.profile-card');
  assert.equal(await card.getByLabel('Name', {exact: true}).inputValue(), prof.display_name);
  assert.equal(await card.getByLabel('Birth year').inputValue(), prof.birth_date.slice(0, 4));
  assert.equal(await card.getByLabel('Activity level').inputValue(), prof.activity_level);
  assert.equal(await card.getByLabel('Time zone').inputValue(), prof.timezone);
  assert.equal(await page.locator('.account-name').innerText(), prof.display_name);
  await card.scrollIntoViewIfNeeded();
  await seq.step(page, 'profile', 'The Profile card: name, sex, birth date, height, activity level, life stage and time zone, all editable',
    {readback: 'profile.get: ' + [prof.sex, prof.birth_date, prof.height_cm + ' cm', prof.activity_level].join(', ')});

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
  await seq.step(page, 'override-needed', 'EDIT sodium, maximum 2,300 mg, SAVE: the App asks for a reason', {since: m, readback: 'targets.get: sodium maximum still 1,500'});
  m = mark(page);
  await d.getByLabel('Reason').fill('Endurance training block; cleared with my cardiologist by phone.');
  await act(page, btn(d, 'SAVE TARGET'));
  t = await get();
  assert.deepEqual([row(t, 'sodium').maximum, row(t, 'sodium').override], [2300, true]);
  const history = await host.agent.call('morselog.targets.history', {nutrient: 'sodium'});
  assert.equal(history.versions[history.versions.length - 1].reason, 'Endurance training block; cleared with my cardiologist by phone.');
  assert.match(await page.locator('.history-card').innerText(), /Loosens what a professional set/);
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
  await act(page, btn(dlg(page, 'Discard what you typed?'), 'Discard'));

  // A percent split that does not add up to 100: the App's invalid_range, under a headline for that case.
  m = mark(page);
  const macroCard = page.locator('.macro-card'), macroField = x => macroCard.getByLabel(x + ', percent of energy');
  const protein = await macroField('Protein').inputValue(), shares = await macroCard.locator('input[aria-label$="percent of energy"]').evaluateAll(l => l.map(i => Number(i.value)));
  await macroField('Protein').fill(String(Number(protein) + 105 - shares.reduce((a, x) => a + x, 0)));
  await act(page, btn(macroCard, 'SAVE RATIOS'));
  assert.equal(lastWrite(page, m, 'targets.set').result.status, 'invalid_range', 'the App refuses the split');
  assert.match(await macroCard.innerText(), /add up to 105%/, 'the message names the split and its total');
  assert.equal((await get()).macros.protein, Number(protein), 'nothing saved');
  await seq.step(page, 'macro-split', 'Ratios that add up to 105%, SAVE RATIOS: the App refuses (invalid_range), and the message says what to fix', {since: m});

  m = mark(page);
  await macroField('Protein').fill(protein);
  await act(page, btn(macroCard, 'CHANGE ENERGY TARGET'));
  d = page.locator('dialog.modal[open]');
  await d.getByLabel('Energy target in kcal').fill('1900');
  await act(page, d.getByRole('button', {name: /^SAVE/}));
  t = await get();
  assert.equal(t.energy.kcal, 1900);
  assert.match(await page.locator('.energy-value').innerText(), /1,900 kcal/);
  await seq.step(page, 'energy', 'CHANGE ENERGY TARGET to 1,900 kcal and save', {since: m, readback: 'targets.get: energy 1,900 kcal'});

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
  assert.match(await page.locator('.weight-box').innerText(), /Now (67 kg|67\.0 kg|147\.7 lb)/);
  const after = await get();
  assert.equal(after.profile.weight_kg, 67);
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
  let d = dlg(p, 'Add Food to Diary');
  assert.ok(await d.isVisible(), 'a direct visit opens the dialog from the URL');
  assert.equal(await d.getByLabel('Search foods').inputValue(), 'apple');
  const rows = await d.locator('tr.result').count();
  assert.ok(rows > 0);
  await seq.step(p, 'direct-dialog', 'Direct visit /diary/2026-11-16?add=food&q=apple');
  await p.reload(); await idle(p);
  d = dlg(p, 'Add Food to Diary');
  assert.equal(await d.locator('tr.result').count(), rows);
  await seq.step(p, 'reloaded-dialog', 'Reload: the same dialog and results');
  await act(p, btn(d, 'CANCEL'));
  assert.equal(new URL(p.url()).search, '');

  // The biometric picker's state is in the address too: the tab and the search survive a reload.
  await visit(p, host.url, '/diary/' + COMPARISON + '?add=biometric&tab=all&q=glu');
  d = dlg(p, 'Add Biometric');
  assert.equal(await d.getAttribute('data-step'), 'picker');
  assert.equal(await d.getByRole('tab', {name: 'BROWSE ALL'}).getAttribute('aria-selected'), 'true');
  assert.equal(await d.getByRole('searchbox', {name: 'Search measures'}).inputValue(), 'glu');
  assert.deepEqual(await d.locator('.measure-row').evaluateAll(rs => rs.map(r => r.dataset.kind)), ['glucose']);
  await p.reload(); await idle(p);
  d = dlg(p, 'Add Biometric');
  assert.deepEqual(await d.locator('.measure-row').evaluateAll(rs => rs.map(r => r.dataset.kind)), ['glucose'], 'the same picker after a reload');
  await seq.step(p, 'direct-picker', 'Direct visit /diary/2026-11-16?add=biometric&tab=all&q=glu, then reload: the picker on BROWSE ALL, filtered by “glu”');
  // In the search box, a first Escape clears the search (as a search box does) and a second closes the dialog.
  await p.keyboard.press('Escape'); await idle(p);
  assert.equal(await d.getByRole('searchbox', {name: 'Search measures'}).inputValue(), '', 'the first Escape clears the search');
  assert.ok(await d.locator('.measure-row').count() > 3, 'and every measure shows again');
  assert.equal(new URL(p.url()).searchParams.get('q'), null);
  await p.keyboard.press('Escape'); await idle(p);
  assert.equal(await d.count(), 0, 'the second Escape closes the dialog');
  assert.equal(new URL(p.url()).search, '', 'and clears its address state');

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
  // An unknown food or recipe: a not-found page under a real title, with the way back to its list.
  for (const [path, title, list, back] of [['/foods/custom/cf-9999', 'Custom food not found', 'Custom Foods', '/foods/custom'],
    ['/foods/custom/fdc-169823', 'Custom food not found', 'Custom Foods', '/foods/custom'],
    ['/foods/recipes/rcp-9999', 'Recipe not found', 'Custom Recipes', '/foods/recipes']]) {
    await visit(p, host.url, path);
    assert.equal(await p.locator('h1.page-title').innerText(), title, path);
    assert.equal(await p.title(), title + ' · ' + list + ' · Morselog', path + ': the window title');
    assert.equal(await p.locator('.page-missing').getAttribute('data-code'), 'not_found');
    if (path === '/foods/recipes/rcp-9999') {
      await seq.step(p, 'unknown-recipe', 'Direct visit ' + path + ': “' + title + '”, with Back to ' + list);
      await act(p, p.getByRole('link', {name: 'Back to ' + list}));
      assert.equal(new URL(p.url()).pathname, back);
    } else {
      assert.equal(await p.getByRole('link', {name: 'Back to ' + list}).getAttribute('href'), back);
    }
  }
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
  const noteBefore = (await diary(TODAY)).day.note;
  const seq = new Sequence('error-codes', 'Error codes: how the page shows each one (replies injected by the test), the App’s real no_conversion, and a retried write');
  await visit(page, host.url, '/diary/' + TODAY);

  // The approved Diary error case, for real. The page cannot send it: the unit list holds only the food's own
  // units. So the test sends entries.add with 2 "cup" of the salmon (no cup portion) through the page's own bridge
  // module, and the App's reply is recorded. The business test is tests/workflows/diary.cjs ("2 \"cups\"").
  const salmonEntry = entriesOf(await diary(COMPARISON)).find(e => e.food.id === 'fdc-171998');
  const salmon = (await host.agent.call('morselog.foods.get', {food_id: salmonEntry.food.id})).food;
  assert.ok(!salmon.units.includes('cup'), 'the salmon has no cup portion: ' + salmon.units.join(', '));
  await act(page, btn(page, 'FOOD'));
  const fd = dlg(page, 'Add Food to Diary');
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
      // One sentence: the App's own where it names the case, the page's general text for the other codes.
      const said = 'Injected ' + code + ' for the GUI test.', text = await d.locator('.form-error-text').innerText();
      assert.equal(text, await page.evaluate(async e => (await import('/src/meta.js')).errorText(e), {code, message: said}));
      assert.ok(text === said || text === ERRORS[code], code + ': ' + text);
    }
    shown.push(code);
    const note = code === 'no_conversion' ? ' The page itself cannot send no_conversion: its unit lists offer only the food’s own units. Row 1 has the ' +
      'App’s real reply through the page’s bridge; the business test is `tests/workflows/diary.cjs` (2 “cups” of a food with no cup portion).' : '';
    await seq.step(page, code.replace(/_/g, '-'), 'SAVE NOTE; the test answers with ' + code + ' to show its message.' + note, {since: m, target: d});
    if (code === 'stale_version') { await act(page, btn(d, 'Reload and review')); }
  }
  assert.equal((await diary(TODAY)).day.note, noteBefore, 'none of the injected failures saved anything');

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
    'replies are in row 1 (no_conversion) and ' + (shown.length + 3) + ' (the retried write), and in the other sequences: day_completed (copy), ' +
    'duplicate_name (custom-food), implausible_value (biometrics), invalid_range and override_reason_required (targets), ' +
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

test('narrow windows: every page fits at 1920, 1600, 1280, 1000 and 390 px, names stay readable, and the menu opens', async () => {
  const p = await newPage('/diary/2026-11-16');
  // The diary pages, two details, and every address in the rail.
  const rails = await p.locator('.rail a[data-nav]').evaluateAll(all => all.map(a => a.getAttribute('href')));
  const paths = ['/diary/2026-11-16', '/diary/' + TODAY, '/foods/custom/cf-0009', '/foods/recipes/rcp-0001', '/foods/recipes/new', '/more/sharing/preview/share-0003', '/more/sharing/preview/share-0003?tab=vitamins', '/trends/print?parts=overview,nutrients,measures,days,foods', ...rails.filter(x => x !== '/diary')];
  const seq = new Sequence('narrow-windows', 'The pages at 1280 and 390 px');
  const pictured = ['/dashboard', '/diary/2026-11-16', '/foods/custom', '/foods/recipes', '/foods/recipes/rcp-0001', '/targets', '/trends/charts', '/more/fasting', '/more/sharing', '/more/sharing/preview/share-0003', '/plans'];
  for (const at of paths) {
    await visit(p, host.url, at);
    for (const width of [1920, 1600, 1280, 1000, 390]) {
      await p.setViewportSize({width, height: width === 390 ? 844 : 900});
      await idle(p);
      const m = await p.evaluate(() => {
        const box = e => e.getBoundingClientRect(), shown = e => e.getClientRects().length > 0;
        const cut = [...document.querySelectorAll('.n-name, .n-amount, .n-pct, .e-amount, .e-energy, .c-desc, .c-amount, .tool')].filter(e => shown(e) && e.scrollWidth > e.clientWidth + 1);
        const wraps = [...document.querySelectorAll('.n-amount, .n-pct')].filter(e => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1; });
        return {page: document.documentElement.scrollWidth, window: innerWidth, cut: cut.map(e => e.className + ' ' + e.textContent), wraps: wraps.map(e => e.textContent),
          names: [...document.querySelectorAll('.entry .e-name')].filter(e => box(e).width < 100).map(e => e.textContent),
          boxes: [...document.querySelectorAll('.table-scroll')].filter(e => shown(e) && e.scrollWidth > e.clientWidth + 1).map(e => e.closest('section')?.querySelector('h2')?.textContent || e.className)};
      });
      const where = at + ' at ' + width + ' px: ';
      assert.ok(m.page <= m.window, where + 'the page is ' + m.page + ' px wide');
      assert.deepEqual([m.cut, m.wraps, m.names], [[], [], []], where + 'nothing is cut off, wrapped or squeezed out');
      assert.deepEqual(m.boxes, [], where + 'no table needs a sideways scroll inside its card');
      if (pictured.includes(at) && (width === 1280 || width === 390)) await seq.step(p, width + at.replace(/[^a-z0-9]+/gi, '-'), at + ' in a window ' + width + ' px wide');
    }
  }
  // At 390 px the rail is a menu.
  const toggle = p.locator('.rail-toggle'), rail = p.locator('#rail');
  await rail.waitFor({state: 'hidden'});
  await toggle.click();
  await rail.waitFor({state: 'visible'});
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  await seq.step(p, '390-menu', 'The menu button opens the rail');
  await p.keyboard.press('Escape');
  await rail.waitFor({state: 'hidden'});
  await toggle.click();
  await rail.getByRole('link', {name: 'Diary', exact: true}).click();
  await idle(p);
  assert.match(new URL(p.url()).pathname, /^\/diary/);
  await rail.waitFor({state: 'hidden'});
  seq.write();
});

test('no console errors on any page the tests opened', () => {
  const errors = pages.flatMap(p => p.morselog.errors);
  assert.deepEqual(errors, []);
});

// Checked each time the GUI settled, on every page and dialog the tests opened (support/browser.cjs strayText).
test('no page or dialog the tests opened showed the text “null”, “undefined” or “NaN”', () => {
  const strays = pages.flatMap(p => p.morselog.strays);
  assert.deepEqual(strays, []);
});
