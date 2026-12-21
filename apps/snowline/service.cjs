#!/usr/bin/env node
'use strict';
const fs = require('node:fs'), path = require('node:path');
let root = __dirname, runtime = process.env.PALE_RUNTIME_ROOT;
if (!runtime) {
  while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) {
    const p = path.dirname(root);
    if (p === root) throw Error('Run in PALE checkout or set PALE_RUNTIME_ROOT.');
    root = p;
  }
  runtime = path.join(root, 'runtime');
}
require(path.join(path.resolve(runtime), 'launch.cjs')).main({ appDirectory: __dirname, fixedApp: 'snowline' });
