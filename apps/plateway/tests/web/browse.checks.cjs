'use strict';
const { fixture, policies, same, byId, money, without, pick, valueOf, refreshOf, listOf } = require('./shared.cjs');
const fs = require('node:fs');
const path = require('node:path');

const { photos } = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../gui/photos/PHOTOS.json'), 'utf8'));
const recorded = new Map(photos.map(record => [record.kind + ':' + record.id, record]));
const photoOf = (kind, { id, name, restaurant_id, cuisines }) => {
  const record = recorded.get(kind + ':' + id);
  return record && record.name === name && (kind === 'dish' ? record.restaurant_id === restaurant_id : same(record.cuisines, cuisines)) ? kind + ':' + id : null;
};
const [home, office, far] = fixture.addresses;
const SORTS = ['Name', 'Rating', 'Delivery time', 'Delivery fee'];
const NOON = '2026-11-18T12:00:00-05:00', NIGHT = '2026-11-18T23:40:00-05:00';
const sectionsOf = id => [...new Set(fixture.dishes.filter(d => d.restaurant_id === id && d.listed !== false).map(d => d.section))];
const grouped = menu => { const groups = new Map(); for (const d of menu) { if (!groups.has(d.section)) groups.set(d.section, []); groups.get(d.section).push(d.id); } return [...groups]; };
const KEYS = { rating: r => r.rating ? -r.rating.average : Infinity, time: r => r.status === 'open' ? r.estimate_minutes : Infinity, fee: r => r.delivery_fee_cents };
const ratingText = r => r.rating ? r.rating.average.toFixed(1) + ' ★ (' + r.rating.count + ')' : 'No ratings yet';
const sorted = (rows, sort) => sort === 'returned' ? rows : rows.map((r, i) => [KEYS[sort](r), i, r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(entry => entry[2]);
const stateOf = r => r.status === 'paused' ? 'Paused' + (r.pause_reason ? ' — ' + r.pause_reason : '') : 'Closed now';

function ties() {
  const data = structuredClone(fixture), shops = data.restaurants.filter(r => r.zones.some(zone => zone.zone_id === home.zone_id));
  const [a, b, c, d] = shops;
  const rated = shops.filter(shop => shop.rating);
  rated[1].rating = { ...rated[1].rating, average: rated[0].rating.average };
  b.cuisines = [...b.cuisines, ...a.cuisines];
  d.delivery_fee_cents = c.delivery_fee_cents;
  const travel = shop => shop.zones.find(zone => zone.zone_id === home.zone_id).travel_minutes;
  c.prep_minutes = a.prep_minutes + travel(a) - travel(c);
  c.cuisines = [...new Set([...c.cuisines, ...d.cuisines])];
  Object.assign(shops.at(-1), { paused: true, pause_reason: 'Kitchen maintenance' });
  return data;
}

async function steps(t) {
  const { page, check } = t;
  const refresh = refreshOf(page), search = page.locator('.toolbar input[type=search]');
  const agent = async (name, args = {}) => t.host.client.call('plateway.' + name, args);
  const find = async (args = {}) => (await agent('restaurants.search', { address_id: home.id, ...args })).restaurants;
  const ids = () => page.locator('[data-list=restaurants] [data-restaurant-id]').evaluateAll(list => list.map(node => node.dataset.restaurantId));
  const sentence = () => page.locator('[data-delivery-note]').evaluateAll(list => list.map(node => node.textContent));
  const empty = () => page.locator('[data-list=restaurants] .empty').evaluateAll(list => list.map(node => node.innerText.replace(/\s+/g, ' ').trim()));
  const nav = async name => { await page.locator('nav').getByRole('button', { name, exact: true }).click(); await t.settled(); };
  const chip = value => page.locator('[data-cuisine="' + value + '"]');
  const openNow = page.locator('[data-open-now]'), sort = page.locator('[data-field=sort]');
  const press = async locator => { await locator.click(); await t.settled(); };
  const sortBy = async value => { await pick(sort, value); await t.settled(); };
  const pressed = () => page.locator('[data-cuisine][aria-pressed=true]').evaluateAll(list => list.map(node => node.dataset.cuisine));
  let seeds = 0;
  const load = async (data, rules = policies) => { await t.loadSeed({ data, policies: rules, request_id: 'web-browse-' + (seeds += 1) }); await refresh.click(); await t.settled(); };
  const loadAt = async (data, when) => { await t.loadSeed({ data, policies, virtual_now: when, request_id: 'web-browse-' + (seeds += 1) }); await refresh.click(); await t.settled(); };
  const choose = async id => { await page.locator('[data-restaurant-id="' + id + '"]').click(); await page.locator('article[data-restaurant="' + id + '"]').waitFor(); await t.settled(); };
  const back = async () => { await page.locator('[data-action=all-restaurants]').click(); await t.settled(); };
  const cards = () => page.locator('[data-list=restaurants] [data-restaurant-id]').evaluateAll(list => list.map(card => [card.dataset.restaurantId, card.localName, [...card.children].filter(node => node.localName !== 'img').map(node => node.textContent), card.querySelector('img')?.dataset.photoId ?? null]));
  const card = r => [r.id, 'button', [r.name, ratingText(r) + ' · ' + (r.status === 'open' ? 'about ' + r.estimate_minutes + ' min' : stateOf(r)), money(r.delivery_fee_cents) + ' delivery fee', r.cuisines.join(', ')], photoOf('restaurant', r)];
  const pictures = () => page.locator('[data-list=restaurants] [data-restaurant-id]').evaluateAll(list => list.map(card => [card.dataset.restaurantId, card.querySelector('img')?.dataset.photoId ?? null]));
  const decodedRight = async () => (await t.photos()).every(p => p.decoded && p.sha256 === recorded.get(p.id)?.sha256);

  await t.instrument();
  await t.open('[data-restaurant-id]');
  await load(ties());

  const returned = await find(), orders = {};
  check('The sort offers Name first, then Rating, Delivery time and Delivery fee, and starts at Name', same(await (await listOf(sort)).locator('[role=option]').allTextContents(), SORTS) && await valueOf(sort) === 'returned' && same(await ids(), returned.map(r => r.id)));
  const drawAgain = async () => { await page.locator('[data-action=open-cart]').click(); await page.locator('[data-action=close-window]').click(); await t.settled(); };
  for (const value of ['rating', 'time', 'fee', 'returned']) { await sortBy(value); await drawAgain(); orders[value] = [await ids(), await valueOf(sort), same(await pictures(), sorted(returned, value).map(r => [r.id, photoOf('restaurant', r)])) && await decodedRight()]; }
  const tied = ['rating', 'time', 'fee'].every(value => new Set(returned.map(r => KEYS[value](r))).size < returned.length);
  check('Each sort, also after a redraw, shows exactly the rows of an independent restaurants.search read, by rating, delivery time (restaurants without an estimate last) or delivery fee, with ties in the returned order, and each card keeps its own photo', tied && Object.entries(orders).every(([value, [shown, kept, pictured]]) => kept === value && pictured && same(shown, sorted(returned, value).map(r => r.id))));

  await sortBy('rating');
  const byRating = await ids(), unrated = returned.filter(r => !r.rating), cardsNow = await cards();
  check('A restaurant whose store page showed no rating is shown as unrated and sorts last under Rating', unrated.length > 0
    && unrated.every(r => byRating.indexOf(r.id) >= byRating.length - unrated.length && cardsNow.find(entry => entry[0] === r.id)[2][1].startsWith('No ratings yet · '))
    && returned.filter(r => r.rating).every(r => cardsNow.find(entry => entry[0] === r.id)[2][1].startsWith(ratingText(r) + ' · ')));
  await sortBy('returned');

  await loadAt(ties(), NIGHT);
  const shut = await find();
  await sortBy('rating');
  await press(openNow);
  const open = shut.filter(r => r.status === 'open'), onNow = [await ids(), await openNow.getAttribute('aria-pressed'), await sentence()];
  await press(openNow);
  const offNow = [await ids(), await openNow.getAttribute('aria-pressed'), await sentence()];
  check('Open now hides exactly the closed and paused restaurants of the App’s read, keeps the sort, and brings them back when it is off; the sentence counts the cards shown', shut.some(r => r.status === 'closed') && shut.some(r => r.status === 'paused') && open.length > 1
    && same(onNow, [sorted(open, 'rating').map(r => r.id), 'true', [open.length + ' open restaurants deliver to ' + home.label + '.']]) && same(offNow, [sorted(shut, 'rating').map(r => r.id), 'false', [shut.length + ' restaurants deliver to ' + home.label + '.']]));
  await loadAt(ties(), NOON);
  await sortBy('returned');

  const cuisines = [...new Set(returned.flatMap(r => r.cuisines))].sort(), byCuisine = [];
  const chips = await page.locator('[data-cuisine]').evaluateAll(list => list.map(node => [node.dataset.cuisine, node.textContent, node.localName]));
  for (const cuisine of cuisines) {
    await press(chip(cuisine));
    const expected = await find({ cuisine });
    byCuisine.push(same([await ids(), await pressed(), await sentence(), await pictures()], [expected.map(r => r.id), [cuisine], [expected.length + ' matching restaurant' + (expected.length === 1 ? ' delivers' : 's deliver') + ' to ' + home.label + '.'], expected.map(r => [r.id, photoOf('restaurant', r)])]) && await decodedRight() && await page.locator('[data-home]').count() === 0);
  }
  await press(chip(cuisines.at(-1)));
  const toggled = [await ids(), await pressed()];
  await press(chip(cuisines[0]));
  await press(chip(''));
  check('Each cuisine chip shows exactly the App’s results for its cuisine and only them, each with its own photo; pressing it again or All cuisines shows every restaurant', same(chips, [['', 'All cuisines', 'button'], ...cuisines.map(c => [c, c[0].toUpperCase() + c.slice(1), 'button'])])
    && byCuisine.length === cuisines.length && byCuisine.every(Boolean) && same(toggled, [returned.map(r => r.id), ['']]) && same([await ids(), await pressed()], [returned.map(r => r.id), ['']]));

  await loadAt(ties(), NIGHT);
  const atNight = await find();
  const cuisine = cuisines.find(c => new Set(atNight.filter(r => r.cuisines.includes(c)).map(r => r.status === 'open')).size === 2), combined = await find({ cuisine, text: 'a' });
  await search.fill('a');
  await t.settled();
  await press(chip(cuisine));
  await sortBy('fee');
  await press(openNow);
  const before = [await ids(), await sentence(), await pressed(), await valueOf(sort), await openNow.getAttribute('aria-pressed'), await search.inputValue()];
  await refresh.click();
  await t.settled();
  const afterRefresh = [await ids(), await sentence(), await pressed(), await valueOf(sort), await openNow.getAttribute('aria-pressed'), await search.inputValue()];
  const target = sorted(combined.filter(r => r.status === 'open'), 'fee');
  await choose(target[0].id);
  await back();
  const afterPage = [await ids(), await sentence(), await pressed(), await valueOf(sort), await openNow.getAttribute('aria-pressed'), await search.inputValue()];
  check('Search, cuisine, Open now and sort work together on the App’s results and all stay after Refresh and after a restaurant page', target.length > 0 && combined.length > target.length
    && same(before, [target.map(r => r.id), [target.length + ' matching open restaurant' + (target.length === 1 ? ' delivers' : 's deliver') + ' to ' + home.label + '.'], [cuisine], 'fee', 'true', 'a']) && same(afterRefresh, before) && same(afterPage, before));

  const closedOnly = atNight.filter(r => r.status !== 'open' && r.cuisines.every(c => atNight.filter(x => x.cuisines.includes(c)).every(x => x.status !== 'open')));
  await search.fill('');
  await t.settled();
  await press(chip(closedOnly[0].cuisines[0]));
  const hidden = [await ids(), await sentence(), await empty(), await page.locator('main h2').allTextContents()];
  await press(openNow);
  await press(chip(''));
  await search.fill('no restaurant has this name');
  await t.settled();
  const none = [await ids(), await sentence(), await empty()];
  await search.fill('');
  await t.settled();
  await pick(page.locator('[data-field=search-address]'), far.id);
  await t.settled();
  const nowhere = [await ids(), await sentence(), await empty()];
  await pick(page.locator('[data-field=search-address]'), home.id);
  await t.settled();
  check('An empty result says why: Open now hiding every result, a search without a match, and an address nobody delivers to; the sentence is left out', closedOnly.length > 0
    && same(hidden, [[], [], ['No restaurants found None of these restaurants is taking orders now. Turn off “Open now” to see them.'], ['Restaurants']])
    && same(none, [[], [], ['No restaurants found Try a different search or cuisine, or choose one of the restaurants below.']]) && same(nowhere, [[], [], ['No restaurants found No restaurant delivers to this address.']]));

  const others = () => page.locator('[data-list=other-restaurants] [data-restaurant-id]').evaluateAll(list => list.map(node => [node.dataset.restaurantId, node.innerText.replace(/\s+/g, ' ').includes('Closed now') || node.innerText.replace(/\s+/g, ' ').includes('Paused')]));
  const withOpenNow = [];
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: width <= 760 ? 844 : 900 });
    await loadAt(ties(), NIGHT);
    await sortBy('returned');
    if (await openNow.getAttribute('aria-pressed') !== 'true') await press(openNow);
    await search.fill('no restaurant has this name');
    await t.settled();
    const all = await find(), listed = await others();
    withOpenNow.push(await openNow.getAttribute('aria-pressed') === 'true' && same(await ids(), []) && same(listed.map(([id]) => id), sorted(all, 'returned').map(r => r.id))
      && same(listed, sorted(all, 'returned').map(r => [r.id, r.status !== 'open'])) && listed.some(([, closed]) => closed) && listed.some(([, closed]) => !closed)
      && same(await empty(), ['No restaurants found Try a different search or cuisine, or choose one of the restaurants below.']));
    await search.fill('');
    await t.settled();
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await press(openNow);
  check('With Open now on, a search that matches nothing still lists every restaurant that delivers to the address, closed ones shown as closed, at both widths', same(withOpenNow, [true, true])
    && await openNow.getAttribute('aria-pressed') === 'false');
  await loadAt(ties(), NOON);

  await sortBy('returned');
  check('Each card shows the App’s name, rating, delivery fee and cuisines, the estimate only when the restaurant is open, and otherwise its status, with its own photo', same(await cards(), returned.map(card)) && await decodedRight());
  await pick(page.locator('[data-field=search-address]'), office.id);
  await t.settled();
  const atOffice = (await agent('restaurants.search', { address_id: office.id })).restaurants, basilAtOffice = atOffice.find(r => r.id === 'r-1'), officeCards = same(await cards(), atOffice.map(card));
  await choose('r-1');
  const officeBox = await page.locator('article[data-restaurant] .tiles').evaluate(box => [[...box.children].map(tile => tile.textContent), box.querySelector('[data-restaurant-estimate]')?.dataset.restaurantEstimate ?? null]);
  await back();
  check('At another address, the cards and a restaurant page show the App’s estimates for that address, and the page says where it delivers', officeCards && basilAtOffice.status === 'open' && basilAtOffice.estimate_minutes !== returned.find(r => r.id === 'r-1').estimate_minutes
    && same(officeBox, [['Deliver to ' + office.label + office.line1, money(basilAtOffice.delivery_fee_cents) + 'delivery fee', 'about ' + basilAtOffice.estimate_minutes + ' minestimate'], String(basilAtOffice.estimate_minutes)]));
  await pick(page.locator('[data-field=search-address]'), home.id);
  await t.settled();

  const pages = [];
  for (const r of returned) {
    await choose(r.id);
    const full = (await agent('restaurants.get', { restaurant_id: r.id })).restaurant;
    const seen = await page.locator('article[data-restaurant]').evaluate((article, name) => ({
      hero: article.querySelector(':scope > img')?.dataset.photoId ?? null,
      order: [...article.children].map(node => node.localName + (node.dataset.statusLine ? '.' + node.dataset.statusLine : '')),
      status: article.querySelector('[data-status-line]')?.dataset.statusLine ?? null,
      tiles: [...article.querySelectorAll('.tiles > div')].map(tile => tile.textContent),
      estimate: article.querySelector('[data-restaurant-estimate]')?.dataset.restaurantEstimate ?? null,
      minutes: /about \d+ min/.test(article.textContent),
      about: [...article.querySelectorAll('.info > :not([data-hours])')].map(node => node.localName + ' ' + node.textContent), hours: article.querySelector('.info > [data-hours]')?.checkVisibility() ?? false,
      dishes: [...article.querySelectorAll('[data-list=menu] [data-item-id]')].map(node => node.dataset.itemId),
      named: document.body.innerText.split(name).length - 1, states: (document.body.innerText.match(/Open now|Closed now|Paused/g) || []).length
    }), r.name);
    const head = r.status === 'open' ? [] : ['p.' + r.status];
    pages.push(same(seen, {
      hero: photoOf('restaurant', full), order: ['p', ...(seen.hero ? ['img'] : []), ...head, 'h2', 'div'], status: r.status,
      tiles: ['Deliver to ' + home.label + home.line1, money(r.delivery_fee_cents) + 'delivery fee', ...(r.status === 'open' ? ['about ' + r.estimate_minutes + ' minestimate'] : [])],
      estimate: r.status === 'open' ? String(r.estimate_minutes) : null, minutes: r.status === 'open',
      about: ['h3 About this restaurant', ...(r.status === 'open' ? [/^p Open now( · |$)/.test(seen.about[1]) ? seen.about[1] : 'p Open now'] : []), 'p ' + ratingText(r) + ' · ' + r.cuisines.join(', ')],
      hours: true, dishes: grouped((await agent('restaurants.get', { restaurant_id: r.id })).menu).flatMap(([, dishes]) => dishes), named: 1, states: 1
    }) && await decodedRight());
    await back();
  }
  check('Each restaurant page shows its own banner photo, the name and its status once each, rating and cuisines and the hours in the narrow column, the fee and, only when it is open, the App’s estimate for the chosen address in one box, and all its dishes', pages.length === returned.length && pages.every(Boolean));

  const size = async (width, height = width <= 760 ? 844 : 900) => { await page.setViewportSize({ width, height }); await page.evaluate(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); })); };
  const visitShop = async id => { await page.evaluate(hash => { location.hash = hash; }, '#/restaurants/' + id); await page.locator('article[data-restaurant="' + id + '"]').waitFor(); await t.settled(); await page.waitForFunction(() => [...document.images].every(image => image.complete)); };
  const sectioned = [];
  await load(structuredClone(fixture));
  for (const width of [1280, 390]) {
    await size(width);
    for (const shop of fixture.restaurants) {
      await nav('Restaurants');
      await visitShop(shop.id);
      const menu = grouped((await agent('restaurants.get', { restaurant_id: shop.id })).menu);
      const look = () => page.evaluate(() => {
        const phone = innerWidth <= 760, bar = document.querySelector(phone ? '.store-bar' : '.store .menu-nav'), top = document.querySelector('.toolbar').getBoundingClientRect(), edge = phone ? bar.getBoundingClientRect() : top, low = phone ? document.querySelector('nav').getBoundingClientRect().top : innerHeight;
        const inView = node => { const box = node.getBoundingClientRect(); return box.top >= edge.bottom - 0.5 && box.bottom <= low + 0.5; };
        return {
          sections: [...document.querySelectorAll('[data-list=menu] .menu-section')].map(section => [section.querySelector(':scope > h4').textContent, [...section.querySelectorAll('[data-item-id]')].map(node => node.dataset.itemId)]),
          bar: [bar.checkVisibility(), getComputedStyle(bar).position, phone ? bar.nextElementSibling?.matches('[data-list=menu]') && edge.top >= document.querySelector('.store .tiles').getBoundingClientRect().bottom && edge.bottom <= document.querySelector('.menu-section > h4').getBoundingClientRect().top : Math.round(bar.getBoundingClientRect().top - document.querySelector('.store .info').getBoundingClientRect().bottom) > 0, bar.getAttribute('role'), bar.getAttribute('aria-label'), [...bar.querySelectorAll('button')].map(button => button.textContent)],
          first: inView(document.querySelector('[data-list=menu] [data-item-id] .record-title')),
          stuck: !phone || Math.abs(edge.top - top.bottom) < 0.5,
          focus: document.activeElement.dataset.menuSection ?? null,
          shown: [...document.querySelectorAll('[data-list=menu] .menu-section')].map(section => inView(section.querySelector(':scope > h4')) && inView(section.querySelector('[data-item-id] .record-title')))
        };
      });
      const start = await look(), jumps = [];
      for (const [i, [name]] of [...menu.entries()].reverse()) {
        if (!start.bar[5].includes(name)) { jumps.push(false); continue; }
        await page.locator((width === 390 ? '.store-bar' : '.store .menu-nav') + ' [data-jump="' + name + '"]').click();
        await page.evaluate(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
        const now = await look();
        jumps.push(now.focus === name && now.shown[i] === true && now.stuck);
      }
      sectioned.push(same(start.sections, menu) && menu.length >= 3 && same(start.bar, [true, 'sticky', true, 'navigation', 'Menu sections', menu.map(([name]) => name)]) && start.first && jumps.length === menu.length && jumps.every(Boolean));
    }
  }
  await size(1280);
  check('At 1280 and 390 px, a restaurant page shows its menu in named sections in the App’s order, each with its heading and exactly the App’s dishes of that section; at 390 a bar directly above the first section, which stays under the top bar on the way down, and at 1280 the left column under the restaurant’s details, has a button for each section in the same order, each of which brings its section’s heading and first dish into view and focuses the heading; the first dish is in view without scrolling', sectioned.length === 2 * fixture.restaurants.length && sectioned.every(Boolean));

  const scales = () => page.evaluate(() => [...document.querySelectorAll('img[data-photo-id]')].filter(image => image.checkVisibility() && image.naturalWidth > 0).map(image => {
    const fit = getComputedStyle(image).objectFit, scale = fit === 'none' ? 1 : fit === 'cover' ? Math.max(image.clientWidth / image.naturalWidth, image.clientHeight / image.naturalHeight) : Infinity;
    return [image.dataset.photoId, scale <= 1.0001];
  }));
  const ready = () => page.waitForFunction(() => [...document.querySelectorAll('img[data-photo-id]')].every(image => image.dataset.photoReady === 'true'));
  const photographed = fixture.dishes.find(d => d.restaurant_id === 'r-1' && recorded.has('dish:' + d.id)), fitted = [];
  for (const width of [1920, 1280, 390]) {
    await size(width);
    await nav('Restaurants');
    await ready();
    const onHome = await scales();
    await visitShop('r-1');
    await ready();
    const onShop = await scales(), box = await page.locator('article[data-restaurant] > img.hero').evaluate(image => [image.clientWidth === image.parentElement.clientWidth || image.clientWidth === innerWidth, Math.round(image.clientHeight)]);
    await page.locator('[data-item-id="' + photographed.id + '"]').click();
    await page.locator('.window[open] img[data-photo-id]').waitFor();
    await ready();
    const inWindow = await page.locator('.window[open] img[data-photo-id]').evaluate(image => { const style = getComputedStyle(image), frame = getComputedStyle(image.parentElement); return style.objectFit === 'cover' && style.objectPosition === '50% 50%' && Math.abs(image.getBoundingClientRect().width - (image.parentElement.clientWidth - parseFloat(frame.paddingLeft) - parseFloat(frame.paddingRight))) < 1; });
    await page.locator('[data-action=close-window]').click();
    await t.settled();
    fitted.push(onHome.length > 3 && onHome.every(([, ok]) => ok) && onShop.length > 1 && onShop.every(([, ok]) => ok) && box[0] && box[1] === (width <= 760 ? Math.min(128, Math.floor(844 * 0.18)) : 208) && inWindow);
  }
  await size(1280);
  await nav('Restaurants');
  check('At 1920, 1280 and 390 px, no photo on Home or on a restaurant page is drawn larger than its own size: a photo whose box is larger is shown at its own size in the middle of the box, and the banner keeps its box; in the dish window the photo fills the whole width of its frame, cropped from the middle', same(fitted, [true, true, true]));

  const shapes = () => page.evaluate(() => {
    const box = node => node.getBoundingClientRect(), near = (a, b) => Math.abs(a - b) < 1.01;
    const textOf = card => [...card.children].filter(node => node.localName !== 'img');
    return {
      cards: [...document.querySelectorAll('[data-list=restaurants] [data-restaurant-id]')].map(card => {
        const outer = box(card), image = card.querySelector(':scope > img'), parts = textOf(card).map(box), first = parts[0], last = parts.at(-1);
        return [!!image, image ? near(box(image).top, outer.top) && near(box(image).left, outer.left) && near(box(image).width, outer.width) && first.top >= box(image).bottom : near(first.top, outer.top), near(last.bottom, outer.bottom), parts.every(part => near(part.left, outer.left))];
      }),
      dishes: [...document.querySelectorAll('[data-list=menu] [data-item-id]')].map(dish => {
        const outer = box(dish), image = dish.querySelector(':scope > img'), text = box(dish.querySelector('.dish-text')), sold = dish.querySelector('.dish-facts b');
        const soldOk = !sold || (sold.checkVisibility() && box(sold).right <= text.right + 0.5 && (!image || box(sold).right <= box(image).left));
        return [!!image, near(text.left, outer.left) && near(text.top, outer.top) && near(text.bottom, outer.bottom), image ? near(box(image).right, outer.right) && near(box(image).top, outer.top) && near(box(image).bottom, outer.bottom) && text.right <= box(image).left + 0.5 : text.right >= outer.right - 64 && dish.childElementCount === 1, soldOk, !!sold];
      }),
      columns: [...new Set([...document.querySelectorAll('[data-list=restaurants] [data-restaurant-id], [data-list=menu] [data-item-id]')].map(node => Math.round(box(node).left)))].length
    };
  });
  const plain = structuredClone(fixture), r1 = byId(plain.restaurants, 'r-1');
  r1.name = r1.name + ' Kitchen';
  const pictured = plain.dishes.find(d => d.restaurant_id === 'r-2' && recorded.has('dish:' + d.id));
  pictured.available = false;
  await load(plain);
  const layout = [];
  for (const width of [1280, 390]) {
    await size(width);
    await nav('Restaurants');
    const list = await shapes();
    await choose('r-2');
    const menu = await shapes();
    await back();
    layout.push(list.cards.some(([image]) => image) && list.cards.some(([image]) => !image) && list.cards.every(([, a, b, c]) => a && b && c) && (width === 390 ? list.columns === 1 : list.columns > 1)
      && menu.dishes.some(([image]) => image) && menu.dishes.some(([image]) => !image) && menu.dishes.every(([, a, b, c]) => a && b && c) && menu.dishes.some(([image, , , , sold]) => image && sold) && (width === 390 ? menu.columns === 1 : menu.columns === 2));
  }
  check('Restaurant cards have their photo above the text and dish cards their text on the left and the photo on the right; without a photo, a card shows only its text, with no empty space; “Sold out” stays readable beside a photo; one column at 390 px', same(layout, [true, true]));

  const wide = [];
  for (const width of [1280, 1024, 761, 760, 390, 320]) {
    await size(width);
    await nav('Restaurants');
    wide.push(await t.overflow(width));
    await press(chip('chinese'));
    wide.push(await t.overflow(width));
    await press(chip(''));
    await choose('r-2');
    wide.push(await t.overflow(width), !await page.locator('.cards, .menu').evaluateAll(list => list.length > 0 && list.every(node => node.scrollWidth <= node.clientWidth)));
    await back();
  }
  check('At 1280, 1024, 761, 760, 390 and 320 px, Home, a list filtered by cuisine and a restaurant page do not scroll sideways', wide.length === 24 && wide.every(value => value === false));

  const keys = [];
  for (const width of [390, 320]) {
    await size(width);
    await nav('Restaurants');
    const inView = () => page.evaluate(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); })).then(() => page.evaluate(() => {
      const node = document.activeElement, row = node.closest('.chips').getBoundingClientRect(), box = node.getBoundingClientRect();
      return box.left >= row.left - 0.5 && box.right <= row.right + 0.5 && box.left >= -0.5 && box.right <= innerWidth + 0.5;
    }));
    await chip('').focus();
    const seen = [];
    const ring = () => page.evaluate(() => {
      const node = document.activeElement, row = node.closest('.chips').getBoundingClientRect(), box = node.getBoundingClientRect(), style = getComputedStyle(node), out = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
      return style.outlineStyle === 'solid' && box.top - out >= row.top - 0.5 && box.bottom + out <= row.bottom + 0.5 && box.left - out >= row.left - 0.5 && box.right + out <= row.right + 0.5;
    });
    const rings = [];
    for (let i = 0; i < 20 && await page.evaluate(() => document.activeElement.matches('[data-cuisine]')); i += 1) { seen.push([await page.evaluate(() => document.activeElement.dataset.cuisine), await inView()]); if (i > 0) rings.push(await ring()); await page.keyboard.press('Tab'); }
    const last = seen.at(-1)[0];
    await chip(last).focus();
    await page.keyboard.press('Enter');
    await t.settled();
    const picked = [await page.evaluate(() => document.activeElement.dataset.cuisine), await inView(), await pressed()];
    await refresh.click();
    await t.settled();
    const kept = [await page.evaluate(() => document.activeElement.getAttribute('aria-label') || document.activeElement.textContent), await page.locator('[data-cuisine][aria-pressed=true]').evaluate(node => { const row = node.closest('.chips').getBoundingClientRect(), box = node.getBoundingClientRect(); return box.left >= row.left - 0.5 && box.right <= row.right + 0.5; })];
    await chip(last).focus();
    await page.keyboard.press('Space');
    await t.settled();
    await openNow.focus();
    await page.keyboard.press('Enter');
    await t.settled();
    const now = [await openNow.getAttribute('aria-pressed'), await page.evaluate(() => document.activeElement.matches('[data-open-now]'))];
    await page.keyboard.press('Enter');
    await t.settled();
    await sort.focus();
    await page.keyboard.press('r');
    await t.settled();
    const sortedBy = [await valueOf(sort), await page.evaluate(() => document.activeElement.dataset.field), same(await ids(), sorted(await find(), await valueOf(sort)).map(r => r.id))];
    await sortBy('returned');
    keys.push(seen.length === cuisines.length + 1 && seen.every(([, ok]) => ok) && rings.length === cuisines.length && rings.every(Boolean) && same(picked, [last, true, [last]]) && same(kept, ['Refresh', true]) && same(now, ['true', true]) && same(sortedBy, ['rating', 'sort', true]));
  }
  check('By keyboard, the chips, Open now and the sort work (a letter picks the next sort that starts with it, as the select did), focus stays on the control, and the focused or chosen chip, with its whole focus outline, is completely in view at 390 and 320 px, also after Refresh', same(keys, [true, true]));
  await size(1280);

  await nav('Restaurants');
  const urlOf = id => t.host.url + '/' + id + '.jpg';
  const hero = () => page.locator('article[data-restaurant]').evaluate(article => {
    const crumb = article.querySelector('.crumb').getBoundingClientRect(), heading = article.querySelector('h2').getBoundingClientRect();
    return [article.querySelectorAll(':scope > img').length, Math.round(heading.top - crumb.bottom), article.querySelectorAll('[data-item-id] img').length > 0];
  });
  await choose('r-1');
  const unnamed = await hero();
  await back();
  await load(ties());
  await page.route(urlOf('r-1'), route => route.fulfill({ contentType: 'image/jpeg', body: 'These bytes are not an image.' }));
  await choose('r-1');
  await page.locator('article[data-restaurant=r-1][data-photo-missing=true]').waitFor();
  const failed = await hero();
  await back();
  await page.unroute(urlOf('r-1'));
  check('A restaurant without its photo, and one whose photo fails, show no empty space where the banner would be, and their dishes keep their photos', unnamed[0] === 0 && same(failed, unnamed) && unnamed[2]);

  const policyLine = [];
  await load(ties(), without('restaurants.get'));
  for (const width of [1280, 390]) {
    await size(width);
    await nav('Restaurants');
    policyLine.push(await page.locator('[data-list=restaurants]').evaluate(list => list.previousElementSibling?.textContent === 'Restaurant details are not allowed by the current policy.' && list.previousElementSibling.getBoundingClientRect().bottom <= list.getBoundingClientRect().top && document.querySelectorAll('[data-list=restaurants] button').length === 0));
  }
  check('Without restaurants.get, a line directly above the results says that details are not allowed, and the cards are not buttons, at both widths', same(policyLine, [true, true]));
  const dish = fixture.dishes.find(d => d.restaurant_id === 'r-1' && d.available && d.option_groups.every(g => !g.required));
  await load({ ...ties(), cart: { restaurant_id: 'r-1', lines: [{ id: 'ol-browse', item_id: dish.id, option_ids: [], quantity: 1, label: null }] } });

  const feet = [];
  const foot = () => page.evaluate(() => {
    const node = document.querySelector('footer'), main = document.querySelector('main').getBoundingClientRect();
    return [!!node && node.checkVisibility(), !!node && !node.closest('main, .window') && [...node.querySelectorAll('button')].map(button => button.textContent).join() + '|' + node.querySelector('p').textContent, !!node && node.getBoundingClientRect().top >= main.bottom - 0.5];
  });
  const goTo = { restaurants: () => nav('Restaurants'), restaurant: () => choose('r-1'), orders: () => nav('Orders'), order: async () => { await nav('Orders'); await page.locator('[data-order-id=o-10]').click(); await page.locator('article[data-order=o-10]').waitFor(); await t.settled(); }, account: () => nav('Account') };
  const text = 'Restaurants,Orders,Account|Plateway is a fictional delivery service. Its restaurant names, allergens, options, orders and people are invented. Its menus and prices were observed on real store pages and on archived copies of them, with four exceptions: four dishes had no printed price, seventeen dishes were priced at some point only in a two-for offer, 39 dishes only with Pickup chosen, and six dishes have invented prices for part of the time (seven changes). Other prices before a store’s first page are carried back from it.';
  for (const width of [1280, 761, 760, 390]) {
    await size(width);
    for (const go of Object.values(goTo)) { await go(); feet.push(same((await foot()).slice(0, width > 760 ? 3 : 2), width > 760 ? [true, text, true] : [false, text])); }
  }
  await size(1280);
  await nav('Restaurants');
  await page.locator('[data-action=open-cart]').click();
  await page.locator('[data-action=go-to-checkout]').click();
  await page.locator('[data-view=checkout]').waitFor();
  feet.push(!(await foot())[0], await page.locator('.window footer').count() === 0);
  await page.locator('.toolbar [data-action=go-back]').click();
  await t.settled();
  const tree = await page.locator('body').ariaSnapshot();
  await page.locator('footer [data-footer=orders]').focus();
  await page.keyboard.press('Enter');
  await t.settled();
  feet.push(/^\s*- contentinfo:/m.test(tree), await page.evaluate(() => document.querySelector('.frame').dataset.page === 'orders' && document.activeElement.matches('[data-page-heading]') && document.querySelectorAll('[aria-current=page]:not([data-section=orders])').length === 0));
  check('From 761 px, a footer landmark with Plateway’s own three pages and its sentence ends the restaurant list, a restaurant, Orders, an order and Account, and works by keyboard; it is not shown up to 760 px, on Checkout or in a window', feet.length === 24 && feet.every(Boolean));

  const bar = page.locator('.store-bar'), barred = [];
  const free = () => page.evaluate(() => {
    const bar = document.querySelector('.store-bar'), bottom = (bar.checkVisibility() ? bar : document.querySelector('.toolbar')).getBoundingClientRect().bottom, node = document.activeElement, box = node.getBoundingClientRect();
    return box.top >= bottom - 0.5 && node.contains(document.elementFromPoint(box.left + box.width / 2, box.top + Math.min(box.height / 2, 10)));
  });
  for (const width of [1280, 761]) {
    await size(width, 700);
    await nav('Restaurants');
    await choose('r-1');
    const shape = await page.evaluate(() => { const side = document.querySelector('.store .menu-nav'), box = side.getBoundingClientRect(), info = document.querySelector('.store .info').getBoundingClientRect(), main = document.querySelector('.store-main').getBoundingClientRect(); return [side.checkVisibility(), getComputedStyle(side).position, box.top >= info.bottom && box.right <= main.left, [...side.querySelectorAll('[data-jump]')].map(node => node.textContent).join(''), side.getAttribute('aria-label'), side.getAttribute('role'), document.querySelector('.store-bar').checkVisibility()]; });
    barred.push(same(shape, [true, 'sticky', true, sectionsOf('r-1').join(''), 'Menu sections', 'navigation', false]));
    barred.push(await page.evaluate(() => { const bottom = document.querySelector('.toolbar').getBoundingClientRect().bottom; return ['.crumb', '[data-page-heading]'].every(selector => document.querySelector(selector).getBoundingClientRect().top >= bottom); }));
    const stops = [];
    await page.locator('[data-action=all-restaurants]').focus();
    for (let i = 0; i < 30; i += 1) {
      await page.keyboard.press('Tab');
      if (!await page.evaluate(() => !!document.activeElement.closest('main, footer'))) break;
      stops.push(await free());
    }
    for (let i = 0; i < stops.length; i += 1) {
      await page.keyboard.press('Shift+Tab');
      if (!await page.evaluate(() => !!document.activeElement.closest('main, footer'))) break;
      stops.push(await free());
    }
    barred.push(stops.length > 10 && stops.every(Boolean));
    await page.evaluate(() => scrollTo(0, 400));
    t.allowConsole(/net::ERR_FAILED/);
    await t.failNextDiscovery();
    await refresh.click();
    await page.locator('#status[data-error=true]').waitFor();
    await t.settled();
    await t.release();
    barred.push(await page.evaluate(() => { const bottom = document.querySelector('.toolbar').getBoundingClientRect().bottom, box = document.getElementById('status').getBoundingClientRect(); return box.top >= bottom - 0.5 && document.elementFromPoint(box.left + 40, box.top + box.height / 2) === document.getElementById('status'); }));
    await refresh.click();
    await t.settled();
    await page.locator('[data-action=open-cart]').click();
    await page.locator('.window[open]').waitFor();
    barred.push(await page.evaluate(() => { const panel = document.querySelector('.window[open]').getBoundingClientRect(), side = document.querySelector('.store .menu-nav').getBoundingClientRect(), y = Math.max(panel.top + 20, side.top + 10); return document.querySelector('.window[open]').contains(document.elementFromPoint(panel.left + 20, y)); }));
    await page.locator('[data-action=close-window]').click();
    await back();
  }
  await t.open('[data-restaurant-id]');
  for (const width of [760, 390]) {
    await size(width);
    await nav('Restaurants');
    await choose('r-1');
    const shape = await bar.evaluate(node => { const box = node.getBoundingClientRect(), top = document.querySelector('.toolbar').getBoundingClientRect(); return [node.checkVisibility(), getComputedStyle(node).position, box.top > top.bottom, Math.round(box.left), Math.round(box.right - innerWidth), Math.round(box.height), node.textContent, document.documentElement.scrollWidth <= innerWidth]; });
    barred.push(same(shape, [true, 'sticky', true, 0, 0, 57, sectionsOf('r-1').join(''), true]));
    barred.push(await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect(), order = ['.toolbar', '.crumb', '.store > img', '[data-page-heading]', '.tiles', '.menu-find', '.store-bar', '.menu-section > h4'].map(box);
      return order.every((part, i) => i === 0 || part.top >= order[i - 1].bottom - 0.5) && order.at(-1).top - order.at(-2).bottom <= 20;
    }));
    const clear = () => page.evaluate(() => {
      const bar = document.querySelector('.store-bar'), node = document.activeElement, box = node.getBoundingClientRect(), after = !bar.contains(node) && !!(bar.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING);
      const top = (after ? bar : document.querySelector('.toolbar')).getBoundingClientRect().bottom, hit = document.elementFromPoint(Math.min(Math.max(box.left + box.width / 2, 1), innerWidth - 1), box.top + Math.min(box.height / 2, 10));
      return box.top >= top - 0.5 && box.top < document.querySelector('nav').getBoundingClientRect().top && node.contains(hit);
    });
    const walked = [], names = [];
    await page.locator('[data-action=all-restaurants]').focus();
    for (let i = 0; i < 40; i += 1) { await page.keyboard.press('Tab'); walked.push(await clear()); names.push(await page.evaluate(() => document.activeElement.dataset.field ?? (document.activeElement.dataset.jump ? 'jump' : document.activeElement.dataset.itemId ? 'dish' : document.activeElement.localName))); }
    for (let i = 0; i < 39; i += 1) { const before = await page.evaluate(() => [scrollY, !!document.activeElement.dataset.jump]); await page.keyboard.press('Shift+Tab'); walked.push(await clear() && (!before[1] || await page.evaluate(([y]) => !document.activeElement.dataset.jump || scrollY === y, before))); }
    barred.push(walked.length === 79 && walked.every(Boolean), same([...new Set(names)], ['summary', 'menu-search', 'jump', 'dish']));
    const under = () => page.evaluate(() => { const box = selector => document.querySelector(selector).getBoundingClientRect(), parts = [...(document.querySelector('#status[data-error=true]') ? ['#status'] : []), '.store-bar']; return parts.every((selector, i) => Math.abs(box(selector).top - box(i ? parts[i - 1] : '.toolbar').bottom) < 0.5 && document.querySelector(selector).contains(document.elementFromPoint(40, box(selector).top + box(selector).height / 2))); });
    await page.evaluate(() => scrollTo(0, 2000));
    barred.push(await under());
    const nth = 14, dishes = page.locator('[data-list=menu] [data-item-id]'), top = () => dishes.nth(nth).evaluate(card => card.getBoundingClientRect().top);
    const below = (offset, focus) => dishes.nth(nth).evaluate((card, [by, focused]) => { if (focused) card.focus({ preventScroll: true }); scrollBy(0, card.getBoundingClientRect().top - document.querySelector('.store-bar').getBoundingClientRect().bottom - by); }, [offset, focus]);
    const failing = async press => { await t.failNextDiscovery(); await press(); await page.locator('#status[data-error=true]').waitFor(); await t.settled(); await t.release(); };
    const before = await top();
    await failing(() => refresh.click());
    barred.push(Math.abs(await top() - before) < 0.5, await under());
    await refresh.evaluate(node => node.click());
    await t.settled();
    await below(-30, false);
    await dishes.nth(nth).click();
    await page.locator('.window[open] [data-dish]').waitFor();
    await t.settled();
    await page.locator('[data-action=close-window]').click();
    await t.settled();
    const focused = () => dishes.nth(nth).evaluate(card => card === document.activeElement);
    barred.push(await page.locator('.window[open]').count() === 0 && await focused() && await clear());
    await below(15, true);
    barred.push(await clear());
    await failing(() => refresh.evaluate(node => node.click()));
    barred.push(await focused() && await clear(), await under());
    await refresh.evaluate(node => node.click());
    await t.settled();
    await back();
  }
  await size(1280);
  check('From 761 px, a restaurant page has its menu sections in the left column under the restaurant’s details, and up to 760 px a bar under the photo, the name, the delivery box and the menu’s search, directly above the first section, which stays under the top bar, and under an error there, when the page scrolls, with a button for each section of its menu; neither covers a heading, a focused control, an error or the cart panel', barred.length === 32 && barred.every(Boolean));

  const ax = async () => {
    const cdp = await page.context().newCDPSession(page), { root } = await cdp.send('DOM.getDocument'), { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-hours] summary' });
    const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
    await cdp.detach();
    return [nodes[0].role?.value, nodes[0].name?.value, nodes[0].properties?.find(property => property.name === 'expanded')?.value?.value ?? null];
  };
  const hours = () => page.evaluate(() => {
    const box = document.querySelector('[data-hours]'), fold = box.querySelector('details'), list = box.querySelector('.hours-list'), low = innerHeight - (document.querySelector('nav').checkVisibility() && innerWidth <= 760 ? document.querySelector('nav').offsetHeight : 0);
    return [fold.checkVisibility(), list.checkVisibility(), fold.open, fold.querySelectorAll('.metadata-line')[0].checkVisibility(), document.querySelector('.tiles').getBoundingClientRect().bottom <= low, document.querySelector('[data-menu-heading]').getBoundingClientRect().bottom <= low];
  });
  const folds = [];
  await size(390);
  await nav('Restaurants');
  await choose('r-1');
  folds.push(same(await hours(), [true, false, false, false, true, true]), same(await ax(), ['DisclosureTriangle', 'Opening hours', false]));
  await page.locator('[data-action=all-restaurants]').focus();
  for (let i = 0; i < 6 && !await page.evaluate(() => document.activeElement.matches('[data-hours] summary')); i += 1) await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  folds.push(same((await hours()).slice(0, 4), [true, false, true, true]), same(await ax(), ['DisclosureTriangle', 'Opening hours', true]));
  await refresh.click();
  await t.settled();
  folds.push((await hours())[2] === true, same(await ax(), ['DisclosureTriangle', 'Opening hours', true]));
  await page.locator('[data-hours] summary').focus();
  await page.keyboard.press('Space');
  folds.push((await hours())[2] === false, same(await ax(), ['DisclosureTriangle', 'Opening hours', false]));
  await back();
  await choose('r-2');
  folds.push(same((await hours()).slice(0, 4), [true, false, false, false]));
  await back();
  await size(1280);
  await choose('r-1');
  folds.push(same((await hours()).slice(0, 2), [false, true]), await page.locator('.info .hours-list .metadata-line:visible').count() === 7);
  await back();
  check('On a phone, the opening hours are folded, on every restaurant page, so the fee box and the menu come first; the fold opens and closes by keyboard, says whether it is open, and stays as it was after a Refresh; on desktop the hours are listed in the narrow column', folds.length === 11 && folds.every(Boolean));

  const unserved = [], saffron = byId(fixture.restaurants, 'r-6');
  const arrive = async (hash, ready) => { await page.goto('about:blank'); await page.goto(t.host.url + '/' + hash); await page.locator(ready).first().waitFor(); await t.settled(); };
  const tilesOf = () => page.locator('article[data-restaurant] .tiles').evaluate(box => [[...box.children].map(tile => tile.textContent), box.querySelector('[data-unserved]')?.dataset.unserved ?? null, !!box.querySelector('[data-restaurant-fee]'), !!box.querySelector('[data-restaurant-estimate]')]);
  await load(structuredClone(fixture));
  const saffronAtOffice = (await agent('restaurants.search', { address_id: office.id })).restaurants.find(r => r.id === saffron.id);
  for (const width of [1280, 390]) {
    await size(width);
    await arrive('#/restaurants/' + saffron.id, 'article[data-restaurant="' + saffron.id + '"]');
    const atHome = await tilesOf();
    await arrive('#/restaurants/' + saffron.id + '?address=' + office.id, 'article[data-restaurant="' + saffron.id + '"]');
    const there = await tilesOf(), open = saffronAtOffice?.status === 'open';
    unserved.push(!saffron.zones.some(zone => zone.zone_id === home.zone_id) && same(atHome, [['Doesn’t deliver to ' + home.label + home.line1], home.id, false, false]),
      !!saffronAtOffice && same(there, [['Deliver to ' + office.label + office.line1, money(saffronAtOffice.delivery_fee_cents) + 'delivery fee', ...(open ? ['about ' + saffronAtOffice.estimate_minutes + ' minestimate'] : [])], null, true, open]));
  }
  await size(1280);
  check('A direct visit of a restaurant shows the address its route carries, or the account’s default, truthfully at 1280 and 390 px: for an address it doesn’t deliver to, the box says “Doesn’t deliver to” that address and shows no fee or estimate; for one it serves, the fee and, while it is open, the estimate', unserved.length === 4 && unserved.every(Boolean));

  const headingRing = () => page.evaluate(() => { const node = document.activeElement, style = getComputedStyle(node); return [node.matches('[data-page-heading]'), style.outlineStyle === 'none' ? 0 : parseFloat(style.outlineWidth)]; });
  const headingRings = [];
  await arrive('#/restaurants', '[data-restaurant-id]');
  await page.evaluate(() => { location.hash = '#/restaurants/r-1'; });
  await page.locator('article[data-restaurant="r-1"]').waitFor();
  await t.settled();
  headingRings.push(await headingRing());
  await back();
  await page.locator('[data-restaurant-id="r-2"]').click();
  await page.locator('article[data-restaurant="r-2"]').waitFor();
  await t.settled();
  headingRings.push(await headingRing());
  await page.locator('[data-action=all-restaurants]').focus();
  await page.keyboard.press('Enter');
  await page.locator('[data-restaurant-id="r-1"]').waitFor();
  await t.settled();
  await page.locator('[data-restaurant-id="r-1"]').focus();
  await page.keyboard.press('Enter');
  await page.locator('article[data-restaurant="r-1"]').waitFor();
  await t.settled();
  headingRings.push(await headingRing());
  check('A heading that gets focus when a page opens has no outline after a click or an address change by script, and a thin 2 px outline when the keyboard opened the page', same(headingRings, [[true, 0], [true, 0], [true, 2]]));
}

module.exports = { id: 'browse', steps };
