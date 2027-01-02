'use strict';
// App-only transaction simulator for business tests and the fixture generator. It is not a second Core: real
// permissions, persistence, versions, idempotency and MCP are checked against the public runtime
// (tests/runtime.test.cjs and `npm run app:verify`). Where the App's behaviour depends on a Core rule, the
// stand-in below copies that rule's observable outcome and says so:
//   - arguments and event payloads are checked against tools.json and the event schema (invalid_arguments);
//   - an event whose time is before the clock is rejected (invalid_event), and handlers observe the event time;
//   - a write needs the current expected_version (stale_version); a repeated request_id with the same arguments
//     returns the first result marked duplicate, with other arguments idempotency_conflict;
//   - a repeated event_id with the same content returns the first receipt, with other content idempotency_conflict;
//   - a read that changes data is invalid_plugin_result; data must match the seed schema and validateSeed;
//   - a failed call or event changes neither data nor the clock;
//   - files: ctx.assets.add stores an event's files (checking each SHA-256; a JPEG without its width and height in
//     media.image fails as Core's bundle check fails it, invalid_bundle) and returns their IDs, and ctx.assets.read
//     returns a stored file, or not_available when the App's assetReferences does not relate it to its record or the
//     fixture is made with files: 'denied' (as Core does when the task policy does not allow the read tool registered
//     for the file's record). The IDs are the record's ID and the
//     file's kind (doc-1-pdf, nt-6-photo), as the dataset generator writes them; Core's own IDs differ, and the App
//     keeps whichever ID it is given. A failed call or event stores no file.
const {compile} = require('./schema-validator.cjs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const tools = require('../tools.json');

const root = path.resolve(__dirname, '..');
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, root)]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, root)]));
const fail = (code, message) => { throw Object.assign(new Error(message), {code}); };
const fs = require('node:fs');
const crypto = require('node:crypto');
const sha256 = b64 => crypto.createHash('sha256').update(Buffer.from(b64, 'base64')).digest('hex');
// The files of a seed directory, from its catalog.json and assets/: {asset_id: {filename, mime_type, base64, sha256, media}}.
function seedFiles(dir) {
  const catalogFile = path.join(dir, 'catalog.json');
  if (!fs.existsSync(catalogFile)) return {};
  return Object.fromEntries(JSON.parse(fs.readFileSync(catalogFile, 'utf8')).assets.map(a => {
    const base64 = fs.readFileSync(path.join(dir, a.storage.path)).toString('base64');
    return [a.asset_id, {filename: path.basename(a.storage.path), mime_type: a.mime_type, base64, sha256: sha256(base64), media: a.media || {}}];
  }));
}

function fixture({seed, binding, now, logging = false, files: fileStore} = {}) {
  let data = structuredClone(seed || require('../fixtures/smoke/steady/seed.json'));
  let stored = new Map(Object.entries(fileStore === 'denied' || fileStore === undefined ? (seed ? {} : seedFiles(path.join(root, 'fixtures/smoke/steady'))) : fileStore));
  const logs = [];
  const ctx = {app_id: 'porchlight', run_id: 'local', role: 'agent', virtual_now: now || require('../fixtures/smoke/steady/clock.json').initial_time,
    binding: structuredClone(binding || require('../fixtures/smoke/steady/binding.json'))};
  if (logging) ctx.log = (step, details = {}) => logs.push({step, details: structuredClone(details)});
  ctx.assets = {
    add({object_type, object_id, files}) {
      return files.map((file, k) => {
        if (sha256(file.base64) !== file.sha256) fail('invalid_attachment', 'Attachment hash or format mismatch');
        const image = file.media && file.media.image;
        if (file.mime_type.startsWith('image/') && !(image && Number.isInteger(image.width) && Number.isInteger(image.height))) fail('invalid_bundle', 'image_metadata');
        const id = object_id + '-' + (file.mime_type === 'application/pdf' ? 'pdf' : 'photo') + (k ? '-' + (k + 1) : '');
        stored.set(id, {filename: file.filename, mime_type: file.mime_type, base64: file.base64, sha256: file.sha256, media: structuredClone(file.media || {}), object_type, object_id});
        return id;
      });
    },
    read(id) {
      const file = stored.get(id);
      if (!file || fileStore === 'denied' || !plugin.assetReferences(data).some(r => r.asset_id === id)) fail('not_available', 'Attachment is not available to this caller');
      return {filename: file.filename, mime_type: file.mime_type, base64: file.base64, sha256: file.sha256, media: structuredClone(file.media || {})};
    }
  };
  function validate(value) {
    if (!seedValid(value)) fail('invalid_seed', 'Data does not match schemas/seed.schema.json');
    plugin.validateSeed(ctx, value);
  }
  validate(data);
  let revision = 0;
  const receipts = new Map();
  function transaction(fn) {
    const before = {now: ctx.virtual_now, data, stored: new Map(stored)};
    try {
      return fn();
    } catch (error) {
      data = before.data;
      ctx.virtual_now = before.now;
      stored = before.stored;
      throw error;
    }
  }
  let seq = 0;
  const api = {
    ctx,
    get data() { return structuredClone(data); },
    get logs() { return structuredClone(logs); },
    get now() { return ctx.virtual_now; },
    // The stored files: {asset_id: {filename, mime_type, base64, sha256, object_type, object_id}}.
    get files() { return Object.fromEntries([...stored].map(([id, f]) => [id, {...f}])); },
    get version() { return {epoch: 1, revision}; },
    // env.advance_time: moves the clock only; no handler runs.
    advance(time) {
      if (!(Date.parse(time) >= Date.parse(ctx.virtual_now))) fail('invalid_time', 'The App virtual clock cannot move backwards.');
      if (Date.parse(time) > Date.parse(ctx.virtual_now)) { ctx.virtual_now = time; revision++; }
    },
    // A tool call. Writes get the current version and a fresh request ID unless the caller gives them.
    call(name, args = {}) {
      return transaction(() => {
        const tool = tools.find(t => t.name === name);
        if (!tool) fail('permission_denied', 'Unknown tool ' + name);
        const full = tool.read_only ? args : {expected_version: {epoch: 1, revision}, request_id: 'local-' + (++seq), ...args};
        if (!input.get(name)(full)) fail('invalid_arguments', 'Arguments do not match inputSchema: ' + name);
        if (!tool.read_only) {
          const prior = receipts.get('request:' + full.request_id), fingerprint = JSON.stringify({name, args: full});
          if (prior) {
            if (prior.fingerprint !== fingerprint) fail('idempotency_conflict', 'The same request_id cannot identify different requests.');
            return {...structuredClone(prior.result), duplicate: true};
          }
          if (full.expected_version.epoch !== 1 || full.expected_version.revision !== revision) fail('stale_version', 'The observed version is stale.');
        }
        const before = JSON.stringify(data);
        const out = plugin.handleTool(Object.freeze({...ctx}), structuredClone(data), name, structuredClone(full));
        if (tool.read_only && JSON.stringify(out.data) !== before) fail('invalid_plugin_result', 'Read tool attempted a business mutation');
        validate(out.data);
        if (!tool.read_only) revision++;
        const result = {...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: 'porchlight', version: {epoch: 1, revision}};
        if (!output.get(name)(result)) fail('invalid_plugin_result', 'Result does not match outputSchema: ' + name + ' ' + JSON.stringify(out.result).slice(0, 400));
        data = out.data;
        if (!tool.read_only) receipts.set('request:' + full.request_id, {fingerprint: JSON.stringify({name, args: full}), result: structuredClone(out.result)});
        return structuredClone(out.result);
      });
    },
    // env.apply_event.
    event(event) {
      return transaction(() => {
        if (!eventValid(event)) fail('invalid_arguments', 'Arguments do not match the event schema');
        const prior = receipts.get('event:' + event.event_id);
        if (prior) {
          if (prior.fingerprint !== JSON.stringify(event)) fail('idempotency_conflict', 'The same event ID cannot identify different content.');
          return {...structuredClone(prior.result), duplicate: true};
        }
        if (Date.parse(event.at) < Date.parse(ctx.virtual_now)) fail('invalid_event', 'The App virtual clock cannot move backwards.');
        ctx.virtual_now = event.at;
        const out = plugin.applyEvent(Object.freeze({...ctx, role: 'infra'}), structuredClone(data), structuredClone(event));
        validate(out);
        data = out;
        revision++;
        const result = {status: 'committed', event_id: event.event_id};
        receipts.set('event:' + event.event_id, {fingerprint: JSON.stringify(event), result});
        return structuredClone(result);
      });
    }
  };
  return api;
}

module.exports = {fixture, root, seedFiles};
