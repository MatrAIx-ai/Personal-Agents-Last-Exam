'use strict';
// Finds the public PALE runtime for the integration and browser checks: PALE_RUNTIME_ROOT (its runtime
// directory, as for service.cjs), else the enclosing checkout. A missing runtime fails; it is never a skip.
const fs = require('node:fs'), path = require('node:path');

function fail(message) {
  console.error('FAIL: ' + message);
  process.exit(1);
}

function runtimeRoot(marker = 'runtime/client.cjs') {
  let root;
  if (process.env.PALE_RUNTIME_ROOT) root = path.dirname(path.resolve(process.env.PALE_RUNTIME_ROOT));
  else {
    root = path.resolve(__dirname, '..');
    while (!fs.existsSync(path.join(root, marker))) {
      const up = path.dirname(root);
      if (up === root) fail('no PALE runtime. Run inside the PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
      root = up;
    }
  }
  if (!fs.existsSync(path.join(root, marker))) fail(`PALE_RUNTIME_ROOT has no ${marker.replace(/^runtime\//, '')}.`);
  return root;
}

module.exports = {runtimeRoot, fail};
