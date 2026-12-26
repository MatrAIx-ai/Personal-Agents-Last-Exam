'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const { baseSeed, manySeed } = require('./seeds.cjs');
const { ev, order, stored, checkout, NOW } = require('./flows.cjs');
const plugin = require('../plugin.cjs');
const binding = require('../fixtures/binding.json');

const ctx = { app_id: 'plateway', virtual_now: NOW, binding };
const CARD = {
  id: 'r-101', name: 'Corner Thai', street: '77 Example Street', city: 'New York', state: 'NY', cuisines: ['thai'], price_level: 2,
  prep_minutes: 12, zones: [{ zone_id: 'z-1', travel_minutes: 10 }], rating: { average: 4.4, count: 310 },
  popular: [['Drunken Noodles', 1407], ['Papaya Salad', 1099], ['Mango Rice', 850]],
};
const card = (change = () => {}) => { const seed = baseSeed(); seed.restaurants.push(structuredClone(CARD)); change(seed); return seed; };
const again = f => fixture({ seed: JSON.parse(JSON.stringify(f.data())), now: f.ctx.virtual_now });
const menu = f => f.call('plateway.restaurants.get', { restaurant_id: 'r-101' }).menu;
const item = (f, item_id) => f.call('plateway.menu_items.get', { item_id });
const find = (f, text) => f.call('plateway.restaurants.search', { address_id: 'a-1', text }).restaurants.map(r => r.id);
const refused = (change, label) => assert.throws(() => fixture({ seed: card(change) }), /seed schema/, label);
const invalid = (change, message) => assert.throws(() => plugin.validateSeed(ctx, card(change)), e => e.code === 'invalid_seed' && message.test(e.message));

test('T36 a restaurant known from its card needs no text, hours or delivery fee, and its printed dishes are its menu', () => {
  const f = fixture({ seed: card(), now: NOW }), { restaurant } = f.call('plateway.restaurants.get', { restaurant_id: 'r-101' });
  assert.deepEqual([restaurant.about, restaurant.hours, restaurant.delivery_fee_cents, restaurant.status, restaurant.pause_reason], [null, null, 0, 'open', null]);
  assert.ok(!('popular' in restaurant));
  assert.deepEqual(['r-101', 'r-1'].map(restaurant_id => f.call('plateway.restaurants.get', { restaurant_id }).restaurant.full_menu), [false, true]);
  assert.deepEqual(menu(f), CARD.popular.map(([name, price_cents], i) => ({ id: 'mi-101-' + (i + 1), name, section: 'Popular items', description: null, price_cents, available: true, allergens: { contains: [], may_contain: [] }, has_options: false })));
  assert.deepEqual(item(f, 'mi-101-2').item, { id: 'mi-101-2', restaurant_id: 'r-101', name: 'Papaya Salad', description: null, price_cents: 1099, available: true, allergens: { contains: [], may_contain: [] }, option_groups: [] });
  for (const id of ['mi-101-4', 'mi-101-0', 'mi-102-1', 'mi-1-1', 'mi-101-01']) assert.equal(item(f, id).status, 'not_found', id);
  assert.equal(f.call('plateway.restaurants.search', { address_id: 'a-1' }).restaurants.find(r => r.id === 'r-101').delivery_fee_cents, 0);
});

test('T36 the search finds its dishes by name, and not one that is off the menu or renamed', () => {
  const f = fixture({ seed: card(), now: NOW });
  assert.deepEqual([find(f, 'papaya'), find(f, 'POPULAR ITEMS')], [['r-101'], []]);
  f.event(ev('menu_item.listing_changed', '2026-12-04T11:31:00-05:00', { item_id: 'mi-101-2', listed: false }));
  f.event(ev('menu_item.renamed', '2026-12-04T11:32:00-05:00', { item_id: 'mi-101-3', name: 'Coconut Rice' }));
  assert.deepEqual([find(f, 'papaya'), find(f, 'mango'), find(f, 'coconut'), find(f, 'drunken')], [[], [], ['r-101'], ['r-101']]);
  assert.equal(item(f, 'mi-101-2').status, 'not_found');
  assert.deepEqual(menu(f).map(d => [d.id, d.name]), [['mi-101-1', 'Drunken Noodles'], ['mi-101-3', 'Coconut Rice']]);
});

test('T36 such a dish is put into the cart, ordered, delivered, reported and rated like any other', () => {
  const f = fixture({ seed: card(), now: NOW });
  for (const id of ['mi-101-1', 'mi-101-3']) assert.equal(f.call('plateway.cart.add_item', { item_id: id, option_ids: [], quantity: 2 }).status, 'committed');
  const args = checkout(), preview = f.call('plateway.checkout.preview', args);
  assert.deepEqual([preview.subtotal_cents, preview.fees, preview.lines.map(l => l.name)], [4514, { delivery_cents: 0, service_cents: 767 }, ['Drunken Noodles', 'Mango Rice']]);
  f.orderId = f.call('plateway.orders.place', { ...args, token: preview.token }).order_id;
  assert.deepEqual(order(f).lines.map(l => [l.item_id, l.unit_price_cents]), [['mi-101-1', 1407], ['mi-101-3', 850]]);
  assert.match(f.data().notices[0].body, /2 × Drunken Noodles \$28\.14/);
  f.event(ev('order.accepted', '2026-12-04T11:35:00-05:00', { order_id: f.orderId }));
  f.event(ev('order.picked_up', '2026-12-04T11:45:00-05:00', { order_id: f.orderId }));
  f.event(ev('order.delivered', '2026-12-04T11:55:00-05:00', { order_id: f.orderId }));
  const later = again(f);
  later.orderId = f.orderId;
  later.setNow('2026-12-04T12:05:00-05:00');
  const line = order(later).lines[0].id;
  assert.equal(later.call('plateway.orders.report_issue', { order_id: later.orderId, lines: [{ line_id: line, kind: 'missing' }] }).status, 'committed');
  assert.equal(later.call('plateway.orders.rate', { order_id: later.orderId, stars: 4 }).status, 'committed');
  assert.deepEqual([stored(later).refunds.length, stored(later).rating.stars], [1, 4]);
});

test('T36 an event on such a dish is kept as a full record, survives a snapshot that is loaded again, and leaves the card as it was', () => {
  const f = fixture({ seed: card(), now: NOW }), dishes = f.data().dishes.length;
  assert.equal(f.event(ev('menu_item.price_changed', '2026-12-04T11:31:00-05:00', { item_id: 'mi-101-1', price_cents: 1500 })).status, 'committed');
  assert.equal(f.event(ev('menu_item.availability_changed', '2026-12-04T11:32:00-05:00', { item_id: 'mi-101-1', available: false })).status, 'committed');
  assert.equal(f.event(ev('restaurant.status_changed', '2026-12-04T11:33:00-05:00', { restaurant_id: 'r-101', status: 'paused' })).status, 'committed');
  assert.equal(f.event(ev('restaurant.status_changed', '2026-12-04T11:34:00-05:00', { restaurant_id: 'r-101', status: 'open' })).status, 'committed');
  const held = f.data();
  assert.deepEqual(held.dishes.slice(dishes), [{ id: 'mi-101-1', restaurant_id: 'r-101', name: 'Drunken Noodles', section: 'Popular items', price_cents: 1500, available: false }]);
  assert.equal(JSON.stringify(held.restaurants.find(r => r.id === 'r-101')), JSON.stringify(CARD));
  const g = again(f);
  assert.deepEqual(menu(g).map(d => [d.id, d.price_cents, d.available]), [['mi-101-1', 1500, false], ['mi-101-2', 1099, true], ['mi-101-3', 850, true]]);
  assert.equal(g.call('plateway.cart.add_item', { item_id: 'mi-101-1', option_ids: [], quantity: 1 }).status, 'item_unavailable');
  assert.equal(f.event(ev('menu_item.price_changed', '2026-12-04T11:35:00-05:00', { item_id: 'mi-101-4', price_cents: 1 })).status, 'invalid_event');
});

test('T36 a full record in the seed takes the place of the dish on the card, with its options and allergens', () => {
  const full = { id: 'mi-101-2', restaurant_id: 'r-101', name: 'Papaya Salad', section: 'Salads', price_cents: 1200, description: 'Green papaya, peanuts and lime.', allergens: { contains: ['peanuts'], may_contain: [] },
    option_groups: [{ id: 'og-9', name: 'Heat', required: true, min: 1, max: 1, options: [{ id: 'op-9', name: 'Mild', price_delta_cents: 0, allergens: { contains: [], may_contain: [] } }] }] };
  const f = fixture({ seed: card(s => { s.dishes.push(full); }), now: NOW });
  assert.deepEqual(menu(f).map(d => [d.id, d.section, d.price_cents, d.has_options]), [['mi-101-1', 'Popular items', 1407, false], ['mi-101-2', 'Salads', 1200, true], ['mi-101-3', 'Popular items', 850, false]]);
  assert.deepEqual([find(f, 'papaya'), item(f, 'mi-101-2').item.allergens.contains], [['r-101'], ['peanuts']]);
  assert.equal(f.call('plateway.cart.add_item', { item_id: 'mi-101-2', option_ids: ['op-9'], quantity: 1 }).status, 'committed');
  invalid(s => { s.dishes.push({ ...full, restaurant_id: 'r-1' }); }, /mi-101-2 .*r-101/);
});

test('T36 a third place marks a price that the source prints with a plus, in the reads and in the record an event writes', () => {
  const f = fixture({ seed: card(s => { s.restaurants.at(-1).popular[1] = ['Papaya Salad', 1099, '+']; }), now: NOW });
  assert.deepEqual(menu(f).map(d => [d.id, d.price_cents, d.price_with_plus]), [['mi-101-1', 1407, undefined], ['mi-101-2', 1099, true], ['mi-101-3', 850, undefined]]);
  assert.deepEqual(['mi-101-1', 'mi-101-2'].map(id => item(f, id).item.price_with_plus), [undefined, true]);
  assert.deepEqual(find(f, 'papaya'), ['r-101']);
  f.event(ev('menu_item.availability_changed', '2026-12-04T11:31:00-05:00', { item_id: 'mi-101-2', available: false }));
  assert.deepEqual(f.data().dishes.at(-1), { id: 'mi-101-2', restaurant_id: 'r-101', name: 'Papaya Salad', section: 'Popular items', price_cents: 1099, price_with_plus: true, available: false });
  assert.deepEqual(menu(again(f)).map(d => d.price_with_plus), [undefined, true, undefined]);
});

test('T36 a scheduled order releases such a dish by what it is then', () => {
  const f = fixture({ seed: card(), now: NOW }), args = checkout({ when: { mode: 'scheduled', delivery_at: '2026-12-04T14:00:00-05:00' } });
  for (const id of ['mi-101-1', 'mi-101-2']) f.call('plateway.cart.add_item', { item_id: id, option_ids: [], quantity: 1 });
  f.orderId = f.call('plateway.orders.place', { ...args, token: f.call('plateway.checkout.preview', args).token }).order_id;
  f.event(ev('menu_item.availability_changed', '2026-12-04T12:00:00-05:00', { item_id: 'mi-101-1', available: false }));
  f.event(ev('menu_item.price_changed', '2026-12-04T13:50:00-05:00', { item_id: 'mi-1', price_cents: 700 }));
  assert.deepEqual([stored(f).status, stored(f).lines.map(l => [l.item_id, l.removed])], ['submitted', [['mi-101-1', true], ['mi-101-2', false]]]);
});

test('T36 the pairs are one to four, each a name and then a price, on a restaurant with a numbered ID', () => {
  const pairs = (...popular) => s => { s.restaurants.at(-1).popular = popular; };
  refused(pairs(), 'no pair');
  refused(pairs(...Array(5).fill(['Rice', 100])), 'five pairs');
  for (const pair of [['Rice'], ['Rice', 100, '+', '+']]) refused(pairs(pair), JSON.stringify(pair));
  for (const pair of [[100, 'Rice'], ['Rice', 'Rice'], [100, 100], ['', 100], ['x'.repeat(241), 100], ['Rice', -1], ['Rice', 1.5], ['Rice', 1000001], [null, 100], ['Rice', null], ['Rice', 100, 1], ['Rice', 100, true], ['Rice', 100, null], ['Rice', 100, '']]) invalid(pairs(pair), /r-101 .*name and a price/);
  invalid(s => { s.restaurants.at(-1).id = 'corner-thai'; }, /corner-thai .*number/);
});

test('T36 records and objects name the dishes of the cards like others, each once, and reads expand nothing', () => {
  const seed = card(s => { s.dishes.push({ id: 'mi-101-2', restaurant_id: 'r-101', name: 'Papaya Salad', section: 'Salads', price_cents: 1200 }); }), before = JSON.stringify(seed);
  const ids = plugin.objects(seed), dish = plugin.records(seed).filter(r => r.id === 'mi-101-1');
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids.filter(id => id.startsWith('mi-101-')).sort(), ['mi-101-1', 'mi-101-2', 'mi-101-3']);
  assert.deepEqual(dish, [{ id: 'mi-101-1', restaurant_id: 'r-101', name: 'Drunken Noodles', section: 'Popular items', price_cents: 1407 }]);
  plugin.validateSeed(ctx, seed);
  for (const [name, args] of [['restaurants.search', { address_id: 'a-1', text: 'noodles', facets: true }], ['restaurants.get', { restaurant_id: 'r-101' }], ['menu_items.get', { item_id: 'mi-101-1' }]]) plugin.handleTool(ctx, seed, 'plateway.' + name, args);
  assert.equal(JSON.stringify(seed), before);
});

test('T36 2,000 such restaurants fit into one load request with room for the whole menus, and a search over them takes under 100 ms', () => {
  const data = manySeed({ restaurants: 2000, dishes: 1000, cities: 1, popular: 4 });
  assert.equal(plugin.records(data).length, 2000 + 8000 + 1000);
  assert.ok(JSON.stringify({ ...data, dishes: [] }).length < 1000000, String(JSON.stringify({ ...data, dishes: [] }).length));
  let best = Infinity, found = 0;
  for (let i = 0; i < 5; i += 1) { const start = process.hrtime.bigint(); found = plugin.handleTool(ctx, data, 'plateway.restaurants.search', { city: 'New York', text: 'chicken', facets: true }).result.total; best = Math.min(best, Number(process.hrtime.bigint() - start) / 1e6); }
  assert.ok(found > 100 && best < 100, found + ' found in ' + best.toFixed(1) + ' ms');
});
