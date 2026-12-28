'use strict';
// Incoming events (Infra only, through Core's env.apply_event). Core validates
// the envelope against schemas/events.schema.json, deduplicates event_id and
// rejects events older than the run clock. Here each event is matched to one
// train by train number and service date. Train number 0 (several snapshot
// rows), no match, more than one match, a departed or already cancelled train,
// or a class the train does not offer change no business state: the event
// commits only an App record in event_records that keeps the refusal reason.
const { fail, copy, newYorkInstant, log } = require('./common.cjs');
const K = require('./catalog.cjs');
const L = require('./live.cjs');

const EVENT_TYPES = ['ironvale.train.delayed', 'ironvale.train.cancelled', 'ironvale.fare.changed'];
const CLASS_TO_FARE = K.FARE_ID;

function matchTrains(date, number) {
  return K.searchRoute(K.ROUTE.from_code, K.ROUTE.to_code, date).filter(t => t.train_number === number);
}

// Returns [code, reason] for a refusal, or null when the event applies to the train.
function refusal(event, matches, train) {
  const p = event.payload;
  if (p.train_number === 0) return ['train_number_zero', 'Train number 0 is shared by several Multiple Trains and Mixed Service rows and does not name one train.'];
  if (matches.length === 0) return ['no_matching_train', `No train ${p.train_number} runs on ${p.service_date} in the timetable.`];
  if (matches.length > 1) return ['multiple_matching_trains', `${matches.length} trains numbered ${p.train_number} run on ${p.service_date}.`];
  const at = Date.parse(event.at), departs = newYorkInstant(train.date, train.depart_min);
  if (train.service_status === 'cancelled') return ['train_already_cancelled', `Train ${p.train_number} on ${p.service_date} is already cancelled.`];
  if (event.operation === 'ironvale.train.delayed' ? at >= departs + train.duration_min * 60000 : at >= departs) {
    return ['train_departed', `Train ${p.train_number} on ${p.service_date} has already ${event.operation === 'ironvale.train.delayed' ? 'arrived' : 'departed'}.`];
  }
  if (event.operation === 'ironvale.fare.changed' && !train.fares.some(f => f.label === p.class_name)) {
    return ['class_not_offered', `Train ${p.train_number} on ${p.service_date} has no ${p.class_name} class.`];
  }
  return null;
}

function applyEvent(ctx, data, event) {
  if (!EVENT_TYPES.includes(event.operation)) fail('invalid_event', 'Ironvale Rail does not accept this event type.');
  if (data.event_records.some(r => r.event_id === event.event_id)) fail('invalid_event', 'This event was already recorded.');
  const p = event.payload;
  const matches = p.train_number === 0 ? [] : matchTrains(p.service_date, p.train_number);
  const train = matches.length === 1 ? L.liveTrain(data, matches[0].train_key) : null;
  const refused = refusal(event, matches, train);
  const record = {
    event_id: event.event_id, operation: event.operation, at: event.at, train_number: p.train_number, service_date: p.service_date,
    outcome: refused ? 'refused' : 'applied', refusal_code: refused ? refused[0] : null, reason: refused ? refused[1] : null,
    train_key: train ? train.train_key : null, affected_booking_ids: [],
  };
  if (!refused) {
    const key = train.train_key;
    const affected = data.bookings.filter(b => b.status === 'confirmed' && b.legs[0].train_key === key);
    if (event.operation === 'ironvale.train.delayed') {
      const delay = { delay_minutes: p.delay_minutes, estimated_departure: p.estimated_departure, estimated_arrival: p.estimated_arrival, reason: p.reason };
      data.train_updates.push({ train_key: key, status: 'delayed', ...delay, event_id: event.event_id, at: event.at });
      for (const b of affected) { b.legs[0].service_status = 'delayed'; b.legs[0].delay = copy(delay); }
      record.affected_booking_ids = affected.map(b => b.id);
    } else if (event.operation === 'ironvale.train.cancelled') {
      data.train_updates.push({ train_key: key, status: 'cancelled', delay_minutes: null, estimated_departure: null, estimated_arrival: null, reason: p.reason, event_id: event.event_id, at: event.at });
      for (const b of affected) { b.legs[0].service_status = 'cancelled_by_operator'; b.legs[0].delay = null; }
      record.affected_booking_ids = affected.map(b => b.id);
    } else {
      // New searches, bookings and changes use the new fare; existing bookings keep what they paid.
      data.fare_changes.push({ train_key: key, fare_id: CLASS_TO_FARE[p.class_name], class_name: p.class_name, price_cents: p.price_cents, sold_out: p.sold_out, event_id: event.event_id, at: event.at });
    }
  }
  data.event_records.push(record);
  log(ctx, 'ironvale.event_' + record.outcome, { event_id: event.event_id, refusal_code: record.refusal_code });
  return data;
}

module.exports = { applyEvent, EVENT_TYPES, matchTrains, refusal };
