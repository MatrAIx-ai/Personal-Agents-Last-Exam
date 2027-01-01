'use strict';
// Walkthrough on the seed the App starts with (fixtures/evaluation/chi-renewing.json): the landlord
// cancels this renter's next tour, and the renter books the other time the building still has open.
// Prints what changed. Uses the App-only test harness, so it needs nothing but this package.
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');
const event = require('./scenario.json');

const f = fixture({ seed: require('../fixtures/evaluation/chi-renewing.json'), clock: require('../fixtures/clock.json').initial_time, binding: require('../fixtures/binding.json') });
const tour = id => f.call('lintel.tours.list', {}).tours.find(t => t.id === id);
const before = tour(event.payload.tour_id);
assert.equal(before.status, 'confirmed');
assert.equal(f.event(event).status, 'committed');
const cancelled = tour(before.id);
assert.deepEqual([cancelled.status, cancelled.cancelled_by], ['cancelled', 'landlord']);
const cancellation = f.data.notifications.at(-1);

const slot = f.call('lintel.tours.slots', { id: before.listing_id }).slots[0];
const quote = f.call('lintel.tours.book.preview', { id: slot.id }).quote;
const booked = f.call('lintel.tours.book.confirm', { id: slot.id, quote });
assert.equal(booked.status, 'committed');
const after = f.data;

console.log(JSON.stringify({
  app: 'lintel',
  event: { operation: event.operation, tour: before.id, status_before: before.status, status_after: cancelled.status, notification: cancellation.text },
  tour: { quote, result: booked.tour, slot_status: after.slots.find(s => s.id === slot.id).status },
  notification: after.notifications.at(-1),
}, null, 2));
