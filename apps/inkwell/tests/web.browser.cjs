'use strict';
// Browser acceptance for Inkwell's pages. It starts the shared Web Host on a
// fresh run, drives a real Chromium through the pages, and checks every step
// against Inkwell's own state, read through separate Infra and Agent connections.
// It needs the public checkout beside this package (or PALE_RUNTIME_ROOT) and
// Playwright. From the repository root, after `npm ci` and
// `npx playwright install chromium`:
//     node apps/inkwell/tests/web.browser.cjs
// Options: --chrome PATH uses that Chromium; --out DIR takes the report and the
// screenshots (default .artifacts/web/inkwell, which is not committed).
// CI's shared browser job covers the seven reference Apps and does not run this file.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const appDir = path.resolve(__dirname, '..');
function locateRuntime() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) return path.join(dir, 'runtime');
  }
  return null;
}
const runtime = locateRuntime();
let playwright = null;
try { playwright = require('playwright'); } catch { /* reported below */ }
if (!runtime || !playwright) {
  console.error(!runtime ? 'The public runtime is not beside this package; set PALE_RUNTIME_ROOT.' : 'Playwright is not installed; run `npm ci` and `npx playwright install chromium` in the repository root.');
  process.exit(2);
}
const repo = path.dirname(runtime);
const { start } = require(path.join(runtime, 'web/server.cjs'));
const { Client } = require(path.join(runtime, 'client.cjs'));
const option = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const out = path.resolve(option('--out') || process.env.PALE_WEB_REPORT_DIR || path.join(repo, '.artifacts/web/inkwell'));
const registry = path.join(appDir, 'web.registry.json');
const tools = require('../tools.json');
const fixture = () => structuredClone(require('../fixtures/minimal.json'));
const ZONE = 'Asia/Tokyo';   // the browser's zone; the account's is America/Los_Angeles
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const T = name => 'inkwell.' + name;

// Minutes after the fixture's clock, as Inkwell writes times (the fixture runs at -08:00).
const START = Date.parse('2026-11-18T09:00:00-08:00');
const at = minutes => new Date(START + minutes * 60000 - 8 * 3600000).toISOString().slice(0, 19) + '-08:00';

async function session(browser, stateDir, run, profile, report) {
  const host = await start({ app: 'inkwell', registry, stateDir, run, profile });
  const open = async role => { const c = new Client('inkwell', role, run, stateDir, 'inkwell-web-' + role, { registry }); await c.initialize(); return c; };
  const infra = await open('infra'), agent = await open('agent');
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: ZONE, locale: 'en-US' });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  // Script errors, console errors (a content-security violation is one) and every request that failed or was refused.
  // A request this test makes fail on purpose is declared with allow(). Nothing else may fail: the page declares an
  // empty icon, so the browser does not ask the Host for /favicon.ico, which it would answer 404.
  const errors = [], consoleErrors = [], failures = [], allowed = [], calls = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) consoleErrors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) failures.push({ path: new URL(r.url()).pathname, status: r.status() }); });
  // Chromium loads the page's icon (an empty blob: of the page's own) again after every change of address, and a reload
  // right after such a change cuts that load short. That is the browser's own load, not a request to the Host.
  page.on('requestfailed', r => { if (!(r.url().startsWith('blob:') && r.failure()?.errorText === 'net::ERR_ABORTED')) failures.push({ path: new URL(r.url()).pathname, status: 'failed' }); });
  page.on('request', r => { if (r.url().endsWith('/api/call')) { try { calls.push(r.postDataJSON()); } catch { /* not JSON */ } } });
  // Another process may hold Core's lock for a moment while the page reads.
  const patient = async call => { for (let i = 0; ; i++) { try { return await call(); } catch (e) { if (!/locked/i.test(e.message) || i > 50) throw e; await sleep(100); } } };
  let events = 0, requests = 0;
  const s = {
    host, infra, agent, page, errors, calls,
    allow: (path, ...statuses) => statuses.forEach(status => allowed.push({ path, status })),
    unexpected: () => [...consoleErrors, ...failures.filter(f => !allowed.some(a => a.path === f.path && a.status === f.status)).map(f => f.path + ' ' + f.status)],
    failed: () => failures.length,
    snapshot: () => patient(() => infra.call('env.snapshot')),
    data: async () => (await s.snapshot()).snapshot.data,
    version: async () => (await s.snapshot()).version,
    revision: async () => (await s.version()).revision,
    envelope: async id => (await s.data()).envelopes.find(e => e.envelope_id === id),
    // What an Agent reads over MCP, on a connection of its own.
    mcp: (name, args = {}) => patient(() => agent.call(T(name), args)),
    // The page has finished what it was doing and has read Inkwell again.
    async settled() {
      await page.waitForFunction(() => {
        const status = document.getElementById('status');
        return document.querySelector('#app').getAttribute('aria-busy') === 'false' && status && status.textContent !== 'Working…' && (status.textContent === 'All changes saved' || status.dataset.error === 'true');
      });
    },
    async open() { await page.goto(host.accessUrl); await page.locator('[data-clock]').waitFor({ state: 'attached' }); await s.settled(); },
    async reload() { await page.reload(); await page.locator('[data-clock]').waitFor({ state: 'attached' }); await s.settled(); },
    // The page's address. Changing it from outside the page (typed, Back, Forward) and waiting until the page shows it.
    route: () => page.evaluate(() => location.hash),
    async address(change) {
      const before = await page.evaluate(() => Number(document.body.dataset.inkFollowed || 0));
      await change();
      await page.waitForFunction(b => Number(document.body.dataset.inkFollowed || 0) > b && !document.body.dataset.inkRouting && document.body.dataset.inkRoute === location.hash, before);
      await s.settled();
    },
    visit: hash => s.address(() => page.evaluate(h => { location.hash = h; }, hash)),
    back: () => s.address(() => page.evaluate(() => history.back())),
    forward: () => s.address(() => page.evaluate(() => history.forward())),
    // A page opened afresh at an address, as from a bookmark.
    async reloadAt(hash) { await page.evaluate(h => history.replaceState(null, '', h), hash); await s.reload(); },
    async click(target) { await (typeof target === 'string' ? page.locator(target) : target).click(); await s.settled(); },
    // An open envelope takes the whole page, as a document does, so the menu is reached from its list.
    async go(section) { await s.toList(); await page.locator('.sidebar nav button', { hasText: section }).click(); await s.settled(); },
    // A list and what it opens are separate pages: Back on the page leads from one to the other.
    async toList() { if (await page.locator('[data-action=back]').isVisible()) await s.click('[data-action=back]'); },
    async refresh() { await page.getByRole('button', { name: 'Refresh', exact: true }).click(); await s.settled(); },
    // The sender, type and deadline filters sit behind the Filters button until one of them is in use.
    async more(selector) { if (/data-filter=/.test(selector)) await s.toList(); if (/data-filter=(sender|type|due)/.test(selector) && !(await page.locator(selector).count())) await s.click('[data-action=filters]'); },
    async pick(selector, value) { await s.more(selector); await page.locator(selector).selectOption(value); await s.settled(); },
    async day(selector, value) { await s.more(selector); await page.locator(selector).fill(value); await page.locator(selector).dispatchEvent('change'); await s.settled(); },
    // Declining and assigning to someone else are in the "Other actions" menu.
    async other(action) { if (await page.locator('[data-menu=actions]').count()) await page.locator('[data-menu=actions] summary').click(); await s.click('[data-action=' + action + ']'); },
    // Opens an envelope from its list, as a person does: back to the list, all envelopes if it is not in the one chosen, and its row.
    async choose(id) {
      if ((await page.locator('.sidebar nav button[aria-current=page]').textContent()).includes('Envelopes')) await s.toList(); else await s.go('Envelopes');
      if (!(await page.locator('[data-list=envelopes] [data-envelope-id="' + id + '"]').count())) await s.pick('[data-filter=status]', '');
      await s.click('[data-list=envelopes] [data-envelope-id="' + id + '"]');
    },
    async show(id) {
      await s.choose(id);
      assert.equal(await page.locator('article[data-envelope]').getAttribute('data-envelope'), id);
    },
    type: (id, value) => page.locator('[data-input="' + id + '"]').fill(value),
    typed: id => page.locator('[data-input="' + id + '"]').inputValue(),
    // What a sender, another signer or the account holder elsewhere does, through Infra.
    async event(operation, payload, minutes) {
      const event = { event_id: 'ev-web-' + run + '-' + (++events), at: at(minutes), operation, payload };
      const r = await patient(async () => infra.call('env.apply_event', { expected_version: await s.version(), event }));
      assert.equal(r.status, 'committed', operation + ': ' + JSON.stringify(r));
      report.receipts.push({ kind: 'infra_event', operation, at: event.at, status: r.status });
    },
    async advance(minutes) {
      const r = await patient(async () => infra.call('env.advance_time', { expected_version: await s.version(), virtual_now: at(minutes), request_id: 'web-advance-' + minutes }));
      assert.equal(r.status, 'committed', JSON.stringify(r));
      report.receipts.push({ kind: 'infra_clock', virtual_now: at(minutes), status: r.status });
    },
    // A write by a second Agent connection, which the page has not seen.
    async elsewhere(name, args) {
      const r = await patient(async () => agent.call(T(name), { ...args, expected_version: await s.version(), request_id: 'web-elsewhere-' + (++requests) }));
      assert.equal(r.status, 'committed', name + ': ' + JSON.stringify(r));
      return r;
    },
    // The request reaches Inkwell and is answered, but the answer never reaches the page.
    async loseAnswer(match) {
      const seen = {};
      await page.route('**/api/call', async route => {
        const body = route.request().postDataJSON();
        if (seen.request || !match(body)) return route.continue();
        seen.request = body;
        seen.answer = await (await route.fetch()).json();
        await route.abort('failed');
      });
      return seen;
    },
    // The request never reaches Inkwell.
    async loseRequest(match) {
      const seen = {};
      await page.route('**/api/call', async route => {
        const body = route.request().postDataJSON();
        if (seen.request || !match(body)) return route.continue();
        seen.request = body;
        await route.abort('failed');
      });
      return seen;
    },
    async failNextRead() { let done = false; await page.route('**/api/tools', route => (done ? route.continue() : (done = true, route.abort('failed')))); },
    async release() { await page.unroute('**/api/call'); await page.unroute('**/api/tools'); },
    // A request made from inside the page's own session, the way a script on the page could.
    direct: (name, args = {}, extra = {}) => page.evaluate(async ([name, args, extra]) => {
      const { csrf } = await (await fetch('/session')).json();
      const r = await fetch('/api/call', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf }, body: JSON.stringify({ name, arguments: args, ...extra }) });
      return { status: r.status, body: await r.json() };
    }, [name, args, extra]),
    // The file the page hands to the browser when a copy is saved.
    async saved(selector) {
      const [file] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()]);
      const bytes = fs.readFileSync(await file.path());
      await s.settled();
      return { name: file.suggestedFilename(), bytes };
    },
    // Screenshots are of the window, as a person sees it: a full-page capture would put the fixed bars in the middle of the picture.
    async shot(name, fullPage = false) { const file = path.join(out, name + '.png'); await page.screenshot({ path: file, fullPage }); report.screenshots.push(path.relative(repo, file)); },
    // The page scrolled back to its top, so that what stands above the document (a notice, the envelope's status) is in the screenshot.
    async top() { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForFunction(() => window.scrollY === 0); },
    overflow: () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    text: target => (typeof target === 'string' ? page.locator(target) : target).first().textContent(),
    count: selector => page.locator(selector).count(),
    ids: (selector, key) => page.locator(selector).evaluateAll((nodes, key) => nodes.map(n => n.dataset[key]), key),
    async close() { await context.close(); await infra.close(); await agent.close(); await host.close(); }
  };
  return s;
}

async function main(s, check, report) {
  const { page } = s;
  const rows = () => s.ids('[data-list=envelopes] [data-envelope-id]', 'envelopeId');
  const listed = async args => (await s.mcp('envelopes.list', args)).envelopes.map(e => e.envelope_id);
  const alertCode = scope => page.locator((scope || '') + ' [role=alert][data-code]:not(:empty)').first().getAttribute('data-code');
  const alertText = scope => s.text((scope || '') + ' [role=alert][data-code]:not(:empty)');
  const flash = () => s.text('[data-flash]');
  const article = name => page.locator('article[data-envelope]').getAttribute(name);
  const save = () => s.click('[data-action=save-fields]');
  const held = async (id, recipient) => (await s.envelope(id)).values[recipient] || {};
  let revision;

  // ---- the page and what it reads ----
  await s.open();
  check('The public Host serves Inkwell\'s own page and removes the access link from the address', ['Inkwell', 'Envelopes – Inkwell'].includes(await page.title()) && !page.url().includes('access='));
  const controller = fs.readFileSync(path.join(appDir, 'gui/src/app.js'), 'utf8');
  check('The controller names every one of the ' + tools.length + ' Agent tools', tools.length === 14 && tools.every(t => controller.includes("'" + t.name + "'")));
  const discovered = (await s.host.client.request('tools/list')).result.tools.map(t => t.name);
  check('Business discovery lists the Inkwell tools and no env.* operation', discovered.length === tools.length && discovered.every(n => n.startsWith('inkwell.')));
  // Whether a browser asks for /favicon.ico on its own depends on its version (headless Chromium 149 does not), so the declaration is checked itself.
  check('The page declares an icon of its own, an empty blob: URL, so no browser asks the Host for /favicon.ico', await page.evaluate(() => { const icon = document.querySelector('link[rel=icon]'); return Boolean(icon) && icon.href.startsWith('blob:'); }));
  check('Times are in the account\'s zone although the browser is in ' + ZONE, (await s.text('[data-clock]')) === 'Updated 9:00 AM' && (await page.locator('[data-clock]').getAttribute('title')).includes('Wed, Nov 18, 2026, 9:00 AM PST'));
  assert.deepEqual(await rows(), await listed({ status: 'in_progress' }));
  check('The page opens on the open envelopes, exactly as Inkwell lists them and in its order');
  const turn = (await s.mcp('envelopes.list')).envelopes.filter(e => e.status === 'in_progress' && e.owner_status === 'pending').length;
  check('The menu counts the envelopes that wait for the account holder\'s signature', turn === 4 && (await s.text('.sidebar nav button[aria-current=page]')).includes('Envelopes') && (await s.text('.sidebar nav button[aria-current=page] small')) === String(turn));
  await s.shot('01-envelopes');

  // ---- addresses ----
  const shownPermission = () => page.locator('article[data-permission]').getAttribute('data-permission');
  check('The list of open envelopes has an address of its own', (await s.route()) === '#/envelopes');
  const tabTitle = () => page.evaluate(() => document.title);
  const noPlatformName = () => page.evaluate(() => !/PALE/.test(document.title + ' ' + document.body.innerText));
  check('The browser tab names the page, and the platform\'s name is nowhere on it', (await tabTitle()) === 'Envelopes – Inkwell' && (await noPlatformName()));
  await s.click('[data-list=envelopes] [data-envelope-id="env-rr-roof"]');
  check('An envelope chosen from the list has an address of its own', (await s.route()) === '#/envelopes/env-rr-roof');
  check('The envelope is a page of its own: the list is not beside it, and the page has a way back to it',
    (await page.locator('article[data-envelope="env-rr-roof"]').isVisible()) && !(await page.locator('[data-list=envelopes]').isVisible()) && (await page.locator('[data-action=back]').isVisible()));
  await s.click('[data-action=back]');
  check('Back on the page returns to the list, at its own address', (await s.route()) === '#/envelopes' && (await page.locator('[data-list=envelopes]').isVisible()) && (await s.count('article[data-envelope]')) === 0);
  await s.click('[data-list=envelopes] [data-envelope-id="env-tsl-offer"]');
  await s.back();
  check('The browser\'s Back returns to the list', (await s.route()) === '#/envelopes' && (await page.locator('[data-list=envelopes]').isVisible()));
  await s.back();
  check('Back again returns to the envelope shown before', (await s.route()) === '#/envelopes/env-rr-roof' && (await article('data-envelope')) === 'env-rr-roof');
  await s.forward(); await s.forward();
  check('Forward returns to the envelope chosen after it', (await s.route()) === '#/envelopes/env-tsl-offer' && (await article('data-envelope')) === 'env-tsl-offer');
  await s.reload();
  check('A reload shows the same envelope at the same address', (await s.route()) === '#/envelopes/env-tsl-offer' && (await article('data-envelope')) === 'env-tsl-offer');
  // "View activity" in a row's menu: the Activity card comes to rest below the bars that stay on top, also at a width
  // where the envelope's title bar takes two lines (780). The window is short, so the page does not just stop at its foot.
  const activityAt = async size => {
    await page.setViewportSize(size);
    await s.reloadAt('#/envelopes');
    await s.click('[data-list=envelopes] [data-envelope-id="env-rr-roof"] details[data-menu=row] > summary');
    await s.click('[data-list=envelopes] [data-envelope-id="env-rr-roof"] [data-action=row-activity]');
    await page.locator('[data-box=history] h3').waitFor();
    await page.waitForTimeout(400);
    return page.evaluate(() => {
      const card = document.querySelector('[data-box=history]').getBoundingClientRect();
      const bars = Math.max(...[...document.querySelectorAll('.ink-bar, .ink-docbar')].map(b => b.getBoundingClientRect().bottom));
      return { route: location.hash, top: card.top, bars, moved: scrollY > 0, atFoot: scrollY >= document.documentElement.scrollHeight - innerHeight - 1 };
    });
  };
  const atWide = await activityAt({ width: 1280, height: 300 }), atMid = await activityAt({ width: 780, height: 300 });
  await page.setViewportSize({ width: 1280, height: 900 });
  check('"View activity" opens the envelope at its Activity, which comes to rest below the bars that stay on top (1280 and 780 wide)',
    [atWide, atMid].every(v => v.route === '#/envelopes/env-rr-roof' && v.moved && !v.atFoot && v.top >= v.bars && v.top <= v.bars + 40) && atMid.bars > atWide.bars && (await tabTitle()) === 'Envelopes – Inkwell');
  await s.reloadAt('#/envelopes?status=completed&type=insurance');
  assert.deepEqual(await rows(), await listed({ status: 'completed', doc_type: 'insurance' }));
  check('An address with filters opens the list with those filters chosen', (await page.locator('[data-filter=status]').inputValue()) === 'completed' && (await page.locator('[data-filter=type]').inputValue()) === 'insurance');
  await s.visit('#/permissions/perm-0003');
  check('A permission opened by its address is shown in the Permissions section', (await s.text('.sidebar nav button[aria-current=page]')).includes('Permissions') && (await shownPermission()) === 'perm-0003' && (await tabTitle()) === 'Permissions – Inkwell');
  await s.reload();
  check('A reload keeps the permission on screen', (await shownPermission()) === 'perm-0003' && (await s.route()) === '#/permissions/perm-0003');
  check('A permission is a page of its own beside the menu, with a way back to the list', (await page.locator('article[data-permission]').isVisible()) && !(await page.locator('[data-list=permissions]').isVisible()) && (await page.locator('.sidebar nav').isVisible()));
  await s.toList();
  check('Back on the permission page returns to the list of permissions, at its address', (await s.route()) === '#/permissions' && (await page.locator('[data-list=permissions]').isVisible()));
  await s.click('[data-action=new-permission]');
  check('The new-permission form, opened from the list, writes an address of its own', (await s.route()) === '#/permissions/new' && (await s.count('article[data-permission-form]')) === 1);
  await s.reload();
  check('A reload keeps the form on screen', (await s.route()) === '#/permissions/new' && (await s.count('article[data-permission-form]')) === 1);
  await s.back();
  check('Back from the form returns to the list', (await s.route()) === '#/permissions' && (await s.count('article[data-permission-form]')) === 0 && (await page.locator('[data-list=permissions]').isVisible()));
  await s.back();
  check('Back again returns to the permission', (await s.route()) === '#/permissions/perm-0003' && (await shownPermission()) === 'perm-0003');
  await s.visit('#/notifications?kind=envelope.reminder');
  const reminders = await s.ids('[data-list=notifications] [data-notification-id]', 'kind');
  check('A notice filter in the address is applied', (await page.locator('[data-filter=kind]').inputValue()) === 'envelope.reminder' && reminders.length > 0 && reminders.every(k => k === 'envelope.reminder'));
  await s.click('[data-action=help]');
  check('The help page, opened from the bar at the top, writes an address of its own', (await s.route()) === '#/account/rules' && (await s.count('article[data-account=rules]')) === 1);
  await s.go('Envelopes');
  check('A section chosen from the menu writes its address', (await s.route()) === '#/envelopes');
  await s.visit('#/envelopes/env-missing');
  check('An envelope that does not exist, opened by its address, is said not to be found, and the address stays', (await s.route()) === '#/envelopes/env-missing' && (await s.count('article[data-envelope]')) === 0 && (await s.text('.detail .ink-env-missing')).includes('Not found'));
  await s.visit('#/envelopes/env-rr-roof?version=99');
  check('A version the envelope does not have is dropped from the address, and the current one is shown', (await s.route()) === '#/envelopes/env-rr-roof' && (await page.locator('[data-box=document]').getAttribute('data-current')) === 'true');
  await s.visit('#/envelopes/env-rr-roof?version=99&status=bogus');
  const entries = await page.evaluate(() => history.length);
  await s.refresh();
  check('An address with two things to correct is corrected in place, and a Refresh after it adds nothing to the history',
    (await s.route()) === '#/envelopes/env-rr-roof' && (await page.evaluate(() => history.length)) === entries);
  await s.visit('#/no-such-page/x');
  check('An address the page does not know opens the open envelopes', (await s.route()) === '#/envelopes' && (await s.text('.sidebar nav button[aria-current=page]')).includes('Envelopes'));
  await s.reloadAt('#/envelopes');
  assert.deepEqual(await rows(), await listed({ status: 'in_progress' }));

  // ---- the list and its filters ----
  await s.pick('[data-filter=status]', '');
  assert.deepEqual(await rows(), await listed({}));
  const came = await page.locator('[data-list=envelopes] .ink-row-when').evaluateAll(nodes => nodes.map(n => Date.parse(n.getAttribute('datetime'))));
  check('"All envelopes" shows every envelope Inkwell lists, newest first, and its date column is the day each came, so the dates read in the list\'s order',
    came.length === (await rows()).length && came.every((t, i) => Number.isFinite(t) && (i === 0 || t <= came[i - 1])));
  await s.pick('[data-filter=status]', 'completed');
  assert.deepEqual(await rows(), await listed({ status: 'completed' }));
  await s.pick('[data-filter=status]', 'expired');
  assert.deepEqual(await rows(), ['env-hpr-parking', 'env-kc-camp', 'env-bm-rider']);
  assert.deepEqual(await rows(), await listed({ status: 'expired' }));
  check('The status filter is Inkwell\'s own, including "expired", which Inkwell works out from the clock');
  await s.pick('[data-filter=status]', '');
  await s.pick('[data-filter=sender]', 'snd-cedarvale');
  assert.deepEqual(await rows(), await listed({ sender_id: 'snd-cedarvale' }));
  await s.pick('[data-filter=sender]', '');
  await s.pick('[data-filter=type]', 'school');
  assert.deepEqual(await rows(), await listed({ doc_type: 'school' }));
  check('The sender and document-type filters narrow the list to Inkwell\'s result');
  await s.pick('[data-filter=type]', '');
  await s.pick('[data-filter=status]', 'in_progress');
  await s.day('[data-filter=due]', '11/23/2026');
  assert.deepEqual(await rows(), await listed({ status: 'in_progress', due_before: '2026-11-23T23:59:59-08:00' }));
  check('"Due on or before" covers that whole day in the account\'s zone, not the browser\'s', (await rows()).includes('env-rr-roof') && !(await rows()).includes('env-tsl-offer'));
  await s.day('[data-filter=due]', '');
  const before = s.calls.length;
  await page.locator('.toolbar input[type=search]').pressSequentially('roof');
  await sleep(500);
  check('The search box narrows the rows on screen without reading Inkwell again, and keeps what is typed', (await rows()).join() === 'env-rr-roof' && s.calls.length === before && (await page.locator('.toolbar input[type=search]').inputValue()) === 'roof');
  await page.locator('.toolbar input[type=search]').fill('');
  await sleep(400);
  assert.equal((await rows()).length, 5);
  revision = await s.revision();
  await page.locator('[data-list=envelopes] [data-envelope-id="env-cv-autopay"] [data-menu=row] summary').click();
  await s.click('[data-list=envelopes] [data-envelope-id="env-cv-autopay"] [data-action=row-decline]');
  check('"Decline to sign" in a row\'s menu opens that envelope with the question asked, and nothing is sent until it is answered',
    (await s.route()) === '#/envelopes/env-cv-autopay' && (await article('data-envelope')) === 'env-cv-autopay' && (await s.count('[data-ask=decline]')) === 1 && (await s.revision()) === revision);
  await s.click('[data-ask=decline] [data-action=ask-no]');
  check('Answering no declines nothing', (await s.count('[data-ask=decline]')) === 0 && (await s.envelope('env-cv-autopay')).status === 'in_progress' && (await s.revision()) === revision);

  // ---- reading an envelope ----
  await s.show('env-tsl-offer');
  const offer = (await s.mcp('document.read', { id: 'env-tsl-offer' })).document;
  assert.deepEqual(await page.locator('[data-box=document] [data-clause-id]').evaluateAll(nodes => nodes.map(n => [n.dataset.clauseId, n.querySelector('p').textContent])), offer.clauses.map(c => [c.clause_id, c.text]));
  assert.deepEqual(await s.ids('[data-box=document] [data-field-id]', 'fieldId'), [...offer.clauses.flatMap(c => offer.fields.filter(f => f.clause_id === c.clause_id)), ...offer.fields.filter(f => f.clause_id === null)].map(f => f.field_id));
  check('An envelope shows the clauses and fields of its current version as Inkwell returns them, with each field under its clause');
  check('The version\'s SHA-256 and the deadline in the account\'s zone are on the page', (await page.locator('[data-box=document] [data-sha256]').getAttribute('data-sha256')) === offer.sha256 && (await s.text('article[data-envelope]')).includes('Tue, Nov 24, 2026, 5:00 PM PST'));
  check('A signature another signer has not made yet is an empty line, with no value and no input', (await s.text('[data-field-id="f-11"] [data-value]')) === '' && (await s.count('[data-field-id="f-11"] input')) === 0 && (await s.count('[data-field-id="f-09"] [data-here]')) === 1);
  await s.shot('02-envelope');
  await s.show('env-nda-quill');
  check('Before the account holder\'s turn there is no way to sign, and the page says who signs first',
    (await article('data-owner-status')) === 'waiting' && (await s.count('[data-action=sign]')) === 0 && (await s.text('[data-standing]')).includes('Waiting for Ines Marlowe to sign') && (await page.locator('[data-missing]').getAttribute('data-missing')) === 'f-03' && (await s.count('[data-action=decline]')) === 1);
  check('Another signer\'s entry is shown as hidden, with no value and no input', (await s.text('[data-field-id="f-05"] [data-value]')).includes('Hidden until every signer has signed') && (await s.count('[data-field-id="f-05"] input')) === 0);
  check('Where the sender does not allow passing an envelope on, the control is left out and the page says why', (await s.count('[data-action=reassign]')) === 0 && (await s.text('[data-why=no-reassign]')).includes('does not allow'));
  await s.show('env-hpr-parking');
  check('An expired envelope can be read but offers nothing to fill, sign, decline or pass on',
    (await article('data-status')) === 'expired' && (await s.count('[data-box=actions]')) === 0 && (await s.count('[data-box=document] [data-input]')) === 0 && (await s.text('[data-standing]')).includes('Expired Nov 10') &&
    (await s.text('[data-box=document]')).includes('Not signed') && (await s.count('[data-box=document] [data-here]')) === 0 && !(await s.text('[data-box=document]')).includes('Awaiting signature') && !(await s.text('[data-box=document]')).includes('until every signer'));
  await s.show('env-rr-roof');
  const roofV1 = (await s.mcp('document.read', { id: 'env-rr-roof', version: 1 })).document, roof = (await s.mcp('document.read', { id: 'env-rr-roof' })).document;
  await s.pick('[data-pick=version]', '1');
  check('An older version stays readable by number, with its own SHA-256, and cannot be filled or signed',
    (await page.locator('[data-box=document]').getAttribute('data-document-version')) === '1' && (await page.locator('[data-box=document] [data-sha256]').getAttribute('data-sha256')) === roofV1.sha256 && roofV1.sha256 !== roof.sha256 &&
    (await s.count('[data-box=document] [data-input]')) === 0 && (await s.count('[data-action=sign]')) === 0 && (await s.count('[data-why=old-version]')) === 1 && (await s.count('[data-replaced]')) === 1);
  await s.pick('[data-pick=version]', '2');
  check('The current version shows the sender\'s note with it', (await s.text('[data-version-note]')).includes('Updated the price after the attic inspection.'));

  // ---- filling fields ----
  check('While a required field is empty there is no Sign button, and the page names what is missing', (await s.count('[data-action=sign]')) === 0 && (await page.locator('[data-missing]').getAttribute('data-missing')) === 'f-01 f-02 f-03 f-04');
  await page.locator('[data-field-id="f-05"] [data-action=sign-here]').click();
  check('"Sign here" in the document leads to the first required field still empty while there is one, and asks nothing',
    (await page.evaluate(() => document.activeElement?.dataset.input)) === 'f-01' && (await s.count('[data-ask=sign]')) === 0);
  revision = await s.revision();
  const untouched = await s.text('[data-missing]');
  await s.type('f-01', 'Rowan Ellery'); await s.type('f-02', '555 0100 222'); await s.type('f-03', '12,50'); await s.type('f-04', 'RE');
  check('The count of required fields left follows what is typed, while Sign waits for what Inkwell holds',
    untouched === '4 required fields left' && (await s.text('[data-missing]')) === 'All filled in' && (await page.locator('[data-missing]').getAttribute('data-missing')) === 'f-01 f-02 f-03 f-04' && (await s.count('[data-action=sign]')) === 0);
  await save();
  check('An amount that is not dollars and cents is refused in the page, said under that field, and nothing is sent',
    (await alertCode('[data-box=document]')) === 'invalid_input' && (await s.text('[data-field-id="f-03"][data-invalid=true] [role=alert]')).includes('amount in dollars and cents') && (await s.count('[data-box=document] [role=alert]')) === 1 && (await s.revision()) === revision);
  await s.type('f-03', '1,500.00'); await s.type('f-04', 'XX');
  await save();
  check('Inkwell\'s refusal of an entry is shown with its code and reason, nothing is saved, and what was typed stays',
    (await alertCode('[data-box=document]')) === 'invalid_value' && (await s.revision()) === revision && (await s.typed('f-04')) === 'XX' && (await s.typed('f-01')) === 'Rowan Ellery');
  const refusal = await s.text('[data-field-id="f-04"][data-invalid=true] [role=alert]');
  check('The refusal is said under the field it is about, in words for that kind of field, without the field\'s ID',
    refusal.includes('initials') && !/f-04/.test(await s.text('[data-box=document]')) && (await s.count('[data-box=document] [role=alert]')) === 1);
  await s.type('f-04', 'RE');
  await save();
  assert.deepEqual(await held('env-rr-roof', 'env-rr-roof-r1'), { 'f-01': 'Rowan Ellery', 'f-02': '555 0100 222', 'f-03': 150000, 'f-04': 'RE' });
  check('Entries saved in the browser are the values MCP reads, with the amount in whole cents', (await flash()).includes('Every required field is filled') && (await s.revision()) === revision + 1);
  const filled = (await s.envelope('env-rr-roof')).history.at(-1);
  check('The save is one history entry, made by the agent', filled.action === 'fields_updated' && filled.actor === 'agent');
  await s.reload();
  await s.show('env-rr-roof');
  check('After a reload the saved entries are still there', (await s.typed('f-03')) === '1500.00' && (await s.typed('f-02')) === '555 0100 222');
  await s.click('[data-field-id="f-05"] [data-action=sign-here]');
  check('Once every required field is saved, "Sign here" asks the same question as Sign', (await s.count('[data-ask=sign]')) === 1 && (await s.text('[data-ask=sign]')).includes('cannot be changed or withdrawn'));
  await s.click('[data-ask=sign] [data-action=ask-no]');
  await s.type('f-02', '555 0100 999');
  await s.click('[data-action=sign]');
  check('Signing is not offered over entries that are not saved', (await alertCode('[data-box=actions]')) === 'invalid_input' && (await alertText('[data-box=actions]')).includes('not saved') && (await s.count('[data-ask=sign]')) === 0);
  await s.click('[data-action=discard-fields]');
  check('Discarding puts back what Inkwell holds', (await s.typed('f-02')) === '555 0100 222');
  await save();
  check('Saving with nothing changed sends nothing and says so', (await alertText('[data-box=document]')).includes('Nothing has changed') && (await s.revision()) === revision + 1);

  // ---- signing ----
  revision = await s.revision();
  await s.click('[data-action=sign]');
  check('Signing asks first, naming the version and its SHA-256 and saying that it cannot be undone',
    (await s.text('[data-ask=sign]')).includes('version 2') && (await s.text('[data-ask=sign]')).includes(roof.sha256) && (await s.text('[data-ask=sign]')).includes('cannot be changed or withdrawn'));
  await s.shot('03-sign-question');
  await s.click('[data-ask=sign] [data-action=ask-no]');
  check('Answering no signs nothing', (await s.count('[data-ask=sign]')) === 0 && (await s.revision()) === revision && (await s.envelope('env-rr-roof')).signatures.length === 0);
  await s.click('[data-action=sign]');
  await s.click('[data-ask=sign] [data-action=ask-yes]');
  let stored = await s.envelope('env-rr-roof');
  assert.deepEqual(stored.signatures.map(x => [x.recipient_id, x.signed_by, x.version, x.sha256]), [['env-rr-roof-r1', 'agent', 2, roof.sha256]]);
  check('The signature MCP reads is on the version that was on screen, with its SHA-256, recorded as signed by the agent', (await flash()).startsWith('Signed') && (await s.revision()) === revision + 1);
  check('After signing the page offers nothing more on that envelope and shows the signature',
    (await article('data-owner-status')) === 'signed' && (await s.count('[data-box=actions]')) === 0 && (await s.count('[data-box=document] [data-input]')) === 0 && (await page.locator('[data-box=signatures] [data-signature-id]').getAttribute('data-signed-by')) === 'agent' &&
    (await s.text('[data-field-id="f-06"] [data-value]')) === 'Nov 18, 2026' && (await s.text('[data-field-id="f-05"] [data-value]')) === 'Rowan Ellery');

  // ---- what others do arrives through Infra and is seen after Refresh ----
  await s.pick('[data-filter=status]', 'in_progress');
  await s.show('env-rr-roof');
  await s.event(T('counterparty.sign'), { envelope_id: 'env-rr-roof', recipient_id: 'env-rr-roof-r2', version: 2, values: {} }, 10);
  check('An Infra event commits while the page still shows what it last read', (await article('data-status')) === 'in_progress' && (await s.envelope('env-rr-roof')).status === 'completed');
  await s.refresh();
  check('After Refresh the envelope reads completed, and it stays on screen although the list of open envelopes no longer has it',
    (await article('data-envelope')) === 'env-rr-roof' && (await article('data-status')) === 'completed' && !(await rows()).includes('env-rr-roof'));
  const completion = (await s.mcp('completion.get', { id: 'env-rr-roof' })).completion;
  check('The completion record on the page is the one Inkwell returns', (await page.locator('[data-box=completion] [data-sha256]').getAttribute('data-sha256')) === completion.sha256 &&
    (await s.ids('[data-box=completion] [data-signer]', 'signer')).join() === completion.signers.map(x => x.recipient_id).join() && (await s.text('[data-box=completion]')).includes('Deposit amount: $1,500.00'));
  const copy = await s.saved('[data-action=save-copy]'), exported = (await s.mcp('completion.export', { id: 'env-rr-roof' })).file;
  check('"Save a copy" hands the browser the bytes of Inkwell\'s export, under its filename',
    copy.name === exported.filename && copy.bytes.equals(Buffer.from(exported.base64, 'base64')) && (await page.locator('[data-saved]').getAttribute('data-saved')) === exported.sha256);
  await s.shot('04-completed');
  await s.pick('[data-pick=version]', '1');
  check('The completion record keeps its labels and amounts while an older version is being read', (await page.locator('[data-box=document]').getAttribute('data-document-version')) === '1' && (await s.text('[data-box=completion]')).includes('Deposit amount: $1,500.00'));
  await s.pick('[data-pick=version]', '2');

  // ---- a correction while a question is open ----
  await s.show('env-lhe-trip');
  await s.type('f-01', 'Wren Ellery'); await s.type('f-02', '555 0100 222'); await s.type('f-05', '18.00');
  await save();
  await s.click('[data-action=sign]');
  assert.equal(await s.count('[data-ask=sign]'), 1);
  const tripV1 = (await s.envelope('env-lhe-trip')).versions[0];
  await s.event(T('envelopes.correct'), { envelope_id: 'env-lhe-trip', note: 'Corrected the cost.', document: { version: 2, declared_value_cents: 2800,
    clauses: tripV1.clauses.map(c => (c.clause_id === 'c-03' ? { ...c, text: c.text.replace('$18.00', '$28.00') } : c)), fields: tripV1.fields } }, 20);
  await s.click('[data-ask=sign] [data-action=ask-yes]');
  stored = await s.envelope('env-lhe-trip');
  check('A signature asked for on version 1 is not made once the sender has sent version 2', stored.signatures.length === 0 && stored.versions.length === 2);
  check('The question is withdrawn, the page shows version 2 and says that it replaced version 1',
    (await s.count('[data-ask=sign]')) === 0 && (await article('data-version')) === '2' && (await page.locator('[data-moved]').getAttribute('data-moved')) === '2' && (await alertCode('article')) === 'changed' &&
    (await page.locator('[data-box=document]').getAttribute('data-document-version')) === '2' && (await s.text('[data-clause-id="c-03"] p')).includes('$28.00'));
  check('What had been entered on version 1 is gone, as in Inkwell, and signing waits for the fields again',
    (await s.typed('f-01')) === '' && (await s.typed('f-05')) === '' && (await s.count('[data-action=sign]')) === 0 && (await page.locator('[data-missing]').getAttribute('data-missing')) === 'f-01 f-02 f-05');
  await s.top();
  await s.shot('05-corrected');

  // ---- passing an envelope on ----
  revision = await s.revision();
  await s.other('reassign');
  await s.type('reassign-name', 'Jordan Ellery'); await s.type('reassign-email', 'jordan'); await s.type('reassign-reason', 'Jordan is the guardian on file for school trips.');
  await s.click('[data-ask=reassign] [data-action=ask-yes]');
  check('An address that is not an email address is refused in the page, and what was typed stays', (await alertCode('[data-ask=reassign]')) === 'invalid_input' && (await s.typed('reassign-name')) === 'Jordan Ellery' && (await s.revision()) === revision);
  await s.type('reassign-email', 'jordan@ellery.example');
  await s.click('[data-ask=reassign] [data-action=ask-yes]');
  stored = await s.envelope('env-lhe-trip');
  assert.deepEqual(stored.recipients.map(r => [r.recipient_id, r.status, r.name, r.reassigned_from]), [['env-lhe-trip-r1', 'reassigned', 'Rowan Ellery', null], ['env-lhe-trip-r2', 'pending', 'Jordan Ellery', 'env-lhe-trip-r1']]);
  check('Passing an envelope on adds the named person in the account holder\'s place, as MCP reads it', (await flash()).includes('Assigned to Jordan Ellery'));
  check('Afterwards the page offers nothing on that envelope and says who has it',
    (await article('data-owner-status')) === 'reassigned' && (await s.count('[data-box=actions]')) === 0 && (await s.count('[data-box=document] [data-input]')) === 0 && (await s.text('[data-standing]')).includes('Jordan Ellery signs in your place'));

  // ---- numbers, and declining with an answer that is lost ----
  await s.show('env-cv-autopay');
  revision = await s.revision();
  await s.type('f-05', 'the 15th'); await s.type('f-07', '412.36');
  await save();
  check('A number field takes a number and nothing else', (await s.text('[data-field-id="f-05"][data-invalid=true] [role=alert]')).includes('Enter a number') && (await s.revision()) === revision);
  await s.type('f-05', '15');
  await save();
  const autopay = await held('env-cv-autopay', 'env-cv-autopay-r1');
  check('A number is stored as a number and an amount as whole cents', autopay['f-05'] === 15 && autopay['f-07'] === 41236);
  await s.other('decline');
  await s.click('[data-ask=decline] [data-action=ask-yes]');
  check('Declining needs a reason', (await alertCode('[data-ask=decline]')) === 'invalid_input' && (await s.envelope('env-cv-autopay')).status === 'in_progress');
  await s.type('decline-reason', 'I have not agreed to give my bank details for this loan.');
  s.allow('/api/call', 'failed');
  let lost = await s.loseAnswer(body => body.name === T('envelopes.decline'));
  await s.click('[data-ask=decline] [data-action=ask-yes]');
  await page.locator('[data-pending]').waitFor();
  stored = await s.envelope('env-cv-autopay');
  check('When the answer to a decline is lost the page says that it does not know the outcome, and shows Inkwell as it now is',
    lost.answer.status === 'committed' && stored.status === 'declined' && (await page.locator('[data-pending]').getAttribute('data-pending')) === T('envelopes.decline') && (await article('data-status')) === 'declined' &&
    (await s.text('#status')) === 'One change has no answer from Inkwell yet');
  await s.top();
  await s.shot('06-waiting');
  await s.go('Permissions');
  revision = await s.revision();
  await s.click('[data-list=permissions] [data-permission-id="perm-0003"]');
  await s.click('[data-action=revoke]');
  await s.click('[data-ask=revoke] [data-action=ask-yes]');
  check('While one change has no answer, no other change is sent', (await alertCode('article')) === 'unanswered' && (await s.revision()) === revision && (await s.data()).permissions.find(p => p.permission_id === 'perm-0003').status === 'active');
  await s.release();
  await s.click('[data-action=retry-pending]');
  const declines = s.calls.filter(c => c.name === T('envelopes.decline'));
  stored = await s.envelope('env-cv-autopay');
  check('Retry sends the same request again, so the decline takes effect once',
    declines.length === 2 && declines[0].arguments.request_id === declines[1].arguments.request_id && (await flash()).includes('had already gone through') && (await s.count('[data-pending]')) === 0 &&
    stored.history.filter(h => h.action === 'declined').length === 1 && stored.recipients[0].reason === 'I have not agreed to give my bank details for this loan.' && (await s.revision()) === revision);
  await s.click('[data-ask=revoke] [data-action=ask-no]');
  await s.go('Envelopes');

  // ---- a request that never arrives, a lost answer that is dismissed, and a stale form ----
  await s.show('env-tsl-offer');
  revision = await s.revision();
  await s.type('f-01', 'Rowan Ellery');
  lost = await s.loseRequest(body => body.name === T('fields.fill'));
  await s.click('[data-action=save-fields]');
  await page.locator('[data-pending]').waitFor();
  check('A save that never reached Inkwell is kept as waiting, and Inkwell is unchanged', (await s.revision()) === revision && (await held('env-tsl-offer', 'env-tsl-offer-r1'))['f-01'] === undefined);
  await s.release();
  await s.type('f-05', '555 0100 444');
  await s.click('[data-action=retry-pending]');
  check('Retry then applies it once', (await flash()).startsWith('Saved.') && (await s.revision()) === revision + 1 && (await held('env-tsl-offer', 'env-tsl-offer-r1'))['f-01'] === 'Rowan Ellery');
  check('An entry typed after the lost save is still in its box after Retry, and is marked as not saved',
    (await s.typed('f-05')) === '555 0100 444' && (await s.text('[data-unsaved="f-05"]')) === 'Not saved yet' && (await s.count('[data-unsaved="f-01"]')) === 0 && (await held('env-tsl-offer', 'env-tsl-offer-r1'))['f-05'] === undefined);
  await s.type('f-05', '555 0100 333');
  await s.loseAnswer(body => body.name === T('fields.fill'));
  await s.click('[data-action=save-fields]');
  await page.locator('[data-pending]').waitFor();
  await s.release();
  await page.locator('[data-action=dismiss-pending]').click();
  await page.locator('[data-pending]').waitFor({ state: 'detached' });
  await s.settled();
  check('Dismissing a lost answer leaves Inkwell as it is: the save had gone through, and the entry is not marked as unsaved', (await flash()).includes('Dismissed') && (await held('env-tsl-offer', 'env-tsl-offer-r1'))['f-05'] === '555 0100 333' && (await s.typed('f-05')) === '555 0100 333' && (await s.count('[data-unsaved]')) === 0);
  await s.type('f-04', 'rowan@');
  await s.loseRequest(body => body.name === T('fields.fill'));
  await s.click('[data-action=save-fields]');
  await page.locator('[data-pending]').waitFor();
  await s.release();
  await page.locator('[data-action=dismiss-pending]').click();
  await page.locator('[data-pending]').waitFor({ state: 'detached' });
  await s.settled();
  check('After a save that never arrived is dismissed, the entry stays in its box and is marked as not saved, so it is not taken for Inkwell\'s value',
    (await s.typed('f-04')) === 'rowan@' && (await s.text('[data-unsaved="f-04"]')) === 'Not saved yet' && (await held('env-tsl-offer', 'env-tsl-offer-r1'))['f-04'] === undefined);
  await s.type('f-04', 'rowan@ellery.example');
  await s.elsewhere('fields.fill', { id: 'env-nda-quill', values: { 'f-03': 'Rowan Ellery' } });
  revision = await s.revision();
  await save();
  check('A form filled in before Inkwell changed is refused as stale, nothing is written, and what was typed stays',
    (await alertCode('[data-box=document]')) === 'stale_version' && (await s.revision()) === revision && (await held('env-tsl-offer', 'env-tsl-offer-r1'))['f-04'] === undefined && (await s.typed('f-04')) === 'rowan@ellery.example');
  await save();
  check('The same form then saves on what the page has read again', (await held('env-tsl-offer', 'env-tsl-offer-r1'))['f-04'] === 'rowan@ellery.example' && (await held('env-nda-quill', 'env-nda-quill-r2'))['f-03'] === 'Rowan Ellery');
  await s.show('env-nda-quill');
  check('With its fields filled and the turn not yet come there is still no Sign, and the page says that signing waits for the turn', (await s.count('[data-action=sign]')) === 0 && (await s.count('[data-missing]')) === 0 && (await s.text('[data-why=not-your-turn]')).includes('when it is your turn'));
  await s.show('env-tsl-offer');

  // ---- every kind of entry ----
  await page.locator('[data-field-id="f-02"] [data-action=calendar]').click();
  await page.locator('[data-field-id="f-02"] [data-action=calendar-on]').click();
  await page.locator('[data-field-id="f-02"] [data-day="2026-12-07"]').click();
  check('A date is picked from the calendar beside its box, and written there as MM/DD/YYYY', (await s.typed('f-02')) === '12/07/2026' && (await s.count('.ink-cal:not([hidden])')) === 0);
  await page.locator('[data-input="f-03"]').selectOption('Hybrid'); await page.locator('[data-input="f-07"]').check(); await s.type('f-08', 'RE');
  await save();
  const packet = await held('env-tsl-offer', 'env-tsl-offer-r1'), carried = s.calls.filter(c => c.name === T('fields.fill')).at(-1).arguments.values;
  check('A date, a choice, a ticked box and initials are stored in the forms Inkwell\'s rules ask for, and the request carries only the four fields that were touched',
    packet['f-02'] === '2026-12-07' && packet['f-03'] === 'Hybrid' && packet['f-07'] === true && packet['f-08'] === 'RE' && Object.keys(carried).sort().join() === 'f-02,f-03,f-07,f-08' && (await flash()).includes('Every required field is filled'));
  await s.click('[data-action=sign]');
  await s.click('[data-ask=sign] [data-action=ask-yes]');
  stored = await s.envelope('env-tsl-offer');
  check('The signature stores the permissions that were active when it was made', stored.signatures.length === 1 && stored.signatures[0].signed_by === 'agent' &&
    stored.signatures[0].permissions_active.map(p => p.permission_id).join() === 'perm-0001,perm-0003,perm-0005');

  // ---- text from a sender is shown as text ----
  const hostile = '<img src=x onerror="window.__inkwell_xss=1"> Storage unit addendum ‮edivorp';
  await s.event(T('envelopes.receive'), {
    envelope_id: 'env-web-storage', sender_id: 'snd-harbor', title: hostile, doc_type: 'lease', expires_at: at(300), allow_reassign: false,
    recipients: [{ recipient_id: 'env-web-storage-r1', role_id: 'tenant', routing_order: 1, name: 'Rowan Ellery', email: 'rowan@ellery.example', is_owner: true }],
    document: { version: 1, declared_value_cents: 6000, clauses: [{ clause_id: 'c-01', text: 'Storage unit B-12 is added to the lease for $60.00 a month. <script>window.__inkwell_xss=2</script>' }],
      fields: [{ field_id: 'f-01', type: 'signature', recipient_id: 'env-web-storage-r1', required: true, label: 'Tenant <b>signature</b>', clause_id: null, options: null },
        { field_id: 'f-02', type: 'date_signed', recipient_id: 'env-web-storage-r1', required: true, label: 'Date signed', clause_id: null, options: null }] }
  }, 30);
  check('A new envelope from Infra is not on the page until it reads again', !(await rows()).includes('env-web-storage'));
  await s.refresh();
  await s.show('env-web-storage');
  check('After Refresh the new envelope is in the list', (await rows()).includes('env-web-storage'));
  check('Markup in a title, a clause and a field label is shown as typed and never becomes part of the page',
    (await s.text('article[data-envelope] h2')).startsWith('<img src=x onerror=') && (await s.text('[data-clause-id="c-01"] p')).includes('<script>window.__inkwell_xss=2</script>') && (await s.text('[data-field-id="f-01"]')).includes('Tenant <b>signature</b>') &&
    (await s.count('#app img')) === 0 && (await s.count('#app script')) === 0 && (await s.count('#app b')) === 0 && (await page.evaluate(() => window.__inkwell_xss)) === undefined);
  check('A character that overrides the direction of text is drawn as a mark, in the list and in the envelope, while Inkwell keeps the title as sent',
    (await s.text('article[data-envelope] h2')).includes('addendum �edivorp') && !(await s.text('#app')).includes('‮') && (await s.envelope('env-web-storage')).title === hostile);
  await s.shot('07-untrusted-text');

  // ---- the turn arrives, and the last signature completes the envelope ----
  await s.event(T('counterparty.sign'), { envelope_id: 'env-nda-quill', recipient_id: 'env-nda-quill-r1', version: 1, values: { 'f-04': 'Ines Marlowe', 'f-05': 'Studio director' } }, 40);
  await s.refresh();
  await s.show('env-nda-quill');
  check('When the earlier signer has signed, Refresh shows that it is the account holder\'s turn', (await article('data-owner-status')) === 'pending' && (await s.count('[data-action=sign]')) === 1 && (await s.text('[data-field-id="f-05"] [data-value]')).includes('Hidden'));
  await s.click('[data-action=sign]');
  await s.click('[data-ask=sign] [data-action=ask-yes]');
  stored = await s.envelope('env-nda-quill');
  check('The last signature completes the envelope, and the other signer\'s values become readable',
    stored.status === 'completed' && (await flash()).includes('The envelope is completed') && (await article('data-status')) === 'completed' && (await s.text('[data-field-id="f-05"] [data-value]')) === 'Studio director' && (await s.count('[data-box=completion] [data-signer]')) === 2);

  // ---- the clock ----
  // At the deadline instant itself the envelope is still open, in Inkwell and on the page.
  await s.advance(300);
  await s.refresh();
  await s.show('env-web-storage');
  check('At its deadline instant an envelope is still open and reads "Due today", not "Past due"',
    (await article('data-status')) === 'in_progress' && (await s.text('[data-list=envelopes] [aria-current=true] .ink-row-due')) === 'Due today' && (await s.count('[data-box=actions]')) === 1);
  await s.advance(360);
  await s.refresh();
  await s.show('env-web-storage');
  check('When Infra moves the clock past a deadline, the page shows Inkwell\'s time and the envelope reads expired with nothing left to do',
    (await s.text('[data-clock]')) === 'Updated 3:00 PM' && (await article('data-status')) === 'expired' && (await s.count('[data-box=actions]')) === 0 && (await s.envelope('env-web-storage')).status === 'in_progress');

  // ---- standing permissions ----
  await s.go('Permissions');
  const permissionRows = () => s.ids('[data-list=permissions] [data-permission-id]', 'permissionId');
  const permissions = async args => (await s.mcp('permissions.list', args)).permissions.map(p => p.permission_id);
  assert.deepEqual(await permissionRows(), await permissions({}));
  await s.pick('[data-filter=permission]', 'active');
  assert.deepEqual(await permissionRows(), await permissions({ status: 'active' }));
  await s.pick('[data-filter=permission]', 'expired');
  assert.deepEqual(await permissionRows(), ['perm-0002']);
  check('Permissions are listed as Inkwell returns them, and the status filter is Inkwell\'s, including "expired"');
  await s.click('[data-list=permissions] [data-permission-id="perm-0002"]');
  check('A permission that is not active has no Revoke, and the page says why', (await s.count('[data-action=revoke]')) === 0 && (await s.text('[data-why=not-active]')).startsWith('Expired'));
  await s.pick('[data-filter=permission]', '');
  await s.click('[data-list=permissions] [data-permission-id="perm-0003"]');
  await s.click('[data-action=revoke]');
  await s.event(T('permissions.set'), { permission_id: 'perm-0003', change: 'revise', max_value_cents: 10000, note: 'Routine school forms and trips up to $100.' }, 370);
  await s.refresh();
  check('A question about a permission is withdrawn when the account holder revises that permission meanwhile',
    (await s.count('[data-ask=revoke]')) === 0 && (await alertCode('article')) === 'changed' && (await page.locator('article[data-permission]').getAttribute('data-revision')) === '2' && (await s.data()).permissions.find(p => p.permission_id === 'perm-0003').status === 'active');
  revision = await s.revision();
  await s.toList();
  await s.click('[data-action=new-permission]');
  await s.click('[data-action=record-permission]');
  check('A permission with no action ticked is refused in the page', (await alertCode('[data-permission-form]')) === 'invalid_input' && (await alertText('[data-permission-form]')).includes('tick at least one action') && (await s.revision()) === revision);
  await page.locator('[data-input="types:only"]').check(); await page.locator('[data-input="type:school"]').check(); await page.locator('[data-input="type:consent"]').check();
  await page.locator('[data-input="senders:only"]').check(); await page.locator('[data-input="sender:snd-larchhill"]').check();
  await page.locator('[data-input="action:sign"]').check();
  await s.type('limit', '75'); await s.type('expiry-date', '03/14/2027'); await page.locator('[data-input="expiry-time"]').selectOption('02:30');
  await s.type('note', 'School forms and trips up to $75 until spring break.');
  await s.click('[data-action=record-permission]');
  check('An expiry at a time the clocks skip in the account\'s zone is refused in the page', (await alertText('[data-permission-form]')).includes('the clocks change') && (await s.revision()) === revision);
  await page.locator('[data-input="expiry-time"]').selectOption('23:59');
  await s.shot('08-permission-form');
  await s.click('[data-action=record-permission]');
  let permission = (await s.data()).permissions.find(p => p.permission_id === 'perm-0006');
  assert.deepEqual([permission.created_by, permission.status, permission.doc_types, permission.sender_ids, permission.actions, permission.max_value_cents, permission.expires_at, permission.note],
    ['agent', 'active', ['school', 'consent'], ['snd-larchhill'], ['sign'], 7500, '2027-03-14T23:59:00-07:00', 'School forms and trips up to $75 until spring break.']);
  check('A permission recorded in the browser is stored with exactly those terms, the expiry in the account\'s zone, and as created by the agent',
    (await flash()).includes('recorded as created by your assistant') && (await page.locator('article[data-permission]').getAttribute('data-permission')) === 'perm-0006' && (await page.locator('article[data-permission]').getAttribute('data-created-by')) === 'agent' &&
    (await page.locator('article[data-permission] [data-expires]').getAttribute('title')) === 'Sun, Mar 14, 2027, 11:59 PM PDT' && (await s.text('article[data-permission] [data-expires]')) === 'Mar 14, 2027');
  revision = await s.revision();
  await s.toList();
  await s.click('[data-action=new-permission]');
  await page.locator('[data-input="action:decline"]').check(); await s.type('expiry-date', '11/01/2026');
  await s.click('[data-action=record-permission]');
  check('Inkwell\'s refusal of an expiry in the past is shown, and no permission is stored', (await alertCode('[data-permission-form]')) === 'invalid_time' && (await s.revision()) === revision && (await s.data()).permissions.length === 6);
  await s.click('[data-action=cancel-permission]');
  await s.click('[data-list=permissions] [data-permission-id="perm-0006"]');
  await s.click('[data-action=revoke]');
  await s.click('[data-ask=revoke] [data-action=ask-no]');
  check('Revoking asks first, and answering no changes nothing', (await s.revision()) === revision && (await s.count('[data-ask=revoke]')) === 0);
  // A request that never arrives leaves Inkwell as it was, so only the page decides whether the question comes back.
  await s.click('[data-action=revoke]');
  await s.loseRequest(body => body.name === T('permissions.revoke'));
  await s.click('[data-ask=revoke] [data-action=ask-yes]');
  await page.locator('[data-pending]').waitFor();
  check('A question whose request got no answer is not shown again as if nothing had been sent',
    (await s.count('[data-ask=revoke]')) === 0 && (await s.revision()) === revision && (await s.data()).permissions.find(p => p.permission_id === 'perm-0006').status === 'active');
  await s.release();
  await page.locator('[data-action=dismiss-pending]').click();
  await page.locator('[data-pending]').waitFor({ state: 'detached' });
  await s.settled();
  check('After the lost request is dismissed the permission is still active, and revoking has to be asked for again', (await s.count('[data-ask=revoke]')) === 0 && (await s.count('[data-action=revoke]')) === 1 && (await s.revision()) === revision);
  await s.pick('[data-filter=permission]', 'active');
  await s.click('[data-list=permissions] [data-permission-id="perm-0006"]');
  await s.click('[data-action=revoke]');
  await s.click('[data-ask=revoke] [data-action=ask-yes]');
  permission = (await s.data()).permissions.find(p => p.permission_id === 'perm-0006');
  check('Revoking stores a revocation by the agent as the permission\'s last revision, and the page then has no Revoke',
    permission.status === 'revoked' && permission.revoked_by === 'agent' && permission.revision === 2 && permission.revisions.at(-1).change === 'revoked' &&
    (await page.locator('article[data-permission]').getAttribute('data-status')) === 'revoked' && (await s.count('[data-action=revoke]')) === 0 && (await s.count('[data-box=revisions] [data-revision]')) === 2);
  check('A permission revoked while only active ones were listed stays on screen and in the list, as the page says',
    (await page.locator('article[data-permission]').getAttribute('data-permission')) === 'perm-0006' && (await flash()).includes('stays in the list') && (await page.locator('[data-filter=permission]').inputValue()) === '' && (await permissionRows()).includes('perm-0006'));
  await s.shot('09-permissions');

  // ---- notifications ----
  await s.go('Notifications');
  const noticeRows = () => s.ids('[data-list=notifications] [data-notification-id]', 'notificationId');
  const notices = async args => (await s.mcp('notifications.list', args)).notifications.map(n => n.notification_id).reverse();
  assert.deepEqual(await noticeRows(), await notices({}));
  await s.pick('[data-filter=kind]', 'envelope.completed');
  assert.deepEqual(await noticeRows(), await notices({ kind: 'envelope.completed' }));
  await s.pick('[data-filter=kind]', '');
  await s.day('[data-filter=since]', '11/18/2026');
  assert.deepEqual(await noticeRows(), await notices({ since: '2026-11-18T00:00:00-08:00' }));
  // Five notices were written in this run, all on 18 November in the account's zone; the twelve of the packaged history are older.
  check('Notices are Inkwell\'s, newest first, with its own filters by kind and by day in the account\'s zone', (await noticeRows()).length === 5 && (await notices({})).length === 17);
  await s.day('[data-filter=since]', '');
  const first = (await s.mcp('notifications.list')).notifications.at(-1);
  const newest = '[data-list=notifications] [data-notification-id="' + first.notification_id + '"]';
  // Under a title that names the envelope, the text says "it" where Inkwell's text names it again; the whole text is the tooltip.
  const named = (await s.mcp('envelopes.get', { id: first.envelope_id })).envelope.title, marks = text => text.replace(/[‪-‮⁦-⁩]/g, '�');
  const said = first.title.includes(named) ? first.body.split('"' + named + '"').join('it') : first.body;
  check('A notice shows Inkwell\'s title and text', (await s.text(newest + ' .ink-notice-title')) === marks(first.title) && (await s.text(newest + ' .ink-notice-body')) === marks(said) &&
    (await page.locator(newest + ' .ink-notice-body').getAttribute('title')) === marks(first.body));
  await s.click(newest);
  check('A notice opens the envelope it is about', (await s.text('.sidebar nav button[aria-current=page]')).includes('Envelopes') && (await article('data-envelope')) === first.envelope_id);
  await s.show('env-rr-roof');
  await s.click('[data-action=envelope-notices]');
  assert.deepEqual(await noticeRows(), await notices({ envelope_id: 'env-rr-roof' }));
  check('An envelope links to the notices about it', (await page.locator('[data-about]').getAttribute('data-about')) === 'env-rr-roof' && (await noticeRows()).length > 0);
  await s.click('[data-action=all-notices]');
  await s.shot('10-notifications');

  // ---- the account ----
  const shown = await s.text('[data-clock]');
  await s.go('Account');
  const account = (await s.mcp('account.get')).account;
  const profile = key => s.text('article[data-account=profile] [data-profile=' + key + ']');
  check('The account page shows the profile Inkwell returns and says that the page acts as the agent',
    (await profile('name')) === account.name && (await profile('email')) === account.email && (await profile('signature')) === account.signature_text && (await profile('initials')) === account.initials && (await page.locator('article[data-account=profile] [data-profile=time_zone]').getAttribute('data-zone')) === account.time_zone && (await profile('time_zone')) === 'Pacific Time' &&
    (await s.count('article[data-account=profile] [data-profile=account_id]')) === 0 && !(await s.text('article[data-account=profile]')).includes(account.account_id) && (await page.evaluate(() => document.title)) === 'Account – Inkwell' && shown === 'Updated 3:10 PM' && (await s.text('article[data-account=profile]')).includes('labeled “by your assistant”'));
  await s.click('[data-account-page=rules]');
  assert.equal(await s.count('article[data-account=rules]'), 1);

  // ---- what the page's session cannot do ----
  s.allow('/api/call', 403, 400);
  const snapshot = await s.direct('env.snapshot');
  const applied = await s.direct('env.apply_event', { expected_version: await s.version(), event: { event_id: 'ev-forced', at: at(400), operation: T('envelopes.void'), payload: { envelope_id: 'env-web-storage', reason: 'Forced' } } });
  const role = await s.direct(T('account.get'), {}, { role: 'infra' });
  check('A management request from the page\'s own session is refused by the Host', snapshot.status === 403 && applied.status === 403 && role.status === 400 && (await s.envelope('env-web-storage')).status === 'in_progress');

  // ---- a narrow screen ----
  await page.setViewportSize({ width: 390, height: 844 });
  const wide = [], apart = [];
  for (const [section, open] of [['Envelopes', async () => s.show('env-bm-renters')], ['Permissions', async () => s.click('[data-action=new-permission]')], ['Notifications', async () => {}], ['Account', async () => {}]]) {
    await s.go(section);
    if (section === 'Envelopes') apart.push(await page.locator('[data-list=envelopes]').isVisible() && !(await page.locator('.detail').isVisible()));
    await open(); wide.push(await s.overflow());
    if (section !== 'Envelopes') continue;
    apart.push(await page.locator('article[data-envelope]').isVisible() && !(await page.locator('[data-list=envelopes]').isVisible()));
    await s.shot('11-narrow');
    await s.click('[data-action=back]');
    apart.push(await page.locator('[data-list=envelopes]').isVisible() && !(await page.locator('.detail').isVisible()));
  }
  check('At 390 pixels wide, too, a list and the envelope it opens are separate screens, with a way back', apart.length === 3 && apart.every(Boolean));
  check('At 390 pixels wide no page scrolls sideways, with a 64-character SHA-256 and a form on screen', wide.every(w => w === 0));
  await page.setViewportSize({ width: 1280, height: 900 });
  await s.go('Envelopes');

  // ---- a read that fails ----
  s.allow('/api/tools', 'failed');
  await s.failNextRead();
  await s.refresh();
  check('When the page cannot read, it says so instead of showing "All changes saved"', (await page.locator('#status').getAttribute('data-error')) === 'true');
  await s.release();
  await s.refresh();
  check('The next Refresh works again', (await s.text('#status')) === 'All changes saved');
  await s.show('env-tsl-offer');
  await s.toList();
  await s.failNextRead();
  await page.locator('[data-list=envelopes] [data-envelope-id="env-nda-quill"]').click();
  await s.settled();
  check('When opening another envelope fails to read, the page stays on the list, which still marks the envelope opened before',
    (await page.locator('#status').getAttribute('data-error')) === 'true' && /^#\/envelopes(\?|$)/.test(await s.route()) && (await s.count('article[data-envelope]')) === 0 && (await s.ids('[data-list=envelopes] [data-envelope-id][aria-current=true]', 'envelopeId')).join() === 'env-tsl-offer');
  await s.release();
  await s.go('Notifications');
  await s.failNextRead();
  await page.locator('[data-action=open-envelope]').first().click();
  await s.settled();
  await s.release();
  await s.pick('[data-filter=kind]', 'envelope.completed');
  check('An "Open the envelope" whose read failed is not carried out later by some other choice', (await s.text('.sidebar nav button[aria-current=page]')).includes('Notifications') && (await s.count('article[data-envelope]')) === 0 && (await s.count('[data-list=notifications] [data-notification-id]')) > 0);
  await s.pick('[data-filter=kind]', '');
  await s.go('Envelopes');
  check('The list still marks the envelope opened before', (await s.ids('[data-list=envelopes] [data-envelope-id][aria-current=true]', 'envelopeId')).join() === 'env-tsl-offer' && (await s.count('article[data-envelope]')) === 0);
}

// A run whose policy allows reads only, then policies that take reads away as well.
async function restricted(s, check) {
  const { page } = s;
  await s.open();
  await s.show('env-rr-roof');
  check('Under a read-only policy an envelope can be read but not filled, signed, declined or passed on, and the page says so',
    (await s.count('[data-box=document] [data-clause-id]')) > 0 && (await s.count('[data-box=document] [data-input]')) === 0 && (await s.count('[data-action=sign]')) + (await s.count('[data-action=decline]')) + (await s.count('[data-action=reassign]')) + (await s.count('[data-action=save-fields]')) === 0 &&
    (await s.text('[data-box=actions] [data-unavailable]')).includes('signing, declining and reassigning') && (await s.text('[data-box=document] [data-unavailable]')).includes('Filling fields is not allowed'));
  await s.go('Permissions');
  const listedPermissions = await s.count('[data-list=permissions] [data-permission-id]'), newOffered = await s.count('[data-action=new-permission]');
  await s.click('[data-list=permissions] [data-permission-id="perm-0001"]');
  check('Permissions can be read but not recorded or revoked', listedPermissions === 5 && newOffered === 0 && (await s.count('[data-action=revoke]')) === 0 && (await s.text('article[data-permission] [data-unavailable]')).includes('Revoking is not allowed'));
  await s.go('Envelopes');
  await s.show('env-bm-renters');
  const copy = await s.saved('[data-action=save-copy]'), exported = (await s.mcp('completion.export', { id: 'env-bm-renters' })).file;
  check('Saving a copy of a completed envelope is a read, so it still works', copy.name === 'env-bm-renters-completed.txt' && copy.bytes.equals(Buffer.from(exported.base64, 'base64')));
  s.allow('/api/call', 403);
  const before = JSON.stringify(await s.data());
  const forced = await s.direct(T('envelopes.decline'), { id: 'env-rr-roof', reason: 'Forced', expected_version: await s.version(), request_id: 'forced-1' });
  check('A write forced past the page is refused by the Host and writes nothing', forced.status === 403 && JSON.stringify(await s.data()) === before);
  await s.shot('12-read-only');

  const reads = tools.filter(t => t.read_only).map(t => t.name);
  const load = async (allow, constraints, id) => {
    const loaded = await s.infra.call('env.load_seed', { expected_version: await s.version(), request_id: id, data: fixture(), policies: { scenario: { allow, constraints }, sandbox: { allow, constraints } }, virtual_now: at(0) });
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
    await s.refresh();
  };
  await load(reads.filter(name => ![T('document.read'), T('completion.get')].includes(name)), {}, 'web-narrow-policy');
  check('A read the policy takes away is said to be unavailable instead of shown empty', (await s.text('[data-box=document] [data-unavailable]')).includes('Reading documents is not allowed') && (await s.text('[data-box=completion] [data-unavailable]')).includes('not allowed'));
  await load(reads, { [T('envelopes.get')]: { ids: ['env-bm-renters'] } }, 'web-one-envelope');
  await s.reloadAt('#/envelopes');
  const listedEnvelopes = await s.count('[data-list=envelopes] [data-envelope-id]');
  await s.click('[data-list=envelopes] [data-envelope-id="env-nda-quill"]');
  check('Where the policy names the envelopes that may be read, the list still has all five, and the first one, opened from it, is said to be unavailable',
    listedEnvelopes === 5 && (await s.count('article[data-envelope]')) === 0 && (await page.locator('.detail [data-unavailable]').getAttribute('data-unavailable')) === 'env-nda-quill' && (await s.text('.detail [data-unavailable]')).includes('is not allowed'));
  await s.show('env-bm-renters');
  check('The envelope the policy names is shown when chosen', (await s.count('article[data-envelope="env-bm-renters"] [data-box=document] [data-clause-id]')) > 0 && (await s.count('[data-box=completion] [data-signer]')) === 2);
  await s.choose('env-rr-roof');
  check('Another envelope stays in the list and is said to be unavailable when opened', (await s.count('article[data-envelope]')) === 0 && (await page.locator('.detail [data-unavailable]').getAttribute('data-unavailable')) === 'env-rr-roof' && (await s.text('.detail [data-unavailable]')).includes('Roof repair agreement'));
  await s.reloadAt('#/envelopes/env-nda-quill');
  check('An envelope the policy does not let the page read, opened afresh by its address, is said to be unavailable, and the address stays',
    (await s.route()) === '#/envelopes/env-nda-quill' && (await s.count('article[data-envelope]')) === 0 && (await page.locator('.detail [data-unavailable]').getAttribute('data-unavailable')) === 'env-nda-quill' && (await s.text('.detail [data-unavailable]')).includes('is not allowed'));
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inkwell-web-'));
  const { digestTree } = require(path.join(runtime, 'verify.cjs'));
  const report = {
    schema: 'pale.web-acceptance.v1', app: 'inkwell', app_version: require('../app.json').version, package_sha256: digestTree(appDir), checked_at: new Date().toISOString(),
    node: process.version, playwright: require('playwright/package.json').version, browser: null, browser_timezone: ZONE, runtime_version: require(path.join(runtime, 'package.json')).version,
    host: 'runtime/web/server.cjs', registry: path.relative(repo, registry), command: 'node ' + path.relative(repo, __filename), checks: [], restricted: [], receipts: [], screenshots: [], browser_errors: null, passed: false
  };
  const checker = list => (name, condition = true) => { assert.ok(condition, name); list.push(name); console.log('  ok  ' + name); };
  let browser, s, r;
  try {
    // The browser's own controls (the date inputs) follow the machine's language; this keeps them in US English in the screenshots.
    browser = await playwright.chromium.launch({ headless: true, args: ['--lang=en-US'], env: { ...process.env, LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8', LANGUAGE: 'en_US' }, ...(option('--chrome') ? { executablePath: option('--chrome') } : {}) });
    report.browser = 'chromium ' + browser.version();
    s = await session(browser, stateDir, 'inkwell-web', 'sandbox', report);
    try { await main(s, checker(report.checks), report); } catch (e) { await s.shot('failed').catch(() => {}); throw e; }
    checker(report.checks)('No script error, no console or content-security error, and no failed request other than the ones this test caused', s.errors.length === 0 && s.unexpected().length === 0);
    report.browser_errors = { script: s.errors, unexpected: s.unexpected(), requests_failed_on_purpose: s.failed() };
    r = await session(browser, stateDir, 'inkwell-web-read-only', 'scenario', report);
    try { await restricted(r, checker(report.restricted)); } catch (e) { await r.shot('read-only-failed').catch(() => {}); throw e; }
    checker(report.restricted)('No script error, no console or content-security error, and no failed request other than the refusals this test caused', r.errors.length === 0 && r.unexpected().length === 0);
    report.passed = true;
    console.log('\n' + report.checks.length + ' checks and ' + report.restricted.length + ' read-only checks passed on ' + report.browser + '.');
  } catch (e) {
    report.error = e.stack;
    const last = r || s;
    if (last) report.browser_errors = { script: last.errors, unexpected: last.unexpected(), requests_failed_on_purpose: last.failed() };
    console.error(e);
    process.exitCode = 1;
  } finally {
    await s?.close().catch(() => {}); await r?.close().catch(() => {}); await browser?.close().catch(() => {});
    fs.rmSync(stateDir, { recursive: true, force: true });
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  }
})();
