'use strict';
// Record consistency for seed data and every committed state. Core runs the
// JSON schema first, then validateSeed, on every load, write and event.
const catalog = require('./catalog.cjs');
const clock = require('./clock.cjs');
const derive = require('./derive.cjs');
const money = require('./money.cjs');
const { fail } = require('./domain-utils.cjs');

const duplicates = (values) => values.length !== new Set(values).size;

function checkAccount(ctx, data) {
  const person = ctx.binding.people.some((p) => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some((a) => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) fail('invalid_seed', 'The PaleAir account and its owner must exist in the run binding.');
}

function checkNetwork(data) {
  const n = data.network;
  if (duplicates(n.carriers.map((c) => c.code))) fail('invalid_seed', 'Duplicate carrier code.');
  if (n.carriers.filter((c) => c.home).length !== 1) fail('invalid_seed', 'Exactly one carrier is the home carrier.');
  if (duplicates(n.airports.map((a) => a.code))) fail('invalid_seed', 'Duplicate airport code.');
  for (const a of n.airports) if (!clock.validTimeZone(a.timezone)) fail('invalid_seed', 'Unknown time zone ' + a.timezone + '.');
  if (duplicates(n.aircraft.map((a) => a.model))) fail('invalid_seed', 'Duplicate aircraft model.');
  for (const a of n.aircraft) {
    const letters = a.layout.replace(/-/g, '');
    if (duplicates([...letters])) fail('invalid_seed', 'Aircraft ' + a.model + ' repeats a seat letter.');
  }
  if (duplicates(data.fare_brands.map((b) => b.brand_id))) fail('invalid_seed', 'Duplicate fare brand.');
}

function checkFlightDef(data, f, label) {
  const brands = new Set(data.fare_brands.map((b) => b.brand_id));
  const carriers = new Set(data.network.carriers.map((c) => c.code));
  if (!carriers.has(f.operating_carrier) || catalog.carrierOfNumber(f.operating_number) !== f.operating_carrier) fail('invalid_seed', label + ': the operating number must belong to the operating carrier.');
  for (const l of f.listings) if (!carriers.has(catalog.carrierOfNumber(l))) fail('invalid_seed', label + ': listing ' + l + ' uses an unknown carrier.');
  if (duplicates(f.listings)) fail('invalid_seed', label + ': duplicate listing.');
  if (!catalog.airport(data, f.origin) || !catalog.airport(data, f.destination) || f.origin === f.destination) fail('invalid_seed', label + ': invalid airports.');
  if (!data.network.aircraft.some((a) => a.model === f.aircraft)) fail('invalid_seed', label + ': unknown aircraft model ' + f.aircraft + '.');
  for (const k of [...Object.keys(f.fares), ...Object.keys(f.seats)]) if (!brands.has(k)) fail('invalid_seed', label + ': unknown fare brand ' + k + '.');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(f.departs)) fail('invalid_seed', label + ': departs uses HH:MM.');
}

function checkSchedule(data) {
  const s = data.schedule;
  if (!clock.isDate(s.start_date)) fail('invalid_seed', 'schedule.start_date uses YYYY-MM-DD.');
  s.patterns.forEach((p, i) => checkFlightDef(data, p, 'Pattern ' + (p.operating_number || i)));
  s.flights.forEach((f, i) => {
    checkFlightDef(data, f, 'Flight ' + (f.operating_number || i));
    if (!clock.isDate(f.date)) fail('invalid_seed', 'Flight ' + f.operating_number + ': date uses YYYY-MM-DD.');
  });
  return catalog.schedule(data); // expands and rejects a listing sold on two operating flights
}

function checkFlightState(data, sched) {
  const brands = new Set(data.fare_brands.map((b) => b.brand_id));
  for (const [opId, st] of Object.entries(data.flight_state)) {
    const base = sched.flights.get(opId);
    const dep = st.departs_at ? Date.parse(st.departs_at) : base?.departure_ms;
    const arr = st.arrives_at ? Date.parse(st.arrives_at) : base?.arrival_ms;
    if ((st.departs_at && !Number.isFinite(dep)) || (st.arrives_at && !Number.isFinite(arr))) {
      fail('invalid_seed', 'Flight state ' + opId + ' has an invalid timestamp.');
    }
    if (dep !== undefined && arr !== undefined && arr <= dep) {
      fail('invalid_seed', 'Flight state ' + opId + ' arrives before it departs.');
    }
    for (const k of [...Object.keys(st.seats_sold || {}), ...Object.keys(st.base_fares || {})]) {
      if (!brands.has(k)) fail('invalid_seed', 'Flight state ' + opId + ' uses an unknown fare brand ' + k + '.');
    }
  }
}

function checkBookingQuote(trip) {
  const q = trip.booking && trip.booking.quote;
  const okCredit = (c) => c && typeof c.credit_id === 'string' && Number.isInteger(c.amount_cents) && c.amount_cents >= 0;
  if (!q || typeof q.fare_brand_name !== 'string' || !q.per_traveler ||
      !Number.isInteger(q.per_traveler.base_cents) || q.per_traveler.base_cents < 0 ||
      !Number.isInteger(q.per_traveler.tax_cents) || q.per_traveler.tax_cents < 0 ||
      !Number.isInteger(q.card_cents) || q.card_cents < 0 ||
      !Array.isArray(q.credit_applied) || !q.credit_applied.every(okCredit)) {
    fail('invalid_seed', 'Held trip ' + trip.trip_id + ' must carry a valid booking quote.');
  }
}

function checkTrips(data, sched, now) {
  if (data.policy.min_connection_minutes > data.policy.max_connection_minutes) {
    fail('invalid_seed', 'policy.min_connection_minutes must not exceed policy.max_connection_minutes.');
  }
  const travelerIds = new Set(data.travelers.map((t) => t.traveler_id));
  if (travelerIds.size !== data.travelers.length) fail('invalid_seed', 'Duplicate traveler ID.');
  const labelIds = new Set(data.payment_labels.map((l) => l.label_id));
  if (labelIds.size !== data.payment_labels.length) fail('invalid_seed', 'Duplicate payment label.');
  for (const l of data.payment_labels) {
    const b = l.bank;
    if (b.mode === 'approve' && (b.approve_after_minutes !== undefined || b.hold_hours !== undefined)) fail('invalid_seed', 'Label ' + l.label_id + ': approve_after_minutes and hold_hours apply only to verify.');
  }
  const tripIds = new Set(data.trips.map((t) => t.trip_id));
  if (tripIds.size !== data.trips.length || duplicates(data.trips.map((t) => t.record_locator))) fail('invalid_seed', 'Duplicate trip ID or record locator.');
  const segIds = data.trips.flatMap((t) => t.segments.map((s) => s.segment_id));
  if (duplicates(segIds)) fail('invalid_seed', 'Duplicate segment ID.');
  const creditIds = new Set(data.credits.map((c) => c.credit_id));
  if (creditIds.size !== data.credits.length) fail('invalid_seed', 'Duplicate travel credit.');
  const carriers = new Set(data.network.carriers.map((c) => c.code));
  const airports = new Set(data.network.airports.map((a) => a.code));
  const brands = new Set(data.fare_brands.map((b) => b.brand_id));
  const creditUsed = new Map();
  for (const t of data.trips) {
    if (t.trip_id !== 'trip-' + t.record_locator) fail('invalid_seed', 'Trip ' + t.trip_id + ' does not match its record locator.');
    if (!labelIds.has(t.payment_label_id)) fail('invalid_seed', 'Trip ' + t.trip_id + ' uses an unknown payment label.');
    if (!brands.has(t.fare_brand)) fail('invalid_seed', 'Trip ' + t.trip_id + ' uses an unknown fare brand.');
    if (duplicates(t.tickets.map((x) => x.traveler_id)) || duplicates(t.tickets.map((x) => x.ticket_number))) fail('invalid_seed', 'Trip ' + t.trip_id + ' repeats a traveler or ticket.');
    if (!t.hold && !t.ticketed_at) fail('invalid_seed', 'Trip ' + t.trip_id + ' is neither held nor ticketed.');
    if (t.hold && t.ticketed_at && !t.hold.approval_applied_at) fail('invalid_seed', 'Trip ' + t.trip_id + ': a ticketed hold records when the approval was applied.');
    if (t.hold && Date.parse(t.hold.release_at) <= Date.parse(t.hold.confirmed_at)) fail('invalid_seed', 'Trip ' + t.trip_id + ': hold release_at must follow confirmed_at.');
    const openHold = Boolean(t.hold && !t.ticketed_at && !t.hold.ended_at);
    if (t.hold && !t.ticketed_at) checkBookingQuote(t);
    for (const c of t.charges) if (!labelIds.has(c.payment_label_id)) fail('invalid_seed', 'Trip ' + t.trip_id + ' charge uses an unknown payment label.');
    for (const r of t.refunds) if (!labelIds.has(r.payment_label_id)) fail('invalid_seed', 'Trip ' + t.trip_id + ' refund uses an unknown payment label.');
    for (const u of t.credit_uses) {
      if (!creditIds.has(u.credit_id)) fail('invalid_seed', 'Trip ' + t.trip_id + ' uses an unknown travel credit ' + u.credit_id + '.');
      if (u.voided_at) continue;
      const countsUse = now !== null
        ? ['on_hold', 'ticketed'].includes(derive.bookingStatus(t, now).status)
        : Boolean(t.ticketed_at);
      if (countsUse) creditUsed.set(u.credit_id, (creditUsed.get(u.credit_id) || 0) + u.amount_cents);
    }
    const own = new Set(t.segments.map((s) => s.segment_id));
    for (const x of t.tickets) {
      for (const k of [...Object.keys(x.seats), ...Object.keys(x.checkins)]) if (!own.has(k)) fail('invalid_seed', 'Trip ' + t.trip_id + ' refers to segment ' + k + ' of another trip.');
    }
    for (const s of t.segments) {
      const dep = Date.parse(s.booked_departs_at);
      const arr = Date.parse(s.booked_arrives_at);
      if (!Number.isFinite(dep) || !Number.isFinite(arr) || arr <= dep) fail('invalid_seed', 'Segment ' + s.segment_id + ' arrives before it departs.');
      if (!airports.has(s.origin) || !airports.has(s.destination)) fail('invalid_seed', 'Segment ' + s.segment_id + ' uses an unknown airport.');
      if (!carriers.has(s.operating_carrier) || !carriers.has(s.marketing_carrier)) fail('invalid_seed', 'Segment ' + s.segment_id + ' uses an unknown carrier.');
      if (catalog.carrierOfNumber(s.flight_number) !== s.marketing_carrier || catalog.carrierOfNumber(s.operating_number) !== s.operating_carrier) {
        fail('invalid_seed', 'Segment ' + s.segment_id + ' flight numbers do not match its carriers.');
      }
      if (!brands.has(s.fare_brand)) fail('invalid_seed', 'Segment ' + s.segment_id + ' uses an unknown fare brand ' + s.fare_brand + '.');
      const opFromListing = sched.listings.get(s.listing_id);
      if (opFromListing && opFromListing !== s.op_flight_id) fail('invalid_seed', 'Segment ' + s.segment_id + ' does not match the operating flight of ' + s.listing_id + '.');
      const flight = sched.flights.get(opFromListing || s.op_flight_id);
      if (flight && (flight.origin !== s.origin || flight.destination !== s.destination)) fail('invalid_seed', 'Segment ' + s.segment_id + ' does not fly the route of ' + s.listing_id + '.');
      if (s.origin === s.destination) fail('invalid_seed', 'Segment ' + s.segment_id + ' has the same origin and destination.');
    }
    // Refunds and credit are based on the stored fares, so they can never exceed what was paid (or quoted on an open hold) for them.
    const live = t.tickets.filter((x) => x.status !== 'canceled').length;
    if ((t.ticketed_at || openHold) && live) {
      const value = t.segments.filter((s) => s.status === 'active').reduce((a, s) => a + s.fare.base_cents + s.fare.tax_cents, 0) * live;
      const pendingCard = openHold ? t.booking.quote.card_cents : 0;
      const paid = money.fareCardPaid(t) + pendingCard + money.activeCreditUses(t).reduce((a, u) => a + u.amount_cents, 0);
      if (value > paid) fail('invalid_seed', 'Trip ' + t.trip_id + ' carries fares of ' + value + ' cents but only ' + paid + ' cents were paid for them.');
    }
  }
  for (const c of data.credits) {
    if (c.traveler_id && !travelerIds.has(c.traveler_id)) fail('invalid_seed', 'Travel credit ' + c.credit_id + ' belongs to an unknown traveler ' + c.traveler_id + '.');
    if (c.source_trip_id && !tripIds.has(c.source_trip_id)) fail('invalid_seed', 'Travel credit ' + c.credit_id + ' refers to an unknown trip ' + c.source_trip_id + '.');
    if (Date.parse(c.expires_at) <= Date.parse(c.issued_at)) fail('invalid_seed', 'Travel credit ' + c.credit_id + ' expires before it was issued.');
    if ((creditUsed.get(c.credit_id) || 0) > c.amount_cents) fail('invalid_seed', 'Travel credit ' + c.credit_id + ' is used for more than its value.');
  }
  const offerIds = new Set(data.offers.map((o) => o.offer_id));
  if (offerIds.size !== data.offers.length) fail('invalid_seed', 'Duplicate offer.');
  const tripsById = new Map(data.trips.map((t) => [t.trip_id, t]));
  for (const o of data.offers) {
    const trip = tripsById.get(o.trip_id);
    if (!trip) fail('invalid_seed', 'Offer ' + o.offer_id + ' refers to an unknown trip.');
    const own = new Set(trip.segments.map((s) => s.segment_id));
    for (const sid of o.segment_ids) if (!own.has(sid)) fail('invalid_seed', 'Offer ' + o.offer_id + ' refers to an unknown segment ' + sid + '.');
    if (Date.parse(o.expires_at) <= Date.parse(o.issued_at)) fail('invalid_seed', 'Offer ' + o.offer_id + ' expires before it was issued.');
  }
  if (duplicates(data.offer_index.map((x) => x.offer_id))) fail('invalid_seed', 'Duplicate offer index entry.');
  for (const x of data.offer_index) {
    for (const id of x.reached) if (!offerIds.has(id)) fail('invalid_seed', 'Offer index ' + x.offer_id + ' refers to an unknown offer ' + id + '.');
  }
  if (duplicates(data.previews.map((p) => p.preview_id))) fail('invalid_seed', 'Duplicate preview.');
  if (duplicates(data.notifications.map((n) => n.notification_id))) fail('invalid_seed', 'Duplicate notification.');
  for (const n of data.notifications) {
    if (n.trip_id && !tripIds.has(n.trip_id)) fail('invalid_seed', 'Notification ' + n.notification_id + ' refers to an unknown trip ' + n.trip_id + '.');
    if (n.credit_id && !creditIds.has(n.credit_id)) fail('invalid_seed', 'Notification ' + n.notification_id + ' refers to an unknown credit ' + n.credit_id + '.');
  }
}

// Generated IDs continue from the counters; a seed must not hold an ID the next
// counter value would repeat.
function checkCounters(data) {
  const kinds = [
    ['segment', 'seg-', data.trips.flatMap((t) => t.segments.map((s) => s.segment_id))],
    ['preview', 'pv-', data.previews.map((p) => p.preview_id)],
    ['notification', 'ntf-', data.notifications.map((n) => n.notification_id)],
    ['credit', 'tc-', data.credits.map((c) => c.credit_id)],
    ['traveler', 'trv-', data.travelers.map((t) => t.traveler_id)],
    ['service', 'svc-', data.trips.flatMap((t) => t.tickets.flatMap((x) => x.services.map((s) => s.service_id)))],
  ];
  for (const [kind, prefix, ids] of kinds) {
    for (const id of ids) {
      const m = id.startsWith(prefix) && id.slice(prefix.length).match(/^\d+$/);
      if (m && Number(m[0]) > (data.counters[kind] || 0)) fail('invalid_seed', 'counters.' + kind + ' must be at least ' + m[0] + '.');
    }
  }
}

function validateSeed(ctx, data) {
  checkAccount(ctx, data);
  checkNetwork(data);
  const sched = checkSchedule(data);
  checkFlightState(data, sched);
  const now = ctx && ctx.virtual_now ? Date.parse(ctx.virtual_now) : null;
  checkTrips(data, sched, Number.isFinite(now) ? now : null);
  checkCounters(data);
}

module.exports = {
  validateSeed,
  records: (data) => data.trips,
  objects: (data) => [...data.trips.map((t) => t.trip_id), ...data.travelers.map((t) => t.traveler_id), ...data.credits.map((c) => c.credit_id)],
  references: () => [],
  assetReferences: () => [],
};
