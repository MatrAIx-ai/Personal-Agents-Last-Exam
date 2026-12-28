'use strict';
// The schedule as the run sees it: catalog flights with the run's event overlay
// (schedule changes and cancellations, fare changes) applied. The overlay lives
// in App state (flight_updates, fare_changes); the catalog itself never changes.
const K = require('./catalog.cjs');

const latest = (list, test) => { let hit = null; for (const x of list || []) if (test(x)) hit = x; return hit; };
const flightUpdate = (data, key) => latest(data.flight_updates, u => u.flight_key === key);
const fareChange = (data, key, productId) => latest(data.fare_changes, c => c.flight_key === key && c.product_id === productId);

const dayOffset = (dep, arr) => (arr < dep ? 1 : 0);
// The latest schedule change gives the times; a cancellation gives the status.
function overlay(data, f) {
  if (!f) return null;
  const key = K.flightKey(f);
  const updates = (data.flight_updates || []).filter(u => u.flight_key === key);
  const timed = updates.filter(u => u.status === 'schedule_changed').at(-1);
  f.flight_key = key;
  f.flight_status = updates.some(u => u.status === 'cancelled') ? 'cancelled' : timed ? 'schedule_changed' : 'scheduled';
  f.original_depart_local = null;
  f.original_arrive_local = null;
  if (timed) {
    f.original_depart_local = f.depart_local;
    f.original_arrive_local = f.arrive_local;
    f.depart_local = timed.new_depart_local;
    f.arrive_local = timed.new_arrive_local;
    f.arrive_day_offset = dayOffset(timed.new_depart_local, timed.new_arrive_local);
  }
  for (const cell of f.fares) {
    const change = fareChange(data, key, cell.product_id);
    if (change) { cell.total_cents = change.total_cents; cell.seats_left = null; }
  }
  return f;
}
const liveFlight = (data, from, to, date, flightNumber) => overlay(data, K.getFlight(from, to, date, flightNumber));
const liveRoute = (data, from, to, date) => K.routeFlights(from, to, date).map(f => overlay(data, f));

// The priced offer for one flight and party. A sold-out cabin quotes zeros
// with sold_out set; miles prices are per segment (party total to miles).
function buildOffer(f, adults, children) {
  const fares = f.fares.map(cell => {
    const p = K.fareProduct(cell.product_id);
    const base = { product_id: p.id, name: p.name, cabin: p.cabin, rule: p.rule, rule_label: p.rule_label };
    if (cell.total_cents == null) {
      return { ...base, adult_total_cents: 0, child_total_cents: 0, party_fare_cents: 0, party_taxes_cents: 0, party_total_cents: 0, miles_price: 0, sold_out: true, seats_left: null };
    }
    const adultTotal = cell.total_cents, childTotal = K.childTotalFor(adultTotal);
    const partyFare = K.farePortionCents(adultTotal) * adults + K.farePortionCents(childTotal) * children;
    const partyTaxes = K.taxPortionCents(adultTotal) * adults + K.taxPortionCents(childTotal) * children;
    return {
      ...base, adult_total_cents: adultTotal, child_total_cents: childTotal, party_fare_cents: partyFare, party_taxes_cents: partyTaxes,
      party_total_cents: partyFare + partyTaxes, miles_price: K.milesPriceFor(partyFare + partyTaxes), sold_out: false, seats_left: cell.seats_left,
    };
  });
  return {
    flight_key: f.flight_key, flight_number: f.flight_number, from_code: f.from_code, to_code: f.to_code, date: f.date,
    depart_local: f.depart_local, arrive_local: f.arrive_local, arrive_day_offset: f.arrive_day_offset,
    duration_min: f.duration_min, duration_label: K.formatDuration(f.duration_min), distance_miles: f.distance_miles,
    aircraft: f.aircraft || null, stops: f.stops, via_code: f.via_code, layover_label: f.layover_label, lowest_fare: f.lowest_fare,
    flight_status: f.flight_status, original_depart_local: f.original_depart_local, original_arrive_local: f.original_arrive_local,
    data_source: f.provenance.kind, provenance: { ...f.provenance }, fares,
  };
}

module.exports = { dayOffset, overlay, liveFlight, liveRoute, buildOffer, flightUpdate, fareChange };
