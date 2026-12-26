'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { manySeed, week } = require('../seeds.cjs');
const { place, render, renderCredits } = require('../../dev/photos.cjs');
const { light, fixture, policies, same, byId, money, levelText, labelText, NO_HOURS, wholeMenu, SIZES, shared, refreshOf } = require('./shared.cjs');

const { photos } = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../gui/photos/PHOTOS.json'), 'utf8')), OWN = photos.filter(photo => photo.cell === undefined), STRIP = 'list-001.jpg';
const COUNTS = [[1, '1'], [9, '9'], [10, '10+'], [47, '40+'], [99, '90+'], [100, '100+'], [283, '200+'], [999, '900+'], [1000, '1k+'], [2999, '2k+'], [9129, '9k+'], [12345, '12k+']];
const LISTED = manySeed({ restaurants: COUNTS.length, dishes: 0, cities: 1, popular: 4 }).restaurants.map((r, i) => ({ ...r, zones: [{ zone_id: 'z-1', travel_minutes: 10 + i }], rating: { average: 4.5, count: COUNTS[i][0] }, hours: undefined, ...(i === 1 ? { labels: ['Halal', 'Casual Dining'] } : {}) }));
const BY_SA = { author: 'Example Photographer', license: 'CC-BY-SA-4.0', license_url: 'https://creativecommons.org/licenses/by-sa/4.0/', page_url: 'https://commons.wikimedia.org/wiki/File:Example_photograph.jpg' };
const AUTHOR = 'https://example.org/photographer';
const PICTURED = LISTED.slice(0, 3).map((r, i) => ({ ...BY_SA, ...(i === 2 ? { author_url: AUTHOR } : {}), kind: 'dish', id: 'mi-' + r.id.slice(2) + '-' + (i + 1), name: r.popular[i][0], restaurant_id: r.id, file: STRIP, cell: i }));
const labelOf = ({ license }) => ({ 'CC0-1.0': 'CC0 1.0', 'public-domain': 'Public domain', 'author-public-domain-dedication': 'Public-domain dedication by the author' })[license] ?? license.replace(/^CC-(BY(?:-SA)?)-(\d\.\d)/, 'CC $1 $2').replace(/(\d)-([A-Z]{2})$/, '$1 $2');
const SIX = { ...fixture, restaurants: fixture.restaurants.filter(wholeMenu) };
const base = edit => { const data = structuredClone(SIX); data.restaurants.push(...structuredClone(LISTED)); edit?.(data); return JSON.parse(JSON.stringify(data)); };
const RATE_CHANGE = '2026-09-19T06:00:00-04:00';

async function steps(t) {
  const { page, check } = t, { frames, size } = await shared(t);
  const refresh = refreshOf(page), cross = page.locator('[data-action=close-window]');
  const results = {};
  let seeds = 0;
  const note = (name, ...values) => { (results[name] ??= []).push(...values); };
  const agent = (name, args) => t.host.client.call('plateway.' + name, args);
  const load = async (data = base(), now = '2026-11-18T12:00:00-05:00') => { await t.loadSeed({ data, policies, virtual_now: now, request_id: 'web-store-' + (seeds += 1) }); await refresh.click(); await t.settled(); };
  const go = async hash => { await page.evaluate(to => { location.hash = to; }, hash); await t.settled(); await frames(); };
  const store = async (id, address = '') => { await go('#/restaurants'); await go('#/restaurants/' + id + (address && '?address=' + address)); await page.locator('article[data-restaurant=' + id + ']').waitFor(); await t.settled(); };
  const text = selector => page.locator(selector).evaluateAll(nodes => nodes.filter(node => node.checkVisibility()).map(node => node.innerText.replace(/\s+/g, ' ').trim()));
  const fetched = [];
  page.on('response', response => { if (response.url().endsWith('.jpg')) fetched.push(new URL(response.url()).pathname); });
  const serve = async records => {
    await page.unroute('**/app.js');
    await page.unroute('**/CREDITS.json');
    if (records) {
      const all = [...OWN, ...records], source = base(), credits = renderCredits(all, source);
      await page.route('**/app.js', async route => { const response = await route.fetch(), before = await response.text(), body = place(before, render(all, source)); if (body === before) throw Error('The photo list of app.js was not replaced'); await route.fulfill({ response, body }); });
      await page.route('**/CREDITS.json', async route => route.fulfill({ response: await route.fetch(), body: credits }));
    }
    await page.reload();
    await page.locator('#app[aria-busy=false]').waitFor();
    await t.settled();
  };

  await t.instrument();
  await t.open('[data-restaurant-id]');
  for (const [width, height] of SIZES) {
    await size(width, height);
    await load();
    await go('#/restaurants');
    const cards = await page.locator('[data-list=restaurants] [data-restaurant-id]').evaluateAll(nodes => nodes.map(node => [node.dataset.restaurantId, node.querySelector('.card-line').textContent.split(' · ')[0]]));
    note('counts', same(cards.slice(-LISTED.length), LISTED.map((r, i) => [r.id, '4.5 ★ (' + COUNTS[i][1] + ')'])));
    for (const [i, [, shown]] of COUNTS.entries()) if (i % 4 === 1) { await store(LISTED[i].id); note('counts', (await text('[data-store-facts]'))[0].startsWith('4.5 ★ (' + shown + ')')); }

    const listed = LISTED[0], bare = LISTED.find(r => r.price_level === null);
    await store(listed.id);
    const scope = 'These dishes are from this restaurant’s DoorDash card or from the top of its DoorDash page. Its full menu is not part of the data.';
    note('listed', same(await text('[data-menu-scope]'), [scope]), await page.locator('.full-menu, [data-hours], [data-store-about], [data-allergen-note], .hero').count() === 0, same(await text('[data-status-line]'), [NO_HOURS]) && !(await page.locator('body').innerText()).includes('Open now'),
      same(await page.locator('[data-list=menu] [data-item-id]').evaluateAll(nodes => nodes.map(node => [node.dataset.itemId, node.querySelector('.record-title').textContent, node.querySelector('.dish-price').textContent])), listed.popular.map(([name, cents], i) => ['mi-' + listed.id.slice(2) + '-' + (i + 1), name, money(cents)])),
      same(await text('[data-menu-section]'), ['Popular items']), await page.locator('[data-store-facts]').textContent() === '4.5 ★ (1) · ' + levelText(listed) + ' · ' + labelText(listed));
    const worded = LISTED[1];
    await go('#/restaurants');
    const lines = Object.fromEntries(await page.locator('[data-list=restaurants] [data-cuisines]').evaluateAll(nodes => nodes.map(node => [node.dataset.cuisines, node.textContent])));
    await store(worded.id);
    note('labels', same([lines[listed.id], lines[worded.id]], [labelText(listed), 'Halal, Casual Dining']), /^[A-Z]/.test(lines[listed.id]) && (await text('[data-store-facts]'))[0].endsWith(' · Halal, Casual Dining'));
    await store(listed.id);
    await page.locator('[data-item-id="mi-' + listed.id.slice(2) + '-1"]').click();
    await page.locator('.window[open] [data-dish]').waitFor();
    await t.settled();
    note('listed', same(await text('.window [data-allergens]'), ['Allergens: None declared. This note is test data, not the restaurant’s.']), await page.locator('.window [data-action=add-to-cart]').isEnabled());
    await cross.click();
    await store(bare.id);
    note('listed', !(await text('[data-store-facts]'))[0].includes('$'));
    await store('r-1');
    note('listed', await page.locator('[data-menu-scope]').count() === 0, same(await text('[data-allergen-note]'), ['Allergen notes on this menu are test data, not the restaurant’s.']));

    const PACIFIC = 'America/Los_Angeles';
    await load(base(data => {
      data.zones.push({ id: 'z-la', name: 'Los Angeles', city: 'Los Angeles', state: 'CA', tax_percent: 10.25, time_zone: PACIFIC });
      data.addresses.push({ id: 'a-la', label: 'Studio', line1: '5 Paper Lantern Walk', zone_id: 'z-la' });
      Object.assign(byId(data.restaurants, listed.id), { hours: week([['10:00', '21:00']]) });
      Object.assign(byId(data.restaurants, bare.id), { city: 'Los Angeles', state: 'CA', zones: [{ zone_id: 'z-la', travel_minutes: 10 }], hours: week([['10:00', '21:00']]) });
      Object.assign(byId(data.restaurants, 'r-3'), { hours: null });
    }));
    await store(listed.id);
    const eastern = [await text('[data-status-line]'), await text('[data-hours] summary')];
    await store(bare.id, 'a-la');
    note('zones', same(eastern, [['Open now · closes at 9:00 PM'], ['Opening hours today: 10:00 AM – 9:00 PM']]), same(await text('[data-status-line]'), ['Closed now · opens today at 10:00 AM Pacific Time · you can schedule a delivery for when it is open']), same(await text('[data-hours] summary'), ['Opening hours today: 10:00 AM – 9:00 PM, Pacific Time']));
    await page.locator('[data-hours] summary').click();
    note('zones', same(await page.locator('[data-hours] .metadata-line').evaluateAll(nodes => nodes.map(node => [...node.children].map(part => part.textContent))), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => [day, '10:00 AM – 9:00 PM'])));
    await store('r-3');
    note('no hours', await page.locator('[data-hours]').count() === 0 && !(await page.locator('body').innerText()).includes('Open now'), same(await text('[data-status-line]'), [NO_HOURS]));
    await load(base(data => { byId(data.restaurants, 'r-3').hours = null; }), '2026-11-18T04:00:00-05:00');
    await store('r-3');
    note('no hours', same(await text('[data-status-line]'), [NO_HOURS]), (await text('[data-restaurant-estimate]'))[0].startsWith('45 min'));
    await load(base(data => { Object.assign(byId(data.restaurants, 'r-3'), { hours: null, paused: true, pause_reason: 'Oven repair' }); }));
    await store('r-3');
    note('no hours', same(await text('[data-status-line]'), ['Paused: Oven repair · you can still schedule a delivery for later · its opening hours are not part of the data']));

    await load(base(data => {
      byId(data.restaurants, 'r-3').hours = week([['00:00', '00:00']]);
      byId(data.restaurants, listed.id).hours = { ...week([['00:00', '00:00']]), mon: [['06:00', '07:00']], sun: [['00:00', '16:05']] };
    }));
    await store('r-3');
    note('all day', same(await text('[data-status-line]'), ['Open now · open around the clock']), same(await text('[data-hours] summary'), ['Opening hours today: All day']));
    await store(listed.id);
    await page.locator('[data-hours] summary').click();
    note('all day', same(await text('[data-status-line]'), ['Open now · closes Sunday at 4:05 PM']), same(await page.locator('[data-hours] .metadata-line').evaluateAll(nodes => nodes.map(node => [...node.children].map(part => part.textContent))), [['Mon', '6:00 AM – 7:00 AM'], ...['Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => [day, 'All day']), ['Sun', '12:00 AM – 4:05 PM']]));

    const opener = page.locator('[data-panel=pricing]'), sheet = page.locator('.pick-panel.pricing');
    const charges = async () => Object.fromEntries(await sheet.locator('[data-charge]').evaluateAll(nodes => nodes.map(node => [node.dataset.charge, [node.querySelector('strong').textContent, node.lastChild.textContent.trim()]])));
    const read = async () => { await opener.click(); await sheet.waitFor(); const found = await charges(); await sheet.locator('[data-panel-action=cancel]').click(); return found; };
    await load(base(data => { Object.assign(data, { orders: [], notices: [] }); byId(data.zones, 'z-1').tax_percent = 8.875; byId(data.zones, 'z-4').tax_percent = 7; byId(data.restaurants, listed.id).zones = [{ zone_id: 'z-4', travel_minutes: 10 }]; }));
    await store('r-1');
    const link = await opener.evaluate(node => [node.innerText.trim(), node.getAttribute('aria-haspopup'), node.getAttribute('aria-expanded'), !!node.closest('[data-restaurant-fee]')]);
    await opener.focus();
    await page.keyboard.press('Enter');
    await sheet.waitFor();
    const newYork = await charges(), opened = await sheet.evaluate(node => { const box = node.getBoundingClientRect(), parts = [...node.querySelectorAll('dt, dd, h3')]; return [box.left >= 0 && box.right <= innerWidth && box.top >= document.querySelector('.toolbar').getBoundingClientRect().bottom - 1 && box.bottom <= innerHeight, parts.every(part => part.scrollWidth <= part.clientWidth + 1 && document.elementFromPoint(part.getBoundingClientRect().left + 4, part.getBoundingClientRect().top + 4)?.closest('.pricing') === node), node.contains(document.activeElement), node.getAttribute('role'), node.getAttribute('aria-label')]; });
    await page.keyboard.press('Escape');
    note('pricing', same(link, ['pricing & fees', 'dialog', 'false', true]), same(opened, [true, true, true, 'dialog', 'Pricing and fees']), !await sheet.isVisible() && await page.evaluate(() => document.activeElement.dataset.panel) === 'pricing');
    note('pricing', same(Object.keys(newYork), ['Delivery fee', 'Service fee', 'Estimated tax', 'Small-order fee']), same(Object.values(newYork).map(([charge]) => charge), ['$0.', '17% of the dishes, at least $2.55.', '8.875% of the dishes and the service fee.', 'None.']),
      newYork['Small-order fee'][1] === 'Real store pages say that one may apply but print no amount or threshold, and the saved checkout of a $5.29 cart charges none.' && newYork['Delivery fee'][1] === 'The saved pages of this App’s restaurants print this to a visitor who is not signed in; the store pages and the search results add “first order”.' && newYork['Estimated tax'][1] === 'This is the rate of New York. In a saved checkout the tax fits the two together.', newYork['Service fee'][1] === 'DoorDash’s store pages print this percentage for New York. The minimum is what a saved checkout charged on a $5.29 cart.');
    await store(listed.id, 'a-5');
    const boston = await read();
    note('pricing', same([boston['Service fee'][0], boston['Estimated tax'][0]], ['15% of the dishes, at least $2.55.', '7% of the dishes and the service fee.']) && boston['Estimated tax'][1].startsWith('This is the rate of Boston.') && boston['Service fee'][1] === 'DoorDash’s store pages print this percentage for Boston. The minimum is what a saved checkout charged on a $5.29 cart.');
    const cart = async (item, quantity, address) => {
      const added = await agent('cart.add_item', { item_id: item, option_ids: [], quantity, expected_version: await t.version(), request_id: 'web-store-cart-' + (seeds += 1) });
      const quote = await agent('checkout.preview', { address_id: address, card_id: 'c-1', when: { mode: 'asap' }, tip_cents: 0 });
      return [added.status, quote.subtotal_cents, quote.fees.service_cents, quote.fees.delivery_cents, quote.tax_cents];
    };
    const [state, subtotal, service, delivery, tax] = await cart('mi-' + listed.id.slice(2) + '-1', 10, 'a-5');
    note('pricing', state === 'committed' && subtotal * 15 / 100 > 255 && service === Math.round(subtotal * 15 / 100) && delivery === 0 && tax === Math.round((subtotal + service) * 7 / 100));
    await load(base(data => { Object.assign(data, { orders: [], notices: [] }); delete byId(data.zones, 'z-4').service_fee_percent; byId(data.restaurants, listed.id).zones = [{ zone_id: 'z-4', travel_minutes: 10 }]; }));
    await store(listed.id, 'a-5');
    note('pricing', same((await read())['Service fee'], ['15% of the dishes, at least $2.55.', 'No current store page of Boston was found, so the App uses the percentage of the other cities outside New York. The minimum is what a saved checkout charged on a $5.29 cart.']));
    await load(base(data => { Object.assign(data, { orders: [], notices: [] }); byId(data.restaurants, 'r-1').delivery_fee_cents = 149; }), '2026-09-19T05:59:00-04:00');
    await store('r-1');
    const before = await read();
    await t.advance(RATE_CHANGE);
    await refresh.click();
    await t.settled();
    note('pricing', before['Service fee'][0] === '15% of the dishes, at least $2.55.' && (await read())['Service fee'][0] === '17% of the dishes, at least $2.55.', same(before['Delivery fee'], ['$1.49.', 'The loaded data set this fee.']));

    const second = listed.popular[1], secondId = 'mi-' + listed.id.slice(2) + '-2', marked = fixture.dishes.filter(d => d.restaurant_id === 'r-3' && d.price_with_plus && d.listed !== false), plainOne = fixture.dishes.find(d => d.restaurant_id === 'r-3' && !d.price_with_plus && d.listed !== false && d.available !== false && !d.option_groups);
    const PLUS = 'DoorDash prints this as the price before options and gives no price for them. Plateway charges the printed amount.', isMarked = d => [d.id, money(d.price_cents) + '+'];
    const withPlus = () => page.locator('[data-list=menu] [data-item-id]').evaluateAll(nodes => nodes.filter(node => node.checkVisibility()).map(node => [node.dataset.itemId, node.querySelector('.dish-price').textContent]).filter(([, price]) => price.includes('+')));
    const inWindow = async id => { await page.locator('[data-list=menu] [data-item-id=' + id + ']').click(); await page.locator('.window[open] [data-dish=' + id + ']').waitFor(); await t.settled(); return [await text('.window [data-price]'), await text('.window [data-price-note]'), await text('.window [data-action=add-to-cart]')]; };
    await load(base(data => { Object.assign(data, { orders: [], notices: [] }); byId(data.restaurants, listed.id).popular[1] = [...second, '+']; }));
    await store(listed.id);
    note('plus', same(await withPlus(), [[secondId, money(second[1]) + '+']]), same(await inWindow(secondId), [[money(second[1]) + '+ each'], [PLUS], ['Add to cart · ' + money(second[1])]]));
    await cross.click();
    await store('r-3');
    note('plus', marked.length === 1, same(await withPlus(), marked.map(isMarked)));
    await page.locator('[data-field=menu-search]').fill('club');
    await frames();
    note('plus', same(await withPlus(), marked.map(isMarked)) && (await text('[data-list=menu] [data-item-id]')).length > marked.length);
    await page.locator('[data-action=clear-menu-search]').click();
    note('plus', same(await inWindow(plainOne.id), [[money(plainOne.price_cents) + ' each'], [], ['Add to cart · ' + money(plainOne.price_cents)]]));
    await cross.click();
    note('plus', same(await inWindow(marked[0].id), [[money(marked[0].price_cents) + '+ each'], [PLUS], ['Add to cart · ' + money(marked[0].price_cents)]]));
    await page.locator('.window [data-action=add-to-cart]').click();
    await t.settled();
    await page.locator('[data-action=open-cart]').click();
    await page.locator('.window[open] .record.line').first().waitFor();
    await t.settled();
    const line = (await text('.window .record.line')).join(' | ');
    note('plus', line.includes(marked[0].name) && line.includes(money(marked[0].price_cents)) && !line.includes(money(marked[0].price_cents) + '+'));
    await cross.click();

    await load();
    await go('#/restaurants');
    fetched.length = 0;
    await serve(PICTURED);
    const [one, two, three] = PICTURED, bareCard = LISTED[3];
    await page.waitForFunction(ids => ids.every(id => document.querySelector('[data-restaurant-id=' + id + '] img')?.dataset.photoReady === 'true'), PICTURED.map(photo => photo.restaurant_id));
    const pictures = await page.locator('[data-list=restaurants] [data-restaurant-id]').evaluateAll(nodes => nodes.map(node => [node.dataset.restaurantId, node.querySelector('img')?.dataset.photoId ?? node.querySelector('.card-art')?.dataset.noPhoto ?? null]));
    note('card photo', same(pictures.filter(([id]) => PICTURED.some(photo => photo.restaurant_id === id)), PICTURED.map(photo => [photo.restaurant_id, 'dish:' + photo.id])), same(pictures.find(([id]) => id === bareCard.id), [bareCard.id, bareCard.cuisines[0]]), pictures.find(([id]) => id === 'r-1')[1] === 'restaurant:r-1');
    note('card photo', same((await t.photos()).filter(({ url }) => url.startsWith('blob:')).map(({ id, decoded, file, cell }) => [id, decoded, file, cell]), PICTURED.map(photo => ['dish:' + photo.id, true, photo.file, photo.cell])));
    for (const photo of [one, three]) {
      await store(photo.restaurant_id);
      const seen = await page.locator('main img').evaluateAll(nodes => nodes.map(node => [node.dataset.photoId, node.closest('[data-item-id]')?.dataset.itemId ?? null, node.src.split(':')[0]]));
      note('card photo', same(seen, [['dish:' + photo.id, photo.id, 'blob']]) && await page.locator('.hero').count() === 0);
    }
    note('card photo', fetched.filter(name => name.startsWith('/list-')).join() === '/' + STRIP && !fetched.some(name => name === '/' + one.restaurant_id + '.jpg'));
    await load(base(data => { byId(data.restaurants, two.restaurant_id).popular[1][0] = 'Another Dish'; byId(data.restaurants, one.restaurant_id).name = 'Another Restaurant'; }));
    await go('#/restaurants');
    const changed = Object.fromEntries(await page.locator('[data-list=restaurants] [data-restaurant-id]').evaluateAll(nodes => nodes.map(node => [node.dataset.restaurantId, node.querySelector('img')?.dataset.photoId ?? null])));
    await store(two.restaurant_id);
    note('card photo', changed[one.restaurant_id] === null && changed[three.restaurant_id] === 'dish:' + three.id, await page.locator('[data-item-id="' + two.id + '"] img').count() === 0);

    await load();
    await store(one.restaurant_id);
    await page.locator('[data-item-id="' + one.id + '"]').click();
    await page.locator('.window[open] [data-action=photo-source]').waitFor();
    await t.settled();
    const creditLine = () => page.locator('.window [data-photo-credit]').evaluate(node => { const image = node.previousElementSibling, box = node.getBoundingClientRect(); return [node.textContent, [...node.querySelectorAll('a')].map(link => [link.textContent, link.href, link.target, link.rel]), image.localName, box.top >= image.getBoundingClientRect().bottom - 1 && box.height < 24 && node.scrollWidth <= node.clientWidth]; });
    note('credit line', same(await creditLine(), ['Photo: Example Photographer, CC BY-SA 4.0', [['Example Photographer, CC BY-SA 4.0', BY_SA.page_url, '_blank', 'noreferrer']], 'img', true]));
    await cross.click();
    await page.locator('[data-item-id="mi-' + one.restaurant_id.slice(2) + '-4"]').click();
    await page.locator('.window[open] [data-dish]').waitFor();
    await t.settled();
    note('credit line', await page.locator('.window [data-photo-credit]').count() === 0);
    await cross.click();
    await store(three.restaurant_id);
    await page.locator('[data-item-id="' + three.id + '"]').click();
    await page.locator('.window[open] [data-action=photo-source]').waitFor();
    await t.settled();
    note('credit line', same(await creditLine(), ['Photo: Example Photographer, CC BY-SA 4.0', [['Example Photographer', AUTHOR, '_blank', 'noreferrer'], ['CC BY-SA 4.0', BY_SA.page_url, '_blank', 'noreferrer']], 'img', true]));
    await cross.click();

    await go('#/account');
    await page.locator('[data-action=photo-credits]').click();
    await page.locator('[data-credit]').first().waitFor();
    await t.settled();
    const rows = await page.locator('[data-credits]').evaluateAll(nodes => nodes.map(node => [node.dataset.credits, node.querySelector('h3').textContent, [...node.querySelectorAll('[data-credit]')].map(item => [item.dataset.credit, item.textContent, [...item.querySelectorAll('a')].map(link => link.href)])]));
    const everything = [...OWN, ...PICTURED], wanted = base().restaurants.map(r => [r.id, r.name, everything.filter(photo => photo.kind === 'restaurant' ? photo.id === r.id : photo.restaurant_id === r.id)]).filter(([, , own]) => own.length);
    const wordOf = photo => (photo.kind === 'restaurant' ? 'Top of the page' : photo.name) + ': ' + photo.author + (photo.credit ? ' (' + photo.credit + ')' : '') + ', ' + labelOf(photo);
    note('credits', await page.evaluate(() => location.hash) === '#/credits', same(rows.map(([id, name, list]) => [id, name, [...list].sort()]), wanted.map(([id, name, own]) => [id, name, own.map(photo => [photo.id, wordOf(photo), [photo.author_url, photo.page_url].filter(Boolean).map(link => new URL(link).href)]).sort()])));
    note('credits', (await text('[data-licences]'))[0].endsWith('The changed CC BY-SA photos are offered under the same licence as their originals.'), same(await page.locator('[data-licences] a').evaluateAll(nodes => nodes.map(node => node.href)), [...new Set(everything.map(photo => photo.license_url).filter(Boolean))]), await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('[data-credit]')].every(node => node.scrollWidth <= node.clientWidth + 1)));
    await page.reload();
    await page.locator('[data-credit]').first().waitFor();
    note('credits', await page.locator('[data-credits]').count() === rows.length);
    await serve(null);
    await page.locator('[data-credit]').first().waitFor();
    note('credits', await page.locator('[data-credit]').count() === photos.length);
    await page.route('**/CREDITS.json', route => route.abort('failed'));
    t.allowConsole(/net::ERR_FAILED/);
    await page.reload();
    await page.locator('[data-list=credits] .form-error').waitFor();
    const failed = await text('[data-list=credits]');
    await page.unroute('**/CREDITS.json');
    await refresh.click();
    await page.locator('[data-credit]').first().waitFor();
    note('credits', same(failed, ['The photo credits could not be loaded. Press Refresh to try again.']), await page.locator('[data-credit]').count() === photos.length);
    await go('#/restaurants');
  }

  for (const [key, total, name] of [
    ['counts', 8, 'The number of ratings is rounded as on DoorDash’s cards, on the card and on the store page: below 10 exact, then 10+, 90+, 100+, 900+, 1k+ and 12k+'],
    ['listed', 22, 'A restaurant without a whole menu shows its dishes with their prices, says in one line where they come from, says that its hours are not part of the data and that the App takes orders for it at any time, and shows no hours, description, wide photo, or a price level that is not published; the allergen line stands only where the menu has allergen notes'],
    ['labels', 4, 'The card and the store page print the words of the DoorDash card where they differ from the cuisines, and otherwise the cuisines, each with a capital letter'],
    ['zones', 8, 'A restaurant in another time zone is open and closed by its own clock, and its hours, also those of the week, name its time zone; one in the account’s time zone doesn’t'],
    ['no hours', 10, 'A restaurant without listed hours never says Open now: it says that its hours are not part of the data and that the App takes orders for it at any time, has no week to open, takes orders also at four in the morning, and says when it is paused'],
    ['all day', 8, 'A day without an end is printed as All day; a restaurant that is open for more than a day still names the day on which it closes, and one without a closing time says so'],
    ['pricing', 24, '“pricing & fees” in the delivery box opens a small panel by mouse and keyboard, inside the window, with the delivery fee, the service-fee rate of the address’s city, whether a store page of that city prints it, and its minimum, the tax rate of the city and the missing small-order fee, each with where it comes from; the App charges by these rates, also after the date of the new service fee'],
    ['plus', 16, 'A price that DoorDash prints with a plus has it on the dish’s card in the menu, among the results of the menu’s search and in the dish window, where one line says what it means and that Plateway charges the printed amount; no other dish has a plus, and the button and the cart name the amount charged without one'],
    ['card photo', 18, 'A listed restaurant’s card shows the photo of its dish, cut out of the one strip that holds it, which is fetched once, and that dish’s card in its menu shows the same; there is no wide photo; another name of the restaurant or the dish shows none, and a restaurant without a photo keeps its drawing'],
    ['credit line', 6, 'In the dish window, one line under the photo names its author and licence and links to its source and, where the record has one, to the author’s page; a dish without a photo has no such line'],
    ['credits', 18, 'The page “Photo credits”, opened from Account, lists every photo by restaurant with author, author’s page, licence and source, names the licences and what CC BY-SA asks for, stays after a reload, and says when it cannot be loaded until Refresh loads it']
  ]) check(name, results[key]?.length === total && results[key].every(Boolean));
}

module.exports = { id: 'store', steps, seed: light };
