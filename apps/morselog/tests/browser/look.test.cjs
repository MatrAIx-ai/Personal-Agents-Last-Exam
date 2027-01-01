'use strict';
// Browser tests of the review of 2026-12-31 (Playwright + node:test): the look on every page, readable text, the menu's names,
// the entry points that answer instead of doing, the day's check mark and calendar, the diary's folding and switches, Plans,
// the coach, the weekly check-in, the cycle, the time eaten and the log-in, at 1920, 1280 and 390 px.
//
//   node --test apps/morselog/tests/browser/look.test.cjs
//
// Every write is read back through a separate Agent MCP connection. They write no evidence.
const test = require('node:test');
const assert = require('node:assert/strict');
const {startMorselog} = require('./support/host.cjs');
const {launch, openPage, idle, visit, mark, writesSince} = require('./support/browser.cjs');

const TODAY = '2026-11-18', DAY = '2026-11-16';
const PAGES = ['/dashboard', '/diary/' + DAY, '/trends/charts', '/trends/report', '/trends/print', '/trends/snapshots', '/foods/meals', '/foods/meals?meal=meal-0001', '/foods/recipes', '/foods/recipes/rcp-0015', '/foods/recipes/rcp-0015/edit',
  '/foods/custom', '/foods/custom/cf-0009', '/foods/repeat', '/foods/suggest', '/foods/finder', '/foods/search?food=fdc-173944', '/targets', '/more/macros', '/more/fasting', '/more/display', '/more/devices', '/more/sharing', '/more/sharing/preview/share-0003',
  '/more/referrals', '/more/account', '/plans', '/support', '/about/privacy', '/about/terms', '/about/blog', '/about/forums', '/about/support', '/about/sources', '/about/morselog'];
const MENU = {Trends: ['Charts', 'Nutrition Report', 'Print Report', 'Snapshots'], Foods: ['Custom Meals', 'Custom Recipes', 'Custom Foods', 'Repeat Items', 'Suggest Food', 'Ask the Oracle', 'Search Foods'],
  More: ['Targets + Profile', 'Macro Scheduler', 'Fasting', 'Display Settings', 'Sync a Device', 'Sharing', 'Referrals', 'Your Account'], About: ['Privacy', 'Terms of Service', 'Blog', 'Forums', 'Support', 'About Us', 'Data Sources']};
const COLOR = {navy: 'rgb(39, 42, 58)', cream: 'rgb(255, 252, 246)', orange: 'rgb(255, 103, 51)', teal: 'rgb(0, 92, 92)', gold: 'rgb(255, 223, 163)'};
let host, browser, context, page;

const T = name => 'morselog.' + name, agent = (name, args = {}) => host.agent.call(T(name), args);
const dlg = title => page.locator('dialog.modal[open]').filter({has: page.locator('.modal-title', {hasText: title})});
const btn = (scope, name) => scope.getByRole('button', {name, exact: true});
async function act(locator) { await locator.click(); await idle(page); }
const go = p => visit(page, host.url, p);
const css = (selector, name) => page.locator(selector).first().evaluate((e, n) => getComputedStyle(e)[n], name);
const text = async locator => (await locator.innerText()).replace(/\s+/g, ' ').trim();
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
  context = await browser.newContext({viewport: {width: 1920, height: 1080}});
  page = await openPage(context);
  await page.goto(host.accessUrl);
  await idle(page);
});
test.after(async () => {
  if (browser) await browser.close();
  if (host) await host.close();
});

// Text whose color is too close to what is behind it: 4.5 to 1, or 3 to 1 for large text (WCAG 2.2, 1.4.3). Text over a
// gradient is judged against the gradient's first color; disabled controls are exempt, as WCAG has it.
const unreadable = () => page.evaluate(() => {
  const rgb = c => { const m = c.match(/[\d.]+/g).map(Number); return {r: m[0], g: m[1], b: m[2], a: m[3] ?? 1}; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const over = (top, below) => ({r: top.r * top.a + below.r * (1 - top.a), g: top.g * top.a + below.g * (1 - top.a), b: top.b * top.a + below.b * (1 - top.a), a: 1});
  const behind = el => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      if (e.classList.contains('shell')) continue;      // its gradient paints the menu's column; the page beside it is the body's
      const s = getComputedStyle(e), c = rgb(s.backgroundColor), image = s.backgroundImage.match(/rgba?\([^)]+\)/);
      if (image && s.backgroundImage.includes('gradient')) { layers.push(rgb(image[0])); break; }
      if (c.a > 0) { layers.push(c); if (c.a === 1) break; }
    }
    return layers.reverse().reduce((below, top) => over(top, below), {r: 255, g: 255, b: 255, a: 1});
  };
  const out = new Map(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement;
    if (!n.nodeValue.trim() || !e || e.closest('script, style, svg, option, [aria-hidden="true"], .visually-hidden, .toast') || !e.checkVisibility({visibilityProperty: true, opacityProperty: true}) || !e.getClientRects().length) continue;
    const control = e.closest('button, input, select, label');
    if (control && (control.disabled || control.querySelector(':scope > input:disabled'))) continue;
    if (e.closest('[aria-disabled="true"]')) continue;
    const s = getComputedStyle(e), size = parseFloat(s.fontSize), big = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700), back = behind(e), fore = over(rgb(s.color), back);
    const [hi, lo] = [lum(fore), lum(back)].sort((a, b) => b - a), ratio = (hi + 0.05) / (lo + 0.05);
    if (ratio < (big ? 3 : 4.5) - 0.01) out.set(e.tagName.toLowerCase() + '.' + e.className, ratio.toFixed(2) + ' “' + n.nodeValue.trim().slice(0, 40) + '” ' + s.color + ' on ' + [back.r, back.g, back.b].map(Math.round).join(' '));
  }
  return [...out].map(([k, v]) => k + ': ' + v);
});

for (const [width, height] of [[1920, 1080], [1280, 900], [390, 844]]) {
  test('look: every page at ' + width + ' px has the navy menu, the cream page and readable text, and fits', {timeout: 600000}, async () => {
    await page.setViewportSize({width, height});
    const bad = new Map();
    for (const p of PAGES) {
      await go(p);
      assert.equal(await css('.rail', 'backgroundColor'), COLOR.navy, p);
      assert.equal(await css('body', 'backgroundColor'), COLOR.cream, p);
      if (width > 900 && await page.locator('.rail .is-active').count()) assert.equal(await css('.rail .is-active', 'color'), COLOR.orange, p + ': the current entry is orange');
      if (await page.locator('main .btn-primary:not(:disabled)').count()) assert.equal(await css('main .btn-primary:not(:disabled)', 'backgroundColor'), COLOR.teal, p);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), p + ' does not scroll sideways');
      for (const x of await unreadable()) if (!bad.has(x.split(':')[0])) bad.set(x.split(':')[0], p + ' ' + x);
    }
    assert.deepEqual([...bad.values()], []);
  });
}

test('menu: the names, their order, and the title of the page behind each', async () => {
  await page.setViewportSize({width: 1280, height: 900});
  await go('/dashboard');
  assert.deepEqual(await page.locator('.rail-nav .nav-item > span:not(.nav-icon)').allInnerTexts(), ['Dashboard', 'Diary', 'Trends', 'Foods', 'More', 'Plans', 'Support', 'About']);
  for (const [group, names] of Object.entries(MENU)) {
    const toggle = page.locator('.nav-toggle', {hasText: group});
    if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
    assert.deepEqual((await page.locator('.nav-group').filter({has: toggle}).locator('.nav-subitem').allInnerTexts()).map(x => x.trim()), names, group);
  }
  for (const name of ['Targets + Profile', 'Macro Scheduler', 'Repeat Items', 'Ask the Oracle', 'Blog', 'Forums']) {
    const item = page.locator('.rail').getByRole('link', {name, exact: true});
    if (!await item.isVisible()) await page.locator('.nav-group').filter({has: item}).locator('.nav-toggle').click();
    await act(item);
    assert.ok((await text(page.locator('h1.page-title'))).startsWith(name), name);
    assert.ok((await page.title()).startsWith(name), await page.title());
  }
  // The menu folds to its pictures and opens again.
  const wide = (await page.locator('.rail').boundingBox()).width;
  await btn(page, 'Fold the menu').click();
  assert.ok((await page.locator('.rail').boundingBox()).width < wide / 2);
  await btn(page, 'Open the menu').click();
  assert.equal((await page.locator('.rail').boundingBox()).width, wide);
});

test('entry points: badges, social links, cookies and the account menu answer in words when pressed', async () => {
  await go('/dashboard');
  const answers = [['.rail [data-answer="appstore"]', 'Morselog for iPhone', /app for phones is not available here/], ['.rail [data-answer="playstore"]', 'Morselog for Android', /app for phones is not available here/], ['.rail [data-answer="x"]', 'Morselog on X', /is not available here/],
    ['.rail [data-answer="facebook"]', 'Morselog on Facebook', /is not available here/], ['.rail [data-answer="instagram"]', 'Morselog on Instagram', /is not available here/], ['.rail [data-answer="youtube"]', 'Morselog on YouTube', /is not available here/],
    ['.rail .cookies', 'Cookies', /one cookie/]];
  for (const [selector, title, says] of answers) {
    await act(page.locator(selector));
    assert.match(await dlg(title).innerText(), says, title);
    await act(btn(dlg(title), 'OK'));
  }
  assert.equal(await page.locator('.rail a[href^="http"], main a[href^="http"]').count(), 0, 'nothing leads out of the App');
  await act(btn(page, 'News'));
  assert.ok(await page.locator('.news-menu li').count() >= 2);
  await page.locator('.account-chip').click();
  const menu = page.locator('.account-menu');
  assert.match(await text(menu), /Current account Maya Chen Morselog Basic .*Morselog Gold .*LEARN MORE Morselog Pro .*LEARN MORE YOUR ACCOUNT DISPLAY SETTINGS LOG OUT/);
  await page.keyboard.press('Escape');
  assert.equal(await menu.isVisible(), false);
});

test('plans: three plans with their prices, one comparison, and nothing that no source says', async () => {
  await go('/plans');
  assert.deepEqual((await page.locator('.plan-card h2').allInnerTexts()).map(x => x.replace(/\s+/g, ' ')), ['Morselog Basic', 'Morselog Gold', 'Morselog Pro']);
  const whole = await text(page.locator('.plans-page'));
  assert.doesNotMatch(whole, /\bnull\b|undefined|NaN|€/);
  assert.deepEqual(await page.locator('.plan-card').evaluateAll(cards => cards.map(c => c.querySelector('.plan-price')?.innerText.trim().split(/\n+/) ?? null)), [['Free'], ['$10.99 a month', '$59.99 a year'], null], 'Pro has no price, because no source gives one');
  assert.deepEqual(whole.match(/\$[\d.,]+/g), ['$10.99', '$59.99'], 'and no other price stands there');
  // What each plan holds, as the sources say it. What they leave open is not on the page.
  const rows = await page.locator('.plan-table tbody tr:not(.group-row)').evaluateAll(list => list.map(r => [r.cells[0].innerText.trim(), ...[1, 2].map(i => !!r.cells[i].querySelector('.icon'))]));
  const holds = name => rows.filter(r => r[0] === name).map(r => r.slice(1)).flat();
  for (const name of ['Food diary with up to 94 nutrients', 'Barcode scanning', 'Exercise, water, notes and body readings', 'Custom meals', 'Energy, macro and nutrient targets']) assert.deepEqual(holds(name), [true, true], name + ' is free');
  for (const name of ['Logging by photo or voice', 'Recipes from a web page', 'The time of day on each entry', 'Repeat items', 'Fasting', 'Macro scheduler', 'Scores by area, such as bone health', 'A coach that answers questions about your diary', 'Charts and reports of your own', 'Print report',
    'Suggest Food and Ask the Oracle', 'Body measures of your own', 'No adverts']) assert.deepEqual(holds(name), [false, true], name + ' comes with Gold');
  assert.doesNotMatch(whole, /trial|snapshot|watch|cronometer|app store/i);
  assert.equal(await css('.plan-card-gold', 'borderTopColor'), 'rgb(255, 173, 0)');
  for (const [button, title, says] of [['GET GOLD', 'Pay for Gold', /Paying is not available here/], ['GET PRO', 'Morselog Pro', /not available here/]]) {
    await act(btn(page, button));
    assert.match(await dlg(title).innerText(), says);
    if (button === 'GET GOLD') assert.match(await dlg(title).innerText(), /Gold costs \$10\.99 a month or \$59\.99 a year\./);
    await act(btn(dlg(title), 'OK'));
  }
  await go('/support?topic=plans');
  assert.match(await text(page.locator('#help-plans')), /\$10\.99 a month or \$59\.99 a year/, 'Support names the same price');
  await go('/plans');
  // Every OPEN leads to a page that opens.
  const links = await page.locator('.plans-page a.link-btn').evaluateAll(xs => [...new Set(xs.map(a => a.getAttribute('href')))]);
  assert.ok(links.length >= 8, links.join(' '));
  for (const href of links) {
    await go(href);
    assert.equal(await page.locator('.page-error, .fatal, .page-missing').count(), 0, href);
  }
});

test('gold cards: pale yellow, on the diary and the recipes, and UPGRADE leads to the plans', async () => {
  for (const [p, white] of [['/diary/' + DAY, true], ['/foods/recipes', false], ['/foods/recipes/new', false], ['/more/sharing', false]]) {
    await go(p);
    if (!white) assert.equal(await css('.gold-card', 'backgroundColor'), COLOR.gold, p);
    await act(btn(page.locator('.gold-card').first(), 'UPGRADE'));
    assert.equal(new URL(page.url()).pathname, '/plans', p);
  }
});

test('diary: the check mark beside the date completes the day and opens it again; the calendar marks both', async () => {
  await go('/diary/' + DAY);
  const card = page.locator('.date-card');
  let m = mark(page);
  await act(btn(card, 'Mark day complete'));
  committed(m, 'days.complete');
  assert.match(await text(card), /Completed/);
  assert.equal((await agent('diary.get', {date: DAY})).day.status, 'completed');
  await act(btn(card, 'Calendar'));
  const {days} = await agent('diary.range', {from: '2026-11-01', to: '2026-11-30'}), cal = page.locator('.calendar');
  assert.equal(await cal.locator('.cal-day.is-complete').count(), days.filter(d => d.status === 'completed').length);
  assert.equal(await cal.locator('.cal-day.has-fast').count(), days.filter(d => d.fasting).length);
  assert.equal(await cal.locator('.cal-day.has-food').count(), days.filter(d => d.entries).length);
  await act(btn(cal, 'Previous year'));
  assert.equal(await text(cal.locator('.cal-title')), 'November 2025');
  await act(btn(cal, 'Next year'));
  await page.keyboard.press('Escape');
  assert.equal(await cal.isVisible(), false);
  m = mark(page);
  await act(btn(card, 'Reopen day'));
  committed(m, 'days.reopen');
  assert.equal((await agent('diary.get', {date: DAY})).day.status, 'reopened');
});

test('diary: groups fold one by one and together, the energy card switches, the reminder can be put away', async () => {
  await go('/diary/' + TODAY);
  const breakfast = page.locator('.meal[data-meal="breakfast"]'), rows = breakfast.locator('.entry').first();
  await breakfast.locator('.meal-fold').click();
  assert.equal(await rows.isVisible(), false);
  await breakfast.locator('.meal-fold').click();
  assert.equal(await rows.isVisible(), true);
  await page.locator('.fold-all').click();
  assert.equal(await page.locator('.diary-card .entry:visible').count(), 0);
  await page.locator('.fold-all').click();
  assert.ok(await page.locator('.diary-card .entry:visible').count() > 5);
  const energy = page.locator('.energy-card');
  for (const [now, then] of [['RINGS', 'NUMBERS'], ['CONSUMED', 'REMAINING']]) {
    await energy.getByRole('button', {name: now}).click();
    assert.equal(await energy.getByRole('button', {name: then}).count(), 1, then);
    await energy.getByRole('button', {name: then}).click();
    assert.equal(await energy.getByRole('button', {name: now}).count(), 1, now);
  }
  const reminder = page.locator('.banner-repeat');
  assert.equal(await reminder.count(), 1);
  await btn(reminder, 'Hide this reminder').click();
  assert.equal(await reminder.count(), 0);
});

test('diary: the time eaten is optional, shown on the row, changed and taken off', async () => {
  await go('/diary/' + TODAY + '?add=food&meal=snacks&q=banana');
  let d = dlg('Add Food to Diary');
  await act(d.locator('tr.result[data-food-id="fdc-173944"]'));
  await d.getByLabel('Time eaten, optional').fill('15:40');
  let m = mark(page);
  await act(btn(d, 'ADD TO DIARY'));
  const {entry} = committed(m, 'entries.add').result, row = page.locator('[data-entry-id="' + entry.id + '"]');
  assert.equal(entry.time, '15:40');
  assert.equal(await text(row.locator('.e-at')), '3:40 PM');
  await act(row);
  d = dlg('Edit Diary Entry');
  await d.getByLabel('Time eaten, optional').fill('16:05');
  await act(btn(d, 'SAVE'));
  assert.equal(await text(row.locator('.e-at')), '4:05 PM');
  await act(row);
  assert.match(await dlg('Edit Diary Entry').locator('.history').innerText(), /before: .*3:40 PM/);
  await dlg('Edit Diary Entry').getByLabel('Time eaten, optional').fill('');
  m = mark(page);
  await act(btn(dlg('Edit Diary Entry'), 'SAVE'));
  assert.equal(committed(m, 'entries.update').args.time, null);
  assert.equal(await row.locator('.e-at').count(), 0);
});

test('coach: five questions answered from the diary, and a plain answer to anything else', async () => {
  await go('/dashboard');
  await act(btn(page.locator('.dash-card[data-card="coach"]'), 'ASK THE COACH'));
  const d = dlg('Coach'), last = d.locator('.coach-answer').last(), m = mark(page), ask = async id => { await act(d.locator('[data-ask="' + id + '"]')); return text(last); };
  const dash = await agent('dashboard.get'), day = await agent('diary.get'), o = await agent('targets.overview'), s = await agent('foods.suggest', {limit: 3});
  const n = x => Math.round(x).toLocaleString('en-US');
  assert.match(await ask('habits'), new RegExp('You logged food on ' + dash.energy_history.slice(-29, -1).filter(x => x.entries).length + ' of the last 28 days.*Your streak stands at ' + dash.streak.current + ' days'));
  const meal = await ask('meal');
  assert.match(meal, new RegExp('You have ' + n(s.energy_left) + ' kcal left today'));
  for (const f of s.foods) assert.ok(meal.includes(f.name), f.name);
  assert.match(await ask('cheer'), new RegExp(dash.streak.current + ' days in a row'));
  assert.match(await ask('today'), new RegExp(day.totals.entries + ' foods so far, ' + n(day.energy.consumed) + ' kcal of ' + n(day.energy.target)));
  assert.match(await ask('goals'), new RegExp('You aim for ' + n(o.targets.energy.kcal) + ' kcal a day.*Your goal is 67 kg'));
  await d.getByLabel('Ask something else').fill('Should I take creatine?');
  await act(btn(d, 'SEND'));
  assert.match(await text(last), /A free conversation is not available here/);
  assert.equal(writesSince(page, m).length, 0, 'the coach writes nothing');
  await act(btn(d, 'START OVER'));
  assert.equal(await d.locator('.coach-question').count(), 0);
});

test('check-in: the pace beside the plan, and an energy target from the diary that keeps the goal', async () => {
  await reset();
  await go('/dashboard');
  const {goals: g} = await agent('targets.overview'), c = g.check_in, card = page.locator('.dash-card[data-card="goal"]');
  assert.equal(c.due, true);
  assert.match(await text(card), /time for your check-in/);
  await act(btn(card, 'CHECK IN'));
  const d = dlg('Weekly Check-In');
  assert.match(await text(d), new RegExp('losing ' + Math.abs(c.pace_kg_per_week).toFixed(2) + ' kg a week.*' + c.average_kcal.toLocaleString('en-US') + ' kcal on ' + c.logged_days + ' logged days'));
  assert.deepEqual((await d.locator('.option strong').allInnerTexts()).slice(1), [g.suggested_kcal, c.measured_kcal].map(x => x.toLocaleString('en-US') + ' kcal a day'));
  await d.locator('input[value="measured"]').check();
  const m = mark(page);
  await act(btn(d, 'CHECK IN'));
  committed(m, 'goals.check_in');
  const after = await agent('targets.overview');
  assert.deepEqual([after.targets.energy.kcal, after.goals.goal.id, after.goals.goal.start_kg, after.goals.check_in.due], [c.measured_kcal, g.goal.id, g.goal.start_kg, false]);
  assert.doesNotMatch(await text(card), /time for your check-in/);
  await go('/targets');
  assert.equal(await btn(page.locator('.weight-card'), 'Check in').count(), 1);
});

test('cycle: off by default; turned on, the diary and the calendar show it; periods are added, changed and deleted', async () => {
  await reset();
  await go('/diary/' + TODAY);
  assert.equal(await page.locator('.cycle-card').count(), 0);
  await go('/more/display');
  await act(btn(page.locator('[data-field="cycle"]'), 'OPEN'));
  const d = dlg('Cycle'), add = async (start, end) => { const f = d.locator('.cycle-form').first(); await f.getByLabel('First day').fill(start); await f.getByLabel('Last day').fill(end); await act(btn(f, 'ADD PERIOD')); };
  await add('2026-10-05', '2026-10-09');
  await add('2026-11-03', '2026-11-12');
  await act(btn(d, 'Change the period of Tue, Nov 3, 2026'));
  await d.locator('.cycle-list').getByLabel('Last day').fill('2026-11-07');
  await act(btn(d.locator('.cycle-list'), 'SAVE'));
  await add('2026-11-04', '');
  assert.match(await d.locator('.form-error').innerText(), /within 10 days/);
  await act(d.locator('.switch-line input'));
  const now = await agent('cycle.get');
  assert.deepEqual([now.tracking, now.periods.map(p => [p.start, p.end]), now.day, now.phase], [true, [['2026-11-03', '2026-11-07'], ['2026-10-05', '2026-10-09']], 16, 'luteal']);
  await act(btn(d, 'DONE'));
  await go('/diary/' + TODAY);
  assert.equal(await text(page.locator('.cycle-card')), 'Cycle day 16 Luteal phase');
  await act(btn(page.locator('.date-card'), 'Calendar'));
  assert.equal(await page.locator('.cal-day.phase-period').count(), 5);
  assert.match(await text(page.locator('.cal-foot')), /Fasting Period Follicular phase Luteal phase/);
  await page.keyboard.press('Escape');
  await act(page.locator('.cycle-card'));
  await act(btn(dlg('Cycle'), 'Delete the period of Mon, Oct 5, 2026'));
  assert.equal((await agent('cycle.get')).total, 1);
  await reset();
});

test('labels and names: five label styles in the recipe editor, and the source’s own name in the details', async () => {
  await go('/foods/recipes/rcp-0015/edit');
  const style = page.getByLabel('Label style'), heads = [];
  assert.equal(await style.locator('option').count(), 5);
  for (const value of ['current', 'older', 'europe', 'anz', 'canada']) { await style.selectOption(value); heads.push(await text(page.locator('.facts-card'))); }
  assert.match(heads[2], /Nutrition Declaration.*kJ.*Salt/);
  assert.match(heads[3], /Nutrition Information.*Per 100 g/);
  assert.match(heads[4], /Calories.*15% or more is a lot/);
  await go('/foods/search?food=fdc-173944');
  assert.match(await text(page.locator('.fd-source-name')), /^USDA name: Bananas, raw$/);
  assert.match(await text(page.locator('.fd-src').first()), /SR Legacy/);
});

test('log-in: out and in again, sign-up and a forgotten password answer, and no password leaves its field', async () => {
  const sent = [], watch = r => { sent.push(r.url() + ' ' + (r.postData() || '')); };
  page.on('request', watch);
  const SECRET = 'open-sesame-42', type = async (label, value) => page.getByLabel(label, {exact: true}).fill(value), problem = () => text(page.locator('.auth-card .inline-error'));
  await go('/more/account');
  await act(btn(page, 'Change your e-mail address'));
  let d = dlg('Change your e-mail address');
  await d.getByLabel('E-mail address').fill('maya@example.org');
  await d.getByLabel('Password', {exact: true}).fill(SECRET);
  await act(btn(d, 'SAVE'));
  assert.match(await text(page.locator('.account-facts').first()), /maya@example\.org/);
  await act(btn(page, 'Change your password'));
  d = dlg('Change your password');
  await d.getByLabel('Password now', {exact: true}).fill(SECRET);
  await d.getByLabel('New password', {exact: true}).fill('another-word-7');
  await d.getByLabel('New password again', {exact: true}).fill('another-word-8');
  await act(btn(d, 'CHANGE PASSWORD'));
  assert.match(await d.locator('.form-error').innerText(), /not the same/);
  await d.getByLabel('New password again', {exact: true}).fill('another-word-7');
  await act(btn(d, 'CHANGE PASSWORD'));
  assert.equal(await page.locator('dialog[open]').count(), 0);

  await go('/diary/' + DAY);
  await page.locator('.account-chip').click();
  await act(btn(page.locator('.account-menu'), 'LOG OUT'));
  assert.equal(new URL(page.url()).pathname, '/login');
  assert.equal(await page.locator('.rail').isVisible() || await page.locator('.topbar').isVisible(), false, 'no menu while logged out');
  // Every page of the account now leads to the log-in, and back afterwards.
  await go('/foods/recipes?sort=name');
  assert.equal(new URL(page.url()).searchParams.get('next'), '/foods/recipes?sort=name');
  await act(btn(page, 'LOG IN'));
  assert.match(await problem(), /Enter your e-mail address/);
  await type('E-mail address', 'someone@example.com'); await type('Password', SECRET);
  await act(btn(page, 'LOG IN'));
  assert.match(await problem(), /No account here uses this address/);
  await type('E-mail address', 'maya@example.org'); await type('Password', 'short');
  await act(btn(page, 'LOG IN'));
  assert.match(await problem(), /at least 8 characters/);
  await act(page.getByRole('link', {name: 'Forgot your password?'}));
  await type('E-mail address', 'maya@example.org');
  await act(btn(page, 'SEND THE LINK'));
  assert.match(await text(page.locator('.auth-main')), /A link by e-mail is not available here/);
  await act(page.getByRole('link', {name: 'BACK TO LOG IN'}));
  await act(page.getByRole('link', {name: 'Sign up'}));
  await type('Your name', 'Sam Lee'); await type('E-mail address', 'sam@example.com'); await type('Password', SECRET);
  await act(btn(page, 'SIGN UP'));
  assert.match(await problem(), /agree to the terms/);
  await page.getByRole('checkbox').check();
  await act(btn(page, 'SIGN UP'));
  assert.match(await text(page.locator('.auth-main')), /Signing up is not available here.*No account was created/);
  for (const width of [1920, 390]) { await page.setViewportSize({width, height: 900}); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits at ' + width); assert.deepEqual(await unreadable(), []); }
  await page.setViewportSize({width: 1280, height: 900});
  await go('/foods/recipes?sort=name');
  await type('E-mail address', 'Maya@example.org'); await type('Password', SECRET);
  await act(btn(page, 'LOG IN'));
  assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, '/foods/recipes?sort=name', 'back to the page asked for');
  assert.ok(await page.locator('.rail').isVisible());
  page.off('request', watch);
  const kept = await page.evaluate(() => JSON.stringify([{...localStorage}, {...sessionStorage}, document.cookie]));
  for (const word of [SECRET, 'another-word', 'short']) assert.ok(!sent.some(x => x.includes(word)) && !kept.includes(word), 'a password is neither sent nor kept');
  await page.evaluate(() => localStorage.clear());
  await go('/more/account');
  await act(btn(page, 'DELETE ACCOUNT'));
  assert.match(await dlg('Delete the account').innerText(), /Deleting the account is not available here/);
});

test('small functions: score details of a food, a reading in a diary group, tags of a custom food, lists from Z to A', async () => {
  await go('/diary/' + TODAY + '?add=food&q=banana');
  let d = dlg('Add Food to Diary');
  await act(d.locator('tr.result[data-food-id="fdc-173944"]'));
  await act(d.getByText('Show score details'));
  const {scores} = await agent('reports.scores', {date: TODAY});
  assert.equal(await d.locator('.score-details li').count(), scores.length);
  for (const s of scores) assert.match(await text(d.locator('.score-details li[data-score="' + s.id + '"]')), new RegExp('^' + s.name + ' ' + (s.score === null ? '–' : s.score + '%') + ' → \\d+%$'));
  await act(btn(d, 'CANCEL'));
  await go('/diary/' + TODAY + '?add=biometric&kind=glucose');
  d = dlg('Add Biometric');
  await d.getByLabel('Glucose', {exact: true}).fill('104');
  await d.getByLabel('Diary group').selectOption('breakfast');
  let m = mark(page);
  await act(btn(d, 'ADD TO DIARY'));
  const {reading} = committed(m, 'biometrics.add').result;
  assert.equal(reading.group, 'breakfast');
  assert.equal(await page.locator('.meal[data-meal="breakfast"] [data-reading-id="' + reading.id + '"]').count(), 1);
  assert.equal(await page.locator('.meal[data-meal="biometrics"] [data-reading-id="' + reading.id + '"]').count(), 0);
  await go('/foods/custom/cf-0009');
  await act(btn(page, 'Edit'));
  d = dlg('Edit Custom Food');
  await d.getByLabel('Tags').fill('Travel, travel, quick');
  for (const [button, title] of [['ADD A BARCODE', 'Barcodes'], ['ADD A TRANSLATION', 'Languages']]) { await act(btn(d, button)); await act(btn(dlg(title), 'OK')); }
  m = mark(page);
  await act(btn(d, 'SAVE NEW VERSION'));
  assert.deepEqual(committed(m, 'foods.update_custom').result.food.tags, ['Travel', 'quick']);
  await act(page.locator('.tag').first());
  assert.ok(await page.locator('.list-row[data-food-id="cf-0009"]').count() === 1, 'the tag finds the food');
  for (const p of ['/foods/custom', '/foods/recipes', '/foods/meals']) {
    await go(p + '?sort=name_desc');
    const names = await page.locator('.list-row .row-name').allInnerTexts();
    assert.deepEqual(names, [...names].sort((a, b) => b.localeCompare(a, 'en')), p);
  }
  await reset();
});

test('nothing went wrong on the way: no console error, no stray null or NaN', () => {
  assert.deepEqual(page.morselog.errors, []);
  assert.deepEqual(page.morselog.strays, []);
});
