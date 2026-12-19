'use strict';
// Delta catalog for the PALE research environment.
// The ONLY bookable inventory is the real delta.com crawl snapshot in
// data/flights.json: ATL -> JFK for every date Dec 3, 2026 - Jan 3, 2027
// (389 flights, all real) plus the reverse JFK -> ATL sampled on three
// dates (Dec 9, 16, 23, 2026; 42 flights), crawled from delta.com on
// Dec 2-3, 2026. There is no simulated inventory and no generated fill:
// any other route, direction, or date returns no flights. The airport
// list (real US airport codes/names) only powers the search form; the
// fee table in data/fees.json is reference data crawled from delta.com's
// baggage/seat pages and is not sold by the v1 tools.
const FLIGHTS = require('./data/flights.json');
const AIRPORTS = require('./data/airports.json');
const FEES = require('./data/fees.json');
const AIRPORT_MAP = new Map(AIRPORTS.map(a => [a.code, a]));

// The three fare products the real delta.com search showed for ATL <-> JFK.
// (No Basic and no Delta One column appeared in the crawled fare grid; the
// Main Basic/Classic/Extra sub-fares sold inside the fare dialog are
// reference data in data/fees.json, not separate products in v1.)
const FARE_PRODUCTS = [
  { id: 'main', name: 'Main Cabin', cabin: 'Main Cabin', rule: 'ecredit', rule_label: 'Refundable as eCredit' },
  { id: 'comfort', name: 'Delta Comfort+', cabin: 'Comfort+', rule: 'ecredit', rule_label: 'Refundable as eCredit' },
  { id: 'first', name: 'First Class', cabin: 'First Class', rule: 'refundable', rule_label: 'Refundable to original payment' },
];
const PRODUCT_MAP = new Map(FARE_PRODUCTS.map(p => [p.id, p]));
function fareProduct(id) { return PRODUCT_MAP.get(id); }

// --- pricing (ported from the verified Delta Space, server/src/flights.ts)
// Snapshot prices are per-passenger totals that already include taxes and
// fees, exactly as delta.com displayed them. The booking engine tracks a
// fare / taxes split per segment, derived deterministically: taxes are
// 12% of the fare portion, i.e. 12/112 of the total. The split is a pure
// function of the total, so search quotes, stored bookings, cancel
// previews, and change quotes always agree to the cent, and the displayed
// total is always the real crawled price.
const CHILD_FARE_RATIO = 0.85;
const MILES_PER_DOLLAR_EARN = 5;
const taxPortionCents = totalCents => Math.round((totalCents * 12) / 112);
const farePortionCents = totalCents => totalCents - taxPortionCents(totalCents);
// Cash total -> miles price (1 mile = 1 cent of fare+tax value), rounded
// up to the nearest 100 miles.
const milesPriceFor = totalCents => Math.ceil(totalCents / 100) * 100;
const childTotalFor = adultTotalCents => Math.round(adultTotalCents * CHILD_FARE_RATIO);
function formatDuration(min) { return `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`; }

// Flat flight list with lookup indexes.
const ALL_FLIGHTS = [];
for (const days of Object.values(FLIGHTS)) for (const rows of Object.values(days)) ALL_FLIGHTS.push(...rows);
const ROUTE_DATES = {};
for (const [route, days] of Object.entries(FLIGHTS)) {
  ROUTE_DATES[route] = {
    from_code: route.split('-')[0], to_code: route.split('-')[1],
    dates: Object.keys(days).sort(),
    flights: Object.values(days).reduce((n, rows) => n + rows.length, 0),
  };
}
const SNAPSHOT_TOTAL = ALL_FLIGHTS.length;

function searchFlights(from, to, date) {
  const days = FLIGHTS[`${from}-${to}`];
  if (!days) return [];
  return (days[date] || []).map(f => ({ ...f, fares: f.fares.map(c => ({ ...c })) }));
}

function normalizeFlightNumber(s) { return s.toUpperCase().replace(/\s+/g, ' ').replace(/\s*\+\s*/g, ' + ').trim(); }
function findFlight(from, to, date, flightNumber) {
  const target = normalizeFlightNumber(flightNumber);
  return searchFlights(from, to, date).find(f => normalizeFlightNumber(f.flight_number) === target);
}

// Flight Status lookup: exact flight-number match, or the first leg of a
// one-stop itinerary ("DL 1008" finds "DL 1008 + DL 5507").
function flightByNumber(flightNumber, date) {
  const norm = s => s.toUpperCase().replace(/\s+/g, '');
  const target = norm(flightNumber);
  if (!target.startsWith('DL') || target.length < 4) return undefined;
  return ALL_FLIGHTS.find(f => f.date === date &&
    (norm(f.flight_number) === target || norm(f.flight_number).startsWith(`${target}+`)));
}

// Builds the priced offer for one snapshot flight and party, exactly as
// the verified Space's buildOffer: sold-out cabins quote zeros with
// sold_out set; miles prices are per segment (party total -> miles).
function buildOffer(f, adults, children) {
  const fares = f.fares.map(cell => {
    const p = fareProduct(cell.product_id);
    if (cell.total_cents == null) {
      return {
        product_id: p.id, name: p.name, cabin: p.cabin, rule: p.rule, rule_label: p.rule_label,
        adult_fare_cents: 0, child_fare_cents: 0, party_fare_cents: 0, party_taxes_cents: 0,
        party_total_cents: 0, miles_price: 0, sold_out: true, seats_left: null,
      };
    }
    const adultTotal = cell.total_cents;
    const childTotal = childTotalFor(adultTotal);
    const partyFare = farePortionCents(adultTotal) * adults + farePortionCents(childTotal) * children;
    const partyTaxes = taxPortionCents(adultTotal) * adults + taxPortionCents(childTotal) * children;
    return {
      product_id: p.id, name: p.name, cabin: p.cabin, rule: p.rule, rule_label: p.rule_label,
      adult_fare_cents: farePortionCents(adultTotal), child_fare_cents: farePortionCents(childTotal),
      party_fare_cents: partyFare, party_taxes_cents: partyTaxes,
      party_total_cents: partyFare + partyTaxes, miles_price: milesPriceFor(partyFare + partyTaxes),
      sold_out: false, seats_left: cell.seats_left,
    };
  });
  return {
    flight_number: f.flight_number, from_code: f.from_code, to_code: f.to_code, date: f.date,
    depart_local: f.depart_local, arrive_local: f.arrive_local, arrive_day_offset: f.arrive_day_offset,
    duration_min: f.duration_min, duration_label: formatDuration(f.duration_min),
    distance_miles: f.distance_miles, aircraft: f.aircraft, stops: f.stops,
    via_code: f.via_code, layover_label: f.layover_label, lowest_fare: f.lowest_fare, fares,
  };
}

// Party fare/taxes/total for a stored segment, derived from its stored
// per-passenger totals exactly as at booking time.
function segmentParty(seg, adults, children) {
  const fare = farePortionCents(seg.adult_total_cents) * adults + farePortionCents(seg.child_total_cents) * children;
  const taxes = taxPortionCents(seg.adult_total_cents) * adults + taxPortionCents(seg.child_total_cents) * children;
  return { party_fare_cents: fare, party_taxes_cents: taxes, party_total_cents: fare + taxes };
}
function segmentValueCents(seg, adults, children) {
  return seg.adult_total_cents * adults + seg.child_total_cents * children;
}

module.exports = {
  AIRPORTS, AIRPORT_MAP, FARE_PRODUCTS, FEES, ROUTE_DATES, SNAPSHOT_TOTAL,
  CHILD_FARE_RATIO, MILES_PER_DOLLAR_EARN,
  fareProduct, taxPortionCents, farePortionCents, milesPriceFor, childTotalFor, formatDuration,
  searchFlights, findFlight, flightByNumber, buildOffer, segmentParty, segmentValueCents,
};
