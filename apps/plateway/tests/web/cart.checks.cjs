'use strict';
const { light, fixture, policies, same, byId, money, pictured, near, offered, groupsOf, simple, without, status, problem, working, saved, duplicate, WAIT, SIZES, shared, refreshOf } = require('./shared.cjs');

const several = group => group.required && group.max > 1;
const dish = fixture.dishes.find(record => near(record) && offered(record) && !pictured(record) && groupsOf(record).some(several));
const choice = groupsOf(dish).find(several);
const atShop = fixture.dishes.filter(record => record.restaurant_id === dish.restaurant_id && record.id !== dish.id && simple(record) && pictured(record));
const paid = record => groupsOf(record).flatMap(group => group.options).find(option => option.price_delta_cents > 0);
const extra = atShop.find(paid) ?? fixture.dishes.find(record => record.restaurant_id === dish.restaurant_id && record.id !== dish.id && simple(record) && paid(record)), plain = atShop.find(record => groupsOf(record).length === 0);
const distant = fixture.dishes.find(record => record.restaurant_id !== dish.restaurant_id && near(record) && simple(record));
const shop = byId(fixture.restaurants, dish.restaurant_id);
const past = fixture.orders.filter(order => order.status === 'delivered' && order.lines.length > 1 && order.lines.every(line => !line.removed && offered(byId(fixture.dishes, line.item_id)))).at(-1);
const [ADD, UPDATE, REMOVE, PLACE] = ['cart.add_item', 'cart.update_item', 'cart.remove_item', 'orders.place'].map(name => 'plateway.' + name);
const CLOSED = 'Plateway did not apply the earlier request to ', DENIED = 'The cart is not allowed by the current policy.';

async function steps(t) {
  const { page, check } = t, { frames, size, whole, escape, heard, twice, waiting } = await shared(t);
  const refresh = refreshOf(page), search = page.locator('.toolbar input[type=search]');
  const cross = page.locator('[data-action=close-window]'), cart = page.locator('[data-action=open-cart]'), go = page.locator('[data-action=go-to-checkout]'), save = page.locator('.window [data-action=save-line]');
  const retry = page.locator('[data-action=retry-unknown]'), dismiss = page.locator('[data-action=dismiss-unknown]'), undo = page.locator('[data-action=undo-remove]');
  const label = page.locator('.window [data-field=label]'), control = (name, line = 'ol-a') => page.locator('.window [data-action=' + name + '][data-line-id="' + line + '"]');
  const results = {};
  let seeds = 0, minute = 10;
  const note = (name, ...values) => { (results[name] ??= []).push(...values); };
  const lines = () => [
    { id: 'ol-a', item_id: dish.id, option_ids: [choice.options[0].id], quantity: 1, label: null },
    { id: 'ol-b', item_id: extra.id, option_ids: [paid(extra).id], quantity: 2, label: 'For Sam' }
  ];
  const base = edit => { const data = structuredClone(fixture); data.cart = { restaurant_id: shop.id, lines: lines() }; edit?.(data); return data; };
  const empty = data => { data.cart = { restaurant_id: null, lines: [] }; };
  const seed = async (data = base(), rules = policies) => { await t.loadSeed({ data, policies: rules, request_id: 'web-cart-' + (seeds += 1) }); };
  const change = (operation, payload) => t.event({ event_id: 'cart-' + (minute += 1), at: '2026-11-18T12:' + minute + ':00-05:00', operation, payload });
  const other = async (name, args) => {
    const answer = await t.host.client.call(name, { ...args, expected_version: await t.version(), request_id: 'other-' + (seeds += 1) });
    if (answer.status !== 'committed') throw Error(name + ' ' + answer.status);
  };
  const stored = async () => (await t.data()).cart.lines.map(line => [line.item_id, line.quantity, line.label]);
  const reload = async () => { await refresh.click(); await t.settled(); };
  const leave = async () => { if (await cross.isVisible()) await cross.click(); };
  const menu = async name => { await leave(); await page.locator('nav').getByRole('button', { name, exact: true }).click(); };
  const visit = async ({ restaurant_id } = dish) => {
    await menu('Restaurants');
    await page.locator('[data-restaurant-id="' + restaurant_id + '"]').click();
    await page.locator('article[data-restaurant="' + restaurant_id + '"]').waitFor();
    await t.settled();
  };
  const order = async () => {
    await menu('Orders');
    await page.locator('[data-order-id="' + past.id + '"]').click();
    await page.locator('article[data-order="' + past.id + '"]').waitFor();
    await t.settled();
  };
  const open = async () => { await cart.click(); await page.locator('.window[open] [data-window-heading]').waitFor(); };
  const start = async (data = base()) => { await leave(); await seed(data); await reload(); await visit(); await open(); };
  const scroll = y => page.locator('.window-body').evaluate((body, to) => { body.scrollTop = to; }, y);
  const draft = { chosen: choice.options.slice(1, 3).map(option => option.id), quantity: '3', label: 'For Alex' };
  const edit = async () => {
    await control('edit-line').click();
    await save.waitFor();
    await t.settled();
    for (const { id } of choice.options) await page.locator('.window [data-option="' + id + '"]').setChecked(draft.chosen.includes(id));
    await step(draft.quantity);
    await label.fill(draft.label);
  };
  const step = async want => {
    const count = page.locator('.window .line-fields [data-field=quantity]');
    for (let i = 0; i < 12; i += 1) {
      const now = Number(await count.textContent());
      if (now === Number(want)) return;
      await page.locator('.window .line-fields [aria-label="' + (now < Number(want) ? 'Increase' : 'Decrease') + ' quantity"]').click();
      await frames();
    }
    throw Error('the stepper did not reach ' + want);
  };
  const typing = async () => { await edit(); await label.focus(); await scroll(9999); await frames(); return look(); };
  const look = () => page.evaluate(() => {
    const windows = document.querySelectorAll('.frame dialog'), [root] = windows, node = document.activeElement, { dataset } = node, form = root.querySelector('[data-action=save-line]')?.closest('section');
    const keys = ['windowHeading', 'menuHeading', 'pageHeading', 'flash', 'action', 'field', 'option'].filter(key => key in dataset).map(key => dataset[key] === 'true' ? key : [key, dataset[key], dataset.lineId].filter(Boolean).join(' '));
    return {
      open: windows.length === 1 && root.open && root.matches(':modal') && root.dataset.window === 'cart', lines: [...root.querySelectorAll('.record[data-line-id]')].map(line => line.dataset.lineId), page: document.querySelector('.frame').dataset.page,
      edit: form?.checkVisibility() ? { chosen: [...form.querySelectorAll('input:checked')].map(input => input.value).filter(Boolean), quantity: form.querySelector('[data-field=quantity]').value, label: form.querySelector('[data-field=label]').value } : null,
      focus: keys[0] ?? (node === document.body ? 'nothing' : node.getAttribute('aria-label') || node.textContent), outlined: node.matches(':focus-visible') && getComputedStyle(node).outlineStyle === 'solid', y: root.querySelector('.window-body').scrollTop, closed: globalThis.__closed
    };
  });
  const closed = async (focus = 'action open-cart') => { const now = await look(); return !now.open && now.lines.length === 0 && now.edit === null && now.focus === focus; };
  const still = (now, then) => now.open && same({ ...now, closed: 0, outlined: 0 }, { ...then, closed: 0, outlined: 0 });
  const beside = width => width > 760 ? page.mouse.click(500, 500) : Promise.resolve();

  t.allowConsole(/net::ERR_FAILED/);
  await t.open('[data-restaurant-id]');

  for (const [width, height] of SIZES) {
    await size(width, height);
    const phone = width === 390;

    await start();
    const { cart: read } = await t.host.client.call('plateway.cart.get', {}).then(answer => ({ cart: answer }));
    const shape = await page.evaluate(() => {
      const root = document.querySelector('.window'), box = root.getBoundingClientRect(), find = selector => root.querySelector(selector), at = node => node.getBoundingClientRect();
      const heading = find('[data-window-heading]'), button = at(find('[data-action=go-to-checkout]')), rows = [...root.querySelectorAll('.record[data-line-id]')], subtotal = at(find('[data-subtotal]'));
      return {
        box: [box.x, box.y, box.width, box.height], behind: getComputedStyle(root, '::backdrop').backgroundColor, name: root.getAttribute('aria-labelledby') === heading.id && heading.innerText.replace(/\s+/g, ' '),
        order: [at(heading).bottom, at(rows[0]).top, at(rows[1]).top, subtotal.top].every((y, i, all) => i === 0 || y >= all[i - 1]), button: [button.top >= at(heading).bottom && button.bottom <= at(rows[0]).top, button.top >= at(find('.window-body')).bottom && button.bottom < box.bottom], wide: button.width > box.width * 0.85,
        rows: rows.map(row => {
          const parts = ['img', '.record-title', '[data-label]', '[data-price]', '[role=group]', '[data-action=edit-line]', '[data-action=remove-line]', '[data-action=decrease]'].map(selector => row.querySelector(selector) && at(row.querySelector(selector))), [photo, title, , price, steps, change, remove, less] = parts;
          return [!!photo && photo.right <= title.left, title.bottom <= price.top && steps.left >= price.right && steps.top < price.bottom && steps.bottom > title.top,
            remove ? change.top >= price.bottom && remove.left >= change.right : change.top >= price.bottom, !!remove, !!less];
        }),
        parts: ['#status', '.notices', '[role=status].live'].map(selector => [document.querySelectorAll('main ' + selector).length, root.querySelectorAll(selector).length]), top: [...find('.window-top').children].map(node => node.dataset.action).join() === 'close-window' && find('.window-top').innerText.trim() === '', h1: document.querySelectorAll('h1').length,
        single: [root.querySelectorAll('[data-action=go-to-checkout]').length, [...document.querySelectorAll('button')].filter(node => node.getAttribute('aria-label') === 'Refresh').map(node => root.contains(node))]
      };
    });
    note('shape', same(shape.box, phone ? [0, 0, 390, 844] : [800, 0, 480, 900]), shape.behind === 'rgba(0, 0, 0, 0)', shape.name === 'Cart ' + shop.name, shape.order, same(shape.button, phone ? [false, true] : [true, false]), shape.wide, same(shape.rows, [[false, true, true, false, true], [pictured(extra), true, true, true, true]]),
      same(shape.parts, [[0, 1], [0, 1], [1, 1]]), shape.top, shape.h1 === 1, same(shape.single, [1, [false]]), (await look()).focus === 'windowHeading');
    const text = await page.locator('.window').innerText();
    note('amounts', same(text.match(/[+−]?\$[\d,.]+\d/g), [money(read.lines[0].subtotal_cents), '+' + money(paid(extra).price_delta_cents), money(read.lines[1].subtotal_cents), money(read.subtotal_cents)]),
      [dish.name, choice.options[0].name, extra.name, paid(extra).name, 'Label: For Sam'].every(part => text.includes(part)), !/promo|deal|offer|reward|popular|estimate|total(?<!subtotal)/i.test(text.replace(/subtotal/gi, '')));

    await edit();
    const editor = await page.evaluate(() => {
      const root = document.querySelector('.window'), form = root.querySelector('[data-action=save-line]').closest('section');
      const fields = form.querySelector('.line-fields'), input = form.querySelector('[data-field=label]'), steps = fields.querySelector('.stepper'), box = node => node.getBoundingClientRect();
      const actions = form.querySelector('.form-actions');
      return {
        selects: root.querySelectorAll('select').length, columns: getComputedStyle(fields).gridTemplateColumns.split(' ').length,
        full: Math.round(box(input).width) >= Math.round(box(fields).width) - 2 && box(input).width > 200,
        labels: [...steps.querySelectorAll('button')].map(node => node.getAttribute('aria-label')), shown: steps.querySelector('[data-field=quantity]').textContent,
        round: [...steps.querySelectorAll('button')].every(node => box(node).height >= 44 && box(node).width >= 44 && getComputedStyle(node).borderRadius === '50%'),
        placed: box(steps).bottom <= box(input).top && box(steps).left >= box(fields).left - 1 && !actions.querySelector('.stepper')
          && [...actions.querySelectorAll('button')].map(node => node.textContent).join('|') === 'Cancel|Save changes'
      };
    });
    note('edit stepper', editor.selects === 0, editor.columns === 1, editor.full, same(editor.labels, ['Decrease quantity', 'Increase quantity']), editor.shown === draft.quantity, editor.round, editor.placed);
    for (const [name, close] of [['cross', () => cross.click()], ['Escape', () => page.keyboard.press('Escape')], ['beside', () => phone ? page.keyboard.press('Escape') : page.mouse.click(500, 500)]]) {
      await close();
      const after = await closed(), behind = (await look()).page;
      await (name === 'Escape' ? cart.focus().then(() => page.keyboard.press('Enter')) : cart.click());
      await t.settled();
      const now = await look();
      note('closing', after, behind === 'restaurant', same(now.edit, draft), now.focus === 'windowHeading' && now.y === 0 && (name !== 'Escape' || now.outlined));
    }
    if (!phone) {
      await page.mouse.move(1000, 110);
      await page.mouse.down();
      await page.mouse.move(400, 300);
      await page.mouse.up();
    }
    note('closing', (await look()).open);
    await page.locator('.window [data-action=cancel-edit]').focus();
    await page.keyboard.press('Enter');
    note('closing', (await look()).edit === null && (await look()).focus === 'windowHeading');

    const y = await page.evaluate(() => scrollY);
    await page.locator('#window-heading').focus();
    for (const key of ['End', 'PageDown', 'Space']) { await page.keyboard.press(key); await frames(); }
    await page.mouse.move(20, 300);
    await page.mouse.wheel(0, 400);
    await search.evaluate(node => node.focus());
    const stops = [];
    for (let i = 0; i < 20; i += 1) {
      await page.keyboard.press('Tab');
      stops.push(await page.evaluate(() => { const node = document.activeElement; return node === document.body ? 'browser' : document.querySelector('.window').contains(node) ? 'window' : 'page'; }));
    }
    const kept = await look(), row = await page.locator('[data-item-id="' + plain.id + '"]').boundingBox();
    note('behind', kept.open && kept.page === 'restaurant', await page.evaluate(() => scrollY) === y, stops.includes('window') && !stops.includes('page'));
    const panel = await page.locator('.window').boundingBox();
    if (phone) await page.keyboard.press('Escape'); else await page.mouse.click(Math.max(10, Math.min(row.x + 20, panel.x - 40)), Math.min(row.y, height) - 5 - (row.y > height ? 200 : 0));
    await t.settled();
    note('behind', await closed() && await page.locator('.window [data-dish]').count() === 0);

    for (const y of [0, 9999]) {
      if (!(await look()).open) await open();
      await edit();
      for (const { id } of choice.options) await page.locator('.window [data-option="' + id + '"]').uncheck();
      await scroll(y);
      for (const message of ['Choose 1 to 2 for ' + choice.name + '.', 'Labels are limited to 40 characters.']) {
        const sent = t.sent().length, said = await heard(() => save.click());
        note('missing', same(said, [problem(message)]), t.sent().length === sent, await page.evaluate(() => {
          const button = document.querySelector('.window [data-action=save-line]').getBoundingClientRect(), [alert, ...more] = [...document.querySelectorAll('.window [role=alert]')].filter(node => node.textContent), box = alert.getBoundingClientRect(), body = document.querySelector('.window-body').getBoundingClientRect();
          return more.length === 0 && button.top - box.bottom >= 0 && button.top - box.bottom < 30 && box.top >= body.top && button.bottom <= body.bottom;
        }));
        await page.locator('.window [data-option="' + choice.options[0].id + '"]').check();
        await label.fill('x'.repeat(41));
      }
      await page.locator('.window [data-action=cancel-edit]').click();
    }
    note('missing', same(await stored(), [[dish.id, 1, null], [extra.id, 2, 'For Sam']]));
  }

  for (const [width, height] of SIZES) {
    await size(width, height);

    await start();
    const typed = await typing();
    let held = await t.holdAfterReply(call => call.name === 'plateway.menu_items.get');
    await refresh.click();
    await held.arrived;
    note('load', await cross.isDisabled());
    await cross.evaluate(button => button.click());
    await beside(width);
    note('load', (await look()).open);
    await label.focus();
    note('load', await escape() === 2, still(await look(), typed));
    await held.release();
    await t.settled();
    note('load', still(await look(), typed));
    for (const [move, focus] of [[() => {}, 'action close-window'], [() => page.keyboard.press('Tab'), null]]) {
      await cross.focus();
      held = await t.holdAfterReply(call => call.name === 'plateway.account.get');
      await refresh.click();
      await held.arrived;
      note('load focus', await escape() === 2, (await look()).focus === 'nothing');
      await move();
      const moved = (await look()).focus;
      await held.release();
      await t.settled();
      const now = await look();
      note('load focus', now.open && same(now.edit, draft), focus ? now.focus === focus : moved !== 'nothing' && now.focus === moved && now.focus !== 'action close-window');
    }

    held = await t.holdAfterReply(call => call.name === 'plateway.account.get');
    await label.click();
    await refresh.click();
    await held.arrived;
    await page.keyboard.press('Escape');
    await held.release();
    await t.settled();
    const waited = await look();
    await page.keyboard.press('Escape');
    note('after load', same(waited.edit, draft), await closed());
    await open();
    await page.locator('.window').evaluate(root => root.close());
    await frames();
    note('after load', await closed());
    await reload();
    note('after load', !(await look()).open);
    await open();
    note('after load', same((await look()).edit, draft));

    await label.focus();
    held = await t.holdAfterReply(call => call.name === UPDATE);
    const raised = await heard(async () => {
      await control('increase', 'ol-b').click();
      await held.arrived;
      note('request', await cross.isDisabled() && await page.evaluate(() => !!document.querySelector('dialog.window:modal')));
      await cross.evaluate(button => button.click());
      await beside(width);
      note('request', await escape() === 2, (await look()).open && same((await look()).edit, draft));
      await held.release();
      await page.locator('[data-flash]').waitFor();
    });
    note('request', (await look()).open && same((await look()).edit, draft), same(raised, [working('window'), saved('window'), status('window', extra.name + ': quantity 3.')]), same(await stored(), [[dish.id, 1, null], [extra.id, 3, 'For Sam']]));

    await start();
    if ((await look()).edit) await page.locator('.window [data-action=cancel-edit]').click();
    await reload();
    let failing = await t.failRead(call => call.name === 'plateway.menu_items.get' && call.arguments.item_id === dish.id);
    await control('edit-line').click();
    await page.locator('.window #status[data-error=true]').waitFor();
    await t.settled();
    await failing.release();
    const before = await look();
    await cross.click();
    await open();
    note('failed edit', before.open && before.edit === null && before.focus === 'action edit-line ol-a', (await look()).edit === null);
    await reload();
    note('failed edit', (await look()).edit === null);

    await edit();
    await seed(base(), without('cart.get'));
    held = await t.holdAfterReply(call => call.name === 'plateway.orders.list');
    await refresh.click();
    await held.arrived;
    note('policy', await escape() === 1, !(await look()).open);
    await held.release();
    await t.settled();
    note('policy', await closed() && (await look()).page === 'restaurant');

    const sentBefore = t.sent().length, denied = await heard(() => cart.click()), repeated = await heard(() => cart.click()), text = () => page.locator('main .notices > .form-error').innerText();
    note('denied', same(denied, [problem(DENIED, 'page')]) && repeated.length === 0, t.sent().length === sentBefore && !(await look()).open && (await look()).focus === 'action open-cart', await text() === DENIED && await cart.getAttribute('aria-label') === 'Cart' && await cart.innerText() === '');
    await page.locator('[data-item-id="' + plain.id + '"]').click();
    await page.locator('.window [data-dish]').waitFor();
    await t.settled();
    note('denied', !(await page.locator('#app').innerText()).includes(DENIED));
    await seed(base(empty), without('cart.get'));
    await order();
    await reload();
    const noCart = await heard(() => page.locator('[data-action=reorder]').click().then(() => page.locator('main [data-flash]').waitFor()));
    note('denied', same(noCart, [working('page'), saved('page')]) && await closed('flash') && (await look()).page === 'order');
    await cart.click();
    await seed();
    await reload();
    note('policy', await closed('Refresh'));
    await cart.click();
    note('denied', (await look()).open && !(await page.locator('#app').innerText()).includes(DENIED) && (await look()).focus === 'windowHeading');

    await start();
    await waiting(t.dropBeforeSend, UPDATE, () => control('increase').click());
    await seed(base(), without('cart.get'));
    failing = await t.failRead(call => call.name === 'plateway.orders.list');
    await refresh.click();
    await page.locator('#status[data-error=true]').waitFor();
    await t.settled();
    await failing.release();
    const failed = (await look()).open;
    await dismiss.click();
    note('policy', failed, await closed());
    await reload();
    note('policy', !(await look()).open);

    for (const [missing, gone, left] of [
      ['cart.update_item', ['decrease', 'increase', 'edit-line'], ['remove-line']],
      ['cart.remove_item', ['remove-line'], ['increase', 'edit-line']],
      ['menu_items.get', ['edit-line'], ['increase']]
    ]) {
      await start();
      await edit();
      await seed(base(), without(missing));
      await reload();
      const now = await look(), counts = await Promise.all([gone, left].map(names => Promise.all(names.map(name => control(name).count()))));
      note('controls', now.open && same(now.lines, ['ol-a', 'ol-b']), counts[0].every(count => count === 0) && counts[1].every(count => count === 1), missing === 'cart.remove_item' ? same(now.edit, draft) && await control('decrease').count() === 0 && await control('decrease', 'ol-b').count() === 1 : now.edit === null,
        await control('remove-line', 'ol-b').count() === (missing === 'cart.remove_item' ? 0 : 1),
        await control('remove-line').count() === (missing === 'cart.update_item' ? 1 : 0),
        await page.locator('.window [data-quantity=ol-b]').innerText() === '2' && await go.isEnabled());
    }

    await start();
    await typing();
    await other(UPDATE, { line_id: 'ol-b', quantity: 4 });
    const stale = await heard(() => save.click());
    note('refresh', same(stale, [working('window'), problem('Plateway changed since this page last read it. Check the refreshed details, then try again.'), saved('window')]), same((await look()).edit, draft), (await look()).focus === 'action save-line', await page.locator('.window [data-quantity=ol-b]').innerText() === '4', same(await stored(), [[dish.id, 1, null], [extra.id, 4, 'For Sam']]));
    const again = await heard(reload);
    note('refresh', same(again, [saved('window')]), same((await look()).edit, draft) && (await look()).focus === 'action save-line');
    await change('menu_item.availability_changed', { item_id: extra.id, available: false });
    await reload();
    note('refresh', (await page.locator('.window .record[data-line-id=ol-b]').innerText()).includes('No longer available'), same((await look()).edit, draft));
    await seed(base(data => { Object.assign(data, { orders: [], notices: [] }); byId(data.dishes, extra.id).available = false; for (const group of byId(data.dishes, dish.id).option_groups) group.options = group.options.filter(option => option.id !== draft.chosen[1]); }));
    await scroll(9999);
    const bottom = await look();
    await reload();
    note('refresh', same((await look()).edit, { ...draft, chosen: draft.chosen.slice(0, 1) }), Math.abs((await look()).y - bottom.y) < 60);
    await label.focus();
    await seed(base(data => { data.cart.lines = data.cart.lines.slice(1); }));
    await reload();
    note('refresh', same((await look()).lines, ['ol-b']) && (await look()).edit === null);
    await control('increase', 'ol-b').focus();
    await seed(base(empty));
    await page.evaluate(() => { document.querySelector('.toolbar [aria-label=Refresh]').click(); });
    await t.settled();
    note('refresh', (await look()).open && (await look()).focus === 'windowHeading');
    const bare = await page.locator('.window').evaluate(root => ({ heading: root.querySelector('[data-window-heading]').innerText, text: root.querySelector('.window-body').innerText.trim() + root.querySelector('.window-foot').innerText.trim(), buttons: [...root.querySelectorAll('button')].filter(button => button.checkVisibility()).map(button => button.getAttribute('aria-label') ?? button.textContent), icon: root.querySelectorAll('.empty svg').length }));
    note('empty', bare.heading === 'Your cart is empty', bare.text.replace(bare.heading, '').trim() === 'Add dishes from a restaurant.', same(bare.buttons, ['Close']), bare.icon === 1);

    await size(width, 620);
    await start();
    await typing();
    await label.evaluate(field => { const body = field.closest('.window-body'); body.scrollTop -= body.getBoundingClientRect().bottom - field.getBoundingClientRect().bottom - 2; });
    await frames();
    for (const next of [761, 760, 390, 1280, width]) {
      await size(next, 620);
      const now = await look(), inside = await label.evaluate(field => { const box = field.getBoundingClientRect(), body = field.closest('.window-body').getBoundingClientRect(); return [Math.round(box.top - body.top), Math.round(body.bottom - box.bottom)]; });
      note('crossing', now.open && same(now.edit, draft) && now.focus === 'field label', inside.every(gap => gap >= 0));
    }
    await size(width, height);
    await go.focus();
    for (const next of [760, 1280, width]) { await size(next, height); note('crossing', (await look()).focus === 'action go-to-checkout'); }
    await page.locator('[data-action=cancel-edit]').click();
  }

  const long = 'W'.repeat(80), named = data => { byId(data.dishes, dish.id).name = long; };
  for (const [width, height] of SIZES) {
    await size(width, height);

    await start(base(named));
    await typing();
    let lost, from;
    const told = await heard(async () => { [lost, from] = await waiting(t.dropAfterCommit, UPDATE, () => save.click()); });
    const text = 'Plateway did not confirm the request to change ' + long + ' (the connection dropped), so it may or may not have taken effect. Retry sends exactly the same request again: it takes effect at most once, and the result stays unconfirmed if Plateway still can’t verify it. Other changes wait until this is settled.';
    note('banner', same(told, [working('window'), problem(WAIT), saved('window')]), (await look()).focus === 'action save-line' && same((await look()).edit, draft), same(await page.locator('.banner').evaluateAll(list => list.map(banner => [!!banner.closest('.window'), ...[...banner.querySelectorAll('h2, p, button')].map(node => node.textContent)])), [[true, 'Waiting for Plateway', text, 'Dismiss', 'Retry']]));
    for (const y of [0, 9999]) { await scroll(y); note('banner', await whole('.banner')); }
    note('banner', same(await heard(() => control('increase', 'ol-b').click()), [problem('Plateway has not answered the earlier request to change ' + long + '. Retry or dismiss it first.')]));
    await reload();
    note('banner', await whole('.banner') && same((await look()).edit, draft));
    await size(width === 390 ? 1280 : 390, 844);
    note('banner', await whole('.banner') && same((await look()).edit, draft));
    await size(width, height);

    await page.locator('#window-heading').focus();
    const stops = [];
    for (let i = 0; i < 60 && stops.at(-5)?.name !== null; i += 1) {
      await page.keyboard.press('Tab');
      stops.push(await page.evaluate(() => {
        const node = document.activeElement;
        if (node === document.body) return { name: null };
        const root = document.querySelector('.window'), box = node.getBoundingClientRect(), outer = (node.closest('.window-body') ?? root).getBoundingClientRect(), style = getComputedStyle(node);
        const hits = [0.1, 0.5, 0.9].every(y => node.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height * y)));
        return { name: node.getAttribute('aria-label') ?? node.textContent, good: root.contains(node) && hits && box.top >= outer.top && box.bottom <= outer.bottom && style.outlineStyle === 'solid' && parseFloat(style.outlineWidth) >= 2 };
      }));
    }
    const round = stops.findIndex(({ name }) => name === null), names = stops.map(({ name }) => name), first = names.findIndex(name => name?.startsWith('Increase')), button = names.indexOf(names.find(name => name?.startsWith('Go to checkout')));
    note('keyboard', round > 8 && same(names.slice(round + 1, round + 4), ['Close', 'Dismiss', 'Retry']), stops.every(({ name, good }) => name === null || name && good), width === 390 ? button === round - 1 : button >= 0 && button < first,
      await page.evaluate(() => [[...document.querySelectorAll('.window :is(h1, h2, h3, h4)')].filter(node => node.checkVisibility()).map(node => node.localName), [...document.querySelectorAll('[aria-current=page]')].map(node => node.dataset.section), document.querySelector('[data-action=open-cart]').getAttribute('aria-haspopup')].join(' ')) === 'h2,h2,h3 restaurants dialog',
      await page.locator('.window :is(button, select, [data-field=label], label:has(> input:is([type=radio], [type=checkbox])))').evaluateAll(list => { const visible = list.filter(node => node.checkVisibility()); return visible.length > 12 && visible.every(node => node.getBoundingClientRect().height >= 40 && node.getBoundingClientRect().width >= 40); }),
      await page.locator('.window, .window-body, .window-foot').evaluateAll(list => list.length === 3 && list.every(node => node.scrollWidth <= node.clientWidth)) && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    const sent = t.sent().length;
    await dismiss.focus();
    await page.keyboard.press('Enter');
    await t.settled();
    note('dismiss', t.sent().length === sent && same(await stored(), [[dish.id, 3, 'For Alex'], [extra.id, 2, 'For Sam']]), await page.locator('.banner').count() === 0 && (await page.locator('.window [role=alert]').allInnerTexts()).join('') === '', (await look()).focus === 'windowHeading' && same((await look()).edit, draft));

    await start();
    await typing();
    [lost, from] = await waiting(t.dropAfterCommit, UPDATE, () => save.click());
    const done = await heard(() => retry.click().then(() => page.locator('[data-flash]').waitFor()));
    note('retry', twice(lost, from), same(done, [working('window'), saved('window'), status('window', duplicate('change ' + dish.name))]), (await look()).open && (await look()).edit === null && (await look()).focus === 'windowHeading', same(await stored(), [[dish.id, 3, 'For Alex'], [extra.id, 2, 'For Sam']]));

    await start();
    await typing();
    [lost, from] = await waiting(t.dropAfterCommit, UPDATE, () => control('increase', 'ol-b').click());
    await waiting(t.dropAfterCommit, UPDATE, () => retry.click());
    const unsure = [twice(lost, from), await whole('.banner'), same((await look()).edit, draft), (await look()).focus === 'action retry-unknown', await page.locator('[data-flash]').count() === 0];
    await scroll(0);
    const settled = await heard(() => retry.click().then(() => page.locator('[data-flash]').waitFor()));
    note('lost twice', ...unsure, twice(lost, from, 3), same(settled, [working('window'), saved('window'), status('window', duplicate('change ' + extra.name + ' to 3'))]), same((await look()).edit, draft) && await whole('.window .flash'), same(await stored(), [[dish.id, 1, null], [extra.id, 3, 'For Sam']]));

    await start();
    await typing();
    [lost, from] = await waiting(t.dropBeforeSend, UPDATE, () => control('increase', 'ol-b').click());
    await change('menu_item.price_changed', { item_id: plain.id, price_cents: plain.price_cents + 100 });
    const refusal = CLOSED + 'change ' + extra.name + ' to 3; nothing was done. Start it again if you still want it.';
    const refused = await heard(() => retry.click());
    note('refused', twice(lost, from), same(refused, [working('window'), problem(refusal), saved('window')]), await whole('.window .notices > .form-error'), same((await look()).edit, draft) && (await look()).focus === 'windowHeading', same(await stored(), [[dish.id, 1, null], [extra.id, 2, 'For Sam']]));
    await seed(base(), without('cart.get'));
    note('refused', same(await heard(reload), [saved('page')]), !(await look()).open && await page.locator('main .notices > .form-error').innerText() === refusal);

    await start();
    await cross.click();
    await open();
    await go.click();
    await page.locator('[data-action=preview]').click();
    await page.locator('[data-action=place-order]').waitFor();
    await t.settled();
    [lost, from] = await waiting(t.dropAfterCommit, PLACE, () => page.locator('[data-action=place-order]').click());
    await page.locator('.toolbar [data-action=go-back]').click();
    await open();
    note('moved on', await whole('.banner') && await page.locator('.banner').count() === 1);
    let held = await t.holdAfterReply(call => call.name === PLACE);
    const placed = await heard(async () => {
      await retry.click();
      await held.arrived;
      note('moved on', await escape() === 2, (await look()).open);
      const next = await t.holdAfterReply(call => call.name === 'plateway.account.get');
      await held.release();
      await next.arrived;
      note('moved on', !(await look()).open && (await look()).page === 'restaurant');
      await next.release();
      await page.locator('article[data-order]').waitFor();
    });
    const data = await t.data();
    note('moved on', twice(lost, from), await closed('pageHeading') && (await look()).page === 'order', same(placed, [working('window'), saved('page'), status('page', 'This order was already placed; it was not placed or charged again.')]), data.orders.length === fixture.orders.length + 1 && data.cart.lines.length === 0);
    await reload();
    note('moved on', await closed('Refresh') && (await look()).page === 'order');

    await start(base(empty));
    await cross.click();
    await page.locator('[data-item-id="' + plain.id + '"]').click();
    await page.locator('[data-action=add-to-cart]').waitFor();
    await t.settled();
    [lost, from] = await waiting(t.dropAfterCommit, ADD, () => page.locator('[data-action=add-to-cart]').click());
    await cross.click();
    await open();
    note('same page', (await look()).lines.length === 1, await whole('.banner'));
    const added = await heard(() => retry.click().then(() => page.locator('[data-flash]').waitFor()));
    note('same page', twice(lost, from), same(added, [working('window'), saved('window'), status('window', duplicate('add ' + plain.name))]), (await look()).open && (await look()).focus === 'windowHeading', await whole('.window .flash'), same(await stored(), [[plain.id, 1, null]]));
    note('same page', (await heard(leave)).length === 0, await closed(), await page.locator('main [data-flash]').count() === 1);

    const between = selector => page.evaluate(target => {
      const [node, bar, tabs] = [target, '.toolbar', 'nav'].map(name => document.querySelector(name)), box = node.getBoundingClientRect(), low = innerWidth <= 760 ? tabs.getBoundingClientRect().top : innerHeight;
      return box.top >= bar.getBoundingClientRect().bottom && box.bottom <= low && [0.02, 0.5, 0.98].every(y => node.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height * y)));
    }, selector);
    await start();
    await cross.click();
    await page.evaluate(() => scrollTo(0, 9999));
    await open();
    await waiting(t.dropBeforeSend, UPDATE, () => control('increase').click());
    await page.keyboard.press('Escape');
    await frames();
    note('banner back', await closed(), await page.locator('.banner').count() === 1 && await between('main .banner'));
    await dismiss.click();

    await start();
    await typing();
    const removed = await heard(() => control('remove-line', 'ol-b').click().then(() => undo.waitFor()));
    note('undo', same(removed, [working('window'), saved('window'), status('window', 'Removed ' + extra.name + '.')]), (await look()).open && same((await look()).edit, draft) && (await look()).focus === 'windowHeading' && await whole('.window .flash'));
    await cross.click();
    const onPage = await page.locator('main [data-action=undo-remove]').count();
    await open();
    const restored = await heard(() => undo.click().then(() => page.locator('[data-flash]', { hasText: 'Put ' + extra.name + ' back' }).waitFor()));
    const [back] = (await t.data()).cart.lines.slice(-1);
    note('undo', onPage === 1, same(restored, [working('window'), saved('window'), status('window', 'Put ' + extra.name + ' back in your cart.')]), same([back.item_id, back.option_ids, back.quantity, back.label], [extra.id, [paid(extra).id], 2, 'For Sam']) && same((await look()).edit, draft));
    await control('remove-line', back.id).click();
    await undo.waitFor();
    await t.settled();
    await seed(base(), without('cart.add_item'));
    await reload();
    note('undo', await undo.count() === 0 && (await look()).open);

    await start(base(value => { value.cart.lines = value.cart.lines.slice(1); }));
    await control('remove-line', 'ol-b').click();
    await undo.waitFor();
    await t.settled();
    await other(ADD, { item_id: distant.id, option_ids: [], quantity: 1 });
    await reload();
    const clash = await heard(() => undo.click().then(() => page.locator('.window .notices [data-code=different_restaurant]').waitFor()));
    note('conflict', same(clash, [working('window'), problem('The cart holds dishes from another restaurant.'), saved('window')]), (await look()).open && await whole('.window .notices > .form-error'), same(await stored(), [[distant.id, 1, null]]) && (await page.locator('#window-heading').innerText()).includes(byId(fixture.restaurants, distant.restaurant_id).name));

    await leave();
    await seed(base(empty));
    await reload();
    await order();
    const reordered = await heard(() => page.locator('[data-action=reorder]').click().then(() => page.locator('.window[open] [data-flash]').waitFor()));
    const landed = await look();
    note('reorder', landed.open && landed.page === 'order' && landed.focus === 'flash', same(reordered, [working('page'), saved('page')]), (await page.locator('[data-flash]').innerText()) === 'Added ' + past.lines.length + ' items from your ' + byId(fixture.restaurants, past.restaurant_id).name + ' order to your cart.', await whole('.window .flash'), same((await stored()).map(([id]) => id), past.lines.map(line => line.item_id)));
    await cross.click();
    note('reorder', await closed() && (await look()).page === 'order');

    for (const inside of ['order', 'cart', 'dish']) {
      await seed(base(empty));
      await reload();
      await order();
      [lost, from] = await waiting(t.dropAfterCommit, ADD, () => page.locator('[data-action=reorder]').click());
      if (inside === 'cart') await open();
      if (inside === 'dish') {
        await visit();
        await page.locator('[data-item-id="' + plain.id + '"]').click();
        await page.locator('.window [data-dish]').waitFor();
        await t.settled();
        const last = await t.holdAfterReply(call => call.name === ADD && call.arguments.item_id === past.lines.at(-1).item_id);
        await retry.click();
        await last.arrived;
        const next = await t.holdAfterReply(call => call.name === 'plateway.account.get');
        await last.release();
        await next.arrived;
        note('reorder', await page.locator('.window[open]').count() === 0);
        await next.release();
      } else await retry.click();
      await page.locator('.window[open] [data-flash]', { hasText: 'from your ' + byId(fixture.restaurants, past.restaurant_id).name + ' order' }).waitFor();
      await t.settled();
      const now = await look();
      note('reorder', now.open && now.page === (inside === 'dish' ? 'restaurant' : 'order') && now.focus === 'flash', same(t.sent(ADD).slice(from, from + 2), [lost.request, lost.request]), same((await stored()).map(([id]) => id), past.lines.map(line => line.item_id)));
      await cross.click();
    }
  }

  for (const [key, count, name] of [
    ['shape', 24, 'At both widths, the cart opens in the one modal window, at the right over a page that is not dimmed or full screen, with focus on its heading, the parts in their places, only the cross above the heading and no Refresh inside, the status, the messages and its own live region'],
    ['amounts', 6, 'The cart shows each line’s name, options, label and subtotal and the subtotal, exactly as the App returns them, and no other amount, total or promotion'],
    ['closing', 28, 'The cross, Escape and, on desktop, a click beside the cart close it, focus the cart button and keep the line edit; dragging out of the cart does not close it; Cancel focuses the heading'],
    ['behind', 8, 'While the cart is open, the page behind it cannot be scrolled or reached by keyboard, and a click there only closes the cart'],
    ['edit stepper', 14, 'A line edit has no drop-down: the quantity is the dish window’s own stepper, with round 44 px buttons, above a receipt label that is one full-width field'],
    ['missing', 26, 'If a required choice is missing or the label is too long in a line edit, the message is directly above Save, in view, is announced once, and nothing is sent'],
    ['keyboard', 12, 'By keyboard, with the Retry banner, a line edit and long texts, every control in the cart has a name, shows its focus, is not covered and is at least 40 px high, in the order on screen; no heading level is skipped, the menu still marks the page behind, and nothing scrolls sideways'],
    ['load', 10, 'While a load is running, the cross and a click beside the cart do nothing, and if repeated Escape closes the cart, it opens again with the same line edit, scroll position and focus'],
    ['load focus', 16, 'In the cart, a control that loses focus because of a load gets it back, also after a forced close, unless the user has moved on'],
    ['after load', 10, 'If the browser closes the cart when nothing is running any more, it stays closed, and the line edit is kept'],
    ['request', 12, 'While a cart request is running, the cross and a click beside the cart do nothing and Refresh is behind the modal cart, and a forced close keeps the cart and the line edit; the result is announced once'],
    ['failed edit', 6, 'A dish that cannot be read opens no edit form, its Edit button keeps focus, and no later redraw or Refresh opens the form'],
    ['policy', 14, 'If the policy removes the cart read, the cart closes, also after a forced close during that load or after a failed load, focuses the cart button, and does not open again by itself'],
    ['denied', 12, 'Without the cart read, the cart button has no number; pressing it opens and sends nothing and says why on the page, announced once, also if it is pressed again, until the next action; Reorder then focuses its message on the page'],
    ['controls', 36, 'Without the tool to change a line, to remove one or to read a dish, the cart stays open and loses exactly those controls, with every quantity still shown, and a line at quantity one keeps Remove only while the stepper cannot remove it'],
    ['refresh', 26, 'After an old version, Refresh, a sold-out dish, a removed option, a removed line and an emptied cart, the cart shows the new state and keeps the line edit as far as it still applies; the error is announced once'],
    ['empty', 8, 'The empty cart has only its drawing, its heading and one line, with no button to browse restaurants or go to checkout'],
    ['crossing', 26, 'Crossing 760 px in both directions keeps the cart, the line edit, the focused field in view, and the focus on “Go to checkout”'],
    ['banner', 16, 'After a lost cart change, the only Retry banner is in the cart with its exact new text, and all of it is in view and not covered, also with a long name, a scrolled cart, Refresh and the other width; each message is announced once'],
    ['dismiss', 6, 'In the cart, Dismiss sends nothing, keeps the line edit, focuses the heading and leaves no message about the request'],
    ['retry', 8, 'Retry of a lost line edit sends exactly the stored request and closes the form, but not the cart; the result is announced once'],
    ['lost twice', 18, 'If the reply to Retry is lost too, the result stays unconfirmed in the cart; the next Retry sends exactly the same request, and the change is made once'],
    ['refused', 14, 'A refused Retry is fully visible in the cart and announced once, and not again when a rule closes the cart'],
    ['moved on', 18, 'If Retry places an order while the cart is open, the cart closes before the next load, also after a forced close, and does not open again; the order’s heading gets focus, and the result is announced once on the page'],
    ['same page', 20, 'If Retry finishes an add from another window, the cart stays open with the new line and the message, announced once, and not again on the page'],
    ['banner back', 4, 'If the cart closes on a scrolled page, the only banner is back on the page, in view and not covered, and the cart button has focus'],
    ['undo', 12, 'Undo puts a removed line back with its options, quantity and label, also after the cart was closed and opened again, keeps the line edit, and is not offered if the policy has removed Add'],
    ['conflict', 6, 'If the cart has another restaurant’s dishes by then, Undo changes nothing, and the reason is in view and announced once'],
    ['reorder', 32, 'Reorder opens the cart over the order with focus on its message, also if Retry finishes it, with or without the cart open; an open dish closes before the next load; closing the cart shows the order and focuses the cart button']
  ]) check(name, results[key].length === count && results[key].every(Boolean));
}

module.exports = { id: 'cart', steps, seed: light };
