#!/usr/bin/env node
'use strict';
// Writes the dependency locks of manifest.json from a PALE checkout: its commits and the content hashes the builder checks.
//   node authoring/lock.cjs <pale-checkout> [manifest.json]
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const repo = path.resolve(process.argv[2]);
const file = path.resolve(process.argv[3] || path.join(__dirname, '../manifest.json'));
const { SOURCE_ROOTS, sourceHash } = require(path.join(repo, 'scripts/lifepack/integrity.cjs'));
const { ADAPTER_VERSION } = { ADAPTER_VERSION: (fs.readFileSync(path.join(repo, 'scripts/lifepack/to-harbor.cjs'), 'utf8').match(/version: '(\d+\.\d+\.\d+)'/) || [])[1] };
if (!ADAPTER_VERSION) throw new Error('adapter version not found');
const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
for (const [id, roots] of Object.entries(SOURCE_ROOTS)) {
  if (execFileSync('git', ['-C', repo, 'status', '--porcelain', '--', ...roots], { encoding: 'utf8' }).trim()) throw new Error(`${id}: commit the checkout's changes first`);
  const dependency = manifest.dependencies.find((d) => d.id === id);
  const before = dependency.revision;
  dependency.revision = execFileSync('git', ['-C', repo, 'log', '-1', '--format=%H', '--', ...roots], { encoding: 'utf8' }).trim();
  if (before) dependency.source = dependency.source.replaceAll(before, dependency.revision);
  dependency.content_snapshot = { algorithm: 'sha256', roots, sha256: sourceHash(repo, roots) };
  if (id === 'lifepack-harbor-steps') dependency.version = ADAPTER_VERSION;
}
fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n');
console.log(`locked ${Object.keys(SOURCE_ROOTS).join(', ')}`);
