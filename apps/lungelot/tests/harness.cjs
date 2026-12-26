'use strict';
// App-only transaction simulator with Core's semantics: input and output schemas, expected_version, request_id replay
// (stored receipt, handler not run), reads that cannot change data, events that move the clock only when they commit,
// event_id replay, the seed schema and validateSeed on every resulting state, a deep-frozen ctx and a stand-in ctx.assets
// with Core's add/read contract. Codes follow runtime/core/runtime.cjs: a schema failure after a call is invalid_event,
// validateSeed's own throw passes through (invalid_seed), an uncoded throw is internal_error. It requires nothing outside
// the package (app:verify runs the tests from a copy without runtime/).
const assert = require('node:assert/strict');
const path = require('node:path');
const crypto = require('node:crypto');
const c = require('../src/common.cjs');
const root = path.resolve(__dirname, '..');
const T = (day, time) => c.zone.iso(c.zone.atLocal(day, time));
const refusal = (code, message) => Object.assign(new Error(message), {code});
const freeze = o => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {Object.freeze(o); for (const v of Object.values(o)) freeze(v);}
  return o;
};

let contracts = null;
function load() {
  if (!contracts) {
    const tools = require('../tools.json'), schemas = path.join(root, 'schemas');
    contracts = {plugin:require('../plugin.cjs'), app:require('../app.json').app_id, eventTypes:require('../app.json').event_types,
      tools:new Map(tools.map(t => [t.name, t])), seed:c.compile(require('../schemas/seed.schema.json'), schemas),
      event:c.compile(require('../schemas/events.schema.json'), schemas),
      input:new Map(tools.map(t => [t.name, c.compile(t.inputSchema, root)])), output:new Map(tools.map(t => [t.name, c.compile(t.outputSchema, root)]))};
  }
  return contracts;
}

// Core's attachment checks (runtime/core/assets.cjs decode and mimeMatches, for the note types the App declares).
function decode(value) {
  if (typeof value !== 'string' || value.length > 1398104 || value.length % 4 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) throw new Error('Invalid canonical base64');
  const b = Buffer.from(value, 'base64');
  if (b.toString('base64') !== value) throw new Error('Invalid canonical base64');
  return b;
}
function mimeMatches(b, type) {
  if (type === 'application/pdf') return b.length >= 20 && /^%PDF-[12]\.[0-9]/.test(b.toString('ascii', 0, 8)) && /%%EOF\s*$/.test(b.toString('ascii', Math.max(0, b.length - 1024)));
  if (type === 'image/png') return b.length >= 33 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && b.toString('ascii', 12, 16) === 'IHDR';
  if (type === 'image/jpeg') return b.length > 4 && b[0] === 255 && b[1] === 216 && b[2] === 255 && b[b.length - 2] === 255 && b[b.length - 1] === 217;
  return false;
}
// A stand-in for ctx.assets (runtime/core/attachment-context.cjs): the same IDs, checks and codes. Changes go to a working
// copy that the caller keeps only when the call commits.
function assetStore(store, accountId) {
  return {
    read(id) {
      const a = store.catalog.find(x => x.asset_id === id);
      if (!a) throw refusal('not_available', 'Attachment is not available to this caller');
      return {filename:a.filename, mime_type:a.mime_type, base64:store.blobs[id], sha256:a.sha256, media:structuredClone(a.media)};
    },
    add({object_type, object_id, files}) {
      if (!/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/.test(object_id) || typeof object_type !== 'string' || !object_type.length || object_type.length > 100 ||
        !Array.isArray(files) || !files.length || files.length > 8) throw refusal('invalid_arguments', 'Invalid attachment parent or file count');
      const out = [];
      for (const file of files) {
        if (typeof file.filename !== 'string' || !file.filename.length || file.filename.length > 160 || /[\\/\x00-\x1f\x7f]/.test(file.filename) ||
          ['.', '..'].includes(file.filename)) throw refusal('invalid_arguments', 'Invalid attachment filename');
        let bytes;
        try {bytes = decode(file.base64);} catch {throw refusal('invalid_attachment', 'Invalid attachment encoding');}
        const sha = crypto.createHash('sha256').update(bytes).digest('hex');
        if (sha !== file.sha256 || !mimeMatches(bytes, file.mime_type)) throw refusal('invalid_attachment', 'Attachment hash or format mismatch');
        const id = 'att-' + crypto.createHash('sha256').update(JSON.stringify([c.APP, accountId, object_type, object_id, file.filename, sha])).digest('hex').slice(0, 40);
        if (out.includes(id)) throw refusal('invalid_attachment', 'Duplicate attachment');
        out.push(id);
        const old = store.catalog.find(a => a.asset_id === id);
        if (old) {
          if (old.sha256 !== sha || old.mime_type !== file.mime_type || JSON.stringify(old.media) !== JSON.stringify(file.media || {})) throw refusal('invalid_attachment', 'Attachment metadata conflict');
          continue;
        }
        store.catalog.push({asset_id:id, object_type, object_id, filename:file.filename, mime_type:file.mime_type, bytes:bytes.length, sha256:sha, media:structuredClone(file.media || {})});
        store.blobs[id] = file.base64;
      }
      return out;
    }
  };
}

// The fixture the tests start from: fixtures/minimal.json, the in_club_or_mail variant file, or an earlier state from the
// builder (until: one of scripts/minimal-fixture.cjs UNTIL). patch(data) edits the copy before it is validated.
function initialData({until, variant}) {
  if (until) return require('../scripts/minimal-fixture.cjs').build({until, variant:variant || null});
  if (variant) {
    if (variant !== 'in_club_or_mail') throw new Error('Unknown fixture variant ' + variant);
    return structuredClone(require('../fixtures/variant-in-club-or-mail.json'));
  }
  return structuredClone(require('../fixtures/minimal.json'));
}

function fixture({patch = null, clock = null, until = null, variant = null, logging = false} = {}) {
  const L = load(), binding = require('../fixtures/binding.json'), logs = [];
  let data = initialData({until, variant}), now = clock || until || require('../fixtures/clock.json').initial_time;
  let assets = {catalog:[], blobs:{}};
  const ctx = (role = 'agent', at = now, store = null) => {
    const value = {app_id:L.app, run_id:'test', role, binding:structuredClone(binding), policy:{allow:[...L.tools.keys()], constraints:{}}, virtual_now:at};
    if (logging) value.log = (step, details = {}) => logs.push({step, details:structuredClone(details)});
    if (store) value.assets = assetStore(store, data.account_id);
    return freeze(value);
  };
  // Core's validateData: the seed schema (code given by the caller), then validateSeed, which throws its own code.
  const validate = (value, at = now, code = 'invalid_seed') => {
    if (!L.seed(value)) throw refusal(code, 'Data does not match schemas/seed.schema.json');
    L.plugin.validateSeed(ctx('agent', at), value);
  };
  const coded = e => {if (!e.code) e.code = 'internal_error'; return e;};
  if (patch) patch(data);
  validate(data);
  const version = {epoch:1, revision:0}, receipts = new Map(), events = new Map();
  const f = {
    ctx, version, T,
    get data() {return structuredClone(data);},
    get now() {return now;},
    get assets() {return structuredClone(assets);},
    get logs() {return structuredClone(logs);},
    snapshot() {return {data:structuredClone(data), virtual_now:now, version:{...version}, assets:structuredClone(assets)};},
    // Writes get expected_version and a fresh request_id unless the test passes them.
    call(name, args = {}) {
      const tool = L.tools.get(name);
      assert.ok(tool, 'Known tool ' + name);
      const full = tool.read_only ? args : {expected_version:{...version}, request_id:'req-' + (receipts.size + 1) + '-' + version.revision, ...args};
      if (!L.input.get(name)(full)) throw refusal('invalid_arguments', 'Arguments do not match the inputSchema of ' + name);
      if (!tool.read_only) {
        const fp = JSON.stringify({name, args:full}), prior = receipts.get(full.request_id);
        if (prior) {
          if (prior.fp !== fp) throw refusal('idempotency_conflict', 'The same request_id cannot identify different requests.');
          return {...structuredClone(prior.result), duplicate:true};
        }
        if (full.expected_version.epoch !== version.epoch || full.expected_version.revision !== version.revision) throw refusal('stale_version', 'The observed version is stale.');
      }
      const before = JSON.stringify(data), store = structuredClone(assets);
      let out;
      try {
        out = L.plugin.handleTool(ctx('agent', now, store), structuredClone(data), name, structuredClone(full));
        if (tool.read_only && (JSON.stringify(out.data) !== before || JSON.stringify(store) !== JSON.stringify(assets))) throw refusal('invalid_plugin_result', 'Read tool attempted a business mutation');
        validate(out.data, now, 'invalid_event');
      } catch (e) {throw coded(e);}
      const next = {epoch:version.epoch, revision:version.revision + (tool.read_only ? 0 : 1)};
      const result = {...out.result, status:tool.read_only ? 'ok' : 'committed', app_id:L.app, version:next};
      if (!L.output.get(name)(result)) throw refusal('invalid_plugin_result', 'Result does not match the outputSchema of ' + name);
      version.revision = next.revision;
      data = out.data;
      assets = store;
      if (!tool.read_only) receipts.set(full.request_id, {fp:JSON.stringify({name, args:full}), result:structuredClone(result)});
      return structuredClone(result);
    },
    // The result Core returns for a call: the committed result, or {status, message, applied: false, version} for a refusal.
    attempt(name, args = {}) {
      try {return f.call(name, args);} catch (e) {
        if (!e.code) throw e;
        return {status:e.code, message:e.code === 'internal_error' ? 'App handler failed' : e.message, applied:false, version:{...version},
          ...(e.code === 'stale_version' ? {current_version:{...version}} : {})};
      }
    },
    // env.apply_event: schema, declared type, event_id replay, clock not backwards; the clock moves only when it commits.
    event(ev) {
      if (!L.event(ev)) throw refusal('invalid_arguments', 'The event does not match schemas/events.schema.json');
      if (!L.eventTypes.includes(ev.operation)) throw refusal('invalid_event', 'Undeclared event type');
      const fp = JSON.stringify(ev);
      if (events.has(ev.event_id)) {
        if (events.get(ev.event_id) !== fp) throw refusal('idempotency_conflict', 'The same event ID cannot identify different content.');
        return {duplicate:true};
      }
      if (Date.parse(ev.at) < Date.parse(now)) throw refusal('invalid_event', 'The App virtual clock cannot move backwards.');
      const store = structuredClone(assets);
      let out;
      try {
        out = L.plugin.applyEvent(ctx('infra', ev.at, store), structuredClone(data), structuredClone(ev));
        validate(out, ev.at, 'invalid_event');
      } catch (e) {throw coded(e);}
      now = ev.at;
      data = out;
      assets = store;
      version.revision++;
      events.set(ev.event_id, fp);
      return {status:'committed', event_id:ev.event_id, version:{...version}};
    },
    // env.advance_time: the clock only (nothing fires), then validateSeed at the new clock as Core's next request runs it.
    advance(at) {
      assert.ok(Date.parse(at) >= Date.parse(now), 'The clock cannot move backwards');
      validate(data, at);
      if (Date.parse(at) > Date.parse(now)) version.revision++;
      now = at;
    }
  };
  return f;
}
// fn must refuse with this code and leave data, assets, clock and version unchanged.
function refused(f, code, fn) {
  const before = f.snapshot();
  assert.throws(fn, e => e.code === code, 'Expected ' + code);
  assert.deepEqual(f.snapshot(), before);
}

module.exports = {fixture, refused, T, load};
