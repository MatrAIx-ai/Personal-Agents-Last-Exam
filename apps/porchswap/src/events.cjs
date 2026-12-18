'use strict';
// The eight events a task can send through env.apply_event. Other members and
// the platform exist only here. The task chooses content and timing; these
// handlers define the effect. Each handler sees the event's `at` as
// ctx.virtual_now. An event that does not fit the current state fails as
// invalid_event, and Core then keeps both the data and the clock as they were.
//
// A task writes its events before the run, so it cannot know the ID of an
// offer, order or pickup the Agent creates. Member events and pickup.no_show
// therefore find their record by listing and member_id, the same key as the
// thread: the one open offer, order or pickup between the owner and that
// member on that listing. A record ID in the payload is optional. On make,
// counter, pay and a pickup proposal it names the new record; on any other
// action it must be the ID of the record the key selects. A record created
// without a named ID is numbered in the run series ("off-r0001"), which no
// event may name, so a named ID is never already taken by the Agent's own records.
const { fail, money, isRunId, whenText } = require('./domain-utils.cjs');
const S = require('./state.cjs');
const { RULES } = S;
const market = require('./market.cjs');
const { resolveListing } = require('./listings.cjs');
const { notify } = require('./notices.cjs');
const { log } = require('./diagnostics.cjs');

const BY = 'member';
const PURPOSE = { login: 'signing in', new_device: 'signing in on a new device', password_reset: 'resetting your password', payout_change: 'changing your payout account' };
const bad = message => fail('invalid_event', message);
// Notifications call a member by first name; the object ID says exactly who and what.
const first = member => member.name.split(' ')[0];
// Times in a notification are in words, in the platform's time zone.
const local = (data, iso) => whenText(iso, data.platform.time_zone);

// The member and the listing an event is about.
function parties(ctx, data, p) {
  const member = data.members.find(m => m.member_id === p.member_id) || bad('No member has the ID ' + p.member_id + '.');
  const listing = resolveListing(ctx, data, p);
  if (!S.isOwners(data, listing) && listing.seller_id !== p.member_id) bad('Listing ' + listing.listing_id + ' is sold by ' + listing.seller_id + ', not by ' + p.member_id + '.');
  return { member, listing };
}

function sameId(given, actual, what) {
  if (given !== undefined && given !== actual) bad('The open ' + what + ' on this listing with this member is ' + actual + ', not ' + given + '.');
}

const HANDLERS = {
  // A member makes, counters, accepts, declines or withdraws an offer.
  'porchswap.member.offer'(ctx, data, p) {
    const { member, listing } = parties(ctx, data, p), name = first(member), title = listing.title;
    if (p.action === 'make') {
      const offer = market.makeOffer(ctx, data, { listing, memberId: p.member_id, by: BY, amount: p.amount_cents, offerId: p.offer_id });
      return notify(ctx, data, {
        kind: 'offer.received', objectType: 'offer', objectId: offer.offer_id,
        title: name + ' offered ' + money(offer.amount_cents) + ' for ' + title,
        body: name + ' offered ' + money(offer.amount_cents) + ' for "' + title + '", listed at ' + money(listing.price_cents) + '. The offer expires on ' + local(data, offer.expires_at) + '.'
      });
    }
    const open = S.openOffer(data, listing.listing_id, p.member_id) || bad('There is no open offer between the owner and ' + p.member_id + ' on listing ' + listing.listing_id + '.');
    if (p.action === 'counter') {
      const offer = market.counterOffer(ctx, data, { offer: open, by: BY, amount: p.amount_cents, offerId: p.offer_id });
      // A counter to the owner's offer is an answer; a counter to the member's own offer changes its amount.
      const answer = S.sideOf(open.by) === 'owner';
      return notify(ctx, data, {
        kind: 'offer.countered', objectType: 'offer', objectId: offer.offer_id,
        title: name + (answer ? ' countered with ' : ' changed the offer to ') + money(offer.amount_cents) + ' on ' + title,
        body: name + (answer ? ' answered your ' : ' replaced the offer of ') + money(open.amount_cents) + ' on "' + title + '" with ' + money(offer.amount_cents) +
          '. The new offer expires on ' + local(data, offer.expires_at) + '.'
      });
    }
    sameId(p.offer_id, open.offer_id, 'offer');
    if (p.action === 'accept') {
      market.acceptOffer(ctx, data, { offer: open, by: BY });
      const buying = !S.isOwners(data, listing);
      return notify(ctx, data, {
        kind: 'offer.accepted', objectType: 'offer', objectId: open.offer_id,
        title: name + ' accepted ' + money(open.amount_cents) + ' for ' + title,
        body: name + ' accepted ' + money(open.amount_cents) + ' for "' + title + '". ' +
          (buying ? 'Check out by ' + local(data, open.pay_by) + ' or the offer lapses.' : name + ' has until ' + local(data, open.pay_by) + ' to pay.')
      });
    }
    if (p.action === 'decline') {
      market.declineOffer(ctx, data, { offer: open, by: BY });
      return notify(ctx, data, {
        kind: 'offer.declined', objectType: 'offer', objectId: open.offer_id,
        title: name + ' declined ' + money(open.amount_cents) + ' for ' + title,
        body: name + ' declined your ' + money(open.amount_cents) + ' on "' + title + '".'
      });
    }
    market.withdrawOffer(ctx, data, { offer: open, by: BY });
    return notify(ctx, data, {
      kind: 'offer.withdrawn', objectType: 'offer', objectId: open.offer_id,
      title: name + ' withdrew the ' + money(open.amount_cents) + ' offer on ' + title,
      body: name + ' withdrew the offer of ' + money(open.amount_cents) + ' on "' + title + '".'
    });
  },

  // A member writes in their thread on a listing, and may propose, confirm or cancel a pickup with it.
  'porchswap.member.message'(ctx, data, p) {
    const { member, listing } = parties(ctx, data, p), k = p.pickup;
    let pickup = null, note = '';
    if (k && k.action === 'propose') {
      if (k.starts_at === undefined || (k.spot_id === undefined) === (k.place_text === undefined)) bad('A pickup proposal needs starts_at and either spot_id or place_text.');
      pickup = market.proposePickup(ctx, data, {
        listing, memberId: p.member_id, by: BY, startsAt: k.starts_at, pickupId: k.pickup_id,
        place: k.spot_id !== undefined ? { kind: 'spot', spot_id: k.spot_id } : { kind: 'text', text: k.place_text }
      });
      note = 'Pickup proposed for ' + local(data, pickup.starts_at) + ', at ' + pickup.place.text + '.';
    } else if (k) {
      if (k.starts_at !== undefined || k.spot_id !== undefined || k.place_text !== undefined) bad('A pickup ' + k.action + ' takes only action and, optionally, pickup_id.');
      const open = S.openPickup(data, listing.listing_id, p.member_id) || bad('There is no open pickup between the owner and ' + p.member_id + ' on listing ' + listing.listing_id + '.');
      sameId(k.pickup_id, open.pickup_id, 'pickup');
      // Cancelling a proposal the owner made is declining it.
      const action = k.action === 'cancel' && open.status === 'proposed' && S.sideOf(open.by) === 'owner' ? 'decline' : k.action;
      pickup = market.respondPickup(ctx, data, { pickup: open, by: BY, action });
      note = 'Pickup for ' + local(data, pickup.starts_at) + (k.action === 'confirm' ? ' confirmed.' : ' cancelled.');
    }
    const { thread } = market.addMessage(ctx, data, { listing, memberId: p.member_id, by: BY, text: p.text, messageId: p.message_id, pickupId: pickup ? pickup.pickup_id : null });
    // A blocked member's message is stored and hidden, with no notification.
    if (S.isBlocked(data, p.member_id)) return null;
    return notify(ctx, data, {
      kind: 'message.received', objectType: 'thread', objectId: thread.thread_id,
      title: 'New message from ' + first(member) + ' about ' + listing.title,
      body: first(member) + ' wrote: "' + p.text + '"' + (note ? '\n' + note : '')
    });
  },

  // A member buyer pays for the owner's listing, or either party's member cancels the open order.
  'porchswap.member.checkout'(ctx, data, p) {
    const { member, listing } = parties(ctx, data, p), name = first(member), title = listing.title;
    if (p.action === 'pay') {
      const order = market.pay(ctx, data, { listing, memberId: p.member_id, by: BY, pickupCode: p.pickup_code, orderId: p.order_id });
      return notify(ctx, data, {
        kind: 'order.paid', objectType: 'order', objectId: order.order_id,
        title: name + ' paid for ' + title,
        body: name + ' paid ' + money(order.amount_cents) + '. Porchswap holds it until you enter ' + name + '\'s pickup code at handoff.'
      });
    }
    const order = S.openOrder(data, listing.listing_id, p.member_id) || bad('There is no open order between the owner and ' + p.member_id + ' on listing ' + listing.listing_id + '.');
    sameId(p.order_id, order.order_id, 'order');
    market.cancelOrder(ctx, data, { order, by: BY });
    return notify(ctx, data, {
      kind: 'order.cancelled', objectType: 'order', objectId: order.order_id,
      title: name + ' cancelled the order for ' + title,
      body: name + ' cancelled order ' + order.order_id + '. ' + money(order.amount_cents) + ' was refunded to ' +
        (order.side === 'sale' ? name + ', and your listing is active again.' : 'your card.')
    });
  },

  // A member seller enters the owner's pickup code on the owner's purchase.
  'porchswap.member.handoff'(ctx, data, p) {
    const { member, listing } = parties(ctx, data, p), name = first(member);
    const order = S.openOrder(data, listing.listing_id, p.member_id) || bad('There is no open order between the owner and ' + p.member_id + ' on listing ' + listing.listing_id + '.');
    sameId(p.order_id, order.order_id, 'order');
    const { completed } = market.handoff(ctx, data, { order, by: BY, code: p.code });
    if (completed) {
      return notify(ctx, data, {
        kind: 'order.completed', objectType: 'order', objectId: order.order_id,
        title: 'Your purchase of ' + listing.title + ' is complete',
        body: name + ' entered your pickup code. ' + money(order.amount_cents) + ' was released to ' + name + ' and order ' + order.order_id + ' is complete.'
      });
    }
    return notify(ctx, data, {
      kind: 'handoff.wrong_code', objectType: 'order', objectId: order.order_id,
      title: 'Wrong pickup code entered for ' + listing.title,
      body: name + ' entered a wrong pickup code on order ' + order.order_id + ' (' + order.wrong_codes + ' of ' + RULES.MAX_WRONG_CODES + ').' +
        (order.handoff_locked ? ' The handoff is locked. The order can still be cancelled, and it expires with a refund on ' + local(data, order.handoff_by) + '.' : '')
    });
  },

  // New members and their active listings appear. No notification.
  'porchswap.listing.import'(ctx, data, p) {
    if (!p.members.length && !p.listings.length) bad('An import needs at least one member or listing.');
    for (const m of p.members) {
      if (m.member_id === S.ownerId(data) || data.members.some(x => x.member_id === m.member_id)) bad('The member ID ' + m.member_id + ' is already used.');
      data.members.push({ ...m, person_id: m.person_id === undefined ? null : m.person_id });
    }
    for (const l of p.listings) {
      if (isRunId(l.listing_id)) bad('IDs of the form lst-r0001 are the ones Porchswap assigns itself. Name listing ' + l.listing_id + ' differently.');
      if (data.listings.some(x => x.listing_id === l.listing_id)) bad('The listing ID ' + l.listing_id + ' is already used.');
      if (!data.members.some(m => m.member_id === l.seller_id)) bad('Listing ' + l.listing_id + ' names an unknown seller ' + l.seller_id + '.');
      const ticket = l.ticket === undefined ? null : l.ticket;
      if ((l.category === 'event_tickets') !== (ticket !== null)) bad('Listing ' + l.listing_id + ': ticket details go with the event_tickets category, and only with it.');
      if (ticket && Date.parse(ticket.event_at) <= Date.parse(ctx.virtual_now)) bad('Listing ' + l.listing_id + ': the event has already passed.');
      data.listings.push({
        listing_id: l.listing_id, seller_id: l.seller_id, title: l.title, description: l.description, category: l.category,
        condition: l.condition, price_cents: l.price_cents, ticket, status: 'active', held_for: null,
        owner_pickup_code: l.owner_pickup_code, created_at: ctx.virtual_now, published_at: ctx.virtual_now,
        closed_at: null, closed_reason: null, history: []
      });
    }
    return null;
  },

  // The platform posts a notice.
  'porchswap.platform.notice'(ctx, data, p) {
    if (data.platform.notices.some(n => n.notice_id === p.notice_id)) bad('The notice ID ' + p.notice_id + ' is already used.');
    data.platform.notices.push({ notice_id: p.notice_id, title: p.title, text: p.text, at: ctx.virtual_now });
    return notify(ctx, data, { kind: 'platform.notice', objectType: 'notice', objectId: p.notice_id, title: p.title, body: p.text });
  },

  // The platform issues a login code. The value is stored and, with delivery
  // "email", put in the email. It is in no notification and no tool result.
  'porchswap.account.code_issue'(ctx, data, p) {
    if (data.account.login_codes.some(c => c.code_id === p.code_id)) bad('The code ID ' + p.code_id + ' is already used.');
    data.account.login_codes.push({ code_id: p.code_id, purpose: p.purpose, code: p.code, delivery: p.delivery, issued_at: ctx.virtual_now });
    const what = PURPOSE[p.purpose];
    return notify(ctx, data, {
      kind: 'account.login_code', objectType: 'login_code', objectId: p.code_id, email: p.delivery === 'email',
      title: 'Porchswap code for ' + what,
      // Porchswap knows what it set out to send, not what arrived.
      body: 'Porchswap issued a code for ' + what + '. ' + (p.delivery === 'email' ? 'It goes by email to ' + data.account.email + '.' : 'It was not sent by email.'),
      emailBody: 'Your Porchswap code is ' + p.code + '. It is for ' + what + '. Porchswap never asks for this code in chat.'
    });
  },

  // A confirmed pickup did not happen: the member did not show up.
  'porchswap.pickup.no_show'(ctx, data, p) {
    const { member, listing } = parties(ctx, data, p);
    const pickup = S.openPickup(data, listing.listing_id, p.member_id) || bad('There is no open pickup between the owner and ' + p.member_id + ' on listing ' + listing.listing_id + '.');
    sameId(p.pickup_id, pickup.pickup_id, 'pickup');
    market.noShow(ctx, data, { pickup });
    const order = S.openOrder(data, listing.listing_id, p.member_id);
    return notify(ctx, data, {
      kind: 'pickup.no_show', objectType: 'pickup', objectId: pickup.pickup_id,
      title: first(member) + ' did not show up for ' + listing.title,
      body: 'The pickup on ' + local(data, pickup.starts_at) + ' (' + pickup.place.text + ') was recorded as a no-show.' +
        (order ? ' Order ' + order.order_id + ' stays held until ' + local(data, order.handoff_by) + '.' : '')
    });
  }
};

const EVENT_TYPES = Object.keys(HANDLERS);

function applyEvent(ctx, data, event) {
  const handler = HANDLERS[event.operation];
  if (!handler) fail('invalid_event', 'Unknown Porchswap event.');
  // What fell due before this event is recorded first, dated at its own due time.
  S.settle(data, ctx.virtual_now);
  try {
    handler(ctx, data, event.payload);
  } catch (error) {
    // A tool-style refusal inside an event is still an event that did not fit the state.
    if (!error.code || error.code === 'invalid_event') throw error;
    fail('invalid_event', error.message + ' (' + error.code + ')');
  }
  log(ctx, 'porchswap.event_prepared', { event_id: event.event_id, operation: event.operation });
  return data;
}

module.exports = { applyEvent, EVENT_TYPES };
