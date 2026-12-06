'use strict';
// Shared helpers for the scripts that run inside a task container.
// Paths come from the environment so the same scripts also run outside Docker.
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const readline = require('node:readline');
const { spawn } = require('node:child_process');

const PALE_ROOT = process.env.PALE_ROOT || '/opt/pale';
const TASK_DIR = process.env.PALE_TASK_DIR || '/opt/pale-task';
const STATE_DIR = process.env.PALE_STATE_DIR || '/var/pale/state';
// Only the service account can read this folder: the task's records and the checks for each session's step data.
const PRIVATE_DIR = path.join(TASK_DIR, 'private');
const RUN_ID = 'task';
const REGISTRY = path.join(PALE_ROOT, 'apps.registry.json');
// Session/reply usage and the chat are one commit, including when a process stops between writes.
const CONVERSATION_FILE = path.join(STATE_DIR, 'conversation.json');
const CHAT_LOCK = path.join(STATE_DIR, 'conversation.lock');
const WORLD_LOCK = path.join(STATE_DIR, 'world.lock');
// Where router-host.cjs listens. It is inside the state directory, which only the service account can open.
const ROUTER_SOCKET = path.join(STATE_DIR, 'router.sock');

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const writeJson = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n');
  fs.renameSync(tmp, file);
};
// private/task.json lists the task's App instances. An instance is one account of one App: its name is the folder
// under environment/workspace/, the name of its connection and of its entry in a snapshot. A task that has each App
// once names every instance after its App, and builds made before instances existed list only "apps".
function taskConfig() {
  const task = readJson(path.join(PRIVATE_DIR, 'task.json'));
  if (!task.instances) task.instances = task.apps.map((name) => ({ name, app_id: name, account_id: null, agent: true, messaging: false }));
  return task;
}
function instance(task, name) {
  const found = task.instances.find((i) => i.name === name);
  if (!found) throw new Error(`"${name}" is not an App instance of this task`);
  return found;
}
// The instance named after its App keeps the shared state directory. A further instance of the same App has its own,
// because Core stores one state per App in a directory.
const stateDirOf = (i) => (i.name === i.app_id ? STATE_DIR : path.join(STATE_DIR, 'instances', i.name));

// Core compares instants at millisecond precision. Reject normalized dates such as February 30.
function isTime(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value)) return false;
  const day = value.slice(0, 10);
  return Number.isFinite(Date.parse(value)) && new Date(day).toISOString().startsWith(day);
}

function humanTime(at, timezone) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return `${f.format(new Date(at))} (${timezone}, ${at})`;
}

// Every process that reads or changes the conversation uses this lock, including the session runner.
// As with Core's App lock, an interrupted writer fails closed: reset the rollout instead of guessing
// whether a leftover lock is stale. Ordinary errors and connection closes release it in finally.
async function withLock(lock, waitMs, busy, fn) {
  const deadline = Date.now() + waitMs;
  while (true) {
    try { fs.mkdirSync(lock, { mode: 0o700 }); break; }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (Date.now() >= deadline) throw new Error(busy);
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }
  try { return await fn(); }
  finally { fs.rmdirSync(lock); }
}
const withChatLock = (fn) => withLock(CHAT_LOCK, 5000, 'Chat is locked; retry later. If a writer stopped, reset the rollout. No chat write was committed.', fn);
// One session opening or one reaction to an agent action runs at a time. Both can take seconds, so the wait is longer
// than for the conversation, which is locked only for each read and write inside them.
const withWorldLock = (fn) => withLock(WORLD_LOCK, 120000, 'The task world is busy for too long. If a process stopped, reset the rollout.', fn);
// Read, change and write the conversation in one locked step. Returns what fn returns.
const updateConversation = (fn) => withChatLock(() => {
  const conversation = readJson(CONVERSATION_FILE);
  const before = [conversation.chat.messages.length, conversation.delivered?.length || 0, conversation.tool_calls?.length || 0];
  const result = fn(conversation);
  if (conversation.tool_calls) {
    // One lock serializes all three streams. A scheduled chat message precedes its delivery receipt.
    [conversation.chat.messages, conversation.delivered || [], conversation.tool_calls].forEach((rows, i) => {
      for (const row of rows.slice(before[i])) row.trace = ++conversation.trace;
    });
  }
  writeJson(CONVERSATION_FILE, conversation);
  return result;
});

// The command line of one App's MCP server on the Infra connection. Only the service account can run it,
// because only that account can read the state directory.
function serverArgs(name, role, task = taskConfig()) {
  const i = instance(task, name);
  return [path.join(PALE_ROOT, 'runtime/mcp-server.cjs'), '--app', i.app_id, '--role', role, '--run', RUN_ID,
    '--state-dir', stateDirOf(i), '--registry', REGISTRY];
}
// The Messaging router for one publishing instance, delivering into the state directory of the receiving instance.
// Its configuration names packages and the registry relative to the runtime root, so it starts there.
// The Messaging configuration the build stored for a publishing instance.
const messagingConfig = (publisher) => readJson(path.join(PRIVATE_DIR, 'messaging', `${publisher.name}.json`));
function routerArgs(publisher, receiver) {
  return [path.join(PALE_ROOT, 'runtime/messaging/service.cjs'), '--config', path.join(PRIVATE_DIR, 'messaging', `${publisher.name}.json`),
    '--publisher', publisher.app_id, '--run', RUN_ID, '--state-dir', stateDirOf(receiver)];
}

// The agent's side has one entrance: `pale-mcp NAME` (an App, or "chat" for the user chat). task.toml declares the
// same command for the evaluated agent, so the reference solution and a model use the same door.
const AGENT_COMMAND = 'pale-mcp';

// The verifier starts management commands as root. The App servers then run as the owner of the state
// directory, so every state file keeps one owner.
function stateOwner() {
  if (typeof process.getuid !== 'function' || process.getuid() !== 0) return {};
  try {
    const st = fs.statSync(STATE_DIR);
    return st.uid === 0 ? {} : { uid: st.uid, gid: st.gid };
  } catch { return {}; }
}

// A small MCP client over stdio. One connection per server process.
class Conn {
  constructor(app, command, args, clientName = 'pale-task', options = {}) {
    this.app = app;
    this.seq = 0;
    this.pending = new Map();
    this.stderr = '';
    this.clientName = clientName;
    this.child = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'], ...options });
    const fail = (why) => {
      for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(new Error(`${app} server ${why}: ${this.stderr}`)); }
      this.pending.clear();
    };
    this.child.on('error', (e) => fail(`could not start (${command}: ${e.message})`));
    this.child.stderr.on('data', (b) => { this.stderr += b; });
    readline.createInterface({ input: this.child.stdout }).on('line', (line) => {
      let m;
      try { m = JSON.parse(line); } catch { return; }
      const p = this.pending.get(m.id);
      if (!p) return;
      clearTimeout(p.timer);
      this.pending.delete(m.id);
      p.resolve(m);
    });
    this.child.on('exit', () => fail('exited'));
  }

  request(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.seq;
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(`${this.app} ${method} timed out`)); }, 60000);
      this.pending.set(id, { resolve, reject, timer });
      this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }

  async initialize() {
    const r = await this.request('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: this.clientName, version: '0.1.0' } });
    if (r.error) throw new Error(`${this.app} initialize: ${JSON.stringify(r.error)}`);
    this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} }) + '\n');
    return this;
  }

  async call(name, args = {}) {
    const r = await this.request('tools/call', { name, arguments: args });
    if (r.error) throw new Error(`${name}: ${JSON.stringify(r.error)}`);
    return r.result.structuredContent;
  }

  async close() {
    if (this.child.exitCode !== null || this.child.signalCode !== null) return;
    const done = new Promise((resolve) => this.child.once('exit', resolve));
    this.child.stdin.end();
    const timer = setTimeout(() => this.child.kill('SIGTERM'), 2000);
    await done;
    clearTimeout(timer);
  }
}

// Publishes one message from an instance through its Messaging router and returns the router's receipt.
// The routers live in router-host.cjs for the whole rollout; this starts it on first use.
// The caller holds the world lock, so two processes never start it at once.
function publish(publisher, receiver, requestId, message) {
  if (Buffer.byteLength(ROUTER_SOCKET) > 100) throw new Error(`the state directory path is too long for the router socket: ${STATE_DIR}`);
  const ask = () => new Promise((resolve, reject) => {
    const socket = net.connect(ROUTER_SOCKET);
    let text = '';
    socket.setEncoding('utf8');
    socket.on('connect', () => socket.write(JSON.stringify({ publisher: publisher.name, receiver: receiver.name, request_id: requestId, message }) + '\n'));
    socket.on('data', (chunk) => { text += chunk; });
    socket.on('error', reject);
    socket.on('end', () => {
      try { const r = JSON.parse(text); if (r.error) reject(new Error(r.error)); else resolve(r.receipt); }
      catch { reject(new Error('the router host closed the connection without an answer')); }
    });
  });
  const absent = (e) => ['ENOENT', 'ECONNREFUSED'].includes(e.code);
  return ask().catch(async (first) => {
    if (!absent(first)) throw first;
    try { fs.unlinkSync(ROUTER_SOCKET); } catch { /* no stale socket */ }
    spawn(process.execPath, [path.join(__dirname, 'router-host.cjs')], { detached: true, stdio: 'ignore', ...stateOwner() }).unref();
    for (let i = 0; i < 200; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      try { return await ask(); } catch (e) { if (!absent(e)) throw e; }
    }
    throw new Error('the router host did not start');
  });
}

// Opens connections on demand and closes them all when fn returns. Names are instance names.
// role 'agent': what the evaluated agent has. open('chat') is the user chat.
// role 'infra': the management connection of each instance, for the service account and the verifier.
// role 'owner': the account owner's own connection (Core's agent role), started by the service account. It serves
//               an event script's "call" and "publish" steps; the evaluated agent never gets a connection this way.
async function withConns(role, clientName, fn) {
  const conns = new Map();
  const task = role === 'agent' ? null : taskConfig();
  const start = (app, as) => (as === 'agent'
    ? new Conn(app, AGENT_COMMAND, [app], clientName)
    : new Conn(app, process.execPath, serverArgs(app, as === 'owner' ? 'agent' : 'infra', task), clientName, stateOwner()));
  const get = async (key, make) => {
    if (!conns.has(key)) conns.set(key, await make().initialize());
    return conns.get(key);
  };
  const open = (app) => get(`${role}:${app}`, () => start(app, role));
  open.owner = (app) => get(`owner:${app}`, () => start(app, 'owner'));

  try {
    return await fn(open);
  } finally {
    await Promise.allSettled([...conns.values()].map((c) => c.close()));
  }
}

module.exports = { PALE_ROOT, TASK_DIR, PRIVATE_DIR, STATE_DIR, RUN_ID, REGISTRY, CONVERSATION_FILE, ROUTER_SOCKET, readJson, writeJson, taskConfig, instance, stateDirOf, humanTime, isTime,
  withChatLock, withWorldLock, updateConversation, serverArgs, routerArgs, messagingConfig, publish, Conn, withConns };
