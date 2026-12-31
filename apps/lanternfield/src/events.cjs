'use strict';
// Infra events (env.apply_event). Core validates the envelope and payload schema, deduplicates a repeated
// event_id with the same content, rejects changed content (idempotency_conflict) and refuses a stale event
// (the clock cannot move backwards). The App also rejects an event_id already in its event log and an event
// whose time is not the virtual now. Those are the only rejections.
//
// Matching outcomes are App records, not rejections: Core rolls back a rejected event, which would lose the
// record (plan approval notes, 2026-12-30). So an event that matches nothing (no_match), several records
// (multiple_matches) or a block over a confirmed booking (conflicts_booking) is accepted, changes nothing but
// its event log entry, and stores that outcome with the matching keys and the virtual time. Snapshots include
// the log.
//
//   lanternfield.host.replied            reply added to exactly one thread of the account with that listing's
//                                        host (narrowed by the trip's check_in; null = a thread with no trip)
//   lanternfield.booking.host_cancelled  exactly one confirmed, not started stay booking of the account on that
//                                        listing and check-in: cancelled_by_host, everything paid refunded, the
//                                        nights become a recorded host block
//   lanternfield.calendar.changed        price, block or unblock for listing nights [from, to); bumps the
//                                        listing's calendar version (earlier quotes and previews expire); a block
//                                        over a confirmed booking is conflicts_booking
const D = require('./dataset.cjs');
const C = require('./calendar.cjs');
const { fail, ms, nextId, nightsOf, overlaps, copy } = require('./util.cjs');
const { span } = require('./common.cjs');

const EVENT_TYPES = ['lanternfield.host.replied', 'lanternfield.booking.host_cancelled', 'lanternfield.calendar.changed'];
const OUTCOMES = ['applied', 'no_match', 'multiple_matches', 'conflicts_booking'];

function log(d, e, keys, outcome, matched, note) {
  d.event_log.push({ event_id: e.event_id, operation: e.operation, at: e.at, keys, outcome, matched, note });
  return d;
}
function bump(d, listingId) { d.overlay.calendar_versions[listingId] = (d.overlay.calendar_versions[listingId] || 0) + 1; }

const handlers = {
  'lanternfield.host.replied'(ctx, d, e) {
    const x = e.payload, keys = { thread_id: x.thread_id ?? null, account_id: x.account_id, listing_id: x.listing_id, check_in: x.check_in ?? null };
    if (x.account_id !== d.account_id) return log(d, e, keys, 'no_match', [], `Account ${x.account_id} is not the loaded account.`);
    const tripOf = t => { const b = t.booking_id ? d.bookings.find(y => y.booking_id === t.booking_id) : null; return b ? b.check_in : null; };
    let found = d.threads.filter(t => t.listing_id === x.listing_id && tripOf(t) === keys.check_in);
    if (keys.thread_id) {
      const t = d.threads.find(y => y.thread_id === keys.thread_id);
      if (!t) return log(d, e, keys, 'no_match', [], `No thread ${keys.thread_id}.`);
      if (!found.includes(t)) return log(d, e, keys, 'no_match', [t.thread_id], 'thread_id and the account, listing and check-in keys do not agree.');
      found = [t];
    }
    if (!found.length) return log(d, e, keys, 'no_match', [], 'No thread with that listing\'s host for that trip.');
    if (found.length > 1) return log(d, e, keys, 'multiple_matches', found.map(t => t.thread_id), 'Several threads match; nothing changed.');
    const t = found[0];
    const m = { message_id: nextId(d, 'ms'), from: 'host', body: x.body, sent_at: e.at, event_id: e.event_id };
    t.messages.push(m); t.unread = true;
    return log(d, e, keys, 'applied', [t.thread_id], `Reply ${m.message_id} added to ${t.thread_id}.`);
  },
  'lanternfield.booking.host_cancelled'(ctx, d, e) {
    const x = e.payload, t = ms(e.at), keys = { booking_id: x.booking_id ?? null, account_id: x.account_id, listing_id: x.listing_id, check_in: x.check_in };
    if (x.account_id !== d.account_id) return log(d, e, keys, 'no_match', [], `Account ${x.account_id} is not the loaded account.`);
    let found = d.bookings.filter(b => b.kind === 'stay' && b.status === 'confirmed' && b.listing_id === x.listing_id && b.check_in === x.check_in && t < span(b).start);
    if (keys.booking_id) {
      const b = d.bookings.find(y => y.booking_id === keys.booking_id);
      if (!b || !found.includes(b)) return log(d, e, keys, 'no_match', b ? [b.booking_id] : [], b ? 'The booking does not agree with the keys, is cancelled or has started.' : `No booking ${keys.booking_id}.`);
      found = [b];
    }
    if (!found.length) return log(d, e, keys, 'no_match', [], 'No confirmed, not yet started booking for that listing and check-in.');
    if (found.length > 1) return log(d, e, keys, 'multiple_matches', found.map(b => b.booking_id), 'Several bookings match; nothing changed.');
    const b = found[0], refund = b.paid_cents;
    b.status = 'cancelled_by_host'; b.refunded_cents = refund;
    b.cancellation = { at: e.at, by: 'host', refund_cents: refund, rule: `Cancelled by the host (${x.reason}): everything paid is refunded, service fee included (modeled).`, event_id: e.event_id };
    b.revision++;
    const op = { op_id: nextId(d, 'cop'), event_id: e.event_id, kind: 'block', origin: 'host_cancellation', listing_id: b.listing_id, from: b.check_in, to: b.check_out, nightly_price_cents: null, at: e.at };
    d.overlay.calendar_ops.push(op); bump(d, b.listing_id);
    return log(d, e, keys, 'applied', [b.booking_id], `Booking ${b.booking_id} cancelled by the host; ${refund} cents refunded; nights ${b.check_in} to ${b.check_out} blocked (${op.op_id}).`);
  },
  'lanternfield.calendar.changed'(ctx, d, e) {
    const x = e.payload, keys = { listing_id: x.listing_id, from: x.from, to: x.to, change: x.change };
    if (x.to <= x.from) fail('invalid_event', 'to must be after from.');
    if (x.change === 'price' && x.nightly_price_cents == null) fail('invalid_event', 'A price change needs nightly_price_cents.');
    if (x.change !== 'price' && x.nightly_price_cents != null) fail('invalid_event', 'nightly_price_cents is only for change "price".');
    const l = D.listing(x.listing_id);
    if (!l) return log(d, e, keys, 'no_match', [], `No listing ${x.listing_id}.`);
    if (x.change === 'block') {
      const own = d.bookings.filter(b => b.kind === 'stay' && b.status === 'confirmed' && b.listing_id === l.listing_id && overlaps(b.check_in, b.check_out, x.from, x.to)).map(b => b.booking_id);
      const occ = C.datasetOccupancy(l.listing_id, d.account_id), others = [...new Set(nightsOf(x.from, x.to).map(n => occ.get(n)).filter(Boolean))];
      if (own.length || others.length) return log(d, e, keys, 'conflicts_booking', [...own, ...others], 'The block covers nights of a confirmed booking; nothing changed.');
    }
    const op = { op_id: nextId(d, 'cop'), event_id: e.event_id, kind: x.change, origin: 'event', listing_id: l.listing_id, from: x.from, to: x.to, nightly_price_cents: x.nightly_price_cents ?? null, at: e.at };
    d.overlay.calendar_ops.push(op); bump(d, l.listing_id);
    return log(d, e, keys, 'applied', [op.op_id], `${x.change} for ${l.listing_id} nights ${x.from} to ${x.to}; calendar version ${d.overlay.calendar_versions[l.listing_id]}.`);
  }
};

function applyEvent(ctx, data, event) {
  const h = handlers[event.operation];
  if (!h) fail('not_implemented', `${event.operation} is not an event this App accepts.`);
  if (ms(event.at) !== ms(ctx.virtual_now)) fail('invalid_event', 'Event time must be the virtual now.');
  if (data.event_log.some(x => x.event_id === event.event_id)) fail('duplicate_event', `Event ${event.event_id} was already processed in this run.`);
  return h(ctx, data, copy(event));
}
module.exports = { applyEvent, EVENT_TYPES, OUTCOMES };
