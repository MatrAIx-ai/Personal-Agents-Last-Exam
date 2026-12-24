'use strict';
// Infra-applied incoming events. Core deduplicates event IDs (a replay changes nothing), sets the clock to event.at and
// rolls back a failure, so an event that fails stores nothing and leaves no receipt. Effects reach only records that
// exist at the event time; each applied event adds one activity row, and the seeded future of what it touches is
// replaced (supersede.cjs).
const {fail, instant, stampOf, zonedTime, HOUR, copy, seatParts, seatOrder, dollars} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const V = require('./views.cjs');
const P = require('./pricing.cjs');
const {cut, restatus, laterSectionSales} = require('./supersede.cjs');
const {eventActivity} = require('./activity.cjs');
const {addNotice} = require('./notices.cjs');
const {saleCreate} = require('./sales.cjs');
const {purchaseDeliver, voidTickets, ledgerId} = require('./purchases.cjs');
const {claimDecision} = require('./claims.cjs');
const {takeDown, takenDownLine, which, is} = require('./takedown.cjs');
const alerts = require('./alerts.cjs');

const invalid = message => fail('invalid_event', message);
const fmt = value => value.replace('T', ' ').slice(0, 16);

// ---- market.update ----
// Adds (with a full listing record), reprices or removes other fans' market listings by ID, in order. Each price is
// checked against the show's cap (above_price_cap); an ID that is not on the market at the event time fails the whole
// event with not_found. A reprice or removal cuts that listing's seeded later prices and removal back to the event
// time and replaces the person's seeded later purchases from it. Active alerts are then rechecked.
function marketUpdate(ctx, data, event) {
  const at = stampOf(data, event.at), t = instant(event.at), previous = [];
  const counts = {added_count: 0, repriced_count: 0, removed_count: 0, later_prices_count: 0, later_removals_count: 0, later_purchases_count: 0};
  for (const change of event.payload.changes) {
    const S = V.state(data, event.at), id = change.listing_id;
    if (change.op === 'add') {
      const l = change.listing;
      if (data.market_listings.some(m => m.listing_id === id) || data.listings.some(m => m.listing_id === id)) invalid('Listing ID ' + id + ' is already used.');
      const {show, venue, at: when} = V.show(S, l.show_id);
      if (l.seat_ids.some(s => !V.seatExists(venue, s) || seatParts(s).section_id !== l.section_id || seatParts(s).row !== l.row)) {
        invalid('Listing ' + id + ' names seats outside ' + venue.name + ' section ' + l.section_id + ' row ' + l.row + '.');
      }
      if (P.faceValue(show, l.section_id) === null) invalid('Show ' + show.show_id + ' has no face value for section ' + l.section_id + '.');
      if (!show.rules.delivery_methods.includes(l.delivery_method)) fail('delivery_method_not_allowed', show.title + ' allows only ' + show.rules.delivery_methods.join(' and ') + '.');
      if (when.starts_at !== null && instant(l.in_hand_at) > instant(P.latestInHand(when.starts_at, venue.time_zone))) {
        invalid('Listing ' + id + ' is in hand later than 2 hours before the start.');
      }
      const busy = S.data.market_listings.filter(m => m.show_id === l.show_id && V.marketState(S, m).status !== 'removed')
        .some(m => m.seat_ids.some(s => l.seat_ids.includes(s)));
      const mine = S.data.wallet.some(k => k.show_id === l.show_id && l.seat_ids.includes(k.seat_id) && V.ticketState(S, k).status !== 'transferred');
      if (busy || mine) invalid('Listing ' + id + ' offers a seat that is already on the market or in the account\'s wallet.');
      checkCap(show, l.section_id, l.price_per_ticket_cents, id);
      cut(data, event.at, {sales: laterSectionSales(data, event.at, l.show_id, l.section_id)});
      data.market_listings.push({listing_id: id, show_id: l.show_id, seller_label: l.seller_label, section_id: l.section_id, row: l.row,
        seat_ids: [...l.seat_ids].sort(seatOrder), split_rule: l.split_rule, delivery_method: l.delivery_method, in_hand_at: l.in_hand_at, created_at: at,
        created_event_id: event.event_id, price_history: [{at, price_per_ticket_cents: l.price_per_ticket_cents, event_id: event.event_id}],
        removed_at: null, removed_event_id: null});
      previous.push({listing_id: id, before: null});
      counts.added_count++;
      continue;
    }
    const shown = S.idx.market.get(id);
    if (!shown || shown.removed_at !== null) fail('not_found', 'Listing ' + id + ' is not on the market at ' + event.at + '.');
    if (change.op === 'reprice') checkCap(V.show(S, shown.show_id).show, shown.section_id, change.price_per_ticket_cents, id);
    const later = data.purchases.filter(p => p.listing_id === id && instant(p.purchased_at) > t).map(p => p.purchase_id);
    counts.later_purchases_count += later.length;
    cut(data, event.at, {purchases: later, sales: laterSectionSales(data, event.at, shown.show_id, shown.section_id)});
    // The replaced value is the listing as it was at the event time, after its seeded later history is cut.
    const stored = data.market_listings.find(m => m.listing_id === id), kept = stored.price_history.filter(p => instant(p.at) <= t);
    counts.later_prices_count += stored.price_history.length - kept.length;
    if (stored.removed_at !== null) counts.later_removals_count++;
    stored.price_history = kept; stored.removed_at = null; stored.removed_event_id = null;
    previous.push({listing_id: id, before: copy(stored)});
    if (change.op === 'reprice') {
      // A reprice at the instant of the listing's last price replaces that entry, unless a purchase from the listing or a
      // sale for its show was made at that instant: that record was made at the price then in effect, which stays in the
      // history, and the new price follows it at the same instant (model.cjs checks each record against it).
      const entry = {at, price_per_ticket_cents: change.price_per_ticket_cents, event_id: event.event_id}, last = kept[kept.length - 1];
      const usedNow = data.purchases.some(p => p.listing_id === id && instant(p.purchased_at) === t) || data.sales.some(x => x.show_id === shown.show_id && instant(x.sold_at) === t);
      if (instant(last.at) === t && !usedNow) kept[kept.length - 1] = {...entry, at: last.at}; else kept.push(entry);
      counts.repriced_count++;
    } else {
      stored.removed_at = at; stored.removed_event_id = event.event_id;
      counts.removed_count++;
    }
  }
  const fired = alerts.recheck(data, event);
  eventActivity(data, event, {object_type: 'market', object_id: event.event_id, replaced: {market_listings: previous, alerts: fired.triggered}});
  log(ctx, 'turnrow.market_updated', {...counts, ...fired.counts});
  return data;
}
function checkCap(show, sectionId, price, id) {
  const cap = P.capCents(show, sectionId);
  if (cap !== null && price > cap) fail('above_price_cap', 'Listing ' + id + ' at ' + dollars(price) + ' is above the ' + dollars(cap) + ' cap for ' + show.title + ' section ' + sectionId + '.');
}

// ---- show.change ----
// Cancels, postpones or reschedules a show (W7). Nothing changes once the show has started or after a cancellation,
// and a reschedule never moves the start earlier, so a failed sale and its penalty can never be undone.
function showChange(ctx, data, event) {
  const p = event.payload, S = V.state(data, event.at), at = stampOf(data, event.at), t = instant(event.at);
  const {show, venue: place, at: now} = V.show(S, p.show_id);
  if ((p.change === 'rescheduled') !== (p.new_starts_at !== undefined && p.new_ends_at !== undefined) || (p.change !== 'rescheduled' && (p.new_starts_at || p.new_ends_at))) {
    invalid('New times come with a reschedule, and only with one.');
  }
  if (now.status === 'cancelled') fail('invalid_change', show.title + ' is already cancelled.');
  if (now.started) fail('invalid_change', show.title + ' started at ' + now.starts_at + '; it can no longer change.');
  if (p.change === 'postponed' && now.status === 'postponed') fail('invalid_change', show.title + ' is already postponed.');
  if (p.change === 'rescheduled') {
    if (instant(p.new_starts_at) >= instant(p.new_ends_at)) invalid('The new start is not before the new end.');
    const from = now.starts_at ?? show.starts_at;
    if (instant(p.new_starts_at) <= instant(from) || instant(p.new_starts_at) <= t) {
      fail('invalid_change', 'A reschedule moves ' + show.title + ' later than ' + from + '; ' + p.new_starts_at + ' is not.');
    }
  }
  // A show change replaces the seeded future of the show and of every account record for it.
  const counts = cut(data, event.at, {shows: [p.show_id]});
  const before = V.state(data, event.at), stored = data.shows.find(s => s.show_id === p.show_id), previousShow = copy(stored);
  const snapshot = kind => copy(data[kind].filter(r => (kind === 'claims' ? data.purchases.find(x => x.purchase_id === r.purchase_id).show_id : r.show_id) === p.show_id));
  const replaced = {show: previousShow, listings: snapshot('listings'), sales: snapshot('sales'), purchases: snapshot('purchases'), claims: snapshot('claims'),
    alerts: snapshot('alerts')};
  stored.changes.push({at, change: p.change, new_starts_at: p.new_starts_at ?? null, new_ends_at: p.new_ends_at ?? null, event_id: event.event_id});
  const lines = [], what = {listings: 0, sales: 0, purchases: 0, claims: 0, alerts: 0};
  const listings = before.data.listings.filter(l => l.show_id === p.show_id).map(l => ({l, st: V.ownState(before, l).status}));
  const sales = before.data.sales.filter(s => s.show_id === p.show_id).map(s => ({s, st: V.saleState(before, s)}));
  // A postponement or reschedule reopens a listing that reads closed at the cutoff (paused, then active again). One that
  // holds an unsold seat that cannot be listed is taken down instead: a seat named in an open claim (its decision voids or
  // replaces it) or a void one. The notice names the show, the seats and why.
  const claimOf = k => V.openClaimOf(before, k.purchase_id, k.seat_id);
  const down = p.change === 'cancelled' ? [] : takeDown(before, data, at, k => k.voided_at !== null || !!claimOf(k), ['closed', 'paused']);
  for (const x of down) {
    const claimed = x.tickets.filter(k => k.voided_at === null), voided = x.tickets.filter(k => k.voided_at !== null);
    const claims = [...new Set(claimed.map(k => claimOf(k).claim_id))], seats = ks => ks.map(k => k.seat_id);
    const waits = claimed.length ? which(x, place, seats(claimed)) + (claimed.length === 1 ? ' waits' : ' wait') + ' for the decision on claim ' + claims.join(', ') : '';
    const gone = voided.length ? which(x, place, seats(voided)) + is(voided) + ' void' : '';
    const why = [waits, gone].filter(Boolean).join(', and ');
    lines.push(takenDownLine(x, place, show.title, why).replace(' is taken down: ', ' is taken down, not reopened: '));
    what.listings++;
  }
  const isDown = x => down.some(y => y.listing_id === x.l.listing_id);
  if (p.change === 'cancelled') {
    const voided = data.wallet.filter(k => k.show_id === p.show_id && k.voided_at === null && V.ticketState(before, before.idx.tickets.get(k.ticket_id)).status !== 'transferred');
    for (const k of voided) {k.voided_at = at; k.void_reason = 'show_cancelled';}
    // Every listing still up for the show holds tickets that are now void: each is taken down, never left closed.
    const gone = new Set(voided.map(k => k.ticket_id)), closedDown = takeDown(before, data, at, k => gone.has(k.ticket_id));
    for (const x of closedDown) lines.push(takenDownLine(x, place, show.title, 'the event is cancelled, so ' + which(x, place) + is(x.seats) + ' void'));
    what.listings = closedDown.length;
    if (voided.length) lines.push('Tickets void: ' + V.seatList(voided.map(k => k.seat_id).sort(seatOrder), place) + ' (the issuer refunds primary tickets outside Turnrow).');
    for (const {s, st} of sales) {
      if (st.status === 'cancelled_by_seller' || st.status === 'cancelled_show') continue;
      const stored2 = data.sales.find(x => x.sale_id === s.sale_id);
      stored2.cancelled_at = at; stored2.cancelled_by = 'show';
      lines.push('Sale ' + s.sale_id + ' cancelled; its ' + dollars(st.payout.net_cents) + ' payout is cancelled, with no fee or penalty.');
      what.sales++;
    }
    for (const purchase of before.data.purchases.filter(x => x.show_id === p.show_id)) {
      const buy = data.purchases.find(x => x.purchase_id === purchase.purchase_id), refunded = c.refundedSeats(buy), seats = buy.seat_ids.filter(x => !refunded.has(x));
      if (!seats.length) continue;
      const amount = seats.length * (buy.price_per_ticket_cents + buy.buyer_fee_per_ticket_cents);
      buy.refunds.push({at, amount_cents: amount, reason: 'show_cancelled', seat_ids: seats, claim_id: null});
      data.ledger.push({entry_id: ledgerId(data, event.at, event.event_id + '|' + buy.purchase_id), at, kind: 'refund', amount_cents: amount, sale_id: null,
        purchase_id: buy.purchase_id, claim_id: null, description: show.title + ' cancelled: refund for ' + V.seatList(seats, place), request_id: null, event_id: event.event_id});
      voidTickets(data, buy, null, at, 'show_cancelled');
      lines.push('Purchase ' + buy.purchase_id + ' refunded ' + dollars(amount) + ' to your card.');
      what.purchases++;
    }
    for (const cl of before.data.claims.filter(x => x.status === 'open' && before.idx.purchases.get(x.purchase_id).show_id === p.show_id)) {
      data.claims.find(x => x.claim_id === cl.claim_id).closed_at = at;
      lines.push('Claim ' + cl.claim_id + ' closed.');
      what.claims++;
    }
    for (const a of before.data.alerts.filter(x => x.show_id === p.show_id && V.alertState(before, x).status === 'active')) {
      data.alerts.find(x => x.alert_id === a.alert_id).closed_at = at;
      lines.push('Alert ' + a.alert_id + ' closed.');
      what.alerts++;
    }
  } else if (p.change === 'postponed') {
    const active = listings.filter(x => x.st === 'active' && !isDown(x));
    if (active.length) lines.push('Listings paused: ' + active.map(x => x.l.listing_id).join(', ') + '.');
    const held = sales.filter(x => x.st.payout.status === 'pending');
    if (held.length) lines.push('Payouts on hold: ' + held.map(x => x.s.sale_id + ' (' + dollars(x.st.payout.net_cents) + ')').join(', ') + '.');
    what.listings += active.length; what.sales = held.length;
  } else {
    const paused = listings.filter(x => x.st === 'paused' && !isDown(x));
    if (paused.length) lines.push('Listings active again: ' + paused.map(x => x.l.listing_id).join(', ') + '.');
    const venue = V.show(before, p.show_id).venue, pays = P.paysOn(p.new_ends_at, venue.time_zone);
    const moved = sales.filter(x => ['pending', 'on_hold'].includes(x.st.payout.status));
    if (moved.length) lines.push('Payouts now paid on ' + fmt(pays) + ': ' + moved.map(x => x.s.sale_id).join(', ') + '.');
    const days = show.rules.reschedule_refund_days, purchases = before.data.purchases.filter(x => x.show_id === p.show_id && x.status !== 'refunded');
    if (days > 0 && purchases.length) lines.push('Purchases can be refunded until ' + fmt(zonedTime(t + days * 24 * HOUR, venue.time_zone)) + ': '
      + purchases.map(x => x.purchase_id).join(', ') + '.');
    what.listings += paused.length; what.sales = moved.length;
  }
  restatus(data);
  const head = p.change === 'cancelled' ? show.title + ' is cancelled.' : p.change === 'postponed' ? show.title + ' is postponed; a new date will follow.'
    : show.title + ' is rescheduled to ' + fmt(p.new_starts_at) + '-' + p.new_ends_at.slice(11, 16) + '; your tickets stay valid for the new date.';
  addNotice(data, event, at, 'show_change', p.show_id, [head, ...lines].join(' '), {show_id: p.show_id});
  eventActivity(data, event, {object_type: 'show', object_id: p.show_id, replaced});
  log(ctx, 'turnrow.show_changed', {show_id: p.show_id, listings_count: what.listings, sales_count: what.sales, purchases_count: what.purchases,
    claims_count: what.claims, alerts_count: what.alerts, ...counts});
  return data;
}

const HANDLERS = {'sale.create': saleCreate, 'purchase.deliver': purchaseDeliver, 'claim.decision': claimDecision, 'show.change': showChange,
  'market.update': marketUpdate};

function applyEvent(ctx, data, event) {
  if (HANDLERS[event.operation]) return HANDLERS[event.operation](ctx, data, event);
  fail('invalid_event', 'Unsupported operation.');
}

module.exports = {applyEvent};
