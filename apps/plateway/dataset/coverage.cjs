'use strict';
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const { ms } = require('../src/time.cjs');
const lib = require('./lib.cjs');
const { AWAY, NO_DELIVERY, PRICE_CHANGES, SYNTHETIC_AVAILABILITY, OBSERVED, OBSERVED_LISTING, OBSERVED_HOURS, OBSERVED_RATINGS, OBSERVED_DESCRIPTIONS } = require('./generate.cjs');
const catalogue = require('../dev/catalogue.cjs');
const { governing, shownWithPlus, priceClass, priceStanding, unpriced, DERIVED, STANDINGS, rateChange, collectedPages, LISTS, SEARCHES, STORES } = require('./observed.cjs');
const { asOf } = require('./as-of.cjs');
const FLIPS = () => OBSERVED.flips;
const { SERVICE_PERCENT, SERVICE_PERCENT_FROM, SERVICE_MINIMUM, servicePercent } = require('../src/pricing.cjs');
const { listed, onSale, groupsOf, allDishes, search: searchRestaurants } = require('../src/catalog.cjs');
const { ZONE, FIRST, LAST, START, END, REFERENCE, FILES } = lib;

const OUT = { json: 'dataset/COVERAGE.json', md: 'dataset/COVERAGE.md' };
const MENUS = 'dataset/menus.json', CHOICES = 'dataset/options.json', PLACES = 'dataset/restaurants.json', COLLECTION = 'dataset/collection.json', CHARGES = 'dataset/CHARGES.md';
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const METHOD = [PLACES, CHOICES, 'dev/catalogue.cjs', 'dataset/lib.cjs', 'dataset/feedback.cjs', 'dataset/observed.cjs', 'dataset/generate.cjs', 'dataset/as-of.cjs', 'dataset/coverage.cjs'];
const INSTANTS = ['2026-01-01', REFERENCE, '2026-12-15', END];
const instantsOf = files => {
  const timeout = files.full.orders.find(o => o.cancellation && o.cancellation.reason === 'not_accepted');
  return [lib.instant(new Date(ms(timeout.accept_by) + 1).toISOString()), ...INSTANTS.map(lib.instant)].sort((a, b) => ms(a) - ms(b));
};
const GAP_DAYS = 7;
const KINDS = [
  { kind: 'order', source: FILES.full, path: 'orders[]', id: 'orders[].id', date_field: 'placed_at' },
  { kind: 'order_line', source: FILES.full, path: 'orders[].lines[]', id: 'orders[].lines[].id', date_field: 'placed_at of the parent order' },
  { kind: 'refund', source: FILES.full, path: 'orders[].refunds[]', id: 'orders[].refunds[].id', date_field: 'at' },
  { kind: 'rating', source: FILES.full, path: 'orders[].rating', id: '<order id>/rating', date_field: 'rating.at' },
  { kind: 'line_report', source: FILES.full, path: 'orders[].lines[].report', id: '<line id>/report', date_field: 'report.at' },
  { kind: 'notice', source: FILES.full, path: 'notices[]', id: 'notices[].id', date_field: 'at' },
  { kind: 'replay_step', source: FILES.replay, path: 'steps[]', id: 'steps[].id', date_field: 'at' },
];
const ROLES = n => ({
  [FILES.base]: 'Seed at the window start ' + START + ': the account, addresses, cards and zones, the six restaurants with their whole menu as the earliest observation of each shows it (prices and the dish set observed on archived store pages for ' + COUNT[n].toLowerCase() + ' of them, carried back from ' + '2026-12-08' + ' for the other ' + COUNT[6 - n].toLowerCase() + '; see "Catalog") and the listed restaurants as their list page shows them (see "Listed restaurants"); no orders.',
  [FILES.replay]: 'Every committed step in time order: the account holder\'s tool calls and Infra events, each with its time.',
  [FILES.full]: 'Seed at ' + END + ', the state after every step: all records of the window.',
});
const KINDS_OF_FILE = {
  [FILES.base]: 'mixed',
  [FILES.replay]: 'synthetic',
  [FILES.full]: 'mixed',
};
const KIND_NOTE = n => '`' + FILES.base + '` and `' + FILES.full + '` are mixed, not synthetic: both hold the observed catalogue (restaurants, streets, sections, names, descriptions with their text rewritten, prices, and for ' + COUNT[n].toLowerCase() + ' restaurants the dish set over time) beside synthetic account and order records. `' + FILES.replay + '` holds only steps the App wrote during the replay, so it is synthetic throughout, although the menu_item.price_changed, menu_item.listing_changed, menu_item.description_changed, menu_item.section_changed, menu_item.renamed, restaurant.hours_changed and restaurant.rating_changed steps among them carry observed values.';
const plural = kind => kind + 's';
const money = c => '$' + (c / 100).toFixed(2);
const textOf = dish => dish.description || null;

function inventory(files) {
  const items = [...lib.dated(files.full).map(i => ({ ...i, source: FILES.full })), ...files.replay.steps.map(s => ({ kind: 'replay_step', id: s.id, at: s.at, source: FILES.replay, action: s.operation || s.tool }))];
  const invalid = items.filter(i => typeof i.at !== 'string' || !Number.isFinite(ms(i.at)));
  const dated = items.filter(i => !invalid.includes(i)).map(i => ({ ...i, date: lib.localDate(i.at) }));
  const outside = dated.filter(i => i.date < FIRST || i.date > LAST);
  return { invalid, outside, counted: dated.filter(i => i.date >= FIRST && i.date <= LAST) };
}

function span(list) {
  const dates = [...new Set(list.map(i => i.date))].sort();
  return { distinct_dates: dates.length, earliest: dates[0] || null, latest: dates[dates.length - 1] || null };
}

function extra(counted, records) {
  const dated = new Set(records.map(i => i.date)), kinds = new Map();
  const label = a => /^(menu_item|restaurant)\./.test(a) ? 'menu or restaurant events' : a.startsWith('order.') ? 'order events' : a.startsWith('plateway.cart.') ? 'cart edits' : a;
  for (const i of counted) if (i.kind === 'replay_step' && !dated.has(i.date)) { const k = label(i.action); kinds.set(k, (kinds.get(k) || 0) + 1); }
  return [...kinds].map(([k, n]) => n + ' ' + k).join(' and ');
}

function gaps(dates) {
  const out = [];
  let run = null;
  for (let d = FIRST; d <= LAST; d = lib.addDays(d, 1)) {
    if (!dates.has(d)) { run = run || { from: d, to: d }; run.to = d; continue; }
    if (run) out.push(run);
    run = null;
  }
  if (run) out.push(run);
  return out.map(r => {
    let days = 0;
    for (let d = r.from; d <= r.to; d = lib.addDays(d, 1)) days++;
    const away = AWAY.find(([from, to]) => from <= r.to && to >= r.from);
    const reason = away ? 'The account holder is away from ' + away[0] + ' to ' + away[1] + ', so the generator plans no orders.' : NO_DELIVERY.some(d => d >= r.from && d <= r.to) ? 'Includes Thanksgiving, when the generator plans no orders; otherwise ordinary variation between orders.' : 'No order is planned in these days; ordinary variation between orders.';
    return { kind: 'days_without_records', from: r.from, to: r.to, days, reason };
  }).filter(g => g.days >= GAP_DAYS);
}

function describe(seed, order, label) {
  const name = seed.restaurants.find(r => r.id === order.restaurant_id).name;
  const line = l => l.quantity + ' × ' + l.name + (l.options.length ? ' (' + l.options.map(o => o.name).join(', ') + ')' : '') + (l.label ? ' — ' + l.label : '') + (l.removed ? ' [removed: ' + l.removed_reason + ']' : '') + (l.report ? ' [reported ' + l.report.kind + ']' : '');
  return {
    example: label, id: order.id, placed_at: order.placed_at, restaurant: name, address_id: order.address_id, card_id: order.card_id, mode: order.mode, status: order.status,
    lines: order.lines.map(line), total_cents: order.total_cents, refunds: order.refunds.map(r => r.id + ' ' + r.reason + ' ' + money(r.amount_cents)),
    cancellation: order.cancellation ? order.cancellation.reason : null, rating: order.rating ? order.rating.stars + ' stars' + (order.rating.text ? ': ' + order.rating.text : '') : null,
    timeline: order.timeline.map(t => t.at + ' ' + t.note), notices: seed.notices.filter(n => n.order_id === order.id).map(n => n.id + ' ' + n.title),
  };
}

function representative(seed) {
  const used = new Set();
  const find = (label, test) => { const o = seed.orders.find(x => !used.has(x.id) && test(x)); if (!o) return null; used.add(o.id); return describe(seed, o, label); };
  const plain = o => o.status === 'delivered' && !o.lines.some(l => l.report || l.removed) && !o.timeline.some(t => t.note.startsWith('Delayed'));
  return [
    find('first order of the window', () => true),
    find('last order of the window', o => o === seed.orders[seed.orders.length - 1]),
    find('first order after the reference clock', o => ms(o.placed_at) >= ms(REFERENCE)),
    find('office lunch with a line for a colleague', o => o.address_id === 'a-2' && o.lines.some(l => l.label) && plain(o)),
    find('scheduled dinner released at its time', o => o.mode === 'scheduled' && plain(o) && lib.localDate(o.placed_at) === lib.localDate(o.delivery_at)),
    find('breakfast scheduled the evening before', o => o.mode === 'scheduled' && plain(o)),
    find('delayed order', o => o.status === 'delivered' && o.timeline.some(t => t.note.startsWith('Delayed'))),
    find('line removed as unavailable while preparing', o => o.lines.some(l => l.removed_reason === 'unavailable')),
    find('reported line refunded', o => o.lines.some(l => l.report)),
    find('rejected by the restaurant', o => o.cancellation && o.cancellation.reason === 'rejected'),
    find('not accepted within 20 minutes', o => o.cancellation && o.cancellation.reason === 'not_accepted'),
    find('cancelled by the account holder before preparation', o => o.cancellation && o.cancellation.reason === 'account_holder' && o.cancellation.stage === 'submitted'),
    find('cancelled by the account holder while preparing', o => o.cancellation && o.cancellation.reason === 'account_holder' && o.cancellation.stage === 'preparing'),
  ].filter(Boolean);
}

const REAL_RESTAURANT_FIELDS = ['name', 'street', 'city', 'state', 'cuisines', 'price_level', 'about', 'rating', 'hours'];
const SYNTHETIC_RESTAURANT_FIELDS = [
  ['id', 'the App\'s own number'],
  ['delivery_fee_cents', 'the $0 the pages print to a visitor who is not signed in, not counted as a published fee, as the next sentences say'],
  ['prep_minutes', 'the pages show a delivery estimate for the address, not a preparation time'],
  ['zones', 'the App\'s delivery zones and estimates'],
  ['status', 'the App\'s state; a scenario pauses a restaurant for an invented reason'],
];
const WITH_COPY = menus => new Set((menus.earlier || []).map(e => e.restaurant_id)).size;
const COUNT = ['none', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const SYNTHETIC_DISH_FIELDS = ['id', 'allergens'];
const REAL_DISH_FIELDS = ['section', 'name', 'description', 'price_cents', 'price_with_plus', 'listed'];
const MIXED_DISH_FIELDS = ['option_groups', 'available'];
const NO_COPY = 'the Internet Archive index was searched for their store pages in both URL forms on 2026-12-09 and again on 2026-12-12 and held no capture inside the window, so no earlier copy exists to read.';
const DELIVERY_COPY = { 'src-r6-2025-10-19': ['2025-10-24', '2025-10-28', '2025-10-30'], 'src-r6-2025-12-20': ['2025-12-22', '2025-12-26', '2025-12-28', '2025-12-30', '2026-01-02'] };
const PICKUP_SHA256 = {
  '2025-10-24': '61fcb94ed6bca919506684793f4e78071da608a64219d577bb85eabae1a9bbf9', '2025-10-28': '56591061922554b8b88aac9302bdc90a9ff58edda5dd1c0da62ca7eddfdd2d20', '2025-10-30': 'c20839741a8abdc3643b1668a470895cf1e22a78442559eabac3a05ac269033d',
  '2025-12-22': '0d92e84e36c9d56660c862f7d25550dfa2ddaf9739fac9a7c0bff8b21aec2d14', '2025-12-26': '429bb167a6dffc2b168f84294454d388c634771dcfe0159f163153a3a21bc314', '2025-12-28': '955ca471dd061088891666c3d97edd0fef038ab3ce90b759918b72aa014f01a2',
  '2025-12-30': '6675ed1e1d7b9849b1a8bcbf9b7a1a3aff4d187c82180e07eb901a1a1ab5e956', '2026-01-02': '8cb0033ad8718015833f70923d2ec86f7bace9e5a52d4c7ec590c164cb0071b9',
};
const COPIES_NOT_USED = [
  { restaurant_id: 'r-2', represented_date: '2025-10-19', retrieved_on: '2026-12-12', sha256: '6f15dd3f52755e460df399e180dde355d0d8eb648b4a85fdae24a157affbaf2f', why: 'an earlier capture of a date already held; the later copy is used, and its menu differs from this one by one dish' },
  ...Object.entries(DELIVERY_COPY).flatMap(([used, dates]) => dates.map(date => ({ restaurant_id: 'r-6', represented_date: date, retrieved_on: '2026-12-12', sha256: PICKUP_SHA256[date], why: 'shows the page with Pickup chosen, with pickup prices: every price of the delivery copy ' + used + ' is 10% higher' }))),
];
const series = words => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
const menusOnce = observed => observed.restaurants.map(r => r.restaurant_id).filter(rid => !observed.earlier_observations.copies.some(c => c.restaurant_id === rid)).map(String);
const datesOf = list => series([...new Set(list.map(c => c.restaurant_id))].sort().map(rid => rid + ' of ' + series(list.filter(c => c.restaurant_id === rid).map(c => c.represented_date).sort())));
function pickupPrices(menus) {
  const shownWith = new Map(menus.earlier.map(e => [e.source_id, e.order_type_shown])), day = date => Date.parse(date) / 86400000;
  const copies = menus.earlier.filter(e => e.order_type_shown === 'Pickup'), out = { copies: copies.length, rows: 0, as_nearest_delivery_page: 0, other_price: [], on_no_delivery_page: [] };
  for (const [rid, list] of Object.entries(OBSERVED.lines)) for (const o of list) {
    if (shownWith.get(o.source_id) !== 'Pickup') continue;
    for (const [slot, row] of o.listed) {
      out.rows += 1;
      const near = list.filter(x => shownWith.get(x.source_id) !== 'Pickup' && x.listed.has(slot)).sort((a, b) => Math.abs(day(a.date) - day(o.date)) - Math.abs(day(b.date) - day(o.date)))[0];
      const one = { item_id: OBSERVED.ids[slot], restaurant_id: rid, section: row.section, name: row.name, price_cents: row.price_cents, shown_on: o.date, source_id: o.source_id };
      const held = priceClass(row) === 'pickup';
      if (near && near.listed.get(slot).price_cents === row.price_cents) { out.as_nearest_delivery_page += 1; if (held) throw Error(one.item_id + ': its price stands on a page with Delivery chosen, but the row says that only a Pickup page shows it.'); continue; }
      if (!held) throw Error(one.item_id + ' on ' + o.source_id + ': no page with Delivery chosen shows its price near that date, and the row does not say so.');
      if (near) out.other_price.push({ ...one, nearest_delivery_page: near.date, nearest_delivery_price_cents: near.listed.get(slot).price_cents }); else out.on_no_delivery_page.push(one);
    }
  }
  return out;
}
function pickupWords(used) {
  const menus = JSON.parse(fs.readFileSync(lib.file(MENUS), 'utf8')), p = pickupPrices(menus), shown = menus.earlier.filter(e => e.order_type_shown === 'Pickup');
  if (used.length !== menus.earlier.length) throw Error('The copies listed here are not those of ' + MENUS + '.');
  return COUNT[shown.length] + ' of the copies that are used show the page with Pickup chosen too (' + datesOf(shown) + '). Their menus, sections, hours and ratings are read like those of every other copy. Of the ' + p.rows + ' dish rows on them, ' + p.as_nearest_delivery_page + ' have the price that the nearest page with Delivery chosen gives the same dish, ' + p.other_price.length + ' has another, and ' + p.on_no_delivery_page.length + ' are of dishes that no page with Delivery chosen lists. The last two kinds count as derived, not as real: see "Prices seen only with Pickup chosen".';
}
const ARCHIVE_SEARCH = copies => {
  const used = copies.length, unused = COPIES_NOT_USED.length, pickup = COPIES_NOT_USED.filter(c => c.restaurant_id === 'r-6');
  return 'The Internet Archive index was searched for each of the six store pages in the two URL forms the archive keeps apart, the store-name form (the page slug ending in the store id) and the bare store-id form, on 2026-12-09 and in two passes on 2026-12-12. Each query asked for every capture of that form between 2025-01-01 and 2026-12-31 with status 200 and type text/html, one per distinct digest. Every form of every store has been answered: r-1, r-2, r-4 and r-6 have captures inside the window, r-3 and r-5 have none under either form. In the first pass of 2026-12-12 four queries were first answered with a server error; three of them were asked again and answered, and the fourth rests on its answer of 2026-12-09. The second pass asked only for one form of r-6, which had not been answered before. ' +
    (used + unused) + ' copies were fetched in all, ' + (copies.filter(c => c.retrieved_on === '2026-12-09').length) + ' on 2026-12-09 and ' + (copies.filter(c => c.retrieved_on === '2026-12-12').length + unused) + ' on 2026-12-12, and every one of them carried a full menu in its page data, so no copy is recorded as searched and empty. ' + used + ' are read here and ' + unused + ' were read and not used; they are listed with their SHA-256 and the reason in dataset/COVERAGE.json ("not_used"). One is an earlier capture of r-2 from 2025-10-19: it represents the same date as the later copy that is used, its menu differs from it by one dish, and a date is observed once. The other ' + pickup.length + ' are of r-6 (' + pickup.map(c => c.represented_date).join(', ') + '). They show the store\'s page with Pickup chosen, and at this store the pickup prices are lower: each price on the delivery copy of 2025-10-19 or 2025-12-20 is 10% above the same dish\'s price on them. Plateway only delivers, so a pickup price is not a price it would show, and these copies are left out whole rather than read for some fields and not for others. Their menus are those of the two delivery copies, except that the one of 2026-01-02 no longer lists six dishes and describes three drinks in other words. So no copy used here shows r-6 in 2026-01. ' + pickupWords(copies) + ' Three more captures the index lists were not fetched, because each was taken within seconds of a copy that was. The index writes its times in UTC, so a capture of an evening in New York is listed there under the next day.';
};
const PRICE_EXCEPTIONS = menus => {
  const g = catalogue.priceGroups(menus);
  return 'Not every price is one the governing page prints. Three kinds are not: the ' + (g.free + g.not_shown) + ' dishes a page shows without a price, which hold 0 cents; the ' + g.derived + ' dishes a page prices only in a two-for offer, from which the single price is derived; and the ' + g.pickup + ' prices that only a page with Pickup chosen shows, which count as derived too. Before a restaurant\'s first page every price is carried back from that page. dataset/as-of.cjs names every price of the three kinds that stands at the instant asked, under "catalog_exceptions", and the sentence on the App\'s pages says the same.';
};
const SECTION_AND_NAME_CHANGES = () => {
  const steps = lib.read(FILES.replay).steps;
  const dated = op => {
    const by = new Map();
    for (const step of steps) if (step.operation === op) { const day = step.at.slice(0, 10); by.set(day, (by.get(day) || 0) + 1); }
    const days = [...by.keys()].sort();
    return { total: [...by.values()].reduce((a, b) => a + b, 0), days, by };
  };
  const sections = dated('menu_item.section_changed'), names = dated('menu_item.renamed');
  const spell = x => x.days.map(day => x.by.get(day) + ' on ' + day).join(', ');
  return sections.total + ' section changes (' + spell(sections) + ') and ' + names.total + ' name changes (' + spell(names) + ')';
};
const CATALOG_OVER_TIME = 'Every catalogue value an observation covers now changes with the observations: a dish\'s price (menu_item.price_changed), whether a dish is on the menu (menu_item.listing_changed), its description (menu_item.description_changed), the section it sits in (menu_item.section_changed), its name (menu_item.renamed), a restaurant\'s order hours (restaurant.hours_changed) and its store rating (restaurant.rating_changed), each at the change date between the two observations that show the value differently, and the published service-fee rate, which the App charges from the same dates. A dish\'s section and its name are those of the observation governing the instant, like its price and its description: ' + SECTION_AND_NAME_CHANGES() + ' move them, so an earlier copy\'s own section names and spellings stand in the App on the dates that copy governs. In the long table a section counts as observed or inferred only where the governing observation puts exactly the dishes in it that the App holds in it at that instant, not where the section name merely exists, and the table counts the sections the App holds at that instant, so their number changes from month to month. Months no copy covers keep the value carried in by the change-date rule, which the table counts as inferred, or before a restaurant\'s first observation as assumed.';
const SOURCES = menus => 'Every saved page is cited in ' + MENUS + ' under "sources" by an ID of its own, src-<restaurant>-<the date it represents>, with its address on DoorDash and, for a copy, its address in the Internet Archive, the date it was collected, the date it represents, the SHA-256 a reviewer can check the raw page against and which method read it. Restaurants, streets, sections, dishes and brands carry the names the pages print. ' + COUNT[linkNumbers(menus)] + ' of the archive addresses hold a link number (tracking_id, utm_source_id) that the archive saved as part of the address; without it the copy is not found. The raw pages stay outside the repository and can be given to reviewers on request (docs/submission-evidence.md, line 35).';
const linkNumbers = menus => menus.sources.filter(s => /[?&](?:tracking_id|utm_source_id)=/.test(s.archive_url || '')).length;
const TEXT_OF = /^description: the page prints the text of "(.+)" for this dish$/;
const textOfAnother = (seed, menus) => menus.dishes.flatMap((d, i) => d.notes.map(n => TEXT_OF.exec(n)).filter(Boolean).map(hit => ({ item_id: seed.dishes[i].id, restaurant_id: d.restaurant_id, section: d.section, name: d.name, text_of: hit[1], description: textOf(d) })));

function observedCatalog(files) {
  const menus = JSON.parse(fs.readFileSync(lib.file(MENUS), 'utf8'));
  const seed = lib.read('fixtures/minimal.json');
  const gone = OBSERVED.withdrawn;
  const restaurants = menus.restaurants.map(seen => {
    const r = seed.restaurants.find(x => x.id === seen.restaurant_id);
    const other = ['name', 'street', 'city', 'state', 'price_level', 'about'].filter(field => r[field] !== seen[field]);
    if (other.length) throw Error(r.id + ': the fixture and ' + MENUS + ' differ in ' + other.join(', '));
    const theirs = menus.dishes.filter(d => d.restaurant_id === r.id);
    const own = seed.dishes.filter(d => d.restaurant_id === r.id), mine = own.slice(0, theirs.length);
    const differs = theirs.map((d, i) => mine[i] && mine[i].name === d.name && mine[i].section === d.section && mine[i].price_cents === d.price_cents && textOf(mine[i]) === textOf(d) ? null : d.name).filter(Boolean);
    if (own.length !== theirs.length + gone.filter(d => d.restaurant_id === r.id).length || differs.length) throw Error(r.id + ': the fixture menu differs from ' + MENUS + ': ' + (differs.slice(0, 3).join(', ') || own.length + ' dishes, observed ' + theirs.length));
    const rating = JSON.stringify(r.rating) === JSON.stringify(seen.rating) ? 'real' : null;
    if (!rating) throw Error(r.id + ': the fixture rating differs from the observed rating');
    const changed = DAYS.filter(day => JSON.stringify(r.hours[day]) !== JSON.stringify(seen.order_hours[day]));
    const hours = changed.length ? 'mixed' : 'real';
    const real = [...REAL_RESTAURANT_FIELDS.filter(field => field !== 'hours'), ...(hours === 'real' ? ['hours'] : []), 'menu'];
    const notes = {};
    for (const d of theirs) for (const n of d.notes) notes[n] = (notes[n] || 0) + 1;
    return {
      restaurant_id: r.id, name: r.name, street: r.street, city: r.city, state: r.state, cuisines: r.cuisines, price_level: r.price_level, source_id: seen.source_id, page_url: menus.sources.find(s => s.source_id === seen.source_id).page_url, collected_at: seen.collected_at, represented_date: menus.represented_date,
      dishes: theirs.length, withdrawn_dishes: gone.filter(d => d.restaurant_id === r.id).length, sections: new Set(theirs.map(d => d.section)).size, dropped: Object.entries(seen.dropped_sections).map(([name, n]) => name + ' (' + n + ' repeats)'),
      real, mixed: hours === 'mixed' ? ['hours'] : [], synthetic: SYNTHETIC_RESTAURANT_FIELDS.map(([f]) => f),
      rating: r.rating ? r.rating.average + ' from ' + r.rating.count + ' ratings, as shown' : 'unrated: the page showed "' + seen.rating_shown + '", so the App shows no rating and ranks the store last under Rating',
      hours: 'the order hours of the observation governing each instant',
      delivery_fee_shown: seen.delivery_fee_shown,
      service_fee_shown: seen.service_fee_shown,
      menu_notes: notes,
    };
  });
  const latest = new Map(seed.dishes.map(d => [d.id, d.price_cents]));
  const earlier = files.base.dishes.filter(d => latest.get(d.id) !== d.price_cents).map(d => d.id);
  const ownerOf = id => seed.dishes.find(d => d.id === id).restaurant_id;
  const dates = {};
  for (const e of menus.earlier || []) (dates[e.restaurant_id] = dates[e.restaurant_id] || []).push(e.represented_date);
  const observations = (menus.earlier || []).map(e => {
    const r = seed.restaurants.find(x => x.id === e.restaurant_id);
    const line = [...dates[e.restaurant_id], menus.represented_date];
    const next = line[line.indexOf(e.represented_date) + 1];
    const rule = require('./observed.cjs').middle(e.represented_date, next);
    const moves = PRICE_CHANGES.filter(([at, id]) => ownerOf(id) === e.restaurant_id && at === rule);
    const derived = moves.filter(([, , , , kind]) => kind === 'derived').length;
    return {
      restaurant_id: e.restaurant_id, name: r.name, source_id: e.source_id, archive_url: menus.sources.find(s => s.source_id === e.source_id).archive_url, represented_date: e.represented_date, retrieved_on: e.retrieved_on, sha256: e.sha256,
      dishes: e.dishes, sections: e.sections, dropped: Object.entries(e.dropped_sections).map(([name, n]) => name + ' (' + n + ' repeats)'),
      december_dishes_listed: e.december_dishes_listed, december_dishes_same_price: e.december_dishes_same_price, december_dishes_other_price: e.december_dishes_other_price,
      december_dishes_not_listed: e.december_dishes_not_listed, dishes_not_on_the_december_menu: e.dishes_not_on_the_december_menu,
      price_changes: moves.length, price_rises: moves.filter(([, , a, b]) => b > a).length, price_falls: moves.filter(([, , a, b]) => b < a).length, price_changes_derived: derived, next_observation: next, change_date: rule,
      dishes_withdrawn_at_the_change_date: FLIPS().filter(([at, id, on]) => !on && at === rule && ownerOf(id) === e.restaurant_id).length,
      dishes_added_at_the_change_date: FLIPS().filter(([at, id, on]) => on && at === rule && ownerOf(id) === e.restaurant_id).length,
      december_dishes_other_description: e.rows.filter(row => row.december.length && textOf(row) !== textOf(menus.dishes[row.december[0]])).length,
      rating: e.rating ? e.rating.average + ' from ' + e.rating.count + ' ratings' : e.rating_shown,
      hours_days_differing_from_the_app: DAYS.filter(day => JSON.stringify(r.hours[day]) !== JSON.stringify(e.order_hours[day])),
      delivery_fee_shown: e.delivery_fee_shown, service_fee_shown: e.service_fee_shown,
    };
  });
  const withEarlier = new Set(observations.map(o => o.restaurant_id));
  return {
    observed_menus: MENUS,
    represented_date: menus.represented_date,
    time_zone: menus.time_zone,
    method: menus.method,
    text_policy: menus.text_policy,
    archive_sha256: menus.archive_sha256,
    archive_note: menus.archive_note,
    restaurants,
    earlier_observations: { method: menus.earlier_method, rule: OBSERVED.rule, match: OBSERVED.match, no_copy: NO_COPY, search: ARCHIVE_SEARCH(observations), copies: observations, not_used: COPIES_NOT_USED, between_distant_observations: (() => {
      const dated = new Set(observations.map(o => o.change_date));
      const rest = PRICE_CHANGES.filter(([at]) => !dated.has(at));
      return { changes: rest.length, dates: [...new Set(rest.map(([at]) => at))].sort(), note: 'A dish that one copy lists and the next does not is dated by the two observations that do list it, so its change falls on neither copy\'s own date.' };
    })() },
    fees: feesOf(restaurants, observations, menus.represented_date),
    hours_source: 'The App\'s hours say when an order can be placed, so each restaurant takes the order hours of its page, which the page describes as "The hours this store accepts DoorDash orders", not the store hours beside them ("The store\'s actual hours of operation"), which also cover counter service the App does not model: it has no pickup. The two differ on every one of the six pages.',
    catalog_over_time: CATALOG_OVER_TIME,
    hours_over_time: hoursOverTime(seed, menus),
    ratings_over_time: ratingsOverTime(seed),
    descriptions_over_time: descriptionsOverTime(seed, menus),
    withdrawn_dishes: withdrawnDishes(seed, gone, menus),
    menu_over_time: menuOverTime(seed, menus),
    prices_not_shown: pricesNotShown(seed, menus),
    prices_derived: pricesDerived(seed, menus),
    prices_pickup_only: pricesPickupOnly(menus),
    prices_with_a_plus: pricesWithAPlus(seed, menus),
    choices: choicesOf(seed, menus),
    texts_of_another_dish: { count: textOfAnother(seed, menus).length, dishes: textOfAnother(seed, menus), note: 'DoorDash\'s own pages of ' + menus.represented_date + ' print under these dishes the description of another dish of the same restaurant, character for character. The App keeps what the page prints; the row of each dish in ' + MENUS + ' says so in its notes.' },
    sources: SOURCES(menus),
    dishes: {
      records: seed.dishes.length, mixed: seed.dishes.length, december_dishes: menus.dishes.length, withdrawn: gone.length, real_fields: REAL_DISH_FIELDS, mixed_fields: MIXED_DISH_FIELDS, synthetic_fields: SYNTHETIC_DISH_FIELDS,
      available_note: 'listed follows the archived copies for the ' + COUNT[WITH_COPY(menus)].toLowerCase() + ' restaurants that have them, through menu_item.listing_changed, and is carried back from ' + menus.represented_date + ' for the other ' + COUNT[menus.restaurants.length - WITH_COPY(menus)].toLowerCase() + '; available, the sold-out mark, is synthetic throughout, because no page or copy marks any dish sold out. It carries the ' + SYNTHETIC_AVAILABILITY.length + ' scenario steps, the one dish a scenario starts sold out, and the dishes whose page or copy shows no price and does not call them free; those can\'t be ordered, and the App\'s pages say "Price unavailable" for them, not that they are sold out.',
      without_description: seed.dishes.filter(d => !textOf(d)).length,
      without_description_december: seed.dishes.slice(0, menus.dishes.length).filter(d => !textOf(d)).length,
      regular_dishes: Object.keys(catalogue.REGULARS).length,
      note: 'Each dish is a mixed record: its section, name, price and place on the menu are the observed ones (with the exceptions for prices below), its description holds the facts the page gives, in this package\'s own words (text rewritten), and its choices are the ones its printed words name (see "The choices of a dish"); its ID, sold-out mark and allergen declarations are synthetic. The declarations are read off every name and description the dish carries in the window (dev/catalogue.cjs), are test data and not the restaurant\'s, as the dish window says, and use the nine allergens of schemas/seed.schema.json; that list has crustacean shellfish but no molluscs, so a dish of squid, clam, conch, oyster or scallop alone declares neither. ' + PRICE_EXCEPTIONS(menus) + ' A dish whose page showed no description has none in the data either: the tools return null and the App\'s pages show nothing in its place. ' + menus.dishes.length + ' records come from the ' + menus.represented_date + ' pages and ' + gone.length + ' from the archived copies alone, listed under "Dishes withdrawn before ' + menus.represented_date + '". The synthetic order history and the dataset order only the ' + Object.keys(catalogue.REGULARS).length + ' dishes that carry the scenario roles, and only on dates when the governing observation lists them.',
    },
    earlier_prices: {
      changes: PRICE_CHANGES.length, observed_changes: PRICE_CHANGES.filter(([, , , , kind]) => kind === 'observed').length, derived_changes: DERIVED_PRICE_CHANGES().length,
      dishes_priced_differently_at_window_start: earlier.length,
      derived: DERIVED_PRICE_CHANGES().map(([date, id, before, after]) => ({ date, item_id: id, restaurant_id: ownerOf(id), before_cents: before, after_cents: after })),
      note: 'For ' + [...withEarlier].sort().join(', ') + ' the earlier prices come from the archived copies: each copy gives the price of the dishes it lists from its own date, and the ' + PRICE_CHANGES.length + ' changes between observations are the differences between two neighbouring observations of the same dish, dated by the change-date rule. ' + PRICE_CHANGES.filter(([, , , , kind]) => kind === 'observed').length + ' of them are observed, because both observations print the price, and ' + DERIVED_PRICE_CHANGES().length + ' are derived, because one of the two shows the dish only in a two-for offer or only with Pickup chosen. The date itself is inferred, not observed: no source says on which day the price moved. Before a restaurant\'s first observation its first observed price is carried back and is assumed, not observed. For the other ' + (menus.restaurants.length - withEarlier.size) + ' restaurants ' + NO_COPY + ' Their prices hold for the whole window. No price in the data is invented.',
    },
    people: 'The account holder, addresses, cards, orders, couriers and every person are synthetic (anonymised); the pages\' reviews were not read.',
  };
}

const DERIVED_PRICE_CHANGES = () => PRICE_CHANGES.filter(([, , , , kind]) => kind === 'derived');

function withdrawnDishes(seed, gone, menus) {
  const first = menus.dishes.length;
  const flips = new Map();
  for (const [date, id, on] of FLIPS()) { if (!flips.has(id)) flips.set(id, []); flips.get(id).push([date, on]); }
  const dishes = gone.map((d, i) => {
    const dish = seed.dishes[first + i];
    const own = flips.get(dish.id) || [];
    return {
      restaurant_id: d.restaurant_id, item_id: dish.id, section: d.section, name: d.name, price_cents: d.price_cents, observed_on: d.dates,
      on_the_menu_from: own.some(([, on]) => on) ? own.find(([, on]) => on)[0] : FIRST,
      off_the_menu_on: own.filter(([, on]) => !on).map(([date]) => date).at(-1),
    };
  });
  return { count: dishes.length, note: 'Dishes an archived copy lists that the ' + menus.represented_date + ' menu no longer has. Each has a catalogue row of its own, carries the name, the price and the facts of the description of the last copy that lists it, and is on the menu only while an observation that lists it governs: it is off the menu at the window start when the first copy of its restaurant does not list it, joins the menu at the change date of the first copy that does, and leaves it again through a menu_item.listing_changed step at the change date after the last. A dish off the menu appears nowhere in the App: not in browse, not in search, not on a store page and not through plateway.menu_items.get. No order names one.', dishes };
}

function menuOverTime(seed, menus) {
  const ownerOf = id => seed.dishes.find(d => d.id === id).restaurant_id;
  const by = new Map();
  for (const [date, id, on] of FLIPS()) {
    const key = ownerOf(id) + '\n' + date;
    if (!by.has(key)) by.set(key, { restaurant_id: ownerOf(id), date, joined_the_menu: 0, left_the_menu: 0 });
    by.get(key)[on ? 'joined_the_menu' : 'left_the_menu'] += 1;
  }
  const rows = [...by.values()].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.restaurant_id < b.restaurant_id ? -1 : 1);
  return {
    steps: OBSERVED_LISTING.length, synthetic_sold_out_steps: SYNTHETIC_AVAILABILITY.length, rows,
    note: 'The dish set follows the archived copies through menu_item.listing_changed: a dish a copy lists and the next observation does not leaves the menu at the change date between them, and a dish the next observation lists and that copy does not joins it there. At every copy\'s own date the App\'s menu is exactly that copy\'s dish set, which dataset/as-of.cjs reproduces and tests/t29-catalogue.test.cjs checks. The dates come from the change-date rule and are inferred, not observed. Leaving the menu is not the same as being sold out: no page or copy marks any dish sold out, so the App\'s ' + SYNTHETIC_AVAILABILITY.length + ' availability steps and its one sold-out dish are the scenario\'s own and count as synthetic. The dishes without a printed price that the page does not call free hold the same mark, so that they can\'t be ordered, and the App\'s pages show them as "Price unavailable".',
  };
}

function pricesNotShown(seed, menus) {
  const rows = [], gone = OBSERVED.withdrawn;
  [...menus.dishes, ...gone].forEach((d, i) => {
    if (!unpriced(d)) return;
    const dish = seed.dishes[i], december = i < menus.dishes.length, free = priceClass(d) === 'free';
    const line = OBSERVED.lines[d.restaurant_id].filter(o => o.listed.has(i));
    const where = december ? 'the page' : 'the archived copy that shows it';
    rows.push({ item_id: dish.id, restaurant_id: d.restaurant_id, section: d.section, name: d.name, shown_on: line.map(o => o.date), listed: december, available: onSale(dish),
      treatment: free ? 'kept available at $0.00: the section it sits in is named "' + d.section + '", so ' + where + ' itself says the dish is free'
        : 'marked unavailable: ' + where + ' gives this dish no price and does not say it is free, so the App refuses it like any unavailable dish' });
  });
  return { count: rows.length, dishes: rows, note: 'These dishes showed no price on the page or the archived copies that give them, and the catalogue records 0 cents. The set is read from every observation, not from the ' + menus.represented_date + ' pages alone. A price no observation shows is no observed value, so it counts as neither observed nor inferred in any month, and a dish is sold at $0.00 only where the page or copy itself calls it free.' };
}

function pricesDerived(seed, menus) {
  const rows = [];
  menus.dishes.forEach((d, i) => {
    if (priceClass(d) !== 'derived') return;
    const dish = seed.dishes[i];
    rows.push({ item_id: dish.id, restaurant_id: d.restaurant_id, section: d.section, name: d.name, price_cents: d.price_cents, shown_on: menus.represented_date, source_id: menus.restaurants.find(r => r.restaurant_id === d.restaurant_id).source_id });
  });
  for (const e of menus.earlier || []) {
    for (const row of e.rows) {
      if (priceClass(row) !== 'derived') continue;
      if (!row.december.length) throw Error(row.name + ': a withdrawn dish is priced by an offer, which this table does not cover.');
      const dish = seed.dishes[row.december[0]];
      rows.push({ item_id: dish.id, restaurant_id: e.restaurant_id, section: row.section, name: row.name, price_cents: row.price_cents, shown_on: e.represented_date, source_id: e.source_id });
    }
  }
  rows.sort((a, b) => a.shown_on < b.shown_on ? -1 : a.shown_on > b.shown_on ? 1 : a.item_id < b.item_id ? -1 : 1);
  return { count: rows.length, distinct_dishes: new Set(rows.map(x => x.item_id)).size, observations: new Set(rows.map(x => x.source_id)).size, dishes: rows,
    note: 'On these pages the dish carries no single price of its own: the page prices it only as a two-for offer, and the App holds the single price that offer implies. The page publishes the offer, not this amount, so the share tables count such a unit price as derived in every month the observation showing the offer governs, in neither the observed nor the inferred part, and the footer of the Plateway page says so.' };
}

function pricesPickupOnly(menus) {
  const { rows, as_nearest_delivery_page, other_price, on_no_delivery_page, copies } = pickupPrices(menus);
  const dishes = [...other_price, ...on_no_delivery_page].sort((a, b) => a.shown_on < b.shown_on ? -1 : a.shown_on > b.shown_on ? 1 : Number(a.item_id.slice(3)) - Number(b.item_id.slice(3)));
  return { copies, rows_on_them: rows, as_nearest_delivery_page, other_price: other_price.length, on_no_delivery_page: on_no_delivery_page.length, count: dishes.length, dishes,
    note: 'The App only delivers, and a page seen with Pickup chosen can print another price than the same page with Delivery chosen. Where such a copy is the only one that shows a dish at a price, its menu was seen with Pickup chosen: the dish, its section and its place on the menu are still what the store\'s page lists, and they count as real or filled like any other, but the price has no delivery page behind it. The App holds it, its row in ' + MENUS + ' says so, and the share tables count it as derived in every month the copy governs, in neither the real nor the filled, the observed nor the inferred part.' };
}

function pricesWithAPlus(seed, menus) {
  const places = lib.read(PLACES), pages = collectedPages(places, lib.read(COLLECTION)), dishes = menus.dishes.flatMap((d, i) => shownWithPlus(d) ? [{ item_id: seed.dishes[i].id, restaurant_id: d.restaurant_id, section: d.section, name: d.name, price_cents: d.price_cents }] : []);
  const offered = dishes.filter(x => groupsOf(seed.dishes.find(d => d.id === x.item_id)).length);
  if (offered.length) throw Error(offered.map(x => x.item_id).join(', ') + ': a price with a plus stands beside a choice, which this note does not cover.');
  const cards = allDishes(seed).filter(d => d.price_with_plus && !dishes.some(x => x.item_id === d.id)).map(d => ({ item_id: d.id, restaurant_id: d.restaurant_id, section: d.section, name: d.name, price_cents: d.price_cents })), shops = [...new Set(cards.map(d => d.restaurant_id))];
  const said = shops.map(id => { const card = places.cards.find(c => c.id === id); return cards.filter(d => d.restaurant_id === id).length + ' of ' + places.restaurants.find(r => r.id === id).name + ' (' + id + '), on its own page of ' + lib.localDate(pages.get(card.dishes_page || card.page).page_of); });
  return { count: dishes.length + cards.length, on_the_cards: cards.length, rows_on_the_copies: menus.earlier.reduce((sum, e) => sum + e.rows.filter(shownWithPlus).length, 0), dishes: [...dishes, ...cards],
    note: 'DoorDash prints the price of these dishes with a plus: ' + dishes.length + ' of the whole menus, on the pages of ' + menus.represented_date + ', and ' + said.join(', ') + '. It is the price before options, and the pages print no price for these options. The App shows the plus too, offers none of the options and charges the printed price. The amount counts as real, because the page prints it.' };
}

const ASKS_TO_CHOOSE = /\b(?:your (?:choice|pick)|choice of|the choice|choose|pick|select)\b/i;
function choicesOf(seed, menus) {
  const promised = [...seed.dishes.filter(d => !groupsOf(d).length), ...menus.earlier.flatMap(e => e.rows.filter(row => !row.december.length || !groupsOf(seed.dishes[row.december[0]]).length))].filter(d => ASKS_TO_CHOOSE.test(d.description || ''));
  if (promised.length) throw Error(promised.map(d => d.name).join(', ') + ': the text promises a choice that the App does not have.');
  const read = lib.read(CHOICES), offered = seed.dishes.filter(d => groupsOf(d).length), groups = offered.flatMap(d => groupsOf(d)), options = groups.flatMap(g => g.options);
  const exact = groups.filter(g => g.min === 1 && g.max === 1).length, free = groups.filter(g => g.min === 0).length;
  if (offered.length !== read.groups.length || exact + free !== groups.length) throw Error('The choices of the fixture are not those of ' + CHOICES + '.');
  const dearer = offered.flatMap(d => groupsOf(d).flatMap(g => g.options.filter(o => o.price_delta_cents).map(o => ({ item_id: d.id, restaurant_id: d.restaurant_id, name: d.name, option: o.name, price_delta_cents: o.price_delta_cents }))));
  const unnamed = read.counts.left_out_choices_not_named;
  return {
    file: CHOICES, dishes: offered.length, groups: groups.length, options: options.length, exactly_one: exact, may_be_left_out: free, with_a_printed_extra_price: dearer,
    size_or_pack_without_a_printed_price: read.size_or_pack_without_a_printed_price.length, left_out: read.left_out.length, left_out_choices_not_named: unnamed,
    note: 'The saved store pages hold no option lists; a dish\'s printed name or description can name what a customer chooses. All ' + read.counts.dishes_read + ' dishes on sale were read. ' + offered.length + ' of them have a choice in the App, ' + groups.length + ' groups with ' + options.length + ' options, exactly the choices that the printed words name: ' + exact + ' groups ask for one, ' + free + ' are an extra that may be left out. An option costs extra only where the page prints the price: ' + dearer.map(x => x.name + ', ' + x.option + ' +' + money(x.price_delta_cents)).join('; ') + '; the extra is the difference between two prices on the same page. ' + read.size_or_pack_without_a_printed_price.length + ' dishes name a size or a pack without its price; the App offers no choice there, because "+$0" would be a price that no page prints. For ' + read.left_out.length + ' more no choice is offered, for ' + unnamed + ' of them because the page doesn\'t name what can be chosen, and their descriptions in the App promise none. ' + CHOICES + ' lists every dish of these kinds with its reason. The allergen notes of the options are test data, like those of the dishes. A dish has the same choices in the whole window, the ones of the ' + menus.represented_date + ' page; no text of an older copy promises a choice that the App does not have.',
  };
}

function hoursOverTime(seed, menus) {
  const nameOf = id => seed.restaurants.find(r => r.id === id).name;
  const span = day => day.map(x => x.join('-')).join(', ') || 'closed';
  const rows = OBSERVED_HOURS.map(([date, rid, before, after]) => {
    const days = DAYS.filter(day => JSON.stringify(before[day]) !== JSON.stringify(after[day]));
    return { restaurant_id: rid, name: nameOf(rid), change_date: date, days, before: Object.fromEntries(days.map(day => [day, span(before[day])])), after: Object.fromEntries(days.map(day => [day, span(after[day])])) };
  });
  return {
    events: rows.length, restaurant_days: rows.reduce((s, r) => s + r.days.length, 0), rows,
    note: 'Each restaurant holds the order hours of the observation governing the instant, and a restaurant.hours_changed step moves them at the change date between two observations that show them differently. The ' + COUNT[menus.restaurants.length - WITH_COPY(menus)].toLowerCase() + ' restaurants with no copy of their own, and the months before a restaurant\'s first copy, hold the hours of its first observation.',
  };
}

function ratingsOverTime(seed) {
  const nameOf = id => seed.restaurants.find(r => r.id === id).name;
  const show = rating => rating ? rating.average + ' from ' + rating.count + ' ratings' : 'unrated';
  const rows = OBSERVED_RATINGS.map(([date, rid, before, after]) => ({ restaurant_id: rid, name: nameOf(rid), change_date: date, before: show(before), after: show(after) }));
  return {
    events: rows.length, rows,
    note: 'Each restaurant holds the store rating of the observation governing the instant, and a restaurant.rating_changed step moves it at the change date between two observations that show it differently. A store whose page shows no rating holds none: the App shows it unrated and ranks it last under Rating.',
  };
}

function descriptionsOverTime(seed, menus) {
  const ownerOf = id => seed.dishes.find(d => d.id === id).restaurant_id;
  const by = new Map();
  for (const [date, id, , now] of OBSERVED_DESCRIPTIONS) {
    const key = ownerOf(id) + '\n' + date;
    if (!by.has(key)) by.set(key, { restaurant_id: ownerOf(id), date, dishes: 0, to_none: 0 });
    by.get(key).dishes += 1;
    if (now === null) by.get(key).to_none += 1;
  }
  const rows = [...by.values()].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.restaurant_id < b.restaurant_id ? -1 : 1);
  return {
    events: OBSERVED_DESCRIPTIONS.length, to_none: OBSERVED_DESCRIPTIONS.filter(([, , , now]) => now === null).length, rows,
    note: 'Each dish holds the description of the observation governing the instant, and a menu_item.description_changed step moves it at the change date between two observations that show it differently. Where a dish is missing from the observations in between, the two that count are the neighbouring ones that list it, and the change date is the one between those two: the description can therefore move while the dish is off the menu, where no page of the App shows it. The section and the name of a dish follow the same rule. A dish a copy lists without any description holds none for the months that copy governs, which counts as synthetic, not observed.',
  };
}

const DELIVERY_FEE_RECORD = {
  sessions: 2,
  session_date: '2026-12-08',
  signed_in: false,
  cards: 1154,
  stores_with_a_fee_on_a_card: 330,
  first_order_offer: { text: '$0 delivery fee, first order', stores: 243 },
  zero_fee: { text: '$0 delivery fee', stores: 135 },
  both_texts: 48,
  other_fees_on_a_card: 0,
  row_title: 'Under $1 delivery fee',
  store_pages: { 'r-1': 'first_order_offer', 'r-2': 'first_order_offer', 'r-3': 'first_order_offer', 'r-4': 'first_order_offer', 'r-5': 'first_order_offer', 'r-6': 'first_order_offer' },
  search_list_cards: { 'r-1': 'first_order_offer', 'r-2': 'first_order_offer', 'r-3': 'first_order_offer', 'r-4': 'first_order_offer', 'r-5': 'first_order_offer', 'r-6': 'first_order_offer' },
  home_feed_cards: { 'r-5': 'zero_fee', 'r-6': 'zero_fee' },
  cards_by_page: { list_pages: { cards: 4714, zero_fee: 4714 }, searches: { cards: 350, first_order_offer: 339, zero_fee: 11 }, searches_of_the_restaurants_in_the_app: { cards: 133, restaurants: 92, first_order_offer: 133 }, home_pages: { cards: 804, zero_fee: 804 } },
  other_stores: { cards_near_another_address: { from_cents: 49, to_cents: 499 }, saved_checkout_signed_in_cents: 49 },
};

function deliveryFeeWords() {
  const d = DELIVERY_FEE_RECORD, offer = '“' + d.first_order_offer.text + '”', zero = '“' + d.zero_fee.text + '”';
  const six = list => Object.keys(list).length === 6 && Object.values(list).every(one => one === 'first_order_offer');
  const all = (of, text) => of.cards === of[text];
  if (!all(d.cards_by_page.searches_of_the_restaurants_in_the_app, 'first_order_offer') || !all(d.cards_by_page.list_pages, 'zero_fee') || !all(d.cards_by_page.home_pages, 'zero_fee') || d.cards_by_page.searches.cards + d.cards_by_page.home_pages.cards !== d.cards) throw Error('The cards no longer say what the delivery-fee sentence says.');
  if (!six(d.store_pages) || !six(d.search_list_cards) || !Object.values(d.home_feed_cards).every(one => one === 'zero_fee') || d.other_fees_on_a_card !== 0) throw Error('The delivery-fee record no longer says what its sentence says.');
  return {
    sentence: 'The delivery fee is $0: every saved page and card of these restaurants prints ' + zero + ' to a visitor who is not signed in (the store pages and the search results add “first order”), so the App charges none. Other stores do show a fee: cards of searches near another address read from ' + money(d.other_stores.cards_near_another_address.from_cents) + ' to ' + money(d.other_stores.cards_near_another_address.to_cents) + ', and the saved checkout of another store, signed in, shows ' + money(d.other_stores.saved_checkout_signed_in_cents) + '.',
    search: 'What was searched for one, in the saved traffic of the two signed-out sessions of ' + d.session_date + ' that the six store pages were read from: the fee line in the header of each store page, every store card that carries a delivery-fee text, and the logging record of each card, which repeats the text with its amount. The sessions hold ' + d.cards.toLocaleString('en-US') + ' store cards of ' + d.stores_with_a_fee_on_a_card + ' different stores, and each of these stores has a card with such a text: ' + d.first_order_offer.stores + ' stores the first-order offer and ' + d.zero_fee.stores + ' stores ' + zero + ' with no word of an offer, ' + d.both_texts + ' of them both, on different cards: ' + d.cards_by_page.searches.first_order_offer + ' of the ' + d.cards_by_page.searches.cards + ' search cards show the offer, among them all ' + d.cards_by_page.searches_of_the_restaurants_in_the_app.cards + ' of the ' + d.cards_by_page.searches_of_the_restaurants_in_the_app.restaurants + ' restaurants that the App has, and none of the ' + d.cards_by_page.home_pages.cards + ' cards of the home pages does. The ' + d.cards_by_page.list_pages.cards.toLocaleString('en-US') + ' cards of the archived list pages all read ' + zero + ' alone. The amount logged with every card is 0. The only other fee text on a page is the title of a row of the home page, “' + d.row_title + '”, a heading and not a store\'s fee. The amounts $0.99, $1.99 and $2.99 occur only in an example feed, with dates of February 2024, inside one script file of the website that both sessions loaded, and belong to no card. The sessions don\'t say which of the two texts, the one with an offer or the one without, is a store\'s standard fee, so `delivery_fee_cents` is marked synthetic and the real-share table counts no delivery fee as real in any month.',
  };
}

function feesOf(restaurants, copies, representedDate) {
  const pct = text => ((text || '').match(/^(\d+)%/) || [])[1];
  const printing = copies.filter(c => c.service_fee_shown), silent = copies.filter(c => !c.service_fee_shown);
  const without = silent.length ? ' (' + silent.map(c => c.restaurant_id + '\'s of ' + c.represented_date).join(' and ') + ' print' + (silent.length === 1 ? 's' : '') + ' no rate)' : '';
  const group = list => [...new Set(list.map(x => pct(x.service_fee_shown)))].join(' and '), change = rateChange(lib.read(COLLECTION).store_pages, SERVICE_PERCENT, Number(pct(restaurants[0].service_fee_shown)));
  if (!change || change.day !== SERVICE_PERCENT_FROM.slice(0, 10)) throw Error('The day on which the service fee changes no longer fits the store pages.');
  const dates = copies.map(c => c.represented_date).sort();
  const words = deliveryFeeWords();
  return {
    delivery_fee: words.sentence + ' The header of every archived copy reads “' + [...new Set(copies.map(r => r.delivery_fee_shown))].join('”, “') + '” as well. ' + words.search,
    delivery_fee_sentence: words.sentence,
    delivery_fee_record: DELIVERY_FEE_RECORD,
    service_fee_rule: group(printing) + '% of the subtotal for most restaurant orders on ' + (silent.length ? printing.length + ' of the ' + copies.length : 'all ' + copies.length) + ' archived copies' + without + ', of ' + new Set(dates).size + ' dates from ' + dates[0] + ' to ' + dates[dates.length - 1] + ', and ' + group(restaurants) + '% on ' + representedDate + '; the page says a flat minimum applies on small orders and a flat maximum on large ones, and publishes neither amount, nor the amount or the threshold of the small-order fee it says may apply.',
    service_fee_app: 'The App charges the rate the governing observation publishes: ' + SERVICE_PERCENT + '% of the subtotal up to ' + SERVICE_PERCENT_FROM.slice(0, 10) + ' and ' + group(restaurants) + '% from that day (src/pricing.cjs, SERVICE_PERCENT and SERVICE_PERCENT_FROM; the later rate belongs to the city of the delivery address and stands in its zone as service_fee_percent, and a zone without one stays at ' + SERVICE_PERCENT + '%). ' + printing.length + ' of the ' + copies.length + ' archived copies print a rate, and all of them ' + group(printing) + '%' + without + '; the ' + representedDate + ' pages publish ' + group(restaurants) + '%. Pages of other New York stores bring the two closer: the newest one with ' + SERVICE_PERCENT + '% is of ' + change.last.date + ' (' + change.last.name + ') and the oldest one with ' + group(restaurants) + '% of ' + change.first.date + ' (' + change.first.name + '), so the rate changes once, on the day the change-date rule puts between these two, at 06:00. Every order of the window is charged the rate the App holds on its own day. The share tables count the rate store by store, and not as real or filled where the store\'s governing page shows the other rate. In the other cities the pages from October 2026 on print 15%, or, for Philadelphia and Denver, no page was found and 15% is taken; see "Charges and tax by city". The approved plan fixes a simulated 12% (proposals/environment/plateway-delivery.md, line 20); the change is recorded under "Changed work".',
    maximum_not_modelled: 'The smallest service fee is ' + money(SERVICE_MINIMUM) + ', the amount of the saved checkout of a $5.29 cart. The pages say a flat maximum may apply on larger subtotals and publish no amount, so no maximum is modelled: the App charges the published rate of the subtotal however large the order.',
    app_rule: 'The App charges no small-order fee: the pages say that one may apply and print no amount or threshold, and the saved checkout of a $5.29 cart charges none. The pages publish no tax rate either: the App charges the rate that the state and city revenue offices publish for prepared food in the city of the delivery address, on the dishes and the service fee, the base that the same saved checkout fits. Only the zone z-9, which nobody delivers to, holds an invented 8%.',
    small_order_fee: 'The pages say that a small-order fee may apply but print no amount or threshold, and the saved checkout of a $5.29 cart charges none, so the App charges none.',
  };
}

const SHARE_KINDS = [
  ['restaurants', 'Restaurants'], ['sections', 'Menu sections'], ['dishes', 'Dishes'], ['menu_listing', 'On the menu'], ['descriptions', 'Descriptions (text rewritten)'], ['prices', 'Prices'],
  ['service_fee_rate', 'Service-fee rate'], ['delivery_fees', 'Delivery fees'],
  ['hours', 'Hours (restaurant-days)'], ['store_ratings', 'Store ratings'], ['orders', 'Orders'], ['order_lines', 'Lines'], ['refunds', 'Refunds'], ['ratings', 'Ratings'], ['line_reports', 'Reports'], ['notices', 'Notices'],
];
const CATALOG_KINDS = ['restaurants', 'sections', 'dishes', 'menu_listing', 'descriptions', 'prices', 'service_fee_rate', 'delivery_fees', 'hours', 'store_ratings'];

function offerMonth(offers, rid, id, o, month) {
  if (!offers.has(rid)) offers.set(rid, { dishes: new Set(), months: new Set(), dates: new Set(), count: 0 });
  const row = offers.get(rid);
  row.dishes.add(id); row.months.add(month); row.dates.add(o.date); row.count += 1;
}
const offerText = (offers, months) => [...offers].sort(([a], [b]) => a < b ? -1 : 1).map(([rid, row]) => {
  if (row.count !== row.dishes.size * row.months.size) throw Error(rid + ': its offer-priced dishes are not the same in every month.');
  return row.dishes.size + ' dishes of ' + rid + ' in ' + (row.months.size === months ? 'all ' + months + ' months' : row.months.size + ' months') + ', from the ' + series([...row.dates].sort()) + ' observation' + (row.dates.size > 1 ? 's' : '');
}).join('; ');

const SHOWN_KINDS = ['restaurants', 'sections', 'dishes', 'descriptions', 'prices', 'service_fee_rate', 'delivery_fees', 'hours', 'store_ratings'];
const SHARE_TARGET = 80;
const percent = (n, total) => total ? (100 * n / total).toFixed(1) + '%' : '—';
const BELOW = {
  descriptions: menus => {
    const bare = menus.earlier.map(e => ({ rid: e.restaurant_id, date: e.represented_date, none: e.rows.filter(r => r.description === null).length, rows: e.rows.length })).filter(e => e.none * 2 > e.rows);
    return COUNT[bare.length] + ' archived copies print no description for most of their dishes (' + bare.map(e => e.rid + ' ' + e.date + ': ' + e.none + ' of ' + e.rows).join('; ') + '). The App holds no description for those dishes in the months these copies govern, and that counts as synthetic: the text of another date is not carried in.';
  },
  service_fee_rate: (menus, rateMisses) => {
    const lone = menus.restaurants.map(r => r.restaurant_id).filter(rid => OBSERVED.lines[rid].length === 1), far = rateMisses.filter(x => !lone.includes(x.rid));
    const later = [...new Set(menus.restaurants.map(r => /^\d+%/.exec(r.service_fee_shown)[0]))].join(' and ');
    return 'The App charges ' + SERVICE_PERCENT + '% before ' + SERVICE_PERCENT_FROM.slice(0, 10) + ', the rate on every archived copy that prints one, but the only page of ' + lone.join(' and ') + ' is of ' + menus.represented_date + ' and publishes ' + later + ', so no page of those stores shows the earlier rate (' + (rateMisses.length - far.length) + ' store-months)' + (far.length ? '; for ' + series([...new Set(far.map(x => x.month))].map(month => series(far.filter(x => x.month === month).map(x => x.rid)) + ' in ' + month)) + ' the page that governs already publishes ' + later : '') + '. The rate is one rule of the city, but it is counted store by store and is not called filled on the strength of another store\'s copy. Pages of other New York stores print the earlier rate up to ' + rateChange(lib.read(COLLECTION).store_pages, SERVICE_PERCENT, Number.parseInt(later, 10)).last.date + ' (' + CHARGES + ').';
  },
  delivery_fees: () => 'No page or copy of the six stores shows a fee after the first order: signed out, each shows the first-order offer or $0. The App charges that $0, but a visitor\'s offer is not counted as a published fee in any month (see "Catalog").',
};
function shownShare(window, menus, rows, rateMisses) {
  const labels = Object.fromEntries(SHARE_KINDS);
  const add = list => list.reduce((sum, cell) => Object.fromEntries(Object.entries(cell).map(([key, n]) => [key, (sum[key] || 0) + n])), {});
  const collection = OBSERVED.lines[Object.keys(OBSERVED.lines)[0]].at(-1).date.slice(0, 7);
  const by_kind = SHOWN_KINDS.map(key => {
    const now = add(rows.filter(r => r.month === collection).map(r => r[key])), before = add(rows.filter(r => r.month < collection).map(r => r[key]));
    const nowBelow = now.real * 100 < SHARE_TARGET * now.total, beforeBelow = (before.real + before.filled) * 100 < SHARE_TARGET * before.total;
    if ((nowBelow || beforeBelow) && !BELOW[key]) throw Error('The short share table has no reason for ' + key + ', which falls below ' + SHARE_TARGET + '%: ' + JSON.stringify([now, before]));
    return { key, label: labels[key], collection_month: now, earlier_months: before, collection_month_below: nowBelow, earlier_months_below: beforeBelow, why: nowBelow || beforeBelow ? BELOW[key](menus, rateMisses) : null };
  });
  const all = add(by_kind.flatMap(k => [k.collection_month, k.earlier_months])), w = window.catalog_values;
  return {
    target_percent: SHARE_TARGET,
    collection_month: collection,
    rule: 'Counted over the records the App shows at the same instant, the 15th of each month at 12:00: a dish, its description and its price only while the dish is on the menu. **Real**: a page or archived copy of that very month shows the value. A description counts as read from the page when the page shows one for that dish: its facts are the page\'s and its wording is this package\'s own, which is why the kind is named "text rewritten" in both tables. **Filled**: no page of that month shows it, and the value is carried from a real page of another date: the observation that governs the instant, or before a store\'s first observation that first one. **Derived**: the single price of a dish the page shows only in a two-for offer, and a price that only a page with Pickup chosen shows. **Synthetic**: the rest, which is the delivery fees, the descriptions a copy does not print, the service-fee rate where the store\'s own page shows another and the dishes without a printed price. The labels are given to single values, not to whole records: "Restaurants" and "Dishes" count whether a page lists the place or the dish, while every such record is mixed, because its ID, its allergen note, its preparation time and the other fields named under "Catalog" are synthetic. The default the repository\'s data skill sets is ' + SHARE_TARGET + '% real from the month of collection on, and ' + SHARE_TARGET + '% real or filled before it. The account\'s own records (orders, lines, refunds, ratings, reports and notices) are private kinds and synthetic in every month, so they are not in this table.',
    by_kind,
    monthly: rows,
    total: all,
    relation: 'The long table below reads the same instants more strictly. It counts every catalogue record in every month, with the dishes off the menu; it calls a value observed only when the observation that governs the 15th is itself of that month; and it keeps the values carried back before a store\'s first observation apart, as assumed. So it gives ' + percent(w.observed, w.total) + ' observed and ' + percent(w.observed_or_inferred, w.total) + ' observed or inferred, where the short table gives ' + percent(all.real, all.total) + ' real and ' + percent(all.filled, all.total) + ' filled of ' + all.total + ' values shown. Both stand: a filled value is not real, it has a real page of another date as its basis and no source for its own month, and before ' + collection + ' most of what the App shows is filled.',
  };
}

function realShare(files, counted, menus) {
  const at = lib.months().map(m => lib.localIso(m + '-15', 12 * 60));
  const prices = [], listedAt = [], descriptions = [], hours = [], ratings = [], assignments = [];
  const data = lib.setAside(structuredClone(files.base)).whole;
  let k = 0;
  for (const step of [...files.replay.steps, null]) {
    while (k < at.length && (step === null || ms(step.at) >= ms(at[k]))) {
      prices.push(new Map(data.dishes.map(d => [d.id, d.price_cents])));
      listedAt.push(new Map(data.dishes.map(d => [d.id, listed(d)])));
      descriptions.push(new Map(data.dishes.map(d => [d.id, textOf(d)])));
      hours.push(new Map(data.restaurants.map(r => [r.id, Object.fromEntries(DAYS.map(day => [day, r.hours[day]]))])));
      ratings.push(new Map(data.restaurants.map(r => [r.id, r.rating])));
      const held = new Map();
      for (const d of data.dishes) {
        if (!listed(d)) continue;
        const key = d.restaurant_id + '\n' + d.section;
        if (!held.has(key)) held.set(key, []);
        held.get(key).push(d.id);
      }
      assignments.push(new Map([...held].map(([key, list]) => [key, list.slice().sort().join(' ')])));
      k++;
    }
    if (step === null || k >= at.length) break;
    lib.apply(data, step);
  }
  const catalog = lib.setAside(files.full).whole;
  const offers = new Map();
  let pickupMonths = 0;
  const rate = text => ((text || '').match(/^(\d+)%/) || [])[1];
  const zones = new Map(catalog.zones.map(z => [z.id, z])), chargedRate = (r, when) => String(servicePercent(when, zones.get(r.zones[0].zone_id)));
  const printedRate = (rid, o) => rate((o.kind === 'page' ? menus.restaurants.find(x => x.restaurant_id === rid) : menus.earlier.find(e => e.source_id === o.source_id)).service_fee_shown);
  const ratePages = Object.fromEntries(catalog.restaurants.map(r => [r.id, OBSERVED.lines[r.id].filter(o => printedRate(r.id, o))]));
  const ratePage = (rid, when) => Date.parse(when) >= Date.parse(ratePages[rid][0].at) ? governing(ratePages[rid], when) : null;
  const sectionDishes = (o, name) => [...o.listed].filter(([, row]) => row.section === name).map(([slot]) => OBSERVED.ids[slot]).sort().join(' ');
  const monthly = lib.months().map((month, m) => {
    const when = at[m], row = { month, at: when };
    const governs = Object.fromEntries(catalog.restaurants.map(r => [r.id, OBSERVED.governed(r.id, when)]));
    const first = Object.fromEntries(catalog.restaurants.map(r => [r.id, OBSERVED.first(r.id)]));
    const rateGov = Object.fromEntries(catalog.restaurants.map(r => [r.id, ratePage(r.id, when)]));
    const tally = (key, list, ridOf, holds, isDerived = null, gov = governs) => {
      let observed = 0, inferred = 0, assumed = 0, derived = 0;
      for (const item of list) {
        const rid = ridOf(item);
        const o = gov[rid] === null ? first[rid] : gov[rid];
        if (!holds(item, o)) continue;
        if (isDerived && isDerived(item, o)) { derived += 1; if (priceClass(listedIn(o, item)) === 'pickup') pickupMonths += 1; else offerMonth(offers, rid, item.id, o, month); continue; }
        if (gov[rid] === null) { assumed += 1; continue; }
        if (gov[rid].date.startsWith(month)) observed += 1; else inferred += 1;
      }
      row[key] = { observed, inferred, assumed, derived, observed_or_inferred: observed + inferred, total: list.length };
    };
    const listedIn = (o, d) => o.listed.get(OBSERVED.index.get(d.id));
    tally('restaurants', catalog.restaurants, r => r.id, () => true);
    tally('sections', [...assignments[m].keys()], key => key.split('\n')[0], (key, o) => assignments[m].get(key) === sectionDishes(o, key.split('\n')[1]));
    tally('dishes', catalog.dishes, d => d.restaurant_id, (d, o) => !!listedIn(o, d));
    tally('menu_listing', catalog.dishes, d => d.restaurant_id, (d, o) => !!listedIn(o, d) === listedAt[m].get(d.id));
    tally('descriptions', catalog.dishes, d => d.restaurant_id, (d, o) => { const x = listedIn(o, d); return !!x && x.description !== null && x.description === descriptions[m].get(d.id); });
    tally('prices', catalog.dishes, d => d.restaurant_id, (d, o) => { const x = listedIn(o, d); return !!x && !unpriced(x) && x.price_cents === prices[m].get(d.id); }, (d, o) => DERIVED.includes(priceClass(listedIn(o, d))));
    tally('service_fee_rate', catalog.restaurants, r => r.id, (r, o) => printedRate(r.id, o) === chargedRate(r, when), null, rateGov);
    tally('delivery_fees', catalog.restaurants, r => r.id, () => false);
    tally('hours', catalog.restaurants.flatMap(r => DAYS.map(day => [r, day])), ([r]) => r.id, ([r, day], o) => JSON.stringify(o.hours[day]) === JSON.stringify(hours[m].get(r.id)[day]));
    tally('store_ratings', catalog.restaurants, r => r.id, (r, o) => JSON.stringify(o.rating) === JSON.stringify(ratings[m].get(r.id)));
    for (const [key, kind] of [['orders', 'order'], ['order_lines', 'order_line'], ['refunds', 'refund'], ['ratings', 'rating'], ['line_reports', 'line_report'], ['notices', 'notice']]) {
      row[key] = { observed: 0, inferred: 0, assumed: 0, observed_or_inferred: 0, total: counted.filter(i => i.kind === kind && i.source === FILES.full && i.date.startsWith(month)).length };
    }
    const cat = CATALOG_KINDS.map(x => row[x]);
    const sum = field => cat.reduce((s, x) => s + x[field], 0);
    row.catalog_values = { observed: sum('observed'), inferred: sum('inferred'), assumed: sum('assumed'), derived: sum('derived'), observed_or_inferred: sum('observed_or_inferred'), total: sum('total') };
    return row;
  });
  const window = {};
  for (const key of [...CATALOG_KINDS, 'orders', 'order_lines', 'refunds', 'ratings', 'line_reports', 'notices', 'catalog_values']) {
    const cells = monthly.map(r => r[key]);
    const fields = ['observed', 'inferred', 'assumed', ...(cells.every(c => Object.hasOwn(c, 'derived')) ? ['derived'] : []), 'observed_or_inferred', 'total'];
    window[key] = {};
    for (const f of fields) window[key][f] = 0;
    for (const c of cells) for (const f of fields) window[key][f] += c[f];
  }
  const rateMisses = [];
  const shown = shownShare(window, menus, lib.months().map((month, m) => {
    const when = at[m], listed = catalog.dishes.filter(d => listedAt[m].get(d.id));
    const rowOf = (d, o) => o.listed.get(OBSERVED.index.get(d.id));
    const standing = (d, o) => { const x = rowOf(d, o); return x ? priceStanding(x, prices[m].get(d.id)) : 'synthetic'; };
    for (const r of catalog.restaurants) if (![...ratePages[r.id].filter(o => o.date.startsWith(month)), ratePage(r.id, when) || ratePages[r.id][0]].some(o => printedRate(r.id, o) === chargedRate(r, when))) rateMisses.push({ rid: r.id, month });
    const row = { month };
    const count = (key, list, ridOf, shows, derives = () => false, linesOf = OBSERVED.lines, heldBy = OBSERVED.governed) => {
      const cell = { real: 0, filled: 0, derived: 0, synthetic: 0, total: list.length };
      for (const item of list) {
        const pages = linesOf[ridOf(item)], held = heldBy(ridOf(item), when) || pages[0];
        cell[pages.some(o => o.date.startsWith(month) && shows(item, o)) ? 'real' : shows(item, held) ? 'filled' : derives(item, held) ? 'derived' : 'synthetic'] += 1;
      }
      row[key] = cell;
    };
    count('restaurants', catalog.restaurants, r => r.id, () => true);
    count('sections', [...assignments[m].keys()], key => key.split('\n')[0], (key, o) => assignments[m].get(key) === sectionDishes(o, key.split('\n')[1]));
    count('dishes', listed, d => d.restaurant_id, (d, o) => !!rowOf(d, o));
    count('descriptions', listed, d => d.restaurant_id, (d, o) => { const x = rowOf(d, o); return !!x && x.description !== null && x.description === descriptions[m].get(d.id); });
    count('prices', listed, d => d.restaurant_id, (d, o) => standing(d, o) === 'printed', (d, o) => STANDINGS[standing(d, o)] === 'derived');
    count('service_fee_rate', catalog.restaurants, r => r.id, (r, o) => printedRate(r.id, o) === chargedRate(r, when), () => false, ratePages, ratePage);
    count('delivery_fees', catalog.restaurants, r => r.id, () => false);
    count('hours', catalog.restaurants.flatMap(r => DAYS.map(day => [r, day])), ([r]) => r.id, ([r, day], o) => JSON.stringify(o.hours[day]) === JSON.stringify(hours[m].get(r.id)[day]));
    count('store_ratings', catalog.restaurants, r => r.id, (r, o) => JSON.stringify(o.rating) === JSON.stringify(ratings[m].get(r.id)));
    return row;
  }), rateMisses);
  return {
    shown,
    derived_prices: offerText(offers, monthly.length),
    derived_pickup_only: pickupMonths,
    reference: 'Each month is read at its 15th, 12:00 in ' + ZONE + '. Catalog kinds count the records the App holds at that instant (prices, menus, descriptions, hours and ratings as the dataset holds them then); dated kinds count the records dated in that month. The sold-out mark and the allergen declarations are synthetic fields no page publishes. The option groups hold the choices that the printed words of a dish name (see "The choices of a dish"); no saved page prints them as a list. None of the three is a kind of its own here; the dish fields are listed under "Catalog".',
    rule: 'Each catalog value is observed, inferred, assumed, derived or synthetic. The table gives the observed and the inferred together as "observed or inferred"; only the observed ones are real in the sense of the first table. **Observed**: the value equals the value shown by the observation governing that instant, and that observation\'s own date falls in the month, so a page or copy of that month shows it; for a description that means its facts, because its text is rewritten. **Inferred**: it equals the governing observation, whose date falls in another month, so no source shows the value in this month and it is carried by the change-date rule (' + OBSERVED.rule + ') An inferred value is an inference, not an observation of its month: the day a value moved is never published, and a value between two agreeing observations is taken as unchanged. **Assumed**: the instant is before that restaurant\'s first observation and the value equals its first observed value, carried back; the month of that first observation counts as assumed as well when the 15th falls before the capture. **Derived**: the page or copy shows no single price for the dish, only a two-for offer, and the App holds the single price that offer implies (see "Unit prices derived from a two-for offer"), or only a page with Pickup chosen shows the price (see "Prices seen only with Pickup chosen"). A derived price is counted apart in every month the observation that shows it governs or is carried back to, in neither the observed nor the inferred part. **Synthetic**: everything else, including a price of a dish the governing observation lists without one (see "Prices the page did not show"), a value the governing observation shows differently ("differs, not counted"), a dish it does not list, the sold-out marks and the delivery fee. Orders, order lines, refunds, ratings, line reports and notices are synthetic in every month: no source publishes them for this account.',
    representation: CATALOG_OVER_TIME + ' A dish the governing observation does not list is off the menu in the months that observation governs and appears nowhere in the App, through menu_item.listing_changed.',
    kinds: SHARE_KINDS.map(([key, label]) => ({ key, label })),
    monthly,
    window,
  };
}

const FAST_MINUTES = 30, HOME_ZONE = 'z-1', RATING_STOPS = [4.5, 4.6, 4.7, 4.8, 4.9];
const ASKED = { 'Over 4.5': { min_rating: 4.5 }, Fastest: { max_minutes: FAST_MINUTES } };
const many = n => n.toLocaleString('en-US'), sumOf = list => list.reduce((a, b) => a + b, 0);
const minutesOf = r => Math.min(...r.zones.map(z => r.prep_minutes + z.travel_minutes));
const listedFields = ({ twice, labelled, timed, median }) => [
  ['name, street, city, state', 'real', 'as the card holds them; the street is the part of the printed address before the city, and for a restaurant of the searches, whose cards print no address, it comes from the store\'s own page'],
  ['cuisines', 'real, normalised', 'the card\'s own labels, at most three, in lower case; near-doubles are joined and labels that name no food are dropped (the two tables are in ' + COLLECTION + ', "selection")'],
  ['labels', 'real', 'the words that the card prints, in its order, where they are not simply the cuisines (' + many(labelled) + ' restaurants): the pages show these words, the filter uses the cuisines'],
  ['price_level, rating', 'real', 'the price level of the card, its average and its exact number of ratings; the card draws the number rounded down, as the App\'s pages do'],
  ['popular', 'real', 'the first four dishes of the card that have a price: the name and the price printed there, with its plus where the page prints one; where a card of the searches holds no dishes, and where there is no card, the first four of the first list on the store\'s own page; ' + twice.length + ' cards print one dish twice with the same price, and there it stands once'],
  ['hours', 'real, or absent', 'the hours in which the store takes orders, from the newest page of its own that is saved (' + many(timed) + ' restaurants); for the others no hours were collected: the App says that they are not part of the data and takes their orders at any time'],
  ['prep_minutes, zones[].travel_minutes', 'mixed', 'the two add up to the minutes the card prints; which part is preparation is the App\'s own split' + (median ? '; a store page prints no minutes, so a restaurant known from its own page alone has the median of the New York cards, ' + median + ' minutes' : '')],
  ['id, zones[].zone_id, status', 'synthetic', 'the App\'s own'],
  ['about, sections, descriptions, choices, allergens', 'absent', 'not on the card: an empty allergen note means that nothing is declared'],
];
const COPY_ASKED_FOR = { 'lp-67': '2026-11-11' };

function listedCatalog(files) {
  const places = lib.read(PLACES), found = lib.read(COLLECTION), chosen = found.selection, more = found.more_of_new_york, all = files.full.restaurants;
  const { whole, cards } = lib.setAside(files.full), rows = catalogue.restaurantsOf(places).filter(r => r.popular);
  if (JSON.stringify(cards) !== JSON.stringify(rows) || cards.length !== chosen.chosen + sumOf(Object.values(more.added))) throw Error('The listed restaurants of ' + FILES.full + ' are not those of ' + PLACES + '.');
  const page = collectedPages(places, found), seen = places.cards.map(c => page.get(c.page).page_of).sort();
  const knownFrom = Object.fromEntries([['list_pages', LISTS], ['searches', SEARCHES], ['store_pages', STORES]].map(([key, source]) => [key, places.cards.filter(c => page.get(c.page).source_id === source).length]));
  const onLists = places.cards.filter(c => page.get(c.page).source_id === LISTS).map(c => page.get(c.page).page_of).sort(), timed = cards.filter(r => r.hours).length, labelled = cards.filter(r => r.labels).length;
  const count = test => all.filter(test).length, cuisines = [...new Set(all.flatMap(r => r.cuisines))];
  const values = [
    ...cuisines.map(c => ({ filter: 'cuisine', value: c, restaurants: count(r => r.cuisines.includes(c)) })).sort((a, b) => b.restaurants - a.restaurants || (a.value < b.value ? -1 : 1)),
    ...[1, 2, 3, 4].map(level => ({ filter: 'price level', value: '$'.repeat(level), restaurants: count(r => r.price_level === level) })),
    ...RATING_STOPS.map(stop => ({ filter: 'rating', value: 'over ' + stop, restaurants: count(r => r.rating && r.rating.average >= stop) })),
    { filter: 'fastest', value: 'at most ' + FAST_MINUTES + ' minutes', restaurants: count(r => minutesOf(r) <= FAST_MINUTES) },
    ...Object.keys(chosen.by_city).map(city => ({ filter: 'city', value: city, restaurants: count(r => r.city === city) })),
  ];
  const few = values.filter(v => v.restaurants < 5);
  if (few.length) throw Error('Fewer than five restaurants for ' + few.map(v => v.filter + ' ' + v.value).join(', '));
  const archived = found.sources.filter(s => s.method.startsWith('Copies of public pages, fetched from the Internet Archive'));
  if (found.product_counts.some(q => q.filters.some(name => !ASKED[name]))) throw Error('A saved search has a filter that the App does not have.');
  const asked = (q, place, what) => searchRestaurants({ virtual_now: REFERENCE }, files.full, { ...place, ...Object.assign({}, ...q.filters.map(name => ASKED[name])), ...what }).total;
  const home = { address_id: files.full.addresses.find(a => a.zone_id === HOME_ZONE).id }, inCities = Object.keys(chosen.by_city).map(city => ({ city }));
  const copies = Object.fromEntries([...new Set(seen.map(at => lib.localDate(at).slice(0, 7)))].map(month => [month, seen.filter(at => lib.localDate(at).startsWith(month)).length])), bare = places.pages.filter(p => !p.cards);
  if (JSON.stringify(copies) !== JSON.stringify(chosen.by_month_of_the_copy)) throw Error('The months of the pages are not those of ' + COLLECTION + '.');
  if (JSON.stringify(bare.map(p => p.id)) !== JSON.stringify(Object.keys(COPY_ASKED_FOR)) || Object.values(chosen.by_city).reduce((n, city) => n + city.list_pages, 0) !== places.pages.length - 1) throw Error('Other list pages than the one named here hold no card.');
  return {
    file: PLACES, source_ids: [LISTS, SEARCHES, STORES], restaurants: cards.length, known_from: knownFrom, first_added: (cards[knownFrom.list_pages] || {}).id, with_hours: timed, with_labels: labelled, dishes: cards.reduce((n, r) => n + r.popular.length, 0), whole_menus: whole.restaurants.length,
    archive: { copies: sumOf(archived.map(s => s.pages)), refused: sumOf(archived.map(s => Number(/ (\d+) tries that the archive refused as busy were sent again;/.exec(s.method)[1]))) },
    names: new Set(cards.map(r => r.name)).size, first_copy: seen[0], last_copy: seen.at(-1), list_pages_from: onLists[0], list_pages_to: onLists.at(-1), after_the_reference_clock: seen.filter(at => ms(at) > ms(REFERENCE)).length,
    collected: { list_pages: places.pages.length, list_page_without_a_card: { address: bare[0].address, copy_asked_for: COPY_ASKED_FOR[bare[0].id], copy_received: lib.localDate(bare[0].page_of) }, cards: chosen.cards, stores: chosen.stores, sources: found.sources, records: found.collected },
    conditions: chosen.removed_by_the_first_condition_not_met.map(({ condition, stores }, i) => ({ condition, stores_removed: stores, left_out_stores_that_fail_it: chosen.all_left_out_stores_that_fail_it[i].stores })),
    farther_away: chosen.farther_away, numbers_unused: chosen.numbers_unused, more_of_new_york: more, menu_prices: found.search_prices,
    cities: Object.entries(chosen.by_city).map(([city, n]) => { const zone = files.full.zones.find(z => z.city === city); return { city, state: zone.state, list_pages: n.list_pages, cards: n.cards, stores: n.stores, listed_in_the_app: n.in_the_app, tax_percent: zone.tax_percent, service_fee_percent: servicePercent(lib.END, zone), service_fee_published: zone.service_fee_percent !== undefined }; }),
    filter_values: values,
    counts_on_doordash: found.product_counts.map(q => ({ search: q.search, filters: q.filters, doordash: q.count, printed: q.printed, seen_at: q.seen_at, address: q.address, ...(q.stores_on_its_first_page ? { stores_on_its_first_page: q.stores_on_its_first_page, of_them_with_the_word_on_the_card: q.of_them_with_the_word_on_the_card } : {}), found_by_the_app_at_the_new_york_address: asked(q, home, { text: q.search }), of_the_cuisine_at_the_new_york_address: asked(q, home, { cuisine: q.search }), of_the_cuisine_in_all_cities: sumOf(inCities.map(place => asked(q, place, { cuisine: q.search }))) })),
    real_by_month: { months: lib.months().map(month => ({ month, real: copies[month] || 0, filled: cards.length - (copies[month] || 0) })), copies },
    fields: listedFields({ twice: places.printed_twice, labelled, timed, median: more.minutes_where_the_page_prints_none }).map(([field, label, why]) => ({ field, label, why })),
    prices: found.card_prices, whole_menu: found.whole_menu, minutes: chosen.minutes_shown,
    order: 'City by city, and in a city as DoorDash\'s own pages show them: first the city\'s page, then its cuisine pages by the time of their copy, on each page by the position of the card; after them the restaurants that the searches and the store pages add in New York. This order is the App\'s "Recommended".',
  };
}

const CHANGED_WORK = (n, copies, dates, listed, refused) => 'The approved proposal (proposals/environment/plateway-delivery.md) says "N/A: no crawling or copied menus" (line 96) and plans "Hand-written JSON fixtures ... about 36 dishes" (line 97). Both changed at the maintainer\'s 2026-12-08 review: one delivery area\'s six public store pages were saved by hand (no crawler), their menus and prices are reused, every description is rewritten in this package\'s own words from the facts the page gives (the repository\'s data skill has facts copied and descriptions rewritten), and the raw pages stay off the repository (docs/gui-standard.md, section 2). For the review\'s follow-up asking for real records across the whole window wherever they can be retrieved, ' + copies + ' archived copies of ' + COUNT[n].toLowerCase() + ' of those store pages were taken from the Internet Archive on ' + dates + ' (no crawler) and give the earlier menus, prices and hours of ' + COUNT[n].toLowerCase() + ' of the six restaurants; the raw copies also stay off the repository. After the review of 17 December 2026 the scope was revised again, as agreed on the pull request on 24 December: the restaurants, their streets, sections, dishes and brands carry the names DoorDash publishes, where they had invented ones before; ' + many(listed.known_from.list_pages) + ' more restaurants of ' + listed.cities.length + ' cities come from ' + listed.collected.list_pages + ' archived copies of DoorDash\'s public list pages, and ' + many(listed.known_from.searches + listed.known_from.store_pages) + ' more of New York from six saved searches and archived store pages; the charges, prices and options are the ones the source gives, so the invented option groups, the seven invented price changes and the small-order fee are gone, and whatever stays synthetic is labelled so. Line 97 asks for "one closed on one weekday": none of the six stores is closed on any weekday, and each keeps the order hours of the observation governing the instant, so the fixture has no closed weekday and the scenarios that need a closed restaurant move the clock to an hour at which one really is closed. Line 20 fixes "a service fee of 12% of the subtotal": the store pages publish the service fee as a rate, 15% of the subtotal on every one of the ' + copies + ' archived copies that prints it and 17% on 2026-12-08, so the App charges the published rate instead, each order at the rate the change-date rule gives for its day, and src/pricing.cjs holds SERVICE_PERCENT 15 and SERVICE_PERCENT_FROM, the change date the same rule puts between the last copy and the pages, while the later rate stands in the zone of each city, service_fee_percent 17 for New York and Brooklyn; every total, receipt, refund and test figure is regenerated from it. The plan has events for a dish\'s price, a dish\'s availability and a restaurant\'s status only, so six events were added to carry the rest of what the copies show: menu_item.listing_changed (a dish joins or leaves the menu), menu_item.description_changed, menu_item.section_changed (the section a dish sits in), menu_item.renamed (a dish\'s name), restaurant.hours_changed and restaurant.rating_changed. Dish membership moved from the plan\'s availability event to menu_item.listing_changed, so a dish no observation lists is off the menu altogether rather than shown sold out. No page or copy marks any dish sold out, so the App\'s pages call a dish sold out only where a scenario sells it out. The ' + COUNT[refused.length].toLowerCase() + ' dishes of ' + series([...new Set(refused.map(d => d.restaurant_id))].sort()) + ' that a page shows without a price and without calling them free (' + series(refused.map(d => d.item_id)) + ') can\'t be ordered either: the tools return them with available false, and the pages say "Price unavailable" for them. One store\'s page shows no rating at all ("0 ratings"), so that store is unrated in the App and ranks last under Rating, and a restaurant\'s rating is now allowed to be absent in schemas/seed.schema.json. The same line\'s small-order fee of $2.49 below $12.00 is not charged any more: the pages say that a small-order fee may apply but print no amount or threshold, and the saved checkout of a $5.29 cart charges none. That checkout also gives the smallest service fee, $2.55, and fits a tax on the dishes and the service fee together. No maximum service fee is modelled, because no page prints one. The tax is the published rate of each city in place of one simulated 8%. The delivery fee is $0, which the pages print to a visitor who is not signed in. The proposal file itself is unchanged.';

function compute(files = lib.load()) {
  const { invalid, outside, counted } = inventory(files);
  const records = counted.filter(i => i.source === FILES.full);
  const after = i => ms(i.at) >= ms(REFERENCE);
  const all = new Set(counted.map(i => i.date));
  const monthly = lib.months().map(month => {
    const inMonth = counted.filter(i => i.date.startsWith(month)), mine = inMonth.filter(i => i.source === FILES.full);
    const row = { month };
    for (const k of KINDS) row[plural(k.kind)] = inMonth.filter(i => i.kind === k.kind).length;
    return { ...row, records: mine.length, distinct_dates: new Set(mine.map(i => i.date)).size, distinct_dates_with_replay_log: new Set(inMonth.map(i => i.date)).size, records_after_reference_clock: mine.filter(after).length, real: 0, synthetic: mine.length };
  });
  const perDate = Object.fromEntries([...all].sort().map(d => [d, { records: 0, orders: 0, replay_steps: 0 }]));
  for (const i of counted) { if (i.source === FILES.full) perDate[i.date].records++; if (i.kind === 'order') perDate[i.date].orders++; if (i.kind === 'replay_step') perDate[i.date].replay_steps++; }
  const sources = [FILES.base, FILES.replay, FILES.full].map(file => ({ file, role: ROLES(WITH_COPY(JSON.parse(fs.readFileSync(lib.file(MENUS), 'utf8'))))[file], kind: KINDS_OF_FILE[file], bytes: fs.statSync(lib.file(file)).size, sha256: lib.sha256(file) }));
  const kinds = KINDS.map(k => { const list = counted.filter(i => i.kind === k.kind); return { ...k, records: list.length, ...span(list) }; });
  const full = files.full;
  const observed = observedCatalog(files), listed = listedCatalog(files);
  return {
    schema: 'plateway.coverage.v1',
    scope: 'Environment dataset coverage of the Plateway delivery dataset ' + files.replay.dataset_id + ', whole window. Not a Task history report: a Task reports its own selection after its first-session cutoff (dataset/as-of.cjs).',
    dataset_id: files.replay.dataset_id,
    time_zone: ZONE,
    window: { from: FIRST, to: LAST },
    reference_clock: REFERENCE,
    reproduce: ['node dataset/generate.cjs --check', 'node dataset/coverage.cjs --check'],
    counting: 'Every timestamp is ISO 8601 with its offset; each is converted to its calendar date in ' + ZONE + ' before counting. No record is date-only. A date counts once however many records or sources fall on it. Records outside the window and invalid dates would be excluded and listed; there are none.',
    sources,
    method: METHOD.map(file => ({ file, sha256: lib.sha256(file) })),
    record_kinds: kinds,
    exclusions: [
      { records: 'restaurants[] and dishes[] in ' + FILES.full, count: full.restaurants.length + full.dishes.length, reason: 'Catalog records describe the menu as it stands and carry no occurrence date; their dated changes are the replay steps menu_item.price_changed, menu_item.listing_changed, menu_item.description_changed, menu_item.section_changed, menu_item.renamed, menu_item.availability_changed, restaurant.hours_changed, restaurant.rating_changed and restaurant.status_changed. Their real, synthetic and mixed fields are listed under "Catalog" and "Listed restaurants" below.' },
      { records: 'holder, zones[], addresses[] and cards[] in ' + FILES.full, count: 1 + full.zones.length + full.addresses.length + full.cards.length, reason: 'Account rows with no occurrence date.' },
      { records: FILES.base, count: 0, reason: 'Holds only the account and catalog at the window start; no dated records.' },
    ],
    invalid_dates: invalid.length,
    outside_window: outside.length,
    totals: { records: records.length, replay_steps: counted.filter(i => i.kind === 'replay_step').length, app_records: plugin.records(full).length, catalog_records: full.restaurants.length + full.dishes.length, dishes_shown: allDishes(full).length },
    distinct_dates: {
      coverage: span(records).distinct_dates,
      coverage_basis: 'Counted over the records loaded into the App (' + FILES.full + '), which Agents and Infra read back.',
      coverage_note: 'The global count over both sources adds ' + (all.size - span(records).distinct_dates) + ' days on which the replay log holds only ' + extra(counted, records) + '; those days have no App record.',
      by_source: { [FILES.full]: span(records).distinct_dates, [FILES.replay]: span(counted.filter(i => i.source === FILES.replay)).distinct_dates },
      by_kind: Object.fromEntries(kinds.map(k => [k.kind, k.distinct_dates])),
      global: all.size,
    },
    earliest: span(counted).earliest,
    latest: span(counted).latest,
    provenance: { real: 0, synthetic: records.length, mixed: 0, note: 'Every dated record and step is synthetic, written by the App while dataset/generate.cjs replayed it; none was collected or observed. The catalog they order from is mixed: see "Catalog" and "Listed restaurants", and "Real share by record kind and month" for the share of catalog values that are observed in each month.' },
    catalog: observed,
    listed_restaurants: listed,
    real_share: realShare(files, counted, JSON.parse(fs.readFileSync(lib.file(MENUS), 'utf8'))),
    changed_work: (cp => CHANGED_WORK(new Set(cp.map(c => c.restaurant_id)).size, cp.length, [...new Set(cp.map(c => c.retrieved_on))].sort().join(' and '), listed, observed.prices_not_shown.dishes.filter(d => !d.available)))(observed.earlier_observations.copies),
    partitions: [
      { partition: 'synthetic, dated before the reference clock', from: START, to: REFERENCE, records: records.filter(i => !after(i)).length, replay_steps: counted.filter(i => i.kind === 'replay_step' && !after(i)).length },
      { partition: 'synthetic, dated at or after the reference clock: generated, never observed', from: REFERENCE, to: END, records: records.filter(after).length, replay_steps: counted.filter(i => i.kind === 'replay_step' && after(i)).length },
    ],
    monthly,
    months_without_orders: monthly.filter(m => m.orders === 0).map(m => m.month),
    gaps: [
      { kind: 'real_data_anchor', period: [...observed.earlier_observations.copies.map(o => o.represented_date), observed.represented_date].sort().join(', '), status: 'catalog observed where a page was retrieved; account records synthetic', reason: 'The whole menus, prices, dish sets, hours and ratings of six restaurants follow the store pages observed on ' + observed.represented_date + ' and ' + observed.earlier_observations.copies.length + ' archived copies of ' + COUNT[new Set(observed.earlier_observations.copies.map(o => o.restaurant_id)).size].toLowerCase() + ' of them: ' + observed.earlier_observations.copies.map(o => o.restaurant_id + ' (' + o.represented_date + ')').join(', ') + '. For the other ' + (observed.restaurants.length - new Set(observed.earlier_observations.copies.map(o => o.restaurant_id)).size) + ' restaurants ' + NO_COPY + ' Before ' + observed.represented_date + ' their values are carried back and count as assumed, not observed, in the real-share table. The ' + many(listed.restaurants) + ' listed restaurants were each read from one card or page, saved from ' + lib.localDate(listed.first_copy) + ' to ' + lib.localDate(listed.last_copy) + ', and hold those values in the whole window. No order, account or person data was collected, so every dated record stays synthetic.' },
      { kind: 'mail_history', status: 'stated gap', reason: 'The ' + full.notices.length + ' notices are in the App\'s own notice log only; the dataset holds no Mail history for them. Mail is optional, and the Mail sender treats notices present in a loaded seed as history.' },
      { kind: 'seasonal_dishes', status: 'stated gap', reason: series(menusOnce(observed)) + ' have only their page of ' + observed.represented_date + ', and the months before it are carried back from that page. So the seasonal dishes of r-5, such as its holiday boxes, Christmas croissants and pumpkin cheesecake, are on the menu in every month of the window.' },
      { kind: 'whole_menus', status: 'stated gap', reason: 'The card of a listed restaurant, or the top of its own page, names its popular dishes, and the App has the first four of them, with no sections, descriptions or choices, and with hours only for the ' + many(listed.with_hours) + ' whose own page was saved. Whole menus are left out because one request to load a seed is capped at 2 MiB: on ' + listed.whole_menu.pages + ' store pages a whole menu has ' + Math.round(listed.whole_menu.mean_dishes) + ' dishes on average and takes ' + Math.round(listed.whole_menu.mean_bytes / 1000) + ' KB in the App\'s form, so ' + many(listed.restaurants) + ' of them would take about ' + Math.round(listed.restaurants * listed.whole_menu.mean_bytes / 1e6) + ' MB. The store page of such a restaurant says so.' },
      ...gaps(new Set(records.map(i => i.date))),
    ],
    dates: perDate,
    representative: representative(full),
  };
}

function monthlyOf(views, notices) {
  const rows = Object.fromEntries(lib.months().map(m => [m, { orders: 0, order_lines: 0, refunds: 0, ratings: 0, line_reports: 0, notices: 0 }]));
  const bump = (at, key) => { const m = lib.localDate(at).slice(0, 7); if (rows[m]) rows[m][key]++; };
  for (const o of views) {
    bump(o.placed_at, 'orders');
    for (const l of o.lines) { bump(o.placed_at, 'order_lines'); if (l.report) bump(l.report.at, 'line_reports'); }
    for (const r of o.refunds) bump(r.at, 'refunds');
    if (o.rating) bump(o.rating.at, 'ratings');
  }
  for (const n of notices) bump(n.at, 'notices');
  return rows;
}

async function demonstrate(runtimeDir, files) {
  const { prepare } = require(path.join(runtimeDir, 'prepare.cjs'));
  const { Client } = require(path.join(runtimeDir, 'client.cjs'));
  const prepared = prepare(lib.ROOT);
  const clients = [];
  const open = async role => {
    const c = new Client(prepared.app, role, 'dataset-load', path.join(prepared.root, 'state'), 'plateway-dataset-load', { registry: prepared.registry });
    clients.push(c);
    await c.initialize();
    return c;
  };
  try {
    const infra = await open('infra'), agent = await open('agent');
    const version = async () => (await infra.call('env.snapshot')).version;
    const instants = [];
    for (const [i, text] of instantsOf(files).entries()) {
      const selection = asOf(text, files);
      const loaded = await infra.call('env.load_seed', { expected_version: await version(), request_id: 'dataset-load-' + (i + 1), data: selection.data, virtual_now: selection.virtual_now, bundle: selection.bundle });
      if (loaded.status !== 'ready') throw Error('env.load_seed at ' + selection.as_of + ': ' + loaded.status + ' ' + (loaded.message || ''));
      const account = await agent.call('plateway.account.get', {});
      const listed = (await agent.call('plateway.orders.list', {})).orders;
      const later = (await agent.call('plateway.orders.list', { from: selection.virtual_now })).orders;
      const views = [];
      for (const o of listed) views.push((await agent.call('plateway.orders.get', { order_id: o.id })).order);
      const snapshot = (await infra.call('env.snapshot')).snapshot;
      const readBack = monthlyOf(views, snapshot.data.notices);
      const expected = monthlyOf(selection.data.orders, selection.data.notices);
      const dish = (await agent.call('plateway.menu_items.get', { item_id: 'mi-13' })).item;
      const cart = await agent.call('plateway.cart.get', {});
      const totals = Object.fromEntries(['orders', 'order_lines', 'refunds', 'ratings', 'line_reports', 'notices'].map(k => [k, Object.values(readBack).reduce((s, r) => s + r[k], 0)]));
      let staged = null;
      if (selection.events.length) {
        const event = selection.events[0];
        const applied = await infra.call('env.apply_event', { expected_version: await version(), event });
        const p = event.payload;
        const item = p.item_id ? (await agent.call('plateway.menu_items.get', { item_id: p.item_id })).item : null;
        const store = p.restaurant_id ? (await agent.call('plateway.restaurants.get', { restaurant_id: p.restaurant_id })).restaurant : null;
        const target = p.order_id ? 'order ' + p.order_id + ' ' + (await agent.call('plateway.orders.get', { order_id: p.order_id })).order.status
          : p.item_id ? p.item_id + (item ? ' ' + money(item.price_cents) + (onSale(item) ? ', available' : ', sold out') : ', off the menu')
            : p.restaurant_id + ' ' + store.status + ', ' + (store.rating ? store.rating.average + ' from ' + store.rating.count + ' ratings' : 'unrated');
        staged = { event_id: event.event_id, at: event.at, operation: event.operation, status: applied.status, target_after: target };
      }
      instants.push({
        as_of: selection.as_of,
        seed_id: selection.data.seed_id,
        load: { tool: 'env.load_seed', status: loaded.status, loaded_objects: loaded.loaded, bundle_dataset_id: loaded.quality.dataset_id, automated_checks: loaded.quality.automated_pass ? 'pass' : 'fail' },
        account_now: account.now,
        steps_applied: selection.steps_applied,
        steps_withheld: selection.steps_withheld,
        orders_in_selection: selection.data.orders.length,
        orders_listed: listed.length,
        listed_ids_match_selection: JSON.stringify(listed.map(o => o.id).sort()) === JSON.stringify(selection.data.orders.map(o => o.id).sort()),
        latest_listed_placed_at: listed.length ? listed.map(o => o.placed_at).sort((a, b) => ms(b) - ms(a))[0] : null,
        orders_listed_from_as_of: later.length,
        timers_committed: selection.timers_committed.length,
        open_orders: selection.open_orders.map(o => o.order_id + ' ' + o.status),
        open_orders_match_core: JSON.stringify(selection.open_orders.map(o => o.order_id + ' ' + o.status)) === JSON.stringify(listed.filter(o => !['delivered', 'cancelled'].includes(o.status)).map(o => o.id + ' ' + o.status).sort((a, b) => Number(a.split(' ')[0].slice(2)) - Number(b.split(' ')[0].slice(2)))),
        read_back: totals,
        monthly_read_back_matches_selection: JSON.stringify(readBack) === JSON.stringify(expected),
        cart_lines: cart.lines.length,
        menu_item_mi_13_price_cents: dish.price_cents,
        staged_events_available: selection.events.length,
        first_staged_event: staged,
        ...(ms(selection.as_of) === ms(END) ? { monthly_read_back: readBack } : {}),
      });
    }
    return { interface: 'Real Core ' + require(path.join(runtimeDir, 'package.json')).version + ' over MCP stdio: Infra loads each selection with env.load_seed (data, virtual_now and provenance bundle) and reads env.snapshot; the Agent reads plateway.account.get, plateway.orders.list, plateway.orders.get for every listed order, plateway.cart.get and plateway.menu_items.get; the first staged event, if any, is applied with env.apply_event.', runtime: require(path.join(runtimeDir, 'package.json')).version, instants };
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
  }
}

function renderCatalog(report) {
  const c = report.catalog, d = c.dishes, e = c.earlier_prices;
  return [
    '## Catalog: the six whole menus',
    '',
    '- Observed: `' + c.observed_menus + '`, the six restaurants\' menus as their public store pages showed them on ' + c.represented_date + ' (' + c.time_zone + '). Method: ' + c.method,
    '- Text policy: descriptions ' + c.text_policy.descriptions + '. ' + c.text_policy.note,
    '- Archive SHA-256: `' + c.archive_sha256 + '`. ' + c.archive_note,
    '- Dishes: ' + d.records + ' records, all mixed. Real: ' + d.real_fields.join(', ') + '. Mixed: ' + d.mixed_fields.join(', ') + ' (' + d.available_note + '). Synthetic: ' + d.synthetic_fields.join(', ') + '. ' + d.without_description + ' dishes had no description on the page or copy that gives them (' + d.without_description_december + ' of the ' + d.december_dishes + ' on the ' + c.represented_date + ' pages). ' + d.note,
    '- Earlier prices: ' + e.changes + ' price changes, ' + e.observed_changes + ' observed between two neighbouring observations and ' + e.derived_changes + ' derived; ' + e.dishes_priced_differently_at_window_start + ' dishes carry an earlier price at the window start. ' + e.note + ' The derived changes: ' + e.derived.map(x => x.date + ' ' + x.item_id + ' (' + x.restaurant_id + ') ' + money(x.before_cents) + ' to ' + money(x.after_cents)).join('; ') + '.',
    '- People: ' + c.people,
    '',
    table(['Restaurant', 'Street', 'Cuisines', 'Price level', 'Saved page', 'Collected', 'Represents', 'Dishes', 'Withdrawn before it', 'Sections', 'Dropped', 'Real', 'Mixed', 'Synthetic', 'Rating', 'Hours'],
      c.restaurants.map(r => [r.restaurant_id + ' ' + r.name, r.street + ', ' + r.city + ', ' + r.state, r.cuisines.join(', '), '$'.repeat(r.price_level), '`' + r.source_id + '` ' + r.page_url, r.collected_at, r.represented_date, String(r.dishes), String(r.withdrawn_dishes), String(r.sections), r.dropped.join(', ') || 'none', r.real.join(', '), r.mixed.join(', ') || 'none', r.synthetic.join(', '), r.rating, r.hours])),
    '',
    'Why each remaining field of a restaurant is synthetic: ' + SYNTHETIC_RESTAURANT_FIELDS.map(([f, why]) => f + ': ' + why).join('; ') + '. '
      + c.fees.delivery_fee + ' '
      + 'The service fee is published as a rule without amounts: ' + c.fees.service_fee_rule + ' '
      + c.fees.service_fee_app + ' ' + c.fees.maximum_not_modelled + ' ' + c.fees.app_rule + ' '
      + 'Orders, rejections, pauses, reports and ratings by the account holder are invented and say nothing about the real restaurants. '
      + 'The prices of the dishes have their own exceptions, named with the dishes above. The notes on each observed dish (a choice or a sentence left out, Chinese text that repeats the English left out, prices shown as offers) are in `' + c.observed_menus + '`.',
    '',
    '### The choices of a dish',
    '',
    c.choices.note,
    '',
    '### Descriptions of another dish',
    '',
    c.texts_of_another_dish.count + ' dishes. ' + c.texts_of_another_dish.note,
    '',
    table(['Dish', 'Restaurant', 'Section', 'Name', 'The page prints the text of', 'In the App, in our own words'], c.texts_of_another_dish.dishes.map(x => [x.item_id, x.restaurant_id, x.section, x.name, x.text_of, x.description])),
    '',
    '### Prices the page did not show',
    '',
    c.prices_not_shown.count + ' dishes. ' + c.prices_not_shown.note,
    '',
    table(['Dish', 'Restaurant', 'Section', 'Name', 'Shown without a price on', 'On the ' + c.represented_date + ' menu', 'Available in the App', 'What the App does'], c.prices_not_shown.dishes.map(x => [x.item_id, x.restaurant_id, x.section, x.name, x.shown_on.join(', '), x.listed ? 'yes' : 'no', x.available ? 'yes' : 'no', x.treatment])),
    '',
    c.prices_with_a_plus.count + ' more dishes have a price of another kind. ' + c.prices_with_a_plus.note,
    '',
    table(['Dish', 'Restaurant', 'Section', 'Name', 'Price as printed'], c.prices_with_a_plus.dishes.map(x => [x.item_id, x.restaurant_id, x.section, x.name, money(x.price_cents) + '+'])),
    '',
    '### Prices seen only with Pickup chosen',
    '',
    c.prices_pickup_only.count + ' dish records on ' + new Set(c.prices_pickup_only.dishes.map(x => x.source_id)).size + ' copies. ' + c.prices_pickup_only.note,
    '',
    table(['Shown on', 'Saved page', 'Dish', 'Restaurant', 'Section', 'Name', 'Price the App holds', 'Nearest page with Delivery chosen that lists it'], c.prices_pickup_only.dishes.map(x => [x.shown_on, '`' + x.source_id + '`', x.item_id, x.restaurant_id, x.section, x.name, money(x.price_cents), x.nearest_delivery_page ? x.nearest_delivery_page + ': ' + money(x.nearest_delivery_price_cents) : 'none'])),
    '',
    '### Unit prices derived from a two-for offer',
    '',
    c.prices_derived.count + ' dish records of ' + c.prices_derived.distinct_dishes + ' dishes, on ' + c.prices_derived.observations + ' pages and copies. ' + c.prices_derived.note,
    '',
    table(['Shown on', 'Saved page', 'Dish', 'Restaurant', 'Section', 'Name', 'Single price the App holds'], c.prices_derived.dishes.map(x => [x.shown_on, '`' + x.source_id + '`', x.item_id, x.restaurant_id, x.section, x.name, money(x.price_cents)])),
    '',
    '### Earlier observations',
    '',
    c.earlier_observations.method + ' Change-date rule: ' + c.earlier_observations.rule,
    '',
    (ws => COUNT[ws.length] + ' of the six restaurants have an earlier copy: ' + ws.join(', ') + ', with ' + c.earlier_observations.copies.length + ' copies between them. For the other ' + (6 - ws.length) + ', ' + c.earlier_observations.no_copy)([...new Set(c.earlier_observations.copies.map(o => o.restaurant_id))].sort()),
    '',
    c.earlier_observations.search,
    '',
    table(['Restaurant', 'Saved copy', 'Represents', 'Retrieved', 'SHA-256 of the raw copy', 'Dishes', 'Listed with the same price', 'Listed with another price', 'Not listed', 'Not on the later menu', 'Changes against the next observation (rises, falls), dated', 'Dishes that left, joined the menu at that date', 'Rating', 'Hours that differ from the App'],
      c.earlier_observations.copies.map(o => [o.restaurant_id + ' ' + o.name, '`' + o.source_id + '` ' + o.archive_url, o.represented_date, o.retrieved_on, '`' + o.sha256 + '`', String(o.dishes), String(o.december_dishes_same_price), String(o.december_dishes_other_price), String(o.december_dishes_not_listed), String(o.dishes_not_on_the_december_menu), o.price_changes + ' (' + o.price_rises + ', ' + o.price_falls + (o.price_changes_derived ? '; ' + o.price_changes_derived + ' of them derived' : '') + ') ' + o.change_date + ', before the ' + o.next_observation + ' observation', o.dishes_withdrawn_at_the_change_date + ', ' + o.dishes_added_at_the_change_date, o.rating, o.hours_days_differing_from_the_app.join(', ') || 'none'])),
    '',
    'Counts compare each copy with the ' + c.represented_date + ' menu of the same restaurant. ' + c.earlier_observations.match,
    '',
    c.earlier_observations.between_distant_observations.changes + ' price changes, on ' + (c.earlier_observations.between_distant_observations.dates.join(', ') || 'no date') + ', belong to no row above. ' + c.earlier_observations.between_distant_observations.note,
    '',
    'Sources: ' + c.sources,
    '',
    '### The menu over time',
    '',
    c.menu_over_time.note + ' ' + c.menu_over_time.steps + ' observed listing steps in all.',
    '',
    table(['Restaurant', 'Change date', 'Joined the menu', 'Left the menu'], c.menu_over_time.rows.map(x => [x.restaurant_id, x.date, String(x.joined_the_menu), String(x.left_the_menu)])),
    '',
    '### Dishes withdrawn before ' + c.represented_date,
    '',
    c.withdrawn_dishes.count + ' dishes. ' + c.withdrawn_dishes.note,
    '',
    table(['Restaurant', 'Dish', 'Section', 'Name', 'Price then', 'Observed on', 'On the menu from', 'Off the menu on'], c.withdrawn_dishes.dishes.map(d => [d.restaurant_id, d.item_id, d.section, d.name, money(d.price_cents), d.observed_on.join(', '), d.on_the_menu_from, d.off_the_menu_on])),
    '',
    '### Hours, ratings and descriptions over time',
    '',
    c.catalog_over_time,
    '',
    c.hours_source,
    '',
    c.hours_over_time.note + ' ' + c.hours_over_time.events + ' hours changes in all, over ' + c.hours_over_time.restaurant_days + ' restaurant-weekdays.',
    '',
    (c.hours_over_time.events ? table(['Restaurant', 'Change date', 'Days that change', 'Hours before', 'Hours after'],
      c.hours_over_time.rows.map(h => [h.restaurant_id + ' ' + h.name, h.change_date, h.days.join(', '), h.days.map(d => d + ' ' + h.before[d]).join('; '), h.days.map(d => d + ' ' + h.after[d]).join('; ')]))
      : 'Every observation shows the same order hours.'),
    '',
    c.ratings_over_time.note + ' ' + c.ratings_over_time.events + ' rating changes in all.',
    '',
    (c.ratings_over_time.events ? table(['Restaurant', 'Change date', 'Rating before', 'Rating after'],
      c.ratings_over_time.rows.map(r => [r.restaurant_id + ' ' + r.name, r.change_date, r.before, r.after]))
      : 'Every observation shows the same store rating.'),
    '',
    c.descriptions_over_time.note + ' ' + c.descriptions_over_time.events + ' description changes in all, ' + c.descriptions_over_time.to_none + ' of them to no description.',
    '',
    table(['Restaurant', 'Change date', 'Dishes', 'Of those, to none'], c.descriptions_over_time.rows.map(x => [x.restaurant_id, x.date, String(x.dishes), String(x.to_none)])),
    '',
  ];
}

function moreOfNewYork(l) {
  const m = l.more_of_new_york, added = m.added, together = sumOf(Object.values(added));
  return [
    '**More of New York.** The list pages give few restaurants of some cuisines there, so the stores of six searches of 2026-12-08 were added under the same conditions. Their first pages hold ' + many(m.search_cards) + ' cards of ' + many(m.stores) + ' stores; ' + m.of_the_six + ' of these are the six with a whole menu and ' + m.listed_already + ' were listed already. A search card prints no address, so a store needs a page of its own from 2026 in the Internet Archive; the archive\'s index names ' + many(m.index.new_york_stores) + ' stores of New York with one (it gave no answer for names that begin with 2). For ' + added.dishes_from_the_store_page + ' restaurants the saved search holds no dishes, and their dishes come from that page.' + (added.known_from_the_store_page_alone ? ' After them come ' + added.known_from_the_store_page_alone + ' stores that no search shows' + (m.index.words.length ? ', found in that index because their address names the kind of food (' + m.index.words.map(w => w.word.split('|').map(x => '"' + x + '"').join(' or ') + ': ' + many(w.stores) + ' stores').join('; ') + ')' : '') + '; a store page prints no minutes, so they have the median of the New York cards, ' + m.minutes_where_the_page_prints_none + ' minutes.' : ''),
    '',
    table(['A store of the searches is left out when', 'Stores removed'], [...m.removed_by_the_first_condition_not_met.map(x => [x.condition, many(x.stores)]), ['**in the App**', '**' + many(added.dishes_from_the_card + added.dishes_from_the_store_page) + '**']]),
    '',
    ...(m.index.pages_read ? [table(['A store of the index is left out when', 'Stores removed'], [...m.index.removed_by_the_first_condition_not_met.map(x => [x.condition, many(x.stores)]), ['**in the App**', '**' + many(added.known_from_the_store_page_alone) + '**']]), '', 'A dish has no price in this sense when the page prints only the amount from which its choices start. No page says which amounts these are: $1.00 or less for a dish that asks for a choice is read as one.', ''] : []),
    'Together ' + many(together) + ' restaurants, numbered from ' + l.first_added + ' on; the numbers were given before the pages were read, so ' + m.numbers_unused.length + ' of them are unused.',
    '',
  ];
}

function menuPrices(l) {
  const q = l.menu_prices, six = q.the_six, added = q.the_new_restaurants, lists = q.first_lists_of_store_pages;
  return [
    '**On the search cards and the store pages.** A search card prints the menu price: of the ' + six.dishes_on_the_cards + ' dishes that the cards of the six restaurants show, ' + six.with_a_price_on_the_page + ' have a price on the restaurant\'s own page of the same evening, and ' + six.equal + ' of these are equal to the cent. The own pages of the added restaurants are older, of ' + lib.localDate(added.pages_from) + ' to ' + lib.localDate(added.pages_to) + ': of ' + added.with_a_price_on_the_page + ' dishes on both, ' + added.equal + ' have the same price, ' + added.card_higher + ' cost more on the card and ' + added.card_lower + ' less. The first list of a store page prints the prices of the menu below it (' + lists.same_price_in_the_menu_below + ' of ' + lists.dishes + ' dishes on ' + lists.pages + ' pages).',
    '',
  ];
}

function renderListed(l) {
  const day = at => lib.localDate(at), bare = l.collected.list_page_without_a_card, p = l.prices, columns = [p.all, p.the_page_asks_for_a_choice, p.no_choice];
  const kinds = [...new Set(l.collected.records.map(x => x.kind))], from = [...new Set(l.collected.records.map(x => x.source_id))];
  const of = (kind, source_id) => { const hit = l.collected.records.find(x => x.kind === kind && x.source_id === source_id); return hit ? hit.records : 0; };
  return [
    '## Listed restaurants: ' + many(l.restaurants) + ' from DoorDash\'s list pages, searches and store pages',
    '',
    'Beside the six whole menus the App has ' + many(l.restaurants) + ' restaurants with ' + many(l.dishes) + ' dishes. ' + many(l.known_from.list_pages) + ' were each read from their card on one of DoorDash\'s public list pages of ' + l.cities.length + ' cities, copies of ' + day(l.list_pages_from) + ' to ' + day(l.list_pages_to) + ' (' + ZONE + '). ' + many(l.known_from.searches) + ' more of New York were read from their card on one of six searches saved on 2026-12-08, with the street from their own archived store page' + (l.known_from.store_pages ? ', and ' + many(l.known_from.store_pages) + ' from their own archived store page alone' : '') + '. `' + l.file + '` names for every restaurant the page, the place of the card on it, the store\'s ID and what the card prints, and for every page its address, its address in the Internet Archive, the time of the copy, the time of the download and the SHA-256; the store pages stand in `' + COLLECTION + '`. All ' + many(l.archive.copies) + ' archived copies of the list pages and store pages were fetched on 2026-12-24, one request at a time; ' + many(l.archive.refused) + ' tries that the archive refused as busy were sent again. ' + l.order + ' The restaurants have ' + many(l.names) + ' different names; chains stand there with several addresses.',
    '',
    table(['Field', 'Label', 'From'], l.fields.map(x => ['`' + x.field.split(', ').join('`, `') + '`', x.label, x.why])),
    '',
    '### How many were collected, and how these were chosen',
    '',
    'Every collected restaurant that meets the conditions below is in the App: there is no quota and no choice by hand.',
    '',
    '**The list pages.** Their ' + many(l.collected.cards) + ' cards show ' + many(l.collected.stores) + ' different stores. The second column counts a store under the first condition it fails, so it adds up; the third counts it under every condition it fails.',
    '',
    table(['A store is left out when', 'Stores removed', 'All left-out stores to which it applies'], [...l.conditions.map(x => [x.condition, many(x.stores_removed), many(x.left_out_stores_that_fail_it)]), ['**in the App**', '**' + many(l.known_from.list_pages) + '**', '']]),
    '',
    'A card can say "Farther away", with an amount (+$1.99 to +$5.99) or without one. The App has no fee for distance, so all these stores are left out. ' + l.numbers_unused.length + ' numbers between r-101 and r-2152 are unused.',
    '',
    ...moreOfNewYork(l),
    table(['City', 'List pages', 'Cards', 'Stores on them', 'Listed in the App from them', 'Tax', 'Service fee'], l.cities.map(x => [x.city + ', ' + x.state, String(x.list_pages), many(x.cards), many(x.stores), many(x.listed_in_the_app), x.tax_percent + '%', x.service_fee_percent + '%' + (x.service_fee_published ? '' : ' (the App\'s: no current page of the city)')])),
    '',
    '`' + l.file + '` names ' + l.collected.list_pages + ' pages and this table counts ' + (l.collected.list_pages - 1) + ': the Internet Archive answered the request for Austin\'s Indian page (copy of ' + bare.copy_asked_for + ') with its copy of ' + bare.copy_received + ', which holds no card, so that page stays in the list and is counted nowhere. A store can stand on the pages of two cities, so the column "Stores on them" adds up to more than ' + many(l.collected.stores) + '. The six whole menus and the ' + many(l.known_from.searches + l.known_from.store_pages) + ' restaurants that were added in New York are not counted in this table.',
    '',
    'Collected in all, one line for each record as one source shows it (`' + COLLECTION + '` has the sources and the counts by month):',
    '',
    table(['Kind', ...from.map(s => '`' + s + '`'), 'Together'], kinds.map(kind => [kind, ...from.map(s => of(kind, s) ? many(of(kind, s)) : ''), many(from.reduce((n, s) => n + of(kind, s), 0))])),
    '',
    '### Restaurants for each value of a filter',
    '',
    'Counted over all ' + many(l.restaurants + l.whole_menus) + ' restaurants of the App; every value has at least five.',
    '',
    table(['Filter', 'Values and restaurants'], [...new Set(l.filter_values.map(v => v.filter))].map(name => [name, l.filter_values.filter(v => v.filter === name).map(v => v.value + ' ' + many(v.restaurants)).join(', ')])),
    '',
    'DoorDash gives a number of results with a search, for the address and the moment of that search. The page shows it above the cards once a filter is on; without a filter it stands only in the data that the page carries. None of the list pages has one, so for the other values there is no number of DoorDash to set beside ours.',
    '',
    table(['Search on DoorDash', 'Filter', 'DoorDash', 'Seen (UTC)', 'On its first page: stores, and those whose card prints the word', 'The App\'s own search, New York address', 'Restaurants of the cuisine, New York address', 'Restaurants of the cuisine, all cities'], l.counts_on_doordash.map(x => [x.search, x.filters.join(', ') || 'none', x.printed, x.seen_at.slice(0, 10), x.stores_on_its_first_page ? x.stores_on_its_first_page + ', ' + x.of_them_with_the_word_on_the_card : '', String(x.found_by_the_app_at_the_new_york_address), String(x.of_the_cuisine_at_the_new_york_address), String(x.of_the_cuisine_in_all_cities)])),
    '',
    'The searches with the filter none are the six of 2026-12-08, near an address in New York; those with a filter are captures of 2026-11-30, near other addresses. DoorDash\'s number counts stores that do not print the word at all, as their first pages show. The App\'s own search finds the word in the name, the cuisines, the printed words and the dishes of a restaurant; the cuisine filter counts only restaurants with that cuisine.',
    '',
    '### Real and filled months',
    '',
    'Each listed restaurant was observed once; its hours, and the street of one from the searches, come from a second page. What the first page gives is real in the month of that page and filled in every other month: carried back before it, carried on after it. ' + series(Object.entries(l.real_by_month.copies).map(([month, n]) => month + ' has ' + many(n))) + ' of the ' + many(l.restaurants) + ' as real and the rest as filled; in the other months all are filled. The reference clock lies before the copies of ' + l.after_the_reference_clock + ' of them: a seed at that clock shows these as they were seen later, like the six whole menus, whose pages are of ' + '2026-12-08' + '.',
    '',
    '### The prices of the dishes',
    '',
    '**On the list pages.** ' + p.public_sentence + ' The list page draws the price under the dish: all ' + many(p.dishes_on_all_cards) + ' dishes of the list pages were checked for that. Why the two differ no page says.',
    '',
    table(['Price on the card divided by the price on the store page', 'All', 'The page asks for a choice', 'No choice'], [
      ['dishes', ...columns.map(x => String(x.dishes))], ['median', ...columns.map(x => String(x.median))], ['middle 80%', ...columns.map(x => x.tenth + ' to ' + x.ninetieth)], ['smallest and largest', ...columns.map(x => x.least + ' and ' + x.most)],
      ['equal to the cent', ...columns.map(x => x.equal_percent + '%')], ['within 5%', ...columns.map(x => x.within_5_percent + '%')], ['within 10%', ...columns.map(x => x.within_10_percent + '%')], ['the card is lower', ...columns.map(x => x.card_lower_percent + '%')], ['the card is higher', ...columns.map(x => x.card_higher_percent + '%')],
    ]),
    '',
    ...menuPrices(l),
    '## Charges and tax by city',
    '',
    'The table of the cities above gives the two rates of each city. `' + CHARGES + '` holds the rule for every charge, the words the pages print, and the address, the date and the SHA-256 of every page behind the rates: the store pages of ten more cities for the service fee, and the pages of state and city revenue offices for the tax. For Philadelphia and Denver no store page of that time was found, and the App takes the 15% that every page outside New York prints.',
    '',
  ];
}

function renderShare(share) {
  const cell = x => x.observed + ' + ' + x.inferred + ' / ' + x.assumed + ' / ' + x.total;
  const of = (n, total) => n + ' of ' + total + ' (' + percent(n, total) + ')';
  const w = share.window;
  return [
    '## Real share by record kind and month',
    '',
    'The tables of this section count the six restaurants with a whole menu, whose values change over the window. The listed restaurants have one observation each and are counted under "Real and filled months" above.',
    '',
    '### What the App shows, as real, filled and synthetic',
    '',
    share.shown.rule,
    '',
    table(['Kind', 'Real in ' + share.shown.collection_month, 'Real before it', 'Real or filled before it', 'Against ' + share.shown.target_percent + '%'],
      share.shown.by_kind.map(k => [k.label, of(k.collection_month.real, k.collection_month.total), of(k.earlier_months.real, k.earlier_months.total), of(k.earlier_months.real + k.earlier_months.filled, k.earlier_months.total),
        k.collection_month_below && k.earlier_months_below ? 'below in both' : k.collection_month_below ? 'below in ' + share.shown.collection_month : k.earlier_months_below ? 'below before ' + share.shown.collection_month : 'above'])),
    '',
    'Below the default:',
    '',
    share.shown.by_kind.filter(k => k.why).map(k => '- **' + k.label + '**, ' + [k.collection_month_below ? 'in ' + share.shown.collection_month : '', k.earlier_months_below ? 'before it' : ''].filter(Boolean).join(' and ') + ': ' + k.why).join('\n'),
    '',
    'By month, each cell is real / filled / derived or synthetic:',
    '',
    table(['Month', ...share.shown.by_kind.map(k => k.label)], share.shown.monthly.map(m => [m.month, ...share.shown.by_kind.map(k => m[k.key].real + ' / ' + m[k.key].filled + ' / ' + (m[k.key].derived + m[k.key].synthetic))])),
    '',
    share.shown.relation,
    '',
    '### Every catalogue record, by the change-date rule',
    '',
    share.reference + ' ' + share.rule + ' ' + share.representation,
    '',
    '**Headline.** Over the 24 months of the window, of ' + w.catalog_values.total + ' counted catalog values ' + w.catalog_values.observed + ' (' + percent(w.catalog_values.observed, w.catalog_values.total) + ') are **observed**: a store page or archived copy of that very month shows the value. A further ' + w.catalog_values.inferred + ' (' + percent(w.catalog_values.inferred, w.catalog_values.total) + ') are **inferred**, carried into their month by the change-date rule from an observation of another month, and are not observations of their own month. Together, ' + w.catalog_values.observed_or_inferred + ' of ' + w.catalog_values.total + ' (' + percent(w.catalog_values.observed_or_inferred, w.catalog_values.total) + ') are observed or inferred; a further ' + w.catalog_values.assumed + ' (' + percent(w.catalog_values.assumed, w.catalog_values.total) + ') are assumed, carried back before a restaurant\'s first observation. A further ' + w.catalog_values.derived + ' are derived: unit prices that a page shows only as a two-for offer and prices seen only with Pickup chosen, counted as neither observed nor inferred. The ' + w.orders.total + ' orders, ' + w.order_lines.total + ' lines, ' + w.refunds.total + ' refunds, ' + w.ratings.total + ' ratings, ' + w.line_reports.total + ' reports and ' + w.notices.total + ' notices of the window are synthetic in every month and are in none of these figures.',
    '',
    'Each cell is observed + inferred / assumed / total. Anything that is none of the three is synthetic or derived: the service-fee rate of a month an archived copy shows at the other rate and an hour or description a copy shows differently among them ("differs, not counted"), and the ' + w.prices.derived + ' dish-months whose price is derived: from a two-for offer (' + share.derived_prices + '), or seen only with Pickup chosen (' + share.derived_pickup_only + ' dish-months).',
    '',
    table(['Month', ...share.kinds.map(k => k.label), 'Observed or inferred', 'Observed only', 'Assumed'],
      share.monthly.map(m => [m.month, ...share.kinds.map(k => cell(m[k.key])), percent(m.catalog_values.observed_or_inferred, m.catalog_values.total), percent(m.catalog_values.observed, m.catalog_values.total), percent(m.catalog_values.assumed, m.catalog_values.total)])),
    '',
    'Over the window, by kind: ' + share.kinds.map(k => k.label + ' ' + w[k.key].observed + ' observed + ' + w[k.key].inferred + ' inferred = ' + w[k.key].observed_or_inferred + ' of ' + w[k.key].total + (w[k.key].derived ? ' (' + w[k.key].derived + ' derived)' : '')).join('; ') + '. All catalog kinds: ' + w.catalog_values.observed + ' observed + ' + w.catalog_values.inferred + ' inferred = ' + w.catalog_values.observed_or_inferred + ' of ' + w.catalog_values.total + ' — observed only ' + percent(w.catalog_values.observed, w.catalog_values.total) + ', observed or inferred ' + percent(w.catalog_values.observed_or_inferred, w.catalog_values.total) + '.',
    '',
  ];
}

const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map(r => '| ' + r.join(' | ') + ' |')].join('\n');
function render(report) {
  const k = Object.fromEntries(report.record_kinds.map(x => [x.kind, x]));
  const lines = [
    '# Plateway delivery dataset: coverage',
    '',
    report.scope,
    '',
    '- Dataset: `' + report.dataset_id + '`; window ' + report.window.from + ' to ' + report.window.to + ' inclusive; time zone `' + report.time_zone + '`; reference clock (the fixture clock) `' + report.reference_clock + '`.',
    '- Reproduce: ' + report.reproduce.map(c => '`' + c + '`').join(', then ') + ' from `apps/plateway`. This file and `COVERAGE.json` are written by `dataset/coverage.cjs`.',
    '- Counting: ' + report.counting,
    '- Default seed and delivery dataset: `fixtures/minimal.json` and this dataset share the account and the catalog (equal at the fixture clock, checked by `tests/t26-dataset.test.cjs`) but have independent order histories. The fixture serves the business tests, the examples and the proposal\'s example events; the dataset serves evaluation, and Tasks select their history from it with `dataset/as-of.cjs`. The IDs overlap but name different orders: the fixture\'s `o-1` … `o-12` (and its `ol-`, `rf-` and `n-` IDs) are not the dataset\'s, and the proposal\'s example events name fixture IDs.',
    '',
    '## Sources',
    '',
    table(['File', 'Role', 'Kind', 'Bytes', 'SHA-256'], report.sources.map(s => ['`' + s.file + '`', s.role, s.kind, String(s.bytes), '`' + s.sha256 + '`'])),
    '',
    KIND_NOTE(new Set(report.catalog.earlier_observations.copies.map(c => c.restaurant_id)).size),
    '',
    'Method: ' + report.method.map(m => '`' + m.file + '` (`' + m.sha256.slice(0, 16) + '…`)').join(', ') + '; full hashes in `COVERAGE.json`.',
    '',
    '## Record kinds, IDs and date fields',
    '',
    table(['Kind', 'Source', 'Records at', 'Stable ID', 'Date field', 'Records', 'Distinct dates', 'Earliest', 'Latest'], report.record_kinds.map(x => [x.kind, '`' + x.source + '`', '`' + x.path + '`', '`' + x.id + '`', x.date_field, String(x.records), String(x.distinct_dates), x.earliest, x.latest])),
    '',
    'Excluded from date counts:',
    '',
    ...report.exclusions.map(e => '- ' + e.records + ' (' + e.count + '): ' + e.reason),
    '- Invalid dates: ' + report.invalid_dates + '; records outside the window: ' + report.outside_window + '.',
    '',
    '## Totals',
    '',
    '- Dated records in `' + FILES.full + '`: ' + report.totals.records + ' (' + ['order', 'order_line', 'refund', 'rating', 'line_report', 'notice'].map(x => k[x].records + ' ' + x.replace('_', ' ') + 's').join(', ') + '). App records (`plugin.records`: restaurants, dishes and orders): ' + report.totals.app_records + '.',
    '- Replay steps in `' + FILES.replay + '`: ' + report.totals.replay_steps + '.',
    '- Coverage figure: **' + report.distinct_dates.coverage + '** distinct dates. ' + report.distinct_dates.coverage_basis + ' ' + report.distinct_dates.coverage_note + ' Per source: ' + Object.entries(report.distinct_dates.by_source).map(([f, n]) => '`' + f + '` ' + n).join(', ') + '; global deduplicated count over both sources: ' + report.distinct_dates.global + '.',
    '- Earliest date ' + report.earliest + ', latest date ' + report.latest + '. Months without orders: ' + (report.months_without_orders.length ? report.months_without_orders.join(', ') : 'none') + '.',
    '',
    '## Real and synthetic',
    '',
    '- Real ' + report.provenance.real + ', synthetic ' + report.provenance.synthetic + ', mixed ' + report.provenance.mixed + '. ' + report.provenance.note,
    '',
    table(['Partition', 'From', 'To', 'Records', 'Replay steps'], report.partitions.map(p => [p.partition, p.from, p.to, String(p.records), String(p.replay_steps)])),
    '',
    ...renderCatalog(report),
    ...renderListed(report.listed_restaurants),
    '## Changed work',
    '',
    report.changed_work,
    '',
    ...renderShare(report.real_share),
    '## Monthly coverage',
    '',
    table(['Month', 'Orders', 'Lines', 'Refunds', 'Ratings', 'Reports', 'Notices', 'Records', 'Replay steps', 'Distinct dates (records)', 'Distinct dates (with replay log)', 'After reference clock', 'Real', 'Synthetic'],
      report.monthly.map(m => [m.month, m.orders, m.order_lines, m.refunds, m.ratings, m.line_reports, m.notices, m.records, m.replay_steps, m.distinct_dates, m.distinct_dates_with_replay_log, m.records_after_reference_clock, m.real, m.synthetic].map(String))),
    '',
    'Per-date counts are in `COVERAGE.json` (`dates`).',
    '',
    '## Gaps',
    '',
    ...report.gaps.map(g => g.kind === 'real_data_anchor' ? '- Real-data anchor (' + g.period + '; ' + g.status + '): ' + g.reason : g.kind === 'mail_history' ? '- No Mail history (' + g.status + '): ' + g.reason : g.kind === 'seasonal_dishes' ? '- Seasonal dishes (' + g.status + '): ' + g.reason : g.kind === 'whole_menus' ? '- Whole menus (' + g.status + '): ' + g.reason : '- ' + g.from + ' to ' + g.to + ' (' + g.days + ' days without any App record): ' + g.reason),
    '',
    '## Representative records',
    '',
    table(['Example', 'Order', 'Placed', 'Restaurant', 'Address', 'Mode', 'Status', 'Lines', 'Total', 'Refunds', 'Rating'], report.representative.map(r => [r.example, r.id, r.placed_at, r.restaurant, r.address_id, r.mode, r.status + (r.cancellation ? ' (' + r.cancellation + ')' : ''), r.lines.join('; '), money(r.total_cents), r.refunds.join('; ') || '—', r.rating || '—'])),
    '',
    'Timelines and notices of these orders are in `COVERAGE.json` (`representative`).',
    '',
  ];
  if (report.loading) {
    const l = report.loading, last = l.instants[l.instants.length - 1];
    lines.push('## Loading and query demonstration', '', l.interface, '',
      table(['As of', 'Seed ID', 'env.load_seed', 'Agent clock', 'Steps applied / withheld', 'Orders selected / listed', 'Same IDs', 'Latest listed order', 'Listed from the as-of instant'],
        l.instants.map(x => [x.as_of, '`' + x.seed_id + '`', x.load.status + ', ' + x.load.loaded_objects + ' objects, bundle `' + x.load.bundle_dataset_id + '`, automated checks ' + x.load.automated_checks, x.account_now,
          x.steps_applied + ' / ' + x.steps_withheld, x.orders_in_selection + ' / ' + x.orders_listed, x.listed_ids_match_selection ? 'yes' : 'no', x.latest_listed_placed_at || '—', String(x.orders_listed_from_as_of)])),
      '',
      table(['As of', 'Lines', 'Refunds', 'Ratings', 'Reports', 'Notices', 'Monthly read-back equals the selection', 'Timers committed', 'Open orders (same as Core reads)', 'Cart lines', 'mi-13 price', 'Staged events', 'First staged event applied'],
        l.instants.map(x => [x.as_of, x.read_back.order_lines, x.read_back.refunds, x.read_back.ratings, x.read_back.line_reports, x.read_back.notices, x.monthly_read_back_matches_selection ? 'yes' : 'no', x.timers_committed, (x.open_orders.join(', ') || 'none') + (x.open_orders_match_core ? ' (yes)' : ' (no)'), x.cart_lines, money(x.menu_item_mi_13_price_cents), x.staged_events_available,
          x.first_staged_event ? x.first_staged_event.operation + ' at ' + x.first_staged_event.at + ': ' + x.first_staged_event.status + '; then ' + x.first_staged_event.target_after : '—'].map(String))),
      '', 'Lines, refunds, ratings and reports are read back with plateway.orders.get, notices with env.snapshot. The first row cuts one millisecond after an acceptance limit passed with no later step yet: the selection commits that timer, as the App\'s next write would, so its order is cancelled in the seed and in Core\'s reads alike and is not an open order. At ' + last.as_of + ' the whole window is loaded; its monthly read-back (`loading.instants[].monthly_read_back` in `COVERAGE.json`) equals the monthly table above, which `dataset/coverage.cjs` checks.', '');
  }
  return lines.join('\n');
}

async function report({ runtimeDir, files = lib.load() } = {}) {
  const out = compute(files);
  out.loading = await demonstrate(runtimeDir, files);
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  const option = (name, fallback) => { const i = argv.lastIndexOf(name); return i >= 0 ? argv[i + 1] : fallback; };
  const runtimeDir = path.resolve(option('--runtime', process.env.PALE_RUNTIME_ROOT || path.join(lib.ROOT, '..', '..', 'runtime')));
  const out = await report({ runtimeDir });
  const end = out.loading.instants[out.loading.instants.length - 1];
  const fresh = { [OUT.json]: lib.pretty(out), [OUT.md]: render(out) };
  const monthlyOk = out.monthly.every(m => Object.keys(end.monthly_read_back[m.month]).every(key => end.monthly_read_back[m.month][key] === m[key]));
  if (!monthlyOk) throw Error('The monthly counts read back through MCP differ from the computed coverage.');
  if (argv.includes('--check')) {
    const differs = Object.keys(fresh).filter(rel => !fs.existsSync(lib.file(rel)) || fs.readFileSync(lib.file(rel), 'utf8') !== fresh[rel]);
    console.log(differs.length ? 'coverage report differs: ' + differs.join(', ') : 'coverage report is up to date: ' + out.totals.records + ' records, ' + out.distinct_dates.coverage + ' distinct dates (' + out.distinct_dates.global + ' with the replay log), ' + out.earliest + ' to ' + out.latest);
    process.exitCode = differs.length ? 1 : 0;
    return;
  }
  for (const [rel, text] of Object.entries(fresh)) fs.writeFileSync(lib.file(rel), text);
  console.log(JSON.stringify({ records: out.totals.records, replay_steps: out.totals.replay_steps, distinct_dates: out.distinct_dates.coverage, with_replay_log: out.distinct_dates.global, earliest: out.earliest, latest: out.latest }));
}

if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
module.exports = { compute, render, monthlyOf, observedCatalog, OUT, INSTANTS, instantsOf, KINDS, MENUS, SYNTHETIC_RESTAURANT_FIELDS, SYNTHETIC_DISH_FIELDS, REAL_DISH_FIELDS };
