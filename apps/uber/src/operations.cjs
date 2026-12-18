'use strict';
const d = require('./domain.cjs');
const {publicCity, cities} = require('./cities.cjs');
const {queryHistory} = require('../gui/history-query.js');
function handleTool(ctx, data, name, args) {
  let result;
  switch (name) {
    case 'uber.cities.list': result = {items: cities(), current_city_id: data.city_id || 'chicago'}; break;
    case 'uber.view.get': result = {city: publicCity(data.city_id || 'chicago'), locations: data.locations, quotes: data.quotes, trips: data.trips,
      receipts: data.receipts, virtual_now: ctx.virtual_now, pricing_rules: data.config}; break;
    case 'uber.locations.list': result = {items: data.locations}; break;
    case 'uber.rides.list': result = queryHistory({...data, city: publicCity(data.city_id || 'chicago')}, args); break;
    case 'uber.rides.get': result = {trip: d.find(data.trips, args.id)}; break;
    case 'uber.receipts.get': result = {receipt: d.find(data.receipts, args.id)}; break;
    case 'uber.quotes.create': {
      d.validateBooking(args, ctx.virtual_now);
      const origin = d.find(data.locations, args.origin_id), destination = d.find(data.locations, args.destination_id);
      if (!origin.simulation_enabled || !destination.simulation_enabled) d.fail('location_unavailable', 'Location is not enabled for offline simulation.');
      const route = data.routes.find(r => r.origin_id === origin.id && r.destination_id === destination.id);
      if (!route) d.fail('route_unavailable', 'No directed route exists for these endpoints.');
      const rideType = args.ride_type || (args.constraints ? require('../gui/ride-products.js').products.find(p => !d.constraintError(data, route, args, ctx.virtual_now, p.id))?.id : 'standard');
      if (!rideType || d.constraintError(data, route, args, ctx.virtual_now, rideType)) d.fail('constraints_unsatisfied', 'No selected ride meets the passenger count, budget, preference and estimated arrival deadline.');
      const quote = {id: d.nextId(data.quotes, 'quote-'), account_id: data.account_id,
        ...d.bookingFields(args), origin_id: origin.id, destination_id: destination.id, route_id: route.id, ride_type: rideType, currency: 'USD',
        fare_cents: d.price(data.config, route, rideType), fare_breakdown: d.fareBreakdown(data.config, route, rideType), distance_m: route.distance_m, duration_s: Math.ceil(route.baseline_duration_s),
        pickup_eta_s: data.config.pickup_eta_s, created_at: ctx.virtual_now,
        expires_at: d.instant(ctx.virtual_now, data.config.quote_ttl_s), trip_id: null};
      data.quotes.push(quote); result = {quote}; break;
    }
    case 'uber.rides.request': {
      const quote = d.find(data.quotes, args.quote_id);
      if (quote.trip_id) d.fail('quote_used', 'This quote has already been confirmed.');
      if (Date.parse(ctx.virtual_now) >= Date.parse(quote.expires_at)) d.fail('quote_expired', 'Request a new quote.');
      if (data.trips.some(t => !d.terminal.has(t.status))) d.fail('active_trip', 'Finish or cancel the active trip first.');
      d.validateBooking(quote, ctx.virtual_now, data.config.pickup_eta_s + 30);
      if (d.constraintError(data, d.find(data.routes, quote.route_id), quote, ctx.virtual_now)) d.fail('constraints_unsatisfied', 'The estimated arrival no longer meets your deadline. Search again.');
      const status = quote.scheduled_pickup_at ? 'scheduled' : 'requested';
      const trip = {...d.bookingFields(quote), id: d.nextId(data.trips, 'trip-'), account_id: data.account_id, quote_id: quote.id,
        status, driver_id: null, created_at: ctx.virtual_now, updated_at: ctx.virtual_now,
        history: [{status, at: ctx.virtual_now, actor: 'rider'}], cancellation_reason: null,
        payment_status: 'pending', receipt_id: null};
      quote.trip_id = trip.id; data.trips.push(trip); result = {trip}; break;
    }
    case 'uber.rides.cancel_preview': result = {preview: d.preview(data, d.find(data.trips, args.id), ctx.virtual_now)}; break;
    case 'uber.rides.cancel': {
      const trip = d.find(data.trips, args.id), cost = d.preview(data, trip, ctx.virtual_now);
      if (cost.fee_cents !== args.accepted_fee_cents) d.fail('fee_changed', 'Preview and explicitly accept the current cancellation fee.');
      if (!args.reason.trim()) d.fail('invalid_arguments', 'Cancellation reason must not be blank.');
      d.transition(trip, 'cancelled', ctx.virtual_now, 'rider'); trip.cancellation_reason = args.reason;
      const receipt = d.settle(data, trip, 'cancellation', cost.fee_cents, ctx.virtual_now);
      result = {trip, receipt}; break;
    }
    default: d.fail('unknown_tool', 'Unknown Uber operation.');
  }
  return {data, result};
}
module.exports = {handleTool};
