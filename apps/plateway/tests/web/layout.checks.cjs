'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { light, fixture, policies, same, byId, shared, problem, pick: choose, refreshOf } = require('./shared.cjs');

const words = (length, word) => { let text = ''; while (text.length < length) text += (text ? ' ' : '') + word; return text.slice(0, length).trimEnd().padEnd(length, 'W'); };
const LONG = { r1: words(60, 'MWMWMWMWM'), r2: words(60, 'WMWMWMWM'), r4: words(60, 'MMWWMMWW'), d1: words(60, 'MMWWMMWWM'), d8: words(60, 'WWMMWWMM'), label: words(40, 'MWMWMWMWM'), option: words(80, 'WMWMWMWMWM') };
const SIZES = [[1280, 900], [1024, 768], [761, 900], [760, 900], [640, 450], [390, 844], [360, 740], [320, 568], [844, 390], [1280, 500]];
const PHONES = [[390, 844], [360, 740], [320, 568]];
const LOW = [[844, 390], [1280, 500], [390, 500], [320, 568]];
const CREDITS = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../gui/photos/CREDITS.json'), 'utf8')), FEW = { ...CREDITS, restaurants: CREDITS.restaurants.slice(0, 4).map(r => ({ ...r, photos: r.photos.slice(0, 8) })) };
const later = (iso, hours) => new Date(Date.parse(iso) + hours * 3600000).toISOString();

function long() {
  const data = structuredClone(fixture);
  Object.assign(byId(data.restaurants, 'r-1'), { name: LONG.r1 });
  Object.assign(byId(data.restaurants, 'r-2'), { name: LONG.r2 });
  Object.assign(byId(data.restaurants, 'r-4'), { name: LONG.r4 });
  byId(data.dishes, 'mi-1').name = LONG.d1;
  byId(data.dishes, 'mi-1').option_groups[1].options[0].name = LONG.option;
  byId(data.dishes, 'mi-8').name = LONG.d8;
  const delivered = byId(data.orders, 'o-10');
  Object.assign(delivered.lines.find(line => line.item_id === 'mi-8'), { name: LONG.d8, label: LONG.label });
  for (const key of ['placed_at', 'submitted_at', 'accept_by', 'estimated_delivery_at', 'delivered_at']) if (delivered[key]) delivered[key] = later(delivered[key], 48);
  delivered.charge.at = later(delivered.charge.at, 48);
  for (const entry of delivered.timeline) entry.at = later(entry.at, 48);
  Object.assign(data.addresses[0], { label: words(40, 'WMWMWMW'), line1: words(120, 'MWMWMWMWMW') });
  data.holder.name = words(60, 'WMWMWMWMW');
  data.cards[0].brand = words(30, 'MWMWMW');
  data.cart = { restaurant_id: 'r-1', lines: [{ id: 'ol-long', item_id: 'mi-1', option_ids: ['op-1', 'op-4'], quantity: 2, label: LONG.label }, { id: 'ol-plain', item_id: 'mi-5', option_ids: [], quantity: 1, label: null }] };
  return data;
}

const LONG_TEXTS = {
  home: ['[data-restaurant-id=r-1] .record-title', '[data-home-order=o-11] .note', '[data-again-order=o-10] h3'],
  restaurant: ['article[data-restaurant=r-1] [data-page-heading]', '[data-item-id=mi-1] .record-title'],
  dish: ['#window-heading', '.window label:has(> [data-option=op-4]) > span'],
  cart: ['.window [data-window-heading]', '[data-line-id=ol-long] .record-title', '[data-label=ol-long]'],
  checkout: ['[data-quote-line=ol-long] > span'],
  orders: ['[data-order-id=o-10] .record-title'],
  order: ['[data-order-line=ol-21] .line-head > strong', '[data-order-line=ol-21] > small:nth-of-type(2)', '[data-order-sub]'],
  account: ['[data-page-heading]', '[data-address-id=a-1] .record-title', '[data-address-id=a-1] .record-subtitle']
};

function fits() {
  const bad = [], dialog = document.querySelector('.window[open]');
  const hidden = node => node.closest('.live, #status[data-quiet]') || getComputedStyle(node).clipPath.startsWith('inset(50%');
  const name = node => node.localName + ' "' + (node.getAttribute('aria-label') || node.textContent).trim().slice(0, 24) + '"';
  for (const node of document.querySelectorAll('#app *')) {
    if (!node.checkVisibility() || hidden(node)) continue;
    const text = [...node.childNodes].some(child => child.nodeType === 3 && child.data.trim()), control = node.matches('button, select, input, textarea, summary');
    const box = node.getBoundingClientRect();
    if (!text && !control || box.width < 2 || box.height < 2) continue;
    if (!node.closest('.chips, .again, .store-bar, .days') && (box.left < -0.5 || box.right > innerWidth + 0.5)) bad.push('outside ' + name(node));
    for (let parent = node.parentElement; parent && parent.id !== 'app'; parent = parent.parentElement) {
      const style = getComputedStyle(parent), edge = parent.getBoundingClientRect();
      if (style.overflowX === 'visible' && style.overflowY === 'visible' || /auto|scroll/.test(style.overflowX + style.overflowY)) continue;
      if (box.left < edge.left - 0.5 || box.right > edge.right + 0.5 || box.top < edge.top - 0.5 || box.bottom > edge.bottom + 0.5) bad.push('cut ' + name(node));
    }
  }
  const walker = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const host = node.parentElement;
    if (!host.checkVisibility() || hidden(host) || host.closest('select')) continue;
    for (const match of node.data.matchAll(/[^\s\-–—/]{1,20}(?![^\s\-–—/])/g)) {
      const range = document.createRange();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      if (new Set([...range.getClientRects()].filter(rect => rect.width > 0).map(rect => Math.round(rect.top))).size > 1) bad.push('broken ' + match[0] + ' in ' + name(host));
    }
  }
  if (document.documentElement.scrollWidth > innerWidth || dialog && [dialog, ...dialog.querySelectorAll('.window-body')].some(node => node.scrollWidth > node.clientWidth)) bad.push('sideways');
  return [...new Set(bad)];
}

function fullyShown(selector) {
  const nodes = [...document.querySelectorAll(selector)].filter(node => node.checkVisibility());
  if (nodes.length !== 1) return selector + ': ' + nodes.length + ' found';
  const [node] = nodes, style = getComputedStyle(node), range = document.createRange();
  range.selectNodeContents(node);
  const lines = new Set([...range.getClientRects()].filter(rect => rect.width > 0).map(rect => Math.round(rect.top))).size, box = node.getBoundingClientRect();
  const clipped = [];
  for (let parent = node.parentElement; parent && parent.id !== 'app'; parent = parent.parentElement) {
    const outer = getComputedStyle(parent), edge = parent.getBoundingClientRect();
    if (outer.overflowX === 'visible' && outer.overflowY === 'visible' || /auto|scroll/.test(outer.overflowX + outer.overflowY)) continue;
    if (box.left < edge.left - 0.5 || box.right > edge.right + 0.5 || box.top < edge.top - 0.5 || box.bottom > edge.bottom + 0.5) clipped.push(parent.localName);
  }
  const ok = lines > 1 && node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight && style.textOverflow !== 'ellipsis' && style.overflowX === 'visible' && style.overflowY === 'visible' && clipped.length === 0;
  return ok ? null : selector + ': ' + JSON.stringify({ lines, width: [node.scrollWidth, node.clientWidth], height: [node.scrollHeight, node.clientHeight], overflow: style.textOverflow + ' ' + style.overflowX, clipped });
}

function stop() {
  const node = document.activeElement;
  if (!node || node === document.body || globalThis.__stops.has(node)) return null;
  globalThis.__stops.add(node);
  const box = node.getBoundingClientRect(), style = getComputedStyle(node);
  const hit = [[0.5, 0.5], [0.5, 0.1], [0.5, 0.9]].every(([x, y]) => {
    const found = document.elementFromPoint(box.left + box.width * x, box.top + box.height * y);
    return !!found && (node.contains(found) || found.contains(node) && !found.matches('nav, .toolbar, .place, .notices, .store-bar, dialog'));
  });
  return { name: (node.getAttribute('aria-label') ?? node.textContent).trim().slice(0, 40), seen: box.width > 0 && box.left >= -0.5 && box.right <= innerWidth + 0.5 && box.top >= -0.5 && box.bottom <= innerHeight + 0.5 && hit, outline: style.outlineStyle === 'solid' && parseFloat(style.outlineWidth) >= 2 };
}

function heading() {
  const node = document.querySelector('#window-heading'), box = node.getBoundingClientRect(), body = node.closest('.window-body').getBoundingClientRect();
  return document.activeElement === node && box.top >= Math.max(0, body.top) - 0.5 && box.top + parseFloat(getComputedStyle(node).lineHeight) <= Math.min(body.bottom, innerHeight) + 0.5;
}

function reachable() {
  const dialog = document.querySelector('.window[open]'), scope = dialog ?? document, groups = new Set();
  return [...scope.querySelectorAll('a[href], button, select, input, textarea, summary')].filter(node => {
    if (!node.checkVisibility() || node.disabled || node.closest('[inert]') || node.tabIndex < 0) return false;
    if (node.type !== 'radio') return true;
    if (groups.has(node.name)) return false;
    groups.add(node.name);
    return true;
  }).length;
}

function seen(selector) {
  const node = typeof selector === 'string' ? document.querySelector(selector) : document.activeElement;
  if (!node || !node.checkVisibility()) return false;
  const box = node.getBoundingClientRect(), dialog = document.querySelector('.window[open]'), edge = dialog ? dialog.getBoundingClientRect() : { top: 0, bottom: innerHeight, left: 0, right: innerWidth };
  return box.top >= Math.max(0, edge.top) - 0.5 && box.bottom <= Math.min(innerHeight, edge.bottom) + 0.5 && box.left >= -0.5 && box.right <= innerWidth + 0.5
    && [[0.5, 0.5], [0.1, 0.5], [0.9, 0.5]].every(([x, y]) => { const found = document.elementFromPoint(box.left + box.width * x, box.top + box.height * y); return !!found && (node.contains(found) || found.contains(node) && !found.matches('nav, .toolbar, .place, .notices, .store-bar, dialog')); });
}

async function steps(t) {
  const { page, check } = t, { frames, size, heard } = await shared(t);
  const refresh = refreshOf(page), cross = page.locator('[data-action=close-window]'), leave = page.locator('.toolbar [data-action=go-back]');
  const results = {};
  let seeds = 0;
  const note = (key, ...values) => { (results[key] ??= []).push(...values); };
  const seed = async (data = long(), rules = policies) => { await t.loadSeed({ data, policies: rules, request_id: 'web-layout-' + (seeds += 1) }); await refresh.click(); await t.settled(); };
  const nav = async name => {
    if (await cross.isVisible()) { await cross.click(); await t.settled(); }
    if (await leave.isVisible()) { await leave.click(); await t.settled(); }
    await page.locator('nav').getByRole('button', { name, exact: true }).click();
    await t.settled();
  };
  const pick = async (selector, shows, state = 'visible') => { await page.locator(selector).click(); await page.locator(shows).first().waitFor({ state }); await t.settled(); };
  const press = async selector => { await page.locator(selector).focus(); await page.keyboard.press('Enter'); await t.settled(); };
  const open = {
    home: () => nav('Restaurants'),
    restaurant: async () => { await nav('Restaurants'); await pick('[data-restaurant-id=r-1]', 'article[data-restaurant=r-1]'); },
    dish: async () => { await open.restaurant(); await pick('[data-item-id=mi-1]', '.window[open] [data-dish=mi-1]'); },
    cart: async () => { await nav('Restaurants'); await pick('[data-action=open-cart]', '.window[open] [data-list=cart]'); await pick('[data-action=edit-line][data-line-id=ol-long]', '[data-action=save-line]'); },
    checkout: async () => { await nav('Restaurants'); await pick('[data-action=open-cart]', '.window[open] [data-list=cart]'); await pick('[data-action=go-to-checkout]', '[data-view=checkout]'); await pick('[data-field=when-asap]', '.schedule[hidden]', 'attached'); await pick('[data-action=preview]', '[data-action=place-order]'); },
    schedule: async () => { await open.checkout(); await pick('[data-field=when-scheduled]', '[data-slot]:checked'); },
    orders: () => nav('Orders'),
    order: async () => { await nav('Orders'); await pick('[data-order-id=o-10]', 'article[data-order=o-10]'); await pick('[data-action=report-issue]', '[data-action=send-report]'); },
    active: async () => { await nav('Orders'); await pick('[data-order-id=o-11]', 'article[data-order=o-11]'); },
    account: () => nav('Account'),
    credits: async () => { await nav('Account'); await pick('[data-action=photo-credits]', '[data-credit]'); }
  };
  const top = async () => {
    const inside = await page.evaluate(() => {
      const heading = document.querySelector('.window[open] [data-window-heading]');
      globalThis.__stops = new Set();
      scrollTo(0, 0);
      if (heading) { heading.closest('.window').querySelector('.window-body').scrollTop = 0; heading.focus(); return true; }
      document.body.tabIndex = -1;
      document.body.focus();
      document.body.removeAttribute('tabindex');
      return false;
    });
    for (let i = 0; inside && i < 20 && await page.evaluate(() => document.activeElement.dataset.action !== 'close-window'); i += 1) await page.keyboard.press('Shift+Tab');
    return inside;
  };
  const focus = () => page.evaluate(() => { const node = document.activeElement, { dataset } = node; return [dataset.action ?? (dataset.windowHeading ? 'window heading' : dataset.pageHeading ? 'page heading' : node.localName), node.matches(':focus-visible') && globalThis.__seen(null)]; });

  await page.addInitScript({ content: [fits, fullyShown, stop, heading, reachable, seen].map(fn => 'globalThis.__' + fn.name + ' = ' + fn + ';').join('\n') });
  await page.route('**/CREDITS.json', route => route.fulfill({ json: FEW }));
  t.allowConsole(/net::ERR_FAILED/);
  await t.open('[data-list=restaurants]');
  await seed();
  for (const [width, height] of SIZES) {
    await size(width, height);
    for (const name of Object.keys(open)) {
      await open[name]();
      const label = name + ' ' + width + ' x ' + height;
      await page.evaluate(() => scrollTo(0, 0));
      await frames();
      const found = await page.evaluate(() => globalThis.__fits());
      note('widths', found.length === 0 || label + ': ' + found.join('; '));
      if (PHONES.some(([w, h]) => w === width && h === height)) for (const selector of LONG_TEXTS[name] ?? []) note('long', (await page.evaluate(target => globalThis.__fullyShown(target), selector)) ?? true);
      const stops = await top() ? [await page.evaluate(() => globalThis.__stop())] : [];
      for (let i = 0; i < 120; i += 1) {
        await page.keyboard.press('Tab');
        const next = await page.evaluate(() => globalThis.__stop());
        if (!next) break;
        stops.push(next);
      }
      const wrong = stops.filter(entry => !entry.seen || !entry.outline).map(entry => entry.name), count = await page.evaluate(() => globalThis.__reachable());
      note('keyboard', wrong.length === 0 && stops.length === count || label + ': ' + stops.length + ' of ' + count + ' ' + wrong.join(', '));
    }
  }

  const row = async () => {
    await top();
    const found = [];
    for (let i = 0; i < 60; i += 1) {
      await page.keyboard.press('Tab');
      const now = await page.evaluate(() => { const node = document.activeElement, box = node.getBoundingClientRect(); return node.closest('.again') ? [node.dataset.action, node.dataset.homeOrder, box.left - 5 >= 0 && box.right + 5 <= innerWidth] : null; });
      if (now) found.push(now);
      else if (found.length) break;
    }
    await page.keyboard.press('Shift+Tab');
    return found;
  };
  let minute = 0;
  const available = async value => {
    minute += 1;
    await t.event({ event_id: 'layout-available-' + minute, at: '2026-11-18T12:0' + minute + ':00-05:00', operation: 'menu_item.availability_changed', payload: { item_id: byId(fixture.orders, 'o-8').lines.find(line => !line.removed).item_id, available: value } });
    await refresh.click();
    await t.settled();
  };
  for (const [width, height] of [[640, 450], ...PHONES]) {
    await size(width, height);
    await seed();
    await available(false);
    await nav('Restaurants');
    const found = await row();
    note('again', same(found.map(([action, id]) => action + ' ' + id), ['clear-cart o-10', 'clear-cart o-9', 'clear-cart o-8']) && found.every(([, , inside]) => inside));
    await page.keyboard.press('Enter');
    await t.settled();
    note('again', await page.evaluate(() => document.activeElement.matches('[data-again-order=o-8] [data-action=clear-cart]') && globalThis.__seen(null) && globalThis.__seen('[data-again-order=o-8] [data-flash]')));
    await available(true);
    await row();
    await page.keyboard.press('Enter');
    await t.settled();
    note('again', await page.evaluate(() => document.activeElement === document.querySelector('[data-again-order=o-8] [data-flash]') && globalThis.__seen(null)));
  }

  const WAIT = 'Plateway did not confirm this request; see “Waiting for Plateway”.';
  const lostNow = async action => {
    const now = await page.evaluate(([name, text]) => [document.activeElement.dataset.action === name && globalThis.__seen(null), [...document.querySelectorAll('.window [data-code]')].some(node => node.textContent === text) && globalThis.__seen('.window [data-code]:not(:empty)')], [action, WAIT]);
    for (let i = 0; i < 25 && await page.evaluate(() => document.activeElement.dataset.action !== 'retry-unknown'); i += 1) await page.keyboard.press('Shift+Tab');
    return [...now, await page.evaluate(() => document.activeElement.dataset.action === 'retry-unknown' && globalThis.__seen(null))];
  };
  const loseAdd = async () => {
    await open.dish();
    await page.locator('.window [data-option=op-1]').check();
    await t.dropAfterCommit(call => call.name === 'plateway.cart.add_item');
    await press('[data-action=add-to-cart]');
    await page.locator('[data-action=retry-unknown]').waitFor();
    await t.settled();
    await t.release();
  };
  for (const [width, height] of LOW) {
    await size(width, height);
    await seed();
    await loseAdd();
    note('low', ...await lostNow('add-to-cart'));
    const reopen = async () => { await cross.click(); await t.settled(); await pick('[data-item-id=mi-1]', '.window[open] [data-dish=mi-1]'); return page.evaluate(() => [document.querySelector('.window').scrollTop, globalThis.__heading()]); };
    const [first] = await reopen();
    await page.locator('.window').evaluate(root => { root.scrollTop = root.scrollHeight; });
    const [again, heading] = await reopen();
    note('reopen', again === first, heading);
    await press('[data-action=dismiss-unknown]');
    await cross.click();
    await t.settled();
    await pick('[data-action=open-cart]', '.window[open] [data-list=cart]');
    await t.dropAfterCommit(call => call.name === 'plateway.cart.update_item');
    await press('[data-action=increase][data-line-id=ol-plain]');
    await page.locator('[data-action=retry-unknown]').waitFor();
    await t.settled();
    await t.release();
    note('low', ...await lostNow('increase'));
    await press('[data-action=dismiss-unknown]');
  }
  await size(1280, 900);
  await seed();
  await loseAdd();
  await size(...LOW[0]);
  note('low', ...await lostNow('add-to-cart'));
  await press('[data-action=dismiss-unknown]');

  await size(1280, 900);
  const DROPPED = 'The connection dropped before Plateway answered.', NONE = 'The orders for these filters could not be loaded.';
  const said = (entries, text) => entries.filter(entry => entry.endsWith(' | ' + text)).map(entry => entry.replace(' inserted', ''));
  const cartAndBack = async () => { await page.locator('[data-action=open-cart]').click(); await page.locator('.window[open]').waitFor(); await t.settled(); await cross.click(); };
  await seed();
  await nav('Orders');
  await pick('[data-order-id=o-10]', 'article[data-order=o-10]');
  await t.dropBeforeSend(call => call.name === 'plateway.cart.get');
  note('once', same(said(await heard(() => press('[data-conflict=order] [data-action=clear-cart]')), DROPPED), [problem(DROPPED, 'page')]));
  await t.release();
  const styled = selector => page.locator(selector).evaluate(node => { const style = getComputedStyle(node); return [node.checkVisibility(), style.paddingTop, style.backgroundColor]; });
  note('once', said(await heard(() => refresh.click()), DROPPED).length === 0, same(await styled('article[data-order=o-10] [data-code=connection_lost]'), [true, '10px', 'rgb(255, 244, 241)']));
  note('once', said(await heard(() => nav('Orders')), DROPPED).length === 0, !(await page.locator('main').innerText()).includes(DROPPED));
  await pick('[data-order-id=o-10]', 'article[data-order=o-10]');
  await t.dropBeforeSend(call => call.name === 'plateway.cart.get');
  await press('[data-conflict=order] [data-action=clear-cart]');
  await t.release();
  note('once', await page.locator('article[data-order=o-10] [data-code=connection_lost]').isVisible());
  note('once', said(await heard(async () => { await page.locator('[data-footer=orders]').click(); await page.locator('[data-list=orders]').waitFor(); }), DROPPED).length === 0, await page.locator('[data-list=orders]').isVisible() && !(await page.locator('main').innerText()).includes(DROPPED));
  await nav('Restaurants');
  await t.dropBeforeSend(call => call.name === 'plateway.cart.get');
  await press('[data-again-order=o-10] [data-action=clear-cart]');
  await t.release();
  note('once', await page.locator('[data-again-order=o-10] [data-code=connection_lost]').isVisible());
  note('once', said(await heard(() => page.locator('.toolbar input[type=search]').fill('Maya')), DROPPED).length === 0, !(await page.locator('main').innerText()).includes(DROPPED));
  await page.locator('.toolbar input[type=search]').fill('');
  await t.settled();
  await nav('Orders');
  await t.dropBeforeSend(call => call.name === 'plateway.orders.list' && !!call.arguments?.status);
  note('once', same(said(await heard(() => choose(page.locator('[data-filter=status]'), 'delivered')), NONE), [problem(NONE, 'page')]));
  await t.release();
  note('once', said(await heard(cartAndBack), NONE).length === 0, same(await styled('[data-extra-error=orders]'), [true, '0px', 'rgba(0, 0, 0, 0)']));
  await press('[data-action=clear-filters]');
  await choose(page.locator('[data-filter=status]'), 'delivered');
  await t.settled();
  await page.locator('[data-action=open-cart]').click();
  await page.locator('.window[open]').waitFor();
  await t.settled();
  await t.dropBeforeSend(call => call.name === 'plateway.orders.list' && !!call.arguments?.status);
  const behind = said(await heard(async () => { await refresh.click(); await t.settled(); await cross.click(); }), NONE).filter(entry => !entry.includes(' | inert '));
  await t.release();
  note('once', same(behind, [problem(NONE, 'page')]), said(await heard(cartAndBack), NONE).length === 0, await page.locator('[data-orders-failed]').isVisible());
  await press('[data-action=clear-filters]');

  for (const width of [1280, 390]) {
    await size(width, width === 390 ? 844 : 900);
    await seed();
    await nav('Restaurants');
    await pick('[data-action=open-cart]', '.window[open] [data-list=cart]');
    await press('[data-action=edit-line][data-line-id=ol-long]');
    await press('[data-action=save-line]');
    note('focus', same(await focus(), ['window heading', true]));
    await press('[data-action=decrease][data-line-id=ol-plain]');
    note('focus', same(await focus(), ['window heading', true]));
    await press('[data-action=undo-remove]');
    note('focus', same(await focus(), ['window heading', true]));
    await nav('Orders');
    await pick('[data-order-id=o-10]', 'article[data-order=o-10]');
    for (const opener of ['report-issue', 'rate-order']) {
      await press('[data-action=' + opener + ']');
      await page.locator('.query-result button', { hasText: 'Close' }).focus();
      await page.keyboard.press('Enter');
      await t.settled();
      note('focus', same(await focus(), [opener, true]));
    }
    await press('[data-action=rate-order]');
    await page.locator('[data-stars="5"]').check();
    await press('[data-action=send-rating]');
    note('focus', same(await focus(), ['page heading', true]));
    await nav('Orders');
    await pick('[data-order-id=o-11]', 'article[data-order=o-11]');
    await press('[data-action=cancel-order]');
    await press('[data-action=keep-order]');
    note('focus', same(await focus(), ['cancel-order', true]));
    await press('[data-action=cancel-order]');
    await press('[data-action=confirm-cancel]');
    note('focus', same(await focus(), ['page heading', true]));
  }

  await size(1280, 900);
  await seed();
  await t.event({ event_id: 'layout-tomorrow', at: '2026-11-18T12:15:00-05:00', operation: 'order.delayed', payload: { order_id: 'o-11', estimated_delivery: '2026-11-19T00:30:00-05:00' } });
  await refresh.click();
  await t.settled();
  await nav('Restaurants');
  const TOMORROW = 'Thu, Nov 19, 12:30 AM';
  note('tomorrow', (await page.locator('[data-home-order=o-11] .note').innerText()).endsWith('Estimated ' + TOMORROW));
  await nav('Orders');
  note('tomorrow', (await page.locator('[data-order-id=o-11]').innerText()).includes('Preparing · arriving about ' + TOMORROW));
  await pick('[data-order-id=o-11]', 'article[data-order=o-11]');
  note('tomorrow', (await page.locator('[data-order-sub]').innerText()).endsWith('Estimated ' + TOMORROW), (await page.locator('[data-part=timeline]').innerText()).includes('Delayed; new estimate ' + TOMORROW));

  await nav('Restaurants');
  await pick('[data-action=open-cart]', '.window[open] [data-list=cart]');
  const failing = await t.failRead(call => call.name === 'plateway.account.get');
  await press('[data-action=increase][data-line-id=ol-plain]');
  await failing.release();
  await press('[data-action=increase][data-line-id=ol-plain]');
  const NEEDED = '.window [data-code=refresh_needed]';
  note('refreshed', failing.hits() > 0, await page.locator(NEEDED).isVisible());
  await refresh.click();
  await t.settled();
  note('refreshed', await page.locator(NEEDED).count() === 0, !(await page.locator('.window').innerText()).includes('Press Refresh before changing anything else.'));
  await cross.click();

  note('contrast', await page.evaluate(() => {
    const input = document.querySelector('.toolbar input[type=search]'), rgb = value => value.match(/[\d.]+/g).slice(0, 3).map(Number);
    const light = ([r, g, b]) => [r, g, b].map(c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    const [a, b] = [getComputedStyle(input, '::placeholder').color, getComputedStyle(input).backgroundColor].map(value => light(rgb(value)));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5;
  }));

  for (const [key, count, name] of [
    ['widths', 110, 'At 1280, 1024, 761, 760, 640 (200 % of 1280 × 900), 390, 360 and 320 px and in low windows, with 60-character names, a 40-character label and a long address, no page, dish window, cart or schedule scrolls sideways, cuts off a text or control, or breaks a word inside'],
    ['long', 54, 'With 60-character restaurant and dish names, an 80-character option, a 40-character label and a long address, each takes more than one line at 390, 360 and 320 px and is shown in full, with no ellipsis or hidden overflow'],
    ['keyboard', 110, 'By keyboard, at every width and in low windows, with long texts, every control of every page, the dish window, the cart and the schedule is reached, shows its focus and is in view and not covered when it has focus'],
    ['again', 12, 'By keyboard at 640, 390, 360 and 320 px, each control in the Reorder row on Home is completely in view, also its outline; after Clear cart in the last card, the button keeps focus with the card’s message in view if nothing could be cleared, and the message gets focus if the cart was cleared'],
    ['low', 27, 'In low windows, also after a change to a low size, a lost add or cart change leaves the focused control and its message in view and not covered, and Shift+Tab reaches Retry, which is then in view'],
    ['reopen', 8, 'A dish window opened again in a low window starts where a first opening does, whatever its earlier scroll position, with focus on its heading in view'],
    ['once', 17, 'An error on an order page and a failed filtered list are announced once, also when the list fails behind the cart, and keep their look when the page is drawn again; after leaving with the menu, the footer or by typing a search, the error of an order or a Reorder card is not shown or announced on the next page'],
    ['focus', 16, 'By keyboard at both widths, Save, Remove and Undo in the cart focus its heading; Close in the report and rating forms focuses the button that opened it, Keep order focuses Cancel order, and a sent rating or confirmed cancellation focuses the order’s heading, always in view'],
    ['tomorrow', 4, 'An estimate on another day than the App’s today shows its date on Home, in the order row, on the order page and in its timeline'],
    ['refreshed', 4, 'After Refresh succeeds, the message that asks for Refresh is gone'],
    ['contrast', 1, 'The search box’s placeholder has a contrast of at least 4.5 to 1']
  ]) check(name, results[key]?.length === count && results[key].every(value => value === true));
}

module.exports = { id: 'layout', steps, seed: light };
