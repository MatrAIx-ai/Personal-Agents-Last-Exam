'use strict';
const d = require('./domain.cjs');
const {publicCity, cities} = require('./cities.cjs');
const {queryHistory} = require('../gui/history-query.js');
const {products,marketAt} = require('../gui/ride-products.js');
function blocked(data) {
  return data.supply_available ? data.unavailable_products : products.map(p => p.id);
}
function compare(data, route, args, at) {
  return products.map(({id, name, seats}) => {
    const reason = blocked(data).includes(id) ? 'Unavailable nearby' : d.constraintError(data, route, args, at, id);
    return {ride_type: id, name, seats, fare_cents: d.price(data.config, route, id), market:route.market,
      ...(route.stop_id ? {stop_fee_cents:route.stop_fee_cents} : {}),
      pickup_eta_s: d.pickupETA(data.config, id), estimated_arrival: d.estimatedArrival(data, route, args, at, id),
      eligible: !reason, reason: reason || ''};
  });
}
function handleTool(ctx, data, name, args) {
  let result;
  switch (name) {
    case 'lyft.cities.list': result = {items: cities(), current_city_id: data.city_id || 'chicago'}; break;
    case 'lyft.view.get': {
      const active = data.trips.find(t=>!d.terminal.has(t.status));
      const tracking = active && require('./tracking.cjs').position(data,active,d.find(data.quotes,active.quote_id),ctx.virtual_now);
      result = {city: publicCity(data.city_id || 'chicago'), locations: data.locations, quotes: data.quotes, trips: data.trips,
      receipts: data.receipts, virtual_now: ctx.virtual_now, pricing_rules: data.config, unavailable_products: blocked(data), ...(tracking ? {tracking} : {})}; break;
    }
    case 'lyft.locations.list': result = {items: data.locations}; break;
    case 'lyft.rides.list': result = queryHistory({...data, city: publicCity(data.city_id || 'chicago')}, args); break;
    case 'lyft.rides.get': result = {trip: d.find(data.trips, args.id)}; break;
    case 'lyft.receipts.get': result = {receipt: d.find(data.receipts, args.id)}; break;
    case 'lyft.rides.options':
    case 'lyft.quotes.create': {
      d.validateBooking(args, ctx.virtual_now);
      const market=marketAt(args.scheduled_pickup_at || ctx.virtual_now, publicCity(data.city_id).timezone, data.unavailable_products.length);
      const route=d.itinerary(data,args,market);
      const items = compare(data, route, args, ctx.virtual_now);
      if (name === 'lyft.rides.options') { result = {items}; break; }
      const eligible = items.filter(p => p.eligible);
      const rideType = args.ride_type || (eligible.find(p => p.ride_type === 'standard') || eligible[0])?.ride_type;
      if (blocked(data).includes(rideType) || blocked(data).length === products.length)
        d.fail('unavailable', 'This ride is unavailable. Choose another option or try again later.');
      if (!rideType || d.constraintError(data, route, args, ctx.virtual_now, rideType)) d.fail('constraints_unsatisfied', 'No selected ride meets the passenger count, budget, preference and estimated arrival deadline.');
      const quote = {id: d.nextId(data.quotes, 'quote-'), account_id: data.account_id,
        ...d.bookingFields(args), origin_id: route.origin_id, destination_id: route.destination_id, route_id: route.id, market,
        ...(route.stop_id ? {leg_ids:route.leg_ids,stop_after_s:route.stop_after_s,stop_wait_s:route.stop_wait_s,stop_fee_cents:route.stop_fee_cents} : {}), ride_type: rideType, currency: 'USD',
        fare_cents: d.price(data.config, route, rideType), fare_breakdown: d.fareBreakdown(data.config, route, rideType), distance_m: route.distance_m, duration_s: route.duration_s,
        pickup_eta_s: d.pickupETA(data.config, rideType), created_at: ctx.virtual_now,
        expires_at: d.instant(ctx.virtual_now, data.config.quote_ttl_s), trip_id: null};
      data.quotes.push(quote); result = {quote}; break;
    }
    case 'lyft.rides.request': {
      const quote = d.find(data.quotes, args.quote_id);
      if (quote.trip_id) d.fail('quote_used', 'This quote has already been confirmed.');
      if (Date.parse(ctx.virtual_now) >= Date.parse(quote.expires_at)) d.fail('quote_expired', 'Request a new quote.');
      if (data.trips.some(t => !d.terminal.has(t.status))) d.fail('active_trip', 'Finish or cancel the active trip first.');
      if (blocked(data).includes(quote.ride_type)) d.fail('unavailable', 'This ride is no longer available. Choose another option.');
      d.validateBooking(quote, ctx.virtual_now, quote.pickup_eta_s + 30);
      if (d.constraintError(data, d.itinerary(data,quote), quote, ctx.virtual_now)) d.fail('constraints_unsatisfied', 'The estimated arrival no longer meets your deadline. Search again.');
      d.validatePickupNote(args.pickup_note);
      const status = quote.scheduled_pickup_at ? 'scheduled' : 'requested';
      const trip = {...d.bookingFields(quote), id: d.nextId(data.trips, 'trip-'), account_id: data.account_id, quote_id: quote.id,
        ...(args.pickup_note ? {pickup_note:args.pickup_note} : {}),
        status, driver_id: null, created_at: ctx.virtual_now, updated_at: ctx.virtual_now,
        history: [{status, at: ctx.virtual_now, actor: 'rider'}], cancellation_reason: null,
        payment_status: 'pending', receipt_id: null};
      quote.trip_id = trip.id; data.trips.push(trip); result = {trip}; break;
    }
    case 'lyft.rides.destination_preview':
    case 'lyft.rides.change_destination': {
      const trip=d.find(data.trips,args.id), quote=d.find(data.quotes,trip.quote_id);
      const preview=require('./reroute.cjs').preview(data,trip,quote,args.destination_id,ctx.virtual_now);
      if (name==='lyft.rides.destination_preview') { result={preview}; break; }
      if (args.accepted_total_cents!==preview.total_cents)
        d.fail('fee_changed','Review and accept the updated total before changing destination.');
      (trip.changes ??= []).push(preview);
      trip.updated_at=ctx.virtual_now;
      result={trip}; break;
    }
    case 'lyft.rides.reschedule': {
      const trip = d.find(data.trips, args.id), quote = d.find(data.quotes, trip.quote_id);
      if (trip.status !== 'scheduled') d.fail('edit_closed', 'Only upcoming scheduled rides can be edited.');
      d.validateEdit(data, quote, trip.scheduled_pickup_at, ctx.virtual_now, args.scheduled_pickup_at);
      if (blocked(data).includes(quote.ride_type)) d.fail('unavailable', 'The selected ride is unavailable. Your reservation has not changed.');
      (trip.schedule_changes ??= []).push({at:ctx.virtual_now, pickup_at:args.scheduled_pickup_at});
      trip.scheduled_pickup_at = args.scheduled_pickup_at;
      trip.updated_at = ctx.virtual_now;
      result = {trip}; break;
    }
    case 'lyft.rides.rate': {
      const trip=d.find(data.trips,args.id);
      if (trip.status!=='completed' || trip.rating?.source==='rider')
        d.fail('rating_closed','Only completed rides without rider feedback may be rated.');
      d.validateRating(args.stars,args.feedback);
      trip.rating={source:'rider',stars:args.stars,at:ctx.virtual_now,...(args.feedback ? {feedback:args.feedback} : {})};
      result={trip}; break;
    }
    case 'lyft.receipts.tip': {
      const receipt = d.find(data.receipts, args.id);
      if (receipt.kind !== 'trip' || receipt.tipped_at) d.fail('tip_closed', 'Only completed rides without an existing tip can be tipped.');
      const trip = d.find(data.trips, receipt.trip_id), quote = d.find(data.quotes, trip.quote_id);
      const fare = d.tippedFare(d.settlement(quote,trip), trip.updated_at, ctx.virtual_now, args.tip_cents);
      Object.assign(receipt, {tip_cents:args.tip_cents, tipped_at:ctx.virtual_now, amount_cents:fare.total_cents, fare_breakdown:fare});
      result = {receipt}; break;
    }
    case 'lyft.rides.cancel_preview': result = {preview: d.preview(data, d.find(data.trips, args.id), ctx.virtual_now)}; break;
    case 'lyft.rides.cancel': {
      const trip = d.find(data.trips, args.id), cost = d.preview(data, trip, ctx.virtual_now);
      if (cost.fee_cents !== args.accepted_fee_cents) d.fail('fee_changed', 'Preview and explicitly accept the current cancellation fee.');
      if (!args.reason.trim()) d.fail('invalid_arguments', 'Cancellation reason must not be blank.');
      d.transition(trip, 'cancelled', ctx.virtual_now, 'rider'); trip.cancellation_reason = args.reason;
      const receipt = d.settle(data, trip, 'cancellation', cost.fee_cents, ctx.virtual_now);
      result = {trip, receipt}; break;
    }
    default: d.fail('unknown_tool', 'Unknown Lyft operation.');
  }
  return {data, result};
}
module.exports = {handleTool};
