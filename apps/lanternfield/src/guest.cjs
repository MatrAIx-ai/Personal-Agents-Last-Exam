'use strict';
// Message threads with hosts, wishlists, the account page and the read-side host summary.
const D = require('./dataset.cjs');
const C = require('./calendar.cjs');
const T = require('./time.cjs');
const R = require('./reviews.cjs');
const { compose, listingTerms } = require('./pricing.cjs');
const { fail, ms, copy, nextId, nightsOf, addDays } = require('./util.cjs');
const { zoneOf, phase, bookingView, span } = require('./common.cjs');

// ---- Messages. A thread is the account's conversation with a listing's host, about one booking or none.
// Host replies arrive only through the lanternfield.host.replied event; sending in a thread marks it read.
function threadView(data, t, full) {
  const l = D.listing(t.listing_id), h = D.host(t.host_id), b = t.booking_id ? data.bookings.find(x => x.booking_id === t.booking_id) : null;
  const last = t.messages[t.messages.length - 1];
  return { thread_id: t.thread_id, listing_id: t.listing_id, listing_title: l.title, host_id: t.host_id, host_name: h.name, booking_id: t.booking_id, check_in: b ? b.check_in : null,
    unread: t.unread, message_count: t.messages.length, last_message: last ? { from: last.from, body: last.body, sent_at: last.sent_at } : null, ...(full ? { messages: copy(t.messages) } : {}) };
}
function messagesList(data, now, a) {
  if (a.thread_id) {
    const t = data.threads.find(x => x.thread_id === a.thread_id);
    if (!t) fail('not_found', `No thread ${a.thread_id}.`);
    return { thread: threadView(data, t, true) };
  }
  const rows = data.threads.map(t => threadView(data, t, false)).sort((x, y) => ms(y.last_message ? y.last_message.sent_at : 0) - ms(x.last_message ? x.last_message.sent_at : 0));
  return { total: rows.length, unread: rows.filter(r => r.unread).length, threads: rows };
}
function messagesSend(data, now, a) {
  let t;
  if (a.thread_id) { t = data.threads.find(x => x.thread_id === a.thread_id); if (!t) fail('not_found', `No thread ${a.thread_id}.`); }
  else {
    if (!a.listing_id) fail('invalid_arguments', 'Give thread_id, or listing_id (and booking_id for a trip).');
    const l = D.listing(a.listing_id);
    if (!l) fail('not_found', `No listing ${a.listing_id}.`);
    if (a.booking_id) {
      const b = data.bookings.find(x => x.booking_id === a.booking_id);
      if (!b) fail('not_found', `No booking ${a.booking_id} on this account.`);
      if (b.listing_id !== l.listing_id) fail('invalid_arguments', `Booking ${b.booking_id} is not for ${l.listing_id}.`);
    }
    t = data.threads.find(x => x.listing_id === l.listing_id && x.booking_id === (a.booking_id || null));
    if (!t) { t = { thread_id: nextId(data, 'th'), listing_id: l.listing_id, booking_id: a.booking_id || null, host_id: l.host_id, created_at: now, unread: false, messages: [] }; data.threads.push(t); }
  }
  const m = { message_id: nextId(data, 'ms'), from: 'guest', body: a.body, sent_at: now };
  t.messages.push(m); t.unread = false;
  return { message: copy(m), thread: threadView(data, t, true) };
}

// ---- Wishlists
const itemExists = (kind, id) => kind === 'listing' ? !!D.listing(id) : kind === 'experience' ? D.load().experiences.has(id) : D.load().services.has(id);
function itemView(it) {
  const x = it.kind === 'listing' ? D.listing(it.id) : it.kind === 'experience' ? D.load().experiences.get(it.id) : D.load().services.get(it.id);
  return { ...copy(it), title: x.title, city_id: x.city_id };
}
const wishView = w => ({ wishlist_id: w.wishlist_id, name: w.name, created_at: w.created_at, count: w.items.length, items: w.items.map(itemView) });
function wishlistsList(data) { return { total: data.wishlists.length, wishlists: data.wishlists.map(wishView) }; }
function wishlistsUpdate(data, now, a) {
  const find = () => { const w = data.wishlists.find(x => x.wishlist_id === a.wishlist_id); if (!w) fail('not_found', `No wishlist ${a.wishlist_id}.`); return w; };
  const item = () => {
    if (!a.item_id) fail('invalid_arguments', 'item_id is required.');
    const kind = a.item_kind || 'listing';
    if (!itemExists(kind, a.item_id)) fail('not_found', `No ${kind} ${a.item_id}.`);
    return { kind, id: a.item_id };
  };
  let w, changed = true;
  switch (a.action) {
    case 'create': {
      if (!a.name) fail('invalid_arguments', 'name is required to create a wishlist.');
      const first = a.item_id ? item() : null;
      w = { wishlist_id: nextId(data, 'wl'), name: a.name, created_at: now, items: first ? [{ ...first, added_at: now }] : [] };
      data.wishlists.push(w); break;
    }
    case 'add': { const it = item(); w = find(); if (w.items.some(x => x.kind === it.kind && x.id === it.id)) changed = false; else w.items.push({ ...it, added_at: now }); break; }
    case 'remove': { const it = item(); w = find(); const n = w.items.length; w.items = w.items.filter(x => !(x.kind === it.kind && x.id === it.id)); if (w.items.length === n) fail('not_found', `${it.id} is not in ${w.name}.`); break; }
    case 'rename': { w = find(); if (!a.name) fail('invalid_arguments', 'name is required.'); w.name = a.name; break; }
    case 'delete': { w = find(); data.wishlists = data.wishlists.filter(x => x !== w); return { action: a.action, changed: true, deleted: w.wishlist_id, wishlists: data.wishlists.map(wishView) }; }
    default: fail('invalid_arguments', 'Unknown action.');
  }
  return { action: a.action, changed, wishlist: wishView(w) };
}

// ---- Account
function accountGet(data, now) {
  const views = data.bookings.map(b => bookingView(data, b, now));
  const by = p => views.filter(v => v.phase === p).map(v => ({ booking_id: v.booking_id, kind: v.kind, title: v.title, city_id: v.city_id, check_in: v.check_in, check_out: v.check_out, starts_at: v.starts_at, status: v.status, review_id: v.review_id }));
  return { account: { account_id: data.account_id, as_of: now, guest: copy(data.guest), saved_guests: copy(data.saved_guests), preferences: copy(data.preferences),
    trips: { upcoming: by('upcoming'), current: by('current'), past: by('completed'), cancelled: by('cancelled') },
    reviews_written: data.reviews.map(r => ({ review_id: r.review_id, booking_id: r.booking_id, listing_id: r.listing_id, title: D.listing(r.listing_id).title, overall: r.overall, ratings: copy(r.ratings), text: r.text, created_at: r.created_at })),
    wishlists: data.wishlists.map(w => ({ wishlist_id: w.wishlist_id, name: w.name, count: w.items.length })), host_view: copy(data.host_view) } };
}

// ---- Host summary (read-side host account): listings, reservations, earnings and calendar.
function hostSummary(data, now, a) {
  const h = D.host(data.host_view.host_id), rules = D.load().rules, t = ms(now);
  const listings = D.load().catalog.listings.filter(l => l.host_id === h.host_id);
  const res = [];
  for (const l of listings) {
    const z = zoneOf(l.city_id);
    for (const s of D.load().staysByListing.get(l.listing_id) || []) {
      if (s.account_ref === data.account_id || ms(s.booked_at) > t) continue;
      const price = compose({ ...listingTerms(l), nights: nightsOf(s.check_in, s.check_out).map(d => ({ date: d, price_cents: D.basePrice(l.listing_id, d) })), guests: { adults: s.adults, children: s.children } }, rules);
      res.push({ reservation_id: s.stay_id, listing_id: l.listing_id, guest_first_name: s.guest_first_name, check_in: s.check_in, check_out: s.check_out, guests: { adults: s.adults, children: s.children, infants: s.infants, pets: s.pets },
        status: s.status === 'cancelled' ? 'cancelled' : t < T.instant(s.check_in, l.check_in_time, z) ? 'upcoming' : t < T.instant(s.check_out, l.checkout_time, z) ? 'current' : 'completed', guest_paid_cents: s.total_cents, accommodation_cents: price.accommodation_cents });
    }
    for (const b of data.bookings) if (b.kind === 'stay' && b.listing_id === l.listing_id)
      res.push({ reservation_id: b.booking_id, listing_id: l.listing_id, guest_first_name: data.guest.first_name, check_in: b.check_in, check_out: b.check_out, guests: copy(b.guests), status: phase(b, t), guest_paid_cents: b.paid_cents, accommodation_cents: b.price.accommodation_cents });
  }
  for (const r of res) r.payout_cents = r.status === 'cancelled' ? 0 : r.accommodation_cents - Math.round(r.accommodation_cents * rules.host_fee.rate_bp / 10000);
  const month = a.month || T.localDate(t, zoneOf(listings[0].city_id)).slice(0, 7);
  const earnings = {};
  for (const r of res) if (r.status === 'completed') { const m = r.check_out.slice(0, 7); earnings[m] = (earnings[m] || 0) + r.payout_cents; }
  const inMonth = r => r.check_in.slice(0, 7) === month || r.check_out.slice(0, 7) === month;
  const first = month + '-01', next = (() => { const d = new Date(first + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 10); })();
  return { host: { host_id: h.host_id, name: h.name, superhost: h.superhost, joined_year: h.joined_year, response_rate_pct: h.response_rate_pct },
    listings: listings.map(l => { const rv = R.summary(R.listingReviews(data, l.listing_id, now)); return { listing_id: l.listing_id, title: l.title, city_id: l.city_id, neighborhood: l.neighborhood, rating: { overall: rv.overall, count: rv.count }, cancellation_policy: l.cancellation_policy, instant_book: l.instant_book }; }),
    month, reservations: res.filter(inMonth).sort((x, y) => (x.check_in < y.check_in ? -1 : 1)),
    upcoming: res.filter(r => r.status === 'upcoming').sort((x, y) => (x.check_in < y.check_in ? -1 : 1)).slice(0, 20),
    earnings: { by_month: Object.fromEntries(Object.keys(earnings).sort().map(k => [k, earnings[k]])), upcoming_payout_cents: res.filter(r => r.status === 'upcoming' || r.status === 'current').reduce((s, r) => s + r.payout_cents, 0), host_fee: copy(rules.host_fee) },
    calendar: listings.map(l => ({ listing_id: l.listing_id, nights: nightsOf(first, next).filter(C.inCalendar).map(d => { const s = C.night(data, l.listing_id, d); return { date: d, status: s.status, source: s.source, price_cents: C.price(data, l.listing_id, d) }; }) })) };
}
module.exports = { messagesList, messagesSend, wishlistsList, wishlistsUpdate, accountGet, hostSummary, threadView };
