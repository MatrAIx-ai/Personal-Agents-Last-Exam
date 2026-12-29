'use strict';
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const runtime = path.resolve(process.env.PALE_RUNTIME_ROOT || path.join(root, '../../runtime'));
const { prepare } = require(path.join(runtime, 'prepare.cjs'));
const { Client } = require(path.join(runtime, 'client.cjs'));
const { start } = require(path.join(runtime, 'web/server.cjs'));
function launch() {
  const p = prepare(root),
    stateDir = path.join(p.root, 'state'),
    connections = [];
  async function client(role, run = 'yard', initialProfile) {
    const c = new Client('forecourt', role, run, stateDir, 'forecourt-check', {
      registry: p.registry,
      initialProfile,
    });
    connections.push(c);
    await c.initialize();
    return c;
  }
  async function web(profile = 'sandbox', run = 'yard') {
    const host = await start({ app: 'forecourt', registry: p.registry, stateDir, run, profile });
    connections.push(host);
    return host;
  }
  async function close() {
    try {
      await Promise.allSettled(connections.map((c) => c.close()));
    } finally {
      p.cleanup();
    }
  }
  return { client, web, close };
}
module.exports = { launch };
