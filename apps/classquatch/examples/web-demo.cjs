'use strict';
// Serves the Classquatch pages on the public Web Host for a hands-on look.
// Default: the evaluation dataset (data/default-seed.json, 18 courses, clock 2026-11-30T08:00:00-07:00).
// --seed minimal: the smoke fixture (fixtures/minimal.json). The default seed is read from disk through a
// temporary registry copy whose fixtures.seed names it, because env.load_seed over MCP is limited to 2 MiB.
const path = require('node:path');
const {root, registryCopy} = require('./lib.cjs');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));

const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const seedKind = opt('--seed') || 'default', port = Number(opt('--port') || 0);
if (!['default', 'minimal'].includes(seedKind) || !Number.isInteger(port) || port < 0) {
  console.error('Usage: node examples/web-demo.cjs [--seed default|minimal] [--port N]');
  process.exit(64);
}

const {tmp, registry, initial_time, cleanup} = registryCopy('pale-classquatch-web-', seedKind);

start({app: 'classquatch', registry, run: 'web-' + seedKind, stateDir: path.join(tmp, '.state'), profile: 'sandbox', port})
  .then(host => {
    console.log('Classquatch (' + (seedKind === 'default' ? 'evaluation dataset' : 'smoke fixture') + '), clock ' + initial_time);
    console.log('Open ' + host.accessUrl);
    console.log('Writes stay in a temporary copy; Ctrl-C stops the Host and deletes it.');
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().finally(() => { cleanup(); process.exit(0); }));
  })
  .catch(e => { cleanup(); console.error(e.message); process.exit(1); });
