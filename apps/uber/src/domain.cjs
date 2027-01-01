'use strict';
const terminal = new Set(['completed', 'cancelled', 'unavailable', 'driver_cancelled']);
const transitions = {
  scheduled: ['requested', 'cancelled'],
  requested: ['matched', 'unavailable', 'cancelled'],
  matched: ['arriving', 'cancelled', 'driver_cancelled'],
  arriving: ['arrived', 'cancelled', 'driver_cancelled'],
  arrived: ['in_progress', 'cancelled', 'driver_cancelled'],
  in_progress: ['completed'], driver_cancelled: [], completed: [], cancelled: [], unavailable: []
};
function fail(code, message) { throw Object.assign(new Error(message), {code}); }
function find(items, id) {
  const item = items.find(x => x.id === id);
  if (!item) fail('not_found', 'The requested object does not exist.');
  return item;
}
const instant = (at, seconds) => new Date(Date.parse(at) + seconds * 1000).toISOString();
const statusTime = (trip, status) => trip.history.find(h => h.status === status)?.at;
function nextId(items, prefix) {
  let n = items.length + 1;
  while (items.some(item => item.id === prefix + n)) n++;
  return prefix + n;
}
const {amount, products, eligibility} = require('../gui/ride-products.js');
const PRICING_VERSION = 'chicago-synthetic-v1';
function fareBreakdown(config, route, rideType = 'standard') {
  // Round each visible line once to cents so displayed lines sum exactly to the total.
  const lines = [
    {code: 'base', label: 'Base fare', amount_cents: config.base_fare_cents},
    {code: 'distance', label: 'Distance', amount_cents: Math.round(route.distance_m * config.per_km_cents / 1000)},
    {code: 'time', label: 'Trip time', amount_cents: Math.round(route.baseline_duration_s * config.per_minute_cents / 60)}
  ];
  const subtotal = lines.reduce((sum, line) => sum + line.amount_cents, 0);
  lines.push({code: 'minimum_adjustment', label: 'Minimum fare adjustment', amount_cents: Math.max(0, config.minimum_fare_cents - subtotal)});
  const base = Math.max(config.minimum_fare_cents, subtotal), total = amount(base, rideType);
  if (rideType !== 'standard') lines.push({code: 'ride_option', label: 'Ride option adjustment', amount_cents: total - base});
  return {pricing_version: rideType === 'standard' ? PRICING_VERSION : 'rider-products-synthetic-v1', lines, total_cents: total};
}
const price = (config, route, rideType = 'standard') => fareBreakdown(config, route, rideType).total_cents;
function estimatedArrival(data, route, booking, at) {
  return instant(booking.scheduled_pickup_at || at, Math.ceil(route.baseline_duration_s) + (booking.scheduled_pickup_at ? 30 : data.config.pickup_eta_s + 60));
}
function constraintError(data, route, booking, at, rideType = booking.ride_type || 'standard') {
  const product = products.find(p => p.id === rideType);
  if (!product) fail('invalid_arguments', 'Unknown ride type.');
  return eligibility(product, price(data.config, route, rideType), estimatedArrival(data, route, booking, at), booking.constraints);
}
function cancellationBreakdown(amount) {
  return {pricing_version: PRICING_VERSION, lines: [{code: 'cancellation', label: 'Cancellation fee', amount_cents: amount}], total_cents: amount};
}
function bookingFields(value) {
  return {...(value.constraints ? {constraints: structuredClone(value.constraints)} : {}), ...(value.scheduled_pickup_at ? {scheduled_pickup_at: value.scheduled_pickup_at} : {}),
    ...(value.rider ? {rider: structuredClone(value.rider)} : {})};
}
function validateBooking(value, now, minimumLead = 1800) {
  const c = value.constraints;
  if (c && (c.passenger_count !== undefined && (!Number.isInteger(c.passenger_count) || c.passenger_count < 1 || c.passenger_count > 6) || c.max_fare_cents !== undefined && (!Number.isSafeInteger(c.max_fare_cents) || c.max_fare_cents < 0) || c.preference !== undefined && !['any','comfort','large_vehicle','premium'].includes(c.preference) || c.arrive_by !== undefined && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(c.arrive_by) || !Number.isFinite(Date.parse(c.arrive_by)) || new Date(c.arrive_by).toISOString().slice(0,19) !== c.arrive_by.slice(0,19)))) fail('invalid_constraints', 'Invalid passenger count, budget, preference or UTC arrival deadline.');
  if (value.scheduled_pickup_at !== undefined) {
    const at = value.scheduled_pickup_at, ms = Date.parse(at), lead = (ms - Date.parse(now)) / 1000;
    if (typeof at !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(at) || !Number.isFinite(ms) || new Date(ms).toISOString().slice(0,19) !== at.slice(0,19) || lead < minimumLead || lead > 30 * 86400)
      fail('invalid_schedule', 'Choose a UTC pickup time from 30 minutes to 30 days after the simulation clock.');
  }
  if (value.rider !== undefined && (!value.rider || typeof value.rider.name !== 'string' || !value.rider.name.trim() || value.rider.name !== value.rider.name.trim() || value.rider.name.length > 100 || /[\x00-\x1f\x7f]/.test(value.rider.name) || !/^\+[1-9][0-9]{7,14}$/.test(value.rider.phone)))
    fail('invalid_rider', 'Enter a rider name and an international phone number, such as +12025550123.');
}
const dispatchTime = (data, trip) => instant(trip.scheduled_pickup_at, -data.config.pickup_eta_s - 30);
function cancellationCost(data, trip, at) {
  const matched = statusTime(trip, 'matched');
  const freeUntil = trip.scheduled_pickup_at ? instant(trip.scheduled_pickup_at, -3600) : matched ? instant(matched, data.config.free_cancel_s) : null;
  return {fee_cents: freeUntil && Date.parse(at) > Date.parse(freeUntil) ? data.config.cancel_fee_cents : 0, free_until: freeUntil};
}
function preview(data, trip, at) {
  if (!transitions[trip.status].includes('cancelled')) fail('invalid_transition', 'Only pre-start trips can be cancelled.');
  return {trip_id: trip.id, currency: 'USD', ...cancellationCost(data, trip, at), as_of: at};
}
function transition(trip, status, at, actor) {
  if (!transitions[trip.status].includes(status)) fail('invalid_transition', 'Unsupported trip state transition.');
  if (Date.parse(at) < Date.parse(trip.updated_at)) fail('invalid_event', 'Trip time cannot move backwards.');
  trip.status = status; trip.updated_at = at; trip.history.push({status, at, actor});
}
function settle(data, trip, kind, amount, at) {
  if (trip.receipt_id) fail('invalid_state', 'Trip already settled.');
  const receipt = {id: nextId(data.receipts, 'receipt-'), account_id: data.account_id, trip_id: trip.id,
    ...bookingFields(trip), kind, currency: 'USD', amount_cents: amount, payment_status: amount > 0 ? 'succeeded' : 'not_charged', created_at: at, simulated: true,
    fare_breakdown: kind === 'trip' ? structuredClone(find(data.quotes, trip.quote_id).fare_breakdown) : cancellationBreakdown(amount)};
  trip.receipt_id = receipt.id; trip.payment_status = receipt.payment_status; data.receipts.push(receipt);
  return receipt;
}
module.exports = {constraintError, estimatedArrival, bookingFields, validateBooking, dispatchTime, cancellationCost, terminal, transitions, fail, find, instant, statusTime, nextId, price, fareBreakdown, cancellationBreakdown, preview, transition, settle};
