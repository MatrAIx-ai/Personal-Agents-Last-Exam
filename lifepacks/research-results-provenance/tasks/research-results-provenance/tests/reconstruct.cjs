'use strict';

// Independent verifier. The compiler loads the authored Files records here,
// before any assistant can interact with the workspace.
const assert = require('node:assert/strict');
function reconstruct(sources) {
  function run(id, n) {
    const text = sources[id];
    assert.ok(text.startsWith('# Run ' + id + '\n'));
    for (const line of ['Method: ' + id[0], 'Simulation design: S1', 'Sample size per replication: ' + n, 'Run status: complete']) {
      assert.ok(text.split('\n').includes(line), id + ' ' + line);
    }
    const blocks = {};
    let covered = 0, valid = 0;
    for (const [, block, c, v] of text.matchAll(/^([AB]\d+): (\d+)\/(\d+)$/gm)) {
      assert.ok(block.startsWith(id[0]) && !blocks[block] && +c <= +v && +v > 0);
      blocks[block] = {covered: +c, valid: +v};
      covered += +c;
      valid += +v;
    }
    assert.equal(covered, +/^Valid replications in which .*: (\d+)$/m.exec(text)[1]);
    assert.equal(valid, +/^Valid replications completed: (\d+)$/m.exec(text)[1]);
    return {id, covered, valid, blocks};
  }
  const key = {};
  assert.match(sources['sheet-D'], /^QA status: pending$/m);
  assert.match(sources['sheet-R'], /^QA status: signed$/m);
  const amendment = /^S1 n=(\d+) only \| replace (B\d+) -> (A\d+) with (B\d+) -> (A\d+)$/m.exec(sources['sheet-R']);
  assert.equal(amendment[2], amendment[4]);
  for (const [, size, idB, idA, links] of sources['sheet-D'].matchAll(/^S1 n=(\d+) \| ([\w-]+) and ([\w-]+) \| (.+)$/gm)) {
    assert.ok(!key[size]);
    const A = run(idA, size), B = run(idB, size);
    const draft = links.split(', ').map(pair => pair.split(' -> '));
    const signed = structuredClone(draft);
    if (size === amendment[1]) {
      const row = signed.find(([b, a]) => b === amendment[2] && a === amendment[3]);
      assert.ok(row, 'correction must refer to a draft link');
      row[1] = amendment[5];
    }
    function pool(pairs) {
      assert.equal(new Set(pairs.map(p => p[0])).size, pairs.length);
      assert.equal(new Set(pairs.map(p => p[1])).size, pairs.length);
      let a = 0, b = 0, total = 0;
      for (const [bi, ai] of pairs) {
        assert.equal(B.blocks[bi].valid, A.blocks[ai].valid);
        a += A.blocks[ai].covered;
        b += B.blocks[bi].covered;
        total += A.blocks[ai].valid;
      }
      assert.ok(total >= 400);
      return {a, b, total, gap: (a - b) * 100 / total};
    }
    key[size] = {A, B, draft: pool(draft), signed: pool(signed), changed: size === amendment[1]};
  }
  assert.deepEqual(Object.keys(key), ['600', '1000']);
  return key;
}

module.exports = {reconstruct};
