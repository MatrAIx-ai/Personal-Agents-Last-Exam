#!/usr/bin/env node
'use strict';
// Click-through check for Switchback's pages in Chromium on the public business
// Web Host. For every route and page state it:
//   - visits the route directly (a fresh page load at its path), reloads it, and
//     checks both show the same page, heading and window title;
//   - clicks every distinct control on it (each link target, button action,
//     tab, select, checkbox, disclosure and calendar or list cell kind), each on
//     a freshly reset run and a fresh load (in a state reached by opening a
//     menu, list or filter panel, only the controls inside what was opened,
//     since the rest are walked in the state without it and the open layer
//     covers some of them), and sorts it into one category:
//       acted              the click changed the address, the page content, an
//                          aria state (expanded, selected, current, pressed,
//                          checked, hidden, open), an open dialog, a form
//                          field, the scroll position or where the focus is (a
//                          control whose only effect is moving the focus is
//                          recorded as such);
//       disabled           the control is disabled and its reason is shown as
//                          visible text tied to it by aria-describedby;
//       same-page link     a link to the address already shown;
//       in-page anchor     a link to a section of the page ("#...");
//       selected tab       the tab already selected;
//       external link      a picture's source page, checked and not followed.
//     A control that fits none of these (it changed nothing a person can see
//     or a screen reader can tell) fails the check. Re-reading the tools or
//     re-rendering the same page does not count as a change;
//   - walks the routes in order through in-app navigation, then goes back and
//     forward through the whole history and checks each step shows its page.
// Throughout, any console error, page error, failed request or HTTP error fails
// the check. Needs the repository's dev dependency (npm ci && npx playwright
// install chromium). Run from a full checkout: node apps/switchback/tests/clickthrough.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const {chromium} = require('playwright');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {prepare} = require(path.join(root, 'runtime/prepare.cjs'));
const out = path.join(root, '.artifacts/web/switchback');

// Every route and page state. `setup` runs on the freshly reset run (Agent tool
// calls) and returns the path; `then` runs on the loaded page to reach a state
// that only a click reaches (a preview panel), so its controls are clicked too.
const STATES = [
  {name: 'home', page: 'home', path: '/'},
  {name: 'home, menu open', page: 'home', path: '/', then: async page => { await page.locator('[data-action=menu]').click(); await page.locator('#site-menu').waitFor(); }, scope: '.sb-menuwrap'},
  {name: 'search', page: 'search', path: '/search'},
  {name: 'search, sort list open', page: 'search', path: '/search', then: async page => { await page.locator('[data-action=sort-campgrounds]').click(); await page.locator('#sort-menu-campgrounds').waitFor(); }, scope: '[data-sort-menu=campgrounds]'},
  {name: 'search, filters open', page: 'search', path: '/search', then: async page => { await page.locator('[data-action=filters]').click(); await page.locator('#filter-panel').waitFor(); }, scope: '#filter-panel'},
  {name: 'search with dates', page: 'search', path: '/search?arrival=2027-06-25&departure=2027-06-27&campground=cedar-flat&electric=30'},
  {name: 'search with dates, site sort list open', page: 'search', path: '/search?arrival=2027-06-25&departure=2027-06-27&campground=cedar-flat&electric=30',
    then: async page => { await page.locator('[data-action=sort-sites]').click(); await page.locator('#sort-menu-sites').waitFor(); }, scope: '[data-sort-menu=sites]'},
  {name: 'search for a word', page: 'search', path: '/search?q=Pine'},
  {name: 'search with dates, dates open', page: 'search', path: '/search?arrival=2027-06-25&departure=2027-06-27',
    then: async page => { await page.locator('[data-action=dates]').click(); await page.locator('#dates-panel').waitFor(); }, scope: '#dates-panel'},
  {name: 'campground', page: 'facility', path: '/camping/campgrounds/cedar-flat'},
  {name: 'campground, sort list open', page: 'facility', path: '/camping/campgrounds/cedar-flat',
    then: async page => { await page.locator('[data-action=sort-campsites]').click(); await page.locator('#sort-menu-campsites').waitFor(); }, scope: '[data-sort-menu=campsites]'},
  {name: 'campground, filters open', page: 'facility', path: '/camping/campgrounds/cedar-flat',
    then: async page => { await page.locator('[data-action=site-filters]').click(); await page.locator('#cg-filters').waitFor(); }, scope: '#cg-filters'},
  {name: 'campground, a later start', page: 'facility', path: '/camping/campgrounds/cedar-flat?start=2027-06-20'},
  {name: 'campground, as a list', page: 'facility', path: '/camping/campgrounds/cedar-flat?view=list'},
  {name: 'campground, expanded', page: 'facility', path: '/camping/campgrounds/cedar-flat?wide=true'},
  // The example closure (examples/scenario.json, Cedar Flat from Jun 15, 2027) applied by Infra: an upcoming closure
  // notice above the photos, and the closure listed under the Alerts tab.
  {name: 'campground with an upcoming closure', page: 'facility', setup: async (agentWrite, applyEvent) => { await applyEvent(require('../examples/scenario.json')); return '/camping/campgrounds/cedar-flat'; }},
  {name: 'campground with an upcoming closure, Alerts tab', page: 'facility', setup: async (agentWrite, applyEvent) => { await applyEvent(require('../examples/scenario.json')); return '/camping/campgrounds/cedar-flat?tab=alerts'; }},
  {name: 'campground rules tab', page: 'facility', path: '/camping/campgrounds/cedar-flat?tab=rules'},
  {name: 'campground with an alert', page: 'facility', path: '/camping/campgrounds/pine-hollow?tab=alerts'},
  {name: 'campsite', page: 'site', path: '/camping/campsites/cf-B12'},
  {name: 'campsite with dates', page: 'site', path: '/camping/campsites/cf-B12?arrival=2027-06-25&departure=2027-06-27'},
  {name: 'campsite with dates, dates open', page: 'site', path: '/camping/campsites/cf-B12?arrival=2027-06-25&departure=2027-06-27',
    then: async page => { await page.locator('[data-action=change-dates]').click(); await page.locator('#dates-pop').waitFor(); }, scope: '#dates-pop'},
  {name: 'empty cart', page: 'checkout', path: '/cart'},
  {name: 'cart with a hold', page: 'checkout', setup: async agentWrite => {
    const {hold} = (await agentWrite('cart.hold', {site_id: 'cf-B12', arrival: '2027-06-25', departure: '2027-06-27'}));
    return `/cart?hold=${hold.id}&site=${hold.site_id}&arrival=${hold.arrival}&departure=${hold.departure}&until=${encodeURIComponent(hold.expires_at)}`;
  }},
  {name: 'cart with a preview', page: 'checkout', setup: async agentWrite => {
    const {hold} = (await agentWrite('cart.hold', {site_id: 'cf-B12', arrival: '2027-06-25', departure: '2027-06-27'}));
    return `/cart?hold=${hold.id}&site=${hold.site_id}&arrival=${hold.arrival}&departure=${hold.departure}&until=${encodeURIComponent(hold.expires_at)}`;
  }, then: async page => { await page.locator('[data-action=preview]').click(); await page.locator('[data-preview-id]').waitFor(); }},
  {name: 'reservations', page: 'reservations', path: '/account/reservations'},
  {name: 'confirmed reservations', page: 'reservations', path: '/account/reservations?state=confirmed'},
  {name: 'reservation', page: 'reservation', path: '/account/reservations/0001'},
  {name: 'reservation, change preview', page: 'reservation', path: '/account/reservations/0001',
    then: async page => { await page.locator('[data-action=modify-preview]').click(); await page.locator('[data-action=modify-confirm]').waitFor(); }},
  {name: 'reservation, cancel preview', page: 'reservation', path: '/account/reservations/0002',
    then: async page => { await page.locator('[data-action=cancel-preview]').click(); await page.locator('[data-action=cancel-confirm]').waitFor(); }},
  {name: 'receipt', page: 'receipt', path: '/account/reservations/0001/receipt'},
  {name: 'account', page: 'account', path: '/account/profile'},
  {name: 'rules', page: 'policy', path: '/rules-reservation-policies'},
  {name: 'campground rules', page: 'policy', path: '/rules-reservation-policies/cedar-flat'},
  {name: 'campground rules, campground menu open', page: 'policy', path: '/rules-reservation-policies/cedar-flat',
    then: async page => { await page.locator('[data-action=sort-rules-campground]').click(); await page.locator('#sort-menu-rules-campground').waitFor(); }, scope: '[data-sort-menu=rules-campground]'},
  {name: 'photo credits', page: 'credits', path: '/photo-credits'},
  {name: 'help center', page: 'help', path: '/help'},
  {name: 'help search', page: 'help', path: '/help?q=refund'},
  {name: 'help article', page: 'article', path: '/help/articles/refunds'},
  {name: 'unknown reservation', page: 'error', path: '/account/reservations/9999'},
  {name: 'unknown address', page: 'error', path: '/no-such-page'},
];

// The controls a person can click, and a key naming each distinct one: its
// action, tab, nav item or field name, else its link target with record numbers
// and dates generalised, else its text. Cells of the availability list and the
// calendar are one kind each. Runs in the page: with `wanted`, it marks the
// first control with that key (data-click-target) and says whether it found one.
function controlKeys(wanted, scope) {
  const visible = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('[hidden]'); };
  const norm = h => h.replace(/\d{4}-\d{2}-\d{2}/g, 'DATE').replace(/\/\d{4}(?=\/|$|\?)/g, '/N').replace(/hold-[\w-]+/g, 'HOLD').replace(/until=[^&]+/, 'until=T');
  const key = e => {
    if (e.dataset.pick) return 'pick-night';
    if (e.closest('.sb-months') && e.tagName === 'BUTTON') return 'calendar-night';
    if (e.dataset.action) return 'action:' + e.dataset.action;
    if (e.dataset.dialog) return 'dialog:' + e.dataset.dialog;
    if (e.getAttribute('role') === 'tab') return 'tab:' + e.dataset.tab;
    if (e.dataset.nav) return 'nav:' + e.dataset.nav;
    if (e.tagName === 'SELECT' || e.tagName === 'INPUT') return e.tagName.toLowerCase() + ':' + (e.closest('form')?.getAttribute('aria-label') || '') + ':' + e.name;
    if (e.tagName === 'A') return 'link:' + norm(e.getAttribute('href')) + (e.getAttribute('href').startsWith('#') ? ':' + e.textContent.trim() : '');
    if (e.tagName === 'BUTTON' && e.type === 'submit') return 'submit:' + (e.closest('form')?.getAttribute('aria-label') || '') + ':' + e.textContent.trim();
    return e.tagName.toLowerCase() + ':' + (e.getAttribute('aria-label') || e.textContent.trim()).slice(0, 40);
  };
  const seen = new Map();
  document.querySelectorAll('[data-click-target]').forEach(e => e.removeAttribute('data-click-target'));
  for (const e of document.querySelectorAll('#app a[href], #app button, #app select, #app input[type=checkbox], #app summary, #app [role=tab]')) {
    if (!visible(e) || (scope && !e.closest(scope))) continue;
    const k = key(e);
    if (wanted !== undefined) { if (k === wanted) { e.setAttribute('data-click-target', ''); return true; } continue; }
    if (!seen.has(k)) seen.set(k, {key: k, tag: e.tagName, disabled: !!e.disabled, external: e.tagName === 'A' && /^https?:/.test(e.getAttribute('href')), href: e.getAttribute('href') || ''});
  }
  return wanted !== undefined ? false : [...seen.values()];
}

(async () => {
  fs.mkdirSync(out, {recursive: true});
  const prepared = prepare(path.join(root, 'apps/switchback'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'switchback-click-'));
  const browser = await chromium.launch({headless: true});
  const report = {app: 'switchback', checked_at: new Date().toISOString(), browser: browser.version(), states: [], clicks: [], history: [], errors: [], passed: false};
  let host, infra, context, page;
  const problems = report.errors;
  try {
    host = await start({app: 'switchback', registry: prepared.registry, stateDir, run: 'clickthrough', profile: 'sandbox'});
    infra = new Client('switchback', 'infra', 'clickthrough', stateDir, 'switchback-click-inspector', {registry: prepared.registry});
    await infra.initialize();
    const version = async () => (await infra.call('env.snapshot')).version;
    let writes = 0;
    const agentWrite = async (name, args) => {
      const r = await host.client.call('switchback.' + name, {expected_version: await version(), request_id: 'click-' + (++writes), ...args});
      assert.equal(r.status, 'committed', name); return r;
    };
    const reset = async () => assert.equal((await infra.call('env.reset', {expected_version: await version(), profile: 'sandbox'})).status, 'ready');
    const applyEvent = async e => { const r = await infra.call('env.apply_event', {expected_version: await version(), event: e}); assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 200)); return r; };

    context = await browser.newContext({viewport: {width: 1280, height: 900}});
    page = await context.newPage();
    page.setDefaultTimeout(10000);
    let where = '';
    page.on('pageerror', e => problems.push(`${where}: page error: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') problems.push(`${where}: console: ${m.text()}`); });
    // A lazy picture still loading when the next page load starts is aborted by the browser (net::ERR_ABORTED); that is
    // the navigation, not a broken picture, which shows as an HTTP error below. Every other failed request fails the check.
    page.on('requestfailed', r => { if (r.resourceType() === 'image' && r.failure()?.errorText === 'net::ERR_ABORTED') return; problems.push(`${where}: failed request ${r.url()} (${r.failure()?.errorText})`); });
    page.on('response', r => { if (r.status() >= 400) problems.push(`${where}: HTTP ${r.status()} ${r.url()}`); });
    page.on('popup', p => { problems.push(`${where}: a click opened a new window at ${p.url()}`); p.close(); });
    const idle = () => page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false');
    const signature = () => page.evaluate(() => ({page: document.querySelector('#page')?.dataset.page, h1: document.querySelector('#page h1')?.innerText, title: document.title, path: location.pathname + location.search}));
    // What a click can change, read the same way before and after it. The page content is the header and the
    // page (the status line, read out to screen readers only, is left out), with blob: picture addresses made
    // equal, so re-rendering the same page reads as no change.
    const snapshot = () => page.evaluate(() => {
      const hash = t => t.length + ':' + [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
      const pathOf = e => { if (!e || e === document.body || e === document.documentElement) return 'body'; const p = []; for (let x = e; x && x !== document.body; x = x.parentElement) p.unshift(x.tagName + ':' + [...(x.parentElement?.children || [])].indexOf(x)); return p.join('/'); };
      const app = document.querySelector('#app');
      return {url: location.origin + location.pathname + location.search, anchor: location.hash,
        dom: hash((document.querySelector('.sb-header').outerHTML + document.querySelector('#page').innerHTML).replace(/blob:[^"')\s]+/g, 'blob:')),
        aria: [...app.querySelectorAll('[aria-expanded],[aria-selected],[aria-current],[aria-pressed],[aria-checked],details,[hidden]')]
          .map(e => [pathOf(e), e.getAttribute('aria-expanded'), e.getAttribute('aria-selected'), e.getAttribute('aria-current'), e.getAttribute('aria-pressed'), e.getAttribute('aria-checked'), e.tagName === 'DETAILS' ? e.open : '', e.hidden].join(',')).join(';'),
        dialog: !!document.querySelector('dialog[open]'), focus: pathOf(document.activeElement), scroll: Math.round(scrollY),
        values: [...document.querySelectorAll('#page input, #page select, .sb-header input')].map(e => e.type === 'checkbox' ? e.checked : e.value).join('|')};
    });
    const pathOfTarget = () => page.locator('[data-click-target]').evaluate(e => { const p = []; for (let x = e; x && x !== document.body; x = x.parentElement) p.unshift(x.tagName + ':' + [...(x.parentElement?.children || [])].indexOf(x)); return p.join('/'); });
    const origin = new URL(host.url).origin;

    await page.goto(host.accessUrl); await page.locator('#page[data-page=home]').waitFor(); await idle();
    const load = async state => {
      await reset();
      const p = state.setup ? await state.setup(agentWrite, applyEvent) : state.path;
      where = state.name;
      await page.goto(origin + p); await page.locator(`#page[data-page=${state.page}]`).waitFor(); await idle();
      if (state.then) { await state.then(page); await idle(); }
      return p;
    };

    // 1. Direct visit and reload of every route.
    for (const state of STATES) {
      const p = await load(state);
      const first = await signature();
      await page.reload(); await page.locator(`#page[data-page=${state.page}]`).waitFor(); await idle();
      const again = await signature();
      const same = first.page === state.page && JSON.stringify(first) === JSON.stringify(again);
      report.states.push({state: state.name, path: p, page: first.page, heading: first.h1, title: first.title, reload_same: same});
      if (!same) problems.push(`${state.name}: reload changed the page: ${JSON.stringify(first)} then ${JSON.stringify(again)}`);
    }

    // 2. Every distinct control of every state, each clicked on a fresh reset and load.
    const keyFn = controlKeys.toString();
    for (const state of STATES) {
      await load(state);
      const scope = JSON.stringify(state.scope || '');
      const controls = await page.evaluate(`(${keyFn})(undefined, ${scope})`);
      for (const c of controls) {
        const entry = {state: state.name, control: c.key};
        const done = (category, result) => { entry.category = category; entry.result = result; report.clicks.push(entry); };
        if (c.external) {
          // A link to a picture's source page on another site: checked, not followed.
          if (/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(c.href)) done('external link', 'source page of a photo, checked and not followed');
          else { done('FAILED', 'external link to ' + c.href); problems.push(`${state.name}: external link ${c.href}`); }
          continue;
        }
        await load(state);
        // Mark the first element with this key, then act on it.
        const marked = await page.evaluate(`(${keyFn})(${JSON.stringify(c.key)}, ${scope})`);
        if (!marked) { done('FAILED', 'missing after a fresh load'); problems.push(`${state.name}: control ${c.key} not found after a fresh load`); continue; }
        const target = page.locator('[data-click-target]');
        // Scroll the control into view first, so the scrolling the click itself needs is not read as its effect.
        await target.scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(50);
        const before = await snapshot(), targetPath = await pathOfTarget();
        if (await target.isDisabled().catch(() => false)) {
          // A disabled control must show why: visible text tied to it by aria-describedby.
          const reason = await target.evaluate(e => (e.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean).map(id => document.getElementById(id))
            .filter(r => r && r.getClientRects().length && !r.closest('[hidden]') && getComputedStyle(r).visibility !== 'hidden').map(r => r.innerText.trim()).filter(Boolean).join(' '));
          if (reason) done('disabled', 'disabled, reason shown: ' + reason.slice(0, 100));
          else { done('FAILED', 'disabled without a visible reason'); problems.push(`${state.name}: ${c.key} is disabled without a visible reason`); }
          continue;
        }
        const info = await target.evaluate(e => ({tag: e.tagName, selectedTab: e.getAttribute('role') === 'tab' && e.getAttribute('aria-selected') === 'true',
          anchor: e.tagName === 'A' && (e.getAttribute('href') || '').startsWith('#'),
          samePage: e.tagName === 'A' && /^\//.test(e.getAttribute('href') || '') && (() => { const u = new URL(e.href); return u.pathname + u.search === location.pathname + location.search; })()}));
        if (info.tag === 'SELECT') {
          const options = await target.evaluate(e => [...e.options].map(o => o.value));
          const current = await target.inputValue();
          const next = options.find(v => v !== current);
          if (next === undefined) { done('FAILED', 'a select with one option'); problems.push(`${state.name}: ${c.key} has one option`); continue; }
          await target.selectOption(next);
          entry.action = 'chose ' + JSON.stringify(next);
        } else {
          await target.click();
        }
        await page.waitForTimeout(150); await idle();
        let after = await snapshot();
        const changed = [];
        if (after.url !== before.url) changed.push('address -> ' + new URL(after.url).pathname + new URL(after.url).search);
        if (after.dom !== before.dom) changed.push('page content');
        if (after.aria !== before.aria) changed.push('aria state');
        if (after.dialog !== before.dialog) changed.push('dialog');
        if (after.values !== before.values) changed.push('form field');
        if (after.scroll !== before.scroll && !info.anchor) changed.push('scroll');
        const focusMoved = after.focus !== before.focus && after.focus !== targetPath && after.focus !== 'body';
        if (focusMoved) changed.push('focus');
        if (after.dialog) {
          // A dialog asks first: Go back closes it and changes nothing.
          await page.locator('dialog[open] [data-dialog=cancel]').click(); await idle();
          after = await snapshot();
          if (after.dialog) problems.push(`${state.name}: ${c.key}: Go back left the dialog open`);
          entry.dialog = 'opened; Go back closed it';
        }
        if (info.anchor) done('in-page anchor', 'link to a section of this page' + (after.anchor !== before.anchor ? '; the address now ends ' + after.anchor : '') + (after.scroll !== before.scroll ? '; the page scrolled to it' : '; the section was already in view'));
        else if (info.samePage && changed.every(k => k === 'scroll' || k === 'focus')) done('same-page link', 'link to the address already shown; the page reads the same' + (changed.includes('scroll') ? ' (it scrolls back to the top)' : ''));
        else if (changed.length === 1 && changed[0] === 'focus') done('acted', 'acts by moving the focus only (no other visible change): to ' + after.focus);
        else if (changed.length) done('acted', 'changed: ' + changed.join(', '));
        else if (info.samePage) done('same-page link', 'link to the address already shown; the page reads the same');
        else if (info.selectedTab) done('selected tab', 'the tab already selected');
        else { done('FAILED', 'changed nothing'); problems.push(`${state.name}: ${c.key} changed nothing (DOM, address, focus, aria state) and is not disabled with a reason`); }
        if (!(await page.evaluate(() => !!document.querySelector('#page')))) problems.push(`${state.name}: ${c.key} left no page`);
      }
    }

    // 3. The header search (Enter) and the access link leave no token in the address.
    await load(STATES[0]);
    await page.getByRole('search').getByRole('searchbox').fill('Cedar'); await page.keyboard.press('Enter');
    await page.locator('#page[data-page=search]').waitFor(); await idle();
    const q = new URL(page.url());
    if (q.pathname !== '/search' || q.searchParams.get('q') !== 'Cedar') problems.push('header search did not open /search?q=Cedar');
    report.header_search = q.pathname + q.search;

    // 4. History: walk the URL routes in order by in-app navigation, then back to the start and forward to the end.
    await reset();
    const walk = STATES.filter(s => s.path && !s.then);
    where = 'history';
    await page.goto(origin + walk[0].path); await page.locator(`#page[data-page=${walk[0].page}]`).waitFor(); await idle();
    const seen = [await signature()];
    for (const s of walk.slice(1)) {
      await page.evaluate(u => { history.pushState(null, '', u); dispatchEvent(new PopStateEvent('popstate')); }, s.path);
      await page.locator(`#page[data-page=${s.page}]`).waitFor(); await idle();
      seen.push(await signature());
    }
    for (let i = seen.length - 2; i >= 0; i--) {
      await page.goBack(); await page.locator(`#page[data-page=${seen[i].page}]`).waitFor(); await idle();
      const got = await signature(); report.history.push({step: 'back', expected: seen[i].path, got: got.path, same: JSON.stringify(got) === JSON.stringify(seen[i])});
      if (JSON.stringify(got) !== JSON.stringify(seen[i])) problems.push(`back to ${seen[i].path} showed ${JSON.stringify(got)}`);
    }
    for (let i = 1; i < seen.length; i++) {
      await page.goForward(); await page.locator(`#page[data-page=${seen[i].page}]`).waitFor(); await idle();
      const got = await signature(); report.history.push({step: 'forward', expected: seen[i].path, got: got.path, same: JSON.stringify(got) === JSON.stringify(seen[i])});
      if (JSON.stringify(got) !== JSON.stringify(seen[i])) problems.push(`forward to ${seen[i].path} showed ${JSON.stringify(got)}`);
    }

    assert.deepEqual(problems, [], 'click-through problems');
    report.passed = true;
    // The record by category, each with the controls in it by state and name.
    report.categories = {};
    for (const c of report.clicks) (report.categories[c.category] ||= []).push(c.state + ': ' + c.control);
    report.counts = Object.fromEntries(Object.entries(report.categories).map(([k, v]) => [k, v.length]));
    report.focus_only = report.clicks.filter(c => /moving the focus only/.test(c.result)).map(c => c.state + ': ' + c.control);
    console.log(`switchback click-through: ${report.states.length} routes and states visited directly and reloaded; ${report.clicks.length} controls: ` +
      Object.entries(report.counts).map(([k, n]) => `${n} ${k}`).join(', ') + (report.focus_only.length ? ` (${report.focus_only.length} of them act by moving the focus only)` : '') +
      `; back and forward through ${seen.length} pages; no console errors or failed requests`);
  } catch (e) {
    report.error = e.stack;
    console.error(e.message, JSON.stringify(problems, null, 1));
    await page?.screenshot({path: path.join(out, 'clickthrough-failed.png'), fullPage: true}).catch(() => {});
    process.exitCode = 1;
  } finally {
    await context?.close(); await infra?.close(); await host?.close(); await browser.close();
    fs.rmSync(stateDir, {recursive: true, force: true}); prepared.cleanup();
    fs.writeFileSync(path.join(out, 'clickthrough.json'), JSON.stringify(report, null, 2) + '\n');
    process.exit(process.exitCode || 0);
  }
})();
