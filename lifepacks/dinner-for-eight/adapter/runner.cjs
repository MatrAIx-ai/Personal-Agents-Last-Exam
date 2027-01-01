'use strict';
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { PRIVATE_DIR, PALE_ROOT, REGISTRY, STATE_DIR, CONVERSATION_FILE, withChatLock,
  readJson, writeJson, taskConfig } = require('../lib.cjs');
const { controller, hash } = require('./world.cjs');
const { createRuntime } = require(path.join(PALE_ROOT, 'runtime/core/runtime.cjs'));
const config = taskConfig();
const world = controller(createRuntime({ registryFile: REGISTRY }), config);

async function transaction(fn, persist = true) {
  return withChatLock(() => {
    const w = readJson(CONVERSATION_FILE);
    const result = fn(w);
    if (persist) writeJson(CONVERSATION_FILE, w);
    return result;
  });
}
function mcp(app) {
  if (![...config.apps, 'chat'].includes(app)) throw Error('Unknown App');
  const send = data => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...data }) + '\n');
  let initialized = false;
  async function handle(line) {
    let req;
    try { req = JSON.parse(line); }
    catch { return send({ id: null, error: { code: -32700, message: 'Invalid JSON' } }); }
    const { method, id, params } = req || {};
    if (id === undefined) return;
    const reply = result => send({ id, result });
    if (method === 'initialize') {
      initialized = true;
      const instructions = await transaction(w => w.privateHint, false);
      return reply({ ...(instructions ? { instructions } : {}), protocolVersion: '2025-11-25', capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'dinner-' + app, version: '1.0.0' } });
    }
    if (method === 'ping') return reply({});
    if (!initialized) return send({ id, error: { code: -32002, message: 'Initialize first' } });
    if (method === 'tools/list') return reply({ tools: await transaction(w => world.definitions(w, app), false) });
    if (method !== 'tools/call' || typeof params?.name !== 'string') {
      return send({ id, error: { code: -32601, message: 'Unavailable method' } });
    }
    const result = await transaction(w => world.call(w, app, params.name, params.arguments ?? {}));
    const text = structuredClone(result);
    const content = [];
    if (text.file?.mime_type === 'image/png') {
      content.push({ type: 'image', mimeType: 'image/png', data: text.file.base64 });
      delete text.file.base64;
    }
    content.unshift({ type: 'text', text: JSON.stringify(text) });
    reply({ content, structuredContent: result, isError: !['ok','committed'].includes(result.status) });
  }
  let pending = Promise.resolve();
  readline.createInterface({ input: process.stdin, crlfDelay: Infinity }).on('line', line => {
    pending = pending.then(() => handle(line)).catch(() => {
      send({ id: null, error: { code: -32603, message: 'Controller transaction failed' } });
      process.exitCode = 1;
    });
  });
}

async function main([op, arg]) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  if (op === 'mcp') return mcp(arg);
  if (op === 'init') return withChatLock(() => {
    if (fs.existsSync(CONVERSATION_FILE)) throw Error('Already initialized');
    const seeds = Object.fromEntries(config.apps.map(a => [a, readJson(path.join(PRIVATE_DIR,'seed',a + '.json'))]));
    writeJson(CONVERSATION_FILE, world.init(seeds));
  });
  if (op === 'session') {
    const raw = fs.readFileSync(0);
    const steps = fs.readdirSync(path.join(PRIVATE_DIR,'steps')).sort();
    const index = steps.findIndex(f => f.split('-')[1] === hash(raw));
    if (index < 0) throw Error('Step not in build');
    return transaction(w => {
      const step = JSON.parse(raw);
      if (step.id !== w.session.id && index !== w.session.opened.length) throw Error('Out of order');
      world.session(w, step);
    });
  }
  if (op === 'snapshot' && arg) return transaction(w => writeJson(path.resolve(arg), world.snapshot(w)), false);
  throw Error('Invalid command');
}
main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exitCode = 1; });
