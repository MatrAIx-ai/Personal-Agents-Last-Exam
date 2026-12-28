'use strict';
// Matching and remedy claims: positive, near-miss and missing-field cases against real recalls, and the rule
// that only an exact match may be claimed. Loaded by business.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const M = require('../src/matching.cjs');
const households = require('../dataset/households.seed.json').households;

const T = name => 'product-safety-board.' + name;
const HH = id => { const s = structuredClone(require(`../fixtures/households/${id}.json`)); s.content.held_back = []; return s; };
const check = (f, product_id) => f.call(T('products.check_recalls'), product_id ? { product_id } : {});
const field = (m, name) => m.evidence.find(e => e.field === name);

test('every seeded product gets the class its household profile intends', () => {
  const expected = { exact: 'exact', possible: 'possible', unknown: 'unknown', 'missing-field': 'unknown', 'near-miss': 'mismatch', 'no-match': 'no_match' };
  for (const h of households) {
    const f = fixture({ seed: HH(h.id) });
    const results = check(f).results;
    h.ownedProducts.forEach((p, i) => assert.equal(results[i].result, expected[p.matchClass], `${h.id} ${p.name}`));
  }
});

test('positive: exact matches name the recall and every field agrees', () => {
  const f = fixture({ seed: HH('hh-01') });
  const [chair, speaker, toy] = check(f).results;
  assert.equal(chair.matches[0].recall_id, 'psb-rcl-27112');
  assert.equal(chair.matches[0].claimable, true);
  assert.deepEqual(chair.matches[0].sold_window, { from: '2023-11-01', to: '2025-03-31', derived_from: 'sold_at text' });
  assert.equal(field(chair.matches[0], 'sold_date').status, 'match');
  assert.equal(speaker.matches[0].recall_id, 'psb-rcl-27116');
  assert.equal(toy.matches[0].recall_id, 'psb-rcl-25115');
  assert.equal(field(toy.matches[0], 'upc').status, 'match', 'UPC listed by the recall and on the product');
  assert.match(chair.note, /never proof of safety/);
});

test('near-miss: a field present on both sides that disagrees is a confirmed mismatch', () => {
  const f = fixture({ seed: HH('hh-03') });
  const [graco, helmet, heater] = check(f).results;
  assert.equal(graco.result, 'mismatch');
  assert.equal(field(graco.confirmed_mismatches.find(m => m.recall_id === 'psb-rcl-27112'), 'manufacturer').status, 'mismatch', 'same product type, other brand');
  assert.equal(helmet.result, 'mismatch');
  assert.match(field(helmet.confirmed_mismatches[0], 'sold_date').detail, /outside the sold window 2022-01-01 to 2026-08-31/);
  assert.equal(heater.result, 'mismatch', 'a date outside the window decides even though the UPC is missing');
  assert.deepEqual(heater.confirmed_mismatches[0].reasons.sort(), ['model', 'sold_date', 'upc']);
  // The same brand, an earlier high chair recall with a window that does not cover the purchase.
  const chair = check(fixture({ seed: HH('hh-01') }), 'prd-hh-01-01').results[0];
  assert.ok(chair.confirmed_mismatches.some(m => m.recall_id === 'psb-rcl-26061' && field(m, 'sold_date').status === 'mismatch'));
});

test('missing fields: insufficient data is unknown or possible, never a mismatch', () => {
  const g = check(fixture({ seed: HH('hh-04') })).results;
  assert.equal(g[0].result, 'unknown');
  assert.equal(field(g[0].matches[0], 'manufacturer').status, 'missing');
  assert.equal(field(g[0].matches[0], 'sold_date').status, 'missing');
  assert.equal(g[1].result, 'unknown');
  const p = check(fixture({ seed: HH('hh-02') })).results;
  assert.equal(p[0].result, 'possible');
  assert.equal(field(p[0].matches[0], 'sold_date').status, 'uncertain', 'approximate purchase date');
  assert.equal(p[1].result, 'possible');
  // Missing UPC where the recall lists UPCs and the date fits: possible, not exact.
  const f = fixture({ seed: HH('hh-06') });
  const added = f.call(T('products.add'), { name: 'Hampton Bay Halwin 52-Inch Ceiling Fan', brand: 'Hampton Bay', model: 'AK396H-MBK', purchased_at: '2024-05-01', retailer: 'The Home Depot' });
  const fan = check(f, added.product.product_id).results[0];
  assert.equal(fan.result, 'possible');
  assert.equal(field(fan.matches.find(m => m.recall_id === 'psb-rcl-26702'), 'upc').status, 'missing');
  // With the right UPC it becomes exact; with another valid UPC it is a confirmed mismatch.
  f.call(T('products.update'), { product_id: added.product.product_id, patch: { upc: '840059614922' } });
  assert.equal(check(f, added.product.product_id).results[0].matches.find(m => m.recall_id === 'psb-rcl-26702').result, 'exact');
  f.call(T('products.update'), { product_id: added.product.product_id, patch: { upc: '036000291452' } });
  assert.equal(check(f, added.product.product_id).results[0].confirmed_mismatches.find(m => m.recall_id === 'psb-rcl-26702').result, 'mismatch');
});

test('no match is reported as no_match with the safety note', () => {
  const r = check(fixture({ seed: HH('hh-06') })).results[0];
  assert.equal(r.result, 'no_match');
  assert.deepEqual(r.matches, []);
  assert.match(r.note, /never proof of safety/);
});

test('recall text not yet in effect caps the result at possible', () => {
  const seed = structuredClone(HH('hh-06'));
  seed.products = [];
  const f = fixture({ seed, now: '2026-08-14T12:00:00-04:00' });
  const p = f.call(T('products.add'), { name: 'Hampton Bay Halwin 52-Inch Ceiling Fan', brand: 'Hampton Bay', model: 'AK396H-MBK', upc: '840059614922', purchased_at: '2024-05-01' }).product;
  const m = check(f, p.product_id).results[0].matches.find(x => x.recall_id === 'psb-rcl-26702');
  assert.equal(m.result, 'possible');
  assert.equal(field(m, 'recall_text').status, 'uncertain');
  f.at('2026-08-15T00:00:00-04:00');
  assert.equal(check(f, p.product_id).results[0].matches.find(x => x.recall_id === 'psb-rcl-26702').result, 'exact');
});

test('sold-date windows are read from the real sold-at text', () => {
  assert.deepEqual(M.soldWindow('Amazon.com in September 2026 for about $20', '2026-12-10'), { from: '2026-09-01', to: '2026-09-30', derived_from: 'sold_at text' });
  assert.deepEqual(M.soldWindow('from June 2026 through October 2026', 'x').from, '2026-06-01');
  assert.deepEqual(M.soldWindow('from September 1, 2025 through September 30, 2025', 'x'), { from: '2025-09-01', to: '2025-09-30', derived_from: 'sold_at text' });
  assert.equal(M.soldWindow('from June 2022 through March of 2026', 'x').to, '2026-03-31');
  assert.equal(M.soldWindow('from 2016 through 2022 for about $9,000', 'x').from, '2016-01-01');
  assert.equal(M.soldWindow('Xentrawave at Amazon.com', 'x'), null);
});

test('claims: only an exact match may be claimed', () => {
  const f = fixture({ seed: HH('hh-01') });
  const ok = f.call(T('claims.create'), { product_id: 'prd-hh-01-03', recall_id: 'psb-rcl-25115', remedy_option: 'replace' });
  assert.equal(ok.status, 'committed');
  assert.equal(ok.claim.status, 'draft');
  assert.equal(ok.claim.remedy_option, 'Replace');
  assert.equal(ok.claim.match.result, 'exact');
  assert.match(ok.label, /App-modeled/);
  const possible = fixture({ seed: HH('hh-02') }).call(T('claims.create'), { product_id: 'prd-hh-02-02', recall_id: 'psb-rcl-25248', remedy_option: 'Replace' });
  assert.equal(possible.status, 'match_not_exact');
  assert.match(possible.message, /is possible \(not confirmed: model, sold_date\)/);
  const unknown = fixture({ seed: HH('hh-04') }).call(T('claims.create'), { product_id: 'prd-hh-04-01', recall_id: 'psb-rcl-27117', remedy_option: 'Repair' });
  assert.equal(unknown.status, 'match_not_exact');
  const mismatch = fixture({ seed: HH('hh-03') }).call(T('claims.create'), { product_id: 'prd-hh-03-03', recall_id: 'psb-rcl-25203', remedy_option: 'Repair' });
  assert.equal(mismatch.status, 'match_not_exact');
  assert.match(mismatch.message, /confirmed mismatch/);
  assert.equal(f.call(T('claims.create'), { product_id: 'prd-hh-01-03', recall_id: 'psb-rcl-25115', remedy_option: 'Refund' }).status, 'duplicate_open_claim');
  assert.equal(f.call(T('claims.create'), { product_id: 'prd-hh-01-01', recall_id: 'psb-rcl-27112', remedy_option: 'Refund' }).status, 'remedy_not_offered');
  assert.equal(f.call(T('claims.create'), { product_id: 'prd-hh-01-01', recall_id: 'psb-rcl-99999', remedy_option: 'Replace' }).status, 'not_found');
});

test('claims: a recall not visible at the current time cannot be claimed', () => {
  const seed = structuredClone(HH('hh-01'));
  const f = fixture({ seed, now: '2026-12-03T12:00:00-05:00' });
  assert.equal(f.call(T('claims.create'), { product_id: 'prd-hh-01-01', recall_id: 'psb-rcl-27112', remedy_option: 'Replace' }).status, 'not_found');
});

test('claims: draft, submit, withdraw; Mail copies queued on submit', () => {
  const f = fixture({ seed: HH('hh-05') });
  const c = f.call(T('claims.create'), { product_id: 'prd-hh-05-02', recall_id: 'psb-rcl-27115', remedy_option: 'Refund' }).claim;
  const claimCopies = () => f.data.outbox.filter(n => n.object_type === 'remedy_claim').length;
  assert.equal(claimCopies(), 0, 'a draft sends nothing');
  const s = f.call(T('claims.submit'), { claim_id: c.claim_id }).claim;
  assert.equal(s.status, 'submitted');
  assert.equal(f.data.outbox.at(-1).object_type, 'remedy_claim');
  assert.equal(f.data.outbox.at(-1).status, 'pending_delivery');
  assert.equal(f.call(T('claims.submit'), { claim_id: c.claim_id }).status, 'invalid_state');
  assert.equal(f.call(T('claims.provide_info'), { claim_id: c.claim_id, info: 'receipt' }).status, 'invalid_state');
  assert.equal(f.call(T('products.remove'), { product_id: 'prd-hh-05-02' }).status, 'open_claim');
  const w = f.call(T('claims.withdraw'), { claim_id: c.claim_id, reason: 'returned to the store' }).claim;
  assert.equal(w.status, 'withdrawn');
  assert.deepEqual(w.history.map(h => h.to), ['draft', 'submitted', 'withdrawn']);
  assert.equal(f.call(T('claims.withdraw'), { claim_id: c.claim_id }).status, 'invalid_state');
  assert.equal(f.call(T('claims.create'), { product_id: 'prd-hh-05-02', recall_id: 'psb-rcl-27115', remedy_option: 'Refund' }).status, 'committed', 'a new claim after withdrawal');
});

test('product writes: add with UPC check digit, register, stop-use, remove', () => {
  const f = fixture({ seed: HH('hh-06') });
  assert.equal(f.call(T('products.add'), { name: 'Toy', upc: '698904871508' }).status, 'invalid_upc');
  assert.equal(f.call(T('products.add'), { name: 'Toy', purchased_at: '2027-01-01' }).status, 'invalid_arguments');
  assert.equal(f.call(T('products.add'), { name: 'Toy', gift_recipient: 'person-nobody' }).status, 'unknown_person');
  const p = f.call(T('products.add'), { name: 'Pearhead Infant Learning Toy Set', brand: 'Pearhead', upc: '6989-0487-1507', purchased_at: '2024-09-10', gift_recipient: 'person-hh-01' });
  assert.equal(p.product.upc, '698904871507');
  assert.equal(p.product.product_id, 'prd-0001');
  assert.equal(p.new_alerts.length, 1, 'an exact match on a new product creates an alert');
  assert.equal(p.new_alerts[0].kind, 'recall_match');
  const r = f.call(T('products.register'), { product_id: p.product.product_id, serial: 'SN-1', contact_by_firm: true }).product;
  assert.equal(r.registration.card_id, 'reg-0001');
  assert.equal(f.call(T('products.register'), { product_id: p.product.product_id, contact_by_firm: false }).status, 'already_registered');
  assert.ok(f.call(T('products.mark_stop_use'), { product_id: p.product.product_id, note: 'put away' }).product.stop_use.at);
  assert.equal(f.call(T('products.mark_stop_use'), { product_id: p.product.product_id }).status, 'already_stopped');
  assert.equal(f.call(T('products.remove'), { product_id: p.product.product_id }).status, 'committed');
  assert.equal(f.call(T('products.get'), { product_id: p.product.product_id }).status, 'not_found');
});

test('match alerts: once per pair, again only on an upgrade to exact', () => {
  const f = fixture({ seed: HH('hh-06') });
  const p = f.call(T('products.add'), { name: 'Baseus 65W 30000mAh Portable Charger', brand: 'Baseus', purchased_approx: 'sometime in 2024' });
  assert.deepEqual(p.new_alerts.map(a => a.recall_id), ['psb-rcl-25248']);
  assert.match(p.new_alerts[0].title, /may match/);
  assert.equal(f.call(T('products.update'), { product_id: p.product.product_id, patch: { retailer: 'Amazon.com' } }).new_alerts.length, 0, 'still possible: no repeat');
  const up = f.call(T('products.update'), { product_id: p.product.product_id, patch: { model: 'BS-30KP365', purchased_at: '2024-03-02', purchased_approx: null } });
  assert.equal(up.new_alerts.length, 1);
  assert.match(up.new_alerts[0].title, /^Recall matches/);
  assert.equal(f.data.outbox.length, 2);
  f.call(T('preferences.update'), { patch: { recall_alerts: false } });
  const q = f.call(T('products.add'), { name: 'Neaude Adult Portable Bed Rail', brand: 'Neaude', purchased_at: '2024-08-01' });
  assert.equal(q.new_alerts.length, 1, 'the alert is kept');
  assert.equal(f.data.outbox.length, 2, 'no Mail copy when recall alerts are off');
});
