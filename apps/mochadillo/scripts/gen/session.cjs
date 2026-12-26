'use strict';
// An in-process session on a copy of a seed for the generator's own checks: tool calls and events through the plugin
// at a given clock, refusals checked on a throwaway copy.
const c = require('../../src/common.cjs');
const plugin = require('../../plugin.cjs');
const model = require('../../src/model.cjs');
const {BINDING} = require('./engine.cjs');

function session(seed, clock) {
  let data = structuredClone(seed), now = clock, req = 0;
  const ctx = (at, role = 'agent') => Object.freeze({app_id:'mochadillo', run_id:'check', role, binding:structuredClone(BINDING), policy:{allow:[], constraints:{}},
    virtual_now:at});
  const s = {
    get data() { return data; },
    get now() { return now; },
    at(t) { if (c.parse(t) < c.parse(now)) throw new Error('Session clock would move backwards to ' + t); now = t; return s; },
    read(name, args = {}, at = now) { return plugin.handleTool(ctx(at), data, 'mochadillo.' + name, structuredClone(args)).result; },
    call(name, args = {}, at = now) {
      s.at(at);
      return plugin.handleTool(ctx(now), data, 'mochadillo.' + name, {...structuredClone(args), request_id:'check-' + (++req)}).result;
    },
    event(ev) {
      s.at(ev.at);
      plugin.applyEvent(ctx(ev.at, 'infra'), data, structuredClone(ev));
      return data;
    },
    // fn must throw this refusal code; the state is restored either way.
    refused(code, fn) {
      const saved = structuredClone(data), clockBefore = now;
      try {
        fn();
      } catch (e) {
        data = saved; now = clockBefore;
        if (e.code === code) return true;
        throw new Error('Expected ' + code + ', got ' + (e.code || '') + ' ' + e.message);
      }
      data = saved; now = clockBefore;
      throw new Error('Expected ' + code + ', but the call succeeded');
    },
    validate(at = now) { model.validateSeed(Object.freeze({app_id:'mochadillo', virtual_now:at, binding:BINDING}), data); }
  };
  return s;
}

module.exports = {session};
