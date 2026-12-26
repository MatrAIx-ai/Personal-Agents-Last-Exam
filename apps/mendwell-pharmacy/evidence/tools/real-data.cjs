'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const appDir = path.resolve(__dirname, '..', '..');
const lib = require(path.join(appDir, 'dataset', 'lib.cjs'));
const STORE_PAGES = lib.read('dataset/store-pages.json'), CASH_PRICES = lib.read('dataset/cash-prices.json'), PHOTOS = lib.read('gui/photos/PHOTOS.json').photos;

const DIR = 'evidence/data/', LABELS = ['real', 'mixed', 'filled', 'synthetic'];
const SEEDS = [
  { from: 'fixtures/minimal.json', view: DIR + 'seeds/fixture.json', clock: lib.REFERENCE, about: 'the task fixture' },
  { from: lib.FILES.full, view: DIR + 'seeds/dataset.json', clock: lib.END, about: 'the delivery dataset at the end of its window; a Task loads a selection of it' },
];
const MONTHS = { view: DIR + 'seeds/by-month.json', from: [lib.FILES.base, lib.FILES.replay], clock: lib.END, about: 'the public values that change over time, as the App shows them on the 15th of each month' };
const LOCAL = ['local_collection', 'local_distributions', 'leak_scan'];
const ARCHIVE = STORE_PAGES.collection.source_id;
const DAYS = [1, 2, 3, 4, 5, 6, 0], DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TOLD = ['store_number', 'name', 'address', 'phone'];
const SERVICES = [...new Set(lib.read('fixtures/minimal.json').stores.flatMap(s => s.services))].sort();
const offers = service => 'offers_' + service.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/_$/, '');

const SHAPE = {
  store: { path: 'stores', id_field: 'store_id', date_field: null, catalogue: true, filters: SERVICES.map(offers), public_fields: [...TOLD, 'hours', 'services'] },
  store_hours: { path: 'store_hours', id_field: 'record_id', date_field: 'date', public_fields: ['hours'] },
  store_services: { path: 'store_services', id_field: 'record_id', date_field: 'date', public_fields: ['services'] },
  medicine: { path: 'medicines', id_field: 'drug_id', date_field: null, text_fields: ['facts'], text_policy: 'rewritten', public_fields: ['label.url'] },
  label_facts: { path: 'label_facts', id_field: 'record_id', date_field: 'date', text_fields: ['facts'], text_policy: 'rewritten' },
  cash_price: { path: 'cash_prices', id_field: 'price_id', date_field: null },
  prescription: { path: 'prescriptions', id_field: 'rx_id', date_field: 'received_at' },
  fill: { path: 'fills', id_field: 'fill_id', date_field: 'requested_at' },
  pharmacist_note: { path: 'pharmacist_notes', id_field: 'note_id', date_field: 'at' },
  refusal: { path: 'refusals', id_field: 'refusal_id', date_field: 'at' },
  claim: { path: 'claims', id_field: 'claim_id', date_field: 'at' },
  plan_request: { path: 'plan_requests', id_field: 'plan_request_id', date_field: 'created_at' },
  renewal: { path: 'renewals', id_field: 'renewal_id', date_field: 'created_at' },
  authorization: { path: 'authorizations', id_field: 'authorization_id', date_field: 'at' },
  charge: { path: 'charges', id_field: 'charge_id', date_field: 'at' },
  grant: { path: 'grants', id_field: 'grant_id', date_field: 'created_at' },
  notice: { path: 'notices', id_field: 'notice_id', date_field: 'at' },
  approval: { path: 'approvals', id_field: 'approval_id', date_field: null },
  person: { path: 'people', id_field: 'person_id', date_field: null, people_fields: ['name'], people: 'invented' },
  prescriber: { path: 'prescribers', id_field: 'prescriber_id', date_field: null, people_fields: ['name'], people: 'invented' },
  plan: { path: 'plans', id_field: 'plan_id', date_field: null },
  payment_card: { path: 'cards', id_field: 'card_id', date_field: null },
};
const TIME_SENSITIVE = { store: true, store_hours: true, store_services: true, medicine: false, label_facts: false, cash_price: true };
const PUBLIC = Object.keys(TIME_SENSITIVE), MONTHLY = ['store_hours', 'store_services', 'label_facts'];
const PRIVATE = {
  prescription: 'A person\'s prescriptions are private health records.',
  fill: 'A person\'s fills are private. The App writes them while the history and the dataset are replayed.',
  pharmacist_note: 'A pharmacist\'s note about a fill is private.',
  refusal: 'What happened to a person at the counter is private.',
  claim: 'A person\'s insurance claims are private. The App writes them from the invented plans\' rules.',
  plan_request: 'A request to a person\'s drug plan and its answer are private.',
  renewal: 'A renewal request goes between a person, the pharmacy and the prescriber.',
  authorization: 'A person\'s prepayments are private.',
  charge: 'A person\'s payments are private.',
  grant: 'Who may act for whom in the household is private.',
  notice: 'Notices about a person\'s fills and prescriptions are private. The App writes their text.',
  approval: 'A person\'s own confirmations. A seed carries none.',
  person: 'The people of the household are invented.',
  prescriber: 'The prescribers are invented: a real name would tie a real person to an invented prescription.',
  plan: 'The two drug plans are invented. What a plan pays for reaches a person only with their own claims, and the pharmacy\'s public pages publish no plan terms.',
  payment_card: 'A person\'s payment cards are private. The last four digits are invented.',
};
const COLLECTED_AS = {
  store: 'one record per store with a page, from its newest page',
  store_hours: 'one record per page: the pharmacy hours of its seven days',
  store_services: 'one record per page: its services list',
  medicine: 'one record per label version read: the product\'s name, strength and form in it (the oldest sertraline version prints the name without its salt)',
  label_facts: 'one record per label version and month of the window in which it was in force, by the dates of DailyMed\'s version history',
  cash_price: 'one record per product code of the twelve medicines in the week\'s price data, and the fee',
};

const read = rel => JSON.parse(fs.readFileSync(path.join(appDir, rel), 'utf8'));
const n = x => x.toLocaleString('en-US');
const dig = (o, p) => p.split('.').reduce((v, k) => v[k], o);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sameList = (a, b) => same([...a].sort(), [...b].sort());
const and = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
const tally = list => Object.fromEntries(LABELS.map(l => [l, list.filter(x => x === l).length]));
const cell = v => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map(r => '| ' + r.map(cell).join(' | ') + ' |')];
const weekOf = store => Object.fromEntries(DAYS.map(d => [DAY[d], store.hours.filter(h => h.day === d).sort((a, b) => a.open < b.open ? -1 : 1).map(h => h.open + '-' + h.close).join(' ') || 'closed']));

function viewOf(seed, source) {
  const { drugs, cash_prices, stores, fills, ...rest } = seed;
  return {
    derived_from: source.from,
    derived_sha256: lib.sha256(source.from),
    ...rest,
    medicines: drugs.map(({ facts, ...d }) => { const { section, ...label } = facts[0].source; return { ...d, label, facts: facts.map(f => ({ section: f.source.section, text: f.text })) }; }),
    cash_prices: Object.entries(cash_prices).flatMap(([drug_id, prices]) => Object.entries(prices).map(([quantity, price_cents]) => ({ price_id: 'price-' + drug_id + '-' + quantity, drug_id, quantity: Number(quantity), price_cents }))),
    stores: stores.map(s => ({ ...s, ...Object.fromEntries(SERVICES.map(v => [offers(v), s.services.includes(v) ? 'yes' : 'no'])) })),
    fills: fills.map(({ notes, refusals, ...f }) => f),
    pharmacist_notes: fills.flatMap(f => f.notes.map((x, i) => ({ note_id: f.fill_id + '-note-' + (i + 1), fill_id: f.fill_id, ...x }))),
    refusals: fills.flatMap(f => f.refusals.map(x => ({ fill_id: f.fill_id, ...x }))),
    ...Object.fromEntries(MONTHLY.map(k => [SHAPE[k].path, []])),
  };
}

function seedOf(view) {
  const { derived_from, derived_sha256, medicines, cash_prices, stores, fills, pharmacist_notes, refusals, ...rest } = view;
  for (const k of MONTHLY) delete rest[SHAPE[k].path];
  const prices = {};
  for (const p of cash_prices) (prices[p.drug_id] = prices[p.drug_id] || {})[p.quantity] = p.price_cents;
  return {
    ...rest,
    drugs: medicines.map(({ label, facts, ...d }) => ({ ...d, facts: facts.map(f => ({ text: f.text, source: { ...label, section: f.section } })) })),
    cash_prices: prices,
    stores: stores.map(s => Object.fromEntries(Object.entries(s).filter(([k]) => !k.startsWith('offers_')))),
    fills: fills.map(f => ({ ...f, notes: pharmacist_notes.filter(x => x.fill_id === f.fill_id).map(({ note_id, fill_id, ...x }) => x), refusals: refusals.filter(x => x.fill_id === f.fill_id).map(({ fill_id, ...x }) => x) })),
  };
}

const catalog = seed => ({ stores: seed.stores.map(({ stock, ...s }) => s), drugs: seed.drugs, cash_prices: seed.cash_prices });
function monthsOf(seeds, cov) {
  for (const seed of [...seeds.slice(1).map(s => s.seed), read(lib.FILES.base)]) assert.deepEqual(catalog(seed), catalog(seeds[0].seed), 'every seed holds the same stores, medicines and cash prices');
  assert.ok(read(lib.FILES.replay).steps.every(s => !/^store\./.test(s.operation || '') || s.operation === 'store.restocked'), 'no step of the replay changes a store\'s hours or services');
  const { stores, drugs } = seeds[0].seed, labels = cov.provenance.label_facts.labels, out = { store_hours: [], store_services: [], label_facts: [] };
  for (const month of lib.months()) {
    const date = month + '-15';
    for (const s of stores) {
      out.store_hours.push({ record_id: 'hours-' + s.store_id + '-' + month, date, store_id: s.store_id, hours: weekOf(s) });
      out.store_services.push({ record_id: 'services-' + s.store_id + '-' + month, date, store_id: s.store_id, services: s.services });
    }
    for (const d of drugs) out.label_facts.push({ record_id: 'label-' + d.drug_id + '-' + month, date, drug_id: d.drug_id, versions_in_force: inForce(labels.find(l => l.drug_id === d.drug_id), month).map(v => v.version), facts: d.facts.map(f => f.text) });
  }
  return out;
}
const inForce = (label, month) => label.versions.filter(v => v.in_force.from.slice(0, 7) <= month && v.in_force.to.slice(0, 7) >= month);

function valuesOf(v, out = new Set()) {
  if (typeof v === 'number' || typeof v === 'string') out.add(v);
  else if (v && typeof v === 'object') Object.values(v).forEach(x => valuesOf(x, out));
  return out;
}
function otherValues(seeds) {
  const said = new Set();
  for (const s of seeds) valuesOf(s.seed, said);
  return MONTHS.from.map(file => { const values = [...valuesOf(read(file))].filter(v => !said.has(v)); values.forEach(v => said.add(v)); return { file, values }; });
}

const shows = {
  store_hours: (row, page) => Object.entries(page.hours).every(([d, text]) => row.hours[DAY[d]] === text),
  store_services: (row, page) => sameList(row.services, page.services),
};
const others = {
  store_hours: (row, page) => 'shows other hours: ' + DAYS.filter(d => page.hours[d] !== undefined && row.hours[DAY[d]] !== page.hours[d]).map(d => DAY[d] + ' ' + page.hours[d]).join(', ') + '. The App keeps one week per store, that of its newest page.',
  store_services: (row, page) => { const less = row.services.filter(v => !page.services.includes(v)), more = page.services.filter(v => !row.services.includes(v)); return and([...(less.length ? ['does not list ' + and(less)] : []), ...(more.length ? ['also lists ' + and(more)] : [])]) + '. The App keeps one list per store, that of its newest page.'; },
};

function labelsOf(seeds, lists, cov) {
  const declared = new Map(read('contribution/dataset.json').sources.map(s => [s.source_id, s])), out = new Map();
  const put = (id, label) => { assert.ok(!out.has(id), id + ' stands for one record'); out.set(id, label); };
  const pagesOf = id => STORE_PAGES.pages.filter(p => p.store_id === id && !p.not_used).sort((a, b) => a.date_shown < b.date_shown ? -1 : 1);
  const from = p => ({ source_id: p.source_id || ARCHIVE, collected_at: p.retrieved_at || p.captured_at, page_sha256: p.sha256, page: p.page, page_of: p.date_shown });
  const hashIn = (id, what) => { const m = declared.get(id).description.match(new RegExp(what + ': ([0-9a-f]{64})')); assert.ok(m, id + ' gives a hash'); return m[1]; };
  const { stores, drugs, cash_prices } = seeds[0].seed;
  for (const s of stores) {
    const pages = pagesOf(s.store_id), last = pages[pages.length - 1], week = weekOf(s);
    const days = Object.fromEntries(DAYS.map(d => [d, [...pages].reverse().find(p => p.hours[d] !== undefined)])), later = DAYS.filter(d => days[d] && days[d] !== last);
    const told = STORE_PAGES.stores.find(x => x.store_id === s.store_id);
    const fits = seeds.every(({ seed }) => { const x = seed.stores.find(y => y.store_id === s.store_id); return TOLD.every(k => x[k] === told[k]) && same(weekOf(x), week) && same(x.services, last.services); }) && DAYS.every(d => days[d] && days[d].hours[d] === week[DAY[d]]);
    put(s.store_id, fits ? { label: 'mixed', ...from(last), kept: [...TOLD, 'hours', 'services'], fields: ['store_id', 'stock'], reason: 'The ID is the App\'s own. The page publishes no stock, so the stock is invented.', ...(later.length ? { note: 'The page falls in a week with a holiday, so the hours of ' + and(later.map(d => DAY[d])) + ' come from ' + and([...new Set(later.map(d => days[d].page))]) + '.' } : {}) }
      : { label: 'synthetic', reason: 'The store number, the address, the phone number, the hours or the services are not those of the store\'s newest page.' });
  }
  for (const kind of ['store_hours', 'store_services']) for (const row of lists[kind]) {
    const month = row.date.slice(0, 7), pages = pagesOf(row.store_id), here = pages.filter(p => p.date_shown.startsWith(month)), other = here.filter(p => !shows[kind](row, p));
    if (other.length) { put(row.record_id, { label: 'synthetic', reason: 'The page of ' + other[0].date_shown + ' (' + other[0].page + ') ' + others[kind](row, other[0]) }); continue; }
    if (here.length) { put(row.record_id, { label: 'real', ...from(here[here.length - 1]) }); continue; }
    const before = pages.filter(p => p.date_shown.slice(0, 7) < month).at(-1), after = pages.find(p => p.date_shown.slice(0, 7) > month);
    if (before && after && shows[kind](row, before) && shows[kind](row, after)) { put(row.record_id, { label: 'filled', based_on: before.page, rule: 'between', next_page: after.page }); continue; }
    const last = [...pages].reverse().find(p => shows[kind](row, p));
    put(row.record_id, last ? { label: 'filled', based_on: last.page, rule: 'assumed' } : { label: 'synthetic', reason: 'No page of the store shows this.' });
  }
  const labels = cov.provenance.label_facts.labels, pageHash = id => hashIn(id, 'SHA-256 of that page');
  for (const d of drugs) {
    const id = 'label-' + d.drug_id, s = declared.get(id), source = d.facts[0].source;
    const fits = s && s.uri === source.url && s.description.includes('version ' + source.version + ')') && d.facts.every(f => s.description.includes('section "' + f.source.section + '" as "' + f.text + '"'));
    put(d.drug_id, fits ? { label: 'mixed', source_id: id, collected_at: s.collection.collected_at, page_sha256: pageHash(id), version: source.version, kept: ['generic_name', 'strength', 'form', 'label', 'facts'], fields: ['drug_id', 'quantities'], reason: 'The ID and the two quantities are the App\'s own. The facts give the label\'s statements in this package\'s words.' }
      : { label: 'synthetic', reason: 'The facts are not those of the cited label.' });
  }
  for (const row of lists.label_facts) {
    const month = row.date.slice(0, 7), label = labels.find(l => l.drug_id === row.drug_id), here = inForce(label, month), differs = here.filter(v => v.status === 'differs'), unread = here.filter(v => v.status === 'not read');
    const on = here.find(v => v.in_force.from <= row.date && v.in_force.to >= row.date), facts = drugs.find(d => d.drug_id === row.drug_id).facts.map(f => f.text);
    if (!same(row.facts, facts)) put(row.record_id, { label: 'synthetic', reason: 'No label version states these facts.' });
    else if (differs.length) put(row.record_id, { label: 'synthetic', reason: 'Version ' + differs[differs.length - 1].version + ' of the label, in force in this month, differs in ' + differs[differs.length - 1].differs + '. The App keeps one set of facts per medicine, that of version ' + label.version + '.' });
    else if (unread.length) put(row.record_id, { label: 'synthetic', reason: 'Version ' + unread[0].version + ' of the label, in force in this month, was not read.' });
    else put(row.record_id, { label: 'real', source_id: on.source_id, collected_at: declared.get(on.source_id).collection.collected_at, page_sha256: on.sha256 || pageHash(on.source_id), version: on.version });
  }
  const unit = CASH_PRICES.sources.unit_price, fee = CASH_PRICES.sources.dispensing_fee;
  for (const [drug_id, prices] of Object.entries(cash_prices)) for (const [quantity, cents] of Object.entries(prices)) {
    const row = CASH_PRICES.prices.find(p => p.drug_id === drug_id && p.quantity === Number(quantity)), id = 'price-' + drug_id + '-' + quantity;
    put(id, row && row.price_cents === cents && seeds.every(s => s.seed.cash_prices[drug_id][quantity] === cents)
      ? { label: 'mixed', source_id: unit, collected_at: declared.get(unit).collection.collected_at, page_sha256: hashIn(unit, 'SHA-256 of the answers, saved as one file'), page_of: CASH_PRICES.week, also_from: fee, ndc: row.ndc, nadac_per_unit: row.nadac_per_unit, pricing_unit: row.pricing_unit, units: row.units, fields: ['price_cents'], reason: 'The unit price and the fee of $' + (CASH_PRICES.dispensing_fee_cents / 100).toFixed(2) + ' are published; the sum is calculated here. It is an estimate, not a store\'s price.' }
      : { label: 'synthetic', reason: 'The price is not the unit price times the units plus the fee.' });
  }
  for (const kind of Object.keys(PRIVATE)) for (const id of new Set(seeds.flatMap(s => dig(s.view, SHAPE[kind].path).map(r => String(r[SHAPE[kind].id_field]))))) put(id, { label: 'synthetic' });
  return out;
}

function countsOf(lists, labels) {
  return lib.months().map(month => ({ month, ...Object.fromEntries(MONTHLY.map(kind => {
    const of = lists[kind].filter(r => r.date.startsWith(month)).map(r => labels.get(r.record_id)), t = tally(of.map(l => l.label));
    return [kind, { real: t.real + t.mixed, between: of.filter(l => l.rule === 'between').length, assumed: of.filter(l => l.rule === 'assumed').length, synthetic: t.synthetic, total: of.length }];
  })) }));
}
function agree(counts, cov) {
  for (const row of counts) {
    const told = cov.provenance.real_share.months.find(m => m.month === row.month);
    for (const kind of ['store_hours', 'store_services']) assert.deepEqual([row[kind].real, row[kind].between, row[kind].assumed, row[kind].synthetic], ['observed', 'continuity', 'assumed', 'differs'].map(k => told[kind][k].length), row.month + ' ' + kind + ' is counted here as in dataset/COVERAGE.json');
    assert.deepEqual([row.label_facts.real, row.label_facts.synthetic], [told.label_facts.real.length, told.label_facts.differs.length + told.label_facts.not_observed.length], row.month + ' label_facts is counted here as in dataset/COVERAGE.json');
  }
}

const writeLabels = labels => '{\n' + [...labels].map(([id, l]) => JSON.stringify(id) + ': ' + JSON.stringify(l)).join(',\n') + '\n}\n';
const writeView = view => '{\n' + Object.entries(view).map(([k, v]) => JSON.stringify(k) + ': ' + (Array.isArray(v) && v.length ? '[\n' + v.map(r => '  ' + JSON.stringify(r)).join(',\n') + '\n]' : JSON.stringify(v))).join(',\n') + '\n}\n';

const LOCATOR = { file: 'evidence/public-pages/store-locator-desktop-1280.png', near: '10036', results: 5, taken: '2026-12-04' };
function manifestOf(cov, kept) {
  const views = [...SEEDS, MONTHS], photos = read('gui/photos/PHOTOS.json').photos;
  return {
    schema: 'pale.real-data.v1',
    app: lib.APP,
    timezone: lib.ZONE,
    product: 'CVS Pharmacy',
    seed_files: views.map(s => s.view),
    labels: DIR + 'labels.json',
    kinds: Object.entries(SHAPE).map(([kind, s]) => ({ kind, ...s, public_fields: s.public_fields || [], identifying_fields: [], public: PUBLIC.includes(kind), ...(PUBLIC.includes(kind) ? { time_sensitive: TIME_SENSITIVE[kind] } : { reason: PRIVATE[kind] }) })),
    selection: cov.provenance.store_facts.method.find(x => x.startsWith('How the ')).replace(/^How the \d+ stores were chosen: /, 'Stores: ') + ' Medicines: all twelve of the App, whose labels were read in every version in force in the window. Prices: both quantities the App sells of each medicine. Months: the 15th of each month of the window.',
    product_counts: [{ kind: 'store', query: 'the store locator near ' + LOCATOR.near + ', which prints "Showing ' + LOCATOR.results + ' results near ' + LOCATOR.near + '", offers the next five and gives no total', count: LOCATOR.results, captured: LOCATOR.taken }],
    clocks: Object.fromEntries(views.map(s => [s.view, s.clock])),
    product_domains: ['cvs.com'],
    pictures: { policy: 'No record holds a picture. ' + (photos.length ? 'The pages show a photograph for ' + photos.length + ' stores; gui/photos/PHOTOS.json gives each one\'s author, licence and source, and the pages show them. ' : '') + 'The pictures in evidence/data/examples show drawn records beside their source; they are evidence, not data.', licence: photos.length ? and([...new Set(photos.map(p => p.license))].sort()) : null },
    note: 'Written by evidence/tools/real-data.cjs. The first two files in evidence/data/seeds hold the delivered seeds with every record kind as a list, the third the public values by month; evidence/data/record-kinds.md says what differs. Sources are declared in contribution/dataset.json. local_collection and leak_scan are written by collect_stats.py on the contributor\'s machine.',
    ...Object.fromEntries(LOCAL.filter(k => kept[k]).map(k => [k, kept[k]])),
  };
}

function kindsPage({ seeds, views, labels, man, cov, counts }) {
  const local = name => (man.local_collection || []).find(x => x.kind === name), rowsOf = kind => views.map(v => dig(v, SHAPE[kind].path));
  const inSeed = kind => MONTHLY.includes(kind) ? n(rowsOf(kind)[2].length) + ' by month' : rowsOf(kind).slice(0, 2).map(l => n(l.length)).join(' and ');
  const four = kind => { const t = tally(rowsOf(kind).flat().map(r => labels.get(String(r[SHAPE[kind].id_field])).label)); return LABELS.map(l => n(t[l])).join(' / '); };
  const versions = cov.provenance.label_facts.labels.reduce((sum, l) => sum + l.versions.filter(v => v.source_id).length, 0), shared = '`store-page-st-1` to `store-page-st-3`, `' + ARCHIVE + '`';
  const SOURCES = { store: shared, store_hours: shared, store_services: shared, medicine: 'the twelve `label-d-...`', label_facts: 'the twelve `label-d-...` and ' + (versions - 12) + ' `label-archive-d-...`', cash_price: '`' + CASH_PRICES.sources.unit_price + '`, `' + CASH_PRICES.sources.dispensing_fee + '`' };
  const ofKind = (kind, label) => (MONTHLY.includes(kind) ? rowsOf(kind)[2] : rowsOf(kind)[0]).map(r => [r, labels.get(String(r[SHAPE[kind].id_field]))]).filter(([, l]) => l.label === label);
  const syn = { store_hours: n(ofKind('store_hours', 'synthetic').length) + ': a page of the month shows other hours', store_services: n(ofKind('store_services', 'synthetic').length) + ': a page of the month shows another list', label_facts: n(ofKind('label_facts', 'synthetic').length) + ': a label version in force states a fact differently' };
  const { store_facts: store, cash_prices: prices, real_share: share } = cov.provenance, total = kind => counts.reduce((sum, c) => { for (const k of Object.keys(sum)) sum[k] += c[kind][k]; return sum; }, { real: 0, between: 0, assumed: 0, synthetic: 0, total: 0 });
  const line = kind => { const t = total(kind); return n(t.real) + ' real, ' + (kind === 'label_facts' ? '' : n(t.between) + ' filled between two pages, ' + n(t.assumed) + ' filled as an assumption, ') + n(t.synthetic) + ' synthetic of ' + n(t.total); };
  const ALWAYS = 'Pharmacy open 24 hours', few = SERVICES.map(v => [v, store.services_offered[v]]).filter(([, k]) => k < 5).sort((a, b) => a[1] - b[1]), rare = few.filter(([v]) => v !== ALWAYS), most = SERVICES.map(v => [v, store.stores.length - store.services_offered[v]]).filter(([, k]) => k > 0 && k < 5).sort((a, b) => a[1] - b[1]);
  const later = ofKind('store', 'mixed').filter(([, l]) => l.note), examples = path.join(appDir, DIR, 'examples'), drawn = fs.existsSync(examples) ? fs.readdirSync(examples).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4)).sort() : [];
  const december = counts[counts.length - 1], newest = store.assumption.match(/is of (\d{4}-\d{2}-\d{2})/)[1];
  return [
    '# Record kinds: Mendwell Pharmacy, mirroring CVS Pharmacy',
    '',
    'Collected: 2026-12-08 (three store pages saved by hand), 2026-12-24 (' + n(store.collected.archived_pages) + ' archived store pages, the price data and the fee), 2026-12-01 and 2026-12-09 (the medicines\' labels). The photographs, files of the pages and not records, were downloaded on ' + and([...new Set(PHOTOS.map(p => p.downloaded_on))].sort()) + ' (UTC), which is ' + and([...new Set(PHOTOS.map(p => lib.dateOf(p.downloaded_at)))].sort()) + ' in New York, the zone of the report\'s dates. Seeds: ' + SEEDS.map(s => '`' + s.from + '` (' + s.about + ', clock ' + s.clock + ')').join(' and ') + '. Window: ' + lib.FIRST + ' to ' + lib.LAST + '. Counting time zone: ' + lib.ZONE + '.',
    '',
    'This page, `real-data.json`, `labels.json` and the three files in `seeds/` are written by `evidence/tools/real-data.cjs` from the delivered seeds, `dataset/store-pages.json`, `dataset/cash-prices.json` and `dataset/COVERAGE.json`. The result of the check is in [real-data-report.html](real-data-report.html) and [real-data-report.md](real-data-report.md). The whole window, how the stores were collected and chosen, and the rules of reading are in [dataset/COVERAGE.md](../../dataset/COVERAGE.md).',
    '',
    ...table(['Record kind', 'Public?', 'Time-sensitive?', 'Source IDs', 'Collected locally', 'In the seeds', 'Real / mixed / filled / synthetic', 'Reason if synthetic'],
      Object.keys(SHAPE).map(k => [k, PUBLIC.includes(k) ? 'yes' : 'no', TIME_SENSITIVE[k] ? 'yes' : 'no', SOURCES[k] || '', PUBLIC.includes(k) && local(k) ? n(local(k).records) : '', inSeed(k), four(k), PRIVATE[k] || syn[k] || ''])),
    '',
    'Two numbers stand for the fixture and the dataset. Both hold the same ' + store.stores.length + ' stores, twelve medicines and ' + CASH_PRICES.prices.length + ' cash prices, so the check counts each of these twice. The stores and the prices are marked time-sensitive; the labels are reference data.',
    '',
    '## What a label says',
    '',
    '- `store`: `mixed`. The store number, the address and the phone number are as the store\'s pages print them (`stores` in `dataset/store-pages.json`); the name is the street, because the site names a store by it. The pharmacy hours with the lunch closure and the in-store services are those of the store\'s newest page. The ID is the App\'s own, and the stock is invented, because no page publishes it. ' + (later.length ? 'For ' + and(later.map(([r]) => '`' + r.store_id + '`')) + ' the newest page falls in a week with a holiday, so the day it changes comes from the next newest page (`note`).' : ''),
    '- `store_hours` and `store_services`: a store\'s week and its services list in a month. `real` when a page of that month shows them; `filled` when no page of the month exists: `rule` says `between` when the pages before and after both show them (`based_on` and `next_page` name them), and `assumed` when the value comes from a page of another date; `synthetic` when a page of the month shows something else, with what it shows as the reason. The App keeps one week and one list per store, those of the newest page. A service listed twice on a page counts once.',
    '- `medicine`: `mixed`. Name, strength, form and the two facts are the cited label\'s, the facts in this package\'s own words (`rewritten`). The ID and the two quantities are the App\'s own. The link to the label is a public fact (`public_fields`).',
    '- `label_facts`: the two facts in a month. `real` when every label version in force in the month states them, with the version in force on the 15th as the source; `synthetic` when one states a fact differently: ' + and([...new Set(ofKind('label_facts', 'synthetic').map(([r]) => r.drug_id))].map(id => '`' + id + '` in ' + ofKind('label_facts', 'synthetic').filter(([r]) => r.drug_id === id).map(([r]) => r.date.slice(0, 7)).filter((m, i, all) => i === 0 || i === all.length - 1).join(' to '))) + '.',
    '- `cash_price`: `mixed`. The unit price and the fee are published, the sum is calculated here (`ndc`, `nadac_per_unit`, `units`). It is an estimate and not a store\'s price; the store pages publish none. ' + prices.no_store_price.replace(/^The store pages publish no price\. /, ''),
    '',
    'A filled value is not real. `page`, `based_on` and `next_page` are the names of pages in `dataset/store-pages.json`, which gives each one\'s address, capture time and hash.',
    '',
    '## By month, and how it relates to `dataset/COVERAGE.md`',
    '',
    'The file `seeds/by-month.json` holds ' + and(MONTHLY.map(k => n(total(k).total) + ' `' + k + '`')) + ', dated the 15th of each month. `dataset/COVERAGE.md` counts the same months by the same rule in its real share: "observed" is `real` here, "by continuity" is `filled` with `between`, "assumed" is `filled` with `assumed`, "differs" is `synthetic`. The coverage report counts continuity as real and gives it as a figure of its own; this report does not count it as real. `evidence/tools/real-data.cjs` judges every month again from the pages and stops if one number of one month differs.',
    '',
    ...table(['Kind', 'Over the ' + counts.length + ' months'], MONTHLY.map(k => ['`' + k + '`', line(k)])),
    '',
    ...table(['Month', 'Hours: real', 'between', 'assumed', 'synthetic', 'Services: real', 'between', 'assumed', 'synthetic', 'Label facts: real', 'synthetic'], counts.map(c => [c.month, ...['store_hours', 'store_services'].flatMap(k => ['real', 'between', 'assumed', 'synthetic'].map(x => c[k][x])), c.label_facts.real, c.label_facts.synthetic])),
    '',
    '## Local collection',
    '',
    ...(man.local_collection ? [
      ...table(['Record kind', 'Records', 'By source', 'By month', 'Raw files', 'Size in bytes', 'SHA-256 of the sorted raw file list'], PUBLIC.map(local).map(x => [x.kind, n(x.records), Object.keys(x.by_source).length > 6 ? Object.keys(x.by_source).length + ' label versions' : Object.entries(x.by_source).map(([k, v]) => k + ' ' + n(v)).join(', '), Object.entries(x.by_month).map(([k, v]) => k + ' ' + n(v)).join(', '), x.raw_files, n(x.raw_bytes), '`' + x.raw_list_sha256 + '`'])),
      '',
      'What counts as one record:',
      '',
      ...PUBLIC.map(name => '- `' + name + '`: ' + COLLECTED_AS[name] + '.'),
      '',
      'The month of a store page is that of the first day it shows. A kind without a date of its own is counted in the month it was read. The archive cut ' + store.collected.cut_after_the_services + ' of the pages; the hours and the services stand before the cut on every one.',
    ] : ['Not filled in yet.']),
    '',
    'No field of a collected record is private: a store\'s number, address and phone number are published business facts, a label\'s and a price\'s source holds no person. So `public_fields` names what is published, `identifying_fields` is empty for all ' + Object.keys(SHAPE).length + ' kinds, and the scan has no value to search for.',
    '',
    'How the seeds\' records were chosen: ' + man.selection,
    '',
    'The product\'s own count: ' + man.product_counts[0].query + ' (`' + LOCATOR.file + '`, taken on ' + LOCATOR.taken + '). The App has ' + store.stores.length + ' stores, shows five at first and gives the total.',
    '',
    '## Advisory notes',
    '',
    '- `store`, count: the check counts ' + n(rowsOf('store')[0].length + rowsOf('store')[1].length) + ', the ' + store.stores.length + ' stores once in each of the two seeds. The ' + LOCATOR.results + ' beside it are the first results that the locator page shows near one ZIP code; the page offers more and gives no total.',
    '- `store`, filters: ' + rare.length + ' services stand at fewer than five stores: ' + rare.map(([v, k]) => v + ' (' + k + ')').join(', ') + '. The choice took every collected store that qualifies and offers one of them. The line on 24-hour opening, ' + ALWAYS + ' (' + store.services_offered[ALWAYS] + '), is as thin; the choice did not count such lines as services, and one more store that qualifies prints this one. ' + (most.length ? 'The other side is thin where nearly every store has a service: ' + most.map(([v, k]) => 'without ' + v + ' ' + k).join(', ') + '. ' : '') + 'The check counts each store twice, once per seed, so it lists fewer of these.',
    '- `store_hours` and `store_services` in 2026-12: only ' + december.store_hours.real + ' of the ' + store.stores.length + ' stores have a page of that month, the ones saved by hand. The newest archived page of the others is of ' + newest + '.',
    ...counts.filter(c => c !== december).flatMap(c => ['store_hours', 'store_services'].filter(k => (c[k].total - c[k].synthetic) / c[k].total < .8).map(k => '- `' + k + '` in ' + c.month + ': the pages of that month show another ' + (k === 'store_hours' ? 'week' : 'list') + ' for ' + c[k].synthetic + ' of the ' + c[k].total + ' stores than their newest pages, which the App uses for every month. `labels.json` names the difference of each store.')),
    '- `cash_price`, freshness: the price data are of the week of ' + CASH_PRICES.week + ', the day of the fixture\'s clock; they were read on ' + CASH_PRICES.read_at.slice(0, 10) + '.',
    '',
    '## Drawn examples',
    '',
    'The check draws up to three records from the hash of `labels.json`. Each picture shows the part of the saved source that the record was read from beside the stored record. That part holds no personal data.',
    '',
    ...drawn.map(id => { const l = labels.get(id); assert.ok(l && ['real', 'mixed'].includes(l.label), id + ' is a drawn record'); return '- [`' + id + '`](examples/' + id + '.png), ' + l.label + ', from `' + l.source_id + '`' + (l.page ? ', page `' + l.page + '`' : '') + '.'; }),
    '',
    '## Why the check reads the files in `seeds/`',
    '',
    'The check expects every record kind as a list of records with an ID of their own. `fixture.json` and `dataset.json` hold the delivered seeds, every record and every text, with these changes of shape:',
    '',
    '- `medicines` is the seed\'s `drugs`; the label a medicine\'s facts cite stands once in `label`.',
    '- `cash_prices` is a list with one record per medicine and quantity.',
    '- Each store has a field with yes or no for each of the ' + SERVICES.length + ' services, beside its `services` list.',
    '- Pharmacist notes and refusals stand in lists of their own, with the ID of their fill.',
    '- `derived_from` and `derived_sha256` name the delivered seed and its hash. The lists by month are empty here.',
    '',
    '`by-month.json` holds the lists by month and, in `other_values`, every text and number of `' + MONTHS.from.join('` and `') + '` that the two seeds don\'t have, so both leak scans read all the data an App loads. The tool turns the first two files back into their seeds and stops if one value differs. No App reads these files.',
    '',
    '## Reproduce',
    '',
    'From the repository root:',
    '',
    '```sh',
    'node apps/mendwell-pharmacy/evidence/tools/real-data.cjs --check',
    'python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/mendwell-pharmacy --html apps/mendwell-pharmacy/evidence/data/real-data-report.html > apps/mendwell-pharmacy/evidence/data/real-data-report.md',
    '```',
    '',
  ].join('\n');
}

function build() {
  const cov = read('dataset/COVERAGE.json');
  const seeds = SEEDS.map(source => { const seed = read(source.from); return { source, seed, view: viewOf(seed, source) }; });
  for (const { source, seed, view } of seeds) assert.deepEqual(seedOf(view), seed, source.view + ' holds the same data as ' + source.from);
  const lists = monthsOf(seeds, cov), labels = labelsOf(seeds, lists, cov), counts = countsOf(lists, labels);
  agree(counts, cov);
  const months = { derived_from: MONTHS.from, about: MONTHS.about, ...Object.fromEntries(Object.values(SHAPE).map(s => [s.path, []])), ...lists, other_values: otherValues(seeds) };
  const where = path.join(appDir, DIR, 'real-data.json'), old = fs.existsSync(where) ? JSON.parse(fs.readFileSync(where, 'utf8')) : {};
  const man = manifestOf(cov, old), views = [...seeds.map(s => s.view), months], ctx = { seeds, views, lists, labels, man, cov, counts };
  return { ...ctx, files: {
    ...Object.fromEntries(seeds.map(s => [s.source.view, writeView(s.view)])),
    [MONTHS.view]: writeView(months),
    [DIR + 'labels.json']: writeLabels(labels),
    [DIR + 'real-data.json']: JSON.stringify(man, null, 2),
    [DIR + 'record-kinds.md']: kindsPage(ctx),
  } };
}

module.exports = { SEEDS, MONTHS, SHAPE, PUBLIC, PRIVATE, MONTHLY, LABELS, viewOf, seedOf, labelsOf, countsOf, agree, tally, dig, build };

if (require.main === module) {
  const check = process.argv[2] === '--check';
  if (process.argv.length > (check ? 3 : 2)) { console.error('Usage: node evidence/tools/real-data.cjs [--check]'); process.exit(1); }
  const { files } = build();
  let wrong = 0;
  for (const [rel, text] of Object.entries(files)) {
    const file = path.join(appDir, rel);
    if (!check) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); console.log('wrote ' + rel); continue; }
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { wrong++; console.error(rel + ' differs from what the delivered seeds, dataset/store-pages.json, dataset/cash-prices.json and dataset/COVERAGE.json give'); }
  }
  if (check && !wrong) console.log('real-data evidence is up to date');
  process.exitCode = wrong ? 1 : 0;
}
