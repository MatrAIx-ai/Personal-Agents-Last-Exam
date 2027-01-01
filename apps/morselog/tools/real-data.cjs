#!/usr/bin/env node
'use strict';
// Real-data evidence for Morselog in the env-real-data format (skills/env/skills/env-real-data).
//
//   node apps/morselog/tools/real-data.cjs               write the evidence from the package's files, then run the skill's check
//   node apps/morselog/tools/real-data.cjs --raw <raw>   the same, after counting everything collected in <raw> (two minutes)
//   node apps/morselog/tools/real-data.cjs --check       require every written file to be current and the check to pass
//
// Reads the food catalog, the activities and the 100 accounts of seeds/index.json. Writes, under apps/morselog/evidence/data/:
//   dataset-export.json  one array per record kind (see "Why an export" below)
//   labels.json          one label per record ID
//   real-data.json       the manifest; local_collection, local_distributions and leak_scan are left to the skill's
//                        collect_stats.py and kept as it wrote them
//   record-kinds.md      the record kinds, what was collected beside what the App carries, the users by city, and the notes
//   real-data-report.md, real-data-report.html   the output of check_real_data.py
// and the counts in contribution/dataset.json (expected_counts and the parameters of seed-generator).
//
// <raw> is the contributor's folder of downloads, kept outside the repository: fdc/ (the four FoodData Central archives),
// menustat/ (New York City's table) and compendium/ (the 22 heading pages). --raw is needed only after a new download or when
// tools/build-catalog.cjs sorts foods into other categories. It checks the SHA-256 of each file, writes one line per food and
// activity found in them to <raw>/morselog-collection.jsonl (also those the App leaves out; deleted again at the end) and runs
// collect_stats.py --write on it. The Python scripts run with -I (isolated: no user site, no environment, no current or script
// directory on sys.path); only the skill's scripts directory is added.
//
// Why an export: check_real_data.py wants every record kind as an array in every seed file it is given. The foods and activities
// are package data (data/catalog.json, data/met.json), not part of a seed, and each account is a seed of its own. So the check
// reads one export with the ID, the date and the text of every record. Left out are numbers, dates, IDs and single words, which
// the check's scan for contact data cannot match (`text` below decides, and nothing else is dropped). The complete records are in
// data/ and seeds/; --check rebuilds the export from them and requires the same bytes.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawnSync} = require('node:child_process');
const {RELEASES, writeCollection} = require('./build-catalog.cjs');
const plugin = require('../plugin.cjs');
const GENERATOR = require('./generate-seeds.cjs');

const APP_DIR = path.join(__dirname, '..');
const REPO = path.join(APP_DIR, '..', '..');
const APP_REL = 'apps/morselog';
const SKILL = path.join(REPO, 'skills', 'env', 'skills', 'env-real-data', 'scripts');
const CATALOG = 'data/catalog.json', MET = 'data/met.json', INDEX = 'seeds/index.json', DATASET = 'contribution/dataset.json';
const EXPORT = 'evidence/data/dataset-export.json';
const ZONE = 'America/Los_Angeles';      // the zone of the default account; every date of a diary is that person's own local date
const CLOCK = require('../fixtures/clock.json').initial_time, TODAY = CLOCK.slice(0, 10);
const COMPENDIUM = 'compendium-2024', isFdc = r => r.id.startsWith('fdc-'), isMenuStat = r => r.id.startsWith('menustat-');
const COLLECTION = 'morselog-collection.jsonl';
// When each source was collected: collection.collected_at in contribution/dataset.json, copied into every label so the two
// cannot disagree.
const COLLECTED_AT = Object.fromEntries(require('../' + DATASET).sources.filter(s => s.collection).map(s => [s.source_id, s.collection.collected_at]));
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const readText = rel => fs.readFileSync(path.join(APP_DIR, rel), 'utf8');
const fmt = n => Number(n).toLocaleString('en-US');
const sum = list => list.reduce((a, b) => a + b, 0);
const percent = (a, b) => (a / b * 100).toFixed(a / b < 0.01 ? 2 : 1) + '%';
const list = words => (words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1]);

// ---------------------------------------------------------------------------------------------------
// Record kinds. The two public ones are real; the others are an account's own records.
const PRIVATE = 'an account\'s own records, which no source publishes: generated for invented people by tools/generate-seeds.cjs';
const own = (kind, title, what, date = null, more = {}) => ({kind, title, what, dated: date, id_field: 'id', date_field: date && 'date', public: false,
  reason: what + '; ' + PRIVATE, public_fields: [], identifying_fields: [], ...more});
const publicKind = (kind, title, idField, filters, publicFields, from) => ({kind, title, id_field: idField, date_field: null, public: true, catalogue: true, time_sensitive: false,
  filters, distribution_fields: filters, text_fields: [], text_policy: 'facts-only', picture_fields: [], public_fields: publicFields, identifying_fields: [],
  loaded_from: from + ' (package data, read by the App at run time; not part of env.load_seed)'});
const KINDS = [
  publicKind('catalog_foods', 'catalog foods', 'id', ['release', 'category'], ['source_name'], CATALOG),
  publicKind('activities', 'exercise activities', 'code', ['category'], ['name'], MET),
  own('profile', 'profiles', 'the account holder, their settings and the names of the people they share with', null, {people_fields: ['display_name', 'people'], people: 'invented'}),
  own('days', 'diary days', 'day notes, completed and reopened days', 'date'),
  own('entries', 'diary entries', 'what a person ate, with edits and deletions. Each points at a real catalog food, a food of theirs or a recipe of theirs, and copies no nutrient value', 'date'),
  own('custom_foods', 'custom foods', 'foods a person typed in from labels and estimates, with their revisions'),
  own('recipes', 'recipes', 'a person\'s recipes. Mixed in the proposal\'s sense: the ingredients are real foods; names, amounts and servings are generated'),
  own('target_versions', 'target versions', 'a person\'s targets over time, with the limits a clinician set', 'effective_from'),
  own('biometrics', 'readings', 'weight, blood pressure, glucose, sleep, laboratory and other readings', 'taken_at'),
  own('exercise', 'exercise', 'what a person did and for how long. The activity codes and MET values are the Compendium\'s', 'date'),
  own('water', 'water', 'the water a person logged', 'date'),
  own('fasts', 'fasts', 'a person\'s fasts', 'start_at'),
  own('periods', 'periods', 'menstrual periods, for the people who track them', 'start'),
  own('weight_goals', 'weight goals', 'a person\'s weight goals', 'effective_from'),
  own('custom_measures', 'own measures', 'measures a person defined'),
  own('macro_templates', 'macro templates', 'named macro plans', 'created_at'),
  own('macro_schedules', 'macro schedules', 'the weekday plan of those templates', 'effective_from'),
  own('day_targets', 'day targets', 'targets for single days', 'date'),
  own('saved_meals', 'saved meals', 'groups of foods a person saved', 'created_at'),
  own('repeat_items', 'repeating items', 'items added every week', 'from'),
  own('favorites', 'favorites', 'the foods a person starred', 'added_at'),
  own('grants', 'shares', 'what a person shares with a coach, a dietitian, a clinician or a friend, all invented', 'invited_at'),
  own('proposals', 'proposals', 'target changes an invented professional proposed', 'received_at'),
  own('notices', 'notices', 'the messages about shares and proposals', 'at'),
  own('catalog_corrections', 'catalog corrections', 'corrections that arrive only as the morselog.catalog.corrected Infra event; none in the seeds')
];
const PRIVATE_KINDS = KINDS.filter(k => !k.public);

const live = entry => !entry.history || entry.history[entry.history.length - 1].change !== 'deleted';

// The strings of a record that the scan could match. Everything else is a number, a date, a time, an ID or one word.
const PLAIN = [/^[a-z][a-z0-9_]*$/, /^[a-z]+(-[A-Za-z0-9_]+)+(:\d{4}-\d\d-\d\d)?$/, /^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d)?([+-]\d\d:\d\d|Z))?$/, /^\d\d:\d\d$/, /^\d{5}$/, /^$/];
function text(record) {
  const out = new Set(), walk = v => {
    if (typeof v === 'string') { if (!PLAIN.some(re => re.test(v))) out.add(v); } else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(record);
  return [...out];
}

// ---------------------------------------------------------------------------------------------------
function build() {
  const catalogText = readText(CATALOG), metText = readText(MET), indexText = readText(INDEX);
  const catalog = JSON.parse(catalogText), met = JSON.parse(metText), index = JSON.parse(indexText);
  const m = JSON.parse(readText('data/catalog-manifest.json')), release = Object.fromEntries(m.releases.map(r => [r.id, r]));
  const foods = catalog.foods.map(f => ({id: f.id, name: f.name, source_name: f.s ?? f.name, release: catalog.releases[f.r].id, category: f.c, ...(f.per ? {per: f.per} : {}), portions: f.p.map(([label]) => label)}));
  const rows = {catalog_foods: foods, activities: met.activities, ...Object.fromEntries(PRIVATE_KINDS.map(k => [k.kind, []]))};

  // The accounts, one seed file each.
  const accounts = [], releaseOf = new Map(foods.map(f => [f.id, f.release])), used = new Set(), codes = new Set(), files = {};
  const pin = x => { if (x && releaseOf.has(x.id)) used.add(x.id); };
  index.users.forEach((u, place) => {
    const file = 'seeds/' + u.file, seedText = readText(file), seed = JSON.parse(seedText);
    if (sha256(seedText) !== u.sha256) throw new Error(file + ' is not the file ' + INDEX + ' lists (run node tools/generate-seeds.cjs --users all)');
    files[file] = {bytes: Buffer.byteLength(seedText), sha256: u.sha256};
    const forgotten = Object.keys(seed).filter(k => Array.isArray(seed[k]) && !rows[k]);
    if (forgotten.length) throw new Error('record kinds of ' + file + ' without an entry in KINDS: ' + forgotten.join(', '));
    const user = place + 1;      // the person's place in seeds/index.json
    rows.profile.push({id: seed.profile.person_id, user, account: u.id, display_name: seed.profile.display_name, people: u.binding.people.map(p => p.name), text: text([seed.profile, seed.settings, u.traits])});
    const counts = {};
    for (const k of PRIVATE_KINDS.slice(1)) {
      const of = seed[k.kind] || [];
      counts[k.kind] = of.length;
      for (const r of of) {
        const date = k.dated && String(r[k.dated]).slice(0, 10), words = text(r);
        if (k.dated && !/^\d{4}-\d\d-\d\d$/.test(date)) throw new Error(u.id + ' ' + r.id + ': no date in ' + k.dated);
        rows[k.kind].push({id: r.id, user, ...(k.dated ? {date} : {}), ...(words.length ? {text: words} : {})});
      }
    }
    for (const e of seed.entries) pin(e.food);
    for (const r of seed.recipes) for (const v of r.versions) for (const i of v.ingredients) pin(i.food);
    for (const s of seed.saved_meals) for (const i of s.items) pin(i.food);
    for (const r of seed.repeat_items) pin(r.food);
    for (const f of seed.favorites) pin({id: f.food_id});
    for (const e of seed.exercise) if (e.code) codes.add(e.code);
    accounts.push({...u, seed_file: file, counts, total: plugin.records(seed).length, dates: new Set(seed.entries.filter(live).map(e => e.date))});
  });

  // Export: one record per line.
  const lines = ['{'];
  KINDS.forEach((k, i) => {
    const of = rows[k.kind], comma = i < KINDS.length - 1 ? ',' : '';
    if (!of.length) { lines.push(JSON.stringify(k.kind) + ': []' + comma); return; }
    lines.push(JSON.stringify(k.kind) + ': [');
    of.forEach((r, j) => lines.push(JSON.stringify(r) + (j < of.length - 1 ? ',' : '')));
    lines.push(']' + comma);
  });
  const exportText = lines.join('\n') + '\n}\n';

  // Labels: foods and activities are real; every record of an account is synthetic. The page of a USDA food is the release archive
  // it was read from, that of a restaurant item the city's table (its two files one after the other), that of an activity the web
  // page of its heading. Accounts number their records alike (ent-000001 in each), so one label stands for that ID in all of them.
  const labels = {}, pages = {};
  const label = (id, value) => { if (labels[id] && JSON.stringify(labels[id]) !== JSON.stringify(value)) throw new Error('Two labels for the record ID ' + id); labels[id] = value; };
  const real = (source, page) => {
    if (!COLLECTED_AT[source]) throw new Error('No collected_at in ' + DATASET + ' for ' + source);
    pages[page.file] = page.sha256;
    return {label: 'real', source_id: source, collected_at: COLLECTED_AT[source], page_sha256: page.sha256};
  };
  const page = Object.fromEntries(RELEASES.map(r => [r.id, {file: isFdc(r) ? 'fdc/' + r.archive : 'menustat/nyc-qgc5-ecnb/rows-0.csv + rows-1.csv', sha256: release[r.id].sha256}]));
  const heading = Object.fromEntries(met.categories.map(c => [c.id, {file: 'compendium/' + c.file, sha256: c.sha256}]));
  for (const f of foods) label(f.id, real(f.release, page[f.release]));
  for (const a of met.activities) label(a.code, real(COMPENDIUM, heading[a.category]));
  const recipe = {label: 'synthetic', reason: 'generated recipe; its ingredients are real foods (mixed in the proposal\'s sense), its name, amounts and servings are not'};
  for (const k of PRIVATE_KINDS) for (const r of rows[k.kind]) label(r.id, k.kind === 'recipes' ? recipe : {label: 'synthetic'});
  // In the order of the IDs, so that a new display name, which moves a food in the catalog, does not draw other examples.
  const labelText = '{\n' + Object.entries(labels).sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, l]) => JSON.stringify(id) + ': ' + JSON.stringify(l)).join(',\n') + '\n}\n';

  const usedBy = Object.fromEntries(RELEASES.map(r => [r.id, [...used].filter(id => releaseOf.get(id) === r.id).length]));
  const collected = r => r.fdc_total ?? r.rows, listed = sum(m.releases.map(collected));
  return {catalog, met, m, release, foods, rows, accounts, files, exportText, labelText, pages, used, usedBy, codes, collected, listed,
    inputs: {[CATALOG]: {bytes: Buffer.byteLength(catalogText), sha256: sha256(catalogText), kinds: ['catalog_foods']}, [MET]: {bytes: Buffer.byteLength(metText), sha256: sha256(metText), kinds: ['activities']},
      [INDEX]: {bytes: Buffer.byteLength(indexText), sha256: sha256(indexText), kinds: PRIVATE_KINDS.map(k => k.kind), accounts: accounts.length}}};
}

// ---------------------------------------------------------------------------------------------------
// How the App's records were chosen, in words, with the counts of data/catalog-manifest.json. [heading, sentence] each.
function selection(b) {
  const {m, release, foods, accounts} = b, [fnd, sr, sv, br, m18, m17] = RELEASES.map(r => release[r.id]), r = m.restaurants, chains = r.chains, over = r.left_out['over the limit for one chain'];
  const branded = f => f.release === br.id, generic = f => [fnd.id, sr.id, sv.id].includes(f.release);
  const values = new Map(b.catalog.foods.map(f => [f.id, f.n.split(',').filter(x => x !== '').length])), reports = test => Math.round(sum(foods.filter(test).map(f => values.get(f.id))) / foods.filter(test).length);
  return [
    ['Collected', 'the four FoodData Central releases in full, ' + fmt(fnd.fdc_total + sr.fdc_total + sv.fdc_total + br.fdc_total) + ' foods; New York City\'s MenuStat table in full, ' + fmt(r.rows) + ' rows (' + fmt(m18.rows) + ' of January 2018, ' + fmt(m17.rows) +
      ' of January 2017); and the ' + fmt(b.met.activities.length) + ' activities of the 2024 Adult Compendium. Nothing in the App\'s food or exercise data comes from Cronometer.'],
    ['Generic foods', 'every Foundation, SR Legacy and Survey food that passes the rules, ' + fmt(fnd.selected + sr.selected + sv.selected) + ' of ' + fmt(fnd.fdc_total + sr.fdc_total + sv.fdc_total) +
      '. Left out: baby food, formula and human milk; "industrial" items; foods without a food group; foods without energy, protein, fat or carbohydrate, or with a negative value; and, of foods with the same name, all but the one with household portions or more nutrients.'],
    ['Packaged foods', fmt(br.selected) + ' of ' + fmt(br.eligible) + ' usable products (sold in the United States, label data from ' + m.branded_since + ' or later, a serving with a household measure, one record per barcode). First the ' + fmt(m.known_products.found) +
      ' widely sold products of tools/known-products.txt that have a usable record; then a sample with a quota for each of FDC\'s ' + fmt(m.branded_strata.length) + ' branded categories, in proportion to the square root of its size, one product of each brand in turn; then the ' +
      fmt(br.selected - sum(m.branded_strata.map(s => s.selected))) + ' dishes and products of tools/added-products.txt that the lookup had missed. No random numbers. One gap of the sample is a slip of ours: the rule that leaves out pet food finds "dog" in the aisle "Sausages, Hotdogs & Brats" and in its frozen sister, so their 19,903 labels were never drawn. 21 well-known ones are taken by id; most of the App\'s sausages and hot dogs are generic foods and restaurant items.'],
    ['Restaurant items', fmt(r.selected) + ' of ' + fmt(r.usable) + ' items with energy, fat, carbohydrate and protein, from all ' + chains.length + ' chains of the table. One version of each item first (the middle size, the usual crust or milk), then the others in turn, up to ' +
      r.limit.dishes + ' dishes, ' + r.limit.drinks + ' drinks and ' + r.limit.parts + ' sides and sauces for a chain (more where a menu is mostly drinks or parts); ' + fmt(over) + ' items are over that limit. Left out before it: extras and build-your-own rows, combos, drinks of other makers, and values that cannot be true. ' +
      fmt(sum(chains.map(c => c.weighed))) + ' have a published weight or volume; ' + fmt(m.per_serving) + ' have none and are kept per serving, with no weight guessed.'],
    ['Why the shares differ from the collection', percent(br.fdc_total, b.listed) + ' of what was collected is label records of packaged foods, which report about ' + reports(branded) + ' nutrients each. The generic foods report about ' + reports(generic) +
      ' and are what people log for food cooked at home, so all of them are taken and packaged foods are sampled. Restaurant items are mostly dishes, so "meals and side dishes" has a larger share in the App than in the collection.'],
    ['Activities', 'all ' + fmt(b.met.activities.length) + ', unchanged.'],
    ['Accounts', fmt(accounts.length) + ' invented people, all generated and all delivered. They use ' + fmt(b.used.size) + ' different catalog foods (' + RELEASES.filter(x => b.usedBy[x.id]).map(x => fmt(b.usedBy[x.id]) + ' ' + x.dataset).join('; ') + ') and ' + b.codes.size + ' activities, chosen by each person\'s written menus and habits.']
  ];
}

function manifestOf(b, current) {
  const {m, release, foods, rows, accounts, listed} = b, [fnd, sr] = RELEASES.map(r => release[r.id]);
  const apples = foods.filter(f => /\bapples?\b/i.test(f.source_name)), two = apples.filter(f => [fnd.id, sr.id].includes(f.release)).length;
  const zero = {real_usda: 0, real_menustat: 0, real_compendium: 0, collected_from_cronometer: 0, synthetic: 0};
  return {
    schema: 'pale.real-data.v1',
    app: 'morselog',
    timezone: ZONE,
    product: 'Cronometer',
    seed_files: [EXPORT],
    labels: 'evidence/data/labels.json',
    kinds: KINDS.map(({title, what, dated, loaded_from, ...k}) => ({...k, path: k.kind, ...(loaded_from ? {loaded_from} : {})})),
    record_counts: Object.fromEntries(KINDS.map(k => [k.kind, {...zero, ...(k.kind === 'catalog_foods' ? {real_usda: foods.filter(f => f.id.startsWith('fdc-')).length, real_menustat: foods.filter(f => f.id.startsWith('rst-')).length}
      : k.kind === 'activities' ? {real_compendium: rows.activities.length} : {synthetic: rows[k.kind].length})}])),
    accounts: {index: INDEX, seed_files: accounts.length, cities: new Set(accounts.map(a => a.city)).size, records: sum(accounts.map(a => a.total)), bytes: sum(accounts.map(a => a.bytes))},
    local_collection: current?.local_collection ?? [],
    selection: selection(b).map(([h, s]) => h + ': ' + s).join(' '),
    product_counts: [
      {kind: 'catalog_foods', count: listed, captured: '2026-12-31', query: 'everything the six releases list: ' + m.releases.map(r => r.dataset + ' ' + fmt(b.collected(r))).join(', ') + '. For "apple" in Foundation and SR Legacy the API of FoodData Central returns 95 foods (2026-12-18); the App holds ' +
        two + ' of those two releases with the word in the source\'s name, and ' + fmt(apples.length) + ' over all six. Cronometer\'s database was not read or counted'},
      {kind: 'activities', count: rows.activities.length, captured: COLLECTED_AT[COMPENDIUM].slice(0, 10), query: 'the activities on the 22 heading pages of the 2024 Adult Compendium of Physical Activities (https://pacompendium.com/adult-compendium/)'}],
    leak_scan: current?.leak_scan ?? {run_at: null, terms: 0, hits: null, covers: []},
    note: 'Sources are declared once, in contribution/dataset.json. record_counts says, per record kind, how many are real and from which source, collected from Cronometer, and synthetic. public_fields are the published facts of a public kind; ' +
      'identifying_fields is empty for every kind, because no collected page holds a private value. local_collection, local_distributions and leak_scan are written by collect_stats.py from the raw folder, which stays outside the repository. ' +
      'The seed file named here is an export (tools/real-data.cjs): the foods, the activities, and the ID, date and text of all records of the ' + accounts.length + ' seed files in ' + INDEX + '. evidence/coverage/ counts the records Core loads.',
    clocks: {[EXPORT]: CLOCK},
    product_domains: ['cronometer.com'],
    export: {file: EXPORT, tool: 'tools/real-data.cjs', inputs: b.inputs, seed_files: b.files, raw_pages: b.pages},
    ...(current?.local_distributions ? {local_distributions: current.local_distributions} : {})
  };
}

// ---------------------------------------------------------------------------------------------------
function recordKinds(b, man) {
  const {m, rows, accounts, listed, release} = b, lc = Object.fromEntries((man.local_collection || []).map(x => [x.kind, x])), L = [];
  const row = c => L.push('| ' + c.join(' | ') + ' |'), n = k => rows[k].length, counts = man.record_counts;
  const total = key => sum(KINDS.map(k => counts[k.kind][key])), synthetic = total('synthetic');
  L.push('# Real and synthetic data in Morselog', '', 'Written by `tools/real-data.cjs`; do not edit. Commands at the end.', '');
  L.push('- **Foods: ' + fmt(n('catalog_foods')) + ', all real.** ' + fmt(counts.catalog_foods.real_usda) + ' from USDA FoodData Central and ' + fmt(counts.catalog_foods.real_menustat) + ' items of ' + m.restaurants.chains.length + ' restaurant chains from New York City\'s MenuStat.');
  L.push('- **Activities: ' + fmt(n('activities')) + ', all real,** from the 2024 Adult Compendium.');
  L.push('- **People: ' + accounts.length + ' in ' + man.accounts.cities + ' cities, all synthetic,** with ' + fmt(man.accounts.records) + ' records in ' + accounts.length + ' seed files.');
  L.push('- **From Cronometer: nothing** in the food, nutrition or exercise data.', '');
  L.push('Window: 2025-01-01 to 2026-12-31. The diaries run to the clock, ' + CLOCK + '. Every diary date is a local date of that person.', '');

  L.push('## Collected locally, and what the App carries', '');
  row(['Source', 'Data from', 'Collected (UTC)', 'Records collected', 'Pass the rules', 'In the App', 'Share', 'Used by the people']);
  row(['---', '---', '---', '---:', '---:', '---:', '---:', '---:']);
  for (const r of m.releases) row([(isFdc(r) ? 'USDA ' : '') + r.dataset + ' (`' + r.id + '`)', r.published, COLLECTED_AT[r.id].slice(0, 10), fmt(b.collected(r)) + (r.barcodes ? ' (' + fmt(r.barcodes) + ' barcodes)' : ''), fmt(r.eligible), fmt(r.selected), percent(r.selected, b.collected(r)), fmt(b.usedBy[r.id])]);
  row(['2024 Adult Compendium (`' + COMPENDIUM + '`)', '2024', COLLECTED_AT[COMPENDIUM].slice(0, 10), fmt(n('activities')), fmt(n('activities')), fmt(n('activities')), '100%', fmt(b.codes.size)]);
  row(['**Total**', '', '', '**' + fmt(listed + n('activities')) + '**', '', '**' + fmt(n('catalog_foods') + n('activities')) + '**', percent(n('catalog_foods') + n('activities'), listed + n('activities')), '']);
  const byDay = {};
  for (const [id, c] of [...m.releases.map(r => [r.id, b.collected(r)]), [COMPENDIUM, n('activities')]]) { const d = COLLECTED_AT[id].slice(0, 10); byDay[d] = (byDay[d] || 0) + c; }
  L.push('', 'By month: all of it was collected in December 2026 (' + Object.keys(byDay).sort().map(d => fmt(byDay[d]) + ' on the ' + d.slice(8) + (d.endsWith('31') ? 'st' : d.endsWith('22') ? 'nd' : d.endsWith('23') ? 'rd' : 'th')).join(', ') + '). "Data from" is when the source published it. The restaurant values are from January 2018 and January 2017, and the food\'s details say so. The check\'s own report gives collection dates in Los Angeles time, so some are a day earlier.', '');
  L.push('**How the App\'s records were chosen**', '');
  for (const [h, s] of selection(b)) L.push('- **' + h + ':** ' + s);
  L.push('', 'The rules in full, with the number of foods each one removed and the counts by chain and category: [`data/PROVENANCE.md`](../../data/PROVENANCE.md).', '');
  row(['Kind', 'Files', 'Bytes', 'SHA-256 of the sorted file list']);
  row(['---', '---:', '---:', '---']);
  for (const k of KINDS.filter(k => k.public)) if (lc[k.kind]) row([k.title, lc[k.kind].raw_files, fmt(lc[k.kind].raw_bytes), '`' + lc[k.kind].raw_list_sha256 + '`']);
  L.push('', 'The files are the four FoodData Central archives, the two parts of the MenuStat table and the 22 Compendium pages, as downloaded. They stay outside the repository; the sources still offer them, and their SHA-256 are in `real-data.json`.', '');

  L.push('## Real, mixed and synthetic, by record kind', '');
  row(['Record kind', 'Real', 'Mixed', 'Synthetic', 'People who have any', '`public_fields`', 'What it is']);
  row(['---', '---:', '---:', '---:', '---:', '---', '---']);
  row(['catalog foods', fmt(n('catalog_foods')), 0, 0, '', '`source_name`', 'foods with nutrients and portions (`' + CATALOG + '`)']);
  row(['exercise activities', fmt(n('activities')), 0, 0, '', '`name`', 'activities with their MET value (`' + MET + '`)']);
  for (const k of PRIVATE_KINDS) row([k.title, 0, 0, fmt(n(k.kind)), k.kind === 'profile' ? accounts.length : accounts.filter(a => a.counts[k.kind]).length, 'none', k.what]);
  row(['**Total**', '**' + fmt(total('real_usda') + total('real_menustat') + total('real_compendium')) + '**', '**0**', '**' + fmt(synthetic) + '**', '', '', '']);
  L.push('', 'The synthetic records are ' + PRIVATE + '. The total counts the ' + accounts.length + ' profiles; Core counts the other ' + fmt(man.accounts.records) + ' records. `identifying_fields` is empty for every kind: no collected page holds a private value. The default targets (`data/dri.json`, sources `dga` and `nih-ods`) are real public values without record IDs.', '');

  L.push('## People and records by city', '');
  const cities = [...new Set(accounts.map(a => a.city))], cols = ['entries', 'biometrics', 'exercise', 'target_versions', 'grants'];
  row(['City', 'People', 'Full diaries', 'Dates with food logged', 'Diary entries', 'Readings', 'Exercise', 'Target versions', 'Shares', 'All records']);
  row(['---', ...Array(9).fill('---:')]);
  const dates = of => new Set(of.flatMap(a => [...a.dates])).size, line = (name, of) => row([name, of.length, of.filter(a => a.full_diary).length, fmt(dates(of)), ...cols.map(c => fmt(sum(of.map(a => a.counts[c])))), fmt(sum(of.map(a => a.total)))]);
  for (const c of cities) line(c, accounts.filter(a => a.city === c));
  line('**All**', accounts);
  const first = accounts.flatMap(a => [...a.dates]).sort()[0];
  L.push('', 'Diary entries include deleted ones; dates do not. "Dates" counts each calendar date once, so ' + fmt(dates(accounts)) + ' means that somebody logged food on ' + fmt(dates(accounts)) + ' of the ' + fmt((Date.parse(TODAY) - Date.parse(first)) / 864e5 + 1) + ' days from ' + first + ' to ' + TODAY +
    '. All of it is synthetic. Each person, by month and kind: [`coverage/users.md`](../coverage/users.md).', '');

  L.push('## The minimums of the draft standard (#832)', '');
  L.push('The draft asks for a year and 300 dates of real public observations, and for 50 real places in each of ten cities. Morselog holds no public record of either type, so neither minimum applies:', '');
  row(['Record kind', 'Class', 'Why the minimum does not apply', 'What stands there instead']);
  row(['---', '---', '---', '---']);
  row(['foods, activities', 'public, static', 'A food has no day on which it happened and no place. MenuStat gives national menus, not branches. Release dates are publication dates and are not counted as observations', fmt(listed) + ' records collected, ' + fmt(n('catalog_foods')) + ' foods in ' + m.categories.length + ' categories and from ' + m.restaurants.chains.length + ' chains']);
  row(['diaries, readings, shares and the rest', 'private, dated', 'Real diaries are private and may not be collected; the draft says private histories stay synthetic', 'Ten people in each of the draft\'s ten cities, with that city\'s time zone, holidays and food; at least ' + fmt(Math.min(...cities.map(c => dates(accounts.filter(a => a.city === c))))) + ' dates with food logged in each city']);
  L.push('', 'These dates and cities are synthetic. They do not count as real ones.', '');

  L.push('## Notes', '');
  L.push('- **Names.** `source_name` is the source\'s own name for a food (USDA\'s description, MenuStat\'s "restaurant and item"), unchanged but for stray spaces. `name` is Morselog\'s short form of it, `category` is Morselog\'s, and portion labels are reworded. Nutrient values are rounded to four significant digits, and restaurant values are converted to 100 g or 100 ml where the table gives a weight or volume.');
  L.push('- **Restaurant foods.** The review asked for the chains\' own nutrition tables. Of 13 chains\' sites checked on 2026-12-31, 7 forbid copying or scraping, 4 answered 403 and 2 had no terms that could be found. None was used. MenuStat holds what the chains published, collected by the city\'s health department, and the city places no restrictions on it ([`NOTICE-menustat.md`](../../data/NOTICE-menustat.md)).');
  L.push('- **Cronometer.** Its terms forbid republishing its nutrition data and using its site to develop or test AI. Nothing in the food, nutrition or exercise data comes from it. The eight pages saved from the author\'s own browser session on 2026-12-18 served as the reference for layout and functions. In this round a program read only its terms, `robots.txt` and sitemap; two public pages were fetched and deleted unread.');
  L.push('- **Recipes** are mixed in the proposal\'s sense: real ingredients, generated amounts. The check wants private records labeled `synthetic`, so they are.');
  L.push('- **Record IDs.** Every account numbers its records from 1, so `ent-000001` exists in each. `labels.json` has one label for the ID, and the export gives the account in `user`: its place in `seeds/index.json`, from 1.');
  L.push('- **Lists written for the App.** Fasting patterns, macro presets and kinds of measure (`data/fasting.json`, `data/macro-presets.json`, `data/measures.json`) are Morselog\'s own. They are settings, not records.');
  L.push('- **Page hashes.** The `page_sha256` of a USDA food is that of its release archive, of a restaurant item that of the two parts of the MenuStat table one after the other, and of an activity that of its Compendium page.');
  L.push('- **Examples.** The check draws three real records with a number taken from `labels.json`. Each picture in `examples/` puts the source beside the stored record (`examples/capture.py`). `rst-175062.png` is one more, so that a restaurant item without a weight is shown too.', '');
  L.push('## Run it', '', 'From the repository root:', '', '```sh');
  L.push('node apps/morselog/tools/real-data.cjs               # write the evidence and run the check');
  L.push('node apps/morselog/tools/real-data.cjs --check       # everything current, check passes');
  L.push('node apps/morselog/tools/real-data.cjs --raw <raw>   # after a new download: count the collection first', '```', '');
  return L.join('\n');
}

// ---------------------------------------------------------------------------------------------------
// contribution/dataset.json describes the default seed (Core checks its record count) and the generator of all accounts. Its
// words are written there; its numbers come from here.
function datasetText(b) {
  const dataset = JSON.parse(readText(DATASET)), maya = b.accounts.find(a => a.file === 'default.json'), generator = dataset.sources.find(s => s.source_id === 'seed-generator'), P = generator.generation.parameters;
  dataset.expected_counts.records = maya.total;
  Object.assign(generator.generation, {tool_version: GENERATOR.VERSION, seed: GENERATOR.PRNG_SEED});
  P.records = Object.fromEntries(Object.entries(maya.counts).filter(([, c]) => c));
  P.all_accounts = {...P.all_accounts, seed_files: b.accounts.length, cities: [...new Set(b.accounts.map(a => a.city))], records: sum(b.accounts.map(a => a.total)), bytes: sum(b.accounts.map(a => a.bytes)), full_diaries: b.accounts.filter(a => a.full_diary).length};
  P.catalog = CATALOG + ' (sha256 ' + b.inputs[CATALOG].sha256 + ')';
  // A count written in a description must be the present one.
  const says = (id, ...numbers) => { const s = id ? dataset.sources.find(x => x.source_id === id) : dataset; for (const x of numbers) if (!s.description.includes(fmt(x))) throw new Error(DATASET + ': the description of ' + (id || 'the dataset') + ' does not say ' + fmt(x)); };
  for (const r of b.m.releases) says(r.id, r.selected);
  says(null, b.foods.length, b.rows.activities.length, b.accounts.length);
  return JSON.stringify(dataset, null, 2) + '\n';
}

// ---------------------------------------------------------------------------------------------------
// The skill's scripts, isolated (-I): only the scripts directory is put on sys.path.
function python(script, args) {
  const code = 'import runpy, sys; d, s = sys.argv[1], sys.argv[2]; sys.path.insert(0, d); sys.argv = [s] + sys.argv[3:]; runpy.run_path(s, run_name="__main__")';
  const r = spawnSync('python3', ['-I', '-B', '-c', code, SKILL, path.join(SKILL, script), ...args], {cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
  if (r.error) throw r.error;
  return r;
}
const runCheck = htmlRel => python('check_real_data.py', ['--app', APP_REL, '--html', APP_REL + '/' + htmlRel]);
const write = (rel, content) => { fs.mkdirSync(path.dirname(path.join(APP_DIR, rel)), {recursive: true}); fs.writeFileSync(path.join(APP_DIR, rel), content); };
const current = rel => fs.existsSync(path.join(APP_DIR, rel)) ? fs.readFileSync(path.join(APP_DIR, rel), 'utf8') : null;
const withoutCollected = ({local_collection, local_distributions, leak_scan, ...rest}) => JSON.stringify(rest);
const FILES = {manifest: 'evidence/data/real-data.json', labels: 'evidence/data/labels.json', kinds: 'evidence/data/record-kinds.md', md: 'evidence/data/real-data-report.md', html: 'evidence/data/real-data-report.html'};

// Everything collected, counted from the downloads themselves. writeCollection checks the SHA-256 of the MenuStat files and, for
// USDA, reads the archives checked here.
async function collect(b, raw) {
  for (const [file, hash] of Object.entries(b.pages)) {
    if (file.includes(' + ')) continue;
    const f = path.join(raw, file), got = fs.existsSync(f) ? sha256(fs.readFileSync(f)) : 'no such file';
    if (got !== hash) throw new Error(f + ': SHA-256 ' + got + ', expected ' + hash);
  }
  const parsed = path.join(raw, COLLECTION), fd = fs.openSync(parsed, 'w');
  try {
    await writeCollection(path.join(raw, 'fdc'), fd, console.log);
    const file = Object.fromEntries(b.met.categories.map(c => [c.id, 'compendium/' + c.file]));
    fs.writeSync(fd, b.met.activities.map(a => JSON.stringify({kind: 'activities', source_id: COMPENDIUM, collected_at: COLLECTED_AT[COMPENDIUM].slice(0, 10), page: file[a.category], date: null,
      fields: {code: a.code, category: a.category}})).join('\n') + '\n');
    fs.closeSync(fd);
    const r = python('collect_stats.py', ['--app', APP_REL, '--raw', raw, '--parsed', parsed, '--write']);
    process.stdout.write(r.stdout); process.stderr.write(r.stderr);
    if (r.status !== 0) throw new Error('collect_stats.py exited ' + r.status);
  } finally { fs.rmSync(parsed, {force: true}); }
}

async function main() {
  const args = process.argv.slice(2), check = args.includes('--check'), raw = args.includes('--raw') ? path.resolve(args[args.indexOf('--raw') + 1]) : null;
  const b = build(), present = current(FILES.manifest) ? JSON.parse(current(FILES.manifest)) : null, dataset = datasetText(b);
  if (check) {
    const fails = [], man = manifestOf(b, present), collected = Object.fromEntries((present?.local_collection || []).map(x => [x.kind, x.records]));
    const same = (rel, content) => { if (current(rel) !== content) fails.push(rel + ' is not current (run node apps/morselog/tools/real-data.cjs)'); };
    same(DATASET, dataset);
    same(EXPORT, b.exportText);
    same(FILES.labels, b.labelText);
    if (!present || withoutCollected(present) !== withoutCollected(man)) fails.push(FILES.manifest + ' differs outside the collect_stats.py fields');
    if (collected.catalog_foods !== b.listed || collected.activities !== b.met.activities.length) fails.push('local_collection does not count the whole collection (run with --raw)');
    same(FILES.kinds, recordKinds(b, man));
    const tmp = 'evidence/data/.real-data-report.check.html', r = runCheck(tmp), html = current(tmp);
    fs.rmSync(path.join(APP_DIR, tmp), {force: true});
    if (r.status !== 0) fails.push('check_real_data.py exits ' + r.status + '\n' + r.stdout.slice(r.stdout.indexOf('## Evidence checks')).trim());
    same(FILES.md, r.stdout);
    same(FILES.html, html);
    console.log(JSON.stringify({check_real_data_exit: r.status, foods: b.foods.length, activities: b.met.activities.length, accounts: b.accounts.length, account_records: man.accounts.records, collected: b.listed + b.met.activities.length, stale_or_failed: fails.length}));
    for (const f of fails) console.error('FAIL: ' + f);
    process.exit(fails.length ? 1 : 0);
  }
  write(DATASET, dataset);
  write(EXPORT, b.exportText);
  write(FILES.labels, b.labelText);
  // Keep the manifest in the layout collect_stats.py writes (json.dump, indent 2, no final newline).
  write(FILES.manifest, JSON.stringify(manifestOf(b, present), null, 2));
  if (raw) await collect(b, raw);
  write(FILES.kinds, recordKinds(b, JSON.parse(current(FILES.manifest))));
  const r = runCheck(FILES.html);
  write(FILES.md, r.stdout);
  process.stderr.write(r.stderr);
  console.log('wrote ' + [DATASET, EXPORT, ...Object.values(FILES)].join(', '));
  console.log(r.stdout.slice(r.stdout.indexOf('## Evidence checks')).trim());
  process.exit(r.status);
}

if (require.main === module) main().catch(e => { console.error(e.stack); process.exit(1); });
