'use strict';
// Reservations: create, cancel (with preview) and modify (with preview). Every price comes from a quote on the
// dataset (src/pricing.cjs) at the run's virtual now; nothing is charged or sent anywhere (simulated card).
// Each preview and its write share one function, so a preview made at the same time and state always equals
// the applied outcome.
//
// Rules (environment rules; cancellation terms come from the record, see src/pricing.cjs):
//   - Points and Points + Cash need enough points; they are deducted at booking (ledger "redeemed").
//   - Cash and Points + Cash need a simulated card. Prepaid rates are charged at booking; other rates are
//     due at the hotel.
//   - Earned points are recorded on the reservation as pending and post when the stay is completed.
//   - Cancel before the deadline (11:59 PM on the deadline date, compared with the run clock's wall time):
//     everything charged is refunded and all points come back. After the deadline: the first night is
//     charged (cash, or its points and cash part); a prepaid rate refunds nothing.
//   - A reservation at a property closed by an event cancels with a full refund and full points return
//     whatever the terms, or moves to another property in the same city at the booked total.
//   - Modify keeps the confirmation number and payment type, changes dates, room or rate plan, and settles
//     the difference. Prepaid rates cannot be changed; refundable rates can be changed until the deadline.
const crypto = require('node:crypto');
const { fail, copy, nextId, localDate } = require('./util.cjs');
const D = require('./dataset.cjs');
const P = require('./pricing.cjs');
const C = require('./catalog.cjs');

const wall = now => now.slice(0, 19);
const keyOf = d => d.account_id.replace(/^hyott-acct-/, '');

function byId(d, id) {
  const r = d.reservations.find(x => x.reservation_id === id);
  if (!r) fail('not_found', `Reservation ${id} does not exist.`);
  return r;
}
function upcoming(r) {
  if (r.status !== 'upcoming') fail('not_upcoming', `Reservation ${r.reservation_id} is ${r.status}; only upcoming reservations can be changed.`);
}
function confirmation(d, seedText) {
  for (let i = 0; ; i++) {
    const h = crypto.createHash('sha256').update(`${d.account_id}|${seedText}|${i}`).digest();
    const code = 'HY' + String(10000000 + (h.readUInt32BE(0) % 90000000));
    if (!d.reservations.some(r => r.confirmation_code === code)) return code;
  }
}
function ledger(d, now, kind, points, reservationId, note) {
  if (!points) return null;
  const balance = d.member.points_balance + points;
  if (balance < 0) fail('insufficient_points', `This needs ${(-points).toLocaleString('en-US')} points; the balance is ${d.member.points_balance.toLocaleString('en-US')}.`);
  const e = { entry_id: nextId(d, `hyott-led-${keyOf(d)}-n`, 4), at: now, kind, points, reservation_id: reservationId, note, balance_after: balance, origin: 'app' };
  d.ledger.push(e);
  d.member.points_balance = balance;
  return e;
}
function guestFor(d, a) {
  if (a.guest) {
    const g = { first_name: a.guest.first_name.trim(), last_name: a.guest.last_name.trim(), email: a.guest.email.trim() };
    const bad = [!g.first_name && 'first name', !g.last_name && 'last name', !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g.email) && 'email address'].filter(Boolean);
    if (bad.length) fail('invalid_guest', `Enter the guest's ${bad.join(', ')}${bad.includes('email address') ? ' (for example name@example.com)' : ''}.`);
    return { guest: g, profileId: a.profile_id || null };
  }
  const id = a.profile_id || (d.preferences.profile_ids || [])[0];
  const p = d.guest_profiles.find(x => x.profile_id === id);
  if (!p) fail('guest_required', a.profile_id ? `Guest profile ${a.profile_id} does not exist.` : 'Give guest details (first name, last name, email) or a saved guest profile.');
  return { guest: { first_name: p.first_name, last_name: p.last_name, email: p.email }, profileId: p.profile_id };
}
function quoteFor(d, now, a, payment) {
  return C.quote({ property_id: a.property_id, check_in: a.check_in, nights: a.nights || 1, payment, rate_plan: a.rate_plan, room: a.room, option_id: a.option_id, city: a.city }, d, now).quote;
}
function settlementFor(q) {
  return q.prepaid ? { charged_cents: q.total_cash_cents, due_at_hotel_cents: 0 } : { charged_cents: 0, due_at_hotel_cents: q.total_cash_cents };
}
function fromQuote(q) {
  return {
    property_id: q.property_id, property_name: q.property_name, city_id: q.city_id, check_in: q.check_in, check_out: q.check_out, nights: q.nights,
    room: q.room, rate_plan: q.rate_plan, payment: q.payment, prepaid: q.prepaid,
    nightly: q.nightly, totals: { room_total_cents: q.room_total_cents, fees_total_cents: q.fees_total_cents, total_cash_cents: q.total_cash_cents, total_points: q.total_points, taxes_included: false },
    cancellation_policy: q.cancellation, earning: { points_earned: q.earning.points_earned, posted: false }, settlement: settlementFor(q)
  };
}

// Stays end with time. A stay whose check-out time (12:00 on the check-out date, run clock wall time) has
// passed is completed: its earned points post to the ledger at that time. Reads apply this to a copy (they never
// change data); every write and event applies it to the account first, so reads and writes agree.
const CHECK_OUT_TIME = '12:00:00';
function settle(d, now) {
  const due = d.reservations.filter(r => r.status === 'upcoming' && wall(now) >= `${r.check_out}T${CHECK_OUT_TIME}`).sort((a, b) => (a.check_out < b.check_out ? -1 : a.check_out > b.check_out ? 1 : 0));
  for (const r of due) {
    const at = `${r.check_out}T${CHECK_OUT_TIME}${now.slice(19)}`;
    r.status = 'completed';
    r.earning = { ...r.earning, posted: true };
    for (const f of r.flags) if (f.kind === 'property_closed' && !f.resolved) f.resolved = 'stay_ended';
    r.history.push({ at, action: 'completed', note: `Checked out ${r.check_out}; the stay is complete${r.earning.points_earned ? ` and ${r.earning.points_earned.toLocaleString('en-US')} points posted` : ''}.` });
    if (r.earning.points_earned) ledger(d, at, 'earned', r.earning.points_earned, r.reservation_id, `Stay at ${r.property_name}, ${r.check_in}.`);
  }
  return d;
}

function create(d, now, a) {
  const q = quoteFor(d, now, a, a.payment);
  const needsCard = q.payment !== 'points';
  if (needsCard && !a.card) fail('card_required', 'A simulated card is needed for cash and Points + Cash bookings.');
  const { guest, profileId } = guestFor(d, a);
  const id = nextId(d, `hyott-res-${keyOf(d)}-n`, 3);
  const r = {
    reservation_id: id, confirmation_code: confirmation(d, id), status: 'upcoming', ...fromQuote(q), guest, profile_id: profileId, booked_at: now,
    cancellation_outcome: null, card: needsCard ? { brand: a.card.brand, last4: a.card.last4, label: 'simulated card' } : null,
    flags: [], history: [{ at: now, action: 'created', note: `${q.rate_plan}, ${q.check_in} for ${q.nights} night${q.nights === 1 ? '' : 's'}.` }],
    provenance: { origin: 'app', generator: null, version: null, seed: null, method: 'Booked in this run with hyott.reservations.create at the dataset figures.', derived_from: q.source.map(s => s.record_id) }
  };
  // Field order as in the seeds.
  const ordered = { reservation_id: r.reservation_id, confirmation_code: r.confirmation_code, status: r.status, property_id: r.property_id, property_name: r.property_name, city_id: r.city_id,
    check_in: r.check_in, check_out: r.check_out, nights: r.nights, room: r.room, rate_plan: r.rate_plan, payment: r.payment, prepaid: r.prepaid, guest: r.guest, profile_id: r.profile_id,
    booked_at: r.booked_at, nightly: r.nightly, totals: r.totals, cancellation_policy: r.cancellation_policy, cancellation_outcome: null, earning: r.earning, card: r.card,
    settlement: r.settlement, flags: r.flags, history: r.history, provenance: r.provenance };
  d.reservations.push(ordered);
  if (q.total_points) ledger(d, now, 'redeemed', -q.total_points, id, `${q.rate_plan} at ${q.property_name}, ${q.check_in}.`);
  return { reservation: copy(ordered), quote: q };
}

// The outcome of cancelling now. Shared by cancel_preview and cancel.
function cancelOutcome(d, r, now) {
  upcoming(r);
  const closed = r.flags.find(f => f.kind === 'property_closed' && !f.resolved);
  const charged = r.settlement.charged_cents, pts = r.totals.total_points;
  const deadline = r.cancellation_policy.deadline;
  const late = !closed && (!r.cancellation_policy.refundable || (deadline && wall(now) > deadline));
  let charge = 0, pointsBack = pts, note;
  if (closed) note = `The hotel closed for these dates (${closed.reason}): full refund and full points return whatever the rate terms (environment rule).`;
  else if (!late) note = `Before the deadline (${deadline} hotel time): free cancellation.`;
  else if (!r.cancellation_policy.refundable) { charge = r.totals.total_cash_cents; pointsBack = 0; note = 'Prepaid rate: no refund.'; }
  else {
    const first = r.nightly[0];
    charge = r.payment === 'points' ? 0 : first.cash_cents;
    pointsBack = pts - (first.points || 0);
    note = `After the deadline (${deadline} hotel time): the first night is charged${r.payment === 'cash' ? '' : ' (its points are not returned)'}.`;
  }
  return { reservation_id: r.reservation_id, confirmation_code: r.confirmation_code, at: now, inside_window: late, charge_cents: charge, refund_cents: Math.max(0, charged - charge),
    additional_charge_cents: Math.max(0, charge - charged), points_returned: pointsBack, points_forfeited: pts - pointsBack, deadline, basis: closed ? 'environment rule (property closed)' : r.cancellation_policy.basis, note };
}
function cancel(d, now, a) {
  const r = byId(d, a.reservation_id);
  const o = cancelOutcome(d, r, now);
  r.status = 'cancelled';
  r.cancellation_outcome = { at: now, inside_window: o.inside_window, charge_cents: o.charge_cents, refund_cents: o.refund_cents, points_returned: o.points_returned, note: o.note };
  r.settlement = { charged_cents: o.charge_cents, due_at_hotel_cents: 0 };
  r.earning = { points_earned: 0, posted: false };
  for (const f of r.flags) if (f.kind === 'property_closed') f.resolved = 'cancelled';
  r.history.push({ at: now, action: 'cancelled', note: o.note });
  if (o.points_returned) ledger(d, now, 'returned', o.points_returned, r.reservation_id, `Points returned on cancellation of ${r.confirmation_code}.`);
  return { reservation: copy(r), outcome: o };
}

// The outcome of a modification now. Shared by modify_preview and modify.
function modifyOutcome(d, r, now, a) {
  upcoming(r);
  const closed = r.flags.find(f => f.kind === 'property_closed' && !f.resolved);
  const moving = a.property_id && a.property_id !== r.property_id;
  if (moving && !closed) fail('not_modifiable', 'A reservation moves to another property only when its property was closed by an event; book a new reservation instead.');
  if (!moving && r.prepaid) fail('not_modifiable', 'Prepaid rate: no changes (as recorded for this rate type). Cancel terms apply.');
  if (!moving && r.cancellation_policy.deadline && wall(now) > r.cancellation_policy.deadline) fail('modification_window_passed', `The change deadline (${r.cancellation_policy.deadline} hotel time) has passed.`);
  const want = { property_id: a.property_id || r.property_id, check_in: a.check_in || r.check_in, nights: a.nights || r.nights, rate_plan: a.rate_plan, room: a.room, option_id: a.option_id };
  if (!want.rate_plan && !want.option_id && r.payment === 'cash') { want.rate_plan = r.rate_plan; if (!want.room) want.room = r.room; }
  if (moving) {
    if (D.property(want.property_id)?.cities.indexOf(r.city_id) < 0) fail('not_modifiable', `The new property must be in the same city (${r.city_id}).`);
    if (want.check_in !== r.check_in || want.nights !== r.nights) fail('not_modifiable', 'A move after a closure keeps the booked dates.');
  }
  let q;
  try { q = quoteFor(d, now, { ...want, city: r.city_id }, r.payment); }
  catch (e) { if (e.code === 'rate_not_offered' && r.payment === 'cash' && !a.rate_plan && !a.option_id) q = quoteFor(d, now, { ...want, rate_plan: undefined, room: undefined, city: r.city_id }, r.payment); else throw e; }
  const next = fromQuote(q);
  let cashDiff = next.totals.total_cash_cents - r.totals.total_cash_cents, pointsDiff = next.totals.total_points - r.totals.total_points;
  if (moving) { next.totals = copy(r.totals); next.nightly = r.nightly.map((n, i) => ({ ...n, date: q.nightly[i].date })); cashDiff = 0; pointsDiff = 0; next.settlement = copy(r.settlement); }
  if (pointsDiff > d.member.points_balance) fail('insufficient_points', `The change needs ${pointsDiff.toLocaleString('en-US')} more points; the balance is ${d.member.points_balance.toLocaleString('en-US')}.`);
  if (!moving && !next.prepaid) next.settlement = { charged_cents: 0, due_at_hotel_cents: next.totals.total_cash_cents };
  return { reservation_id: r.reservation_id, confirmation_code: r.confirmation_code, at: now,
    current: { property_id: r.property_id, check_in: r.check_in, nights: r.nights, room: r.room, rate_plan: r.rate_plan, total_cash_cents: r.totals.total_cash_cents, total_points: r.totals.total_points },
    proposed: { property_id: next.property_id, check_in: next.check_in, nights: next.nights, room: next.room, rate_plan: next.rate_plan, total_cash_cents: next.totals.total_cash_cents, total_points: next.totals.total_points, prepaid: next.prepaid, cancellation: next.cancellation_policy },
    difference: { cash_cents: cashDiff, points: pointsDiff },
    note: moving ? `Moved to another hotel after the closure, at the booked total (environment rule).` : `${cashDiff > 0 ? `$${(cashDiff / 100).toFixed(2)} more` : cashDiff < 0 ? `$${(-cashDiff / 100).toFixed(2)} less` : 'No cash difference'}${r.payment === 'cash' ? ', due at the hotel' : ''}; ${pointsDiff > 0 ? `${pointsDiff.toLocaleString('en-US')} more points deducted` : pointsDiff < 0 ? `${(-pointsDiff).toLocaleString('en-US')} points returned` : 'no points difference'}. Taxes excluded.`,
    next, closedFlag: closed || null };
}
function modify(d, now, a) {
  const r = byId(d, a.reservation_id);
  const o = modifyOutcome(d, r, now, a);
  const { next } = o;
  const same = ['property_id', 'check_in', 'nights', 'room', 'rate_plan'].every(k => next[k] === r[k]) && next.totals.total_cash_cents === r.totals.total_cash_cents;
  if (same) fail('no_change', 'The requested change is the same as the current reservation.');
  for (const k of ['property_id', 'property_name', 'check_in', 'check_out', 'nights', 'room', 'rate_plan', 'prepaid', 'nightly', 'totals', 'cancellation_policy', 'earning', 'settlement']) r[k] = next[k];
  if (o.closedFlag) o.closedFlag.resolved = 'moved';
  r.provenance.derived_from = [...new Set([...r.provenance.derived_from, ...o.next.nightly.map(n => `${r.city_id}|${n.date}|${r.property_id}`).filter(id => D.load().byId.has(id))])];
  r.history.push({ at: now, action: 'modified', note: o.note });
  if (o.difference.points) ledger(d, now, 'adjusted', -o.difference.points, r.reservation_id, `Points ${o.difference.points > 0 ? 'deducted' : 'returned'} on modification of ${r.confirmation_code}.`);
  const { next: _n, closedFlag: _c, ...outcome } = o;
  return { reservation: copy(r), outcome };
}

module.exports = {
  settle,
  create,
  cancelPreview: (d, now, a) => { const { ...o } = cancelOutcome(d, byId(d, a.reservation_id), now); return { preview: o }; },
  cancel,
  modifyPreview: (d, now, a) => { const { next, closedFlag, ...o } = modifyOutcome(d, byId(d, a.reservation_id), now, a); return { preview: o }; },
  modify
};
