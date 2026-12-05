'use strict';
// Read-only App catalog shipped with the package (App state). Tasks cannot change it; the one
// task-adjustable policy value (the automatic-shift line) lives in the seed's settings.
const CATALOG_VERSION = 'curbline-catalog-1';
const FARE_VERSION = 'curbline-fares-2026-1';

// Ride options: seats, bags, child-seat support and per-option rates (integer cents).
const OPTIONS = {
  standard: {seats: 4, bags: 3, child_seats: true, wheelchair: false, base_cents: 300, per_km_cents: 110, per_min_cents: 35},
  xl: {seats: 6, bags: 5, child_seats: true, wheelchair: false, base_cents: 500, per_km_cents: 170, per_min_cents: 50},
  comfort: {seats: 4, bags: 3, child_seats: true, wheelchair: false, base_cents: 450, per_km_cents: 150, per_min_cents: 45},
  wheelchair_accessible: {seats: 3, bags: 2, child_seats: false, wheelchair: true, base_cents: 300, per_km_cents: 110, per_min_cents: 35}
};
const OPTION_ORDER = ['standard', 'comfort', 'xl', 'wheelchair_accessible'];

const FEES = {booking_cents: 250, airport_cents: 500, cancellation_cents: 1000, no_show_cents: 1000, wait_per_min_cents: 50};

// Dated rate cards. A quote uses the card in force at the quote time; the last card is the current one
// (OPTIONS and FEES above). Policy fees (cancellation, no-show, wait) did not change between cards.
const rates = (standard, comfort, xl) => ({standard, comfort, xl, wheelchair_accessible: standard});
const RATE_CARDS = [
  {fare_version: 'curbline-fares-2025-1', from: '2025-01-01T00:00:00-05:00', booking_cents: 200, airport_cents: 450,
    options: rates({base_cents: 275, per_km_cents: 100, per_min_cents: 31}, {base_cents: 400, per_km_cents: 135, per_min_cents: 41},
      {base_cents: 450, per_km_cents: 155, per_min_cents: 45})},
  {fare_version: 'curbline-fares-2025-2', from: '2025-08-01T00:00:00-04:00', booking_cents: 225, airport_cents: 500,
    options: rates({base_cents: 290, per_km_cents: 105, per_min_cents: 33}, {base_cents: 425, per_km_cents: 142, per_min_cents: 43},
      {base_cents: 475, per_km_cents: 160, per_min_cents: 48})},
  {fare_version: FARE_VERSION, from: '2026-02-01T00:00:00-05:00', booking_cents: FEES.booking_cents, airport_cents: FEES.airport_cents,
    options: Object.fromEntries(Object.entries(OPTIONS).map(([k, o]) => [k, {base_cents: o.base_cents, per_km_cents: o.per_km_cents, per_min_cents: o.per_min_cents}]))}
];
const rateCard = instant => {
  let card = RATE_CARDS[0];
  for (const c of RATE_CARDS) if (instant >= Date.parse(c.from)) card = c;
  return card;
};

// Policy times in minutes unless named otherwise.
const POLICY = {
  quote_ttl_min: 10, change_token_ttl_min: 10,
  min_lead_min: 30, max_lead_days: 30,
  free_cancel_before_min: 60,
  free_wait_min: 5, airport_free_wait_after_landing_min: 60,
  tip_window_hours: 72, expense_window_days: 30,
  default_buffer_min: 20, max_buffer_min: 90,
  default_auto_shift_max_min: 360,
  overlap_margin_min: 15,
  max_tip_cents: 10000, max_child_seats: 2
};

// Local time bands used for travel times and supply. Night wraps midnight.
const BANDS = [
  {band: 'night', start: '22:00', end: '06:30'},
  {band: 'peak', start: '06:30', end: '09:30'},
  {band: 'offpeak', start: '09:30', end: '16:00'},
  {band: 'peak', start: '16:00', end: '19:00'},
  {band: 'offpeak', start: '19:00', end: '22:00'}
];
const BAND_NAMES = ['night', 'offpeak', 'peak'];

const ACTIVE = ['scheduled', 'driver_assigned', 'driver_arrived', 'on_trip', 'needs_attention'];
const FINAL = ['completed', 'cancelled', 'rider_no_show', 'lapsed'];
const STATUSES = [...ACTIVE, ...FINAL];
const ATTENTION_REASONS = ['large_shift', 'no_vehicle_after_shift', 'flight_cancelled', 'airport_changed', 'driver_cancelled'];
const FLIGHT_STATUSES = ['scheduled', 'on_time', 'delayed', 'early', 'cancelled', 'diverted', 'landed'];
const SUPPORT_REASONS = ['fare_review', 'wait_fee_review', 'lost_item', 'driver_no_show'];
const SHARE_SCOPES = ['status', 'status_and_eta'];
const PROFILES = ['personal', 'business'];

// Notification kinds, the short word used in their IDs, and who receives them.
const NOTIFICATION_KINDS = {
  booking_confirmed: {short: 'confirmed', role: 'booker'},
  booking_changed: {short: 'changed', role: 'booker'},
  needs_attention: {short: 'attention', role: 'booker'},
  booking_cancelled: {short: 'cancelled', role: 'booker'},
  driver_assigned: {short: 'assigned', role: 'booker_or_rider'},
  driver_arrived: {short: 'arrived', role: 'booker_or_rider'},
  receipt: {short: 'receipt', role: 'booker'},
  refund_settled: {short: 'refund', role: 'booker'},
  pickup_details: {short: 'pickup', role: 'rider'},
  share_started: {short: 'share', role: 'sharee'},
  share_update: {short: 'status', role: 'sharee'}
};
const NOTIFICATION_STATUSES = ['pending_delivery', 'no_recipient_channel', 'delivered', 'delivery_failed'];

const PLACE_KINDS = ['address', 'hotel', 'venue', 'airport_terminal'];

module.exports = {CATALOG_VERSION, FARE_VERSION, RATE_CARDS, rateCard, OPTIONS, OPTION_ORDER, FEES, POLICY, BANDS, BAND_NAMES, ACTIVE, FINAL, STATUSES,
  ATTENTION_REASONS, FLIGHT_STATUSES, SUPPORT_REASONS, SHARE_SCOPES, PROFILES, NOTIFICATION_KINDS, NOTIFICATION_STATUSES, PLACE_KINDS};
