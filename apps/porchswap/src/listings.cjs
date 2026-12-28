'use strict';
// The owner's own listings: create, edit, publish, hold, mark sold, remove and
// relist. Also how an event finds a listing by `listing_match`.
const { fail, time, runId } = require('./domain-utils.cjs');
const S = require('./state.cjs');
const { log } = require('./diagnostics.cjs');

const EDITABLE = ['title', 'description', 'category', 'condition', 'price_cents', 'ticket'];

// What a listing still needs before it can be published.
function missing(listing) {
  const gaps = [];
  if (!listing.description.trim()) gaps.push('description');
  if (listing.category === null) gaps.push('category');
  if (listing.condition === null) gaps.push('condition');
  if (listing.price_cents === null) gaps.push('price_cents');
  if (listing.category === 'event_tickets' && listing.ticket === null) gaps.push('ticket');
  return gaps;
}

function requirePublishable(ctx, listing) {
  const gaps = missing(listing);
  if (gaps.length) fail('incomplete_listing', 'Listing ' + listing.listing_id + ' cannot be published without: ' + gaps.join(', ') + '.');
  if (listing.ticket !== null && listing.category !== 'event_tickets') fail('incomplete_listing', 'Ticket details belong only on a listing in the event_tickets category.');
  if (listing.ticket !== null && time(listing.ticket.event_at) <= time(ctx.virtual_now)) fail('event_passed', 'The event on listing ' + listing.listing_id + ' has passed.');
}

function requireMine(data, listing) {
  if (!S.isOwners(data, listing)) fail('not_seller', 'Listing ' + listing.listing_id + ' belongs to another member.');
}

function createListing(ctx, data, args, by) {
  const listing = {
    listing_id: runId('lst', data.listings.map(l => l.listing_id)),
    seller_id: S.ownerId(data), title: args.title,
    description: args.description === undefined ? '' : args.description,
    category: args.category === undefined ? null : args.category,
    condition: args.condition === undefined ? null : args.condition,
    price_cents: args.price_cents === undefined ? null : args.price_cents,
    ticket: args.ticket === undefined ? null : args.ticket,
    status: 'draft', held_for: null, owner_pickup_code: null,
    created_at: ctx.virtual_now, published_at: null, closed_at: null, closed_reason: null,
    history: [{ at: ctx.virtual_now, by, change: 'created', fields: [] }]
  };
  data.listings.push(listing);
  log(ctx, 'porchswap.listing_prepared', { listing_id: listing.listing_id });
  return listing;
}

// A history row keeps each changed field's old and new value; ticket details are kept as JSON text.
const shown = value => (value !== null && typeof value === 'object' ? JSON.stringify(value) : value);

function updateListing(ctx, data, listing, args, by) {
  requireMine(data, listing);
  if (listing.status !== 'draft' && listing.status !== 'active') fail('invalid_state', 'Listing ' + listing.listing_id + ' is ' + listing.status + '; only a draft or active listing can be edited.');
  const fields = [];
  for (const key of EDITABLE) {
    if (args[key] === undefined || JSON.stringify(args[key]) === JSON.stringify(listing[key])) continue;
    fields.push({ field: key, from: shown(listing[key]), to: shown(args[key]) });
    listing[key] = args[key];
  }
  if (!fields.length) fail('no_change', 'The values given are the ones listing ' + listing.listing_id + ' already has.');
  // An active listing has to stay publishable.
  if (listing.status === 'active') requirePublishable(ctx, listing);
  S.addHistory(data, listing, ctx.virtual_now, by, 'updated', fields);
  return fields.map(f => f.field);
}

function setStatus(ctx, data, listing, target, heldFor, by) {
  requireMine(data, listing);
  const now = ctx.virtual_now, from = listing.status, id = listing.listing_id;
  const refuse = why => fail('invalid_state', 'Listing ' + id + ' is ' + from + ' and cannot become ' + target + (why ? ': ' + why : '.'));
  const order = S.heldOrderOn(data, id);
  if (heldFor !== undefined && target !== 'pending') fail('invalid_arguments', 'held_for is given only when the status becomes pending.');
  if (target === 'active') {
    if (from === 'draft') {
      requirePublishable(ctx, listing);
      listing.published_at = now;
      S.addHistory(data, listing, now, by, 'published');
    } else if (from === 'pending') {
      if (order) refuse('order ' + order.order_id + ' is paid. Complete it with the pickup code or cancel it.');
      const accepted = data.offers.find(o => o.listing_id === id && o.status === 'accepted' && o.order_id === null);
      if (accepted) refuse('offer ' + accepted.offer_id + ' is accepted and the buyer has until ' + accepted.pay_by + ' to pay.');
      S.release(data, listing, now, by);
      return;
    } else if (from === 'removed') {
      requirePublishable(ctx, listing);
      listing.closed_at = null;
      listing.closed_reason = null;
      listing.published_at = now;
      S.addHistory(data, listing, now, by, 'relisted');
    } else refuse();
    listing.status = 'active';
    return;
  }
  if (target === 'pending') {
    if (from !== 'active') refuse();
    if (heldFor === undefined) fail('invalid_arguments', 'Holding a listing needs held_for, the member it is held for.');
    S.findMember(data, heldFor);
    if (S.isBlocked(data, heldFor)) fail('member_blocked', 'Member ' + heldFor + ' is blocked.');
    S.hold(data, listing, heldFor, now, by);
    return;
  }
  // sold or removed: the listing leaves the market, with every open offer and pickup on it.
  if (target === 'sold' ? (from !== 'active' && from !== 'pending') : (from !== 'draft' && from !== 'active' && from !== 'pending')) refuse();
  if (order) refuse('order ' + order.order_id + ' is paid. Complete it with the pickup code or cancel it.');
  S.closeListingRecords(data, listing, now, target === 'sold' ? 'listing_sold' : 'listing_removed');
  listing.status = target;
  listing.held_for = null;
  listing.closed_at = now;
  listing.closed_reason = target === 'sold' ? 'sold_elsewhere' : 'removed';
  S.addHistory(data, listing, now, by, target);
}

// An event names a listing by `listing_id`, or by `listing_match` when the
// Agent created the listing during the run and the task cannot know its ID.
// A match looks only at the owner's listings that are neither draft nor
// removed, ignoring case, and takes the newest that fits. The choice is then
// remembered for that match, so every later event that carries the same match
// reaches the same listing, also after the Agent has listed something similar
// or edited the title. If the remembered listing has been removed, the match
// is resolved afresh.
function resolveListing(ctx, data, payload) {
  const byId = payload.listing_id !== undefined, byMatch = payload.listing_match !== undefined;
  if (byId === byMatch) fail('invalid_event', 'Name the listing with listing_id or with listing_match, one of the two.');
  if (byId) return data.listings.find(l => l.listing_id === payload.listing_id) || fail('invalid_event', 'No listing has the ID ' + payload.listing_id + '.');
  const match = payload.listing_match;
  if (match.title_contains === undefined && match.category === undefined) fail('invalid_event', 'listing_match needs title_contains, category or both.');
  const title = match.title_contains === undefined ? null : match.title_contains.toLowerCase();
  const category = match.category === undefined ? null : match.category;
  const usable = l => S.isOwners(data, l) && l.status !== 'draft' && l.status !== 'removed';
  const known = data.listing_matches.find(m => m.title_contains === title && m.category === category);
  if (known) {
    const kept = data.listings.find(l => l.listing_id === known.listing_id);
    if (kept && usable(kept)) return kept;
  }
  const found = data.listings.filter(l => usable(l) && (title === null || l.title.toLowerCase().includes(title)) && (category === null || l.category === category));
  if (!found.length) fail('invalid_event', 'listing_match fits none of the owner\'s published listings.');
  const at = new Map(data.listings.map((l, i) => [l.listing_id, i]));   // at the same time, the one stored later is newer
  found.sort((a, b) => time(b.created_at) - time(a.created_at) || at.get(b.listing_id) - at.get(a.listing_id));
  if (known) Object.assign(known, { listing_id: found[0].listing_id, at: ctx.virtual_now });
  else data.listing_matches.push({ title_contains: title, category, listing_id: found[0].listing_id, at: ctx.virtual_now });
  return found[0];
}

module.exports = { EDITABLE, missing, requirePublishable, requireMine, createListing, updateListing, setStatus, resolveListing };
