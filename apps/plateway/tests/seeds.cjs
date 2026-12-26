'use strict';
const none = () => ({ contains: [], may_contain: [] });
const week = spans => Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(d => [d, spans]));

function baseSeed() {
  return {
    seed_id: 'unit-seed-1',
    account_id: 'plateway-p-1',
    owner_person_id: 'p-1',
    time_zone: 'America/New_York',
    holder: { person_id: 'p-1', name: 'Jordan Lee' },
    zones: [
      { id: 'z-1', name: 'Riverside', city: 'New York', state: 'NY', tax_percent: 8, service_fee_percent: 17 },
      { id: 'z-2', name: 'Hillcrest', city: 'New York', state: 'NY', tax_percent: 8, service_fee_percent: 17 },
      { id: 'z-9', name: 'Far Field', city: 'Far Field', state: 'NY', tax_percent: 4 },
    ],
    addresses: [
      { id: 'a-1', label: 'Home', line1: '12 Elm Street', zone_id: 'z-1' },
      { id: 'a-2', label: 'Office', line1: '400 Market Avenue', zone_id: 'z-2' },
      { id: 'a-9', label: 'Cabin', line1: '7 Pine Road', zone_id: 'z-9' },
    ],
    cards: [
      { id: 'c-1', brand: 'Orbit', last4: '4242', exp_month: 12, exp_year: 2028, behavior: 'approve' },
      { id: 'c-2', brand: 'Kestrel', last4: '0005', exp_month: 6, exp_year: 2029, behavior: 'decline' },
      { id: 'c-3', brand: 'Orbit', last4: '1881', exp_month: 10, exp_year: 2026, behavior: 'approve' },
    ],
    restaurants: [
      {
        id: 'r-1', name: 'Basil Row', street: '210 Elm Row', city: 'New York', state: 'NY', cuisines: ['thai'], price_level: 2, about: 'Thai noodles and curries.',
        delivery_fee_cents: 299, prep_minutes: 20,
        zones: [{ zone_id: 'z-1', travel_minutes: 15 }, { zone_id: 'z-2', travel_minutes: 25 }],
        hours: week([['11:00', '21:00']]), rating: { average: 4.6, count: 212 },
      },
      {
        id: 'r-2', name: 'Night Owl Noodles', street: '8 Lantern Walk', city: 'New York', state: 'NY', cuisines: ['chinese', 'noodles'], price_level: 1, about: null,
        delivery_fee_cents: 199, prep_minutes: 15,
        zones: [{ zone_id: 'z-1', travel_minutes: 20 }],
        hours: week([['17:00', '01:00']]), rating: { average: 4.2, count: 87 },
      },
    ],
    dishes: [
      {
        id: 'mi-1', restaurant_id: 'r-1', name: 'Pad Thai', section: 'Noodles', description: 'Rice noodles, egg, tofu, peanuts, bean sprouts.',
        price_cents: 607, allergens: { contains: ['egg', 'peanuts', 'soybeans'], may_contain: [] },
        option_groups: [{
          id: 'og-1', name: 'Spice level', required: true, min: 1, max: 1,
          options: [
            { id: 'op-1', name: 'Mild', price_delta_cents: 0, allergens: none() },
            { id: 'op-2', name: 'Hot', price_delta_cents: 0, allergens: none() },
          ],
        }, {
          id: 'og-2', name: 'Add protein', required: false, min: 0, max: 2,
          options: [
            { id: 'op-3', name: 'Shrimp', price_delta_cents: 300, allergens: { contains: ['crustacean shellfish'], may_contain: [] } },
            { id: 'op-4', name: 'Chicken', price_delta_cents: 200, allergens: none() },
          ],
        }],
      },
      {
        id: 'mi-2', restaurant_id: 'r-1', name: 'Green Curry', section: 'Curries', description: 'Coconut milk, eggplant, basil, rice.',
        price_cents: 1250, allergens: { contains: [], may_contain: ['tree nuts'] },
      },
      {
        id: 'mi-3', restaurant_id: 'r-2', name: 'Dan Dan Noodles', section: 'Noodles', description: 'Wheat noodles, pork, chili oil, sesame.',
        price_cents: 1100, allergens: { contains: ['wheat', 'sesame', 'soybeans'], may_contain: ['peanuts'] },
      },
    ],
    cart: { restaurant_id: null, lines: [] },
    orders: [],
    notices: [],
  };
}

function deliveredOrder(overrides = {}) {
  return {
    id: 'o-21', restaurant_id: 'r-1', address_id: 'a-1', card_id: 'c-1', status: 'delivered', mode: 'asap',
    placed_at: '2026-12-03T18:00:00-05:00', delivery_at: null, release_at: null,
    submitted_at: '2026-12-03T18:00:00-05:00', accept_by: '2026-12-03T18:20:00-05:00',
    estimated_delivery_at: '2026-12-03T18:35:00-05:00', delivered_at: '2026-12-03T18:41:00-05:00',
    lines: [
      { id: 'ol-1', item_id: 'mi-1', name: 'Pad Thai', options: [{ id: 'op-1', name: 'Mild', price_delta_cents: 0 }], quantity: 1, label: null, unit_price_cents: 607, subtotal_cents: 607, tax_cents: 49, removed: false, removed_reason: null, removed_at: null, report: null },
      { id: 'ol-2', item_id: 'mi-1', name: 'Pad Thai', options: [{ id: 'op-2', name: 'Hot', price_delta_cents: 0 }], quantity: 1, label: 'For Sam', unit_price_cents: 607, subtotal_cents: 607, tax_cents: 49, removed: false, removed_reason: null, removed_at: null, report: null },
    ],
    fees: { delivery_cents: 299, service_cents: 255 },
    subtotal_cents: 1214, tax_cents: 118, tip_cents: 200, total_cents: 2086,
    charge: { card_id: 'c-1', amount_cents: 2086, at: '2026-12-03T18:00:00-05:00' },
    refunds: [],
    timeline: [
      { at: '2026-12-03T18:00:00-05:00', status: 'submitted', note: 'Order placed' },
      { at: '2026-12-03T18:41:00-05:00', status: 'delivered', note: 'Delivered' },
    ],
    cancellation: null, rating: null,
    ...overrides,
  };
}

const CENTRAL = 'America/Chicago', MOUNTAIN = 'America/Denver', PACIFIC = 'America/Los_Angeles';
const CITIES = [['New York', 'NY'], ['Brooklyn', 'NY'], ['Boston', 'MA'], ['Philadelphia', 'PA'], ['Chicago', 'IL', CENTRAL], ['Los Angeles', 'CA', PACIFIC], ['Denver', 'CO', MOUNTAIN], ['Houston', 'TX', CENTRAL], ['Seattle', 'WA', PACIFIC], ['Austin', 'TX', CENTRAL], ['San Francisco', 'CA', PACIFIC], ['Miami', 'FL'], ['Atlanta', 'GA']];
const KINDS = ['american', 'mexican', 'italian', 'pizza', 'chinese', 'burgers', 'bakery', 'japanese', 'indian', 'mediterranean', 'korean', 'thai', 'vietnamese', 'seafood', 'coffee'];
const NAMES = ['Corner', 'Harbor', 'Golden', 'Maple', 'Blue', 'Little', 'Old Town', 'Union', 'Sunset', 'Garden', 'River', 'Star'];
const PLACES = ['Kitchen', 'Table', 'House', 'Grill', 'Diner', 'Counter', 'Cafe', 'Market', 'Oven', 'Bistro', 'Canteen'];
const PLATES = ['Chicken Bowl', 'Vegetable Soup', 'House Salad', 'Beef Sandwich', 'Shrimp Rice', 'Mushroom Pasta', 'Fish Plate', 'Egg Roll', 'Apple Pie', 'Iced Tea', 'Lamb Skewer'];
function manySeed({ restaurants = 120, dishes = 480, cities = 4, hours = 5, popular = 0 } = {}) {
  const seed = baseSeed(), shown = CITIES.slice(0, cities);
  seed.seed_id = 'unit-many-1';
  seed.zones = [...shown.map(([city, state, time_zone], i) => ({ id: 'z-' + (100 + i), name: city, city, state, tax_percent: 6 + i / 8, ...(state === 'NY' ? { service_fee_percent: 17 } : {}), ...(time_zone ? { time_zone } : {}) })), { id: 'z-9', name: 'Far Field', city: 'Far Field', state: 'NY', tax_percent: 4 }];
  seed.addresses = [
    { id: 'a-1', label: 'Home', line1: '12 Elm Street', zone_id: 'z-100' },
    { id: 'a-2', label: 'Office', line1: '400 Market Avenue', zone_id: 'z-' + (100 + Math.min(1, cities - 1)) },
    { id: 'a-9', label: 'Cabin', line1: '7 Pine Road', zone_id: 'z-9' },
  ];
  seed.restaurants = Array.from({ length: restaurants }, (_, i) => {
    const at = i % shown.length, [city, state] = shown[at], round = Math.floor(i / shown.length);
    return {
      id: 'r-' + (101 + i), name: NAMES[i % NAMES.length] + ' ' + PLACES[(i * 7 + round) % PLACES.length] + ' ' + (i + 1), street: (10 + i) + ' Example Street', city, state,
      cuisines: i % 3 ? [KINDS[(round + at * 3) % KINDS.length]] : [KINDS[(round + at * 3) % KINDS.length], KINDS[(round + at * 3 + 4) % KINDS.length]],
      price_level: i % 11 === 10 ? null : 1 + (i + round) % 4, prep_minutes: 5 + (i * 5 + round) % 26,
      zones: [{ zone_id: 'z-' + (100 + at), travel_minutes: 5 + (i * 3 + round) % 21 }],
      ...(i % hours ? {} : { hours: week([[round % 2 ? '17:00' : '11:00', '21:00']]) }), rating: i % 17 === 16 ? null : { average: Math.round(25 + (i * 7 + round) % 26) / 10, count: 10 + (i * 137) % 9000 },
      ...(popular ? { popular: Array.from({ length: popular }, (_, k) => [PLATES[(i * 3 + k) % PLATES.length] + ' ' + (i + 1), 495 + (i * 35 + k * 210) % 2400]) } : {}),
    };
  });
  seed.dishes = Array.from({ length: dishes }, (_, i) => ({
    id: 'mi-' + (2001 + i), restaurant_id: 'r-' + (101 + i % restaurants), name: PLATES[(i * 5 + Math.floor(i / restaurants)) % PLATES.length] + ' ' + (i + 1), section: 'Popular items', price_cents: 495 + (i * 35) % 2400,
  }));
  return seed;
}
function lighter(seed, cards = 20, cuisines = []) {
  const whole = seed.restaurants.filter(r => !r.popular), listed = seed.restaurants.filter(r => r.popular), home = seed.addresses[0].zone_id, chosen = new Set();
  const cooking = (list, cuisine) => list.filter(r => r.cuisines.includes(cuisine) && r.zones.some(z => z.zone_id === home));
  for (const cuisine of cuisines) {
    const own = cooking(whole, cuisine).length, others = cooking(listed, cuisine);
    if (own + others.length >= 5) for (const r of others) if (chosen.size < cards && own + cooking([...chosen], cuisine).length < 5) chosen.add(r);
  }
  for (const r of listed) if (chosen.size < cards) chosen.add(r);
  return { ...seed, restaurants: seed.restaurants.filter(r => !r.popular || chosen.has(r)) };
}

function shorter(seed, each = 10) {
  const named = new Set([...seed.orders.flatMap(o => o.lines), ...seed.cart.lines].map(line => line.item_id)), kept = new Map();
  const keep = (kind, most) => { const n = (kept.get(kind) || 0) + 1; kept.set(kind, n); return n <= most; };
  return { ...seed, dishes: seed.dishes.filter(d => [named.has(d.id), keep(d.restaurant_id, each), d.listed === false && keep('off the menu', 2), d.available === false && keep('sold out', 2), !!d.option_groups && keep('options', 2)].some(Boolean)) };
}

const option = (id, name, price_delta_cents = 0, contains = []) => ({ id, name, price_delta_cents, allergens: { contains, may_contain: [] } });
const SPICE = ['Mild', 'Medium', 'Hot'];
const CHOICES = {
  'mi-1': [
    { id: 'og-1', name: 'Spice level', required: true, min: 1, max: 1, options: SPICE.map((name, i) => option('op-' + (1 + i), name)) },
    { id: 'og-2', name: 'Add protein', required: false, min: 0, max: 2, options: [option('op-4', 'Shrimp', 300, ['crustacean shellfish']), option('op-5', 'Chicken', 200), option('op-6', 'Extra tofu', 150, ['soybeans'])] },
  ],
  'mi-2': [
    { id: 'og-3', name: 'Spice level', required: true, min: 1, max: 1, options: SPICE.map((name, i) => option('op-' + (7 + i), name)) },
    { id: 'og-4', name: 'Protein', required: true, min: 1, max: 1, options: [option('op-10', 'Chicken'), option('op-11', 'Tofu', 0, ['soybeans']), option('op-12', 'Shrimp', 300, ['crustacean shellfish'])] },
  ],
  'mi-14': [{ id: 'og-11', name: 'Add-ons', required: false, min: 0, max: 2, options: [option('op-26', 'Feta', 150, ['milk']), option('op-27', 'Extra hummus', 100, ['sesame'])] }],
  'mi-374': [{ id: 'og-10', name: 'Toppings', required: true, min: 1, max: 2, options: [option('op-23', 'Berries'), option('op-24', 'Pistachios', 0, ['tree nuts']), option('op-25', 'Cinnamon')] }],
};
const withChoices = seed => ({ ...seed, dishes: seed.dishes.map(dish => CHOICES[dish.id] ? { ...dish, option_groups: structuredClone(CHOICES[dish.id]) } : dish) });

module.exports = { baseSeed, deliveredOrder, manySeed, week, none, lighter, shorter, withChoices };
