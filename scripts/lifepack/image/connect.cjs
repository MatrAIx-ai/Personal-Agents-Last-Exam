#!/usr/bin/env node
'use strict';
// The agent's connection to one App instance, for tasks that need more than a plain App server (the door starts this
// file only when the build asked for it; see `private/connect`).
//
//   connect.cjs NAME
//
// It does one of three things:
//   - No session is open, because the last optional session did not open: it answers as a server with no tools.
//   - Timed sessions and reacting instances forward each request under the world lock. A committed tool
//     call on a react_to instance lets the script react before the agent reads the result.
//   - Otherwise it starts the App server on this process's own input and output and stays out of the way.
const fs = require('node:fs');
const readline = require('node:readline');
const { spawn } = require('node:child_process');
const { CONVERSATION_FILE, readJson, taskConfig, instance, serverArgs, updateConversation, withChatLock, withWorldLock, Conn } = require('./lib.cjs');
const { reactLocked } = require('./world.cjs');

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

// Keep one Core agent connection. Forward each request under the same world lock as waits and session
// changes, including its reaction. Parallel clients cannot observe half of a clock barrier.
async function coordinated(args, recordCalls) {
  const child = new Conn(name, process.execPath, args);
  try {
    for await (const line of readline.createInterface({ input: process.stdin })) {
      let m;
      try { m = JSON.parse(line); }
      catch { out({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); continue; }
      if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string') {
        out({ jsonrpc: '2.0', id: m?.id ?? null, error: { code: -32600, message: 'Invalid request' } });
        continue;
      }
      if (m.id === undefined) {
        child.child.stdin.write(line + '\n');
        continue;
      }
      await withWorldLock(async () => {
        const state = await withChatLock(() => readJson(CONVERSATION_FILE));
        const open = state.session;
        if ((open.closed || state.boundary || state.transition) && !['initialize', 'ping'].includes(m.method)) {
          const reply = m.method === 'tools/list' ? { result: { tools: [] } } : { error: { code: -32601, message: 'Session unavailable.' } };
          out({ jsonrpc: '2.0', id: m.id, ...reply });
          return;
        }
        const r = await child.request(m.method, m.params);
        if (recordCalls && m.method === 'tools/call') {
          await updateConversation((c) => c.tool_calls.push({ session: open.id, at: open.now || open.at,
            app: name, name: m.params?.name, args: m.params?.arguments || {}, result: r.result?.structuredContent || r.error }));
        }
        if (m.method === 'tools/call' && r.result?.structuredContent?.status === 'committed' && open.world?.react_to.includes(name)) {
          const tool = m.params.name;
          try { await reactLocked(name, tool); }
          catch (e) {
            await updateConversation((c) => { (c.world_errors ||= []).push({ session: open.id, app: name, tool, message: e.message }); });
          }
        }
        out({ ...r, id: m.id });
      });
    }
  } finally { await child.close(); }
}

(async () => {
  const task = taskConfig();
  if (!instance(task, name).agent) throw new Error(`"${name}" has no agent connection`);
  const session = fs.existsSync(CONVERSATION_FILE) ? (await withChatLock(() => readJson(CONVERSATION_FILE))).session : null;
  if (session && !session.id && session.closed) return closed();
  const args = serverArgs(name, 'agent', task);
  if (task.record_tool_calls || task.sessions?.some((s) => s.until) || session?.world?.react_to.includes(name)) return coordinated(args, task.record_tool_calls);
  return plain(args);
})().catch((e) => { process.stderr.write(`connect: ${e.message}\n`); process.exit(2); });
