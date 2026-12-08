'use strict';
// handleTool: Core's entry for the 22 operations. Dispatches by name to src/ops/ and first runs the
// checks every operation shares, so that handlers receive well-formed dates.
const {OPERATIONS, fail, fullName} = require('./contract.cjs');
const {isDate} = require('./engine/dates.cjs');

const modules = {
  practice: require('./ops/practice.cjs'),
  patients: require('./ops/patients.cjs'),
  benefits: require('./ops/benefits.cjs'),
  lookup: require('./ops/lookup.cjs'),
  totals: require('./ops/totals.cjs'),
  estimates: require('./ops/estimates.cjs'),
  claims: require('./ops/claims.cjs'),
  threads: require('./ops/threads.cjs'),
  documents: require('./ops/documents.cjs')
};

const handlers = new Map(OPERATIONS.map(op => {
  const handler = modules[op.module] && modules[op.module][op.handler];
  if (typeof handler !== 'function') throw new Error('No handler for ' + op.name);
  return [fullName(op.name), handler];
}));

// Date inputs, in the order their errors are reported, with the label a person sees.
const DATE_INPUTS = [
  ['date', 'Date'], ['date_of_birth', 'Date of birth'], ['from', 'From date'], ['to', 'To date'],
  ['planned_date', 'Planned date'], ['date_of_service', 'Date of service']
];

/**
 * Core has already checked the role's permission, the input schema, request_id and
 * expected_version. Handlers receive the business arguments only.
 * @returns {{data: object, result: object}}
 */
function handleTool(ctx, data, name, args) {
  const handler = handlers.get(name);
  if (!handler) fail('invalid_input', 'Unknown operation ' + name + '.');
  const input = {...args};
  delete input.request_id;
  delete input.expected_version;
  for (const [key, label] of DATE_INPUTS) {
    if (input[key] !== undefined && !isDate(input[key])) fail('invalid_input', label + ' is not a valid date; write it as YYYY-MM-DD.');
  }
  return handler(ctx, data, input);
}

module.exports = {handleTool};
