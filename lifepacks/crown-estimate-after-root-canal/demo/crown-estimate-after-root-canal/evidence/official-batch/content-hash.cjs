#!/usr/bin/env node
'use strict';
// Content hashes for the freeze: SHA-256 over the sorted lines "relative path NUL file SHA-256 LF".
//   node content-hash.cjs package PACKAGE_DIR   every file except manifest.json and this folder, which hold or depend on the hash
//   node content-hash.cjs task PACKAGE_DIR      the files under tasks/
//   node content-hash.cjs build BUILD_DIR       every file, without the values that change with each build:
//     lifepack-build.json   without the recorded package manifest hash and checkout revision
//     .pale-step.json       without its random nonce
//     private/steps/        file names without the hash that depends on that nonce (the files are empty)
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const sha = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
const walk = (root, dir = '') => fs.readdirSync(path.join(root, dir), {withFileTypes: true})
  .flatMap((e) => e.isDirectory() ? walk(root, path.join(dir, e.name)) : [path.join(dir, e.name)]);
const FREEZE = 'demo/crown-estimate-after-root-canal/evidence/official-batch/';

function entry(kind, root, file) {
  const bytes = fs.readFileSync(path.join(root, file));
  if (kind !== 'build') return [file, sha(bytes)];
  if (file === 'lifepack-build.json') {
    const record = JSON.parse(bytes);
    delete record.integrity.manifest_sha256;
    delete record.checkout_revision;
    return [file, sha(JSON.stringify(record))];
  }
  if (path.basename(file) === '.pale-step.json') {
    const record = JSON.parse(bytes);
    delete record.nonce;
    return [file, sha(JSON.stringify(record))];
  }
  return [file.replace(/(private\/steps\/\d+)-[0-9a-f]{64}$/, '$1'), sha(bytes)];
}

function contentHash(kind, dir) {
  const root = kind === 'task' ? path.join(dir, 'tasks') : dir;
  const files = walk(root).filter((f) => kind !== 'package' || (f !== 'manifest.json' && !f.startsWith(FREEZE)));
  const lines = files.map((f) => entry(kind, root, f)).sort(([a], [b]) => a < b ? -1 : 1).map(([f, h]) => `${f}\0${h}\n`);
  return {content_sha256: sha(lines.join('')), files: files.length};
}

module.exports = {contentHash};
if (require.main === module) {
  const [kind, dir] = process.argv.slice(2);
  if (!['package', 'task', 'build'].includes(kind) || !dir) { console.error('Usage: content-hash.cjs package|task|build DIR'); process.exit(2); }
  console.log(JSON.stringify(contentHash(kind, path.resolve(dir))));
}
