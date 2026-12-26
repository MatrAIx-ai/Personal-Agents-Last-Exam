'use strict';
const { fail, clone } = require('./util.cjs');
const { ms, localParts, openAt } = require('./time.cjs');
const { servicePercent, SERVICE_MINIMUM } = require('./pricing.cjs');
const PAGE = 20;

const find = (list, id, what) => list.find(x => x.id === id) || fail('not_found', what + ' ' + id + ' does not exist.');
const restaurantOf = (data, id) => find(data.restaurants, id, 'Restaurant');
const listed = dish => dish.listed !== false;
const onSale = dish => dish.available !== false;
const groupsOf = dish => dish.option_groups || [];
const popularId = (restaurant, i) => 'mi-' + restaurant.id.slice(2) + '-' + (i + 1);
const withPlus = d => d.price_with_plus ? { price_with_plus: true } : {};
const popularOf = r => (r.popular || []).map(([name, price_cents, plus], i) => ({ id: popularId(r, i), restaurant_id: r.id, name, section: 'Popular items', price_cents, ...withPlus({ price_with_plus: plus }) }));
const POPULAR_ID = /^mi-(\d+)-([1-4])$/;
function popularDish(data, id) {
  const [, number, place] = POPULAR_ID.exec(id) || [], restaurant = number && data.restaurants.find(r => r.id === 'r-' + number);
  return restaurant && popularOf(restaurant)[place - 1] || null;
}
const findDish = (data, id) => data.dishes.find(d => d.id === id) || popularDish(data, id);
const dishOf = (data, id) => findDish(data, id) || fail('not_found', 'Dish ' + id + ' does not exist.');
const listedDishOf = (data, id) => { const dish = dishOf(data, id); if (!listed(dish)) fail('not_found', 'Dish ' + id + ' does not exist.'); return dish; };
function allDishes(data) {
  const held = new Set(data.dishes.map(d => d.id));
  return [...data.dishes, ...data.restaurants.flatMap(popularOf).filter(d => !held.has(d.id))];
}
function menuOf(data, restaurant) {
  const own = data.dishes.filter(d => d.restaurant_id === restaurant.id), popular = popularOf(restaurant), printed = new Set(popular.map(d => d.id));
  return [...popular.map(d => own.find(x => x.id === d.id) || d), ...own.filter(d => !printed.has(d.id))].filter(listed);
}
function restaurantsServing(data, text) {
  const held = new Set(), serving = new Set();
  for (const d of data.dishes) { held.add(d.id); if (listed(d) && lower(d.name).includes(text)) serving.add(d.restaurant_id); }
  for (const r of data.restaurants) if (r.popular && !serving.has(r.id) && r.popular.some(([name], i) => lower(name).includes(text) && !held.has(popularId(r, i)))) serving.add(r.id);
  return serving;
}
const addressOf = (data, id) => find(data.addresses, id, 'Address');
const zoneOf = (data, address) => find(data.zones, address.zone_id, 'Zone');
const zoneEntry = (restaurant, zoneId) => restaurant.zones.find(z => z.zone_id === zoneId) || null;
const servesZone = (restaurant, zoneId) => zoneEntry(restaurant, zoneId) !== null;
const estimateMinutes = (restaurant, zoneId) => restaurant.prep_minutes + zoneEntry(restaurant, zoneId).travel_minutes;

const timeZoneOf = (data, restaurant) => zoneOf(data, restaurant.zones[0]).time_zone || data.time_zone;
const statusAt = (restaurant, local) => restaurant.paused ? 'paused' : openAt(restaurant, local) ? 'open' : 'closed';
const restaurantStatus = (data, restaurant, now) => statusAt(restaurant, localParts(ms(now), timeZoneOf(data, restaurant)));
function clocks(data, now) {
  const zones = new Map(data.zones.map(z => [z.id, z.time_zone || data.time_zone])), parts = new Map();
  return restaurant => {
    const zone = zones.get(restaurant.zones[0].zone_id);
    if (!parts.has(zone)) parts.set(zone, localParts(ms(now), zone));
    return parts.get(zone);
  };
}
const pauseReason = r => r.paused ? r.pause_reason ?? null : null;
const allergens = a => ({ contains: a ? [...a.contains] : [], may_contain: a ? [...a.may_contain] : [] });
const optionView = o => ({ id: o.id, name: o.name, price_delta_cents: o.price_delta_cents, allergens: allergens(o.allergens) });
const groupView = g => ({ id: g.id, name: g.name, required: g.required, min: g.min, max: g.max, options: g.options.map(optionView) });
const menuEntry = d => ({ id: d.id, name: d.name, section: d.section, description: d.description ?? null, price_cents: d.price_cents, ...withPlus(d), available: onSale(d), allergens: allergens(d.allergens), has_options: groupsOf(d).length > 0 });

function dishRecord(d) {
  const out = { id: d.id, restaurant_id: d.restaurant_id, name: d.name, section: d.section, price_cents: d.price_cents, ...withPlus(d) };
  if (d.description) out.description = d.description;
  if (d.allergens && d.allergens.contains.length + d.allergens.may_contain.length) out.allergens = d.allergens;
  if (groupsOf(d).length) out.option_groups = d.option_groups;
  if (!listed(d)) out.listed = false;
  if (!onSale(d)) out.available = false;
  return out;
}
function restaurantRecord(r) {
  const out = { id: r.id, name: r.name, street: r.street, city: r.city, state: r.state, cuisines: r.cuisines, price_level: r.price_level };
  if (r.labels) out.labels = r.labels;
  if (r.about) out.about = r.about;
  if (r.delivery_fee_cents) out.delivery_fee_cents = r.delivery_fee_cents;
  Object.assign(out, { prep_minutes: r.prep_minutes, zones: r.zones });
  if (r.hours) out.hours = r.hours;
  out.rating = r.rating;
  if (r.popular) out.popular = r.popular;
  if (r.paused) Object.assign(out, { paused: true, pause_reason: pauseReason(r) });
  return out;
}

const deliveryFee = r => r.delivery_fee_cents || 0;
const place = r => ({ street: r.street, city: r.city, state: r.state });
const labelsOf = r => r.labels || r.cuisines;
const summary = ({ r, minutes, status }) => ({ id: r.id, name: r.name, ...place(r), cuisines: [...r.cuisines], labels: [...labelsOf(r)], price_level: r.price_level, status,
  pause_reason: pauseReason(r), delivery_fee_cents: deliveryFee(r), estimate_minutes: minutes, rating: r.rating ? clone(r.rating) : null });

const lower = text => text.toLowerCase();
const average = r => r.rating ? r.rating.average : -1;
const ratings = r => r.rating ? r.rating.count : -1;
const taking = row => row.status === 'open' ? 0 : 1;
const byName = (a, b) => a.r.name < b.r.name ? -1 : a.r.name > b.r.name ? 1 : a.r.id < b.r.id ? -1 : 1;
const ORDERS = {
  recommended: () => 0,
  rating: (a, b) => average(b.r) - average(a.r) || ratings(b.r) - ratings(a.r) || byName(a, b),
  fastest: (a, b) => taking(a) - taking(b) || a.minutes - b.minutes || byName(a, b),
};
function zonesFor(data, args) {
  if ((args.address_id === undefined) === (args.city === undefined)) fail('invalid_arguments', 'Name one place: an address or a city.');
  if (args.city === undefined) return new Set([addressOf(data, args.address_id).zone_id]);
  const zones = data.zones.filter(z => lower(z.city) === lower(args.city));
  if (!zones.length) fail('not_found', 'City ' + args.city + ' does not exist.');
  return new Set(zones.map(z => z.id));
}
const minutesIn = (r, zones) => Math.min(...r.zones.filter(z => zones.has(z.zone_id)).map(z => r.prep_minutes + z.travel_minutes));
const near = (data, zones) => data.restaurants.filter(r => r.zones.some(z => zones.has(z.zone_id))).map(r => ({ r, minutes: minutesIn(r, zones) }));

function filters(data, args, statusOf) {
  const text = args.text && lower(args.text), cuisine = args.cuisine && lower(args.cuisine);
  const serving = text && restaurantsServing(data, text);
  return {
    text: ({ r }) => !text || serving.has(r.id) || [r.name, ...r.cuisines, ...labelsOf(r)].some(words => lower(words).includes(text)),
    cuisine: ({ r }) => !cuisine || r.cuisines.some(c => lower(c) === cuisine),
    price_level: ({ r }) => !args.price_level || r.price_level === args.price_level,
    min_rating: ({ r }) => !args.min_rating || average(r) >= args.min_rating,
    max_minutes: ({ minutes }) => !args.max_minutes || minutes <= args.max_minutes,
    open_now: ({ r }) => !args.open_now || !!r.hours && statusOf(r) === 'open',
  };
}
const passing = (rows, tests, except) => { const used = Object.keys(tests).filter(k => k !== except).map(k => tests[k]); return rows.filter(row => used.every(test => test(row))); };
function tally(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  return [...counts];
}
function facetsOf(data, rows, tests) {
  const cities = new Map(data.zones.map(z => [z.city, z.state]));
  return {
    cuisines: tally(passing(rows, tests, 'cuisine').flatMap(({ r }) => r.cuisines)).map(([cuisine, count]) => ({ cuisine, count }))
      .sort((a, b) => b.count - a.count || (a.cuisine < b.cuisine ? -1 : 1)),
    price_levels: tally(passing(rows, tests, 'price_level').map(({ r }) => r.price_level).filter(level => level !== null)).map(([price_level, count]) => ({ price_level, count }))
      .sort((a, b) => a.price_level - b.price_level),
    cities: [...cities].map(([city, state]) => ({ city, state, count: passing(near(data, zonesFor(data, { city })), tests).length }))
      .filter(c => c.count).sort((a, b) => a.city < b.city ? -1 : 1),
  };
}

function search(ctx, data, args) {
  const clock = clocks(data, ctx.virtual_now), statusOf = r => statusAt(r, clock(r));
  const rows = near(data, zonesFor(data, args)), tests = filters(data, args, statusOf);
  const found = passing(rows, tests).map(row => ({ ...row, status: statusOf(row.r) })).sort(ORDERS[args.sort || 'recommended']);
  const from = args.offset || 0;
  return { restaurants: found.slice(from, from + (args.limit || PAGE)).map(summary), total: found.length, ...(args.facets ? { facets: facetsOf(data, rows, tests) } : {}) };
}

function getRestaurant(ctx, data, args) {
  const r = restaurantOf(data, args.restaurant_id), rates = new Map(data.zones.map(z => [z.id, { service_fee_percent: servicePercent(ctx.virtual_now, z), service_fee_published: z.service_fee_percent !== undefined }]));
  return {
    restaurant: { id: r.id, name: r.name, ...place(r), cuisines: [...r.cuisines], labels: [...labelsOf(r)], price_level: r.price_level, about: r.about || null, hours: r.hours ? clone(r.hours) : null, time_zone: timeZoneOf(data, r), status: restaurantStatus(data, r, ctx.virtual_now),
      pause_reason: pauseReason(r), delivery_fee_cents: deliveryFee(r), service_fee_minimum_cents: SERVICE_MINIMUM, prep_minutes: r.prep_minutes,
      zones: r.zones.map(z => ({ ...z, ...rates.get(z.zone_id) })), rating: r.rating ? clone(r.rating) : null, full_menu: !r.popular },
    menu: menuOf(data, r).map(menuEntry),
  };
}

function getItem(ctx, data, args) {
  const d = listedDishOf(data, args.item_id);
  return { item: { id: d.id, restaurant_id: d.restaurant_id, name: d.name, description: d.description ?? null, price_cents: d.price_cents, ...withPlus(d),
    available: onSale(d), allergens: allergens(d.allergens), option_groups: groupsOf(d).map(groupView) } };
}
module.exports = { search, getRestaurant, getItem, restaurantOf, findDish, dishOf, listedDishOf, allDishes, popularId, deliveryFee, listed, onSale, groupsOf, addressOf, zoneOf, timeZoneOf, servesZone, zoneEntry, estimateMinutes, restaurantStatus, dishRecord, restaurantRecord };
