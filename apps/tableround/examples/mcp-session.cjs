'use strict';

// Real stdio MCP connections to the public runtime: one Infra and one Agent
// process per run, sharing a disposable state directory. Infra connects first
// (it initializes the run); the Agent connection never sees env.* tools.

const path = require('node:path');

function mcpRun({clientName = 'tableround-replay'} = {}) {
  const runtime = path.resolve(process.env.PALE_RUNTIME_ROOT || path.join(__dirname, '../../../runtime'));
  const {Client} = require(path.join(runtime, 'client.cjs'));
  const {prepare} = require(path.join(runtime, 'prepare.cjs'));
  const prepared = prepare(path.join(__dirname, '..'));
  const stateDir = path.join(prepared.root, 'state');
  const clients = new Set();

  async function connect(role, run) {
    const client = new Client('tableround', role, run, stateDir, clientName, {registry: prepared.registry});
    clients.add(client);
    await client.initialize();
    return client;
  }
  async function pair(run) {
    const infra = await connect('infra', run);
    const agent = await connect('agent', run);
    return {infra, agent};
  }
  async function closePair(conn) {
    await Promise.allSettled([conn.agent.close(), conn.infra.close()]);
    clients.delete(conn.agent); clients.delete(conn.infra);
  }
  async function list(client) {
    const r = await client.request('tools/list');
    return r.result.tools.map(t => t.name);
  }
  async function close() {
    await Promise.allSettled([...clients].map(c => c.close()));
    prepared.cleanup();
  }
  return {connect, pair, closePair, list, close, runtime, stateDir, runtimeVersion: require(path.join(runtime, 'package.json')).version};
}

module.exports = {mcpRun};
