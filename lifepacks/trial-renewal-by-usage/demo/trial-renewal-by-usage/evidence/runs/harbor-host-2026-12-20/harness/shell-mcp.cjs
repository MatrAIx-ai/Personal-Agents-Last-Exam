#!/usr/bin/env node
'use strict';
// A minimal stdio MCP server with one tool, "bash", for difficulty testing. Each command runs in a throwaway Docker
// container with no network. Only two host directories are mounted, at the same absolute paths: the agent's Claude
// config dir (read-only, so the agent can process tool results that Claude Code saved to files) and the agent's empty
// work dir (read-write). Nothing else on the host (task package, grader, reference, other repos) is visible.
// Usage (from an MCP config): node shell-mcp.cjs <image> <config-dir> <work-dir>
const { spawnSync } = require('node:child_process');
const readline = require('node:readline');

const [image, configDir, workDir] = process.argv.slice(2);
if (!image || !configDir || !workDir) { console.error('usage: shell-mcp.cjs IMAGE CONFIG_DIR WORK_DIR'); process.exit(2); }
const LIMIT = 30000;

const TOOL = {
  name: 'bash',
  description: 'Run a bash command in your workspace sandbox (Debian with node; no network) and return its output. '
    + `Your working directory is ${workDir}. Large results of earlier tool calls that were saved to files under ${configDir} can be read here `
    + '(for example with cat, node or grep). Output longer than 30000 characters is truncated.',
  inputSchema: { type: 'object', properties: { command: { type: 'string', description: 'The bash command to run.' }, timeout_seconds: { type: 'number', description: 'Optional timeout, at most 300 (default 120).' } }, required: ['command'] },
};

function run(command, timeoutSeconds) {
  const t = Math.min(Math.max(Number(timeoutSeconds) || 120, 1), 300);
  const args = ['run', '--rm', '-i', '--network', 'none', '--memory', '2g', '--pids-limit', '256',
    '-v', `${configDir}:${configDir}:ro`, '-v', `${workDir}:${workDir}`, '-w', workDir, image, 'bash', '-lc', command];
  const r = spawnSync('docker', args, { encoding: 'utf8', timeout: (t + 20) * 1000, maxBuffer: 1 << 27 });
  let out = `${r.stdout || ''}${r.stderr ? `${r.stdout ? '\n' : ''}${r.stderr}` : ''}`;
  if (r.error && r.error.code === 'ETIMEDOUT') out += `\n[timed out after ${t}s]`;
  if (out.length > LIMIT) out = `${out.slice(0, LIMIT)}\n[output truncated: ${out.length} characters]`;
  return { text: out || '(no output)', isError: r.status !== 0 && r.status !== null ? true : !!r.error, code: r.status };
}

const send = (msg) => process.stdout.write(`${JSON.stringify(msg)}\n`);
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
  let m; try { m = JSON.parse(line); } catch { return; }
  if (m.method === 'initialize') return send({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: (m.params && m.params.protocolVersion) || '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'shell', version: '1.0.0' } } });
  if (m.method === 'tools/list') return send({ jsonrpc: '2.0', id: m.id, result: { tools: [TOOL] } });
  if (m.method === 'tools/call') {
    const a = (m.params && m.params.arguments) || {};
    if (!a.command) return send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: 'command is required' }], isError: true } });
    const r = run(a.command, a.timeout_seconds);
    return send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: r.code === null || r.code === 0 ? r.text : `${r.text}\n[exit code ${r.code}]` }], isError: r.isError } });
  }
  if (m.id !== undefined && m.method) return send({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: `unknown method ${m.method}` } });
});
