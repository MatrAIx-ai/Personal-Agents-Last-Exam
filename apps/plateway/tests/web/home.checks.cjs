'use strict';
const { fixture, policies, same, byId, without, pick, refreshOf } = require('./shared.cjs');
const { totals } = require('../../src/pricing.cjs');
const fs = require('node:fs');
const path = require('node:path');

const { photos } = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../gui/photos/PHOTOS.json'), 'utf8'));
const recorded = new Map(photos.map(record => [record.kind + ':' + record.id, record]));
const photoOf = r => { const record = recorded.get('restaurant:' + r.id); return record && record.name === r.name && same(record.cuisines, r.cuisines) ? 'restaurant:' + r.id : null; };
const firstPhoto = order => { const line = order.lines.find(part => !part.removed); if (!line) return null; const record = recorded.get('dish:' + line.item_id); return record && record.name === line.name && record.restaurant_id === order.restaurant_id ? 'dish:' + line.item_id : null; };
const holderOf = order => order.lines.some(part => !part.removed) && firstPhoto(order) === null ? byId(fixture.restaurants, order.restaurant_id).cuisines[0] : null;
const ACTIVE = ['submitted', 'preparing', 'picked_up'];
const STATUS = { submitted: 'Waiting for the restaurant', preparing: 'Preparing', picked_up: 'On the way' };
const clock = iso => new Intl.DateTimeFormat('en-US', { timeZone: fixture.time_zone, hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
const [home, , far] = fixture.addresses;
const shop = byId(fixture.orders, 'o-11').restaurant_id;

function several() {
  const data = structuredClone(fixture), source = byId(data.orders, 'o-11');
  const copy = (id, status, minute) => ({ ...structuredClone(source), id, status, estimated_delivery_at: '2026-11-18T12:' + minute + ':00-05:00', lines: source.lines.map((line, i) => ({ ...structuredClone(line), id: 'ol-' + id + '-' + i })) });
  const basil = data.orders.find(order => order.restaurant_id === 'r-1' && order.status === 'delivered' && order.address_id === source.address_id && order.refunds.length === 0 && order.lines.every(line => !line.removed && !line.report));
  const other = { ...copy('o-90', 'submitted', 12), restaurant_id: 'r-1', timeline: source.timeline.slice(0, 1), lines: basil.lines.map((line, i) => ({ ...structuredClone(line), id: 'ol-o-90-' + i })) };
  for (const field of ['fees', 'subtotal_cents', 'tax_cents', 'tip_cents', 'total_cents']) other[field] = structuredClone(basil[field]);
  const amounts = totals(other.lines, other.fees.delivery_cents, other.tip_cents, other.placed_at);
  Object.assign(other.fees, { service_cents: amounts.service_cents, small_order_cents: amounts.small_order_cents });
  other.total_cents = amounts.total_cents;
  other.charge = { ...source.charge, amount_cents: other.total_cents };
  data.orders.push(other, copy('o-91', 'picked_up', 30));
  return data;
}
const unpictured = () => { const data = structuredClone(fixture); byId(data.orders, 'o-11').lines.reverse(); return data; };
const quiet = () => { const data = structuredClone(fixture); data.orders = data.orders.filter(order => !ACTIVE.includes(order.status)); data.notices = []; return data; };

function soonest(from) {
  const data = structuredClone(fixture), source = byId(data.orders, 'o-11'), past = byId(data.orders, from);
  const order = { ...structuredClone(source), id: 'o-92', restaurant_id: past.restaurant_id, status: 'submitted', estimated_delivery_at: '2026-11-18T12:05:00-05:00',
    timeline: source.timeline.slice(0, 1), lines: past.lines.map((line, i) => ({ ...structuredClone(line), id: 'ol-o-92-' + i })) };
  for (const field of ['fees', 'subtotal_cents', 'tax_cents', 'tip_cents', 'total_cents']) order[field] = structuredClone(past[field]);
  const amounts = totals(order.lines, order.fees.delivery_cents, order.tip_cents, order.placed_at);
  Object.assign(order.fees, { service_cents: amounts.service_cents, small_order_cents: amounts.small_order_cents });
  order.total_cents = amounts.total_cents;
  order.charge = { ...source.charge, amount_cents: order.total_cents };
  data.orders.push(order);
  return data;
}

async function steps(t) {
  const { page, check } = t;
  const refresh = refreshOf(page), search = page.locator('.toolbar input[type=search]');
  const agent = (name, args = {}) => t.host.client.call('plateway.' + name, args);
  const nav = async name => { await page.locator('nav').getByRole('button', { name, exact: true }).click(); await t.settled(); };
  const size = async width => { await page.setViewportSize({ width, height: width <= 760 ? 844 : 900 }); await page.evaluate(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); })); };
  let seeds = 0;
  const load = async (data, rules = policies) => { await t.loadSeed({ data, policies: rules, request_id: 'web-home-' + (seeds += 1) }); await refresh.click(); await t.settled(); };
  const ids = () => page.locator('[data-list=restaurants] [data-restaurant-id]').evaluateAll(list => list.map(node => node.dataset.restaurantId));
  const block = () => page.evaluate(() => {
    const homes = document.querySelectorAll('[data-home]'), node = homes[0]?.querySelector('[data-home-block=active]');
    if (!node) return { count: 0, text: document.querySelector('main').innerText.includes('Active order') };
    const card = node.querySelector('[data-home-order]');
    return {
      count: homes.length, heading: node.querySelector('h2').textContent, order: card.dataset.homeOrder,
      lines: [...card.querySelectorAll('h3, p')].map(part => part.textContent), buttons: [...node.querySelectorAll('button')].map(button => button.textContent),
      photo: card.querySelector(':scope > img')?.dataset.photoId ?? null, holder: card.querySelector(':scope > [data-no-photo]')?.dataset.noPhoto ?? null, ids: homes[0].querySelectorAll('[data-order-id], [data-restaurant-id]').length
    };
  });
  const expected = async () => {
    const active = (await agent('orders.list')).orders.map((order, i) => [Date.parse(order.estimated_delivery_at), i, order]).filter(([, , order]) => ACTIVE.includes(order.status)).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(entry => entry[2]);
    if (!active.length) return { count: 0, text: false };
    const [order] = active, more = active.length - 1, whole = (await agent('orders.get', { order_id: order.id })).order;
    return { count: 1, heading: more ? 'Active orders' : 'Active order', order: order.id, lines: [STATUS[order.status], order.restaurant_name + ' · Estimated ' + clock(order.estimated_delivery_at)],
      buttons: ['Open order', ...(more ? [more + ' more active'] : [])], photo: firstPhoto(whole), holder: holderOf(whole), ids: 0 };
  };
  const decodedRight = async () => (await t.photos()).every(p => p.decoded && p.sha256 === recorded.get(p.id)?.sha256);
  const order = () => page.evaluate(() => [...document.querySelectorAll('.browse > *')].map(node => [node.className || (node.dataset.home ? 'home' : node.localName), Math.round(node.getBoundingClientRect().top)]));

  await t.instrument();
  await t.open('[data-restaurant-id]');

  const placed = [];
  for (const width of [1280, 390, 1280]) {
    await size(width);
    const parts = await order();
    placed.push(same(parts.map(([name]) => name), ['filters', 'home', 'section results']) && parts.every(([, top], i) => i === 0 || top > parts[i - 1][1]) && (await block()).count === 1);
  }
  await search.fill('a');
  await t.settled();
  const searching = [(await block()).count, await page.locator('.browse > .results').count(), (await ids()).length > 0];
  await search.fill('');
  await t.settled();
  await page.locator('[data-cuisine]').nth(1).click();
  await t.settled();
  const filtered = [(await block()).count, (await ids()).length > 0];
  await page.locator('[data-cuisine=""]').click();
  await t.settled();
  check('Home shows, from top to bottom, the cuisine chips with Open now and the sort, the active order, then the restaurant cards, exactly once at 1280, 390 and 1280 px; with a search or a cuisine, only the results show', same(placed, [true, true, true]) && same(searching, [0, 1, true]) && same(filtered, [0, true]) && (await block()).count === 1);

  const shapes = [], firsts = [], holders = [];
  for (const width of [1280, 390]) {
    await size(width);
    for (const [data, count] of [[several(), 3], [unpictured(), 1], [structuredClone(fixture), 1], [soonest('o-9'), 2], [quiet(), 0]]) {
      await load(data);
      const seen = await block(), wanted = await expected();
      const spread = new Set((await agent('orders.list')).orders.filter(o => ACTIVE.includes(o.status)).map(o => o.restaurant_id)).size;
      firsts.push(count === 0 ? 'none' : wanted.photo);
      holders.push(count === 0 ? 'none' : seen.holder);
      shapes.push(same(seen, wanted) && (count < 3 || spread > 1) && (wanted.photo === null || await decodedRight())
        && (await agent('orders.list')).orders.filter(o => ACTIVE.includes(o.status)).length === count && (await ids()).length > 0);
    }
  }
  await size(1280);
  check('The active order block shows the order with the earliest estimated delivery from an independent orders.list read, with its status, restaurant, time, the photo of its first dish that is not removed or, when that dish has no photo, a placeholder for the restaurant’s cuisine, and Open order, and how many more are active; without active orders there is no block and no heading', same(shapes, [true, true, true, true, true, true, true, true, true, true]) && same(firsts, [null, null, 'dish:mi-23', 'dish:mi-31', 'none', null, null, 'dish:mi-23', 'dish:mi-31', 'none']) && same(holders, ['thai', 'mexican', null, null, 'none', 'thai', 'mexican', null, null, 'none']));

  await load(several());
  await page.locator('[data-home] [data-action=open-order]').click();
  await page.locator('article[data-order=o-90]').waitFor();
  await t.settled();
  const opened = await page.evaluate(() => [document.querySelector('.frame').dataset.page, document.activeElement.matches('[data-page-heading]'), scrollY]);
  await nav('Restaurants');
  await page.locator('[data-home] [data-action=more-active]').click();
  await t.settled();
  const listed = await page.evaluate(() => [document.querySelector('.frame').dataset.page, document.activeElement.matches('[data-page-heading]'), [...document.querySelectorAll('[data-order-id]')].slice(0, 3).map(node => node.dataset.orderId).sort().join()]);
  check('Open order opens that order’s page at the top with focus on its heading, and “2 more active” opens Orders with focus on its heading and the active orders first', same(opened, ['order', true, 0]) && same(listed, ['orders', true, 'o-11,o-90,o-91']));
  await nav('Restaurants');
  await nav('Orders');
  await pick(page.locator('[data-filter=status]'), 'delivered');
  await t.settled();
  await pick(page.locator('[data-filter=placed]'), 'last-year');
  await t.settled();
  const narrowed = await page.locator('[data-order-id]').evaluateAll(rows => rows.length);
  await nav('Restaurants');
  await page.locator('[data-home] [data-action=more-active]').click();
  await t.settled();
  const widened = await page.evaluate(() => [document.querySelector('.frame').dataset.page, location.hash, document.querySelector('[data-filter=status]')?.value ?? null, document.querySelector('[data-filter=placed]')?.value ?? null, [...document.querySelectorAll('[data-order-id]')].slice(0, 3).map(node => node.dataset.orderId).sort().join()]);
  check('“2 more active” opens Orders without the Status and Placed filters chosen there before, so every active order is listed first', narrowed > 0 && same(widened, ['orders', '#/orders', '', '', 'o-11,o-90,o-91']));
  await nav('Restaurants');

  await load(structuredClone(fixture));
  await pick(page.locator('[data-field=search-address]'), far.id);
  await t.settled();
  const lake = [(await block()).count, (await page.locator('.browse .results').innerText()).replace(/\s+/g, ' ').trim(), await page.locator('[data-cuisine]').count(), await page.locator('.browse section:not([data-home-block=again])').count()];
  await pick(page.locator('[data-field=search-address]'), home.id);
  await t.settled();
  check('At the Lake cabin address, Home keeps the active order and says that no restaurant delivers there, with no other block', same(lake, [1, 'Restaurants No restaurants found No restaurant delivers to this address.', 1, 2]));

  const denied = [];
  await load(structuredClone(fixture), without('orders.list'));
  denied.push((await block()).count === 0 && (await ids()).length > 0);
  await nav('Orders');
  denied.push((await page.locator('main').innerText()).includes('Order history is not allowed by the current policy.'));
  await nav('Restaurants');
  await load(soonest('o-9'), without('restaurants.search'));
  const kept = await block();
  denied.push(kept.count === 1 && kept.photo !== null && (await page.locator('main').innerText()).includes('Restaurant search is not allowed by the current policy.') && await page.locator('[data-cuisine], [data-open-now], [data-field=sort], [data-restaurant-id]').count() === 0);
  await load(soonest('o-9'), without('restaurants.get'));
  const unread = await block();
  denied.push(unread.count === 1 && unread.photo === firstPhoto(byId(fixture.orders, 'o-9')) && unread.photo !== null && (await ids()).length > 0);
  await load(soonest('o-9'), without('restaurants.get', 'orders.get'));
  const bare = await block();
  denied.push(bare.count === 1 && bare.photo === null && bare.holder === null && (await ids()).length > 0);
  check('Without orders.list, Home has no active order and Orders says so, while the restaurants stay; without restaurants.search, the active order stays; without restaurants.get, it shows its first dish’s photo, and without orders.get as well, no photo and no placeholder', same(denied, [true, true, true, true, true]));

  const shopRead = id => call => call.name === 'plateway.restaurants.get' && call.arguments.restaurant_id === id;
  await load(soonest('o-9'));
  t.allowConsole(/net::ERR_FAILED/);
  const dished = await block(), failingShop = await t.failRead(shopRead('r-6'));
  await refresh.click();
  await t.settled();
  const keptPhoto = [await block(), failingShop.hits() > 0];
  await failingShop.release();
  await load(unpictured());
  const whole = await block(), cards = await page.locator('.browse .results').innerHTML();
  const reads = await t.failRead(shopRead(shop));
  await refresh.click();
  await t.settled();
  const failedRead = [await block(), await page.locator('.browse .results').innerHTML(), await page.locator('#status').textContent(), await page.locator('main [data-extra-error]').count()];
  await reads.release();
  await load(unpictured());
  check('The active order block takes its thumbnail from its own first dish and from nothing else, so a failing read of its restaurant changes neither the block nor the rest of Home: an order whose first dish has a photo keeps it, one whose first dish has none keeps the placeholder for its restaurant’s cuisine', dished.photo === 'dish:mi-31' && dished.holder === null && whole.holder === byId(fixture.restaurants, shop).cuisines[0] && same(keptPhoto, [dished, true]) && failingShop.hits() > 0
    && whole.photo === null && same(failedRead, [whole, cards, 'All changes saved', 0]) && reads.hits() > 0 && same(await block(), whole));

  await load(structuredClone(fixture));
  const before = [await block(), await ids(), await page.locator('.browse .results').innerText()];
  const failures = [];
  t.allowConsole(/status of 403/);
  for (const name of ['plateway.orders.list', 'plateway.restaurants.search']) {
    const dropped = await t.failRead(call => call.name === name);
    await refresh.click();
    await t.settled();
    failures.push([await page.locator('#status').getAttribute('data-error'), await block(), await ids(), await page.locator('.browse .results').innerText()]);
    await dropped.release();
    let cached = null;
    await page.route('**/api/tools', async route => { const response = await route.fetch(); cached ??= await response.text(); await route.fulfill({ response, body: cached }); });
    await refresh.click();
    await t.settled();
    await t.loadSeed({ data: structuredClone(fixture), policies: without(name.replace('plateway.', '')), request_id: 'web-home-' + (seeds += 1) });
    await refresh.click();
    await t.settled();
    failures.push([await page.locator('#status').getAttribute('data-error'), await block(), await ids(), await page.locator('.browse .results').innerText(), (await page.locator('#status').textContent()) === 'This action is not allowed by the current policy.']);
    await page.unroute('**/api/tools');
    await load(structuredClone(fixture));
  }
  check('When the orders.list or restaurants.search read is aborted or refused by the Host with 403, Refresh fails as before, and Home and the cards stay as they were', failures.length === 4 && failures.every(([error, ...rest], i) => error === 'true' && same(rest.slice(0, 3), before) && (i % 2 === 0 || rest[3] === true)));

  await page.evaluate(() => {
    globalThis.__views = [];
    new MutationObserver(() => {
      const home = document.querySelector('[data-home] h3')?.textContent ?? null, rows = [...document.querySelectorAll('[data-list=restaurants] [data-restaurant-id]')].map(node => node.dataset.restaurantId).join();
      const last = globalThis.__views.at(-1);
      if (!last || last[0] !== home || last[1] !== rows) globalThis.__views.push([home, rows]);
    }).observe(document.querySelector('#records'), { childList: true, subtree: true, characterData: true });
  });
  const [first, second] = (await agent('restaurants.search', { address_id: home.id })).restaurants, [cuisine] = first.cuisines, text = second.name.split(' ')[0].toLowerCase();
  const typed = (await agent('restaurants.search', { address_id: home.id, cuisine, text })).restaurants.map(r => r.id), alone = (await agent('restaurants.search', { address_id: home.id, cuisine })).restaurants.map(r => r.id);
  const shownBefore = (await ids()).join(), held = await t.holdAfterReply(call => call.name === 'plateway.restaurants.search' && call.arguments.cuisine === cuisine && !('text' in call.arguments));
  await page.locator('[data-cuisine="' + cuisine + '"]').click();
  await held.arrived;
  const blocked = await refresh.isDisabled();
  await search.fill(text);
  await t.settled();
  await held.release();
  await page.evaluate(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  await page.locator('[data-action=open-cart]').click();
  await page.locator('[data-action=close-window]').click();
  await t.settled();
  const raced = [blocked, await ids(), await page.locator('[data-cuisine="' + cuisine + '"]').getAttribute('aria-pressed'), (await block()).count, await page.evaluate(() => globalThis.__views.map(view => view[1]))];
  await search.fill('');
  await t.settled();
  await page.locator('[data-cuisine=""]').click();
  await t.settled();

  const sent = t.sent('plateway.account.get').length;
  await page.evaluate(() => { globalThis.__views = []; });
  const late = await t.holdAfterReply(call => call.name === 'plateway.orders.list');
  await refresh.click();
  await late.arrived;
  await t.event({ event_id: 'web-home-pickup', at: '2026-11-18T12:06:00-05:00', operation: 'order.picked_up', payload: { order_id: 'o-11' } });
  await late.release();
  await t.settled();
  const changed = [t.sent('plateway.account.get').length - sent, (await block()).lines?.[0], await page.evaluate(() => globalThis.__views.map(view => view[0]))];
  const heldRefresh = await t.holdAfterReply(call => call.name === 'plateway.orders.list');
  await refresh.click();
  await heldRefresh.arrived;
  await search.fill('masa');
  await heldRefresh.release();
  await t.settled();
  await page.locator('[data-action=open-cart]').click();
  await page.locator('[data-action=close-window]').click();
  await t.settled();
  const moved = [(await block()).count, await ids(), await search.inputValue()];
  await search.fill('');
  await t.settled();
  const activePhoto = async () => {
    const list = (await agent('orders.list')).orders.filter(order => ACTIVE.includes(order.status)).sort((one, two) => Date.parse(one.estimated_delivery_at) - Date.parse(two.estimated_delivery_at));
    if (!list.length) return null;
    const { order } = await agent('orders.get', { order_id: list[0].id });
    return firstPhoto(order);
  };
  const vegan = soonest('o-9');
  byId(vegan.restaurants, shop).cuisines = [...byId(vegan.restaurants, shop).cuisines, 'vegan'];
  await load(vegan);
  const versions = () => page.evaluate(id => ({ home: document.querySelector('[data-home-order] > img')?.dataset.photoId ?? null, card: [...document.querySelectorAll('[data-list=restaurants] [data-restaurant-id="' + id + '"]')].map(card => [card.querySelector('img')?.dataset.photoId ?? null, card.querySelector('[data-cuisines]').textContent]) }), shop);
  const wantMix = await activePhoto();
  const mixStart = await versions(), accountReads = t.sent('plateway.account.get').length;
  const lastBase = await t.holdAfterReply(call => call.name === 'plateway.restaurants.search' && !('text' in call.arguments) && !('cuisine' in call.arguments));
  await refresh.click();
  await lastBase.arrived;
  await t.loadSeed({ data: soonest('o-9'), policies, request_id: 'web-home-' + (seeds += 1) });
  await lastBase.release();
  await t.settled();
  const fresh = (await agent('restaurants.get', { restaurant_id: shop })).restaurant, card4 = (await agent('restaurants.search', { address_id: home.id })).restaurants.find(r => r.id === shop);
  const mixed = [t.sent('plateway.account.get').length - accountReads, mixStart, await versions()];
  check('A load started during another one wins without losing the earlier choice, a change during a Refresh is never mixed into Home, and a search typed during a Refresh shows only its results, also after the page is drawn again; Home’s thumbnail, which comes from its order’s own first dish, never changes with them, and the cards always come from one version', raced[0] === true && !same(alone, typed) && same(raced.slice(1, 4), [typed, 'true', 0]) && raced[4].every(rows => rows === shownBefore || rows === typed.join()) && raced[4].at(-1) === typed.join()
    && changed[0] === 3 && changed[1] === 'On the way' && changed[2].every(text => text === 'Preparing' || text === 'On the way') && changed[2].at(-1) === 'On the way'
    && same(moved, [0, (await agent('restaurants.search', { address_id: home.id, text: 'masa' })).restaurants.map(r => r.id), 'masa'])
    && same(mixed, [3, { home: wantMix, card: [[null, [...card4.cuisines, 'vegan'].join(', ')]] }, { home: wantMix, card: [[photoOf(card4), card4.cuisines.join(', ')]] }])
    && photoOf(fresh) !== null && firstPhoto(byId(fixture.orders, 'o-9')) !== null);
}

module.exports = { id: 'home', steps };
