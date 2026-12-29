#!/usr/bin/env node
'use strict';
// Refreshes the package manifest: the content snapshots of the adapter, runtime and Apps that the
// shared builder verifies, and the SHA-256 of every package file.
//   node lifepacks/corbridge-phd/authoring/lock.cjs
// Run it only after reviewing the changes it locks in.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const REPO = path.resolve(PACKAGE, '../..');
const {SOURCE_ROOTS, sourceHash, packageHashes} = require(path.join(REPO, 'scripts/lifepack/integrity.cjs'));
const manifestFile = path.join(PACKAGE, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
const revision = execFileSync('git', ['-C', REPO, 'rev-parse', 'HEAD'], {encoding: 'utf8'}).trim();
const dirty = execFileSync('git', ['-C', REPO, 'status', '--porcelain', '--', 'scripts/lifepack', 'runtime', 'apps', 'examples/apps', 'apps.registry.json'], {encoding: 'utf8'}).trim();
for (const [id, roots] of Object.entries(SOURCE_ROOTS)) {
  const dependency = manifest.dependencies.find(d => d.id === id);
  if (!dependency) throw new Error(`manifest.json has no dependency ${id}`);
  dependency.revision = revision;
  dependency.source = `https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/${revision}`;
  dependency.content_snapshot = {algorithm: 'sha256', roots, sha256: sourceHash(REPO, roots)};
}
manifest.files = packageHashes(PACKAGE);
// A synced disk (iCloud Drive, Dropbox) can leave conflict copies such as "seed 2.json". They are not
// part of the package and must never be locked in.
const copies = Object.keys(manifest.files).filter(file => / \d+(\.[^./]+)?$/.test(file));
if (copies.length) throw new Error(`These look like sync conflict copies; remove them and run again:\n  ${copies.join('\n  ')}`);
const text = JSON.stringify(manifest, null, 2) + '\n';
if (fs.readFileSync(manifestFile, 'utf8') !== text) fs.writeFileSync(manifestFile, text);
console.log(`locked ${Object.keys(manifest.files).length} files at ${revision.slice(0, 7)}${dirty ? ' plus uncommitted changes (the snapshot hashes cover them)' : ''}`);
