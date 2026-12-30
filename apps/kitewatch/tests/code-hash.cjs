#!/usr/bin/env node
'use strict';
// The code hash of the package: SHA-256 by the verifier's own algorithm (runtime/verify.cjs, digestTree: every file's
// path relative to the package, a NUL byte and its bytes, in name order, folder by folder), over apps/kitewatch/ with the
// top-level evidence/ folder left out. A report inside evidence/ cannot name the hash of the package that contains it
// (adding the report changes that hash), so the browser test and the load check name this one, and the commit of the
// code they ran. The verifier's full package hash, evidence included, is recorded only outside the package
// (docs/validation/kitewatch/).
// Usage, from anywhere: node apps/kitewatch/tests/code-hash.cjs [--with-evidence]
//   --with-evidence leaves nothing out, which gives the verifier's package hash (a self-check of this algorithm).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

function codeDigest(root, {skip = ['evidence']} = {}) {
  const hash = crypto.createHash('sha256');
  const walk = dir => {
    for (const e of fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(dir, e.name);
      if (dir === root && skip.includes(e.name)) continue;
      if (e.isSymbolicLink()) throw Error('App verification does not accept symbolic links');
      if (e.isDirectory()) walk(p);
      else { hash.update(path.relative(root, p).split(path.sep).join('/')); hash.update('\0'); hash.update(fs.readFileSync(p)); }
    }
  };
  walk(root);
  return hash.digest('hex');
}

module.exports = {codeDigest};
if (require.main === module) {
  const root = fs.realpathSync(path.resolve(__dirname, '..'));
  console.log(codeDigest(root, process.argv.includes('--with-evidence') ? {skip: []} : undefined));
}
