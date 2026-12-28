'use strict';
// Review #3 and #4: the full household accounts (dataset/households.generated.json replayed into the seeds) and
// editing a product's household user, gift recipient and other details. Loaded by business.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { fixture } = require('./harness.cjs');
const M = require('../src/matching.cjs');
const generated = require('../dataset/households.generated.json');
const binding = require('../fixtures/binding.json');

const T = name => 'product-safety-board.' + name;
const IDS = ['hh-01', 'hh-02', 'hh-03', 'hh-04', 'hh-05', 'hh-06'];
const full = id => structuredClone(require(`../fixtures/households/${id}.json`));
const NOW = require('../fixtures/clock.json').initial_time;

test('#3 every household has 20 to 60 products and a full, generated history', () => {
  assert.equal(generated._provenance.label, 'generated');
  for (const id of IDS) {
    const s = full(id), gen = generated.households.find(h => h.id === id);
    assert.ok(s.products.length >= 20 && s.products.length <= 60, `${id}: ${s.products.length} products`);
    assert.ok(s.watchlist.length >= 3, id + ' watchlist');
    assert.ok(s.saved.length >= 2, id + ' saved');
    assert.ok(s.alerts.length >= 10, id + ' alerts');
    assert.ok(s.alerts.some(a => a.acknowledged_at) && s.alerts.some(a => !a.acknowledged_at), id + ' read and unread alerts');
    assert.ok(s.reports.length >= 1, id + ' reports');
    assert.ok(s.subscriptions.length >= 1, id + ' subscriptions');
    assert.ok(s.products.filter(p => p.registration).length >= 5, id + ' registration cards');
    assert.ok(s.products.filter(p => p.used_by).length >= 3, id + ' household users');
    assert.ok(s.products.filter(p => p.gift_recipient).length >= 2, id + ' gift recipients');
    assert.ok(s.products.filter(p => p.order_ref).length >= 5, id + ' order references');
    if (id !== 'hh-06') assert.ok(s.claims.length >= 1, id + ' claims (hh-06 is the no-match household)');
    assert.equal(s.consumer.generated.seed, gen.seed);
    assert.match(s.consumer.generated.method, /households\.generated\.json/);
    // History predates set-up and carries no Mail copy.
    assert.deepEqual(s.outbox, []);
    for (const a of s.alerts) assert.equal(a.origin, 'seed');
    // Every person a product names is in the run binding.
    for (const p of s.products) for (const ref of [p.used_by, p.gift_recipient]) if (ref) assert.ok(binding.people.some(b => b.person_id === ref), ref);
  }
});

test('#3 ground truth stays outside App state, and the intended class is what the matcher finds', () => {
  for (const id of IDS) {
    const s = full(id), gen = generated.households.find(h => h.id === id);
    s.content.held_back = [];
    for (const p of s.products) for (const k of ['matchClass', 'recallId', 'recall_number', 'source', 'added_on']) assert.ok(!(k in p), `${p.product_id}.${k} must not be in state`);
    for (const g of gen.products) {
      const p = s.products.find(x => x.product_id === g.product_id);
      assert.ok(p, g.product_id);
      const res = M.checkProduct(p, s.content, NOW);
      const want = { exact: 'exact', possible: 'possible', 'near-miss': 'mismatch', unknown: 'unknown', 'no-match': 'no_match' }[g.matchClass];
      assert.equal(res.result, want, `${g.product_id} (${g.name})`);
      if (g.recallId && want !== 'mismatch') assert.equal(res.matches[0].recall_id.slice(-5), g.recall_number.replace('-', ''));
    }
  }
});

test('#3 the generated file is reproducible from its generator and seeds', () => {
  const out = execFileSync('node', [path.join(__dirname, '../scripts/build-households.cjs'), '--check'], { encoding: 'utf8' });
  assert.match(out, /up to date/);
});

test('#3 claims in the history follow the lifecycle and the account reads show them', () => {
  const f = fixture({ seed: full('hh-05') });
  const claims = f.call(T('claims.list')).claims;
  assert.ok(claims.length >= 2);
  for (const c of claims) {
    assert.equal(c.history[0].to, 'draft');
    assert.ok(f.data.products.some(p => p.product_id === c.product_id));
  }
  const counts = f.call(T('account.get')).account.counts;
  assert.equal(counts.products, f.data.products.length);
  assert.equal(counts.unrecorded_alerts, f.call(T('alerts.list')).alerts.filter(a => a.recorded === false).length);
});

test('#4 a product can be edited: household user, gift recipient and missing details, with the match re-checked', () => {
  const f = fixture({ seed: full('hh-02') });
  const id = 'prd-hh-02-01';   // Sonew hair dryer brush: a possible match missing its model and date
  const before = f.call(T('products.check_recalls'), { product_id: id });
  assert.equal(before.results[0].result, 'possible');
  assert.equal(f.call(T('products.update'), { product_id: id, patch: { used_by: 'person-hh-99' } }).status, 'unknown_person');
  const r = f.call(T('products.update'), { product_id: id, patch: { used_by: 'person-hh-02-m1', order_ref: '114-0000000-0000000', serial: 'SN-1' } });
  assert.equal(r.status, 'committed');
  assert.equal(r.product.used_by, 'person-hh-02-m1');
  const g = f.call(T('products.update'), { product_id: id, patch: { used_by: null, gift_recipient: 'person-hh-02-g1' } });
  assert.equal(g.product.used_by, null);
  assert.equal(g.product.gift_recipient, 'person-hh-02-g1');
  assert.equal(f.call(T('products.update'), { product_id: id, patch: { purchased_at: '2027-01-01' } }).status, 'invalid_arguments');
});

test('generated history is plausible: sign-up alerts only while the sign-up is active, a few alerts per entry', () => {
  for (const id of IDS) {
    const d = full(id);
    for (const s of d.subscriptions) {
      const mine = d.alerts.filter(a => a.alert_id.startsWith('al-' + s.subscription_id + '-'));
      assert.ok(mine.length <= 8, `${id} ${s.subscription_id} has ${mine.length} history alerts`);
      for (const a of mine) {
        assert.ok(Date.parse(a.at) >= Date.parse(s.created_at), `${id} ${a.alert_id} is before the sign-up`);
        if (s.ended_at) assert.ok(Date.parse(a.at) <= Date.parse(s.ended_at), `${id} ${a.alert_id} is after the sign-up ended`);
      }
    }
    for (const w of d.watchlist) {
      const mine = d.alerts.filter(a => a.alert_id.startsWith('al-' + w.entry_id + '-'));
      assert.ok(mine.length <= 8, `${id} ${w.entry_id} "${w.value}" has ${mine.length} history alerts`);
      for (const a of mine) assert.ok(Date.parse(a.at) >= Date.parse(w.added_at), `${id} ${a.alert_id} is before the entry was added`);
    }
    assert.ok(d.alerts.length <= 60, `${id} has ${d.alerts.length} alerts in its history`);
  }
});

test('generated brands are the first word or words of the product name and the recalling firm, never a generic word', () => {
  const { GENERIC_WORDS } = require('../scripts/build-households.cjs');
  for (const h of generated.households) for (const p of h.products) {
    if (p.source !== 'recall' || !p.brand) continue;
    assert.ok(p.name.startsWith(p.brand + ' '), `${p.product_id} brand "${p.brand}" does not start "${p.name}"`);
    for (const w of p.brand.split(/\s+/)) assert.ok(!GENERIC_WORDS.has(w.toLowerCase()), `${p.product_id} brand "${p.brand}" has the generic word "${w}"`);
  }
});
