'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const { compile } = require('../tests/schema-validator.cjs');
const plugin = require('../plugin.cjs');
const { totals, SERVICE_MINIMUM } = require('../src/pricing.cjs');
const { localParts, ms, toIso, isOpen } = require('../src/time.cjs');
const { zoneOf, timeZoneOf, onSale, groupsOf } = require('../src/catalog.cjs');
const { build, authored, HISTORY } = require('./generate-history.cjs');
const { seedText } = require('../dataset/lib.cjs');

const ALLERGENS = new Set(['milk', 'egg', 'fish', 'crustacean shellfish', 'tree nuts', 'peanuts', 'wheat', 'soybeans', 'sesame']);
const NETWORKS = /\b(visa|mastercard|master card|american express|amex|discover|jcb|unionpay|diners club|maestro)\b/i;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const PAST = new Set(['delivered', 'cancelled']);
const ACTIVE = new Set(['submitted', 'preparing', 'picked_up']);
const LARGEST = 1950000;
const STARS = [4.5, 4.6, 4.7, 4.8, 4.9];
const CODED = /\b(?:o|ol|rf|n)-h?\d+\b|\b\d{1,2}:\d{2}\b(?! [AP]M\b)|\d{4}-\d{2}-\d{2}/;

function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach(v => strings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach(v => strings(v, out));
  return out;
}

const declaredOn = dish => dish.allergens || { contains: [], may_contain: [] };

function check(seed, { clock, binding, scenario, dataset, raw, menus, places, history: rebuild = true }) {
  const problems = [];
  const expect = (ok, message) => { if (!ok) problems.push(message); };
  const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
  expect(seedValid(seed), 'the seed does not match its schema');
  try { plugin.validateSeed({ app_id: 'plateway', virtual_now: clock.initial_time, binding }, seed); } catch (e) { problems.push('validateSeed: ' + e.message); }
  const history = seed.orders.filter(o => HISTORY.test(o.id));
  const closedAtPlacement = seed.orders.filter(o => { const r = seed.restaurants.find(x => x.id === o.restaurant_id); return r && !isOpen(r, ms(o.mode === 'scheduled' ? o.release_at : o.placed_at), timeZoneOf(seed, r)); }).map(o => o.id);
  expect(closedAtPlacement.length === 0, 'every order was placed (or released) while its restaurant was open' + (closedAtPlacement.length ? ': ' + closedAtPlacement.join(', ') : ''));
  expect(history.length >= 40, 'at least forty generated history orders');
  const canonical = seedText(seed);
  if (rebuild) {
    let rebuilt = null;
    try { rebuilt = seedText(build(seed).out); } catch {}
    expect(rebuilt === canonical, 'the generated history matches dev/generate-history.cjs byte for byte');
  }
  if (raw !== undefined) expect(raw === canonical, 'the fixture file is the canonical serialisation of the seed');
  expect(seed.notices.every(n => HISTORY.test(n.id) === HISTORY.test(n.order_id)), 'history notices belong to history orders');
  const misnamed = seed.notices.filter(n => { const o = seed.orders.find(x => x.id === n.order_id), r = o && seed.restaurants.find(x => x.id === o.restaurant_id); return !r || !n.body.startsWith('Your order from ' + r.name); }).map(n => n.id);
  expect(misnamed.length === 0, 'every notice names the restaurant of its order' + (misnamed.length ? ': ' + misnamed.join(', ') : ''));
  const coded = seed.notices.filter(n => CODED.test(n.title + ' ' + n.body)).map(n => n.id);
  expect(coded.length === 0, 'no notice has an ID, a time without AM or PM or a date in digits' + (coded.length ? ': ' + coded.join(', ') : ''));
  const live = /\b(?:o|ol|rf|n)-\d+\b/;
  expect(history.every(o => o.timeline.every(t => !live.test(t.note))), 'history records name only history IDs');
  const now = ms(clock.initial_time);
  const today = localParts(now, seed.time_zone);

  expect(seed.holder && seed.holder.person_id === seed.owner_person_id, 'one account holder, the bound owner');
  const served = new Set(seed.restaurants.flatMap(r => r.zones.map(z => z.zone_id)));
  const cities = seed.addresses.map(a => zoneOf(seed, a).city), lived = seed.addresses.filter(a => zoneOf(seed, a).city === 'New York');
  expect(lived.length === 2 && lived.every(a => served.has(a.zone_id)), 'two addresses in New York, in served zones');
  expect(['Brooklyn', 'Boston', 'Philadelphia'].every(city => cities.filter(c => c === city).length === 1), 'one address each in Brooklyn, Boston and Philadelphia');
  expect(seed.addresses.filter(a => a.label === 'Lake cabin' && !served.has(a.zone_id)).length === 1, 'one address outside every served zone');
  expect(seed.zones.every(z => (z.time_zone || seed.time_zone) === seed.time_zone || !seed.addresses.some(a => a.zone_id === z.id)), 'every address keeps the time zone of the account');

  const expired = c => c.exp_year * 12 + c.exp_month < Number(today.date.slice(0, 4)) * 12 + Number(today.date.slice(5, 7));
  expect(seed.cards.length === 3, 'three cards');
  expect(seed.cards.some(c => c.behavior === 'approve' && !expired(c)), 'a valid card');
  expect(seed.cards.some(c => c.behavior === 'decline' && !expired(c)), 'a declining card');
  expect(seed.cards.some(c => expired(c)), 'an expired card');

  const whole = seed.restaurants.filter(r => !r.popular), cards = seed.restaurants.filter(r => r.popular), values = new Map();
  expect(whole.length === 6 && cards.length === places.cards.length, 'six restaurants with a whole menu and every restaurant that is known from a card or from the top of its page');
  expect(new Set(whole.map(r => r.cuisines[0])).size === 6, 'six different lead cuisines among the whole menus');
  const twice = r => places.printed_twice.filter(row => row.id === r.id).length;
  const timed = new Set(places.cards.filter(c => c.hours_page).map(c => c.id));
  expect(cards.every(r => r.popular.length === 4 - twice(r)), 'every one of these has four dishes, one less where its card prints a dish twice');
  expect(cards.every(r => (r.hours !== undefined) === timed.has(r.id)), 'and hours only where a page of its own gives them');
  expect(cards.every(r => new Set(r.popular.map(pair => JSON.stringify(pair))).size === r.popular.length), 'no dish stands twice on a card');
  for (const r of seed.restaurants) for (const value of [r.city, ...r.cuisines, 'price level ' + r.price_level, ...STARS.filter(s => r.rating && r.rating.average >= s).map(s => 'over ' + s)]) values.set(value, (values.get(value) || 0) + 1);
  const few = [...values].filter(([, count]) => count < 5).map(([value, count]) => value + ' ' + count);
  expect(few.length === 0, 'at least five restaurants for every value of a filter' + (few.length ? ': ' + few.join(', ') : ''));
  const pauses = [].concat(scenario).filter(e => e.operation === 'restaurant.status_changed' && e.payload.status === 'paused');
  expect(pauses.length > 0 && pauses.every(e => { const r = seed.restaurants.find(x => x.id === e.payload.restaurant_id); return r && !r.paused && ms(e.at) >= now && isOpen(r, ms(e.at), timeZoneOf(seed, r)); }), 'the scenario pauses a restaurant while it is open, at or after the seed clock');
  const spans = whole.flatMap(r => Object.values(r.hours).flat());
  expect(spans.some(([start, end]) => end <= start), 'a restaurant open past midnight');

  const withdrawn = require('../dataset/observed.cjs').withdrawn(menus).list;
  expect(seed.dishes.length === menus.dishes.length + withdrawn.length, 'one dish for each dish on the observed menus and one for each dish withdrawn before them');
  expect(seed.dishes.slice(menus.dishes.length).every((d, i) => d.name === withdrawn[i].name && d.section === withdrawn[i].section && d.price_cents === withdrawn[i].price_cents && d.listed === false), 'every withdrawn dish carries the name, section and price of the last copy that lists it and is off the menu at the fixture clock');
  expect(seed.dishes.slice(0, menus.dishes.length).every(d => d.listed === undefined), 'every dish of the observed menus is listed at the fixture clock');
  expect(seed.dishes.every(d => whole.some(r => r.id === d.restaurant_id)) && whole.every(r => seed.dishes.some(d => d.restaurant_id === r.id)), 'the whole menus hold every dish of the seed');
  expect(new Set(whole.map(r => seed.dishes.filter(d => d.restaurant_id === r.id).length)).size >= 4, 'menus of at least four different lengths');
  expect(whole.every(r => new Set(seed.dishes.filter(d => d.restaurant_id === r.id).map(d => d.section)).size >= 3), 'every whole menu has at least three named sections');
  const offPage = whole.flatMap(r => { const seen = menus.restaurants.find(x => x.restaurant_id === r.id); return seen ? Object.keys(r.hours).filter(day => JSON.stringify(r.hours[day]) !== JSON.stringify(seen.order_hours[day])).map(day => r.id + ' ' + day) : []; });
  expect(offPage.length === 0, 'every restaurant keeps the order hours its store page showed: ' + offPage.join(', '));
  expect(seed.dishes.filter(d => groupsOf(d).length).length >= 12, 'option groups on many dishes');
  expect(seed.dishes.some(d => groupsOf(d).some(g => g.required)), 'a required option group');
  expect(seed.dishes.some(d => groupsOf(d).some(g => g.options.some(o => o.allergens.contains.some(a => !declaredOn(d).contains.includes(a))))), 'an option that adds an allergen');
  expect(seed.dishes.some(d => declaredOn(d).may_contain.length), 'a may_contain declaration');
  const declared = seed.dishes.flatMap(d => [declaredOn(d), ...groupsOf(d).flatMap(g => g.options.map(o => o.allergens))]).flatMap(a => [...a.contains, ...a.may_contain]);
  expect(declared.every(a => ALLERGENS.has(a)), 'only the nine listed allergens');

  const past = seed.orders.filter(o => PAST.has(o.status) && ms(o.placed_at) < now && !HISTORY.test(o.id));
  expect(past.length === 10, 'ten past orders in the task timeline');
  expect(past.every(o => o.lines.length > 0 && o.charge.amount_cents > 0), 'past orders carry receipts');
  expect(past.some(o => o.lines.some(l => l.label)), 'a labelled line');
  const labels = seed.orders.flatMap(o => o.lines.map(l => l.label).filter(Boolean));
  expect(labels.every(x => labels.filter(y => y === x).length * 3 <= labels.length), 'no receipt label on more than a third of the labelled lines');
  expect(seed.orders.filter(o => o.rating && !HISTORY.test(o.id)).length === 4, 'four ratings in the task timeline');
  expect(seed.orders.filter(o => o.status === 'scheduled').length === 1, 'one scheduled order');
  expect(past.some(o => o.cancellation && o.cancellation.reason === 'rejected'), 'a rejected order');
  expect(past.some(o => o.lines.some(l => l.report)), 'a reported line');
  expect(past.some(o => o.lines.some(l => l.removed && l.removed_reason === 'unavailable')), 'a line removed as unavailable');
  expect(past.some(o => o.fees.service_cents === SERVICE_MINIMUM), 'an order with the smallest service fee');
  expect(seed.dishes.some(d => !onSale(d)), 'a sold-out dish');
  expect(seed.orders.filter(o => ACTIVE.has(o.status)).length === 1, 'one order in progress');
  for (const o of seed.orders) {
    const t = totals(o.lines, o.fees.delivery_cents, o.tip_cents, o.placed_at, zoneOf(seed, seed.addresses.find(a => a.id === o.address_id)));
    expect(t.total_cents === o.total_cents && t.total_cents === o.charge.amount_cents && t.tax_cents === o.tax_cents && t.service_cents === o.fees.service_cents, 'order ' + o.id + ' total recomputes');
    expect(o.refunds.reduce((s, r) => s + r.amount_cents, 0) <= o.charge.amount_cents, 'order ' + o.id + ' refunds within the charge');
  }

  const all = strings(seed);
  const dates = all.filter(s => ISO.test(s)).map(s => localParts(ms(s), seed.time_zone).date).sort();
  expect(dates[0] >= '2025-01-01' && dates[0] < '2025-02-01', 'history starts in January 2025');
  const timeline = strings(authored(seed)).filter(s => ISO.test(s));
  expect(timeline.every(s => localParts(ms(s), seed.time_zone).date >= '2026-01-01'), 'every task-timeline date on or after 2026-01-01');
  expect(all.filter(s => ISO.test(s)).every(s => s.slice(-6) === toIso(ms(s), seed.time_zone).slice(-6)), 'every time written with the zone offset in force');
  expect(Buffer.byteLength(JSON.stringify(seed)) < LARGEST, 'the seed under 1,950,000 bytes without white space');
  expect(!seed.cards.some(c => NETWORKS.test(c.brand)), 'no real card network');
  expect(dataset.expected_counts.records === plugin.records(seed).length, 'dataset record count matches');
  return problems;
}

function load() {
  const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  return {
    seed: read('fixtures/minimal.json'),
    options: {
      clock: read('fixtures/clock.json'), binding: read('fixtures/binding.json'), scenario: read('examples/scenario.json'),
      dataset: read('contribution/dataset.json'), menus: read('dataset/menus.json'), places: read('dataset/restaurants.json'), raw: fs.readFileSync(path.join(root, 'fixtures/minimal.json'), 'utf8'),
    },
  };
}

if (require.main === module) {
  const { seed, options } = load();
  const problems = check(seed, options);
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log('fixture ok: ' + seed.restaurants.length + ' restaurants, ' + seed.dishes.length + ' dishes, ' + seed.orders.length + ' orders');
}
module.exports = { check, load };
