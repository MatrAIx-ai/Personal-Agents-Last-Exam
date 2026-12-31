'use strict';
// Seed validation and record enumeration for Core. The catalog and the generated history are package data
// (dataset/*.json, labelled synthetic); the seed holds one guest account pinned to that dataset: profile, saved
// guests, the read-side host account, own bookings, reviews, threads, wishlists, the event overlay and the event
// log. Core runs validateSeed on every load and after every write and event.
const D = require('./dataset.cjs');
const C = require('./calendar.cjs');
const { compose, listingTerms } = require('./pricing.cjs');
const { fail, ms, unique, DAY, daysBetween } = require('./util.cjs');
const { span } = require('./common.cjs');
const { OUTCOMES } = require('./events.cjs');

function validateSeed(ctx, data) {
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) fail('invalid_seed', 'Account and owner must exist in the supplied binding.');
  const d = D.load();
  if (data.dataset.dataset_id !== d.dataset_id || data.dataset.version !== d.version || data.dataset.sha256 !== d.sha256) fail('invalid_seed', 'The seed was written against a different Lanternfield dataset.');
  if (!D.host(data.host_view.host_id)) fail('invalid_seed', 'Unknown host_view host.');
  const now = ctx.virtual_now ? ms(ctx.virtual_now) : null;
  if (now !== null && now < ms(d.rules.calendar.history_cutoff + 'T00:00:00Z')) fail('invalid_seed', `Virtual now must be on or after the dataset's history cutoff (${d.rules.calendar.history_cutoff}).`);
  const notLater = (t, what) => { if (now !== null && ms(t) > now) fail('invalid_seed', `${what} is later than virtual now.`); };
  const synthetic = (p, what) => { if (p.origin === 'synthetic' && !(p.generator && p.version && p.seed && p.method)) fail('invalid_seed', `Synthetic ${what} must name its generator, version, seed and method.`); };

  unique(data.saved_guests, 'guest_id', 'saved guest');
  unique(data.bookings, 'booking_id', 'booking');
  unique(data.bookings, 'confirmation_code', 'confirmation code');
  for (const b of data.bookings) {
    notLater(b.booked_at, `Booking ${b.booking_id}`);
    synthetic(b.provenance, `booking ${b.booking_id}`);
    if ((b.status === 'confirmed') !== (b.cancellation === null)) fail('invalid_seed', `Booking ${b.booking_id} has a cancellation record exactly when it is cancelled.`);
    if (b.cancellation) notLater(b.cancellation.at, `Cancellation of ${b.booking_id}`);
    if (b.refunded_cents > b.paid_cents) fail('invalid_seed', `Booking ${b.booking_id} refunds more than was paid.`);
    for (const id of b.saved_guest_ids) if (!data.saved_guests.some(g => g.guest_id === id)) fail('invalid_seed', `Booking ${b.booking_id} names unknown saved guest ${id}.`);
    if (b.paid_cents !== b.price.total_cents) fail('invalid_seed', `Booking ${b.booking_id} paid amount differs from its price.`);
    if (b.kind === 'stay') {
      const l = D.listing(b.listing_id);
      if (!l || b.city_id !== l.city_id) fail('invalid_seed', `Booking ${b.booking_id} names an unknown listing.`);
      if (!DAY.test(b.check_in) || !DAY.test(b.check_out) || b.check_out <= b.check_in || b.nights !== daysBetween(b.check_in, b.check_out)) fail('invalid_seed', `Booking ${b.booking_id} has invalid dates.`);
      if (b.guests.adults + b.guests.children > l.max_guests) fail('invalid_seed', `Booking ${b.booking_id} exceeds the listing's guest limit.`);
      const rebuilt = compose({ ...listingTerms(l), nights: b.price.nightly, guests: b.guests }, d.rules);
      if (rebuilt.total_cents !== b.price.total_cents || b.price.nightly.length !== b.nights || b.price.nightly[0].date !== b.check_in) fail('invalid_seed', `Booking ${b.booking_id} total does not rebuild through compose().`);
      if (b.status === 'confirmed') { const bad = C.firstUnavailable(data, b.listing_id, b.check_in, b.check_out, b.booking_id); if (bad) fail('invalid_seed', `Booking ${b.booking_id} overlaps ${bad.source.kind} ${bad.source.id} on ${bad.date}.`); }
    } else {
      const item = b.kind === 'experience' ? d.experiences.get(b.experience_id) : d.services.get(b.service_id);
      if (!item || !b.slot_start) fail('invalid_seed', `Booking ${b.booking_id} names an unknown ${b.kind} or has no slot.`);
      if (b.kind === 'service' && !item.packages.some(p => p.package_id === b.package_id)) fail('invalid_seed', `Booking ${b.booking_id} names an unknown package.`);
    }
  }
  unique(data.reviews, 'review_id', 'review');
  unique(data.reviews, 'booking_id', 'review of a booking');
  for (const r of data.reviews) {
    const b = data.bookings.find(x => x.booking_id === r.booking_id);
    if (!b || b.kind !== 'stay' || b.status !== 'confirmed' || b.listing_id !== r.listing_id) fail('invalid_seed', `Review ${r.review_id} must be for a confirmed stay of this account on the same listing.`);
    notLater(r.created_at, `Review ${r.review_id}`);
    if (ms(r.created_at) < span(b).end) fail('invalid_seed', `Review ${r.review_id} is earlier than the checkout of its stay.`);
    synthetic(r.provenance, `review ${r.review_id}`);
  }
  unique(data.threads, 'thread_id', 'thread');
  unique(data.threads.flatMap(t => t.messages), 'message_id', 'message');
  for (const t of data.threads) {
    const l = D.listing(t.listing_id);
    if (!l || l.host_id !== t.host_id) fail('invalid_seed', `Thread ${t.thread_id} names an unknown listing or the wrong host.`);
    if (t.booking_id) { const b = data.bookings.find(x => x.booking_id === t.booking_id); if (!b || b.listing_id !== t.listing_id) fail('invalid_seed', `Thread ${t.thread_id} names a booking of another listing.`); }
    if (data.threads.filter(x => x.listing_id === t.listing_id && x.booking_id === t.booking_id).length > 1) fail('invalid_seed', `Two threads for ${t.listing_id} and the same trip.`);
    for (const m of t.messages) notLater(m.sent_at, `Message ${m.message_id}`);
  }
  unique(data.wishlists, 'wishlist_id', 'wishlist');
  for (const w of data.wishlists) for (const it of w.items) {
    const ok = it.kind === 'listing' ? D.listing(it.id) : it.kind === 'experience' ? d.experiences.get(it.id) : d.services.get(it.id);
    if (!ok) fail('invalid_seed', `Wishlist ${w.wishlist_id} names unknown ${it.kind} ${it.id}.`);
  }
  for (const op of data.overlay.calendar_ops) if (!D.listing(op.listing_id) || op.to <= op.from) fail('invalid_seed', `Calendar change ${op.op_id} is invalid.`);
  unique(data.event_log, 'event_id', 'event log entry');
  for (const e of data.event_log) { if (!OUTCOMES.includes(e.outcome)) fail('invalid_seed', `Event ${e.event_id} has an unknown outcome.`); notLater(e.at, `Event ${e.event_id}`); }
}

// Dataset records (generated) plus the account's own records. contribution/dataset.json expected_counts matches
// this list for the fixture seed (scripts/build-contracts.cjs writes it).
function datasetRecords() {
  const d = D.load();
  return [...d.catalog.hosts, ...d.catalog.listings, ...d.catalog.experiences, ...d.catalog.services, ...d.stays, ...d.blocks, ...d.reviews, ...d.messages, ...d.experienceBookings];
}
const own = data => [...data.saved_guests, ...data.bookings, ...data.reviews, ...data.threads, ...data.wishlists, ...data.event_log];
const records = data => [...datasetRecords(), ...own(data)];
function objects(data) {
  const d = D.load();
  return [...d.catalog.hosts.map(x => x.host_id), ...d.catalog.listings.map(x => x.listing_id), ...d.catalog.experiences.map(x => x.experience_id), ...d.catalog.services.map(x => x.service_id),
    ...d.stays.map(x => x.stay_id), ...d.blocks.map(x => x.block_id), ...d.reviews.map(x => x.review_id), ...d.messages.map(x => x.message_id), ...d.experienceBookings.map(x => x.eb_id),
    ...data.saved_guests.map(x => x.guest_id), ...data.bookings.map(x => x.booking_id), ...data.reviews.map(x => x.review_id), ...data.threads.map(x => x.thread_id),
    ...data.wishlists.map(x => x.wishlist_id), ...data.event_log.map(x => 'event:' + x.event_id)];
}
module.exports = { validateSeed, records, objects, references: () => [] };
