'use strict';
const { fixture, policies, same, byId, money, pictured, near, simple, without, status, problem, working, saved, WAIT, shared, pick, refreshOf } = require('./shared.cjs');

const { toIso } = require('../../src/time.cjs');
const { asOf } = require('../../dataset/as-of.cjs');

const several = group => group.required && group.max > 1;
const dish = fixture.dishes.find(record => near(record) && record.available && record.option_groups.some(several));
const choice = dish.option_groups.find(several);
const plain = fixture.dishes.find(record => record.restaurant_id === dish.restaurant_id && pictured(record) && simple(record));
const shop = byId(fixture.restaurants, dish.restaurant_id);
const past = fixture.orders.filter(order => order.status === 'delivered' && order.lines.length > 1 && order.lines.every(line => !line.removed && byId(fixture.dishes, line.item_id).available)).at(-1);
const [ADD, UPDATE, PLACE, PREVIEW] = ['cart.add_item', 'cart.update_item', 'orders.place', 'checkout.preview'].map(name => 'plateway.' + name);
const SIZES = [[1280, 900], [390, 844]], PHONES = [[390, 844], [390, 660], [320, 568]];
const STALE = 'Plateway changed since this page last read it. Check the refreshed details, then try again.', DENIED = 'The cart is not allowed by the current policy.';
const AGAIN_TEXT = 'Preview the total again to place the order with the new details.';

async function steps(t) {
  const { page, check } = t, { frames, size, escape, heard, twice, waiting } = await shared(t);
  const refresh = refreshOf(page), cross = page.locator('[data-action=close-window]'), back = page.locator('.toolbar [data-action=go-back]');
  const cart = page.locator('[data-action=open-cart]'), go = page.locator('[data-action=go-to-checkout]'), preview = page.locator('[data-action=preview]'), place = page.locator('[data-action=place-order]');
  const retry = page.locator('[data-action=retry-unknown]'), dismiss = page.locator('[data-action=dismiss-unknown]'), undo = page.locator('[data-action=undo-remove]'), save = page.locator('.window [data-action=save-line]'), row = page.locator('[data-action=cart-row]');
  const field = name => page.locator('[data-field=' + name + ']'), control = (name, line = 'ol-a') => page.locator('.window [data-action=' + name + '][data-line-id="' + line + '"]');
  const results = {};
  let seeds = 0, now = Date.parse('2026-11-18T12:00:00-05:00');
  const note = (name, ...values) => { (results[name] ??= []).push(...values); };
  const base = edit => {
    const data = structuredClone(fixture);
    data.cart = { restaurant_id: shop.id, lines: [{ id: 'ol-a', item_id: dish.id, option_ids: [choice.options[0].id], quantity: 2, label: 'For Sam' }, { id: 'ol-b', item_id: plain.id, option_ids: [], quantity: 1, label: null }] };
    edit?.(data);
    return data;
  };
  const seed = async (data = base(), rules = policies) => { await t.loadSeed({ data, policies: rules, request_id: 'web-checkout-' + (seeds += 1) }); };
  const other = async (name, args) => {
    const answer = await t.host.client.call(name, { ...args, expected_version: await t.version(), request_id: 'other-' + (seeds += 1) });
    if (answer.status !== 'committed') throw Error(name + ' ' + answer.status);
  };
  const local = at => toIso(at, 'America/New_York');
  const clock = async minutes => { now += minutes * 60000; await t.advance(local(now)); };
  const reload = async () => { await refresh.click(); await t.settled(); };
  const leave = async () => { if (await cross.isVisible()) await cross.click(); if (await back.isVisible()) await back.click(); };
  const enter = async () => { await cart.click(); await go.click(); await page.locator('[data-view=checkout]').waitFor(); };
  const start = async (data = base()) => { await leave(); await seed(data); await reload(); await page.locator('nav').getByRole('button', { name: 'Restaurants', exact: true }).click(); await enter(); await field('when-asap').check(); await pick(field('address_id'), 'a-1'); await pick(field('card_id'), 'c-1'); await field('tip').fill('3.00'); };
  const panel = async () => { await row.click(); await page.locator('.window[open] [data-window-heading]').waitFor(); };
  const total = async () => { await preview.click(); await place.waitFor(); await t.settled(); };
  const quote = (tip = 300, args = {}) => t.host.client.call(PREVIEW, { address_id: 'a-1', card_id: 'c-1', when: { mode: 'asap' }, tip_cents: tip, ...args });
  const without_total = async () => await place.count() === 0 && await page.locator('[data-total]').count() === 0;
  const focus = () => page.evaluate(() => { const { dataset, localName } = document.activeElement; return ['pageHeading', 'windowHeading', 'flash'].find(key => key in dataset) ?? ([dataset.action, dataset.field].find(Boolean) ?? localName); });
  const draft = () => page.evaluate(() => ['address_id', 'card_id', 'tip', 'delivery-date', 'delivery-time'].map(name => document.querySelector('[data-field=' + name + ']').value).concat(document.querySelector('[data-field=when-scheduled]').checked));
  const between = selector => page.evaluate(target => {
    const nodes = document.querySelectorAll(target), bar = document.querySelector('.place'), fixed = bar.checkVisibility() && getComputedStyle(bar).position === 'fixed', low = fixed ? bar.getBoundingClientRect().top : innerHeight;
    return nodes.length === 1 && [...nodes, ...nodes[0].querySelectorAll('h2, p, button')].every(node => {
      const box = node.getBoundingClientRect();
      return box.height > 0 && box.top >= document.querySelector('.toolbar').getBoundingClientRect().bottom && box.bottom <= low + 0.5 && [[0.5, 0.04], [0.04, 0.5], [0.5, 0.5], [0.96, 0.5], [0.5, 0.96]].every(([x, y]) => { const hit = document.elementFromPoint(box.left + box.width * x, box.top + box.height * y); return node.contains(hit); });
    });
  }, selector);

  t.allowConsole(/net::ERR_FAILED/);
  await t.open('[data-restaurant-id]');

  const toStore = async id => {
    await page.locator('nav').getByRole('button', { name: 'Restaurants', exact: true }).click();
    await t.settled();
    if (id) { await page.locator('[data-list=restaurants] [data-restaurant-id="' + id + '"]').click(); await page.locator('article[data-restaurant="' + id + '"]').waitFor(); await t.settled(); }
  };
  const ways = [], elsewhere = fixture.restaurants.find(r => r.id !== shop.id && r.zones.some(z => z.zone_id === byId(fixture.addresses, 'a-1').zone_id));
  for (const [width, height] of SIZES) {
    await size(width, height);
    await leave();
    await seed();
    await reload();
    for (const viewed of [elsewhere.id, shop.id, null]) {
      await toStore(viewed);
      await enter();
      const text = await back.innerText(), label = await back.evaluate(node => node.textContent);
      await back.click();
      await page.locator('article[data-restaurant]').waitFor({ timeout: 4000 }).catch(() => {});
      await t.settled();
      ways.push([width, viewed, label, label.includes(text.trim()), await page.evaluate(() => [document.querySelector('article[data-restaurant]')?.dataset.restaurant ?? null, document.querySelector('[data-page-heading]')?.textContent ?? null, location.hash.split('?')[0]])]);
    }
  }
  check('The way back from Checkout names and opens the restaurant whose dishes are in the cart, after another restaurant, the same one or only the list was viewed, at both widths', ways.length === 6 && ways.every(([, , label, shown, seen]) => label === 'Back to ' + shop.name && shown && same(seen, [shop.id, shop.name, '#/restaurants/' + shop.id])));

  for (const [width, height] of SIZES) {
    await size(width, height);
    const phone = width === 390;

    await start();
    const read = await t.host.client.call('plateway.cart.get', {}), plainText = await page.locator('[data-page=checkout]').innerText();
    note('shape', await without_total() && await preview.isEnabled(), same(plainText.match(/[+−]?\$[\d,.]+\d/g), [money(read.subtotal_cents)]), !await page.locator('nav').isVisible());
    await total();
    const expected = await quote();
    const shape = await page.evaluate(() => {
      const find = selector => document.querySelector('main ' + selector), box = selector => find(selector).getBoundingClientRect(), top = selector => Math.round(box(selector).top), side = box('.side'), button = box('[data-action=place-order]'), bar = box('.place');
      return {
        boxes: [...document.querySelectorAll('.box')].map(part => [part.querySelector('h3').textContent, ...[...part.querySelectorAll('[data-field]')].filter(node => node.checkVisibility()).map(node => node.dataset.field)]),
        order: ['[data-page-heading]', '[data-field=when-asap]', '[data-field=when-scheduled]', '[data-field=address_id]', '[data-field=card_id]', '[data-field=tip]', '[data-action=preview]'].map(top).every((y, i, all) => i === 0 || y >= all[i - 1]),
        column: ['.side h3', '[data-action=cart-row]', '[aria-label="Order total"]'].map(top).every((y, i, all) => i === 0 || y > all[i - 1]), below: side.top >= box('[data-view=checkout]').bottom - 1,
        side: [side.left, side.top, side.width, side.height], bar: [bar.left, bar.bottom, bar.width], button: [button.top >= box('.side h3').bottom && button.bottom <= box('[data-action=cart-row]').top, button.width > bar.width * 0.85], row: [find('[data-action=cart-row]').innerText, find('[data-action=cart-row] svg').getBoundingClientRect().right <= side.right, box('[data-action=cart-row]').height >= 40, find('.side h3').innerText.replace(/\s+/g, ' ')],
        inside: document.querySelectorAll('main :is(.line, [data-line-id], [data-action=save-line], img, [data-quantity])').length, fixed: [getComputedStyle(find('.side')).position, getComputedStyle(find('.place')).position], text: find('[data-action=place-order]').innerText.replace(/\s+/g, ' ')
      };
    });
    note('shape', same(shape.boxes, [['1. Delivery', 'when-asap', 'when-scheduled', 'address_id'], ['2. Pay with', 'card_id'], ['3. Tip ($)', 'tip']]), shape.order && shape.column && shape.below === phone, phone ? same(shape.bar, [0, 844, 390]) && shape.fixed[1] === 'fixed' : same(shape.side, [880, 64, 400, 836]) && shape.fixed[0] === 'fixed' && shape.button[0],
      shape.button[1] && shape.text === 'Place order ' + money(expected.total_cents), await place.count() === 1, same(shape.row, ['Cart (3)', true, true, 'Cart ' + shop.name]) && shape.inside === 0);
    const rows = await page.locator('[aria-label="Order total"] .metadata-line').evaluateAll(list => list.map(line => [...line.children].map(child => child.textContent)));
    note('amounts', same(rows.slice(0, -1), [...expected.lines.map(line => [line.quantity + ' × ' + line.name + (line.label ? ' (' + line.label + ')' : ''), money(line.subtotal_cents)]), ['Subtotal', money(expected.subtotal_cents)], ['Delivery fee', money(expected.fees.delivery_cents)], ['Service fee', money(expected.fees.service_cents)], ['Tax', money(expected.tax_cents)], ['Tip', money(expected.tip_cents)], ['Total', money(expected.total_cents)]]),
      rows.at(-1)[0] === 'Estimated delivery' && rows.at(-1)[1].includes('about ' + expected.estimate_minutes + ' min'));
    const changed = { ...expected, total_cents: 98765, tax_cents: 4321, lines: expected.lines.map(line => ({ ...line, subtotal_cents: 111 })) };
    await field('tip').fill('3.50');
    let token;
    await page.route('**/api/call', async route => {
      if (route.request().postDataJSON().name !== PREVIEW) return route.fallback();
      const response = await route.fetch(), body = await response.json();
      token = body.token;
      await route.fulfill({ response, body: JSON.stringify({ ...body, total_cents: changed.total_cents, tax_cents: changed.tax_cents, lines: body.lines.map(line => ({ ...line, subtotal_cents: 111 })) }) });
    });
    await total();
    await page.unroute('**/api/call');
    const shown = [await place.innerText(), await page.locator('[data-total]').innerText(), await page.locator('[data-fee=tax]').innerText(), ...await page.locator('[data-quote-line] strong').allInnerTexts()].map(text => text.replace(/\s+/g, ' '));
    const orders = (await t.data()).orders.length, from = t.sent(PLACE).length, previews = t.sent(PREVIEW).length;
    await place.click();
    await page.locator('article[data-order]').waitFor();
    await t.settled();
    const placed = t.sent(PLACE).slice(from), { expected_version: version, request_id: request, ...args } = placed[0].arguments;
    note('amounts', same(shown, ['Place order ' + money(98765), 'Total ' + money(98765), 'Tax ' + money(4321), money(111), money(111)]));
    note('same preview', placed.length === 1 && t.sent(PREVIEW).length === previews && same(args, { address_id: 'a-1', card_id: 'c-1', when: { mode: 'asap' }, tip_cents: 350, token }), (await t.data()).orders.length === orders + 1 && await focus() === 'pageHeading');

    await page.locator('nav').getByRole('button', { name: 'Restaurants', exact: true }).click();
    const alone = edit => base(data => { Object.assign(data, { orders: [], notices: [] }); edit?.(data); });
    const offer = async () => [...await draft(), ...await place.allInnerTexts(), ...await page.locator('[data-quote-for], [data-delivery]').allInnerTexts()];
    const keeps = async action => { const before = await offer(); await action(); await reload(); return same(await offer(), before); };
    const cleared = async () => await without_total() && await page.locator('[data-subtotal]').count() === 1;
    const during = async action => {
      const held = await t.holdAfterReply(call => call.name === PREVIEW);
      await preview.click();
      await held.arrived;
      await action();
      await refresh.click();
      await t.idle();
      await held.release();
      await page.locator('[data-action=place-order], [data-code=details_changed]').first().waitFor();
      await t.settled();
    };
    await start(alone());
    await total();
    note('kept', await keeps(() => {}));
    await clock(16 - now / 60000 % 15);
    await reload();
    await field('when-scheduled').check();
    await total();
    note('kept', await keeps(() => clock(8)));
    let suggested = await draft();
    await clock(60);
    await reload();
    note('moved', !same(await draft(), suggested) && await cleared());
    suggested = await draft();
    await during(() => clock(60));
    note('moved', !same(await draft(), suggested) && await cleared() && await page.locator('[data-code=details_changed]').count() === 1);
    suggested = await draft();
    await during(() => {});
    note('kept', same(await draft(), suggested) && await place.count() === 1 && (await page.locator('[data-delivery]').evaluateAll(list => list.map(node => node.dataset.delivery))).join().startsWith(suggested.slice(3, 5).join('T')));

    const own = local(Date.parse(suggested.slice(3, 5).join('T') + ':00-05:00') + 30 * 60000).slice(0, 16).split('T');
    await field('delivery-date').fill(own[0]);
    await field('delivery-time').fill(own[1]);
    await reload();
    note('kept', same((await draft()).slice(3, 5), own) && !same(own, suggested.slice(3, 5)));
    await total();
    note('kept', await keeps(() => clock(20)) && same((await draft()).slice(3, 5), own));
    await clock(40);
    const expired = await heard(reload);
    note('kept', expired.length === 2 && expired.includes(saved('page')) && expired.includes(status('page', AGAIN_TEXT)) && await without_total() && await page.locator('main .place').innerText() === AGAIN_TEXT && same((await draft()).slice(3, 5), own));
    const none = (await t.data()).orders.length;
    await preview.click();
    await page.locator('[data-code=delivery_time_unavailable]').waitFor();
    await t.settled();
    note('kept', (await t.data()).orders.length === none && same((await draft()).slice(3, 5), own) && await without_total());

    for (const [prepare, change, values] of [
      [() => pick(field('address_id'), 'a-1'), data => { data.addresses = data.addresses.filter(address => address.id !== 'a-1'); }, ['a-2', 'c-1']],
      [() => pick(field('card_id'), 'c-2'), data => { data.cards = data.cards.filter(card => card.id !== 'c-2'); }, ['a-1', 'c-1']],
      [() => pick(field('card_id'), 'c-1'), data => { Object.assign(byId(data.cards, 'c-1'), { exp_month: 10, exp_year: 2026 }); }, ['a-1', 'c-2']]
    ]) {
      await start(alone());
      await prepare();
      await total();
      await seed(alone(change));
      await reload();
      note('moved', same((await draft()).slice(0, 2), values) && await cleared());
    }

    await start();
    for (const [change, prepare] of [
      [() => field('tip').fill('4.00')], [() => pick(field('address_id'), 'a-2')], [() => pick(field('card_id'), 'c-2'), () => pick(field('address_id'), 'a-1')],
      [() => field('when-scheduled').check(), () => pick(field('card_id'), 'c-1')], [() => field('delivery-date').fill('2026-11-20'), async () => { await field('delivery-date').fill('2026-11-19'); await field('delivery-time').fill('18:00'); }], [() => field('delivery-time').fill('18:30')], [() => field('when-asap').check()]
    ]) {
      await prepare?.();
      await total();
      const before = await page.locator('[data-total]').count() === 1;
      await change();
      note('changes', before && await without_total() && await page.locator('[data-subtotal]').count() === 1);
    }
    await start();
    for (const change of [
      () => control('increase', 'ol-b').click(), () => control('decrease', 'ol-b').click(),
      async () => { await control('edit-line').click(); await save.waitFor(); await t.settled(); await page.locator('.window [data-field=label]').fill('For Alex'); await save.click(); },
      () => control('decrease', 'ol-b').click()
    ]) {
      await total();
      await panel();
      const before = await page.locator('[data-total]').count() === 1;
      await change();
      await page.locator('[data-flash]').waitFor();
      await t.settled();
      const gone = await without_total();
      await cross.click();
      note('cart changes', before && gone && await without_total());
    }

    await start();
    for (const [act, undone, prepare] of [
      [() => field('tip').fill('5.00'), () => field('tip').fill('3.00')], [() => pick(field('card_id'), 'c-2'), () => pick(field('card_id'), 'c-1')], [() => pick(field('address_id'), 'a-2')],
      [() => field('when-scheduled').check(), null, () => pick(field('address_id'), 'a-1')],
      [() => field('delivery-time').fill('18:30'), null, async () => { await field('delivery-date').fill('2026-11-19'); await field('delivery-time').fill('18:00'); }],
      [() => field('delivery-date').fill('2026-11-20')], [() => field('when-asap').check()]
    ]) {
      await prepare?.();
      const held = await t.holdAfterReply(call => call.name === PREVIEW);
      const said = await heard(async () => {
        await preview.click();
        await held.arrived;
        await act();
        await undone?.();
        await held.release();
        await page.locator('[data-action=place-order], [data-code=details_changed]').first().waitFor();
      });
      note('late preview', await without_total(), same(said, [working('page'), problem('The checkout details changed while the total was being prepared. Preview again.', 'page'), saved('page')]), same(await heard(reload), [saved('page')]) && await without_total());
    }

    await start();
    await total();
    const old = await place.innerText();
    await other(UPDATE, { line_id: 'ol-b', quantity: 3 });
    const refreshed = await heard(reload);
    note('stale preview', old.includes(money(expected.total_cents)) && refreshed.length === 2 && refreshed.includes(saved('page')) && refreshed.includes(status('page', AGAIN_TEXT)), await without_total() && await page.locator('main .place').innerText() === AGAIN_TEXT && await row.innerText() === 'Cart (5)');
    await total();
    const count = (await t.data()).orders.length, quoted = await place.innerText();
    await seed(base(data => { data.cart.lines[1].quantity = 3; data.seed_id = fixture.seed_id + '-b'; }));
    note('stale preview', same(await heard(reload), [saved('page')]) && await place.count() === 1 && await place.innerText() === quoted);
    const refused = await heard(() => place.click().then(() => page.locator('[data-code=stale_preview]').waitFor()));
    note('stale preview', same(refused, [working('page'), problem('The order changed since the preview; preview again.', 'page'), saved('page')]), await without_total() && await focus() === 'pageHeading' && await between('[data-code=stale_preview]'), (await t.data()).orders.length === count && same(await heard(reload), [saved('page')]));

    await start();
    await total();
    await seed(base(), without('orders.place'));
    await reload();
    note('policy', await place.count() === 0 && await page.locator('[data-total]').count() === 1 && await preview.isEnabled());
    await field('tip').fill('1.00');
    await preview.click();
    await page.locator('[data-total]').waitFor();
    await t.settled();
    note('policy', await place.count() === 0 && await page.locator('[data-total]').innerText() === 'Total\n' + money((await quote(100)).total_cents) || await place.count() === 0 && (await page.locator('[data-total]').innerText()).includes(money((await quote(100)).total_cents)));
    await seed(base(), without('checkout.preview'));
    await reload();
    note('policy', await without_total() && await preview.count() === 0 && (await page.locator('[data-view=checkout]').innerText()).includes('Previewing a total is not allowed by the current policy, so orders cannot be placed here.') && await field('tip').inputValue() === '1.00');
    await seed();
    await reload();
    await panel();
    await seed(base(), without('cart.get'));
    await reload();
    note('policy', await page.locator('.window[open]').count() === 0 && await focus() === 'cart-row', (await page.locator('[data-view=checkout]').innerText()).replace(/\s+/g, ' ') === 'Checkout Not available ' + DENIED && await without_total() && await page.locator('.side').innerText() === 'Cart');
    const quiet = t.sent().length, denied = await heard(() => row.click()), repeated = await heard(() => row.click());
    note('policy', same(denied, [problem(DENIED, 'page')]) && repeated.length === 0 && t.sent().length === quiet, await page.locator('.window[open]').count() === 0 && await page.locator('main .notices > .form-error').innerText() === DENIED && await between('main .notices > .form-error'));

    await start();
    await field('tip').fill('2.25');
    await field('when-scheduled').check();
    await field('delivery-time').fill('18:45');
    const before = await draft();
    for (const [name, close] of [['cross', () => cross.click()], ['Escape', () => page.keyboard.press('Escape')], ['beside', () => phone ? cross.click() : page.mouse.click(300, 700)], ['redrawn', async () => { await reload(); await cross.click(); }]]) {
      await row.focus();
      await page.keyboard.press('Enter');
      await page.locator('.window[open] [data-window-heading]').waitFor();
      const opened = await focus() === 'windowHeading' && await page.evaluate(() => document.querySelector('.window').matches(':modal') && document.querySelector('.frame').dataset.page === 'checkout');
      const usable = await page.evaluate(() => [...document.querySelectorAll('.box [data-field], [data-action=preview], [data-action=cart-row]')].some(node => { const now = document.activeElement; node.focus(); const got = document.activeElement === node; now.focus(); return got; }));
      await close();
      note('row', opened && !usable, await page.locator('.window[open]').count() === 0 && await focus() === 'cart-row' && same(await draft(), before), name !== 'Escape' || await row.evaluate(node => node.matches(':focus-visible') && getComputedStyle(node).outlineStyle === 'solid'));
    }
    await panel();
    await control('increase', 'ol-b').click();
    await page.locator('[data-flash]').waitFor();
    await t.settled();
    await page.keyboard.press('Escape');
    note('row', await focus() === 'cart-row' && await row.innerText() === 'Cart (4)' && same(await draft(), before));
    await panel();
    await go.click();
    note('row', await page.locator('.window[open]').count() === 0 && await focus() === 'pageHeading' && same(await draft(), before) && await page.locator('.frame').getAttribute('data-page') === 'checkout');

    await field('when-asap').check();
    const details = await draft();
    await panel();
    await control('edit-line').click();
    await save.waitFor();
    await t.settled();
    for (const { id } of choice.options) await page.locator('.window [data-option="' + id + '"]').uncheck();
    const sent = t.sent().length, missing = await heard(() => save.click());
    note('line edit', same(missing, [problem('Choose 1 to 2 for ' + choice.name + '.')]), t.sent().length === sent);
    await page.locator('.window [data-option="' + choice.options[1].id + '"]').check();
    note('line settles', await page.locator('.window .form-error', { hasText: 'Choose 1 to 2 for ' + choice.name + '.' }).count() === 0 && await page.locator('.window [role=alert][data-code=invalid_option]').count() === 0);
    await page.locator('.window [data-field=label]').fill('For Alex');
    if (!phone) {
      for (const wide of [761, 1280, 1920]) {
        await size(wide, 900);
        note('form stays', ...await page.evaluate(() => {
          const edge = document.querySelector('.window').getBoundingClientRect().left, parts = [...document.querySelectorAll('.box, [data-page-heading], [data-action=preview]')];
          return [parts.length === 5 && parts.every(node => { const box = node.getBoundingClientRect(); return node.checkVisibility() && box.left >= 0 && box.right <= edge; }), document.querySelector('[data-action=preview]').getBoundingClientRect().bottom <= innerHeight, getComputedStyle(document.querySelector('.window'), '::backdrop').backgroundColor === 'rgba(0, 0, 0, 0)'];
        }));
      }
      await size(width, height);
    }
    await other(UPDATE, { line_id: 'ol-b', quantity: 1 });
    const stale = await heard(() => save.click());
    note('line edit', same(stale, [working('window'), problem(STALE), saved('window')]), await page.locator('.window [data-field=label]').inputValue() === 'For Alex' && await page.locator('.window [data-quantity=ol-b]').innerText() === '1', same(await heard(reload), [saved('window')]));
    const done = await heard(() => save.click().then(() => page.locator('[data-flash]').waitFor()));
    const [line] = (await t.data()).cart.lines;
    note('line edit', same(done, [working('window'), saved('window'), status('window', 'Updated ' + dish.name + '.')]), same([line.option_ids, line.label], [[choice.options[1].id], 'For Alex']), await save.count() === 0 && await focus() === 'windowHeading' && same(await draft(), details));
    await control('remove-line').click();
    await undo.waitFor();
    await t.settled();
    await cross.click();
    await undo.click();
    await page.locator('main [data-flash]', { hasText: 'Put ' + dish.name + ' back' }).waitFor();
    await t.settled();
    const restored = (await t.data()).cart.lines.at(-1);
    note('line edit', same([restored.option_ids, restored.quantity, restored.label], [[choice.options[1].id], 2, 'For Alex']) && same(await draft(), details) && await row.innerText() === 'Cart (3)');

    await start();
    await field('when-scheduled').check();
    await field('delivery-date').fill('2026-11-20');
    await field('delivery-time').fill('18:15');
    await pick(field('card_id'), 'c-2');
    await field('tip').fill('6.75');
    const written = await draft();
    await reload();
    await size(phone ? 1280 : 390, 844);
    const crossed = await draft();
    await size(width, height);
    await back.click();
    await cart.click();
    await control('increase', 'ol-b').click();
    await page.locator('[data-flash]').waitFor();
    await t.settled();
    await cross.click();
    await enter();
    note('draft', same(crossed, written), same(await draft(), written) && written.includes('6.75') && written.includes('18:15'));

    await leave();
    await start();
    await total();
    await panel();
    await waiting(t.dropBeforeSend, UPDATE, () => control('increase', 'ol-b').click());
    await page.keyboard.press('Escape');
    const unanswered = 'Plateway has not answered the earlier request to change ' + plain.name + ' to 2. Retry or dismiss it first.', message = '[data-code=unanswered]';
    for (const tall of phone ? [844, 660] : [900, 600]) {
      await size(width, tall);
      for (const [button, name] of [[place, 'place-order'], [preview, 'preview']]) {
        const before = t.sent().length, said = await heard(() => button.click());
        await frames();
        const gap = await page.evaluate(([alert, control]) => { const [a, b] = [alert, control].map(selector => document.querySelector(selector).getBoundingClientRect()); return Math.max(a.top - b.bottom, b.top - a.bottom); }, [message, '[data-action=' + name + ']']);
        note('waiting', same(said, [problem(unanswered, 'page')]) && t.sent().length === before && await place.count() === 1,
          name === 'preview' ? await between(message) && await between('[data-action=preview]') && gap < 30 : phone ? await between('main .banner') : await between(message) && await between('main .banner') && gap < 30);
      }
    }
    await size(width, height);
    await dismiss.click();
    await t.settled();

    await leave();
    await start();
    await total();
    const all = (await t.data()).orders.length, agreed = await place.innerText();
    let [lost, first] = [null, null];
    const told = await heard(async () => { [lost, first] = await waiting(t.dropAfterCommit, PLACE, () => place.click()); });
    note('lost placement', same(told, [working('page'), problem(WAIT, 'page'), saved('page')]), await without_total() && await between('main .banner') && await page.evaluate(() => { const [banner, form] = ['main .banner', '[data-view=checkout]'].map(selector => document.querySelector(selector).getBoundingClientRect()); return banner.left === form.left && banner.right === form.right; }), (await page.locator('.banner p').first().innerText()).includes('it takes effect at most once, and the result stays unconfirmed if Plateway still can’t verify it.') && !(await page.locator('.banner').innerText()).includes('says which happened'));
    await waiting(t.dropAfterCommit, PLACE, () => retry.click());
    note('lost placement', twice(lost, first), await between('main .banner') && await page.locator('[data-flash], article[data-order]').count() === 0 && await focus() === 'retry-unknown');
    const final = await heard(() => retry.click().then(() => page.locator('article[data-order]').waitFor()));
    const id = await page.locator('article[data-order]').getAttribute('data-order'), listed = (await t.host.client.call('plateway.orders.list', {})).orders, { order } = await t.host.client.call('plateway.orders.get', { order_id: id });
    note('lost placement', twice(lost, first, 3), same(final, [working('page'), saved('page'), status('page', 'This order was already placed; it was not placed or charged again.')]), listed.length === all + 1 && listed.filter(entry => entry.id === id).length === 1 && agreed.includes(money(order.total_cents)) && (await t.data()).cart.lines.length === 0);

    await leave();
    await seed(base(data => { data.cart = { restaurant_id: null, lines: [] }; }));
    await reload();
    await page.locator('nav').getByRole('button', { name: 'Orders', exact: true }).click();
    await page.locator('[data-order-id="' + past.id + '"]').click();
    await page.locator('article[data-order="' + past.id + '"] [data-action=reorder]').waitFor();
    await t.settled();
    const [again, since] = await waiting(t.dropAfterCommit, ADD, () => page.locator('[data-action=reorder]').click());
    await enter();
    await retry.click();
    await page.locator('.window[open] [data-flash]').waitFor();
    await t.settled();
    const over = await page.evaluate(() => [document.querySelector('.frame').dataset.page, document.querySelector('.window').matches(':modal'), document.activeElement.dataset.flash === 'true', document.querySelectorAll('.window .line').length, [...document.querySelectorAll('.box [data-field]')].every(node => { node.focus(); return document.activeElement !== node; }), document.querySelector('.window .flash').getBoundingClientRect().left === document.querySelector('.window .line').getBoundingClientRect().left]);
    note('cart over checkout', same(over, ['checkout', true, true, past.lines.length, true, true]), same(t.sent(ADD).slice(since, since + 2), [again.request, again.request]));
    await page.keyboard.press('Escape');
    note('cart over checkout', !await page.locator('.window[open]').count() && await focus() === 'cart-row' && await page.locator('main [data-flash]').count() === 1);
  }

  const long = 'W'.repeat(80);
  for (const [width, height] of PHONES) {
    await size(width, height);
    await start(base(data => { byId(data.dishes, plain.id).name = long; }));
    await preview.evaluate((button, gap) => { scrollTo(0, 0); scrollBy(0, button.getBoundingClientRect().bottom - innerHeight + gap); }, 10);
    await preview.focus();
    await page.keyboard.press('Enter');
    await place.waitFor();
    await t.settled();
    note('bar', await focus() === 'preview' && await between('[data-action=preview]'), await page.evaluate(() => { const bar = document.querySelector('.place').getBoundingClientRect(); return bar.bottom === innerHeight && bar.height < 90 && bar.width === innerWidth; }));
    for (const name of ['tip', 'card_id', 'address_id', 'when-asap']) {
      await field(name).evaluate(node => { scrollTo(0, 0); document.activeElement.blur(); scrollBy(0, node.getBoundingClientRect().top - innerHeight + 30); node.focus({ preventScroll: true }); });
      await reload();
      await field(name).focus();
      note('bar', await between('[data-field=' + name + ']') || name === 'when-asap' && await page.evaluate(() => document.activeElement.getBoundingClientRect().bottom <= document.querySelector('.place').getBoundingClientRect().top));
    }
    await panel();
    await waiting(t.dropBeforeSend, UPDATE, () => control('increase', 'ol-b').click());
    await page.keyboard.press('Escape');
    await frames();
    const closed = await focus() === 'cart-row' && await between('[data-action=cart-row]');
    await page.evaluate(() => scrollTo(0, 0));
    await frames();
    note('bar', closed, await place.count() === 1 && await between('main .banner > div') && await between('main .banner h2'));
    await page.evaluate(() => { document.body.tabIndex = -1; document.body.focus(); document.body.removeAttribute('tabindex'); scrollTo(0, 0); });
    const stops = [];
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const node = document.activeElement, bar = document.querySelector('.place');
        if (node === document.body) return null;
        const box = node.getBoundingClientRect(), own = node.closest('.toolbar, .place'), top = document.querySelector('.toolbar').getBoundingClientRect().bottom;
        return [node.dataset.action ?? node.dataset.field, !!own || box.top >= top && box.bottom <= bar.getBoundingClientRect().top + 0.5, [0.1, 0.5, 0.9].every(y => { const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height * y); return node.contains(hit) || hit.contains(node) && !hit.matches('.toolbar, .place'); })];
      });
      if (!stop) break;
      stops.push(stop);
    }
    note('bar', stops.length === 11 && ['place-order', 'retry-unknown', 'preview', 'tip', 'cart-row'].every(name => stops.some(([found]) => found === name)), stops.every(([, clear, hit]) => clear && hit));
    note('bar', await page.evaluate(() => [...document.querySelectorAll('main *')].filter(node => node.checkVisibility() && !node.closest('.place, .live, #status') && [...node.childNodes].some(child => child.nodeType === 3 && child.data.trim()) && node.localName !== 'option').every(node => {
      node.scrollIntoView({ block: 'nearest' });
      const box = node.getBoundingClientRect();
      return box.top >= document.querySelector('.toolbar').getBoundingClientRect().bottom - 0.5 && box.bottom <= document.querySelector('.place').getBoundingClientRect().top + 0.5;
    })), await page.evaluate(() => { scrollTo(0, 99999); return document.querySelector('[data-quote-for]').getBoundingClientRect().bottom <= document.querySelector('.place').getBoundingClientRect().top; }), await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const tries = t.sent().length;
    await place.click();
    await page.locator('[data-code=unanswered]').waitFor();
    await frames();
    note('bar', t.sent().length === tries && await place.count() === 1 && await between('main .banner > div'));
    await dismiss.click();
    await t.settled();
    await place.click();
    await page.locator('article[data-order]').waitFor();
    await t.settled();
    note('bar', await page.evaluate(() => getComputedStyle(document.querySelector('.frame')).paddingBottom === '64px' && document.querySelector('nav').checkVisibility()));

    await page.locator('nav').getByRole('button', { name: 'Restaurants', exact: true }).click();
    await start(base(data => { byId(data.dishes, plain.id).name = long; }));
    await total();
    await waiting(t.dropAfterCommit, PLACE, () => place.click());
    note('bar', await place.count() === 0 && await between('main .banner > div') && await between('main .banner h2') && await between('main .banner'));
    await dismiss.click();
    await t.settled();
  }

  const NOON = '2026-11-18T12:00:00-05:00', NIGHT = '2026-11-18T23:40:00-05:00', AGAIN = 'Preview the total again to place the order with the new details.';
  const noon = async data => { await leave(); await t.loadSeed({ data, policies, virtual_now: NOON, request_id: 'web-checkout-' + (seeds += 1) }); now = Date.parse(NOON); await start(data); };
  const night = async data => { await leave(); await t.loadSeed({ data, policies, virtual_now: NIGHT, request_id: 'web-checkout-' + (seeds += 1) }); now = Date.parse(NIGHT); await start(data); };
  const spot = narrow => page.evaluate(phone => {
    const node = document.querySelector('main .place [data-preview-again]'), bar = document.querySelector('main .place');
    if (!node || !node.checkVisibility()) return false;
    const box = node.getBoundingClientRect(), edge = bar.getBoundingClientRect(), heading = document.querySelector('main .side h3').getBoundingClientRect(), row = document.querySelector('main [data-action=cart-row]').getBoundingClientRect();
    return phone ? getComputedStyle(bar).position === 'fixed' && Math.abs(edge.bottom - innerHeight) < 1 && box.top >= edge.top && box.bottom <= edge.bottom && edge.height < 90 : box.top >= heading.bottom && box.bottom <= row.top;
  }, narrow);
  const shut = byId(fixture.restaurants, 'r-3'), late = fixture.dishes.find(record => record.restaurant_id === shut.id && record.available && record.option_groups.length === 0);
  for (const [width, height] of SIZES) {
    await size(width, height);
    const phone = width === 390;
    await noon(base());
    await total();
    const typed = await heard(async () => { await field('tip').selectText(); await page.keyboard.type('5.00'); });
    note('again', same(typed, [status('page', AGAIN)]), await place.count() === 0 && await page.locator('main .place').innerText() === AGAIN && await spot(phone), await focus() === 'tip' && await field('tip').inputValue() === '5.00' && await between('[data-field=tip]'));
    await total();
    note('again', await page.locator('main [data-preview-again]').count() === 0 && await place.count() === 1);
    await field('address_id').focus();
    const moved = await heard(() => pick(field('address_id'), 'a-2'));
    note('again', same(moved, [status('page', AGAIN)]), await place.count() === 0 && await spot(phone), await focus() === 'address_id' && await between('[data-field=address_id]'));
    note('again', (await heard(() => pick(field('address_id'), 'a-1'))).length === 0 && await spot(phone));
    await total();
    await panel();
    const changed = await heard(async () => { await control('increase', 'ol-b').click(); await page.locator('[data-flash]').waitFor(); });
    const closed = await heard(() => cross.click());
    note('again', changed.length > 0 && changed.every(entry => !entry.endsWith(AGAIN)), same(closed, [status('page', AGAIN)]), await place.count() === 0 && await spot(phone) && await focus() === 'cart-row');

    await night(base(data => { data.cart = { restaurant_id: shut.id, lines: [{ id: 'ol-shut', item_id: late.id, option_ids: [], quantity: 2, label: null }] }; }));
    const refused = await heard(() => preview.click().then(() => page.locator('[data-code=restaurant_closed]').waitFor()));
    const text = await page.locator('[data-view=checkout]').innerText();
    note('closed once', same(refused, [working('page'), problem(shut.name + ' is not taking orders now.', 'page'), saved('page')]), text.split(shut.name + ' is not taking orders now').length === 2 && text.split('is not taking orders').length === 2,
      await page.locator('[data-checkout-hint=restaurant_closed]').innerText() === 'It opens tomorrow at 10:00 AM. Choose “Schedule for later” to order for when it is open.', await without_total() && await page.locator('main [data-preview-again]').count() === 0);

    await noon(base(data => { Object.assign(byId(data.restaurants, shop.id), { paused: true, pause_reason: 'Kitchen maintenance' }); }));
    const paused = await heard(() => preview.click().then(() => page.locator('[data-code=restaurant_closed]').waitFor()));
    note('paused', same(paused, [working('page'), problem(shop.name + ' is not taking orders now.', 'page'), saved('page')]),
      await page.locator('[data-checkout-hint=restaurant_closed]').innerText() === 'It is paused (Kitchen maintenance) and has not said when it will take orders again. You can still choose “Schedule for later”, but if it is still paused when the order is due to be sent, the order is cancelled and refunded in full.');
  }

  for (const [width, height] of SIZES) {
    await size(width, height);
    await start();
    await pick(field('address_id'), 'a-2');
    await pick(field('card_id'), 'c-2');
    await field('tip').fill('6.75');
    await field('when-scheduled').check();
    await field('delivery-date').fill('2026-11-20');
    await field('delivery-time').fill('18:15');
    const written = await draft();
    await page.reload();
    await page.locator('[data-view=checkout]').waitFor();
    await t.settled();
    const restored = await draft(), kept = await page.evaluate(() => JSON.parse(sessionStorage.getItem('plateway-checkout')));
    note('reload', same(restored, written) && same(written, ['a-2', 'c-2', '6.75', '2026-11-20', '18:15', true]), same(kept, { address_id: 'a-2', card_id: 'c-2', mode: 'scheduled', date: '2026-11-20', time: '18:15', tip: '6.75', slotEdited: true }));
    await page.evaluate(() => sessionStorage.setItem('plateway-checkout', JSON.stringify({ address_id: 'a-999', card_id: 'c-3', mode: 'later', date: '20/11/2026', time: '7pm', tip: '<b>1</b>', slotEdited: 'yes' })));
    await page.reload();
    await page.locator('[data-view=checkout]').waitFor();
    await t.settled();
    note('reload', same(await draft(), ['a-1', 'c-1', '0.00', '2026-11-19', '19:00', false]));
  }

  await size(1280, 900);
  const reseed = async edit => { const at = (await t.snapshot()).virtual_now; await t.loadSeed({ data: base(edit), policies, virtual_now: at, request_id: 'web-checkout-' + (seeds += 1) }); };
  const shopOf = data => byId(data.restaurants, shop.id);
  for (const [later, keep, change] of [
    [false, true, () => reseed()],
    [false, false, () => reseed(data => { shopOf(data).delivery_fee_cents += 100; })],
    [false, false, () => clock(1)],
    [false, false, () => reseed(data => { shopOf(data).prep_minutes += 5; })],
    [false, false, () => reseed(data => { Object.assign(shopOf(data), { paused: true, pause_reason: 'Kitchen maintenance' }); })],
    [false, false, () => reseed(data => { byId(data.dishes, plain.id).available = false; })],
    [true, true, () => reseed()],
    [true, false, () => reseed(data => { shopOf(data).prep_minutes += 5; })],
    [true, false, () => reseed(data => { shopOf(data).delivery_fee_cents += 100; })]
  ]) {
    await noon(base());
    if (later) { await field('when-scheduled').check(); await field('delivery-date').fill('2026-11-19'); await field('delivery-time').fill('18:00'); }
    await total();
    const before = await place.count() === 1 && await page.locator('[data-total]').count() === 1;
    await change();
    const said = await heard(reload);
    note('terms', before && (keep ? same(said, [saved('page')]) && await place.count() === 1
      : said.length === 2 && said.includes(saved('page')) && said.includes(status('page', AGAIN_TEXT)) && await without_total() && await page.locator('main .place').innerText() === AGAIN_TEXT && await page.locator('[data-subtotal]').count() === 1));
  }
  await noon(base());
  await total();
  await reseed(data => { shopOf(data).delivery_fee_cents += 100; });
  await reload();
  await total();
  note('terms', await page.locator('[data-fee=delivery] strong').innerText() === money(shop.delivery_fee_cents + 100) && await place.count() === 1);

  for (const [width, height] of SIZES) {
    await size(width, height);
    const data = asOf('2026-09-04T05:30:00-04:00').data, soup = data.dishes.find(record => record.restaurant_id === shop.id && record.listed && record.available && record.price_cents >= 700 && record.option_groups.length === 0);
    data.cart = { restaurant_id: shop.id, lines: [{ id: 'ol-rate', item_id: soup.id, option_ids: [], quantity: 1, label: null }] };
    await leave();
    await t.loadSeed({ data, policies, virtual_now: '2026-09-04T05:30:00-04:00', request_id: 'web-checkout-' + (seeds += 1) });
    await reload();
    await page.locator('nav').getByRole('button', { name: 'Restaurants', exact: true }).click();
    await enter();
    await pick(field('address_id'), 'a-1');
    await pick(field('card_id'), 'c-1');
    await field('when-scheduled').check();
    await field('delivery-date').fill('2026-09-04');
    await field('delivery-time').fill('12:00');
    const fee = rate => money(Math.round(soup.price_cents * rate / 100)), service = () => page.locator('[data-fee=service] strong').innerText();
    await t.advance('2026-09-04T06:10:00-04:00');
    await reload();
    await total();
    const later = await service();
    await t.loadSeed({ data, policies, virtual_now: '2026-09-04T05:30:00-04:00', request_id: 'web-checkout-' + (seeds += 1) });
    await reload();
    note('rate', later === fee(17) && await without_total());
    await total();
    note('rate', fee(15) !== fee(17), await service() === fee(15));
    await t.advance('2026-09-04T05:59:00-04:00');
    const kept = await heard(reload);
    note('rate', same(kept, [saved('page')]), await place.count() === 1 && await service() === fee(15));
    await t.advance('2026-09-04T06:00:00-04:00');
    const said = await heard(reload);
    note('rate', await without_total(), said.length === 2 && said.includes(status('page', AGAIN_TEXT)) && await page.locator('main .place').innerText() === AGAIN_TEXT);
    await total();
    note('rate', await service() === fee(17));
    await reload();
    note('rate', await place.count() === 1 && await service() === fee(17));
    const before = t.sent(PLACE).length;
    await place.click();
    await page.locator('[data-flash]').waitFor();
    await t.settled();
    const sent = t.sent(PLACE).slice(before), orders = (await t.host.client.call('plateway.orders.list', {})).orders;
    note('rate', sent.length === 1 && orders.length > 0 && orders[0].status === 'scheduled' && await page.locator('[data-code=stale_preview]').count() === 0);
  }

  for (const [key, count, name] of [
    ['shape', 18, 'Checkout is a page of its own without the menu: numbered boxes with the delivery time before the address, then payment and the tip; on desktop, a fixed column on the right with Place order, one row for the cart with its count, and the amounts; on a phone, one column with Place order at the bottom of the screen; no cart lines, photos or edit form'],
    ['amounts', 6, 'After a preview, every amount is exactly the App’s, also if the total in its answer does not equal the sum of the parts; before a preview, there is only the App’s subtotal'],
    ['same preview', 4, 'Place order shows the total of the preview and sends exactly its arguments and token, once'],
    ['changes', 14, 'Each change of the tip, address, card, delivery time or date removes Place order and the total at once'],
    ['moved', 10, 'If Refresh changes the suggested time, or if the chosen address or card is gone or the card has expired, the form shows the new values, and Place order and the total are removed; a preview that was on its way while the suggested time changed is not shown'],
    ['kept', 14, 'A Refresh that changes nothing in the form keeps the preview, also after the clock moved while the scheduled time stays valid, or while the preview was on its way; it never replaces a time that the user chose with a suggestion, and once that time is too soon, Refresh removes Place order and the total and says once to preview again, the App refuses the new preview, and nothing is placed'],
    ['cart changes', 8, 'Each cart change in the cart over Checkout removes Place order and the total at once'],
    ['late preview', 42, 'A preview that arrives after a change of the details is never shown, also if the change was undone, and the reason is announced once and not again after Refresh'],
    ['stale preview', 12, 'When Refresh shows that another client changed the cart, Place order and the total are removed and the place of Place order says, announced once, that the total must be previewed again; a preview that only the App knows to be old (its seed changed, nothing the page shows) stays after Refresh, the App then answers with stale_preview, nothing is placed, Place order is gone, and the message is in view and announced once'],
    ['policy', 14, 'Without the tool to place orders, to preview or to read the cart, Checkout keeps the rest, says what is not allowed, and has no Place order; without the cart read, the open cart closes, the row gets focus and has no count, and pressing it sends nothing and opens nothing, but says why on the page, announced once'],
    ['form stays', 9, 'At 761, 1280 and 1920 px, the cart over Checkout does not cover or dim the form while a line is edited'],
    ['row', 28, 'The row opens the one cart panel over Checkout, which cannot be used until the cart closes; the cross, Escape and, on desktop, a click beside it focus the row, also after Refresh or a cart change; “Go to checkout” focuses the heading of Checkout; a tip and a time that were not previewed are kept'],
    ['line settles', 2, 'In a line edit in the cart over Checkout, the message about a missing choice goes as soon as the choice is valid'],
    ['again', 22, 'When a change of the tip or the address, or a cart change in the cart over Checkout, removes the previewed total, the place of Place order says once, at both widths, that the total must be previewed again; focus stays on the changed field, which stays in view, or returns to the Cart row when the cart closes; a new preview brings Place order back'],
    ['paused', 4, 'Previewing an order from a paused restaurant inside its hours shows the App’s refusal, announced once, and the line below says that it is paused with its reason, gives no opening time, and says what happens to a scheduled order if the pause lasts'],
    ['closed once', 8, 'Previewing an order from a closed restaurant says once that it is not taking orders, announced once, and the line below adds only when it opens and to schedule the delivery'],
    ['line edit', 18, 'A line edit in the cart over Checkout shows a missing choice, keeps its draft after a conflict, announces each message once and focuses the heading of the cart after Save; Undo also works after the cart is closed, and the checkout details are kept'],
    ['draft', 4, 'The checkout details are kept after Refresh, at the other width, and after the cart was opened, changed and closed'],
    ['waiting', 16, 'While a request is unconfirmed, Place order and Preview total send nothing and keep the preview; the message is announced once; on desktop, it is directly below Place order, and it and the whole banner are in view; on a phone, Place order brings the whole banner into view; Preview total has the message directly above it, and both are in view'],
    ['lost placement', 16, 'After a lost placement, Place order is gone and the whole banner is in view with its new text; after a second lost reply, the result stays unconfirmed, and the next Retry sends exactly the same request, which has made exactly one order, read back through a separate client'],
    ['cart over checkout', 6, 'If Retry finishes a Reorder on Checkout, the cart opens over it with focus on the message, and the page behind cannot be used; closing the cart focuses its row'],
    ['bar', 48, 'At 390 × 844, 390 × 660 and 320 × 568 px, the fixed Place order bar never covers the Retry banner, a focused control, any text or the end of the page, also after a preview, a lost change or a lost placement and with a long name; pressing it while a request is unconfirmed sends nothing and brings the banner into view'],
    ['terms', 10, 'On Refresh, a preview whose delivery fee, availability (a sold-out dish or a paused restaurant), arrival time as soon as possible (the clock moved, or preparation takes longer) or scheduled time (preparation takes longer, so it would be sent at another time) no longer matches the App loses Place order and its total, and the place of Place order says once to preview the total again; a new preview has the new fee; a Refresh that changes nothing keeps the preview, for both kinds of delivery'],
    ['rate', 20, 'A total previewed for a later delivery before the service-fee rate changes stays on Refresh until the minute before, and is removed on the first Refresh after the change, with the line to preview again announced once; the new preview has the new fee, stays on Refresh, and places the order at once; a total with the new rate is removed on the Refresh after a reset to a clock before the change'],
    ['reload', 6, 'After a reload in the same tab, Checkout keeps the chosen address, card, delivery time and tip, which session storage holds as their IDs and values only; stored values that are malformed, unknown or no longer valid fall back to the defaults']
  ]) check(name, results[key].length === count && results[key].every(Boolean));
}

module.exports = { id: 'checkout', steps };
