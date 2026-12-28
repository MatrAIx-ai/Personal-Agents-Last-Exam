'use strict';
// Infra events (scenario changes, labelled origin "scenario" in the overlay; the dataset itself never changes).
// Core rejects a repeated event_id with the same content as a duplicate (no second change) and with other
// content as idempotency_conflict, and never lets the clock move backwards; the event time becomes the
// virtual now. The App also refuses an event_id it has already applied and events that would invent supply.
//
//   hyott.rate.changed: new Member / Standard cash rates and/or points price for one property and one recorded
//     stay night, from the event time on. Only a night the crawl recorded as bookable with that figure can be
//     changed: an event never makes an unavailable property bookable or a points-unavailable night bookable on
//     points. Existing reservations keep their booked totals.
//   hyott.property.closed: the property is closed for nights in [closed_from, closed_until). Searches show it
//     as closed, never with rates; upcoming reservations with a night in the window are flagged and may cancel
//     with a full refund and full points return, or move to another property in the same city at the booked
//     total (environment rules, labelled modeled in contribution/dataset.json).
//   hyott.award.category_changed: points and Points + Cash for nights on or after effective_from use the new
//     category's captured award chart at the same award level. Earlier nights and existing reservations keep
//     their prices. from_category must be the property's current category.
const { fail, addDays, localDate } = require('./util.cjs');
const D = require('./dataset.cjs');
const P = require('./pricing.cjs');

const DECLARED = ['hyott.rate.changed', 'hyott.property.closed', 'hyott.award.category_changed'];
const EVENT_TYPES = DECLARED.slice();

const allEntries = d => [...d.overlay.rate_changes, ...d.overlay.closures, ...d.overlay.category_changes];
function property(id) {
  const p = D.property(id);
  if (!p) fail('invalid_event', `Unknown property ${id}.`);
  return p;
}
function currentCategory(d, p) {
  const changes = d.overlay.category_changes.filter(c => c.property_id === p.property_id);
  return changes.length ? changes[changes.length - 1].to_category : p.category;
}

const handlers = {
  'hyott.rate.changed'(ctx, d, e) {
    const x = e.payload, now = ctx.virtual_now;
    property(x.property_id);
    if (x.member_rate_cents == null && x.standard_rate_cents == null && x.points == null) fail('invalid_event', 'A rate change needs member_rate_cents, standard_rate_cents or points.');
    if (x.stay_date < localDate(now)) fail('invalid_event', `Stay date ${x.stay_date} is before the event date.`);
    const rec = D.recordForProperty(x.property_id, x.stay_date);
    if (!rec) fail('invalid_event', `No record for ${x.property_id} on ${x.stay_date}; rates exist only for recorded nights (sampled: ${D.datesForProperty(x.property_id).join(', ')}).`);
    const eff = P.effectiveRecord(rec, d.overlay, now);
    if (eff.status !== 'bookable') fail('invalid_event', `${x.property_id} is ${eff.status} on ${x.stay_date} as recorded; a rate event cannot make it bookable.`);
    if ((x.member_rate_cents != null || x.standard_rate_cents != null) && !eff.rates.length) fail('invalid_event', `No cash rate was recorded for ${x.property_id} on ${x.stay_date} (only the search-list figure); a rate event cannot create one.`);
    if (x.points != null && !(eff.points_state === 'bookable' && eff.points != null)) fail('invalid_event', `Points were not bookable for ${x.property_id} on ${x.stay_date} as recorded; a rate event cannot make them bookable.`);
    if (x.room_type && eff.base_room && x.room_type.toLowerCase() !== eff.base_room.toLowerCase()) fail('invalid_event', `The recorded base room is "${eff.base_room}", not "${x.room_type}".`);
    d.overlay.rate_changes.push({ event_id: e.event_id, at: now, origin: 'scenario', property_id: x.property_id, stay_date: x.stay_date, room_type: x.room_type ?? null,
      member_rate_cents: x.member_rate_cents ?? null, standard_rate_cents: x.standard_rate_cents ?? null, points: x.points ?? null });
    return d;
  },
  'hyott.property.closed'(ctx, d, e) {
    const x = e.payload, now = ctx.virtual_now;
    const p = property(x.property_id);
    if (x.closed_until <= x.closed_from) fail('invalid_event', 'closed_until must be after closed_from.');
    if (x.closed_until <= localDate(now)) fail('invalid_event', 'The closure window ends before the event date.');
    const flagged = [];
    for (const r of d.reservations) {
      if (r.status !== 'upcoming' || r.property_id !== p.property_id) continue;
      const nights = r.nightly.map(n => n.date);
      if (!nights.some(n => n >= x.closed_from && n < x.closed_until)) continue;
      const opts = ['Cancel with a full refund and full points return (hyott.reservations.cancel), whatever the rate terms.',
        'Move to another property in the same city for the same dates at the booked total (hyott.reservations.modify with property_id), where one has a bookable rate.'];
      r.flags.push({ kind: 'property_closed', event_id: e.event_id, at: now, closed_from: x.closed_from, closed_until: x.closed_until, reason: x.reason, options: opts, resolved: false });
      r.history.push({ at: now, action: 'flagged', note: `Property closed ${x.closed_from} to ${x.closed_until} (${x.reason}).` });
      flagged.push(r.reservation_id);
    }
    d.overlay.closures.push({ event_id: e.event_id, at: now, origin: 'scenario', property_id: p.property_id, closed_from: x.closed_from, closed_until: x.closed_until, reason: x.reason, flagged_reservations: flagged });
    return d;
  },
  'hyott.award.category_changed'(ctx, d, e) {
    const x = e.payload, now = ctx.virtual_now;
    const p = property(x.property_id);
    const cur = currentCategory(d, p);
    if (cur == null) fail('invalid_event', `${p.property_id} has no recorded award category.`);
    if (x.from_category !== cur) fail('invalid_event', `${p.property_id} is category ${cur}, not ${x.from_category}.`);
    if (x.to_category === x.from_category) fail('invalid_event', 'to_category must differ from from_category.');
    if (x.effective_from < localDate(now)) fail('invalid_event', 'effective_from is before the event date.');
    d.overlay.category_changes.push({ event_id: e.event_id, at: now, origin: 'scenario', property_id: p.property_id, from_category: x.from_category, to_category: x.to_category, effective_from: x.effective_from });
    return d;
  }
};

function applyEvent(ctx, data, event) {
  const h = handlers[event.operation];
  if (!h) fail('not_implemented', `${event.operation} is not an event this App accepts.`);
  if (Date.parse(event.at) !== Date.parse(ctx.virtual_now)) fail('invalid_event', 'Event time must be the virtual now.');
  if (allEntries(data).some(x => x.event_id === event.event_id)) fail('duplicate_event', `Event ${event.event_id} was already applied in this run.`);
  return h(ctx, data, event);
}
module.exports = { applyEvent, EVENT_TYPES, DECLARED, addDays };
