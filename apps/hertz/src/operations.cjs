'use strict';
// Business operations ported from the verified Hertz standalone mirror
// (server/src/actions.ts), with the mirror's generated prices replaced
// by the real WASX10 crawl snapshot (see catalog.cjs) and its other
// four locations excluded. All money is integer cents, all points are
// integer points, all timestamps come from ctx.virtual_now, and Core
// owns commit/versioning: handlers mutate the working copy of the
// seed-shaped state and return { data, result } with business fields
// only.
const c = require('./common.cjs');
const { fail, copy, log, findReservation, makeUniqueCode, addLedger, validateCard } = c;
const {
  LOCATIONS, CLASSES, EXTRAS, locationByCode, classByCode, extraByCode,
  GRACE_MINUTES, YOUNG_DRIVER_FEE_CENTS_PER_DAY, MIN_DRIVER_AGE,
  SNAPSHOT_DATES, SNAPSHOT_ENTRIES, rateRow, rowsForDate, derivedDaily,
  parseLocal, nowNaiveMs, billingDays, computeQuote, cancellationFeeCents,
} = require('./catalog.cjs');

function getCatalog() {
  return {
    locations: LOCATIONS.map(l => ({
      code: l.code, name: l.name, address: l.address, phone: l.phone, airport: l.airport,
    })),
    classes: copy(CLASSES),
    extras: EXTRAS.map(e => ({
      code: e.code, name: e.name, short: e.short, description: e.description,
      per_day_cents: e.per_day_cents, max_qty: e.max_qty,
    })),
    snapshot: {
      location_code: 'WASX10',
      pickup_dates: [...SNAPSHOT_DATES],
      entries: SNAPSHOT_ENTRIES,
      classes_per_date: CLASSES.length,
    },
    policies: {
      grace_minutes: GRACE_MINUTES,
      young_driver_fee_cents_per_day: YOUNG_DRIVER_FEE_CENTS_PER_DAY,
      min_driver_age: MIN_DRIVER_AGE,
      pay_later_cancellation: 'Free cancellation any time before pickup; nothing is prepaid.',
      pay_now_cancellation: 'Free within 24 hours of booking; after that a $100 fee when cancelled more than 24 hours before pickup and a $200 fee within 24 hours of pickup, capped at the prepaid amount.',
      points: 'Gold Plus Rewards points are earned at 1 point per $1 of the base rate after the Pay Now discount.',
      deposit: 'The class deposit is an authorization hold shown on the quote; it is never charged.',
    },
  };
}

function validateWindow(ctx, pickupAt, returnAt) {
  const pickupMs = parseLocal(pickupAt);
  const returnMs = parseLocal(returnAt);
  if (pickupMs == null || returnMs == null) {
    fail('invalid_arguments', 'Pickup and drop-off must include both a date and a time.');
  }
  if (returnMs <= pickupMs) {
    fail('invalid_arguments', 'Drop-off must be after pickup. Please choose a later drop-off date or time.');
  }
  if (pickupMs < nowNaiveMs(ctx)) {
    fail('invalid_arguments', 'Pickup time is in the past. Please choose a future pickup date and time.');
  }
  return { pickupMs, returnMs };
}

function resolveLocations(args) {
  const pickup = locationByCode(args.pickup_location_code);
  const dropoff = locationByCode(args.dropoff_location_code);
  if (!pickup || !dropoff) fail('invalid_arguments', 'Unknown pickup or drop-off location.');
  return { pickup, dropoff };
}

function validateAgeAndClass(driverAge, classCode) {
  if (driverAge < MIN_DRIVER_AGE) {
    fail('invalid_arguments', `Drivers must be at least ${MIN_DRIVER_AGE} years old to rent at this location.`);
  }
  const carClass = classByCode(classCode);
  if (!carClass) fail('invalid_arguments', 'Unknown car class.');
  if (driverAge < carClass.min_age) {
    fail('invalid_arguments', `Drivers must be ${carClass.min_age} or older to rent the ${carClass.name} class.`);
  }
  return carClass;
}

function validateExtras(extras) {
  for (const e of extras || []) {
    const info = extraByCode(e.code);
    if (!info) fail('invalid_arguments', `Unknown extra: ${e.code}.`);
    if (e.qty > info.max_qty) fail('invalid_arguments', `At most ${info.max_qty} of ${info.name} per rental.`);
  }
}

function quoteOrFail(quoteArgs, carClass) {
  const quote = computeQuote(quoteArgs);
  if (!quote) {
    fail('invalid_arguments', `No rate data for ${carClass.name} on ${quoteArgs.pickupAt.slice(0, 10)}: this mirror only has the crawled Washington Union Station snapshot (pickup dates Dec 9-30, 2026).`);
  }
  if (quote.notOffered) {
    fail('invalid_arguments', `Pay Now is not offered for the ${carClass.name} class on that pickup date; choose Pay Later or another class.`);
  }
  return quote;
}

function searchCars(ctx, args) {
  const { pickup, dropoff } = resolveLocations(args);
  const { pickupMs, returnMs } = validateWindow(ctx, args.pickup_at, args.return_at);
  if (args.driver_age < MIN_DRIVER_AGE) {
    fail('invalid_arguments', `Drivers must be at least ${MIN_DRIVER_AGE} years old to rent at this location.`);
  }
  const days = billingDays(pickupMs, returnMs);
  const rows = rowsForDate(pickup.code, args.pickup_at.slice(0, 10));
  const results = [];
  for (const carClass of CLASSES) {
    const row = rows.find(r => r.class_code === carClass.code);
    if (!row) continue;
    const base = {
      pickup, dropoff, pickupMs, returnMs, driverAge: args.driver_age,
      carClass, extras: [], pickupAt: args.pickup_at,
    };
    const later = computeQuote({ ...base, rateType: 'paylater' });
    const now = computeQuote({ ...base, rateType: 'paynow' });
    results.push({
      class_code: carClass.code, name: carClass.name, example: carClass.example,
      seats: carClass.seats, bags: carClass.bags, transmission: carClass.transmission,
      available: args.driver_age >= carClass.min_age,
      pay_now_daily_cents: row.pay_now_daily_display_cents,
      pay_later_daily_cents: row.pay_later_daily_display_cents ?? derivedDaily(row.pay_later_total_cents, pickup.tax_rate),
      pay_now_total_cents: now && !now.notOffered ? now.total_cents : null,
      pay_later_total_cents: later.total_cents,
    });
  }
  return { days, results };
}

function createReservation(ctx, data, args) {
  const { pickup, dropoff } = resolveLocations(args);
  const { pickupMs, returnMs } = validateWindow(ctx, args.pickup_at, args.return_at);
  const carClass = validateAgeAndClass(args.driver_age, args.car_class_code);
  validateExtras(args.extras);
  const cardLast4 = validateCard(args);
  const breakdown = quoteOrFail({
    pickup, dropoff, pickupMs, returnMs, driverAge: args.driver_age,
    carClass, rateType: args.rate_type, extras: args.extras, pickupAt: args.pickup_at,
  }, carClass);
  const code = makeUniqueCode(ctx, data);
  const reservation = {
    id: c.nextRecordId(data, 'reservations', 'reservation'), code, account_id: data.account_id,
    status: 'confirmed',
    pickup_location_code: pickup.code, dropoff_location_code: dropoff.code,
    pickup_at: args.pickup_at, return_at: args.return_at,
    driver_age: args.driver_age, car_class_code: carClass.code, rate_type: args.rate_type,
    extras: (args.extras || []).filter(e => e.qty > 0).map(e => ({ code: e.code, qty: e.qty })),
    driver: copy(args.driver), card_last4: cardLast4,
    breakdown, total_cents: breakdown.total_cents, prepaid_cents: breakdown.prepaid_cents,
    points_earned: breakdown.points_earned, refund: null,
    created_at: ctx.virtual_now, cancelled_at: null,
  };
  data.reservations.push(reservation);
  if (breakdown.points_earned > 0) {
    data.account.points_balance += breakdown.points_earned;
    addLedger(ctx, data, 'points_earned', breakdown.points_earned,
      `Points earned — ${carClass.name} rental, confirmation ${code}`, code);
  }
  log(ctx, 'hertz.reservation_created', { reservation_id: reservation.id, reservation_code: code });
  return { reservation: copy(reservation) };
}

function computeCancelPreview(ctx, reservation) {
  const pickupMs = parseLocal(reservation.pickup_at);
  const feeCents = cancellationFeeCents({
    rateType: reservation.rate_type,
    prepaidCents: reservation.prepaid_cents,
    createdAtMs: Date.parse(reservation.created_at) + 5 * 3600 * 1000,
    pickupMs, nowMs: nowNaiveMs(ctx),
  });
  return {
    code: reservation.code, rate_type: reservation.rate_type,
    prepaid_cents: reservation.prepaid_cents, fee_cents: feeCents,
    refund_cents: reservation.prepaid_cents - feeCents,
    points_clawed_back: reservation.points_earned,
    due_at_counter_cents: reservation.breakdown.due_at_counter_cents,
  };
}

function cancelReservation(ctx, data, args, previewOnly) {
  const reservation = findReservation(data, args.code.toUpperCase());
  if (reservation.status === 'cancelled') fail('invalid_state', 'This reservation is already cancelled.');
  const preview = computeCancelPreview(ctx, reservation);
  if (previewOnly) return { preview };
  reservation.status = 'cancelled';
  reservation.cancelled_at = ctx.virtual_now;
  reservation.refund = {
    fee_cents: preview.fee_cents, refund_cents: preview.refund_cents,
    points_clawed_back: preview.points_clawed_back,
  };
  if (reservation.points_earned > 0) {
    data.account.points_balance -= reservation.points_earned;
    addLedger(ctx, data, 'points_clawback', -reservation.points_earned,
      `Points reversed — cancellation of confirmation ${reservation.code}`, reservation.code);
  }
  log(ctx, 'hertz.reservation_cancelled', { reservation_id: reservation.id, reservation_code: reservation.code });
  return { reservation: copy(reservation), preview: copy(preview) };
}

function computeModification(ctx, reservation, args) {
  const pickup = locationByCode(reservation.pickup_location_code);
  const dropoff = locationByCode(args.dropoff_location_code);
  if (!pickup || !dropoff) fail('invalid_arguments', 'Unknown location.');
  const { pickupMs, returnMs } = validateWindow(ctx, args.pickup_at, args.return_at);
  const carClass = validateAgeAndClass(reservation.driver_age, args.car_class_code);
  const breakdown = quoteOrFail({
    pickup, dropoff, pickupMs, returnMs, driverAge: reservation.driver_age,
    carClass, rateType: reservation.rate_type, extras: reservation.extras, pickupAt: args.pickup_at,
  }, carClass);
  const deltaCents = breakdown.total_cents - reservation.total_cents;
  return {
    breakdown,
    old_total_cents: reservation.total_cents,
    delta_cents: deltaCents,
    additional_charge_cents: reservation.rate_type === 'paynow' ? Math.max(0, deltaCents) : 0,
    refund_cents: reservation.rate_type === 'paynow' ? Math.max(0, -deltaCents) : 0,
    points_delta: breakdown.points_earned - reservation.points_earned,
  };
}

function modifyReservation(ctx, data, args, previewOnly) {
  const reservation = findReservation(data, args.code.toUpperCase());
  if (reservation.status === 'cancelled') fail('invalid_state', 'A cancelled reservation cannot be modified.');
  const preview = computeModification(ctx, reservation, args);
  if (previewOnly) return preview;
  reservation.pickup_at = args.pickup_at;
  reservation.return_at = args.return_at;
  reservation.dropoff_location_code = args.dropoff_location_code;
  reservation.car_class_code = args.car_class_code;
  reservation.breakdown = preview.breakdown;
  reservation.total_cents = preview.breakdown.total_cents;
  reservation.prepaid_cents = preview.breakdown.prepaid_cents;
  reservation.points_earned = preview.breakdown.points_earned;
  if (preview.points_delta !== 0) {
    data.account.points_balance += preview.points_delta;
    addLedger(ctx, data, 'points_adjustment', preview.points_delta,
      `Points adjustment — modification of confirmation ${reservation.code}`, reservation.code);
  }
  log(ctx, 'hertz.reservation_modified', { reservation_id: reservation.id, reservation_code: reservation.code });
  return {
    reservation: copy(reservation), delta_cents: preview.delta_cents,
    additional_charge_cents: preview.additional_charge_cents,
    refund_cents: preview.refund_cents, points_delta: preview.points_delta,
  };
}

function getAccount(data) {
  const a = data.account;
  return {
    account: { name: a.name, member_number: a.member_number, tier: a.tier, points_balance: a.points_balance },
    ledger: copy([...data.ledger].reverse().slice(0, 100)),
  };
}

function handleTool(ctx, data, name, args) {
  switch (name) {
    case 'hertz.catalog.get': return { data, result: getCatalog() };
    case 'hertz.cars.search': return { data, result: searchCars(ctx, args) };
    case 'hertz.cars.quote': {
      const { pickup, dropoff } = resolveLocations(args);
      const { pickupMs, returnMs } = validateWindow(ctx, args.pickup_at, args.return_at);
      const carClass = validateAgeAndClass(args.driver_age, args.car_class_code);
      validateExtras(args.extras);
      const breakdown = quoteOrFail({
        pickup, dropoff, pickupMs, returnMs, driverAge: args.driver_age,
        carClass, rateType: args.rate_type, extras: args.extras, pickupAt: args.pickup_at,
      }, carClass);
      return { data, result: { breakdown } };
    }
    case 'hertz.account.get': return { data, result: getAccount(data) };
    case 'hertz.reservations.create': return { data, result: createReservation(ctx, data, args) };
    case 'hertz.reservations.list':
      return { data, result: { reservations: [...data.reservations].reverse().slice(0, 50).map(r => copy(r)) } };
    case 'hertz.reservations.find': {
      const row = data.reservations.find(r => r.code === args.code.toUpperCase());
      if (!row) return { data, result: { reservation: null } };
      const ok = row.driver.last_name.toLowerCase() === args.last_name.toLowerCase();
      return { data, result: { reservation: ok ? copy(row) : null } };
    }
    case 'hertz.reservations.cancel_preview': return { data, result: cancelReservation(ctx, data, args, true) };
    case 'hertz.reservations.cancel': return { data, result: cancelReservation(ctx, data, args, false) };
    case 'hertz.reservations.modify_preview': return { data, result: modifyReservation(ctx, data, args, true) };
    case 'hertz.reservations.modify': return { data, result: modifyReservation(ctx, data, args, false) };
    default: fail('unknown_tool', 'Unknown business operation.');
  }
}

module.exports = { handleTool };
