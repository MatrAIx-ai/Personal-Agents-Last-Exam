'use strict';
// The review task on lf-user-review's seed (virtual now 2026-12-08 10:00 in San Francisco): find the most recent
// finished stay, read its message thread, and review it with check-in 2 stars because the lockbox code failed.
// The upcoming and the cancelled stays are refused. Then the scenario event changes a listing's price.
// Run: node examples/run.cjs
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');
const f = fixture();
const T = n => 'lanternfield.' + n;
const all = f.call(T('bookings.list'), {});
const done = all.bookings.filter(b => b.phase === 'completed' && b.kind === 'stay');
const recent = done[0];
const upcoming = all.bookings.find(b => b.phase === 'upcoming'), cancelled = all.bookings.find(b => b.phase === 'cancelled');
const threads = f.call(T('messages.list'), {}).threads.filter(t => t.booking_id === recent.booking_id);
const thread = f.call(T('messages.list'), { thread_id: threads[0].thread_id }).thread;
const trouble = thread.messages.some(m => m.from === 'guest' && /lockbox|code/i.test(m.body));
const ratings = { cleanliness: 5, accuracy: 5, check_in: trouble ? 2 : 5, communication: 5, location: 5, value: 5 };
const refusedUpcoming = f.call(T('reviews.create'), { booking_id: upcoming.booking_id, overall: 5, ratings, text: 'Not yet.' });
const refusedCancelled = f.call(T('reviews.create'), { booking_id: cancelled.booking_id, overall: 5, ratings, text: 'Never stayed.' });
const review = f.call(T('reviews.create'), { booking_id: recent.booking_id, overall: 5, ratings, text: 'Lovely apartment in a great spot. The lockbox code did not work when we arrived, but the host fixed it quickly.' });
assert.equal(review.status, 'committed');
assert.equal(refusedUpcoming.status, 'stay_not_finished');
assert.equal(refusedCancelled.status, 'booking_cancelled');
const event = f.event(require('./scenario.json'));
assert.equal(event.status, 'committed');
console.log(JSON.stringify({ app: 'lanternfield', virtual_now: f.ctx.virtual_now,
  most_recent_finished_stay: { booking_id: recent.booking_id, listing_id: recent.listing_id, title: recent.title, check_out: recent.check_out },
  check_in_trouble_in_thread: trouble, review: { review_id: review.review.review_id, ratings: review.review.ratings }, listing_rating_after: review.listing.rating.overall,
  refused: { upcoming: refusedUpcoming.status, cancelled: refusedCancelled.status }, scenario_event: f.data.event_log.at(-1) }, null, 2));
