'use strict';
// Infra events (env.apply_event). The proposal's event operations plus the Mail delivery record. Payload schemas are
// built here so scripts/build-contracts.cjs and the handlers share one definition. Handlers arrive in a later stage of
// this version; until then every declared event returns not_implemented and changes nothing.
const { fail, ms } = require('./util.cjs');

const DECLARED = ['nam.ground_stop.issue', 'nam.ground_stop.extend', 'nam.ground_stop.cancel', 'nam.gdp.issue', 'nam.gdp.revise', 'nam.gdp.cancel',
  'nam.airport.close', 'nam.airport.reopen', 'nam.delay.update', 'nam.deicing.start', 'nam.deicing.end', 'nam.advisory.publish', 'nam.notification.delivery_recorded'];
const SCOPES = ['full', 'general_aviation_only', 'aircraft_type', 'carrier_subset', 'aircraft_category', 'other_partial'];

function PAYLOADS({ obj, str, ID, AIRPORT, TIME, TEXT, nullable }) {
  const MIN = { type: 'integer', minimum: 0, maximum: 1440 };
  const SCOPE = obj({ code: { enum: SCOPES }, qualifier: nullable(TEXT(300)), carrier: nullable(TEXT(10)) }, ['code']);
  return {
    'nam.ground_stop.issue': obj({ airport: AIRPORT, reason: str({ minLength: 1, maxLength: 300 }), start_time: TIME, end_time: TIME, program_id: ID, advisory_id: ID, scope: SCOPE }, ['airport', 'reason', 'end_time']),
    'nam.ground_stop.extend': obj({ airport: AIRPORT, program_id: ID, end_time: TIME, advisory_id: ID }, ['airport', 'program_id', 'end_time']),
    'nam.ground_stop.cancel': obj({ airport: AIRPORT, program_id: ID, advisory_id: ID }, ['airport', 'program_id']),
    'nam.gdp.issue': obj({ airport: AIRPORT, reason: str({ minLength: 1, maxLength: 300 }), program_start: TIME, program_end: TIME, avg_delay_min: MIN, max_delay_min: MIN, program_id: ID, advisory_id: ID },
      ['airport', 'reason', 'program_start', 'program_end', 'avg_delay_min', 'max_delay_min']),
    'nam.gdp.revise': obj({ airport: AIRPORT, program_id: ID, program_start: TIME, program_end: TIME, avg_delay_min: MIN, max_delay_min: MIN, reason: TEXT(300), advisory_id: ID }, ['airport', 'program_id']),
    'nam.gdp.cancel': obj({ airport: AIRPORT, program_id: ID, advisory_id: ID }, ['airport', 'program_id']),
    'nam.airport.close': obj({ airport: AIRPORT, reason: str({ minLength: 1, maxLength: 2000 }), start: TIME, reopen: TIME, closure_id: ID, scope: SCOPE }, ['airport', 'reason', 'start', 'reopen']),
    'nam.airport.reopen': obj({ airport: AIRPORT, closure_id: ID }, ['airport', 'closure_id']),
    'nam.delay.update': obj({ airport: AIRPORT, direction: { enum: ['arrival', 'departure'] }, reason: TEXT(300), min_delay_min: MIN, max_delay_min: MIN, trend: { enum: ['increasing', 'decreasing', 'steady'] } },
      ['airport', 'direction', 'min_delay_min', 'max_delay_min']),
    'nam.deicing.start': obj({ airport: AIRPORT }),
    'nam.deicing.end': obj({ airport: AIRPORT }),
    'nam.advisory.publish': obj({ advisory_id: ID, type: str(), facility: TEXT(40), issued: TIME, text_ref: TEXT(100) }, ['advisory_id']),
    'nam.notification.delivery_recorded': obj({ notification_id: ID, status: { enum: ['committed', 'rejected', 'unknown', 'halted'] }, code: nullable(str()), stop_run: { type: 'boolean' }, router_event_id: nullable(str()) })
  };
}
const handlers = {};
const EVENT_TYPES = Object.keys(handlers);
function applyEvent(ctx, data, event) {
  const h = handlers[event.operation];
  if (!h) fail('not_implemented', `${event.operation} is declared but not implemented in this version.`);
  if (ms(event.at) !== ms(ctx.virtual_now)) fail('invalid_event', 'Event time must be the virtual now.');
  return h(ctx, data, event);
}
module.exports = { applyEvent, EVENT_TYPES, DECLARED, PAYLOADS, SCOPES };
