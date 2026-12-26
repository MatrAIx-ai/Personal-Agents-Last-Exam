'use strict';
// Read-only App catalog shipped with the package (App state). Tasks cannot change it; the one
// task-adjustable policy value (the automatic-shift line) lives in the seed's settings.
const CATALOG_VERSION = 'curbline-catalog-2';
// Real New York fares (data/fares.json, built by scripts/real/build_nyc.py): one rate card per quarter, fitted to
// the base fares of that quarter's Uber trips in the TLC High Volume FHV trip records, and the surcharges and
// taxes those trips were charged, with the dates they changed.
const FARES = require('../data/fares.json');
const RATE_CARDS = FARES.rate_cards.map(c => ({fare_version: c.fare_version, from: c.from + 'T00:00:00-05:00', options: c.options}));
const FARE_VERSION = RATE_CARDS[RATE_CARDS.length - 1].fare_version;
const SURCHARGES = FARES.surcharges;

// Ride options: seats, bags, child-seat support. Rates are in the rate cards; OPTIONS carries the current card.
const OPTIONS = Object.fromEntries(Object.entries({
  standard: {seats: 4, bags: 3, child_seats: true, wheelchair: false},
  xl: {seats: 6, bags: 5, child_seats: true, wheelchair: false},
  comfort: {seats: 4, bags: 3, child_seats: true, wheelchair: false},
  wheelchair_accessible: {seats: 3, bags: 2, child_seats: false, wheelchair: true}
}).map(([k, o]) => [k, {...o, ...RATE_CARDS[RATE_CARDS.length - 1].options[k]}]));
const OPTION_ORDER = ['standard', 'comfort', 'xl', 'wheelchair_accessible'];
const OPTION_NAMES = {standard: 'Standard', comfort: 'Comfort', xl: 'XL', wheelchair_accessible: 'Wheelchair accessible'};

// Curbline's own fees (not public charges): cancellation, no-show and waiting.
const FEES = {cancellation_cents: 1000, no_show_cents: 1000, wait_per_min_cents: 50};

// The rate card in force at an instant (the first card also covers anything earlier).
// A seed may carry its own fare tables (data.rate_cards, data.surcharges); otherwise the catalog's are used.
const rateCard = (instant, cards = RATE_CARDS) => {
  let card = cards[0];
  for (const c of cards) if (instant >= Date.parse(c.from)) card = c;
  return card;
};
// The surcharges in force on a New York local date (YYYY-MM-DD), by kind.
const surchargesOn = (date, list = SURCHARGES) => {
  const live = list.filter(x => x.from <= date && (!x.to || date <= x.to));
  const pick = label => live.find(x => x.label === label) || null;
  return {congestion: pick('NY State congestion surcharge'), cbd: pick('Congestion relief zone toll'), airport: pick('Airport fee'),
    bcf: pick('Black Car Fund'), tax: pick('Sales tax')};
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

module.exports = {CATALOG_VERSION, FARE_VERSION, RATE_CARDS, SURCHARGES, rateCard, surchargesOn, OPTIONS, OPTION_ORDER, OPTION_NAMES, FEES, POLICY, BANDS, BAND_NAMES, ACTIVE, FINAL, STATUSES,
  ATTENTION_REASONS, FLIGHT_STATUSES, SUPPORT_REASONS, SHARE_SCOPES, PROFILES, NOTIFICATION_KINDS, NOTIFICATION_STATUSES, PLACE_KINDS};
