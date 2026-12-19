'use strict';

const path = require('node:path');

function mcpRun() {
  const runtime = path.resolve(process.env.PALE_RUNTIME_ROOT || path.join(__dirname, '../../../runtime'));
  const {Client} = require(path.join(runtime, 'client.cjs'));
  const {prepare} = require(path.join(runtime, 'prepare.cjs'));
  const prepared = prepare(path.join(__dirname, '..'));
  const clients = [];

  async function connect(role, run) {
    const client = new Client('gatereturn', role, run, path.join(prepared.root, 'state'),
      'gatereturn-workflow-replay', {registry: prepared.registry});
    clients.push(client);
    await client.initialize();
    return client;
  }
  async function session(run) {
    const [agent, infra] = await Promise.all([connect('agent', run), connect('infra', run)]);
    return {agent, infra};
  }
  async function close() {
    await Promise.allSettled(clients.map(client => client.close()));
    prepared.cleanup();
  }
  return {connect, session, close};
}

module.exports = {mcpRun};
