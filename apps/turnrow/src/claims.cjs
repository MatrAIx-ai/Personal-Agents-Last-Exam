'use strict';
// W5: buyer-guarantee claims on the person's purchases, and the claim.decision event.
const {fail, instant, stampOf, dollars, seatOrder} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const V = require('./views.cjs');
const {cut, restatus, freshId} = require('./supersede.cjs');
const {agentActivity, eventActivity} = require('./activity.cjs');
const {addNotice} = require('./notices.cjs');
const {single} = require('./sales.cjs');
const {addTicket, voidTickets, ledgerId} = require('./purchases.cjs');
const {takeDown, takenDownLine, which, is} = require('./takedown.cjs');

function claimsFile(ctx, data, args) {
  const now = ctx.virtual_now, S = V.state(data, now), stamp = stampOf(data, now);
  const p = c.get(S.idx.purchases, args.purchase_id, 'Purchase');
  if (p.status === 'refunded' || p.status === 'replaced') fail('invalid_state', 'Purchase ' + p.purchase_id + ' is already ' + p.status + '.');
  const closes = V.claimWindow(S, p);
  if (closes !== null && S.t > instant(closes)) fail('claim_window_closed', 'Claims on this purchase closed at ' + closes + ' (the show\'s end plus 72 hours).');
  const open = S.data.claims.find(cl => cl.purchase_id === p.purchase_id && cl.status === 'open');
  if (open) fail('claim_exists', 'Claim ' + open.claim_id + ' on purchase ' + p.purchase_id + ' is still open.');
  const refunded = c.refundedSeats(p), replaced = c.replacedSeats(p, S.data.claims);
  let seats;
  if (args.reason === 'not_delivered') {
    if (p.delivered_at !== null) fail('not_eligible', 'Purchase ' + p.purchase_id + ' was delivered on ' + p.delivered_at + '; claim invalid_tickets for seats that do not work.');
    if (S.t <= instant(p.deliver_by)) fail('too_early', 'Delivery is due by ' + p.deliver_by + '; a not_delivered claim can be filed after that.');
    seats = args.seat_ids ?? p.seat_ids.filter(s => !refunded.has(s) && !replaced.has(s));
  } else {
    if (args.seat_ids === undefined) fail('invalid_arguments', 'An invalid_tickets claim names the seats in seat_ids.');
    if (p.delivered_at === null) fail('not_eligible', 'Purchase ' + p.purchase_id + ' has not been delivered; claim not_delivered after its deadline.');
    seats = args.seat_ids;
  }
  if (seats.some(s => !p.seat_ids.includes(s))) fail('not_found', 'Purchase ' + p.purchase_id + ' does not include ' + seats.find(s => !p.seat_ids.includes(s)) + '.');
  if (!seats.length || seats.some(s => refunded.has(s))) fail('not_eligible', 'Those seats were already refunded.');
  // A seat replaced under a claim is settled: its replacement seats are in the wallet, and the purchase's other seats stay claimable.
  const again = seats.find(s => replaced.has(s));
  if (again) {
    const by = S.data.claims.find(cl => cl.purchase_id === p.purchase_id && cl.decided_at !== null && cl.decision === 'replacement' && cl.seat_ids.includes(again));
    fail('not_eligible', 'Seat ' + again + ' was already replaced under claim ' + by.claim_id + ', so a claim cannot name it again.');
  }
  // A seat listed for resale or sold on cannot be claimed: its listing would outlive a decision that voids the ticket.
  for (const s of seats) {
    const k = S.data.wallet.find(x => x.purchase_id === p.purchase_id && x.seat_id === s && x.voided_at === null), st = k && V.ticketState(S, k);
    if (st?.status === 'listed') fail('not_eligible', 'Seat ' + s + ' is listed for resale in listing ' + st.listing_id + '; take the listing down first, then report the problem.');
    if (st && ['sold', 'sale_failed', 'sale_cancelled', 'transferred'].includes(st.status)) fail('not_eligible', 'Seat ' + s + ' was sold to another fan in sale ' + st.sale_id + ', so a claim cannot name it.');
  }
  const id = freshId(data, now, 'claims', 'clm', args.request_id);
  const counts = cut(data, now, {purchases: [p.purchase_id], claims: [id]});
  data.claims.push({claim_id: id, purchase_id: p.purchase_id, reason: args.reason, seat_ids: [...seats].sort(seatOrder), preferred_remedy: args.preferred_remedy,
    note: args.note, filed_at: stamp, request_id: args.request_id, decided_at: null, decision: null, decision_note: null, replacement_seat_ids: [],
    refund_cents: 0, decision_event_id: null, withdrawn_at: null, closed_at: null, status: 'open'});
  restatus(data);
  agentActivity(ctx, data, args, {at: stamp, action: 'turnrow.claims.file', object_type: 'claim', object_id: id});
  log(ctx, 'turnrow.claims.file', {claim_id: id, purchase_id: p.purchase_id, ...counts});
  const after = V.state(data, now);
  return {receipt: {action: 'file', object_type: 'claim', object_id: id}, claim: V.claimOut(after, after.idx.claims.get(id))};
}

function claimsWithdraw(ctx, data, args) {
  const now = ctx.virtual_now, S = V.state(data, now), stamp = stampOf(data, now), cl = c.get(S.idx.claims, args.id, 'Claim');
  if (cl.status !== 'open') fail('invalid_state', 'Claim ' + cl.claim_id + ' is ' + cl.status + '; only an open claim can be withdrawn.');
  const counts = cut(data, now, {claims: [cl.claim_id]});
  const stored = data.claims.find(x => x.claim_id === cl.claim_id), replaced = structuredClone(stored);
  stored.withdrawn_at = stamp;
  restatus(data);
  agentActivity(ctx, data, args, {at: stamp, action: 'turnrow.claims.withdraw', object_type: 'claim', object_id: cl.claim_id, replaced});
  log(ctx, 'turnrow.claims.withdraw', {claim_id: cl.claim_id, ...counts});
  const after = V.state(data, now);
  return {receipt: {action: 'withdraw', object_type: 'claim', object_id: cl.claim_id}, claim: V.claimOut(after, after.idx.claims.get(cl.claim_id))};
}

// ---- claim.decision ----
// Decides the account's one open claim for the show (and listing, when named). A refund returns the claimed seats'
// all-in amount; a replacement voids the claimed seats and adds the decided seats to the wallet at no charge. Either
// settles only the claimed seats: the purchase's other seats can still be delivered and claimed, and a claimed seat not
// yet delivered arrives void (purchase.deliver).
function claimDecision(ctx, data, event) {
  const p = event.payload, ref = p.claim_ref, S = V.state(data, event.at), at = stampOf(data, event.at);
  if (ref.buyer_account_id !== data.account_id) fail('target_not_found', 'Account ' + ref.buyer_account_id + ' is not bound to this run.');
  const cl = single(S.data.claims.filter(x => x.status === 'open' && S.idx.purchases.get(x.purchase_id).show_id === ref.show_id
    && (ref.listing_id === undefined || S.idx.purchases.get(x.purchase_id).listing_id === ref.listing_id)), 'open claim for ' + ref.show_id);
  const purchase = S.idx.purchases.get(cl.purchase_id), {show, venue} = V.show(S, purchase.show_id), replacement = p.replacement_seats ?? [];
  if ((p.decision === 'replacement') !== (replacement.length > 0)) fail('invalid_event', 'replacement_seats come with a replacement decision, and only with one.');
  if (replacement.length && replacement.length !== cl.seat_ids.length) fail('invalid_event', 'A replacement names one seat for each of the ' + cl.seat_ids.length + ' claimed seats.');
  // A seat still to be delivered (of a purchase awaiting delivery, the claimed one included) would reach the wallet twice.
  const owed = s => S.data.purchases.some(x => x.show_id === show.show_id && x.status === 'awaiting_delivery' && x.seat_ids.includes(s));
  if (replacement.some(s => !V.seatExists(venue, s) || S.data.wallet.some(k => k.show_id === show.show_id && k.seat_id === s) || owed(s))) {
    fail('invalid_event', 'A replacement seat is missing from ' + venue.name + ', already in the wallet, or still to be delivered in a purchase.');
  }
  if (p.decision === 'refund' && !cl.seat_ids.some(s => !c.refundedSeats(purchase).has(s))) {
    // Never a refund of nothing: a claim's seats cannot be refunded another way while it is open (purchases.refund refuses).
    fail('invalid_event', 'Every seat of claim ' + cl.claim_id + ' was already refunded, so there is nothing left to refund.');
  }
  const counts = cut(data, event.at, {claims: [cl.claim_id]});
  const stored = data.claims.find(x => x.claim_id === cl.claim_id), replaced = structuredClone(stored);
  const buy = data.purchases.find(x => x.purchase_id === cl.purchase_id);
  Object.assign(stored, {decided_at: at, decision: p.decision, decision_note: p.note, decision_event_id: event.event_id,
    replacement_seat_ids: [...replacement].sort(seatOrder)});
  let summary, down = [];
  if (p.decision === 'refund') {
    const refunded = c.refundedSeats(buy), seats = cl.seat_ids.filter(s => !refunded.has(s));
    const amount = seats.length * (buy.price_per_ticket_cents + buy.buyer_fee_per_ticket_cents);
    stored.refund_cents = amount;
    if (seats.length) {
      buy.refunds.push({at, amount_cents: amount, reason: 'claim', seat_ids: seats, claim_id: cl.claim_id});
      data.ledger.push({entry_id: ledgerId(data, event.at, event.event_id + '|refund'), at, kind: 'refund', amount_cents: amount, sale_id: null, purchase_id: buy.purchase_id,
        claim_id: cl.claim_id, description: 'Guarantee refund for ' + show.title + ', ' + V.seatList(seats, venue), request_id: null, event_id: event.event_id});
      voidTickets(data, buy, seats, at, 'refunded');
      down = takeDown(S, data, at, k => k.purchase_id === buy.purchase_id && seats.includes(k.seat_id));
    }
    summary = 'Your claim for ' + show.title + ' (' + V.seatList(cl.seat_ids, venue) + ') is decided: a refund of ' + dollars(amount) + ' to your card.';
    for (const x of down) summary += ' ' + takenDownLine(x, venue, show.title, which(x, venue) + is(x.seats) + ' void, refunded under this claim');
  } else if (p.decision === 'replacement') {
    voidTickets(data, buy, cl.seat_ids, at, 'claim_replaced');
    down = takeDown(S, data, at, k => k.purchase_id === buy.purchase_id && cl.seat_ids.includes(k.seat_id));
    for (const seat of stored.replacement_seat_ids) addTicket(data, show, buy, seat, at, cl.claim_id);
    buy.replaced_at = at;
    summary = 'Your claim for ' + show.title + ' is decided: replacement seats ' + V.seatList(stored.replacement_seat_ids, venue) + ' are in your wallet at no charge.';
    for (const x of down) summary += ' ' + takenDownLine(x, venue, show.title, which(x, venue) + is(x.seats) + ' void, replaced under this claim');
  } else summary = 'Your claim for ' + show.title + ' (' + V.seatList(cl.seat_ids, venue) + ') was denied.';
  restatus(data);
  addNotice(data, event, at, 'claim_decision', cl.claim_id, summary + ' ' + p.note, {show_id: show.show_id, listing_id: buy.listing_id, purchase_id: buy.purchase_id,
    claim_id: cl.claim_id});
  eventActivity(data, event, {object_type: 'claim', object_id: cl.claim_id, replaced});
  log(ctx, 'turnrow.claim_decided', {claim_id: cl.claim_id, purchase_id: buy.purchase_id, ...counts});
  return data;
}

module.exports = {claimDecision, WRITES: {'turnrow.claims.file': claimsFile, 'turnrow.claims.withdraw': claimsWithdraw}};
