'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const { compile } = require('../tests/schema-validator.cjs');
const plugin = require('../plugin.cjs');
const { totals } = require('../src/pricing.cjs');
const { localParts, ms, toIso, isOpen } = require('../src/time.cjs');
const { build, authored, HISTORY } = require('./generate-history.cjs');

const ALLERGENS = new Set(['milk', 'egg', 'fish', 'crustacean shellfish', 'tree nuts', 'peanuts', 'wheat', 'soybeans', 'sesame']);
const BRANDS = /\b(doordash|door dash|uber ?eats|grubhub|postmates|seamless|instacart|deliveroo|just eat|caviar|mcdonald'?s|starbucks|chipotle(?!\s+(?:mayo|salsa|peppers?|sauce|aioli))|domino'?s|pizza hut|subway|kfc|taco bell|panera|wendy'?s|burger king|dunkin|chick-fil-a|shake shack|sweetgreen|five guys|panda express|olive garden|papa john'?s|popeyes|in-n-out|cheesecake factory|p\.?f\.? chang'?s|nando'?s|wagamama|visa|mastercard|master card|american express|amex|discover|jcb|unionpay|diners club|maestro|coca-cola|coke|pepsi|sprite|fanta|snapple|red bull|celsius|poppi|canada dry|evian|pellegrino|acqua panna|poland spring|saratoga|topo-chico|brisk|sunkist|limca|thums up|thumbs up|essentia|nutella|oreo|reese'?s|biscoff|godiva|ferrero|m&m|nilla|funfetti|thermos|ibarra|purezza)\b/i;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const PAST = new Set(['delivered', 'cancelled']);
const ACTIVE = new Set(['submitted', 'preparing', 'picked_up']);
const MIB = 1024 * 1024;

function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach(v => strings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach(v => strings(v, out));
  return out;
}

const REBUILT = new Map();

function check(seed, { clock, binding, scenario, dataset, bytes, raw, menus }) {
  const problems = [];
  const expect = (ok, message) => { if (!ok) problems.push(message); };
  const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
  expect(seedValid(seed), 'the seed does not match its schema');
  try { plugin.validateSeed({ app_id: 'plateway', virtual_now: clock.initial_time, binding }, seed); } catch (e) { problems.push('validateSeed: ' + e.message); }
  const history = seed.orders.filter(o => HISTORY.test(o.id));
  const closedAtPlacement = seed.orders.filter(o => { const r = seed.restaurants.find(x => x.id === o.restaurant_id); return r && !isOpen(r, ms(o.mode === 'scheduled' ? o.release_at : o.placed_at), seed.time_zone); }).map(o => o.id);
  expect(closedAtPlacement.length === 0, 'every order was placed (or released) while its restaurant was open' + (closedAtPlacement.length ? ': ' + closedAtPlacement.join(', ') : ''));
  expect(history.length >= 40, 'at least forty generated history orders');
  const canonical = JSON.stringify(seed, null, 2) + '\n';
  const key = JSON.stringify(authored(seed));
  if (!REBUILT.has(key)) {
    let text = null;
    try { text = JSON.stringify(build(seed).out, null, 2) + '\n'; } catch {}
    REBUILT.set(key, text);
  }
  const rebuilt = REBUILT.get(key);
  expect(rebuilt === canonical, 'the generated history matches dev/generate-history.cjs byte for byte');
  if (raw !== undefined) expect(raw === canonical, 'the fixture file is the canonical serialisation of the seed');
  expect(seed.notices.every(n => HISTORY.test(n.id) === HISTORY.test(n.order_id)), 'history notices belong to history orders');
  const live = /\b(?:o|ol|rf|n)-\d+\b/;
  const historyText = [...history.flatMap(o => o.timeline.map(t => t.note)), ...seed.notices.filter(n => HISTORY.test(n.id)).flatMap(n => [n.title, n.body])];
  expect(historyText.every(t => !live.test(t)), 'history records name only history IDs');
  const now = ms(clock.initial_time);
  const today = localParts(now, seed.time_zone);

  expect(seed.holder && seed.holder.person_id === seed.owner_person_id, 'one account holder, the bound owner');
  const served = new Set(seed.restaurants.flatMap(r => r.zones.map(z => z.zone_id)));
  expect(seed.addresses.filter(a => served.has(a.zone_id)).length === 2, 'two addresses in served zones');
  expect(seed.addresses.filter(a => !served.has(a.zone_id)).length === 1, 'one address outside every served zone');

  const expired = c => c.exp_year * 12 + c.exp_month < Number(today.date.slice(0, 4)) * 12 + Number(today.date.slice(5, 7));
  expect(seed.cards.length === 3, 'three cards');
  expect(seed.cards.some(c => c.behavior === 'approve' && !expired(c)), 'a valid card');
  expect(seed.cards.some(c => c.behavior === 'decline' && !expired(c)), 'a declining card');
  expect(seed.cards.some(c => expired(c)), 'an expired card');

  expect(seed.restaurants.length === 6, 'six restaurants');
  expect(new Set(seed.restaurants.map(r => r.cuisines[0])).size === 6, 'six different lead cuisines');
  const pauses = [].concat(scenario).filter(e => e.operation === 'restaurant.status_changed' && e.payload.status === 'paused');
  expect(pauses.length > 0 && pauses.every(e => { const r = seed.restaurants.find(x => x.id === e.payload.restaurant_id); return r && !r.paused && ms(e.at) >= now && isOpen(r, ms(e.at), seed.time_zone); }), 'the scenario pauses a restaurant while it is open, at or after the seed clock');
  const spans = seed.restaurants.flatMap(r => Object.values(r.hours).flat());
  expect(spans.some(([start, end]) => end <= start), 'a restaurant open past midnight');


  const withdrawn = require('../dataset/observed.cjs').withdrawn(menus).list;
  expect(seed.dishes.length === menus.dishes.length + withdrawn.length, 'one dish for each dish on the observed menus and one for each dish withdrawn before them');
  expect(seed.dishes.slice(menus.dishes.length).every((d, i) => d.name === withdrawn[i].name && d.section === withdrawn[i].section && d.price_cents === withdrawn[i].price_cents && d.listed === false), 'every withdrawn dish carries the name, section and price of the last copy that lists it and is off the menu at the fixture clock');
  expect(seed.dishes.slice(0, menus.dishes.length).every(d => d.listed === true), 'every dish of the observed menus is listed at the fixture clock');
  expect(seed.restaurants.every(r => seed.dishes.filter(d => d.restaurant_id === r.id).length >= 4), 'every restaurant has a menu');
  expect(new Set(seed.restaurants.map(r => seed.dishes.filter(d => d.restaurant_id === r.id).length)).size >= 4, 'menus of at least four different lengths');
  expect(seed.restaurants.every(r => new Set(seed.dishes.filter(d => d.restaurant_id === r.id).map(d => d.section)).size >= 3), 'every menu has at least three named sections');
  const offPage = seed.restaurants.flatMap(r => { const seen = menus.restaurants.find(x => x.restaurant_id === r.id); return seen ? Object.keys(r.hours).filter(day => JSON.stringify(r.hours[day]) !== JSON.stringify(seen.order_hours[day])).map(day => r.id + ' ' + day) : []; });
  expect(offPage.length === 0, 'every restaurant keeps the order hours its store page showed: ' + offPage.join(', '));
  expect(seed.dishes.filter(d => d.option_groups.length).length >= 12, 'option groups on many dishes');
  expect(seed.dishes.some(d => d.option_groups.some(g => g.required)), 'a required option group');
  expect(seed.dishes.some(d => d.option_groups.some(g => g.options.some(o => o.allergens.contains.some(a => !d.allergens.contains.includes(a))))), 'an option that adds an allergen');
  expect(seed.dishes.some(d => d.allergens.may_contain.length), 'a may_contain declaration');
  const declared = seed.dishes.flatMap(d => [d.allergens, ...d.option_groups.flatMap(g => g.options.map(o => o.allergens))]).flatMap(a => [...a.contains, ...a.may_contain]);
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
  expect(past.some(o => o.fees.small_order_cents > 0), 'an order with the small-order fee');
  expect(seed.dishes.some(d => !d.available), 'a sold-out dish');
  expect(seed.orders.filter(o => ACTIVE.has(o.status)).length === 1, 'one order in progress');
  for (const o of seed.orders) {
    const t = totals(o.lines, o.fees.delivery_cents, o.tip_cents, o.placed_at);
    expect(t.total_cents === o.total_cents && t.total_cents === o.charge.amount_cents && t.tax_cents === o.tax_cents && t.service_cents === o.fees.service_cents && t.small_order_cents === o.fees.small_order_cents, 'order ' + o.id + ' total recomputes');
    expect(o.refunds.reduce((s, r) => s + r.amount_cents, 0) <= o.charge.amount_cents, 'order ' + o.id + ' refunds within the charge');
  }

  const all = strings(seed);
  const dates = all.filter(s => ISO.test(s)).map(s => localParts(ms(s), seed.time_zone).date).sort();
  expect(dates[0] >= '2025-01-01' && dates[0] < '2025-02-01', 'history starts in January 2025');
  const timeline = strings(authored(seed)).filter(s => ISO.test(s));
  expect(timeline.every(s => localParts(ms(s), seed.time_zone).date >= '2026-01-01'), 'every task-timeline date on or after 2026-01-01');
  expect(all.filter(s => ISO.test(s)).every(s => s.slice(-6) === toIso(ms(s), seed.time_zone).slice(-6)), 'every time written with the zone offset in force');
  expect(bytes < MIB, 'fixture under 1 MiB');
  expect(!all.some(s => BRANDS.test(s)), 'no real brands');
  expect(dataset.expected_counts.records === plugin.records(seed).length, 'dataset record count matches');
  return problems;
}

function load() {
  const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  return {
    seed: read('fixtures/minimal.json'),
    options: {
      clock: read('fixtures/clock.json'), binding: read('fixtures/binding.json'), scenario: read('examples/scenario.json'),
      dataset: read('contribution/dataset.json'), menus: read('dataset/menus.json'), bytes: fs.statSync(path.join(root, 'fixtures/minimal.json')).size, raw: fs.readFileSync(path.join(root, 'fixtures/minimal.json'), 'utf8'),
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
