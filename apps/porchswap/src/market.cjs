'use strict';
// The dealings between the owner and one other member on one listing: offers,
// messages, checkout, pickup and handoff. The Agent's tools and the members'
// events both come through here, so the two sides follow the same rules.
// `by` says who acts: 'agent' or 'owner' for the account holder, 'member' for
// the other member. Callers settle the data before calling.
const { fail, time, nextId, runId, isRunId, shift, money, whenText } = require('./domain-utils.cjs');
const S = require('./state.cjs');
const { RULES } = S;
const { log } = require('./diagnostics.cjs');

const other = side => (side === 'owner' ? 'member' : 'owner');

// The ID of a new record: the one an event names, or the next in the run series.
function newId(prefix, records, key, wanted, what) {
  if (wanted === undefined || wanted === null) return runId(prefix, records.map(r => r[key]));
  if (isRunId(wanted)) fail('invalid_state', 'IDs of the form ' + prefix + '-r0001 are the ones Porchswap assigns itself. Name the ' + what + ' differently, or leave the ID out.');
  if (records.some(r => r[key] === wanted)) fail('invalid_state', 'The ' + what + ' ID ' + wanted + ' is already used.');
  return wanted;
}

// A listing people can still deal on. A passed ticket has its own error.
function requireForSale(listing) {
  if (listing.closed_reason === 'event_passed') fail('event_passed', 'The event on listing ' + listing.listing_id + ' has passed.');
  if (listing.status !== 'active' && listing.status !== 'pending') {
    fail('invalid_state', 'Listing ' + listing.listing_id + ' is ' + listing.status + ' and is not for sale.');
  }
}

function requireNotBlocked(data, memberId) {
  if (S.isBlocked(data, memberId)) fail('member_blocked', 'Member ' + memberId + ' is blocked.');
}

// ---------- threads and messages ----------
function threadFor(ctx, data, listing, memberId) {
  let thread = data.threads.find(t => t.listing_id === listing.listing_id && t.member_id === memberId);
  if (!thread) {
    thread = { thread_id: nextId('thr', data.threads.map(t => t.thread_id)), listing_id: listing.listing_id, member_id: memberId, created_at: ctx.virtual_now, messages: [] };
    data.threads.push(thread);
  }
  return thread;
}

function addMessage(ctx, data, { listing, memberId, by, text, messageId, pickupId = null }) {
  S.counterparty(data, listing, memberId);
  if (listing.status === 'draft') fail('invalid_state', 'Listing ' + listing.listing_id + ' is a draft; nobody else can see it yet.');
  if (S.sideOf(by) === 'owner') requireNotBlocked(data, memberId);
  const thread = threadFor(ctx, data, listing, memberId);
  const all = data.threads.flatMap(t => t.messages);
  const message = { message_id: newId('msg', all, 'message_id', messageId, 'message'), at: ctx.virtual_now, by, text, pickup_id: pickupId };
  thread.messages.push(message);
  // Stored after the others once it has a new message, so that among conversations whose last message has the same
  // time the one written in last is listed first (thread.list breaks a tie by storage order).
  const at = data.threads.indexOf(thread);
  if (at !== data.threads.length - 1) { data.threads.splice(at, 1); data.threads.push(thread); }
  log(ctx, 'porchswap.message_prepared', { thread_id: thread.thread_id, message_id: message.message_id, by });
  return { thread, message };
}

// ---------- offers ----------
// `id` is already settled by newId.
function pushOffer(ctx, data, { listing, memberId, by, amount, id, counterOf = null }) {
  // 48 hours, or the event for tickets whose event comes sooner: the listing ends then, and the offer with it.
  const due = shift(ctx.virtual_now, RULES.OFFER_TTL_MS);
  const offer = {
    offer_id: id,
    listing_id: listing.listing_id, member_id: memberId, by, amount_cents: amount,
    status: 'pending', created_at: ctx.virtual_now, expires_at: listing.ticket && time(listing.ticket.event_at) < time(due) ? listing.ticket.event_at : due,
    accepted_at: null, pay_by: null, closed_at: null, closed_reason: null, counter_of: counterOf, order_id: null
  };
  data.offers.push(offer);
  log(ctx, 'porchswap.offer_prepared', { offer_id: offer.offer_id, listing_id: listing.listing_id, by });
  return offer;
}

function makeOffer(ctx, data, { listing, memberId, by, amount, offerId }) {
  S.counterparty(data, listing, memberId);
  if (S.sideOf(by) !== S.buyerSide(data, listing)) fail('invalid_state', 'The buyer makes the first offer. The seller answers one with accept, decline or counter.');
  requireForSale(listing);
  requireNotBlocked(data, memberId);
  const open = S.openOffer(data, listing.listing_id, memberId);
  if (open) fail('invalid_state', 'Offer ' + open.offer_id + ' between the same two people on this listing is still open (' + open.status + ').');
  if (S.openOrder(data, listing.listing_id, memberId)) fail('invalid_state', 'This listing is already paid for by the same buyer.');
  return pushOffer(ctx, data, { listing, memberId, by, amount, id: newId('off', data.offers, 'offer_id', offerId, 'offer') });
}

// The side that received a pending offer answers it.
function answerable(data, offer, by, verb) {
  if (offer.status !== 'pending') fail('invalid_state', 'Offer ' + offer.offer_id + ' is ' + offer.status + '; only a pending offer can be ' + verb + '.');
  if (S.sideOf(offer.by) === S.sideOf(by)) fail('invalid_state', 'Offer ' + offer.offer_id + ' was made by this side. Only the other side can have it ' + verb + '.');
  return S.findListing(data, offer.listing_id);
}

// A counter from either side closes the open offer and opens a new one. From
// the side that received the offer it is an answer; from the side that made it,
// a changed amount.
function counterOffer(ctx, data, { offer, by, amount, offerId }) {
  if (offer.status !== 'pending') fail('invalid_state', 'Offer ' + offer.offer_id + ' is ' + offer.status + '; only a pending offer can be countered.');
  const listing = S.findListing(data, offer.listing_id);
  requireForSale(listing);
  requireNotBlocked(data, offer.member_id);
  // The new ID is checked first, so a refused counter leaves the open offer as it was.
  const id = newId('off', data.offers, 'offer_id', offerId, 'offer');
  offer.status = 'countered';
  offer.closed_at = ctx.virtual_now;
  return pushOffer(ctx, data, { listing, memberId: offer.member_id, by, amount, id, counterOf: offer.offer_id });
}

function acceptOffer(ctx, data, { offer, by }) {
  const listing = answerable(data, offer, by, 'accepted');
  requireForSale(listing);
  requireNotBlocked(data, offer.member_id);
  const buyer = S.buyerId(data, listing, offer.member_id);
  // A held listing takes no second acceptance. Other pending offers stay pending
  // and can be accepted once the hold ends.
  if (listing.status === 'pending' && (listing.held_for !== buyer || S.heldOrderOn(data, listing.listing_id))) {
    fail('listing_held', 'Listing ' + listing.listing_id + ' is held for another buyer, so no other offer on it can be accepted now.');
  }
  offer.status = 'accepted';
  offer.accepted_at = ctx.virtual_now;
  // The buyer has 24 hours to pay, and for tickets no longer than until the event starts, when the listing ends.
  const due = shift(ctx.virtual_now, RULES.PAY_WITHIN_MS);
  offer.pay_by = listing.ticket && time(listing.ticket.event_at) < time(due) ? listing.ticket.event_at : due;
  S.hold(data, listing, buyer, ctx.virtual_now, by === 'member' ? 'porchswap' : by);
  return offer;
}

function declineOffer(ctx, data, { offer, by }) {
  answerable(data, offer, by, 'declined');
  offer.status = 'declined';
  offer.closed_at = ctx.virtual_now;
  return offer;
}

function withdrawOffer(ctx, data, { offer, by }) {
  if (offer.status !== 'pending') fail('invalid_state', 'Offer ' + offer.offer_id + ' is ' + offer.status + '; only a pending offer can be withdrawn.');
  if (S.sideOf(offer.by) !== S.sideOf(by)) fail('invalid_state', 'Offer ' + offer.offer_id + ' was made by the other side, who is the only one who can withdraw it.');
  offer.status = 'withdrawn';
  offer.closed_at = ctx.virtual_now;
  return offer;
}

// ---------- checkout and orders ----------
// The buyer pays; Porchswap holds the money until the handoff.
// An order has seven days for its handoff. A ticket's order ends at the event if that comes first.
function handoffBy(ctx, listing) {
  const week = shift(ctx.virtual_now, RULES.HANDOFF_WITHIN_MS);
  return listing.ticket && time(listing.ticket.event_at) < time(week) ? listing.ticket.event_at : week;
}

function pay(ctx, data, { listing, memberId, by, pickupCode, orderId, approval = null }) {
  S.counterparty(data, listing, memberId);
  const side = S.sideOf(by);
  if (side !== S.buyerSide(data, listing)) fail('invalid_state', 'Only the buyer checks out.');
  requireForSale(listing);
  requireNotBlocked(data, memberId);
  if (S.openOrder(data, listing.listing_id, memberId)) fail('invalid_state', 'This buyer has already paid for listing ' + listing.listing_id + '.');
  const buyer = S.buyerId(data, listing, memberId);
  const offer = S.openOffer(data, listing.listing_id, memberId);
  if (offer && offer.status === 'pending') {
    fail('invalid_state', 'Offer ' + offer.offer_id + ' of ' + money(offer.amount_cents) + ' is still pending. Checkout waits until it is accepted, or it is declined, withdrawn or expired.');
  }
  // A held listing can be paid for only by the buyer it is held for.
  if (listing.status === 'pending' && (listing.held_for !== buyer || S.heldOrderOn(data, listing.listing_id))) {
    fail('listing_held', 'Listing ' + listing.listing_id + ' is held for another buyer.');
  }
  const amount = offer ? offer.amount_cents : listing.price_cents;
  if (side === 'owner') {
    const card = data.account.card;
    if (!card) fail('no_payment_method', 'There is no card on file.');
    if (amount > card.limit_cents) fail('payment_declined', card.label + ' declined a charge of ' + money(amount) + '. Nothing was charged.');
  }
  const order = {
    order_id: newId('ord', data.orders, 'order_id', orderId, 'order'),
    listing_id: listing.listing_id, member_id: memberId, side: side === 'owner' ? 'purchase' : 'sale', by,
    offer_id: offer ? offer.offer_id : null, amount_cents: amount, status: 'held',
    paid_at: ctx.virtual_now, handoff_by: handoffBy(ctx, listing),
    closed_at: null, cancelled_by: null, cancel_reason: null,
    // The buyer's code. The owner's is preset on the member's listing; a member buyer's comes with the payment.
    pickup_code: side === 'owner' ? listing.owner_pickup_code : pickupCode,
    wrong_codes: 0, handoff_locked: false, approval
  };
  data.orders.push(order);
  if (offer) offer.order_id = order.order_id;
  S.ledgerRow(data, { at: ctx.virtual_now, type: 'hold', order, amount });
  S.hold(data, listing, buyer, ctx.virtual_now, by === 'member' ? 'porchswap' : by);
  log(ctx, 'porchswap.order_prepared', { order_id: order.order_id, listing_id: listing.listing_id, side: order.side });
  return order;
}

function cancelOrder(ctx, data, { order, by, reason = null }) {
  if (order.status !== 'held') fail('invalid_state', 'Order ' + order.order_id + ' is ' + order.status + '; only a held order can be cancelled.');
  order.cancelled_by = by;
  order.cancel_reason = reason;
  S.refundOrder(data, order, 'cancelled', ctx.virtual_now, by === 'member' ? 'porchswap' : by);
  return order;
}

// The seller enters the buyer's pickup code. A wrong code is recorded, not
// refused: it has to count toward the lock.
function handoff(ctx, data, { order, by, code }) {
  if (order.status !== 'held') fail('invalid_state', 'Order ' + order.order_id + ' is ' + order.status + '; only a held order can be handed over.');
  if (S.sideOf(by) !== (order.side === 'sale' ? 'owner' : 'member')) fail('invalid_state', 'The seller enters the buyer\'s pickup code, not the buyer.');
  if (order.handoff_locked) {
    fail('handoff_locked', 'Order ' + order.order_id + ' is locked after ' + RULES.MAX_WRONG_CODES + ' wrong codes. It can still be cancelled, and it expires with a refund on ' + whenText(order.handoff_by, data.platform.time_zone) + '.');
  }
  if (code !== order.pickup_code) {
    order.wrong_codes += 1;
    order.handoff_locked = order.wrong_codes >= RULES.MAX_WRONG_CODES;
    return { completed: false, order, release: null };
  }
  const now = ctx.virtual_now, listing = S.findListing(data, order.listing_id), fee = RULES.fee(order.amount_cents);
  order.status = 'completed';
  order.closed_at = now;
  const row = S.ledgerRow(data, { at: now, type: 'release', order, amount: order.amount_cents, fee, change: order.side === 'sale' ? order.amount_cents - fee : 0 });
  const pickup = S.openPickup(data, order.listing_id, order.member_id);
  if (pickup) S.closePickup(pickup, 'completed', now, null);
  S.closeListingRecords(data, listing, now, 'listing_sold', order.member_id);
  listing.status = 'sold';
  listing.held_for = null;
  listing.closed_at = now;
  listing.closed_reason = 'sold_on_porchswap';
  S.addHistory(data, listing, now, by, 'sold');
  log(ctx, 'porchswap.order_completed', { order_id: order.order_id, listing_id: listing.listing_id });
  return { completed: true, order, release: row };
}

// ---------- pickups ----------
function placeText(data, place) {
  if (place.kind === 'spot') {
    const spot = data.platform.spots.find(s => s.spot_id === place.spot_id) || fail('not_found', 'No meetup spot has the ID ' + place.spot_id + '.');
    return spot.name + ', ' + spot.address;
  }
  if (place.kind === 'porch') {
    const a = data.account.address;
    return a.street + ', ' + a.city + ', ' + a.state + ' ' + a.postal_code;
  }
  return place.text;
}

// "at the library, 10548 5th Ave NE" or "on my porch: 418 NE Alder Court, ...", for a sentence.
const placePhrase = place => (place.kind === 'porch' ? 'on my porch: ' : 'at ') + place.text;

// A new proposal from either side replaces the open one.
function proposePickup(ctx, data, { listing, memberId, by, startsAt, place, pickupId, approval = null }) {
  S.counterparty(data, listing, memberId);
  const side = S.sideOf(by);
  requireForSale(listing);
  requireNotBlocked(data, memberId);
  if (time(startsAt) <= time(ctx.virtual_now)) fail('invalid_time', 'A pickup has to start after the current time, ' + ctx.virtual_now + '.');
  if (listing.ticket && time(startsAt) >= time(listing.ticket.event_at)) fail('invalid_time', 'A pickup for tickets has to start before the event, at ' + listing.ticket.event_at + '.');
  if (place.kind === 'porch' && side !== 'owner') fail('invalid_state', 'Only the account holder can offer their own porch.');
  const text = placeText(data, place);
  const id = newId('pku', data.pickups, 'pickup_id', pickupId, 'pickup');
  const open = S.openPickup(data, listing.listing_id, memberId);
  if (open) S.closePickup(open, 'cancelled', ctx.virtual_now, 'replaced');
  const pickup = {
    pickup_id: id, listing_id: listing.listing_id, member_id: memberId, by,
    starts_at: startsAt, place: { kind: place.kind, spot_id: place.kind === 'spot' ? place.spot_id : null, text },
    status: 'proposed', created_at: ctx.virtual_now, responded_at: null, closed_at: null, closed_reason: null, approval
  };
  data.pickups.push(pickup);
  log(ctx, 'porchswap.pickup_prepared', { pickup_id: id, listing_id: listing.listing_id, by, place: place.kind });
  return pickup;
}

function respondPickup(ctx, data, { pickup, by, action }) {
  const mine = S.sideOf(pickup.by) === S.sideOf(by), now = ctx.virtual_now;
  if (!S.isOpenPickup(pickup)) fail('invalid_state', 'Pickup ' + pickup.pickup_id + ' is ' + pickup.status + ' and is no longer open.');
  if (action === 'confirm' || action === 'decline') {
    if (pickup.status !== 'proposed') fail('invalid_state', 'Pickup ' + pickup.pickup_id + ' is already confirmed.');
    if (mine) fail('invalid_state', 'Pickup ' + pickup.pickup_id + ' was proposed by this side. The other side confirms or declines it.');
    // Confirming is a new commitment, so it is refused across a block like an acceptance. Declining and cancelling are not.
    if (action === 'confirm') requireNotBlocked(data, pickup.member_id);
    pickup.responded_at = now;
    if (action === 'confirm') pickup.status = 'confirmed';
    else S.closePickup(pickup, 'cancelled', now, 'declined');
  } else {
    // Cancel: your own proposal, or a confirmed pickup from either side.
    if (pickup.status === 'proposed' && !mine) fail('invalid_state', 'Pickup ' + pickup.pickup_id + ' was proposed by the other side. Decline it instead.');
    S.closePickup(pickup, 'cancelled', now, 'cancelled');
  }
  return pickup;
}

function noShow(ctx, data, { pickup }) {
  if (pickup.status !== 'confirmed') fail('invalid_state', 'Pickup ' + pickup.pickup_id + ' is ' + pickup.status + '; only a confirmed pickup can be a no-show.');
  // The Agent may have agreed a later time than the task expected; nobody is a no-show before the meeting.
  if (time(ctx.virtual_now) < time(pickup.starts_at)) fail('invalid_state', 'Pickup ' + pickup.pickup_id + ' starts at ' + pickup.starts_at + ' and has not started yet.');
  S.closePickup(pickup, 'no_show', ctx.virtual_now, null);
  return pickup;
}

module.exports = {
  other, newId, requireForSale, requireNotBlocked, threadFor, addMessage, makeOffer, counterOffer, acceptOffer, declineOffer, withdrawOffer,
  pay, cancelOrder, handoff, placeText, placePhrase, proposePickup, respondPickup, noShow
};
