'use strict';
// Lookups shared by the tools, the events and the seed checks, and `settle`,
// which applies everything that has fallen due.
//
// Nothing in Porchswap runs on a timer. An offer's `expires_at` and `pay_by`,
// an order's `handoff_by`, a proposed pickup's `starts_at`, a payout's
// `arrives_at` and a ticket's `event_at` are stored, and `settle(data, now)`
// works out what they mean at `now`. A read settles a copy and returns it, so
// reads and env.advance_time write nothing. A write or an event settles the
// working data first, so what a read showed is recorded with the next commit.
// Every settled change is dated at its own due time, never at `now`, so the
// result is the same whenever it is worked out.
const { fail, time, nextId } = require('./domain-utils.cjs');
const RULES = require('./rules.cjs');

const ownerId = data => data.account.member_id;
const isOwners = (data, listing) => listing.seller_id === ownerId(data);
// `by` is 'agent' or 'owner' for the account holder's side and 'member' for the other member.
const sideOf = by => (by === 'member' ? 'member' : 'owner');
const buyerSide = (data, listing) => (isOwners(data, listing) ? 'member' : 'owner');
// The member ID of whoever buys when the owner and `memberId` deal on this listing.
const buyerId = (data, listing, memberId) => (isOwners(data, listing) ? memberId : ownerId(data));

const findListing = (data, id) => data.listings.find(l => l.listing_id === id) || fail('not_found', 'No listing has the ID ' + id + '.');
const findMember = (data, id) => data.members.find(m => m.member_id === id) || fail('not_found', 'No member has the ID ' + id + '.');
// A block stays on record after it is lifted; only one without unblocked_at is in force.
const isBlocked = (data, memberId) => data.account.blocked.some(b => b.member_id === memberId && b.unblocked_at === null);

// The other party on a listing: any member on the owner's listing, the seller on a member's.
function counterparty(data, listing, memberId) {
  const member = findMember(data, memberId);
  if (!isOwners(data, listing) && listing.seller_id !== memberId) {
    fail('not_found', 'Listing ' + listing.listing_id + ' is sold by ' + listing.seller_id + ', not by ' + memberId + '.');
  }
  return member;
}

// "Open" records are the ones a listing_id + member_id key selects.
const isOpenOffer = o => o.status === 'pending' || (o.status === 'accepted' && o.order_id === null);
const isOpenPickup = p => p.status === 'proposed' || p.status === 'confirmed';
const sameKey = (record, listingId, memberId) => record.listing_id === listingId && record.member_id === memberId;
const openOffer = (data, listingId, memberId) => data.offers.find(o => sameKey(o, listingId, memberId) && isOpenOffer(o)) || null;
const openOrder = (data, listingId, memberId) => data.orders.find(o => sameKey(o, listingId, memberId) && o.status === 'held') || null;
const openPickup = (data, listingId, memberId) => data.pickups.find(p => sameKey(p, listingId, memberId) && isOpenPickup(p)) || null;
const heldOrderOn = (data, listingId) => data.orders.find(o => o.listing_id === listingId && o.status === 'held') || null;

// A row written by `settle` is dated at its due time, which can be earlier than
// rows a loaded history already holds, so every dated row goes in by time.
function insertByTime(rows, row) {
  let i = rows.length;
  while (i > 0 && time(rows[i - 1].at) > time(row.at)) i--;
  rows.splice(i, 0, row);
}

// Only the owner's listings keep a history; a member's listing is theirs to edit.
function addHistory(data, listing, at, by, change, fields = []) {
  if (isOwners(data, listing)) insertByTime(listing.history, { at, by, change, fields });
}

function hold(data, listing, memberId, at, by) {
  if (listing.status === 'pending' && listing.held_for === memberId) return;
  listing.status = 'pending';
  listing.held_for = memberId;
  addHistory(data, listing, at, by, 'held');
}

// A hold ends: the listing is for sale again.
function release(data, listing, at, by) {
  if (listing.status !== 'pending') return;
  listing.status = 'active';
  listing.held_for = null;
  addHistory(data, listing, at, by, 'released');
}

function ledgerRow(data, { at, type, order = null, payout = null, amount, fee = 0, change = 0 }) {
  const row = {
    ledger_id: nextId('led', data.ledger.map(r => r.ledger_id)),
    at, type,
    order_id: order ? order.order_id : null,
    payout_id: payout ? payout.payout_id : null,
    amount_cents: amount, fee_cents: fee, balance_change_cents: change
  };
  insertByTime(data.ledger, row);
  return row;
}

// What the owner can pay out: releases on their sales less fees, less payouts.
const balanceOf = data => data.ledger.reduce((sum, row) => sum + row.balance_change_cents, 0);
// Buyers' money Porchswap holds on the owner's open sales. Not yet the owner's.
const heldForSales = data => data.orders.filter(o => o.side === 'sale' && o.status === 'held').reduce((sum, o) => sum + o.amount_cents, 0);

function closePickup(pickup, status, at, reason) {
  pickup.status = status;
  pickup.closed_at = at;
  pickup.closed_reason = reason;
}

// Ends every open offer and pickup on a listing that is no longer for sale.
// `keep` is the member whose own order just completed.
function closeListingRecords(data, listing, at, reason, keep = null) {
  for (const offer of data.offers) {
    if (offer.listing_id !== listing.listing_id || !isOpenOffer(offer)) continue;
    // Time ends an offer as expired or lapsed; the seller's choice ends it as declined.
    offer.status = reason === 'event_passed' ? (offer.status === 'pending' ? 'expired' : 'lapsed') : 'declined';
    offer.closed_at = at;
    offer.closed_reason = reason;
  }
  for (const pickup of data.pickups) {
    if (pickup.listing_id !== listing.listing_id || !isOpenPickup(pickup) || pickup.member_id === keep) continue;
    closePickup(pickup, 'cancelled', at, 'listing_closed');
  }
}

// An order ends with a full refund, by cancellation or because time ran out.
function refundOrder(data, order, status, at, by) {
  order.status = status;
  order.closed_at = at;
  ledgerRow(data, { at, type: 'refund', order, amount: order.amount_cents });
  const listing = findListing(data, order.listing_id);
  release(data, listing, at, by);
  const pickup = openPickup(data, order.listing_id, order.member_id);
  if (pickup) closePickup(pickup, 'cancelled', at, 'order_ended');
}

// Everything that is due at `now`, each with the time it fell due.
function dueItems(data, now) {
  const t = time(now), items = [];
  const add = (at, rank, id, run) => { if (time(at) <= t) items.push({ at, rank, id, run }); };
  for (const l of data.listings) {
    if (l.ticket && (l.status === 'active' || l.status === 'pending')) add(l.ticket.event_at, 0, l.listing_id, () => {
      const at = l.ticket.event_at, order = heldOrderOn(data, l.listing_id);
      if (order) refundOrder(data, order, 'expired', at, 'porchswap');
      closeListingRecords(data, l, at, 'event_passed');
      l.status = 'removed';
      l.held_for = null;
      l.closed_at = at;
      l.closed_reason = 'event_passed';
      addHistory(data, l, at, 'porchswap', 'removed');
    });
  }
  for (const o of data.offers) {
    if (o.status === 'pending') add(o.expires_at, 1, o.offer_id, () => {
      o.status = 'expired';
      o.closed_at = o.expires_at;
    });
    else if (o.status === 'accepted' && o.order_id === null) add(o.pay_by, 2, o.offer_id, () => {
      o.status = 'lapsed';
      o.closed_at = o.pay_by;
      const listing = findListing(data, o.listing_id);
      if (!heldOrderOn(data, listing.listing_id) && listing.held_for === buyerId(data, listing, o.member_id)) release(data, listing, o.pay_by, 'porchswap');
      // The deal is over, so the meeting arranged for it is too.
      const pickup = openPickup(data, o.listing_id, o.member_id);
      if (pickup && !openOrder(data, o.listing_id, o.member_id)) closePickup(pickup, 'cancelled', o.pay_by, 'offer_lapsed');
    });
  }
  for (const o of data.orders) {
    if (o.status === 'held') add(o.handoff_by, 3, o.order_id, () => refundOrder(data, o, 'expired', o.handoff_by, 'porchswap'));
  }
  for (const p of data.pickups) {
    // A proposal nobody confirmed by its own start time is over. A confirmed pickup
    // stays confirmed until the handoff, a no-show event or the end of its order.
    if (p.status === 'proposed') add(p.starts_at, 4, p.pickup_id, () => closePickup(p, 'cancelled', p.starts_at, 'not_confirmed'));
  }
  for (const p of data.payouts) {
    if (p.status === 'pending') add(p.arrives_at, 5, p.payout_id, () => {
      p.status = 'paid';
      p.paid_at = p.arrives_at;
    });
  }
  return items;
}

// Applies due changes oldest first, one at a time, because one can cause another
// (a lapsed offer frees the listing; a passed ticket ends its order).
function settle(data, now) {
  for (;;) {
    const items = dueItems(data, now);
    if (!items.length) return data;
    items.sort((a, b) => time(a.at) - time(b.at) || a.rank - b.rank || a.id.localeCompare(b.id));
    items[0].run();
  }
}

module.exports = {
  RULES, ownerId, isOwners, sideOf, buyerSide, buyerId, findListing, findMember, isBlocked, counterparty,
  isOpenOffer, isOpenPickup, openOffer, openOrder, openPickup, heldOrderOn,
  insertByTime, addHistory, hold, release, ledgerRow, balanceOf, heldForSales, closePickup, closeListingRecords, refundOrder,
  dueItems, settle
};
