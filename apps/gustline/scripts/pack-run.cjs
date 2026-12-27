'use strict';
// Loads an evaluation pack into a running Gustline (through Infra, as a task does) and applies its real events
// in order up to a time. Used by the evidence captures and the layout run, so both show the same real state.
const path = require('node:path');
const pkg = path.resolve(__dirname, '..');

// Each write carries the version the previous reply returned (one snapshot at the start, not one per event).
const versions = new WeakMap();
async function call(infra, name, args) {
  if (!versions.has(infra)) versions.set(infra, (await infra.call('env.snapshot')).version);
  const r = await infra.call(name, {expected_version: versions.get(infra), ...args});
  if (!['committed', 'ready'].includes(r.status)) throw new Error(`${name}: ${r.status} ${r.message || ''}`);
  if (r.version) versions.set(infra, r.version); else versions.delete(infra);
  return r;
}
// The pack's state at `until`: its seed with its events up to then applied in order through Gustline's own event
// handlers (exactly what env.apply_event runs), checked with validateSeed. Loading that state with one
// env.load_seed is the same as replaying the events one by one through Core, which persists the 2 MB state on
// every event and takes many minutes.
function stateAt(name, until, {trim = false} = {}) {
  const plugin = require(path.join(pkg, 'plugin.cjs'));
  const dir = path.join(pkg, 'examples/packs', name), {virtual_now, events} = require(path.join(dir, 'events.json'));
  const binding = require(path.join(dir, 'binding.json')), limit = until ? Date.parse(until) : -Infinity, rest = [];
  let data = structuredClone(require(path.join(dir, 'seed.json'))), now = virtual_now;
  for (const e of events) {
    if (Date.parse(e.at) > limit) { rest.push(e); continue; }
    data = plugin.applyEvent({app_id: 'gustline', role: 'infra', virtual_now: e.at, binding}, data, structuredClone(e));
    now = e.at;
  }
  if (until && Date.parse(until) > Date.parse(now)) now = until;
  // With trim, forecasts are kept as a seed keeps them (the last 36 hours, and those a notice came from), so a
  // state late in a week stays under the 2 MiB env.load_seed request.
  if (trim) {
    // As scripts/real-packs.cjs does: whole, the current and previous forecast of each source for each zone; a forecast
    // a notice came from keeps its values without words or text products.
    const fired = new Set(data.notifications.map(n => n.source && n.source.id)), keep = new Set(), seen = new Map();
    for (const i of [...data.issuances].sort((a, b) => Date.parse(b.issued_at) - Date.parse(a.issued_at))) {
      const k = i.zone_id + '|' + i.provider, n = seen.get(k) || 0;
      if (n < 2 && Date.parse(i.issued_at) > Date.parse(now) - 36 * 3600e3) keep.add(i.issuance_id);
      seen.set(k, n + 1);
    }
    data.issuances = data.issuances.filter(i => keep.has(i.issuance_id) || fired.has(i.issuance_id))
      .map(i => (keep.has(i.issuance_id) ? i : {...i, products: [], daily: i.daily.map(({headline, day_text, night_text, ...d}) => d)}));
  }
  plugin.validateSeed({app_id: 'gustline', role: 'infra', virtual_now: now, binding}, data);
  return {data, binding, now, rest};
}
// Returns the events still to come, so a caller can apply the next ones step by step.
async function loadPack(infra, name, until, options) {
  const {data, binding, now, rest} = stateAt(name, until, options);
  await call(infra, 'env.load_seed', {data, binding, virtual_now: now, request_id: `load-${name}-${now}`});
  return rest;
}
// After a write through another connection (the pages), the next call reads the version again.
const applyEvent = (infra, event) => { versions.delete(infra); return call(infra, 'env.apply_event', {event}); };

module.exports = {loadPack, applyEvent, stateAt};
