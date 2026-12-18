'use strict';
// Evidence harness: assemble MeepleTable + Mail 1.3.0 in a temp registry, load the
// delivered cafe-001 seed through the infra MCP interface, then start the shared
// Web Host on the same run/state. Prints one JSON line with the access URL.
// Usage: node apps/meepletable/scripts/evidence-host.cjs [run] [state-dir]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const appDir = path.resolve(__dirname, '..');
const { Client } = require(path.join(root, 'runtime/client.cjs'));
const { start } = require(path.join(root, 'runtime/web/server.cjs'));
async function main() {
  const run = process.argv[2] || 'meepletable-evidence';
  const stateDir = process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), 'pale-meepletable-state-'));
  // Registry paths must stay inside the registry root, so the temp registry
  // lives in the repository root and is removed on exit.
  const registry = path.join(root, '.meepletable-evidence-registry.json');
  fs.writeFileSync(registry, JSON.stringify({ schema_version: 1, initial_time: '2026-11-15T09:00:00-08:00', apps: [
    { app_id: 'meepletable', version: '1.0.0', path: 'apps/meepletable' },
    { app_id: 'mail', version: '1.3.0', path: 'examples/apps/mail' }
  ] }));
  process.once('exit', () => { try { fs.rmSync(registry); } catch {} });
  const infra = new Client('meepletable', 'infra', run, stateDir, 'meepletable-evidence-loader', { registry, initialProfile: 'sandbox' });
  await infra.initialize();
  const snapshot = await infra.call('env.snapshot');
  const seed = JSON.parse(fs.readFileSync(path.join(appDir, 'dataset/seeds/cafe-001.json'), 'utf8'));
  const loaded = await infra.call('env.load_seed', { expected_version: snapshot.version, request_id: 'evidence-seed', data: seed });
  if (loaded.status !== 'ready') throw new Error('Seed load failed: ' + JSON.stringify(loaded));
  await infra.close();
  const host = await start({ app: 'meepletable', registry, run, stateDir, profile: 'sandbox', port: 0 });
  console.log(JSON.stringify({ url: host.url, accessUrl: host.accessUrl, registry, stateDir, run }));
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
}
main().catch(e => { console.error(e); process.exitCode = 1; });
