'use strict';
// Runnable walkthrough on the minimal fixture: read the catalog, search
// the real Dec 9, 2026 snapshot in both directions, book a round trip by
// simulated card, preview the cancellation, then cancel and show that
// the applied refund equals the preview and the wallet balances.
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');
const f = fixture();
const money = c => '$' + (c / 100).toFixed(2);

const catalog = f.call('delta.catalog.get', {});
console.log(`Catalog: ${catalog.airports.length} airports, ${catalog.fare_products.length} fare products, snapshot ${catalog.snapshot_flights} real flights; checked bag 1st ${money(catalog.baggage_fees.checked_bag_first_cents)}, 2nd ${money(catalog.baggage_fees.checked_bag_second_cents)}`);

const flights = f.call('delta.flights.search', { from_code: 'ATL', to_code: 'JFK', date: '2026-12-09', adults: 1, children: 0 }).flights;
assert.equal(flights.length, 13);
const dl2420 = flights.find(x => x.flight_number === 'DL 2420');
const main = dl2420.fares.find(x => x.product_id === 'main');
console.log(`Search ATL -> JFK 2026-12-09: ${flights.length} flights; DL 2420 departs ${dl2420.depart_local}, Main Cabin ${money(main.party_total_cents)} or ${main.miles_price.toLocaleString('en-US')} miles`);

const reverse = f.call('delta.flights.search', { from_code: 'JFK', to_code: 'ATL', date: '2026-12-09', adults: 1, children: 0 }).flights;
assert.equal(reverse.length, 15);
console.log(`Search JFK -> ATL 2026-12-09: ${reverse.length} flights (reverse direction sampled on 3 dates only)`);

const booking = f.call('delta.bookings.create', {
  trip_type: 'roundtrip',
  outbound: { from_code: 'ATL', to_code: 'JFK', date: '2026-12-09', flight_number: 'DL 2420', fare_product_id: 'main' },
  return_leg: { from_code: 'JFK', to_code: 'ATL', date: '2026-12-16', flight_number: 'DL 2286', fare_product_id: 'main' },
  adults: 1, children: 0,
  passengers: [{ pax_type: 'adult', first_name: 'Casey', last_name: 'Rivera', dob: '1990-04-12', gender: 'Female', skymiles_number: 'SM-2026-0001' }],
  contact_email: 'casey@example.com', contact_phone: '404-555-0100',
  payment_method: 'card', card_number: '4242 4242 4242 4242', card_expiry: '12/28', card_cvv: '123', card_name: 'Casey Rivera',
}).booking;
assert.equal(booking.total_cents, 37300);
console.log(`Booked round trip ${booking.code}: ${money(booking.total_cents)} on card, earned ${booking.miles_earned} miles`);

const preview = f.call('delta.bookings.cancel_preview', { booking_id: booking.id }).preview;
console.log(`Cancel preview for ${preview.code}: cash refund ${money(preview.cash_refund_cents)}, eCredit ${money(preview.ecredit_issued_cents)}, miles clawed back ${preview.miles_clawed_back}`);

const { preview: applied } = f.call('delta.bookings.cancel', { booking_id: booking.id });
assert.deepEqual(applied, preview);
console.log('Cancelled: applied refund equals the preview (true)');

const account = f.call('delta.account.get', {});
console.log(`SkyMiles account: ${account.miles_balance.toLocaleString('en-US')} miles, eCredit ${money(account.ecredit_cents)}`);
