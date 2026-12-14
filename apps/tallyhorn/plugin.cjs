'use strict';
// The App's entry points. Seeds may be stored in the compact form (src/compact.cjs): every entry point reads the full
// form, and a write or event hands Core back the canonical compact form. A read hands back the data it was given.
const model = require('./src/model.cjs'), operations = require('./src/operations.cjs'), events = require('./src/events.cjs');
const {expand, compact} = require('./src/compact.cjs');
const READS = new Set(require('./tools.json').filter(t => t.read_only).map(t => t.name));
module.exports = {
  ...model, ...operations, ...events,
  validateSeed: (ctx, data) => model.validateSeed(ctx, expand(data)),
  records: data => model.records(expand(data)),
  objects: data => model.objects(expand(data)),
  handleTool(ctx, data, name, args) {
    const out = operations.handleTool(ctx, expand(data), name, args);
    return READS.has(name) ? {...out, data} : {...out, data: compact(out.data)};
  },
  applyEvent: (ctx, data, event) => compact(events.applyEvent(ctx, expand(data), event)),
};
