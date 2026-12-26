#!/usr/bin/env node
'use strict';
// The code hash of the Kinodex package: SHA-256 by the same algorithm as runtime/verify.cjs's digestTree (every file in
// name order, its path relative to the package, a NUL byte, then its bytes), over apps/kinodex/ with the top-level
// evidence/ folder left out. The browser report and the load check, which are written into evidence/, name this hash:
// a file inside the package cannot name the hash of the package that holds it. The package hash (the verifier's, with
// evidence/ included) is recorded outside the package, in docs/validation/kinodex/.
// Usage: node apps/kinodex/dev/code-hash.cjs [package folder]   prints the code hash
//        node apps/kinodex/dev/code-hash.cjs --with-evidence      prints the full package hash, as the verifier computes it
const crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path');

function digest(root, {skipEvidence = true} = {}) {
  const hash = crypto.createHash('sha256');
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(dir, e.name);
      if (skipEvidence && dir === root && e.name === 'evidence' && e.isDirectory()) continue;
      if (e.isSymbolicLink()) throw Error('App verification does not accept symbolic links');
      if (e.isDirectory()) walk(p);
      else { hash.update(path.relative(root, p).split(path.sep).join('/')); hash.update('\0'); hash.update(fs.readFileSync(p)); }
    }
  })(root);
  return hash.digest('hex');
}
const codeDigest = root => digest(fs.realpathSync(root));
module.exports = {codeDigest, digest};

if (require.main === module) {
  const args = process.argv.slice(2), full = args.includes('--with-evidence'), dir = args.find(a => !a.startsWith('--')) || path.resolve(__dirname, '..');
  console.log(digest(fs.realpathSync(dir), {skipEvidence: !full}));
}
