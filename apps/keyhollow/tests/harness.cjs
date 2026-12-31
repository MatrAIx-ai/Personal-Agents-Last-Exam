'use strict';
// App-only transaction simulator. Real permissions, persistence and MCP are
// checked by the public runtime; this harness keeps the same contract: input
// and output schemas, seed validation after every commit, read-only reads,
// rollback on failure, and a clock that never moves backwards. Its file store
// stands in for Core's ctx.assets and checks hashes the way Core does.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const accounts = require('../src/accounts.cjs');
const app = require('../app.json').app_id;
const tools = require('../tools.json');
const root = path.resolve(__dirname, '..');
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, root)]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, root)]));

function fileStore(accountId) {
  const files = new Map();
  const fail = (code, message) => { throw Object.assign(new Error(message), {code}); };
  return {files,
    add({object_type, object_id, files:list}) {
      return list.map(f => {
        const bytes = Buffer.from(f.base64, 'base64'), sha = crypto.createHash('sha256').update(bytes).digest('hex');
        if (sha !== f.sha256) fail('invalid_attachment', 'Attachment hash or format mismatch');
        const id = 'att-' + crypto.createHash('sha256').update(JSON.stringify([app, accountId, object_type, object_id, f.filename, sha])).digest('hex').slice(0, 40);
        files.set(id, {...f});
        return id;
      });
    },
    read(id) {
      const f = files.get(id);
      if (!f) fail('not_available', 'Attachment is not available to this caller');
      return {filename:f.filename, mime_type:f.mime_type, base64:f.base64, sha256:f.sha256, media:{}};
    }};
}

function fixture({logging = true, seed, binding, now} = {}) {
  let data = structuredClone(seed || require('../fixtures/minimal.json'));
  const logs = [];
  const ctx = {app_id:app, role:'agent', virtual_now:now || require('../fixtures/minimal.clock.json').initial_time,
    binding:structuredClone(binding || require('../fixtures/binding.json')), assets:fileStore(data.account_id)};
  if (logging) ctx.log = (step, details = {}) => logs.push({step, details:structuredClone(details)});
  function validate(value) {
    assert.ok(seedValid(value), 'Seed schema');
    plugin.validateSeed(ctx, value);
  }
  validate(data);
  let seq = 0;
  // data is the view of the account the session belongs to, as the tools see it; state is the whole seed.
  return {ctx, get data() { return accounts.peek(structuredClone(data), data.session.account_id, view => structuredClone(view)); },
    get state() { return structuredClone(data); }, view(accountId) { return accounts.peek(structuredClone(data), accountId, view => structuredClone(view)); },
    get logs() { return structuredClone(logs); }, validate,
    // Infra's env.advance_time: no handler runs, only the clock moves.
    at(time) {
      assert.ok(Date.parse(time) >= Date.parse(ctx.virtual_now), 'Clock cannot move backwards');
      ctx.virtual_now = time;
    },
    call(name, args = {}) {
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, 'Known tool: ' + name);
      const full = tool.read_only ? args : {expected_version:{epoch:1, revision:seq}, request_id:'local-' + (++seq), ...args};
      assert.ok(input.get(name)(full), 'Input schema: ' + name);
      const before = JSON.stringify(data);
      const out = plugin.handleTool(ctx, structuredClone(data), name, structuredClone(full));
      validate(out.data);
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'Read changed data: ' + name);
      assert.ok(output.get(name)({...out.result, status:tool.read_only ? 'ok' : 'committed', app_id:app, version:{epoch:1, revision:seq}}),
        'Output schema: ' + name);
      data = out.data;
      return structuredClone(out.result);
    },
    event(event) {
      assert.ok(eventValid(event), 'Event schema');
      if (Date.parse(event.at) < Date.parse(ctx.virtual_now)) throw Object.assign(new Error('Clock cannot move backwards'), {code:'invalid_event'});
      const out = plugin.applyEvent({...ctx, role:'infra', virtual_now:event.at}, structuredClone(data), structuredClone(event));
      validate(out);
      data = out;
      ctx.virtual_now = event.at;
      return structuredClone(data);
    }
  };
}
module.exports = {fixture};
