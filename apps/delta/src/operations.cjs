'use strict';
// Business operations ported from the verified Delta Space
// (server/src/actions.ts + flights.ts + snapshot.ts), with the Space's
// Dec 9-16, 2026 snapshot replaced by the full crawl corpus (see
// catalog.cjs). All money is integer cents, all miles are integer
// miles, all timestamps come from ctx.virtual_now, and Core owns
// commit/versioning: handlers mutate the working copy of the
// seed-shaped state and return { data, result } with business fields
// only.
const c = require('./common.cjs');
const { fail, copy, log, findBooking, makeUniqueCode, addLedger, validateCard, hasCard } = c;
const {
  AIRPORTS, AIRPORT_MAP, FARE_PRODUCTS, FEES, ROUTE_DATES, SNAPSHOT_TOTAL,
  MILES_PER_DOLLAR_EARN, fareProduct, milesPriceFor, childTotalFor,
  searchFlights, findFlight, flightByNumber, buildOffer, segmentParty, segmentValueCents, formatDuration,
} = require('./catalog.cjs');

function getCatalog() {
  return {
    airports: copy(AIRPORTS), fare_products: copy(FARE_PRODUCTS), baggage_fees: copy(FEES),
    snapshot_routes: Object.values(ROUTE_DATES).map(r => ({ ...r })),
    snapshot_flights: SNAPSHOT_TOTAL,
  };
}

function getAccount(data) {
  const a = data.account;
  return {
    name: a.name, member_number: a.member_number, miles_balance: a.miles_balance,
    ecredit_cents: a.ecredit_cents, ledger: copy([...data.ledger].reverse().slice(0, 30)),
  };
}

// The stored booking plus per-segment party values, as the Space's
// booking view computes them.
function bookingView(b) {
  const view = copy(b);
  view.segments = b.segments.map(s => {
    const p = segmentParty(s, b.adults, b.children);
    const prod = fareProduct(s.fare_product_id);
    return {
      ...copy(s), duration_label: formatDuration(s.duration_min),
      fare_product_name: prod ? prod.name : s.fare_product_id,
      party_fare_cents: p.party_fare_cents, party_taxes_cents: p.party_taxes_cents,
      party_total_cents: p.party_total_cents,
    };
  });
  return view;
}

// Cancel math, ported from the Space's computeCancelPreview: per active
// segment and fare rule. First Class refunds to the original payment,
// Main/Comfort issue an eCredit (cash bookings) or return miles (award
// bookings); earned miles are clawed back, capped at what the account
// can actually give back after miles are returned.
function computeRefund(data, booking) {
  const preview = {
    code: booking.code, payment_method: booking.payment_method, card_last4: booking.card_last4,
    total_paid_cents: booking.total_cents, cash_refund_cents: 0, ecredit_issued_cents: 0,
    miles_returned: 0, miles_clawed_back: 0, forfeited_cents: 0, forfeited_miles: 0, lines: [],
  };
  for (const s of booking.segments) {
    if (s.status === 'cancelled') continue;
    const value = segmentValueCents(s, booking.adults, booking.children);
    const prod = fareProduct(s.fare_product_id);
    const name = prod ? prod.name : s.fare_product_id;
    let outcome = '', amountCents = 0, amountMiles = 0;
    if (booking.payment_method === 'miles') {
      const segMiles = milesPriceFor(value);
      amountMiles = segMiles;
      if (s.fare_rule === 'nonrefundable') {
        preview.forfeited_miles += segMiles;
        outcome = 'Non-refundable — miles forfeited';
      } else {
        preview.miles_returned += segMiles;
        outcome = 'Miles returned to your SkyMiles account';
      }
    } else {
      amountCents = value;
      if (s.fare_rule === 'refundable') {
        preview.cash_refund_cents += value;
        outcome = booking.payment_method === 'ecredit' ? 'Refunded to your eCredit balance' : 'Refunded to your original card';
      } else if (s.fare_rule === 'ecredit') {
        preview.ecredit_issued_cents += value;
        outcome = 'Issued as an eCredit for future travel';
      } else {
        preview.forfeited_cents += value;
        outcome = 'Non-refundable — no refund or credit';
      }
    }
    preview.lines.push({
      segment_id: s.id, flight_number: s.flight_number, route: `${s.from_code} → ${s.to_code}`,
      fare_product_name: name, outcome, amount_cents: amountCents, amount_miles: amountMiles,
    });
  }
  if (booking.miles_earned > 0) {
    preview.miles_clawed_back = Math.min(booking.miles_earned, data.account.miles_balance + preview.miles_returned);
  }
  return preview;
}

function resolveLeg(leg, direction) {
  const flight = findFlight(leg.from_code, leg.to_code, leg.date, leg.flight_number);
  if (!flight) {
    fail('invalid_arguments', `Flight ${leg.flight_number} isn't available on ${leg.date}. This mirror only has snapshot data for ATL → JFK (Dec 3, 2026 – Jan 3, 2027) and JFK → ATL (Dec 9, 16, 23, 2026).`);
  }
  const prod = fareProduct(leg.fare_product_id);
  if (!prod) fail('invalid_arguments', "That fare type isn't available.");
  const cell = flight.fares.find(x => x.product_id === prod.id);
  if (!cell || cell.total_cents == null) fail('invalid_arguments', `${prod.name} is sold out on ${leg.flight_number}.`);
  return { flight, prod, adultTotal: cell.total_cents, direction };
}

function createBooking(ctx, data, args) {
  const acct = data.account;
  const party = args.adults + args.children;
  if (party > 9) fail('invalid_arguments', 'Up to 9 passengers per booking.');
  if (args.passengers.length !== party) fail('invalid_arguments', 'Passenger details are required for every traveler.');
  const adultCount = args.passengers.filter(p => p.pax_type === 'adult').length;
  const childCount = args.passengers.filter(p => p.pax_type === 'child').length;
  if (adultCount !== args.adults || childCount !== args.children) {
    fail('invalid_arguments', "Passenger types don't match the traveler counts from your search.");
  }
  if (args.trip_type === 'roundtrip' && !args.return_leg) fail('invalid_arguments', 'A round trip needs a return flight selected.');
  if (args.trip_type === 'oneway' && args.return_leg) fail('invalid_arguments', "A one-way trip can't include a return flight.");
  if (args.return_leg) {
    if (args.return_leg.from_code !== args.outbound.to_code || args.return_leg.to_code !== args.outbound.from_code) {
      fail('invalid_arguments', 'The return flight must fly back to your origin.');
    }
    if (args.return_leg.date < args.outbound.date) fail('invalid_arguments', "The return date can't be before the departure date.");
  }
  const legs = [{ leg: args.outbound, direction: 'outbound' },
    ...(args.return_leg ? [{ leg: args.return_leg, direction: 'return' }] : [])];
  const resolved = legs.map(({ leg, direction }) => ({ ...resolveLeg(leg, direction), direction }));
  let fareCents = 0, taxesCents = 0, milesTotal = 0;
  const segments = resolved.map((r, i) => {
    const childTotal = childTotalFor(r.adultTotal);
    const p = segmentParty({ adult_total_cents: r.adultTotal, child_total_cents: childTotal }, args.adults, args.children);
    fareCents += p.party_fare_cents; taxesCents += p.party_taxes_cents;
    milesTotal += milesPriceFor(p.party_total_cents);
    return {
      id: `seg-${i + 1}`, direction: r.direction,
      flight_number: r.flight.flight_number, from_code: r.flight.from_code, to_code: r.flight.to_code,
      date: r.flight.date, depart_local: r.flight.depart_local, arrive_local: r.flight.arrive_local,
      arrive_day_offset: r.flight.arrive_day_offset, duration_min: r.flight.duration_min,
      aircraft: r.flight.aircraft, stops: r.flight.stops, via_code: r.flight.via_code,
      layover_label: r.flight.layover_label, fare_product_id: r.prod.id, fare_rule: r.prod.rule,
      adult_total_cents: r.adultTotal, child_total_cents: childTotal, status: 'active',
    };
  });
  const totalCents = fareCents + taxesCents;
  let cardLast4 = null, milesUsed = 0, ecreditUsedCents = 0;
  if (args.payment_method === 'card') {
    cardLast4 = validateCard(args);
  } else if (args.payment_method === 'miles') {
    milesUsed = milesTotal;
    if (acct.miles_balance < milesUsed) {
      fail('invalid_arguments', `Not enough SkyMiles miles: this trip costs ${milesUsed.toLocaleString('en-US')} miles and your balance is ${acct.miles_balance.toLocaleString('en-US')}.`);
    }
  } else {
    ecreditUsedCents = totalCents;
    if (acct.ecredit_cents < totalCents) fail('invalid_arguments', "Your eCredit balance doesn't cover this trip.");
  }
  const milesEarned = args.payment_method === 'miles' ? 0 : Math.round((fareCents / 100) * MILES_PER_DOLLAR_EARN);
  const code = makeUniqueCode(ctx, data);
  const booking = {
    id: c.nextRecordId(data, 'bookings', 'booking'), code, account_id: data.account_id,
    status: 'active', trip_type: args.trip_type, adults: args.adults, children: args.children,
    passengers: copy(args.passengers), contact_email: args.contact_email,
    contact_phone: args.contact_phone || '', payment_method: args.payment_method, card_last4: cardLast4,
    fare_cents: fareCents, taxes_cents: taxesCents, total_cents: totalCents,
    miles_used: milesUsed, miles_earned: milesEarned, ecredit_used_cents: ecreditUsedCents,
    segments, refund: null, created_at: ctx.virtual_now, cancelled_at: null,
  };
  data.bookings.push(booking);
  acct.miles_balance = acct.miles_balance - milesUsed + milesEarned;
  acct.ecredit_cents = acct.ecredit_cents - ecreditUsedCents;
  if (milesUsed) addLedger(ctx, data, 'miles_spent', -milesUsed, 0, `Award ticket ${code}`, code);
  if (milesEarned) addLedger(ctx, data, 'miles_earned', milesEarned, 0, `Miles earned on ${code} (${MILES_PER_DOLLAR_EARN} per $1 of fare)`, code);
  if (ecreditUsedCents) addLedger(ctx, data, 'ecredit_spent', 0, -ecreditUsedCents, `eCredit applied to ${code}`, code);
  log(ctx, 'delta.booking_created', { booking_id: booking.id, booking_code: code });
  return { booking: bookingView(booking) };
}

function cancelBooking(ctx, data, args, previewOnly) {
  const booking = findBooking(data, args.booking_id);
  if (booking.status === 'cancelled') fail('invalid_state', 'This reservation has already been cancelled.');
  const preview = computeRefund(data, booking);
  if (previewOnly) return { preview };
  const acct = data.account;
  const refundToEcredit = booking.payment_method === 'ecredit' ? preview.cash_refund_cents : 0;
  acct.miles_balance = acct.miles_balance + preview.miles_returned - preview.miles_clawed_back;
  acct.ecredit_cents = acct.ecredit_cents + preview.ecredit_issued_cents + refundToEcredit;
  booking.status = 'cancelled';
  booking.cancelled_at = ctx.virtual_now;
  booking.refund = preview;
  for (const s of booking.segments) s.status = 'cancelled';
  if (preview.cash_refund_cents > 0 && booking.payment_method === 'card') {
    addLedger(ctx, data, 'card_refund', 0, 0, `Refund to card ••${booking.card_last4 ?? ''} for ${booking.code}`, booking.code);
  }
  if (refundToEcredit > 0) addLedger(ctx, data, 'ecredit_refund', 0, refundToEcredit, `Refund back to eCredit balance for ${booking.code}`, booking.code);
  if (preview.ecredit_issued_cents > 0) addLedger(ctx, data, 'ecredit_issued', 0, preview.ecredit_issued_cents, `eCredit issued from cancelling ${booking.code}`, booking.code);
  if (preview.miles_returned > 0) addLedger(ctx, data, 'miles_returned', preview.miles_returned, 0, `Miles returned from cancelling ${booking.code}`, booking.code);
  if (preview.miles_clawed_back > 0) addLedger(ctx, data, 'miles_clawback', -preview.miles_clawed_back, 0, `Miles earned on ${booking.code} removed after cancellation`, booking.code);
  log(ctx, 'delta.booking_cancelled', { booking_id: booking.id, booking_code: booking.code });
  return { booking: bookingView(booking), preview: copy(preview) };
}

function findSegment(booking, segmentId) {
  const seg = booking.segments.find(s => s.id === segmentId);
  if (!seg || seg.status === 'cancelled') fail('invalid_state', "That flight can't be changed.");
  return seg;
}

function changeOptions(data, args) {
  const booking = findBooking(data, args.booking_id);
  if (booking.status === 'cancelled') fail('invalid_state', "That reservation can't be changed.");
  const seg = findSegment(booking, args.segment_id);
  const segParty = segmentParty(seg, booking.adults, booking.children);
  const options = [];
  for (const f of searchFlights(seg.from_code, seg.to_code, args.new_date)) {
    const offer = buildOffer(f, booking.adults, booking.children);
    const fare = offer.fares.find(x => x.product_id === seg.fare_product_id);
    if (!fare || fare.sold_out) continue; // a sold-out cabin can't be moved into
    const newTotal = fare.party_total_cents;
    options.push({
      offer, new_total_cents: newTotal,
      diff_cents: newTotal - segParty.party_total_cents,
      diff_miles: booking.payment_method === 'miles' ? milesPriceFor(newTotal) - milesPriceFor(segParty.party_total_cents) : 0,
    });
  }
  return {
    segment_id: seg.id, fare_product_id: seg.fare_product_id,
    fare_product_name: (fareProduct(seg.fare_product_id) || {}).name || seg.fare_product_id,
    old_total_cents: segParty.party_total_cents,
    old_miles_value: booking.payment_method === 'miles' ? milesPriceFor(segParty.party_total_cents) : 0,
    payment_method: booking.payment_method, options,
  };
}

function changeBooking(ctx, data, args) {
  const booking = findBooking(data, args.booking_id);
  if (booking.status === 'cancelled') fail('invalid_state', "That reservation can't be changed.");
  const seg = findSegment(booking, args.segment_id);
  const flight = findFlight(seg.from_code, seg.to_code, args.new_date, args.new_flight_number);
  if (!flight) {
    fail('invalid_arguments', "That flight isn't available on the new date — changes are only possible to flights in the snapshot (ATL → JFK, Dec 3, 2026 – Jan 3, 2027; JFK → ATL, Dec 9, 16, 23, 2026).");
  }
  const prod = fareProduct(seg.fare_product_id);
  const cell = flight.fares.find(x => x.product_id === seg.fare_product_id);
  if (!cell || cell.total_cents == null) fail('invalid_arguments', `${prod.name} is sold out on ${args.new_flight_number}.`);
  const acct = data.account;
  const oldParty = segmentParty(seg, booking.adults, booking.children);
  const childTotal = childTotalFor(cell.total_cents);
  const newParty = segmentParty({ adult_total_cents: cell.total_cents, child_total_cents: childTotal }, booking.adults, booking.children);
  const diffCents = newParty.party_total_cents - oldParty.party_total_cents;
  let diffMiles = 0, milesDelta = 0, ecreditDelta = 0;
  if (booking.payment_method === 'miles') {
    diffMiles = milesPriceFor(newParty.party_total_cents) - milesPriceFor(oldParty.party_total_cents);
    if (diffMiles > 0) {
      if (acct.miles_balance < diffMiles) {
        if (!hasCard(args)) fail('invalid_arguments', 'Additional miles needed — or provide a card to cover the difference.');
        validateCard(args); // card covers a miles shortfall at 1 cent per mile (simulated)
      } else {
        milesDelta = -diffMiles;
      }
    } else if (diffMiles < 0) {
      milesDelta = -diffMiles; // miles back
    }
  } else if (diffCents > 0) {
    if (!hasCard(args)) fail('invalid_arguments', 'A card is required to pay the fare difference.');
    validateCard(args);
  } else if (diffCents < 0) {
    ecreditDelta = -diffCents;
  }
  seg.flight_number = flight.flight_number;
  seg.date = flight.date;
  seg.depart_local = flight.depart_local;
  seg.arrive_local = flight.arrive_local;
  seg.arrive_day_offset = flight.arrive_day_offset;
  seg.duration_min = flight.duration_min;
  seg.aircraft = flight.aircraft;
  seg.stops = flight.stops;
  seg.via_code = flight.via_code;
  seg.layover_label = flight.layover_label;
  seg.adult_total_cents = cell.total_cents;
  seg.child_total_cents = childTotal;
  seg.status = 'changed';
  booking.fare_cents = booking.fare_cents - oldParty.party_fare_cents + newParty.party_fare_cents;
  booking.taxes_cents = booking.taxes_cents - oldParty.party_taxes_cents + newParty.party_taxes_cents;
  booking.total_cents = booking.fare_cents + booking.taxes_cents;
  if (booking.payment_method === 'miles') booking.miles_used += diffMiles;
  acct.miles_balance += milesDelta;
  acct.ecredit_cents += ecreditDelta;
  if (milesDelta !== 0) addLedger(ctx, data, milesDelta > 0 ? 'miles_returned' : 'miles_spent', milesDelta, 0, `Flight change on ${booking.code}`, booking.code);
  if (ecreditDelta > 0) addLedger(ctx, data, 'ecredit_issued', 0, ecreditDelta, `Fare difference returned as eCredit on ${booking.code}`, booking.code);
  log(ctx, 'delta.booking_changed', { booking_id: booking.id, booking_code: booking.code });
  return { booking: bookingView(booking), diff_cents: diffCents, diff_miles: diffMiles };
}

function flightStatus(args) {
  const f = flightByNumber(args.flight_number, args.date);
  if (!f) {
    return {
      found: false, flight_number: null, from_code: null, to_code: null, date: null,
      depart_local: null, arrive_local: null, arrive_day_offset: null, duration_label: null,
      aircraft: null, terminal: null, gate: null, flight_status: null, delay_min: null,
    };
  }
  // Only schedule facts the snapshot actually holds are reported:
  // terminal, gate and live status are never fabricated.
  return {
    found: true, flight_number: f.flight_number, from_code: f.from_code, to_code: f.to_code,
    date: f.date, depart_local: f.depart_local, arrive_local: f.arrive_local,
    arrive_day_offset: f.arrive_day_offset, duration_label: formatDuration(f.duration_min),
    aircraft: f.aircraft, terminal: null, gate: null, flight_status: 'Scheduled', delay_min: 0,
  };
}

function handleTool(ctx, data, name, args) {
  switch (name) {
    case 'delta.catalog.get': return { data, result: getCatalog() };
    case 'delta.flights.search': {
      if (!AIRPORT_MAP.has(args.from_code) || !AIRPORT_MAP.has(args.to_code)) fail('invalid_arguments', 'Unknown airport code');
      if (args.from_code === args.to_code) fail('invalid_arguments', "Origin and destination can't be the same.");
      if (args.adults + args.children > 9) fail('invalid_arguments', 'Up to 9 passengers per booking.');
      let flights = searchFlights(args.from_code, args.to_code, args.date).map(f => buildOffer(f, args.adults, args.children));
      if (args.refundable_only) {
        flights = flights.map(f => ({ ...f, fares: f.fares.filter(x => x.rule === 'refundable') })).filter(f => f.fares.length > 0);
      }
      return { data, result: { flights } };
    }
    case 'delta.account.get': return { data, result: getAccount(data) };
    case 'delta.bookings.create': return { data, result: createBooking(ctx, data, args) };
    case 'delta.bookings.list': return { data, result: { bookings: [...data.bookings].reverse().slice(0, 50).map(bookingView) } };
    case 'delta.bookings.find': {
      const row = data.bookings.find(b => b.code === args.code.toUpperCase());
      if (!row) return { data, result: { booking: null } };
      const ok = row.passengers.some(p => p.last_name.toLowerCase() === args.last_name.toLowerCase());
      return { data, result: { booking: ok ? bookingView(row) : null } };
    }
    case 'delta.bookings.cancel_preview': return { data, result: cancelBooking(ctx, data, args, true) };
    case 'delta.bookings.cancel': return { data, result: cancelBooking(ctx, data, args, false) };
    case 'delta.bookings.change_options': return { data, result: changeOptions(data, args) };
    case 'delta.bookings.change': return { data, result: changeBooking(ctx, data, args) };
    case 'delta.flights.status': return { data, result: flightStatus(args) };
    default: fail('unknown_tool', 'Unknown business operation.');
  }
}

module.exports = { handleTool };
