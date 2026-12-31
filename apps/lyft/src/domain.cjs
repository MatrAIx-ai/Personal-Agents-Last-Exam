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
const {marketLabel, marketPrice, amount, products, eligibility, arrivalTime, pickupETA, productById, canEditPickup, tipLimit} = require('../gui/ride-products.js');
const PRICING_VERSION = 'lyft-sim-v1';
// Every leg must exist in the selected city's directed road table.
function itinerary(data, booking, market=booking.market) {
  const {origin_id,stop_id,destination_id}=booking;
  const ids=stop_id ? [origin_id,stop_id,destination_id] : [origin_id,destination_id];
  if (new Set(ids).size!==ids.length) fail('route_unavailable','Choose distinct pickup, stop and dropoff locations.');
  for(const id of ids) if (!find(data.locations,id).simulation_enabled) fail('location_unavailable','Location disabled.');
  const legs=ids.slice(1).map((id,i)=>data.routes.find(r=>r.origin_id===ids[i] && r.destination_id===id));
  if (legs.some(r=>!r)) fail('route_unavailable','No directed route exists for these endpoints.');
  const drive=legs.reduce((n,r)=>n+r.baseline_duration_s,0);
  return {id:legs[0].id, origin_id,destination_id, market,
    distance_m:Math.round(legs.reduce((n,r)=>n+r.distance_m,0)*10)/10,
    baseline_duration_s:drive,
    duration_s:stop_id ? Math.ceil(legs[0].baseline_duration_s)+90+Math.ceil(legs[1].baseline_duration_s) : Math.ceil(drive),
    ...(stop_id ? {stop_id,stop_after_s:Math.ceil(legs[0].baseline_duration_s),stop_wait_s:90,
      stop_fee_cents:30,leg_ids:legs.map(r=>r.id)} : {})};
}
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
  if (rideType !== 'standard') lines.push({code: 'ride_option', label: rideType === 'wait_save' ? 'Wait & Save discount' : productById(rideType).name + ' upgrade', amount_cents: total - base});
  const adjusted=marketPrice(total,route.market);
  if (adjusted!==total) lines.push({code:'demand',label:marketLabel(route.market),amount_cents:adjusted-total});
  return {pricing_version: PRICING_VERSION, lines, total_cents: adjusted};
}
const price = (config, route, rideType = 'standard') => fareBreakdown(config, route, rideType).total_cents;
function estimatedArrival(data, route, booking, at, rideType = booking.ride_type || 'standard') {
  return arrivalTime(data.config, rideType, route.duration_s ?? Math.ceil(route.baseline_duration_s), at, booking.scheduled_pickup_at);
}
function constraintError(data, route, booking, at, rideType = booking.ride_type || 'standard') {
  const product = products.find(p => p.id === rideType);
  if (!product) fail('invalid_arguments', 'Unknown ride type.');
  return eligibility(product, price(data.config, route, rideType)+(route.stop_fee_cents || 0), estimatedArrival(data, route, booking, at, rideType), booking.constraints, booking.scheduled_pickup_at);
}
function cancellationBreakdown(amount) {
  return {pricing_version: PRICING_VERSION, lines: [{code: 'cancellation', label: 'Cancellation fee', amount_cents: amount}], total_cents: amount};
}
function bookingFields(value) {
  return {...(value.stop_id ? {stop_id:value.stop_id} : {}), ...(value.constraints ? {constraints: structuredClone(value.constraints)} : {}), ...(value.scheduled_pickup_at ? {scheduled_pickup_at: value.scheduled_pickup_at} : {}),
    ...(value.rider ? {rider: structuredClone(value.rider)} : {})};
}
function validateBooking(value, now, minimumLead = 1800) {
  const c = value.constraints;
  if (c && (c.passenger_count !== undefined && (!Number.isInteger(c.passenger_count) || c.passenger_count < 1 || c.passenger_count > 6) || c.max_fare_cents !== undefined && (!Number.isSafeInteger(c.max_fare_cents) || c.max_fare_cents < 0) || c.preference !== undefined && !['any','comfort','large_vehicle','premium'].includes(c.preference) || c.arrive_by !== undefined && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(c.arrive_by) || !Number.isFinite(Date.parse(c.arrive_by)) || new Date(c.arrive_by).toISOString().slice(0,19) !== c.arrive_by.slice(0,19)))) fail('invalid_constraints', 'Invalid passenger count, budget, preference or UTC arrival deadline.');
  if (value.scheduled_pickup_at !== undefined) {
    const at = value.scheduled_pickup_at, ms = Date.parse(at), lead = (ms - Date.parse(now)) / 1000;
    if (typeof at !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(at) || !Number.isFinite(ms) || new Date(ms).toISOString().slice(0,19) !== at.slice(0,19) || lead < minimumLead || lead > 90 * 86400)
      fail('invalid_schedule', 'Choose a UTC pickup time from 30 minutes to 90 days after the simulation clock.');
  }
  if (value.rider !== undefined && (!value.rider || typeof value.rider.name !== 'string' || !value.rider.name.trim() || value.rider.name !== value.rider.name.trim() || value.rider.name.length > 100 || /[\x00-\x1f\x7f]/.test(value.rider.name) || !/^\+[1-9][0-9]{7,14}$/.test(value.rider.phone)))
    fail('invalid_rider', 'Enter a rider name and an international phone number, such as +12025550123.');
}
function validateRating(stars,feedback) {
  if (!Number.isInteger(stars) || stars<1 || stars>5 ||
    (feedback!==undefined && (typeof feedback!=='string' || feedback.length>300 || !feedback.trim() ||
      feedback!==feedback.trim() || /[\x00-\x1f\x7f]/.test(feedback)))) {
    fail('invalid_arguments','Choose one to five stars and optional short feedback.');
  }
}
function validatePickupNote(note) {
  if (note !== undefined && (typeof note !== 'string' || !note.trim() || note.trim() !== note ||
      note.length > 200 || /[\x00-\x1f\x7f]/.test(note))) {
    fail('invalid_arguments', 'Use a single line of up to 200 characters for pickup notes.');
  }
}
function validateEdit(data, quote, previousPickup, at, pickup) {
  if (!previousPickup || !canEditPickup({status:'scheduled', scheduled_pickup_at:previousPickup}, at))
    fail('edit_closed', 'You can edit a scheduled ride until one hour before pickup.');
  if (!pickup || Date.parse(previousPickup) === Date.parse(pickup)) fail('invalid_schedule', 'Choose a different pickup time.');
  const updated = {...quote, scheduled_pickup_at:pickup};
  validateBooking(updated, at, Math.max(1800, quote.pickup_eta_s + 30));
  if (constraintError(data, itinerary(data,quote), updated, at))
    fail('constraints_unsatisfied', 'This pickup would violate the original ride requirements.');
}
function effective(quote,trip) {
  return {...quote,...trip.changes?.at(-1)};
}
function settlement(quote,trip) {
  const plan=effective(quote,trip);
  const breakdown=structuredClone(plan.fare_breakdown);
  if(plan.stop_fee_cents) {
    breakdown.lines.push({code:'stop_wait',label:'Stop wait · 1 billable min',amount_cents:plan.stop_fee_cents});
    breakdown.total_cents+=plan.stop_fee_cents;
  }
  return breakdown;
}
function tippedFare(base, completed, at, cents) {
  const max = tipLimit(base.total_cents, completed, at);
  if (!max) fail('tip_closed', 'Tips are available for 30 days after completion.');
  if (!Number.isInteger(cents) || cents < 1 || cents > max) fail('invalid_tip', 'Tip exceeds the simulated limit.');
  const breakdown = structuredClone(base);
  breakdown.lines.push({code:'tip', label:'Driver tip', amount_cents:cents});
  breakdown.total_cents += cents;
  return breakdown;
}
const dispatchTime = (data, trip) => instant(trip.scheduled_pickup_at, -find(data.quotes, trip.quote_id).pickup_eta_s - 30);
function cancellationCost(data, trip, at) {
  const matched = statusTime(trip, 'matched');
  const waitSave = find(data.quotes, trip.quote_id).ride_type === 'wait_save';
  const anchor = waitSave ? trip.created_at : matched;
  const freeUntil = trip.scheduled_pickup_at ? instant(trip.scheduled_pickup_at, -3600)
    : anchor ? instant(anchor, data.config.free_cancel_s) : null;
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
    ...bookingFields(trip),
    ...(trip.changes ? {destination_id:trip.changes.at(-1).destination_id} : {}),
    kind, currency: 'USD', amount_cents: amount, payment_status: amount > 0 ? 'succeeded' : 'not_charged', created_at: at, simulated: true,
    fare_breakdown: kind === 'trip' ? settlement(find(data.quotes,trip.quote_id),trip) : cancellationBreakdown(amount)};
  trip.receipt_id = receipt.id; trip.payment_status = receipt.payment_status; data.receipts.push(receipt);
  return receipt;
}
module.exports = {validateRating, itinerary, effective, settlement, validatePickupNote, validateEdit, tippedFare, pickupETA, constraintError, estimatedArrival, bookingFields, validateBooking, dispatchTime, cancellationCost, terminal, transitions, fail, find, instant, statusTime, nextId, price, fareBreakdown, cancellationBreakdown, preview, transition, settle};
