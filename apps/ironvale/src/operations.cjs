'use strict';
// Business operations. Money is integer cents, times come from ctx.virtual_now,
// and Core owns commit and versioning: handlers change the working copy of the
// seed-shaped state and return { data, result }. Trains and fares are always
// resolved from the timetable as the run sees it (src/live.cjs); callers name a
// train and a fare, never a price.
const c = require('./common.cjs');
const { fail, copy, log, findBooking, nextRecordId, makeUniqueCode, addLedger, legTotals, newYorkInstant, dollars, pts } = c;
const K = require('./catalog.cjs');
const L = require('./live.cjs');

const operatorCancelled = booking => booking.legs[0].service_status === 'cancelled_by_operator';

// Refund of what was paid. A train cancelled by the operator refunds in full to
// the original payment method whatever the fare rule (modeled environment rule).
function computeRefund(data, booking) {
  const operator = operatorCancelled(booking);
  const policy = operator ? 'original' : booking.legs[0].policy;
  const paidCents = booking.total_cents, paidPoints = booking.points_used;
  const r = {
    card_refund_cents: 0, points_refunded: 0, evoucher_credit_cents: 0, evoucher_refunded_cents: 0,
    forfeited_cents: 0, forfeited_points: 0, points_clawed_back: 0, operator_cancelled: operator, summary: '',
  };
  if (booking.payment_method === 'points') {
    if (policy === 'original') r.points_refunded = paidPoints;
    else if (policy === 'evoucher') r.evoucher_credit_cents = K.centsForPoints(paidPoints);
    else r.forfeited_points = paidPoints;
  } else if (booking.payment_method === 'evoucher') {
    if (policy === 'original') r.evoucher_refunded_cents = paidCents;
    else if (policy === 'evoucher') r.evoucher_credit_cents = paidCents;
    else r.forfeited_cents = paidCents;
  } else {
    if (policy === 'original') r.card_refund_cents = paidCents;
    else if (policy === 'evoucher') r.evoucher_credit_cents = paidCents;
    else r.forfeited_cents = paidCents;
  }
  // Points earned on the booking are clawed back, never below a zero balance.
  r.points_clawed_back = Math.min(booking.points_earned, data.account.points_balance + r.points_refunded);
  const parts = [];
  if (operator) parts.push('Train cancelled by Ironvale Rail: full refund to your original payment method');
  if (r.card_refund_cents) parts.push(`${dollars(r.card_refund_cents)} back to your card`);
  if (r.points_refunded) parts.push(`${pts(r.points_refunded)} points back to Ironvale Rewards`);
  if (r.evoucher_credit_cents) parts.push(`${dollars(r.evoucher_credit_cents)} issued as an eVoucher`);
  if (r.evoucher_refunded_cents) parts.push(`${dollars(r.evoucher_refunded_cents)} back to your eVoucher balance`);
  if (r.forfeited_cents) parts.push(`${dollars(r.forfeited_cents)} forfeited (non-refundable fare)`);
  if (r.forfeited_points) parts.push(`${pts(r.forfeited_points)} points forfeited (non-refundable fare)`);
  if (r.points_clawed_back) parts.push(`${pts(r.points_clawed_back)} points earned on this trip removed`);
  r.summary = parts.length ? parts.join('; ') + '.' : 'No refund due.';
  return r;
}

function getCatalog(ctx) {
  return {
    as_of: ctx.virtual_now,
    stations: copy(K.STATIONS), services: [...K.SERVICES], route: { ...K.ROUTE },
    snapshot: { kind: 'real', dates: [...K.SNAPSHOT_DATES], trains: K.SNAPSHOT.records.length, collected_on: '2026-12-02' },
    derived: { kind: 'synthetic', first_date: '2025-01-01', last_date: '2026-11-30', trains: K.HISTORY.records.length },
    points_per_dollar: K.POINTS_PER_DOLLAR, earn_points_per_dollar: K.EARN_POINTS_PER_DOLLAR,
  };
}

function getAccount(data) {
  return {
    account: copy(data.account), travelers: copy(data.travelers), preferences: copy(data.preferences),
    ledger: copy([...data.ledger].reverse()),
    counts: {
      confirmed: data.bookings.filter(b => b.status === 'confirmed').length,
      completed: data.bookings.filter(b => b.status === 'completed').length,
      cancelled: data.bookings.filter(b => b.status === 'cancelled').length,
    },
  };
}

function legFrom(train, fare) {
  return {
    direction: 'outbound', train_key: train.train_key, train_number: train.train_number, train_name: train.train_name,
    from_code: train.from_code, to_code: train.to_code, date: train.date, depart_time: train.depart_time, arrive_time: train.arrive_time,
    duration_min: train.duration_min, fare_id: fare.id, fare_label: fare.label, class_name: fare.class_name, policy: fare.policy,
    price_cents: fare.price_cents, points: fare.points, data_source: train.data_source,
    service_status: train.service_status === 'cancelled' ? 'cancelled_by_operator' : train.service_status, delay: train.delay ? copy(train.delay) : null,
    operator_rebooking: false,
  };
}

// A bookable leg: the train exists, is not cancelled or departed, and the fare is offered and not sold out.
function resolveLeg(ctx, data, trainKey, fareId) {
  const train = L.liveTrain(data, trainKey);
  if (!train) fail('unknown_train', 'No train with this key in the timetable.');
  if (newYorkInstant(train.date, train.depart_min) <= Date.parse(ctx.virtual_now)) fail('departed', 'This train has already departed.');
  if (train.service_status === 'cancelled') fail('train_cancelled', `Train ${train.train_number} on ${train.date} is cancelled by Ironvale Rail.`);
  const fare = train.fares.find(f => f.id === fareId);
  if (!fare) fail('unknown_fare', `Train ${train.train_number} has no ${fareId} fare.`);
  if (fare.sold_out) fail('sold_out', `${fare.class_name} is sold out on train ${train.train_number}.`);
  return legFrom(train, fare);
}

function createBooking(ctx, data, args) {
  const acct = data.account;
  const passengers = args.adults + args.children;
  if (args.passenger_names.length !== passengers) fail('invalid_arguments', `Enter a name for each of the ${passengers} passengers`);
  const leg = resolveLeg(ctx, data, args.train_key, args.fare_id);
  const stored = { ...leg, ...legTotals(leg, args.adults, args.children) };
  const totalCents = stored.leg_total_cents, totalPoints = stored.leg_points;
  let pointsUsed = 0, evoucherUsedCents = 0, cardLast4 = null;
  if (args.payment_method === 'points') {
    if (acct.points_balance < totalPoints) fail('insufficient_points', `Not enough Ironvale Rewards points: this trip needs ${pts(totalPoints)} points and your balance is ${pts(acct.points_balance)}.`);
    pointsUsed = totalPoints;
  } else if (args.payment_method === 'evoucher') {
    if (acct.evoucher_cents < totalCents) fail('insufficient_evoucher', `Your eVoucher balance (${dollars(acct.evoucher_cents)}) does not cover this trip (${dollars(totalCents)}).`);
    evoucherUsedCents = totalCents;
  } else {
    const digits = (args.card_number || '').replace(/\D/g, '');
    if (digits.length < 12 || digits.length > 19) fail('invalid_card', 'Enter the simulated card number (12 to 19 digits; no real charge is made).');
    cardLast4 = digits.slice(-4);
  }
  const pointsEarned = args.payment_method === 'points' ? 0 : Math.floor(totalCents / 100) * K.EARN_POINTS_PER_DOLLAR;
  const code = makeUniqueCode(ctx, data);
  const booking = {
    id: nextRecordId(data, 'bookings', 'booking'), code, account_id: data.account_id, status: 'confirmed', trip_type: 'oneway',
    from_code: stored.from_code, to_code: stored.to_code, from_label: K.label(stored.from_code), to_label: K.label(stored.to_code),
    depart_date: stored.date, passengers, adults: args.adults, children: args.children,
    passenger_names: [...args.passenger_names], contact_email: args.contact_email, contact_phone: args.contact_phone || '',
    payment_method: args.payment_method, card_last4: cardLast4, coupon_code: args.coupon_code ? args.coupon_code.toUpperCase() : null,
    total_cents: totalCents, points_used: pointsUsed, points_earned: pointsEarned, evoucher_used_cents: evoucherUsedCents,
    seat_preference: args.seat_preference || 'No preference', legs: [stored], refund: null, changes: [],
    created_at: ctx.virtual_now, cancelled_at: null,
  };
  data.bookings.push(booking);
  addLedger(ctx, data, 'points', 'redemption', -pointsUsed, `Points redeemed for reservation ${code}`, code);
  addLedger(ctx, data, 'evoucher', 'evoucher_applied', -evoucherUsedCents, `eVoucher applied to reservation ${code}`, code);
  addLedger(ctx, data, 'points', 'earning', pointsEarned, `Points earned on reservation ${code} (2 points per $1)`, code);
  log(ctx, 'ironvale.booking_created', { booking_id: booking.id, booking_code: code });
  return { booking: copy(booking) };
}

function openBooking(data, bookingId) {
  const booking = findBooking(data, bookingId);
  if (booking.status === 'cancelled') fail('invalid_state', 'This reservation is already cancelled.');
  if (booking.status === 'completed') fail('invalid_state', 'This trip has already been travelled.');
  return booking;
}

function cancelBooking(ctx, data, args, previewOnly) {
  const booking = openBooking(data, args.booking_id);
  const refund = computeRefund(data, booking);
  if (previewOnly) return { booking_id: booking.id, code: booking.code, refund };
  booking.status = 'cancelled';
  booking.cancelled_at = ctx.virtual_now;
  booking.refund = copy(refund);
  addLedger(ctx, data, 'points', 'refund', refund.points_refunded, `Points refunded: cancelled reservation ${booking.code}`, booking.code);
  addLedger(ctx, data, 'points', 'clawback', -refund.points_clawed_back, `Points earned on ${booking.code} removed after cancellation`, booking.code);
  addLedger(ctx, data, 'evoucher', 'evoucher_issued', refund.evoucher_credit_cents, `eVoucher issued: cancelled reservation ${booking.code}`, booking.code);
  addLedger(ctx, data, 'evoucher', 'refund', refund.evoucher_refunded_cents, `eVoucher payment refunded: cancelled reservation ${booking.code}`, booking.code);
  log(ctx, 'ironvale.booking_cancelled', { booking_id: booking.id, booking_code: booking.code });
  return { booking: copy(booking), refund };
}

function changeBooking(ctx, data, args) {
  const booking = openBooking(data, args.booking_id);
  const acct = data.account;
  const old = booking.legs[0];
  if (old.train_key === args.train_key && old.fare_id === args.fare_id) fail('no_change', 'This is already the train and fare on the reservation.');
  const leg = resolveLeg(ctx, data, args.train_key, args.fare_id);
  const stored = { ...leg, ...legTotals(leg, booking.adults, booking.children) };
  const operator = operatorCancelled(booking);
  let diffCents, diffPoints, note;
  if (operator) {
    // Train cancelled by the operator: another train on the same date and route in the same class, nothing charged or refunded.
    if (stored.date !== old.date || stored.fare_id !== old.fare_id) fail('operator_change_rule', 'After an operator cancellation the trip can move to another train on the same date in the same class.');
    diffCents = 0; diffPoints = 0;
    stored.operator_rebooking = true;
    note = 'Train cancelled by Ironvale Rail: moved to another train at no extra charge.';
  } else {
    diffCents = stored.leg_total_cents - booking.total_cents;
    diffPoints = booking.payment_method === 'points' ? stored.leg_points - booking.points_used : 0;
    if (booking.payment_method === 'points' && diffPoints > 0 && acct.points_balance < diffPoints) {
      fail('insufficient_points', `Changing this trip needs ${pts(diffPoints)} more points and your balance is ${pts(acct.points_balance)}.`);
    }
    if (booking.payment_method === 'evoucher' && diffCents > 0 && acct.evoucher_cents < diffCents) {
      fail('insufficient_evoucher', 'Your eVoucher balance does not cover the fare difference for this change.');
    }
    note = booking.payment_method === 'points'
      ? diffPoints === 0 ? 'No points difference.' : diffPoints > 0 ? `${pts(diffPoints)} additional points charged.` : `${pts(-diffPoints)} points returned to your balance.`
      : booking.payment_method === 'evoucher'
        ? diffCents === 0 ? 'No fare difference.' : diffCents > 0 ? `${dollars(diffCents)} taken from your eVoucher balance.` : `${dollars(-diffCents)} returned to your eVoucher balance.`
        : diffCents === 0 ? 'No fare difference.' : diffCents > 0 ? `${dollars(diffCents)} additional fare charged to your card (simulated).` : `${dollars(-diffCents)} refunded to your card (simulated).`;
  }
  // Points bookings earn nothing; card and eVoucher earning follows the amount paid, never below a zero balance.
  const paidCents = booking.total_cents + (booking.payment_method === 'points' ? 0 : diffCents);
  const newEarned = booking.payment_method === 'points' ? 0 : Math.floor(paidCents / 100) * K.EARN_POINTS_PER_DOLLAR;
  const earnDelta = Math.max(newEarned - booking.points_earned, -acct.points_balance);
  booking.changes.push({
    at: ctx.virtual_now, from_train_key: old.train_key, from_fare_id: old.fare_id, to_train_key: stored.train_key, to_fare_id: stored.fare_id,
    difference_cents: diffCents, difference_points: diffPoints, note,
  });
  booking.depart_date = stored.date;
  booking.total_cents += booking.payment_method === 'points' ? (operator ? 0 : stored.leg_total_cents - booking.total_cents) : diffCents;
  if (booking.payment_method === 'points') booking.points_used += diffPoints;
  if (booking.payment_method === 'evoucher') booking.evoucher_used_cents = booking.total_cents;
  booking.points_earned += earnDelta;
  booking.legs = [stored];
  if (args.seat_preference) booking.seat_preference = args.seat_preference;
  addLedger(ctx, data, 'points', 'change_settlement', -diffPoints, `Trip change on reservation ${booking.code}`, booking.code);
  addLedger(ctx, data, 'evoucher', 'change_settlement', booking.payment_method === 'evoucher' ? -diffCents : 0, `Trip change on reservation ${booking.code}`, booking.code);
  addLedger(ctx, data, 'points', earnDelta > 0 ? 'earning' : 'clawback', earnDelta, `Points earning adjusted after trip change on ${booking.code}`, booking.code);
  log(ctx, 'ironvale.booking_changed', { booking_id: booking.id, booking_code: booking.code });
  return { booking: copy(booking), difference_cents: diffCents, difference_points: diffPoints, note };
}

function handleTool(ctx, data, name, args) {
  switch (name) {
    case 'ironvale.catalog.get': return { data, result: getCatalog(ctx) };
    case 'ironvale.trains.search': {
      if (!K.STATION_MAP.has(args.from) || !K.STATION_MAP.has(args.to)) fail('invalid_arguments', 'Unknown station code');
      if (args.from === args.to) fail('invalid_arguments', 'Origin and destination must be different stations');
      let trains = L.liveSearch(data, args.from, args.to, args.date);
      if (args.class_name) trains = trains.filter(t => t.fares.some(f => f.label === args.class_name));
      return { data, result: { date: args.date, coverage: K.coverage(args.date), trains } };
    }
    case 'ironvale.account.get': return { data, result: getAccount(data) };
    case 'ironvale.bookings.create': return { data, result: createBooking(ctx, data, args) };
    case 'ironvale.bookings.list': {
      let rows = [...data.bookings].sort((a, b) => b.depart_date.localeCompare(a.depart_date) || b.created_at.localeCompare(a.created_at));
      if (args.status) rows = rows.filter(b => b.status === args.status);
      return { data, result: { total: rows.length, bookings: copy(rows) } };
    }
    case 'ironvale.bookings.find': {
      const row = data.bookings.find(b => b.code === args.code.trim().toUpperCase());
      const last = args.last_name.trim().toLowerCase();
      const ok = row && row.passenger_names.some(n => n.trim().toLowerCase().split(/\s+/).pop() === last);
      return { data, result: { booking: ok ? copy(row) : null } };
    }
    case 'ironvale.bookings.cancel_preview': return { data, result: cancelBooking(ctx, data, args, true) };
    case 'ironvale.bookings.cancel': return { data, result: cancelBooking(ctx, data, args, false) };
    case 'ironvale.bookings.change': return { data, result: changeBooking(ctx, data, args) };
    default: fail('unknown_tool', 'Unknown business operation.');
  }
}

module.exports = { handleTool, computeRefund, resolveLeg };
