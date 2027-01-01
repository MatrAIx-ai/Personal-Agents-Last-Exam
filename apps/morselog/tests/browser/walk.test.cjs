'use strict';
// Browser tests of the outside tester's walk of 2027-01-01 (Playwright + node:test). Each test is one thing that went wrong for a
// person who had never seen Morselog: choices lost while a page loads, Back and Escape that take work away, pages that talk about a
// test, labels and icons that differ from the reference, settings that come back after a reload.
//
//   node --test apps/morselog/tests/browser/walk.test.cjs
//
// Every write is read back through a separate Agent MCP connection. They write no evidence.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {startMorselog, APP_DIR} = require('./support/host.cjs');
const {launch, openPage, idle, visit, mark, writesSince} = require('./support/browser.cjs');

const TODAY = '2026-11-18', DAY = '2026-11-16';
let host, browser, context, page;
const T = name => 'morselog.' + name, agent = (name, args = {}) => host.agent.call(T(name), args);
const dlg = title => page.locator('dialog.modal[open]').filter({has: page.locator('.modal-title', {hasText: title})});
const btn = (scope, name) => scope.getByRole('button', {name, exact: true});
async function act(locator) { await locator.click(); await idle(page); }
const go = p => visit(page, host.url, p);
const at = () => { const u = new URL(page.url()); return u.pathname + u.search; };
const query = () => Object.fromEntries(new URL(page.url()).searchParams);
const text = async locator => (await locator.innerText()).replace(/\s+/g, ' ').trim();
const dialogs = () => page.locator('dialog.modal[open]').count();
async function back() { await page.goBack(); await idle(page); }
function committed(since, name) {
  const w = writesSince(page, since).filter(c => c.name === T(name)).pop();
  assert.ok(w, 'the GUI sent ' + name);
  assert.equal(w.result && w.result.status, 'committed', name + ': ' + JSON.stringify(w.result).slice(0, 400));
  return w;
}
async function reset() {
  const s = await host.infra.call('env.snapshot');
  await host.infra.call('env.reset', {expected_version: s.version});
}

test.before(async () => {
  host = await startMorselog({seed: 'default'});
  browser = await launch();
  context = await browser.newContext({viewport: {width: 1280, height: 900}});
  page = await openPage(context);
  await page.goto(host.accessUrl);
  await idle(page);
});
test.after(async () => {
  if (browser) await browser.close();
  if (host) await host.close();
});

// ---- choices made while a page loads (6) ----
test('a choice made while the page loads is kept: the Oracle, Suggest Food, Charts, the report, the lists', async () => {
  for (const wait of [0, 300]) {
    await go('/foods/finder');
    await page.getByLabel('Nutrient', {exact: true}).selectOption('iron');
    await page.waitForTimeout(wait);
    await btn(page, 'Find').click();
    await idle(page);
    assert.equal(query().n, 'iron', 'Iron, then Find after ' + wait + ' ms');
    assert.equal(await page.getByLabel('Nutrient', {exact: true}).inputValue(), 'iron');
    assert.match(await text(page.locator('.finder-table thead')), /Iron in 100 g/);
  }
  await go('/foods/finder');
  await page.getByLabel('Nutrient', {exact: true}).selectOption('zinc');
  await page.getByLabel('Compare by').selectOption('serving');
  await page.getByLabel('Name contains').pressSequentially('bread', {delay: 30});
  await idle(page);
  assert.equal(await page.getByLabel('Name contains').inputValue(), 'bread', 'what was typed while the list came is still there');
  await page.getByLabel('Name contains').press('Enter');
  await idle(page);
  assert.deepEqual(query(), {n: 'zinc', per: 'serving', q: 'bread'});

  // Two quick presses of an arrow are two days.
  await go('/diary/2026-11-10');
  await page.getByRole('link', {name: 'Next day'}).dblclick();
  await idle(page);
  assert.equal(at(), '/diary/2026-11-12');
  await go('/more/sharing/preview/share-0003?date=2026-11-16');
  await page.getByRole('link', {name: 'Previous day'}).dblclick();
  await idle(page);
  assert.equal(query().date, '2026-11-14');

  await go('/foods/suggest?date=' + DAY);
  await page.getByLabel('Look in').selectOption('branded');
  await page.getByLabel('Category', {exact: true}).selectOption('dairy-eggs');
  await idle(page);
  assert.deepEqual(query(), {date: DAY, source: 'branded', cat: 'dairy-eggs'});

  await go('/trends/charts');
  const before = await page.locator('[data-chart]').count();
  await page.getByLabel('Add a chart').selectOption('iron');
  await page.getByLabel('Add a chart').selectOption('zinc');
  await idle(page);
  assert.equal(await page.locator('[data-chart]').count(), before + 2, 'both charts are there');
  for (const id of ['iron', 'zinc']) assert.equal(await page.locator('[data-chart="' + id + '"]').count(), 1);
  await page.locator('[data-chart="iron"]').getByRole('button', {name: /^Remove/}).click();
  await page.locator('[data-chart="zinc"]').getByRole('button', {name: /^Remove/}).click();
  await idle(page);
  assert.equal(await page.locator('[data-chart]').count(), before, 'both are gone again');

  await go('/trends/report');
  await page.getByLabel('Period').selectOption('7');
  await page.getByLabel('Days counted').selectOption('completed');
  await idle(page);
  assert.deepEqual(query(), {period: '7', days: 'completed'});

  await go('/foods/custom');
  await page.getByLabel('Sort order').selectOption('name');
  await page.getByPlaceholder('Find a custom food by name…').fill('bread');
  await page.getByPlaceholder('Find a custom food by name…').press('Enter');
  await idle(page);
  assert.deepEqual(query(), {q: 'bread', sort: 'name'});
});

// ---- Back (13) ----
test('Back closes what is open before it leaves the page', async () => {
  for (const viewport of [{width: 390, height: 844}, {width: 1280, height: 900}]) {
    await page.setViewportSize(viewport);
    await go('/dashboard');
    await page.evaluate(() => document.querySelector('.nav-item[data-nav="diary"]').click());
    await idle(page);
    assert.equal(at(), '/diary/' + TODAY);
    // Open, Back: the dialog goes, the diary stays. Back again: the Dashboard.
    await act(btn(page, 'FOOD'));
    assert.match(at(), /\?add=food/);
    await back();
    assert.equal(await dialogs(), 0, 'the dialog is closed');
    assert.equal(at(), '/diary/' + TODAY);
    // Closed with its own button, it leaves no step behind.
    await act(btn(page, 'FOOD'));
    await act(btn(dlg('Add Food to Diary'), 'CANCEL'));
    assert.equal(at(), '/diary/' + TODAY);
    await act(btn(page, 'NOTE'));
    await page.keyboard.press('Escape');
    assert.equal(await dialogs(), 0);
    await back();
    assert.equal(at(), '/dashboard', 'one step back from the diary');
  }
});

test('Back after a dialog that saved, that led on, or that stood in the address', async () => {
  await go('/dashboard');
  await go('/foods/custom');
  await act(btn(page, 'CREATE FOOD'));
  let d = dlg('Create Custom Food');
  for (const [label, value] of [['Name', 'Walk test food'], ['Serving label', '1 piece'], ['Serving weight in grams', '50'], ['Energy per serving', '100'], ['Protein per serving', '5'], ['Carbs per serving', '12'], ['Fat per serving', '3']]) await d.getByLabel(label, {exact: true}).fill(value);
  await act(btn(d, 'CREATE FOOD'));
  assert.match(at(), /^\/foods\/custom\/cf-/);
  await back();
  assert.equal(at(), '/foods/custom');
  assert.equal(await dialogs(), 0);
  await back();
  assert.equal(at(), '/dashboard');
  // A dialog that the address opens: closing it clears the address, and Back leaves.
  await go('/diary/' + TODAY + '?add=biometric&kind=weight');
  assert.equal(await dialogs(), 1);
  await page.reload(); await idle(page);
  assert.equal(await dialogs(), 1, 'a reload shows it again');
  await page.keyboard.press('Escape'); await idle(page);
  assert.equal(at(), '/diary/' + TODAY);
  await page.reload(); await idle(page);
  assert.equal(await dialogs(), 0);
  // One press returns from a dialog that a link of another page opened, and asks first when something was typed.
  for (const typed of [false, true]) {
    await go('/more/devices');
    await act(page.getByRole('link', {name: 'Enter a reading from a blood pressure cuff'}));
    d = dlg('Add Biometric');
    if (typed) { await d.getByLabel('Systolic').fill('121'); await d.getByLabel('Diastolic').fill('79'); }
    await back();
    if (typed) {
      await act(btn(dlg('Discard what you typed?'), 'Keep writing'));
      assert.equal(await d.getByLabel('Systolic').inputValue(), '121');
      await back();
      await act(btn(dlg('Discard what you typed?'), 'Discard'));
    }
    assert.equal(at(), '/more/devices');
    assert.equal(await dialogs(), 0);
  }
  await go('/diary/' + TODAY);
  // A question on top of a dialog: Back answers the question with no, and the dialog stays.
  await act(page.locator('.entry[data-entry-id]').first());
  d = dlg('Edit Diary Entry');
  await act(btn(d, 'DELETE'));
  assert.equal(await dialogs(), 2);
  await back();
  assert.equal(await dialogs(), 1);
  assert.equal(await d.count(), 1);
  await back();
  assert.equal(await dialogs(), 0);
  assert.equal(at(), '/diary/' + TODAY);
  await reset();
});

test('Search Foods: Back from a chosen food returns to the results', async () => {
  for (const viewport of [{width: 1280, height: 900}, {width: 390, height: 844}]) {
    await page.setViewportSize(viewport);
    await go('/foods/recipes');
    await go('/foods/search?q=banana');
    const first = page.locator('tr.result').first(), second = page.locator('tr.result').nth(1);
    await act(first);
    assert.ok(query().food);
    await act(second);
    await back();
    assert.deepEqual(query(), {q: 'banana'}, 'the results, with no food chosen');
    assert.ok(await page.locator('tr.result').count() > 2);
    assert.match(await text(page.locator('.fs-detail')), /Choose a food/);
    await back();
    assert.equal(at(), '/foods/recipes');
  }
  await page.setViewportSize({width: 1280, height: 900});
});

// ---- typed work (14) ----
test('typed work is not lost without a question: a note, a custom food, a pasted recipe, a recipe being written', async () => {
  const ask = dlg('Discard what you typed?');
  await go('/diary/' + TODAY);
  await act(btn(page, 'NOTE'));
  let d = dlg('Add Day Note');
  await page.keyboard.press('Escape');
  assert.equal(await dialogs(), 0, 'nothing was typed, so nothing is asked');
  await act(btn(page, 'NOTE'));
  await d.locator('textarea').fill('Ate out with Jo');
  await page.keyboard.press('Escape');
  assert.equal(await ask.count(), 1, 'Escape asks');
  await act(btn(ask, 'Keep writing'));
  assert.equal(await d.locator('textarea').inputValue(), 'Ate out with Jo');
  await back();
  assert.equal(await ask.count(), 1, 'Back asks');
  await act(btn(ask, 'Keep writing'));
  assert.equal(at(), '/diary/' + TODAY);
  await act(d.getByRole('button', {name: 'Close'}));
  assert.equal(await ask.count(), 1, 'the cross asks');
  await act(btn(ask, 'Discard'));
  assert.equal(await dialogs(), 0);
  assert.equal((await agent('diary.get', {date: TODAY})).day.note || '', '');

  await go('/foods/custom');
  await act(btn(page, 'CREATE FOOD'));
  d = dlg('Create Custom Food');
  await d.getByLabel('Name', {exact: true}).fill('Half a food');
  await act(btn(d, 'CANCEL'));
  assert.equal(await ask.count(), 1, 'so does CANCEL, in a long form');
  await act(btn(ask, 'Keep writing'));
  assert.equal(await d.getByLabel('Name', {exact: true}).inputValue(), 'Half a food');
  await page.keyboard.press('Escape');
  await act(btn(ask, 'Discard'));
  assert.equal(await dialogs(), 0);

  // The recipe editor: a click in the menu asks. Staying keeps the page; leaving drops the work.
  await go('/foods/recipes/new');
  await page.getByLabel('Recipe name').fill('Half a stew');
  const menu = page.locator('.rail').getByRole('link', {name: 'Dashboard', exact: true});
  await act(menu);
  const leave = dlg('Leave without saving?');
  assert.equal(await leave.count(), 1);
  await act(btn(leave, 'Stay'));
  assert.equal(at(), '/foods/recipes/new');
  assert.equal(await page.getByLabel('Recipe name').inputValue(), 'Half a stew');
  await act(menu);
  await act(btn(leave, 'Leave'));
  assert.equal(at(), '/dashboard');
  await go('/foods/recipes');
  await act(btn(page, 'CREATE RECIPE').or(page.getByRole('link', {name: 'CREATE RECIPE'})).first());
  await page.getByLabel('Recipe name').fill('Another half');
  await back();
  assert.equal(await leave.count(), 1, 'Back asks too');
  await act(btn(leave, 'Stay'));
  assert.equal(at(), '/foods/recipes/new');
  assert.equal(await page.getByLabel('Recipe name').inputValue(), 'Another half');
  await back();
  await act(btn(leave, 'Leave'));
  assert.equal(at(), '/foods/recipes');
});

// ---- what a reload keeps (24) ----
test('folded groups, hidden notes and the two switches survive a reload', async () => {
  await reset();
  await go('/diary/' + TODAY);
  await act(page.getByRole('button', {name: 'Fold Breakfast'}));
  await act(page.getByRole('button', {name: 'RINGS, show the numbers'}));
  await act(page.getByRole('button', {name: 'CONSUMED, show what is left'}));
  await act(page.getByRole('button', {name: 'Hide this note'}));
  await act(page.getByRole('button', {name: 'Hide this reminder'}));
  await page.reload(); await idle(page);
  assert.ok(await page.getByRole('button', {name: 'Open Breakfast'}).isVisible());
  assert.ok(await page.getByRole('button', {name: 'NUMBERS, show the rings'}).isVisible());
  assert.ok(await page.getByRole('button', {name: 'REMAINING, show what you ate'}).isVisible());
  assert.equal(await page.getByRole('button', {name: 'Hide this note'}).count(), 0);
  assert.equal(await page.getByRole('button', {name: 'Hide this reminder'}).count(), 0);
  // Another tab of the same browser sees the same; the groups open again for good.
  await act(page.getByRole('button', {name: 'Open Breakfast'}));
  await act(page.getByRole('button', {name: 'NUMBERS, show the rings'}));
  await act(page.getByRole('button', {name: 'REMAINING, show what you ate'}));
  await page.reload(); await idle(page);
  assert.ok(await page.getByRole('button', {name: 'Fold Breakfast'}).isVisible());
  assert.ok(await page.getByRole('button', {name: 'RINGS, show the numbers'}).isVisible());
  // The menu keeps its groups and its fold as well.
  await act(page.locator('.nav-toggle', {hasText: 'Foods'}));
  await act(page.getByRole('button', {name: 'Fold the menu'}));
  await page.reload(); await idle(page);
  await act(page.getByRole('button', {name: 'Open the menu'}));
  assert.ok(await page.locator('.rail').getByRole('link', {name: 'Custom Meals'}).isVisible());
  await page.evaluate(() => localStorage.clear());
});

// ---- the menu, the news, the labels (27, 28, 29, 31, 21) ----
test('the menu has a picture before each main entry, in the color of its text', async () => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({width, height: 900});
    await go('/diary/' + TODAY);
    if (width === 390) await act(page.getByRole('button', {name: 'Menu', exact: true}));
    const items = await page.locator('.rail .nav-item').evaluateAll(all => all.map(e => {
      const pic = e.querySelector('.nav-icon'), word = e.querySelector('.nav-icon + span'), a = pic.getBoundingClientRect(), b = word.getBoundingClientRect(), s = getComputedStyle(pic);
      return {name: word.textContent, seen: pic.checkVisibility() && a.width >= 15 && a.height >= 15, left: a.right <= b.left && b.left - a.right < 14, near: Math.abs((a.top + a.bottom) - (b.top + b.bottom)) < 6, mask: s.maskImage, color: s.backgroundColor, ink: getComputedStyle(word).color};
    }));
    assert.deepEqual(items.map(x => x.name), ['Dashboard', 'Diary', 'Trends', 'Foods', 'More', 'Plans', 'Support', 'About']);
    for (const x of items) assert.ok(x.seen && x.left && x.near && /nav-/.test(x.mask) && x.color === x.ink, width + ' px: ' + JSON.stringify(x));
    assert.equal(new Set(items.map(x => x.mask)).size, 8, 'eight different pictures');
    assert.equal(items[1].color, 'rgb(255, 103, 51)', 'the page one is on');
  }
});

test('the news panel stands clear of its edges', async () => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({width, height: 844});
    await go('/dashboard');
    await act(btn(page, 'News'));
    const gap = await page.locator('.news-menu').evaluate(m => {
      const box = m.getBoundingClientRect(), range = document.createRange(), out = [];
      for (const e of m.querySelectorAll('h2, li')) { range.selectNodeContents(e); const r = range.getBoundingClientRect(); out.push(r.left - box.left, box.right - r.right, r.top - box.top, box.bottom - r.bottom); }
      return {least: Math.min(...out), inside: box.left >= 0 && box.right <= innerWidth};
    });
    assert.ok(gap.least >= 12 && gap.inside, width + ' px: ' + JSON.stringify(gap));
  }
  await page.setViewportSize({width: 1280, height: 900});
});

test('labels are the ones of the saved pages', async () => {
  await go('/diary/' + DAY);
  const titles = await page.locator('.diary-page .card-title, .diary-page .sub-title').allInnerTexts();
  for (const t of ['Energy Summary', 'Nutrition Scores', 'Highlighted Nutrients', 'Nutrient Targets', 'Targets']) assert.ok(titles.includes(t), t + ' in ' + titles.join(' | '));
  for (const t of ['Day’s Energy', 'Target Scores', 'Key Nutrients']) assert.ok(!titles.includes(t), t);
  await act(btn(page, 'FOOD'));
  const d = dlg('Add Food to Diary');
  assert.equal(await text(d.locator('.modal-title')), 'Add Food to Diary');
  assert.ok((await d.getByRole('tab').allInnerTexts()).includes('Brands'));
  await page.keyboard.press('Escape');
  await act(page.locator('.target-card'));
  assert.ok(await dlg('Targets for This Day').getByText('OPEN THE MACRO SCHEDULER', {exact: true}).isVisible());
  await page.keyboard.press('Escape');
  await go('/more/sharing');
  for (const name of ['+ ADD A FRIEND', '+ FIND A PROFESSIONAL']) assert.ok(await btn(page, name).isVisible(), name);
  await act(btn(page, '+ ADD A FRIEND'));
  assert.match(await text(dlg('Add a friend')), /not available here/);
  await act(btn(dlg('Add a friend'), 'OK'));
});

test('help marks open the topic they stand for', async () => {
  const WANT = {'/foods/meals': 'saved-meals', '/foods/recipes': 'recipe', '/foods/custom': 'custom-food', '/foods/repeat': 'repeat', '/foods/suggest': 'suggest', '/foods/finder': 'oracle', '/foods/search': 'log-food', '/targets': 'defaults', '/more/macros': 'weekday-macros',
    '/more/fasting': 'fasting', '/more/display': 'display', '/more/sharing': 'invite', '/trends/charts': 'charts', '/trends/report': 'report', '/trends/print': 'print', '/trends/snapshots': 'snapshots', '/dashboard': 'dashboard', '/plans': 'plans'};
  for (const [p, topic] of Object.entries(WANT)) {
    await go(p);
    const href = await page.locator('h1 .help-mark').getAttribute('href');
    assert.equal(new URL(href, page.url()).searchParams.get('topic'), topic, p);
  }
  await go('/support?topic=saved-meals');
  assert.match(await text(page.locator('.help-topic[open]')), /meal/i);
});

// ---- empty lists (23) ----
test('an empty list names its true reason', async () => {
  await go('/foods/finder?q=zzzz');
  assert.match(await text(page.locator('.ff-empty')), /No food here has “zzzz” in its name/);
  await go('/foods/finder?n=phytate&q=banana&source=common');
  const say = await text(page.locator('.ff-empty'));
  assert.match(say, /“banana”/); assert.match(say, /Phytate/); assert.doesNotMatch(say, /in its name\./);
  await go('/foods/recipes?q=zzzz');
  assert.match(await text(page.locator('.list-box')), /zzzz/);
});

// ---- one number everywhere (1, 2) ----
test('a recipe has one value for a nutrient that some of its ingredients do not report: on its page, in Add Food, in the diary', async () => {
  await reset();
  const {recipe} = await agent('recipes.get', {recipe_id: 'rcp-0015'}), lacking = Object.entries(recipe.missing).filter(([id, n]) => n && recipe.per_serving[id] !== null).map(([id]) => id);
  assert.ok(lacking.includes('fiber') && lacking.includes('folate'));
  const cell = (scope, id) => scope.locator('.nt-table tr[data-nutrient="' + id + '"] td').nth(1);
  await go('/foods/recipes/rcp-0015');
  const said = {};
  for (const id of ['fiber', 'folate', 'net_carbs']) said[id] = await text(cell(page, id));
  assert.match(said.fiber, /^≥ /); assert.match(said.folate, /^≥ /); assert.match(said.net_carbs, /^≤ /, 'net carbs without all of the fiber can only be lower');
  const since = mark(page);
  await go('/diary/' + TODAY + '?add=food&scope=recipes&q=' + encodeURIComponent(recipe.name));
  const d = dlg('Add Food to Diary');
  await act(d.locator('tr.result').first());
  await d.locator('.fd-all summary').click();
  for (const id of Object.keys(said)) assert.equal(await text(cell(d, id)), said[id], id + ' in Add Food');
  const before = (await agent('diary.get', {date: TODAY})).totals;
  await act(btn(d, 'ADD TO DIARY'));
  committed(since, 'entries.add');
  const after = (await agent('diary.get', {date: TODAY})).totals;
  assert.ok(Math.abs(after.nutrients.fiber - before.nutrients.fiber - recipe.per_serving.fiber) < 0.02, 'the day counts the same fiber');
  assert.equal(after.missing.fiber, before.missing.fiber + 1);
  assert.match(await page.locator('.n-row[data-nutrient="fiber"] .na').getAttribute('title'), /or only in part, so this is the least it can be/);
  await reset();
});

test('the diary, the report and the targets page measure the macros against the same grams', async () => {
  await go('/diary/' + DAY);
  const diary = {};
  for (const id of ['protein', 'net_carbs', 'fat']) {
    const row = page.locator('.n-row[data-nutrient="' + id + '"] .n-pct');
    diary[id] = {percent: Number((await text(row)).replace('%', '')), grams: Number((await row.getAttribute('title')).match(/target, ([\d.]+) g/)[1])};
  }
  await go('/trends/report?from=' + DAY + '&to=' + DAY);
  for (const [id, {percent, grams}] of Object.entries(diary)) {
    const cells = await page.locator('.report-table tr[data-nutrient="' + id + '"] td').allInnerTexts();
    assert.ok(Math.abs(Number(cells[2].replace(/[^\d.]/g, '')) - grams) < 0.6, id + ': ' + cells[2] + ' and ' + grams + ' g');
    assert.ok(Math.abs(Number(cells[4].replace('%', '')) - percent) <= 1, id + ': ' + cells[4] + ' and ' + percent + '%');
  }
  await go('/targets?date=' + DAY + '&tab=carbohydrates');
  assert.match(await text(page.locator('.targets-table tr[data-nutrient="net_carbs"]')), new RegExp(String(diary.net_carbs.grams).replace('.', '\\.') + ' g, macro targets'));
});

test('the parts of the day’s energy add up to its total, and a balance that leaves foods out says so', async () => {
  for (const day of [DAY, '2026-11-14', '2026-11-07']) {
    await go('/diary/' + day);
    await act(page.getByRole('button', {name: 'RINGS, show the numbers'}));
    const lines = (await page.locator('.energy-list > div').first().locator('.energy-line').allInnerTexts()).map(x => x.replace(/\s+/g, ' ')), kcal = lines.map(x => Number(x.match(/([−-]?[\d,]+) kcal/)[1].replace('−', '-').replace(',', '')));
    assert.match(lines.at(-1), /^Total/);
    assert.equal(kcal.slice(0, -1).reduce((a, x) => a + x, 0), kcal.at(-1), day + ': ' + lines.join(' | '));
    await act(page.getByRole('button', {name: 'NUMBERS, show the rings'}));
    const {balances} = (await agent('diary.get', {date: day})).analysis;
    for (const b of balances) assert.equal(/^≥/.test(await text(page.locator('.balance[data-balance="' + b.id + '"] strong'))), b.lower_bound, day + ' ' + b.id);
  }
});

test('the U.S. label counts calories, as the law words it', async () => {
  await go('/foods/recipes/rcp-0015');
  assert.match(await text(page.locator('.facts-energy')), /^Calories [\d,]+$/);
  await go('/foods/search?food=fdc-173944');
  assert.match(await text(page.locator('.facts-energy')), /^Calories [\d,]+$/);
});

test('the days of a repeating item keep their capital letters in the message', async () => {
  await go('/foods/repeat');
  const since = mark(page);
  await act(btn(page, 'ADD A REPEATING ITEM'));
  let d = dlg('Choose a food to repeat');
  await d.getByLabel('Search foods').fill('kimchi');
  await act(btn(d, 'SEARCH'));
  await act(d.locator('tr.result').first());
  await act(btn(d, 'NEXT'));
  d = dlg('Repeat a food');
  for (const day of ['mon', 'tue', 'thu', 'fri', 'sat', 'sun']) await d.locator('.day-box input[value="' + day + '"]').uncheck();
  await d.getByLabel('Meal').selectOption('dinner');
  await act(btn(d, 'REPEAT THIS FOOD'));
  committed(since, 'repeats.save');
  assert.match(await text(page.locator('.toast')), /repeats in Dinner: Wed$/);
  await reset();
});

// ---- readings, days, recipes, devices (18, 19, 20, 22) ----
test('a new reading starts at the present time, and a day can go without the template of its weekday', async () => {
  await reset();
  await go('/diary/' + TODAY + '?add=biometric&kind=weight');
  let d = dlg('Add Biometric'), since = mark(page);
  assert.equal(await d.getByLabel('Time').inputValue(), '09:00', 'the clock of the top strip');
  await d.getByLabel('Weight').fill('67.3');
  await act(btn(d, 'ADD TO DIARY'));
  assert.equal(Date.parse(committed(since, 'biometrics.add').result.reading.taken_at), Date.parse('2026-11-18T09:00:00-08:00'));
  // A time of one's own is kept.
  await go('/diary/' + TODAY + '?add=biometric&kind=weight');
  d = dlg('Add Biometric'); since = mark(page);
  await d.getByLabel('Time').fill('06:15');
  await d.getByLabel('Weight').fill('67.1');
  await act(btn(d, 'ADD TO DIARY'));
  assert.equal(Date.parse(committed(since, 'biometrics.add').result.reading.taken_at), Date.parse('2026-11-18T06:15:00-08:00'));

  // Thursdays use the template "Strength day".
  await go('/diary/2026-11-19');
  assert.match(await text(page.locator('.target-card')), /Strength day, from your schedule/);
  await act(page.locator('.target-card'));
  d = dlg('Targets for This Day'); since = mark(page);
  await d.getByText('Your usual targets', {exact: true}).click();
  await act(btn(d, 'SAVE'));
  committed(since, 'macros.set_day');
  assert.match(await text(page.locator('.target-card')), /Usual targets, this day only/);
  const day = await agent('diary.get', {date: '2026-11-19'}), {plan} = day.targets;
  assert.deepEqual([plan.source, plan.template_id, day.energy.target], ['day', null, 1850]);
  await act(page.locator('.target-card'));
  await d.getByText('The weekly schedule', {exact: true}).click();
  await act(btn(d, 'SAVE'));
  assert.match(await text(page.locator('.target-card')), /Strength day, from your schedule/);
  await reset();
});

test('an archived recipe is listed apart and can be brought back', async () => {
  await reset();
  await go('/foods/recipes');
  const open = page.getByRole('link', {name: /^Show the (archived one|\d+ archived ones)$/}), had = (await agent('recipes.list', {include_archived: true})).recipes.filter(r => r.status === 'archived').length;
  assert.equal(await open.count(), had ? 1 : 0);
  await go('/foods/recipes/rcp-0015');
  const name = await text(page.locator('h1'));
  await act(btn(page, 'Archive'));
  assert.match(await text(dlg('Archive ' + name + '?')), /bring it back/);
  await act(btn(dlg('Archive ' + name + '?'), 'Archive'));
  await go('/foods/recipes');
  assert.equal(await page.locator('.list-row[data-recipe-id="rcp-0015"]').count(), 0);
  await act(open);
  assert.equal(await page.locator('.list-row').count(), had + 1);
  await act(page.locator('.list-row[data-recipe-id="rcp-0015"]'));
  const since = mark(page);
  await act(btn(page, 'Restore'));
  committed(since, 'recipes.restore');
  assert.ok(await page.getByRole('link', {name: 'Edit recipe'}).isVisible());
  await go('/foods/recipes');
  assert.equal(await page.locator('.list-row[data-recipe-id="rcp-0015"]').count(), 1);
  await reset();
});

test('every page says the same about the devices of the account', async () => {
  await go('/more/devices');
  const names = await page.locator('[data-device]').evaluateAll(all => all.map(x => x.dataset.device));
  assert.ok(names.length > 1);
  for (const p of ['/dashboard', '/targets']) {
    await go(p);
    const all = await text(page.locator('main'));
    assert.match(all, new RegExp(names.length + ' devices have sent readings to this diary'), p);
    for (const n of names) assert.ok(all.includes(n), p + ' names ' + n);
    assert.doesNotMatch(all, /None connected|none can be connected/i, p);
  }
});

// ---- one reason, one activity (16, 17) ----
test('a change that loosens a professional’s limit asks for one reason, in one field', async () => {
  await reset();
  await go('/targets?tab=minerals');
  await act(btn(page, 'Edit Sodium target'));
  const d = dlg('Edit Target: Sodium'), since = mark(page);
  assert.equal(await d.getByLabel(/reason/i).count(), 1);
  await d.getByLabel('Maximum', {exact: true}).fill('2300');
  await act(btn(d, 'SAVE TARGET'));
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'override_reason_required');
  assert.equal(await d.getByLabel(/reason/i).count(), 1, 'still one field');
  await d.getByLabel('Reason').fill('Training in the heat');
  await act(btn(d, 'SAVE TARGET'));
  const {target_version: v} = committed(since, 'targets.set').result;
  assert.deepEqual([v.reason, v.override], ['Training in the heat', true]);
  const item = await text(page.locator('.history-item', {hasText: 'Training in the heat'}));
  assert.equal(item.match(/Training in the heat/g).length, 1); assert.match(item, /override/i);
  await reset();
});

test('the profile and Energy You Use show and change one activity level', async () => {
  await reset();
  const LEVELS = ['None', 'Sedentary', 'Lightly active', 'Moderately active', 'Very active'];
  await go('/targets');
  const level = page.getByLabel('Activity level'), shown = () => text(page.locator('[data-field="baseline"] .set-value strong'));
  assert.deepEqual(await level.locator('option').allInnerTexts(), LEVELS);
  assert.equal(await level.evaluate(e => e.selectedOptions[0].text), await shown());
  await level.selectOption({label: 'Very active'});
  let since = mark(page);
  await act(btn(page, 'SAVE PROFILE'));
  committed(since, 'profile.update');
  assert.equal(await shown(), 'Very active');
  await act(btn(page, 'Update baseline activity'));
  const d = page.locator('dialog.modal[open]');
  await d.getByText('Sedentary', {exact: false}).first().click();
  since = mark(page);
  await act(btn(d, 'SAVE'));
  committed(since, 'profile.update');
  assert.equal(await level.evaluate(e => e.selectedOptions[0].text), 'Sedentary');
  await reset();
});

// ---- Plans and Gold (11, 12) ----
test('Plans reads finished: three plans, one comparison, and nothing about what the page lacks', async () => {
  await go('/plans');
  const all = await text(page.locator('.plans-page'));
  assert.doesNotMatch(all, /not listed|no price|gives no|no list|not compared|not known|unknown|n\/a/i);
  assert.deepEqual(await page.locator('.plan-card .plan-name').allInnerTexts().then(x => x.map(t => t.replace(/\s+/g, ' ').trim())), ['Morselog Basic', 'Morselog Gold', 'Morselog Pro']);
  for (const card of await page.locator('.plan-card').all()) assert.ok(await card.locator('.plan-points li').count() >= 3, 'each plan says what it is for');
  assert.ok(await page.locator('.plan-table tbody tr:not(.group-row)').count() >= 12);
  assert.equal(await page.locator('.plan-table').getByText('Not listed').count(), 0);
});

test('a Gold card offers only what this account cannot do', async () => {
  for (const p of ['/diary/' + DAY, '/foods/recipes', '/foods/recipes/new', '/more/sharing', '/diary/' + TODAY + '?add=biometric']) {
    await go(p);
    for (const card of await page.locator('.gold-card').allInnerTexts()) assert.doesNotMatch(card, /already|your account can|your account has/i, p);
  }
  await go('/diary/' + DAY);
  assert.equal(await page.locator('.nutrients-card .gold-card').count(), 1, 'the diary keeps its card');
  await go('/foods/recipes');
  assert.equal(await page.locator('.gold-card').count(), 1, 'and so do the recipes');
});

// ---- wording (10, 26) ----
// Words that only the makers of Morselog would say. A page that is a demonstration says so once, on About Us and on Terms.
const INSIDER = new RegExp(['this copy', 'copy of Morselog', 'private copy', 'made[- ]up', 'for testing', 'test environment', 'simulat', 'synthetic', 'practice log', 'practi[cs]e of', 'practise', 'this session', 'current session', 'the session has',
  'offline', 'without the internet', 'software assistant', 'Morselog’s tools', 'one account', 'who runs it', 'access link', 'the Host', 'data version', 'nothing was sent', 'nothing you typed', 'MET value', 'demonstration', 'delivered data', 'the App’s', 'seed data', 'seeded'].join('|'), 'i');
test('no page, dialog or message talks about a test, a copy, a session or the inside of Morselog', async () => {
  const seen = [];
  const look = async where => {
    const words = await page.evaluate(() => {
      const out = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.nodeValue.trim() && !n.parentElement.closest('script, style')) out.push(n.nodeValue.trim());
      for (const e of document.querySelectorAll('[title], [aria-label], [placeholder]')) for (const a of ['title', 'aria-label', 'placeholder']) if (e.getAttribute(a)) out.push(e.getAttribute(a));
      return [...new Set(out)];
    });
    for (const w of words) if (INSIDER.test(w)) seen.push(where + ': ' + w.slice(0, 200));
  };
  const PAGES = ['/dashboard', '/diary/' + DAY, '/trends/charts', '/trends/report', '/trends/print', '/trends/snapshots', '/foods/meals', '/foods/meals?meal=meal-0001', '/foods/meals?new=1', '/foods/recipes', '/foods/recipes/rcp-0015', '/foods/recipes/new',
    '/foods/custom', '/foods/custom/cf-0009', '/foods/repeat', '/foods/suggest', '/foods/finder', '/foods/search?food=fdc-173944', '/targets', '/more/macros', '/more/fasting', '/more/display', '/more/devices', '/more/sharing',
    '/more/sharing/preview/share-0003', '/more/referrals', '/more/account', '/plans', '/support', '/about/privacy', '/about/blog', '/about/forums', '/about/support', '/about/sources', '/nowhere', '/login', '/signup', '/password'];
  for (const p of PAGES) { await go(p); await look(p); }
  for (const p of ['/about/morselog', '/about/terms']) {
    await go(p);
    const all = await text(page.locator('main')), once = all.match(/demonstration/gi) || [];
    assert.equal(once.length, 1, p + ' says once that this is a demonstration');
    assert.ok(!INSIDER.test(all.replace(/demonstration/i, '')), p + ': ' + (all.match(INSIDER) || [])[0]);
  }
  // Everything that answers instead of doing.
  await go('/dashboard');
  for (const b of await page.locator('.rail [data-answer], .cookies').all()) { await b.click(); await look('menu: ' + await b.getAttribute('aria-label')); await page.keyboard.press('Escape'); }
  const press = async (p, name, type) => {
    await go(p);
    const b = page.getByRole('button', {name, exact: true}).first();
    await act(b);
    if (type) await type();
    await look(p + ' → ' + name);
    await page.evaluate(() => { for (const d of document.querySelectorAll('dialog.modal')) d.remove(); document.documentElement.classList.remove('has-modal'); });
  };
  for (const name of ['GET GOLD', 'GET PRO']) await press('/plans', name);
  await press('/more/account', 'DELETE ACCOUNT'); await press('/more/account', 'Change your e-mail address'); await press('/more/account', 'Change your password');
  await press('/foods/recipes/new', 'ADD A BARCODE'); await press('/foods/recipes/new', 'ADD A TRANSLATION'); await press('/more/sharing', '+ ADD A FRIEND');
  await press('/foods/recipes', 'IMPORT RECIPE', async () => { const d = dlg('Import a recipe'); await d.locator('.import-web button').click(); });
  await press('/dashboard', 'ASK THE COACH', async () => { const d = dlg('Coach'); await d.locator('.coach-form input').fill('What should I do?'); await act(btn(d, 'SEND')); });
  await press('/diary/' + TODAY, 'EXERCISE', async () => { const d = dlg('Add Exercise'); await d.getByRole('tab', {name: 'BROWSE ALL'}).or(d.getByRole('tab').last()).first().click(); await d.getByRole('searchbox').fill('running'); await idle(page); await act(d.locator('.ex-row, [data-code]').first()); });
  await go('/diary/' + DAY); await act(page.locator('.entry[data-entry-id]').first()); await look('an entry');
  // Messages of forms that were sent empty.
  await go('/foods/custom'); await act(btn(page, 'CREATE FOOD')); await act(btn(dlg('Create Custom Food'), 'CREATE FOOD')); await look('an empty custom food');
  await go('/diary/' + TODAY + '?add=biometric&kind=weight'); await act(btn(dlg('Add Biometric'), 'ADD TO DIARY')); await look('an empty reading');
  await go('/targets'); await act(page.getByRole('tab', {name: 'Fixed Targets'})); for (const x of await page.locator('.macro-box input').all()) await x.fill(''); await act(btn(page, 'SAVE FIXED TARGETS')); await look('empty macros');
  assert.deepEqual(seen, []);
});

test('the words a page could show are clean in the source too', () => {
  const root = path.join(APP_DIR, 'gui', 'src'), seen = [];
  const files = dir => fs.readdirSync(dir, {withFileTypes: true}).flatMap(f => (f.isDirectory() ? files(path.join(dir, f.name)) : f.name.endsWith('.js') ? [path.join(dir, f.name)] : []));
  for (const file of files(root)) {
    for (const [i, line] of fs.readFileSync(file, 'utf8').split('\n').entries()) {
      if (/^\s*\/\//.test(line)) continue;
      for (const [, s] of line.replace(/\s\/\/ .*$/, '').matchAll(/'((?:[^'\\]|\\.)*)'/g)) {
        if (!/[a-z] [a-z]/i.test(s) || !INSIDER.test(s)) continue;
        if (/help\.js$/.test(file) && /demonstration/i.test(s)) continue;      // the two places that say it
        seen.push(path.relative(root, file) + ':' + (i + 1) + ' ' + s.slice(0, 160));
      }
    }
  }
  assert.deepEqual(seen, []);
});

test('nothing went wrong on the way: no console error, no stray null or NaN', () => {
  assert.deepEqual(page.morselog.errors, []);
  assert.deepEqual(page.morselog.strays, []);
});
