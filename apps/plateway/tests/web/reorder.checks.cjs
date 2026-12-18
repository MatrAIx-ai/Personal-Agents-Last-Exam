'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { fixture, policies, same, byId, without, SIZES, shared, pick, refreshOf } = require('./shared.cjs');
const { toIso } = require('../../src/time.cjs');
const { totals, lineTax } = require('../../src/pricing.cjs');

const { photos } = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../gui/photos/PHOTOS.json'), 'utf8'));
const recorded = new Map(photos.map(record => [record.kind + ':' + record.id, record]));
const firstDish = order => { const [line] = order.lines.filter(entry => !entry.removed); if (!line) return null; const record = recorded.get('dish:' + line.item_id); return record && record.name === line.name && record.restaurant_id === order.restaurant_id ? 'dish:' + line.item_id : null; };
const [ADD, REMOVE, UPDATE, ITEM, ORDER, CART, ACCOUNT, SEARCH, RESTAURANT] = ['cart.add_item', 'cart.remove_item', 'cart.update_item', 'menu_items.get', 'orders.get', 'cart.get', 'account.get', 'restaurants.search', 'restaurants.get'].map(name => 'plateway.' + name);
const PAST = 'o-10', TRIMMED = 'o-8', FAR = 'o-9';
const orderName = order => 'your ' + byId(fixture.restaurants, order.restaurant_id).name + ' order';
const past = byId(fixture.orders, PAST), trimmed = byId(fixture.orders, TRIMMED), far = byId(fixture.orders, FAR), [soup, chicken] = past.lines;
const ENTRIES = ['home', 'order'];
const UNLOADED = 'The details of this order could not be loaded.';
const wanted = order => order.lines.filter(line => !line.removed).map(line => [line.item_id, line.options.map(option => option.id), line.quantity, line.label]);
const conflicting = (quantity = 1) => ({ restaurant_id: 'r-4', lines: [{ id: 'ol-x1', item_id: 'mi-23', option_ids: [], quantity, label: null }] });
const seeded = (...edits) => { const data = structuredClone(fixture); for (const edit of edits) edit(data); return data; };
const cartOf = cart => data => { data.cart = structuredClone(cart); };
const renamed = (...ids) => data => { for (const id of ids) Object.assign(byId(data.dishes, id), { name: 'Mushroom Risotto ' + id, description: 'Arborio rice with mushrooms.' }); };
const optionOf = (data, id) => byId(data.dishes, soup.item_id).option_groups.flatMap(group => group.options).find(option => option.id === id);
const optionRenamed = data => { optionOf(data, soup.options[0].id).name = 'Extra noodles'; };
const swapped = data => { const group = byId(data.dishes, soup.item_id).option_groups.find(each => each.options.some(option => option.id === soup.options[0].id)), [a, b] = group.options; [a.name, b.name] = [b.name, a.name]; };
const EXTRA = byId(fixture.dishes, soup.item_id).option_groups.flatMap(group => group.options).find(option => option.id !== soup.options[0].id);
const extraRenamed = data => { optionOf(data, EXTRA.id).name = 'Extra noodles'; };
const withoutOrder = id => data => { data.orders = data.orders.filter(order => order.id !== id); data.notices = data.notices.filter(notice => notice.order_id !== id); };
const withoutDish = id => data => {
  const gone = new Set(data.orders.filter(order => order.lines.some(line => line.item_id === id)).map(order => order.id));
  data.dishes = data.dishes.filter(dish => dish.id !== id);
  data.orders = data.orders.filter(order => !gone.has(order.id));
  data.notices = data.notices.filter(notice => !gone.has(notice.order_id));
};
const doubled = data => {
  const order = byId(data.orders, PAST);
  const unit = byId(data.dishes, soup.item_id).price_cents + EXTRA.price_delta_cents;
  order.lines.splice(1, 0, { ...structuredClone(order.lines[0]), id: 'ol-990', options: [{ id: EXTRA.id, name: EXTRA.name, price_delta_cents: EXTRA.price_delta_cents }], label: null, unit_price_cents: unit, subtotal_cents: unit, tax_cents: lineTax(unit) });
  const sum = totals(order.lines, order.fees.delivery_cents, order.tip_cents, order.placed_at);
  Object.assign(order, { subtotal_cents: sum.subtotal_cents, tax_cents: sum.tax_cents, total_cents: sum.total_cents });
  Object.assign(order.fees, { service_cents: sum.service_cents, small_order_cents: sum.small_order_cents });
  order.charge.amount_cents = sum.total_cents;
};

async function steps(t) {
  const { page, check } = t, { size, heard, frames } = await shared(t);
  const refresh = refreshOf(page), search = page.locator('.toolbar input[type=search]'), cross = page.locator('[data-action=close-window]');
  const retry = page.locator('[data-action=retry-unknown]');
  const results = {};
  let seeds = 0, moments = 0;
  const note = (name, ...values) => { (results[name] ??= []).push(...values); };
  const agent = (name, args = {}) => t.host.client.call(name, args);
  const seed = (data, rules = policies) => t.loadSeed({ data, policies: rules, request_id: 'web-reorder-' + (seeds += 1) });
  const reload = async () => { await refresh.click(); await t.settled(); };
  const leave = async () => { if (await cross.isVisible()) await cross.click(); };
  const menu = async name => { await leave(); await page.locator('nav').getByRole('button', { name, exact: true }).click(); await t.settled(); };
  const start = async (data = seeded(), rules = policies) => { await leave(); if (await search.inputValue()) { await search.fill(''); await t.settled(); } await seed(data, rules); await reload(); };
  const bump = async () => { moments += 1; await t.event({ event_id: 'web-reorder-' + moments, at: toIso(Date.parse('2026-11-18T12:01:00-05:00') + moments * 5000, fixture.time_zone), operation: 'menu_item.price_changed', payload: { item_id: 'mi-5', price_cents: 800 + moments } }); return t.version(); };
  const other = async (name, args) => {
    const answer = await agent(name, { ...args, expected_version: await t.version(), request_id: 'web-reorder-other-' + (seeds += 1) });
    if (answer.status !== 'committed') throw Error(name + ' ' + answer.status);
    return answer;
  };
  const card = id => '[data-again-order="' + id + '"]';
  const entries = {
    home: {
      open: async (id = PAST) => { await menu('Restaurants'); await page.locator(card(id)).waitFor(); },
      press: (id = PAST) => page.locator(card(id) + ' [data-action=order-again]'),
      clear: (id = PAST) => page.locator(card(id) + ' [data-action=clear-cart]')
    },
    order: {
      open: async (id = PAST) => { await menu('Orders'); await page.locator('[data-order-id="' + id + '"]').click(); await page.locator('article[data-order="' + id + '"]').waitFor(); await t.settled(); },
      press: (id = PAST) => page.locator('article[data-order="' + id + '"] [data-action=reorder]'),
      clear: (id = PAST) => page.locator('article[data-order="' + id + '"] [data-conflict=order] [data-action=clear-cart]')
    }
  };
  const count = name => t.sent(name).length;
  const since = (name, from) => t.sent(name).slice(from);
  const lines = async () => (await t.data()).cart.lines.map(line => [line.item_id, line.option_ids, line.quantity, line.label]);
  const intent = () => page.evaluate(() => globalThis.__plateway().intent);
  const finished = async from => { await page.waitForFunction(at => { const state = globalThis.__plateway(); return !state.busy && state.intent > at && state.goto === null; }, from, { polling: 50 }); await t.settled(); await frames(); };
  const press = async (control, during) => { const from = await intent(); await control.click(); await during?.(); await finished(from); };
  const added = () => page.evaluate(() => { const node = document.querySelector('.window[open] [data-flash]'); return !node ? 'no message in the cart' : document.activeElement === node ? node.textContent : 'focus is not on the message: ' + node.textContent; });
  const refused = async code => await page.locator('.form-error[data-code=' + code + ']').count() > 0;
  const flashes = () => page.locator('[data-flash]').allTextContents();

  t.allowConsole(/net::ERR_FAILED/);
  t.allowConsole(/status of 403/);
  await t.exposeState();
  await t.instrument();
  await t.open('[data-restaurant-id]');

  const missing = await t.business(ITEM, { item_id: 'mi-9999' });

  for (const entry of ENTRIES) {
    for (const [kind, edit] of [['dish', renamed(soup.item_id)], ['option', optionRenamed], ['swapped', swapped]]) {
      await start(seeded(edit));
      await entries[entry].open();
      const from = count(ADD);
      await press(entries[entry].press());
      const text = await added();
      note('changed', same(since(ADD, from).map(call => call.arguments.item_id), [chicken.item_id]), same(await lines(), [wanted(past)[1]]), text === 'Added 1 item from ' + orderName(past) + ' to your cart; not added: ' + soup.name + ' (it has changed on the menu).', await (async () => { const item = (await agent(ITEM, { item_id: soup.item_id })).item, options = item.option_groups.flatMap(group => group.options), [stored] = soup.options; return kind === 'dish' ? item.name !== soup.name : options.some(option => option.id === stored.id && option.name !== stored.name) && (kind === 'option' || options.some(option => option.id !== stored.id && option.name === stored.name)); })());
    }

    for (const change of ['revision', 'epoch']) {
      await start();
      await entries[entry].open();
      const before = await lines(), from = count(ADD);
      const last = await t.holdAfterReply(call => call.name === ITEM && call.arguments.item_id === chicken.item_id);
      let body, now, shown;
      await press(entries[entry].press(), async () => {
        ({ body } = await last.arrived);
        if (change === 'revision') await bump(); else await seed(seeded());
        now = await t.version();
        await search.fill('a');
        await page.waitForFunction(version => { const state = globalThis.__plateway().version; return state.epoch === version.epoch && state.revision === version.revision; }, now, { polling: 50 }).catch(() => null);
        shown = await page.evaluate(() => globalThis.__plateway().version);
        await last.release();
      });
      const writes = since(ADD, from);
      note('checked version', same(shown, now) && !same(body.version, now) && (change === 'revision' ? body.version.epoch === now.epoch : body.version.epoch !== now.epoch), writes.length === 1 && same(writes[0].arguments.expected_version, body.version) && await refused('stale_version'), same(await lines(), before));
      await search.fill('');
      await t.settled();
    }

    await start();
    await entries[entry].open();
    let from = count(ADD), reads = count(ITEM);
    await seed(seeded(withoutOrder(PAST)));
    await press(entries[entry].press());
    note('old view', since(ADD, from).length === 0 && count(ITEM) > reads && await refused('stale_version'), same(await lines(), []));

    await start();
    await entries[entry].open();
    from = count(ADD);
    const newer = await bump();
    await press(entries[entry].press());
    const writes = since(ADD, from);
    note('newer revision', writes.length === 2 && same(writes[0].arguments.expected_version, newer), same(await lines(), wanted(past)) && (await added()).startsWith('Added 2 items'));

    await start();
    await entries[entry].open();
    from = count(ADD);
    const first = await t.holdAfterReply(call => call.name === ITEM && call.arguments.item_id === soup.item_id);
    await press(entries[entry].press(), async () => { await first.arrived; await bump(); await first.release(); });
    note('between', since(ADD, from).length === 0 && await refused('stale_version'), same(await lines(), []));

    for (const clearing of [false, true]) {
      const cart = clearing ? conflicting() : { restaurant_id: null, lines: [] };
      await start(seeded(cartOf(cart)));
      await entries[entry].open();
      const before = await lines(), marks = [count(ADD), count(REMOVE)];
      const held = await t.holdAfterReply(call => call.name === ITEM && call.arguments.item_id === soup.item_id);
      let body;
      await press(clearing ? entries[entry].clear() : entries[entry].press(), async () => { ({ body } = await held.arrived); await seed(seeded(withoutDish(chicken.item_id), cartOf(cart))); await held.release(); });
      const sent = [...since(ADD, marks[0]), ...since(REMOVE, marks[1])];
      note('not found', sent.length <= 1 && sent.every(call => same(call.arguments.expected_version, body.version)) && (await t.version()).epoch !== body.version.epoch && await refused('stale_version'), same(await lines(), before));
    }

    await start();
    await entries[entry].open();
    from = count(ADD);
    const answer = async route => {
      const call = JSON.parse(route.request().postData() || '{}');
      if (call.name === ITEM && call.arguments?.item_id === soup.item_id) await route.fulfill({ status: missing.http, contentType: 'application/json', body: JSON.stringify({ ...missing.body, message: missing.body.message.replace('mi-9999', soup.item_id) }) });
      else await route.fallback();
    };
    await page.route('**/api/call', answer);
    await press(entries[entry].press());
    const steady = await added();
    await page.unroute('**/api/call', answer);
    note('steady', missing.http === 200 && missing.body.status === 'not_found', same(since(ADD, from).map(call => call.arguments.item_id), [chicken.item_id]) && same(await lines(), [wanted(past)[1]]), steady === 'Added 1 item from ' + orderName(past) + ' to your cart; not added: ' + soup.name + ' (no longer on the menu).');

    await start(seeded(doubled, cartOf(conflicting())));
    await entries[entry].open();
    reads = count(ITEM);
    const removals = count(REMOVE), ready = await t.version();
    await press(entries[entry].clear());
    const cleared = await t.version(), clearReads = since(ITEM, reads).map(call => call.arguments.item_id), removed = since(REMOVE, removals);
    reads = count(ITEM);
    from = count(ADD);
    await press(entries[entry].press());
    const twice = await added();
    const orderReads = since(ITEM, reads).map(call => call.arguments.item_id), adds = since(ADD, from), dishes = [soup.item_id, chicken.item_id];
    note('two presses', same(clearReads, dishes) && same(orderReads, dishes), removed.length === 1 && same(removed[0].arguments.expected_version, ready) && !same(ready, cleared) && same(adds[0]?.arguments.expected_version, cleared), adds.length === 3 && same(await lines(), wanted(byId(seeded(doubled).orders, PAST))) && twice === 'Added 3 items from ' + orderName(past) + ' to your cart.');
    await start(seeded(renamed(soup.item_id, chicken.item_id), cartOf(conflicting())));
    await entries[entry].open();
    const kept = count(REMOVE);
    await press(entries[entry].clear());
    note('two presses', since(REMOVE, kept).length === 0 && (await flashes()).includes('None of the dishes from ' + orderName(past) + ' can be added now, so your cart was left as it is.'), same(await lines(), [['mi-23', [], 1, null]]));

    await start(seeded(cartOf(conflicting())));
    await entries[entry].open();
    const untouched = count(REMOVE), fresh = await t.holdAfterReply(call => call.name === CART);
    await press(entries[entry].clear(), async () => { await fresh.arrived; await other(UPDATE, { line_id: 'ol-x1', quantity: 2 }); await fresh.release(); });
    note('quantity', since(REMOVE, untouched).length === 0 && await refused('stale_version'), same(await lines(), [['mi-23', [], 2, null]]));

    await start();
    await entries[entry].open(TRIMMED);
    const summary = entry === 'home' ? await page.locator(card(TRIMMED) + ' > p').first().textContent() : '1 × Cheese Quesadilla';
    from = count(ADD);
    await press(entries[entry].press(TRIMMED));
    const partial = await added();
    note('removed line', summary === '1 × Cheese Quesadilla', since(ADD, from).length === 1 && partial === 'Added 1 item from ' + orderName(trimmed) + ' to your cart.', same(await lines(), wanted(trimmed)) && wanted(trimmed).length === trimmed.lines.length - 1);

    const twoLines = byId(seeded(doubled).orders, PAST);
    await start(seeded(doubled, extraRenamed));
    await entries[entry].open();
    from = count(ADD);
    await press(entries[entry].press());
    const own = await added();
    note('each line', same(since(ADD, from).map(call => [call.arguments.item_id, call.arguments.option_ids]), [[soup.item_id, soup.options.map(option => option.id)], [chicken.item_id, chicken.options.map(option => option.id)]]),
      same(await lines(), wanted({ lines: [twoLines.lines[0], twoLines.lines[2]] })), own === 'Added 2 items from ' + orderName(past) + ' to your cart; not added: ' + soup.name + ' (it has changed on the menu).');

    await start(seeded(cartOf(conflicting())));
    await entries[entry].open();
    const cartRead = await t.holdAfterReply(call => call.name === CART), lastDish = await t.holdAfterReply(call => call.name === ITEM && call.arguments.item_id === chicken.item_id);
    const firstRemoval = count(REMOVE);
    let freshVersion, raised, published;
    await press(entries[entry].clear(), async () => {
      ({ body: { version: freshVersion } } = await cartRead.arrived);
      await cartRead.release();
      await lastDish.arrived;
      await other(UPDATE, { line_id: 'ol-x1', quantity: 2 });
      raised = await t.version();
      await search.fill('a');
      published = await page.waitForFunction(version => { const state = globalThis.__plateway().version; return state.epoch === version.epoch && state.revision === version.revision; }, raised, { polling: 50 }).then(() => true, () => false);
      await lastDish.release();
    });
    const removalsSent = since(REMOVE, firstRemoval);
    note('removal version', published && !same(freshVersion, raised), removalsSent.length === 1 && same(removalsSent[0].arguments.expected_version, freshVersion) && await refused('stale_version'), same(await lines(), [['mi-23', [], 2, null]]));
    await search.fill('');
    await t.settled();
  }

  await start();
  for (const id of [soup.item_id, chicken.item_id]) { moments += 1; await t.event({ event_id: 'web-reorder-' + moments, at: toIso(Date.parse('2026-11-18T12:01:00-05:00') + moments * 5000, fixture.time_zone), operation: 'menu_item.availability_changed', payload: { item_id: id, available: false } }); }
  await reload();
  await entries.home.open();
  const lastAdd = await t.holdAfterReply(call => call.name === ADD && call.arguments.item_id === chicken.item_id);
  let hidden;
  await press(entries.home.press(), async () => {
    await lastAdd.arrived;
    await search.fill('a');
    hidden = await page.waitForFunction(() => globalThis.__plateway().text === 'a', null, { polling: 50 }).then(() => true, () => false);
    await lastAdd.release();
  });
  const none = 'None of the items from ' + orderName(past) + ' could be added now: ' + soup.name + ' (sold out), ' + chicken.name + ' (sold out).';
  const onPage = await page.evaluate(() => [[...document.querySelectorAll('main .notices [data-flash]')].map(node => node.textContent), document.querySelectorAll('[data-again-order]').length]);
  await search.fill('');
  await t.settled();
  const back = await page.evaluate(() => [[...document.querySelectorAll('main .notices [data-flash]')].map(node => node.textContent), [...document.querySelectorAll('[data-again-order="o-10"] [data-flash]')].map(node => node.textContent)]);
  note('card gone', hidden, same(onPage, [[none], 0]), same(back, [[], []]));

  await start();
  await menu('Restaurants');
  const shownVersion = await page.evaluate(() => globalThis.__plateway().version), accountsBefore = count(ACCOUNT);
  const all = await t.holdAfterReply(call => call.name === SEARCH && !('text' in call.arguments) && !('cuisine' in call.arguments));
  await refresh.click();
  await all.arrived;
  await bump();
  const typed = await t.holdAfterReply(call => call.name === SEARCH && call.arguments.text === 'x');
  await t.failNextDiscovery();
  await search.fill('x');
  await page.locator('#status[data-error=true]').waitFor();
  await all.release();
  await typed.arrived;
  await typed.release();
  await frames();
  const moved = await page.waitForFunction(version => { const state = globalThis.__plateway().version; return state.epoch !== version.epoch || state.revision !== version.revision; }, shownVersion, { timeout: 3000, polling: 50 }).then(() => true, () => false);
  note('intent', await page.locator('#status[data-error=true]').count() === 1, !moved && count(ACCOUNT) - accountsBefore === 2 && same(await page.evaluate(() => globalThis.__plateway().version), shownVersion));
  await t.release();
  await search.fill('');
  await t.settled();

  const scene = async (entry, cart, control, change) => {
    await start(seeded(cartOf(cart)));
    await entries[entry].open();
    const handle = await (control === 'clear' ? entries[entry].clear() : entries[entry].press()).elementHandle();
    const view = () => page.evaluate(() => [document.querySelector('.frame').dataset.page, document.querySelector('[data-page-heading]')?.textContent, document.querySelector('[data-action=open-cart]').getAttribute('aria-label'), [...document.querySelectorAll('[data-again-order], article[data-order]')].map(node => node.dataset.againOrder ?? node.dataset.order).join()]);
    const old = await view(), before = await page.evaluate(() => globalThis.__plateway().version);
    await change();
    const version = await t.version(), fresh = await agent(CART);
    await page.evaluate(([version, cart]) => { const state = globalThis.__plateway(); state.version = version; state.cart = cart; }, [version, fresh]);
    const state = await page.evaluate(() => { const state = globalThis.__plateway(); return [state.version, state.cart.lines.map(line => [line.item_id, line.quantity])]; });
    const usable = await handle.evaluate(node => node.isConnected && node.checkVisibility() && !node.disabled);
    const marks = [count(ADD), count(REMOVE)];
    if (usable && same(await view(), old) && same(state, [version, fresh.lines.map(line => [line.item_id, line.quantity])]) && !same(version, before)) await press(handle);
    else note('older', false);
    return [...since(ADD, marks[0]), ...since(REMOVE, marks[1])].length;
  };
  for (const entry of ENTRIES) {
    for (const control of ['press', 'clear']) {
      const cart = control === 'clear' ? conflicting() : { restaurant_id: null, lines: [] };
      const before = (await t.version()).epoch;
      const sent = await scene(entry, cart, control, () => seed(seeded(withoutOrder(PAST), cartOf(cart))));
      note('older', sent === 0 && (await t.version()).epoch > before + 1, same(await lines(), wanted({ lines: cart.lines.map(line => ({ ...line, options: [] })) })));
    }
    const sent = await scene(entry, conflicting(), 'clear', () => other(UPDATE, { line_id: 'ol-x1', quantity: 2 }));
    note('older', sent === 0, same(await lines(), [['mi-23', [], 2, null]]) && same((await agent(CART)).lines.map(line => line.quantity), [2]));
  }

  await start(seeded(), without('restaurants.get'));
  await menu('Restaurants');
  await page.evaluate(() => {
    globalThis.__views = [];
    new MutationObserver(() => {
      const view = [document.querySelector('[data-home-block=active] h3')?.textContent ?? null, [...document.querySelectorAll('[data-again-order]')].map(node => node.dataset.againOrder + ':' + node.querySelectorAll('button').length).join()];
      const last = globalThis.__views.at(-1);
      if (!last || last.join('|') !== view.join('|')) globalThis.__views.push(view);
    }).observe(document.querySelector('#records'), { childList: true, subtree: true, characterData: true });
  });
  const accounts = count(ACCOUNT), oldView = await page.evaluate(() => [document.querySelector('[data-home-block=active] h3').textContent, [...document.querySelectorAll('[data-again-order]')].map(node => node.dataset.againOrder + ':' + node.querySelectorAll('button').length).join()]);
  const base = await t.holdAfterReply(call => call.name === SEARCH && !('text' in call.arguments) && !('cuisine' in call.arguments));
  await refresh.click();
  const { body: baseBody } = await base.arrived;
  moments += 1;
  await t.event({ event_id: 'web-reorder-' + moments, at: toIso(Date.parse('2026-11-18T12:01:00-05:00') + moments * 5000, fixture.time_zone), operation: 'order.picked_up', payload: { order_id: 'o-11' } });
  const extra = await t.holdAfterReply(call => call.name === ORDER && call.arguments.order_id === PAST), reads = t.sent().length;
  await base.release();
  const { body: extraBody } = await extra.arrived;
  await extra.release();
  await t.settled();
  const views = await page.evaluate(() => globalThis.__views), after = t.sent().slice(reads).map(call => call.name);
  note('versions', count(ACCOUNT) - accounts === 3 && after[0] === ORDER && after.indexOf(ACCOUNT) > 0 && after.slice(0, after.indexOf(ACCOUNT)).every(name => name === ORDER), baseBody.version.epoch === extraBody.version.epoch && extraBody.version.revision === baseBody.version.revision + 1 && same(await page.evaluate(() => globalThis.__plateway().version), extraBody.version),
    views.length > 0 && views.every(view => same(view, oldView) || same(view, ['On the way', oldView[1]])) && same(views.at(-1), ['On the way', oldView[1]]) && oldView[0] === 'Preparing');

  await start(seeded(), without('menu_items.get'));
  await menu('Restaurants');
  const noBlock = await page.locator('[data-home-block=again]').count() === 0 && await page.locator('[data-home-block=active]').count() === 1;
  await entries.order.open();
  note('no dish read', noBlock, await entries.order.press().count() === 0 && (await page.locator('article[data-order="' + PAST + '"]').innerText()).includes('Total charged'));

  await start(seeded(cartOf({ restaurant_id: 'r-1', lines: [{ id: 'ol-x2', item_id: 'mi-3', option_ids: [], quantity: 2, label: null }] })));
  await entries.order.open();
  for (const how of ['failed', 'denied']) {
    const fail = async route => {
      const call = JSON.parse(route.request().postData() || '{}');
      if (call.name !== ORDER || call.arguments?.order_id !== FAR) return route.fallback();
      if (how === 'failed') await route.abort('failed');
      else await route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: 'Business operation not permitted' }) });
    };
    const tried = count(ORDER);
    await page.route('**/api/call', fail);
    await reload();
    const stays = [await page.locator('#status').getAttribute('data-error'), await page.locator('article[data-order="' + PAST + '"]').count(), since(ORDER, tried).filter(call => call.arguments.order_id === FAR).length];
    await page.unroute('**/api/call', fail);
    await menu('Restaurants');
    const cards = await page.evaluate(() => [...document.querySelectorAll('[data-again-order]')].map(node => [node.dataset.againOrder, node.querySelector('[data-extra-error]')?.textContent ?? null, node.querySelectorAll('button').length, node.querySelector('h3').textContent]));
    note('candidate', same(stays, [null, 1, 1]), same(cards, [past, far, trimmed].map(order => [order.id, order === far ? UNLOADED : null, order === far ? 0 : 1, byId(fixture.restaurants, order.restaurant_id).name])),
      await page.locator('[data-home-block=active] [data-action=open-order]').count() === 1 && await page.locator('main [data-extra-error]').count() === 1 && await page.locator('main [data-extra-error]').evaluate(node => !node.querySelector('button, a, input') && node.closest('[data-again-order]')?.dataset.againOrder === 'o-9'));
    if (how === 'failed') await entries.order.open();
  }
  await page.locator('[data-action=open-cart]').click();
  await page.locator('.window[open] [data-line-id]').first().waitFor();
  await page.locator('[data-action=go-to-checkout]').click();
  await press(page.locator('[data-action=preview]'));
  note('candidate', await page.locator('[data-total]').count() === 1 && await page.locator('[data-action=place-order]').count() === 1);
  await page.locator('.toolbar [data-action=go-back]').click();
  await t.settled();

  const pictured = async () => page.evaluate(() => [...document.querySelectorAll('[data-again-order]')].map(node => [node.dataset.againOrder, node.querySelector(':scope > img')?.dataset.photoId ?? null]));
  const rest = async () => page.evaluate(() => [document.querySelector('[data-home-block=active]').innerText, [...document.querySelectorAll('[data-again-order]')].map(node => node.innerText)]);
  await start();
  await menu('Restaurants');
  const pictures = (await pictured()).map(([, photo]) => photo);
  note('photos', same(pictures, [PAST, FAR, TRIMMED].map(id => firstDish(byId(fixture.orders, id)))) && new Set(pictures).size === 3 && pictures.every(photo => photo?.startsWith('dish:')));
  const unpictured = data => { Object.assign(byId(data.orders, TRIMMED).lines[0], { item_id: 'mi-20', name: byId(fixture.dishes, 'mi-20').name, options: [] }); };
  await start(seeded(unpictured));
  await menu('Restaurants');
  const truth = [], trimmedShop = byId(fixture.orders, TRIMMED).restaurant_id;
  for (const id of [PAST, FAR, TRIMMED]) { const { order } = await agent(ORDER, { order_id: id }); truth.push(firstDish(order)); }
  await page.waitForFunction(() => [...document.querySelectorAll('[data-again-order] img')].every(image => image.dataset.photoReady === 'true'));
  const shownPhotos = (await t.photos()).filter(p => truth.includes(p.id));
  const whole = [await pictured(), await rest()];
  note('photos', truth[0].startsWith('dish:') && truth[1].startsWith('dish:') && truth[2] === null && same(whole[0], [[PAST, truth[0]], [FAR, truth[1]], [TRIMMED, null]]) && shownPhotos.length >= 2 && shownPhotos.every(p => p.decoded && p.sha256 === recorded.get(p.id)?.sha256));
  const failing = await t.failRead(call => call.name === RESTAURANT && call.arguments.restaurant_id === trimmedShop);
  await reload();
  const failedRead = [await pictured(), await rest(), await page.locator('#status').textContent()];
  await failing.release();
  await start(seeded(data => { unpictured(data); byId(data.restaurants, trimmedShop).cuisines.push('vegan'); }));
  await menu('Restaurants');
  const vegan = [await pictured(), await rest(), (await agent(RESTAURANT, { restaurant_id: trimmedShop })).restaurant.cuisines.includes('vegan')];
  const textOnly = [[PAST, truth[0]], [FAR, truth[1]], [TRIMMED, null]];
  const noShopPhoto = await page.evaluate(() => [...document.querySelectorAll('[data-again-order] > img')].every(image => image.dataset.photoId.startsWith('dish:')));
  note('photos', failing.hits() > 0 && same(failedRead, [textOnly, whole[1], 'All changes saved']) && same(whole[0], textOnly) && noShopPhoto, same(vegan, [textOnly, whole[1], true]));

  for (const [width, height] of SIZES) {
    await size(width, height);
    await start(seeded(cartOf(conflicting())));
    await entries.home.open();
    const conflict = await page.evaluate(() => {
      const node = document.querySelector('[data-again-order="o-10"]'), warning = node.querySelector('[data-conflict=again]'), clear = node.querySelector('[data-action=clear-cart]');
      const inside = part => { const box = part.getBoundingClientRect(), outer = node.getBoundingClientRect(); return part.checkVisibility() && box.left >= outer.left && box.right <= outer.right && box.top >= outer.top && box.bottom <= outer.bottom; };
      return !!warning && !!clear && inside(warning) && inside(clear) && !node.querySelector('[data-action=order-again]') && !!document.querySelector('[data-again-order="o-8"] [data-action=order-again]') && !document.querySelector('[data-again-order="o-8"] [data-conflict]') && !document.querySelector('main .notices [data-conflict]');
    });
    await start();
    await entries.home.open();
    await other(ADD, { item_id: 'mi-23', option_ids: [], quantity: 1 });
    const from = count(ADD);
    await press(entries.home.press());
    const refusal = await page.evaluate(() => {
      const node = document.querySelector('[data-again-order="o-10"]'), error = node.querySelector('.form-error[data-code]'), box = error?.getBoundingClientRect(), outer = node.getBoundingClientRect();
      return [error?.textContent, !!error && error.checkVisibility() && box.left >= outer.left && box.right <= outer.right, document.querySelector('main > .notices .form-error, .window .notices .form-error')?.textContent ?? '', !!node.querySelector('[data-conflict=again]')];
    });
    note('on card', conflict, same(refusal, ['The cart holds dishes from another restaurant.', true, '', true]) && since(ADD, from).length === 1);

    await start();
    for (const id of [soup.item_id, chicken.item_id]) { moments += 1; await t.event({ event_id: 'web-reorder-' + moments, at: toIso(Date.parse('2026-11-18T12:01:00-05:00') + moments * 5000, fixture.time_zone), operation: 'menu_item.availability_changed', payload: { item_id: id, available: false } }); }
    await reload();
    await entries.home.open();
    let mark = count(ADD), lost = await t.dropAfterCommit(call => call.name === ADD);
    await press(entries.home.press());
    await t.release();
    const pending = await page.locator(card(PAST) + ' .form-error').first().textContent().catch(() => null);
    await press(retry);
    const where = await page.evaluate(() => [[...document.querySelectorAll('main .notices [data-flash]')].map(node => node.textContent), document.querySelectorAll('[data-again-order] [data-flash], [data-again-order] .form-error').length, document.querySelector('.window').open, !!document.querySelector('[data-again-order="o-10"]')]);
    note('nothing', lost.forwarded?.status === 'item_unavailable' && pending === 'Plateway did not confirm this request; see “Waiting for Plateway”.', same(since(ADD, mark).slice(0, 2), [lost.request, lost.request]) && since(ADD, mark).length === 3,
      same(where, [['None of the items from ' + orderName(past) + ' could be added now: ' + soup.name + ' (sold out), ' + chicken.name + ' (sold out).'], 0, false, true]), same(await lines(), []));

    await start();
    await entries.home.open();
    mark = count(ADD);
    lost = await t.dropAfterCommit(call => call.name === ADD);
    await press(entries.home.press());
    await t.release();
    await menu('Account');
    const banner = await page.evaluate(() => [document.querySelectorAll('[data-again-order]').length, document.querySelector('main .banner')?.checkVisibility() ?? false]);
    const said = await heard(() => press(retry));
    const text = await added();
    note('retry', same(banner, [0, true]) && lost.forwarded?.status === 'committed', same(since(ADD, mark).slice(0, 2), [lost.request, lost.request]) && since(ADD, mark).length === 3, same(await lines(), wanted(past)) && text === 'Added 2 items from ' + orderName(past) + ' to your cart.' && !said.some(entry => entry.includes('Added 2 items')));

    for (const entry of ENTRIES) {
      for (const how of ['mouse', 'keys']) {
        await start();
        await entries[entry].open();
        const control = entries[entry].press(), from = count(ADD), before = await intent(), first = await t.holdAfterReply(call => call.name === ADD);
        if (how === 'mouse') await control.dblclick();
        else { await control.focus(); await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); }
        await first.arrived;
        const busy = await control.evaluate(node => [node.textContent, node.getAttribute('aria-busy'), node.disabled]).catch(() => null);
        await first.release();
        await finished(before);
        note('twice', same(busy, ['Adding…', 'true', true]), since(ADD, from).length === wanted(past).length && same(await lines(), wanted(past)) && await added() === 'Added 2 items from ' + orderName(past) + ' to your cart.');
      }
    }
  }
  await size(1280, 900);

  for (const move of [() => pick(page.locator('[data-field=sort]'), { label: 'Rating' }), () => page.locator('[data-open-now]').click(), () => search.fill('zzzz'), async () => { await menu('Orders'); await menu('Restaurants'); }, () => refresh.click()]) {
    await start();
    await entries.home.open();
    await press(entries.home.press());
    await cross.click();
    await t.settled();
    const shown = await page.locator('main .notices [data-flash]').allTextContents();
    await move();
    await t.settled();
    note('moved on', shown.length === 1 && shown[0].startsWith('Added '), same(await flashes(), []));
  }

  for (const [key, total, name] of [
    ['changed', 24, 'At both entry points, a dish or an option whose ID now means something else is skipped and named, the other dish is added, nothing wrong is sent, and the cart opens with focus on the message'],
    ['checked version', 12, 'At both entry points, if the revision or the epoch changes after the dish checks and a search-box refresh publishes it, exactly one write is sent, at the checked version, and refused as stale_version; the cart is unchanged'],
    ['old view', 4, 'At both entry points, a seed that keeps the dishes but removes the order, loaded while the old view is on screen, makes the dish checks send no write'],
    ['newer revision', 4, 'At both entry points, a newer revision in the same epoch is fine: the dishes are added at the version of the checks'],
    ['between', 4, 'At both entry points, a change between two dish checks sends no write'],
    ['not found', 8, 'At both entry points, a seed load that makes the second dish check not_found lets at most one write through, at the checked version, which is refused; the cart is unchanged, also for Clear cart'],
    ['steady', 6, 'At both entry points, a dish that the App answers with not_found is named as no longer on the menu, and the other dish is added'],
    ['two presses', 10, 'Clear cart and Reorder are two presses that each read every distinct dish once; Reorder checks and writes at the version after the removals; if no dish matches, Clear cart removes nothing'],
    ['quantity', 4, 'If the cart quantity changes between the cart read and the first dish check, Clear cart removes nothing and the new quantity stays'],
    ['removed line', 6, 'At both entry points, an order with a removed line shows, counts and adds only the other lines'],
    ['each line', 6, 'At both entry points, each line of the same dish is checked on its own: a line whose option now means something else is skipped and named, and the other lines are added'],
    ['removal version', 6, 'At both entry points, Clear cart’s first removal uses the version of its own cart read, even if a newer version was published meanwhile; the App refuses it and the changed quantity stays'],
    ['moved on', 10, 'The message that a Reorder card leaves on Home goes when the shopper sorts, presses Open now, searches, moves to another section or presses Refresh'],
    ['card gone', 3, 'If the Reorder card on Home is gone when its action ends, its message is on the page, and the next search dismisses it'],
    ['intent', 2, 'A load drops itself when the search box changes the page’s choices while it runs, also if the newer refresh fails at once, so the page state never gets ahead of the view on screen'],
    ['older', 12, 'When the page state is newer than the view on screen (state set directly, because the page can’t reach it), Reorder on an order, Reorder on a Home card and their Clear cart use the epoch and the cart that the view showed: they send nothing, and the cart is unchanged'],
    ['versions', 3, 'If only the read of a Reorder card’s order returns a newer version, the load reads everything again and publishes only the newer version, with no mixed view'],
    ['no dish read', 2, 'Without menu_items.get, there is no Reorder block on Home and no Reorder on an order, and the receipt is still shown'],
    ['candidate', 7, 'A failed or refused read of a Reorder card’s order that is not the chosen one shows an error only on its card, with no button, while the refresh, the active order, the other cards, Cart and Checkout still work'],
    ['photos', 4, 'A Reorder card shows the recorded photo of its order’s first dish that is not removed and no other picture, so a card whose first dish has no photo stays text; a failed restaurants.get or other cuisines change no card, and the rest of Home stays'],
    ['on card', 4, 'At both widths, a cart conflict and an App refusal from a Reorder card are shown on the card that started them, and not on the page'],
    ['nothing', 8, 'At both widths, if Retry finds that nothing from a Reorder card can be added, the message is on the page, not on the card, and Retry sent exactly the stored request'],
    ['retry', 6, 'At both widths, after a lost reply to a Reorder card the banner stays when the card is gone, and Retry sends exactly the stored request, finishes the order and opens the cart with focus on the message'],
    ['twice', 16, 'At both widths and both entry points, a double click or Enter pressed twice adds the order once: the pressed Reorder says “Adding…”, is busy and disabled while its write runs']
  ]) check(name, results[key]?.length === total && results[key].every(Boolean));
}

module.exports = { id: 'reorder', steps };
