'use strict';
const path = require('node:path');
const { start } = require('../../../runtime/web/server.cjs');
const { Client } = require('../../../runtime/client.cjs');
const { load } = require('./seed.cjs');
async function main() {
  const registry = path.resolve(__dirname, '../registry.json'),
    app = 'edgardesk';
  const run = process.argv[2] || 'desk',
    stateDir = path.resolve('.state');
  const infra = new Client(app, 'infra', run, stateDir, 'desk-loader', {
    registry,
    initialProfile: 'sandbox',
  });
  try {
    await infra.initialize();
    const snapshot = await infra.call('env.snapshot');
    if (snapshot.version.epoch === 1 && snapshot.version.revision === 0) {
      const r = await infra.call('env.load_seed', {
        ...load(process.argv[3], process.argv[4]),
        expected_version: snapshot.version,
      });
      if (r.status !== 'ready') throw Error(r.status);
    }
  } finally {
    await infra.close();
  }
  const host = await start({ app, registry, run, stateDir });
  console.log('Open ' + host.accessUrl);
  for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => host.close());
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
