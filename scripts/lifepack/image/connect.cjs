#!/usr/bin/env node
'use strict';
// The agent's connection to one App instance, for tasks that need more than a plain App server (the door starts this
// file only when the build asked for it; see `private/connect`).
//
//   connect.cjs NAME
//
// It does one of three things:
//   - No session is open, because the last optional session did not open: it answers as a server with no tools.
//   - The task reacts to agent actions on this instance (react_to in context/timeline.yaml): it passes every message
//     through and, after each committed tools/call, lets the task's world react before the agent reads the result.
//   - Otherwise it starts the App server on this process's own input and output and stays out of the way.
const fs = require('node:fs');
const readline = require('node:readline');
const { spawn } = require('node:child_process');
const { CONVERSATION_FILE, readJson, taskConfig, instance, serverArgs, updateConversation, withChatLock } = require('./lib.cjs');
const { react } = require('./world.cjs');

const name = process.argv[2];
const out = (m) => process.stdout.write(JSON.stringify(m) + '\n');

function closed() {
  readline.createInterface({ input: process.stdin }).on('line', (line) => {
    let m;
    try { m = JSON.parse(line); } catch { out({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); return; }
    if (m.id === undefined) return;
    if (m.method === 'initialize') {
      out({ jsonrpc: '2.0', id: m.id, result: {
        protocolVersion: (m.params && m.params.protocolVersion) || '2025-11-25', capabilities: { tools: { listChanged: false } },
        serverInfo: { name: `pale-closed-${name}`, version: '0.1.0' }, instructions: 'No session is open. This App cannot be used now.',
      } });
    } else if (m.method === 'ping') out({ jsonrpc: '2.0', id: m.id, result: {} });
    else if (m.method === 'tools/list') out({ jsonrpc: '2.0', id: m.id, result: { tools: [] } });
    else out({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'No session is open.' } });
  });
}

function plain(args) {
  const child = spawn(process.execPath, args, { stdio: 'inherit' });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal));
  child.on('error', (e) => { process.stderr.write(`${e.message}\n`); process.exit(1); });
  child.on('exit', (code, signal) => process.exit(code === null ? (signal ? 1 : 0) : code));
}

function reacting(args) {
  const child = spawn(process.execPath, args, { stdio: ['pipe', 'pipe', 'inherit'] });
  const calls = new Map(); // request ID -> tool name, for the tools/call requests still waiting for their result
  readline.createInterface({ input: process.stdin }).on('line', (line) => {
    try { const m = JSON.parse(line); if (m && m.method === 'tools/call' && m.id !== undefined) calls.set(m.id, m.params && m.params.name); } catch { /* the server answers a bad line */ }
    child.stdin.write(line + '\n');
  }).on('close', () => child.stdin.end());
  // Results leave in the order the server wrote them. A committed action waits here until the world has reacted.
  let queue = Promise.resolve();
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    queue = queue.then(async () => {
      let m = null;
      try { m = JSON.parse(line); } catch { /* passed through as it is */ }
      if (m && m.id !== undefined && calls.has(m.id)) {
        const tool = calls.get(m.id);
        calls.delete(m.id);
        const result = m.result && m.result.structuredContent;
        if (result && result.status === 'committed') {
          try { await react(name, tool); }
          catch (e) {
            // The action itself is committed. The failure is kept for the verifier: a world that could not react
            // leaves the run in a state the task did not describe.
            process.stderr.write(`pale: the task world failed after ${tool}: ${e.message}\n`);
            await updateConversation((c) => { c.world_errors = [...(c.world_errors || []), { session: c.session.id, app: name, tool, message: e.message }]; }).catch(() => {});
          }
        }
      }
      process.stdout.write(line + '\n');
    });
  });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal));
  child.on('error', (e) => { process.stderr.write(`${e.message}\n`); process.exit(1); });
  child.on('exit', (code) => queue.finally(() => process.exit(code === null ? 1 : code)));
}

(async () => {
  const task = taskConfig();
  if (!instance(task, name).agent) throw new Error(`"${name}" has no agent connection`);
  const session = fs.existsSync(CONVERSATION_FILE) ? (await withChatLock(() => readJson(CONVERSATION_FILE))).session : null;
  if (session && !session.id && session.closed) return closed();
  const args = serverArgs(name, 'agent', task);
  if (session && session.world && session.world.react_to.includes(name)) return reacting(args);
  return plain(args);
})().catch((e) => { process.stderr.write(`connect: ${e.message}\n`); process.exit(2); });
