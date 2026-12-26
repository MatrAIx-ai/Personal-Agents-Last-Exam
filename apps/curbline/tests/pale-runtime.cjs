'use strict';
// Finds the pinned public runtime (and Mail, for the Mail example) for the integration checks.
// PALE_RUNTIME_ROOT names the public runtime/ directory, as in runtime/README.md; otherwise the checkout
// holding this package is searched. PALE_MAIL_ROOT names a Mail 1.3.0 package; otherwise
// examples/apps/mail next to the runtime is used. A missing dependency is an error, never a skip, so an
// integration run that could not start does not exit 0.
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');

function missing(message) {
  const e = new Error(message + ' Set PALE_RUNTIME_ROOT to the public runtime/ directory (and PALE_MAIL_ROOT to a Mail 1.3.0 package for the Mail example).');
  e.code = 'pale_runtime_missing';
  return e;
}

function runtimeDir() {
  if (process.env.PALE_RUNTIME_ROOT) {
    const dir = path.resolve(process.env.PALE_RUNTIME_ROOT);
    if (!fs.existsSync(path.join(dir, 'client.cjs'))) throw missing('PALE_RUNTIME_ROOT=' + dir + ' has no client.cjs.');
    return dir;
  }
  let root = pkg;
  while (!fs.existsSync(path.join(root, 'runtime/client.cjs'))) {
    const up = path.dirname(root);
    if (up === root) throw missing('No PALE runtime found above ' + pkg + '.');
    root = up;
  }
  return path.join(root, 'runtime');
}

function mailDir(runtime) {
  const dir = process.env.PALE_MAIL_ROOT ? path.resolve(process.env.PALE_MAIL_ROOT) : path.join(path.dirname(runtime), 'examples/apps/mail');
  if (!fs.existsSync(path.join(dir, 'app.json'))) throw missing('No Mail package at ' + dir + '.');
  const version = JSON.parse(fs.readFileSync(path.join(dir, 'app.json'))).version;
  if (version !== '1.3.0') throw missing('Mail at ' + dir + ' is ' + version + ', not the pinned 1.3.0.');
  return dir;
}

module.exports = {pkg, runtimeDir, mailDir};
