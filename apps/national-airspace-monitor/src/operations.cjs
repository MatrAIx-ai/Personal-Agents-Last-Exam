'use strict';
// Agent operations. Reads never change data; every write is an explicit tool call. Core supplies the
// expected_version and request_id checks; this module applies the business rules only.
const { fail, copy, ms, DAY, utcDate } = require('./util.cjs');
const C = require('./corpus.cjs');
const O = require('./overlay.cjs');
const { ALERT_TYPES, MAX_THRESHOLD, LEG_OPERATIONS, checkTrip } = require('./model.cjs');
const M = require('./matching.cjs');

const APP = 'national-airspace-monitor';
const ACCOUNT_LABEL = 'App-modeled: the reference site has no accounts; followed airports, saved trips, alert preferences and alert history are modeled by this App.';
// Declared tools not built in this version (none). Calls would return not_implemented and change nothing.
const NOT_IMPLEMENTED = {};

function traveler(d, args) {
  const id = args.account_id || d.account_id;
  const t = d.travelers.find(x => x.account_id === id);
  if (!t) fail('not_found', `Traveler account ${id} does not exist in this instance.`);
  return t;
}
const page = (list, a, def = 50) => { const offset = a.offset || 0, limit = a.limit || def; return { total: list.length, offset, limit, results: list.slice(offset, offset + limit) }; };
function dayRange(a) {
  if (a.date_from && !DAY.test(a.date_from) || a.date_to && !DAY.test(a.date_to)) fail('invalid_arguments', 'Dates are YYYY-MM-DD.');
  if (a.date_from && a.date_to && a.date_from > a.date_to) fail('invalid_arguments', 'date_from is after date_to.');
  return { from: a.date_from ? ms(a.date_from + 'T00:00:00Z') : -Infinity, to: a.date_to ? ms(a.date_to + 'T00:00:00Z') + 86400e3 : Infinity };
}
const overlaps = (v, r) => ms(v.start) < r.to && (v.cancelled_at || v.end ? ms([v.end, v.cancelled_at].filter(Boolean).sort()[0]) : Infinity) >= r.from;
const byStartDesc = (a, b) => ms(b.start) - ms(a.start) || a.event_id.localeCompare(b.event_id);

function nationalStatus(d, now, a) {
  const types = a.types && a.types.length ? a.types : C.KINDS;
  const views = O.views(d, now);
  const active = views.filter(v => v.status === 'active' && types.includes(v.kind));
  const scheduled = views.filter(v => v.status === 'scheduled' && types.includes(v.kind));
  const counts = Object.fromEntries(C.KINDS.map(k => [k, active.filter(v => v.kind === k).length]));
  const cap = C.corpus().captures.filter(c => ms(c.captured_at) <= ms(now)).at(-1) || null;
  const noCoords = [...new Set(active.filter(v => v.airport && !C.airport(v.airport).lat).map(v => v.airport))].sort();
  return {
    as_of: now, last_updated: C.lastUpdated(now, O.updateTimes(d)), coverage: C.coverage(utcDate(now)), counts,
    events: active.sort((x, y) => C.KINDS.indexOf(x.kind) - C.KINDS.indexOf(y.kind) || String(x.airport || x.element).localeCompare(String(y.airport || y.element))),
    scheduled: scheduled.sort((x, y) => ms(x.start) - ms(y.start)),
    en_route: cap ? { from_capture: cap.captured_at, constraints_active: cap.en_route_active, airspace_flow_programs_active: cap.afp_active } : null,
    airports_without_coordinates: noCoords
  };
}
function airportSummary(code, views) {
  const a = C.airport(code), mine = views.filter(v => v.airport === code && v.status === 'active');
  return { ...C.airportIdentity(a), active_event_kinds: [...new Set(mine.map(v => v.kind))].sort(), active_events: mine.length };
}

const handlers = {
  'status.current': (d, now, a) => nationalStatus(d, now, a),
  'airports.list': (d, now, a) => {
    const views = O.views(d, now), q = String(a.query || '').trim().toLowerCase();
    let list = C.corpus().airports.map(x => airportSummary(x.code, views));
    if (q) list = list.filter(x => [x.code, x.name, x.advisory_name].some(v => v && v.toLowerCase().includes(q)));
    if (a.active_only) list = list.filter(x => x.active_events > 0);
    return { ...page(list, a, 100), airports_without_coordinates: C.corpus().airports.filter(x => x.lat === null).length,
      note: 'Coordinates come from the collected status capture, else from the airport reference table (see coordinates_source); airports without them are listed but not placed on the map.' };
  },
  'airports.get': (d, now, a) => {
    const air = C.airport(a.airport), code = air.code, views = O.views(d, now).filter(v => v.airport === code);
    const t = ms(now), recent = 30 * 86400e3;
    const advisories = O.advisories(d).filter(x => x.airports.includes(code) && C.advisoryVisible(x, now)).reverse().slice(0, 25).map(C.advisorySummary);
    const planned = C.corpus().planned.map(p => C.plannedView(p, now)).filter(p => p && !['past', 'issued'].includes(p.status) && p.airports.includes(code));
    return { airport: C.airportIdentity(air), as_of: now, coverage: C.coverage(utcDate(now)),
      active: views.filter(v => v.status === 'active').sort(byStartDesc), scheduled: views.filter(v => v.status === 'scheduled').sort(byStartDesc), planned,
      history: views.filter(v => v.status === 'ended' && t - ms(v.start) <= recent).sort(byStartDesc).slice(0, 30), advisories };
  },
  'events.search': (d, now, a) => {
    const r = dayRange(a), types = a.types && a.types.length ? a.types : C.KINDS;
    if (a.airport) C.airport(a.airport);
    const list = O.views(d, now).filter(v => types.includes(v.kind) && (!a.airport || v.airport === a.airport.toUpperCase()) && (!a.status || v.status === a.status)
      && (a.include_generated !== false || v.provenance.kind !== 'generated') && overlaps(v, r)).sort(byStartDesc);
    const days = a.date_from && a.date_to && a.date_to >= a.date_from ? daysBetween(a.date_from, a.date_to).map(C.coverage) : a.date_from ? [C.coverage(a.date_from)] : [];
    return { ...page(list, a), coverage: days.filter(x => x.status !== 'real') };
  },
  'events.get': (d, now, a) => {
    const v = O.view(d, a.event_id, now);
    if (!v) fail('not_found', `Event ${a.event_id} does not exist or was not known by the current time.`);
    return { event: v, airport: v.airport ? C.airportIdentity(C.airport(v.airport)) : null,
      advisories: v.advisory_ids.map(id => O.advisoryById(d, id)).filter(Boolean).map(C.advisorySummary) };
  },
  'planned.list': (d, now, a) => {
    if (a.airport) C.airport(a.airport);
    const list = C.corpus().planned.map(p => C.plannedView(p, now)).filter(p => p && (a.include_past || !['past', 'issued'].includes(p.status)) && (!a.kind || p.kind === a.kind)
      && (!a.airport || p.airports.includes(a.airport.toUpperCase()))).sort((x, y) => ms(x.window.start) - ms(y.window.start) || x.planned_id.localeCompare(y.planned_id));
    return page(list, a);
  },
  'advisories.list': (d, now, a) => {
    const date = a.date || utcDate(now);
    if (!DAY.test(date)) fail('invalid_arguments', 'date is YYYY-MM-DD.');
    const fac = a.facility ? a.facility.toUpperCase() : null;
    const list = O.advisories(d).filter(x => x.date === date && C.advisoryVisible(x, now) && (!a.type || x.type === a.type) && (!fac || x.facility.split('/').includes(fac) || x.facility === fac))
      .sort((x, y) => Number(y.number) - Number(x.number)).map(C.advisorySummary);
    return { date, coverage: C.coverage(date), ...page(list, a, 100) };
  },
  'advisories.get': (d, now, a) => ({ advisory: C.advisoryDetail(O.findAdvisory(d, a.advisory_id, now), now) }),
  'advisories.search': (d, now, a) => {
    const r = dayRange(a), words = String(a.query || '').toUpperCase().split(/\s+/).filter(Boolean);
    if (a.airport) C.airport(a.airport);
    const list = O.advisories(d).filter(x => C.advisoryVisible(x, now) && (!a.type || x.type === a.type) && (!a.airport || x.airports.includes(a.airport.toUpperCase()))
      && ms(x.date + 'T00:00:00Z') >= r.from && ms(x.date + 'T00:00:00Z') < r.to && (!words.length || words.every(w => (x.header + ' ' + x.title + ' ' + x.text).toUpperCase().includes(w))))
      .reverse().map(C.advisorySummary);
    return page(list, a);
  },
  'account.get': (d, now, a, ctx) => {
    const t = traveler(d, a), person = ctx.binding.people.find(p => p.person_id === t.owner_person_id);
    return { account: { account_id: t.account_id, owner_person_id: t.owner_person_id, person_name: person ? person.name || null : null, display_name: t.profile.display_name,
      home_airport: t.profile.home_airport, notes: t.profile.notes, generated: t.profile.generated,
      counts: { follows: t.follows.length, trips: t.trips.length, alerts: t.alerts.length, unacknowledged_alerts: t.alerts.filter(x => !x.acknowledged_at).length } },
    active_account_id: d.account_id, accounts: d.travelers.map(x => ({ account_id: x.account_id, display_name: x.profile.display_name })), as_of: now, label: ACCOUNT_LABEL };
  },
  'follows.list': (d, now, a) => {
    const t = traveler(d, a), views = O.views(d, now);
    return { account_id: t.account_id, follows: t.follows.map(f => ({ ...f, airport_detail: airportSummary(f.airport, views) })), label: ACCOUNT_LABEL };
  },
  'trips.list': (d, now, a) => {
    const t = traveler(d, a);
    return { account_id: t.account_id, trips: t.trips.map(x => ({ trip_id: x.trip_id, name: x.name, legs: x.legs.length, first_departure: x.legs[0].depart, from: x.legs[0].from, to: x.legs.at(-1).to,
      created_at: x.created_at, updated_at: x.updated_at, origin: x.origin })), label: ACCOUNT_LABEL };
  },
  'trips.get': (d, now, a) => {
    const t = traveler(d, a), trip = findTrip(t, a.trip_id);
    return { account_id: t.account_id, trip: { ...copy(trip), legs: legsWithMatches(d, now, trip) }, matching_rules: MATCHING_RULES,
      alerts: t.alerts.filter(x => x.trip_id === trip.trip_id).map(x => x.alert_id), label: ACCOUNT_LABEL };
  },
  'alerts.list': (d, now, a) => {
    const t = traveler(d, a);
    return { account_id: t.account_id, alerts: t.alerts.filter(x => !a.unacknowledged_only || !x.acknowledged_at).slice().reverse(), label: ACCOUNT_LABEL };
  },
  'preferences.get': (d, now, a) => { const t = traveler(d, a); return { account_id: t.account_id, preferences: copy(t.preferences), label: ACCOUNT_LABEL }; },

  'follows.add': (d, now, a) => {
    const t = traveler(d, a), air = C.airport(a.airport);
    if (t.follows.some(f => f.airport === air.code)) fail('already_following', `${t.account_id} already follows ${air.code}.`);
    const follow = { airport: air.code, added_at: now };
    t.follows.push(follow);
    return { account_id: t.account_id, follow };
  },
  'follows.remove': (d, now, a) => {
    const t = traveler(d, a), code = String(a.airport).toUpperCase();
    const i = t.follows.findIndex(f => f.airport === code);
    if (i < 0) fail('not_following', `${t.account_id} does not follow ${code}.`);
    t.follows.splice(i, 1);
    return { account_id: t.account_id, removed: code };
  },
  'trips.create': (d, now, a) => {
    const t = traveler(d, a);
    if (t.trips.length >= MAX_TRIPS) fail('limit_reached', `A traveler can save at most ${MAX_TRIPS} trips.`);
    const n = Math.max(t.counters.trip || 0, ...t.trips.map(x => Number(x.trip_id.split('-').at(-1)) || 0)) + 1;
    t.counters.trip = n;
    const trip_id = `trip-${t.account_id.replace('nam-traveler-', '')}-${String(n).padStart(2, '0')}`;
    const trip = { trip_id, name: cleanName(a.name), legs: buildLegs(a.legs, trip_id, 0), note: a.note ?? null, created_at: now, updated_at: now, origin: 'traveler' };
    t.trips.push(trip);
    return { account_id: t.account_id, trip: copy(trip), affected_now: affectedNow(d, now, trip) };
  },
  'trips.update': (d, now, a) => {
    const t = traveler(d, a), trip = findTrip(t, a.trip_id);
    if (!['name', 'legs', 'note'].some(k => k in a)) fail('invalid_arguments', 'Nothing to update: give name, note or legs.');
    const next = { ...trip };
    if ('name' in a) next.name = cleanName(a.name);
    if ('note' in a) next.note = a.note;
    if ('legs' in a) next.legs = buildLegs(a.legs, trip.trip_id, Math.max(0, ...trip.legs.map(l => Number(l.leg_id.split('-l').at(-1)) || 0)));
    next.updated_at = now;
    Object.assign(trip, next);
    return { account_id: t.account_id, trip: copy(trip), affected_now: affectedNow(d, now, trip) };
  },
  'trips.delete': (d, now, a) => {
    const t = traveler(d, a), trip = findTrip(t, a.trip_id);
    t.trips.splice(t.trips.indexOf(trip), 1);
    return { account_id: t.account_id, removed: trip.trip_id, note: 'Alerts raised earlier for this trip stay in the alert history.' };
  },
  'alerts.acknowledge': (d, now, a) => {
    const t = traveler(d, a), alert = t.alerts.find(x => x.alert_id === a.alert_id);
    if (!alert) fail('not_found', `Alert ${a.alert_id} does not exist for ${t.account_id}.`);
    if (alert.acknowledged_at) fail('already_acknowledged', `Alert ${a.alert_id} was already acknowledged at ${alert.acknowledged_at}.`);
    alert.acknowledged_at = now;
    return { account_id: t.account_id, alert: copy(alert) };
  },
  'preferences.update': (d, now, a) => {
    const t = traveler(d, a), p = a.patch;
    if (!Object.keys(p).length) fail('invalid_arguments', 'Nothing to update.');
    if ('min_delay_min' in p && (!Number.isInteger(p.min_delay_min) || p.min_delay_min < 0 || p.min_delay_min > MAX_THRESHOLD)) fail('invalid_threshold', `The minimum delay threshold must be a whole number of minutes from 0 to ${MAX_THRESHOLD}.`);
    if ('event_types' in p) {
      const bad = p.event_types.filter(x => !ALERT_TYPES.includes(x));
      if (bad.length) fail('invalid_arguments', `Unknown alert event types: ${bad.join(', ')}.`);
      if (new Set(p.event_types).size !== p.event_types.length) fail('invalid_arguments', 'Alert event types repeat.');
    }
    Object.assign(t.preferences, p);
    return { account_id: t.account_id, preferences: copy(t.preferences) };
  }
};
const MAX_TRIPS = 200;
const MATCHING_RULES = 'A leg is affected when an event at its departure airport covers its departure time, or an event at its arrival airport covers its arrival time (delays only on the side of their direction, deicing only for departures), and the event scope applies to the leg: full scope applies to every leg, general_aviation_only only to general aviation legs, other partial scopes to none. See src/matching.cjs.';
function findTrip(t, id) {
  const trip = t.trips.find(x => x.trip_id === id);
  if (!trip) fail('not_found', `Trip ${id} does not exist for ${t.account_id}.`);
  return trip;
}
const cleanName = n => { const v = String(n || '').trim(); if (!v) fail('invalid_arguments', 'The trip name is empty.'); return v; };
function buildLegs(input, tripId, after) {
  const legs = input.map((l, i) => ({ leg_id: `${tripId}-l${after + i + 1}`, from: String(l.from).toUpperCase(), to: String(l.to).toUpperCase(), depart: l.depart, arrive: l.arrive,
    carrier: l.carrier || null, flight_number: l.flight_number || null, operation: l.operation || 'scheduled_airline' }));
  for (const l of legs) if (!LEG_OPERATIONS.includes(l.operation)) fail('invalid_leg', `Unknown leg operation ${l.operation}.`);
  checkTrip(legs, 'Trip', 'write');
  return legs;
}
// Each leg with the events that affect it at the current time, events excluded only by scope, and the dataset
// coverage of its date (a leg outside the collected window has no events to match, which is not "no disruption").
function legsWithMatches(d, now, trip) {
  const views = O.views(d, now);
  return trip.legs.map(leg => {
    const affected = [], excluded = [];
    for (const v of views) for (const h of M.legHits(v, leg, now)) {
      const item = { event_id: v.event_id, kind: v.kind, airport: v.airport, side: h.side, status: v.status, scope: v.scope.code, start: v.start, end: v.end, cancelled_at: v.cancelled_at,
        reason: v.reason, avg_delay_min: v.avg_delay_min, max_delay_min: v.max_delay_min, provenance_kind: v.provenance.kind };
      (h.in_scope ? affected : excluded).push(item);
    }
    const days = [...new Set([C.utcDate(leg.depart), C.utcDate(leg.arrive)])];
    return { ...copy(leg), matching_events: affected, excluded_by_scope: excluded, coverage: days.map(C.coverage).filter(c => c.status !== 'real') };
  });
}
const affectedNow = (d, now, trip) => legsWithMatches(d, now, trip).flatMap(l => l.matching_events.map(m => ({ leg_id: l.leg_id, event_id: m.event_id, side: m.side, status: m.status })));
function daysBetween(from, to) {
  const out = [];
  for (let x = ms(from + 'T00:00:00Z'); x <= ms(to + 'T00:00:00Z') && out.length < 62; x += 86400e3) out.push(new Date(x).toISOString().slice(0, 10));
  return out;
}

function handleTool(ctx, data, name, args) {
  if (!name.startsWith(APP + '.')) fail('not_found', 'Unknown tool.');
  const op = name.slice(APP.length + 1);
  if (NOT_IMPLEMENTED[op]) fail('not_implemented', `${name} is declared but not implemented in this version. ${NOT_IMPLEMENTED[op]}`);
  const h = handlers[op];
  if (!h) fail('not_found', 'Unknown tool.');
  const now = ctx.virtual_now;
  if (!now || Number.isNaN(ms(now))) fail('invalid_configuration', 'Virtual now is missing.');
  const result = h(data, now, args, ctx);
  return { data, result };
}
module.exports = { APP, handleTool, handlers, NOT_IMPLEMENTED, ACCOUNT_LABEL, MATCHING_RULES, traveler, legsWithMatches };
