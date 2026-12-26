#!/usr/bin/env node
'use strict';
// Starts the shared Web Host for this package with a disposable registry, the
// same way the public verifier assembles it. Prints the access link.
//   node apps/ladlebox/scripts/serve-web.cjs [--run NAME] [--state-dir DIR] [--port N] [--profile sandbox|scenario]
const fs = require('node:fs'), path = require('node:path');
const appDir = path.resolve(__dirname, '..');
function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  let dir = appDir;
  while (!fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) {
    const parent = path.dirname(dir);
    if (parent === dir) throw Error('Run from the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    dir = parent;
  }
  return path.join(dir, 'runtime');
}
async function serve({run = 'ladlebox-web', stateDir, port = 0, profile = 'sandbox'} = {}) {
  const runtime = runtimeRoot();
  const {prepare} = require(path.join(runtime, 'prepare.cjs'));
  const {start} = require(path.join(runtime, 'web/server.cjs'));
  const prepared = prepare(appDir);
  const host = await start({app: 'ladlebox', registry: prepared.registry, run, profile, port,
    stateDir: path.resolve(stateDir || path.join(path.dirname(runtime), '.state', 'ladlebox-web'))});
  return {...host, close: async () => { await host.close(); prepared.cleanup(); }};
}
if (require.main === module) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) {
    const k = process.argv[i], v = process.argv[i + 1];
    if (!['--run', '--state-dir', '--port', '--profile'].includes(k) || !v) throw Error('Usage: serve-web.cjs [--run NAME] [--state-dir DIR] [--port N] [--profile sandbox|scenario]');
    args[k === '--state-dir' ? 'stateDir' : k.slice(2)] = k === '--port' ? Number(v) : v;
  }
  serve(args).then(host => {
    console.log('Open ' + host.accessUrl);
    for (const s of ['SIGINT', 'SIGTERM']) process.once(s, () => host.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e.message); process.exitCode = 1; });
}
module.exports = {serve, runtimeRoot};
