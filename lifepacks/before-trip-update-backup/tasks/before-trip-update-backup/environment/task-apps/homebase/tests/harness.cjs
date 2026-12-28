'use strict';
// Calls the plugin's hooks directly on the package's own small fixture. The runtime's checks cover MCP, versions and storage.
const plugin = require('../plugin.cjs');
const copy = (value) => JSON.parse(JSON.stringify(value));
function fixture(now = '2026-11-18T10:00:00-07:00') {
  const f = { data: copy(require('../fixtures/minimal.json')) };
  const ctx = { virtual_now: now, binding: copy(require('../fixtures/binding.json')) };
  plugin.validateSeed(ctx, f.data);
  const app = require('../app.json').app_id;
  f.call = (name, args = {}) => { const r = plugin.handleTool(ctx, copy(f.data), `${app}.${name}`, args); f.data = r.data; plugin.validateSeed(ctx, f.data); return r.result; };
  f.event = (event) => { f.data = plugin.applyEvent(ctx, copy(f.data), copy(event)); plugin.validateSeed(ctx, f.data); };
  f.at = (time) => { ctx.virtual_now = time; };
  return f;
}
module.exports = { fixture };
