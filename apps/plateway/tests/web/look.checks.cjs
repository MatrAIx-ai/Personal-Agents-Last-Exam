'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { fixture, policies, same, byId, SIZES, refreshOf } = require('./shared.cjs');
const { toIso } = require('../../src/time.cjs');

const { photos } = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../gui/photos/PHOTOS.json'), 'utf8'));
const recorded = new Map(photos.map(record => [record.kind + ':' + record.id, record]));
const dishPhoto = (line, restaurantId) => { const record = recorded.get('dish:' + line.item_id); return record && record.name === line.name && record.restaurant_id === restaurantId && !(record.not_with_options || []).some(id => line.options.some(option => option.id === id)) ? 'dish:' + line.item_id : null; };

async function steps(t) {
  const { page, check } = t;
  const refresh = refreshOf(page), cross = page.locator('[data-action=close-window]'), search = page.locator('.toolbar input[type=search]');
  const agent = async (name, args = {}) => t.host.client.call('plateway.' + name, args);
  const frames = () => page.evaluate(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  const size = async (width, height) => { await page.setViewportSize({ width, height }); await frames(); };
  let seeds = 0;
  const visit = async (where, data = fixture, rules = policies) => {
    if (await cross.isVisible()) await cross.click();
    await t.loadSeed({ data, policies: rules, request_id: 'web-look-' + (seeds += 1) });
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
  const delivered = async (id, tag) => {
    const clock = Date.parse((await t.snapshot()).virtual_now), at = minutes => toIso(clock + minutes * 60000, fixture.time_zone);
    await t.event({ event_id: 'web-look-pickup-' + tag, at: at(2), operation: 'order.picked_up', payload: { order_id: id } });
    await t.event({ event_id: 'web-look-delivered-' + tag, at: at(20), operation: 'order.delivered', payload: { order_id: id } });
    await refresh.click();
    await t.settled();
  };

  await t.instrument();
  await t.open('[data-restaurant-id]');

  await item('A search that finds nothing keeps “No restaurants found” and lists under it, as the same cards, every restaurant that the search without a word returns for the address', async note => {
    for (const [width, height] of SIZES) {
      await size(width, height);
      for (const [address, word] of [['a-1', 'zzqx'], ['a-2', 'no such dish']]) {
        await visit('#/restaurants' + (address === 'a-1' ? '' : '?address=' + address));
        const before = t.sent('plateway.restaurants.search').length;
        await search.fill(word);
        await t.settled();
        const calls = t.sent('plateway.restaurants.search').slice(before).map(call => call.arguments);
        const all = (await agent('restaurants.search', { address_id: address })).restaurants.map(r => r.id);
        const shown = await page.evaluate(() => {
          const empty = document.querySelector('[data-list=restaurants] .empty'), more = document.querySelector('[data-list=other-restaurants]');
          const card = node => [node.localName, node.className.replace(' off', ''), [...node.children].map(child => child.localName + (child.className ? '.' + child.className : '')).join()];
          return { empty: !!empty?.checkVisibility() && empty.querySelector('h3')?.textContent, ids: more ? [...more.querySelectorAll(':scope > [data-restaurant-id]')].map(node => node.dataset.restaurantId) : [], below: !!more && !!empty && more.getBoundingClientRect().top > empty.getBoundingClientRect().bottom,
            heading: more?.closest('section')?.querySelector('h3')?.textContent ?? null, cards: more ? [...more.querySelectorAll(':scope > [data-restaurant-id]')].map(card) : [] };
        });
        note(shown.empty === 'No restaurants found', all.length > 0 && same(shown.ids, all), shown.below, typeof shown.heading === 'string' && shown.heading.startsWith('Restaurants that deliver to '), calls.some(args => args.text === word && args.address_id === address), calls.some(args => same(args, { address_id: address })));
        await search.fill('');
        await t.settled();
        const plain = await page.locator('[data-list=restaurants] > [data-restaurant-id]').evaluateAll(nodes => nodes.map(node => [node.localName, node.className.replace(' off', ''), [...node.children].map(child => child.localName + (child.className ? '.' + child.className : '')).join()]));
        note(plain.length > 0 && same(plain, shown.cards), await page.locator('[data-list=other-restaurants]').count() === 0);
      }
    }
  });

  await item('Rate this order is one row of five stars, a radio group named Stars with “1 star” to “5 stars” from left to right; arrow keys move, the chosen star and those before it fill, the comment box is under it, and the same values are sent', async note => {
    for (const [width, height] of SIZES) {
      await size(width, height);
      await visit('#/orders/o-11');
      await delivered('o-11', 'stars-' + width);
      await page.locator('[data-action=rate-order]').click();
      await page.locator('[data-action=send-rating]').waitFor();
      const group = page.getByRole('radiogroup', { name: 'Stars', exact: true });
      const look = () => group.evaluate(root => {
        const inputs = [...root.querySelectorAll('input[type=radio]')];
        return inputs.map(input => { const star = input.closest('label') || input, box = star.getBoundingClientRect(), svg = star.querySelector('svg'); return [input.getAttribute('aria-label'), Math.round(box.top), Math.round(box.left), !!svg && getComputedStyle(svg).fill !== 'none', input.checked]; });
      });
      const first = await look();
      note(same(first.map(entry => entry[0]), ['1 star', '2 stars', '3 stars', '4 stars', '5 stars']), new Set(first.map(entry => entry[1])).size === 1, first.every((entry, i) => i === 0 || entry[2] > first[i - 1][2]), first.every(entry => !entry[3] && !entry[4]));
      await page.getByRole('radio', { name: '3 stars', exact: true }).click();
      note(same((await look()).map(entry => [entry[3], entry[4]]), [[true, false], [true, false], [true, true], [false, false], [false, false]]));
      await page.keyboard.press('ArrowRight');
      note(same((await look()).map(entry => [entry[3], entry[4]]), [[true, false], [true, false], [true, false], [true, true], [false, false]]), await page.evaluate(() => document.activeElement.getAttribute('aria-label')) === '4 stars');
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowLeft');
      note(same((await look()).map(entry => entry[4]), [false, true, false, false, false]), await page.evaluate(() => { const node = document.activeElement.closest('label') || document.activeElement; return getComputedStyle(node).outlineStyle !== 'none' || getComputedStyle(document.activeElement).outlineStyle !== 'none'; }));
      const below = await page.evaluate(() => document.querySelector('[data-field=rating-text]').getBoundingClientRect().top >= document.querySelector('[role=radiogroup]').getBoundingClientRect().bottom);
      await page.locator('[data-field=rating-text]').fill('Arrived hot.');
      const before = t.sent('plateway.orders.rate').length;
      await page.locator('[data-action=send-rating]').click();
      await page.locator('[data-flash]').first().waitFor();
      await t.settled();
      const sent = t.sent('plateway.orders.rate').slice(before);
      note(below, sent.length === 1 && same(['order_id', 'stars', 'text'].map(key => sent[0].arguments[key]), ['o-11', 2, 'Arrived hot.']));
    }
  });

  await item('Account shows the time zone note without the environment’s clock', async note => {
    for (const [width, height] of SIZES) {
      await size(width, height);
      await visit('#/account');
      const account = await agent('account.get'), text = await page.locator('[data-list=account]').innerText();
      const clock = new Intl.DateTimeFormat('en-US', { timeZone: fixture.time_zone, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(account.now));
      note(text.includes('Times shown in Eastern Time (' + account.time_zone + ')'), !/\bnow\b/i.test(text), !text.includes(clock), !text.includes('12:00 PM'));
    }
  });

  await item('On Home, the active order and each Reorder card show the photo of the order’s first dish that is not removed, and when that dish has no photo a placeholder of the same size with the restaurant’s cuisine icon on the colour of its cuisine chip, never another dish’s photo', async note => {
    const unpictured = structuredClone(fixture), taco = byId(unpictured.orders, 'o-11'), burrito = byId(unpictured.orders, 'o-8').lines[0];
    taco.lines.reverse();
    Object.assign(burrito, { item_id: 'mi-20', name: byId(fixture.dishes, 'mi-20').name, options: [] });
    for (const [width, height] of SIZES) for (const [data, pictures] of [[fixture, ['dish:mi-23', 'dish:mi-8', 'dish:mi-31', 'dish:mi-21']], [unpictured, [null, 'dish:mi-8', 'dish:mi-31', null]]]) {
      const bare = ['o-11', 'o-10', 'o-9', 'o-8'].filter((_, i) => pictures[i] === null);
      await size(width, height);
      await visit('#/restaurants', data);
      const listed = (await agent('orders.list')).orders, shown = await page.evaluate(() => ({
        active: [...document.querySelectorAll('[data-home-block=active] [data-home-order]')].filter(node => node.localName === 'div').map(node => [node.dataset.homeOrder, node.querySelector(':scope > img')?.dataset.photoId ?? null]),
        again: [...document.querySelectorAll('[data-again-order]')].map(node => [node.dataset.againOrder, node.querySelector(':scope > img')?.dataset.photoId ?? null])
      }));
      const wanted = async id => {
        const { order } = await agent('orders.get', { order_id: id }), first = order.lines.find(line => !line.removed);
        return first ? dishPhoto(first, order.restaurant_id) : null;
      };
      const expected = { active: [], again: [] };
      for (const [id] of shown.active) expected.active.push([id, await wanted(id)]);
      for (const [id] of shown.again) expected.again.push([id, await wanted(id)]);
      const none = [...expected.active, ...expected.again].filter(([, photo]) => photo === null).length;
      const dishes = [...expected.active, ...expected.again].filter(([, photo]) => photo?.startsWith('dish:')).length;
      const shops = [...expected.active, ...expected.again].filter(([, photo]) => photo?.startsWith('restaurant:')).length;
      note(shown.active.length === 1 && listed.some(o => o.id === shown.active[0][0]), shown.again.length === 3, same(shown, expected), none === bare.length, dishes === 4 - bare.length, shops === 0);
      note(same(expected.active, [['o-11', pictures[0]]]), same(expected.again.map(([, photo]) => photo), pictures.slice(1)));
      const tiles = await page.evaluate(() => {
        const box = node => { const { width: w, height: h } = node.getBoundingClientRect(); return [Math.round(w), Math.round(h)]; };
        return [...document.querySelectorAll('[data-home] [data-home-order], [data-home] [data-again-order]')].filter(node => ['div', 'article'].includes(node.localName)).map(node => {
          const holder = node.querySelector(':scope > [data-no-photo]'), image = node.querySelector(':scope > img'), cuisine = holder?.dataset.noPhoto ?? null;
          const chip = cuisine ? document.querySelector('[data-cuisine="' + cuisine + '"]') : null, drawing = holder?.querySelector('svg');
          return { id: node.dataset.homeOrder ?? node.dataset.againOrder, cuisine, photo: !!image, size: box(holder ?? image ?? node), first: node.firstElementChild === (holder ?? image), hidden: holder?.getAttribute('aria-hidden') ?? null, text: holder?.textContent ?? null,
            chip: !!chip && !!drawing && getComputedStyle(holder).backgroundColor === getComputedStyle(chip).backgroundColor && drawing.innerHTML === chip.querySelector('svg').innerHTML && drawing.getBoundingClientRect().height >= 24 && drawing.getBoundingClientRect().height < holder.getBoundingClientRect().height };
        });
      });
      const cuisineOf = async id => (await agent('restaurants.get', { restaurant_id: byId(fixture.orders, id).restaurant_id })).restaurant.cuisines[0];
      const cards = tiles.filter(tile => tile.id !== 'o-11');
      note(same(tiles.map(tile => tile.id), ['o-11', 'o-10', 'o-9', 'o-8']), same(tiles.filter(tile => tile.cuisine !== null).map(tile => tile.id), bare), tiles.every(tile => tile.photo === (tile.cuisine === null) && tile.first));
      for (const tile of tiles.filter(one => one.cuisine !== null)) note(tile.cuisine === await cuisineOf(tile.id), tile.chip, tile.hidden === 'true', tile.text === '');
      note(same(tiles[0].size, width > 760 ? [132, 100] : [72, 56]), cards.length === 3 && cards.every(tile => same(tile.size, cards[0].size)) && cards[0].size[0] > 200);
      const repeated = await page.evaluate(() => { const ids = [...document.querySelectorAll('[data-home] img[data-photo-id]')].map(node => node.dataset.photoId); return ids.length === new Set(ids).size; });
      note(repeated, (await t.photos()).every(photo => photo.decoded && photo.sha256 === recorded.get(photo.id)?.sha256));
    }
  });

  await item('A photo on Home that fails to load is replaced by the placeholder of its restaurant at the same size, and stays so after a refresh', async note => {
    const broken = /\/mi-(?:8|21)\.jpg$/, hits = [];
    await page.route(broken, route => { hits.push(1); return route.fulfill({ contentType: 'image/jpeg', body: 'These bytes are not an image.' }); });
    for (const [width, height] of SIZES) {
      await size(width, height);
      await visit('#/restaurants');
      for (const step of ['drawn', 'refreshed']) {
        if (step === 'refreshed') { await refresh.click(); await t.settled(); }
        await page.locator('[data-again-order=o-10] > [data-no-photo]').waitFor({ timeout: 4000 }).catch(() => {});
        const cards = await page.locator('[data-again-order]').evaluateAll(nodes => nodes.map(node => { const picture = node.firstElementChild, box = picture.getBoundingClientRect(); return [node.dataset.againOrder, picture.dataset.photoId ?? null, picture.dataset.noPhoto ?? null, Math.round(box.width), Math.round(box.height)]; }));
        note(same(cards.map(card => card.slice(0, 3)), [['o-10', null, 'chinese'], ['o-9', 'dish:mi-31', null], ['o-8', null, 'mexican']]), cards.every(card => same(card.slice(3), cards[0].slice(3))) && cards[0][3] > 200);
        const drawn = await page.evaluate(() => [...document.querySelectorAll('[data-again-order] > [data-no-photo]')].map(node => [node.innerHTML, document.querySelector('[data-cuisine="' + node.dataset.noPhoto + '"] svg').innerHTML].map(text => text.replace(/^<svg[^>]*>|<\/svg>$/g, ''))));
        note(drawn.length === 2 && drawn.every(([tile, chip]) => tile.length > 0 && tile === chip) && drawn[0][0] !== drawn[1][0]);
      }
    }
    note(hits.length === 2 * SIZES.length);
    await page.unroute(broken);
  });

  await item('“Reorder” is the one label: the Home section, its buttons and the order page say Reorder, and nothing says Order again', async note => {
    for (const [width, height] of SIZES) {
      await size(width, height);
      await visit('#/restaurants');
      const home = await page.evaluate(() => ({ heading: document.querySelector('[data-home-block=again] h2')?.textContent, buttons: [...document.querySelectorAll('[data-again-order] button')].map(button => [button.textContent, button.getAttribute('aria-label')]), names: [...document.querySelectorAll('[data-again-order] h3')].map(node => node.textContent), text: document.body.innerText }));
      note(home.heading === 'Reorder', home.buttons.length === 3, same(home.buttons, home.names.map(name => ['Reorder', 'Reorder from ' + name])), !/order again/i.test(home.text));
      await visit('#/orders/o-10');
      const order = await page.evaluate(() => ({ button: document.querySelector('[data-action=reorder]')?.textContent, text: document.body.innerText }));
      note(order.button === 'Reorder', !/order again/i.test(order.text));
    }
  });

  await item('Each cuisine chip carries its own small drawing, one per cuisine and one for All cuisines, hidden from assistive technology, at both widths', async note => {
    for (const [width, height] of SIZES) {
      await size(width, height);
      await visit('#/restaurants');
      const cuisines = [...new Set((await agent('restaurants.search', { address_id: 'a-1' })).restaurants.flatMap(r => r.cuisines))].sort();
      const chips = await page.locator('[data-cuisine]').evaluateAll(nodes => nodes.map(node => { const svg = node.querySelector('svg'), box = svg?.getBoundingClientRect(); return [node.dataset.cuisine, svg?.dataset.art ?? null, svg?.getAttribute('aria-hidden'), svg ? svg.innerHTML : '', svg ? svg.querySelectorAll('[fill]:not([fill=none])').length : 0, box ? [Math.round(box.width), Math.round(box.height)] : null, node.textContent.trim()]; }));
      note(same(chips.map(chip => chip[0]), ['', ...cuisines]), chips.every(chip => chip[1] === (chip[0] || 'all') && chip[2] === 'true' && chip[4] > 0 && same(chip[5], [24, 24])), new Set(chips.map(chip => chip[3])).size === chips.length,
        same(chips.map(chip => chip[6]), ['All cuisines', ...cuisines.map(c => c[0].toUpperCase() + c.slice(1))]));
      const name = await page.locator('[data-cuisine="' + cuisines[0] + '"]').evaluate(node => node.textContent.trim());
      note(await page.getByRole('button', { name, exact: true }).count() === 1);
    }
  });

  await item('The empty cart shows a drawn illustration, not the small line icon, above its heading and line', async note => {
    for (const [width, height] of SIZES) {
      await size(width, height);
      await visit('#/restaurants', { ...structuredClone(fixture), cart: { restaurant_id: null, lines: [] } });
      await page.locator('[data-action=open-cart]').click();
      await page.locator('.window[open] .empty').waitFor();
      await t.settled();
      const shape = await page.evaluate(() => {
        const empty = document.querySelector('.window .empty'), svg = empty.querySelector('svg'), box = svg.getBoundingClientRect(), heading = empty.querySelector('h2').getBoundingClientRect();
        return { art: svg.dataset.art ?? null, size: box.width >= 100 && box.height >= 80, shapes: svg.querySelectorAll('path, circle, ellipse, rect').length, colours: new Set([...svg.querySelectorAll('[fill]')].map(node => node.getAttribute('fill')).filter(fill => fill !== 'none')).size, above: box.bottom <= heading.top, hidden: svg.getAttribute('aria-hidden'), text: empty.innerText.trim().split('\n').filter(Boolean) };
      });
      note(shape.art === 'cart-empty', shape.size, shape.shapes >= 5, shape.colours >= 3, shape.above, shape.hidden === 'true', same(shape.text, ['Your cart is empty', 'Add dishes from a restaurant.']));
      await cross.click();
      await t.settled();
    }
  });

  const cardOf = id => page.locator('[data-list=menu] [data-item-id="' + id + '"]'), openDish = async id => { await cardOf(id).click(); await page.locator('.window[open] [data-dish="' + id + '"]').waitFor(); await t.settled(); };
  const PLACEHOLDER = 'No description on the menu.';

  await item('A dish that its page shows without a price, and not as free, says “Price unavailable” on its card and in its window instead of $0.00, is not called sold out and cannot be added; a free dish keeps $0.00 and can be added, and a dish that a scenario sells out still says so with its price', async note => {
    const soldOut = structuredClone(fixture);
    byId(soldOut.dishes, 'mi-462').available = false;
    for (const [width, height] of SIZES) {
      await size(width, height);
      for (const [id, price, said, window] of [['mi-882', 'Price unavailable', null, 'This dish can’t be ordered.'], ['mi-461', '$0.00', null, null], ['mi-12', '$18.95', 'Sold out', 'Sold out right now.'], ['mi-462', '$0.00', 'Sold out', 'Sold out right now.']]) {
        const record = byId(fixture.dishes, id);
        await visit('#/restaurants/' + record.restaurant_id, id === 'mi-462' ? soldOut : fixture);
        const card = await cardOf(id).evaluate(node => [node.querySelector('.dish-price').textContent, node.querySelector('.dish-facts b')?.textContent ?? null, node.innerText]);
        note(card[0] === price && card[1] === said, /sold out/i.test(card[2]) === (said !== null), card[2].includes('$0.00') === (price === '$0.00'));
        await openDish(id);
        const inside = await page.locator('.window[open]').innerText(), add = await page.locator('.window [data-action=add-to-cart]').count();
        note(await page.locator('.window [data-price]').innerText() === (price.startsWith('$') ? price + ' each' : price), add === (window === null ? 1 : 0), /sold out/i.test(inside) === (said !== null), window === null || inside.includes(window), inside.includes('$0.00') === (price === '$0.00'));
      }
    }
  });

  await item('A dish without a description shows none on its card and in its window, and the menu’s own search does not find it by words the App never shows; every other dish shows the App’s description', async note => {
    for (const [width, height] of SIZES) {
      await size(width, height);
      for (const id of ['r-1', 'r-2', 'r-6']) {
        await visit('#/restaurants/' + id);
        const { menu } = await agent('restaurants.get', { restaurant_id: id }), bare = menu.filter(record => record.description === PLACEHOLDER);
        const cards = await page.locator('[data-list=menu] [data-item-id]').evaluateAll(nodes => nodes.map(node => [node.dataset.itemId, node.querySelector('.dish-about')?.textContent ?? null]));
        const wanted = new Map(menu.map(record => [record.id, record.description === PLACEHOLDER ? null : record.description]));
        note(bare.length > 0, cards.length === menu.length && cards.every(([dish, about]) => wanted.get(dish) === about), !(await page.locator('main').innerText()).includes(PLACEHOLDER));
        await page.getByRole('searchbox', { name: 'Search ' + byId(fixture.restaurants, id).name, exact: true }).fill('no description on the menu');
        await frames();
        note(await page.locator('[data-list=menu] [data-item-id]').evaluateAll(nodes => nodes.every(node => !node.checkVisibility())), await page.locator('[data-menu-none]').isVisible());
        await page.getByRole('button', { name: 'Clear search', exact: true }).click();
        await openDish(bare[0].id);
        note(!(await page.locator('.window[open]').innerText()).includes(PLACEHOLDER), await page.locator('.window [data-window-heading] + p').innerText().then(text => text.startsWith('Allergens: ')));
      }
    }
  });

  await item('A photo is not shown with an option it does not fit: the chicken curry leaves the window when Tofu or Shrimp is chosen and returns with Chicken, a cart line and an order line with one of the two have no photo, and Home draws the placeholder for such an order', async note => {
    const [chicken, tofu, shrimp] = byId(fixture.dishes, 'mi-2').option_groups[1].options.map(option => option.id), spice = byId(fixture.dishes, 'mi-2').option_groups[0].options[0].id;
    const key = 'dish:mi-2', earlier = ['o-7', 'o-8', 'o-9', 'o-10'], lineOf = (id, protein) => ({ id, item_id: 'mi-2', option_ids: [spice, protein], quantity: 1, label: null });
    const seed = option => {
      const data = structuredClone(fixture);
      data.orders = data.orders.filter(order => !earlier.includes(order.id));
      data.notices = data.notices.filter(notice => !earlier.includes(notice.order_id));
      const line = byId(data.orders, 'o-6').lines[0], choice = byId(fixture.dishes, 'mi-2').option_groups[1].options.find(one => one.id === option);
      if (option === chicken) line.options[1] = { id: choice.id, name: choice.name, price_delta_cents: choice.price_delta_cents };
      data.cart = { restaurant_id: 'r-1', lines: [lineOf('ol-x1', chicken), lineOf('ol-x2', tofu), lineOf('ol-x3', shrimp)] };
      return data;
    };
    for (const [width, height] of SIZES) {
      await size(width, height);
      for (const [option, shown] of [[tofu, null], [chicken, key]]) {
        await visit('#/restaurants', seed(option));
        const card = await page.locator('[data-again-order=o-6]').evaluate(node => [node.querySelector(':scope > img')?.dataset.photoId ?? null, node.querySelector(':scope > [data-no-photo]')?.dataset.noPhoto ?? null]);
        note(same(card, [shown, shown ? null : 'thai']));
        await visit('#/orders/o-6', seed(option));
        note(same(await page.locator('[data-order-line=ol-12]').evaluate(node => [...node.querySelectorAll('img')].map(image => image.dataset.photoId)), shown ? [shown] : []));
      }
      await page.locator('[data-action=open-cart]').click();
      await page.locator('.window[open] .record[data-line-id]').first().waitFor();
      note(same(await page.locator('.window .record[data-line-id]').evaluateAll(nodes => nodes.map(node => [node.dataset.lineId, node.querySelector('img')?.dataset.photoId ?? null])), [['ol-x1', key], ['ol-x2', null], ['ol-x3', null]]));
      await cross.click();
      await visit('#/restaurants/r-1');
      note(await cardOf('mi-2').locator('img').getAttribute('data-photo-id') === key);
      await openDish('mi-2');
      const picture = () => page.locator('.window article[data-dish] > img').evaluateAll(images => images.map(image => image.dataset.photoId)), steps = [await picture()];
      for (const option of [tofu, shrimp, chicken, tofu]) { await page.locator('.window [data-option=' + option + ']').check(); await frames(); steps.push(await picture()); }
      await refresh.evaluate(node => node.click());
      await t.settled();
      note(same(steps, [[key], [], [], [key], []]), await page.locator('.window [data-option=' + tofu + ']').isChecked(), same(await picture(), []));
    }
  });

  await item('The sentence that says what is observed, derived, invented and carried back is on every width once: in the footer from 761 px, and at the end of Account on a phone', async note => {
    for (const width of [1280, 761, 760, 390]) {
      await size(width, 844);
      await visit('#/account');
      const seen = await page.evaluate(() => [...document.querySelectorAll('footer p, .detail p')].filter(node => node.textContent.includes('four exceptions')).map(node => [node.checkVisibility(), !!node.closest('footer'), node.textContent]));
      note(seen.length === 2 && seen[0][2] === seen[1][2], same(seen.map(([visible, footer]) => [visible, footer]).sort(), [[width > 760, true], [width <= 760, false]].sort()), seen[0][2].includes('six dishes have invented prices for part of the time (seven changes)') && seen[0][2].endsWith('Other prices before a store’s first page are carried back from it.'), seen[0][2].includes('Its restaurant names, allergens, options, orders and people are invented.'));
      if (width <= 760) note(await page.evaluate(() => { const node = [...document.querySelectorAll('.detail p')].at(-1); node.scrollIntoView({ block: 'end' }); const box = node.getBoundingClientRect(); return box.bottom <= document.querySelector('nav').getBoundingClientRect().top && document.documentElement.scrollWidth <= innerWidth; }));
    }
  });

  for (const [name, passed] of results) check(name, passed);
}

module.exports = { id: 'look', steps };
