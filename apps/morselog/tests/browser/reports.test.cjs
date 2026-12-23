'use strict';
// Browser tests of the reports pages (Playwright + node:test), run from the repository root like gui.test.cjs:
//
//   node --test apps/morselog/tests/browser/reports.test.cjs   (inside the Playwright image; see gui/README.md)
//
// One Web Host with the delivered seed. What a page shows is compared with the App's own answer over a separate Agent connection.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {startMorselog} = require('./support/host.cjs');
const {launch, openPage, idle, visit, mark, callsSince, writesSince} = require('./support/browser.cjs');

const TODAY = '2026-11-18', WIDTHS = [1920, 1280, 390];
const PAGES = ['/dashboard', '/trends/charts', '/trends/report', '/trends/print?period=14&parts=overview,nutrients,scores,measures,days,foods', '/trends/snapshots', '/trends/snapshots?mode=day'];
let host, browser, context, page;

const ask = (name, args = {}) => host.agent.call('morselog.' + name, args);
const dlg = title => page.locator('dialog.modal[open]').filter({has: page.locator('.modal-title', {hasText: title})});
const button = (scope, name) => scope.getByRole('button', {name, exact: true});
const act = async locator => { await locator.click(); await idle(page); };
const pathOf = () => { const u = new URL(page.url()); return u.pathname + u.search; };
const wide = (n, digits = 0) => n.toLocaleString('en-US', {maximumFractionDigits: digits});
const lastRead = since => callsSince(page, since).filter(c => c.name.startsWith('morselog.')).pop();

test.before(async () => {
  host = await startMorselog({seed: 'default'});
  browser = await launch();
  context = await browser.newContext({viewport: {width: 1280, height: 900}, acceptDownloads: true});
  page = await openPage(context, host.accessUrl);
});
test.after(async () => {
  if (browser) await browser.close();
  if (host) await host.close();
});
// Nothing may go wrong in the background of a test.
test.afterEach(() => {
  assert.deepEqual(page.morselog.errors.splice(0), [], 'no console errors');
  assert.deepEqual(page.morselog.strays.splice(0), [], 'no stray null, undefined or NaN');
});

for (const width of WIDTHS) test('every reports page fits at ' + width + ' px', async () => {
  await page.setViewportSize({width, height: width < 500 ? 844 : 1000});
  for (const path of PAGES) {
    await visit(page, host.url, path);
    const found = await page.evaluate(() => {
      const seen = el => el.getClientRects().length > 0, cut = [], over = [], limit = document.documentElement.clientWidth;
      for (const el of document.querySelectorAll('#page h1, #page h2, #page .btn, #page .tool, #page .tile-value, #page .tile-detail, #page dd, #page .chart-detail, #page .ring figcaption, #page .balance-line, #page .macro-line, #page .week-name, #page .switch-line, #page .report-table th, #page .report-table td'))
        if (seen(el) && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') cut.push(el.className + ': ' + el.textContent.slice(0, 40));
      for (const el of document.querySelectorAll('#page *')) if (seen(el) && !el.closest('.table-scroll') && el.getBoundingClientRect().right > limit + 1) over.push(el.tagName + '.' + el.getAttribute('class'));
      // Chart labels stay inside their drawing, and dates do not run into each other.
      const labels = [...document.querySelectorAll('.time-chart')].filter(seen).map(svg => { const box = svg.getBoundingClientRect(), texts = [...svg.querySelectorAll('text')].map(t => t.getBoundingClientRect());
        const dates = texts.filter(b => b.bottom > box.bottom - 12).sort((a, b) => a.left - b.left);
        return texts.every(b => b.left >= box.left - 1 && b.right <= box.right + 1) && dates.every((b, i) => !i || b.left >= dates[i - 1].right); });
      return {sideways: document.documentElement.scrollWidth - limit, cut, over: [...new Set(over)].slice(0, 5), labels, h1: document.querySelectorAll('#page h1').length, error: !!document.querySelector('.page-error')};
    });
    assert.equal(found.error, false, path + ' loads');
    assert.equal(found.sideways, 0, path + ' does not scroll sideways');
    assert.deepEqual([found.cut, found.over], [[], []], path + ' cuts nothing off');
    assert.ok(found.labels.every(Boolean), path + ': chart labels fit');
    assert.equal(found.h1, 1);
  }
  await page.setViewportSize({width: 1280, height: 900});
});

test('rail: Dashboard and the four Trends pages open', async () => {
  await visit(page, host.url, '/dashboard');
  assert.equal(await page.locator('.rail [data-nav="dashboard"]').getAttribute('aria-current'), 'page');
  await page.locator('.nav-toggle', {hasText: 'Trends'}).click();
  for (const [nav, title] of [['charts', 'Charts'], ['report', 'Nutrition Report'], ['print', 'Print Report'], ['snapshots', 'Snapshots']]) {
    await act(page.locator('.rail [data-nav="' + nav + '"]'));
    assert.equal(await page.getByRole('heading', {level: 1}).innerText(), title);
    assert.equal(await page.locator('.rail [data-nav="' + nav + '"]').getAttribute('aria-current'), 'page');
  }
});

test('dashboard: figures from the App, chart choices in the address, quick add', async () => {
  const d = await ask('dashboard.get'), card = id => page.locator('[data-card="' + id + '"]');
  await visit(page, host.url, '/dashboard');
  assert.equal(await page.locator('.streak-days').innerText(), String(d.streak.current));
  assert.match(await card('streak').innerText(), new RegExp('Foods\\s+' + wide(d.totals.foods)));
  assert.match(await card('today').innerText(), new RegExp('Target\\s+' + wide(d.today.target) + ' kcal'));
  assert.match(await card('goal').innerText(), new RegExp('Latest weight\\s+' + d.weight.latest.value + ' ' + d.weight.unit));
  assert.match(await card('fasting').innerText(), new RegExp('Finished fasts\\s+' + d.fasting.completed));
  // The chart reads out one day on hover and by keyboard, and as a table.
  const chart = card('energy').locator('.time-chart'), tip = card('energy').locator('.chart-tip');
  await chart.locator('.col').first().waitFor();                            // the chart draws once it knows its width
  assert.equal(await chart.locator('.col').count(), d.energy_history.slice(-7).filter(x => x.entries).length);
  await chart.focus();
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  const yesterday = d.energy_history[54];
  assert.match(await tip.innerText(), new RegExp('Nov 17, 2026[\\s\\S]*' + wide(yesterday.consumed) + ' kcal Consumed[\\s\\S]*' + wide(yesterday.target) + ' kcal Target'));
  await page.keyboard.press('Escape');
  assert.equal(await tip.isVisible(), false);
  const box = await chart.boundingBox();
  await page.mouse.move(box.x + box.width * 0.4, box.y + 60);
  assert.equal(await tip.isVisible(), true, 'the pointer shows a day too');
  await page.mouse.move(5, 5);
  await card('energy').getByText('Show as table').click();
  await card('energy').locator('.chart-table tbody tr').first().waitFor();   // the rows are written when it opens
  assert.equal(await card('energy').locator('.chart-table tbody tr').count(), 7);
  // Choices redraw without another read and survive a reload.
  let m = mark(page);
  await card('energy').getByLabel('Energy shown').selectOption('combined');
  await card('energy').getByLabel('Days shown').selectOption('28');
  await card('weight').getByLabel('Weight period').selectOption('28');
  assert.equal(callsSince(page, m).length, 0);
  assert.equal(await card('energy').locator('.chart-key').count(), 2, 'two series have a legend');
  await page.reload(); await idle(page);
  assert.equal(await card('energy').getByLabel('Energy shown').inputValue(), 'combined');
  assert.equal(await card('weight').getByLabel('Weight period').inputValue(), '28');
  // A card closes and opens.
  await card('sleep').locator('> summary').click();
  assert.equal(await card('sleep').locator('.dash-body').isVisible(), false);
  // Every quick-add button opens its dialog; Escape closes it.
  for (const id of ['food', 'exercise', 'biometric', 'note', 'fast']) {
    await act(page.locator('[data-add="' + id + '"]'));
    assert.equal(await page.locator('dialog.modal[open]').count(), 1, id + ' opens');
    await page.keyboard.press('Escape'); await idle(page);
    assert.equal(await page.locator('dialog.modal[open]').count(), 0, id + ' closes');
  }
});

test('dashboard: a weight added there shows at once', async () => {
  await visit(page, host.url, '/dashboard');
  const m = mark(page), before = (await ask('dashboard.get')).totals.readings;
  await act(button(page.locator('[data-card="goal"]'), 'ADD WEIGHT'));
  const d = dlg('Add Biometric');
  await d.getByLabel('Weight', {exact: true}).fill('67.2');
  await d.locator('input[type="time"]').fill('08:30');
  await act(d.locator('.modal-foot .btn-primary'));
  assert.equal(writesSince(page, m).pop().result.status, 'committed');
  const after = await ask('dashboard.get');
  assert.deepEqual([after.totals.readings, after.weight.latest.value], [before + 1, 67.2]);
  assert.match(await page.locator('[data-card="goal"]').innerText(), /Latest weight\s+67\.2 kg/);
});

test('charts: add, remove, period, link and reload', async () => {
  await visit(page, host.url, '/trends/charts');
  const ids = () => page.locator('[data-chart]').evaluateAll(list => list.map(x => x.dataset.chart)), before = await ids();
  assert.ok(before.includes('energy') && before.includes('m:weight') && before.includes('m:blood_pressure'));
  await page.getByLabel('Add a chart').selectOption('vitamin_c'); await idle(page);
  assert.deepEqual(await ids(), ['vitamin_c', ...before]);
  const s = await ask('reports.summary', {last_days: 28, nutrients: ['vitamin_c']}), average = s.nutrients[0].average;
  assert.match(await page.locator('[data-chart="vitamin_c"] .chart-detail').innerText(), new RegExp('^Average ' + wide(average, average >= 100 ? 0 : 1) + ' mg a day'));
  await act(button(page, 'Remove the Energy chart'));
  assert.equal((await ids()).includes('energy'), false);
  let m = mark(page);
  await page.getByLabel('Period', {exact: true}).selectOption('183'); await idle(page);
  assert.equal(callsSince(page, m).length, 1, 'one read for all charts');
  assert.equal(lastRead(m).args.last_days, 183);
  assert.ok(await page.locator('[data-chart="vitamin_c"] .chart-note').first().isVisible(), 'long periods say what a column stands for');
  const list = await ids();
  await page.reload(); await idle(page);
  assert.deepEqual(await ids(), list, 'the address keeps the charts');
  await act(button(page, 'STANDARD CHARTS'));
  assert.deepEqual(await ids(), before);
  // Without any chart left, the page says so.
  await visit(page, host.url, '/trends/charts?charts=energy');
  await act(button(page, 'Remove the Energy chart'));
  assert.match(await page.locator('.report-empty').innerText(), /No charts here/);
});

test('nutrition report: averages, custom dates, completed days, all nutrients, empty and wrong periods', async () => {
  await visit(page, host.url, '/trends/report');
  const s = await ask('reports.summary', {last_days: 28, nutrients: ['sodium', 'energy']}), row = id => page.locator('[data-nutrient="' + id + '"] td').allInnerTexts();
  const sodium = await row('sodium');
  assert.deepEqual([sodium[1], sodium[2], sodium[6]], [wide(s.nutrients[0].average) + ' mg', 'at most 1,500 mg', String(s.nutrients[0].days_over)]);
  assert.equal(await page.locator('[data-tile="energy"] .tile-value').innerText(), wide(s.nutrients[1].average) + ' kcal');
  assert.equal(await page.locator('.group-scores .ring').count(), 7);
  assert.equal(await page.locator('[data-balance]').count(), 5);
  assert.equal(await page.locator('[data-nutrient="ash"]').count(), 0);
  await page.getByLabel('Show all 94 nutrients').check(); await idle(page);
  assert.equal(await page.locator('.report-table [data-nutrient]').count(), 94);
  let m = mark(page);
  await page.getByLabel('Days counted').selectOption('completed'); await idle(page);
  assert.equal(lastRead(m).args.days, 'completed');
  await page.getByLabel('Period', {exact: true}).selectOption('custom');
  await page.getByLabel('From', {exact: true}).fill('2026-03-10'); await page.getByLabel('To', {exact: true}).fill('2026-03-01');
  m = mark(page);
  await act(button(page, 'Show'));
  assert.equal(await page.locator('.filter-card .inline-error').innerText(), 'The end date is before the start date.');
  assert.equal(callsSince(page, m).length, 0, 'nothing is asked for a wrong period');
  await page.getByLabel('From', {exact: true}).fill('2026-02-20');
  await act(button(page, 'Show'));
  assert.deepEqual([lastRead(m).args.from, lastRead(m).args.to], ['2026-02-20', '2026-03-01']);
  assert.match(pathOf(), /from=2026-02-20&to=2026-03-01&days=completed&all=1/);
  // A nutrient's name opens its chart over the same period.
  await act(page.locator('[data-nutrient="iron"] a'));
  assert.match(pathOf(), /^\/trends\/charts\?from=2026-02-20&to=2026-03-01&days=completed&charts=iron$/);
  await page.goBack(); await idle(page);
  assert.match(pathOf(), /^\/trends\/report/);
  await visit(page, host.url, '/trends/report?from=2024-03-01&to=2024-03-31');
  assert.match(await page.locator('.report-empty').innerText(), /No food was logged in this period/);
  await visit(page, host.url, '/trends/report?from=2026-03-31&to=2026-03-01');
  assert.match(await page.locator('.report-problem').innerText(), /end date is before the start date/);
  await visit(page, host.url, '/trends/report?from=2024-01-01&to=2026-03-01');
  assert.match(await page.locator('.report-problem').innerText(), /at most 366 days/);
});

test('export: the file holds the App’s CSV, and a period too large is explained', async () => {
  await visit(page, host.url, '/trends/report?period=7&export=nutrients');
  const d = dlg('Export Your Records');
  assert.equal(await d.getByLabel('What to export').inputValue(), 'nutrients', 'the address opens the dialog on a kind');
  await d.getByLabel('What to export').selectOption('diary');
  const [file] = await Promise.all([page.waitForEvent('download'), button(d, 'DOWNLOAD').click()]);
  await idle(page);
  const expected = await ask('reports.export', {kind: 'diary', from: '2026-11-12', to: TODAY});
  assert.equal(file.suggestedFilename(), expected.filename);
  assert.equal(fs.readFileSync(await file.path(), 'utf8'), '\ufeff' + expected.text);
  assert.match(await page.locator('.toast').innerText(), new RegExp('with ' + expected.rows + ' rows'));
  await act(button(page, 'EXPORT'));
  const again = dlg('Export Your Records');
  await again.getByLabel('From').fill('2024-01-01');
  await act(button(again, 'DOWNLOAD'));
  assert.match(await again.locator('.form-error').innerText(), /more than one file can hold/);
  assert.equal(await again.locator('.form-error').getAttribute('data-code'), 'range_too_large');
  await page.keyboard.press('Escape');
});

test('print report: parts, the print button and the sheet on paper', async () => {
  await visit(page, host.url, '/trends/print?period=14');
  const parts = () => page.locator('[data-part]').evaluateAll(list => list.map(x => x.dataset.part));
  assert.deepEqual(await parts(), ['overview', 'nutrients', 'measures', 'days']);
  await page.getByLabel('Foods and notes').check(); await idle(page);
  await page.getByLabel('Body measures').uncheck(); await idle(page);
  assert.deepEqual(await parts(), ['overview', 'nutrients', 'days', 'foods']);
  const s = await ask('reports.summary', {last_days: 14, foods: true});
  assert.equal(await page.locator('.sheet-foods li').count(), s.days.reduce((a, x) => a + x.foods.length, 0));
  await page.evaluate(() => { window.print = () => { document.body.dataset.printed = '1'; }; });
  await button(page, 'PRINT').click();
  assert.equal(await page.evaluate(() => document.body.dataset.printed), '1');
  await page.emulateMedia({media: 'print'});
  for (const gone of ['.rail', '.topbar', '.filter-card', '.page-head']) assert.equal(await page.locator(gone).first().isVisible(), false, gone + ' is not printed');
  assert.equal(await page.locator('.sheet').isVisible(), true);
  assert.equal(await page.locator('.sheet').evaluate(x => Math.round(x.getBoundingClientRect().left)), 0, 'the sheet starts at the page margin');
  assert.ok((await page.pdf({format: 'Letter'})).length > 20000);
  await page.emulateMedia({media: null});
  await page.getByLabel('Period', {exact: true}).selectOption('92'); await idle(page);
  assert.match(await page.locator('[data-part="foods"]').innerText(), /at most 31 days/);
});

test('snapshots: periods and days side by side, and why there are no photos', async () => {
  await visit(page, host.url, '/trends/snapshots?mode=period&length=28&a=2026-03-31&b=' + TODAY);
  const [a, b] = [await ask('reports.summary', {last_days: 28, to: '2026-03-31', nutrients: ['sodium']}), await ask('reports.summary', {last_days: 28, nutrients: ['sodium']})];
  const cells = label => page.locator('[data-row="' + label + '"] td').allInnerTexts(), change = Math.round(b.nutrients[0].average - a.nutrients[0].average);
  assert.deepEqual(await cells('Sodium'), [wide(a.nutrients[0].average), wide(b.nutrients[0].average), (change < 0 ? '−' : '+') + wide(Math.abs(change))]);
  await act(page.getByRole('tab', {name: 'Two days'}));
  assert.match(pathOf(), /mode=day&a=2026-03-31&b=2026-11-18/);
  await page.getByLabel('First day').fill('2026-06-10');
  await act(button(page, 'Compare'));
  const day = await ask('diary.get', {date: '2026-06-10'});
  assert.equal((await cells('Energy'))[0], wide(day.energy.consumed));
  assert.match((await cells('Weight'))[0], /^\d+(\.\d)?(\s*from \w+ \d+(, \d{4})?)?$/, 'the latest weight before the day says from when');
  assert.match(await page.locator('.photo-card').innerText(), /Photos can’t be added[\s\S]*text and numbers only/);
  await act(page.locator('.photo-card .btn'));
  assert.equal(await dlg('Add Biometric').count(), 1, 'a body measure can be added instead');
  await page.keyboard.press('Escape');
});
