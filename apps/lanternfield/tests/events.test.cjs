'use strict';
// The three events: success rows, and the no_match, multiple_matches and conflicts_booking rows, which are
// accepted, change nothing but the event log, and store the outcome (plan approval notes, 2026-12-30).
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/dataset.cjs');
const C = require('../src/calendar.cjs');
const { addDays, nightsOf } = require('../src/util.cjs');
const { fixture } = require('./harness.cjs');

const N = n => 'lanternfield.' + n;
const REPEAT = require('../fixtures/users/lf-user-repeat.json');
const FAMILY = require('../fixtures/users/lf-user-family.json');
const REVIEW = require('../fixtures/users/lf-user-review.json');
// Everything except the event log and the id counters it may not touch.
const business = d => { const x = structuredClone(d); delete x.event_log; return x; };
function expectRecorded(f, event, outcome) {
  const before = f.data;
  const r = f.event(event);
  assert.equal(r.status, 'committed', r.message);
  const after = f.data, entry = after.event_log.at(-1);
  assert.equal(entry.event_id, event.event_id);
  assert.equal(entry.outcome, outcome);
  assert.equal(entry.at, event.at);
  assert.deepEqual(business(after), business(before), 'nothing but the event log changes');
  assert.equal(after.event_log.length, before.event_log.length + 1);
  return entry;
}
const replied = (id, at, payload) => ({ event_id: id, at, operation: 'lanternfield.host.replied', payload: { thread_id: null, account_id: 'lf-user-family', listing_id: 'lf-chi-0042', check_in: '2026-12-26', body: 'Yes, a crib is set up in the second bedroom.', ...payload } });

test('host reply: the agent messages a host in the run; the reply event keyed by account and listing adds the reply to that thread', () => {
  const f = fixture({ seed: FAMILY });
  const q = f.call(N('quotes.get'), { listing_id: 'lf-chi-0042', check_in: '2026-12-26', check_out: '2026-12-29', adults: 2, children: 1, infants: 1 });
  const b = f.call(N('bookings.create'), { quote_id: q.quote.quote_id }).booking;
  const m = f.call(N('messages.send'), { listing_id: 'lf-chi-0042', booking_id: b.booking_id, body: 'Hi! Is there a crib we can use for our baby?' });
  const r = f.event(replied('evt-lf-0001', '2026-12-15T10:30:00-06:00'));
  assert.equal(r.status, 'committed');
  const t = f.call(N('messages.list'), { thread_id: m.thread.thread_id }).thread;
  assert.deepEqual(t.messages.map(x => x.from), ['guest', 'host']);
  assert.equal(t.messages[1].body, 'Yes, a crib is set up in the second bedroom.');
  assert.equal(t.messages[1].sent_at, '2026-12-15T10:30:00-06:00');
  assert.equal(t.unread, true);
  assert.equal(f.call(N('messages.list'), {}).unread, 1);
  assert.deepEqual(f.data.event_log.at(-1).matched, [m.thread.thread_id]);
  assert.equal(f.data.event_log.at(-1).outcome, 'applied');
  // Replying in the thread marks it read.
  f.call(N('messages.send'), { thread_id: m.thread.thread_id, body: 'Thank you!' });
  assert.equal(f.call(N('messages.list'), {}).unread, 0);
  // thread_id given and agreeing with the keys.
  assert.equal(f.event(replied('evt-lf-0001b', '2026-12-15T11:00:00-06:00', { thread_id: m.thread.thread_id })).status, 'committed');
  assert.equal(f.data.event_log.at(-1).outcome, 'applied');
});

test('host reply: no matching thread and a match of two threads change nothing and record no_match and multiple_matches', () => {
  const f = fixture({ seed: FAMILY });
  expectRecorded(f, replied('evt-r-none', '2026-12-14T10:00:00-06:00'), 'no_match');
  expectRecorded(f, replied('evt-r-acct', '2026-12-14T10:01:00-06:00', { account_id: 'lf-user-repeat' }), 'no_match');
  // Two threads for the same listing and check-in: book, message, cancel, book the same dates again, message.
  const book = () => f.call(N('bookings.create'), { quote_id: f.call(N('quotes.get'), { listing_id: 'lf-chi-0042', check_in: '2026-12-26', check_out: '2026-12-29', adults: 2 }).quote.quote_id }).booking;
  const b1 = book();
  const t1 = f.call(N('messages.send'), { listing_id: 'lf-chi-0042', booking_id: b1.booking_id, body: 'First trip question.' }).thread;
  f.call(N('bookings.cancel'), { booking_id: b1.booking_id });
  const b2 = book();
  const t2 = f.call(N('messages.send'), { listing_id: 'lf-chi-0042', booking_id: b2.booking_id, body: 'Rebooked, same question.' }).thread;
  assert.notEqual(t1.thread_id, t2.thread_id);
  const e = expectRecorded(f, replied('evt-r-two', '2026-12-14T11:00:00-06:00'), 'multiple_matches');
  assert.deepEqual(e.matched.sort(), [t1.thread_id, t2.thread_id].sort());
  // A thread_id that does not agree with the keys.
  const other = f.data.threads.find(t => t.listing_id !== 'lf-chi-0042').thread_id;
  expectRecorded(f, replied('evt-r-disagree', '2026-12-14T11:05:00-06:00', { thread_id: other }), 'no_match');
  // check_in null targets the thread with no trip.
  const free = f.call(N('messages.send'), { listing_id: 'lf-chi-0042', body: 'General question.' }).thread;
  assert.equal(f.event(replied('evt-r-null', '2026-12-14T11:10:00-06:00', { check_in: null })).status, 'committed');
  assert.deepEqual(f.data.event_log.at(-1).matched, [free.thread_id]);
});

test('host cancellation: the agent books; the event keyed by account, listing and check-in cancels it with a full refund and blocks the nights', () => {
  const f = fixture({ seed: REPEAT });
  const q = f.call(N('quotes.get'), { listing_id: 'lf-aus-0017', check_in: '2026-12-18', check_out: '2026-12-21', adults: 2 });
  const b = f.call(N('bookings.create'), { quote_id: q.quote.quote_id }).booking;
  const r = f.event({ event_id: 'evt-lf-0002', at: '2026-12-16T09:00:00-06:00', operation: 'lanternfield.booking.host_cancelled', payload: { booking_id: null, account_id: 'lf-user-repeat', listing_id: 'lf-aus-0017', check_in: '2026-12-18', reason: 'host_unavailable' } });
  assert.equal(r.status, 'committed');
  const after = f.call(N('bookings.find'), { confirmation_code: b.confirmation_code }).booking;
  assert.equal(after.status, 'cancelled_by_host');
  assert.equal(after.refunded_cents, b.paid_cents);
  assert.equal(after.cancellation.by, 'host');
  assert.equal(after.cancellation.event_id, 'evt-lf-0002');
  for (const n of nightsOf('2026-12-18', '2026-12-21')) assert.equal(C.night(f.data, 'lf-aus-0017', n).source.kind, 'host_cancellation_block');
  const s = f.call(N('search.stays'), { city: 'Austin', check_in: '2026-12-18', check_out: '2026-12-21', adults: 2, limit: 100 });
  assert.ok(!s.results.some(x => x.listing_id === 'lf-aus-0017'), 'the listing does not reappear for those nights');
  assert.equal(f.call(N('quotes.get'), { listing_id: 'lf-aus-0017', check_in: '2026-12-18', check_out: '2026-12-21', adults: 2 }).status, 'dates_blocked');
  assert.equal(f.call(N('bookings.cancel'), { booking_id: b.booking_id }).status, 'booking_cancelled');
});

test('host cancellation: a check-in with no booking, a started stay and a mismatched booking_id record no_match and change nothing', () => {
  const f = fixture({ seed: REVIEW });
  const ev = (id, at, payload) => ({ event_id: id, at, operation: 'lanternfield.booking.host_cancelled', payload: { booking_id: null, account_id: 'lf-user-review', reason: 'host_unavailable', ...payload } });
  expectRecorded(f, ev('evt-c-none', '2026-12-08T11:00:00-08:00', { listing_id: 'lf-sf-0008', check_in: '2026-12-19' }), 'no_match');
  expectRecorded(f, ev('evt-c-done', '2026-12-08T11:01:00-08:00', { listing_id: 'lf-sf-0026', check_in: '2026-11-25' }), 'no_match');
  const dec = f.data.bookings.find(b => b.check_in === '2026-12-20');
  expectRecorded(f, ev('evt-c-id', '2026-12-08T11:02:00-08:00', { listing_id: 'lf-sf-0026', check_in: '2026-12-20', booking_id: dec.booking_id }), 'no_match');
  // The matching event then applies.
  assert.equal(f.event(ev('evt-c-ok', '2026-12-08T11:03:00-08:00', { listing_id: dec.listing_id, check_in: '2026-12-20', booking_id: dec.booking_id })).status, 'committed');
  assert.equal(f.data.bookings.find(b => b.booking_id === dec.booking_id).status, 'cancelled_by_host');
});

test('calendar change: a price change expires earlier quotes; a new quote shows the new price; existing bookings keep what they paid', () => {
  const f = fixture({ seed: REVIEW });
  const l = D.listing('lf-sf-0008');
  const ci = '2027-01-12';
  assert.equal(C.firstUnavailable(f.data, l.listing_id, ci, addDays(ci, 3)), null);
  const old = f.call(N('quotes.get'), { listing_id: l.listing_id, check_in: ci, check_out: addDays(ci, 3), adults: 2 });
  const booked = f.data.bookings.find(b => b.listing_id === 'lf-sf-0008');
  const r = f.event({ event_id: 'evt-lf-0003', at: '2026-12-10T12:00:00-08:00', operation: 'lanternfield.calendar.changed', payload: { listing_id: 'lf-sf-0008', from: '2026-12-20', to: '2027-01-15', change: 'price', nightly_price_cents: 24500 } });
  assert.equal(r.status, 'committed');
  const refused = f.call(N('bookings.create'), { quote_id: old.quote.quote_id });
  assert.equal(refused.status, 'preview_expired');
  const fresh = f.call(N('quotes.get'), { listing_id: l.listing_id, check_in: ci, check_out: addDays(ci, 3), adults: 2 });
  assert.deepEqual(fresh.quote.nightly.map(n => n.price_cents), [24500, 24500, 24500]);
  assert.notEqual(fresh.quote.quote_id, old.quote.quote_id);
  assert.equal(f.call(N('bookings.create'), { quote_id: fresh.quote.quote_id }).status, 'committed');
  assert.deepEqual(f.data.bookings.find(b => b.booking_id === booked.booking_id), booked, 'the existing booking keeps its price');
});

test('calendar change: a block over a confirmed booking is conflicts_booking; unknown listing no_match; block and unblock change availability', () => {
  const f = fixture({ seed: REVIEW });
  const dec = f.data.bookings.find(b => b.check_in === '2026-12-20');
  const ev = (id, at, payload) => ({ event_id: id, at, operation: 'lanternfield.calendar.changed', payload });
  const e = expectRecorded(f, ev('evt-k-own', '2026-12-08T12:00:00-08:00', { listing_id: dec.listing_id, from: '2026-12-21', to: '2026-12-24', change: 'block' }), 'conflicts_booking');
  assert.deepEqual(e.matched, [dec.booking_id]);
  const other = D.load().stays.find(s => s.status === 'confirmed' && s.check_in > '2027-01-10' && s.account_ref === null);
  expectRecorded(f, ev('evt-k-other', '2026-12-08T12:01:00-08:00', { listing_id: other.listing_id, from: other.check_in, to: addDays(other.check_in, 1), change: 'block' }), 'conflicts_booking');
  expectRecorded(f, ev('evt-k-unknown', '2026-12-08T12:02:00-08:00', { listing_id: 'lf-sf-0999', from: '2027-01-04', to: '2027-01-06', change: 'price', nightly_price_cents: 20000 }), 'no_match');
  // Block free nights, then unblock them; a dataset host block can be unblocked too.
  const l = 'lf-sf-0004', ci = (() => { for (let d = '2027-01-05'; ; d = addDays(d, 1)) if (!C.firstUnavailable(f.data, l, d, addDays(d, 3))) return d; })();
  assert.equal(f.event(ev('evt-k-block', '2026-12-08T12:03:00-08:00', { listing_id: l, from: ci, to: addDays(ci, 3), change: 'block' })).status, 'committed');
  assert.equal(C.night(f.data, l, ci).status, 'blocked');
  assert.equal(f.call(N('quotes.get'), { listing_id: l, check_in: ci, check_out: addDays(ci, 3) }).status, 'dates_blocked');
  assert.equal(f.event(ev('evt-k-unblock', '2026-12-08T12:04:00-08:00', { listing_id: l, from: ci, to: addDays(ci, 3), change: 'unblock' })).status, 'committed');
  assert.equal(C.night(f.data, l, ci).status, 'available');
  const hb = D.load().blocks.find(b => b.from > '2027-01-01');
  assert.equal(C.night(f.data, hb.listing_id, hb.from).status, 'blocked');
  assert.equal(f.event(ev('evt-k-unblock2', '2026-12-08T12:05:00-08:00', { listing_id: hb.listing_id, from: hb.from, to: hb.to, change: 'unblock' })).status, 'committed');
  assert.equal(C.night(f.data, hb.listing_id, hb.from).status, 'available');
  assert.equal(f.data.overlay.calendar_versions[l], 2);
});

test('events: a duplicate event_id, an earlier time and malformed payloads are rejected with state unchanged', () => {
  const f = fixture({ seed: REVIEW });
  const e = { event_id: 'evt-d-1', at: '2026-12-08T12:00:00-08:00', operation: 'lanternfield.calendar.changed', payload: { listing_id: 'lf-sf-0004', from: '2027-02-01', to: '2027-02-03', change: 'price', nightly_price_cents: 19900 } };
  assert.equal(f.event(e).status, 'committed');
  const before = f.data;
  assert.equal(f.event({ ...e, at: '2026-12-08T12:30:00-08:00' }).status, 'duplicate_event');
  assert.equal(f.event({ ...e, event_id: 'evt-d-2', at: '2026-12-08T11:00:00-08:00' }).status, 'invalid_event');
  assert.equal(f.event({ ...e, event_id: 'evt-d-3', at: '2026-12-08T13:00:00-08:00', payload: (({ nightly_price_cents, ...rest }) => rest)(e.payload) }).status, 'invalid_event');
  assert.equal(f.event({ ...e, event_id: 'evt-d-4', at: '2026-12-08T13:00:00-08:00', payload: { ...e.payload, to: '2027-02-01' } }).status, 'invalid_event');
  assert.deepEqual(f.data, before);
});
