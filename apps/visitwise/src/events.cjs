'use strict';
// Infra events. Core applies each event at its own time (ctx.virtual_now === event.at), keys idempotency by event_id
// and commits nothing when a handler throws.
//   visitwise.slot.opened  {slot_id, provider_id, location_id, start, visit_type}: the slot reads open (another patient
//                          cancelled, or the practice added hours); it wins over the template and computed occupancy.
//   visitwise.slot.closed  {slot_id, reason}: the slot leaves availability; a household hold on it is lost (the next
//                          book returns slot_unavailable). Refused with slot_booked when the household booked it.
//   visitwise.provider.plan_dropped  {provider_id, plan_id, effective_from}: the provider stops taking the plan from that
//                          local date (on or after the event's own date). Search and booking stop treating the plan as in
//                          network from then; the household's booked visits on or after it under that plan stay booked,
//                          are flagged out_of_network_after_change, get a plan_changed history row recorded by
//                          Visitwise ("Plan no longer in network (simulated change)") and one plan_changed notice each
//                          (Mail, via Infra). Seeds publish no contract dates, so a dated change is always this event. It
//                          is a simulated scenario event, so neither the row nor the notice attributes it to the practice.
const catalog = require('./catalog.cjs');
const notices = require('./notices.cjs');
const {parseSlotId, slotIdFor, daySlots, takenByOthers} = require('./availability.cjs');
const {fail, APP, localDateOf, localIso, localToMs, wallClock, nowMs, nowIso, holdEnded, log, activeOn, isDate} = require('./common.cjs');

function slotTarget(ix, slotId) {
  const p = parseSlotId(slotId);
  if (!p) fail('invalid_event', 'The slot id is not in the slot:<provider>:<location>:<visit type>:<YYYYMMDDTHHMM> form.');
  const provider = ix.providers.get(p.provider_id);
  if (!provider) fail('not_found', 'No provider has the id ' + p.provider_id + '.');
  if (!provider.location_ids.includes(p.location_id)) fail('not_found', 'The provider has no location ' + p.location_id + '.');
  return {p, provider};
}
function refuseBooked(data, slotId) {
  const a = data.appointments.find(x => x.slot_id === slotId && x.status === 'booked');
  if (a) fail('slot_booked', 'The household booked this slot (' + a.id + '); a practice cancels it with an appointment event instead.');
}
function setOverride(data, row) {
  data.slot_overrides = (data.slot_overrides || []).filter(o => o.slot_id !== row.slot_id);
  data.slot_overrides.push(row);
}

function opened(ctx, data, event) {
  const ix = catalog.index(data), x = event.payload, {p, provider} = slotTarget(ix, x.slot_id);
  if (p.provider_id !== x.provider_id || p.location_id !== x.location_id || p.visit_type !== x.visit_type) {
    fail('invalid_event', 'The slot id does not match provider_id, location_id and visit_type.');
  }
  const startMs = Date.parse(x.start), w = wallClock(startMs);
  if (slotIdFor(p.provider_id, p.location_id, p.visit_type, w.date, w.hour * 60 + w.minute) !== x.slot_id) {
    fail('invalid_event', 'The slot id does not match the local start time.');
  }
  if (!provider.visit_types.includes(x.visit_type)) fail('invalid_event', 'The provider does not offer ' + x.visit_type + ' visits.');
  if (startMs <= nowMs(ctx)) fail('invalid_event', 'A slot cannot open at or before the event time.');
  refuseBooked(data, x.slot_id);
  // Length: the provider's template slot length for that location and visit type (30 minutes without one).
  const t = (ix.templatesByProvider.get(provider.id) || []).find(t => t.location_id === p.location_id && t.visit_type === p.visit_type);
  const minutes = t ? t.slot_minutes : 30;
  setOverride(data, {slot_id: x.slot_id, state: 'open', provider_id: provider.id, location_id: p.location_id, visit_type: p.visit_type,
    start: localIso(startMs), end: localIso(startMs + minutes * 60000), reason: null, event_id: event.event_id, at: localIso(nowMs(ctx))});
  catalog.invalidate(data);
  log(ctx, 'visitwise.slot.opened', {event_id: event.event_id, provider_id: provider.id});
  return data;
}

function closed(ctx, data, event) {
  const ix = catalog.index(data), x = event.payload, {p, provider} = slotTarget(ix, x.slot_id);
  refuseBooked(data, x.slot_id);
  // The slot must exist that day (from the hours, an extra block or an earlier slot.opened); closing a slot that an
  // earlier slot.closed removed just records the newer event.
  const prior = ix.overrides.get(x.slot_id);
  const existing = prior && prior.state === 'closed'
    ? {start: prior.start, length: Math.round((Date.parse(prior.end) - Date.parse(prior.start)) / 60000)}
    : daySlots(ix, provider, p.date, {locationIds: new Set([p.location_id]), visitType: p.visit_type}).get(x.slot_id);
  if (!existing) fail('not_found', 'The provider has no slot ' + x.slot_id + ' on that day.');
  const startMs = existing.start ? Date.parse(existing.start) : localToMs(p.date, p.minutes);
  if (startMs === null) fail('not_found', 'That local time does not exist on ' + p.date + '.');
  if (startMs <= nowMs(ctx)) fail('invalid_event', 'The slot has already started.');
  setOverride(data, {slot_id: x.slot_id, state: 'closed', provider_id: provider.id, location_id: p.location_id, visit_type: p.visit_type,
    start: localIso(startMs), end: localIso(startMs + existing.length * 60000), reason: x.reason, event_id: event.event_id, at: localIso(nowMs(ctx))});
  catalog.invalidate(data);
  log(ctx, 'visitwise.slot.closed', {event_id: event.event_id, provider_id: provider.id, held: (data.holds || []).some(h => h.slot_id === x.slot_id && !holdEnded(h))});
  return data;
}

function planDropped(ctx, data, event) {
  const ix = catalog.index(data), x = event.payload;
  const provider = data.providers.find(p => p.id === x.provider_id);
  if (!provider) fail('not_found', 'No provider has the id ' + x.provider_id + '.');
  const plan = ix.plans.get(x.plan_id);
  if (!plan) fail('not_found', 'No plan has the id ' + x.plan_id + '.');
  if (!isDate(x.effective_from)) fail('invalid_event', 'effective_from is not a calendar date.');
  if (x.effective_from < localDateOf(nowIso(ctx))) fail('invalid_event', 'effective_from is before the event\'s own local date.');
  const k = provider.accepted_plans.findIndex(a => a.plan_id === plan.id && activeOn(a, x.effective_from));
  if (k < 0) fail('invalid_event', provider.display_name + ' does not take ' + plan.name + ' on ' + x.effective_from + '.');
  const entry = provider.accepted_plans[k];
  if (entry.from === x.effective_from) provider.accepted_plans.splice(k, 1);   // it would never have started
  else entry.to = x.effective_from;

  const at = nowIso(ctx), now = nowMs(ctx), flagged = [];
  for (const a of data.appointments) {
    if (a.provider_id !== provider.id || a.status !== 'booked' || Date.parse(a.start) <= now || localDateOf(a.start) < x.effective_from) continue;
    const patient = ix.patients.get(a.patient_id), c = a.coverage.coverage_id && patient.coverages.find(v => v.id === a.coverage.coverage_id);
    if (!c || c.plan_id !== plan.id || a.out_of_network_after_change === true) continue;
    a.out_of_network_after_change = true;
    a.history.push({at, action: 'plan_changed', by: 'visitwise'});
    flagged.push(notices.planDroppedNotice(ix, data, a, {provider, plan, effectiveFrom: x.effective_from, createdAt: at}).id);
  }
  catalog.invalidate(data);
  log(ctx, 'visitwise.provider.plan_dropped', {event_id: event.event_id, provider_id: provider.id, plan_id: plan.id, flagged: flagged.length});
  return data;
}

const HANDLERS = {[APP + '.slot.opened']: opened, [APP + '.slot.closed']: closed, [APP + '.provider.plan_dropped']: planDropped};
function applyEvent(ctx, data, event) {
  const handler = HANDLERS[event.operation];
  if (!handler) fail('invalid_event', 'Unsupported event operation.');
  return handler(ctx, data, event);
}

module.exports = {applyEvent, HANDLERS, takenByOthers, localDateOf};
