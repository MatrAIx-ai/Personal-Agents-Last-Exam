'use strict';
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const { ms } = require('../src/time.cjs');
const lib = require('./lib.cjs');
const { AWAY, NO_DELIVERY, PRICE_CHANGES, SYNTHETIC_PRICE_CHANGES, OBSERVED_PRICE_CHANGES, SYNTHETIC_AVAILABILITY, OBSERVED, OBSERVED_LISTING, OBSERVED_HOURS, OBSERVED_RATINGS, OBSERVED_DESCRIPTIONS } = require('./generate.cjs');
const catalogue = require('../dev/catalogue.cjs');
const { governing, priceClass, priceStanding, unpriced, DERIVED, STANDINGS } = require('./observed.cjs');
const { asOf } = require('./as-of.cjs');
const FLIPS = () => OBSERVED.flips;
const { SERVICE_PERCENT, SERVICE_PERCENT_BEFORE, SERVICE_PERCENT_FROM, servicePercent } = require('../src/pricing.cjs');
const { ZONE, FIRST, LAST, START, END, REFERENCE, FILES } = lib;

const OUT = { json: 'dataset/COVERAGE.json', md: 'dataset/COVERAGE.md' };
const MENUS = 'dataset/menus.json';
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const METHOD = ['dev/catalogue.cjs', 'dataset/lib.cjs', 'dataset/feedback.cjs', 'dataset/observed.cjs', 'dataset/generate.cjs', 'dataset/as-of.cjs', 'dataset/coverage.cjs'];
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
  [FILES.base]: 'Seed at the window start ' + START + ': the account, addresses, cards, zones, restaurants and the menu as the earliest observation of each restaurant shows it (prices and the dish set observed on archived store pages for ' + COUNT[n].toLowerCase() + ' restaurants, carried back from ' + '2026-12-08' + ' for the other ' + COUNT[6 - n].toLowerCase() + '; see "Catalog"); no orders.',
  [FILES.replay]: 'Every committed step in time order: the account holder\'s tool calls and Infra events, each with its time.',
  [FILES.full]: 'Seed at ' + END + ', the state after every step: all records of the window.',
});
const KINDS_OF_FILE = {
  [FILES.base]: 'mixed',
  [FILES.replay]: 'synthetic',
  [FILES.full]: 'mixed',
};
const KIND_NOTE = n => '`' + FILES.base + '` and `' + FILES.full + '` are mixed, not synthetic: both hold the observed catalogue (sections, names, descriptions with their text rewritten, prices, and for ' + COUNT[n].toLowerCase() + ' restaurants the dish set over time) beside synthetic account and order records. `' + FILES.replay + '` holds only steps the App wrote during the replay, so it is synthetic throughout, although the menu_item.price_changed, menu_item.listing_changed, menu_item.description_changed, menu_item.section_changed, menu_item.renamed, restaurant.hours_changed and restaurant.rating_changed steps among them carry observed values.';
const plural = kind => kind + 's';
const money = c => '$' + (c / 100).toFixed(2);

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

const SYNTHETIC_RESTAURANT_FIELDS = [
  ['name', 'invented; it replaces the store\'s name (the anonymisation)'],
  ['cuisines', 'the App\'s tags, each borne out by the observed menu'],
  ['delivery_fee_cents', 'no standard fee can be read from the saved sessions, as the next sentences say'],
  ['prep_minutes', 'the pages show a delivery estimate for the address, not a preparation time'],
  ['zones', 'the App\'s delivery zones and estimates'],
  ['status', 'the App\'s state; scenarios pause a restaurant'],
];
const WITH_COPY = menus => new Set((menus.earlier || []).map(e => e.restaurant_id)).size;
const COUNT = ['none', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const SYNTHETIC_DISH_FIELDS = ['id', 'allergens', 'option_groups'];
const REAL_DISH_FIELDS = ['section', 'name', 'description', 'price_cents', 'listed'];
const MIXED_DISH_FIELDS = ['available'];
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
  const g = catalogue.priceGroups(menus), steps = SYNTHETIC_PRICE_CHANGES.length, changed = new Set(SYNTHETIC_PRICE_CHANGES.map(([, id]) => id)).size;
  return 'Not every price is one the governing page prints. Four kinds are not: the ' + (g.free + g.not_shown) + ' dishes a page shows without a price, which hold 0 cents; the ' + g.derived + ' dishes a page prices only in a two-for offer, from which the single price is derived; the ' + g.pickup + ' prices that only a page with Pickup chosen shows, which count as derived too; and the ' + steps + ' synthetic price changes of ' + changed + ' dishes, which hold a price away from the page before 2026-12-08 and, for ' + [...new Set(SYNTHETIC_PRICE_CHANGES.filter(([date]) => date > menus.represented_date).map(([, id]) => id))].join(' and ') + ', after it. The prices these dishes hold away from the page are invented; before a restaurant\'s first page every other price is carried back from that page. dataset/as-of.cjs names every price of the four kinds that stands at the instant asked, under "catalog_exceptions", and the sentence on the App\'s pages says the same.';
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
const SOURCES = () => 'Every saved page is cited by an opaque reference of its own: src-<restaurant><the date it represents>, listed in dataset/menus.json under "sources" with the date it was collected, the date it represents, the SHA-256 a reviewer can check the raw page against and which method read it. No file of this package holds the address of a source page, so nothing here pairs an App restaurant (Basil Row, Lantern Noodle House, Olive & Ember, Masa Verde, Hearth & Crumb, Saffron Lane) with a real business, and no dish name, section or description keeps a restaurant or brand name; the only page addresses in the package are the ones the reference captures under evidence/ cite, and those are pages of other stores. The exact page addresses are kept with the raw pages outside the repository and can be given to reviewers on request (docs/submission-evidence.md, line 35). What was taken out is the names, the addresses and the links. The menus themselves stay, so somebody who compares one with the real pages can still recognise its store. Two words in section names of r-6 that could be read as business names were checked: they are the store\'s own words for its own sections and stand in no name of a collected store, so they stay.';

function observedCatalog(files) {
  const menus = JSON.parse(fs.readFileSync(lib.file(MENUS), 'utf8'));
  const seed = lib.read('fixtures/minimal.json');
  const gone = OBSERVED.withdrawn;
  const restaurants = menus.restaurants.map(seen => {
    const r = seed.restaurants.find(x => x.id === seen.restaurant_id);
    const theirs = menus.dishes.filter(d => d.restaurant_id === r.id);
    const own = seed.dishes.filter(d => d.restaurant_id === r.id), mine = own.slice(0, theirs.length);
    const differs = theirs.map((d, i) => mine[i] && mine[i].name === d.name && mine[i].section === d.section && mine[i].price_cents === d.price_cents && mine[i].description === (d.description || catalogue.PLACEHOLDER) ? null : d.name).filter(Boolean);
    if (own.length !== theirs.length + gone.filter(d => d.restaurant_id === r.id).length || differs.length) throw Error(r.id + ': the fixture menu differs from ' + MENUS + ': ' + (differs.slice(0, 3).join(', ') || own.length + ' dishes, observed ' + theirs.length));
    const rating = JSON.stringify(r.rating) === JSON.stringify(seen.rating) ? 'real' : null;
    if (!rating) throw Error(r.id + ': the fixture rating differs from the observed rating');
    const changed = DAYS.filter(day => JSON.stringify(r.hours[day]) !== JSON.stringify(seen.order_hours[day]));
    const hours = changed.length ? 'mixed' : 'real';
    const real = ['menu', ...(rating === 'real' ? ['rating'] : []), ...(hours === 'real' ? ['hours'] : [])];
    const notes = {};
    for (const d of theirs) for (const n of d.notes) notes[n] = (notes[n] || 0) + 1;
    return {
      restaurant_id: r.id, name: r.name, source_id: seen.source_id, collected_at: seen.collected_at, represented_date: menus.represented_date,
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
    const moves = OBSERVED_PRICE_CHANGES.filter(([at, id]) => ownerOf(id) === e.restaurant_id && at === rule);
    const derived = moves.filter(([, , , , kind]) => kind === 'derived').length;
    return {
      restaurant_id: e.restaurant_id, name: r.name, source_id: e.source_id, represented_date: e.represented_date, retrieved_on: e.retrieved_on, sha256: e.sha256,
      dishes: e.dishes, sections: e.sections, dropped: Object.entries(e.dropped_sections).map(([name, n]) => name + ' (' + n + ' repeats)'),
      december_dishes_listed: e.december_dishes_listed, december_dishes_same_price: e.december_dishes_same_price, december_dishes_other_price: e.december_dishes_other_price,
      december_dishes_not_listed: e.december_dishes_not_listed, dishes_not_on_the_december_menu: e.dishes_not_on_the_december_menu,
      price_changes: moves.length, price_rises: moves.filter(([, , a, b]) => b > a).length, price_falls: moves.filter(([, , a, b]) => b < a).length, price_changes_derived: derived, next_observation: next, change_date: rule,
      dishes_withdrawn_at_the_change_date: FLIPS().filter(([at, id, on]) => !on && at === rule && ownerOf(id) === e.restaurant_id).length,
      dishes_added_at_the_change_date: FLIPS().filter(([at, id, on]) => on && at === rule && ownerOf(id) === e.restaurant_id).length,
      december_dishes_other_description: e.rows.filter(row => row.december.length && (row.description || catalogue.PLACEHOLDER) !== (menus.dishes[row.december[0]].description || catalogue.PLACEHOLDER)).length,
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
      const rest = OBSERVED_PRICE_CHANGES.filter(([at]) => !dated.has(at));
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
    sources: SOURCES(),
    dishes: {
      records: seed.dishes.length, mixed: seed.dishes.length, december_dishes: menus.dishes.length, withdrawn: gone.length, real_fields: REAL_DISH_FIELDS, mixed_fields: MIXED_DISH_FIELDS, synthetic_fields: SYNTHETIC_DISH_FIELDS,
      available_note: 'listed follows the archived copies for the ' + COUNT[WITH_COPY(menus)].toLowerCase() + ' restaurants that have them, through menu_item.listing_changed, and is carried back from ' + menus.represented_date + ' for the other ' + COUNT[menus.restaurants.length - WITH_COPY(menus)].toLowerCase() + '; available, the sold-out mark, is synthetic throughout, because no page or copy marks any dish sold out. It carries the ' + SYNTHETIC_AVAILABILITY.length + ' scenario steps, the one dish a scenario starts sold out, and the dishes whose page or copy shows no price and does not call them free; those can\'t be ordered, and the App\'s pages say "Price unavailable" for them, not that they are sold out.',
      choices_not_offered: choicesNotOffered(seed),
      placeholder_descriptions: seed.dishes.filter(d => d.description === catalogue.PLACEHOLDER).length,
      placeholder_descriptions_december: seed.dishes.slice(0, menus.dishes.length).filter(d => d.description === catalogue.PLACEHOLDER).length,
      placeholder: catalogue.PLACEHOLDER,
      regular_dishes: Object.keys(catalogue.REGULARS).length,
      note: 'Each dish is a mixed record: its section, name, price and place on the menu are the observed ones (with names replaced, and with the exceptions for prices below), and its description holds the facts the page gives, in this package\'s own words (text rewritten); its ID, sold-out mark, allergen declarations and option groups are synthetic. The declarations are read off every name and description the dish carries in the window (dev/catalogue.cjs) and use the nine allergens of schemas/seed.schema.json; that list has crustacean shellfish but no molluscs, so a dish of squid, clam, conch, oyster or scallop alone declares neither. ' + PRICE_EXCEPTIONS(menus) + ' A dish whose page showed no description carries the synthetic text "' + catalogue.PLACEHOLDER + '" in the data and the tools; the App\'s pages show nothing in its place. ' + menus.dishes.length + ' records come from the ' + menus.represented_date + ' pages and ' + gone.length + ' from the archived copies alone, listed under "Dishes withdrawn before ' + menus.represented_date + '". The synthetic order history and the dataset order only the ' + Object.keys(catalogue.REGULARS).length + ' dishes that carry the scenario roles, and only on dates when the governing observation lists them; ' + seed.dishes.filter(d => d.option_groups.length).length + ' of them, and no other dish, have option groups. These groups are synthetic: the product shows options in its dish window, but the saved store pages do not hold them, so a description can mention a choice that the App does not offer, as those of ' + choicesNotOffered(seed) + ' dishes without option groups do (a protein, a noodle, a size).',
    },
    earlier_prices: {
      changes: PRICE_CHANGES.length, observed_changes: OBSERVED_PRICE_CHANGES.filter(([, , , , kind]) => kind === 'observed').length, derived_changes: DERIVED_PRICE_CHANGES().length, synthetic_changes: SYNTHETIC_PRICE_CHANGES.length,
      before_observation: PRICE_CHANGES.filter(([date]) => date < menus.represented_date).length, after_observation: PRICE_CHANGES.filter(([date]) => date > menus.represented_date).length,
      dishes_priced_differently_at_window_start: earlier.length,
      derived: DERIVED_PRICE_CHANGES().map(([date, id, before, after]) => ({ date, item_id: id, restaurant_id: ownerOf(id), before_cents: before, after_cents: after })),
      synthetic: SYNTHETIC_PRICE_CHANGES.map(([date, id, before, after]) => ({ date, item_id: id, restaurant_id: ownerOf(id), before_cents: before, after_cents: after })),
      note: 'For ' + [...withEarlier].sort().join(', ') + ' the earlier prices come from the archived copies: each copy gives the price of the dishes it lists from its own date, and the ' + OBSERVED_PRICE_CHANGES.length + ' changes between observations are the differences between two neighbouring observations of the same dish, dated by the change-date rule. ' + OBSERVED_PRICE_CHANGES.filter(([, , , , kind]) => kind === 'observed').length + ' of them are observed, because both observations print the price, and ' + DERIVED_PRICE_CHANGES().length + ' are derived, because one of the two shows the dish only in a two-for offer and the App holds the single price that offer implies. The date itself is inferred, not observed: no source says on which day the price moved. Before a restaurant\'s first observation its first observed price is carried back and is assumed, not observed. For the other ' + (menus.restaurants.length - withEarlier.size) + ' restaurants ' + NO_COPY + ' Their prices in ' + FILES.base + ' before ' + menus.represented_date + ' and their ' + SYNTHETIC_PRICE_CHANGES.length + ' menu_item.price_changed steps are synthetic, derived from the observed price and listed under "synthetic"; the last synthetic change before ' + menus.represented_date + ' ends at the observed price, and the two later ones come after it.',
    },
    people: 'The account holder, addresses, cards, orders, couriers and every person are synthetic (anonymised); the pages\' reviews were not read.',
  };
}

const DERIVED_PRICE_CHANGES = () => OBSERVED_PRICE_CHANGES.filter(([, , , , kind]) => kind === 'derived');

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
    rows.push({ item_id: dish.id, restaurant_id: d.restaurant_id, section: d.section, name: d.name, shown_on: line.map(o => o.date), listed: december, available: dish.available,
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

const PRICE_WITH_PLUS = 'price: shown with a plus';
function pricesWithAPlus(seed, menus) {
  const plus = d => d.notes.some(n => n.startsWith(PRICE_WITH_PLUS));
  const dishes = menus.dishes.flatMap((d, i) => plus(d) ? [{ item_id: seed.dishes[i].id, restaurant_id: d.restaurant_id, section: d.section, name: d.name, price_cents: d.price_cents }] : []);
  return { count: dishes.length, rows_on_the_copies: menus.earlier.reduce((sum, e) => sum + e.rows.filter(plus).length, 0), dishes,
    note: 'The ' + menus.represented_date + ' pages print the price of these dishes with a plus: it is the price before options. The App has no such option for them and charges that price, so the amount is the page\'s and the missing plus is the App\'s simplification. It counts as real, because the page prints it.' };
}

const ASKS_TO_CHOOSE = /\b(?:your (?:choice|pick)|choice of|the choice|choose|pick|select)\b/i;
const choicesNotOffered = seed => seed.dishes.filter(d => !d.option_groups.length && ASKS_TO_CHOOSE.test(d.description)).length;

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
    if (!by.has(key)) by.set(key, { restaurant_id: ownerOf(id), date, dishes: 0, to_the_placeholder: 0 });
    by.get(key).dishes += 1;
    if (now === catalogue.PLACEHOLDER) by.get(key).to_the_placeholder += 1;
  }
  const rows = [...by.values()].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.restaurant_id < b.restaurant_id ? -1 : 1);
  return {
    events: OBSERVED_DESCRIPTIONS.length, to_the_placeholder: OBSERVED_DESCRIPTIONS.filter(([, , , now]) => now === catalogue.PLACEHOLDER).length, rows,
    note: 'Each dish holds the description of the observation governing the instant, and a menu_item.description_changed step moves it at the change date between two observations that show it differently. Where a dish is missing from the observations in between, the two that count are the neighbouring ones that list it, and the change date is the one between those two: the description can therefore move while the dish is off the menu, where no page of the App shows it. The section and the name of a dish follow the same rule. A dish a copy lists without any description holds the synthetic placeholder "' + catalogue.PLACEHOLDER + '" for the months that copy governs, which counts as synthetic, not observed.',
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
};

function deliveryFeeWords(nameOf) {
  const d = DELIVERY_FEE_RECORD, offer = '“' + d.first_order_offer.text + '”', zero = '“' + d.zero_fee.text + '”';
  const six = list => Object.keys(list).length === 6 && Object.values(list).every(one => one === 'first_order_offer');
  if (!six(d.store_pages) || !six(d.search_list_cards) || !Object.values(d.home_feed_cards).every(one => one === 'zero_fee') || d.other_fees_on_a_card !== 0) throw Error('The delivery-fee record no longer says what its sentence says.');
  return {
    sentence: 'The delivery fee is synthetic: signed out, the page of each of the six stores and its cards in the search lists read ' + offer + '; the home-feed cards of ' + Object.keys(d.home_feed_cards).map(nameOf).join(' and ') + ' read ' + zero + ' without naming an offer, against those stores\' own pages; and no store is shown with a fee other than $0, so a standard fee can\'t be read from the saved sessions.',
    search: 'What was searched for one, in the saved traffic of the two signed-out sessions of ' + d.session_date + ' that the six store pages were read from: the fee line in the header of each store page, every store card that carries a delivery-fee text, and the logging record of each card, which repeats the text with its amount. The sessions hold ' + d.cards.toLocaleString('en-US') + ' store cards of ' + d.stores_with_a_fee_on_a_card + ' different stores, and each of these stores has a card with such a text: ' + d.first_order_offer.stores + ' stores the first-order offer and ' + d.zero_fee.stores + ' stores ' + zero + ' with no word of an offer, ' + d.both_texts + ' of them both, on different cards. The amount logged with every card is 0. The only other fee text on a page is the title of a row of the home page, “' + d.row_title + '”, a heading and not a store\'s fee. The amounts $0.99, $1.99 and $2.99 occur only in an example feed, with dates of February 2024, inside one script file of the website that both sessions loaded, and belong to no card. The sessions don\'t say which of the two texts, the one with an offer or the one without, is a store\'s standard fee, so `delivery_fee_cents` stays synthetic and the real-share table counts no delivery fee as real in any month.',
  };
}

function feesOf(restaurants, copies, representedDate) {
  const pct = text => ((text || '').match(/^(\d+)%/) || [])[1];
  const printing = copies.filter(c => c.service_fee_shown), silent = copies.filter(c => !c.service_fee_shown);
  const without = silent.length ? ' (' + silent.map(c => c.restaurant_id + '\'s of ' + c.represented_date).join(' and ') + ' print' + (silent.length === 1 ? 's' : '') + ' no rate)' : '';
  const group = list => [...new Set(list.map(x => pct(x.service_fee_shown)))].join(' and ');
  const dates = copies.map(c => c.represented_date).sort();
  const words = deliveryFeeWords(id => restaurants.find(one => one.restaurant_id === id).name);
  return {
    delivery_fee: words.sentence + ' The header of every archived copy reads “' + [...new Set(copies.map(r => r.delivery_fee_shown))].join('”, “') + '” as well. ' + words.search,
    delivery_fee_sentence: words.sentence,
    delivery_fee_record: DELIVERY_FEE_RECORD,
    service_fee_rule: group(printing) + '% of the subtotal for most restaurant orders on ' + (silent.length ? printing.length + ' of the ' + copies.length : 'all ' + copies.length) + ' archived copies' + without + ', of ' + new Set(dates).size + ' dates from ' + dates[0] + ' to ' + dates[dates.length - 1] + ', and ' + group(restaurants) + '% on ' + representedDate + '; the page says a flat minimum applies on small orders and a flat maximum on large ones, and publishes neither amount, nor the amount of the small-order fee.',
    service_fee_app: 'The App charges the rate the governing observation publishes: ' + SERVICE_PERCENT_BEFORE + '% of the subtotal up to ' + SERVICE_PERCENT_FROM.slice(0, 10) + ' and ' + SERVICE_PERCENT + '% from that day (src/pricing.cjs, SERVICE_PERCENT_BEFORE, SERVICE_PERCENT and SERVICE_PERCENT_FROM). The ' + printing.length + ' archived copies that print a rate all publish ' + group(printing) + '%' + without + ' and the ' + representedDate + ' pages publish ' + group(restaurants) + '%, so the rate changes once, on the day the change-date rule puts between the last copy (' + dates[dates.length - 1] + ') and the pages, at 06:00. Every order of the window is charged the rate the App holds on its own day. The share tables count the rate store by store, and not as real or filled where the store\'s governing page shows the other rate. The approved plan fixes a simulated 12% (proposals/environment/plateway-delivery.md, line 20); the change is recorded under "Changed work".',
    maximum_not_modelled: 'The pages say a flat maximum service fee may apply on larger subtotals and publish no amount, so no maximum is modelled: the App charges the published rate of the subtotal however large the order.',
    app_rule: 'The App keeps the approved plan\'s simulated small-order fee of $2.49 below a $12.00 subtotal and its 8% tax, both synthetic: the pages name a small-order fee and give its amount only as a template, and publish no tax rate. The delivery fee stays synthetic for the reason above: it is the one catalogue kind no observation covers.',
    small_order_fee: 'The pages name a small-order fee and give its amount only as a template, never a number, so the App keeps the plan\'s $2.49 below $12.00 and it counts as synthetic.',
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
    return 'The App charges ' + SERVICE_PERCENT_BEFORE + '% before ' + SERVICE_PERCENT_FROM.slice(0, 10) + ', the rate on every archived copy that prints one, but the only page of ' + lone.join(' and ') + ' is of ' + menus.represented_date + ' and publishes ' + SERVICE_PERCENT + '%, so no page of those stores shows the earlier rate (' + (rateMisses.length - far.length) + ' store-months)' + (far.length ? '; for ' + far.map(x => x.rid + ' in ' + x.month).join(' and ') + ' the page that governs already publishes ' + SERVICE_PERCENT + '%' : '') + '. The rate is one rule of the whole service, but it is counted store by store and is not called filled on the strength of another store\'s copy.';
  },
  delivery_fees: () => 'No page or copy shows a store\'s standard delivery fee: signed out, each shows the first-order offer or $0, so the App\'s fee is synthetic in every month, and no other date has one to carry in (see "Catalog").',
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
    rule: 'Counted over the records the App shows at the same instant, the 15th of each month at 12:00: a dish, its description and its price only while the dish is on the menu. **Real**: a page or archived copy of that very month shows the value. A description counts as read from the page when the page shows one for that dish: its facts are the page\'s and its wording is this package\'s own, which is why the kind is named "text rewritten" in both tables. **Filled**: no page of that month shows it, and the value is carried from a real page of another date: the observation that governs the instant, or before a store\'s first observation that first one. **Derived**: the single price of a dish the page shows only in a two-for offer, and a price that only a page with Pickup chosen shows. **Synthetic**: the rest, which is the delivery fees, the descriptions a copy does not print, the service-fee rate where the store\'s own page shows another, the prices the synthetic price changes hold away from the page, and the dishes without a printed price. The labels are given to single values, not to whole records: "Restaurants" and "Dishes" count whether a page lists the place or the dish, while every such record is mixed, because names are replaced and IDs, allergens, options and the other fields named under "Catalog" are synthetic. The default the repository\'s data skill sets is ' + SHARE_TARGET + '% real from the month of collection on, and ' + SHARE_TARGET + '% real or filled before it. The account\'s own records (orders, lines, refunds, ratings, reports and notices) are private kinds and synthetic in every month, so they are not in this table.',
    by_kind,
    monthly: rows,
    total: all,
    relation: 'The long table below reads the same instants more strictly. It counts every catalogue record in every month, with the dishes off the menu; it calls a value observed only when the observation that governs the 15th is itself of that month; and it keeps the values carried back before a store\'s first observation apart, as assumed. So it gives ' + percent(w.observed, w.total) + ' observed and ' + percent(w.observed_or_inferred, w.total) + ' observed or inferred, where the short table gives ' + percent(all.real, all.total) + ' real and ' + percent(all.filled, all.total) + ' filled of ' + all.total + ' values shown. Both stand: a filled value is not real, it has a real page of another date as its basis and no source for its own month, and before ' + collection + ' most of what the App shows is filled.',
  };
}

function realShare(files, counted, menus) {
  const at = lib.months().map(m => lib.localIso(m + '-15', 12 * 60));
  const prices = [], listedAt = [], descriptions = [], hours = [], ratings = [], assignments = [];
  const data = structuredClone(files.base);
  let k = 0;
  for (const step of [...files.replay.steps, null]) {
    while (k < at.length && (step === null || ms(step.at) >= ms(at[k]))) {
      prices.push(new Map(data.dishes.map(d => [d.id, d.price_cents])));
      listedAt.push(new Map(data.dishes.map(d => [d.id, d.listed !== false])));
      descriptions.push(new Map(data.dishes.map(d => [d.id, d.description])));
      hours.push(new Map(data.restaurants.map(r => [r.id, Object.fromEntries(DAYS.map(day => [day, r.hours[day]]))])));
      ratings.push(new Map(data.restaurants.map(r => [r.id, r.rating])));
      const held = new Map();
      for (const d of data.dishes) {
        if (d.listed === false) continue;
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
  const catalog = files.full;
  const offers = new Map();
  let pickupMonths = 0;
  const rate = text => ((text || '').match(/^(\d+)%/) || [])[1];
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
    tally('service_fee_rate', catalog.restaurants, r => r.id, (r, o) => printedRate(r.id, o) === String(servicePercent(when)), null, rateGov);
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
    for (const r of catalog.restaurants) if (![...ratePages[r.id].filter(o => o.date.startsWith(month)), ratePage(r.id, when) || ratePages[r.id][0]].some(o => printedRate(r.id, o) === String(servicePercent(when)))) rateMisses.push({ rid: r.id, month });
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
    count('service_fee_rate', catalog.restaurants, r => r.id, (r, o) => printedRate(r.id, o) === String(servicePercent(when)), () => false, ratePages, ratePage);
    count('delivery_fees', catalog.restaurants, r => r.id, () => false);
    count('hours', catalog.restaurants.flatMap(r => DAYS.map(day => [r, day])), ([r]) => r.id, ([r, day], o) => JSON.stringify(o.hours[day]) === JSON.stringify(hours[m].get(r.id)[day]));
    count('store_ratings', catalog.restaurants, r => r.id, (r, o) => JSON.stringify(o.rating) === JSON.stringify(ratings[m].get(r.id)));
    return row;
  }), rateMisses);
  return {
    shown,
    derived_prices: offerText(offers, monthly.length),
    derived_pickup_only: pickupMonths,
    reference: 'Each month is read at its 15th, 12:00 in ' + ZONE + '. Catalog kinds count the records the App holds at that instant (prices, menus, descriptions, hours and ratings as the dataset holds them then); dated kinds count the records dated in that month. The sold-out mark and the allergen declarations are synthetic fields no page publishes. The option groups are synthetic too: the product shows options in its dish window, but the saved store pages do not hold them. None of the three is a kind of its own here; the dish fields are listed under "Catalog".',
    rule: 'Each catalog value is observed, inferred, assumed, derived or synthetic. The table gives the observed and the inferred together as "observed or inferred"; only the observed ones are real in the sense of the first table. **Observed**: the value equals the value shown by the observation governing that instant, and that observation\'s own date falls in the month, so a page or copy of that month shows it; for a description that means its facts, because its text is rewritten. **Inferred**: it equals the governing observation, whose date falls in another month, so no source shows the value in this month and it is carried by the change-date rule (' + OBSERVED.rule + ') An inferred value is an inference, not an observation of its month: the day a value moved is never published, and a value between two agreeing observations is taken as unchanged. **Assumed**: the instant is before that restaurant\'s first observation and the value equals its first observed value, carried back; the month of that first observation counts as assumed as well when the 15th falls before the capture. **Derived**: the page or copy shows no single price for the dish, only a two-for offer, and the App holds the single price that offer implies (see "Unit prices derived from a two-for offer"), or only a page with Pickup chosen shows the price (see "Prices seen only with Pickup chosen"). A derived price is counted apart in every month the observation that shows it governs or is carried back to, in neither the observed nor the inferred part. **Synthetic**: everything else, including a price of a dish the governing observation lists without one (see "Prices the page did not show"), a value the governing observation shows differently ("differs, not counted"), a dish it does not list, a synthetic price change, the sold-out marks, the delivery fee, the small-order fee and the tax. Orders, order lines, refunds, ratings, line reports and notices are synthetic in every month: no source publishes them for this account.',
    representation: CATALOG_OVER_TIME + ' A dish the governing observation does not list is off the menu in the months that observation governs and appears nowhere in the App, through menu_item.listing_changed.',
    kinds: SHARE_KINDS.map(([key, label]) => ({ key, label })),
    monthly,
    window,
  };
}

const CHANGED_WORK = (n, copies, dates) => 'The approved proposal (proposals/environment/plateway-delivery.md) says "N/A: no crawling or copied menus" (line 96) and plans "Hand-written JSON fixtures ... about 36 dishes" (line 97). Both changed at the maintainer\'s 2026-12-08 review: one delivery area\'s six public store pages were saved by hand (no crawler), their menus and prices are reused under the App\'s invented restaurant names, every description is rewritten in this package\'s own words from the facts the page gives (the repository\'s data skill has facts copied and descriptions rewritten), and the raw pages stay off the repository (docs/gui-standard.md, section 2). For the review\'s follow-up asking for real records across the whole window wherever they can be retrieved, ' + copies + ' archived copies of ' + COUNT[n].toLowerCase() + ' of those store pages were taken from the Internet Archive on ' + dates + ' (no crawler) and give the earlier menus, prices and hours of ' + COUNT[n].toLowerCase() + ' of the six restaurants; the raw copies also stay off the repository. The same line 97 asks for "one closed on one weekday": no observed store is closed on any weekday, and every restaurant now keeps the order hours of the observation governing the instant, so the fixture has no closed weekday and the scenarios that need a closed restaurant move the clock to an hour at which one really is closed. Line 20 fixes "a service fee of 12% of the subtotal": the store pages publish the service fee as a rate, 15% of the subtotal on every one of the ' + copies + ' archived copies that prints it and 17% on 2026-12-08, so the App charges the published rate instead, each order at the rate the change-date rule gives for its day, and src/pricing.cjs holds SERVICE_PERCENT_BEFORE 15, SERVICE_PERCENT 17 and SERVICE_PERCENT_FROM, the change date the same rule puts between the last copy and the pages; every total, receipt, refund and test figure is regenerated from it. The plan has events for a dish\'s price, a dish\'s availability and a restaurant\'s status only, so six events were added to carry the rest of what the copies show: menu_item.listing_changed (a dish joins or leaves the menu), menu_item.description_changed, menu_item.section_changed (the section a dish sits in), menu_item.renamed (a dish\'s name), restaurant.hours_changed and restaurant.rating_changed. Dish membership moved from the plan\'s availability event to menu_item.listing_changed, so a dish no observation lists is off the menu altogether rather than shown sold out. No page or copy marks any dish sold out, so the App\'s pages call a dish sold out only where a scenario sells it out. The two dishes of r-6 and r-1 that a page shows without a price and without calling them free (mi-882 and mi-1167) can\'t be ordered either: the tools return them with available false, and the pages say "Price unavailable" for them. One store\'s page shows no rating at all ("0 ratings"), so that store is unrated in the App and ranks last under Rating, and a restaurant\'s rating is now allowed to be absent in schemas/seed.schema.json. The same line\'s small-order fee of $2.49 below $12.00 stays as the plan has it, synthetic, because the pages publish no amount for it, and no maximum service fee is modelled for the same reason. The proposal file itself is unchanged.';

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
  const observed = observedCatalog(files);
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
      { records: 'restaurants[] and dishes[] in ' + FILES.full, count: full.restaurants.length + full.dishes.length, reason: 'Catalog records describe the menu as it stands and carry no occurrence date; their dated changes are the replay steps menu_item.price_changed, menu_item.listing_changed, menu_item.description_changed, menu_item.section_changed, menu_item.renamed, menu_item.availability_changed, restaurant.hours_changed, restaurant.rating_changed and restaurant.status_changed. Their real, synthetic and mixed fields are listed under "Catalog" below.' },
      { records: 'holder, zones[], addresses[] and cards[] in ' + FILES.full, count: 1 + full.zones.length + full.addresses.length + full.cards.length, reason: 'Account rows with no occurrence date.' },
      { records: FILES.base, count: 0, reason: 'Holds only the account and catalog at the window start; no dated records.' },
    ],
    invalid_dates: invalid.length,
    outside_window: outside.length,
    totals: { records: records.length, replay_steps: counted.filter(i => i.kind === 'replay_step').length, app_records: plugin.records(full).length, catalog_records: full.restaurants.length + full.dishes.length },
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
    provenance: { real: 0, synthetic: records.length, mixed: 0, note: 'Every dated record and step is synthetic, written by the App while dataset/generate.cjs replayed it; none was collected or observed. The catalog they order from is mixed: see "Catalog", and "Real share by record kind and month" for the share of catalog values that are observed in each month.' },
    catalog: observed,
    real_share: realShare(files, counted, JSON.parse(fs.readFileSync(lib.file(MENUS), 'utf8'))),
    changed_work: (cp => CHANGED_WORK(new Set(cp.map(c => c.restaurant_id)).size, cp.length, [...new Set(cp.map(c => c.retrieved_on))].sort().join(' and ')))(observed.earlier_observations.copies),
    partitions: [
      { partition: 'synthetic, dated before the reference clock', from: START, to: REFERENCE, records: records.filter(i => !after(i)).length, replay_steps: counted.filter(i => i.kind === 'replay_step' && !after(i)).length },
      { partition: 'synthetic, dated at or after the reference clock: generated, never observed', from: REFERENCE, to: END, records: records.filter(after).length, replay_steps: counted.filter(i => i.kind === 'replay_step' && after(i)).length },
    ],
    monthly,
    months_without_orders: monthly.filter(m => m.orders === 0).map(m => m.month),
    gaps: [
      { kind: 'real_data_anchor', period: [...observed.earlier_observations.copies.map(o => o.represented_date), observed.represented_date].sort().join(', '), status: 'catalog observed where a page was retrieved; account records synthetic', reason: 'The menus, prices, dish sets, hours and ratings follow the six store pages observed on ' + observed.represented_date + ' and ' + observed.earlier_observations.copies.length + ' archived copies of ' + COUNT[new Set(observed.earlier_observations.copies.map(o => o.restaurant_id)).size].toLowerCase() + ' of them: ' + observed.earlier_observations.copies.map(o => o.restaurant_id + ' (' + o.represented_date + ')').join(', ') + '. For the other ' + (observed.restaurants.length - new Set(observed.earlier_observations.copies.map(o => o.restaurant_id)).size) + ' restaurants ' + NO_COPY + ' Before ' + observed.represented_date + ' their values are carried back and count as assumed, not observed, in the real-share table. No order, account or person data was collected, so every dated record stays synthetic.' },
      { kind: 'mail_history', status: 'stated gap', reason: 'The ' + full.notices.length + ' notices are in the App\'s own notice log only; the dataset holds no Mail history for them. Mail is optional, and the Mail sender treats notices present in a loaded seed as history.' },
      { kind: 'seasonal_dishes', status: 'stated gap', reason: series(menusOnce(observed)) + ' have only their page of ' + observed.represented_date + ', and the months before it are carried back from that page. So the seasonal dishes of r-5, such as its holiday boxes, Christmas croissants and pumpkin cheesecake, are on the menu in every month of the window.' },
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
          : p.item_id ? p.item_id + (item ? ' ' + money(item.price_cents) + (item.available ? ', available' : ', sold out') : ', off the menu')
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
    '## Catalog: observed menus with synthetic fields',
    '',
    '- Observed: `' + c.observed_menus + '`, the six restaurants\' menus as their public store pages showed them on ' + c.represented_date + ' (' + c.time_zone + '). Method: ' + c.method,
    '- Text policy: descriptions ' + c.text_policy.descriptions + '. ' + c.text_policy.note,
    '- Archive SHA-256: `' + c.archive_sha256 + '`. ' + c.archive_note,
    '- Dishes: ' + d.records + ' records, all mixed. Real: ' + d.real_fields.join(', ') + '. Mixed: ' + d.mixed_fields.join(', ') + ' (' + d.available_note + '). Synthetic: ' + d.synthetic_fields.join(', ') + '. ' + d.placeholder_descriptions + ' dishes had no description on the page or copy that gives them (' + d.placeholder_descriptions_december + ' of the ' + d.december_dishes + ' on the ' + c.represented_date + ' pages). ' + d.note,
    '- Earlier prices: ' + e.changes + ' price changes: ' + e.observed_changes + ' observed between two neighbouring observations, ' + e.derived_changes + ' derived (one of the two shows only a two-for offer) and ' + e.synthetic_changes + ' synthetic (' + e.before_observation + ' before ' + c.represented_date + ', ' + e.after_observation + ' after it); ' + e.dishes_priced_differently_at_window_start + ' dishes carry an earlier price at the window start. ' + e.note + ' The derived changes: ' + e.derived.map(x => x.date + ' ' + x.item_id + ' (' + x.restaurant_id + ') ' + money(x.before_cents) + ' to ' + money(x.after_cents)).join('; ') + '. The synthetic changes: ' + e.synthetic.map(x => x.date + ' ' + x.item_id + ' (' + x.restaurant_id + ') ' + money(x.before_cents) + ' to ' + money(x.after_cents)).join('; ') + '.',
    '- People: ' + c.people,
    '',
    table(['Restaurant', 'Saved page', 'Collected', 'Represents', 'Dishes', 'Withdrawn before it', 'Sections', 'Dropped', 'Real', 'Mixed', 'Synthetic', 'Rating', 'Hours'],
      c.restaurants.map(r => [r.restaurant_id + ' ' + r.name, '`' + r.source_id + '`', r.collected_at, r.represented_date, String(r.dishes), String(r.withdrawn_dishes), String(r.sections), r.dropped.join(', ') || 'none', r.real.join(', '), r.mixed.join(', ') || 'none', r.synthetic.join(', '), r.rating, r.hours])),
    '',
    'Why each restaurant field is synthetic: ' + SYNTHETIC_RESTAURANT_FIELDS.map(([f, why]) => f + ': ' + why).join('; ') + '. '
      + c.fees.delivery_fee + ' '
      + 'The service fee is published as a rule without amounts: ' + c.fees.service_fee_rule + ' '
      + c.fees.service_fee_app + ' ' + c.fees.maximum_not_modelled + ' ' + c.fees.app_rule + ' '
      + 'The prices of the dishes have their own exceptions, named with the dishes above. The notes on each observed dish (names replaced, a description shortened before it was rewritten, Chinese text that repeats the English left out, prices shown as offers) are in `' + c.observed_menus + '`.',
    '',
    '### Prices the page did not show',
    '',
    c.prices_not_shown.count + ' dishes. ' + c.prices_not_shown.note,
    '',
    table(['Dish', 'Restaurant', 'Section', 'Name', 'Shown without a price on', 'On the ' + c.represented_date + ' menu', 'Available in the App', 'What the App does'], c.prices_not_shown.dishes.map(x => [x.item_id, x.restaurant_id, x.section, x.name, x.shown_on.join(', '), x.listed ? 'yes' : 'no', x.available ? 'yes' : 'no', x.treatment])),
    '',
    c.prices_with_a_plus.count + ' more dishes have a price of another kind. ' + c.prices_with_a_plus.note,
    '',
    table(['Dish', 'Restaurant', 'Section', 'Name', 'Price before options'], c.prices_with_a_plus.dishes.map(x => [x.item_id, x.restaurant_id, x.section, x.name, money(x.price_cents)])),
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
      c.earlier_observations.copies.map(o => [o.restaurant_id + ' ' + o.name, '`' + o.source_id + '`', o.represented_date, o.retrieved_on, '`' + o.sha256 + '`', String(o.dishes), String(o.december_dishes_same_price), String(o.december_dishes_other_price), String(o.december_dishes_not_listed), String(o.dishes_not_on_the_december_menu), o.price_changes + ' (' + o.price_rises + ', ' + o.price_falls + (o.price_changes_derived ? '; ' + o.price_changes_derived + ' of them derived' : '') + ') ' + o.change_date + ', before the ' + o.next_observation + ' observation', o.dishes_withdrawn_at_the_change_date + ', ' + o.dishes_added_at_the_change_date, o.rating, o.hours_days_differing_from_the_app.join(', ') || 'none'])),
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
    c.descriptions_over_time.note + ' ' + c.descriptions_over_time.events + ' description changes in all, ' + c.descriptions_over_time.to_the_placeholder + ' of them to the placeholder.',
    '',
    table(['Restaurant', 'Change date', 'Dishes', 'Of those, to the placeholder'], c.descriptions_over_time.rows.map(x => [x.restaurant_id, x.date, String(x.dishes), String(x.to_the_placeholder)])),
    '',
    '## Changed work',
    '',
    report.changed_work,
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
    '- Smoke fixture and delivery dataset: `fixtures/minimal.json` and this dataset share the account and the catalog (equal at the fixture clock, checked by `tests/t26-dataset.test.cjs`) but have independent order histories. The fixture serves the business tests, the examples and the proposal\'s example events; the dataset serves evaluation, and Tasks select their history from it with `dataset/as-of.cjs`. The IDs overlap but name different orders: the fixture\'s `o-1` … `o-12` (and its `ol-`, `rf-` and `n-` IDs) are not the dataset\'s, and the proposal\'s example events name fixture IDs.',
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
    ...report.gaps.map(g => g.kind === 'real_data_anchor' ? '- Real-data anchor (' + g.period + '; ' + g.status + '): ' + g.reason : g.kind === 'mail_history' ? '- No Mail history (' + g.status + '): ' + g.reason : g.kind === 'seasonal_dishes' ? '- Seasonal dishes (' + g.status + '): ' + g.reason : '- ' + g.from + ' to ' + g.to + ' (' + g.days + ' days without any App record): ' + g.reason),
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
