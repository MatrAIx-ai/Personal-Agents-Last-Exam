'use strict';
// Serve Chalkline on the shared Web Host from a PALE checkout for evidence runs.
// Usage: node scripts/serve-gui.cjs [run] [state-dir]
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const registry = path.join(root, '.chalkline-registry.json');
fs.writeFileSync(registry, JSON.stringify({ schema_version: 1,
  initial_time: '2026-11-15T09:00:00-08:00',
  apps: [{ app_id: 'chalkline', version: '1.0.0', path: 'apps/chalkline' },
         { app_id: 'mail', version: '1.3.0', path: 'examples/apps/mail' }] }));
const { start } = require(path.join(root, 'runtime/web/server.cjs'));
start({ app: 'chalkline', registry, run: process.argv[2] || 'gui-evidence',
  stateDir: process.argv[3] || path.join(root, '.chalkline-state'), profile: 'sandbox' })
  .then(host => {
    console.log('ACCESS ' + host.accessUrl);
    console.log('URL ' + host.url);
    for (const s of ['SIGINT', 'SIGTERM']) process.once(s, () => host.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e); process.exitCode = 1; });
