'use strict';
const d = require('./domain.cjs');
const {getCity} = require('./cities.cjs');
function validateSeed(ctx, data) {
  const check = (ok, message) => { if (!ok) d.fail('invalid_seed', message); };
  check(ctx.binding.people.some(p => p.person_id === data.owner_person_id) &&
    ctx.binding.accounts.some(a => a.app_id === 'uber' && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id), 'Account must match its trusted binding.');
  for (const key of ['locations', 'routes', 'quotes', 'trips', 'receipts']) {
    check(new Set(data[key].map(x => x.id)).size === data[key].length, 'Duplicate ' + key + ' ID.');
  }
  const city = getCity(data.city_id || 'chicago'), b = city.selection_bbox;
  check(city.status === 'ready', 'City routing data is not ready.');
  check(data.locations.every(p => p.longitude >= b.west - .005 && p.longitude <= b.east + .005 && p.latitude >= b.south - .005 && p.latitude <= b.north + .005), 'Locations must belong to the selected city service area.');
  for (const key of ['quotes', 'trips', 'receipts']) {
    check(data[key].every(x => !x.provenance || x.provenance.dataset_id === 'uber-' + city.id + '-history-v1'), 'Historical provenance must belong to the selected city.');
  }
  const now = Date.parse(ctx.virtual_now);
  const locationIds = new Set(data.locations.map(l => l.id)), pairs = new Set();
  for (const route of data.routes) {
    const key = route.origin_id + '/' + route.destination_id;
    check(locationIds.has(route.origin_id) && locationIds.has(route.destination_id) && route.origin_id !== route.destination_id && !pairs.has(key), 'Invalid directed route endpoints.');
    check(route.distance_m > 0 && route.baseline_duration_s > 0, 'Route metrics must be positive.'); pairs.add(key);
  }
  for (const quote of data.quotes) {
    d.validateBooking(quote, quote.created_at);
    const route = d.find(data.routes, quote.route_id);
    check(!d.constraintError(data, route, quote, quote.created_at), 'Quote violates rider constraints.');
    check(quote.account_id === data.account_id && quote.origin_id === route.origin_id && quote.destination_id === route.destination_id, 'Invalid quote references.');
    check(quote.fare_cents === d.price(data.config, route, quote.ride_type) && quote.distance_m === route.distance_m && quote.duration_s === Math.ceil(route.baseline_duration_s) && quote.pickup_eta_s === data.config.pickup_eta_s, 'Quote must preserve fixture pricing and route metrics.');
    check(JSON.stringify(quote.fare_breakdown) === JSON.stringify(d.fareBreakdown(data.config, route, quote.ride_type)), 'Quote fare breakdown mismatch.');
    check(Date.parse(quote.created_at) <= now && Date.parse(quote.expires_at) === Date.parse(d.instant(quote.created_at, data.config.quote_ttl_s)), 'Invalid quote timeline.');
    if (quote.trip_id) check(d.find(data.trips, quote.trip_id).quote_id === quote.id, 'Quote/trip link mismatch.');
  }
  check(data.trips.filter(t => !d.terminal.has(t.status)).length <= 1, 'Only one active trip per rider.');
  check(new Set(data.trips.map(t => t.quote_id)).size === data.trips.length, 'A quote can only create one trip.');
  for (const trip of data.trips) {
    const quote = d.find(data.quotes, trip.quote_id);
    check(JSON.stringify(d.bookingFields(trip)) === JSON.stringify(d.bookingFields(quote)), 'Trip must preserve the quoted pickup and rider.');
    d.validateBooking(trip, trip.created_at, data.config.pickup_eta_s + 30);
    check(!d.constraintError(data, d.find(data.routes, quote.route_id), quote, trip.created_at), 'Trip confirmation violates rider constraints.');
    check(trip.account_id === data.account_id && quote.trip_id === trip.id, 'Trip account/quote link mismatch.');
    check(Date.parse(trip.created_at) >= Date.parse(quote.created_at) && Date.parse(trip.created_at) < Date.parse(quote.expires_at), 'Trip must request an unexpired quote.');
    check(trip.history.length > 0 && trip.history[0].status === (trip.scheduled_pickup_at ? 'scheduled' : 'requested') && trip.history[0].at === trip.created_at && trip.history.at(-1).at === trip.updated_at && trip.history.at(-1).status === trip.status, 'Trip history endpoints do not match.');
    let previous = null, at = Date.parse(trip.created_at);
    for (const entry of trip.history) {
      check(Date.parse(entry.at) >= at && Date.parse(entry.at) <= now, 'Invalid trip history time.');
      check(!previous || d.transitions[previous].includes(entry.status), 'Invalid trip history transition.');
      check(entry.actor === (entry === trip.history[0] || entry.status === 'cancelled' ? 'rider' : 'infra'), 'Wrong transition actor.');
      previous = entry.status; at = Date.parse(entry.at);
    }
    if (trip.scheduled_pickup_at) {
      const requested = d.statusTime(trip, 'requested'), started = d.statusTime(trip, 'in_progress');
      if (requested) check(Date.parse(requested) >= Date.parse(d.dispatchTime(data, trip)), 'Reservation dispatched early.');
      if (started) check(Date.parse(started) >= Date.parse(trip.scheduled_pickup_at), 'Reserved trip started early.');
    }
    const matched = d.statusTime(trip, 'matched'), arrived = d.statusTime(trip, 'arrived'), started = d.statusTime(trip, 'in_progress');
    check(trip.driver_id === (matched ? data.config.driver_id : null), 'Invalid driver assignment.');
    if (arrived) check(Date.parse(arrived) >= Date.parse(d.instant(matched, quote.pickup_eta_s)), 'Arrival precedes pickup ETA.');
    if (trip.status === 'completed') check(Date.parse(trip.updated_at) >= Date.parse(d.instant(started, quote.duration_s)), 'Completion precedes driving duration.');
    check((['cancelled', 'driver_cancelled'].includes(trip.status)) === (trip.cancellation_reason !== null), 'Cancellation reason mismatch.');
    if (['completed', 'cancelled', 'driver_cancelled'].includes(trip.status)) {
      const receipt = d.find(data.receipts, trip.receipt_id);
      const fee = trip.status === 'driver_cancelled' ? 0 : d.cancellationCost(data, trip, trip.updated_at).fee_cents;
      const amount = trip.status === 'completed' ? quote.fare_cents : fee;
      check(receipt.trip_id === trip.id && receipt.amount_cents === amount && receipt.created_at === trip.updated_at && receipt.kind === (trip.status === 'completed' ? 'trip' : 'cancellation'), 'Settlement does not match the terminal trip.');
      check(trip.payment_status === receipt.payment_status, 'Trip payment mismatch.');
      check(JSON.stringify(receipt.fare_breakdown) === JSON.stringify(trip.status === 'completed' ? quote.fare_breakdown : d.cancellationBreakdown(amount)), 'Receipt must preserve the accepted fare breakdown.');
    } else check(trip.receipt_id === null && trip.payment_status === (trip.status === 'unavailable' ? 'not_charged' : 'pending'), 'Unsettled trip has invalid payment status.');
  }
  check(new Set(data.receipts.map(r => r.trip_id)).size === data.receipts.length, 'Duplicate settlement for trip.');
  for (const receipt of data.receipts) {
    const trip = d.find(data.trips, receipt.trip_id);
    check(JSON.stringify(d.bookingFields(receipt)) === JSON.stringify(d.bookingFields(trip)), 'Receipt rider and pickup mismatch.');
    check(receipt.account_id === data.account_id && trip.receipt_id === receipt.id && ['completed', 'cancelled', 'driver_cancelled'].includes(trip.status), 'Orphan receipt.');
    check(receipt.payment_status === (receipt.amount_cents > 0 ? 'succeeded' : 'not_charged'), 'Invalid simulated payment outcome.');
  }
}
module.exports = {validateSeed, records: data => data.trips, objects: data => [...data.quotes, ...data.trips, ...data.receipts].map(x => x.id), references: () => []};
