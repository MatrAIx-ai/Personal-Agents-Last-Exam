'use strict';
// Use PaleAir's own scenario driver to book, pay and add the included bag.
// Publish from its immutable notification rows using its own Mail builder.
const fs = require('node:fs');
const path = require('node:path');
const [root, action] = process.argv.slice(2);
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const at = '2026-09-16T10:00:00+10:00';
function flight(number, date, departs, fare) {
  return {
    operating_carrier: 'PA', operating_number: number, listings: [number],
    origin: 'SYD', destination: 'PVG', aircraft: 'Airbus A350-900',
    date, departs, duration_minutes: 630, fares: { standard: fare }, seats: { standard: 18 },
  };
}

function booking() {
  const { createDriver } = require(path.join(root, 'scripts/driver.cjs'));
  const { binding } = input;
  const account = binding.accounts[0];
  const data = {
    account_id: account.account_id, owner_person_id: account.owner_person_id,
    settings: { email_notices: true },
    network: {
      carriers: [{ code: 'PA', name: 'PaleAir', country: 'Australia', home: true }],
      airports: [
        { code: 'SYD', name: 'Sydney Kingsford Smith', city: 'Sydney', country: 'Australia', timezone: 'Australia/Sydney' },
        { code: 'PVG', name: 'Shanghai Pudong', city: 'Shanghai', country: 'China', timezone: 'Asia/Shanghai' },
      ],
      aircraft: [{ model: 'Airbus A350-900', layout: 'ABC-DEF-HJK', rows: 32 }],
    },
    fare_brands: [{
      brand_id: 'standard', name: 'Standard', rank: 1,
      changes: { allowed: true, fee_cents: 12000 }, cancellation: { refund_to: 'none', fee_cents: 0 },
      seat_selection: 'included', late_change: null, round_trip_only: false,
      bags: { carry_on: true, checked_included: 1, checked_fee_cents: [7500, 11000], max_checked: 3 },
    }],
    policy: {
      currency: 'AUD', advance_pricing: [{ min_days: 0, percent: 100 }], tax_basis_points: 0,
      segment_fee_cents: 2000, free_cancel_hours: 24, checkin_open_hours: 24, checkin_close_minutes: 45,
      booking_cutoff_minutes: 60, min_connection_minutes: 45, max_connection_minutes: 360,
      credit_valid_days: 365, name_correction_max_chars: 2, seat_map_occupancy_percent: 40, services: [],
    },
    schedule: {
      start_date: '2026-10-16', days: 2, patterns: [],
      flights: [flight('PA812', '2026-10-16', '21:30', 60000),
                flight('PA816', '2026-10-16', '14:30', 66000),
                flight('PA816', '2026-10-17', '14:30', 66000)],
    },
    travelers: [{ traveler_id: 'trv-1', first_name: 'Yue', last_name: 'Lin', date_of_birth: '1991-04-16',
                  known_traveler_number: null, person_id: account.owner_person_id }],
    payment_labels: [{ label_id: 'pl-visa-4417', display: 'Visa ending 4417', bank: { mode: 'approve' } }],
    trips: [], credits: [], previews: [], offers: [], offer_index: [], notifications: [],
    flight_state: {}, event_log: [], counters: { traveler: 1 },
  };
  const app = createDriver({ binding, data, now: at });
  const { preview } = app.call('paleair.bookings.preview', {
    slices: [{ listing_ids: ['PA812-2026-10-16'] }], fare_brand: 'standard',
    traveler_ids: ['trv-1'], payment_label_id: 'pl-visa-4417',
  });
  const { trip } = app.call('paleair.bookings.confirm', { preview_id: preview.preview_id });
  app.call('paleair.bags.set', { trip_id: trip.trip_id, traveler_id: 'trv-1', checked_bags: 1 });
  // Keep a stable reference shared with the synthetic September email.
  const out = JSON.parse(JSON.stringify(app.data).replaceAll(trip.record_locator, 'SY6YUE'));
  out.notifications = [];
  out.previews = [];
  out.counters.preview = 0;
  out.counters.notification = 0;
  out.trips[0].booking.preview_id = null;
  const check = createDriver({ binding, data: out, now: at });
  return check.data;
}

function run() {
  if (action === 'book') return booking();
  if (action === 'mail') {
    const { notices } = require(path.join(root, 'plugin.cjs'));
    return notices.messages(input.data, { epoch: input.epoch, after: input.after });
  }
  throw new Error('Unknown action');
}
process.stdout.write(JSON.stringify(run()) + '\n');
