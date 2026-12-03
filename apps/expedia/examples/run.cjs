'use strict';
// Runnable walkthrough on the minimal fixture: read the catalog, search
// the real Dec 9, 2026 snapshot, book Washington Plaza by simulated
// card, preview the cancellation, then cancel and show that the applied
// refund equals the preview and the OneKeyCash balance reconciles.
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');
const f = fixture();
const money = c => '$' + (c / 100).toFixed(2);

const catalog = f.call('expedia.catalog.get', {});
console.log(`Catalog: ${catalog.properties.length} Washington DC anchor properties, snapshot ${catalog.snapshot.check_in_dates} check-in dates (${catalog.snapshot.check_in_first} to ${catalog.snapshot.check_in_last}), ${catalog.snapshot.room_offers} real room offers, ${catalog.snapshot.rate_variants} rate variants; Vrbo reference: ${catalog.vacation_rentals.listings_shown} rentals, Host fee folds in cleaning (no cleaning-fee line)`);

const { results, daily_list } = f.call('expedia.hotels.search', { check_in: '2026-12-09', check_out: '2026-12-10', rooms: 1, adults: 2, children: 0 });
assert.equal(results.length, 5);
assert.equal(daily_list.length, 20);
const wp = results.find(r => r.property_id === 'washington-plaza');
const rate = wp.rooms.find(r => r.room_name === 'Superior 1 Queen').rates.find(r => r.policy === 'free');
console.log(`Search DC 2026-12-09: ${results.length} anchor properties bookable, top-20 list has ${daily_list.length} entries; Washington Plaza Superior 1 Queen ${money(rate.nightly_cents)} / ${money(rate.total_cents)} total, free cancellation before ${rate.free_cancel_before}`);

const booking = f.call('expedia.bookings.create', {
  property_id: 'washington-plaza', room_name: 'Superior 1 Queen', policy: 'free',
  check_in: '2026-12-09', check_out: '2026-12-10', rooms: 1, adults: 2, children: 0,
  guest: { first_name: 'Casey', last_name: 'Rivera', email: 'casey@example.com', phone: '' },
  card_number: '4242 4242 4242 4242', card_expiry: '12/28', card_cvv: '123', card_name: 'Casey Rivera',
}).booking;
assert.equal(booking.total_cents, 18400);
console.log(`Booked itinerary ${booking.itinerary_number}: ${money(booking.total_cents)} on card, earned ${money(booking.onekey_earned_cents)} OneKeyCash`);

const preview = f.call('expedia.bookings.cancel_preview', { booking_id: booking.id }).preview;
console.log(`Cancel preview for ${booking.itinerary_number}: refund ${money(preview.refund_cents)}, OneKeyCash clawback ${money(preview.onekey_clawback_cents)} (${preview.headline})`);

const { preview: applied } = f.call('expedia.bookings.cancel', { booking_id: booking.id });
assert.deepEqual(applied, preview);
console.log('Cancelled: applied refund equals the preview (true)');

const account = f.call('expedia.account.get', {});
console.log(`OneKeyCash account: balance ${money(account.onekey_balance_cents)}, ${account.ledger.length} ledger entries`);
