'use strict';
// Business operations ported from the verified standalone package
// (server/src/actions.ts + catalog.ts). All money is integer cents, all
// timestamps come from ctx.virtual_now, and Core owns commit/versioning:
// handlers mutate the working copy of the seed-shaped state and return
// { data, result } with business fields only.
const c = require('./common.cjs');
const { fail, copy, log, findBooking, nextRecordId, makeUniqueCode, addLedger } = c;
const { STATIONS, STATION_MAP, ROUTE_NAMES, SNAPSHOT_DATES, SNAPSHOT_TOTAL, centsForPoints, label, searchRoute } = require('./catalog.cjs');
const { legTotals } = require('./common.cjs');

function computeRefund(booking, legs) {
  const r = {
    card_refund_cents: 0, points_refunded: 0, evoucher_credit_cents: 0, evoucher_refunded_cents: 0,
    forfeited_cents: 0, forfeited_points: 0, points_clawed_back: booking.points_earned, summary: '',
  };
  for (const leg of legs) {
    const policy = leg.policy;
    if (booking.payment_method === 'points') {
      if (policy === 'original') r.points_refunded += leg.leg_points;
      else if (policy === 'evoucher') r.evoucher_credit_cents += centsForPoints(leg.leg_points);
      else r.forfeited_points += leg.leg_points;
    } else if (booking.payment_method === 'evoucher') {
      if (policy === 'original') r.evoucher_refunded_cents += leg.leg_total_cents;
      else if (policy === 'evoucher') r.evoucher_credit_cents += leg.leg_total_cents;
      else r.forfeited_cents += leg.leg_total_cents;
    } else {
      if (policy === 'original') r.card_refund_cents += leg.leg_total_cents;
      else if (policy === 'evoucher') r.evoucher_credit_cents += leg.leg_total_cents;
      else r.forfeited_cents += leg.leg_total_cents;
    }
  }
  const parts = [];
  if (r.card_refund_cents) parts.push(`$${(r.card_refund_cents / 100).toFixed(2)} back to your card`);
  if (r.points_refunded) parts.push(`${r.points_refunded.toLocaleString('en-US')} points back to Guest Rewards`);
  if (r.evoucher_credit_cents) parts.push(`$${(r.evoucher_credit_cents / 100).toFixed(2)} issued as an eVoucher`);
  if (r.evoucher_refunded_cents) parts.push(`$${(r.evoucher_refunded_cents / 100).toFixed(2)} back to your eVoucher balance`);
  if (r.forfeited_cents) parts.push(`$${(r.forfeited_cents / 100).toFixed(2)} forfeited (non-refundable fare)`);
  if (r.forfeited_points) parts.push(`${r.forfeited_points.toLocaleString('en-US')} points forfeited (non-refundable fare)`);
  r.summary = parts.length ? parts.join('; ') + '.' : 'No refund due.';
  return r;
}

function getCatalog() {
  return {
    stations: copy(STATIONS), route_names: [...ROUTE_NAMES], snapshot_trains: SNAPSHOT_TOTAL,
    snapshot_dates: [...SNAPSHOT_DATES], snapshot_route: { from_code: 'NYP', to_code: 'WAS' },
  };
}

function getAccount(data) {
  const a = data.account;
  return {
    name: a.name, member_number: a.member_number, points_balance: a.points_balance,
    evoucher_cents: a.evoucher_cents, ledger: copy([...data.ledger].reverse().slice(0, 30)),
  };
}

function createBooking(ctx, data, args) {
  const acct = data.account;
  const passengers = args.adults + args.children;
  if (args.passenger_names.length !== passengers) {
    fail('invalid_arguments', `Enter a name for each of the ${passengers} passengers`);
  }
  const storedLegs = args.legs.map(leg => ({ ...copy(leg), ...legTotals(leg, args.adults, args.children) }));
  const totalCents = storedLegs.reduce((n, l) => n + l.leg_total_cents, 0);
  const totalPoints = storedLegs.reduce((n, l) => n + l.leg_points, 0);
  let pointsUsed = 0, evoucherUsedCents = 0, cardLast4 = null;
  if (args.payment_method === 'points') {
    if (acct.points_balance < totalPoints) {
      fail('invalid_arguments', `Not enough Guest Rewards points: this trip needs ${totalPoints.toLocaleString('en-US')} points and your balance is ${acct.points_balance.toLocaleString('en-US')}.`);
    }
    pointsUsed = totalPoints;
  } else if (args.payment_method === 'evoucher') {
    if (acct.evoucher_cents < totalCents) {
      fail('invalid_arguments', `Your eVoucher balance ($${(acct.evoucher_cents / 100).toFixed(2)}) does not cover this trip ($${(totalCents / 100).toFixed(2)}).`);
    }
    evoucherUsedCents = totalCents;
  } else {
    const digits = (args.card_number || '').replace(/\D/g, '');
    if (digits.length < 12) fail('invalid_arguments', 'Enter the simulated card number (any 12–19 digits — no real charge is made)');
    cardLast4 = digits.slice(-4);
  }
  const pointsEarned = args.payment_method === 'points' ? 0 : Math.floor(totalCents / 100) * 2;
  const first = storedLegs[0], last = storedLegs[storedLegs.length - 1];
  if (!first || !last) fail('invalid_arguments', 'Select at least one train');
  const code = makeUniqueCode(ctx, data);
  const newPoints = acct.points_balance - pointsUsed + pointsEarned;
  const newEvoucher = acct.evoucher_cents - evoucherUsedCents;
  const booking = {
    id: nextRecordId(data, 'bookings', 'booking'), code, account_id: data.account_id,
    status: 'confirmed', trip_type: args.trip_type,
    from_code: first.from_code, to_code: last.to_code,
    from_label: label(first.from_code), to_label: label(last.to_code),
    depart_date: first.date, return_date: args.trip_type === 'roundtrip' ? last.date : null,
    passengers, adults: args.adults, children: args.children,
    passenger_names: [...args.passenger_names], contact_email: args.contact_email,
    contact_phone: args.contact_phone || '', payment_method: args.payment_method, card_last4: cardLast4,
    coupon_code: args.coupon_code ? args.coupon_code.toUpperCase() : null,
    total_cents: totalCents, points_used: pointsUsed, points_earned: pointsEarned,
    evoucher_used_cents: evoucherUsedCents,
    seat_preference: args.seat_preference ?? 'No preference', car_type: args.car_type ?? 'Coach Car',
    legs: storedLegs, refund: null, created_at: ctx.virtual_now, cancelled_at: null,
  };
  data.bookings.push(booking);
  const oldPoints = acct.points_balance, oldEvoucher = acct.evoucher_cents;
  acct.points_balance = newPoints;
  acct.evoucher_cents = newEvoucher;
  if (pointsUsed) addLedger(ctx, data, 'points', -pointsUsed, oldPoints - pointsUsed, `Points redeemed for reservation ${code}`, code);
  if (pointsEarned) addLedger(ctx, data, 'points', pointsEarned, newPoints, `Points earned on reservation ${code} (2 pts per $1)`, code);
  if (evoucherUsedCents) addLedger(ctx, data, 'evoucher', -evoucherUsedCents, newEvoucher, `eVoucher applied to reservation ${code}`, code);
  log(ctx, 'amtrak.booking_created', { booking_id: booking.id, booking_code: code });
  return { booking: copy(booking) };
}

function cancelBooking(ctx, data, args, previewOnly) {
  const booking = findBooking(data, args.booking_id);
  if (booking.status === 'cancelled') fail('invalid_state', 'This reservation is already cancelled');
  const refund = computeRefund(booking, booking.legs);
  if (previewOnly) return { refund };
  const acct = data.account;
  const newPoints = Math.max(0, acct.points_balance + refund.points_refunded - refund.points_clawed_back);
  const newEvoucher = acct.evoucher_cents + refund.evoucher_credit_cents + refund.evoucher_refunded_cents;
  booking.status = 'cancelled';
  booking.cancelled_at = ctx.virtual_now;
  booking.refund = refund;
  const oldPoints = acct.points_balance, oldEvoucher = acct.evoucher_cents;
  acct.points_balance = newPoints;
  acct.evoucher_cents = newEvoucher;
  if (refund.points_refunded) addLedger(ctx, data, 'points', refund.points_refunded, oldPoints + refund.points_refunded, `Points refunded — cancelled reservation ${booking.code}`, booking.code);
  if (refund.points_clawed_back) addLedger(ctx, data, 'points', -refund.points_clawed_back, newPoints, `Points earned on ${booking.code} reversed after cancellation`, booking.code);
  if (refund.evoucher_credit_cents) addLedger(ctx, data, 'evoucher', refund.evoucher_credit_cents, oldEvoucher + refund.evoucher_credit_cents, `eVoucher issued — cancelled reservation ${booking.code} (Value fare rule)`, booking.code);
  if (refund.evoucher_refunded_cents) addLedger(ctx, data, 'evoucher', refund.evoucher_refunded_cents, newEvoucher, `eVoucher payment refunded — cancelled reservation ${booking.code}`, booking.code);
  log(ctx, 'amtrak.booking_cancelled', { booking_id: booking.id, booking_code: booking.code });
  return { booking: copy(booking), refund: copy(refund) };
}

function changeBooking(ctx, data, args) {
  const booking = findBooking(data, args.booking_id);
  if (booking.status === 'cancelled') fail('invalid_state', 'A cancelled reservation cannot be changed — please book a new trip');
  const acct = data.account;
  const storedLegs = args.legs.map(leg => ({ ...copy(leg), ...legTotals(leg, booking.adults, booking.children) }));
  const newTotalCents = storedLegs.reduce((n, l) => n + l.leg_total_cents, 0);
  const newTotalPoints = storedLegs.reduce((n, l) => n + l.leg_points, 0);
  const diffCents = newTotalCents - booking.total_cents;
  const diffPoints = newTotalPoints - booking.points_used;
  if (booking.payment_method === 'points' && diffPoints > 0 && acct.points_balance < diffPoints) {
    fail('invalid_arguments', `Changing this trip needs ${diffPoints.toLocaleString('en-US')} more points and your balance is ${acct.points_balance.toLocaleString('en-US')}.`);
  }
  if (booking.payment_method === 'evoucher' && diffCents > 0 && acct.evoucher_cents < diffCents) {
    fail('invalid_arguments', 'Your eVoucher balance does not cover the fare difference for this change.');
  }
  const newEarned = booking.payment_method === 'points' ? 0 : Math.floor(newTotalCents / 100) * 2;
  let newPoints = acct.points_balance, newEvoucher = acct.evoucher_cents;
  if (booking.payment_method === 'points') newPoints = acct.points_balance - diffPoints;
  if (booking.payment_method === 'evoucher') newEvoucher = acct.evoucher_cents - diffCents;
  newPoints += newEarned - booking.points_earned;
  const first = storedLegs[0], last = storedLegs[storedLegs.length - 1];
  if (!first || !last) fail('invalid_arguments', 'Select at least one train');
  const note = booking.payment_method === 'points'
    ? diffPoints === 0 ? 'No points difference.' : diffPoints > 0 ? `${diffPoints.toLocaleString('en-US')} additional points charged (simulated).` : `${Math.abs(diffPoints).toLocaleString('en-US')} points refunded to your balance.`
    : diffCents === 0 ? 'No fare difference.' : diffCents > 0 ? `$${(diffCents / 100).toFixed(2)} additional fare charged (simulated).` : `$${Math.abs(diffCents / 100).toFixed(2)} fare difference refunded to your original payment method.`;
  const oldPoints = acct.points_balance, oldEvoucher = acct.evoucher_cents, oldEarned = booking.points_earned;
  booking.from_code = first.from_code;
  booking.to_code = last.to_code;
  booking.from_label = label(first.from_code);
  booking.to_label = label(last.to_code);
  booking.depart_date = first.date;
  booking.return_date = booking.trip_type === 'roundtrip' ? last.date : null;
  booking.total_cents = newTotalCents;
  booking.points_used = booking.payment_method === 'points' ? newTotalPoints : booking.points_used;
  booking.evoucher_used_cents = booking.payment_method === 'evoucher' ? newTotalCents : booking.evoucher_used_cents;
  booking.points_earned = newEarned;
  booking.legs = storedLegs;
  booking.seat_preference = args.seat_preference ?? 'No preference';
  booking.car_type = args.car_type ?? 'Coach Car';
  acct.points_balance = newPoints;
  acct.evoucher_cents = newEvoucher;
  if (booking.payment_method === 'points' && diffPoints !== 0) addLedger(ctx, data, 'points', -diffPoints, oldPoints - diffPoints, `Trip change on reservation ${booking.code}`, booking.code);
  if (booking.payment_method === 'evoucher' && diffCents !== 0) addLedger(ctx, data, 'evoucher', -diffCents, oldEvoucher - diffCents, `Trip change on reservation ${booking.code}`, booking.code);
  if (newEarned - oldEarned !== 0) addLedger(ctx, data, 'points', newEarned - oldEarned, newPoints, `Points earning adjusted — trip change on ${booking.code}`, booking.code);
  log(ctx, 'amtrak.booking_changed', { booking_id: booking.id, booking_code: booking.code });
  return { booking: copy(booking), difference_cents: diffCents, difference_points: diffPoints, note };
}

function handleTool(ctx, data, name, args) {
  switch (name) {
    case 'amtrak.catalog.get': return { data, result: getCatalog() };
    case 'amtrak.trains.search': {
      if (!STATION_MAP.has(args.from) || !STATION_MAP.has(args.to)) fail('invalid_arguments', 'Unknown station code');
      if (args.from === args.to) fail('invalid_arguments', 'Origin and destination must be different stations');
      return { data, result: { trains: searchRoute(args.from, args.to, args.date) } };
    }
    case 'amtrak.account.get': return { data, result: getAccount(data) };
    case 'amtrak.bookings.create': return { data, result: createBooking(ctx, data, args) };
    case 'amtrak.bookings.list': return { data, result: { bookings: copy([...data.bookings].reverse().slice(0, 100)) } };
    case 'amtrak.bookings.find': {
      const row = data.bookings.find(b => b.code === args.code.toUpperCase());
      if (!row) return { data, result: { booking: null } };
      const ok = row.passenger_names.some(n => n.toLowerCase().includes(args.last_name.toLowerCase()));
      return { data, result: { booking: ok ? copy(row) : null } };
    }
    case 'amtrak.bookings.cancel_preview': return { data, result: cancelBooking(ctx, data, args, true) };
    case 'amtrak.bookings.cancel': return { data, result: cancelBooking(ctx, data, args, false) };
    case 'amtrak.bookings.change': return { data, result: changeBooking(ctx, data, args) };
    default: fail('unknown_tool', 'Unknown business operation.');
  }
}

module.exports = { handleTool };
