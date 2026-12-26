'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const check = require('../dev/check-catalogue.cjs');
const { asOf } = require('../dataset/as-of.cjs');
const { priceNote, withNote } = require('../dev/catalogue.cjs');
const { listed: onMenu, allDishes } = require('../src/catalog.cjs');
const observed = require('../dataset/observed.cjs');
const lib = require('../dataset/lib.cjs');

const { fixture } = require('./harness.cjs');

const input = check.load();
const copy = (...parts) => ({ ...input, ...structuredClone(Object.fromEntries((parts.length ? parts : Object.keys(input)).map(part => [part, input[part]]))) });
const allergensOf = d => d.allergens || { contains: [], may_contain: [] };
const noonOf = date => lib.localIso(date, 12 * 60), nightOf = date => lib.localIso(date, 23 * 60 + 59);
const OBSERVATIONS = [
  ...input.menus.earlier.map(e => ({ restaurant_id: e.restaurant_id, date: e.represented_date, hours: e.order_hours, rating: e.rating, rows: e.rows })),
  ...input.menus.restaurants.map(r => ({ restaurant_id: r.restaurant_id, date: input.menus.represented_date, hours: r.order_hours, rating: r.rating, rows: input.menus.dishes.filter(d => d.restaurant_id === r.restaurant_id) })),
];
const states = new Map(), SELECTED = '2026-12-08T22:58:00-05:00';
function heldAt(instant) {
  if (!states.size) {
    let { base: data, replay: { steps } } = lib.load();
    for (const at of [...new Set([...OBSERVATIONS.flatMap(o => [noonOf(o.date), nightOf(o.date)]), SELECTED])].sort((a, b) => Date.parse(a) - Date.parse(b))) {
      const reached = lib.replay(data, steps, at);
      data = reached.data; steps = steps.slice(reached.applied); states.set(at, data);
    }
  }
  return states.get(instant);
}
function observationProblems(o, data, at) {
  const out = [], tag = o.restaurant_id + ' ' + o.date + ' at ' + at.slice(11, 16) + ': ';
  const line = x => [x.section, x.name, x.description ?? null, x.price_cents].join(' | ');
  const counted = list => { const n = new Map(); for (const x of list.map(line)) n.set(x, (n.get(x) || 0) + 1); return n; };
  const shown = counted(o.rows), held = counted(data.dishes.filter(d => d.restaurant_id === o.restaurant_id && onMenu(d)));
  for (const [x, n] of shown) if (n !== (held.get(x) || 0)) out.push(tag + 'the page shows "' + x + '" ' + n + ' times, the App ' + (held.get(x) || 0));
  for (const x of held.keys()) if (!shown.has(x)) out.push(tag + 'the App shows "' + x + '", the page does not');
  const r = data.restaurants.find(x => x.id === o.restaurant_id);
  if (JSON.stringify(observed.weekHours(r.hours)) !== JSON.stringify(observed.weekHours(o.hours))) out.push(tag + 'the hours differ from the page');
  if (JSON.stringify(r.rating && [r.rating.average, r.rating.count]) !== JSON.stringify(o.rating && [o.rating.average, o.rating.count])) out.push(tag + 'the rating differs from the page');
  return out;
}
const WITHDRAWN = 246;
const OBSERVED_MONTHS = { '2025-05': 1, '2025-07': 1, '2025-10': 1, '2025-11': 1, '2025-12': 2, '2026-02': 2, '2026-03': 1, '2026-04': 1, '2026-06': 1, '2026-12': 6 };

test('Catalogue the committed menus, names, photos and provenance marks pass every check', () => {
  assert.deepEqual(input.missing, []);
  assert.deepEqual(check.problems(input), { menus: [], places: [], photos: [], marks: [], allergens: [], sources: [] });
  assert.equal(input.seed.dishes.length, input.menus.dishes.length + WITHDRAWN);
  assert.equal(observed.withdrawn(input.menus).list.length, WITHDRAWN);
  assert.equal(input.menus.restaurants.length, 6);
  assert.equal(input.seed.dishes.filter(d => !onMenu(d)).length, WITHDRAWN);
  assert.deepEqual(['mi-1004', 'mi-1078', 'mi-1204'].map(id => input.seed.dishes.find(d => d.id === id)).map(d => d && [d.restaurant_id, d.name, d.price_cents]), [undefined, ['r-6', 'Coca-Cola', 440], ['r-6', 'Coca-Cola', 385]], 'a published dish ID that no copy needs any more is not given to another dish');
  assert.equal(input.seed.dishes.filter(d => d.available === false).length, 3);
  assert.equal(input.seed.dishes.filter(d => !onMenu(d) && d.available === false).length, 1);
  assert.doesNotMatch(require('node:fs').readFileSync(lib.file('dataset/COVERAGE.md'), 'utf8'), /\bundefined\b|\bNaN\b|\[object Object\]/, 'a value the report could not name');
});

test('Catalogue every saved page is cited by its address, its time and its SHA-256, in the menus, in the restaurant lists and in the declared sources', () => {
  const ids = input.menus.sources.map(s => s.source_id);
  assert.deepEqual(ids, ['src-r1-2026-12-08', 'src-r2-2026-12-08', 'src-r3-2026-12-08', 'src-r4-2026-12-08', 'src-r5-2026-12-08', 'src-r6-2026-12-08',
    'src-r1-2025-05-14', 'src-r6-2025-07-11', 'src-r4-2025-10-17', 'src-r2-2025-10-18', 'src-r2-2025-10-19', 'src-r6-2025-10-19', 'src-r2-2025-10-20', 'src-r4-2025-10-24', 'src-r4-2025-10-28', 'src-r4-2025-11-01',
    'src-r6-2025-12-20', 'src-r2-2025-12-24', 'src-r2-2026-02-07', 'src-r1-2026-02-22', 'src-r2-2026-02-22', 'src-r2-2026-03-06', 'src-r6-2026-04-25', 'src-r4-2026-06-01']);
  assert.deepEqual(input.menus.restaurants.map(r => r.source_id), ids.slice(0, 6));
  assert.deepEqual(input.menus.earlier.map(e => e.source_id), ids.slice(6));
  for (const s of input.menus.sources) assert.ok(check.SOURCE_ID.test(s.source_id) && /^[0-9a-f]{64}$/.test(s.page_sha256) && s.collected_at && s.represented_date && s.page_sha256_covers, s.source_id);
  assert.deepEqual(check.sourceProblems(input), []);
  const unused = input.coverage.catalog.earlier_observations.not_used;
  assert.deepEqual(unused.map(c => c.restaurant_id + ' ' + c.represented_date), ['r-2 2025-10-19', 'r-6 2025-10-24', 'r-6 2025-10-28', 'r-6 2025-10-30', 'r-6 2025-12-22', 'r-6 2025-12-26', 'r-6 2025-12-28', 'r-6 2025-12-30', 'r-6 2026-01-02']);
  assert.equal(new Set([...unused, ...input.menus.earlier].map(c => c.sha256)).size, unused.length + input.menus.earlier.length, 'no copy is listed twice or both used and not used');
  for (const c of unused) assert.ok(/^[0-9a-f]{64}$/.test(c.sha256) && c.retrieved_on === '2026-12-12' && c.why.length > 40, c.restaurant_id + ' ' + c.represented_date + ' has a hash, a retrieval date and a reason');
  for (const s of input.menus.sources) assert.ok(s.page_url.startsWith('https://www.doordash.com/store/') && (ids.indexOf(s.source_id) < 6 ? !s.archive_url : s.archive_url.startsWith('https://web.archive.org/web/' + s.archived_at.slice(0, 4)) && s.archive_url.includes('/https://www.doordash.com/')), s.source_id + ' has the address of its page');
  assert.deepEqual([input.places.pages.length, input.places.searches.length, input.places.cards.length, input.collection.store_pages.length, input.collection.tax_pages.length], [101, 6, 2128, 156, 17]);
  assert.deepEqual([...input.places.pages, ...input.places.searches, ...input.collection.store_pages, ...input.collection.tax_pages].filter(p => !/^https:\/\//.test(p.archive_address || p.address) || !/^[0-9a-f]{64}$/.test(p.sha256) || !p.collected_at), []);
  const leak = structuredClone(input);
  leak.menus.sources[0].page_sha256 = 'not a hash';
  assert.ok(check.sourceProblems(leak).some(p => /^src-r1-2026-12-08: no page hash/.test(p)));
  const moved = structuredClone(input);
  moved.menus.sources[6].archive_url = moved.menus.sources[6].archive_url.replace('/web/20250514', '/web/20250515');
  assert.deepEqual(check.sourceProblems(moved), ['src-r1-2025-05-14: not cited by the address of its store page and of the copy of that date', 'src-r1-2025-05-14: contribution/dataset.json does not cite this page with its address, its SHA-256 and its collection date as a record source']);
  const undeclared = structuredClone(input);
  undeclared.dataset.sources = undeclared.dataset.sources.filter(s => !['src-r3-2026-12-08', 'src-dd-lists-2026'].includes(s.source_id));
  assert.deepEqual(check.sourceProblems(undeclared).map(p => p.split(':')[0]), ['src-r3-2026-12-08', 'src-dd-lists-2026']);
  const other = structuredClone(input);
  other.places.pages[3].archive_address = other.places.pages[4].archive_address;
  assert.ok(check.placeProblems(other).some(p => p.startsWith('lp-4: no SHA-256, no collection time or an address that is not the copy of ')));
  const renamed = structuredClone(input);
  renamed.menus.sources[7].source_id = 'src-r6-2025-07-12';
  const found = check.sourceProblems(renamed);
  assert.ok(found.some(p => /^src-r6-2025-07-12: the source does not name its restaurant and date$/.test(p)), found.join('; '));
  assert.ok(found.some(p => /^src-r6-2025-07-11: the page is used but not listed under "sources"$/.test(p)), found.join('; '));
  const cited = structuredClone(input);
  cited.menus.earlier[1].source_id = 'src-r6-2025-07-12';
  assert.ok(check.markProblems(cited).some(p => /^r-6 2025-07-11: the saved copy is not cited as src-/.test(p)));
  const away = structuredClone(input);
  away.menus.sources_note = 'Addresses are not published.';
  assert.ok(check.sourceProblems(away).some(p => /"sources_note" does not say where the raw pages are kept$/.test(p)));
  const selection = asOf('2026-07-01');
  assert.deepEqual(selection.catalog_sources.map(c => c.restaurant_id + ' ' + c.source_id + ' ' + c.provenance),
    ['r-1 src-r1-2026-02-22 inferred', 'r-2 src-r2-2026-03-06 inferred', 'r-3 src-r3-2026-12-08 assumed', 'r-4 src-r4-2026-06-01 inferred', 'r-5 src-r5-2026-12-08 assumed', 'r-6 src-r6-2026-04-25 inferred']);
  const firstOf = rid => [input.menus.restaurants.find(r => r.restaurant_id === rid).collected_at, ...input.menus.earlier.filter(e => e.restaurant_id === rid).map(e => lib.instant(e.represented_date))].sort((a, b) => Date.parse(a) - Date.parse(b))[0];
  for (const c of selection.catalog_sources) {
    const first = firstOf(c.restaurant_id);
    assert.equal(c.first_observation, first.slice(0, 10), c.restaurant_id + ': the first observation');
    assert.equal(c.provenance === 'assumed', Date.parse(selection.as_of) < Date.parse(first), c.restaurant_id + ': assumed only before the first observation');
    assert.equal(c.provenance === 'observed', c.represented_date.slice(0, 7) === '2026-07', c.restaurant_id + ': observed only in the month of the governing page');
  }
  const edge = asOf('2025-11-19T06:00:00-05:00'), later = asOf('2025-11-19T06:01:00-05:00');
  const citedBy = (s, rid) => s.catalog_sources.find(c => c.restaurant_id === rid).source_id;
  assert.deepEqual([citedBy(edge, 'r-6'), citedBy(later, 'r-6')], ['src-r6-2025-10-19', 'src-r6-2025-12-20'], 'at the change instant itself the export cites the page the replay still holds');
  const step = require('../dataset/generate.cjs').OBSERVED_SECTIONS.find(([date]) => date === '2025-11-19');
  assert.ok(step, 'a section change on the change date');
  assert.equal(edge.data.dishes.find(d => d.id === step[1]).section, step[2], step[1] + ': the section the selection holds at the change instant');
  assert.equal(later.data.dishes.find(d => d.id === step[1]).section, step[3], step[1] + ': the section a minute later');
  assert.equal(edge.steps_applied + 1 <= later.steps_applied, true, 'the withheld steps of the change instant are applied a minute later');
  assert.equal(selection.bundle.dataset.record_source_ids.filter(id => /^src-r\d-20(?!26-12-08)/.test(id)).length, 18);
  const pages = [...ids, 'src-dd-lists-2026', 'src-dd-stores-2026', 'src-tax-2026', 'src-dd-searches-2026-12-08'];
  assert.deepEqual(input.dataset.sources.filter(s => s.kind === 'collected' && s.source_id !== 'gui-photos').map(s => s.source_id).sort(), [...pages].sort(), 'every page behind a record is declared');
  assert.deepEqual(selection.bundle.dataset.record_source_ids, ['delivery-dataset', ...pages], 'the export cites every page and copy contribution/dataset.json declares');
  assert.deepEqual(selection.bundle.dataset.sources, input.dataset.sources.filter(s => ['delivery-dataset', ...pages].includes(s.source_id)));
  for (const source of input.menus.sources) assert.ok(selection.bundle.dataset.sources.some(s => s.source_id === source.source_id && s.uri === (source.archive_url || source.page_url)), source.source_id);
  for (const c of selection.catalog_sources) { const source = input.menus.sources.find(s => s.source_id === c.source_id); assert.equal(c.address, source.archive_url || source.page_url, c.source_id + ': the address of the page'); }
  assert.ok(selection.catalog_sources_note.includes('its address'));
});

test('Catalogue a dish that differs from the observed menu, a dropped section or a repeat is found', () => {
  const price = copy('seed'); price.seed.dishes[0].price_cents += 1;
  assert.match(check.menuProblems(price).join('\n'), new RegExp(price.seed.dishes[0].id + ': .* differs from the observed'));
  const extra = copy('seed'); extra.seed.dishes.unshift({ ...extra.seed.dishes[0], id: 'mi-9999' });
  assert.ok(check.menuProblems(extra).some(p => /dishes, the observed menu has/.test(p)));
  const tail = copy('seed'); tail.seed.dishes.splice(tail.menus.dishes.length, 0, { ...tail.seed.dishes[0], id: 'mi-9999' });
  assert.ok(check.menuProblems(tail).some(p => /^withdrawn dishes: the fixture has 247, the archived copies give 246$/.test(p)));
  const sold = copy('seed'); sold.seed.dishes[sold.menus.dishes.length].listed = true;
  assert.ok(check.menuProblems(sold).some(p => /differs from the withdrawn/.test(p)));
  const off = copy('seed'); off.seed.dishes[0].listed = false;
  assert.ok(check.menuProblems(off).some(p => /a dish of the observed menus is off the menu at the fixture clock$/.test(p)));
  const twice = copy('seed'); twice.seed.dishes[1].id = twice.seed.dishes[0].id;
  assert.ok(check.menuProblems(twice).includes('dishes: an id is used twice'));
  const dropped = copy('menus'); dropped.menus.dishes[0].section = 'Most Ordered';
  assert.ok(check.menuProblems(dropped).some(p => /a dropped section is on the menu/.test(p)));
  const repeat = copy('menus'); repeat.menus.dishes[1] = { ...repeat.menus.dishes[0] };
  assert.ok(check.menuProblems(repeat).some(p => /repeated on the observed menu/.test(p)));
  const empty = copy('menus'); const d = empty.menus.dishes.find(x => x.description); d.description = null;
  assert.ok(check.menuProblems(empty).length > 0, 'a description the page did not show must stay out');
});

test('Catalogue a restaurant or a dish that is not as DoorDash prints it is found, in the fixture and in both seeds of the dataset', () => {
  const at = input.places.cards.findIndex(c => c.id === 'r-101'), card = input.places.cards[at], next = input.places.cards.findIndex(c => c.id !== card.id && !c.hours_page && !c.store_page);
  const found = (change, part = 'places') => { const altered = copy(part); change(altered); return check.placeProblems(altered); };
  for (const label of ['fixture', 'base', 'full']) for (const [field, value] of [['name', 'A House of Noodles'], ['street', '1 Other Street'], ['cuisines', ['thai']], ['price_level', 4], ['rating', { average: 4.9, count: 12 }], ['popular', [['Cola', 100]]]]) {
    const part = label === 'fixture' ? 'seed' : label, problems = found(x => { x[part].restaurants.find(r => r.id === card.id)[field] = value; }, part);
    assert.deepEqual([problems.length, problems[0].startsWith(label + ' ' + card.id + ': '), problems[0].includes(' differs from the card, ')], [1, true, true], label + ' ' + field);
  }
  assert.ok(found(x => { x.seed.restaurants.splice(6 + at, 1); }, 'seed').includes('restaurants: the fixture has not the six whole menus and then every listed restaurant, in the order of dataset/restaurants.json'));
  assert.deepEqual(found(x => { x.places.cards[at].page = 'lp-0'; }).slice(0, 1), [card.id + ': no page for its card']);
  assert.deepEqual(found(x => { x.places.cards[at].minutes_shown += 1; }), [card.id + ': preparation and travel do not add up to the ' + (card.minutes_shown + 1) + ' minutes of the card']);
  assert.deepEqual(found(x => { x.places.cards[at].rating_count_shown = '9k+'; }), [card.id + ': ' + input.places.restaurants.find(r => r.id === card.id).rating.count + ' ratings are not the 9k+ of the card']);
  assert.deepEqual(found(x => { x.places.cards[next].store_id = card.store_id; }), [input.places.cards[next].id + ': another restaurant has the same store ' + card.store_id]);
  assert.ok(found(x => { x.places.pages.find(p => p.id === card.page).city = 'Boston'; }).includes(card.id + ': its card stands on a page of Boston, not of New York'));
  const cards = input.places.cards, printed = id => input.places.restaurants.find(r => r.id === id), of = card => x => x.places.cards.find(c => c.id === card.id);
  const timed = cards.find(c => c.hours_page), worded = cards.find(c => printed(c.id).labels), plain = cards.find(c => c.page.startsWith('lp') && !c.hours_page && !printed(c.id).labels);
  for (const label of ['fixture', 'base', 'full']) for (const [id, field, value] of [[timed.id, 'hours', undefined], [plain.id, 'hours', printed(timed.id).hours], [worded.id, 'labels', undefined], [plain.id, 'labels', ['Soup']]]) {
    const part = label === 'fixture' ? 'seed' : label, problems = found(x => { x[part].restaurants.find(r => r.id === id)[field] = value; }, part);
    assert.deepEqual([problems.length, problems[0].startsWith(label + ' ' + id + ': ')], [1, true], label + ' ' + field + ' of ' + id);
  }
  assert.deepEqual(found(x => { delete of(timed)(x).hours_page; }), [timed.id + ': hours without a page, or a page of the hours without them']);
  assert.deepEqual(found(x => { of(timed)(x).hours_page = x.collection.store_pages.find(p => p.store_id !== timed.store_id).id; }, 'places'), [timed.id + ': the page that gives the hours is not a store page of its store, saved with Delivery chosen']);
  assert.deepEqual(found(x => { of(plain)(x).labels_shown = ['Soup']; }), [plain.id + ': its labels are null, the card prints ["Soup"] for ' + printed(plain.id).cuisines.join(', ')]);
  const searched = cards.find(c => c.page.startsWith('sp') && !c.dishes_page), short = cards.find(c => c.page.startsWith('sp') && c.dishes_page), alone = cards.find(c => c.page.startsWith('st'));
  assert.deepEqual(found(x => { delete of(searched)(x).store_page; }), [searched.id + ': only a restaurant that no list page names needs its own page for the street']);
  assert.deepEqual(found(x => { delete of(short)(x).dishes_list; }), [short.id + ': no word on the page and the list that its dishes come from']);
  assert.deepEqual(found(x => { of(alone)(x).minutes_shown = x.collection.more_of_new_york.minutes_where_the_page_prints_none; }), [alone.id + ': a card prints minutes, a store page none']);
  assert.ok(found(x => { x.collection.more_of_new_york.minutes_where_the_page_prints_none += 1; }, 'collection').includes(alone.id + ': preparation and travel do not add up to the ' + (input.collection.more_of_new_york.minutes_where_the_page_prints_none + 1) + ' minutes of the card'));
  assert.ok(found(x => { x.places.restaurants.find(r => r.id === alone.id).labels = ['Soup']; }).includes(alone.id + ': its labels are ["Soup"], but it is known from its own page and has no card that prints them'));
  const big = cards.find(c => !c.page.startsWith('lp') && printed(c.id).rating.count >= 10000), counted = printed(big.id).rating.count;
  assert.deepEqual(found(x => { of(big)(x).rating_count_shown = Math.floor(counted / 1000) + 'k+'; }), [big.id + ': ' + counted + ' ratings are not the ' + Math.floor(counted / 1000) + 'k+ of the card']);
  assert.ok(found(x => { x.places.restaurants.find(r => r.id === searched.id).city = 'Boston'; }).includes(searched.id + ': its card stands on a page of New York, not of Boston'));
  assert.deepEqual(found(x => { x.places.searches[0].address = x.places.searches[1].address; }), ['sp-1: no SHA-256, no collection time or an address that is not the copy of ' + input.places.searches[0].page_of]);
  assert.deepEqual(found(x => { x.places.searches[1].restaurants += 1; }), ['sp-2: ' + input.places.searches[1].restaurants + ' restaurants come from it, the list says ' + (input.places.searches[1].restaurants + 1)]);
  assert.match(found(x => { x.collection.more_of_new_york.added.dishes_from_the_card += 1; }, 'collection').join(), /^restaurants: 2036, \d+, \d+, \d+ come from list pages, from searches with their dishes, from searches without them and from store pages; dataset\/collection\.json says 2036, /);
  const rate = (id, change) => found(x => { change(x.places.zones.find(z => z.id === id)); }).filter(p => p.startsWith(id + ':'));
  assert.deepEqual(rate('z-1', z => { z.service_fee_percent = 15; }), ['z-1: its service fee is 15, and the store pages of New York from October 2026 on print 17']);
  assert.deepEqual(rate('z-4', z => { delete z.service_fee_percent; }), ['z-4: its service fee is not given, and the store pages of Boston from October 2026 on print 15']);
  assert.deepEqual(rate('z-5', z => { z.service_fee_percent = 15; }), ['z-5: its service fee is 15, and the store pages of Philadelphia from October 2026 on print none']);
  assert.deepEqual(input.places.zones.filter(z => !('service_fee_percent' in z)).map(z => z.city), ['Philadelphia', 'Denver']);
  const six = copy('seed'); six.seed.restaurants[1].name = 'Lantern Noodle House'; six.seed.restaurants[3].street = '9 Elm Row';
  assert.deepEqual(check.markProblems(six), ['r-2: name is not marked real, or is not the one its page shows', 'r-4: street is not marked real, or is not the one its page shows']);
  const drink = copy('seed'); drink.seed.dishes.find(d => /Coca-Cola/.test(d.name) && onMenu(d)).name = 'Cola';
  assert.equal(check.menuProblems(drink).filter(p => /"name":"Cola".* differs from the observed/.test(p)).length, 1, 'a brand that is replaced');
  assert.deepEqual([check.placeProblems(input), check.menuProblems(input)], [[], []]);
});

test('Catalogue a photo on a dish it does not show, without a reviewed subject, or without a word on the choices it does not show, is found', () => {
  const moved = copy();
  const photo = moved.photos.photos.find(p => p.file === 'mi-21.jpg');
  moved.seed.dishes.find(d => d.id === photo.id).name = 'Specialty Veggie Quesadilla';
  assert.ok(check.photoProblems(moved).some(p => p.startsWith('mi-21.jpg shows cheese quesadillas, not Specialty Veggie Quesadilla')));
  const unknown = copy(); unknown.photos.photos.find(p => p.file === 'r-3.jpg').file = 'r-7.jpg';
  assert.deepEqual(check.photoProblems(unknown), ['r-7.jpg: no reviewed subject, so it cannot be shown']);
  const restaurant = copy(); restaurant.photos.photos.find(p => p.file === 'r-3.jpg').id = 'r-5';
  assert.ok(check.photoProblems(restaurant).some(p => p.startsWith('r-3.jpg shows a Greek salad')));
  const files = new Set(input.photos.photos.map(p => p.file));
  assert.deepEqual(Object.keys(check.SHOWS).filter(file => !files.has(file)), []);
  const choice = copy(), beef = choice.photos.photos.find(p => p.file === 'mi-214.jpg'), dish = choice.seed.dishes.find(d => d.id === 'mi-214');
  assert.deepEqual(dish.option_groups[0].options.filter(o => !beef.not_with_options.includes(o.id)).map(o => o.name), ['Broccoli'], 'the beef with broccoli is shown with broccoli only');
  delete beef.not_with_options;
  assert.deepEqual(check.photoProblems(choice), ['mi-214.jpg: its record does not say with which choices of Beef With Broccoli /String Beans Or Green Pepper (mi-214) it is not shown']);
  for (const id of ['mi-360', 'mi-607']) assert.ok(files.has(id + '.jpg') && !input.photos.gaps.some(g => g.id === id), id + ' has a photo and is no gap');
  const candle = input.photos.photos.find(p => p.id === 'mi-607'), digits = input.seed.dishes.find(d => d.id === 'mi-607').option_groups[0].options;
  assert.deepEqual(digits.filter(o => !candle.not_with_options.includes(o.id)).map(o => o.name), ['1'], 'the golden candle is shown with the digit 1 only');
});

test('Catalogue provenance marks in COVERAGE that disagree with the data are found', () => {
  const rating = copy('coverage'); const row = rating.coverage.catalog.restaurants[0];
  row.real = row.real.filter(f => f !== 'rating'); row.synthetic = ['rating', ...row.synthetic];
  assert.ok(check.markProblems(rating).some(p => /^r-1: rating marked not real/.test(p)));
  const hours = copy('seed'); hours.seed.restaurants[0].hours.mon = [['09:00', '21:00']];
  assert.ok(check.markProblems(hours).some(p => /^r-1: hours marked real, but 1 days differ/.test(p)));
  const unrated = copy('seed');
  unrated.seed.restaurants[2].rating = { average: 4.7, count: 96 };
  assert.ok(check.markProblems(unrated).some(p => /^r-3: the page showed no rating, but the App holds one$/.test(p)));
  const marked = copy('coverage'); marked.coverage.catalog.restaurants[2].synthetic = ['rating', ...marked.coverage.catalog.restaurants[2].synthetic];
  assert.ok(check.markProblems(marked).some(p => /^r-3: rating is marked synthetic/.test(p)));
  const menu = copy('coverage'); menu.coverage.catalog.menu_over_time.steps += 1;
  assert.ok(check.markProblems(menu).some(p => /^the menu over time: the rows add up to/.test(p)));
  const described = copy('coverage'); described.coverage.catalog.descriptions_over_time.events += 1;
  assert.ok(check.markProblems(described).some(p => /^descriptions over time: the rows add up to/.test(p)));
  const timed = copy('coverage'); timed.coverage.catalog.hours_over_time.restaurant_days += 1;
  assert.ok(check.markProblems(timed).some(p => /^hours over time: COVERAGE says/.test(p)));
  const rated = copy('coverage'); rated.coverage.catalog.ratings_over_time.events += 1;
  assert.ok(check.markProblems(rated).some(p => /^ratings over time: COVERAGE says/.test(p)));
  const fee = copy('coverage'); fee.coverage.catalog.restaurants[3].synthetic = fee.coverage.catalog.restaurants[3].synthetic.filter(f => f !== 'delivery_fee_cents');
  assert.ok(check.markProblems(fee).includes('r-4: delivery_fee_cents is not marked synthetic'));
  const real = copy('coverage'); real.coverage.catalog.restaurants[1].real = real.coverage.catalog.restaurants[1].real.filter(f => f !== 'street');
  assert.deepEqual(check.markProblems(real), ['r-2: street is not marked real, or is not the one its page shows']);
  const placeholders = copy('coverage'); placeholders.coverage.catalog.dishes.without_description += 1;
  assert.ok(check.markProblems(placeholders).some(p => /without a description in COVERAGE/.test(p)));
  const policy = copy('menus'); delete policy.menus.text_policy;
  assert.deepEqual(check.sourceProblems(policy).filter(p => /text.policy/.test(p)), ['dataset/menus.json: "text_policy" does not say that the descriptions are rewritten', 'COVERAGE: the text policy is not the one of dataset/menus.json']);
  for (const id of ['src-r1-2026-12-08', 'src-r6-2025-12-20']) {
    const licence = copy('dataset'), cited = licence.dataset.sources.find(s => s.source_id === id); cited.license = 'No licence stated on the store page';
    assert.deepEqual(check.sourceProblems(licence).filter(p => /licence line/.test(p)), ['contribution/dataset.json ' + cited.source_id + ': the licence line does not say "descriptions rewritten in this package\'s own words"']);
  }
});

test('Catalogue the dataset on the represented date carries the observed prices, and earlier prices differ only where an observed change says so', () => {
  const ids = input.seed.dishes.map(d => d.id);
  const december = new Set(ids.slice(0, input.menus.dishes.length));
  const seen = new Map(input.menus.dishes.map((d, i) => [ids[i], d.price_cents]));
  const at = asOf(SELECTED);
  assert.deepEqual([at.data.restaurants, at.data.dishes], [heldAt(SELECTED).restaurants, heldAt(SELECTED).dishes]);
  assert.equal(at.data.dishes.filter(d => december.has(d.id) && seen.get(d.id) !== d.price_cents).length, 0);
  assert.equal(at.data.dishes.filter(d => december.has(d.id)).length, input.menus.dishes.length);
  const { PRICE_CHANGES } = require('../dataset/generate.cjs');
  const changed = new Set(PRICE_CHANGES.filter(([date]) => date < input.menus.represented_date).map(([, id]) => id));
  const latest = new Map(input.seed.dishes.map(d => [d.id, d.price_cents]));
  const differ = input.base.dishes.filter(d => latest.get(d.id) !== d.price_cents).map(d => d.id);
  assert.deepEqual(new Set(differ), changed);
  assert.ok(PRICE_CHANGES.every(([, id]) => ['r-1', 'r-2', 'r-4', 'r-6'].includes(input.seed.dishes.find(d => d.id === id).restaurant_id)), 'no price of a restaurant without an earlier copy changes');
});

test('Catalogue the replayed state is what every observation shows, at noon and at the end of its own date, in dishes, sections, names, descriptions, prices, hours and rating', () => {
  assert.equal(OBSERVATIONS.length, 24);
  for (const at of [noonOf, nightOf]) {
    const problems = OBSERVATIONS.flatMap(o => observationProblems(o, heldAt(at(o.date)), at(o.date)));
    assert.deepEqual([problems.length, problems.slice(0, 5)], [0, []]);
  }
  for (const list of Object.values(observed.timeline(input.menus))) {
    for (let i = 1; i < list.length; i++) {
      assert.ok(lib.localDate(list[i].from) > list[i - 1].date, list[i].source_id + ' takes effect on ' + list[i].from + ', not after the observation of ' + list[i - 1].date);
      assert.ok(lib.localDate(list[i].from) <= list[i].date, list[i].source_id + ' takes effect after its own date');
    }
  }
  assert.deepEqual([observed.middle('2025-10-18', '2025-10-19'), observed.middle('2025-10-17', '2025-10-19'), observed.middle('2025-12-31', '2026-01-01')], ['2025-10-19', '2025-10-18', '2026-01-01']);
});

test('Catalogue each archived copy gives its restaurant\'s prices on its date, changes on the rule\'s date, and keeps unlisted dishes out of orders', () => {
  const { PRICE_CHANGES, OBSERVED } = require('../dataset/generate.cjs');
  const { middle } = require('../dataset/observed.cjs');
  assert.deepEqual(input.menus.earlier.map(e => [e.restaurant_id, e.represented_date]),
    [['r-1', '2025-05-14'], ['r-6', '2025-07-11'], ['r-4', '2025-10-17'], ['r-2', '2025-10-18'], ['r-2', '2025-10-19'], ['r-6', '2025-10-19'], ['r-2', '2025-10-20'], ['r-4', '2025-10-24'], ['r-4', '2025-10-28'], ['r-4', '2025-11-01'],
     ['r-6', '2025-12-20'], ['r-2', '2025-12-24'], ['r-2', '2026-02-07'], ['r-1', '2026-02-22'], ['r-2', '2026-02-22'], ['r-2', '2026-03-06'], ['r-6', '2026-04-25'], ['r-4', '2026-06-01']]);
  assert.equal(middle('2025-07-11', '2025-10-19'), '2025-08-30');
  assert.equal(middle('2025-12-20', '2026-04-25'), '2026-02-21');
  assert.equal(middle('2026-04-25', '2026-12-08'), '2026-08-16');
  assert.equal(middle('2026-02-22', '2026-12-08'), '2026-07-16');
  const ids = input.seed.dishes.map(d => d.id);
  const priceOf = e => { const out = new Map(); for (const row of e.rows) for (const i of row.december) out.set(ids[i], row.price_cents); return out; };
  const december = new Map(input.seed.dishes.map(d => [d.id, d.price_cents]));
  for (const e of input.menus.earlier) {
    const rest = input.menus.earlier.filter(x => x.restaurant_id === e.restaurant_id).sort((a, b) => a.represented_date < b.represented_date ? -1 : 1);
    const k = rest.findIndex(x => x.represented_date === e.represented_date);
    const next = rest[k + 1] || null;
    const listed = priceOf(e), after = next ? priceOf(next) : december;
    const nextDate = next ? next.represented_date : input.menus.represented_date;
    const rule = middle(e.represented_date, nextDate);
    const state = heldAt(noonOf(e.represented_date));
    assert.ok(listed.size > 0);
    for (const [id, price] of listed) assert.equal(state.dishes.find(d => d.id === id).price_cents, price, e.restaurant_id + ' ' + id);
    const moved = [...listed].filter(([id, price]) => after.has(id) && price !== after.get(id)).map(([id]) => id).sort();
    assert.deepEqual(PRICE_CHANGES.filter(([date, id]) => date === rule && listed.has(id)).map(([, id]) => id).sort(), moved, e.restaurant_id + ' ' + e.represented_date);
    const copied = OBSERVED.listedOn(e.restaurant_id, e.represented_date);
    const mine = input.seed.dishes.filter(d => d.restaurant_id === e.restaurant_id).map(d => d.id);
    const unlisted = mine.filter(id => !copied.has(id));
    assert.ok(unlisted.every(id => !OBSERVED.orderable(id, noonOf(e.represented_date))));
    assert.ok([...copied].every(id => OBSERVED.orderable(id, noonOf(e.represented_date))));
    const shown = new Set(state.dishes.filter(d => onMenu(d) && mine.includes(d.id)).map(d => d.id));
    assert.equal(copied.size, e.dishes, e.restaurant_id + ' ' + e.represented_date + ' dish count');
    assert.deepEqual([...shown].sort(), [...copied].sort(), e.restaurant_id + ' ' + e.represented_date + ': the App holds exactly the copy\'s dishes');
    assert.equal(rule > e.represented_date, true);
  }
  const early = [...input.full.orders, ...input.seed.orders].flatMap(o => o.lines.filter(l => !OBSERVED.orderable(l.item_id, o.placed_at)).map(l => o.id + ' ' + l.item_id));
  assert.deepEqual(early, []);
});

test('Catalogue at each copy\'s date the App shows exactly the dishes that copy lists, in the store page, in search and in menu_items.get', () => {
  const { OBSERVED } = require('../dataset/generate.cjs');
  for (const e of input.menus.earlier) {
    const tag = e.restaurant_id + ' ' + e.represented_date;
    const now = noonOf(e.represented_date), data = heldAt(now);
    const f = fixture({ seed: lib.setAside(data).whole, now });
    const copied = OBSERVED.listedOn(e.restaurant_id, e.represented_date);
    const page = f.call('plateway.restaurants.get', { restaurant_id: e.restaurant_id });
    assert.deepEqual(page.menu.map(d => d.id).sort(), [...copied].sort(), tag + ': the store page');
    assert.equal(page.menu.length, e.dishes, tag + ': the store page lists ' + page.menu.length + ' dishes, the copy ' + e.dishes);
    const mine = data.dishes.filter(d => d.restaurant_id === e.restaurant_id);
    const off = mine.filter(d => !copied.has(d.id));
    assert.equal(off.length, mine.length - copied.size, tag);
    for (const d of off.slice(0, 20)) {
      assert.equal(f.call('plateway.menu_items.get', { item_id: d.id }).status, 'not_found', tag + ' ' + d.id);
      assert.equal(f.call('plateway.cart.add_item', { item_id: d.id, option_ids: [], quantity: 1 }).status, 'not_found', tag + ' ' + d.id);
      const others = mine.filter(x => copied.has(x.id) && x.name.toLowerCase().includes(d.name.toLowerCase()));
      if (others.length) continue;
      for (const address of ['a-1', 'a-2']) {
        const found = f.call('plateway.restaurants.search', { address_id: address, text: d.name }).restaurants || [];
        assert.ok(!found.some(r => r.id === e.restaurant_id), tag + ': search found ' + d.name);
      }
    }
    for (const id of [...copied].slice(0, 20)) assert.equal(f.call('plateway.menu_items.get', { item_id: id }).item.id, id, tag + ' ' + id);
    const rows = OBSERVED.governing(e.restaurant_id, now).listed;
    assert.equal(rows.size, copied.size, tag + ': the rows of the copy');
    const held = new Map(data.dishes.map(d => [d.id, d]));
    for (const [slot, row] of rows) {
      const dish = held.get(OBSERVED.ids[slot]);
      assert.equal(dish.section, row.section, tag + ' ' + dish.id + ': the section the copy shows');
      assert.equal(dish.name, row.name, tag + ' ' + dish.id + ': the name the copy shows');
    }
  }
});

test('Catalogue the real-share table counts nothing real before a restaurant\'s first observation, in fees or in dated records', () => {
  const share = input.coverage.real_share, first = Object.fromEntries(input.menus.restaurants.map(r => [r.restaurant_id, [r.collected_at, ...input.menus.earlier.filter(e => e.restaurant_id === r.restaurant_id).map(e => lib.instant(e.represented_date))].sort((a, b) => Date.parse(a) - Date.parse(b))[0]]));
  assert.equal(share.monthly.length, 24);
  for (const m of share.monthly) {
    const observed = Object.values(first).filter(at => Date.parse(at) <= Date.parse(m.at)).length;
    assert.equal(m.restaurants.observed_or_inferred, observed, m.month);
    assert.equal(m.restaurants.observed_or_inferred + m.restaurants.assumed, 6, m.month);
    assert.equal(m.restaurants.observed, OBSERVED_MONTHS[m.month] || 0, m.month + ' restaurants observed');
    assert.equal(m.delivery_fees.observed_or_inferred, 0);
    for (const k of ['orders', 'order_lines', 'refunds', 'ratings', 'line_reports', 'notices']) assert.equal(m[k].observed_or_inferred, 0, m.month + ' ' + k);
    if (observed === 0) for (const k of ['sections', 'dishes', 'menu_listing', 'descriptions', 'prices', 'hours', 'store_ratings']) assert.equal(m[k].observed_or_inferred, 0, m.month + ' ' + k);
    for (const kind of share.kinds) {
      const c = m[kind.key];
      assert.equal(c.observed_or_inferred, c.observed + c.inferred, m.month + ' ' + kind.key);
      assert.ok(c.observed_or_inferred + c.assumed <= c.total, m.month + ' ' + kind.key);
    }
  }
  for (const m of share.monthly) assert.equal(m.catalog_values.observed > 0, Object.hasOwn(OBSERVED_MONTHS, m.month), m.month + ' has an observation');
  const withCopy = new Set([input.menus.represented_date, ...input.menus.earlier.map(e => e.represented_date)].map(date => date.slice(0, 7)));
  assert.deepEqual([...withCopy].filter(month => !Object.hasOwn(OBSERVED_MONTHS, month)).sort(), [],
    'every month with a copy has a restaurant whose 15th a copy of that month governs');
  assert.deepEqual(share.monthly.filter(m => m.month === '2025-10').map(m => [m.restaurants.observed, m.restaurants.inferred, m.restaurants.assumed]), [[1, 1, 4]],
    'the first copies of r-2 and r-4 were taken after October 15, so the 15th still carries their values back and counts as assumed');
  const december = share.monthly.at(-1);
  const derivedInDecember = input.coverage.catalog.prices_derived.dishes.filter(x => x.shown_on === input.menus.represented_date).length;
  assert.equal(derivedInDecember, 6, 'the unit prices the December pages show only as a two-for offer');
  assert.equal(december.prices.derived, derivedInDecember, 'December counts those prices as derived, not observed');
  assert.deepEqual([december.dishes, december.prices, december.menu_listing, december.hours, december.store_ratings, december.service_fee_rate].map(x => x.observed_or_inferred),
    [input.menus.dishes.length, input.menus.dishes.length - 3 - derivedInDecember, input.seed.dishes.length, 42, 6, 6]);
  assert.deepEqual([december.dishes.inferred, december.prices.inferred, december.service_fee_rate.inferred], [0, 0, 0]);
  const window = share.window;
  for (const key of Object.keys(window)) for (const field of ['observed', 'inferred', 'assumed', 'observed_or_inferred', 'total']) {
    assert.equal(window[key][field], share.monthly.reduce((sum, m) => sum + m[key][field], 0), key + ' ' + field);
  }
  assert.ok(window.catalog_values.observed < window.catalog_values.observed_or_inferred, 'the observed total is smaller than the observed and the inferred together');
});

const printedPrice = row => !row.notes.some(n => n.startsWith('price: no price shown'));
const offerPrice = row => row.notes.some(n => n.startsWith('price: shown as a two-for offer'));
const pickupPrice = row => row.notes.includes('price: seen only with Pickup chosen');

test('Catalogue a dish shown without a price is refused like an unavailable dish unless its page calls it free, on every observed date', () => {
  const seen = { free: new Set(), refused: new Set() };
  for (const o of OBSERVATIONS) {
    const rows = o.rows.filter(row => !printedPrice(row));
    if (!rows.length) continue;
    const at = noonOf(o.date), data = { ...heldAt(at), cart: { restaurant_id: null, lines: [] } };
    const f = fixture({ seed: data, now: at });
    for (const row of rows) {
      const dish = data.dishes.find(d => d.restaurant_id === o.restaurant_id && onMenu(d) && d.section === row.section && d.name === row.name);
      const out = f.call('plateway.cart.add_item', { item_id: dish.id, option_ids: [], quantity: 1 }), tag = dish.id + ' on ' + o.date;
      assert.equal(dish.price_cents, 0, tag);
      if (/^Free\b/.test(row.section)) { assert.equal(out.status, 'committed', tag); seen.free.add(dish.id); continue; }
      assert.deepEqual([out.status, out.message], ['item_unavailable', dish.name + ' is unavailable.'], tag + ': a dish with no price is not sold at $0.00');
      assert.equal(f.call('plateway.menu_items.get', { item_id: dish.id }).item.available, false, tag);
      seen.refused.add(dish.id);
    }
  }
  assert.deepEqual([[...seen.free].sort(), [...seen.refused].sort()], [['mi-461', 'mi-462'], ['mi-1167', 'mi-882']]);
  const zero = [...input.full.orders, ...input.seed.orders].flatMap(o => o.lines.filter(l => seen.refused.has(l.item_id)));
  assert.deepEqual(zero, [], 'no order holds a dish that was never priced');
});

test('Catalogue a month counts a price as real only where the governing page or copy prints that price, and an offer price apart', () => {
  const lines = observed.timeline(input.menus);
  for (const m of input.coverage.real_share.monthly) {
    let real = 0, derived = 0;
    for (const line of Object.values(lines)) {
      const governing = observed.governing(line, m.at), assumed = Date.parse(m.at) < Date.parse(line[0].at);
      for (const row of governing.listed.values()) {
        if (offerPrice(row) || pickupPrice(row)) derived += 1;
        else if (!assumed && printedPrice(row)) real += 1;
      }
    }
    assert.deepEqual([m.prices.observed_or_inferred, m.prices.derived], [real, derived], m.month);
  }
});

test('Catalogue every price and price change is classed by the notes of the rows it comes from, and the texts that count them are written from that', () => {
  const { PRICE_CHANGES } = require('../dataset/generate.cjs');
  const offers = OBSERVATIONS.flatMap(o => o.rows.filter(offerPrice).map(row => [o.restaurant_id, o.date, row.section, row.name].join(' | ')));
  const dishes = new Set(offers.map(x => x.split(' | ').filter((_, i) => i !== 1).join(' | ')));
  const c = input.coverage.catalog;
  assert.deepEqual([c.prices_derived.count, c.prices_derived.distinct_dishes, c.prices_derived.observations], [offers.length, dishes.size, new Set(offers.map(x => x.split(' | ').slice(0, 2).join())).size]);
  const derived = PRICE_CHANGES.filter(x => x[4] === 'derived').map(x => x.slice(0, 4));
  assert.deepEqual(derived, [['2026-02-15', 'mi-431', 450, 500], ['2026-02-15', 'mi-432', 450, 500], ['2026-02-15', 'mi-433', 450, 500], ['2026-02-28', 'mi-155', 4295, 5995], ['2026-07-22', 'mi-155', 5995, 6195]], 'the changes into an offer-derived price, and those into and out of a price seen only with Pickup chosen');
  const e = c.earlier_prices;
  assert.deepEqual([e.changes, e.observed_changes, e.derived_changes], [PRICE_CHANGES.length, PRICE_CHANGES.length - derived.length, derived.length]);
  assert.equal(e.observed_changes + e.derived_changes, e.changes);
  const offerMonths = input.coverage.real_share.monthly.reduce((sum, m) => sum + m.prices.derived, 0);
  const stated = [...input.coverage.real_share.derived_prices.matchAll(/(\d+) dishes of (r-\d) in (?:all )?(\d+) months/g)].map(m => [m[2], Number(m[1]), Number(m[3])]);
  assert.deepEqual(stated, [['r-2', 3, 1], ['r-3', 6, 24], ['r-4', 8, 7]]);
  assert.equal(stated.reduce((sum, [, n, months]) => sum + n * months, 0) + input.coverage.real_share.derived_pickup_only, offerMonths, 'the two sentences add up to the derived cells of the table');
  assert.equal(priceNote(input.menus), 'Six restaurants have their whole menu, at the prices of their own store pages, with three exceptions: four dishes had no printed price, seventeen dishes were priced at some point only in a two-for offer, and 39 dishes only with Pickup chosen. Prices before a store’s first page are carried back from it. Every other restaurant has up to four dishes from its DoorDash card or from the top of its DoorDash page, at the prices printed there.');
  const appJs = require('node:fs').readFileSync(require('node:path').join(__dirname, '../gui/src/app.js'), 'utf8');
  assert.equal(withNote(appJs, input.menus), appJs, 'the footer carries the note the menus give');
  const fewer = copy(); fewer.menus.dishes.find(offerPrice).notes = [];
  assert.notEqual(withNote(appJs, fewer.menus), appJs, 'a changed note changes the footer');
});

const FISH = /\b(fish|salmon|tuna|bass|cod|trout|sole|snapper|grouper|halibut|sardines?|mackerel|herring|tilapia|swordfish|pompano|roe|caviar|flounder|catfish|eels?|anchov(?:y|ies)|haddock|monkfish|perch|pike|carp|sturgeon|turbot|unagi)\b/i;
const CRUSTACEAN = /\b(shrimps?|prawns?|crabs?|crabmeat|lobster(?! tail)|crayfish|crawfish|langoustines?|krill|shellfish|seafood)\b/i;

test('Catalogue a dish that names a fish or a crustacean anywhere in the window declares it', () => {
  const texts = require('../dev/catalogue.cjs').windowTexts(input.menus);
  const lacking = [];
  let fish = 0, crustacean = 0;
  input.seed.dishes.forEach((d, i) => {
    const words = texts[i].map(row => row.name + ' ' + (row.description || '')).join(' ');
    if (/\bvegan\b/i.test(words)) return;
    const { contains, may_contain } = allergensOf(d), declared = [...contains, ...may_contain];
    if (FISH.test(words)) { fish += 1; if (!declared.includes('fish')) lacking.push(d.id + ' ' + d.name + ': fish'); }
    if (CRUSTACEAN.test(words)) { crustacean += 1; if (!declared.includes('crustacean shellfish')) lacking.push(d.id + ' ' + d.name + ': crustacean shellfish'); }
  });
  assert.deepEqual(lacking, []);
  assert.ok(fish > 20 && crustacean > 80, fish + ' dishes name a fish, ' + crustacean + ' a crustacean');
});

test('Catalogue the menu, descriptions, hours, ratings and the service fee follow the archived copies over the window', () => {
  const { AVAILABILITY, SYNTHETIC_AVAILABILITY, OBSERVED_LISTING, OBSERVED_HOURS, OBSERVED_RATINGS, OBSERVED_DESCRIPTIONS, OBSERVED_SECTIONS, OBSERVED_NAMES } = require('../dataset/generate.cjs');
  const LISTING_DATES = ['2025-08-30', '2025-10-03', '2025-10-19', '2025-10-20', '2025-10-30', '2025-11-19', '2025-11-21', '2026-01-15', '2026-02-15', '2026-02-21', '2026-02-28', '2026-07-16', '2026-07-22', '2026-08-16', '2026-09-04'];
  const DESCRIPTION_DATES = ['2025-08-30', '2025-09-30', '2025-10-03', '2025-11-21', '2025-12-13', '2026-02-15', '2026-02-21', '2026-02-24', '2026-07-16', '2026-07-22', '2026-08-16', '2026-09-04'];
  const RATING_DATES = ['2025-08-30', '2025-10-03', '2025-10-19', '2025-10-20', '2025-10-26', '2025-10-30', '2025-11-19', '2025-11-21', '2026-01-15', '2026-02-14', '2026-02-15', '2026-02-21', '2026-02-28', '2026-07-16', '2026-07-22', '2026-08-16', '2026-09-04'];
  assert.equal(SYNTHETIC_AVAILABILITY.length, 8);
  assert.equal(AVAILABILITY.length, SYNTHETIC_AVAILABILITY.length);
  assert.equal(OBSERVED_LISTING.length, 526);
  assert.equal(OBSERVED_DESCRIPTIONS.length, 751);
  assert.equal(OBSERVED_HOURS.length, 5);
  assert.equal(OBSERVED_RATINGS.length, 17);
  assert.equal(OBSERVED_SECTIONS.length, 296);
  assert.equal(OBSERVED_NAMES.length, 3);
  assert.deepEqual([...new Set(OBSERVED_LISTING.map(([date]) => date))].sort(), LISTING_DATES);
  assert.deepEqual([...new Set(OBSERVED_DESCRIPTIONS.map(([date]) => date))].sort(), DESCRIPTION_DATES);
  assert.deepEqual(OBSERVED_HOURS.map(([date]) => date), ['2025-08-30', '2025-10-03', '2025-11-19', '2026-02-15', '2026-02-21']);
  assert.deepEqual(OBSERVED_RATINGS.map(([date]) => date), RATING_DATES);
  assert.deepEqual([...new Set(OBSERVED_SECTIONS.map(([date]) => date))].sort(), ['2025-08-30', '2025-09-30', '2025-10-03', '2025-11-19', '2026-02-21', '2026-06-14', '2026-08-16']);
  assert.deepEqual(OBSERVED_NAMES.map(([date]) => date), ['2025-11-19', '2026-02-21', '2026-02-21']);
  const owner = Object.fromEntries(input.seed.dishes.map(d => [d.id, d.restaurant_id]));
  for (const [, id] of OBSERVED_LISTING) assert.ok(['r-1', 'r-2', 'r-4', 'r-6'].includes(owner[id]), id);
  for (const [, id] of OBSERVED_DESCRIPTIONS) assert.ok(['r-1', 'r-2', 'r-4', 'r-6'].includes(owner[id]), id);
  for (const [, id] of [...OBSERVED_SECTIONS, ...OBSERVED_NAMES]) assert.ok(['r-1', 'r-2', 'r-4', 'r-6'].includes(owner[id]), id);
  for (const [, id] of [...OBSERVED_HOURS, ...OBSERVED_RATINGS]) assert.ok(['r-1', 'r-2', 'r-4', 'r-6'].includes(id), id);
  const kinds = new Set(require('../dataset/lib.cjs').load().replay.steps.map(s => s.operation));
  for (const kind of ['menu_item.price_changed', 'menu_item.availability_changed', 'menu_item.listing_changed', 'menu_item.description_changed', 'menu_item.section_changed', 'menu_item.renamed', 'restaurant.hours_changed', 'restaurant.rating_changed']) assert.ok(kinds.has(kind), kind);
  for (const kind of ['menu_item.added', 'menu_item.removed']) assert.ok(!kinds.has(kind), kind);
  const start = asOf('2025-01-01T00:00:00-05:00').data, end = asOf('2026-12-31T23:59:00-05:00').data;
  const moved = { hours: [], rating: [] };
  for (const r of start.restaurants) {
    const later = end.restaurants.find(x => x.id === r.id);
    for (const field of ['hours', 'rating']) if (JSON.stringify(r[field]) !== JSON.stringify(later[field])) moved[field].push(r.id);
  }
  assert.deepEqual(moved.hours, ['r-1', 'r-4', 'r-6']);
  assert.deepEqual(moved.rating, ['r-1', 'r-2', 'r-4', 'r-6']);
  const sections = new Map(start.dishes.map(d => [d.id, d.section]));
  const named = new Map(start.dishes.map(d => [d.id, d.name]));
  assert.equal(end.dishes.filter(d => sections.get(d.id) !== d.section).length, 161);
  assert.equal(end.dishes.filter(d => named.get(d.id) !== d.name).length, 3);
  for (const [field, list] of [['section', OBSERVED_SECTIONS], ['name', OBSERVED_NAMES]]) {
    const held = new Map(start.dishes.map(d => [d.id, d[field]]));
    for (const [date, id, before, after] of [...list].sort((x, y) => x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0)) {
      assert.equal(held.get(id), before, id + ' on ' + date + ': the ' + field + ' the change leaves is the one it held');
      held.set(id, after);
    }
    for (const [, id] of list) assert.equal(end.dishes.find(d => d.id === id)[field], held.get(id), id + ' holds the last ' + field + ' the copies show');
  }
  const before = new Map(start.dishes.map(d => [d.id, d.description]));
  assert.equal(end.dishes.filter(d => before.get(d.id) !== d.description).length, 415);
  assert.equal(start.dishes.filter(d => !onMenu(d)).length, 260);
  assert.equal(end.dishes.filter(d => !onMenu(d)).length, WITHDRAWN);
  assert.equal(start.dishes.filter(d => d.available === false).length, 2);
  assert.equal(start.dishes.length, input.seed.dishes.length);
  const { servicePercent, SERVICE_PERCENT, SERVICE_PERCENT_FROM, SERVICE_MINIMUM } = require('../src/pricing.cjs'), zoneAt = id => input.full.zones.find(z => z.id === input.full.addresses.find(a => a.id === id).zone_id);
  const [ownRate, ...moreRates] = new Set(input.full.zones.filter(z => input.full.restaurants.some(r => !r.popular && r.zones.some(x => x.zone_id === z.id))).map(z => z.service_fee_percent)), zone = { service_fee_percent: ownRate };
  assert.deepEqual(moreRates, [], 'the six restaurants deliver in one city');
  const rateOf = text => Number((text.match(/^(\d+)%/) || [])[1]);
  const printing = input.menus.earlier.filter(e => e.service_fee_shown !== null);
  assert.deepEqual(input.menus.earlier.filter(e => e.service_fee_shown === null).map(e => e.source_id), ['src-r6-2025-12-20'], 'one copy prints no rate');
  assert.deepEqual([...new Set(printing.map(e => rateOf(e.service_fee_shown)))], [SERVICE_PERCENT]);
  assert.deepEqual([...new Set(input.menus.restaurants.map(r => rateOf(r.service_fee_shown)))], [ownRate]);
  const change = observed.rateChange(input.collection.store_pages, SERVICE_PERCENT, ownRate);
  assert.deepEqual([change.last.date, change.last.name, change.first.date, change.first.name, change.day], ['2026-09-13', 'Chelsea Square Restaurant', '2026-09-26', 'Chirping Chicken', '2026-09-19'], 'the newest page of New York with the earlier rate, the oldest with the later one and the day between them');
  assert.ok(printing.every(e => e.represented_date < change.last.date) && input.menus.represented_date > change.first.date, 'no copy of the six restaurants is closer');
  assert.equal(SERVICE_PERCENT_FROM.slice(0, 10), change.day);
  assert.equal(observed.rateChange(input.collection.store_pages.filter(p => p.city !== 'New York'), SERVICE_PERCENT, ownRate), null);
  for (const e of input.menus.earlier) assert.equal(servicePercent(lib.instant(e.represented_date), zone), SERVICE_PERCENT, e.source_id);
  for (const e of printing) assert.equal(servicePercent(lib.instant(e.represented_date), zone), rateOf(e.service_fee_shown), e.restaurant_id + ' ' + e.represented_date);
  for (const r of input.menus.restaurants) assert.equal(servicePercent(r.collected_at, zone), rateOf(r.service_fee_shown), r.restaurant_id);
  const charged = new Set(input.full.orders.filter(o => o.fees.service_cents > SERVICE_MINIMUM).map(o => Math.round(o.fees.service_cents * 100 / o.lines.reduce((sum, l) => sum + l.subtotal_cents, 0))));
  assert.deepEqual([...charged].sort((a, b) => a - b), [SERVICE_PERCENT, ownRate]);
  for (const o of input.full.orders) {
    const subtotal = o.lines.reduce((sum, l) => sum + l.subtotal_cents, 0);
    assert.equal(o.fees.service_cents, Math.max(SERVICE_MINIMUM, Math.floor((2 * subtotal * servicePercent(o.placed_at, zoneAt(o.address_id)) + 100) / 200)), o.id);
  }
});

test('Catalogue a price that only a page with Pickup chosen shows is noted on its row and counted as derived, and no other price is', () => {
  const shownWith = new Map(input.menus.earlier.map(e => [e.source_id, e.order_type_shown]));
  assert.deepEqual([...shownWith].filter(([, type]) => type === 'Pickup').map(([id]) => id), ['src-r2-2025-10-19', 'src-r2-2025-10-20', 'src-r4-2025-10-28', 'src-r4-2025-11-01', 'src-r2-2026-03-06']);
  assert.deepEqual([...new Set(shownWith.values())].sort(), ['Delivery', 'Pickup']);
  const ids = input.seed.dishes.map(d => d.id), lines = observed.timeline(input.menus), alone = [];
  for (const list of Object.values(lines)) for (const o of list.filter(x => shownWith.get(x.source_id) === 'Pickup')) for (const [slot, row] of o.listed) {
    const delivered = list.some(x => shownWith.get(x.source_id) !== 'Pickup' && x.listed.has(slot) && x.listed.get(slot).price_cents === row.price_cents);
    assert.equal(pickupPrice(row), !delivered, o.source_id + ' ' + ids[slot]);
    if (!delivered) alone.push(o.source_id + ' ' + ids[slot] + ' ' + row.price_cents);
  }
  const listed = input.coverage.catalog.prices_pickup_only;
  assert.equal(alone.length, 39);
  assert.deepEqual(listed.dishes.map(d => d.source_id + ' ' + d.item_id + ' ' + d.price_cents).sort(), alone.sort());
  assert.deepEqual([listed.rows_on_them, listed.as_nearest_delivery_page, listed.other_price, listed.on_no_delivery_page], [927, 888, 1, 38]);
  assert.deepEqual(listed.dishes.filter(d => d.nearest_delivery_page).map(d => [d.item_id, d.price_cents, d.nearest_delivery_price_cents]), [['mi-155', 5995, 4295]]);
  const months = input.coverage.real_share.monthly.reduce((sum, m) => sum + Object.values(lines).reduce((n, list) => n + [...observed.governing(list, m.at).listed.values()].filter(pickupPrice).length, 0), 0);
  assert.equal(input.coverage.real_share.derived_pickup_only, months);
  const silent = copy(); silent.menus.earlier.find(e => e.source_id === 'src-r2-2026-03-06').rows.find(pickupPrice).notes = [];
  assert.match(check.menuProblems(silent).join('\n'), /no page with Delivery chosen shows this price, and the row does not say so/);
  const wrong = copy(); wrong.menus.earlier.find(e => e.source_id === 'src-r2-2025-10-19').rows[0].notes.push('price: seen only with Pickup chosen');
  assert.match(check.menuProblems(wrong).join('\n'), /the row says that only a Pickup page shows this price, but a page with Delivery chosen does/);
  const untold = copy(); delete untold.menus.earlier[0].order_type_shown;
  assert.match(check.menuProblems(untold).join('\n'), /src-r1-2025-05-14: no word on whether the page was seen with Delivery or with Pickup chosen/);
});

test('Catalogue every dish whose price its page prints with a plus carries the mark in every seed, no other dish does, and the check sees a lost or an added one', () => {
  const told = d => d.notes.some(n => n.startsWith('price: shown with a plus')), printed = input.menus.dishes.filter(told), onCard = input.places.restaurants.flatMap(r => (r.popular || []).filter(pair => pair[2]).map(([name, cents]) => [r.id, name, cents]));
  assert.deepEqual([printed.length, onCard], [8, ['Wings', 'Mixed', 'Boneless'].map(name => ['r-2257', name, 2399])]);
  const rows = input.coverage.catalog.prices_with_a_plus.dishes;
  assert.deepEqual(rows.map(d => [d.restaurant_id, d.name, d.price_cents]), [...printed.map(d => [d.restaurant_id, d.name, d.price_cents]), ...onCard]);
  for (const seed of ['seed', 'base', 'full']) assert.deepEqual(allDishes(input[seed]).filter(d => 'price_with_plus' in d).map(d => [d.id, d.price_with_plus]), rows.map(d => [d.item_id, true]), seed);
  for (const copied of input.menus.earlier) for (const row of copied.rows.filter(told)) assert.ok(told(input.menus.dishes[row.december[0]]), copied.source_id + ' ' + row.name);
  const lost = copy(), marked = lost.seed.dishes.find(d => d.price_with_plus); delete marked.price_with_plus;
  assert.match(check.menuProblems(lost).join('\n'), new RegExp('^' + marked.id + ': .* differs from the observed .*price_with_plus', 'm'));
  const added = copy(); added.seed.dishes.find(d => !d.price_with_plus).price_with_plus = true;
  assert.equal(check.menuProblems(added).filter(line => /differs from the observed/.test(line)).length, 1);
  const early = copy(); early.base.dishes.find(d => d.price_with_plus).price_with_plus = undefined;
  assert.match(check.menuProblems(early).join('\n'), /^dataset\/base\.json: the prices with a plus are those of mi-36, /);
  const card = copy(); card.seed.restaurants.find(r => r.id === 'r-2257').popular[0].pop();
  assert.match(check.placeProblems(card).join('\n'), /r-2257/);
});

test('Catalogue no description holds Markdown or speaks of a picture that the App does not have', () => {
  const marks = /[*_`~#]{2}|\]\(|<[a-z]/i, pictures = /\b(?:picture|photo|image)/i;
  const texts = [...input.seed.dishes, ...input.menus.dishes, ...input.menus.earlier.flatMap(e => e.rows)].map(d => d.description || '');
  assert.deepEqual(texts.filter(t => marks.test(t) || pictures.test(t)), []);
  for (const [text, said] of [['Rice and **chicken**.', 'holds markup'], ['The naan in the picture is not in the box.', 'speaks of a picture']]) {
    const changed = copy(); changed.seed.dishes[0].description = text;
    assert.ok(check.menuProblems(changed).some(p => p.startsWith('fixture ' + changed.seed.dishes[0].id + ': the description ' + said)), said);
  }
  const cut = row => row.notes.includes("description: a sentence about the page's picture left out");
  assert.deepEqual([input.menus.dishes.filter(cut).map(d => d.name), input.menus.earlier.flatMap(e => e.rows).filter(cut).length],
    [['Boneless Chicken Biryani', 'Vegetarian Paneer Biryani', 'Lamb Biryani', 'Spiced Shrimp Biryani', 'Bone-In-Goat Biryani', 'Bone-In-Chicken Biryani'], 23]);
});

const DECLARED = {
  'mi-35': ['milk'], 'mi-48': [], 'mi-57': ['egg', 'wheat', 'soybeans'], 'mi-115': ['wheat'], 'mi-165': ['milk', 'wheat'], 'mi-492': ['milk', 'egg', 'wheat'], 'mi-502': ['milk', 'egg', 'wheat', 'tree nuts'], 'mi-514': ['milk', 'egg', 'wheat'],
  'mi-524': ['wheat'], 'mi-532': ['milk', 'egg', 'wheat'], 'mi-566': ['milk', 'egg', 'tree nuts'], 'mi-567': ['milk', 'egg', 'tree nuts'], 'mi-570': ['milk', 'egg', 'tree nuts'], 'mi-575': ['milk', 'egg', 'tree nuts'], 'mi-581': ['milk', 'egg', 'tree nuts'],
  'mi-591': ['milk', 'egg', 'wheat', 'tree nuts'], 'mi-596': ['milk', 'egg', 'wheat', 'tree nuts'], 'mi-597': [], 'mi-598': [], 'mi-614': [], 'mi-652': ['milk'], 'mi-669': ['wheat', 'fish'], 'mi-714': [],
  'mi-845': [], 'mi-846': ['milk'], 'mi-847': ['crustacean shellfish'], 'mi-848': [], 'mi-849': [], 'mi-892': ['milk', 'wheat'], 'mi-955': ['wheat'], 'mi-987': ['egg', 'wheat'], 'mi-997': ['milk', 'egg', 'wheat'],
  'mi-1021': [], 'mi-1140': ['milk', 'egg', 'wheat'], 'mi-1155': ['egg', 'wheat', 'soybeans'],
};
const MAY_CONTAIN = { 'mi-35': ['tree nuts'], 'mi-48': ['wheat'] };

test('Catalogue the dishes read one by one declare what is written here: coatings and baked goods, gluten-free on request, the vegan section, macarons and the biryanis', () => {
  const held = Object.fromEntries(input.seed.dishes.filter(d => Object.hasOwn(DECLARED, d.id)).map(d => [d.id, allergensOf(d)]));
  assert.deepEqual(held, Object.fromEntries(Object.entries(DECLARED).map(([id, contains]) => [id, { contains, may_contain: MAY_CONTAIN[id] || [] }])));
});
