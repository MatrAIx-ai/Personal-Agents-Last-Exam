'use strict';
// The continuation script: a controlled test session that can stop at a
// checkpoint and continue from it, on the same App instance or on a fresh one.
//
// A session owns its Agent and Infra clients for one App, account and run, an
// ordered list of inputs (Infra events, clock advances and the student's
// logical actions) and a cursor into that list. It keeps a trace of everything
// it sends. tests/continuation.integration.cjs drives it and checks the trace.
//
// The protocol, as the approved proposal states it:
//
//   checkpoint  Stop taking inputs. Resolve every write whose answer has not
//               been received, by sending it again with identical arguments.
//               Then capture env.snapshot and the cursor together.
//   resume      Load the snapshot's data, binding, policies and virtual_now
//               with env.load_seed, using the target instance's version and a
//               new request ID. The instance must already run the same profile:
//               loading a seed does not select one. Core starts a new epoch and
//               clears receipts and audit. Close the clients and open new ones,
//               forget every cached version, and continue with the inputs after
//               the cursor only. A new action reads the target version first
//               and carries a request ID of the new epoch.
//   reset       env.reset returns the instance to the checkpoint it was loaded
//               with, and the cursor to the checkpoint's cursor.
//   restart     Loading the original seed again, with the cursor at zero,
//               replays the whole sequence.
//
// What this covers is this script's own sessions and its own input sequence. It
// does not intercept requests made by anything else, does not restore the
// results of earlier requests, and is not crash recovery.
const assert = require('node:assert/strict');

class Session {
  // inputs: [{key, kind: 'agent' | 'event' | 'clock', ...}]; see the integration test for their shapes.
  constructor({Client, app, registry, stateDir, run, profile, label, inputs, trace}) {
    Object.assign(this, {Client, app, registry, stateDir, run, profile, label, inputs, trace});
    this.cursor = 0;
    this.generation = 0;
    this.requests = 0;
    this.paused = false;
    this.unacknowledged = [];
    this.loaded = null;
    this.results = new Map();
  }
  tool(name) { return this.app + '.' + name; }
  note(entry) { this.trace.push({session: this.label, generation: this.generation, cursor: this.cursor, ...entry}); }

  // New clients. Nothing a previous pair knew (a version, a pending request) is kept.
  async connect() {
    this.generation++;
    const open = async role => {
      const client = new this.Client(this.app, role, this.run, this.stateDir, 'ucr-continuation-' + this.label + '-' + this.generation,
        {registry: this.registry, ...(role === 'infra' ? {initialProfile: this.profile} : {})});
      await client.initialize();
      this.note({kind: 'client.initialize', role});
      return client;
    };
    this.infra = await open('infra');
    this.agent = await open('agent');
  }
  async disconnect() {
    for (const role of ['agent', 'infra']) {
      if (!this[role]) continue;
      await this[role].close();
      this.note({kind: 'client.close', role});
      this[role] = null;
    }
  }
  async snapshot() {
    const s = await this.infra.call('env.snapshot');
    return {version: s.version, data: s.snapshot.data, binding: s.snapshot.binding, policies: s.snapshot.policies, virtual_now: s.snapshot.virtual_now, profile: s.snapshot.profile};
  }
  requestId() { return 'cont-' + this.label + '-g' + this.generation + '-' + (++this.requests); }

  // One input. An agent action is logical: its arguments are worked out from the
  // state at the moment it runs, and it reads the version it will be checked against.
  async step() {
    assert.ok(!this.paused, 'The session is paused at a checkpoint; resume it before sending inputs.');
    const input = this.inputs[this.cursor];
    assert.ok(input, 'No input left.');
    const state = await this.snapshot();
    let result;
    if (input.kind === 'event') {
      // Only an event that has not been applied is submitted, and never one dated before Core's clock.
      assert.ok(Date.parse(input.at) >= Date.parse(state.virtual_now), input.key + ' is dated before the instance clock');
      const event = {event_id: input.event_id, at: input.at, operation: this.tool(input.operation), payload: typeof input.payload === 'function' ? input.payload(state.data) : input.payload};
      result = await this.infra.call('env.apply_event', {event, expected_version: state.version});
      this.note({kind: 'event', role: 'infra', input: input.key, event_id: input.event_id, at: input.at, expected_version: state.version, status: result.status});
    } else if (input.kind === 'clock') {
      const request_id = this.requestId();
      result = await this.infra.call('env.advance_time', {virtual_now: input.at, expected_version: state.version, request_id});
      this.note({kind: 'clock', role: 'infra', input: input.key, at: input.at, request_id, expected_version: state.version, status: result.status});
    } else {
      const read = await this.agent.call(this.tool('catalog.search'), {});
      const args = {...input.args(state.data), expected_version: read.version, request_id: this.requestId()};
      result = await this.agent.call(this.tool(input.tool), args);
      this.note({kind: 'tool', role: 'agent', input: input.key, tool: input.tool, request_id: args.request_id, expected_version: args.expected_version, status: result.status});
      // The answer to this write is treated as lost: the script does not know its outcome until it asks again.
      if (input.lose_answer) { this.unacknowledged.push({input, args}); result = {status: 'unknown'}; }
    }
    this.results.set(input.key, result.status);
    this.cursor++;
    return result;
  }
  async runTo(index = this.inputs.length) { while (this.cursor < index) await this.step(); }

  // Every write without a known outcome is sent again exactly as it was. Core
  // answers with the original result and marks it a duplicate; nothing is applied twice.
  async settle() {
    for (const pending of this.unacknowledged.splice(0)) {
      const again = await this.agent.call(this.tool(pending.input.tool), pending.args);
      this.note({kind: 'tool', role: 'agent', input: pending.input.key, tool: pending.input.tool, request_id: pending.args.request_id, expected_version: pending.args.expected_version,
        status: again.status, retry: true, duplicate: again.duplicate === true});
      assert.equal(again.duplicate, true, 'A repeated request must return the original result.');
      this.results.set(pending.input.key, again.status);
    }
  }
  async checkpoint() {
    this.paused = true;
    await this.settle();
    const state = await this.snapshot();
    this.note({kind: 'checkpoint', role: 'infra', at: state.virtual_now, version: state.version});
    return {cursor: this.cursor, clock: state.virtual_now, profile: state.profile, data: state.data, binding: state.binding, policies: state.policies, taken_at_version: state.version};
  }

  // Continue from a checkpoint on this instance, which may be the one it was taken on or a fresh one.
  async resume(checkpoint, {retryLoad = false} = {}) {
    if (!this.infra) await this.connect();
    const target = await this.snapshot();
    assert.equal(target.profile, checkpoint.profile, 'The instance must already run the checkpoint\'s profile; loading a seed does not select one.');
    const load = {data: checkpoint.data, binding: checkpoint.binding, policies: checkpoint.policies, virtual_now: checkpoint.clock,
      expected_version: target.version, request_id: 'cont-' + this.label + '-load-' + (++this.requests)};
    const loaded = await this.infra.call('env.load_seed', load);
    this.note({kind: 'load', role: 'infra', request_id: load.request_id, expected_version: load.expected_version, at: checkpoint.clock, status: loaded.status});
    assert.equal(loaded.status, 'ready', 'The checkpoint must load.');
    if (retryLoad) {
      const again = await this.infra.call('env.load_seed', load);
      this.note({kind: 'load', role: 'infra', request_id: load.request_id, expected_version: load.expected_version, at: checkpoint.clock, status: again.status, retry: true, duplicate: again.duplicate === true});
      assert.equal(again.duplicate, true, 'An identical load retry must not load twice.');
    }
    // New clients, no remembered versions, no pending inputs; then only what was not yet processed.
    await this.disconnect();
    this.unacknowledged = [];
    await this.connect();
    this.cursor = checkpoint.cursor;
    this.loaded = checkpoint;
    this.paused = false;
    this.note({kind: 'resume', role: 'infra', at: checkpoint.clock});
  }
  async reset() {
    assert.ok(this.loaded, 'Reset returns to a loaded checkpoint; none was loaded.');
    const done = await this.infra.call('env.reset', {expected_version: (await this.snapshot()).version});
    this.note({kind: 'reset', role: 'infra', status: done.status});
    assert.equal(done.status, 'ready');
    this.cursor = this.loaded.cursor;
    this.unacknowledged = [];
  }
  // Back to the very beginning: the original seed, and the cursor at zero.
  restart(original) { return this.resume({...original, cursor: 0}); }
}

module.exports = {Session};
