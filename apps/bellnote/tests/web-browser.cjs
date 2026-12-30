'use strict';
// Browser acceptance for Bellnote's web page (not part of the default npm test: needs Playwright and
// Chromium, installed at the repository root with `npm ci && npx playwright install chromium`).
// It starts the real shared Host on a fresh run, clicks the page's own controls for W1-W4 and the
// account settings, and confirms every write through an independent MCP client on the same run.
//   node tests/web-browser.cjs [--runtime DIR] [--out DIR]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const locate = require('../scripts/locate.cjs');
const runtime = locate.runtimeDir(), repo = path.dirname(runtime);
const {start} = require(path.join(runtime, 'web/server.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const registry = path.join(locate.packageDir, 'web.registry.json');
const out = locate.option('out') || path.join(repo, '.artifacts/bellnote-web');
const HOSTILE = '<img src=x onerror="window.__bellnoteXss=1">Dentist & <b>ortho</b>';

const checks = [], consoleErrors = [], networkLogs = [];
const check = (name, cond, detail) => { assert.ok(cond, name + (detail !== undefined ? ': ' + JSON.stringify(detail).slice(0, 400) : '')); checks.push(name); console.log('ok - ' + name); };

async function host(profile, run) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bellnote-browser-'));
  const h = await start({app: 'bellnote', registry, run, stateDir, profile});
  return {...h, stateDir, async stop() { await h.close(); fs.rmSync(stateDir, {recursive: true, force: true}); }};
}
async function page(browser, h, width) {
  const context = await browser.newContext({viewport: {width, height: width < 500 ? 844 : 900}});
  const p = await context.newPage();
  // Chromium logs every refused request ("Failed to load resource"); this test provokes some on purpose
  // (the dropped response, the direct management and fixture requests). Those are kept apart from
  // script errors and checked against the deliberate cases below.
  p.on('console', m => { if (m.type() !== 'error') return; (/^Failed to load resource/.test(m.text()) ? networkLogs : consoleErrors).push(width + ': ' + m.text()); });
  p.on('pageerror', e => consoleErrors.push(width + ': ' + e.message));
  await p.goto(h.accessUrl);
  await settled(p);
  return p;
}
async function settled(p) {
  await p.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && document.querySelector('.detail .bn-page, .detail .empty h3'), null, {timeout: 20000});
}
async function section(p, label) { await p.click('nav button:has-text("' + label + '")'); await p.waitForTimeout(50); await settled(p); }
async function submitDialog(p) { await p.click('dialog[open] .form-actions button.primary'); }
async function closed(p) { await p.waitForSelector('dialog[open]', {state: 'detached', timeout: 20000}).catch(() => p.waitForFunction(() => !document.querySelector('dialog[open]'), null, {timeout: 20000})); await settled(p); }
async function errorOf(p) { await p.waitForFunction(() => document.querySelector('dialog[open] .form-error')?.textContent, null, {timeout: 20000}); return p.$eval('dialog[open] .form-error', e => ({code: e.dataset.code, text: e.textContent})); }
const shot = (p, name) => p.screenshot({path: path.join(out, name + '.png'), fullPage: true});
const noOverflow = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const navCount = (p, id) => p.$eval('nav button[data-section=' + id + '] small', e => e.textContent).catch(() => '');
// At phone width the sections are in the menu that opens from the top left, as the reference portal's MENU.
async function phoneSection(p, label) {
  await p.click('.bn-top .bn-menu-btn'); await p.click('dialog[open] button[data-more]:has-text("' + label + '")');
  await p.waitForTimeout(50); await settled(p);
}

// The status at the top of Attendance: its text, where it ends, whether it is above the calendar, its actions.
const nowCard = p => p.evaluate(() => { window.scrollTo(0, 0); const n = document.querySelector('.bn-now'), cal = document.querySelector('.bn-cal'); if (!n) return {text: ''};
  return {text: n.innerText.replace(/\s*\n\s*/g, ' | '), bottom: Math.round(n.getBoundingClientRect().bottom), aboveCalendar: Boolean(cal && n.compareDocumentPosition(cal) & Node.DOCUMENT_POSITION_FOLLOWING),
    primary: [...n.querySelectorAll('button.primary')].map(b => b.textContent), report: n.querySelector('[data-now-report]')?.dataset.nowReport || null, cancel: Boolean(n.querySelector('[data-now-report] button:not(.primary)'))}; });
async function visit(p, hash) { await p.evaluate(x => { location.hash = x; }, hash); await p.waitForTimeout(150); await settled(p); await p.waitForTimeout(100); }
// Forms: every state opens with the state in words, who it is for, the due time and one primary next
// action, or says that nothing is to be done; at 1280x900 and 390x844, each form opened by its address.
// The Status block names, per child, whether it is signed, by whom, when and on which version.
const FORM_STATES = [['form-aquarium', 'Review needed', ['Review and sign again'], null, ['Theo: signed by you (Maya Chen) on version 1, which no longer counts; version 2 needs your signature by Wed, Nov 25, 4:00 PM']],
  ['form-winter-concert', 'Signature required', ['Sign for Ines'], null, ['Theo: signed by you (Maya Chen) on ', 'Ines: needs your signature by Thu, Dec 10, 4:00 PM']],
  ['form-inhaler', 'Signed', [], 'Nothing for you to do: Ines signed by you.', ['Ines: signed by you (Maya Chen) on ', 'version 1, the current version']],
  ['form-fluclinic', 'Answered', [], 'Nothing for you to do: Theo signed by Dana Okafor and Ines declined by you.', ['Theo: signed by Dana Okafor on ', 'Ines: declined by you (Maya Chen) on ']],
  ['form-library', 'Closed', [], 'Nothing to do: this form is closed.', ['Theo: not signed; the form closed on ', 'Ines: signed by you (Maya Chen) on ']],
  ['form-k-band', 'View only', [], 'Nothing for you to do: signing for Nico is with Sam Reyes.', ['Nico: signed by Sam Reyes on ']]];
async function formStates(browser, h) {
  for (const width of [1280, 390]) {
    const p = await page(browser, h, width);
    for (const [id, tag, primary, nothing, status] of FORM_STATES) {
      await visit(p, 'view=forms&form=' + id);
      const m = await p.evaluate(() => { const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight; };
        const t = document.querySelector('[data-form-state]'), f = document.querySelector('.bn-facts-row'), nx = document.querySelector('[data-form-next], .bn-actionbar');
        return {id: document.querySelector('article[data-form-id]')?.dataset.formId, tag: t?.textContent, tagVisible: t && vis(t), facts: f?.innerText.replace(/\s*\n\s*/g, ' '), factsVisible: f && vis(f),
          primary: [...document.querySelectorAll('.detail button.primary')].filter(vis).map(b => b.textContent), next: document.querySelector('[data-form-next]')?.textContent || null, nextVisible: nx && vis(nx),
          trail: document.querySelector('.bn-title')?.innerText.replace(/\s+/g, ' ').trim() || '', title: document.querySelector('article[data-form-id] h2')?.textContent, status: document.querySelector('[data-form-status] ul')?.innerText || '', statusVisible: Boolean(document.querySelector('[data-form-status] li')) && vis(document.querySelector('[data-form-status] li'))}; });
      check(width + 'px ' + id + ': first view shows "' + tag + '", who it is for, the due time and ' + (primary.length ? 'one primary action "' + primary[0] + '"' : 'that nothing is to be done') + ', who signed when, and the page title names it (Forms − form)',
        m.id === id && m.tag === tag && m.tagVisible && m.factsVisible && /^(Due|Closed) \w{3}, \w{3} \d+, \d+:\d\d [AP]M/.test(m.facts) && / For \S/.test(m.facts) && m.nextVisible &&
        JSON.stringify(m.primary) === JSON.stringify(primary) && m.next === nothing && m.statusVisible && status.every(x => m.status.includes(x)) &&
        m.trail.startsWith('Forms − ' + m.title + ' · '), m);
    }
    await p.context().close();
  }
}

// Every control of every view, once, at one width: each visible button, tab, row, chip and folded
// group must respond (an address change, a dialog, a request or a changed page); a dialog is closed
// without sending. Then back/forward, reload and a direct visit return the same view, child and form.
const VIEW_IDS = ['home', 'attendance', 'forms', 'pickup', 'lunch', 'notices', 'account'];
async function clickThrough(browser, h, width) {
  const p = await page(browser, h, width);
  let calls = 0; p.on('request', r => { if (/\/api\//.test(r.url())) calls++; });
  const state = () => p.evaluate(() => ({hash: location.hash, dialog: Boolean(document.querySelector('dialog[open]')),
    page: [...document.querySelectorAll('.detail, .collection')].map(x => x.innerText).join('|') + [...document.querySelectorAll('details[open]')].length + [...document.querySelectorAll('[aria-pressed=true]')].map(x => x.textContent).join()}));
  const controls = () => p.evaluate(() => {
    const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.disabled && !e.closest('dialog'); };
    const sig = e => e.tagName + '.' + (e.className || '') + ':' + e.textContent.replace(/[0-9]+/g, '#').trim().slice(0, 40);
    const out = [], per = {};
    for (const e of document.querySelectorAll('nav button, .bn-top button, .sidebar-foot button, .detail button, .collection button, .detail summary, .collection summary')) {
      if (!vis(e)) continue; const s = sig(e), cls = e.tagName + '.' + e.className; per[cls] = (per[cls] || 0) + 1;
      if (/bn-row/.test(cls) && per[cls] > 3) continue; if (!out.includes(s)) out.push(s);
    }
    return out; });
  const find = s => p.evaluateHandle(s => [...document.querySelectorAll('nav button, .bn-top button, .sidebar-foot button, .detail button, .collection button, .detail summary, .collection summary')]
    .find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && !e.closest('dialog') && (e.tagName + '.' + (e.className || '') + ':' + e.textContent.replace(/[0-9]+/g, '#').trim().slice(0, 40)) === s; }) || null, s);
  const dead = [], nullViews = [];
  let total = 0, current = 0;
  for (const view of VIEW_IDS) {
    await visit(p, 'view=' + view);
    const route = await p.evaluate(() => location.hash);
    if (await p.evaluate(() => /\bnull\b|\bundefined\b/.test(document.body.innerText))) nullViews.push(view);
    for (const s of await controls()) {
      let handle = await find(s);
      if (!(await handle.evaluate(x => Boolean(x)))) { await visit(p, route.slice(1) === 'view=home' ? 'view=account' : 'view=home'); await visit(p, route.slice(1)); handle = await find(s); }
      if (!(await handle.evaluate(x => Boolean(x)))) continue;
      // The tab or chip of what is already shown keeps it shown; that is its expected result.
      if (await handle.evaluate(x => x.getAttribute('aria-current') === 'page' || x.getAttribute('aria-pressed') === 'true' || x.getAttribute('aria-selected') === 'true')) { current++; continue; }
      const before = await state(), c0 = calls; total++;
      await handle.evaluate(x => { x.scrollIntoView({block: 'center'}); x.click(); });
      await p.waitForTimeout(250); await settled(p).catch(() => {});
      const after = await state();
      if (!(after.hash !== before.hash || after.dialog || calls > c0 || after.page !== before.page)) dead.push(view + ' ' + s);
      if (after.dialog) { await p.evaluate(() => { const d = document.querySelector('dialog[open]'); (d.querySelector('.form-actions button:not(.primary)') || d.querySelector('.form-actions button'))?.click(); if (d.open) d.close(); }); await p.waitForTimeout(100); await settled(p).catch(() => {}); }
      if ((await p.evaluate(() => location.hash)) !== route) await visit(p, route.slice(1));
    }
  }
  check(width + 'px: no view shows "null" or "undefined" anywhere on the page, the page title included', nullViews.length === 0, nullViews);
  check(width + 'px: every navigation item, button, row, chip, tab and folded group of the seven views responds (' + total + ' controls clicked; the current tab or chip, ' + current + ' times, keeps its view)', dead.length === 0 && total > 30, {dead, total, current});
  // Back/forward, reload and a direct visit.
  await visit(p, 'view=home');
  await (width < 500 ? phoneSection(p, 'Attendance') : section(p, 'Attendance'));
  if (width < 500) { await p.selectOption('select[data-kid-select]', 'child-ines'); await settled(p); } else { await p.click('button.bn-row[data-child-id=child-ines]'); await settled(p); }
  await (width < 500 ? phoneSection(p, 'Forms') : section(p, 'Forms'));
  const firstForm = await p.getAttribute('article[data-form-id]', 'data-form-id');
  await p.click('button[data-form-id=form-inhaler]'); await settled(p);
  const where = () => p.evaluate(() => ({hash: location.hash, view: document.body.dataset.bnView, form: document.querySelector('article[data-form-id]')?.dataset.formId || null, kid: document.querySelector('.bn-kidpick')?.value || null}));
  const atForm = await where();
  await p.goBack(); await settled(p); const back1 = await where();
  await p.goBack(); await settled(p); const back2 = await where();
  await p.goBack(); await settled(p); const back3 = await where();
  await p.goForward(); await settled(p); const fwd1 = await where();
  check(width + 'px: back and forward step through the views, children and forms that were shown', atForm.form === 'form-inhaler' && back1.view === 'forms' && back1.form === firstForm && firstForm !== 'form-inhaler' &&
    back2.view === 'attendance' && back2.kid === 'child-ines' && back3.view === 'attendance' && back3.kid === 'child-theo' && fwd1.view === 'attendance' && fwd1.kid === 'child-ines', {atForm, back1, back2, back3, fwd1});
  await p.goForward(); await settled(p); await p.goForward(); await settled(p);
  await p.reload(); await settled(p); const reloaded = await where();
  check(width + 'px: a reload opens the same form', reloaded.view === 'forms' && reloaded.form === 'form-inhaler' && reloaded.hash === atForm.hash, reloaded);
  const p2 = await p.context().newPage();
  p2.on('pageerror', e => consoleErrors.push(width + ': ' + e.message));
  const base = new URL(h.accessUrl).origin + '/';
  const direct = [];
  for (const [hash, view, kid, form] of [['view=pickup&child=child-ines', 'pickup', 'child-ines', null], ['view=forms&form=form-k-band', 'forms', null, 'form-k-band'], ['view=lunch&child=child-theo', 'lunch', 'child-theo', null], ['view=notices', 'notices', null, null], ['view=account', 'account', null, null]]) {
    await p2.goto(base + '#' + hash); await settled(p2);
    const w = await p2.evaluate(() => ({hash: location.hash, view: document.body.dataset.bnView, form: document.querySelector('article[data-form-id]')?.dataset.formId || null, kid: document.querySelector('.bn-kidpick')?.value || null}));
    direct.push(w.view === view && (!kid || w.kid === kid) && (!form || w.form === form) && w.hash === '#' + hash);
  }
  check(width + 'px: a direct visit to a view\'s address (pickup and lunch for a child, a form, notifications, account) opens that view', direct.every(Boolean), direct);
  await p.context().close();
}


// The rules every view and dialog follows (the defect kinds a reviewer found by clicking through a sibling App),
// at both widths on a run of their own: a quick second press, one dialog per opener, the place and the focus
// kept after a dialog closes, entries kept after a refusal for a change made elsewhere, partly typed amounts and
// times refused before sending, Enter sends, a filter that stays on its own page, progress while a request runs,
// and no message that names a control the phone layout hides.
async function interactionRules(browser, width) {
  const h = await host('sandbox', 'bellnote-browser-rules-' + width);
  const mcp = new Client('bellnote', 'agent', 'bellnote-browser-rules-' + width, h.stateDir, 'bellnote-rules-' + width, {registry});
  await mcp.initialize();
  const p = await page(browser, h, width), W = width + 'px: ';
  const go = label => (width < 500 ? phoneSection(p, label) : section(p, label));
  const dialogs = () => p.$$eval('dialog[open]', d => d.length);
  const theo = async () => (await mcp.call('bellnote.forms.get', {id: 'form-winter-concert'})).form.responses.find(r => r.child_id === 'child-theo').state;
  try {
    // 1. A double click on a destructive opener opens one confirmation and confirms nothing.
    await visit(p, 'view=forms&form=form-winter-concert');
    const withdraw = 'div.bn-item[data-child-id=child-theo] button:has-text("Withdraw answer")';
    await p.locator(withdraw).scrollIntoViewIfNeeded();
    const y0 = await p.evaluate(() => scrollY);
    await p.dblclick(withdraw); await p.waitForTimeout(400);
    check(W + 'a double click on "Withdraw answer" opens one confirmation and withdraws nothing', (await dialogs()) === 1 && (await theo()) === 'signed');
    await p.keyboard.press('Escape'); await closed(p);
    check(W + 'closing the confirmation keeps the place in the page and gives the focus back to "Withdraw answer"', Math.abs((await p.evaluate(() => scrollY)) - y0) <= 2 &&
      await p.evaluate(() => document.activeElement?.textContent === 'Withdraw answer'));
    // 2. Home: a double click on "Add money" opens one Add money sheet.
    await visit(p, 'view=home');
    await p.dblclick('.bn-attention .bn-item button:has-text("Add money")');
    await p.waitForSelector('dialog[open][data-operation="bellnote.lunch.topup"]', {timeout: 20000}); await p.waitForTimeout(400);
    check(W + 'a double click on Home\'s "Add money" opens one sheet', (await dialogs()) === 1);
    // 3. Partly typed amount: refused before anything is sent.
    let calls = 0; const count = r => { if (/\/api\/call/.test(r.url()) && /lunch\.topup/.test(r.postData() || '')) calls++; }; p.on('request', count);
    await p.fill('dialog[open] [data-money-for=amount_cents]', '12.3.4'); await p.click('dialog[open] .form-actions button.primary'); await p.waitForTimeout(300);
    check(W + 'a partly typed amount (12.3.4) is refused in the form and nothing is sent', calls === 0 && (await dialogs()) === 1 && await p.$eval('dialog[open] [data-money-for=amount_cents]', i => !i.validity.valid));
    // 4. A change made elsewhere: refused, then "Reload and keep my entries" puts the amount back and it can be sent.
    await p.fill('dialog[open] [data-money-for=amount_cents]', '20.00');
    const pv = (await mcp.call('bellnote.preferences.get')).version;
    await mcp.call('bellnote.preferences.update', {email_notices: true, expected_version: pv, request_id: 'rules-other-' + width});
    await p.press('dialog[open] [data-money-for=amount_cents]', 'Enter');
    const refused = await errorOf(p);
    check(W + 'Enter sends the form; a change made elsewhere refuses it as stale and offers "Reload and keep my entries"', refused.code === 'stale_version' && calls === 1 && await p.isVisible('dialog[open] button.bn-keep'), refused);
    await p.click('dialog[open] button.bn-keep');
    await p.waitForSelector('dialog[open][data-operation="bellnote.lunch.topup"]', {timeout: 20000}); await p.waitForTimeout(200);
    check(W + 'after "Reload and keep my entries" the same sheet is open again with $20.00 still typed', (await p.inputValue('dialog[open] [data-money-for=amount_cents]')) === '20.00' && (await dialogs()) === 1);
    const before = (await mcp.call('bellnote.lunch.account_get', {id: 'lunch-ines'})).account.balance_cents;
    await p.click('dialog[open] .form-actions button.primary'); await closed(p);
    const after = (await mcp.call('bellnote.lunch.account_get', {id: 'lunch-ines'})).account.balance_cents;
    check(W + 'the kept entry is sent against the current state: MCP reads the balance $20.00 higher', after - before === 2000, {before, after});
    await p.waitForTimeout(300);
    check(W + 'after saving, the focus is on the control that opened the sheet', await p.evaluate(() => /Add money/.test(document.activeElement?.textContent || '')));
    p.off('request', count);
    // 5. Partly typed time in the report form is refused before sending.
    await go('Attendance');
    await p.click('button:has-text("Report absence or late arrival")');
    await p.selectOption('dialog[open] [data-field=kind]', 'late').catch(() => {});
    const time = await p.$('dialog[open] [data-field=time_local]');
    if (time) { await time.fill('9:'); await p.click('dialog[open] .form-actions button.primary'); await p.waitForTimeout(200); }
    check(W + 'a partly typed time (9:) is refused in the report form', !time || (await time.evaluate(i => !i.validity.valid)) && (await dialogs()) === 1);
    await p.keyboard.press('Escape'); await closed(p);
    // 6. A filter stays on its page: the forms filter does not narrow Home or the badges.
    await go('Forms');
    const filter = await p.$('.bn-filter');
    if (filter) { await filter.fill('zzzz'); await p.waitForTimeout(150); }
    await go('Home');
    check(W + 'the forms filter does not narrow Home: three children and the same items that need attention', (await p.$$('.bn-kid')).length === 3 && (await p.$$('.bn-attention .bn-item')).length >= 2);
    // 7. Progress: while a request runs a bar shows at the top.
    const bar = await p.evaluate(() => { const a = document.querySelector('#app'); a.setAttribute('aria-busy', 'true'); const h = getComputedStyle(a, '::before').height; a.setAttribute('aria-busy', 'false'); return h; });
    check(W + 'while a request runs a progress bar shows at the top of the page', bar === '3px', bar);
    // 8. Messages never name a control the layout hides: Refresh is visible at this width.
    check(W + 'Refresh, which messages may name, is visible at this width', await p.isVisible('.bn-top button:has-text("Refresh")'));
    // 8b. The top row runs across the whole window above the menu and the page, as the reference portal's; the
    // menu below it is still the navigation landmark, and the page does not scroll sideways.
    const top = await p.evaluate(() => { const r = document.querySelector('.bn-top')?.getBoundingClientRect(), nav = document.querySelector('nav[aria-label="Bellnote navigation"]'),
      n = nav && nav.getClientRects().length ? nav.getBoundingClientRect().top : null, t = document.querySelector('.bn-title').getBoundingClientRect().top;
      return {top: r && r.top, left: r && r.left, w: r && r.width, h: r && r.height, brand: !!document.querySelector('.bn-top .brand h1'), refresh: !!document.querySelector('.bn-top button'), nav: !!nav, navTop: n, titleTop: t, header: !!document.querySelector('.bn-top header, .bn-top footer') || document.querySelector('.bn-top').tagName !== 'DIV'}; });
    check(W + 'a top row across the window holds the brand and Refresh, with the menu and the page title below it; the menu is still the navigation landmark', top.top === 0 && top.left === 0 && Math.abs(top.w - width) <= 1 && top.h >= 40 && top.brand && top.refresh && top.nav && !top.header && (top.navTop === null ? width < 500 : top.navTop >= top.top + top.h - 1) && top.titleTop >= top.top + top.h - 1, top);
    check(W + 'the page does not scroll sideways with the top row', await noOverflow(p));
    // 9. The menu (phone) or a dialog opener pressed twice opens one copy.
    if (width < 500) { await p.dblclick('.bn-top .bn-menu-btn'); await p.waitForTimeout(400); check(W + 'a double tap on the menu button opens one menu and leaves it open', (await p.$$('dialog.bn-drawer[open]')).length === 1); await p.keyboard.press('Escape'); }
    if (width < 500) {
      // A double tap on a touch screen: the second tap lands on the confirmation that the first one opened.
      const tc = await browser.newContext({viewport: {width, height: 844}, hasTouch: true, isMobile: true}), t = await tc.newPage();
      t.on('pageerror', e => consoleErrors.push(width + ': ' + e.message));
      await t.goto(h.accessUrl); await settled(t);
      await visit(t, 'view=forms&form=form-winter-concert');
      await t.locator(withdraw).scrollIntoViewIfNeeded(); await t.waitForTimeout(100);
      const box = await t.locator(withdraw).boundingBox();
      await t.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await t.waitForTimeout(60);
      const second = await t.evaluate(() => { const d = document.querySelector('dialog[open]'); return d ? [...d.querySelectorAll('button')].map(b => { const r = b.getBoundingClientRect(); return [b.textContent, r.x + r.width / 2, r.y + r.height / 2]; }) : []; });
      // the second tap at the same place, wherever the new dialog's buttons are; and then on its confirm button itself, 80 ms later
      await t.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await t.waitForTimeout(80);
      const confirm = second.find(x => /Withdraw/.test(x[0]) && x[0] !== 'Withdraw answer') || second.at(-1);
      if (confirm && Math.hypot(confirm[1] - (box.x + box.width / 2), confirm[2] - (box.y + box.height / 2)) < 40) { await t.touchscreen.tap(confirm[1], confirm[2]); await t.waitForTimeout(80); }
      await t.waitForTimeout(400);
      check(W + 'a double tap on "Withdraw answer" opens one confirmation and withdraws nothing', (await t.$$eval('dialog[open]', d => d.length)) === 1 && (await theo()) === 'signed');
      await tc.close();
    }
    check(W + 'no browser JavaScript errors in the interaction rules', !consoleErrors.some(x => x.startsWith(width + ':')), consoleErrors);
  } finally { await p.context().close(); await mcp.close(); await h.stop(); }
}

async function run() {
  fs.mkdirSync(out, {recursive: true});
  const browser = await chromium.launch();
  const h = await host('sandbox', 'bellnote-browser');
  const mcp = new Client('bellnote', 'agent', 'bellnote-browser', h.stateDir, 'bellnote-browser-check', {registry});
  const infra = new Client('bellnote', 'infra', 'bellnote-browser', h.stateDir, 'bellnote-browser-infra', {registry});
  try {
    await mcp.initialize(); await infra.initialize();
    await formStates(browser, h);
    for (const width of [1280, 390]) await clickThrough(browser, h, width);
    for (const width of [1280, 390]) await interactionRules(browser, width);
    const p = await page(browser, h, 1280);
    check('Host serves the App-owned page and Home lists three children', (await p.$$('.bn-kid')).length === 3);
    check('Home lists the children as one table row each (child, grade and school, today, way home, lunch balance), not a card grid', (await p.$$('table.bn-kids tbody tr.bn-kid')).length === 3 &&
      JSON.stringify(await p.$$eval('table.bn-kids thead th', t => t.map(x => x.textContent).filter(Boolean))) === JSON.stringify(['Child', 'Grade and school', 'Today', 'Way home', 'Lunch balance']));
    check('Home shows what needs attention (changed form, unanswered form, low balance)', (await p.$$('.bn-attention .bn-item')).length === 3);
    check('The sidebar foot names the signed-in guardian, not a placeholder', (await p.textContent('.sidebar-foot')).includes('Maya Chen') && !(await p.textContent('body')).includes('Personal workspace') && !(await p.textContent('body')).includes('Local preview'));
    check('No status line is shown before any write', !(await p.isVisible('#status')));
    check('Navigation badges: 2 forms to answer, notifications of the week, low lunch balance', (await navCount(p, 'forms')) === '2' && Number(await navCount(p, 'notices')) > 0 && (await navCount(p, 'lunch')) === 'Low');
    const attention = await p.$$eval('.bn-attention .bn-item button.primary', b => b.map(x => x.textContent));
    check('Each item that needs attention has a specific primary action and forms carry a due chip', JSON.stringify(attention) === JSON.stringify(['Review and sign again', 'Sign for Ines', 'Add money']) && (await p.$$('.bn-attention .bn-due')).length === 2, attention);
    const homeShape = await p.evaluate(() => ({title: document.querySelector('.bn-title')?.innerText.trim(), greet: [...document.querySelectorAll('.bn-greet p')].map(x => x.textContent),
      found: document.querySelector('.bn-found')?.textContent, nulls: /\bnull\b|\bundefined\b/.test(document.body.innerText), actionRight: [...document.querySelectorAll('.bn-attention .bn-item')].every(i => { const b = i.querySelector('button.primary'); return b && b.getBoundingClientRect().right > i.getBoundingClientRect().right - 40; })}));
    check('Home opens as the reference portal\'s first page: page title, greeting band, notes with the action at the right, then "3 children were found." over the table', homeShape.title === 'Home' && homeShape.greet[0] === 'Hello, Maya.' &&
      /^Today is Tuesday, November 17\. 3 children at /.test(homeShape.greet[1]) && homeShape.found === '3 children were found.' && homeShape.actionRight && !homeShape.nulls, homeShape);
    check('Home puts what needs attention before the children', await p.evaluate(() => document.querySelector('.bn-attention').compareDocumentPosition(document.querySelector('.bn-kid')) & Node.DOCUMENT_POSITION_FOLLOWING));
    // Home -> Add money opens the Lunch sheet for Ines directly; a change made elsewhere makes it stale.
    await p.click('.bn-attention .bn-item button:has-text("Add money")');
    await p.waitForSelector('dialog[open][data-operation="bellnote.lunch.topup"]', {timeout: 20000});
    check('Home "Add money" opens the Add money sheet for Ines with her balance and alert', (await p.textContent('dialog[open] .bn-band')).includes('Ines Okafor') && (await p.textContent('dialog[open] .bn-band')).includes('$3.10') && (await p.getAttribute('[data-balance]', 'data-balance')) === '310');
    await p.fill('dialog[open] [data-money-for=amount_cents]', '20');
    check('The pay button names the amount and a total line shows it', (await p.textContent('dialog[open] .form-actions button.primary')) === 'Pay $20.00' && (await p.textContent('dialog[open] .bn-total')).includes('$20.00'));
    let hv = (await mcp.call('bellnote.preferences.get')).version;
    check('Independent MCP write while the Home-opened sheet is open', (await mcp.call('bellnote.preferences.update', {email_notices: false, expected_version: hv, request_id: 'mcp-pref-home-sheet'})).status === 'committed');
    await submitDialog(p);
    const homeStale = await errorOf(p);
    check('The Home-opened top-up is refused as stale in parent wording and charges nothing', homeStale.code === 'stale_version' && /Nothing was sent/.test(homeStale.text) && (await mcp.call('bellnote.lunch.account_get', {id: 'lunch-ines'})).account.balance_cents === 310, homeStale);
    await p.click('dialog[open] .form-actions button:not(.primary)'); await settled(p);
    await section(p, 'Home');
    await shot(p, 'desktop-home');

    // W1: report an absence with a hostile reason, then cancel it.
    await section(p, 'Attendance');
    await p.click('button.bn-row[data-child-id=child-theo]'); await settled(p);
    const cal = await p.evaluate(() => ({heads: [...document.querySelector('table.bn-month thead tr').children].map(x => x.textContent), cells: [...document.querySelectorAll('table.bn-month tbody tr')].map(r => r.children.length),
      weekend: document.querySelector('.bn-cell[data-date="2026-11-14"]')?.className}));
    check('Attendance calendar is a month table with one row per week, Sunday to Saturday, weekends greyed', JSON.stringify(cal.heads) === JSON.stringify(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']) && cal.cells.length >= 6 && cal.cells.every(n => n === 7) && /weekend/.test(cal.weekend), cal);
    check('Attendance shows a month calendar marking only exceptions, with a legend and counts, not a card per day', !(await p.$('.bn-day.marked')) && (await p.getAttribute('.bn-cell[data-date="2026-11-12"]', 'class')).includes('late') &&
      (await p.getAttribute('.bn-cell[data-date="2026-11-13"]', 'class')).trim() === 'bn-cell' && (await p.getAttribute('.bn-cell[data-date="2026-11-26"]', 'class')).includes('off') && (await p.$$('.bn-legend span')).length === 6 && (await p.textContent('.bn-summary')).includes('not fully present'));
    const now0 = await nowCard(p);
    check('Attendance opens on the status now, above the calendar and within the first 900 px: today in words, "No report sent for today or the coming days", the report action beside it', now0.aboveCalendar && now0.bottom <= 900 &&
      /Not marked yet today/.test(now0.text) && /No report sent for today or the coming days/.test(now0.text) && JSON.stringify(now0.primary) === JSON.stringify(['Report absence or late arrival']), now0);
    await p.click('.bn-now button:has-text("Report absence or late arrival")');
    await p.selectOption('dialog[open] [data-field=start]', '2026-11-18');
    await p.fill('dialog[open] [data-field=reason]', HOSTILE);
    await shot(p, 'desktop-report-form');
    await submitDialog(p); await closed(p);
    const reports = (await mcp.call('bellnote.absences.list', {child_id: 'child-theo', state: 'submitted'})).reports;
    const report = reports.find(r => r.dates[0] === '2026-11-18');
    check('W1 browser report commits; MCP reads it with the exact reason', report && report.reason === HOSTILE, reports);
    const row = 'div[data-report-id="' + report.id + '"]';
    check('Hostile text is shown as text and never executed', (await p.textContent(row)).includes('<img src=x') && !(await p.$(row + ' img, ' + row + ' b')) && !(await p.evaluate(() => window.__bellnoteXss)));
    check('Success is announced in a visible banner', (await p.textContent('#status')) === 'Report sent to the school.' && await p.isVisible('#status'));
    const now1 = await nowCard(p);
    check('After sending, the status at the top names the report, its state and until when it can be cancelled, with Cancel report beside it', now1.report === report.id && /Absence · Wed, Nov 18/.test(now1.text) &&
      /Sent to the school office; you can cancel until Wed 8:30 AM/.test(now1.text) && now1.cancel && now1.bottom <= 900, now1);
    await p.reload(); await settled(p);
    const now2 = await nowCard(p);
    check('After a reload the same report and state are at the top', now2.report === report.id && now2.text === now1.text, now2);
    check('The calendar marks the reported day ahead and the report says until when it can be cancelled', (await p.getAttribute('.bn-cell[data-date="2026-11-18"]', 'class')).includes('reported') && (await p.textContent(row)).includes('You can cancel until Wed 8:30 AM'));
    await p.click('button:has-text("Report absence or late arrival")');
    await p.selectOption('dialog[open] [data-field=start]', '2026-11-18');
    await p.fill('dialog[open] [data-field=reason]', 'Again');
    await submitDialog(p);
    const overlapText = await errorOf(p);
    check('An overlapping report is refused in parent wording: 12-hour time and nothing sent', overlapText.code === 'conflict' && /at 7:00 AM/.test(overlapText.text) && !/07:00/.test(overlapText.text) && /Nothing was sent\./.test(overlapText.text), overlapText);
    await p.click('dialog[open] .form-actions button:not(.primary)'); await p.waitForTimeout(100);
    await p.click('.bn-now [data-now-report] button:has-text("Cancel report")');
    check('Cancel report at the top opens the confirmation for that report', (await p.getAttribute('dialog[open]', 'data-operation')) === 'bellnote.absences.cancel' && (await p.textContent('dialog[open]')).includes('Wed, Nov 18'));
    await submitDialog(p); await closed(p);
    check('After cancelling, the top says no report is sent for the coming days', /No report sent for today or the coming days/.test((await nowCard(p)).text));
    check('W1 cancel through the confirmation commits; MCP reads cancelled', (await mcp.call('bellnote.absences.list', {id: report.id})).reports[0].state === 'cancelled');
    check('The cancellation is confirmed in the banner', /Report cancelled/.test(await p.textContent('#status')));
    check('A fully cancelled report still names its day', (await p.textContent(row + ' strong')).includes('Wed, Nov 18'));
    await p.click('button.bn-row[data-child-id=child-ines]'); await settled(p);
    const nowInes = await nowCard(p), inesRep = (await mcp.call('bellnote.absences.list', {child_id: 'child-ines', state: 'submitted'})).reports[0];
    check('Ines: the next report (Mon–Wed, Nov 23–25, sent to the office) is at the top with its cancel action, as MCP reads it', nowInes.report === inesRep.id && inesRep.dates.join() === '2026-11-23,2026-11-24,2026-11-25' &&
      /Absence · Mon, Nov 23, Tue, Nov 24, Wed, Nov 25/.test(nowInes.text) && nowInes.cancel, {nowInes, inesRep});
    await p.click('button.bn-row[data-child-id=child-nico]'); await settled(p);
    const nowNico = await nowCard(p);
    check('Nico (not custodial): the top says who sends reports and offers no report action', nowNico.primary.length === 0 && /Reports are sent by Sam Reyes/.test(nowNico.text), nowNico);
    await p.click('button.bn-row[data-child-id=child-theo]'); await settled(p);
    await shot(p, 'desktop-attendance');

    // W2: sign the changed form again; withdraw another answer.
    await section(p, 'Forms');
    check('Forms opens on the first form to do', (await p.getAttribute('article[data-form-id]', 'data-form-id')) === 'form-aquarium');
    check('The form says "Review needed" at the top, shows the fee as an item / price table and puts the sign action under the title', (await p.textContent('[data-form-state]')) === 'Review needed' &&
      (await p.textContent('.bn-table')).includes('Grade 3 aquarium trip fee') && (await p.textContent('.bn-actionbar')).includes('Review and sign again'));
    check('The forms list says who still has to answer', (await p.textContent('button[data-form-id=form-winter-concert]')).includes('Ines · needs your signature'));
    // Sign the changed form from Home: the action opens the answer sheet directly.
    await section(p, 'Home');
    await p.click('.bn-attention .bn-item button:has-text("Review and sign")');
    await p.waitForSelector('dialog[open][data-operation="bellnote.forms.respond"]', {timeout: 20000});
    check('Home "Review and sign" opens the answer sheet of that form', (await p.getAttribute('article[data-form-id]', 'data-form-id')) === 'form-aquarium');
    check('Answer sheet prefills the earlier answers', (await p.inputValue('dialog[open] [data-question=q-emergency]')) === '555-0100');
    await p.selectOption('dialog[open] [data-question=q-lunch]', 'bring_own');
    await submitDialog(p); await closed(p);
    const aq = (await mcp.call('bellnote.forms.get', {id: 'form-aquarium'})).form.responses[0];
    check('W2 browser signature on version 2 commits; MCP reads signed, no second payment', aq.state === 'signed' && aq.form_version === 2 && aq.answers['q-lunch'] === 'bring_own' && aq.payment_ids.length === 1, aq);
    await p.click('button[data-form-id=form-winter-concert]'); await settled(p);
    await p.click('div.bn-item[data-child-id=child-theo] button:has-text("Withdraw answer")');
    await submitDialog(p); await closed(p);
    const wc = (await mcp.call('bellnote.forms.get', {id: 'form-winter-concert'})).form.responses.find(r => r.child_id === 'child-theo');
    check('W2 browser withdrawal commits; MCP reads withdrawn and the fee refunded', wc.state === 'withdrawn' && (await mcp.call('bellnote.payments.list', {child_id: 'child-theo'})).payments.find(x => x.object_id === wc.id).status === 'refunded');
    check('The withdrawal is confirmed in the banner and the row offers signing again', /fee is refunded/.test(await p.textContent('#status')) && (await p.textContent('div.bn-item[data-child-id=child-theo]')).includes('Sign for Theo'));
    await p.click('button[data-form-id=form-k-band]'); await settled(p);
    check('Signing is not offered where the right belongs to another guardian; a panel says who signs', !(await p.$('.detail button:has-text("Sign for")')) && (await p.textContent('div.bn-item[data-child-id=child-nico] .bn-panel')).includes('Signing for Nico is with Sam Reyes') && (await p.textContent('[data-form-state]')) === 'View only');
    const formFlow = await p.evaluate(() => ({facts: [...document.querySelectorAll('.detail dl.bn-facts dt')].map(x => x.textContent), boxed: document.querySelectorAll('.detail .bn-card').length, sections: document.querySelectorAll('.detail section.bn-sec').length}));
    check('A form reads as one flowing column: a details band (due, event, version, fee, for) and divided sections, not boxed cards', JSON.stringify(formFlow.facts) === JSON.stringify(['Due', 'Event', 'Version', 'Fee', 'For']) && formFlow.boxed === 0 && formFlow.sections >= 3, formFlow);
    await shot(p, 'desktop-forms');

    // W3: add a pickup person, change and cancel a way home.
    await section(p, 'Pickup');
    check('Pickup lists guardians first, folds removed and declined people, and gives restrictions their own card', (await p.$$eval('h3:has-text("Who may collect") + .bn-items > .bn-item strong', s => s.map(x => x.textContent))).join('|') === 'Maya Chen (you)|Dana Okafor|Rosa Delgado' &&
      (await p.textContent('details[data-group=earlier-people] summary')) === 'Earlier and declined (3)' && (await p.textContent('div[data-restriction-id]')).includes('Not allowed to collect') && (await p.$$('.bn-card')).length >= 3);
    check('Way home shows today, tomorrow and changed days; the rest are folded', (await p.$$('.bn-card > .bn-items > div[data-date]')).length === 5 && (await p.textContent('details[data-group=all-days] summary')).startsWith('Show 6 more days'));
    await p.click('button:has-text("Add pickup person")');
    check('The add-person form asks for name, relationship and phone only (no school ID field)', !(await p.$('dialog[open] [data-field=person_id]')) &&
      (await p.$$eval('dialog[open] label.field > span', s => s.map(x => x.textContent))).join('|') === 'Full name *|Relationship to the child *|Phone number *');
    await p.fill('dialog[open] [data-field=name]', 'Hostile Phone');
    await p.fill('dialog[open] [data-field=relationship]', 'neighbor');
    await p.fill('dialog[open] [data-field=phone]', '<img src=x onerror=alert(1)>');
    let calls = 0; const countCalls = r => { if (new URL(r.url()).pathname === '/api/call') calls++; }; p.on('request', countCalls);
    await submitDialog(p); await p.waitForTimeout(300);
    const phoneCheck = await p.$eval('dialog[open] [data-field=phone]', e => ({valid: e.validity.valid, mismatch: e.validity.patternMismatch, message: e.validationMessage}));
    check('A malformed phone number is stopped in the form, naming the phone field, and nothing is sent', phoneCheck.mismatch && phoneCheck.message.length > 0 && calls === 0, phoneCheck);
    p.off('request', countCalls);
    await p.fill('dialog[open] [data-field=name]', 'June Park');
    await p.fill('dialog[open] [data-field=relationship]', 'neighbor');
    await p.fill('dialog[open] [data-field=phone]', '555-0166');
    await submitDialog(p); await closed(p);
    const june = (await mcp.call('bellnote.pickup.get', {id: 'child-theo'})).pickup_people.find(x => x.display_name === 'June Park');
    check('W3 browser add commits; MCP reads the person waiting for review', june?.status === 'pending_review');
    check('The new person appears in the list as waiting for the office, and the banner says it went to the office', (await p.textContent('div[data-person-id="' + june.id + '"]')).includes('Waiting for the office') && /sent to the school office/.test(await p.textContent('#status')));
    // "Change a day's way home": the day is chosen in the form; a change made elsewhere makes it stale.
    await p.click('button:has-text("Change a day’s way home")');
    const days19 = await p.$$eval('dialog[open] [data-field=date] option', o => o.map(x => x.value));
    check('"Change a day" offers the coming days with their cut-offs', days19.includes('2026-11-19') && days19.includes('2026-11-17'), days19);
    await p.selectOption('dialog[open] [data-field=date]', '2026-11-19');
    await p.selectOption('dialog[open] [data-field=mode]', 'walker');
    hv = (await mcp.call('bellnote.preferences.get')).version;
    await mcp.call('bellnote.preferences.update', {email_notices: true, expected_version: hv, request_id: 'mcp-pref-change-day'});
    await submitDialog(p);
    const dayStale = await errorOf(p);
    check('"Change a day" is refused as stale after a change elsewhere, and nothing is changed', dayStale.code === 'stale_version' && (await mcp.call('bellnote.pickup.get', {id: 'child-theo'})).days.find(d => d.date === '2026-11-19').plan.source === 'default', dayStale);
    await p.click('dialog[open] .form-actions button:not(.primary)'); await settled(p);
    await p.click('button:has-text("Change a day’s way home")');
    await p.selectOption('dialog[open] [data-field=date]', '2026-11-19');
    await p.selectOption('dialog[open] [data-field=mode]', 'walker');
    await submitDialog(p); await closed(p);
    check('"Change a day" commits after the page re-read the account; MCP reads Thursday as walking', (await mcp.call('bellnote.pickup.get', {id: 'child-theo'})).days.find(d => d.date === '2026-11-19').plan.mode === 'walker' && (await p.textContent('div[data-date="2026-11-19"]')).includes('Walks home'));
    await p.click('div[data-date="2026-11-19"] button:has-text("Cancel change")');
    await submitDialog(p); await closed(p);
    check('Cancelling that change commits', (await mcp.call('bellnote.pickup.get', {id: 'child-theo'})).days.find(d => d.date === '2026-11-19').plan.source === 'default');
    await p.click('div[data-date="2026-11-18"] button:has-text("Change")');
    await p.selectOption('dialog[open] [data-field=mode]', 'pickup');
    await p.selectOption('dialog[open] [data-field=person_id]', 'person-rosa');
    await p.fill('dialog[open] [data-field=note]', 'Dentist, Rosa collects');
    await submitDialog(p); await closed(p);
    let plan = (await mcp.call('bellnote.pickup.get', {id: 'child-theo'})).days.find(d => d.date === '2026-11-18').plan;
    check('W3 browser way-home change commits; MCP plan names Rosa', plan.source === 'dismissal_change' && plan.person_id === 'person-rosa');
    check('The day row shows the new way home', (await p.textContent('div[data-date="2026-11-18"]')).includes('Picked up by Rosa Delgado'));
    await p.click('div[data-date="2026-11-18"] button:has-text("Cancel change")');
    await submitDialog(p); await closed(p);
    plan = (await mcp.call('bellnote.pickup.get', {id: 'child-theo'})).days.find(d => d.date === '2026-11-18').plan;
    check('W3 browser cancel commits; MCP plan is the default again', plan.source === 'default');
    await p.click('button.bn-row[data-child-id=child-nico]'); await settled(p);
    check('Non-custodial child: no pickup list and no controls, an info panel says why', (await p.textContent('.detail .bn-panel')).includes('shared only with custodial guardians') && !(await p.$('.detail button:has-text("Add pickup person")')));
    await p.click('button.bn-row[data-child-id=child-theo]'); await settled(p);
    await shot(p, 'desktop-pickup');

    // W4: a refused top-up, a stale form, a retried top-up after a lost response, settings.
    await section(p, 'Lunch');
    const seen = []; const record = r => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/')) seen.push(u.pathname === '/api/call' ? JSON.parse(r.postData()).name : u.pathname); };
    p.on('request', record);
    await p.click('button.bn-row[data-child-id=child-ines]'); await settled(p);
    p.off('request', record);
    check('Choosing another child re-reads that child\'s Lunch view (school, account, menu, payment methods), not the children list', JSON.stringify(seen.sort()) === JSON.stringify(['bellnote.lunch.account_get', 'bellnote.menu.list', 'bellnote.preferences.get', 'bellnote.schools.get']) &&
      (await p.getAttribute('[data-balance]', 'data-balance')) === '310', seen);
    await p.click('button:has-text("Add money")');
    // Only a plain dollar amount is accepted; anything else is stopped at the field and nothing is sent.
    let topups = 0; const countTopups = r => { if (new URL(r.url()).pathname === '/api/call' && JSON.parse(r.postData()).name === 'bellnote.lunch.topup') topups++; };
    p.on('request', countTopups);
    const refusedAmounts = [];
    for (const typed of ['1,50', '7,5', '1e3', '12.345', '-5', ' 5', '5 ', '', '$5', '.5']) {
      await p.fill('dialog[open] [data-money-for=amount_cents]', typed);
      await submitDialog(p); await p.waitForTimeout(100);
      const state = await p.$eval('dialog[open] [data-money-for=amount_cents]', e => ({valid: e.validity.valid, cents: e.form.querySelector('[data-field=amount_cents]').value}));
      if (state.valid || state.cents !== '') refusedAmounts.push({typed, ...state});
    }
    await p.fill('dialog[open] [data-money-for=amount_cents]', '12.5');
    const cents = await p.$eval('dialog[open] [data-field=amount_cents]', e => e.value);
    p.off('request', countTopups);
    check('The dollar field refuses anything but a plain amount with at most two decimals, sends nothing, and reads 12.5 as 1250 cents', refusedAmounts.length === 0 && topups === 0 && cents === '1250', {refusedAmounts, topups, cents});
    await p.fill('dialog[open] [data-money-for=amount_cents]', '2.00');
    await submitDialog(p);
    const refusal = await errorOf(p);
    await shot(p, 'desktop-topup-refused');
    check('A refusal stays in the form with the App message (no protocol code shown)', refusal.code === 'amount_out_of_range' && refusal.text === 'A top-up must be between $5.00 and $200.00.' &&
      (await p.$eval('dialog[open] .form-error', e => getComputedStyle(e, '::before').content)) === 'none', refusal);
    check('No false success after a refusal', (await p.isVisible('dialog[open]')) && (await p.textContent('#status')) !== 'Lunch account topped up.');
    // Another client changes the account while this form is open.
    const v = (await mcp.call('bellnote.preferences.get')).version;
    check('Independent MCP write commits while the form is open', (await mcp.call('bellnote.preferences.update', {email_notices: true, expected_version: v, request_id: 'mcp-pref-browser'})).status === 'committed');
    await p.fill('dialog[open] [data-money-for=amount_cents]', '20.00');
    await submitDialog(p);
    const conflict = await errorOf(p);
    check('A stale form shows the conflict instead of overwriting', conflict.code === 'stale_version', conflict);
    check('Nothing was charged by the stale form', (await mcp.call('bellnote.lunch.account_get', {id: 'lunch-ines'})).account.balance_cents === 310);
    await p.click('dialog[open] .form-actions button:not(.primary)');
    await p.click('.bn-top button:has-text("Refresh")'); await settled(p);
    // Lose the response of the first submit: the request reaches the Host, the page never sees the answer.
    // The retry is held back for a moment, so the form can be read while it is in flight.
    let dropped = 0, sentIds = [];
    await p.route('**/api/call', async route => {
      const body = JSON.parse(route.request().postData() || '{}');
      if (body.name === 'bellnote.lunch.topup') sentIds.push(body.arguments.request_id);
      if (body.name === 'bellnote.lunch.topup' && !dropped) { dropped++; await route.fetch(); return route.abort('connectionreset'); }
      if (body.name === 'bellnote.lunch.topup') await new Promise(r => setTimeout(r, 1200));
      return route.continue();
    });
    await p.click('button:has-text("Add money")');
    await p.fill('dialog[open] [data-money-for=amount_cents]', '20.00');
    await p.selectOption('dialog[open] [data-field=payment_method_id]', 'pm-0001');
    await submitDialog(p);
    const lost = await errorOf(p);
    check('A lost response is reported in plain words, not shown as success', lost.code === 'request_failed' && /may not have arrived/.test(lost.text), lost);
    await submitDialog(p); await p.waitForTimeout(400);
    const inFlight = await p.$eval('dialog[open] .form-error', e => e.textContent).catch(() => 'dialog closed early');
    check('While the retry is in flight the earlier message is not shown again', inFlight === '', inFlight);
    await closed(p);
    await p.unroute('**/api/call');
    const ines = await mcp.call('bellnote.lunch.account_get', {id: 'lunch-ines'});
    check('Retry of the unchanged form reuses its request ID and commits once', sentIds.length === 2 && sentIds[0] === sentIds[1] && ines.account.balance_cents === 2310 &&
      ines.transactions.filter(x => x.kind === 'topup' && x.request_id === sentIds[0]).length === 1, {sentIds, balance: ines.account.balance_cents});
    check('The page shows the new balance', (await p.getAttribute('[data-balance]', 'data-balance')) === '2310');
    check('The statement lists each line with the running balance after it', (await p.$$('.bn-run')).length > 0 && (await p.textContent('tr[data-transaction-id] .bn-run')) === '$23.10');
    const lunchLayout = await p.evaluate(() => ({heads: [...document.querySelectorAll('table.bn-statement thead th')].map(x => x.textContent), facts: [...document.querySelectorAll('.bn-account dl.bn-facts dt')].map(x => x.textContent),
      menu: [...document.querySelectorAll('table.bn-menu thead th')].map(x => x.textContent), wide: document.querySelector('table.bn-statement').getBoundingClientRect().width / document.querySelector('.bn-page').clientWidth}));
    check('Lunch: the account in one band with a definition list, the statement as a full-width table (date, balance, description, amount) and the menu as a table', JSON.stringify(lunchLayout.heads) === JSON.stringify(['Date', 'Balance', 'Description', 'Amount']) &&
      JSON.stringify(lunchLayout.facts) === JSON.stringify(['Low-balance alert', 'Daily limit', 'Meal restrictions', 'Top-ups']) && JSON.stringify(lunchLayout.menu) === JSON.stringify(['Day', 'Menu']) && lunchLayout.wide > 0.85 && !(await p.$('.bn-stat')), lunchLayout);
    await p.click('button:has-text("Alerts and limits")');
    await p.fill('dialog[open] [data-money-for=low_balance_threshold_cents]', '8.00');
    await p.fill('dialog[open] [data-money-for=daily_limit_cents]', '');
    // A request the Host turns down (here an ended session) is not reported as "no answer".
    await p.route('**/api/call', route => JSON.parse(route.request().postData() || '{}').name === 'bellnote.lunch.settings_update'
      ? route.fulfill({status: 401, contentType: 'application/json', body: JSON.stringify({error: 'Open the access link printed by the Host'})}) : route.continue());
    await submitDialog(p);
    const ended = await errorOf(p);
    await p.unroute('**/api/call');
    check('A Host refusal without a code says the page could not send it and to reload, not that Bellnote did not answer', ended.code === 'request_failed' &&
      /could not send the request \(Open the access link printed by the Host\)\. Reload the page/.test(ended.text) && !/did not answer/.test(ended.text), ended);
    await submitDialog(p); await closed(p);
    const acct = (await mcp.call('bellnote.lunch.account_get', {id: 'lunch-ines'})).account;
    check('W4 browser settings commit; MCP reads the threshold and no limit', acct.low_balance_threshold_cents === 800 && acct.daily_limit_cents === null);
    // An independent scenario event, then Refresh.
    const snap = await infra.call('env.snapshot');
    const applied = await infra.call('env.apply_event', {expected_version: snap.version, event: {event_id: 'ev-browser-charge', at: '2026-11-17T07:20:00-08:00', operation: 'bellnote.lunch.charged',
      payload: {transaction_id: 'tx-browser-1', child_id: 'child-ines', kind: 'purchase', amount_cents: -425, item: 'Peanut noodle bowl', allergens: ['peanut', 'wheat', 'soy']}}});
    check('Independent scenario event commits', applied.status === 'committed' || applied.status === 'ready', applied);
    await p.click('.bn-top button:has-text("Refresh")'); await settled(p);
    check('Refresh shows the cafeteria charge, flagged as restricted', (await p.textContent('tr[data-transaction-id=tx-browser-1]')).includes('Restricted for Ines') && (await p.getAttribute('[data-balance]', 'data-balance')) === '1885');
    await shot(p, 'desktop-lunch');
    await p.reload(); await settled(p);
    check('Reload keeps the view and the committed balance', (await p.getAttribute('[data-balance]', 'data-balance')) === '1885');

    // Account: preferences through the shared form.
    await section(p, 'Account');
    const acctTabs = await p.$$eval('.bn-tabs [role=tab]', t => t.map(x => x.textContent + (x.getAttribute('aria-selected') === 'true' ? '*' : '')));
    check('Account is one page with tabs, as the reference\'s My Preferences: Family and rights first', JSON.stringify(acctTabs) === JSON.stringify(['Family and rights*', 'Notifications by email', 'Payment methods', 'Payments']), acctTabs);
    await p.focus('.bn-tabs [aria-selected=true]'); await p.keyboard.press('ArrowRight');
    check('Arrow keys move between the tabs and keep the focus on the tab', (await p.evaluate(() => document.activeElement?.dataset.tab)) === 'email' && (await p.evaluate(() => location.hash)) === '#view=account&tab=email');
    await p.reload(); await settled(p);
    check('A reload keeps the Account tab', (await p.getAttribute('.bn-tabs [aria-selected=true]', 'data-tab')) === 'email');
    await p.click('.detail button:has-text("Edit")');
    await p.selectOption('dialog[open] [data-field=email_notices]', 'false');
    await p.selectOption('dialog[open] [data-field=default_payment_method_id]', 'pm-0002');
    await submitDialog(p); await closed(p);
    const prefs = (await mcp.call('bellnote.preferences.get')).preferences;
    check('Preferences commit; MCP reads them', prefs.email_notices === false && prefs.default_payment_method_id === 'pm-0002');
    await p.click('.bn-tabs [data-tab=family]');
    const rightsText = await p.textContent('div.bn-item[data-child-id=child-nico]');
    await p.click('.bn-tabs [data-tab=payments]');
    check('Account states rights as sentences, never as tokens, and totals the payments below the list', rightsText.includes('Forms for Nico are signed by Sam Reyes') && !/\bcustodial\b|can_sign|can_pay/.test(rightsText) && (await p.textContent('.detail')).includes('Refunded') && (await p.textContent('.bn-totals')).includes('Net:'));
    const payHeads = await p.$$eval('table.bn-payments thead th', t => t.map(x => x.textContent));
    check('Payments are a table in the order of a school billing page: amount, date, comment, then how and status', JSON.stringify(payHeads) === JSON.stringify(['Amount', 'Date', 'Comment', 'Paid with', 'Status']) && (await p.$$('table.bn-payments tbody tr[data-payment-id]')).length >= 3, payHeads);
    await shot(p, 'desktop-account');
    // Another Agent connection changes a preference; moving between views shows it, and an unchanged save keeps it.
    let pv = (await mcp.call('bellnote.preferences.get')).version;
    check('Another client turns email copies on', (await mcp.call('bellnote.preferences.update', {email_notices: true, expected_version: pv, request_id: 'mcp-pref-other-1'})).status === 'committed');
    await section(p, 'Home'); await section(p, 'Account');
    check('Coming back to Account opens the tab last shown', (await p.getAttribute('.bn-tabs [aria-selected=true]', 'data-tab')) === 'payments');
    await p.click('.bn-tabs [data-tab=email]');
    check('After moving between views the Account view shows the other client\'s change', (await p.textContent('.detail')).includes('Email copies on'));
    await p.click('.detail button:has-text("Edit")');
    check('The preferences form is prefilled with the current value', (await p.inputValue('dialog[open] [data-field=email_notices]')) === 'true');
    await submitDialog(p); await closed(p);
    let after = (await mcp.call('bellnote.preferences.get')).preferences;
    check('Saving the unchanged form keeps the other client\'s change', after.email_notices === true && after.default_payment_method_id === 'pm-0002', after);
    // A change made while the form is open: the save is refused as stale and nothing is overwritten.
    await p.click('.detail button:has-text("Edit")');
    pv = (await mcp.call('bellnote.preferences.get')).version;
    check('Another client turns email copies off while the form is open', (await mcp.call('bellnote.preferences.update', {email_notices: false, expected_version: pv, request_id: 'mcp-pref-other-2'})).status === 'committed');
    await p.selectOption('dialog[open] [data-field=default_payment_method_id]', 'pm-0001');
    await submitDialog(p);
    const prefConflict = await errorOf(p);
    after = (await mcp.call('bellnote.preferences.get')).preferences;
    check('The stale preferences form shows the conflict and the other client\'s change stays', prefConflict.code === 'stale_version' && after.email_notices === false && after.default_payment_method_id === 'pm-0002', {prefConflict, after});
    await p.click('dialog[open] .form-actions button:not(.primary)');
    await section(p, 'Home'); await section(p, 'Account');
    check('Moving between views then shows email copies off', (await p.textContent('.detail')).includes('Email copies off'));
    await section(p, 'Notifications');
    await p.click('button.bn-row[data-notice-id]'); await settled(p);
    check('Notifications list and reader render, grouped by day with kind icons and at most 20 rows first', (await p.$$('button.bn-row[data-notice-id]')).length === 20 && Boolean(await p.$('article[data-notice-id]')) && (await p.$$('.bn-ngroup')).length > 3 && Boolean(await p.$('button:has-text("Show earlier")')) && Boolean(await p.$('button.bn-row .bn-ic')));
    await p.click('.bn-chips button:has-text("Lunch")'); await settled(p);
    check('The Lunch chip keeps only lunch notifications', (await p.$$eval('button.bn-row[data-notice-id] small.src', s => s.every(x => /^Lunch/.test(x.textContent)))) && (await p.$$('button.bn-row[data-notice-id]')).length > 0);
    await p.click('.bn-nrow button.bn-act:has-text("Add money")');
    await p.waitForSelector('dialog[open][data-operation="bellnote.lunch.topup"]', {timeout: 20000});
    check('A notification row action "Add money" opens the Add money sheet in Lunch', (await p.textContent('dialog[open] .bn-band')).includes('Okafor'));
    await p.click('dialog[open] .form-actions button:not(.primary)');
    await section(p, 'Notifications');
    await p.click('.bn-chips button:has-text("All")'); await settled(p);
    await p.click('button.bn-row[data-notice-id]'); await settled(p);
    await shot(p, 'desktop-notifications');

    // Direct management requests from the page's own session are refused.
    const direct = await p.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json(), out = {};
      for (const name of ['env.snapshot', 'env.reset', 'env.apply_event']) out[name] = (await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name, arguments: {}})})).status;
      out.fixture = (await fetch('/fixtures/reference.json')).status;
      return out;
    });
    check('Direct management and fixture requests from the business session are denied', direct['env.snapshot'] === 403 && direct['env.reset'] === 403 && direct['env.apply_event'] === 403 && direct.fixture === 404, direct);
    check('Desktop page has no horizontal overflow', await noOverflow(p));

    // Infra closes a school day and moves the time while the page is open; moving between views shows both.
    await section(p, 'Attendance');
    check('The menu shows the district\'s today under the guardian\'s name', (await p.textContent('.bn-today strong')) === 'Tuesday, November 17');
    let iv = (await infra.call('env.snapshot')).version;
    const closedDay = await infra.call('env.apply_event', {expected_version: iv, event: {event_id: 'ev-browser-close', at: '2026-11-17T09:00:00-08:00', operation: 'bellnote.school.day_changed',
      payload: {school_id: 'school-alder', date: '2026-11-20', kind: 'closed', reason: 'Water main repair'}}});
    iv = (await infra.call('env.snapshot')).version;
    const moved = await infra.call('env.advance_time', {expected_version: iv, request_id: 'browser-advance-1', virtual_now: '2026-11-18T07:00:00-08:00'});
    check('Infra closes Friday and moves the time to Wednesday 07:00', ['committed', 'ready'].includes(closedDay.status) && ['committed', 'ready'].includes(moved.status), {closedDay, moved});
    await section(p, 'Home');
    check('After moving to another view the menu shows the new today', (await p.textContent('.bn-today strong')) === 'Wednesday, November 18');
    await section(p, 'Attendance');
    await p.click('button:has-text("Report absence or late arrival")');
    const offered = await p.$$eval('dialog[open] [data-field=start] option', o => o.map(x => x.value));
    check('The report form no longer offers the past day or the closed day', offered[0] === '2026-11-18' && !offered.includes('2026-11-17') && !offered.includes('2026-11-20'), offered);
    await p.click('dialog[open] .form-actions button:not(.primary)');
    check('The coming days name the closed day', (await p.textContent('.detail')).includes('No school: Fri, Nov 20 (Water main repair)'));
    iv = (await infra.call('env.snapshot')).version;
    const mark = await infra.call('env.apply_event', {expected_version: iv, event: {event_id: 'ev-browser-mark', at: '2026-11-18T07:00:00-08:00', operation: 'bellnote.attendance.marked',
      payload: {child_id: 'child-ines', date: '2026-11-18', status: 'absent', marked_by: 'staff-office-alder'}}});
    check('Infra marks Ines absent today without a report', ['committed', 'ready'].includes(mark.status), mark);
    await section(p, 'Home');
    const homeAbs = await p.$$eval('.bn-attention .bn-item', xs => xs.map(x => x.innerText).filter(t => /marked absent today/.test(t)));
    check('Home lists the unexplained absence with "Report absence"', homeAbs.length === 1 && /Report absence/.test(homeAbs[0]), homeAbs);
    await p.click('.bn-attention .bn-item button:has-text("Report absence")');
    await p.waitForSelector('dialog[open][data-operation="bellnote.absences.report"]', {timeout: 20000});
    await p.click('dialog[open] .form-actions button:not(.primary)'); await settled(p);
    const nowMark = await nowCard(p);
    check('Attendance for Ines says the same at the top: absent today with no report, and the action reads "Report absence"', /Absent today · the school has no report from a guardian/.test(nowMark.text) && JSON.stringify(nowMark.primary) === JSON.stringify(['Report absence']), nowMark);
    await p.context().close();

    // Phone width: every view, no horizontal page scroll.
    const phone = await page(browser, h, 390);
    const menuAt = await phone.$eval('.bn-top .bn-menu-btn', b => { const r = b.getBoundingClientRect(); return {left: r.left, top: r.top, nav: document.querySelector('.sidebar nav').getClientRects().length ? 'shown' : 'none'}; });
    await phone.click('.bn-top .bn-menu-btn');
    const tabs = await phone.$$eval('dialog[open] button[data-more]', b => b.map(x => x.textContent.replace(/[0-9]+$|Low$/, '').trim()));
    check('390px: the menu opens from a button at the top left (as the reference\'s MENU) and lists the seven sections, no bottom bar', JSON.stringify(tabs) === JSON.stringify(['Home', 'Attendance', 'Forms', 'Pickup', 'Lunch', 'Notifications', 'Account']) &&
      menuAt.left < 40 && menuAt.top < 40 && menuAt.nav === 'none', {tabs, menuAt});
    await phone.keyboard.press('Escape'); await phone.waitForTimeout(100);
    check('390px: closing the menu gives the focus back to the menu button', await phone.evaluate(() => document.activeElement?.classList.contains('bn-menu-btn')));
    await phone.click('.bn-top .bn-menu-btn'); await phone.click('.bn-top .bn-menu-btn', {force: true}).catch(() => {});
    check('390px: a second press on the menu button opens no second menu', (await phone.$$('dialog.bn-drawer')).length === 1);
    await phone.keyboard.press('Escape'); await phone.waitForTimeout(100);
    for (const [label, name] of [['Home', 'home'], ['Attendance', 'attendance'], ['Forms', 'forms'], ['Pickup', 'pickup'], ['Lunch', 'lunch'], ['Notifications', 'notifications'], ['Account', 'account']]) {
      await phoneSection(phone, label);
      check('390px ' + name + ' has no horizontal overflow', await noOverflow(phone));
      if (['attendance', 'pickup', 'lunch'].includes(name)) {
        const fold = await phone.evaluate(() => ({list: getComputedStyle(document.querySelector('.collection')).display, pick: getComputedStyle(document.querySelector('.bn-kidpick')).display,
          action: document.querySelector('.bn-head .bn-buttons button.primary, .bn-now button.primary')?.getBoundingClientRect().bottom, bar: window.innerHeight}));
        check('390px ' + name + ': one-line child selector instead of the child list, primary action on the first screen', fold.list === 'none' && fold.pick === 'block' && fold.action > 0 && fold.action < fold.bar, fold);
      }
      if (name === 'lunch') {
        const bar = await phone.evaluate(() => ({toolbar: document.querySelector('.bn-top').getBoundingClientRect().height, brandTop: document.querySelector('.brand').getBoundingClientRect().top,
          titleTop: document.querySelector('.bn-title').getBoundingClientRect().top, title: document.querySelector('.bn-title')?.innerText.trim(), boxed: [...document.querySelectorAll('.detail .bn-card, .detail .bn-account')].filter(e => getComputedStyle(e).borderLeftStyle !== 'none' && parseFloat(getComputedStyle(e).borderLeftWidth) > 0).length}));
        check('390px: menu, brand and Refresh share one compact bar, the page title stands under it, and sections are divided rather than boxed', bar.toolbar <= 60 && bar.brandTop < bar.toolbar && bar.titleTop >= bar.toolbar - 1 && bar.titleTop <= bar.toolbar + 8 && /^Lunch − \S/.test(bar.title || '') && bar.boxed === 0, bar);
      }
      await shot(phone, 'phone-' + name);
    }
    await phoneSection(phone, 'Attendance');
    await phone.selectOption('select[data-kid-select]', 'child-ines'); await settled(phone);
    check('390px: the child selector switches the child in place', (await phone.textContent('.bn-head p')).includes('Grade 1'));
    await phone.context().close();

    // Restricted profile on a fresh run: read views only.
    const r = await host('scenario', 'bellnote-browser-scenario');
    try {
      const rp = await page(browser, r, 1280);
      check('Restricted profile says the session is view only', (await rp.textContent('.bn-title')).includes('View only'));
      for (const label of ['Attendance', 'Forms', 'Pickup', 'Lunch', 'Account']) await section(rp, label);
      await section(rp, 'Lunch');
      check('Restricted profile renders no write controls', !(await rp.$('button:has-text("Add money")')) && !(await rp.$('button:has-text("Alerts and limits")')));
      await section(rp, 'Attendance');
      check('Restricted profile: no report button', !(await rp.$('button:has-text("Report absence")')));
      await shot(rp, 'desktop-restricted-attendance');
      await rp.context().close();
    } finally { await r.stop(); }
    check('No browser JavaScript errors', consoleErrors.length === 0, consoleErrors);
    check('Only the deliberately provoked requests failed (1 dropped response, 1 ended session, 3 management calls, 1 fixture)', networkLogs.length === 6 &&
      networkLogs.filter(x => /ERR_CONNECTION_RESET/.test(x)).length === 1 && networkLogs.filter(x => /401/.test(x)).length === 1 && networkLogs.filter(x => /403/.test(x)).length === 3 && networkLogs.filter(x => /404/.test(x)).length === 1, networkLogs);
    const summary = {schema: 'bellnote.web-browser.v1', node: process.version, browser: browser.version(), checks, console_errors: consoleErrors, provoked_network_failures: networkLogs, screenshots: fs.readdirSync(out).filter(f => f.endsWith('.png')).sort()};
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(summary, null, 2) + '\n');
    console.log(checks.length + ' browser checks passed; screenshots in ' + out);
  } finally { await mcp.close(); await infra.close(); await h.stop(); await browser.close(); }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
