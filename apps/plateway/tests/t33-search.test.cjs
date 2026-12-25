'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const { baseSeed, manySeed } = require('./seeds.cjs');
const { ev, checkout, NOW } = require('./flows.cjs');
const plugin = require('../plugin.cjs');
const binding = require('../fixtures/binding.json');

const seed = manySeed();
const shared = fixture({ seed, now: NOW });
const search = (args, f = shared) => f.call('plateway.restaurants.search', args);
const every = args => { const out = []; for (let offset = 0; ; offset += 100) { const page = search({ ...args, limit: 100, offset }).restaurants; out.push(...page); if (page.length < 100) return out; } };
const ids = list => list.map(r => r.id);
const inZone = zone => seed.restaurants.filter(r => r.zones.some(z => z.zone_id === zone));
const same = (actual, expected, label) => assert.deepEqual([...actual].sort(), [...expected].sort(), label);

test('T33 a search names one place: an address or a city', () => {
  assert.equal(search({}).status, 'invalid_arguments');
  assert.equal(search({ address_id: 'a-1', city: 'New York' }).status, 'invalid_arguments');
  assert.equal(search({ city: 'Atlantis' }).status, 'not_found');
  assert.equal(search({ address_id: 'a-404' }).status, 'not_found');
  for (const [key, value] of [['limit', 0], ['limit', 101], ['offset', -1], ['price_level', 5], ['min_rating', 5.1], ['sort', 'price']]) assert.equal(search({ city: 'Boston', [key]: value }).status, 'invalid_arguments', key);
  same(ids(every({ address_id: 'a-1' })), ids(inZone('z-100')), 'the restaurants of the address\'s zone');
  same(ids(every({ city: 'BROOKLYN' })), ids(inZone('z-101')), 'the restaurants of a city, in any case of its letters');
  same(ids(every({ address_id: 'a-9' })), [], 'an address nobody delivers to');
});

test('T33 results come 20 at a time, at most 100, with the number of all of them', () => {
  const first = search({ city: 'New York' });
  assert.deepEqual([first.restaurants.length, first.total, 'facets' in first], [20, 30, false]);
  const pages = [0, 20, 40].map(offset => search({ city: 'New York', offset }));
  assert.deepEqual(pages.map(p => [p.restaurants.length, p.total]), [[20, 30], [10, 30], [0, 30]]);
  assert.deepEqual(ids(pages.flatMap(p => p.restaurants)), ids(every({ city: 'New York' })));
  assert.equal(new Set(ids(pages.flatMap(p => p.restaurants))).size, 30);
});

test('T33 each filter keeps exactly the restaurants it names, and filters add up', () => {
  const all = every({ city: 'New York' }), of = keep => ids(all.filter(keep));
  const timed = new Set(seed.restaurants.filter(r => r.hours).map(r => r.id));
  assert.ok(all.some(r => !timed.has(r.id) && r.status === 'open') && all.some(r => r.rating === null) && all.some(r => r.price_level === null) && new Set(all.map(r => r.status)).size === 2);
  const level = all.find(r => r.price_level).price_level, average = all.find(r => r.rating).rating.average, minutes = all[0].estimate_minutes, cuisine = all[0].cuisines[0];
  const cases = [
    [{ cuisine: cuisine.toUpperCase() }, r => r.cuisines.includes(cuisine)],
    [{ price_level: level }, r => r.price_level === level],
    [{ min_rating: average }, r => r.rating !== null && r.rating.average >= average],
    [{ max_minutes: minutes }, r => r.estimate_minutes <= minutes],
    [{ open_now: true }, r => r.status === 'open' && timed.has(r.id)],
    [{ open_now: false }, () => true],
    [{ min_rating: 3, max_minutes: 40, open_now: true }, r => r.rating !== null && r.rating.average >= 3 && r.estimate_minutes <= 40 && r.status === 'open' && timed.has(r.id)],
  ];
  for (const [args, keep] of cases) {
    const found = every({ city: 'New York', ...args });
    same(ids(found), of(keep), JSON.stringify(args));
    assert.ok(found.length, JSON.stringify(args) + ' finds some');
    assert.equal(search({ city: 'New York', ...args, limit: 1 }).total, found.length);
  }
  const early = fixture({ seed, now: '2026-12-04T05:00:00-05:00' });
  const before = args => early.call('plateway.restaurants.search', { city: 'New York', limit: 100, ...args }).restaurants;
  assert.deepEqual(before({ open_now: true }), [], 'before the first opening hour no restaurant is known to be open');
  same(ids(before({}).filter(r => r.status === 'open')), ids(inZone('z-100').filter(r => !r.hours)), 'the App takes orders for those without listed hours all the same');
});

test('T33 the text finds restaurant names, cuisines and dishes on the menu', () => {
  const f = fixture({ seed, now: NOW }), dish = seed.dishes.find(d => d.restaurant_id === 'r-105');
  const find = text => every.call(null, { city: 'New York', text });
  same(ids(find('KITCHEN')), ids(inZone('z-100').filter(r => /kitchen/i.test(r.name) || seed.dishes.some(d => d.restaurant_id === r.id && /kitchen/i.test(d.name)))), 'name');
  same(ids(find('burger')), ids(inZone('z-100').filter(r => r.cuisines.includes('burgers') || /burger/i.test(r.name) || seed.dishes.some(d => d.restaurant_id === r.id && /burger/i.test(d.name)))), 'cuisine');
  assert.deepEqual(ids(search({ city: 'New York', text: dish.name }, f).restaurants), ['r-105']);
  f.event(ev('menu_item.listing_changed', '2026-12-04T11:31:00-05:00', { item_id: dish.id, listed: false }));
  assert.deepEqual(search({ city: 'New York', text: dish.name }, f).restaurants, []);
});

test('T33 the three orders: recommended is the order of the seed, then rating and fastest', () => {
  const taking = r => r.status === 'open' ? 0 : 1, name = (a, b) => a.name < b.name ? -1 : 1;
  const average = r => r.rating ? r.rating.average : -1, count = r => r.rating ? r.rating.count : -1, place = r => seed.restaurants.findIndex(x => x.id === r.id);
  const orders = {
    recommended: (a, b) => place(a) - place(b),
    rating: (a, b) => average(b) - average(a) || count(b) - count(a) || name(a, b),
    fastest: (a, b) => taking(a) - taking(b) || a.estimate_minutes - b.estimate_minutes || name(a, b),
  };
  for (const [sort, by] of Object.entries(orders)) {
    const got = every({ city: 'New York', sort });
    assert.deepEqual(ids(got), ids([...got].sort(by)), sort);
  }
  assert.deepEqual(ids(every({ city: 'New York' })), ids(every({ city: 'New York', sort: 'recommended' })));
  assert.deepEqual(ids(every({ city: 'New York' })), ids(inZone('z-100')));
  const turned = { ...seed, restaurants: [...seed.restaurants].reverse() }, f = fixture({ seed: turned, now: NOW });
  assert.deepEqual(ids(search({ city: 'New York', limit: 100 }, f).restaurants), ids(inZone('z-100')).reverse(), 'another order of the seed gives another order of the results');
  assert.equal(every({ city: 'New York', sort: 'rating' }).at(-1).rating, null);
});

test('T33 facets count what each choice would show, without their own filter', () => {
  const args = { city: 'New York', min_rating: 3, facets: true };
  const { facets, total } = search(args);
  assert.ok(facets.cuisines.length > 5 && facets.price_levels.length > 1);
  for (const { cuisine, count } of facets.cuisines) assert.equal(search({ ...args, cuisine }).total, count, cuisine);
  for (const { price_level, count } of facets.price_levels) assert.equal(search({ ...args, price_level }).total, count, 'level ' + price_level);
  assert.deepEqual(facets.price_levels.map(x => x.price_level), [1, 2, 3, 4].filter(l => facets.price_levels.some(x => x.price_level === l)));
  assert.ok(facets.cuisines.every((x, i, list) => !i || list[i - 1].count > x.count || list[i - 1].count === x.count && list[i - 1].cuisine < x.cuisine), 'most first');
  const { cuisine } = facets.cuisines[0], narrowed = search({ ...args, cuisine });
  assert.deepEqual(narrowed.facets.cuisines, facets.cuisines, 'the cuisine filter leaves the cuisine counts alone');
  assert.equal(narrowed.facets.price_levels.reduce((s, x) => s + x.count, 0) + every({ city: 'New York', min_rating: 3, cuisine }).filter(r => r.price_level === null).length, narrowed.total);
  assert.deepEqual(facets.cities.map(c => [c.city, c.state]), [['Boston', 'MA'], ['Brooklyn', 'NY'], ['New York', 'NY'], ['Philadelphia', 'PA']]);
  assert.equal(facets.cities.find(c => c.city === 'New York').count, total);
  assert.equal(facets.cities.find(c => c.city === 'Boston').count, search({ city: 'Boston', min_rating: 3 }).total);
});

test('T33 a restaurant of another city can be opened and filled a cart from, but not ordered from', () => {
  const f = fixture({ seed, now: NOW }), dish = seed.dishes.find(d => d.restaurant_id === 'r-102');
  const shop = f.call('plateway.restaurants.get', { restaurant_id: 'r-102' });
  assert.deepEqual([shop.status, shop.restaurant.city, shop.restaurant.status], ['ok', 'Brooklyn', 'open']);
  assert.equal(f.call('plateway.cart.add_item', { item_id: dish.id, option_ids: [], quantity: 1 }).status, 'committed');
  assert.equal(f.call('plateway.checkout.preview', checkout({ address_id: 'a-1' })).status, 'outside_delivery_area');
  assert.equal(f.call('plateway.checkout.preview', checkout({ address_id: 'a-2' })).status, 'ok');
});

test('T33 a text search over 2,000 restaurants of one city and 9,000 dishes takes under 100 ms', () => {
  const data = manySeed({ restaurants: 2000, dishes: 9000, cities: 1 }), ctx = { app_id: 'plateway', virtual_now: NOW, binding };
  const time = args => {
    let best = Infinity, out;
    for (let i = 0; i < 5; i += 1) { const start = process.hrtime.bigint(); out = plugin.handleTool(ctx, data, 'plateway.restaurants.search', args).result; best = Math.min(best, Number(process.hrtime.bigint() - start) / 1e6); }
    return [best, out.restaurants.length];
  };
  for (const args of [{ address_id: 'a-1', text: 'chicken' }, { city: 'New York', text: 'no such dish anywhere' }, { address_id: 'a-1', text: 'pie', facets: true, sort: 'fastest', limit: 100 }]) {
    const [best, found] = time(args);
    assert.ok(best < 100, JSON.stringify(args) + ' took ' + best.toFixed(1) + ' ms and found ' + found);
  }
});

test('T33 a search reads the restaurants in place and hands out copies', () => {
  const data = baseSeed(), before = JSON.stringify(data), ctx = { app_id: 'plateway', virtual_now: NOW, binding };
  const row = plugin.handleTool(ctx, data, 'plateway.restaurants.search', { address_id: 'a-1' }).result.restaurants[0];
  row.cuisines.push('changed'); row.rating.average = 1; row.city = 'changed';
  assert.equal(JSON.stringify(data), before);
});
