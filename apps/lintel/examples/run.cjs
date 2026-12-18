'use strict';
// Walkthrough on fresh fixture data: one scenario event, then a tour booked end to end.
// Prints what changed. Uses the App-only test harness, so it needs nothing but this package.
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');

const f = fixture();
const before = f.data;
const posted = f.event(require('./scenario.json'));
assert.equal(posted.status, 'committed');
assert.equal(f.data.listings.length, before.listings.length + 1);

const found = f.call('lintel.listings.search', { max_rent: 1900, bedrooms: 2, pets: 'cats', move_in_by: '2027-08-01' });
const slot = f.call('lintel.tours.slots', { id: 'lst-0105' }).slots[0];
const quote = f.call('lintel.tours.book.preview', { id: slot.id }).quote;
const booked = f.call('lintel.tours.book.confirm', { id: slot.id, quote });
assert.equal(booked.status, 'committed');
const after = f.data;

console.log(JSON.stringify({
  app: 'lintel',
  event: { operation: 'lintel.listing.upsert', listings_before: before.listings.length, listings_after: after.listings.length },
  search: { criteria: 'rent up to 1,900, two bedrooms, cats, move-in by 1 August', found: found.items.map(l => l.id) },
  tour: { quote, result: booked.tour, slot_status: after.slots.find(s => s.id === slot.id).status },
  notification: after.notifications[after.notifications.length - 1],
}, null, 2));
