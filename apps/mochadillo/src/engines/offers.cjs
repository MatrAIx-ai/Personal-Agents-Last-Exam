'use strict';
// Offers: effective state, use checks, discounts and use removal (DESIGN.md section 4.5).
const zone = require('../zone.cjs');
const {fail} = require('../errors.cjs');
const {percentOf, usd} = require('../money.cjs');

const ms = value => zone.parse(value);
const named = offer => '"' + offer.title + '" (' + offer.offer_id + ')';
const when = value => zone.clock(value) + ' on ' + zone.longDate(value);
const has = list => Array.isArray(list) && list.length > 0;

// available (not activated) -> activated -> used_up (uses >= max_uses) or expired (now >= expires_at, not used up).
function offerState(offer, now) {
  if (offer.uses.length >= offer.max_uses) return 'used_up';
  if (ms(now) >= ms(offer.expires_at)) return 'expired';
  return offer.activated_at ? 'activated' : 'available';
}
const usesOn = (offer, date) => offer.uses.filter(u => zone.localDate(u.at) === date).length;
const usesLeft = offer => Math.max(0, offer.max_uses - offer.uses.length);

function lineMatches(data, offer, line) {
  if (has(offer.item_ids) && !offer.item_ids.includes(line.item_id)) return false;
  if (has(offer.sizes) && !offer.sizes.includes(line.size)) return false;
  if (has(offer.categories)) {
    const it = data.menu.items.find(i => i.item_id === line.item_id);
    if (!it || !offer.categories.includes(it.category)) return false;
  }
  return true;
}
function conditionText(data, offer) {
  const parts = [];
  if (has(offer.item_ids)) parts.push(offer.item_ids.map(id => (data.menu.items.find(i => i.item_id === id) || {name:id}).name).join(' or '));
  if (has(offer.categories)) parts.push('category ' + offer.categories.join(' or '));
  if (has(offer.sizes)) parts.push('size ' + offer.sizes.join(' or '));
  return parts.join(', ');
}
// amount_off -> min(amount, line price); percent_off -> percent of the line price; fixed_price -> one unit at the fixed
// price, max(0, unit_cents - price_cents); bonus_points -> no line discount.
function discountCents(offer, line) {
  if (offer.kind === 'amount_off') return Math.min(offer.amount_cents, line.price_cents);
  if (offer.kind === 'percent_off') return percentOf(line.price_cents, offer.percent);
  if (offer.kind === 'fixed_price') return Math.max(0, line.unit_cents - offer.price_cents);
  return 0;
}

// Use checks in DESIGN order. `lines` are the priced lines ({line_id, item_id, size, unit_cents, price_cents}); without
// a line_id the first qualifying line not in `taken` (lines named by rewards, credits or the birthday reward) is used.
// Returns {offer_id, line_id, cents, bonus}, or null when no offer is requested.
function checkUse(data, {offers = [], lines = [], store_id = null, taken = []}, now) {
  if (offers.length === 0) return null;
  if (offers.length > 1) fail('one_offer_per_order', 'Only one offer applies per order; got ' + offers.length + ' (' + offers.map(o => o.offer_id).join(', ') + ').');
  const req = offers[0], offer = data.offers.find(o => o.offer_id === req.offer_id), t = ms(now);
  if (!offer) fail('not_found', 'There is no offer ' + req.offer_id + '.');
  if (!offer.activated_at) fail('offer_not_activated', 'Offer ' + named(offer) + ' is not activated; activate it in Rewards before checkout.');
  if (t < ms(offer.starts_at)) fail('offer_not_started', 'Offer ' + named(offer) + ' starts at ' + when(offer.starts_at) + '.');
  if (offer.uses.length >= offer.max_uses) fail('offer_used_up', 'Offer ' + named(offer) + ' was used ' + offer.uses.length + ' of ' + offer.max_uses + ' times.');
  if (t >= ms(offer.expires_at)) fail('offer_expired', 'Offer ' + named(offer) + ' expired at ' + when(offer.expires_at) + '.');
  const today = zone.localDate(t);
  if (offer.per_day_limit !== null && offer.per_day_limit !== undefined && usesOn(offer, today) >= offer.per_day_limit) {
    fail('daily_limit_reached', 'Offer ' + named(offer) + ' can be used ' + offer.per_day_limit + ' time' + (offer.per_day_limit === 1 ? '' : 's') +
      ' per day and was already used ' + usesOn(offer, today) + ' on ' + zone.longDate(t) + '.');
  }
  const notApplicable = why => fail('offer_not_applicable', 'Offer ' + named(offer) + ' ' + why);
  if (has(offer.store_ids) && !offer.store_ids.includes(store_id)) {
    notApplicable('applies only at ' + offer.store_ids.map(id => (data.stores.find(s => s.store_id === id) || {name:id}).name).join(', ') + '.');
  }
  if (offer.hours) {
    const local = zone.localTime(t);
    if (!(offer.hours.from <= local && local < offer.hours.to)) notApplicable('applies from ' + offer.hours.from + ' to ' + offer.hours.to + '; the order is placed at ' + zone.clock(t) + '.');
  }
  const lineConditions = has(offer.item_ids) || has(offer.sizes) || has(offer.categories);
  let line = null;
  if (req.line_id) {
    line = lines.find(l => l.line_id === req.line_id);
    if (!line) fail('not_found', 'Line ' + req.line_id + ' is not in this order.');
    if (!lineMatches(data, offer, line)) notApplicable('applies to ' + conditionText(data, offer) + '; line ' + req.line_id + ' does not qualify.');
  } else if (offer.kind !== 'bonus_points' || lineConditions) {
    line = lines.find(l => !taken.includes(l.line_id) && lineMatches(data, offer, l)) || null;
    if (!line) notApplicable('applies to ' + (conditionText(data, offer) || 'a line without another discount') + '; no line in this order qualifies.');
  }
  if (offer.kind === 'bonus_points') return {offer_id:offer.offer_id, line_id:null, cents:0, bonus:offer.points};
  return {offer_id:offer.offer_id, line_id:line.line_id, cents:discountCents(offer, line), bonus:0};
}

// Appended at placement.
function appendUse(data, {offer_id, order_id}, now) {
  const offer = data.offers.find(o => o.offer_id === offer_id);
  if (!offer) fail('not_found', 'There is no offer ' + offer_id + '.');
  const use = {order_id, at:zone.iso(ms(now))};
  offer.uses.push(use);
  return use;
}
// Section 4.5: does this change to a placed order remove its offer use? change.kind is
// 'cancel_order' (customer cancel, whole-order store cancellation, closure, check-in expiry),
// 'store_lines' ({open_lines}: lines still open after a store cancellation of named lines),
// 'remove_units' ({line_id, remaining_qty}: orders.change; units without the discount go first, so a line's discount
// leaves only with its last unit) or 'report_refund' ({line_id}). A bonus_points use (no line) leaves only with the
// whole order.
function useRemoved(order, change) {
  if (!order.offer) return false;
  if (change.kind === 'cancel_order') return true;
  if (change.kind === 'store_lines') return change.open_lines === 0;
  const lineId = order.offer.line_id;
  if (lineId === null) return false;
  if (change.kind === 'remove_units') return change.line_id === lineId && change.remaining_qty === 0;
  if (change.kind === 'report_refund') return change.line_id === lineId;
  return false;
}
// Deletes the order's uses entry and clears order.offer; returns the cleared offer (its bonus is for the caller to
// reverse with points.reverse, after returning redeemed points), or null.
function removeUse(data, order) {
  if (!order.offer) return null;
  const removed = Object.assign({}, order.offer), offer = data.offers.find(o => o.offer_id === removed.offer_id);
  if (offer) {
    const i = offer.uses.findIndex(u => u.order_id === order.order_id);
    if (i >= 0) offer.uses.splice(i, 1);
  }
  order.offer = null;
  return removed;
}
const SIZE_WORDS = {S:'Small', M:'Medium', L:'Large'};
// offer.issued without a title: "Medium Drip Coffee for $1.50".
function defaultTitle(data, offer) {
  const things = has(offer.item_ids) ? offer.item_ids.map(id => (data.menu.items.find(i => i.item_id === id) || {name:id}).name).join(' or ')
    : has(offer.categories) ? offer.categories.join(' or ') : 'any item';
  const what = (has(offer.sizes) ? offer.sizes.map(s => SIZE_WORDS[s] || s).join(' or ') + ' ' : '') + things;
  if (offer.kind === 'fixed_price') return what + ' for ' + usd(offer.price_cents);
  if (offer.kind === 'amount_off') return usd(offer.amount_cents) + ' off ' + what;
  if (offer.kind === 'percent_off') return offer.percent + '% off ' + what;
  return offer.points + ' bonus points on ' + what;
}

module.exports = {offerState, usesOn, usesLeft, lineMatches, conditionText, discountCents, checkUse, appendUse, useRemoved, removeUse, defaultTitle};
