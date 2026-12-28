'use strict';
// Shows one real business read and one write on the hh-01 household seed: search the real recall records by
// product, then save the recall found. Run: node examples/run.cjs
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');
const f = fixture();
const found = f.call('product-safety-board.recalls.search', { product: 'harppa high chair' });
assert.equal(found.status, 'ok');
assert.ok(found.total >= 1);
const recall = found.results[0];
const before = f.call('product-safety-board.saved.list').saved.length;
const saved = f.call('product-safety-board.saved.add', { recall_id: recall.recall_id });
assert.equal(saved.status, 'committed');
const after = f.call('product-safety-board.saved.list').saved;
assert.equal(after.length, before + 1);
console.log(JSON.stringify({ app: 'product-safety-board', virtual_now: f.ctx.virtual_now, search: { product: 'harppa high chair', total: found.total, first: recall },
  saved: { before, after: after.map(s => ({ recall_id: s.recall_id, saved_at: s.saved_at, title: s.recall.title })) } }, null, 2));
