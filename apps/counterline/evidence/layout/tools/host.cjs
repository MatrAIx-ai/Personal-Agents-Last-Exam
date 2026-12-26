'use strict';
// Starts Counterline on the shared Web Host as tests/evidence.capture.cjs sequence 8 does:
// run evidence-counterline, seed fixtures/minimal.json with fixtures/binding.json at T0 2026-12-02T09:00:00-05:00.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const root = process.argv[2], pkg = path.join(root, 'apps/counterline'), stateDir = process.argv[3];
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
(async () => {
  fs.mkdirSync(stateDir, {recursive: true});
  const host = await start({app: 'counterline', registry: path.join(pkg, 'registry.json'), stateDir, run: 'evidence-counterline'});
  const infra = new Client('counterline', 'infra', host.run, stateDir, 'counterline-layout-inspector', {registry: host.registry}); await infra.initialize();
  const s = await infra.call('env.snapshot');
  const r = await infra.call('env.load_seed', {expected_version: s.version, request_id: 'load-8-reference-views',
    data: require(path.join(pkg, 'fixtures/minimal.json')), binding: require(path.join(pkg, 'fixtures/binding.json')), virtual_now: '2026-12-02T09:00:00-05:00'});
  if (r.status !== 'ready') throw Error(JSON.stringify(r));
  console.log('ACCESS ' + host.accessUrl);
  for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => host.close().then(() => process.exit(0)));
})().catch(e => { console.error(e); process.exit(1); });
