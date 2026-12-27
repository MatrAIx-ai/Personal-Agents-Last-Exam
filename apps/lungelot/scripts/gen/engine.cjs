'use strict';
// The generator's log runner: a time-ordered queue of steps applied to one data object. Member actions through the portal
// go through the App's own write handlers (plugin.handleTool, actor agent, request_id seed-<n>); desk scans, postings and
// club, trainer and guest events through plugin.applyEvent (actor infra, event_id seed-evt-<n> or the proposal's evt-41xx);
// records no operation creates are inserted directly with one seeded-direct entry per kind and local date, after settling
// the time rules due at that instant with the entry's own seed-direct- ID, as a handler would. Every committed call is
// kept in `log` so the calls after the default clock can be written to examples/schedule.json.
const c = require('../../src/common.cjs');
const model = require('../../src/model.cjs');
const plugin = require('../../plugin.cjs');
const rules = require('../../src/time-rules.cjs');
const {zone, ids} = c;

const freeze = o => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {Object.freeze(o); for (const v of Object.values(o)) freeze(v);}
  return o;
};
const less = (a, b) => a.t < b.t || (a.t === b.t && a.seq < b.seq);

class Engine {
  constructor(data, binding) {
    this.data = data;
    this.binding = binding;
    this.now = -Infinity;
    this.heap = [];
    this.seq = 0;
    this.requests = 0;
    this.events = 0;
    this.log = [];
  }
  ctx(at, role = 'agent') {
    return freeze({app_id:c.APP, run_id:'dataset', role, binding:structuredClone(this.binding), policy:{allow:[], constraints:{}}, virtual_now:zone.iso(at)});
  }
  advance(at) {
    if (at < this.now) throw new Error('The clock would move backwards: ' + zone.iso(at) + ' after ' + zone.iso(this.now));
    this.now = at;
  }
  // A member action through the portal (a write tool), stored as an agent call.
  tool(name, args, at) {
    this.advance(at);
    const request_id = 'seed-' + (++this.requests), full = {...structuredClone(args), request_id};
    let out;
    try {
      out = plugin.handleTool(this.ctx(at), this.data, c.PREFIX + name, full).result;
    } catch (e) {
      throw new Error('Tool ' + name + ' at ' + zone.iso(at) + ' refused: ' + (e.code || '') + ' ' + e.message + ' args ' + JSON.stringify(args));
    }
    this.log.push({type:'tool', at:zone.iso(at), request_id, tool:c.PREFIX + name, args:structuredClone(args)});
    return out;
  }
  // A read on the effective state (quotes before a quoted write).
  read(name, args, at) {
    return plugin.handleTool(this.ctx(at), this.data, c.PREFIX + name, structuredClone(args)).result;
  }
  event(op, payload, at, eventId = null) {
    this.advance(at);
    const ev = {event_id:eventId || 'seed-evt-' + (++this.events), at:zone.iso(at), operation:c.PREFIX + op, payload:structuredClone(payload)};
    try {
      plugin.applyEvent(this.ctx(at, 'infra'), this.data, structuredClone(ev));
    } catch (e) {
      throw new Error('Event ' + op + ' at ' + zone.iso(at) + ' refused: ' + (e.code || '') + ' ' + e.message + ' payload ' + JSON.stringify(payload));
    }
    this.log.push({type:'event', at:ev.at, event:ev});
    return ev;
  }
  // A seeded-direct insert: settle with the entry's own ID, then fn(data) stores the records and returns their IDs.
  direct(kind, at, fn) {
    this.advance(at);
    const [, party] = model.SEEDED_KINDS[kind], ctx = this.ctx(at, 'infra');
    const trace = c.eventTrace('seed-direct-' + kind + '-' + zone.localDate(at).replace(/-/g, ''), party);
    rules.settle(ctx, this.data, trace);
    const record_ids = fn(this.data);
    c.append(ctx, this.data, {trace, seeded:true, record_ids, change:kind === 'pt_session' ? 'pt_session.note_added' : kind + '.seeded'});
    return record_ids;
  }
  // Seed schema and validateSeed at an instant, as Core runs them.
  validate(at, seedValid) {
    if (!seedValid(this.data)) throw new Error('The state at ' + zone.iso(at) + ' does not match schemas/seed.schema.json: ' + JSON.stringify((seedValid.errors || []).slice(0, 3)));
    model.validateSeed(freeze({app_id:c.APP, virtual_now:zone.iso(at), binding:structuredClone(this.binding)}), this.data);
  }
  // ---- queue (binary heap on [t, seq]) ----
  push(t, label, fn) {
    if (!Number.isFinite(t)) throw new Error('Bad step time for ' + label);
    const node = {t, seq:++this.seq, label, fn}, h = this.heap;
    h.push(node);
    let i = h.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (less(h[p], h[i])) break;
      [h[p], h[i]] = [h[i], h[p]];
      i = p;
    }
    return node;
  }
  pop() {
    const h = this.heap, top = h[0], last = h.pop();
    if (h.length) {
      h[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < h.length && less(h[l], h[m])) m = l;
        if (r < h.length && less(h[r], h[m])) m = r;
        if (m === i) break;
        [h[m], h[i]] = [h[i], h[m]];
        i = m;
      }
    }
    return top;
  }
  // Runs every step at or before untilMs; onStep(step) runs before each step (checkpoints).
  run(untilMs, onStep = null) {
    while (this.heap.length && this.heap[0].t <= untilMs) {
      const step = this.pop();
      if (onStep) onStep(step);
      try {
        step.fn(step.t);
      } catch (e) {
        e.message = '[' + step.label + ' @ ' + zone.iso(step.t) + '] ' + e.message;
        throw e;
      }
    }
  }
}

module.exports = {Engine, ids};
