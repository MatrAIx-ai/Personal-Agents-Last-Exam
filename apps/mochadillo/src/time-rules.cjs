'use strict';
// Time rules (DESIGN.md section 4.7). effectiveState applies every transition due by an instant to a deep copy; settle
// stores the same transitions in place before a write or event. Each is dated at the instant it fell due, with
// acted_by {via:'rule', rule} plus the request_id or event_id that stored it (event_id null in effectiveState).
const zone = require('./zone.cjs');
const points = require('./engines/points.cjs');

const RULES = Object.freeze(['kitchen_release', 'points_expiry', 'offer_expiry', 'credit_expiry']);
const ms = value => zone.parse(value);
const stamp = value => zone.iso(zone.parse(value));

// A scheduled order stored placed or accepted is preparing from release_at.
function orderStatus(order, now) {
  const due = order.timing && order.timing.kind === 'scheduled' && (order.status === 'placed' || order.status === 'accepted') &&
    order.release_at !== null && ms(order.release_at) <= ms(now);
  return due ? 'preparing' : order.status;
}
const creditStatus = (credit, now) => (credit.status === 'available' && ms(now) >= ms(credit.expires_at) ? 'expired' : credit.status);
const offerExpiryDue = (offer, now) => ms(now) >= ms(offer.expires_at) && offer.uses.length < offer.max_uses && !offer.history.some(h => h.action === 'expired');

// History stays chronological: a rule entry goes after every entry at or before its instant.
function insertHistory(list, entry) {
  const t = ms(entry.at);
  let i = list.length;
  while (i > 0 && ms(list[i - 1].at) > t) i--;
  list.splice(i, 0, entry);
}

function apply(data, now, trigger) {
  const t = ms(now), applied = [], by = rule => Object.assign({via:'rule', rule}, trigger);
  for (const order of data.orders) {
    if (orderStatus(order, t) === 'preparing' && order.status !== 'preparing') {
      const at = stamp(order.release_at), from = order.status;
      order.status = 'preparing';
      insertHistory(order.history, {at, action:'preparing', acted_by:by('kitchen_release'), detail:{from}});
      applied.push({rule:'kitchen_release', at, ref:order.order_id});
    }
  }
  for (const entry of points.expire(data, t).entries) {
    const [lotId, delta] = entry.lots[0];
    insertHistory(data.history, {at:entry.posted_at, action:'points_expired', acted_by:by('points_expiry'), detail:{lot_id:lotId, points:-delta, entry_id:entry.entry_id}});
    applied.push({rule:'points_expiry', at:entry.posted_at, ref:lotId});
  }
  for (const offer of data.offers) {
    if (offerExpiryDue(offer, t)) {
      const at = stamp(offer.expires_at);
      insertHistory(offer.history, {at, action:'expired', acted_by:by('offer_expiry'), detail:null});
      applied.push({rule:'offer_expiry', at, ref:offer.offer_id});
    }
  }
  for (const credit of data.credits) {
    if (creditStatus(credit, t) === 'expired' && credit.status === 'available') {
      const at = stamp(credit.expires_at);
      credit.status = 'expired';
      insertHistory(data.history, {at, action:'credit_expired', acted_by:by('credit_expiry'), detail:{credit_id:credit.credit_id}});
      applied.push({rule:'credit_expiry', at, ref:credit.credit_id});
    }
  }
  return applied;
}

function effectiveState(data, virtualNow) {
  const copy = structuredClone(data);
  apply(copy, virtualNow, {event_id:null});
  return copy;
}
// trigger: {request_id} for a tool write, {event_id} for an event. Returns the transitions stored.
function settle(ctx, data, trigger) {
  const t = trigger && typeof trigger.request_id === 'string' ? {request_id:trigger.request_id}
    : {event_id:trigger && trigger.event_id !== undefined ? trigger.event_id : null};
  return apply(data, ctx.virtual_now, t);
}

module.exports = {RULES, orderStatus, creditStatus, offerExpiryDue, insertHistory, effectiveState, settle};
