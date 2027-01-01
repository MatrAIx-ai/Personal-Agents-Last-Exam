'use strict';
// App-only stand-in for Core. Real permissions, persistence and MCP are checked
// by the public runtime (app:verify and tests/runtime.integration.cjs). This
// harness keeps Core's contract so business tests can check it from this
// package alone: input and output schemas, seed validation after every commit,
// read-only reads, the expected_version check, request_id and event_id replay,
// rollback of data, files and clock on failure, a clock that never moves
// backwards, the per-instance file budget, and reset to the loaded baseline.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const app = require('../app.json').app_id;
const tools = require('../tools.json');
const root = path.resolve(__dirname, '..');
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, root)]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, root)]));
const BUDGET = {assets:64, bytes:1048576};
// The package catalog's files, as Core loads them with the fixture.
const PACKAGE = Object.fromEntries(require('../contribution/assets.catalog.json').assets.map(a => {
  const bytes = require('node:fs').readFileSync(path.join(root, a.storage.path));
  return [a.asset_id, {filename:path.basename(a.storage.path), mime_type:a.mime_type, base64:bytes.toString('base64'), sha256:a.integrity.sha256,
    owner:{object_type:a.subjects[0].object_type, object_id:a.subjects[0].object_id}}];
}));
// Files stay available only while a document of the data refers to them.
function referenced(data, blobs) {
  const ids = new Set(data.applications.flatMap(a => [...a.photos, ...a.name_documents.flatMap(n => n.files)].map(f => f.asset_id)));
  return Object.fromEntries(Object.entries(blobs).filter(([id]) => ids.has(id)));
}
const coded = (code, message) => Object.assign(new Error(message), {code});
const clone = value => structuredClone(value);

// The file checks Core applies before it stores bytes.
function signature(bytes, type) {
  if (type === 'application/pdf') return /^%PDF-[12]\.[0-9]/.test(bytes.toString('ascii', 0, 8)) && /%%EOF\s*$/.test(bytes.toString('ascii'));
  if (type === 'text/plain') { try { return !new TextDecoder('utf-8', {fatal:true}).decode(bytes).includes('\0'); } catch { return false; } }
  if (type === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && bytes.toString('ascii', 12, 16) === 'IHDR';
  if (type === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes.at(-2) === 255 && bytes.at(-1) === 217;
  return false;
}
function assets(state) {
  return {
    read(id) {
      const blob = state.blobs[id];
      if (!blob) throw coded('not_available', 'Attachment is not available to this caller');
      return {filename:blob.filename, mime_type:blob.mime_type, base64:blob.base64, sha256:blob.sha256, media:{}};
    },
    add({object_type, object_id, files}) {
      const ids = [];
      for (const file of files) {
        const bytes = Buffer.from(file.base64, 'base64');
        if (bytes.toString('base64') !== file.base64) throw coded('invalid_attachment', 'Invalid attachment encoding');
        const sha = crypto.createHash('sha256').update(bytes).digest('hex');
        if (sha !== file.sha256 || !signature(bytes, file.mime_type)) throw coded('invalid_attachment', 'Attachment hash or format mismatch');
        // Core's commit check: an image declares its size, and a PNG's must match its header.
        const image = file.media?.image;
        if ((file.mime_type === 'image/png' && (image?.width !== bytes.readUInt32BE(16) || image?.height !== bytes.readUInt32BE(20))) ||
            (file.mime_type === 'image/jpeg' && !(Number.isInteger(image?.width) && Number.isInteger(image?.height)))) {
          throw coded('invalid_bundle', 'Asset bundle validation failed: dimensions');
        }
        const id = 'att-' + crypto.createHash('sha256').update(JSON.stringify([app, state.data.account_id, object_type, object_id, file.filename, sha])).digest('hex').slice(0, 40);
        if (ids.includes(id)) throw coded('invalid_attachment', 'Duplicate attachment');
        ids.push(id);
        state.blobs[id] = {filename:file.filename, mime_type:file.mime_type, base64:file.base64, sha256:sha, owner:{object_type, object_id}};
      }
      const blobs = Object.values(state.blobs);
      if (blobs.length > BUDGET.assets || blobs.reduce((n, b) => n + Buffer.from(b.base64, 'base64').length, 0) > BUDGET.bytes) {
        throw coded('invalid_bundle', 'Asset bundle validation failed: asset_count_limit or bundle_size');
      }
      return ids;
    }
  };
}

function fixture({logging = true, seed, binding, now} = {}) {
  const logs = [], bound = clone(binding || require('../fixtures/binding.json'));
  const initial = clone(seed || require('../fixtures/minimal.json'));
  let state = {data:initial, blobs:referenced(initial, clone(PACKAGE)), now:now || require('../fixtures/clock.json').initial_time,
    epoch:1, revision:0, receipts:{}};
  const context = (s, role = 'agent') => {
    const ctx = {app_id:app, role, virtual_now:s.now, binding:clone(bound), assets:assets(s)};
    // logging may also be a function, such as a logger that fails.
    if (logging) ctx.log = typeof logging === 'function' ? logging : (step, details = {}) => logs.push({step, details:clone(details)});
    return ctx;
  };
  function validate(s) {
    assert.ok(seedValid(s.data), 'Seed schema');
    plugin.validateSeed(context(s), s.data);
  }
  validate(state);
  let baseline = clone(state), seq = 0;
  // Every operation works on a copy, so a failure leaves data, files and clock as they were.
  function transaction(fn) {
    const work = clone(state), result = fn(work);
    state = work;
    return clone(result);
  }
  const version = () => ({epoch:state.epoch, revision:state.revision});
  return {
    get data() { return clone(state.data); },
    get blobs() { return clone(state.blobs); },
    get now() { return state.now; },
    get version() { return version(); },
    get logs() { return clone(logs); },
    get ctx() { return context(state); },
    // Infra's env.advance_time: no handler runs, only the clock and the revision move.
    at(time) {
      assert.ok(Date.parse(time) >= Date.parse(state.now), 'Clock cannot move backwards');
      if (Date.parse(time) > Date.parse(state.now)) { state.now = time; state.revision += 1; }
    },
    call(name, args = {}) {
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, 'Known tool: ' + name);
      const full = tool.read_only ? args : {expected_version:version(), request_id:'local-' + (++seq), ...args};
      return transaction(s => {
        if (!input.get(name)(full)) throw coded('invalid_arguments', 'Arguments do not match inputSchema of ' + name);
        const key = 'request:' + full.request_id, fingerprint = JSON.stringify({name, args:full});
        if (!tool.read_only && s.receipts[key]) {
          if (s.receipts[key].fingerprint !== fingerprint) throw coded('idempotency_conflict', 'The same request_id cannot identify different requests.');
          return {...s.receipts[key].result, duplicate:true};
        }
        if (!tool.read_only && (full.expected_version.epoch !== s.epoch || full.expected_version.revision !== s.revision)) {
          throw coded('stale_version', 'The observed version is stale; read the current state before retrying.');
        }
        const before = JSON.stringify([s.data, s.blobs]);
        const out = plugin.handleTool(context(s), clone(s.data), name, clone(full));
        s.data = out.data;
        validate(s);
        if (tool.read_only) assert.equal(JSON.stringify([s.data, s.blobs]), before, 'Read changed data: ' + name);
        else s.revision += 1;
        const result = {...out.result, status:tool.read_only ? 'ok' : 'committed', app_id:app, version:{epoch:s.epoch, revision:s.revision}};
        assert.ok(output.get(name)(result), 'Output schema: ' + name);
        if (!tool.read_only) s.receipts[key] = {fingerprint, result:clone(result)};
        return result;
      });
    },
    event(event) {
      return transaction(s => {
        if (!eventValid(event)) throw coded('invalid_arguments', 'Arguments do not match the event schema');
        const key = 'event:' + event.event_id, fingerprint = JSON.stringify(event);
        if (s.receipts[key]) {
          if (s.receipts[key].fingerprint !== fingerprint) throw coded('idempotency_conflict', 'The same event ID cannot identify different content.');
          return {...s.receipts[key].result, duplicate:true};
        }
        if (Date.parse(event.at) < Date.parse(s.now)) throw coded('invalid_event', 'The App virtual clock cannot move backwards.');
        s.now = event.at;
        s.data = plugin.applyEvent(context(s, 'infra'), clone(s.data), clone(event));
        validate(s);
        s.revision += 1;
        const result = {status:'committed', event_id:event.event_id, app_id:app, version:{epoch:s.epoch, revision:s.revision}};
        s.receipts[key] = {fingerprint, result:clone(result)};
        return result;
      });
    },
    // Infra's env.load_seed and env.reset: the loaded data, files and clock form the baseline.
    load(data, time = state.now) {
      transaction(s => {
        Object.assign(s, {data:clone(data), blobs:referenced(data, {...clone(PACKAGE), ...s.blobs}), now:time, epoch:s.epoch + 1, revision:0, receipts:{}});
        validate(s);
      });
      baseline = clone(state);
    },
    reset() {
      state = {...clone(baseline), epoch:state.epoch + 1, revision:0, receipts:{}};
    }
  };
}
module.exports = {fixture};
