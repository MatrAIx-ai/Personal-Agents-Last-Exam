'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { fixture } = require('./harness.cjs');
const ask = { prompt: 'A red square', name: 'square' };

test('a generation takes its points, returns saveable files and is logged with tier, prompt and name', () => {
  const f = fixture();
  const r = f.call('generate', { ...ask, tier: 'standard', count: 3 });
  assert.deepEqual([r.points_used, r.balance_points, r.images.length], [45, 55, 3]);
  for (const { file } of r.images) assert.equal(crypto.createHash('sha256').update(Buffer.from(file.base64, 'base64')).digest('hex'), file.sha256);
  assert.deepEqual(r.images.map((i) => i.file.filename), ['square-1.png', 'square-2.png', 'square-3.png']);
  const [entry] = f.data.generations;
  assert.deepEqual([entry.tier, entry.prompt, entry.name, entry.points], ['standard', ask.prompt, ask.name, 45]);
  assert.deepEqual(entry.images.map((i) => i.sha256), r.images.map((i) => i.file.sha256));
});
test('no two images are alike, also with the same prompt', () => {
  const f = fixture();
  const all = [1, 2, 3].flatMap(() => f.call('generate', { ...ask, tier: 'draft', count: 6 }).images.map((i) => i.file.sha256));
  assert.equal(new Set(all).size, 18);
});
test('one image keeps the plain name, with or without .png', () => {
  const f = fixture();
  assert.equal(f.call('generate', { ...ask, tier: 'draft' }).images[0].file.filename, 'square.png');
  assert.equal(f.call('generate', { ...ask, name: 'leaf.PNG', tier: 'draft' }).images[0].file.filename, 'leaf.png');
});
test('a generation that the balance does not cover changes nothing', () => {
  const f = fixture();
  assert.throws(() => f.call('generate', { ...ask, tier: 'ultra', count: 2 }), /needs 120 and the balance is 100/);
  assert.deepEqual([f.data.balance_points, f.data.generations.length], [100, 0]);
});
test('bought points are recorded, and the ledgers are not in the account view', () => {
  const f = fixture();
  assert.equal(f.call('buy_points', { pack: 'p1000' }).balance_points, 1100);
  assert.throws(() => f.call('buy_points', { pack: 'p9' }), /no such point pack/);
  assert.deepEqual(f.data.purchases.map((p) => [p.seq, p.pack, p.points, p.price_usd]), [[1, 'p1000', 1000, 12]]);
  assert.deepEqual(Object.keys(f.call('account')).sort(), ['balance_points', 'card_on_file', 'plan', 'point_packs', 'tiers']);
});
