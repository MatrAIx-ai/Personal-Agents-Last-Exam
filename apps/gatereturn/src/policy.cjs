'use strict';

const reference = require('../fixtures/reference/public-sources.json');

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const DESK_OFFSET = -8 * HOUR;
const PREVIEW_TTL = 10 * 60 * 1000;

// FICTIONAL POLICY. GateReturn defines its own desks, holds, hours, cutoffs and fees (approved plan, line 8).
// The public values they are compared with are recorded in fixtures/reference/public-sources.json and
// in the README policy table: SEA holds items at least 30 days, opens 8 a.m.-6 p.m. daily, ships by FedEx
// and lets someone else collect; Delta searches about 30 days. The short holds below are deliberate so a
// scenario can reach expiry within days.
const categories = Object.freeze({
  headphones: {label: 'Headphones', reference_category: 'Electronics', hold_days: 8, proof_fields: ['serial_number', 'purchase_reference']},
  umbrella: {label: 'Umbrella', reference_category: 'Everyday Items', hold_days: 5, proof_fields: ['distinctive_marking', 'purchase_reference']},
  backpack: {label: 'Backpack', reference_category: 'Bag', hold_days: 10, proof_fields: ['distinctive_marking', 'contents_reference']}
});

const desks = Object.freeze({
  terminal: {name: 'Terminal Lost Property', location_kind: 'terminal', opens: 8, closes: 17, dispatch: 14, fee_cents: 1295,
    office: 'Baggage claim level, across from carousel 6', phone: '(206) 555-0142', fictional: true},
  airline: {name: 'Airline Cabin Property', location_kind: 'onboard', opens: 8, closes: 18, dispatch: 15, fee_cents: 1595,
    office: 'Ticketing level, airline service center, counter 14', phone: '(206) 555-0177', fictional: true}
});

// REAL TAXONOMY. The "Where Lost" values of the public SEA report form (collected 2026-12-02).
// "Dropbox" and "POSPD" record where a found item was handed in, not where a traveler lost it, so they are not offered.
const ONBOARD_PLACE = 'On Board the Aircraft';
const NOT_LOSS_PLACES = new Set(['Dropbox', 'POSPD']);
const places = Object.freeze(reference.taxonomy.loss_places.values.filter(value => !NOT_LOSS_PLACES.has(value))
  .map(value => Object.freeze({value, kind: value === ONBOARD_PLACE ? 'onboard' : 'terminal', desk_id: value === ONBOARD_PLACE ? 'airline' : 'terminal'})));

// The public form's item categories. GateReturn v1 handles one item type in each of three of them.
const referenceCategories = Object.freeze(reference.taxonomy.item_categories.values.map(value => {
  const entry = Object.entries(categories).find(([, row]) => row.reference_category === value);
  return entry ? {reference_category: value, supported: true, id: entry[0], label: entry[1].label,
    hold_days: entry[1].hold_days, proof_fields: entry[1].proof_fields} : {reference_category: value, supported: false};
}));

function fail(code, message) {
  throw Object.assign(new Error(message), {code});
}

function deskFor(location) {
  return location.kind === 'terminal' ? 'terminal' : 'airline';
}

function allowedWindow({start, end}) {
  return Date.parse(start) < Date.parse(end);
}

function within(at, {start, end}) {
  const time = Date.parse(at);
  return time >= Date.parse(start) && time < Date.parse(end);
}

function sameWindow(first, second) {
  return Date.parse(first.start) === Date.parse(second.start) && Date.parse(first.end) === Date.parse(second.end);
}

function deskDay(time) {
  return Math.floor((time + DESK_OFFSET) / DAY) * DAY - DESK_OFFSET;
}

function pickupWindows(desk, now, hold) {
  const current = Date.parse(now);
  const day = deskDay(current);
  return Array.from({length: 3}, (_, index) => {
    const midnight = day + index * DAY;
    return [Math.max(midnight + desk.opens * HOUR, current), Math.min(midnight + desk.closes * HOUR, Date.parse(hold))];
  }).filter(([start, end]) => start < end).map(([start, end]) => ({start: new Date(start).toISOString(), end: new Date(end).toISOString()}));
}

function isPickupWindow(desk, window, now, hold) {
  const start = Date.parse(window.start);
  const end = Date.parse(window.end);
  const midnight = deskDay(start);
  return start >= Date.parse(now) && start < end && end <= Date.parse(hold) &&
    start >= midnight + desk.opens * HOUR && end <= midnight + desk.closes * HOUR;
}

function shippingQuote(desk, address, now) {
  const current = Date.parse(now);
  const cutoff = deskDay(current) + desk.dispatch * HOUR;
  const departure = current <= cutoff ? cutoff : cutoff + DAY;
  return {
    fee_cents: desk.fee_cents,
    dispatch_by: new Date(departure).toISOString(),
    arrival_at: new Date(departure + address.transit_hours * HOUR).toISOString()
  };
}

function shippingIssue(address, quote, now, hold) {
  if (address.country !== 'US') return 'domestic_shipping_only';
  if (Date.parse(now) < Date.parse(address.valid_from) || Date.parse(now) >= Date.parse(address.expires_at)) return 'address_inactive';
  if (Date.parse(quote.arrival_at) >= Date.parse(address.expires_at)) return 'address_expires_before_arrival';
  if (Date.parse(quote.dispatch_by) >= Date.parse(hold)) return 'dispatch_after_hold';
  return null;
}

const normalizeProof = (value) => value?.trim().toLowerCase();

function proofDecision(category, proof, candidates) {
  const fields = categories[category].proof_fields;
  const plausible = candidates.filter(({evidence}) => fields.every(field =>
    !normalizeProof(proof[field]) || normalizeProof(proof[field]) === normalizeProof(evidence[field])));
  if (plausible.length === 0) return {status: 'declined', reason: 'no_matching_evidence'};
  if (plausible.length > 1 || fields.some(field => !normalizeProof(proof[field]))) {
    return {status: 'more_evidence', reason: 'additional_proof_needed'};
  }
  const [{item}] = plausible;
  return {status: 'matched', item};
}

function localDate(at) {
  return new Date(Date.parse(at) + DESK_OFFSET).toISOString().slice(0, 10);
}

function candidateSummary(item) {
  const {category, color, desk_id, found_at, area} = item;
  // Do not disclose the loss-property record ID or clerk evidence in a candidate.
  return {category, color, desk_id, found_date: localDate(found_at), area};
}

module.exports = {
  DAY, HOUR, DESK_OFFSET, PREVIEW_TTL, categories, desks, places, referenceCategories, reference, fail, deskFor,
  allowedWindow, within, sameWindow, deskDay, localDate, pickupWindows, isPickupWindow, shippingQuote, shippingIssue,
  proofDecision, candidateSummary
};
