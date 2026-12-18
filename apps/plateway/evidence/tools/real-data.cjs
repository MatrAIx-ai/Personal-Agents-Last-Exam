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

const DIR = 'evidence/data/';
const MENUS = 'dataset/menus.json';
const LABELS = ['real', 'mixed', 'filled', 'synthetic'];
const SEEDS = [
  { id: 'fixture', from: 'fixtures/minimal.json', view: DIR + 'seeds/fixture.json', clock: lib.REFERENCE, about: 'the task fixture, which the pages, the layout pairs and the workflow pictures show' },
  { id: 'dataset', from: lib.FILES.full, view: DIR + 'seeds/dataset.json', clock: lib.END, about: 'the delivery dataset at the end of its window; a Task loads a selection of it' },
];
const MONTHS = { view: DIR + 'seeds/by-month.json', from: [lib.FILES.base, lib.FILES.replay], clock: lib.END, about: 'what the App shows on the 15th of each month at 12:00, from the same dataset' };
const TEXTS_OF = [lib.FILES.base, lib.FILES.replay, MENUS];
const LOCAL = ['local_collection', 'local_distributions', 'leak_scan', 'names_left_out'];
const PAGE_SOURCE = 'observed-menus';
const SHAPE = {
  restaurant: { path: 'restaurants', id_field: 'id', date_field: null, catalogue: true, filters: ['cuisine'], distribution_fields: ['cuisine'], identifying_fields: ['name', 'store_id', 'street', 'phone', 'urls'] },
  dish: { path: 'dishes', id_field: 'id', date_field: null, text_fields: ['description'], text_policy: 'rewritten', facts_only_fields: ['name', 'section', 'price_cents'], identifying_fields: ['store_id', 'replaced'] },
  menu_section: { path: 'menu_sections', id_field: 'record_id', date_field: 'date', text_fields: ['section'], text_policy: 'facts-only', identifying_fields: ['replaced'] },
  opening_hours: { path: 'opening_hours', id_field: 'record_id', date_field: 'date', identifying_fields: ['store_id'] },
  store_rating: { path: 'store_ratings', id_field: 'record_id', date_field: 'date', identifying_fields: ['store_id'] },
  service_fee_rate: { path: 'service_fee_rates', id_field: 'record_id', date_field: 'date', identifying_fields: ['store_id'] },
  delivery_fee: { path: 'delivery_fees', id_field: 'record_id', date_field: 'date', identifying_fields: ['store_id'] },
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
const PUBLIC = ['restaurant', 'dish', 'menu_section', 'opening_hours', 'store_rating', 'service_fee_rate', 'delivery_fee'];
const MONTHLY = ['menu_section', 'opening_hours', 'store_rating', 'service_fee_rate', 'delivery_fee'];
const PRIVATE = {
  order: 'A person\'s orders are private. The App writes these while the dataset replays them.',
  order_line: 'What a person ordered is private. Each line names a dish of the menu at the price the App showed that day.',
  refund: 'A person\'s refunds are private. The App writes them from its own rules.',
  rating: 'The rating the account holder gave an order is theirs. The ratings the store pages print are the kind store_rating; reviews were not read.',
  line_report: 'A report about an order line is between the account holder and the service.',
  notice: 'Notices about a person\'s orders are private. The App writes their text.',
  cart_line: 'A cart is private. It is empty in both seeds.',
  holder: 'The account holder is an invented person.',
  address: 'A person\'s addresses are private. The streets are invented.',
  delivery_zone: 'The App\'s own zones, which stand for distance. The pages publish no zone, only an estimate for the address in the session.',
  payment_card: 'A person\'s payment cards are private. The numbers are test numbers.',
};
const FIELD_WORDS = { status: 'paused', cuisines: 'cuisines' };
const COLLECTED_AS = {
  restaurant: 'one record per store on the cards of the saved search lists and home feed and on the six store pages',
  dish: 'one record per dish on each of the 24 store pages (6 of December 2026, 18 archived copies), so a dish on five copies counts five times',
  menu_section: 'one record per section on each page, without the popularity section',
  opening_hours: 'one record per page and weekday, from the hours in which the store takes orders',
  store_rating: 'one record per page; one store prints 0 ratings',
  service_fee_rate: 'one record per page that prints the rate',
  delivery_fee: 'one record per page: the fee line of its header, which is the first-order offer on every one',
};
const SEARCHES = [['Thai', 1799], ['Noodles', 1671], ['Mediterranean', 1925], ['Mexican', 2080], ['Bakery', 1525], ['Indian', 681]];
const SELECTION = 'Restaurants: in one delivery area, six searches (' + SEARCHES.map(s => s[0]).join(', ') + '); from each, one store that is not a national chain, by a fixed rule that does not look at its data. Dishes and sections: every one on the six pages of December 8, 2026 and on 18 archived copies of four of them, except the popularity section, which repeats dishes. Of a store\'s copies of one New York date the later is used, and copies seen with Pickup chosen are left out where a store\'s pickup prices differ. Five copies of two other stores were seen with Pickup chosen too and are used; a price that stands only on them is derived, not real (dataset/COVERAGE.md, "Catalog"). Months: the state on the 15th at 12:00, the instant dataset/COVERAGE.md counts.';

const read = rel => JSON.parse(fs.readFileSync(path.join(appDir, rel), 'utf8'));
const sha256 = rel => crypto.createHash('sha256').update(fs.readFileSync(path.join(appDir, rel))).digest('hex');
const n = x => x.toLocaleString('en-US');
const dig = (o, p) => p.split('.').reduce((v, k) => v[k], o);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const tally = list => Object.fromEntries(LABELS.map(l => [l, list.filter(x => x === l).length]));
const cell = v => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map(r => '| ' + r.map(cell).join(' | ') + ' |')];
const empty = kinds => Object.fromEntries(kinds.map(k => [SHAPE[k].path, []]));

function viewOf(seed, source) {
  const { holder, orders, restaurants, ...rest } = seed;
  return {
    derived_from: source.from,
    derived_sha256: sha256(source.from),
    ...rest,
    holders: [holder],
    restaurants: restaurants.map(r => ({ ...r, cuisine: r.cuisines[0] })),
    orders: orders.map(({ lines, refunds, rating, ...o }) => o),
    order_lines: orders.flatMap(o => o.lines.map(({ report, ...l }) => ({ order_id: o.id, placed_at: o.placed_at, ...l }))),
    line_reports: orders.flatMap(o => o.lines.filter(l => l.report).map(l => ({ record_id: 'report-' + l.id, line_id: l.id, ...l.report }))),
    refunds: orders.flatMap(o => o.refunds.map(r => ({ order_id: o.id, ...r }))),
    ratings: orders.filter(o => o.rating).map(o => ({ record_id: 'rating-' + o.id, order_id: o.id, ...o.rating })),
    ...empty(MONTHLY),
  };
}

function seedOf(view) {
  const { derived_from, derived_sha256, holders, restaurants, orders, order_lines, line_reports, refunds, ratings, ...rest } = view;
  for (const k of MONTHLY) delete rest[SHAPE[k].path];
  const grouped = (list, key) => { const m = new Map(); for (const r of list) m.set(r[key], [...(m.get(r[key]) || []), r]); return id => m.get(id) || []; };
  const linesOf = grouped(order_lines, 'order_id'), reportOf = grouped(line_reports, 'line_id'), refundsOf = grouped(refunds, 'order_id'), ratingOf = grouped(ratings, 'order_id');
  const line = ({ order_id, placed_at, ...l }) => { const [one] = reportOf(l.id); if (!one) return { ...l, report: null }; const { record_id, line_id, ...report } = one; return { ...l, report }; };
  const rating = id => { const [one] = ratingOf(id); if (!one) return null; const { record_id, order_id, ...r } = one; return r; };
  return {
    ...rest,
    holder: holders[0],
    restaurants: restaurants.map(({ cuisine, ...r }) => r),
    orders: orders.map(o => ({ ...o, lines: linesOf(o.id).map(line), refunds: refundsOf(o.id).map(({ order_id, ...r }) => r), rating: rating(o.id) })),
  };
}

const SETS = {
  'menu_item.price_changed': ['item', 'price_cents'], 'menu_item.listing_changed': ['item', 'listed'], 'menu_item.description_changed': ['item', 'description'], 'menu_item.section_changed': ['item', 'section'],
  'menu_item.renamed': ['item', 'name'], 'menu_item.availability_changed': ['item', 'available'], 'restaurant.hours_changed': ['restaurant', 'hours'], 'restaurant.rating_changed': ['restaurant', 'rating'],
};
function statesOf(files) {
  const at = lib.months().map(m => lib.localIso(m + '-15', 12 * 60)), out = [];
  const dishes = new Map(files.base.dishes.map(d => [d.id, { ...d }])), restaurants = new Map(files.base.restaurants.map(r => [r.id, { ...r }]));
  const keep = () => out.push({ at: at[out.length], dishes: [...dishes.values()].map(d => ({ ...d })), restaurants: [...restaurants.values()].map(r => ({ ...r })) });
  for (const step of files.replay.steps) {
    while (out.length < at.length && ms(step.at) >= ms(at[out.length])) keep();
    const set = SETS[step.operation];
    if (!set) { assert.ok(!/^(menu_item|restaurant)\./.test(step.operation || '') || step.operation === 'restaurant.status_changed', step.operation + ' is a catalogue change this tool does not know'); continue; }
    const row = set[0] === 'item' ? dishes.get(step.payload.item_id) : restaurants.get(step.payload.restaurant_id);
    row[set[1]] = step.payload[set[1]];
  }
  while (out.length < at.length) keep();
  assert.deepEqual([...dishes.values()], files.full.dishes, 'the catalogue changes of the replay lead to the dishes of ' + lib.FILES.full);
  for (const r of files.full.restaurants) assert.deepEqual([restaurants.get(r.id).hours, restaurants.get(r.id).rating], [r.hours, r.rating], r.id + ' ends with the hours and the rating of ' + lib.FILES.full);
  return out;
}

const slug = text => text.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function monthsOf(states) {
  const out = empty(PUBLIC);
  for (const { at, dishes, restaurants } of states) {
    const date = at.slice(0, 10), month = at.slice(0, 7), used = new Set();
    const held = new Map();
    for (const d of dishes) if (d.listed) { const key = d.restaurant_id + '\n' + d.section; held.set(key, [...(held.get(key) || []), [d.id, d.price_cents]]); }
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
      out.service_fee_rates.push({ record_id: 'service-fee-' + r.id + '-' + month, date, restaurant_id: r.id, percent: servicePercent(at) });
      out.delivery_fees.push({ record_id: 'delivery-fee-' + r.id + '-' + month, date, restaurant_id: r.id, delivery_fee_cents: r.delivery_fee_cents });
    }
  }
  return out;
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
  return TEXTS_OF.map(file => { const values = [...valuesOf(read(file))].filter(v => !said.has(v)); values.forEach(v => said.add(v)); return { file, values }; });
}

function writeView(view) {
  const entry = (k, v) => JSON.stringify(k) + ': ' + (Array.isArray(v) && v.length ? '[\n' + v.map(r => '  ' + JSON.stringify(r)).join(',\n') + '\n]' : JSON.stringify(v));
  return '{\n' + Object.entries(view).map(([k, v]) => entry(k, v)).join(',\n') + '\n}\n';
}

function judge(menus, ids) {
  const context = observed.context(menus, ids), lines = context.lines;
  const cited = new Map(menus.sources.map(s => [s.source_id, s]));
  const sourceOf = o => (o.kind === 'page' ? PAGE_SOURCE : 'archived-menu-' + o.source_id.replace(/^src-r(\d)-/, 'r-$1-'));
  const from = o => { const s = cited.get(o.source_id); return { source_id: sourceOf(o), collected_at: s.collected_at, page_sha256: s.page_sha256, ...(o.kind === 'page' ? { page_sha256_covers: s.page_sha256_covers } : {}), page_of: o.date }; };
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
  return { context, from, sourceOf, rowOf, pagesOf, governs, standing, priceStanding: (id, cents, o) => { const row = rowOf(id, o); return row ? observed.priceStanding(row, cents) : 'synthetic'; } };
}

const REPLACED = /^(name|section|description): (.+)$/;
const WITH_PLUS = 'price: shown with a plus';
const PRICE_WORDS = { derived: 'the single price of a dish the page shows only in a two-for offer', pickup: 'the page shows it with Pickup chosen, and no page with Delivery chosen shows this price', free: 'no printed price; the page calls the dish free and the App keeps it at $0.00', not_shown: 'no printed price; the App says "Price unavailable" and does not sell the dish', synthetic: 'a synthetic price change of this package' };

function labelsOf(seeds, states, months, menus, cov) {
  const ids = seeds[0].seed.dishes.map(d => d.id), j = judge(menus, ids), out = new Map();
  const put = (id, label) => { assert.ok(!out.has(id), id + ' stands for one record'); out.set(id, label); };
  for (const r of seeds[0].seed.restaurants) {
    const o = j.pagesOf(r.id).at(-1), c = cov.catalog.restaurants.find(x => x.restaurant_id === r.id);
    const fits = seeds.every(s => { const x = s.seed.restaurants.find(y => y.id === r.id); return same(x.hours, observed.weekHours(o.hours)) && same(x.rating, o.rating); });
    put(r.id, fits ? { label: 'mixed', ...j.from(o), kept: ['hours', 'rating', 'its menu'], fields: [...c.synthetic, ...c.mixed].map(f => FIELD_WORDS[f] || f), reason: 'The name is invented and replaces the store\'s. The tags, the delivery fee, the preparation time, the zones and the paused mark are the App\'s own.' }
      : { label: 'synthetic', reason: 'The hours or the rating are not those of the store\'s page.' });
  }
  for (const id of ids) {
    const o = j.pagesOf(j.context.restaurantOf(id)).filter(x => j.rowOf(id, x)).at(-1), row = o && j.rowOf(id, o), both = seeds.map(s => s.seed.dishes.find(d => d.id === id));
    if (!row || !both.every(d => d.name === row.name && d.section === row.section)) { put(id, { label: 'synthetic', reason: 'No page shows a dish of this name in this section.' }); continue; }
    const fields = ['allergens', 'option_groups', 'available'], said = [], prices = both.map(d => observed.priceStanding(row, d.price_cents));
    if (row.description === null) { fields.push('description'); said.push('The page prints no description.'); }
    for (const note of row.notes) { const m = note.match(REPLACED); if (m && m[1] !== 'description') { fields.push(m[1]); said.push('On the page the ' + m[1] + ' differs: ' + m[2] + '.'); } else if (m && m[2] !== 'none shown') said.push('Description: ' + m[2] + '.'); }
    if (row.notes.some(note => note.startsWith(WITH_PLUS))) said.push('Price: the page prints it with a plus, the price before options; the App has no such option and charges this price.');
    if (prices[1] !== 'printed') { fields.push('price_cents'); said.push('Price: ' + PRICE_WORDS[prices[1]] + '.'); }
    else if (prices[0] !== 'printed') { fields.push('price_cents in ' + seeds[0].source.from); said.push('At the fixture\'s clock the dish still has the price before ' + PRICE_WORDS[prices[0]] + '.'); }
    put(id, { label: 'mixed', ...j.from(o), fields, reason: 'Option groups, allergens and the sold-out mark are written for this package' + (row.description === null ? '' : '; the description gives the page\'s facts in this package\'s words') + '.' + (said.length ? ' ' + said.join(' ') : '') });
  }
  const at = new Map(states.map(s => [s.at.slice(0, 10), s.at]));
  for (const s of months.menu_sections) {
    const when = at.get(s.date), { label, page } = j.standing('menu_section', s, when);
    const prices = {}, names = new Set();
    for (const [id, cents] of s.dishes) { const p = j.priceStanding(id, cents, page); if (p !== 'printed') (prices[p] = prices[p] || []).push(id); for (const note of (j.rowOf(id, page) || { notes: [] }).notes) if (note.startsWith('section: ')) names.add(note.slice(9)); }
    const odd = Object.entries(prices).map(([k, list]) => list.join(', ') + ': ' + PRICE_WORDS[k] + '.'), words = [...names].map(x => 'Section name: ' + x + '.');
    if (label === 'synthetic') { put(s.record_id, { label, reason: 'No page shows this section with these dishes.' }); continue; }
    if (label === 'filled') { put(s.record_id, { label, based_on: j.sourceOf(page), ...(words.length ? { note: words.join(' ') } : {}), ...(odd.length ? { prices_not_from_delivery: prices } : {}) }); continue; }
    put(s.record_id, odd.length || words.length ? { label: 'mixed', ...j.from(page), fields: [...(words.length ? ['section'] : []), ...(odd.length ? ['dishes: some prices'] : [])], reason: [...words, ...odd].join(' ') } : { label, ...j.from(page) });
  }
  const below = key => cov.real_share.shown.by_kind.find(k => k.key === key).why;
  const why = {
    service_fee_rate: (f, page) => 'The App charges ' + f.percent + '% in this month. The store\'s page that stands for the month, of ' + page.date + ', prints another rate.',
    delivery_fee: () => below('delivery_fees'),
    opening_hours: () => 'No page shows these hours.',
    store_rating: () => 'No page shows this rating.',
  };
  for (const kind of MONTHLY.slice(1)) for (const r of months[SHAPE[kind].path]) {
    const { label, page } = j.standing(kind, r, at.get(r.date));
    put(r.record_id, label === 'real' ? { label, ...j.from(page), ...(kind === 'store_rating' && r.rating === null ? { note: 'The page prints 0 ratings, so the App shows the restaurant without one.' } : {}) } : label === 'filled' ? { label, based_on: j.sourceOf(page) } : { label, reason: why[kind](r, page) });
  }
  for (const kind of Object.keys(PRIVATE)) for (const id of new Set(seeds.flatMap(s => dig(s.view, SHAPE[kind].path).map(r => String(r[SHAPE[kind].id_field]))))) put(id, { label: 'synthetic' });
  return out;
}

const COVERED_AS = { menu_section: 'sections', opening_hours: 'hours', store_rating: 'store_ratings', service_fee_rate: 'service_fee_rate', delivery_fee: 'delivery_fees' };
function countsOf(states, months, labels, menus) {
  const j = judge(menus, states[0].dishes.map(d => d.id));
  return states.map(({ at, dishes }) => {
    const month = at.slice(0, 7), date = at.slice(0, 10), row = { month };
    for (const kind of MONTHLY) { const t = tally(months[SHAPE[kind].path].filter(r => r.date === date).map(r => labels.get(r.record_id).label)); row[COVERED_AS[kind]] = { real: t.real + t.mixed, filled: t.filled, derived: 0, synthetic: t.synthetic, total: t.real + t.mixed + t.filled + t.synthetic }; }
    const listed = dishes.filter(d => d.listed), count = (shows, derives = () => false) => {
      const c = { real: 0, filled: 0, derived: 0, synthetic: 0, total: listed.length };
      for (const d of listed) { const pages = j.pagesOf(d.restaurant_id), held = j.governs(d.restaurant_id, at); c[pages.some(o => o.date.startsWith(month) && shows(d, o)) ? 'real' : shows(d, held) ? 'filled' : derives(d, held) ? 'derived' : 'synthetic']++; }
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

function manifestOf(cov, kept) {
  const views = [...SEEDS, MONTHS];
  return {
    schema: 'pale.real-data.v1',
    app: 'plateway',
    timezone: lib.ZONE,
    product: 'DoorDash',
    seed_files: views.map(s => s.view),
    labels: DIR + 'labels.json',
    kinds: Object.entries(SHAPE).map(([kind, s]) => ({ kind, ...s, public: PUBLIC.includes(kind), ...(PUBLIC.includes(kind) ? { time_sensitive: true } : { reason: PRIVATE[kind] }) })),
    selection: SELECTION,
    product_counts: [{ kind: 'restaurant', query: 'the search for ' + SEARCHES[0][0] + ' in the same delivery area, which prints "' + SEARCHES[0][1] + ' results"; the other five searches are in record-kinds.md', count: SEARCHES[0][1], captured: cov.catalog.represented_date }],
    clocks: Object.fromEntries(views.map(s => [s.view, s.clock])),
    product_domains: ['doordash.com'],
    pictures: { policy: 'No record holds a picture. The pictures in evidence/data/examples show drawn records beside their source, masked; they are evidence, not data.', licence: null },
    note: 'Written by evidence/tools/real-data.cjs. The first two files in evidence/data/seeds hold the delivered seeds with every record kind as a list, the third the public values by month; evidence/data/record-kinds.md says what differs. Sources are declared in contribution/dataset.json. local_collection, local_distributions and leak_scan are written by collect_stats.py on the contributor\'s machine, names_left_out by the contributor.',
    ...Object.fromEntries(LOCAL.filter(k => kept[k]).map(k => [k, kept[k]])),
  };
}

function kindsPage(ctx) {
  const { seeds, months, labels, man, cov, menus, counts } = ctx;
  const local = name => (man.local_collection || []).find(x => x.kind === name), shown = cov.real_share.shown;
  const rowsOf = kind => [...seeds.map(s => s.view), months].map(v => dig(v, SHAPE[kind].path));
  const inSeed = kind => (MONTHLY.includes(kind) ? n(rowsOf(kind)[2].length) + ' by month' : rowsOf(kind).slice(0, 2).map(l => n(l.length)).join(' and '));
  const four = kind => { const t = tally(rowsOf(kind).flat().map(r => labels.get(String(r[SHAPE[kind].id_field])).label)); return LABELS.map(l => n(t[l])).join(' / '); };
  const archived = cov.catalog.earlier_observations, copies = menus.earlier, stores = [...new Set(copies.map(c => c.restaurant_id))].sort();
  const pages = '`' + PAGE_SOURCE + '`' + '; ' + copies.length + ' archived copies, `archived-menu-...`';
  const why = { delivery_fee: shown.by_kind.find(k => k.key === 'delivery_fees').why };
  const r = c => c.real + ' / ' + n(c.filled), total = key => counts.reduce((sum, row) => { for (const k of ['real', 'filled', 'derived', 'synthetic', 'total']) sum[k] += row[key][k]; return sum; }, { real: 0, filled: 0, derived: 0, synthetic: 0, total: 0 });
  const t = Object.fromEntries(['sections', 'dishes', 'prices', 'descriptions', 'hours', 'store_ratings', 'service_fee_rate', 'delivery_fees'].map(k => [k, total(k)]));
  const places = shown.monthly.reduce((sum, m) => ({ real: sum.real + m.restaurants.real, filled: sum.filled + m.restaurants.filled, total: sum.total + m.restaurants.total }), { real: 0, filled: 0, total: 0 });
  const line = k => n(t[k].real) + ' real, ' + n(t[k].filled) + ' filled' + (t[k].derived ? ', ' + n(t[k].derived) + ' derived' : '') + (t[k].synthetic ? ', ' + n(t[k].synthetic) + ' synthetic' : '') + ' of ' + n(t[k].total);
  const labelled = kind => tally([...new Set(rowsOf(kind).flat().map(x => String(x[SHAPE[kind].id_field])))].map(id => labels.get(id).label));
  const sections = labelled('menu_section'), marked = months.menu_sections.filter(s => labels.get(s.record_id).prices_not_from_delivery).length;
  const dishLabels = seeds[0].seed.dishes.map(d => labels.get(d.id)), withField = f => dishLabels.filter(l => l.fields && l.fields.some(x => x === f || x.startsWith(f + ' '))).length;
  const examples = path.join(appDir, DIR, 'examples'), drawn = fs.existsSync(examples) ? fs.readdirSync(examples).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4)).sort() : [];
  const gaps = [...archived.not_used].sort((a, b) => (a.represented_date < b.represented_date ? -1 : 1));
  const lines = [
    '# Record kinds: Plateway, mirroring DoorDash',
    '',
    'Collected: ' + cov.catalog.represented_date + ' (the six store pages, the search lists and the home feed), ' + [...new Set(copies.map(c => c.retrieved_on))].sort().join(' and ') + ' (the archived copies). Seeds: ' + SEEDS.map(s => '`' + s.from + '` (' + s.about + ', clock ' + s.clock + ')').join(' and ') + '. Window: ' + lib.FIRST + ' to ' + lib.LAST + '. Counting time zone: ' + lib.ZONE + '.',
    '',
    'This page, `real-data.json`, `labels.json` and the three files in `seeds/` are written by `evidence/tools/real-data.cjs` from the delivered seeds, `' + MENUS + '` and `dataset/COVERAGE.json`. The result of the check is in [real-data-report.html](real-data-report.html) and [real-data-report.md](real-data-report.md). The whole window, the pages with their hashes and the rules of reading are in [dataset/COVERAGE.md](../../dataset/COVERAGE.md).',
    '',
    ...table(['Record kind', 'Public?', 'Time-sensitive?', 'Source IDs', 'Collected locally', 'In the seeds', 'Real / mixed / filled / synthetic', 'Reason if synthetic'],
      Object.keys(SHAPE).map(k => [k, PUBLIC.includes(k) ? 'yes' : 'no', PUBLIC.includes(k) ? 'yes' : 'no', PUBLIC.includes(k) ? (k === 'restaurant' ? '`' + PAGE_SOURCE + '`' : pages) : '', PUBLIC.includes(k) && local(k) ? n(local(k).records) : '', inSeed(k), four(k), PRIVATE[k] || why[k] || ''])),
    '',
    'Two numbers stand for the fixture and the dataset. Both hold the same six restaurants and ' + n(seeds[0].seed.dishes.length) + ' dishes, so the check counts each of these twice. No source has a page address here, because an address would pair an App restaurant with a real store; `' + MENUS + '` gives each page an opaque reference and its hash, and the addresses can be given to reviewers on request.',
    '',
    'All public kinds are time-sensitive: menus, prices, hours, ratings and fees change. The seeds\' clocks, ' + [...new Set([...SEEDS, MONTHS].map(s => s.clock.slice(0, 10)))].join(' and ') + ', are within 31 days of the collection, so the check has no note on freshness.',
    '',
    '## What a label says',
    '',
    '- `restaurant`: `mixed`. The menu, the order hours and the rating are the store page\'s. The name is invented and replaces the store\'s; the tags, delivery fee, preparation time, zones and paused mark are the App\'s own.',
    '- `dish`: `mixed`, one record per dish, labelled from the last page that lists it: ' + n(cov.catalog.dishes.december_dishes) + ' dishes from the pages of ' + cov.catalog.represented_date + ' and ' + cov.catalog.dishes.withdrawn + ' from archived copies, which are off the menu at the seeds\' clocks. Name, section and price are the page\'s. Descriptions give the page\'s facts in this package\'s own words (`rewritten`); names, sizes and prices are facts and stay as printed (`facts-only`). Allergens, option groups and the sold-out mark are synthetic on every dish. `fields` also names a replaced brand, restaurant or person name (' + withField('name') + ' dish names, ' + withField('section') + ' dishes by their section), a missing description (' + withField('description') + ') and a price the page does not print, or prints only with Pickup chosen (' + withField('price_cents') + '). ' + cov.catalog.prices_with_a_plus.count + ' dishes of the ' + cov.catalog.represented_date + ' pages are printed with a plus after the price: it is the price before options, which the App charges, because it has no such option for them; their reasons say so.',
    '- `menu_section`: a section with its dishes and their prices on the 15th of a month. `real` when a page of that month shows the section with exactly these dishes and prints every price with Delivery chosen; `mixed` (' + sections.mixed + ') when the section\'s name is shortened or a brand name in it replaced, or a price is not printed or stands only on a page with Pickup chosen; `filled` when the page that shows it is of another date.',
    '- `opening_hours`, `store_rating`, `service_fee_rate`: `real` when a page of that month shows the value, `filled` when it is carried from a page of another date.',
    '- `service_fee_rate`, synthetic: ' + shown.by_kind.find(k => k.key === 'service_fee_rate').why,
    '- `delivery_fee`: synthetic in every month. The pages show an offer, never a standard fee. The kind stays public because the product shows a fee to everybody.',
    '',
    'A filled value is not real. `based_on` names the page it is carried from. A filled section can hold a price its page does not print, or prints only with Pickup chosen: ' + marked + ' of them do, and their `prices_not_from_delivery` lists the dishes by reason, among them the ' + cov.catalog.earlier_prices.synthetic_changes + ' synthetic price changes.',
    '',
    '## By month, and how it relates to `dataset/COVERAGE.md`',
    '',
    'The file `seeds/by-month.json` holds what the App shows on the 15th of each month at 12:00: ' + n(months.menu_sections.length) + ' sections with ' + n(t.prices.total) + ' dish prices, ' + n(months.opening_hours.length) + ' hours of a restaurant on a weekday, and ' + n(months.store_ratings.length) + ' each of ratings, service-fee rates and delivery fees. The instant and the rule are those of the first table under "Real share by record kind and month" in `dataset/COVERAGE.md`. `evidence/tools/real-data.cjs` replays the catalogue changes, counts again and stops if one number of one month differs.',
    '',
    ...table(['`dataset/COVERAGE.md`', 'Here', 'Both, over the ' + counts.length + ' months'], [
      ['Restaurants', '`restaurant`, once and not by month; there a restaurant counts as real in a month that has a page of it, which the next table gives', places.real + ' real, ' + places.filled + ' filled of ' + places.total],
      ['Menu sections', '`menu_section`; real there is real or mixed here', line('sections')],
      ['Dishes', 'the dishes inside `menu_section`; the records of `dish` stand for the seeds\' clocks', line('dishes')],
      ['Prices', 'the prices inside `menu_section`', line('prices')],
      ['Descriptions (text rewritten)', 'a field of `dish`; the earlier descriptions are in `dataset/replay.json`', line('descriptions')],
      ['Hours (restaurant-days)', '`opening_hours`', line('hours')],
      ['Store ratings', '`store_rating`', line('store_ratings')],
      ['Service-fee rate', '`service_fee_rate`', line('service_fee_rate')],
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
    ...(man.local_collection ? [
      ...table(['Record kind', 'Records', 'From the pages of ' + cov.catalog.represented_date, 'From archived copies', 'By month', 'Raw files', 'Size in bytes', 'SHA-256 of the sorted raw file list'], PUBLIC.map(local).map(x => [x.kind, n(x.records), n(x.by_source[PAGE_SOURCE] || 0), n(x.records - (x.by_source[PAGE_SOURCE] || 0)), Object.entries(x.by_month).map(([k, v]) => k + ' ' + n(v)).join(', '), x.raw_files, n(x.raw_bytes), '`' + x.raw_list_sha256 + '`'])),
      '',
      'What counts as one record:',
      '',
      ...PUBLIC.map(name => '- ' + name + ': ' + COLLECTED_AS[name] + '.'),
      '',
      'The pages of ' + cov.catalog.represented_date + ' are in two saved browser sessions, one with the searches and one with the six store pages. The month is the date the page shows, not the date it was fetched.',
    ] : ['Not filled in yet.']),
    '',
    'The scan searches for the real names, numbers and addresses of the collected stores, and for each brand, restaurant and person name that was replaced.' + (man.names_left_out ? ' ' + man.names_left_out.reason + ' They would hit by chance, so the scan leaves them out: they stand in ' + n(man.names_left_out.places) + ' texts of the three files, and each dish name among these was compared with the page that prints it.' : ''),
    '',
    'Read and not used: ' + gaps.length + ' more archived copies. They are not in the numbers above.',
    '',
    ...gaps.map(g => '- ' + g.restaurant_id + ', ' + g.represented_date + ': ' + (g.restaurant_id === 'r-6' ? 'seen with Pickup chosen; this store\'s pickup prices are lower than its delivery prices, and the App only delivers' : 'an earlier copy of a New York date whose later copy is used') + '.'),
    '',
    'How the seeds\' records were chosen: ' + SELECTION,
    '',
    'The product\'s own count: each saved search page prints its number of results. ' + SEARCHES.map(([word, count]) => word + ' ' + n(count)).join(', ') + ' (' + cov.catalog.represented_date + ', one delivery area). A result can stand in several searches. The App has six restaurants on purpose: each has its full menu, ' + n(cov.catalog.dishes.december_dishes) + ' dishes on sale at the seeds\' clocks, and no more restaurants were asked for.',
    '',
    '## Advisory notes and exceptions',
    '',
    '- restaurant, filter `cuisine`: one restaurant for each value, below the five the check suggests, for the reason above. `cuisine` is the first of the restaurant\'s `cuisines`; the App filters by all of them.',
    ...(man.local_distributions ? ['- restaurant.cuisine: the six are one per search, not a sample of the ' + n(local('restaurant').records) + ' stores collected, so the two distributions differ. On the cards the value is the first tag the store carries.'] : []),
    '- delivery_fee, all months below 80%: ' + why.delivery_fee + ' The kind stays public, so the share in the report\'s heading counts these records against the dataset.',
    '- service_fee_rate, ' + counts.filter(c => c.month < cov.catalog.represented_date.slice(0, 7) && (c.service_fee_rate.real + c.service_fee_rate.filled) * 100 < 80 * c.service_fee_rate.total).length + ' months below 80%: the reason is given above.',
    '',
    '## Drawn examples',
    '',
    'The check draws up to three records from the hash of `labels.json`. Each picture shows the part of the saved page\'s own data the record was read from, with the page\'s field names, beside the stored record. A store, brand or person name is covered; no address, logo or photo is in it. A description stands there in the page\'s words; the dataset records hold a text rewritten from its facts, and only a bare fact, such as a size, can read the same.',
    '',
    ...drawn.map(id => { const l = labels.get(id); assert.ok(l && ['real', 'mixed'].includes(l.label), id + ' is a drawn record'); return '- [`' + id + '`](examples/' + id + '.png), ' + l.label + ', from `' + l.source_id + '`.'; }),
    '',
    '## Why the check reads the files in `seeds/`',
    '',
    'The check expects every record kind as a list of records with an ID of their own. `fixture.json` and `dataset.json` hold the delivered seeds, every record and every text, with these changes of shape:',
    '',
    '- Order lines, reports, refunds and ratings stand in lists of their own, with the ID of their order or line, instead of inside the order.',
    '- `holders` is a list of the one account holder.',
    '- Each restaurant has `cuisine`, the first of its `cuisines`.',
    '- `derived_from` and `derived_sha256` name the delivered seed and its hash. The lists by month are empty here.',
    '',
    '`by-month.json` holds the lists by month and, in `other_values`, every text and number of `' + TEXTS_OF.join('`, `') + '` that the two seeds don\'t have, so both leak scans read all delivered dataset files. Hashes are left out. The tool turns the first two files back into their seeds and stops if one value differs. No App reads these files.',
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
  const cov = read('dataset/COVERAGE.json'), menus = read(MENUS), files = { base: read(lib.FILES.base), replay: read(lib.FILES.replay), full: read(lib.FILES.full) };
  assert.match(JSON.stringify(menus.text_policy || ''), /rewritten/, MENUS + ' says that the descriptions are rewritten');
  const seeds = SEEDS.map(source => { const seed = read(source.from); return { source, seed, view: viewOf(seed, source) }; });
  for (const { source, seed, view } of seeds) assert.deepEqual(seedOf(view), seed, source.view + ' holds the same data as ' + source.from);
  const states = statesOf(files), lists = monthsOf(states);
  const months = { derived_from: MONTHS.from, about: MONTHS.about, ...empty(Object.keys(SHAPE).filter(k => k !== 'cart_line')), cart: { lines: [] }, ...lists, other_values: textsOf(seeds) };
  const labels = labelsOf(seeds, states, lists, menus, cov), counts = countsOf(states, lists, labels, menus);
  agree(counts, cov);
  const where = path.join(appDir, DIR, 'real-data.json'), old = fs.existsSync(where) ? JSON.parse(fs.readFileSync(where, 'utf8')) : {};
  const man = manifestOf(cov, Object.fromEntries(LOCAL.map(k => [k, old[k]])));
  const ctx = { seeds, states, months, labels, counts, man, cov, menus };
  return { ...ctx, files: {
    ...Object.fromEntries(seeds.map(s => [s.source.view, writeView(s.view)])),
    [MONTHS.view]: writeView(months),
    [DIR + 'labels.json']: writeLabels(labels),
    [DIR + 'real-data.json']: JSON.stringify(man, null, 2),
    [DIR + 'record-kinds.md']: kindsPage(ctx),
  } };
}

module.exports = { SEEDS, MONTHS, SHAPE, PUBLIC, MONTHLY, LABELS, viewOf, seedOf, labelsOf, countsOf, agree, tally, dig, build };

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
