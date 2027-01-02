'use strict';
// Agent business tools. Every tool sees only what exists at the run clock (catalog.visible): a record dated later is
// absent from lists, counts and search, and not_found by ID; later state reads as it was at the clock. The acting
// person is the bound account holder (data.owner_person_id); no tool takes a person as an argument.
const {fail, instant, localDate, validDate, person, seatParts, seatOrder} = require('./domain-utils.cjs');
const c = require('./catalog.cjs');
const V = require('./views.cjs');
const P = require('./pricing.cjs');
const listings = require('./listings.cjs');

// Case- and accent-insensitive word-start matching, as in the other PALE Apps.
const fold = value => String(value).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const words = value => fold(value).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const matches = (query, fields) => {
  const terms = words(query || ''), haystack = words(fields.join(' '));
  return terms.every(term => haystack.some(word => word.startsWith(term)));
};
// from and to are inclusive calendar dates in the account's time zone.
function inRange(S, value, args) {
  for (const key of ['from', 'to']) if (args[key] !== undefined && !validDate(args[key])) fail('invalid_arguments', key + ' ' + args[key] + ' is not a calendar date.');
  const day = localDate(value, S.data.time_zone);
  return (args.from === undefined || day >= args.from) && (args.to === undefined || day <= args.to);
}
// Newest first. Records at one instant (an unmoved clock) come in the reverse of the order they were stored: handlers
// only append, and the clock rule keeps the order, so the last one made comes first, whatever its ID.
const newestFirst = (list, key) => list.map((r, i) => [r, i]).sort(([a, i], [b, j]) => instant(b[key]) - instant(a[key]) || j - i).map(([r]) => r);

// ---- W1 shows, venues and resale rules ----
function showsSearch(S, args) {
  if (args.venue_id !== undefined) c.get(S.idx.venues, args.venue_id, 'Venue');
  const found = S.data.shows.map(s => ({s, v: V.show(S, s.show_id)})).filter(({s, v}) => {
    const start = v.at.starts_at ?? s.starts_at;
    return matches(args.query, [s.title, s.performer, v.venue.name]) && (args.city === undefined || fold(v.venue.city) === fold(args.city))
      && (args.kind === undefined || s.kind === args.kind) && (args.venue_id === undefined || s.venue_id === args.venue_id)
      && (args.status === undefined || v.at.status === args.status) && inRange(S, start, args);
  }).sort((a, b) => instant(a.v.at.starts_at ?? a.s.starts_at) - instant(b.v.at.starts_at ?? b.s.starts_at) || a.s.show_id.localeCompare(b.s.show_id));
  // Pages: offset skips that many matches; next_offset is where the next page starts, or null after the last one.
  const offset = args.offset ?? 0, page = found.slice(offset, offset + (args.limit ?? 20));
  return {total: found.length, shows: page.map(({s}) => V.showSummary(S, s)), next_offset: offset + page.length < found.length ? offset + page.length : null};
}
const showsGet = (S, args) => ({show: V.showFull(S, c.get(S.idx.shows, args.show_id, 'Show'))});
function venuesGet(S, args) {
  const venue = c.get(S.idx.venues, args.venue_id, 'Venue');
  if (args.section_id !== undefined && !venue.sections.some(s => s.section_id === args.section_id)) {
    fail('not_found', 'Section ' + args.section_id + ' does not exist in ' + venue.name + '.');
  }
  return {venue: V.venueOut(venue, args.section_id)};
}

// ---- W2 wallet and listings ----
function walletList(S, args) {
  if (args.show_id !== undefined) c.get(S.idx.shows, args.show_id, 'Show');
  const start = k => {const v = V.show(S, k.show_id); return instant(v.at.starts_at ?? v.show.starts_at);};
  const tickets = S.data.wallet.filter(k => args.show_id === undefined || k.show_id === args.show_id).map(k => V.ticketOut(S, k))
    .filter(k => args.status === undefined || args.status.includes(k.status));
  const byTicket = new Map(S.data.wallet.map(k => [k.ticket_id, k]));
  tickets.sort((a, b) => start(byTicket.get(a.ticket_id)) - start(byTicket.get(b.ticket_id)) || a.show_id.localeCompare(b.show_id) || seatOrder(a.seat_id, b.seat_id));
  return {tickets};
}
function myListingsList(S, args) {
  if (args.show_id !== undefined) c.get(S.idx.shows, args.show_id, 'Show');
  const out = newestFirst(S.data.listings.filter(l => (args.show_id === undefined || l.show_id === args.show_id) && inRange(S, l.created_at, args)), 'created_at')
    .map(l => V.listingOut(S, l)).filter(l => args.status === undefined || args.status.includes(l.status));
  return {listings: out};
}
function offerOf(S, listingId) {
  if (S.idx.market.has(listingId)) return V.offer(S, 'market', S.idx.market.get(listingId));
  return V.offer(S, 'own', c.get(S.idx.listings, listingId, 'Listing'));
}
// Cheapest first. At one all-in price the person's own listings come first, in the order they were made (their IDs hash
// the request), then other fans' listings by listing ID (given by the seed or by Infra).
function listingsSearch(S, args) {
  c.get(S.idx.shows, args.show_id, 'Show');
  const made = new Map(S.data.listings.map((l, i) => [l.listing_id, i]));
  const tie = (a, b) => a.kind !== b.kind ? (a.kind === 'own' ? -1 : 1)
    : a.kind === 'own' ? made.get(a.record.listing_id) - made.get(b.record.listing_id) : a.record.listing_id.localeCompare(b.record.listing_id);
  const found = V.buyable(S, args.show_id).filter(o => {
    const allowed = P.quantities(o.split, o.seats.length), seats = args.quantity === undefined ? o.seats : P.allocate(o.seats, args.quantity);
    return (args.quantity === undefined || allowed.includes(args.quantity)) && (args.section_ids === undefined || args.section_ids.includes(o.section_id))
      && (args.max_all_in_per_ticket_cents === undefined || o.all_in <= args.max_all_in_per_ticket_cents) && (!args.adjacent_only || P.adjacent(seats));
  }).sort((a, b) => a.all_in - b.all_in || tie(a, b));
  // Pages, as in shows.search: offset skips that many matches; next_offset is where the next page starts, or null.
  const offset = args.offset ?? 0, page = found.slice(offset, offset + (args.limit ?? 50));
  return {total: found.length, listings: page.map(o => V.offerOut(S, o, args.quantity)), next_offset: offset + page.length < found.length ? offset + page.length : null};
}
const listingsGet = (S, args) => ({listing: V.offerOut(S, offerOf(S, args.listing_id), args.quantity)});

// fees.preview: what the matching write would charge, pay and refuse now, without writing.
function feesPreview(S, args) {
  const problems = new Set(), fees = S.fees;
  if (args.side === 'buy') {
    if (args.listing_id === undefined || args.quantity === undefined) fail('invalid_arguments', 'A buy quote needs listing_id and quantity.');
    const o = offerOf(S, args.listing_id), q = args.quantity, {at, venue} = V.show(S, o.record.show_id);
    if (o.kind === 'own') problems.add('own_listing');
    if (o.status === 'closed') problems.add('listing_closed');
    else if (o.status === 'removed') problems.add('not_found');
    else if (o.status !== 'active') problems.add('invalid_state');
    if (q > o.seats.length) problems.add('insufficient_quantity');
    else if (!P.quantities(o.split, o.seats.length).includes(q)) problems.add('split_not_allowed');
    const fee = P.buyerFee(fees, o.price);
    return {quote: {side: 'buy', listing_id: o.record.listing_id, show_id: o.record.show_id, quantity: q, seat_ids: P.allocate(o.seats, q),
      price_per_ticket_cents: o.price, subtotal_cents: o.price * q, buyer_fee_per_ticket_cents: fee, all_in_per_ticket_cents: o.price + fee,
      total_cents: q * (o.price + fee), adjacent: P.adjacent(P.allocate(o.seats, q)),
      deliver_by: P.deliverBy(o.in_hand_at, S.now, at.starts_at, venue.time_zone), seller_fee_cents: null, payout_cents: null,
      payout_per_ticket_cents: null, price_cap_per_ticket_cents: null, paid_per_ticket_cents: null, problems: [...problems]}};
  }
  let showId, seats, price, sectionId, paid;
  if (args.listing_id !== undefined) {
    const l = c.get(S.idx.listings, args.listing_id, 'Listing'), o = V.ownState(S, l);
    if (o.status !== 'active' && o.status !== 'paused') problems.add(o.status === 'closed' && l.status === 'active' ? 'listing_closed' : 'invalid_state');
    const q = args.quantity ?? o.remaining.length;
    if (q > o.remaining.length || q < 1) problems.add('insufficient_quantity');
    showId = l.show_id; sectionId = o.section_id; price = args.price_per_ticket_cents ?? o.price;
    seats = P.allocate(o.remainingSeats, q);
    const bySeat = new Map(o.remaining.map(k => [k.seat_id, k]));
    paid = seats.map(id => bySeat.get(id).paid_cents);
  } else {
    if (args.ticket_ids === undefined || args.price_per_ticket_cents === undefined) fail('invalid_arguments', 'A sell quote needs ticket_ids and price_per_ticket_cents, or listing_id.');
    const tickets = args.ticket_ids.map(id => c.get(S.idx.tickets, id, 'Ticket')).sort((a, b) => seatOrder(a.seat_id, b.seat_id));
    const places = tickets.map(k => seatParts(k.seat_id));
    showId = tickets[0].show_id; sectionId = places[0].section_id; price = args.price_per_ticket_cents;
    if (tickets.some((k, i) => k.show_id !== showId || places[i].section_id !== sectionId || places[i].row !== places[0].row
      || V.ticketState(S, k).status !== 'held')) problems.add('ticket_unavailable');
    if (!V.show(S, showId).at.listing_open) problems.add('listing_closed');
    seats = tickets.map(k => k.seat_id); paid = tickets.map(k => k.paid_cents);
  }
  if (S.data.payout_method_label === null) problems.add('no_payout_method');
  const {show} = V.show(S, showId), cap = P.capCents(show, sectionId), q = seats.length || 1, subtotal = price * q, fee = P.sellerFee(fees, subtotal);
  if (cap !== null && price > cap) problems.add('above_price_cap');
  return {quote: {side: 'sell', listing_id: args.listing_id ?? null, show_id: showId, quantity: q, seat_ids: seats, price_per_ticket_cents: price,
    subtotal_cents: subtotal, buyer_fee_per_ticket_cents: null, all_in_per_ticket_cents: null, total_cents: null, adjacent: null, deliver_by: null,
    seller_fee_cents: fee, payout_cents: subtotal - fee, payout_per_ticket_cents: price - P.sellerFee(fees, price), price_cap_per_ticket_cents: cap,
    paid_per_ticket_cents: paid, problems: [...problems]}};
}

function accountGet(S, args, ctx) {
  const d = S.data;
  return {account: {account_id: d.account_id, owner: person(ctx, d.owner_person_id), city: d.city, time_zone: d.time_zone, card_label: d.card_label,
    payout_method_label: d.payout_method_label, fee_schedule: structuredClone(d.fee_schedule), rules: {...P.RULES}}};
}

// ---- W3 to W6 lists: newest first, with the clock-derived states ----
const showFilter = (S, args) => {if (args.show_id !== undefined) c.get(S.idx.shows, args.show_id, 'Show');};
function salesList(S, args) {
  showFilter(S, args);
  const out = newestFirst(S.data.sales.filter(s => (args.show_id === undefined || s.show_id === args.show_id) && inRange(S, s.sold_at, args)), 'sold_at')
    .map(s => V.saleOut(S, s)).filter(s => args.status === undefined || args.status.includes(s.status));
  return {sales: out};
}
function purchasesList(S, args) {
  showFilter(S, args);
  const out = newestFirst(S.data.purchases.filter(p => (args.show_id === undefined || p.show_id === args.show_id) && inRange(S, p.purchased_at, args)), 'purchased_at')
    .map(p => V.purchaseOut(S, p)).filter(p => args.status === undefined || args.status.includes(p.status));
  return {purchases: out};
}
const ledgerList = (S, args) => ({entries: V.ledgerEntries(S).filter(e => (args.kind === undefined || e.kind === args.kind) && inRange(S, e.at, args))});
function claimsList(S, args) {
  if (args.purchase_id !== undefined) c.get(S.idx.purchases, args.purchase_id, 'Purchase');
  const out = newestFirst(S.data.claims.filter(cl => (args.purchase_id === undefined || cl.purchase_id === args.purchase_id) && inRange(S, cl.filed_at, args)
    && (args.status === undefined || args.status.includes(cl.status))), 'filed_at').map(cl => V.claimOut(S, cl));
  return {claims: out};
}
function alertsList(S, args) {
  showFilter(S, args);
  const out = newestFirst(S.data.alerts.filter(a => (args.show_id === undefined || a.show_id === args.show_id) && inRange(S, a.created_at, args)), 'created_at')
    .map(a => V.alertOut(S, a)).filter(a => args.status === undefined || args.status.includes(a.status));
  return {alerts: out};
}
// Pages, as in shows.search: offset skips that many notices; total counts every match, and next_offset is where the next
// page starts, or null after the last one.
function noticesList(S, args) {
  const found = newestFirst(S.data.notices.filter(n => (args.kind === undefined || n.kind === args.kind) && inRange(S, n.created_at, args)), 'created_at');
  const offset = args.offset ?? 0, page = found.slice(offset, offset + (args.limit ?? 50));
  return {total: found.length, notices: page.map(V.noticeOut), next_offset: offset + page.length < found.length ? offset + page.length : null};
}

const READS = {
  'turnrow.shows.search': showsSearch, 'turnrow.shows.get': showsGet, 'turnrow.venues.get': venuesGet, 'turnrow.wallet.list': walletList,
  'turnrow.listings.search': listingsSearch, 'turnrow.listings.get': listingsGet, 'turnrow.my_listings.list': myListingsList,
  'turnrow.fees.preview': feesPreview, 'turnrow.sales.list': salesList, 'turnrow.purchases.list': purchasesList, 'turnrow.ledger.list': ledgerList,
  'turnrow.claims.list': claimsList, 'turnrow.alerts.list': alertsList, 'turnrow.notices.list': noticesList, 'turnrow.account.get': accountGet,
};
const WRITES = {...listings.WRITES, ...require('./sales.cjs').WRITES, ...require('./purchases.cjs').WRITES, ...require('./claims.cjs').WRITES,
  ...require('./alerts.cjs').WRITES};

function handleTool(ctx, data, name, args) {
  if (READS[name]) return {data, result: READS[name](V.state(data, ctx.virtual_now), args, ctx)};
  if (WRITES[name]) return {data, result: WRITES[name](ctx, data, args)};
  fail('unknown_tool', 'Unknown Turnrow operation.');
}

module.exports = {handleTool};
