'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const appDir = path.resolve(__dirname, '..', '..');
const { runWebAcceptance, root } = require('../../tests/web/harness.cjs');
const { Client } = require(path.join(root, 'runtime/client.cjs'));
const { runtimeDigest, hostRevision } = require('./digest.cjs');
const { createRecorder } = require('./recorder.cjs');
const { runProbes } = require('./probes.cjs');
const { knownChecks, acceptanceList, renderAcceptance } = require('./links.cjs');
const { listFailures, EXPECTED } = require('./failures.cjs');
const { dedupe, shownName } = require('./dedupe.cjs');
const { withBarsAtEnd } = require('./bars.cjs');
const { chromium } = require('playwright');
const { pick, valueOf, listOf, stepTo, refreshOf, scheduling, scheduled, repriced } = require('../../tests/web/shared.cjs');

let OUT = path.join(appDir, 'evidence', 'gui');
const COMMAND = 'node apps/plateway/evidence/tools/gui.cjs';
const WIDTHS = { desktop: { width: 1280, height: 900, suffix: '', label: '1280 px' }, phone: { width: 390, height: 844, suffix: '-390', label: '390 px' } };
const RASTER = ['--disable-gpu', '--num-raster-threads=1', '--disable-partial-raster'];
const ZONE = 'America/New_York';
const CLOCK = '2026-11-18T12:00:00-05:00';
const CLOSED_CLOCK = '2026-11-18T23:40:00-05:00';
const PAGE_CAP = 8000;
const JPEG = { type: 'jpeg', quality: 80, animations: 'disabled' };
const read = file => JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
const TOOLS = read('tools.json');
const WRITES = new Set(TOOLS.filter(x => (x.inputSchema.required || []).includes('request_id')).map(x => x.name));
const PREVIEWS = new Set(['plateway.checkout.preview', 'plateway.orders.cancel.preview']);
const FIXTURE = read('fixtures/minimal.json');
const POLICIES = read('fixtures/policies.json');
const PHOTOS = read('gui/photos/PHOTOS.json');
const CREDITS = read('gui/photos/CREDITS.json');
const KNOWN = knownChecks(appDir);
const INJECTED = listFailures(fs.readFileSync(path.join(appDir, 'tests/web.browser.cjs'), 'utf8'));
const money = cents => '$' + (cents / 100).toFixed(2);
const vstr = v => v.epoch + '.' + v.revision;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sorted = list => [...list].sort();
const format = (iso, options) => new Intl.DateTimeFormat('en-US', { timeZone: ZONE, ...options }).format(new Date(iso));
const clock = iso => format(iso, { hour: 'numeric', minute: '2-digit' });
const STATUS = { scheduled: 'Scheduled', submitted: 'Waiting for the restaurant', preparing: 'Preparing', picked_up: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled' };
const STAGE = { submitted: '1', preparing: '2', picked_up: '3', delivered: '4' };
const ACTIVE = ['submitted', 'preparing', 'picked_up'];
const found = r => r.total + ' in all; on this page ' + r.restaurants.map(x => x.id).join(' ');
const sequences = [], recorders = [], between = [], failureIndex = {}, extra = {};

const stableIds = page => page.addInitScript(() => {
  let n = Number(sessionStorage.getItem('evidence-request-ids') || 0);
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => { n += 1; sessionStorage.setItem('evidence-request-ids', String(n)); return '00000000-0000-4000-8000-' + String(n).padStart(12, '0'); } });
});

function declared(key, injector, point, outcome) {
  const listed = INJECTED.find(x => x.key === key), expected = EXPECTED[key];
  assert.ok(listed && expected && expected.point === point && expected.outcome === outcome, 'The failure ' + key + ' is not the one tests/web.browser.cjs injects at ' + point + ' with ' + outcome);
  return { key, request: listed.tool, point, outcome, forwarded: () => injector.forwarded ?? null, intercepted: injector.intercepted };
}

async function settleImages(page) {
  await page.waitForFunction(() => [...document.querySelectorAll('img[data-photo-id]')].every(image => image.dataset.photoReady === 'true'));
  await page.evaluate(() => Promise.all([...document.querySelectorAll('img[data-photo-id]')].map(image => image.decode().catch(() => null))));
  await page.evaluate(() => document.fonts.ready);
}

async function geometry(page, target) {
  return page.evaluate(node => {
    const modal = document.querySelector('dialog.window[open]');
    const visible = n => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden';
    const scrolls = n => { const s = getComputedStyle(n); return { y: ['auto', 'scroll'].includes(s.overflowY) && n.scrollHeight > n.clientHeight + 1, x: ['auto', 'scroll'].includes(s.overflowX) && n.scrollWidth > n.clientWidth + 1 }; };
    const panes = [...document.querySelectorAll(modal ? 'dialog.window[open] *' : 'body *')].filter(n => n !== document.body && visible(n) && !n.closest('dialog:not([open])') && (scrolls(n).y || scrolls(n).x));
    return { modal: !!modal, panes: panes.length, inside: node ? panes.filter(p => p.contains(node)).length : 0 };
  }, target);
}

async function shots(page, base, show, out = OUT) {
  const target = await show.elementHandle();
  const files = [];
  const shot = async (suffix, kind, options) => {
    const file = base + suffix + '.jpg';
    await page.screenshot({ path: path.join(out, file), ...JPEG, ...options });
    files.push({ file, kind });
    return file;
  };
  const panesOf = () => page.evaluateHandle(() => {
    const modal = document.querySelector('dialog.window[open]');
    const visible = n => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden';
    const scrolls = n => { const s = getComputedStyle(n); return ['auto', 'scroll'].includes(s.overflowY) && n.scrollHeight > n.clientHeight + 1 || ['auto', 'scroll'].includes(s.overflowX) && n.scrollWidth > n.clientWidth + 1; };
    return [...document.querySelectorAll(modal ? 'dialog.window[open] *' : 'body *')].filter(n => n !== document.body && visible(n) && !n.closest('dialog:not([open])') && scrolls(n));
  });
  const geo = await geometry(page, target);
  if (!geo.modal) await page.evaluate(() => scrollTo(0, 0));
  await target.evaluate(node => {
    const box = n => n.getBoundingClientRect();
    for (let child = node, pane = node.parentElement; pane && pane !== document.body && getComputedStyle(child).position !== 'fixed'; child = pane, pane = pane.parentElement) {
      const s = getComputedStyle(pane);
      if (['auto', 'scroll'].includes(s.overflowY) && pane.scrollHeight > pane.clientHeight + 1) pane.scrollTop += box(node).top - box(pane).top - 8;
      if (['auto', 'scroll'].includes(s.overflowX) && pane.scrollWidth > pane.clientWidth + 1 && (box(node).left < box(pane).left || box(node).right > box(pane).right)) pane.scrollLeft += box(node).left - box(pane).left - 8;
    }
  });
  const seen = async kind => target.evaluate((node, kind) => {
    const b = node.getBoundingClientRect();
    if (!(b.width > 0 && b.height > 0)) return false;
    for (let child = node, pane = node.parentElement; pane && pane !== document.body && getComputedStyle(child).position !== 'fixed'; child = pane, pane = pane.parentElement) {
      const s = getComputedStyle(pane);
      if (!['auto', 'scroll', 'hidden'].includes(s.overflowY) && !['auto', 'scroll', 'hidden'].includes(s.overflowX)) continue;
      const p = pane.getBoundingClientRect();
      if (b.top < p.top - 0.5 || b.bottom > p.bottom + 0.5 || b.left < p.left - 0.5 || b.right > p.right + 0.5) return false;
    }
    const covering = [...document.querySelectorAll('body *')].filter(n => getComputedStyle(n).position === 'fixed' && n.getClientRects().length && !n.contains(node) && !node.contains(n) && !n.closest('dialog:not([open])') && (!document.querySelector('dialog.window[open]') || document.querySelector('dialog.window[open]').contains(n)));
    if (kind === 'page') {
      const scrolled = document.documentElement.scrollHeight > innerHeight;
      return !covering.some(n => { const c = n.getBoundingClientRect(); return c.top > innerHeight / 2 && scrolled && c.top < b.bottom && c.bottom > b.top && c.left < b.right && c.right > b.left; });
    }
    if (b.top < -0.5 || b.bottom > innerHeight + 0.5 || b.left < -0.5 || b.right > innerWidth + 0.5) return false;
    return !covering.some(n => { if (n.contains(node)) return false; const c = n.getBoundingClientRect(); return c.top < b.bottom - 1 && c.bottom > b.top + 1 && c.left < b.right - 1 && c.right > b.left + 1 && getComputedStyle(n).zIndex !== 'auto' && n.closest('dialog.window[open]') === null && !document.querySelector('dialog.window[open]'); });
  }, kind);
  let shownIn = null;
  if (geo.modal) {
    const file = await shot('', 'the window as it is on screen; the page behind it is dimmed and cannot be used');
    if (await seen('view')) shownIn = file;
  } else {
    const tall = await page.evaluate(() => document.documentElement.scrollHeight), cut = tall > PAGE_CAP;
    await withBarsAtEnd(page, cut ? PAGE_CAP : tall, async bars => {
      const file = await shot('', (cut ? 'the top ' + PAGE_CAP + ' px of the full page, which is ' + tall + ' px long' : 'full page') + (bars ? '; the bar fixed at the bottom of the screen is at the end of the image' : ''), cut ? { fullPage: true, clip: { x: 0, y: 0, width: page.viewportSize().width, height: PAGE_CAP } } : { fullPage: true });
      if (await seen('page') && (!cut || await target.evaluate((node, cap) => node.getBoundingClientRect().bottom <= cap, PAGE_CAP))) shownIn = file;
    });
    if (!shownIn) {
      await target.evaluate(node => {
        const fixed = [...document.querySelectorAll('body *')].filter(n => getComputedStyle(n).position === 'fixed' && n.getClientRects().length && !n.closest('dialog'));
        const top = Math.max(0, ...fixed.map(n => n.getBoundingClientRect()).filter(b => b.top < innerHeight / 2).map(b => b.bottom));
        scrollTo(0, Math.max(0, scrollY + node.getBoundingClientRect().top - top - 8));
      });
      const extra = await shot('-' + (files.length + 1), 'continuation: the page scrolled so that the top of the outcome is just below the bars at the top of the screen');
      if (await seen('view')) shownIn = extra;
      await page.evaluate(() => scrollTo(0, 0));
    }
  }
  const panes = await panesOf();
  for (const pane of (await panes.getProperties()).values()) {
    const node = pane.asElement();
    if (!node) continue;
    const start = await node.evaluate(n => ({ top: n.scrollTop, left: n.scrollLeft, y: n.scrollHeight > n.clientHeight + 1 && ['auto', 'scroll'].includes(getComputedStyle(n).overflowY), x: n.scrollWidth > n.clientWidth + 1 && ['auto', 'scroll'].includes(getComputedStyle(n).overflowX), name: n.getAttribute('aria-label') || n.className || n.localName }));
    for (const axis of ['y', 'x']) {
      if (!start[axis]) continue;
      const span = await node.evaluate((n, axis) => axis === 'y' ? { size: n.clientHeight, end: n.scrollHeight - n.clientHeight } : { size: n.clientWidth, end: n.scrollWidth - n.clientWidth }, axis);
      const stride = Math.max(40, Math.floor(span.size * 0.75)), positions = [];
      for (let at = 0; at < span.end; at += stride) positions.push(at);
      positions.push(span.end);
      const current = axis === 'y' ? start.top : start.left;
      for (const at of positions) {
        if (Math.abs(at - current) < 1) continue;
        await node.evaluate((n, [axis, at]) => { if (axis === 'y') n.scrollTop = at; else n.scrollLeft = at; }, [axis, at]);
        const kind = 'continuation: “' + start.name + '”, which scrolls on its own, ' + (axis === 'y' ? 'scrolled down' : 'scrolled sideways') + ' to ' + Math.round(at) + ' of ' + Math.round(span.end) + ' px';
        if (geo.modal) { const file = await shot('-' + (files.length + 1), kind); if (!shownIn && await seen('view')) shownIn = file; }
        else { const file = base + '-' + (files.length + 1) + '.jpg'; await node.screenshot({ path: path.join(out, file), ...JPEG }); files.push({ file, kind }); }
      }
      await node.evaluate((n, s) => { n.scrollTop = s.top; n.scrollLeft = s.left; }, start);
    }
  }
  await panes.dispose();
  await target.dispose();
  return { files, shownIn };
}

function recorder(t, session, width) {
  const { page } = t;
  const R = createRecorder({ page, infra: t.infra, host: t.host, Client, session, writes: WRITES, previews: PREVIEWS });
  recorders.push({ session, R });
  const W = WIDTHS[width];
  let seq = null, n = 0;
  const begin = async (base, title, workflow, scope) => {
    await R.begin(base + W.suffix);
    seq = { id: base + W.suffix, sequence: base, width, viewport: W.width + 'x' + W.height, title, workflow, scope, run: t.host.run, steps: [] };
    sequences.push(seq);
    n = 0;
    fs.mkdirSync(path.join(OUT, seq.id), { recursive: true });
  };
  const step = async ({ name, action, expected, check, observe = () => null, acceptance, show, shows, text, submits }) => {
    n += 1;
    const links = acceptanceList(acceptance, KNOWN);
    const base = path.join(seq.id, String(n).padStart(2, '0') + '-' + name), where = seq.title + ' at ' + W.label + ', step ' + n + ' (' + name + ')';
    const texts = text === undefined ? [] : Array.isArray(text) ? text : [text];
    let record = null;
    await t.idle();
    await R.step({
      check: async () => {
        const result = await check();
        const names = Object.keys(result), wrong = names.filter(key => result[key] !== true);
        if (!names.length || wrong.length) throw Error(where + ': not as claimed: ' + (names.length ? wrong.join('; ') : 'the step asserts nothing'));
        record = { asserted: names };
        t.check(where + ': ' + expected, true);
        return true;
      },
      observe,
      prepare: async () => {
        await t.idle();
        await page.mouse.move(0, 0);
        await settleImages(page);
        const loc = typeof show === 'string' ? page.locator(show).first() : show.first();
        await loc.waitFor();
        assert.ok(await loc.isVisible(), where + ': the outcome (' + shows + ') is not visible');
        const inner = await loc.innerText();
        for (const want of texts) assert.ok(inner.includes(want), where + ': the outcome on screen does not read ' + JSON.stringify(want) + ' (it reads ' + JSON.stringify(inner.slice(0, 300)) + ')');
        record.locator = loc;
      },
      record: ({ version, snapshot: s, observed, calls, failures }) => {
        const reached = calls.filter(c => (c.kind === 'write' || c.kind === 'forced call') && !(c.http === null && c.failure && failures.some(f => f.point === 'before-send' && f.request === c.tool)));
        if (submits) assert.ok(reached.length > 0, where + ': the action submits a write, but the step records ' + (calls.length ? 'only ' + [...new Set(calls.map(c => c.client + ' ' + c.kind))].join(', ') : 'no MCP call'));
        else assert.ok(reached.length === 0, where + ': the step records a write that reached the Host but is not marked as submitting one');
        for (const f of failures) {
          if (!INJECTED.some(x => x.key === f.key)) continue;
          assert.ok(!failureIndex[f.key]?.[width], 'The failure ' + f.key + ' is shown twice at ' + W.label);
          (failureIndex[f.key] ??= {})[width] = { sequence: seq.id, step: n };
        }
        record.entry = { step: n, name, action, expected, result: 'as expected', asserted: record.asserted, submits: !!submits, on_screen: shows + (texts.length ? ': ' + texts.map(x => '“' + x + '”').join(', ') : ''), shown_in: null, observed, version: vstr(version), virtual_now: s.virtual_now, mcp_calls: calls, failures, acceptance_checks: links, screenshots: [] };
        seq.steps.push(record.entry);
      },
      capture: async () => {
        const { files, shownIn } = await shots(page, base, record.locator);
        assert.ok(shownIn, where + ': the outcome (' + shows + ') is not fully visible in any of the step\'s images');
        record.entry.screenshots = files;
        record.entry.shown_in = shownIn;
      }
    });
  };
  const aside = async (label, fn) => { const r = await R.aside(label, fn); between.push({ run: t.host.run, width, owner: label, calls: r.calls }); return r; };
  return { ...R, begin, step, aside };
}

function helpers(t, width) {
  const { page } = t;
  const at = sel => page.locator(sel);
  const cross = at('[data-action=close-window]'), leave = at('.toolbar [data-action=go-back]');
  const closeWindow = async () => { if (await cross.isVisible()) { await cross.click(); await t.idle(); } };
  const nav = async name => {
    await closeWindow();
    if (await leave.isVisible()) { await leave.click(); await t.idle(); }
    await page.locator('nav').getByRole('button', { name: new RegExp('^\\S*\\s*' + name) }).click();
    await t.idle();
  };
  const refresh = async () => { await refreshOf(page).click(); await t.settled(); };
  const flash = async text => { await page.locator('[data-flash]', { hasText: text }).first().waitFor(); await t.settled(); };
  const alert = async (code, text) => { const l = page.locator('[role=alert][data-code=' + code + ']:visible'); await (text ? l.filter({ hasText: text }) : l).first().waitFor(); await t.settled(); };
  const alertAt = code => page.locator(':is(.form-error, [role=alert])[data-code=' + code + ']:visible');
  const formError = async code => { await page.locator('.form-error[data-code=' + code + ']').first().waitFor(); await t.settled(); };
  const text = async sel => (await at(sel).first().innerText()).replace(/\s+/g, ' ').trim();
  const listedIds = () => visibleIds('[data-list=restaurants] [data-restaurant-id]', 'data-restaurant-id');
  const visibleIds = (sel, attr) => at(sel).evaluateAll((list, attr) => list.filter(n => n.getClientRects().length).map(n => n.getAttribute(attr)), attr);
  const data = () => t.data();
  const cart = async () => (await data()).cart;
  const order = async id => (await data()).orders.find(o => o.id === id);
  const article = id => page.locator('article[data-order="' + id + '"]');
  const inOrder = (id, words) => article(id).getByText(words, { exact: false }).first();
  const openOrder = async id => {
    await nav('Orders');
    await at('[data-order-id="' + id + '"]').first().click();
    await article(id).waitFor();
    await t.settled();
  };
  const openRestaurant = async id => {
    await nav('Restaurants');
    await at('[data-list=restaurants] [data-restaurant-id=' + id + ']').click();
    await at('[data-list=menu]').waitFor();
    await t.settled();
  };
  const pickDish = async (restaurant, item) => {
    await openRestaurant(restaurant);
    await at('[data-list=menu] [data-item-id=' + item + ']').click();
    await at('[data-action=add-to-cart], [data-conflict=dish]').first().waitFor();
    await t.settled();
  };
  const openCart = async () => { const row = at('[data-action=cart-row]'); await (await row.isVisible() ? row : at('[data-action=open-cart]')).click(); await at('.window[open] [data-list=cart], .window[open] [data-window-heading]').first().waitFor(); await t.settled(); };
  const openCheckout = async () => { await closeWindow(); if (await at('[data-action=preview]').isVisible()) return; await openCart(); await at('[data-action=go-to-checkout]').click(); await at('[data-action=preview]').waitFor(); await t.settled(); };
  const preview = async () => { await at('[data-action=preview]').click(); await at('[data-action=place-order]').waitFor(); await t.settled(); return Number(await at('[data-total]').getAttribute('data-total')); };
  const pageCart = () => page.evaluate(() => [...document.querySelectorAll('.window[open] [data-list=cart] .record[data-line-id], .window[open] .record[data-line-id]')].map(row => ({ id: row.dataset.lineId, quantity: row.querySelector('[data-quantity]')?.textContent.trim() ?? null, label: row.querySelector('[data-label]')?.textContent ?? null })));
  const lineSummary = c => c.lines.map(l => ({ id: l.id, item: l.item_id, options: l.option_ids, quantity: l.quantity, label: l.label }));
  const orderSummary = o => o && ({ id: o.id, status: o.status, charged: o.charge ? money(o.charge.amount_cents) : null, refunds: o.refunds.map(r => money(r.amount_cents) + ' ' + r.reason), rating: o.rating ? { stars: o.rating.stars, text: o.rating.text } : null });
  const orderView = () => page.evaluate(() => {
    const article = document.querySelector('article[data-order]');
    if (!article) return null;
    const heading = article.querySelector('[data-page-heading]'), bar = article.querySelector('[data-stage-bar]'), address = article.querySelector('[data-part=address] p');
    return { id: article.dataset.order, status: article.dataset.status, heading: heading?.textContent ?? null, sub: article.querySelector('[data-order-sub]')?.textContent ?? null, bar: !!bar, current: bar ? [...bar.children].find(li => li.getAttribute('aria-current') === 'step')?.dataset.step ?? null : null, reached: bar ? [...bar.children].filter(li => li.dataset.reached === 'true').length : 0, address: address?.textContent ?? null, text: article.innerText };
  });
  const tabs = () => page.evaluate(() => [...document.querySelectorAll('nav [data-section]')].every(tab => { const b = tab.getBoundingClientRect(); return tab.checkVisibility() && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight; }));
  const press = async loc => {
    await loc.evaluate(n => n.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }));
    let before = null, steady = 0;
    for (let i = 0; i < 60 && steady < 3; i += 1) { await page.waitForTimeout(150); const box = await loc.boundingBox(); steady = before && same(box, before) ? steady + 1 : 0; before = box; }
    await loc.click();
  };
  const fits = () => page.evaluate(() => [document.documentElement, ...document.querySelectorAll('.window[open], .window[open] .window-body')].every(node => node.scrollWidth <= node.clientWidth));
  return { press, at, cross, leave, closeWindow, nav, refresh, flash, alert, alertAt, formError, text, listedIds, visibleIds, data, cart, order, article, inOrder, openOrder, openRestaurant, pickDish, openCart, openCheckout, preview, pageCart, lineSummary, orderSummary, orderView, tabs, fits };
}

const agentRead = R => async (tool, args, pick) => R.agentRead(tool, args, pick || (x => x));

async function mainFlow(t, width) {
  const { page } = t;
  const W = WIDTHS[width], phone = width === 'phone';
  await page.setViewportSize({ width: W.width, height: W.height });
  await stableIds(page);
  const R = recorder(t, phone ? 'main-390' : 'main', width);
  const { begin, step, event, advance } = R;
  const ask = agentRead(R);
  const H = helpers(t, width);
  const { at, nav, refresh, flash, alert, alertAt, formError, text, listedIds, visibleIds, data, cart, order, article, inOrder, openOrder, openRestaurant, pickDish, openCart, openCheckout, preview, pageCart, lineSummary, orderSummary, orderView, closeWindow } = H;

  await t.open('[data-restaurant-id]');
  if (!phone) {
    const d = await data();
    extra.start = { virtual_now: (await t.snapshot()).virtual_now, seed_id: d.seed_id, account_id: d.account_id, owner_person_id: d.owner_person_id, time_zone: d.time_zone };
  }

  await begin('01-browse', 'Browse and search restaurants', 'Browse and search', 'Required (W1)');
  const home = await ask('plateway.restaurants.search', { address_id: 'a-1' }, found);
  const active = (await ask('plateway.orders.list', {}, r => r.orders.filter(o => ACTIVE.includes(o.status)).map(o => o.id + ' ' + o.status))).orders.filter(o => ACTIVE.includes(o.status));
  await step({ name: 'start', action: 'Open the page on a fresh run (fixture loaded, Wednesday 18 November 2026, 12:00 in New York)', expected: 'Home: the cuisine chips, the filter pills and the sort, the active order, Reorder, then the first 20 of the restaurants that deliver to Home, with the sentence that counts them all', acceptance: 'The list says how many restaurants deliver to the chosen address', show: '[data-delivery-note]', shows: 'the sentence under Restaurants', text: home.total + ' restaurants deliver to Home.',
    check: async () => ({
      'the cards are the first 20 restaurants of an independent restaurants.search for Home, in its order': home.restaurants.length === 20 && same(await listedIds(), home.restaurants.map(r => r.id)),
      'the sentence counts all of them': (await text('[data-delivery-note]')) === home.total + ' restaurants deliver to Home.',
      'the active order block shows the only active order of an independent orders.list read': active.length === 1 && same(await visibleIds('[data-home-block=active] div[data-home-order]', 'data-home-order'), [active[0].id]) && (await text('[data-home-block=active]')).includes(STATUS[active[0].status]),
      'Reorder is shown': await at('[data-home-block=again]').count() === 1,
      'the cuisine chips, Open now, the rating, Fastest and price filters and the sort are shown': await at('[data-cuisine]').count() > 1 && (await Promise.all(['[data-open-now]', '[data-panel=rating]', '[data-fastest]', '[data-panel=price]', '[data-field=sort]'].map(sel => at(sel).count()))).every(n => n === 1)
    }),
    observe: d => ({ restaurants_delivering_to_home: home.total, first_page: home.restaurants.map(r => r.id), active_orders: active.map(o => o.id), cart_lines: d.cart.lines.length, orders: d.orders.length }) });
  const curry = await ask('plateway.restaurants.search', { address_id: 'a-1', text: 'curry' }, found), curryIds = curry.restaurants.map(r => r.id);
  await at('.toolbar input[type=search]').fill('curry');
  await page.waitForFunction(ids => JSON.stringify([...document.querySelectorAll('[data-list=restaurants] [data-restaurant-id]')].map(e => e.dataset.restaurantId)) === JSON.stringify(ids), curryIds);
  await t.settled();
  await step({ name: 'search', action: 'Type "curry" in the search box', expected: 'Only the restaurants that the App returns for "curry" (by restaurant, dish or cuisine name), without the Home blocks', acceptance: 'Text search shows exactly the restaurants the App returns for "curry"', show: '[data-list=restaurants]', shows: 'the results', text: 'Kobashi Japanese Curry',
    check: async () => ({ 'the cards are exactly those of an independent restaurants.search for "curry"': same(await listedIds(), curryIds) && curryIds.length === curry.total && curry.total > 0 && curry.total < 20, 'the heading and the sentence count them': (await text('.results [data-page-heading]')) === curry.total + ' results' && (await text('[data-delivery-note]')) === curry.total + ' of the ' + home.total + ' restaurants that deliver to Home.', 'the Home blocks are hidden': await at('[data-home]').count() === 0, 'Little Mint: Thai Kitchen is among them for its dishes': curryIds.includes('r-1') }),
    observe: () => ({ shown: curryIds }) });
  const mexican = await ask('plateway.restaurants.search', { address_id: 'a-1', cuisine: 'mexican' }, found), mexicanIds = mexican.restaurants.map(r => r.id);
  await at('.toolbar input[type=search]').fill('');
  await t.settled();
  await at('[data-cuisine=mexican]').click();
  await page.waitForFunction(ids => JSON.stringify([...document.querySelectorAll('[data-list=restaurants] [data-restaurant-id]')].map(e => e.dataset.restaurantId)) === JSON.stringify(ids), mexicanIds);
  await t.settled();
  await step({ name: 'cuisine', action: 'Clear the search and press the Mexican chip', expected: 'Only the Mexican restaurants that deliver to Home', acceptance: 'The cuisine filter narrows the list to the Mexican restaurants that deliver to Home', show: '[data-list=restaurants] [data-restaurant-id=r-4]', shows: 'the first card', text: 'Maya Taqueria',
    check: async () => ({ 'the cards are those of an independent restaurants.search for Mexican, each of that cuisine': mexican.total >= 5 && same(await listedIds(), mexicanIds) && mexican.restaurants.every(r => r.cuisines.includes('mexican')), 'the Mexican chip is pressed': await at('[data-cuisine=mexican]').getAttribute('aria-pressed') === 'true' }),
    observe: () => ({ shown: mexicanIds }) });
  const office = await ask('plateway.restaurants.search', { address_id: 'a-2' }, found);
  await at('[data-cuisine=""]').click();
  await t.settled();
  await pick(at('[data-field=search-address]'), 'a-2');
  await page.locator('[data-delivery-note]', { hasText: 'to Office' }).waitFor();
  await t.settled();
  await step({ name: 'office', action: 'Press All cuisines and switch the delivery address to Office', expected: 'Only restaurants that deliver to Office, and the sentence says how many there are', acceptance: 'Switching to the Office address lists only the restaurants that deliver there and says so', show: '[data-delivery-note]', shows: 'the sentence under Restaurants', text: office.total + ' restaurants deliver to Office.',
    check: async () => ({ 'the cards are the first 20 of an independent restaurants.search for Office': office.restaurants.length === 20 && same(await listedIds(), office.restaurants.map(r => r.id)), 'the sentence counts all of them': (await text('[data-delivery-note]')) === office.total + ' restaurants deliver to Office.', 'the address menu shows Office': await valueOf(at('[data-field=search-address]')) === 'a-2' }),
    observe: () => ({ restaurants_delivering_to_office: office.total, first_page: office.restaurants.map(r => r.id) }) });
  await R.aside('the preparation between 01-browse and 02-restaurant-dish: the delivery address goes back to Home', async () => {
    await pick(at('[data-field=search-address]'), 'a-1');
    await page.locator('[data-delivery-note]', { hasText: 'to Home' }).waitFor();
    await t.settled();
  });

  await begin('02-restaurant-dish', 'Restaurant, menu and a dish with options', 'Restaurant, menu and dish with options', 'Required (W1)');
  const sections = id => FIXTURE.dishes.filter(d => d.restaurant_id === id && d.listed !== false).map(d => d.section).filter((s, i, all) => all.indexOf(s) === i);
  await at('[data-list=restaurants] [data-restaurant-id=r-2]').click();
  await at('[data-status-line=open]').waitFor();
  await t.settled();
  await at('[data-hours] summary').click();
  await t.settled();
  const palace = await ask('plateway.restaurants.get', { restaurant_id: 'r-2' }, r => ({ status: r.restaurant.status, hours: r.restaurant.hours, sections: r.menu.map(m => m.section).filter((s, i, all) => all.indexOf(s) === i) }));
  await step({ name: 'restaurant-hours', action: 'Open Dim Sum Palace and unfold its opening hours', expected: 'Open now, closes at 1:45 AM; its weekly hours, as its store page showed them; the menu in its named sections', acceptance: 'Each restaurant page shows its own banner photo, the name and its status once each, rating, price level, cuisines, address and short text and the hours in the narrow column, the fee and, only when it is open, the App’s estimate for the chosen address in one box, and all its dishes', show: '[data-status-line]', shows: 'the status line', text: 'Open now · closes at 1:45 AM',
    check: async () => ({ 'the App reads the restaurant as open': palace.restaurant.status === 'open', 'the hours list shows the observed order hours, Wednesday 11:00 AM - 1:45 AM and Saturday from 10:30 AM': same(palace.restaurant.hours.wed, [['11:00', '01:45']]) && same(palace.restaurant.hours.sat, [['10:30', '01:45']]) && (await text('[data-hours=r-2]')).includes('11:00 AM – 1:45 AM') && (await text('[data-hours=r-2]')).includes('10:30 AM – 1:45 AM'), 'all seven days of the hours are shown': await at('[data-hours=r-2] .metadata-line:visible').count() === 7, 'the section headings are the App\'s sections in order': same(await at('[data-list=menu] h4[data-menu-section]').allInnerTexts(), sections('r-2')) && same(sections('r-2'), palace.menu.map(m => m.section).filter((s, i, all) => all.indexOf(s) === i)) }),
    observe: d => ({ restaurant: 'r-2', sold_out: d.dishes.filter(x => x.restaurant_id === 'r-2' && x.available === false).map(x => x.name) }) });
  await at('[data-action=all-restaurants]').click();
  await t.idle();
  await at('[data-list=restaurants] [data-restaurant-id=r-4]').click();
  await at('[data-status-line=open]').waitFor();
  await t.settled();
  const taqueria = await ask('plateway.restaurants.get', { restaurant_id: 'r-4' }, r => ({ status: r.restaurant.status, delivery_fee: money(r.restaurant.delivery_fee_cents), sections: r.menu.map(m => m.section).filter((s, i, all) => all.indexOf(s) === i) }));
  await step({ name: 'open-restaurant', action: 'Press All restaurants and open Maya Taqueria', expected: 'Open now, closes at 11:55 PM; the delivery fee; a button for each menu section ' + (phone ? 'in the bar directly above the first section' : 'in the column under the restaurant\'s details') + '; the menu in those sections', acceptance: 'An open restaurant says when it closes', show: '[data-status-line]', shows: 'the status line', text: 'Open now · closes at 11:55 PM',
    check: async () => ({ 'the App reads the restaurant as open': taqueria.restaurant.status === 'open', 'the status line reads exactly that': (await text('[data-status-line]')) === 'Open now · closes at 11:55 PM', ['the section ' + (phone ? 'bar' : 'column') + ' has the App\'s sections in order']: same(await at(phone ? '.store-bar [data-jump]' : '.store .menu-nav [data-jump]').allInnerTexts(), taqueria.menu.map(m => m.section).filter((s, i, all) => all.indexOf(s) === i)), 'the delivery fee is the App\'s, $0': taqueria.restaurant.delivery_fee_cents === 0 && (await text('[data-restaurant-fee]')).startsWith('$0 delivery fee') }),
    observe: () => ({ restaurant: 'r-4' }) });
  await at('[data-panel=pricing]').click();
  await at('[role=dialog][aria-label="Pricing and fees"]').waitFor();
  await t.settled();
  await step({ name: 'pricing', action: 'Press “pricing & fees” beside the delivery fee', expected: 'The charges of an order from here to Home and what each one rests on: delivery $0, the service fee in percent with its minimum, the tax rate of New York on dishes and service fee, and no small-order fee', show: '[role=dialog][aria-label="Pricing and fees"]', shows: 'the panel', text: ['17% of the dishes, at least $2.55.', '8.875% of the dishes and the service fee.'],
    check: async () => { const zone = taqueria.restaurant.zones.find(z => z.zone_id === 'z-1'), home = (await ask('plateway.account.get', {}, r => ({ tax_percent: r.addresses.find(a => a.id === 'a-1').tax_percent }))).addresses.find(a => a.id === 'a-1'), row = name => text('[data-charge="' + name + '"]'); return { 'the delivery fee is the App\'s': (await row('Delivery fee')).startsWith('$0.'), 'the service fee is the App\'s percentage and minimum': (await row('Service fee')).startsWith(zone.service_fee_percent + '% of the dishes, at least ' + money(taqueria.restaurant.service_fee_minimum_cents) + '.'), 'the tax rate is the App\'s rate for the address': (await row('Estimated tax')).startsWith(home.tax_percent + '% of the dishes and the service fee.'), 'no small-order fee': (await row('Small-order fee')).startsWith('None.') }; },
    observe: () => ({ restaurant: 'r-4' }) });
  await at('[role=dialog][aria-label="Pricing and fees"] [data-panel-action=cancel]').click();
  await at((phone ? '.store-bar' : '.store .menu-nav') + ' [data-jump="Appetizers"]').click();
  await page.waitForFunction(() => document.activeElement?.textContent === 'Appetizers' && document.activeElement.localName === 'h4');
  await t.settled();
  await step({ name: 'section', action: 'Close the panel and press Appetizers in the section ' + (phone ? 'bar' : 'column'), expected: 'The page moves to the Appetizers section and its heading has focus, below the bars', show: 'section.menu-section:has(h4[data-menu-section="Appetizers"]) h4', shows: 'the heading of the section', text: 'Appetizers',
    check: async () => ({ 'focus is on the Appetizers heading': await page.evaluate(() => document.activeElement.localName === 'h4' && document.activeElement.textContent === 'Appetizers'), 'the heading is below the top bar and the section bar': await page.evaluate(() => { const h = document.activeElement.getBoundingClientRect(), bar = document.querySelector(innerWidth <= 760 ? '.store-bar' : '.toolbar').getBoundingClientRect(); return h.top >= bar.bottom - 0.5 && h.bottom <= innerHeight; }), 'Appetizers holds the App\'s Appetizers dishes': same(await at('section.menu-section:has(h4[data-menu-section="Appetizers"]) [data-item-id]').evaluateAll(l => l.map(n => n.dataset.itemId)), FIXTURE.dishes.filter(d => d.restaurant_id === 'r-4' && d.section === 'Appetizers' && d.listed !== false).map(d => d.id)) }),
    observe: () => ({ section: 'Appetizers' }) });
  await at('[data-list=menu] [data-item-id=mi-22]').click();
  await at('[data-action=add-to-cart]').waitFor();
  await t.settled();
  const guacamole = (await ask('plateway.menu_items.get', { item_id: 'mi-22' }, r => ({ price: money(r.item.price_cents), groups: r.item.option_groups.map(g => g.name + ' ' + g.min + '-' + g.max + ': ' + g.options.map(o => o.name + ' +' + money(o.price_delta_cents)).join(', ')) }))).item;
  await step({ name: 'dish-options', action: 'Open Chips & Guacamole', expected: 'The dish window: the choice that its printed description names (Size: choose 1), with the printed price of the party size, quantity, an optional receipt label, and the App\'s price for one beside Add to cart', show: '[data-options-for=mi-22]', shows: 'the dish\'s option groups', text: ['Size · choose 1', 'Party size'],
    check: async () => ({ 'the window shows the App\'s groups in order': same(await at('[data-options-for=mi-22] [data-group]').evaluateAll(l => l.map(n => n.dataset.group)), guacamole.option_groups.map(g => g.id)), 'Size is required, choose 1': guacamole.option_groups[0].required && guacamole.option_groups[0].min === 1 && guacamole.option_groups[0].max === 1, 'the price beside Add to cart is the App\'s price, each': (await text('.window[open] .window-foot')).includes(money(guacamole.price_cents) + ' each'), 'quantity and label fields are there': await at('.window[open] [data-field=quantity]').count() === 1 && await at('.window[open] [data-field=label]').count() === 1, 'the allergen note says that it is test data': (await text('.window[open] [data-allergens=mi-22]')).endsWith('This note is test data, not the restaurant’s.') }),
    observe: () => ({ item: 'mi-22', groups: guacamole.option_groups.map(g => g.name) }) });
  const v0 = await t.version(), writes0 = t.sent('plateway.cart.add_item').length;
  await at('[data-action=add-to-cart]').click();
  await alert('invalid_option', 'Choose 1 for Size.');
  await step({ name: 'required-option-missing', action: 'Press Add to cart without choosing a size', expected: 'The rule “Choose 1 for Size.” beside the button; nothing is sent or written', acceptance: 'Adding without the required option shows the rule and writes nothing', show: alertAt('invalid_option'), shows: 'the refusal', text: 'Choose 1 for Size.',
    check: async () => ({ 'the App cart stays empty': (await cart()).lines.length === 0, 'the App version is unchanged': same(await t.version(), v0), 'the page sent no add': t.sent('plateway.cart.add_item').length === writes0 }),
    observe: d => ({ cart_lines: d.cart.lines.length, version_unchanged: true }) });
  await at('[data-option=op-321]').check();
  await stepTo(page, '2');
  await at('[data-field=label]').fill('For Sam');
  await at('[data-action=add-to-cart]').click();
  await flash('Added Chips & Guacamole');
  await step({ name: 'added', submits: true, action: 'Choose Party size, quantity 2, label “For Sam”, then Add to cart', expected: 'The window closes and “Added … to your cart.” shows; the cart holds that line with its option, quantity and label', acceptance: 'Add to cart commits the dish with its options, quantity and label', show: '[data-flash]', shows: 'the confirmation', text: 'Added Chips & Guacamole',
    check: async () => { const c = await cart(), l = c.lines[0]; return { 'the App cart holds one line': c.lines.length === 1, 'with the party size': same(l?.option_ids, ['op-321']), 'quantity 2': l?.quantity === 2, 'label “For Sam”': l?.label === 'For Sam', 'the window is closed': await at('.window[open]').count() === 0, 'the cart button counts 2': (await text('[data-action=open-cart]')).includes('2') }; },
    observe: d => ({ cart: lineSummary(d.cart) }) });

  await begin('03-cart', 'Edit the cart', 'Cart edit', 'Required (W1)');
  await openCart();
  const line = (await cart()).lines[0];
  await step({ name: 'cart', action: 'Press the cart button', expected: 'The cart panel: the restaurant, Go to checkout, the line with its options and label, − and +, Edit and Remove, and the App\'s subtotal', show: '[data-quantity="' + line.id + '"]', shows: 'the line\'s quantity', text: '2',
    check: async () => { const c = (await ask('plateway.cart.get', {}, r => ({ lines: r.lines.map(l => l.id), subtotal: money(r.subtotal_cents) }))), shown = await pageCart(); return { 'the panel lists the lines of an independent cart.get': same(shown.map(l => l.id), c.lines.map(l => l.id)), 'quantity 2 and label “For Sam”': shown[0]?.quantity === '2' && shown[0]?.label === 'Label: For Sam', 'the subtotal is the App\'s': (await text('.window[open] [data-subtotal]')).includes(money(c.subtotal_cents)), 'Go to checkout is there': await at('.window[open] [data-action=go-to-checkout]').count() === 1 }; },
    observe: d => ({ cart: lineSummary(d.cart) }) });
  await page.getByRole('button', { name: 'Increase Chips & Guacamole', exact: true }).click();
  await flash('Chips & Guacamole: quantity 3');
  await step({ name: 'plus', submits: true, action: 'Press + on Chips & Guacamole', expected: 'Quantity 3 in the App and on the page', acceptance: 'The + button raises the quantity in the App', show: '[data-quantity="' + line.id + '"]', shows: 'the line\'s quantity', text: '3',
    check: async () => ({ 'the App holds quantity 3': (await cart()).lines[0].quantity === 3, 'the page shows 3': (await pageCart())[0].quantity === '3' }), observe: d => ({ cart: lineSummary(d.cart) }) });
  await page.getByRole('button', { name: 'Decrease Chips & Guacamole', exact: true }).click();
  await flash('Chips & Guacamole: quantity 2');
  await step({ name: 'minus', submits: true, action: 'Press − on Chips & Guacamole', expected: 'Quantity 2 again; the line\'s buttons are named after the dish', acceptance: 'The − button lowers it again, and the line buttons are named after the dish', show: '[data-quantity="' + line.id + '"]', shows: 'the line\'s quantity', text: '2',
    check: async () => ({ 'the App holds quantity 2': (await cart()).lines[0].quantity === 2, 'Remove and Edit are named after Chips & Guacamole': await page.getByRole('button', { name: 'Remove Chips & Guacamole', exact: true }).count() === 1 && await page.getByRole('button', { name: 'Edit Chips & Guacamole', exact: true }).count() === 1 }), observe: d => ({ cart: lineSummary(d.cart) }) });
  t.allowConsole(/net::ERR_FAILED/);
  const discovery1 = await t.failNextDiscovery();
  R.expectFailures([declared('failNextDiscovery:GET /api/tools#1', discovery1, 'discovery', 'none')]);
  await page.getByRole('button', { name: 'Increase Chips & Guacamole', exact: true }).click();
  await at('#status[data-error=true]').waitFor();
  await t.settled();
  await t.release();
  await step({ name: 'refresh-failed', submits: true, action: 'Press + again while the next refresh is made to fail (the list of allowed operations cannot be read)', expected: 'The App saves quantity 3; the refresh fails and the status says so, but the line shows 3 from the App\'s own answer', acceptance: 'When the refresh after a change fails, the page still shows the changed quantity from the App’s answer', show: '[data-quantity="' + line.id + '"]', shows: 'the line\'s quantity', text: '3',
    check: async () => ({ 'the App holds quantity 3': (await cart()).lines[0].quantity === 3, 'the page shows 3': (await pageCart())[0].quantity === '3', 'the status reports the failed refresh': await at('#status[data-error=true]').count() === 1 }), observe: d => ({ cart: lineSummary(d.cart) }) });
  const updates = t.sent('plateway.cart.update_item').length;
  await page.getByRole('button', { name: 'Increase Chips & Guacamole', exact: true }).click();
  await alert('refresh_needed');
  await step({ name: 'blocked', action: 'Press + once more before any Refresh', expected: 'The change is refused on the page until a refresh succeeds; nothing is sent or written', acceptance: 'Until a refresh succeeds, further changes are refused and nothing is written', show: alertAt('refresh_needed'), shows: 'the refusal', text: 'Refresh',
    check: async () => ({ 'the App still holds quantity 3': (await cart()).lines[0].quantity === 3, 'the page sent no change': t.sent('plateway.cart.update_item').length === updates }), observe: d => ({ cart: lineSummary(d.cart) }) });
  await refresh();
  await page.getByRole('button', { name: 'Decrease Chips & Guacamole', exact: true }).click();
  await flash('Chips & Guacamole: quantity 2');
  await step({ name: 'recovered', submits: true, action: 'Press Refresh, then −', expected: 'The refresh succeeds and changes work again: quantity 2 in the App and on the page', show: '[data-quantity="' + line.id + '"]', shows: 'the line\'s quantity', text: '2',
    check: async () => ({ 'the App holds quantity 2': (await cart()).lines[0].quantity === 2, 'the page shows 2': (await pageCart())[0].quantity === '2', 'the status is saved again': (await text('#status')) === 'All changes saved' }), observe: d => ({ cart: lineSummary(d.cart) }) });
  await at('[data-action=edit-line][data-line-id="' + line.id + '"]').click();
  await at('[data-action=save-line]').waitFor();
  await at('.window [data-field=label]').fill('x'.repeat(41));
  const v1 = await t.version();
  await at('[data-action=save-line]').click();
  await alert('invalid_option', 'Labels are limited to 40 characters.');
  await step({ name: 'label-too-long', action: 'Press Edit and enter a 41-character label, then Save', expected: 'Refused in the form (“Labels are limited to 40 characters.”); nothing is written', acceptance: 'A 41-character label is refused in the form and nothing is written', show: alertAt('invalid_option'), shows: 'the refusal', text: 'Labels are limited to 40 characters.',
    check: async () => ({ 'the App keeps the label “For Sam”': (await cart()).lines[0].label === 'For Sam', 'the App version is unchanged': same(await t.version(), v1) }), observe: d => ({ cart: lineSummary(d.cart), version_unchanged: true }) });
  await at('.window [data-field=label]').fill('Extra napkins, please');
  await at('[data-action=save-line]').click();
  await flash('Updated Chips & Guacamole');
  await step({ name: 'edited', submits: true, action: 'Keep quantity 2, enter the label “Extra napkins, please” and Save', expected: '“Updated Chips & Guacamole”; the App holds quantity 2 and the new label', acceptance: 'Editing a cart line changes its quantity and label in the App', show: '[data-label="' + line.id + '"]', shows: 'the line\'s label', text: 'Extra napkins, please',
    check: async () => { const l = (await cart()).lines[0]; return { 'the App holds quantity 2': l.quantity === 2, 'and the new label': l.label === 'Extra napkins, please', 'the page shows both': (await pageCart())[0].quantity === '2' && (await pageCart())[0].label === 'Label: Extra napkins, please' }; }, observe: d => ({ cart: lineSummary(d.cart) }) });
  await at('[data-action=remove-line][data-line-id="' + line.id + '"]').click();
  await flash('Removed Chips & Guacamole');
  await step({ name: 'removed', submits: true, action: 'Press Remove', expected: '“Removed Chips & Guacamole” with Undo; the cart is empty in the App', acceptance: 'Removing the line empties the cart in the App', show: '[data-flash]', shows: 'the confirmation with Undo', text: 'Removed Chips & Guacamole',
    check: async () => ({ 'the App cart is empty': (await cart()).lines.length === 0, 'Undo is offered': await at('[data-action=undo-remove]').count() === 1 }), observe: d => ({ cart: lineSummary(d.cart) }) });
  await at('[data-action=undo-remove]').click();
  await flash('Put Chips & Guacamole back');
  const back = (await cart()).lines[0];
  await step({ name: 'undo', submits: true, action: 'Press Undo', expected: 'The same dish, option, quantity and label are back in the cart (as a new line)', acceptance: 'Undo puts the removed line back with its options, quantity and label', show: '[data-label="' + back.id + '"]', shows: 'the restored line\'s label', text: 'Extra napkins, please',
    check: async () => { const l = (await cart()).lines; return { 'one line in the App': l.length === 1, 'Chips & Guacamole in the party size': l[0].item_id === 'mi-22' && same(l[0].option_ids, ['op-321']), 'quantity 2 and the label': l[0].quantity === 2 && l[0].label === 'Extra napkins, please', 'as a new line': l[0].id !== line.id }; }, observe: d => ({ cart: lineSummary(d.cart) }) });
  const added = await R.agentWrite('plateway.cart.add_item', { item_id: 'mi-23', option_ids: [], quantity: 1 });
  const stillOne = (await pageCart()).length === 1;
  await refresh();
  await at('[data-line-id="' + added.line_id + '"]').first().waitFor();
  await step({ name: 'independent-update', submits: true, action: 'A second Agent MCP client adds 1 × Elote with plateway.cart.add_item; then press Refresh', expected: 'Before Refresh the panel still shows one line; after Refresh both lines, as the App holds them', show: '[data-quantity="' + added.line_id + '"]', shows: 'the line written through MCP', text: '1',
    check: async () => { const c = await cart(), shown = await pageCart(); return { 'one line before Refresh': stillOne, 'the App holds both lines': c.lines.length === 2 && c.lines[1].id === added.line_id, 'the panel shows the App\'s lines and quantities': same(shown.map(l => [l.id, l.quantity]), c.lines.map(l => [l.id, String(l.quantity)])) }; }, observe: d => ({ page_before_refresh: '1 line', cart: lineSummary(d.cart) }) });
  const saved = (await cart()).lines.map(l => ({ id: l.id, item: l.item_id, options: l.option_ids, quantity: l.quantity, label: l.label }));
  await page.reload();
  await t.idle();
  await at('.window[open] [data-line-id="' + saved[1].id + '"]').first().waitFor();
  await t.settled();
  await step({ name: 'reload', action: 'Reload the browser page', expected: 'The cart panel opens again with the same two lines, as saved by ID before the reload', show: '[data-quantity="' + saved[1].id + '"]', shows: 'the second line after the reload', text: String(saved[1].quantity),
    check: async () => { const c = await cart(), shown = await pageCart(); return { 'the App lines equal the lines saved before the reload': same(c.lines.map(l => ({ id: l.id, item: l.item_id, options: l.option_ids, quantity: l.quantity, label: l.label })), saved), 'the displayed lines equal them': same(shown.map(l => [l.id, l.quantity, l.label]), saved.map(l => [l.id, String(l.quantity), l.label === null ? null : 'Label: ' + l.label])) }; }, observe: d => ({ cart: lineSummary(d.cart) }) });
  const v2 = await t.version();
  await pickDish('r-1', 'mi-3');
  await step({ name: 'other-restaurant', action: 'Close the panel, open Little Mint: Thai Kitchen and its Tom Yum Soup while the cart holds Maya Taqueria dishes', expected: 'The window says a cart holds one restaurant\'s dishes and offers Clear cart in place of Add; nothing is written', acceptance: 'A dish from another restaurant than the cart’s shows the conflict and Clear cart in place of Add as soon as it opens, writing nothing', show: '[data-conflict=dish]', shows: 'the one-restaurant notice', text: 'a cart holds one restaurant',
    check: async () => ({ 'Clear cart is offered': await at('[data-action=clear-cart]').count() === 1, 'Add is not': await at('[data-action=add-to-cart]').count() === 0, 'the App version is unchanged': same(await t.version(), v2), 'the App cart is still Maya Taqueria\'s': (await cart()).restaurant_id === 'r-4' }), observe: d => ({ cart_restaurant: d.cart.restaurant_id, cart_lines: d.cart.lines.length, version_unchanged: true }) });

  await begin('04-checkout-asap', 'Check out as soon as possible', 'Checkout, as soon as possible and scheduled', 'Required (W1)');
  await openCheckout();
  await pick(at('[data-field=address_id]'), 'a-1');
  await pick(at('[data-field=card_id]'), 'c-1');
  await at('[data-tip="2.00"]').check();
  const ordersBefore = (await data()).orders.length, vp = await t.version(), previews0 = t.sent('plateway.checkout.preview').length;
  const total = await preview();
  const sentPreview = t.sent('plateway.checkout.preview').slice(previews0).at(-1)?.arguments;
  const quoted = await ask('plateway.checkout.preview', { address_id: 'a-1', card_id: 'c-1', when: { mode: 'asap' }, tip_cents: 200 }, q => ({ lines: q.lines.map(l => l.id + ' ' + money(l.subtotal_cents)), delivery: money(q.fees.delivery_cents), service: money(q.fees.service_cents), tax: money(q.tax_cents), tip: money(q.tip_cents), total: money(q.total_cents), delivery_at: q.delivery_at }));
  const account = await ask('plateway.account.get', {}, r => ({ address: r.addresses.find(a => a.id === 'a-1').label, card: r.cards.find(c => c.id === 'c-1').masked_number }));
  await step({ name: 'preview', action: 'Close the window, open the cart, press Go to checkout; Home, card •••• 4242, as soon as possible, the $2.00 tip; press Preview total', expected: 'Every line, the subtotal, the delivery and service fees, tax once, the tip and the total, as the App\'s own preview computes them, with the address, card and time; no other charge; nothing is stored', acceptance: 'Preview shows every line subtotal, each fee, tax once, tip and the total as the App computes them, with the address and card, and stores nothing', show: '[data-total]', shows: 'the previewed total', text: money(quoted.total_cents),
    check: async () => {
      const rows = {};
      for (const l of quoted.lines) rows['the line ' + FIXTURE.dishes.find(d => d.id === l.item_id).name + ' shows ' + money(l.subtotal_cents)] = (await text('[data-quote-line="' + l.id + '"]')).includes(money(l.subtotal_cents));
      const a = account.addresses.find(x => x.id === 'a-1'), c = account.cards.find(x => x.id === 'c-1'), dest = await text('[data-quote-for]');
      return { 'the page sent the chosen address and card': sentPreview?.address_id === 'a-1' && sentPreview?.card_id === 'c-1' && sentPreview?.tip_cents === 200 && sentPreview?.when?.mode === 'asap', ...rows,
        'the delivery fee is the App\'s': (await text('[data-fee=delivery]')).includes(money(quoted.fees.delivery_cents)), 'the service fee is the App\'s': (await text('[data-fee=service]')).includes(money(quoted.fees.service_cents)),
        'tax is shown once, as the App\'s': await at('[data-fee=tax]').count() === 1 && (await text('[data-fee=tax]')).includes(money(quoted.tax_cents)), 'the tip is the App\'s': (await text('[data-fee=tip]')).includes(money(quoted.tip_cents)),
        'the App names no other fee and the page shows none': same(Object.keys(quoted.fees), ['delivery_cents', 'service_cents']) && same(await at('[data-fee]').evaluateAll(l => l.map(n => n.dataset.fee)), ['subtotal', 'delivery', 'service', 'tax', 'tip']), 'the total is the App\'s': total === quoted.total_cents,
        'the address and card labels equal an independent account.get': dest.includes(a.label + ' — ' + a.line1) && dest.includes(c.brand + ' ' + c.masked_number), 'the App version is unchanged': same(await t.version(), vp), 'the order list is unchanged': (await data()).orders.length === ordersBefore };
    },
    observe: () => ({ total: money(total), version_unchanged: true }) });
  await at('[data-action=place-order]').click();
  await at('article[data-order][data-status=submitted]').waitFor();
  await t.settled();
  const first = await at('article[data-order]').getAttribute('data-order');
  const placedRead = (await ask('plateway.orders.get', { order_id: first }, r => ({ status: r.order.status, address_id: r.order.address_id, estimated_delivery_at: r.order.estimated_delivery_at }))).order;
  await step({ name: 'placed', submits: true, action: 'Press Place order', expected: 'One new order to Home, charged the previewed total; its page says “Waiting for the restaurant” with the restaurant and estimate, step 1 of the stage bar and the address; the cart is empty; a placed notice is written', acceptance: ['Place order creates exactly one order to the previewed address, charged the previewed total', 'Right after placing, the order page shows “Waiting for the restaurant”, its restaurant and estimate, the delivery address, and step 1 of the stage bar as the current step, as an independent Agent read says'], show: article(first).locator('[data-part=receipt] .metadata-line', { hasText: 'Total charged' }).first(), shows: 'the Total charged row', text: money(total),
    check: async () => { const d = await data(), o = d.orders.find(x => x.id === first), v = await orderView(), a = account.addresses.find(x => x.id === placedRead.address_id); return {
      'exactly one new order': d.orders.length === ordersBefore + 1, 'charged the previewed total': o.charge.amount_cents === total, 'to the previewed address Home': o.address_id === 'a-1' && placedRead.address_id === 'a-1', 'the cart is empty': d.cart.lines.length === 0, 'a placed notice was written': d.notices.at(-1).kind === 'notice.order_placed',
      'the heading reads “Waiting for the restaurant”, as the Agent read says': placedRead.status === 'submitted' && v.heading === 'Waiting for the restaurant', 'the restaurant and estimate are the Agent read\'s': v.sub === 'Maya Taqueria · Estimated ' + clock(placedRead.estimated_delivery_at),
      'step 1 is the current step': v.current === '1', 'the address is the order\'s': v.address === a.label + ' — ' + a.line1 + ', ' + a.city }; },
    observe: d => ({ order: orderSummary(d.orders.find(o => o.id === first)), cart_lines: d.cart.lines.length, last_notice: d.notices.at(-1).kind }) });
  await at('[data-action=all-orders]').click();
  await at('[data-order-id="' + first + '"]').waitFor();
  await t.settled();
  await page.reload();
  await t.idle();
  await at('[data-order-id="' + first + '"]').waitFor();
  await t.settled();
  await step({ name: 'reload', action: 'Press All orders, then reload the browser page', expected: 'Orders opens again with the new order, its status and total', acceptance: 'After a reload the page reopens Orders and still shows the new order', show: '[data-order-id="' + first + '"]', shows: 'the new order in the list', text: ['Waiting for the restaurant', money(total)],
    check: async () => ({ 'Orders is the current page': (await text('nav [aria-current=page]')).includes('Orders'), 'the row shows the App\'s total': (await text('[data-order-id="' + first + '"]')).includes(money((await order(first)).charge.amount_cents)), 'the address is #/orders': new URL(page.url()).hash.startsWith('#/orders') }), observe: d => ({ order: orderSummary(d.orders.find(o => o.id === first)) }) });

  await begin('05-tracking', 'Follow the order', 'Order tracking', 'Required (W2)');
  await at('[data-order-id="' + first + '"]').click();
  await article(first).waitFor();
  await t.settled();
  await event({ event_id: 'evidence-accept-1', at: '2026-11-18T12:05:00-05:00', operation: 'order.accepted', payload: { order_id: first } });
  await step({ name: 'accepted-before-refresh', action: 'Open the new order; Infra applies order.accepted at 12:05 (the restaurant accepts), as a task runner would; the page is not refreshed', expected: 'The page still shows the earlier state (waiting for the restaurant, step 1) while the App holds preparing', acceptance: 'Before Refresh the page still shows the earlier state', show: '[data-page-heading]', shows: 'the order\'s heading', text: 'Waiting for the restaurant',
    check: async () => ({ 'the App holds preparing': (await order(first)).status === 'preparing', 'the page shows step 1, waiting': (await orderView()).current === '1' && (await orderView()).status === 'submitted' }), observe: d => ({ app_status: d.orders.find(o => o.id === first).status }) });
  await refresh();
  await at('article[data-order="' + first + '"][data-status=preparing]').waitFor();
  const prep = (await ask('plateway.orders.get', { order_id: first }, r => ({ status: r.order.status, estimated_delivery_at: r.order.estimated_delivery_at }))).order;
  await step({ name: 'preparing', action: 'Press Refresh', expected: 'Preparing, step 2 of the stage bar, with the App\'s estimated arrival', acceptance: 'After an Infra acceptance, Refresh shows the order as preparing', show: '[data-stage-bar]', shows: 'the stage bar', text: 'Preparing',
    check: async () => { const v = await orderView(); return { 'the App holds preparing': prep.status === 'preparing', 'the heading reads Preparing': v.heading === 'Preparing', 'step 2 is current': v.current === '2', 'the estimate is the App\'s': v.sub === 'Maya Taqueria · Estimated ' + clock(prep.estimated_delivery_at) }; },
    observe: d => ({ order: orderSummary(d.orders.find(o => o.id === first)), estimated_delivery_at: d.orders.find(o => o.id === first).estimated_delivery_at }) });
  await event({ event_id: 'evidence-delay-1', at: '2026-11-18T12:15:00-05:00', operation: 'order.delayed', payload: { order_id: first, estimated_delivery: '2026-11-18T12:55:00-05:00' } });
  await refresh();
  await step({ name: 'delayed', action: 'Infra applies order.delayed at 12:15 with a new estimate of 12:55; press Refresh', expected: 'The new estimated arrival, 12:55 PM; still preparing', show: '[data-order-sub]', shows: 'the restaurant and estimate', text: 'Estimated 12:55 PM',
    check: async () => { const o = await order(first), v = await orderView(); return { 'the App\'s estimate is 2026-11-18T12:55:00-05:00': o.estimated_delivery_at === '2026-11-18T12:55:00-05:00', 'the page shows 12:55 PM': v.sub === 'Maya Taqueria · Estimated 12:55 PM', 'still step 2': v.current === '2' && o.status === 'preparing', 'a delayed notice was written': (await data()).notices.at(-1).kind === 'notice.order_delayed' }; },
    observe: d => ({ estimated_delivery_at: d.orders.find(o => o.id === first).estimated_delivery_at, last_notice: d.notices.at(-1).kind }) });
  await event({ event_id: 'evidence-pickup-1', at: '2026-11-18T12:30:00-05:00', operation: 'order.picked_up', payload: { order_id: first } });
  await refresh();
  await at('article[data-order="' + first + '"][data-status=picked_up]').waitFor();
  const lateCancel = await ask('plateway.orders.cancel.preview', { order_id: first }, r => ({ status: r.status }));
  await step({ name: 'on-the-way', action: 'Infra applies order.picked_up at 12:30; press Refresh', expected: 'On the way, step 3; Cancel order is no longer offered, and a cancel preview through the Agent MCP interface is refused (invalid_state)', show: '[data-stage-bar]', shows: 'the stage bar', text: 'On the way',
    check: async () => { const v = await orderView(); return { 'the App holds picked_up': (await order(first)).status === 'picked_up', 'the heading reads On the way': v.heading === 'On the way', 'step 3 is current': v.current === '3', 'Cancel order is gone': await at('[data-action=cancel-order]').count() === 0, 'the Agent cancel preview is refused with invalid_state': lateCancel.status === 'invalid_state' }; },
    observe: d => ({ order: orderSummary(d.orders.find(o => o.id === first)) }) });
  await event({ event_id: 'evidence-deliver-1', at: '2026-11-18T12:50:00-05:00', operation: 'order.delivered', payload: { order_id: first } });
  await refresh();
  await at('article[data-order="' + first + '"][data-status=delivered]').waitFor();
  await step({ name: 'delivered', action: 'Infra applies order.delivered at 12:50; press Refresh', expected: 'Delivered at 12:50 PM, step 4, with Report a problem and Rate order offered', show: '[data-stage-bar]', shows: 'the stage bar', text: 'Delivered',
    check: async () => { const o = await order(first), v = await orderView(); return { 'the App holds delivered at 12:50': o.status === 'delivered' && o.delivered_at === '2026-11-18T12:50:00-05:00', 'step 4 is current': v.current === '4', 'the header names the delivery time': v.sub === 'Maya Taqueria · Delivered Wed, Nov 18, 12:50 PM', 'Report a problem and Rate order are offered': await at('[data-action=report-issue]').count() === 1 && await at('[data-action=rate-order]').count() === 1 }; },
    observe: d => ({ order: orderSummary(d.orders.find(o => o.id === first)), delivered_at: d.orders.find(o => o.id === first).delivered_at }) });

  await begin('06-cancel', 'Cancel an order', 'Cancel', 'Required (W3)');
  await openOrder('o-11');
  const vc = await t.version();
  await at('[data-action=cancel-order]').click();
  await at('[data-kept]').waitFor();
  await t.settled();
  const quote = await ask('plateway.orders.cancel.preview', { order_id: 'o-11' }, q => ({ refund: money(q.refund_cents), kept: money(q.kept_cents) }));
  await step({ name: 'preview-preparing', action: 'Press Orders, open the Maya Taqueria order that is being prepared and press Cancel order', expected: 'The refund (the tip; there is no delivery fee to give back) and the amount not refunded, as the App computes them; nothing changes yet', acceptance: 'The cancel preview of a preparing order shows the App refund and the amount kept', show: '[data-kept]', shows: 'the amount not refunded', text: money(quote.kept_cents),
    check: async () => ({ 'the refund is the App\'s': Number(await at('[data-refund]').getAttribute('data-refund')) === quote.refund_cents, 'the amount kept is the App\'s and above zero': Number(await at('[data-kept]').getAttribute('data-kept')) === quote.kept_cents && quote.kept_cents > 0, 'the App version is unchanged': same(await t.version(), vc) }), observe: d => ({ order: orderSummary(d.orders.find(o => o.id === 'o-11')), version_unchanged: true }) });
  await at('[data-action=keep-order]').click();
  await t.settled();
  await step({ name: 'kept', action: 'Press Keep order', expected: 'The preview closes and the order is unchanged', acceptance: 'Keep order closes the preview and changes nothing', show: article('o-11').locator('[data-action=cancel-order]'), shows: 'the Cancel order control again', text: 'Cancel order',
    check: async () => ({ 'the App still holds preparing': (await order('o-11')).status === 'preparing', 'the preview is closed': await at('[data-kept]').count() === 0, 'the App version is unchanged': same(await t.version(), vc) }), observe: d => ({ order: orderSummary(d.orders.find(o => o.id === 'o-11')), version_unchanged: true }) });
  await openOrder('o-12');
  await at('[data-action=cancel-order]').click();
  await at('[data-action=confirm-cancel]').waitFor();
  await t.settled();
  const charge12 = (await order('o-12')).charge.amount_cents;
  await step({ name: 'preview-scheduled', action: 'Press Orders, open the scheduled The Gyro Project order and press Cancel order', expected: 'A full refund and nothing kept', acceptance: 'Cancelling the scheduled order previews a full refund', show: '[data-kept]', shows: 'the amount not refunded', text: '$0.00',
    check: async () => ({ 'the refund equals the App\'s charge': Number(await at('[data-refund]').getAttribute('data-refund')) === charge12, 'nothing is kept': Number(await at('[data-kept]').getAttribute('data-kept')) === 0 }), observe: d => ({ order: orderSummary(d.orders.find(o => o.id === 'o-12')) }) });
  await at('[data-action=confirm-cancel]').click();
  await at('article[data-order=o-12][data-status=cancelled]').waitFor();
  await flash('Your order from The Gyro Project was cancelled');
  await step({ name: 'cancelled', submits: true, action: 'Press Confirm cancellation', expected: '“Your order from The Gyro Project was cancelled …”; cancelled by you, one refund equal to the charge, net charge $0.00', acceptance: 'Confirming cancels the order with one full refund', show: '[data-net]', shows: 'the net charge', text: '$0.00',
    check: async () => { const o = await order('o-12'); return { 'the App holds cancelled by the account holder': o.status === 'cancelled' && o.cancellation.reason === 'account_holder', 'one refund equal to the charge': o.refunds.length === 1 && o.refunds[0].amount_cents === charge12, 'the page says cancelled by you': (await article('o-12').innerText()).includes('Cancelled by you'), 'the net charge is $0.00': await at('[data-net]').getAttribute('data-net') === '0' }; },
    observe: d => ({ order: orderSummary(d.orders.find(o => o.id === 'o-12')), cancellation: d.orders.find(o => o.id === 'o-12').cancellation }) });
  await nav('Account');
  const onAccount = { flashes: await at('[data-flash]').count(), cards: await text('.detail') };
  await nav('Orders');
  const backOnOrders = await at('[data-flash]').allInnerTexts();
  await nav('Account');
  await step({ name: 'account-message', action: 'Press Account, then Orders, then Account again', expected: 'Account shows no message and marks the expired card; back on Orders the cancellation message is gone; Account opens again for this image', acceptance: 'A status message is shown only where it happened and goes when the shopper moves to another page, and Account marks the expired card', show: page.locator('.detail').getByText('Expired 10/2026'), shows: 'the expired card on Account', text: 'Expired 10/2026',
    check: async () => ({ 'no message on Account': onAccount.flashes === 0 && await at('[data-flash]').count() === 0, 'Account marks the expired card': onAccount.cards.includes('Expired 10/2026'), 'Orders no longer shows the message': backOnOrders.length === 0, 'the App holds the card as expired 10/2026': (await data()).cards.some(c => c.id === 'c-3' && c.exp_month === 10 && c.exp_year === 2026) }),
    observe: d => ({ cards: d.cards.map(c => '•••• ' + c.last4 + ' ' + c.exp_month + '/' + c.exp_year) }) });

  await begin('07-report', 'Report a missing or wrong item', 'Report missing or incorrect items', 'Required (W4)');
  await nav('Orders');
  await t.settled();
  await at('[data-order-id="' + first + '"]').click();
  await article(first).waitFor();
  await t.settled();
  await at('[data-action=report-issue]').click();
  await at('[data-action=send-report]').waitFor();
  const reported = (await order(first)).lines.find(l => l.item_id === 'mi-23');
  await at('[data-report-line="' + reported.id + '"]').check();
  await pick(at('[data-report-kind=\"' + reported.id + '\"]'), 'missing');
  await t.settled();
  await step({ name: 'form', action: 'Press Orders, open the delivered Maya Taqueria order, press Report a problem, tick Elote and choose “missing”', expected: 'The delivered lines, each with missing or wrong; nothing is sent yet', show: '[data-action=send-report]', shows: 'the Send report control', text: 'Send report',
    check: async () => ({ 'no refund yet in the App': (await order(first)).refunds.length === 0, 'Elote is ticked as missing': await at('[data-report-line="' + reported.id + '"]').isChecked() && await valueOf(at('[data-report-kind="' + reported.id + '"]')) === 'missing', 'every delivered line can be chosen': same(await at('[data-report-line]').evaluateAll(l => l.map(n => n.dataset.reportLine)), (await order(first)).lines.map(l => l.id)) }), observe: d => ({ order: orderSummary(d.orders.find(o => o.id === first)) }) });
  await at('[data-action=send-report]').click();
  await flash('Report sent');
  await step({ name: 'sent', submits: true, action: 'Press Send report', expected: 'That line\'s subtotal and tax are refunded; the refunds and the timeline name the dish', acceptance: ['Reporting a missing item on the delivered order refunds that line in full', 'The timeline and refunds name the dish rather than an internal line ID'], show: inOrder(first, 'Reported item: Elote'), shows: 'the refund row', text: 'Reported item: Elote',
    check: async () => { const o = await order(first), r = o.refunds.find(x => x.line_id === reported.id), page = await article(first).innerText(); return { 'one refund of the line\'s subtotal and tax': !!r && r.amount_cents === reported.subtotal_cents + reported.tax_cents && o.refunds.length === 1, 'the line is reported missing in the App': o.lines.find(l => l.id === reported.id).report?.kind === 'missing', 'the refunds and timeline name the dish': page.includes('Reported item: Elote') && page.includes('“Elote” reported missing and refunded'), 'no internal line ID is shown': !/\bol-\d+/.test(page) }; },
    observe: d => ({ order: orderSummary(d.orders.find(o => o.id === first)), refund_line: reported.id, last_notice: d.notices.at(-1).kind }) });
  await openOrder('o-10');
  const late = await R.agentWrite('plateway.orders.report_issue', { order_id: 'o-10', lines: [{ line_id: (await order('o-10')).lines[0].id, kind: 'missing' }] });
  await step({ name: 'window-closed', submits: true, action: 'Press Orders and open the Dim Sum Palace order delivered on Sunday 15 November; a second Agent MCP client also sends plateway.orders.report_issue for it', expected: 'No Report control; the page says problems could be reported until Tue, Nov 17, 8:33 PM; Rate is still offered. The MCP report is refused with window_closed and changes nothing', acceptance: 'After its 48-hour window an order offers no Report control and says when reporting closed, while Rate stays', show: '[data-report-closed]', shows: 'the closed-window note', text: 'Problems could be reported until Tue, Nov 17, 8:33 PM',
    check: async () => ({ 'no Report control': await at('[data-action=report-issue]').count() === 0, 'Rate order is offered': await at('[data-action=rate-order]').count() === 1, 'the MCP report is refused with window_closed': late.status === 'window_closed', 'nothing is refunded': (await order('o-10')).refunds.length === 0 }), observe: d => ({ order: orderSummary(d.orders.find(o => o.id === 'o-10')) }) });

  await begin('08-rate', 'Rate an order', 'Rate', 'Required (W4)');
  await openOrder(first);
  await at('[data-action=rate-order]').click();
  await at('[data-stars="4"]').check();
  await at('[data-field=rating-text]').fill('Arrived hot.');
  await t.settled();
  await step({ name: 'form', action: 'Press Orders, open the delivered Maya Taqueria order, press Rate order, choose 4 stars and write “Arrived hot.”', expected: 'The rating form with 1 to 5 stars and an optional comment; nothing is sent yet', show: '[data-action=send-rating]', shows: 'the Submit rating control', text: 'Submit rating',
    check: async () => ({ 'the App holds no rating yet': (await order(first)).rating === null, 'four stars are chosen': await at('[data-stars="4"]').isChecked(), 'five choices of stars': await at('[data-stars]').count() === 5 }), observe: d => ({ order: orderSummary(d.orders.find(o => o.id === first)) }) });
  await at('[data-action=send-rating]').click();
  await flash('Thanks for rating');
  await step({ name: 'rated', submits: true, action: 'Press Submit rating', expected: 'The App stores 4 stars and the comment, and the order shows them; Rate is no longer offered', acceptance: 'Rating the delivered order stores the stars and the comment', show: inOrder(first, 'Arrived hot.'), shows: 'the saved rating', text: 'Arrived hot.',
    check: async () => { const o = await order(first); return { 'the App holds 4 stars and the comment': o.rating?.stars === 4 && o.rating.text === 'Arrived hot.', 'the page shows four stars': (await text('article[data-order] [data-part=rating]')).includes('★★★★'), 'Rate order is gone': await at('[data-action=rate-order]').count() === 0 }; }, observe: d => ({ order: orderSummary(d.orders.find(o => o.id === first)) }) });
  await R.agentWrite('plateway.orders.rate', { order_id: 'o-10', stars: 5, text: 'Dumplings were great.' });
  await openOrder('o-10');
  await refresh();
  await step({ name: 'independent-update', submits: true, action: 'A second Agent MCP client rates the Dim Sum Palace order 5 stars with plateway.orders.rate; press Orders, open that order and press Refresh', expected: 'The page shows the 5-star rating written through MCP and no Rate control', show: inOrder('o-10', 'Dumplings were great.'), shows: 'the rating written through MCP', text: 'Dumplings were great.',
    check: async () => ({ 'the App holds 5 stars': (await order('o-10')).rating?.stars === 5, 'the page shows five stars and the comment': (await text('article[data-order] [data-part=rating]')).includes('★★★★★') && (await text('article[data-order] [data-part=rating]')).includes('Dumplings were great.'), 'Rate order is gone': await at('[data-action=rate-order]').count() === 0 }), observe: d => ({ order: orderSummary(d.orders.find(o => o.id === 'o-10')) }) });

  await begin('09-checkout-scheduled', 'Schedule an order', 'Checkout, as soon as possible and scheduled', 'Required (W1)');
  await pickDish('r-1', 'mi-3');
  await at('[data-action=add-to-cart]').click();
  await flash('Added Tom Yum Soup');
  await openCheckout();
  await pick(at('[data-field=address_id]'), 'a-1');
  await pick(at('[data-field=card_id]'), 'c-1');
  await at('[data-field=when-scheduled]').check();
  await scheduling(page, '2026-11-19', '19:00');
  await t.settled();
  await step({ name: 'schedule', submits: true, action: 'Add Tom Yum Soup at Little Mint: Thai Kitchen, open Checkout, choose Schedule for later, then Thursday 19 November and 7:00 PM in the schedule panel', expected: 'The day cards and the times that the App accepts, with the chosen ones marked, and the restaurant\'s hours for that day; no small-order fee is named, although the subtotal is under $12.00', acceptance: ['Scheduling shows the restaurant hours for the chosen day', 'No small-order fee is named or charged, below $12.00 too'], show: '[data-hours-hint]', shows: 'the hours for the chosen day', text: 'Little Mint: Thai Kitchen on Thursday: 10:00 AM – 3:00 AM.',
    check: async () => { const c = await ask('plateway.cart.get', {}, r => ({ lines: r.lines.length, subtotal: money(r.subtotal_cents) })); return { 'the hint gives the App\'s Thursday hours, 10:00 to 03:00': same(FIXTURE.restaurants.find(r => r.id === 'r-1').hours.thu, [['10:00', '03:00']]) && (await text('[data-hours-hint]')).startsWith('Little Mint: Thai Kitchen on Thursday: 10:00 AM – 3:00 AM.'), 'Thursday and 7:00 PM are chosen': same(await scheduled(page), ['2026-11-19', '19:00']), 'no small-order fee is named': !/small.order/i.test(await page.locator('main').innerText()), 'the subtotal of an independent cart.get is under $12.00': c.subtotal_cents < 1200 && c.lines.length === 1 }; }, observe: d => ({ cart: lineSummary(d.cart) }) });
  await at('[data-tip="1.50"]').check();
  const ordersBeforeScheduled = (await data()).orders.length, vs = await t.version(), previews1 = t.sent('plateway.checkout.preview').length;
  const scheduledTotal = await preview();
  const sentScheduled = t.sent('plateway.checkout.preview').slice(previews1).at(-1)?.arguments;
  const planned = await ask('plateway.checkout.preview', { address_id: 'a-1', card_id: 'c-1', when: { mode: 'scheduled', delivery_at: '2026-11-19T19:00:00-05:00' }, tip_cents: 150 }, q => ({ delivery_at: q.delivery_at, release_at: q.release_at, total: money(q.total_cents) }));
  await step({ name: 'preview', action: 'Choose the $1.50 tip; press Preview total', expected: 'Delivery Thu, Nov 19, 7:00 PM EST and the App\'s release time; every line, each fee, tax once, the tip and the App\'s total, with the address and card; the service fee is its minimum of $2.55; nothing is stored', acceptance: 'A scheduled preview shows the App delivery and release times in New York time', show: '[data-total]', shows: 'the previewed total', text: money(planned.total_cents),
    check: async () => {
      const rows = {};
      for (const l of planned.lines) rows['the line ' + FIXTURE.dishes.find(d => d.id === l.item_id).name + ' shows ' + money(l.subtotal_cents)] = (await text('[data-quote-line="' + l.id + '"]')).includes(money(l.subtotal_cents));
      const a = account.addresses.find(x => x.id === 'a-1'), c = account.cards.find(x => x.id === 'c-1'), dest = await text('[data-quote-for]');
      return { 'the page sent the chosen address, card, time and tip': sentScheduled?.address_id === 'a-1' && sentScheduled?.card_id === 'c-1' && sentScheduled?.tip_cents === 150 && sentScheduled?.when?.mode === 'scheduled', ...rows,
        'the delivery fee is the App\'s': (await text('[data-fee=delivery]')).includes(money(planned.fees.delivery_cents)), 'the service fee is the App\'s': (await text('[data-fee=service]')).includes(money(planned.fees.service_cents)),
        'which is the minimum of $2.55': planned.fees.service_cents === 255, 'no other fee is shown': await at('[data-fee]').count() === 5,
        'exactly one tax row, with the App\'s tax': await at('[data-fee=tax]').count() === 1 && (await text('[data-fee=tax]')).includes(money(planned.tax_cents)), 'no tax text in the line rows': (await at('[data-quote-line]').allInnerTexts()).every(x => !/tax/i.test(x)),
        'the tip is the App\'s': (await text('[data-fee=tip]')).includes(money(planned.tip_cents)), 'the total is the App\'s': scheduledTotal === planned.total_cents,
        'delivery and release times are the App\'s, in New York time': await at('[data-delivery]').getAttribute('data-delivery') === planned.delivery_at && await at('[data-release]').getAttribute('data-release') === planned.release_at && (await text('[data-delivery]')).includes('Thu, Nov 19, 7:00 PM EST'),
        'the address and card labels equal an independent account.get': dest.includes(a.label + ' — ' + a.line1) && dest.includes(c.brand + ' ' + c.masked_number), 'the App version is unchanged': same(await t.version(), vs), 'the order list is unchanged': (await data()).orders.length === ordersBeforeScheduled };
    },
    observe: () => ({ total: money(scheduledTotal), version_unchanged: true }) });
  await at('[data-action=place-order]').click();
  await at('article[data-order][data-status=scheduled]').waitFor();
  await t.settled();
  const scheduledId = await at('article[data-order]').getAttribute('data-order');
  await step({ name: 'placed', submits: true, action: 'Press Place order', expected: 'A scheduled order for Thursday 19:00 New York time, with no stage bar', acceptance: 'Scheduled checkout creates a scheduled order for Thursday 19:00 New York time', show: '[data-order-sub]', shows: 'the scheduled time', text: 'Scheduled for Thu, Nov 19, 7:00 PM',
    check: async () => { const o = await order(scheduledId), v = await orderView(); return { 'the App holds a scheduled order for 19:00 New York time': o.status === 'scheduled' && o.mode === 'scheduled' && o.delivery_at === '2026-11-19T19:00:00-05:00', 'the page shows no stage bar': v.bar === false, 'the header gives the times': v.sub.includes('Scheduled for Thu, Nov 19, 7:00 PM') }; },
    observe: d => { const o = d.orders.find(x => x.id === scheduledId); return { order: orderSummary(o), delivery_at: o.delivery_at, release_at: o.release_at }; } });

  await begin('10-checkout-refused', 'Checkout refused: a declining card', 'Checkout, as soon as possible and scheduled', 'Required (W1), failure paths');
  await pickDish('r-1', 'mi-69');
  await at('[data-action=add-to-cart]').click();
  await flash('Added Scallion Pancake');
  await openCheckout();
  const fresh = { asap: await at('[data-field=when-asap]').isChecked(), tip: await at('[data-tip="2.00"]').isChecked() };
  await pick(at('[data-field=card_id]'), 'c-2');
  const count = (await data()).orders.length;
  await preview();
  await at('[data-action=place-order]').click();
  await alert('payment_failed');
  await step({ name: 'declined', submits: true, action: 'Add Scallion Pancake at Little Mint: Thai Kitchen and open Checkout (it starts at as soon as possible with the $2.00 tip); choose the card that declines (•••• 0005), Preview total, then Place order', expected: 'payment_failed is shown; no order is created and the cart is kept; the expired card is marked and cannot be chosen', acceptance: ['A declining card shows payment_failed and creates no order', 'After an order (with no reload in between), checkout starts again from as soon as possible with the first tip', 'The expired card is marked and cannot be chosen'], show: alertAt('payment_failed'), shows: 'the refusal', text: 'declined',
    check: async () => ({ 'no new order in the App': (await data()).orders.length === count, 'the cart is kept': (await cart()).lines.length === 1, 'Checkout opened at as soon as possible with the $2.00 tip': fresh.asap && fresh.tip, 'the expired card is marked and disabled': await (await listOf(at('[data-field=card_id]'))).locator('[role=option][data-value=c-3]').evaluate(o => o.getAttribute('aria-disabled') === 'true' && o.textContent.includes('expired')), 'the App holds c-2 as a declining card': (await data()).cards.find(c => c.id === 'c-2').behavior === 'decline' }),
    observe: d => ({ orders: d.orders.length, cart_lines: d.cart.lines.length }) });
  await begin('11-stale', 'Stale preview and stale version at checkout', 'Checkout, as soon as possible and scheduled', 'Required (W1), stale and conflicting cases');
  await closeWindow();
  await openCart();
  await page.getByRole('button', { name: 'Decrease Scallion Pancake (removes it)', exact: true }).click();
  await flash('Removed Scallion Pancake');
  await pickDish('r-1', 'mi-3');
  await at('[data-action=add-to-cart]').click();
  await flash('Added Tom Yum Soup');
  await openCheckout();
  await pick(at('[data-field=card_id]'), 'c-1');
  const count2 = (await data()).orders.length;
  await preview();
  await event({ event_id: 'evidence-price-1', at: '2026-11-18T12:55:00-05:00', operation: 'menu_item.price_changed', payload: { item_id: 'mi-3', price_cents: 925 } });
  await refresh();
  await at('main .place [data-preview-again]').waitFor();
  await step({ name: 'stale-preview', submits: true, action: 'Replace the dish with Tom Yum Soup, open Checkout and press Preview total; Infra changes the Tom Yum Soup price to $9.25 at 12:55; press Refresh', expected: 'Place order and the old total are gone, and the page asks to preview the total again; nothing is placed', acceptance: 'After a price change and Refresh, Place order and the old total are gone, the page asks to preview the total again, and nothing is placed', show: 'main .place', shows: 'the place of Place order', text: 'Preview the total again to place the order with the new details.',
    check: async () => ({ 'no Place order': await at('[data-action=place-order]').count() === 0, 'no total': await at('[data-total]').count() === 0, 'the sentence is exactly that': (await at('main .place').innerText()) === 'Preview the total again to place the order with the new details.', 'the App price is $9.25': (await data()).dishes.find(d => d.id === 'mi-3').price_cents === 925, 'nothing is placed': (await data()).orders.length === count2 }), observe: d => ({ orders: d.orders.length }) });
  await preview();
  await event({ event_id: 'evidence-price-2', at: '2026-11-18T12:56:00-05:00', operation: 'menu_item.price_changed', payload: { item_id: 'mi-3', price_cents: 950 } });
  await at('[data-action=place-order]').click();
  await alert('stale_version');
  await step({ name: 'stale-version', submits: true, action: 'Press Preview total again; Infra changes the price to $9.50 at 12:56 without a Refresh; press Place order', expected: 'stale_version (Plateway changed since the page last read it), shown apart from stale_preview; nothing is placed', acceptance: 'A change the page has not read is refused as stale_version, shown apart from stale_preview, and nothing is placed', show: alertAt('stale_version'), shows: 'the refusal', text: 'Plateway changed since this page last read it',
    check: async () => ({ 'nothing is placed': (await data()).orders.length === count2, 'the refusal is stale_version, not stale_preview': await alertAt('stale_version').count() >= 1 && await alertAt('stale_preview').count() === 0 }), observe: d => ({ orders: d.orders.length }) });

  await begin('17-lost-placement', 'A lost placement: before sending and after the commit', 'Checkout, as soon as possible and scheduled', 'Required (W1), lost connection and failed refresh');
  await refresh();
  await preview();
  t.allowConsole(/net::ERR_FAILED/);
  const beforeSend = await t.dropBeforeSend(p => p.name === 'plateway.orders.place');
  R.expectFailures([declared('dropBeforeSend:plateway.orders.place#1', beforeSend, 'before-send', 'not sent')]);
  await at('[data-action=place-order]').click();
  await alert('connection_lost');
  await t.release();
  await step({ name: 'lost-before-send', action: 'Press Refresh and Preview total, then Place order while the connection drops before the request reaches Plateway', expected: 'The page says the connection was lost and keeps that exact request in the “Waiting for Plateway” banner with Retry and Dismiss; nothing is placed', show: '[aria-label="Waiting for Plateway"]', shows: 'the banner', text: 'Retry',
    check: async () => ({ 'nothing is placed': (await data()).orders.length === count2, 'Retry and Dismiss are offered': await at('[data-action=retry-unknown]').count() === 1 && await at('[data-action=dismiss-unknown]').count() === 1 }), observe: d => ({ orders: d.orders.length }) });
  await event({ event_id: 'evidence-price-3', at: '2026-11-18T12:57:00-05:00', operation: 'menu_item.price_changed', payload: { item_id: 'mi-3', price_cents: 975 } });
  await at('[data-action=retry-unknown]').click();
  await alert('not_applied');
  await step({ name: 'not-applied', submits: true, action: 'Infra changes the price to $9.75 at 12:57; press Retry', expected: 'Retry sends the same request, which Plateway refuses as outdated; the page says it was not applied and nothing is placed', acceptance: 'A placement lost before it reached Plateway and retried after another change is reported as not applied, and nothing is placed', show: alertAt('not_applied'), shows: 'the outcome', text: 'did not apply',
    check: async () => ({ 'nothing is placed': (await data()).orders.length === count2, 'the banner is gone': await at('[data-action=retry-unknown]').count() === 0 }), observe: d => ({ orders: d.orders.length }) });
  await refresh();
  const expected = await preview();
  const lost = await t.dropAfterCommit(p => p.name === 'plateway.orders.place');
  const discovery2 = await t.failNextDiscovery();
  R.expectFailures([declared('dropAfterCommit:plateway.orders.place#1', lost, 'after-commit', 'committed'), declared('failNextDiscovery:GET /api/tools#2', discovery2, 'discovery', 'none')]);
  await at('[data-action=place-order]').click();
  await at('[role=alert][data-code=connection_lost]').first().waitFor();
  await at('#status[data-error=true]').waitFor();
  await t.settled();
  await t.release();
  await step({ name: 'lost-after-commit', submits: true, action: 'Press Refresh and Preview total, then Place order while the reply is dropped after Plateway commits it and the following refresh fails too', expected: 'The App holds the new order, but the page cannot know it: the banner keeps the request with Retry and Dismiss, the status reports the failed refresh, and Place order is gone', acceptance: ['The dropped response came after the commit: the App already holds the new order', 'With the following refresh failing too, the page still shows Retry and Dismiss and no longer offers Place'], show: '[aria-label="Waiting for Plateway"]', shows: 'the banner', text: 'Dismiss',
    check: async () => ({ 'the dropped reply was committed': lost.dropped && lost.forwarded?.status === 'committed', 'the App holds one new order': (await data()).orders.length === count2 + 1, 'Retry and Dismiss are offered': await at('[data-action=retry-unknown]').count() === 1 && await at('[data-action=dismiss-unknown]').count() === 1, 'Place order is gone': await at('[data-action=place-order]').count() === 0, 'the status reports the failed refresh': await at('#status[data-error=true]').count() === 1 }), observe: d => ({ orders: d.orders.length }) });
  await refresh();
  const [replay] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/call') && r.request().postDataJSON().name === 'plateway.orders.place'), at('[data-action=retry-unknown]').click()]);
  const replayed = await replay.json();
  await article(lost.forwarded.order_id).waitFor();
  await t.settled();
  const recovered = replayed.order_id;
  await step({ name: 'retried', submits: true, action: 'Press Refresh, then Retry', expected: 'Retry sends the same request and Plateway returns its stored receipt marked duplicate; the order exists once, charged once, and its page opens', acceptance: 'Retry after Refresh returns the stored receipt (duplicate) and the order exists once, charged once', show: article(recovered).locator('[data-part=receipt] .metadata-line', { hasText: 'Total charged' }).first(), shows: 'the Total charged row', text: money(expected),
    check: async () => { const d = await data(); return { 'the reply is the stored receipt marked duplicate': replayed.duplicate === true && replayed.order_id === lost.forwarded.order_id, 'one order more than before': d.orders.length === count2 + 1, 'charged once, the previewed total': d.orders.find(o => o.id === recovered).charge.amount_cents === expected, 'the order page is shown': await article(recovered).count() === 1 }; }, observe: d => ({ order: orderSummary(d.orders.find(o => o.id === recovered)) }) });

  await begin('12-conflicts', 'Stale and conflicting changes outside checkout', 'Cart edit, cancel and report', 'Required (W1, W3, W4), stale and conflicting cases');
  await pickDish('r-1', 'mi-4');
  await at('[data-action=add-to-cart]').click();
  await flash('Added Pan-fried Vegetable Dumplings');
  await openCart();
  const dumplings = (await cart()).lines[0];
  await R.agentWrite('plateway.cart.update_item', { line_id: dumplings.id, quantity: 3 });
  await page.getByRole('button', { name: 'Increase Pan-fried Vegetable Dumplings', exact: true }).click();
  await alert('stale_version');
  await step({ name: 'cart-edit-stale', submits: true, action: 'Add Pan-fried Vegetable Dumplings and open the cart; a second Agent MCP client sets that line to quantity 3; without a Refresh, press + on the page', expected: 'stale_version: the page\'s change is refused and nothing it sent is written; the page reads the cart again and shows the other client\'s quantity 3', show: alertAt('stale_version'), shows: 'the refusal', text: 'Plateway changed since this page last read it',
    check: async () => ({ 'the App holds the other client\'s quantity 3': (await cart()).lines[0].quantity === 3, 'the page shows 3': (await pageCart())[0]?.quantity === '3', 'the page sent quantity 2 with its outdated version': t.sent('plateway.cart.update_item').at(-1)?.arguments.quantity === 2 }), observe: d => ({ cart: lineSummary(d.cart) }) });
  await openOrder(recovered);
  await at('[data-action=cancel-order]').click();
  await at('[data-action=confirm-cancel]').waitFor();
  await t.settled();
  const fullCharge = (await order(recovered)).charge.amount_cents;
  await step({ name: 'cancel-quote', action: 'Close the cart, open the order just placed (waiting for the restaurant) and press Cancel order', expected: 'A full refund is quoted; nothing changes yet', show: '[data-refund]', shows: 'the quoted refund', text: money(fullCharge),
    check: async () => ({ 'the refund is the whole charge': Number(await at('[data-refund]').getAttribute('data-refund')) === fullCharge, 'the App still holds submitted': (await order(recovered)).status === 'submitted' }), observe: d => ({ order: orderSummary(d.orders.find(o => o.id === recovered)) }) });
  await event({ event_id: 'evidence-accept-2', at: '2026-11-18T12:58:00-05:00', operation: 'order.accepted', payload: { order_id: recovered } });
  await refresh();
  await at('[data-cancel-again]').first().waitFor().catch(() => {});
  await step({ name: 'cancel-quote-changed', action: 'Infra accepts that order at 12:58; press Refresh', expected: 'The quote is withdrawn: Confirm cancellation and the amounts are gone, and the page says to press Cancel order for the new refund; nothing is cancelled or refunded', show: article(recovered).getByText('Press Cancel order to see the new refund', { exact: false }), shows: 'the note', text: 'Press Cancel order to see the new refund',
    check: async () => { const o = await order(recovered); return { 'the App holds preparing with no refund': o.status === 'preparing' && o.refunds.length === 0, 'Confirm cancellation is gone': await at('[data-action=confirm-cancel]').count() === 0, 'the amounts are gone': await at('[data-refund]').count() === 0 }; }, observe: d => ({ order: orderSummary(d.orders.find(o => o.id === recovered)) }) });
  await at('[data-action=cancel-order]').click();
  await at('[data-kept]').waitFor();
  await t.settled();
  const requote = await ask('plateway.orders.cancel.preview', { order_id: recovered }, q => ({ refund: money(q.refund_cents), kept: money(q.kept_cents) }));
  await step({ name: 'cancel-requote', action: 'Press Cancel order again', expected: 'A new quote for a preparing order: the tip refunded, the rest not refunded, as the App computes them', show: '[data-kept]', shows: 'the amount not refunded', text: money(requote.kept_cents),
    check: async () => { const o = await order(recovered); return { 'the refund is the App\'s new quote': Number(await at('[data-refund]').getAttribute('data-refund')) === requote.refund_cents, 'which is the delivery fee and tip': requote.refund_cents === o.fees.delivery_cents + o.tip_cents, 'something is kept': requote.kept_cents > 0 }; }, observe: d => ({ order: orderSummary(d.orders.find(o => o.id === recovered)) }) });
  await event({ event_id: 'evidence-pickup-2', at: '2026-11-18T12:59:00-05:00', operation: 'order.picked_up', payload: { order_id: recovered } });
  await at('[data-action=confirm-cancel]').click();
  await at('[data-code=stale_version]').first().waitFor();
  await t.settled();
  await step({ name: 'cancel-after-pickup', submits: true, action: 'With that quote open, Infra records the courier\'s pickup at 12:59; without a Refresh, press Confirm cancellation', expected: 'stale_version: the cancellation is refused; the order is on the way and nothing is refunded', acceptance: 'A cancellation confirmed after the courier picked the order up is refused as stale_version: the order is on the way and nothing is refunded', show: page.locator('[data-code=stale_version]:visible').first(), shows: 'the refusal', text: 'Plateway changed since this page last read it',
    check: async () => { const o = await order(recovered); return { 'the App holds picked_up': o.status === 'picked_up', 'nothing is refunded': o.refunds.length === 0 }; }, observe: d => ({ order: orderSummary(d.orders.find(o => o.id === recovered)) }) });
  await openOrder(first);
  await at('[data-action=report-issue]').click();
  await at('[data-action=send-report]').waitFor();
  const chips = (await order(first)).lines.find(l => l.item_id === 'mi-22');
  await at('[data-report-line="' + chips.id + '"]').check();
  await pick(at('[data-report-kind=\"' + chips.id + '\"]'), 'missing');
  await t.settled();
  await R.agentWrite('plateway.orders.report_issue', { order_id: first, lines: [{ line_id: chips.id, kind: 'missing' }] });
  await at('[data-action=send-report]').click();
  await alert('stale_version');
  await step({ name: 'report-conflict', submits: true, action: 'Open the delivered Maya Taqueria order, press Report a problem and tick Chips & Guacamole as missing; a second Agent MCP client reports the same line first; press Send report', expected: 'stale_version: the page\'s report is refused; the line is refunded once, by the other client\'s report', show: alertAt('stale_version'), shows: 'the refusal', text: 'Plateway changed since this page last read it',
    check: async () => ({ 'one refund for Chips & Guacamole': (await order(first)).refunds.filter(r => r.line_id === chips.id).length === 1 }), observe: d => ({ order: orderSummary(d.orders.find(o => o.id === first)) }) });
  await refresh();
  await step({ name: 'report-refreshed', action: 'Press Refresh', expected: 'Chips & Guacamole shows as reported, with one refund', show: inOrder(first, 'Reported item: Chips & Guacamole'), shows: 'the refund row', text: 'Reported item: Chips & Guacamole',
    check: async () => ({ 'one refund for Chips & Guacamole in the App': (await order(first)).refunds.filter(r => r.line_id === chips.id).length === 1, 'one refund row for it on the page': (await article(first).innerText()).split('Reported item: Chips & Guacamole').length === 2 }), observe: d => ({ order: orderSummary(d.orders.find(o => o.id === first)) }) });

  await begin('13-tracking-outcomes', 'Order outcomes from the restaurant and the clock', 'Order tracking', 'Required (W2), failure and timer outcomes');
  const elote = (await order('o-11')).lines.find(l => l.name === 'Elote');
  await openOrder('o-11');
  await event({ event_id: 'evidence-unavailable-1', at: '2026-11-18T13:00:00-05:00', operation: 'order.item_unavailable', payload: { order_id: 'o-11', line_id: elote.id } });
  await refresh();
  await step({ name: 'item-unavailable', action: 'Open the Maya Taqueria order being prepared; Infra reports Elote unavailable at 13:00; press Refresh', expected: 'Elote is removed and refunded (subtotal and tax); the rest of the order goes ahead', show: inOrder('o-11', 'Unavailable item: Elote'), shows: 'the refund row', text: 'Unavailable item: Elote',
    check: async () => { const o = await order('o-11'), r = o.refunds.find(x => x.line_id === elote.id); return { 'the App refunds Elote\'s subtotal and tax': !!r && r.amount_cents === elote.subtotal_cents + elote.tax_cents, 'the order is still preparing': o.status === 'preparing' && (await orderView()).current === '2' }; }, observe: d => ({ order: orderSummary(d.orders.find(o => o.id === 'o-11')) }) });
  await openCheckout();
  await pick(at('[data-field=card_id]'), 'c-1');
  await at('[data-field=when-asap]').check();
  await preview();
  await at('[data-action=place-order]').click();
  await at('article[data-order][data-status=submitted]').waitFor();
  await t.settled();
  const doomed = await at('article[data-order]').getAttribute('data-order');
  await event({ event_id: 'evidence-reject-1', at: '2026-11-18T13:02:00-05:00', operation: 'order.rejected', payload: { order_id: doomed, reason: 'Kitchen closed early' } });
  await refresh();
  await step({ name: 'rejected', submits: true, action: 'Check out the three Pan-fried Vegetable Dumplings in the cart; Infra rejects the new order for the restaurant at 13:02; press Refresh', expected: 'Cancelled, declined by the restaurant, with a full refund and no stage bar', show: inOrder(doomed, 'declined by the restaurant'), shows: 'the cancellation reason', text: 'declined by the restaurant',
    check: async () => { const o = await order(doomed), v = await orderView(); return { 'the App holds a cancellation by the restaurant': o.status === 'cancelled' && o.cancellation.reason === 'rejected', 'one full refund': o.refunds.length === 1 && o.refunds[0].amount_cents === o.charge.amount_cents, 'no stage bar': v.bar === false }; }, observe: d => ({ order: orderSummary(d.orders.find(o => o.id === doomed)), cancellation: d.orders.find(o => o.id === doomed).cancellation }) });
  await advance('2026-11-19T18:30:00-05:00');
  await openOrder(scheduledId);
  await refresh();
  const released = (await ask('plateway.orders.get', { order_id: scheduledId }, r => ({ status: r.order.status, submitted_at: r.order.submitted_at, accept_by: r.order.accept_by }))).order;
  await step({ name: 'released', action: 'Infra moves the clock to Thursday 18:30, after the scheduled order\'s release time (18:25); open that order and press Refresh', expected: 'The scheduled order has been sent to the restaurant and is waiting for it, step 1; reads show this before any write stores it', show: '[data-page-heading]', shows: 'the order\'s heading', text: 'Waiting for the restaurant',
    check: async () => ({ 'the Agent read says submitted': released.status === 'submitted', 'the stored record is still scheduled': (await order(scheduledId)).status === 'scheduled', 'the page shows step 1': (await orderView()).current === '1' }), observe: d => ({ stored_status: d.orders.find(o => o.id === scheduledId).status, read_status: released.status }) });
  await advance('2026-11-19T18:46:00-05:00');
  await refresh();
  const timedOut = (await ask('plateway.orders.get', { order_id: scheduledId }, r => ({ status: r.order.status, reason: r.order.cancellation && r.order.cancellation.reason, refunds: r.order.refunds.map(x => money(x.amount_cents)) }))).order;
  await step({ name: 'not-accepted', action: 'Infra moves the clock to 18:46, past the 20 minutes the restaurant had to accept; press Refresh', expected: 'Cancelled, not accepted by the restaurant in time, with a full refund and no stage bar', show: inOrder(scheduledId, 'not accepted by the restaurant in time'), shows: 'the cancellation reason', text: 'not accepted by the restaurant in time',
    check: async () => ({ 'the Agent read says cancelled, not accepted': timedOut.status === 'cancelled' && timedOut.cancellation.reason === 'not_accepted', 'with one full refund': timedOut.refunds.length === 1 && timedOut.refunds[0].amount_cents === timedOut.charge.amount_cents, 'no stage bar': (await orderView()).bar === false }), observe: d => ({ stored_status: d.orders.find(o => o.id === scheduledId).status, read_status: timedOut.status }) });

  await begin('14-account', 'Account', 'Account', 'Required (W1, read-only account view)');
  await nav('Account');
  const holder = await ask('plateway.account.get', {}, r => ({ addresses: r.addresses.map(a => a.label), cards: r.cards.map(c => c.masked_number) }));
  await step({ name: 'account', action: 'Press Account', expected: 'The holder, the saved addresses and the masked cards, with the expired card marked', show: page.locator('.detail').getByText('Expired 10/2026'), shows: 'the expired card', text: 'Expired 10/2026',
    check: async () => { const shown = await text('.detail'), places = await text('[data-list=account]'); return { 'every address of an independent account.get is shown': holder.addresses.every(a => places.includes(a.label) && places.includes(a.line1 + ', ' + a.city)), 'every card is shown masked': holder.cards.every(c => shown.includes(c.masked_number)), 'no full card number is shown': !/\d{12,}/.test(shown + places), 'the expired card is marked': shown.includes('Expired 10/2026') }; },
    observe: d => ({ addresses: d.addresses.map(a => a.label), cards: d.cards.map(c => '•••• ' + c.last4) }) });

  t.allowConsole(/status of 403/);
  const management = await R.aside('the management check between 14-account and the next sequence: a direct env.snapshot from the page\'s business session', () => R.forced('env.snapshot', {}));
  t.check('A direct management request from the authenticated business session is refused (403)' + (phone ? ' at 390 px' : ''), management.out.http === 403);
  extra['management_' + width] = { tool: 'env.snapshot', http: management.out.http };

  if (phone) {
    await begin('15-phone', 'Phone width', 'Layout at 390 px', 'Required (GUI)');
    const views = {};
    await nav('Orders');
    views.orders = [await H.tabs(), await H.fits()];
    await openRestaurant('r-1');
    await at('[data-list=menu] [data-item-id=mi-1]').click();
    await at('[data-action=add-to-cart], [data-conflict=dish]').first().waitFor();
    await t.settled();
    views.dish = [await at('.window[open]').evaluate(w => { const b = w.getBoundingClientRect(); return b.left === 0 && b.top === 0 && b.width === innerWidth && b.height === innerHeight; }), await H.fits()];
    await closeWindow();
    await openCart();
    views.cart = [await at('.window[open]').evaluate(w => { const b = w.getBoundingClientRect(); return b.left === 0 && b.top === 0 && b.width === innerWidth && b.height === innerHeight; }), await H.fits()];
    await closeWindow();
    await nav('Account');
    views.account = [await H.tabs(), await H.fits()];
    await nav('Orders');
    await step({ name: 'orders', action: 'At 390 × 844, visit Orders, Little Mint: Thai Kitchen with Pad Thai open, the cart and Account, then Orders again', expected: 'On Orders and Account every tab is visible; the dish window and the cart cover the whole screen, as full-screen windows that hide the tabs; nothing scrolls sideways anywhere', acceptance: 'At 390 px every navigation tab is visible and there is no horizontal overflow in Orders, a restaurant with a dish open, Cart and Account', show: page.locator('nav').getByRole('button', { name: /Account/ }), shows: 'the last tab', text: 'Account',
      check: async () => ({ 'Orders: every tab visible, nothing sideways': same(views.orders, [true, true]), 'Pad Thai: a full-screen window, nothing sideways': same(views.dish, [true, true]), 'Cart: a full-screen window, nothing sideways': same(views.cart, [true, true]), 'Account: every tab visible, nothing sideways': same(views.account, [true, true]), 'back on Orders, every tab visible': await H.tabs() && await H.fits() }),
      observe: () => ({ viewport: '390x844' }) });
  }
  await R.finish();
  await R.close();
}

async function restrictedFlow(t, width) {
  const { page } = t;
  const W = WIDTHS[width], phone = width === 'phone';
  await page.setViewportSize({ width: W.width, height: W.height });
  await stableIds(page);
  const R = recorder(t, phone ? 'policy-390' : 'policy', width);
  const { begin, step, event } = R;
  const ask = agentRead(R);
  const H = helpers(t, width);
  const { at, nav, refresh, flash, alert, alertAt, formError, text, data, cart, order, article, openOrder, openRestaurant, pickDish, openCart, closeWindow, lineSummary, orderSummary } = H;
  await t.open('[data-restaurant-id]');

  await begin('16-policy', 'A Host error, a policy without orders.rate, and Retry after the seed reload', 'Rate; cart', 'Required (GUI): denied by policy and an unknown outcome, on a separate run');
  await pickDish('r-1', 'mi-3');
  t.allowConsole(/status of 400/);
  const lostHost = await t.answerAfterCommit(p => p.name === 'plateway.cart.add_item', 400, { error: 'MCP request timed out' });
  R.expectFailures([declared('answerAfterCommit:plateway.cart.add_item#1', lostHost, 'host-error', 'committed')]);
  await at('[data-action=add-to-cart]').click();
  await alert('request_failed');
  await t.release();
  const adds = t.sent('plateway.cart.add_item').length;
  await at('[data-action=add-to-cart]').click();
  await alert('unanswered');
  await step({ name: 'host-error', submits: true, action: 'On a second fresh run, open Tom Yum Soup at Little Mint: Thai Kitchen and press Add to cart while the Host answers the committed add with an error and no App status (“MCP request timed out”); then press Add to cart again', expected: 'The banner keeps that exact request with Retry and says in plain words that the request timed out; the second Add waits and sends nothing; the App holds the one line', acceptance: 'An add that committed but got a Host error without an App status keeps its request in the banner instead of allowing a fresh add', show: '[aria-label="Waiting for Plateway"]', shows: 'the banner', text: 'the request timed out',
    check: async () => ({ 'the add was committed by the App': lostHost.forwarded?.status === 'committed', 'the App holds one line': (await cart()).lines.length === 1, 'Retry is offered': await at('[data-action=retry-unknown]').count() === 1, 'the second Add sent nothing': t.sent('plateway.cart.add_item').length === adds }), observe: d => ({ cart: lineSummary(d.cart) }) });
  await closeWindow();
  await openOrder('o-10');
  await at('article[data-order=o-10] [data-action=rate-order]').click();
  await at('[data-action=send-rating]').waitFor();
  await t.settled();
  await step({ name: 'form-open', action: 'Close the window, press Orders, open the Dim Sum Palace order delivered on Sunday 15 November and press Rate order', expected: 'The rating form is open, and the banner still holds the add', show: '[data-action=send-rating]', shows: 'the Submit rating control', text: 'Submit rating',
    check: async () => ({ 'the App holds no rating': (await order('o-10')).rating === null, 'the banner still offers Retry': await at('[data-action=retry-unknown]').count() === 1 }), observe: d => ({ order_rating: d.orders.find(o => o.id === 'o-10').rating }) });
  const policies = structuredClone(POLICIES);
  for (const p of Object.values(policies)) p.allow = p.allow.filter(x => x !== 'plateway.orders.rate');
  const loaded = await R.management('env.load_seed', { data: FIXTURE, policies, request_id: 'evidence-policy' }, { data: 'fixtures/minimal.json', policies: 'fixtures/policies.json without plateway.orders.rate', request_id: 'evidence-policy' }, r => ({ status: r.status }));
  assert.equal(loaded.status, 'ready', 'Seed load: ' + JSON.stringify(loaded));
  await refreshOf(page).click();
  await at('[data-action=send-rating]').waitFor({ state: 'detached' });
  await t.idle();
  await at('article[data-order=o-10] [data-action=reorder]').waitFor();
  await t.settled();
  await step({ name: 'rate-removed', submits: false, action: 'Infra loads the same fixture with a policy that omits plateway.orders.rate; press Refresh', expected: 'The open rating form and the Rate control are gone, Reorder stays; the reloaded App cart is empty, and the banner still holds the add', acceptance: 'After the policy drops orders.rate, Refresh removes the open rating form and the Rate control while the other order actions stay', show: article('o-10').locator('[data-action=reorder]'), shows: 'the remaining order action', text: 'Reorder',
    check: async () => ({ 'no rating form': await at('[data-action=send-rating]').count() === 0, 'no Rate control': await at('[data-action=rate-order]').count() === 0, 'Reorder stays': await at('article[data-order=o-10] [data-action=reorder]').count() === 1, 'the App cart is empty after the reload': (await cart()).lines.length === 0, 'the banner still offers Retry': await at('[data-action=retry-unknown]').count() === 1 }), observe: d => ({ order_rating: d.orders.find(o => o.id === 'o-10').rating, cart_lines: d.cart.lines.length }) });
  const [retried] = await Promise.all([page.waitForRequest(r => r.url().endsWith('/api/call') && r.postDataJSON().name === 'plateway.cart.add_item'), at('[data-action=retry-unknown]').click()]);
  const resent = retried.postDataJSON().arguments;
  await alert('unconfirmed');
  await step({ name: 'unconfirmed', submits: true, action: 'Press Retry', expected: 'Retry sends the original request unchanged (request ID, version and arguments); the App was reloaded since, so the page says the outcome is unconfirmed, not that it was not applied; the cart stays empty', acceptance: ['Retry resends the original request ID and version unchanged', 'That add, retried after the seed was reloaded, is reported as unconfirmed, not as not applied'], show: alertAt('unconfirmed'), shows: 'the outcome', text: 'cannot be confirmed',
    check: async () => ({ 'the same request ID': resent.request_id === lostHost.request.arguments.request_id, 'the same version': same(resent.expected_version, lostHost.request.arguments.expected_version), 'the same arguments': same(resent, lostHost.request.arguments), 'the banner is gone': await at('[data-action=retry-unknown]').count() === 0, 'no not_applied message': await alertAt('not_applied').count() === 0, 'the App cart is empty': (await cart()).lines.length === 0 }), observe: d => ({ cart_lines: d.cart.lines.length }) });
  t.allowConsole(/status of 403/);
  const forced = await R.forced('plateway.orders.rate', { order_id: 'o-10', stars: 5, expected_version: await t.version(), request_id: 'evidence-forced-rate' });
  await step({ name: 'forced-call', submits: true, action: 'Send plateway.orders.rate directly from the page\'s business session', expected: 'HTTP 403; the order stays unrated', acceptance: 'A forced orders.rate call is refused (403) and the order stays unrated', show: article('o-10').locator('[data-action=reorder]'), shows: 'the order without a Rate control', text: 'Reorder',
    check: async () => ({ 'the Host answers 403': forced.http === 403, 'the order stays unrated': (await order('o-10')).rating === null }), observe: d => ({ order_rating: d.orders.find(o => o.id === 'o-10').rating }) });

  await begin('18-lost-add', 'A lost reply to Add to cart', 'Cart edit', 'Required (W1), lost connection');
  await pickDish('r-1', 'mi-3');
  t.allowConsole(/net::ERR_FAILED/);
  const lostAdd = await t.dropAfterCommit(p => p.name === 'plateway.cart.add_item');
  R.expectFailures([declared('dropAfterCommit:plateway.cart.add_item#1', lostAdd, 'after-commit', 'committed')]);
  await at('[data-action=add-to-cart]').click();
  await alert('connection_lost');
  await t.release();
  await step({ name: 'lost', submits: true, action: 'With the cart empty, open Tom Yum Soup at Little Mint: Thai Kitchen and press Add to cart while the reply is dropped after Plateway commits it', expected: 'No success message: the banner says Plateway did not confirm the add and offers Retry; the dish window only points to the banner; the App holds the line', acceptance: ['The banner alone describes the unconfirmed add; the dish form only points to it', 'An add whose response is dropped after the commit reports the lost connection and offers Retry, not success'], show: '[aria-label="Waiting for Plateway"]', shows: 'the banner', text: 'Retry',
    check: async () => ({ 'the dropped reply was committed': lostAdd.forwarded?.status === 'committed', 'the App holds one line': (await cart()).lines.length === 1, 'no success message': await at('[data-flash]').count() === 0, 'the window only points to the banner': (await at('[role=alert][data-code=connection_lost]').first().innerText()).trim() === 'Plateway did not confirm this request; see “Waiting for Plateway”.', 'Retry is offered': await at('[data-action=retry-unknown]').count() === 1 }), observe: d => ({ cart: lineSummary(d.cart) }) });
  const adds2 = t.sent('plateway.cart.add_item').length;
  await at('[data-action=add-to-cart]').click();
  await alert('unanswered');
  await step({ name: 'waits', action: 'Press Add to cart again', expected: 'The new add waits for the unanswered one; nothing is sent or written', acceptance: 'While that request is unanswered, a new add waits and nothing is written', show: alertAt('unanswered'), shows: 'the message', text: 'Retry or dismiss it first',
    check: async () => ({ 'the App still holds one line': (await cart()).lines.length === 1, 'nothing was sent': t.sent('plateway.cart.add_item').length === adds2 }), observe: d => ({ cart: lineSummary(d.cart) }) });
  await at('[data-action=retry-unknown]').click();
  await flash('had already gone through');
  await step({ name: 'retried', submits: true, action: 'Press Retry', expected: 'Plateway returns the stored receipt: the page says the add had already gone through, and the cart holds one line', acceptance: 'Retry replays the stored receipt: the page says the add had already gone through, and the cart holds one line', show: '[data-flash]', shows: 'the message', text: 'had already gone through',
    check: async () => ({ 'the App holds one line': (await cart()).lines.length === 1, 'the banner is gone': await at('[data-action=retry-unknown]').count() === 0, 'Retry sent the same request ID': t.sent('plateway.cart.add_item').at(-1)?.arguments.request_id === lostAdd.request.arguments.request_id }), observe: d => ({ cart: lineSummary(d.cart) }) });

  await begin('19-one-restaurant', 'One restaurant per cart', 'Cart edit', 'Required (W1)');
  const v19 = await t.version();
  await pickDish('r-4', 'mi-23');
  await step({ name: 'conflict', action: 'Open Elote at Maya Taqueria while the cart holds Little Mint: Thai Kitchen\'s Tom Yum Soup', expected: 'The window says a cart holds one restaurant\'s dishes and offers Clear cart in place of Add; nothing is written', acceptance: 'A dish from another restaurant than the cart’s shows the conflict and Clear cart in place of Add as soon as it opens, writing nothing', show: '[data-conflict=dish]', shows: 'the one-restaurant notice', text: 'a cart holds one restaurant',
    check: async () => ({ 'Clear cart is offered': await at('[data-action=clear-cart]').count() === 1, 'Add is not': await at('[data-action=add-to-cart]').count() === 0, 'the App version is unchanged': same(await t.version(), v19) }), observe: d => ({ cart: lineSummary(d.cart) }) });
  await at('[data-action=clear-cart]').click();
  await flash('Cleared your cart: removed Tom Yum Soup from Little Mint: Thai Kitchen.');
  await step({ name: 'cleared', submits: true, action: 'Press Clear cart', expected: '“Cleared your cart: removed Tom Yum Soup from Little Mint: Thai Kitchen.”; the cart is empty and Add to cart is offered', acceptance: 'Clear cart empties the cart and keeps the dish open with Add available again', show: '[data-flash]', shows: 'the message', text: 'Cleared your cart',
    check: async () => ({ 'the App cart is empty': (await cart()).lines.length === 0, 'Add to cart is offered': await at('[data-action=add-to-cart]').count() === 1 }), observe: d => ({ cart: lineSummary(d.cart) }) });
  await at('[data-action=add-to-cart]').click();
  await flash('Added Elote');
  await step({ name: 'added', submits: true, action: 'Press Add to cart', expected: 'Only Elote is in the cart, from Maya Taqueria', acceptance: 'Adding the dish after clearing leaves only that dish', show: '[data-flash]', shows: 'the message', text: 'Added Elote',
    check: async () => { const c = await cart(); return { 'the App cart is Maya Taqueria\'s': c.restaurant_id === 'r-4', 'it holds only Elote': c.lines.length === 1 && c.lines[0].item_id === 'mi-23' }; }, observe: d => ({ cart: lineSummary(d.cart) }) });

  await begin('20-reorder-lost', 'Reorder with a lost reply', 'Reorder', 'Required (W1, W4), lost connection');
  const all = await data();
  const officeOrder = all.orders.filter(o => o.status === 'delivered' && o.address_id === 'a-2' && o.lines.filter(l => !l.removed).length >= 2 && o.lines.every(l => all.dishes.some(d => d.id === l.item_id && d.available !== false && d.listed !== false))).at(-1);
  const officeName = all.restaurants.find(r => r.id === officeOrder.restaurant_id).name;
  await openOrder(officeOrder.id);
  await step({ name: 'conflict', action: 'Close the window, press Orders and open the latest delivered ' + officeName + ' order to the Office while the cart holds Maya Taqueria\'s Elote', expected: 'The order says the cart holds another restaurant\'s dishes and offers Clear cart instead of Reorder', acceptance: 'With another restaurant’s dishes in the cart, the order shows the conflict and Clear cart instead of Reorder', show: '[data-conflict=order]', shows: 'the conflict notice', text: 'Clear cart',
    check: async () => ({ 'the conflict is shown': await at('[data-conflict=order]').count() === 1, 'Clear cart is offered': await at('article[data-order] [data-action=clear-cart]').count() === 1, 'Reorder is not': await at('[data-action=reorder]').count() === 0, 'the App cart is another restaurant\'s': (await cart()).restaurant_id !== officeOrder.restaurant_id }), observe: d => ({ cart: lineSummary(d.cart) }) });
  await at('article[data-order] [data-action=clear-cart]').click();
  await flash('Cleared your cart');
  await step({ name: 'cleared', submits: true, action: 'Press Clear cart', expected: 'The cart is emptied and Reorder is offered', show: '[data-flash]', shows: 'the message', text: 'Cleared your cart',
    check: async () => ({ 'the App cart is empty': (await cart()).lines.length === 0, 'Reorder is offered': await at('[data-action=reorder]').count() === 1 }), observe: d => ({ cart: lineSummary(d.cart) }) });
  const lostReorder = await t.dropAfterCommit(p => p.name === 'plateway.cart.add_item');
  R.expectFailures([declared('dropAfterCommit:plateway.cart.add_item#2', lostReorder, 'after-commit', 'committed')]);
  await at('[data-action=reorder]').click();
  await at('[data-code=connection_lost]').first().waitFor();
  await t.settled();
  await t.release();
  await step({ name: 'interrupted', submits: true, action: 'Press Reorder while the reply to its first add is dropped after Plateway commits it', expected: 'The first dish is in the App\'s cart; the rest waits behind the banner with Retry instead of finishing silently', acceptance: 'A reorder interrupted after its first dish keeps the rest waiting behind the banner instead of finishing silently', show: '[aria-label="Waiting for Plateway"]', shows: 'the banner', text: 'Retry',
    check: async () => ({ 'the dropped reply was committed': lostReorder.forwarded?.status === 'committed', 'the App holds the first dish only': (await cart()).lines.length === 1, 'Retry is offered': await at('[data-action=retry-unknown]').count() === 1 }), observe: d => ({ cart: lineSummary(d.cart) }) });
  await at('[data-action=retry-unknown]').click();
  await flash('from your ' + officeName + ' order');
  await at('[data-action=go-to-checkout]').click();
  await at('[data-action=preview]').waitFor();
  await t.settled();
  const wanted = officeOrder.lines.filter(l => !l.removed);
  await step({ name: 'retried', submits: true, action: 'Press Retry, then Go to checkout', expected: 'The reorder finishes: every dish once, with its options, quantity and label; Checkout keeps the order\'s Office address', acceptance: 'Retry finishes the reorder: every dish once, and the order’s Office address is kept for checkout', show: '[data-field=address_id]', shows: 'the delivery address', text: [],
    check: async () => { const c = await cart(); return { 'every dish once, as on the order': same(c.lines.map(l => [l.item_id, l.option_ids, l.quantity, l.label]), wanted.map(l => [l.item_id, l.options.map(x => x.id), l.quantity, l.label])), 'Checkout keeps the Office address': await valueOf(at('[data-field=address_id]')) === 'a-2' }; }, observe: d => ({ cart: lineSummary(d.cart) }) });

  await begin('21-clear-cart-lost', 'Clear cart with a lost reply', 'Cart edit', 'Required (W1), lost connection');
  await pickDish('r-4', 'mi-23');
  await at('[data-action=clear-cart]').waitFor();
  const lines21 = (await cart()).lines.length;
  const lostRemove = await t.dropAfterCommit(p => p.name === 'plateway.cart.remove_item');
  R.expectFailures([declared('dropAfterCommit:plateway.cart.remove_item#1', lostRemove, 'after-commit', 'committed')]);
  await at('[data-action=clear-cart]').click();
  await alert('connection_lost');
  await t.release();
  await step({ name: 'interrupted', submits: true, action: 'Leave Checkout, open Elote at Maya Taqueria and press Clear cart while the reply to its first removal is dropped after Plateway commits it', expected: 'One dish is removed in the App; the rest of the cart is still there, waiting behind the banner with Retry', acceptance: 'Clear cart interrupted after its first removal waits behind the banner with the rest of the cart still there', show: '[aria-label="Waiting for Plateway"]', shows: 'the banner', text: 'Retry',
    check: async () => ({ 'the dropped reply was committed': lostRemove.forwarded?.status === 'committed', 'one line fewer in the App': (await cart()).lines.length === lines21 - 1 && lines21 >= 2, 'Retry is offered': await at('[data-action=retry-unknown]').count() === 1 }), observe: d => ({ cart: lineSummary(d.cart) }) });
  await at('[data-action=retry-unknown]').click();
  await flash('Cleared your cart');
  await step({ name: 'retried', submits: true, action: 'Press Retry', expected: 'Clearing finishes and the page says so; Add to cart is offered again', acceptance: 'Retry finishes clearing the cart and says so; Add is available again', show: '[data-flash]', shows: 'the message', text: 'Cleared your cart',
    check: async () => ({ 'the App cart is empty': (await cart()).lines.length === 0, 'Add to cart is offered': await at('[data-action=add-to-cart]').count() === 1 }), observe: d => ({ cart: lineSummary(d.cart) }) });

  await begin('22-reorder-sold-out', 'Reorder whose lost answer was “sold out”', 'Reorder', 'Required (W1, W4), lost connection after a refusal');
  await closeWindow();
  await event({ event_id: 'evidence-soldout-1', at: '2026-11-18T12:12:00-05:00', operation: 'menu_item.availability_changed', payload: { item_id: 'mi-8', available: false } });
  await openOrder('o-10');
  await refresh();
  const lostSoldOut = await t.dropAfterCommit(p => p.name === 'plateway.cart.add_item');
  R.expectFailures([declared('dropAfterCommit:plateway.cart.add_item#3', lostSoldOut, 'after-refusal', 'refused:item_unavailable')]);
  await at('[data-action=reorder]').click();
  await at('[data-code=connection_lost]').first().waitFor();
  await t.settled();
  await t.release();
  await step({ name: 'lost', submits: true, action: 'Close the window; Infra marks Beef Stew Noodle Soup sold out at 12:12; open the Dim Sum Palace order of 15 November, press Refresh, then Reorder while the reply to its first add is dropped', expected: 'Plateway refused that add as sold out, but the page did not get the answer: the banner offers Retry and the cart is unchanged', show: '[aria-label="Waiting for Plateway"]', shows: 'the banner', text: 'Retry',
    check: async () => ({ 'the dropped reply was the App\'s item_unavailable refusal': lostSoldOut.forwarded?.status === 'item_unavailable', 'the App cart is empty': (await cart()).lines.length === 0, 'Retry is offered': await at('[data-action=retry-unknown]').count() === 1 }), observe: d => ({ cart: lineSummary(d.cart) }) });
  await at('[data-action=retry-unknown]').click();
  await flash('from your Dim Sum Palace order');
  await step({ name: 'retried', submits: true, action: 'Press Retry', expected: 'Retry gets the same refusal, skips Beef Stew Noodle Soup, adds Kung Po Chicken and names the skipped dish with its reason', acceptance: 'Retry of a reorder whose lost answer was “sold out” skips that dish, adds the rest and names the skipped dish with its reason', show: '[data-flash]', shows: 'the message', text: 'Beef Stew Noodle Soup (sold out)',
    check: async () => { const c = await cart(); return { 'the App cart holds only Kung Po Chicken': c.lines.length === 1 && c.lines[0].item_id === 'mi-11', 'the App reads Beef Stew Noodle Soup as sold out': (await data()).dishes.find(d => d.id === 'mi-8').available === false }; }, observe: d => ({ cart: lineSummary(d.cart) }) });
  await R.finish();
  await R.close();
}

function severalActive() {
  const data = structuredClone(FIXTURE), source = data.orders.find(o => o.id === 'o-11');
  const copy = (id, status, minute) => ({ ...structuredClone(source), id, status, estimated_delivery_at: '2026-11-18T12:' + minute + ':00-05:00', lines: source.lines.map((line, i) => ({ ...structuredClone(line), id: 'ol-' + id + '-' + i })) });
  const mint = data.orders.find(o => o.restaurant_id === 'r-1' && o.status === 'delivered' && o.address_id === source.address_id && o.refunds.length === 0 && o.lines.every(line => !line.removed && !line.report));
  const other = { ...copy('o-90', 'submitted', 12), restaurant_id: 'r-1', timeline: source.timeline.slice(0, 1), lines: mint.lines.map((line, i) => ({ ...structuredClone(line), id: 'ol-o-90-' + i })) };
  for (const field of ['fees', 'tip_cents']) other[field] = structuredClone(mint[field]);
  repriced(other);
  other.charge = { ...source.charge, amount_cents: other.total_cents };
  data.orders.push(other, copy('o-91', 'preparing', 30));
  data.seed_id = 'plateway-evidence-several-active';
  return data;
}
const quietSeed = () => { const data = structuredClone(FIXTURE); data.orders = data.orders.filter(o => !ACTIVE.includes(o.status)); data.notices = []; data.seed_id = 'plateway-evidence-no-active'; return data; };
const noOrdersSeed = () => { const data = structuredClone(FIXTURE); data.orders = []; data.notices = []; data.seed_id = 'plateway-evidence-no-orders'; return data; };
const renamedSeed = (id, name) => { const data = structuredClone(FIXTURE); Object.assign(data.dishes.find(d => d.id === id), { name, description: 'Arborio rice with mushrooms.' }); data.seed_id = 'plateway-evidence-renamed-' + id; return data; };

async function statesFlow(t, width) {
  const { page } = t;
  const W = WIDTHS[width], phone = width === 'phone';
  await page.setViewportSize({ width: W.width, height: W.height });
  await stableIds(page);
  const R = recorder(t, phone ? 'states-390' : 'states', width);
  const { begin, step, event } = R;
  const ask = agentRead(R);
  const H = helpers(t, width);
  const { press, at, nav, refresh, flash, alert, alertAt, text, listedIds, visibleIds, data, cart, order, article, openOrder, openRestaurant, pickDish, openCart, openCheckout, closeWindow, lineSummary, orderSummary, orderView } = H;
  let seeds = 0;
  const load = async (seed, name, when = CLOCK) => {
    const r = await R.management('env.load_seed', { data: seed, policies: POLICIES, virtual_now: when, request_id: 'evidence-states-' + (seeds += 1) }, { data: name, policies: 'fixtures/policies.json', virtual_now: when, request_id: 'evidence-states-' + seeds }, x => ({ status: x.status }));
    assert.equal(r.status, 'ready', 'Seed load ' + name + ': ' + JSON.stringify(r));
  };
  const loadSeveral = async () => {
    await load(severalActive(), 'fixtures/minimal.json with two more active orders (o-90 waiting, o-91 preparing)');
    await event({ event_id: 'evidence-states-pickup-o-91-' + seeds, at: CLOCK, operation: 'order.picked_up', payload: { order_id: 'o-91' } });
  };
  const activeOrders = async () => (await ask('plateway.orders.list', {}, r => r.orders.filter(o => ACTIVE.includes(o.status)).map(o => o.id + ' ' + o.status + ' ' + o.estimated_delivery_at))).orders.map((o, i) => [Date.parse(o.estimated_delivery_at), i, o]).filter(([, , o]) => ACTIVE.includes(o.status)).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(e => e[2]);
  const homeBlock = () => page.evaluate(() => { const node = document.querySelector('[data-home-block=active]'); if (!node) return null; const card = node.querySelector('[data-home-order]'), bar = card.querySelector('[data-stage-bar]'); return { heading: node.querySelector('h2').textContent, order: card.dataset.homeOrder, lines: [...card.querySelectorAll('h3, p')].map(p => p.textContent), buttons: [...node.querySelectorAll('button')].map(b => b.textContent), current: bar ? [...bar.children].find(li => li.getAttribute('aria-current') === 'step')?.dataset.step ?? null : null }; });
  await t.open('[data-restaurant-id]');

  await begin('23-home', 'Home with one, several and no active orders', 'Browse and search; order tracking', 'Required (W1, W2): Home');
  const one = await activeOrders();
  const again = (await ask('plateway.orders.list', {}, r => r.orders.length)).orders.map((o, i) => [Date.parse(o.delivered_at), i, o]).filter(([at, , o]) => o.status === 'delivered' && Number.isFinite(at)).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(e => e[2]).filter((o, i, all) => all.findIndex(x => x.restaurant_id === o.restaurant_id) === i).slice(0, 3);
  await step({ name: 'one-active', action: 'Open the page on a third fresh run', expected: 'Home shows “Active order” with the one order an independent orders.list read has in progress, its status, restaurant, estimate and stage bar, and Reorder with up to three recent deliveries from different restaurants', show: '[data-home-block=active]', shows: 'the active order', text: 'Active order',
    check: async () => { const b = await homeBlock(), o = one[0]; return { 'one active order in the App': one.length === 1, 'the card is that order': b?.order === o.id, 'its status, restaurant and estimate': same(b?.lines, [STATUS[o.status], o.restaurant_name + ' · Estimated ' + clock(o.estimated_delivery_at)]), 'its stage bar step': b?.current === STAGE[o.status], 'only Open order, no “more active”': same(b?.buttons, ['Open order']), 'Reorder lists the latest delivery of each of three restaurants': same(await at('[data-again-order]').evaluateAll(l => l.map(n => n.dataset.againOrder)), again.map(o => o.id)) }; },
    observe: d => ({ active: one.map(o => o.id), again: again.map(o => o.id) }) });
  await loadSeveral();
  await refresh();
  const several = await activeOrders();
  await step({ name: 'several-active', action: 'Infra loads a seed with two more active orders and applies order.picked_up to o-91; press Refresh', expected: 'Home shows “Active orders” with the one whose estimate comes first, and “2 more active”', show: '[data-home-block=active]', shows: 'the active orders', text: '2 more active',
    check: async () => { const b = await homeBlock(), o = several[0]; return { 'three active orders in the App': several.length === 3, 'the card is the earliest estimate': b?.order === o.id, 'its status, restaurant and estimate': same(b?.lines, [STATUS[o.status], o.restaurant_name + ' · Estimated ' + clock(o.estimated_delivery_at)]), 'the heading says orders': b?.heading === 'Active orders', 'Open order and 2 more active': same(b?.buttons, ['Open order', '2 more active']) }; },
    observe: () => ({ active: several.map(o => o.id + ' ' + o.status) }) });
  await load(quietSeed(), 'fixtures/minimal.json without active orders');
  await refresh();
  const none = await activeOrders();
  await step({ name: 'no-active', action: 'Infra loads a seed without active orders; press Refresh', expected: 'Home has no active order block and no heading for it; Reorder and the restaurants follow the chips', show: '[data-home-block=again] h2', shows: 'the Reorder heading, first on Home after the chips', text: 'Reorder',
    check: async () => ({ 'no active order in the App': none.length === 0, 'no block': await at('[data-home-block=active]').count() === 0, 'no heading': !(await text('.browse')).includes('Active order'), 'Reorder comes first after the chips': await page.evaluate(() => { const parts = [...document.querySelectorAll('[data-home] > *')]; return parts.length > 0 && parts[0].matches('[data-home-block=again]'); }) }), observe: () => ({ active: [] }) });

  await begin('24-order-again', 'Reorder from Home', 'Reorder', 'Required (W1, W4): Home');
  await load(FIXTURE, 'fixtures/minimal.json');
  await refresh();
  const cards = (await ask('plateway.orders.list', {}, r => r.orders.length)).orders.map((o, i) => [Date.parse(o.delivered_at), i, o]).filter(([at, , o]) => o.status === 'delivered' && Number.isFinite(at)).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(e => e[2]).filter((o, i, all) => all.findIndex(x => x.restaurant_id === o.restaurant_id) === i).slice(0, 3);
  const firstCard = (await ask('plateway.orders.get', { order_id: cards[0].id }, r => r.order.lines.map(l => l.name))).order;
  await press(at('[data-again-order="' + firstCard.id + '"] [data-action=order-again]'));
  await at('.window[open] [data-list=cart]').first().waitFor();
  await t.settled();
  await step({ name: 'again', submits: true, action: 'Infra loads the fixture again; press Refresh, then Reorder on the first card (' + firstCard.restaurant_name + ')', expected: 'The cart opens with the order\'s dishes, options, quantities and labels, with the message in focus', show: '.window[open] [data-flash]', shows: 'the message', text: 'your ' + firstCard.restaurant_name + ' order',
    check: async () => { const c = await cart(), live = firstCard.lines.filter(l => !l.removed); return { 'the App cart holds the order\'s dishes': same(c.lines.map(l => [l.item_id, l.option_ids, l.quantity, l.label]), live.map(l => [l.item_id, l.options.map(x => x.id), l.quantity, l.label])), 'the cart panel is open': await at('.window[open] [data-list=cart]').count() === 1, 'the message has focus': await page.evaluate(() => !!document.activeElement?.closest('[data-flash]') || document.activeElement?.matches('[data-flash]')) }; },
    observe: d => ({ cart: lineSummary(d.cart) }) });
  await closeWindow();
  const other = cards[1];
  await step({ name: 'conflict', action: 'Close the cart and look at the card of ' + other.restaurant_name, expected: 'Because the cart holds ' + firstCard.restaurant_name + '\'s dishes, that card offers Clear cart instead of Reorder', show: '[data-again-order="' + other.id + '"]', shows: 'the card', text: 'Clear cart',
    check: async () => ({ 'the card offers Clear cart': await at('[data-again-order="' + other.id + '"] [data-action=clear-cart]').count() === 1, 'and no Reorder': await at('[data-again-order="' + other.id + '"] [data-action=order-again]').count() === 0, 'the App cart is another restaurant\'s': (await cart()).restaurant_id === firstCard.restaurant_id && firstCard.restaurant_id !== other.restaurant_id }), observe: d => ({ cart: lineSummary(d.cart) }) });
  const changed = (await ask('plateway.orders.get', { order_id: other.id }, r => r.order.lines.map(l => l.name))).order;
  const renamedDish = changed.lines.find(l => !l.removed);
  await load(renamedSeed(renamedDish.item_id, 'Mushroom Risotto'), 'fixtures/minimal.json with ' + renamedDish.name + ' renamed to Mushroom Risotto');
  await refresh();
  await press(at('[data-again-order="' + other.id + '"] [data-action=order-again]'));
  await page.locator('[data-flash]:visible', { hasText: 'it has changed on the menu' }).first().waitFor();
  await t.settled();
  await step({ name: 'skipped', submits: true, action: 'Infra loads a seed in which ' + renamedDish.name + ' (' + renamedDish.item_id + ') is now a different dish, and the cart is empty again; press Refresh, then Reorder on the ' + other.restaurant_name + ' card', expected: 'The dish whose ID now means something else is skipped and named; the other dishes are added', show: page.locator('[data-flash]:visible', { hasText: 'it has changed on the menu' }), shows: 'the message', text: renamedDish.name + ' (it has changed on the menu)',
    check: async () => { const c = await cart(); return { 'the renamed dish is not in the App cart': !c.lines.some(l => l.item_id === renamedDish.item_id), 'the other dishes are': same(c.lines.map(l => l.item_id), changed.lines.filter(l => !l.removed && l.item_id !== renamedDish.item_id).map(l => l.item_id)) }; }, observe: d => ({ cart: lineSummary(d.cart) }) });
  await closeWindow();
  await load(FIXTURE, 'fixtures/minimal.json');
  t.allowConsole(/net::ERR_FAILED/);
  const target = cards[2];
  let caught = null;
  const handler = async route => { let call = null; try { call = route.request().postDataJSON(); } catch {} if (!caught && call?.name === 'plateway.orders.get' && call.arguments?.order_id === target.id) { caught = route.request(); await route.abort('failed'); } else await route.fallback(); };
  await page.route('**/api/call', handler);
  R.expectFailures([{ key: 'failRead:plateway.orders.get', request: 'plateway.orders.get', point: 'before-send', outcome: 'not sent', forwarded: () => null, intercepted: () => caught }]);
  await refresh();
  await page.unroute('**/api/call', handler);
  await step({ name: 'failed-read', action: 'Infra loads the fixture again; press Refresh while the read of the ' + target.restaurant_name + ' order\'s details fails', expected: 'That card says its details could not be loaded, with no Reorder; the other cards and the rest of Home stay', show: '[data-again-order="' + target.id + '"]', shows: 'the card', text: 'The details of this order could not be loaded.',
    check: async () => ({ 'no Reorder on that card': await at('[data-again-order="' + target.id + '"] [data-action=order-again]').count() === 0, 'the other cards keep Reorder': await at('[data-again-order] [data-action=order-again]').count() === 2, 'the refresh itself succeeded': (await text('#status')) === 'All changes saved', 'the restaurants are listed': await at('[data-list=restaurants] [data-restaurant-id]').count() > 0 }), observe: () => ({ failed: target.id }) });

  await begin('25-browse-controls', 'Sort, filters, more results, other cities and empty results', 'Browse and search', 'Required (W1)');
  await load(FIXTURE, 'fixtures/minimal.json');
  await refresh();
  const near = (await ask('plateway.restaurants.search', { address_id: 'a-1' }, found)).total;
  await pick(at('[data-field=sort]'), { label: 'Rating' });
  await t.settled();
  const rated = await ask('plateway.restaurants.search', { address_id: 'a-1', sort: 'rating' }, found), average = r => r.rating ? r.rating.average : 0;
  await step({ name: 'sort', action: 'Infra loads the fixture again, so this sequence starts from the untouched fixture; press Refresh, then choose Sort: Rating', expected: 'The first 20 restaurants of an independent restaurants.search by rating, highest rating first, and no card of Home carries an error left by an earlier sequence', show: '[data-list=restaurants]', shows: 'the sorted restaurants', text: [],
    check: async () => ({ 'the cards are the App\'s, in its order': rated.restaurants.length === 20 && same(await listedIds(), rated.restaurants.map(r => r.id)), 'no rating is higher than the one before it': rated.restaurants.every((r, i, all) => !i || average(r) <= average(all[i - 1])), 'no card of Home carries an error of an earlier sequence': await at('[data-extra-error]').count() === 0 }), observe: () => ({ order: rated.restaurants.map(r => r.id) }) });
  await pick(at('[data-field=sort]'), { label: 'Recommended' });
  await t.settled();
  await at('[data-panel=rating]').click();
  await at('[role=dialog][aria-label=Ratings]').waitFor();
  await step({ name: 'rating-panel', action: 'Choose Sort: Recommended again and press “Over 4.5 ★”', expected: 'A panel with the lower limits 4.5 to 4.9, Cancel and View Results; the list has not changed yet', show: '[role=dialog][aria-label=Ratings]', shows: 'the panel', text: ['Ratings', '4.9', 'View Results'],
    check: async () => ({ 'five limits, 4.5 chosen': same(await at('[role=dialog][aria-label=Ratings] [data-choice=rating]').evaluateAll(l => l.map(n => n.value + (n.checked ? ' chosen' : ''))), ['4.5 chosen', '4.6', '4.7', '4.8', '4.9']), 'the list still counts every restaurant for Home': (await text('[data-delivery-note]')) === near + ' restaurants deliver to Home.' }), observe: () => ({ filter: 'none yet' }) });
  await at('[role=dialog][aria-label=Ratings] [data-panel-action=apply]').click();
  await page.locator('[data-delivery-note]', { hasText: ' of the ' + near }).waitFor();
  await t.settled();
  const over = await ask('plateway.restaurants.search', { address_id: 'a-1', min_rating: 4.5, facets: true }, found);
  await at('[data-panel=price]').click();
  const levels = await at('[role=dialog][aria-label=Price] [data-choice=price]').evaluateAll(l => l.map(n => [n.value, n.parentElement.querySelector('small').textContent, n.disabled]));
  await at('[data-choice=price][value="1"]').check();
  await at('[role=dialog][aria-label=Price] [data-panel-action=apply]').click();
  const cheap = await ask('plateway.restaurants.search', { address_id: 'a-1', min_rating: 4.5, price_level: 1 }, found);
  await page.locator('.results [data-page-heading]', { hasText: cheap.total + ' results' }).waitFor();
  await t.settled();
  await step({ name: 'filters', action: 'Press View Results, then the Price pill, choose $ and press View Results', expected: 'Only restaurants rated 4.5 or more at the lowest price level; the heading counts the results, the sentence says of how many, and Reset stands beside the heading', show: '.results-head', shows: 'the heading with Reset', text: [cheap.total + ' results', 'Reset'],
    check: async () => ({ 'the cards are the first 20 of an independent restaurants.search with both filters': same(await listedIds(), cheap.restaurants.map(r => r.id)), 'each of them has the rating and the price level': cheap.restaurants.every(r => average(r) >= 4.5 && r.price_level === 1), 'fewer than with the rating alone, and that fewer than all': cheap.total < over.total && over.total < near, 'the sentence says of how many': (await text('[data-delivery-note]')) === cheap.total + ' of the ' + near + ' restaurants that deliver to Home.', 'the panel had the App\'s number at each level, and only $$$$, with 0, was disabled': same(levels, ['1', '2', '3', '4'].map(v => { const n = over.facets.price_levels.find(p => p.price_level === +v)?.count ?? 0; return [v, String(n), n === 0]; })) && same(levels.filter(([, , off]) => off), [['4', '0', true]]) }), observe: () => ({ over_4_5: over.total, over_4_5_and_lowest_price: cheap.total }) });
  await at('[data-action=show-more]').click();
  await page.waitForFunction(() => document.querySelectorAll('[data-list=restaurants] [data-restaurant-id]').length > 20);
  await t.settled();
  const forty = await ask('plateway.restaurants.search', { address_id: 'a-1', min_rating: 4.5, price_level: 1, limit: 40 }, found);
  await step({ name: 'show-more', action: 'Press Show more under the list', expected: 'The next 20 results follow the first 20, and the line above the button says how many are shown', show: '[data-shown]', shows: 'the line above Show more', text: 'Showing ' + forty.restaurants.length + ' of ' + cheap.total + '.',
    check: async () => ({ 'the cards are the first 40 of an independent restaurants.search': forty.restaurants.length === 40 && same(await listedIds(), forty.restaurants.map(r => r.id)), 'the focus is on the first new card': await page.evaluate(() => document.activeElement === document.querySelectorAll('[data-list=restaurants] [data-restaurant-id]')[20]) }), observe: () => ({ shown: forty.restaurants.length, of: cheap.total }) });
  await at('[data-action=reset-list]').click();
  await page.locator('[data-delivery-note]', { hasText: near + ' restaurants deliver to Home.' }).waitFor();
  await at('[data-fastest]').click();
  await t.settled();
  const fast = await ask('plateway.restaurants.search', { address_id: 'a-1', max_minutes: 30, open_now: true }, found);
  await at('[data-open-now]').click();
  await page.locator('.results [data-page-heading]', { hasText: fast.total + ' results' }).waitFor();
  await t.settled();
  await step({ name: 'open-now', action: 'Press Reset, then Fastest and Open now', expected: 'Only the restaurants whose listed hours include this time and that need 30 minutes or less to Home; one line says that restaurants without listed hours are left out; the heading counts the cards', show: '[data-list=restaurants]', shows: 'the open restaurants', text: [],
    check: async () => ({ 'the cards are the first 20 of an independent restaurants.search with both filters': same(await listedIds(), fast.restaurants.map(r => r.id)), 'each of them is open and within 30 minutes': fast.restaurants.length > 0 && fast.restaurants.every(r => r.status === 'open' && r.estimate_minutes <= 30), 'one line says who is left out': (await text('[data-open-note]')) === 'Restaurants without listed hours are left out.', 'both pills are pressed': await at('[data-open-now]').getAttribute('aria-pressed') === 'true' && await at('[data-fastest]').getAttribute('aria-pressed') === 'true', 'no card of Home carries an error of an earlier sequence': await at('[data-extra-error]').count() === 0 }), observe: () => ({ shown: fast.restaurants.map(r => r.id), of: fast.total }) });
  await at('[data-open-now]').click();
  await t.settled();
  await at('[data-fastest]').click();
  await t.settled();
  await at('.toolbar input[type=search]').fill('zzzz');
  await page.locator('[data-list=restaurants] .empty').waitFor();
  await t.settled();
  const nothing = await ask('plateway.restaurants.search', { address_id: 'a-1', text: 'zzzz' }, found);
  const delivering = await ask('plateway.restaurants.search', { address_id: 'a-1' }, found);
  await step({ name: 'no-match', action: 'Turn both off and search for “zzzz”', expected: 'No restaurants found, with a suggestion to try a different search or fewer filters, and under it the first restaurants that deliver to the address', show: '[data-list=restaurants] .empty', shows: 'the empty result', text: 'Try a different search or fewer filters, or choose one of the restaurants below.',
    check: async () => ({ 'the App finds nothing': nothing.total === 0, 'no matching card is shown': (await listedIds()).length === 0, 'the empty state says no restaurants found': (await text('[data-list=restaurants] .empty')).startsWith('No restaurants found'), 'the restaurants listed under it are the first of an independent restaurants.search without a word': same(await visibleIds('[data-list=other-restaurants] [data-restaurant-id]', 'data-restaurant-id'), delivering.restaurants.map(r => r.id)) && delivering.restaurants.length > 0 }), observe: () => ({ shown: [], listed_under_it: delivering.restaurants.map(r => r.id) }) });
  await at('.toolbar input[type=search]').fill('');
  await at('.toolbar input[type=search]').blur();
  await t.settled();
  const cities = (await ask('plateway.restaurants.search', { address_id: 'a-1', facets: true, limit: 1 }, r => r.facets.cities.map(c => c.city + ' ' + c.count))).facets.cities;
  await at('[data-list=cities] [data-city=Boston]').click();
  await page.locator('[data-page-heading]', { hasText: 'Restaurants in Boston' }).waitFor();
  await t.settled();
  const boston = await ask('plateway.restaurants.search', { city: 'Boston' }, found);
  await step({ name: 'city', action: 'Clear the search and press Boston under “Browse by city”', expected: 'The restaurants in Boston, with the sentence that counts them and the way back to the restaurants near Home; no delivery time on a card, because the city is not the delivery address', show: '[data-delivery-note]', shows: 'the sentence', text: boston.total + ' restaurants in Boston, MA.',
    check: async () => ({ 'the cards are the first 20 of an independent restaurants.search for Boston': same(await listedIds(), boston.restaurants.map(r => r.id)) && boston.restaurants.every(r => r.city === 'Boston'), 'the city list counts the App\'s restaurants of each city': same(await at('[data-list=cities] [data-city]').evaluateAll(l => l.map(n => n.dataset.city + ' ' + parseInt(n.querySelector('small').textContent.replace(/,/g, ''), 10))), cities.map(c => c.city + ' ' + c.count)), 'no card names minutes': !/\d+ min\b/.test(await at('[data-list=restaurants]').innerText()), 'the way back is there': (await text('[data-action=leave-city]')).includes('Restaurants near Home') }), observe: () => ({ restaurants_in_boston: boston.total, cities: cities.length }) });
  await at('[data-action=leave-city]').click();
  await page.locator('[data-delivery-note]', { hasText: 'deliver to Home' }).waitFor();
  await t.settled();
  await pick(at('[data-field=search-address]'), 'a-3');
  await page.locator('[data-list=restaurants] .empty').waitFor();
  await t.settled();
  const lake = await ask('plateway.restaurants.search', { address_id: 'a-3' }, found);
  await step({ name: 'no-restaurant', action: 'Press “Restaurants near Home” and choose the Lake cabin address', expected: 'No restaurant delivers to this address', show: '[data-list=restaurants] .empty', shows: 'the empty result', text: 'No restaurant delivers to this address.',
    check: async () => ({ 'the App returns no restaurant for the Lake cabin': lake.total === 0, 'no card is shown': (await listedIds()).length === 0 }), observe: () => ({ shown: [] }) });
  await pick(at('[data-field=search-address]'), 'a-1');
  await t.settled();
  await page.goto(t.host.url + '/#/restaurants/r-6');
  await at('[data-unserved]').first().waitFor();
  await t.idle();
  await t.settled();
  await step({ name: 'unserved', action: 'Choose Home again and visit the address of Dhaba Indian Cuisine\'s page directly (#/restaurants/r-6)', expected: 'The box says it doesn\'t deliver to Home, with no fee or estimate; Dhaba Indian Cuisine serves only the Office zone', show: '[data-unserved]', shows: 'the delivery box', text: 'Doesn’t deliver to Home',
    check: async () => ({ 'the App\'s Dhaba Indian Cuisine serves only z-2': same(FIXTURE.restaurants.find(r => r.id === 'r-6').zones.map(z => z.zone_id), ['z-2']), 'no fee or estimate': await at('[data-restaurant-fee]').count() === 0 && await at('[data-restaurant-estimate]').count() === 0, 'the page is Dhaba Indian Cuisine': (await text('[data-page-heading]')) === 'Dhaba Indian Cuisine' }), observe: () => ({ restaurant: 'r-6' }) });

  await begin('26-orders', 'Orders: filters, months and empty states', 'Order tracking; after delivery', 'Required (W2, W4): Orders');
  await nav('Orders');
  await pick(at('[data-filter=status]'), 'delivered');
  await t.settled();
  const delivered = (await ask('plateway.orders.list', { status: 'delivered' }, r => r.orders.length)).orders;
  const months = delivered.map(o => format(o.placed_at, { month: 'long', year: 'numeric' })).filter((m, i, all) => all.indexOf(m) === i);
  await step({ name: 'delivered', action: 'Press Orders and choose Status: Delivered', expected: 'Exactly the delivered orders of an independent orders.list read, under a heading for each month, newest first', show: '[data-list=orders] [data-month]', shows: 'the first month heading', text: months[0],
    check: async () => ({ 'the page asked for status delivered': t.sent('plateway.orders.list').at(-1)?.arguments.status === 'delivered', 'the rows are the App\'s delivered orders': same(sorted(await visibleIds('[data-list=orders] [data-order-id]', 'data-order-id')), sorted(delivered.map(o => o.id))), 'a heading per month, newest first': same((await at('[data-list=orders] [data-month]').allInnerTexts()).map(x => x.trim().replace(/,.*$/, '')), months) }), observe: () => ({ rows: delivered.length, months }) });
  await pick(at('[data-filter=status]'), 'submitted');
  await t.settled();
  const waiting = (await ask('plateway.orders.list', { status: 'submitted' }, r => r.orders.length)).orders;
  await step({ name: 'no-results', action: 'Choose Status: Waiting for the restaurant', expected: 'No orders found, Try other filters and Clear filters; the filters stay', show: '[data-orders-none]', shows: 'the empty state', text: 'No orders found',
    check: async () => ({ 'the App has no such order': waiting.length === 0, 'no row is shown': await at('[data-list=orders] [data-order-id]').count() === 0, 'Clear filters is offered': await at('[data-action=clear-filters]').count() === 1, 'the filters stay': await at('[data-filter]').count() === 2 }), observe: () => ({ rows: 0 }) });
  await pick(at('[data-filter=status]'), 'preparing');
  await t.settled();
  await at('[data-order-id=o-11]').first().click();
  await article('o-11').waitFor();
  await t.settled();
  await event({ event_id: 'evidence-states-pickup', at: '2026-11-18T12:06:00-05:00', operation: 'order.picked_up', payload: { order_id: 'o-11' } });
  await refresh();
  await at('[data-action=all-orders]').click();
  await t.settled();
  await step({ name: 'outside-filter', action: 'Choose Status: Preparing and open the Maya Taqueria order; Infra records its pickup at 12:06; press Refresh, then All orders', expected: 'The order stays open after the Refresh although the filter no longer shows it; All orders then focuses the Orders heading with the filter kept, and the list no longer holds the order', show: '[data-list=orders]', shows: 'the filtered list', text: [],
    check: async () => ({ 'the App holds the order as picked up': (await order('o-11')).status === 'picked_up', 'the filter is kept': await valueOf(at('[data-filter=status]')) === 'preparing', 'the order is not listed': await at('[data-list=orders] [data-order-id=o-11]').count() === 0, 'focus is on the Orders heading': await page.evaluate(() => /^h[1-4]$/.test(document.activeElement.localName) && document.activeElement.textContent.startsWith('Orders')) }), observe: d => ({ order: orderSummary(d.orders.find(o => o.id === 'o-11')) }) });
  await at('[data-action=clear-filters]').first().click().catch(() => {});
  await t.settled();
  await load(noOrdersSeed(), 'fixtures/minimal.json without orders');
  await refresh();
  await step({ name: 'empty', action: 'Clear the filters; Infra loads a seed without any orders; press Refresh', expected: 'Orders has only its heading and one line, without filters', show: '[data-list=orders]', shows: 'Orders', text: [],
    check: async () => ({ 'the App has no orders': (await data()).orders.length === 0, 'no filters': await at('[data-filter]').count() === 0, 'no rows': await at('[data-order-id]').count() === 0 }), observe: () => ({ rows: 0 }) });

  await begin('27-stage-bar', 'Every status on the order page', 'Order tracking', 'Required (W2)');
  await loadSeveral();
  await refresh();
  const cancelled = FIXTURE.orders.find(o => o.status === 'cancelled' && o.cancellation?.reason === 'account_holder' && !o.id.startsWith('o-h')) || FIXTURE.orders.find(o => o.status === 'cancelled');
  for (const [id, status] of [['o-90', 'submitted'], ['o-11', 'preparing'], ['o-91', 'picked_up'], ['o-10', 'delivered'], ['o-12', 'scheduled'], [cancelled.id, 'cancelled']]) {
    await openOrder(id);
    const read = (await ask('plateway.orders.get', { order_id: id }, r => ({ status: r.order.status }))).order;
    await step({ name: status.replace('_', '-'), action: (id === 'o-90' ? 'Infra loads a seed with two more active orders and applies order.picked_up to o-91; press Refresh, ' : '') + 'Press Orders and open the order that is ' + STATUS[status].toLowerCase(), expected: STAGE[status] ? '“' + STATUS[status] + '”, with step ' + STAGE[status] + ' of the stage bar as the current step' : status === 'scheduled' ? 'Scheduled, with the times and no stage bar' : 'Cancelled, with its reason and refund and no stage bar or arrival time', show: '[data-page-heading]', shows: 'the order\'s heading', text: STATUS[status],
      check: async () => { const v = await orderView(); return { ['the Agent read says ' + status]: read.status === status, ['the heading reads ' + STATUS[status]]: v.heading === STATUS[status], ...(STAGE[status] ? { ['step ' + STAGE[status] + ' is current']: v.current === STAGE[status] } : { 'no stage bar': v.bar === false }), ...(status === 'cancelled' ? { 'no arrival time': !/Estimated|Delivered|Scheduled/.test(v.sub) } : {}), ...(status === 'picked_up' ? { 'the timeline lists the pickup by the courier': /Picked up by the courier/.test(v.text) } : {}) }; },
      observe: d => ({ order: orderSummary(d.orders.find(o => o.id === id)) }) });
  }

  await begin('28-cancel-preparing', 'Cancel an order that is being prepared', 'Cancel', 'Required (W3)');
  await load(FIXTURE, 'fixtures/minimal.json');
  await refresh();
  await openOrder('o-11');
  await at('[data-action=cancel-order]').click();
  await at('[data-kept]').waitFor();
  await t.settled();
  const prepQuote = await ask('plateway.orders.cancel.preview', { order_id: 'o-11' }, q => ({ refund: money(q.refund_cents), kept: money(q.kept_cents) }));
  const o11 = await order('o-11');
  await step({ name: 'preview', action: 'Infra loads the fixture again; press Refresh, Orders, open the Maya Taqueria order being prepared and press Cancel order', expected: 'The refund now is the tip, because this order has no delivery fee, and the rest is not refunded, as the App\'s preview says', show: '[data-kept]', shows: 'the amount not refunded', text: money(prepQuote.kept_cents),
    check: async () => ({ 'the refund is the App\'s': Number(await at('[data-refund]').getAttribute('data-refund')) === prepQuote.refund_cents, 'which is the tip': o11.fees.delivery_cents === 0 && prepQuote.refund_cents === o11.tip_cents, 'the rest is kept': prepQuote.kept_cents === o11.charge.amount_cents - prepQuote.refund_cents }), observe: d => ({ order: orderSummary(d.orders.find(o => o.id === 'o-11')) }) });
  await at('[data-action=confirm-cancel]').click();
  await at('article[data-order=o-11][data-status=cancelled]').waitFor();
  await t.settled();
  await step({ name: 'cancelled', submits: true, action: 'Press Confirm cancellation', expected: 'Cancelled by you while it was being prepared: one partial refund of the tip, the rest not refunded, and the net charge', show: '[data-net]', shows: 'the net charge', text: money(o11.charge.amount_cents - prepQuote.refund_cents),
    check: async () => { const o = await order('o-11'); return { 'the App holds cancelled by the account holder': o.status === 'cancelled' && o.cancellation.reason === 'account_holder', 'one refund of the tip': o.refunds.length === 1 && o.refunds[0].amount_cents === prepQuote.refund_cents, 'the net charge is the rest': Number(await at('[data-net]').getAttribute('data-net')) === o.charge.amount_cents - prepQuote.refund_cents, 'no stage bar': (await orderView()).bar === false }; },
    observe: d => ({ order: orderSummary(d.orders.find(o => o.id === 'o-11')), cancellation: d.orders.find(o => o.id === 'o-11').cancellation }) });

  await begin('29-photos', 'Photos, their credits, a dish without a photo and a renamed dish', 'Restaurant, menu and dish with options', 'Required (GUI): photos');
  const card = PHOTOS.photos.find(p => p.restaurant_id === 'r-101'), credit = CREDITS.restaurants.find(r => r.id === 'r-101').photos.find(p => p.id === card.id);
  await nav('Restaurants');
  await at('[data-list=restaurants] [data-restaurant-id=r-101]').click();
  await at('[data-menu-scope=card]').waitFor();
  await t.settled();
  await step({ name: 'card-restaurant', action: 'Press Restaurants and open Mr Panda Chinese Restaurant, a restaurant known only from its card on a DoorDash list page', expected: 'The page says where these dishes come from, that the full menu is not part of the data, and that the opening hours are not either and the App takes orders at any time; the dish whose photo stands on the restaurant\'s card shows the same photo', show: '[data-list=menu] [data-item-id="' + card.id + '"]', shows: 'the dish with the photo', text: card.name,
    check: async () => { const read = await ask('plateway.restaurants.get', { restaurant_id: 'r-101' }, r => ({ full_menu: r.restaurant.full_menu, menu: r.menu.map(d => d.name + ' ' + money(d.price_cents)) })); return { 'the App says that this is not a whole menu': read.restaurant.full_menu === false, 'the page shows the App\'s dishes in order': same(await at('[data-list=menu] [data-item-id]').evaluateAll(l => l.map(n => n.dataset.itemId)), read.menu.map(d => d.id)), 'the page says so': (await text('[data-menu-scope=card]')) === 'These dishes are from this restaurant’s DoorDash card or from the top of its DoorDash page. Its full menu is not part of the data.', 'it does not say that the restaurant is open now': (await text('[data-status-line]')) === 'Its opening hours are not part of the data. The App takes orders for it at any time.', 'the recorded photo is on its dish': await at('[data-list=menu] [data-item-id="' + card.id + '"] img[data-photo-id="dish:' + card.id + '"][data-photo-ready=true]').count() === 1 }; }, observe: () => ({ restaurant: 'r-101', photo: card.file + ' cell ' + card.cell }) });
  await at('[data-list=menu] [data-item-id="' + card.id + '"]').click();
  await at('.window[open] [data-action=photo-source]').waitFor();
  await t.settled();
  await step({ name: 'credit', action: 'Open that dish', expected: 'The dish window shows the photo and names its author and licence, linked to the author\'s page and to the page of the photo', show: '.window[open] [data-photo-credit]', shows: 'the credit line', text: 'Photo: ' + credit.author + ', ' + credit.licence,
    check: async () => ({ 'the credit names the recorded author and licence': (await text('.window[open] [data-photo-credit]')) === 'Photo: ' + credit.author + ', ' + credit.licence && credit.author.startsWith(card.author), 'its links are the recorded pages': same(await at('.window[open] [data-photo-credit] a').evaluateAll(links => links.map(link => link.getAttribute('href'))), [card.author_url, card.page_url].filter(Boolean)) }), observe: () => ({ photo: card.page_url, author: card.author_url ?? null }) });
  await closeWindow();
  if (phone) await nav('Account');
  await at(phone ? '[data-action=photo-credits]' : '[data-footer=credits]').click();
  await at('[data-credits] [data-credit]').first().waitFor();
  await t.settled();
  await step({ name: 'credits', action: 'Close the window and press ' + (phone ? 'Account and “Photo credits” at its end' : '“Photo credits” at the end of the page'), expected: 'One page with the author, the licence and the source of every photo in the App', show: '[data-page-heading]', shows: 'the heading of the credits page', text: 'Photo credits',
    check: async () => ({ 'one credit for each recorded photo': await at('[data-credits] [data-credit]').count() === PHOTOS.photos.length, 'the address is #/credits': new URL(page.url()).hash === '#/credits' }), observe: () => ({ photos: PHOTOS.photos.length }) });
  await openRestaurant('r-1');
  const gap = PHOTOS.gaps.find(g => g.id === 'mi-78');
  await step({ name: 'gap', action: 'Press Restaurants and open Little Mint: Thai Kitchen', expected: 'Pad Thai shows its photo; Vanilla Confetti Blondie, for which no photo that fits was found, shows only its text', show: '[data-list=menu] [data-item-id=mi-78]', shows: 'the card of Vanilla Confetti Blondie', text: 'Vanilla Confetti Blondie',
    check: async () => ({ 'Vanilla Confetti Blondie is a listed gap with its reason': !!gap?.reason, 'its card has no image': await at('[data-list=menu] [data-item-id=mi-78] img').count() === 0, 'Pad Thai shows its recorded photo': await at('[data-list=menu] [data-item-id=mi-1] img[data-photo-id="dish:mi-1"][data-photo-ready=true]').count() === 1 }), observe: () => ({ gap: 'mi-78' }) });
  await load(renamedSeed('mi-1', 'Mushroom Risotto'), 'fixtures/minimal.json with Pad Thai renamed to Mushroom Risotto');
  await refresh();
  await step({ name: 'renamed', action: 'Infra loads a seed in which mi-1 is called Mushroom Risotto; press Refresh', expected: 'The card of mi-1 shows only its text, because the photo was chosen for Pad Thai', show: '[data-list=menu] [data-item-id=mi-1]', shows: 'the renamed dish\'s card', text: 'Mushroom Risotto',
    check: async () => ({ 'the App names mi-1 Mushroom Risotto': (await data()).dishes.find(d => d.id === 'mi-1').name === 'Mushroom Risotto', 'no image on its card': await at('[data-list=menu] [data-item-id=mi-1] img').count() === 0 }), observe: () => ({ item: 'mi-1' }) });

  await begin('30-routes', 'Addresses, Back, Forward and drafts', 'Restaurant, menu and dish with options; order tracking', 'Required (GUI): routes');
  await load(FIXTURE, 'fixtures/minimal.json');
  await page.goto(t.host.url + '/#/orders/o-10');
  await article('o-10').waitFor();
  await t.idle();
  await t.settled();
  await step({ name: 'direct-visit', action: 'Infra loads the fixture again; visit the address #/orders/o-10 directly', expected: 'The page of that order opens, as the App reads it', show: '[data-page-heading]', shows: 'the order\'s heading', text: 'Delivered',
    check: async () => ({ 'the order page is o-10': (await orderView())?.id === 'o-10', 'the App holds it delivered': (await order('o-10')).status === 'delivered', 'the address stays': new URL(page.url()).hash === '#/orders/o-10' }), observe: () => ({ route: '#/orders/o-10' }) });
  await openRestaurant('r-1');
  await at('[data-list=menu] [data-item-id=mi-3]').click();
  await at('.window[open]').waitFor();
  await t.settled();
  await page.goBack();
  await page.waitForFunction(() => !document.querySelector('dialog.window[open]'));
  await t.settled();
  await step({ name: 'back', action: 'Press Restaurants, open Little Mint: Thai Kitchen and Tom Yum Soup, then the browser\'s Back', expected: 'Back closes the dish window and stays on Little Mint: Thai Kitchen, with focus on the dish\'s card', show: '[data-list=menu] [data-item-id=mi-3]', shows: 'the dish card', text: 'Tom Yum Soup',
    check: async () => ({ 'no window is open': await at('.window[open]').count() === 0, 'still on Little Mint: Thai Kitchen': new URL(page.url()).hash.startsWith('#/restaurants/r-1'), 'focus is on the dish card': await page.evaluate(() => !!document.activeElement?.closest('[data-item-id=mi-3]')) }), observe: () => ({ route: 'r-1' }) });
  await page.goForward();
  await at('.window[open]').waitFor();
  await t.settled();
  await step({ name: 'forward', action: 'Press the browser\'s Forward', expected: 'The dish window opens again', show: '.window[open] [data-window-heading]', shows: 'the window\'s heading', text: 'Tom Yum Soup',
    check: async () => ({ 'the window is open': await at('.window[open]').count() === 1, 'for Tom Yum Soup': (await text('.window[open] [data-window-heading]')) === 'Tom Yum Soup' }), observe: () => ({ window: 'mi-3' }) });
  await closeWindow();
  await pickDish('r-4', 'mi-441');
  await at('.window [data-option=op-353]').check();
  await at('.window [data-option=op-355]').check();
  await stepTo(page, '3');
  await at('.window [data-field=label]').fill('For Ana');
  await t.settled();
  await page.reload();
  await at('.window[open] [data-option=op-353]').waitFor();
  await t.idle();
  await t.settled();
  await step({ name: 'draft', action: 'Close it, press Restaurants, open Maya Taqueria and Topo-Chico Flavors, choose Lime with mint and Straw, quantity 3 and the label “For Ana”; reload the browser page', expected: 'The dish window opens again with the same choices, quantity and label; nothing was sent', show: '.window[open] [data-field=label]', shows: 'the label field', text: [],
    check: async () => ({ 'Lime with mint and Straw are chosen': await at('.window [data-option=op-353]').isChecked() && await at('.window [data-option=op-355]').isChecked(), 'quantity 3': (await at('.window output[data-field=quantity]').textContent()).trim() === '3', 'label For Ana': await at('.window [data-field=label]').inputValue() === 'For Ana', 'the App cart is empty': (await cart()).lines.length === 0 }), observe: d => ({ cart_lines: d.cart.lines.length }) });

  await begin('31-empty-cart', 'The empty cart', 'Cart edit', 'Required (W1)');
  await closeWindow();
  await openCart();
  await step({ name: 'empty', action: 'Close the window and press the cart button', expected: 'The empty cart: its icon, “Your cart is empty” and one line, with no checkout', show: '.window[open] [data-window-heading]', shows: 'the heading', text: 'Your cart is empty',
    check: async () => ({ 'the App cart is empty': (await cart()).lines.length === 0, 'no Go to checkout': await at('.window[open] [data-action=go-to-checkout]').count() === 0, 'one line under the heading': (await text('.window[open] .window-body')).includes('Add dishes from a restaurant.') }), observe: () => ({ cart_lines: 0 }) });

  await begin('32-closed-dish', 'A closed restaurant: its page, a dish and a refused checkout', 'Restaurant, menu and dish with options; checkout, as soon as possible and scheduled', 'Required (W1), failure paths');
  await closeWindow();
  await load(FIXTURE, 'fixtures/minimal.json', CLOSED_CLOCK);
  await refresh();
  await nav('Restaurants');
  await t.settled();
  const night = await ask('plateway.restaurants.search', { address_id: 'a-1' }, found), shutAt = night.restaurants.filter(r => r.status === 'closed');
  await step({ name: 'closed-list', action: 'Load the fixture again at 11:40 PM, after The Gyro Project\'s last order of the day, and press Restaurants', expected: 'The list keeps the restaurants that are closed at that hour, with “Closed now” where an open card has its delivery time; a restaurant without listed hours keeps its delivery time, because the App takes orders for it at any time', acceptance: 'Each card shows the App’s name, rating with the number of ratings rounded, price level, delivery fee and cuisines, the estimate only when the restaurant is open, and otherwise its status, with its own photo or the drawing of its first cuisine', show: '[data-list=restaurants] [data-restaurant-id=r-3]', shows: 'the card of The Gyro Project', text: 'Closed now',
    check: async () => ({ 'the cards are the first 20 of an independent restaurants.search for Home': same(await listedIds(), night.restaurants.map(r => r.id)),
      'the App reads The Gyro Project and NY Bakery and Desserts as closed at this hour': ['r-3', 'r-5'].every(id => shutAt.some(r => r.id === id)),
      'exactly the closed cards say Closed now': same(await at('[data-list=restaurants] [data-restaurant-id]:has([data-state=closed])').evaluateAll(l => l.map(n => n.dataset.restaurantId)), shutAt.map(r => r.id)) }),
    observe: () => ({ clock: CLOSED_CLOCK, closed: shutAt.map(r => r.id) }) });
  await openRestaurant('r-3');
  await at('[data-status-line=closed]').waitFor();
  await t.settled();
  await at('[data-hours] summary').click();
  await t.settled();
  const shut = await ask('plateway.restaurants.get', { restaurant_id: 'r-3' }, r => ({ status: r.restaurant.status, hours: r.restaurant.hours }));
  await step({ name: 'closed-restaurant', action: 'Open The Gyro Project and unfold its opening hours', expected: 'Closed now, opens tomorrow at 10:00 AM, delivery can be scheduled; its weekly hours as its store page showed them', acceptance: 'A closed restaurant says when it opens, that delivery can be scheduled, and shows its weekly hours', show: '[data-status-line]', shows: 'the status line', text: 'Closed now · opens tomorrow at 10:00 AM · you can schedule',
    check: async () => ({ 'the App reads the restaurant as closed': shut.restaurant.status === 'closed', 'the page shows the observed order hours, Wednesday 10:00 AM - 11:39 PM': same(shut.restaurant.hours.wed, [['10:00', '23:39']]) && (await text('[data-hours=r-3]')).includes('10:00 AM – 11:39 PM'), 'all seven days of the hours are shown': await at('[data-hours=r-3] .metadata-line:visible').count() === 7, 'the clock is after its closing time': CLOSED_CLOCK > '2026-11-18T23:39' }),
    observe: () => ({ restaurant: 'r-3', clock: CLOSED_CLOCK }) });
  await pickDish('r-3', 'mi-16');
  await step({ name: 'dish', action: 'Open Hummus Dip', expected: 'The dish window says that the restaurant is not taking orders right now and that the delivery can be scheduled for when it is open; the choices and Add to cart stay', show: page.locator('.window[open] [data-dish] .note', { hasText: 'not taking orders right now' }), shows: 'the note in the dish window', text: 'not taking orders right now',
    check: async () => ({ 'the App reads The Gyro Project as closed': shut.restaurant.status === 'closed', 'the window is for Hummus Dip': (await text('.window[open] [data-window-heading]')) === 'Hummus Dip', 'Add to cart is offered': await at('.window[open] [data-action=add-to-cart]').count() === 1, 'the App cart is empty': (await cart()).lines.length === 0 }), observe: () => ({ restaurant: 'r-3 ' + shut.restaurant.status, item: 'mi-16' }) });
  await at('[data-action=add-to-cart]').click();
  await flash('Added Hummus Dip');
  await openCheckout();
  await pick(at('[data-field=card_id]'), 'c-1');
  await at('[data-field=when-asap]').check();
  const vr = await t.version();
  await at('[data-action=preview]').click();
  await alert('restaurant_closed');
  await step({ name: 'closed-checkout', submits: true, action: 'Add Hummus Dip, open Checkout, choose as soon as possible and card \u2022\u2022\u2022\u2022 4242, and press Preview total', expected: 'restaurant_closed: the page says when it opens and suggests scheduling; nothing is stored', acceptance: 'Checking out a closed restaurant as soon as possible explains when it opens and suggests scheduling', show: '[data-checkout-hint=restaurant_closed]', shows: 'the explanation', text: 'opens tomorrow at 10:00 AM',
    check: async () => ({ 'the App version is unchanged': same(await t.version(), vr), 'an independent restaurants.get reads The Gyro Project as closed': shut.restaurant.status === 'closed', 'the hint suggests scheduling': /schedul/i.test(await text('[data-checkout-hint=restaurant_closed]')), 'no Place order': await at('[data-action=place-order]').count() === 0 }),
    observe: d => ({ orders: d.orders.length, cart: lineSummary(d.cart), version_unchanged: true }) });

  await begin('33-form-refusals', 'Report and rating forms sent without a choice', 'Report missing or incorrect items; rate', 'Required (W4), invalid input');
  await closeWindow();
  await load(FIXTURE, 'fixtures/minimal.json');
  await event({ event_id: 'evidence-states-picked-up-o-11-' + seeds, at: CLOCK, operation: 'order.picked_up', payload: { order_id: 'o-11' } });
  await event({ event_id: 'evidence-states-delivered-o-11-' + seeds, at: CLOCK, operation: 'order.delivered', payload: { order_id: 'o-11' } });
  await refresh();
  await openOrder('o-11');
  await at('[data-action=report-issue]').click();
  await at('[data-action=send-report]').waitFor();
  const reports = t.sent('plateway.orders.report_issue').length;
  await at('[data-action=send-report]').click();
  await page.locator('.form-error[data-code=invalid_arguments]', { hasText: 'Choose at least one item.' }).first().waitFor();
  await t.settled();
  await step({ name: 'report-none', action: 'Infra loads the fixture again and applies order.picked_up and order.delivered to the Maya Taqueria order being prepared; press Refresh, Orders, open that order, press Report a problem, then Send report with no item ticked', expected: 'The form asks for at least one item; nothing is sent, reported or refunded', show: H.alertAt('invalid_arguments'), shows: 'the message in the form', text: 'Choose at least one item.',
    check: async () => { const o = await order('o-11'); return { 'the App holds the order delivered': o.status === 'delivered', 'no item is ticked': await at('[data-report-line]:checked').count() === 0, 'no report was sent': t.sent('plateway.orders.report_issue').length === reports, 'nothing is reported or refunded in the App': o.lines.every(l => !l.report) && o.refunds.length === 0 }; },
    observe: d => ({ order: orderSummary(d.orders.find(o => o.id === 'o-11')) }) });
  await at('[data-action=close-report]').click();
  await at('[data-action=rate-order]').click();
  await at('[data-action=send-rating]').waitFor();
  const ratings = t.sent('plateway.orders.rate').length;
  await at('[data-action=send-rating]').click();
  await page.locator('.form-error[data-code=invalid_arguments]', { hasText: 'Choose 1 to 5 stars.' }).first().waitFor();
  await t.settled();
  await step({ name: 'rate-none', action: 'Press Close, then Rate order, then Submit rating with no stars chosen', expected: 'The form asks for 1 to 5 stars; nothing is sent or stored', show: H.alertAt('invalid_arguments'), shows: 'the message in the form', text: 'Choose 1 to 5 stars.',
    check: async () => ({ 'no stars are chosen': await at('[data-stars]:checked').count() === 0, 'no rating was sent': t.sent('plateway.orders.rate').length === ratings, 'the App holds no rating': (await order('o-11')).rating === null }),
    observe: d => ({ order: orderSummary(d.orders.find(o => o.id === 'o-11')) }) });

  await begin('34-cancel-lost', 'A lost reply to Confirm cancellation', 'Cancel', 'Required (W3), lost connection');
  await at('[data-action=close-rating]').click();
  await load(FIXTURE, 'fixtures/minimal.json');
  await refresh();
  await openOrder('o-12');
  await at('[data-action=cancel-order]').click();
  await at('[data-action=confirm-cancel]').waitFor();
  await t.settled();
  const charge12 = (await order('o-12')).charge.amount_cents;
  t.allowConsole(/net::ERR_FAILED/);
  const lostCancel = await t.dropAfterCommit(p => p.name === 'plateway.orders.cancel.confirm');
  R.expectFailures([{ key: 'dropAfterCommit:plateway.orders.cancel.confirm', request: 'plateway.orders.cancel.confirm', point: 'after-commit', outcome: 'committed', forwarded: () => lostCancel.forwarded ?? null, intercepted: lostCancel.intercepted }]);
  await at('[data-action=confirm-cancel]').click();
  await alert('connection_lost');
  await t.release();
  await step({ name: 'lost', submits: true, action: 'Close the form; Infra loads the fixture again; press Refresh, Orders, open the scheduled The Gyro Project order, press Cancel order, then Confirm cancellation while the reply is dropped after Plateway commits it', expected: 'The App holds the order cancelled with one full refund, but the page cannot know it: the banner keeps the request with Retry and Dismiss, and no success message shows', show: '[aria-label="Waiting for Plateway"]', shows: 'the banner', text: 'Retry',
    check: async () => { const o = await order('o-12'); return { 'the dropped reply was committed': lostCancel.dropped && lostCancel.forwarded?.status === 'committed', 'the App holds it cancelled with one full refund': o.status === 'cancelled' && o.refunds.length === 1 && o.refunds[0].amount_cents === charge12, 'Retry and Dismiss are offered': await at('[data-action=retry-unknown]').count() === 1 && await at('[data-action=dismiss-unknown]').count() === 1, 'no success message': await at('[data-flash]').count() === 0 }; },
    observe: d => ({ order: orderSummary(d.orders.find(o => o.id === 'o-12')) }) });
  const [cancelReply] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/call') && r.request().postDataJSON().name === 'plateway.orders.cancel.confirm'), at('[data-action=retry-unknown]').click()]);
  const cancelReplayed = await cancelReply.json();
  await flash('had already gone through');
  await step({ name: 'retried', submits: true, action: 'Press Retry', expected: 'Retry sends the same request and Plateway returns its stored result marked duplicate: the page says the cancellation had already gone through and was not applied twice, and the order lists one refund of the whole charge', show: article('o-12').locator('[data-part=refunds]'), shows: 'the refunds', text: money(charge12),
    check: async () => { const o = await order('o-12'); return { 'the reply is the stored result marked duplicate': cancelReplayed.duplicate === true, 'Retry sent the same request ID': t.sent('plateway.orders.cancel.confirm').at(-1)?.arguments.request_id === lostCancel.request.arguments.request_id, 'one refund in the App, equal to the charge': o.refunds.length === 1 && o.refunds[0].amount_cents === charge12, 'the page lists one refund': await article('o-12').locator('[data-part=refunds] .metadata-line').count() === 1, 'the page says it was not applied twice': (await text('[data-flash]')).includes('it was not applied twice'), 'the banner is gone': await at('[data-action=retry-unknown]').count() === 0 }; },
    observe: d => ({ order: orderSummary(d.orders.find(o => o.id === 'o-12')) }) });

  await begin('35-placement-unconfirmed', 'A placement whose result stays unconfirmed', 'Checkout, as soon as possible and scheduled', 'Required (W1), lost connection');
  await pickDish('r-1', 'mi-3');
  await at('[data-action=add-to-cart]').click();
  await flash('Added Tom Yum Soup');
  await H.openCheckout();
  const placeTotal = await H.preview();
  const ordersBefore = (await data()).orders.length;
  const lostPlace = await t.dropAfterCommit(p => p.name === 'plateway.orders.place');
  R.expectFailures([{ key: 'dropAfterCommit:plateway.orders.place', request: 'plateway.orders.place', point: 'after-commit', outcome: 'committed', forwarded: () => lostPlace.forwarded ?? null, intercepted: lostPlace.intercepted }]);
  await at('[data-action=place-order]').click();
  await alert('connection_lost');
  await t.release();
  await step({ name: 'lost', submits: true, action: 'Press Restaurants, open Little Mint: Thai Kitchen and Tom Yum Soup, press Add to cart, open the cart, press Go to checkout and Preview total, then Place order while the reply is dropped after Plateway commits it', expected: 'The App holds the new order; the banner keeps the request with Retry and Dismiss', show: '[aria-label="Waiting for Plateway"]', shows: 'the banner', text: 'Retry',
    check: async () => ({ 'the dropped reply was committed': lostPlace.dropped && lostPlace.forwarded?.status === 'committed', 'the App holds one new order': (await data()).orders.length === ordersBefore + 1, 'Retry and Dismiss are offered': await at('[data-action=retry-unknown]').count() === 1 && await at('[data-action=dismiss-unknown]').count() === 1 }),
    observe: d => ({ orders: d.orders.length }) });
  await load(FIXTURE, 'fixtures/minimal.json');
  const [unsureRequest] = await Promise.all([page.waitForRequest(r => r.url().endsWith('/api/call') && r.postDataJSON().name === 'plateway.orders.place'), at('[data-action=retry-unknown]').click()]);
  const unsureSent = unsureRequest.postDataJSON().arguments;
  await alert('unconfirmed');
  await step({ name: 'unconfirmed', submits: true, action: 'Infra loads the fixture again; press Retry', expected: 'Retry sends the original request unchanged; Plateway was reloaded since, so the page says that whether the order was placed cannot be confirmed and asks to check the cart and Orders; no order page opens and nothing is charged', show: H.alertAt('unconfirmed'), shows: 'the outcome', text: 'cannot be confirmed',
    check: async () => ({ 'the same request ID': unsureSent.request_id === lostPlace.request.arguments.request_id, 'the same arguments': same(unsureSent, lostPlace.request.arguments), 'the banner is gone': await at('[data-action=retry-unknown]').count() === 0, 'no not_applied message': await H.alertAt('not_applied').count() === 0, 'no order page': await at('article[data-order]').count() === 0, 'the reloaded App holds the fixture orders': (await data()).orders.length === ordersBefore }),
    observe: d => ({ orders: d.orders.length }) });
  await R.finish();
  await R.close();
}

const cell = v => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const json = v => '`' + JSON.stringify(v).replace(/\|/g, '\\|').replace(/`/g, '\'') + '`';
const callText = c => c.client + ', ' + c.kind + ' `' + c.tool + '` ' + json(c.arguments) + ' → ' + (c.http !== undefined && c.http !== null ? 'HTTP ' + c.http + ' ' : '') + (c.result_summary !== undefined ? 'summary ' + json(c.result_summary) : json(c.result)) + (c.failure ? ' (failed: ' + cell(c.failure) + ')' : '');
const failureText = f => '`' + f.key + '`: ' + f.request + ', ' + f.point + ', ' + f.outcome + (f.forwarded ? ', the App\'s answer ' + json(f.forwarded) : '');

function markdown(run, data) {
  const lines = ['# Plateway GUI workflow sequences', '',
    'Generated by `' + run.command + '` (do not edit by hand). Every sequence ran at ' + Object.values(run.viewports).join(' and ') + '; each width used three fresh runs (the main flow, a run whose policy and seed change, and a run for further states), and phone sequences have the suffix `-390`. Each step was performed with real controls in Chromium on the shared Web Host. After each step the script checked every claim of the step: claims about the App against its state read through a separate Infra MCP client on the same run or through a second Agent MCP client, and claims about the screen against the rendered page; the claims checked are listed with each step. It then froze the step: it waited until no call the step made was outstanding, read the App\'s state and version, and stopped if the version had changed since before the check. The observations, version and virtual time below come from that frozen state. Before the images, the script waited until every photo on the page had loaded and checked that the outcome is visible and reads as expected. Without an open window, the first image of a step is the full page; with a window open, it is the screen, because the page behind the window is dimmed and cannot be used. A bar fixed at the bottom of a phone screen is drawn at the end of the full-page image, where it stands when the page is scrolled down, and every part of the page that scrolls on its own is shown to its end in further images, in overlapping steps. An image identical to an earlier one is kept once: a step whose image equals an earlier image links to that earlier file, which can be in another sequence\'s folder. A failed claim stops the script, so every step below is observed as claimed. Each step lists, with arguments and result, the page\'s writes and previews, the calls forced through the page, the Infra events, clock moves and management calls, and the second Agent\'s writes; the second Agent\'s reads are listed with a summary of their result. The page\'s own reads, its tool list request and the Infra inspector\'s env.snapshot reads are not listed. Each failure the step causes on purpose is declared before its action and listed with where it happened and what the App did. Before capturing, the script runs the ' + run.recorder_probes.length + ' recorder probes in `evidence/tools/probes.cjs`; each must make the recorder stop with its exact expected message, and the results are in `run.json`. The capture runs Chromium with software rasterization on one thread and replaces the page\'s random request IDs with a counter, so two runs on the same machine give the same step data.', '',
    '| Item | Value |', '| --- | --- |',
    '| App | plateway ' + run.app_version + '; App load digest `' + run.app_load_digest.sha256 + '` over ' + run.app_load_digest.files.toLocaleString('en-US') + ' files (`' + run.app_load_digest.command + '`) |',
    '| Host | public runtime ' + run.host.runtime_version + ' (runtime tree `' + run.host.runtime_tree_sha256 + '`), Core API ' + run.core_api_version + ', ' + run.host.server + ', registry ' + run.host.registry + ' |',
    '| Browser | ' + run.browser + ' (Playwright ' + run.playwright + '), viewports ' + Object.values(run.viewports).join(' and ') + ', locale ' + run.browser_locale + ', browser time zone ' + run.browser_timezone + ' (the page shows the account\'s America/New_York) |',
    '| Node | ' + run.node + ' |',
    '| Runs and account | ' + run.runs.map(r => '`' + r + '`').join(', ') + ', profile ' + run.profile + ', synthetic account `' + run.account.app_account + '` owned by `' + run.account.owner_person + '`, seed `' + run.account.seed_id + '`, starting at ' + run.start_virtual_time + ' |',
    '| Captured | ' + run.captured_on + ', ' + run.checks_passed + ' checks passed, unexpected console errors: ' + run.console_errors.unexpected.length + ', ' + run.screenshots + ' images in ' + run.image_files + ' files |', ''];
  for (const s of data.sequences) {
    lines.push('## ' + s.title + ' (' + WIDTHS[s.width].label + ')', '', 'Sequence `' + s.id + '`. Workflow: ' + s.workflow + '. Scope: ' + s.scope + '. Run `' + s.run + '`, viewport ' + s.viewport + '.', '', '| Step | Action | Expected | Claims checked | On screen | Observed in the App (Infra MCP) | MCP calls in this step | Declared failures | Version | Virtual time | Acceptance check | Images |', '| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const st of s.steps) lines.push('| ' + st.step + ' | ' + cell(st.action) + ' | ' + cell(st.expected) + ' | ' + st.asserted.map(cell).join('<br>') + ' | ' + cell(st.on_screen) + ' (' + shownName(st, s.id) + ') | ' + json(st.observed) + ' | ' + (st.mcp_calls.length ? st.mcp_calls.map(callText).join('<br>') : 'none') + ' | ' + (st.failures.length ? st.failures.map(failureText).join('<br>') : 'none') + ' | ' + st.version + ' | ' + st.virtual_now + ' | ' + renderAcceptance(st.acceptance_checks) + ' | ' + st.screenshots.map(f => '[' + (path.posix.dirname(f.file) === s.id ? path.posix.basename(f.file, '.jpg') : f.file.slice(0, -4)) + '](' + f.file + ')').join('<br>') + ' |');
    lines.push('');
  }
  return lines.join('\n');
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  for (const e of fs.readdirSync(OUT, { withFileTypes: true })) if (e.isDirectory()) fs.rmSync(path.join(OUT, e.name), { recursive: true });
  for (const f of ['failures.json', 'sequences.json', 'run.json', 'README.md']) fs.rmSync(path.join(OUT, f), { force: true });
  extra.probes = await runProbes({ root, chromium, launchArgs: RASTER, writes: WRITES, previews: PREVIEWS });
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'plateway-gui-evidence-'));
  process.env.PALE_WEB_REPORT_DIR = scratch;
  const phone = { viewport: { width: WIDTHS.phone.width, height: WIDTHS.phone.height } };
  let report;
  try {
    report = await runWebAcceptance({ app: 'plateway', appDir, steps: t => mainFlow(t, 'desktop'), restricted: t => restrictedFlow(t, 'desktop'), groups: [{ id: 'states', steps: t => statesFlow(t, 'desktop') }, { id: 'phone', steps: t => mainFlow(t, 'phone'), context: phone }, { id: 'phone-restricted', steps: t => restrictedFlow(t, 'phone'), context: phone }, { id: 'phone-states', steps: t => statesFlow(t, 'phone'), context: phone }], timezoneId: 'Europe/London', launchArgs: RASTER });
  } finally { for (const r of recorders) await r.R.close().catch(() => {}); }
  const leftover = recorders.flatMap(r => r.R.leftovers().map(e => r.session + ': ' + e));
  if (report.passed && leftover.length) { console.error('Recorder error during teardown: ' + leftover.join('; ')); process.exitCode = 1; return; }
  fs.rmSync(scratch, { recursive: true, force: true });
  if (!report.passed) { console.error(report.error); process.exitCode = 1; return; }
  const index = Object.fromEntries(INJECTED.map(({ key }) => [key, failureIndex[key] ?? {}]));
  const { uncovered } = require('./failures.cjs');
  const missing = uncovered(INJECTED, index, sequences);
  if (missing.length) { console.error('Injected failures without a step at both widths: ' + missing.join(', ')); process.exitCode = 1; return; }
  const duplicates = dedupe(OUT, sequences.flatMap(s => s.steps));
  const digest = runtimeDigest(appDir);
  const run = {
    schema: 'plateway.gui-evidence.v3', captured_on: report.checked_at.slice(0, 10), command: COMMAND,
    rendering: 'Chromium launched with ' + RASTER.join(' ') + ' so repeated captures rasterize the same pixels',
    request_ids: 'The page draws its request IDs from crypto.randomUUID; the capture replaces that function in the page with a counter kept in sessionStorage, in the UUID format the page expects (00000000-0000-4000-8000-000000000001, …), so IDs are stable between runs. The GUI source is unchanged.',
    app: 'plateway', app_version: report.app_version,
    app_load_digest: { sha256: digest.sha256, files: digest.files, includes: digest.includes, excludes: digest.excludes, algorithm: digest.algorithm, command: 'node apps/plateway/evidence/tools/digest.cjs' },
    host: { ...hostRevision(root), server: 'runtime/web/server.cjs (shared public Web Host)', registry: 'apps.registry.json' }, core_api_version: report.core_api_version,
    node: report.node, playwright: report.playwright, browser: report.browser, viewports: { desktop: WIDTHS.desktop.width + 'x' + WIDTHS.desktop.height, phone: WIDTHS.phone.width + 'x' + WIDTHS.phone.height }, browser_timezone: report.browser_timezone, browser_locale: report.browser_locale,
    runs: ['plateway-web', 'plateway-web-restricted', 'plateway-web-states', 'plateway-web-phone', 'plateway-web-phone-restricted', 'plateway-web-phone-states'], profile: 'sandbox', account: { app_account: extra.start.account_id, owner_person: extra.start.owner_person_id, time_zone: extra.start.time_zone, seed_id: extra.start.seed_id, synthetic: true }, start_virtual_time: extra.start.virtual_now,
    inspector: 'Infra MCP client on the same run (env.snapshot), as in tests/web.browser.cjs', second_agent: 'A separate Agent MCP client on the same run, for independent reads and writes through the public business tools',
    checks_passed: report.checks.length + (report.restricted ? report.restricted.checks.length : 0) + Object.values(report.groups).reduce((n, g) => n + g.checks.length, 0), recorder_probes: extra.probes, between_sequences: between,
    console_errors: report.console_errors, management_requests: { desktop: extra.management_desktop, phone: extra.management_phone },
    screenshots: sequences.reduce((a, s) => a + s.steps.reduce((b, st) => b + st.screenshots.length, 0), 0), image_files: duplicates.kept, duplicate_images_removed: duplicates.removed, steps: sequences.reduce((a, s) => a + s.steps.length, 0)
  };
  const data = { schema: 'plateway.gui-sequences.v3', runs: run.runs, account: run.account.app_account, sequences };
  fs.writeFileSync(path.join(OUT, 'run.json'), JSON.stringify(run, null, 2) + '\n');
  fs.writeFileSync(path.join(OUT, 'sequences.json'), JSON.stringify(data, null, 2) + '\n');
  fs.writeFileSync(path.join(OUT, 'failures.json'), JSON.stringify(index, null, 2) + '\n');
  fs.writeFileSync(path.join(OUT, 'README.md'), markdown(run, data));
  console.log('evidence: ' + run.steps + ' steps with ' + run.screenshots + ' images (' + run.image_files + ' files, ' + run.duplicate_images_removed + ' identical copies removed) in ' + sequences.length + ' sequences, ' + run.checks_passed + ' checks; ' + INJECTED.length + ' injected failures shown at both widths');
}

module.exports = { mainFlow, restrictedFlow, statesFlow, shots, settleImages, WIDTHS, configure: ({ out }) => { OUT = out; }, results: () => ({ sequences, failureIndex, between, extra }) };

if (require.main === module) main().catch(e => { console.error(e); process.exitCode = 1; });
