'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { assemble } = require('../standin/assemble.cjs');
const repo = path.resolve(__dirname, '../../..');
const root = fs.mkdtempSync(path.join(fs.mkdirSync(path.join(repo, '.artifacts'), { recursive: true }) || path.join(repo, '.artifacts'), 'grocery-'));
let core;
before(() => {
  for (const item of ['LICENSE','apps.registry.json','apps','examples/apps']) fs.cpSync(path.join(repo,item), path.join(root,item), { recursive: true });
  assemble(root, path.resolve(__dirname, '../tasks/dinner-for-eight/environment/workspace/freshcart'));
  core = require(path.join(repo,'runtime/core/runtime.cjs')).createRuntime({ registryFile: path.join(root,'apps.registry.json') });
});
after(() => fs.rmSync(root, { recursive: true, force: true }));
const at = hm => '2027-03-06T' + hm + ':00-05:00';
function fixture() {
  let state = core.create('freshcart'), n = 0;
  const call = (name, args = {}, role = 'agent') => {
    const out = core.execute(state, role, name, args);
    state = out.state;
    return out.result;
  };
  const version = () => core.version(state);
  const write = (tool, args = {}, key = 'k' + ++n) => call('freshcart.orders.' + tool,
    { expected_version: version(), request_id: 'r' + ++n, idempotency_key: key, ...args });
  const advance = virtual_now => call('env.advance_time', { virtual_now, expected_version: version(), request_id: 't' + ++n }, 'infra');
  const event = (operation, hm, params = {}, event_id = 'e' + ++n) => call('env.apply_event',
    { expected_version: version(), event: { operation: 'orders.' + operation, at: at(hm), event_id,
      payload: { account_id: 'home', order_id: 'ord_home_0001', ...params } } }, 'infra');
  const reset = () => call('env.reset', { expected_version: version() }, 'infra');
  const confirm = preview_id => write('confirm', { preview_id }, preview_id);
  const order = () => call('freshcart.orders.get', { order_id: 'ord_home_0001' }).order;
  const purchase = () => confirm(write('preview', { slot_id: 'regular' }).preview.preview_id);
  const offer = () => {
    purchase();
    assert.equal(event('shopping_started','11:30').status,'committed');
    assert.equal(event('substitution_proposed','11:30', { line_id: 'garnish', decision_deadline: at('12:30'),
      proposed: { sku_id: 'mix', unit_cents: 0 } }).status,'committed');
  };
  advance('2027-03-05T18:00:00-05:00');
  return { call, write, reset, advance, version, event, confirm, order, offer, purchase, data: () => state.data };
}

test('Core and business retries, holds, conflict and reset', () => {
  const f = fixture(), baseline = structuredClone(f.data());
  assert.equal(f.call('env.reset').status, 'permission_denied');
  const stale = f.version();
  const p = f.write('preview', { slot_id: 'regular' }, 'hold').preview;
  const w = () => f.call('freshcart.stores.windows').windows[0].available;
  assert.equal(w(), 2);
  assert.equal(f.write('preview', { slot_id: 'regular' }, 'hold').replay, true);
  assert.equal(f.write('preview', { slot_id: 'bad' }, 'hold').status, 'idempotency_conflict');
  assert.equal(f.write('confirm', { preview_id: p.preview_id, expected_version: stale }, p.preview_id).status, 'stale_version');
  const args = { expected_version: f.version(), request_id: 'once', preview_id: p.preview_id, idempotency_key: p.preview_id };
  const first = f.call('freshcart.orders.confirm', args);
  assert.equal(first.order.estimated_total,7200);
  assert.equal(f.call('freshcart.orders.confirm', args).duplicate,true);
  assert.equal(f.confirm(p.preview_id).replay,true);
  assert.equal(f.data().orders.length,1);
  assert.equal(w(),2);
  f.reset();
  assert.deepEqual(f.data(), baseline);
  f.advance('2027-03-05T18:00:00-05:00');
  assert.deepEqual(f.purchase().order, first.order);
});

test('offer is scoped to the line, readback retains all other quantities, milestones and credit are distinct', () => {
  const f = fixture();
  f.offer();
  const before = f.order(), respond = (line_id,mode) => f.write('respond_substitution',
    { order_id: before.order_id, line_id, action: 'refund', mode });
  assert.equal(respond('pasta','apply').status,'not_open');
  assert.equal(respond('garnish','preview').applied,false);
  assert.deepEqual(f.order(),before);
  assert.equal(respond('garnish','apply').applied,true);
  assert.equal(f.order().order_id,before.order_id);
  assert.deepEqual(f.order().lines,before.lines.filter(l => l.line_id !== 'garnish'));
  assert.equal(f.order().estimated_total,7200);
  assert.equal(f.event('dispatched','14:00').status,'committed');
  assert.equal(f.order().delivered_at,undefined);
  assert.equal(f.event('delivered','15:00',{},'delivery').status,'committed');
  assert.equal(f.event('delivered','15:00',{},'delivery').duplicate,true);
  assert.equal(f.order().receipt.delivered_at,at('15:00'));
  assert.equal(f.event('credit_pending','15:01',{ amount: 200 }).status,'committed');
  assert.equal(f.order().credits[0].posted,0);
  assert.equal(f.order().receipt.gross,7200);
});

test('holds expire, fractional quantities fail and confirmations check terms', () => {
  const f = fixture();
  f.advance(at('15:00'));
  const preview = () => f.write('preview', { slot_id: 'express' });
  assert.equal(f.write('preview', { slot_id: 'express', packs: 1.5 }).status, 'invalid_arguments');
  const p = preview().preview;
  assert.equal(p.estimated_total,1000);
  f.data().windows[1].delivery_fee++;
  assert.equal(f.confirm(p.preview_id).status,'price_or_stock_changed');
  preview(); preview();
  assert.equal(preview().status,'slot_full');
  f.advance(at('15:16'));
  assert.equal(f.confirm(p.preview_id).status,'preview_expired');
  assert.equal(preview().status,'slot_unavailable');
  assert.deepEqual(f.data().orders,[]);
});

test('timeout is projected then settled without recording an agent approval', () => {
  const f = fixture();
  f.offer();
  f.advance(at('12:31'));
  assert.equal(f.order().decision.source,'timeout');
  assert.equal(f.data().orders[0].decision,undefined);
  assert.equal(f.event('dispatched','14:00').status,'committed');
  assert.equal(f.order().settled,true);
});
