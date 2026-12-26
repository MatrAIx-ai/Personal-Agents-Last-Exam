'use strict';

// The real-data evidence of the pale-env:env-real-data skill for the evaluation seed: one label per record
// (evidence/data/labels.json), the manifest's authored part (evidence/data/real-data.json) and the record-kinds
// table (evidence/data/record-kinds.md). Labels follow the provenance data/catalog.cjs gives each public record;
// nothing is counted by hand.
//
// Usage: node data/labels.cjs           write the three files
//        node data/labels.cjs --check   fail when any of them is out of date
// The manifest's local_collection, local_distributions and leak_scan come from the author's raw pages
// (skills/env/skills/env-real-data/scripts/collect_stats.py with the parsed file of
// `node data/collect.cjs --raw <dir> --parsed`); this script keeps them as they are and reads them for the table.

const fs = require('node:fs');
const path = require('node:path');
const catalog = require('./catalog.cjs');
const {EVALUATION_CLOCK} = require('./generate.cjs');
const {localDate} = require('../src/time.cjs');

const root = path.resolve(__dirname, '..');
const OUT = path.join(root, 'evidence/data');
const SEED = 'data/evaluation.json';
const SOURCE = 'rinse-sf-public-prices';
const SYNTHETIC = 'brightfold-synthetic';
// Published business facts in each public record: Rinse's name and the page a record is read from (#633: kept as
// published and declared public). No record holds a non-public identifier, so identifying_fields is empty.
const SOURCE_FIELDS = ['provenance.publisher', 'provenance.url', 'provenance.archive_url'];
const obs = Object.fromEntries(catalog.OBSERVATIONS.map(o => [o.id, o]));
const stamp = o => o.fetched_at.replace(/\.\d+Z$/, 'Z');
const fromPage = o => ({source_id: SOURCE, collected_at: stamp(o), page_sha256: o.sha256, observation: o.id});

const KINDS = [
  {kind: 'services', path: 'services', id_field: 'id', date_field: null, public: true, text_fields: ['description'], text_policy: 'rewritten',
    public_fields: ['name', ...SOURCE_FIELDS], identifying_fields: []},
  {kind: 'items', path: 'items', id_field: 'id', date_field: null, public: true, catalogue: true, distribution_fields: ['category'],
    public_fields: ['label'], identifying_fields: []},
  {kind: 'service_areas', path: 'service_areas', id_field: 'id', date_field: null, public: true, catalogue: true, distribution_fields: ['city'],
    public_fields: ['city'], identifying_fields: []},
  {kind: 'pricebooks', path: 'pricebooks', id_field: 'id', date_field: 'effective_at', public: true, time_sensitive: true, public_fields: SOURCE_FIELDS, identifying_fields: []},
  {kind: 'slots', path: 'slots', id_field: 'id', date_field: 'start', public: true, time_sensitive: true, public_fields: [], identifying_fields: []},
  {kind: 'accounts', path: 'accounts', id_field: 'id', date_field: null, public: false, people_fields: ['name'], people: 'invented',
    reason: 'the customer\'s own profile, saved detergent preference and website sign-in (an example.com email, a reserved 555-01xx phone and a salted hash of the demo password); Rinse shows a profile only inside the account'},
  {kind: 'addresses', path: 'addresses', id_field: 'id', date_field: null, public: false,
    reason: 'the customer\'s own saved addresses: invented street names in real cities and ZIP codes of the service area'},
  {kind: 'quotes', path: 'quotes', id_field: 'id', date_field: 'created_at', public: false, reason: 'the customer\'s own quotes; no public source holds them'},
  {kind: 'orders', path: 'orders', id_field: 'id', date_field: 'created_at', public: false, reason: 'the customer\'s own orders and their timelines; no public source holds them'},
  {kind: 'notices', path: 'notices', id_field: 'id', date_field: 'at', public: false, reason: 'the customer\'s own in-App notices, one per timeline entry'},
  {kind: 'invoices', path: 'invoices', id_field: 'id', date_field: 'issued_at', public: false, reason: 'the customer\'s own simulated invoices and $0.00 cancellation records'}
];

const FIELD_PATH = Object.fromEntries(Object.entries(catalog.FIELD_LABEL).map(([field, label]) => [label, field.endsWith('_cents') ? 'fees.' + field : 'rates.' + field]));
const fieldPath = label => FIELD_PATH[label];
const firstPerBag = catalog.OBSERVATIONS.find(o => o.values.wash_fold_per_bag_cents?.full).observed_at.slice(0, 10);
const PRIORITY = 'Priority Window fee';

function label(kind, record) {
  if (kind === 'services') {
    // Name, turnaround, rush, detergents and headings as published; the description is BrightFold's wording.
    return {label: 'real', ...fromPage(obs[catalog.OBSERVATIONS.find(o => o.archive_url === record.provenance.archive_url).id])};
  }
  if (kind === 'items') return {label: 'real', ...fromPage(obs[catalog.ITEM_SOURCE[record.id]])};
  if (kind === 'service_areas') {
    const page = catalog.OBSERVATIONS.filter(o => o.values.cities_served?.includes(record.city)).at(-1);
    return {label: 'real', ...fromPage(page)};
  }
  if (kind === 'pricebooks') {
    const p = record.provenance;
    const carried = p.synthetic.filter(s => s !== PRIORITY);
    return {label: 'mixed', ...fromPage(obs[p.opened_by]), fields: p.synthetic.map(fieldPath),
      reason: (carried.length ? carried.join(' and ') + ': no San Francisco page published ' + (carried.length > 1 ? 'them' : 'it') + ' before ' + firstPerBag +
        ', so each carries back its first real value. ' : '') + 'Priority Window fee: Rinse\'s FAQ (capture-R04) offers a 1-hour Priority Window "for a small fee" without an amount, so BrightFold\'s $' +
        (record.fees.priority_window_cents / 100).toFixed(2) + ' is synthetic.',
      ...(p.conditions ? {conditions: p.conditions} : {})};
  }
  if (kind === 'slots') {
    const hours = Number(record.start.slice(11, 13)) + '–' + Number(record.end.slice(11, 13));
    return {label: 'synthetic', source_id: SYNTHETIC, reason: record.type === 'standard'
      ? 'The standard 8–10 PM window is Rinse\'s published window (capture-R04 and service_hours), but this dated window, its capacity and any closure are generated: Rinse shows dated windows and their availability only inside an account.'
      : 'A 1-hour Priority Window (' + hours + ' PM) of the kind Rinse publishes (capture-R04: narrower 1-hour windows, including 7–8 PM), but this dated window, its capacity and any closure are generated: Rinse shows dated windows only inside an account.'};
  }
  return {label: 'synthetic', source_id: SYNTHETIC};
}

function build() {
  const seed = JSON.parse(fs.readFileSync(path.join(root, SEED), 'utf8'));
  const labels = {};
  const counts = {};
  for (const k of KINDS) {
    counts[k.kind] = {records: 0, real: 0, mixed: 0, filled: 0, synthetic: 0};
    for (const record of seed[k.path]) {
      if (labels[record.id]) throw new Error('Record ID used twice: ' + record.id);
      labels[record.id] = label(k.kind, record);
      counts[k.kind].records++;
      counts[k.kind][labels[record.id].label]++;
    }
  }
  const prevPath = path.join(OUT, 'real-data.json');
  const prev = fs.existsSync(prevPath) ? JSON.parse(fs.readFileSync(prevPath, 'utf8')) : {};
  const cityPage = catalog.OBSERVATIONS.filter(o => o.values.cities_served).at(-1);
  const listObs = catalog.OBSERVATIONS.filter(o => o.values.dry_cleaning_categories).at(-1);
  const latestList = {id: listObs.id, observed_at: listObs.observed_at, count: Object.values(listObs.values.dry_cleaning_categories).reduce((n, l) => n + Object.keys(l).length, 0)};
  const manifest = {
    schema: 'pale.real-data.v1', app: 'brightfold', timezone: 'America/Los_Angeles', product: 'Rinse (rinse.com), San Francisco Bay Area market',
    seed_files: [SEED], labels: 'evidence/data/labels.json', kinds: KINDS,
    ...(prev.local_collection ? {local_collection: prev.local_collection} : {}),
    ...(prev.local_distributions ? {local_distributions: prev.local_distributions} : {}),
    ...(prev.leak_scan ? {leak_scan: prev.leak_scan} : {}),
    selection: 'Every distinct record the collection supports. Services: BrightFold\'s two (Wash & Fold, Dry Cleaning), with the turnaround, rush, detergent and bag terms of the page records. ' +
      'Items: the two Wash & Fold bags and every item of the Dry Cleaning price list (' + seed.items.filter(i => i.service_id === 'dry_clean').length + ' records: the ' + latestList.count + ' items of the latest list with headings, ' + latestList.id +
      ', under its ' + seed.services.find(s => s.id === 'dry_clean').categories.length + ' headings, and the 2025 item Sheets/Blanket that list split in January 2026). ' +
      'Service areas: all ' + seed.service_areas.length + ' cities of the latest market-page capture (' + cityPage.observed_at.slice(0, 10) + '), the same cities in each of its 20 captures. ' +
      'Price books: one version per distinct published price list; a version starts at the first price record that shows a changed value, an item that first appears or an item the list drops, so the price records reduce to ' + seed.pricebooks.length + ' versions. ' +
      'Windows: none come from the collection, which holds only Rinse\'s published schedule (the standard 8–10 PM window and 1-hour Priority Windows). The account\'s records are generated (data/generate.cjs).',
    product_counts: [
      {kind: 'items', query: 'Dry Cleaning price list on the San Francisco market page (latest list with headings, Internet Archive capture ' + latestList.id + '; the same ' + latestList.count +
        ' items priced by the pricing endpoint on 2026-12-09) and the two Wash & Fold bags (R01)', count: latestList.count + 2, captured: latestList.observed_at.slice(0, 10)},
      {kind: 'service_areas', query: 'Cities we serve in the San Francisco Bay Area (market page, Internet Archive capture ' + cityPage.id + ')', count: cityPage.values.cities_served.length,
        captured: cityPage.observed_at.slice(0, 10)}],
    note: 'Sources are declared once, in contribution/dataset.json (' + SOURCE + ', ' + SYNTHETIC + '); each observation\'s URL, archive URL, dates and SHA-256 are in data/public-sources.json. ' +
      'Labels, kinds and this authored part are written by data/labels.cjs; local_collection, local_distributions and leak_scan by collect_stats.py from the author\'s raw pages.',
    clocks: {[SEED]: EVALUATION_CLOCK},
    product_domains: ['rinse.com'],
    public_facts: 'Rinse\'s business name, product names (Wash & Fold, Dry Cleaning, the price-list items and headings, Rinse Repeat) and page links are published facts, kept as published and declared in public_fields (services, items, service areas, price books). BrightFold is the App\'s own name. The customer and all account records are synthetic.',
    pictures: {policy: 'The seed has no picture fields. The pages show 19 photographs in gui/media/photos, each credited with its licence and the change made in gui/media/credits.json; no Rinse photograph is redistributed.',
      licence: 'CC0-1.0, CC-BY-SA-4.0 or CC-BY-2.0 per photograph (gui/media/credits.json)'}
  };
  return {labels, manifest, counts, seed};
}

const n = x => x.toLocaleString('en-US');

function recordKinds({manifest, counts, seed}) {
  const local = Object.fromEntries((manifest.local_collection || []).map(x => [x.kind, x]));
  // The month the check counts the collection from: the source's collection time in the counting zone.
  const source = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8')).sources.find(s => s.source_id === SOURCE);
  const collectedMonth = localDate(source.collection.collected_at).slice(0, 7);
  const earlySlots = seed.slots.filter(s => localDate(s.start).slice(0, 7) < collectedMonth).length;
  const reasons = {
    pricebooks: 'none synthetic; mixed: the Priority Window fee has no published amount, and the fees no San Francisco page published before ' + firstPerBag + ' carry back their first real value',
    services: 'none synthetic; names, turnaround (3–4 days), rush, detergents (Scented, Hypoallergenic) and headings as published; the description is BrightFold\'s wording',
    items: 'none synthetic; each item under its published name and heading',
    slots: 'dated windows of Rinse\'s published schedule (the standard 8–10 PM window and 1-hour Priority Windows); the dates, capacity and closures are generated because Rinse shows them only inside an account'
  };
  const rows = KINDS.map(k => {
    const c = counts[k.kind];
    const lc = local[k.kind];
    return '| ' + k.kind + ' | ' + (k.public ? 'yes' : 'no') + ' | ' + (k.time_sensitive ? 'yes' : 'no') + ' | ' + (k.public ? '`' + SOURCE + '` (Rinse San Francisco pages)' : '`' + SYNTHETIC + '`') +
      ' | ' + (lc ? n(lc.records) : k.public ? 'not yet counted' : '') + ' | ' + n(c.records) + ' | ' + [c.real, c.mixed, c.filled, c.synthetic].join(' / ') + ' | ' + (k.public ? reasons[k.kind] || '' : k.reason) + ' |';
  });
  const localLines = (manifest.local_collection || []).map(x => '- **' + x.kind + '**: ' + n(x.records) + ' records from ' + n(x.raw_files) + ' raw files (' + n(x.raw_bytes) + ' bytes), collected ' +
    x.dates.join(', ') + '; by month of the record\'s own date: ' + Object.entries(x.by_month).map(([m, c]) => m + ' ' + c).join(', ') + '. Raw file list SHA-256 `' + x.raw_list_sha256 + '`.');
  const scan = manifest.leak_scan;
  const pc = manifest.product_counts[0];
  return ['# Record kinds: BrightFold, mirroring Rinse', '',
    'Collected: ' + [...new Set((manifest.local_collection || []).flatMap(x => x.dates))].sort().join(', ') + ' (the archived pages are dated December 2024 to November 2026; see `data/public-sources.json`). Seed: `' + SEED + '`.',
    'Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Los_Angeles (`real-data.json` → `timezone`). Seed clock: ' + EVALUATION_CLOCK + '.', '',
    'Collection dates here are UTC, as recorded. The collection run of 2026-12-09 (03:15 to 07:50 UTC; `contribution/dataset.json` gives its end) fell on the evening of 2026-12-08 in the counting zone, which is the date the check prints for the source.', '',
    'Written by `node data/labels.cjs` from the seed, `data/catalog.cjs` and the collection statistics in `real-data.json`; the check\'s report is [real-data-report.md](real-data-report.md) ([HTML](real-data-report.html)).', '',
    '| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic or mixed |',
    '| --- | --- | --- | --- | ---: | ---: | --- | --- |', ...rows, '',
    'Public kinds are labelled from the provenance each record carries: a price book is `mixed` because at least its Priority Window fee is BrightFold\'s own amount, and every `real` or `mixed` label names the observation it was read from, ' +
    'its collection time and the SHA-256 of the page as fetched (`labels.json`). The public share by kind and month, and the price points inside each price book (' + seed.pricebooks.reduce((n, b) => n + b.provenance.real.length, 0) + ' of ' + seed.pricebooks.reduce((n, b) => n + b.provenance.real.length + b.provenance.synthetic.length, 0) + ' real), are in [../coverage.md](../coverage.md#real-and-synthetic-records-by-kind).', '',
    '**Read the Full bag before ' + firstPerBag + ' with its condition.** In ' + seed.pricebooks.filter(b => b.provenance.conditions).map(b => '`' + b.id + '`').join(', ') +
    ' the Full bag is real as the Rinse Repeat plan rate, because Rinse priced pay-as-you-go Wash & Fold per pound then. Each of those price books carries the condition in `provenance.conditions`, and its label repeats it.', '',
    '## Local collection, per record kind', '',
    'The raw pages stay on the author\'s machine as excerpts of the passages used, with the SHA-256 of the full page and its archive URL in `data/public-sources.json`. `node data/collect.cjs --raw <dir> --parsed` writes the records as read; `collect_stats.py` counts them:', '',
    ...(localLines.length ? localLines : ['- not yet counted']), '',
    '## How the seed was chosen from the local collection', '', manifest.selection, '',
    '## The product\'s own count for the same query', '',
    ...manifest.product_counts.map(pc => '- **' + pc.kind + '**: ' + pc.count + ' on the product: "' + pc.query + '", ' + pc.captured + '. The seed has ' + seed[pc.kind].length +
      (pc.kind === 'items' ? ' (the same ' + (pc.count) + ', plus Sheets/Blanket, the 2025 item; the price book in effect offers exactly the ' + pc.count + ').' : '.')), '',
    '## Public facts, private data and the leak scan', '',
    'Since #633, published business facts stay as published: Rinse\'s name, its product and item names (Wash & Fold, Dry Cleaning, the price list with its headings, the Rinse Repeat plan) and the pages records are read from appear in the public records and are declared in `public_fields`. ' +
    'BrightFold is the App\'s own name. The customer, their addresses, sign-in and every message are invented (an example.com email and a reserved 555-01xx phone). ' +
    (scan ? '`collect_stats.py` searched the seed for ' + n(scan.terms) + ' non-public values (' + (scan.covers.length ? scan.covers.join(', ') : 'none declared: the parsed records hold only published facts') + ') on ' + scan.run_at + ': ' + scan.hits + ' found.' : 'The scan has not run yet.') +
    ' The check runs its own scan over every string in the seed except the declared public facts.', '',
    '## Advisory notes and exceptions', '',
    '- **Windows are a public kind left synthetic.** Rinse publishes its schedule (the standard 8–10 PM window seven nights a week, and 1-hour Priority Windows including 7–8 PM) but shows dated windows and their availability only inside an account. ' +
    'BrightFold\'s windows follow that schedule; the dated windows, their capacity and closures are generated ([../../data/README.md](../../data/README.md#windows)). ' +
    'The check therefore flags every month of `slots` below the 80% default; that is the recorded reason, not a gap in the collection. A signed-in capture of Rinse\'s scheduler would be the source for daily availability; none is held (review item 7).',
    '- **The report\'s headline share counts the windows.** Among the kinds built from the collection (services, items, service areas, price books) every record is `real` or `mixed`; the ' +
    seed.slots.length + ' synthetic windows are what bring the headline down. Before the collection month (' + collectedMonth + ') they are ' + earlySlots + ' of the ' +
    (earlySlots + seed.pricebooks.filter(b => localDate(b.effective_at).slice(0, 7) < collectedMonth).length) + ' dated public records.',
    '- **Price books are all `mixed`.** Rinse names no amount for the Priority Window fee, and no San Francisco page published the pickup & delivery and service fees before ' + firstPerBag + '; the share check counts `mixed` with `real`.',
    '- **The seed holds about 1 in 20 of the city rows and 1 in 11 of the item rows read.** The 20 market-page captures list the same ' + seed.service_areas.length + ' cities and the price lists repeat the same items, so the seed\'s distributions match the collection\'s (the check prints both).',
    '- **The fixtures.** `fixtures/minimal.json`, `delay.json`, `boundary.json` and `new-customer.json` are smoke fixtures for focused tests, loaded through Infra with their own bindings; they carry the same services, items, the same ' + seed.service_areas.length +
    ' cities and the real price book in effect in November 2026 (`pb-2026-05-05`) and reuse the evaluation seed\'s record IDs, so they are not listed as separate seeds here. The default seed, which the Web Host, the walkthrough and the layout pairs open, is `' + SEED + '`.',
    '- The full-window coverage and loading evidence is separate: [../coverage.md](../coverage.md).', ''].join('\n');
}

function labelsText(labels) {
  return '{\n' + Object.entries(labels).map(([id, l]) => JSON.stringify(id) + ': ' + JSON.stringify(l)).join(',\n') + '\n}\n';
}

if (require.main === module) {
  const built = build();
  const files = {'labels.json': labelsText(built.labels), 'record-kinds.md': recordKinds(built)};
  if (process.argv.includes('--check')) {
    const stale = Object.entries(files).filter(([f, text]) => !fs.existsSync(path.join(OUT, f)) || fs.readFileSync(path.join(OUT, f), 'utf8').replace(/\r\n/g, '\n') !== text).map(([f]) => f);
    const current = fs.existsSync(path.join(OUT, 'real-data.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'real-data.json'), 'utf8')) : null;
    if (JSON.stringify(current) !== JSON.stringify(built.manifest)) stale.push('real-data.json');
    if (stale.length) { console.error('Out of date in evidence/data: ' + stale.join(', ') + ' (run node data/labels.cjs)'); process.exitCode = 1; }
    else console.log('evidence/data labels, manifest and record kinds match the seed.');
  } else {
    fs.mkdirSync(OUT, {recursive: true});
    for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(OUT, f), text);
    fs.writeFileSync(path.join(OUT, 'real-data.json'), JSON.stringify(built.manifest, null, 2) + '\n');
    console.log('Wrote evidence/data/labels.json (' + Object.keys(built.labels).length + ' labels), real-data.json and record-kinds.md: ' +
      Object.entries(built.counts).map(([k, c]) => k + ' ' + [c.real, c.mixed, c.filled, c.synthetic].join('/')).join(', '));
  }
}

module.exports = {build, KINDS};
