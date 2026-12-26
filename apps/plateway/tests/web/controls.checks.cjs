'use strict';
const { light, fixture, policies, same, byId, offered, groupsOf, SIZES, refreshOf } = require('./shared.cjs');
const { toIso } = require('../../src/time.cjs');

const SHOP = byId(fixture.restaurants, 'r-1');
const LINE = fixture.dishes.find(record => record.restaurant_id === SHOP.id && offered(record) && groupsOf(record).every(group => !group.required));
const QUIET = ['Up to date', 'All changes saved', 'Saved'];
const withCart = () => ({ ...structuredClone(fixture), cart: { restaurant_id: SHOP.id, lines: [{ id: 'ol-controls', item_id: LINE.id, option_ids: [], quantity: 1, label: null }] } });
const fold = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const shelved = dishes => [...new Set(dishes.map(record => record.section))].flatMap(section => dishes.filter(record => record.section === section));

async function steps(t) {
  const { page, check } = t;
  const refresh = refreshOf(page), cross = page.locator('[data-action=close-window]'), back = page.locator('.toolbar [data-action=go-back]');
  const agent = async (name, args = {}) => t.host.client.call('plateway.' + name, args);
  const frames = () => page.evaluate(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  const size = async (width, height) => { await page.setViewportSize({ width, height }); await frames(); };
  const hash = () => page.evaluate(() => location.hash);
  const focused = locator => locator.evaluate(node => node === document.activeElement);
  let seeds = 0;
  const visit = async (where, data = fixture, rules = policies) => {
    if (await cross.isVisible()) await cross.click();
    await t.loadSeed({ data, policies: rules, request_id: 'web-controls-' + (seeds += 1) });
    await page.evaluate(to => { history.replaceState(null, '', to); }, where);
    await page.reload();
    await page.locator('#app[aria-busy=false]').waitFor();
    await t.settled();
  };
  const results = [];
  const item = async (name, run) => {
    const found = [];
    try { await run((...values) => { found.push(...values); }); } catch (e) { found.push(false); console.log('  item threw: ' + name + ': ' + String(e.message).split('\n').slice(0, 3).join(' ')); }
    const failed = found.filter(value => value !== true).length;
    results.push([name, found.length > 0 && failed === 0]);
    console.log('  item ' + (failed ? 'FAIL ' : 'pass ') + failed + '/' + found.length + ' ' + name + (failed ? ' [' + found.map((value, i) => value === true ? null : i).filter(i => i !== null).join(',') + ']' : ''));
  };

  const pill = async (locator, { from, to, list: names, skipped = [] }, note) => {
    const shape = await locator.evaluate(node => ({ tag: node.localName, popup: node.getAttribute('aria-haspopup'), expanded: node.getAttribute('aria-expanded'), list: node.getAttribute('aria-controls'), value: node.value, name: node.getAttribute('aria-label') }));
    const list = page.locator('#' + shape.list), selects = await page.evaluate(() => [...document.querySelectorAll("select")].length);
    note(shape.tag === 'button', shape.popup === 'listbox', shape.expanded === 'false', shape.value === from, selects === 0, await list.isHidden());
    const options = await list.locator('[role=option]').evaluateAll(nodes => nodes.map(node => [node.dataset.value, node.getAttribute('aria-disabled') === 'true']));
    note(same(options.map(([value]) => value), names), skipped.every(value => options.some(([id, off]) => id === value && off)));
    const sent = t.sent().length;
    await locator.focus();
    await page.keyboard.press('ArrowDown');
    const opened = { expanded: await locator.getAttribute('aria-expanded'), shown: await list.isVisible(), inside: await focused(list), active: await list.evaluate(node => node.querySelector('[data-active]')?.dataset.value), described: await list.evaluate(node => node.getAttribute('aria-activedescendant') === node.querySelector('[data-active]')?.id) };
    note(opened.expanded === 'true', opened.shown, opened.inside, opened.active === from, opened.described);
    await page.keyboard.press('ArrowDown');
    const moved = await list.evaluate(node => node.querySelector('[data-active]')?.dataset.value);
    await page.keyboard.press('Escape');
    await frames();
    note(moved !== from || options.filter(([, off]) => !off).length === 1, await list.isHidden(), await focused(locator), await locator.getAttribute('aria-expanded') === 'false', await locator.evaluate(node => node.value) === from, t.sent().length === sent);
    await page.keyboard.press('Enter');
    const seen = [];
    for (let i = 0; i < 12; i += 1) {
      const now = await list.evaluate(node => node.querySelector('[data-active]')?.dataset.value);
      seen.push(now);
      if (now === to) break;
      await page.keyboard.press(i < 6 ? 'ArrowDown' : 'ArrowUp');
    }
    note(skipped.every(value => !seen.includes(value)));
    await page.keyboard.press('Enter');
    await t.settled();
    await frames();
    note(await locator.evaluate(node => node.value) === to, await focused(locator), await list.isHidden(), (await locator.getAttribute('aria-label')).startsWith(shape.name.split(':')[0] + ': '));
  };

  await t.open('[data-restaurant-id]');

  await item('The address in the top bar is a pill that opens a listbox; by keyboard, arrows move, Escape closes it and returns focus to the pill with nothing sent, and Enter chooses; the address and the search sent are as before, at both widths', async note => {
    for (const [width, height] of SIZES) {
      await size(width, height);
      await visit('#/restaurants');
      const address = page.locator('[data-field=search-address]');
      await pill(address, { from: 'a-1', to: 'a-2', list: fixture.addresses.map(a => a.id) }, note);
      const last = t.sent('plateway.restaurants.search').at(-1);
      note(await hash() === '#/restaurants?address=a-2', same(last?.arguments, { address_id: 'a-2', facets: true, limit: 20 }));
      await address.click();
      await page.locator('#' + await address.getAttribute('aria-controls') + ' [role=option][data-value=a-1]').click();
      await t.settled();
      note(await hash() === '#/restaurants', await address.evaluate(node => node.value) === 'a-1');
    }
  });

  await item('Sort is a pill with Recommended, Rating and Delivery time; by keyboard it opens, moves, closes with Escape and chooses with Enter; the order of the cards and the address are as before', async note => {
    for (const [width, height] of SIZES) {
      await size(width, height);
      await visit('#/restaurants');
      const sort = page.locator('[data-field=sort]');
      await pill(sort, { from: 'recommended', to: 'rating', list: ['recommended', 'rating', 'fastest'] }, note);
      const rows = (await agent('restaurants.search', { address_id: 'a-1' })).restaurants, wanted = rows.map(r => [r.rating ? -r.rating.average : Infinity, r.rating ? -r.rating.count : 0, r.id]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(entry => entry[2]);
      note(await hash() === '#/restaurants?sort=rating', same(await page.locator('[data-list=restaurants] [data-restaurant-id]').evaluateAll(nodes => nodes.map(node => node.dataset.restaurantId)), wanted), await sort.innerText() === 'Sort: Rating');
    }
  });

  await item('Status and Placed on Orders are pills that open listboxes; by keyboard they open, move, close with Escape and choose with Enter; the address and the orders.list call are as before', async note => {
    for (const [width, height] of SIZES) {
      await size(width, height);
      await visit('#/orders');
      const status = page.locator('[data-filter=status]'), placed = page.locator('[data-filter=placed]');
      await pill(status, { from: '', to: 'delivered', list: ['', 'scheduled', 'submitted', 'preparing', 'picked_up', 'delivered', 'cancelled'] }, note);
      note(await hash() === '#/orders?status=delivered', t.sent('plateway.orders.list').some(call => same(call.arguments, { status: 'delivered' })));
      await pill(placed, { from: '', to: '30d', list: ['', '30d', '3m', 'this-year', 'last-year'] }, note);
      const last = t.sent('plateway.orders.list').filter(call => call.arguments.status === 'delivered' && call.arguments.from).at(-1);
      note(await hash() === '#/orders?status=delivered&placed=30d', !!last && Object.keys(last.arguments).sort().join() === 'from,status,to');
    }
  });

  await item('Deliver to and Pay with on Checkout are pills that open listboxes; by keyboard they open, move, close with Escape and choose with Enter; the expired card is shown but cannot be reached or chosen; Preview total sends the chosen address and card', async note => {
    for (const [width, height] of SIZES) {
      await size(width, height);
      await page.evaluate(() => { sessionStorage.removeItem('plateway-checkout'); });
      await visit('#/checkout', withCart());
      const address = page.locator('[data-field=address_id]'), card = page.locator('[data-field=card_id]');
      await page.locator('[data-field=when-asap]').check();
      await pill(address, { from: 'a-1', to: 'a-2', list: fixture.addresses.map(a => a.id) }, note);
      await pill(card, { from: 'c-1', to: 'c-2', list: fixture.cards.map(c => c.id), skipped: ['c-3'] }, note);
      const before = t.sent('plateway.checkout.preview').length;
      await page.locator('[data-action=preview]').click();
      await t.settled();
      const sent = t.sent('plateway.checkout.preview').slice(before);
      note(sent.length === 1 && sent[0].arguments.address_id === 'a-2' && sent[0].arguments.card_id === 'c-2');
      await card.click();
      await page.locator('#' + await card.getAttribute('aria-controls') + ' [role=option][data-value=c-3]').click({ force: true });
      await frames();
      note(await card.evaluate(node => node.value) === 'c-2');
      if (await page.locator('.pick-list:not([hidden])').count()) await page.keyboard.press('Escape');
    }
  });

  await item('The kind of problem in Report a problem is a pill that opens a listbox with Missing and Wrong item; by keyboard it opens, moves, closes with Escape and chooses with Enter; Send report sends the chosen kind', async note => {
    for (const [width, height] of SIZES) {
      await size(width, height);
      await visit('#/orders/o-11');
      const clock = Date.parse((await t.snapshot()).virtual_now), at = minutes => toIso(clock + minutes * 60000, fixture.time_zone);
      await t.event({ event_id: 'web-controls-pickup-' + width, at: at(2), operation: 'order.picked_up', payload: { order_id: 'o-11' } });
      await t.event({ event_id: 'web-controls-delivered-' + width, at: at(20), operation: 'order.delivered', payload: { order_id: 'o-11' } });
      await refresh.click();
      await t.settled();
      await page.locator('[data-action=report-issue]').click();
      await page.locator('[data-action=send-report]').waitFor();
      const [line] = byId(fixture.orders, 'o-11').lines;
      await page.locator('[data-report-line="' + line.id + '"]').check();
      await pill(page.locator('[data-report-kind="' + line.id + '"]'), { from: 'missing', to: 'wrong', list: ['missing', 'wrong'] }, note);
      const before = t.sent('plateway.orders.report_issue').length;
      await page.locator('[data-action=send-report]').click();
      await page.locator('[data-flash]').first().waitFor();
      await t.settled();
      const sent = t.sent('plateway.orders.report_issue').slice(before);
      note(sent.length === 1 && same(sent[0].arguments.lines, [{ line_id: line.id, kind: 'wrong' }]));
    }
  });

  await item('Refresh is a round icon button named Refresh by its label and title, the only Refresh, in the top bar at both widths; no window has a Refresh or a second bar', async note => {
    for (const [width, height] of SIZES) {
      await size(width, height);
      await visit('#/restaurants/' + SHOP.id, withCart());
      const look = () => page.evaluate(() => {
        const found = [...document.querySelectorAll('button')].filter(button => /\brefresh\b/i.test(button.getAttribute('aria-label') || '') || /\brefresh\b/i.test(button.textContent));
        const [button] = found, box = button?.getBoundingClientRect();
        return { count: found.length, label: button?.getAttribute('aria-label'), title: button?.title, text: button?.textContent.trim(), icon: !!button?.querySelector('svg'), bar: !!button?.closest('.toolbar'), round: !!box && Math.abs(box.width - box.height) < 1 && getComputedStyle(button).borderRadius === '50%', inside: !!button?.closest('.window') };
      });
      note(same(await look(), { count: 1, label: 'Refresh', title: 'Refresh', text: '', icon: true, bar: true, round: true, inside: false }));
      for (const open of [() => page.locator('[data-item-id="' + LINE.id + '"]').click(), () => page.locator('[data-action=open-cart]').click()]) {
        await open();
        await page.locator('.window[open] [data-window-heading]').waitFor();
        await t.settled();
        const inside = await page.evaluate(() => { const root = document.querySelector('.window'), top = root.querySelector('.window-top'); return { refresh: [...root.querySelectorAll('button')].filter(button => /\brefresh\b/i.test(button.getAttribute('aria-label') || '') || /\brefresh\b/i.test(button.textContent)).length, top: [...top.children].map(node => node.dataset.action), text: top.innerText.trim(), name: root.querySelectorAll('.window-name, .brand').length }; });
        note(same(inside, { refresh: 0, top: ['close-window'], text: '', name: 0 }), (await look()).count === 1);
        await cross.click();
        await t.settled();
      }
    }
  });

  await item('The status says nothing when it would say Up to date, All changes saved or Saved; loading, waiting and failures stay visible', async note => {
    await size(1280, 900);
    await visit('#/restaurants');
    const status = page.locator('#status');
    const shown = () => status.evaluate(node => node.checkVisibility());
    note(await status.textContent() === 'All changes saved', !await shown());
    for (const text of QUIET) { await status.evaluate((node, value) => { node.textContent = value; }, text); await frames(); note(!await shown()); }
    for (const text of ['Connecting…', 'Working…', 'Loading…']) { await status.evaluate((node, value) => { node.textContent = value; }, text); await frames(); note(await shown()); }
    await refresh.click();
    await t.settled();
    const held = await t.holdAfterReply(call => call.name === 'plateway.cart.add_item');
    await page.locator('[data-restaurant-id="' + SHOP.id + '"]').click();
    await page.locator('[data-item-id="' + LINE.id + '"]').click();
    await page.locator('[data-action=add-to-cart]').click();
    await held.arrived;
    note(await status.textContent() === 'Working…', await shown());
    await held.release();
    await page.locator('[data-flash]').first().waitFor();
    await t.settled();
    note(!await shown());
    await t.failNextDiscovery();
    t.allowConsole(/net::ERR_FAILED/);
    if (await cross.isVisible()) { await cross.click(); await t.settled(); }
    await refresh.click();
    await page.waitForFunction(() => document.getElementById('status').dataset.error === 'true');
    note(await shown(), (await status.textContent()).length > 0);
    await refresh.click();
    await t.settled();
    note(!await shown());
  });

  await item('Every write leaves its own receipt on the page while the status says nothing: adding a dish, changing a quantity, removing a line, placing an order, cancelling, reporting a problem, rating and reordering', async note => {
    await size(1280, 900);
    const flash = page.locator('[data-flash]:visible');
    const receipt = async (action, wanted) => {
      await action();
      await flash.first().waitFor();
      await t.settled();
      const text = (await flash.allInnerTexts()).join(' ');
      note(wanted.test(text), await flash.count() > 0, !await page.locator('#status').evaluate(node => node.checkVisibility()));
    };
    await visit('#/restaurants/' + SHOP.id);
    await receipt(async () => { await page.locator('[data-item-id="' + LINE.id + '"]').click(); await page.locator('[data-action=add-to-cart]').click(); }, new RegExp('Added ' + LINE.name + ' to your cart'));
    await page.locator('[data-action=open-cart]').click();
    await page.locator('.window[open] [data-list=cart]').waitFor();
    const [line] = (await agent('cart.get')).lines;
    await receipt(() => page.locator('[data-action=increase][data-line-id="' + line.id + '"]').click(), new RegExp(LINE.name + ': quantity 2'));
    await receipt(() => page.locator('[data-action=remove-line][data-line-id="' + line.id + '"]').click(), new RegExp('Removed ' + LINE.name));
    await cross.click();
    await t.settled();
    await page.evaluate(() => { sessionStorage.removeItem('plateway-checkout'); });
    await visit('#/restaurants/' + SHOP.id, withCart());
    await page.locator('[data-action=open-cart]').click();
    await page.locator('[data-action=go-to-checkout]').click();
    await page.locator('[data-field=when-asap]').check();
    await page.locator('[data-action=preview]').click();
    await page.locator('[data-action=place-order]').waitFor();
    await t.settled();
    await receipt(() => page.locator('[data-action=place-order]').click(), /was placed/);
    await visit('#/orders/o-12');
    await page.locator('[data-action=cancel-order]').click();
    await page.locator('[data-action=confirm-cancel]').waitFor();
    await t.settled();
    await receipt(() => page.locator('[data-action=confirm-cancel]').click(), /cancelled/i);
    await visit('#/orders/o-11');
    const clock = Date.parse((await t.snapshot()).virtual_now), at = minutes => toIso(clock + minutes * 60000, fixture.time_zone);
    await t.event({ event_id: 'web-controls-receipt-pickup', at: at(2), operation: 'order.picked_up', payload: { order_id: 'o-11' } });
    await t.event({ event_id: 'web-controls-receipt-delivered', at: at(20), operation: 'order.delivered', payload: { order_id: 'o-11' } });
    await refresh.click();
    await t.settled();
    await page.locator('[data-action=report-issue]').click();
    await page.locator('[data-report-line]').first().check();
    await receipt(() => page.locator('[data-action=send-report]').click(), /Report sent/);
    await page.locator('[data-action=rate-order]').click();
    await page.locator('[data-stars="4"]').check();
    await receipt(() => page.locator('[data-action=send-rating]').click(), /Thanks for rating/);
    await receipt(() => page.locator('[data-action=reorder]').click(), /Added .* from/);
    if (await cross.isVisible()) await cross.click();
    await visit('#/restaurants');
    await receipt(() => page.locator('[data-action=order-again]').first().click(), /Added .* from/);
  });

  await item('The dish window opens with only the cross above its name; the quantity stepper (−, count, +) sits in the footer beside Add to cart, starts at 1, cannot go below 1 or above 10, and Add sends the count shown', async note => {
    for (const [width, height] of SIZES) {
      await size(width, height);
      await visit('#/restaurants/' + SHOP.id);
      await page.locator('[data-item-id="' + LINE.id + '"]').click();
      await page.locator('[data-action=add-to-cart]').waitFor();
      await t.settled();
      const shape = await page.evaluate(() => {
        const root = document.querySelector('.window'), foot = root.querySelector('.window-actions'), steps = foot.querySelector('[role=group][aria-label=Quantity]'), add = foot.querySelector('[data-action=add-to-cart]');
        const a = steps?.getBoundingClientRect(), b = add.getBoundingClientRect(), heading = root.querySelector('[data-window-heading]').getBoundingClientRect(), cross = root.querySelector('[data-action=close-window]').getBoundingClientRect();
        return { top: [...root.querySelector('.window-top').children].map(node => node.dataset.action), steps: !!steps, beside: !!a && a.right <= b.left && Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < 2, below: cross.bottom <= heading.top,
          buttons: steps ? [...steps.querySelectorAll('button')].map(button => button.getAttribute('aria-label')) : [], count: steps?.querySelector('[data-field=quantity]')?.textContent, body: root.querySelectorAll('.window-body [data-field=quantity]').length };
      });
      note(same(shape, { top: ['close-window'], steps: true, beside: true, below: true, buttons: ['Decrease quantity', 'Increase quantity'], count: '1', body: 0 }));
      const less = page.locator('.window [aria-label="Decrease quantity"]'), more = page.locator('.window [aria-label="Increase quantity"]'), count = page.locator('.window [data-field=quantity]');
      note(await less.getAttribute('aria-disabled') === 'true');
      await less.click({ force: true });
      note(await count.textContent() === '1');
      for (let i = 0; i < 12; i += 1) await more.click({ force: true });
      note(await count.textContent() === '10', await more.getAttribute('aria-disabled') === 'true', (await page.locator('[data-action=add-to-cart]').innerText()).endsWith('$' + (LINE.price_cents * 10 / 100).toFixed(2)));
      for (let i = 0; i < 7; i += 1) await less.click();
      note(await count.textContent() === '3');
      const before = t.sent('plateway.cart.add_item').length;
      await page.locator('[data-action=add-to-cart]').click();
      await page.locator('[data-flash]').first().waitFor();
      await t.settled();
      const sent = t.sent('plateway.cart.add_item').slice(before);
      note(sent.length === 1 && sent[0].arguments.quantity === 3);
    }
  });

  await item('At 1280 the menu sections run down the left column under the restaurant’s details, and the bar above the first section is gone; at 390 the bar is there and the column is gone; each section button scrolls to its section and focuses its heading', async note => {
    const sections = [...new Set(fixture.dishes.filter(record => record.restaurant_id === SHOP.id && record.listed !== false).map(record => record.section))];
    for (const [width, height] of SIZES) {
      await size(width, height);
      await visit('#/restaurants/' + SHOP.id);
      const shape = await page.evaluate(() => {
        const side = document.querySelector('.store .menu-nav'), bar = document.querySelector('.store-bar'), info = document.querySelector('.store .info'), main = document.querySelector('.store-main');
        const shown = node => !!node && node.checkVisibility(), box = node => node.getBoundingClientRect();
        return { side: shown(side), bar: shown(bar), names: [...(shown(side) ? side : bar).querySelectorAll('[data-jump]')].map(node => node.textContent), column: shown(side) && box(side).right <= box(main).left && box(side).top >= box(info).bottom && Math.abs(box(side).left - box(info).left) < 1, label: (shown(side) ? side : bar).getAttribute('aria-label') };
      });
      note(shape.side === (width === 1280), shape.bar === (width === 390), same(shape.names, sections), width === 390 || shape.column, shape.label === 'Menu sections');
      const target = sections.at(-1), scope = width === 1280 ? '.store .menu-nav' : '.store-bar';
      await page.locator(scope + ' [data-jump="' + target + '"]').click();
      await frames();
      note(await page.evaluate(name => { const head = document.activeElement, box = head?.getBoundingClientRect(); return head?.dataset.menuSection === name && box.top >= document.querySelector('.toolbar').getBoundingClientRect().bottom && box.bottom <= innerHeight; }, target));
    }
  });

  await item('The store page has its own search, “Search <restaurant>”, that narrows the menu by dish name and description in the page only, with a clear button and a line when nothing matches', async note => {
    const menu = shelved(fixture.dishes.filter(record => record.restaurant_id === SHOP.id && record.listed !== false));
    const word = 'PEANUT', wanted = menu.filter(record => fold(record.name + ' ' + (record.description ?? '')).includes(fold(word))).map(record => record.id);
    for (const [width, height] of SIZES) {
      await size(width, height);
      await visit('#/restaurants/' + SHOP.id);
      const box = page.getByRole('searchbox', { name: 'Search ' + SHOP.name, exact: true }), clear = page.getByRole('button', { name: 'Clear search', exact: true });
      const shown = () => page.locator('[data-list=menu] [data-item-id]').evaluateAll(nodes => nodes.filter(node => node.checkVisibility()).map(node => node.dataset.itemId));
      const sectionsShown = () => page.evaluate(() => [...document.querySelectorAll('.store .menu-section')].filter(node => node.checkVisibility()).map(node => node.querySelector('[data-menu-section]').dataset.menuSection));
      const jumps = () => page.evaluate(() => [...document.querySelectorAll('.store .menu-nav [data-jump], .store-bar [data-jump]')].filter(node => node.checkVisibility()).map(node => node.dataset.jump));
      note(await box.getAttribute('placeholder') === 'Search ' + SHOP.name, !await clear.isVisible(), same(await shown(), menu.map(record => record.id)));
      const sent = t.sent().length;
      await box.fill(word);
      await frames();
      const sections = [...new Set(menu.filter(record => wanted.includes(record.id)).map(record => record.section))];
      note(wanted.length > 1, same(await shown(), wanted), same(await sectionsShown(), sections), same(await jumps(), sections), await clear.isVisible(), t.sent().length === sent, await hash() === '#/restaurants/' + SHOP.id);
      await box.fill('mango sticky');
      await frames();
      note(same(await shown(), menu.filter(record => fold(record.name + ' ' + (record.description ?? '')).includes('mango sticky')).map(record => record.id)));
      await box.fill('zzqx');
      await frames();
      const none = page.locator('[data-menu-none]');
      note(same(await shown(), []), await none.isVisible(), (await none.innerText()).includes('zzqx'), (await none.getAttribute('role')) === 'status');
      await clear.click();
      await frames();
      note(await box.inputValue() === '', await focused(box), same(await shown(), menu.map(record => record.id)), !await none.isVisible(), !await clear.isVisible(), t.sent().length === sent);
      await box.fill(word);
      await page.locator('[data-item-id="' + wanted[0] + '"]').click();
      await page.locator('.window[open] [data-window-heading]').waitFor();
      await t.settled();
      await cross.click();
      await t.settled();
      note(await box.inputValue() === word, same(await shown(), wanted));
      await page.locator('[data-action=all-restaurants]').click();
      await t.settled();
      await page.locator('[data-restaurant-id="' + SHOP.id + '"]').click();
      await page.locator('article[data-restaurant]').waitFor();
      await t.settled();
      note(await box.inputValue() === '', same(await shown(), menu.map(record => record.id)));
    }
  });

  if (await back.isVisible()) await back.click();
  for (const [name, passed] of results) check(name, passed);
}

module.exports = { id: 'controls', steps, seed: light };
