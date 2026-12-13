'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const observed = require('../dataset/observed.cjs');
const PLACEHOLDER = 'No description on the menu.';
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const SYNTHETIC_RESTAURANT_FIELDS = ['name', 'cuisines', 'delivery_fee_cents', 'prep_minutes', 'zones', 'status'];
const SOURCE_ID = /^src-r\d-\d{4}-\d{2}-\d{2}$/;
const RETRIEVED_ON = {
  'src-r6-2025-07-11': '2026-12-09', 'src-r4-2025-10-17': '2026-12-09', 'src-r2-2026-02-22': '2026-12-09',
  'src-r6-2026-04-25': '2026-12-09', 'src-r4-2026-06-01': '2026-12-09',
  'src-r1-2025-05-14': '2026-12-12', 'src-r2-2025-10-18': '2026-12-12', 'src-r2-2025-10-19': '2026-12-12',
  'src-r4-2025-10-24': '2026-12-12', 'src-r4-2025-10-28': '2026-12-12', 'src-r4-2025-11-01': '2026-12-12',
  'src-r2-2025-12-24': '2026-12-12', 'src-r2-2026-02-07': '2026-12-12', 'src-r1-2026-02-22': '2026-12-12',
  'src-r2-2026-03-06': '2026-12-12', 'src-r6-2025-10-19': '2026-12-12', 'src-r2-2025-10-20': '2026-12-12',
  'src-r6-2025-12-20': '2026-12-12',
};
const REWRITTEN = 'descriptions rewritten in this package\'s own words';
const ADDRESS = /(?:doordash\.com|web\.archive\.org)\/[^\s"')]*/g;
const REFERENCE_EVIDENCE = /^evidence\/(?:reference\/|tools\/reference\.cjs$|README\.md$|layout\/README\.md$)/;
const BRANDS = /\b(coca-cola|coke|pepsi|sprite|fanta|7 ?up|mountain dew|dr\.? pepper|snapple|red bull|monster energy|celsius|poppi|olipop|canada dry|schweppes|evian|fiji|pellegrino|perrier|acqua panna|poland spring|saratoga|topo[- ]chico|brisk|lipton|arizona|gatorade|sunkist|limca|thums up|thumbs up|essentia|smartwater|vitaminwater|ito en|hal's|natalie's|lemon perfect|just ice tea|open water|high tide|gorgie|ibarra|nutella|oreo|reese'?s|biscoff|lotus biscoff|godiva|ferrero|kinder|m&m'?s?|nilla|funfetti|kit ?kat|hershey'?s|snickers|twix|haribo|cafe du monde|sun noodle|kahlua|pentire|purezza)\b/i;
const PLACES = /\b(New York(?![- ]style)|NYC|skyline|logo)\b/i;
const MARKUP = /\*\*|__|`|~~|\]\(|^\s*(?:#|>|[-*+]\s)|<\/?[a-z][^>]*>/im;
const OF_A_PICTURE = /\b(?:pictures?|pictured|photos?|photographs?|images?)\b/i;
const PICKUP_ONLY = 'price: seen only with Pickup chosen';
const wordsOut = text => text.match(BRANDS) || text.match(PLACES);
const SHOWS = {
  'r-1.jpg': ['pad thai', [/\bpad thai\b/i]],
  'r-2.jpg': ['a noodle soup', [/\bnoodle/i, /\bsoup\b/i]],
  'r-3.jpg': ['a Greek salad', [/\bgreek salad\b/i]],
  'r-4.jpg': ['a chicken quesadilla', [/\bquesadilla\b/i]],
  'r-5.jpg': ['croissants', [/\bcroissant\b/i]],
  'r-6.jpg': ['a thali with naan', [/\bnaan\b/i]],
  'mi-1.jpg': ['pad thai', [/\bpad thai\b/i]],
  'mi-2.jpg': ['a chicken curry', [/\bcurry\b/i], 'Chicken'],
  'mi-8.jpg': ['beef noodle soup', [/\bbeef\b/i, /\bnoodle/i, /\bsoup\b/i]],
  'mi-9.jpg': ['pork and chive dumplings', [/\bpork\b/i, /\bchives?\b/i, /\bdumplings?\b/i]],
  'mi-11.jpg': ['kung pao chicken', [/\bkung pa?o\b/i, /\bchicken\b/i]],
  'mi-18.jpg': ['baklava', [/^baklava$/i]],
  'mi-21.jpg': ['cheese quesadillas', [/\bcheese\b/i, /\bquesadilla\b/i]],
  'mi-22.jpg': ['tortilla chips and guacamole', [/\bchips\b/i, /\bguacamole\b/i]],
  'mi-23.jpg': ['street corn', [/^elote$/i]],
  'mi-25.jpg': ['plain croissants', [/^butter croissant$/i]],
  'mi-31.jpg': ['butter chicken', [/\bbutter chicken\b/i]],
  'mi-32.jpg': ['a chickpea curry', [/\b(chole|chana|chickpea)/i]],
  'mi-33.jpg': ['garlic naan', [/^garlic naan$/i]],
  'mi-34.jpg': ['samosas', [/^samosas?$/i]],
  'mi-35.jpg': ['a meat biryani', [/\bbiryani\b/i, /\b(lamb|goat|mutton)\b/i]],
  'mi-7.jpg': ['wontons in chilli oil', [/\bwonton/i]],
  'mi-12.jpg': ['stir-fried green vegetables', [/\bvegetable/i]],
  'mi-15.jpg': ['grilled salmon', [/\bsalmon\b/i]],
  'mi-17.jpg': ['a Greek salad with a slab of feta', [/\bgreek salad\b/i]],
  'mi-26.jpg': ['egg salad sandwiches', [/\begg salad\b/i, /\bsandwich\b/i]],
  'mi-28.jpg': ['a croissant filled with pistachio cream', [/\bpistachio\b/i, /\bcroissant\b/i]],
  'mi-30.jpg': ['a jug of lemonade', [/\blemonade\b/i]],
  'mi-38.jpg': ['roasted chicken wings', [/\bwings?\b/i]],
  'mi-48.jpg': ['fried onion fritters', [/\bonion\b/i, /\bpakoda|pakora\b/i]],
  'mi-57.jpg': ['fried rice with egg and tomato', [/\bfried rice\b/i]],
  'mi-99.jpg': ['steamed soup dumplings', [/\bsoup dumpling/i]],
  'mi-332.jpg': ['roast potatoes', [/\bpotatoes\b/i]],
  'mi-336.jpg': ['pita bread cut into pieces', [/\bpita\b/i]],
  'mi-397.jpg': ['half a roast chicken', [/\bhalf-chicken\b/i]],
  'mi-398.jpg': ['nachos with beans, cheese and guacamole', [/\bnachos\b/i]],
  'mi-465.jpg': ['a cheesecake slice under strawberries', [/\bstrawberry\b/i, /\bcheesecake\b/i]],
  'mi-466.jpg': ['a slice of chocolate layer cake', [/\bchocolate\b/i, /\bcake\b/i]],
  'mi-468.jpg': ['a slice of red velvet cake', [/\bred velvet\b/i]],
  'mi-640.jpg': ['a chickpea curry with a fried bread', [/\bchole\b/i, /\bbhatura\b/i]],
  'mi-643.jpg': ['a bowl of pani puri', [/\bpani puri\b/i]],
  'mi-647.jpg': ['grilled paneer pieces', [/\bpaneer\b/i]],
  'mi-649.jpg': ['a salad of peanuts, onion and green chillies', [/\bpeanuts?\b/i, /\bchill?i\b/i]],
};

const read = (dir, rel) => JSON.parse(fs.readFileSync(path.join(dir, rel), 'utf8'));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const key = d => d.restaurant_id + ' / ' + d.section + ' / ' + d.name;

function load(dir = ROOT) {
  const exists = rel => fs.existsSync(path.join(dir, rel));
  const need = ['fixtures/minimal.json', 'dataset/menus.json', 'dataset/base.json', 'dataset/full.json', 'dataset/COVERAGE.json', 'gui/photos/PHOTOS.json', 'contribution/dataset.json'];
  const missing = need.filter(rel => !exists(rel));
  if (missing.length) return { missing };
  const [seed, menus, base, full, coverage, photos, dataset] = need.map(rel => read(dir, rel));
  return { missing: [], dir, seed, menus, base, full, coverage, photos, dataset };
}

function menuProblems({ seed, menus }) {
  const out = [];
  const december = seed.dishes.slice(0, menus.dishes.length);
  const gone = observed.withdrawn(menus).list;
  const tail = seed.dishes.slice(menus.dishes.length);
  if (tail.length !== gone.length) out.push('withdrawn dishes: the fixture has ' + tail.length + ', the archived copies give ' + gone.length);
  gone.forEach((d, i) => {
    const m = tail[i];
    if (!m) return;
    const want = { restaurant_id: d.restaurant_id, section: d.section, name: d.name, description: d.description || PLACEHOLDER, price_cents: d.price_cents, listed: false };
    const got = { restaurant_id: m.restaurant_id, section: m.section, name: m.name, description: m.description, price_cents: m.price_cents, listed: m.listed };
    if (!same(want, got)) out.push(m.id + ': ' + JSON.stringify(got) + ' differs from the withdrawn ' + JSON.stringify(want));
    if (menus.dishes.some(x => x.restaurant_id === d.restaurant_id && x.section === d.section && x.name === d.name)) out.push(m.id + ': ' + key(d) + ' is on the ' + menus.represented_date + ' menu, so it is not withdrawn');
  });
  for (const seen of menus.restaurants) {
    const mine = december.filter(d => d.restaurant_id === seen.restaurant_id), theirs = menus.dishes.filter(d => d.restaurant_id === seen.restaurant_id);
    if (mine.length !== theirs.length) out.push(seen.restaurant_id + ': ' + mine.length + ' dishes, the observed menu has ' + theirs.length);
    theirs.forEach((d, i) => {
      const m = mine[i];
      if (!m) return;
      const want = { section: d.section, name: d.name, description: d.description || PLACEHOLDER, price_cents: d.price_cents };
      const got = { section: m.section, name: m.name, description: m.description, price_cents: m.price_cents };
      if (!same(want, got)) out.push(m.id + ': ' + JSON.stringify(got) + ' differs from the observed ' + JSON.stringify(want));
    });
    for (const d of theirs) if (Object.hasOwn(seen.dropped_sections, d.section)) out.push(key(d) + ': a dropped section is on the menu');
    const keys = theirs.map(key);
    for (const k of new Set(keys.filter((k, i) => keys.indexOf(k) !== i))) out.push(k + ': repeated on the observed menu');
  }
  for (const d of december) if (d.listed !== true) out.push(d.id + ': a dish of the observed menus is off the menu at the fixture clock');
  for (const d of seed.dishes) if (!menus.restaurants.some(r => r.restaurant_id === d.restaurant_id)) out.push(d.id + ': its restaurant has no observed menu');
  const ids = seed.dishes.map(d => d.id);
  if (new Set(ids).size !== ids.length) out.push('dishes: an id is used twice');
  const texts = [['menus', menus.dishes], ...(menus.earlier || []).map(e => ['menus ' + e.source_id, e.rows]), ['fixture', seed.dishes]];
  for (const [label, rows] of texts) for (const d of rows) {
    const text = d.description || '', m = text.match(MARKUP) || text.match(OF_A_PICTURE);
    if (m) out.push(label + ' ' + (d.id || key(d)) + ': the description ' + (MARKUP.test(text) ? 'holds markup, ' : 'speaks of a picture, ') + JSON.stringify(m[0]));
  }
  return [...out, ...pickupProblems(menus)];
}

function pickupProblems(menus) {
  const out = [], copies = menus.earlier || [];
  for (const e of copies) if (!['Delivery', 'Pickup'].includes(e.order_type_shown)) out.push(e.source_id + ': no word on whether the page was seen with Delivery or with Pickup chosen');
  const named = r => [r.section, r.name].map(t => t.replace(/\s+/g, ' ').trim().toLowerCase()).join(' / ');
  const placed = (e, r, i) => r.december.length ? 'december ' + r.december[0] : named(r) + ' / ' + e.rows.slice(0, i).filter(x => named(x) === named(r)).length;
  for (const restaurant of menus.restaurants) {
    const own = copies.filter(e => e.restaurant_id === restaurant.restaurant_id), delivered = new Set();
    menus.dishes.forEach((d, i) => { if (d.restaurant_id === restaurant.restaurant_id) delivered.add('december ' + i + ' at ' + d.price_cents); });
    for (const e of own) if (e.order_type_shown === 'Delivery') e.rows.forEach((r, i) => delivered.add(placed(e, r, i) + ' at ' + r.price_cents));
    for (const e of own) e.rows.forEach((r, i) => {
      const alone = e.order_type_shown === 'Pickup' && !delivered.has(placed(e, r, i) + ' at ' + r.price_cents), says = (r.notes || []).includes(PICKUP_ONLY);
      if (alone !== says) out.push(e.source_id + ' ' + key(r) + ': ' + (alone ? 'no page with Delivery chosen shows this price, and the row does not say so' : 'the row says that only a Pickup page shows this price, but a page with Delivery chosen does'));
    });
  }
  return out;
}

function brandProblems({ seed, menus, base, full }) {
  const out = [];
  const scan = (label, dishes, restaurants = []) => {
    for (const d of dishes) for (const field of ['name', 'section', 'description']) {
      const m = typeof d[field] === 'string' && wordsOut(d[field]);
      if (m) out.push(label + ' ' + (d.id || key(d)) + ' ' + field + ': ' + m[0]);
    }
    for (const r of restaurants) { const m = wordsOut(r.name); if (m) out.push(label + ' ' + r.id + ' name: ' + m[0]); }
  };
  scan('fixture', seed.dishes, seed.restaurants);
  scan('menus', menus.dishes);
  for (const e of menus.earlier || []) scan('menus ' + e.restaurant_id + ' ' + e.represented_date, e.rows);
  scan('base', base.dishes, base.restaurants);
  scan('full', full.dishes, full.restaurants);
  for (const o of [...seed.orders, ...full.orders]) for (const l of o.lines) { const m = wordsOut(l.name); if (m) out.push('order line ' + l.id + ': ' + m[0]); }
  return out;
}

function photoProblems({ seed, menus, photos }) {
  const out = [];
  for (const photo of photos.photos) {
    const shows = SHOWS[photo.file];
    if (!shows) { out.push(photo.file + ': no reviewed subject, so it cannot be shown'); continue; }
    if (photo.kind === 'restaurant') {
      const menu = seed.dishes.filter(d => d.restaurant_id === photo.id);
      if (!menu.some(d => shows[1].every(re => re.test(d.name)))) out.push(photo.file + ' shows ' + shows[0] + ', which the menu of ' + photo.id + ' does not have');
      continue;
    }
    const dish = seed.dishes.find(d => d.id === photo.id);
    if (!dish) { out.push(photo.file + ': ' + photo.id + ' is not a dish'); continue; }
    if (!shows[1].every(re => re.test(dish.name))) out.push(photo.file + ' shows ' + shows[0] + ', not ' + dish.name + ' (' + dish.id + ')');
    if (shows[2]) {
      const group = dish.option_groups.find(g => g.options.some(o => o.name === shows[2])), kept = photo.not_with_options || [];
      const open = group ? group.options.filter(o => o.name !== shows[2] && !kept.includes(o.id)) : [];
      if (!group) out.push(photo.file + ' shows ' + shows[0] + ', but no option of ' + dish.id + ' is ' + shows[2]);
      if (open.length) out.push(photo.file + ' shows ' + shows[0] + ', but its record does not keep it off ' + dish.id + ' with ' + open.map(o => o.name + ' (' + o.id + ')').join(', '));
    }
    if (!menus.dishes.some(d => d.restaurant_id === dish.restaurant_id && d.name === dish.name && d.section === dish.section)) out.push(photo.file + ': ' + dish.id + ' is not an observed dish');
  }
  return out;
}

function markProblems({ seed, menus, base, coverage, dataset }) {
  const out = [];
  const c = coverage.catalog;
  if (!c) return ['COVERAGE.json has no catalog section'];
  if (c.archive_sha256 !== menus.archive_sha256 || c.represented_date !== menus.represented_date) out.push('catalog: archive hash or represented date differs from dataset/menus.json');
  if (!/^[0-9a-f]{64}$/.test(c.archive_sha256 || '')) out.push('catalog: no archive SHA-256');
  for (const seen of menus.restaurants) {
    const row = c.restaurants.find(r => r.restaurant_id === seen.restaurant_id), r = seed.restaurants.find(x => x.id === seen.restaurant_id);
    if (!row || !r) { out.push(seen.restaurant_id + ': no row in COVERAGE or no restaurant in the fixture'); continue; }
    const marks = [...row.real, ...row.mixed, ...row.synthetic];
    const theirs = menus.dishes.filter(d => d.restaurant_id === r.id), mine = seed.dishes.slice(0, menus.dishes.length).filter(d => d.restaurant_id === r.id);
    const menuReal = theirs.length === mine.length && theirs.every((d, i) => mine[i].name === d.name && mine[i].section === d.section && mine[i].price_cents === d.price_cents && mine[i].description === (d.description || PLACEHOLDER));
    if (row.real.includes('menu') !== menuReal) out.push(r.id + ': menu marked ' + (row.real.includes('menu') ? 'real' : 'not real') + ', but the fixture menu ' + (menuReal ? 'equals' : 'differs from') + ' the observed one');
    const ratingReal = same(r.rating, seen.rating);
    if (row.real.includes('rating') !== ratingReal) out.push(r.id + ': rating marked ' + (row.real.includes('rating') ? 'real' : 'not real') + ', but it ' + (ratingReal ? 'equals' : 'differs from') + ' the observed rating');
    if ((r.rating === null) !== (seen.rating === null)) out.push(r.id + ': the page ' + (seen.rating === null ? 'showed no rating, but the App holds one' : 'showed a rating, but the App holds none'));
    if (row.synthetic.includes('rating')) out.push(r.id + ': rating is marked synthetic, but every rating the App shows is the one its page shows');
    const changed = DAYS.filter(day => !same(r.hours[day], seen.order_hours[day]));
    const closes = DAYS.filter(day => r.hours[day].length && seen.order_hours[day].length && r.hours[day].at(-1)[1] === seen.order_hours[day].at(-1)[1]).length;
    if (row.real.includes('hours') !== !changed.length) out.push(r.id + ': hours marked ' + (row.real.includes('hours') ? 'real' : 'not real') + ', but ' + changed.length + ' days differ from the page');
    if (row.mixed.includes('hours') !== (changed.length > 0 && closes > 0)) out.push(r.id + ': hours marked ' + (row.mixed.includes('hours') ? 'mixed' : 'not mixed') + ', but ' + changed.length + ' days differ and ' + closes + ' closing times are the page\'s');
    for (const f of SYNTHETIC_RESTAURANT_FIELDS) if (!row.synthetic.includes(f)) out.push(r.id + ': ' + f + ' is not marked synthetic');
    if (marks.length !== new Set(marks).size) out.push(r.id + ': a field has two marks');
    if (row.source_id !== seen.source_id || row.collected_at !== seen.collected_at) out.push(r.id + ': saved page or collection time differs from dataset/menus.json');
    if (row.dishes !== theirs.length) out.push(r.id + ': COVERAGE counts ' + row.dishes + ' dishes, the observed menu has ' + theirs.length);
  }
  const d = c.dishes;
  if (d.records !== seed.dishes.length || d.mixed !== seed.dishes.length) out.push('dishes: COVERAGE counts ' + d.records + ' records and ' + d.mixed + ' mixed, the fixture has ' + seed.dishes.length);
  const placeholders = seed.dishes.filter(x => x.description === PLACEHOLDER).length, empty = menus.dishes.filter(x => !x.description).length;
  const ofDecember = seed.dishes.slice(0, menus.dishes.length).filter(x => x.description === PLACEHOLDER).length;
  if (d.placeholder_descriptions !== placeholders) out.push('dishes: ' + d.placeholder_descriptions + ' placeholders in COVERAGE, ' + placeholders + ' in the fixture');
  if (d.placeholder_descriptions_december !== ofDecember || ofDecember !== empty) out.push('dishes: ' + d.placeholder_descriptions_december + ' December placeholders in COVERAGE, ' + ofDecember + ' in the fixture, ' + empty + ' empty on the pages');
  if (d.december_dishes !== menus.dishes.length || d.withdrawn !== seed.dishes.length - menus.dishes.length) out.push('dishes: COVERAGE counts ' + d.december_dishes + ' December dishes and ' + d.withdrawn + ' withdrawn, the fixture has ' + menus.dishes.length + ' and ' + (seed.dishes.length - menus.dishes.length));
  const notShown = (c.prices_not_shown || {}).dishes || [];
  const zero = seed.dishes.filter(x => x.price_cents === 0);
  if ((c.prices_not_shown || {}).count !== notShown.length || notShown.length !== zero.length) out.push('prices not shown: COVERAGE lists ' + notShown.length + ' dishes, the fixture has ' + zero.length + ' at 0 cents');
  for (const row of notShown) {
    const dish = seed.dishes.find(x => x.id === row.item_id), at = seed.dishes.indexOf(dish), seen = [...menus.dishes, ...observed.withdrawn(menus).list][at];
    if (!dish || dish.price_cents !== 0) { out.push('prices not shown: ' + row.item_id + ' is not a dish of the fixture at 0 cents'); continue; }
    if (dish.available !== row.available) out.push('prices not shown: ' + row.item_id + ' is ' + (dish.available ? 'available' : 'unavailable') + ' in the fixture, COVERAGE says ' + row.available);
    if (!seen || seen.price_cents !== 0 || seen.section !== row.section || seen.name !== dish.name || row.restaurant_id !== dish.restaurant_id) out.push('prices not shown: ' + row.item_id + ' does not match its row on the observed menu');
    if (row.listed !== (at < menus.dishes.length)) out.push('prices not shown: ' + row.item_id + ' is ' + (at < menus.dishes.length ? '' : 'not ') + 'on the ' + menus.represented_date + ' menu, COVERAGE says ' + row.listed);
    if (dish.available !== /^kept available/.test(row.treatment)) out.push('prices not shown: ' + row.item_id + ' is ' + (dish.available ? 'available' : 'unavailable') + ', which its stated treatment does not say');
  }
  const over = c.menu_over_time || {};
  const moves = (over.rows || []).reduce((sum, row) => sum + row.joined_the_menu + row.left_the_menu, 0);
  if (moves !== over.steps) out.push('the menu over time: the rows add up to ' + moves + ', COVERAGE says ' + over.steps + ' observed steps');
  const described = c.descriptions_over_time || {};
  const descriptions = (described.rows || []).reduce((sum, row) => sum + row.dishes, 0);
  if (descriptions !== described.events) out.push('descriptions over time: the rows add up to ' + descriptions + ', COVERAGE says ' + described.events + ' changes');
  const timed = c.hours_over_time || {};
  if ((timed.rows || []).length !== timed.events || (timed.rows || []).reduce((sum, row) => sum + row.days.length, 0) !== timed.restaurant_days) out.push('hours over time: COVERAGE says ' + timed.events + ' changes over ' + timed.restaurant_days + ' restaurant-days, the rows give ' + (timed.rows || []).length + ' and ' + (timed.rows || []).reduce((sum, row) => sum + row.days.length, 0));
  const rated = c.ratings_over_time || {};
  if ((rated.rows || []).length !== rated.events) out.push('ratings over time: COVERAGE says ' + rated.events + ' changes, the rows give ' + (rated.rows || []).length);
  const latest = new Map(seed.dishes.map(x => [x.id, x.price_cents]));
  const earlier = base.dishes.filter(x => latest.get(x.id) !== x.price_cents).length;
  if (c.earlier_prices.dishes_priced_differently_at_window_start !== earlier) out.push('earlier prices: COVERAGE counts ' + c.earlier_prices.dishes_priced_differently_at_window_start + ', dataset/base.json has ' + earlier);
  const source = dataset.sources.find(s => s.source_id === 'observed-menus');
  const last = menus.restaurants.map(r => r.collected_at).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1);
  if (!source || source.kind !== 'collected' || source.uri !== 'dataset/menus.json' || !source.collection || source.collection.collected_at !== last) out.push('contribution/dataset.json: the observed-menus source is missing or its kind, URI or collection time is wrong');
  if (!dataset.record_source_ids.includes('observed-menus')) out.push('contribution/dataset.json: observed-menus is not a record source');
  const copies = (c.earlier_observations || {}).copies || [];
  for (const id of Object.keys(RETRIEVED_ON)) if (!(menus.earlier || []).some(e => e.source_id === id)) out.push('earlier observations: ' + id + ' has a recorded retrieval date but is not a copy in dataset/menus.json');
  if (copies.length !== (menus.earlier || []).length) out.push('earlier observations: COVERAGE lists ' + copies.length + ' archived copies, dataset/menus.json has ' + (menus.earlier || []).length);
  for (const e of menus.earlier || []) {
    const tag = e.restaurant_id + ' ' + e.represented_date;
    const seen = menus.restaurants.find(r => r.restaurant_id === e.restaurant_id);
    if (!SOURCE_ID.test(e.source_id || '') || e.source_id !== 'src-' + e.restaurant_id.replace('-', '') + '-' + e.represented_date || !seen) out.push(tag + ': the saved copy is not cited as src-<restaurant><the date it represents>');
    if (!/^[0-9a-f]{64}$/.test(e.sha256 || '') || !RETRIEVED_ON[e.source_id] || e.retrieved_on !== RETRIEVED_ON[e.source_id]) out.push(tag + ': no SHA-256, or a retrieval date that is not the one recorded for ' + e.source_id + ' (' + (RETRIEVED_ON[e.source_id] || 'no date is recorded for it') + ')');
    const row = copies.find(o => o.restaurant_id === e.restaurant_id && o.represented_date === e.represented_date);
    if (!row || row.source_id !== e.source_id || row.sha256 !== e.sha256 || row.retrieved_on !== e.retrieved_on || row.dishes !== e.rows.length) out.push(tag + ': COVERAGE does not cite this copy as dataset/menus.json does');
    const src = dataset.sources.find(x => x.uri === 'dataset/menus.json#' + e.source_id);
    if (!src || src.kind !== 'collected' || !src.description.includes(e.sha256) || !dataset.record_source_ids.includes(src.source_id)) out.push(tag + ': contribution/dataset.json does not cite this copy with its SHA-256 as a record source');
    const earliest = (menus.earlier || []).filter(x => x.restaurant_id === e.restaurant_id).sort((a, b) => a.represented_date < b.represented_date ? -1 : 1)[0];
    if (earliest.represented_date === e.represented_date) {
      const firsts = new Map();
      for (const copy of (menus.earlier || []).filter(x => x.restaurant_id === e.restaurant_id).sort((a, b) => a.represented_date < b.represented_date ? -1 : 1)) {
        for (const r of copy.rows) for (const i of r.december) if (!firsts.has(i)) firsts.set(i, r.price_cents);
      }
      const own = menus.dishes.map((d, i) => [i, d]).filter(([, d]) => d.restaurant_id === e.restaurant_id);
      const ids = seed.dishes.filter(d => d.restaurant_id === e.restaurant_id).map(d => d.id);
      own.forEach(([i], n) => {
        const at = base.dishes.find(d => d.id === ids[n]);
        const want = firsts.has(i) ? firsts.get(i) : menus.dishes[i].price_cents;
        if (!at || at.price_cents !== want) out.push(tag + ': ' + ids[n] + ' starts the window at ' + (at && at.price_cents) + ', the first copy that lists it gives ' + want);
      });
    }
  }
  return out;
}

function sourceProblems({ dir, menus, coverage, dataset }) {
  const out = [];
  const ids = new Set();
  for (const s of menus.sources || []) {
    if (!SOURCE_ID.test(s.source_id)) out.push(s.source_id + ': not an opaque reference of the form src-<restaurant><the date it represents>');
    if (s.source_id !== 'src-' + s.restaurant_id.replace('-', '') + '-' + s.represented_date) out.push(s.source_id + ': the reference does not name its restaurant and date');
    if (!/^[0-9a-f]{64}$/.test(s.page_sha256 || '') || !s.page_sha256_covers || !s.collected_at || !['method', 'earlier_method'].includes(s.method)) out.push(s.source_id + ': no page hash, no statement of what the hash covers, no collection date or no method');
    if (ids.has(s.source_id)) out.push(s.source_id + ': cited twice');
    ids.add(s.source_id);
  }
  const want = [...menus.restaurants.map(r => 'src-' + r.restaurant_id.replace('-', '') + '-' + menus.represented_date),
    ...(menus.earlier || []).map(e => 'src-' + e.restaurant_id.replace('-', '') + '-' + e.represented_date)];
  for (const id of want) if (!ids.has(id)) out.push(id + ': the page is used but not listed under "sources"');
  for (const id of ids) if (!want.includes(id)) out.push(id + ': listed under "sources" but no record uses it');
  const policy = menus.text_policy || {};
  if (policy.descriptions !== 'rewritten' || !policy.note) out.push('dataset/menus.json: "text_policy" does not say that the descriptions are rewritten');
  if (!same(coverage.catalog.text_policy, menus.text_policy)) out.push('COVERAGE: the text policy is not the one of dataset/menus.json');
  for (const s of dataset.sources) if (/^dataset\/menus\.json(#|$)/.test(s.uri || '') && !s.license.includes(REWRITTEN)) out.push('contribution/dataset.json ' + s.source_id + ': the licence line does not say "' + REWRITTEN + '"');
  if (!(menus.sources_note || '').includes('docs/submission-evidence.md')) out.push('dataset/menus.json: "sources_note" does not say where the page addresses are kept');
  if (!(coverage.catalog.sources || '').includes('docs/submission-evidence.md')) out.push('COVERAGE: the sources paragraph does not say where the page addresses are kept');
  const walk = folder => {
    const out = [];
    for (const entry of fs.readdirSync(path.join(dir, folder), { withFileTypes: true })) {
      const rel = folder ? folder + '/' + entry.name : entry.name;
      if (entry.isDirectory()) out.push(...walk(rel));
      else out.push(rel);
    }
    return out;
  };
  const text = /\.(md|json|cjs|mjs|js|html|css|txt|yml|yaml)$/;
  for (const rel of walk('')) {
    if (!text.test(rel) || REFERENCE_EVIDENCE.test(rel)) continue;
    const found = [...fs.readFileSync(path.join(dir, rel), 'utf8').matchAll(ADDRESS)].map(m => m[0]);
    for (const address of [...new Set(found)]) out.push(rel + ': holds a page address, ' + address + ' (only the reference captures, their index and the layout notes carry addresses, and those are pages of other stores)');
  }
  if (!dataset.sources.every(s => !s.uri || !ADDRESS.test(s.uri))) out.push('contribution/dataset.json: a source is cited by its address');
  return out;
}

function allergenProblems({ seed, menus }) {
  const out = [];
  const { ruledOver, windowTexts } = require('./catalogue.cjs');
  const texts = windowTexts(menus);
  if (texts.length !== seed.dishes.length) out.push('the window texts cover ' + texts.length + ' dishes, the fixture has ' + seed.dishes.length);
  seed.dishes.forEach((d, index) => {
    const own = { name: d.name, description: d.description, section: d.section };
    const named = ruledOver([own, ...(texts[index] || [])]).contains;
    const lacks = named.filter(a => !d.allergens.contains.includes(a) && !d.allergens.may_contain.includes(a));
    if (lacks.length) out.push(d.id + ' ' + d.name + ': a text it carries in the window names ' + lacks.join(', ') + ', which it does not declare');
    for (const a of d.allergens.contains) if (d.allergens.may_contain.includes(a)) out.push(d.id + ': ' + a + ' is declared twice');
    for (const g of d.option_groups) for (const o of g.options) for (const a of o.allergens.may_contain) if (o.allergens.contains.includes(a)) out.push(d.id + ' ' + o.id + ': ' + a + ' is declared twice');
  });
  return out;
}

const CHECKS = { menus: menuProblems, brands: brandProblems, photos: photoProblems, marks: markProblems, allergens: allergenProblems, sources: sourceProblems };

function problems(input) {
  if (input.missing.length) return Object.fromEntries(Object.keys(CHECKS).map(k => [k, input.missing.map(rel => rel + ' is missing')]));
  return Object.fromEntries(Object.entries(CHECKS).map(([k, f]) => [k, f(input)]));
}

function main(argv) {
  const dir = path.resolve(argv[0] || ROOT);
  const found = problems(load(dir));
  let failed = 0;
  for (const [k, list] of Object.entries(found)) {
    console.log((list.length ? 'FAIL ' : 'ok   ') + k + (list.length ? ': ' + list.length + ' problems' : ''));
    for (const line of list.slice(0, 8)) console.log('  ' + line);
    failed += list.length ? 1 : 0;
  }
  process.exitCode = failed ? 1 : 0;
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { load, problems, menuProblems, brandProblems, photoProblems, markProblems, allergenProblems, sourceProblems, SHOWS, BRANDS, PLACEHOLDER, SOURCE_ID };
