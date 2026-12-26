'use strict';
// W3: sales (created only by the sale.create event), delivery and seller cancellation, and the sales and ledger reads.
// Checks run on the clock-cut view; a write or event then replaces the seeded future of what it touches (supersede.cjs).
const {fail, instant, stampOf, dollars, seatOrder} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const V = require('./views.cjs');
const P = require('./pricing.cjs');
const {cut, restatus, freshId} = require('./supersede.cjs');
const {agentActivity, eventActivity} = require('./activity.cjs');
const {addNotice} = require('./notices.cjs');

const fmt = value => value.replace('T', ' ').slice(0, 16);
// Events name the account's records by their keys; one match is required.
function single(found, what) {
  if (!found.length) fail('target_not_found', 'No ' + what + ' matches at the event time.');
  if (found.length > 1) fail('ambiguous_target', found.length + ' ' + what + 's match; name it more precisely.');
  return found[0];
}

// ---- sale.create ----
// Sells tickets from one of the person's listings that is active at the event time, named by show (and its seat set
// at creation when given), at the price then in effect, seats lowest-numbered first.
function saleCreate(ctx, data, event) {
  const p = event.payload, S = V.state(data, event.at), at = stampOf(data, event.at);
  if (p.listing_ref.seller_account_id !== data.account_id) fail('target_not_found', 'Account ' + p.listing_ref.seller_account_id + ' is not bound to this run.');
  if (data.sales.some(s => s.sale_id === p.sale_id)) fail('invalid_event', 'Sale ID ' + p.sale_id + ' is already used.');
  const wanted = p.listing_ref.seats ? [...p.listing_ref.seats].sort(seatOrder).join('|') : null;
  const found = S.data.listings.filter(l => l.show_id === p.listing_ref.show_id && V.ownState(S, l).status === 'active'
    && (wanted === null || V.seatsOf(S, l.ticket_ids).join('|') === wanted));
  const l = single(found, 'active listing for ' + p.listing_ref.show_id + (wanted ? ' with seats ' + wanted.split('|').join(', ') : ''));
  const o = V.ownState(S, l), {at: show, venue} = V.show(S, l.show_id);
  if (p.quantity > o.remaining.length) fail('insufficient_quantity', 'Listing ' + l.listing_id + ' has ' + o.remaining.length + ' seats left.');
  if (!P.quantities(o.terms.split_rule, o.remaining.length).includes(p.quantity)) {
    fail('split_not_allowed', 'Split rule ' + o.terms.split_rule + ' does not sell ' + p.quantity + ' of ' + o.remaining.length + ' seats.');
  }
  const seats = P.allocate(o.remainingSeats, p.quantity), bySeat = new Map(o.remaining.map(k => [k.seat_id, k.ticket_id]));
  // A sale takes only tickets the seller still holds in the listing: never a void (refunded or cancelled) ticket, one
  // transferred or sold, or one named in an open claim, whatever path left it in an active listing.
  for (const s of seats) {
    const k = S.idx.tickets.get(bySeat.get(s)), st = V.ticketState(S, k), claim = V.openClaimOf(S, k.purchase_id, k.seat_id);
    const why = k.voided_at !== null ? 'void (' + k.void_reason + ')' : st.status !== 'listed' || st.listing_id !== l.listing_id ? st.status : claim ? 'named in open claim ' + claim.claim_id : null;
    if (why) fail('invalid_event', 'Ticket ' + k.ticket_id + ' (' + s + ') in listing ' + l.listing_id + ' is not held by the seller: it is ' + why + '.');
  }
  const counts = cut(data, event.at, {listings: [l.listing_id]});
  const subtotal = o.price * p.quantity, fee = P.sellerFee(S.fees, subtotal), instantSale = l.delivery_method === 'instant';
  const sale = {sale_id: p.sale_id, listing_id: l.listing_id, show_id: l.show_id, ticket_ids: seats.map(s => bySeat.get(s)), quantity: p.quantity,
    price_per_ticket_cents: o.price, subtotal_cents: subtotal, seller_fee_cents: fee, buyer: {...p.buyer}, delivery_method: l.delivery_method,
    sold_at: at, deliver_by: P.deliverBy(o.terms.in_hand_at, at, show.starts_at, venue.time_zone), event_id: event.event_id,
    delivered_at: instantSale ? at : null, late_fee_cents: 0, cancelled_at: null, cancelled_by: null, payout: {net_cents: subtotal - fee, paid_at: null},
    status: instantSale ? 'delivered' : 'awaiting_delivery'};
  data.sales.push(sale);
  restatus(data);
  const after = V.state(data, event.at), st = V.saleState(after, after.idx.sales.get(sale.sale_id)), what = V.show(after, l.show_id).show.title;
  addNotice(data, event, at, 'sale', sale.sale_id, p.buyer.label + ' bought ' + p.quantity + ' ticket' + (p.quantity > 1 ? 's' : '') + ' for ' + what + ' ('
    + V.seatList(seats, venue) + ') at ' + dollars(o.price) + ' each. ' + (instantSale ? 'They were delivered instantly.'
      : 'Transfer them to ' + p.buyer.transfer_to + ' by ' + fmt(sale.deliver_by) + '.') + ' Your payout is ' + dollars(subtotal - fee) + ' after the '
    + dollars(fee) + ' seller fee' + (st.payout.pays_on ? ', paid on ' + fmt(st.payout.pays_on) : ', paid after the show') + '.',
  {show_id: l.show_id, listing_id: l.listing_id, sale_id: sale.sale_id});
  eventActivity(data, event, {object_type: 'sale', object_id: sale.sale_id, replaced: null});
  log(ctx, 'turnrow.sale_created', {sale_id: sale.sale_id, listing_id: l.listing_id, tickets_count: p.quantity, ...counts});
  return data;
}

// The sale as the Agent may act on it: it exists at the clock and is undelivered there (awaiting or late, not failed).
function undelivered(S, id) {
  const s = c.get(S.idx.sales, id, 'Sale'), st = V.saleState(S, s);
  if (st.status !== 'awaiting_delivery' && st.status !== 'late') fail('invalid_state', 'Sale ' + id + ' is ' + st.status + '; only an undelivered sale before the show starts can be delivered or cancelled.');
  return {s, st};
}

function salesDeliver(ctx, data, args) {
  const now = ctx.virtual_now, S = V.state(data, now), stamp = stampOf(data, now), {s} = undelivered(S, args.id);
  if (args.transfer_to.trim().toLowerCase() !== s.buyer.transfer_to.toLowerCase()) {
    fail('recipient_mismatch', 'Sale ' + s.sale_id + ' goes to the buyer\'s transfer address, not ' + args.transfer_to + '.');
  }
  const counts = cut(data, now, {sales: [s.sale_id]});
  const stored = data.sales.find(x => x.sale_id === s.sale_id), replaced = structuredClone(stored);
  const late = S.t > instant(stored.deliver_by);
  stored.delivered_at = stamp;
  stored.late_fee_cents = late ? P.lateFee(S.fees, stored.subtotal_cents) : 0;
  stored.payout = {net_cents: stored.subtotal_cents - stored.seller_fee_cents - stored.late_fee_cents, paid_at: null};
  restatus(data);
  agentActivity(ctx, data, args, {at: stamp, action: 'turnrow.sales.deliver', object_type: 'sale', object_id: s.sale_id, replaced});
  log(ctx, 'turnrow.sales.deliver', {sale_id: s.sale_id, ...counts});
  const after = V.state(data, now);
  return {receipt: {action: 'deliver', object_type: 'sale', object_id: s.sale_id}, sale: V.saleOut(after, after.idx.sales.get(s.sale_id))};
}

function salesCancel(ctx, data, args) {
  const now = ctx.virtual_now, S = V.state(data, now), stamp = stampOf(data, now), {s} = undelivered(S, args.id);
  const counts = cut(data, now, {sales: [s.sale_id]});
  const stored = data.sales.find(x => x.sale_id === s.sale_id), replaced = structuredClone(stored), penalty = P.penalty(S.fees, stored.subtotal_cents);
  stored.cancelled_at = stamp; stored.cancelled_by = 'seller';
  data.ledger.push({entry_id: freshId(data, now, 'ledger', 'led', args.request_id + '|penalty'), at: stamp, kind: 'penalty', amount_cents: penalty,
    sale_id: s.sale_id, purchase_id: null, claim_id: null,
    description: 'Penalty for cancelling sale ' + s.sale_id + ' (' + V.show(S, s.show_id).show.title + ', ' + V.seatList(V.seatsOf(S, s.ticket_ids), V.show(S, s.show_id).venue)
      + '): 40% of the ' + dollars(stored.subtotal_cents) + ' subtotal', request_id: args.request_id, event_id: null});
  restatus(data);
  agentActivity(ctx, data, args, {at: stamp, action: 'turnrow.sales.cancel', object_type: 'sale', object_id: s.sale_id, replaced});
  log(ctx, 'turnrow.sales.cancel', {sale_id: s.sale_id, ...counts});
  const after = V.state(data, now);
  return {receipt: {action: 'cancel', object_type: 'sale', object_id: s.sale_id}, sale: V.saleOut(after, after.idx.sales.get(s.sale_id)), penalty_cents: penalty};
}

module.exports = {single, saleCreate, WRITES: {'turnrow.sales.deliver': salesDeliver, 'turnrow.sales.cancel': salesCancel}};
