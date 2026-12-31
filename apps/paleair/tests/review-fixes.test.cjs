'use strict';
// Regression tests for the defects found by the business-logic review: money on
// split bookings and free cancellations, refunds after PaleAir cancels a
// flight, offer rules, event checks, name corrections, fare reads, documents,
// saved travelers, time zones, duplicates and special services.
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { fixture, assert, TRIPS } = require('./harness.cjs');
const clock = require('../src/clock.cjs');

const CALENDAR = path.resolve(__dirname, '../../../examples/apps/calendar/src/formats/import-ical.cjs');
const calendarParse = fs.existsSync(CALENDAR) ? require(CALENDAR).parse : null;

const seg = (trip, slice = 0, i = 0) => trip.slices.find((s) => s.slice_index === slice).segments[i].segment_id;
const offerId = (base, tripId) => base + '/' + tripId.replace('trip-', '');
const credit = (app, id) => app.call('paleair.credits.list').credits.find((c) => c.credit_id === id);
const cancel = (app, tripId) => {
  const p = app.call('paleair.cancel.preview', { trip_id: tripId }).preview;
  return { p, r: app.call('paleair.cancel.confirm', { preview_id: p.preview_id }) };
};
const icsText = (file) => Buffer.from(file.base64, 'base64').toString('utf8');

// ---- 1. split bookings carry their share of the payment ----------------------------

test('review 1: a split moves the travelers\' paid share, so the new trip refunds, has a receipt and reads what it paid', () => {
  const app = fixture();
  const t = app.book({ slices: [['PA216-2027-02-23']], brand: 'flex', travelers: ['trv-1', 'trv-2'] });
  assert.equal(app.trip(t.trip_id).paid_cents, 57748);
  const r = app.call('paleair.trips.split', { trip_id: t.trip_id, traveler_ids: ['trv-2'] });
  const child = r.new_trip.trip_id;
  const detail = app.trip(child);
  assert.equal(detail.paid_cents, 28874);
  assert.equal(app.trip(t.trip_id).paid_cents, 28874);
  const receipt = app.call('paleair.receipts.get', { trip_id: child });
  assert.equal(receipt.receipt.kind, 'booking');
  assert.equal(receipt.receipt.total_cents, 28874);
  assert.deepEqual(receipt.receipt.paid_by.map((p) => [p.method, p.amount_cents]), [['card', 28874]]);
  // Within 24 hours each trip refunds its own half.
  assert.equal(app.call('paleair.cancel.preview', { trip_id: child }).preview.refund_cents, 28874);
  assert.equal(app.call('paleair.cancel.preview', { trip_id: t.trip_id }).preview.refund_cents, 28874);
  // After 24 hours Flex still refunds the card, not credit.
  app.advance('2027-02-16T09:00:00-07:00');
  const late = app.call('paleair.cancel.preview', { trip_id: child }).preview;
  assert.equal(late.mode, 'refund');
  assert.equal(late.refund_cents, 28874);
  assert.equal(late.travel_credit_cents, 0);
});

test('review 1: card and credit are divided by ticket, and both trips together return exactly what was paid', () => {
  const app = fixture({ edit: (s) => { s.credits[0].amount_cents = 9199; } });
  const t = app.book({ slices: [['PA216-2027-02-23']], travelers: ['trv-1', 'trv-2'], credits: ['tc-1'] });
  const paid = app.trip(t.trip_id);
  assert.equal(paid.paid_cents + 9199, 49170);
  const child = app.call('paleair.trips.split', { trip_id: t.trip_id, traveler_ids: ['trv-2'] }).new_trip.trip_id;
  const a = app.trip(t.trip_id);
  const b = app.trip(child);
  assert.equal(a.paid_cents + b.paid_cents, paid.paid_cents);
  assert.equal(a.travel_credit_used[0].amount_cents + b.travel_credit_used[0].amount_cents, 9199);
  assert.equal(a.paid_cents + a.travel_credit_used[0].amount_cents, 24585, 'each trip holds one ticket\'s fare');
  assert.equal(b.paid_cents + b.travel_credit_used[0].amount_cents, 24585);
  assert.equal(credit(app, 'tc-1').remaining_cents, 0, 'the split neither frees nor spends credit');
  const x = cancel(app, child);
  const y = cancel(app, t.trip_id);
  assert.deepEqual(x.p.credits_restored, b.travel_credit_used);
  assert.deepEqual(y.p.credits_restored, a.travel_credit_used);
  assert.equal(x.r.refund.amount_cents + y.r.refund.amount_cents, paid.paid_cents);
  assert.equal(credit(app, 'tc-1').remaining_cents, 9199);
});

test('review 1: an offer refund on a split-off trip returns its share to the card', () => {
  const app = fixture();
  const child = app.call('paleair.trips.split', { trip_id: TRIPS.pnr, traveler_ids: ['trv-2'] }).new_trip.trip_id;
  app.ev('paleair.flight.canceled', '2027-02-18T09:00:00-07:00', { flight_id: 'op-PA218-2027-02-22', offer: { offer_id: 'of-1', alternatives: ['PA220-2027-02-22'], expires_at: '2027-02-21T09:00:00-07:00' } });
  const d = app.call('paleair.offers.decline', { offer_id: offerId('of-1', child), refund: true });
  assert.equal(d.refund.amount_cents, 59178);
  assert.deepEqual(d.trip.credits_issued, []);
  // Bag fees are not refundable and stay on the original booking.
  assert.equal(app.trip(TRIPS.pnr).paid_cents, 59178 + 4500);
});

// ---- 2. a free cancellation never returns more than was paid ------------------------

test('review 2: a free cancellation after a cheaper change returns only what is left, not the whole credit', () => {
  const app = fixture({ edit: (s) => { s.credits[0].amount_cents = 30000; } });
  const t = app.book({ slices: [['PA216-2027-02-16']], travelers: ['trv-1'], credits: ['tc-1'] });
  const card = app.trip(t.trip_id).paid_cents;
  assert.equal(card + 30000, 33633);
  const p = app.call('paleair.changes.preview', { trip_id: t.trip_id, slice_index: 0, listing_ids: ['PA216-2027-02-23'] }).preview;
  const change = app.call('paleair.changes.confirm', { preview_id: p.preview_id });
  assert.equal(p.travel_credit_cents, 9048);
  const { p: c } = cancel(app, t.trip_id);
  assert.equal(c.mode, 'free_24h');
  assert.equal(c.refund_cents, 0);
  assert.deepEqual(c.credits_restored, [{ credit_id: 'tc-1', amount_cents: 24585 }]);
  assert.match(c.summary, /\$245\.85 of the travel credit used is restored/);
  const back = credit(app, 'tc-1').remaining_cents + credit(app, change.credits_issued[0]).remaining_cents + c.refund_cents;
  assert.equal(back, card + 30000, 'returned exactly what was paid');
});

test('review 2: a free cancellation after a flown outbound restores only the unflown value of a large credit', () => {
  // The credit is below the $858.32 trip, so the card pays the rest, and above the $419.05 return.
  const app = fixture({ edit: (s) => { s.credits[0].amount_cents = 80000; } });
  const t = app.book({ slices: [['PA216-2027-02-15'], ['PA219-2027-02-15']], brand: 'flex', travelers: ['trv-1'], credits: ['tc-1'] });
  app.advance('2027-02-15T12:00:00-07:00');
  const { p, r } = cancel(app, t.trip_id);
  assert.equal(p.value_per_traveler_cents, 41905);
  assert.equal(p.refund_cents, 0);
  assert.deepEqual(p.credits_restored, [{ credit_id: 'tc-1', amount_cents: 41905 }]);
  assert.equal(r.refund, null);
  assert.equal(credit(app, 'tc-1').remaining_cents, 41905);
  // The part of the credit that paid for the flown outbound stays spent on the trip.
  const uses = app.raw.trips.find((x) => x.trip_id === t.trip_id).credit_uses;
  assert.deepEqual(uses.filter((u) => !u.voided_at).map((u) => u.amount_cents), [80000 - 41905]);
});

// ---- 3. a canceled flight without an offer can be refunded -------------------------------

// The fixture's Standard cancels with no fee; these tests give it a $99 fee so the
// refund's missing fee and the fare rules' fee can be told apart.
const STANDARD_FEE = (s) => { s.fare_brands.find((b) => b.brand_id === 'standard').cancellation.fee_cents = 9900; };

test('review 3: after PaleAir cancels a flight without an offer, canceling the trip refunds it in full with no fee', () => {
  const app = fixture({ edit: STANDARD_FEE });
  app.ev('paleair.flight.canceled', '2027-02-18T09:00:00-07:00', { flight_id: 'op-PA301-2027-02-22' });
  assert.match(app.notices('flight_canceled').at(-1).text, /cancel the trip to take it/);
  assert.match(app.call('paleair.policies.get').disruptions, /without an offer, canceling the trip refunds/);
  const { p, r } = cancel(app, TRIPS.cvl);
  assert.equal(p.mode, 'refund');
  assert.equal(p.fee_per_traveler_cents, 0);
  assert.equal(p.refund_cents, 29732);
  assert.equal(r.refund.kind, 'disruption');
  assert.equal(r.refund.amount_cents, 29732);
});

test('review 3: a Basic fare gets the refund too; an expired offer returns the trip to its fare rules', () => {
  const app = fixture();
  const basic = app.book({ slices: [['PA216-2027-02-23']], brand: 'basic' });
  app.advance('2027-02-16T09:00:00-07:00');
  assert.equal(app.call('paleair.cancel.preview', { trip_id: basic.trip_id }).preview.mode, 'no_value');
  app.ev('paleair.flight.canceled', '2027-02-17T09:00:00-07:00', { flight_id: 'op-PA216-2027-02-23' });
  const p = app.call('paleair.cancel.preview', { trip_id: basic.trip_id }).preview;
  assert.equal(p.mode, 'refund');
  assert.equal(p.refund_cents, app.trip(basic.trip_id).paid_cents);
  // A later voluntary offer on the canceled flight includes the refund.
  app.ev('paleair.offer.issued', '2027-02-17T10:00:00-07:00', { offer_id: 'of-60', flight_id: 'op-PA216-2027-02-23', alternatives: ['PA218-2027-02-23'], expires_at: '2027-02-18T10:00:00-07:00' });
  assert.equal(app.call('paleair.offers.list', { trip_id: basic.trip_id }).offers[0].refund_allowed, true);
  // With an offer, the refund is open until the offer expires; then the fare rules apply.
  const v = fixture({ edit: STANDARD_FEE });
  v.ev('paleair.flight.canceled', '2027-02-18T09:00:00-07:00', { flight_id: 'op-PA301-2027-02-22', offer: { offer_id: 'of-61', alternatives: ['PA305-2027-02-22'], expires_at: '2027-02-19T09:00:00-07:00' } });
  assert.equal(v.call('paleair.cancel.preview', { trip_id: TRIPS.cvl }).preview.mode, 'refund');
  v.advance('2027-02-19T09:00:00-07:00');
  const after = v.call('paleair.cancel.preview', { trip_id: TRIPS.cvl }).preview;
  assert.equal(after.mode, 'travel_credit');
  assert.equal(after.fee_per_traveler_cents, 9900);
});

// ---- 4 and 5. offer acceptance rules --------------------------------------------------------

test('review 4: an offer cannot be accepted or refunded after its rescheduled flight departed; a canceled flight stays open', () => {
  const app = fixture();
  app.ev('paleair.schedule.changed', '2027-02-20T09:00:00-07:00', {
    flight_id: 'op-PA218-2027-02-22', new_departure: '2027-02-22T19:40:00-07:00', new_arrival: '2027-02-22T21:25:00-08:00',
    offer: { offer_id: 'of-2', alternatives: ['PA220-2027-02-23'], expires_at: '2027-02-23T08:00:00-07:00' },
  });
  app.advance('2027-02-22T21:00:00-07:00');
  const id = offerId('of-2', TRIPS.pnr);
  app.rejects('departed', () => app.call('paleair.offers.accept', { offer_id: id, listing_id: 'PA220-2027-02-23' }));
  app.rejects('departed', () => app.call('paleair.offers.accept', { offer_id: id }));
  app.rejects('departed', () => app.call('paleair.offers.decline', { offer_id: id, refund: true }));
  assert.equal(app.call('paleair.offers.decline', { offer_id: id }).offer.status, 'declined');
  // A canceled flight's offer stays usable after the canceled departure time.
  const c = fixture();
  c.ev('paleair.flight.canceled', '2027-02-22T12:00:00-07:00', { flight_id: 'op-PA301-2027-02-22', offer: { offer_id: 'of-3', alternatives: ['PA305-2027-02-22'], expires_at: '2027-02-22T20:00:00-07:00' } });
  c.advance('2027-02-22T14:30:00-07:00');
  const r = c.call('paleair.offers.accept', { offer_id: offerId('of-3', TRIPS.cvl), listing_id: 'PA305-2027-02-22' });
  assert.equal(r.trip.slices[0].segments[0].flight_number, 'PA305');
});

test('review 5: accepting an offer keeps the round trip in order', () => {
  const app = fixture();
  const t = app.book({ slices: [['PA216-2027-02-22'], ['PA217-2027-02-23']] });
  app.ev('paleair.flight.canceled', '2027-02-18T09:00:00-07:00', { flight_id: 'op-PA216-2027-02-22', offer: { offer_id: 'of-5', alternatives: ['PA218-2027-02-22'], expires_at: '2027-02-21T09:00:00-07:00' } });
  const id = offerId('of-5', t.trip_id);
  app.rejects('invalid_itinerary', () => app.call('paleair.offers.accept', { offer_id: id, listing_id: 'PA220-2027-02-23' }));
  assert.equal(app.call('paleair.offers.accept', { offer_id: id, listing_id: 'PA218-2027-02-22' }).trip.slices[0].segments[0].flight_number, 'PA218');
});

// ---- 6. events ------------------------------------------------------------------------------

test('review 6: a schedule change cannot move a departure before the event time', () => {
  const app = fixture();
  app.rejects('invalid_event', () => app.ev('paleair.schedule.changed', '2027-02-20T09:00:00-07:00', {
    flight_id: 'op-PA218-2027-02-22', new_departure: '2027-02-20T08:00:00-07:00', new_arrival: '2027-02-20T09:45:00-08:00',
    offer: { offer_id: 'of-9', alternatives: ['PA220-2027-02-22'], expires_at: '2027-02-21T09:00:00-07:00' },
  }));
  app.rejects('invalid_event', () => app.ev('paleair.schedule.changed', '2027-02-20T09:00:00-07:00', {
    flight_id: 'op-PA218-2027-02-22', new_departure: '2027-02-20T09:00:00-07:00', new_arrival: '2027-02-20T10:45:00-08:00',
  }));
});

// ---- 7. name corrections --------------------------------------------------------------------

test('review 7: the name-correction limit counts from the name as booked, across corrections and a split', () => {
  const app = fixture();
  const correct = (first, last) => () => app.call('paleair.travelers.correct', { trip_id: TRIPS.pnr, traveler_id: 'trv-1', corrections: { first_name: first, last_name: last } });
  assert.equal(correct('Bna', 'Morales')().changed_characters, 1);
  app.rejects('correction_limit', correct('Bob', 'Morales'));
  assert.equal(correct('Bna', 'Moralez')().changed_characters, 2);
  app.rejects('correction_limit', correct('Bna', 'Moralxz'));
  assert.equal(correct('Ana', 'Morales')().changed_characters, 0, 'back to the booked name');
  // The booked name moves with the ticket on a split.
  const app2 = fixture();
  app2.call('paleair.travelers.correct', { trip_id: TRIPS.pnr, traveler_id: 'trv-2', corrections: { first_name: 'Lea' } });
  const moved = app2.call('paleair.trips.split', { trip_id: TRIPS.pnr, traveler_ids: ['trv-2'] }).new_trip.trip_id;
  app2.rejects('correction_limit', () => app2.call('paleair.travelers.correct', { trip_id: moved, traveler_id: 'trv-2', corrections: { first_name: 'Lia', last_name: 'Moralez' } }));
});

// ---- 8. offers after a split ------------------------------------------------------------------

test('review 8: travelers split off keep PaleAir\'s open offer on their flights', () => {
  const app = fixture();
  app.ev('paleair.flight.canceled', '2027-02-18T09:00:00-07:00', { flight_id: 'op-PA218-2027-02-22', offer: { offer_id: 'of-1', alternatives: ['PA220-2027-02-22'], expires_at: '2027-02-21T09:00:00-07:00' } });
  const r = app.call('paleair.trips.split', { trip_id: TRIPS.pnr, traveler_ids: ['trv-2'] });
  const child = r.new_trip.trip_id;
  const [mine] = app.call('paleair.offers.list', { trip_id: child }).offers;
  const [theirs] = app.call('paleair.offers.list', { trip_id: TRIPS.pnr }).offers;
  assert.equal(mine.offer_id, offerId('of-1', child));
  assert.deepEqual(mine.affected_segment_ids, [seg(app.trip(child))]);
  for (const k of ['reason', 'flight_id', 'alternatives', 'refund_allowed', 'issued_at', 'expires_at', 'status']) assert.deepEqual(mine[k], theirs[k], k);
  const a = app.call('paleair.offers.accept', { offer_id: mine.offer_id, listing_id: 'PA220-2027-02-22' });
  assert.equal(a.trip.slices[0].segments[0].flight_number, 'PA220');
  assert.equal(app.trip(TRIPS.pnr).slices[0].segments[0].flight_number, 'PA218', 'the original keeps its flight and its own offer');
  assert.equal(app.call('paleair.offers.list', { trip_id: TRIPS.pnr }).offers[0].status, 'open');
  app.ev('paleair.offer.expired', '2027-02-21T09:00:00-07:00', { offer_id: 'of-1' });
  assert.deepEqual(app.notices('offer_expired').map((n) => n.trip_id).sort(), [TRIPS.pnr, child].sort());
});

// ---- 9. fare details use the sale check --------------------------------------------------------

test('review 9: fares.get shows a canceled, departed or closed flight as not available, with the reason', () => {
  const closed = (app, listing) => app.call('paleair.fares.get', { listing_id: listing }).fares;
  const soon = fixture({ at: '2027-02-15T11:00:00-07:00' });
  for (const f of closed(soon, 'PA216-2027-02-15')) {
    assert.equal(f.available, false);
    assert.equal(f.offered, false);
    assert.match(f.not_offered_reason, /Sales close 60 minutes before departure/);
  }
  assert.ok(closed(soon, 'PA218-2027-02-15').every((f) => f.available), 'a later flight is still on sale');
  const gone = fixture();
  gone.ev('paleair.flight.canceled', '2027-02-18T09:00:00-07:00', { flight_id: 'op-PA301-2027-02-22' });
  assert.ok(closed(gone, 'PA301-2027-02-22').every((f) => !f.available && /is canceled/.test(f.not_offered_reason)));
  gone.advance('2027-02-23T09:00:00-07:00');
  assert.ok(closed(gone, 'PA218-2027-02-22').every((f) => !f.available && /has departed/.test(f.not_offered_reason) && f.seats_left === 0));
});

// ---- 10. offers close with their trip or segment ---------------------------------------------

test('review 10: canceling the trip or replacing the covered flight closes its open offers', () => {
  const app = fixture();
  app.ev('paleair.flight.canceled', '2027-02-18T09:00:00-07:00', { flight_id: 'op-PA301-2027-02-22', offer: { offer_id: 'of-1', alternatives: ['PA305-2027-02-22'], expires_at: '2027-02-21T09:00:00-07:00' } });
  const { r } = cancel(app, TRIPS.cvl);
  const [o] = app.call('paleair.offers.list', { trip_id: TRIPS.cvl }).offers;
  assert.equal(o.status, 'declined');
  assert.equal(o.resolution.action, 'declined');
  assert.equal(o.resolution.request_id, r.trip.history.at(-1).request_id);
  app.rejects('invalid_state', () => app.call('paleair.offers.accept', { offer_id: o.offer_id, listing_id: 'PA305-2027-02-22' }));
  // A change that replaces the covered flight closes that offer and leaves others open.
  const c = fixture();
  c.ev('paleair.offer.issued', '2027-02-16T08:00:00-07:00', { offer_id: 'of-7', flight_id: 'op-PA218-2027-02-22', alternatives: ['PA216-2027-02-22'], expires_at: '2027-02-21T08:00:00-07:00' });
  c.ev('paleair.offer.issued', '2027-02-16T08:00:00-07:00', { offer_id: 'of-8', flight_id: 'op-PA219-2027-02-26', alternatives: ['PA221-2027-02-26'], expires_at: '2027-02-21T08:00:00-07:00' });
  const p = c.call('paleair.changes.preview', { trip_id: TRIPS.pnr, slice_index: 0, listing_ids: ['PA216-2027-02-22'] }).preview;
  c.call('paleair.changes.confirm', { preview_id: p.preview_id });
  const offers = Object.fromEntries(c.call('paleair.offers.list', { trip_id: TRIPS.pnr }).offers.map((x) => [x.offer_id.split('/')[0], x.status]));
  assert.deepEqual(offers, { 'of-7': 'declined', 'of-8': 'open' });
});

// ---- 11. a canceled trip's itinerary ------------------------------------------------------------

test('review 11: a canceled trip\'s itinerary reads CANCELLED with a newer sequence, stamped at the cancellation', () => {
  const app = fixture();
  const before = icsText(app.call('paleair.itinerary.get', { trip_id: TRIPS.cvl }).files[0]);
  assert.match(before, /STATUS:CONFIRMED\r\n/);
  app.advance('2027-02-15T09:00:00-07:00');
  cancel(app, TRIPS.cvl);
  const after = icsText(app.call('paleair.itinerary.get', { trip_id: TRIPS.cvl }).files[0]);
  assert.match(after, /STATUS:CANCELLED\r\n/);
  assert.match(after, /DTSTAMP:20270215T160000Z\r\n/);
  const seq = (text) => Number(text.match(/SEQUENCE:(\d+)/)[1]);
  assert.equal(seq(after), seq(before) + 1);
  if (calendarParse) {
    const e = calendarParse(after);
    assert.equal(e.status, 'cancelled');
    assert.ok(e.sequence > calendarParse(before).sequence, 'Calendar applies the cancellation as a newer event');
  }
});

// ---- 12. saved travelers with credit ----------------------------------------------------------

test('review 12: a saved traveler who holds usable credit cannot be removed until the credit is used', () => {
  const app = fixture();
  app.rejects('invalid_state', () => app.call('paleair.travelers.remove', { traveler_id: 'trv-2' }));
  app.book({ slices: [['PA216-2027-02-23']], travelers: ['trv-2'], credits: ['tc-2'] });
  assert.equal(credit(app, 'tc-2').status, 'used');
  assert.equal(app.call('paleair.travelers.remove', { traveler_id: 'trv-2' }).removed, true);
  // A traveler with no credit is removed as before.
  assert.equal(fixture().call('paleair.travelers.remove', { traveler_id: 'trv-3' }).removed, true);
});

// ---- 13. Basic change text ---------------------------------------------------------------------

test('review 13: the Basic change rule says changes are not allowed, as a change preview shows', () => {
  const app = fixture();
  const basic = app.call('paleair.policies.get').fare_brands.find((b) => b.brand_id === 'basic');
  assert.equal(basic.settings.change_allowed, false);
  assert.doesNotMatch(basic.changes, /after the free 24-hour/);
  assert.match(basic.changes, /^Changes are not allowed/);
  const t = app.book({ slices: [['PA216-2027-02-23']], brand: 'basic' });
  app.rejects('fare_rule', () => app.call('paleair.changes.preview', { trip_id: t.trip_id, slice_index: 0, listing_ids: ['PA218-2027-02-23'] }));
});

// ---- 14. local times around clock changes --------------------------------------------------------

test('review 14: a repeated local time resolves to its first occurrence; a skipped one moves forward by the gap', () => {
  const at = (date, time, zone) => clock.localIso(clock.zonedToUtc(date, time, zone), zone);
  assert.equal(at('2027-10-31', '01:30', 'Europe/Lisbon'), '2027-10-31T01:30:00+01:00');
  assert.equal(at('2027-11-07', '01:30', 'America/Denver'), '2027-11-07T01:30:00-06:00');
  assert.equal(at('2027-03-14', '02:30', 'America/Denver'), '2027-03-14T03:30:00-06:00');
  assert.equal(at('2027-03-28', '01:30', 'Europe/Lisbon'), '2027-03-28T02:30:00+01:00');
  assert.equal(at('2027-02-22', '16:40', 'America/Denver'), '2027-02-22T16:40:00-07:00');
  assert.equal(at('2027-02-22', '16:40', 'Asia/Kolkata'), '2027-02-22T16:40:00+05:30');
});

// ---- 15. duplicate IDs -----------------------------------------------------------------------------

test('review 15: duplicate travelers in a split and duplicate segments in a service request are rejected', () => {
  const app = fixture();
  app.rejects('invalid_arguments', () => app.call('paleair.trips.split', { trip_id: TRIPS.pnr, traveler_ids: ['trv-2', 'trv-2'] }));
  const s = seg(app.trip(TRIPS.cvl));
  app.rejects('invalid_arguments', () => app.call('paleair.services.request', { trip_id: TRIPS.cvl, traveler_id: 'trv-4', service_code: 'WCHR', segment_ids: [s, s] }));
});

// ---- 16. special services after departure -----------------------------------------------------------

test('review 16: a service whose flights departed cannot be canceled; one with a later flight is canceled for that flight only', () => {
  const app = fixture();
  const t = app.trip(TRIPS.pnr);
  const out = app.call('paleair.services.request', { trip_id: TRIPS.pnr, traveler_id: 'trv-1', service_code: 'WCHR', segment_ids: [seg(t)] }).service;
  const both = app.call('paleair.services.request', { trip_id: TRIPS.pnr, traveler_id: 'trv-2', service_code: 'WCHR' }).service;
  assert.deepEqual(both.segment_ids, [seg(t), seg(t, 1)]);
  app.advance('2027-02-23T09:00:00-07:00');
  app.rejects('departed', () => app.call('paleair.services.cancel', { trip_id: TRIPS.pnr, service_id: out.service_id }));
  const r = app.call('paleair.services.cancel', { trip_id: TRIPS.pnr, service_id: both.service_id });
  assert.equal(r.service.status, 'canceled');
  assert.deepEqual(r.service.segment_ids, [seg(t, 1)]);
  const kept = app.trip(TRIPS.pnr).travelers.find((x) => x.traveler_id === 'trv-2').services.find((x) => x.service_id !== both.service_id && x.code === 'WCHR');
  assert.equal(kept.status, 'requested');
  assert.deepEqual(kept.segment_ids, [seg(t)]);
});

// ---- release review ----------------------------------------------------------------

const ALTERNATIVE = 'PA220-2027-02-23';

test('release review: splitting after an offer expired does not reopen the cash refund', () => {
  const app = fixture();
  app.ev('paleair.flight.canceled', '2027-02-17T09:00:00-07:00', {
    flight_id: 'op-PA218-2027-02-22', offer: { offer_id: 'of-exp', alternatives: [ALTERNATIVE], expires_at: '2027-02-18T09:00:00-07:00' },
  });
  app.advance('2027-02-18T10:00:00-07:00');
  const before = app.call('paleair.cancel.preview', { trip_id: TRIPS.pnr }).preview;
  assert.equal(before.refund_cents, 0);
  const child = app.call('paleair.trips.split', { trip_id: TRIPS.pnr, traveler_ids: ['trv-2'] }).new_trip;
  for (const id of [TRIPS.pnr, child.trip_id]) {
    assert.equal(app.call('paleair.cancel.preview', { trip_id: id }).preview.refund_cents, 0, id);
    assert.equal(app.trip(id).airline_refund_available, false, id);
  }
});

test('release review: a refund of the credit-paid part goes back to the traveler whose credit paid', () => {
  const app = fixture();
  const t = app.book({ slices: [['PA216-2027-02-23']], travelers: ['trv-1', 'trv-4'], credits: ['tc-1'] });
  app.ev('paleair.flight.canceled', '2027-02-17T09:00:00-07:00', { flight_id: 'op-PA216-2027-02-23' });
  app.advance('2027-02-18T10:00:00-07:00');
  const { r } = cancel(app, t.trip_id);
  const issued = r.credits_issued.map((id) => credit(app, id));
  assert.deepEqual(issued.map((c) => [c.traveler_id, c.amount_cents]), [['trv-1', 19985]]);
  assert.equal(r.refund.amount_cents, t.paid_cents);
});

test('release review: a change fee is never refunded to the card', () => {
  const app = fixture({ edit: (s) => {
    s.fare_brands.find((b) => b.brand_id === 'standard').changes.fee_cents = 5000;
    s.credits.find((c) => c.credit_id === 'tc-1').amount_cents = 80000;
  } });
  const t = app.book({ slices: [['PA216-2027-02-16']], credits: ['tc-1'] });
  assert.equal(t.paid_cents, 0);
  const change = app.call('paleair.changes.preview', { trip_id: t.trip_id, slice_index: 0, listing_ids: ['PA216-2027-02-23'] }).preview;
  const changed = app.call('paleair.changes.confirm', { preview_id: change.preview_id });
  assert.equal(changed.charged_cents, 5000 + Math.max(0, change.per_traveler.fare_difference_cents));
  const cardFare = changed.charged_cents - 5000;
  app.ev('paleair.flight.canceled', '2027-02-19T09:00:00-07:00', { flight_id: 'op-PA216-2027-02-23' });
  const p = app.call('paleair.cancel.preview', { trip_id: t.trip_id }).preview;
  assert.equal(p.mode, 'refund');
  assert.equal(p.refund_cents, cardFare);
});

test('release review: no bag can be bought once PaleAir canceled the only flight', () => {
  const app = fixture();
  app.ev('paleair.flight.canceled', '2027-02-17T09:00:00-07:00', { flight_id: 'op-PA301-2027-02-22' });
  app.rejects('flight_canceled', () => app.call('paleair.bags.set', { trip_id: TRIPS.cvl, traveler_id: 'trv-4', checked_bags: 1 }));
});

test('release review: credit issued after its traveler was removed stays usable', () => {
  const app = fixture();
  const t = app.book({ slices: [['PA216-2027-02-23']], travelers: ['trv-4'] });
  app.call('paleair.travelers.remove', { traveler_id: 'trv-4' });
  app.advance('2027-02-17T00:00:00Z');
  const { r } = cancel(app, t.trip_id);
  assert.equal(r.credits_issued.length, 1);
  assert.equal(credit(app, r.credits_issued[0]).traveler_id, null);
  app.call('paleair.bookings.preview', { slices: [{ listing_ids: ['PA218-2027-02-23'] }], fare_brand: 'standard', traveler_ids: ['trv-1'], payment_label_id: 'pl-visa-4417', credit_ids: r.credits_issued });
});

test('release review: an earlier new-time offer cannot keep a flight canceled since', () => {
  const app = fixture();
  app.ev('paleair.schedule.changed', '2027-02-19T08:00:00-07:00', {
    flight_id: 'op-PA218-2027-02-22', new_departure: '2027-02-22T19:40:00-07:00', new_arrival: '2027-02-22T21:25:00-08:00',
    offer: { offer_id: 'of-old', alternatives: [ALTERNATIVE], expires_at: '2027-02-21T08:00:00-07:00' },
  });
  app.ev('paleair.flight.canceled', '2027-02-19T08:00:00-07:00', { flight_id: 'op-PA218-2027-02-22' });
  app.rejects('flight_canceled', () => app.call('paleair.offers.accept', { offer_id: offerId('of-old', TRIPS.pnr) }));
});

test('release review: loaded trips must match their routes and the money paid for them', () => {
  const trip = (s) => s.trips.find((t) => t.trip_id === TRIPS.pnr);
  assert.throws(() => fixture({ edit: (s) => { trip(s).segments[0].origin = 'ZZZ'; } }), /unknown airport/);
  assert.throws(() => fixture({ edit: (s) => { trip(s).segments[0].destination = trip(s).segments[0].origin; } }), /does not fly the route/);
  assert.throws(() => fixture({ edit: (s) => { trip(s).segments[0].fare.base_cents += 10000; } }), /cents were paid/);
});

test('release review: seat numbers with a leading zero do not name a second seat', () => {
  const app = fixture();
  const segment = seg(app.trip(TRIPS.pnr));
  app.rejects('invalid_arguments', () => app.call('paleair.seats.select', { trip_id: TRIPS.pnr, segment_id: segment, assignments: [{ traveler_id: 'trv-1', seat: '01A' }] }));
});

test('release review r2: removing a traveler after spending their credit keeps it usable after 24h cancel or hold end', () => {
  // Path A: 24-hour free cancellation restores tc-1 for any remaining traveler.
  const a = fixture();
  const tA = a.book({ slices: [['PA216-2027-02-23']], travelers: ['trv-1'], credits: ['tc-1'] });
  assert.equal(a.call('paleair.travelers.remove', { traveler_id: 'trv-1' }).removed, true);
  cancel(a, tA.trip_id);
  const cA = credit(a, 'tc-1');
  assert.equal(cA.status, 'usable');
  assert.equal(cA.remaining_cents, 19985);
  assert.equal(cA.traveler_id, null);
  const pA = a.call('paleair.bookings.preview', { slices: [{ listing_ids: ['PA218-2027-02-23'] }], fare_brand: 'standard', traveler_ids: ['trv-2'], payment_label_id: 'pl-visa-4417', credit_ids: ['tc-1'] }).preview;
  assert.deepEqual(pA.credit_applied, [{ credit_id: 'tc-1', amount_cents: 19985 }]);

  // Path B1: hold expiry restores tc-2 with no write on the expired hold, and another traveler can book with it.
  const b1 = fixture();
  b1.book({ slices: [['PA218-2027-02-22']], travelers: ['trv-2'], label: 'pl-amex-1009', credits: ['tc-2'] });
  assert.equal(b1.call('paleair.travelers.remove', { traveler_id: 'trv-2' }).removed, true);
  b1.advance('2027-02-16T09:00:00-07:00');
  assert.equal(credit(b1, 'tc-2').status, 'usable');
  assert.equal(credit(b1, 'tc-2').traveler_id, null);
  const booked = b1.book({ slices: [['PA216-2027-02-23']], travelers: ['trv-1'], credits: ['tc-2'] });
  assert.deepEqual(booked.travel_credit_used, [{ credit_id: 'tc-2', amount_cents: 23425 }]);

  // Path B2: user-canceled hold restores tc-2 for remaining travelers.
  const b2 = fixture();
  const h2 = b2.book({ slices: [['PA218-2027-02-22']], travelers: ['trv-2'], label: 'pl-amex-1009', credits: ['tc-2'] });
  b2.call('paleair.travelers.remove', { traveler_id: 'trv-2' });
  cancel(b2, h2.trip_id);
  assert.equal(credit(b2, 'tc-2').traveler_id, null);
  b2.call('paleair.bookings.preview', { slices: [{ listing_ids: ['PA216-2027-02-23'] }], fare_brand: 'standard', traveler_ids: ['trv-1'], payment_label_id: 'pl-visa-4417', credit_ids: ['tc-2'] });

  // Path B3: flight-canceled hold restores tc-2 for remaining travelers.
  const b3 = fixture();
  b3.book({ slices: [['PA218-2027-02-22']], travelers: ['trv-2'], label: 'pl-amex-1009', credits: ['tc-2'] });
  b3.call('paleair.travelers.remove', { traveler_id: 'trv-2' });
  b3.ev('paleair.flight.canceled', '2027-02-15T10:00:00-07:00', { flight_id: 'op-PA218-2027-02-22' });
  assert.equal(credit(b3, 'tc-2').traveler_id, null);
  b3.call('paleair.bookings.preview', { slices: [{ listing_ids: ['PA216-2027-02-23'] }], fare_brand: 'standard', traveler_ids: ['trv-1'], payment_label_id: 'pl-visa-4417', credit_ids: ['tc-2'] });
});

test('release review r2: seed validation rejects unknown carriers/brands, held-trip fare inflation or null booking, inverted flight_state and dangling offer_index', () => {
  const trip = (s) => s.trips.find((t) => t.trip_id === TRIPS.pnr);
  assert.throws(() => fixture({ edit: (s) => { trip(s).segments[0].operating_carrier = 'XX'; } }), /unknown carrier/);
  assert.throws(() => fixture({ edit: (s) => { trip(s).segments[0].marketing_carrier = 'XX'; } }), /unknown carrier/);
  assert.throws(() => fixture({ edit: (s) => { trip(s).segments[0].fare_brand = 'ghost'; } }), /unknown fare brand/);
  assert.throws(() => fixture({ edit: (s) => { s.flight_state['op-PA218-2027-02-22'] = { departs_at: '2027-02-22T20:00:00-07:00', arrives_at: '2027-02-22T18:00:00-07:00', status: 'delayed' }; } }), /arrives before it departs/);
  assert.throws(() => fixture({ edit: (s) => { s.flight_state['op-PA218-2027-02-22'] = { departs_at: '2027-02-22T23:00:00-07:00', status: 'delayed' }; } }), /arrives before it departs/);
  assert.throws(() => fixture({ edit: (s) => { s.flight_state['op-PA218-2027-02-22'] = { seats_sold: { ghost: 1 } }; } }), /unknown fare brand/);
  assert.throws(() => fixture({ edit: (s) => { s.credits[0].traveler_id = 'trv-99'; } }), /unknown traveler/);
  assert.throws(() => fixture({ edit: (s) => {
    s.offer_index.push({ offer_id: 'of-bad', op_flight_id: 'op-PA218-2027-02-22', expires_at: '2027-02-21T09:00:00-07:00', issued_at: '2027-02-15T09:00:00-07:00', event_id: 'ev-1', reached: ['of-bad/MISSING'] });
  } }), /unknown offer/);

  // Build a valid held trip snapshot, then corrupt its segment fare or clear its booking quote.
  const base = fixture();
  const held = base.book({ slices: [['PA216-2027-02-23']], brand: 'flex', travelers: ['trv-1'], label: 'pl-mc-2210' });
  const rawHeld = structuredClone(base.raw);
  assert.throws(() => fixture({ edit: (s) => {
    Object.assign(s, structuredClone(rawHeld));
    s.trips.find((t) => t.trip_id === held.trip_id).segments[0].fare.base_cents += 100000;
  } }), /cents were paid/);
  assert.throws(() => fixture({ edit: (s) => {
    Object.assign(s, structuredClone(rawHeld));
    s.trips.find((t) => t.trip_id === held.trip_id).booking = null;
  } }), /valid booking quote/);
});

test('release review r2: ended holds report no travel_credit_used (user-canceled, flight-canceled, expired)', () => {
  // User-canceled hold
  const a = fixture();
  const ha = a.book({ slices: [['PA218-2027-02-22']], travelers: ['trv-2'], label: 'pl-amex-1009', credits: ['tc-2'] });
  assert.deepEqual(a.trip(ha.trip_id).travel_credit_used, [{ credit_id: 'tc-2', amount_cents: 23425 }]);
  cancel(a, ha.trip_id);
  assert.deepEqual(a.trip(ha.trip_id).travel_credit_used, []);
  assert.equal(credit(a, 'tc-2').remaining_cents, 23425);

  // Flight-canceled hold
  const b = fixture();
  const hb = b.book({ slices: [['PA218-2027-02-22']], travelers: ['trv-2'], label: 'pl-amex-1009', credits: ['tc-2'] });
  b.ev('paleair.flight.canceled', '2027-02-15T10:00:00-07:00', { flight_id: 'op-PA218-2027-02-22' });
  assert.deepEqual(b.trip(hb.trip_id).travel_credit_used, []);
  assert.equal(credit(b, 'tc-2').remaining_cents, 23425);

  // Expired hold
  const c = fixture();
  const hc = c.book({ slices: [['PA218-2027-02-22']], travelers: ['trv-2'], label: 'pl-amex-1009', credits: ['tc-2'] });
  c.advance('2027-02-16T09:00:00-07:00');
  assert.deepEqual(c.trip(hc.trip_id).travel_credit_used, []);
  assert.equal(credit(c, 'tc-2').remaining_cents, 23425);
});

test('release review r2: confirming a duplicate change preview after the first committed returns preview_stale', () => {
  const app = fixture();
  const p1 = app.call('paleair.changes.preview', { trip_id: TRIPS.cvl, slice_index: 0, listing_ids: ['PA305-2027-02-22'] }).preview;
  const p2 = app.call('paleair.changes.preview', { trip_id: TRIPS.cvl, slice_index: 0, listing_ids: ['PA305-2027-02-22'] }).preview;
  app.call('paleair.changes.confirm', { preview_id: p1.preview_id });
  app.rejects('preview_stale', () => app.call('paleair.changes.confirm', { preview_id: p2.preview_id }));
});

test('release review r2: duplicate traveler_id is rejected in seats.select and checkin.complete', () => {
  const app = fixture();
  const segment = seg(app.trip(TRIPS.pnr));
  app.rejects('invalid_arguments', () => app.call('paleair.seats.select', {
    trip_id: TRIPS.pnr, segment_id: segment,
    assignments: [{ traveler_id: 'trv-1', seat: '1A' }, { traveler_id: 'trv-1', seat: '1D' }],
  }));
  // Distinct travelers can still select/swap seats normally.
  const swapped = app.call('paleair.seats.select', {
    trip_id: TRIPS.pnr, segment_id: segment,
    assignments: [{ traveler_id: 'trv-1', seat: '2A' }, { traveler_id: 'trv-2', seat: '2B' }],
  });
  assert.equal(swapped.assignments.length, 2);
  app.advance('2027-02-21T17:00:00-07:00');
  app.rejects('invalid_arguments', () => app.call('paleair.checkin.complete', {
    trip_id: TRIPS.pnr, slice_index: 0, traveler_ids: ['trv-1', 'trv-1'],
  }));
});
