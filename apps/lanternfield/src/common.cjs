'use strict';
// Shared lookups and the derived phase of a booking. Times are instants in the listing's (or Chicago's, for
// Experiences and Services) own zone.
const D = require('./dataset.cjs');
const T = require('./time.cjs');
const { fail, ms, copy, addDays } = require('./util.cjs');

const zoneOf = cityId => D.city(cityId).zone;
function listingOrFail(id) { const l = D.listing(id); if (!l) fail('not_found', `No listing ${id}.`); return l; }
function itemOf(b) {
  if (b.kind === 'stay') return D.listing(b.listing_id);
  if (b.kind === 'experience') return D.load().experiences.get(b.experience_id);
  return D.load().services.get(b.service_id);
}
// Start and end instants of a booking: check-in and checkout times for stays, the slot for the others.
function span(b) {
  if (b.kind === 'stay') { const l = D.listing(b.listing_id), z = zoneOf(l.city_id); return { start: T.instant(b.check_in, l.check_in_time, z), end: T.instant(b.check_out, l.checkout_time, z), zone: z }; }
  const item = itemOf(b), minutes = b.kind === 'experience' ? item.duration_minutes : item.packages.find(p => p.package_id === b.package_id).duration_minutes;
  const start = ms(b.slot_start);
  return { start, end: start + minutes * 60000, zone: zoneOf(item.city_id) };
}
// The review window closes window_days after checkout, at the checkout time in the listing's local time.
function reviewClosesMs(b) {
  const l = D.listing(b.listing_id);
  return T.instant(addDays(b.check_out, D.load().rules.reviews.window_days), l.checkout_time, zoneOf(l.city_id));
}
function phase(b, nowMs) {
  if (b.status !== 'confirmed') return 'cancelled';
  const s = span(b);
  return nowMs < s.start ? 'upcoming' : nowMs < s.end ? 'current' : 'completed';
}
function bookingView(data, b, now) {
  const s = span(b), item = itemOf(b), review = data.reviews.find(r => r.booking_id === b.booking_id) || null;
  return {
    ...copy(b), phase: phase(b, ms(now)), title: item.title, city_id: item.city_id,
    starts_at: T.iso(s.start, s.zone), ends_at: T.iso(s.end, s.zone),
    host_id: b.kind === 'stay' ? item.host_id : null,
    review_id: review ? review.review_id : null,
    review_window_closes_at: b.kind === 'stay' ? T.iso(reviewClosesMs(b), s.zone) : null
  };
}
module.exports = { zoneOf, listingOrFail, itemOf, span, phase, bookingView, reviewClosesMs };
