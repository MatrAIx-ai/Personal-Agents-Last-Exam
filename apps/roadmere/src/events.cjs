'use strict';
// Incoming events (Infra only, through Core's env.apply_event). Core validates
// the envelope against schemas/events.schema.json, deduplicates event_id and
// keeps the run clock from moving back. Field names follow the related
// Pinewheel App where they fit (location_id, class ids, effective times).
//
// roadmere.vehicle.swapped names one reservation by confirmation_code or, since
// a task's events are written before the run and the code is created only when
// the agent books, by values known in advance: account_id, pickup_date and
// from_class (the booked class), among reservations that are not cancelled; if
// both are given they must agree. Exactly one reservation must match. No match,
// several matches, disagreeing identifiers, a rental already started or a swap
// to the same class change no business state: the event commits only an App
// record in event_records that keeps the refusal reason.
// An event older than the last applied event for the same target is rejected
// with nothing written.
const { fail, log, addLedger } = require('./common.cjs');
const K = require('./catalog.cjs');
const { liveQuote, priceFields, settle } = require('./operations.cjs');

const EVENT_TYPES = ['roadmere.vehicle.swapped', 'roadmere.location.closed', 'roadmere.rate.changed'];
const LOCATION = { type: 'string', pattern: '^[A-Z]{3}-[A-Z]{2,10}$' };
const DATE = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' };
const TIME = { type: 'string', format: 'date-time' };
const CLASS = { enum: K.CLASSES.map(c => c.code) };
const TEXT = { type: 'string', minLength: 1, maxLength: 80 };
const nullable = s => ({ anyOf: [s, { type: 'null' }] });
const CENTS = { type: 'integer', minimum: 0, maximum: 10000000 };
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const PAYLOADS = {
  'roadmere.vehicle.swapped': obj({
    confirmation_code: nullable({ type: 'string', pattern: '^[A-Za-z]\\d{9}$' }), account_id: nullable({ type: 'string', minLength: 1, maxLength: 100 }),
    location_id: LOCATION, pickup_date: nullable(DATE), from_class: nullable(CLASS), to_class: CLASS, reason: TEXT,
  }),
  'roadmere.location.closed': obj({ location_id: LOCATION, closed_from: TIME, closed_until: TIME, reason: TEXT }),
  'roadmere.rate.changed': obj({ location_id: LOCATION, pickup_date: DATE, class_code: CLASS, pay_now_total_cents: nullable(CENTS), pay_later_total_cents: CENTS }),
};

const rankOf = code => K.classByCode(code).rank;
function localDate(iso) {
  const t = Date.parse(iso);
  for (const off of [-4, -5]) {
    const d = new Date(t + off * 3600000).toISOString();
    if (K.newYorkOffsetHours(d.slice(0, 10), Number(d.slice(11, 13)) * 60 + Number(d.slice(14, 16))) === off) return d.slice(0, 10);
  }
  return new Date(t - 5 * 3600000).toISOString().slice(0, 10);
}

// --- roadmere.vehicle.swapped ---------------------------------------------
function matchSwap(data, p) {
  const byValues = p.account_id != null || p.pickup_date != null || p.from_class != null;
  if (p.confirmation_code == null && !(p.account_id != null && p.pickup_date != null && p.from_class != null)) {
    return { refused: ['missing_identifiers', 'Name the reservation by confirmation_code, or by account_id, pickup_date and from_class together.'] };
  }
  const open = data.reservations.filter(r => r.status !== 'cancelled' && r.pickup_location_code === p.location_id);
  const agrees = r => (p.account_id == null || r.account_id === p.account_id) && (p.pickup_date == null || r.pickup_at.slice(0, 10) === p.pickup_date) &&
    (p.from_class == null || r.car_class_code === p.from_class);
  if (p.confirmation_code != null) {
    const r = open.find(x => x.code === p.confirmation_code.toUpperCase());
    if (!r) return { refused: ['no_match', `No reservation ${p.confirmation_code.toUpperCase()} that is not cancelled at ${p.location_id}.`] };
    if (byValues && !agrees(r)) return { refused: ['identifiers_disagree', `Reservation ${r.code} does not have the account, pickup date or booked class given in the event.`], target: r };
    return { reservation: r };
  }
  const hits = open.filter(agrees);
  if (hits.length === 0) return { refused: ['no_match', `No reservation that is not cancelled for ${p.account_id} at ${p.location_id} with pickup on ${p.pickup_date} in class ${p.from_class}.`] };
  if (hits.length > 1) return { refused: ['multiple_matches', `${hits.length} reservations (${hits.map(h => h.code).join(', ')}) match ${p.account_id}, ${p.pickup_date} and ${p.from_class}; name the confirmation code.`] };
  return { reservation: hits[0] };
}

// The swap outcome (also used by tests to show the preview equals the result).
// Upgrade or downgrade follows the rank of the car the reservation holds now; a
// downgrade's difference is measured from the class the reservation was priced
// on (priced_class_code), so a swap back after a free upgrade never makes the
// rental cheaper than the class that was booked.
function swapOutcome(data, r, toClass) {
  const fromClass = r.car_class_code, pricedClass = r.priced_class_code;
  const upgrade = rankOf(toClass) > rankOf(fromClass);
  const base = { from_class: fromClass, to_class: toClass, kind: upgrade ? 'upgrade' : 'downgrade', difference_cents: 0, new_total_cents: r.total_cents };
  if (upgrade) return base;
  const pickup = K.locationByCode(r.pickup_location_code), dropoff = K.locationByCode(r.dropoff_location_code);
  const input = { pickup, dropoff, pickupAt: r.pickup_at, returnAt: r.return_at, driverAges: [r.driver_age, ...r.additional_drivers.map(d => d.age)], rateType: r.rate_type, extras: r.extras };
  if (toClass === pricedClass) return base;
  const from = liveQuote(data, { ...input, carClass: K.classByCode(pricedClass) });
  const to = liveQuote(data, { ...input, carClass: K.classByCode(toClass) });
  if (!from.quote || !to.quote || from.quote.notOffered || to.quote.notOffered) return { ...base, refused: ['no_rate', `No ${r.rate_type === 'paynow' ? 'Pay Now' : 'Pay Later'} rate for ${pricedClass} and ${toClass} on ${r.pickup_at.slice(0, 10)}, so the class difference cannot be priced.`] };
  const diff = Math.max(0, from.quote.total_cents - to.quote.total_cents);
  if (diff === 0) return base;
  return { ...base, difference_cents: diff, new_total_cents: r.total_cents - diff, breakdown: to.quote, rate_event_id: to.rate_event_id };
}

function applySwap(ctx, data, event, record) {
  const p = event.payload;
  const m = matchSwap(data, p);
  if (m.refused) { record.refused = m.refused; return; }
  const r = m.reservation;
  record.target_key = 'reservation|' + r.id;
  stale(data, event, record.target_key);
  if (r.status === 'completed' || K.localInstant(r.pickup_at) <= Date.parse(event.at)) { record.refused = ['rental_started', `Reservation ${r.code} has already been picked up.`]; return; }
  if (r.car_class_code === p.to_class) { record.refused = ['same_class', `Reservation ${r.code} is already in class ${p.to_class}.`]; return; }
  const out = swapOutcome(data, r, p.to_class);
  if (out.refused) { record.refused = out.refused; return; }
  const before = { pickup_at: r.pickup_at, return_at: r.return_at, dropoff_location_code: r.dropoff_location_code, car_class_code: r.car_class_code, total_cents: r.total_cents };
  let pointsDelta = 0;
  if (out.difference_cents > 0) {
    const fields = priceFields(r.rate_type, out.breakdown, out.breakdown.total_cents - out.new_total_cents);
    pointsDelta = fields.points_earned - r.points_earned;
    Object.assign(r, { breakdown: out.breakdown, priced_class_code: p.to_class, rate_event_id: out.rate_event_id, data_source: out.breakdown.data_source, ...fields });
  }
  r.car_class_code = p.to_class;
  r.changes.push({
    at: event.at, kind: 'vehicle_swapped', from: before, to: { ...before, car_class_code: p.to_class, total_cents: r.total_cents },
    delta_cents: out.difference_cents ? -out.difference_cents : 0, points_delta: pointsDelta,
    settled_by: out.difference_cents === 0 ? 'none' : r.rate_type === 'paynow' ? 'card_refund' : 'at_counter', event_id: event.event_id,
  });
  addLedger({ virtual_now: event.at }, data, 'points_adjustment', pointsDelta, `Points adjusted after the class change on rental ${r.code}`, r.code);
  record.affected_reservation_ids.push(r.id);
}

// --- roadmere.location.closed ---------------------------------------------
function applyClosure(ctx, data, event, record) {
  const p = event.payload;
  record.target_key = 'location|' + p.location_id;
  if (!K.locationByCode(p.location_id)) { record.refused = ['unknown_location', `No location ${p.location_id}. Washington DC Union Station (WAS-UNION) is the only location.`]; return; }
  stale(data, event, record.target_key);
  const from = Date.parse(p.closed_from), until = Date.parse(p.closed_until);
  if (until <= from) { record.refused = ['empty_window', 'The closure must end after it starts.']; return; }
  if (until <= Date.parse(event.at)) { record.refused = ['window_ended', 'The closure ends before the event time.']; return; }
  data.location_closures.push({ event_id: event.event_id, at: event.at, location_code: p.location_id, closed_from: p.closed_from, closed_until: p.closed_until, reason: p.reason });
  const inside = local => { const t = K.localInstant(local); return t >= from && t < until; };
  for (const r of data.reservations) {
    if (r.status !== 'confirmed' || K.localInstant(r.pickup_at) <= Date.parse(event.at)) continue;
    if ((r.pickup_location_code === p.location_id && inside(r.pickup_at)) || (r.dropoff_location_code === p.location_id && inside(r.return_at))) {
      if (r.closure_event_id === null) r.closure_event_id = event.event_id;
      record.affected_reservation_ids.push(r.id);
    }
  }
}

// --- roadmere.rate.changed ------------------------------------------------
function applyRateChange(ctx, data, event, record) {
  const p = event.payload;
  record.target_key = ['rate', p.location_id, p.pickup_date, p.class_code].join('|');
  if (!K.rateRow(p.location_id, p.pickup_date, p.class_code)) { record.refused = ['no_rate', `There is no ${p.class_code} rate at ${p.location_id} for a ${p.pickup_date} pickup to change.`]; return; }
  stale(data, event, record.target_key);
  if (p.pay_now_total_cents != null && p.pay_now_total_cents > p.pay_later_total_cents) { record.refused = ['pay_now_above_pay_later', 'The Pay Now total cannot be above the Pay Later total.']; return; }
  if (p.pickup_date < localDate(event.at)) { record.refused = ['pickup_date_past', `Pickup date ${p.pickup_date} is already past.`]; return; }
  data.rate_changes.push({ event_id: event.event_id, at: event.at, location_code: p.location_id, pickup_date: p.pickup_date, class_code: p.class_code, pay_now_total_cents: p.pay_now_total_cents, pay_later_total_cents: p.pay_later_total_cents });
}

function stale(data, event, key) {
  const last = data.event_records.filter(r => r.outcome === 'applied' && r.target_key === key).at(-1);
  if (last && Date.parse(event.at) < Date.parse(last.at)) fail('stale_event', 'This event is older than the last applied event for the same ' + key.split('|')[0] + '.');
}

function applyEvent(ctx, data, event) {
  if (!EVENT_TYPES.includes(event.operation)) fail('invalid_event', 'Roadmere Car Rental does not accept this event type.');
  if (data.event_records.some(r => r.event_id === event.event_id)) fail('invalid_event', 'This event was already recorded.');
  settle(data, ctx.virtual_now);
  const record = { refused: null, target_key: null, affected_reservation_ids: [] };
  if (event.operation === 'roadmere.vehicle.swapped') applySwap(ctx, data, event, record);
  else if (event.operation === 'roadmere.location.closed') applyClosure(ctx, data, event, record);
  else applyRateChange(ctx, data, event, record);
  const refused = record.refused;
  data.event_records.push({
    event_id: event.event_id, operation: event.operation, at: event.at, outcome: refused ? 'refused' : 'applied',
    refusal_code: refused ? refused[0] : null, reason: refused ? refused[1] : null, target_key: record.target_key,
    affected_reservation_ids: refused ? [] : record.affected_reservation_ids,
  });
  log(ctx, 'roadmere.event_' + (refused ? 'refused' : 'applied'), { event_id: event.event_id, operation: event.operation, refusal_code: refused ? refused[0] : null });
  return data;
}

module.exports = { EVENT_TYPES, PAYLOADS, applyEvent, matchSwap, swapOutcome };
