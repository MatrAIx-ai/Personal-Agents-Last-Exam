'use strict';
// Trip and airport matching. One set of rules decides which saved legs an airport event affects, for trips.get, for
// alerts raised by Infra events and for the seeded alert history, so the three can never disagree.
//
// A leg is affected by an event when all of these hold:
//  1. Airport and side. The event is at the leg's departure airport (side "departure") or arrival airport (side
//     "arrival"). Ground stops, ground delay programs and closures affect both sides; a delay affects only the side
//     of its direction (a departure delay the departing legs, an arrival delay the arriving legs); deicing affects
//     departing legs only. Airspace flow programs have no airport and match no leg.
//  2. Time. The leg's scheduled time on that side (departure time, or arrival time) is inside the event window known
//     at the current time: from the event start up to its end, or its cancellation if that is earlier. An event whose
//     end is not known yet (a status feed entry still listed) covers leg times up to OPEN_END_HORIZON after the
//     current time.
//  3. Scope. A full-scope event applies to every leg. A general_aviation_only event (the LAX, SAN, LAS and EWR
//     closures "TO NON SKED TRANSIENT GA ACFT") applies only to legs whose operation is general_aviation. Every other
//     scope (aircraft_type, carrier_subset, aircraft_category, other_partial) applies to no saved leg, because a leg
//     does not record the aircraft type, the operating subcarrier or the approach category. Legs excluded by scope
//     are reported as such, never as affected.
// Alerting adds the traveler's preferences: the event kind is in the alert types; a ground delay program needs an
// average delay, and a delay entry a maximum delay, at or above the threshold (an unknown value never meets it);
// ground stops, closures and deicing have no threshold. Airspace flow programs are not an alert type.
const { ms, HOUR } = require('./util.cjs');

const OPEN_END_HORIZON = 3 * HOUR;
const SIDES = { ground_stop: ['departure', 'arrival'], ground_delay_program: ['departure', 'arrival'], closure: ['departure', 'arrival'], deicing: ['departure'], airspace_flow_program: [] };
const sides = v => v.kind === 'delay' ? (v.direction ? [v.direction] : ['departure', 'arrival']) : SIDES[v.kind] || [];

function scopeApplies(scope, operation) {
  const code = scope ? scope.code : 'full';
  if (code === 'full') return true;
  if (code === 'general_aviation_only') return operation === 'general_aviation';
  return false;
}
function window(v, now) {
  const start = ms(v.start);
  const ends = [v.end, v.cancelled_at].filter(Boolean).map(ms);
  return { start, end: ends.length ? Math.min(...ends) : ms(now) + OPEN_END_HORIZON, end_known: ends.length > 0 };
}
// Matches of one event view against one leg: [{ side, airport, time, in_scope }].
function legHits(v, leg, now) {
  if (!v.airport) return [];
  const w = window(v, now), out = [];
  for (const side of sides(v)) {
    const airport = side === 'departure' ? leg.from : leg.to, time = side === 'departure' ? leg.depart : leg.arrive;
    if (airport !== v.airport) continue;
    const t = ms(time);
    if (t >= w.start && t < w.end) out.push({ side, airport, time, in_scope: scopeApplies(v.scope, leg.operation || 'scheduled_airline') });
  }
  return out;
}
// All legs of a trip: affected legs and legs excluded only by scope.
function tripHits(v, trip, now) {
  const affected = [], excluded = [];
  for (const leg of trip.legs) for (const h of legHits(v, leg, now)) (h.in_scope ? affected : excluded).push({ leg_id: leg.leg_id, side: h.side, airport: h.airport, time: h.time });
  return { affected, excluded };
}
function preferenceCheck(v, prefs) {
  if (!prefs.event_types.includes(v.kind)) return { ok: false, reason: `${v.kind} is not in the alert types` };
  const value = v.kind === 'ground_delay_program' ? v.avg_delay_min : v.kind === 'delay' ? v.max_delay_min : null;
  if (['ground_delay_program', 'delay'].includes(v.kind)) {
    if (value === null || value === undefined) return { ok: false, reason: 'the delay is not stated, so it cannot meet the threshold' };
    if (value < prefs.min_delay_min) return { ok: false, reason: `${v.kind === 'delay' ? 'maximum' : 'average'} delay ${value} min is below the threshold of ${prefs.min_delay_min} min` };
  }
  return { ok: true, reason: null };
}
// What one event means for one traveler at time t: trips (saved by t) with affected legs, legs excluded by scope,
// whether the airport was followed by t, and the preference check.
function evaluate(traveler, v, t) {
  const trips = [], excluded = [];
  for (const trip of traveler.trips) {
    if (ms(trip.created_at) > ms(t)) continue;
    const h = tripHits(v, trip, t);
    if (h.affected.length) trips.push({ trip_id: trip.trip_id, legs: h.affected });
    for (const x of h.excluded) excluded.push({ trip_id: trip.trip_id, ...x });
  }
  const followed = !!v.airport && traveler.follows.some(f => f.airport === v.airport && ms(f.added_at) <= ms(t));
  return { trips, excluded, followed, preferences: preferenceCheck(v, traveler.preferences) };
}
module.exports = { OPEN_END_HORIZON, sides, scopeApplies, window, legHits, tripHits, preferenceCheck, evaluate };
