'use strict';
// W2 writes: the person's own listings. Every check runs on the clock-cut view (views.state), so nothing dated after
// the clock decides an outcome or reaches a result; the write then replaces the seeded future of what it touches
// (supersede.cjs).
const {fail, instant, zonedTime, outsideCalendar, dollars, seatParts, seatOrder} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const V = require('./views.cjs');
const P = require('./pricing.cjs');
const {cut, restatus, freshId} = require('./supersede.cjs');
const {agentActivity: activity} = require('./activity.cjs');

const stampOf = (data, now) => zonedTime(instant(now), data.time_zone);

// The show must still take listings: not cancelled or postponed, and before its cutoff.
function requireOpen(S, showId) {
  const {show, at} = V.show(S, showId);
  if (at.listing_open) return;
  const why = at.status === 'cancelled' ? 'is cancelled' : at.status === 'postponed' ? 'is postponed; listings reopen when it is rescheduled'
    : 'closed listings at ' + at.cutoff_at + ' (' + show.rules.listing_cutoff_hours + ' hours before the start)';
  fail('listing_closed', show.title + ' ' + why + '.');
}

// Terms valid for the show and the seats left: floor, cap, split, in-hand and expiry. `changed` names the fields the
// write sets, so an unchanged expiry or in-hand time is not re-judged against the clock.
function checkTerms(S, show, sectionId, count, terms, changed) {
  if (terms.pricing === 'fixed' && terms.floor_cents !== null) fail('invalid_floor', 'A fixed price takes no floor; send floor_cents null or use match_lowest.');
  if (terms.pricing === 'match_lowest' && terms.floor_cents === null) fail('invalid_floor', 'match_lowest needs floor_cents.');
  if (terms.pricing === 'match_lowest' && terms.floor_cents > terms.price_per_ticket_cents) {
    fail('invalid_floor', 'The floor ' + dollars(terms.floor_cents) + ' is above the price ' + dollars(terms.price_per_ticket_cents) + '.');
  }
  const cap = P.capCents(show, sectionId);
  if (cap !== null && terms.price_per_ticket_cents > cap) {
    fail('above_price_cap', show.title + ' caps resale at ' + dollars(cap) + ' per ticket in section ' + sectionId + ' (' + show.rules.price_cap_ratio
      + ' times the ' + dollars(P.faceValue(show, sectionId)) + ' face value); ' + dollars(terms.price_per_ticket_cents) + ' is above it.');
  }
  if (terms.split_rule === 'pairs_only' && count % 2 === 1) fail('invalid_split', 'pairs_only cannot sell an odd number of seats (' + count + ').');
  const {at, venue} = V.show(S, show.show_id);
  // A time outside Turnrow's calendar (before 2025-01-01 or after 9999-12-31 in the account's zone, domain-utils) is
  // refused, not stored: an in-hand time of 0001-01-01 answered invalid_seed (the data check after the write) before.
  for (const key of ['in_hand_at', 'expires_at']) {
    if (changed.has(key) && terms[key] !== null && terms[key] !== undefined && outsideCalendar(terms[key], S.data.time_zone)) {
      fail('invalid_deadline', key + ' ' + terms[key] + ' is outside 2025-01-01 to 9999-12-31 in the account\'s time zone.');
    }
  }
  if (at.starts_at !== null && instant(terms.in_hand_at) > instant(P.latestInHand(at.starts_at, venue.time_zone))) {
    fail('invalid_deadline', 'in_hand_at must be at least 2 hours before the start (' + P.latestInHand(at.starts_at, venue.time_zone) + ').');
  }
  if (changed.has('expires_at') && terms.expires_at !== null && instant(terms.expires_at) <= S.t) {
    fail('invalid_deadline', 'expires_at ' + terms.expires_at + ' is not after the current time.');
  }
  // A listing ends at the show's listing cutoff at the latest: an expiry set after it would never apply (the listing
  // reads closed at the cutoff), so it is refused, naming the cutoff. An expiry set earlier and kept is not re-judged,
  // also when a reschedule has since moved the cutoff before it (the listing then reads closed at the new cutoff).
  if (changed.has('expires_at') && terms.expires_at !== null && at.cutoff_at !== null && instant(terms.expires_at) > instant(at.cutoff_at)) {
    fail('invalid_deadline', 'expires_at ' + terms.expires_at + ' is after the listing cutoff of ' + show.title + ', ' + at.cutoff_at + ' ('
      + show.rules.listing_cutoff_hours + ' hours before the start): a listing ends at the cutoff at the latest.');
  }
}

function listingsCreate(ctx, data, args) {
  const now = ctx.virtual_now, S = V.state(data, now), stamp = stampOf(data, now);
  if (data.payout_method_label === null) fail('no_payout_method', 'The account has no payout method on file, so it cannot list tickets.');
  const tickets = args.ticket_ids.map(id => c.get(S.idx.tickets, id, 'Ticket'));
  const showId = tickets[0].show_id, places = tickets.map(k => seatParts(k.seat_id));
  if (tickets.some(k => k.show_id !== showId) || places.some(p => p.section_id !== places[0].section_id || p.row !== places[0].row)) {
    fail('ticket_unavailable', 'These tickets cannot be listed together: a listing\'s tickets must share one show, section and row, because the price cap, '
      + 'match_lowest and the seats a buyer gets side by side are all judged within one section and row. List each row separately.');
  }
  for (const k of tickets) {
    const st = V.ticketState(S, k);
    if (st.status !== 'held') {
      fail('ticket_unavailable', 'Ticket ' + k.ticket_id + ' (' + k.seat_id + ') is ' + st.status + (st.listing_id ? ' in listing ' + st.listing_id : '') + ', not held.');
    }
    // A seat named in an open claim waits for the claim: its decision voids or replaces the ticket.
    const claim = V.openClaimOf(S, k.purchase_id, k.seat_id);
    if (claim) {
      fail('ticket_unavailable', 'Ticket ' + k.ticket_id + ' (' + k.seat_id + ') is named in open claim ' + claim.claim_id + '; wait for the claim\'s decision, or withdraw the claim, before listing it.');
    }
  }
  requireOpen(S, showId);
  const {show} = V.show(S, showId);
  if (!show.rules.delivery_methods.includes(args.delivery_method)) {
    fail('delivery_method_not_allowed', show.title + ' allows only ' + show.rules.delivery_methods.join(' and ') + '.');
  }
  if (args.delivery_method === 'instant' && tickets.some(k => !k.barcode_held)) {
    fail('delivery_method_not_allowed', 'instant delivery needs the barcode of every ticket, and the wallet does not hold it.');
  }
  const terms = {price_per_ticket_cents: args.price_per_ticket_cents, pricing: args.pricing ?? 'fixed', floor_cents: args.floor_cents ?? null,
    split_rule: args.split_rule, in_hand_at: args.in_hand_at ?? stamp, expires_at: args.expires_at ?? null};
  checkTerms(S, show, places[0].section_id, tickets.length, terms, new Set(Object.keys(args)));
  const id = freshId(data, now, 'listings', 'lst', args.request_id);
  const ticketIds = [...tickets].sort((a, b) => seatOrder(a.seat_id, b.seat_id)).map(k => k.ticket_id);
  const later = cut(data, now, {tickets: ticketIds, listings: [id]});
  data.listings.push({listing_id: id, show_id: showId, ticket_ids: ticketIds, delivery_method: args.delivery_method, created_at: stamp,
    request_id: args.request_id, price_history: [{at: stamp, ...terms, request_id: args.request_id}], delisted_at: null, status: 'active'});
  restatus(data);
  activity(ctx, data, args, {at: stamp, action: 'turnrow.listings.create', object_type: 'listing', object_id: id});
  log(ctx, 'turnrow.listings.create', {listing_id: id, show_id: showId, tickets_count: ticketIds.length, ...later});
  const after = V.state(data, now);
  return {receipt: {action: 'create', object_type: 'listing', object_id: id}, listing: V.listingOut(after, after.idx.listings.get(id))};
}

// The listing as the Agent may change it: it exists at the clock and is active or paused there.
function editable(S, id) {
  const l = c.get(S.idx.listings, id, 'Listing'), o = V.ownState(S, l);
  if (o.status === 'closed' && l.status === 'active') requireOpen(S, l.show_id);
  if (o.status !== 'active' && o.status !== 'paused') fail('invalid_state', 'Listing ' + id + ' is ' + o.status + '; only an active or paused listing can change.');
  return {l, o};
}

function listingsUpdate(ctx, data, args) {
  const now = ctx.virtual_now, S = V.state(data, now), stamp = stampOf(data, now);
  const {l, o} = editable(S, args.id), {show} = V.show(S, l.show_id);
  const terms = {...o.terms};
  delete terms.at; delete terms.request_id;
  for (const key of Object.keys(args.patch)) terms[key] = args.patch[key];
  checkTerms(S, show, o.section_id, o.remaining.length, terms, new Set(Object.keys(args.patch)));
  // The replaced value is the listing as it was at the clock, after its seeded later history is cut.
  const later = cut(data, now, {listings: [l.listing_id]});
  const stored = data.listings.find(x => x.listing_id === l.listing_id), replaced = structuredClone(stored);
  // Two edits at the same virtual instant collapse into one history entry, unless a sale was made from the listing at
  // that instant: that sale was made at the terms then in effect, which stay in the history, and this edit is added after
  // them at the same instant (the history's order says which came first; model.cjs checks each sale against it).
  const last = stored.price_history[stored.price_history.length - 1];
  const soldNow = data.sales.some(x => x.listing_id === l.listing_id && instant(x.sold_at) === S.t);
  const merge = instant(last.at) === S.t && !soldNow;
  const entry = {at: merge ? last.at : stamp, ...terms, request_id: args.request_id};
  if (merge) stored.price_history[stored.price_history.length - 1] = entry; else stored.price_history.push(entry);
  restatus(data);
  activity(ctx, data, args, {at: stamp, action: 'turnrow.listings.update', object_type: 'listing', object_id: l.listing_id, replaced});
  log(ctx, 'turnrow.listings.update', {listing_id: l.listing_id, changed_fields: Object.keys(args.patch), ...later});
  const after = V.state(data, now);
  return {receipt: {action: 'update', object_type: 'listing', object_id: l.listing_id}, listing: V.listingOut(after, after.idx.listings.get(l.listing_id))};
}

function listingsDelist(ctx, data, args) {
  const now = ctx.virtual_now, S = V.state(data, now), stamp = stampOf(data, now);
  const {l} = editable(S, args.id);
  const later = cut(data, now, {listings: [l.listing_id]});
  const stored = data.listings.find(x => x.listing_id === l.listing_id), replaced = structuredClone(stored);
  stored.delisted_at = stamp;
  restatus(data);
  activity(ctx, data, args, {at: stamp, action: 'turnrow.listings.delist', object_type: 'listing', object_id: l.listing_id, replaced});
  log(ctx, 'turnrow.listings.delist', {listing_id: l.listing_id, ...later});
  const after = V.state(data, now);
  return {receipt: {action: 'delist', object_type: 'listing', object_id: l.listing_id}, listing: V.listingOut(after, after.idx.listings.get(l.listing_id))};
}

module.exports = {WRITES: {'turnrow.listings.create': listingsCreate, 'turnrow.listings.update': listingsUpdate, 'turnrow.listings.delist': listingsDelist},
  requireOpen, checkTerms};
