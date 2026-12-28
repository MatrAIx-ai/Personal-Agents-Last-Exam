// Private stdin/stdout bridge for measure.py. The access URL stays in this pipe.
'use strict';
const { mkdtempSync, rmSync, readFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { createInterface } = require('node:readline');
const { start } = require(resolve('runtime/web/server.cjs'));
const { Client } = require(resolve('runtime/client.cjs'));

async function main() {
  const stateDir = mkdtempSync(join(tmpdir(), 'stayready-layout-'));
  const app = resolve('apps/stayready');
  const registry = join(app, 'web.registry.json');
  const run = 'stayready-layout';
  const events = JSON.parse(readFileSync(process.argv[2])).static_events;
  const host = await start({ app: 'stayready', registry, stateDir, run, profile: 'sandbox' });
  const infra = new Client('stayready', 'infra', run, stateDir, 'layout-infra', { registry });
  const current = async () => (await infra.call('env.snapshot')).version;
  try {
    await infra.initialize();
    const loaded = await infra.call('env.load_seed', {
      expected_version: await current(), data: require(join(app, 'fixtures/minimal.json')),
      virtual_now: '2026-12-01T18:00:00Z', request_id: 'layout-fixture-baseline'
    });
    if (loaded.status !== 'ready') throw Error('Fixture did not load');
    const commands = createInterface({ input: process.stdin });
    console.log(JSON.stringify({ url: host.url, access: host.accessUrl }));
    for await (const name of commands) {
      if (!['arrival', 'acknowledgment', 'confirmation'].includes(name)) throw Error('Unexpected event');
      const result = await infra.call('env.apply_event', {
        expected_version: await current(), event: events[name]
      });
      console.log(result.status);
    }
  } finally {
    await infra.close();
    await host.close();
    rmSync(stateDir, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
