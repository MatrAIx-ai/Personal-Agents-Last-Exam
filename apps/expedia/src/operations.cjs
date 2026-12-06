'use strict';
// Business operations ported from the verified Expedia Space
// (server/src/actions.ts + catalog.ts), with the Space's generated
// 16-property catalog replaced by the real crawl snapshot of the five
// Washington DC anchor properties (see catalog.cjs). All money is
// integer cents, all timestamps come from ctx.virtual_now, "today" is
// the America/New_York date of the run clock, and Core owns
// commit/versioning: handlers mutate the working copy of the
// seed-shaped state and return { data, result } with business fields
// only. OneKeyCash can be earned and clawed back but, as in the mirror,
// cannot be redeemed at checkout in v1 (documented limitation).
const c = require('./common.cjs');
const { fail, copy, log, findBooking, makeItineraryNumber, addLedger, onekeyBalance, validateCard, hasCard } = c;
const {
  PROPERTIES, PROP_MAP, TAX_RATE, CHILD_FEE_PER_NIGHT_CENTS, ONEKEY_EARN_RATE, MAX_STAY_NIGHTS,
  RATE_POLICIES, SNAPSHOT, VRBO, ratePlanName, todayET, dayData, dailyList,
  quoteStay, computeRefund, computeChangeRefund,
} = require('./catalog.cjs');

function getCatalog() {
  return {
    city: 'Washington, DC',
    properties: copy(PROPERTIES),
    rate_policies: copy(RATE_POLICIES),
    tax_rate: TAX_RATE,
    child_fee_per_night_cents: CHILD_FEE_PER_NIGHT_CENTS,
    onekey_earn_rate: ONEKEY_EARN_RATE,
    snapshot: copy(SNAPSHOT),
    vacation_rentals: copy(VRBO),
  };
}

function getAccount(data) {
  const a = data.account;
  return {
    name: a.name, member_number: a.member_number,
    onekey_balance_cents: onekeyBalance(data),
    ledger: copy([...data.ledger].reverse().slice(0, 30)),
  };
}

// Stay validation shared by search, create, and change, ported from the
// mirror: check-in not in the past (ET), check-out after check-in, at
// most 30 nights.
function validateStay(ctx, checkIn, checkOut) {
  const today = todayET(ctx.virtual_now);
  if (checkIn < today) fail('invalid_arguments', 'Check-in date is in the past.');
  if (checkOut <= checkIn) fail('invalid_arguments', 'Check-out must be after check-in.');
  const nights = (Date.parse(checkOut) - Date.parse(checkIn)) / 86400000;
  if (nights > MAX_STAY_NIGHTS) fail('invalid_arguments', `Stays are capped at ${MAX_STAY_NIGHTS} nights.`);
  return nights;
}

function checkPropertyRules(prop, nights) {
  if (prop.policies && prop.policies.max_stay_nights && nights > prop.policies.max_stay_nights) {
    fail('invalid_arguments', `${prop.name} allows at most ${prop.policies.max_stay_nights} nights per stay (property rule recorded in the crawl).`);
  }
}

// Room/rate view for one property over a stay, as search shows it:
// every room card recorded for the check-in date, sold-out cards with no
// rates, and a composed stay quote per policy variant actually sold.
function propertyRooms(propertyId, checkIn, checkOut, rooms, children) {
  const day = dayData(checkIn, propertyId);
  if (!day) return null;
  const out = [];
  for (const offer of day.offers) {
    if (offer.sold_out) {
      out.push({ room_name: offer.room_name, member_price: offer.member_price, sold_out: true, rates: [] });
      continue;
    }
    const rates = [];
    const seen = new Set();
    for (const v of offer.variants) {
      if (seen.has(v.policy)) continue;
      seen.add(v.policy);
      const quote = quoteStay(propertyId, offer.room_name, v.policy, checkIn, checkOut, rooms, children);
      if (!quote) continue;
      rates.push({
        policy: v.policy, rate_plan_name: ratePlanName(v.policy, offer.member_price),
        nightly_cents: quote.nights[0].rate_cents, subtotal_cents: quote.subtotal_cents,
        child_fee_cents: quote.child_fee_cents, taxes_cents: quote.taxes_cents,
        total_cents: quote.total_cents, first_night_total_cents: quote.first_night_total_cents,
        free_cancel_before: quote.free_cancel_before, refundable_fee_cents: quote.refundable_fee_cents,
      });
    }
    out.push({ room_name: offer.room_name, member_price: offer.member_price, sold_out: false, rates });
  }
  return { min_stay_nights: day.min_stay_nights, rooms: out };
}

function searchHotels(ctx, args) {
  validateStay(ctx, args.check_in, args.check_out);
  const results = [];
  for (const prop of PROPERTIES) {
    const view = propertyRooms(prop.id, args.check_in, args.check_out, args.rooms, args.children);
    if (!view) continue;
    results.push({
      property_id: prop.id, name: prop.name, stars: prop.stars, rating: prop.rating,
      address: prop.address, neighborhood: prop.neighborhood,
      min_stay_nights: view.min_stay_nights, rooms: view.rooms,
    });
  }
  return { results, daily_list: copy(dailyList(args.check_in)) };
}

function getHotel(ctx, args) {
  const prop = PROP_MAP.get(args.property_id);
  if (!prop) fail('not_found', 'Property not found in the snapshot.');
  validateStay(ctx, args.check_in, args.check_out);
  const view = propertyRooms(prop.id, args.check_in, args.check_out, args.rooms, args.children);
  return {
    property: copy(prop), min_stay_nights: view ? view.min_stay_nights : null,
    rooms: view ? view.rooms : [],
  };
}

function resolveQuote(ctx, args, propertyId, roomName, policy, checkIn, checkOut, rooms, children) {
  const prop = PROP_MAP.get(propertyId);
  if (!prop) fail('not_found', 'Property not found in the snapshot.');
  const nights = validateStay(ctx, checkIn, checkOut);
  checkPropertyRules(prop, nights);
  const day = dayData(checkIn, propertyId);
  if (day && day.min_stay_nights && nights < day.min_stay_nights) {
    fail('invalid_arguments', `${prop.name} requires a minimum stay of ${day.min_stay_nights} nights for check-in on ${checkIn} (as recorded in the crawl).`);
  }
  const quote = quoteStay(propertyId, roomName, policy, checkIn, checkOut, rooms, children);
  if (!quote) {
    fail('invalid_arguments', `That room and rate aren't available for the whole stay. This mirror only has snapshot data for the five Washington DC anchor properties, check-in Dec 3, 2026 - Jan 3, 2027, and a room must be offered under the same name and rate policy on every night.`);
  }
  return { prop, quote };
}

function createBooking(ctx, data, args) {
  const { prop, quote } = resolveQuote(ctx, args, args.property_id, args.room_name, args.policy,
    args.check_in, args.check_out, args.rooms, args.children);
  const cardLast4 = validateCard(args, ctx.virtual_now);
  const itinerary = makeItineraryNumber(ctx, data);
  const booking = {
    id: c.nextRecordId(data, 'bookings', 'booking'), itinerary_number: itinerary,
    account_id: data.account_id, status: 'confirmed',
    property_id: prop.id, property_name: prop.name, room_name: args.room_name,
    policy: args.policy, rate_plan_name: ratePlanName(args.policy, quote.member_price),
    member_price: quote.member_price, free_cancel_before: quote.free_cancel_before,
    check_in: args.check_in, check_out: args.check_out,
    rooms: args.rooms, adults: args.adults, children: args.children,
    guest: copy(args.guest), card_last4: cardLast4,
    nights: quote.nights, subtotal_cents: quote.subtotal_cents,
    child_fee_cents: quote.child_fee_cents, taxes_cents: quote.taxes_cents,
    total_cents: quote.total_cents, first_night_total_cents: quote.first_night_total_cents,
    onekey_earned_cents: quote.onekey_earned_cents,
    refund: null, created_at: ctx.virtual_now, cancelled_at: null,
  };
  data.bookings.push(booking);
  if (booking.onekey_earned_cents > 0) {
    addLedger(ctx, data, 'earn', booking.onekey_earned_cents,
      `OneKeyCash earned on itinerary ${itinerary} (2% of the room rate)`, itinerary);
  }
  log(ctx, 'expedia.booking_created', { booking_id: booking.id, itinerary_number: itinerary });
  return { booking: copy(booking) };
}

function refundPreviewFor(ctx, booking) {
  return computeRefund({
    policy: booking.policy, checkIn: booking.check_in, freeCancelBefore: booking.free_cancel_before,
    totalCents: booking.total_cents, firstNightTotalCents: booking.first_night_total_cents,
    oneKeyEarnedCents: booking.onekey_earned_cents, today: todayET(ctx.virtual_now),
  });
}

function cancelBooking(ctx, data, args, previewOnly) {
  const booking = findBooking(data, args.booking_id);
  if (booking.status === 'cancelled') fail('invalid_state', 'This itinerary has already been cancelled.');
  const preview = refundPreviewFor(ctx, booking);
  if (previewOnly) return { preview };
  booking.status = 'cancelled';
  booking.cancelled_at = ctx.virtual_now;
  booking.refund = preview;
  if (preview.onekey_clawback_cents > 0) {
    addLedger(ctx, data, 'clawback', -preview.onekey_clawback_cents,
      `OneKeyCash removed after cancelling itinerary ${booking.itinerary_number}`, booking.itinerary_number);
  }
  log(ctx, 'expedia.booking_cancelled', { booking_id: booking.id, itinerary_number: booking.itinerary_number });
  return { booking: copy(booking), preview: copy(preview) };
}

function changeQuoteFor(ctx, booking, args) {
  const roomName = args.room_name || booking.room_name;
  const policy = args.policy || booking.policy;
  const rooms = args.rooms ?? booking.rooms;
  const children = args.children ?? booking.children;
  const { quote } = resolveQuote(ctx, args, booking.property_id, roomName, policy,
    args.check_in, args.check_out, rooms, children);
  const difference = quote.total_cents - booking.total_cents;
  const refund = difference < 0 ? computeChangeRefund({
    policy: booking.policy, checkIn: booking.check_in, freeCancelBefore: booking.free_cancel_before,
    differenceCents: -difference, newFirstNightTotalCents: quote.first_night_total_cents,
    today: todayET(ctx.virtual_now),
  }) : 0;
  return {
    quote, roomName, policy, rooms, children,
    preview: {
      booking_id: booking.id, itinerary_number: booking.itinerary_number,
      old_total_cents: booking.total_cents, new_total_cents: quote.total_cents,
      difference_cents: difference, amount_due_cents: Math.max(0, difference),
      refund_cents: refund, policy: booking.policy,
      headline: difference > 0 ? 'Additional amount due for the new stay'
        : difference < 0 ? 'The difference is settled under the original rate policy'
          : 'No price difference',
    },
  };
}

function changeBooking(ctx, data, args, previewOnly) {
  const booking = findBooking(data, args.booking_id);
  if (booking.status === 'cancelled') fail('invalid_state', "That itinerary can't be changed.");
  const { quote, roomName, policy, rooms, children, preview } = changeQuoteFor(ctx, booking, args);
  if (previewOnly) return { preview };
  if (preview.amount_due_cents > 0) {
    if (!hasCard(args)) fail('invalid_arguments', 'A card is required to pay the additional amount.');
    validateCard(args, ctx.virtual_now);
  }
  const earnDelta = quote.onekey_earned_cents - booking.onekey_earned_cents;
  booking.room_name = roomName;
  booking.policy = policy;
  booking.rate_plan_name = ratePlanName(policy, quote.member_price);
  booking.member_price = quote.member_price;
  booking.free_cancel_before = quote.free_cancel_before;
  booking.check_in = args.check_in;
  booking.check_out = args.check_out;
  booking.rooms = rooms;
  booking.children = children;
  booking.nights = quote.nights;
  booking.subtotal_cents = quote.subtotal_cents;
  booking.child_fee_cents = quote.child_fee_cents;
  booking.taxes_cents = quote.taxes_cents;
  booking.total_cents = quote.total_cents;
  booking.first_night_total_cents = quote.first_night_total_cents;
  booking.onekey_earned_cents = quote.onekey_earned_cents;
  if (earnDelta !== 0) {
    addLedger(ctx, data, 'adjust', earnDelta,
      `OneKeyCash adjusted after changing itinerary ${booking.itinerary_number}`, booking.itinerary_number);
  }
  log(ctx, 'expedia.booking_changed', { booking_id: booking.id, itinerary_number: booking.itinerary_number });
  return { booking: copy(booking), preview: copy(preview) };
}

function handleTool(ctx, data, name, args) {
  switch (name) {
    case 'expedia.catalog.get': return { data, result: getCatalog() };
    case 'expedia.hotels.search': return { data, result: searchHotels(ctx, args) };
    case 'expedia.hotels.get': return { data, result: getHotel(ctx, args) };
    case 'expedia.bookings.create': return { data, result: createBooking(ctx, data, args) };
    case 'expedia.bookings.list': return { data, result: { bookings: copy([...data.bookings].reverse().slice(0, 50)) } };
    case 'expedia.bookings.find': {
      const row = data.bookings.find(b => b.itinerary_number === args.itinerary_number);
      if (!row) return { data, result: { booking: null } };
      const ok = row.guest.last_name.toLowerCase() === args.last_name.toLowerCase();
      return { data, result: { booking: ok ? copy(row) : null } };
    }
    case 'expedia.bookings.cancel_preview': return { data, result: cancelBooking(ctx, data, args, true) };
    case 'expedia.bookings.cancel': return { data, result: cancelBooking(ctx, data, args, false) };
    case 'expedia.bookings.change_preview': return { data, result: changeBooking(ctx, data, args, true) };
    case 'expedia.bookings.change': return { data, result: changeBooking(ctx, data, args, false) };
    case 'expedia.account.get': return { data, result: getAccount(data) };
    default: fail('unknown_tool', 'Unknown business operation.');
  }
}

module.exports = { handleTool };
