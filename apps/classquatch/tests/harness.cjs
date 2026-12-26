'use strict';
// App-only transaction simulator with Core's write semantics: input/output schemas, expected_version,
// request_id replay (stored receipt, handler not run), reads that cannot mutate, events that move the clock
// only when they commit, and validateSeed on every resulting state. Real MCP and permissions run in app:verify.
const assert = require('node:assert/strict');
const path = require('node:path');
const crypto = require('node:crypto');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const app = require('../app.json').app_id;
const tools = require('../tools.json');
const root = path.resolve(__dirname, '..');
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, root)]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, root)]));
const T = (day, time) => day + 'T' + time + ':00-07:00';
// Core's byte checks for the reference profile's document types (runtime/core/assets.cjs mimeMatches).
function mimeMatches(b, type) {
  if (type === 'application/pdf') return b.length >= 20 && /^%PDF-[12]\.[0-9]/.test(b.toString('ascii', 0, 8)) && /%%EOF\s*$/.test(b.toString('ascii', Math.max(0, b.length - 1024)));
  if (type === 'text/plain') {try {return !new TextDecoder('utf-8', {fatal:true}).decode(b).includes('\0');} catch {return false;}}
  if (type === 'image/png') return b.length >= 33 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && b.toString('ascii', 12, 16) === 'IHDR';
  if (type === 'image/jpeg') return b.length > 4 && b[0] === 255 && b[1] === 216 && b[2] === 255 && b[b.length - 2] === 255 && b[b.length - 1] === 217;
  return false;
}

// fixture({patch, clock}): patch(data) edits a copy of fixtures/minimal.json (inline records for a test);
// call it with dates.syncGroups-free data and the harness re-derives deadline groups for you.
function fixture({patch = null, clock = require('../fixtures/clock.json').initial_time, logging = false} = {}) {
  let data = structuredClone(require('../fixtures/minimal.json'));
  let blobs = {};
  const logs = [];
  const ctx = {app_id:app, role:'agent', virtual_now:clock, binding:structuredClone(require('../fixtures/binding.json'))};
  if (logging) ctx.log = (step, details = {}) => logs.push({step, details:structuredClone(details)});
  ctx.assets = {
    read(id) {if (!blobs[id]) throw Object.assign(Error('Missing asset'), {code:'not_available'}); return structuredClone(blobs[id]);},
    add({object_id, files}) {
      return files.map(file => {
        const bytes = Buffer.from(file.base64, 'base64');
        if (bytes.toString('base64') !== file.base64 || crypto.createHash('sha256').update(bytes).digest('hex') !== file.sha256 || !mimeMatches(bytes, file.mime_type)) throw Object.assign(Error('Attachment hash or format mismatch'), {code:'invalid_attachment'});
        const id = 'att-' + crypto.createHash('sha256').update(object_id + file.filename + file.sha256).digest('hex').slice(0, 40);
        blobs[id] = structuredClone(file);
        return id;
      });
    }
  };
  if (patch) {
    patch(data);
    const groups = require('../src/dates.cjs');
    data.deadline_groups = [];
    groups.syncGroups({...ctx, log:undefined}, data, {kind:'event', event_id:'seed-test', actor:'instructor'});
  }
  const validate = value => {assert.ok(seedValid(value), 'Seed schema'); plugin.validateSeed(ctx, value);};
  validate(data);
  const version = {epoch:1, revision:0}, receipts = new Map();
  function transaction(fn) {
    const previous = structuredClone(blobs);
    try {return fn();} catch (e) {blobs = previous; throw e;}
  }
  return {
    ctx, version,
    get data() {return structuredClone(data);},
    get logs() {return structuredClone(logs);},
    get now() {return ctx.virtual_now;},
    // Writes get expected_version and a fresh request_id unless the test passes them.
    call(name, args = {}) {
      return transaction(() => {
        const tool = tools.find(t => t.name === name);
        assert.ok(tool, 'Known tool ' + name);
        const full = tool.read_only ? args : {expected_version:{...version}, request_id:'req-' + (receipts.size + 1) + '-' + version.revision, ...args};
        assert.ok(input.get(name)(full), 'Input schema: ' + name);
        if (!tool.read_only) {
          const fp = JSON.stringify({name, args:full}), prior = receipts.get(full.request_id);
          if (prior) {
            if (prior.fp !== fp) throw Object.assign(Error('The same request_id cannot identify different requests.'), {code:'idempotency_conflict'});
            return {...structuredClone(prior.result), duplicate:true};
          }
          if (full.expected_version.epoch !== version.epoch || full.expected_version.revision !== version.revision) throw Object.assign(Error('The observed version is stale.'), {code:'stale_version'});
        }
        const before = JSON.stringify(data);
        const out = plugin.handleTool({...ctx}, structuredClone(data), name, structuredClone(full));
        validate(out.data);
        if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'Read changed data');
        if (!tool.read_only) version.revision++;
        const result = {...out.result, status:tool.read_only ? 'ok' : 'committed', app_id:app, version:{...version}};
        assert.ok(output.get(name)(result), 'Output schema: ' + name);
        data = out.data;
        if (!tool.read_only) receipts.set(full.request_id, {fp:JSON.stringify({name, args:full}), result});
        return structuredClone(result);
      });
    },
    event(event) {
      return transaction(() => {
        assert.ok(eventValid(event), 'Event schema');
        assert.ok(Date.parse(event.at) >= Date.parse(ctx.virtual_now), 'Event time precedes the run clock');
        const previous = ctx.virtual_now;
        ctx.virtual_now = event.at;
        try {
          const out = plugin.applyEvent({...ctx, role:'infra'}, structuredClone(data), structuredClone(event));
          validate(out);
          data = out; version.revision++;
          return structuredClone(data);
        } catch (e) {ctx.virtual_now = previous; throw e;}
      });
    },
    // env.advance_time: moves the clock only; nothing fires.
    advance(at) {
      assert.ok(Date.parse(at) >= Date.parse(ctx.virtual_now), 'The clock cannot move backwards');
      ctx.virtual_now = at;
    }
  };
}
// Assert fn throws a business error with this code and leaves data unchanged.
function refused(f, code, fn) {
  const before = f.data;
  assert.throws(fn, e => e.code === code, 'Expected ' + code);
  assert.deepEqual(f.data, before);
}
// files.read-shaped objects with bytes Core accepts: file() for text (or raw bytes with a MIME type), pdf() and png() of a given size.
const file = (content, filename = 'note.txt', mime_type = 'text/plain') => {
  const bytes = Buffer.isBuffer(content) ? content : Buffer.from(content);
  return {filename, mime_type, base64:bytes.toString('base64'), sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
};
const pdf = (filename = 'lab6.pdf', size = 2048) => {
  const head = '%PDF-1.4\n', tail = '\n%%EOF\n';
  return file(Buffer.from(head + 'x'.repeat(Math.max(0, size - head.length - tail.length)) + tail), filename, 'application/pdf');
};
const png = (filename = 'photo.png', size = 64) => {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]), ihdr = Buffer.from('IHDR');
  return file(Buffer.concat([sig, ihdr, Buffer.alloc(Math.max(17, size - 16))]), filename, 'image/png');
};
module.exports = {fixture, refused, file, pdf, png, T};
