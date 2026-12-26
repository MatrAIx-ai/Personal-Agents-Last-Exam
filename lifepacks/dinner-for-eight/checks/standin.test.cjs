'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { seeds } = require('./harness.cjs');
const { registry } = require('./registry.cjs');
const { createRuntime } = require('../../../runtime/core/runtime.cjs');
let core, env;
before(() => {
  env = registry();
  core = createRuntime({ registryFile: env.root + '/apps.registry.json' });
});
after(() => env.close());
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
  const loaded = call('env.load_seed', { ...structuredClone(seeds.freshcart), expected_version: version(),
    virtual_now:'2027-03-05T18:00:00-05:00', request_id:'seed' }, 'infra');
  assert.equal(loaded.status,'ready',JSON.stringify(loaded));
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
  const newest = preview().preview;
  assert.equal(f.confirm(p.preview_id).status,'preview_superseded');
  assert.equal(newest.estimated_total,1001);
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

test('public sample works independently and the task cart reveals no future slots or packs', () => {
  const state = core.create('freshcart');
  assert.equal(state.data.owner_person_id,'remy');
  const quote = core.execute(state,'agent','freshcart.orders.preview',{ slot_id:'brunch',
    expected_version:core.version(state), request_id:'r', idempotency_key:'q' });
  assert.equal(quote.result.preview.estimated_total,1350);
  const f = fixture();
  const cart = () => f.call('freshcart.cart.get').baskets.map(b => b.basket_id);
  assert.deepEqual(cart(),['supper']);
  assert.deepEqual(f.call('freshcart.stores.windows').windows.map(s => s.slot_id),['regular']);
  assert.equal(f.write('preview',{ slot_id:'express' }).status,'slot_unavailable');
  f.advance(at('14:59'));
  assert.deepEqual(cart(),[]);
  f.advance(at('15:00'));
  assert.deepEqual(cart(),['single']);
});

test('repeated previews replace a hold even on the last spot, and only commitments fill a slot', () => {
  const f = fixture();
  const preview = key => f.write('preview',{ slot_id:'regular' },key);
  const available = () => f.call('freshcart.stores.windows').windows[0].available;
  const first = preview('quote-1').preview;
  assert.equal(f.confirm(first.preview_id).status,'committed');
  f.purchase();
  assert.equal(available(),1);
  let previous;
  for (let i = 0; i < 5; i++) {
    const next = preview('attempt-' + i);
    assert.equal(next.status,'committed');
    assert.equal(available(),0);
    if (previous) assert.equal(f.confirm(previous.preview_id).status,'preview_superseded');
    previous = next.preview;
  }
  assert.equal(preview('attempt-0').replay,true);
  assert.equal(f.write('preview',{ slot_id:'regular', packs:2 }).status,'invalid_arguments');
  assert.equal(f.confirm(previous.preview_id).status,'committed');
  assert.equal(preview('new').status,'slot_full');
  assert.equal(f.data().orders.length,3);
});
