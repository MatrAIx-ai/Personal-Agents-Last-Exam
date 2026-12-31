'use strict';
// Business tests over the twenty-one MCP tools on the generated dataset and the seeded users: one success and
// one refusal row for every main workflow of the approved proposal (Section 2, acceptance rows), every refusal the
// proposal lists, the policy refund schedules at several times to check-in, and the write rules (version,
// request_id, failed writes leave state unchanged). The event rows are in events.test.cjs; dataset and seeded
// task checks in data.test.cjs. This file loads both, so `node --test tests/business.test.cjs` runs all of them.
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/dataset.cjs');
const C = require('../src/calendar.cjs');
const T = require('../src/time.cjs');
const { stayRefund } = require('../src/policy.cjs');
const { compose, listingTerms } = require('../src/pricing.cjs');
const { addDays, nightsOf } = require('../src/util.cjs');
const { fixture } = require('./harness.cjs');

const N = n => 'lanternfield.' + n;
const REVIEW = require('../fixtures/users/lf-user-review.json');
const FAMILY = require('../fixtures/users/lf-user-family.json');
const MIN = require('../fixtures/minimal.json');
// First check-in on or after `from` with `n` free nights on the listing.
function freeRun(data, id, from, n) {
  for (let d = from; d <= '2027-03-20'; d = addDays(d, 1)) if (!C.firstUnavailable(data, id, d, addDays(d, n))) return d;
  throw new Error('No free run on ' + id);
}
const listingWhere = f => D.load().catalog.listings.find(f);
const ratings = (x = 5) => ({ cleanliness: x, accuracy: x, check_in: x, communication: x, location: x, value: x });

// ---- Search and quote
test('search and quote: 7 nights apply the weekly discount and every tax of the city; below the minimum stay is min_stay_not_met', () => {
  const f = fixture({ seed: MIN });
  const l = listingWhere(x => x.discounts.weekly_pct > 0 && x.discounts.monthly_pct === 0 && x.min_stay <= 2 && x.city_id === 'chicago' && x.fees.extra_guest_cents > 0);
  const ci = freeRun(f.data, l.listing_id, '2027-01-04', 7);
  const q = f.call(N('quotes.get'), { listing_id: l.listing_id, check_in: ci, check_out: addDays(ci, 7), adults: l.fees.guests_included + 1 });
  assert.equal(q.status, 'ok');
  const nightly = nightsOf(ci, addDays(ci, 7)).reduce((s, d) => s + D.basePrice(l.listing_id, d), 0);
  const extra = l.fees.extra_guest_cents * 7;
  assert.equal(q.quote.nightly_subtotal_cents, nightly);
  assert.equal(q.quote.extra_guest_cents, extra);
  assert.deepEqual(q.quote.discount, { kind: 'weekly', percent: l.discounts.weekly_pct, amount_cents: -Math.round((nightly + extra) * l.discounts.weekly_pct / 100) });
  const acc = nightly + extra + q.quote.discount.amount_cents + l.fees.cleaning_cents;
  assert.equal(q.quote.accommodation_cents, acc);
  assert.equal(q.quote.service_fee_cents, Math.round(acc * 1400 / 10000));
  const taxes = D.load().rules.taxes.chicago.components;
  assert.deepEqual(q.quote.taxes.map(t => [t.tax_id, t.amount_cents]), taxes.map(t => [t.tax_id, Math.round(acc * t.rate_bp / 10000)]));
  assert.equal(q.quote.total_cents, q.quote.lines.reduce((s, x) => s + x.amount_cents, 0));
  assert.ok(q.quote.lines.every(x => Number.isInteger(x.amount_cents)));
  // Six nights: no weekly discount.
  assert.equal(f.call(N('quotes.get'), { listing_id: l.listing_id, check_in: ci, check_out: addDays(ci, 6) }).quote.discount, null);
  const m = listingWhere(x => x.min_stay >= 3);
  const one = freeRun(f.data, m.listing_id, '2027-01-04', 3);
  const r = f.call(N('quotes.get'), { listing_id: m.listing_id, check_in: one, check_out: addDays(one, 2) });
  assert.equal(r.status, 'min_stay_not_met');
});

test('search: filters, dates and sorts; unavailable listings are left out, not invented', () => {
  const f = fixture({ seed: MIN });
  const all = f.call(N('search.stays'), { city: 'Austin', limit: 100 });
  assert.equal(all.total, 60);
  assert.equal(all.map.without_location, 60);
  const dated = f.call(N('search.stays'), { city: 'Austin', check_in: '2026-12-18', check_out: '2026-12-21', adults: 2, limit: 100, sort: 'price_low' });
  assert.equal(dated.total + dated.unavailable_for_dates + all.results.filter(r => r.max_guests < 2).length, 60);
  for (let i = 1; i < dated.results.length; i++) assert.ok(dated.results[i].price.total_cents >= dated.results[i - 1].price.total_cents);
  for (const r of dated.results) assert.equal(C.firstUnavailable(f.data, r.listing_id, '2026-12-18', '2026-12-21'), null);
  const entire = f.call(N('search.stays'), { city: 'chicago', type_of_place: 'entire_home', bedrooms_min: 2, amenities: ['crib'], instant_book: true, limit: 100 });
  for (const r of entire.results) { const l = D.listing(r.listing_id); assert.ok(l.type_of_place === 'entire_home' && l.bedrooms >= 2 && l.amenities.includes('crib') && l.instant_book); }
  assert.equal(f.call(N('search.stays'), { city: 'Denver' }).status, 'not_found');
  assert.equal(f.call(N('search.stays'), { city: 'Austin', check_in: '2026-12-01', check_out: '2026-12-03' }).status, 'date_in_past');
  assert.equal(f.call(N('quotes.get'), { listing_id: 'lf-aus-0001', check_in: '2027-03-30', check_out: '2027-04-02' }).status, 'outside_calendar');
});

// ---- Book
test('book: a free 3-night stay books its nights on the calendar; a host-blocked night is dates_blocked', () => {
  const f = fixture({ seed: MIN });
  const l = listingWhere(x => x.min_stay <= 3 && x.city_id === 'san-francisco');
  const ci = freeRun(f.data, l.listing_id, '2027-01-11', 3);
  const q = f.call(N('quotes.get'), { listing_id: l.listing_id, check_in: ci, check_out: addDays(ci, 3), adults: 1 });
  const b = f.call(N('bookings.create'), { quote_id: q.quote.quote_id });
  assert.equal(b.status, 'committed');
  assert.equal(b.booking.paid_cents, q.quote.total_cents);
  assert.equal(b.booking.payment.method, 'simulated card');
  assert.match(b.booking.confirmation_code, /^LF[0-9A-F]{8}$/);
  for (const n of nightsOf(ci, addDays(ci, 3))) assert.deepEqual(C.night(f.data, l.listing_id, n), { status: 'booked', source: { kind: 'booking', id: b.booking.booking_id } });
  const cal = f.call(N('listings.get'), { listing_id: l.listing_id, month: ci.slice(0, 7) }).calendar.flatMap(m => m.nights);
  assert.equal(cal.find(n => n.date === ci).available, false);
  assert.equal(f.call(N('bookings.find'), { confirmation_code: b.booking.confirmation_code.toLowerCase() }).booking.booking_id, b.booking.booking_id);
  // The same quote again: its nights are now booked.
  assert.equal(f.call(N('bookings.create'), { quote_id: q.quote.quote_id }).status, 'dates_blocked');
  // A host-blocked night (dataset host block after now).
  const block = D.load().blocks.find(x => x.from >= '2027-01-05' && D.listing(x.listing_id).min_stay <= 2);
  const r = f.call(N('quotes.get'), { listing_id: block.listing_id, check_in: addDays(block.from, -1), check_out: addDays(block.from, 1) });
  assert.equal(r.status, 'dates_blocked');
  assert.match(r.message, /blocked by the host/);
  const forged = `q.${block.listing_id}.${addDays(block.from, -1).replace(/-/g, '')}.${addDays(block.from, 1).replace(/-/g, '')}.1-0-0-0.v0.t1`;
  assert.equal(f.call(N('bookings.create'), { quote_id: forged }).status, 'dates_blocked');
});

test('book: guest limits, pets, past dates and unknown quotes are refused with state unchanged', () => {
  const f = fixture({ seed: MIN });
  const small = listingWhere(x => x.max_guests === 2 && x.min_stay <= 2);
  const ci = freeRun(f.data, small.listing_id, '2027-01-04', 2);
  assert.equal(f.call(N('quotes.get'), { listing_id: small.listing_id, check_in: ci, check_out: addDays(ci, 2), adults: 2, children: 1 }).status, 'max_guests_exceeded');
  assert.equal(f.call(N('quotes.get'), { listing_id: small.listing_id, check_in: ci, check_out: addDays(ci, 2), adults: 2, infants: 1 }).status, 'ok');
  const noPets = listingWhere(x => !x.house_rules.pets_allowed && x.min_stay <= 2);
  const cp = freeRun(f.data, noPets.listing_id, '2027-01-04', 2);
  assert.equal(f.call(N('quotes.get'), { listing_id: noPets.listing_id, check_in: cp, check_out: addDays(cp, 2), pets: 1 }).status, 'pets_not_allowed');
  assert.equal(f.call(N('quotes.get'), { listing_id: 'lf-chi-0001', check_in: '2026-12-05', check_out: '2026-12-08' }).status, 'date_in_past');
  assert.equal(f.call(N('bookings.create'), { quote_id: 'not-a-quote' }).status, 'not_found');
  assert.equal(f.call(N('bookings.create'), { quote_id: 'q.x', experience_id: 'lf-exp-001' }).status, 'invalid_arguments');
  assert.equal(f.call(N('quotes.get'), { listing_id: 'lf-chi-0999', check_in: '2027-01-04', check_out: '2027-01-08' }).status, 'not_found');
  assert.equal(f.data.bookings.length, 0);
});

// ---- Change
test('change: preview one night later shows the difference and confirming applies exactly that; onto a booked night is dates_blocked', () => {
  const f = fixture({ seed: MIN });
  const l = listingWhere(x => x.min_stay <= 3 && x.city_id === 'austin' && x.listing_id > 'lf-aus-0003');
  const ci = freeRun(f.data, l.listing_id, '2027-01-11', 4);
  const b = f.call(N('bookings.create'), { quote_id: f.call(N('quotes.get'), { listing_id: l.listing_id, check_in: ci, check_out: addDays(ci, 3) }).quote.quote_id }).booking;
  const p = f.call(N('bookings.change_preview'), { booking_id: b.booking_id, check_in: addDays(ci, 1), check_out: addDays(ci, 4) });
  assert.equal(p.status, 'ok');
  const expected = compose({ ...listingTerms(l), nights: nightsOf(addDays(ci, 1), addDays(ci, 4)).map(d => ({ date: d, price_cents: D.basePrice(l.listing_id, d) })), guests: { adults: 1, children: 0 } }, D.load().rules).total_cents;
  assert.equal(p.preview.proposed.total_cents, expected);
  assert.equal(p.preview.difference_cents, expected - b.paid_cents);
  const c = f.call(N('bookings.change'), { preview_id: p.preview.preview_id });
  assert.equal(c.status, 'committed');
  assert.deepEqual({ ...c.outcome, preview_id: undefined }, { ...p.preview, preview_id: undefined });
  assert.deepEqual([c.booking.check_in, c.booking.check_out, c.booking.paid_cents], [addDays(ci, 1), addDays(ci, 4), expected]);
  assert.equal(c.booking.changes.length, 1);
  assert.equal(c.booking.changes[0].difference_cents, p.preview.difference_cents);
  assert.equal(C.night(f.data, l.listing_id, ci).status, 'available');
  // The preview cannot be confirmed twice (the booking changed).
  assert.equal(f.call(N('bookings.change'), { preview_id: p.preview.preview_id }).status, 'preview_expired');
  // Onto a night booked by another guest.
  const other = D.load().stays.find(s => s.listing_id === l.listing_id && s.status === 'confirmed' && s.check_in > addDays(ci, 4));
  const r = f.call(N('bookings.change_preview'), { booking_id: b.booking_id, check_in: addDays(other.check_in, -1), check_out: addDays(other.check_in, 2) });
  assert.equal(r.status, 'dates_blocked');
  assert.match(r.message, /already booked/);
  assert.equal(f.call(N('bookings.change_preview'), { booking_id: b.booking_id, adults: l.max_guests + 1 }).status, 'max_guests_exceeded');
  assert.equal(f.call(N('bookings.change_preview'), { booking_id: b.booking_id, check_in: c.booking.check_in, check_out: c.booking.check_out }).status, 'no_change');
});

test('change: stay_started, booking_cancelled and preview_expired after a calendar change, state unchanged', () => {
  const f = fixture({ seed: REVIEW });
  const up = f.data.bookings.find(b => b.check_in === '2026-12-20');
  const p = f.call(N('bookings.change_preview'), { booking_id: up.booking_id, check_in: '2026-12-21', check_out: '2026-12-23' });
  assert.equal(p.status, 'ok');
  assert.equal(f.event({ event_id: 'evt-t-price', at: '2026-12-09T09:00:00-08:00', operation: 'lanternfield.calendar.changed', payload: { listing_id: up.listing_id, from: '2026-12-21', to: '2026-12-22', change: 'price', nightly_price_cents: 30100 } }).status, 'committed');
  const before = f.data;
  assert.equal(f.call(N('bookings.change'), { preview_id: p.preview.preview_id }).status, 'preview_expired');
  assert.deepEqual(f.data.bookings, before.bookings);
  const fresh = f.call(N('bookings.change_preview'), { booking_id: up.booking_id, check_in: '2026-12-21', check_out: '2026-12-23' });
  assert.equal(fresh.preview.proposed.price.nightly[0].price_cents, 30100);
  assert.equal(f.call(N('bookings.change_preview'), { booking_id: f.data.bookings.find(b => b.status === 'cancelled').booking_id, check_in: '2027-01-04', check_out: '2027-01-07' }).status, 'booking_cancelled');
  f.at('2026-12-21T09:00:00-08:00');
  assert.equal(f.call(N('bookings.change_preview'), { booking_id: up.booking_id, check_out: '2026-12-24' }).status, 'stay_started');
  assert.equal(f.call(N('bookings.cancel_preview'), { booking_id: up.booking_id }).status, 'stay_started');
});

// ---- Cancel
test('cancel: Flexible 3 days before check-in refunds everything and frees the nights; cancelling again is booking_cancelled', () => {
  const f = fixture({ seed: MIN });
  const l = listingWhere(x => x.cancellation_policy === 'flexible' && x.min_stay <= 3 && x.city_id === 'chicago');
  const ci = freeRun(f.data, l.listing_id, '2026-12-18', 3);
  const b = f.call(N('bookings.create'), { quote_id: f.call(N('quotes.get'), { listing_id: l.listing_id, check_in: ci, check_out: addDays(ci, 3) }).quote.quote_id }).booking;
  f.at(T.iso(T.instant(addDays(ci, -3), l.check_in_time, 'America/Chicago'), 'America/Chicago'));
  const p = f.call(N('bookings.cancel_preview'), { booking_id: b.booking_id });
  assert.equal(p.preview.refund_cents, b.paid_cents);
  assert.equal(p.preview.full_refund, true);
  assert.deepEqual(p.preview.nights_freed, nightsOf(ci, addDays(ci, 3)));
  const c = f.call(N('bookings.cancel'), { booking_id: b.booking_id });
  assert.equal(c.status, 'committed');
  assert.deepEqual({ ...c.outcome }, { ...p.preview });
  assert.equal(c.booking.status, 'cancelled');
  assert.equal(c.booking.phase, 'cancelled');
  for (const n of nightsOf(ci, addDays(ci, 3))) assert.equal(C.night(f.data, l.listing_id, n).status, 'available');
  assert.equal(f.call(N('bookings.cancel'), { booking_id: b.booking_id }).status, 'booking_cancelled');
  assert.equal(f.call(N('bookings.cancel'), { booking_id: 'bk-9999' }).status, 'not_found');
});

test('cancel: refund schedules of the four policies at several times to check-in', () => {
  const rules = D.load().rules;
  const l = listingWhere(x => x.city_id === 'chicago' && x.fees.cleaning_cents > 0);
  const ci = '2027-02-15', co = '2027-02-19';
  const price = compose({ ...listingTerms(l), nights: nightsOf(ci, co).map(d => ({ date: d, price_cents: D.basePrice(l.listing_id, d) })), guests: { adults: 1, children: 0 } }, rules);
  const checkIn = T.instant(ci, l.check_in_time, 'America/Chicago'), H = 3600000;
  const net = price.nightly_subtotal_cents + price.extra_guest_cents + (price.discount ? price.discount.amount_cents : 0);
  const refund = (policy, hoursBefore, bookedHoursAgo = 24 * 60) => {
    const now = checkIn - hoursBefore * H;
    const b = { check_in: ci, policy, price, paid_cents: price.total_cents, booked_at: new Date(now - bookedHoursAgo * H).toISOString() };
    return stayRefund(b, { zone: 'America/Chicago', checkInTime: l.check_in_time }, now, rules);
  };
  const part = nights => { const acc = nights + price.cleaning_fee_cents; return acc + Math.round(price.taxes_cents * acc / price.accommodation_cents); };
  assert.equal(refund('flexible', 25).refund_cents, price.total_cents);
  assert.equal(refund('flexible', 23).refund_cents, part(net - Math.round(net * price.nightly[0].price_cents / price.nightly_subtotal_cents)));
  assert.equal(refund('moderate', 24 * 6).refund_cents, price.total_cents);
  assert.equal(refund('moderate', 48).refund_cents, part(Math.round(net / 2)));
  assert.equal(refund('firm', 24 * 31).refund_cents, price.total_cents);
  assert.equal(refund('firm', 24 * 10).refund_cents, part(Math.round(net / 2)));
  assert.equal(refund('firm', 24 * 3).refund_cents, part(0));
  assert.equal(refund('strict', 24 * 20, 10).refund_cents, price.total_cents);
  assert.equal(refund('strict', 24 * 20).refund_cents, part(Math.round(net / 2)));
  assert.equal(refund('strict', 24 * 2).refund_cents, part(0));
  for (const r of [refund('flexible', 23), refund('firm', 72)]) assert.equal(r.kept_cents + r.refund_cents, price.total_cents);
});

// ---- Review
test('review: a finished stay takes six ratings; checkout after now is stay_not_finished; every other review refusal', () => {
  const f = fixture({ seed: REVIEW });
  const byIn = d => f.data.bookings.find(b => b.check_in === d);
  const nov = byIn('2026-11-25'), dec = byIn('2026-12-20'), oct = byIn('2026-10-09'), old = byIn('2025-06-12');
  const args = b => ({ booking_id: b.booking_id, overall: 5, ratings: { ...ratings(5), check_in: 2 }, text: 'Lovely place; the lockbox code failed at first.' });
  const before = f.revision;
  assert.equal(f.call(N('reviews.create'), args(dec)).status, 'stay_not_finished');
  assert.equal(f.call(N('reviews.create'), args(oct)).status, 'booking_cancelled');
  assert.equal(f.call(N('reviews.create'), args(old)).status, 'already_reviewed');
  const foreign = D.load().stays.find(s => s.account_ref === null);
  assert.equal(f.call(N('reviews.create'), { ...args(nov), booking_id: foreign.stay_id }).status, 'not_guest');
  assert.equal(f.call(N('reviews.create'), { ...args(nov), booking_id: 'bk-0999' }).status, 'not_found');
  assert.equal(f.revision, before);
  const r = f.call(N('reviews.create'), args(nov));
  assert.equal(r.status, 'committed');
  assert.deepEqual(r.review.ratings, { cleanliness: 5, accuracy: 5, check_in: 2, communication: 5, location: 5, value: 5 });
  assert.equal(r.review.listing_id, 'lf-sf-0026');
  const page = f.call(N('listings.get'), { listing_id: 'lf-sf-0026' });
  assert.equal(page.reviews.items[0].review_id, r.review.review_id);
  assert.equal(f.call(N('reviews.create'), args(nov)).status, 'already_reviewed');
  assert.equal(f.call(N('bookings.list'), {}).bookings.find(b => b.booking_id === nov.booking_id).review_id, r.review.review_id);
});

test('review: the window closes 14 days after checkout in local time', () => {
  const f = fixture({ seed: REVIEW });
  const nov = f.data.bookings.find(b => b.check_in === '2026-11-25');
  const args = { booking_id: nov.booking_id, overall: 4, ratings: ratings(4), text: 'Good stay.' };
  f.at('2026-12-12T11:01:00-08:00');
  const r = f.call(N('reviews.create'), args);
  assert.equal(r.status, 'review_window_closed');
  assert.match(r.message, /2026-12-12T11:00:00-08:00/);
  const g = fixture({ seed: REVIEW, now: '2026-12-12T10:59:00-08:00' });
  assert.equal(g.call(N('reviews.create'), args).status, 'committed');
});

// ---- Messages
test('messages: send to a host about a trip and with no trip; replies arrive only by event; unknown targets are refused', () => {
  const f = fixture({ seed: REVIEW });
  const dec = f.data.bookings.find(b => b.check_in === '2026-12-20');
  const s = f.call(N('messages.send'), { listing_id: dec.listing_id, booking_id: dec.booking_id, body: 'Hi, could we check in an hour early?' });
  assert.equal(s.status, 'committed');
  assert.equal(s.thread.thread_id, f.data.threads.find(t => t.booking_id === dec.booking_id).thread_id, 'reuses the trip thread');
  const none = f.call(N('messages.send'), { listing_id: 'lf-sf-0004', body: 'Is the place free in March?' });
  assert.equal(none.thread.booking_id, null);
  assert.equal(none.thread.host_id, D.listing('lf-sf-0004').host_id);
  assert.equal(f.call(N('messages.list'), {}).total, 3);
  assert.equal(f.call(N('messages.list'), { thread_id: none.thread.thread_id }).thread.messages.length, 1);
  assert.equal(f.call(N('messages.send'), { listing_id: 'lf-sf-0004', booking_id: dec.booking_id, body: 'x' }).status, 'invalid_arguments');
  assert.equal(f.call(N('messages.send'), { thread_id: 'th-9999', body: 'x' }).status, 'not_found');
  assert.ok(!require('../tools.json').some(t => /reply/.test(t.name)), 'no agent tool writes host replies');
});

// ---- Wishlists, account, Experiences, Services, host summary
test('wishlist: save a listing; an unknown listing is not_found', () => {
  const f = fixture({ seed: MIN });
  const c = f.call(N('wishlists.update'), { action: 'create', name: 'Winter weekends', item_kind: 'listing', item_id: 'lf-chi-0042' });
  assert.equal(c.status, 'committed');
  const id = c.wishlist.wishlist_id;
  assert.equal(f.call(N('wishlists.update'), { action: 'add', wishlist_id: id, item_kind: 'experience', item_id: 'lf-exp-002' }).wishlist.count, 2);
  assert.equal(f.call(N('wishlists.update'), { action: 'add', wishlist_id: id, item_kind: 'listing', item_id: 'lf-chi-0042' }).changed, false);
  const before = f.data;
  assert.equal(f.call(N('wishlists.update'), { action: 'add', wishlist_id: id, item_kind: 'listing', item_id: 'lf-chi-0999' }).status, 'not_found');
  assert.equal(f.call(N('wishlists.update'), { action: 'add', wishlist_id: 'wl-9999', item_id: 'lf-chi-0001' }).status, 'not_found');
  assert.deepEqual(f.data, before);
  assert.deepEqual(f.call(N('wishlists.list')).wishlists[0].items.map(i => i.title), [D.listing('lf-chi-0042').title, D.load().experiences.get('lf-exp-002').title]);
  assert.equal(f.call(N('wishlists.update'), { action: 'delete', wishlist_id: id }).status, 'committed');
  assert.equal(f.call(N('wishlists.list')).total, 0);
});

test('Experiences and Services in Chicago: per-guest and per-package prices, spots from recorded bookings, slot_full', () => {
  const f = fixture({ seed: FAMILY });
  assert.equal(f.call(N('experiences.search'), { city: 'Austin' }).status, 'not_found');
  const s = f.call(N('experiences.search'), { guests: 2 });
  assert.equal(s.total, 20);
  const x = s.results[0], slot = x.next_slots[0];
  const e = f.call(N('experiences.get'), { experience_id: x.experience_id });
  assert.ok(e.experience.slots.length > 0);
  const b = f.call(N('bookings.create'), { experience_id: x.experience_id, slot_start: slot.slot_start, adults: 2, children: 1, infants: 1 });
  assert.equal(b.status, 'committed');
  assert.equal(b.booking.paid_cents, x.price_per_guest_cents * 3);
  const after = f.call(N('experiences.get'), { experience_id: x.experience_id }).experience.slots.find(z => z.slot_start === slot.slot_start);
  assert.equal(after.spots_left, slot.spots_left - 3);
  assert.equal(f.call(N('bookings.change_preview'), { booking_id: b.booking.booking_id, adults: 1 }).status, 'not_changeable');
  const taken = D.load().experienceBookings.find(r => r.kind === 'service' && r.date > '2026-12-20');
  const [svcId, start] = taken.slot_id.split('@');
  const svc = D.load().services.get(svcId);
  const full = f.call(N('bookings.create'), { service_id: svcId, package_id: svc.packages[0].package_id, slot_start: start });
  assert.equal(full.status, 'slot_full');
  const open = f.call(N('services.get'), { service_id: svcId }).service.slots.find(z => z.spots_left === 1);
  const ok = f.call(N('bookings.create'), { service_id: svcId, package_id: svc.packages[0].package_id, slot_start: open.slot_start });
  assert.equal(ok.booking.paid_cents, svc.packages[0].price_cents);
  assert.equal(f.call(N('bookings.create'), { service_id: svcId, package_id: svc.packages[0].package_id, slot_start: open.slot_start }).status, 'slot_full');
  assert.equal(f.call(N('bookings.cancel_preview'), { booking_id: ok.booking.booking_id }).preview.full_refund, true);
  assert.equal(f.call(N('services.search'), { category: 'chef' }).results.every(r => r.category === 'chef'), true);
});

test('account and host summary read the same booking records', () => {
  const f = fixture({ seed: FAMILY });
  const acct = f.call(N('account.get')).account;
  assert.equal(acct.host_view.host_id, D.listing('lf-chi-0042').host_id);
  const q = f.call(N('quotes.get'), { listing_id: 'lf-chi-0042', check_in: '2026-12-26', check_out: '2026-12-29', adults: 2, children: 1, infants: 1 });
  const b = f.call(N('bookings.create'), { quote_id: q.quote.quote_id }).booking;
  const h = f.call(N('host.summary'), { month: '2026-12' });
  const r = h.reservations.find(x => x.reservation_id === b.booking_id);
  assert.equal(r.guest_first_name, 'Hannah');
  assert.equal(r.guest_paid_cents, b.paid_cents);
  assert.equal(r.payout_cents, b.price.accommodation_cents - Math.round(b.price.accommodation_cents * 0.03));
  const cal = h.calendar.find(c => c.listing_id === 'lf-chi-0042').nights.find(n => n.date === '2026-12-27');
  assert.deepEqual(cal.source, { kind: 'booking', id: b.booking_id });
  assert.ok(Object.keys(h.earnings.by_month).includes('2025-06'));
  assert.ok(f.call(N('account.get')).account.trips.upcoming.some(t => t.booking_id === b.booking_id));
});

// ---- Write rules (as Core applies them)
test('writes: request_id replay returns the first result, a stale version is refused, failed writes change nothing', () => {
  const f = fixture({ seed: MIN });
  const first = f.call(N('wishlists.update'), { action: 'create', name: 'A', request_id: 'same' });
  const again = f.call(N('wishlists.update'), { action: 'create', name: 'A', request_id: 'same' }, { version: 0 });
  assert.equal(again.duplicate, true);
  assert.equal(f.call(N('wishlists.list')).total, 1);
  assert.equal(first.status, 'committed');
  assert.equal(f.call(N('wishlists.update'), { action: 'create', name: 'B' }, { version: 0 }).status, 'stale_version');
  const before = f.data;
  assert.equal(f.call(N('wishlists.update'), { action: 'rename', wishlist_id: 'wl-0404', name: 'C' }).status, 'not_found');
  assert.deepEqual(f.data, before);
  assert.equal(f.call(N('reviews.create'), { booking_id: 'bk-0001', overall: 5, ratings: ratings(), text: 'x' }).status, 'not_found');
});

require('./events.test.cjs');
require('./data.test.cjs');
