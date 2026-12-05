'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { fixture, policies, same, byId, money, without, shared } = require('./shared.cjs');
const { toIso } = require('../../src/time.cjs');

const ICON = path.resolve(__dirname, '../../gui/icon.svg');
const SHOP = byId(fixture.restaurants, 'r-1'), ORDER = byId(fixture.orders, 'o-10'), PLACE = byId(fixture.restaurants, ORDER.restaurant_id), DISH = byId(fixture.dishes, 'mi-3');
const BASKET = { restaurant_id: SHOP.id, lines: [{ id: 'ol-route', item_id: DISH.id, option_ids: [], quantity: 2, label: null }] };
const SIZES = [[1280, 900], [390, 844]];
const ORDER_GONE = 'This order doesn’t exist or isn’t available to you.', SHOP_GONE = 'This restaurant doesn’t exist or isn’t available to you.';
const NO_HISTORY = 'Order history is not allowed by the current policy.', NO_DETAILS = 'Restaurant details are not allowed by the current policy.';
const NAMES = [...fixture.restaurants.map(r => r.name), ...fixture.dishes.map(d => d.name)];

async function steps(t) {
  const { page, check } = t, { frames } = await shared(t);
  const cart = page.locator('[data-action=open-cart]'), cross = page.locator('[data-action=close-window]'), leave = page.locator('.toolbar [data-action=go-back]');
  const failed = [];
  page.on('requestfailed', request => failed.push('failed ' + new URL(request.url()).pathname + ' ' + request.failure()?.errorText));
  page.on('response', response => { if (response.status() >= 400) failed.push(response.status() + ' ' + new URL(response.url()).pathname); });
  let seeds = 0;
  const base = () => ({ ...structuredClone(fixture), cart: structuredClone(BASKET) });
  const load = rules => t.loadSeed({ data: base(), policies: rules, request_id: 'web-routes-' + (seeds += 1) });
  const inApp = () => page.url().startsWith(t.host.url + '/');
  const quiet = () => page.waitForFunction(() => [...document.images].every(image => image.complete));
  const icon = () => page.evaluate(async () => {
    const links = document.querySelectorAll('link[rel~=icon]'), reply = await fetch(links.length ? links[0].href : '/favicon.ico').catch(() => null);
    if (!reply) return { links: links.length, href: links[0]?.getAttribute('href') ?? null, status: 0, type: null, body: null };
    return { links: links.length, href: links[0]?.getAttribute('href') ?? null, status: reply.status, type: reply.headers.get('content-type'), body: reply.ok ? await reply.text() : null };
  });
  const view = () => page.evaluate(() => {
    const parts = ['#records', '.detail', '.checkout-form', 'main .side'].map(selector => document.querySelector(selector)).filter(node => node?.checkVisibility());
    const heading = document.querySelectorAll('[data-page-heading]'), active = document.activeElement, record = document.querySelector('article[data-restaurant], article[data-order]');
    const back = document.querySelector('.toolbar [data-action=go-back]');
    return {
      path: location.pathname, search: location.search, hash: location.hash, page: document.querySelector('.frame')?.dataset.page ?? null,
      heading: heading.length === 1 ? heading[0].textContent : heading.length, record: record ? record.dataset.restaurant ?? record.dataset.order : null,
      current: document.querySelector('nav [aria-current=page]')?.dataset.section ?? null, back: back?.checkVisibility() ? back.textContent : null,
      cart: document.querySelector('[data-action=open-cart]')?.getAttribute('aria-label') ?? null, open: !!document.querySelector('.window')?.open,
      text: parts.map(node => node.innerText).join('\n').replace(/\s+/g, ' ').trim(), whole: document.body.innerText.replace(/\s+/g, ' '),
      focus: active?.matches('[data-page-heading]') ? 'heading' : active?.dataset.restaurantId ? 'row ' + active.dataset.restaurantId : active?.dataset.orderId ? 'row ' + active.dataset.orderId : active?.localName ?? null,
      images: document.querySelectorAll('main img').length,
      controls: [document.querySelector('.toolbar input[type=search]')?.value ?? null, document.querySelector('[data-cuisine][aria-pressed=true]')?.dataset.cuisine ?? null, document.querySelector('[data-open-now]')?.getAttribute('aria-pressed') ?? null,
        document.querySelector('[data-field=sort]')?.value ?? null, document.querySelector('[data-filter=status]')?.value ?? null, document.querySelector('[data-filter=placed]')?.value ?? null, document.querySelector('[data-field=search-address]')?.value ?? null]
    };
  });
  const page_ = ({ path: p, search, hash, page: name, heading, record, current, back, cart: count, open, text, controls }) => ({ p, search, hash, name, heading, record, current, back, count, open, text, controls });
  const settle = async () => { await t.settled(); await frames(); };
  const loaded = async () => { await t.idle(); await settle(); const got = await icon(); return got; };
  const travel = async direction => {
    await quiet();
    if (direction < 0) await page.goBack(); else await page.goForward();
    if (!inApp() || !await page.locator('#app').count()) return null;
    await settle();
    return view();
  };
  const visit = async hash => { await quiet(); await page.goto('about:blank'); await page.goto(t.host.url + '/' + hash); await loaded(); return view(); };
  const reload = async () => { await quiet(); await page.reload(); await loaded(); return view(); };
  const reopen = async () => { if (!inApp()) { await page.goto(t.host.accessUrl); await loaded(); } };
  const menu = async name => {
    if (await cross.isVisible()) await cross.click();
    if (await leave.isVisible()) { await leave.click(); await settle(); }
    await quiet();
    await page.locator('nav').getByRole('button', { name, exact: true }).click();
    await settle();
  };
  const PAGES = [
    { hash: '#/restaurants', page: 'restaurants', heading: 'Restaurants', go: () => menu('Restaurants'), ready: '[data-list=restaurants]' },
    { hash: '#/restaurants/' + SHOP.id, page: 'restaurant', heading: SHOP.name, go: () => page.locator('[data-restaurant-id="' + SHOP.id + '"]').click(), ready: 'article[data-restaurant="' + SHOP.id + '"]' },
    { hash: '#/orders', page: 'orders', heading: 'Orders', go: () => menu('Orders'), ready: '[data-list=orders]' },
    { hash: '#/orders/' + ORDER.id, page: 'order', heading: 'Delivered', go: () => page.locator('[data-order-id="' + ORDER.id + '"]').click(), ready: 'article[data-order="' + ORDER.id + '"]' },
    { hash: '#/account', page: 'account', heading: fixture.holder.name, go: () => menu('Account'), ready: '[data-list=account]' },
    { hash: '#/checkout', page: 'checkout', heading: 'Checkout', go: async () => { await cart.click(); await page.locator('[data-action=go-to-checkout]').click(); }, ready: '[data-view=checkout]' }
  ];
  const BACK_FOCUS = ['heading', 'heading', 'row ' + ORDER.id, 'heading', 'row ' + SHOP.id];
  const nothingOf = shown => !!shown && shown.record === null && shown.images === 0 && !NAMES.some(name => shown.whole.includes(name)) && !shown.whole.includes(ORDER.id) && !shown.whole.includes(money(ORDER.total_cents));
  const stored = (token, on = page) => on.evaluate(secret => {
    const values = [location.href, JSON.stringify(history.state), document.documentElement.outerHTML];
    for (const store of [sessionStorage, localStorage]) for (let i = 0; i < store.length; i += 1) values.push(store.key(i), store.getItem(store.key(i)));
    return values.some(value => String(value).includes(secret) || String(value).includes(secret.slice(0, 16)) || String(value).includes(secret.slice(-16)));
  }, token);
  const token = new URL(t.host.accessUrl).hash.slice('#access='.length);

  await load(policies);
  await t.open('[data-restaurant-id]');
  const opened = { view: await view(), icon: await icon(), length: await page.evaluate(() => history.length), stored: await stored(token) };
  const served = fs.existsSync(ICON) ? fs.readFileSync(ICON, 'utf8') : null;
  const others = [];
  for (const file of ['/icon.svg', '/gui/icon.svg', '/gui/README.md', '/favicon.ico', '/favicon.png']) others.push((await fetch(t.host.url + file)).status);
  check('The page names exactly one icon, which the Host serves with status 200 as an SVG image and as the only extra file for it, so the browser never asks for /favicon.ico',
    opened.icon.links === 1 && opened.icon.href === '/favicon.svg' && opened.icon.status === 200 && /^image\/svg\+xml\b/.test(opened.icon.type || '') && served !== null && opened.icon.body === served && !served.includes('<script') && others.every(status => status !== 200));

  await page.goto(t.host.url + '/#/orders/' + ORDER.id);
  await settle();
  const entered = await view();
  const returned = await travel(-1);
  await reopen();
  check('The access link opens Home at #/restaurants without the token in the address, the history entry, the page or storage, and a route entered after it opens its page, with Back returning to Home',
    same([opened.view.path, opened.view.search, opened.view.hash, opened.view.page, opened.view.heading], ['/', '', '#/restaurants', 'restaurants', 'Restaurants']) && !opened.stored
    && same([entered.hash, entered.page, entered.record, entered.focus], ['#/orders/' + ORDER.id, 'order', ORDER.id, 'heading'])
    && !!returned && same([returned.hash, returned.page, returned.heading], ['#/restaurants', 'restaurants', 'Restaurants']));

  const steadied = [], address = () => page.evaluate(() => [location.pathname, location.search, location.hash, history.length, history.state]);
  const steady = async (action, hash, grow = 0) => { await quiet(); const [p, search, before, length, state] = await address(); await action(); await settle(); steadied.push(same(await address(), [p, search, hash ?? before, length + grow, state])); };
  await visit('#/restaurants');
  await steady(() => page.locator('[data-cuisine=thai]').click(), '#/restaurants?cuisine=thai');
  await steady(() => page.locator('[data-cuisine=""]').click(), '#/restaurants');
  await steady(() => page.locator('[data-open-now]').click(), '#/restaurants?open=1');
  await steady(() => page.locator('[data-open-now]').click(), '#/restaurants');
  await steady(() => page.locator('[data-field=sort]').selectOption('rating'), '#/restaurants?sort=rating');
  await steady(() => page.locator('[data-field=sort]').selectOption('returned'), '#/restaurants');
  await steady(() => page.locator('.toolbar input[type=search]').fill('curry'), '#/restaurants?q=curry');
  await steady(() => page.locator('.toolbar input[type=search]').fill(''), '#/restaurants');
  await steady(() => page.locator('[data-field=search-address]').selectOption('a-2'), '#/restaurants?address=a-2');
  await steady(() => page.locator('[data-field=search-address]').selectOption('a-1'), '#/restaurants');
  await steady(() => page.getByRole('button', { name: 'Refresh', exact: true }).click());
  await steady(async () => { await cart.click(); await page.locator('.window[open]').waitFor(); await cross.click(); }, undefined, 1);
  await menu('Orders');
  await steady(() => page.locator('[data-filter=status]').selectOption('delivered'), '#/orders?status=delivered');
  await steady(() => page.locator('[data-filter=placed]').selectOption('30d'), '#/orders?status=delivered&placed=30d');
  await steady(() => page.locator('[data-filter=status]').selectOption(''), '#/orders?placed=30d');
  await steady(() => page.locator('[data-filter=placed]').selectOption(''), '#/orders');
  for (const hash of ['#/restaurants', '#/nowhere', '#/account/' + SHOP.id]) {
    const before = await page.evaluate(() => history.length);
    const shown = await visit(hash);
    steadied.push(shown.hash === '#/restaurants' && await page.evaluate(() => history.length) - before === 2);
  }
  await menu('Orders');
  const typed = await page.evaluate(() => history.length);
  await page.evaluate(() => { location.hash = '#/nowhere'; });
  await page.waitForFunction(() => location.hash === '#/restaurants').catch(() => null);
  await settle();
  steadied.push((await view()).page === 'restaurants' && await page.evaluate(() => history.length) - typed === 1);
  check('The search, the cuisine, Open now, the sort and the Orders filters replace the query of the address, the delivery address and Refresh leave it, none of them adds a history entry, the cart leaves the address and adds only its own entry, which closing it steps back over, and an address corrected at load or later replaces its entry instead of adding one',
    steadied.length === 20 && steadied.every(Boolean));

  const controls = [], moves = [], kept = [];
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await frames();
    await visit(PAGES[0].hash);
    await menu('Restaurants');
    const seen = [await view()], grew = [];
    for (const target of PAGES.slice(1)) {
      const before = await page.evaluate(() => history.length);
      await quiet();
      await target.go();
      await page.locator(target.ready).waitFor();
      await settle();
      seen.push(await view());
      grew.push(await page.evaluate(() => history.length) - before);
    }
    controls.push(same(seen.map(shown => [shown.path, shown.search, shown.hash, shown.page, shown.heading]), PAGES.map(target => ['/', '', target.hash, target.page, target.heading])) && grew.every(n => n === 1));
    const back = [], forward = [];
    for (let i = PAGES.length - 2; i >= 0; i -= 1) { const shown = await travel(-1); back.push(shown); if (!shown) break; }
    if (back.every(Boolean)) for (let i = 1; i < PAGES.length; i += 1) { const shown = await travel(1); forward.push(shown); if (!shown) break; }
    await reopen();
    moves.push(back.length === PAGES.length - 1 && forward.length === PAGES.length - 1 && back.every(Boolean) && forward.every(Boolean)
      && same(back.map(page_), seen.slice(0, -1).reverse().map(page_)) && same(forward.map(page_), seen.slice(1).map(page_))
      && same(back.map(shown => shown.focus), BACK_FOCUS) && forward.every(shown => shown.focus === 'heading'));
    const again = [], direct = [];
    if (inApp() && (await view()).hash === '#/checkout') again.push(same(page_(await reload()), page_(seen.at(-1))));
    else again.push(false);
    for (const [i, target] of PAGES.entries()) {
      const first = await visit(target.hash), second = await reload();
      const expected = { ...page_(seen[i]), back: target.page === 'checkout' ? 'Back to restaurants' : seen[i].back };
      direct.push(same(page_(first), expected) && same(page_(second), expected));
    }
    const queried = await visit('?view=1' + PAGES[3].hash);
    let listed = null, behind = null;
    if (await page.locator('[data-action=all-orders]').count() === 1) {
      await page.locator('[data-action=all-orders]').click();
      await settle();
      listed = await view();
      behind = await travel(-1);
      await reopen();
    }
    await visit(PAGES[0].hash);
    kept.push(again.every(Boolean) && direct.every(Boolean) && queried.search === '?view=1' && queried.page === 'order' && !!listed && listed.search === '?view=1' && listed.hash === '#/orders' && !!behind && behind.search === '?view=1' && behind.hash === PAGES[3].hash);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await frames();
  check('At both widths, the page’s own controls give Home, a restaurant, Orders, an order, Account and Checkout each its own route and one new history entry', controls.length === 2 && controls.every(Boolean));
  check('At both widths, Back and Forward move between those pages and show each as it was, with focus on its heading, or on the record’s row when Back returns to its list', moves.length === 2 && moves.every(Boolean));
  check('At both widths, a reload and a direct visit of each route show the same page and state, Checkout keeping its way back on a reload, and a query string in the address stays', kept.length === 2 && kept.every(Boolean));

  const windows = [], OTHER = byId(fixture.dishes, 'mi-4'), SHOP_HASH = '#/restaurants/' + SHOP.id, DISH_STATE = { window: 'dish', itemId: DISH.id }, CART_STATE = { window: 'cart' };
  const withoutOther = () => { const data = base(), gone = new Set(data.orders.filter(order => order.lines.some(line => line.item_id === OTHER.id)).map(order => order.id)); data.dishes = data.dishes.filter(dish => dish.id !== OTHER.id); data.orders = data.orders.filter(order => !gone.has(order.id)); data.notices = data.notices.filter(notice => !gone.has(notice.order_id)); return data; };
  const outside = () => page.waitForFunction(() => !(history.state?.window && !document.querySelector('.window').open), null, { timeout: 3000 }).catch(() => null);
  const at = () => page.evaluate(() => {
    const root = document.querySelector('.window'), node = document.activeElement, dish = root.open ? root.querySelector('[data-dish]')?.dataset.dish : null;
    return {
      hash: location.hash, state: history.state, page: document.querySelector('.frame').dataset.page, menu: [...document.querySelectorAll('[data-list=menu] [data-item-id]')].map(card => card.dataset.itemId),
      window: root.open && root.matches(':modal') ? root.dataset.window + (dish ? ' ' + dish : '') : null,
      focus: node.matches('[data-window-heading]') ? 'window' : node.matches('[data-menu-heading]') ? 'menu' : node.matches('[data-page-heading]') ? 'heading' : node.dataset.itemId ? 'dish ' + node.dataset.itemId : node.dataset.restaurantId ? 'row ' + node.dataset.restaurantId : node.dataset.action ?? node.localName
    };
  });
  const move = async direction => { await quiet(); if (direction < 0) await page.goBack(); else await page.goForward(); if (!inApp() || !await page.locator('#app').count()) return null; await settle(); await outside(); return at(); };
  const press = async (control, ready) => { if (!inApp() || !await control.isVisible()) return null; await quiet(); await control.click(); if (ready) await page.locator(ready).waitFor(); await settle(); await outside(); return at(); };
  const renewed = async () => { await quiet(); await page.reload(); await loaded(); await outside(); return at(); };
  const seen = (got, hash, name, window, focus, state = null) => !!got && same([got.hash, got.page, got.window, got.focus, got.state], [hash, name, window, focus, state]);
  const opening = (item, id = item.id) => press(page.locator('[data-item-id="' + id + '"]'), '.window[open] [data-dish="' + id + '"]');
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await load(policies);
    await visit('#/restaurants');
    const shop = await press(page.locator('[data-restaurant-id="' + SHOP.id + '"]'), 'article[data-restaurant="' + SHOP.id + '"]'), dish = await opening(DISH);
    windows.push(seen(shop, SHOP_HASH, 'restaurant', null, 'heading') && seen(dish, SHOP_HASH, 'restaurant', 'dish ' + DISH.id, 'window', DISH_STATE));
    windows.push(seen(await move(-1), SHOP_HASH, 'restaurant', null, 'dish ' + DISH.id));
    windows.push(seen(await move(1), SHOP_HASH, 'restaurant', 'dish ' + DISH.id, 'window', DISH_STATE));
    const crossed = await press(cross);
    windows.push(seen(crossed, SHOP_HASH, 'restaurant', null, 'dish ' + DISH.id));
    windows.push(seen(await move(-1), '#/restaurants', 'restaurants', null, 'row ' + SHOP.id));
    windows.push(seen(await move(1), SHOP_HASH, 'restaurant', null, 'heading'));
    windows.push(seen(await move(1), SHOP_HASH, 'restaurant', 'dish ' + DISH.id, 'window', DISH_STATE));
    await press(cross);
    for (const [rules, data] of [[policies, withoutOther()], [without('menu_items.get'), base()]]) {
      await opening(OTHER);
      windows.push(seen(await move(-1), SHOP_HASH, 'restaurant', null, 'dish ' + OTHER.id));
      await t.loadSeed({ data, policies: rules, request_id: 'web-routes-' + (seeds += 1) });
      const gone = await move(1);
      windows.push(seen(gone, SHOP_HASH, 'restaurant', null, 'menu') && (rules === policies ? !gone.menu.includes(OTHER.id) : gone.menu.includes(OTHER.id)));
      windows.push(seen(await move(-1), '#/restaurants', 'restaurants', null, 'row ' + SHOP.id));
      await load(policies);
      windows.push(seen(await move(1), SHOP_HASH, 'restaurant', null, 'heading'));
    }
    windows.push(seen(await opening(DISH), SHOP_HASH, 'restaurant', 'dish ' + DISH.id, 'window', DISH_STATE) && seen(inApp() ? await renewed() : null, SHOP_HASH, 'restaurant', 'dish ' + DISH.id, 'window', DISH_STATE));

    await visit('#/restaurants');
    await menu('Orders');
    const opened = await press(cart, '.window[open] [data-list=cart]');
    windows.push(seen(opened, '#/orders', 'orders', 'cart', 'window', CART_STATE));
    windows.push(seen(await move(-1), '#/orders', 'orders', null, 'open-cart'));
    windows.push(seen(await move(1), '#/orders', 'orders', 'cart', 'window', CART_STATE));
    const shut = await press(cross);
    windows.push(seen(shut, '#/orders', 'orders', null, 'open-cart'));
    windows.push(seen(await move(-1), '#/restaurants', 'restaurants', null, 'heading'));
    windows.push(seen(await move(1), '#/orders', 'orders', null, 'heading'));
    windows.push(seen(await move(1), '#/orders', 'orders', 'cart', 'window', CART_STATE));
    const PAYING = { back: 'orders', restaurantId: null, orderId: null }, paying = await press(page.locator('[data-action=go-to-checkout]'), '[data-view=checkout]');
    windows.push(seen(paying, '#/checkout', 'checkout', null, 'heading', PAYING));
    windows.push(seen(await move(-1), '#/orders', 'orders', null, 'heading'));
    windows.push(seen(await move(1), '#/checkout', 'checkout', null, 'heading', PAYING));
    windows.push(seen(await press(page.locator('[data-action=cart-row]'), '.window[open] [data-list=cart]'), '#/checkout', 'checkout', 'cart', 'window', { ...PAYING, ...CART_STATE }));
    windows.push(seen(await move(-1), '#/checkout', 'checkout', null, 'cart-row', PAYING));
    windows.push(seen(await move(1), '#/checkout', 'checkout', 'cart', 'window', { ...PAYING, ...CART_STATE }) && seen(inApp() ? await renewed() : null, '#/checkout', 'checkout', 'cart', 'window', { ...PAYING, ...CART_STATE }));
    await reopen();
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await load(policies);
  await frames();
  check('At both widths, opening the dish window or the cart adds one history entry with only the window and the dish ID, and keeps the address; Back closes it and stays on the page with focus on its opener, Forward and a reload open it again, a dish no longer on the menu or no longer readable stays closed, and closing it or going on to Checkout leaves no entry that only closes it',
    windows.length === 58 && windows.every(Boolean));

  const lists = [], box = page.locator('.toolbar input[type=search]'), ACTIVE = fixture.orders.filter(order => ['submitted', 'preparing', 'picked_up'].includes(order.status)).map(order => order.id);
  const listing = async () => {
    const shown = await view();
    return { ...shown, rows: await page.locator('[data-list=orders] [data-order-id]').evaluateAll(rows => rows.map(row => row.dataset.orderId)), groups: await page.locator('[data-list=orders] h3.group').allTextContents(), home: await page.locator('[data-home]').count() };
  };
  const typing = async text => { await quiet(); await box.fill(text); await settle(); };
  const listOf = (got, hash, name, text) => !!got && got.hash === hash && got.page === name && got.controls[0] === text;
  const everything = got => listOf(got, '#/orders', 'orders', '') && got.rows.length === fixture.orders.length && got.groups[0] === 'Active' && same(got.rows.slice(0, ACTIVE.length), ACTIVE);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await load(policies);
    const home = await visit('#/restaurants');
    await visit(SHOP_HASH);
    await typing('noodle');
    const noodle = await listing();
    await menu('Orders');
    const orders = await listing(), back = await travel(-1), ahead = back ? await travel(1) : null;
    lists.push(listOf(noodle, '#/restaurants?q=noodle', 'restaurants', 'noodle') && noodle.text.includes(PLACE.name) && noodle.home === 0, everything(orders), listOf(back, '#/restaurants?q=noodle', 'restaurants', 'noodle') && back.text === noodle.text, everything(ahead ? await listing() : null));
    await typing('basil');
    const basil = await listing();
    await menu('Restaurants');
    const shops = await listing(), behind = await travel(-1);
    lists.push(listOf(basil, '#/orders?q=basil', 'orders', 'basil') && basil.rows.length > 0 && basil.rows.length < fixture.orders.length, listOf(shops, '#/restaurants', 'restaurants', '') && shops.home === 1 && shops.text === home.text, listOf(behind, '#/orders?q=basil', 'orders', 'basil') && same((await listing()).rows, basil.rows));
    if (width > 760) {
      await page.locator('footer [data-footer=restaurants]').click();
      await settle();
      const footed = await listing();
      await typing('noodle');
      await page.locator('footer [data-footer=orders]').click();
      await settle();
      lists.push(listOf(footed, '#/restaurants', 'restaurants', '') && footed.text === home.text, everything(await listing()));
    }
    await visit(SHOP_HASH);
    await menu('Orders');
    await typing('basil');
    const record = await travel(-1);
    let all = null;
    if (record && await page.locator('[data-action=all-restaurants]').count() === 1) { await page.locator('[data-action=all-restaurants]').click(); await settle(); all = await listing(); }
    lists.push(listOf(record, SHOP_HASH, 'restaurant', '') && listOf(all, '#/restaurants', 'restaurants', '') && all.text === home.text);
    await reopen();
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await frames();
  check('At both widths, each list keeps its own search in its own route: after a search typed on a restaurant page, the menu opens Orders with an empty search box and every order, those in progress first; a search on Orders doesn’t follow to Restaurants, the footer or a restaurant page; Back and Forward bring back each list’s own search',
    lists.length === 18 && lists.every(Boolean));

  const unknown = [];
  for (const [hash, name, heading, sentence, way, list] of [
    ['#/orders/o-999', 'order', 'Order unavailable', ORDER_GONE, 'all-orders', '#/orders'],
    ['#/orders/o-10%3Cb%3E', 'order', 'Order unavailable', ORDER_GONE, 'all-orders', '#/orders'],
    ['#/restaurants/r-999', 'restaurant', 'Restaurant unavailable', SHOP_GONE, 'all-restaurants', '#/restaurants'],
    ['#/restaurants/..', 'restaurant', 'Restaurant unavailable', SHOP_GONE, 'all-restaurants', '#/restaurants']
  ]) {
    const first = await visit(hash), second = await reload();
    const shown = [first, second].every(got => got.hash === hash && got.page === name && got.heading === heading && got.text.includes(sentence) && nothingOf(got));
    let back = false;
    if (await page.locator('[data-action=' + way + ']').count() === 1) {
      await page.locator('[data-action=' + way + ']').click();
      await settle();
      const after = await view();
      back = after.hash === list && after.page === (name === 'order' ? 'orders' : 'restaurants') && after.focus === 'heading';
    }
    unknown.push(shown && back);
  }
  const stray = await visit('#/nowhere');
  unknown.push(same([stray.hash, stray.page, stray.heading], ['#/restaurants', 'restaurants', 'Restaurants']));
  const example = await visit('#example');
  unknown.push(same([example.path, example.search, example.hash, example.page, example.heading, example.current], ['/', '', '#/restaurants', 'restaurants', 'Restaurants', 'restaurants']) && example.text.includes(SHOP.name));
  check('A route to an unknown or malformed order or restaurant shows a neutral page with a way back to its list and nothing of any record, also after a reload; an unknown route, and #example, the entry that the runtime requires, show Home at #/restaurants', unknown.length === 6 && unknown.every(Boolean));

  const ended = [];
  for (const [hash, name, rules, heading, sentence, away, ready] of [
    ['#/orders/' + ORDER.id, 'order', without('orders.list', 'orders.get'), 'Order unavailable', NO_HISTORY, 'Account', 'article[data-order="' + ORDER.id + '"]'],
    ['#/restaurants/' + SHOP.id, 'restaurant', without('restaurants.get'), 'Restaurant unavailable', NO_DETAILS, 'Orders', 'article[data-restaurant="' + SHOP.id + '"]']
  ]) {
    await load(policies);
    const before = await visit(hash);
    const recorded = await page.locator(ready).count() === 1;
    await menu(away);
    await load(rules);
    const gone = await travel(-1), next = gone ? await travel(1) : null, again = next ? await travel(-1) : null, reloaded = again ? await reload() : null;
    await reopen();
    const neutral = got => !!got && got.hash === hash && got.page === name && got.heading === heading && got.text.includes(sentence) && nothingOf(got);
    await load(policies);
    const restored = inApp() ? await reload() : null;
    ended.push(recorded && before.record !== null && neutral(gone) && !!next && next.page !== name && neutral(again) && neutral(reloaded) && !!restored && restored.hash === hash && restored.record === before.record);
  }
  for (const [hash, ready, rules, label, list, name] of [
    ['#/restaurants/' + SHOP.id, 'article[data-restaurant="' + SHOP.id + '"]', without('restaurants.get'), 'Back to restaurants', '#/restaurants', 'restaurants'],
    ['#/orders/' + ORDER.id, 'article[data-order="' + ORDER.id + '"]', without('orders.list', 'orders.get'), 'Back to orders', '#/orders', 'orders']
  ]) {
    await load(policies);
    await visit(hash);
    await page.locator(ready).waitFor();
    await cart.click();
    await page.locator('[data-action=go-to-checkout]').click();
    await page.locator('[data-view=checkout]').waitFor();
    await settle();
    await load(rules);
    const atCheckout = await reload();
    await leave.click();
    await settle();
    const went = await view();
    ended.push(atCheckout.page === 'checkout' && atCheckout.back === label && went.hash === list && went.page === name);
  }
  await load(policies);
  check('When access to an order or a restaurant ends, Back, Forward and a reload of its route show a neutral page with nothing of the record, the record returns with access, and Checkout’s way back then opens the list, not the record', ended.length === 4 && ended.every(Boolean));

  const states = [], search = page.locator('.toolbar input[type=search]');
  const listed = async () => { const shown = await view(); return [shown.hash, shown.page, shown.text, shown.controls]; };
  const returns = async (open, ready) => {
    const first = await listed();
    await quiet();
    await open();
    await page.locator(ready).waitFor();
    await settle();
    const back = await travel(-1), backed = back ? [back.hash, back.page, back.text, back.controls] : null;
    const reloaded = await reload(), again = [reloaded.hash, reloaded.page, reloaded.text, reloaded.controls];
    const visited = await visit(first[0]), direct = [visited.hash, visited.page, visited.text, visited.controls];
    return { first, same: same(backed, first) && same(again, first) && same(direct, first) };
  };
  await visit('#/restaurants');
  await page.locator('[data-cuisine=thai]').click();
  await settle();
  await page.locator('[data-field=sort]').selectOption('rating');
  await settle();
  await page.locator('[data-open-now]').click();
  await settle();
  const shops = await returns(() => page.locator('[data-restaurant-id="' + SHOP.id + '"]').click(), 'article[data-restaurant="' + SHOP.id + '"]');
  states.push(shops.same && shops.first[0] === '#/restaurants?cuisine=thai&open=1&sort=rating' && same(shops.first[3].slice(1, 4), ['thai', 'true', 'rating']));
  await visit('#/restaurants');
  await search.fill('green curry');
  await settle();
  const found = await returns(() => page.locator('[data-restaurant-id="' + SHOP.id + '"]').click(), 'article[data-restaurant="' + SHOP.id + '"]');
  states.push(found.same && found.first[0] === '#/restaurants?q=green+curry' && found.first[3][0] === 'green curry');
  await visit('#/restaurants');
  await search.fill('green curry');
  await settle();
  await page.locator('[data-restaurant-id="' + SHOP.id + '"]').click();
  await page.locator('article[data-restaurant="' + SHOP.id + '"]').waitFor();
  await settle();
  const fromList = await view(), fromListAgain = await reload();
  let toSearch = null;
  if (await page.locator('[data-action=all-restaurants]').count() === 1) { await page.locator('[data-action=all-restaurants]').click(); await settle(); toSearch = await view(); }
  states.push(fromList.hash === '#/restaurants/' + SHOP.id + '?q=green+curry' && same(page_(fromListAgain), page_(fromList)) && fromListAgain.controls[0] === 'green curry' && !!toSearch && toSearch.hash === '#/restaurants?q=green+curry' && toSearch.controls[0] === 'green curry' && same(toSearch.text, found.first[2]));
  await visit('#/restaurants');
  await menu('Orders');
  await page.locator('[data-filter=status]').selectOption('delivered');
  await settle();
  await page.locator('[data-filter=placed]').selectOption('30d');
  await settle();
  await search.fill(PLACE.name);
  await settle();
  const orders = await returns(() => page.locator('[data-list=orders] [data-order-id="' + ORDER.id + '"]').click(), 'article[data-order="' + ORDER.id + '"]');
  states.push(orders.same && orders.first[0] === '#/orders?' + new URLSearchParams({ q: PLACE.name, status: 'delivered', placed: '30d' }) && orders.first[2].includes(PLACE.name) && same(orders.first[3].slice(4, 6), ['delivered', '30d']));
  await visit(orders.first[0]);
  await page.locator('[data-list=orders] [data-order-id="' + ORDER.id + '"]').click();
  await page.locator('article[data-order="' + ORDER.id + '"]').waitFor();
  await settle();
  const orderFrom = await view(), orderAgain = await reload();
  let toOrders = null;
  if (await page.locator('[data-action=all-orders]').count() === 1) { await page.locator('[data-action=all-orders]').click(); await settle(); toOrders = await view(); }
  states.push(orderFrom.hash === '#/orders/' + ORDER.id + orders.first[0].slice('#/orders'.length) && same(page_(orderAgain), page_(orderFrom)) && orderAgain.controls[0] === PLACE.name && !!toOrders && same([toOrders.hash, toOrders.text, toOrders.controls], [orders.first[0], orders.first[2], orders.first[3]]));
  for (const [hash, clean] of [['#/restaurants?cuisine=pizza&open=yes&sort=price&q=&zzz=1', '#/restaurants'], ['#/orders?status=lost&placed=forever&q=', '#/orders'], ['#/restaurants/' + SHOP.id + '?cuisine=pizza&open=yes&zzz=1', '#/restaurants/' + SHOP.id]]) {
    const shown = await visit(hash), calm = await page.locator('#status').textContent() === 'All changes saved' && !(await page.locator('#status').getAttribute('data-error'));
    const behind = await travel(-1);
    await reopen();
    states.push(shown.hash === clean && calm && behind === null);
  }
  await visit('#/restaurants');
  await page.locator('[data-field=search-address]').selectOption('a-2');
  await settle();
  const office = await returns(() => page.locator('[data-restaurant-id=r-6]').click(), 'article[data-restaurant=r-6]');
  states.push(office.same && office.first[0] === '#/restaurants?address=a-2' && office.first[3][6] === 'a-2' && office.first[2].includes(byId(fixture.restaurants, 'r-6').name));
  let saffronKept = false;
  if (await page.locator('[data-restaurant-id=r-6]').count() === 1) {
    await page.locator('[data-restaurant-id=r-6]').click();
    await page.locator('article[data-restaurant=r-6]').waitFor();
    await settle();
    const saffron = await view(), saffronAgain = await reload(), saffronVisit = await visit(saffron.hash);
    saffronKept = saffron.hash === '#/restaurants/r-6?address=a-2' && saffron.controls[6] === 'a-2' && saffron.text.includes('Deliver to Office') && same(page_(saffronAgain), page_(saffron)) && same(page_(saffronVisit), page_(saffron));
  }
  states.push(saffronKept);
  await visit('#/restaurants');
  const counts = [];
  const counter = () => counts.push(1);
  page.on('load', counter);
  for (const text of ['curry & rice=1?#x', 'access=1']) {
    await search.fill(text);
    await settle();
    const at = await page.evaluate(() => location.hash);
    states.push(at.startsWith('#/restaurants?') && same([...new URLSearchParams(at.slice(at.indexOf('?') + 1))], [['q', text]]) && await search.inputValue() === text);
  }
  page.off('load', counter);
  await search.fill('');
  await settle();
  states.push(counts.length === 0);
  check('Restaurants and Orders keep their search text, filters and sort, and Restaurants and a restaurant the delivery address, in the address: Back, a reload and a direct visit return the same list, controls and rows; invalid values fall back to the defaults without an error or a history entry, and the search part holds only the text typed; a restaurant or an order opened from a list keeps that list’s query, so a reload keeps it and its way back returns to the same list',
    states.length === 13 && states.every(Boolean));

  await visit('#/orders');
  const loads = [];
  const counted = () => loads.push(1);
  page.on('load', counted);
  await page.evaluate(secret => { globalThis.__sameDocument = true; location.hash = '#access=' + secret; }, token);
  await page.waitForFunction(() => !globalThis.__sameDocument && /^#\/[a-z]/.test(location.hash) && document.querySelector('#app')?.getAttribute('aria-busy') === 'false', null, { timeout: 8000 }).catch(() => null);
  page.off('load', counted);
  let reused = null;
  if (inApp() && await page.locator('#app').count()) { await settle(); await icon(); reused = { view: await view(), stored: await stored(token), state: await page.evaluate(() => !globalThis.__sameDocument) }; }
  check('A new access link opened in the same tab reloads the page once so the client uses it, then shows Home at its route, and leaves no trace of the token',
    !!reused && reused.state && loads.length === 1 && same([reused.view.path, reused.view.search, reused.view.hash, reused.view.page], ['/', '', '#/restaurants', 'restaurants']) && !reused.stored && await page.locator('#status').textContent() === 'All changes saved');

  const mixed = [];
  await quiet();
  await page.goto('about:blank');
  await page.goto(t.host.url + '/#/orders/' + ORDER.id + '&access=' + token);
  await loaded();
  mixed.push(same([(await view()).hash, (await view()).page], ['#/restaurants', 'restaurants']) && !await stored(token));
  await menu('Orders');
  const reloads = [];
  const reloaded = () => reloads.push(1);
  page.on('load', reloaded);
  await page.evaluate(([id, secret]) => { globalThis.__sameDocument = true; location.hash = '#/orders/' + id + '&access=' + secret; }, [ORDER.id, token]);
  await page.waitForFunction(() => !globalThis.__sameDocument && /^#\/[a-z]/.test(location.hash) && document.querySelector('#app')?.getAttribute('aria-busy') === 'false', null, { timeout: 8000 }).catch(() => null);
  page.off('load', reloaded);
  if (inApp() && await page.locator('#app').count()) await settle();
  const swapped = await view();
  mixed.push(reloads.length === 1 && same([swapped.hash, swapped.page], ['#/restaurants', 'restaurants']) && !await stored(token));
  const behindToken = await travel(-1);
  mixed.push(!!behindToken && same([behindToken.hash, behindToken.page], ['#/orders', 'orders']) && !await stored(token));
  const aheadToken = await travel(1);
  mixed.push(!!aheadToken && aheadToken.hash === '#/restaurants' && !await stored(token));
  await reopen();
  const againToken = await reload();
  mixed.push(againToken.hash === '#/restaurants' && !await stored(token));
  await page.evaluate(secret => { location.hash = '#/orders/access=' + secret; }, token);
  await page.waitForFunction(() => location.hash === '#/restaurants').catch(() => null);
  await settle();
  mixed.push((await view()).page === 'restaurants' && !await stored(token));
  for (const form of ['#/orders/' + ORDER.id + '?access=', '#/restaurants?access=']) {
    await quiet();
    await page.goto('about:blank');
    await page.goto(t.host.url + '/' + form + token);
    await loaded();
    mixed.push((await view()).hash === '#/restaurants' && !await stored(token));
  }
  await reopen();
  const stranger = await page.context().browser().newContext();
  try {
    for (const form of ['#/orders/' + ORDER.id + '?access=', '#/restaurants?access=']) {
      const tab = await stranger.newPage();
      await tab.goto(t.host.url + '/' + form + token);
      await tab.waitForFunction(() => document.getElementById('status')?.dataset.error === 'true', null, { timeout: 8000 }).catch(() => null);
      mixed.push(!await stored(token, tab) && await tab.evaluate(() => location.hash) === '');
      await tab.evaluate(([id, secret]) => { location.hash = '#/orders/' + id + '?access=' + secret; }, [ORDER.id, token]);
      await tab.waitForFunction(() => !location.hash.includes('access'), null, { timeout: 8000 }).catch(() => null);
      mixed.push(!await stored(token, tab));
      await tab.close();
    }
  } finally { await stranger.close(); }
  check('A link with a route and the token never routes on the token or leaves any part of it in the address, the history entry, storage or the page, also after Back, Forward and a reload, and also on a fresh start with or without a session',
    mixed.length === 12 && mixed.every(Boolean));

  const refresh = page.getByRole('button', { name: 'Refresh', exact: true }), busy = [];
  const quantity = async () => (await t.data()).cart.lines.reduce((n, line) => n + line.quantity, 0);
  await load(policies);
  await visit('#/restaurants');
  await menu('Orders');
  await page.locator('[data-order-id="' + ORDER.id + '"]').click();
  await page.locator('article[data-order="' + ORDER.id + '"]').waitFor();
  await settle();
  const addresses = [], noted = frame => { if (frame === page.mainFrame()) addresses.push(new URL(frame.url()).hash); };
  const reading = await t.holdAfterReply(call => call.name === 'plateway.account.get');
  await refresh.click();
  await reading.arrived;
  page.on('framenavigated', noted);
  await page.goBack();
  await reading.release();
  await settle();
  page.off('framenavigated', noted);
  const duringRefresh = await view(), afterRefresh = await travel(1);
  busy.push(addresses.length > 0 && addresses.every(hash => hash === '#/orders') && same([duringRefresh.hash, duringRefresh.page], ['#/orders', 'orders']) && !!afterRefresh && same([afterRefresh.hash, afterRefresh.page, afterRefresh.record], ['#/orders/' + ORDER.id, 'order', ORDER.id]));
  for (const wait of ['write', 'refresh after the write']) {
    await visit('#/restaurants');
    await menu('Restaurants');
    await page.locator('[data-restaurant-id="' + SHOP.id + '"]').click();
    await page.locator('article[data-restaurant="' + SHOP.id + '"]').waitFor();
    await settle();
    await page.locator('[data-item-id="' + DISH.id + '"]').click();
    await page.locator('.window[open] [data-action=add-to-cart]').waitFor();
    await settle();
    const before = await quantity(), writing = await t.holdAfterReply(call => call.name === 'plateway.cart.add_item');
    await page.locator('.window[open] [data-action=add-to-cart]').click();
    await writing.arrived;
    addresses.length = 0;
    if (wait === 'write') { page.on('framenavigated', noted); await page.goBack(); await writing.release(); }
    else { const after = await t.holdAfterReply(call => call.name === 'plateway.account.get'); await writing.release(); await after.arrived; page.on('framenavigated', noted); await page.goBack(); await after.release(); }
    await settle();
    page.off('framenavigated', noted);
    const landed = await view(), ahead = await travel(1);
    const [earlier, name] = wait === 'write' ? [SHOP_HASH, 'restaurant'] : ['#/restaurants', 'restaurants'];
    busy.push(addresses.length > 0 && addresses.every(hash => hash === earlier) && same([landed.hash, landed.page, landed.open], [earlier, name, false]) && await quantity() === before + 1 && !!ahead && same([ahead.hash, ahead.page, ahead.record, ahead.open], [SHOP_HASH, 'restaurant', SHOP.id, wait === 'write']));
  }
  check('Back pressed during a Refresh, a write or the refresh after a write is neither lost nor written over: the page then shows the earlier route, and Forward returns to the page that was busy',
    busy.length === 3 && busy.every(Boolean));

  await load(policies);
  await visit('#/restaurants/' + SHOP.id);
  await cart.click();
  await page.locator('[data-action=go-to-checkout]').click();
  await page.locator('[data-view=checkout]').waitFor();
  await settle();
  await page.locator('[data-action=preview]').click();
  await page.locator('[data-action=place-order]').waitFor();
  await settle();
  const placedBefore = (await t.data()).orders.length, placing = await t.holdAfterReply(call => call.name === 'plateway.orders.place');
  await page.locator('[data-action=place-order]').click();
  await placing.arrived;
  await page.evaluate(() => { globalThis.__said = []; });
  await page.goBack();
  await placing.release();
  await settle();
  await frames();
  const placedView = await view(), placedOrders = (await t.data()).orders;
  const placedText = 'Your order from ' + SHOP.name + ' was placed.', placedSaid = (await page.evaluate(() => globalThis.__said)).filter(([, , text]) => String(text).includes(placedText));
  check('Back pressed during Place order lands on the earlier route with the order’s confirmation shown and announced once',
    placedOrders.length === placedBefore + 1 && same([placedView.hash, placedView.page], ['#/restaurants/' + SHOP.id, 'restaurant']) && same(await page.locator('[data-flash]').allTextContents(), [placedText]) && placedSaid.length === 1 && placedOrders.at(-1).restaurant_id === SHOP.id);


  const induced = mark => { for (let i = failed.length - 1; i >= mark; i -= 1) if (failed[i].startsWith('failed /api/call ')) failed.splice(i, 1); };
  const snapshotSeed = async rules => { const now = await t.snapshot(); await t.loadSeed({ data: now.data, policies: rules, virtual_now: now.virtual_now, request_id: 'web-routes-' + (seeds += 1) }); };
  const whole = () => page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  t.allowConsole(/net::ERR_FAILED|net::ERR_ABORTED/);
  const ACTIVE_ORDER = byId(fixture.orders, 'o-11'), ACTIVE_CARD = byId(fixture.cards, ACTIVE_ORDER.card_id), ACTIVE_SHOP = byId(fixture.restaurants, ACTIVE_ORDER.restaurant_id), hidden = [];
  for (const lost of [false, true]) {
    await load(policies);
    await visit('#/orders/' + ACTIVE_ORDER.id);
    await page.locator('[data-action=cancel-order]').click();
    await page.locator('[data-action=confirm-cancel]').waitFor();
    await settle();
    const refund = money(Number(await page.locator('[data-refund]').getAttribute('data-refund'))), mark = failed.length;
    if (lost) await t.dropAfterCommit(call => call.name === 'plateway.orders.cancel.confirm');
    await page.locator('[data-action=confirm-cancel]').click();
    await page.locator(lost ? 'main .banner' : 'main [data-flash]').waitFor();
    await settle();
    if (lost) { await t.release(); induced(mark); }
    const told = await whole();
    await snapshotSeed(without('orders.list', 'orders.get'));
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await settle();
    const after = await whole(), secrets = [ACTIVE_ORDER.id, ACTIVE_SHOP.name, money(ACTIVE_ORDER.total_cents), refund, ACTIVE_CARD.last4];
    hidden.push(told.includes(ACTIVE_SHOP.name) && (lost || told.includes(refund) && told.includes(ACTIVE_CARD.last4)), after.includes('Order unavailable') && !secrets.some(text => after.includes(text)),
      !lost || after.includes('Waiting for Plateway') && after.includes('change one of your orders'));
    if (await page.locator('[data-action=dismiss-unknown]').count()) { await page.locator('[data-action=dismiss-unknown]').click(); await settle(); }
  }
  await load(policies);
  check('After an order is cancelled, or its cancellation is left unconfirmed, and access to order history then ends, Refresh leaves nothing of that order anywhere on the page: no confirmation, alert or banner shows its number, restaurant, amounts or card', hidden.length === 6 && hidden.every(Boolean));

  const listedOnly = without('orders.get'), refreshButton = page.getByRole('button', { name: 'Refresh', exact: true });
  const feedback = () => page.evaluate(() => [...document.querySelectorAll('.banner, .notices, [role=alert], [role=status], .live')].map(node => node.innerText).join(' ').replace(/\s+/g, ' '));
  const spoken = async () => [await whole(), await feedback(), (await page.evaluate(() => globalThis.__said)).map(([, , text]) => text).join(' ')];
  const refreshedView = async () => { await page.evaluate(() => { globalThis.__said = []; }); await refreshButton.click(); await settle(); return spoken(); };
  const reloadedView = async () => { await quiet(); await page.reload(); await loaded(); return spoken(); };
  const quietAbout = (secrets, names) => ([all, notes, said]) => !secrets.some(text => all.includes(text) || said.includes(text)) && !names.some(text => notes.includes(text) || said.includes(text));
  const withheld = [];
  await load(policies);
  await visit('#/orders/' + ACTIVE_ORDER.id);
  await page.locator('[data-action=cancel-order]').click();
  await page.locator('[data-action=confirm-cancel]').waitFor();
  await settle();
  const refunded = money(Number(await page.locator('[data-refund]').getAttribute('data-refund')));
  await page.locator('[data-action=confirm-cancel]').click();
  await page.locator('main [data-flash]').waitFor();
  await settle();
  const confirmed = await whole();
  await snapshotSeed(listedOnly);
  const cancelSecrets = [refunded, ACTIVE_CARD.last4, ...ACTIVE_ORDER.lines.map(line => line.name)], cancelNames = [ACTIVE_SHOP.name];
  for (const shown of [await refreshedView(), await reloadedView()]) withheld.push(shown[0].includes('Order details are not allowed by the current policy.') && quietAbout(cancelSecrets, cancelNames)(shown));
  withheld.push(confirmed.includes(ACTIVE_SHOP.name) && confirmed.includes(refunded) && confirmed.includes(ACTIVE_CARD.last4));
  await t.loadSeed({ data: { ...base(), cart: { restaurant_id: null, lines: [] } }, policies, request_id: 'web-routes-' + (seeds += 1) });
  await visit('#/orders/' + ORDER.id);
  await page.locator('article[data-order="' + ORDER.id + '"] [data-action=reorder]').waitFor();
  await settle();
  const reorderMark = failed.length, firstLabel = 'add ' + ORDER.lines[0].name + ' from your ' + PLACE.name + ' order';
  await t.dropAfterCommit(call => call.name === 'plateway.cart.add_item');
  await page.locator('[data-action=reorder]').click();
  await page.locator('main .banner').waitFor();
  await settle();
  await t.release();
  induced(reorderMark);
  const waited = await page.locator('main .banner').innerText(), reopened = await reloadedView(), keptPending = await page.evaluate(() => JSON.parse(sessionStorage.getItem('plateway-pending')));
  withheld.push(waited.includes(firstLabel), reopened[1].includes(firstLabel) && keptPending?.record === ORDER.id);
  await snapshotSeed(listedOnly);
  const reorderSecrets = ORDER.lines.map(line => line.name), reorderNames = [PLACE.name], neutral = 'Plateway did not confirm the request to change your cart';
  for (const shown of [await refreshedView(), await reloadedView()]) withheld.push(shown[0].includes(neutral) && shown[0].includes('Order details are not allowed by the current policy.') && quietAbout(reorderSecrets, reorderNames)(shown));
  if (await page.locator('[data-action=dismiss-unknown]').count()) { await page.locator('[data-action=dismiss-unknown]').click(); await settle(); }
  await load(policies);
  check('When order details stop being readable while the order is still listed, Refresh and a reload show no confirmation, banner, message or announcement that names the order’s restaurant, dishes, refund or card; a cart change from Reorder that is still unanswered keeps its order across a reload and then says only that it changes your cart', withheld.length === 7 && withheld.every(Boolean));

  const formAt = () => page.evaluate(() => ({ hash: location.hash, state: history.state, page: document.querySelector('.frame').dataset.page, form: document.querySelector('[data-form]')?.dataset.form ?? null,
    focus: document.activeElement.dataset.action ?? (document.activeElement.matches('[data-page-heading]') ? 'heading' : document.activeElement.localName) }));
  const formSeen = (got, hash, form, focus = null) => !!got && same([got.hash, got.page, got.form, got.state], [hash, 'order', form, form ? { form } : null]) && (!focus || got.focus === focus);
  const formed = [], closedForms = [], RATED = 'This order has already been rated.', REPORTED = 'No items on this order are left to report.', NOT_CANCELLABLE = 'This order can no longer be cancelled.';
  const closedNote = async (note, ready) => {
    const got = await formAt();
    return formSeen(got, got.hash, null) && await page.locator('[data-form-closed]').count() === 1 && await page.locator('[data-form-closed]').innerText() === note && await page.locator('[data-action=' + ready + ']').count() === 0;
  };
  const once = (said, note) => said.filter(([, , text]) => String(text).includes(note)).length === 1;
  const forward = async (note, ready) => {
    await quiet();
    await page.evaluate(() => { globalThis.__said = []; });
    await page.goForward();
    await settle();
    await page.waitForFunction(() => history.state === null, null, { timeout: 3000 }).catch(() => null);
    await settle();
    return await closedNote(note, ready) && once(await page.evaluate(() => globalThis.__said), note);
  };
  const otherCall = async (name, args) => { const r = await t.host.client.call(name, { ...args, expected_version: await t.version(), request_id: 'web-routes-other-' + (seeds += 1) }); if (r.status !== 'committed') throw Error(name + ' ' + r.status); };
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await load(policies);
    const clock = Date.parse((await t.snapshot()).virtual_now), at = minutes => toIso(clock + minutes * 60000, fixture.time_zone);
    await t.event({ event_id: 'web-routes-forms-pickup-' + width, at: at(2), operation: 'order.picked_up', payload: { order_id: 'o-11' } });
    await t.event({ event_id: 'web-routes-forms-delivered-' + width, at: at(20), operation: 'order.delivered', payload: { order_id: 'o-11' } });
    await visit('#/orders');
    for (const [id, opener, kind, ready, close] of [['o-12', 'cancel-order', 'cancel', 'confirm-cancel', 'keep-order'], ['o-11', 'report-issue', 'report', 'send-report', 'close-report'], ['o-11', 'rate-order', 'rate', 'send-rating', 'close-rating']]) {
      const hash = '#/orders/' + id, steps = [];
      try {
        await menu('Orders');
        await page.locator('[data-list=orders] [data-order-id="' + id + '"]').click();
        await page.locator('article[data-order="' + id + '"] [data-action=' + opener + ']').waitFor();
        await settle();
        await page.locator('[data-action=' + opener + ']').click();
        await page.locator('[data-action=' + ready + ']').waitFor();
        await settle();
        steps.push(formSeen(await formAt(), hash, kind));
        await quiet();
        await page.goBack();
        await settle();
        steps.push(formSeen(await formAt(), hash, null, opener));
        await page.goForward();
        await page.locator('[data-action=' + ready + ']').waitFor();
        await settle();
        steps.push(formSeen(await formAt(), hash, kind));
        await quiet();
        await page.reload();
        await loaded();
        await page.locator('[data-action=' + ready + ']').waitFor();
        steps.push(formSeen(await formAt(), hash, kind));
        await page.locator('[data-action=' + close + ']').click();
        await settle();
        await page.waitForFunction(() => history.state === null, null, { timeout: 3000 }).catch(() => null);
        await settle();
        steps.push(formSeen(await formAt(), hash, null, opener));
        await quiet();
        await page.goBack();
        await settle();
        const behind = await formAt();
        steps.push(behind.hash === '#/orders' && behind.page === 'orders');
      } catch { steps.push(false); }
      formed.push(steps.length === 6 && steps.every(Boolean));
    }
    let rated = false;
    try {
      await page.locator('[data-list=orders] [data-order-id="o-11"]').click();
      await page.locator('[data-action=rate-order]').click();
      await page.locator('[data-action=send-rating]').waitFor();
      await settle();
      await page.locator('[data-stars="5"]').check();
      await page.locator('[data-action=send-rating]').click();
      await page.locator('main [data-flash]').waitFor();
      await settle();
      await page.waitForFunction(() => history.state === null, null, { timeout: 3000 }).catch(() => null);
      rated = formSeen(await formAt(), '#/orders/o-11', null);
    } catch { rated = false; }
    formed.push(rated);
    try {
      closedForms.push(rated && await forward(RATED, 'send-rating'));
      await page.locator('[data-action=report-issue]').click();
      await page.locator('[data-action=send-report]').waitFor();
      await settle();
      for (const box of await page.locator('[data-report-line]').all()) await box.check();
      await page.locator('[data-action=send-report]').click();
      await page.locator('main [data-flash]').waitFor();
      await settle();
      await page.waitForFunction(() => history.state === null, null, { timeout: 3000 }).catch(() => null);
      closedForms.push(formSeen(await formAt(), '#/orders/o-11', null) && await forward(REPORTED, 'send-report'));
    } catch { closedForms.push(false); }
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await load(policies);
  check('At both widths, Cancel order, Report a problem and Rate order each add one history entry that holds only the form, with the same address; Back closes the form and stays on the order with focus on its button, Forward and a reload open it again, and closing or sending it leaves no entry that only closes it', formed.length === 8 && formed.every(Boolean));

  const delivered = async id => {
    const clock = Date.parse((await t.snapshot()).virtual_now), at = minutes => toIso(clock + minutes * 60000, fixture.time_zone);
    await t.event({ event_id: 'web-routes-close-pickup-' + (seeds += 1), at: at(2), operation: 'order.picked_up', payload: { order_id: id } });
    await t.event({ event_id: 'web-routes-close-delivered-' + (seeds += 1), at: at(20), operation: 'order.delivered', payload: { order_id: id } });
  };
  const openForm = async (opener, ready) => { await page.locator('[data-action=' + opener + ']').click(); await page.locator('[data-action=' + ready + ']').waitFor(); await settle(); };
  const refreshed = async (note, ready) => {
    await quiet();
    await page.evaluate(() => { globalThis.__said = []; });
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await settle();
    await page.waitForFunction(() => history.state === null, null, { timeout: 3000 }).catch(() => null);
    await settle();
    return await closedNote(note, ready) && once(await page.evaluate(() => globalThis.__said), note);
  };
  await load(policies);
  await delivered('o-11');
  try {
    await visit('#/orders/o-11');
    await openForm('rate-order', 'send-rating');
    await page.locator('[data-stars="4"]').check();
    await otherCall('plateway.orders.rate', { order_id: 'o-11', stars: 5 });
    closedForms.push(await refreshed(RATED, 'send-rating'));
    await openForm('report-issue', 'send-report');
    await otherCall('plateway.orders.report_issue', { order_id: 'o-11', lines: byId(fixture.orders, 'o-11').lines.map(line => ({ line_id: line.id, kind: 'missing' })) });
    closedForms.push(await refreshed(REPORTED, 'send-report'));
    await visit('#/orders/' + ORDER.id);
    await openForm('rate-order', 'send-rating');
    await otherCall('plateway.orders.rate', { order_id: ORDER.id, stars: 3 });
    await quiet();
    await page.reload();
    await loaded();
    await page.waitForFunction(() => history.state === null, null, { timeout: 3000 }).catch(() => null);
    await settle();
    closedForms.push(await closedNote(RATED, 'send-rating'));
    await visit('#/orders/o-12');
    await openForm('cancel-order', 'confirm-cancel');
    await quiet();
    await page.goBack();
    await settle();
    const quote = await t.host.client.call('plateway.orders.cancel.preview', { order_id: 'o-12' });
    await otherCall('plateway.orders.cancel.confirm', { order_id: 'o-12', token: quote.token });
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await settle();
    closedForms.push(await forward(NOT_CANCELLABLE, 'confirm-cancel'));
  } catch { closedForms.push(false); }
  await load(policies);
  check('A form that the order no longer offers is not restored: Forward after rating, or after reporting every item, Refresh after another client rated or reported every item, a reload after another client rated, and Forward after another client cancelled, each leave no form to send and show once a short note that says why', closedForms.length === 8 && closedForms.every(Boolean));

  const pending = [];
  await visit('#/restaurants/' + SHOP.id);
  await page.locator('[data-item-id="' + DISH.id + '"]').click();
  await page.locator('.window[open] [data-action=add-to-cart]').waitFor();
  await settle();
  const linesBefore = (await t.data()).cart.lines.length, addsBefore = t.sent('plateway.cart.add_item').length, mark = failed.length;
  const writing = await t.holdAfterReply(call => call.name === 'plateway.cart.add_item');
  await page.locator('.window[open] [data-action=add-to-cart]').click();
  const first = await writing.arrived;
  await page.reload();
  await assert.rejects(writing.release(), { name: 'AssertionError', message: /^The page did not get the held reply to / });
  await loaded();
  induced(mark);
  const keptWrite = await page.evaluate(() => JSON.parse(sessionStorage.getItem('plateway-pending')));
  pending.push(first.body.status === 'committed' && (await t.data()).cart.lines.length === linesBefore + 1, (await whole()).includes('Plateway did not confirm the request to add ' + DISH.name + ' (the page was reloaded before Plateway answered)'),
    !!keptWrite && same(Object.keys(keptWrite).sort(), ['args', 'label', 'name', 'record', 'request']) && keptWrite.record === null && same(keptWrite.args, { item_id: DISH.id, option_ids: [], quantity: 1, label: null }) && keptWrite.request.request_id === first.arguments.request_id && same(Object.keys(keptWrite.request).sort(), ['expected_version', 'request_id']));
  if (await page.locator('.window[open] [data-action=add-to-cart]').count()) {
    await page.locator('.window[open] [data-action=add-to-cart]').click();
    await settle();
  }
  pending.push(t.sent('plateway.cart.add_item').length === addsBefore + 1 && (await t.data()).cart.lines.length === linesBefore + 1 && (await whole()).includes('Plateway has not answered the earlier request to add ' + DISH.name + '. Retry or dismiss it first.'));
  if (await page.locator('[data-action=retry-unknown]').count()) {
    await page.locator('[data-action=retry-unknown]').click();
    await page.locator('[data-flash]').first().waitFor();
    await settle();
  }
  const retried = t.sent('plateway.cart.add_item').slice(addsBefore);
  pending.push(retried.length === 2 && same(retried[1].arguments, retried[0].arguments) && (await t.data()).cart.lines.length === linesBefore + 1 && (await whole()).includes('Your earlier request to add ' + DISH.name + ' had already gone through; it was not applied twice.')
    && await page.evaluate(() => sessionStorage.getItem('plateway-pending')) === null);
  check('After a reload while a cart change is unanswered, the change comes back as “Waiting for Plateway” with the same request, kept in session storage as its operation, arguments, request ID and version and the order it came from (none here) only; another change is refused, and Retry sends exactly that request, which takes effect once', pending.length === 5 && pending.every(Boolean));

  const drafted = [], PAD = byId(fixture.dishes, 'mi-1'), BLANK = { item: PAD.id, options: [], quantity: '1', label: '' };
  const draftsKept = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('plateway-drafts')));
  const dishNow = () => page.evaluate(() => { const root = document.querySelector('.window'); return root.open && root.querySelector('[data-dish]') ? { item: root.querySelector('[data-dish]').dataset.dish, options: [...root.querySelectorAll('input:checked')].map(input => input.value).filter(Boolean), quantity: root.querySelector('[data-field=quantity]').value, label: root.querySelector('[data-field=label]').value } : null; });
  const renew = async () => { await quiet(); await page.reload(); await loaded(); await outside(); await settle(); };
  const epochNow = async () => (await t.version()).epoch;
  await load(policies);
  await visit(SHOP_HASH);
  await opening(PAD);
  for (const id of ['op-2', 'op-4', 'op-6']) await page.locator('.window [data-option="' + id + '"]').check();
  await page.locator('.window [data-field=quantity]').selectOption('3');
  await page.locator('.window [data-field=label]').fill('For Sam');
  await renew();
  drafted.push(same(await dishNow(), { item: PAD.id, options: ['op-2', 'op-4', 'op-6'], quantity: '3', label: 'For Sam' }), same(await draftsKept(), { epoch: await epochNow(), dish: { item_id: PAD.id, option_ids: ['op-2', 'op-4', 'op-6'], quantity: 3, label: 'For Sam' } }));
  await page.evaluate(() => { const v = JSON.parse(sessionStorage.getItem('plateway-drafts')); if (v?.dish) { v.dish.option_ids = ['op-2', 'op-999']; sessionStorage.setItem('plateway-drafts', JSON.stringify(v)); } });
  await renew();
  drafted.push(same(await dishNow(), BLANK) && await draftsKept() === null);
  await page.locator('.window [data-field=label]').fill('For Alex');
  const typedLabel = (await draftsKept())?.dish?.label;
  await press(cross);
  drafted.push(typedLabel === 'For Alex' && await dishNow() === null && await draftsKept() === null);
  await opening(PAD);
  await page.locator('.window [data-field=label]').fill('For Sam');
  await t.loadSeed({ data: base(), policies, request_id: 'web-routes-' + (seeds += 1) });
  await renew();
  drafted.push(same(await dishNow(), BLANK) && await draftsKept() === null);
  await page.locator('.window [data-field=label]').fill('For Sam');
  await snapshotSeed(without('menu_items.get'));
  await renew();
  const noWindow = await dishNow() === null && await draftsKept() === null;
  await snapshotSeed(policies);
  await renew();
  drafted.push(noWindow && await dishNow() === null && same(await opening(PAD) && await dishNow(), BLANK));
  await press(cross);

  await delivered('o-11');
  await visit('#/orders/o-11');
  await openForm('report-issue', 'send-report');
  const [firstLine, secondLine] = byId(fixture.orders, 'o-11').lines;
  const reportShown = () => page.evaluate(() => [...document.querySelectorAll('[data-report-line]')].map(box => [box.value, box.checked, document.querySelector('[data-report-kind="' + box.value + '"]').value]));
  const rateShown = () => page.evaluate(() => [document.querySelector('[data-stars]:checked')?.value ?? null, document.querySelector('[data-field=rating-text]')?.value ?? null]);
  await page.locator('[data-report-line="' + firstLine.id + '"]').check();
  await page.locator('[data-report-kind="' + firstLine.id + '"]').selectOption('wrong');
  await renew();
  drafted.push(same(await reportShown(), [[firstLine.id, true, 'wrong'], [secondLine.id, false, 'missing']]), same(await draftsKept(), { epoch: await epochNow(), report: { order_id: 'o-11', lines: [{ line_id: firstLine.id, kind: 'wrong' }] } }));
  await otherCall('plateway.orders.report_issue', { order_id: 'o-11', lines: [{ line_id: firstLine.id, kind: 'missing' }] });
  await renew();
  drafted.push(same(await reportShown(), [[secondLine.id, false, 'missing']]));
  await page.locator('[data-action=close-report]').click();
  await settle();
  await openForm('rate-order', 'send-rating');
  await page.locator('[data-stars="4"]').check();
  await page.locator('[data-field=rating-text]').fill('Arrived hot.');
  await renew();
  drafted.push(same(await rateShown(), ['4', 'Arrived hot.']), same(await draftsKept(), { epoch: await epochNow(), rate: { order_id: 'o-11', stars: 4, text: 'Arrived hot.' } }));
  await snapshotSeed(without('orders.get'));
  await renew();
  const noForm = await page.locator('[data-form]').count() === 0 && await draftsKept() === null;
  await snapshotSeed(policies);
  await renew();
  await openForm('rate-order', 'send-rating');
  drafted.push(noForm && same(await rateShown(), [null, '']));
  await load(policies);
  check('A dish window’s options, quantity and receipt label, a problem report’s chosen items and problems and a rating’s stars and comment survive a reload in the same tab for the same record, kept in session storage as plain values with the record’s ID only; on load they are checked against the current data, and they are dropped when the window or form closes, the data is loaded again or the record can no longer be read', drafted.length === 12 && drafted.every(Boolean));

  const searched = [];
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await load(policies);
    await visit('#/restaurants');
    await menu('Account');
    await page.locator('.toolbar input[type=search]').fill('green curry');
    await settle();
    const typedThere = await view(), behindThere = await travel(-1);
    await reopen();
    searched.push(same([typedThere.hash, typedThere.page, typedThere.controls[0]], ['#/restaurants?q=green+curry', 'restaurants', 'green curry']) && typedThere.text.includes(SHOP.name) && !typedThere.text.includes(fixture.holder.name)
      && !!behindThere && same([behindThere.hash, behindThere.page, behindThere.controls[0]], ['#/account', 'account', '']));
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  check('At both widths, text typed in the search box on Account opens the restaurant results for it at their own route, and Back returns to Account with an empty box', same(searched, [true, true]));

  check('No request in this group failed, the icon included, and the page raised no unhandled error', failed.length === 0 && t.errors.length === 0 && t.unexpectedConsole().length === 0);
}

module.exports = { id: 'routes', steps };
