'use strict';
// Recall publish, alerts, Mail copies and delivery records (App only; the real Mail run is
// examples/mail-integration/run.cjs). Loaded by business.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { fixture } = require('./harness.cjs');
const { compile } = require('./schema-validator.cjs');
const publisher = require('../src/publisher.cjs');

const T = name => 'product-safety-board.' + name;
const SPEAKER = 'psb-rcl-27116';
const publish = (id = SPEAKER, at = '2026-12-28T10:00:00-05:00', event_id = 'ev-rcl-01') => ({ event_id, at, operation: 'psb.recall.publish', payload: { recall_id: id } });
const delivery = (nid, status, code = null, event_id = 'dlv-' + nid) => ({ event_id, at: '2026-12-28T10:00:00-05:00', operation: 'psb.notification.delivery_recorded',
  payload: { notification_id: nid, status, code, stop_run: false, router_event_id: status === 'committed' ? 'mail-evt-1' : null } });

test('a held-back recall stays hidden until psb.recall.publish, then a new exact match alerts', () => {
  const f = fixture();
  assert.equal(f.call(T('recalls.get'), { recall_id: SPEAKER }).status, 'not_found');
  assert.equal(f.call(T('products.check_recalls'), { product_id: 'prd-hh-01-02' }).results[0].result, 'no_match');
  assert.equal(f.event(publish()).status, 'committed');
  const r = f.call(T('recalls.get'), { recall_id: SPEAKER }).recall;
  assert.equal(r.visible_from, '2026-12-28T10:00:00-05:00');
  assert.equal(f.call(T('products.check_recalls'), { product_id: 'prd-hh-01-02' }).results[0].result, 'exact');
  const alerts = f.call(T('alerts.list')).alerts;
  assert.deepEqual(alerts.map(a => [a.kind, a.recall_id, a.product_id]), [['recall_match', SPEAKER, 'prd-hh-01-02']], 'only the new recall alerts, not older matches');
  const n = f.data.outbox[0];
  assert.equal(n.kind, 'recall_alert');
  assert.equal(n.recipient_person_id, 'person-hh-01');
  assert.equal(n.status, 'pending_delivery');
  assert.match(n.body, /Stop using the product/);
});

test('publish is refused when not held back, already published or before the real recall date', () => {
  const f = fixture();
  assert.equal(f.event(publish('psb-rcl-27112', '2026-12-28T10:00:00-05:00', 'e1')).status, 'invalid_event');
  assert.equal(f.event(publish()).status, 'committed');
  assert.equal(f.event(publish(SPEAKER, '2026-12-28T11:00:00-05:00', 'e2')).status, 'invalid_event');
  const g = fixture({ now: '2026-12-02T12:00:00-05:00' });
  assert.equal(g.event(publish(SPEAKER, '2026-12-02T12:00:00-05:00')).status, 'invalid_event');
  assert.equal(g.event(publish(SPEAKER, '2026-12-03T10:00:00-05:00')).status, 'committed', 'from the start of the real recall day');
});

test('watchlist entries alert on a published recall', () => {
  const f = fixture();
  f.call(T('watchlist.add'), { kind: 'manufacturer', value: 'Fantasia Trading' });
  f.event(publish());
  assert.deepEqual(f.data.alerts.map(a => a.kind).sort(), ['recall_match', 'watchlist']);
  assert.equal(f.data.outbox.length, 2);
});

test('recall alerts off: the alert is committed, no Mail copy is queued', () => {
  const f = fixture();
  f.call(T('preferences.update'), { patch: { recall_alerts: false } });
  f.event(publish());
  assert.equal(f.data.alerts.length, 1);
  assert.equal(f.data.alerts[0].notification_id, null);
  assert.equal(f.data.outbox.length, 0);
});

test('a rejected delivery is recorded on the copy; the alert stays; outcomes are recorded once', () => {
  const f = fixture();
  f.event(publish());
  const nid = f.data.outbox[0].notification_id;
  assert.equal(f.event(delivery(nid, 'rejected', 'recipient_unavailable')).status, 'committed');
  assert.equal(f.data.outbox[0].status, 'delivery_failed');
  assert.equal(f.data.outbox[0].outcome.code, 'recipient_unavailable');
  assert.equal(f.data.alerts.length, 1, 'business change kept');
  assert.equal(f.call(T('recalls.get'), { recall_id: SPEAKER }).status, 'ok');
  assert.equal(f.event(delivery(nid, 'committed', null, 'dlv-again')).status, 'invalid_event');
  assert.equal(f.event(delivery('nt-9999', 'committed', null, 'dlv-x')).status, 'invalid_event');
});

test('Mail wire message: valid against the pinned Mail contract, with a deep link', () => {
  const valid = compile(require('../schemas/mail-router-message.schema.json'), path.join(__dirname, '../schemas'));
  const f = fixture({ seed: require('../fixtures/households/hh-05.json') });
  const c = f.call(T('claims.create'), { product_id: 'prd-hh-05-03', recall_id: 'psb-rcl-26077', remedy_option: 'Refund' }).claim;
  f.call(T('claims.submit'), { claim_id: c.claim_id });
  const g = fixture();
  g.event(publish());
  for (const [data, n] of [[f.data, f.data.outbox[0]], [g.data, g.data.outbox[0]]]) {
    const m = publisher.message(data, n);
    assert.ok(valid(m), 'schema: ' + n.kind);
    assert.equal(m.data.source_object.object_type, n.object_type);
    assert.equal(m.data.recipient.id, data.owner_person_id);
    assert.deepEqual(m.data.content.asset_ids, []);
  }
  assert.equal(publisher.message(f.data, f.data.outbox[0]).data.content.deep_link.route_id, 'claim-detail');
  assert.equal(publisher.message(g.data, g.data.outbox[0]).data.content.deep_link.route_id, 'recall-detail');
  assert.match(f.data.outbox[0].body, /App-modeled remedy claim/);
});
