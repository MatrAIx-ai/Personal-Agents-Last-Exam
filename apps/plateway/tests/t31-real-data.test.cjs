'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const tool = require('../evidence/tools/real-data.cjs');
const lib = require('../dataset/lib.cjs');

const root = path.resolve(__dirname, '..');
const text = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const read = rel => JSON.parse(text(rel));
const built = tool.build();
const { cov, menus } = built;
const labels = read('evidence/data/labels.json'), manifest = read('evidence/data/real-data.json');
const VIEWS = [...tool.SEEDS, tool.MONTHS].map(s => s.view);
const views = VIEWS.map(read);
const rowsOf = kind => views.map(v => tool.dig(v, tool.SHAPE[kind].path).map(r => String(r[tool.SHAPE[kind].id_field])));
const labelOf = id => labels[id].label;

test('Real data the manifest, the labels, the three view files and the page of record kinds are what the delivered files give', () => {
  assert.deepEqual(Object.keys(built.files), [...VIEWS, 'evidence/data/labels.json', 'evidence/data/real-data.json', 'evidence/data/record-kinds.md']);
  for (const [rel, wanted] of Object.entries(built.files)) assert.ok(text(rel) === wanted, rel + ' differs; run node evidence/tools/real-data.cjs');
});

test('Real data each seed\'s view turns back into the delivered seed, value by value, and a changed value is seen', () => {
  tool.SEEDS.forEach((source, i) => {
    const seed = read(source.from);
    assert.deepEqual(tool.seedOf(structuredClone(views[i])), seed, source.view);
    assert.deepEqual([views[i].derived_from, views[i].derived_sha256], [source.from, lib.sha256(source.from)]);
    for (const change of [v => { v.dishes[0].price_cents++; }, v => { v.restaurants[0].hours.mon = []; }, v => { v.order_lines[0].quantity++; }, v => { v.refunds.pop(); }, v => { v.line_reports[0].kind = 'x'; }, v => { v.ratings[0].stars = 6; }, v => { v.holders[0].name = 'x'; }, v => { v.notices.pop(); }]) {
      const broken = structuredClone(views[i]);
      change(broken);
      assert.notDeepEqual(tool.seedOf(broken), seed);
    }
  });
});

test('Real data the by-month file holds what the replayed dataset holds on the 15th, and its other values are those the seeds lack', () => {
  const month = views[2], base = read(lib.FILES.base), steps = read(lib.FILES.replay).steps;
  for (const when of ['2025-03-15', '2025-10-15', '2026-12-15']) {
    const { data } = lib.replay(base, steps, lib.localIso(when, 12 * 60 + 1));
    const listed = data.dishes.filter(d => d.listed).map(d => [d.restaurant_id, d.section, d.id, d.price_cents].join('|')).sort();
    assert.deepEqual(month.menu_sections.filter(s => s.date === when).flatMap(s => s.dishes.map(([id, cents]) => [s.restaurant_id, s.section, id, cents].join('|'))).sort(), listed, when);
    for (const r of data.restaurants) {
      assert.deepEqual(Object.fromEntries(month.opening_hours.filter(h => h.date === when && h.restaurant_id === r.id).map(h => [h.day, h.hours])), r.hours);
      assert.deepEqual(month.store_ratings.find(x => x.date === when && x.restaurant_id === r.id).rating, r.rating);
      assert.equal(month.delivery_fees.find(x => x.date === when && x.restaurant_id === r.id).delivery_fee_cents, r.delivery_fee_cents);
    }
  }
  const values = (v, out = new Set()) => { if (typeof v === 'string' || typeof v === 'number') out.add(v); else if (v && typeof v === 'object') Object.values(v).forEach(x => values(x, out)); return out; };
  const said = values(views);
  for (const file of [...tool.SEEDS.map(s => s.from), lib.FILES.base, lib.FILES.replay, 'dataset/menus.json']) {
    assert.deepEqual([...values(read(file))].filter(v => !said.has(v) && !/^[0-9a-f]{64}$/.test(v)), [], file + ' holds no value that the scans do not read');
  }
});

test('Real data every record has one label, no label is left over, and each names a declared page with its hash', () => {
  const kinds = Object.keys(tool.SHAPE), sets = kinds.map(k => new Set(rowsOf(k).flat()));
  assert.deepEqual(manifest.kinds.map(k => k.kind), kinds);
  assert.deepEqual([...new Set(sets.flatMap(s => [...s]))].sort(), Object.keys(labels).sort());
  assert.equal(sets.reduce((sum, s) => sum + s.size, 0), Object.keys(labels).length, 'no ID stands for two kinds');
  for (const k of kinds) for (const rows of rowsOf(k)) assert.equal(new Set(rows).size, rows.length, k + ' gives each record an ID of its own');
  const declared = new Map(read('contribution/dataset.json').sources.filter(s => s.kind === 'collected').map(s => [s.source_id, s])), hashes = new Set(menus.sources.map(s => s.page_sha256));
  for (const [id, l] of Object.entries(labels)) {
    if (l.label === 'synthetic') { assert.equal(l.source_id, undefined, id); continue; }
    if (l.label === 'filled') { assert.ok(declared.has(l.based_on), id); continue; }
    assert.ok(declared.has(l.source_id) && hashes.has(l.page_sha256), id + ' names a declared source and the hash of a page');
    if (l.label === 'mixed') assert.ok(l.fields.length && l.reason.length > 20, id + ' says what is not the page\'s');
  }
  for (const id of [...rowsOf('restaurant').flat(), ...rowsOf('dish').flat()]) assert.equal(labelOf(id), 'mixed', id);
  for (const id of rowsOf('delivery_fee').flat()) assert.equal(labelOf(id), 'synthetic', id);
  const pickup = cov.catalog.prices_pickup_only, plus = cov.catalog.prices_with_a_plus;
  assert.deepEqual([pickup.count, plus.count], [39, 8]);
  for (const { item_id: id } of pickup.dishes.filter(d => built.seeds[1].seed.dishes.find(x => x.id === d.item_id).listed === false)) assert.ok(labels[id].fields.includes('price_cents') && labels[id].reason.includes('the page shows it with Pickup chosen, and no page with Delivery chosen shows this price'), id);
  for (const { item_id: id } of plus.dishes) assert.ok(!labels[id].fields.includes('price_cents') && labels[id].reason.includes('the page prints it with a plus, the price before options'), id);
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

test('Real data a value that no page shows loses its label', () => {
  const relabel = change => {
    const seeds = structuredClone(built.seeds), months = structuredClone(Object.fromEntries(tool.MONTHLY.map(k => [tool.SHAPE[k].path, built.months[tool.SHAPE[k].path]])));
    change({ seeds: seeds.map(s => s.seed), months });
    const all = tool.labelsOf(seeds, built.states, months, menus, cov);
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
  assert.ok(relabel(({ seeds }) => { seeds[1].dishes[0].price_cents++; })(dish).fields.includes('price_cents'));
  assert.equal(relabel(({ seeds }) => { seeds[0].restaurants[0].rating = { average: 5, count: 1 }; })('r-1').label, 'synthetic');
});

test('Real data the stored report passes, counts these labels and has a picture for each drawn record, and the scan found no collected value in a seed', () => {
  const md = text('evidence/data/real-data-report.md'), page = text('evidence/data/real-data-report.html'), counted = {};
  for (const row of md.slice(0, md.indexOf('## Local collection')).split('\n').filter(x => /^\| [a-z_]+ \| /.test(x))) {
    const c = row.split('|').map(x => x.trim());
    counted[c[1]] = tool.LABELS.map((l, i) => Number(c[3 + i]) + ((counted[c[1]] || [])[i] || 0));
  }
  const wanted = Object.fromEntries(Object.keys(tool.SHAPE).map(k => [k, Object.values(tool.tally(rowsOf(k).flat().map(labelOf)))]));
  assert.deepEqual(counted, wanted);
  const drawn = [...new Set([...md.matchAll(/^- (\w+): ([\w-]+(?:, [\w-]+)*)$/gm)].filter(m => tool.PUBLIC.includes(m[1])).flatMap(m => m[2].split(', ')))];
  assert.ok(drawn.length >= 1 && drawn.every(id => ['real', 'mixed'].includes(labelOf(id))), drawn.join(', '));
  assert.deepEqual(fs.readdirSync(path.join(root, 'evidence/data/examples')).sort(), drawn.map(id => id + '.png').sort(), 'the folder holds the pictures of the drawn records and no other');
  assert.match(md, /## Evidence checks\n\nPASS\s*$/);
  assert.ok(page.startsWith('<!') && Object.keys(tool.SHAPE).every(k => page.includes(k)));
  assert.equal(manifest.leak_scan.hits, 0);
  assert.ok(manifest.names_left_out.names === 2 && manifest.names_left_out.places > 0 && text('evidence/data/record-kinds.md').includes(manifest.names_left_out.reason), 'the names left out of the scan are counted and explained');
  assert.ok(manifest.leak_scan.terms > 600, 'the scan searched the stores\' names, numbers and addresses');
});

test('Real data no file of the report carries a page address, a telephone number, an archive stamp or a local path', () => {
  for (const rel of [...VIEWS, ...['labels.json', 'real-data.json', 'record-kinds.md', 'real-data-report.md', 'real-data-report.html'].map(f => 'evidence/data/' + f)]) {
    const said = text(rel);
    assert.doesNotMatch(said, /doordash\.com\/|web\.archive\.org|\(\d{3}\)\s?\d{3}-\d{4}|(?<![\da-f])20\d{12}(?![\da-f])/, rel);
    assert.doesNotMatch(said, /\/Users\/|\/home\/|\/private\/|\.jsonl|\.har\b|notes\//, rel);
  }
});
