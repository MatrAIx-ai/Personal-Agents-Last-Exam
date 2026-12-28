'use strict';
// Business operations. Money is integer cents, miles are integer miles, times
// come from ctx.virtual_now, and Core owns commit and versioning: handlers
// change the working copy of the seed-shaped state and return { data, result }.
// Flights and fares are always resolved from the schedule as the run sees it
// (src/live.cjs); callers name a flight and a cabin, never a price.
const c = require('./common.cjs');
const { fail, copy, log, findBooking, nextRecordId, makeUniqueCode, addLedger, validateCard, hasCard, newYorkInstant, dollars, miles } = c;
const K = require('./catalog.cjs');
const L = require('./live.cjs');

const departed = (ctx, seg) => newYorkInstant(seg.date, seg.depart_local) <= Date.parse(ctx.virtual_now);
const segmentOpen = seg => seg.status !== 'cancelled' && seg.status !== 'cancelled_by_airline';

function segmentParty(seg, adults, children) {
  const fare = K.farePortionCents(seg.adult_total_cents) * adults + K.farePortionCents(seg.child_total_cents) * children;
  const taxes = K.taxPortionCents(seg.adult_total_cents) * adults + K.taxPortionCents(seg.child_total_cents) * children;
  return { party_fare_cents: fare, party_taxes_cents: taxes, party_total_cents: fare + taxes };
}

function getCatalog(ctx) {
  const hist = K.HISTORY.records;
  return {
    as_of: ctx.virtual_now,
    airports: copy(K.AIRPORTS), fare_products: copy(K.FARE_PRODUCTS), baggage_fees: copy(K.FEES),
    snapshot: { kind: 'real', routes: copy(K.ROUTE_DATES), flights: K.SNAPSHOT.records.length, collected_from: '2026-12-02', collected_to: '2026-12-03' },
    derived: {
      kind: 'synthetic', first_date: '2025-01-01', last_date: '2026-12-02', flights: hist.length,
      routes: [
        { from_code: 'ATL', to_code: 'JFK', days: 'every day', flights: hist.filter(r => r.from_code === 'ATL').length },
        { from_code: 'JFK', to_code: 'ATL', days: 'Wednesdays only', flights: hist.filter(r => r.from_code === 'JFK').length },
      ],
    },
    rules: {
      child_fare_percent: Math.round(K.CHILD_FARE_RATIO * 100), miles_earned_per_dollar: K.MILES_PER_DOLLAR_EARN,
      miles_price: 'Cash total in cents rounded up to the nearest 100 miles', max_passengers: 9,
    },
  };
}

const byTravelDate = (a, b) => (b.segments[0].date + b.segments[0].depart_local).localeCompare(a.segments[0].date + a.segments[0].depart_local) || b.created_at.localeCompare(a.created_at);

function bookingView(b) {
  const view = copy(b);
  view.segments = b.segments.map(s => {
    const p = segmentParty(s, b.adults, b.children);
    const prod = K.fareProduct(s.fare_product_id);
    return { ...copy(s), duration_label: K.formatDuration(s.duration_min), fare_product_name: prod.name, ...p };
  });
  return view;
}

function getAccount(data) {
  return {
    account: copy(data.account), travelers: copy(data.travelers), preferences: copy(data.preferences),
    ledger: copy([...data.ledger].reverse()),
    past_bookings: data.bookings.filter(b => b.status === 'completed').sort(byTravelDate).map(bookingView),
    counts: {
      active: data.bookings.filter(b => b.status === 'active').length,
      completed: data.bookings.filter(b => b.status === 'completed').length,
      cancelled: data.bookings.filter(b => b.status === 'cancelled').length,
    },
  };
}

// Refund of a whole reservation. The preview and the cancel run this same
// function, so they always agree. Normal fare rules: First Class to the
// original form of payment, Main Cabin and Extra Legroom as new travel credit
// (cash) or miles returned (award). Modeled rule (14 CFR part 260): when a
// segment was cancelled by the airline or had a significant schedule change,
// the whole reservation refunds to the original form of payment whatever the
// cabin. Miles earned on the booking are clawed back in every case.
function refundBasis(booking) {
  const live = booking.segments.filter(s => s.status !== 'cancelled');
  if (live.some(s => s.disruption === 'airline_cancellation')) return 'airline_cancellation';
  if (live.some(s => s.disruption === 'schedule_change')) return 'schedule_change';
  return 'fare_rule';
}
function computeRefund(data, booking) {
  const basis = refundBasis(booking);
  const r = {
    booking_id: booking.id, code: booking.code, payment_method: booking.payment_method, card_last4: booking.card_last4,
    total_paid_cents: booking.total_cents, refund_basis: basis,
    card_refund_cents: 0, travel_credit_restored_cents: 0, travel_credit_issued_cents: 0,
    miles_returned: 0, miles_clawed_back: 0, lines: [], summary: '',
  };
  const ORIGINAL = basis === 'fare_rule' ? 'Refunded to your original form of payment' : basis === 'airline_cancellation'
    ? 'Flight cancelled by Heronwing: refunded to your original form of payment' : 'Significant schedule change: refunded to your original form of payment';
  const line = (s, outcome, cents, milesAmount) => r.lines.push({ segment_id: s.id, flight_number: s.flight_number, route: `${s.from_code} to ${s.to_code}`, fare_product_name: K.fareProduct(s.fare_product_id).name, outcome, amount_cents: cents, amount_miles: milesAmount });
  const live = booking.segments.filter(s => s.status !== 'cancelled');
  if (booking.payment_method === 'miles') {
    r.miles_returned = booking.miles_used;
    // A card that paid a miles shortfall on a change follows the fare rule too.
    const toCard = basis !== 'fare_rule' || live.every(s => s.fare_rule === 'refundable');
    if (toCard) r.card_refund_cents = booking.card_charged_cents; else r.travel_credit_issued_cents = booking.card_charged_cents;
    for (const s of live) line(s, basis === 'fare_rule' ? 'Miles returned to your Heronwing Miles account' : ORIGINAL, 0, K.milesPriceFor(segmentParty(s, booking.adults, booking.children).party_total_cents));
  } else {
    let refundable = 0;
    for (const s of live) {
      const value = segmentParty(s, booking.adults, booking.children).party_total_cents;
      if (basis !== 'fare_rule' || s.fare_rule === 'refundable') { refundable += value; line(s, ORIGINAL, value, 0); }
      else { r.travel_credit_issued_cents += value; line(s, 'Issued as travel credit for future travel', value, 0); }
    }
    r.travel_credit_restored_cents = Math.min(refundable, booking.travel_credit_used_cents);
    r.card_refund_cents = refundable - r.travel_credit_restored_cents;
  }
  if (booking.miles_earned > 0) r.miles_clawed_back = Math.min(booking.miles_earned, data.account.miles_balance + r.miles_returned);
  const parts = [];
  if (basis === 'airline_cancellation') parts.push('Flight cancelled by Heronwing');
  if (basis === 'schedule_change') parts.push('Significant schedule change');
  if (r.card_refund_cents) parts.push(`${dollars(r.card_refund_cents)} back to your card`);
  if (r.travel_credit_restored_cents) parts.push(`${dollars(r.travel_credit_restored_cents)} back to your travel credit`);
  if (r.travel_credit_issued_cents) parts.push(`${dollars(r.travel_credit_issued_cents)} issued as travel credit`);
  if (r.miles_returned) parts.push(`${miles(r.miles_returned)} miles back to Heronwing Miles`);
  if (r.miles_clawed_back) parts.push(`${miles(r.miles_clawed_back)} miles earned on this trip removed`);
  r.summary = parts.length ? parts.join('; ') + '.' : 'No refund due.';
  return r;
}

// A bookable leg: the flight exists on that date, has not departed, is not
// cancelled, and the cabin is offered and not sold out.
function resolveLeg(ctx, data, leg) {
  if (leg.from_code === leg.to_code) fail('invalid_arguments', "Origin and destination can't be the same.");
  const flight = L.liveFlight(data, leg.from_code, leg.to_code, leg.date, leg.flight_number);
  if (!flight) fail('unknown_flight', `Flight ${leg.flight_number} from ${leg.from_code} to ${leg.to_code} isn't available on ${leg.date}.`);
  if (newYorkInstant(flight.date, flight.depart_local) <= Date.parse(ctx.virtual_now)) fail('departed', `Flight ${flight.flight_number} on ${flight.date} has already departed.`);
  if (flight.flight_status === 'cancelled') fail('flight_cancelled', `Flight ${flight.flight_number} on ${flight.date} is cancelled.`);
  const prod = K.fareProduct(leg.fare_product_id);
  if (!prod) fail('unknown_fare', "That fare type isn't available.");
  const cell = flight.fares.find(x => x.product_id === prod.id);
  if (!cell || cell.total_cents == null) fail('sold_out', `${prod.name} is sold out on ${flight.flight_number}.`);
  return { flight, prod, adultTotal: cell.total_cents };
}

function segmentFrom(id, direction, flight, prod, adultTotal) {
  return {
    id, direction, flight_key: flight.flight_key, flight_number: flight.flight_number, from_code: flight.from_code, to_code: flight.to_code,
    date: flight.date, depart_local: flight.depart_local, arrive_local: flight.arrive_local, arrive_day_offset: flight.arrive_day_offset,
    duration_min: flight.duration_min, aircraft: flight.aircraft || null, stops: flight.stops, via_code: flight.via_code, layover_label: flight.layover_label,
    fare_product_id: prod.id, fare_rule: prod.rule, adult_total_cents: adultTotal, child_total_cents: K.childTotalFor(adultTotal),
    status: 'active', original_depart_local: flight.original_depart_local, original_arrive_local: flight.original_arrive_local,
    data_source: flight.provenance.kind, disruption: null,
  };
}

function createBooking(ctx, data, args) {
  const acct = data.account;
  const party = args.adults + args.children;
  if (party > 9) fail('invalid_arguments', 'Up to 9 passengers per booking.');
  if (args.passengers.length !== party) fail('invalid_arguments', 'Passenger details are required for every traveler.');
  const adultCount = args.passengers.filter(p => p.pax_type === 'adult').length;
  if (adultCount !== args.adults || party - adultCount !== args.children) fail('invalid_arguments', "Passenger types don't match the traveler counts.");
  if (args.trip_type === 'roundtrip' && !args.return_leg) fail('invalid_arguments', 'A round trip needs a return flight.');
  if (args.trip_type === 'oneway' && args.return_leg) fail('invalid_arguments', "A one-way trip can't include a return flight.");
  if (args.return_leg) {
    if (args.return_leg.from_code !== args.outbound.to_code || args.return_leg.to_code !== args.outbound.from_code) fail('invalid_arguments', 'The return flight must fly back to your origin.');
    if (args.return_leg.date < args.outbound.date) fail('invalid_arguments', "The return date can't be before the departure date.");
  }
  const legs = [['outbound', args.outbound], ...(args.return_leg ? [['return', args.return_leg]] : [])];
  let fareCents = 0, taxesCents = 0, milesTotal = 0;
  const segments = legs.map(([direction, leg], i) => {
    const r = resolveLeg(ctx, data, leg);
    const seg = segmentFrom(`seg-${i + 1}`, direction, r.flight, r.prod, r.adultTotal);
    const p = segmentParty(seg, args.adults, args.children);
    fareCents += p.party_fare_cents; taxesCents += p.party_taxes_cents; milesTotal += K.milesPriceFor(p.party_total_cents);
    return seg;
  });
  if (segments.length === 2 && newYorkInstant(segments[1].date, segments[1].depart_local) <= newYorkInstant(segments[0].date, segments[0].depart_local)) {
    fail('invalid_arguments', 'The return flight must depart after the outbound flight.');
  }
  const totalCents = fareCents + taxesCents;
  let cardLast4 = null, milesUsed = 0, creditUsed = 0, cardCharged = 0;
  if (args.payment_method === 'miles') {
    milesUsed = milesTotal;
    if (acct.miles_balance < milesUsed) fail('insufficient_miles', `Not enough Heronwing Miles: this trip costs ${miles(milesUsed)} miles and your balance is ${miles(acct.miles_balance)}.`);
  } else if (args.payment_method === 'travel_credit') {
    if (acct.travel_credit_cents <= 0) fail('no_travel_credit', 'You have no travel credit to apply.');
    creditUsed = Math.min(acct.travel_credit_cents, totalCents);
    cardCharged = totalCents - creditUsed;
    if (cardCharged > 0) {
      if (!hasCard(args)) fail('card_required', `Your travel credit covers ${dollars(creditUsed)}; add a card for the remaining ${dollars(cardCharged)}.`);
      cardLast4 = validateCard(args);
    }
  } else {
    cardLast4 = validateCard(args);
    cardCharged = totalCents;
  }
  const milesEarned = args.payment_method === 'miles' ? 0 : Math.round((fareCents / 100) * K.MILES_PER_DOLLAR_EARN);
  const code = makeUniqueCode(ctx, data);
  const booking = {
    id: nextRecordId(data, 'bookings', 'booking'), code, account_id: data.account_id, status: 'active', trip_type: args.trip_type,
    adults: args.adults, children: args.children, passengers: copy(args.passengers), contact_email: args.contact_email,
    contact_phone: args.contact_phone || '', payment_method: args.payment_method, card_last4: cardLast4,
    fare_cents: fareCents, taxes_cents: taxesCents, total_cents: totalCents, miles_used: milesUsed, miles_earned: milesEarned,
    travel_credit_used_cents: creditUsed, card_charged_cents: cardCharged, segments, changes: [], notices: [],
    refund: null, created_at: ctx.virtual_now, cancelled_at: null,
  };
  data.bookings.push(booking);
  addLedger(ctx, data, 'miles_spent', { miles: -milesUsed }, `Award ticket ${code}`, code);
  addLedger(ctx, data, 'travel_credit_spent', { credit: -creditUsed }, `Travel credit applied to ${code}`, code);
  addLedger(ctx, data, 'card_charge', { card: cardCharged }, `Card ending ${cardLast4} charged for ${code}`, code);
  addLedger(ctx, data, 'miles_earned', { miles: milesEarned }, `Miles earned on ${code} (${K.MILES_PER_DOLLAR_EARN} per $1 of fare)`, code);
  log(ctx, 'heronwing.booking_created', { booking_id: booking.id, booking_code: code });
  return { booking: bookingView(booking) };
}

function openBooking(ctx, data, bookingId) {
  const booking = findBooking(data, bookingId);
  if (booking.status === 'cancelled') fail('invalid_state', 'This reservation has already been cancelled.');
  if (booking.status === 'completed' || booking.segments.some(s => segmentOpen(s) && departed(ctx, s))) fail('invalid_state', 'This trip has already started or been flown.');
  return booking;
}

function cancelBooking(ctx, data, args, previewOnly) {
  const booking = openBooking(ctx, data, args.booking_id);
  const refund = computeRefund(data, booking);
  if (previewOnly) return { preview: refund };
  booking.status = 'cancelled';
  booking.cancelled_at = ctx.virtual_now;
  booking.refund = copy(refund);
  for (const s of booking.segments) if (s.status !== 'cancelled_by_airline') s.status = 'cancelled';
  const code = booking.code;
  addLedger(ctx, data, 'card_refund', { card: -refund.card_refund_cents }, `Refund to card ending ${booking.card_last4} for ${code}`, code);
  addLedger(ctx, data, 'travel_credit_restored', { credit: refund.travel_credit_restored_cents }, `Travel credit restored from cancelling ${code}`, code);
  addLedger(ctx, data, 'travel_credit_issued', { credit: refund.travel_credit_issued_cents }, `Travel credit issued from cancelling ${code}`, code);
  addLedger(ctx, data, 'miles_returned', { miles: refund.miles_returned }, `Miles returned from cancelling ${code}`, code);
  addLedger(ctx, data, 'miles_clawback', { miles: -refund.miles_clawed_back }, `Miles earned on ${code} removed after cancellation`, code);
  log(ctx, 'heronwing.booking_cancelled', { booking_id: booking.id, booking_code: code });
  return { booking: bookingView(booking), preview: copy(refund) };
}

function operableSegment(ctx, booking, segmentId) {
  const seg = booking.segments.find(s => s.id === segmentId);
  if (!seg) fail('not_found', 'That flight is not on this reservation.');
  if (seg.status === 'cancelled') fail('invalid_state', "That flight is cancelled and can't be changed.");
  if (segmentOpen(seg) && departed(ctx, seg)) fail('invalid_state', 'That flight has already departed.');
  return seg;
}

function changeQuote(booking, seg, offerFare) {
  const old = segmentParty(seg, booking.adults, booking.children).party_total_cents;
  const diffCents = offerFare.party_total_cents - old;
  const diffMiles = booking.payment_method === 'miles' ? K.milesPriceFor(offerFare.party_total_cents) - K.milesPriceFor(old) : 0;
  return { old, diffCents, diffMiles };
}

function changeOptions(ctx, data, args) {
  const booking = findBooking(data, args.booking_id);
  if (booking.status !== 'active') fail('invalid_state', "That reservation can't be changed.");
  const seg = operableSegment(ctx, booking, args.segment_id);
  const old = segmentParty(seg, booking.adults, booking.children).party_total_cents;
  const options = [];
  for (const f of L.liveRoute(data, seg.from_code, seg.to_code, args.new_date)) {
    if (f.flight_key === seg.flight_key || f.flight_status === 'cancelled') continue;
    if (newYorkInstant(f.date, f.depart_local) <= Date.parse(ctx.virtual_now)) continue;
    const offer = L.buildOffer(f, booking.adults, booking.children);
    const fare = offer.fares.find(x => x.product_id === seg.fare_product_id);
    if (!fare || fare.sold_out) continue;
    const q = seg.disruption ? { diffCents: 0, diffMiles: 0 } : changeQuote(booking, seg, fare);
    options.push({ offer, new_total_cents: seg.disruption ? old : fare.party_total_cents, diff_cents: q.diffCents, diff_miles: q.diffMiles });
  }
  return {
    booking_id: booking.id, segment_id: seg.id, fare_product_id: seg.fare_product_id, fare_product_name: K.fareProduct(seg.fare_product_id).name,
    old_total_cents: old, old_miles_value: booking.payment_method === 'miles' ? K.milesPriceFor(old) : 0,
    payment_method: booking.payment_method, free_change: Boolean(seg.disruption), options,
  };
}

function changeBooking(ctx, data, args) {
  const booking = findBooking(data, args.booking_id);
  if (booking.status !== 'active') fail('invalid_state', "That reservation can't be changed.");
  const seg = operableSegment(ctx, booking, args.segment_id);
  const r = resolveLeg(ctx, data, { from_code: seg.from_code, to_code: seg.to_code, date: args.new_date, flight_number: args.new_flight_number, fare_product_id: seg.fare_product_id });
  if (r.flight.flight_key === seg.flight_key) fail('no_change', 'This is already the flight on the reservation.');
  // After an airline cancellation or a significant schedule change the move is
  // free: the segment keeps what was paid and no difference is settled.
  const free = Boolean(seg.disruption);
  const next = segmentFrom(seg.id, seg.direction, r.flight, r.prod, free ? seg.adult_total_cents : r.adultTotal);
  const other = booking.segments.find(s => s.id !== seg.id && segmentOpen(s));
  if (other) {
    const first = seg.direction === 'outbound' ? next : other, second = seg.direction === 'outbound' ? other : next;
    if (newYorkInstant(second.date, second.depart_local) <= newYorkInstant(first.date, first.depart_local)) fail('invalid_arguments', 'The return flight must depart after the outbound flight.');
  }
  const acct = data.account;
  const oldParty = segmentParty(seg, booking.adults, booking.children);
  const newParty = segmentParty(next, booking.adults, booking.children);
  const diffCents = newParty.party_total_cents - oldParty.party_total_cents;
  let diffMiles = 0, milesMove = 0, creditMove = 0, cardCharge = 0, cardLast4 = null, settled = 'none';
  if (free) {
    // nothing to settle
  } else if (booking.payment_method === 'miles') {
    diffMiles = K.milesPriceFor(newParty.party_total_cents) - K.milesPriceFor(oldParty.party_total_cents);
    if (diffMiles > 0 && acct.miles_balance < diffMiles) {
      if (!hasCard(args)) fail('insufficient_miles', `This change needs ${miles(diffMiles)} more miles and your balance is ${miles(acct.miles_balance)}. Add a card to pay the difference.`);
      cardLast4 = validateCard(args);
      cardCharge = diffMiles; // a card covers a miles shortfall at 1 cent per mile (simulated)
      settled = 'card';
    } else if (diffMiles !== 0) {
      milesMove = -diffMiles;
      settled = 'miles';
    }
  } else if (diffCents > 0) {
    if (!hasCard(args)) fail('card_required', `A card is required to pay the fare difference of ${dollars(diffCents)}.`);
    cardLast4 = validateCard(args);
    cardCharge = diffCents;
    settled = 'card';
  } else if (diffCents < 0) {
    creditMove = -diffCents;
    settled = 'travel_credit';
  }
  booking.changes.push({
    at: ctx.virtual_now, segment_id: seg.id, from_flight_key: seg.flight_key, to_flight_key: next.flight_key,
    difference_cents: diffCents, difference_miles: diffMiles, settled_by: settled, free_change: free,
  });
  next.status = 'changed';
  booking.segments[booking.segments.indexOf(seg)] = next;
  booking.fare_cents += newParty.party_fare_cents - oldParty.party_fare_cents;
  booking.taxes_cents += newParty.party_taxes_cents - oldParty.party_taxes_cents;
  booking.total_cents = booking.fare_cents + booking.taxes_cents;
  booking.miles_used -= milesMove;
  booking.card_charged_cents += cardCharge;
  if (cardLast4) booking.card_last4 = cardLast4;
  const code = booking.code;
  addLedger(ctx, data, milesMove > 0 ? 'miles_returned' : 'miles_spent', { miles: milesMove }, `Flight change on ${code}`, code);
  addLedger(ctx, data, 'card_charge', { card: cardCharge }, `Card ending ${cardLast4} charged for the change on ${code}`, code);
  addLedger(ctx, data, 'travel_credit_issued', { credit: creditMove }, `Fare difference returned as travel credit on ${code}`, code);
  log(ctx, 'heronwing.booking_changed', { booking_id: booking.id, booking_code: code });
  return { booking: bookingView(booking), diff_cents: diffCents, diff_miles: diffMiles, settled_by: settled };
}

function flightStatus(data, args) {
  const matches = K.flightsByNumber(args.flight_number, args.date).map(f => L.overlay(data, f));
  const empty = {
    found: false, flight_number: null, from_code: null, to_code: null, date: null, depart_local: null, arrive_local: null,
    arrive_day_offset: null, duration_label: null, aircraft: null, stops: null, via_code: null, flight_status: null,
    original_depart_local: null, original_arrive_local: null, terminal: null, gate: null, position: null,
  };
  if (matches.length === 0) return empty;
  const f = matches[0];
  // Only schedule facts the data hold are reported: terminal, gate and live
  // position are never invented.
  return {
    found: true, flight_number: f.flight_number, from_code: f.from_code, to_code: f.to_code, date: f.date,
    depart_local: f.depart_local, arrive_local: f.arrive_local, arrive_day_offset: f.arrive_day_offset,
    duration_label: K.formatDuration(f.duration_min), aircraft: f.aircraft || null, stops: f.stops, via_code: f.via_code,
    flight_status: f.flight_status, original_depart_local: f.original_depart_local, original_arrive_local: f.original_arrive_local,
    terminal: null, gate: null, position: null,
  };
}

function handleTool(ctx, data, name, args) {
  switch (name) {
    case 'heronwing.catalog.get': return { data, result: getCatalog(ctx) };
    case 'heronwing.flights.search': {
      if (!K.AIRPORT_MAP.has(args.from_code) || !K.AIRPORT_MAP.has(args.to_code)) fail('invalid_arguments', 'Unknown airport code.');
      if (args.from_code === args.to_code) fail('invalid_arguments', "Origin and destination can't be the same.");
      if (args.adults + args.children > 9) fail('invalid_arguments', 'Up to 9 passengers per booking.');
      const now = Date.parse(ctx.virtual_now);
      let flights = L.liveRoute(data, args.from_code, args.to_code, args.date)
        .filter(f => newYorkInstant(f.date, f.depart_local) > now)
        .map(f => L.buildOffer(f, args.adults, args.children));
      if (args.refundable_only) flights = flights.map(f => ({ ...f, fares: f.fares.filter(x => x.rule === 'refundable') })).filter(f => f.fares.length > 0);
      return { data, result: { date: args.date, coverage: K.coverage(args.from_code, args.to_code, args.date), flights } };
    }
    case 'heronwing.account.get': return { data, result: getAccount(data) };
    case 'heronwing.bookings.create': return { data, result: createBooking(ctx, data, args) };
    case 'heronwing.bookings.list': {
      let rows = [...data.bookings].sort(byTravelDate);
      if (args.status) rows = rows.filter(b => b.status === args.status);
      return { data, result: { total: rows.length, bookings: rows.map(bookingView) } };
    }
    case 'heronwing.bookings.find': {
      const row = data.bookings.find(b => b.code === args.code.trim().toUpperCase());
      const last = args.last_name.trim().toLowerCase();
      const ok = row && row.passengers.some(p => p.last_name.trim().toLowerCase() === last);
      return { data, result: { booking: ok ? bookingView(row) : null } };
    }
    case 'heronwing.bookings.cancel_preview': return { data, result: cancelBooking(ctx, data, args, true) };
    case 'heronwing.bookings.cancel': return { data, result: cancelBooking(ctx, data, args, false) };
    case 'heronwing.bookings.change_options': return { data, result: changeOptions(ctx, data, args) };
    case 'heronwing.bookings.change': return { data, result: changeBooking(ctx, data, args) };
    case 'heronwing.flights.status': return { data, result: flightStatus(data, args) };
    default: fail('unknown_tool', 'Unknown business operation.');
  }
}

module.exports = { handleTool, computeRefund, resolveLeg, segmentParty };
