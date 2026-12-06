'use strict';
const fs = require('node:fs');
const path = require('node:path');
const packages = require('./package-paths.cjs');
const {prepare} = require(path.join(packages.runtime, 'prepare.cjs'));

function localRegistry({router = false} = {}) {
  const prepared = prepare(packages.kinthread, [packages.messages, packages.mail]);
  try {
    for (const [app, pinned] of Object.entries({kinthread: '1.0.0', messages: '1.0.0', mail: '1.3.0'})) {
      if (prepared.model.get(app).manifest.version !== pinned) throw new Error('Expected ' + app + ' ' + pinned);
    }
    const routerService = path.join(prepared.root, 'runtime/messaging/service.cjs');
    // The public router resolves approved package and registry paths under its
    // own installation root. Give it a disposable installation beside the Apps.
    if (router) fs.cpSync(packages.runtime, path.join(prepared.root, 'runtime'), {recursive: true});
    return {...prepared, routerService};
  } catch (error) {
    prepared.cleanup();
    throw error;
  }
}

module.exports = {localRegistry};
