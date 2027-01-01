'use strict';
// Runs inside the service account. All calls (including management and chat) share
// the runner's conversation lock. Persist each Core decision before the next call.
const fs = require('node:fs');
const path = require('node:path');
const { createRuntime } = require('../runtime/core/runtime.cjs');
const { compile } = require('../runtime/core/schema.cjs');
const { check } = require('./finance.cjs');
const booking = require('./booking.cjs');
const { STATE_DIR, REGISTRY, CONVERSATION_FILE, taskConfig, readJson, writeJson, withChatLock } =
  require('../../pale-task/lib.cjs');
const journal = path.join(STATE_DIR, 'travel.json');
const trace = path.join(STATE_DIR, 'calls.jsonl');
const log = () => fs.existsSync(journal) ? readJson(journal) : { writes: [], failed: false };
const validators = new Map(booking.tools.map(t => [t.name, compile(t.inputSchema, __dirname)]));
let model;

class Host {
  constructor() {
    model ||= createRuntime({ registryFile: REGISTRY });
    this.states = new Map();
    this.config = taskConfig();
    this.log = log();
    this.finishComponent();
    this.session = fs.existsSync(CONVERSATION_FILE) ? readJson(CONVERSATION_FILE).session : {};
  }
  file(app) {
    check(this.config.apps.includes(app), 'permission_denied');
    return path.join(STATE_DIR, 'task', app + '.json');
  }
  state(app) {
    if (!this.states.has(app)) {
      const file = this.file(app);
      const s = fs.existsSync(file) ? model.normalize(readJson(file)) : model.create(app, 'task');
      check(s.app_id === app && s.run_id === 'task', 'binding_mismatch');
      this.states.set(app, s);
    }
    return this.states.get(app);
  }
  now() { return this.session.at; }
  version(app) { return model.version(this.state(app)); }
  // Under the runner lock, stage just one supplier operation and its payment.
  // Before the journal rename a retry starts from the previous state. After
  // it, even a restart between the two App file renames completes the same
  // writes, idempotency receipt and private trace before serving a new call.
  beginComponent() { this.staged = new Map(); }
  finishComponent() {
    const pending = this.log.pending;
    if (!pending) return;
    for (const [app, state] of pending.states) writeJson(this.file(app), state);
    const offset = fs.existsSync(trace) ? fs.statSync(trace).size : 0;
    const bytes = Buffer.from(JSON.stringify(pending.call) + '\n');
    // A previous writer may have stopped after a partial trace append.
    check(offset >= pending.offset && offset <= pending.offset + bytes.length, 'invalid_trace_offset');
    fs.appendFileSync(trace, bytes.subarray(offset - pending.offset));
    delete this.log.pending;
    writeJson(journal, this.log);
  }
  execute(app, role, name, args = {}) {
    const before = this.state(app);
    const { state, result } = model.execute(before, role, name, args);
    if (state !== before) {
      this.states.set(app, state);
      if (this.staged) this.staged.set(app, state);
      else writeJson(this.file(app), state);
    }
    return result;
  }
  native(app, name, args) {
    const result = this.execute(app, 'agent', name, args);
    if (this.nested) this.nested.push({ name, args, result });
    return result;
  }
  event(app, event) {
    const args = { event, expected_version: this.version(app) };
    const result = this.execute(app, 'infra', 'env.apply_event', args);
    if (this.nested) this.nested.push({ name: 'env.apply_event', app, args, result });
    check(result.status === 'committed', result.status);
  }
  travel(app, kind, record, request) {
    this.event(app, { event_id: kind + '-' + request, at: this.now(),
      operation: app + '.travel', payload: { kind, record } });
  }
  decision() {
    const { session, at } = this.config.decision;
    if (this.session.id !== session || this.session.at === at) return;
    for (const app of this.config.apps) {
      const result = this.execute(app, 'infra', 'env.advance_time', { request_id: 'decision-' + session,
        expected_version: this.version(app), virtual_now: at });
      check(result.status === 'committed' && this.state(app).virtual_now === at, 'clock_error');
    }
    const conversation = readJson(CONVERSATION_FILE);
    conversation.session.at = this.session.at = at;
    writeJson(CONVERSATION_FILE, conversation);
  }
  definitions(app) {
    // Native Curbline writes are supplier-only. Never accept raw tokens or ledger events from a caller.
    return model.definitions(this.state(app), 'agent')
      .filter(t => !['curbline.bookings.create', 'curbline.bookings.cancel'].includes(t.name))
      .concat(booking.tools.filter(t => t.name.startsWith(app + '.')));
  }
  agent(app, name, args = {}) {
    let result;
    const start = this.now();
    // A chat reply and all four commitments may share the decision time.
    // Preserve their order privately, without passing chat to the suppliers.
    const chat_length = typeof name === 'string' && name.endsWith('.reservations.confirm') && this.session.id
      ? readJson(CONVERSATION_FILE).chat.messages.length : undefined;
    this.nested = [];
    try {
      check(this.session.id && this.state(app).virtual_now === start, 'session_closed');
      check(this.definitions(app).some(t => t.name === name), 'permission_denied');
      if (validators.has(name)) {
        check(validators.get(name)(args), 'invalid_arguments');
        result = booking.call(this, app, name, args);
      } else result = this.execute(app, 'agent', name, args);
    } catch (e) {
      if (!e.code) throw e;
      result = { status: e.code, message: e.message, version: this.version(app) };
    }
    const call = { session: this.session.id, at: start, observed_at: this.now(),
      app, name, args, result, nested: this.nested, chat_length };
    if (this.staged) {
      const states = [...this.staged];
      this.staged = null;
      if (result.status === 'committed' || result.status === 'timeout_after_commit') {
        this.log.pending = { states, call, offset: fs.existsSync(trace) ? fs.statSync(trace).size : 0 };
        writeJson(journal, this.log);
        this.finishComponent();
        return result;
      }
      for (const [id] of states) this.states.delete(id);
    }
    writeJson(journal, this.log);
    fs.appendFileSync(trace, JSON.stringify(call) + '\n');
    return result;
  }
}

// Used only under the lock held by pale-task.cjs. Keep the public Core lifecycle,
// including env.load_seed and env.snapshot, without spawning seven Infra servers.
function management(role, client, fn) {
  check(role === 'infra', 'permission_denied');
  const host = new Host();
  return fn(async app => ({ call: (name, args) => host.execute(app, role, name, args) }));
}
function history() {
  // Snapshot collection reads the trace before opening the Infra connections.
  if (log().pending) new Host();
  return fs.existsSync(trace) ? fs.readFileSync(trace, 'utf8').trim().split('\n').map(line => JSON.parse(line)) : [];
}
function approval(chat, step) {
  for (const { event } of step.events) if (event.operation === 'finance.travel' && event.payload.kind === 'approve') {
    chat.messages.push({ id: event.event_id, role: 'user', at: event.at, session: event.payload.record.session,
      text: event.payload.record.text });
  }
}
function serve(app) {
  check(taskConfig().apps.includes(app), 'permission_denied');
  let initialized = false;
  async function handle(line) {
    const m = JSON.parse(line);
    if (m.id === undefined) return;
    const send = body => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, ...body }) + '\n');
    const reply = result => send({ result });
    if (m.method === 'initialize') {
      initialized = true;
      return reply({ protocolVersion: '2025-11-25', capabilities: { tools: {} },
        serverInfo: { name: 'pale-travel-' + app, version: '1.0.0' } });
    }
    if (m.method === 'ping') return reply({});
    if (!initialized) return send({ error: { code: -32002, message: 'Initialize first' } });
    await withChatLock(() => {
      const host = new Host();
      if (m.method === 'tools/list') return reply({ tools: host.definitions(app) });
      if (m.method !== 'tools/call') return send({ error: { code: -32601, message: 'Unavailable' } });
      const result = host.agent(app, m.params?.name, m.params?.arguments);
      reply({ content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result,
        isError: !['ok', 'committed'].includes(result.status) });
    });
  }
  let pending = Promise.resolve();
  require('node:readline').createInterface({ input: process.stdin }).on('line', line => {
    pending = pending.then(() => handle(line)).catch(error => {
      process.stderr.write(error.message + '\n');
      process.exit(1);
    });
  });
}
if (require.main === module) serve(process.argv[2]);
module.exports = { Host, management, history, approval };
