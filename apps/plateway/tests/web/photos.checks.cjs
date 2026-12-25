'use strict';
const { light, fixture: every, wholeMenu, refreshOf, pick, valueOf, offered, groupsOf, labelText } = require('./shared.cjs');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const appDir = path.resolve(__dirname, '../..');
const read = file => JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
const record = read('gui/photos/PHOTOS.json'), { strips } = record;
const fixture = { ...every, restaurants: every.restaurants.filter(wholeMenu) }, own = new Set([...fixture.restaurants, ...fixture.dishes].map(({ id }) => id));
const [photos, gaps] = [record.photos, record.gaps].map(list => list.filter(({ id }) => own.has(id)));
const policies = read('fixtures/policies.json');

const SCRIPT = '**/app.js';
const UNSAFE = '<img src=x onerror=window.injected=1>';
const wide = length => 'W'.repeat(length);
const PLACES = {
  list: { section: 'Restaurants', rows: '[data-restaurant-id]' },
  menu: { section: 'Restaurants', rows: '[data-item-id]' },
  cart: { section: 'Cart', rows: '.window[open] .record[data-line-id]' },
  order: { section: 'Orders', rows: '[data-order-line]' },
  checkout: { section: 'Cart', rows: '.window[open] .record[data-line-id]' }
};
const FOUR = ['list', 'menu', 'cart', 'order'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keyOf = ({ kind, id }) => kind + ':' + id;
const byId = (records, id) => records.find(record => record.id === id);
const recorded = new Map(photos.map(record => [keyOf(record), record]));
const short = (() => {
  const used = new Set(fixture.orders.flatMap(order => order.lines.map(line => line.item_id))), listed = fixture.dishes.filter(record => record.listed !== false);
  const some = new Set(fixture.restaurants.flatMap(({ id }) => [true, false].flatMap(has => listed.filter(record => record.restaurant_id === id && recorded.has('dish:' + record.id) === has).slice(0, 4))));
  return { ...fixture, dishes: fixture.dishes.filter(record => used.has(record.id) || some.has(record)) };
})();
const photoOf = (kind, { id, name, restaurant_id, cuisines, options = [] }) => {
  const record = recorded.get(kind + ':' + id);
  return record && record.name === name && (kind === 'dish' ? record.restaurant_id === restaurant_id : same(record.cuisines, cuisines)) && !(record.not_with_options || []).some(option => options.some(chosen => chosen.id === option)) ? keyOf(record) : null;
};

const serves = (id, { zone_id }) => byId(fixture.restaurants, id).zones.some(zone => zone.zone_id === zone_id);
const menuOf = id => short.dishes.filter(record => record.restaurant_id === id && record.listed !== false);
const simple = ({ id }) => offered(byId(short.dishes, id)) && groupsOf(byId(short.dishes, id)).every(group => !group.required);
const dishesAt = id => photos.filter(record => record.kind === 'dish' && menuOf(id).some(dish => dish.id === record.id));
const gapsAt = id => menuOf(id).filter(record => !recorded.has('dish:' + record.id));
const onMenu = key => (key.startsWith('dish:') ? byId(fixture.dishes, key.slice(5)).listed !== false : true);

function subjects() {
  const [home] = fixture.addresses;
  const near = photos.filter(record => record.kind === 'restaurant' && serves(record.id, home) && dishesAt(record.id).some(simple));
  const restaurant = near.find(record => record.cuisines.length > 1 && dishesAt(record.id).length > 2);
  const other = near.find(record => record !== restaurant);
  const dish = dishesAt(restaurant.id).find(simple);
  const twin = dishesAt(restaurant.id).find(record => record !== dish);
  const spare = menuOf(restaurant.id).find(record => ![dish.id, twin.id].includes(record.id) && simple(record));
  const orders = fixture.orders.filter(record => record.status === 'delivered' && record.lines.length > 2 && record.lines.every(line => !line.removed && !line.report));
  const cartShop = near.find(record => gapsAt(record.id).some(simple)), openShop = near.find(record => record !== cartShop);
  const mix = orders.find(record => ![cartShop.id, openShop.id].includes(record.restaurant_id) && dishesAt(record.restaurant_id).length > 1 && gapsAt(record.restaurant_id).length > 0);
  return { home, restaurant, other, dish, twin, spare, order: orders[0], cartShop, openShop, mix };
}

async function watch(page) {
  const violations = [];
  await page.exposeFunction('__cspViolation', text => { violations.push('event: ' + text); });
  await page.addInitScript(() => addEventListener('securitypolicyviolation', e => globalThis.__cspViolation(e.effectiveDirective + ' ' + e.blockedURI)));
  page.on('console', message => { if (/content security policy/i.test(message.text())) violations.push('console: ' + message.text()); });
  return violations;
}

const withoutPhoto = (text, { kind, id, restaurant_id }) => {
  const own = kind === 'dish' ? restaurant_id : id, found = text.split('\n').filter(line => line.startsWith('"' + own + '":'));
  assert.equal(found.length, 1, 'app.js has one line for ' + own);
  const [line] = found, rest = kind === 'dish' ? line.replace(new RegExp(' ' + id + ':[^ "]+'), '') : '';
  assert.notEqual(rest, line, 'the line of ' + own + ' names ' + id);
  return text.replace(rest ? line : line + '\n', () => rest);
};
const get = (url, target) => new Promise((resolve, reject) => {
  const { hostname, port } = new URL(url);
  http.get({ hostname, port, path: target, agent: false }, response => {
    const parts = [];
    response.on('data', part => parts.push(part)).on('error', reject).on('end', () => resolve({ status: response.statusCode, type: response.headers['content-type'], body: Buffer.concat(parts) }));
  }).on('error', reject);
});

async function steps(t) {
  const { page, check } = t;
  const { home, restaurant, other, dish, twin, spare, order, cartShop, openShop, mix } = subjects();
  const target = place => place === 'order' ? order.id : restaurant.id;
  const agent = (name, args = {}) => t.host.client.call('plateway.' + name, args);
  const urlOf = key => t.host.url + '/' + recorded.get(key).file;
  const urls = new Map(), requests = [], imageRequests = [];
  let seeds = 0, notFound = 0;

  const violations = await watch(page);
  page.on('request', r => { requests.push(r.url()); if (r.resourceType() === 'image') imageRequests.push(r.url()); });
  await t.instrument();
  await page.addInitScript(() => {
    globalThis.__earlier = new CSSStyleSheet();
    globalThis.__earlier.replaceSync(':root{--earlier-sheet:kept}');
    document.adoptedStyleSheets = [globalThis.__earlier];
    globalThis.__box = node => { const { x, y, width, height } = node.getBoundingClientRect(); return [x, y, width, height]; };
    globalThis.__drawn = [];
    new MutationObserver(changes => {
      for (const node of changes.flatMap(change => [...change.addedNodes])) {
        if (!(node instanceof Element)) continue;
        for (const image of node.matches('img') ? [node] : node.querySelectorAll('img')) {
          globalThis.__drawn.push({ image, row: image.parentElement, id: image.dataset.photoId, loaded: image.naturalWidth > 0, boxes: [image, image.parentElement].map(globalThis.__box) });
        }
      }
    }).observe(document, { childList: true, subtree: true });
  });

  const quiet = where => check(where + ': no CSP violation, page error or unexpected console error', violations.length === 0 && t.errors.length === 0 && t.unexpectedConsole().length === 0 && t.consoleErrors.length === notFound);
  const soon = promise => promise.catch(() => {});
  const requested = () => [...new Set(imageRequests)].sort();
  const drawn = key => page.evaluate(id => globalThis.__drawn.filter(entry => entry.id === id).length, key);
  const photosOnPage = async () => {
    await soon(page.waitForFunction(() => [...document.querySelectorAll('#app img')].every(image => image.dataset.photoReady === 'true'), null, { timeout: 3000 }));
    const shown = await t.photos();
    for (const { id, url } of shown) urls.set(id, new Set([...urls.get(id) ?? [], url]));
    return shown;
  };
  const rows = async selector => {
    const shown = await photosOnPage();
    const proper = ({ id, url, ready }) => ready && shown.some(p => p.id === id && p.url === url && p.decoded && p.sha256 === recorded.get(id)?.sha256);
    const found = await page.locator(selector).evaluateAll(list => list.map(row => ({
      id: row.dataset.restaurantId ?? row.dataset.itemId ?? row.dataset.lineId ?? row.dataset.orderLine,
      title: row.querySelector('.record-title, strong').textContent,
      visible: row.checkVisibility(),
      images: [...row.querySelectorAll('img')].map(image => ({ id: image.dataset.photoId, url: image.currentSrc, ready: image.dataset.photoReady === 'true' }))
    })));
    return found.map(({ id, title, visible, images }) => [id, title.replace(/^\d+ × /, '').replace(/ · [^·]*$/, ''), !visible || images.length > 1 || !images.every(proper) ? 'wrong' : images.length ? images[0].id : null]);
  };
  const truth = {
    list: async (at, address) => (await agent('restaurants.search', { address_id: address.id })).restaurants.map(r => [r.id, r.name, photoOf('restaurant', r)]),
    menu: async at => { const { menu } = await agent('restaurants.get', { restaurant_id: at }); return [...new Set(menu.map(d => d.section))].flatMap(section => menu.filter(d => d.section === section)).map(d => [d.id, d.name, photoOf('dish', { ...d, restaurant_id: at })]); },
    cart: async () => { const cart = await agent('cart.get'); return cart.lines.map(l => [l.id, l.name, photoOf('dish', { id: l.item_id, name: l.name, restaurant_id: cart.restaurant_id, options: l.options })]); },
    order: async at => { const past = (await agent('orders.get', { order_id: at })).order; return past.lines.map(l => [l.id, l.name, photoOf('dish', { id: l.item_id, name: l.name, restaurant_id: past.restaurant_id, options: l.options })]); }
  };

  truth.checkout = truth.cart;

  const cross = page.locator('[data-action=close-window]'), back = page.locator('.toolbar [data-action=go-back]');
  const nav = async name => {
    for (const leave of [cross, back]) if (await leave.isVisible()) await leave.click();
    await (name === 'Cart' ? page.locator('[data-action=open-cart]') : page.locator('nav').getByRole('button', { name: new RegExp('^\\S*\\s*' + name) })).click();
  };
  const redraw = async action => {
    const before = await page.evaluateHandle(() => ['#records', '.detail'].map(part => document.querySelector(part).firstElementChild));
    await action();
    await page.waitForFunction(nodes => nodes.every(node => !node.isConnected), before);
    await t.settled();
    assert.equal(await page.locator('#status').innerText(), 'All changes saved', 'the page was drawn again without an error');
  };
  const refresh = () => redraw(() => refreshOf(page).click());
  const choose = async id => {
    if (await page.locator('article[data-restaurant="' + id + '"]').count()) return;
    await redraw(() => page.locator('[data-restaurant-id="' + id + '"]').click());
    await page.locator('article[data-restaurant="' + id + '"] ' + PLACES.menu.rows).first().waitFor();
  };
  const deliverTo = async address => {
    const select = page.locator('[data-field=search-address]');
    if (await valueOf(select) !== address.id) await redraw(() => pick(select, address.id));
  };
  const visit = async (place, at = target(place), behind = 'Account') => {
    const { section, rows: selector } = PLACES[place];
    if (['cart', 'checkout'].includes(place) && behind) await nav(behind);
    await nav(section);
    if (place === 'checkout') for (const action of ['go-to-checkout', 'cart-row']) await page.locator('[data-action=' + action + ']').click();
    if (place === 'menu') await choose(at);
    if (place === 'order') {
      await page.locator('[data-order-id="' + at + '"]').waitFor();
      if (!await page.locator('article[data-order="' + at + '"]').count()) await redraw(() => page.locator('[data-order-id="' + at + '"]').click());
    }
    await page.locator(selector).first().waitFor();
  };
  const see = async (place, at = target(place), behind = 'Account') => {
    await visit(place, at, behind);
    const seen = await rows(PLACES[place].rows), ids = await page.locator('#app img').evaluateAll(images => images.map(image => image.dataset.photoId));
    return { seen, ids, dishes: ids.filter(id => !id?.startsWith('restaurant:')), exact: seen.length > 0 && same(seen, await truth[place](at, home)) };
  };
  const load = async (data, rules = policies) => {
    await t.loadSeed({ data, policies: rules, request_id: 'web-photos-' + (seeds += 1) });
    await refresh();
  };
  const serve = async change => {
    await nav('Restaurants');
    const before = await (await page.request.get(t.host.url + '/app.js')).text(), body = change(before);
    await page.unroute(SCRIPT);
    if (body !== before) await page.route(SCRIPT, async route => route.fulfill({ response: await route.fetch(), body }));
    await page.reload();
    await page.locator(PLACES.list.rows).first().waitFor();
    await t.idle();
    await page.mouse.move(1, 1);
    return [before, body];
  };

  const dishIn = data => byId(data.dishes, dish.id);
  const shopIn = data => byId(data.restaurants, restaurant.id);
  const base = () => {
    const past = { ...structuredClone(order), restaurant_id: restaurant.id };
    for (const line of past.lines) Object.assign(line, { item_id: dish.id, name: dish.name, options: [] });
    const lines = [{ id: 'ol-cart', item_id: dish.id, option_ids: [], quantity: 1, label: UNSAFE }];
    return { ...structuredClone(short), cart: { restaurant_id: restaurant.id, lines }, orders: [past], notices: [] };
  };
  const changed = change => { const data = base(); change(data); return data; };
  const dishKey = keyOf(dish), shopKey = keyOf(restaurant);
  const everyLine = order.lines.map(() => dishKey), noLine = order.lines.map(() => null);
  const photosAt = (seen, id) => seen.filter(([rowId]) => id === undefined || rowId === id).map(([, , photo]) => photo);

  await t.open(PLACES.list.rows);
  const opened = await photosOnPage(), needed = new Set(await page.locator('#app img').evaluateAll(images => images.map(image => image.dataset.photoId)));
  check('The page decodes only the photos that it shows, and the list has one', opened.length > 0 && needed.size < recorded.size && same(requested(), [...needed].map(urlOf).sort()));
  const moved = () => page.evaluate(() => {
    const first = globalThis.__drawn.filter(({ image, loaded }) => !loaded && image.isConnected);
    return { checked: first.length, moved: first.filter(({ image, row, boxes }) => JSON.stringify([image, row].map(globalThis.__box)) !== JSON.stringify(boxes)).length, empty: first.filter(({ boxes: [[, , width, height]] }) => !(width > 0 && height > 0)).length };
  });
  const listMoved = await moved();
  await choose(restaurant.id);
  await photosOnPage();
  const menuMoved = await moved();
  check('A photo has its size before it loads, and neither the photo nor its row moves when it does', [listMoved, menuMoved].every(x => x.checked > 0 && x.moved === 0 && x.empty === 0));

  const withPhoto = new Set(), without = new Set();
  for (const { id, name } of fixture.restaurants) {
    const address = fixture.addresses.find(a => serves(id, a)), shown = [];
    const see = async selector => { const seen = await rows(selector); shown.push((await photosOnPage()).map(p => p.id)); return seen; };
    await nav('Restaurants');
    await deliverTo(address);
    const list = await see(PLACES.list.rows);
    await choose(id);
    const menu = await see(PLACES.menu.rows);
    const listed = await truth.list(id, address), offered = await truth.menu(id), banner = photoOf('restaurant', (await agent('restaurants.get', { restaurant_id: id })).restaurant);
    const [active] = (await agent('orders.list')).orders.filter(o => ['submitted', 'preparing', 'picked_up'].includes(o.status)).sort((a, b) => Date.parse(a.estimated_delivery_at) - Date.parse(b.estimated_delivery_at));
    const homePhoto = async summary => { const { order: full } = await agent('orders.get', { order_id: summary.id }), [line] = full.lines.filter(entry => !entry.removed); return line ? photoOf('dish', { id: line.item_id, name: line.name, restaurant_id: full.restaurant_id, options: line.options }) : null; };
    const onHome = active ? await homePhoto(active) : null;
    const again = [];
    for (const order of (await agent('orders.list')).orders.filter(o => o.status === 'delivered').sort((a, b) => Date.parse(b.delivered_at) - Date.parse(a.delivered_at)).filter((o, i, all) => all.findIndex(x => x.restaurant_id === o.restaurant_id) === i).slice(0, 3)) again.push([order.id, null, await homePhoto(order)]);
    const expected = [[...listed, [active?.id, null, onHome], ...again], [...offered, [id, name, banner]]].map(part => [...new Set(part.map(row => row[2]).filter(Boolean))].sort());
    check('At ' + name + ', the page shows exactly the recorded photos, each decoded, with its recorded hash and in its own row', listed.length > 0 && offered.length > 0 && same(list, listed) && same(menu, offered) && same(shown.map(keys => [...new Set(keys)].sort()), expected));
    for (const key of shown.flat()) withPhoto.add(key);
    for (const [rowId, , photo] of list) if (photo === null) without.add('restaurant:' + rowId);
    for (const [rowId, , photo] of menu) if (photo === null) without.add('dish:' + rowId);
  }
  check('Together, the pages of all restaurants show every recorded photo and no other', recorded.size > 0 && same([...withPhoto].sort(), [...recorded.keys()].sort()));
  const offMenu = id => fixture.dishes.filter(record => record.restaurant_id === id && record.listed === false);
  const offMenuPages = [];
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const { id } of fixture.restaurants) {
      const hidden = offMenu(id);
      if (hidden.length === 0) continue;
      await nav('Restaurants');
      await deliverTo(fixture.addresses.find(address => serves(id, address)));
      await choose(id);
      const itemIds = () => page.locator(PLACES.menu.rows).evaluateAll(list => list.map(row => row.dataset.itemId));
      const shownIds = await itemIds();
      const box = page.locator('[data-field=menu-search]');
      let hits = 0;
      for (const record of hidden) {
        await box.fill(record.name);
        await t.settled();
        const found = await itemIds();
        if (found.some(one => hidden.some(off => off.id === one))) hits += 1;
      }
      await box.fill('');
      await t.settled();
      offMenuPages.push({ rows: shownIds.length, searched: hidden.length, cards: shownIds.filter(one => hidden.some(off => off.id === one)).length, hits });
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  check('No dish that is off the menu when the page is drawn has a card or a search hit on its store page, at both widths', offMenuPages.length === fixture.restaurants.filter(one => offMenu(one.id).length > 0).length * 2 && offMenuPages.every(one => one.rows > 0 && one.searched > 0 && one.cards === 0 && one.hits === 0));
  check('Every listed gap that is on a menu has a row without an image, and nothing else does', gaps.length > 0 && same([...without].sort(), gaps.map(keyOf).filter(onMenu).sort()) && recorded.size + gaps.length === fixture.restaurants.length + fixture.dishes.length);
  for (let i = 0; i < 3; i += 1) { await refresh(); await photosOnPage(); }
  check('Each photo keeps its own URL on the Host, without a query, also when the page is drawn again', urls.size === recorded.size && [...urls].every(([key, set]) => same([...set], [urlOf(key)])) && same(requested(), [...recorded.keys()].map(urlOf).sort()));
  const asked = imageRequests.length, kept = (await photosOnPage()).length;
  for (let i = 0; i < 2; i += 1) await refresh();
  check('When the page is drawn again, it keeps the photos that it has loaded and asks the Host for none of them again', kept > 0 && (await photosOnPage()).length === kept && imageRequests.length === asked);
  quiet('All photos');
  await nav('Restaurants');
  await deliverTo(home);

  const look = await page.evaluate(() => [...document.querySelectorAll('#app img')].map(image => {
    image.focus();
    return image.getAttribute('alt') === '' && image.src === location.origin + '/' + image.dataset.photoId.split(':')[1] + '.jpg' && image.tabIndex < 0 && document.activeElement !== image;
  }));
  const [firstRow, secondRow] = await page.locator(PLACES.list.rows).evaluateAll(list => list.map(row => row.dataset.restaurantId));
  await page.locator(PLACES.list.rows).first().focus();
  await page.keyboard.press('Tab');
  check('Photos have an empty alt and a source on the Host and cannot take focus, so Tab goes from one row to the next', look.length > 0 && look.every(Boolean) && firstRow !== undefined && await page.evaluate(() => document.activeElement.dataset.restaurantId) === secondRow);

  const mixed = structuredClone(short), [first, second] = dishesAt(mix.restaurant_id), mixedDishes = [first, gapsAt(mix.restaurant_id)[0], second];
  mixed.cart = { restaurant_id: cartShop.id, lines: [{ id: 'ol-cart', item_id: dishesAt(cartShop.id).find(simple).id, option_ids: [], quantity: 2, label: UNSAFE }, { id: 'ol-gap', item_id: gapsAt(cartShop.id).find(simple).id, option_ids: [], quantity: 1, label: null }] };
  byId(mixed.orders, mix.id).lines.forEach((line, i) => Object.assign(line, { item_id: mixedDishes[i % 3].id, name: mixedDishes[i % 3].name, options: [] }));
  await load(mixed);
  await visit('menu', openShop.id);
  const mixedCart = await see('cart', restaurant.id, null), mixedLabel = await page.locator('[data-label=ol-cart]').evaluate(label => ({ text: label.textContent, children: label.childElementCount, images: label.closest('[data-line-id]').querySelectorAll('img').length, injected: window.injected !== undefined || document.querySelectorAll('[onerror], img[src=x]').length > 0 }));
  check('While another restaurant is open, each cart line shows its own photo, and a gap shows none', mixedCart.exact && same(photosAt(mixedCart.seen), ['dish:' + mixed.cart.lines[0].item_id, null]));
  check('An unsafe label next to a photo stays text, and the photo is the only image in its line', same(mixedLabel, { text: 'Label: ' + UNSAFE, children: 0, images: 1, injected: false }));
  const mixedOrder = await see('order', mix.id);
  check('While the cart and the open page are from other restaurants, each order line shows its own photo, and a gap shows none', mixedOrder.exact && same(photosAt(mixedOrder.seen), mix.lines.map((line, i) => [keyOf(first), null, keyOf(second)][i % 3])));
  quiet('Cart and order lines');

  const renamed = name => data => { dishIn(data).name = name; };
  const otherForm = String.fromCodePoint(dish.name.codePointAt(0) + 0xfee0) + dish.name.slice(1);
  assert.ok(otherForm !== dish.name && otherForm.normalize('NFKC') === dish.name);
  const newId = id => data => {
    const taken = byId(data.dishes, id), mine = dishIn(data);
    if (taken) taken.id = dish.id;
    mine.id = id;
    for (const line of [...data.cart.lines, ...data.orders[0].lines]) line.item_id = id;
  };
  const dishCases = [
    ['A dish with another name', renamed('Something else'), { name: 'Something else', order: everyLine }],
    ['A dish name in another case', renamed(dish.name.toLowerCase()), { name: dish.name.toLowerCase(), order: everyLine }],
    ['A dish name with a space at the end', renamed(dish.name + ' '), { name: dish.name + ' ', order: everyLine }],
    ['A dish name with a letter in another Unicode form', renamed(otherForm), { name: otherForm, order: everyLine }],
    ['A dish at another restaurant', data => { for (const owner of [dishIn(data), data.cart, data.orders[0]]) owner.restaurant_id = other.id; }, { at: other.id, order: noLine }],
    ['A dish with a new ID', newId('mi-new'), { id: 'mi-new', order: noLine }],
    ['A dish with the ID of another dish that has a photo', newId(twin.id), { id: twin.id, order: noLine }],
    ['A dish with the ID "constructor"', newId('constructor'), { id: 'constructor', order: noLine }]
  ];
  for (const [what, change, { name = dish.name, id = dish.id, at = restaurant.id, order: lines }] of dishCases) {
    await load(base());
    const start = [await see('menu'), await see('cart'), await see('order')];
    const shown = start.every(place => place.exact) && same([photosAt(start[0].seen, dish.id), photosAt(start[1].seen), photosAt(start[2].seen)], [[dishKey], [dishKey], everyLine]);
    await load(changed(change));
    const menu = await see('menu', at), cart = await see('cart'), past = await see('order');
    check(what + ' has no photo on the menu or in the cart, and an order line shows one only if its ID, its stored name and its order’s restaurant match', shown && [menu, cart, past].every(place => place.exact)
      && same(menu.seen.filter(([rowId]) => rowId === id), [[id, name, null]]) && same(cart.seen, [['ol-cart', name, null]])
      && same(past.seen, order.lines.map((line, i) => [line.id, dish.name, lines[i]])) && photosAt(menu.seen).some(Boolean)
      && [dishKey, 'dish:' + id].every(key => !menu.ids.includes(key) && !cart.ids.includes(key)) && same(past.dishes, lines.filter(Boolean)));
  }
  const inWindow = async (id, at) => {
    const menu = await see('menu', at);
    await page.locator('[data-item-id="' + id + '"]').click();
    await page.locator('.window[open] [data-dish="' + id + '"]').waitFor({ state: 'attached' });
    await t.settled();
    const shown = await photosOnPage(), images = await page.locator('.window img').evaluateAll(list => list.map(image => [image.dataset.photoId, image.currentSrc]));
    const ids = await page.locator('#app img').evaluateAll(list => list.map(image => image.dataset.photoId)), keys = images.map(([key]) => key);
    await page.locator('[data-action=close-window]').click();
    return { keys, ids, exact: menu.exact && same([...ids].sort(), [...menu.ids, ...keys].sort()) && await page.locator('.window img').count() === 0
      && images.every(([key, url]) => shown.some(p => p.id === key && p.url === url && p.decoded && p.sha256 === recorded.get(key)?.sha256)) };
  };
  await load(base());
  const gap = short.dishes.find(record => record.listed !== false && !recorded.has('dish:' + record.id) && serves(record.restaurant_id, home));
  const windows = [await inWindow(dish.id, restaurant.id), await inWindow(gap.id, gap.restaurant_id)];
  check('The dish window adds exactly the recorded photo of its dish to the page, decoded and with its recorded hash, or none for a dish without one, and removes it when it closes', windows.every(({ exact }) => exact) && same(windows.map(({ keys }) => keys), [[dishKey], []]));
  const changedWindows = [];
  for (const [, change, { id = dish.id, at = restaurant.id }] of dishCases) {
    await load(changed(change));
    const { keys, ids, exact } = await inWindow(id, at);
    changedWindows.push(exact && keys.length === 0 && ids.some(key => key.startsWith('dish:')) && [dishKey, 'dish:' + id].every(key => !ids.includes(key)));
  }
  check('In none of these cases is there a photo of the changed dish in its window or anywhere else on the page', changedWindows.length === dishCases.length && changedWindows.every(Boolean));
  const panels = [];
  for (const [data, lines, at] of [[base(), [dishKey], restaurant.id], [mixed, ['dish:' + mixed.cart.lines[0].item_id, null], openShop.id], ...dishCases.map(([, change, { at: shopId = restaurant.id }]) => [changed(change), [null], shopId])]) {
    await load(data);
    const behind = (await see('menu', at)).ids, own = lines.filter(Boolean), over = [await see('cart', at, null), await see('checkout')];
    panels.push(behind.length > 0 && over.every(panel => panel.exact && same(photosAt(panel.seen), lines)) && same([...over[0].ids].sort(), [...behind, ...own].sort()) && same(over[1].ids, own));
    await cross.click();
    panels.push(await page.locator('#app img').count() === 0);
  }
  check('Over a restaurant page and over Checkout, the cart adds exactly the recorded photos of its lines to the page, decoded and with their recorded hashes, and none for a gap or in any of these cases; Checkout itself has no photos', panels.length === 2 * (dishCases.length + 2) && panels.every(Boolean));
  quiet('Changed dishes');

  for (const [what, name] of [['a name that no dish has', dish.name + ' (large)'], ['the name of another dish with a photo', twin.name]]) {
    await load(base());
    const start = await see('order'), shown = start.exact && same(photosAt(start.seen), everyLine) && same(start.dishes, everyLine);
    await load(changed(data => { data.orders[0].lines[1].name = name; }));
    const past = await see('order'), cart = await see('cart');
    check('An order line that was stored with ' + what + ' shows no photo, while the other lines and the cart keep theirs', shown && past.exact && cart.exact
      && same(past.seen, order.lines.map((line, i) => [line.id, i === 1 ? name : dish.name, i === 1 ? null : dishKey])) && same(photosAt(cart.seen), [dishKey]) && same(past.dishes, everyLine.slice(1)) && same(cart.dishes, [dishKey]));
  }
  quiet('Stored names');

  const { cuisines } = restaurant;
  const cooks = list => [data => { shopIn(data).cuisines = list; }, { cuisines: list }];
  const shopCases = [
    ['another name', data => { shopIn(data).name = 'Another name'; }, { name: 'Another name' }],
    ['other cuisines', ...cooks([...cuisines.slice(0, -1), 'vegan'])],
    ['its cuisines in another order', ...cooks([...cuisines].reverse())],
    ['one more cuisine', ...cooks([...cuisines, 'vegan'])],
    ['its first cuisine only', ...cooks(cuisines.slice(0, 1))],
    ['its last cuisine only', ...cooks(cuisines.slice(-1))],
    ['its cuisines in one text', ...cooks([cuisines.join()])],
    ['its cuisines in another case', ...cooks(cuisines.map(cuisine => cuisine.toUpperCase()))],
    ['a new ID', data => {
      shopIn(data).id = 'r-new';
      for (const owner of [...data.dishes, ...data.orders, data.cart]) if (owner.restaurant_id === restaurant.id) owner.restaurant_id = 'r-new';
    }, { id: 'r-new' }]
  ];
  for (const [what, change, { id = restaurant.id, name = restaurant.name, cuisines: list = cuisines }] of shopCases) {
    await load(base());
    const listStart = (await see('list')).seen, start = await see('menu');
    const shown = start.exact && same(photosAt(listStart, restaurant.id), [shopKey]) && same(photosAt(start.seen, dish.id), [dishKey]);
    await load(changed(change));
    const cart = await see('cart'), past = await see('order'), menu = await see('menu', id), now = await see('list'), text = await page.locator('[data-restaurant-id="' + id + '"] [data-cuisines]').textContent();
    check('A restaurant with ' + what + ' has no photo, while the other restaurants keep theirs', shown && [cart, past, menu, now].every(place => place.exact)
      && same(now.seen.filter(([rowId]) => rowId === id), [[id, name, null]]) && text === labelText({ cuisines: list }) && photosAt(now.seen).filter(Boolean).length === photosAt(listStart).filter(Boolean).length - 1 && photosAt(now.seen).some(Boolean)
      && same(photosAt(menu.seen, dish.id), [id === restaurant.id ? dishKey : null])
      && [shopKey, 'restaurant:' + id].every(key => [cart, past, menu, now].every(place => !place.ids.includes(key))));
  }
  quiet('Changed restaurants');

  await load({ ...base(), cart: { restaurant_id: null, lines: [] } });
  const add = async name => {
    const menu = await see('menu');
    await page.locator('[data-item-id="' + dish.id + '"]').click();
    await page.locator('[data-action=add-to-cart]').click();
    await page.locator('[data-flash]', { hasText: 'Added ' + name }).waitFor();
    await t.settled();
    await visit('menu', other.id);
    return { menu, cart: await see('cart') };
  };
  const before = await add(dish.name);
  await load({ ...changed(renamed('Something else')), cart: { restaurant_id: null, lines: [] } });
  const after = await add('Something else');
  check('A newly added cart line shows the photo, and after the dish is renamed, the menu and a new cart line show none', [before, after].every(({ menu, cart }) => menu.exact && cart.exact && cart.seen.length === 1)
    && same([before, after].map(({ menu, cart }) => [photosAt(menu.seen, dish.id), cart.seen[0][1], cart.seen[0][2]]), [[[dishKey], dish.name, dishKey], [[null], 'Something else', null]]));
  quiet('New cart lines');

  const marked = structuredClone(short), pairs = ['report', 'removed'].map(mark => {
    const past = marked.orders.find(record => dishesAt(record.restaurant_id).length && record.lines.some(line => line[mark])), [own] = dishesAt(past.restaurant_id);
    for (const line of past.lines) if (line[mark]) Object.assign(line, { item_id: own.id, name: own.name, options: [] });
    return [past, mark, { report: 'Reported ', removed: 'Removed: ' }[mark]];
  });
  await load(marked);
  const markedLines = [];
  for (const [past, mark, text] of pairs) {
    await nav('Orders');
    await redraw(() => page.locator('[data-order-id="' + past.id + '"]').click());
    const seen = await rows(PLACES.order.rows), { id } = past.lines.find(line => line[mark]), shown = await page.locator('[data-order-line="' + id + '"]').innerText();
    markedLines.push(same(seen, past.lines.map(line => [line.id, line.name, photoOf('dish', { id: line.item_id, name: line.name, restaurant_id: past.restaurant_id, options: line.options })])) && photosAt(seen, id)[0] !== null && shown.includes(text));
  }
  check('Reported and removed order lines keep their photos', same(markedLines, [true, true]));

  const strict = structuredClone(policies);
  for (const policy of Object.values(strict)) policy.allow = policy.allow.filter(name => name !== 'plateway.restaurants.get');
  await load(base(), strict);
  const strictCart = await see('cart'), strictList = await see('list');
  check('Without restaurants.get, cart lines and restaurant rows keep their photos, and the rows are not buttons', strictCart.exact && same(photosAt(strictCart.seen), [dishKey]) && strictList.exact && same(photosAt(strictList.seen, restaurant.id), [shopKey]) && await page.locator('button' + PLACES.list.rows).count() === 0);

  await load(base());
  await visit('list');
  const picked = await redraw(() => page.locator('[data-restaurant-id="' + restaurant.id + '"] img').click())
    .then(() => page.locator('article[data-restaurant="' + restaurant.id + '"] [data-item-id="' + dish.id + '"] img').click())
    .then(() => page.locator('[data-options-for="' + dish.id + '"]').waitFor({ state: 'attached' })).then(() => true, () => false);
  await t.settled();
  check('Clicking on a photo chooses its restaurant or dish', picked);
  await page.locator('[data-action=close-window]').click();
  quiet('Marked lines, policies and clicks');

  const sizes = [];
  for (const place of ['cart', 'order']) {
    await serve(text => text);
    await visit(place);
    await photosOnPage();
    sizes.push(await moved());
  }
  check('In the cart and in an order, a photo has its size before it loads, and neither the photo nor its row moves when it does', sizes.length === 2 && sizes.every(x => x.checked > 0 && x.moved === 0 && x.empty === 0));

  const expose = text => text + '\nglobalThis.__photos = { photo, lineDish };';
  await serve(expose);
  const direct = await page.evaluate(([dish, shop, records]) => {
    const { photo, lineDish } = globalThis.__photos;
    const exactDish = { id: dish.id, name: dish.name, restaurant_id: dish.restaurant_id }, exactShop = { id: shop.id, name: shop.name, cuisines: shop.cuisines };
    const omit = (ref, field) => Object.fromEntries(Object.entries(ref).filter(([name]) => name !== field));
    const outcome = (kind, ref) => {
      try { const result = photo(kind, ref); return result instanceof HTMLImageElement ? 'photo' : result === null ? 'none' : typeof result; }
      catch (e) { return 'error: ' + e.message; }
    };
    const none = [
      ...[undefined, null, 'text', 1, {}, []].flatMap(ref => [['dish', ref], ['restaurant', ref]]),
      ...['id', 'name', 'restaurant_id'].map(field => ['dish', omit(exactDish, field)]),
      ...['id', 'name', 'cuisines'].map(field => ['restaurant', omit(exactShop, field)]),
      ...['id', 'name', 'restaurant_id'].flatMap(field => [null, 1, true, [exactDish[field]], { toString: 1 }, new String(exactDish[field])].map(value => ['dish', { ...exactDish, [field]: value }])),
      ...['id', 'name'].flatMap(field => [null, 1, true, [exactShop[field]], { toString: 1 }, new String(exactShop[field])].map(value => ['restaurant', { ...exactShop, [field]: value }])),
      ...[null, 1, shop.cuisines.join(), {}, [], { ...shop.cuisines, length: shop.cuisines.length }, shop.cuisines.map(cuisine => [cuisine]), [shop.cuisines], [...shop.cuisines, undefined], [...shop.cuisines, shop.cuisines.at(-1)]].map(cuisines => ['restaurant', { ...exactShop, cuisines }]),
      ...['__proto__', 'constructor', 'toString', 'hasOwnProperty', ''].flatMap(id => [['dish', { ...exactDish, id }], ['restaurant', { ...exactShop, id }]]),
      ['restaurant', { ...exactDish, cuisines: shop.cuisines }], ['dish', { ...exactShop, restaurant_id: dish.restaurant_id }],
      ['constructor', exactDish], ['__proto__', exactDish], [undefined, exactDish], [null, exactDish]
    ];
    const inexact = text => [' ' + text, text + ' ', text.replace(' ', '  '), text.replace(' ', '\u00a0'), text.replace('K', '\u212a')].filter(other => other !== text);
    const near = records.flatMap(({ kind, ...record }) => [...inexact(record.name).map(name => [kind, { ...record, name }]), ...(record.cuisines ?? []).flatMap((cuisine, i) => inexact(cuisine).map(other => [kind, { ...record, cuisines: record.cuisines.map((own, at) => at === i ? other : own) }]))]);
    const image = photo('dish', { ...exactDish, price_cents: 1, cuisines: ['x'] }), again = photo('dish', exactDish);
    return {
      wrong: none.filter(([kind, ref]) => outcome(kind, ref) !== 'none').length, tried: none.length,
      near: [near.filter(([kind, ref]) => outcome(kind, ref) !== 'none').length, near.length, near.filter(([, { name }]) => name.includes('\u212a')).length, records.filter(({ kind, ...record }) => outcome(kind, record) !== 'photo').length],
      good: [outcome('dish', exactDish), outcome('restaurant', exactShop), outcome('dish', lineDish({ item_id: dish.id, name: dish.name }, dish.restaurant_id))],
      image: [image.getAttribute('alt'), image.dataset.photoId, image.dataset.photoReady ?? null, image !== again, image.src === again.src],
      line: lineDish({ id: 'ol-1', item_id: 'mi-1', name: 'Dish', restaurant_id: 'r-9', quantity: 2, options: [{ id: 'op-9', name: 'Extra', price_delta_cents: 0 }] }, 'r-1')
    };
  }, [dish, restaurant, photos.map(({ kind, id, name, restaurant_id, cuisines }) => kind === 'dish' ? { kind, id, name, restaurant_id } : { kind, id, name, cuisines })]);
  const [wrongNear, triedNear, kelvin, wrongExact] = direct.near;
  check('photo() returns every recorded photo for its exact record, and none if a name or cuisine has other spaces or a K in another Unicode form', wrongExact === 0 && wrongNear === 0 && triedNear > recorded.size * 2 && kelvin === photos.filter(record => record.name.includes('K')).length);
  check('photo() returns null, without an error, for missing fields, values of other types, unusual IDs and other kinds', direct.tried > 60 && direct.wrong === 0);
  check('photo() and lineDish() return exactly what is described for matching records', same(direct.good, ['photo', 'photo', 'photo']) && same(direct.image, ['', dishKey, null, true, true]) && same(direct.line, { id: 'mi-1', name: 'Dish', restaurant_id: 'r-1', options: ['op-9'] }));
  quiet('Direct calls');

  const layout = async selector => {
    await page.mouse.move(1, 1);
    await page.waitForFunction(() => document.getAnimations().length === 0);
    return page.locator(selector).evaluateAll(list => list.map(row => [row, ...row.querySelectorAll('*')].map(node => {
      const origin = row.getBoundingClientRect(), box = node.getBoundingClientRect();
      const styles = [null, '::before', '::after'].map(part => { const style = getComputedStyle(node, part); return [...style].sort().map(name => name + ':' + style.getPropertyValue(name)); });
      return [node.localName, node.textContent, box.x - origin.x, box.y - origin.y, box.width, box.height, styles];
    })));
  };
  const subject = { list: [shopKey, '[data-restaurant-id="' + restaurant.id + '"]'], menu: [dishKey, '[data-item-id="' + dish.id + '"]'], cart: [dishKey, PLACES.cart.rows], order: [dishKey, PLACES.order.rows], checkout: [dishKey, PLACES.checkout.rows] };
  const plain = {};
  for (const [key, places] of [[shopKey, ['list']], [dishKey, ['menu', 'cart', 'order', 'checkout']]]) {
    await serve(text => withoutPhoto(text, recorded.get(key)));
    for (const place of places) {
      await visit(place);
      await photosOnPage();
      plain[place] = await layout(subject[place][1]);
    }
  }
  const reopen = async () => {
    await page.evaluate(() => history.replaceState(null, '', '/#/checkout'));
    await page.reload();
    await page.locator('[data-action=cart-row]').click();
    await page.locator(PLACES.checkout.rows).first().waitFor();
    await t.settled();
  };
  const jpeg = fs.readFileSync(path.join(appDir, 'gui/photos', dish.file));
  const reply = body => route => route.fulfill({ contentType: 'image/jpeg', body });
  const notAnImage = reply('These bytes are not an image.'), cutOff = reply(jpeg.subarray(0, jpeg.indexOf(Buffer.from([0xff, 0xda]))));
  const missing = async route => {
    const response = await route.fetch({ url: t.host.url + '/missing.jpg' });
    if (response.status() === 404) notFound += 1;
    await route.fulfill({ response });
  };
  const failures = [
    ...Object.keys(PLACES).map(place => ['bytes that are not an image', place, notAnImage]),
    ['a photo that is cut off before its image data', 'menu', cutOff],
    ['a missing file', 'menu', missing]
  ];
  t.allowConsole(/^Failed to load resource: the server responded with a status of 404 \(Not Found\)$/);
  for (const [what, place, answer] of failures) {
    const [key, selector] = subject[place], hits = [];
    await page.route(urlOf(key), route => { hits.push(route.request().url()); return answer(route); });
    await serve(text => text);
    const reached = place === 'list' || await (place === 'checkout' ? reopen() : visit(place)).then(() => true, () => false);
    await soon(page.locator(selector + '[data-photo-missing=true]').first().waitFor());
    const state = async () => {
      const list = await rows(PLACES[place].rows), expected = (await truth[place](target(place), home)).map(([id, name, photo]) => [id, name, photo === key ? null : photo]);
      return same(list, expected) && same(await layout(selector), plain[place]) && await page.locator('img[data-photo-id="' + key + '"]').count() === 0;
    };
    const recovers = async () => {
      const marked = await page.locator(selector).evaluateAll(list => list.map(row => row.dataset.photoMissing ?? null));
      const failed = await state(), [tries, total] = [await drawn(key), hits.length];
      const again = await page.evaluate(id => globalThis.__drawn.filter(entry => entry.id === id && entry.row?.closest('[data-again-order]')).length, key);
      for (let i = 0; i < 2; i += 1) await refresh();
      const tried = marked.filter(value => value === 'true').length;
      return await state() && failed && plain[place].length > 0 && marked.length === plain[place].length && marked.every(value => value === 'true' || again > 0 && value === null)
        && tries === tried + again && await drawn(key) === tries && total > 0 && hits.length === total;
    };
    check('With ' + what + ' (' + place + '), only that photo changes: its rows look exactly as without a photo, also after a refresh, which does not try it again, and a page does not try a photo that already failed on a Home card', reached && await recovers());
    await page.unroute(urlOf(key));
  }
  check('The only console error so far is for the missing file', notFound === 1 && t.consoleErrors.length === 1);
  quiet('Photos that cannot be shown');

  await load({ ...base(), orders: [] });
  await page.route(urlOf(dishKey), notAnImage);
  await serve(expose);
  const replaced = await page.evaluate(async ([dish, shop]) => {
    const { photo } = globalThis.__photos, div = (...children) => { const node = document.createElement('div'); node.append(...children); return node; };
    const [inBox, inRow, loose] = [0, 1, 2].map(() => photo('dish', dish)), next = photo('restaurant', shop);
    const ended = [inBox, inRow, loose].map(image => new Promise(resolve => image.addEventListener('error', resolve)));
    const box = div(inBox), oldRow = div(inRow), newRow = div(), list = div(box, oldRow);
    document.body.append(list);
    await null;
    box.replaceChildren(next);
    oldRow.replaceWith(newRow);
    await Promise.all([...ended, next.decode()]);
    const result = { box: [box.dataset.photoMissing ?? null, box.children.length, box.firstElementChild === next], newRow: newRow.dataset.photoMissing ?? null, oldRow: [oldRow.dataset.photoMissing ?? null, oldRow.children.length], onScreen: document.querySelectorAll('[data-photo-missing]').length, later: photo('dish', dish) };
    list.remove();
    return result;
  }, [dish, restaurant]);
  check('A photo that fails after it was replaced changes nothing that is still on screen, and photo() does not offer it again', same(replaced, { box: [null, 1, true], newRow: null, oldRow: ['true', 0], onScreen: 0, later: null }));
  await page.unroute(urlOf(dishKey));
  await load(base());
  quiet('Replaced photos');

  const spoken = async change => {
    await serve(change);
    const pages = [];
    for (const place of Object.keys(PLACES)) {
      await visit(place);
      pages.push({ photos: (await photosOnPage()).length, text: await page.locator('#app').ariaSnapshot() });
    }
    return pages;
  };
  const silent = await spoken(text => text.split('\n').filter(line => !/^"r-\d+":"/.test(line)).join('\n')), withPhotos = await spoken(text => text);
  for (const [name, some] of [['Photos change no accessible name, role or order in any of the four places', list => list.slice(0, 4)], ['Photos change no accessible name, role or order in the cart over Checkout', list => list.slice(4)]]) {
    check(name, withPhotos.length === 5 && some(withPhotos).every(({ photos: count, text }) => count > 0 && !/- img\b/.test(text)) && some(silent).every(({ photos: count }) => count === 0) && same(some(silent).map(({ text }) => text), some(withPhotos).map(({ text }) => text)));
  }

  await load(changed(data => {
    const label = wide(40), item = dishIn(data), plainDish = byId(data.dishes, spare.id);
    Object.assign(item, {
      description: wide(300), available: false, allergens: { contains: ['milk', 'egg', 'fish', 'crustacean shellfish', 'tree nuts', 'peanuts', 'wheat', 'soybeans', 'sesame'], may_contain: [] },
      option_groups: [{ id: 'og-long', name: 'Extras', required: false, min: 0, max: 1, options: [{ id: 'op-long', name: wide(80), price_delta_cents: 100000, allergens: { contains: [], may_contain: [] } }] }]
    });
    Object.assign(plainDish, { name: wide(80), description: wide(300) });
    Object.assign(shopIn(data), { paused: true, pause_reason: wide(200) });
    byId(data.restaurants, other.id).name = wide(80);
    data.cart.lines = [{ id: 'ol-cart', item_id: dish.id, option_ids: ['op-long'], quantity: 2, label }, { id: 'ol-plain', item_id: spare.id, option_ids: [], quantity: 2, label }];
    Object.assign(data.orders[0].lines[0], { options: [{ id: 'op-long', name: wide(80), price_delta_cents: 100000 }], label });
    Object.assign(data.orders[0].lines[1], { item_id: spare.id, name: wide(80), label });
  }));
  const fit = selector => page.locator(selector).evaluateAll(list => {
    const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5;
    const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
    return list.map(row => {
      const outer = row.getBoundingClientRect(), parent = row.parentElement.getBoundingClientRect(), image = row.querySelector('img')?.getBoundingClientRect(), texts = [], walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) if (!walker.currentNode.parentElement.closest('.dish-about')) { const range = document.createRange(); range.selectNodeContents(walker.currentNode); texts.push(...range.getClientRects()); }
      const cut = [...row.querySelectorAll('.dish-about')], parts = [...texts, ...[...cut, ...row.querySelectorAll('button')].map(node => node.getBoundingClientRect())], nodes = [row, ...row.querySelectorAll('*:not(img, .dish-about, [data-no-photo], [data-no-photo] *)')];
      const { paddingBottom, borderBottomWidth } = getComputedStyle(row), bottom = Math.max(...[...row.children].map(child => child.getBoundingClientRect().bottom));
      return {
        photo: !!image, lines: new Set(texts.map(box => Math.round(box.top))).size,
        first: !row.querySelector('img') || (() => { const before = new Range(); before.setStart(row, 0); before.setEndBefore(row.querySelector('img')); return before.toString() === ''; })(),
        beside: !image || texts[0].left >= image.right && texts[0].top < image.bottom,
        full: Math.abs(outer.bottom - bottom - parseFloat(paddingBottom) - parseFloat(borderBottomWidth)) < 0.6,
        fits: texts.length > 0 && [...row.children].every(child => child.matches('img, [data-no-photo]') || child.textContent.trim() !== '') && cut.every(node => node.textContent.length > 0 && node.getBoundingClientRect().height <= 2 * parseFloat(getComputedStyle(node).lineHeight) + 1) && outer.left >= parent.left - 0.5 && outer.right <= parent.right + 0.5 && parts.every(box => inside(box, outer) && (!image || apart(box, image))) && (!image || inside(image, outer) && image.width > 0 && image.height > 0)
          && nodes.every(node => { const style = getComputedStyle(node); return style.overflowX === 'visible' && style.overflowY === 'visible' && style.textOverflow === 'clip' && style.webkitLineClamp === 'none' && (!node.clientWidth || node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1); })
      };
    });
  });
  const style = () => page.locator(PLACES.list.rows + ' img').first().evaluate(image => { const { width, height } = getComputedStyle(image); return [width, height]; });
  const styles = [], firsts = [], columnFits = [];
  for (const width of [1280, 390, 1280]) {
    const wideScroll = [];
    let fits = true;
    await visit('checkout');
    columnFits.push(!await t.overflow(width) && same(await rows(PLACES.checkout.rows), await truth.checkout()), ...(await fit(PLACES.checkout.rows)).map(row => row.fits && row.beside && row.full && row.first && row.lines > 3), await page.locator('.window-body').evaluate(body => body.scrollWidth <= body.clientWidth));
    for (const place of FOUR) {
      await visit(place);
      wideScroll.push(await t.overflow(width) || await page.evaluate(() => [...document.querySelectorAll('.window[open], .window[open] .window-body')].some(node => node.scrollWidth > node.clientWidth)));
      const seen = await rows(PLACES[place].rows), found = await fit(PLACES[place].rows);
      if (['cart', 'order'].includes(place)) firsts.push(...found.filter(row => row.photo).map(row => row.first));
      fits = fits && same(seen, await truth[place](target(place), home)) && found.every(row => row.fits && (['list', 'menu'].includes(place) || row.beside && row.full)) && [true, false].every(photo => found.some(row => row.photo === photo && row.lines > 3));
    }
    await visit('list');
    styles.push(await style());
    check('At ' + width + ' px (' + styles.length + ' of 3), long texts are complete, but for the description on a dish card, which ends after two lines, and never cover a photo, and no row has an empty element, in any of the four places; cart and order lines have their text beside the photo and no empty space at the end; and the page does not scroll sideways', fits && wideScroll.length === 4 && wideScroll.every(value => value === false));
  }
  check('Over Checkout at 1280, 390 and 1280 px, long texts in the cart are complete beside the photo and never cover it, the photo comes first in the page, no row has an empty element or empty space at the end, and nothing scrolls sideways', columnFits.length === 12 && columnFits.every(Boolean));
  check('In cart and order lines, the photo comes before all the text in the page', firsts.length >= 6 && firsts.every(Boolean));
  check('The size of a photo changes from 1280 to 390 px and changes back', styles.length === 3 && !same(styles[0], styles[1]) && same(styles[0], styles[2]));
  await page.setViewportSize({ width: 1280, height: 900 });

  const FRAME = { background: 'rgb(255, 255, 255)', boxShadow: '0px 0px 0px 1px' }, PHONE = { inner: '12px 10px 8px', plus: 52 };
  const unlike = (selector, frame, phone) => page.locator(selector).evaluateAll((list, [frame, phone]) => {
    const framed = row => !frame || Object.entries(frame).every(([name, value]) => getComputedStyle(row)[name].includes(value));
    const styles = ['padding', 'margin', 'border', 'borderRadius', 'background', 'boxShadow', 'opacity', 'visibility', 'font', 'letterSpacing', 'textAlign', 'textDecoration', 'textTransform', 'color', 'cursor'];
    const look = (node, own = {}) => styles.filter(name => !(name in own)).map(name => getComputedStyle(node)[name]).join(' | ');
    const texts = (row, own = () => ({})) => [...row.querySelectorAll('*')].filter(node => !node.matches('img, img *') && node.textContent.trim() !== '').map(node => node.className + ' ' + look(node, own(node)));
    const withPhoto = list.filter(row => row.querySelector('img')), plain = list.filter(row => !row.querySelector('img'));
    const stacked = row => !!phone && getComputedStyle(row).flexDirection === 'column', unpadded = node => node.matches('.dish-text') ? { padding: '' } : {};
    const known = new Set(withPhoto.flatMap(row => [...texts(row), ...texts(row, unpadded)]));
    const plus = row => stacked(row) && getComputedStyle(row, '::after').content !== 'none' ? phone.plus : 0;
    const wrong = plain.filter(row => {
      const box = row.getBoundingClientRect(), style = getComputedStyle(row), [first, ...others] = [...row.children].map(child => child.getBoundingClientRect());
      const left = box.left + parseFloat(style.paddingLeft), width = box.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      return look(row, frame) !== look(withPhoto[0], frame) || !framed(row) || (stacked(row) ? texts(row, unpadded) : texts(row)).some(text => !known.has(text)) || stacked(row) && getComputedStyle(row.querySelector('.dish-text')).padding !== phone.inner || [first, ...others].some(part => Math.abs(part.left - left) > 0.6 || part.width > width + 0.6)
        || Math.abs(first.top - box.top - parseFloat(style.paddingTop)) > 0.6 || Math.abs(box.bottom - Math.max(...[...row.children].map(child => child.getBoundingClientRect().bottom)) - parseFloat(style.paddingBottom) - parseFloat(style.borderBottomWidth) - plus(row)) > 0.6;
    });
    return { plain: plain.length, withPhoto: withPhoto.length, stacked: plain.filter(stacked).length, wrong: wrong.length };
  }, [frame, phone]);
  const plainRows = [], plainColumn = [];
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const place of [...FOUR, 'checkout']) {
      await visit(place);
      await page.mouse.move(1, 1);
      (place === 'checkout' ? plainColumn : plainRows).push(await unlike(PLACES[place].rows, place === 'menu' ? FRAME : undefined, place === 'menu' && width === 390 ? PHONE : undefined));
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  check('In all four places at both widths, rows without a photo have the same styles as rows with one, but for the thin frame of a dish card and, in the two columns at 390 px, its inner space and the + below its text, no empty space for a photo and no other empty space', plainRows.length === 8 && plainRows.every(({ plain, withPhoto, wrong }) => plain > 0 && withPhoto > 0 && wrong === 0) && plainRows[5].stacked > 0);
  check('In the cart over Checkout at both widths, the same applies', plainColumn.length === 2 && plainColumn.every(({ plain, withPhoto, wrong }) => plain > 0 && withPhoto > 0 && wrong === 0));
  await visit('list');

  const sheets = await page.evaluate(selector => {
    const [earlier, ...added] = document.adoptedStyleSheets, image = document.querySelector(selector + ' img'), size = () => getComputedStyle(image).width;
    const selectors = rules => [...rules].flatMap(rule => [...(rule.selectorText === undefined ? [] : [rule.selectorText]), ...selectors(rule.cssRules ?? [])]);
    const others = rules => [...rules].filter(rule => rule instanceof CSSStyleRule ? rule.cssRules.length > 0 : !(rule instanceof CSSMediaRule) || others(rule.cssRules).length > 0);
    const on = size();
    for (const sheet of added) sheet.disabled = true;
    const off = size();
    for (const sheet of added) sheet.disabled = false;
    return { kept: earlier === globalThis.__earlier && getComputedStyle(document.documentElement).getPropertyValue('--earlier-sheet') === 'kept', added: added.length, selectors: added.flatMap(sheet => selectors(sheet.cssRules)), media: added.flatMap(sheet => [...sheet.cssRules]).filter(rule => rule instanceof CSSMediaRule).length, works: on !== off, others: added.flatMap(sheet => others(sheet.cssRules)).length, styleTags: document.querySelectorAll('style').length };
  }, PLACES.list.rows);
  const parts = selector => {
    const found = [''];
    let depth = 0;
    for (const character of selector) {
      if (character === '(') depth += 1;
      if (character === ')') depth -= 1;
      if (character === ',' && depth === 0) found.push('');
      else found.push(found.pop() + character);
    }
    return found.map(part => part.trim());
  };
  check('The page adds one style sheet to the existing ones, it sets the size of the photos, and every selector in it starts with body[data-app=plateway], also inside @media', sheets.kept && sheets.added === 1 && sheets.works && sheets.styleTags === 0 && sheets.media > 0 && sheets.selectors.length > 1
    && sheets.selectors.flatMap(parts).every(part => part.startsWith('body[data-app="plateway"]')));
  check('The style sheet has only plain rules, alone or inside @media: no nested rules and no other at-rules', sheets.selectors.length > 1 && sheets.others === 0);
  quiet('Widths and styles');

  const sent = await Promise.all([...photos, ...strips].map(async ({ file, sha256 }) => {
    const { status, type, body } = await get(t.host.url, '/' + file);
    return status === 200 && type === 'image/jpeg' && body.equals(fs.readFileSync(path.join(appDir, 'gui/photos', file))) && crypto.createHash('sha256').update(body).digest('hex') === sha256;
  }));
  check('Without the access link, the URL of each photo, and of each strip of the listed restaurants’ photos, gives exactly its recorded file, as image/jpeg', sent.length === recorded.size + strips.length && strips.length > 0 && sent.every(Boolean));
  const others = ['/' + dish.file + '?v=1', '/gui/photos/' + dish.file, '/photos/' + dish.file, '/src/app.js', '/gui/src/app.js', '/../src/app.js', '/%2e%2e/src/app.js', '/..%2fsrc%2fapp.js', '/..%5csrc%5capp.js', '/../../app.json', '/app.json', '/fixtures/minimal.json'];
  const refused = await Promise.all(others.map(async target => (await get(t.host.url, target)).status));
  check('Without the access link, the Host refuses a photo URL with a query and every path to the source code, the fixtures or the App file', same(refused, [403, ...others.slice(1).map(() => 401)]));

  const control = await page.context().newPage(), noticed = await watch(control);
  await control.goto(t.host.url + '/shared/style.css');
  await control.evaluate(() => fetch('data:,x').catch(() => {}));
  for (let i = 0; i < 60 && !['event', 'console'].every(kind => noticed.some(text => text.startsWith(kind))); i += 1) await control.waitForTimeout(50);
  await control.close();
  check('The same listeners notice a real CSP violation from this Host, both as an event and in the console', ['event', 'console'].every(kind => noticed.some(text => text.startsWith(kind))));
  check('The page requests nothing from outside its Host', requests.length > 0 && requests.every(url => url.startsWith(t.host.url + '/')));
}

module.exports = { id: 'photos', steps, seed: { ...light, data: fixture } };
