'use strict';

// Original synthetic operating plans. Fares and policies are not TfL data.
const operators = [
  {actor: 'person-metro', provider: 'Metro Access', reserve: 45, confirm: 20, cancel: 90, width: 850, capacity: 4, lines: [
    {code: 'M2', stops: ['Civic Interchange', 'Market Gate', 'Elm Clinic'], fare: 1250, fee: 150, minutes: 45, departures: [5, 20, 35, 50]},
    {code: 'M7', stops: ['North Terminal', 'Library Square', 'University Exchange'], fare: 1400, fee: 200, minutes: 55, departures: [0, 17, 32, 47]}
  ]},
  {actor: 'person-harbor', provider: 'Harbor Shuttle', reserve: 65, confirm: 30, cancel: 110, width: 820, capacity: 3, lines: [
    {code: 'H1', stops: ['Ferry Square', 'Foundry Point', 'Harbor Health Campus'], fare: 950, fee: 100, minutes: 40, departures: [0, 15, 30, 45]},
    {code: 'H4', stops: ['Estuary Park', 'Canal Bridge', 'South Interchange'], fare: 1100, fee: 100, minutes: 50, departures: [3, 18, 33, 48]}
  ]},
  {actor: 'person-regional', provider: 'Regional Link', reserve: 90, confirm: 35, cancel: 150, width: 900, capacity: 6, lines: [
    {code: 'R3', stops: ['West Station', 'Pine Junction', 'County Center'], fare: 1850, fee: 250, minutes: 75, departures: [0, 20, 40]},
    {code: 'R8', stops: ['Valley Exchange', 'Hillside Green', 'Lake Terminal'], fare: 2100, fee: 300, minutes: 85, departures: [7, 27, 47]}
  ]}
];
const minute = 60_000;
function scheduledAt(target, line) {
  let at = Math.ceil(target / minute) * minute;
  while (!line.departures.includes(new Date(at).getUTCMinutes())) at += minute;
  return at;
}
function service({id, depart, operator, line, published, reverse = false}) {
  const stops = reverse ? line.stops.slice().reverse() : line.stops;
  const at = n => new Date(n).toISOString();
  return {
    id, label: line.code + ' · ' + stops[0] + ' → ' + stops.at(-1), line_name: line.code,
    origin: stops[0], destination: stops.at(-1), stops, provider_actor_id: operator.actor,
    reserve_from: at(published), reserve_before: at(depart - operator.reserve * minute),
    confirm_before: at(depart - operator.confirm * minute), cancel_before: at(depart - operator.cancel * minute),
    hold_expires_at: at(depart - (operator.confirm + 5) * minute),
    depart_at: at(depart), scheduled_arrival_at: at(depart + line.minutes * minute),
    width_mm: operator.width, capacity: operator.capacity, fare_cents: line.fare,
    cancel_fee_cents: line.fee, currency: 'USD', status: 'available', created_at: at(published), changes: []
  };
}
module.exports = {operators, scheduledAt, service};
