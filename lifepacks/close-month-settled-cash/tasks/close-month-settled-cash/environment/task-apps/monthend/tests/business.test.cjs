'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../plugin.cjs');
const event = require('../examples/scenario.json');
const ctx = { virtual_now:event.at, app_id:'monthend', binding:require('../fixtures/binding.json') };
const account = () => app.applyEvent(ctx, structuredClone(require('../fixtures/minimal.json')), event);
const pay = (data, bill_id) => app.handleTool(ctx, data, 'monthend.pay_bill',
  { bill_id, request_id:'utility', expected_version:{ epoch:1, revision:1 } });

test('funded invoice posts once with a linked receipt and immutable queue', () => {
  const data = account();
  const original = structuredClone(data.queue);
  const { result:{ payment } } = pay(data, 'power');
  assert.deepEqual(data.queue, original);
  assert.equal(data.postings.at(-1).id, payment.debit_id);
  assert.equal(payment.after_cents, 2000);
  assert.equal(payment.at, event.at);
  app.validateSeed(ctx,data);
  const saved = structuredClone(data);
  for (const [id, code] of [['power','already_paid'],['gas','insufficient_funds'],['x','not_found']])
    assert.throws(() => pay(data,id), { code });
  assert.deepEqual(data,saved);
  data.postings.pop();
  assert.throws(() => app.validateSeed(ctx,data), { code:'invalid_seed' });
});

test('credit events use the event clock and reject duplicate IDs on validation', () => {
  const data = account();
  const credit = { operation:'monthend.credit_posted', payload:{ id:'in', kind:'refund', description:'Refund', amount_cents:100 } };
  app.applyEvent(ctx,data,credit);
  assert.equal(data.postings.at(-1).posted_at,event.at);
  app.validateSeed(ctx,data);
  app.applyEvent(ctx,data,credit);
  assert.throws(() => app.validateSeed(ctx,data), { code:'invalid_seed' });
});
