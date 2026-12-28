'use strict';
// Seed validation and record enumeration for Core. The status corpus is package data (dataset/corpus.json); the
// seed holds the traveler accounts of one instance (each bound to a person in the run binding), the active account
// that account tools default to, the run overlay written by events and a pin to the corpus it was written against.
const { fail, ms, unique, OFFSET_TIME } = require('./util.cjs');
const C = require('./corpus.cjs');

const ALERT_TYPES = ['ground_stop', 'ground_delay_program', 'closure', 'delay', 'deicing'];
const LEG_OPERATIONS = ['scheduled_airline', 'general_aviation'];
const MAX_THRESHOLD = 600;

// Shared by the seed check and the trip writes, so a seed can never hold a trip the tools would refuse.
function checkLeg(leg, where, code) {
  for (const k of ['from', 'to']) if (!C.corpus().airportByCode.has(leg[k])) fail(code === 'invalid_seed' ? code : 'unknown_airport', `${where}: airport ${leg[k]} is not in the airport catalog.`);
  if (leg.from === leg.to) fail(code === 'invalid_seed' ? code : 'invalid_leg', `${where}: departure and arrival airports are the same.`);
  for (const k of ['depart', 'arrive']) if (!OFFSET_TIME.test(leg[k]) || Number.isNaN(ms(leg[k]))) fail(code === 'invalid_seed' ? code : 'invalid_leg', `${where}: ${k} must be a local time with its UTC offset, for example 2026-12-18T17:05:00-05:00.`);
  if (ms(leg.arrive) <= ms(leg.depart)) fail(code === 'invalid_seed' ? code : 'arrival_before_departure', `${where}: the arrival is not after the departure.`);
  if (ms(leg.arrive) - ms(leg.depart) > 24 * 3600e3) fail(code === 'invalid_seed' ? code : 'invalid_leg', `${where}: a leg cannot last more than 24 hours.`);
}

// Legs of one trip follow each other: each departs no earlier than the previous one arrives.
function checkTrip(legs, where, code) {
  legs.forEach((leg, i) => checkLeg(leg, `${where} leg ${i + 1}`, code));
  for (let i = 1; i < legs.length; i++) if (ms(legs[i].depart) < ms(legs[i - 1].arrive)) fail(code === 'invalid_seed' ? code : 'invalid_leg', `${where} leg ${i + 1} departs before leg ${i} arrives.`);
}

function validateSeed(ctx, data) {
  const bound = acc => ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === acc.account_id && a.owner_person_id === acc.owner_person_id)
    && ctx.binding.people.some(p => p.person_id === acc.owner_person_id);
  if (!bound(data)) fail('invalid_seed', 'The active account and its owner must exist in the supplied binding.');
  const corpus = C.corpus();
  if (data.corpus.dataset_id !== corpus.dataset_id || data.corpus.sha256 !== corpus.sha256) fail('invalid_seed', 'The seed was written against a different status dataset.');
  unique(data.travelers, 'account_id', 'traveler account');
  const active = data.travelers.find(t => t.account_id === data.account_id);
  if (!active || active.owner_person_id !== data.owner_person_id) fail('invalid_seed', 'The active account must be one of the traveler accounts.');
  const now = ctx.virtual_now;
  const notLater = (t, what) => { if (now && ms(t) > ms(now)) fail('invalid_seed', `${what} is later than virtual now.`); };
  const events = new Set([...corpus.events.map(e => e.event_id), ...data.overlay.events.map(e => e.event_id)]);
  for (const tr of data.travelers) {
    if (!bound(tr)) fail('invalid_seed', `Traveler ${tr.account_id} and its owner must exist in the supplied binding.`);
    unique(tr.follows, 'airport', `followed airport of ${tr.account_id}`);
    for (const f of tr.follows) { if (!corpus.airportByCode.has(f.airport)) fail('invalid_seed', `${tr.account_id} follows ${f.airport}, which is not in the catalog.`); notLater(f.added_at, `Follow of ${f.airport}`); }
    unique(tr.trips, 'trip_id', 'trip');
    for (const trip of tr.trips) {
      unique(trip.legs, 'leg_id', `leg of ${trip.trip_id}`);
      if (!trip.legs.length) fail('invalid_seed', `Trip ${trip.trip_id} has no legs.`);
      checkTrip(trip.legs, `Trip ${trip.trip_id}`, 'invalid_seed');
      notLater(trip.created_at, `Trip ${trip.trip_id}`);
      if (ms(trip.updated_at) < ms(trip.created_at)) fail('invalid_seed', `Trip ${trip.trip_id} was updated before it was created.`);
    }
    const p = tr.preferences;
    if (!Number.isInteger(p.min_delay_min) || p.min_delay_min < 0 || p.min_delay_min > MAX_THRESHOLD) fail('invalid_seed', `${tr.account_id} has an invalid delay threshold.`);
    unique(tr.alerts, 'alert_id', 'alert');
    for (const a of tr.alerts) {
      if (!events.has(a.event_id)) fail('invalid_seed', `Alert ${a.alert_id} names unknown event ${a.event_id}.`);
      notLater(a.at, `Alert ${a.alert_id}`);
      const e = corpus.eventById.get(a.event_id) || data.overlay.events.find(x => x.event_id === a.event_id);
      if (ms(a.at) < ms(e.visible_from)) fail('invalid_seed', `Alert ${a.alert_id} is earlier than its event was known.`);
      if (a.event_kind !== e.kind || a.airport !== e.airport) fail('invalid_seed', `Alert ${a.alert_id} does not describe event ${a.event_id}.`);
      if (a.acknowledged_at && (ms(a.acknowledged_at) < ms(a.at) || (now && ms(a.acknowledged_at) > ms(now)))) fail('invalid_seed', `Alert ${a.alert_id} has an impossible acknowledgement time.`);
      if ((a.reason === 'saved_trip') !== (a.trip_id !== null) || (a.reason === 'followed_airport' && a.legs.length)) fail('invalid_seed', `Alert ${a.alert_id} mixes trip and airport fields.`);
      const trip = a.trip_id && tr.trips.find(x => x.trip_id === a.trip_id);
      if (trip) for (const l of a.legs) if (!trip.legs.some(x => x.leg_id === l.leg_id)) fail('invalid_seed', `Alert ${a.alert_id} names leg ${l.leg_id}, which is not on ${a.trip_id}.`);
      if (a.notification_id && !data.outbox.some(n => n.notification_id === a.notification_id && n.alert_id === a.alert_id)) fail('invalid_seed', `Alert ${a.alert_id} names a notification the outbox does not hold.`);
    }
  }
  unique(data.outbox, 'notification_id', 'notification');
  for (const n of data.outbox) if ((n.status === 'pending_delivery') !== (n.outcome === null)) fail('invalid_seed', `Notification ${n.notification_id} has an outcome exactly when it is no longer pending.`);
}
const travelerRecords = t => [...t.follows.map(f => ({ ...f, account_id: t.account_id })), ...t.trips, ...t.alerts];
// Corpus records plus the travelers' own records. contribution/dataset.json expected_counts matches this list for the
// fixture seed (scripts/build-contracts.cjs writes it).
const records = data => [...C.corpus().advisories, ...C.corpus().events, ...C.corpus().planned, ...C.corpus().airports, ...data.overlay.events, ...data.overlay.advisories, ...data.travelers.flatMap(travelerRecords), ...data.outbox];
const objects = data => [
  ...C.corpus().advisories.map(a => a.advisory_id), ...C.corpus().events.map(e => e.event_id), ...C.corpus().planned.map(p => p.planned_id), ...C.corpus().airports.map(a => 'airport:' + a.code),
  ...data.overlay.events.map(e => e.event_id), ...data.overlay.advisories.map(a => a.advisory_id),
  ...data.travelers.flatMap(t => [...t.follows.map(f => `follow:${t.account_id}:${f.airport}`), ...t.trips.map(x => x.trip_id), ...t.alerts.map(a => a.alert_id)]),
  ...data.outbox.map(n => n.notification_id)
];
module.exports = { validateSeed, records, objects, references: () => [], checkLeg, checkTrip, ALERT_TYPES, LEG_OPERATIONS, MAX_THRESHOLD };
