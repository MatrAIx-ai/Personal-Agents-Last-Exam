'use strict';
// Reviews on a listing: the dataset's generated reviews written up to the run's virtual now (excluding the
// loaded account's own, which the seed holds) plus the account's reviews. Counts and averages are computed
// from exactly these records. reviews.create adds a review for a finished stay of the account's own booking.
const D = require('./dataset.cjs');
const T = require('./time.cjs');
const { fail, ms, nextId } = require('./util.cjs');
const { span, reviewClosesMs, zoneOf } = require('./common.cjs');

const CATS = ['cleanliness', 'accuracy', 'check_in', 'communication', 'location', 'value'];
function listingReviews(data, listingId, now) {
  const t = ms(now);
  const own = data.reviews.filter(r => r.listing_id === listingId).map(r => ({ review_id: r.review_id, reviewer_first_name: data.guest.first_name, created_at: r.created_at, overall: r.overall, ratings: r.ratings, text: r.text, own: true }));
  const others = (D.load().reviewsByListing.get(listingId) || []).filter(r => r.account_ref !== data.account_id && ms(r.created_at) <= t)
    .map(r => ({ review_id: r.review_id, reviewer_first_name: r.reviewer_first_name, created_at: r.created_at, overall: r.overall, ratings: Object.fromEntries(CATS.map(c => [c, r[c]])), text: r.text, own: false }));
  return [...own, ...others].sort((a, b) => ms(b.created_at) - ms(a.created_at) || (a.review_id < b.review_id ? -1 : 1));
}
const avg = (list, f) => list.length ? Math.round(list.reduce((s, x) => s + f(x), 0) / list.length * 100) / 100 : null;
function summary(list) {
  return { count: list.length, overall: avg(list, r => r.overall), categories: Object.fromEntries(CATS.map(c => [c, avg(list, r => r.ratings[c])])) };
}

function create(data, now, a) {
  const b = data.bookings.find(x => x.booking_id === a.booking_id);
  if (!b) {
    const foreign = D.load().staysById.get(a.booking_id);
    if (foreign && foreign.account_ref !== data.account_id) fail('not_guest', `Booking ${a.booking_id} belongs to another guest; only its guest can review it.`);
    fail('not_found', `No booking ${a.booking_id}.`);
  }
  if (b.kind !== 'stay') fail('not_reviewable', 'Only stays can be reviewed in this version.');
  if (b.status !== 'confirmed') fail('booking_cancelled', `Booking ${b.booking_id} was cancelled; there is no stay to review.`);
  const s = span(b), t = ms(now);
  if (t < s.end) fail('stay_not_finished', `The stay ends at checkout, ${T.iso(s.end, s.zone)}; it can be reviewed after that.`);
  if (data.reviews.some(r => r.booking_id === b.booking_id)) fail('already_reviewed', `Booking ${b.booking_id} has already been reviewed.`);
  const closes = reviewClosesMs(b);
  if (t > closes) fail('review_window_closed', `Reviews for this stay closed at ${T.iso(closes, s.zone)}, 14 days after checkout.`);
  const review = { review_id: nextId(data, 'rv'), booking_id: b.booking_id, listing_id: b.listing_id, overall: a.overall, ratings: Object.fromEntries(CATS.map(c => [c, a.ratings[c]])), text: a.text, created_at: now,
    provenance: { origin: 'app', generator: null, version: null, seed: null, method: 'Written in the run through lanternfield.reviews.create.' } };
  data.reviews.push(review);
  return { review, listing: { listing_id: b.listing_id, title: D.listing(b.listing_id).title, rating: summary(listingReviews(data, b.listing_id, now)) } };
}
module.exports = { listingReviews, summary, create, CATS, zoneOf };
