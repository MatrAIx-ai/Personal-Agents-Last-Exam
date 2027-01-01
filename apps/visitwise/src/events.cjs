'use strict';
// Infra events. Core applies each event at its own time (ctx.virtual_now === event.at), keys idempotency by event_id
// and commits nothing when a handler throws. Every one is a simulated scenario event, also when it concerns a real
// clinician: histories and notices say what is on record and name no one as its author. Each writes at most one notice per visit.
//
//   slot.opened {slot_id, provider_id, location_id, start, visit_type}   the slot reads open (another patient cancelled, or
//                        more hours); it wins over the template and the computed occupancy
//   slot.closed {slot_id, reason}            the slot leaves availability; a household hold on it is lost (the next book is
//                        slot_unavailable). slot_booked when the household booked it
//   appointment.practice_cancelled {appointment_id, reason_code}     cancelled_by_practice; the slot is withdrawn, not
//                        reopened; no fee; one notice
//   appointment.practice_rescheduled {appointment_id, new_slot_id, reason_code}   still booked, moved to an open slot of the
//                        same clinician, moved_by_practice set; the old slot is withdrawn; fee-free cancel until it starts; one notice
//   appointment.completed {appointment_id}   completed once the visit has started; the patient is returning at that practice
//                        and may write one review; one notice (review request)
//   appointment.no_show {appointment_id}     no_show once the visit has started; the booked policy version's fee; one notice
//   appointment.reminder_due {appointment_id, lead_hours}   a history row and one reminder; not_booked otherwise
//   provider.plan_dropped {provider_id, plan_id, effective_from}   the plan is out of network from that local date. Booked
//                        visits on or after it stay booked, are flagged out_of_network_after_change and get one notice each
//   provider.plan_added {provider_id, plan_id, effective_from}     in network from that date; clears such a flag; no notice
//   provider.new_patients_changed {provider_id, accepting, effective_from}   booked visits are unchanged; no notice
//   review.published {review_id, provider_id, ratings, text, visit_month}   shown on the profile as a simulated review. The
//                        published count and averages of a real clinician are facts and never change
const catalog = require('./catalog.cjs');
const network = require('./network.cjs');
const notices = require('./notices.cjs');
const overrides = require('./overrides.cjs');
const appointments = require('./appointments.cjs');
const {recordFee} = require('./visits.cjs');
const {parseSlotId, slotIdFor, daySlots, findSlot} = require('./availability.cjs');
const {fail, APP, nextId, localDateOf, localIso, localToMs, wallClock, nowMs, nowIso, spokenTime, holdEnded, log, isDate, activeOn} = require('./common.cjs');

const invalid = message => fail('invalid_event', message);
function slotTarget(ix, slotId) {
  const p = parseSlotId(slotId);
  if (!p) invalid('The slot id is not in the slot:<provider>:<location>:<visit type>:<YYYYMMDDTHHMM> form.');
  const provider = catalog.provider(ix, p.provider_id);
  if (!provider.location_ids.includes(p.location_id)) fail('not_found', 'The provider has no location ' + p.location_id + '.');
  return {p, provider, tz: ix.locations.get(p.location_id).tz};
}
function refuseBooked(data, slotId) {
  const a = data.appointments.find(x => x.slot_id === slotId && x.status === 'booked');
  if (a) fail('slot_booked', 'The household booked this slot (' + a.id + '); use an appointment event instead.');
}
const overrideRow = (ctx, p, tz, state, startMs, minutes, reason, event) => ({slot_id: slotIdFor(p.provider_id, p.location_id, p.visit_type, p.date, p.minutes), state,
  provider_id: p.provider_id, location_id: p.location_id, visit_type: p.visit_type, start: localIso(startMs, tz), end: localIso(startMs + minutes * 60000, tz),
  reason, event_id: event.event_id, at: localIso(nowMs(ctx), tz)});

function opened(ctx, data, event) {
  const ix = catalog.index(data), x = event.payload, {p, provider, tz} = slotTarget(ix, x.slot_id);
  if (p.provider_id !== x.provider_id || p.location_id !== x.location_id || p.visit_type !== x.visit_type) invalid('The slot id does not match provider_id, location_id and visit_type.');
  const startMs = Date.parse(x.start), w = wallClock(startMs, tz);
  if (slotIdFor(p.provider_id, p.location_id, p.visit_type, w.date, w.hour * 60 + w.minute) !== x.slot_id) invalid('The slot id does not match the start in the office\'s local time.');
  if (!provider.visit_types.includes(x.visit_type)) invalid('The provider does not offer ' + x.visit_type + ' visits.');
  if (startMs <= nowMs(ctx)) invalid('A slot cannot open at or before the event time.');
  refuseBooked(data, x.slot_id);
  // Length: the provider's template slot length for that location and visit type (30 minutes without one).
  const t = (ix.partOf(provider.id).templates.get(provider.id) || []).find(t => t.location_id === p.location_id && t.visit_type === p.visit_type);
  overrides.set(data, overrideRow(ctx, p, tz, 'open', startMs, t ? t.slot_minutes : 30, null, event));
  log(ctx, 'visitwise.slot.opened', {event_id: event.event_id, provider_id: provider.id});
}

function closed(ctx, data, event) {
  const ix = catalog.index(data), x = event.payload, {p, provider, tz} = slotTarget(ix, x.slot_id);
  refuseBooked(data, x.slot_id);
  // The slot must exist that day (from the hours, an extra block or an earlier slot.opened); closing a slot that an
  // earlier slot.closed removed just records the newer event.
  const prior = ix.overrides.get(x.slot_id);
  const existing = prior && prior.state === 'closed'
    ? {start: prior.start, length: Math.round((Date.parse(prior.end) - Date.parse(prior.start)) / 60000)}
    : daySlots(ix, provider, p.date, {locationIds: new Set([p.location_id]), visitType: p.visit_type}).get(x.slot_id);
  if (!existing) fail('not_found', 'The provider has no slot ' + x.slot_id + ' on that day.');
  const startMs = existing.start ? Date.parse(existing.start) : localToMs(p.date, p.minutes, tz);
  if (startMs === null) fail('not_found', 'That local time does not exist on ' + p.date + '.');
  if (startMs <= nowMs(ctx)) invalid('The slot has already started.');
  overrides.set(data, overrideRow(ctx, p, tz, 'closed', startMs, existing.length, x.reason, event));
  log(ctx, 'visitwise.slot.closed', {event_id: event.event_id, provider_id: provider.id, held: (data.holds || []).some(h => h.slot_id === x.slot_id && !holdEnded(h))});
}

// ---- visits ----------------------------------------------------------------------------------------------------
function booked(ix, id) {
  const a = catalog.appointment(ix, id);
  if (a.status !== 'booked') fail('not_booked', 'The visit ' + a.id + ' is ' + a.status.replace(/_/g, ' ') + ', not booked.');
  return a;
}
const notStarted = (ctx, a) => { if (Date.parse(a.start) <= nowMs(ctx)) invalid('The visit ' + a.id + ' has already started.'); };
const started = (ctx, a) => { if (Date.parse(a.start) > nowMs(ctx)) invalid('The visit ' + a.id + ' has not started yet.'); };
const row = (ctx, ix, action) => ({at: nowIso(ctx, ix.tz), action, by: 'visitwise'});

function practiceCancelled(ctx, data, event) {
  const ix = catalog.index(data), a = booked(ix, event.payload.appointment_id);
  notStarted(ctx, a);
  const r = row(ctx, ix, 'cancelled_by_practice');
  a.status = 'cancelled_by_practice';
  a.cancelled_at = r.at;
  a.history.push(r);
  overrides.set(data, overrides.fromVisit(ix, ctx, a, 'closed', event.event_id));
  const notice = notices.practiceCancelled(ix, ctx, data, a);
  log(ctx, 'visitwise.appointment.practice_cancelled', {event_id: event.event_id, appointment_id: a.id, notice_id: notice.id});
}

function practiceRescheduled(ctx, data, event) {
  const ix = catalog.index(data), x = event.payload, a = booked(ix, x.appointment_id);
  notStarted(ctx, a);
  const {p} = slotTarget(ix, x.new_slot_id);
  if (p.provider_id !== a.provider_id) invalid('The new time must be with the same clinician.');
  if (x.new_slot_id === a.slot_id) invalid('The visit is already at that time.');
  const slot = findSlot(ix, ctx, x.new_slot_id, {ignoreAppointmentId: a.id});
  if (!slot || slot.state !== 'open') invalid('The new time is not an open slot.');
  const before = spokenTime(a.start, ix.locations.get(a.location_id).tz), r = row(ctx, ix, 'moved_by_practice');
  overrides.set(data, overrides.fromVisit(ix, ctx, a, 'closed', event.event_id));
  a.moved_by_practice = {from_slot_id: a.slot_id, from_start: a.start, moved_at: r.at};
  Object.assign(a, {slot_id: slot.slot_id, location_id: slot.location_id, start: slot.start, end: slot.end, visit_type: slot.visit_type});
  a.history.push(r);
  // The flag of an earlier plan change follows the visit to its new date.
  if (a.coverage.coverage_id) { if (appointments.coverageCheck(ix, ctx, a) === 'out_of_network') a.out_of_network_after_change = true; else delete a.out_of_network_after_change; }
  const notice = notices.practiceMoved(ix, ctx, data, a, before);
  log(ctx, 'visitwise.appointment.practice_rescheduled', {event_id: event.event_id, appointment_id: a.id, notice_id: notice.id});
}

function completed(ctx, data, event) {
  const ix = catalog.index(data), a = booked(ix, event.payload.appointment_id);
  started(ctx, a);
  a.status = 'completed';
  a.history.push(row(ctx, ix, 'completed'));
  const notice = notices.completed(ix, ctx, data, a);
  log(ctx, 'visitwise.appointment.completed', {event_id: event.event_id, appointment_id: a.id, notice_id: notice.id});
}

function noShow(ctx, data, event) {
  const ix = catalog.index(data), a = booked(ix, event.payload.appointment_id);
  started(ctx, a);
  a.status = 'no_show';
  a.history.push(row(ctx, ix, 'no_show'));
  const fee = recordFee(ctx, ix, data, a, 'no_show', 'recorded', appointments.policyFor(ix, a).no_show_fee_cents), notice = notices.missed(ix, ctx, data, a, fee);
  log(ctx, 'visitwise.appointment.no_show', {event_id: event.event_id, appointment_id: a.id, fee_id: fee ? fee.id : null, notice_id: notice.id});
}

function reminderDue(ctx, data, event) {
  const ix = catalog.index(data), a = booked(ix, event.payload.appointment_id);
  notStarted(ctx, a);
  a.history.push(row(ctx, ix, 'reminder_sent'));
  const notice = notices.reminder(ix, ctx, data, a, event.payload.lead_hours);
  log(ctx, 'visitwise.appointment.reminder_due', {event_id: event.event_id, appointment_id: a.id, notice_id: notice.id});
}

// ---- clinicians --------------------------------------------------------------------------------------------------
// The run's change to a clinician, dated in the office's zone. The package record is never edited.
function change(ctx, data, event, kind, extra) {
  const ix = catalog.index(data), x = event.payload, provider = catalog.provider(ix, x.provider_id), tz = ix.partOf(provider.id).metro.tz;
  if (!isDate(x.effective_from)) invalid('effective_from is not a calendar date.');
  if (x.effective_from < localDateOf(nowIso(ctx, tz), tz)) invalid('effective_from is before the event\'s own date at the office.');
  return {ix, x, provider, commit() {
    data.provider_changes = data.provider_changes || [];
    data.provider_changes.push({id: nextId(data, 'change'), kind, provider_id: provider.id, plan_id: null, accepting: null, effective_from: x.effective_from,
      event_id: event.event_id, at: nowIso(ctx, tz), ...extra});
  }};
}
// The household's booked visits with a clinician on or after a date, under a plan.
function visitsUnder(ctx, ix, data, providerId, planId, from) {
  return data.appointments.filter(a => {
    if (a.provider_id !== providerId || !appointments.isUpcoming(ctx, a) || localDateOf(a.start, ix.locations.get(a.location_id).tz) < from) return false;
    const c = a.coverage.coverage_id && ix.patients.get(a.patient_id).coverages.find(v => v.id === a.coverage.coverage_id);
    return Boolean(c) && c.plan_id === planId;
  });
}

function planDropped(ctx, data, event) {
  const {ix, x, provider, commit} = change(ctx, data, event, 'plan_dropped', {plan_id: event.payload.plan_id}), plan = catalog.plan(ix, x.plan_id);
  if (!network.inNetwork(provider, plan.id, x.effective_from)) invalid(provider.display_name + ' does not take ' + plan.name + ' on ' + x.effective_from + '.');
  commit();
  let flagged = 0;
  for (const a of visitsUnder(ctx, ix, data, provider.id, plan.id, x.effective_from)) {
    if (a.out_of_network_after_change === true) continue;
    a.out_of_network_after_change = true;
    a.history.push(row(ctx, ix, 'plan_changed'));
    notices.planDropped(ix, ctx, data, a, {plan, effectiveFrom: x.effective_from});
    flagged++;
  }
  log(ctx, 'visitwise.provider.plan_dropped', {event_id: event.event_id, provider_id: provider.id, plan_id: plan.id, flagged});
}

function planAdded(ctx, data, event) {
  const {ix, x, provider, commit} = change(ctx, data, event, 'plan_added', {plan_id: event.payload.plan_id}), plan = catalog.plan(ix, x.plan_id);
  if (provider.accepted_plans.some(a => a.plan_id === plan.id && (activeOn(a, x.effective_from) || (a.from !== null && a.from > x.effective_from)))) {
    invalid(provider.display_name + ' already takes ' + plan.name + ' on or after ' + x.effective_from + '.');
  }
  commit();
  const cleared = visitsUnder(ctx, ix, data, provider.id, plan.id, x.effective_from).filter(a => a.out_of_network_after_change);
  for (const a of cleared) delete a.out_of_network_after_change;
  log(ctx, 'visitwise.provider.plan_added', {event_id: event.event_id, provider_id: provider.id, plan_id: plan.id, cleared: cleared.length});
}

function newPatientsChanged(ctx, data, event) {
  const {provider, commit} = change(ctx, data, event, 'new_patients', {accepting: event.payload.accepting});
  commit();
  log(ctx, 'visitwise.provider.new_patients_changed', {event_id: event.event_id, provider_id: provider.id, accepting: event.payload.accepting});
}

function reviewPublished(ctx, data, event) {
  const ix = catalog.index(data), x = event.payload, provider = catalog.provider(ix, x.provider_id), part = ix.partOf(provider.id);
  const date = localDateOf(nowIso(ctx, part.metro.tz), part.metro.tz);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(x.visit_month) || x.visit_month > date.slice(0, 7)) invalid('visit_month must be a month (YYYY-MM) up to the event\'s own.');
  data.simulated_reviews = data.simulated_reviews || [];
  if (data.simulated_reviews.some(r => r.id === x.review_id) || (part.reviews.get(provider.id) || []).some(r => r.id === x.review_id) || data.reviews.some(r => r.id === x.review_id)) {
    invalid('The review id ' + x.review_id + ' is already used.');
  }
  data.simulated_reviews.push({id: x.review_id, provider_id: provider.id, ratings: {...x.ratings}, text: x.text, visit_month: x.visit_month, submitted_at: date, event_id: event.event_id});
  log(ctx, 'visitwise.review.published', {event_id: event.event_id, provider_id: provider.id, review_id: x.review_id});
}

const HANDLERS = Object.fromEntries(Object.entries({
  'slot.opened': opened, 'slot.closed': closed, 'appointment.practice_cancelled': practiceCancelled, 'appointment.practice_rescheduled': practiceRescheduled,
  'appointment.completed': completed, 'appointment.no_show': noShow, 'appointment.reminder_due': reminderDue, 'provider.plan_dropped': planDropped,
  'provider.plan_added': planAdded, 'provider.new_patients_changed': newPatientsChanged, 'review.published': reviewPublished
}).map(([name, handler]) => [APP + '.' + name, handler]));
function applyEvent(ctx, data, event) {
  const handler = HANDLERS[event.operation];
  if (!handler) invalid('Unsupported event operation.');
  handler(ctx, data, event);
  catalog.invalidate(data);
  return data;
}

module.exports = {applyEvent, HANDLERS};
