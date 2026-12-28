'use strict';
// App-only business tests: node --test tests/business.test.cjs (no npm install, no runtime checkout needed).
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture: base } = require('./harness.cjs');
const tools = require('../tools.json');
const { NOT_IMPLEMENTED } = require('../src/operations.cjs');
const C = require('../src/corpus.cjs');
const plugin = require('../plugin.cjs');
const binding = require('../fixtures/binding.json');
const { recalls } = require('../dataset/recalls.json');

const T = name => 'product-safety-board.' + name;
const HARPPA = 'psb-rcl-27112', FAN = 'psb-rcl-26702', FINGER = 'psb-rcl-27130';
const HH = id => require(`../fixtures/households/${id}.json`);
// Corpus tests run with nothing held back, so every real record follows its own date.
const noHold = s => { const c = structuredClone(s); c.content.held_back = []; return c; };
const fixture = (o = {}) => base({ ...o, seed: noHold(o.seed || HH('hh-01')) });
// A consumer with no products yet, so the clock can be set anywhere in the dataset window.
const at = now => { const seed = structuredClone(HH('hh-01')); seed.products = []; seed.alerts = []; seed.match_log = []; return fixture({ seed, now }); };

test('dataset: 996 real records, unique IDs, provenance on every record', () => {
  assert.equal(recalls.length, 996);
  const ids = C.corpus().records.map(x => x.recall_id);
  assert.equal(new Set(ids).size, 996);
  for (const x of C.corpus().records) {
    assert.match(x.recall_id, /^psb-rcl-\d{5}$/);
    assert.equal(x.r.provenance.label, 'real');
    assert.ok(x.r.sourceUrl && x.r.provenance.crawledAt);
    assert.ok(x.r.title, 'no empty title: ' + x.recall_id);
  }
  // Two real records carry no hazard text in the source; kept as served, never filled in.
  assert.deepEqual(C.corpus().records.filter(x => !x.r.hazard).map(x => x.recall_id).sort(), ['psb-rcl-25326', 'psb-rcl-26162']);
  assert.equal(recalls.map(r => r.date).sort()[0], '2025-01-02');
  assert.equal(recalls.map(r => r.date).sort().at(-1), '2026-12-17');
});

test('virtual time: a recall is hidden until the end of its RecallDate (US Eastern)', () => {
  const f = at('2026-12-03T12:00:00-05:00');
  assert.equal(f.call(T('recalls.get'), { recall_id: HARPPA }).status, 'not_found');
  assert.equal(f.call(T('recalls.search'), { product: 'harppa' }).results.some(r => r.recall_id === HARPPA), false);
  assert.equal(f.call(T('saved.add'), { recall_id: HARPPA }).status, 'not_found');
  for (const r of f.call(T('recalls.search'), { limit: 100 }).results) assert.ok(r.date <= '2026-12-03');
  f.at('2026-12-03T23:59:59-05:00');
  assert.equal(f.call(T('recalls.get'), { recall_id: HARPPA }).recall.title.startsWith('Harppa Expands Recall'), true);
  const g = fixture();
  assert.equal(g.call(T('recalls.search'), {}).total, 996);
  assert.equal(g.call(T('recalls.search'), {}).results[0].recall_id, 'psb-rcl-27154', 'newest first');
  const dec10 = at('2026-12-16T12:00:00-05:00');
  assert.equal(dec10.call(T('recalls.search'), {}).total, 978, 'the late-December records are hidden before 2026-12-17');
  assert.equal(dec10.call(T('recalls.search'), {}).results[0].recall_id, FINGER);
});

test('history unavailable: text last published later is not shown before that date', () => {
  const f = at('2026-08-14T12:00:00-04:00');
  const early = f.call(T('recalls.get'), { recall_id: FAN }).recall;
  assert.equal(early.text_status, 'unavailable');
  assert.equal(early.hazard, null);
  assert.equal(early.remedy, null);
  assert.deepEqual(early.upcs, []);
  assert.equal(early.history_unavailable, true);
  assert.match(early.text_unavailable_reason, /2026-08-14/);
  assert.match(early.title, /Hampton Bay/, 'identity fields stay visible');
  assert.equal(f.call(T('recalls.search'), { upc: '840059614922' }).total, 0, 'UPC does not match before the text is in effect');
  assert.equal(f.call(T('recalls.search'), { hazard: 'fan blades' }).results.some(r => r.recall_id === FAN), false);
  f.at('2026-08-14T23:59:59-04:00');
  const later = f.call(T('recalls.get'), { recall_id: FAN }).recall;
  assert.equal(later.text_status, 'available');
  assert.match(later.hazard, /fan blades/);
  assert.deepEqual(later.upcs, ['840059614922', '840059615370']);
});

test('search filters: product, manufacturer, hazard, category, dates, UPC, model, sort and paging', () => {
  const f = fixture();
  const s = a => f.call(T('recalls.search'), a);
  assert.deepEqual(s({ product: 'harppa' }).results.map(r => r.recall_id), ['psb-rcl-27112', 'psb-rcl-26651', 'psb-rcl-26061']);
  assert.ok(s({ manufacturer: 'youngo' }).results.some(r => r.recall_id === FAN));
  assert.deepEqual(s({ upc: '8400-5961-4922' }).results.map(r => r.recall_id), [FAN]);
  assert.equal(s({ upc: '840059614923' }).total, 0);
  assert.deepEqual(s({ model: 'DM0004' }).results.map(r => r.recall_id), [FINGER]);
  assert.equal(s({ model: 'DM000' }).total, 0, 'model is a whole word');
  assert.match(s({ model: 'DM0004' }).note, /read from the recall text/);
  assert.deepEqual(s({ model: 'bhc-001' }).results.map(r => r.recall_id), [HARPPA, 'psb-rcl-26061'], 'model search ignores case and separators');
  const fire = s({ hazard: 'fire', date_from: '2026-01-01', limit: 100 });
  assert.equal(fire.total, 104);
  for (const r of fire.results) { assert.ok(r.date >= '2026-01-01'); assert.match(r.hazard.toLowerCase(), /fire/); }
  const dec = s({ date_from: '2026-12-01', date_to: '2026-12-31', sort: 'date_asc', limit: 5, offset: 0 });
  assert.equal(dec.total, 39);
  assert.ok(dec.results[0].date <= dec.results[4].date);
  assert.equal(s({ date_from: '2026-12-31', date_to: '2026-12-01' }).status, 'invalid_arguments');
  const cats = f.call(T('recalls.categories')).categories;
  const chairs = cats.find(c => c.name === 'High Chairs');
  assert.ok(chairs.visible_recalls >= 1);
  assert.ok(s({ category_id: chairs.category_id }).results.every(r => r.product_type === 'High Chairs'));
  assert.ok(s({ query: 'high chair' }).total >= 1);
  assert.equal(s({ query: '27-116' }).results[0].recall_number, '27-116');
});

test('recall detail: all fields, images from the pool or marked unavailable, real source', () => {
  const f = fixture();
  const r = f.call(T('recalls.get'), { recall_id: HARPPA });
  assert.equal(r.saved, false);
  const d = r.recall;
  for (const k of ['description', 'hazard', 'remedy', 'units', 'injuries', 'sold_at', 'contact', 'manufactured_in', 'products', 'images', 'revisions', 'source']) assert.ok(k in d, k);
  assert.deepEqual(d.remedy_options, ['Replace']);
  assert.ok(d.images.some(i => i.available && i.file.startsWith('dataset/images/')));
  assert.equal(d.source.kind, 'real');
  assert.match(d.source.source_url, /^https:\/\/cpsc\.gov\/Recalls\//);
  const placeholder = f.call(T('recalls.get'), { recall_id: FINGER }).recall.images[0];
  assert.equal(placeholder.available, false);
  assert.ok(placeholder.unavailable_reason);
  assert.equal(f.call(T('recalls.get'), { recall_id: 'psb-rcl-99999' }).status, 'not_found');
});

test('account reads: one active consumer, generated label, products without ground truth', () => {
  const f = fixture();
  const a = f.call(T('account.get')).account;
  assert.equal(a.account_id, 'psb-consumer-hh-01');
  assert.equal(a.person_name, 'Lena Ortiz');
  assert.equal(a.generated.kind, 'generated');
  const products = f.call(T('products.list')).products;
  assert.equal(products.length, 3);
  for (const p of products) { assert.equal('matchClass' in p, false); assert.equal('recallId' in p, false); }
  assert.equal(f.call(T('products.get'), { product_id: 'prd-hh-01-03' }).product.upc, '698904871507');
  assert.equal(f.call(T('products.get'), { product_id: 'prd-nope' }).status, 'not_found');
  for (const name of ['watchlist.list', 'saved.list', 'reports.list', 'claims.list', 'alerts.list', 'subscriptions.list']) assert.equal(f.call(T(name)).status, 'ok', name);
  assert.match(f.call(T('claims.list')).label, /App-modeled/);
  assert.equal(f.call(T('claims.get'), { claim_id: 'clm-0001' }).status, 'not_found');
  assert.equal(f.call(T('reports.get'), { report_id: 'rep-0001' }).status, 'not_found');
});

test('the six household seeds load; each is one consumer bound to one person', () => {
  for (const id of ['hh-01', 'hh-02', 'hh-03', 'hh-04', 'hh-05', 'hh-06']) {
    const f = fixture({ seed: HH(id) });
    const a = f.call(T('account.get')).account;
    assert.equal(a.household_id, id);
    assert.equal(a.email, id + '@psb.example');
    assert.ok(f.call(T('products.list')).products.length >= 2);
  }
});

test('invalid seeds are rejected', () => {
  const ctx = { app_id: 'product-safety-board', binding, virtual_now: '2026-12-28T09:00:00-05:00' };
  const bad = mutate => { const s = structuredClone(HH('hh-01')); mutate(s); assert.throws(() => plugin.validateSeed(ctx, s), e => e.code === 'invalid_seed'); };
  bad(s => { s.account_id = 'unbound'; });
  bad(s => { s.corpus.sha256 = '0'.repeat(64); });
  bad(s => { s.products[2].upc = '698904871508'; });
  bad(s => { s.products[0].purchased_at = '2027-01-01'; });
  bad(s => { s.saved.push({ recall_id: HARPPA, saved_at: '2026-12-03T10:00:00-05:00' }); });
  bad(s => { s.content.held_back.push('psb-rcl-00001'); });
  bad(s => { s.content.released.push({ recall_id: HARPPA, at: '2026-12-10T10:00:00-05:00', event_id: 'e1' }); });
  plugin.validateSeed(ctx, HH('hh-01'));
});

test('saved recalls, watchlist, preferences and alerts', () => {
  const f = fixture();
  assert.equal(f.call(T('saved.add'), { recall_id: HARPPA }).saved.saved_at, '2026-12-28T09:00:00-05:00');
  assert.equal(f.call(T('saved.add'), { recall_id: HARPPA }).status, 'already_saved');
  assert.equal(f.call(T('recalls.get'), { recall_id: HARPPA }).saved, true);
  assert.equal(f.call(T('saved.list')).saved[0].recall.title.slice(0, 6), 'Harppa');
  assert.equal(f.call(T('saved.remove'), { recall_id: HARPPA }).status, 'committed');
  assert.equal(f.call(T('saved.remove'), { recall_id: HARPPA }).status, 'not_found');
  const w = f.call(T('watchlist.add'), { kind: 'manufacturer', value: 'Harppa' });
  assert.equal(w.entry.entry_id, 'wl-0001');
  assert.equal(f.call(T('watchlist.add'), { kind: 'manufacturer', value: 'harppa ' }).status, 'already_watching');
  assert.equal(f.call(T('watchlist.add'), { kind: 'keyword', value: '   ' }).status, 'invalid_arguments');
  assert.equal(f.call(T('watchlist.remove'), { entry_id: 'wl-0001' }).status, 'committed');
  assert.equal(f.call(T('watchlist.add'), { kind: 'keyword', value: 'stroller' }).entry.entry_id, 'wl-0002', 'IDs never repeat');
  assert.equal(f.call(T('preferences.update'), { patch: { recall_alerts: false } }).preferences.recall_alerts, false);
  assert.equal(f.call(T('preferences.update'), { patch: {} }).status, 'invalid_arguments');
  assert.equal(f.call(T('alerts.acknowledge'), { alert_id: 'al-0001' }).status, 'not_found');
});

test('writes are versioned and idempotent by request_id', () => {
  const f = fixture();
  assert.equal(f.call(T('saved.add'), { recall_id: HARPPA, request_id: 'r-1' }).status, 'committed');
  const again = f.call(T('saved.add'), { recall_id: HARPPA, request_id: 'r-1' }, { version: 0 });
  assert.equal(again.duplicate, true);
  assert.equal(f.revision, 1);
  assert.equal(f.call(T('saved.remove'), { recall_id: HARPPA, request_id: 'r-1' }).status, 'idempotency_conflict');
  assert.equal(f.call(T('saved.remove'), { recall_id: HARPPA, request_id: 'r-2' }, { version: 0 }).status, 'stale_version');
});

test('declared but unbuilt tools say so and return not_implemented without changing state', () => {
  const f = fixture();
  const unbuilt = tools.filter(t => NOT_IMPLEMENTED[t.name.slice(T('').length)]);
  assert.equal(unbuilt.length, Object.keys(NOT_IMPLEMENTED).length);
  for (const t of unbuilt) {
    assert.match(t.description, /^NOT IMPLEMENTED/);
    const before = f.data;
    assert.equal(f.call(t.name, {}).status, 'not_implemented', t.name);
    assert.deepEqual(f.data, before);
  }
  for (const t of tools.filter(x => !unbuilt.includes(x))) assert.doesNotMatch(t.description, /NOT IMPLEMENTED/);
  assert.equal(tools.length, 39);
  for (const t of tools) assert.match(t.name, /^product-safety-board\./);
});

test('declared events that are not built return not_implemented and change nothing', () => {
  const f = fixture();
  const before = f.data;
  const r = f.event({ event_id: 'ev-1', at: '2026-12-28T10:00:00-05:00', operation: 'psb.news.publish', payload: { item_id: 'psb-news-1', kind: 'news' } });
  assert.equal(r.status, 'not_implemented');
  assert.deepEqual(f.data, before);
});

// Workflow cases kept in separate files; loaded here so app:verify runs them too.
require('./matching.cases.cjs');
require('./notifications.cases.cjs');
require('./events.cases.cjs');
require('./review.cases.cjs');
