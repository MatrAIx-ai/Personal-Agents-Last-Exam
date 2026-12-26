'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { treeDigest } = require('./digest.cjs');
const { digestTree } = require('../../../../runtime/verify.cjs');

test('the tree digest walks files in the same order as the public verifier, so the package digest matches it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plateway-digest-test-'));
  try {
    for (const [rel, text] of [['x/a.txt', 'one'], ['x-y/b.txt', 'two'], ['x.txt', 'three'], ['X/c.txt', 'four']]) {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
      fs.writeFileSync(path.join(dir, rel), text);
    }
    assert.equal(treeDigest(dir).sha256, digestTree(dir));
    assert.equal(treeDigest(dir).files, 4);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
