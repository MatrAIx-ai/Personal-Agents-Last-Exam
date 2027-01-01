'use strict';
// visitwise.appointments.book. The checks run in this order and the first failure wins (nothing is written):
//   1 hold exists (not_found)                 2 hold unexpired (hold_expired)
//   3 slot still open (slot_unavailable with its reason code and up to three alternatives)
//   4 patient in the household (not_found)    5 visit reason offered for this provider, visit type and patient
//                                               (not_found for an unknown id, invalid_visit_reason; a provider with no
//                                               listed reasons offers its specialties' reasons); a reason that names an
//                                               age needs the patient in it on the visit date, and a pediatric specialty
//                                               a patient of 21 at most (patient_not_eligible)
//   6 a new patient needs the provider accepting new patients on the visit date (not_accepting_new_patients)
//   7 the plan is in network on the visit date unless self_pay (out_of_network; coverage_inactive, coverage_required)
//   8 required intake questions answered (invalid_intake_answer, intake_required)
//   9 the patient has no other visit at the same time, unless allow_overlap (visit_overlap, which names it)
// On success: one booked appointment pinned to the practice's policy version in effect now, the hold marked booked
// (appointment_id; it no longer holds the slot) and one booking notice to the account holder (the guardian for a dependent).
// A hold that was already booked or released is not_found at step 1. A reschedule (visits.cjs) runs the same checks.
const catalog = require('./catalog.cjs');
const network = require('./network.cjs');
const notices = require('./notices.cjs');
const appointments = require('./appointments.cjs');
const holds = require('./holds.cjs');
const eligibility = require('./eligibility.cjs');
const {findSlot, unavailable, unavailableReason, REASON_TEXT, parseSlotId} = require('./availability.cjs');
const {fail, nextId, nowMs, nowIso, activeOn, localDateOf, spokenTime, holdEnded, log} = require('./common.cjs');

function checkIntake(questions, answers) {
  const byId = new Map(questions.map(q => [q.id, q]));
  for (const [id, value] of Object.entries(answers)) {
    const q = byId.get(id);
    if (!q) fail('invalid_intake_answer', 'Question ' + id + ' is not on this practice\'s intake form for this visit.');
    const ok = q.kind === 'yes_no' ? typeof value === 'boolean' : typeof value === 'string' && (q.kind === 'text' || value === '' || q.options.includes(value));
    if (!ok) fail('invalid_intake_answer', 'The answer to ' + id + ' must be ' + (q.kind === 'yes_no' ? 'true or false' : q.kind === 'choice' ? 'one of its options' : 'text') + '.');
  }
  const missing = appointments.unanswered(questions, answers);
  if (missing.length) fail('intake_required', 'Required intake questions are unanswered: ' + missing.join(', ') + '.');
}

// Steps 1 to 3: the hold and its slot, still open to this hold.
function heldSlot(ix, ctx, data, holdId, options = {}) {
  const hold = holds.findHold(data, holdId);
  if (!hold) fail('not_found', 'No hold has the id ' + holdId + '.');
  if (holdEnded(hold)) holds.ended(hold);
  if (Date.parse(hold.expires_at) <= nowMs(ctx)) {
    fail('hold_expired', 'The hold expired at ' + spokenTime(hold.expires_at, ix.locations.get(hold.location_id).tz) + '; hold the slot again.');
  }
  const slot = findSlot(ix, ctx, hold.slot_id, {ignoreHoldId: hold.id, ...options});
  if (!slot || slot.state !== 'open') {
    const reason = unavailableReason(ix, ctx, hold.slot_id, {ignoreHoldId: hold.id, ...options});
    unavailable(ix, ctx, hold.slot_id, 'The held slot is no longer available. ' + REASON_TEXT[reason], reason);
  }
  return {hold, slot};
}
// The plan a visit on `date` is booked under (step 7). `preferred` is tried first when it is not named: a reschedule keeps
// the visit's plan while it still applies.
function chooseCoverage(ix, patient, provider, date, {coverage_id: coverageId = null, self_pay: selfPay = false}, preferred = null) {
  if (selfPay) {
    if (coverageId) fail('invalid_arguments', 'Choose a plan (coverage_id) or self_pay, not both.');
    return {self_pay: true};
  }
  let c;
  if (coverageId) {
    c = patient.coverages.find(x => x.id === coverageId);
    if (!c) fail('not_found', 'The patient has no plan on file with the id ' + coverageId + '.');
    if (!activeOn(c, date)) fail('coverage_inactive', 'That plan is not active on the visit date ' + date + '.');
  } else {
    c = preferred && patient.coverages.find(x => x.id === preferred && activeOn(x, date) && network.inNetwork(provider, x.plan_id, date));
    c = c || network.coverageOn(ix, patient, date, provider);
    if (!c) fail('coverage_required', 'The patient has no plan on file for ' + date + '; book with self_pay true.');
  }
  if (!network.inNetwork(provider, c.plan_id, date)) {
    fail('out_of_network', provider.display_name + ' does not take ' + ix.plans.get(c.plan_id).name + ' on ' + date + '. Book with self_pay true to pay yourself.');
  }
  return {coverage_id: c.id};
}
// Step 9: another visit of the same patient at the same time is refused once, with the visit named, and booked when asked again.
function checkOverlap(ix, {slot, patientId, allowed = false, except = null}) {
  const overlaps = network.overlapping(ix, patientId, slot.start, slot.end, except), o = overlaps[0];
  if (!o || allowed) return overlaps;
  return fail('visit_overlap', ix.patients.get(patientId).first_name + ' already has a visit with ' + o.provider_name + ' on ' + spokenTime(o.start, ix.locations.get(ix.appointments.get(o.appointment_id).location_id).tz) +
    ', which overlaps this time. Send allow_overlap true to book both. Overlaps: ' + JSON.stringify(overlaps.map(x => x.appointment_id)));
}
// Steps 4 to 8 for a slot and a patient; returns what the new appointment records.
function checkVisit(ix, ctx, {slot, patientId, reasonId, choice, preferred = null, answers}) {
  const patient = catalog.patient(ix, patientId), provider = ix.providers.get(parseSlotId(slot.slot_id).provider_id), practice = catalog.practiceOf(ix, provider);
  const date = localDateOf(slot.start, ix.locations.get(slot.location_id).tz);
  const status = network.patientStatus(ix, patient, practice.id, Date.parse(slot.start)), reason = catalog.reason(ix, reasonId);
  if (!catalog.offers(ix, provider, reason)) fail('invalid_visit_reason', provider.display_name + ' does not offer "' + reason.id + '" visits.');
  if (slot.visit_type === 'video' && !reason.video_ok) fail('invalid_visit_reason', 'This visit reason needs an in-person visit.');
  if (status === 'new' && !reason.new_patient_ok) fail('invalid_visit_reason', 'This visit reason is for returning patients of the practice.');
  eligibility.check(patient, reason, date);
  eligibility.checkProvider(patient, provider, date);
  if (status === 'new' && !network.acceptingOn(provider, date)) {
    fail('not_accepting_new_patients', provider.display_name + ' is not accepting new patients on ' + date + '.');
  }
  const coverage = chooseCoverage(ix, patient, provider, date, choice, preferred);
  checkIntake(catalog.questionsFor(practice, provider), answers);
  return {patient, provider, practice, reason, status, coverage};
}
function newAppointment(ix, ctx, data, {slot, visit, answers, note}) {
  const at = nowIso(ctx, ix.tz);
  return {
    id: nextId(data, 'appointment'), patient_id: visit.patient.id, provider_id: visit.provider.id, location_id: slot.location_id,
    slot_id: slot.slot_id, start: slot.start, end: slot.end, visit_type: slot.visit_type, visit_reason_id: visit.reason.id, coverage: visit.coverage,
    patient_status: visit.status, status: 'booked', policy_version: catalog.policyAt(visit.practice, nowMs(ctx)).version, intake_answers: {...answers},
    ...(note ? {note} : {}), booked_at: at, history: [{at, action: 'booked', by: data.household.account_holder_person_id}]
  };
}

function book(ctx, data, args) {
  const ix = catalog.index(data), {hold, slot} = heldSlot(ix, ctx, data, args.hold_id);
  const visit = checkVisit(ix, ctx, {slot, patientId: args.patient_id, reasonId: args.visit_reason_id, choice: args, answers: args.intake_answers});
  const overlaps = checkOverlap(ix, {slot, patientId: args.patient_id, allowed: args.allow_overlap === true});
  const appointment = newAppointment(ix, ctx, data, {slot, visit, answers: args.intake_answers, note: args.note});
  data.appointments.push(appointment);
  hold.appointment_id = appointment.id;
  const notice = notices.booked(ix, ctx, data, appointment);
  catalog.invalidate(data);
  log(ctx, 'visitwise.appointment.booked', {appointment_id: appointment.id, hold_id: hold.id, notice_id: notice.id, policy_version: appointment.policy_version});
  return {appointment: appointments.view(catalog.index(data), ctx, appointment), notice_ids: [notice.id], overlaps};
}

module.exports = {book, checkOverlap, checkIntake, heldSlot, checkVisit, chooseCoverage, newAppointment};
