'use strict';
const { light, refreshOf, pick, valueOf } = require('./shared.cjs');

const ORDERS = 'plateway.orders.list';
const CHANGED = 'Plateway kept changing while the page loaded. Press Refresh.';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function steps(t) {
  const { page, check } = t;
  const refresh = refreshOf(page);
  const nav = name => page.locator('nav').getByRole('button', { name: new RegExp('^\\S*\\s*' + name) }).click();
  const hold = name => t.holdAfterReply(call => call.name === name);
  const accountReads = () => t.sent('plateway.account.get').length;
  const orderReads = () => page.evaluate(() => globalThis.__orderReads);
  const shown = () => page.evaluate(() => globalThis.__shown());
  const view = () => page.evaluate(() => ['.toolbar', 'nav', '#records', '.detail'].map(selector => document.querySelector(selector).innerText));
  const allOrders = () => page.locator('[data-action=all-orders]').click();
  const openOrder = async () => { await page.locator('[data-order-id=o-11]').click(); await page.locator('article[data-order=o-11]').waitFor(); await t.settled(); };
  const openDish = async () => {
    await nav('Restaurants');
    await page.locator('[data-restaurant-id=r-1]').click();
    await page.locator('[data-item-id=mi-3]').click();
    await page.locator('[data-action=add-to-cart]').waitFor();
    await t.settled();
  };
  const openCart = () => page.locator('[data-action=open-cart]').click();
  const closeCart = () => page.locator('[data-action=close-window]').click();
  const drawAgain = async () => { await openCart(); await closeCart(); };
  const status = () => page.locator('#status').evaluate(node => [node.textContent, node.dataset.error ?? null]);
  const add = () => page.locator('[data-action=add-to-cart]').click();
  const late = minute => ({ event_id: 'load-late-' + minute, at: '2026-11-18T12:07:00-05:00', operation: 'order.delayed', payload: { order_id: 'o-11', estimated_delivery: '2026-11-18T12:' + minute + ':00-05:00' } });
  const changeDuring = async (start, events) => {
    let next = await hold(ORDERS);
    await start();
    for (const [i, event] of events.entries()) {
      const held = next;
      await held.arrived;
      await t.event(event);
      next = i + 1 < events.length ? await hold(ORDERS) : null;
      await held.release();
    }
    await t.settled();
  };

  await page.addInitScript(() => {
    globalThis.__shown = () => {
      const row = document.querySelector('[data-order-id=o-11]')?.textContent.match(/(Preparing|On the way) · arriving about (\d+:\d+)/);
      const order = document.querySelector('article[data-order=o-11]');
      return [row ? row[1] + ' ' + row[2] : null, order ? order.querySelector('[data-order-status]').textContent + ' ' + order.textContent.match(/Estimated (\d+:\d+)/)?.[1] : null];
    };
    globalThis.__loaded = () => { const { orders, order } = globalThis.__load.state(); return [orders.find(({ id }) => id === 'o-11')?.status, order?.status, globalThis.__shown()]; };
    globalThis.__orderReads = 0;
    const json = Response.prototype.json;
    Response.prototype.json = async function () {
      const value = await json.call(this);
      if (value?.order) setTimeout(() => { globalThis.__orderReads += 1; });
      return value;
    };
  });
  await page.route('**/app.js', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + '\nglobalThis.__load = { recording, extra, extraError, plainError, removedText, state: () => S };' });
  });

  await t.open('[data-restaurant-id]');
  await nav('Orders');
  const listed = [(await shown())[0]];
  await openOrder();
  await page.evaluate(() => {
    const seen = globalThis.__seen = [];
    const note = () => {
      const now = globalThis.__loaded();
      if (JSON.stringify(seen.at(-1)) !== JSON.stringify(now)) seen.push(now);
    };
    note();
    new MutationObserver(note).observe(document.querySelector('#app'), { subtree: true, childList: true, attributes: true, characterData: true });
  });
  let reads = accountReads();
  await changeDuring(() => refresh.click(), [{ event_id: 'load-pickup', at: '2026-11-18T12:06:00-05:00', operation: 'order.picked_up', payload: { order_id: 'o-11' } }]);
  const loadedOnce = accountReads() - reads === 3 && same(await status(), ['All changes saved', null]), seen = await page.evaluate(() => globalThis.__seen);
  await allOrders();
  listed.push((await shown())[0]);
  check('When the courier picks up an order during a load, the list and the order both change to “On the way” and never disagree', same(listed, ['Preparing 12:19', 'On the way 12:19'])
    && same(seen, [['preparing', 'preparing', [null, 'Preparing 12:19']], ['picked_up', 'picked_up', [null, 'On the way 12:19']]]));
  check('After one change during a load, the page loads exactly once more', loadedOnce);

  const keptList = await view();
  await openOrder();
  const kept = await view();
  reads = accountReads();
  await changeDuring(() => refresh.click(), [late('30'), late('35')]);
  const tries = accountReads() - reads;
  await drawAgain();
  const orderView = [await view(), (await shown())[1]];
  await allOrders();
  check('When Plateway changes during both tries, the page shows the error and keeps the earlier view', tries === 3 && same(await status(), [CHANGED, 'true']) && same(orderView, [kept, 'On the way 12:19']) && same([await view(), (await shown())[0]], [keptList, 'On the way 12:19']));
  await refresh.click();
  await t.settled();
  await openDish();
  await changeDuring(() => refresh.click(), [late('36'), late('37')]);
  const sent = t.sent().length;
  await add();
  await page.locator('section:has([data-action=add-to-cart]) [role=alert][data-code=refresh_needed]').waitFor();
  await t.idle();
  check('After that, Add to cart says beside the button that a refresh is needed, and the page sends nothing', t.sent().length === sent && (await t.data()).cart.lines.length === 0);
  await refresh.click();
  await t.settled();
  await add();
  await page.locator('[data-flash]', { hasText: 'Added Tom Yum Soup' }).waitFor();
  await t.settled();
  const [line] = (await t.data()).cart.lines;
  await nav('Orders');
  const [latest] = await shown();
  await openOrder();
  check('Refresh shows the latest state, and Add to cart works again', line?.item_id === 'mi-3' && same([latest, (await shown())[1]], ['On the way 12:37', 'On the way 12:37']));

  reads = accountReads();
  const first = await hold(ORDERS);
  await refresh.click();
  await first.arrived;
  await t.event(late('40'));
  const second = await hold(ORDERS);
  await first.release();
  await second.arrived;
  await t.event(late('45'));
  await pick(page.locator('[data-field=search-address]'), 'a-2');
  await t.settled();
  const newer = await view(), newerShown = (await shown())[1], last = await hold('plateway.orders.get');
  await second.release();
  await last.arrived;
  const before = await orderReads();
  await last.release();
  await page.waitForFunction(count => globalThis.__orderReads > count, before);
  await drawAgain();
  const olderView = [await view(), (await shown())[1]];
  await allOrders();
  check('An older load with mixed versions that ends after a newer one leaves the newer view as it is, without an error', accountReads() - reads === 5 && same([newerShown, (await shown())[0]], ['On the way 12:45', 'On the way 12:45']) && same(olderView, [newer, newerShown]) && same(await status(), ['All changes saved', null]));
  await openCart();
  await page.locator('[data-action=increase][data-line-id="' + line.id + '"]').click();
  await page.locator('[data-flash], [role=alert]:not(:empty)').first().waitFor();
  await t.settled();
  check('After that older load, a change is still accepted', (await t.data()).cart.lines[0].quantity === 2);

  await closeCart();
  await nav('Orders');
  await changeDuring(() => page.reload(), [late('50'), late('55')]);
  check('If Plateway changes during both tries of the first load, the page shows only the error and Refresh', same(await status(), [CHANGED, 'true']) && await refresh.isEnabled() && await page.evaluate(() => ['nav', '#records', '.detail'].every(selector => document.querySelector(selector).childNodes.length === 0) && [...document.querySelectorAll('button, select')].filter(control => control.checkVisibility()).map(control => control.getAttribute('aria-label') || control.textContent).join() === 'Refresh'));
  await refresh.click();
  await t.settled();
  check('Refresh then loads the page', (await shown())[0] === 'On the way 12:55');

  const result = await page.evaluate(async () => {
    const { recording, extra, extraError } = globalThis.__load, versions = [], asked = [];
    const ui = recording({
      has: name => name !== 'absent',
      call: async (name, args) => {
        asked.push([name, args]);
        if (name === 'ok') return { version: { epoch: 1, revision: 2 }, args };
        throw name === 'lost' ? new TypeError('Failed to fetch') : Object.assign(Error(name), { code: name });
      }
    }, versions);
    const answers = [];
    for (const name of ['ok', 'absent', 'not_found', 'permission_denied', 'lost']) answers.push(await extra(ui, name, { id: name }));
    const message = extraError('again:o-1', '<b>Not loaded</b>');
    return { answers, versions, asked: asked.map(([name]) => name), message: [message instanceof HTMLElement, message.dataset.extraError, message.textContent, message.childElementCount] };
  });
  check('extra() returns the value and records its version, returns absent without a call if the tool is not in the list, and returns failed for every error', same(result.answers, [{ status: 'ok', value: { version: { epoch: 1, revision: 2 }, args: { id: 'ok' } } }, { status: 'absent' }, { status: 'failed' }, { status: 'failed' }, { status: 'failed' }])
    && same(result.versions, [{ epoch: 1, revision: 2 }]) && same(result.asked, ['ok', 'not_found', 'permission_denied', 'lost']));
  check('extraError() returns an element with the name of its block and only its text', same(result.message, [true, 'again:o-1', '<b>Not loaded</b>', 0]));

  const words = await page.evaluate(() => {
    const { plainError } = globalThis.__load;
    const coded = [['not_found', 'Line ol-o-10-1 is not on this order.'], ['invalid_state', 'Line ol-o-10-2 was removed before delivery.'], ['duplicate_request', 'Line ol-o-10-1 was already reported.'], ['invalid_option', 'Option op-2 is not offered for Pad Thai.'], ['not_found', 'Cart line cl-7 does not exist.'], ['not_found', 'Restaurant r-9 does not exist.'], ['not_found', 'Dish mi-40 does not exist.'], ['not_found', 'Address a-3 does not exist.'], ['not_found', 'Card c-2 does not exist.'], ['not_found', 'Order o-77 does not exist.'], ['invalid_state', 'A picked_up order cannot be cancelled.'], ['invalid_state', 'Order o-12 has recorded history after this time.'], ['invalid_state', 'This account has issued every ol ID it can; no further records can be created.'], ['payment_failed', 'The card was declined.']];
    const host = ['MCP request timed out: tools/call', 'MCP request timed out', 'MCP process is unavailable', 'Business operation not permitted', 'Tool discovery failed', 'Invalid request token', 'Request failed'];
    const out = [...coded.map(([code, message]) => plainError(Object.assign(Error(message), { code }))), ...host.map(message => plainError(Error(message))), plainError(new TypeError('Failed to fetch'))];
    return { texts: out.map(e => e.message), codes: out.map(e => e.code ?? null) };
  });
  const internal = /MCP|HTTP|tools\/|transport|[Ff]etch|\b[a-z]+_[a-z_]+\b|\b[a-z]{1,2}-[a-z0-9-]+\b|\bID\b/;
  check('Every message for a refused or failed request is in plain words, without a protocol or transport name, an error code or an internal ID, and keeps its code', words.texts.every(text => text.length > 0 && !internal.test(text))
    && same(words.texts.slice(0, 3), ['That item is not on this order.', 'That item was removed before delivery.', 'That item was already reported.'])
    && words.texts[10] === 'This order can no longer be cancelled.' && words.texts[13] === 'The card was declined.'
    && same(words.texts.slice(14, 17), ['The request timed out before Plateway answered.', 'The request timed out before Plateway answered.', 'Plateway is not available right now. Try again later.'])
    && words.texts[17] === 'This action is not allowed by the current policy.' && words.texts.at(-1) === 'The connection dropped before Plateway answered.'
    && same(words.codes, ['not_found', 'invalid_state', 'duplicate_request', 'invalid_option', 'not_found', 'not_found', 'not_found', 'not_found', 'not_found', 'not_found', 'invalid_state', 'invalid_state', 'invalid_state', 'payment_failed', null, null, null, null, null, null, null, null]));
  const removed = await page.evaluate(() => ['release', 'unavailable', null].map(globalThis.__load.removedText));
  check('A removed item gives its reason in plain words, not the stored reason code', same(removed, ['unavailable when the order was sent', 'unavailable', 'unavailable']));
}

module.exports = { id: 'load', steps, seed: light };
