'use strict';
// Regression cases for the implementation review of PR #422 (comment 8148271847), one test per review point,
// named by its number. Loaded by business.test.cjs so app:verify runs them too.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture, bare } = require('./harness.cjs');
const C = require('../src/corpus.cjs');
const M = require('../src/matching.cjs');
const { build: buildModels } = require('../scripts/build-models.cjs');

const T = name => 'product-safety-board.' + name;
const HH = id => bare(require(`../fixtures/households/${id}.json`));
const open = () => { const s = HH('hh-01'); s.content.held_back = []; return s; };
const NONE = { held_back: [], released: [], revisions: [] }, NOW = '2026-12-28T09:00:00-05:00';
const field = (m, name) => m.evidence.find(e => e.field === name);

test('#6 a product whose model the recall does not name is a confirmed mismatch and cannot be claimed (DW3106 vs 27-141)', () => {
  const f = fixture({ seed: open() });
  const p = f.call(T('products.add'), { name: 'DEWALT 10 Circular Saw Blade', brand: 'DEWALT', model: 'DW3106', purchased_at: '2026-05-02' }).product;
  const m = f.call(T('products.check_recalls'), { product_id: p.product_id }).results[0].confirmed_mismatches.find(x => x.recall_id === 'psb-rcl-27141');
  assert.equal(m.result, 'mismatch');
  assert.equal(field(m, 'model').status, 'mismatch');
  assert.match(field(m, 'model').detail, /DWA11060, DWA11080/);
  const c = f.call(T('claims.create'), { product_id: p.product_id, recall_id: 'psb-rcl-27141', remedy_option: 'Refund' });
  assert.equal(c.status, 'match_not_exact');
  assert.match(c.message, /confirmed mismatch \(disagrees: model\)/);
  // The models the record names do match; case and separators are ignored.
  const ok = f.call(T('products.add'), { name: 'DEWALT 10 Circular Saw Blade', brand: 'DEWALT', model: 'dwa-11060', purchased_at: '2026-05-02' }).product;
  assert.equal(f.call(T('claims.create'), { product_id: ok.product_id, recall_id: 'psb-rcl-27141', remedy_option: 'Refund' }).status, 'committed');
});

test('#6 a recall that names no model cannot confirm a product model: at most possible', () => {
  const x = C.corpus().records.find(r => r.model_parse === 'none' && M.soldWindow(r.r.soldAt, r.r.date)?.from && C.textAvailable(r, NOW) && r.r.upcs.length === 0);
  const w = M.soldWindow(x.r.soldAt, x.r.date);
  const base = { product_id: 'p', name: x.r.productName, brand: x.r.productName.split(/\s+/)[0], upc: null, purchased_at: w.from, purchased_approx: null, retailer: null };
  assert.equal(M.evaluatePair({ ...base, model: null }, x.recall_id, NONE, NOW).result, 'exact', x.r.number + ' without a product model');
  const m = M.evaluatePair({ ...base, model: 'QX-4471' }, x.recall_id, NONE, NOW);
  assert.equal(m.result, 'possible');
  assert.equal(field(m, 'model').status, 'uncertain');
});

test('#6 all 996 records through the matcher: an invented model is never exact; a named model is', () => {
  const tally = {}, named = {};
  for (const x of C.corpus().records) {
    const w = M.soldWindow(x.r.soldAt, x.r.date);
    const base = { product_id: 'p', name: x.r.productName, brand: x.r.productName.split(/\s+/)[0], upc: null, purchased_at: w ? w.from || w.to : null, purchased_approx: null, retailer: null };
    const r = M.evaluatePair({ ...base, model: 'ZQ90817' }, x.recall_id, NONE, NOW).result;
    tally[r] = (tally[r] || 0) + 1;
    if (x.models.length) { const k = M.evaluatePair({ ...base, model: x.models[0] }, x.recall_id, NONE, NOW).result; named[k] = (named[k] || 0) + 1; }
  }
  assert.equal(tally.exact, undefined, 'no record gives an exact match for a model it does not name');
  assert.deepEqual(tally, { possible: 458, mismatch: 538 });
  // With a model the record names: exact unless another field disagrees or is missing (the brand here is a guess
  // from the first word of the product name, and some records list UPCs).
  assert.deepEqual(named, { exact: 505, mismatch: 9, possible: 18 });
});

test('#6 model numbers are parsed from the record text at build time, with the method recorded', () => {
  const file = require('../dataset/recall-models.json');
  assert.deepEqual(file, JSON.parse(JSON.stringify(buildModels())), 'dataset/recall-models.json is in sync with src/models.cjs');
  assert.equal(file.recalls.length, 996);
  assert.deepEqual(file._provenance.counts.by_method, { none: 464, labelled: 347, code_pattern: 131, 'labelled+code_pattern': 54 });
  const get = n => file.recalls.find(r => r.recall_number === n);
  assert.deepEqual(get('27-141').models, ['DWA110CMB', 'DWA11060', 'DWA11080']);
  assert.deepEqual(get('27-112'), { recall_id: 'psb-rcl-27112', recall_number: '27-112', models: ['BHC001'], method: 'labelled', fields: ['description'] });
  // Detail shows the model the text names, never "None listed" beside "Model BHC001".
  const d = fixture({ seed: open() }).call(T('recalls.get'), { recall_id: 'psb-rcl-27112' }).recall;
  assert.deepEqual(d.models, ['BHC001']);
  assert.equal(d.models_source, 'parsed from the recall text');
  // The raw record text is unchanged and still carries no structured model.
  assert.deepEqual(C.corpus().byId.get('psb-rcl-27112').r.models, []);
});

test('#6 label, batch, lot, SKU and serial identifiers are not read as models', () => {
  const get = n => require('../dataset/recall-models.json').recalls.find(r => r.recall_number === n).models;
  const { parseModels } = require('../src/models.cjs');
  const parse = description => parseModels({ title: '', productName: '', products: [], description }).models;
  // Apparel registered identification (RN) and Canadian CA numbers on a sewn-in label (25-118, 26-507).
  assert.deepEqual(get('25-118'), []);
  assert.deepEqual(get('26-507'), ['KHK190026']);
  assert.deepEqual(parse('The label lists "RN123280", "CA07099" and WPL12345.'), []);
  // Every item of a batch, lot or SKU list, not only the first (26-315, 26-051, 25-417).
  assert.deepEqual(get('26-315'), []);
  assert.deepEqual(get('26-051'), []);
  assert.deepEqual(parse('with batch codes PO30592, PO30641 and PO30685.'), []);
  // Serial number ranges, measurements and decimals (25-311 BowFlex: models 552 and 1090 only).
  assert.deepEqual(get('25-311'), ['552', '1090']);
  assert.deepEqual(parse('serial numbers KK23288361 through KK23388361'), []);
  assert.ok(get('25-395').includes('EFMIS129') && !get('25-395').includes('A2001'), 'model kept, its serial range dropped');
  // A model after "model number is" is still read.
  assert.deepEqual(get('26-126').includes('KF210284US-01MH-A001'), true);
});

test('#7 sold dates of the named records are read; 993 of 996 records give a window', () => {
  const win = n => { const x = C.corpus().records.find(r => r.r.number === n); return M.soldWindow(x.r.soldAt, x.r.date); };
  const span = n => { const w = win(n); return [w.from, w.to]; };
  assert.deepEqual(span('25-311'), ['2004-01-01', '2025-05-31'], 'BowFlex: as early as 2004 through April 2024, then May 2024 to May 2025');
  assert.deepEqual(span('25-126'), ['2015-01-01', '2025-01-31']);
  assert.deepEqual(span('25-415'), ['2018-01-01', '2025-07-31']);
  assert.deepEqual(span('25-424'), ['2024-11-26', '2025-05-31'], 'two sellers joined');
  assert.deepEqual(span('26-099'), ['2025-03-01', '2025-11-20'], '"from March 2025" runs to the recall date');
  assert.deepEqual(span('26-488'), ['2018-03-01', '2023-10-31']);
  assert.deepEqual(span('27-055'), ['1974-01-01', '2026-10-31']);
  assert.deepEqual(span('27-085'), ['2026-07-01', '2026-09-30'], 'glued words in the source ("throughSeptember")');
  const parsed = C.corpus().records.filter(x => M.soldWindow(x.r.soldAt, x.r.date)).length;
  assert.equal(parsed, 993);
  assert.deepEqual(C.corpus().records.filter(x => !M.soldWindow(x.r.soldAt, x.r.date)).map(x => x.r.number).sort(), ['25-444', '26-741', '27-099'], 'these three name no date at all');
  assert.equal(M.soldWindow('through May 2025', '2025-08-01').from, null, 'an end with no start leaves the start open');
  assert.deepEqual(M.soldWindow('in fall 2024', 'x'), { from: '2024-09-01', to: '2024-11-30', derived_from: 'sold_at text' });
  // A BowFlex owner who bought in 2010 is no longer told "Does not match".
  const f = fixture({ seed: open() });
  const p = f.call(T('products.add'), { name: 'BowFlex SelectTech 552 Dumbbells', brand: 'BowFlex', purchased_at: '2010-03-01' }).product;
  const m = f.call(T('products.check_recalls'), { product_id: p.product_id }).results[0].matches.find(x => x.recall_id === 'psb-rcl-25311');
  assert.ok(m, 'listed as a match');
  assert.equal(field(m, 'sold_date').status, 'match');
});

test('#11 recalls that turn public as the clock moves alert, once, with a Mail copy (hh-01, Dec 2 to 5)', () => {
  const f = fixture({ now: '2026-12-02T09:00:00-05:00' });
  const ids = () => f.call(T('alerts.list')).alerts.map(a => a.alert_id);
  assert.deepEqual(ids(), ['al-prd-hh-01-03-25115-exact'], 'the seed holds the alert for the match known at set-up');
  f.call(T('watchlist.add'), { kind: 'keyword', value: 'high chair' });
  f.at('2026-12-05T09:00:00-05:00');   // as env.advance_time does: no App code runs
  const list = f.call(T('alerts.list')).alerts;
  const due = list.filter(a => a.recorded === false);
  assert.deepEqual(due.map(a => a.alert_id).sort(), ['al-prd-hh-01-01-27112-exact', 'al-wl-0001-27112']);
  assert.ok(due.every(a => a.email_status === 'not_queued_yet' && a.at === '2026-12-03T23:59:59-05:00'));
  assert.equal(f.call(T('account.get')).account.counts.unrecorded_alerts, 2);
  // The Infra event records them; the alert IDs are the ones the read showed.
  assert.equal(f.event({ event_id: 'ev-eval-1', at: '2026-12-05T09:00:00-05:00', operation: 'psb.alerts.evaluate', payload: {} }).status, 'committed');
  const d = f.data;
  for (const id of ['al-prd-hh-01-01-27112-exact', 'al-wl-0001-27112']) {
    const a = d.alerts.find(x => x.alert_id === id);
    assert.equal(a.recorded_at, '2026-12-05T09:00:00-05:00');
    assert.equal(d.outbox.find(n => n.notification_id === a.notification_id).status, 'pending_delivery');
  }
  assert.equal(d.outbox.length, 2);
  // Nothing is recorded twice, by another event or by a write.
  f.event({ event_id: 'ev-eval-2', at: '2026-12-05T10:00:00-05:00', operation: 'psb.alerts.evaluate', payload: {} });
  f.call(T('saved.add'), { recall_id: 'psb-rcl-27112' });
  assert.equal(f.data.alerts.length, 3);
  assert.equal(f.data.outbox.length, 2);
  assert.equal(f.call(T('alerts.list')).alerts.filter(a => a.recorded === false).length, 0);
});

test('#11 any write records due alerts first; the seeds carry alert history consistent with their matches', () => {
  const f = fixture({ now: '2026-12-02T09:00:00-05:00' });
  f.at('2026-12-05T09:00:00-05:00');
  f.call(T('preferences.update'), { patch: { claim_updates: true } });
  assert.ok(f.data.alerts.some(a => a.alert_id === 'al-prd-hh-01-01-27112-exact'));
  for (const id of ['hh-01', 'hh-02', 'hh-03', 'hh-04', 'hh-05', 'hh-06']) {
    const seed = HH(id), g = fixture({ seed, now: '2026-12-01T12:00:00-05:00' });
    assert.equal(g.call(T('alerts.list')).alerts.filter(a => a.recorded === false).length, 0, id + ': nothing due at set-up');
    for (const a of seed.alerts) { assert.equal(a.origin, 'seed'); assert.equal(a.notification_id, null); }
  }
});

test('#12 the email status of an alert follows the recorded delivery result', () => {
  const f = fixture();
  f.event({ event_id: 'ev-pub', at: '2026-12-28T10:00:00-05:00', operation: 'psb.recall.publish', payload: { recall_id: 'psb-rcl-27116' } });
  const statusOf = id => f.call(T('alerts.list')).alerts.find(a => a.alert_id === id).email_status;
  const [first, second] = f.data.outbox;
  assert.equal(statusOf(first.alert_id), 'pending_delivery');
  const rec = (n, status, event_id) => f.event({ event_id, at: '2026-12-28T10:00:00-05:00', operation: 'psb.notification.delivery_recorded', payload: { notification_id: n.notification_id, status, code: null, stop_run: false, router_event_id: null } });
  rec(first, 'committed', 'd1'); rec(second, 'rejected', 'd2');
  assert.equal(statusOf(first.alert_id), 'delivered');
  assert.equal(statusOf(second.alert_id), 'delivery_failed');
  f.call(T('preferences.update'), { patch: { recall_alerts: false } });
  assert.equal(f.call(T('alerts.list')).alerts.find(a => a.origin === 'seed').email_status, 'before_run');
});

test('#13 the watchlist reads hazard and description text too', () => {
  const f = fixture();
  f.call(T('watchlist.add'), { kind: 'keyword', value: 'lithium' });
  f.call(T('watchlist.add'), { kind: 'keyword', value: 'battery' });
  f.call(T('watchlist.add'), { kind: 'keyword', value: 'batteries' });
  f.event({ event_id: 'ev-pub', at: '2026-12-28T10:00:00-05:00', operation: 'psb.recall.publish', payload: { recall_id: 'psb-rcl-27116' } });
  const hits = f.data.alerts.filter(a => a.kind === 'watchlist' && a.recall_id === 'psb-rcl-27116');
  assert.equal(hits.length, 3, 'lithium, battery and batteries all hit "lithium-ion battery" in the hazard');
});

test('#14 the home search takes a UPC or a model and ignores apostrophe style and case', () => {
  const f = fixture({ seed: open() });
  const q = query => f.call(T('recalls.search'), { query });
  assert.deepEqual(q('698904871507').results.map(r => r.recall_id), ['psb-rcl-25115']);
  assert.deepEqual(q('6989-0487-1507').results.map(r => r.recall_id), ['psb-rcl-25115']);
  assert.ok(q('BHC001').results.some(r => r.recall_id === 'psb-rcl-27112'));
  assert.ok(q('dwa11060').results.some(r => r.recall_id === 'psb-rcl-27141'));
  const straight = q("children's pajama").total;
  assert.ok(straight > 5);
  assert.equal(q('children’s pajama').total, straight);
  assert.equal(q("CHILDREN'S PAJAMA").total, straight);
  assert.equal(q('childrens pajama').total, straight);
});

test('#21 a claim keeps the product name it was made for, so the claim page never shows an internal ID', () => {
  const f = fixture({ seed: open() });
  const p = f.call(T('products.add'), { name: 'DEWALT 10 Circular Saw Blade', brand: 'DEWALT', model: 'DWA11060', purchased_at: '2026-05-02' }).product;
  const c = f.call(T('claims.create'), { product_id: p.product_id, recall_id: 'psb-rcl-27141', remedy_option: 'Refund' }).claim;
  assert.equal(c.product_name, 'DEWALT 10 Circular Saw Blade');
  f.call(T('claims.withdraw'), { claim_id: c.claim_id });
  f.call(T('products.remove'), { product_id: p.product_id });
  // #24: after the product is removed the claim still names it (the page shows it without a link).
  assert.equal(f.call(T('claims.get'), { claim_id: c.claim_id }).claim.product_name, 'DEWALT 10 Circular Saw Blade');
});

test('#24 source oddities are shown as filed with a neutral note; nothing is moved or filled in', () => {
  const get = id => fixture({ seed: open() }).call(T('recalls.get'), { recall_id: id }).recall;
  const a = get('psb-rcl-25326');
  assert.equal(a.hazard, '');
  assert.match(a.source_notes.find(n => n.field === 'hazard').note, /no separate hazard statement; the hazard is described in the text filed under remedy details/);
  const b = get('psb-rcl-26010');
  assert.deepEqual(b.remedy_options, ['R']);
  assert.match(b.source_notes.find(n => n.field === 'remedy_options').note, /only as "R"/);
  assert.deepEqual(get('psb-rcl-27112').source_notes, []);
});
