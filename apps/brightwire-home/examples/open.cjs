'use strict';
// Opens the web app on any shipped seed, in throwaway state.
//   node apps/brightwire-home/examples/open.cjs households-03
//   node apps/brightwire-home/examples/open.cjs household-c
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {start} = require('../../../runtime/web/server.cjs');
const {Client} = require('../../../runtime/client.cjs');

async function main() {
  const name = (process.argv[2] || 'households-01').replace(/\.json$/, '');
  const dir = path.join(__dirname, '../fixtures', name.startsWith('households-') ? 'households' : '');
  const read = file => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  const data = read(name + '.json');
  const binding = read('binding-' + name + '.json');
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brightwire-open-'));
  const host = await start({app: 'brightwire-home', registry: path.resolve(__dirname, '../../../apps.registry.json'), run: 'bw-open', profile: 'sandbox', stateDir});
  const infra = new Client('brightwire-home', 'infra', 'bw-open', stateDir, 'bw-open-setup', {registry: host.registry});
  await infra.initialize();
  const {version, snapshot} = await infra.call('env.snapshot');
  const loaded = await infra.call('env.load_seed', {expected_version: version, request_id: 'open', virtual_now: data.committed_through, data, binding, policies: snapshot.policies, bundle: snapshot.resources.bundle});
  await infra.close();
  const close = async () => { await host.close(); fs.rmSync(stateDir, {recursive: true, force: true}); };
  if (loaded.status !== 'ready') { await close(); throw new Error('Could not load ' + name + ': ' + JSON.stringify(loaded)); }
  console.log(host.accessUrl);
  await new Promise(resolve => { process.once('SIGINT', resolve); process.once('SIGTERM', resolve); });
  await close();
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
