'use strict';
// Starts the Gustline web pages on the shared Web Host for the layout measurement (and for looking at them):
//   node apps/gustline/evidence/layout/serve.cjs [--pack smoke-week --until 2026-07-16T12:00:00-05:00] [--port 4318]
// It copies the App to a temporary package and starts a fresh run (profile sandbox). With --pack it loads that
// evaluation pack through env.load_seed and applies its real events up to --until, as a task would; without it the
// run holds the minimal fixture. It prints the access URL. Ctrl-C stops it.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const pkg = path.resolve(__dirname, '../..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) root = path.dirname(root);
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {loadPack} = require(path.join(pkg, 'scripts/pack-run.cjs'));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gustline-layout-'));
  fs.cpSync(pkg, path.join(dir, 'pkg/gustline'), {recursive: true, filter: src => !src.includes(path.join('gustline', 'evidence'))});
  const registry = path.join(dir, 'pkg/registry.json');
  fs.writeFileSync(registry, JSON.stringify({schema_version: 1, apps: [{app_id: 'gustline', version: '1.0.0', path: 'gustline'}], initial_time: require('../../registry.json').initial_time}));
  const host = await start({app: 'gustline', registry, stateDir: path.join(dir, 'state'), run: 'layout-gustline', profile: 'sandbox', port: Number(arg('--port', 0))});
  if (arg('--pack')) {
    const infra = new Client('gustline', 'infra', host.run, path.join(dir, 'state'), 'layout-pack', {registry});
    await infra.initialize();
    const rest = await loadPack(infra, arg('--pack'), arg('--until'));
    console.log(`Loaded ${arg('--pack')}; applied its events up to ${arg('--until') || 'none'} (${rest.length} still to come).`);
    await infra.close();
  }
  console.log('Open ' + host.accessUrl);
  console.log('Ctrl-C stops the Host.');
  const stop = () => host.close().then(() => { fs.rmSync(dir, {recursive: true, force: true}); process.exit(0); });
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
})().catch(e => { console.error(e); process.exit(1); });
