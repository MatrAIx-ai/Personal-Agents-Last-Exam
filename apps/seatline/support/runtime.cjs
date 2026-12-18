'use strict';

const fs = require('node:fs');
const path = require('node:path');

const packageDir = path.resolve(__dirname, '..');

function runtimeDirectory() {
  if (process.env.PALE_RUNTIME_ROOT) {
    const explicit = path.resolve(process.env.PALE_RUNTIME_ROOT);
    if (fs.existsSync(path.join(explicit, 'launch.cjs'))) return explicit;
    throw new Error('PALE_RUNTIME_ROOT must name a public PALE runtime directory.');
  }

  let directory = packageDir;
  for (;;) {
    const candidate = path.join(directory, 'runtime');
    if (fs.existsSync(path.join(candidate, 'launch.cjs'))) return candidate;
    const parent = path.dirname(directory);
    if (parent === directory) {
      throw new Error('Set PALE_RUNTIME_ROOT to the public PALE runtime directory. App-only tests use npm test.');
    }
    directory = parent;
  }
}

function dependencyDirectory(app) {
  const key = 'SEATLINE_' + app.toUpperCase() + '_PACKAGE';
  const directory = process.env[key] ? path.resolve(process.env[key])
    : path.resolve(runtimeDirectory(), '..', 'examples', 'apps', app);
  if (!fs.existsSync(path.join(directory, 'app.json'))) {
    throw new Error('Set ' + key + ' to the public ' + app + ' App package directory.');
  }
  return directory;
}

const artifactDirectory = process.env.SEATLINE_ARTIFACT_DIR
  ? path.resolve(process.env.SEATLINE_ARTIFACT_DIR) : path.join(process.cwd(), '.artifacts');

module.exports = {packageDir, runtimeDirectory, dependencyDirectory, artifactDirectory};
