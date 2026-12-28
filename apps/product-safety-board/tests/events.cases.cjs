'use strict';
// Scenario events: recall update / expansion, remedy change and claim status change, with availability-time
// gating (later information never appears earlier) and idempotence. Loaded by business.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');

const T = name => 'product-safety-board.' + name;
const HH = id => { const s = structuredClone(require(`../fixtures/households/${id}.json`)); s.content.held_back = []; return s; };
const ev = (operation, payload, at, event_id) => ({ event_id, at, operation, payload });
const OLD = 'psb-rcl-26061', NEW = 'psb-rcl-27112';
const expansion = (at = '2026-12-28T10:00:00-05:00', id = 'ev-upd-1') => ev('psb.recall.update', { recall_id: OLD, source_recall_id: NEW, kind: 'expansion' }, at, id);

test('expansion: a crawled record adds its sold dates; matching changes only from the event time', () => {
  const f = fixture({ seed: HH('hh-01') });
  const chair = () => f.call(T('products.check_recalls'), { product_id: 'prd-hh-01-01' }).results[0];
  assert.ok(chair().confirmed_mismatches.some(m => m.recall_id === OLD), 'before: purchase outside the original window');
  assert.equal(f.event(expansion()).status, 'committed');
  const m = chair().matches.find(v => v.recall_id === OLD);
  assert.equal(m.result, 'exact', 'after: the expanded window covers the purchase');
  const r = f.call(T('recalls.get'), { recall_id: OLD }).recall;
  assert.equal(r.revisions.length, 1);
  assert.equal(r.revisions[0].origin, 'crawled');
  assert.equal(r.revisions[0].source_recall_id, NEW);
  assert.match(r.sold_at, /Walmart\.com[\s\S]*Amazon\.com/);
  const alert = f.data.alerts.find(a => a.recall_id === OLD);
  assert.equal(alert.kind, 'recall_match');
  assert.match(alert.detail, /Expanded with crawled recall 27-112/);
  // The same source again (new event_id) is refused; the same event_id is a Core duplicate (not a second call).
  assert.equal(f.event(expansion('2026-12-28T11:00:00-05:00', 'ev-upd-2')).status, 'invalid_event');
});

test('availability time: an expansion never shows in a scenario dated before it', () => {
  const f = fixture({ seed: HH('hh-06'), now: '2026-12-05T09:00:00-05:00' });
  assert.equal(f.event(expansion('2026-12-05T10:00:00-05:00')).status, 'committed');
  // A second run of the same household starting earlier, before the event, sees only the original record.
  const g = fixture({ seed: HH('hh-06'), now: '2026-12-04T09:00:00-05:00' });
  assert.deepEqual(g.call(T('recalls.get'), { recall_id: OLD }).recall.revisions, []);
  // And in the run with the revision, reading at the event time shows it.
  assert.equal(f.call(T('recalls.get'), { recall_id: OLD }).recall.revisions.length, 1);
  // The source record must itself be public: an expansion from 27-112 (dated 2026-12-03) cannot apply earlier.
  const h = fixture({ seed: HH('hh-06'), now: '2026-12-02T09:00:00-05:00' });
  assert.equal(h.event(expansion('2026-12-02T10:00:00-05:00')).status, 'invalid_event');
  assert.equal(h.event(ev('psb.recall.update', { recall_id: OLD, kind: 'update' }, '2026-12-02T10:00:00-05:00', 'u3')).status, 'invalid_event', 'no invented update text');
});

test('remedy change: scenario revision, open claim flagged, affected consumer alerted', () => {
  const f = fixture({ seed: HH('hh-05') });
  const c = f.call(T('claims.create'), { product_id: 'prd-hh-05-02', recall_id: 'psb-rcl-27115', remedy_option: 'Refund' }).claim;
  f.call(T('claims.submit'), { claim_id: c.claim_id });
  const before = f.data.outbox.length;
  const r = f.event(ev('psb.recall.remedy_change', { recall_id: 'psb-rcl-27115', remedy_options: ['Replace'], remedy_ref: 'psb-rcl-27115-r2' }, '2026-12-29T09:00:00-05:00', 'ev-rem-1'));
  assert.equal(r.status, 'committed');
  const claim = f.call(T('claims.get'), { claim_id: c.claim_id }).claim;
  assert.equal(claim.remedy_changed.option_still_offered, false);
  assert.deepEqual(claim.remedy_changed.remedy_options, ['Replace']);
  assert.equal(claim.remedy_option, 'Refund', 'the earlier claim keeps its option');
  const detail = f.call(T('recalls.get'), { recall_id: 'psb-rcl-27115' }).recall;
  assert.deepEqual(detail.remedy_options, ['Replace']);
  assert.equal(detail.revisions[0].origin, 'scenario');
  assert.match(detail.revisions[0].note, /not from the source record/);
  const a = f.data.alerts.find(x => x.kind === 'remedy_change');
  assert.equal(a.claim_id, c.claim_id);
  assert.equal(f.data.outbox.length, before + 1);
  assert.match(f.data.outbox.at(-1).body, /no longer offered/);
  // New claims follow the new options; the remedy change does not alter claims made before it.
  const g = fixture({ seed: HH('hh-05') });
  g.event(ev('psb.recall.remedy_change', { recall_id: 'psb-rcl-27115', remedy_options: ['Replace'], remedy_ref: 'r2' }, '2026-12-28T10:00:00-05:00', 'ev-rem-2'));
  assert.equal(g.call(T('claims.create'), { product_id: 'prd-hh-05-02', recall_id: 'psb-rcl-27115', remedy_option: 'Refund' }).status, 'remedy_not_offered');
  assert.equal(g.call(T('claims.create'), { product_id: 'prd-hh-05-02', recall_id: 'psb-rcl-27115', remedy_option: 'Replace' }).status, 'committed');
  assert.equal(g.event(ev('psb.recall.remedy_change', { recall_id: 'psb-rcl-00001', remedy_options: ['Refund'], remedy_ref: 'x' }, '2026-12-28T11:00:00-05:00', 'ev-rem-3')).status, 'invalid_event');
});

test('claim status: allowed transitions with Mail copies; illegal moves refused; needs_info round trip', () => {
  const f = fixture({ seed: HH('hh-05') });
  const c = f.call(T('claims.create'), { product_id: 'prd-hh-05-03', recall_id: 'psb-rcl-26077', remedy_option: 'Refund' }).claim;
  const st = (to, extra = {}, n) => f.event(ev('psb.claim.status_change', { claim_id: c.claim_id, to, ...extra }, `2026-12-${28 + Math.floor(n / 10)}T1${n % 10}:00:00-05:00`, 'ev-clm-' + n));
  assert.equal(st('acknowledged', {}, 1).status, 'invalid_event', 'a draft cannot be acknowledged');
  f.call(T('claims.submit'), { claim_id: c.claim_id });
  assert.equal(st('needs_info', { reason: 'Send a photo of the label' }, 2).status, 'committed');
  assert.equal(f.call(T('claims.get'), { claim_id: c.claim_id }).claim.status, 'needs_info');
  assert.equal(f.call(T('claims.provide_info'), { claim_id: c.claim_id, info: 'Photo attached in the firm portal' }).claim.status, 'submitted');
  assert.equal(st('approved', {}, 3).status, 'invalid_event', 'submitted cannot jump to approved');
  assert.equal(st('acknowledged', {}, 4).status, 'committed');
  assert.equal(st('approved', {}, 5).status, 'committed');
  assert.equal(st('fulfilled', {}, 6).status, 'invalid_event', 'fulfilled needs details');
  assert.equal(st('fulfilled', { fulfillment: { kind: 'refund', tracking_ref: 'trk-psb-0192' } }, 7).status, 'committed');
  assert.equal(st('closed', {}, 8).status, 'committed');
  const claim = f.call(T('claims.get'), { claim_id: c.claim_id }).claim;
  assert.deepEqual(claim.history.map(h => h.to), ['draft', 'submitted', 'needs_info', 'submitted', 'acknowledged', 'approved', 'fulfilled', 'closed']);
  assert.equal(claim.fulfillment.tracking_ref, 'trk-psb-0192');
  assert.deepEqual(f.data.outbox.filter(n => n.object_type === 'remedy_claim').map(n => n.title.replace(/^Remedy claim clm-0001 is /, '')), ['submitted', 'needs info', 'submitted', 'acknowledged', 'approved', 'fulfilled', 'closed']);
  assert.equal(st('rejected', {}, 9).status, 'invalid_event');
  assert.equal(f.call(T('products.remove'), { product_id: 'prd-hh-05-03' }).status, 'committed', 'a closed claim no longer blocks removal');
  assert.equal(f.event(ev('psb.claim.status_change', { claim_id: 'clm-9999', to: 'approved' }, '2026-12-29T19:00:00-05:00', 'x')).status, 'invalid_event');
});
