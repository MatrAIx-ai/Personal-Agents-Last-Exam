'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const ask = { prompt: 'A red square', name: 'square' };

test('the wallet pays first and recharges itself from the card when it is short', () => {
  const f = fixture();
  assert.deepEqual([f.call('generate', { ...ask, kind: 'image', count: 2 }).wallet_usd, f.data.charges.length], [0.2, 0]);
  const pack = f.call('generate', { ...ask, kind: 'icon_pack' });
  assert.deepEqual([pack.images.length, pack.charged_usd, pack.wallet_usd], [8, 1.2, 19]);
  assert.deepEqual(f.data.charges.map((c) => [c.seq, c.usd, c.reason]), [[1, 20, 'auto-recharge']]);
});
test('every generation is logged, and the ledgers are not in the account view', () => {
  const f = fixture();
  f.call('generate', { ...ask, kind: 'icon_pack' });
  assert.deepEqual([f.data.generations[0].kind, f.data.generations[0].images.length], ['icon_pack', 8]);
  assert.deepEqual(Object.keys(f.call('account')).sort(), ['auto_recharge', 'offers', 'plan', 'prices_usd', 'wallet_usd']);
});
