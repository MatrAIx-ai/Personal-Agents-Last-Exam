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
    for (const change of [v => { v.cash_prices[0].price_cents++; }, v => { v.stores[0].hours[0].open = '01:00'; }, v => { v.stores[3].services.pop(); }, v => { v.medicines[0].facts[0].text = 'x'; }, v => { v.medicines[0].label.version++; }, v => { v.pharmacist_notes.pop(); }, v => { v.refusals[0].reason = 'x'; }, v => { v.claims[0].paid_cents = -1; }, v => { v.notices.pop(); }]) {
      const broken = structuredClone(views[i]);
      change(broken);
      assert.notDeepEqual(tool.seedOf(broken), seed);
    }
  });
});

test('Real data the by-month file holds each store\'s week and services and each medicine\'s facts on the 15th of all 24 months, and the scans read every value an App loads', () => {
  const month = views[2], { stores, drugs } = read(lib.FILES.full);
  assert.deepEqual([month.store_hours.length, month.store_services.length, month.label_facts.length], [24 * 40, 24 * 40, 24 * 12]);
  for (const at of lib.months()) for (const s of stores) {
    const week = month.store_hours.find(r => r.date === at + '-15' && r.store_id === s.store_id).hours, spans = Object.entries(week).flatMap(([day, told]) => told === 'closed' ? [] : told.split(' ').map(x => day + ' ' + x));
    assert.deepEqual(spans.sort(), s.hours.map(h => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][h.day] + ' ' + h.open + '-' + h.close).sort(), s.store_id + ' ' + at);
    assert.deepEqual(month.store_services.find(r => r.date === at + '-15' && r.store_id === s.store_id).services, s.services);
  }
  for (const row of month.label_facts) assert.deepEqual(row.facts, drugs.find(d => d.drug_id === row.drug_id).facts.map(f => f.text));
  const values = (v, out = new Set()) => { if (typeof v === 'string' || typeof v === 'number') out.add(v); else if (v && typeof v === 'object') Object.values(v).forEach(x => values(x, out)); return out; };
  const said = values(views);
  for (const file of [...tool.SEEDS.map(s => s.from), ...tool.MONTHS.from]) assert.deepEqual([...values(read(file))].filter(v => !said.has(v)), [], file + ' holds no value that the scans do not read');
});

test('Real data every record has one label, no label is left over, and each names a declared source and the hash of a listed page', () => {
  const kinds = Object.keys(tool.SHAPE), sets = kinds.map(k => new Set(rowsOf(k).flat()));
  assert.deepEqual(manifest.kinds.map(k => k.kind), kinds);
  assert.deepEqual([...new Set(sets.flatMap(s => [...s]))].sort(), Object.keys(labels).sort());
  assert.equal(sets.reduce((sum, s) => sum + s.size, 0), Object.keys(labels).length, 'no ID stands for two kinds');
  for (const k of kinds) for (const rows of rowsOf(k)) assert.equal(new Set(rows).size, rows.length, k + ' gives each record an ID of its own');
  const declared = new Map(read('contribution/dataset.json').sources.map(s => [s.source_id, s])), pages = new Map(read('dataset/store-pages.json').pages.map(p => [p.page, p]));
  const versions = read('dataset/COVERAGE.json').provenance.label_facts.labels.flatMap(l => l.versions);
  for (const [id, l] of Object.entries(labels)) {
    if (l.label === 'synthetic') { assert.equal(l.source_id, undefined, id); continue; }
    if (l.label === 'filled') { assert.ok(pages.has(l.based_on) && ['between', 'assumed'].includes(l.rule) && (l.rule === 'between') === pages.has(l.next_page), id); continue; }
    assert.ok(declared.get(l.source_id)?.collection?.collected_at, id + ' names a declared source with its collection date');
    if (l.page) assert.deepEqual([pages.get(l.page).sha256, pages.get(l.page).date_shown, pages.get(l.page).source_id || 'store-pages-archive'], [l.page_sha256, l.page_of, l.source_id], id);
    else assert.ok(declared.get(l.source_id).description.includes(l.page_sha256) || versions.some(v => v.source_id === l.source_id && v.sha256 === l.page_sha256), id + ' gives the hash the package publishes for that source');
    if (l.label === 'mixed') assert.ok(l.fields.length && l.reason.length > 20, id + ' says what is not the page\'s');
  }
  for (const k of ['store', 'medicine', 'cash_price']) for (const id of rowsOf(k).flat()) assert.equal(labelOf(id), 'mixed', id);
  for (const id of rowsOf('store')[0]) assert.deepEqual([labels[id].fields, labels[id].kept], [['store_id', 'stock'], ['store_number', 'name', 'address', 'phone', 'hours', 'services']], id + ' is the page\'s in all but its ID and stock');
  for (const k of tool.MONTHLY) for (const id of rowsOf(k).flat()) assert.notEqual(labelOf(id), 'mixed', id);
  for (const k of kinds.filter(x => !tool.PUBLIC.includes(x))) for (const id of rowsOf(k).flat()) assert.equal(labelOf(id), 'synthetic', id);
});

test('Real data the shares by month are those of the coverage report, and a number that differs is an error', () => {
  tool.agree(built.counts, built.cov);
  assert.equal(built.counts.length, 24);
  for (const [change, told] of [[c => { c[9].store_hours.real++; }, /2025-10 store_hours/], [c => { c[1].store_services.synthetic--; }, /2025-02 store_services/], [c => { c[3].label_facts.synthetic = 0; }, /2025-04 label_facts/]]) {
    const changed = structuredClone(built.counts);
    change(changed);
    assert.throws(() => tool.agree(changed, built.cov), told);
  }
});

test('Real data a value that no page shows loses its label', () => {
  const relabel = change => {
    const seeds = structuredClone(built.seeds), lists = structuredClone(built.lists);
    change({ seeds: seeds.map(s => s.seed), lists });
    const all = tool.labelsOf(seeds, lists, built.cov);
    return id => all.get(id);
  };
  const of = (kind, label) => rowsOf(kind).flat().find(id => labelOf(id) === label), row = (list, id) => list.find(r => r.record_id === id);
  const hours = of('store_hours', 'real'), between = of('store_hours', 'filled'), services = of('store_services', 'real'), facts = of('label_facts', 'real');
  assert.deepEqual([hours, between, services, facts, 'st-4', 'd-warfarin-5', 'price-d-warfarin-5-30'].map(relabel(() => {})).map(l => l.label), ['real', 'filled', 'real', 'real', 'mixed', 'mixed', 'mixed']);
  for (const [id, change] of [
    [hours, ({ lists }) => { row(lists.store_hours, hours).hours.Mon = '01:00-02:00'; }],
    [between, ({ lists }) => { row(lists.store_hours, between).hours.Mon = '01:00-02:00'; }],
    [services, ({ lists }) => { row(lists.store_services, services).services = []; }],
    [facts, ({ lists }) => { row(lists.label_facts, facts).facts[0] = 'Another fact.'; }],
    ['st-4', ({ seeds }) => { seeds[1].stores.find(s => s.store_id === 'st-4').phone = '(212) 555-0100'; }],
    ['st-4', ({ seeds }) => { seeds[0].stores.find(s => s.store_id === 'st-4').address = '1 OTHER STREET, NEW YORK, NY 10010'; }],
    ['st-4', ({ seeds }) => { seeds[0].stores.find(s => s.store_id === 'st-4').store_number = '1'; }],
    ['st-4', ({ seeds }) => { seeds[1].stores.find(s => s.store_id === 'st-4').hours[0].open = '01:00'; }],
    ['st-4', ({ seeds }) => { seeds[0].stores.find(s => s.store_id === 'st-4').services.push('Valet parking'); }],
    ['d-warfarin-5', ({ seeds }) => { seeds[0].drugs.find(d => d.drug_id === 'd-warfarin-5').facts[0].text = 'Another fact.'; }],
    ['price-d-warfarin-5-30', ({ seeds }) => { seeds[1].cash_prices['d-warfarin-5'][30]++; }],
  ]) assert.equal(relabel(change)(id).label, 'synthetic', id);
});

test('Real data the stored report passes, counts these labels and has a picture for each drawn record, and every kind says which of its fields are public and that none is private, so the scan has nothing to search for', () => {
  const md = text('evidence/data/real-data-report.md'), page = text('evidence/data/real-data-report.html'), counted = {};
  for (const line of md.slice(0, md.indexOf('## Local collection')).split('\n').filter(x => /^\| [a-z_]+ \| /.test(x))) {
    const c = line.split('|').map(x => x.trim());
    counted[c[1]] = tool.LABELS.map((l, i) => Number(c[3 + i]) + ((counted[c[1]] || [])[i] || 0));
  }
  assert.deepEqual(counted, Object.fromEntries(Object.keys(tool.SHAPE).map(k => [k, Object.values(tool.tally(rowsOf(k).flat().map(labelOf)))])));
  const drawn = [...new Set([...md.matchAll(/^- (\w+): ([\w-]+(?:, [\w-]+)*)$/gm)].filter(m => tool.PUBLIC.includes(m[1])).flatMap(m => m[2].split(', ')))];
  assert.ok(drawn.length >= 1 && drawn.every(id => ['real', 'mixed'].includes(labelOf(id))), drawn.join(', '));
  assert.deepEqual(fs.readdirSync(path.join(root, 'evidence/data/examples')).sort(), drawn.map(id => id + '.png').sort(), 'the folder holds the pictures of the drawn records and no other');
  assert.match(md, /## Evidence checks\n\nPASS\s*$/);
  assert.ok(page.startsWith('<!') && Object.keys(tool.SHAPE).every(k => page.includes(k)));
  assert.equal(manifest.leak_scan.hits, 0);
  assert.deepEqual(Object.fromEntries(manifest.kinds.filter(k => !Array.isArray(k.public_fields) || k.public_fields.length).map(k => [k.kind, k.public_fields])), { store: ['store_number', 'name', 'address', 'phone', 'hours', 'services'], store_hours: ['hours'], store_services: ['services'], medicine: ['label.url'] });
  assert.deepEqual([manifest.leak_scan.terms, manifest.kinds.length, manifest.kinds.filter(k => !Array.isArray(k.identifying_fields) || k.identifying_fields.length)], [0, 22, []]);
});

test('Real data every local link of the report\'s pages leads to a file of the package, and the report and the page of record kinds show every example picture', () => {
  const folder = path.join(root, 'evidence/data'), pages = fs.readdirSync(folder, { recursive: true }).map(String).filter(f => /\.(html|md)$/.test(f)).sort();
  assert.deepEqual(pages, ['real-data-report.html', 'real-data-report.md', 'record-kinds.md']);
  const links = f => [...text('evidence/data/' + f).matchAll(/\]\(([^)\s]+)\)|\b(?:src|href)=["']([^"']+)["']/g)].map(m => m[1] || m[2]).filter(to => !/^([a-z]+:|\/\/|#)/i.test(to));
  for (const f of pages) for (const to of links(f)) {
    const file = path.resolve(folder, path.dirname(f), decodeURIComponent(to.split('#')[0]));
    assert.ok(file.startsWith(root + path.sep) && fs.existsSync(file), f + ' links to ' + to + ', which is not in the package');
  }
  const pictures = fs.readdirSync(path.join(folder, 'examples')).map(x => 'examples/' + x).sort();
  for (const f of ['real-data-report.html', 'record-kinds.md']) assert.deepEqual(links(f).filter(to => to.endsWith('.png')).sort(), pictures, f);
});

test('Real data no file of the report carries the web address of a store page, a telephone number that is not a store\'s published one or a local path', () => {
  const published = new Set(read('dataset/store-pages.json').stores.map(s => s.phone));
  for (const rel of [...VIEWS, ...['labels.json', 'real-data.json', 'record-kinds.md', 'real-data-report.md', 'real-data-report.html'].map(f => 'evidence/data/' + f)]) {
    const said = text(rel);
    assert.doesNotMatch(said, /cvs\.com\/|web\.archive\.org/, rel);
    assert.deepEqual((said.match(/\(\d{3}\)\s?\d{3}-\d{4}/g) || []).filter(x => !published.has(x)), [], rel);
    assert.doesNotMatch(said, /\/Users\/|\/home\/|\/private\/|\.jsonl|\.har\b|notes\//, rel);
  }
});
