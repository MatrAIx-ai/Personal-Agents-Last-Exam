#!/usr/bin/env node
'use strict';
// The code hash of the Tallyhorn package: the SHA-256 that runtime/verify.cjs's digestTree computes over the package
// (each file's path relative to the package, a NUL byte, then its bytes, walking folders in name order), with the
// top-level evidence/ folder left out. A report inside evidence/ cannot state the hash of the package that contains
// it, so the browser test and the load check name this hash (code_sha256) and the commit of the code they ran; the
// full package hash, evidence included, is recorded only outside the package (docs/validation/tallyhorn/).
// Usage: node apps/tallyhorn/dev/code-hash.cjs   (prints the code hash of this package)
const crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path');

// digestTree's walk, with the given package-relative paths left out (none: the same hash as digestTree).
function digest(root, {skip = []} = {}) {
  const hash = crypto.createHash('sha256');
  function walk(dir) {
    for (const e of fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(dir, e.name), rel = path.relative(root, p).split(path.sep).join('/');
      if (skip.includes(rel)) continue;
      if (e.isSymbolicLink()) throw Error('App verification does not accept symbolic links');
      if (e.isDirectory()) walk(p);
      else { hash.update(rel); hash.update('\0'); hash.update(fs.readFileSync(p)); }
    }
  }
  walk(root);
  return hash.digest('hex');
}
const EVIDENCE = 'evidence';
const codeDigest = root => digest(root, {skip: [EVIDENCE]});

module.exports = {digest, codeDigest, EVIDENCE};
if (require.main === module) console.log(codeDigest(path.resolve(__dirname, '..')));
