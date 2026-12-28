'use strict';
// Incoming events (Infra only, through Core's env.apply_event). Core validates
// the envelope against schemas/events.schema.json, deduplicates event_id and
// keeps the run clock from moving back. Here each event is matched to one
// flight by flight number and service date, against the schedule as the run
// sees it, so it reaches bookings made during the run. No matching flight, more
// than one match (a flight number shared by several connections that day), a
// flight that already departed or is already cancelled change no business
// state: the event commits only an App record in event_records that keeps the
// refusal reason. An event older than the last applied event for the same
// flight and date is rejected with nothing written.
const { fail, copy, newYorkInstant, hhmm, log } = require('./common.cjs');
const K = require('./catalog.cjs');
const L = require('./live.cjs');

const EVENT_TYPES = ['heronwing.flight.schedule_changed', 'heronwing.flight.cancelled', 'heronwing.fare.changed'];
const HHMM = { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' };
const REF = {
  flight_number: { type: 'string', pattern: '^HWA \\d{1,4}( \\+ HWA \\d{1,4})*$' },
  service_date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
};
const obj = properties => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const PAYLOADS = {
  'heronwing.flight.schedule_changed': obj({ ...REF, new_depart_local: HHMM, new_arrive_local: HHMM }),
  'heronwing.flight.cancelled': obj({ ...REF, reason: { type: 'string', minLength: 1, maxLength: 80 } }),
  'heronwing.fare.changed': obj({ ...REF, product_id: { enum: ['main', 'extra_legroom', 'first'] }, total_cents: { anyOf: [{ type: 'integer', minimum: 0, maximum: 10000000 }, { type: 'null' }] } }),
};
// Modeled rule after the US DOT automatic refund rule (14 CFR part 260): on a
// domestic itinerary a departure or arrival change of 3 hours or more is a
// significant change.
const SIGNIFICANT_MINUTES = 180;

function significantChange(f, newDep, newArr) {
  const arr = (t, dep) => hhmm(t) + 1440 * L.dayOffset(dep, t);
  const depShift = Math.abs(hhmm(newDep) - hhmm(f.depart_local));
  const arrShift = Math.abs(arr(newArr, newDep) - (hhmm(f.arrive_local) + 1440 * f.arrive_day_offset));
  return depShift >= SIGNIFICANT_MINUTES || arrShift >= SIGNIFICANT_MINUTES;
}

function refusal(event, matches, flight) {
  const p = event.payload;
  if (matches.length === 0) return ['no_matching_flight', `No flight ${p.flight_number} operates on ${p.service_date}.`];
  if (matches.length > 1) return ['multiple_matching_flights', `${matches.length} flights include ${p.flight_number} on ${p.service_date} (${matches.map(m => m.flight_number).join('; ')}); name the full flight number.`];
  if (flight.flight_status === 'cancelled') return ['flight_already_cancelled', `Flight ${flight.flight_number} on ${p.service_date} is already cancelled.`];
  if (Date.parse(event.at) >= newYorkInstant(flight.date, flight.depart_local)) return ['flight_departed', `Flight ${flight.flight_number} on ${p.service_date} has already departed.`];
  if (event.operation === 'heronwing.flight.schedule_changed' && p.new_depart_local === flight.depart_local && p.new_arrive_local === flight.arrive_local) {
    return ['no_schedule_change', `Flight ${flight.flight_number} on ${p.service_date} already has these times.`];
  }
  return null;
}

const affectedSegments = (data, key) => {
  const out = [];
  for (const b of data.bookings) if (b.status === 'active') for (const s of b.segments) {
    if (s.flight_key === key && s.status !== 'cancelled' && s.status !== 'cancelled_by_airline') out.push([b, s]);
  }
  return out;
};

function applyEvent(ctx, data, event) {
  if (!EVENT_TYPES.includes(event.operation)) fail('invalid_event', 'Heronwing Airways does not accept this event type.');
  if (data.event_records.some(r => r.event_id === event.event_id)) fail('invalid_event', 'This event was already recorded.');
  const p = event.payload;
  const matches = K.flightsByNumber(p.flight_number, p.service_date);
  const flight = matches.length === 1 ? L.overlay(data, matches[0]) : null;
  if (flight) {
    const key = flight.flight_key;
    const last = data.event_records.filter(r => r.outcome === 'applied' && r.flight_key === key).at(-1);
    if (last && Date.parse(event.at) < Date.parse(last.at)) fail('stale_event', `This event is older than the last applied event for ${flight.flight_number} on ${p.service_date}.`);
  }
  const refused = refusal(event, matches, flight);
  const record = {
    event_id: event.event_id, operation: event.operation, at: event.at, flight_number: p.flight_number, service_date: p.service_date,
    outcome: refused ? 'refused' : 'applied', refusal_code: refused ? refused[0] : null, reason: refused ? refused[1] : null,
    flight_key: flight ? flight.flight_key : null, affected_booking_ids: [],
  };
  if (!refused) {
    const key = flight.flight_key;
    const hits = affectedSegments(data, key);
    if (event.operation === 'heronwing.flight.schedule_changed') {
      const significant = significantChange(flight, p.new_depart_local, p.new_arrive_local);
      data.flight_updates.push({
        flight_key: key, flight_number: flight.flight_number, service_date: p.service_date, status: 'schedule_changed',
        new_depart_local: p.new_depart_local, new_arrive_local: p.new_arrive_local, significant, reason: null, event_id: event.event_id, at: event.at,
      });
      for (const [b, s] of hits) {
        if (s.original_depart_local === null) { s.original_depart_local = s.depart_local; s.original_arrive_local = s.arrive_local; }
        s.depart_local = p.new_depart_local;
        s.arrive_local = p.new_arrive_local;
        s.arrive_day_offset = L.dayOffset(p.new_depart_local, p.new_arrive_local);
        if (significant) s.disruption = 'schedule_change';
        b.notices.push({
          event_id: event.event_id, at: event.at, segment_id: s.id, kind: 'schedule_changed', significant,
          text: `${s.flight_number} on ${s.date} now departs at ${p.new_depart_local} and arrives at ${p.new_arrive_local} (was ${s.original_depart_local} to ${s.original_arrive_local}).` +
            (significant ? ' This is a significant change: you may change to another flight at no charge or cancel for a refund to your original form of payment.' : ' Your fare rules are unchanged.'),
        });
      }
    } else if (event.operation === 'heronwing.flight.cancelled') {
      data.flight_updates.push({
        flight_key: key, flight_number: flight.flight_number, service_date: p.service_date, status: 'cancelled',
        new_depart_local: null, new_arrive_local: null, significant: true, reason: p.reason, event_id: event.event_id, at: event.at,
      });
      for (const [b, s] of hits) {
        s.status = 'cancelled_by_airline';
        s.disruption = 'airline_cancellation';
        b.notices.push({
          event_id: event.event_id, at: event.at, segment_id: s.id, kind: 'cancelled_by_airline', significant: true,
          text: `${s.flight_number} on ${s.date} is cancelled by Heronwing. You may change to another flight at no charge or cancel for a refund to your original form of payment.`,
        });
      }
    } else {
      // New searches, bookings and change options use the new fare (null is sold out); existing bookings keep what they paid.
      data.fare_changes.push({ flight_key: key, product_id: p.product_id, total_cents: p.total_cents, event_id: event.event_id, at: event.at });
    }
    if (event.operation !== 'heronwing.fare.changed') record.affected_booking_ids = [...new Set(hits.map(([b]) => b.id))];
  }
  data.event_records.push(copy(record));
  log(ctx, 'heronwing.event_' + record.outcome, { event_id: event.event_id, refusal_code: record.refusal_code });
  return data;
}

module.exports = { EVENT_TYPES, PAYLOADS, SIGNIFICANT_MINUTES, applyEvent, significantChange, refusal };
