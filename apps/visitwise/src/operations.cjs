'use strict';
// handleTool dispatch. Core has already checked permissions, the input schema, request_id idempotency and
// expected_version; handlers receive a working copy and return {data, result}. Read handlers never mutate.
const search = require('./search.cjs');
const providers = require('./providers.cjs');
const household = require('./household.cjs');
const appointments = require('./appointments.cjs');
const reviews = require('./reviews.cjs');
const notices = require('./notices.cjs');
const specialties = require('./specialties.cjs');
const holds = require('./holds.cjs');
const booking = require('./booking.cjs');
const {APP, fail} = require('./common.cjs');

const READS = {
  'search': search.search,
  'providers.get': providers.get,
  'providers.availability': providers.availability,
  'practices.get': providers.practiceGet,
  'plans.list': providers.plansList,
  'household.get': household.get,
  'appointments.list': appointments.list,
  'appointments.get': appointments.get,
  'reviews.list': reviews.list,
  'notices.list': notices.list,
  'notices.outbound': notices.outbound,
  'specialties.list': specialties.list,
  'specialties.get': specialties.get,
  'holds.get': holds.get
};
const WRITES = {
  'slots.hold': holds.hold,
  'slots.release': holds.release,
  'appointments.book': booking.book,
  'saved.add': household.savedAdd,
  'saved.remove': household.savedRemove
};

function handleTool(ctx, data, name, args) {
  const action = typeof name === 'string' && name.startsWith(APP + '.') ? name.slice(APP.length + 1) : null;
  // request_id and expected_version belong to Core; business handlers never see them.
  const {request_id: _request, expected_version: _version, ...input} = args || {};
  if (action && Object.hasOwn(READS, action)) return {data, result: READS[action](ctx, data, input)};
  if (action && Object.hasOwn(WRITES, action)) return {data, result: WRITES[action](ctx, data, input)};
  fail('unknown_tool', 'Unknown business operation.');
}

module.exports = {handleTool, READS, WRITES};
