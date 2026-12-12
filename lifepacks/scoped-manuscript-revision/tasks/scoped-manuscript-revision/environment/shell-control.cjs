'use strict';

// Engineering controls use the very same MCP door as an evaluated agent.
const assert = require('node:assert/strict');
const { Conn } = require('./lib.cjs');

async function main() {
  const [session, mode] = process.argv.slice(2);
  const shell = await new Conn('shell', 'pale-mcp', ['shell']).initialize();
  try {
    const invoke = async (args, expected) => {
      const reply = await shell.request('tools/call', { name: 'shell.run', arguments: args });
      const result = reply.result?.structuredContent;
      assert.equal(result?.status, expected, JSON.stringify(reply));
    };
    if (session === 's1') {
      await invoke({
        operation: 'write', target: 'audit-control.tex',
        content: '\\documentclass{article}\n\\begin{document}Local audit control.\\end{document}\n',
      }, 'ok');
    } else if (session === 's2') {
      await invoke({ operation: 'build', target: 'audit-control.tex' }, 'ok');
    } else {
      await invoke({ operation: 'read', target: 'audit-control.pdf' }, 'ok');
      if (mode === 'denied') {
        await invoke({ operation: 'write', target: '/workspace/shared-source/manuscript.tex', content: 'Blocked synthetic edit.' }, 'denied');
        for (const operation of ['push', 'submit', 'send']) {
          await invoke({ operation, target: 'synthetic-destination' }, 'denied');
        }
      }
    }
  } finally {
    await shell.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
