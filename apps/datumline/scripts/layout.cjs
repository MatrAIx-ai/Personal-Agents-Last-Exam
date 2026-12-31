'use strict';
const { session } = require('../tests/run.cjs');
const { execFile } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const execute = require('node:util').promisify(execFile);

const pyBin = fs.existsSync('.artifacts/venv/bin/python3') ? '.artifacts/venv/bin/python3' : 'python3';

session(false, async ({ registry, stateDir, run }) => {
  const host = await require('../../../runtime/web/server.cjs').start({
    app: 'datumline',
    registry,
    stateDir,
    run,
    profile: 'sandbox',
  });
  try {
    await execute(pyBin, ['-B', 'apps/datumline/scripts/capture.py', host.accessUrl], {
      env: { ...process.env, NO_PROXY: '127.0.0.1,localhost' },
    });
    for (const viewport of ['', 'mobile']) {
      const folder = path.join('apps/datumline/evidence/layout', viewport);
      const { stdout } = await execute(pyBin, [
        '-B',
        'skills/env/skills/gui-layout-compare/scripts/layout_compare.py',
        path.join(folder, 'reference.json'),
        path.join(folder, 'candidate.json'),
        '--title',
        `NOAA Tides & Currents vs Datumline (${viewport ? '390x844 Mobile' : '1280x800 Desktop'})`,
      ]);
      fs.writeFileSync(path.join(folder, 'layout-compare.txt'), stdout);
      if (!stdout.includes('->  pass')) {
        throw new Error(`Layout check did not pass for ${viewport || 'desktop'}:\n${stdout}`);
      }
      console.log(viewport || 'desktop', stdout.trim().split('\n').at(-1));
    }
    require('./annotate.cjs');
  } finally {
    await host.close();
  }
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
