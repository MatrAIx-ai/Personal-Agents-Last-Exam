'use strict';
const { light, fixture, policies, same, byId, money, pictured, near, offered, groupsOf, simple, without, status, problem, working, saved, duplicate, WAIT, SIZES, shared, stepTo, refreshOf } = require('./shared.cjs');

const paid = group => group.options.find(option => option.price_delta_cents > 0);
const dish = fixture.dishes.find(record => pictured(record) && near(record) && offered(record) && groupsOf(record).filter(group => group.required).length > 1 && groupsOf(record).some(paid));
const plain = fixture.dishes.find(record => record.restaurant_id === dish.restaurant_id && !pictured(record) && simple(record) && groupsOf(record).length === 0);
const distant = fixture.dishes.find(record => record.restaurant_id !== dish.restaurant_id && near(record) && simple(record));
const shop = byId(fixture.restaurants, dish.restaurant_id);
const choices = dish.option_groups.filter(group => group.required).map(group => (paid(group) || group.options[0]).id);
const missing = dish.option_groups.find(group => group.required);
const extra = dish.option_groups.flatMap(group => group.options).filter(option => choices.includes(option.id)).reduce((sum, option) => sum + option.price_delta_cents, 0);
const lowest = dish.price_cents + dish.option_groups.reduce((sum, group) => sum + group.options.map(option => option.price_delta_cents).sort((a, b) => a - b).slice(0, group.min).reduce((all, cents) => all + cents, 0), 0);
const ADD = 'plateway.cart.add_item';

async function steps(t) {
  const { page, check } = t, { frames, size, whole, escape, heard, twice, waiting } = await shared(t);
  const refresh = refreshOf(page), search = page.locator('.toolbar input[type=search]');
  const cross = page.locator('[data-action=close-window]'), add = page.locator('[data-action=add-to-cart]'), retry = page.locator('[data-action=retry-unknown]'), dismiss = page.locator('[data-action=dismiss-unknown]');
  const label = page.locator('.window [data-field=label]'), card = item => page.locator('[data-item-id="' + item.id + '"]');
  const results = {};
  let seeds = 0, minute = 10;
  const note = (name, ...values) => { (results[name] ??= []).push(...values); };
  const menu = name => page.locator('nav').getByRole('button', { name, exact: true }).click();
  const base = edit => { const data = structuredClone(fixture); edit?.(data); return data; };
  const alone = edit => base(data => { Object.assign(data, { orders: [], notices: [] }); edit(byId(data.dishes, dish.id), data); });
  const seed = async (data = base(), rules = policies) => { await t.loadSeed({ data, policies: rules, request_id: 'web-window-' + (seeds += 1) }); };
  const change = (operation, payload) => t.event({ event_id: 'window-' + (minute += 1), at: '2026-11-18T12:' + minute + ':00-05:00', operation, payload });
  const reload = async () => { await refresh.click(); await t.settled(); };
  const leave = async () => { if (await cross.isVisible()) await cross.click(); };
  const visit = async ({ restaurant_id }) => {
    await leave();
    await menu('Restaurants');
    await page.locator('[data-restaurant-id="' + restaurant_id + '"]').click();
    await page.locator('article[data-restaurant="' + restaurant_id + '"]').waitFor();
    await t.settled();
  };
  const shown = async item => { await page.locator('.window[open] [data-dish="' + item.id + '"]').waitFor(); await t.settled(); };
  const open = async item => { await card(item).click(); await shown(item); };
  const start = async (item = dish, data = base()) => { await seed(data); await reload(); await visit(item); await open(item); };
  const scroll = y => page.locator('.window-body').evaluate((body, to) => { body.scrollTop = to; }, y);
  const fill = async () => {
    for (const id of choices) await page.locator('.window [data-option="' + id + '"]').check();
    await stepTo(page, '3');
    await label.fill('For Sam');
  };
  const draft = { chosen: choices, quantity: '3', label: 'For Sam' };
  const look = () => page.evaluate(() => {
    const windows = document.querySelectorAll('.frame dialog'), [root] = windows, node = document.activeElement, { dataset } = node, value = name => root.querySelector('[data-field=' + name + ']')?.value ?? null;
    const keys = ['windowHeading', 'menuHeading', 'pageHeading', 'flash', 'itemId', 'action', 'field', 'option'].filter(key => key in dataset).map(key => dataset[key] === 'true' ? key : key + ' ' + dataset[key]);
    return {
      open: windows.length === 1 && root.open && root.matches(':modal'), dish: root.querySelector('[data-dish]')?.dataset.dish ?? null, page: document.querySelector('.frame').dataset.page,
      draft: { chosen: [...root.querySelectorAll('input:checked')].map(input => input.value).filter(Boolean), quantity: value('quantity'), label: value('label') },
      focus: keys[0] ?? (node === document.body ? 'nothing' : node.getAttribute('aria-label') || node.textContent), outlined: node.matches(':focus-visible') && getComputedStyle(node).outlineStyle === 'solid', y: root.querySelector('.window-body').scrollTop, closed: globalThis.__closed
    };
  });
  const closed = async focus => { const now = await look(); return !now.open && now.dish === null && now.focus === focus; };

  t.allowConsole(/net::ERR_FAILED/);
  await t.open('[data-restaurant-id]');

  for (const [width, height] of SIZES) {
    await size(width, height);
    await seed();
    await reload();
    await visit(dish);
    await page.evaluate(() => { globalThis.__late = []; });
    await open(dish);
    await page.locator('.window [data-action=photo-source]').waitFor();
    const boxes = () => page.locator('.window *').evaluateAll(nodes => nodes.map(node => { const { x, y, width: w, height: h } = node.getBoundingClientRect(); return [x, y, w, h]; }));
    const early = await boxes(), waiting = await page.locator('.window img').evaluate(image => [image.naturalWidth, image.width > 300 && image.height > 100]);
    await page.evaluate(() => { const late = globalThis.__late; globalThis.__late = null; for (const show of late) show(); });
    await page.locator('.window img[data-photo-ready=true]').waitFor();
    note('late photo', same(waiting, [0, true]) && same(await boxes(), early));
    const shape = await page.evaluate(() => {
      const root = document.querySelector('.window'), box = root.getBoundingClientRect(), top = selector => Math.round(root.querySelector(selector).getBoundingClientRect().top);
      const [name, description, photo, credit, allergens, options, fields] = ['h2', 'h2 + p', 'img', 'img + [data-photo-credit]', '[data-photo-credit] + [data-allergens]', '[data-options-for]', '.line-fields'].map(top), [price, stepper, button] = ['.price', '.stepper', '[data-action=add-to-cart]'].map(selector => root.querySelector(selector).getBoundingClientRect());
      return {
        box: [box.x, box.y, box.width, box.height], behind: getComputedStyle(root, '::backdrop').backgroundColor, order: [name, description, photo, credit, allergens, options, fields].every((y, i, all) => i === 0 || y > all[i - 1]),
        beside: price.bottom <= button.top && stepper.right <= button.left && Math.abs((stepper.top + stepper.bottom) / 2 - (button.top + button.bottom) / 2) < 2 && button.bottom < box.bottom && button.width > box.width / 2, name: root.getAttribute('aria-labelledby') === root.querySelector('h2').id,
        parts: ['#status', '.notices', '[role=status].live'].map(selector => [document.querySelectorAll('main ' + selector).length, root.querySelectorAll(selector).length]), top: [...root.querySelector('.window-top').children].map(node => node.dataset.action).join() === 'close-window' && root.querySelector('.window-top').innerText.trim() === '', h1: document.querySelectorAll('h1').length, refresh: [...document.querySelectorAll('button')].filter(button => button.getAttribute('aria-label') === 'Refresh').map(button => root.contains(button))
      };
    });
    const fields = await page.evaluate(() => {
      const root = document.querySelector('.window'), group = root.querySelector('.line-fields'), input = root.querySelector('[data-field=label]'), box = node => node.getBoundingClientRect();
      return { columns: getComputedStyle(group).gridTemplateColumns.split(' ').length, group: Math.round(box(group).width), input: Math.round(box(input).width), selects: root.querySelectorAll('select').length };
    });
    note('label field', fields.columns === 1, fields.selects === 0, fields.input >= fields.group - 2, fields.input > 200);
    note('shape', same(shape.box, width === 390 ? [0, 0, 390, 844] : [360, 16, 560, 868]), shape.behind === 'rgba(0, 0, 0, 0.45)', shape.order, shape.beside, shape.name, same(shape.parts, [[0, 1], [0, 1], [1, 1]]), shape.top, shape.h1 === 1, same(shape.refresh, [false]), (await look()).focus === 'windowHeading');

    const { item } = await t.host.client.call('plateway.menu_items.get', { item_id: dish.id }), extras = item.option_groups.flatMap(group => group.options).filter(option => option.price_delta_cents);
    const prices = async () => [await page.locator('.price').innerText(), await add.innerText(), (await page.locator('.window').innerText()).match(/[+−]?\$[\d,.]+\d/g)];
    const unit = item.price_cents + item.option_groups.flatMap(group => group.options).filter(option => choices.includes(option.id)).reduce((sum, option) => sum + option.price_delta_cents, 0), low = item.price_cents + item.option_groups.reduce((sum, group) => sum + group.options.map(option => option.price_delta_cents).sort((a, b) => a - b).slice(0, group.min).reduce((all, cents) => all + cents, 0), 0);
    const before = await prices(), option = await page.locator('.window label', { has: page.locator('[data-option="' + extras[0].id + '"]') }).innerText();
    await fill();
    const { contains, may_contain: may } = item.allergens, allergens = [contains.length ? 'Contains ' + contains.join(', ') : '', may.length ? 'May contain ' + may.join(', ') : ''].filter(Boolean).join(' · ');
    note('allergens', allergens !== '' && same((await page.locator('.window [data-dish] > p').allInnerTexts()).filter(text => text.startsWith('Allergens')), ['Allergens: ' + allergens + '. This note is test data, not the restaurant’s.']));
    note('price', same(before, ['From ' + money(low) + ' each', 'Add to cart', [...extras.map(extra => '+' + money(extra.price_delta_cents)), money(low)]]), same(await prices(), [money(unit) + ' each', 'Add to cart · ' + money(unit * 3), [...extras.map(extra => '+' + money(extra.price_delta_cents)), money(unit), money(unit * 3)]]) && unit > low, option.startsWith(extras[0].name + '\n+' + money(extras[0].price_delta_cents)), same((await look()).draft, draft));

    await cross.click();
    note('closing', await closed('itemId ' + dish.id));
    await card(dish).focus();
    await page.keyboard.press('Enter');
    await shown(dish);
    const fresh = await look();
    note('closing', same(fresh.draft, { chosen: [], quantity: '1', label: '' }), fresh.focus === 'windowHeading' && fresh.outlined);
    await scroll(9999);
    await page.keyboard.press('Escape');
    note('closing', await closed('itemId ' + dish.id), (await look()).outlined);
    await size(width, 500);
    await page.evaluate(() => scrollTo(0, 0));
    await page.mouse.move(width / 2, 250);
    await page.mouse.wheel(0, 150);
    await page.waitForFunction(() => scrollY > 0).then(() => note('scrolls', true), () => note('scrolls', false));
    await size(width, height);
    await open(dish);
    note('closing', (await look()).y === 0);

    for (const y of [0, 9999]) {
      await scroll(y);
      const sent = t.sent().length, said = await heard(() => add.click());
      note('missing', same(said, [problem('Choose ' + missing.min + ' for ' + missing.name + '.')]), t.sent().length === sent, await whole('.window-foot [role=alert]'), await page.evaluate(() => {
        const [message, button] = ['.window-foot [role=alert]', '[data-action=add-to-cart]'].map(selector => document.querySelector(selector).getBoundingClientRect());
        return button.top - message.bottom >= 0 && button.top - message.bottom < 20;
      }));
    }
    await fill();
    await label.fill('x'.repeat(41));
    const unsent = t.sent().length;
    note('missing', same(await heard(() => add.click()), [problem('Labels are limited to 40 characters.')]), t.sent().length === unsent && (await t.data()).cart.lines.length === 0);

    await cross.click();
    await open(plain);
    const y = await page.evaluate(() => scrollY);
    for (const key of ['End', 'PageDown', 'Space']) { await page.keyboard.press(key); await frames(); }
    await page.mouse.move(20, 300);
    await page.mouse.wheel(0, 400);
    await frames();
    await page.mouse.click(36, height - 40);
    await search.evaluate(node => node.focus());
    const stops = [];
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      stops.push(await page.evaluate(() => { const node = document.activeElement; return node === document.body ? 'browser' : document.querySelector('.window').contains(node) ? 'window' : 'page'; }));
    }
    const behind = await look();
    note('behind', behind.open && behind.dish === plain.id && behind.page === 'restaurant', await page.evaluate(() => scrollY) === y, new Set(stops).has('window') && !stops.includes('page') && stops.filter(stop => stop === 'browser').length <= 3);
  }

  const long = 'W'.repeat(80), named = edit => base(data => { byId(data.dishes, dish.id).name = long; edit?.(data); });
  const inCart = data => { data.cart = { restaurant_id: shop.id, lines: [{ id: 'ol-window', item_id: plain.id, option_ids: [], quantity: 1, label: null }] }; };
  const typing = async () => { await fill(); await label.focus(); await scroll(9999); await frames(); return look(); };
  const still = (now, then) => now.open && same({ ...now, closed: 0, outlined: 0 }, { ...then, closed: 0, outlined: 0 });
  const PLACE = 'plateway.orders.place', UPDATE = 'plateway.cart.update_item', REMOVE = 'plateway.cart.remove_item';

  for (const [width, height] of SIZES) {
    await size(width, height);

    await start();
    await cross.click();
    await reload();
    let held = await t.holdAfterReply(call => call.name === 'plateway.menu_items.get');
    await card(dish).click();
    await held.arrived;
    await search.focus();
    await held.release();
    await shown(dish);
    const typed = await typing();
    held = await t.holdAfterReply(call => call.name === 'plateway.menu_items.get');
    await refresh.click();
    await held.arrived;
    note('load', await cross.isDisabled());
    await cross.click({ force: true });
    await cross.evaluate(button => button.click());
    await label.focus();
    note('load', await escape() === 2, still(await look(), typed));
    await held.release();
    await t.settled();
    note('load', still(await look(), typed));
    for (const [move, focus] of [[() => {}, 'action close-window'], [() => page.keyboard.press('Tab'), 'action photo-source']]) {
      await cross.focus();
      held = await t.holdAfterReply(call => call.name === 'plateway.account.get');
      await refresh.click();
      await held.arrived;
      note('load focus', await escape() === 2, (await look()).focus === 'nothing');
      await move();
      await held.release();
      await t.settled();
      const now = await look();
      note('load focus', now.open && same(now.draft, draft), now.focus === focus);
    }

    held = await t.holdAfterReply(call => call.name === 'plateway.account.get');
    await label.click();
    await refresh.click();
    await held.arrived;
    await page.keyboard.press('Escape');
    await held.release();
    await t.settled();
    const kept = await look();
    await page.keyboard.press('Escape');
    note('after load', still({ ...kept, focus: typed.focus, y: typed.y }, typed), await closed('itemId ' + dish.id));
    await open(dish);
    note('after load', same((await look()).draft, { chosen: [], quantity: '1', label: '' }));
    await fill();
    await page.locator('.window').evaluate(root => root.close());
    await frames();
    note('after load', await closed('itemId ' + dish.id));

    await open(dish);
    const sending = await typing();
    held = await t.holdAfterReply(call => call.name === ADD);
    const added = await heard(async () => {
      await add.click();
      await held.arrived;
      note('request', await cross.isDisabled() && await page.evaluate(() => !!document.querySelector('dialog.window:modal')));
      await cross.evaluate(button => button.click());
      note('request', await escape() === 2, still({ ...await look(), focus: sending.focus }, sending));
      await held.release();
      await page.locator('[data-flash]').waitFor();
    });
    note('request', await closed('itemId ' + dish.id), same(added, [working('window'), saved('page'), status('page', 'Added ' + dish.name + ' to your cart.')]), (await t.data()).cart.lines.length === 1);

    await start();
    await typing();
    await seed(base(), without('menu_items.get'));
    held = await t.holdAfterReply(call => call.name === 'plateway.cart.get');
    await refresh.click();
    await held.arrived;
    note('policy', await escape() === 1, !(await look()).open);
    await held.release();
    await t.settled();
    note('policy', await closed('menuHeading'));
    await seed();
    await reload();
    note('policy', await closed('Refresh'));

    await start();
    await seed(base(), without('menu_items.get'));
    await reload();
    note('policy', await closed('menuHeading'), await page.locator('button[data-item-id]').count() === 0 && await page.locator('[data-item-id]').count() > 0);

    await start();
    await fill();
    await waiting(t.dropBeforeSend, ADD, () => add.click());
    await seed(base(), without('menu_items.get'));
    const reads = await t.failRead(call => call.name === 'plateway.cart.get');
    await refresh.click();
    await page.locator('#status[data-error=true]').waitFor();
    await t.settled();
    await reads.release();
    const failed = (await look()).open;
    await dismiss.click();
    note('policy', failed && await closed('menuHeading'));
    await seed();
    await reload();
    note('policy', await closed('Refresh'));

    await start();
    const unsold = await typing();
    await seed(base(), without('cart.add_item'));
    await reload();
    note('policy', still({ ...await look(), focus: unsold.focus, y: unsold.y }, unsold), await add.count() === 0 && await page.locator('.price').innerText() === money(dish.price_cents + extra) + ' each');

    await start();
    await seed(alone(record => { record.id = 'mi-new'; }));
    await reload();
    note('gone', await closed('menuHeading'));
    await seed();
    await reload();
    note('gone', await closed('Refresh'));
    await start();
    await seed(base(), without('restaurants.get'));
    await reload();
    note('gone', await closed('pageHeading'), (await look()).page === 'restaurant' && await page.locator('article[data-missing=restaurant] [data-page-heading]').textContent() === 'Restaurant unavailable');

    await start();
    const first = await typing();
    await change('menu_item.price_changed', { item_id: dish.id, price_cents: dish.price_cents + 100 });
    const stale = await heard(() => add.click());
    note('refresh', same(stale, [working('window'), problem('Plateway changed since this page last read it. Check the refreshed details, then try again.'), saved('window')]), same((await look()).draft, draft), (await look()).focus === 'action add-to-cart', await page.locator('.price').innerText() === money(dish.price_cents + 100 + extra) + ' each', (await t.data()).cart.lines.length === 0);
    await t.infra.call('env.reset', { expected_version: await t.version() });
    const again = await heard(reload);
    note('refresh', same(again, [saved('window')]), same((await look()).draft, draft) && (await look()).focus === 'action add-to-cart', await page.locator('.price').innerText() === money(dish.price_cents + extra) + ' each');
    await change('menu_item.availability_changed', { item_id: dish.id, available: false });
    await reload();
    note('refresh', await add.count() === 0 && (await page.locator('.window-foot').innerText()).includes('Sold out right now.'), same((await look()).draft, draft));
    const removed = choices.at(-1);
    await seed(alone(record => { for (const group of record.option_groups) group.options = group.options.filter(option => option.id !== removed); }));
    await scroll(9999);
    const before = await look();
    await reload();
    note('refresh', same((await look()).draft, { ...draft, chosen: choices.slice(0, -1) }), Math.abs((await look()).y - before.y) < 60, await add.isEnabled());

    await start();
    await typing();
    for (const next of [761, 760, 390, 1280, width]) {
      await size(next, height);
      const now = await look(), inside = await label.evaluate(field => { const box = field.getBoundingClientRect(), body = field.closest('.window-body').getBoundingClientRect(); return [Math.round(box.top - body.top), Math.round(body.bottom - box.bottom)]; });
      note('crossing', now.open && same(now.draft, draft) && now.focus === 'field label', inside.every(gap => gap >= 0));
    }
  }

  for (const [width, height] of SIZES) {
    await size(width, height);

    await start(dish, named());
    await typing();
    let lost, from;
    const told = await heard(async () => { [lost, from] = await waiting(t.dropAfterCommit, ADD, () => add.click()); });
    const text = 'Plateway did not confirm the request to add ' + long + ' (the connection dropped), so it may or may not have taken effect. Retry sends exactly the same request again: it takes effect at most once, and the result stays unconfirmed if Plateway still can’t verify it. Other changes wait until this is settled.';
    note('banner', same(told, [working('window'), problem(WAIT), saved('window')]), (await look()).focus === 'action add-to-cart', same((await look()).draft, draft), same(await page.locator('.banner').evaluateAll(list => list.map(banner => [!!banner.closest('.window'), ...[...banner.querySelectorAll('h2, p, button')].map(node => node.textContent)])), [[true, 'Waiting for Plateway', text, 'Dismiss', 'Retry']]));
    for (const y of [0, 9999]) { await scroll(y); note('banner', await whole('.banner')); }
    note('banner', same(await heard(() => add.click()), [problem('Plateway has not answered the earlier request to add ' + long + '. Retry or dismiss it first.')]));
    await reload();
    note('banner', await whole('.banner'), same((await look()).draft, draft));
    const other = width === 390 ? 1280 : 390;
    await size(other, 844);
    note('banner', await whole('.banner'), same((await look()).draft, draft));
    await size(width, height);
    const sent = t.sent().length;
    await dismiss.focus();
    await page.keyboard.press('Enter');
    await t.settled();
    note('dismiss', t.sent().length === sent && (await t.data()).cart.lines.length === 1, await page.locator('.banner').count() === 0, (await look()).focus === 'windowHeading', same((await look()).draft, draft));
    note('dismissed', !(await page.locator('.window').innerText()).includes('Waiting for Plateway') && (await page.locator('.window [role=alert]').allInnerTexts()).join('') === '');

    await start(dish, named());
    await typing();
    [lost, from] = await waiting(t.dropAfterCommit, ADD, () => add.click());
    await retry.focus();
    const done = await heard(() => page.keyboard.press('Enter').then(() => page.locator('[data-flash]').waitFor()));
    note('retry', twice(lost, from), same(done, [working('window'), saved('page'), status('page', duplicate('add ' + long))]), await closed('itemId ' + dish.id), (await look()).outlined, (await t.data()).cart.lines.length === 1);

    await start();
    await typing();
    [lost, from] = await waiting(t.dropBeforeSend, ADD, () => add.click());
    const sentNow = await heard(() => retry.click().then(() => page.locator('[data-flash]').waitFor()));
    note('retry', twice(lost, from), same(sentNow, [working('window'), saved('page'), status('page', 'Added ' + dish.name + ' to your cart.')]), await closed('itemId ' + dish.id), (await t.data()).cart.lines.length === 1);

    await start();
    await typing();
    [lost, from] = await waiting(t.dropBeforeSend, ADD, () => add.click());
    await waiting(t.dropBeforeSend, ADD, () => retry.click());
    note('retry', twice(lost, from), same((await look()).draft, draft), (await look()).focus === 'action retry-unknown', await whole('.banner'));
    await change('menu_item.price_changed', { item_id: plain.id, price_cents: plain.price_cents + 100 });
    const refused = await heard(() => retry.click());
    note('retry', twice(lost, from, 3), same(refused, [working('window'), problem('Plateway did not apply the earlier request to add ' + dish.name + '; nothing was done. Start it again if you still want it.'), saved('window')]), (await look()).focus === 'windowHeading', same((await look()).draft, draft), await page.locator('.banner').count() === 0, (await t.data()).cart.lines.length === 0);
    note('refused', await whole('.window .notices > .form-error'));
    await seed(base(), without('menu_items.get'));
    note('refused', same(await heard(reload), [saved('page')]), !(await look()).open && (await page.locator('main .notices > .form-error').innerText()).startsWith('Plateway did not apply the earlier request'));

    await seed(base(inCart));
    if (await cross.isVisible()) await cross.click();
    await reload();
    await visit(dish);
    await page.locator('[data-action=open-cart]').click();
    await page.locator('[data-action=go-to-checkout]').click();
    await page.locator('[data-action=preview]').click();
    await page.locator('[data-action=place-order]').waitFor();
    await t.settled();
    [lost, from] = await waiting(t.dropAfterCommit, PLACE, () => page.locator('[data-action=place-order]').click());
    await page.locator('.toolbar [data-action=go-back]').click();
    await open(dish);
    await typing();
    note('moved on', await whole('.banner'), await page.locator('.banner').count() === 1);
    let held = await t.holdAfterReply(call => call.name === PLACE);
    const placed = await heard(async () => {
      await retry.click();
      await held.arrived;
      note('moved on', await escape() === 2, (await look()).open && same((await look()).draft, draft));
      const next = await t.holdAfterReply(call => call.name === 'plateway.account.get');
      await held.release();
      await next.arrived;
      const between = await look();
      note('moved on', !between.open && between.page === 'restaurant');
      await next.release();
      await page.locator('article[data-order]').waitFor();
    });
    const { orders, cart } = await t.data();
    note('moved on', twice(lost, from), await closed('pageHeading'), (await look()).page === 'order', same(placed, [working('window'), saved('page'), status('page', 'This order was already placed; it was not placed or charged again.')]), orders.length === fixture.orders.length + 1 && cart.lines.length === 0);
    await page.keyboard.press('Escape');
    await reload();
    note('moved on', await closed('Refresh'), (await look()).page === 'order');

    await seed(base(inCart));
    await reload();
    await visit(dish);
    await page.locator('[data-action=open-cart]').click();
    [lost, from] = await waiting(t.dropAfterCommit, UPDATE, () => page.locator('[data-action=increase]').click());
    await cross.click();
    await open(dish);
    await typing();
    await scroll(40);
    const raised = await heard(() => retry.click().then(() => page.locator('[data-flash]').waitFor()));
    const kept = await look();
    note('same page', twice(lost, from), same(raised, [working('window'), saved('window'), status('window', duplicate('change ' + plain.name + ' to 2'))]), kept.open && kept.dish === dish.id && same(kept.draft, draft), kept.focus === 'windowHeading', kept.y === 40, await whole('.window .flash'), await page.locator('.banner').count() === 0,
      same((await t.data()).cart.lines.map(line => [line.item_id, line.quantity]), [[plain.id, 2]]));
    note('same page', (await heard(leave)).length === 0, await closed('itemId ' + dish.id), await page.locator('main [data-flash]').count() === 1);
    await size(width, 500);
    const scrolledAway = async () => {
      await page.evaluate(() => scrollTo(0, 9999));
      await frames();
      return page.locator('[data-flash]').evaluate(message => message.getBoundingClientRect().bottom <= document.querySelector('.toolbar').getBoundingClientRect().bottom);
    };
    const passes = await scrolledAway();
    await size(width, height);

    for (const sender of [plain, dish]) {
      await start(sender);
      if (sender === dish) await fill();
      [lost, from] = await waiting(t.dropAfterCommit, ADD, () => add.click());
      await cross.click();
      await open(dish);
      await typing();
      await label.fill('For Alex');
      held = await t.holdAfterReply(call => call.name === ADD);
      const told = await heard(async () => {
        await retry.click();
        await held.arrived;
        await label.focus();
        await scroll(40);
        note('same page', await escape() === 2);
        await held.release();
        await page.locator('[data-flash]').waitFor();
      });
      const now = await look();
      note('same page', twice(lost, from), same(told, [working('window'), saved('window'), status('window', duplicate('add ' + sender.name))]), now.open && now.dish === dish.id && same(now.draft, { ...draft, label: 'For Alex' }), now.focus === 'field label', now.y === 40,
        await whole('.window .flash') && await page.evaluate(() => document.querySelector('.window .flash').getBoundingClientRect().bottom <= document.querySelector('.window-body').getBoundingClientRect().top), (await t.data()).cart.lines.length === 1);
      await leave();
      await size(width, 500);
      note('same page', await closed('itemId ' + dish.id), !await scrolledAway());
      await size(width, height);
    }
    note('stays', passes);

    const between = selector => page.evaluate(target => {
      const [node, bar, tabs] = [target, '.toolbar', 'nav'].map(name => document.querySelector(name)), box = node.getBoundingClientRect(), low = innerWidth <= 760 ? tabs.getBoundingClientRect().top : innerHeight;
      return box.top >= bar.getBoundingClientRect().bottom && box.bottom <= low && [0.02, 0.5, 0.98].every(y => node.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height * y)));
    }, selector);
    const bottom = fixture.dishes.findLast(record => record.restaurant_id === shop.id && simple(record));
    await seed();
    await reload();
    await visit(dish);
    const reach = await card(dish).evaluate(node => Math.ceil(node.getBoundingClientRect().bottom + scrollY));
    for (const [item, tall] of [[dish, Math.max(width === 390 ? 1700 : 1100, reach + 400)], [bottom, 500]]) {
      await size(width, tall);
      await seed();
      await reload();
      await visit(item);
      await page.evaluate(() => scrollTo(0, 9999));
      await open(item);
      if (item === dish) await fill();
      await waiting(t.dropBeforeSend, ADD, () => add.click());
      const y = await page.evaluate(() => scrollY);
      await page.keyboard.press('Escape');
      await frames();
      const fits = item === dish;
      note('banner back', y > 0, await closed('itemId ' + item.id) && await between('[data-item-id="' + item.id + '"]'), await between('main .banner') === fits);
      await page.evaluate(() => scrollTo(0, 0));
      await frames();
      note('banner back', await between('main .banner'));
      await dismiss.click();
    }
    await size(width, height);

    await start(dish, base(data => { data.cart = { restaurant_id: distant.restaurant_id, lines: [{ id: 'ol-window', item_id: distant.id, option_ids: [], quantity: 1, label: null }] }; }));
    await fill();
    const far = byId(fixture.restaurants, distant.restaurant_id).name;
    note('conflict', (await page.locator('[data-conflict=dish]').innerText()).startsWith('Your cart has dishes from ' + far), await add.count() === 0 && await page.locator('.price').innerText() === money(dish.price_cents + extra) + ' each');
    [lost, from] = await waiting(t.dropAfterCommit, REMOVE, () => page.locator('[data-action=clear-cart]').click());
    const cleared = await heard(() => retry.click().then(() => page.locator('[data-flash]').waitFor()));
    note('conflict', twice(lost, from), same(cleared, [working('window'), saved('window'), status('window', 'Cleared your cart: removed ' + distant.name + ' from ' + far + '.')]), (await look()).open && (await look()).focus === 'windowHeading', same((await look()).draft, draft), await add.isEnabled(), await whole('.window .flash'));

    await start();
    await fill();
    [lost, from] = await waiting(t.dropAfterCommit, ADD, () => add.click());
    await cross.click();
    note('elsewhere', await closed('itemId ' + dish.id), await page.locator('main .banner').count() === 1 && await page.locator('.banner').count() === 1);
    await menu('Orders');
    const onOrders = await heard(() => retry.click().then(() => page.locator('[data-flash]').waitFor()));
    note('elsewhere', twice(lost, from), same(onOrders, [working('page'), saved('page')]), (await look()).focus === 'flash' && (await look()).page === 'orders', await page.locator('[data-flash]').innerText() === duplicate('add ' + dish.name));
  }

  for (const [width, height] of SIZES) {
    await size(width, 560);
    const last = fixture.dishes.filter(record => record.restaurant_id === shop.id && record.listed !== false).slice(0, -1).findLast(simple);
    for (const [item, fails] of [[plain, false], [last, true]]) {
      await seed();
      await reload();
      await visit(item);
      await card(item).evaluate(node => { scrollTo(0, 0); scrollTo(0, node.getBoundingClientRect().top - document.querySelector('.toolbar').offsetHeight - 12); node.focus({ preventScroll: true }); });
      await page.keyboard.press('Enter');
      await shown(item);
      if (fails) await t.failNextDiscovery();
      await add.click();
      await page.locator('[data-flash]').waitFor();
      await t.settled();
      if (fails) await t.release();
      const clear = () => page.evaluate(() => {
        const [bar, tabs] = ['.toolbar', 'nav'].map(selector => document.querySelector(selector).getBoundingClientRect()), chips = document.querySelector('.store-bar')?.checkVisibility() ? document.querySelector('.store-bar') : null, row = chips?.getBoundingClientRect(), status = document.querySelector('#status'), message = document.querySelector('[data-flash]'), focus = document.activeElement;
        const top = status.dataset.error ? status.getBoundingClientRect() : bar, [text, control] = [message, focus].map(node => node.getBoundingClientRect()), own = focus.closest('.toolbar, nav');
        const seen = (node, box) => [0.1, 0.5, 0.9].every(y => { const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height * y); return hit && (node.contains(hit) || hit.contains(node)); });
        const apart = !row || chips.contains(focus) || control.top >= row.bottom || control.bottom <= row.top;
        return { text: top.top <= bar.bottom && text.top >= top.bottom && (!row || row.top >= text.bottom) && seen(message, text), focus: !!own || apart && control.top >= text.bottom && control.bottom <= (innerWidth <= 760 ? tabs.top : innerHeight) && seen(focus, control) };
      });
      const landed = await clear(), focus = (await look()).focus, moves = [];
      for (const key of ['Shift+Tab', 'Shift+Tab', 'Tab', 'Tab', 'Tab']) { await page.keyboard.press(key); await frames(); moves.push(await clear()); }
      for (const to of [9999, 0]) { await page.evaluate(y => scrollTo(0, y), to); await frames(); moves.push({ ...await clear(), focus: true }); }
      note('stays', focus === 'itemId ' + item.id && landed.text && landed.focus, moves.every(now => now.text && now.focus), await page.locator('#status[data-error=true]').count() === (fails ? 1 : 0));
    }
    await size(width, height);

    await reload();
    await visit(dish);
    const held = await t.holdAfterReply(call => call.name === 'plateway.menu_items.get');
    await card(dish).click();
    await held.arrived;
    await search.focus();
    await search.fill('maya');
    await page.waitForFunction(() => document.querySelector('.frame').dataset.page === 'restaurants');
    await t.settled();
    const count = await page.evaluate(() => globalThis.__read);
    await held.release();
    await page.waitForFunction(before => globalThis.__read > before, count);
    await t.settled();
    await search.blur();
    await page.locator('[data-action=open-cart]').click();
    await cross.click();
    note('late load', !(await look()).open && (await look()).page === 'restaurants');
    await search.fill('');
    await t.settled();
    await reload();
    await visit(dish);
    const reads = await t.failRead(call => call.name === 'plateway.menu_items.get');
    await card(dish).click();
    await page.locator('#status[data-error=true]').waitFor();
    await t.settled();
    await reads.release();
    note('late load', await closed('itemId ' + dish.id));
    await page.locator('[data-action=open-cart]').click();
    await cross.click();
    note('late load', !(await look()).open);
    await reload();
    note('late load', !(await look()).open && (await look()).page === 'restaurant');

    await start(dish, alone(record => { Object.assign(record, { name: long, description: 'W'.repeat(300) }); record.option_groups[0].options[0].name = long; }));
    await fill();
    await waiting(t.dropAfterCommit, ADD, () => add.click());
    await page.locator('#window-heading').focus();
    const stops = [];
    for (let i = 0; i < 40 && stops.at(-5)?.name !== null; i += 1) {
      await page.keyboard.press('Tab');
      stops.push(await page.evaluate(() => {
        const node = document.activeElement;
        if (node === document.body) return { name: null };
        const root = document.querySelector('.window'), box = node.getBoundingClientRect(), outer = (node.closest('.window-body') ?? root).getBoundingClientRect(), style = getComputedStyle(node);
        const hits = [0.1, 0.5, 0.9].every(y => node.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height * y)));
        return { name: node.getAttribute('aria-label') ?? node.textContent, good: root.contains(node) && hits && box.top >= outer.top && box.bottom <= outer.bottom && style.outlineStyle === 'solid' && parseFloat(style.outlineWidth) >= 2 };
      }));
    }
    const round = stops.findIndex(({ name }) => name === null);
    note('keyboard', round > 4 && same(stops.slice(round + 1, round + 4).map(({ name }) => name), ['Close', 'Dismiss', 'Retry']), stops.every(({ name, good }) => name === null || name && good),
      await page.locator('.window :is(button, select, [data-field=label], label:has(> input:is([type=radio], [type=checkbox])))').evaluateAll(list => list.length > 8 && list.every(node => node.getBoundingClientRect().height >= 40)),
      await page.locator('.window, .window-body, .window-foot').evaluateAll(list => list.length === 3 && list.every(node => node.scrollWidth <= node.clientWidth)) && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await dismiss.click();
  }

  const paidOption = paid(dish.option_groups.find(group => group.required && paid(group))), free = missing.options[0], one = dish.price_cents + paidOption.price_delta_cents + free.price_delta_cents;
  for (const [width, height] of SIZES) {
    await size(width, height);
    await start();
    const shown = async () => [await page.locator('.price').innerText(), await add.innerText()];
    const error = () => page.locator('.window-foot > [role=alert]').evaluate(node => [node.textContent, 'code' in node.dataset]);
    const first = await shown(), said = await heard(() => add.click());
    await page.locator('.window [data-option="' + paidOption.id + '"]').check();
    const half = [...await shown(), ...await error()], gone = await heard(() => page.locator('.window [data-option="' + free.id + '"]').check()), valid = await error();
    await stepTo(page, '3');
    const three = await shown();
    await label.fill('x'.repeat(41));
    const refused = await heard(() => add.click());
    await label.fill('x'.repeat(42));
    const longer = await error(), short = await heard(() => label.fill('x'.repeat(40))), fixed = await error();
    await label.fill('');
    await add.click();
    await page.locator('[data-flash]').waitFor();
    await t.settled();
    const { lines } = await t.host.client.call('plateway.cart.get', {}), [line] = lines;
    await page.locator('[data-action=open-cart]').click();
    await page.locator('.window[open] [data-list=cart]').waitFor();
    await t.settled();
    const inCart = await page.locator('.window [data-price="' + line.id + '"]').innerText();
    await cross.click();
    const multi = fixture.dishes.find(record => record.restaurant_id === dish.restaurant_id && offered(record) && groupsOf(record).some(group => group.max > 1 && group.options.filter(option => option.price_delta_cents > 0).length > 1));
    const picks = [...multi.option_groups.filter(group => group.required).map(group => group.options[0]), ...multi.option_groups.find(group => group.max > 1).options.filter(option => option.price_delta_cents > 0).slice(0, 2)];
    const both = multi.price_cents + picks.reduce((sum, option) => sum + option.price_delta_cents, 0);
    await open(multi);
    for (const option of picks) await page.locator('.window [data-option="' + option.id + '"]').check();
    await stepTo(page, '2');
    const twoShown = await shown();
    await add.click();
    await page.locator('[data-flash]').waitFor();
    await t.settled();
    const added = (await t.host.client.call('plateway.cart.get', {})).lines.at(-1);
    note('chosen', same(first, ['From ' + money(lowest) + ' each', 'Add to cart']), same(half.slice(0, 2), [money(one) + ' each', 'Add to cart · ' + money(one)]), same(three, [money(one) + ' each', 'Add to cart · ' + money(one * 3)]),
      lines.length === 1 && line.item_id === dish.id && line.quantity === 3 && line.unit_price_cents === one && line.subtotal_cents === one * 3, inCart === money(line.subtotal_cents));
    note('chosen', same(twoShown, [money(both) + ' each', 'Add to cart · ' + money(both * 2)]) && added.item_id === multi.id && added.unit_price_cents === both && added.subtotal_cents === both * 2);
    note('settles', same(said, [problem('Choose ' + missing.min + ' for ' + missing.name + '.')]) && same(half.slice(2), ['Choose ' + missing.min + ' for ' + missing.name + '.', true]), gone.length === 0 && same(valid, ['', false]),
      same(refused, [problem('Labels are limited to 40 characters.')]) && same(longer, ['Labels are limited to 40 characters.', true]), short.length === 0 && same(fixed, ['', false]));
  }

  for (const [key, count, name] of [
    ['shape', 20, 'At both widths, the dish opens in one modal window, centred over the dimmed page or full screen, with focus on its name, its parts in order, only the cross above the name and no Refresh inside, the quantity stepper beside Add in the footer, the status, the messages and its own live region'],
    ['late photo', 2, 'In the window at both widths, a photo that arrives late has its size from the start and moves nothing'],
    ['label field', 8, 'The receipt label is one full-width field in a single-column grid, with no drop-down in the window, at both widths'],
    ['price', 8, 'The price beside Add is the App’s price for one with the chosen options, labelled “each” and starting with “From” while a required choice that changes it is open; with a paid option and a quantity of three, Add shows the total; a paid option shows exactly the App’s extra price, and the window shows no other amount'],
    ['chosen', 12, 'As a paid option, a free required choice and the quantity are chosen, the price for one and the total on Add follow at once; after Add, the App’s cart line has exactly that price for one and total, and the cart shows that total; with two paid options of one group and a quantity of two, the window shows exactly the App’s price for one and total'],
    ['settles', 8, 'A message about a missing choice or a long label stays while the choice or label is still not valid and goes, without an announcement, as soon as it is valid'],
    ['missing', 20, 'If a required choice is missing or the label is too long, the message is directly above the button, also when the form is scrolled, is announced once, and nothing is sent'],
    ['closing', 12, 'With the cross or Escape, by mouse or keyboard, the window closes, discards the draft and focuses the card, and the next dish opens at its top'],
    ['behind', 6, 'While the window is open, the page behind it cannot be scrolled, clicked or reached by keyboard'],
    ['keyboard', 8, 'By keyboard, with the Retry banner and long texts, every control in the window has a name, shows its focus, is not covered and is at least 40 px high, and nothing scrolls sideways'],
    ['load', 8, 'While a load is running, the cross does nothing, and if repeated Escape closes the window, it opens again with the same draft, scroll position and focus'],
    ['load focus', 16, 'A control that loses focus because of a load gets it back, also after a forced close, unless the user has moved on'],
    ['request', 12, 'While a request is running, the cross does nothing and Refresh is behind the modal window, and a forced close keeps the draft; the added dish then closes the window, focuses the card, and is announced once'],
    ['after load', 8, 'If the browser closes the window when nothing is running any more, it stays closed, and the draft is gone'],
    ['late load', 8, 'A dish that cannot be loaded, or that arrives after the user has moved on, opens no window, and no later redraw or Refresh opens it'],
    ['policy', 20, 'If the policy removes the dish read, the window closes, also after a forced close during that load or after a failed load, and does not open again; if it removes only Add, the window keeps everything but the button'],
    ['gone', 8, 'If the dish is gone, the window closes and focus goes to the Menu heading; if its restaurant is gone, it goes to the heading of the page that says the restaurant is unavailable'],
    ['refresh', 26, 'After an old version, Refresh, a reset, a sold-out dish and a seed load, the window shows the new state and keeps the draft, except a removed option; the error is announced once'],
    ['crossing', 20, 'Crossing 760 px in both directions keeps the window, the draft, and the focused field in view'],
    ['banner', 22, 'After a lost add, the only Retry banner is in the window with its exact text, and all of it is in view and not covered, also with a long name, a scrolled form, Refresh and the other width; each message is announced once'],
    ['dismiss', 8, 'Dismiss sends nothing, keeps the window and the draft, and focuses the dish’s name'],
    ['retry', 38, 'Retry sends exactly the stored request, also after it was lost again: a finished add closes the window and focuses the card, and a refused one keeps the window and the draft; each result is announced once'],
    ['moved on', 24, 'If Retry places an order, the window closes before the next load, also after a forced close during Retry, and does not open again; the order opens with focus on its heading, and the result is announced once on the page'],
    ['same page', 62, 'If Retry finishes a cart change or an add from another window, also of the same dish, it sends exactly the stored request; the window, its changed draft, its scroll position and the focus stay (or the dish’s name gets it), and the message is in the window, announced once, and not again on the page'],
    ['allergens', 2, 'The window shows exactly the allergens that the App returns'],
    ['scrolls', 2, 'After the window closes, the mouse wheel scrolls the page again'],
    ['dismissed', 2, 'After Dismiss, no message about the request is left in the window'],
    ['refused', 6, 'A refused Retry is fully visible in the window, and it is not announced again when a rule closes the window'],
    ['banner back', 16, 'If the window closes on a scrolled page, the page scrolls to the returned banner and focuses the card; if both do not fit, the card stays in view, and nothing covers the banner after scrolling up'],
    ['elsewhere', 12, 'Closing the window moves the only banner back to the page; if Retry adds the dish on another page, the message gets focus and is not announced a second time'],
    ['conflict', 16, 'With another restaurant’s dishes in the cart, Clear cart replaces Add; if its Retry clears the cart, the window, the draft and the message stay, and Add is back'],
    ['stays', 14, 'After an add, also if the next refresh fails, the message stays in view while the page scrolls and never covers the focused control; another message scrolls away']
  ]) check(name, results[key].length === count && results[key].every(Boolean));
}

module.exports = { id: 'window', steps, seed: light };
