#!/usr/bin/env node
'use strict';
// Click-through check of every Crossway page on the shared business Web Host,
// with real Chromium through Playwright:
//   - every route, and every state a route keeps in its address (an open
//     statement, a selected vehicle or notice, toll filters and page, a notice
//     search), opens by direct visit, and reload returns the same page and state;
//   - back and forward through a run of pages return each page and state;
//   - on every route, every visible control responds: each in-page link goes to
//     its address (and back returns), each button changes the page, opens a
//     menu, a preview or a confirmation, or reports an error in place, each
//     select and checkbox takes a new value, and each preview or confirmation
//     closes with its Cancel; a control that is disabled must say why nearby;
//   - no console error, page error or failed request on any of it.
// Run from a full checkout: node apps/crossway/tests/click-through.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {root} = require('./platform-lib.cjs');
const {chromium} = require(path.join(root, 'node_modules/playwright'));
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {noticeNo} = require('./display-numbers.cjs');

const appDir = path.resolve(__dirname, '..');
const registry = path.join(appDir, 'web-registry.json');
const n17 = noticeNo('cw-dani', 'n-0017'), n1 = noticeNo('cw-dani', 'n-0001');
// Every route and every state a route keeps in its address.
const ROUTES = [
  '/', '/account', '/account/tolls', '/account/tolls?period=all&page=3', '/account/tolls?period=this_year&plaza=Governor+Mario+M.+Cuomo+Bridge&status=paid',
  '/account/statements', '/account/statements/2026-10', '/account/vehicles', '/account/vehicles/VNT8812', '/account/vehicles?show=ended',
  '/account/add-funds', '/notices', `/notices/${n17}`, '/notices?status=paid', '/pay', '/pay?plate=HKR4471', `/pay?notice=${n1}`,
  '/disputes', `/disputes?notice=${n17}`, '/rates', '/no-such-page',
];

async function main() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'crossway-click-'));
  const browser = await chromium.launch({headless: true});
  const results = [], problems = [];
  const ok = (name, condition) => { assert.ok(condition, name); results.push(name); };
  let host, context;
  try {
    host = await start({app: 'crossway', registry, stateDir, run: 'click-through'});
    context = await browser.newContext({viewport: {width: 1280, height: 900}});
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
    page.on('pageerror', e => problems.push('pageerror: ' + e.message));
    page.on('requestfailed', r => problems.push(`request failed (${r.failure()?.errorText}) on ${here()}: ${r.url()}`));
    page.on('response', r => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });
    const url = p => new URL(p, host.url).href;
    const here = () => { const u = new URL(page.url()); return u.pathname + u.search; };
    const idle = () => page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && document.querySelector('#view')?.dataset.view);
    // What a holder sees as the page and its state.
    const signature = () => page.evaluate(() => JSON.stringify({
      view: document.querySelector('#view').dataset.view, title: document.title,
      selected: [...document.querySelectorAll('#view [aria-selected=true], #view [data-selected-id], #view [data-statement]')].map(n => n.dataset.recordId || n.dataset.selectedId || n.dataset.statement),
      rows: document.querySelectorAll('#view tbody tr[data-record-id]').length,
      fields: [...document.querySelectorAll('#view select, #view input:not([type=checkbox])')].map(f => f.value),
      text: (document.querySelector('[data-key=pager]') || document.querySelector('[data-key=pay-heading]') || {}).textContent || null,
    }));
    await page.goto(host.accessUrl);
    await idle();

    // ---- Direct visit and reload, for every route and state ----
    const sigs = new Map();
    for (const r of ROUTES) {
      await page.goto(url(r));
      await idle();
      const first = await signature();
      const shown = await page.locator('#view').innerText();
      assert.doesNotMatch(shown, /\((?:mail|calendar|cw)-[a-z]+\)|\(vehicle: \d\)|\b(?:n|dp|rc|v|tp)-\d{4}\b/, 'an account ID or record key on ' + r);
      await page.reload();
      await idle();
      assert.equal(await signature(), first, 'reload changed ' + r);
      assert.equal(here(), r, 'address after reload of ' + r);
      sigs.set(r, first);
    }
    ok(`all ${ROUTES.length} routes and states open by direct visit, show no account ID or record key, and come back the same after reload`, true);
    const views = new Set([...sigs.values()].map(s => JSON.parse(s).view));
    ok('the routes cover the home page, the nine account pages and the not-found page', views.size === 11);

    // ---- Back and forward ----
    await page.goto(url('/'));
    await idle();
    const trail = ['/'];
    const clickTo = async (selector, expected) => { await page.locator(selector).first().click(); await idle(); assert.equal(here(), expected); trail.push(expected); };
    await clickTo('.cw-actions a[href="/account"]', '/account');
    await clickTo('nav.cw-tabs a[data-view=statements]', '/account/statements');
    await clickTo('#view tr[data-record-id="st-2026-10"]', '/account/statements/2026-10');
    await clickTo('nav.cw-tabs a[data-view=notices]', '/notices');
    await clickTo('#view tr[data-record-id="n-0017"]', `/notices/${n17}`);
    await clickTo('#view button[data-action=pay-this]', `/pay?notice=${n17}`);
    await clickTo('nav.cw-tabs a[data-view=tolls]', '/account/tolls');
    await clickTo('#view button[data-action=older]', '/account/tolls?page=2');
    for (let i = trail.length - 2; i >= 0; i--) {
      await page.goBack();
      await idle();
      assert.equal(here(), trail[i], 'back to ' + trail[i]);
      if (sigs.has(trail[i])) assert.equal(await signature(), sigs.get(trail[i]), 'state after back to ' + trail[i]);
    }
    for (let i = 1; i < trail.length; i++) {
      await page.goForward();
      await idle();
      assert.equal(here(), trail[i], 'forward to ' + trail[i]);
      if (sigs.has(trail[i])) assert.equal(await signature(), sigs.get(trail[i]), 'state after forward to ' + trail[i]);
    }
    ok(`back and forward through ${trail.length} pages return each page and its state`, true);
    await page.goto(url('/pay'));
    await idle();
    await page.locator('a.cw-back').click();
    await idle();
    ok('Back on the payment page returns to the page before it', here() === '/account/tolls?page=2' || here() === '/');

    // ---- Every control on every route ----
    // Controls are found again on a fresh load of the route by their position.
    const CONTROLS = 'header a, header button, nav.cw-tabs a, #view a, #view button, #view select, #view input[type=checkbox], #view tr.cw-click, footer a';
    const list = () => page.evaluate(sel => [...document.querySelectorAll(sel)].filter(n => {
      const r = n.getBoundingClientRect(), s = getComputedStyle(n);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden';
    }).map(n => ({tag: n.tagName, text: (n.innerText || n.getAttribute('aria-label') || n.value || '').trim().slice(0, 40), href: n.getAttribute('href'),
      link: n.hasAttribute('data-link'), frame: !!n.closest('header, footer, nav.cw-tabs'), disabled: n.disabled === true, action: n.dataset.action || null, type: n.type || null})), CONTROLS);
    const nth = i => page.locator(CONTROLS).filter({visible: true}).nth(i);
    const dom = () => page.evaluate(() => [location.pathname + location.search, document.querySelector('#app').innerText, [...document.querySelectorAll('[aria-expanded]')].map(b => b.getAttribute('aria-expanded')).join(), document.querySelector('.cw-menu').className, document.querySelector('#view').dataset.render].join('|'));
    const seenHeader = new Set();
    let clicks = 0;
    for (const r of ROUTES) {
      await page.evaluate(() => sessionStorage.clear());
      await page.goto(url(r));
      await idle();
      const controls = await list();
      // The route is opened afresh before a control unless the last one was a link followed and backed out of.
      let fresh = true;
      for (let i = 0; i < controls.length; i++) {
        const c = controls[i];
        const shared = c.tag === 'A' && !c.href?.startsWith('#') && c.frame;
        // Header, tab and footer links are the same on every page: follow each once from a page that shows it.
        if (shared && seenHeader.has(c.href + (r === '/' ? 'home' : ''))) continue;
        if (!fresh) {
          // A closed alert stays closed for the tab; open each route as it was first listed.
          await page.evaluate(() => sessionStorage.clear());
          await page.goto(url(r));
          await idle();
        }
        fresh = false;
        const target = nth(i);
        const label = `${r} control ${i} ${c.tag} "${c.text}"`;
        const now = (await list())[i];
        assert.ok(now && now.tag === c.tag && now.text === c.text, 'the controls changed on a fresh load: ' + label);
        if (c.disabled) {
          const why = await target.evaluate(n => (n.closest('tr, label, .cw-pager, section') || n.parentElement).innerText);
          assert.ok(why.length > 10, 'a disabled control with no reason nearby: ' + label);
          fresh = true;
          continue;
        }
        const before = await dom();
        if (c.tag === 'A') {
          assert.ok(c.link, 'an in-page link that leaves the App: ' + label);
          const from = here();
          await target.click();
          await idle();
          assert.equal(here(), new URL(c.href, host.url).pathname + new URL(c.href, host.url).search, label);
          // A link to the page already shown reloads it in place and adds no history entry.
          if (here() !== from) {
            await page.goBack();
            await idle();
          } else assert.notEqual(await dom(), before, 'no response: ' + label);
          assert.equal(here(), r === '/no-such-page' ? r : new URL(url(r)).pathname + new URL(url(r)).search, 'back after ' + label);
          if (shared) seenHeader.add(c.href + (r === '/' ? 'home' : ''));
          fresh = true;
        } else if (c.tag === 'SELECT') {
          const values = await target.evaluate(s => [...s.options].filter(o => !o.disabled).map(o => o.value));
          const now = await target.inputValue();
          const other = values.find(v => v !== now);
          if (other === undefined) continue;
          await target.selectOption(other);
          await idle();
          assert.ok((await dom()) !== before || (await target.inputValue()) === other, label);
        } else if (c.type === 'checkbox') {
          await target.click();
          assert.notEqual(await dom(), before, label);
        } else {
          // A submit with required fields left empty is stopped by the browser's own check, which says what is missing.
          const invalid = await target.evaluate(b => !!(b.form && b.type === 'submit' && !b.form.checkValidity()));
          await target.click();
          await idle();
          await page.waitForTimeout(50);
          const after = await dom();
          assert.ok(invalid || after !== before || (await page.locator('#view [role=alert]:not(:empty)').count()) > 0, 'no response: ' + label);
          // A preview or a confirmation it opened closes with its Cancel.
          for (const box of ['.cw-preview', '.cw-confirm']) {
            if (await page.locator(`#view ${box}`).count()) {
              await page.locator(`#view ${box} button[data-action=cancel]`).click();
              await idle();
              assert.equal(await page.locator(`#view ${box}`).count(), 0, 'Cancel did not close ' + box + ' after ' + label);
            }
          }
          if (await page.locator('header [aria-expanded=true]').count()) {
            await page.keyboard.press('Escape');
            assert.equal(await page.locator('header [aria-expanded=true]').count(), 0, 'Escape did not close the menu after ' + label);
          }
        }
        clicks++;
      }
    }
    ok(`${clicks} controls clicked across ${ROUTES.length} routes; each one responded`, clicks > 200);

    const previews = () => page.locator('#view .cw-preview');
    const stale = async () => (await page.locator('#view [role=alert]:not(:empty)').allInnerTexts()).join(' ');
    const press = async name => { await page.getByRole('button', {name, exact: true}).click(); await idle(); };
    await page.waitForLoadState('networkidle');
    // ---- Wrong input and unknown addresses get a message in the holder's words ----
    const fieldMsg = () => page.locator('#view [data-field-error]').allInnerTexts().then(x => x.join(' '));
    const alerts = () => page.locator('#view [role=alert]:not(:empty), #view [data-key=not-found], #view [data-key=range-error]').allInnerTexts().then(x => x.join(' '));
    await page.goto(url('/account/vehicles/VNT8812'));
    await idle();
    await page.fill('#view input[data-field=possession_start]', '');
    await press('Save corrections');
    assert.match(await fieldMsg(), /Enter the date the vehicle came into your possession/);
    assert.doesNotMatch(await alerts(), /inputSchema|Arguments/);
    await page.fill('#view input[data-field=possession_start]', '2025-03-10');
    await page.fill('#view input[data-field=possession_end]', '2025-03-01');
    await press('Save corrections');
    assert.match(await fieldMsg(), /The end date, Mar 1, 2025, is before the start date, Mar 10, 2025/);
    assert.equal(await page.locator('#view [data-field-error]').count(), 1, 'one field message at a time');
    await page.fill('#view input[data-field=possession_start]', '2025-03-10');
    await page.fill('#view input[data-field=possession_end]', '');
    await page.fill('#view input[data-field=label]', ' ');
    await press('Save corrections');
    assert.match(await fieldMsg(), /Enter a description/);
    ok('Correct dates or description: an empty date, an end before the start and an empty description each get a field message, never the schema error', true);

    await page.goto(url('/account/tolls?period=custom&from=2026-10-20&to=2026-10-01'));
    await idle();
    assert.match(await alerts(), /The From date, Oct 20, 2026, is after the To date, Oct 1, 2026, so no tolls are listed/);
    await page.fill('#view input[data-field=from]', '2026-09-30');
    await page.fill('#view input[data-field=to]', '2026-09-01');
    await press('Show tolls');
    assert.match(await fieldMsg(), /The To date, Sep 1, 2026, is before the From date, Sep 30, 2026/);
    assert.equal(here(), '/account/tolls?period=custom&from=2026-10-20&to=2026-10-01', 'a refused range does not change the address');
    ok('Toll activity: From after To is refused with a message, in the address and in the form', true);

    for (const [address, text] of [[`/notices/12345678901`, /No notice numbered 12345678901 is on this account/],
      ['/account/vehicles/ZZZ0000', /No vehicle with the plate ZZZ0000 is on this account/], ['/account/statements/2031-04', /No statement for April 2031 is on this account/]]) {
      await page.goto(url(address));
      await idle();
      assert.match(await alerts(), text, address);
    }
    ok('an unknown notice, plate or month in the address shows a not-found note above the list', true);

    await page.goto(url('/disputes'));
    await idle();
    await page.selectOption('#view select[data-field=reason]', 'not_my_plate');
    await page.fill('#view textarea[data-field=explanation]', 'Not my car.');
    const mailChoice = await page.locator('#view select[data-field=evidence_source] option').evaluateAll(o => o.map(x => [x.value, x.textContent]).find(([v]) => v.startsWith('mail/')));
    assert.ok(mailChoice && !/mail-dani|\(/.test(mailChoice[1]), 'the Mail choice is named without an account ID: ' + mailChoice[1]);
    await page.selectOption('#view select[data-field=evidence_source]', mailChoice[0]);
    await press('Preview dispute');
    assert.match(await fieldMsg(), /Enter the document's number in the place you chose/);
    assert.equal(await previews().count(), 0, 'no preview without the number');
    ok('Disputes: choosing a Mail document without its number is refused with a field message, not dropped', true);
    await page.waitForLoadState('networkidle');

    // ---- A second preview after changing the form ----
    // A preview is a write and moves the account version. Each of the three
    // preview forms must preview again with a changed form, show only the new
    // preview, and confirm it.
    await page.waitForLoadState('networkidle');
    await page.goto(url('/account/add-funds'));
    await idle();
    await page.fill('#view input[data-field=amount_cents]', '30');
    await press('Preview top-up');
    await page.fill('#view input[data-field=amount_cents]', '40');
    await press('Preview top-up');
    assert.equal(await previews().count(), 1, 'one top-up preview after the second');
    assert.match(await previews().innerText(), /\$40\.00/, 'the top-up preview shows the new amount');
    assert.equal(await stale(), '', 'no error after the second top-up preview');
    await press('Confirm top-up');
    assert.match(await page.locator('#view [data-outcome=receipt]').innerText(), /\$40\.00 added/);
    ok('Add funds: a second preview with a changed amount replaces the first and confirms', true);
    await page.waitForLoadState('networkidle');

    await page.goto(url('/disputes'));
    await idle();
    await page.selectOption('#view select[data-field=reason]', 'transponder_malfunction');
    const tags = await page.locator('#view select[data-field=transponder_id] option').evaluateAll(o => o.map(x => [x.value, x.textContent]));
    assert.ok(tags.length >= 2, 'two tags to choose from');
    await page.selectOption('#view select[data-field=transponder_id]', tags[0][0]);
    await press('Preview dispute');
    await page.selectOption('#view select[data-field=transponder_id]', tags[1][0]);
    await press('Preview dispute');
    assert.equal(await previews().count(), 1, 'one dispute preview after the second');
    assert.ok((await previews().innerText()).includes(tags[1][1].split(' (')[0]), 'the dispute preview names the new tag');
    assert.equal(await stale(), '', 'no error after the second dispute preview');
    await press('Submit dispute');
    assert.match(await page.locator('#view [data-outcome=receipt]').innerText(), /^Dispute filed/);
    ok('Disputes: a second preview with a changed tag replaces the first and submits', true);
    await page.waitForLoadState('networkidle');

    await page.goto(url('/pay'));
    await idle();
    const ticked = page.locator('#view input[type=checkbox][data-field=notice_ids]:checked');
    const count = await ticked.count();
    assert.ok(count >= 2, 'at least two payable notices');
    await press('Preview payment');
    await ticked.first().uncheck();
    await press('Preview payment');
    assert.equal(await previews().count(), 1, 'one payment preview after the second');
    assert.equal(await previews().locator('[data-key=lines] li').count(), count - 1, 'the payment preview has the notices still selected');
    assert.equal(await stale(), '', 'no error after the second payment preview');
    await press('Confirm payment');
    assert.match(await page.locator('#view [data-outcome=receipt]').innerText(), new RegExp(`paid for ${count - 1} notice`));
    ok('Pay: a second preview after unticking a notice replaces the first and confirms', true);
    await page.waitForLoadState('networkidle');

    // ---- The header menus at a phone width ----
    await page.setViewportSize({width: 390, height: 844});
    await page.goto(url('/'));
    await idle();
    await page.locator('header button[data-action=menu]').click();
    await page.locator('nav.cw-menu .cw-drop a[data-view=disputes]').click();
    await idle();
    ok('at 390px the Menu button opens the menus and a menu link goes to its page', here() === '/disputes');
    ok('no console error, page error or failed request on any route or control', problems.length === 0 || assert.fail(problems.slice(0, 8).join('\n')));
    console.log(JSON.stringify({app: 'crossway', checked_at: new Date().toISOString(), routes: ROUTES.length, controls_clicked: clicks, passed: results}, null, 2));
  } finally {
    await context?.close();
    await browser.close();
    await host?.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}
main().catch(e => { console.error(e.stack || e.message); process.exitCode = 1; });
