'use strict';
// The feature areas. Each module exports:
//   reads, writes   tool name (without the app prefix) -> (ctx, data, args) => result; a write changes `data` in place
//   events          operation (without the app prefix) -> (ctx, data, event) => data
//   validate(data, helpers)   throws invalid_seed (through helpers.bad) for records the schema cannot judge
const AREAS = [require('./activity.cjs'), require('./body.cjs'), require('./meals.cjs'), require('./reports.cjs'), require('./sharing.cjs'), require('./cycle.cjs')];
const merge = key => {
  const out = {};
  for (const a of AREAS) for (const [name, handler] of Object.entries(a[key] || {})) {
    if (Object.hasOwn(out, name)) throw new Error('Two areas define ' + name);
    out[name] = handler;
  }
  return out;
};
module.exports = {reads: merge('reads'), writes: merge('writes'), events: merge('events'),
  validate(data, helpers) { for (const a of AREAS) if (a.validate) a.validate(data, helpers); }};
