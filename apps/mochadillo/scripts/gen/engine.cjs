'use strict';
// The simulation engine: a time-ordered queue of steps applied to one data object through the App's own handlers
// (plugin.handleTool for Maren's App actions, plugin.applyEvent for store, program, sender and register events), the way
// Core runs them but without re-validating every step. Seeded App actions act as {via:'tool', request_id:'seed-<n>'},
// events as {via:'event', event_id:'seed-evt-<n>', actor}.
const c = require('../../src/common.cjs');
const plugin = require('../../plugin.cjs');

const MIN = 60e3, HOUR = 3600e3, DAY = 86400e3;
const BINDING = Object.freeze({people:[{person_id:'person-maren', name:'Maren Holt'}],
  accounts:[{app_id:'mochadillo', account_id:'acct-maren', owner_person_id:'person-maren'}, {app_id:'mail', account_id:'mail-maren', owner_person_id:'person-maren'}]});
const freeze = o => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {Object.freeze(o); for (const v of Object.values(o)) freeze(v);}
  return o;
};

class Engine {
  constructor(data, clockMs) {
    this.data = data;
    this.clockMs = clockMs;
    this.now = -Infinity;
    this.heap = [];
    this.seq = 0;
    this.requests = 0;
    this.events = 0;
    this.log = [];
  }
  ctx(at, role = 'agent') {
    return freeze({app_id:'mochadillo', run_id:'dataset', role, binding:structuredClone(BINDING), policy:{allow:[], constraints:{}}, virtual_now:c.iso(at)});
  }
  advance(at) {
    if (at < this.now) throw new Error('Clock would move backwards: ' + c.iso(at) + ' after ' + c.iso(this.now));
    this.now = at;
  }
  // Maren's own App action, stored as a tool call.
  tool(name, args, at) {
    this.advance(at);
    const full = {...structuredClone(args), request_id:'seed-' + (++this.requests)};
    try {
      return plugin.handleTool(this.ctx(at), this.data, 'mochadillo.' + name, full).result;
    } catch (e) {
      throw new Error('Tool ' + name + ' at ' + c.iso(at) + ' refused: ' + (e.code || '') + ' ' + e.message + ' args ' + JSON.stringify(args));
    }
  }
  read(name, args, at) {
    return plugin.handleTool(this.ctx(at), this.data, 'mochadillo.' + name, structuredClone(args)).result;
  }
  event(op, payload, at) {
    this.advance(at);
    const ev = {event_id:'seed-evt-' + (++this.events), at:c.iso(at), operation:'mochadillo.' + op, payload:structuredClone(payload)};
    try {
      plugin.applyEvent(this.ctx(at, 'infra'), this.data, ev);
    } catch (e) {
      throw new Error('Event ' + op + ' at ' + c.iso(at) + ' refused: ' + (e.code || '') + ' ' + e.message + ' payload ' + JSON.stringify(payload));
    }
    return ev;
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
  peek() { return this.heap[0] || null; }
  // Runs every step at or before untilMs. onStep(step) is called before each step (checkpoints).
  run(untilMs, onStep = null) {
    while (this.heap.length && this.heap[0].t <= untilMs) {
      const step = this.pop();
      if (onStep) onStep(step);
      if (step.t < this.now) throw new Error('Step ' + step.label + ' at ' + c.iso(step.t) + ' is before the engine clock ' + c.iso(this.now));
      try {
        step.fn(step.t);
      } catch (e) {
        e.message = '[' + step.label + ' @ ' + c.iso(step.t) + '] ' + e.message;
        throw e;
      }
    }
  }
}
const less = (a, b) => a.t < b.t || (a.t === b.t && a.seq < b.seq);

module.exports = {Engine, BINDING, MIN, HOUR, DAY};
