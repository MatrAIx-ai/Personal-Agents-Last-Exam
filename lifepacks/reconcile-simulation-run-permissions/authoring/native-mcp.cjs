'use strict';
// Entry point in a private staging directory. Keep Core's transport, tool
// discovery, state store and audit. Apply CP21 policy only to the Files App.
const assert = require('node:assert/strict');
const core = require('./core/runtime.cjs');
const {scope} = require('../cp21/permissions.cjs');
const {eventBundle} = require('../cp21/task-support.cjs');
const events = require('../cp21/releases.json');
const create = core.createRuntime;
core.createRuntime = options => {
  const model = scope(create(options), []); // use native read-only Benchline discovery
  const execute = model.execute;
  model.execute = (state, role, name, args, opts) => {
    if (role === 'infra' && name === 'env.apply_event' && state.app_id === 'files') {
      const row = events.find(x => x.event.event_id === args.event?.event_id);
      assert(row, 'unscheduled release');
      assert.deepEqual(args.event, row.event);
      assert(!Object.hasOwn(args, 'bundle'));
      args = {...args, bundle: eventBundle(state, row.event, row.content)};
    }
    return execute(state, role, name, args, opts);
  };
  return model;
};
require('./core/mcp.cjs').main();
