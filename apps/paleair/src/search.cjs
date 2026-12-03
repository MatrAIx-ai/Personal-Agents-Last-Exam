'use strict';
// Workflow 1: search and fare detail. Reads only. The App lists and states
// rules; it never ranks, recommends or judges a flight against anyone's rules.
const catalog = require('./catalog.cjs');
const clock = require('./clock.cjs');
const derive = require('./derive.cjs');
const pricing = require('./pricing.cjs');
const views = require('./views.cjs');
const { fail } = require('./domain-utils.cjs');

function requireAirport(data, code) {
  if (!catalog.airport(data, code)) fail('unknown_airport', 'Airport ' + code + ' is not served by PaleAir.');
}

function localDepartureDate(data, flight) {
  return clock.localDate(flight.departure_ms, catalog.airport(data, flight.origin).timezone);
}

// Listing shown for a flight inside a connection: the home carrier's number
// when it markets the flight, otherwise the first listing.
function preferredListing(data, flight, carrierFilter) {
  const home = data.network.carriers.find((c) => c.home).code;
  const wanted = carrierFilter || home;
  return flight.listings.find((l) => catalog.carrierOfNumber(l) === wanted) || (carrierFilter ? null : flight.listings[0]);
}

function sellable(flight, now, data) {
  return !flight.canceled && now <= flight.departure_ms - data.policy.booking_cutoff_minutes * clock.MINUTE;
}

function fareOptions(data, legs, now, counts, travelers, tripType) {
  return data.fare_brands.map((b) => {
    const offered = !(b.round_trip_only && tripType === 'one_way');
    const fares = legs.map(({ flight }) => pricing.segmentFare(data, flight, b.brand_id, now));
    const sold = fares.every(Boolean);
    const seats = sold ? Math.min(...legs.map(({ flight }) => derive.seatsLeft(flight, b.brand_id, counts))) : 0;
    const perTraveler = sold ? fares.reduce((a, f) => a + f.total_cents, 0) : null;
    return {
      fare_brand: b.brand_id,
      name: b.name,
      offered: offered && sold,
      not_offered_reason: !offered ? 'Sold only on round-trip itineraries.' : !sold ? 'Not sold on this flight.' : null,
      price_per_traveler_cents: offered ? perTraveler : null,
      total_cents: offered && perTraveler !== null ? perTraveler * travelers : null,
      seats_left: offered ? seats : 0,
      available: offered && sold && seats >= travelers,
      rules: pricing.brandRules(b),
    };
  });
}

function option(data, legs, now, counts, travelers, tripType) {
  const first = legs[0].flight;
  const last = legs[legs.length - 1].flight;
  return {
    option_id: legs.map((l) => l.listing_id).join('+'),
    stops: legs.length - 1,
    departs_at: views.iso(first.departure_ms, first.origin, data),
    arrives_at: views.iso(last.arrival_ms, last.destination, data),
    duration_minutes: Math.round((last.arrival_ms - first.departure_ms) / 60000),
    connection: legs.length > 1 ? {
      airport: catalog.airportView(data, first.destination),
      minutes: Math.round((legs[1].flight.departure_ms - first.arrival_ms) / 60000),
    } : null,
    flights: legs.map((l) => views.listingView(data, l.listing_id, l.flight)),
    fares: fareOptions(data, legs, now, counts, travelers, tripType),
  };
}

function searchDirection(data, { origin, destination, date, carrier, maxConnections, travelers, tripType }, now, counts) {
  const sched = catalog.schedule(data);
  const p = data.policy;
  const current = (f) => catalog.currentFlight(data, f.op_flight_id, now);
  const fromOrigin = (sched.byOrigin.get(origin) || []).map(current).filter((f) => sellable(f, now, data) && localDepartureDate(data, f) === date);
  const options = [];
  for (const f of fromOrigin.filter((x) => x.destination === destination)) {
    for (const l of f.listings) {
      if (carrier && catalog.carrierOfNumber(l) !== carrier) continue;
      options.push(option(data, [{ listing_id: l, flight: f }], now, counts, travelers, tripType));
    }
  }
  if (maxConnections >= 1) {
    for (const f1 of fromOrigin.filter((x) => x.destination !== destination)) {
      const l1 = preferredListing(data, f1, carrier);
      if (!l1) continue;
      for (const raw of sched.byOrigin.get(f1.destination) || []) {
        if (raw.destination !== destination) continue;
        const f2 = current(raw);
        const gap = (f2.departure_ms - f1.arrival_ms) / clock.MINUTE;
        if (gap < p.min_connection_minutes || gap > p.max_connection_minutes || !sellable(f2, now, data)) continue;
        const l2 = preferredListing(data, f2, carrier);
        if (!l2) continue;
        options.push(option(data, [{ listing_id: l1, flight: f1 }, { listing_id: l2, flight: f2 }], now, counts, travelers, tripType));
      }
    }
  }
  options.sort((a, b) => Date.parse(a.departs_at) - Date.parse(b.departs_at) || a.duration_minutes - b.duration_minutes || (a.option_id < b.option_id ? -1 : 1));
  return { origin, destination, date, options };
}

function search(data, ctx, args) {
  const now = Date.parse(ctx.virtual_now);
  requireAirport(data, args.origin);
  requireAirport(data, args.destination);
  if (args.origin === args.destination) fail('invalid_arguments', 'Origin and destination must differ.');
  if (args.carrier && !catalog.carrier(data, args.carrier)) fail('unknown_carrier', 'Carrier ' + args.carrier + ' is not sold by PaleAir.');
  if (!clock.isDate(args.depart_date) || (args.return_date !== undefined && !clock.isDate(args.return_date))) fail('invalid_arguments', 'Dates use YYYY-MM-DD.');
  if (args.return_date && args.return_date < args.depart_date) fail('invalid_arguments', 'The return date is before the departure date.');
  const tripType = args.return_date ? 'round_trip' : 'one_way';
  const travelers = args.travelers || 1;
  const common = { carrier: args.carrier, maxConnections: args.max_connections === undefined ? 1 : args.max_connections, travelers, tripType };
  const counts = derive.occupancy(data, now);
  const sched = data.schedule;
  const result = {
    trip_type: tripType,
    travelers,
    schedule_window: { first_date: sched.start_date, last_date: clock.addDays(sched.start_date, sched.days - 1) },
    outbound: searchDirection(data, { ...common, origin: args.origin, destination: args.destination, date: args.depart_date }, now, counts),
    return: null,
    notes: 'Prices are per traveler and include taxes and fees. Each partner flight is listed under each flight number that sells it.',
  };
  if (args.return_date) result.return = searchDirection(data, { ...common, origin: args.destination, destination: args.origin, date: args.return_date }, now, counts);
  return result;
}

// Flight details for one listing: carriers, aircraft model and every fare brand.
function fareDetail(data, ctx, args) {
  const now = Date.parse(ctx.virtual_now);
  const flight = catalog.flightByListing(data, args.listing_id, now);
  if (!flight) fail('not_found', 'Flight ' + args.listing_id + ' is not in the schedule.');
  const counts = derive.occupancy(data, now);
  const tripType = args.trip_type || 'one_way';
  const travelers = args.travelers || 1;
  return {
    flight: { ...views.listingView(data, args.listing_id, flight), aircraft: flight.aircraft },
    operated_by: catalog.carrier(data, flight.operating_carrier).name,
    other_listings: flight.listings.filter((l) => l !== args.listing_id),
    trip_type: tripType,
    fares: fareOptions(data, [{ listing_id: args.listing_id, flight }], now, counts, travelers, tripType),
  };
}

function policies(data) {
  const p = data.policy;
  return {
    currency: p.currency,
    advance_pricing: p.advance_pricing.map((t) => ({ ...t })),
    taxes: { tax_basis_points: p.tax_basis_points, segment_fee_cents: p.segment_fee_cents },
    free_cancellation_hours: p.free_cancel_hours,
    checkin: { opens_hours_before: p.checkin_open_hours, closes_minutes_before: p.checkin_close_minutes },
    booking_cutoff_minutes: p.booking_cutoff_minutes,
    connections: { min_minutes: p.min_connection_minutes, max_minutes: p.max_connection_minutes, max_connections: 1 },
    travel_credit_valid_days: p.credit_valid_days,
    payment_holds: 'Some banks verify a new booking before it is ticketed. A held booking keeps its seats and fare but is not ticketed or charged until the bank approves; if the bank has not approved by the release time, the booking is released and nothing is charged. The release time is the earlier of the hold period and 3 hours before the first departure.',
    name_corrections: { max_changed_characters: p.name_correction_max_chars, date_of_birth: 'correctable', known_traveler_number: 'correctable' },
    disruptions: 'When PaleAir changes a schedule or cancels a flight, it offers alternatives at no charge until the offer expires; a refund to the original payment is also available.',
    fare_brands: data.fare_brands.map(pricing.brandRules),
    services: data.policy.services.map((s) => ({ ...s })),
  };
}

function status(data, ctx, args) {
  const now = Date.parse(ctx.virtual_now);
  const flight = catalog.flightByListing(data, args.listing_id, now);
  if (!flight) fail('not_found', 'Flight ' + args.listing_id + ' is not in the schedule.');
  const v = views.listingView(data, args.listing_id, flight);
  return {
    flight: v,
    scheduled_departs_at: views.iso(flight.scheduled_departure_ms, flight.origin, data),
    scheduled_arrives_at: views.iso(flight.scheduled_arrival_ms, flight.destination, data),
    gate: flight.canceled ? null : flight.gate,
    delay_minutes: Math.max(0, Math.round((flight.departure_ms - flight.scheduled_departure_ms) / 60000)),
  };
}

module.exports = {
  tools: {
    'paleair.airports.list': (data) => ({ airports: data.network.airports.map((a) => ({ ...a })) }),
    'paleair.carriers.list': (data) => ({ carriers: data.network.carriers.map((c) => ({ code: c.code, name: c.name, country: c.country, home: c.home })) }),
    'paleair.flights.search': search,
    'paleair.fares.get': fareDetail,
    'paleair.policies.get': policies,
    'paleair.status.get': status,
  },
  readOnly: true,
};
