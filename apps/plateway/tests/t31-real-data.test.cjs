'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const tool = require('../evidence/tools/real-data.cjs');
const lib = require('../dataset/lib.cjs');
const { collectedPages } = require('../dataset/observed.cjs');
const { fixture } = require('./harness.cjs');

const root = path.resolve(__dirname, '..');
const text = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const read = rel => JSON.parse(text(rel));
const built = tool.build();
const { cov, menus, places, collection } = built;
const labels = read('evidence/data/labels.json'), manifest = read('evidence/data/real-data.json');
const VIEWS = [...tool.SEEDS, tool.CARDS, tool.MONTHS].map(s => s.view);
const views = VIEWS.map(read), [cards, month] = views.slice(-2);
const rowsOf = kind => views.map(v => tool.dig(v, tool.SHAPE[kind].path).map(r => String(r[tool.SHAPE[kind].id_field])));
const labelOf = id => labels[id].label;

test('Real data the manifest, the labels, the four view files and the page of record kinds are what the delivered files give', () => {
  assert.deepEqual(Object.keys(built.files), [...VIEWS, 'evidence/data/labels.json', 'evidence/data/real-data.json', 'evidence/data/record-kinds.md']);
  for (const [rel, wanted] of Object.entries(built.files)) assert.ok(text(rel) === wanted, rel + ' differs; run node evidence/tools/real-data.cjs');
});

test('Real data each seed\'s view turns back into the delivered seed, value by value, and a changed value is seen', () => {
  tool.SEEDS.forEach((source, i) => {
    const seed = read(source.from);
    assert.deepEqual(tool.seedOf(structuredClone(views[i]), cards), seed, source.view);
    assert.deepEqual([views[i].derived_from, manifest.derived_sha256[source.from]], [source.from, lib.sha256(source.from)]);
    for (const change of [v => { v.dishes[0].price_cents++; }, v => { v.restaurants[0].hours.mon = []; }, v => { v.order_lines[0].quantity++; }, v => { v.refunds.pop(); }, v => { v.line_reports[0].kind = 'x'; }, v => { v.ratings[0].stars = 6; }, v => { v.holders[0].name = 'x'; }, v => { v.notices.pop(); }]) {
      const broken = structuredClone(views[i]);
      change(broken);
      assert.notDeepEqual(tool.seedOf(broken, cards), seed);
    }
    for (const change of [c => { c.dishes[0].price_cents++; }, c => { c.dishes[1].name = 'x'; }, c => { c.dishes.pop(); }, c => { delete c.dishes.find(d => d.price_with_plus).price_with_plus; }, c => { c.restaurants[0].cuisines = []; }]) {
      const broken = structuredClone(cards);
      change(broken);
      assert.notDeepEqual(tool.seedOf(structuredClone(views[i]), broken), seed);
    }
  });
});

test('Real data the by-month file holds what the replayed dataset holds on the 15th, and its other values are those the seeds lack', () => {
  const base = read(lib.FILES.base), steps = read(lib.FILES.replay).steps;
  for (const when of ['2025-03-15', '2025-10-15', '2026-12-15']) {
    const { data } = lib.replay(base, steps, lib.localIso(when, 12 * 60 + 1));
    const listed = data.dishes.filter(d => d.listed !== false).map(d => [d.restaurant_id, d.section, d.id, d.price_cents].join('|')).sort();
    assert.deepEqual(month.menu_sections.filter(s => s.date === when).flatMap(s => s.dishes.map(([id, cents]) => [s.restaurant_id, s.section, id, cents].join('|'))).sort(), listed, when);
    assert.deepEqual(data.restaurants.filter(r => r.popular), base.restaurants.filter(r => r.popular), 'no event changes a listed restaurant');
    for (const r of data.restaurants.filter(x => !x.popular)) {
      assert.deepEqual(Object.fromEntries(month.opening_hours.filter(h => h.date === when && h.restaurant_id === r.id).map(h => [h.day, h.hours])), r.hours);
      assert.deepEqual(month.store_ratings.find(x => x.date === when && x.restaurant_id === r.id).rating, r.rating);
      assert.equal(month.delivery_fees.find(x => x.date === when && x.restaurant_id === r.id).delivery_fee_cents, r.delivery_fee_cents || 0);
    }
  }
  const values = (v, out = new Set()) => { if (typeof v === 'string' || typeof v === 'number') out.add(v); else if (v && typeof v === 'object') Object.values(v).forEach(x => values(x, out)); return out; };
  const said = values(views);
  if (cards.dishes.some(d => d.price_with_plus)) said.add('+');
  for (const [file, ...cited] of [...tool.SEEDS.map(s => [s.from]), [lib.FILES.base], [lib.FILES.replay], ['dataset/menus.json', 'sources'], ['dataset/restaurants.json', 'pages', 'searches'], ['dataset/options.json']]) {
    const whole = read(file), records = Object.fromEntries(Object.entries(whole).filter(([key]) => !cited.includes(key)));
    assert.ok(cited.every(key => whole[key]), file);
    assert.deepEqual([...values(records)].filter(v => !said.has(v) && !/^[0-9a-f]{64}$/.test(v)), [], file + ' holds no value that the scans do not read');
  }
});

test('Real data every record has one label, no label is left over, and each names a declared page with its hash', () => {
  const kinds = Object.keys(tool.SHAPE), sets = kinds.map(k => new Set(rowsOf(k).flat()));
  assert.deepEqual(manifest.kinds.map(k => k.kind), kinds);
  assert.deepEqual([...new Set(sets.flatMap(s => [...s]))].sort(), Object.keys(labels).sort());
  assert.equal(sets.reduce((sum, s) => sum + s.size, 0), Object.keys(labels).length, 'no ID stands for two kinds');
  for (const k of kinds) for (const rows of rowsOf(k)) assert.equal(new Set(rows).size, rows.length, k + ' gives each record an ID of its own');
  const declared = new Map(read('contribution/dataset.json').sources.filter(s => s.kind === 'collected').map(s => [s.source_id, s])), hashes = new Set([...menus.sources.map(s => s.page_sha256), ...[...places.pages, ...places.searches, ...collection.store_pages, ...collection.tax_pages].map(p => p.sha256)]), pages = collectedPages(places, collection);
  for (const [id, l] of Object.entries(labels)) {
    if (l.label === 'synthetic') { assert.equal(l.source_id, undefined, id); continue; }
    if (l.label === 'filled') { assert.ok(declared.has(l.based_on), id); continue; }
    assert.ok(declared.has(l.source_id) && hashes.has(l.page_sha256), id + ' names a declared source and the hash of a page');
    if (l.label === 'mixed') assert.ok(l.fields.length && l.reason.length > 20, id + ' says what is not the page\'s');
  }
  const onCards = new Set(cards.dishes.map(d => d.id));
  assert.ok(onCards.size > 8000 && cards.restaurants.length > 2000);
  for (const id of [...rowsOf('restaurant').flat(), ...rowsOf('dish').flat()]) assert.equal(labelOf(id), onCards.has(id) ? 'real' : 'mixed', id);
  for (const c of places.cards) {
    const l = labels[c.id], own = [c.store_page, c.dishes_page, c.hours_page].filter(id => id && id !== c.page);
    assert.deepEqual([l.fields, l.page, l.source_id, l.page_sha256], [['prep_minutes', 'zones'], c.page, pages.get(c.page).source_id, pages.get(c.page).sha256], c.id);
    assert.deepEqual((l.also || []).map(x => [x.page, x.page_sha256]), [...new Set(own)].map(id => [id, pages.get(id).sha256]), c.id + ' names the other pages behind it');
    assert.deepEqual((l.also || []).flatMap(x => x.gives).sort(), [...(c.store_page && c.store_page !== c.page ? ['city', 'state', 'street'] : []), ...(c.dishes_page && c.dishes_page !== c.page ? ['popular'] : []), ...(c.hours_page && c.hours_page !== c.page ? ['hours'] : [])].sort(), c.id + ' says what they give');
  }
  const cardOf = new Map(places.cards.map(c => [c.id, c]));
  for (const d of cards.dishes) assert.equal(labels[d.id].page, cardOf.get(d.restaurant_id).dishes_page || cardOf.get(d.restaurant_id).page, d.id);
  for (const id of rowsOf('delivery_fee').flat()) assert.equal(labelOf(id), 'synthetic', id);
  const pickup = cov.catalog.prices_pickup_only, plus = cov.catalog.prices_with_a_plus;
  assert.deepEqual([pickup.count, plus.count, plus.on_the_cards], [39, 11, 3]);
  for (const { item_id: id } of pickup.dishes.filter(d => built.seeds[1].seed.dishes.find(x => x.id === d.item_id).listed === false)) assert.ok(labels[id].fields.includes('price_cents') && labels[id].reason.includes('the page shows it with Pickup chosen, and no page with Delivery chosen shows this price'), id);
  for (const { item_id: id } of plus.dishes) assert.ok(!(labels[id].fields || []).includes('price_cents') && (labels[id].reason || labels[id].note).includes('the page prints it with a plus, the price before options'), id);
  assert.deepEqual(cards.dishes.filter(d => d.price_with_plus).map(d => [d.id, labelOf(d.id)]), plus.dishes.slice(-3).map(d => [d.item_id, 'real']));
  for (const [id, l] of Object.entries(labels)) assert.ok(!/sold out\b.*price|marks the dish sold out/i.test(l.reason || ''), id + ' does not call a dish without a price sold out');
  for (const k of kinds.filter(x => !tool.PUBLIC.includes(x))) for (const id of rowsOf(k).flat()) assert.equal(labelOf(id), 'synthetic', id);
});

test('Real data the shares by month are those of the coverage report, and a number that differs is an error', () => {
  tool.agree(built.counts, cov);
  assert.equal(built.counts.length, cov.real_share.shown.monthly.length);
  const changed = structuredClone(built.counts);
  changed[9].prices.real++;
  assert.throws(() => tool.agree(changed, cov), /2025-10 prices/);
});

test('Real data the comparison with DoorDash\'s counts gives what the App\'s own search finds at the New York address, and beside it the restaurants of that cuisine', () => {
  const rows = cov.listed_restaurants.counts_on_doordash, f = fixture(), asked = { 'Over 4.5': { min_rating: 4.5 }, Fastest: { max_minutes: 30 } };
  const total = args => f.call('plateway.restaurants.search', args).total, everywhere = args => cov.listed_restaurants.cities.reduce((n, { city }) => n + total({ city, ...args }), 0);
  assert.equal(rows.length, 10);
  for (const q of rows) {
    const filters = Object.assign({}, ...q.filters.map(name => asked[name])), cuisine = q.search.toLowerCase(), home = { address_id: 'a-1', ...filters };
    assert.deepEqual([q.found_by_the_app_at_the_new_york_address, q.of_the_cuisine_at_the_new_york_address, q.of_the_cuisine_in_all_cities], [total({ ...home, text: q.search }), total({ ...home, cuisine }), everywhere({ ...filters, cuisine })], q.search + ' ' + q.filters);
    for (const file of ['dataset/COVERAGE.md', 'evidence/data/record-kinds.md']) assert.ok(text(file).includes('| ' + q.printed + ' |') && text(file).includes(' | ' + [q.found_by_the_app_at_the_new_york_address, q.of_the_cuisine_at_the_new_york_address, q.of_the_cuisine_in_all_cities].join(' | ') + ' |'), file + ': ' + q.search);
  }
});

test('Real data a value that no page shows loses its label', () => {
  const relabel = change => {
    const seeds = structuredClone(built.seeds), months = structuredClone(Object.fromEntries([...tool.MONTHLY, 'tax_rate'].map(k => [tool.SHAPE[k].path, built.months[tool.SHAPE[k].path]])));
    change({ seeds: seeds.map(s => s.seed), months });
    const all = tool.labelsOf(seeds, built.states, months, menus, cov, places, collection, built.behind);
    return id => all.get(id);
  };
  const of = (kind, label) => rowsOf(kind).flat().find(id => labelOf(id) === label);
  const section = built.months.menu_sections.find(s => labelOf(s.record_id) === 'real' && s.dishes.length > 2).record_id, hours = of('opening_hours', 'real'), rating = of('store_rating', 'filled'), rate = of('service_fee_rate', 'real'), dish = built.seeds[0].seed.dishes[0].id;
  const row = (list, id) => list.find(r => r.record_id === id);
  assert.deepEqual([section, hours, rating, rate].map(relabel(() => {})).map(l => l.label), ['real', 'real', 'filled', 'real']);
  const priced = relabel(({ months }) => { row(months.menu_sections, section).dishes[0][1]++; })(section);
  assert.deepEqual([priced.label, priced.fields], ['mixed', ['dishes: some prices']]);
  assert.equal(relabel(({ months }) => { row(months.menu_sections, section).dishes.pop(); })(section).label, 'synthetic');
  assert.equal(relabel(({ months }) => { row(months.opening_hours, hours).hours = [['01:00', '02:00']]; })(hours).label, 'synthetic');
  assert.equal(relabel(({ months }) => { row(months.store_ratings, rating).rating = { average: 5, count: 1 }; })(rating).label, 'synthetic');
  assert.equal(relabel(({ months }) => { row(months.service_fee_rates, rate).percent = 12; })(rate).label, 'synthetic');
  assert.equal(relabel(({ seeds }) => { seeds[1].dishes[0].name = 'Another dish'; })(dish).label, 'synthetic');
  assert.throws(() => relabel(({ seeds }) => { seeds[1].dishes[0].price_cents++; }), new RegExp(dish + ' has a price that its page explains'));
  assert.equal(relabel(({ seeds }) => { seeds[0].restaurants[0].rating = { average: 5, count: 1 }; })('r-1').label, 'synthetic');
  for (const [change, said] of [[r => { r.popular[0][1]++; }, /has the popular of its card/], [r => { r.rating = { average: 5, count: 1 }; }, /has the rating of its card/], [r => { r.labels = ['Soup']; }, /has the labels of its card/], [r => { r.hours = { mon: [['01:00', '02:00']] }; }, /has the hours of its card/], [r => { r.prep_minutes++; }, /adds up to the minutes of its card/]]) assert.throws(() => relabel(({ seeds }) => { change(seeds[0].restaurants.find(r => r.popular)); }), said);
});

test('Real data the stored report passes, counts these labels and has a picture for each drawn record, and no collected field is one that the package has to keep out', () => {
  const md = text('evidence/data/real-data-report.md'), page = text('evidence/data/real-data-report.html'), counted = {};
  for (const row of md.slice(0, md.indexOf('## Local collection')).split('\n').filter(x => /^\| [a-z_]+ \| /.test(x))) {
    const c = row.split('|').map(x => x.trim());
    counted[c[1]] = tool.LABELS.map((l, i) => Number(c[3 + i]) + ((counted[c[1]] || [])[i] || 0));
  }
  const wanted = Object.fromEntries(Object.keys(tool.SHAPE).map(k => [k, Object.values(tool.tally(rowsOf(k).flat().map(labelOf)))]));
  assert.deepEqual(counted, wanted);
  const sum = kind => counted[kind].reduce((a, b) => a + b).toLocaleString('en-US'), app = require('../fixtures/minimal.json'), dishes = app.dishes.length + app.restaurants.reduce((all, r) => all + (r.popular || []).length, 0);
  assert.ok(text('evidence/data/record-kinds.md').includes('counts each of these twice: ' + sum('restaurant') + ' restaurants where the App has ' + app.restaurants.length.toLocaleString('en-US') + ', and ' + sum('dish') + ' dishes where it has ' + dishes.toLocaleString('en-US') + '.'));
  const drawn = [...new Set([...md.matchAll(/^- (\w+): ([\w-]+(?:, [\w-]+)*)$/gm)].filter(m => tool.PUBLIC.includes(m[1])).flatMap(m => m[2].split(', ')))];
  assert.ok(drawn.length >= 1 && drawn.every(id => ['real', 'mixed'].includes(labelOf(id))), drawn.join(', '));
  assert.deepEqual(fs.readdirSync(path.join(root, 'evidence/data/examples')).sort(), drawn.map(id => id + '.png').sort(), 'the folder holds the pictures of the drawn records and no other');
  assert.match(md, /## Evidence checks\n\nPASS\s*$/);
  assert.ok(page.startsWith('<!') && Object.keys(tool.SHAPE).every(k => page.includes(k)));
  for (const k of manifest.kinds) {
    assert.deepEqual(k.identifying_fields, [], k.kind + ' has no value of a private person or store that was collected');
    assert.ok(Array.isArray(k.public_fields) && (k.public || !k.public_fields.length), k.kind + ' names its published text fields, and a private kind has none');
  }
  assert.deepEqual([manifest.leak_scan.terms, manifest.leak_scan.hits], [0, 0]);
});

test('Real data no file of the report carries a page address, a telephone number, an archive stamp or a local path', () => {
  for (const rel of [...VIEWS, ...['labels.json', 'real-data.json', 'record-kinds.md', 'real-data-report.md', 'real-data-report.html'].map(f => 'evidence/data/' + f)]) {
    const said = text(rel);
    assert.doesNotMatch(said, /doordash\.com\/|web\.archive\.org|\(\d{3}\)\s?\d{3}-\d{4}|(?<![\da-f])20\d{12}(?![\da-f])/, rel);
    assert.doesNotMatch(said, /\/Users\/|\/home\/|\/private\/|\.jsonl|\.har\b|notes\//, rel);
  }
});
