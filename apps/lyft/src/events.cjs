'use strict';
const d = require('./domain.cjs');
function resolveTrip(data, {trip_id, selector}) {
  if (selector === undefined && trip_id !== undefined) return d.find(data.trips, trip_id);
  if (selector !== 'current_unfinished' || trip_id !== undefined) {
    d.fail('invalid_event', 'Specify either trip_id or selector current_unfinished.');
  }
  const matches = data.trips.filter(t => t.account_id === data.account_id && !d.terminal.has(t.status));
  if (!matches.length) d.fail('no_unfinished_trip', 'This account has no unfinished ride.');
  if (matches.length > 1) d.fail('ambiguous_trip', 'More than one unfinished ride for this account.');
  return matches[0];
}
function applyEvent(ctx, data, event) {
  if (ctx.role !== 'infra' || Date.parse(ctx.virtual_now) !== Date.parse(event.at)) d.fail('invalid_event', 'Events require Infra and the event virtual time.');
  if (event.operation === 'lyft.supply.set') {
    const {available, ride_type} = event.payload;
    if (!ride_type) data.supply_available = available;
    else {
      const blocked = new Set(data.unavailable_products);
      if (available) blocked.delete(ride_type);
      else blocked.add(ride_type);
      data.unavailable_products = [...blocked].sort();
    }
    return data;
  }
  if (event.operation !== 'lyft.ride.transition') d.fail('invalid_event', 'Unsupported event.');
  const {status, driver_id} = event.payload;
  const trip = resolveTrip(data, event.payload), quote = d.find(data.quotes, trip.quote_id);
  if (!d.transitions[trip.status].includes(status)) d.fail('invalid_transition', 'Unsupported trip state transition.');
  if (status === 'cancelled') d.fail('invalid_event', 'Rider cancellations use the cancellation tool.');
  if (status === 'requested' && Date.parse(event.at) < Date.parse(d.dispatchTime(data, trip))) d.fail('invalid_event', 'Reservation dispatch is not due yet.');
  if (status === 'in_progress' && trip.scheduled_pickup_at && Date.parse(event.at) < Date.parse(trip.scheduled_pickup_at)) d.fail('invalid_event', 'A reserved trip cannot start before pickup time.');
  const supplied = data.supply_available && !data.unavailable_products.includes(quote.ride_type);
  if (status === 'matched') {
    if (!supplied) d.fail('unavailable', 'No supply for matching.');
    if (driver_id !== data.config.driver_id) d.fail('invalid_event', 'Unknown synthetic driver.');
  } else if (driver_id !== undefined) d.fail('invalid_event', 'Only matching can set the driver.');
  if (status === 'unavailable' && supplied) d.fail('invalid_event', 'Unavailable requires exhausted supply.');
  if (status === 'arrived' && Date.parse(event.at) < Date.parse(d.instant(d.statusTime(trip, 'matched'), quote.pickup_eta_s))) {
    d.fail('invalid_event', 'Driver cannot arrive before the simulated pickup ETA.');
  }
  if (status === 'completed' && trip.status === 'in_progress' &&
      Date.parse(event.at) < Date.parse(d.instant(d.statusTime(trip, 'in_progress'), d.effective(quote,trip).duration_s))) {
    d.fail('invalid_event', 'Trip cannot finish before the baseline driving duration.');
  }
  d.transition(trip, status, event.at, 'infra');
  if (status === 'matched') trip.driver_id = driver_id;
  if (status === 'unavailable') trip.payment_status = 'not_charged';
  if (status === 'driver_cancelled') { trip.cancellation_reason = 'Driver cancelled'; d.settle(data, trip, 'cancellation', 0, event.at); }
  if (status === 'completed') trip.rating={source:'automatic',stars:5,at:event.at};
  if (status === 'completed') d.settle(data, trip, 'trip', d.settlement(quote,trip).total_cents, event.at);
  return data;
}
module.exports = {applyEvent};
