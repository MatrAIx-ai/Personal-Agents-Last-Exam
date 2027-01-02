'use strict';
// W4: buying other fans' seats, the purchase.deliver event, and refunds inside a reschedule refund window.
const {fail, instant, stampOf, dollars, seatParts} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const V = require('./views.cjs');
const {takeDown} = require('./takedown.cjs');
const P = require('./pricing.cjs');
const {cut, restatus, freshId, laterSectionSales} = require('./supersede.cjs');
const {agentActivity, eventActivity} = require('./activity.cjs');
const {addNotice} = require('./notices.cjs');
const {single} = require('./sales.cjs');

const ledgerId = (data, now, key) => freshId(data, now, 'ledger', 'led', key);
// A wallet ticket for a seat Turnrow delivered: from a purchase's delivery, or a claim's replacement.
function addTicket(data, show, p, seat, at, claimId) {
  data.wallet.push({ticket_id: 'tk-' + (claimId ?? p.purchase_id) + '-' + seat, show_id: p.show_id, seat_id: seat, source: 'turnrow_purchase', issuer_label: null,
    face_value_cents: P.faceValue(show, seatParts(seat).section_id), paid_cents: p.price_per_ticket_cents + p.buyer_fee_per_ticket_cents,
    barcode_held: false, imported_at: at, purchase_id: p.purchase_id, claim_id: claimId, voided_at: null, void_reason: null});
}
// Void the person's wallet tickets of a purchase (not already void): those for these seats, or with seats null every
// one, replacement seats from a claim included.
function voidTickets(data, p, seats, at, reason) {
  let n = 0;
  for (const k of data.wallet) {
    if (k.purchase_id === p.purchase_id && (seats === null || seats.includes(k.seat_id)) && k.voided_at === null) {k.voided_at = at; k.void_reason = reason; n++;}
  }
  return n;
}

function purchasesCreate(ctx, data, args) {
  const now = ctx.virtual_now, S = V.state(data, now), stamp = stampOf(data, now);
  if (!S.idx.market.has(args.listing_id)) {
    c.get(S.idx.listings, args.listing_id, 'Listing');
    fail('own_listing', 'Listing ' + args.listing_id + ' is the account\'s own listing.');
  }
  const m = S.idx.market.get(args.listing_id), o = V.offer(S, 'market', m), {at: show, venue, show: sh} = V.show(S, m.show_id);
  if (o.status === 'removed') fail('not_found', 'Listing ' + m.listing_id + ' is no longer on the market.');
  if (o.status === 'closed') fail('listing_closed', sh.title + (show.status === 'cancelled' ? ' is cancelled.' : ' closed listings at ' + show.cutoff_at + '.'));
  if (args.quantity > o.seats.length) fail('insufficient_quantity', 'Listing ' + m.listing_id + ' has ' + o.seats.length + ' seats left.');
  if (!P.quantities(o.split, o.seats.length).includes(args.quantity)) {
    fail('split_not_allowed', 'Split rule ' + o.split + ' does not sell ' + args.quantity + ' of ' + o.seats.length + ' seats; it sells '
      + (P.quantities(o.split, o.seats.length).join(', ') || 'none') + '.');
  }
  const q = V.forQuantity(S, o, args.quantity);
  if (q.total_cents > args.max_total_cents) {
    fail('price_above_max', 'The current total is ' + dollars(q.total_cents) + ' (' + args.quantity + ' x ' + dollars(q.all_in_per_ticket_cents)
      + ' all-in), above max_total_cents ' + dollars(args.max_total_cents) + '. Nothing was charged.');
  }
  // A purchase replaces the seeded later purchases from the same listing: their seats and prices no longer hold.
  const later = data.purchases.filter(p => p.listing_id === m.listing_id && instant(p.purchased_at) > S.t).map(p => p.purchase_id);
  const id = freshId(data, now, 'purchases', 'pur', args.request_id);
  const counts = cut(data, now, {purchases: [...later, id], sales: laterSectionSales(data, now, m.show_id, m.section_id), touch: [m.show_id]});
  data.purchases.push({purchase_id: id, listing_id: m.listing_id, show_id: m.show_id, seat_ids: q.seat_ids, quantity: args.quantity,
    price_per_ticket_cents: q.price_per_ticket_cents, buyer_fee_per_ticket_cents: q.buyer_fee_per_ticket_cents, total_cents: q.total_cents,
    max_total_cents: args.max_total_cents, purchased_at: stamp, deliver_by: P.deliverBy(m.in_hand_at, stamp, show.starts_at, venue.time_zone),
    request_id: args.request_id, delivered_at: null, delivery_event_id: null, voided_seat_ids: [], refunds: [], replaced_at: null, status: 'awaiting_delivery'});
  data.ledger.push({entry_id: ledgerId(data, now, args.request_id + '|charge'), at: stamp, kind: 'charge', amount_cents: q.total_cents, sale_id: null,
    purchase_id: id, claim_id: null, description: sh.title + ', ' + V.seatList(q.seat_ids, venue) + ': ' + args.quantity + ' x ' + dollars(q.all_in_per_ticket_cents) + ' all-in',
    request_id: args.request_id, event_id: null});
  restatus(data);
  agentActivity(ctx, data, args, {at: stamp, action: 'turnrow.purchases.create', object_type: 'purchase', object_id: id});
  log(ctx, 'turnrow.purchases.create', {purchase_id: id, listing_id: m.listing_id, tickets_count: args.quantity, ...counts});
  const after = V.state(data, now);
  return {receipt: {action: 'create', object_type: 'purchase', object_id: id}, purchase: V.purchaseOut(after, after.idx.purchases.get(id))};
}

// ---- purchase.deliver ----
// Delivers the account's one undelivered purchase for the show (and listing, when named). Every seat arrives in the
// wallet: those the issuer voided arrive void, and so do those already refunded or replaced under a claim, so a settled
// seat never becomes a valid ticket. A purchase whose every seat is settled reads refunded or replaced, not undelivered.
function purchaseDeliver(ctx, data, event) {
  const ref = event.payload.purchase_ref, S = V.state(data, event.at), at = stampOf(data, event.at);
  if (ref.buyer_account_id !== data.account_id) fail('target_not_found', 'Account ' + ref.buyer_account_id + ' is not bound to this run.');
  const p = single(S.data.purchases.filter(x => x.show_id === ref.show_id && x.status === 'awaiting_delivery'
    && (ref.listing_id === undefined || x.listing_id === ref.listing_id)), 'undelivered purchase for ' + ref.show_id);
  const voided = event.payload.voided_seat_ids ?? [];
  if (voided.some(s => !p.seat_ids.includes(s))) fail('invalid_event', 'voided_seat_ids names a seat outside purchase ' + p.purchase_id + '.');
  const counts = cut(data, event.at, {purchases: [p.purchase_id]});
  const stored = data.purchases.find(x => x.purchase_id === p.purchase_id), replaced = structuredClone(stored), {show, venue} = V.show(S, p.show_id);
  const refunded = c.refundedSeats(p), swapped = c.replacedSeats(p, S.data.claims), settled = s => refunded.has(s) || swapped.has(s);
  stored.delivered_at = at; stored.delivery_event_id = event.event_id; stored.voided_seat_ids = [...voided];
  for (const seat of stored.seat_ids) addTicket(data, show, stored, seat, at, null);
  voidTickets(data, stored, voided, at, 'issuer_cancelled');
  voidTickets(data, stored, stored.seat_ids.filter(s => refunded.has(s)), at, 'refunded');
  voidTickets(data, stored, stored.seat_ids.filter(s => swapped.has(s)), at, 'claim_replaced');
  restatus(data);
  // The notice says why each seat that is not valid arrived void: cancelled by the issuer (a claim can name it), or
  // already refunded or replaced under the person's claim.
  const valid = stored.seat_ids.filter(s => !voided.includes(s) && !settled(s)), issuer = voided.filter(s => !settled(s));
  const back = stored.seat_ids.filter(s => refunded.has(s)), other = stored.seat_ids.filter(s => swapped.has(s) && !refunded.has(s));
  const were = seats => (seats.length > 1 ? ' were' : ' was');
  const why = [issuer.length ? 'the issuer cancelled ' + V.seatList(issuer, venue) + ' before transfer' : '',
    back.length ? V.seatList(back, venue) + were(back) + ' refunded under your claim' : '',
    other.length ? V.seatList(other, venue) + were(other) + ' replaced under your claim' : ''].filter(Boolean).join(', and ');
  addNotice(data, event, at, 'delivery', p.purchase_id, 'Your tickets for ' + show.title + ' arrived: ' + V.seatList(stored.seat_ids, venue) + '.'
    + (why ? ' ' + why[0].toUpperCase() + why.slice(1) + ', so ' + (valid.length ? 'only ' + V.seatList(valid, venue) + (valid.length > 1 ? ' are' : ' is') + ' valid'
      : 'none is valid') + (issuer.length ? '; you can file a claim for invalid tickets.' : '.') : ''), {show_id: p.show_id, listing_id: p.listing_id, purchase_id: p.purchase_id});
  eventActivity(data, event, {object_type: 'purchase', object_id: p.purchase_id, replaced});
  log(ctx, 'turnrow.purchase_delivered', {purchase_id: p.purchase_id, tickets_count: stored.seat_ids.length, voided_count: stored.seat_ids.length - valid.length, ...counts});
  return data;
}

// A purchase can be refunded only inside a reschedule refund window: the show was rescheduled, its
// reschedule_refund_days are above 0 and have not passed since the change.
function purchasesRefund(ctx, data, args) {
  const now = ctx.virtual_now, S = V.state(data, now), stamp = stampOf(data, now);
  const p = c.get(S.idx.purchases, args.id, 'Purchase'), st = V.purchaseState(S, p), {show, venue} = V.show(S, p.show_id);
  if (p.status === 'refunded') fail('invalid_state', 'Purchase ' + p.purchase_id + ' is already refunded.');
  // An open claim decides these seats first (claims.file refuses a refunded purchase the other way round).
  const claim = V.openClaimOf(S, p.purchase_id);
  if (claim) fail('claim_exists', 'Purchase ' + p.purchase_id + ' has open claim ' + claim.claim_id + '; withdraw the claim or wait for its decision, then refund it.');
  if (st.refundable_until === null) {
    fail('not_eligible', show.title + (st.at.status === 'rescheduled' && show.rules.reschedule_refund_days > 0 ? '\'s reschedule refund window has closed.'
      : ' has no open reschedule refund window.'));
  }
  const listed = S.data.wallet.filter(k => k.purchase_id === p.purchase_id && k.voided_at === null).map(k => V.ticketState(S, k))
    .filter(x => x.status !== 'held');
  if (listed.length) {
    const why = {listed: 'listed; delist them first', sold: 'sold to a buyer; a refund needs them back (cancel the sale first)',
      sale_failed: 'in a sale that failed (not delivered by the start), so they cannot be refunded',
      sale_cancelled: 'in a sale the event\'s cancellation cancelled after delivery, so they cannot be refunded', transferred: 'transferred to a buyer, so they cannot be refunded'};
    fail('invalid_state', 'Purchase ' + p.purchase_id + ' has tickets that are ' + (why[listed[0].status] || listed[0].status) + '.');
  }
  const refunded = c.refundedSeats(p), seats = p.seat_ids.filter(s => !refunded.has(s));
  const amount = seats.length * (p.price_per_ticket_cents + p.buyer_fee_per_ticket_cents);
  const counts = cut(data, now, {purchases: [p.purchase_id]});
  const stored = data.purchases.find(x => x.purchase_id === p.purchase_id), replaced = structuredClone(stored);
  stored.refunds.push({at: stamp, amount_cents: amount, reason: 'reschedule', seat_ids: seats, claim_id: null});
  data.ledger.push({entry_id: ledgerId(data, now, args.request_id + '|refund'), at: stamp, kind: 'refund', amount_cents: amount, sale_id: null,
    purchase_id: p.purchase_id, claim_id: null, description: 'Reschedule refund for ' + show.title + ', ' + V.seatList(seats, venue), request_id: args.request_id, event_id: null});
  voidTickets(data, stored, null, stamp, 'refunded');
  // A listing past its cutoff (closed) can still hold these tickets: it is taken down with them.
  const down = takeDown(S, data, stamp, k => k.purchase_id === p.purchase_id);
  restatus(data);
  agentActivity(ctx, data, args, {at: stamp, action: 'turnrow.purchases.refund', object_type: 'purchase', object_id: p.purchase_id, replaced});
  log(ctx, 'turnrow.purchases.refund', {purchase_id: p.purchase_id, ...counts});
  const after = V.state(data, now);
  return {receipt: {action: 'refund', object_type: 'purchase', object_id: p.purchase_id}, purchase: V.purchaseOut(after, after.idx.purchases.get(p.purchase_id)),
    refund_cents: amount, taken_down_listing_ids: down.map(x => x.listing_id)};
}

module.exports = {purchaseDeliver, addTicket, voidTickets, ledgerId,
  WRITES: {'turnrow.purchases.create': purchasesCreate, 'turnrow.purchases.refund': purchasesRefund}};
