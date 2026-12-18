// Run from the repository root, using the evaluation fixture and the public business Host.
const { session } = require('../tests/run.cjs');
const { execFile } = require('node:child_process');
const path = require('node:path'),
  fs = require('node:fs');
const execute = require('node:util').promisify(execFile);
session(false, async ({ registry, stateDir, run }) => {
  const host = await require('../../../runtime/web/server.cjs').start({
    app: 'datumline',
    registry,
    stateDir,
    run,
    profile: 'sandbox',
  });
  try {
    await execute('python3', ['-B', 'apps/datumline/scripts/capture.py', host.accessUrl]).catch((e) => {
      throw Error(e.stderr || 'Check the Playwright installation');
    });
    for (const viewport of ['', 'mobile']) {
      const folder = path.join('apps/datumline/evidence/layout', viewport);
      const { stdout } = await execute('python3', [
        '-B',
        'skills/env/skills/gui-layout-compare/scripts/layout_compare.py',
        path.join(folder, 'reference.json'),
        path.join(folder, 'candidate.json'),
      ]);
      fs.writeFileSync(path.join(folder, 'layout-compare.txt'), stdout);
      const lines = stdout.split('\n').filter((l) => l.includes('on neither page'));
      if (
        !stdout.includes('->  pass') ||
        lines.length !== 5 ||
        lines.some((l) => l.split(': ').at(-1).split(', ').length > 5)
      )
        throw Error(stdout);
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
