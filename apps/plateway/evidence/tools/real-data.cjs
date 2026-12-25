'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const appDir = path.resolve(__dirname, '..', '..');
const lib = require(path.join(appDir, 'dataset', 'lib.cjs'));
const observed = require(path.join(appDir, 'dataset', 'observed.cjs'));
const { ms } = require(path.join(appDir, 'src', 'time.cjs'));
const { servicePercent } = require(path.join(appDir, 'src', 'pricing.cjs'));
const { listed, deliveryFee, dishRecord, restaurantRecord, popularId } = require(path.join(appDir, 'src', 'catalog.cjs'));

const DIR = 'evidence/data/';
const MENUS = 'dataset/menus.json', PLACES = 'dataset/restaurants.json', CHOICES = 'dataset/options.json', COLLECTION = 'dataset/collection.json';
const { LISTS, SEARCHES, STORES } = observed, TAXES = 'src-tax-2026';
const LABELS = ['real', 'mixed', 'filled', 'synthetic'];
const SEEDS = [
  { id: 'fixture', from: 'fixtures/minimal.json', view: DIR + 'seeds/fixture.json', clock: lib.REFERENCE, about: 'the task fixture, which the pages, the layout pairs and the workflow pictures show' },
  { id: 'dataset', from: lib.FILES.full, view: DIR + 'seeds/dataset.json', clock: lib.END, about: 'the delivery dataset at the end of its window; a Task loads a selection of it' },
];
const CARDS = { view: DIR + 'seeds/cards.json', from: SEEDS.map(s => s.from), clock: lib.REFERENCE, about: 'the listed restaurants, which have no whole menu, and their dishes; they are the same in both seeds' };
const MONTHS = { view: DIR + 'seeds/by-month.json', from: [lib.FILES.base, lib.FILES.replay], clock: lib.END, about: 'what the App shows of the six whole menus on the 15th of each month at 12:00, from the same dataset, and the rates of each city' };
const TEXTS_OF = [lib.FILES.base, lib.FILES.replay, MENUS, PLACES, CHOICES];
const CITED_IN = { [MENUS]: ['sources'], [PLACES]: ['pages', 'searches'] };
const LOCAL = ['local_collection', 'leak_scan'];
const SHAPE = {
  restaurant: { path: 'restaurants', id_field: 'id', date_field: null, catalogue: true, filters: ['city', 'price_level'], text_fields: ['about'], text_policy: 'rewritten', public_fields: ['name', 'street', 'city', 'state'] },
  dish: { path: 'dishes', id_field: 'id', date_field: null, text_fields: ['description'], text_policy: 'rewritten', facts_only_fields: ['name', 'section', 'price_cents'], public_fields: ['name', 'section'] },
  menu_section: { path: 'menu_sections', id_field: 'record_id', date_field: 'date', text_fields: ['section'], text_policy: 'facts-only', public_fields: ['section'] },
  opening_hours: { path: 'opening_hours', id_field: 'record_id', date_field: 'date' },
  store_rating: { path: 'store_ratings', id_field: 'record_id', date_field: 'date' },
  service_fee_rate: { path: 'service_fee_rates', id_field: 'record_id', date_field: 'date', public_fields: ['city', 'state'] },
  tax_rate: { path: 'tax_rates', id_field: 'record_id', date_field: null, public_fields: ['city', 'state'] },
  delivery_fee: { path: 'delivery_fees', id_field: 'record_id', date_field: 'date' },
  order: { path: 'orders', id_field: 'id', date_field: 'placed_at' },
  order_line: { path: 'order_lines', id_field: 'id', date_field: 'placed_at' },
  refund: { path: 'refunds', id_field: 'id', date_field: 'at' },
  rating: { path: 'ratings', id_field: 'record_id', date_field: 'at' },
  line_report: { path: 'line_reports', id_field: 'record_id', date_field: 'at' },
  notice: { path: 'notices', id_field: 'id', date_field: 'at' },
  cart_line: { path: 'cart.lines', id_field: 'id', date_field: null },
  holder: { path: 'holders', id_field: 'person_id', date_field: null, people_fields: ['name'], people: 'invented' },
  address: { path: 'addresses', id_field: 'id', date_field: null },
  delivery_zone: { path: 'zones', id_field: 'id', date_field: null },
  payment_card: { path: 'cards', id_field: 'id', date_field: null },
};
const PUBLIC = ['restaurant', 'dish', 'menu_section', 'opening_hours', 'store_rating', 'service_fee_rate', 'tax_rate', 'delivery_fee'];
const MONTHLY = ['menu_section', 'opening_hours', 'store_rating', 'service_fee_rate', 'delivery_fee'];
const APART = [...MONTHLY, 'tax_rate'];
const PRIVATE = {
  order: 'A person\'s orders are private. The App writes these while the dataset replays them.',
  order_line: 'What a person ordered is private. Each line names a dish of the menu at the price the App showed that day.',
  refund: 'A person\'s refunds are private. The App writes them from its own rules.',
  rating: 'The rating the account holder gave an order is theirs and invented. The ratings the pages print are in the kinds restaurant and store_rating; reviews were not read.',
  line_report: 'A report about an order line is between the account holder and the service.',
  notice: 'Notices about a person\'s orders are private. The App writes their text.',
  cart_line: 'A cart is private. It is empty in both seeds.',
  holder: 'The account holder is an invented person.',
  address: 'A person\'s addresses are private. The streets are invented.',
  delivery_zone: 'The App\'s own zones, which stand for distance. The pages publish no zone, only a number of minutes. The rates of a zone\'s city are public and are the kinds service_fee_rate and tax_rate.',
  payment_card: 'A person\'s payment cards are private. The numbers are test numbers.',
};
const FIELD_WORDS = { status: 'paused' };
const COLLECTED_AS = {
  restaurant: 'one record per store and source: the stores on the cards of the list pages, those on the cards of the saved searches and beside the six store pages, and those of the other store pages. A store on several cards of one source counts once',
  dish: 'one record per dish on each store page, so a dish on five copies of a page counts five times, up to four per store of the list pages, and each different dish on the cards of the saved searches',
  menu_section: 'one record per section on each store page, without the popularity section',
  opening_hours: 'one record per store page and weekday, from the hours in which the store takes orders',
  store_rating: 'one record per store page; one store prints 0 ratings',
  service_fee_rate: 'one record per store page that prints the rate',
  tax_rate: 'one record per city and page of a revenue office',
  delivery_fee: 'one record per store page: the fee line of its header',
};
const FROM = { 'the store pages of the six and their archived copies': id => /^src-r\d-/.test(id), 'cards of the saved searches': id => id === SEARCHES, 'cards of the list pages': id => id === LISTS, 'other store pages': id => id === STORES, 'pages of revenue offices': id => id === TAXES };

const read = rel => JSON.parse(fs.readFileSync(path.join(appDir, rel), 'utf8'));
const sha256 = rel => crypto.createHash('sha256').update(fs.readFileSync(path.join(appDir, rel))).digest('hex');
const n = x => x.toLocaleString('en-US');
const dig = (o, p) => p.split('.').reduce((v, k) => v[k], o);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const tally = list => Object.fromEntries(LABELS.map(l => [l, list.filter(x => x === l).length]));
const cell = v => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map(r => '| ' + r.map(cell).join(' | ') + ' |')];
const empty = kinds => Object.fromEntries(kinds.map(k => [SHAPE[k].path, []]));

const whole = restaurants => restaurants.filter(r => !r.popular), onCard = restaurants => restaurants.filter(r => r.popular);
function viewOf(seed, source) {
  const { holder, orders, restaurants, ...rest } = seed;
  return {
    derived_from: source.from,
    ...rest,
    holders: [holder],
    restaurants: whole(restaurants),
    orders: orders.map(({ lines, refunds, rating, ...o }) => o),
    order_lines: orders.flatMap(o => o.lines.map(({ report, ...l }) => ({ order_id: o.id, placed_at: o.placed_at, ...l }))),
    line_reports: orders.flatMap(o => o.lines.filter(l => l.report).map(l => ({ record_id: 'report-' + l.id, line_id: l.id, ...l.report }))),
    refunds: orders.flatMap(o => o.refunds.map(r => ({ order_id: o.id, ...r }))),
    ratings: orders.filter(o => o.rating).map(o => ({ record_id: 'rating-' + o.id, order_id: o.id, ...o.rating })),
    ...empty(APART),
  };
}
const nothing = () => ({ ...empty(Object.keys(SHAPE).filter(k => k !== 'cart_line')), cart: { lines: [] } });
function cardsOf(seed) {
  const listed = onCard(seed.restaurants);
  return { derived_from: CARDS.from, about: CARDS.about, ...nothing(), restaurants: listed.map(({ popular, ...r }) => r), dishes: listed.flatMap(r => r.popular.map(([name, price_cents, plus], i) => ({ id: popularId(r, i), restaurant_id: r.id, name, price_cents, ...(plus ? { price_with_plus: true } : {}) }))) };
}

function seedOf(view, cards) {
  const { derived_from, holders, restaurants, orders, order_lines, line_reports, refunds, ratings, ...rest } = view;
  for (const k of APART) delete rest[SHAPE[k].path];
  const grouped = (list, key) => { const m = new Map(); for (const r of list) m.set(r[key], [...(m.get(r[key]) || []), r]); return id => m.get(id) || []; };
  const linesOf = grouped(order_lines, 'order_id'), reportOf = grouped(line_reports, 'line_id'), refundsOf = grouped(refunds, 'order_id'), ratingOf = grouped(ratings, 'order_id'), cardOf = grouped(cards.dishes, 'restaurant_id');
  const line = ({ order_id, placed_at, ...l }) => { const [one] = reportOf(l.id); if (!one) return { ...l, report: null }; const { record_id, line_id, ...report } = one; return { ...l, report }; };
  const rating = id => { const [one] = ratingOf(id); if (!one) return null; const { record_id, order_id, ...r } = one; return r; };
  return {
    ...rest,
    holder: holders[0],
    restaurants: [...restaurants, ...cards.restaurants.map(r => ({ ...r, popular: cardOf(r.id).map(d => [d.name, d.price_cents, ...(d.price_with_plus ? ['+'] : [])]) }))],
    orders: orders.map(o => ({ ...o, lines: linesOf(o.id).map(line), refunds: refundsOf(o.id).map(({ order_id, ...r }) => r), rating: rating(o.id) })),
  };
}

const SETS = {
  'menu_item.price_changed': ['item', 'price_cents'], 'menu_item.listing_changed': ['item', 'listed'], 'menu_item.description_changed': ['item', 'description'], 'menu_item.section_changed': ['item', 'section'],
  'menu_item.renamed': ['item', 'name'], 'menu_item.availability_changed': ['item', 'available'], 'restaurant.hours_changed': ['restaurant', 'hours'], 'restaurant.rating_changed': ['restaurant', 'rating'],
};
function statesOf(files) {
  const at = lib.months().map(m => lib.localIso(m + '-15', 12 * 60)), out = [];
  const dishes = new Map(files.base.dishes.map(d => [d.id, dishRecord(d)])), restaurants = new Map(whole(files.base.restaurants).map(r => [r.id, restaurantRecord(r)]));
  const keep = () => out.push({ at: at[out.length], dishes: [...dishes.values()].map(d => ({ ...d })), restaurants: [...restaurants.values()].map(r => ({ ...r })) });
  for (const step of files.replay.steps) {
    while (out.length < at.length && ms(step.at) >= ms(at[out.length])) keep();
    const set = SETS[step.operation];
    if (!set) { assert.ok(!/^(menu_item|restaurant)\./.test(step.operation || '') || step.operation === 'restaurant.status_changed', step.operation + ' is a catalogue change this tool does not know'); continue; }
    const [rows, id, record] = set[0] === 'item' ? [dishes, step.payload.item_id, dishRecord] : [restaurants, step.payload.restaurant_id, restaurantRecord];
    rows.set(id, record({ ...rows.get(id), [set[1]]: step.payload[set[1]] }));
  }
  while (out.length < at.length) keep();
  assert.deepEqual([...dishes.values()], files.full.dishes, 'the catalogue changes of the replay lead to the dishes of ' + lib.FILES.full);
  for (const r of whole(files.full.restaurants)) assert.deepEqual([restaurants.get(r.id).hours, restaurants.get(r.id).rating], [r.hours, r.rating], r.id + ' ends with the hours and the rating of ' + lib.FILES.full);
  return out;
}

const slug = text => text.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function monthsOf(states, zones) {
  const out = empty(PUBLIC);
  for (const { at, dishes, restaurants } of states) {
    const date = at.slice(0, 10), month = at.slice(0, 7), used = new Set();
    const held = new Map();
    for (const d of dishes) if (listed(d)) { const key = d.restaurant_id + '\n' + d.section; held.set(key, [...(held.get(key) || []), [d.id, d.price_cents]]); }
    for (const [key, list] of held) {
      const [rid, section] = key.split('\n'), base = 'section-' + rid + '-' + month + '-' + slug(section);
      let id = base;
      for (let k = 2; used.has(id); k++) id = base + '-' + k;
      used.add(id);
      out.menu_sections.push({ record_id: id, date, restaurant_id: rid, section, dishes: list });
    }
    for (const r of restaurants) {
      for (const day of observed.DAY_KEYS) out.opening_hours.push({ record_id: 'hours-' + r.id + '-' + month + '-' + day, date, restaurant_id: r.id, day, hours: r.hours[day] });
      out.store_ratings.push({ record_id: 'store-rating-' + r.id + '-' + month, date, restaurant_id: r.id, rating: r.rating });
      out.service_fee_rates.push({ record_id: 'service-fee-' + r.id + '-' + month, date, restaurant_id: r.id, percent: servicePercent(at, zones.get(r.zones[0].zone_id)) });
      out.delivery_fees.push({ record_id: 'delivery-fee-' + r.id + '-' + month, date, restaurant_id: r.id, delivery_fee_cents: deliveryFee(r) });
    }
  }
  return out;
}

const newest = pages => pages.reduce((a, b) => (!a || b.page_of > a.page_of ? b : a), null);
function ratesOf(places, collection) {
  const cities = [...new Map(places.zones.map(z => [z.city, z])).values()], out = { service_fee_rate: [], tax_rate: [] }, behind = new Map();
  for (const zone of cities) {
    const { city, state } = zone, percent = servicePercent(lib.END, zone), prints = p => p.service_fee_percent_shown === percent;
    const own = newest(collection.store_pages.filter(p => p.city === city && prints(p))), other = newest(collection.store_pages.filter(p => p.city !== city && prints(p)));
    assert.ok(own || other && collection.store_pages.every(p => prints(p) || ['New York', 'Brooklyn'].includes(p.city)), city + ': a store page of the city, or every page outside New York, prints ' + percent + '%');
    const fee = { record_id: 'service-fee-' + slug(city), date: lib.localDate((own || other).page_of), city, state, percent };
    out.service_fee_rate.push(fee);
    behind.set(fee.record_id, own ? { page: own } : { others: true });
    const rate = collection.tax_rates.find(t => t.city === city && t.state === state), page = collection.tax_pages.find(p => p.cities.includes(city));
    assert.equal(rate.percent, zone.tax_percent, city + ': the zone has the rate of ' + COLLECTION);
    const tax = { record_id: 'tax-' + slug(city), city, state, percent: rate.percent };
    out.tax_rate.push(tax);
    behind.set(tax.record_id, { page, rate });
  }
  return { rates: out, behind };
}

const HASH = /^[0-9a-f]{64}$/;
function valuesOf(v, out = new Set()) {
  if (typeof v === 'number' || (typeof v === 'string' && !HASH.test(v))) out.add(v);
  else if (v && typeof v === 'object') Object.values(v).forEach(x => valuesOf(x, out));
  return out;
}
function textsOf(seeds) {
  const said = new Set();
  for (const s of seeds) valuesOf(s.seed, said);
  return TEXTS_OF.map(file => { const records = Object.fromEntries(Object.entries(read(file)).filter(([key]) => !(CITED_IN[file] || []).includes(key))), values = [...valuesOf(records)].filter(v => !said.has(v)); values.forEach(v => said.add(v)); return { file, values }; });
}

function writeView(view) {
  const entry = (k, v) => JSON.stringify(k) + ': ' + (Array.isArray(v) && v.length ? '[\n' + v.map(r => '  ' + JSON.stringify(r)).join(',\n') + '\n]' : JSON.stringify(v));
  return '{\n' + Object.entries(view).map(([k, v]) => entry(k, v)).join(',\n') + '\n}\n';
}

function judge(menus, ids) {
  const context = observed.context(menus, ids), lines = context.lines;
  const cited = new Map(menus.sources.map(s => [s.source_id, s]));
  const from = o => { const s = cited.get(o.source_id); return { source_id: o.source_id, collected_at: s.collected_at, page_sha256: s.page_sha256, ...(o.kind === 'page' ? { page_sha256_covers: s.page_sha256_covers } : {}), page_of: o.date }; };
  const shownRate = new Map([...menus.restaurants, ...menus.earlier].map(x => [x.source_id, Number(((x.service_fee_shown || '').match(/^(\d+)%/) || [])[1]) || null]));
  const rowOf = (id, o) => o.listed.get(context.index.get(id));
  const pagesOf = rid => lines[rid], governs = (rid, at) => context.governed(rid, at) || lines[rid][0];
  const ratePages = rid => lines[rid].filter(o => shownRate.get(o.source_id));
  const rateGoverns = (rid, at) => { const list = ratePages(rid); return ms(at) >= ms(list[0].at) ? observed.governing(list, at) : list[0]; };
  const lists = (o, s) => same([...o.listed].filter(([, row]) => row.section === s.section).map(([slot]) => context.ids[slot]).sort(), s.dishes.map(d => d[0]).sort());
  const shows = {
    menu_section: (s, o) => lists(o, s),
    opening_hours: (h, o) => same(o.hours[h.day], h.hours),
    store_rating: (r, o) => same(o.rating, r.rating),
    service_fee_rate: (f, o) => shownRate.get(o.source_id) === f.percent,
    delivery_fee: () => false,
  };
  const standing = (kind, row, at) => {
    const pages = kind === 'service_fee_rate' ? ratePages(row.restaurant_id) : pagesOf(row.restaurant_id), held = (kind === 'service_fee_rate' ? rateGoverns : governs)(row.restaurant_id, at);
    const month = at.slice(0, 7), own = pages.filter(o => o.date.startsWith(month) && shows[kind](row, o));
    if (own.length) return { label: 'real', page: own.includes(held) ? held : own.at(-1) };
    return shows[kind](row, held) ? { label: 'filled', page: held } : { label: 'synthetic', page: held };
  };
  return { context, from, rowOf, pagesOf, governs, standing, priceStanding: (id, cents, o) => { const row = rowOf(id, o); return row ? observed.priceStanding(row, cents) : 'synthetic'; } };
}

const OF_TEXT = /^description: (.+)$/;
const PLUS = 'the page prints it with a plus, the price before options; the App shows the plus, has no option with a price for it and charges this price.';
const PRICE_WORDS = { derived: 'the single price of a dish the page shows only in a two-for offer', pickup: 'the page shows it with Pickup chosen, and no page with Delivery chosen shows this price', free: 'no printed price; the page calls the dish free and the App keeps it at $0.00', not_shown: 'no printed price; the App says "Price unavailable" and does not sell the dish' };

const ON_THE_CARD = ['name', 'street', 'city', 'state', 'cuisines', 'labels', 'price_level', 'rating', 'hours', 'popular'];
const cite = page => ({ source_id: page.source_id, page: page.id, collected_at: page.collected_at, page_sha256: page.sha256, page_of: page.page_of });
function pagesBehind(card, pages) {
  const gives = new Map(), add = (id, what) => { if (id && id !== card.page) gives.set(id, [...(gives.get(id) || []), ...what]); };
  add(card.store_page, ['street', 'city', 'state']);
  add(card.dishes_page, ['popular']);
  add(card.hours_page, ['hours']);
  return [...gives].map(([id, fields]) => ({ ...cite(pages.get(id)), gives: fields }));
}
function labelsOf(seeds, states, months, menus, cov, places, collection, behind) {
  const ids = seeds[0].seed.dishes.map(d => d.id), j = judge(menus, ids), out = new Map();
  const put = (id, label) => { assert.ok(!out.has(id), id + ' stands for one record'); out.set(id, label); };
  const restaurantIn = seeds.map(s => new Map(s.seed.restaurants.map(r => [r.id, r]))), dishIn = seeds.map(s => new Map(s.seed.dishes.map(d => [d.id, d])));
  for (const r of whole(seeds[0].seed.restaurants)) {
    const o = j.pagesOf(r.id).at(-1), c = cov.catalog.restaurants.find(x => x.restaurant_id === r.id);
    const fits = restaurantIn.every(held => same(held.get(r.id).hours, observed.weekHours(o.hours)) && same(held.get(r.id).rating, o.rating));
    put(r.id, fits ? { label: 'mixed', ...j.from(o), fields: [...c.synthetic.filter(f => f !== 'id'), ...c.mixed].map(f => FIELD_WORDS[f] || f), reason: 'The zones and their minutes, the preparation time and the paused mark are the App\'s own. The delivery fee of $0 is what the page prints to a visitor who is not signed in.' }
      : { label: 'synthetic', reason: 'The hours or the rating are not those of the store\'s page.' });
  }
  const pageAt = observed.collectedPages(places, collection), median = collection.more_of_new_york.minutes_where_the_page_prints_none, cardAt = new Map(places.cards.map(c => [c.id, c])), printed = new Map(places.restaurants.map(r => [r.id, r]));
  for (const r of onCard(seeds[0].seed.restaurants)) {
    const card = cardAt.get(r.id), page = pageAt.get(card.page), also = pagesBehind(card, pageAt), minutes = card.minutes_shown ?? median;
    for (const held of restaurantIn) for (const field of ON_THE_CARD) assert.deepEqual(held.get(r.id)[field], printed.get(r.id)[field], r.id + ' has the ' + field + ' of its card in ' + PLACES);
    assert.ok(r.zones.every(z => r.prep_minutes + z.travel_minutes === minutes), r.id + ' adds up to the minutes of its card');
    put(r.id, { label: 'mixed', ...cite(page), ...(also.length ? { also } : {}), fields: ['prep_minutes', 'zones'], reason: page.source_id === STORES ? 'The page prints no minutes: the median of the New York cards stands there. Its split into preparation and travel, and the zones, are the App\'s own.' : 'The card prints one number of minutes. Its split into preparation and travel, and the zones, are the App\'s own.' });
    r.popular.forEach(([, , plus], i) => put(popularId(r, i), { label: 'real', ...cite(pageAt.get(card.dishes_page || card.page)), ...(plus ? { note: 'Price: ' + PLUS } : {}) }));
  }
  for (const id of ids) {
    const o = j.pagesOf(j.context.restaurantOf(id)).filter(x => j.rowOf(id, x)).at(-1), row = o && j.rowOf(id, o), both = dishIn.map(held => held.get(id));
    if (!row || !both.every(d => d.name === row.name && d.section === row.section)) { put(id, { label: 'synthetic', reason: 'No page shows a dish of this name in this section.' }); continue; }
    const choices = both.some(d => d.option_groups), fields = ['allergens', 'available', ...(choices ? ['option_groups'] : [])], said = [], prices = both.map(d => observed.priceStanding(row, d.price_cents));
    if (choices) said.push('The choices are the ones the page\'s words name; that one of them must be chosen, or may be, is read from these words.');
    if (row.description === null) { fields.push('description'); said.push('The page prints no description.'); }
    for (const note of row.notes) { const m = note.match(OF_TEXT); if (m && m[1] !== 'none shown') said.push('Description: ' + m[1] + '.'); }
    if (observed.shownWithPlus(row)) said.push('Price: ' + PLUS);
    for (const p of prices) assert.ok(p === 'printed' || PRICE_WORDS[p], id + ' has a price that its page explains');
    if (prices[1] !== 'printed') { fields.push('price_cents'); said.push('Price: ' + PRICE_WORDS[prices[1]] + '.'); }
    else if (prices[0] !== 'printed') { fields.push('price_cents in ' + seeds[0].source.from); said.push('Price at the fixture\'s clock: ' + PRICE_WORDS[prices[0]] + '.'); }
    put(id, { label: 'mixed', ...j.from(o), fields, reason: 'The allergen note and the sold-out mark are test data' + (row.description === null ? '' : '; the description gives the page\'s facts in this package\'s words') + '.' + (said.length ? ' ' + said.join(' ') : '') });
  }
  const at = new Map(states.map(s => [s.at.slice(0, 10), s.at]));
  for (const s of months.menu_sections) {
    const { label, page } = j.standing('menu_section', s, at.get(s.date)), prices = {};
    for (const [id, cents] of s.dishes) { const p = j.priceStanding(id, cents, page); if (p !== 'printed') (prices[p] = prices[p] || []).push(id); }
    if (label === 'synthetic') { put(s.record_id, { label, reason: 'No page shows this section with these dishes.' }); continue; }
    const odd = Object.entries(prices).map(([k, list]) => list.join(', ') + ': ' + PRICE_WORDS[k] + '.');
    if (label === 'filled') { put(s.record_id, { label, based_on: page.source_id, ...(odd.length ? { prices_not_from_delivery: prices } : {}) }); continue; }
    put(s.record_id, odd.length ? { label: 'mixed', ...j.from(page), fields: ['dishes: some prices'], reason: odd.join(' ') } : { label, ...j.from(page) });
  }
  const below = key => cov.real_share.shown.by_kind.find(k => k.key === key).why;
  const why = {
    service_fee_rate: (f, page) => 'The App charges ' + f.percent + '% in this month. The store\'s page that stands for the month, of ' + page.date + ', prints another rate.',
    delivery_fee: () => below('delivery_fees'),
    opening_hours: () => 'No page shows these hours.',
    store_rating: () => 'No page shows this rating.',
  };
  for (const kind of MONTHLY.slice(1)) for (const r of months[SHAPE[kind].path]) if (r.restaurant_id) {
    const { label, page } = j.standing(kind, r, at.get(r.date));
    put(r.record_id, label === 'real' ? { label, ...j.from(page), ...(kind === 'store_rating' && r.rating === null ? { note: 'The page prints 0 ratings, so the App shows the restaurant without one.' } : {}) } : label === 'filled' ? { label, based_on: page.source_id } : { label, reason: why[kind](r, page) });
  }
  for (const r of [...months.service_fee_rates.filter(x => !x.restaurant_id), ...months.tax_rates]) {
    const { page, rate } = behind.get(r.record_id), from = page && { source_id: rate ? TAXES : STORES, collected_at: page.collected_at, page_sha256: page.sha256, ...(page.page_of ? { page_of: page.page_of } : {}) };
    put(r.record_id, !page ? { label: 'filled', based_on: STORES, note: 'No store page of ' + r.city + ' was found. Every page of the cities outside New York prints ' + r.percent + '%.' } : rate && !rate.one_page_prints_it ? { label: 'mixed', ...from, fields: ['percent'], reason: 'No page prints the sum: ' + rate.made_of + '.' } : { label: 'real', ...from });
  }
  for (const kind of Object.keys(PRIVATE)) for (const id of new Set(seeds.flatMap(s => dig(s.view, SHAPE[kind].path).map(r => String(r[SHAPE[kind].id_field]))))) put(id, { label: 'synthetic' });
  return out;
}

const COVERED_AS = { menu_section: 'sections', opening_hours: 'hours', store_rating: 'store_ratings', service_fee_rate: 'service_fee_rate', delivery_fee: 'delivery_fees' };
function countsOf(states, months, labels, menus) {
  const j = judge(menus, states[0].dishes.map(d => d.id));
  return states.map(({ at, dishes }) => {
    const month = at.slice(0, 7), date = at.slice(0, 10), row = { month };
    for (const kind of MONTHLY) { const t = tally(months[SHAPE[kind].path].filter(r => r.restaurant_id && r.date === date).map(r => labels.get(r.record_id).label)); row[COVERED_AS[kind]] = { real: t.real + t.mixed, filled: t.filled, derived: 0, synthetic: t.synthetic, total: t.real + t.mixed + t.filled + t.synthetic }; }
    const onMenu = dishes.filter(listed), count = (shows, derives = () => false) => {
      const c = { real: 0, filled: 0, derived: 0, synthetic: 0, total: onMenu.length };
      for (const d of onMenu) { const pages = j.pagesOf(d.restaurant_id), held = j.governs(d.restaurant_id, at); c[pages.some(o => o.date.startsWith(month) && shows(d, o)) ? 'real' : shows(d, held) ? 'filled' : derives(d, held) ? 'derived' : 'synthetic']++; }
      return c;
    };
    row.dishes = count((d, o) => Boolean(j.rowOf(d.id, o)));
    row.prices = count((d, o) => j.priceStanding(d.id, d.price_cents, o) === 'printed', (d, o) => observed.STANDINGS[j.priceStanding(d.id, d.price_cents, o)] === 'derived');
    row.descriptions = count((d, o) => { const x = j.rowOf(d.id, o); return Boolean(x) && x.description !== null && x.description === d.description; });
    return row;
  });
}
function agree(counts, cov) {
  for (const row of counts) {
    const told = cov.real_share.shown.monthly.find(r => r.month === row.month);
    for (const key of Object.keys(row)) if (key !== 'month') assert.deepEqual(row[key], told[key], row.month + ' ' + key + ' is counted here as in dataset/COVERAGE.json');
    assert.equal(told.restaurants.real, row.store_ratings.real, row.month + ': a restaurant is counted as real there when one of its pages is of the month');
  }
}

const writeLabels = labels => '{\n' + [...labels].map(([id, l]) => JSON.stringify(id) + ': ' + JSON.stringify(l)).join(',\n') + '\n}\n';

const selectionOf = ({ selection, sources, more_of_new_york: { added } }) => 'Listed restaurants: the ' + sources.find(s => s.source_id === LISTS).pages_with_cards + ' list pages hold ' + n(selection.cards) + ' cards of ' + n(selection.stores) + ' stores; every one of the ' + n(selection.chosen) + ' that meet the written conditions is in the seeds, with the first four dishes of its card that have a price, a dish that a card prints twice with the same price only once; no quota, no choice by hand (dataset/COVERAGE.md, "Listed restaurants"). Under the same conditions ' + n(added.dishes_from_the_card + added.dishes_from_the_store_page) + ' more of New York come from the first pages of six searches of December 8, 2026' + (added.known_from_the_store_page_alone ? ' and ' + n(added.known_from_the_store_page_alone) + ' from their own archived store pages, found in the Internet Archive\'s index' : '') + '. The six whole menus: near one address in New York, six searches (Thai, Noodles, Mediterranean, Mexican, Bakery, Indian); from each, one store that is not a national chain, by a fixed rule that does not look at its data. Their dishes and sections: every one on the six pages of December 8, 2026 and on 18 archived copies of four of them, except the popularity section, which repeats dishes. Of a store\'s copies of one New York date the later is used, and copies seen with Pickup chosen are left out where a store\'s pickup prices differ. Five copies of two other stores were seen with Pickup chosen too and are used; a price that stands only on them is derived, not real (dataset/COVERAGE.md, "Catalog"). Months: the state on the 15th at 12:00, the instant dataset/COVERAGE.md counts. City rates: every city of the list pages.';
function manifestOf(collection, kept) {
  const views = [...SEEDS, CARDS, MONTHS], [first] = collection.product_counts;
  return {
    schema: 'pale.real-data.v1',
    app: 'plateway',
    timezone: lib.ZONE,
    product: 'DoorDash',
    seed_files: views.map(s => s.view),
    labels: DIR + 'labels.json',
    kinds: Object.entries(SHAPE).map(([kind, s]) => ({ kind, ...s, public_fields: s.public_fields || [], identifying_fields: [], public: PUBLIC.includes(kind), ...(PUBLIC.includes(kind) ? { time_sensitive: true } : { reason: PRIVATE[kind] }) })),
    selection: selectionOf(collection),
    product_counts: [{ kind: 'restaurant', query: 'the search for ' + first.search + ' near one address in New York, which prints "' + first.printed + '"; the other searches are in record-kinds.md', count: first.count, captured: lib.localDate(first.seen_at) }],
    clocks: Object.fromEntries(views.map(s => [s.view, s.clock])),
    derived_sha256: Object.fromEntries(SEEDS.map(s => [s.from, sha256(s.from)])),
    product_domains: ['doordash.com'],
    pictures: { policy: 'No record holds a picture. Each picture in evidence/data/examples shows a drawn record beside the part of the saved page that it was read from, without the photos of the page; they are evidence, not data.', licence: null },
    note: 'Written by evidence/tools/real-data.cjs. The files in evidence/data/seeds hold the delivered seeds with every record kind as a list, the listed restaurants once for both, and the public values by month and by city; evidence/data/record-kinds.md says what differs. Sources are declared in contribution/dataset.json. local_collection, local_distributions and leak_scan are written by collect_stats.py on the contributor\'s machine.',
    ...Object.fromEntries(LOCAL.filter(k => kept[k]).map(k => [k, kept[k]])),
  };
}

function kindsPage(ctx) {
  const { seeds, cards, months, labels, man, cov, menus, counts, collection } = ctx;
  const local = name => (man.local_collection || []).find(x => x.kind === name), shown = cov.real_share.shown;
  const rowsOf = kind => [...seeds.map(s => s.view), months, cards].map(v => dig(v, SHAPE[kind].path));
  const byCity = months.service_fee_rates.filter(r => !r.restaurant_id).length;
  const inSeed = kind => (kind === 'tax_rate' ? byCity + ' by city' : kind === 'service_fee_rate' ? n(rowsOf(kind)[2].length - byCity) + ' by month, ' + byCity + ' by city' : MONTHLY.includes(kind) ? n(rowsOf(kind)[2].length) + ' by month' : rowsOf(kind).slice(0, 2).map(l => n(l.length)).join(' and ') + (rowsOf(kind)[3].length ? '; ' + n(rowsOf(kind)[3].length) + (kind === 'dish' ? ' of the listed restaurants' : ' listed') : ''));
  const counted = kind => n(rowsOf(kind).flat().length);
  const four = kind => { const t = tally(rowsOf(kind).flat().map(r => labels.get(String(r[SHAPE[kind].id_field])).label)); return LABELS.map(l => n(t[l])).join(' / '); };
  const archived = cov.catalog.earlier_observations, copies = menus.earlier, stores = [...new Set(copies.map(c => c.restaurant_id))].sort();
  const sets = new Map(collection.sources.map(s => [s.source_id, s])), listed = cards.restaurants, alone = collection.more_of_new_york.added.known_from_the_store_page_alone;
  const PAGES = 'the 24 `src-r...`', SOURCES_OF = { restaurant: '`src-r1-2026-12-08` to `src-r6-2026-12-08`; `' + [LISTS, SEARCHES, STORES].join('`; `') + '`', dish: PAGES + '; `' + [LISTS, SEARCHES, STORES].join('`; `') + '`', service_fee_rate: PAGES + '; `' + STORES + '`', tax_rate: '`' + TAXES + '`' };
  const why = { delivery_fee: shown.by_kind.find(k => k.key === 'delivery_fees').why };
  const r = c => c.real + ' / ' + n(c.filled), total = key => counts.reduce((sum, row) => { for (const k of ['real', 'filled', 'derived', 'synthetic', 'total']) sum[k] += row[key][k]; return sum; }, { real: 0, filled: 0, derived: 0, synthetic: 0, total: 0 });
  const t = Object.fromEntries(['sections', 'dishes', 'prices', 'descriptions', 'hours', 'store_ratings', 'service_fee_rate', 'delivery_fees'].map(k => [k, total(k)]));
  const shops = shown.monthly.reduce((sum, m) => ({ real: sum.real + m.restaurants.real, filled: sum.filled + m.restaurants.filled, total: sum.total + m.restaurants.total }), { real: 0, filled: 0, total: 0 });
  const line = k => n(t[k].real) + ' real, ' + n(t[k].filled) + ' filled' + (t[k].derived ? ', ' + n(t[k].derived) + ' derived' : '') + (t[k].synthetic ? ', ' + n(t[k].synthetic) + ' synthetic' : '') + ' of ' + n(t[k].total);
  const labelled = kind => tally([...new Set(rowsOf(kind).flat().map(x => String(x[SHAPE[kind].id_field])))].map(id => labels.get(id).label));
  const sections = labelled('menu_section'), rates = tally([...months.service_fee_rates.filter(x => !x.restaurant_id)].map(x => labels.get(x.record_id).label)), taxes = labelled('tax_rate'), marked = months.menu_sections.filter(s => labels.get(s.record_id).prices_not_from_delivery).length;
  const dishLabels = seeds[0].seed.dishes.map(d => labels.get(d.id)), withField = f => dishLabels.filter(l => l.fields && l.fields.some(x => x === f || x.startsWith(f + ' '))).length;
  const examples = path.join(appDir, DIR, 'examples'), drawn = fs.existsSync(examples) ? fs.readdirSync(examples).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4)).sort() : [];
  const gaps = [...archived.not_used].sort((a, b) => (a.represented_date < b.represented_date ? -1 : 1)), from = id => sets.get(id).page_of.map(x => x.slice(0, 10)).join(' to ');
  const lines = [
    '# Record kinds: Plateway, mirroring DoorDash',
    '',
    'Collected: ' + cov.catalog.represented_date + ' (the six store pages and six searches), ' + [...new Set(copies.map(c => c.retrieved_on))].sort().join(' and ') + ' (the archived copies of four of these pages), ' + sets.get(LISTS).collected_at[0].slice(0, 10) + ' (' + sets.get(LISTS).pages + ' list pages of ' + byCity + ' cities, ' + sets.get(STORES).pages + ' store pages for the service fee, the hours and more restaurants of New York, ' + sets.get(TAXES).pages + ' pages of revenue offices). Seeds: ' + SEEDS.map(s => '`' + s.from + '` (' + s.about + ', clock ' + s.clock + ')').join(' and ') + '. Window: ' + lib.FIRST + ' to ' + lib.LAST + '. Counting time zone: ' + lib.ZONE + '.',
    '',
    'This page, `real-data.json`, `labels.json` and the four files in `seeds/` are written by `evidence/tools/real-data.cjs` from the delivered seeds, `' + [MENUS, PLACES, COLLECTION].join('`, `') + '` and `dataset/COVERAGE.json`. The result of the check is in [real-data-report.html](real-data-report.html) and [real-data-report.md](real-data-report.md). The whole window, the pages with their hashes and the rules of reading are in [dataset/COVERAGE.md](../../dataset/COVERAGE.md).',
    '',
    ...table(['Record kind', 'Public?', 'Time-sensitive?', 'Source IDs', 'Collected locally', 'In the seeds', 'Real / mixed / filled / synthetic', 'Reason if synthetic'],
      Object.keys(SHAPE).map(k => [k, PUBLIC.includes(k) ? 'yes' : 'no', PUBLIC.includes(k) ? 'yes' : 'no', PUBLIC.includes(k) ? SOURCES_OF[k] || PAGES : '', PUBLIC.includes(k) && local(k) ? n(local(k).records) : '', inSeed(k), four(k), PRIVATE[k] || why[k] || ''])),
    '',
    'Two numbers stand for the fixture and the dataset. Both hold the same six whole menus with ' + n(seeds[0].seed.dishes.length) + ' dishes, at two clocks, so the check counts each of these twice: ' + counted('restaurant') + ' restaurants where the App has ' + n(seeds[0].seed.restaurants.length) + ', and ' + counted('dish') + ' dishes where it has ' + n(seeds[0].seed.dishes.length + cards.dishes.length) + '. The ' + n(listed.length) + ' listed restaurants, which have no whole menu, with their ' + n(cards.dishes.length) + ' dishes are the same in both; they stand once, in `seeds/cards.json`, and count once. Every page is cited by its address, its time and its SHA-256: the 24 store pages of the six in `' + MENUS + '`, the list pages and the searches in `' + PLACES + '`, the other store pages and the pages of the revenue offices in `' + COLLECTION + '`; a label\'s `page` is the ID there.',
    '',
    'All public kinds are time-sensitive: menus, prices, hours, ratings, fees and rates change. The seeds\' clocks, ' + [...new Set([...SEEDS, MONTHS].map(s => s.clock.slice(0, 10)))].join(' and ') + ', are within 31 days of a collection, so the check has no note on freshness. The copies of the list pages are from ' + from(LISTS) + ': the fixture\'s clock lies before the copies of ' + n(cov.listed_restaurants.after_the_reference_clock) + ' of the ' + n(listed.length) + ' listed restaurants, and the seed shows these as they were seen later.',
    '',
    '## What a label says',
    '',
    '- `restaurant`: `mixed`. The name, the address, the cuisines (in the App\'s spelling), the price level and the rating are the page\'s, and so are the hours where the App has them; the short text of the six with a whole menu gives the page\'s facts in this package\'s words. The zones and how the minutes divide are the App\'s own' + (alone ? ', and so are the minutes of the ' + n(alone) + ' restaurants known from their own page alone, which prints none: the median of the New York cards stands there' : '') + '. `also` names the store page that gives the street, the dishes or the hours of a restaurant whose card stands elsewhere, and the fields it gives.',
    '- `dish` of a listed restaurant: `real`. The name and the price are all that the record holds, and both are the page\'s.',
    '- `dish` of the six whole menus: `mixed`, one record per dish, labelled from the last page that lists it: ' + n(cov.catalog.dishes.december_dishes) + ' dishes from the pages of ' + cov.catalog.represented_date + ' and ' + cov.catalog.dishes.withdrawn + ' from archived copies, which are off the menu at the seeds\' clocks. Name, section and price are the page\'s. Descriptions give the page\'s facts in this package\'s own words (`rewritten`); names, sizes and prices are facts and stay as printed (`facts-only`). The allergen note and the sold-out mark are test data on every dish. ' + withField('option_groups') + ' dishes have choices, the ones their printed words name (`' + CHOICES + '`). `fields` also names a missing description (' + withField('description') + ') and a price the page does not print, or prints only with Pickup chosen (' + withField('price_cents') + '). ' + (cov.catalog.prices_with_a_plus.count - cov.catalog.prices_with_a_plus.on_the_cards) + ' dishes of the ' + cov.catalog.represented_date + ' pages, and ' + cov.catalog.prices_with_a_plus.on_the_cards + ' of a listed restaurant, are printed with a plus after the price (`price_with_plus`): it is the price before options, which the App shows with its plus and charges, because it has no option with a price for them; their labels say so.',
    '- `menu_section`: a section with its dishes and their prices on the 15th of a month. `real` when a page of that month shows the section with exactly these dishes and prints every price with Delivery chosen; `mixed` (' + sections.mixed + ') when a price is not printed or stands only on a page with Pickup chosen; `filled` when the page that shows it is of another date.',
    '- `opening_hours`, `store_rating`, `service_fee_rate` of a restaurant: `real` when a page of that month shows the value, `filled` when it is carried from a page of another date.',
    '- `service_fee_rate` of a restaurant, synthetic: ' + shown.by_kind.find(k => k.key === 'service_fee_rate').why,
    '- `service_fee_rate` of a city: the rate that its zone holds, dated by the newest store page that prints it. ' + rates.real + ' are `real`. ' + rates.filled + ' are `filled`: ' + months.service_fee_rates.filter(x => labels.get(x.record_id).label === 'filled' && !x.restaurant_id).map(x => x.city).join(' and ') + ' have no store page of that time, and the App takes the rate that every page outside New York prints.',
    '- `tax_rate`: the city\'s published rate on prepared food. ' + taxes.real + ' are `real`. ' + taxes.mixed + ' are `mixed`: ' + collection.tax_rates.filter(x => !x.one_page_prints_it).map(x => x.city).join(' and ') + ' publish the parts on different pages, and the App has their sum (`dataset/CHARGES.md`).',
    '- `delivery_fee`: counted as synthetic in every month. The App charges $0, which the pages of the six stores print to a visitor who is not signed in; a visitor\'s offer is not counted as a published fee. The kind stays public because the product shows a fee to everybody.',
    '',
    'A filled value is not real. `based_on` names the page it is carried from. A filled section can hold a price its page does not print, or prints only with Pickup chosen: ' + marked + ' of them do, and their `prices_not_from_delivery` lists the dishes by reason.',
    '',
    '## By month, and how it relates to `dataset/COVERAGE.md`',
    '',
    'The kinds by month cover the six whole menus. A listed restaurant was seen once: what its page gives is real in the month of the copy and filled in every other month; "Real and filled months" under "Listed restaurants" in `dataset/COVERAGE.md` counts them.',
    '',
    'The file `seeds/by-month.json` holds what the App shows on the 15th of each month at 12:00: ' + n(months.menu_sections.length) + ' sections with ' + n(t.prices.total) + ' dish prices, ' + n(months.opening_hours.length) + ' hours of a restaurant on a weekday, and ' + n(months.store_ratings.length) + ' each of ratings, service-fee rates and delivery fees; and beside them the ' + byCity + ' service-fee rates and the ' + byCity + ' tax rates by city. The instant and the rule are those of the first table under "Real share by record kind and month" in `dataset/COVERAGE.md`. `evidence/tools/real-data.cjs` replays the catalogue changes, counts again and stops if one number of one month differs.',
    '',
    ...table(['`dataset/COVERAGE.md`', 'Here', 'Both, over the ' + counts.length + ' months'], [
      ['Restaurants', '`restaurant`, once and not by month; there a restaurant counts as real in a month that has a page of it, which the next table gives', shops.real + ' real, ' + shops.filled + ' filled of ' + shops.total],
      ['Menu sections', '`menu_section`; real there is real or mixed here', line('sections')],
      ['Dishes', 'the dishes inside `menu_section`; the records of `dish` stand for the seeds\' clocks', line('dishes')],
      ['Prices', 'the prices inside `menu_section`', line('prices')],
      ['Descriptions (text rewritten)', 'a field of `dish`; the earlier descriptions are in `dataset/replay.json`', line('descriptions')],
      ['Hours (restaurant-days)', '`opening_hours`', line('hours')],
      ['Store ratings', '`store_rating`', line('store_ratings')],
      ['Service-fee rate', '`service_fee_rate` of a restaurant', line('service_fee_rate')],
      ['Delivery fees', '`delivery_fee`', line('delivery_fees')],
    ]),
    '',
    'Why dishes are not records by month: ' + n(seeds[0].seed.dishes.length) + ' dishes would become ' + n(t.dishes.total) + ' records, nearly all of them the same values again. The table gives their numbers by month; real and filled are divided by a slash.',
    '',
    ...table(['Month', 'Restaurants with a page of the month', 'Sections', 'Dishes', 'Prices', 'Prices derived / synthetic', 'Hours', 'Service-fee rate'], counts.map(c => [c.month, c.store_ratings.real, r(c.sections), r(c.dishes), r(c.prices), c.prices.derived + ' / ' + c.prices.synthetic, r(c.hours), r(c.service_fee_rate)])),
    '',
    'The pages of ' + stores.join(', ') + ' have archived copies; the other two restaurants have only the page of ' + cov.catalog.represented_date + ', so their earlier months are filled from it. Before ' + cov.catalog.represented_date.slice(0, 7) + ' most of what the App shows is filled.',
    '',
    '## Local collection',
    '',
    ...(PUBLIC.every(local) ? [
      ...table(['Record kind', 'Records', 'From', 'By month', 'Raw files', 'Size in bytes', 'SHA-256 of the sorted raw file list'], PUBLIC.map(local).map(x => [x.kind, n(x.records), Object.entries(FROM).map(([words, of]) => [words, Object.entries(x.by_source).reduce((sum, [id, k]) => sum + (of(id) ? k : 0), 0)]).filter(([, k]) => k).map(([words, k]) => words + ' ' + n(k)).join('; '), Object.entries(x.by_month || {}).map(([k, v]) => k + ' ' + n(v)).join(', '), x.raw_files, n(x.raw_bytes), '`' + x.raw_list_sha256 + '`'])),
      '',
      'What counts as one record:',
      '',
      ...PUBLIC.map(name => '- ' + name + ': ' + COLLECTED_AS[name] + '.'),
      '',
      'The month is the date the page shows, not the date it was fetched. The searches and the pages of the revenue offices have no date of their own and count in the month of their collection.',
    ] : ['Not filled in yet.']),
    '',
    'The names, addresses and brands are the published ones, so no field of a public kind holds a value that has to stay out of the seeds, and `identifying_fields` is empty for every kind. The check itself looks for phone numbers, e-mail addresses, links and DoorDash\'s address in every other text. The addresses of the pages stand in the dataset files as citations and are not among the texts it reads. The reviews on the pages were not read.',
    '',
    'Read and not used: ' + gaps.length + ' more archived copies of the six. They are not in the numbers above.',
    '',
    ...gaps.map(g => '- ' + g.restaurant_id + ', ' + g.represented_date + ': ' + (g.restaurant_id === 'r-6' ? 'seen with Pickup chosen; this store\'s pickup prices are lower than its delivery prices, and the App only delivers' : 'an earlier copy of a New York date whose later copy is used') + '.'),
    '',
    'How the seeds\' records were chosen: ' + man.selection,
    '',
    'The product\'s own count: DoorDash gives a number of results with a search, for the address and the moment of that search. The page shows it above the cards once a filter is on; without a filter it stands only in the data that the page carries. The searches without a filter were near an address in New York, those with one near other addresses. Beside it stand what the App\'s own search finds for the same word and filter at its New York address, and the restaurants with that cuisine there and in all its cities. The search looks at names, cuisines, printed words and dishes, so it finds more than the cuisine has.',
    '',
    ...table(['Search', 'Filter', 'DoorDash', 'Seen (UTC)', 'The App\'s own search, New York address', 'Restaurants of the cuisine, New York address', 'Restaurants of the cuisine, all cities'], cov.listed_restaurants.counts_on_doordash.map(c => [c.search, c.filters.join(', ') || 'none', c.printed, c.seen_at.slice(0, 10), n(c.found_by_the_app_at_the_new_york_address), n(c.of_the_cuisine_at_the_new_york_address), n(c.of_the_cuisine_in_all_cities)])),
    '',
    'None of the list pages has a number of results, so the other cuisines and the cities have none beside them.',
    '',
    '## Advisory notes and exceptions',
    '',
    '- restaurant, filters: the check counts one value per record. A restaurant has up to three `cuisines`, and the App filters by all of them, so this field is not declared as a filter there. Counted as the App does, every one of the ' + cov.listed_restaurants.filter_values.filter(x => x.filter === 'cuisine').length + ' cuisines, every city, price level and rating has at least five restaurants ("Restaurants for each value of a filter" in `dataset/COVERAGE.md`).',
    '- delivery_fee, all months below 80%: ' + why.delivery_fee + ' The kind stays public, so the share in the report\'s heading counts these records against the dataset.',
    '- service_fee_rate, ' + counts.filter(c => c.month < cov.catalog.represented_date.slice(0, 7) && (c.service_fee_rate.real + c.service_fee_rate.filled) * 100 < 80 * c.service_fee_rate.total).length + ' months of the six restaurants below 80%: the reason is given above.',
    '',
    '## Drawn examples',
    '',
    'The check draws up to three records from the hash of `labels.json`. Each picture shows the saved page beside the stored record: the restaurant\'s card or the head of its store page, cut out of the page as a browser without a network draws it from the raw file, and under it the part of the page\'s own data that the record was read from, with the page\'s field names. The photos of the page are left out, and on a page of the contributor\'s own visits the distance from the address of the visit; no review, name of a person or address of a visit is in it. A description stands there in the page\'s words; the dataset records hold a text rewritten from its facts, and only a bare fact, such as a size, can read the same.',
    '',
    ...drawn.map(id => { const l = labels.get(id); assert.ok(l && ['real', 'mixed'].includes(l.label), id + ' is a drawn record'); return '- [`' + id + '`](examples/' + id + '.png), ' + l.label + ', from `' + l.source_id + '`.'; }),
    '',
    '## Why the check reads the files in `seeds/`',
    '',
    'The check expects every record kind as a list of records with an ID of their own. `fixture.json` and `dataset.json` hold the delivered seeds, every record and every text, with these changes of shape:',
    '',
    '- Order lines, reports, refunds and ratings stand in lists of their own, with the ID of their order or line, instead of inside the order.',
    '- The listed restaurants are in `cards.json`. Their dishes (`popular` of a restaurant: a name, a price and, where the page prints one, its plus) stand there in a list of dishes, with the IDs under which the App shows them.',
    '- `holders` is a list of the one account holder.',
    '- `derived_from` names the delivered seed; its hash is in `real-data.json`. The lists by month and by city are empty here.',
    '',
    '`by-month.json` holds the lists by month and by city and, in `other_values`, every text and number of the records of `' + TEXTS_OF.join('`, `') + '` that the two seeds don\'t have, so the check reads all delivered dataset files. Hashes and the lists of the cited pages are left out. The tool puts `fixture.json` and `dataset.json` together with `cards.json` again and stops if one value differs from the two seeds. No App reads these files.',
    '',
    '## Reproduce',
    '',
    'From the repository root:',
    '',
    '```sh',
    'node apps/plateway/evidence/tools/real-data.cjs --check',
    'python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/plateway --html apps/plateway/evidence/data/real-data-report.html > apps/plateway/evidence/data/real-data-report.md',
    '```',
    '',
  ];
  return lines.join('\n');
}

function build() {
  const cov = read('dataset/COVERAGE.json'), menus = read(MENUS), places = read(PLACES), collection = read(COLLECTION), files = { base: read(lib.FILES.base), replay: read(lib.FILES.replay), full: read(lib.FILES.full) };
  assert.match(JSON.stringify(menus.text_policy || ''), /rewritten/, MENUS + ' says that the descriptions are rewritten');
  const seeds = SEEDS.map(source => { const seed = read(source.from); return { source, seed, view: viewOf(seed, source) }; });
  const cards = cardsOf(seeds[0].seed);
  for (const { source, seed, view } of seeds) { assert.deepEqual(cardsOf(seed), cards, 'the listed restaurants are the same in ' + source.from); assert.deepEqual(seedOf(view, cards), seed, source.view + ' and ' + CARDS.view + ' hold the same data as ' + source.from); }
  const states = statesOf(files), lists = monthsOf(states, new Map(files.full.zones.map(z => [z.id, z]))), { rates, behind } = ratesOf(places, collection);
  lists.service_fee_rates.push(...rates.service_fee_rate);
  lists.tax_rates.push(...rates.tax_rate);
  const months = { derived_from: MONTHS.from, about: MONTHS.about, ...nothing(), ...lists, other_values: textsOf(seeds) };
  const labels = labelsOf(seeds, states, lists, menus, cov, places, collection, behind), counts = countsOf(states, lists, labels, menus);
  agree(counts, cov);
  const where = path.join(appDir, DIR, 'real-data.json'), old = fs.existsSync(where) ? JSON.parse(fs.readFileSync(where, 'utf8')) : {};
  const man = manifestOf(collection, Object.fromEntries(LOCAL.map(k => [k, old[k]])));
  const ctx = { seeds, cards, states, months, labels, counts, man, cov, menus, places, behind, collection };
  return { ...ctx, files: {
    ...Object.fromEntries(seeds.map(s => [s.source.view, writeView(s.view)])),
    [CARDS.view]: writeView(cards),
    [MONTHS.view]: writeView(months),
    [DIR + 'labels.json']: writeLabels(labels),
    [DIR + 'real-data.json']: JSON.stringify(man, null, 2),
    [DIR + 'record-kinds.md']: kindsPage(ctx),
  } };
}

module.exports = { SEEDS, CARDS, MONTHS, SHAPE, PUBLIC, MONTHLY, LABELS, viewOf, seedOf, labelsOf, countsOf, agree, tally, dig, build };

if (require.main === module) {
  const check = process.argv[2] === '--check';
  if (process.argv.length > (check ? 3 : 2)) { console.error('Usage: node evidence/tools/real-data.cjs [--check]'); process.exit(1); }
  const { files } = build();
  let wrong = 0;
  for (const [rel, text] of Object.entries(files)) {
    const file = path.join(appDir, rel);
    if (!check) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); console.log('wrote ' + rel); continue; }
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { wrong++; console.error(rel + ' differs from what the delivered seeds, ' + MENUS + ' and dataset/COVERAGE.json give'); }
  }
  if (check && !wrong) console.log('real-data evidence is up to date');
  process.exitCode = wrong ? 1 : 0;
}
