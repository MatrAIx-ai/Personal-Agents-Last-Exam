'use strict';
// Starts the Gustline web pages on the shared Web Host for the layout measurement (and for looking at them):
//   node apps/gustline/evidence/layout/serve.cjs [--events apps/gustline/evidence/layout/events.json] [--port 4318]
// It copies the App to a temporary package, starts a fresh run from the minimal fixture (profile sandbox), applies
// the given Infra events in order through env.apply_event, and prints the access URL. Ctrl-C stops it.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const pkg = path.resolve(__dirname, '../..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) root = path.dirname(root);
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gustline-layout-'));
  fs.cpSync(pkg, path.join(dir, 'pkg/gustline'), {recursive: true, filter: src => !src.includes(path.join('gustline', 'evidence'))});
  const registry = path.join(dir, 'pkg/registry.json');
  fs.writeFileSync(registry, JSON.stringify({schema_version: 1, apps: [{app_id: 'gustline', version: '1.0.0', path: 'gustline'}], initial_time: require('../../registry.json').initial_time}));
  const host = await start({app: 'gustline', registry, stateDir: path.join(dir, 'state'), run: 'layout-gustline', profile: 'sandbox', port: Number(arg('--port', 0))});
  const events = arg('--events') ? JSON.parse(fs.readFileSync(path.resolve(arg('--events')))) : [];
  if (events.length) {
    const infra = new Client('gustline', 'infra', host.run, path.join(dir, 'state'), 'layout-events', {registry});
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
