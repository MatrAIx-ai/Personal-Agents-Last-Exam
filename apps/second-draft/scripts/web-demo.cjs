#!/usr/bin/env node
'use strict';
// Starts Second Draft's business page on the public Web Host with a fixture loaded, to try the workflows by hand.
//
//   node apps/second-draft/scripts/web-demo.cjs [priya|marcus|minimal] [--port PORT]
//
// Run from the PALE checkout (Node 18+, no npm install). The script copies this package into a disposable registry,
// loads the chosen full fixture through Infra at Monday 2027-03-08 09:00 New York time (minimal: the package's minimal
// seed), starts runtime/web/server.cjs on that run and prints the access link. It prints the run, registry and state
// directory, so a scenario event or a clock move can be applied through the Infra MCP interface while it runs; the
// page itself has no management controls. Ctrl+C stops the Host and deletes the disposable run.
const fs = require('node:fs'), path = require('node:path');

const APP = path.resolve(__dirname, '..');
function checkoutRoot() {
  for (let dir = APP; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) return dir;
    if (path.dirname(dir) === dir) throw Error('Run inside the public PALE checkout.');
  }
}
const ROOT = process.env.PALE_RUNTIME ? path.resolve(process.env.PALE_RUNTIME) : checkoutRoot();
if (!fs.readFileSync(path.join(ROOT, 'runtime/web/server.cjs'), 'utf8').includes('web.style')) {
  throw Error('This host predates App styles. Set PALE_RUNTIME to the PALE checkout at a5d737b or newer.');
}
const {prepare} = require(path.join(ROOT, 'runtime/prepare.cjs'));
const {start} = require(path.join(ROOT, 'runtime/web/server.cjs'));
const {Client} = require(path.join(ROOT, 'runtime/client.cjs'));

const NOW = '2027-03-08T09:00:00-05:00';
const args = process.argv.slice(2), portAt = args.indexOf('--port');
const who = args.find((a, i) => !a.startsWith('--') && (portAt < 0 || i !== portAt + 1)) || 'priya';
const port = portAt >= 0 ? Number(args[portAt + 1]) : 0;
if (!['priya', 'marcus', 'minimal'].includes(who) || !Number.isInteger(port) || port < 0) {
  console.error('Usage: node apps/second-draft/scripts/web-demo.cjs [priya|marcus|minimal] [--port PORT]');
  process.exit(2);
}

(async () => {
  const p = prepare(APP), stateDir = path.join(p.root, 'state'), run = 'web-' + who;
  let host;
  try {
    const infra = new Client(p.app, 'infra', run, stateDir, 'second-draft-web-demo', {registry: p.registry, initialProfile: 'sandbox'});
    await infra.initialize();
    try {
      if (who !== 'minimal') {
        const dir = path.join(APP, 'fixtures/students', who), read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        const loaded = await infra.call('env.load_seed', {expected_version: (await infra.call('env.snapshot')).version, request_id: 'web-demo-' + who,
          data: read('seed.json'), binding: read('binding.json'), bundle: {dataset: read('dataset.json'), catalog: read('catalog.json'), blobs: {}}, virtual_now: NOW});
        if (loaded.status !== 'ready') throw Error(`Loading ${who} failed: ${loaded.status} ${loaded.message || ''}`);
      }
    } finally { await infra.close(); }
    host = await start({app: p.app, registry: p.registry, stateDir, run, port});
  } catch (e) { p.cleanup(); throw e; }
  console.log('Open ' + host.accessUrl);
  console.log(`Second Draft business page for ${who}; run ${run}; registry ${p.registry}; state ${stateDir}.`);
  console.log('Management (events, clock, snapshots) stays on the Infra MCP interface. Ctrl+C stops the Host and deletes this run.');
  const stop = () => host.close().then(() => { p.cleanup(); process.exit(0); });
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
})().catch(e => { console.error(e); process.exitCode = 1; });
