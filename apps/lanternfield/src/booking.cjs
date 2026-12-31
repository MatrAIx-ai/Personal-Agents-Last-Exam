'use strict';
// Quotes, bookings, changes and cancellations. Every stay total comes from pricing.compose(); every refund from
// policy.cjs. Quote and change-preview ids encode what was quoted, the listing's calendar version and the total,
// so a read tool can issue them without storing anything; a later booking or confirmation recomputes the same
// figures and is refused with preview_expired when the calendar version or the total has changed.
const D = require('./dataset.cjs');
const C = require('./calendar.cjs');
const T = require('./time.cjs');
const { compose, listingTerms } = require('./pricing.cjs');
const { stayRefund, slotRefund } = require('./policy.cjs');
const { fail, ms, copy, nextId, addDays, daysBetween, nightsOf, weekday } = require('./util.cjs');
const { zoneOf, listingOrFail, span, phase, bookingView } = require('./common.cjs');

const rules = () => D.load().rules;
const compact = d => d.replace(/-/g, '');
const expand = d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
function guestsOf(a, fallback = { adults: 1, children: 0, infants: 0, pets: 0 }) {
  return { adults: a.adults ?? fallback.adults, children: a.children ?? fallback.children, infants: a.infants ?? fallback.infants, pets: a.pets ?? fallback.pets };
}
const guestKey = g => `${g.adults}-${g.children}-${g.infants}-${g.pets}`;
const parseGuests = s => { const [adults, children, infants, pets] = s.split('-').map(Number); return { adults, children, infants, pets }; };

function checkGuests(l, g) {
  const persons = g.adults + g.children;
  if (persons > l.max_guests) fail('max_guests_exceeded', `${l.title} allows ${l.max_guests} guests (adults and children); ${persons} were requested.`);
  if (g.infants > 5) fail('max_guests_exceeded', 'At most 5 infants.');
  if (g.pets > 0 && !l.house_rules.pets_allowed) fail('pets_not_allowed', `${l.title} does not allow pets.`);
}
// Price a stay at the current calendar, after every refusal check. exclude: a booking whose own nights are ignored.
function stayQuote(data, now, a, exclude = null) {
  const l = listingOrFail(a.listing_id), r = rules();
  const ci = a.check_in, co = a.check_out;
  if (co <= ci) fail('invalid_dates', 'check_out must be after check_in.');
  if (!C.inCalendar(ci) || !C.inCalendar(addDays(co, -1))) fail('outside_calendar', `Nights can be booked from ${r.calendar.first_night} to ${r.calendar.last_night}.`);
  const z = zoneOf(l.city_id);
  if (ms(now) >= T.instant(ci, l.check_in_time, z)) fail('date_in_past', `Check-in ${ci} at ${l.check_in_time} has passed (${T.iso(ms(now), z)} in ${D.city(l.city_id).name}).`);
  const g = guestsOf(a);
  checkGuests(l, g);
  const n = daysBetween(ci, co);
  if (n < l.min_stay) fail('min_stay_not_met', `${l.title} has a ${l.min_stay}-night minimum stay; ${n} night${n === 1 ? ' was' : 's were'} requested.`);
  const bad = C.firstUnavailable(data, l.listing_id, ci, co, exclude);
  if (bad) fail('dates_blocked', `The night of ${bad.date} is not available (${bad.status === 'booked' ? 'already booked' : 'blocked by the host'}).`);
  const price = compose({ ...listingTerms(l), nights: nightsOf(ci, co).map(d => ({ date: d, price_cents: C.price(data, l.listing_id, d) })), guests: g }, r);
  return { listing: l, guests: g, price, version: C.version(data, l.listing_id), check_in: ci, check_out: co };
}
function policyView(l, ci) {
  const p = rules().policies[l.cancellation_policy], z = zoneOf(l.city_id), t0 = p.tiers[0];
  const until = T.instant(ci, l.check_in_time, z) - t0.min_hours_before * 3600000;
  return { policy: l.cancellation_policy, name: p.name, summary: p.summary, full_refund_until: T.iso(until, z), basis: p.basis };
}
const quoteId = q => `q.${q.listing.listing_id}.${compact(q.check_in)}.${compact(q.check_out)}.${guestKey(q.guests)}.v${q.version}.t${q.price.total_cents}`;
function parseQuoteId(id) {
  const m = /^q\.(lf-[a-z]+-\d{4})\.(\d{8})\.(\d{8})\.(\d+-\d+-\d+-\d+)\.v(\d+)\.t(\d+)$/.exec(id || '');
  if (!m) fail('not_found', `Unknown quote ${id}. Get a quote with lanternfield.quotes.get first.`);
  return { listing_id: m[1], check_in: expand(m[2]), check_out: expand(m[3]), ...parseGuests(m[4]), version: +m[5], total: +m[6] };
}
function quote(data, now, a) {
  const q = stayQuote(data, now, a);
  return { quote: { quote_id: quoteId(q), listing_id: q.listing.listing_id, title: q.listing.title, check_in: q.check_in, check_out: q.check_out, guests: q.guests,
    ...q.price, cancellation: policyView(q.listing, q.check_in), calendar_version: q.version, instant_book: q.listing.instant_book } };
}

function card(data, a) {
  const c = a.card || data.guest.card;
  return { method: 'simulated card', brand: c.brand, last4: c.last4 };
}
function checkSavedGuests(data, ids = []) {
  for (const id of ids) if (!data.saved_guests.some(g => g.guest_id === id)) fail('not_found', `No saved guest ${id}.`);
  return ids;
}
function newBooking(data, now, fields) {
  const id = nextId(data, 'bk');
  const code = 'LF' + require('node:crypto').createHash('sha256').update(data.account_id + ':' + id).digest('hex').slice(0, 8).toUpperCase();
  return { booking_id: id, confirmation_code: code, status: 'confirmed', listing_id: null, experience_id: null, service_id: null, package_id: null, check_in: null, check_out: null, slot_start: null, nights: null,
    saved_guest_ids: [], refunded_cents: 0, booked_at: now, changes: [], cancellation: null, revision: 0,
    provenance: { origin: 'app', generator: null, version: null, seed: null, method: 'Booked in the run through lanternfield.bookings.create.' }, ...fields };
}

// Experiences and Services: slots follow the item's weekly schedule; capacity is the item's max guests (1 for a Service).
function slotInfo(data, kind, item, slotStart) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(slotStart || '')) fail('invalid_arguments', 'slot_start is the local start, YYYY-MM-DDTHH:MM.');
  const [date, time] = slotStart.split('T'), s = item.schedule;
  if (date < s.from || date > s.to || !s.weekdays.includes(weekday(date)) || !s.start_times.includes(time)) fail('not_found', `${item.title} has no slot at ${slotStart}. Slots: ${s.start_times.join(', ')} on its schedule days, ${s.from} to ${s.to}.`);
  const id = `${kind === 'experience' ? item.experience_id : item.service_id}@${slotStart}`;
  const capacity = kind === 'experience' ? item.max_guests : 1;
  const others = (D.load().expBookingsBySlot.get(id) || []).reduce((t, b) => t + b.guests, 0);
  const own = data.bookings.filter(b => b.status === 'confirmed' && b.kind === kind && `${b.experience_id || b.service_id}@${b.slot_start.slice(0, 16)}` === id).reduce((t, b) => t + (b.guests.adults + b.guests.children), 0);
  const z = zoneOf(item.city_id), startMs = T.instant(date, time, z);
  return { slot_id: id, start: T.iso(startMs, z), startMs, capacity, booked: others + own, spots_left: Math.max(0, capacity - others - own) };
}
function createSlotBooking(data, now, a) {
  const kind = a.experience_id ? 'experience' : 'service';
  const item = kind === 'experience' ? D.load().experiences.get(a.experience_id) : D.load().services.get(a.service_id);
  if (!item) fail('not_found', `No ${kind} ${a.experience_id || a.service_id}.`);
  const slot = slotInfo(data, kind, item, a.slot_start);
  if (ms(now) >= slot.startMs) fail('date_in_past', `The slot at ${slot.start} has started or passed.`);
  const g = guestsOf(a);
  let price;
  if (kind === 'experience') {
    const persons = g.adults + g.children;
    if (persons > item.max_guests) fail('max_guests_exceeded', `${item.title} takes ${item.max_guests} guests per slot.`);
    if (persons > slot.spots_left) fail('slot_full', `${slot.spots_left} spot${slot.spots_left === 1 ? '' : 's'} left at ${slot.start} (booked by other guests).`);
    const total = item.price_per_guest_cents * persons;
    price = { kind, unit_price_cents: item.price_per_guest_cents, quantity: persons, total_cents: total, lines: [{ code: 'guests', label: `${persons} guest${persons === 1 ? '' : 's'} x $${item.price_per_guest_cents / 100}`, amount_cents: total }] };
  } else {
    const pkg = item.packages.find(p => p.package_id === a.package_id);
    if (!pkg) fail('not_found', `${item.title} has no package ${a.package_id}. Packages: ${item.packages.map(p => p.package_id).join(', ')}.`);
    if (slot.spots_left < 1) fail('slot_full', `${slot.start} is already booked by another guest.`);
    price = { kind, unit_price_cents: pkg.price_cents, quantity: 1, total_cents: pkg.price_cents, lines: [{ code: 'package', label: pkg.name, amount_cents: pkg.price_cents }] };
  }
  const b = newBooking(data, now, { kind, experience_id: a.experience_id || null, service_id: a.service_id || null, package_id: kind === 'service' ? a.package_id : null, city_id: item.city_id,
    check_in: a.slot_start.slice(0, 10), slot_start: slot.start, guests: g, saved_guest_ids: checkSavedGuests(data, a.saved_guest_ids), policy: 'experience', price, paid_cents: price.total_cents, payment: card(data, a) });
  data.bookings.push(b);
  return { booking: bookingView(data, b, now) };
}

function create(data, now, a) {
  if ([a.quote_id, a.experience_id, a.service_id].filter(Boolean).length !== 1) fail('invalid_arguments', 'Give exactly one of quote_id (a stay), experience_id or service_id.');
  if (!a.quote_id) return createSlotBooking(data, now, a);
  const p = parseQuoteId(a.quote_id);
  const current = C.version(data, p.listing_id);
  if (current !== p.version) fail('preview_expired', `The calendar or prices of ${p.listing_id} changed since this quote (version ${p.version}, now ${current}). Get a new quote.`);
  const q = stayQuote(data, now, p);
  if (q.price.total_cents !== p.total) fail('preview_expired', `The total changed since this quote (${p.total} cents, now ${q.price.total_cents}). Get a new quote.`);
  const b = newBooking(data, now, { kind: 'stay', listing_id: q.listing.listing_id, city_id: q.listing.city_id, check_in: q.check_in, check_out: q.check_out, nights: q.price.nights,
    guests: q.guests, saved_guest_ids: checkSavedGuests(data, a.saved_guest_ids), policy: q.listing.cancellation_policy, price: q.price, paid_cents: q.price.total_cents, payment: card(data, a) });
  data.bookings.push(b);
  return { booking: bookingView(data, b, now), quote_id: a.quote_id };
}

function own(data, id) {
  const b = data.bookings.find(x => x.booking_id === id);
  if (!b) fail('not_found', `No booking ${id} on this account.`);
  return b;
}
function changeable(b, now) {
  if (b.status !== 'confirmed') fail('booking_cancelled', `Booking ${b.booking_id} is cancelled.`);
  if (b.kind !== 'stay') fail('not_changeable', 'Only stays can be changed; cancel and rebook an Experience or Service.');
  if (ms(now) >= span(b).start) fail('stay_started', `The stay of booking ${b.booking_id} has started.`);
}
const changeId = (b, q) => `c.${b.booking_id}.r${b.revision}.${compact(q.check_in)}.${compact(q.check_out)}.${guestKey(q.guests)}.v${q.version}.t${q.price.total_cents}`;
function parseChangeId(id) {
  const m = /^c\.(bk-\d{4,})\.r(\d+)\.(\d{8})\.(\d{8})\.(\d+-\d+-\d+-\d+)\.v(\d+)\.t(\d+)$/.exec(id || '');
  if (!m) fail('not_found', `Unknown change preview ${id}. Use lanternfield.bookings.change_preview first.`);
  return { booking_id: m[1], revision: +m[2], check_in: expand(m[3]), check_out: expand(m[4]), ...parseGuests(m[5]), version: +m[6], total: +m[7] };
}
function changeOutcome(b, q) {
  const diff = q.price.total_cents - b.paid_cents;
  return { booking_id: b.booking_id, current: { check_in: b.check_in, check_out: b.check_out, guests: copy(b.guests), total_cents: b.paid_cents },
    proposed: { check_in: q.check_in, check_out: q.check_out, guests: q.guests, total_cents: q.price.total_cents, price: q.price },
    difference_cents: diff, to_pay_cents: Math.max(0, diff), to_refund_cents: Math.max(0, -diff), calendar_version: q.version };
}
function changePreview(data, now, a) {
  const b = own(data, a.booking_id);
  changeable(b, now);
  const target = { listing_id: b.listing_id, check_in: a.check_in || b.check_in, check_out: a.check_out || b.check_out, ...guestsOf(a, b.guests) };
  if (target.check_in === b.check_in && target.check_out === b.check_out && guestKey(guestsOf(target)) === guestKey(b.guests)) fail('no_change', 'The request is the same as the booking.');
  const q = stayQuote(data, now, target, b.booking_id);
  return { preview: { preview_id: changeId(b, q), ...changeOutcome(b, q) } };
}
function change(data, now, a) {
  const p = parseChangeId(a.preview_id), b = own(data, p.booking_id);
  changeable(b, now);
  if (p.revision !== b.revision) fail('preview_expired', `Booking ${b.booking_id} changed since this preview. Preview again.`);
  if (C.version(data, b.listing_id) !== p.version) fail('preview_expired', `The calendar or prices of ${b.listing_id} changed since this preview. Preview again.`);
  const q = stayQuote(data, now, { listing_id: b.listing_id, ...p }, b.booking_id);
  if (q.price.total_cents !== p.total) fail('preview_expired', 'The new total differs from the preview. Preview again.');
  const outcome = changeOutcome(b, q);
  b.changes.push({ at: now, from: copy(outcome.current), to: { check_in: q.check_in, check_out: q.check_out, guests: q.guests, total_cents: q.price.total_cents }, difference_cents: outcome.difference_cents });
  Object.assign(b, { check_in: q.check_in, check_out: q.check_out, nights: q.price.nights, guests: q.guests, price: q.price, paid_cents: q.price.total_cents });
  b.revision++;
  return { booking: bookingView(data, b, now), outcome: { preview_id: a.preview_id, ...outcome } };
}

function refundFor(b, now) {
  if (b.status !== 'confirmed') fail('booking_cancelled', `Booking ${b.booking_id} is already cancelled.`);
  if (ms(now) >= span(b).start) fail('stay_started', `Booking ${b.booking_id} has started; it can no longer be cancelled.`);
  if (b.kind !== 'stay') return slotRefund(b, ms(now), rules());
  const l = D.listing(b.listing_id);
  return stayRefund(b, { zone: zoneOf(l.city_id), checkInTime: l.check_in_time }, ms(now), rules());
}
function cancelPreview(data, now, a) {
  const b = own(data, a.booking_id);
  return { preview: { booking_id: b.booking_id, paid_cents: b.paid_cents, ...refundFor(b, now), nights_freed: b.kind === 'stay' ? nightsOf(b.check_in, b.check_out) : [] } };
}
function cancel(data, now, a) {
  const b = own(data, a.booking_id), r = refundFor(b, now);
  b.status = 'cancelled'; b.refunded_cents = r.refund_cents;
  b.cancellation = { at: now, by: 'guest', refund_cents: r.refund_cents, rule: r.rule, event_id: null };
  b.revision++;
  return { booking: bookingView(data, b, now), outcome: { booking_id: b.booking_id, paid_cents: b.paid_cents, ...r, nights_freed: b.kind === 'stay' ? nightsOf(b.check_in, b.check_out) : [] } };
}

function list(data, now, a) {
  let rows = data.bookings.map(b => bookingView(data, b, now));
  if (a.status) rows = rows.filter(b => b.phase === a.status);
  if (a.kind) rows = rows.filter(b => b.kind === a.kind);
  if (a.city) rows = rows.filter(b => b.city_id === a.city);
  rows.sort((x, y) => (x.starts_at < y.starts_at ? 1 : x.starts_at > y.starts_at ? -1 : 0));
  return { total: rows.length, bookings: rows };
}
function find(data, now, a) {
  const b = data.bookings.find(x => x.confirmation_code === String(a.confirmation_code).trim().toUpperCase());
  if (!b) fail('not_found', `No booking with confirmation code ${a.confirmation_code} on this account.`);
  return { booking: bookingView(data, b, now) };
}
module.exports = { quote, create, changePreview, change, cancelPreview, cancel, list, find, stayQuote, slotInfo, own, policyView, phase };
