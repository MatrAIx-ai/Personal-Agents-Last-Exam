'use strict';

const reference = require('../fixtures/reference/public-sources.json');
// REAL DESK PAGES. Every distinct copy of the SEA Airport Lost and Found page saved in 2025-2026 (Internet Archive)
// plus the copy collected 2026-12-02: office, hours, closed holidays, phone, minimum hold and drop boxes by date.
// A seed may carry its own copy in data.desk_editions; the functions below take that list when given.
const deskPages = require('../fixtures/reference/desk-pages.json');
const DESK_EDITIONS = Object.freeze(deskPages.editions);
const LATEST = DESK_EDITIONS.at(-1);

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const DESK_OFFSET = -8 * HOUR;
const PREVIEW_TTL = 10 * 60 * 1000;

// Holds follow the SEA page: items are held for a minimum of 30 days (every 2025-2026 edition says so). Every item,
// in a seed or received by an event, is held at least that long from intake; an event may name a later deadline, never
// an earlier one, so what the pages promise ("held for at least 30 days") holds for every item.
const categories = Object.freeze({
  headphones: {label: 'Headphones', reference_category: 'Electronics', hold_days: LATEST.hold_min_days, proof_fields: ['serial_number', 'purchase_reference']},
  umbrella: {label: 'Umbrella', reference_category: 'Everyday Items', hold_days: LATEST.hold_min_days, proof_fields: ['distinctive_marking', 'purchase_reference']},
  backpack: {label: 'Backpack', reference_category: 'Bag', hold_days: LATEST.hold_min_days, proof_fields: ['distinctive_marking', 'contents_reference']}
});

// The terminal desk is SEA's Airport Lost and Found: name, office, phone, hours and closed holidays come from the
// published page (the values are the same in every 2025-2026 edition). The page publishes no shipping cutoff or fee
// (it ships by FedEx through its online system), so dispatch and fee_cents are GateReturn's own values.
// The airline desk stands for the airlines' own lost-and-found services for items left on board. No public page gives
// a counter, phone or hours for it at SEA, so those three values are GateReturn's own (published: false).
const office = text => text.replace(/^On the /, '').replace(/ Level across/, ' level, across');
const desks = Object.freeze({
  terminal: Object.freeze({id: 'terminal', name: 'Airport Lost and Found', location_kind: 'terminal', opens: LATEST.opens, closes: LATEST.closes,
    dispatch: 14, fee_cents: 1295, office: office(LATEST.office), phone: LATEST.phone, published: true}),
  airline: Object.freeze({id: 'airline', name: 'Airline Cabin Property', location_kind: 'onboard', opens: 8, closes: 18, dispatch: 15, fee_cents: 1595,
    office: 'Ticketing level, airline service center, counter 14', phone: '(206) 555-0177', published: false})
});

// US holidays the page may list as closed days, on their calendar dates.
const HOLIDAY_NAMES = {new_year: "New Year's Day", mlk: 'Martin Luther King Jr. Day', presidents: "Presidents' Day", memorial: 'Memorial Day',
  juneteenth: 'Juneteenth', independence: 'Independence Day', labor: 'Labor Day', veterans: 'Veterans Day', thanksgiving: 'Thanksgiving',
  christmas_eve: 'Christmas Eve', christmas: 'Christmas Day'};
function holidays(year) {
  const pad = number => String(number).padStart(2, '0');
  const nth = (month, weekday, n) => { const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); return 1 + (weekday - first + 7) % 7 + 7 * (n - 1); };
  const last = (month, weekday) => { const end = new Date(Date.UTC(year, month, 0)); return end.getUTCDate() - (end.getUTCDay() - weekday + 7) % 7; };
  const date = (month, day) => year + '-' + pad(month) + '-' + pad(day);
  return {new_year: date(1, 1), mlk: date(1, nth(1, 1, 3)), presidents: date(2, nth(2, 1, 3)), memorial: date(5, last(5, 1)), juneteenth: date(6, 19),
    independence: date(7, 4), labor: date(9, nth(9, 1, 1)), veterans: date(11, 11), thanksgiving: date(11, nth(11, 4, 4)), christmas_eve: date(12, 24), christmas: date(12, 25)};
}
// The edition of the desk page in force on a desk-local date: the latest one published on or before it (the earliest
// one before the first capture).
function editionOn(date, editions = DESK_EDITIONS) {
  const list = editions?.length ? editions : DESK_EDITIONS;
  return list.filter(row => row.effective_from <= date).at(-1) || list[0];
}
// The holiday that closes the desk on a desk-local date, or null.
function closure(desk, date, editions) {
  if (!desk.published) return null;
  const edition = editionOn(date, editions);
  const days = holidays(Number(date.slice(0, 4)));
  const id = edition.closed_holidays.find(key => days[key] === date);
  return id ? {date, holiday: id, name: HOLIDAY_NAMES[id], edition: edition.id} : null;
}
function closuresBetween(desk, from, through, editions) {
  const out = [];
  for (let year = Number(from.slice(0, 4)); year <= Number(through.slice(0, 4)); year++) {
    for (const date of Object.values(holidays(year)).sort()) {
      if (date >= from && date <= through) { const row = closure(desk, date, editions); if (row) out.push(row); }
    }
  }
  return out;
}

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

// A place a traveler names (reports) or a desk records (items) is one of the places desks.list returns, with that
// place's own kind: "On Board the Aircraft" is the only onboard place. The place decides the desk.
const placeOf = location => places.find(row => row.value === location?.area && row.kind === location?.kind) || null;
function checkLocation(location) {
  const place = placeOf(location);
  if (place) return place;
  const area = String(location?.area ?? '');
  const listed = places.find(row => row.value === area) || places.find(row => row.value.toLowerCase() === area.trim().toLowerCase());
  if (!listed) fail('invalid_location', '"' + area + '" is not a place GateReturn serves. Give location.area as one of the places desks.list returns.');
  if (listed.value !== area) fail('invalid_location', 'Write the place exactly as desks.list lists it: "' + listed.value + '", not "' + area + '".');
  fail('invalid_location', '"' + listed.value + '" is ' + (listed.kind === 'onboard' ? 'on board the aircraft' : 'in the terminal') +
    ': give location.kind "' + listed.kind + '" with it.');
}

// A shipment is named by the carrier's tracking number, as carriers print it: FedEx 12, 15 or 20-22 digits, UPS "1Z"
// and 16 letters or digits, or a postal "AB123456789US". Record IDs are never a tracking number.
const TRACKING = /^(?:\d{12}|\d{15}|\d{20,22}|1Z[0-9A-Z]{16}|[A-Z]{2}\d{9}[A-Z]{2})$/;
const trackingNumber = value => typeof value === 'string' && TRACKING.test(value);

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

const closedDay = (desk, midnight, editions) => Boolean(closure(desk, new Date(midnight - DESK_OFFSET).toISOString().slice(0, 10), editions));

// Pickup windows on the next three days the desk is open (looking up to a week ahead), within hours and the hold.
function pickupWindows(desk, now, hold, editions) {
  const current = Date.parse(now);
  const day = deskDay(current);
  return Array.from({length: 7}, (_, index) => day + index * DAY).filter(midnight => !closedDay(desk, midnight, editions)).slice(0, 3)
    .map(midnight => [Math.max(midnight + desk.opens * HOUR, current), Math.min(midnight + desk.closes * HOUR, Date.parse(hold))])
    .filter(([start, end]) => start < end).map(([start, end]) => ({start: new Date(start).toISOString(), end: new Date(end).toISOString()}));
}

function isPickupWindow(desk, window, now, hold, editions) {
  const start = Date.parse(window.start);
  const end = Date.parse(window.end);
  const midnight = deskDay(start);
  return start >= Date.parse(now) && start < end && end <= Date.parse(hold) && !closedDay(desk, midnight, editions) &&
    start >= midnight + desk.opens * HOUR && end <= midnight + desk.closes * HOUR;
}

// Items leave at the dispatch cutoff of the first day the desk is open, today if the cutoff has not passed.
function shippingQuote(desk, address, now, editions) {
  const current = Date.parse(now);
  let cutoff = deskDay(current) + desk.dispatch * HOUR;
  if (current > cutoff) cutoff += DAY;
  while (closedDay(desk, cutoff - desk.dispatch * HOUR, editions)) cutoff += DAY;
  const departure = cutoff;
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
  DAY, HOUR, DESK_OFFSET, PREVIEW_TTL, categories, desks, places, referenceCategories, reference, fail, deskFor, placeOf, checkLocation, trackingNumber,
  DESK_EDITIONS, HOLIDAY_NAMES, holidays, editionOn, closure, closuresBetween,
  allowedWindow, within, sameWindow, deskDay, localDate, pickupWindows, isPickupWindow, shippingQuote, shippingIssue,
  proofDecision, candidateSummary
};
