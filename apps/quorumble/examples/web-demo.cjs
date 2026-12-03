'use strict';
// Serves the Quorumble pages on the public Web Host for a hands-on look.
// Default: the evaluation dataset (data/default-seed.json, clock 2026-11-30T08:30:00-06:00), read from disk through a temporary
// registry copy whose fixtures.seed names it (lib.registryCopy), because env.load_seed over MCP is limited to 2 MiB per request.
// Until scripts/generate-dataset.cjs has written that file, the default falls back to the smoke fixture and says so.
// --seed minimal: the smoke fixture (fixtures/minimal.json at fixtures/clock.json, 2026-11-18T09:00:00-08:00).
//   node apps/quorumble/examples/web-demo.cjs [--seed default|minimal] [--port N]
const fs = require('node:fs'), path = require('node:path');
const {root, pkgDir, APP, registryCopy} = require('./lib.cjs');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));

const args = process.argv.slice(2), opt = k => {const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined;};
const asked = opt('--seed') || 'default', port = Number(opt('--port') || 0);
if (!['default', 'minimal'].includes(asked) || !Number.isInteger(port) || port < 0) {
  console.error('Usage: node examples/web-demo.cjs [--seed default|minimal] [--port N]');
  process.exit(64);
}
const seedKind = asked === 'default' && !fs.existsSync(path.join(pkgDir, 'data/default-seed.json')) ? 'minimal' : asked;
if (seedKind !== asked) console.log('data/default-seed.json does not exist yet (npm run dataset writes it): serving the smoke fixture instead.');

const {tmp, registry, initial_time, cleanup} = registryCopy('pale-quorumble-web-', seedKind);

start({app:APP, registry, run:'web-' + seedKind, stateDir:path.join(tmp, '.state'), profile:'sandbox', port})
  .then(host => {
    console.log('Quorumble (' + (seedKind === 'default' ? 'evaluation dataset' : 'smoke fixture') + '), clock ' + initial_time);
    console.log('Open ' + host.accessUrl);
    console.log('Writes stay in a temporary copy; Ctrl-C stops the Host and deletes it.');
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().finally(() => {cleanup(); process.exit(0);}));
  })
  .catch(e => {cleanup(); console.error(e.message); process.exit(1);});
