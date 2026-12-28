'use strict';
// Heronwing Airways schedule and fare catalog (one dataset).
// Real: dataset/snapshot.json, 431 flights between Atlanta (ATL) and New York
// JFK collected from the reference airline's public booking search on Dec 2 to
// 3, 2026 (per-record provenance). ATL to JFK covers every date Dec 3, 2026 to
// Jan 3, 2027; JFK to ATL covers the Wednesdays Dec 9, 16 and 23, 2026.
// Synthetic: dataset/history.json, the derived history 2025-01-01 to 2026-12-02
// built by `npm run history` (src/history.cjs). When that file is missing or does
// not match the committed hash, the same generator builds it in memory, so the
// App always serves the same data.
// Every other route, direction or date returns no flights. Fares are resolved
// here, never taken from the caller.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const H = require('./history.cjs');
const DIR = path.resolve(__dirname, '../dataset');
const read = file => JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
const SNAPSHOT = read('snapshot.json');
const AIRPORTS = read('airports.json');
const FEES = read('fees.json');
const AIRPORT_MAP = new Map(AIRPORTS.map(a => [a.code, a]));

function loadHistory() {
  const file = path.join(DIR, 'history.json'), hashFile = path.join(DIR, 'history.sha256');
  const expected = fs.existsSync(hashFile) ? fs.readFileSync(hashFile, 'utf8').split(/\s+/)[0] : null;
  if (fs.existsSync(file)) {
    const text = fs.readFileSync(file, 'utf8');
    if (crypto.createHash('sha256').update(text).digest('hex') === expected) return { records: JSON.parse(text).records, source: 'file' };
  }
  return { records: H.generate(SNAPSHOT.records), source: 'memory' };
}
const HISTORY = loadHistory();

// The three fare products present in the data. Refund rules are the
// environment's fare rules: First Class refunds to the original payment;
// Main Cabin and Extra Legroom refund as travel credit (cash bookings) or
// return the miles (award bookings).
const FARE_PRODUCTS = [
  { id: 'main', name: 'Main Cabin', cabin: 'Main Cabin', rule: 'travel_credit', rule_label: 'Refundable as travel credit' },
  { id: 'extra_legroom', name: 'Extra Legroom', cabin: 'Extra Legroom', rule: 'travel_credit', rule_label: 'Refundable as travel credit' },
  { id: 'first', name: 'First Class', cabin: 'First Class', rule: 'refundable', rule_label: 'Refundable to original payment' },
];
const PRODUCT_MAP = new Map(FARE_PRODUCTS.map(p => [p.id, p]));
const fareProduct = id => PRODUCT_MAP.get(id);

// Pricing. Stored prices are per-passenger totals with taxes and fees, as the
// reference site displayed them. The fare and taxes split is a pure function of
// the total (taxes are 12/112 of it), so quotes, bookings, previews and change
// quotes agree to the cent and the displayed total is the real price.
const CHILD_FARE_RATIO = 0.85;
const MILES_PER_DOLLAR_EARN = 5;
const taxPortionCents = totalCents => Math.round((totalCents * 12) / 112);
const farePortionCents = totalCents => totalCents - taxPortionCents(totalCents);
// Miles price: the cash total in cents rounded up to the nearest 100 miles.
const milesPriceFor = totalCents => Math.ceil(totalCents / 100) * 100;
const childTotalFor = adultTotalCents => Math.round(adultTotalCents * CHILD_FARE_RATIO);
const formatDuration = min => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;

const routeOf = r => r.from_code + '-' + r.to_code;
const normalizeFlightNumber = s => String(s).toUpperCase().replace(/\s+/g, ' ').replace(/\s*\+\s*/g, ' + ').trim();
const flightKey = r => `${r.date}|${routeOf(r)}|${normalizeFlightNumber(r.flight_number)}`;
const byRouteDate = new Map(), byKey = new Map(), byDate = new Map();
for (const r of [...SNAPSHOT.records, ...HISTORY.records]) {
  const rd = routeOf(r) + '|' + r.date;
  if (!byRouteDate.has(rd)) byRouteDate.set(rd, []);
  byRouteDate.get(rd).push(r);
  if (!byDate.has(r.date)) byDate.set(r.date, []);
  byDate.get(r.date).push(r);
  const key = flightKey(r);
  if (byKey.has(key)) throw new Error('Duplicate flight key ' + key);
  byKey.set(key, r);
}
for (const list of byRouteDate.values()) list.sort((a, b) => a.depart_local.localeCompare(b.depart_local) || a.flight_number.localeCompare(b.flight_number));

const ROUTE_DATES = ['ATL-JFK', 'JFK-ATL'].map(route => {
  const rows = SNAPSHOT.records.filter(r => routeOf(r) === route);
  return { from_code: route.slice(0, 3), to_code: route.slice(4), dates: [...new Set(rows.map(r => r.date))].sort(), flights: rows.length };
});

const cloneFlight = r => ({ ...r, fares: r.fares.map(c => ({ ...c })), provenance: { ...r.provenance } });
function routeFlights(from, to, date) { return (byRouteDate.get(from + '-' + to + '|' + date) || []).map(cloneFlight); }
function getFlight(from, to, date, flightNumber) {
  const r = byKey.get(`${date}|${from}-${to}|${normalizeFlightNumber(flightNumber)}`);
  return r ? cloneFlight(r) : null;
}
// Flights on a date whose number is the given one, or whose first or later leg
// is the given one ("HWA 1646" also finds "HWA 1646 + HWA 2751").
function flightsByNumber(flightNumber, date) {
  const target = normalizeFlightNumber(flightNumber);
  const exact = (byDate.get(date) || []).filter(r => normalizeFlightNumber(r.flight_number) === target);
  if (exact.length) return exact.map(cloneFlight);
  return (byDate.get(date) || []).filter(r => normalizeFlightNumber(r.flight_number).split(' + ').includes(target)).map(cloneFlight);
}
function flightByKey(key) { const r = byKey.get(key); return r ? cloneFlight(r) : null; }
function coverage(from, to, date) {
  const rows = byRouteDate.get(from + '-' + to + '|' + date);
  return rows ? rows[0].provenance.kind : 'none';
}

module.exports = {
  AIRPORTS, AIRPORT_MAP, FEES, FARE_PRODUCTS, ROUTE_DATES, SNAPSHOT, HISTORY,
  CHILD_FARE_RATIO, MILES_PER_DOLLAR_EARN,
  fareProduct, taxPortionCents, farePortionCents, milesPriceFor, childTotalFor, formatDuration,
  normalizeFlightNumber, flightKey, routeFlights, getFlight, flightByKey, flightsByNumber, coverage,
};
