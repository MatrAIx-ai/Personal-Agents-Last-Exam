'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const pkg = path.resolve(__dirname, '..');
const root = path.join(pkg, '.deps/pale-pr86');
const manifest = require(path.join(pkg, 'manifest.json'));
const app = manifest.dependencies.find(d => d.id === 'brightwire-home');
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
assert.equal(fs.realpathSync(git('rev-parse', '--show-toplevel')), fs.realpathSync(root));
assert.equal(git('rev-parse', 'HEAD'), app.revision);
assert.equal(git('rev-parse', '--abbrev-ref', 'HEAD'), 'HEAD');
assert.equal(require(path.join(root, 'apps/brightwire-home/app.json')).version, app.version);
const { verifyDependencies } = require(path.join(pkg, '../../scripts/lifepack/integrity.cjs'));
for (const [id, lock] of Object.entries(verifyDependencies(root, manifest))) {
  assert.equal(lock.revision, app.revision);
  console.log(id, lock.content_snapshot.sha256);
}
