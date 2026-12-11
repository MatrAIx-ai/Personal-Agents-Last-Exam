'use strict';
// Where the package's examples and scripts find the public PALE runtime, as service.cjs does: PALE_RUNTIME_ROOT (the
// runtime/ directory) first, else the nearest directory above the package that holds runtime/launch.cjs. The checkout is
// the runtime's parent directory (the pinned Mail and Calendar Apps and their registries live there). Labels name a
// package file by its repository path (apps/mochadillo/...) wherever the package sits; a file outside it by its name.
const fs = require('node:fs'), path = require('node:path');

const PACKAGE = path.resolve(__dirname, '..');
function runtimeDir() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = PACKAGE; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) return path.join(dir, 'runtime');
    if (path.dirname(dir) === dir) throw new Error('Run this App in the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
  }
}
const runtime = (...parts) => path.join(runtimeDir(), ...parts);
const checkout = (...parts) => path.join(path.dirname(runtimeDir()), ...parts);
function label(file) {
  const rel = path.relative(PACKAGE, path.resolve(file));
  if (rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) return path.basename(file);
  return ['apps/mochadillo', ...rel.split(path.sep)].filter(Boolean).join('/');
}

module.exports = {PACKAGE, runtimeDir, runtime, checkout, label};
