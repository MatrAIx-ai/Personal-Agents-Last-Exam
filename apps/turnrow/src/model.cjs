'use strict';
// Record consistency for the catalog and the bound account's state ('invalid_seed'). Core runs this on every loaded
// seed and again after every committed write or event, so it never looks at the run clock: a seed may hold records
// dated after the clock (see catalog.visible). Checks that depend on time are made at each record's own time, with
// the same as-of functions the reads use, so a seed that runs past its clock is valid at any clock.
const {fail, hasOffset, instant, zonedInstant, validTimeZone, references, seatParts, seatOrder} = require('./domain-utils.cjs');
const c = require('./catalog.cjs');
const V = require('./views.cjs');
const P = require('./pricing.cjs');

// Listings of both kinds share one ID namespace, so a listing_id names one listing whoever owns it.
const KINDS = [
  ['venues', 'venue_id', 'venue'], ['shows', 'show_id', 'show'], ['market_listings', 'listing_id', 'listing'], ['listings', 'listing_id', 'listing'],
  ['wallet', 'ticket_id', 'ticket'], ['sales', 'sale_id', 'sale'], ['purchases', 'purchase_id', 'purchase'], ['claims', 'claim_id', 'claim'],
  ['alerts', 'alert_id', 'alert'], ['ledger', 'entry_id', 'ledger entry'], ['notices', 'notice_id', 'notice'],
];
const TIME_KEY = /(^at$|_at$|^deliver_by$)/;
// The proposal's lower bound on history: nothing before 2025-01-01 in the account's time zone.
const EARLIEST_DATE = '2025-01-01';

const need = (ok, message) => {if (!ok) fail('invalid_seed', message);};
// Times are compared as instants, so the same moment written with another UTC offset is the same time.
const same = (a, b) => a !== null && b !== null && instant(a) === instant(b);
const without = (data, list, record) => ({...data, [list]: data[list].filter(x => x !== record)});
// The records of one show. Every check below that needs a clock-cut view concerns a single show (its tickets,
// listings, sales, market listings and purchases), so it builds the view from that show's records only: the same
// answers, on a small part of the data.
function forShow(data, showId) {
  const purchases = data.purchases.filter(p => p.show_id === showId), bought = new Set(purchases.map(p => p.purchase_id));
  return {...data, shows: data.shows.filter(s => s.show_id === showId), market_listings: data.market_listings.filter(m => m.show_id === showId),
    wallet: data.wallet.filter(k => k.show_id === showId), listings: data.listings.filter(l => l.show_id === showId),
    sales: data.sales.filter(x => x.show_id === showId), purchases, claims: data.claims.filter(c => bought.has(c.purchase_id)),
    alerts: data.alerts.filter(a => a.show_id === showId), ledger: [], notices: [], activity: []};
}

function validateVenue(v) {
  const label = 'Venue ' + v.venue_id;
  need(validTimeZone(v.time_zone), label + ' has an unknown time zone.');
  const sections = new Set();
  for (const s of v.sections) {need(!sections.has(s.section_id), label + ' lists section ' + s.section_id + ' twice.'); sections.add(s.section_id);}
  const rows = new Set();
  for (const r of v.rows) {
    const key = r.section_id + '-' + r.row;
    need(sections.has(r.section_id), label + ' row ' + key + ' is in an unknown section.');
    need(!rows.has(key), label + ' lists row ' + key + ' twice.'); rows.add(key);
    need(r.first_seat <= r.last_seat, label + ' row ' + key + ' ends before it starts.');
    need([...r.aisle_seats, ...r.obstructed_seats].every(n => n >= r.first_seat && n <= r.last_seat), label + ' row ' + key + ' flags a seat it does not have.');
  }
}

// A show change obeys the show.change rules at its own time: nothing after a cancellation or once the show has
// started, and a reschedule never moves the start earlier.
function validateShow(idx, s) {
  const label = 'Show ' + s.show_id, venue = idx.venues.get(s.venue_id);
  need(venue, label + ' references an unknown venue.');
  need(instant(s.announced_at) <= instant(s.starts_at) && instant(s.starts_at) < instant(s.ends_at), label + ' must be announced before it starts and start before it ends.');
  const sections = new Set();
  for (const f of s.face_values) {
    need(venue.sections.some(x => x.section_id === f.section_id) && !sections.has(f.section_id), label + ' has a face value for an unknown or repeated section.');
    sections.add(f.section_id);
  }
  let previous = {status: 'scheduled', starts_at: s.starts_at, ends_at: s.ends_at}, last = instant(s.announced_at);
  for (const ch of s.changes) {
    need(instant(ch.at) >= last, label + ' changes must be in time order, after the announcement.');
    need(previous.status !== 'cancelled', label + ' changes after it was cancelled.');
    need(previous.starts_at === null || instant(ch.at) < instant(previous.starts_at), label + ' changes after it started.');
    if (ch.change === 'rescheduled') {
      need(ch.new_starts_at !== null && ch.new_ends_at !== null && instant(ch.new_starts_at) < instant(ch.new_ends_at), label + ' is rescheduled without valid new times.');
      need(instant(ch.new_starts_at) > instant(previous.starts_at ?? s.starts_at) && instant(ch.new_starts_at) > instant(ch.at),
        label + ' is rescheduled to an earlier time.');
    } else need(ch.new_starts_at === null && ch.new_ends_at === null, label + ' has new times on a ' + ch.change + ' change.');
    last = instant(ch.at);
    previous = c.timeline({...s, changes: s.changes.slice(0, s.changes.indexOf(ch) + 1)});
  }
}

function seatCheck(venue, show, seatIds, label) {
  need(seatIds.every(id => V.seatExists(venue, id)), label + ' names a seat missing from ' + venue.name + '.');
  need(seatIds.every(id => P.faceValue(show, seatParts(id).section_id) !== null), label + ' names a seat in a section without a face value.');
}
const capOk = (show, sectionId, price) => {const cap = P.capCents(show, sectionId); return cap === null || price <= cap;};

function validateSeed(ctx, data) {
  references(ctx, data);
  need(validTimeZone(data.time_zone), 'The account has an unknown time zone.');
  for (const [list, key, label] of KINDS) {
    const seen = new Set();
    for (const item of data[list]) {need(!seen.has(item[key]), 'Duplicate ' + label + ' ID: ' + item[key] + '.'); seen.add(item[key]);}
  }
  const shared = new Set(data.market_listings.map(m => m.listing_id));
  for (const l of data.listings) need(!shared.has(l.listing_id), 'Duplicate listing ID: ' + l.listing_id + ' is both a market and an own listing.');
  // Compared as instants: the start of 2025-01-01 in the account's time zone.
  const earliest = zonedInstant(EARLIEST_DATE, '00:00', data.time_zone);
  (function times(value, key) {
    if (typeof value === 'string' && key && TIME_KEY.test(key)) {
      need(hasOffset(value), 'Timestamp ' + key + ' "' + value + '" has no UTC offset.');
      need(instant(value) >= earliest, 'Timestamp ' + key + ' "' + value + '" is before 2025-01-01.');
    } else if (Array.isArray(value)) value.forEach(v => times(v, key));
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) times(v, k);
  })(data, null);
  const idx = c.index(data);

  data.venues.forEach(validateVenue);
  data.shows.forEach(s => validateShow(idx, s));
  // Same-instant order across kinds. A run's clock does not move by itself, so an Infra event often follows an Agent
  // write, or another event, at the same instant. The activity log numbers the run's committed writes and events in
  // order; a record from the loaded seed has no row and came before all of them. A listing, sale or purchase is checked
  // against the data as it was when it was made: without what the events logged after it at its instant brought (a show
  // change; a market listing added, repriced or removed). Those events found it there and acted on it, as they would a
  // minute later. Seeded events at a seeded record's instant are taken as before it.
  // Only a creation row dates a record: a record from the seed may have later rows (an edit, a delisting, a refund) and
  // still came before every logged event.
  const logged = new Map(), eventsAt = new Map();
  for (const row of data.activity) {
    const key = row.actor === 'event' ? 'event:' + row.event_id : row.object_type + ':' + row.object_id;
    const creates = row.actor === 'event' || row.action === 'turnrow.' + row.object_type + 's.create';
    if (creates && !logged.has(key)) logged.set(key, row.seq);
    if (row.actor === 'event') {const t = instant(row.at); if (!eventsAt.has(t)) eventsAt.set(t, []); eventsAt.get(t).push(row);}
  }
  // The events logged after a record (by its creation row's key) at its instant.
  const loggedAfter = (key, at) => {const seq = logged.get(key) ?? 0; return new Set((eventsAt.get(instant(at)) ?? []).filter(r => r.seq > seq).map(r => r.event_id));};
  const withoutChanges = (s, events) => events?.size && s.changes.some(ch => events.has(ch.event_id)) ? {...s, changes: s.changes.filter(ch => !events.has(ch.event_id))} : s;
  // The data without what the given events brought (a market listing keeps at least its first price).
  function asBefore(events) {
    if (!events.size) return data;
    return {...data, shows: data.shows.map(s => withoutChanges(s, events)),
      market_listings: data.market_listings.filter(m => !events.has(m.created_event_id)).map(m => {
        const prices = m.price_history.filter(p => !events.has(p.event_id)), gone = events.has(m.removed_event_id);
        if (prices.length === m.price_history.length && !gone) return m;
        return {...m, price_history: prices.length ? prices : m.price_history, ...(gone ? {removed_at: null, removed_event_id: null} : {})};
      })};
  }
  const showAt = (showId, t, events) => {const s = c.rewind.show(withoutChanges(idx.shows.get(showId), events), instant(t)); return s && c.showState(s, idx.venues.get(s.venue_id), t);};

  // Other fans' market listings: seats in one section and row of the venue, a delivery method the show allows, every
  // price within the cap, and no seat in two of them at once. A price history moves forward in time; two entries share
  // an instant only when the later one is a logged event and a purchase from the listing or a sale in its section was
  // made at the earlier price, logged between the two (views.priceUsed; market.update then adds the new price instead of
  // replacing the one that record was made at). A price that is never in effect is refused.
  const marketForward = (m, p, q) => instant(q.at) > instant(p.at)
    || instant(q.at) === instant(p.at) && logged.has('event:' + q.event_id) && V.priceUsed(data, m, p, logged.get('event:' + q.event_id));
  for (const m of data.market_listings) {
    const label = 'Market listing ' + m.listing_id, show = idx.shows.get(m.show_id);
    need(show, label + ' references an unknown show.');
    const venue = idx.venues.get(show.venue_id);
    seatCheck(venue, show, m.seat_ids, label);
    need(m.seat_ids.every(id => seatParts(id).section_id === m.section_id && seatParts(id).row === m.row), label + ' has seats outside section ' + m.section_id + ' row ' + m.row + '.');
    need(show.rules.delivery_methods.includes(m.delivery_method), label + ' uses a delivery method the show does not allow.');
    need(instant(show.announced_at) <= instant(m.created_at), label + ' is created before its show was announced.');
    need(same(m.price_history[0].at, m.created_at) && m.price_history.every((p, i) => i === 0 || marketForward(m, m.price_history[i - 1], p)),
      label + ' price history must start at created_at and be in time order.');
    need(m.price_history.every(p => capOk(show, m.section_id, p.price_per_ticket_cents)), label + ' is priced above the show\'s cap.');
    need(m.removed_at === null || instant(m.removed_at) >= instant(m.price_history[m.price_history.length - 1].at), label + ' is removed before its last price change.');
  }
  // Seats offered twice at once: only listings of the same show that share a seat are compared.
  const seatOwners = new Map();
  for (const m of data.market_listings) for (const id of m.seat_ids) {const k = m.show_id + '|' + id; seatOwners.set(k, [...(seatOwners.get(k) ?? []), m]);}
  const pairs = new Set();
  for (const owners of seatOwners.values()) for (let i = 0; i < owners.length; i++) for (let j = i + 1; j < owners.length; j++) pairs.add([owners[i], owners[j]]);
  for (const [a, b] of pairs) {
    const [first, second] = instant(a.created_at) <= instant(b.created_at) ? [a, b] : [b, a];
    need(first.removed_at !== null && instant(first.removed_at) <= instant(second.created_at), 'Market listings ' + a.listing_id + ' and ' + b.listing_id + ' offer the same seat at once.');
  }

  // Wallet tickets: a real seat, the section's face value, and an origin that matches the source.
  const seatsHeld = new Set();
  for (const k of data.wallet) {
    const label = 'Ticket ' + k.ticket_id, show = idx.shows.get(k.show_id);
    need(show, label + ' references an unknown show.');
    seatCheck(idx.venues.get(show.venue_id), show, [k.seat_id], label);
    need(instant(k.imported_at) >= instant(show.announced_at), label + ' is in the wallet before its show was announced.');
    need(!seatsHeld.has(k.show_id + '|' + k.seat_id), label + ' repeats seat ' + k.seat_id + ' for ' + k.show_id + '.'); seatsHeld.add(k.show_id + '|' + k.seat_id);
    need(k.face_value_cents === P.faceValue(show, seatParts(k.seat_id).section_id), label + ' face value differs from the show\'s face value for its section.');
    need((k.voided_at === null) === (k.void_reason === null) && (k.voided_at === null || instant(k.voided_at) >= instant(k.imported_at)), label + ' has an inconsistent void.');
    if (k.source === 'primary_import') need(k.issuer_label !== null && k.purchase_id === null && k.claim_id === null, label + ' is a primary import without an issuer, or names a purchase.');
    else {
      const p = idx.purchases.get(k.purchase_id), claim = k.claim_id === null ? null : idx.claims.get(k.claim_id);
      need(p && p.show_id === k.show_id && k.issuer_label === null, label + ' references an unknown purchase.');
      if (claim) need(claim.purchase_id === p.purchase_id && claim.decision === 'replacement' && claim.replacement_seat_ids.includes(k.seat_id)
        && same(k.imported_at, claim.decided_at), label + ' is not a replacement seat of claim ' + k.claim_id + '.');
      else need(p.seat_ids.includes(k.seat_id) && p.delivered_at !== null && same(k.imported_at, p.delivered_at), label + ' is not a delivered seat of ' + p.purchase_id + '.');
    }
  }

  // Own listings: tickets held for one show, section and row when listed; the show's rules at every edit.
  need(data.payout_method_label !== null || !data.listings.length, 'An account with no payout method cannot have listings.');
  // Listings made at one instant are stored in the order they were made: the write handlers only append, and the clock
  // rule (supersede.cjs cut) keeps the order. So the state just before a listing was made leaves out that listing, the
  // listings stored after it at the same instant, and the sales from any of them (a sale is never made before its
  // listing). A ticket listed, delisted and listed again at one virtual instant is then held each time it is listed,
  // and two listings active at once on one ticket still fail, in either order.
  const madeAt = new Map();
  data.listings.forEach((l, i) => {const k = l.show_id + '|' + instant(l.created_at); if (!madeAt.has(k)) madeAt.set(k, []); madeAt.get(k).push(i);});
  // A listing's price history moves forward in time. Two entries share an instant only when a sale was made from the
  // listing at that instant: listings.update then adds the edit after the terms that sale used instead of merging them.
  const soldAt = new Set(data.sales.map(s => s.listing_id + '|' + instant(s.sold_at)));
  const forward = (l, p, q) => instant(q.at) > instant(p.at) || instant(q.at) === instant(p.at) && soldAt.has(l.listing_id + '|' + instant(q.at));
  for (const [i, l] of data.listings.entries()) {
    const label = 'Listing ' + l.listing_id, show = idx.shows.get(l.show_id), tickets = l.ticket_ids.map(id => idx.tickets.get(id));
    need(show, label + ' references an unknown show.');
    need(tickets.every(k => k && k.show_id === l.show_id), label + ' references a ticket that is not in the wallet for its show.');
    const places = tickets.map(k => seatParts(k.seat_id)), venue = idx.venues.get(show.venue_id);
    need(places.every(p => p.section_id === places[0].section_id && p.row === places[0].row), label + ' mixes sections or rows.');
    need(show.rules.delivery_methods.includes(l.delivery_method) && (l.delivery_method !== 'instant' || tickets.every(k => k.barcode_held)),
      label + ' uses a delivery method the show does not allow, or instant without a held barcode.');
    need(same(l.price_history[0].at, l.created_at) && l.price_history.every((p, i) => i === 0 || forward(l, l.price_history[i - 1], p)),
      label + ' price history must start at created_at and be in time order.');
    const notYet = new Set(madeAt.get(l.show_id + '|' + instant(l.created_at)).filter(j => j >= i).map(j => data.listings[j].listing_id));
    // A ticket voided at the instant a listing of it was made and ended there (taken down, or its seats all sold in sales
    // the seller then cancelled at that instant; a refund needs the ticket held, so it comes after) was not void yet when it
    // was listed. A listing still up at that instant gets no such reading, and nor does a ticket in a sale still live then
    // (not cancelled by that instant): a voided ticket is never also owed to a buyer.
    const t = instant(l.created_at), undoneBy = x => x.cancelled_at !== null && instant(x.cancelled_at) <= t;
    const undone = new Set(data.sales.filter(x => x.listing_id === l.listing_id && instant(x.sold_at) === t && undoneBy(x)).flatMap(x => x.ticket_ids));
    const live = new Set(data.sales.filter(x => instant(x.sold_at) <= t && !undoneBy(x)).flatMap(x => x.ticket_ids));
    const ended = l.delisted_at !== null && instant(l.delisted_at) === t || l.ticket_ids.every(id => undone.has(id));
    const unvoid = k => ended && l.ticket_ids.includes(k.ticket_id) && !live.has(k.ticket_id) && k.voided_at !== null && instant(k.voided_at) === t
      ? {...k, voided_at: null, void_reason: null} : k;
    const prior = {...data, listings: data.listings.filter(x => !notYet.has(x.listing_id)), sales: data.sales.filter(s => !notYet.has(s.listing_id)), wallet: data.wallet.map(unvoid)};
    const before = V.state(forShow(prior, l.show_id), l.created_at);
    need(showAt(l.show_id, l.created_at, loggedAfter('listing:' + l.listing_id, l.created_at))?.listing_open, label + ' was created when its show was not open for listing.');
    for (const k of tickets) {
      const held = before.idx.tickets.get(k.ticket_id);
      need(held && V.ticketState(before, held).status === 'held', label + ' lists ticket ' + k.ticket_id + ', which was not held then (a ticket in two active listings).');
    }
    for (const [i, h] of l.price_history.entries()) {
      const at = showAt(l.show_id, h.at);
      // An expiry set or changed in this entry is no later than the show's listing cutoff then (listings.create and
      // listings.update refuse a later one); one carried over unchanged is not judged again.
      const setsExpiry = h.expires_at !== null && (i === 0 || !same(h.expires_at, l.price_history[i - 1].expires_at));
      need(!setsExpiry || at.cutoff_at === null || instant(h.expires_at) <= instant(at.cutoff_at), label + ' sets an expiry after its show\'s listing cutoff.');
      need(h.pricing === 'fixed' ? h.floor_cents === null : h.floor_cents !== null && h.floor_cents <= h.price_per_ticket_cents, label + ' has an invalid floor.');
      need(capOk(show, places[0].section_id, h.price_per_ticket_cents), label + ' is priced above the show\'s cap.');
      need(h.expires_at === null || instant(h.expires_at) > instant(h.at), label + ' sets an expiry in the past.');
      need(at.starts_at === null || instant(h.in_hand_at) <= instant(P.latestInHand(at.starts_at, venue.time_zone)), label + ' is in hand later than 2 hours before the start.');
    }
    need(l.delisted_at === null || instant(l.delisted_at) >= instant(l.price_history[l.price_history.length - 1].at), label + ' is delisted before its last edit.');
    need(l.status === c.listingStatus(l, data.sales.filter(s => s.listing_id === l.listing_id), show), label + ' status ' + l.status + ' does not match its history.');
    // A live listing never holds a void ticket: one still live (views.listingLive) when an unsold ticket of it became void
    // was not taken down then. A finished one (taken down, expired, sold, or ended with its show) may keep it.
    const soldFrom = new Set(data.sales.filter(s => s.listing_id === l.listing_id).flatMap(s => s.ticket_ids));
    for (const k of tickets.filter(k => k.voided_at !== null && !soldFrom.has(k.ticket_id))) {
      const then = V.state(data, k.voided_at), stored = then.data.listings.find(x => x.listing_id === l.listing_id);
      need(!stored || !V.liveWhenVoided(then, stored, k),
        label + ' holds ticket ' + k.ticket_id + ', void since ' + k.voided_at + ', without being taken down then (a live listing never holds a void ticket).');
    }
  }

  // Sales: made from a listing active at sold_at, at the price then in effect, seats allocated lowest-numbered first;
  // amounts, deadlines and the payout follow the rules.
  // A sale event leaves the clock at its time, so the seller's next changes to the listing (an edit, the delisting) are
  // often made at the sale's own instant, and another sale may follow them there. What was made at one instant is
  // ordered by how it is stored: the listing's entries at that instant in its price history, and its sales in
  // data.sales; a delisting at that instant came after every sale there (a delisted listing sells nothing). The check
  // looks for one way to interleave the two, each kept in its stored order, in which every sale fits the terms then in
  // effect and every pairs_only entry leaves an even number of seats; with none, the data is invalid. Anything stored at
  // an earlier instant (a delisting, a price, a split rule) binds every later sale as before.
  // groups: the sales of one listing at one instant, in stored order; placed: for each sale, the index in its listing's
  // price history of the terms it was sold at, in the interleaving found.
  const fees = data.fee_schedule, groups = new Map(), placed = new Map();
  function saleProblem(s, label, before, l, at, venue) {
    const o = V.ownState(before, l);
    if (o.status !== 'active') return label + ' sells from a listing that was ' + o.status + ' then.';
    if (!P.quantities(o.terms.split_rule, o.remaining.length).includes(s.quantity) || s.ticket_ids.length !== s.quantity) return label + ' breaks the split rule.';
    const allocated = P.allocate(o.remainingSeats, s.quantity), seats = s.ticket_ids.map(id => idx.tickets.get(id).seat_id).sort(seatOrder);
    if (JSON.stringify(allocated) !== JSON.stringify(seats)) return label + ' does not take the lowest-numbered seats left.';
    if (s.price_per_ticket_cents !== o.price) return label + ' is not at the price in effect at the sale.';
    if (s.delivery_method !== l.delivery_method || !same(s.deliver_by, P.deliverBy(o.terms.in_hand_at, s.sold_at, at.starts_at, venue.time_zone))) {
      return label + ' has the wrong delivery method or deadline.';
    }
    return null;
  }
  for (const [i, s] of data.sales.entries()) {
    const label = 'Sale ' + s.sale_id, l = idx.listings.get(s.listing_id);
    need(l && l.show_id === s.show_id, label + ' references an unknown listing.');
    const show = idx.shows.get(s.show_id), venue = idx.venues.get(show.venue_id);
    // The state just before the sale: without it, and without the sales from its listing stored after it at its instant.
    const later = (x, j) => x === s || x.listing_id === s.listing_id && j > i && instant(x.sold_at) === instant(s.sold_at);
    const events = loggedAfter('event:' + s.event_id, s.sold_at), view = asBefore(events);
    const before = V.state(forShow({...view, sales: data.sales.filter((x, j) => !later(x, j))}, s.show_id), s.sold_at), shown = before.idx.listings.get(l.listing_id);
    need(shown, label + ' is dated before its listing.');
    const at = showAt(s.show_id, s.sold_at, events), t = instant(s.sold_at), history = shown.price_history;
    // The entries made at the sale's instant, after the one the listing was created with, may come before or after it.
    const firstAt = history.findIndex(h => instant(h.at) === t), fixed = firstAt < 0 ? history.length : Math.max(1, firstAt);
    const delisted = shown.delisted_at !== null && instant(shown.delisted_at) === t ? null : shown.delisted_at;
    const sales = before.data.sales.filter(x => x.listing_id === l.listing_id), showThen = before.idx.shows.get(l.show_id);
    // The show's purchases made at the sale's instant (from other fans' listings, which a match_lowest price is compared
    // with) may come before or after it, in their stored order. fits[q][k]: null when the sale fits the terms after k of
    // the entries made at its instant, with the first q of those purchases made, else the reason it does not.
    const atNow = data.purchases.filter(p => p.show_id === s.show_id && instant(p.purchased_at) === t), fits = [];
    for (let q = 0; q <= atNow.length; q++) {
      const skip = new Set(atNow.slice(q));
      const seen = q === atNow.length ? before : V.state(forShow({...view, sales: data.sales.filter((x, j) => !later(x, j)), purchases: data.purchases.filter(p => !skip.has(p))}, s.show_id), s.sold_at);
      const row = [];
      for (let k = 0; k <= history.length - fixed; k++) {
        const terms = {...shown, price_history: history.slice(0, fixed + k), delisted_at: delisted};
        row.push(saleProblem(s, label, seen, {...terms, status: c.listingStatus(terms, sales, showThen)}, at, venue));
      }
      fits.push(row);
    }
    const all = fits[atNow.length];
    need(fits.some(row => row.includes(null)), all[all.length - 1]);
    const key = l.listing_id + '|' + t;
    if (!groups.has(key)) groups.set(key, {l, t, fixed, history, purchases: atNow.length, sales: []});
    groups.get(key).sales.push({s, fits});
    need(s.subtotal_cents === s.price_per_ticket_cents * s.quantity && s.seller_fee_cents === P.sellerFee(fees, s.subtotal_cents), label + ' has wrong amounts.');
    need((s.cancelled_at === null) === (s.cancelled_by === null), label + ' has an inconsistent cancellation.');
    // A show cancellation cancels the sale at the change's time; a seller cancels an undelivered sale before the start.
    if (s.cancelled_by === 'show') need(same(s.cancelled_at, c.timeline(show).cancelled_at), label + ' is cancelled by the show at another time than its cancellation.');
    if (s.cancelled_by === 'seller') {
      const start = showAt(s.show_id, s.cancelled_at).starts_at;
      need(instant(s.cancelled_at) >= instant(s.sold_at) && (start === null || instant(s.cancelled_at) < instant(start)), label + ' is cancelled by the seller after the show started.');
    }
    if (s.delivered_at !== null) {
      need(instant(s.delivered_at) >= instant(s.sold_at) && (s.delivery_method !== 'instant' || same(s.delivered_at, s.sold_at)), label + ' is delivered before it was sold.');
      const start = showAt(s.show_id, s.delivered_at).starts_at;
      need(start === null || instant(s.delivered_at) < instant(start), label + ' is delivered after the show started.');
    } else need(s.delivery_method !== 'instant', label + ' is an instant sale that was not delivered at sale time.');
    const late = s.delivered_at !== null && instant(s.delivered_at) > instant(s.deliver_by);
    need(s.late_fee_cents === (late ? P.lateFee(fees, s.subtotal_cents) : 0), label + ' has the wrong late fee.');
    need(s.payout.net_cents === s.subtotal_cents - s.seller_fee_cents - s.late_fee_cents, label + ' payout differs from the subtotal minus fees.');
    if (s.payout.paid_at !== null) {
      const tl = c.timeline(show);
      need(s.delivered_at !== null && s.cancelled_at === null && tl.status !== 'postponed' && same(s.payout.paid_at, P.paysOn(tl.ends_at, venue.time_zone)),
        label + ' is paid other than at pays_on after delivery.');
    }
    need(s.cancelled_by !== 'seller' || s.delivered_at === null && data.ledger.some(e => e.kind === 'penalty' && e.sale_id === s.sale_id
      && same(e.at, s.cancelled_at) && e.amount_cents === P.penalty(fees, s.subtotal_cents)), label + ' is cancelled by the seller without its penalty.');
    need(s.status === c.saleStatus(s), label + ' status ' + s.status + ' does not match its history.');
  }
  // The interleaving of each listing's sales and entries at one instant. can[i][e]: with i of the sales and e of the
  // entries placed, the rest can be placed too. A sale goes after e entries when it fits there; an entry goes after i
  // sales when, if pairs_only, it leaves an even number of seats (the sales at earlier instants and those i counted).
  for (const {l, t, fixed, history, purchases: np, sales: list} of groups.values()) {
    const m = list.length, n = history.length - fixed;
    const earlier = data.sales.filter(s => s.listing_id === l.listing_id && instant(s.sold_at) < t).flatMap(s => s.ticket_ids);
    const entryOk = (i, e) => {
      if (history[fixed + e - 1].split_rule !== 'pairs_only') return true;
      const sold = new Set([...earlier, ...list.slice(0, i).flatMap(x => x.s.ticket_ids)]);
      return l.ticket_ids.filter(id => !sold.has(id)).length % 2 === 0;
    };
    // can[i][e][q]: with i of the sales, e of the entries and q of the show's purchases at that instant placed, the rest
    // can be placed too. A purchase can go anywhere: its own check does not depend on the person's sales.
    const can = Array.from({length: m + 1}, () => Array.from({length: n + 1}, () => new Array(np + 1).fill(false)));
    for (let i = m; i >= 0; i--) for (let e = n; e >= 0; e--) for (let q = np; q >= 0; q--) {
      can[i][e][q] = i === m && e === n && q === np || i < m && list[i].fits[q][e] === null && can[i + 1][e][q]
        || e < n && entryOk(i, e + 1) && can[i][e + 1][q] || q < np && can[i][e][q + 1];
    }
    if (!can[0][0][0]) {
      // Say why: the first sale that has no place after the ones stored before it, or else the pairs_only rule.
      let floor = 0;
      for (const x of list) {
        floor = x.fits[np].findIndex((f, k) => k >= floor && x.fits.some(row => row[k] === null));
        need(floor >= 0, x.fits[np][x.fits[np].length - 1]);
      }
      need(false, 'Listing ' + l.listing_id + ' is pairs_only with an odd number of seats.');
    }
    // The interleaving used: each sale as early as it can go.
    for (let i = 0, e = 0, q = 0; i < m;) {
      if (list[i].fits[q][e] === null && can[i + 1][e][q]) {placed.set(list[i].s, fixed + e - 1); i++;}
      else if (e < n && entryOk(i, e + 1) && can[i][e + 1][q]) e++;
      else q++;
    }
  }
  // pairs_only at every entry of a listing's history: an even number of its seats left then, counting the sales made
  // before the entry (at an earlier instant, or at its own instant and before it in the interleaving above).
  for (const l of data.listings) {
    const sales = data.sales.filter(s => s.listing_id === l.listing_id);
    l.price_history.forEach((h, i) => {
      if (h.split_rule !== 'pairs_only') return;
      const t = instant(h.at), sold = new Set(sales.filter(s => instant(s.sold_at) < t || instant(s.sold_at) === t && placed.get(s) < i).flatMap(s => s.ticket_ids));
      need(l.ticket_ids.filter(id => !sold.has(id)).length % 2 === 0, 'Listing ' + l.listing_id + ' is pairs_only with an odd number of seats.');
    });
  }
  // Purchases: from another fan's listing active at purchased_at, at its price then, seats lowest-numbered first.
  for (const p of data.purchases) {
    const label = 'Purchase ' + p.purchase_id, m = idx.market.get(p.listing_id);
    need(m && m.show_id === p.show_id, label + ' references an unknown market listing.');
    const show = idx.shows.get(p.show_id), venue = idx.venues.get(show.venue_id);
    const events = loggedAfter('purchase:' + p.purchase_id, p.purchased_at);
    const before = V.state(forShow(without(asBefore(events), 'purchases', p), p.show_id), p.purchased_at), shown = before.idx.market.get(m.listing_id);
    need(shown, label + ' is dated before its listing.');
    const ms = V.marketState(before, shown), at = showAt(p.show_id, p.purchased_at, events);
    need(ms.status === 'active' && P.quantities(m.split_rule, ms.remaining.length).includes(p.quantity), label + ' buys from a listing that could not sell that quantity then.');
    need(JSON.stringify(P.allocate(ms.remaining, p.quantity)) === JSON.stringify([...p.seat_ids].sort(seatOrder)) && p.seat_ids.length === p.quantity,
      label + ' does not take the lowest-numbered seats left.');
    need(p.price_per_ticket_cents === ms.price && p.buyer_fee_per_ticket_cents === P.buyerFee(fees, ms.price)
      && p.total_cents === p.quantity * (p.price_per_ticket_cents + p.buyer_fee_per_ticket_cents) && p.total_cents <= p.max_total_cents, label + ' has wrong amounts.');
    need(same(p.deliver_by, P.deliverBy(m.in_hand_at, p.purchased_at, at.starts_at, venue.time_zone)), label + ' has the wrong delivery deadline.');
    need(data.ledger.some(e => e.kind === 'charge' && e.purchase_id === p.purchase_id && same(e.at, p.purchased_at) && e.amount_cents === p.total_cents),
      label + ' has no matching charge in the ledger.');
    need(p.delivered_at === null ? !p.voided_seat_ids.length && p.delivery_event_id === null : instant(p.delivered_at) >= instant(p.purchased_at)
      && p.voided_seat_ids.every(id => p.seat_ids.includes(id)), label + ' has an inconsistent delivery.');
    if (p.delivered_at !== null) {
      // A seat refunded or replaced under a claim by the delivery arrives void: it never becomes a valid ticket.
      const settled = new Set([...p.refunds.filter(r => instant(r.at) <= instant(p.delivered_at)).flatMap(r => r.seat_ids),
        ...data.claims.filter(cl => cl.purchase_id === p.purchase_id && cl.decision === 'replacement' && cl.decided_at !== null && instant(cl.decided_at) <= instant(p.delivered_at)).flatMap(cl => cl.seat_ids)]);
      for (const seat of p.seat_ids) {
        const k = data.wallet.find(x => x.purchase_id === p.purchase_id && x.claim_id === null && x.seat_id === seat);
        need(k && (p.voided_seat_ids.includes(seat) ? same(k.voided_at, p.delivered_at) && k.void_reason === 'issuer_cancelled' : true),
          label + ' delivered seat ' + seat + ' is not in the wallet as delivered.');
        need(!settled.has(seat) || same(k.voided_at, p.delivered_at), label + ' delivered seat ' + seat + ', refunded or replaced by then, as a valid ticket.');
      }
    }
    const refunded = new Set();
    for (const r of p.refunds) {
      need(r.seat_ids.every(id => p.seat_ids.includes(id) && !refunded.has(id)) && instant(r.at) >= instant(p.purchased_at), label + ' refunds a seat twice or one it did not buy.');
      r.seat_ids.forEach(id => refunded.add(id));
      need(r.amount_cents === r.seat_ids.length * (p.price_per_ticket_cents + p.buyer_fee_per_ticket_cents), label + ' refund is not the all-in amount of its seats.');
      need(r.reason !== 'claim' || idx.claims.get(r.claim_id)?.purchase_id === p.purchase_id, label + ' refund names an unknown claim.');
      need(data.ledger.some(e => e.kind === 'refund' && e.purchase_id === p.purchase_id && same(e.at, r.at) && e.amount_cents === r.amount_cents),
        label + ' refund has no matching ledger entry.');
    }
    need(p.replaced_at === null || data.claims.some(cl => cl.purchase_id === p.purchase_id && cl.decision === 'replacement' && same(cl.decided_at, p.replaced_at)),
      label + ' is replaced without a replacement decision at that time.');
    need(p.status === c.purchaseStatus(p, data.claims), label + ' status ' + p.status + ' does not match its history.');
  }

  // Claims: one open claim per purchase at a time, inside the claim window, with decisions that match the purchase.
  // Claims filed at one instant are stored in the order they were filed (claims.file only appends), so a claim withdrawn
  // or decided at the instant another is filed came first: the order, not the time alone, says which one was open.
  for (const [i, cl] of data.claims.entries()) {
    const label = 'Claim ' + cl.claim_id, p = idx.purchases.get(cl.purchase_id);
    need(p, label + ' references an unknown purchase.');
    const show = idx.shows.get(p.show_id), venue = idx.venues.get(show.venue_id), at = showAt(p.show_id, cl.filed_at);
    need(instant(cl.filed_at) >= instant(p.purchased_at) && cl.seat_ids.every(id => p.seat_ids.includes(id)), label + ' names seats outside its purchase.');
    // An invalid_tickets claim may follow a delivery made at its own instant. A delivery at a not_delivered claim's instant
    // came after the claim: claims.file refuses not_delivered once the purchase is delivered.
    const delivered = p.delivered_at === null ? null : instant(p.delivered_at), filed = instant(cl.filed_at);
    need(cl.reason === 'not_delivered' ? (delivered === null || delivered >= filed) && filed > instant(p.deliver_by) : delivered !== null && delivered <= filed,
      label + ' does not fit its reason at filing.');
    need(at.ends_at === null || instant(cl.filed_at) <= instant(P.claimWindowCloses(at.ends_at, venue.time_zone)), label + ' is filed after the claim window.');
    need((cl.decided_at === null) === (cl.decision === null) && (cl.decided_at === null) === (cl.decision_note === null), label + ' has an inconsistent decision.');
    need([cl.decided_at, cl.withdrawn_at, cl.closed_at].filter(x => x !== null).length <= 1, label + ' ends twice.');
    need(cl.decision === 'replacement' ? cl.replacement_seat_ids.length > 0 && cl.replacement_seat_ids.every(id => V.seatExists(venue, id)) : !cl.replacement_seat_ids.length,
      label + ' replacement seats do not fit its decision.');
    need(cl.decision === 'refund' ? cl.refund_cents === 0 || p.refunds.some(r => r.claim_id === cl.claim_id && same(r.at, cl.decided_at) && r.amount_cents === cl.refund_cents) : cl.refund_cents === 0,
      label + ' refund does not match its purchase.');
    need(cl.status === c.claimStatus(cl), label + ' status ' + cl.status + ' does not match its history.');
    const end = [cl.decided_at, cl.withdrawn_at, cl.closed_at].find(x => x !== null) ?? null;
    for (const [j, other] of data.claims.entries()) {
      if (other === cl || other.purchase_id !== cl.purchase_id) continue;
      const gap = instant(other.filed_at) - instant(cl.filed_at);
      if (gap < 0 || gap === 0 && j < i) continue;
      need(end !== null && instant(end) <= instant(other.filed_at), 'Purchase ' + p.purchase_id + ' has two open claims at once.');
    }
  }

  for (const a of data.alerts) {
    const label = 'Alert ' + a.alert_id, show = idx.shows.get(a.show_id);
    need(show, label + ' references an unknown show.');
    need(instant(a.created_at) >= instant(show.announced_at), label + ' is created before its show was announced.');
    need(same(a.terms_history[0].at, a.created_at) && a.terms_history.every((h, i) => i === 0 || instant(h.at) > instant(a.terms_history[i - 1].at)),
      label + ' terms history must start at created_at and be in time order.');
    need(a.terms_history.every(h => h.section_ids === null || h.section_ids.every(id => P.faceValue(show, id) !== null)), label + ' names a section the show does not sell.');
    need((a.triggered_at === null) === (a.triggered_listing_id === null) && (a.triggered_listing_id === null || idx.market.get(a.triggered_listing_id)?.show_id === a.show_id),
      label + ' has an inconsistent trigger.');
    need([a.triggered_at, a.deleted_at, a.closed_at].filter(x => x !== null).length <= 1, label + ' ends twice.');
    need(a.status === c.alertStatus(a), label + ' status ' + a.status + ' does not match its history.');
  }

  for (const e of data.ledger) {
    const label = 'Ledger entry ' + e.entry_id;
    need(e.kind === 'penalty' ? idx.sales.has(e.sale_id) && e.purchase_id === null : idx.purchases.has(e.purchase_id) && e.sale_id === null, label + ' references the wrong record.');
    need(e.claim_id === null || idx.claims.get(e.claim_id)?.purchase_id === e.purchase_id, label + ' references an unknown claim.');
  }
  for (const n of data.notices) {
    need([['show_id', 'shows'], ['sale_id', 'sales'], ['purchase_id', 'purchases'], ['claim_id', 'claims'], ['alert_id', 'alerts']]
      .every(([key, map]) => n[key] === null || idx[map].has(n[key])) && (n.listing_id === null || idx.listings.has(n.listing_id) || idx.market.has(n.listing_id)),
    'Notice ' + n.notice_id + ' references an unknown record.');
  }
  data.activity.forEach((row, i) => need(row.seq === i + 1, 'Activity rows must be numbered 1, 2, 3 ... in order.'));
}

// Every record that has its own ID.
const records = data => KINDS.flatMap(([list]) => data[list]);

module.exports = {
  validateSeed, records,
  objects: data => KINDS.flatMap(([list, key]) => data[list].map(x => x[key])),
  references: () => [],
};
