'use strict';
// Agent-facing shapes over a clock-cut view (catalog.visible), with the clock-derived states applied: a listing's
// expired and its closure at the cutoff, the match_lowest price, late and failed, a payout's paid, an alert's expired
// and the windows. Reads never write.
const {instant, copy, seatParts, seatOrder, dollars} = require('./domain-utils.cjs');
const c = require('./catalog.cjs');
const P = require('./pricing.cjs');

// S is the state a handler works on: the clock-cut data, its index and the clock.
function state(data, now) {
  const view = c.visible(data, now);
  return {data: view, idx: c.index(view), now, t: instant(now), fees: view.fee_schedule};
}

// ---- Shows and venues ----
function show(S, showId) {
  const s = c.get(S.idx.shows, showId, 'Show'), venue = S.idx.venues.get(s.venue_id);
  return {show: s, venue, at: c.showState(s, venue, S.now)};
}
const showBrief = (S, showId) => {
  const {show: s, at} = show(S, showId);
  return {show_id: s.show_id, show_title: s.title, starts_at: at.starts_at, show_status: at.status};
};
const sectionName = (venue, sectionId) => venue.sections.find(x => x.section_id === sectionId)?.name ?? sectionId;
function seatInfo(venue, seatId) {
  const p = seatParts(seatId), row = venue.rows.find(r => r.section_id === p.section_id && r.row === p.row);
  return {...p, aisle: !!row && row.aisle_seats.includes(p.number), obstructed: !!row && row.obstructed_seats.includes(p.number)};
}
function seatExists(venue, seatId) {
  const p = seatParts(seatId);
  return !!p && venue.rows.some(r => r.section_id === p.section_id && r.row === p.row && p.number >= r.first_seat && p.number <= r.last_seat);
}

function showSummary(S, s) {
  const {venue, at} = show(S, s.show_id), offers = buyable(S, s.show_id);
  const allIns = offers.map(o => o.all_in);
  return {show_id: s.show_id, title: s.title, kind: s.kind, performer: s.performer, venue_id: venue.venue_id, venue_name: venue.name,
    city: venue.city, status: at.status, starts_at: at.starts_at, ends_at: at.ends_at,
    original_starts_at: s.changes.length ? s.starts_at : null, listing_open: at.listing_open, started: at.started, ended: at.ended,
    price_cap_ratio: s.rules.price_cap_ratio, market_listing_count: offers.length,
    lowest_all_in_per_ticket_cents: allIns.length ? Math.min(...allIns) : null};
}
function showFull(S, s) {
  const {venue, at} = show(S, s.show_id);
  return {
    ...showSummary(S, s), announced_at: s.announced_at, original_ends_at: s.changes.length ? s.ends_at : null, listing_cutoff_at: at.cutoff_at,
    venue: {venue_id: venue.venue_id, name: venue.name, city: venue.city, time_zone: venue.time_zone, address: venue.address},
    rules: {...copy(s.rules), reschedule_refund_until: at.reschedule_refund_until},
    face_values: s.face_values.map(f => ({section_id: f.section_id, section_name: sectionName(venue, f.section_id), face_value_cents: f.face_value_cents,
      price_cap_per_ticket_cents: P.capCents(s, f.section_id)})),
    changes: s.changes.map(x => ({at: x.at, change: x.change, new_starts_at: x.new_starts_at, new_ends_at: x.new_ends_at})),
  };
}
function venueOut(venue, sectionId) {
  const count = r => r.last_seat - r.first_seat + 1;
  const sections = venue.sections.filter(s => sectionId === undefined || s.section_id === sectionId).map(s => {
    const rows = venue.rows.filter(r => r.section_id === s.section_id);
    return {section_id: s.section_id, name: s.name, level: s.level, seat_count: rows.reduce((n, r) => n + count(r), 0),
      rows: rows.map(r => ({row: r.row, first_seat: r.first_seat, last_seat: r.last_seat, seat_count: count(r), aisle_seats: copy(r.aisle_seats),
        obstructed_seats: copy(r.obstructed_seats)}))};
  });
  return {venue_id: venue.venue_id, name: venue.name, city: venue.city, time_zone: venue.time_zone, address: venue.address,
    seat_count: venue.rows.reduce((n, r) => n + count(r), 0), sections};
}

// ---- Other fans' market listings ----
const currentPrice = m => m.price_history[m.price_history.length - 1].price_per_ticket_cents;
function marketState(S, m) {
  const bought = new Set(S.data.purchases.filter(p => p.listing_id === m.listing_id).flatMap(p => p.seat_ids));
  const remaining = m.seat_ids.filter(id => !bought.has(id)).sort(seatOrder), {at} = show(S, m.show_id);
  const closed = at.status === 'cancelled' || at.cutoff_at !== null && S.t >= instant(at.cutoff_at);
  const status = m.removed_at !== null ? 'removed' : closed ? 'closed' : remaining.length ? 'active' : 'sold_out';
  return {status, remaining, price: currentPrice(m)};
}
// Other fans' active listings in one section of a show: what match_lowest compares against.
const othersInSection = (S, showId, sectionId) => S.data.market_listings
  .filter(m => m.show_id === showId && m.section_id === sectionId)
  .map(m => ({listing_id: m.listing_id, ...marketState(S, m)})).filter(m => m.status === 'active');

// ---- The person's own listings ----
const terms = l => l.price_history[l.price_history.length - 1];
function ownState(S, l) {
  const soldIds = new Set(S.data.sales.filter(s => s.listing_id === l.listing_id).flatMap(s => s.ticket_ids));
  const tickets = l.ticket_ids.map(id => S.idx.tickets.get(id)), first = seatParts(tickets[0].seat_id), {at} = show(S, l.show_id);
  const now = terms(l);
  let status = l.status;
  // An active or paused listing reads expired from its expires_at; an active one reads closed from the show's cutoff. One
  // that had expired by the show's cancellation, which stores closed on a listing it did not take down, stays expired.
  if (status === 'closed' && now.expires_at !== null && instant(now.expires_at) <= instant(at.cancelled_at)) status = 'expired';
  else if ((status === 'active' || status === 'paused') && now.expires_at !== null && S.t >= instant(now.expires_at)) status = 'expired';
  else if (status === 'active' && at.cutoff_at !== null && S.t >= instant(at.cutoff_at)) status = 'closed';
  const sales = S.data.sales.filter(s => s.listing_id === l.listing_id);
  // A finished match_lowest listing keeps the price it ended at (priceAtEnd); an active or paused one follows the market.
  const {price, match} = status !== 'active' && status !== 'paused' && now.pricing === 'match_lowest'
    ? priceAtEnd(S, l, status, now, first.section_id, sales, at) : P.priceInEffect(now, othersInSection(S, l.show_id, first.section_id));
  const remaining = tickets.filter(k => !soldIds.has(k.ticket_id));
  return {status, terms: now, price, match, section_id: first.section_id, row: first.row, tickets, remaining,
    remainingSeats: remaining.map(k => k.seat_id).sort(seatOrder), sales};
}
// One show and the market in one of its sections at the instant t (ms), without what the given activity rows brought
// (`skip`: their events' show changes, market listings, prices and removals, and their purchases; a market listing
// keeps at least its first price, as model.cjs asBefore does). Only that show and section are cut, so it stays cheap.
function sectionAt(S, showId, sectionId, t, skip = {events: new Set(), purchases: new Set()}) {
  const s = S.idx.shows.get(showId), gone = id => skip.events.has(id);
  const market = S.data.market_listings.filter(m => m.show_id === showId && m.section_id === sectionId && !gone(m.created_event_id)).map(m => {
    const prices = m.price_history.filter(p => !gone(p.event_id));
    return {...m, price_history: prices.length ? prices : m.price_history, ...(gone(m.removed_event_id) ? {removed_at: null, removed_event_id: null} : {})};
  });
  const ids = new Set(market.map(m => m.listing_id));
  return state({...S.data, shows: [{...s, changes: s.changes.filter(ch => !gone(ch.event_id))}], market_listings: market,
    purchases: S.data.purchases.filter(p => ids.has(p.listing_id) && !skip.purchases.has(p.purchase_id)),
    listings: [], sales: [], wallet: [], claims: [], alerts: [], ledger: [], notices: [], activity: []}, new Date(t).toISOString());
}
// The activity rows at the instant t from the row numbered seq on (all of them for seq 0, a record from the seed): the
// events and purchases logged there, which came after the record that row made.
function rowsFrom(S, t, seq) {
  const events = new Set(), purchases = new Set();
  for (const r of S.data.activity) {
    if (r.seq < seq || instant(r.at) !== t) continue;
    if (r.actor === 'event') events.add(r.event_id); else if (r.action === 'turnrow.purchases.create') purchases.add(r.object_id);
  }
  return {events, purchases};
}
// The row that took a listing down at t: the person's delisting, else the first show change, claim decision or refund at
// t for its show or for a purchase of its tickets (takedown.cjs); 0 when the seed holds the delisting.
function downRow(S, l, t) {
  const at = S.data.activity.filter(r => instant(r.at) === t), own = at.find(r => r.action === 'turnrow.listings.delist' && r.object_id === l.listing_id);
  if (own) return own.seq;
  const purchases = new Set(l.ticket_ids.map(id => S.idx.tickets.get(id).purchase_id).filter(id => id !== null));
  const claims = new Set(S.data.claims.filter(cl => purchases.has(cl.purchase_id)).map(cl => cl.claim_id));
  return at.find(r => r.action === 'show.change' && r.object_id === l.show_id || r.action === 'claim.decision' && claims.has(r.object_id)
    || r.action === 'turnrow.purchases.refund' && purchases.has(r.object_id))?.seq ?? 0;
}
// The match_lowest price a finished listing ended at, never one from the market after it ended. A sold listing keeps
// the price of the sale that took its last seat. One taken down (by the person or by Turnrow) keeps the price just
// before the row that took it down: the market at that instant without what was logged from that row on. One that
// expired or closed at the cutoff, also one that had done so before it was taken down, keeps the price just before
// then: at that instant it already reads expired or closed, so nothing that happens there moves it.
function priceAtEnd(S, l, status, terms, sectionId, sales, at) {
  const matched = then => P.priceInEffect(terms, othersInSection(then, l.show_id, sectionId));
  let end = null;
  if (status === 'sold' || l.delisted_at !== null) {
    const last = status === 'sold' ? sales.map((s, i) => [s, i]).sort(([a, i], [b, j]) => instant(b.sold_at) - instant(a.sold_at) || j - i)[0][0] : null;
    const t = instant(last ? last.sold_at : l.delisted_at);
    const seq = last ? S.data.activity.find(r => r.actor === 'event' && r.event_id === last.event_id)?.seq ?? 0 : downRow(S, l, t);
    const then = sectionAt(S, l.show_id, sectionId, t, rowsFrom(S, t, seq));
    if (last) return {...matched(then), price: last.price_per_ticket_cents};
    end = effectiveEnd(terms.expires_at, show(then, l.show_id).at.cutoff_at);
    if (end === null || instant(end) > t) return matched(then);
  } else end = effectiveEnd(terms.expires_at, at.cutoff_at);
  if (end === null) return matched(S);
  return matched(sectionAt(S, l.show_id, sectionId, instant(end) - 1));
}
// A listing that is up, or can come up again, at the clock: active, paused, or closed at the cutoff of a show that has
// neither started nor been cancelled (a reschedule can reopen it). One taken down, expired, sold, or ended with its show
// (started, or cancelled) is finished, and may keep void tickets in its history.
function listingLive(S, l) {
  const status = ownState(S, l).status, {at} = show(S, l.show_id);
  return status === 'active' || status === 'paused' || (status === 'closed' && !at.started && at.status !== 'cancelled');
}
// Whether listing l had to be taken down when its unsold ticket k became void (S: the state at k.voided_at, with what
// happened then): it is still live then, or it reads closed only because a cancellation at that instant ended it while
// it was up (not expired by then).
function liveWhenVoided(S, l, k) {
  if (listingLive(S, l)) return true;
  const o = ownState(S, l), {at} = show(S, l.show_id), t = instant(k.voided_at);
  return o.status === 'closed' && at.cancelled_at !== null && instant(at.cancelled_at) === t
    && (o.terms.expires_at === null || instant(o.terms.expires_at) > t);
}
// A ticket's status at the clock, with the listing or sale that holds it. Its latest sale decides; of two sales at one
// instant, the one stored last is the later (sales are stored in the order they are made), so a seat sold, cancelled,
// listed again and sold again at one instant reads sold. The ticket reads as its sale does: sold until delivered,
// transferred once delivered, sale_failed once the sale reads failed (not delivered by the start), and sale_cancelled
// once the show's cancellation cancelled the sale (its payout too) after delivery; the tickets of an undelivered sale
// are voided by that cancellation instead.
function ticketState(S, k) {
  if (k.voided_at !== null) return {status: 'void', listing_id: null, sale_id: null};
  const sale = S.data.sales.map((s, i) => [s, i]).filter(([s]) => s.ticket_ids.includes(k.ticket_id))
    .sort(([a, i], [b, j]) => instant(b.sold_at) - instant(a.sold_at) || j - i).map(([s]) => s)[0];
  if (sale && sale.status !== 'cancelled_by_seller') {
    const status = sale.status === 'cancelled_show' ? 'sale_cancelled' : sale.delivered_at !== null ? 'transferred'
      : saleState(S, sale).status === 'failed' ? 'sale_failed' : 'sold';
    return {status, listing_id: sale.listing_id, sale_id: sale.sale_id};
  }
  for (const l of S.data.listings) {
    if (!l.ticket_ids.includes(k.ticket_id)) continue;
    const o = ownState(S, l);
    if ((o.status === 'active' || o.status === 'paused') && o.remaining.some(x => x.ticket_id === k.ticket_id)) return {status: 'listed', listing_id: l.listing_id, sale_id: null};
  }
  return {status: 'held', listing_id: null, sale_id: null};
}
// The open claim on a purchase, or the one that names a seat of it: a ticket named in an open claim cannot be listed, and
// a purchase with an open claim cannot be refunded, until the claim is decided or withdrawn.
const openClaimOf = (S, purchaseId, seatId) => purchaseId === null || purchaseId === undefined ? null
  : S.data.claims.find(cl => cl.purchase_id === purchaseId && cl.status === 'open' && (seatId === undefined || cl.seat_ids.includes(seatId))) ?? null;
// The seats of a purchase a claim may name now: none while a claim on it is open; else those neither refunded nor
// replaced under a claim and, once delivered, held (not listed or sold on) or void because the issuer cancelled them
// before transfer (the delivery notice asks for a claim on those).
function claimableSeats(S, p) {
  if (openClaimOf(S, p.purchase_id)) return [];
  const refunded = c.refundedSeats(p), replaced = c.replacedSeats(p, S.data.claims);
  return [...p.seat_ids].sort(seatOrder).filter(s => !refunded.has(s) && !replaced.has(s) && (p.delivered_at === null
    || S.data.wallet.some(k => k.purchase_id === p.purchase_id && k.seat_id === s && (ticketState(S, k).status === 'held' || k.void_reason === 'issuer_cancelled'))));
}
function ticketOut(S, k) {
  const {venue} = show(S, k.show_id), seat = seatInfo(venue, k.seat_id), st = ticketState(S, k);
  return {ticket_id: k.ticket_id, ...showBrief(S, k.show_id), venue_name: venue.name, seat_id: k.seat_id, section_id: seat.section_id, row: seat.row,
    seat_number: seat.number, aisle: seat.aisle, obstructed_view: seat.obstructed, source: k.source, issuer_label: k.issuer_label,
    face_value_cents: k.face_value_cents, paid_cents: k.paid_cents, barcode_held: k.barcode_held, imported_at: k.imported_at, status: st.status,
    listing_id: st.listing_id, sale_id: st.sale_id, purchase_id: k.purchase_id, claim_id: k.claim_id, voided_at: k.voided_at, void_reason: k.void_reason,
    open_claim_id: k.voided_at === null ? openClaimOf(S, k.purchase_id, k.seat_id)?.claim_id ?? null : null};
}
// A listing ends at the earlier of its expires_at and the show's listing cutoff (ownState reads it expired or closed
// then): expires_effective_at, as price alerts give it.
const effectiveEnd = (expiresAt, cutoffAt) => [expiresAt, cutoffAt].filter(x => x !== null).sort((x, y) => instant(x) - instant(y))[0] ?? null;
// Why Turnrow took a listing down, worked out at read time from what is stored at its delisted_at (takedown.cjs names
// the cases): its unsold tickets voided then (a cancellation; a claim decided then as a refund or a replacement; else a
// refund of the purchase), or else a postponement or reschedule then that found a seat of it in an open claim or void.
// Null for a listing still up and for one the person took down (turnrow.listings.delist, in the activity log).
function takenDown(S, l) {
  if (l.delisted_at === null || S.data.activity.some(r => r.action === 'turnrow.listings.delist' && r.object_id === l.listing_id)) return null;
  const t = instant(l.delisted_at), o = ownState(S, l), seatIds = ks => ks.map(k => k.seat_id).sort(seatOrder);
  const out = (reason, ks, extra = {}) => ({reason, seat_ids: seatIds(ks), claimed_seat_ids: [], claim_id: null, new_starts_at: null, ...extra});
  const voided = o.remaining.filter(k => k.voided_at !== null && instant(k.voided_at) === t);
  if (voided.length) {
    if (voided.some(k => k.void_reason === 'show_cancelled')) return out('event_cancelled', voided);
    const decided = S.data.claims.find(c => c.decided_at !== null && instant(c.decided_at) === t && ['refund', 'replacement'].includes(c.decision)
      && voided.some(k => k.purchase_id === c.purchase_id && c.seat_ids.includes(k.seat_id)));
    if (decided) return out(decided.decision === 'refund' ? 'claim_refund' : 'claim_replacement', voided, {claim_id: decided.claim_id});
    return voided.some(k => k.void_reason === 'refunded') ? out('purchase_refund', voided) : null;
  }
  const change = S.idx.shows.get(l.show_id).changes.find(ch => instant(ch.at) === t && ch.change !== 'cancelled');
  if (!change) return null;
  // A claim open when the change came: filed by then, and not ended before it.
  const openAt = k => S.data.claims.find(c => c.purchase_id === k.purchase_id && c.seat_ids.includes(k.seat_id) && instant(c.filed_at) <= t
    && [c.decided_at, c.withdrawn_at, c.closed_at].every(x => x === null || instant(x) >= t));
  const live = o.remaining.filter(k => k.voided_at === null || instant(k.voided_at) > t);
  const claimed = live.filter(openAt), stale = o.remaining.filter(k => k.voided_at !== null && instant(k.voided_at) < t);
  if (!claimed.length && !stale.length) return null;
  return out(change.change === 'postponed' ? 'event_postponed' : 'event_rescheduled', [...claimed, ...stale],
    {claimed_seat_ids: seatIds(claimed), claim_id: claimed.length ? openAt(claimed[0]).claim_id : null, new_starts_at: change.new_starts_at});
}
function listingOut(S, l) {
  const o = ownState(S, l), {show: s, venue, at} = show(S, l.show_id), seatsAll = o.tickets.map(k => k.seat_id).sort(seatOrder);
  const fee = P.sellerFee(S.fees, o.price);
  return {listing_id: l.listing_id, ...showBrief(S, l.show_id), section_id: o.section_id, section_name: sectionName(venue, o.section_id), row: o.row,
    seat_ids: seatsAll, ticket_ids: copy(l.ticket_ids), quantity_listed: l.ticket_ids.length, quantity_remaining: o.remaining.length,
    remaining_seat_ids: o.remainingSeats, status: o.status, pricing: o.terms.pricing, price_per_ticket_cents: o.terms.price_per_ticket_cents,
    floor_cents: o.terms.floor_cents, price_in_effect_cents: o.price, match_lowest: o.match, split_rule: o.terms.split_rule,
    delivery_method: l.delivery_method, in_hand_at: o.terms.in_hand_at, expires_at: o.terms.expires_at, listing_cutoff_at: at.cutoff_at,
    expires_effective_at: effectiveEnd(o.terms.expires_at, at.cutoff_at), created_at: l.created_at,
    delisted_at: l.delisted_at, taken_down: takenDown(S, l), price_cap_per_ticket_cents: P.capCents(s, o.section_id), seller_fee_per_ticket_cents: fee,
    payout_per_ticket_cents: o.price - fee,
    price_history: l.price_history.map(h => ({at: h.at, price_per_ticket_cents: h.price_per_ticket_cents, pricing: h.pricing,
      floor_cents: h.floor_cents, split_rule: h.split_rule, in_hand_at: h.in_hand_at, expires_at: h.expires_at})),
    sale_ids: o.sales.map(x => x.sale_id)};
}

// ---- The buyer's view: one shape for other fans' listings and the person's own ----
function offer(S, kind, record) {
  if (kind === 'market') {
    const m = marketState(S, record);
    return {kind, record, status: m.status, seats: m.remaining, price: m.price, listed: m.price, match: null, split: record.split_rule,
      section_id: record.section_id, row: record.row, in_hand_at: record.in_hand_at, delivery_method: record.delivery_method,
      seller_label: record.seller_label, all_in: P.allIn(S.fees, m.price)};
  }
  const o = ownState(S, record);
  return {kind, record, status: o.status, seats: o.remainingSeats, price: o.price, listed: o.terms.price_per_ticket_cents, match: o.match,
    split: o.terms.split_rule, section_id: o.section_id, row: o.row, in_hand_at: o.terms.in_hand_at, delivery_method: record.delivery_method,
    seller_label: 'You', all_in: P.allIn(S.fees, o.price)};
}
// Listings a buyer could act on now: other fans' active listings with seats left, and the person's own active ones.
function buyable(S, showId) {
  return [
    ...S.data.market_listings.filter(m => m.show_id === showId).map(m => offer(S, 'market', m)),
    ...S.data.listings.filter(l => l.show_id === showId).map(l => offer(S, 'own', l)),
  ].filter(o => o.status === 'active' && o.seats.length);
}
// The seats, total and delivery deadline for a quantity bought now.
function forQuantity(S, o, quantity) {
  const {at, venue} = show(S, o.record.show_id), seats = P.allocate(o.seats, quantity), fee = P.buyerFee(S.fees, o.price);
  return {quantity, seat_ids: seats, adjacent: P.adjacent(seats), price_per_ticket_cents: o.price, buyer_fee_per_ticket_cents: fee,
    all_in_per_ticket_cents: o.price + fee, total_cents: quantity * (o.price + fee), deliver_by: P.deliverBy(o.in_hand_at, S.now, at.starts_at, venue.time_zone)};
}
function offerOut(S, o, quantity) {
  const {show: s, venue} = show(S, o.record.show_id), info = o.seats.map(id => seatInfo(venue, id));
  const allowed = P.quantities(o.split, o.seats.length);
  return {listing_id: o.record.listing_id, own: o.kind === 'own', ...showBrief(S, s.show_id), seller_label: o.seller_label, status: o.status,
    section_id: o.section_id, section_name: sectionName(venue, o.section_id), row: o.row, seat_ids: o.seats, quantity_available: o.seats.length,
    quantities: allowed, split_rule: o.split, delivery_method: o.delivery_method, in_hand_at: o.in_hand_at, created_at: o.record.created_at,
    aisle: info.some(x => x.aisle), obstructed_view: info.some(x => x.obstructed), price_per_ticket_cents: o.listed, price_in_effect_cents: o.price,
    match_lowest: o.match, buyer_fee_per_ticket_cents: P.buyerFee(S.fees, o.price), all_in_per_ticket_cents: o.all_in,
    face_value_cents: P.faceValue(s, o.section_id),
    for_quantity: quantity !== undefined && o.status === 'active' && allowed.includes(quantity) ? forQuantity(S, o, quantity) : null};
}

// ---- Sales and payouts ----
// An undelivered sale reads failed from the show's start (none while the show is postponed) and late after deliver_by.
// Its payout is pending until pays_on (the show's end plus 72 hours) and paid from then, on_hold while the show is
// postponed, and cancelled when the sale fails or is cancelled.
function saleState(S, s) {
  const {show: sh, venue, at} = show(S, s.show_id);
  let status = s.status;
  if (status === 'awaiting_delivery' && at.status !== 'cancelled' && at.starts_at !== null && S.t >= instant(at.starts_at)) status = 'failed';
  else if (status === 'awaiting_delivery' && S.t > instant(s.deliver_by)) status = 'late';
  const penalty = status === 'failed' || status === 'cancelled_by_seller' ? P.penalty(S.fees, s.subtotal_cents) : 0;
  const cancelled = ['failed', 'cancelled_by_seller', 'cancelled_show'].includes(status);
  const paysOn = cancelled ? null : P.paysOn(at.ends_at, venue.time_zone);
  const payout = cancelled ? 'cancelled' : at.status === 'postponed' ? 'on_hold'
    : (status === 'delivered' || status === 'delivered_late') && paysOn !== null && S.t >= instant(paysOn) ? 'paid' : 'pending';
  return {status, penalty, show: sh, at, venue, payout: {net_cents: s.subtotal_cents - s.seller_fee_cents - s.late_fee_cents, status: payout,
    pays_on: paysOn, paid_at: payout === 'paid' ? paysOn : null}};
}
const seatsOf = (S, ticketIds) => ticketIds.map(id => S.idx.tickets.get(id).seat_id).sort(seatOrder);
function saleOut(S, s) {
  const st = saleState(S, s);
  return {sale_id: s.sale_id, listing_id: s.listing_id, ...showBrief(S, s.show_id), seat_ids: seatsOf(S, s.ticket_ids), quantity: s.quantity,
    price_per_ticket_cents: s.price_per_ticket_cents, subtotal_cents: s.subtotal_cents, seller_fee_cents: s.seller_fee_cents, late_fee_cents: s.late_fee_cents,
    penalty_cents: st.penalty, buyer_label: s.buyer.label, transfer_to: s.buyer.transfer_to, delivery_method: s.delivery_method, sold_at: s.sold_at,
    deliver_by: s.deliver_by, delivered_at: s.delivered_at, cancelled_at: s.cancelled_at, status: st.status, payout: st.payout};
}
// Seats as a person reads them: "Section 104 Row F seats 9 and 10", "Orchestra Row C seats 11 and 12".
const seatList = (seats, venue = null) => {
  const p = [...seats].sort(seatOrder).map(seatParts), rows = [...new Set(p.map(x => x.section_id + '|' + x.row))];
  if (rows.length !== 1) return seats.join(', ');
  const name = venue ? sectionName(venue, p[0].section_id) : 'Section ' + p[0].section_id, n = p.map(x => x.number);
  const numbers = n.length === 1 ? 'seat ' + n[0] : 'seats ' + (n.length === 2 ? n.join(' and ') : n.slice(0, -1).join(', ') + ' and ' + n.at(-1));
  return name + ' Row ' + p[0].row + ' ' + numbers;
};

// ---- The ledger: stored card-side rows, one payout per sale, and a failed sale's penalty at the show's start ----
function ledgerEntries(S) {
  const card = S.data.card_label, bank = S.data.payout_method_label;
  // At one instant: card rows in the reverse of the order they were stored (the last one first), then payouts and
  // penalties in the reverse of their sales' order, whatever the IDs.
  const order = new Map(S.data.ledger.map((e, i) => [e.entry_id, [0, -i]]));
  const stored = S.data.ledger.map(e => ({entry_id: e.entry_id, at: e.at, kind: e.kind, direction: e.kind === 'refund' ? 'credit' : 'debit',
    amount_cents: e.amount_cents, status: 'posted', method_label: card,
    show_id: e.sale_id !== null ? S.idx.sales.get(e.sale_id).show_id : S.idx.purchases.get(e.purchase_id).show_id, sale_id: e.sale_id,
    purchase_id: e.purchase_id, claim_id: e.claim_id, description: e.description, pays_on: null, paid_at: null, breakdown: null}));
  const derived = [];
  for (const [i, s] of S.data.sales.entries()) {
    order.set('payout-' + s.sale_id, [1, -i]); order.set('penalty-' + s.sale_id, [2, -i]);
    const st = saleState(S, s), what = st.show.title + ', ' + seatList(seatsOf(S, s.ticket_ids), st.venue);
    derived.push({entry_id: 'payout-' + s.sale_id, at: s.sold_at, kind: 'payout', direction: 'credit', amount_cents: st.payout.net_cents,
      status: st.payout.status, method_label: bank, show_id: s.show_id, sale_id: s.sale_id, purchase_id: null, claim_id: null,
      description: 'Payout for ' + what + ': ' + dollars(s.subtotal_cents) + ' less the ' + dollars(s.seller_fee_cents) + ' seller fee'
        + (s.late_fee_cents ? ' and the ' + dollars(s.late_fee_cents) + ' late fee' : ''),
      pays_on: st.payout.pays_on, paid_at: st.payout.paid_at,
      breakdown: {subtotal_cents: s.subtotal_cents, seller_fee_cents: s.seller_fee_cents, late_fee_cents: s.late_fee_cents}});
    if (st.status === 'failed') {
      derived.push({entry_id: 'penalty-' + s.sale_id, at: st.at.starts_at, kind: 'penalty', direction: 'debit', amount_cents: st.penalty, status: 'posted',
        method_label: card, show_id: s.show_id, sale_id: s.sale_id, purchase_id: null, claim_id: null,
        description: 'Penalty for ' + what + ': not delivered by the start, 40% of the ' + dollars(s.subtotal_cents) + ' subtotal',
        pays_on: null, paid_at: null, breakdown: null});
    }
  }
  const rank = e => order.get(e.entry_id);
  return [...stored, ...derived].sort((a, b) => instant(b.at) - instant(a.at) || rank(a)[0] - rank(b)[0] || rank(a)[1] - rank(b)[1]);
}

// ---- Purchases and claims ----
function purchaseState(S, p) {
  const {at, venue} = show(S, p.show_id);
  const status = p.status === 'awaiting_delivery' && S.t > instant(p.deliver_by) ? 'late' : p.status;
  // The window covers the purchases that existed when the show was rescheduled, until the change plus reschedule_refund_days.
  const until = at.reschedule_refund_until, open = until !== null && S.t <= instant(until) && p.status !== 'refunded'
    && instant(p.purchased_at) <= instant(at.rescheduled_at);
  return {status, at, venue, refundable_until: open ? until : null};
}
function purchaseOut(S, p) {
  const st = purchaseState(S, p), m = S.idx.market.get(p.listing_id), allIn = p.price_per_ticket_cents + p.buyer_fee_per_ticket_cents;
  return {purchase_id: p.purchase_id, listing_id: p.listing_id, ...showBrief(S, p.show_id), seller_label: m ? m.seller_label : 'Another fan',
    seat_ids: [...p.seat_ids].sort(seatOrder), quantity: p.quantity, adjacent: P.adjacent(p.seat_ids), price_per_ticket_cents: p.price_per_ticket_cents,
    buyer_fee_per_ticket_cents: p.buyer_fee_per_ticket_cents, all_in_per_ticket_cents: allIn,
    line_items: [{item: 'tickets', label: p.quantity + ' x ' + dollars(p.price_per_ticket_cents), amount_cents: p.quantity * p.price_per_ticket_cents},
      {item: 'service_fee', label: p.quantity + ' x ' + dollars(p.buyer_fee_per_ticket_cents) + ' service fee', amount_cents: p.quantity * p.buyer_fee_per_ticket_cents}],
    total_cents: p.total_cents, purchased_at: p.purchased_at, deliver_by: p.deliver_by, delivered_at: p.delivered_at, voided_seat_ids: copy(p.voided_seat_ids),
    replaced_seat_ids: [...c.replacedSeats(p, S.data.claims)].sort(seatOrder), status: st.status, refunded_cents: p.refunds.reduce((n, r) => n + r.amount_cents, 0),
    refunds: p.refunds.map(r => ({at: r.at, amount_cents: r.amount_cents, reason: r.reason, seat_ids: copy(r.seat_ids)})), refundable_until: st.refundable_until,
    claim_ids: S.data.claims.filter(cl => cl.purchase_id === p.purchase_id).map(cl => cl.claim_id), open_claim_id: openClaimOf(S, p.purchase_id)?.claim_id ?? null,
    claimable_seat_ids: claimableSeats(S, p)};
}
// Claims can be filed until the show's end plus 72 hours (no end while the show is postponed).
function claimWindow(S, p) {
  const {at, venue} = show(S, p.show_id);
  return at.status === 'cancelled' ? null : P.claimWindowCloses(at.ends_at, venue.time_zone);
}
function claimOut(S, cl) {
  const p = S.idx.purchases.get(cl.purchase_id);
  return {claim_id: cl.claim_id, purchase_id: cl.purchase_id, ...showBrief(S, p.show_id), reason: cl.reason, seat_ids: copy(cl.seat_ids),
    preferred_remedy: cl.preferred_remedy, note: cl.note, filed_at: cl.filed_at, status: cl.status, decided_at: cl.decided_at, decision: cl.decision,
    decision_note: cl.decision_note, replacement_seat_ids: copy(cl.replacement_seat_ids), refund_cents: cl.refund_cents, withdrawn_at: cl.withdrawn_at,
    closed_at: cl.closed_at, window_closes_at: claimWindow(S, p)};
}

// ---- Alerts ----
// An active alert reads expired at the earlier of its expires_at and the show's listing cutoff.
function alertState(S, a) {
  const terms = a.terms_history[a.terms_history.length - 1], {at} = show(S, a.show_id);
  const ends = [terms.expires_at, at.cutoff_at].filter(x => x !== null).sort((x, y) => instant(x) - instant(y));
  const expiresAt = ends[0] ?? null;
  return {terms, expires_effective_at: expiresAt, status: a.status === 'active' && expiresAt !== null && S.t >= instant(expiresAt) ? 'expired' : a.status};
}
function alertOut(S, a) {
  const st = alertState(S, a), t = st.terms, m = a.triggered_listing_id === null ? null : S.idx.market.get(a.triggered_listing_id);
  const priceThen = m && m.price_history.filter(h => instant(h.at) <= instant(a.triggered_at)).at(-1).price_per_ticket_cents;
  return {alert_id: a.alert_id, ...showBrief(S, a.show_id), quantity: t.quantity, max_all_in_per_ticket_cents: t.max_all_in_per_ticket_cents,
    adjacent_only: t.adjacent_only, section_ids: t.section_ids === null ? null : copy(t.section_ids), expires_at: t.expires_at,
    expires_effective_at: st.expires_effective_at, created_at: a.created_at, status: st.status, triggered_at: a.triggered_at,
    triggered_listing: m ? {listing_id: m.listing_id, section_id: m.section_id, row: m.row, seat_ids: copy(m.seat_ids),
      all_in_per_ticket_cents: P.allIn(S.fees, priceThen)} : null, deleted_at: a.deleted_at, closed_at: a.closed_at};
}
// The cheapest of other fans' active listings that can sell the alert's quantity within its price and seat filters.
function alertMatch(S, showId, terms) {
  return S.data.market_listings.filter(m => m.show_id === showId).map(m => offer(S, 'market', m)).filter(o => {
    if (o.status !== 'active' || !P.quantities(o.split, o.seats.length).includes(terms.quantity)) return false;
    const seats = P.allocate(o.seats, terms.quantity);
    return o.all_in <= terms.max_all_in_per_ticket_cents && (!terms.adjacent_only || P.adjacent(seats))
      && (terms.section_ids === null || terms.section_ids.includes(o.section_id));
  }).sort((a, b) => a.all_in - b.all_in || a.record.listing_id.localeCompare(b.record.listing_id))[0] ?? null;
}

const noticeOut = n => ({notice_id: n.notice_id, created_at: n.created_at, kind: n.kind, summary: n.summary, show_id: n.show_id, listing_id: n.listing_id,
  sale_id: n.sale_id, purchase_id: n.purchase_id, claim_id: n.claim_id, alert_id: n.alert_id});

// Whether a record made while a market listing's price entry was in effect could use it: a purchase from the listing, or a
// sale of the person's in its section, at the entry's instant and logged after the entry's event (an entry with no
// logged event came first), and before the activity row `until` when given. A record with no row is from the seed: it
// came after an entry from the seed (made at that price), and before every logged one. Only then does a later price at the same
// instant follow that entry instead of replacing it (events.cjs market.update; model.cjs checks the same).
function priceUsed(data, m, entry, until = Infinity) {
  const t = instant(entry.at), seq = new Map();
  for (const r of data.activity) {
    const key = r.actor === 'event' ? 'event:' + r.event_id : r.action === 'turnrow.purchases.create' ? 'purchase:' + r.object_id : null;
    if (key && !seq.has(key)) seq.set(key, r.seq);
  }
  const from = seq.get('event:' + entry.event_id) ?? 0, between = key => (seq.has(key) ? seq.get(key) > from && seq.get(key) < until : from === 0);
  const section = s => {const k = data.wallet.find(x => x.ticket_id === s.ticket_ids[0]); return k ? seatParts(k.seat_id).section_id : null;};
  return data.purchases.some(p => p.listing_id === m.listing_id && instant(p.purchased_at) === t && between('purchase:' + p.purchase_id))
    || data.sales.some(s => s.show_id === m.show_id && instant(s.sold_at) === t && between('event:' + s.event_id) && section(s) === m.section_id);
}

module.exports = {state, show, showBrief, priceUsed, openClaimOf, listingLive, liveWhenVoided, sectionName, seatInfo, seatExists, showSummary, showFull, venueOut, marketState, othersInSection,
  terms, ownState, ticketState, ticketOut, listingOut, offer, buyable, forQuantity, offerOut, currentPrice, saleState, saleOut, seatsOf, seatList,
  ledgerEntries, purchaseState, purchaseOut, claimWindow, claimOut, alertState, alertOut, alertMatch, noticeOut};
