'use strict';
// Business operations. Money is integer cents, points are integer points, times
// come from ctx.virtual_now, and Core owns commit and versioning: handlers change
// the working copy of the seed-shaped state and return { data, result }.
// Rates are always resolved from the rate data (src/catalog.cjs); callers name a
// location, window, class and rate type, never a price.
const c = require('./common.cjs');
const { fail, copy, log, findReservation, nextRecordId, makeUniqueCode, addLedger, validateCard, dollars } = c;
const K = require('./catalog.cjs');

const nowMs = ctx => Date.parse(ctx.virtual_now);

function getCatalog(ctx) {
  const hist = K.HISTORY.records;
  return {
    as_of: ctx.virtual_now,
    locations: K.LOCATIONS.map(l => ({ code: l.code, name: l.name, address: l.address, airport: l.airport, tax_rate: l.tax_rate, time_zone: l.time_zone })),
    classes: copy(K.CLASSES),
    extras: copy(K.EXTRAS),
    snapshot: {
      kind: 'real', location_code: 'WAS-UNION', pickup_dates: [...K.SNAPSHOT_DATES], rows: K.SNAPSHOT.records.length,
      collected_from: '2026-12-02', collected_to: '2026-12-03',
    },
    derived: { kind: 'synthetic', location_code: 'WAS-UNION', first_date: '2025-01-01', last_date: '2026-11-30', rows: hist.length, pickup_dates: new Set(hist.map(r => r.date)).size },
    policies: {
      grace_minutes: K.GRACE_MINUTES,
      young_driver_fee_cents_per_day: K.YOUNG_DRIVER_FEE_CENTS_PER_DAY,
      young_driver_age: K.YOUNG_DRIVER_AGE,
      min_driver_age: K.MIN_DRIVER_AGE,
      vehicle_license_fee_cents: K.VEHICLE_LICENSING_CENTS,
      pay_later_cancellation: 'Free cancellation any time before pickup; nothing is prepaid.',
      pay_now_cancellation: 'Free within 24 hours of booking; after that a $100 fee when cancelled more than 24 hours before pickup and a $200 fee within 24 hours of pickup, capped at the prepaid amount.',
      points: 'Roadmere Rewards points are earned at 1 point per $1 of the base rate after the Pay Now discount.',
      deposit: 'The class deposit is an authorization hold shown on the quote; it is never charged.',
      additional_drivers: 'Each additional driver is an Additional Driver line per day; each driver under 25, the renter or an additional driver, adds the young driver fee per day.',
    },
  };
}

function validateWindow(ctx, pickupAt, returnAt) {
  const pickupMs = K.parseLocal(pickupAt), returnMs = K.parseLocal(returnAt);
  if (pickupMs == null || returnMs == null) fail('invalid_arguments', 'Pickup and return must each have a real date and time.');
  if (returnMs <= pickupMs) fail('invalid_arguments', 'Return must be after pickup. Choose a later return date or time.');
  if (K.localInstant(pickupAt) <= nowMs(ctx)) fail('invalid_arguments', 'Pickup time is in the past. Choose a later pickup date and time.');
  if (returnMs - pickupMs > 30 * 86400000) fail('invalid_arguments', 'Rentals can be at most 30 days.');
}
function resolveLocations(args) {
  const pickup = K.locationByCode(args.pickup_location_code), dropoff = K.locationByCode(args.dropoff_location_code);
  if (!pickup || !dropoff) fail('invalid_arguments', 'Unknown pickup or return location. Washington DC Union Station (WAS-UNION) is the only location.');
  return { pickup, dropoff };
}
function checkAge(age, who = 'Drivers') {
  if (age < K.MIN_DRIVER_AGE) fail('invalid_arguments', `${who} must be at least ${K.MIN_DRIVER_AGE} years old to rent at this location.`);
}
function resolveClass(code, ages) {
  const carClass = K.classByCode(code);
  if (!carClass) fail('invalid_arguments', 'Unknown car class.');
  if (ages.some(a => a < carClass.min_age)) fail('invalid_arguments', `Drivers must be ${carClass.min_age} or older to rent the ${carClass.name} class.`);
  return carClass;
}
function validateExtras(extras) {
  const seen = new Set();
  for (const e of extras || []) {
    const info = K.extraByCode(e.code);
    if (!info) fail('invalid_arguments', `Unknown extra: ${e.code}.`);
    if (e.code === 'ADR') fail('invalid_arguments', 'Add additional drivers with their name and age, not as an extra.');
    if (seen.has(e.code)) fail('invalid_arguments', `${info.name} is listed twice.`);
    seen.add(e.code);
    if (e.qty > info.max_qty) fail('invalid_arguments', `At most ${info.max_qty} of ${info.name} per rental.`);
  }
  return (extras || []).filter(e => e.qty > 0).map(e => ({ code: e.code, qty: e.qty }));
}
function quoteOrFail(input) {
  const quote = K.computeQuote(input);
  const name = input.carClass.name, date = input.pickupAt.slice(0, 10);
  if (!quote) fail('no_rate', `No ${name} rate for a ${date} pickup. Rates exist for pickup dates 2025-01-01 to 2026-11-30 and Dec 9 to 30, 2026.`);
  if (quote.notOffered) fail('pay_now_not_offered', `Pay Now is not offered for the ${name} class on ${date}. Choose Pay Later or another class.`);
  return quote;
}

function searchCars(ctx, args) {
  const { pickup, dropoff } = resolveLocations(args);
  validateWindow(ctx, args.pickup_at, args.return_at);
  checkAge(args.driver_age);
  const date = args.pickup_at.slice(0, 10);
  const days = K.billingDays(K.parseLocal(args.pickup_at), K.parseLocal(args.return_at));
  const rows = K.rowsForDate(pickup.code, date);
  const results = [];
  for (const carClass of K.CLASSES) {
    const row = rows.find(r => r.class_code === carClass.code);
    if (!row) continue;
    const base = { pickup, dropoff, pickupAt: args.pickup_at, returnAt: args.return_at, driverAges: [args.driver_age], carClass, extras: [] };
    const later = K.computeQuote({ ...base, rateType: 'paylater' });
    const now = K.computeQuote({ ...base, rateType: 'paynow' });
    results.push({
      class_code: carClass.code, name: carClass.name, example: carClass.example, seats: carClass.seats, bags: carClass.bags,
      transmission: carClass.transmission, deposit_cents: carClass.deposit_cents, available: args.driver_age >= carClass.min_age,
      pay_now_offered: Boolean(now && !now.notOffered),
      pay_now_daily_cents: row.pay_now_daily_display_cents,
      pay_later_daily_cents: row.pay_later_daily_display_cents ?? K.derivedDaily(row.pay_later_total_cents, pickup.tax_rate),
      pay_now_total_cents: now && !now.notOffered ? now.total_cents : null,
      pay_later_total_cents: later.total_cents,
      data_source: row.provenance.kind,
    });
  }
  return { location_code: pickup.code, pickup_date: date, days, coverage: K.coverage(pickup.code, date), results };
}

function quoteCars(ctx, args) {
  const { pickup, dropoff } = resolveLocations(args);
  validateWindow(ctx, args.pickup_at, args.return_at);
  const ages = [args.driver_age, ...(args.additional_driver_ages || [])];
  checkAge(args.driver_age);
  for (const a of ages.slice(1)) checkAge(a, 'Additional drivers');
  const carClass = resolveClass(args.car_class_code, ages);
  const extras = validateExtras(args.extras);
  return { breakdown: quoteOrFail({ pickup, dropoff, pickupAt: args.pickup_at, returnAt: args.return_at, driverAges: ages, carClass, rateType: args.rate_type, extras }) };
}

function createReservation(ctx, data, args) {
  const { pickup, dropoff } = resolveLocations(args);
  validateWindow(ctx, args.pickup_at, args.return_at);
  const additional = (args.additional_drivers || []).map(d => ({ first_name: d.first_name.trim(), last_name: d.last_name.trim(), age: d.age }));
  checkAge(args.driver_age);
  for (const d of additional) checkAge(d.age, 'Additional drivers');
  const ages = [args.driver_age, ...additional.map(d => d.age)];
  const carClass = resolveClass(args.car_class_code, ages);
  const extras = validateExtras(args.extras);
  const cardLast4 = validateCard(args);
  const breakdown = quoteOrFail({ pickup, dropoff, pickupAt: args.pickup_at, returnAt: args.return_at, driverAges: ages, carClass, rateType: args.rate_type, extras });
  const code = makeUniqueCode(ctx, data);
  const d = args.driver;
  const reservation = {
    id: nextRecordId(data, 'reservations', 'reservation'), code, account_id: data.account_id, status: 'confirmed',
    pickup_location_code: pickup.code, dropoff_location_code: dropoff.code, pickup_at: args.pickup_at, return_at: args.return_at,
    car_class_code: carClass.code, rate_type: args.rate_type, extras,
    driver_age: args.driver_age,
    driver: { first_name: d.first_name.trim(), last_name: d.last_name.trim(), email: d.email.trim(), phone: (d.phone || '').trim(), license_number: (d.license_number || '').trim() },
    additional_drivers: additional, card_last4: cardLast4,
    breakdown, total_cents: breakdown.total_cents, prepaid_cents: breakdown.prepaid_cents, points_earned: breakdown.points_earned,
    data_source: breakdown.data_source, changes: [], refund: null, created_at: ctx.virtual_now, cancelled_at: null,
  };
  data.reservations.push(reservation);
  addLedger(ctx, data, 'points_earned', breakdown.points_earned, `Points earned on ${carClass.name} rental ${code}`, code);
  log(ctx, 'roadmere.reservation_created', { reservation_id: reservation.id, reservation_code: code });
  return { reservation: copy(reservation) };
}

function openReservation(ctx, data, code, verb) {
  const reservation = findReservation(data, code);
  if (reservation.status === 'cancelled') fail('invalid_state', 'This reservation is already cancelled.');
  if (reservation.status === 'completed' || K.localInstant(reservation.pickup_at) <= nowMs(ctx)) fail('invalid_state', `This rental has already started, so it can't be ${verb} here.`);
  return reservation;
}

function computeCancelPreview(ctx, r) {
  const feeCents = K.cancellationFeeCents({
    rateType: r.rate_type, prepaidCents: r.prepaid_cents, createdAtMs: Date.parse(r.created_at),
    pickupMs: K.localInstant(r.pickup_at), nowMs: nowMs(ctx),
  });
  return {
    code: r.code, rate_type: r.rate_type, prepaid_cents: r.prepaid_cents, fee_cents: feeCents, refund_cents: r.prepaid_cents - feeCents,
    points_clawed_back: r.points_earned, due_at_counter_cents: r.breakdown.due_at_counter_cents,
    summary: r.rate_type === 'paylater' ? 'Pay Later reservation: nothing was prepaid and nothing is charged.'
      : feeCents === 0 ? `No cancellation fee. ${dollars(r.prepaid_cents)} back to the card ending ${r.card_last4}.`
        : `Cancellation fee ${dollars(feeCents)}. ${dollars(r.prepaid_cents - feeCents)} back to the card ending ${r.card_last4}.`,
  };
}

function cancelReservation(ctx, data, args, previewOnly) {
  const reservation = openReservation(ctx, data, args.code, 'cancelled');
  const preview = computeCancelPreview(ctx, reservation);
  if (previewOnly) return { preview };
  reservation.status = 'cancelled';
  reservation.cancelled_at = ctx.virtual_now;
  reservation.refund = { fee_cents: preview.fee_cents, refund_cents: preview.refund_cents, points_clawed_back: preview.points_clawed_back };
  addLedger(ctx, data, 'points_clawback', -preview.points_clawed_back, `Points reversed on cancelled rental ${reservation.code}`, reservation.code);
  log(ctx, 'roadmere.reservation_cancelled', { reservation_id: reservation.id, reservation_code: reservation.code });
  return { reservation: copy(reservation), preview: copy(preview) };
}

function computeModification(ctx, reservation, args) {
  const pickup = K.locationByCode(reservation.pickup_location_code), dropoff = K.locationByCode(args.dropoff_location_code);
  if (!dropoff) fail('invalid_arguments', 'Unknown return location. Washington DC Union Station (WAS-UNION) is the only location.');
  validateWindow(ctx, args.pickup_at, args.return_at);
  const ages = [reservation.driver_age, ...reservation.additional_drivers.map(d => d.age)];
  const carClass = resolveClass(args.car_class_code, ages);
  const breakdown = quoteOrFail({ pickup, dropoff, pickupAt: args.pickup_at, returnAt: args.return_at, driverAges: ages, carClass, rateType: reservation.rate_type, extras: reservation.extras });
  const deltaCents = breakdown.total_cents - reservation.total_cents;
  return {
    code: reservation.code, breakdown, old_total_cents: reservation.total_cents, new_total_cents: breakdown.total_cents, delta_cents: deltaCents,
    additional_charge_cents: reservation.rate_type === 'paynow' ? Math.max(0, deltaCents) : 0,
    refund_cents: reservation.rate_type === 'paynow' ? Math.max(0, -deltaCents) : 0,
    points_delta: breakdown.points_earned - reservation.points_earned,
  };
}

function modifyReservation(ctx, data, args, previewOnly) {
  const reservation = openReservation(ctx, data, args.code, 'changed');
  const preview = computeModification(ctx, reservation, args);
  if (previewOnly) return { preview };
  const same = reservation.pickup_at === args.pickup_at && reservation.return_at === args.return_at &&
    reservation.dropoff_location_code === args.dropoff_location_code && reservation.car_class_code === args.car_class_code;
  if (same) fail('no_change', 'Nothing to change: the new details are the same as the reservation.');
  reservation.changes.push({
    at: ctx.virtual_now, kind: 'modified',
    from: { pickup_at: reservation.pickup_at, return_at: reservation.return_at, dropoff_location_code: reservation.dropoff_location_code, car_class_code: reservation.car_class_code, total_cents: reservation.total_cents },
    to: { pickup_at: args.pickup_at, return_at: args.return_at, dropoff_location_code: args.dropoff_location_code, car_class_code: args.car_class_code, total_cents: preview.new_total_cents },
    delta_cents: preview.delta_cents, points_delta: preview.points_delta, event_id: null,
  });
  Object.assign(reservation, {
    pickup_at: args.pickup_at, return_at: args.return_at, dropoff_location_code: args.dropoff_location_code, car_class_code: args.car_class_code,
    breakdown: preview.breakdown, total_cents: preview.breakdown.total_cents, prepaid_cents: preview.breakdown.prepaid_cents,
    points_earned: preview.breakdown.points_earned, data_source: preview.breakdown.data_source,
  });
  addLedger(ctx, data, 'points_adjustment', preview.points_delta, `Points adjusted on changed rental ${reservation.code}`, reservation.code);
  log(ctx, 'roadmere.reservation_modified', { reservation_id: reservation.id, reservation_code: reservation.code });
  return { reservation: copy(reservation), preview: copy(preview) };
}

const byPickup = (a, b) => b.pickup_at.localeCompare(a.pickup_at) || b.created_at.localeCompare(a.created_at);
function getAccount(data) {
  return {
    account: copy(data.account), drivers: copy(data.drivers), preferences: copy(data.preferences),
    ledger: copy([...data.ledger].reverse()),
    past_reservations: data.reservations.filter(r => r.status === 'completed').sort(byPickup).map(copy),
    counts: {
      confirmed: data.reservations.filter(r => r.status === 'confirmed').length,
      completed: data.reservations.filter(r => r.status === 'completed').length,
      cancelled: data.reservations.filter(r => r.status === 'cancelled').length,
    },
  };
}

function handleTool(ctx, data, name, args) {
  switch (name) {
    case 'roadmere.catalog.get': return { data, result: getCatalog(ctx) };
    case 'roadmere.cars.search': return { data, result: searchCars(ctx, args) };
    case 'roadmere.cars.quote': return { data, result: quoteCars(ctx, args) };
    case 'roadmere.account.get': return { data, result: getAccount(data) };
    case 'roadmere.reservations.create': return { data, result: createReservation(ctx, data, args) };
    case 'roadmere.reservations.list': {
      let rows = [...data.reservations].sort(byPickup);
      if (args.status) rows = rows.filter(r => r.status === args.status);
      return { data, result: { total: rows.length, reservations: rows.map(copy) } };
    }
    case 'roadmere.reservations.find': {
      const row = data.reservations.find(r => r.code === args.code.trim().toUpperCase());
      const ok = row && row.driver.last_name.trim().toLowerCase() === args.last_name.trim().toLowerCase();
      return { data, result: { reservation: ok ? copy(row) : null } };
    }
    case 'roadmere.reservations.cancel_preview': return { data, result: cancelReservation(ctx, data, args, true) };
    case 'roadmere.reservations.cancel': return { data, result: cancelReservation(ctx, data, args, false) };
    case 'roadmere.reservations.modify_preview': return { data, result: modifyReservation(ctx, data, args, true) };
    case 'roadmere.reservations.modify': return { data, result: modifyReservation(ctx, data, args, false) };
    default: fail('unknown_tool', 'Unknown business operation.');
  }
}

module.exports = { handleTool, computeCancelPreview, computeModification };
