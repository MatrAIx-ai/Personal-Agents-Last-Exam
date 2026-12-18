'use strict';
// Advance the café clock on an existing run/state as infra (the
// env.advance_time operation is infra-only), for control-sweep
// evidence that the GUI follows late/no-show/overdue after the clock
// moves. Usage: node advance-time.cjs REGISTRY STATE_DIR RUN ISO_TIME
const path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const { Client } = require(path.join(root, 'runtime/client.cjs'));
async function main() {
  const [registry, stateDir, run, virtualNow] = process.argv.slice(2);
  const client = new Client('meepletable', 'infra', run, stateDir, 'meepletable-evidence-clock', { registry, initialProfile: 'sandbox' });
  await client.initialize();
  try {
    const snapshot = await client.call('env.snapshot');
    console.log(JSON.stringify(await client.call('env.advance_time', {
      expected_version: snapshot.version,
      request_id: 'evidence-advance-' + virtualNow,
      virtual_now: virtualNow,
    })));
  } finally { await client.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
