'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const { baseSeed, deliveredOrder, week } = require('./seeds.cjs');
const { placed, ev, order, checkout, NOW } = require('./flows.cjs');
const plugin = require('../plugin.cjs');
const binding = require('../fixtures/binding.json');

const ctx = { app_id: 'plateway', virtual_now: NOW, binding };
const LEAN = { id: 'mi-9', restaurant_id: 'r-1', name: 'Jasmine Rice', section: 'Sides', price_cents: 300 };
const CARD_ONLY = {
  id: 'r-3', name: 'Corner Grill', street: '77 Example Street', city: 'New York', state: 'NY', cuisines: ['american'], price_level: null,
  prep_minutes: 12, zones: [{ zone_id: 'z-1', travel_minutes: 10 }], rating: null,
};
const lean = (change = () => {}) => {
  const seed = baseSeed();
  seed.restaurants.push(structuredClone(CARD_ONLY));
  seed.dishes.push({ ...LEAN }, { ...LEAN, id: 'mi-10', restaurant_id: 'r-3', name: 'House Burger', section: 'Popular items' });
  change(seed);
  return seed;
};
const refused = (change, label) => assert.throws(() => fixture({ seed: lean(change) }), /seed schema/, label);
const invalid = (change, label) => { const seed = lean(change); assert.throws(() => plugin.validateSeed(ctx, seed), e => e.code === 'invalid_seed', label); };

test('T32 zones carry a city, a state and a tax rate; restaurants an address, a price level and a short text; hours and dish extras may be missing', () => {
  assert.doesNotThrow(() => fixture({ seed: lean() }));
  for (const key of ['city', 'state', 'tax_percent']) refused(s => { delete s.zones[0][key]; }, 'zone without ' + key);
  for (const key of ['street', 'city', 'state', 'price_level', 'rating']) refused(s => { delete s.restaurants[0][key]; }, 'restaurant without ' + key);
  for (const level of [0, 5, 2.5]) refused(s => { s.restaurants[0].price_level = level; }, 'price level ' + level);
  for (const percent of [-1, 26, '8']) refused(s => { s.zones[0].tax_percent = percent; }, 'tax rate ' + percent);
  for (const percent of [-1, 17.5, 101, '17', null]) refused(s => { s.zones[0].service_fee_percent = percent; }, 'service-fee rate ' + percent);
  for (const key of ['name', 'section', 'price_cents']) refused(s => { delete s.dishes[0][key]; }, 'dish without ' + key);
  invalid(s => { s.zones[0].tax_percent = 8.8755; }, 'a tax rate with more than three decimals');
  refused(s => { s.orders.push(deliveredOrder({ fees: { delivery_cents: 299, service_cents: 255, small_order_cents: 0 } })); }, 'an order with a small-order fee');
});

test('T32 reads fill in what a lean record leaves out', () => {
  const f = fixture({ seed: lean() });
  const { restaurant, menu } = f.call('plateway.restaurants.get', { restaurant_id: 'r-3' });
  assert.deepEqual([restaurant.street, restaurant.city, restaurant.state, restaurant.price_level, restaurant.about, restaurant.hours, restaurant.rating, restaurant.status, restaurant.pause_reason],
    ['77 Example Street', 'New York', 'NY', null, null, null, null, 'open', null]);
  assert.deepEqual(menu, [{ id: 'mi-10', name: 'House Burger', section: 'Popular items', description: null, price_cents: 300, available: true, allergens: { contains: [], may_contain: [] }, has_options: false }]);
  assert.deepEqual(f.call('plateway.menu_items.get', { item_id: 'mi-10' }).item,
    { id: 'mi-10', restaurant_id: 'r-3', name: 'House Burger', description: null, price_cents: 300, available: true, allergens: { contains: [], may_contain: [] }, option_groups: [] });
  const basil = f.call('plateway.restaurants.get', { restaurant_id: 'r-1' }).restaurant;
  assert.deepEqual([basil.street, basil.city, basil.state, basil.price_level, basil.about, basil.hours.mon], ['210 Elm Row', 'New York', 'NY', 2, 'Thai noodles and curries.', [['11:00', '21:00']]]);
  assert.deepEqual(f.call('plateway.account.get', {}).addresses[0], { id: 'a-1', label: 'Home', line1: '12 Elm Street', zone_id: 'z-1', city: 'New York', state: 'NY', tax_percent: 8 });
});

test('T32 a restaurant whose hours are not listed takes orders at any time unless it is paused, and a search for what is open now leaves it out', () => {
  const near = (f, args = {}) => f.call('plateway.restaurants.search', { address_id: 'a-1', ...args }).restaurants.map(r => r.id + ' ' + r.status);
  const noon = fixture({ seed: lean(), now: NOW });
  assert.deepEqual([near(noon), near(noon, { open_now: true }), near(noon, { open_now: false })], [['r-1 open', 'r-2 closed', 'r-3 open'], ['r-1 open'], ['r-1 open', 'r-2 closed', 'r-3 open']]);
  const f = fixture({ seed: lean(), now: '2026-12-04T03:10:00-05:00' });
  assert.deepEqual([near(f), near(f, { open_now: true })], [['r-1 closed', 'r-2 closed', 'r-3 open'], []]);
  assert.equal(f.call('plateway.cart.add_item', { item_id: 'mi-10', option_ids: [], quantity: 2 }).status, 'committed');
  assert.equal(f.call('plateway.checkout.preview', checkout()).status, 'ok');
  assert.equal(f.call('plateway.checkout.preview', checkout({ when: { mode: 'scheduled', delivery_at: '2026-12-06T04:00:00-05:00' } })).status, 'ok');
  f.event(ev('restaurant.status_changed', '2026-12-04T03:20:00-05:00', { restaurant_id: 'r-3', status: 'paused', reason: 'Oven repair' }));
  assert.equal(f.call('plateway.checkout.preview', checkout()).status, 'restaurant_closed');
  assert.deepEqual((({ status, pause_reason }) => [status, pause_reason])(f.call('plateway.restaurants.get', { restaurant_id: 'r-3' }).restaurant), ['paused', 'Oven repair']);
});

test('T32 lean dishes are priced, ordered and released like full ones', () => {
  const seed = lean(), f = placed({ seed, items: [['mi-9', []], ['mi-1', ['op-1']]], when: { mode: 'scheduled', delivery_at: '2026-12-04T13:00:00-05:00' } });
  f.event(ev('menu_item.availability_changed', '2026-12-04T12:10:00-05:00', { item_id: 'mi-9', available: false }));
  f.event(ev('menu_item.price_changed', '2026-12-04T12:25:00-05:00', { item_id: 'mi-3', price_cents: 1100 }));
  const o = order(f);
  assert.deepEqual([o.status, o.lines.map(l => [l.item_id, l.removed]), o.refunds.map(r => r.amount_cents)], ['submitted', [['mi-9', true], ['mi-1', false]], [324]]);
});

test('T32 an event writes the shortest record in one key order, so the way to a state does not show in it', () => {
  const f = fixture({ seed: lean() });
  const dish = id => JSON.stringify(f.data().dishes.find(d => d.id === id)), shop = id => JSON.stringify(f.data().restaurants.find(r => r.id === id));
  const plain = dish('mi-9'), calm = shop('r-3');
  let minute = 30;
  const at = () => '2026-12-04T11:' + String(++minute).padStart(2, '0') + ':00-05:00';
  const change = (operation, payload) => assert.equal(f.event(ev(operation, at(), payload)).status, 'committed', operation);
  change('menu_item.availability_changed', { item_id: 'mi-9', available: false });
  change('menu_item.listing_changed', { item_id: 'mi-9', listed: false });
  change('menu_item.description_changed', { item_id: 'mi-9', description: 'Steamed.' });
  assert.equal(dish('mi-9'), JSON.stringify({ ...LEAN, description: 'Steamed.', listed: false, available: false }));
  change('menu_item.description_changed', { item_id: 'mi-9', description: null });
  change('menu_item.listing_changed', { item_id: 'mi-9', listed: true });
  change('menu_item.availability_changed', { item_id: 'mi-9', available: true });
  assert.equal(dish('mi-9'), plain);
  change('restaurant.status_changed', { restaurant_id: 'r-3', status: 'paused' });
  assert.equal(shop('r-3'), JSON.stringify({ ...CARD_ONLY, paused: true, pause_reason: null }));
  change('restaurant.status_changed', { restaurant_id: 'r-3', status: 'open' });
  assert.equal(shop('r-3'), calm);
  change('restaurant.hours_changed', { restaurant_id: 'r-3', hours: week([['09:00', '17:00']]) });
  change('restaurant.rating_changed', { restaurant_id: 'r-3', rating: { average: 4.1, count: 12 } });
  const { rating, ...card } = CARD_ONLY;
  assert.equal(rating, null);
  assert.equal(shop('r-3'), JSON.stringify({ ...card, hours: week([['09:00', '17:00']]), rating: { average: 4.1, count: 12 } }));
});

test('T32 a dish whose price the source prints with a plus says so in both reads and through events, and is charged the printed price', () => {
  const marked = value => s => { s.dishes.find(d => d.id === 'mi-9').price_with_plus = value; };
  for (const value of ['+', 1, null]) refused(marked(value), 'price_with_plus ' + JSON.stringify(value));
  const chosen = cents => s => Object.assign(s.dishes.find(d => d.id === 'mi-9'), { price_with_plus: true, option_groups: [{ id: 'og-9', name: 'Size', required: false, min: 0, max: 1, options: [['op-90', 'Regular', 0], ['op-91', 'Large', cents]].map(([id, name, price_delta_cents]) => ({ id, name, price_delta_cents, allergens: { contains: [], may_contain: [] } })) }] });
  assert.throws(() => plugin.validateSeed(ctx, lean(chosen(200))), { code: 'invalid_seed', message: 'Dish mi-9 has a price with a plus, which says that no price is known for its options, but option op-91 has one.' });
  assert.deepEqual(fixture({ seed: lean(chosen(0)), now: NOW }).call('plateway.menu_items.get', { item_id: 'mi-9' }).item.option_groups.flatMap(g => g.options.map(o => o.price_delta_cents)), [0, 0]);
  const f = fixture({ seed: lean(marked(true)), now: NOW }), item = item_id => f.call('plateway.menu_items.get', { item_id }).item;
  const menu = f.call('plateway.restaurants.get', { restaurant_id: 'r-1' }).menu;
  assert.deepEqual(menu.filter(d => 'price_with_plus' in d).map(d => [d.id, d.price_cents, d.price_with_plus]), [['mi-9', 300, true]]);
  assert.deepEqual([item('mi-9').price_with_plus, 'price_with_plus' in item('mi-1')], [true, false]);
  assert.equal(f.event(ev('menu_item.price_changed', '2026-12-04T11:31:00-05:00', { item_id: 'mi-9', price_cents: 350 })).status, 'committed');
  assert.equal(JSON.stringify(f.data().dishes.find(d => d.id === 'mi-9')), JSON.stringify({ ...LEAN, price_cents: 350, price_with_plus: true }));
  f.call('plateway.cart.add_item', { item_id: 'mi-9', option_ids: [], quantity: 2 });
  const { lines, subtotal_cents } = f.call('plateway.cart.get', {});
  assert.deepEqual([lines.map(l => [l.unit_price_cents, l.subtotal_cents, 'price_with_plus' in l]), subtotal_cents, f.call('plateway.checkout.preview', checkout()).subtotal_cents], [[[350, 700, false]], 700, 700]);
});

test('T32 the words that a card prints are kept beside the cuisines: reads show them, the filter keeps the cuisines, and the text finds both', () => {
  const words = ['Halal', 'Pakistani'], labelled = s => { s.restaurants.at(-1).labels = words; };
  for (const labels of [[], [''], 'Halal', ['x'.repeat(61)], Array(9).fill('Halal'), null]) refused(s => { s.restaurants.at(-1).labels = labels; }, 'labels ' + JSON.stringify(labels));
  const f = fixture({ seed: lean(labelled), now: NOW }), search = args => f.call('plateway.restaurants.search', { address_id: 'a-1', ...args }).restaurants.map(r => [r.id, r.cuisines, r.labels]);
  assert.deepEqual(search({}), [['r-1', ['thai'], ['thai']], ['r-2', ['chinese', 'noodles'], ['chinese', 'noodles']], ['r-3', ['american'], words]]);
  assert.deepEqual(['r-1', 'r-3'].map(restaurant_id => f.call('plateway.restaurants.get', { restaurant_id }).restaurant.labels), [['thai'], words]);
  assert.deepEqual([{ cuisine: 'american' }, { cuisine: 'halal' }, { text: 'pakis' }, { text: 'AMERICAN' }].map(args => search(args).map(([id]) => id)), [['r-3'], [], ['r-3'], ['r-3']]);
  assert.deepEqual(f.call('plateway.restaurants.search', { address_id: 'a-1', facets: true }).facets.cuisines.map(c => c.cuisine), ['american', 'chinese', 'noodles', 'thai']);
  f.event(ev('restaurant.status_changed', '2026-12-04T11:31:00-05:00', { restaurant_id: 'r-3', status: 'paused' }));
  const { prep_minutes, zones, rating, ...head } = CARD_ONLY;
  assert.equal(JSON.stringify(f.data().restaurants.at(-1)), JSON.stringify({ ...head, labels: words, prep_minutes, zones, rating, paused: true, pause_reason: null }));
});

test('T32 names as long as the source prints them fit into the menu, the cart and the receipt', () => {
  const name = 'Grilled House Special '.repeat(9).trim();
  assert.equal(name.length, 197);
  const f = placed({ seed: lean(s => { s.dishes[s.dishes.length - 2].name = name; }), items: [['mi-9', []]] });
  assert.equal(order(f).lines[0].name, name);
  assert.ok(f.data().notices[0].body.includes(name));
});
