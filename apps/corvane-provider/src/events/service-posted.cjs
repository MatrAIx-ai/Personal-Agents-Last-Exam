'use strict';
/*
 * Event service.posted. Payload, effect and errors: EVENTS in src/contract.cjs.
 * apply(ctx, data, event) -> data. ctx.virtual_now equals event.at while it runs; ctx.role is infra.
 * Throw not_found / invalid_input as listed; Core then validates the result (seed schema and
 * validateSeed), so the handler does not repeat those checks.
 */
const {fail, nextId, printDate, ID_PREFIX} = require('../contract.cjs');
const {isDate, localDate} = require('../engine/dates.cjs');
const {allIds} = require('../model.cjs');

function apply(ctx, data, event) {
  const p = event.payload;
  if (!data.members.some(m => m.id === p.member_id)) fail('not_found', 'No member has the ID ' + p.member_id + '.');
  if (!data.procedures.some(x => x.id === p.procedure_id)) fail('not_found', 'No procedure has the ID ' + p.procedure_id + '.');
  if (!isDate(p.date)) fail('invalid_input', 'The date ' + p.date + ' is not a calendar date.');
  const today = localDate(ctx.virtual_now, data.timezone);
  if (p.date > today) fail('invalid_input', 'The service date ' + printDate(p.date) + ' is after today, ' + printDate(today) + '.');
  data.services.push({
    id: nextId(ID_PREFIX.service, allIds(data)),
    member_id: p.member_id,
    date: p.date,
    procedure_id: p.procedure_id,
    ...(p.tooth == null ? {} : {tooth: p.tooth}),
    allowed_cents: p.allowed_cents,
    paid_cents: p.paid_cents,
    deductible_cents: p.deductible_cents ?? 0
  });
  return data;
}

module.exports = {apply};
