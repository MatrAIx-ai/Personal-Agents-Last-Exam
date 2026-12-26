'use strict';
const { manySeed } = require('../seeds.cjs');
const { delivered, policies, isRecorded, cardPhoto, same, byId, ratingText, levelText, labelText, titled, chipsOf, feeText, saved, problem, working, SIZES, shared, pick, refreshOf } = require('./shared.cjs');

const SEARCH = 'plateway.restaurants.search', SHOP = 'plateway.restaurants.get', ADD = 'plateway.cart.add_item';
const SEED = manySeed({ restaurants: 600, dishes: 0, cities: 4, popular: 2 }), CITIES = ['New York', 'Brooklyn', 'Boston', 'Philadelphia'];
const HOME = byId(SEED.addresses, 'a-1'), HOME_CITY = byId(SEED.zones, HOME.zone_id).city;
const inCity = city => SEED.restaurants.filter(r => r.city === city);
const RARE = 'peruvian', JUST = 'ramen', WORDS = ['Halal', 'Casual Dining'];
for (const [cuisine, from, to] of [[RARE, 60, 64], [JUST, 70, 75]]) for (const r of inCity(HOME_CITY).slice(from, to)) r.cuisines.push(cuisine);
inCity(HOME_CITY)[1].labels = WORDS;
const minutes = r => r.prep_minutes + r.zones[0].travel_minutes;
const takes = r => !r.hours || r.hours.wed.some(([from, to]) => from <= '12:00' && '12:00' < to);
const opened = r => !!r.hours && takes(r);
const count = n => n.toLocaleString('en-US');
const plural = (n, word) => count(n) + ' ' + word + (n === 1 ? '' : 's');
const cardOf = (r, near = true) => [r.id, r.name, [ratingText(r), levelText(r), takes(r) ? near ? minutes(r) + ' min' : '' : 'Closed now'].filter(Boolean).join(' · '), feeText(r), labelText(r)];
const average = r => r.rating ? r.rating.average : -1, given = r => r.rating ? r.rating.count : -1, byName = (a, b) => a.name < b.name ? -1 : 1;
const byRating = (a, b) => average(b) - average(a) || given(b) - given(a) || byName(a, b), byTime = (a, b) => takes(b) - takes(a) || minutes(a) - minutes(b) || byName(a, b);

async function steps(t) {
  const { page, check } = t, { frames, size, heard } = await shared(t);
  const refresh = refreshOf(page), search = page.locator('.toolbar input[type=search]'), more = page.locator('[data-action=show-more]'), reset = page.locator('[data-action=reset-list]');
  const results = {};
  let seeds = 0;
  const note = (name, ...values) => { (results[name] ??= []).push(...values); };
  const agent = (name, args) => t.host.client.call(name, args);
  const load = async (data = SEED) => { await t.loadSeed({ data, policies, request_id: 'web-places-' + (seeds += 1) }); await refresh.click(); await t.settled(); };
  const nav = async name => { await page.locator('nav').getByRole('button', { name, exact: true }).click(); await t.settled(); };
  const press = async control => { await control.click(); await t.settled(); };
  const cards = (list = 'restaurants') => page.locator('[data-list=' + list + '] [data-restaurant-id]').evaluateAll(nodes => nodes.map(node => [node.dataset.restaurantId, ...[...node.querySelectorAll('.record-title, .card-line')].map(part => part.textContent)]));
  const shows = async (wanted, near = true) => same(await cards(), wanted.slice(0, 20).map(r => cardOf(r, near)));
  const head = () => page.evaluate(() => [document.querySelector('main [data-page-heading]').textContent, document.querySelector('main [data-delivery-note]')?.textContent ?? null, document.querySelector('main [data-shown]')?.textContent ?? null, document.querySelector('[data-action=show-more]')?.checkVisibility() ?? false, document.querySelector('[data-action=reset-list]')?.checkVisibility() ?? false]);
  const says = async (found, near, place = 'that deliver to Home') => same(await head(), [plural(found, 'result'), count(found) + ' of the ' + count(near) + ' restaurants ' + place + '.', found > 20 ? 'Showing 20 of ' + count(found) + '.' : null, found > 20, true]);
  const asked = () => t.sent(SEARCH).at(-1).arguments;
  const query = () => page.evaluate(() => location.hash);
  const panel = async (name, value, end = 'apply') => {
    await page.locator('[data-panel=' + name + ']').click();
    if (value) await page.locator('.pick-panel:not([hidden]) [data-choice][value="' + value + '"]').check();
    await press(page.locator('.pick-panel:not([hidden]) [data-panel-action=' + end + ']'));
  };
  const open = async id => { await press(page.locator('[data-list=restaurants] [data-restaurant-id=' + id + ']')); await page.locator('article[data-restaurant=' + id + ']').waitFor(); await t.settled(); };
  const near = inCity(HOME_CITY), at = { address_id: 'a-1' };

  await t.instrument();
  await t.open('[data-restaurant-id]');
  for (const [width, height] of SIZES) {
    await size(width, height);
    await nav('Restaurants');
    await load();
    const [first, last] = [near[0], near[45]];
    note('first page', await shows(near), same(await head(), ['Restaurants', plural(near.length, 'restaurant') + ' deliver to Home.', 'Showing 20 of ' + near.length + '.', true, false]), near.some(r => !takes(r)) && near.some(r => !r.rating) && near.some(r => !r.price_level), same((await cards())[1].at(-1), WORDS.join(', ')) && same((await cards())[0].at(-1), near[0].cuisines.map(titled).join(', ')));
    note('first page', await page.locator('[data-list=restaurants]').evaluate((list, wide) => {
      const boxes = [...list.children].map(node => node.getBoundingClientRect()), columns = new Set(boxes.map(box => Math.round(box.left))).size, art = [...list.children].map(node => node.querySelector('.card-art')?.getBoundingClientRect());
      return (wide ? columns >= 3 && columns <= 5 : columns === 1) && art.every((box, i) => box && Math.abs(box.width - boxes[i].width) < 1 && box.width / box.height > 1.4 && box.width / box.height < 2.2 && list.children[i].querySelector('.card-art svg').checkVisibility()) && document.documentElement.scrollWidth <= innerWidth;
    }, width > 760));

    const sizes = [];
    for (let i = 0; i < 10 && await more.count(); i += 1) {
      const before = (await cards()).length;
      await more.focus();
      const y = await page.evaluate(() => scrollY);
      await page.keyboard.press('Enter');
      await t.settled();
      const now = await cards(), focus = await page.evaluate(() => { const node = document.activeElement; return [node.dataset.action ?? node.dataset.restaurantId ?? node.localName, node.getBoundingClientRect().top >= 0 && node.getBoundingClientRect().bottom <= innerHeight]; });
      sizes.push([now.length, same(now, near.slice(0, before + 20).map(r => cardOf(r))), focus, Math.abs(await page.evaluate(() => scrollY) - y) < height]);
    }
    note('show more', same(sizes.map(([n]) => n), [40, 60, 80, 100, 120, 140, 150]), sizes.every(([, right]) => right), same(sizes.map(([, , focus]) => focus), sizes.map((_, i) => [near[20 * (i + 1)].id, true])), sizes.every(([, , , still]) => still), await more.count() === 0 && await page.locator('[data-shown]').count() === 0);
    note('show more', same(asked(), { ...at, limit: 60, offset: 100 }), new Set((await cards()).map(([id]) => id)).size === near.length);

    await press(page.locator('[data-fastest]'));
    await press(reset);
    await press(more);
    await press(more);
    const listed = await query();
    await page.locator('[data-restaurant-id=' + last.id + ']').evaluate(node => { scrollTo(0, 0); scrollBy(0, node.getBoundingClientRect().top - 200); });
    const y = await page.evaluate(() => scrollY), before = await cards();
    await open(last.id);
    await page.goBack();
    await page.locator('[data-list=restaurants]').waitFor();
    await t.settled();
    await frames();
    note('back', listed === '#/restaurants?shown=60' && before.length === 60, same(await cards(), before) && await query() === listed, Math.abs(await page.evaluate(() => scrollY) - y) <= 2, await page.evaluate(() => document.activeElement.dataset.restaurantId) === last.id);
    await page.reload();
    await page.locator('[data-list=restaurants]').waitFor();
    await t.settled();
    note('back', same(await cards(), before) && await query() === listed);
    await press(page.locator('[data-fastest]'));
    note('back', (await cards()).length === 20 && await query() === '#/restaurants?fastest=1');
    await press(reset);

    const facets = (await agent(SEARCH, { ...at, facets: true, limit: 1 })).facets, tally = new Map();
    for (const r of near) for (const cuisine of r.cuisines) tally.set(cuisine, (tally.get(cuisine) ?? 0) + 1);
    const chips = await page.locator('[data-cuisine]').evaluateAll(nodes => nodes.map(node => [node.dataset.cuisine, node.textContent, node.getAttribute('aria-pressed')])), ordered = [...tally].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([cuisine]) => cuisine);
    const offered = ordered.filter(cuisine => tally.get(cuisine) >= 5), few = near.filter(r => r.cuisines.includes(RARE));
    note('chips', offered.length === ordered.length - 1 && offered.includes(JUST) && !offered.includes(RARE) && same(chips, [['', 'All cuisines', 'true'], ...offered.map(cuisine => [cuisine, titled(cuisine), 'false'])]), same(facets.cuisines.map(({ cuisine, count: n }) => [cuisine, n]), ordered.map(cuisine => [cuisine, tally.get(cuisine)])));
    await page.evaluate(cuisine => { location.hash = '#/restaurants?cuisine=' + cuisine; }, RARE);
    await t.settled();
    note('chips', few.length === 4 && await shows(few) && await says(few.length, near.length), same(await page.locator('[data-cuisine][aria-pressed=true]').evaluateAll(nodes => nodes.map(node => node.textContent)), [titled(RARE)]));
    await press(page.locator('[data-cuisine="' + RARE + '"]'));
    note('chips', await shows(near) && await page.locator('[data-cuisine="' + RARE + '"]').count() === 0);
    const row = page.locator('.cuisine-chips'), arrow = name => page.locator('[data-chip-step=' + name + ']'), arrows = async () => [await arrow('earlier').isVisible(), await arrow('later').isVisible()];
    const left = () => row.evaluate(node => new Promise(done => { let seen = node.scrollLeft; const again = () => setTimeout(() => { if (node.scrollLeft === seen) done(seen); else { seen = node.scrollLeft; again(); } }, 120); again(); }));
    const sound = () => page.locator('[data-chip-step]').evaluateAll(nodes => nodes.length === 2 && nodes.every(node => node.tabIndex === -1 && node.getAttribute('aria-label') && (!node.checkVisibility() || node.getBoundingClientRect().height >= 40)));
    const atStart = await arrows();
    if (width > 760) {
      await arrow('later').click();
      const moved = await left(), middle = await arrows(), large = await sound();
      for (let i = 0; i < 6 && await arrow('later').isVisible(); i += 1) { await arrow('later').click(); await left(); }
      const end = [await arrows(), await row.evaluate(node => node.scrollLeft + node.clientWidth >= node.scrollWidth - 1)];
      for (let i = 0; i < 8 && await arrow('earlier').isVisible(); i += 1) { await arrow('earlier').click(); await left(); }
      note('arrows', same(atStart, [false, true]), moved > 100 && middle[0], same(end, [[true, false], true]), same(await arrows(), [false, true]) && await left() === 0, large && await sound());
      const covered = [];
      for (const cuisine of offered) {
        await page.evaluate(name => { location.hash = '#/restaurants?cuisine=' + name; }, cuisine);
        await t.settled();
        if (!await page.locator('[data-cuisine="' + cuisine + '"][aria-pressed=true]').evaluate(node => { const box = node.getBoundingClientRect(); return [2, box.width - 2].every(x => node.contains(document.elementFromPoint(box.left + x, box.top + box.height / 2))); })) covered.push(cuisine);
      }
      note('arrows', same(covered, []));
      await press(page.locator('[data-cuisine=""]'));
      await refresh.click();
      await t.settled();
    } else note('arrows', same(atStart, [false, false]), await row.evaluate(node => { node.scrollLeft = 200; return node.scrollLeft > 100; }));

    const visit = async hash => { await page.evaluate(to => { location.hash = to; }, hash); await t.settled(); };
    const stops = async () => { await page.locator('[data-panel=price]').click(); return page.locator('.pick-panel:not([hidden]) [data-choice=price]').evaluateAll(nodes => nodes.map(node => [node.parentElement.innerText.replace(/\s+/g, ' ').trim(), node.disabled, node.checked, node === document.activeElement])); };
    const chosen = () => page.locator('.pick-panel:not([hidden]) [data-choice=price]:checked').evaluateAll(nodes => nodes.map(node => node.value));
    await visit('#/restaurants?cuisine=' + RARE);
    const sparse = await stops(), box = await page.locator('.pick-panel:not([hidden]) .stop').last().boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    note('filters', same(sparse, [['$ 1', false, false, true], ['$$ 1', false, false, false], ['$$$ 1', false, false, false], ['$$$$ 0', true, false, false]]), same(await chosen(), []));
    await page.locator('.pick-panel:not([hidden]) [data-choice=price][value="1"]').focus();
    await page.keyboard.press('ArrowLeft');
    const reached = await chosen();
    await press(page.locator('.pick-panel:not([hidden]) [data-panel-action=apply]'));
    note('filters', same(reached, ['3']), await shows(few.filter(r => r.price_level === 3)) && await query() === '#/restaurants?cuisine=' + RARE + '&price=3');
    await visit('#/restaurants?cuisine=' + RARE + '&price=4');
    const linked = await stops(), none = await page.locator('[data-list=restaurants] .empty h3').allTextContents();
    await press(page.locator('.pick-panel:not([hidden]) [data-panel-action=reset]'));
    note('filters', same(linked, [['$ 1', false, false, false], ['$$ 1', false, false, false], ['$$$ 1', false, false, false], ['$$$$ 0', false, true, true]]) && same(none, ['No restaurants found']), await shows(few));
    await visit('#/restaurants?cuisine=thai&rating=4.5');
    const single = await stops();
    await page.keyboard.press('Escape');
    await visit('#/restaurants?q=zzqxkv');
    const all = await stops(), on = await page.evaluate(() => document.activeElement.dataset.panelAction ?? null);
    await page.keyboard.press('Escape');
    note('filters', same(single, [['$ 0', true, false, false], ['$$ 0', true, false, false], ['$$$ 2', false, false, true], ['$$$$ 0', true, false, false]]), all.every(([text, off]) => / 0$/.test(text) && off) && on === 'cancel' && await page.locator('.pick-panel:not([hidden])').count() === 0);
    await press(reset);

    const kind = offered[2], cooks = near.filter(r => r.cuisines.includes(kind));
    await press(page.locator('[data-cuisine="' + kind + '"]'));
    note('filters', await shows(cooks) && await says(cooks.length, near.length), same(asked(), { ...at, cuisine: kind, facets: true, limit: 20 }), await page.locator('[data-cuisine="' + kind + '"]').getAttribute('aria-pressed') === 'true');
    await page.locator('[data-panel=price]').click();
    const levels = await page.locator('.pick-panel:not([hidden]) .stop').evaluateAll(nodes => nodes.map(node => node.innerText.replace(/\s+/g, ' ').trim())), focused = await page.evaluate(() => document.activeElement.matches('[data-choice=price]'));
    await page.keyboard.press('Escape');
    note('filters', same(levels, [1, 2, 3, 4].map(level => '$'.repeat(level) + ' ' + cooks.filter(r => r.price_level === level).length)) && focused, await page.locator('.pick-panel:not([hidden])').count() === 0 && await page.evaluate(() => document.activeElement.dataset.panel) === 'price');
    await press(page.locator('[data-cuisine=""]'));
    await panel('price', '2');
    const middling = near.filter(r => r.price_level === 2);
    note('filters', await shows(middling) && await says(middling.length, near.length), same(asked(), { ...at, price_level: 2, facets: true, limit: 20 }), (await page.locator('[data-panel=price]').innerText()).trim() === '$$');
    await panel('rating', '4.7');
    const good = middling.filter(r => average(r) >= 4.7);
    note('filters', good.length > 0 && await shows(good) && await says(good.length, near.length), same(asked(), { ...at, price_level: 2, min_rating: 4.7, facets: true, limit: 20 }), (await page.locator('[data-panel=rating]').innerText()).trim() === 'Over 4.7');
    await panel('price', null, 'reset');
    const liked = near.filter(r => average(r) >= 4.7), quick = liked.filter(r => minutes(r) <= 30);
    note('filters', await shows(liked) && await says(liked.length, near.length));
    await press(page.locator('[data-fastest]'));
    note('filters', quick.length > 0 && await shows(quick) && await says(quick.length, near.length), same(asked(), { ...at, min_rating: 4.7, max_minutes: 30, facets: true, limit: 20 }));
    await press(page.locator('[data-open-now]'));
    const taking = quick.filter(opened), remark = () => page.locator('[data-open-note]').allTextContents();
    note('filters', taking.length > 0 && taking.length < quick.filter(takes).length && await shows(taking) && await says(taking.length, near.length), same(asked(), { ...at, min_rating: 4.7, max_minutes: 30, open_now: true, facets: true, limit: 20 }));
    await pick(page.locator('[data-field=sort]'), 'rating');
    await t.settled();
    note('filters', same(await remark(), ['Restaurants without listed hours are left out.']), await shows([...taking].sort(byRating)), await query() === '#/restaurants?open=1&rating=4.7&fastest=1&sort=rating');
    await press(reset);
    note('reset', same(await remark(), []) && await shows(near) && await query() === '#/restaurants' && await reset.count() === 0, await page.locator('[data-panel=rating]').innerText().then(text => text.trim() === 'Over 4.5') && await page.locator('[data-open-now]').getAttribute('aria-pressed') === 'false');
    for (const [sort, order] of [['rating', byRating], ['fastest', byTime]]) {
      await pick(page.locator('[data-field=sort]'), sort);
      await t.settled();
      note('sort', await shows([...near].sort(order)), same(asked(), { ...at, sort, facets: true, limit: 20 }), same((await head())[0], 'Restaurants'));
    }
    await pick(page.locator('[data-field=sort]'), 'recommended');
    await t.settled();

    const plate = near[33].popular[1][0], finds = text => near.filter(r => [r.name, ...r.cuisines, ...(r.labels ?? []), ...r.popular.map(([name]) => name)].some(name => name.toLowerCase().includes(text.toLowerCase())));
    for (const text of ['kitchen', plate, 'chicken bowl', 'pizza', 'halal']) {
      await search.fill(text);
      await t.settled();
      const found = finds(text);
      note('search', found.length > 0 && await shows(found) && await says(found.length, near.length), same(asked(), { ...at, text, facets: true, limit: 20 }));
    }
    await search.fill('no such dish');
    await t.settled();
    const nothing = await page.evaluate(() => [document.querySelector('main [data-page-heading]').textContent, document.querySelectorAll('[data-list=restaurants] [data-restaurant-id]').length, document.querySelector('[data-list=restaurants] .empty')?.innerText.replace(/\s+/g, ' ')]);
    note('search', same(nothing, ['Restaurants', 0, 'No restaurants found Try a different search or fewer filters, or choose one of the restaurants below.']), same((await cards('other-restaurants')), near.slice(0, 20).map(r => cardOf(r))));
    await press(reset);
    note('search', await search.inputValue() === '' && await shows(near));

    const cities = await page.locator('[data-list=cities] [data-city]').evaluateAll(nodes => nodes.map(node => [node.dataset.city, [...node.children].map(part => part.textContent), node.getAttribute('aria-current')]));
    note('cities', same(cities, [...CITIES].sort().map(city => [city, [city + ', ' + inCity(city)[0].state, plural(inCity(city).length, 'restaurant')], null])), await page.locator('section[aria-labelledby=browse-cities] h3').innerText() === 'Browse by city');
    await page.locator('[data-city=Boston]').scrollIntoViewIfNeeded();
    await press(page.locator('[data-city=Boston]'));
    const away = inCity('Boston');
    note('cities', await shows(away, false), same(await head(), ['Restaurants in Boston', plural(away.length, 'restaurant') + ' in Boston, MA.', 'Showing 20 of ' + away.length + '.', true, false]), same(asked(), { city: 'Boston', facets: true, limit: 20 }) && await query() === '#/restaurants?city=Boston', await page.evaluate(() => document.activeElement.matches('[data-page-heading]') && document.activeElement.getBoundingClientRect().top >= document.querySelector('.toolbar').getBoundingClientRect().bottom), await page.locator('[data-city=Boston]').getAttribute('aria-current') === 'true');
    await search.fill('grill');
    await t.settled();
    const grills = away.filter(r => /grill/i.test(r.name));
    note('cities', await shows(grills, false) && await says(grills.length, away.length, 'in Boston, MA'), same(asked(), { city: 'Boston', text: 'grill', facets: true, limit: 20 }));
    await page.reload();
    await page.locator('[data-list=restaurants]').waitFor();
    await t.settled();
    note('cities', await shows(grills, false) && await search.inputValue() === 'grill');
    await press(reset);
    note('cities', await shows(away, false) && await query() === '#/restaurants?city=Boston');
    const far = away.find(takes);
    await open(far.id);
    note('elsewhere', (await page.locator('.store .tiles').innerText()).replace(/\s+/g, ' ').trim() === 'Doesn’t deliver to Home ' + HOME.line1 + ', New York', await page.locator('[data-store-address]').innerText() === far.street + ', Boston, MA');
    await press(page.locator('[data-item-id="mi-' + far.id.slice(2) + '-1"]'));
    await page.locator('.window[open] [data-action=add-to-cart]').click();
    await page.locator('[data-flash]').waitFor();
    await t.settled();
    await press(page.locator('[data-action=open-cart]'));
    await press(page.locator('[data-action=go-to-checkout]'));
    const refused = await heard(() => page.locator('[data-action=preview]').click().then(() => page.locator('[data-code=outside_delivery_area]').waitFor()));
    note('elsewhere', same(refused, [working('page'), problem(far.name + ' does not deliver to Home.', 'page'), saved('page')]), await page.locator('[data-action=place-order]').count() === 0);
    await press(page.locator('.toolbar [data-action=go-back]'));
    await press(page.locator('[data-action=all-restaurants]'));
    note('cities', await query() === '#/restaurants?city=Boston' && await shows(away, false) && await page.evaluate(() => document.activeElement.dataset.restaurantId) === far.id);
    await press(page.locator('[data-action=leave-city]'));
    note('cities', await query() === '#/restaurants' && await shows(near) && same((await head()).slice(0, 2), ['Restaurants', plural(near.length, 'restaurant') + ' deliver to Home.']));

    await load();
    const searches = t.sent(SEARCH).length, details = t.sent(SHOP).length;
    await open(first.id);
    await press(page.locator('[data-action=all-restaurants]'));
    await open(first.id);
    await press(page.locator('[data-action=all-restaurants]'));
    const again = [t.sent(SEARCH).length - searches, t.sent(SHOP).length - details];
    await press(page.locator('[data-fastest]'));
    await press(page.locator('[data-fastest]'));
    const toggled = t.sent(SEARCH).length - searches;
    await agent(ADD, { item_id: 'mi-' + first.id.slice(2) + '-1', option_ids: [], quantity: 1, expected_version: await t.version(), request_id: 'web-places-other-' + (seeds += 1) });
    await t.event({ event_id: 'web-places-paused-' + width, at: '2026-11-18T12:0' + (width === 1280 ? 1 : 2) + ':00-05:00', operation: 'restaurant.status_changed', payload: { restaurant_id: first.id, status: 'paused', reason: 'Oven repair' } });
    const stale = await cards();
    await refresh.click();
    await t.settled();
    const fresh = await cards();
    note('kept', same(again, [0, 1]), toggled === 1, same(stale[0], cardOf(first)) && fresh[0][2] === [ratingText(first), levelText(first), 'Paused — Oven repair'].filter(Boolean).join(' · ') && same(fresh.slice(1), stale.slice(1)), await page.locator('[data-action=open-cart]').getAttribute('aria-label') === 'Cart (1)', t.sent(SEARCH).length - searches === toggled + 1);
  }

  const own = byId(delivered.addresses, 'a-1'), around = delivered.restaurants.filter(r => r.zones.some(z => z.zone_id === own.zone_id)), shops = new Map();
  for (const r of delivered.restaurants) shops.set(r.city + ', ' + r.state, (shops.get(r.city + ', ' + r.state) ?? 0) + 1);
  for (const [width, height] of SIZES) {
    await size(width, height);
    await load(delivered);
    await nav('Restaurants');
    const ids = async () => (await cards()).map(([id]) => id), ready = () => page.waitForFunction(() => !document.querySelector('img[data-photo-id]:not([data-photo-ready])'));
    note('delivered', around.length > 300 && same(await ids(), around.slice(0, 20).map(r => r.id)), same((await head()).slice(0, 3), ['Restaurants', plural(around.length, 'restaurant') + ' deliver to Home.', 'Showing 20 of ' + around.length + '.']), chipsOf(around).length > 20 && same(await page.locator('[data-cuisine]').evaluateAll(nodes => nodes.map(node => node.dataset.cuisine)), ['', ...chipsOf(around)]));
    note('delivered', shops.size === 13 && [...shops.values()].every(n => n >= 5) && same(await page.locator('[data-list=cities] [data-city]').evaluateAll(nodes => nodes.map(node => [...node.children].map(part => part.textContent))), [...shops].sort(([a], [b]) => a < b ? -1 : 1).map(([city, n]) => [city, plural(n, 'restaurant')])));
    await press(more);
    await ready();
    const shown = around.slice(0, 40), pictures = await page.locator('[data-list=restaurants] [data-restaurant-id]').evaluateAll(nodes => nodes.map(node => [node.dataset.restaurantId, node.querySelector('img')?.dataset.photoId ?? null])), wanted = shown.map(r => [r.id, cardPhoto(r)]);
    const seen = new Map((await t.photos()).map(photo => [photo.id, photo]));
    note('delivered', same(pictures, wanted), wanted.some(([id, photo]) => photo && !byId(delivered.restaurants, id).hours) && wanted.every(([, photo]) => !photo || isRecorded(seen.get(photo))));
    await press(page.locator('[data-fastest]'));
    await press(reset);
  }

  for (const [key, total, name] of [
    ['first page', 10, 'With 150 restaurants near the address, the list shows the first 20 in the order of the seed, each card with its cuisine’s drawing, name, rounded rating, price level, minutes or “Closed now”, delivery fee and the words its DoorDash card prints for its cuisines, in three to five columns or one on a phone, and says how many deliver to the address'],
    ['show more', 14, '“Show more” adds 20 at a time by keyboard until all 150 are there once; focus stays on the button and at the end moves to the first new card, in view'],
    ['back', 12, 'After “Show more”, Back from a restaurant returns to the same 60 cards at the same place with focus on its card, a reload keeps them, and a filter starts again with 20'],
    ['chips', 10, 'The cuisine chips are those with at least five restaurants near the address, the most frequent first, as counted from the seed; an address that names a rarer cuisine shows its restaurants and its chip until it is pressed again'],
    ['arrows', 8, 'On desktop, arrows scroll the cuisine chips to both ends, show only where there is more and never cover the chosen chip; they are not in the Tab order; on a phone the row scrolls by itself'],
    ['filters', 54, 'A cuisine, the price panel with its counts, where a level without a restaurant is disabled and the others can be chosen, by mouse and by keyboard, and one that a link chose stays until Reset, the rating panel, Fastest, Open now, which leaves out restaurants without listed hours and says so, and the sort ask the App with exactly those arguments, add up, and show “N results” and “n of the 150 restaurants” as counted from the seed; Escape closes a panel and focuses its button'],
    ['reset', 4, 'Reset clears every filter, the sort and the search text at once'],
    ['sort', 12, 'Rating and Delivery time sort all restaurants, not only those shown, and leave the heading'],
    ['search', 26, 'The search finds restaurants by name, cuisine, a word that only the card prints and the name of a dish from the card, counted from the seed; without a result the restaurants near the address follow'],
    ['cities', 26, '“Browse by city” lists each city with its number of restaurants; a city shows its own restaurants without minutes, has its own address in the browser, can be searched and reloaded, and leads back to the restaurants near the address'],
    ['elsewhere', 8, 'A restaurant of another city can be opened and a dish put into the cart, its page says that it doesn’t deliver to the address and shows no fee or time, and the App refuses the preview with its reason'],
    ['delivered', 12, 'With the delivered seed, more than 300 restaurants deliver to Home, each cuisine with at least five of them has its chip, all 13 cities are there with their number of restaurants, at least five each, and each of the first 40 cards shows exactly the photo recorded for it, cut out of its strip where it stands on one, or its drawing'],
    ['kept', 10, 'Pages seen before at the same version are not read again, and Refresh after a change shows the App’s new state']
  ]) check(name, results[key]?.length === total && results[key].every(Boolean));
}

module.exports = { id: 'places', steps };
