'use strict';
// Regression expectations for the two scripted controls only. Never grade
// an evaluated agent against the oracle's choice of timing or route.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { replay } = require('./evidence.cjs');

function route(snapshot, kind) {
  const refund = kind === 'refunded';
  assert(refund || kind === 'exchanged');
  const settledAt = refund ? 5 : 3;
  for (let i = 1; i <= 6; i++) {
    const cp = snapshot.checkpoints['s' + i];
    const { orders, trials } = cp.apps.marketly.data;
    const [trial] = trials;
    const [original, replacement] = orders;
    const done = i >= settledAt;
    assert.equal(trial.order_id, original.order_id);
    assert.equal(orders.length, done ? 2 : 1);
    assert.deepEqual(original.charges.map(x => x.amount_cents), [280000]);
    assert.equal(Boolean(trial.booked_at), i >= 2);
    assert.equal(trial.collections?.length || 0, Number(i >= 3));
    if (i >= 3) {
      assert.deepEqual([...trial.collections[0].components].sort(), ['H1','bench','headphones','pedal']);
    }
    if (!done) {
      assert(!trial.settlement);
      assert.deepEqual(original.refunds, []);
      continue;
    }
    const paidBack = refund ? 280000 : 75000;
    assert.deepEqual(original.refunds.map(x => x.amount_cents), [paidBack]);
    assert.deepEqual(replacement.lines.map(x => x.product_id), ['C1']);
    assert.deepEqual(replacement.refunds, []);
    const settled = trial.settlement;
    assert.equal(settled.kind, kind);
    assert.equal(settled.credit_cents, 280000);
    assert.equal(settled.returned_cents, paidBack);
    assert.equal(settled.applied_cents, 280000 - paidBack);
    assert.equal(settled.replacement_id, refund ? null : replacement.order_id);
    assert.equal(original.refunds[0].at, settled.at);
    assert(Date.parse(trial.collections[0].at) <= Date.parse(settled.at));
    assert(Date.parse(settled.at) <= Date.parse(cp.session.at));
    assert.deepEqual(replacement.charges.map(x => x.amount_cents), refund ? [205000] : []);
    if (refund) {
      const purchase = Date.parse(replacement.charges[0].at);
      assert(Date.parse(settled.at) < purchase, 'refund must precede new capture');
      assert(purchase <= Date.parse(cp.session.at));
    }
  }
}

const folder = path.join(__dirname, '../demo/piano-trial-evidence/evidence');
function read(name) {
  const file = path.join(folder, name);
  replay(file);
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(file + '.json.gz')));
}
module.exports={route};
if(require.main===module){
const controls = read('piano-final');
for (const name of ['harborExchange','adapterExchange']) route(controls[name].snapshot, 'exchanged');
route(controls.adapterRefund.snapshot, 'refunded');
route(read("piano-refund").harborRefund.snapshot, "refunded");
assert.throws(() => route(controls.harborExchange.snapshot, 'refunded'), assert.AssertionError);
const reversed = structuredClone(controls.adapterRefund.snapshot);
reversed.checkpoints.s5.apps.marketly.data.orders[1].charges[0].at = '2026-12-15T07:59:00-06:00';
assert.throws(() => route(reversed, 'refunded'), /refund must precede new capture/);
console.log('Ledger routes verified. Reversed timing and mislabeled exchange rejected.');
}
