'use strict';
// Starts the Hopline web page on the shared Web Host for the layout measurement (and for looking at the pages):
//   node apps/hopline/evidence/layout/serve.cjs [--events apps/hopline/evidence/layout/disruption.json] [--port 4317]
// It copies the App to a temporary package, starts a fresh run from the smoke fixture (profile sandbox), applies
// the given Infra events in order through env.apply_event, and prints the access URL. Ctrl-C stops it.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const pkg = path.resolve(__dirname, '../..');
const {runtimeRoot} = require('../../tests/runtime-root.cjs'), root = runtimeRoot('runtime/web/server.cjs');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hopline-layout-'));
  fs.cpSync(pkg, path.join(dir, 'pkg/hopline'), {recursive: true, filter: src => !src.includes(path.join('hopline', 'evidence'))});
  const registry = path.join(dir, 'pkg/registry.json');
  fs.writeFileSync(registry, JSON.stringify({schema_version: 1, apps: [{app_id: 'hopline', version: '1.0.0', path: 'hopline'}], initial_time: require('../../fixtures/clock.json').initial_time}));
  const host = await start({app: 'hopline', registry, stateDir: path.join(dir, 'state'), run: 'layout-hopline', profile: 'sandbox', port: Number(arg('--port', 0))});
  const events = arg('--events') ? JSON.parse(fs.readFileSync(path.resolve(arg('--events')))) : [];
  if (events.length) {
    const infra = new Client('hopline', 'infra', host.run, path.join(dir, 'state'), 'layout-events', {registry});
    await infra.initialize();
    for (const event of events) {
      const s = await infra.call('env.snapshot'), r = await infra.call('env.apply_event', {expected_version: s.version, event});
      if (r.status !== 'committed') throw new Error(`${event.event_id}: ${r.status} ${r.message || ''}`);
    }
    await infra.close();
  }
  console.log('Open ' + host.accessUrl);
  console.log(`Applied ${events.length} events. Ctrl-C stops the Host.`);
  const stop = () => host.close().then(() => { fs.rmSync(dir, {recursive: true, force: true}); process.exit(0); });
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
})().catch(e => { console.error(e); process.exit(1); });
