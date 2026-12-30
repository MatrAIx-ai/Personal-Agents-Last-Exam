'use strict';
// App-only transaction simulator for business tests and the fixture generator. It is not a second Core: real
// permissions, persistence, versions, idempotency and MCP are checked against the public runtime
// (tests/runtime.test.cjs and `npm run app:verify`). Where the App's behavior depends on a Core rule, the stand-in
// below copies that rule's observable outcome and says so:
//   - ctx.assets.read denies every parent type without a resource registration (only "document" has one);
//   - ctx.assets.add rejects bad base64, hash or format with invalid_attachment;
//   - a transaction that exceeds the 64-asset / 1 MiB instance budget fails with invalid_bundle;
//   - a failed call or event changes neither data, assets nor the clock.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const tools = require('../tools.json');

const root = path.resolve(__dirname, '..');
const schemaDir = path.join(root, 'schemas');
const seedValid = compile(require('../schemas/seed.schema.json'), schemaDir);
const eventValid = compile(require('../schemas/events.schema.json'), schemaDir);
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, root)]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, root)]));
const READABLE_PARENT_TYPES = ['document'];
const MAX_ASSETS = 64, MAX_BUNDLE_BYTES = 1048576;

const fail = (code, message) => { throw Object.assign(new Error(message), {code}); };
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
function formatMatches(bytes, type) {
  if (type === 'application/pdf') return bytes.length >= 20 && /^%PDF-[12]\.[0-9]/.test(bytes.toString('ascii', 0, 8)) && /%%EOF\s*$/.test(bytes.toString('ascii', Math.max(0, bytes.length - 1024)));
  if (type === 'text/plain') { try { return !new TextDecoder('utf-8', {fatal: true}).decode(bytes).includes('\0'); } catch { return false; } }
  return false;
}
// The smoke seed 'minimal' (two weeks before the defense) is what a fixture starts from unless a test names another.
const SMOKE = path.join(root, 'fixtures/smoke/minimal'), smoke = name => JSON.parse(fs.readFileSync(path.join(SMOKE, name + '.json'), 'utf8'));
function smokeAssets() {
  const catalog = smoke('catalog');
  const blobs = {};
  for (const asset of catalog.assets) blobs[asset.asset_id] = fs.readFileSync(path.join(SMOKE, asset.storage.path)).toString('base64');
  return {catalog, blobs};
}

// seed, binding, now: the history to load. assets: {catalog, blobs} as in an env.load_seed bundle (default: the smoke seed's).
function fixture({seed, binding, now, assets, logging = true, missing = []} = {}) {
  let data = structuredClone(seed || smoke('seed'));
  const {catalog, blobs} = assets || smokeAssets();
  let store = {};
  for (const asset of catalog.assets) {
    const subject = asset.subjects[0];
    store[asset.asset_id] = {object_type: subject.object_type, object_id: subject.object_id, available: !missing.includes(asset.asset_id),
      file: {filename: path.basename(asset.storage.path), mime_type: asset.mime_type, base64: blobs[asset.asset_id], sha256: asset.integrity.sha256, media: {}}};
  }
  const logs = [];
  const ctx = {app_id: 'regalia', role: 'agent', virtual_now: now || smoke('clock').initial_time,
    binding: structuredClone(binding || smoke('binding'))};
  if (logging) ctx.log = (step, details = {}) => logs.push({step, details: structuredClone(details)});
  ctx.assets = {
    read(id) {
      const asset = store[id];
      if (!asset || !READABLE_PARENT_TYPES.includes(asset.object_type)) fail('not_available', 'Attachment is not available to this caller');
      if (!asset.available) fail('unavailable', 'Attachment bytes are unavailable');
      return structuredClone(asset.file);
    },
    add({object_type, object_id, files}) {
      return files.map(file => {
        const bytes = Buffer.from(file.base64, 'base64');
        if (bytes.toString('base64') !== file.base64) fail('invalid_attachment', 'Invalid attachment encoding');
        if (sha(bytes) !== file.sha256 || !formatMatches(bytes, file.mime_type)) fail('invalid_attachment', 'Attachment hash or format mismatch');
        const id = 'att-' + sha(JSON.stringify([object_type, object_id, file.filename, file.sha256])).slice(0, 40);
        store[id] = {object_type, object_id, available: true, file: {filename: file.filename, mime_type: file.mime_type, base64: file.base64, sha256: file.sha256, media: {}}};
        return id;
      });
    }
  };
  function validate(value) {
    if (!seedValid(value)) fail('invalid_plugin_result', 'Data does not match schemas/seed.schema.json: ' + JSON.stringify(seedValid.errors || '').slice(0, 300));
    plugin.validateSeed(ctx, value);
  }
  validate(data);
  // Run fn against copies; commit only if it and all checks succeed.
  function transaction(fn) {
    const before = {store: structuredClone(store), now: ctx.virtual_now, data};
    try {
      const result = fn();
      const assetsNow = Object.values(store);
      if (assetsNow.length > MAX_ASSETS || assetsNow.reduce((n, a) => n + Buffer.from(a.file.base64, 'base64').length, 0) > MAX_BUNDLE_BYTES) {
        fail('invalid_bundle', 'Asset bundle validation failed: instance budget exceeded');
      }
      return result;
    } catch (error) {
      store = before.store;
      data = before.data;
      ctx.virtual_now = before.now;
      throw error;
    }
  }
  let seq = 0;
  return {
    ctx,
    get data() { return structuredClone(data); },
    patch(fn) { const next = structuredClone(data); fn(next); data = next; },   // generators only: no check, no revision
    get logs() { return structuredClone(logs); },
    get now() { return ctx.virtual_now; },
    // Test-side view of stored bytes, used to prove that no tool output contains them.
    assets(type) { return Object.entries(store).filter(([, a]) => !type || a.object_type === type).map(([asset_id, a]) => ({asset_id, ...structuredClone(a)})); },
    advance(time) {
      if (!(Date.parse(time) >= Date.parse(ctx.virtual_now))) fail('invalid_time', 'The App virtual clock cannot move backwards.');
      ctx.virtual_now = time;
    },
    call(name, args = {}) {
      return transaction(() => {
        const tool = tools.find(t => t.name === name);
        if (!tool) fail('permission_denied', 'Unknown tool ' + name);
        const full = tool.read_only ? args : {expected_version: {epoch: 1, revision: seq}, request_id: 'local-' + (seq + 1), ...args};
        if (!input.get(name)(full)) fail('invalid_arguments', 'Arguments do not match inputSchema: ' + name);
        const before = JSON.stringify(data), assetsBefore = JSON.stringify(store);
        const out = plugin.handleTool(ctx, structuredClone(data), name, structuredClone(full));
        validate(out.data);
        if (tool.read_only && (JSON.stringify(out.data) !== before || JSON.stringify(store) !== assetsBefore)) fail('invalid_plugin_result', 'Read tool attempted a business mutation');
        if (!tool.read_only) seq++;
        const result = {...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: 'regalia', version: {epoch: 1, revision: seq}};
        if (!output.get(name)(result)) fail('invalid_plugin_result', 'Result does not match outputSchema: ' + name + ' ' + JSON.stringify(output.get(name).errors || '').slice(0, 400));
        data = out.data;
        return structuredClone(out.result);
      });
    },
    event(event) {
      return transaction(() => {
        if (!eventValid(event)) fail('invalid_arguments', 'Arguments do not match the event schema');
        if (Date.parse(event.at) < Date.parse(ctx.virtual_now)) fail('invalid_event', 'The App virtual clock cannot move backwards.');
        // As in Core, the handler and validation observe the event's time; a rejection rolls the clock back.
        ctx.virtual_now = event.at;
        const out = plugin.applyEvent({...ctx, role: 'infra'}, structuredClone(data), structuredClone(event));
        validate(out);
        data = out;
        seq++;
        return structuredClone(data);
      });
    }
  };
}

// For the generators, which hold a document's whole file list from the start: show only the versions that exist at `when`.
function versionsAsOf(f, all, when) {
  f.patch(data => { data.documents.forEach(d => { const full = all.find(x => x.id === d.id); if (full) d.versions = full.versions.filter(v => Date.parse(v.at) <= Date.parse(when)); }); });
}

module.exports = {versionsAsOf, fixture, root, sha, smokeAssets};
