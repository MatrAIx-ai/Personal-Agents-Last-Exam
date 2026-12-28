'use strict';
/*
 * Event coverage.changed. Payload, effect and errors: EVENTS in src/contract.cjs.
 * apply(ctx, data, event) -> data. ctx.virtual_now equals event.at while it runs; ctx.role is infra.
 * Throw not_found / invalid_input as listed; Core then validates the result (seed schema and
 * validateSeed), so the handler does not repeat those checks.
 */
const {fail} = require('../contract.cjs');
const {isDate} = require('../engine/dates.cjs');

function apply(ctx, data, event) {
  const {member_id: memberId, terminated_on: terminatedOn} = event.payload;
  const member = data.members.find(m => m.id === memberId);
  if (!member) fail('not_found', 'No member has the ID ' + memberId + '.');
  if (!isDate(terminatedOn)) fail('invalid_input', 'The date ' + terminatedOn + ' is not a calendar date.');
  member.terminated_on = terminatedOn;
  return data;
}

module.exports = {apply};
