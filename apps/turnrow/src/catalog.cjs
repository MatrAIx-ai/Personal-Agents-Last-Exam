'use strict';
// The clock cut and the state machines. No business mutations here.
//
// A record dated after the clock does not exist yet, and state a record gains later (a price edit, a delisting, a
// sale, a delivery, a payout, a refund, a decision, a trigger, a show change) reads as it was at the clock: visible()
// rewinds every record to the clock, and the stored statuses are recomputed from what is left. Time passing writes
// nothing; the clock-derived states (expired, closure at the cutoff, late, failed, paid, the windows) are applied when
// a record is read (views.cjs) or checked.
const {fail, instant, zonedTime, HOUR} = require('./domain-utils.cjs');

const byId = (list, key) => new Map(list.map(x => [x[key], x]));
const asOf = (value, t) => value !== null && instant(value) <= t;
const keep = (value, t) => asOf(value, t) ? value : null;

// ---- Rewinding one record to the instant t (ms); null when it does not exist yet ----
const rewind = {
  show: (s, t) => asOf(s.announced_at, t) ? {...s, changes: s.changes.filter(c => asOf(c.at, t))} : null,
  market: (m, t) => asOf(m.created_at, t) ? {...m, price_history: m.price_history.filter(p => asOf(p.at, t)),
    removed_at: keep(m.removed_at, t), removed_event_id: asOf(m.removed_at, t) ? m.removed_event_id : null} : null,
  ticket: (k, t) => asOf(k.imported_at, t) ? {...k, voided_at: keep(k.voided_at, t), void_reason: asOf(k.voided_at, t) ? k.void_reason : null} : null,
  listing: (l, t) => asOf(l.created_at, t) ? {...l, price_history: l.price_history.filter(p => asOf(p.at, t)), delisted_at: keep(l.delisted_at, t)} : null,
  sale: (s, t) => {
    if (!asOf(s.sold_at, t)) return null;
    const delivered = asOf(s.delivered_at, t), cancelled = asOf(s.cancelled_at, t), late = delivered ? s.late_fee_cents : 0;
    return {...s, delivered_at: delivered ? s.delivered_at : null, late_fee_cents: late, cancelled_at: cancelled ? s.cancelled_at : null,
      cancelled_by: cancelled ? s.cancelled_by : null,
      payout: {net_cents: s.subtotal_cents - s.seller_fee_cents - late, paid_at: keep(s.payout.paid_at, t)}};
  },
  purchase: (p, t) => {
    if (!asOf(p.purchased_at, t)) return null;
    const delivered = asOf(p.delivered_at, t);
    return {...p, delivered_at: delivered ? p.delivered_at : null, delivery_event_id: delivered ? p.delivery_event_id : null,
      voided_seat_ids: delivered ? p.voided_seat_ids : [], refunds: p.refunds.filter(r => asOf(r.at, t)), replaced_at: keep(p.replaced_at, t)};
  },
  claim: (c, t) => {
    if (!asOf(c.filed_at, t)) return null;
    const decided = asOf(c.decided_at, t);
    return {...c, decided_at: decided ? c.decided_at : null, decision: decided ? c.decision : null, decision_note: decided ? c.decision_note : null,
      replacement_seat_ids: decided ? c.replacement_seat_ids : [], refund_cents: decided ? c.refund_cents : 0,
      decision_event_id: decided ? c.decision_event_id : null, withdrawn_at: keep(c.withdrawn_at, t), closed_at: keep(c.closed_at, t)};
  },
  alert: (a, t) => {
    if (!asOf(a.created_at, t)) return null;
    const triggered = asOf(a.triggered_at, t);
    return {...a, terms_history: a.terms_history.filter(h => asOf(h.at, t)), triggered_at: triggered ? a.triggered_at : null,
      triggered_listing_id: triggered ? a.triggered_listing_id : null, trigger_event_id: triggered ? a.trigger_event_id : null,
      deleted_at: keep(a.deleted_at, t), closed_at: keep(a.closed_at, t)};
  },
};
const cut = (list, fn, t) => list.map(x => fn(x, t)).filter(Boolean);

// ---- Show timeline: the announced times, then each change in order ----
function timeline(show) {
  let status = 'scheduled', starts = show.starts_at, ends = show.ends_at, changedAt = null;
  for (const c of show.changes) {
    changedAt = c.at;
    if (c.change === 'cancelled') status = 'cancelled';
    else if (c.change === 'postponed') {status = 'postponed'; starts = null; ends = null;}
    else {status = 'rescheduled'; starts = c.new_starts_at; ends = c.new_ends_at;}
  }
  const cancel = show.changes.find(c => c.change === 'cancelled');
  return {status, starts_at: starts, ends_at: ends, changed_at: changedAt, cancelled_at: cancel ? cancel.at : null};
}
// The show at the clock (pass a rewound show): listing_open, started and ended are derived from now.
function showState(show, venue, now) {
  const tl = timeline(show), t = instant(now), tz = venue.time_zone;
  const live = tl.status === 'scheduled' || tl.status === 'rescheduled';
  const cutoff = live ? zonedTime(instant(tl.starts_at) - show.rules.listing_cutoff_hours * HOUR, tz) : null;
  const lastReschedule = [...show.changes].reverse().find(c => c.change === 'rescheduled') ?? null;
  const refundUntil = tl.status === 'rescheduled' && show.rules.reschedule_refund_days > 0
    ? zonedTime(instant(lastReschedule.at) + show.rules.reschedule_refund_days * 24 * HOUR, tz) : null;
  return {
    ...tl, cutoff_at: cutoff, listing_open: live && t < instant(cutoff),
    started: tl.status !== 'cancelled' && tl.starts_at !== null && t >= instant(tl.starts_at),
    ended: tl.status !== 'cancelled' && tl.ends_at !== null && t >= instant(tl.ends_at),
    reschedule_refund_until: refundUntil, rescheduled_at: refundUntil === null ? null : lastReschedule.at,
  };
}

// ---- History statuses (no clock): what the stored records say happened ----
// A listing ends at the first of: its delisting, the sale that takes its last seat, the show's cancellation. Until
// then it is paused while the show is postponed, and active otherwise.
function listingStatus(listing, sales, show) {
  const ends = [];
  if (listing.delisted_at !== null) ends.push([instant(listing.delisted_at), 0, 'delisted']);
  const sold = new Set();
  for (const s of [...sales].sort((a, b) => instant(a.sold_at) - instant(b.sold_at))) {
    s.ticket_ids.forEach(id => sold.add(id));
    if (listing.ticket_ids.every(id => sold.has(id))) {ends.push([instant(s.sold_at), 1, 'sold']); break;}
  }
  const cancelled = timeline(show).cancelled_at;
  if (cancelled !== null) ends.push([instant(cancelled), 2, 'closed']);
  if (ends.length) return ends.sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][2];
  return timeline(show).status === 'postponed' ? 'paused' : 'active';
}
function saleStatus(sale) {
  if (sale.cancelled_at !== null) return sale.cancelled_by === 'seller' ? 'cancelled_by_seller' : 'cancelled_show';
  if (sale.delivered_at !== null) return instant(sale.delivered_at) > instant(sale.deliver_by) ? 'delivered_late' : 'delivered';
  return 'awaiting_delivery';
}
const refundedSeats = purchase => new Set(purchase.refunds.flatMap(r => r.seat_ids));
// The seats of a purchase replaced under its claims decided as a replacement (claims: the account's claims).
const replacedSeats = (purchase, claims) => new Set(claims.filter(cl => cl.purchase_id === purchase.purchase_id && cl.decided_at !== null
  && cl.decision === 'replacement').flatMap(cl => cl.seat_ids));
// Every seat refunded (by claims, a reschedule refund or the show's cancellation) reads refunded, even after a
// replacement; every seat refunded or replaced reads replaced. A purchase with a seat neither refunded nor replaced
// reads delivered or awaiting_delivery, so that seat can still be delivered and claimed.
function purchaseStatus(purchase, claims) {
  const refunded = refundedSeats(purchase), replaced = replacedSeats(purchase, claims);
  if (purchase.seat_ids.every(id => refunded.has(id))) return 'refunded';
  if (purchase.seat_ids.every(id => refunded.has(id) || replaced.has(id))) return 'replaced';
  return purchase.delivered_at !== null ? 'delivered' : 'awaiting_delivery';
}
const DECIDED = {refund: 'refunded', replacement: 'replaced', denied: 'denied'};
function claimStatus(claim) {
  if (claim.withdrawn_at !== null) return 'withdrawn';
  if (claim.decided_at !== null) return DECIDED[claim.decision];
  if (claim.closed_at !== null) return 'closed';
  return 'open';
}
function alertStatus(alert) {
  if (alert.deleted_at !== null) return 'deleted';
  if (alert.triggered_at !== null) return 'triggered';
  if (alert.closed_at !== null) return 'closed';
  return 'active';
}

// ---- What exists at the clock ----
function visible(data, now) {
  const t = instant(now);
  const shows = cut(data.shows, rewind.show, t), sales = cut(data.sales, rewind.sale, t);
  const showMap = byId(shows, 'show_id');
  const listings = cut(data.listings, rewind.listing, t).map(l => ({...l, status: listingStatus(l, sales.filter(s => s.listing_id === l.listing_id),
    showMap.get(l.show_id))}));
  const claims = cut(data.claims, rewind.claim, t);
  return {
    ...data, shows, sales: sales.map(s => ({...s, status: saleStatus(s)})), listings,
    market_listings: cut(data.market_listings, rewind.market, t),
    wallet: cut(data.wallet, rewind.ticket, t),
    purchases: cut(data.purchases, rewind.purchase, t).map(p => ({...p, status: purchaseStatus(p, claims)})),
    claims: claims.map(c => ({...c, status: claimStatus(c)})),
    alerts: cut(data.alerts, rewind.alert, t).map(a => ({...a, status: alertStatus(a)})),
    ledger: data.ledger.filter(e => asOf(e.at, t)),
    notices: data.notices.filter(n => asOf(n.created_at, t)),
    activity: data.activity.filter(a => asOf(a.at, t)),
  };
}

function index(data) {
  return {
    venues: byId(data.venues, 'venue_id'), shows: byId(data.shows, 'show_id'), market: byId(data.market_listings, 'listing_id'),
    tickets: byId(data.wallet, 'ticket_id'), listings: byId(data.listings, 'listing_id'), sales: byId(data.sales, 'sale_id'),
    purchases: byId(data.purchases, 'purchase_id'), claims: byId(data.claims, 'claim_id'), alerts: byId(data.alerts, 'alert_id'),
    ledger: byId(data.ledger, 'entry_id'), notices: byId(data.notices, 'notice_id'),
  };
}
function get(map, id, label) {
  const found = map.get(id);
  if (!found) fail('not_found', label + ' ' + id + ' does not exist in Turnrow.');
  return found;
}

module.exports = {rewind, timeline, showState, listingStatus, saleStatus, purchaseStatus, claimStatus, alertStatus, refundedSeats, replacedSeats, visible, index, get,
  asOf: (value, now) => asOf(value, instant(now))};
