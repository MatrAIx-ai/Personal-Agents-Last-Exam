'use strict';
// Core calls handleTool with a working copy of the data and expects { data, result }.
// Refusals are thrown with a code (see util.fail); Core then leaves the data unchanged.
const { fail } = require('./util.cjs');
const { settle } = require('./settle.cjs');

const handlers = {
  ...require('./search.cjs').tools,
  ...require('./tours.cjs').tools,
  ...require('./applications.cjs').tools,
  ...require('./account.cjs').tools,
  ...require('./saved-searches.cjs').tools,
  ...require('./favorites.cjs').tools,
  ...require('./messages.cjs').tools,
  ...require('./renewals.cjs').tools,
  ...require('./offers.cjs').tools,
  ...require('./notice.cjs').tools,
};
// Tools without expected_version are reads. The catalog in tools.json says the same thing;
// tests/business.test.cjs checks the two agree.
const writes = new Set(require('../tools.json').filter(tool => !tool.read_only).map(tool => tool.name));

function handleTool(ctx, data, name, args) {
  const handler = handlers[name];
  if (!handler) fail('not_found', 'Unknown tool ' + name + '.');
  if (writes.has(name)) settle(ctx, data, { type: 'request', id: args.request_id });
  return { data, result: handler(ctx, data, args) };
}

module.exports = { handleTool, handlers };
