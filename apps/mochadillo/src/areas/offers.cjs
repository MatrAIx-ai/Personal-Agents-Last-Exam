'use strict';
// Area: offers (DESIGN.md sections 4.5, 5 and 6). The effective state (available, activated, used_up, expired) is derived
// from the clock; activation is free, stays, and is allowed before an offer starts. Checkout uses engines/offers.cjs.
const c = require('../common.cjs');
const engine = require('../engines/offers.cjs');
const {wall} = require('../engines/hours.cjs');

const VALUE = {amount_off:'amount_cents', percent_off:'percent', fixed_price:'price_cents', bonus_points:'points'};
const desc = (a, b) => (a < b ? 1 : a > b ? -1 : 0);
const named = o => 'Offer "' + o.title + '" (' + o.offer_id + ')';
const when = at => c.clock(at) + ' on ' + c.longDate(at);
const copy = list => (Array.isArray(list) ? list.slice() : null);

// Items, categories and sizes, then stores and the time of day the order is placed.
function conditionsText(data, o) {
  const parts = [], base = engine.conditionText(data, o);
  if (base) parts.push(base);
  if (o.store_ids && o.store_ids.length) parts.push('at ' + o.store_ids.map(id => (c.find(data.stores, 'store_id', id) || {name:id}).name).join(' or '));
  if (o.hours) parts.push('orders placed from ' + wall(o.hours.from) + ' to ' + wall(o.hours.to));
  return parts.join('; ');
}
function offerView(data, o, now) {
  return {offer_id:o.offer_id, title:o.title, description:o.description, kind:o.kind, amount_cents:o.amount_cents, percent:o.percent, price_cents:o.price_cents,
    points:o.points, offer_state:engine.offerState(o, now), activated_at:o.activated_at, starts_at:o.starts_at, expires_at:o.expires_at, issued_at:o.issued_at,
    max_uses:o.max_uses, per_day_limit:o.per_day_limit, uses_today:engine.usesOn(o, c.localDate(now)), uses_left:engine.usesLeft(o),
    conditions:{item_ids:copy(o.item_ids), categories:copy(o.categories), sizes:copy(o.sizes), store_ids:copy(o.store_ids),
      hours:o.hours && {from:o.hours.from, to:o.hours.to}, text:conditionsText(data, o)}};
}

// Newest issued first.
function list(ctx, data, args) {
  const now = c.now(ctx);
  const rows = data.offers.map(o => offerView(data, o, now)).filter(v => !args.offer_state || v.offer_state === args.offer_state);
  rows.sort((a, b) => c.parse(b.issued_at) - c.parse(a.issued_at) || desc(a.offer_id, b.offer_id));
  return {offers:rows};
}

// Check order: not_found, already_activated, offer_used_up, offer_expired.
function activate(ctx, data, args, actedBy) {
  const o = c.offer(data, args.id), now = c.now(ctx);
  if (o.activated_at !== null) c.fail('already_activated', named(o) + ' was already activated at ' + when(o.activated_at) + '.');
  if (o.uses.length >= o.max_uses) c.fail('offer_used_up', named(o) + ' was used ' + o.uses.length + ' of ' + o.max_uses + ' times.');
  if (now >= c.parse(o.expires_at)) c.fail('offer_expired', named(o) + ' expired at ' + when(o.expires_at) + '.');
  o.activated_at = c.nowIso(ctx);
  c.record(o, o.activated_at, 'activated', actedBy);
  return {offer:offerView(data, o, now)};
}

// A new offer, available until activated. The offer_issued notice is built later by the publisher from offers.list.
function issued(ctx, data, p, actedBy) {
  const prior = c.find(data.offers, 'offer_id', p.offer_id);
  if (prior) c.fail('duplicate_offer', 'Offer ' + p.offer_id + ' was already issued at ' + when(prior.issued_at) + '.');
  const at = c.nowIso(ctx), starts = p.starts_at === undefined ? at : c.stamp(p.starts_at), expires = c.stamp(p.expires_at);
  if (c.parse(expires) <= c.parse(starts)) c.fail('invalid_window', 'Offer ' + p.offer_id + ' expires at ' + when(expires) + ', not after its start at ' + when(starts) + '.');
  if (c.parse(expires) <= c.parse(at)) c.fail('invalid_window', 'Offer ' + p.offer_id + ' expires at ' + when(expires) + ', not after it is issued at ' + when(at) + '.');
  for (const id of p.item_ids || []) c.item(data, id);
  for (const id of p.store_ids || []) c.store(data, id);
  const offer = {offer_id:p.offer_id, kind:p.kind, amount_cents:null, percent:null, price_cents:null, points:null,
    item_ids:copy(p.item_ids), categories:copy(p.categories), sizes:copy(p.sizes), store_ids:copy(p.store_ids), hours:p.hours ? {from:p.hours.from, to:p.hours.to} : null,
    starts_at:starts, expires_at:expires, max_uses:p.max_uses === undefined ? 1 : p.max_uses, per_day_limit:p.per_day_limit === undefined ? null : p.per_day_limit,
    title:'', description:p.description === undefined ? '' : p.description, issued_at:at, activated_at:null, uses:[], history:[]};
  offer[VALUE[p.kind]] = p[VALUE[p.kind]];
  offer.title = p.title === undefined ? engine.defaultTitle(data, offer).slice(0, 120) : p.title;
  c.record(offer, at, 'issued', actedBy);
  data.offers.push(offer);
  c.raiseMark(data, p.offer_id);
}

module.exports = {tools:{'offers.list':list, 'offers.activate':activate}, events:{'offer.issued':issued}, views:{offerView}};
