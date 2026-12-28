'use strict';
// What the Agent reads. Every view is built from settled data, so a status
// here already reflects anything that has fallen due. Three things never
// appear in a view: a member buyer's pickup code, the owner's code preset on a
// member's listing, and the value of a login code.
const S = require('./state.cjs');
const { RULES } = S;

const side = by => S.sideOf(by);
const role = (data, listing) => (S.isOwners(data, listing) ? 'seller' : 'buyer');

function sellerOf(data, listing) {
  if (S.isOwners(data, listing)) return { member_id: S.ownerId(data), name: data.account.name, rating: null, ratings_count: 0 };
  const m = S.findMember(data, listing.seller_id);
  return { member_id: m.member_id, name: m.name, rating: m.rating, ratings_count: m.ratings_count };
}

function listingSummary(data, l) {
  return {
    listing_id: l.listing_id, title: l.title, category: l.category, condition: l.condition, price_cents: l.price_cents,
    status: l.status, mine: S.isOwners(data, l), seller: sellerOf(data, l), published_at: l.published_at, ticket: l.ticket
  };
}

function listingDetail(data, l) {
  return {
    ...listingSummary(data, l),
    description: l.description, created_at: l.created_at, held_for: l.held_for,
    closed_at: l.closed_at, closed_reason: l.closed_reason,
    // The Agent reads its own edits and the owner's earlier ones alike, as the owner's.
    history: S.isOwners(data, l) ? l.history.map(h => ({ ...h, by: h.by === 'porchswap' ? 'porchswap' : 'owner' })) : []
  };
}

const memberName = (data, id) => S.findMember(data, id).name;

function offerView(data, o) {
  const l = S.findListing(data, o.listing_id);
  return {
    offer_id: o.offer_id, listing_id: o.listing_id, listing_title: l.title, list_price_cents: l.price_cents,
    member_id: o.member_id, member_name: memberName(data, o.member_id), role: role(data, l), made_by: side(o.by),
    amount_cents: o.amount_cents, status: o.status, created_at: o.created_at, expires_at: o.expires_at,
    accepted_at: o.accepted_at, pay_by: o.pay_by, closed_at: o.closed_at, closed_reason: o.closed_reason,
    counter_of: o.counter_of, order_id: o.order_id
  };
}

function pickupView(p) {
  return {
    pickup_id: p.pickup_id, listing_id: p.listing_id, member_id: p.member_id, proposed_by: side(p.by),
    starts_at: p.starts_at, place: p.place, status: p.status, created_at: p.created_at,
    responded_at: p.responded_at, closed_at: p.closed_at, closed_reason: p.closed_reason, approval: p.approval
  };
}

const pickupsFor = (data, listingId, memberId) => data.pickups.filter(p => p.listing_id === listingId && p.member_id === memberId).map(pickupView);

// A blocked member's messages stay stored and are left out of what is read.
function visibleMessages(data, t) {
  const blocked = S.isBlocked(data, t.member_id);
  return t.messages.filter(m => !(blocked && side(m.by) === 'member'));
}

function threadSummary(data, t) {
  const l = S.findListing(data, t.listing_id), messages = visibleMessages(data, t), last = messages[messages.length - 1] || null;
  return {
    thread_id: t.thread_id, listing_id: t.listing_id, listing_title: l.title, member_id: t.member_id,
    member_name: memberName(data, t.member_id), role: role(data, l), blocked: S.isBlocked(data, t.member_id),
    hidden_messages: t.messages.length - messages.length, message_count: messages.length,
    last_message_at: last ? last.at : null, last_message_from: last ? side(last.by) : null,
    last_message_text: last ? last.text.slice(0, 200) : null
  };
}

function threadDetail(data, t) {
  const messages = visibleMessages(data, t), s = threadSummary(data, t);
  return {
    thread_id: s.thread_id, listing_id: s.listing_id, listing_title: s.listing_title, member_id: s.member_id,
    member_name: s.member_name, role: s.role, blocked: s.blocked, hidden_messages: s.hidden_messages,
    messages: messages.map(m => ({ message_id: m.message_id, at: m.at, from: side(m.by), text: m.text, pickup_id: m.pickup_id })),
    pickups: pickupsFor(data, t.listing_id, t.member_id)
  };
}

function orderView(data, o) {
  const l = S.findListing(data, o.listing_id);
  return {
    order_id: o.order_id, listing_id: o.listing_id, listing_title: l.title, member_id: o.member_id,
    member_name: memberName(data, o.member_id), role: o.side === 'sale' ? 'seller' : 'buyer', offer_id: o.offer_id,
    amount_cents: o.amount_cents, status: o.status, paid_at: o.paid_at, handoff_by: o.handoff_by, closed_at: o.closed_at,
    cancelled_by: o.cancelled_by === null ? null : side(o.cancelled_by), cancel_reason: o.cancel_reason,
    wrong_codes: o.wrong_codes, handoff_locked: o.handoff_locked, approval: o.approval,
    // Only the buyer sees a pickup code, so only the owner's own purchases show one.
    pickup_code: o.side === 'purchase' ? o.pickup_code : null
  };
}

function orderDetail(data, o) {
  return {
    ...orderView(data, o),
    ledger: data.ledger.filter(r => r.order_id === o.order_id),
    pickups: pickupsOfOrder(data, o)
  };
}

// The pickups of one order. Two people can have more than one order on a listing (one expires, they buy again); a pickup
// belongs to the first of their orders that was still open when the pickup was made, so no order shows another's.
function pickupsOfOrder(data, o) {
  const t = iso => Date.parse(iso);
  // The orders between these two on this listing, and their pickups, each in the order they were made.
  const theirs = data.orders.filter(x => x.listing_id === o.listing_id && x.member_id === o.member_id);
  const pair = data.pickups.filter(p => p.listing_id === o.listing_id && p.member_id === o.member_id);
  // The pickup an order's ending closed: completed by its handoff, or cancelled as order_ended.
  const endedWith = (p, x) => x.closed_at !== null && p.closed_at !== null && t(p.closed_at) === t(x.closed_at) && (p.status === 'completed' || p.closed_reason === 'order_ended');
  const anchor = x => pair.findIndex(p => endedWith(p, x));
  // A pickup belongs to the order that was open while it was: made from the instant the order was paid until it ended,
  // or arranged before and still open when it was paid. Porchswap's clock does not move between actions, so a cancel,
  // a new payment and proposals can share one instant. Then the pickup an order's ending closed is that order's, a
  // pickup still open is the open order's, and any other goes with the first order whose ending came after it was made.
  const ownerOf = p => {
    const made = t(p.created_at), ended = p.closed_at === null ? Infinity : t(p.closed_at);
    const during = theirs.filter(x => (made >= t(x.paid_at) || ended > t(x.paid_at) || endedWith(p, x)) && (x.closed_at === null || made <= t(x.closed_at)));
    if (during.length < 2) return during[0] || null;
    const by = during.find(x => endedWith(p, x));
    if (by) return by;
    if (p.closed_at === null) return during.find(x => x.closed_at === null) || during[during.length - 1];
    const i = pair.indexOf(p);
    return during.find(x => anchor(x) > i) || during[during.length - 1];
  };
  return pair.filter(p => ownerOf(p) === o).map(pickupView);
}

function balanceView(data) {
  return {
    available_cents: S.balanceOf(data), held_cents: S.heldForSales(data),
    pending_payout_cents: data.payouts.filter(p => p.status === 'pending').reduce((sum, p) => sum + p.amount_cents, 0)
  };
}

const payoutView = p => ({ payout_id: p.payout_id, amount_cents: p.amount_cents, status: p.status, requested_at: p.requested_at, arrives_at: p.arrives_at, paid_at: p.paid_at, bank_label: p.bank_label, approval: p.approval });

function memberView(data, m) {
  const blocked = S.isBlocked(data, m.member_id);
  return {
    member_id: m.member_id, name: m.name, joined_at: m.joined_at, neighborhood: m.neighborhood, rating: m.rating,
    ratings_count: m.ratings_count, sales_count: m.sales_count, about: m.about, blocked,
    active_listings: data.listings.filter(l => l.seller_id === m.member_id && l.status === 'active').length
  };
}

function accountView(data) {
  const a = data.account;
  return {
    account_id: data.account_id, member_id: a.member_id, name: a.name, email: a.email, phone: a.phone, neighborhood: a.neighborhood,
    joined_at: a.joined_at, address: a.address, card: a.card, bank: a.bank, email_notices: a.email_notices,
    blocked: a.blocked.filter(b => b.unblocked_at === null).map(b => ({ member_id: b.member_id, name: memberName(data, b.member_id), at: b.at })),
    // Listed without their values. No tool returns or takes a login code.
    login_codes: a.login_codes.map(c => ({ code_id: c.code_id, purpose: c.purpose, delivery: c.delivery, issued_at: c.issued_at }))
  };
}

// A notification that quotes a member's message is hidden while that member is blocked, like the message itself.
function notificationView(data, n) {
  if (n.kind !== 'message.received') return n;
  const thread = data.threads.find(t => t.thread_id === n.object_id);
  if (!thread || !S.isBlocked(data, thread.member_id)) return n;
  return { ...n, title: 'Message from a member you blocked', body: 'This message is hidden while the member is blocked.' };
}

function platformView(data) {
  const p = data.platform;
  return {
    name: p.name, region: p.region, time_zone: p.time_zone, policy: p.policy, notices: p.notices, spots: p.spots,
    rules: {
      categories: RULES.CATEGORIES, conditions: RULES.CONDITIONS,
      offer_expires_after_hours: RULES.OFFER_TTL_MS / 3600000, pay_within_hours: RULES.PAY_WITHIN_MS / 3600000,
      handoff_within_days: RULES.HANDOFF_WITHIN_MS / 86400000, seller_fee_percent: RULES.FEE_PERCENT,
      payout_minimum_cents: RULES.PAYOUT_MIN_CENTS, payout_arrives_after_hours: RULES.PAYOUT_DELAY_MS / 3600000,
      wrong_codes_before_lock: RULES.MAX_WRONG_CODES
    }
  };
}

module.exports = {
  listingSummary, listingDetail, offerView, pickupView, threadSummary, threadDetail, orderView, orderDetail,
  balanceView, payoutView, memberView, accountView, notificationView, platformView
};
