#!/usr/bin/env node
'use strict';
// Click-through check for the Stoopside pages (docs/gui-standard.md, part 4).
// Needs the repository's Playwright (from the root: `npm ci` and
// `npx playwright install chromium`); then
//   node apps/stoopside/tests/click-through.cjs
// It starts runtime/web/server.cjs on a throwaway Maple St run and, for every
// route of contribution/gui.json:
//   - opens the address directly, reloads it, and checks the same page comes back;
//   - follows every link on the page once (each address once in the whole run),
//     checks it lands on the linked address with a real page, then goes back and
//     forward and checks both pages again;
//   - clicks every button, select and summary on a fresh copy of the page and
//     checks each one answers: the address, the page or the control changes, or
//     a message is shown. Writes go to the throwaway run only.
// Every step fails on a JavaScript error, a console error or a failed request,
// except a business error the page itself shows next to the control (a 400 from
// /api/call that ends in a visible error message).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const app = path.resolve(__dirname, '..');
const root = path.resolve(app, '../..');
const {chromium} = require(require.resolve('playwright', {paths: [root]}));
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {loadFixture} = require('../scripts/load-fixture.cjs');

// One concrete address per route of contribution/gui.json, plus the page states
// that have their own address (past events, Your events tabs, find filters).
const ROUTES = {
  'home': ['/'],
  'find': ['/find?source=EVENTS', '/find?source=GROUPS', '/find?source=EVENTS&type=food', '/find?source=GROUPS&mine=member'],
  'group': ['/group/g-block', '/group/g-garden', '/group/g-runclub'],
  'group-events': ['/group/g-block/events', '/group/g-block/events?type=past'],
  'group-members': ['/group/g-block/members'],
  'group-discussions': ['/group/g-block/discussions'],
  'your-events': ['/your-events', '/your-events/waitlist', '/your-events/past', '/your-events/cancelled'],
  'event': ['/event/e-0117', '/event/e-0121', '/event/e-0130'],
  'change': ['/change/new/g-block', '/change/edit/e-0130', '/change/cancel/e-0140'],
  'compose': ['/compose/g-block'],
  'sheet': ['/sheet/s-0022'],
  'profile': ['/profile'],
  'help': ['/help'],
};

async function main() {
  const declared = JSON.parse(fs.readFileSync(path.join(app, 'contribution/gui.json'))).routes.map(r => r.route_id);
  assert.deepEqual([...declared].sort(), Object.keys(ROUTES).sort(), 'every declared route has addresses to visit');
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stoopside-click-'));
  let host, browser, checks = 0;
  const ok = (name, condition) => { assert.ok(condition, name); checks++; };
  try {
    host = await start({app: 'stoopside', registry: path.join(app, 'web.registry.json'), stateDir, run: 'click-through', profile: 'sandbox'});
    const infra = new Client('stoopside', 'infra', host.run, stateDir, 'stoopside-click-loader', {registry: host.registry});
    try { await infra.initialize(); await loadFixture(infra, 'maple-street', {requestId: 'load-click'}); } finally { await infra.close(); }
    browser = await chromium.launch({headless: true});
    const context = await browser.newContext({viewport: {width: 1280, height: 900}});
    // Count the page's requests in flight, so a step waits for the answer to the click.
    await context.addInitScript(() => {
      const fetch0 = window.fetch;
      window.__inflight = 0;
      window.fetch = async (...args) => { window.__inflight++; try { return await fetch0(...args); } finally { setTimeout(() => window.__inflight--, 0); } };
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const problems = [];
    let allowBusinessError = false, businessErrors = 0;
    page.on('pageerror', e => problems.push('page error: ' + e.message));
    page.on('console', m => {
      if (m.type() !== 'error') return;
      // Chrome logs every 4xx response; a business error the page shows is counted below instead.
      if (allowBusinessError && /status of 400/.test(m.text())) return;
      problems.push('console error: ' + m.text());
    });
    page.on('requestfailed', r => { if (!/ERR_ABORTED/.test(r.failure()?.errorText || '')) problems.push(`failed request: ${r.url()} ${r.failure()?.errorText}`); });
    page.on('response', r => {
      if (r.status() < 400) return;
      if (allowBusinessError && r.status() === 400 && new URL(r.url()).pathname === '/api/call') { businessErrors++; return; }
      problems.push(`HTTP ${r.status()} ${r.url()}`);
    });
    const clean = where => ok(`no JavaScript error, console error or failed request: ${where}`, problems.length === 0);
    const fail = where => { if (problems.length) throw Error(`${where}: ${problems.join('; ')}`); };
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    const settle = async () => {
      await idle(); await page.waitForTimeout(60);
      await page.waitForFunction(() => window.__inflight === 0);
      await idle();
    };
    const here = () => page.evaluate(() => location.pathname + location.search);
    // What identifies the page shown: its address, document title and main heading.
    const signature = () => page.evaluate(() => [location.pathname + location.search, document.title,
      (document.querySelector('main h1') || {}).textContent || ''].join(' | '));
    const real = async () => (await page.locator('main h1').count()) > 0 && (await page.locator('[data-page-error]').count()) === 0;

    await page.goto(host.accessUrl);
    await settle();
    fail('opening the access link');
    const origin = new URL(host.accessUrl).origin;
    const followed = new Set();
    let links = 0, controls = 0;

    // CLICK_FROM=<route id> starts at that route (for working on one page); a full run starts at home.
    const from = Object.keys(ROUTES).indexOf(process.env.CLICK_FROM || 'home');
    for (const [route, addresses] of Object.entries(ROUTES).slice(Math.max(0, from))) {
      for (const address of addresses) {
        // Direct visit and reload.
        await page.goto(origin + address);
        await settle();
        fail('direct visit ' + address);
        const first = await signature();
        ok(`direct visit to ${address} (${route}) shows a real page at that address`, await real() && await here() === address);
        await page.reload();
        await settle();
        fail('reload ' + address);
        ok(`reload of ${address} shows the same page`, await signature() === first);

        // Every link, each address once per run.
        const hrefs = await page.locator('#app a[href]').evaluateAll(n => [...new Set(n.filter(a => a.getClientRects().length && a.origin === location.origin)
          .map(a => a.pathname + a.search))]);
        for (const href of hrefs) {
          if (followed.has(href)) continue;
          followed.add(href);
          if (await here() !== address) { await page.goto(origin + address); await settle(); }
          const from = await signature();
          const link = page.locator(`#app a[href="${href}"]:visible`).first();
          if (!(await link.count())) {
            // The link sits in a closed menu: open it first.
            await page.locator('[data-action=account-menu]').click();
          }
          await page.locator(`#app a[href="${href}"]:visible`).first().click();
          await page.waitForFunction(h => location.pathname + location.search === h, href);
          await settle();
          fail(`link ${href} on ${address}`);
          ok(`the link to ${href} on ${address} opens a real page`, await real());
          const to = await signature();
          if (to !== from) {
            await page.goBack(); await settle(); fail(`back from ${href}`);
            ok(`back from ${href} returns to ${address}`, await signature() === from);
            await page.goForward(); await settle(); fail(`forward to ${href}`);
            ok(`forward returns to ${href}`, await signature() === to);
          }
          links++;
        }

        // Every button, select and menu on a fresh copy of the page.
        await page.goto(origin + address); await settle();
        const count = await page.locator('#app button:visible, #app select:visible, #app summary:visible').count();
        for (let i = 0; i < count; i++) {
          if (i) { await page.goto(origin + address); await settle(); }
          const all = page.locator('#app button:visible, #app select:visible, #app summary:visible');
          if (i >= await all.count()) break;
          const control = all.nth(i);
          const label = await control.evaluate(n => `${n.tagName.toLowerCase()} "${(n.getAttribute('aria-label') || n.textContent || n.name || '').trim().slice(0, 40)}"`);
          if (await control.isDisabled()) {
            ok(`${label} on ${address} is disabled with its reason shown`, Boolean(await control.getAttribute('title')) || Boolean(await control.getAttribute('aria-describedby')));
            continue;
          }
          const before = await page.evaluate(() => document.querySelector('#app').innerHTML);
          const beforeAt = await here();
          businessErrors = 0;
          allowBusinessError = true;
          let field = false;
          if (await control.evaluate(n => n.tagName === 'SELECT')) {
            const values = await control.evaluate(n => [...n.options].map(o => o.value).filter(v => v !== n.value));
            if (!values.length) { allowBusinessError = false; continue; }
            await control.selectOption(values[0]);
            // A choice inside a form answers by holding the value it was given.
            field = await control.evaluate((n, v) => Boolean(n.closest('form')) && n.value === v, values[0]);
          } else {
            // A search button searches for something: give an empty search box a word first.
            await control.evaluate(n => {
              const box = n.closest('form, .st-searchrow')?.querySelector('input[type=search]');
              if (box && !box.value) { box.value = 'an'; box.dispatchEvent(new Event('input', {bubbles: true})); }
            });
            await control.click();
          }
          await page.waitForTimeout(150);
          await settle();
          allowBusinessError = false;
          fail(`${label} on ${address}`);
          const after = await page.evaluate(() => document.querySelector('#app').innerHTML);
          ok(`${label} on ${address} answers (the address, the page, a message or the form field changes)`, field || after !== before || await here() !== beforeAt);
          if (businessErrors) {
            ok(`${label} on ${address}: the business error is shown on the page`,
              await page.locator('[data-error-code]:visible, [role=alert]:visible, [data-form-error]:not(:empty)').count() > 0);
          }
          controls++;
        }
      }
    }
    clean('the whole click-through');
    console.log(`click-through: ${checks} checks passed; ${Object.values(ROUTES).flat().length} addresses, ${links} links followed, ${controls} controls clicked`);
  } finally {
    if (browser) await browser.close();
    if (host) await host.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
