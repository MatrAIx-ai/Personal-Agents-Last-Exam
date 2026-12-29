'use strict';
// Call one meepletable.* tool as the agent on an existing run/state (GUI/MCP
// shared-state evidence). Usage:
// node mcp-call.cjs REGISTRY STATE_DIR RUN TOOL [ARGS_JSON]
// Writes get expected_version/request_id filled from a fresh read.
const path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const { Client } = require(path.join(root, 'runtime/client.cjs'));
async function main() {
  const [registry, stateDir, run, tool, argsJson] = process.argv.slice(2);
  const args = argsJson ? JSON.parse(argsJson) : {};
  const client = new Client('meepletable', 'agent', run, stateDir, 'meepletable-evidence-mcp', { registry });
  await client.initialize();
  try {
    if (!tool.endsWith('.list') && !tool.endsWith('.get')) {
      const read = await client.call('meepletable.games.list', { limit: 1 });
      args.expected_version = read.version;
      args.request_id = 'evidence-' + Date.now();
    }
    console.log(JSON.stringify(await client.call(tool, args)));
  } finally { await client.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
