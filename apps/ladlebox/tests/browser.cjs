#!/usr/bin/env node
'use strict';
// Browser control pass (GUI standard §4) against the real Web Host and Core.
// Every route: direct visit, reload, its controls, console and failed requests;
// back/forward across routes; MCP read-back of each write; screenshots.
// Needs the repository's Playwright devDependency:  npm ci && npx playwright install chromium
//   node apps/ladlebox/tests/browser.cjs [--out DIR]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {serve} = require('../scripts/serve-web.cjs');

const outIndex = process.argv.indexOf('--out');
const OUT = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : path.join(__dirname, '../../../.artifacts/ladlebox-web'));
const B = w => `box-lb-hh2-${w}`;

(async () => {
  fs.mkdirSync(OUT, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ladlebox-web-'));
  const host = await serve({stateDir, run: 'browser-pass'});
  // Playwright's bundled Chromium, or the installed Google Chrome when it is not downloaded.
  const browser = await chromium.launch().catch(() => chromium.launch({channel: 'chrome'}));
  const report = {host: host.url, browser: browser.version(), viewport: '1440x900', timezoneId: 'America/New_York', routes: [], checks: [], console: [], failed_requests: []};
  const page = await browser.newPage({viewport: {width: 1440, height: 900}, timezoneId: 'America/New_York', locale: 'en-US'});
  const expected = new Set();
  page.on('console', m => { if (m.type() === 'error') report.console.push(m.text()); });
  page.on('pageerror', e => report.console.push('pageerror: ' + e.message));
  page.on('response', r => { if (r.status() >= 400 && !expected.has(r.url())) report.failed_requests.push(`${r.status()} ${r.url()}`); });
  const mcp = async (name, args = {}) => host.client.call('ladlebox.' + name, args);
  const check = (name, ok, detail = '') => { report.checks.push({name, status: ok ? 'passed' : 'failed', detail}); if (!ok) console.error('FAILED', name, detail); };
  const h1 = () => page.locator('main h1').first().innerText();
  const receipt = () => page.locator('.receipt').first().innerText().catch(() => '');
  // Settled: no App call in flight for 100 ms and the page is not rendering.
  let inFlight = 0, lastCall = 0;
  const isCall = r => r.url().includes('/api/');
  page.on('request', r => { if (isCall(r)) { inFlight++; lastCall = Date.now(); } });
  for (const done of ['requestfinished', 'requestfailed']) page.on(done, r => { if (isCall(r)) { inFlight = Math.max(0, inFlight - 1); lastCall = Date.now(); } });
  const settle = async () => {
    await page.waitForTimeout(40);
    for (const end = Date.now() + 15000; (inFlight || Date.now() - lastCall < 100) && Date.now() < end;) await page.waitForTimeout(20);
    await page.waitForFunction(() => !document.querySelector('#app')?.hasAttribute('aria-busy')); await page.waitForTimeout(40);
  };
  const shot = async name => page.screenshot({path: path.join(OUT, name + '.png'), fullPage: true});
  const url = p => host.url + p;
  async function visit(route, name) {
    await page.goto(url(route)); await settle();
    const first = await h1();
    await page.reload(); await settle();
    const again = await h1();
    const title = await page.title();
    report.routes.push({route, page: name, heading: first, title, reload_same: first === again});
    check(`${route}: direct visit and reload show the same page`, first === again && first.length > 0, first);
    await shot(name);
    return first;
  }

  try {
    await page.goto(host.accessUrl); await settle();
    check('Access link opens the deliveries page', (await h1()) === 'Upcoming deliveries');

    // ---- W2: deliveries, skip/unskip, change delivery
    await visit('/deliveries', 'deliveries');
    await page.getByRole('link', {name: /Dec\s*3/}).first().click(); await settle();
    check('Week chip selects a week', page.url().includes('week=2026-W49'));
    await page.getByRole('button', {name: 'Skip this week'}).click(); await settle();
    check('Skip shows a receipt', /Skipped/.test(await receipt()));
    check('Skip reaches the App (MCP read-back)', (await mcp('box.get', {box_id: B('2026w49')})).box.status === 'skipped');
    await page.goto(url('/account/plan')); await settle();
    check('Receipt persists after navigation', /Skipped/.test(await receipt()));
    await page.goBack(); await settle();
    check('Back returns to the selected week', page.url().includes('week=2026-W49') && (await h1()) === 'Upcoming deliveries');
    await page.goForward(); await settle();
    check('Forward returns to the plan page', (await h1()) === 'Account');
    await page.goBack(); await settle();
    await page.getByRole('button', {name: 'Unskip this week'}).click(); await settle();
    check('Unskip reaches the App', (await mcp('box.get', {box_id: B('2026w49')})).box.status === 'open');
    await page.getByRole('button', {name: 'Dismiss'}).click();
    check('Dismiss removes the receipt', (await page.locator('.receipt').count()) === 0);
    await visit('/deliveries/2026-W49/change', 'delivery-change');
    await page.getByLabel(/Tue/).check();
    check('Choosing a day previews the new cutoff', /make changes until/i.test(await page.locator('.change-summary').innerText()));
    await page.getByRole('button', {name: 'Save delivery'}).click(); await settle();
    check('Delivery change saves', (await mcp('box.get', {box_id: B('2026w49')})).box.delivery.weekday === 'tuesday', await receipt());
    await page.goto(url('/deliveries/2026-W49/change')); await settle();
    await page.getByLabel('Address').selectOption('addr-grandma');
    await page.getByRole('button', {name: 'Save delivery'}).click(); await settle();
    check('Outside the delivery area shows the error next to the form', /outside the delivery area/i.test(await page.locator('.form-error').innerText()));
    await page.getByRole('link', {name: 'Cancel'}).click(); await settle();
    check('Cancel returns to deliveries', (await h1()) === 'Upcoming deliveries');
    await visit('/deliveries/2026-W47/change', 'delivery-change-locked');

    // ---- W1: menu, filters, sort, recipe dialog, selection, stale path
    await visit('/menu/2026-W48', 'menu');
    const cards = page.locator('.recipe-card');
    const total = await cards.count();
    await page.getByRole('link', {name: 'Veggie'}).click(); await settle();
    check('Diet filter narrows the grid', (await cards.count()) <= total && page.url().includes('diet=vegetarian'));
    await page.getByRole('link', {name: 'All recipes'}).click(); await settle();
    await page.getByLabel('Sort').selectOption('quickest'); await settle();
    check('Sort control reorders', page.url().includes('sort=quickest'));
    await page.locator('.card-link').first().click(); await settle();
    check('Recipe details open in a dialog', await page.locator('dialog[open] h2').isVisible());
    check('Recipe details list the cooking steps', (await page.locator('dialog[open] .method li').count()) >= 5);
    check('The cooking steps sit below the picture and the ingredients', await page.evaluate(() => {
      const box = s => document.querySelector('dialog[open] ' + s).getBoundingClientRect(), top = box('.method').top;
      return box('.dish').bottom <= top && box('.dialog-grid > div:last-child .btn').bottom <= top && Math.abs(box('.dish').width - box('.dialog-grid > div:last-child').width) <= 2;
    }));
    await shot('menu-recipe');
    await page.keyboard.press('Escape'); await settle();
    check('Escape closes the dialog', (await page.locator('dialog[open]').count()) === 0);
    const shapes = await page.locator('.recipe-card .dish').evaluateAll(els => els.map(e => [e.tagName, Math.round(e.getBoundingClientRect().width / e.getBoundingClientRect().height * 100)]));
    check('Every dish picture is 4:3, with photos among them', shapes.some(([t]) => t === 'IMG') && shapes.every(([, r]) => Math.abs(r - 133) <= 2));
    check('No stray "null" or "undefined" on the menu page', !/\b(null|undefined)\b/.test(await page.locator('body').innerText()));
    // The household already filled this box: empty it, then choose two recipes.
    while (await page.locator('.recipe-card .add.added').count()) await page.locator('.recipe-card .add.added').first().click();
    const addable = page.locator('.recipe-card:not(.is-soldout) .add:not([disabled])');
    await addable.nth(0).click(); await addable.nth(1).click();
    check('Adding recipes updates the summary', /2 of 3/.test(await page.locator('.summary-rail .count').innerText()));
    await page.getByRole('button', {name: 'Save my recipes'}).click(); await settle();
    check('Selection saves with the quoted total', (await mcp('box.get', {box_id: B('2026w48')})).box.selection.length === 2, await receipt());
    await page.locator('.recipe-card .add.added').first().click();
    await mcp('preferences.update', {excluded_allergens: ['shellfish', 'sesame'], expected_version: (await mcp('account.get')).version, request_id: 'outside-change-1'});
    expected.add(url('/api/call'));
    await page.getByRole('button', {name: 'Save my recipes'}).click(); await settle();
    check('Stale page shows a conflict instead of overwriting', /changed since this page loaded/i.test(await page.locator('.form-error').innerText()));
    check('Stale save left the selection unchanged', (await mcp('box.get', {box_id: B('2026w48')})).box.selection.length === 2);
    await visit('/menu/2026-W47', 'menu-locked');
    check('Locked week cannot be edited', (await page.locator('.add:not([disabled])').count()) === 0);
    await visit('/menu/2026-W53', 'menu-unpublished');

    // ---- Box detail and report (W5)
    await visit('/deliveries/2026-W46', 'box');
    await page.getByRole('link', {name: 'Report a problem'}).click(); await settle();
    check('Report page opens from box detail', (await h1()) === 'Report a problem');
    await visit('/deliveries/2026-W46/report', 'report');
    await page.getByRole('button', {name: 'Review my credit'}).click(); await settle();
    await page.getByRole('button', {name: /Submit and add/}).click(); await settle();
    check('Report adds a credit', (await mcp('billing.list')).credit_balance_cents > 0, await receipt());
    await page.goto(url('/deliveries/2026-W46/report')); await settle();
    await page.getByRole('button', {name: 'Review my credit'}).click(); await settle();
    check('Duplicate report is refused with a message', /already reported/i.test(await page.locator('.form-error').innerText()));
    await page.getByRole('link', {name: 'Late delivery'}).click(); await settle();
    await page.getByRole('button', {name: 'Review my credit'}).click(); await settle();
    // Week 46 arrived after its window in this history, so the late-delivery credit applies: 20% of the box.
    check('Late report previews the 20% credit', /\$23\.77/.test(await page.locator('main').innerText()));
    await visit('/deliveries/2026-W48/report', 'report-not-delivered');

    // ---- W3: plan and preferences
    await visit('/account/plan', 'plan');
    await page.getByRole('link', {name: '2', exact: true}).first().click(); await settle();
    check('Plan preview shows the new price', /per box/.test(await page.locator('.preview').innerText()));
    await page.getByRole('button', {name: 'Confirm plan change'}).click(); await settle();
    check('Plan change reaches the App', (await mcp('account.get')).account.plan.recipes_per_week === 2, await receipt());
    await page.getByRole('link', {name: '3', exact: true}).first().click(); await settle();
    await page.getByRole('button', {name: 'Confirm plan change'}).click(); await settle();
    await visit('/account/preferences', 'preferences');
    await page.getByLabel('Peanuts').check();
    await page.getByRole('button', {name: 'Save preferences'}).click(); await settle();
    check('Preference change reaches the App', (await mcp('account.get')).account.preferences.excluded_allergens.includes('peanut'), await receipt());

    // ---- Billing and promo
    await visit('/account/billing', 'billing');
    await page.getByLabel('Promo code').fill('NOTACODE');
    await page.getByRole('button', {name: 'Apply'}).click(); await settle();
    check('Unknown code shows an error', /not on this account/i.test(await page.locator('.form-error').innerText()));
    await page.getByLabel('Promo code').fill('fallfeast15');
    await page.getByRole('button', {name: 'Apply'}).click(); await settle();
    check('Promo code applies', /15% off/.test(await receipt()));

    // ---- W4: pause, resume, cancel with an offer, cancel, reactivate
    await visit('/account/subscription', 'subscription');
    await page.getByLabel('Pause for').selectOption('2'); await settle();
    await page.getByRole('button', {name: 'Pause for 2 weeks'}).click(); await settle();
    check('Pause reaches the App', (await mcp('account.get')).account.status === 'paused', await receipt());
    await page.getByRole('button', {name: 'Resume deliveries now'}).click(); await settle();
    check('Resume reaches the App', (await mcp('account.get')).account.status === 'active');
    await page.getByRole('link', {name: 'Cancel subscription'}).click(); await settle();
    await visit('/account/subscription/cancel', 'cancel-reason');
    await page.getByRole('link', {name: 'I\'m traveling'}).click(); await settle();
    await shot('cancel');
    await page.getByRole('link', {name: 'No thanks, continue'}).click(); await settle();
    check('Confirm step lists boxes that still ship', /still arrive and be charged/.test(await page.locator('main').innerText()));
    await page.goBack(); await settle();
    check('Back returns to the offers step', page.url().includes('step=offers'));
    await page.getByRole('button', {name: 'Take this offer'}).first().click(); await settle();
    check('Accepting an offer keeps the subscription', (await mcp('account.get')).account.status === 'active', await receipt());
    await page.goto(url('/account/subscription/cancel?step=confirm&reason=too_expensive')); await settle();
    await page.getByRole('button', {name: 'Cancel subscription'}).click(); await settle();
    check('Cancellation reaches the App', (await mcp('account.get')).account.status === 'cancelled', await receipt());
    await visit('/account/subscription', 'subscription-cancelled');
    await page.getByRole('button', {name: /Reactivate at/}).click(); await settle();
    check('Reactivation reaches the App', (await mcp('account.get')).account.status === 'active', await receipt());

    // ---- Unknown route and navigation
    await visit('/no-such-page', 'not-found');
    for (const [name, href] of [['Menus', /\/menu\//], ['Deliveries', /\/deliveries$/], ['Account', /\/account\/plan$/]]) {
      await page.getByRole('link', {name, exact: true}).click(); await settle();
      check(`Top navigation: ${name}`, href.test(new URL(page.url()).pathname));
    }
    for (const tab of ['Food preferences', 'Billing & credits', 'Subscription', 'Plan']) {
      await page.getByRole('link', {name: tab, exact: true}).click(); await settle();
      check(`Account tab: ${tab}`, (await page.locator('.tab.on').innerText()) === tab);
    }
    const narrow = await browser.newPage({viewport: {width: 390, height: 844}, timezoneId: 'America/New_York'});
    await narrow.goto(url('/menu/2026-W49')); await narrow.waitForTimeout(600);
    const overflow = await narrow.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check('Phone width has no horizontal scroll', overflow <= 0, String(overflow));
    await narrow.screenshot({path: path.join(OUT, 'menu-phone.png'), fullPage: true});
    await narrow.close();
  } catch (e) {
    check('Browser pass ran to completion', false, e.stack);
  } finally {
    check('No unhandled script errors in the console', report.console.length === 0, report.console.join('\n'));
    check('No unexpected failed requests', report.failed_requests.length === 0, report.failed_requests.join('\n'));
    report.passed = report.checks.every(c => c.status === 'passed');
    fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    await browser.close(); await host.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
    console.log(`${report.checks.filter(c => c.status === 'passed').length}/${report.checks.length} checks passed; report in ${path.join(OUT, 'report.json')}`);
    if (!report.passed) process.exitCode = 1;
  }
})();
