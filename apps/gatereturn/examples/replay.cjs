'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {mcpRun} = require('./mcp-session.cjs');
const {replay, workflow} = require('./flows.cjs');
const {scenarios} = require('../fixtures/scenarios.json');

async function main() {
  const args = process.argv.slice(2);
  const outputIndex = args.indexOf('--output');
  const output = outputIndex < 0 ? null : args.splice(outputIndex, 2)[1];
  const names = args.length ? args : Object.keys(scenarios);
  if (names.some(name => !Object.hasOwn(scenarios, name)) || outputIndex >= 0 && !output) {
    throw new Error('Usage: node examples/replay.cjs [scenario ...] [--output path]');
  }
  const mcp = mcpRun();
  try {
    const results = {};
    for (const name of names) {
      const {agent, infra} = await mcp.session(name);
      try {
        results[name] = await replay(workflow(agent, infra), name);
      } finally {
        await Promise.all([agent.close(), infra.close()]);
      }
    }
    const json = JSON.stringify(results, null, 2) + '\n';
    if (output) {
      fs.mkdirSync(path.dirname(path.resolve(output)), {recursive: true});
      fs.writeFileSync(output, json);
    }
    process.stdout.write(json);
  } finally {
    await mcp.close();
  }
}

if (require.main === module) main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
